// Reproducible layered export for the existing Player prefab, outside Assets.
const path=require('node:path')
const fs=require('node:fs')
module.exports=async function bake(page,save){
    const root=path.resolve(__dirname,'../../Concepts/Used/Visual/PlayerPatrol01')
    const checks=[]
    const clips=[]
    function add(name,action,gear,seconds,count,dirs=[0]){
        clips.push({name,action,gear,seconds,count,dirs})
    }
    add('Rest','idle',-1,0,1)
    add('Feet','walk',-1,.9,18,[0,1,2,3,4,5,6,7])
    add('Gather','walk',-1,.9,18,[0,1,2,3,4,5,6,7])
    for(let g=0;g<6;g++){
        add('Idle','idle',g,2.4,24)
        add('Walk','walk',g,.9,18,[0,2,4])
        add('Equip',g>=2?'stow':'swap',g,g>=4?.48:.38,12)
        add('Reach','use',g,1.2,14)
        add('Pickup','take',g,1.8,20)
        add('Hit','hit',g,.9,14)
        add('Fall','death',g,2,24)
        if(g%2===0) add('Lamp','draw',g,.8,12)
        if(g>=2){
            add('Fire','fire',g,g>=4?.9:.45,g>=4?20:10)
            add('Reload',g>=4?'load':'reload',g,g>=4?.8:1.4,g>=4?16:28)
        }
    }
    for(const part of ['Hood','HoodMounted','Lens','HeadlampPickup']) add(part,'idle',-2,0,1)
    const width=448,height=448,capacity=400,ppu=144
    const sheets=[]
    for(const c of clips){
        const length=c.count*c.dirs.length
        let sheet=sheets.at(-1)
        if(!sheet||sheet.total+length>capacity){
            sheet={name:'Patrol'+sheets.length,total:0,clips:[]}
            sheets.push(sheet)
        }
        c.start=sheet.total
        sheet.total+=length
        sheet.clips.push(c)
    }
    for(const sheet of sheets){
        const result=await page.evaluate(({sheet,width,height,ppu})=>{
            const board=document.createElement('canvas')
            board.width=width
            board.height=height
            const parts=[]
            const g=board.getContext('2d',{willReadFrequently:true})
            g.imageSmoothingQuality='high'
            const hi=document.createElement('canvas')
            hi.width=width*2
            hi.height=height*2
            const art=hi.getContext('2d')
            const pen=brush(art)
            let margin=100
            let muzzleError=0
            let samples=0
            let axisPixels=0
            let driftPixels=0
            for(const c of sheet.clips){
                const legs=c.gear===-1
                const layer=legs?'legs':c.name==='Fall'?'all':'body'
                let index=c.start
                let previousRaise=0
                for(const d of c.dirs){
                    for(let i=0;i<c.count;i++,index++){
                        const loop=c.action==='walk'||c.action==='idle'
                        let t=c.seconds*i/(loop?c.count:c.count-1)
                        if(c.name==='Equip'){
                            const phase=i/(c.count-1)
                            t=.9*(c.gear>=2?1-phase:phase)
                        }
                        const r=pose(c.action,Math.max(0,c.gear),t,d,0,true)
                        if(c.name==='Equip'&&c.gear>=2){
                            const raised=c.gear>=4?r.longOut:r.pistolOut
                            if(i===0&&raised!==0||i===c.count-1&&raised!==1) throw Error('Reversed equip')
                            if(i&&raised<=previousRaise) throw Error('Non-monotone equip')
                            previousRaise=raised
                        }
                        if(c.gear>=2&&(c.name==='Fire'&&i===0||c.name==='Idle'||c.name==='Walk'||c.name==='Equip'&&i===c.count-1)){
                            const socket=c.gear>=4?v(18.4,-113.4):v(16,-63)
                            muzzleError=Math.max(muzzleError,dist(v(r.muzzle.x*r.size,r.muzzle.y*r.size),socket))
                        }
                        if(c.name==='Gather'){
                            for(const f of r.feet){
                                f.pos=lerp(v(f.s*8,f.s),f.pos,.48)
                                f.lift*=.48
                            }
                        }
                        art.resetTransform()
                        art.clearRect(0,0,hi.width,hi.height)
                        art.translate(hi.width/2,hi.height/2)
                        const size=c.name==='HeadlampPickup'?1:r.size
                        art.scale(2*ppu*size/100,2*ppu*size/100)
                        if(c.gear===-2) pen.accessory(c.name,size)
                        else pen.paint(r,false,layer)
                        g.clearRect(0,0,width,height)
                        g.drawImage(hi,0,0,width,height)
                        const bytes=g.getImageData(0,0,width,height).data
                        // Measure the alpha silhouette at two positions along each drawn barrel.
                        // A frame with good joint coordinates but a rotated image must fail too.
                        if(c.gear>=2&&['Idle','Walk','Fire','Reload'].includes(c.name)){
                            const center=width/2+(c.gear>=4?18.4:16)*ppu/100
                            const atDepth=depth=>{
                                const y=Math.round(height/2+(r.muzzle.y*r.size+depth)*ppu/100)
                                let left=width,right=-1
                                for(let x=Math.floor(center)-16;x<=Math.ceil(center)+16;x++){
                                    if(bytes[(y*width+x)*4+3]<128) continue
                                    left=Math.min(x,left)
                                    right=Math.max(x,right)
                                }
                                if(right-left<6) throw Error('Missing bore '+[c.name,c.gear,i,depth])
                                return (left+right+1)/2
                            }
                            // The support glove extends behind the front 12 units of the pistol.
                            const near=atDepth(c.gear>=4?16:11)
                            const far=atDepth(4)
                            axisPixels=Math.max(axisPixels,Math.abs(near-center),Math.abs(far-center))
                            driftPixels=Math.max(driftPixels,Math.abs(near-far))
                            samples++
                            if(axisPixels>1||driftPixels>1) throw Error('Barrel drift '+[c.name,c.gear,i,near,far,center])
                        }
                        let x=width/2,y=height/2,right=x,bottom=y
                        let painted=0
                        for(let j=3;j<bytes.length;j+=4){
                            if(bytes[j]<2) continue
                            const u=(j>>2)%width,w=Math.floor((j>>2)/width)
                            margin=Math.min(margin,u,w,width-1-u,height-1-w)
                            x=Math.min(x,u)
                            y=Math.min(y,w)
                            right=Math.max(right,u)
                            bottom=Math.max(bottom,w)
                            painted++
                        }
                        x-=4
                        y-=4
                        const partWidth=Math.ceil((right-x+5)/4)*4
                        const partHeight=Math.ceil((bottom-y+5)/4)*4
                        parts.push({index,image:g.getImageData(x,y,partWidth,partHeight),px:width/2-x,py:height/2-y})
                        if(margin<4||painted<(c.name==='Lens'?55:100)||muzzleError>1e-5) throw Error([c.name,c.gear,i,margin,muzzleError].join('/'))
                    }
                }
            }
            // Sort by height for compact block-aligned shelves. The stable index owns the pivot.
            const rects=[]
            let x=0,y=0,row=0
            for(const part of parts.sort((a,b)=>b.image.height-a.image.height)){
                const {width:w,height:h}=part.image
                if(x+w>4096){
                    x=0
                    y+=row
                    row=0
                }
                row=Math.max(row,h)
                rects[part.index]=[x,y,w,h,part.px,part.py]
                x+=w
            }
            if(y+row>4096) throw Error('Atlas too tall: '+(y+row))
            board.width=4096
            board.height=Math.max(y+row,[1276,2364,2680,2736][Number(sheet.name.at(-1))])
            for(const part of parts){
                const [x,y]=rects[part.index]
                g.putImageData(part.image,x,y)
            }
            return {url:board.toDataURL(),margin,muzzleError,rects,rows:board.height,samples,axisPixels,driftPixels}
        },{sheet,width,height,ppu})
        const {samples,axisPixels,driftPixels,muzzleError}=result
        if(samples) checks.push({atlas:sheet.name,samples,axisPixels,driftPixels,muzzleError})
        sheet.rects=result.rects
        sheet.height=result.rows
        save(path.join(root,sheet.name+'.png'),result.url)
        console.log(sheet.name,sheet.total,result.margin,result.muzzleError)
    }
    fs.writeFileSync(path.resolve(__dirname,'../../Docs/Validation/PlayerIsometricTask012/Barrels.json'),JSON.stringify(checks,null,2)+'\n')
    const review=await page.evaluate(async ({sheets,images,ppu})=>{
        const planes=[]
        for(const src of images){
            const texture=new Image()
            texture.src=src
            await texture.decode()
            planes.push(texture)
        }
        const board=document.createElement('canvas')
        board.width=1200
        board.height=740
        const draw=board.getContext('2d')
        draw.fillStyle='#222b2b'
        draw.fillRect(0,0,board.width,board.height)
        draw.imageSmoothingQuality='high'
        for(let gear=0;gear<6;gear++){
            for(let j=0;j<4;j++){
                const x=gear*200+100
                const y=j*184+100
                draw.save()
                draw.translate(x,y)
                function paint(name,outfit,n){
                    const k=sheets.findIndex(s=>s.clips.some(c=>c.gear===outfit&&c.name===name))
                    const c=sheets[k].clips.find(c=>c.gear===outfit&&c.name===name)
                    const frame=c.start+n
                    const [x,y,w,h,px,py]=sheets[k].rects[frame]
                    const scale=70/ppu
                    draw.drawImage(planes[k],x,y,w,h,-px*scale,-py*scale,w*scale,h*scale)
                }
                if(j===0){
                    draw.scale(1.25,1.25)
                    draw.rotate(.8)
                }
                if(j===1) draw.rotate(Math.PI*.5)
                if(j===2) draw.rotate(-.7)
                if(j<3) paint(j===0?'Feet':'Rest',-1,0)
                if(j===0) paint('Walk',gear,0)
                if(j===1) paint(gear<2?'Reach':'Reload',gear,7)
                if(j===2) paint(gear<2?'Idle':'Fire',gear,0)
                if(j<3) paint(gear%2?'HoodMounted':'Hood',-2,0)
                if(j===3) paint('Fall',gear,23)
                draw.restore()
            }
        }
        return board.toDataURL()
    },{sheets,images:sheets.map(s=>'data:image/png;base64,'+fs.readFileSync(path.join(root,s.name+'.png')).toString('base64')),ppu})
    save(path.resolve(__dirname,'../../Docs/Validation/PlayerIsometricTask012/Layers.png'),review)
    fs.writeFileSync(path.join(root,'Patrol.json'),JSON.stringify({ppu,sheets},null,2).replace(/\[\s+(\d+),\s+(\d+),\s+(\d+),\s+(\d+),\s+(\d+),\s+(\d+)\s+\]/g,'[$1,$2,$3,$4,$5,$6]')+'\n')
}
