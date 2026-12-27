import {readFileSync} from 'node:fs';import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';
const source=readFileSync(new URL('../app/mansion.js',import.meta.url),'utf8'),context=()=>vm.createContext({Math,Number,Array,Map,Set,Uint8Array,Int32Array});const c=context();vm.runInContext(source,c);
const run=expr=>vm.runInContext(expr,c);
test('the shared light map falls off with distance, respects interior walls, and responds to lightning',()=>{
 assert.equal(run(`(()=>{
  const light=(x,y,flash=0)=>Mansion.lightAt(x,y,0,3,flash);
  const steps=[7.5,8.5,9.5,10.5,11.5].map(y=>light(23.5,y));
  if(!steps.every((value,i)=>i===0||value<steps[i-1]))return false;
  if(light(20.5,12.5)>=light(23.5,12.5)||!Mansion.shadowAt({x:20.5,y:12.5,floor:0},3))return false;
  const {size,pixels}=Mansion.lighting(0);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++)if(pixels[(j*size+i)*4+1]>90){
   const x=(i+.5)*Mansion.N/size,y=(j+.5)*Mansion.N/size;
   return light(x,y,.85)>light(x,y,0)+.25;
  }
  return false;
 })()`),true);
});
test('manor contains three main floors plus attic, 28 named furnished rooms, 6 player spawns and fuses',()=>{
 assert.equal(run('Mansion.FLOORS'),4);assert.ok(run('Mansion.N')>=45);assert.equal(run('Mansion.roomLists.flat().length'),28);assert.ok(run('Mansion.decor.flat().length')>=210);
 assert.equal(run('Mansion.spawn.length'),6);assert.ok(run('Mansion.spawn.every(p=>p.a===-Math.PI/2&&Mansion.clear(p.x,p.y,p.floor)&&Mansion.clear(p.x,p.y-1,p.floor))'));assert.equal(run('new Set(Mansion.spawn.map(p=>p.x+\',\'+p.y)).size'),6);
 const stats=JSON.parse(run(`JSON.stringify({fuses:[0,1,2].map(f=>Mansion.fuseSpots.filter(p=>p.floor===f).length),byFloor:[0,1,2].map(f=>Mansion.cells.filter(p=>p.floor===f).length),all:Mansion.cells.length,reachable:Mansion.reachable().size})`));
 assert.deepEqual(stats.fuses,[2,2,2]);assert.ok(stats.byFloor.every(n=>n>1250));assert.equal(stats.reachable,stats.all);
 assert.equal(run('Mansion.fuseSpots.every(p=>Mansion.clear(p.x,p.y,p.floor))'),true);assert.equal(run('Mansion.clear(Mansion.exit.x,Mansion.exit.y,Mansion.exit.floor)'),true);
});
test('map, props, stairs, and fuse generation is identical in independent contexts',()=>{
 const other=context();vm.runInContext(source,other);const signature='JSON.stringify([Mansion.maps,Mansion.regions,Mansion.roomLists,Mansion.decor,Mansion.stairs,Mansion.fuseSpots,Mansion.spawn])';assert.equal(vm.runInContext(signature,other),run(signature));
});
test('four physical stair flights are walkable in both directions, reversible and block side entry',()=>{
 assert.equal(run(`(()=>{
  for(const s of Mansion.stairFlights){
   for(const up of [true,false]){
    const dir=s.dir*(up?1:-1),p={x:up?s.x0-dir*.5:s.x1-dir*.5,y:s.y,floor:up?s.low:s.high,vx:dir*2.6,vy:0};
    let cross=false,old=s.low*0+p.floor*Mansion.HEIGHT;
    for(let i=0;i<180;i++){
     const x=p.x;Mansion.slideBody(p,.02);
     const z=p.floor*Mansion.HEIGHT+Mansion.stairElevation(p);
     if(Math.abs(p.x-x)>.054||Math.abs(z-old)>.04)return false;
     if(Mansion.stairFlight(p)){cross=true;if(!Number.isFinite(z))return false}
     old=z;if(cross&&!Mansion.stairFlight(p))break;
    }
    if(!cross||p.floor!==(up?s.high:s.low))return false;
   }
   const p={x:(s.x0+s.x1)/2,y:s.y+1.1,floor:s.high,vx:0,vy:-3};
   for(let i=0;i<50;i++)Mansion.slideBody(p,.02);
   if(Mansion.stairFlight(p)||p.y<s.y+s.width/2+.10)return false;
   const q={x:s.x0-s.dir*.5,y:s.y,floor:s.low,vx:s.dir*2.6,vy:0};
   for(let i=0;i<50;i++)Mansion.slideBody(q,.02);
   if(!Mansion.stairFlight(q)||Mansion.stairElevation(q)<.5)return false;
   q.vx=0;const z=Mansion.stairElevation(q);Mansion.slideBody(q,1);if(Mansion.stairElevation(q)!==z)return false;
   for(let i=0;i<70;i++){q.vx=-s.dir*2.6;Mansion.slideBody(q,.02)}
   if(q.floor!==s.low||Mansion.stairFlight(q))return false;
  }return true
 })()`),true)
});
test('monster pathfinding navigates actual stairs between each floor pair and honors collisions',()=>{
 assert.equal(run(`(()=>{for(let from=0;from<3;from++)for(let to=0;to<3;to++){if(from===to)continue;const goal=Mansion.fuseSpots.find(f=>f.floor===to),p={x:23.5,y:16.5,floor:from,stairCooldown:0};let changed=0;for(let i=0;i<550;i++){if(Mansion.dist(p,goal)<.7)break;const n=Mansion.pathNext(p,goal);if(!n)return false;if(n.floor!==p.floor){const s=Mansion.nearestStair(p);if(!s||Math.hypot(p.x-s.x,p.y-s.y)>.48)return false;const f=p.floor;for(let step=0;step<220&&p.floor===f;step++){p.vx=Math.sign(s.targetX-p.x)*2.2;p.vy=0;Mansion.slideBody(p,.02)}if(p.floor!==n.floor)return false;changed++}else{p.x=n.x;p.y=n.y;if(!Mansion.clear(p.x,p.y,p.floor))return false}}if(Mansion.dist(p,goal)>=.7||changed<Math.abs(from-to))return false}return true})()`),true);
});
test('proximity is isolated by floor; storm flashes and wall traces stay bounded',()=>{
 assert.equal(run('Mansion.dist({x:3,y:4,floor:0},{x:3,y:4,floor:1})'),Infinity);assert.equal(run('Mansion.dist({x:3,y:4,floor:2},{x:6,y:8,floor:2})'),5);
 assert.equal(run(`[0,1,2].every(f=>Array.from({length:40},(_,i)=>Mansion.ray(23.5,25.5,2*Math.PI*i/40,f)).every(r=>Number.isFinite(r.d)&&r.d>0&&r.d<65&&!Mansion.open(r.ix+.5,r.iy+.5,f)))`),true);
 assert.equal(run('Mansion.lightning(3)'),0);assert.ok(run('Array.from({length:1000},(_,i)=>Mansion.lightning(i/30)).every(x=>x>=0&&x<=1)'));assert.ok(run('Mansion.HEIGHT')>=3.5)
});

 test('outdoor arrival, every door/window/container reachable, and synchronized door blocking',()=>{
 assert.equal(run(`(()=>{const m=Mansion,s={};if(!m.spawn.every(p=>m.isExterior(p)&&m.clear(p.x,p.y,p.floor,s))||!m.isExterior(m.escapePoint))return false;
 const door=m.interactives.find(o=>o.label==='Mansion entrance'),p={x:door.x,y:door.y+1.25,floor:0,a:-Math.PI/2};if(m.open(door.x,door.y,0,s)||m.ray(p.x,p.y,p.a,0,s).doorId!==door.id)return false;
 const hit=m.useInteraction(p,p.a,s,[p]);if(!hit?.open||!m.open(door.x,door.y,0,s))return false;
 const occupant={x:door.x,y:door.y,floor:0};if(!m.useInteraction(p,p.a,s,[p,occupant])?.occupied)return false;
 if(m.useInteraction(p,p.a,s,[p])?.open!==false)return false;
 const counts={};for(const o of m.interactives){counts[o.kind]=(counts[o.kind]||0)+1;let sample=null;
 for(const radius of [.8,1,1.2,1.4,1.6,1.9,2.1,2.3,2.7,3,3.2]){if(sample)break;for(let i=0;i<24;i++){const angle=i*Math.PI/12,q={x:o.x+radius*Math.cos(angle),y:o.y+radius*Math.sin(angle),floor:o.floor,a:angle+Math.PI,pitch:o.kind==='window'?.35:o.drawerIndex!==undefined?Math.atan2(o.targetZ-m.EYE,Math.hypot(radius*Math.cos(angle),radius*Math.sin(angle)-(o.prop.rotation===Math.PI?1:-1)*.275)):o.kind==='container'?Math.atan2((o.targetZ??Math.min(1.15,(o.prop?.h||1.2)*.56))-m.EYE,radius):0};if(o.drawerIndex!==undefined){const fy=o.y+m.drawerFront(o.prop)*.275;q.a=Math.atan2(fy-q.y,o.x-q.x);q.pitch=Math.atan2(o.targetZ-m.EYE,Math.hypot(o.x-q.x,fy-q.y));}if(m.clear(q.x,q.y,q.floor,{})&&m.targetInteraction(q,q.a,{})?.id===o.id){sample=q;break}}}
 if(!sample)return false;const states={},r=m.useInteraction(sample,sample.a,states,[sample]);if(o.locked){if(!r?.locked||m.isOpen(o,states))return false;}else if(!r?.open||!m.isOpen(o,states))return false;
 }return counts.door>=60&&counts.window>=90&&counts.container>=30})()`),true);
 });

test('dark corners have distinct shelter and lightning reveals window-lit space',()=>{
 assert.equal(run(`(()=>{const m=Mansion,shadow={x:20.5,y:12.5,floor:0},lit={x:23.5,y:7.5,floor:0};const a=m.lightAt(shadow.x,shadow.y,0,3,0),b=m.lightAt(lit.x,lit.y,0,3,0);return a<.045&&b>a*8&&m.shadowAt(shadow,3)&&!m.shadowAt(lit,3)&&m.lightAt(23.5,69.6,0,3,0)<.19})()`),true);
});

test('footsteps follow the exact visible crimson runner and distinguish tile, bare wood and stairs',()=>{
 assert.equal(run(`(()=>{const m=Mansion;for(let f=0;f<3;f++){
  if(m.footstepSurface({x:23.5,y:7.5,floor:f})!=='carpet'||m.footstepSurface({x:22.2,y:7.5,floor:f})!=='wood'||m.footstepSurface({x:24.7,y:7.5,floor:f})!=='wood')return false;
  const tile=m.cells.find(p=>p.floor===f&&m.themeAt(p.x,p.y,f).pattern==='tile');if(tile&&m.footstepSurface(tile)!=='stone')return false;
 }return m.footstepSurface({x:14,y:11.5,floor:0,stairId:0})==='wood'})()`),true)
});

test('room windows occupy at most two adjacent cells and avoid all interior corners',()=>{
 assert.equal(run(`(()=>{const m=Mansion;for(let f=0;f<3;f++){
  const groups=new Map();for(const o of m.interactives.filter(o=>o.kind==='window'&&o.floor===f)){
   const room=m.roomLists[f].find(r=>o.wallX>=r.x1&&o.wallX<=r.x2&&o.wallY>=r.y1&&o.wallY<=r.y2);
   if(room&&(o.dx?(o.wallY===room.y1||o.wallY===room.y2):(o.wallX===room.x1||o.wallX===room.x2)))return false;
   const key=o.dx?'x'+Math.floor(o.x):'y'+Math.floor(o.y),a=groups.get(key)||[];a.push(o.dx?Math.floor(o.y):Math.floor(o.x));groups.set(key,a);
  }
  for(const a of groups.values()){a.sort((a,b)=>a-b);let n=1;for(let i=1;i<a.length;i++){n=a[i]-a[i-1]===1?n+1:1;if(n>2)return false}}
 }return true})()`),true)
});

test('paired windows never touch frames, and pair groups have a wider wall gap',()=>assert.equal(run(`(()=>{const m=Mansion;for(let f=0;f<3;f++){const groups=new Map();for(const o of m.interactives.filter(o=>o.kind==='window'&&o.floor===f)){const r=m.roomLists[f].find(r=>o.wallX>=r.x1&&o.wallX<=r.x2&&o.wallY>=r.y1&&o.wallY<=r.y2);if(!r)continue;const key=[r.row,r.wing,o.dx,o.dy].join(':'),a=groups.get(key)||[];a.push(o.dx?o.wallY:o.wallX);groups.set(key,a)}for(const a of groups.values()){a.sort((x,y)=>x-y);for(let i=1;i<a.length;i++){if(a[i]-a[i-1]<2||i>1&&a[i]-a[i-1]===2&&a[i-1]-a[i-2]===2)return false}}}return true})()`),true))

test('all drawer counts appear, and every drawer selects, opens, stays open, and closes independently',()=>assert.equal(run(`(()=>{const m=Mansion,tables=m.decor.flat().filter(p=>p.type==='nightstand'),counts=new Set(tables.map(p=>p.drawerCount));if(counts.size!==2||![2,3].every(n=>counts.has(n)))return false;for(const table of tables){const states={},front=table.rotation===Math.PI?1:-1;const p={x:table.x,y:table.y+front*1.25,floor:table.floor,a:front>0?-Math.PI/2:Math.PI/2};if(!m.clear(p.x,p.y,p.floor))continue;for(const id of table.drawerIds){const o=m.interactiveById.get(id);p.pitch=Math.atan2(o.targetZ-m.EYE,1.25-.275);if(m.targetInteraction(p,p.a,states)?.id!==id)return false;if(m.useInteraction(p,p.a,states)?.id!==id||!m.isOpen(id,states))return false;}if(!table.drawerIds.every(id=>m.isOpen(id,states)))return false;for(const id of table.drawerIds){const o=m.interactiveById.get(id);p.pitch=Math.atan2(o.targetZ-m.EYE,1.25-.615);if(m.useInteraction(p,p.a,states)?.id!==id||m.isOpen(id,states))return false;}if(Object.keys(states).length)return false;}return true})()`),true))

test('wardrobes are hiding-only and have a reversible door and camera path',()=>assert.equal(run(`(()=>{const m=Mansion,spots=m.cover.flat().filter(c=>c.kind==='wardrobe');if(spots.length<10||m.interactives.some(o=>o.prop?.type==='wardrobe'))return false;for(const c of spots){if(!m.clear(c.x,c.y,c.floor)||c.inside.x===c.model.x)return false;const h={id:c.id,kind:'wardrobe',entry:{x:c.x,y:c.y,floor:c.floor},inside:c.inside,startedAt:2},start=m.wardrobePose(h,2),open=m.wardrobePose(h,2.32),inside=m.wardrobePose(h,3);if(start.door!==0||!start.transition||open.door<.9||inside.transition||inside.door>.21||Math.hypot(inside.x-c.inside.x,inside.y-c.inside.y)>1e-6)return false;h.exitAt=4;const leaving=m.wardrobePose(h,4.32),done=m.wardrobePose(h,5);if(leaving.door<.9||!done.finished||!done.exiting||done.door!==0||Math.hypot(done.x-c.x,done.y-c.y)>1e-6)return false;}return true})()`),true));

test('holding forward expands the door and leans outside, release retracts without leaving the wardrobe',()=>assert.equal(run(`(()=>{const m=Mansion,c=m.cover[1].find(c=>c.kind==='wardrobe'),h={kind:'wardrobe',entry:{x:c.x,y:c.y},inside:c.inside,startedAt:0},p={hidden:h};const rest=m.wardrobePose(h,2);if(rest.door<.19||m.wardrobeExposed(p))return false;for(let n=0;n<15;n++)m.updateWardrobePeek(h,2,true,.02);const peek=m.wardrobePose(h,2);if(!m.wardrobeExposed(p)||peek.door<.45||peek.door>.55||peek.doors[0]!==0||Math.abs(peek.doors[1]-peek.door)>.0001||Math.abs(peek.x-c.model.x)>.025||Math.hypot(peek.x-c.inside.peek.x,peek.y-c.inside.peek.y)>.001)return false;for(let n=0;n<12;n++)m.updateWardrobePeek(h,2,false,.02);const back=m.wardrobePose(h,2);return !m.wardrobeExposed(p)&&back.door===rest.door&&back.x===rest.x&&back.y===rest.y})()`),true));

test('full wardrobe peek camera stays between actual door edges and is limited to 120 degrees',()=>assert.equal(run(`(()=>{const m=Mansion,c=m.cover[1].find(c=>c.kind==='wardrobe'),h={kind:'wardrobe',entry:{x:c.x,y:c.y},inside:c.inside,yaw:c.inside.yaw,startedAt:0,peek:1},pose=m.wardrobePose(h,2),left=m.wardrobeLookYaw(h,pose,h.yaw-2),right=m.wardrobeLookYaw(h,pose,h.yaw+2),middle=m.wardrobeLookYaw(h,pose,h.yaw);return Math.abs(right-left-2*Math.PI/3)<1e-9&&Math.abs(right-middle-Math.PI/3)<1e-9&&Math.abs(pose.cameraX-c.inside.peek.view.x)<1e-9&&Math.abs(pose.cameraY-c.inside.peek.view.y)<1e-9&&Math.abs(pose.cameraY-c.model.y)<.23&&Math.abs(pose.y-c.model.y)>.40})()`),true));


test('two or four desk drawers target individually, with all other drawers unchanged',()=>assert.equal(run(`(()=>{const m=Mansion,tables=m.decor.flat().filter(p=>p.type==='desk');const counts=new Set(tables.map(t=>t.drawerCount));if(counts.size!==2||![2,4].every(n=>counts.has(n)))return false;for(const table of tables){const states={},front=table.rotation===Math.PI?1:-1;for(const id of table.drawerIds){const o=m.interactiveById.get(id),p={x:o.x,y:o.y+front*1.25,floor:o.floor};if(!m.clear(p.x,p.y,p.floor))continue;const angle=front>0?-Math.PI/2:Math.PI/2;p.pitch=Math.atan2(o.targetZ-m.EYE,1.25-.275);if(m.targetInteraction(p,angle,states)?.id!==id)return false;const prev={...states};if(m.useInteraction(p,angle,states)?.id!==id||!m.isOpen(id,states))return false;for(const other of table.drawerIds)if(other!==id&&!!states[other]!==!!prev[other])return false;p.pitch=Math.atan2(o.targetZ-m.EYE,1.25-.615);if(m.targetInteraction(p,angle,states)?.id!==id||m.useInteraction(p,angle,states)?.open!==false)return false;}if(Object.keys(states).length)return false;}return true})()`),true));


test('four drawer desks have two columns and two rows with distinct handle targets',()=>assert.equal(run(`(()=>{const m=Mansion,desks=m.decor.flat().filter(p=>p.type==='desk'&&p.drawerCount===4);return desks.length>0&&desks.every(p=>{const d=p.drawerIds.map(id=>m.interactiveById.get(id));return new Set(d.map(o=>o.x)).size===2&&new Set(d.map(o=>o.targetZ)).size===2&&d[0].x===d[2].x&&d[1].x===d[3].x&&d[0].targetZ>d[2].targetZ})})()`),true));


test('locked storage can be opened with a key and remains unlocked after closing',()=>assert.equal(run(`(()=>{const m=Mansion,o=m.interactives.find(o=>o.kind==='container'&&o.locked&&!o.codeLock),side=o.prop.rotation===Math.PI?1:-1,p={x:o.x,y:o.y+side*.95,floor:o.floor},a=side>0?-Math.PI/2:Math.PI/2,states={};if(!m.isLocked(o,states)||m.useInteraction(p,a,states)?.locked!==true)return false;const unlocked=m.useInteraction(p,a,states,[],m.keyRequirement(o,states));if(!unlocked?.unlocked||!unlocked.open||m.isLocked(o,states))return false;return m.useInteraction(p,a,states)?.open===false&&m.useInteraction(p,a,states)?.open===true})()`),true));


test('inactive chest slots have no collision or selectable target across round snapshot copies',()=>assert.equal(run(`(()=>{const m=Mansion,chests=m.interactives.filter(o=>o.prop?.type==='trunk');for(const o of chests){const states=JSON.parse(JSON.stringify({['absent:'+o.id]:true})),side=o.prop.rotation===Math.PI?1:-1,p={x:o.x,y:o.y+side*1.05,floor:o.floor,a:side>0?-Math.PI/2:Math.PI/2,pitch:-.7};if(m.isPresent(o,states)||!m.clear(o.x,o.y,o.floor,states)||m.clear(o.x,o.y,o.floor,{})||m.targetInteraction(p,p.a,states)?.id===o.id)return false;}return true})()`),true));

test('a wall receives the same light at the center and edge of the fallback camera',()=>{
 const sample=(depth,offset)=>run(`(()=>{
  const colors=[],brush={fillRect(){colors.push(this.fillStyle)}};
  const ray=Mansion.ray(23.5,38,Math.PI,0,{});
  Mansion.wall(brush,0,2,0,100,ray,${depth},${offset},3,0);
  return colors.join('|');
 })()`);
 const center=sample(1,0);
 assert.ok(center.length>0);
 assert.equal(center,sample(1,.95));
 assert.equal(center,sample(6,0));
});
