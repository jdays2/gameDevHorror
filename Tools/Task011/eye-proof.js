const fs=require('fs');
const sharp=require('sharp');
const cache='Library/Task011/';
const output='Docs/Validation/Task011/';
const rgba=id=>sharp(fs.readFileSync(cache+id+'.raw'),{raw:{width:512,height:512,channels:4}});
async function atlas(file,ids,size,cols) {
 const tiles=await Promise.all(ids.map(async(id,i)=>({
    input:await rgba(id).resize(size).png().toBuffer(),
    left:i%cols*size,top:Math.floor(i/cols)*size
 })));
 const image=sharp({create:{width:cols*size,height:Math.ceil(tiles.length/cols)*size,channels:4,background:'#00000000'}}).composite(tiles);
 await image.webp({quality:96,alphaQuality:100,effort:4}).toFile(output+file+'.webp');
}
(async()=>{
 await atlas('Gait',Array.from({length:32},(_,i)=>'leather'+i),512,8);
 await atlas('Lids',['large0','large1','large2','large3','globe','iris0','iris1','iris2','iris3'],512,3);
})();
