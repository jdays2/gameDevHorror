"use strict";
const $=id=>document.getElementById(id)
const cvs=$('stage'), ctx=cvs.getContext('2d')
const sky=new T.HemisphereLight(0xd7efff,0xa49184,1.52)
const key=new T.DirectionalLight(0xffe2b7,2.13)
key.position.set(-3,6,3)
key.castShadow=true
Object.assign(key.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.2,far:12})
key.shadow.camera.updateProjectionMatrix()
key.shadow.mapSize.set(1024,1024)
key.shadow.normalBias=.006
key.shadow.bias=-.00034
const rim=new T.DirectionalLight(0x87e3ff,2.42)
rim.position.set(3,3,-5)
scene.add(sky,rim,key)
const tiles=new T.TextureLoader().load(tileSource)
tiles.wrapS=tiles.wrapT=T.RepeatWrapping
const uniforms={
    tiles:{value:tiles}, scroll:{value:new T.Vector2()}, lightAt:{value:new T.Vector2()},
    direction:{value:new T.Vector2()}, enabled:{value:0}, mapMode:{value:0}
}
const floor=new T.Mesh(new T.PlaneGeometry(23,23),new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec2 ground;
        void main(){
            ground=position.xy;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
    fragmentShader:`varying vec2 ground;
        uniform sampler2D tiles;
        uniform vec2 scroll,lightAt,direction;
        uniform float enabled,mapMode;
        void main(){
            vec2 p=ground-lightAt;
            float r=length(p);
            float a=dot(p,direction)/max(.001,r);
            float cone=smoothstep(.766044,.913545,a);
            float spill=1.-smoothstep(.05,.65,r);
            float strength=(1.-smoothstep(.35,4.2,r))*cone;
            vec3 surface=texture2D(tiles,vec2(.043,.064)+(ground+scroll)/16.).rgb;
            float ambient=mix(.266,.029,mapMode);
            vec3 base=vec3(.78,.94,1.)*ambient;
            vec3 light=vec3(.95,1.,1.03)*(.78*strength+.15*spill)*enabled;
            gl_FragColor=vec4(surface*(base+light),1.);
        }`
}))
floor.rotation.x=-PI/2
scene.add(floor)
function contact(size,opacity){
    const m=new T.Mesh(new T.PlaneGeometry(size,size),new T.ShaderMaterial({
        transparent:true,depthWrite:false,uniforms:{strength:{value:opacity}},
        vertexShader:'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec2 p;uniform float strength;void main(){gl_FragColor=vec4(.001,.006,.012,strength*pow(max(0.,1.-length(p)*2.),2.));}'
    }))
    m.rotation.x=-PI/2
    m.position.y=.001
    scene.add(m)
    return m
}
const shade=contact(1.7,.95), footShadows=[contact(.56,.98),contact(.56,.98)]
function draw(id,e,t,d=0,bearing=0,angle=90,w=1000,h=700,title=true){
    const state=pose(id,e,t,d,bearing)

    for(const [i,m] of footShadows.entries()){
        const {pos,lift}=state.feet[i]
        m.position.set(pos.x,.002,pos.z+.046)
        m.material.uniforms.strength.value=(1-lift)*.98
        m.visible=actor.rotation.x>-.45
    }
    const a=angle*PI/180
    let height=2.52
    if(id==='death') height=2.98
    if($('scale').checked) height=9.2
    const target=v(0,.878,0)
    camera.position.copy(add(target,v(0,9,0)))
    camera.up.set(sin(a),0,cos(a))
    floor.rotation.order='YXZ'
    floor.rotation.y=a
    const shift=turn(add(strideBase,state.world),-a)
    uniforms.scroll.value.set(shift.x,-shift.z)
    lamp.updateWorldMatrix(true,false)
    const origin=turn(lamp.localToWorld(v(0,0,.12)),-a)
    const dir=turn(lamp.getWorldDirection(v()),-a)
    uniforms.lightAt.value.set(origin.x,-origin.z)
    uniforms.direction.value.set(dir.x,-dir.z).normalize()
    uniforms.enabled.value=state.lit*(1-ease(.39,.83,dir.y))
    uniforms.mapMode.value=+$('scale').checked
    camera.lookAt(target)
    Object.assign(camera,{top:height/2,bottom:-height/2,right:w/h*height/2,left:-w/h*height/2})
    camera.updateProjectionMatrix()
    if(cvs.width!==w||cvs.height!==h||renderer.domElement.width!==w){
        cvs.width=w
        cvs.height=h
        renderer.setSize(w,h,false)
    }
    const pain=state.hit*.5+state.fall*.7
    key.color.setHex(0xffe2b7).lerp(new T.Color(0xff2828),pain)
    rim.intensity=2.42*(1-pain)
    sky.intensity=1.52*(1-pain)
    renderer.render(scene,camera)
    ctx.drawImage(renderer.domElement,0,0)
    const darken=ctx.createRadialGradient(w*.5,h*.48,h*.18,w*.5,h*.48,h*.91)
    darken.addColorStop(0,'#04101500')
    darken.addColorStop(1,'#030b11ec')
    ctx.fillStyle=darken
    ctx.fillRect(0,0,w,h)
    if($('rig').checked){
        ctx.strokeStyle='#9aefea'
        ctx.lineWidth=2
        for(const b of body){
            for(const bone of [b.thigh,b.shin,b.sleeve,b.forearm]){
                const pts=[v(),v(0,1)].map(p=>bone.localToWorld(p).project(camera))
                ctx.beginPath()
                for(const p of pts) ctx.lineTo((1+p.x)*w/2,(1-p.y)*h/2)
                ctx.stroke()
            }
        }
    }
    if(title){
        ctx.save()
        ctx.scale(h/700,h/700)
        ctx.fillStyle='#f5bd68'
        ctx.font='bold 15px Arial'
        ctx.fillText('ES    /    012',32,41)
        ctx.fillStyle='#f0efe8'
        ctx.font='bold 25px Arial'
        ctx.fillText(state.label,32,76)
        ctx.font='17px Consolas,monospace'
        ctx.fillStyle='#ccd7d3'
        const end=700*w/h-32
        ctx.textAlign='right'
        ctx.fillText(t.toFixed(2)+' s',end,41)
        ctx.fillText(id==='demo'?(state.armed<.1?'ФОНАРЬ':state.shot?'ДРОБОВИК':'ПИСТОЛЕТ'):equipment[e].toUpperCase(),end,662)
        ctx.fillStyle='#f6b65c'
        ctx.fillRect(0,696,700*w/h*t/duration(id,e),4)
        ctx.restore()
    }
    return state
}
function sheet(id,e,d,bearing,angle,count=12,width=350,columns=4,output=$('sheets')){
    const h=Math.round(width*.74)
    const g=output.getContext('2d')
    output.width=width*columns
    output.height=Math.ceil(count/columns)*(h+33)+70
    g.fillStyle='#0d171a'
    g.fillRect(0,0,output.width,output.height)
    g.fillStyle='#ebba6d'
    g.font='bold 23px Arial'
    const len=duration(id,e)
    g.fillText(actions[id][0]+'    /    '+(id==='demo'?'Обход':equipment[e])+'    ·    '+len.toFixed(2)+' с    ·    '+(actions[id][3]?'цикл':'один проход'),17,43)
    for(let i=0;i<count;i++){
        let t=len*i/(count-(actions[id][3]?0:1))
        const beats={demo:[4.55,9.3,11.65],fire:[.05],interrupt:[.357,1.45],load:[.357]}
        for(const beat of beats[id]||[]){
            if(i===Math.round(beat*(count-1)/len)) t=beat
        }
        draw(id,e,t,d,bearing,angle,width,h,false)
        const x=(i%columns)*width,y=70+Math.floor(i/columns)*(h+33)
        g.drawImage(cvs,x,y)
        g.fillStyle='#cdd9d6'
        g.font='16px Consolas, monospace'
        g.fillText(('0'+(i+1)).slice(-2)+'   '+t.toFixed(3)+' с',x+12,y+h+21)
    }
    return output
}
let strideBase=v()
let id='demo',e=1,d=0,t=0,playing=true,old=performance.now()
const shotView=()=>[$('yaw').value*PI/180,+$('view').value]
function fresh(){
    draw(id,e,t,d,...shotView())
    $('time').value=t
    $('stamp').textContent=t.toFixed(2)+' / '+duration(id,e).toFixed(2)
    $('play').textContent=playing?'Пауза':'Пуск'
}
function refreshSheet(){
    if($('strip').open) sheet(id,e,d,...shotView())
    fresh()
}
const hints={
    demo:'Свет переходит с руки на грудь. После отхода — смена магазина, переход к помпе и выстрел во время зарядки.',
    walk:'Выберите направление шага. Стрелка вверх означает вперёд относительно нулевой наводки. Меняйте прицел независимо от ног.',
    load:'Четыре вставки с интервалом 0,8 с. Фонарь остаётся на груди.',
    interrupt:'Один патрон заряжен. Вторая вставка отменяется, кисть возвращается на цевьё. Затем выстрел и помпа.',
    reload:'Левая рука меняет магазин за 1,4 с. Свет закреплён на груди.',
    rack:'Работа цевья начинается через 0,16 с. Полный цикл занимает 0,85 с.'
}
for(const [k,[label]] of Object.entries(actions)) $('action').add(new Option(label,k))
for(const [i,name] of equipment.entries()) $('gear').add(new Option(name,i))
function select(k,gear,fromGear=false){
    if(fromGear&&actions[k][2]&&!actions[k][2].includes(gear)) k='idle'
    id=k
    strideBase.set(0,0,0)
    const choices=actions[k][2]
    e=choices&&!choices.includes(gear)?choices[0]:gear
    $('gear').value=e
    $('action').value=id
    $('guide').textContent=hints[k]?.replace(' Фонарь остаётся на груди.',e%2?' Фонарь остаётся на груди.':'').replace(' Свет закреплён на груди.',e%2?' Свет закреплён на груди.':'')||'Можно остановить движение в любой фазе, посмотреть хват с другой стороны и развернуть лист кадров.'
    $('loop').checked=!!actions[id][3]
    $('time').max=duration(id,e)
    playing=true
    t=0
    refreshSheet()
}
$('gear').onchange=()=>select(id,+$('gear').value,true)
$('action').onchange=()=>select($('action').value,e)
$('demo').onclick=()=>{reset();select('demo',1)}
for(const i of [7,0,1,6,-1,2,5,4,3]){
    const b=document.createElement('button')
    b.textContent=i<0?'·':'↑↗→↘↓↙←↖'[i]
    b.ariaLabel=i<0?'Стойка':'Курс '+(45*i)+'°'
    b.onclick=()=>{
        $('dirs').querySelector('.active')?.classList.remove('active')
        b.classList.add('active')
        d=Math.max(0,i)
        if(i<0) select('idle',e)
        else if(!['walk','track','search','start','stop'].includes(id)) select('walk',e)
        else select(id,e)
    }
    if(i===0) b.classList.add('active')
    $('dirs').append(b)
}
function angles(){
    $('degree').textContent=$('yaw').value+'°'
    $('angle').textContent=$('view').value+'°'
    fresh()
}
function reset(){
    $('yaw').value=0
    $('view').value=90
    angles()
    refreshSheet()
}
$('reset').onclick=reset
for(const k of ['view','yaw']){
    $(k).oninput=angles
    $(k).onchange=refreshSheet
}
$('rig').onchange=refreshSheet
$('scale').onchange=refreshSheet
$('strip').ontoggle=refreshSheet
$('save').onclick=()=>{
    const a=document.createElement('a')
    a.href=$('sheets').toDataURL()
    a.download=[id,e,d].join('-')+'.png'
    a.click()
}
function seek(time){
    playing=false
    t=Math.max(0,Math.min(duration(id,e),time))
    fresh()
}
$('time').oninput=()=>seek(+$('time').value)
$('play').onclick=()=>{
    if(t>=duration(id,e)) t=0
    playing=!playing
    fresh()
}
$('again').onclick=()=>select(id,e)
$('prev').onclick=()=>seek(t-1/60)
$('next').onclick=()=>seek(t+1/60)
window.onkeydown=event=>{
    if(event.target.matches('select,input')) return
    const key={Space:'play',ArrowLeft:'prev',ArrowRight:'next'}[event.code]
    if(key){
        event.preventDefault()
        $(key).click()
    }
}
function update(now){
    const dt=Math.max(0,now-old)/1000
    old=now
    if(playing){
        t+=dt*Number($('speed').value)
        if(t>=duration(id,e)){
            if($('loop').checked){
                const period=duration(id,e)
                if(actions[id][3]) strideBase.addScaledVector(gait('walk',period,d).world,id==='idle'?0:Math.floor(t/period))
                t%=period
            }
            else seek(duration(id,e))
        }
        fresh()
    }
    requestAnimationFrame(update)
}
if(!location.search.includes('export')){
    select('demo',1)
    requestAnimationFrame(update)
}
