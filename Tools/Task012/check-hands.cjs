// Check the baked images, not just joint positions. Look inside the sleeve
// where the returning glove would show if painted after the upper arm.
const path=require('node:path')
const fs=require('node:fs')
module.exports=async function checkHands(page,dir,val){
    const root=path.join(dir,'Sprites2D')
    const {clips,size,ppu,columns}=JSON.parse(fs.readFileSync(path.join(root,'clips.json')))
    const running=clips.filter(c=>['walk','run','search','start','stop'].includes(c.action)&&c.gear<2)
    const report={frames:0,covered:0,gloveLeaks:0,visibleControls:0}
    for(const file of new Set(running.map(c=>c.name))){
        const src='data:image/png;base64,'+fs.readFileSync(path.join(root,file)).toString('base64')
        const sample=await page.evaluate(async ({src,list,size,ppu,columns})=>{
            const image=new Image()
            image.src=src
            await image.decode()
            const sheet=document.createElement('canvas')
            sheet.width=image.width
            sheet.height=image.height
            const g=sheet.getContext('2d',{willReadFrequently:true})
            g.drawImage(image,0,0)
            const pixels=g.getImageData(0,0,sheet.width,sheet.height).data
            let frames=0,covered=0,gloveLeaks=0,visibleControls=0
            for(const c of list){
                for(let i=0;i<c.count;i++){
                    frames++
                    const index=c.first+i
                    const cx=size*(index%columns+.5)
                    const cy=size*(Math.floor(index/columns)+.5)
                    const r=pose(c.action,c.gear,i*c.seconds/c.count,c.direction)
                    for(const arm of r.arms){
                        if(arm.s<0&&c.gear===1) continue
                        const {shoulder,elbow}=arm
                        const hand=local(arm.hand,arm.gloveAngle,-3*arm.s,-2)
                        const line=v(elbow.x-shoulder.x,elbow.y-shoulder.y)
                        const u=clamp(((hand.x-shoulder.x)*line.x+(hand.y-shoulder.y)*line.y)/(line.x**2+line.y**2))
                        const sep=dist(hand,lerp(shoulder,elbow,u))
                        const x=cx+Math.floor(hand.x*ppu/100)
                        const y=cy+Math.floor(hand.y*ppu/100)
                        const off=(y*sheet.width+x)*4
                        const matches=Math.abs(pixels[off]-62)+Math.abs(pixels[off+1]-73)+Math.abs(pixels[off+2]-75)<26
                        if(sep<5){
                            covered++
                            if(matches||pixels[off+3]<250) gloveLeaks++
                        }
                        if(sep>18&&matches) visibleControls++
                    }
                }
            }
            return {frames,covered,gloveLeaks,visibleControls}
        },{src,list:running.filter(c=>c.name===file),size,ppu,columns})
        for(const k in report) report[k]+=sample[k]
    }
    console.log(report)
    fs.writeFileSync(path.join(val,'hands.json'),JSON.stringify(report,null,2))
    if(report.gloveLeaks||!report.covered||!report.visibleControls) throw Error('Glove occlusion regression')
}
