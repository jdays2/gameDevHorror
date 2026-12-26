// Compare the reported elbow in the same camera and grip, before and after.
const fs=require('node:fs')
const path=require('node:path')
const {execFileSync,spawn}=require('node:child_process')
const {chromium}=require('playwright')
async function run(){
    const root='Concepts/Unused/Visual/PlayerIsometricTask012'
    const pump=process.argv[2]==='pump'
    const label=pump?'ForeEnd':'Elbows'
    const revision=pump?'c6cf2b888e':'108a643904'
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage()
        await page.setContent('<canvas width="860" height="428"></canvas>')
        for(const version of ['old','new']){
            const source=['actor.js','motion.js'].map(file=>{
                const name=root+'/'+file
                if(version==='old') return execFileSync('git',['show',revision+':'+name],{encoding:'utf8'})
                return fs.readFileSync(name,'utf8')
            }).join('\n')
            await page.addScriptTag({content:'(()=>{'+source+'\nwindow.pumpPose=(gear,t,game)=>pose("fire",gear,t,0,0,game);window.paintPump=(g,r)=>brush(g).paint(r);window.'+version+'Arm=(g,t)=>brush(g).paint(pose("fire",4,t,0,0,false))})()'})
        }
        if(pump){
            const stats=await page.evaluate(()=>{
                const canvas=document.createElement('canvas')
                canvas.width=170
                canvas.height=500
                const g=canvas.getContext('2d',{willReadFrequently:true})
                let poses=0,samples=0,obstructions=0,maxGripError=0
                for(const game of [false,true]){
                    for(const gear of [4,5]){
                        for(let i=0;i<=108;i++){
                            const r=window.pumpPose(gear,i/120,game)
                            g.resetTransform()
                            g.clearRect(0,0,170,500)
                            g.translate(85,470)
                            g.scale(7,7)
                            g.translate(-r.gun.x,-r.gun.y)
                            window.paintPump(g,r)
                            const data=g.getImageData(0,0,170,500).data
                            const grip=r.arms[0].hand
                            maxGripError=Math.max(maxGripError,Math.hypot(grip.x-r.fore.x,grip.y-r.fore.y))
                            poses++
                            for(let y=21;y<=Math.min(61,r.barrelLength-6);y++){
                                for(const x of [-2.7,0,2.7]){
                                    const offset=4*((470-y*7)*170+85+Math.round(x*7))
                                    const [red,green,blue,alpha]=data.subarray(offset,offset+4)
                                    // The steel band covers exactly six rows along the barrel.
                                    const metal=y>35&&y<=41?62:83
                                    const expected=x===0?metal:28
                                    if(alpha!==255||red>blue||red>green||Math.abs(red-expected)>14) obstructions++
                                    samples++
                                }
                            }
                        }
                    }
                }
                return {poses,samples,obstructions,maxGripError}
            })
            console.log(stats)
            fs.writeFileSync('Docs/Validation/PlayerIsometricTask012/pump.json',JSON.stringify(stats,null,2))
            if(stats.obstructions||stats.maxGripError>1e-5) throw Error('Barrel coverage or grip')
        }
        const output=path.join(root,label+'.gif')
        const ff=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','png','-framerate','20','-i','-','-filter_complex','split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none','-loop','0',output],{stdio:['pipe','inherit','inherit']})
        const done=new Promise(resolve=>ff.on('exit',resolve))
        for(let frame=0;frame<54;frame++){
            const data=await page.evaluate(({frame,pump})=>{
                const canvas=document.querySelector('canvas')
                const g=canvas.getContext('2d')
                g.fillStyle='#101719'
                g.fillRect(0,0,860,428)
                for(let i=0;i<2;i++){
                    g.fillStyle='#232b2b'
                    g.fillRect(i*430+1,0,428,374)
                    g.font='bold 20px Arial'
                    g.textAlign='center'
                    g.fillStyle=i?'#e6c088':'#b3bdbe'
                    g.fillText(i?(pump?'Ствол над цевьём':'Цельный рукав'):'До правки',215+i*430,407)
                    g.save()
                    g.beginPath()
                    g.rect(i*430+1,0,428,374)
                    g.clip()
                    g.translate(257+i*430,pump?268:248)
                    const scale=pump?3.25:2.82
                    g.scale(scale,scale)
                    g.rotate(-.7)
                    const draw=i?window.newArm:window.oldArm
                    draw(g,Math.max(0,Math.min(.9,(frame-8)/40)))
                    g.restore()
                }
                return canvas.toDataURL()
            },{frame,pump})
            const png=Buffer.from(data.split(',')[1],'base64')
            if(frame===0) fs.writeFileSync('Docs/Validation/PlayerIsometricTask012/'+label+'.png',png)
            if(!ff.stdin.write(png)) await new Promise(r=>ff.stdin.once('drain',r))
        }
        ff.stdin.end()
        if(await done) throw Error('Elbow comparison export')
    }finally{
        await browser.close()
    }
}
run().catch(e=>{console.error(e);process.exitCode=1})
