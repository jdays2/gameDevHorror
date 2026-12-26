// Animate the actual exported PNG frames. The light and flare are preview-only overlays.
const fs=require('node:fs')
const path=require('node:path')
const {spawn}=require('node:child_process')
module.exports=async function reel(page,dir){
    const data=JSON.parse(fs.readFileSync(path.join(dir,'Sprites2D','clips.json')))
    const items=[['walk',1,0],['walk',3,4],['fire',5,0]].map(([k,e,d])=>{
        const c=data.clips.find(c=>c.action===k&&c.gear===e&&c.direction===d)
        return {...c,src:'data:image/png;base64,'+fs.readFileSync(path.join(dir,'Sprites2D',c.name)).toString('base64'),sockets:data.pages.find(p=>p.name===c.name).sockets.slice(c.first,c.first+c.count)}
    })
    await page.evaluate(async items=>{
        window.items=items
        for(const c of items){
            c.sheet=new Image()
            c.sheet.src=c.src
            await c.sheet.decode()
        }
        cvs.width=960
        cvs.height=300
    },items)
    const proc=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','png','-framerate','20','-i','-','-filter_complex','split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=none','-loop','0',path.join(dir,'Motion.gif')],{stdio:['pipe','inherit','inherit']})
    const done=new Promise(resolve=>proc.on('exit',resolve))
    try{
        for(let frame=0;frame<36;frame++){
            const url=await page.evaluate(frame=>{
                const g=ctx
                g.fillStyle='#0b1417'
                g.fillRect(0,0,960,300)
                g.imageSmoothingEnabled=true
                g.imageSmoothingQuality='high'
                for(const [j,c] of window.items.entries()){
                    const n=j===2?Math.min(Math.max(frame-7,0),c.count-1):frame%c.count
                    const index=c.first+n
                    const [lx,ly,,angle,mx,my,flash]=c.sockets[n]
                    const x=j*320
                    g.save()
                    g.beginPath()
                    g.rect(x+2,0,316,248)
                    g.clip()
                    g.fillStyle='#263439'
                    g.fillRect(x,0,320,248)
                    g.fillStyle='#202e32'
                    const scroll=j===2?0:(j?1:-1)*frame*16
                    for(let k=-6;k<9;k++) g.fillRect(x+k*144+scroll,0,2,248)
                    g.fillRect(x,62,320,2)
                    g.fillRect(x,206,320,2)
                    g.translate(x+(j===2?104:131),124)
                    g.rotate(Math.PI/2)
                    g.scale(150/72,150/72)
                    g.save()
                    g.translate(lx-96,ly-96)
                    g.rotate(angle)
                    g.globalAlpha=.56
                    g.drawImage(cone,-302,-302,604,604)
                    g.restore()
                    if(flash&&frame>=7){
                        g.save()
                        g.translate(mx-96,my-96)
                        g.fillStyle='#ffe0a0'
                        g.fill(new Path2D('M-1 0L-7 -8L-2 -6L0 -15L3 -6L8 -8L2 0Z'))
                        g.restore()
                    }
                    g.drawImage(c.sheet,index%16*192,Math.floor(index/16)*192,192,192,-96,-96,192,192)
                    g.restore()
                    g.font='bold 18px Arial'
                    g.fillStyle='#ecdfc8'
                    g.textAlign='center'
                    g.fillText(['Шаг с фонарём','Отход с прицелом','Выстрел и помпа'][j],x+160,279)
                }
                return cvs.toDataURL()
            },frame)
            if(!proc.stdin.write(Buffer.from(url.split(',')[1],'base64'))) await new Promise(r=>proc.stdin.once('drain',r))
        }
    }finally{
        proc.stdin.end()
    }
    if(await done) throw Error('reel encoding failed')
}
