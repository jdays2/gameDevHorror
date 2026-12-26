const fs=require('fs');
let holes=[];
for(let k=0;k<74;k++){
 let src=fs.readFileSync('Library/Task011/'+(process.argv[2]||'pose')+k+'.raw');
 let seen=new Uint8Array(512*512);
 const free=i=>!src[4*i+3]&&!seen[i];
 for(let i=0;i<seen.length;i++){
  if(!free(i)) continue;
  const q=[i];
  seen[i]=1;
  for(let j=0;j<q.length;j++){
   const a=q[j];
   for(const b of [a-512,a+512,a-1,a+1]){
    if(b>=0&&b<seen.length&&free(b)){
     seen[b]=1;
     q.push(b);
    }
   }
  }
  if(i>0)holes.push([k,i%512,Math.floor(i/512),q.length]);
 }
}
console.log(holes.slice(0,20),holes.length);
