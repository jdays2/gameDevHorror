const sharp=require('sharp');
const fs=require('fs');
async function review(){
let list=[];
for(let i=0;i<5;i++){
 let img=sharp(fs.readFileSync('Library/Task011/skin'+i+'.raw'),{raw:{width:512,height:512,channels:4}});
 list.push({input:await img.resize(300).png().toBuffer(),top:0,left:i*300});
}
await sharp({create:{width:1500,height:300,channels:3,background:'#282530'}}).composite(list).png().toFile('Library/Task011/skin.png')
}
review()
