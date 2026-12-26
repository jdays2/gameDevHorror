const sharp=require('sharp'),fs=require('fs');
const file="Assets/EmergencyShift/Art/Enemies/Stalker/PaleFlesh/walk-sheet.png";
const rows=[
[217,284,115,166,330,178,84,275,353,294,114,418,317,407,182,90,270,99,37,352,381,373,169,483,270,477],
[583,283,465,160,692,160,454,260,725,274,467,408,693,420,523,85,618,104,421,344,759,347,512,479,646,490],
[954,283,826,146,1085,158,845,275,1089,290,841,419,1067,399,886,85,1013,102,785,344,1129,364,893,484,1012,470],
[1324,284,1218,181,1443,172,1208,296,1457,260,1224,407,1444,422,1281,103,1380,107,1170,374,1500,335,1279,470,1387,489],
[217,759,89,652,330,637,72,739,365,742,112,883,322,884,145,585,272,579,37,819,396,819,163,956,271,953],
[581,759,455,652,704,649,456,773,706,733,468,869,684,888,525,590,645,578,420,850,756,802,512,945,630,955],
[953,759,831,631,1083,644,821,728,1087,765,845,871,1077,887,889,571,1034,575,783,804,1126,843,896,936,1026,959],
[1324,759,1208,645,1449,626,1204,769,1463,741,1226,896,1423,869,1273,580,1399,565,1168,842,1506,810,1281,957,1371,938]];
const roots=[[-41,-44],[41,-44],[-52,-5],[52,-5],[-46,53],[46,53]];
const path='Library/Task011/Tempo/';
fs.mkdirSync(path,{recursive:true});
fs.writeFileSync(path+'points.csv',rows.map(r=>r.join(',')).join('\n')+'\n');
(async()=>{
fs.writeFileSync(path+'walk.rgba',await sharp(file).raw().toBuffer());
for(let mode of ['bones','volume','groups']){
let lines='';
for(let [x,y,...points] of rows){
for(let [i,[dx,dy]] of roots.entries()){
 let p=points.slice(2*i,2*i+2),q=points.slice(12+2*i,14+2*i);
 let w=mode==='volume'?24:mode==='bones'?3:7;
 lines+='<path stroke-linecap="round" opacity=".66" fill="none" stroke-width="'+w+'" stroke="'+(mode==='groups'?'#f8c745':'#63fff6')+'" d="M'+(x+dx)+','+(y+dy)+' L'+p.join(',')+'"/><path stroke-linecap="round" opacity=".85" stroke-width="'+(mode==='volume'?16:3)+'" stroke="#bdff27" d="M'+p.join(',')+' L'+q.join(',')+'"/>';
 if(mode==='groups')lines+='<text x="'+(x+dx-6)+'" y="'+(y+dy)+'" font-size="18" stroke="#111" fill="white">'+(i+1)+'</text>';
 lines+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(mode==='volume'?14:5)+'" fill="#ff9050" opacity=".85"/>';
}}
await sharp(file).flatten({background:'#34333a'}).composite([{input:Buffer.from('<svg width="1536" height="1024">'+lines+'</svg>')}]).png().toFile(path+mode+'.png');await sharp(path+mode+'.png').resize(680).toFile(path+mode+'-sm.png')
}})();
