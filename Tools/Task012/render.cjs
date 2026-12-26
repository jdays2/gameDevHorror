const {chromium}=require("playwright")
const path=require("node:path")
const fs=require("node:fs")
const {pathToFileURL}=require("node:url")
const {spawn}=require("node:child_process")
const dir=path.resolve(__dirname,'../../Concepts/Unused/Visual/PlayerIsometricTask012')
const val=path.resolve(__dirname,'../../Docs/Validation/PlayerIsometricTask012')
const url=pathToFileURL(path.join(dir,'index.html')).href
const mode=process.argv[2]||'check'
async function run(){
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const errors=[]
        const page=await browser.newPage({viewport:{width:1350,height:940}})
        page.on('pageerror',err=>errors.push(String(err)))
        page.on('console',m=>{if(m.type()==='error') console.error(m.text())})
        await page.goto(url+(mode==='ui'?'':'?export'))
        const save=(file,data)=>fs.writeFileSync(file,Buffer.from(data.split(',')[1],'base64'))
        await page.waitForFunction(()=>tiles.naturalWidth>0)
        if(mode==='game') return await require('./game.cjs')(page,save)
        if(mode==='hands') return await require('./check-hands.cjs')(page,dir,val)
        if(mode==='reel') return await require('./reel.cjs')(page,dir)
        if(mode==='atlas') return await require('./atlas.cjs')(page,dir,val,save)
        if(mode==='sprites'){
            await page.goto(new URL('Sprites2D/index.html',url).href)
            await page.waitForFunction(()=>img.naturalWidth>0)
            await page.selectOption('#clip','walk')
            await page.selectOption('#gear','5')
            await page.selectOption('#dir','3')
            await page.waitForFunction(()=>img.naturalWidth>0&&playing&&clip.direction===3)
            await page.click('#next')
            await page.check('#light')
            await page.screenshot({path:path.join(val,'Sprites.png')})
            const count=await page.evaluate(async()=>{
                const names=new Set(library.clips.map(c=>c.name))
                for(const name of names){
                    const image=new Image()
                    image.src=name
                    await image.decode()
                    for(const c of library.clips.filter(c=>c.name===name)){
                        if(image.width!==3072||image.height/192*16<c.first+c.count) throw Error(name)
                    }
                }
                return names.size
            })
            if(errors.length) throw Error(errors.join())
            console.log(count,'sheets decoded')
            return
        }
        if(mode==='plate'){
            save(path.join(dir,'Overhead.jpg'),await page.evaluate(()=>{
                const board=document.createElement('canvas')
                board.width=1500
                board.height=944
                const g=board.getContext('2d')
                g.fillStyle='#091215'
                g.fillRect(0,0,1500,944)
                g.font='bold 32px Arial'
                g.fillStyle='#f4ead6'
                g.fillText('Ночной обход',30,55)
                g.fillStyle='#e5b056'
                g.font='bold 19px Arial'
                g.fillText('EMERGENCY SHIFT     /     012                                     2D     ·     ВИД СВЕРХУ',748,52)
                const views=[
                    ['walk',0,.12,0,'Шаг без оружия'],['idle',1,.46,90,'Налобный фонарь'],['fire',3,.37,90,'Пистолет и фонарь'],
                    ['fire',5,.055,90,'Выстрел'],['rack',5,.5,90,'Цевьё назад'],['reload',3,.44,45,'Смена магазина']
                ]
                views.forEach(([k,i,u,a,label],j)=>{
                    draw(k,i,u,0,0,a,738,540,false)
                    const x=6+j%3*498,y=86+Math.floor(j/3)*426
                    g.drawImage(cvs,x,y,492,360)
                    g.fillStyle='#e5b056'
                    g.font='bold 16px Arial'
                    g.fillText('0'+(j+1),x+20,y+393)
                    g.fillStyle='#dbe9e5'
                    g.font='21px Arial'
                    g.fillText(label,x+60,y+395)
                })
                return board.toDataURL('image/jpeg',.96)
            }))
            save(path.join(val,'Map.jpg'),await page.evaluate(()=>{
                $('scale').checked=true
                draw('idle',5,.4,0,0,180,1280,720,false)
                return cvs.toDataURL('image/jpeg',.97)
            }))
            return
        }
        if(mode==='ui'){
            await page.selectOption('#action','load')
            await page.click('#play')
            await page.click('#next')
            await page.screenshot({path:path.join(val,'Preview.png')})
            await page.selectOption('#gear','5')
            await page.click('#play')
            await page.click('#strip summary')
            const download=page.waitForEvent('download')
            await page.click('#save')
            const file=await download
            if(await file.failure()||file.suggestedFilename()!=='load-5-0.png') throw Error('sheet')
            await page.click('#strip summary')
            await page.check('#rig')
            await page.check('#scale')
            await page.click('#dirs button:last-child')
            await page.click('#play')
            const info=await page.evaluate(()=>[id,e,d,!!$('rig').checked,!!$('scale').checked,ctx.constructor.name])
            if(info.join()!=='walk,5,3,true,true,CanvasRenderingContext2D') throw Error(info.join())
            await page.click('#demo')
            if(errors.length) throw Error(errors.join())
            console.log('UI passed',file.suggestedFilename(),info)
            return
        }
        if(mode==='check'||mode==='samples'){
            const views=mode==='check'?[['idle',1,0,45],['idle',0,0,145],['fire',3,.36,56],['fire',5,.51,69],['walk',3,.16,35],['take',3,.83,60],['reload',3,.7,-50],['death',5,2,45],['idle',5,0,-45]]:JSON.parse(process.argv[3])
            save(path.join(val,'review.png'),await page.evaluate(views=>{
                const o=document.createElement('canvas')
                o.width=1458
                o.height=360*Math.ceil(views.length/3)
                const g=o.getContext('2d')
                views.forEach(([k,i,u,a,d=0],j)=>{
                    const r=draw(k,i,u,d,0,a,486,360,false)
                    g.drawImage(cvs,j%3*486,Math.floor(j/3)*360)
                    g.fillStyle='white'
                    g.fillText(k+' '+u+'  '+r.label,j%3*486+8,Math.floor(j/3)*360+17)
                })
                return o.toDataURL()
            },views))
            return
        }
        if(mode==='video'){
            const proc=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','30','-i','-','-an','-vcodec','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',path.join(dir,'Demo.mp4')],{stdio:['pipe','inherit','inherit']})
            const done=new Promise(resolve=>proc.on('exit',resolve))
            for(let i=0;i<468;i++){
                const data=await page.evaluate(i=>{
                    draw('demo',1,i/30,0,0,90,1200,840)
                    return cvs.toDataURL('image/jpeg',.97)
                },i)
                if(!proc.stdin.write(Buffer.from(data.split(',')[1],'base64'))) await new Promise(r=>proc.stdin.once('drain',r))
                if(i%90===0) console.log(i)
            }
            proc.stdin.end()
            if(await done) throw Error('encoder')
            return
        }
        if(mode==='sheets'){
            for(const [k,i,a,n] of [['demo',1,90,24],['walk',1,90,18],['run',1,90,12],['reload',3,90,12],['fire',5,90,12],['interrupt',5,90,16],['swap',3,90,16],['take',1,90,12],['death',5,90,12]]){
                save(path.join(val,k+'.jpg'),await page.evaluate(([k,i,a,n])=>sheet(k,i,0,0,a,n).toDataURL('image/jpeg',.94),[k,i,a,n]))
            }
            return
        }
        if(mode==='playback'){
            const playback=await page.evaluate(async()=>{
                const results=[]
                const activity=Object.entries(actions)
                for(const [k,def] of activity){
                    const gear=def[2]?.at(-1)??5
                    const length=duration(k,gear)
                    let frames=0
                    const start=performance.now()
                    let u=0
                    do{
                        u=Math.min(length,(performance.now()-start)/1000)
                        draw(k,gear,u,0,0,90,760,532)
                        if(ctx.isContextLost()) throw Error(k)
                        frames++
                        await new Promise(requestAnimationFrame)
                    }while(u<length)
                    results.push({action:k,gear,seconds:length,frames})
                }
                return results
            })
            fs.writeFileSync(path.join(val,'playback.json'),JSON.stringify(playback,null,2))
            console.log(playback.length,'actions')
        }
        if(mode==='verify'){
            const code=fs.readFileSync(path.join(__dirname,'verify.js'),'utf8')
            const report=await page.evaluate(code)
            fs.writeFileSync(path.join(val,'checks.json'),JSON.stringify(report,null,2))
            console.log(JSON.stringify({...report,matrix:report.matrix.length}))
            if(!report.pass) throw Error('motion check failed')
        }
    }finally{
        await browser.close()
    }
}
run().catch(err=>{console.error(err);process.exitCode=1})
