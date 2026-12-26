const fs=require('fs'),p='Library/Task011/Tempo/';
const poses=JSON.parse(fs.readFileSync(p+'steps.json'));
let edge=432, pieces=0, holes=0, farthest=0;
const contacts=poses.map((legs,n)=>{
 const bytes=fs.readFileSync(p+n+'.raw'),mask=new Uint8Array(432**2);
 for(let y=0;y<432;y++)for(let x=0;x<432;x++){
    if(bytes[((431-y)*432+x)*4+3]<64)continue;
    mask[y*432+x]=1;
    edge=Math.min(edge,x,y,431-x,431-y);
 }
 function flood(k,from,to){
    let stack=[k];mask[k]=to;
    while(stack.length){
        let j=stack.pop();
        for(let l of [j+1,j-1,j+432,j-432])if(mask[l]===from){mask[l]=to;stack.push(l)}
    }
 }
 flood(216*433,1,2);
 flood(0,0,3);
 pieces+=mask.includes(1);holes+=mask.includes(0);
 return legs.map(([rx,ry,kx,ky,tx,ty,lift])=>{
    let best=-Infinity,tip;
    for(let y=Math.round(ty)-10;y<=Math.round(ty)+10;y++)for(let x=Math.round(tx)-10;x<=Math.round(tx)+10;x++){
       if(mask[(y+216)*432+x+216]!==2)continue;
       let score=(x-tx)*(tx-kx)+(y-ty)*(ty-ky);
       if(score>best){best=score;tip=[x,y,lift]}
    }
    if(!tip)throw Error('Lost tip at phase '+n);
    farthest=Math.max(farthest,Math.hypot(tip[0]-tx,tip[1]-ty));
    return tip;
 });
});
console.log({edge,pieces,holes,farthest});
const rows=fs.readFileSync('Library/Task011/Support-chase.csv','utf8').trim().split('\n').slice(1,155).map(l=>l.split(','));
let drift=[],peaks=[],angular=[];
for(let i=1;i<rows.length;i++){
 const frame=j=>Number(rows[j][5].slice(6));
 const a=frame(i-1),b=frame(i);
 for(let k=0;k<6;k++){
    const [x,y]=contacts[a][k],[u,v]=contacts[b][k];
    const scale=150/224;
    peaks.push(Math.hypot(x-u,y-v)*scale);
    const A=poses[a][k],B=poses[b][k];
    angular.push(Math.hypot(A[4]-B[4],A[5]-B[5])*scale);
    const angle=(b/64+(k%2?0.5:0)+(k>>1)*.033-.033+((k>>1)===1?.5:0))*Math.PI*2;
    if(Math.cos(angle)>.75)drift.push(Math.hypot((u-x)*scale,(v-y)*scale-(rows[i][2]-rows[i-1][2])*150));
 }
}
console.log({samples:drift.length,mean:drift.reduce((a,b)=>a+b)/drift.length,max:Math.max(...drift),peak:Math.max(...peaks),predicted:Math.max(...angular)});
