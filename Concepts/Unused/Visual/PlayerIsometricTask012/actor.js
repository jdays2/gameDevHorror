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
const ink='#10191c', teal='#36565a', shade='#203539', edge='#668486'
const ochre='#ca8533', amber='#e2a54a', rust='#89502a', tape='#e2d7af'
const slate='#303a40', black='#182126', steel='#718187', bone='#adbbaf'
const stamps=new Map()
function brush(g){
    g.lineCap='round'
    g.lineJoin='round'
    function path(d,fill,line=ink,w=1.6){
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
    function boot(){
        path('M-7 9L-8 -4Q-8 -14 -4 -16Q4 -19 7 -13L8 -4L7 8Q5 12 -7 9Z',black)
        path('M-7 -7Q-5 -19 4 -14L7 -8Q0 -10 -7 -7Z','#455055',null)
        mark('M-4 -6L4 -4M-4 -3L4 -1M-4 0L4 2',steel,1.25)
        box(-8,2,16,8,2,teal)
        mark('M-6 5L6 5',tape,2)
    }
    function coat(){
        path('M-32 6Q-36 -4 -29 -11L-19 -16L-9 -14H12L21 -16L30 -9Q36 -4 32 7L21 13L14 23L-16 23L-22 13Z',shade)
        path('M-26 7L-29 0L-25 -10L-15 -14L-7 0L16 -12L25 -10L31 1L26 7L14 10L-11 14Z',teal,null)
        path('M-29 5L-33 -3L-28 -11L-18 -15Q1 -19 22 -14L30 -9L32 -2L28 7L16 6L9 14L-14 13L-20 6Z',ochre)
        path('M-30 1L-27 -8L-16 -13L-19 -6L-24 -4L-23 0ZM16 -11L26 -9L30 -4L26 -1L21 -6Z',amber,null)
        mark('M-30 0L-25 4L-22 3M24 4L29 2',rust,1.8)
        for(const s of [-1,1]) stamp(v(18*s,0),-.15*s,()=>{
            box(-3,-14,6,29,2,black)
            box(-3.5,-9,7,5,.8,steel)
            box(-2,-8,4,2,0,black,null)
        })
        box(-18,10,36,18,4,black)
        box(-15,14,30,15,3,'#873d33')
        box(-14,14,28,5,2,'#b1563e',null)
        mark('M-5 22H5M0 17V27',tape,3.3)
        for(const s of [-1,1]){
            box(10*s-2,12,4,18,1,slate)
            box(10*s-2.3,23,4.6,3,.4,steel)
        }
        box(-18,8,36,7,3,'#766146')
        mark('M-14 10L12 10',bone,1)
    }
    function hood(){
        path('M-16 -8Q-12 -16 -4 -17Q11 -19 16 -9L18 1L15 11L7 15L-5 16L-14 12L-18 2Z',rust)
        path('M-11 -9Q-11 -21 -5 -23L5 -23Q13 -19 12 -9Z',black)
        path('M-13 -12L-13 -18Q-8 -22 0 -20Q8 -22 13 -18L12 -11Z','#27464c',ink,1.25)
        mark('M-10 -18L-5 -19M2 -19L9 -18','#8eb3ae',1.35)
        path('M-16 -5L-15 -13Q-7 -18 2 -16L13 -14L16 -5L14 5Q12 12 3 13L-6 12L-14 7Z',ochre,ink,1.35)
        path('M-15 -8L-11 -13L-4 -14L-8 -10L-6 -8L-11 -6L-13 2Z',amber,null)
        path('M-12 5L-5 8L-9 3L-2 8L7 8L10 5L8 9L14 3Q8 16 -6 11Z',rust,null)
        path('M-3 -15L2 -15L3 -4L2 11L-2 12L-2 -1Z',tape,null)
        mark('M-13 -10Q-7 -14 0 -13M4 -13L12 -11','#ffcf78',.9)
        mark('M-13 -1L-9 2M9 -8L12 -5M-9 10L-5 11M8 3L12 1',rust,1.05)
    }
    function leg(a,b){
        stamp(a,Math.atan2(b.y-a.y,b.x-a.x)-PI/2,()=>{
            box(-8,-5,16,dist(a,b)+8,6,shade)
            const length=dist(a,b)
            if(length>16){
                box(-7,-1,14,length*.52,5,teal,shade)
                box(-7,length*.5-3,14,10,3,slate)
                box(-6,length*.5,11,4,1,steel,null)
                box(-7,length*.79-3,14,5,0,tape,null)
            }
            mark('M-5 0L-5 6',edge,1.2)
        })
    }
    function sleeve(a,b,upper){
        const len=dist(a,b)
        stamp(a,Math.atan2(b.y-a.y,b.x-a.x)-PI/2,()=>{
            box(-7,-5,14,len+9,6,shade)
            g.save()
            g.scale(upper?1:.89,Math.max(.46,len/25))
            path('M-8 -2Q-4 -8 5 -6L9 0L8 9L9 13L7 16L8 21Q9 30 1 31L-6 28L-8 21L-7 18L-9 15L-8 10Z',teal)
            path('M4 -5L9 1L7 10L8 14L4 16L7 17L6 26L0 29L3 19L1 13L4 9Z',shade,null)
            mark('M-6 2L-7 10M-6 17L-5 21',edge,1.3)
            mark('M-6 14L0 16L-2 17M2 24L6 21',shade,1.2)
            if(upper){
                path('M-9 2Q-8 -11 3 -9Q11 -9 10 2L8 6L-8 6Z',ochre,ink,1.2)
                path('M-9 8L8 8L8 14L-9 13Z',tape,shade,.9)
                mark('M-6 -3L-2 -6L3 -6',amber,2)
            }else box(-7,20,14,7,2,slate)
            g.restore()
        })
    }
    function glove(){
        path('M-5 5L-6 -3L-4 -7L4 -7L6 -4L6 4L3 7L-3 7Z',slate,ink,1.3)
        path('M-4 5L-7 2L-7 -1Q-6 -4 -4 -1L-1 2Z',black,ink,.9)
        mark('M-4 -2L-4 -5M-1 -2L-1 -6M2 -2L2 -5',steel,1)
        mark('M-3 2L3 2',black,1.4)
    }
    function light(on){
        box(-3.9,-9,7.8,16,2,black)
        box(-5.8,-13,11.6,7,1.4,slate)
        box(-6,-14,12,3,1,on?'#fff2c3':steel)
        mark('M-3 -9H3M-2 -4V3',steel)
    }
    function handgun(slide){
        box(-5,-17,10,23,2,black)
        box(-3.9,-23+slide,7.8,25,1,steel)
        box(-3.4,-7+slide,6.8,7,.6,slate)
        box(-2,-25,4,3,.5,black)
        mark('M-2 -20L-2 -10',bone,1)
        mark('M-2 -5H2M-2 -3H2',steel,.8)
        box(-1,-22,2,2,0,tape,null)
    }
    function longGun(rack){
        path('M-4 19L-2 3L-4 -4L4 -4L3 7L5 17L4 22L-4 22Z','#805338')
        box(-5,20,10,4,1,black)
        box(-3.4,-64,6.8,49,1,slate)
        box(-3.9,-65,7.8,5,1,black)
        box(-5,-22,10,26,1.6,slate)
        box(1,-18,3,10,.5,black,null)
        box(-6.4,-rack-8,12.8,17,2,'#95603e')
        for(let i=-6;i<=6;i+=3) box(-5.7,-rack+i,11.4,1.1,.4,'#462e27',null)
        box(-2.4,-58,4.8,37,1,'#434f54',ink,.8)
        mark('M-1 -56L-1 -24M-3 -19V-5',steel,1)
        box(-1,-61,2,3,.5,amber,null)
    }
    function paint(r,rig=false){
        for(const {s,pos,rot,lift} of r.feet){
            leg(v(s*10,0),pos)
            stamp(pos,rot+s*(.12+2.31*r.fall),boot,1,1-.16*lift)
        }
        if(r.fall>.01) stamp(v(0,0),0,()=>box(-16,-42,32,50,9,teal),1,r.fall)
        stamp(r.core,r.yaw,coat,1+r.breath,1)
        const parked=r.longOut<.15
        if(parked) stamp(r.gun,r.ga,()=>longGun(r.rack),1,.37+.63*r.longOut)
        for(const arm of r.arms){
            sleeve(arm.shoulder,arm.elbow,true)
            sleeve(arm.elbow,arm.hand,false)
        }
        stamp(r.pistol,r.pa,()=>handgun(6*r.recoil),1,.45+.55*r.pistolOut)
        if(!parked) stamp(r.gun,r.ga,()=>longGun(r.rack),1,.37+.63*r.longOut)
        stamp(r.lamp,r.yaw,()=>light(r.lit))
        for(const arm of r.arms) stamp(arm.hand,r.yaw,glove,-arm.s,1)
        if(r.pistolOut>.5) stamp(r.pistol,r.pa,()=>handgun(6*r.recoil),1,.45+.55*r.pistolOut)
        if(r.longOut>.78) stamp(r.gun,r.ga,()=>{
            box(-2.6,-43,5.2,38,.6,slate)
            mark('M-1.1 -42V-6',steel,.94)
        })
        if(r.mag>.01) stamp(r.arms[0].hand,r.pa-.3,()=>{
            box(-2,-11,6,13,1,steel)
            box(-3,-12,8,3,.5,black)
            mark('M1 -7V-3',slate)
        })
        if(r.shell) stamp(r.arms[0].hand,r.ga+.19,()=>{
            box(2,-10,5,10,1,'#db4d31',ink,.8)
            box(2,-2,5,3,.4,amber,null)
        })
        stamp(r.head,r.yaw+r.look,hood)
        if(r.cardHeld) stamp(r.arms[0].hand,r.yaw,card)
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
