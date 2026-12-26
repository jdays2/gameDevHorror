// Render the two outlines with exactly the same poses and frame times.
const fs=require('node:fs')
const {execFileSync,spawn}=require('node:child_process')
const {chromium}=require('playwright')
const root='Concepts/Unused/Visual/PlayerIsometricTask012/'
const val='Docs/Validation/PlayerIsometricTask012/'
async function run(){
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage()
        await page.setContent('<canvas width="760" height="432"></canvas>')
        for(const version of ['before','after']){
            const code=['actor.js','motion.js'].map(file=>version==='after'?fs.readFileSync(root+file,'utf8'):
                execFileSync('git',['show','084b147850:'+root+file],{encoding:'utf8'})).join('\n')
            await page.addScriptTag({content:'(()=>{'+code+'\nwindow.'+version+'={brush,pose,local}})()'})
        }
        const summary=await page.evaluate(()=>{
            const board=document.querySelector('canvas')
            const g=board.getContext('2d',{willReadFrequently:true})
            const results=[]
            for(const version of ['before','after']){
                const {brush,pose,local}=window[version]
                const pen=brush(g)
                let checked=0,breaks=0
                for(const id of ['idle','walk','run','fire','reload','load','swap','draw','take','use','hit']){
                    for(let gear=0;gear<6;gear++){
                        if(id==='fire'&&gear<2||id==='load'&&gear<4||id==='reload'&&![2,3].includes(gear)||id==='draw'&&gear%2) continue
                        const duration=({idle:2.4,run:.6,fire:gear>=4?.9:.45,reload:1.4,load:.8,swap:gear<2?.9:1.8,draw:.8,take:1.8,use:1.2})[id]||.9
                        for(let i=0;i<24;i++){
                            const r=pose(id,gear,duration*i/24,0,0,true)
                            g.resetTransform()
                            g.clearRect(0,0,420,420)
                            g.translate(210,210)
                            g.scale(4,4)
                            // Sample the fabric alone before weapon occlusion.
                            const fabric={...r,fabricOnly:true,pistolOut:0,longOut:0,cardHeld:false,shell:false,mag:0}
                            pen.paint(fabric,false,'body')
                            for(const s of [-1,1]){
                                const p=local(r.core,r.tilt,s*20,1)
                                const bytes=g.getImageData(Math.round(210+4*p.x)-40,Math.round(210+4*p.y)-40,81,81).data
                                let gap=false
                                for(let u=13;u<=25;u+=.5){
                                    const x=40+Math.round(s*(u-20)*4*Math.cos(r.tilt))
                                    const y=40+Math.round(s*(u-20)*4*Math.sin(r.tilt))
                                    const j=(y*81+x)*4
                                    if(bytes[j+3]<240||bytes[j]<110) gap=true
                                }
                                checked++
                                if(gap) breaks++
                            }
                        }
                    }
                }
                results.push({version,checked,breaks})
            }
            return results
        })
        console.log(summary)
        fs.writeFileSync(val+'Suit.json',JSON.stringify(summary,null,2)+'\n')
        if(summary[1].breaks) throw Error('Shoulder continuity control failed')
        const ff=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','png','-framerate','30','-i','-','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','14','-movflags','+faststart',val+'Suit.mp4'],{stdio:['pipe','inherit','inherit']})
        const done=new Promise(resolve=>ff.on('exit',resolve))
        for(let n=0;n<240;n++){
            const data=await page.evaluate(n=>{
                const g=document.querySelector('canvas').getContext('2d')
                const t=n/30
                const sequence=[
                    [0,'idle',1,1,'В покое'],
                    [.6,'start',1,1,'Шаг'],
                    [1.05,'walk',1,1,'Шаг'],
                    [2.85,'stop',1,1,'Остановка'],
                    [3.3,'swap',1,.9/.4,'Пистолет'],
                    [3.7,'reload',3,1,'Смена магазина'],
                    [5.1,'swap',3,1.8/.9,'Смена оружия'],
                    [6,'fire',5,1,'Помпа'],
                    [6.9,'stow',5,.9/.5,'Дробовик'],
                    [7.4,'idle',1,1,'В покое']
                ]
                const [start,id,gear,rate,title]=sequence.filter(c=>c[0]<=t).at(-1)
                g.resetTransform()
                g.fillStyle='#131c1f'
                g.fillRect(0,0,760,432)
                g.fillStyle='#243033'
                g.fillRect(0,54,379,378)
                g.fillRect(381,54,379,378)
                g.textAlign='center'
                g.font='bold 17px Arial'
                g.fillStyle='#adbebf'
                g.fillText('Было',190,34)
                g.fillStyle='#efbb60'
                g.fillText('Стало',570,34)
                g.font='14px Arial'
                g.fillStyle='#e0e6e3'
                g.fillText(title,380,34)
                const turnAt=time=>{
                    const u=Math.max(0,Math.min(1,(time-.85)/1.95))
                    return Math.PI*u*u*(3-2*u)
                }
                // An identical curved path for both actors, independent of sleeve length.
                let dx=0,dy=0
                for(let j=0;j<n;j++){
                    const time=(j+.5)/30
                    const speed=3*Math.max(0,Math.min(1,(time-.6)/.45,(3.3-time)/.45))
                    dx+=Math.sin(turnAt(time))*speed
                    dy-=Math.cos(turnAt(time))*speed
                }
                for(const i of [0,1]){
                    const {brush,pose}=i?window.after:window.before
                    const r=pose(id,gear,(t-start)*rate,0,0,true)
                    const raised=r.longOut
                    const scale=(2.76-.4*raised)*r.size
                    g.save()
                    g.beginPath()
                    g.rect(1+i*380,54,378,378)
                    g.clip()
                    g.fillStyle='#1e292c'
                    for(let k=-2;k<=2;k++){
                        g.fillRect(190+380*i+128*k-dx%128,54,2,378)
                        g.fillRect(380*i,241+128*k-dy%128,380,2)
                    }
                    g.translate(190+i*380,240-62*r.pistolOut-99*raised)
                    g.rotate(turnAt(t))
                    g.scale(scale,scale)
                    brush(g).paint(r)
                    g.restore()
                }
                return g.canvas.toDataURL()
            },n)
            const png=Buffer.from(data.split(',')[1],'base64')
            if(n===0) fs.writeFileSync(val+'Suit.png',png)
            if(!ff.stdin.write(png)) await new Promise(resolve=>ff.stdin.once('drain',resolve))
        }
        ff.stdin.end()
        if(await done) throw Error('Encoding failed')
        execFileSync(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-i',val+'Suit.mp4','-filter_complex','fps=20,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none','-loop','0',val+'Suit.gif'])
    }finally{
        await browser.close()
    }
}
run().catch(err=>{console.error(err);process.exitCode=1})
