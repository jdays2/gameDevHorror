const fs=require('node:fs'),root='Library/Task011/';
const source=Buffer.alloc(1280*720*3),grid=Buffer.alloc(1152*768*3);
const assets=new Map();
function open(key) {
  if(!assets.has(key)){
    const rows=fs.readFileSync(root+key.replace('-strike','')+'.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(','));
    if(key.startsWith('Scorpion')&&+rows[0][18]!==2.4)throw Error('Scale '+rows[0][18]);
    assets.set(key,{rows,fd:fs.openSync(root+key+'.rgb','r')});
  }
  return assets.get(key);
}
function draw(key,k,column,line){
  const {rows,fd}=open(key);
  const x=key.startsWith('Scorpion')?448:Math.round(448+(Number(rows[k][2])-39.25)*150);
  if(x<0||x>896||!Number.isFinite(x)||fs.readSync(fd,source,0,source.length,k*source.length)!==source.length)
    throw Error(key+' '+k+' '+x);
  for(let y=0;y<384;y++){
    let start=((551-y)*1280+x)*3;
    source.copy(grid,((line*384+y)*1152+column*384)*3,start,start+1152);
  }
}
const output=fs.openSync(root+'Three.rgb','w');
function part(frames,suffix,first,second,third,kind=''){
  for(let k=0;k<frames;k++){
    for(let j=0;j<2;j++){
      draw((j?'Support':'Sprite')+suffix,first+k,0,j);
      draw(j?'SleepAfter-beam':'SleepBefore-beam',second+k,1,j);
      draw((j?'ScorpionAfter':'ScorpionBefore')+kind,third+k,2,j);
    }
    fs.writeSync(output,grid);
  }
}
part(80,'-chase',10,126,20);
part(90,'-beam',131,48,65);
part(90,'-chase',135,190,19,'-strike');
for(const {fd} of assets.values())fs.closeSync(fd);
fs.closeSync(output);
