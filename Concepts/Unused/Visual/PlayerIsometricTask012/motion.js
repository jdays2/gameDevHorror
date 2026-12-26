"use strict";
const equipment=['Свободные руки','Ручной фонарь','Пистолет','Пистолет + свет','Дробовик','Дробовик + свет']
// Base actions, durations in seconds, allowed loadouts and loop flag.
const actions={
    demo:['Смена в морге',15.6,[1]],
    idle:['Дыхание',2.4,null,true],
    start:['Начало шага',.3],
    walk:['Шаг в 8 направлениях',.6,null,true],
    stop:['Остановка',.3],
    turn:['Поворот на 90°',.9],
    search:['Осмотр на ходу',2.4,null,true],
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
function bind(node,a,b){
    const delta=b.clone().sub(a)
    node.position.copy(a)
    node.scale.y=delta.length()
    node.quaternion.setFromUnitVectors(up,delta.normalize())
}
// Two-link IK. The bend guide is projected onto the plane normal to the reach.
function joint(a,b,guide,length){
    const axis=b.clone().sub(a)
    const half=axis.length()/2
    axis.normalize()
    const bend=offset(guide,axis,-guide.dot(axis)).normalize()
    return offset(lerp(a,b,.5),bend,Math.sqrt(Math.max(0,length**2-half**2)))
}
function gait(phase,t,d){
    const a=-PI*d/4, dir=v(sin(a),0,cos(a)), step=.49
    let travel=0,weight=0,sway=0
    const feet=[]
    for(const {s} of body){
        const base=v(s*.146,0,-s*(.038+.102*Math.abs(dir.x)))
        let lift=0,f=0,rot=0
        if(phase==='walk'){
            const u=t/.3
            const cycle=(u+(s===1?1:0))%2
            const swing=Math.max(0,cycle-1)
            f=step*(.5-cycle+2*ease(0,1,swing))
            lift=sin(PI*swing)**2
            travel=u*step
            weight=1
            sway=sin(PI*u)
        }
        if(phase==='start'||phase==='stop'){
            const start=phase==='start'
            const u=start?t/.3:1-t/.3
            const swing=s===(start?-1:1)
            travel=(start?1:-1)*step*u*u/2
            f=-travel
            if(swing){
                f+=(start?1:-1)*step*ease(0,1,u)
                lift=sin(PI*u)**2
            }
            if(!start) travel+=step/2
            weight=u
            sway=(start?-1:1)*sin(PI*u)
        }
        if(phase==='turn'){
            const u=clamp((t-(s>0?0:.45))/.45)
            rot=PI*.5*ease(0,1,u)
            lift=sin(PI*u)**2
        }
        const pos=turn(offset(base,dir,f),rot)
        pos.y=.109+.121*lift
        feet.push({pos,lift,rot})
    }
    return {feet,world:dir.multiplyScalar(travel),sway,weight}
}
function pose(id,e,t,d=0,bearing=0){
    let phase=['start','stop','turn'].includes(id)?id:'idle'
    if(['walk','search','track'].includes(id)) phase='walk'
    let time=t, heading=bearing, pistolOut=+(e===2||e===3), longOut=+(e>=4)
    let lit=e%2, lampOut=lit, aiming=1, recoilTime=-1, pumpTime=-1
    let magTime=-1,loadTime=-1, reach=0, moveLamp=0, worldOffset=0
    let label=actions[id][0]
    const life=duration(id,e)
    const clock=actions[id][3]?t/life*2*PI:t*2*PI/2.4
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
            if(u>=n*.6+.6){
                worldOffset+=(dir===0?1:-1)*(.49+n*.98)
                return
            }
            d=dir
            time=u
            phase='start'
            if(u>=.3){
                time-=.3
                phase='walk'
            }
            if(u>=.3+n*.6){
                time-=n*.6
                phase='stop'
                worldOffset+=(dir===0?1:-1)*(.245+n*.98)
            }else if(u>=.3) worldOffset+=(dir===0?1:-1)*.245
        }
        travel(0,2,0)
        travel(3.6,1,4)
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
        lampOut=id==='draw'?ease(.16,.8,t):1-ease(0,.64,t)
        lit=0
    }
    if(toggle) lit=+(id==='on'?t>=.24:t<.24)
    const hit=id==='hit'?pulse(0,.113,.167,.84,t):0
    const fall=id==='death'?ease(.12,1.39,t):0
    const down=id==='take'?pulse(.05,.77,.96,1.72,t):0
    const interact=id==='use'?pulse(.1,.5,.72,1.13,t):0
    reach=Math.max(down,interact)
    if(!['demo','swap','stow'].includes(id)) moveLamp=+(e>=2)
    const walking=gait(phase,time,d)
    const {feet,weight,sway,world}=walking
    world.z+=worldOffset
    const yaw=heading+.082*sway+.018*sin(clock)
    const pitch=.097+.069*weight+.87*down-.29*hit
    const bob=.032*sway*sway+.009*sin(clock)
    const hip=v(.041*sway,.905+bob-.508*down-.093*hit-.141*sin(fall*PI),-.067*down-.072*hit)
    torso.position.copy(hip)
    torso.rotation.set(pitch,yaw,.095*hit-.027*sway,'YXZ')
    head.rotation.set(-pitch*.52+.038*sin(clock)+.29*down,.064*sin(clock),-.08*hit)
    const local=(x,y,z)=>add(hip,v(x,y,z).applyQuaternion(torso.quaternion))
    const aim=(x,y,z)=>add(hip,turn(v(x,y,z),heading))
    actor.rotation.x=-fall*PI/2
    actor.position.set(0,.314*fall-.006*sin(PI*fall),.88*fall)
    const shot=longOut>.5
    const recoil=pulse(0,.055,.075,shot?.39:.285,recoilTime)
    const mag=pulse(0,.29,1.11,1.4,magTime)
    const load=loadTime>=0?loadTime%.8:-1
    const cancel=(id==='interrupt'||id==='demo')&&loadTime>=.8&&loadTime<1.4&&t<12.6
    const insert=cancel?pulse(0,.22,.24,.6,load):pulse(0,.18,.57,.8,load)
    const pumpStroke=pulse(.16,.468,.51,.85,pumpTime)
    const brace=1-aiming+.5*hit+.72*reach+.51*fall
    const gripP=aim(-.068-.165*reach,.484-.277*brace-.15*mag+.056*recoil,.614-.268*brace-.181*mag-.086*recoil)
    const gripS=aim(-.121,.364-.127*brace-.065*insert,.282-.131*brace-.083*hit-.056*recoil)
    const holster=lerp(local(-.208,-.047,0),feet[0].pos,.14)
    const sling=local(.217,.364,-.229)
    pistol.position.copy(lerp(holster,gripP,pistolOut))
    pistol.position.y+=.211*sin(PI*pistolOut)
    pistol.position.add(turn(v(-.127*sin(PI*pistolOut),0,0),yaw))
    pistol.rotation.set(mix(1.49,.024+.65*brace-.33*recoil-.34*mag,pistolOut),yaw-.071*mag,-.53*mag,'YXZ')
    slide.position.z=-.06*pulse(0,.04,.055,.142,recoilTime)*pistolOut
    shotgun.position.copy(lerp(sling,gripS,longOut))
    shotgun.position.add(turn(v(.308*sin(PI*longOut),.076*sin(PI*longOut),.163*sin(PI*longOut)),yaw))
    shotgun.rotation.set(mix(1.48,.016+.56*brace-.223*recoil-.173*insert,longOut),yaw+.19*(1-longOut)-.19*insert,.1*(1-longOut)-.68*insert,'YXZ')
    pump.position.z=.319-.139*pumpStroke
    const gun=(node,x,y,z)=>add(node.position,v(x,y,z).applyQuaternion(node.quaternion))
    const fore=gun(shotgun,.012,.004,pump.position.z)
    const port=gun(shotgun,.068,-.019,.142)
    const pocket=local(.202,.082,.176)

    const extraction=pulse(.23,.41,.85,1.07,magTime)
    magazine.position.copy(lerp(gun(pistol,0,-.022-.149*extraction,0),pocket,pulse(.414,.598,.674,.86,magTime)))
    magazine.quaternion.copy(pistol.quaternion)
    const reloadHand=add(magazine.position,turn(v(.031,-.06,.009),yaw))
    const loadHand=lerp(pocket,port,ease(.218,.53,load))
    if(cancel) loadHand.copy(pocket)
    else loadHand.add(turn(v(.069,0,.16).multiplyScalar(pulse(.18,.34,.35,.55,load)),yaw))
    const tip=ease(.407,.55,load)
    shell.position.copy(add(loadHand,turn(v(-.054,.058,.077*(1-tip)),yaw)))
    shell.quaternion.copy(shotgun.quaternion)
    shell.visible=!cancel&&load>.17&&load<.55
    const armed=Math.max(pistolOut,longOut)
    const clip=local(.073,.441,.269)
    const handheld=aim(.219,.314+.042*sin(clock)-.22*hit,.52-.14*hit)
    const docked=Math.max(moveLamp,reach)
    lamp.position.copy(lerp(local(.231,.03,-.063),lerp(handheld,clip,docked),lampOut))
    lamp.position.y+=.083*sin(PI*lampOut)
    lamp.rotation.set(mix(1.55,.25-.224*armed+.065*sin(clock)*(1-armed),lampOut),yaw,0,'YXZ')
    lens.material.color.setHex(lit?0xfff5cf:0x677979)
    const weapon=shot?shotgun:pistol
    spark.position.copy(gun(weapon,0,.094,shot?.672:.229))
    spark.quaternion.copy(weapon.quaternion)
    spark.visible=recoilTime>=0&&recoilTime<.084
    spark.scale.setScalar(shot?1.36:.87)
    flash.intensity=spark.visible?2.3:0
    const card=turn(v(.213,.075,.477),heading)
    const control=turn(v(.258,1.24,.655),heading)
    pickup.visible=id==='take'&&t<1.616
    panel.visible=id==='use'
    panel.position.copy(control)
    panel.rotation.y=heading
    button.material=paints.get(t>.56?stripe:gold)
    let longest=0
    for(const [i,b] of body.entries()){
        const {s}=b,{pos,lift,rot}=feet[i]
        pos.z+=fall*(-.207-pos.z)
        pos.x+=fall*s*.123
        const top=add(hip,turn(v(.116*s,0,0),rot))
        const knee=joint(top,pos,turn(v(.127*s,0,1),rot),.441)
        bind(b.thigh,top,knee)
        bind(b.shin,knee,pos)
        b.boot.position.copy(pos)
        b.boot.rotation.set(.29*lift,rot+s*.113+.55*fall*s,0,'YXZ')
        const shoulder=local(s*.232,.503,0)
        let hand=aim(s*.335,-.046+.055*weight,.109+s*.209*sway)
        if(s<0){
            hand=lerp(hand,pistol.position,ease(0,.14,pistolOut))
            hand=lerp(hand,shotgun.position,ease(.47,.72,longOut))
        }else{
            const holdLight=lampOut*(1-ease(.28,1,docked))
            hand=lerp(hand,lamp.position,holdLight)
            hand=lerp(hand,gun(pistol,.067,-.026,.029),ease(.64,1,pistolOut))
            hand=lerp(hand,lerp(shotgun.position,fore,ease(.39,.89,longOut)),ease(.008,.229,longOut))
            if(id==='draw'||id==='tuck'){
                const u=id==='draw'?t:.8-t
                const hold=pulse(0,.16,.64,.8,u)
                hand=lerp(hand,lamp.position,e>=2?hold:ease(0,.16,u))
            }
            if(toggle) hand=lerp(hand,lamp.position,pulse(0,.18,.3,.48,t))
            hand=lerp(hand,reloadHand,pulse(.05,.235,1.08,1.379,magTime))
            hand=lerp(hand,loadHand,insert)
            hand=lerp(hand,add(card,v(0,.012,0)),down**1.63)
            if(id==='take'){
                if(t>.96) hand=lerp(hand,pocket,pulse(.96,1.39,1.62,1.8,t))
                pickup.position.copy(t<.84?add(card,v(0,-.064,0)):add(hand,v(0,-.076,0)))
            }
            hand=lerp(hand,add(control,turn(v(0,0,-.11),heading)),interact)
        }
        const elbow=joint(shoulder,hand,turn(v(1.34*s,-.44,-1),yaw),.343)
        bind(b.sleeve,shoulder,elbow)
        bind(b.forearm,elbow,hand)
        b.hand.position.copy(hand)
        b.hand.rotation.set(.11,yaw,0,'YXZ')
        longest=Math.max(longest,shoulder.distanceTo(hand))
    }
    return {hit,fall,world,label,longest,feet,armed,lit,shot,pumpStroke,insert,mag,recoil,heading}
}
