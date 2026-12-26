// Compare a real Walk00-corrected sprite (224 PPU) with the Door/Leaf opening.
const {chromium}=require('playwright')
const fs=require('node:fs')
const root='Concepts/Unused/Visual/PlayerIsometricTask012/'
const val='Docs/Validation/PlayerIsometricTask012/'
async function run(){
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage()
        await page.setContent('<canvas width="1290" height="572"></canvas>')
        for(const file of ['actor.js','motion.js']) await page.addScriptTag({path:root+file})
        const src='data:image/png;base64,'+fs.readFileSync('Assets/EmergencyShift/Art/Enemies/Stalker/PaleFlesh/walk-sheet.png').toString('base64')
        const result=await page.evaluate(async src=>{
            const enemy=new Image()
            enemy.src=src
            await enemy.decode()
            const g=document.querySelector('canvas').getContext('2d')
            const ppu=115
            const widths=[]
            const sizes=[1,1.24,worldSize]
            g.textAlign='center'
            g.fillStyle='#121c20'
            g.fillRect(0,0,1290,572)
            g.font='bold 19px Arial'
            g.fillStyle='#e6edeb'
            g.fillText('Проём S-C0   /   3,0 ед.                     Сталкер   /   один масштаб во всех вариантах',645,34)
            for(let i=0;i<3;i++){
                const x=215+i*430
                g.fillStyle='#273033'
                g.fillRect(x-213,60,426,444)
                g.lineWidth=1
                g.strokeStyle='#303b3e'
                for(let j=-2;j<=2;j++){
                    g.beginPath()
                    g.moveTo(x+ppu*j,60)
                    g.lineTo(x+ppu*j,504)
                    g.moveTo(x-213,281+ppu*j)
                    g.lineTo(x+213,281+ppu*j)
                    g.stroke()
                }
                g.drawImage(enemy,30,enemy.height-534-406,358,406,x-187*ppu/224,175-200*ppu/224,358*ppu/224,406*ppu/224)
                const size=sizes[i]
                const board=document.createElement('canvas')
                board.width=board.height=280
                const ctx=board.getContext('2d')
                ctx.translate(140,140)
                ctx.scale(ppu*size/100,ppu*size/100)
                const pen=brush(ctx)
                pen.paint(pose('idle',1,0,0,0,true,size))
                const data=ctx.getImageData(0,0,280,280).data
                let left=280,right=0
                for(let j=3;j<data.length;j+=4){
                    if(data[j]<128) continue
                    const col=(j>>2)%280
                    left=Math.min(left,col)
                    right=Math.max(right,col)
                }
                const width=(right-left+1)/ppu
                widths.push({size,width})
                g.drawImage(board,x-140,388-140)
                for(const sign of [-1,1]){
                    g.fillStyle='#101719'
                    g.fillRect(x+(sign<0?-213:1.5*ppu),371,213-1.5*ppu,34)
                    g.fillStyle='#a8b9b4'
                    g.fillRect(x+sign*1.5*ppu-(sign<0?4:0),371,4,34)
                }
                g.fillStyle=i===2?'#edbc66':'#d3dedb'
                const label=i===0?'Было':i===1?'Проба':'Выбрано'
                g.fillText(label+'   /   '+Math.round(size*100)+'%   /   '+width.toFixed(2).replace('.',',')+' ед.',x,546)
            }
            return {url:g.canvas.toDataURL(),widths}
        },src)
        console.log(result.widths)
        fs.writeFileSync(val+'Scale.png',Buffer.from(result.url.split(',')[1],'base64'))
    }finally{
        await browser.close()
    }
}
run().catch(err=>{console.error(err);process.exitCode=1})
