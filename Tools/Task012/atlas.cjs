const fs=require('node:fs')
const path=require('node:path')

module.exports=async function exportFrames(page,dir,val,save){
    const root=path.join(dir,'Sprites2D')
    fs.mkdirSync(root,{recursive:true})
    const manifest=await page.evaluate(()=>{
        const groups=[],clips=[]
        for(const [action,def] of Object.entries(actions)){
            const directions=['walk','run','start','stop','track','search'].includes(action)?8:1
            let pack=[]
            let index=0
            for(const gear of def[2]||[0,1,2,3,4,5]){
                for(let d=0;d<directions;d++){
                    const seconds=duration(action,gear)
                    const count=Math.round(seconds*20)
                    if(pack.length+count>256&&pack.length){
                        groups.push(pack)
                        pack=[]
                        index++
                    }
                    const name=action+'-'+index+'.png'
                    const clip={name,action,gear,direction:d,first:pack.length,count,seconds,loop:!!def[3]}
                    clips.push(clip)
                    for(let i=0;i<count;i++){
                        const t=i*seconds/count
                        pack.push({name,action,gear,d,t})
                    }
                }
            }
            groups.push(pack)
        }
        return {size:192,columns:16,ppu:72,pivot:[.5,.5],equipment,groups,clips}
    })
    const pages=[]
    let frames=0
    for(const pack of manifest.groups){
        const name=pack[0].name
        const {url,sockets,margin}=await page.evaluate(pack=>{
            const board=document.createElement('canvas')
            board.width=192*16
            board.height=192*Math.ceil(pack.length/16)
            const g=board.getContext('2d',{willReadFrequently:true})
            const high=document.createElement('canvas')
            high.width=high.height=384
            const art=high.getContext('2d')
            g.imageSmoothingEnabled=true
            g.imageSmoothingQuality='high'
            const sockets=[]
            let margin=96
            for(const [i,{action,gear,d,t}] of pack.entries()){
                const x=i%16*192,y=Math.floor(i/16)*192
                const r=pose(action,gear,t,d)
                art.clearRect(0,0,384,384)
                sprite(art,r,192,192,1.44)
                g.drawImage(high,x,y,192,192)
                const xy=p=>[Math.round(96+p.x*.72),Math.round(96+p.y*.72)]
                const round=n=>Math.round(n*100)/100
                sockets.push([...xy(r.light),+r.lit,round(r.yaw),...xy(r.muzzle),+r.flash,
                    round(r.shot?r.ga:r.pa),round(r.world.x/100),round(r.world.y/100)])
                const pixels=g.getImageData(x,y,192,192).data
                let n=0,partial=0
                for(let j=3;j<pixels.length;j+=4){
                    if(!pixels[j]) continue
                    const a=(j>>2)%192,b=Math.floor(j/768)
                    margin=Math.min(margin,a,b,191-a,191-b)
                    if(pixels[j]<255) partial++
                    n++
                }
                if(n<300||partial<20||margin<2) throw Error([action,gear,d,t,n,margin].join(' / '))
            }
            return {url:board.toDataURL(),sockets,margin}
        },pack)
        save(path.join(root,name),url)
        pages.push({name,frames:pack.length,margin,sockets})
        frames+=pack.length
    }
    const actions=await page.evaluate(()=>Object.fromEntries(Object.entries(actions).map(([k,v])=>[k,v[0]])))
    fs.writeFileSync(path.join(root,'library.js'),'const library='+JSON.stringify({actions,clips:manifest.clips,equipment:manifest.equipment}))
    delete manifest.groups
    manifest.sockets=['lightX','lightY','lit','lightRadians','muzzleX','muzzleY','flash','muzzleRadians','rootX','rootY']
    manifest.pages=pages
    fs.writeFileSync(path.join(root,'clips.json'),JSON.stringify(manifest))
    const result={clips:manifest.clips.length,frames,pages:pages.length,minMargin:Math.min(...pages.map(p=>p.margin))}
    fs.writeFileSync(path.join(val,'atlas.json'),JSON.stringify(result,null,2))
    console.log(result)
    for(let i=0;i<6;i++){
        save(path.join(root,'hero-'+i+'.png'),await page.evaluate(gear=>{
            const o=document.createElement('canvas')
            o.width=o.height=512
            sprite(o.getContext('2d'),pose('idle',gear,0),256,256,2)
            return o.toDataURL()
        },i))
    }
}
