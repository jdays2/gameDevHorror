"use strict"
const $=id=>document.getElementById(id)
const cvs=$('stage'),ctx=cvs.getContext('2d')
const tiles=new Image()
tiles.src=tileSource
let surface
const art=brush(ctx)
const cone=document.createElement('canvas')
cone.width=cone.height=1024
const lightPen=cone.getContext('2d')
lightPen.translate(512,512)
const beam=lightPen.createRadialGradient(0,0,10,0,0,512)
beam.addColorStop(0,'#e6eeeeb0')
beam.addColorStop(.52,'#bbc9c976')
beam.addColorStop(1,'#c7dbe000')
lightPen.globalCompositeOperation='lighter'
lightPen.fillStyle=beam
lightPen.globalAlpha=1/32
for(let j=0;j<32;j++){
    const a=(24+16*ease(0,31,j))*PI/180
    lightPen.beginPath()
    lightPen.moveTo(0,0)
    lightPen.arc(0,0,512,-PI/2-a,-PI/2+a)
    lightPen.closePath()
    lightPen.fill()
}
function ground(g,r,scale,angle,target){
    if(!tiles.naturalWidth) return
    const shift=rotate(add(r.world,strideBase),angle)
    if(!surface) surface=g.createPattern(tiles,'repeat')
    function texture(alpha){
        g.save()
        g.globalAlpha=alpha
        g.translate(-shift.x%1600-70,-shift.y%1600-85)
        g.scale(1600/tiles.width,1600/tiles.height)
        g.fillStyle=surface
        g.fillRect(-3400,-3400,6800,6800)
        g.restore()
    }
    g.save()
    g.translate(target.x,target.y)
    g.scale(scale,scale)
    texture($('scale').checked?.038:.24)
    g.rotate(angle)
    if(r.lit){
        g.save()
        g.translate(r.light.x,r.light.y)
        g.rotate(r.yaw)
        g.globalCompositeOperation='screen'
        g.drawImage(cone,-420,-420,840,840)
        g.restore()
    }
    if(r.flash){
        const {x,y}=r.muzzle
        const glow=g.createRadialGradient(x,y,0,x,y,100)
        glow.addColorStop(0,'#ffcf87ab')
        glow.addColorStop(1,'#fd984600')
        g.fillStyle=glow
        g.fillRect(x-100,y-100,200,200)
    }
    const shadow=g.createRadialGradient(0,0,18,0,0,62)
    shadow.addColorStop(0,'#000b')
    shadow.addColorStop(1,'#0000')
    g.fillStyle=shadow
    g.fillRect(-65,-65,130,130)
    g.restore()
}
function sprite(g,r,x,y,scale,angle=0,rig=false){
    g.save()
    g.translate(x,y)
    g.scale(scale,scale)
    g.rotate(angle)
    brush(g).paint(r,rig)
    g.restore()
}
function draw(id,e,t,d=0,bearing=0,angle=90,w=1000,h=700,title=true){
    const state=pose(id,e,t,d,bearing)
    if(cvs.width!==w||cvs.height!==h){
        cvs.width=w
        cvs.height=h
    }
    const a=angle*PI/180
    const scale=h/($('scale').checked?920:245)
    const center=v(w/2,h/2)
    ctx.fillStyle='#061015'
    ctx.fillRect(0,0,w,h)
    ground(ctx,state,scale,a,center)
    ctx.save()
    ctx.translate(center.x,center.y)
    ctx.scale(scale,scale)
    ctx.rotate(a)
    if(id==='take'&&t<.84) art.stamp(state.cardPos,0,art.card)
    if(id==='use') art.stamp(state.panelPos,bearing,()=>{
        art.box(-11,-15,22,23,2,slate)
        art.box(-6,-8,12,12,1,t>.56?'#75d7b0':amber)
    })
    if(state.flash){
        art.stamp(state.muzzle,state.shot?state.ga:state.pa,()=>{
            ctx.fillStyle='#ffe6a6'
            ctx.fill(new Path2D('M-2 1L-11 -10L-4 -7L1 -23L5 -9L13 -14L3 1Z'))
            ctx.fillStyle='#fffcde'
            ctx.fill(new Path2D('M-2 0L0 -13L4 0Z'))
        })
    }
    art.paint(state,$('rig').checked)
    ctx.restore()
    const darken=ctx.createRadialGradient(w*.5,h*.48,h*.19,w*.5,h*.48,h*.91)
    darken.addColorStop(0,'#04101500')
    darken.addColorStop(1,state.hit>.4?'#9e241dcc':'#030b11ec')
    ctx.fillStyle=darken
    ctx.fillRect(0,0,w,h)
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
    demo:'Левая рука защёлкивает фонарь на левой плечевой лямке. После отхода — смена магазина, переход к помпе и выстрел во время зарядки.',
    run:'Быстрый цикл для сравнения. Основное движение — ходьба.',
    walk:'Выберите направление шага. Стрелка вверх означает вперёд относительно нулевой наводки. Меняйте прицел независимо от ног.',
    load:'Четыре вставки с интервалом 0,8 с. Фонарь остаётся на левой лямке.',
    interrupt:'Один патрон заряжен. Вторая вставка отменяется, кисть возвращается на цевьё. Затем выстрел и помпа.',
    reload:'Левая рука меняет магазин за 1,4 с. Свет закреплён на левой лямке.',
    rack:'Работа цевья начинается через 0,16 с. Полный цикл занимает 0,85 с.'
}
for(const [k,[label]] of Object.entries(actions)) $('action').add(new Option(label,k))
for(const [i,name] of equipment.entries()) $('gear').add(new Option(name,i))
function select(k,gear,fromGear=false){
    if(fromGear&&actions[k][2]&&!actions[k][2].includes(gear)) k='idle'
    id=k
    strideBase=v()
    const choices=actions[k][2]
    e=choices&&!choices.includes(gear)?choices[0]:gear
    $('gear').value=e
    $('action').value=id
    $('guide').textContent=hints[k]?.replace(' Фонарь остаётся на левой лямке.',e%2?' Фонарь остаётся на левой лямке.':'').replace(' Свет закреплён на левой лямке.',e%2?' Свет закреплён на левой лямке.':'')||'Можно остановить движение в любой фазе, посмотреть хват с другой стороны и развернуть лист кадров.'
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
        else if(!['walk','run','track','search','start','stop'].includes(id)) select('walk',e)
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
                if(actions[id][3]&&id!=='idle'){
                    const stride=gait(id==='run'?'run':'walk',period,d).world
                    const loops=Math.floor(t/period)
                    strideBase=add(strideBase,v(loops*stride.x,loops*stride.y))
                }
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

$('png').onclick=()=>{
    const png=document.createElement('canvas')
    png.width=png.height=512
    const [bearing,angle]=shotView()
    sprite(png.getContext('2d'),pose(id,e,t,d,bearing),256,256,2,angle*PI/180)
    const a=document.createElement('a')
    a.download=[id,e,d,Math.round(t*1000)].join('-')+'.png'
    a.href=png.toDataURL()
    a.click()
}
