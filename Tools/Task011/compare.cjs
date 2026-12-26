const fs = require('fs');
const stains = process.argv.includes('--blood');
const sleeper = stains || process.argv.includes('--sleeper');
const root = 'Library/Task011/';
const output = fs.openSync(root + (stains?'blood.rgb':sleeper?'dream.rgb':'steps.rgb'),'w');
const src = Buffer.alloc(1280*720*3), pair=Buffer.alloc(768*384*3);
for(const clip of ['chase']) {
  const hit=clip==='hurt';
  const shots=(sleeper?[stains?'OldInk':'SleepBefore-beam','SleepAfter-beam']:['Stride-chase','Support-chase']).map(id=>({
    file:fs.openSync(root+id+'.rgb','r'),
    rows:fs.readFileSync(root+id+'.csv','utf8').trim().split(/\r?\n/).slice(1).map(s=>s.split(','))
  }));
  const indices=Array.from({length:sleeper?350:154},(_,i)=>i);
  const slow=frames=>frames.flatMap(i=>[i,i,i,i]);
  const sequence=stains?[...indices.slice(0,165),...indices.slice(78,135).flatMap(i=>Array(6).fill(i))]:sleeper?[...indices,...slow(indices.slice(60,210))]:[...indices,...indices,...slow(indices.slice(10,86))];
  for(let k of sequence) {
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
