"use strict";
// Coordinates are on the drawing plane. The figure looks up. One unit = 100 drawing pixels.
const PI=Math.PI,{sin,cos}=Math
const clamp=x=>Math.max(0,Math.min(1,x))
const mix=(a,b,t)=>a+(b-a)*t
function ease(a,b,t){
    const u=clamp((t-a)/(b-a))
    return u*u*(3-2*u)
}
const pulse=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t))
const v=(x=0,y=0)=>({x,y})
const add=(p,q)=>v(p.x+q.x,p.y+q.y)
const rotate=(p,a)=>v(p.x*cos(a)-p.y*sin(a),p.y*cos(a)+p.x*sin(a))
const lerp=(p,q,t)=>v(mix(p.x,q.x,t),mix(p.y,q.y,t))
const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
const local=(p,a,x,y)=>add(p,rotate(v(x,y),a))
const ink='#1c2426',fabricGold='#cf8d32',shade='#906031',edge='#e7ba68'
const amber='#eeb14a',rust='#a66b2c',tape='#dbd4b9'
const slate='#3e494b',black='#272e31',steel='#778182'
const stamps=new Map()
function brush(g){
    g.lineCap='round'
    g.lineJoin='round'
    function path(d,fill,line=ink,w=1.15){
        let p=stamps.get(d)
        if(!p){
            p=new Path2D(d)
            stamps.set(d,p)
        }
        if(fill){
            g.fillStyle=fill
            g.fill(p)
        }
        if(line){
            g.lineWidth=w
            g.strokeStyle=line
            g.stroke(p)
        }
    }
    function box(x,y,w,h,r,c,outline=ink,weight=1.15){
        g.beginPath()
        g.roundRect(x,y,w,h,r)
        g.fillStyle=c
        g.fill()
        if(outline){
            g.lineWidth=weight
            g.strokeStyle=outline
            g.stroke()
        }
    }
    function stamp(p,a,fn,sx=1,sy=1){
        g.save()
        g.translate(p.x,p.y)
        g.rotate(a)
        g.scale(sx,sy)
        fn()
        g.restore()
    }
    const mark=(d,c,w=1)=>path(d,null,c,w)
    function stroke(a,b,width,color){
        g.beginPath()
        g.moveTo(a.x,a.y)
        g.lineTo(b.x,b.y)
        g.lineWidth=width
        g.strokeStyle=color
        g.stroke()
    }
    function boot(){
        path('M-7 7L-7 -9C-7 -18 6 -19 7 -10L7 8Q2 12 -7 7Z',black)
        path('M-6 -7Q-5 -17 3 -14L6 -8Q-1 -10 -6 -7Z','#485354',null)
        box(-7,-2,14,9,3,black,null)
    }
    function lens(){
        box(-5,-1.6,10,3.2,.9,'#fff7c6',null)
    }
    function housing(){
        box(-7,-4,14,8,2,black)
        box(-5,-1.6,10,3.2,.9,'#99b3b5',null)
        box(-2,2,4,1.5,.5,amber,null)
    }
    function hood(mounted,on){
        // Sealed visor, twin filter housings and a welded seam on a coated fabric hood.
        box(-15,-10,30,23,10,black)
        for(const side of [-1,1]){
            stamp(v(side*14,-7),side*.45,()=>{
                box(-3.6,-5,7.2,10,2,black)
                box(-2.8,-3,5.6,4,1,slate,null)
                mark('M-2 -2H2',steel,.9)
            })
        }
        path('M-14 -7Q-13 -19 0 -19Q13 -19 14 -7L12 2H-12Z',black)
        path('M-11 -9Q-8 -17 0 -17Q9 -17 11 -9L9 -5H-10Z','#456569',null)
        mark('M-9 -11Q-7 -15 -2 -15','#91b3ae',1.5)
        path('M-15 -4Q-13 -12 0 -12Q13 -12 15 -4L15 5Q13 16 0 17Q-14 17 -15 5Z',rust)
        path('M-14 -4Q-10 -11 0 -11Q12 -11 14 -4L13 4Q10 12 0 13Q-14 13 -14 -4Z',amber,null)
        path('M-12 -2Q-10 -9 -2 -9L3 -9Q-7 -7 -12 -2Z','#f7cc78',null)
        mark('M-10 9Q0 14 10 9','#bb8034',1.1)
        path('M-13 2Q-8 6 -1 4L8 2Q1 8 -7 7Z','#f3be60',null)
        if(mounted){
            mark('M-14 -3Q-1 -12 14 -3',black,4)
            box(-3,-15,6,8,1,slate)
            stamp(v(0,-18),0,housing)
            if(on) stamp(v(0,-18),0,lens)
        }
    }
    function hoodScale(size){
        return (.73+.63*(size-1))/size
    }
    function fitHood(size,mounted,on){
        const scale=hoodScale(size)
        stamp(v(0,18*scale-18/size),0,()=>hood(mounted,on),scale,scale)
    }
    function accessory(name,size=1){
        if(name==='Hood'||name==='HoodMounted') fitHood(size,name==='HoodMounted',false)
        if(name==='Lens'){
            const scale=hoodScale(size)
            stamp(v(),0,lens,scale,scale)
        }
        if(name==='HeadlampPickup'){
            const band='M-6 -22C-51 -20 -39 29 2 28C39 27 51 -22 6 -22Z'
            mark(band,ink,13)
            mark(band,slate,9)
            mark(band,'#ac864b',2)
            box(-8,20,16,15,3,steel)
            box(-5,24,10,7,1,black)
            stamp(v(0,-21),0,housing,3.1,3.3)
        }
    }
    // All contours run clockwise. Paint the outside stroke first, then fill
    // their union once so that no outline survives inside either shoulder.
    function taper(p,q,r0,r1){
        const angle=Math.atan2(q.y-p.y,q.x-p.x)
        const left=angle-PI/2
        const right=angle+PI/2
        g.moveTo(p.x+cos(right)*r0,p.y+sin(right)*r0)
        g.arc(p.x,p.y,r0,right,left+2*PI)
        g.arc(q.x,q.y,r1,left,right)
        g.closePath()
    }
    function shoulders(r){
        stamp(r.core,r.tilt,()=>{
            g.moveTo(0,-10)
            g.bezierCurveTo(12,-10,22,-6,22,1)
            g.bezierCurveTo(22,10,14,17,0,18)
            g.bezierCurveTo(-14,17,-22,10,-22,1)
            g.bezierCurveTo(-22,-6,-12,-10,0,-10)
            g.closePath()
        },1+r.breath,1)
        for(const {s,shoulder,elbow} of r.arms){
            const back=local(r.core,r.tilt,s*11,5)
            taper(back,shoulder,9,6.65)
            taper(shoulder,elbow,6.65,5.25)
        }
    }
    function suit(r){
        for(const {hand,gloveAngle,s} of r.arms) stamp(hand,gloveAngle,glove,-s*.81,.85)
        g.beginPath()
        shoulders(r)
        for(const {elbow,wrist} of r.arms) taper(elbow,wrist,5.25,4.1)
        g.lineWidth=2
        g.strokeStyle=ink
        g.stroke()
        g.fillStyle='#a77135'
        g.fill()
        for(const {elbow,wrist,gloveAngle} of r.arms){
            if(dist(elbow,wrist)>11) stroke(elbow,lerp(elbow,wrist,.81),7,'#bb853a')
            stamp(wrist,gloveAngle,()=>box(-4.5,-1,9,3.2,1,black,null))
        }
        // Return swing: the shoulder cloth hides both the cuff and the glove.
        g.beginPath()
        shoulders(r)
        g.fillStyle='#976231'
        g.fill()
        g.save()
        g.clip()
        stamp(r.core,r.tilt,()=>{
            path('M-23 -6 Q0 -17 23 -6 L19 7 Q15 15 0 16 Q-15 15 -19 7Z','#ba823a',null)
            path('M-19 -6 Q0 -18 19 -6 L15 9 Q0 14 -15 9Z','#98602d',null)
        })
        for(const {s,shoulder,elbow} of r.arms){
            // Keep the warm cloth continuous around the neck. Let the elbow recede.
            const swing=rotate(v(elbow.x-shoulder.x,elbow.y-shoulder.y),-r.tilt)
            const reach=ease(-12,18,-swing.y)
            const crest=lerp(shoulder,elbow,.61)
            g.beginPath()
            taper(shoulder,crest,6.65,4.8)
            g.fillStyle=fabricGold
            g.fill()
            stamp(shoulder,r.tilt,()=>{
                path('M-6 -2 Q-3 -9 5 -5 Q-1 -6 -6 2Z','#efb656',null)
                path('M-7 1 Q-4 7 1 10 L-4 11 Q-7 7 -7 1Z','#a26930',null)
                g.translate(0,2-10*reach)
                path('M-6 -1 Q1 -1 8 -4 L8 -1.5 Q2 1.6 -6 1.5Z',tape,null)
            },s,1)
        }
        g.restore()
        if(r.fabricOnly) return
        stamp(r.core,r.tilt,()=>{
            // Harness and a compact breathing unit sit behind the hood.
            for(const side of [-1,1]){
                stamp(v(),0,()=>{
                    path('M10 -7 Q14 -10 17 -7 L18 4 Q17 11 12 15 L7 12 Q14 3 10 -7Z','#453f33',ink,.8)
                    mark('M15 -6 Q17 3 11 11','#716145',1.6)
                    box(12,1,6,3.6,.9,'#41494a',ink,.8)
                    mark('M13 2L17 2','#a6ae9c',1)
                },side,1)
            }
            path('M-16 7 Q0 3 16 7 L15 16 Q12 22 0 22 Q-14 22 -16 15Z','#303739')
            box(-13,10,26,10,3,'#49504c',ink,.9)
            mark('M-11 11H10','#737769',1.3)
            for(const side of [-1,1]) box(side*9-1.4,10,2.8,10,.6,black,null)
            box(-6.8,10,13.6,10,2,'#944736',ink,.8)
            mark('M-5 11.5H5','#c36a47',1.2)
            mark('M-2.3 15.8H2.3M0 13.6V18',tape,1.6)
        })
    }
    function glove(){
        path('M-5 4Q-8 -5 -3 -6L3 -6Q7 -6 6 2Q5 8 -1 7Z',slate)
        mark('M-3 -3L2 -3',steel,1.2)
    }
    function handgun(kick){
        box(-4,-29,8,32,1.8,black)
        box(-3,-28+kick,6,26,1.3,slate,null)
        box(-2.3,-27+kick,4.6,15,.7,'#788485',null)
        box(-2.3,-30,4.6,2,.45,ink,null)
        box(-1.1,-28+kick,2.2,2,.35,black,null)
        box(-2.5,-8+kick,5,2,.5,black,null)
        mark('M-2 -5H2',steel,.75)
    }
    function forearm(rack){
        box(-4.8,-rack-7,9.6,14,1.8,'#a46b43',ink,.85)
    }
    function longGun(length){
        box(-4,-21,8,36,2,slate)
        const lug=Math.min(65,length-8)
        box(-3.8,-lug,7.6,8,2,black)
        box(-4.3,4-lug,8.6,2.6,.7,'#4f5958',null)
        box(-3.1,1-length,6.2,length-17,1.4,black)
        box(-2.1,2-length,4.2,length-20,1,'#536063',null)
        box(-3,-length,6,3,.6,black,null)
        box(-1,-length+3,2,2,.6,'#ba8960',null)
        box(-2.3,-15,4.6,9,.9,black,null)
        mark('M-1 -13V-8',steel,.9)
        box(-2.4,-41,4.8,6,1,slate,null)
    }
    function paint(r,rig=false,layer='all'){
        g.lineCap='round'
        g.lineJoin='round'
        for(const {s,pos,rot,lift} of layer==='body'?[]:r.feet){
            const hip=v(s*6.4,0)
            const knee=lerp(hip,pos,.48)
            knee.x+=s*(1.3+lift*3)
            knee.y-=lift*4
            stroke(hip,knee,12,ink)
            stroke(knee,pos,11,ink)
            stroke(hip,knee,10,black)
            stroke(knee,pos,9,black)
            stamp(pos,rot+s*(.10+2.22*r.fall),boot,.66,.53-.17*lift)
        }
        if(layer==='legs') return
        if(r.fall>.01) stroke(v(),r.core,32,shade)
        const gunLayer=fn=>stamp(r.gun,r.ga,fn,1,r.gunScale)
        const pistol=()=>stamp(r.pistol,r.pa,()=>handgun(4*r.recoil),1,r.pistolScale)
        const metal=()=>longGun(r.barrelLength)
        if(r.longOut>.5){
            // The butt rests against the jacket, behind both forearms.
            gunLayer(()=>{
                const heel=23
                box(-3.4,8,7,heel-10,1,slate)
                box(-4.8,heel-9,10,9,2,black)
            })
        }
        if(r.longOut>0&&r.longOut<.3){
            gunLayer(()=>forearm(r.rack))
            gunLayer(metal)
        }
        if(r.pistolOut>0&&r.pistolOut<.3) pistol()
        suit(r)
        if(r.pistolOut>=.3){
            stamp(r.pistol,r.pa,()=>{
                box(-6.6,-3,12.6,9,2.8,black)
                box(-5.6,-1,10.6,5,2,slate,null)
            })
            pistol()
        }
        // The fore-end travels below the receiver and barrel, including the rear limit.
        if(r.longOut>=.3) gunLayer(()=>forearm(r.rack))
        if(r.longOut>.85&&r.insert<.05&&dist(r.arms[0].hand,r.fore)<1){
            stamp(r.arms[0].hand,r.ga,()=>{
                path('M-6 -5Q-3 -7 0 -5L0 5Q-6 8 -6 3Z',slate,ink,.8)
            })
        }
        if(r.longOut>=.3) gunLayer(metal)
        if(r.mag>.1) stamp(r.arms[0].hand,r.pa-.15,()=>{
            box(-2,-9,4.5,10,1,steel)
            box(-2.7,-1,5.6,2,1,black,null)
            box(-1.4,-9,3,2,.5,amber,null)
        })
        if(r.shell) stamp(r.arms[0].hand,r.ga,()=>{
            box(2,-10,5,10,1,'#d35838',ink,.75)
            box(2,-2,5,3,.4,amber,null)
        })
        if(r.cardHeld) stamp(r.arms[0].hand,r.yaw,card)
        if(layer==='all') stamp(r.head,r.yaw,()=>fitHood(r.size,r.lampOut,r.lit))
        if(rig){
            for(const arm of r.arms){
                g.beginPath()
                for(const p of [arm.shoulder,arm.elbow,arm.hand]){
                    g.lineTo(p.x,p.y)
                }
                g.lineWidth=.9
                g.strokeStyle='#83ffeb'
                g.stroke()
            }
            for(const {pos} of r.feet) box(pos.x-2,pos.y-2,4,4,2,'#fbea90')
        }
    }
    function card(){
        box(-6,-5,12,8,1,'#76af97')
        box(-5,-4,4,5,.5,tape,null)
        mark('M1 -3H4M1 -1H4',ink)
    }
    return {paint,accessory,card,stamp,box}
}
