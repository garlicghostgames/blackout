'use strict';

const Haunting=(()=>{
 const sealSymbols={hollow:['Lantern','LANTERN'],whisper:['Bell','BELL'],watcher:['Mirror','MIRROR'],mimic:['Camera','CAMERA'],crawler:['Coil','COIL'],drifter:['Tuning fork','FORK'],rattle:['Chalk seal','SEAL'],ember:['Smoked lens','LENS']};
 const definitions=[
  {id:'hollow',name:'The Hollow',tool:'Iron lantern',mark:'✧',color:[158,113,58],rig:0,spawn:[2,23.5,6.5],reach:3.5,start:11,speed:3.88},
  {id:'whisper',name:'The Whisper',tool:'Resonance bell',mark:'◈',color:[152,156,128],rig:1,spawn:[1,23.5,16.5],reach:3.15,start:16,speed:3.78},
  {id:'watcher',name:'The Watcher',tool:'Silver mirror',mark:'◇',color:[155,160,173],rig:4,spawn:[0,23.5,7.5],reach:3.35,start:17,speed:3.80},
  {id:'mimic',name:'The Mimic',tool:'Seal camera',mark:'▣',color:[164,125,72],rig:5,spawn:[1,23.5,24.5],reach:3.1,start:22,speed:3.91},
  {id:'crawler',name:'The Crawler',tool:'Binding coil',mark:'◉',color:[142,119,102],rig:2,spawn:[2,23.5,24.5],reach:3.4,start:16,speed:3.86,nightVision:true}
 ];
 const minor=[
  {id:'drifter',name:'The Drifter',tool:'Tuning fork',mark:'♢',color:[136,164,160],rig:3,spawn:[0,23.5,26.5],reach:2.7,start:12,speed:2.25,minor:true,model:'drifter',sound:'whisper'},
  {id:'rattle',name:'The Rattle',tool:'Chalk seal',mark:'◇',color:[169,153,127],rig:6,spawn:[1,23.5,32.5],reach:2.65,start:10,speed:2.48,minor:true,model:'salt',sound:'crawler'},
  {id:'ember',name:'The Ember',tool:'Smoked lens',mark:'◌',color:[143,120,104],rig:7,spawn:[2,23.5,17.5],reach:2.8,start:13,speed:2.02,minor:true,nightVision:true,model:'watcher',sound:'hollow'}
 ];
 const byId=Object.fromEntries([...definitions,...minor].map(d=>[d.id,d]));
 const defenseSets={
  hollow:[['iron-filings','Iron Filings','stun','filings',3.8,3.1,[87,91,98]],['threshold-seal','Threshold Seal','repel','threshold',5.6,3.5,[126,132,137]],['anchor-stone','Anchor Stone','disorient','anchor',4.8,3.4,[64,65,74]]],
  whisper:[['hush-beads','Hush Beads','stun','beads',3.7,3.2,[208,220,219]],['broken-chime','Broken Chime','repel','brokenbell',5.4,3.7,[169,183,191]],['echo-vial','Echo Vial','disorient','echo',4.9,3.5,[165,208,203]]],
  watcher:[['frosted-glass','Frosted Glass','stun','frostglass',4.1,3.6,[187,217,225]],['black-veil','Black Veil','repel','veil',5.5,3.4,[48,40,59]],['shutter-token','Shutter Token','disorient','shutter',4.6,3.8,[170,130,70]]],
  mimic:[['true-name-tag','True-Name Tag','stun','nametag',3.8,3.1,[183,144,78]],['silver-thread','Silver Thread','repel','thread',5.8,3.5,[200,214,222]],['revealing-dust','Revealing Dust','disorient','dustpouch',4.9,3.4,[124,82,54]]],
  crawler:[['lantern-shard','Lantern Shard','stun','amber',3.5,4.1,[230,137,39]],['ceiling-ward','Ceiling Ward','repel','ceiling',5.8,4.1,[177,113,65]],['web-seal','Web Seal','disorient','webwax',4.7,4.0,[116,63,94]]],
  drifter:[['stillwind-bead','Stillwind Bead','stun','stillbead',3.7,3.1,[112,126,135]],['wind-charm','Wind Charm','repel','windchime',5.1,3.4,[161,135,88]],['mist-vial','Mist Vial','disorient','mist',4.5,3.4,[154,186,171]]],
  rattle:[['muffled-bell','Muffled Bell','stun','muffbell',3.7,3.0,[136,103,80]],['silence-seal','Silence Seal','repel','silencewax',5.3,3.5,[76,56,68]],['damping-wax','Damping Wax','disorient','wax',4.8,3.3,[157,65,62]]],
  ember:[['moonstone-flash','Moonstone Flash','stun','moonstone',3.6,3.5,[173,231,239]],['frost-charm','Frost Charm','repel','frost',5.4,3.4,[110,191,231]],['sunburst-token','Sunburst Token','disorient','sunburst',4.8,3.5,[229,176,57]]]
 };
 const defenses=Object.fromEntries(Object.entries(defenseSets).flatMap(([creature,rows])=>rows.map(([id,name,effect,model,seconds,reach,color])=>[id,{id,name,creature,effect,model,seconds,reach,mark:effect==='stun'?'✦':effect==='repel'?'◇':'↻',color}])));
 const defenseByCreature=Object.fromEntries(Object.keys(defenseSets).map(id=>[id,Object.values(defenses).filter(d=>d.creature===id)]));
 let defenseSpots=null,defenseLayout=null;
 const heading=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const same=(a,b)=>Mansion.dist(a,b);
 const floor=Mansion.floorOf;
 const inside=p=>Mansion.insideMansion(p.x,p.y,floor(p));
 const activeSurvivor=p=>p&&!p.down&&!p.dead&&!p.escaped&&inside(p);
 const present=(p,g)=>activeSurvivor(p)&&floor(p)===floor(g);

 function shuffle(values,random){
  const copy=[...values];
  for(let i=copy.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]]}
  return copy;
 }

 function items(roster=definitions,random=Math.random){
  const locations=shuffle(Mansion.fuseSpots,random);
  const tools=[...roster,{id:'salt',tool:'Ward salt',mark:'⋮',color:[189,184,152]}].map((d,i)=>{
   const {x,y,floor}=locations[i];return {x,y,floor,id:d.id,name:d.tool,mark:d.mark,color:d.color,model:d.model||d.id};
  });
  if(defenseLayout!==Mansion){defenseLayout=Mansion;defenseSpots=null;}
  if(!defenseSpots)defenseSpots=Array.from({length:Mansion.FLOORS},(_,f)=>Mansion.cells.filter(p=>p.floor===f&&inside(p)&&Mansion.clear(p.x,p.y,f)&&!['hall','foyer','exterior'].includes(Mansion.regionAt(p.x,p.y,f))&&!Mansion.doorAt(p.x,p.y,f)&&!Mansion.interactives.some(o=>o.floor===f&&o.kind==='door'&&Math.hypot(o.x-p.x,o.y-p.y)<1.2)));
  const cabinets=Mansion.interactives.filter(o=>o.prop?.type==='bathSink');const pools=defenseSpots.map((list,f)=>shuffle(list.filter(p=>!cabinets.some(c=>c.floor===f&&Math.hypot(p.x-c.x,p.y-(c.y+(c.prop.rotation===Math.PI?1:-1)*.82))<1.4)),random)),offset=Math.floor(random()*3);
  roster.forEach((d,index)=>defenseByCreature[d.id].forEach((def,j)=>{
   // Exactly two physical instances of each active creature's three matching artifacts.
   // Their IDs are distinct, and the second begins on a different main floor.
   for(let copy=0;copy<2;copy++){
    const f=(index+j+offset+copy)%3,slot=pools[f].find(p=>tools.every(i=>i.floor!==f||Math.hypot(i.x-p.x,i.y-p.y)>2.2));
    if(!slot)throw Error('No safe defense placement');
    pools[f].splice(pools[f].indexOf(slot),1);
    tools.push({id:copy===0?def.id:def.id+'-2',defenseId:def.id,name:def.name,mark:def.mark,color:def.color,model:def.model,defense:true,creature:def.creature,effect:def.effect,x:slot.x,y:slot.y,floor:f});
   }
  }));
  // A cabinet reveals one existing, randomized defensive supply per floor (no extra capture tool or duplicate).
  for(const cabinet of Mansion.interactives.filter(o=>o.prop?.type==='bathSink')){
   const candidates=tools.filter(i=>i.defense&&i.floor===cabinet.floor),slot=candidates[Math.floor(random()*candidates.length)];if(!slot)continue;
   const side=cabinet.prop.rotation===Math.PI?1:-1,x=cabinet.x,y=cabinet.y+side*.82;
   if(Mansion.clear(x,y,cabinet.floor)&&tools.every(i=>i===slot||i.floor!==cabinet.floor||Math.hypot(i.x-x,i.y-y)>1.0))Object.assign(slot,{home:{x:slot.x,y:slot.y,floor:slot.floor},x,y,containerId:cabinet.id,revealed:false});
  }
  return tools;
 }

 function ghosts(roster=definitions,random=Math.random){
  return roster.map((d,i)=>({id:d.id,type:d.rig,floor:d.spawn[0],x:d.spawn[1],y:d.spawn[2],a:Math.PI/2,
   mode:d.id==='mimic'?'furniture':'idle',height:d.id==='crawler'?Mansion.HEIGHT-.68:[1,3,7].includes(d.rig)?.28:0,
   nextCall:d.start+1+i*2,stairCooldown:0,seed:Math.floor(random()*1000000),minor:!!d.minor}));
 }

 // Temporary junk catalog; the final decorative list can be replaced independently.
 const drawerJunkCatalog=['letters','cloth','comb','spool','matchbox','scissors','wallet','medicine','mirror','buttons','paper','lube','magazines','flyers'];
 function junkGroup(random){
   const pool=[...drawerJunkCatalog],roll=random(),count=roll<.48?1:roll<.83?2:3,out=[];
   for(let i=0;i<count;i++)out.push(pool.splice(Math.min(pool.length-1,Math.floor(random()*pool.length)),1)[0]);
   return out;
 }

 function placeDrawerLoot(loot,random=Math.random){
  for(let f=0;f<Mansion.FLOORS;f++){
   if(random()>.65)continue;
   const eligible=loot.filter(i=>i.defense&&!i.containerId&&i.floor===f);if(!eligible.length)continue;
   const item=eligible[Math.floor(random()*eligible.length)];
   const possible=shuffle(Mansion.interactives.filter(o=>o.drawerIndex!==undefined&&o.floor===f&&!o.locked),random);
   for(const drawer of possible){const side=drawer.prop.rotation===Math.PI?1:-1,x=drawer.x,y=drawer.y+side*.68;
    if(!Mansion.clear(x,y,f)||loot.some(i=>i!==item&&i.floor===f&&Math.hypot(i.x-x,i.y-y)<1.0))continue;
    Object.assign(item,{x,y,containerId:drawer.id,revealed:false});break;
   }
  }
  return loot;
 }
 function drawerFiller(items,random=Math.random){
  const occupied=new Set(items.map(i=>i.containerId).filter(Boolean)),result={};
  for(const o of Mansion.interactives)if(o.drawerIndex!==undefined&&!occupied.has(o.id)&&random()<.65)result[o.id]=junkGroup(random);
  return result;
 }
 // The existing defensive consumables are artifacts; seal/capture tools
 // are never relocated into storage. Contents are chosen once by the host.
 function placeStorageLoot(loot,random=Math.random,layout={}){
  const boxes=Mansion.interactives.filter(o=>o.prop?.type==='crate'),chests=Mansion.interactives.filter(o=>o.prop?.type==='trunk'&&Mansion.isPresent(o,layout)&&!layout['seal:'+o.id]);
  const available=()=>loot.filter(i=>i.defense&&!i.containerId);
  const put=(container)=>{
   if(loot.some(i=>i.containerId===container.id))return false;
   const eligible=available().filter(i=>!loot.some(j=>j!==i&&j.defense&&(j.defenseId||j.id)===(i.defenseId||i.id)&&j.floor===container.floor)),sameFloor=eligible.filter(i=>i.floor===container.floor),pool=sameFloor.length?sameFloor:eligible;
   if(!pool.length)return false;
   const side=container.prop.rotation===Math.PI?1:-1,x=container.x,y=container.y+side*.70;
   if(!Mansion.clear(x,y,container.floor,layout))return false;
   const i=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];
   Object.assign(i,{x,y,floor:container.floor,containerId:container.id,revealed:false,artifact:true});return true;
  };
  // Independently roll each active chest; a finite defense pool is
  // conserved (no duplicate seals or defense IDs).
  for(const chest of shuffle(chests,random))if(random()<.5)put(chest);
  // Storage boxes can never be empty. Preserve part of the finite artifact
  // pool for drawers and loose supplies; unfilled boxes receive decorative junk.
  const reserve=available().length>1?1:random()<.5?1:0;
  for(const box of shuffle(boxes,random)){if(available().length<=reserve)break;if(random()<.42)put(box)}
  return loot;
 }
 function storageFiller(loot,random=Math.random){
  const occupied=new Set(loot.map(i=>i.containerId).filter(Boolean)),result={};
  for(const o of Mansion.interactives)if(o.prop?.type==='crate'&&!occupied.has(o.id))result[o.id]=junkGroup(random);
  return result;
 }
 function placeKeys(loot,random=Math.random,layout={}){
  const eligible=Mansion.interactives.filter(o=>o.floor<3&&o.kind==='container'&&!Mansion.isLocked(o,layout)&&!['crate','trunk','wardrobe','jewelryBox','displayCase'].includes(o.prop?.type));
  const requirements=shuffle(Mansion.interactives.filter(o=>o.kind==='container'&&Mansion.isLocked(o,layout)&&!o.codeLock&&!layout['seal:'+o.id]&&Mansion.isPresent(o,layout)).map(o=>Mansion.keyRequirement(o,layout)),random);
  const groups={};for(const o of eligible)(groups[o.prop.type]??=[]).push(o);let n=0;
  // Choose a furniture category uniformly so small cupboards and medicine
  // cabinets have a meaningful chance, not only the numerous drawers.
  for(const tier of requirements){
   const categories=shuffle(Object.keys(groups).filter(k=>groups[k].length),random);
   let chosen=null;
   for(const type of categories){
    for(const o of shuffle(groups[type],random)){
     const side=o.prop.rotation===Math.PI?1:-1,x=o.x,y=o.y+side*(type==='bathSink'?.82:.70);
     if(!Mansion.clear(x,y,o.floor,layout))continue;
     const old=loot.find(i=>i.containerId===o.id);
     if(old&&!old.home)continue;
     if(old){Object.assign(old,old.home);delete old.home;delete old.containerId;delete old.revealed;}
     chosen={id:'storage-key-'+(++n),name:tier==='ornate'?'Ornate chest key':'Basic storage key',mark:tier==='ornate'?'ORNATE':'KEY',color:tier==='ornate'?[207,160,76]:[158,127,70],model:'key',key:true,keyTier:tier,containerId:o.id,revealed:false,x,y,floor:o.floor};
     groups[type]=groups[type].filter(i=>i.id!==o.id);break;
    }
    if(chosen)break;
   }
   if(chosen)loot.push(chosen);
  }
  return loot;
 }
 const valuables=[
  {model:'diamond',value:5500,name:'Cut diamond',mark:'GEM',color:[224,238,245]},
  {model:'gold-bar',value:10000,name:'Gold bullion bar',mark:'GOLD',color:[223,172,53]},
  {model:'wristwatch',value:3500,name:'Luxury wristwatch',mark:'WATCH',color:[193,158,81]},
  {model:'pocket-watch',value:1800,name:'Gold pocket watch',mark:'WATCH',color:[205,164,71]},
  {model:'trophy',value:750,name:'Silver championship trophy',mark:'CUP',color:[207,216,221]},
  {model:'jeweled-egg',value:7500,name:'Jeweled egg',mark:'EGG',color:[45,105,91]},
  {model:'mini-painting',value:3200,name:'Miniature framed oil painting',mark:'ART',color:[145,95,46]},
  {model:'jade-statuette',value:2400,name:'Carved jade statuette',mark:'JADE',color:[58,133,99]},
  {model:'pearl-strand',value:1800,name:'Pearl necklace',mark:'PEARL',color:[231,221,191]},
  {model:'gem-brooch',value:2500,name:'Ruby-encrusted brooch',mark:'GEM',color:[169,39,66]},
  {model:'gold-coins',value:600,name:'Gold coins',mark:'GOLD',color:[216,169,66]},
  {model:'loose-gems',value:1200,name:'Loose gemstone',mark:'GEM',color:[134,77,174]},
  {model:'signet-ring',value:900,name:'Gold signet ring',mark:'RING',color:[213,160,54]},
  {model:'snuffbox',value:400,name:'Ornate silver snuffbox',mark:'SILVER',color:[204,208,215]},
  {model:'porcelain-figurine',value:650,name:'Antique porcelain figurine',mark:'ART',color:[227,216,185]},
  {model:'family-brooch',value:8500,name:'Family heirloom brooch',mark:'CREST',color:[211,174,80]}
 ];
 const gemstoneVariants=[
  {name:'Amethyst',value:1200,color:[151,80,195]},{name:'Sapphire',value:1800,color:[49,103,207]},
  {name:'Emerald',value:2200,color:[35,164,101]},{name:'Ruby',value:2600,color:[181,38,66]}];
 function rarityFor(value){return value<1000?['Common',100]:value<3000?['Uncommon',45]:value<=5000?['Rare',20]:value<8000?['Very rare',8]:['Legendary',3];}
 function weightedValuables(catalog=valuables,random=Math.random){
  let remaining=catalog.flatMap(o=>o.model==='loose-gems'?gemstoneVariants.map(g=>({...o,...g})): [{...o}]);
  const result=[];
  while(remaining.length){
   const total=remaining.reduce((sum,o)=>sum+rarityFor(o.value)[1],0);let roll=random()*total,pick=remaining[remaining.length-1];
   for(const o of remaining){roll-=rarityFor(o.value)[1];if(roll<0){pick=o;break;}}
   const [rarity,weight]=rarityFor(pick.value);
   result.push({...pick,rarity,spawnWeight:weight,...(pick.model==='loose-gems'?{cut:Math.min(2,Math.floor(random()*3)),gemScale:.78+random()*.38}:{})});
   remaining=remaining.filter(o=>o.model!==pick.model);
  }return result;
 }
 function placeValuables(loot,random=Math.random,layout={}){
  const groups={};
  for(const o of Mansion.interactives)if(o.kind==='container'&&!Mansion.isLocked(o,layout)&&!['crate','trunk','wardrobe','displayCase'].includes(o.prop?.type)&&!loot.some(i=>i.containerId===o.id&&!i.home))(groups[o.prop.type]??=[]).push(o);
  const count=3+Math.floor(random()*3),catalog=weightedValuables(valuables,random);
  for(let i=0;i<count;i++){
   let chosen=null;
   for(const category of shuffle(Object.keys(groups).filter(k=>groups[k].length&&(k!=='jewelryBox'||['diamond','wristwatch','pocket-watch','gem-brooch','pearl-strand','loose-gems','signet-ring','family-brooch'].includes(catalog[i%catalog.length].model))),random)){
    for(const o of shuffle(groups[category],random)){
     const side=o.prop.rotation===Math.PI?1:-1,x=o.x,y=o.y+side*(category==='bathSink'?.82:.70);
     if(!Mansion.clear(x,y,o.floor,layout))continue;
     const old=loot.find(j=>j.containerId===o.id);
     if(old&&!old.home)continue;
     if(old){Object.assign(old,old.home);delete old.home;delete old.containerId;delete old.revealed;}
     chosen={...catalog[i%catalog.length],id:'valuable-'+(i+1),valuable:true,containerId:o.id,revealed:false,x,y,floor:o.floor};


     groups[category]=groups[category].filter(j=>j.id!==o.id);break;
    }
    if(chosen)break;
   }
   if(chosen)loot.push(chosen);
  }
  return loot;
 }
 function placeSafeLoot(loot,layout,random=Math.random){
  const safes=Mansion.interactives.filter(o=>o.codeLock&&Mansion.isPresent(o,layout));
  const active=safes[0];if(!active)return loot;
  const code=String(Math.floor(random()*10000)).padStart(4,'0');
  const noteSlots=shuffle(Mansion.interactives.filter(o=>o.floor<3&&o.kind==='container'&&!Mansion.isLocked(o,layout)&&!['crate','trunk','wardrobe','jewelryBox','displayCase'].includes(o.prop?.type)&&!loot.some(i=>i.containerId===o.id)),random);
  let note=null;
  for(const o of noteSlots){const side=o.prop.rotation===Math.PI?1:-1,x=o.x,y=o.y+side*(o.prop.type==='bathSink'?.82:.70);if(!Mansion.clear(x,y,o.floor,layout))continue;
   note={id:'safe-code-note',name:'Safe code note',mark:'CODE',color:[204,183,139],model:'safe-note',clue:true,code,safeId:active.id,containerId:o.id,revealed:false,x,y,floor:o.floor};break;
  }
  if(!note){layout['absent:'+active.id]=true;return loot;}
  loot.push(note);
  const catalog=weightedValuables(valuables,random),count=3+Math.floor(random()*3),slots=shuffle([0,1,2,3,4],random);
  for(let i=0;i<count;i++){
   const item={...catalog[i],id:'safe-valuable-'+(i+1),valuable:true,safeSlot:slots[i],containerId:active.id,revealed:false,
     x:active.x+([-0.20,0,.20,-.13,.13][slots[i]])*Math.cos(active.prop.rotation||0),y:active.y+.78,floor:active.floor};

   loot.push(item);
  }return loot;
 }
 function placeDisplayLoot(loot,layout,random=Math.random){
  let n=0;
  for(const box of Mansion.interactives.filter(o=>o.prop?.type==='displayCase'&&Mansion.isPresent(o,layout))){
   const catalog=weightedValuables(valuables,random),slots=shuffle([0,1,2,3],random),count=1+Math.floor(random()*4),r=box.prop.rotation||0,sign=r===Math.PI?1:-1;
   for(let i=0;i<count;i++){
    const slot=slots[i],dx=slot%2===0?-.20:.20;
    loot.push({...catalog[i],id:'display-valuable-'+(++n),valuable:true,caseSlot:slot,containerId:box.id,revealed:false,x:box.x+dx*Math.cos(r),y:box.y+sign*.83,floor:box.floor});
   }
  }return loot;
 }
 function placeStrongboxLoot(loot,layout,random=Math.random){
  let n=0;const small=valuables.filter(o=>['diamond','gold-bar','pocket-watch','gem-brooch','gold-coins','loose-gems','signet-ring','snuffbox','family-brooch'].includes(o.model));
  for(const box of Mansion.interactives.filter(o=>o.prop?.type==='strongbox'&&Mansion.isPresent(o,layout))){
   const pool=weightedValuables(small,random),count=1+Math.floor(random()*2),r=box.prop.rotation||0,front=r===Math.PI?1:-1;
   for(let slot=0;slot<count;slot++){const dx=count===1?0:(slot===0?-.09:.09);loot.push({...pool[slot],id:'strongbox-valuable-'+(++n),valuable:true,strongSlot:slot,strongOffset:dx,containerId:box.id,revealed:false,x:box.x+dx*Math.cos(r),y:box.y+front*.78,floor:box.floor});}
  }return loot;
 }
 function trySafeCode(game,p,code){
  if(!p||p.dead||p.escaped||p.down>0||p.hidden||!/^[0-9]{4}$/.test(code))return 'invalid';
  const layout=game.interactions||{},safe=Mansion.targetInteraction(p,p.a,layout);
  if(!safe?.codeLock||!Mansion.isPresent(safe,layout)||Math.hypot(p.x-safe.x,p.y-safe.y)>1.95)return 'out-of-range';
  const clue=game.items.find(i=>i.clue&&i.safeId===safe.id);
  if(!clue||code!==clue.code)return 'wrong';
  layout['unlocked:'+safe.id]=true;layout[safe.id]=true;
  for(const i of game.items)if(i.containerId===safe.id)i.revealed=true;
  emit(game,'cupboard',safe,'open');return 'opened';
 }
 // Active seal chests use previously unused, valid trunk wall bays. Their
 // exact identities and matching key spawns are chosen once by the host.
 function placeSealLoot(loot,layout,roster,random=Math.random){
  for(const creature of roster){
   const chest=Mansion.interactives.find(o=>layout['seal:'+o.id]===creature.id),tool=loot.find(i=>i.id===creature.id);
   if(!chest||!tool)throw Error('Missing seal chest or matching tool');
   const sign=chest.prop.rotation===Math.PI?1:-1;
   Object.assign(tool,{x:chest.x,y:chest.y+sign*.77,floor:chest.floor,containerId:chest.id,revealed:false,sealTool:true});
   // The seal key itself is gated behind a different, ordinary ornate-key
   // chest. Its prerequisite ordinary key is spawned in unlocked furniture.
   const slots=shuffle(Mansion.interactives.filter(o=>o.floor<3&&o.prop?.type==='trunk'&&Mansion.isPresent(o,layout)&&!layout['seal:'+o.id]&&!loot.some(i=>i.containerId===o.id)),random);
   let chosen=null;
   for(const o of slots){const dir=o.prop.rotation===Math.PI?1:-1,x=o.x,y=o.y+dir*.77;
    if(!Mansion.clear(x,y,o.floor,layout))continue;
    chosen={id:'seal-key-'+creature.id,name:sealSymbols[creature.id][0]+' seal key',mark:sealSymbols[creature.id][1],color:[190,145,72],model:'key',key:true,sealFor:creature.id,containerId:o.id,revealed:false,x,y,floor:o.floor};break;
   }
   if(!chosen)throw Error('No reachable seal key placement');loot.push(chosen);
  }return loot;
 }
 function chestLayout(random=Math.random,roster=[]){
  const layout={};for(const floor of Mansion.decor)for(const o of floor)if(o.type==='suitcase'&&random()<.5)layout['scenery-open:'+o.sceneryId]=true;for(const o of Mansion.interactives)if((o.prop?.type==='displayCase'&&random()<.5)||(o.prop?.type==='crate'&&random()<.35))layout['locked:'+o.id]=true;const safes=shuffle(Mansion.interactives.filter(o=>o.codeLock),random);for(const o of safes.slice(1))layout["absent:"+o.id]=true;for(let f=0;f<Mansion.FLOORS;f++){
   const slots=shuffle(Mansion.interactives.filter(o=>o.prop?.type==='trunk'&&o.floor===f),random),count=1+Math.floor(random()*2);
   for(const o of slots.slice(count))layout['absent:'+o.id]=true;
  }
  const reserved=shuffle(Mansion.interactives.filter(o=>o.floor<3&&o.prop?.type==='trunk'&&!Mansion.isPresent(o,layout)),random);
  for(const creature of roster){
   const i=reserved.findIndex(o=>Mansion.clear(o.x,o.y+(o.prop.rotation===Math.PI?1:-1)*.77,o.floor,layout));
   if(i<0)throw Error('No accessible seal chest bay');const chest=reserved.splice(i,1)[0];
   delete layout['absent:'+chest.id];layout['seal:'+chest.id]=creature.id;
  }
  return layout;
 }
 function placeAtticKey(loot,layout,random=Math.random){
  const slots=shuffle(Mansion.interactives.filter(o=>o.floor<3&&o.kind==='container'&&!Mansion.isLocked(o,layout)&&!['crate','trunk','wardrobe','jewelryBox','displayCase'].includes(o.prop?.type)&&!loot.some(i=>i.containerId===o.id)),random);
  for(const o of slots){const dir=o.prop.rotation===Math.PI?1:-1,x=o.x,y=o.y+dir*(o.prop.type==='bathSink'?.82:.70);if(!Mansion.clear(x,y,o.floor,layout))continue;
   loot.push({id:'attic-key',name:'Attic key',mark:'ATTIC',key:true,keyTier:'attic',model:'key',color:[175,152,104],x,y,floor:o.floor,containerId:o.id,revealed:false});return loot;}
  throw Error('No reachable attic key placement');
 }
 // No collectible starts loose on a floor. Reserve existing keys, seal
 // chests, code notes and special loot first, then fill any remaining
 // defensive tools and salt into empty accessible ordinary containers.
 function placeRemainingSupplies(loot,layout,random){
  const occupied=new Set(loot.map(i=>i.containerId).filter(Boolean)),pending=loot.filter(i=>!i.containerId);
  const slots=Array.from({length:3},(_,floor)=>shuffle(Mansion.interactives.filter(o=>o.floor===floor&&o.kind==='container'&&Mansion.isPresent(o,layout)&&!Mansion.isLocked(o,layout)&&['desk','nightstand','cabinet','cupboard','bathSink'].includes(o.prop?.type)&&!occupied.has(o.id)&&Mansion.clear(o.x,o.y+Mansion.drawerFront(o.prop)*(o.prop.type==='bathSink'?.82:.70),floor,layout)),random));
  // Solve floor allocation as a group before assigning physical slots.
  // This avoids stranding the second copy of a repellent on the same floor.
  const fixed=new Map(),assigned=new Map(),count=slots.map(s=>s.length);
  const def=i=>i.defense?i.defenseId||i.id:null;
  for(const i of loot)if(i.containerId&&def(i)){if(!fixed.has(def(i)))fixed.set(def(i),new Set());fixed.get(def(i)).add(i.floor)}
  pending.sort((a,b)=>(fixed.get(def(b))?.size||0)-(fixed.get(def(a))?.size||0)||Number(!!b.defense)-Number(!!a.defense));
  function solve(n){
   if(n===pending.length)return true;
   const item=pending[n],id=def(item),other=id&&pending.find(i=>i!==item&&def(i)===id),forbidden=fixed.get(id);
   const floors=[item.floor,...[0,1,2].filter(f=>f!==item.floor)].filter(f=>f<3&&count[f]>0&&!forbidden?.has(f)&&(!other||assigned.get(other)!==f));
   for(const f of floors){count[f]--;assigned.set(item,f);if(solve(n+1))return true;assigned.delete(item);count[f]++;}
   return false;
  }
  if(!solve(0))throw Error('No accessible container allocation');
  for(const item of pending){
   const o=slots[assigned.get(item)].pop();
   Object.assign(item,{x:o.x,y:o.y+Mansion.drawerFront(o.prop)*(o.prop.type==='bathSink'?.82:.70),floor:o.floor,containerId:o.id,revealed:false});
  }
  for(const item of loot)delete item.home;
  return loot;
 }
 function round(random=Math.random,previous=[]){
  const choices=definitions.filter(d=>d.id!==previous[0]);
  const main=choices[Math.floor(random()*choices.length)],count=1+Math.floor(random()*2);
  const lesser=shuffle(minor,random);
  if(previous.length===count+1&&lesser.slice(0,count).every(d=>previous.includes(d.id)))lesser.reverse();
  const roster=[main,...lesser.slice(0,count)];
  const interactions=chestLayout(random,roster);
  let loot=placeSealLoot(items(roster,random),interactions,roster,random);
  placeAtticKey(loot,interactions,random);placeKeys(loot,random,interactions);
  placeStorageLoot(loot,random,interactions);placeDrawerLoot(loot,random);
  placeSafeLoot(loot,interactions,random);placeRemainingSupplies(loot,interactions,random);
  placeValuables(loot,random,interactions);placeDisplayLoot(loot,interactions,random);placeStrongboxLoot(loot,interactions,random);
  const threats=ghosts(roster,random),floors=shuffle([0,1,2],random);
  for(const [i,g] of threats.entries()){
   // Distribute threats through different wings away from the entry, shafts,
   // locked attic and doors. Precomputed cells belong to this mansion seed.
   for(let attempt=0;attempt<160;attempt++){
    const q=Mansion.cells[Math.floor(random()*Mansion.cells.length)];
    if(q.floor!==floors[i]||q.y>38||!Mansion.creatureInside(q.x,q.y,q.floor)||
       !Mansion.clear(q.x,q.y,q.floor,interactions)||Mansion.stairFlight(q))continue;
    Object.assign(g,q);break;
   }
   g.a=random()*Math.PI*2;
   g.wake=byId[g.id].start-1.5+random()*5;
   g.nextCall=g.wake+1+random()*5;
   g.patrolPace=.54+random()*.18;
  }
  return {items:loot,ghosts:threats,interactions,drawerJunk:{...drawerFiller(loot,random),...storageFiller(loot,random)}};
 }

 function emit(game,key,source,detail,activation=null){
  game.events.push({id:++game.eventId,key,x:source.x,y:source.y,floor:floor(source),detail,t:game.time,...(activation?{activation}: {})});
  if(game.events.length>22)game.events.shift();
 }

 function sight(a,b){
  const d=same(a,b);
  return Number.isFinite(d)&&(d<.10||Mansion.ray(a.x,a.y,heading(a,b),floor(a)).d+.055>=d);
 }

 function notices(g,p,time=0){
  if(!present(p,g)||g.captured||g.mode==='hidden'||g.mode==='bound'||(g.defendUntil||0)>time||p.hidden&&!Mansion.wardrobeExposed(p))return false;
  const data=byId[g.id],d=same(g,p),peeking=Mansion.wardrobeExposed(p);
  const searching=g.mode==='search'||g.mode==='investigate';
  const alerted=searching||g.mode==='hunt'||g.mode==='stalk'||g.mode==='drift'||g.mode==='lure';
  const closeRange=alerted?(p.crouching?1.15:1.6):.55;
  const inShadow=!data.nightVision&&Mansion.shadowAt(p,time);
  const range=inShadow?closeRange:(data.nightVision?11:10.5)*(peeking?.70:1);
  const facing=d<.55||Math.abs(angle(heading(g,p)-g.a))<(searching&&d<1.65?2.05:1.18);
  return d<range&&facing&&sight(g,p)&&
   !Mansion.obstructed(g,p,(g.height||0)+(g.id==='crawler'?.40:g.id==='rattle'?.34:g.minor?.95:1.40),(peeking?Mansion.wardrobePose(p.hidden,time)?.z:p.hidden?.z)||p.crouchEye||Mansion.EYE);
 }

 function heard(g,p){
  if(!present(p,g))return 0;
  const distance=same(g,p);
  if(distance>16)return 0;
  const wall=sight(g,p)?1:g.id==='rattle'?.56:.31;
  const voice=(p.noise||0)*wall/(1+distance*.12);
  const steps=p.hidden?0:Math.max(0,(p.pace||0)-2.7)*.49*wall*(Mansion.footstepSurface(p)==='carpet'?.42:1)/(1+distance*.19);
  const sensitivity=g.id==='rattle'?1.65:g.id==='drifter'||g.id==='whisper'?1.28:1;
  return (voice+steps)*sensitivity;
 }

 function watched(ghost,players,time){
  return players.some(([,p])=>{
   if(p.hidden&&!Mansion.wardrobeExposed(p)||!present(p,ghost)||same(p,ghost)>14*(Mansion.wardrobeExposed(p)?.70:1)||!sight(p,ghost)||Mansion.shadowAt(p,time)&&!notices(ghost,p,time))return false;
   const h=(ghost.height||0)+(ghost.id==='crawler'||ghost.id==='rattle'?.33:1.16);
   const pitch=Math.atan2(h-Mansion.EYE,Math.max(.25,same(p,ghost)));
   return Math.abs(angle(heading(p,ghost)-p.a))<.32&&Math.abs(pitch-(p.pitch||0))<.53;
  });
 }

 function isolated(p,players){
  return !players.some(([,other])=>other!==p&&same(other,p)<4.25);
 }

 function pickTarget(g,players,time){
  return players.reduce((best,entry)=>{
   const [,p]=entry,d=Mansion.pursueDistance(g,p);
   const seen=notices(g,p,time)||g.id==='watcher'&&watched(g,[entry],time);
   const level=heard(g,p);
   if(!seen&&level<(p.hidden?.37:.21))return best;
   const alone=isolated(p,players);
   const bias=g.id==='mimic'?(alone?-7:9):g.id==='whisper'?-(p.pace||0)*4:g.id==='hollow'&&alone?-3:0;
   const score=d+bias-(seen?2:0)-level*5;
   return !best||score<best.score?{entry,score,alone,seen,level}:best;
  },null);
 }

 function patrol(g,game){
  if(!g.patrol||same(g,g.patrol)<.55||game.time>g.patrol.until){
   const index=(g.patrolIndex||0)+1;
   g.patrolIndex=index;
   const nextFloor=index%4===0?(g.floor+1+(g.seed%2))%Mansion.FLOORS:g.floor;
   const anchors=[{x:23.5,y:6.5},{x:23.5,y:17.5},{x:23.5,y:26.5},{x:23.5,y:37.5}];
   g.patrol={...anchors[(g.seed+index)%anchors.length],floor:nextFloor,until:game.time+26};
  }
  return g.patrol;
 }

 function search(g,game,dt,speed){
  if(!g.memory)return false;
  if(!g.searchUntil)g.searchUntil=game.time+5+((g.seed*17+(game.tick||0)*13)%51)/10;
  if(game.time>=g.searchUntil){g.memory=null;g.searchUntil=0;g.path=null;return false}
  const m=g.memory,phase=Math.floor((g.searchUntil-game.time)*.74);
  mode(g,'search',game);
  if(g.id==='watcher')return true;
  let aim=m;
  if(same(g,m)<.85){
   const a=(phase+g.seed%17)*2.3999,probe={x:m.x+Math.cos(a)*1.40,y:m.y+Math.sin(a)*1.40,floor:m.floor};
   if(Mansion.creatureInside(probe.x,probe.y,probe.floor)&&Mansion.clear(probe.x,probe.y,probe.floor))aim=probe;
  }
  walk(g,aim,speed*.68,dt,game);
  return true;
 }

 function walk(g,target,speed,dt,game){
  const activeFlight=Mansion.stairFlight(g);
  if(activeFlight){
   const towardUpper=g.floor===activeFlight.low;
   const x=towardUpper?activeFlight.x1+activeFlight.dir*.5:activeFlight.x0-activeFlight.dir*.5;
   const y=activeFlight.y;
   g.a=Math.atan2(y-g.y,x-g.x);g.vx=Math.cos(g.a)*speed;g.vy=Math.sin(g.a)*speed;
   Mansion.slideBody(g,dt,Mansion.creatureInside,game.interactions||null);
   if(!Mansion.stairFlight(g))g.path=null;
   return;
  }
  if(!inside(target))return;
  const close=same(g,target);
  g.stairCooldown=Math.max(0,g.stairCooldown-dt);
  if(close<.12){g.vx=g.vy=0;return}
  const state=g.path;
  const live=sight(g,target)&&close<10;
  if(!live&&(!state||game.time>state.until)){
   const node=Mansion.pathNext(g,target);
   g.path={node,until:game.time+.24};
  }
  const node=live?target:g.path?.node;
  if(!node)return;
  const stairs=floor(node)!==floor(g)?Mansion.stairs[floor(g)].find(s=>s.to===floor(node)&&Math.abs(s.targetX-node.x)<.6&&Math.abs(s.y-node.y)<.6):null;
  const to=stairs?{...stairs,x:stairs.targetX}:node,d=Math.hypot(g.x-to.x,g.y-to.y);
  if(d>.005){
   g.a=heading(g,to);
   const pace=Math.min(speed,d/Math.max(dt,.001));
   g.vx=Math.cos(g.a)*pace;g.vy=Math.sin(g.a)*pace;
   const ox=g.x,oy=g.y;
   const door=Mansion.doorAt(to.x,to.y,g.floor);
   if(door&&game.interactions&&!Mansion.isLocked(door,game.interactions)&&Math.hypot(g.x-door.x,g.y-door.y)<2.55)game.interactions[door.id]=true;
   Mansion.slideBody(g,dt,Mansion.creatureInside,game.interactions||null);
   if(Math.hypot(g.x-ox,g.y-oy)<pace*dt*.35&&live){
    const detour=Mansion.pathNext(g,target);
    if(detour&&floor(detour)===floor(g)){
     g.a=heading(g,detour);g.vx=Math.cos(g.a)*pace;g.vy=Math.sin(g.a)*pace;
     const door=Mansion.doorAt(detour.x,detour.y,g.floor);
     if(door&&game.interactions&&!Mansion.isLocked(door,game.interactions)&&Math.hypot(g.x-door.x,g.y-door.y)<2.55)game.interactions[door.id]=true;
     Mansion.slideBody(g,dt,Mansion.creatureInside,game.interactions||null);
    }
   }
  }
  if(Mansion.stairFlight(g))g.path=null;
 }

 function phaseStep(g,aim,dt){
  const distance=aim?same(g,aim):Infinity;
  if(!Number.isFinite(distance)||distance<=.18)return false;
  g.a=heading(g,aim);
  const length=Math.min(2.4*dt,distance),steps=Math.max(1,Math.ceil(length/.075));
  const dx=Math.cos(g.a)*length/steps,dy=Math.sin(g.a)*length/steps;
  for(let i=0;i<steps;i++){
   const x=g.x+dx,y=g.y+dy;
   if(Mansion.shaftAt(x,y,g.floor,.16)||!Mansion.creatureInside(x,y,g.floor))return false;
   g.x=x;g.y=y;
  }
  return true;
 }

 function endPhase(g,game){
  if(!Mansion.creatureInside(g.x,g.y,g.floor)||!Mansion.clear(g.x,g.y,g.floor)){
   const from=g.phaseFrom;
   if(from&&Mansion.creatureInside(from.x,from.y,from.floor)&&Mansion.clear(from.x,from.y,from.floor)){
    Object.assign(g,from);
   }else{
    const [floor,x,y]=byId[g.id].spawn;
    Object.assign(g,{floor,x,y});
   }
  }
  g.phaseAim=g.phaseFrom=g.path=null;
  mode(g,'stalk',game);
 }

 function mode(g,next,game,sound=false){
  if(g.mode===next)return;
  g.mode=next;g.since=game.time;
  if(sound)emit(game,byId[g.id].sound||g.id,g);
  if(next==='furniture')emit(game,'furniture',g);
 }

 function defendOptions(pack,g,time){
  if(!g||g.captured||g.mode==='hidden'||g.mode==='idle'||g.mode==='bound'||g.until>time||(g.defendUntil||0)>time)return [];
  return pack.filter(i=>!i.spent&&defenses[i.defenseId||i.id]?.creature===g.id).map(i=>({item:i,...defenses[i.defenseId||i.id],id:i.id,defenseId:i.defenseId||i.id})).sort((a,b)=>a.reach-b.reach||a.seconds-b.seconds);
 }
 function repelTarget(g,game,dt){
  if((g.defendUntil||0)<=game.time){
   if(g.defendUntil){delete g.defendUntil;delete g.defendFrom;g.memory=g.path=null;g.searchUntil=0;mode(g,'roam',game)}
   return false;
  }
  if(g.mode==='dazed'){g.vx=g.vy=0;return true}
  const origin=g.defendFrom||g,a=heading(origin,g),d=g.mode==='repelled'?3.1:1.75;
  const angles=g.mode==='repelled'?[0,.62,-.62,1.23,-1.23]:[1.57,-1.57,2.36,-2.36,0];
  for(const turn of angles){
   const aim={x:g.x+Math.cos(a+turn)*d,y:g.y+Math.sin(a+turn)*d,floor:g.floor};
   if(!inside(aim)||!Mansion.clear(aim.x,aim.y,aim.floor)||!sight(g,aim))continue;
   walk(g,aim,byId[g.id].speed*(g.mode==='repelled'?.65:.34),dt,game);return true;
  }
  g.vx=g.vy=0;return true;
 }
 function advance(game,dt,lure){
  landItems(game);
  const players=Object.entries(game.players).filter(([,p])=>activeSurvivor(p));
  for(const g of game.ghosts){
   if(g.captured)continue;
   if(!Mansion.creatureInside(g.x,g.y,g.floor))endPhase(g,game);
   if(!players.length&&g.mode!=='hidden')continue;
   const d=byId[g.id],time=game.time;
   if(repelTarget(g,game,dt))continue;
   if(g.until>time)continue;
   if(g.mode==='bound'){g.boundUntil=0;mode(g,'search',game)}
   if(time<(g.wake??d.start))continue;
   if(Mansion.stairFlight(g)){walk(g,g,d.speed,dt,game);continue}
   if(g.mode==='hidden'){
    if(time<g.phaseUntil&&phaseStep(g,g.phaseAim,dt))continue;
    endPhase(g,game);
    if(!players.length)continue;
   }
   const goal=pickTarget(g,players,time);
   if(!goal){
    if(search(g,game,dt,d.speed))continue;
    if(g.id==='mimic'&&Math.floor(time/5)%3!==0){mode(g,'furniture',game);continue}
    mode(g,'roam',game);
    if(g.id!=='watcher')walk(g,patrol(g,game),d.speed*(g.patrolPace??.63),dt,game);
    continue;
   }
   const [targetId,p]=goal.entry,range=same(p,g);
   const canSee=goal.seen;
   const seen=watched(g,players,time);
   g.target=targetId;g.memory={x:Mansion.wardrobeExposed(p)?p.x:p.hidden?.entry?.x??p.x,y:Mansion.wardrobeExposed(p)?p.y:p.hidden?.entry?.y??p.y,floor:floor(p)};g.searchUntil=0;
   let speed=d.speed,attack=false;
   if(!canSee&&g.mode!=='hidden'&&g.id!=='watcher'){
    mode(g,'investigate',game);
    walk(g,g.memory,speed*.86,dt,game);
    if(p.hidden&&goal.level>.41&&same(g,g.memory)<.62){
     Object.assign(p,p.hidden.entry,{hidden:null});emit(game,d.sound||g.id,g);
    }
    continue;
   }
   if(g.id==='hollow'){
    const cycle=(time-(g.wake??d.start))%21;
    if(cycle>14.8&&cycle<18.1&&range>2.3&&Number.isFinite(range)&&!seen&&time>(g.phaseReady||0)){
     g.phaseFrom={x:g.x,y:g.y,floor:g.floor};g.phaseAim={x:p.x,y:p.y,floor:p.floor};
     g.phaseUntil=time+3.4;g.phaseReady=time+15;mode(g,'hidden',game);
     continue;
    }
    attack=canSee&&(range<2.6||range<6.7&&goal.alone);
    mode(g,attack?'hunt':'stalk',game,attack);
    if(!attack)speed*=.69;
   }else if(g.id==='whisper'){
    g.height=.30+Math.sin(time*2+g.x)*.11;
    attack=canSee&&(range<2.5||(p.pace||0)>3.05);
    mode(g,attack?'hunt':'drift',game,attack);
    if(!attack)speed*=.70;
   }else if(g.id==='watcher'){
    if(!seen){mode(g,'stone',game);continue}
    mode(g,'hunt',game,true);attack=true;
   }else if(g.id==='mimic'){
    const decoy=players.find(([id,p])=>id!==targetId&&lure.has(id))||players.find(([id])=>id!==targetId)||players[0];
    g.copy=decoy[0];
    const elapsed=time-(g.since||g.wake||d.start);
    if(g.mode==='hunt'&&elapsed<7&&goal.alone){attack=true}
    else if(g.mode==='lure'&&elapsed<3.1){speed=canSee?.31:1.03}
    else if(g.mode==='lure'&&range<6.9&&goal.alone){mode(g,'hunt',game,true);attack=true}
    else if(canSee&&goal.alone&&range<8.4&&range>1.05&&g.mode!=='lure'){
     mode(g,'lure',game);emit(game,'bait',g,g.copy);lure.play(g,decoy[0]);speed=.31;
    }else if(canSee&&range<4.5){mode(g,'furniture',game);continue}
    else{mode(g,'disguise',game);speed=1.18}
   }else if(g.id==='crawler'){
    attack=canSee&&range<4.2;
    mode(g,attack?'drop':'ceiling',game,attack);
    g.height+=( (attack?0:Mansion.HEIGHT-.68)-g.height )*(1-Math.exp(-dt*(attack?8:3.8)));
    if(!attack)speed*=.8;
   }else if(g.id==='drifter'){
    g.height=.27+Math.sin(time*2.7)*.09;
    attack=range<3.5&&(p.pace>2.95||p.noise>.51);
    mode(g,attack?'hunt':'drift',game,attack);
    if(!attack)speed*=.72;
   }else if(g.id==='rattle'){
    attack=range<2.8&&goal.level>.17;
    mode(g,attack?'hunt':'stalk',game,attack);
   }else{
    g.height=.23+Math.sin(time*2.2)*.10;
    attack=range<2.9&&Mansion.shadowAt(p,time);
    mode(g,attack?'hunt':'stalk',game,attack);
   }
   if(!attack&&g.id!=='watcher'&&time>g.nextCall&&canSee){emit(game,d.sound||g.id,g);g.nextCall=time+9.5}
   let aim=p;
   if(attack&&!d.minor&&g.id!=='watcher'&&range>2.2&&(p.pace||0)>2.45){
    const lead={x:p.x+(p.vx||0)*.24,y:p.y+(p.vy||0)*.24,floor:p.floor};
    if(Mansion.creatureInside(lead.x,lead.y,lead.floor)&&Mansion.clear(lead.x,lead.y,lead.floor)&&sight(g,lead))aim=lead;
   }
   walk(g,aim,speed,dt,game);
   const bite=g.id==='crawler'?.53:.56;
   if(attack&&same(g,p)<bite&&sight(g,p)&&(g.height||0)<.45&&!(p.grace>time)){
    if(p.hidden)Object.assign(p,p.hidden.entry,{hidden:null});
    if(!d.minor)p.wounds=(p.wounds||0)+1;
    if(p.wounds>=2){
     p.dead=true;
     for(const item of game.items||[])if(item.owner===targetId&&!item.spent){
      delete item.owner;delete item.inventorySlot;
      if(Mansion.clear(p.x,p.y,p.floor)){item.x=p.x;item.y=p.y;item.floor=p.floor}
     }
    }else{p.down=d.minor?2.1:4;p.stagger=d.minor}
    p.pace=p.vx=p.vy=0;
    emit(game,'caught',g);g.until=time+(d.minor?11:6.2);g.path=null;g.memory=null;g.searchUntil=0;
    if(g.id==='mimic')mode(g,'furniture',game);
   }
  }
 }

 const INVENTORY_SIZE=5;
 function inventory(game,id){
  const out=Array(INVENTORY_SIZE).fill(null);
  const owned=(game?.items||[]).filter(i=>i.owner===id&&!i.spent&&id!=null);
  for(const i of owned)if(Number.isInteger(i.inventorySlot)&&i.inventorySlot>=0&&i.inventorySlot<INVENTORY_SIZE&&!out[i.inventorySlot])out[i.inventorySlot]=i;
  for(const i of owned)if(!out.includes(i)){const slot=out.indexOf(null);if(slot>=0)out[slot]=i;}
  return out;
 }
 // The host resolves an unobstructed landing in short swept steps. Only
 // the launch parameters travel over the network, not a new mesh every tick.
 function dropItem(game,p,id,slot,toss=false){
  const small=p.carry!=null,object=small?Mansion.loose[p.carry]:inventory(game,id)[slot];
  if(!object||p.hidden||Mansion.stairFlight(p)||p.dead||p.escaped||p.down>0)return false;
  const a=p.a||0,pitch=Math.min(.92,Math.max(-1.26,p.pitch||0));
  const z=Math.max(.32,(p.crouchEye??Mansion.EYE)-.38),vz=Math.min(4.1,.85+5.5*Math.sin(pitch));
  const duration=(vz+Math.sqrt(vz*vz+19.62*z))/9.81,speed=6.8*Math.cos(pitch);
  const range=toss?speed*duration:.60,dx=Math.cos(a),dy=Math.sin(a);
  let spot,stop=0;
  const n=Math.ceil(range/.055);
  for(let k=0;k<=n;k++){
   const d=range*k/n,x=p.x+dx*d,y=p.y+dy*d;
   if(!Mansion.clear(x,y,p.floor,game.interactions||{})||Mansion.stairFlight({x,y,floor:p.floor}))break;
   spot={x,y,floor:p.floor};stop=d;
  }
  if(!spot)return false;
  if(small){
   (game.placed??={})[object.id]=[spot.x,spot.y,spot.floor];
   delete p.carry;
  }else{
   Object.assign(object,spot);
   delete object.owner;delete object.inventorySlot;delete object.containerId;delete object.revealed;
  }
  if(toss){
   (game.flights??=[]).push({id:object.id,small,x:p.x,y:p.y,floor:p.floor,z,dx,dy,vz,speed,stop,start:game.time,duration});
  }else emit(game,'pickup',spot,'drop');
  return true;
 }
 function landItems(game){
  if(!game.flights?.length)return;
  game.flights=game.flights.filter(f=>{
   if(game.time-f.start<f.duration)return true;
   const spot={x:f.x+f.dx*f.stop,y:f.y+f.dy*f.stop,floor:f.floor};
   emit(game,'pickup',spot,'impact');
   return false;
  });
 }
 function itemCharges(i,game){
  if(!i)return null;
  if(i.key||i.defense||i.id==='salt')return {count:i.spent?0:1,label:i.spent?'0 uses left':'1 use left'};
  if(i.sealTool||byId[i.id]){const ghost=game?.ghosts?.find(g=>g.id===i.id),done=!!ghost?.captured,bound=!done&&ghost?.boundUntil>game?.time;return {count:done?0:1,label:done?'Captured':bound?'1 capture left - ready to capture':'1 capture left - binding is reusable'};}
  return null;
 }
 const activationStyles={stun:{color:[255,173,64],duration:.65},repel:{color:[136,238,162],duration:.75},disorient:{color:[216,138,255],duration:.75},bind:{color:[107,199,255],duration:.85},capture:{color:[184,225,255],duration:.9},salt:{color:[240,231,201],duration:.55},key:{color:[233,191,98],duration:.55}};
 function itemActivation(game,id){
  if(!id)return null;
  const event=[...(game?.events||[])].reverse().find(e=>e.activation?.actor===id);if(!event)return null;
  const style=activationStyles[event.activation.kind],age=Math.max(0,game.time-event.t),item=game.items.find(i=>i.id===event.activation.item);
  if(!style||!item)return null;
  const dissolveDuration=item.spent?1.25:0,total=style.duration+dissolveDuration;
  if(age>=total)return null;
  return {event,item,kind:event.activation.kind,progress:Math.min(1,age/style.duration),dissolve:dissolveDuration?Math.max(0,Math.min(1,(age-style.duration)/dissolveDuration)):0,...style,total};
 }
 function describeItem(i){
  if(!i)return '';
  if(i.valuable)return '$'+Number(i.value||0).toLocaleString('en-US')+(i.rarity?' | '+i.rarity:'');
  if(i.clue)return 'Safe combination: '+i.code;
  if(i.key)return i.sealFor?'Opens the '+(byId[i.sealFor]?.name||i.sealFor)+' seal chest.':i.keyTier==='attic'?'Unlocks the attic.':i.keyTier==='ornate'?'Unlocks an artifact chest or display case.':'Unlocks a basic storage lock.';
  const d=defenses[i.defenseId||i.id];if(d)return ({stun:'Stuns',repel:'Repels',disorient:'Disorients'}[d.effect]||'Repels')+' '+byId[d.creature].name+' for '+d.seconds+' seconds.';
  if(i.id==='salt')return 'Temporarily repels a nearby creature.';
  if(byId[i.id])return 'Binds and captures '+byId[i.id].name+'. Aim and use twice.';
  return 'A collectible item.';
 }
 function use(game,p,id,hit){
  const {target,kind}=hit;
  if(kind==='supply'){if(target.owner||target.spent||Mansion.flightOf(game,target.id))return;const slot=inventory(game,id).indexOf(null);if(slot<0)return;if(target.containerId&&(!target.revealed||!Mansion.isOpen(target.containerId,game.interactions||{})))return;target.owner=id;target.inventorySlot=slot;delete target.containerId;delete target.revealed;delete target.safeSlot;delete target.caseSlot;delete target.strongSlot;delete target.strongOffset;emit(game,['salt','hollow','watcher'].includes(target.id)?'jar':'pickup',target,target.id);return}
  if(kind==='defense'){
   const item=game.items.find(i=>i.id===hit.defenseId&&i.owner===id&&!i.spent),def=item&&defenses[item.defenseId||item.id];
   if(!def||def.creature!==target.id||!defendOptions([item],target,game.time).length||same(p,target)>def.reach||!sight(p,target))return;
   item.spent=true;target.defendUntil=game.time+def.seconds;target.defendFrom={x:p.x,y:p.y,floor:p.floor};target.boundUntil=0;
   target.memory=target.path=null;target.searchUntil=0;target.target=null;target.vx=target.vy=0;
   if(target.id==='crawler')target.height=0;
   if(target.id==='hollow'){target.phaseReady=game.time+def.seconds+5;target.phaseAim=target.phaseFrom=null}
   mode(target,{stun:'dazed',repel:'repelled',disorient:'disoriented'}[def.effect],game);
   emit(game,'defense-'+def.effect,target,def.id,{actor:id,item:item.id,kind:def.effect});return;
  }
  if(kind==='stun'){
   target.until=game.time+5.5;target.boundUntil=target.until;target.height=0;target.vx=target.vy=0;
   mode(target,'bound',game);emit(game,'bind',target,target.id,{actor:id,item:target.id,kind:'bind'});return;
  }
  if(kind==='salt'){
   game.items.find(i=>i.owner===id&&i.id==='salt').spent=true;
   target.until=game.time+4;target.height=0;emit(game,'salt',target,undefined,{actor:id,item:'salt',kind:'salt'});return;
  }
  if(kind==='capture'){
   const tool=game.items.find(i=>i.owner===id&&i.id===target.id&&!i.spent);if(tool)tool.spent=true;
   target.captured=true;target.owner=id;target.boundUntil=0;
   mode(target,'captured',game);emit(game,'capture',target,undefined,{actor:id,item:target.id,kind:'capture'});
  }
 }

 function visibility(p,game){
  if(!p||p.dead||p.escaped||p.down)return null;
  if(p.hidden&&!Mansion.wardrobeExposed(p))return 'hidden';
  // A nearby searcher or a creature with night vision can see into deep shade.
  if(game.ghosts.some(g=>byId[g.id]&&game.time>=(g.wake??byId[g.id].start)&&notices(g,p,game.time)))return 'seen';
  return Mansion.wardrobeExposed(p)?'exposed':Mansion.shadowAt(p,game.time)?'hidden':'exposed';
 }
 return {INVENTORY_SIZE,inventory,dropItem,describeItem,itemCharges,itemActivation,activationStyles,definitions,minor,byId,sealSymbols,placeSealLoot,defenses,defenseByCreature,defendOptions,items,ghosts,placeDrawerLoot,drawerFiller,placeStorageLoot,storageFiller,placeKeys,placeValuables,placeSafeLoot,trySafeCode,chestLayout,valuables,gemstoneVariants,rarityFor,weightedValuables,drawerJunkCatalog,round,emit,sight,notices,heard,advance,use,visibility};
})();
