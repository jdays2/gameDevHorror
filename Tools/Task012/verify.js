(()=>{
    const report={combinations:0,frames:0,stepError:0,joinError:0,gripError:0,seamError:0,maxReach:0,worst:[],jumps:[],clips:[],maxRadius:0,beamError:0,matrix:[]}
    const keys=[torso,head,pistol,shotgun,lamp,...body.flatMap(b=>[b.boot,b.sleeve,b.forearm,b.hand,b.shin])]
    function points(){
        actor.updateMatrixWorld(true)
        return keys.map(o=>o.getWorldPosition(v()))
    }
    function compare(a,b){
        return Math.max(...a.map((p,i)=>p.distanceTo(b[i])))
    }
    function feetWorld(s,i){
        return add(s.world,s.feet[i].pos)
    }
    for(const [k,def] of Object.entries(actions)){
        for(const i of def[2]||[0,1,2,3,4,5]){
            const len=duration(k,i)
            const dirs=['start','walk','stop','track','search'].includes(k)?8:1
            report.matrix.push({clip:k,equipment:i,seconds:len,directions:dirs,loop:!!def[3]})
            for(let d=0;d<dirs;d++){
                report.combinations++
                let first,last,previous,max=0,at=0,jump=0,jtime=0
                for(let f=0;f<=Math.round(len*60);f++){
                    const t=Math.min(f/60,len)
                    const r=pose(k,i,t,d)
                    report.frames++
                    const p=points()
                    if(!p.every(q=>Number.isFinite(q.length()))) throw Error('NaN '+k)
                    const radius=Math.max(...p.map(pt=>Math.hypot(pt.x,pt.z)))
                    const edge=k==='death'?1.49:1.26
                    report.maxRadius=Math.max(report.maxRadius,radius)
                    if(radius+.14>edge&&report.clips.length<10) report.clips.push([k,i,t,radius])
                    if(i%2&&i>=2&&['idle','walk','fire','rack','track'].includes(k)){
                        const weapon=i===3?pistol:shotgun
                        const u=weapon.getWorldDirection(v())
                        const z=lamp.getWorldDirection(v())
                        report.beamError=Math.max(report.beamError,Math.abs(u.x*z.z-u.z*z.x))
                    }
                    if(!first) first=p
                    if(last&&compare(p,last)>jump){
                        jump=compare(p,last)
                        jtime=t
                    }
                    last=p
                    if(previous&&['walk','track','search','start','stop','turn','demo'].includes(k)){
                        for(let j=0;j<2;j++){
                            if(r.feet[j].lift<1e-8&&previous.feet[j].lift<1e-8){
                                report.stepError=Math.max(report.stepError,feetWorld(r,j).distanceTo(feetWorld(previous,j)))
                            }
                        }
                    }
                    previous=r
                    if(r.longest>max){
                        max=r.longest
                        at=t
                    }
                    if(['fire','rack','track','walk','idle'].includes(k)&&i>=2){
                        const contact=i<4?pistol:shotgun
                        report.gripError=Math.max(report.gripError,body[0].hand.position.distanceTo(contact.position))
                        if(i>3){
                            const grip=add(shotgun.position,v(.012,.004,pump.position.z).applyQuaternion(shotgun.quaternion))
                            report.gripError=Math.max(report.gripError,body[1].hand.position.distanceTo(grip))
                        }
                    }
                }
                if(def[3]) report.seamError=Math.max(report.seamError,compare(first,last))
                report.maxReach=Math.max(max,report.maxReach)
                if(max>.704&&d===0) report.worst.push([k,i,at,max])
                if(jump>.136&&d===0) report.jumps.push([k,i,jtime,jump])
            }
        }
    }
    for(let d=0;d<8;d++){
        for(let j=0;j<2;j++){
            const start=gait('start',.3,d)
            const stop=gait('stop',0,d)
            const stride=gait('walk',0,d)
            report.joinError=Math.max(report.joinError,start.feet[j].pos.distanceTo(stride.feet[j].pos),stop.feet[j].pos.distanceTo(stride.feet[j].pos))
        }
    }
    report.pass=report.stepError<1e-6&&report.gripError<1e-6&&report.joinError<1e-6&&report.seamError<1e-6&&report.beamError<1e-6&&!report.clips.length&&!report.jumps.length&&!report.worst.length
    return report
})()
