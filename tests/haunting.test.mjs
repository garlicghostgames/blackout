import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';

const source=['mansion.js','haunting.js','game-audio.js'].map(file=>
 readFileSync(new URL(`../app/${file}`,import.meta.url),'utf8')).join('\n');
const run=code=>vm.runInNewContext(source+'\n'+code,{});

test('each creature has a reachable matching tool and a separate capture state',()=>{
 assert.equal(run(`(()=>{
  const items=Haunting.items(),ghosts=Haunting.ghosts(),seen=Mansion.reachable();
  const fits=o=>Mansion.clear(o.x,o.y,o.floor)&&seen.has(Mansion.id(Math.floor(o.x),Math.floor(o.y),o.floor));
  return items.length===36&&ghosts.length===5&&items.every(fits)&&ghosts.every(fits)&&
    ghosts.every(g=>items.some(i=>i.id===g.id)&&!g.captured);
 })()`),true);
});

test('the Watcher stays put until a living survivor looks at it',()=>{
 assert.equal(run(`(()=>{
  const g=Haunting.ghosts().find(g=>g.id==='watcher'),p={x:g.x,y:g.y+3,floor:g.floor,a:Math.PI/2,pitch:0};
  const game={ghosts:[g],players:{p},time:25,eventId:0,events:[]},lure={has:()=>false,play(){}};
  const original=g.y;
  Haunting.advance(game,.08,lure);
  if(g.y!==original||g.mode!=='stone')return false;
  p.a=-Math.PI/2;Haunting.advance(game,.08,lure);
  return g.y>original&&g.mode==='hunt';
 })()`),true);
});

test('the Mimic copies a teammate with a clip and only ambushes an isolated survivor',()=>{
 assert.equal(run(`(()=>{
  const g=Haunting.ghosts().find(g=>g.id==='mimic');
  Object.assign(g,{x:23.5,y:25,floor:0,mode:'furniture'});
  const p={x:23.5,y:28,floor:0,a:-Math.PI/2},other={x:23.5,y:30,floor:0,a:-Math.PI/2};
  const game={ghosts:[g],players:{p,other},time:32,eventId:0,events:[]};let bait='';
  const lure={has:id=>id==='other',play:(_,id)=>{bait=id}};
  Haunting.advance(game,.05,lure);
  if(g.mode!=='furniture'||bait)return false;
  other.floor=1;Haunting.advance(game,.05,lure);
  if(g.mode!=='lure'||bait!=='other'||g.copy!=='other')return false;
  game.time+=3.25;Haunting.advance(game,.05,lure);
  return g.mode==='hunt';
 })()`),true);
});

test('different capture tools never change another creature and a spent ward is tracked',()=>{
 assert.equal(run(`(()=>{
  const g=Haunting.ghosts().find(g=>g.id==='crawler'),items=Haunting.items(),p={id:'host'};
  const game={ghosts:[g],items,time:40,eventId:0,events:[]};
  const coil=items.find(i=>i.id==='crawler'),salt=items.find(i=>i.id==='salt');
  Haunting.use(game,p,'host',{kind:'supply',target:coil});
  Haunting.use(game,p,'host',{kind:'supply',target:salt});
  Haunting.use(game,p,'host',{kind:'salt',target:g});
  if(!salt.spent||!g.until||g.captured||coil.owner!=='host')return false;
  Haunting.use(game,p,'host',{kind:'stun',target:g});
  if(g.mode!=='bound'||g.boundUntil!==45.5||g.height!==0)return false;
  Haunting.use(game,p,'host',{kind:'capture',target:g});
  return g.captured&&game.events.map(e=>e.key).join(',')==='pickup,jar,salt,bind,capture';
 })()`),true);
});

test('swept body slides along walls and stops at the rendered bookshelf footprint',()=>{
 assert.equal(run(`(()=>{
  const wall={x:2.28,y:6.1,floor:0,vx:-2,vy:.68};
  for(let i=0;i<10;i++)Mansion.slideBody(wall,.04);
  if(wall.x<2.159||wall.y<6.3||wall.vx<-.001)return false;
  const o=Mansion.decor[0].find(o=>o.type==='bookshelf');
  const body={x:o.x,y:o.y+.76,floor:0,vx:0,vy:-3};
  Mansion.slideBody(body,.5);
  return body.y>o.y+.409&&body.vy===0;
 })()`),true);
});

test('Mimic recording transport accepts only the bounded recording formats',()=>{
 assert.equal(run(`MimicRecorder.valid({mime:'audio/webm;codecs=opus',data:'A'.repeat(900)})`),true);
 for(const clip of [
  `{mime:'audio/wav',data:'A'.repeat(900)}`,
  `{mime:'audio/mp4',data:'A'.repeat(26000)}`,
  `{mime:'audio/mp4',data:'A'.repeat(899)+'<'}`,
 ])assert.equal(run(`MimicRecorder.valid(${clip})`),false);
});

test('random rounds contain one main creature, one or two different lesser threats, and matching tools',()=>{
 assert.equal(run(`(()=>{
  let seed=2749;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
  const mains=new Set(),minors=new Set(),sizes=new Set();
  for(let i=0;i<250;i++){
   const {items,ghosts}=Haunting.round(random),main=ghosts.filter(g=>!g.minor),lesser=ghosts.filter(g=>g.minor);
   if(main.length!==1||lesser.length<1||lesser.length>2||new Set(ghosts.map(g=>g.id)).size!==ghosts.length)return false;
   if(items.filter(i=>!i.key&&!i.valuable&&!i.clue).length!==ghosts.length*7+1||!ghosts.every(g=>items.some(i=>i.id===g.id)))return false;
   mains.add(main[0].id);lesser.forEach(g=>minors.add(g.id));sizes.add(lesser.length);
  }
  return mains.size===5&&minors.size===3&&sizes.size===2&&Haunting.definitions.every(d=>4.35-d.speed>=.40&&4.35-d.speed<=.60)&&
   Haunting.minor.every(d=>d.speed<2.55);
 })()`),true);
});

test('creatures investigate loud chat, search a forgotten position for five to ten seconds, and roam again',()=>{
 assert.equal(run(`(()=>{
  const d=Haunting.minor.find(d=>d.id==='rattle'),g=Haunting.ghosts([d],()=>.29)[0];
  Object.assign(g,{x:23.5,y:28,floor:0,a:Math.PI/2});
  const p={x:23.5,y:24,floor:0,a:0,noise:.95};
  const game={ghosts:[g],players:{p},time:30,tick:15,eventId:0,events:[]},lure={has:()=>false,play(){}};
  Haunting.advance(game,.06,lure);
  if(g.mode!=='investigate'||g.memory?.y!==24||g.y>=28)return false;
  p.noise=0;p.hidden={kind:'wardrobe',entry:{x:23.5,y:24,floor:0}};p.y=23.5;game.time+=.125;
  Haunting.advance(game,.06,lure);
  const expires=g.searchUntil;
  if(g.mode!=='search'||g.memory.y!==24||expires-game.time<5||expires-game.time>10)return false;
  game.time=expires-.02;Haunting.advance(game,.015,lure);if(g.mode!=='search')return false;
  game.time=expires+.02;Haunting.advance(game,.015,lure);
  return g.mode==='roam'&&!g.memory;
 })()`),true);
});

test('darkness conceals standing players automatically and physical cover still blocks night vision',()=>{
 assert.equal(run(`(()=>{
  const kinds=new Set(Mansion.cover.flat().map(s=>s.kind));
  if(kinds.size!==5||!Mansion.cover.every(list=>list.every(s=>Mansion.clear(s.x,s.y,s.floor)&&Mansion.open(s.inside.x,s.inside.y,s.floor))))return false;
  const c=Haunting.ghosts().find(g=>g.id==='crawler'),h=Haunting.ghosts().find(g=>g.id==='hollow');
  for(const g of [c,h])Object.assign(g,{x:20.5,y:11.8,floor:0,a:Math.PI/2,height:0});
  const p={x:20.5,y:12.5,floor:0,noise:1};
  if(!Mansion.shadowAt(p,3)||Haunting.notices(h,p,3)||!Haunting.notices(c,p,3)||Haunting.heard(h,p)<=0)return false;
  Object.assign(h,{x:23.5,y:11.8});
  if(!Haunting.notices(h,{...p,x:23.5},3))return false;
  p.hidden={kind:'curtain',z:1.38};
  return !Haunting.notices(c,p,3);
 })()`),true);
});

test('main creature hits are lethal twice and lesser threats only stagger',()=>{
 assert.equal(run(`(()=>{
  const ghost=Haunting.ghosts().find(g=>g.id==='hollow');
  const lesser=Haunting.ghosts([Haunting.minor.find(d=>d.id==='rattle')])[0];
  const p={x:23.5,y:28,floor:0,a:0,noise:1},items=Haunting.items(),lure={has:()=>false,play(){}};
  const game={ghosts:[ghost],players:{p},items,time:32,tick:15,eventId:0,events:[]};
  const place=g=>Object.assign(g,{x:23.5,y:27.66,floor:0,a:Math.PI/2,until:0,mode:'hunt'});
  place(ghost);Haunting.advance(game,.03,lure);
  if(p.dead||p.wounds!==1||p.down!==4)return false;
  p.down=0;game.ghosts=[lesser];place(lesser);Haunting.advance(game,.03,lure);
  if(p.dead||p.wounds!==1||!p.stagger||p.down!==2.1)return false;
  p.down=0;game.ghosts=[ghost];place(ghost);items[0].owner='p';Haunting.advance(game,.03,lure);
  return p.dead&&p.wounds===2&&!items[0].owner;
 })()`),true);
});

test('the exit stops pursuing creatures and leaves survivors free to reach it',()=>{
 assert.equal(run(`(()=>{
  const {exit}=Mansion,lure={has:()=>false,play(){}};
  let gaveChase=false;
  for(const d of [...Haunting.definitions,...Haunting.minor]){
   const [g]=Haunting.ghosts([d],()=>.2),start=exit.y-.85;
   Object.assign(g,{x:exit.x,y:start,floor:exit.floor,a:Math.PI/2});
   const p={x:exit.x,y:exit.y-.01,floor:exit.floor,a:-Math.PI/2,pitch:-.5,noise:1,pace:2.3,grace:100};
   const game={ghosts:[g],players:{p},time:45,tick:140,eventId:0,events:[]};
   for(let i=0;i<30;i++){
    Haunting.advance(game,.05,lure);game.time+=.05;
    if(!Mansion.creatureInside(g.x,g.y,g.floor))return false;
   }
   gaveChase ||= g.y>start+.25;
   p.y=exit.y+.25;p.grace=0;
   if(Haunting.notices(g,p)||Haunting.heard(g,p)!==0)return false;
   Haunting.advance(game,.1,lure);
   if(!Mansion.creatureInside(g.x,g.y,g.floor)||p.down||p.dead)return false;
  }
  const survivor={...exit,y:exit.y-.25,vx:0,vy:2.65};
  Mansion.slideBody(survivor,.22);
  return gaveChase&&survivor.y>exit.y;
 })()`),true);
});

test('Hollow phasing crosses interior walls and stops before exterior walls and the exit',()=>{
 assert.equal(run(`(()=>{
  const hollow=Haunting.definitions[0],lure={has:()=>false,play(){}};
  const phase=(x,y,toX,toY,dt)=>{
   const [g]=Haunting.ghosts([hollow],()=>.2);
   const from={x,y,floor:0};
   Object.assign(g,from,{mode:'hidden',phaseFrom:from,phaseAim:{x:toX,y:toY,floor:0},phaseUntil:100});
   const game={ghosts:[g],players:{},time:45,tick:140,eventId:0,events:[]};
   Haunting.advance(game,dt,lure);
   return g;
  };
  const through=phase(18.4,4.6,21.5,4.6,1.35);
  const wall=phase(6.5,3.7,6.5,1.5,.9);
  const door=phase(23.5,Mansion.exit.y-.7,23.5,Mansion.exit.y+.8,.7);
  return !Mansion.open(19.5,4.6,0)&&through.x>21.2&&
   wall.mode!=='hidden'&&door.mode!=='hidden'&&
   [through,wall,door].every(g=>Mansion.creatureInside(g.x,g.y,g.floor))&&door.y<Mansion.exit.y;
 })()`),true);
});

test('visibility icons distinguish shadow, exposure, creature sight, and night vision',()=>{
 assert.equal(run(`(()=>{const h=Haunting.ghosts().find(g=>g.id==='hollow'),c=Haunting.ghosts().find(g=>g.id==='crawler'),p={x:20.5,y:12.5,floor:0},game={time:32,ghosts:[]};const check=v=>Haunting.visibility(p,game)===v;
 if(!check('hidden'))return false;
 p.x=23.5;if(!check('exposed'))return false;
 Object.assign(h,{x:23.5,y:11.8,floor:0,a:Math.PI/2,height:0,mode:'hunt',captured:false});game.ghosts=[h];if(!check('seen'))return false;
 h.a=-Math.PI/2;if(!check('exposed'))return false;
 p.x=20.5;Object.assign(c,{x:20.5,y:11.8,floor:0,a:Math.PI/2,height:0,mode:'hunt',captured:false});game.ghosts=[c];if(!check('seen'))return false;
 p.hidden={kind:'curtain'};if(!check('hidden'))return false;p.hidden=null;c.captured=true;if(!check('hidden'))return false;p.dead=true;return check(null)})()`),true);
});

test('each creature has three matching consumable defenses distributed through three floors',()=>{
 assert.equal(run(`(()=>{for(const d of [...Haunting.definitions,...Haunting.minor]){const defs=Haunting.defenseByCreature[d.id];if(defs.length!==3||new Set(defs.map(a=>a.effect)).size!==3)return false;
 const items=Haunting.items([d],()=>.35),counters=items.filter(i=>i.defense);if(counters.length!==6||new Set(counters.map(i=>i.floor)).size!==3||counters.some(i=>i.creature!==d.id||!Mansion.clear(i.x,i.y,i.floor)))return false;
 }return Object.keys(Haunting.defenses).length===24})()`),true)
});
test('matching repellents are consumed once, repel without capturing and reject wrong creature counters',()=>{
 assert.equal(run(`(()=>{const h=Haunting.ghosts().find(g=>g.id==='hollow'),p={x:23.5,y:7.5,floor:0,a:Math.PI/2},game={players:{host:p},ghosts:[h],items:Haunting.items([Haunting.byId.hollow]),time:32,tick:0,eventId:0,events:[],interactions:{}};Object.assign(h,{x:23.5,y:9.25,floor:0,mode:'hunt',a:-Math.PI/2});
 const def=Haunting.defenseByCreature.hollow.find(d=>d.effect==='repel'),i=game.items.find(i=>i.id===def.id);i.owner='host';
 const wrong={...Haunting.defenseByCreature.whisper[0],owner:'host'};game.items.push(wrong);Haunting.use(game,p,'host',{target:h,kind:'defense',defenseId:wrong.id});if(wrong.spent)return false;
 Haunting.use(game,p,'host',{target:h,kind:'defense',defenseId:i.id});if(!i.spent||h.captured||h.boundUntil||h.mode!=='repelled'||Haunting.notices(h,p,game.time))return false;
 const end=h.defendUntil;Haunting.use(game,p,'host',{target:h,kind:'defense',defenseId:i.id});if(h.defendUntil!==end)return false;
 const y=h.y,lure={has:()=>false,play(){}};for(let n=0;n<25;n++){game.time+=.02;Haunting.advance(game,.02,lure)}if(h.y<=y+.4||h.captured||h.mode!=='repelled')return false;return true})()`),true)
});

test('wardrobe peek is detectable by monsters only nearby and uses exposed/seen icons',()=>assert.equal(run(`(()=>{const c=Haunting.ghosts().find(g=>g.id==='crawler'),p={x:23.5,y:25.5,floor:0},game={time:32,ghosts:[c]};Object.assign(c,{x:23.5,y:16.5,floor:0,a:Math.PI/2,height:0,mode:'hunt',captured:false});if(!Haunting.notices(c,p,32))return false;p.hidden={kind:'wardrobe',peek:1};if(Haunting.notices(c,p,32)||Haunting.visibility(p,game)!=='exposed')return false;c.y=21.5;if(!Haunting.notices(c,p,32)||Haunting.visibility(p,game)!=='seen')return false;p.hidden.peek=0;return !Haunting.notices(c,p,32)&&Haunting.visibility(p,game)==='hidden'})()`),true));

test('display cases randomize locking and hold distinct visible valuables; keys remain obtainable',()=>assert.equal(run(`(()=>{const cases=Mansion.interactives.filter(o=>o.prop?.type==='displayCase');if(cases.length<2||new Set(cases.map(o=>o.floor)).size!==cases.length)return false;let locked=0,unlocked=0;for(let n=0;n<40;n++){const r=Haunting.round();for(const o of cases){const items=r.items.filter(i=>i.containerId===o.id);if(items.length<1||items.length>4||new Set(items.map(i=>i.caseSlot)).size!==items.length||items.some(i=>!i.valuable||i.revealed||!Mansion.clear(i.x,i.y,i.floor)))return false;Mansion.isLocked(o,r.interactions)?locked++:unlocked++;}const expected=Mansion.interactives.filter(o=>o.kind==='container'&&Mansion.isLocked(o,r.interactions)&&!o.codeLock&&Mansion.isPresent(o,r.interactions)).length;if(r.items.filter(i=>i.key&&i.keyTier!=='attic').length!==expected)return false;}return locked>0&&unlocked>0})()`),true));

test('strongboxes always start locked and hold one or two compact valuables',()=>assert.equal(run(`(()=>{const boxes=Mansion.interactives.filter(o=>o.prop?.type==='strongbox');if(!boxes.length)return false;for(let n=0;n<40;n++){const r=Haunting.round();for(const o of boxes){const items=r.items.filter(i=>i.containerId===o.id);if(!Mansion.isLocked(o,r.interactions)||items.length<1||items.length>2||items.some(i=>!i.valuable||i.key||i.revealed||!Mansion.clear(i.x,i.y,i.floor)))return false;}const expected=Mansion.interactives.filter(o=>o.kind==='container'&&Mansion.isLocked(o,r.interactions)&&!o.codeLock&&Mansion.isPresent(o,r.interactions)).length;if(r.items.filter(i=>i.key&&i.keyTier!=='attic').length!==expected)return false;}return true})()`),true));

test('suitcases are decorative, restricted to appropriate rooms, and vary by round',()=>assert.equal(run(`(()=>{const cases=Mansion.decor.flat().filter(o=>o.type==='suitcase');if(!cases.length||cases.some(o=>o.interactiveId||!['bedroom','master','attic','closet','servants'].includes(Mansion.regionAt(o.x,o.y,o.floor))))return false;let open=0,closed=0;for(let n=0;n<25;n++){const r=Haunting.round();for(const p of cases){r.interactions['scenery-open:'+p.sceneryId]?open++:closed++}}return open>0&&closed>0})()`),true));

test('every valuable has its approved dollar value and value-based weighted rarity',()=>assert.equal(run(`(()=>{const v=Haunting.valuables;if(v.length!==16||v.find(i=>i.model==='family-brooch').value!==8500)return false;const count={};let seed=12345;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};for(let n=0;n<12000;n++){const i=Haunting.weightedValuables(v,random)[0];count[i.model]=(count[i.model]||0)+1;if(i.spawnWeight!==Haunting.rarityFor(i.value)[1])return false;}if(!(count.snuffbox>count.wristwatch&&count.wristwatch>count.diamond&&count.diamond>count['family-brooch']&&count['gold-bar']>0))return false;const gemValues={Amethyst:1200,Sapphire:1800,Emerald:2200,Ruby:2600};let gems=new Set;for(let n=0;n<80;n++){const r=Haunting.round();for(const i of r.items.filter(i=>i.valuable)){if(!i.value||!i.rarity||i.spawnWeight!==Haunting.rarityFor(i.value)[1])return false;if(i.model==='loose-gems'){if(i.value!==gemValues[i.name])return false;gems.add(i.name)}}}return gems.size===4})()`),true));

test('each active creature has one distinct locked symbol chest and accessible matching seal key',()=>assert.equal(run(`(()=>{for(let n=0;n<120;n++){const r=Haunting.round(),layout=r.interactions,cs=Mansion.interactives.filter(o=>layout['seal:'+o.id]);if(cs.length!==r.ghosts.length||new Set(cs.map(o=>layout['seal:'+o.id])).size!==cs.length)return false;for(const o of cs){const seal=layout['seal:'+o.id],key=r.items.find(i=>i.sealFor===seal),tool=r.items.find(i=>i.id===seal),holder=Mansion.interactiveById.get(key?.containerId);if(!Mansion.isPresent(o,layout)||!Mansion.isLocked(o,layout)||!tool?.sealTool||tool.containerId!==o.id||tool.revealed||!key?.key||!holder||holder.id===o.id||!Mansion.isLocked(holder,layout)||Mansion.keyRequirement(holder,layout)!=='ornate'||!Mansion.clear(key.x,key.y,key.floor,layout)||r.items.filter(i=>i.containerId===o.id).length!==1)return false;const sign=o.prop.rotation===Math.PI?1:-1,p={x:o.x,y:o.y+sign*.96,floor:o.floor,a:sign>0?-Math.PI/2:Math.PI/2,pitch:-.8};if(Mansion.targetInteraction(p,p.a,layout)?.id!==o.id)return false;if(!Mansion.useInteraction(p,p.a,layout,[],true)?.locked||!Mansion.useInteraction(p,p.a,layout,[],seal==='hollow'?'whisper':'hollow')?.locked)return false;const good=Mansion.useInteraction(p,p.a,layout,[],seal);if(!good?.unlocked||!good.open||Mansion.isLocked(o,layout))return false;}}return true})()`),true));

test('one key per lock tier, no cross-tier access, crates randomize locks',()=>assert.equal(run(`(()=>{for(let n=0;n<60;n++){const r=Haunting.round(),layout=r.interactions;for(const tier of ['basic','ornate']){const locks=Mansion.interactives.filter(o=>o.kind==='container'&&Mansion.isPresent(o,layout)&&Mansion.isLocked(o,layout)&&Mansion.keyRequirement(o,layout)===tier),keys=r.items.filter(i=>i.keyTier===tier);if(locks.length!==keys.length||!locks.length)return false;for(const o of locks){const side=o.prop.rotation===Math.PI?1:-1,p={x:o.x,y:o.y+side*.95,floor:o.floor,a:side>0?-Math.PI/2:Math.PI/2,pitch:Math.atan2((o.targetZ??Math.min(1.15,o.prop.h*.56))-Mansion.EYE,.95)};if(Mansion.targetInteraction(p,p.a,layout)?.id!==o.id)continue;if(!Mansion.useInteraction(p,p.a,layout,[],tier==='basic'?'ornate':'basic')?.locked||!Mansion.useInteraction(p,p.a,layout,[],tier)?.unlocked)return false;}}}return true})()`),true));

test('random crate locks have enough accessible keys and seal keys are gated in separate ordinary chests',()=>assert.equal(run(`(()=>{let locked=0,unlocked=0;for(let n=0;n<120;n++){const r=Haunting.round(),layout=r.interactions,crates=Mansion.interactives.filter(o=>o.prop?.type==='crate');for(const o of crates)Mansion.isLocked(o,layout)?locked++:unlocked++;const gateKeys=r.items.filter(i=>i.sealFor);if(gateKeys.length!==r.ghosts.length||new Set(gateKeys.map(i=>i.containerId)).size!==gateKeys.length)return false;for(const i of gateKeys){const gate=Mansion.interactiveById.get(i.containerId);if(!gate||gate.prop.type!=='trunk'||layout['seal:'+gate.id]||!Mansion.isLocked(gate,layout)||!Mansion.isPresent(gate,layout))return false;}for(const tier of ['basic','ornate']){const locks=Mansion.interactives.filter(o=>o.kind==='container'&&Mansion.isPresent(o,layout)&&Mansion.isLocked(o,layout)&&Mansion.keyRequirement(o,layout)===tier),keys=r.items.filter(i=>i.keyTier===tier);if(locks.length!==keys.length||keys.some(i=>Mansion.isLocked(Mansion.interactiveById.get(i.containerId),layout)))return false;}}return locked>0&&unlocked>0})()`),true));

test('attic access is always locked by its unique obtainable key; no essential item hidden behind it',()=>assert.equal(run(`(()=>{const d=Mansion.atticDoor;if(Mansion.FLOORS!==4||!d?.atticLock||!Mansion.stairFlights.some(s=>s.low===2&&s.high===3))return false;for(let n=0;n<50;n++){const r=Haunting.round(),layout=r.interactions,k=r.items.filter(i=>i.keyTier==='attic');if(k.length!==1||k[0].floor>=3||!Mansion.isLocked(d,layout)||Mansion.isOpen(d,layout)||Mansion.keyRequirement(d,layout)!=='attic'||r.items.some(i=>(i.sealTool||i.sealFor||i.clue||i.keyTier==='basic'||i.keyTier==='ornate')&&i.floor===3))return false;const p={x:d.x-.95,y:d.y,floor:3,a:0,pitch:0};if(Mansion.targetInteraction(p,p.a,layout)?.id!==d.id||!Mansion.useInteraction(p,p.a,layout,[],'basic')?.locked||!Mansion.useInteraction(p,p.a,layout,[],'attic')?.unlocked)return false;const counts={};for(const i of r.items.filter(i=>i.defense))counts[i.defenseId||i.id]=(counts[i.defenseId||i.id]||0)+1;if(Object.values(counts).some(n=>n!==2))return false;}return true})()`),true));

test('every round has exactly two separately located copies of every artifact for each active creature',()=>assert.equal(run(`(()=>{for(let seed=1;seed<=12;seed++){useMansionLayout(seed);for(let n=0;n<35;n++){const r=Haunting.round(),artifacts=r.items.filter(i=>i.defense),ids=new Set(r.items.map(i=>i.id));if(ids.size!==r.items.length||artifacts.length!==r.ghosts.length*6)return false;for(const g of r.ghosts)for(const d of Haunting.defenseByCreature[g.id]){const copies=artifacts.filter(i=>(i.defenseId||i.id)===d.id);if(copies.length!==2||copies[0].floor===copies[1].floor||copies.some(i=>!Mansion.clear(i.x,i.y,i.floor,r.interactions)))return false;}}}return true})()`),true));
test('second artifact instance triggers the same defense and spends only itself',()=>assert.equal(run(`(()=>{const p={x:23.5,y:25.5,floor:0,a:-Math.PI/2},d=Haunting.defenseByCreature.whisper[0],a={...d,defense:true,defenseId:d.id,owner:'host',inventorySlot:0},b={...a,id:d.id+'-2',inventorySlot:1},g={id:'whisper',mode:'hunt',x:23.5,y:24.1,floor:0,height:0,until:0,boundUntil:0,defendUntil:0},game={items:[a,b],ghosts:[g],players:{host:p},interactions:{},events:[],eventId:0,time:30};const opts=Haunting.defendOptions([b],g,game.time);if(opts.length!==1||opts[0].id!==b.id||!Haunting.describeItem(b).includes('The Whisper'))return false;Haunting.use(game,p,'host',{kind:'defense',target:g,defenseId:b.id});return b.spent&&!a.spent&&Haunting.itemActivation(game,'host')?.item===b&&Haunting.inventory(game,'host')[0]===a})()`),true));

test('a throw follows an arc, cannot be taken in flight, and lands before a wall',()=>{
 assert.equal(run(`(()=>{
  const p={...Mansion.spawn[0],a:-Math.PI/2},item={id:'gem',owner:'a',inventorySlot:0,valuable:true,value:810};
  const game={time:0,players:{a:p},items:[item],events:[],eventId:0,interactions:{},ghosts:[]};
  if(!Haunting.dropItem(game,p,'a',0,true)||item.y>p.y-3||item.owner)return 'launch';
  game.time=.2;
  const pose=Mansion.inFlight(game,item);
  if(!(pose.flightZ>0&&pose.y>item.y&&pose.y<p.y))return 'arc';
  Haunting.use(game,p,'a',{kind:'supply',target:item});
  if(item.owner)return 'in flight';
  game.time=2;Haunting.advance(game,.01);
  if(game.flights.length||game.events.at(-1).detail!=='impact')return 'landing';
  const q=Mansion.cells.find(q=>q.floor===0&&!Mansion.open(q.x+1,q.y,0)&&!Mansion.stairFlight(q));
  Object.assign(p,q,{a:0,carry:0});
  if(!Haunting.dropItem(game,p,'a',0,true)||p.carry!=null||Mansion.looseIn(game).some(o=>o.id===0))return 'small';
  game.time=4;Haunting.advance(game,.01);
  const object=Mansion.smallAt(game,Mansion.loose[0]);
  return object.x<p.x+.5&&object.x>=p.x&&Mansion.clear(object.x,object.y,object.floor);
 })()`),true);
});
test('replay varies the roster, wake times and valid interior starts without repeating the main threat',()=>{
 assert.equal(run(`(()=>{
  let seed=7823,last=[];
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const points=new Set(),starts=new Set();
  for(let i=0;i<50;i++){
   const r=Haunting.round(rng,last),ids=r.ghosts.map(g=>g.id);
   if(last[0]===ids[0]||last.length===ids.length&&ids.slice(1).every(id=>last.includes(id)))return 'repeat';
   for(const g of r.ghosts){
    if(!Mansion.creatureInside(g.x,g.y,g.floor)||!Mansion.clear(g.x,g.y,g.floor,r.interactions))return 'spawn';
    points.add([g.x,g.y,g.floor].join('/'));starts.add(g.wake);
   }
   last=ids;
  }
  return points.size>50&&starts.size>50;
 })()`),true);
});

test('deep shadows break distant pursuit but searchers regain sight nearby without looking through cover',()=>{
 assert.equal(run(`(()=>{
  const g=Haunting.ghosts().find(g=>g.id==='hollow'),p={x:20.5,y:12.5,floor:0};
  Object.assign(g,{x:20.5,y:10.65,a:Math.PI/2,floor:0,mode:'search'});
  if(!Mansion.shadowAt(p,3)||Haunting.notices(g,p,3))return 'far';
  g.y=11.25;
  if(!Haunting.notices(g,p,3))return 'near';
  p.crouching=true;
  if(Haunting.notices(g,p,3))return 'crouch';
  g.y=11.6;
  if(!Haunting.notices(g,p,3))return 'very close';
  p.hidden={kind:'curtain'};
  if(Haunting.notices(g,p,3))return 'cover';
  delete p.hidden;
  g.a=-Math.PI/2;
  if(Haunting.notices(g,p,3))return 'behind';
  const positions=Mansion.cells.filter(p=>!Mansion.isExterior(p));
  const shade=positions.filter(p=>Mansion.shadowAt(p,3)).length/positions.length;
  return shade>.1&&shade<.4;
 })()`),true);
});
