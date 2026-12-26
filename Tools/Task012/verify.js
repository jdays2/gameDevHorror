(()=>{
    const report={doubleSupport:0,walkAirborne:0,runAirborne:0,freeSwings:0,coveredHands:0,mounted:0,lampError:0,wristError:0,combinations:0,frames:0,stepError:0,joinError:0,gripError:0,seamError:0,beamError:0,maxJump:0,jumps:[],matrix:[]}
    function points(p){
        return [p.core,p.head,p.pistol,p.gun,p.light,...p.arms.flatMap(a=>[a.shoulder,a.elbow,a.hand]),...p.feet.map(f=>f.pos)]
    }
    function compare(a,b){
        const q=points(b)
        return Math.max(...points(a).map((p,i)=>dist(p,q[i])))
    }
    for(const [k,def] of Object.entries(actions)){
        for(const i of def[2]||[0,1,2,3,4,5]){
            const len=duration(k,i)
            const dirs=['start','walk','run','stop','track','search'].includes(k)?8:1
            report.matrix.push({clip:k,equipment:i,seconds:len,directions:dirs,loop:!!def[3]})
            for(let d=0;d<dirs;d++){
                report.combinations++
                let first,prev
                for(let f=0;f<=Math.ceil(len*60);f++){
                    const t=Math.min(f/60,len)
                    const p=pose(k,i,t,d)
                    if(!points(p).every(q=>Number.isFinite(q.x+q.y))) throw Error('Invalid joint '+k)
                    report.frames++
                    if(k==='walk'&&p.feet.every(a=>a.lift===0)) report.doubleSupport++
                    if(k==='walk'&&p.feet.every(a=>a.lift>0)) report.walkAirborne++
                    if(k==='run'&&p.feet.every(a=>a.lift>0)) report.runAirborne++
                    if(p.lampOut){
                        report.mounted++
                        const seat=local(p.head,p.yaw,0,-18)
                        report.lampError=Math.max(report.lampError,dist(p.light,seat))
                    }
                    if(['walk','run','start','stop','search'].includes(k)&&i<2){
                        for(const arm of p.arms){
                            report.freeSwings++
                            const {elbow,hand,shoulder,wrist}=arm
                            const a=hand.x-shoulder.x,b=hand.y-shoulder.y
                            const dx=elbow.x-shoulder.x,dy=elbow.y-shoulder.y
                            const f=clamp((a*dx+b*dy)/(dx*dx+dy*dy))
                            if(dist(hand,lerp(shoulder,elbow,f))<8.4) report.coveredHands++
                            report.wristError=Math.max(report.wristError,Math.abs(dist(hand,wrist)-Math.min(6,.65*dist(hand,elbow))))
                        }
                    }
                    if(k!=='death'){
                        if(p.pistolOut>0) report.beamError=Math.max(report.beamError,Math.abs(p.pa-p.yaw))
                        if(p.longOut>0) report.beamError=Math.max(report.beamError,Math.abs(p.ga-p.yaw))
                        if(p.longOut*p.pistolOut>0) throw Error('Overlapping weapons')
                    }
                    if(!first) first=p
                    if(prev){
                        const jump=compare(p,prev)
                        report.maxJump=Math.max(jump,report.maxJump)
                        if(jump>14&&report.jumps.length<10) report.jumps.push([k,i,t,jump])
                        if(k!=='death'){
                            for(let j=0;j<2;j++){
                                if(p.feet[j].lift<1e-8&&prev.feet[j].lift<1e-8){
                                    const a=add(p.world,p.feet[j].pos)
                                    const b=add(prev.world,prev.feet[j].pos)
                                    report.stepError=Math.max(report.stepError,dist(a,b))
                                }
                            }
                        }
                    }
                    if(['fire','rack','track','walk','run','idle'].includes(k)&&i>=2){
                        report.gripError=Math.max(report.gripError,dist(p.arms[1].hand,i<4?p.pistol:p.gun))
                        const support=i<4?local(p.pistol,p.pa,-8,1):p.fore
                        report.gripError=Math.max(report.gripError,dist(p.arms[0].hand,support))
                        if(i%2) report.beamError=Math.max(report.beamError,Math.abs(p.yaw-(i<4?p.pa:p.ga)))
                    }
                    prev=p
                }
                if(def[3]) report.seamError=Math.max(report.seamError,compare(first,prev))
            }
        }
    }
    for(let d=0;d<8;d++){
        for(let gear=0;gear<6;gear++){
            const walk=pose('walk',gear,0,d)
            report.joinError=Math.max(report.joinError,compare(pose('start',gear,stepSeconds,d),walk),compare(walk,pose('stop',gear,0,d)))
        }
        const a=gait('start',stepSeconds,d),b=gait('walk',0,d),c=gait('stop',0,d)
        for(let j=0;j<2;j++){
            report.joinError=Math.max(report.joinError,dist(a.feet[j].pos,b.feet[j].pos),dist(b.feet[j].pos,c.feet[j].pos))
        }
    }
    report.pass=report.doubleSupport>0&&!report.walkAirborne&&report.runAirborne>0&&report.mounted>0&&report.coveredHands>0&&report.lampError<1e-6&&report.wristError<1e-6&&report.stepError<1e-6&&report.gripError<1e-6&&report.joinError<1e-6&&report.seamError<1e-6&&report.beamError<1e-6&&!report.jumps.length
    return report
})()
