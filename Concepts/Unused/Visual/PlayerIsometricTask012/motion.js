"use strict";
const equipment=['Свободные руки','Налобный фонарь','Пистолет','Пистолет + свет','Дробовик','Дробовик + свет']
// Base actions, durations in seconds, allowed loadouts and loop flag.
const stepSeconds=.45
const actions={
    demo:['Смена в морге',15.6,[1]],
    idle:['Дыхание',2.4,null,true],
    start:['Начало шага',stepSeconds],
    walk:['Ходьба',2*stepSeconds,null,true],
    run:['Бег',.6,null,true],
    stop:['Остановка',stepSeconds],
    turn:['Поворот на 90°',.9],
    search:['Осмотр на ходу',6*stepSeconds,null,true],
    draw:['Надеть фонарь',.8,[0,2,4]],
    on:['Включить',.48,[1,3,5]],
    direct:['Направить свет',1.8,[1,3,5]],
    off:['Выключить',.48,[1,3,5]],
    tuck:['Снять фонарь',.8,[1,3,5]],
    take:['Поднять карту',1.8],
    use:['Панель двери',1.2],
    swap:['Смена оружия',1.8],
    stow:['Убрать оружие',.9,[2,3,4,5]],
    aim:['Вскинуть оружие',.55,[2,3,4,5]],
    track:['Наводка на ходу',1.8,[2,3,4,5],true],
    fire:['Выстрел и возврат',.45,[2,3,4,5]],
    reload:['Сменить магазин',1.4,[2,3]],
    rack:['Цикл помпы',.85,[4,5]],
    load:['Зарядить 4 патрона',3.2,[4,5]],
    interrupt:['Прервать и выстрелить',2.25,[4,5]],
    hit:['Попадание и восстановление',.9],
    death:['Падение',2]
}
function duration(id,e){
    if(id==='fire'&&e>=4) return .9
    if(id==='swap'&&e<2) return .9
    return actions[id][1]
}
// Hand-keyed step accents at heel strike, loading, passing and push-off.
const strideLength=20
function keys(u,values){
    const f=clamp(u)*(values.length-1)
    const i=Math.floor(f)
    return mix(values[i],values[Math.min(i+1,values.length-1)],f-i)
}
function gait(phase,t,d){
    const running=phase==='run'
    const a=PI*d/4, dir=v(sin(a),-cos(a)), step=running?32:strideLength
    let travel=0,weight=0,sway=0,opposition=0,drop=0
    const feet=[]
    for(const s of [-1,1]){
        const base=v(s*6.4,s*(.6+4*Math.abs(dir.x)))
        let lift=0,f=0,rot=0
        if(phase==='walk'||running){
            const u=t/(running?.3:stepSeconds)
            const cycle=(u+(s===1?1:0))%2
            // Two feet briefly share the load in a walk. Running has a short airborne phase.
            const swing=running?clamp((cycle-.79)/1.21):clamp((cycle-1.1)/.8)
            f=step*(.5-cycle+2*ease(0,1,swing))
            lift=(running?1:.62)*keys(swing,[0,.18,.72,1,.81,.31,0])
            rot=-s*.23*lift+.19*dir.x*lift
            opposition=keys((u%2)/2,[1,.96,.62,.05,-.43,-.86,-1,-.96,-.62,-.05,.43,.86,1])
            drop=keys(u%1,[0,1,.6,-.3,-.9,-.5,0])
            travel=u*step
            weight=1
            sway=keys((u%2)/2,[0,.53,.92,1,.86,.46,0,-.53,-.92,-1,-.86,-.46,0])
        }
        if(phase==='start'||phase==='stop'){
            const start=phase==='start'
            const u=start?t/stepSeconds:1-t/stepSeconds
            const swing=s===(start?-1:1)
            travel=(start?1:-1)*step*u*u/2
            f=-travel
            if(swing){
                f+=(start?1:-1)*step*ease(0,1,u)
                lift=.62*sin(PI*u)**2
            }
            if(!start) travel+=step/2
            weight=ease(0,1,u)
            opposition=weight
            drop=sin(PI*u)
            sway=(start?-1:1)*sin(PI*u)
        }
        if(phase==='turn'){
            const u=clamp((t-(s>0?0:.45))/.45)
            rot=PI*.5*ease(0,1,u)
            lift=sin(PI*u)**2
        }
        const pos=add(rotate(base,phase==='turn'?rot:0),v(f*dir.x+s*1.5*lift,f*dir.y))
        feet.push({s,pos,lift,rot})
    }
    return {feet,world:v(dir.x*travel,dir.y*travel),sway,weight,opposition:opposition*dir.y*-1,drop}
}
// Keep the authored muzzle and beam in world space when enlarging the character.
const worldSize=1.34
function pose(id,e,t,d=0,bearing=0,game=false,size=game?worldSize:1){
    let phase=['start','stop','turn'].includes(id)?id:'idle'
    if(['walk','search','track'].includes(id)) phase='walk'
    if(id==='run') phase='run'
    let time=t, heading=bearing, pistolOut=+(e===2||e===3), longOut=+(e>=4)
    let lit=e%2, lampOut=lit, aiming=1, recoilTime=-1, pumpTime=-1
    let magTime=-1,loadTime=-1, reach=0, worldOffset=0
    let label=actions[id][0]
    const life=duration(id,e)
    const transition=id==='start'||id==='stop'
    const clock=transition?0:t*2*PI/(actions[id][3]?life:2.4)
    if(id==='demo'){
        const beats=[
            [0,'Поиск'],[1.8,'Контакт'],[2.7,'Пистолет'],[3.6,'Отход'],
            [4.5,'Выстрел'],[5.1,'Смена магазина'],[6.5,'На изготовку'],
            [7.2,'Смена оружия'],[9,'Помпа'],[10.2,'Зарядка'],
            [11.6,'Прерывание · выстрел'],[12.6,'Дослать патрон'],[13.4,'Возврат к поиску']
        ]
        label=beats.filter(b=>b[0]<=t).at(-1)[1]
        function travel(start,n,dir){
            const u=t-start
            if(u<0) return
            const cycle=2*stepSeconds
            if(u>=(n+1)*cycle){
                worldOffset+=(dir===0?1:-1)*strideLength*(1+2*n)/100
                return
            }
            d=dir
            time=u
            phase='start'
            if(u>=stepSeconds){
                time-=stepSeconds
                phase='walk'
            }
            if(u>=stepSeconds+n*cycle){
                time-=n*cycle
                phase='stop'
                worldOffset+=(dir===0?1:-1)*strideLength*(.5+2*n)/100
            }else if(u>=stepSeconds) worldOffset+=(dir===0?1:-1)*strideLength/200
        }
        travel(0,1,0)
        travel(3.6,0,4)
        heading+=.49*pulse(1.65,2.15,5.1,6.7,t)
        pistolOut=pulse(2.7,3.6,7.2,8.1,t)
        longOut=pulse(8.1,9,13.4,14.3,t)
        if(t>=4.5&&t<5.1) recoilTime=t-4.5
        if(t>=5.1&&t<=6.5) magTime=t-5.1
        for(const shot of [9.24,11.6]){
            if(t>=shot&&t<shot+.9) pumpTime=recoilTime=t-shot
        }
        if(t>=10.2&&t<11.6) loadTime=t-10.2
        if(t>=12.6&&t<13.4) loadTime=t-12.6
    }
    if(id==='turn') heading+=PI*.5*ease(0,.9,t)
    if(['direct','search','track'].includes(id)) heading+=.78*sin(clock)
    if(id==='aim') aiming=ease(.04,.47,t)
    if(id==='fire'||id==='interrupt'&&t>=1.4) {
        recoilTime=t-(id==='interrupt'?1.4:0)
        if(e>=4) pumpTime=recoilTime
    }
    if(id==='reload') magTime=t
    if(id==='rack') pumpTime=t
    if(id==='load'||id==='interrupt'&&t<1.4) loadTime=t
    if(id==='swap'){
        if(e<2) pistolOut=ease(0,.9,t)
        else if(e<4){
            pistolOut=1-ease(0,.9,t)
            longOut=ease(.9,1.8,t)
        }else{
            longOut=1-ease(0,.9,t)
            pistolOut=ease(.9,1.8,t)
        }
    }
    if(id==='stow'){
        pistolOut*=1-ease(0,.9,t)
        longOut*=1-ease(0,.9,t)
    }
    const toggle=id==='off'||id==='on'
    if(id==='draw'||id==='tuck'){
        const u=id==='draw'?t:.8-t
        lampOut=+(u>=.4)
        lit=0
    }
    if(toggle) lit=+(id==='on'?t>=.24:t<.24)
    const hit=id==='hit'?pulse(0,.113,.167,.84,t):0
    const fall=id==='death'?keys(t/1.55,[0,0,.045,.105,.215,.37,.64,.93,1,.954,.974,1,1]):0
    const down=id==='take'?pulse(.05,.77,.96,1.72,t):0
    const interact=id==='use'?pulse(.1,.5,.72,1.13,t):0
    reach=Math.max(down,interact)
    const gaitPose=gait(phase,time,d)
    const {feet,world,weight}=gaitPose
    const fast=phase==='run'
    const sway=gaitPose.sway*(fast?1:.57)
    const opposition=gaitPose.opposition*(fast?.84:.66)
    const drop=gaitPose.drop*(fast?1:.34)
    world.y-=worldOffset*100
    for(const f of feet){
        f.pos=lerp(f.pos,v(f.s*22,55+8*f.s),ease(.14+.07*f.s,1,fall))
    }
    const shot=longOut>.5
    const recoil=keys(recoilTime/(shot?.40:.30),shot?[0,1,.89,.55,.2,-.1,-.07,-.02,0]:[0,1,.58,.04,-.13,-.05,0])
    const shoulderKick=keys((recoilTime-.032)/.41,[0,.8,1,.48,.14,-.08,0])
    const yaw=heading+.29*fall
    const tilt=yaw+.042*(1-Math.max(pistolOut,longOut))-(.20-.105*Math.max(pistolOut,longOut))*opposition-.045*sway+.13*shoulderKick+.17*hit-.09*pulse(.25,.6,.7,1.06,magTime)
    const breath=(.023-.014*weight)*sin(clock)
    const core=v(-1.75*sway,-(fast?3:.8)*weight-13*down+6*hit-37*fall+sin(clock)*(1.1-.85*weight)+drop*1.55+shoulderKick*(shot?7:3))
    const at=(x,y)=>local(core,yaw,x,y)
    const head=lerp(v(),at(0,-7),ease(0,.3,fall))
    const mag=pulse(.2,.36,.98,1.17,magTime)
    const load=loadTime>=0?loadTime%.8:-1
    const cancel=(id==='interrupt'||id==='demo')&&loadTime>=.8&&loadTime<1.4&&t<12.6
    const insert=cancel?pulse(0,.22,.24,.6,load):pulse(0,.18,.57,.8,load)
    const rack=24-8*keys((pumpTime-.16)/.69,[0,.02,.28,.79,1,1,.92,.66,.17,-.04,0])
    // Anchor both bores in the aim frame. Shoulders can breathe without dragging the sights.
    const brace=1-aiming+.45*hit+.55*reach
    const mount=(x,y)=>local(lerp(v(),core,fall),yaw,x,y)
    const pistolReach=33-15*(size-1)
    const gunReach=24-3*(size-1)
    const barrelLength=113.4/size-gunReach
    const pistol=lerp(at(22,9),mount(16/size,-pistolReach+9*brace+8*mag+8*recoil+21*fall),pistolOut)
    const gun=lerp(at(21,9),mount(18.4/size,-gunReach+7*brace+6*insert+8*recoil+24*fall),longOut)
    const pa=yaw+.63*fall
    const ga=yaw+1.14*fall
    const pistolScale=(.12+.88*pistolOut)*(63/size-pistolReach)/30
    const gunScale=.065+.935*longOut
    const fore=local(gun,ga,-2,-rack*gunScale)
    const pocket=at(-25,2)
    const port=local(gun,ga,-7,-14)
    // The lens shares the aim pivot and 0.18 world-unit offset of Flashlight beam.
    const light=local(head,yaw,0,-18/size)
    const touch=toggle?pulse(0,.18,.3,.48,t):['draw','tuck'].includes(id)?pulse(.02,.32,.47,.79,t):0
    const muzzle=shot?local(gun,ga,0,-barrelLength*gunScale):local(pistol,pa,0,-30*pistolScale)
    const cardPos=rotate(v(-22,-39),heading)
    const panelPos=rotate(v(-23,-41),heading)
    const cardHeld=id==='take'&&t>=.84&&t<1.6
    const arms=[]
    for(const s of [-1,1]){
        const shoulder=local(core,tilt,s*20.7,-2.6-.65*s)
        const swing=s*(opposition+.29*sway)
        // In plan view, relaxed arms hang below the shoulders. Only travel reveals the hands.
        const activity=Math.abs(swing)
        const empty=at(s*(20.4+activity+8*fall),-2-1.55*s-(fast?20:16)*swing+12*fall)
        let hand=empty
        if(s===1){
            hand=lerp(hand,pistol,ease(0,.18,pistolOut))
            hand=lerp(hand,gun,ease(0,.18,longOut))
        }else{
            hand=lerp(hand,local(pistol,pa,-8,1),ease(.25,.92,pistolOut))
            hand=lerp(hand,fore,ease(.17,.84,longOut))
            const exchange=pulse(.22,.56,.74,1.1,magTime)
            const magHand=lerp(local(pistol,pa,-5,4),pocket,exchange)
            const sweep=sin(PI*exchange)
            hand=lerp(hand,local(magHand,yaw,-8*sweep,-16*sweep),pulse(.04,.21,1.12,1.35,magTime))
            let shellHand=lerp(pocket,port,ease(.18,.55,load))
            if(cancel) shellHand=pocket
            else shellHand=local(shellHand,yaw,-10*sin(PI*ease(.18,.55,load)),-13*sin(PI*ease(.18,.55,load)))
            hand=lerp(hand,shellHand,insert)
            hand=lerp(hand,cardPos,down)
            if(id==='take'&&t>.96) hand=lerp(hand,pocket,pulse(.96,1.42,1.59,1.8,t))
            hand=lerp(hand,panelPos,interact)
            hand=lerp(hand,local(head,yaw,-13,-18),touch)
        }
        const bend=clamp(1-dist(hand,shoulder)/77)
        const inUse=ease(0,14,dist(hand,empty))
        const freeElbow=at(s*(22.5+1.45*activity),6.5-8.8*swing-1.3*s)
        const support=longOut*(1-reach)*(1-fall)
        const steady=Math.max(pistolOut,longOut)*(1-reach)*(1-fall)
        const curved=local(lerp(shoulder,hand,.48),yaw,s*(5+6*bend+(s<0?3*support:0)),4+7*bend+2*support)
        const hinge=at(s*(21+1.8*support),s<0?-19-4*support:-12+4*support)
        const bent=lerp(curved,hinge,steady*ease(9,28,-(hand.y-core.y)*cos(yaw)+(hand.x-core.x)*sin(yaw))*.83)
        const elbow=lerp(freeElbow,bent,Math.max(inUse,fall))
        const reachLength=dist(hand,elbow)
        const wrist=lerp(hand,elbow,Math.min(.65,6/Math.max(1,reachLength)))
        const gloveAngle=Math.atan2(hand.x-elbow.x,elbow.y-hand.y)
        arms.push({s,shoulder,elbow,wrist,hand,gloveAngle})
    }
    const shell=!cancel&&load>.24&&load<.55
    const flash=recoilTime>=0&&recoilTime<.084
    const armed=Math.max(pistolOut,longOut)
    return {feet,world,label,yaw,tilt,lampOut,breath,core,head,arms,hit,fall,pistol,gun,pa,ga,pistolOut,longOut,
        size,barrelLength,pistolScale,gunScale,light,lit,muzzle,flash,shot,recoil,mag:mag*(1-pulse(.48,.54,.74,.79,magTime)),shell,fore,rack,insert,cardHeld,cardPos,panelPos,armed}
}
