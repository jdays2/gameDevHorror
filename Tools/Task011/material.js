const sharp=require("sharp"),fs=require('fs');
const root='Concepts/Used/Task011/', cache='Library/Task011/';
const skeleton=JSON.parse(fs.readFileSync('Concepts/Unused/Visual/EnemyAnimationAlternativesTask010/TextureStable02/skeleton.json'));
(async()=>{
let {data,info}=await sharp(root+'Stalker.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
console.log(info);
const large=await sharp("Assets/EmergencyShift/Art/Enemies/Stalker/LargeEye01/eye-atlas.png").ensureAlpha().raw().toBuffer();
fs.writeFileSync(cache+"large.raw",large);
const attack=await sharp("Assets/EmergencyShift/Art/Enemies/Stalker/PaleFlesh/attack-sheet.png").ensureAlpha().raw().toBuffer();
fs.writeFileSync(cache+"attack.raw",attack);
const x0=628,y0=624,scale=1.966;
const pts=[],coord=([x,y])=>[x0+scale*x*224,y0-scale*y*224];
let marks='';
for(const [name,leg] of Object.entries(skeleton.rest)){
const chain=[leg.hip,leg.knee,leg.tip].map(coord);
pts.push(...chain.flat());
marks+='<polyline points="'+chain.map(q=>q.join(',')).join(' ')+'" stroke="#29e7fa" stroke-width="4" fill="none"/>';
console.log(name,chain.map(([x,y])=>{
  marks+='<circle cx="'+x+'" cy="'+y+'" r="5" fill="#f7dd53"/>';
  return [Math.round(x),Math.round(y),data[4*(Math.round(y)*info.width+Math.round(x))+3]]
}));
}
fs.writeFileSync(cache+'source.rgba',data);
fs.writeFileSync(cache+'guide.txt',pts.join(','));
const svg='<svg width="1254" height="1254" xmlns="http://www.w3.org/2000/svg">'+marks+'</svg>';
const img=await sharp(root+'Stalker.png').flatten({background:'#171b23'}).composite([{input:Buffer.from(svg)}]).png().toBuffer();
await sharp(img).resize(800).toFile('Docs/Validation/Task011/master-bones.png');
})();
