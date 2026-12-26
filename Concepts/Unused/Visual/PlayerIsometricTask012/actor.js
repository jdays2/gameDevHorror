"use strict";
const T=THREE, PI=Math.PI, {sin,cos}=Math
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=v(0,1,0), forward=v(0,0,1), side=v(1)
const clamp=x=>Math.min(1,Math.max(0,x))
const mix=(a,b,x)=>a+(b-a)*x
function ease(a,b,t){
    const x=clamp((t-a)/(b-a))
    return x*x*(3-2*x)
}
const pulse=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t))
const lerp=(a,b,t)=>a.clone().lerp(b,t)
const add=(a,...rest)=>rest.reduce((p,q)=>p.add(q),a.clone())
const offset=(p,q,s)=>p.clone().addScaledVector(q,s)
const turn=(p,angle)=>p.clone().applyAxisAngle(up,angle)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true})
const scene=new T.Scene(), camera=new T.OrthographicCamera(-2,2,1,-1,.01,24)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
function group(parent,x=0,y=0,z=0){
    const g=new T.Group()
    parent.add(g)
    g.position.set(x,y,z)
    return g
}
const cloth=0x36575b, dark=0x223c43, stripe=0xede1bf, gold=0xd5922f, fold=0xa6621c
const black=0x191e25, rubber=0x2b3035, steel=0x64737a, iron=0x37434c, leather=0x684635
const paints=new Map()
function part(parent,geometry,c,x=0,y=0,z=0){
    if(!paints.has(c)) paints.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}))
    const m=new T.Mesh(geometry,paints.get(c))
    m.position.set(x,y,z)
    m.castShadow=m.receiveShadow=true
    parent.add(m)
    return m
}
function box(p,c,x,y,z,w,h,d){
    return part(p,new T.BoxGeometry(w,h,d),c,x,y,z)
}
function oval(p,c,x,y,z,w,h,d,n=12){
    const m=part(p,new T.SphereGeometry(1,n,8),c,x,y,z)
    m.scale.set(w,h,d)
    return m
}
function tube(p,c,x,y,z,r,h,axis='z',n=12){
    const m=part(p,new T.CylinderGeometry(r,r,h,n),c,x,y,z)
    if(axis==='z') m.rotation.x=PI/2
    if(axis==='x') m.rotation.z=PI/2
    return m
}
// Cross sections [height, width radius, depth radius, forward shift, lateral shift].
function tailor(p,c,sections,n=12,wrinkle=0){
    const positions=[],indices=[]
    sections.forEach(([y,w,d,z=0,x=0],j)=>{
        for(let i=0;i<n;i++){
            const a=2*PI*(i+.5)/n
            const k=1+wrinkle*sin(i*21+j*13)
            positions.push(x+w*sin(a)*k,y,z+d*cos(a)*k)
            if(!j) continue
            const b=j*n+i,e=j*n+(i+1)%n
            indices.push(b-n,e-n,b,b,e-n,e)
        }
    })
    const start=(sections.length-1)*n
    for(let i=1;i<n-1;i++) indices.push(0,i+1,i,start,start+i,start+i+1)
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    return part(p,mesh,c)
}
const actor=group(scene), torso=group(actor), head=group(torso,0,.655,-.004)
head.scale.setScalar(.86)
tailor(torso,cloth,[[-.095,.193,.133],[.06,.202,.146],[.19,.177,.133],[.25,.214,.157,.01],[.44,.246,.165,.025],[.55,.216,.145,.034]],14,.05)
tailor(torso,gold,[[.394,.256,.186,.018],[.474,.279,.173,.027],[.558,.245,.156,.026],[.614,.148,.143,.03]],14,.045)
tailor(torso,fold,[[.56,.15,.138,.04],[.6,.206,.18,.044],[.659,.158,.155,.04]],12,.08)
box(torso,black,0,.282,.166,.015,.389,.019)
tailor(torso,black,[[.015,.224,.16],[.11,.213,.161]])
box(torso,steel,0,.064,.158,.099,.071,.019)
box(torso,rubber,0,.065,.17,.073,.045,.009)
for(const s of [-1,1]){
    const pack=group(torso,s*.16,.067,.107)
    pack.rotation.y=s*.76
    box(pack,rubber,0,0,0,.128,.15,.071)
    box(pack,black,0,.036,.04,.134,.064,.022)
    box(pack,steel,.012,0,.054,.025,.033,.008)
    const strap=group(torso,s*.154,.463,.15)
    strap.rotation.z=s*-.17
    box(strap,black,0,0,0,.052,.262,.033)
    box(strap,steel,0,.013,.018,.061,.061,.017)
    box(strap,rubber,0,.014,.03,.041,.032,.01)
    box(torso,black,s*.139,.561,.018,.062,.055,.285)
}
box(torso,black,0,.332,-.163,.34,.329,.11)
box(torso,0xa43d31,0,.309,-.235,.312,.206,.075)
box(torso,stripe,0,.305,-.275,.098,.031,.008)
box(torso,stripe,0,.305,-.275,.031,.098,.008)
tube(torso,0x8b7853,0,.476,-.222,.067,.35,'x')
for(const s of [-1,1]){
    box(torso,rubber,s*.114,.323,-.275,.034,.233,.014)
    tube(torso,rubber,s*.114,.476,-.222,.07,.038,'x')
    box(torso,steel,s*.114,.349,-.285,.042,.034,.01)
}
// Hood, goggles, respirator and the woven stripe over the crown.
tailor(head,gold,[[-.068,.156,.132,-.02],[-.014,.194,.167,-.038],[.026,.174,.159,-.039],[.163,.188,.208,-.018],[.241,.148,.164,-.029],[.285,.081,.092,-.03],[.295,.035,.048,-.032]],14,.047)
oval(head,black,0,.088,.1,.152,.165,.115)
oval(head,0x173944,0,.119,.176,.147,.086,.064)
for(const s of [-1,1]){
    const glass=group(head,.063*s,.125,.218)
    glass.rotation.y=s*.34
    box(glass,0x31606a,0,0,0,.117,.067,.022)
    box(glass,0x78a6a4,-.012,.022,.013,.078,.009,.004)
}
oval(head,steel,0,.025,.194,.101,.075,.076)
oval(head,iron,0,.015,.23,.051,.052,.043)
for(const s of [-1,1]){
    const filter=group(head,s*.093,.018,.193)
    filter.rotation.y=s*.75
    tube(filter,rubber,0,0,0,.052,.055)
    tube(filter,steel,0,0,.031,.042,.012)
    tube(filter,iron,0,0,.039,.027,.008)
}
function band(p,c,a,b,w,d){
    const bar=box(p,c,0,0,0,w,a.distanceTo(b)+.004,d)
    bar.position.copy(lerp(a,b,.5))
    bar.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
}
const seam=[[.191,.209],[.251,.144],[.293,.059],[.3,-.081],[.249,-.198],[.162,-.237],[.078,-.215]]
for(let i=1;i<seam.length;i++) band(head,stripe,v(0,...seam[i-1]),v(0,...seam[i]),.047,.014)
function limbs(s){
    const thigh=group(actor),shin=group(actor),boot=group(actor)
    const sleeve=group(actor),forearm=group(actor),hand=group(actor)
    // Local +Y follows the bone. Normalized lengths are set by bind().
    tailor(thigh,cloth,[[-.1,.092,.112],[.14,.117,.126],[.47,.108,.117],[.78,.089,.094],[.86,.109,.097],[1.07,.083,.083]],12,.055)
    tailor(shin,cloth,[[-.1,.08,.082],[.02,.098,.103],[.11,.087,.09],[.26,.098,.099],[.69,.084,.082],[.8,.095,.093],[.89,.09,.09],[.97,.069,.073]],12,.062)
    tailor(shin,stripe,[[.52,.094,.094],[.66,.092,.092]])
    oval(shin,dark,0,0,0,.091,.179,.086)
    tailor(thigh,dark,[[.36,.118,.128],[.462,.117,.126]])
    if(s===-1) box(thigh,rubber,-.114,.399,0,.062,.34,.143)
    box(boot,black,0,-.084,.043,.164,.05,.297)
    oval(boot,rubber,0,-.049,.054,.088,.061,.155)
    tube(boot,black,0,.014,-.013,.082,.141,'y')
    for(let j=0;j<3;j++) box(boot,steel,0,.034-j*.021,.062+j*.018,.087,.01,.013)
    tailor(sleeve,cloth,[[-.17,.073,.073],[.11,.102,.11],[.56,.096,.091],[.82,.081,.089],[.93,.094,.091],[1.1,.072,.078]],12,.054)
    tailor(sleeve,gold,[[-.234,.044,.049],[-.145,.09,.087],[.025,.112,.122],[.302,.113,.114]],12,.035)
    tailor(sleeve,stripe,[[.449,.106,.103],[.655,.1,.1]])
    tailor(forearm,cloth,[[-.15,.073,.078],[0,.09,.087],[.27,.091,.089],[.57,.081,.08],[.63,.092,.085],[.8,.07,.073],[.865,.073,.07]],12,.069)
    tailor(forearm,rubber,[[.756,.074,.077],[.966,.065,.065]])
    oval(hand,rubber,0,0,0,.061,.067,.076)
    for(let j=0;j<4;j++) oval(hand,black,-s*.029,.039-j*.027,.033,.043,.017,.052,8)
    oval(hand,iron,-s*.049,.04,-.007,.025,.032,.054)
    return {s,thigh,shin,boot,sleeve,forearm,hand}
}
const body=[limbs(-1),limbs(1)]
const pistol=group(actor), slide=group(pistol), magazine=group(actor)
box(pistol,rubber,0,-.004,0,.058,.146,.074)
box(pistol,black,0,.053,.061,.062,.04,.19)
box(slide,iron,0,.093,.081,.081,.061,.285)
box(slide,steel,0,.116,.086,.082,.019,.252)
box(slide,black,0,.13,.194,.015,.018,.018)
tube(slide,black,0,.094,.225,.021,.009)
box(magazine,iron,0,0,0,.049,.135,.059)
box(magazine,black,0,-.065,0,.062,.018,.073)
const shotgun=group(actor),pump=group(shotgun),shell=group(actor)
box(shotgun,leather,0,.037,-.154,.078,.104,.264)
box(shotgun,black,0,.031,-.292,.088,.133,.028)
box(shotgun,iron,0,.072,.099,.084,.084,.235)
box(shotgun,leather,0,-.001,0,.064,.12,.071)
box(shotgun,black,-.042,.076,.113,.005,.041,.099)
tube(shotgun,iron,0,.091,.423,.031,.49)
tube(shotgun,black,0,.091,.669,.021,.006)
tube(shotgun,black,0,.033,.412,.024,.444)
tube(shotgun,black,0,.091,.597,.036,.038)
tube(pump,0x986543,0,.038,0,.063,.19)
for(let i=-3;i<=3;i++) tube(pump,0x51382c,0,.038,i*.023,.065,.008)
tube(shell,0xe24628,0,0,0,.024,.097)
tube(shell,0xe8a74a,0,0,-.045,.026,.021)
const lamp=group(actor)
tube(lamp,black,0,0,0,.041,.164)
tube(lamp,steel,0,0,.074,.058,.067)
tube(lamp,rubber,0,0,.108,.06,.018)
const lens=tube(lamp,stripe,0,0,.119,.048,.007)
lens.material=new T.MeshBasicMaterial({color:0xffedbb})
const dock=box(torso,black,.073,.435,.21,.113,.119,.086)
const spark=group(actor)
for(let i=0;i<7;i++){
    const ray=oval(spark,0xffcc67,.037*sin(i*5),.034*cos(i*5),.079,.025,.024,.071+.052*cos(i*4))
    ray.rotation.x=-.46*cos(i*5)
    ray.rotation.y=.46*sin(i*5)
    ray.material=new T.MeshBasicMaterial({color:i%2?0xffaf46:0xfff7c6})
}
const flash=new T.PointLight(0xffb85c,0,2.6)
spark.add(flash)
// The overhead light pattern lives on the floor and uses the lamp transform.
const pickup=group(actor)
box(pickup,0x669c86,0,0,0,.126,.014,.082)
box(pickup,stripe,.031,.008,0,.029,.004,.077)
const panel=group(actor)
box(panel,rubber,0,-.62,0,.099,1.19,.08)
box(panel,iron,0,0,0,.18,.215,.087)
const button=box(panel,gold,0,.091,-.053,.103,.044,.084)
