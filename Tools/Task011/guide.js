const sharp=require('sharp'), fs=require('fs');
const which=process.argv[2],guide=fs.readFileSync("Library/Task011/guide.txt","utf8").split(',').map(Number)
const raw=fs.readFileSync("Library/Task011/source.rgba")
const phase=which==='volumes'?1:2
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1254" height="1254"><defs><marker id="head" markerWidth="4" markerHeight="4" refX="3.5" refY="2" orient="auto"><path d="M0 0L4 2L0 4Z" fill="white"/></marker></defs>'
for(let i=0;i<6;i++){
 const [x,y,k,l,u,v]=guide.slice(6*i,6*i+6)
 const d=Math.hypot(u-k,v-l),ax=(u-k)/d,ay=(v-l)/d
 let extreme=-1,sx=0,sy=0
 for(let a=-50;a<=50;a++)for(let b=-50;b<=50;b++){
  const j=Math.round(u)+a,h=Math.round(v)+b
  if(raw[4*(j+h*1254)+3]<175)continue
  const extent=(j-k)*ax+(h-l)*ay
  if(extent>extreme && Math.abs((j-k)*ay-(h-l)*ax)<25){extreme=extent;sx=j;sy=h}
 }
 console.log(i,sx,sy,(extreme-d).toFixed(1))
 function line(a,b,c,d,r,col){svg+='<path d="M'+a+' '+b+'L'+c+' '+d+'" fill="none" stroke="'+col+'" opacity=".56" stroke-width="'+r+'" stroke-linecap="round"/>'}
 const m=.27
 if(phase===1){
  line(x,y,k,l,40,"#55ceb5")
  line(k,l,k+(u-k)*m,l+(v-l)*m,44,"#d36983")
  line(x,y,x,y,65,"#66d9be")
  line(k,l,k,l,54,"#d36983")
 }else{
  for(let [n,a,b,c,d] of [[1,x,y,k,l],[2,k,l,k+(u-k)*m,l+(v-l)*m],[3,k+(u-k)*m,l+(v-l)*m,u,v]]){
   line(a,b,c,d,n==1?26:n==2?30:11,['','#22a9ac','#a851c7','#d79d36'][n])
   svg+='<path d="M'+a+' '+b+'L'+c+' '+d+'" stroke="white" stroke-width="3" marker-end="url(#head)"/><text x="'+((a+c)/2+9)+'" y="'+((b+d)/2-7)+'" font-family="Arial" font-size="18" fill="white" font-weight="bold">'+n+'</text>'
  }
 }
}
sharp("Concepts/Used/Task011/Stalker.png").flatten({background:'#17202d'}).composite([{input:Buffer.from(svg+'</svg>')}]).png().toBuffer().then(p=>sharp(p).resize(670).toFile('Docs/Validation/Task011/master-'+which+'.png'))
