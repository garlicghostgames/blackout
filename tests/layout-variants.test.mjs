import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const src=['mansion','haunting'].map(n=>readFileSync(new URL('../app/'+n+'.js',import.meta.url),'utf8')).join('\n');
const c=vm.createContext({});vm.runInContext(src,c);
const run=s=>vm.runInContext(s,c);
test('twelve deterministic mansion variations keep room adjacency, physical stairs, item access and locked attic',()=>{
 const result=run(`(()=>{const signatures=new Set;for(let seed=1;seed<=12;seed++){useMansionLayout(seed);const m=Mansion;const signature=JSON.stringify([m.maps,m.regions,m.roomLists,m.stairFlights]);signatures.add(signature);if(signature!==JSON.stringify([createMansion(seed).maps,createMansion(seed).regions,createMansion(seed).roomLists,createMansion(seed).stairFlights]))return false;if(m.cells.length!==m.reachable().size||m.fuseSpots.some(p=>!m.clear(p.x,p.y,p.floor))||m.stairs.some(s=>s.length>2)||m.stairFlights.some(s=>Math.min(s.x0,s.x1)>10&&Math.max(s.x0,s.x1)<36))return false;
 for(let f=0;f<3;f++){if(m.roomLists[f].filter(r=>r.type==='bath').length!==1||m.interactives.filter(o=>o.floor===f&&o.label.includes('connecting door')).length!==2)return false;}
 for(let n=0;n<40;n++){const r=Haunting.round(),keys=r.items.filter(i=>i.key&&!i.sealFor&&i.keyTier!=='attic'),locks=m.interactives.filter(o=>o.kind==='container'&&m.isLocked(o,r.interactions)&&!o.codeLock&&!r.interactions['seal:'+o.id]&&m.isPresent(o,r.interactions));if(keys.length!==locks.length||r.items.some(i=>!m.clear(i.x,i.y,i.floor,r.interactions))||r.items.filter(i=>i.keyTier==='attic').length!==1||r.ghosts.some(g=>!r.items.some(i=>i.sealTool&&i.id===g.id)))return false;}
 }return signatures.size===12})()`);
 assert.equal(result,true);
});

test('doors have two solid jambs and clear passages on both faces in every layout',()=>{
 for(let seed=0;seed<=12;seed++){
  const m=run('createMansion('+seed+')');
  for(const d of m.interactives.filter(o=>o.kind==='door')){
   const along=d.axis==='x'?1:0;
   for(const side of [-1,1]){
    const off=side*(d.span+1)/2;
    assert.ok(!m.open(d.x+along*off,d.y+(1-along)*off,d.floor),d.id);
    for(const [x,y] of d.cells)assert.ok(m.open(x+.5+(1-along)*side,y+.5+along*side,d.floor),d.id);
   }
  }
  assert.ok(m.clear(m.escapePoint.x,m.escapePoint.y,0));
  assert.ok(!m.open(m.escapePoint.x,m.escapePoint.y+.25,0));
 }
});

test('furnished interiors have clear routes, full dining sets, kitchens and sleeping areas',()=>{
 for(let seed=0;seed<=12;seed++){
  const m=run('createMansion('+seed+')');
  const types=m.roomLists[0].map(r=>r.type);
  assert.ok(types.includes('dining')&&types.includes('kitchen'));
  assert.equal(m.reachable().size,m.cells.length);
  for(const r of m.roomLists.flat()){
   const furnishings=m.decor[r.floor].filter(o=>o.r&&o.x>=r.x1&&o.x<r.x2+1&&o.y>=r.y1&&o.y<r.y2+1);
   assert.ok(furnishings.some(o=>o.y>r.y1+1.55&&o.y<r.y2-.55),r.name);
   const has=t=>furnishings.some(o=>o.type===t);
   if(r.type==='kitchen')assert.ok(has('range')&&has('cupboard'));
   if(r.type==='sitting')assert.ok(has('settee')&&has('coffeeTable'));
   if(r.type==='bath')assert.ok(has('tub')&&has('toilet')&&has('bathSink'));
   if(['bedroom','servants','nursery','master'].includes(r.type))assert.ok(has('bed'));
   if(r.type==='dining'){
    const table=furnishings.find(o=>o.type==='banquet');
    assert.ok(table);
    assert.equal(furnishings.filter(o=>o.type==='chair'&&m.dist(o,table)<1.6).length,6);
   }
  }
 }
});

test('each bathroom is smaller than every regular room and keeps its fixtures accessible',()=>{
 for(let seed=0;seed<=12;seed++){
  const m=run('createMansion('+seed+')');
  const area=r=>(r.x2-r.x1+1)*(r.y2-r.y1+1);
  const smallest=Math.min(...m.roomLists.flat().filter(r=>r.type!=='bath').map(area));
  for(let f=0;f<3;f++){
   const bath=m.roomLists[f].find(r=>r.type==='bath');
   assert.ok(area(bath)<=30&&area(bath)<smallest);
   const mirror=m.interactives.find(o=>o.floor===f&&o.prop?.type==='bathSink');
   assert.ok(m.clear(mirror.x,mirror.y-.82,f,{}));
   for(const kind of ['curtain','bath']){
    const spot=m.cover[f].find(o=>o.kind===kind&&m.regionAt(o.x,o.y,f)==='bath');
    assert.ok(spot&&m.clear(spot.x,spot.y,f,{}));
   }
  }
 }
});

test('every desk faces open room space with a usable approach for both drawer columns',()=>{
 for(let seed=0;seed<=12;seed++){
  const m=run('createMansion('+seed+')');
  for(const desk of m.decor.flat().filter(d=>d.type==='desk')){
   const side=m.drawerFront(desk);
   assert.ok(!m.open(desk.x,desk.y-side*.64,desk.floor),desk.interactiveId);
   for(const dx of [-.35,.35])assert.ok(m.clear(desk.x+dx,desk.y+side*.83,desk.floor,{}),desk.interactiveId);
  }
 }
});
test('all randomized collectibles including salt and every artifact have an actual container',()=>{
 assert.equal(run(`(()=>{for(let seed=0;seed<=12;seed++){useMansionLayout(seed);for(let n=0;n<80;n++){const r=Haunting.round();for(const i of r.items){const c=Mansion.interactiveById.get(i.containerId);if(!c||c.kind!=='container'||i.revealed||!Mansion.isPresent(c,r.interactions)||c.floor!==i.floor)return false;}if(r.items.filter(i=>i.id==='salt').length!==1)return false;}}return true})()`),true)
});
