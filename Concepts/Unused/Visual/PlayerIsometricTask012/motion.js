"use strict";
const equipment=['Свободные руки','Ручной фонарь','Пистолет','Пистолет + свет','Дробовик','Дробовик + свет']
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
    draw:['Достать фонарь',.8,[0,2,4]],
    on:['Включить',.48,[1,3,5]],
    direct:['Направить свет',1.8,[1,3,5]],
    off:['Выключить',.48,[1,3,5]],
    tuck:['Убрать фонарь',.8,[1,3,5]],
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
const strideLength=56
function keys(u,values){
    const f=clamp(u)*(values.length-1)
    const i=Math.floor(f)
    return mix(values[i],values[Math.min(i+1,values.length-1)],f-i)
}
function gait(phase,t,d){
    const running=phase==='run'
    const a=PI*d/4, dir=v(sin(a),-cos(a)), step=running?70:strideLength
    let travel=0,weight=0,sway=0,opposition=0,drop=0
    const feet=[]
    for(const s of [-1,1]){
        const base=v(s*11,s*(1+14*Math.abs(dir.x)))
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
        const pos=add(rotate(base,phase==='turn'?rot:0),v(f*dir.x+s*4*lift,f*dir.y))
        feet.push({s,pos,lift,rot})
    }
    return {feet,world:v(dir.x*travel,dir.y*travel),sway,weight,opposition:opposition*dir.y*-1,drop}
}
function pose(id,e,t,d=0,bearing=0,game=false){
    let phase=['start','stop','turn'].includes(id)?id:'idle'
    if(['walk','search','track'].includes(id)) phase='walk'
    if(id==='run') phase='run'
    let time=t, heading=bearing, pistolOut=+(e===2||e===3), longOut=+(e>=4)
    let lit=e%2, lampOut=lit, aiming=1, recoilTime=-1, pumpTime=-1
    let magTime=-1,loadTime=-1, reach=0, moveLamp=0, worldOffset=0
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
        moveLamp=pulse(2.19,2.96,14.2,15.05,t)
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
        moveLamp=e<2?ease(.01,.5,t):1
    }
    if(id==='stow'){
        pistolOut*=1-ease(0,.9,t)
        longOut*=1-ease(0,.9,t)
        moveLamp=1-ease(.58,.9,t)
    }
    const toggle=id==='off'||id==='on'
    if(id==='draw'||id==='tuck'){
        const u=id==='draw'?t:.8-t
        lampOut=ease(.16,e>=2?.60:.80,u)
        lit=0
    }
    if(toggle) lit=+(id==='on'?t>=.24:t<.24)
    const hit=id==='hit'?pulse(0,.113,.167,.84,t):0
    const fall=id==='death'?keys(t/1.55,[0,0,.045,.105,.215,.37,.64,.93,1,.954,.974,1,1]):0
    const down=id==='take'?pulse(.05,.77,.96,1.72,t):0
    const interact=id==='use'?pulse(.1,.5,.72,1.13,t):0
    reach=Math.max(down,interact)
    if(!['demo','swap','stow'].includes(id)) moveLamp=+(e>=2)
    const gaitPose=gait(phase,time,d)
    const {feet,world,weight}=gaitPose
    const fast=phase==='run'
    const sway=gaitPose.sway*(fast?1:.64)
    const opposition=gaitPose.opposition*(fast?1:.53)
    const drop=gaitPose.drop*(fast?1:.34)
    world.y-=worldOffset*100
    for(const f of feet){
        f.pos=lerp(f.pos,v(f.s*22,55+8*f.s),ease(.14+.07*f.s,1,fall))
    }
    const shot=longOut>.5
    const recoil=keys(recoilTime/(shot?.40:.30),shot?[0,1,.89,.55,.2,-.1,-.07,-.02,0]:[0,1,.58,.04,-.13,-.05,0])
    const shoulderKick=keys((recoilTime-.032)/.41,[0,.8,1,.48,.14,-.08,0])
    const yaw=heading+.17*hit+.29*fall
    const tilt=yaw-.19*opposition-.072*sway+.13*shoulderKick
    const breath=(.023-.014*weight)*sin(clock)
    const core=v(-4.1*sway,-(fast?5:1.5)*weight-13*down+6*hit-37*fall+sin(clock)*(2.15-1.4*weight)+drop*2.6+shoulderKick*(shot?7:3))
    const at=(x,y)=>local(core,yaw,x,y)
    const head=at(1.7*opposition,-4-5*down+3*hit-3*fall+breath*38-1.5*drop-2*shoulderKick)
    const look=-.045*opposition-.14*hit
    const mag=pulse(.2,.36,.98,1.17,magTime)
    const load=loadTime>=0?loadTime%.8:-1
    const cancel=(id==='interrupt'||id==='demo')&&loadTime>=.8&&loadTime<1.4&&t<12.6
    const insert=cancel?pulse(0,.22,.24,.6,load):pulse(0,.18,.57,.8,load)
    const rack=(game?32:35)-(game?12:15)*keys((pumpTime-.16)/.69,[0,.02,.28,.79,1,1,.92,.66,.17,-.04,0])
    const brace=1-aiming+.45*hit+.8*reach+.58*fall
    // Player.prefab keeps the authoritative muzzle at (0.16, 0.63), scaled with the held weapon.
    const shortGrip=game?v(16,-39):v(8,-56)
    const longGrip=game?v(18.4,-36):v(12,-29)
    const barrelLength=game?77.4:65
    const pistol=lerp(at(19,10),at(shortGrip.x+19*brace,shortGrip.y+26*brace+20*mag+14*recoil),pistolOut)
    const gun=lerp(at(0,9),at(longGrip.x+8*brace,longGrip.y+10*brace+11*recoil+33*fall),longOut)
    const pa=yaw+1.13*(1-pistolOut)+.54*mag+.78*brace*pistolOut
    const ga=yaw-1.57*(1-longOut)+.38*insert+(.48*brace+.91*fall)*longOut
    const arc=sin(PI*longOut)
    gun.x-=28*arc*cos(yaw)
    gun.y-=28*arc*sin(yaw)
    const fore=local(gun,ga,-2,-rack)
    const pocket=at(-30,0)
    const port=local(gun,ga,-7,-14)
    // The webbing follows the jacket. Its pivot keeps the beam on the aim axis.
    const strap=local(core,tilt,-18,7)
    const socket=local(core,tilt,-18,-13)
    const docking=Math.max(moveLamp,reach)
    const docked=ease(0,.62,docking)
    const handheld=at(-23,-46+2*sin(clock)+3*opposition)
    const lamp=lerp(at(-22,9),lerp(handheld,socket,docked),lampOut)
    const clipped=docked===1&&lampOut===1
    let torchGrip=lampOut*(1-ease(.67,1,docking))
    if(id==='draw'||id==='tuck'){
        const u=id==='draw'?t:.8-t
        torchGrip=e>=2?pulse(0,.16,.64,.8,u):ease(0,.16,u)
    }
    const light=local(lamp,yaw,0,-14)
    const muzzle=shot?local(gun,ga,0,-barrelLength):local(pistol,pa,0,game?-24:-25)
    const cardPos=rotate(v(-27,-60),heading)
    const panelPos=rotate(v(-29,-67),heading)
    const cardHeld=id==='take'&&t>=.84&&t<1.6
    const arms=[]
    for(const s of [-1,1]){
        const shoulder=local(core,tilt,s*22,0)
        const swing=s*(opposition+.16*sway)
        // In plan view, relaxed arms hang below the shoulders. Only travel reveals the hands.
        const activity=Math.abs(swing)
        const empty=at(s*(24.5+2*activity+12*fall),-26*swing+16*fall)
        let hand=empty
        if(s===1){
            hand=lerp(hand,pistol,ease(0,.18,pistolOut))
            hand=lerp(hand,gun,ease(.44,.8,longOut))
        }else{
            hand=lerp(hand,local(pistol,pa,-8,1),ease(.55,1,pistolOut))
            hand=lerp(hand,lerp(gun,fore,ease(.4,.89,longOut)),ease(0,.25,longOut))
            const magHand=lerp(local(pistol,pa,-6,8),pocket,pulse(.32,.6,.76,1.06,magTime))
            hand=lerp(hand,magHand,pulse(.05,.25,1.05,1.34,magTime))
            let shellHand=lerp(pocket,port,ease(.18,.55,load))
            if(cancel) shellHand=pocket
            else shellHand=local(shellHand,yaw,-10*sin(PI*ease(.18,.55,load)),-13*sin(PI*ease(.18,.55,load)))
            hand=lerp(hand,shellHand,insert)
            hand=lerp(hand,cardPos,down)
            if(id==='take'&&t>.96) hand=lerp(hand,pocket,pulse(.96,1.42,1.59,1.8,t))
            hand=lerp(hand,panelPos,interact)
            // Reach the latch first. Only release the grip after the body is seated.
            hand=lerp(hand,lamp,torchGrip)
            if(toggle) hand=lerp(hand,lamp,pulse(0,.18,.3,.48,t))
        }
        const bend=clamp(1-dist(hand,shoulder)/77)
        const inUse=ease(0,14,dist(hand,empty))
        const freeElbow=at(s*(26.5+6*activity),9.5-14*swing)
        const support=longOut*(1-reach)*(1-fall)
        const bent=local(lerp(shoulder,hand,.48),yaw,s*(5+8*bend+5*support),8+9*bend+3*support)
        const elbow=lerp(freeElbow,bent,Math.max(inUse,fall))
        const reachLength=dist(hand,elbow)
        const wrist=lerp(hand,elbow,Math.min(.65,6/Math.max(1,reachLength)))
        const gloveAngle=Math.atan2(hand.x-elbow.x,elbow.y-hand.y)
        arms.push({s,shoulder,elbow,wrist,hand,gloveAngle})
    }
    const shell=!cancel&&load>.17&&load<.55
    const flash=recoilTime>=0&&recoilTime<.084
    const armed=Math.max(pistolOut,longOut)
    return {feet,world,label,yaw,tilt,lampOut,breath,core,head,look,arms,hit,fall,pistol,gun,pa,ga,pistolOut,longOut,
        barrelLength,strap,socket,clipped,torchGrip,lamp,light,lit,muzzle,flash,shot,recoil,mag,shell,fore,rack,insert,cardHeld,cardPos,panelPos,armed}
}
