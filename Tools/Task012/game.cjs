// Reproducible two-layer export for the existing Player prefab, outside Assets.
const path=require('node:path')
const fs=require('node:fs')
module.exports=async function bake(page,save){
    const root=path.resolve(__dirname,'../../Concepts/Used/Visual/PlayerPatrol01')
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
        add('Equip',g>=4?'stow':'swap',g,.9,12)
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
    const width=192,height=192,columns=20,capacity=400,ppu=76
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
        const result=await page.evaluate(({sheet,width,height,columns,ppu})=>{
            const board=document.createElement('canvas')
            board.width=width*columns
            board.height=height*Math.ceil(sheet.total/columns)
            const g=board.getContext('2d',{willReadFrequently:true})
            g.imageSmoothingQuality='high'
            const hi=document.createElement('canvas')
            hi.width=width*3
            hi.height=height*3
            const art=hi.getContext('2d')
            const pen=brush(art)
            let margin=100
            let muzzleError=0
            for(const c of sheet.clips){
                const legs=c.gear<0
                const layer=legs?'legs':c.name==='Fall'?'all':'body'
                let index=c.start
                for(const d of c.dirs){
                    for(let i=0;i<c.count;i++,index++){
                        const loop=c.action==='walk'||c.action==='idle'
                        let t=c.seconds*i/(loop?c.count:c.count-1)
                        if(c.name==='Equip'&&c.gear>=4) t=c.seconds-t
                        const r=pose(c.action,Math.max(0,c.gear),t,d,0,true)
                        if(c.name==='Fire'&&i===0){
                            const socket=c.gear>=4?v(18.4,-113.4):v(16,-63)
                            muzzleError=Math.max(muzzleError,dist(r.muzzle,socket))
                        }
                        if(legs&&c.action==='walk'){
                            for(const f of r.feet){
                                const base=v(f.s*11,f.s*(1+14*Math.abs(sin(PI*d/4))))
                                f.pos=lerp(base,f.pos,1.39)
                                if(c.name==='Gather'){
                                    f.pos=lerp(v(f.s*11,f.s),f.pos,.48)
                                    f.lift*=.48
                                }
                            }
                        }
                        art.resetTransform()
                        art.clearRect(0,0,hi.width,hi.height)
                        art.translate(hi.width/2,hi.height/2)
                        art.scale(3*ppu/100,3*ppu/100)
                        pen.paint(r,false,layer)
                        const x=index%columns*width,y=Math.floor(index/columns)*height
                        g.drawImage(hi,x,y,width,height)
                        const bytes=g.getImageData(x,y,width,height).data
                        let painted=0
                        for(let j=3;j<bytes.length;j+=4){
                            if(bytes[j]<2) continue
                            const u=(j>>2)%width,w=Math.floor((j>>2)/width)
                            margin=Math.min(margin,u,w,width-1-u,height-1-w)
                            painted++
                        }
                        if(margin<2||painted<100||muzzleError>1e-5) throw Error([c.name,c.gear,i,margin,muzzleError].join('/'))
                    }
                }
            }
            return {url:board.toDataURL(),margin,muzzleError}
        },{sheet,width,height,columns,ppu})
        save(path.join(root,sheet.name+'.png'),result.url)
        console.log(sheet.name,sheet.total,result.margin,result.muzzleError)
    }
    const review=await page.evaluate(async ({sheets,images,width,height,columns})=>{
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
                    draw.drawImage(planes[k],frame%columns*width,Math.floor(frame/columns)*height,width,height,-width/2,-height/2,width,height)
                }
                if(j===0){
                    draw.scale(1.55,1.55)
                    draw.rotate(.8)
                }
                if(j===1) draw.rotate(Math.PI*.5)
                if(j===2) draw.rotate(-.7)
                if(j<3) paint(j===0?'Feet':'Rest',-1,0)
                if(j===0) paint('Walk',gear,0)
                if(j===1) paint(gear<2?'Reach':'Reload',gear,7)
                if(j===2) paint(gear<2?'Idle':'Fire',gear,0)
                if(j===3) paint('Fall',gear,23)
                draw.restore()
            }
        }
        return board.toDataURL()
    },{sheets,images:sheets.map(s=>'data:image/png;base64,'+fs.readFileSync(path.join(root,s.name+'.png')).toString('base64')),width,height,columns})
    save(path.resolve(__dirname,'../../Docs/Validation/PlayerIsometricTask012/Layers.png'),review)
    fs.writeFileSync(path.join(root,'Patrol.json'),JSON.stringify({width,height,columns,ppu,sheets},null,2)+'\n')
}
