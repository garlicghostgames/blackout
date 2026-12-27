import {readFileSync} from 'node:fs';import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';
const el=()=>({style:{},value:'',getContext:()=>({}),addEventListener(){},setAttribute(){},classList:{toggle(){},remove(){}},replaceChildren(){},append(){}});
const events=new Map(),els=new Map(),context=vm.createContext({Math,Number,Array,JSON,Set,Map,Date,Float32Array,URLSearchParams,performance:{now:()=>0},location:{search:''},document:{querySelectorAll(){return []},getElementById(id){if(!els.has(id))els.set(id,el());return els.get(id)},addEventListener(){}},matchMedia:()=>({matches:false}),innerWidth:1280,innerHeight:720,addEventListener(name,fn){events.set(name,fn)},requestAnimationFrame(){},setInterval(){},setTimeout(){},fetch:async()=>({ok:true,json:async()=>({rooms:[]})}),navigator:{},console});
vm.runInContext(readFileSync(new URL('../app/characters.js',import.meta.url),'utf8')+'\n'+readFileSync(new URL('../app/creature-realism.js',import.meta.url),'utf8')+'\n'+readFileSync(new URL('../app/mansion.js',import.meta.url),'utf8')+'\n'+readFileSync(new URL('../app/game.js',import.meta.url),'utf8'),context);
const result=expr=>vm.runInContext(expr,context);
test('unlit space does not offer or activate an interaction',()=>{
 assert.equal(result(`(()=>{
  const p={x:20.5,y:12.5,floor:0,a:0},game={players:{host:p},items:[],ghosts:[],time:3};
  if(!Mansion.shadowAt(p,game.time)||interaction(p,game)!==null)return false;
  useTarget(p,game,'host');
  return !p.hidden&&p.x===20.5&&p.y===12.5;
 })()`),true);
});
test('all six fuse locations and three furnished floors are reachable',()=>{assert.equal(result('fuseSpots.length'),6);assert.equal(result('fuseSpots.every(p=>clear(p.x,p.y,p.floor))'),true);assert.equal(result(`(()=>{const seen=Mansion.reachable();return Mansion.cells.every(p=>seen.has(Mansion.id(Math.floor(p.x),Math.floor(p.y),p.floor)))})()`),true);assert.equal(result('spawn.every(p=>clear(p.x,p.y,p.floor))'),true);assert.equal(result('new Set(Mansion.cells.map(p=>p.floor)).size'),4)});
test('voice gain falls smoothly to silence at 8.2 tiles',()=>{assert.equal(result('voiceLevel(0)'),.65);assert.ok(result('voiceLevel(4)')<.65);assert.ok(result('voiceLevel(4)')>0);assert.equal(result('voiceLevel(20)'),0);assert.equal(result('voiceLevel(8.2)'),0)});
test('wall collision and input bounds',()=>{assert.equal(result('clear(0.5,0.5)'),false);assert.equal(result('sanitize({f:10,s:-5,a:100,run:true}).f'),1);assert.equal(result('sanitize({f:10,s:-5,a:100,run:true}).s'),-1)});

test('six adult presets, distinct hair sets and six clothing choices',()=>{assert.equal(result('SurvivorArt.presets.length'),6);assert.equal(result('SurvivorArt.presets.filter(p=>p.gender==="Male").length'),4);assert.equal(result('SurvivorArt.presets.filter(p=>p.gender==="Female").length'),2);assert.equal(result('SurvivorArt.hairNames.Male.length'),6);assert.equal(result('SurvivorArt.hairNames.Female.length'),6);assert.equal(result('SurvivorArt.shirts.length'),6);assert.equal(result('SurvivorArt.pants.length'),6);assert.equal(result('SurvivorArt.shoes.length'),6)});
test('each rig renders full geometry, walk/run differ, and creature models distinct',()=>{assert.equal(result('SurvivorArt.presets.every((p,i)=>SurvivorArt.humanoid(SurvivorArt.initial(i)).length>200)'),true);assert.equal(result('JSON.stringify(SurvivorArt.humanoid({p:4},1,2.35))!==JSON.stringify(SurvivorArt.humanoid({p:4},1,4.35))'),true);assert.equal(result('new Set([0,1,2].map(i=>JSON.stringify(SurvivorArt.creature(i,0)))).size'),3);assert.equal(result('SurvivorArt.humanoid({p:5,hair:5,shirt:5,pants:5,shoes:5},2,4.35).every(f=>f.v.every(v=>v.every(Number.isFinite)))'),true)});
test('appearance survives validated network input',()=>{assert.equal(result('sanitize({f:1,s:0,a:2,run:true,look:{p:5,hair:4,shirt:3,pants:2,shoes:1}}).look.hair'),4);assert.equal(result('sanitize({look:{p:99,hair:44}}).look.p'),5)});

 test('simulation subdivides long frames without slowing game time',()=>{for(const seconds of [.016,.08,.17,.4,.9]){const steps=result('simulationSteps('+seconds+')');assert.ok(steps.dt<=.0200001);assert.ok(Math.abs(steps.count*steps.dt-Math.min(.5,seconds))<1e-10)}});

test('faster locomotion, persistent 90 degree FOV and no diagonal speed boost',()=>{assert.equal(result('fieldOfView'),90);assert.ok(Math.abs(result('Mansion.focal(1280,false,90)')-640)<1e-8);assert.ok(result('WALK_SPEED === 2.35 && RUN_SPEED === 4.35'));assert.ok(result(`(()=>{const p={x:23.5,y:66,floor:0,a:-Math.PI/2},q={...p};for(let i=0;i<50;i++){move(p,{a:-Math.PI/2,f:1,s:0,run:false},.02);move(q,{a:-Math.PI/2,f:1,s:0,run:true},.02)}return Math.abs(p.pace-2.35)<.03&&Math.abs(q.pace-4.35)<.03})()`))});

test('one use enters a wardrobe, blocks repeat use during animation, and a second use exits',()=>{vm.runInContext(readFileSync(new URL('../app/haunting.js',import.meta.url),'utf8'),context);assert.equal(result(`(()=>{const c=Mansion.cover[1].find(c=>c.kind==='wardrobe'),p={x:c.x,y:c.y,a:Math.atan2(c.model.y-c.y,c.model.x-c.x),floor:c.floor},game={players:{a:p},ghosts:[],items:[],interactions:{},events:[],eventId:0,time:1};if(interaction(p,game,p.a,'a')?.kind!=='hide')return false;useTarget(p,game,'a');if(p.hidden?.kind!=='wardrobe'||interaction(p,game,p.a,'a')!==null||Object.keys(game.interactions).length)return false;game.time=2;const pose=Mansion.wardrobePose(p.hidden,game.time);p.x=pose.x;p.y=pose.y;if(interaction(p,game,p.a,'a')?.kind!=='unhide')return false;useTarget(p,game,'a');return p.hidden.exitAt===2&&interaction(p,game,p.a,'a')===null})()`),true)});

test('six realistic meshes have finite smooth normals and reusable near/far world poses',()=>{assert.equal(result(`(()=>{return SurvivorArt.presets.every((p,i)=>{const look=SurvivorArt.initial(i),mesh=SurvivorArt.humanoid(look,0,0,0),near=SurvivorArt.runtimeTriangles(look,0,0),far=SurvivorArt.runtimeTriangles(look,0,0,true),v=mesh.flatMap(f=>f.v),height=Math.max(...v.map(a=>a[1]))-Math.min(...v.map(a=>a[1]));return height/p.h>.94&&height/p.h<1.04&&mesh.some(f=>f.m==='skinPhoto'&&f.uv?.length===f.v.length&&f.ns?.length===f.v.length)&&near.every(Number.isFinite)&&far.every(Number.isFinite)&&far.length<near.length&&near===SurvivorArt.runtimeTriangles(look,0,0)})})()`),true)});

test('survivor trouser hems reach shoe collars without the former tall shoe proxies',()=>{assert.equal(result(`(()=>SurvivorArt.presets.every((p,i)=>{const l=SurvivorArt.initial(i),m=SurvivorArt.humanoid(l,0,0,0),pants=m.filter(f=>f.m==='clothPhoto'&&f.c===SurvivorArt.pants[l.pants][1]).flatMap(f=>f.v),shoe=m.filter(f=>f.sourcePart?.startsWith('shoe')).flatMap(f=>f.v),hem=Math.min(...pants.map(v=>v[1])),upper=Math.max(...shoe.map(v=>v[1]));return hem>.075&&hem<.12&&upper<.15&&upper>=hem&&upper-hem<.05}))()`),true)});
test('adult female crop outfits use their own textured midriff and separated clothing surfaces',()=>{assert.equal(result(`(()=>SurvivorArt.presets.every((p,i)=>{const a=SurvivorArt.humanoid(SurvivorArt.initial(i),0,0,0),b=SurvivorArt.humanoid(SurvivorArt.initial(i),1.6,2.35,0),skin=a.filter(f=>f.sourcePart==='midriff'),crop=a.filter(f=>f.sourcePart==='crop');if(i<4)return !skin.length&&!crop.length;return skin.length>100&&crop.length>100&&skin.every(f=>f.m==='skinPhoto'&&f.uv.length===3)&&new Set(crop.map(f=>f.c)).size===2&&b.filter(f=>f.sourcePart==='midriff').length===skin.length&&b.every(f=>f.v.every(v=>v.every(Number.isFinite)))}))()`),true)});

test('both female survivors have six distinct strand-mapped hairstyles with near and far detail',()=>{assert.equal(result(`(()=>[4,5].every(p=>{const styles=Array.from({length:6},(_,hair)=>{const a=SurvivorArt.humanoid({p,hair},0,0,0).filter(f=>f.m==='hairPhoto'),b=SurvivorArt.humanoid({p,hair},1.3,2.35,-1).filter(f=>f.m==='hairPhoto');return {a,b,key:JSON.stringify(a.slice(0,10))}});return styles.every(({a,b})=>a.length>1000&&b.length>200&&b.length<a.length&&a.every(f=>f.uv?.length===3&&f.v.every(v=>v.every(Number.isFinite))))&&new Set(styles.map(s=>s.key)).size===6}))()`),true)});

test('fitted female tanks use distinct opaque cloth and textured shoulder skin through movement',()=>{assert.equal(result(`(()=>[4,5].every(p=>[0,1.4,2.8].every(phase=>{const m=SurvivorArt.humanoid(SurvivorArt.initial(p),phase,phase?2.35:0,0),top=m.filter(f=>f.sourcePart==='crop'&&f.m==='tankFabric'),skin=m.filter(f=>f.sourcePart==='tankSkin');return top.length>250&&skin.length>500&&skin.every(f=>f.m==='skinPhoto'&&f.uv.length===3)&&m.every(f=>f.v.every(v=>v.every(Number.isFinite)))})))()`),true)});


test('crouch under a two drawer desk without interaction and leave by movement',()=>assert.equal(result(`(()=>{const all=Mansion.decor.flat().filter(p=>p.type==='desk'),covers=Mansion.cover.flat().filter(c=>c.kind==='desk');if(!covers.length||covers.some(c=>c.model.drawerCount!==2)||covers.length>all.filter(p=>p.drawerCount===2).length||!sanitize({crouch:true}).crouch)return false;for(const c of covers){const a=Math.atan2(c.model.y-c.y,c.model.x-c.x),p={x:c.x,y:c.y,a,floor:c.floor},game={players:{a:p},ghosts:[],items:[],interactions:{},events:[],eventId:0,time:1};for(let n=0;n<40;n++)move(p,{f:1,s:0,a,crouch:false},.025);if(p.hidden||Math.abs(p.y-c.model.y)<.29)return false;Object.assign(p,{x:c.x,y:c.y,vx:0,vy:0});for(let n=0;n<24;n++)move(p,{f:1,s:0,a,crouch:true},.025);if(p.hidden?.kind!=='desk'||interaction(p,game,p.a,'a')!==null)return false;move(p,{f:0,s:0,a,crouch:false},.025);if(!p.crouching)return false;for(let n=0;n<45;n++)move(p,{f:-1,s:0,a,crouch:false},.025);if(p.hidden||p.crouching)return false;}return true})()`),true));


test('a collected storage key unlocks one ordinary locked box and is spent only once',()=>assert.equal(result(`(()=>{const o=Mansion.interactives.find(o=>o.kind==='container'&&o.locked&&!o.codeLock),side=o.prop.rotation===Math.PI?1:-1,p={x:o.x,y:o.y+side*.95,floor:o.floor,a:side>0?-Math.PI/2:Math.PI/2,pitch:-.6},key={id:'storage-key-test',key:true,name:'Storage key',keyTier:Mansion.keyRequirement(o,{}),owner:'a'},game={players:{a:p},ghosts:[],items:[key],time:1,interactions:{},events:[],eventId:0};const hit=interaction(p,game,p.a,'a',p.pitch,true,0);if(hit?.target?.id!==o.id||hit.text!=='Unlock '+o.label)return false;useTarget(p,game,'a');if(key.spent)return false;useTarget(p,game,'a',true,0);return key.spent&&Mansion.isOpen(o,game.interactions)&&!Mansion.isLocked(o,game.interactions)})()`),true));

test('survivors cannot walk or sprint through one another, can sidestep, and do not collide across floors',()=>assert.equal(result(`(()=>{const a={x:23.5,y:65,floor:0,a:Math.PI/2,vx:0,vy:0},b={x:23.5,y:66.4,floor:0,a:-Math.PI/2,vx:0,vy:0};state={players:{a,b},interactions:{}};try{for(let n=0;n<100;n++){move(a,{f:1,s:0,a:Math.PI/2,run:true},.02);move(b,{f:1,s:0,a:-Math.PI/2,run:true},.02);if(Math.hypot(a.x-b.x,a.y-b.y)<.5299||a.y>b.y)return false;}const y=a.y;for(let n=0;n<45;n++)move(a,{f:1,s:1,a:Math.PI/2,run:true},.02);if(Math.abs(a.x-23.5)<.7||a.y<=y+.3)return false;return Mansion.survivorClear(a,b.x,b.y,1,[b]);}finally{state=null}})()`),true));
test('survivor spacing is enforced on physical stair flights and across their landing edge',()=>assert.equal(result(`(()=>{const s=Mansion.stairFlights[0],sign=Math.sign(s.x1-s.x0),a={x:s.x0+sign*.35,y:s.y,floor:s.low,stairId:s.id,a:sign>0?0:Math.PI,vx:0,vy:0},b={x:s.x0+sign*1.5,y:s.y,floor:s.low,stairId:s.id,a:sign>0?Math.PI:0,vx:0,vy:0};state={players:{a,b},interactions:{}};try{for(let n=0;n<100;n++){move(a,{f:1,s:0,a:a.a,run:true},.02);move(b,{f:1,s:0,a:b.a,run:true},.02);if(Math.hypot(a.x-b.x,a.y-b.y)<.5299||(a.x-b.x)*sign>0)return false;}return true;}finally{state=null}})()`),true));

test('occupied arrival and respawn locations choose a clear survivor-sized space',()=>assert.equal(result(`(()=>{const players=spawn.map(s=>({...s})),p={...players[0],down:1};const chosen=safeSurvivorSpawn(p,0,players);return Mansion.clear(chosen.x,chosen.y,chosen.floor)&&players.every(o=>Math.hypot(o.x-chosen.x,o.y-chosen.y)>=.5299)})()`),true));

test('five stable inventory slots cap pickup; dropping frees exactly one slot and preserves collectible data',()=>assert.equal(result(`(()=>{const p={...Mansion.spawn[0],a:0},items=Array.from({length:6},(_,n)=>({id:'loot-'+n,name:'Gold '+n,valuable:true,value:500+n,x:p.x,y:p.y,floor:p.floor})),g={items,players:{a:p},events:[],eventId:0,time:1,interactions:{}};for(const i of items)Haunting.use(g,p,'a',{kind:'supply',target:i});const slots=Haunting.inventory(g,'a');if(slots.length!==5||slots.some((i,n)=>i.id!=='loot-'+n)||items[5].owner||!Haunting.describeItem(items[0]).includes('$'+'500'))return false;if(!Haunting.dropItem(g,p,'a',2)||items[2].owner||items[2].inventorySlot!==undefined||Haunting.inventory(g,'a')[2])return false;Haunting.use(g,p,'a',{kind:'supply',target:items[5]});return Haunting.inventory(g,'a')[2].id==='loot-5'&&Haunting.inventory(g,'a')[3].id==='loot-3'})()`),true));
test('selected item use and drop slots survive network sanitation',()=>assert.equal(result(`(()=>{const i=sanitize({itemUse:12,itemUseSlot:3,drop:7,dropSlot:4});return i.itemUse===12&&i.itemUseSlot===3&&i.drop===7&&i.dropSlot===4&&sanitize({itemUseSlot:99,dropSlot:-4}).itemUseSlot===4&&sanitize({dropSlot:-4}).dropSlot===0})()`),true));

test('successful artifact use records a matching actor and item, consumes its charge and expires its visual effect',()=>assert.equal(result(`(()=>{const p={x:23.5,y:25.5,floor:0,a:-Math.PI/2},def=Haunting.defenseByCreature.whisper[0],item={...def,defense:true,owner:'a',inventorySlot:1},ghost={id:'whisper',mode:'hunt',x:23.5,y:24.1,floor:0,height:0,until:0,boundUntil:0,defendUntil:0},game={items:[item],ghosts:[ghost],players:{a:p},events:[],eventId:0,time:30,interactions:{}};if(Haunting.itemCharges(item,game).count!==1)return false;Haunting.use(game,p,'a',{kind:'defense',target:ghost,defenseId:item.id});const fx=Haunting.itemActivation(game,'a');if(!item.spent||!fx||fx.item!==item||fx.kind!=='stun'||Haunting.itemCharges(item,game).count!==0||Haunting.itemActivation(game,'b'))return false;game.time+=1;const fading=Haunting.itemActivation(game,'a');if(!fading||fading.dissolve<=0||fading.dissolve>=1)return false;game.time+=1;return !Haunting.itemActivation(game,'a')})()`),true));
test('seal tools present one capture left and reusable bindings, then zero after capture',()=>assert.equal(result(`(()=>{const item={id:'whisper',sealTool:true},ghost={id:'whisper',captured:false,boundUntil:0},game={ghosts:[ghost],time:10};if(Haunting.itemCharges(item,game).count!==1||!Haunting.itemCharges(item,game).label.includes('reusable'))return false;ghost.boundUntil=15;if(!Haunting.itemCharges(item,game).label.includes('ready'))return false;ghost.captured=true;return Haunting.itemCharges(item,game).count===0})()`),true));
test('E carries scenery without inventory, prevents duplicate claims and supports moving it between players',()=>{
 assert.equal(result(`(()=>{
  const o=Mansion.loose.find(o=>o.support.type==='console'&&o.y===40.4&&o.model==='bell');
  const p={x:o.x,y:o.y-1,floor:0,a:Math.PI/2,pitch:Math.atan2(o.z+.085-Mansion.EYE,1)};
  const b={...p},game={players:{a:p,b},items:[],ghosts:[],events:[],eventId:0,time:10,interactions:{}};
  const inventory=JSON.stringify(Haunting.inventory(game,'a'));
  useTarget(p,game,'a');
  if(p.carry!==o.id||Mansion.looseIn(game).some(v=>v.id===o.id))return 'pickup';
  useTarget(b,game,'b');
  if(b.carry===o.id)return 'duplicate';
  p.x=23.5;p.y=40;p.pitch=-.8;
  useTarget(p,game,'a');
  const copy=JSON.parse(JSON.stringify(game)),drop=Mansion.smallAt(copy,o);
  if(p.carry!=null||drop.z!==0||drop.x!==23.5||drop.y<40)return 'drop';
  Object.assign(b,{x:drop.x,y:drop.y-1,a:Math.PI/2,pitch:Math.atan2(.085-Mansion.EYE,1)});
  useTarget(b,game,'b');
  if(b.carry!==o.id)return 'second pickup';
  Object.assign(b,{x:o.x,y:o.y-1,pitch:Math.atan2(o.z+.035-Mansion.EYE,1)});
  useTarget(b,game,'b');
  const back=Mansion.smallAt(game,o);
  if(back.z!==o.z||back.x!==o.x||back.y!==o.y||b.carry!=null)return 'restore';
  return game.items.length===0&&inventory===JSON.stringify(Haunting.inventory(game,'a'));
 })()`),true);
});

test('C crouch toggles on keydown, not repeated keydown or release; Ctrl is not bound',()=>{
 const press=(code,repeat=false)=>events.get('keydown')({code,repeat,preventDefault(){}});
 result('active=true;gameMenu="";resetCrouch()');
 try{
  press('KeyC');assert.equal(result('crouchToggled'),true);
  press('KeyC',true);assert.equal(result('crouchToggled'),true);
  events.get('keyup')({code:'KeyC'});assert.equal(result('crouchToggled'),true);
  events.get('blur')();assert.equal(result('crouchToggled'),true);
  press('ControlLeft');assert.equal(result('crouchToggled'),true);
  press('KeyC');assert.equal(result('crouchToggled'),false);
 }finally{result('active=false;resetCrouch()')}
});
test('curtain hiding preserves survivor mesh but closed wardrobes remain concealed',()=>{
 assert.equal(result('survivorModelVisible({hidden:{kind:"curtain"}},5)'),true);
 assert.equal(result('survivorModelVisible({hidden:{kind:"wardrobe"}},5)'),false);
 assert.equal(result('survivorModelVisible({dead:true,hidden:{kind:"curtain"}},5)'),false);
});
test('a pickup requires direct aim at the actual model, including vertical aim and cabinet state',()=>{
 assert.equal(result(`(()=>{const p={x:23.5,y:64,floor:0,a:Math.PI/2,pitch:0},i={id:'test-loot',model:'diamond',name:'Diamond',valuable:true,value:5500,x:23.5,y:64.9,floor:0},g={players:{a:p},items:[i],ghosts:[],time:1,interactions:{}};const pose=Mansion.itemPose(i),pitch=Math.atan2(pose.z-Mansion.EYE,.9);if(interaction(p,g,p.a,'a',0)?.target===i||interaction(p,g,p.a+.3,'a',pitch)?.target===i||interaction(p,g,p.a,'a',pitch)?.target!==i)return false;const o=Mansion.interactives.find(o=>o.prop?.type==='nightstand'&&Mansion.clear(o.x,o.y+Mansion.drawerFront(o.prop)*.9,o.floor));i.containerId=o.id;i.revealed=true;i.floor=o.floor;const s=Mansion.drawerFront(o.prop);Object.assign(p,{x:o.x,y:o.y+s*.9,floor:o.floor});const q=Mansion.itemPose(i),a=Math.atan2(q.y-p.y,q.x-p.x),v=Math.atan2(q.z-Mansion.EYE,Math.hypot(q.x-p.x,q.y-p.y));if(interaction(p,g,a,'a',v)?.target===i)return false;g.interactions[o.id]=true;return interaction(p,g,a,'a',v)?.target===i&&interaction(p,g,a,'a',v+.35)?.target!==i})()`),true);
});

test('guests move before a reply and replay only unacknowledged inputs',()=>{
 assert.equal(result(`(()=>{
  const original={session,state,inputs,hosting,predicted,pendingInputs,lastSnap};
  try{
   hosting=false;session={id:'g'};lastSnap=0;pendingInputs=[];inputs={};predicted=null;
   const p={x:23.5,y:68.85,floor:0,a:-Math.PI/2,vx:0,vy:0};
   state={players:{g:p},interactions:{}};
   const first=sanitize({seq:10,f:1,a:p.a}),second={...first,seq:11};
   acceptInput('g',second);acceptInput('g',first);
   if(inputs.g.seq!==11)return 'stale';
   guestFrame(first,.03);
   if(!(localBody().y<p.y)||p.y!==68.85)return 'prediction';
   const host={...localBody(),ack:10};
   guestFrame(second,.03);
   const y=localBody().y;
   reconcile(host,false);
   if(pendingInputs.length!==1||Math.abs(localBody().y-y)>1e-8)return 'replay';
   reconcile({...host,ack:11,hidden:{kind:'wardrobe'}},false);
   return !predicted&&!pendingInputs.length;
  }finally{({session,state,inputs,hosting,predicted,pendingInputs,lastSnap}=original)}
 })()`),true);
});

test('all eight threats have separate animated rigs, including an undisguised Mimic',()=>{
 assert.equal(result(`(()=>{
  const roster=[...Haunting.definitions,...Haunting.minor],actors=Haunting.ghosts(roster);
  if(new Set(actors.map(g=>g.type)).size!==8)return false;
  const signatures=actors.map(g=>{
   g.mode='hunt';
   const a=monsterGeometry(.1,g),b=monsterGeometry(.46,g);
   if(!a.length||a.length!==b.length||!a.some((p,i)=>p.v.some((v,j)=>v.some((x,k)=>Math.abs(x-b[i].v[j][k])>.02))))return null;
   return a.length;
  });
  return !signatures.includes(null)&&new Set(signatures).size===8;
 })()`),true);
});
test('Q drops and G throws once, with the selected slot and intent sent to the host',()=>{
 const press=(code,repeat=false)=>events.get('keydown')({code,repeat,preventDefault(){}});
 result('active=true;gameMenu="";selectedSlot=3');
 try{
  press('KeyQ');assert.equal(result('!throwSelected&&dropSlot===3'),true);
  const seq=result('dropSequence');
  press('KeyG');press('KeyG',true);
  assert.equal(result('dropSequence'),seq+1);
  assert.equal(result('sanitize({toss:throwSelected}).toss'),true);
 }finally{result('active=false;selectedSlot=0')}
});
