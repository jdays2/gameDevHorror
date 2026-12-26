const fs = require("node:fs");
const folder = 'Concepts/Unused/Visual/Scorpion01/measurements/';
const poses = new Map();
for (const [type,count] of [['Run',24],['Attack',32]]) {
  for (let i=0;i<count;i++){
    const id=String(i).padStart(2,'0');
    const pose=JSON.parse(fs.readFileSync(folder+type.toLowerCase()+'/'+id+'.json','utf8'));
    if (pose.flippedTriangles || pose.jointPinErrorPx || pose.chelaWalkingOverlapPixels || pose.chelaPairOverlapPixels)
      throw Error(type+id);
    if (Object.values(pose.pose.legs).filter(leg=>leg.contact).length<4) throw Error('support');
    poses.set(type+'_'+id,pose.pose);
  }
}
function read(id) {
  const data=fs.readFileSync('Library/Task011/'+id+'.csv','utf8').trim().split(/\r?\n/);
  const fields=data.shift().split(',');
  return data.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[fields[i],v==='True'?true:v==='False'?false:isNaN(+v)?v:+v])));
}
const delta=(a,b)=>Math.abs(((a-b+540)%360)-180);
function floor(r,k) {
  const [x,y]=poses.get(r.body).legs[k].joints3D[2];
  const rad=r.angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
  // Source rig is drawn at 340 px/unit on 1024, exported at 512 with PPU 200.
  return [r.x+.85*(c*x-s*y),r.y+.85*(s*x+c*y)];
}
function stats(list){
  const order=list.slice().sort((a,b)=>a-b);
  return [list.length,list.reduce((a,b)=>a+b,0)/list.length,order[Math.floor(list.length*.95)],order.at(-1)].map(v=>+v.toFixed(3));
}
function inspect(id,rows) {
  const route=rows.filter(r=>r.actor===3);
  let holds=0,skip=0,wrongEyes=0,slip=[],rot=[],snap=[],turnHolds=0;
  for (let r of rows) {
    const p=rows[(r.frame-1)*4+r.actor];
    if (r.eyes.replace('Eyes','')!==r.body) wrongEyes++;
    if (!poses.has(r.body)) throw new Error(r.body);
    if (!p) continue;
    if (r.actor===3&&r.frame>20&&r.frame<=99) {
      if (r.attack || r.gather) throw Error('not running');
      if (r.body===p.body) holds++;
      if ((+r.body.slice(-2)-p.body.slice(-2)+24)%24>2) skip++;
      const px=360/r.halfHeight;
      for (const k of Object.keys(poses.get(r.body).legs)) {
        if (!poses.get(r.body).legs[k].contact||!poses.get(p.body).legs[k].contact) continue;
        const a=floor(r,k),b=floor(p,k);
        slip.push(Math.hypot(a[0]-b[0],a[1]-b[1])*px);
      }
    }
    if (r.actor===2&&r.frame<=14) {
      rot.push(delta(r.angle,p.angle));
      if(delta(r.angle,p.angle)<.01)turnHolds++;
    }
    if (r.attack!==p.attack){
      const a=poses.get(r.body),b=poses.get(p.body);
      snap.push(Math.hypot(...a.tail.at(-1).slice(0,2).map((v,i)=>v-b.tail.at(-1)[i]))*.85*360/r.halfHeight);
    }
  }
  console.log(id,JSON.stringify({rows:rows.length,zoom:route[0].halfHeight,holds,skip,slip:stats(slip),turnHolds,turn:stats(rot),tailOnTransition:stats(snap),wrongEyes,attack:route.filter((r,i)=>i&&r.attack!==route[i-1].attack).map(r=>r.frame),alarm:route.at(-1).alarms}));
}
let first;
for(const file of process.argv.slice(2)){
  const rows=read(file);
  if(rows.length!==960)throw Error('Truncated');
  inspect(file,rows);
  if(first) {
    const diffs={};
    for (const key of Object.keys(first[0])) {
      const changes=rows.filter((r,i)=>r[key]!==first[i][key]);
      if(changes.length)diffs[key]=changes.length;
    }
    console.log('changes',JSON.stringify(diffs));
  } else first=rows;
}
