const fs=require('fs');let p="Library/Task011/Tempo/",poses=fs.readFileSync(p+'points.csv','utf8').trim().split('\n').map(line=>{let [x,y,...row]=line.split(',').map(Number);return row.map((v,i)=>v-(i%2?y:x))});
let seq=[0,2,6,1,4,5,3,7].map(i=>poses[i]);
let from=fs.readFileSync("Docs/Validation/Task011/Sprite-chase.csv","utf8").trim().split('\n').slice(1,155);
for(let id of ["Sprite","Stride"]){
let lines=fs.readFileSync("Docs/Validation/Task011/"+id+"-chase.csv","utf8").trim().split('\n').slice(1,155);
let s=lines.map((l,index)=>{
 if(l.split(',').slice(0,5).join(',')!==from[index].split(',').slice(0,5).join(','))throw Error(index)
 let name=l.split(',')[5];if(name.startsWith("Walk"))return poses[+name.slice(4,6)];let part=Number(name.slice(6))/8,i=Math.floor(part),t=part-i;
 return seq[i].map((b,j)=>{let a=seq[(i+7)%8][j],c=seq[(i+1)%8][j],d=seq[(i+2)%8][j];return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))})
});
let values=s.slice(1).map((r,i)=>Math.max(...[12,14,16,18,20,22].map(k=>Math.hypot(r[k]-s[i][k],r[k+1]-s[i][k+1])*150/224)));
console.log(id,'max predicted pixels at scale 1',Math.max(...values),'repeated',values.filter(v=>v===0).length,'out of',values.length,'unique',new Set(lines.map(s=>s.split(',')[5])).size)
}
