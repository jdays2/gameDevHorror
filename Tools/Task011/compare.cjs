const fs = require('fs');
const root = 'Library/Task011/';
const output = fs.openSync(root + 'steps.rgb','w');
const src = Buffer.alloc(1280*720*3), pair=Buffer.alloc(768*384*3);
for(const clip of ['chase']) {
  const hit=clip==='hurt';
  const shots=['Stride-chase','Support-chase'].map(id=>({
    file:fs.openSync(root+id+'.rgb','r'),
    rows:fs.readFileSync(root+id+'.csv','utf8').trim().split(/\r?\n/).slice(1).map(s=>s.split(','))
  }));
  const frames=clip==='beam'?505:250;
  const indices=Array.from({length:frames},(_,i)=>i).filter(i=>clip!=='beam'||(i>=80&&i<260)||i>=380);
  for(let k of [...indices.slice(0,154),...indices.slice(0,154),...indices.slice(10,86).flatMap(i=>[i,i,i,i])]) {
    for(let n=0;n<2;n++){
      const {file,rows}=shots[n];
      const pos=Number(rows[k][hit?1:2]);
      if(!Number.isFinite(pos)||fs.readSync(file,src,0,src.length,k*src.length)!==src.length) throw Error(clip+k);
      const start=Math.max(0,Math.min(896,Math.round(448+(pos-39.25)*(hit?720/3.44:150))));
      for(let y=0;y<384;y++){
        const offset=3*(1280*(551-y)+start);
        src.copy(pair,(y*768+n*384)*3,offset,offset+1152);
      }
    }
    fs.writeSync(output,pair);
  }
  for(const shot of shots) fs.closeSync(shot.file);
}
fs.closeSync(output);
