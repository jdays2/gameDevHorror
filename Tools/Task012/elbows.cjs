// Compare the reported elbow in the same camera and grip, before and after.
const fs=require('node:fs')
const path=require('node:path')
const {execFileSync,spawn}=require('node:child_process')
const {chromium}=require('playwright')
async function run(){
    const root='Concepts/Unused/Visual/PlayerIsometricTask012'
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage()
        await page.setContent('<canvas width="860" height="428"></canvas>')
        for(const version of ['old','new']){
            const source=['actor.js','motion.js'].map(file=>{
                const name=root+'/'+file
                if(version==='old') return execFileSync('git',['show','108a643904:'+name],{encoding:'utf8'})
                return fs.readFileSync(name,'utf8')
            }).join('\n')
            await page.addScriptTag({content:'(()=>{'+source+'\nwindow.'+version+'Arm=(g,t)=>brush(g).paint(pose("fire",4,t,0,0,false))})()'})
        }
        const output=path.join(root,'Elbows.gif')
        const ff=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','png','-framerate','20','-i','-','-filter_complex','split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none','-loop','0',output],{stdio:['pipe','inherit','inherit']})
        const done=new Promise(resolve=>ff.on('exit',resolve))
        for(let frame=0;frame<54;frame++){
            const data=await page.evaluate(frame=>{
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
                    g.fillText(i?'Цельный рукав':'До правки',215+i*430,407)
                    g.save()
                    g.translate(257+i*430,248)
                    g.scale(2.82,2.82)
                    g.rotate(-.7)
                    const draw=i?window.newArm:window.oldArm
                    draw(g,Math.max(0,Math.min(.9,(frame-8)/40)))
                    g.restore()
                }
                return canvas.toDataURL()
            },frame)
            const png=Buffer.from(data.split(',')[1],'base64')
            if(frame===0) fs.writeFileSync('Docs/Validation/PlayerIsometricTask012/Elbows.png',png)
            if(!ff.stdin.write(png)) await new Promise(r=>ff.stdin.once('drain',r))
        }
        ff.stdin.end()
        if(await done) throw Error('Elbow comparison export')
    }finally{
        await browser.close()
    }
}
run().catch(e=>{console.error(e);process.exitCode=1})
