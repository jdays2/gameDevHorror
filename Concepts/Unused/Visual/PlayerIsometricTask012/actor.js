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
const ink='#1c2426',teal='#526f70',shade='#364f53',edge='#76908b'
const amber='#ca9652',rust='#956439',tape='#dbd4b9'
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
        box(-7,-2,14,9,3,shade,null)
    }
    function hood(){
        path('M-13 -9Q-13 -21 0 -20Q13 -20 13 -9L10 -1H-9Z',black)
        path('M-10 -14Q-4 -20 9 -16L11 -12L-10 -10Z','#668284',null)
        path('M-16 -5Q-15 -14 -4 -15C8 -16 15 -12 16 -3L15 6Q12 14 1 15C-11 16 -18 10 -16 -5Z',rust)
        path('M-15 -6Q-13 -14 -3 -14C7 -15 13 -12 15 -5L14 2Q11 10 2 11C-9 12 -16 6 -15 -6Z',amber,null)
        path('M-12 -6Q-10 -12 -3 -12L4 -12Q-6 -10 -12 -6Z','#e0b575',null)
        path('M-2 -14L2 -14L2 10L-2 11Z',tape,null)
    }
    function coat(){
        path('M-28 -7C-19 -14 17 -14 28 -8Q36 3 26 10Q21 18 8 18L-10 18Q-28 16 -31 5Z',shade)
        path('M-26 -7Q-17 -10 0 -10Q21 -12 27 -6L25 5L12 11L-11 9L-26 2Z',teal,null)
        box(-13,10,26,12,3,'#93493b')
        box(-12,11,24,4,1,'#b36049',null)
        mark('M-4 16H4M0 12V20',tape,2.5)
    }
    function sleeve({s,shoulder:a,elbow:b,wrist:c,hand,gloveAngle}){
        // Draw the distal hand and cuff under the near upper arm on the return swing.
        stamp(hand,gloveAngle,glove,-s,1)
        // Stroke the perimeter of the whole sleeve before filling the fabric.
        // The shoulder tapers to a common elbow radius, then narrows at the cuff.
        function taper(p,q,r0,r1){
            const angle=Math.atan2(q.y-p.y,q.x-p.x)
            const left=angle-PI/2
            const right=angle+PI/2
            g.moveTo(p.x+cos(right)*r0,p.y+sin(right)*r0)
            g.arc(p.x,p.y,r0,right,left+2*PI)
            g.arc(q.x,q.y,r1,left,right)
            g.closePath()
        }
        function fabric(extra,color){
            g.beginPath()
            taper(a,b,8.3+extra,6.8+extra)
            taper(b,c,6.8+extra,5.15+extra)
            g.fillStyle=color
            g.fill()
        }
        fabric(1,ink)
        fabric(0,teal)
        stamp(c,gloveAngle,()=>box(-5.3,-1,10.6,4,1.5,shade,null))
        // If the wrist folds under the shoulder the cuff disappears with it.
        g.beginPath()
        taper(a,b,8.3,6.8)
        g.fillStyle=teal
        g.fill()
        g.save()
        g.clip()
        const angle=Math.atan2(b.y-a.y,b.x-a.x)-PI/2
        stamp(a,angle,()=>{
            path('M-9 3Q-1 5 9 3L9 7Q1 9 -9 7Z',tape,null)
        })
        g.restore()
    }
    function shoulderMount(r){
        stroke(r.strap,r.socket,8.4,ink)
        stroke(r.strap,r.socket,6,slate)
        stamp(r.socket,r.yaw,()=>{
            box(-5.6,-4,11.2,10,2,black)
            box(-4.5,-3,9,7,1,steel)
            box(-2.8,-2,5.6,5,1,shade,null)
        })
    }
    function glove(){
        path('M-5 4Q-8 -5 -3 -6L3 -6Q7 -6 6 2Q5 8 -1 7Z',slate)
        mark('M-3 -3L2 -3',steel,1.2)
    }
    function light(on){
        box(-3.4,-7,6.8,12,2,black)
        box(-5,-13,10,8,1.8,slate)
        box(-5,-14,10,3,1,on?'#fff2c3':steel,null)
    }
    function handgun(kick){
        box(-4,-23,8,26,1.6,black)
        box(-3,-22+kick,6,20,1.2,steel,null)
        box(-2,-24,4,2,.7,black,null)
        box(-2,-7+kick,4,4,.5,slate,null)
    }
    function forearm(rack){
        box(-4.8,-rack-7,9.6,14,1.8,'#a46b43',ink,.85)
    }
    function longGun(length){
        box(-4,-19,8,35,2,slate)
        box(-3.1,1-length,6.2,length-17,1.4,black)
        box(-2.1,2-length,4.2,length-20,1,'#536063',null)
        box(-3,-length,6,3,.6,black,null)
    }
    function paint(r,rig=false,layer='all'){
        g.lineCap='round'
        g.lineJoin='round'
        for(const {s,pos,rot,lift} of layer==='body'?[]:r.feet){
            const hip=v(s*10,0)
            const knee=lerp(hip,pos,.48)
            knee.x+=s*(1.3+lift*3)
            knee.y-=lift*7
            stroke(hip,knee,16,ink)
            stroke(knee,pos,14,ink)
            stroke(hip,knee,14,shade)
            stroke(knee,pos,12,shade)
            stamp(pos,rot+s*(.10+2.22*r.fall),boot,1,1-.17*lift)
        }
        if(layer==='legs') return
        if(r.fall>.01) stroke(v(),r.core,32,shade)
        const gunLayer=fn=>stamp(r.gun,r.ga,fn,1,.32+.68*r.longOut)
        const pistol=()=>stamp(r.pistol,r.pa,()=>handgun(4*r.recoil),1,.4+.6*r.pistolOut)
        const lamp=()=>stamp(r.lamp,r.yaw,()=>light(r.lit))
        const metal=()=>longGun(r.barrelLength)
        if(r.longOut>.5){
            // The butt rests against the jacket, behind both forearms.
            gunLayer(()=>{
                const heel=r.barrelLength>65?32:25
                box(-3.4,8,7,heel-10,1,slate)
                box(-4.8,heel-9,10,9,2,black)
            })
        }
        if(r.longOut<.3){
            gunLayer(()=>forearm(r.rack))
            gunLayer(metal)
        }
        if(r.pistolOut<.3) pistol()
        if(r.lampOut<.3) lamp()
        stamp(r.core,r.tilt,coat,1+r.breath,1)
        for(const arm of r.arms) sleeve(arm)
        shoulderMount(r)
        if(r.pistolOut>=.3) pistol()
        // The fore-end travels below the receiver and barrel, including the rear limit.
        if(r.longOut>=.3) gunLayer(()=>forearm(r.rack))
        if(r.longOut>.85&&r.insert<.05){
            stamp(r.arms[0].hand,r.ga,()=>{
                path('M-6 -5Q-3 -7 0 -5L0 5Q-6 8 -6 3Z',slate,ink,.8)
            })
        }
        if(r.longOut>=.3) gunLayer(metal)
        if(r.lampOut>=.3) lamp()
        if(r.clipped){
            stamp(r.socket,r.yaw,()=>{
                box(-5.3,-1,10.6,3,1,steel,ink,.8)
                box(-5.4,-1,2.6,3,.5,amber,null)
            })
        }else if(r.torchGrip>.95){
            stamp(r.lamp,r.yaw,()=>box(-5,-3,8,6,2,slate,ink,.8))
        }
        if(r.mag>.1) stamp(r.arms[0].hand,r.pa-.3,()=>box(-2,-11,5,12,1,steel))
        if(r.shell) stamp(r.arms[0].hand,r.ga,()=>{
            box(2,-10,5,10,1,'#d35838',ink,.75)
            box(2,-2,5,3,.4,amber,null)
        })
        if(r.cardHeld) stamp(r.arms[0].hand,r.yaw,card)
        stamp(r.head,r.yaw+r.look,hood)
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
    return {paint,card,stamp,box}
}
