'use strict';
const $=id=>document.getElementById(id), cv=$('screen'),world=$('world'),ctx=cv.getContext('2d'),mobile=matchMedia('(pointer:coarse)').matches;
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a)), norm=a=>Math.atan2(Math.sin(a),Math.cos(a)), dist=(a,b)=>Mansion.dist(a,b), PALETTE=['#b8e7a1','#92cafa','#f4bf78','#c5a1ef','#e49da7','#81d6cd'];
const {N,maps,cells,escapePoint:exit,fuseSpots,spawn,open,clear}=Mansion, map=maps[0];
const floorOf=Mansion.floorOf;
const WALK_SPEED=2.35,RUN_SPEED=4.35;
let session=null,members=[],peers=new Map(),state=null,hosting=false,syncing=false,loopToken=0,active=false,mouseLocked=false,localAngle=0,lastSnap=0,lastTx=0,serverStatus='',previousState=null;
let audioCtx=null,mic=null,micSource=null,voiceOn=false,micMuted=false,voiceMixes=new Map(),voiceSources=new Map(),voiceConnections=new Map();
let lureConsent=false,micError='',lureRound=0;
const lureClips=new Map(),lureEpoch=new Map();
let keys={},stick={x:0,y:0},touchRunning=false,crouchToggled=false,gamepadCrouch=false,localInput={f:0,s:0,a:0,run:false},inputs={};
let useSequence=0,itemUseSequence=0,dropSequence=0,throwSelected=false,selectedSlot=0,itemUseSlot=0,dropSlot=0,gamepadUse=false,gamepadItemUse=false;
const lastUse=new Map(),lastItemUse=new Map(),lastDrop=new Map();
let gameMenu='';
let fieldOfView=90;try{fieldOfView=clamp(Number(localStorage.getItem('blackout.fov')||90),70,110)}catch{}
$('fovSlider').value=String(fieldOfView);$('fovValue').textContent=fieldOfView+'°';$('fovSlider').oninput=()=>{fieldOfView=clamp(Number($('fovSlider').value)||90,70,110);$('fovValue').textContent=fieldOfView+'°';try{localStorage.setItem('blackout.fov',String(fieldOfView))}catch{}};
const menuPanels={pause:'pauseMenu',controls:'controlsMenu',mic:'micMenu',inventory:'inventoryMenu'};

function lockView(){
 if(active&&!mobile&&!gameMenu&&!document.pointerLockElement){
  try{cv.requestPointerLock?.()?.catch?.(()=>{})}catch{}
 }
}

function setCrouch(value){crouchToggled=!!value;$('touchCrouch').setAttribute('aria-pressed',String(crouchToggled));$('touchCrouch').classList.toggle('selected',crouchToggled);}
function toggleCrouch(){setCrouch(!crouchToggled)}
function resetCrouch(){setCrouch(false);gamepadCrouch=!!navigator.getGamepads?.()[0]?.buttons[1]?.pressed}
function openGameMenu(kind){
 if(kind&&!active)return;
 gameMenu=kind;
 $('gameMenu').style.display=kind?'grid':'none';
 $('hud').style.visibility=kind?'hidden':'';
 $('touch').style.visibility=kind?'hidden':'';
 for(const [name,id] of Object.entries(menuPanels))$(id).hidden=name!==kind;
 if(!kind)return;
 keys={};stick={x:0,y:0};touchRunning=false;
 if(document.pointerLockElement)document.exitPointerLock();
 $('interactPrompt').hidden=true;$('alert').textContent='';
 $('desktopControls').hidden=mobile;$('touchControls').hidden=!mobile;
 if(kind==='pause'){
  $('pauseTitle').textContent=soloPaused()?'Paused':'Game menu';
  $('pauseStatus').textContent=soloPaused()?'':'Your team is still playing.';
 }
 if(kind==='inventory')updateInventory();if(kind==='mic')updateMicMenu();
 const focus={pause:'resume',controls:'controlsBack',mic:'micBack',inventory:'closeInventory'}[kind];
 $(focus).focus?.();
}

function soloPaused(){return !!gameMenu&&hosting&&members.length<=1&&Object.keys(state?.players||{}).length===1}
function resume(){openGameMenu('');lockView()}
$('pause').onclick=()=>openGameMenu('pause');$('resume').onclick=resume;
$('openControls').onclick=()=>openGameMenu('controls');$('controlsBack').onclick=()=>openGameMenu('pause');
$('openMic').onclick=()=>openGameMenu('mic');$('micBack').onclick=()=>openGameMenu('pause');
$('openInventory').onclick=()=>openGameMenu('inventory');$('closeInventory').onclick=resume;
function requestUse(){useSequence++;}

const INVENTORY_SIZE=5;
function chosenItem(game,id,slot=selectedSlot){return game?.items?.length&&typeof Haunting!=='undefined'?Haunting.inventory(game,id)[slot]||null:null}
function selectSlot(slot){selectedSlot=(slot+INVENTORY_SIZE)%INVENTORY_SIZE;inventoryKey='';if(active)updateInventory();}
function requestItemUse(){itemUseSlot=selectedSlot;itemUseSequence++;}
function requestDrop(toss=false){throwSelected=toss;dropSlot=selectedSlot;dropSequence++;}
$('touchItemUse').onclick=()=>{if(active&&!gameMenu)requestItemUse()};
$('dropInventoryItem').onclick=()=>{if(active){requestDrop();resume()}};
let inventoryKey='';
function updateInventory(){
 const slots=Haunting.inventory(state,session?.id),fx=Haunting.itemActivation(state,session?.id),item=slots[selectedSlot];
 const key=slots.map(i=>i?i.id+':'+(i.code||'')+':'+(Haunting.itemCharges(i,state)?.label||''):'').join(',')+'|'+selectedSlot+'|'+(fx?.event.id||'');
 if(key===inventoryKey)return;
 inventoryKey=key;
 const detail=i=>i.name+' | '+Haunting.describeItem(i)+(Haunting.itemCharges(i,state)?' | '+Haunting.itemCharges(i,state).label:'');
 $('inventoryStatus').textContent=item?detail(item):'Select a slot to inspect its contents.';
 $('hotbarDetail').textContent=item?detail(item):fx?.item?fx.item.name+' | 0 uses left':'Empty slot';
 $('hotbarHint').textContent=item?(item.valuable||item.clue?'Q  Drop   /   G  Throw':'F  Use   /   Q  Drop   /   G  Throw'):'1-5 or scroll  Select';
 $('dropInventoryItem').disabled=!item;
 for(const root of [$('hotbarSlots'),$('inventorySlots')]){
  const fragment=document.createDocumentFragment();
  for(let i=0;i<INVENTORY_SIZE;i++){
   const spent=fx?.item?.spent&&fx.item.inventorySlot===i&&!slots[i]?fx.item:null,o=slots[i]||spent,li=document.createElement('li'),button=document.createElement('button');
   li.className=(o?'filled':'')+(i===selectedSlot?' equipped':'')+(fx?.item&&o&&fx.item.id===o.id?' activating':'');
   button.type='button';button.setAttribute('aria-pressed',String(i===selectedSlot));button.setAttribute('aria-label','Slot '+(i+1)+': '+(o?o.name:'Empty'));
   button.title=o?detail(o):'Empty slot';button.onclick=()=>selectSlot(i);
   const number=document.createElement('small');number.textContent=String(i+1);button.append(number);
   const charges=Haunting.itemCharges(o,state);if(charges){const badge=document.createElement('span');badge.className='slotCharges';badge.textContent=String(charges.count);badge.title=charges.label;button.append(badge);}
   const portrait=o&&typeof MansionRenderer!=='undefined'?MansionRenderer.itemPortrait(o):null;
   if(portrait){const img=document.createElement('img');img.className='inventoryPortrait';img.src=portrait;img.alt='';img.draggable=false;button.append(img);}
   else{const glyph=document.createElement('span');glyph.className='inventoryIcon';glyph.textContent=o?'?':'·';button.append(glyph);}
   const label=document.createElement('span');label.className='slotName';label.textContent=o?o.name:'Empty';button.append(label);li.append(button);fragment.append(li);
  }
  root.replaceChildren(fragment);
 }
}
let viewPitch=0,viewFloor=-1,viewRound=null,viewPhase=0,viewPace=0,viewX=0,viewY=0,viewHide=null;
let worldRenderer=null,sceneScale=mobile?.86:1,drawAvg=0,frameAvg=16.7,drawSamples=0;
try{if(typeof MansionRenderer!=='undefined')worldRenderer=MansionRenderer.create(world)}catch(e){console.warn('Using the compatibility renderer',e)}
function show(which){openGameMenu('');for(const id of ['menu','lobby','hud','end','appearance','creatures'])$(id).style.display=id===which?(id==='hud'?'flex':'grid'):'none';$('touch').style.display=which==='hud'&&mobile?'block':'none';if(which!=='hud'){$('footer').textContent='';$('interactPrompt').hidden=true;$('alert').textContent='';$('shade').classList.remove('danger');if(document.pointerLockElement)document.exitPointerLock()}}
let appearance=SurvivorArt.initial(0),draftAppearance=null,previewYaw=.4,previewMode=0,previewDrag=null,rosterKey='';try{appearance=SurvivorArt.look(JSON.parse(localStorage.getItem('blackout.look.v1')||'null'))}catch{}
function resize(){
 const w=innerWidth,h=innerHeight,scale=sceneScale*Math.min(1,(worldRenderer?(mobile?850:1600):620)/w,(worldRenderer?(mobile?820:1000):650)/h);
 const cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale));
 if(cv.width!==cw)cv.width=cw;if(cv.height!==ch)cv.height=ch;
 if(world){if(world.width!==cw)world.width=cw;if(world.height!==ch)world.height=ch;world.style.display=worldRenderer?'block':'none'}
}addEventListener('resize',resize);resize();
const apiEndpoint=action=>(typeof GAME_API_BASE==='undefined'?'':GAME_API_BASE)+'/api/'+action;
const api=async(action,data={})=>{const response=await fetch(apiEndpoint(action),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({build:17,...data}),cache:'no-store'});const v=await response.json();if(!response.ok)throw Error(v.error||'Connection failed');return v};
async function enter(action){if(session)return;prepareAudio();$('create').disabled=$('join').disabled=true;$('message').textContent='Connecting…';try{
 const info=await api(action,{name:$('name').value,room:$('code').value.trim().toUpperCase(),public:$('publicRoom').checked});session=info;hosting=info.host===info.id;members=[];state=null;previousState=predicted=null;pendingInputs=[];active=false;inputs={};localAngle=0;localInput={f:0,s:0,a:0,run:false,look:appearance};peers.clear();$('roomCode').textContent=info.room;$('start').style.display=hosting?'block':'none';$('again').style.display=hosting?'block':'none';$('message').textContent='';show('lobby');history.replaceState(null,'','?room='+info.room);const generation=++loopToken;sync(generation);
 }catch(e){$('message').textContent=e.message}finally{$('create').disabled=$('join').disabled=false}}
async function listRooms(){if(session)return;const root=$('publicRooms');try{const data=await api('list');if(session)return;root.replaceChildren();if(!data.rooms.length){root.textContent='No public rooms yet. Host one to get started.';return}for(const r of data.rooms){const line=document.createElement('div'),title=document.createElement('span'),button=document.createElement('button');line.style.cssText='display:flex;align-items:center;gap:10px;justify-content:space-between;padding:7px 0;border-bottom:1px solid #314039';title.textContent=r.title+' · '+r.players+'/6'+(r.active?' · In progress':'');button.textContent=r.players>=6?'Full':'Join';button.disabled=r.players>=6;button.style.cssText='min-height:34px;padding:5px 12px';button.onclick=()=>{$('code').value=r.room;enter('join')};line.append(title,button);root.append(line)}}catch{root.textContent='Lobby list unavailable. Refresh to retry.'}}$('refreshRooms').onclick=listRooms;listRooms();setInterval(listRooms,10000);
$('create').onclick=()=>enter('create');$('join').onclick=()=>enter('join');$('code').value=(new URLSearchParams(location.search).get('room')||'').slice(0,8);$('code').addEventListener('keydown',e=>{if(e.key==='Enter')enter('join')});
$('copy').onclick=async()=>{const invite=new URL(location.href);invite.hash='';invite.search='';invite.searchParams.set('room',session.room);const link=invite.href;try{await navigator.clipboard.writeText(link);$('copy').textContent='Copied!';setTimeout(()=>$('copy').textContent='Copy invite link',1500)}catch{prompt('Copy invitation link:',link)}};
async function leave(send=true){stopVoice();let old=session;++loopToken;session=null;for(const p of peers.values())p.pc.close();peers.clear();active=false;state=null;members=[];keys={};stick={x:0,y:0};history.replaceState(null,'',location.pathname);show('menu');listRooms();if(send&&old)try{await api('leave',old)}catch{}}
$('leave').onclick=$('quit').onclick=$('endLeave').onclick=()=>leave();
addEventListener('pagehide',()=>{if(!session)return;const body=JSON.stringify(session);if(typeof GAME_API_BASE!=='undefined'&&GAME_API_BASE){fetch(apiEndpoint('leave'),{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',keepalive:true,body}).catch(()=>{})}else navigator.sendBeacon(apiEndpoint('leave'),new Blob([body],{type:'application/json'}))});
const direct=p=>p?.dc?.readyState==='open';
function sendPeer(p,msg){if(direct(p)&&p.dc.bufferedAmount<4096)try{p.dc.send(JSON.stringify(msg))}catch{}}
// Send the inventory and world only when they change. The reliable
// channel carries snapshots. Motion packets may arrive late or out of order.
let baseline='',revision=0,storedRevision=0,inputSerial=0,predicted=null,pendingInputs=[],snapInterval=50;
function networkFrame(){
 const {items,drawerJunk,interactions,placed,...motion}=state;
 const data=JSON.stringify([state.round,items,drawerJunk,interactions,placed]);
 if(data!==baseline){baseline=data;revision++}
 state.revision=motion.revision=revision;
 // Host-only route and search bookkeeping is never needed for drawing.
 motion.ghosts=state.ghosts.map(({path,memory,route,...body})=>body);
 motion.events=state.events.slice(-5);
 return motion;
}
function acceptInput(id,v){
 const input=sanitize(v);
 if(inputs[id]&&input.seq<=inputs[id].seq)return;
 inputs[id]={...input,stamp:performance.now()};
}
function acceptPacket(s){
 if(!s||!session||hosting||state&&s.round<state.round)return;
 if(!s.items){
  if(!state||s.round!==state.round||s.revision!==state.revision)return;
  s={...state,...s};
 }
 receive(s);
}
function publishMotion(){
 if(!state)return;
 const recipients=[...peers.values()].filter(direct);
 if(!recipients.length)return;
 const motion=networkFrame();
 let full,fast;
 for(const peer of recipients){
  const reliable=peer.snapshots;
  if(reliable?.readyState==='open'&&(peer.sentRevision!==revision||peer.sentEnd!==state.done)){
   if(reliable.bufferedAmount>32768)continue;
   try{
    reliable.send(full??=JSON.stringify(state));
    peer.sentRevision=revision;peer.sentEnd=state.done;
   }catch{}
  }else if(peer.dc.bufferedAmount<8192){
   try{peer.dc.send(fast??=JSON.stringify({type:'state',state:motion}))}catch{}
  }
 }
}
function bindSnapshots(peer,channel){
 peer.snapshots=channel;
 channel.onopen=()=>{if(hosting&&state)publishMotion()};
 channel.onmessage=e=>{if(!hosting&&peers.get(peer.id)===peer)try{acceptPacket(JSON.parse(e.data))}catch{}};
}
function setChannel(p,dc){
 p.dc=dc;
 dc.onopen=()=>{p.last=performance.now();if(hosting&&state)publishMotion()};
 dc.onmessage=ev=>{
  if(peers.get(p.id)!==p)return;
  try{
   const m=JSON.parse(ev.data);p.last=performance.now();
   if(hosting&&m.type==='input')acceptInput(p.id,m.input);
   else if(!hosting&&m.type==='state')acceptPacket(m.state);
  }catch{}
 };
}
function predictStep(body,input,elapsed){
 const steps=simulationSteps(elapsed);
 for(let n=0;n<steps.count;n++)move(body,input,steps.dt,true);
}
function movable(body){return body&&(!body.hidden||body.hidden.kind==="desk")&&!body.down&&!body.dead&&!body.escaped}
function reconcile(body,reset){
 if(reset||!movable(body)||!predicted){pendingInputs=[];predicted=movable(body)?{...body}:null;return}
 const now=performance.now();
 pendingInputs=pendingInputs.filter(i=>i.input.seq>(body.ack||0)&&now-i.at<400);
 predicted={...body};
 for(const entry of pendingInputs)predictStep(predicted,entry.input,entry.elapsed);
}
function guestFrame(input,elapsed){
 const body=state?.players?.[session.id];
 if(!movable(body)||performance.now()-lastSnap>650){pendingInputs=[];predicted=null;return}
 predicted??={...body};
 pendingInputs.push({input,elapsed,at:performance.now()});
 predictStep(predicted,input,elapsed);
}
function localBody(){return !hosting&&predicted||state?.players?.[session?.id]}
function sanitize(v){return {seq:Number.isSafeInteger(v?.seq)&&v.seq>=0?v.seq:0,f:clamp(Number(v?.f)||0,-1,1),s:clamp(Number(v?.s)||0,-1,1),a:norm(Number.isFinite(v?.a)?v.a:0),pitch:clamp(Number(v?.pitch)||0,-1.4,1.4),noise:clamp(Number(v?.noise)||0,0,1),run:!!v?.run,crouch:!!v?.crouch,use:Number.isSafeInteger(v?.use)&&v.use>0?v.use:0,itemUse:Number.isSafeInteger(v?.itemUse)&&v.itemUse>0?v.itemUse:0,toss:v?.toss===true,drop:Number.isSafeInteger(v?.drop)&&v.drop>0?v.drop:0,itemUseSlot:clamp(Number.isInteger(v?.itemUseSlot)?v.itemUseSlot:0,0,4),dropSlot:clamp(Number.isInteger(v?.dropSlot)?v.dropSlot:0,0,4),look:SurvivorArt.look(v?.look)}}
function prepareAudio(){try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});BlackoutAudio.prepare(audioCtx)}catch{}}

function sendLureMessage(peer,message){
 if(peer?.lure?.readyState==='open')try{peer.lure.send(JSON.stringify(message))}catch{}
}

function forgetLure(id,notify=hosting){
 lureClips.delete(id);lureEpoch.set(id,(lureEpoch.get(id)||0)+1);BlackoutAudio.revoke(id);
 if(notify)for(const peer of peers.values())sendLureMessage(peer,{type:'drop',owner:id});
}

function setLureConsent(enabled){
 lureConsent=enabled;MimicRecorder.set(enabled);
 if(!enabled&&session){
  forgetLure(session.id);
  if(!hosting)sendLureMessage(peers.get(session.host),{type:'drop'});
 }
 updateMicMenu();
}

function saveLure(clip){
 if(!session||!lureConsent||!active||micMuted||!MimicRecorder.valid(clip)||!state.ghosts.some(g=>g.id==='mimic'&&!g.captured))return;
 if(hosting)lureClips.set(session.id,{...clip,time:performance.now()});
 else sendLureMessage(peers.get(session.host),{type:'offer',clip,round:state.round});
}

function playLure(message){
 if(!state||!session||state.round!==message.round||!MimicRecorder.valid(message.clip))return;
 const p=state.players[session.id],g=state.ghosts.find(g=>g.id==='mimic'&&!g.captured);
 if(!p||!g||dist(p,g)>20||!state.players[message.owner])return;
 const epoch=lureEpoch.get(message.owner)||0,round=state.round;
 BlackoutAudio.voice(audioCtx,{...message.clip,owner:message.owner},p,g,
  ()=>state?.round===round&&(lureEpoch.get(message.owner)||0)===epoch);
}

function sendLure(g,owner){
 const clip=lureClips.get(owner);
 if(!clip||performance.now()-clip.time>60000)return;
 const message={type:'play',clip:{mime:clip.mime,data:clip.data},owner,round:state.round};
 playLure(message);
 for(const peer of peers.values())if(state.players[peer.id]&&dist(state.players[peer.id],g)<20)sendLureMessage(peer,message);
}

function bindLure(peer,channel){
 peer.lure=channel;
 channel.onopen=()=>{if(!hosting&&!lureConsent)sendLureMessage(peer,{type:'drop'})};
 channel.onmessage=e=>{
  if(typeof e.data!=='string'||e.data.length>26200||!session)return;
  try{
   const msg=JSON.parse(e.data);
   if(hosting){
    if(msg.type==='drop')forgetLure(peer.id);
    if(msg.type==='offer'&&active&&state?.round===msg.round&&state.players[peer.id]&&MimicRecorder.valid(msg.clip)){
     const time=performance.now();
     if(time-(lureClips.get(peer.id)?.time??-Infinity)>7000)lureClips.set(peer.id,{...msg.clip,time});
    }
   }else if(peer.id===session.host){
    if(msg.type==='play')playLure(msg);
    if(msg.type==='drop'&&typeof msg.owner==='string')forgetLure(msg.owner,false);
   }
  }catch{}
 };
}

function updateMicMenu(){
 $('microphoneState').textContent=micError||(mic?(micMuted?'Muted':'On'):'Off');
 $('voice').textContent=mic?(micMuted?'Unmute microphone':'Mute microphone'):'Enable microphone';
 $('voice').setAttribute('aria-pressed',String(!!mic&&!micMuted));
 $('lureConsent').textContent=lureConsent?'Disable Mimic capture':'Allow Mimic capture';
 $('lureConsent').setAttribute('aria-pressed',String(lureConsent));
 $('lureConsent').disabled=!MimicRecorder.supported();
 $('lureIndicator').hidden=!lureConsent||!mic||micMuted;
}
$('lureConsent').onclick=()=>setLureConsent(!lureConsent);

let lastCue=0,lastSoundTime=0,lastStorm=-Infinity,lastClock=-Infinity,footSide=0;
const footfall=new Map();
function updateGameSound(listener){
 if(lureRound!==state.round){
  lureRound=state.round;for(const id of lureClips.keys())forgetLure(id,false);
  MimicRecorder.reset();footfall.clear();lastCue=0;lastSoundTime=state.time;lastStorm=lastClock=-Infinity;
 }
 const dt=clamp(state.time-lastSoundTime,0,.28);
 lastSoundTime=state.time;
 const mimic=state.ghosts.some(g=>g.id==='mimic'&&!g.captured);
 MimicRecorder.update(audioCtx,mic,voiceOn&&!micMuted&&!gameMenu&&active&&mimic&&!listener.dead&&!listener.escaped,saveLure);
 BlackoutAudio.ambience(soloPaused()?.15:.37);
 for(const event of state.events||[])if(event.id>lastCue){
  lastCue=event.id;
  if(state.time-event.t<2.25){
   const pitch={hollow:.86,whisper:1.16,watcher:1.02,mimic:.94,crawler:1.11,salt:.91}[event.detail]||1;
   const toolAudio={drifter:'whisper',rattle:'watcher',ember:'watcher'};
   const cue=event.key==='bind'&&Haunting.byId[event.detail]?'bind-'+(toolAudio[event.detail]||event.detail):event.key;
   BlackoutAudio.cue(cue,listener,event,.85,event.key==='bind'?1:pitch);
  }
 }
 if(state.time-lastStorm>8&&Mansion.lightning(state.time)>.3){
  lastStorm=state.time;BlackoutAudio.cue('thunder',null,null,.32);
 }
 if(dt>0&&state.time-lastClock>=1){
  lastClock=state.time;
  const clock=Mansion.decor[floorOf(listener)].find(o=>o.type==='clock'&&dist(o,listener)<4.2);
  if(clock)BlackoutAudio.cue('clock',listener,clock,.36);
 }
 for(const [id,p] of Object.entries(state.players)){
  if(p.down||p.dead||p.escaped||p.pace<.12||dist(p,listener)>13)continue;
  const surface=Mansion.footstepSurface(p);
  const step=footfall.get(id)||0,travel=step+p.pace*dt,stride=p.pace>3?1.05:.78;
  if(travel>=stride){
   const cue=surface+(footSide++%2?'Alt':'');
   BlackoutAudio.cue(cue,listener,p,id===session.id?.49:.54,.94+Math.random()*.12);
   footfall.set(id,travel%stride);
  }else footfall.set(id,travel);
 }
}
function voiceSourcesForHost(){return Array.from(voiceSources.entries())}
function voiceLink(sourceId,source,targetId,target){if(sourceId===targetId||!source||!target)return;const key=sourceId+'>'+targetId;if(voiceConnections.has(key))return;const gain=audioCtx.createGain();gain.gain.value=0;source.connect(gain).connect(target);voiceConnections.set(key,{sourceId,targetId,gain,source})}
function wireHostVoice(){if(!hosting||!audioCtx||!session)return;for(const [id,source] of voiceSourcesForHost()){voiceLink(id,source,session.id,audioCtx.destination);for(const [target,mix] of voiceMixes)voiceLink(id,source,target,mix)}}
function forgetVoice(id){for(const [key,v] of voiceConnections){if(v.sourceId===id||v.targetId===id){try{v.source.disconnect(v.gain);v.gain.disconnect()}catch{}voiceConnections.delete(key)}}try{voiceSources.get(id)?.disconnect()}catch{}voiceSources.delete(id);voiceMixes.delete(id)}
function stopVoice(){setLureConsent(false);lureClips.clear();lureEpoch.clear();BlackoutAudio.stop();if(mic)mic.getTracks().forEach(t=>t.stop());mic=null;micSource=null;voiceOn=false;micMuted=false;for(const id of [...voiceSources.keys(),...voiceMixes.keys()])forgetVoice(id);for(const p of peers.values())if(p.voiceAudio){p.voiceAudio.pause();p.voiceAudio.srcObject=null}if(audioCtx){audioCtx.close().catch(()=>{});audioCtx=null}voiceSources.clear();voiceMixes.clear();voiceConnections.clear();$('voice').textContent='Voice off';$('voice').setAttribute('aria-pressed','false')}
async function enableVoice(){if(!session)return;micError='';prepareAudio();if(mic){micMuted=!micMuted;if(micMuted){MimicRecorder.update(null,null,false,saveLure);forgetLure(session.id);if(!hosting)sendLureMessage(peers.get(session.host),{type:'drop'})}mic.getAudioTracks().forEach(t=>t.enabled=!micMuted);$('voice').textContent=micMuted?'Mic muted':'Mic on';$('voice').setAttribute('aria-pressed',String(!micMuted));return}try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Microphone requires a secure browser.');mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});if(!session){mic.getTracks().forEach(t=>t.stop());mic=null;return}voiceOn=true;micMuted=false;if(hosting&&audioCtx){micSource=audioCtx.createMediaStreamSource(mic);voiceSources.set(session.id,micSource);wireHostVoice()}else for(const p of peers.values())if(p.audioSender)await p.audioSender.replaceTrack(mic.getAudioTracks()[0]);for(const p of peers.values())if(p.voiceAudio){p.voiceAudio.muted=false;p.voiceAudio.play().catch(()=>{})}$('voice').textContent='Mic on';$('voice').setAttribute('aria-pressed','true')}catch(e){$('voice').textContent='Voice off';micError='Microphone unavailable. Check browser permission.';updateMicMenu()}}
$('voice').onclick=enableVoice;
function voiceLevel(distance){if(distance>=8.2)return 0;return clamp(1-(distance-1.2)/7,0,1)*.65}
function updateVoice(){if(!hosting||!audioCtx||!state||!session)return;for(const v of voiceConnections.values()){const s=state.players[v.sourceId],t=state.players[v.targetId];const distance=s&&t?dist(s,t):99;const audible=s&&t&&!s.escaped&&!t.escaped&&!(v.targetId===session.id&&!voiceOn);const level=audible?voiceLevel(distance):0;v.gain.gain.setTargetAtTime(level,audioCtx.currentTime,.11)}}
function newPeer(id){const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});const p={id,pc,dc:null,offer:'',answer:'',pending:true,last:0};peers.set(id,p);pc.ontrack=e=>{if(e.track.kind!=='audio')return;const stream=new MediaStream([e.track]);if(hosting&&audioCtx){try{const source=audioCtx.createMediaStreamSource(stream);voiceSources.set(id,source);p.remoteVoiceStream=stream;wireHostVoice()}catch{}}else{const audio=new Audio();audio.autoplay=true;audio.playsInline=true;audio.srcObject=stream;audio.muted=!voiceOn;p.voiceAudio=audio;audio.play().catch(()=>{})}};if(hosting&&audioCtx){const mix=audioCtx.createMediaStreamDestination();voiceMixes.set(id,mix);p.audioSender=pc.addTransceiver(mix.stream.getAudioTracks()[0],{direction:'sendrecv',streams:[mix.stream]}).sender;wireHostVoice()}return p}
function gather(pc){if(pc.iceGatheringState==='complete')return Promise.resolve();return new Promise(resolve=>{const done=()=>{pc.removeEventListener('icegatheringstatechange',check);clearTimeout(timer);resolve()},check=()=>{if(pc.iceGatheringState==='complete')done()},timer=setTimeout(done,3800);pc.addEventListener('icegatheringstatechange',check)})}
async function offer(id){try{const p=newPeer(id);setChannel(p,p.pc.createDataChannel('blackout',{ordered:false,maxRetransmits:0}));bindSnapshots(p,p.pc.createDataChannel('snapshots'));bindLure(p,p.pc.createDataChannel('mimic-audio'));await p.pc.setLocalDescription(await p.pc.createOffer());await gather(p.pc);p.offer=JSON.stringify(p.pc.localDescription);p.pending=false}catch{const p=peers.get(id);if(p)p.pending=false}}
async function answer(id,offerText){try{const p=newPeer(id);p.pc.ondatachannel=e=>{if(e.channel.label==='snapshots')bindSnapshots(p,e.channel);else if(e.channel.label==='mimic-audio')bindLure(p,e.channel);else if(e.channel.label==='blackout')setChannel(p,e.channel)};await p.pc.setRemoteDescription(JSON.parse(offerText));const audio=p.pc.getTransceivers().find(t=>t.receiver.track.kind==='audio');if(audio){audio.direction='sendrecv';p.audioSender=audio.sender;if(mic)await p.audioSender.replaceTrack(mic.getAudioTracks()[0])}await p.pc.setLocalDescription(await p.pc.createAnswer());await gather(p.pc);p.answer=JSON.stringify(p.pc.localDescription);p.pending=false}catch{const p=peers.get(id);if(p)p.pending=false}}
function onRoster(list){members=list;for(const p of peers.values())if(!members.some(m=>m.id===p.id)){p.pc.close();forgetVoice(p.id);forgetLure(p.id);if(p.voiceAudio){p.voiceAudio.pause();p.voiceAudio.srcObject=null}peers.delete(p.id)}
 if(hosting&&active&&state&&!state.done)for(const [i,m] of list.entries())if(!state.players[m.id])state.players[m.id]=newSurvivor(m,i);
 const listEl=$('players');listEl.replaceChildren();for(const [i,m] of members.entries()){const li=document.createElement('li'),label=document.createElement('span'),tag=document.createElement('span');label.textContent=m.name+(m.id===session.id?' (you)':'');tag.className='tag';tag.textContent=m.id===session.host?'HOST':(direct(peers.get(m.id))?'DIRECT':'JOINED');li.append(label,tag);li.style.borderColor=PALETTE[i%6];listEl.append(li)}
 if(hosting){for(const m of list.filter(m=>m.id!==session.id)){let p=peers.get(m.id);if(!p){if(window.RTCPeerConnection)offer(m.id)}else if(m.answer&&!p.pc.remoteDescription&&!p.setting){p.setting=true;p.pc.setRemoteDescription(JSON.parse(m.answer)).catch(()=>{}).finally(()=>p.setting=false)}if(m.input)acceptInput(m.id,m.input)}}
 else {const m=list.find(m=>m.id===session.id);if(m?.offer&&!peers.has(session.host)&&window.RTCPeerConnection)answer(session.host,m.offer)}
 $('lobbyStatus').textContent=hosting?members.length+' / 6 connected. Share the invite, then enter the mansion. You may start alone.':members.length+' / 6 connected. Waiting for host to start.';
}
async function sync(gen){
 if(gen!==loopToken||!session)return;
 const began=performance.now();
 let next=800;
 try{
  const base={...session,input:localInput};
  if(hosting){
   base.offers={};
   for(const p of peers.values())if(p.offer&&!p.pc.remoteDescription&&!p.offerStored)base.offers[p.id]=p.offer;
   base.connected=[...peers.values()].filter(p=>p.pc.remoteDescription).map(p=>p.id);
   if(state){
    const motion=networkFrame();
    if(storedRevision===revision)base.motion=motion;
    else base.state=state;
   }
  }else{
   const peer=peers.get(session.host);
   if(peer?.pc.remoteDescription||!window.RTCPeerConnection)base.connected=true;
   if(peer?.answer&&!peer.answerStored)base.answer=peer.answer;
   if(state){base.knownRound=state.round;base.knownRevision=state.revision}
  }
  const res=await api('sync',base);
  if(gen!==loopToken)return;
  if(hosting)storedRevision=res.storedRevision||0;
  for(const [id,offer] of Object.entries(base.offers||{})){
   const peer=peers.get(id);if(peer?.offer===offer)peer.offerStored=true;
  }
  if(base.answer&&peers.get(session.host)?.answer===base.answer)peers.get(session.host).answerStored=true;
  serverStatus='';onRoster(res.members||[]);
  const now=performance.now();
  if(!hosting&&res.state?.players&&(!state||!direct(peers.get(session.host))||now-lastSnap>350||res.state.done||res.state.round!==state.round))acceptPacket(res.state);
  const others=members.filter(m=>m.id!==session.id);
  const healthy=peer=>direct(peer)&&now-peer.last<600;
  const allDirect=hosting?others.every(m=>healthy(peers.get(m.id))):healthy(peers.get(session.host));
  next=active?(allDirect?650:Math.max(15,90-(now-began))):500;
 }catch(e){
  if(gen!==loopToken)return;
  serverStatus=e.message;$('lobbyStatus').textContent=e.message;
  if(/ended|not found|expired/.test(e.message)){await leave(false);$('message').textContent=e.message;return}
  next=active?350:1500;
 }
 setTimeout(()=>sync(gen),next);
}
function safeSurvivorSpawn(p,i,others){
 const first=spawn[i%spawn.length],ordered=[first,...spawn.filter(s=>s!==first)];
 const options=[...ordered];
 for(let ring=1;ring<=6;ring++)for(let a=0;a<12;a++){const angle=a*Math.PI/6;options.push({...first,x:first.x+Math.cos(angle)*ring*.59,y:first.y+Math.sin(angle)*ring*.59});}
 return options.find(s=>Mansion.clear(s.x,s.y,s.floor)&&Mansion.survivorClear({...p,down:0,crouching:false,stairId:undefined},s.x,s.y,s.floor,others.filter(o=>o!==p),undefined))||first;
}
function newSurvivor(m,i,others=Object.values(state?.players||{})){return {...safeSurvivorSpawn({},i,others),stairCooldown:0,stairFlash:0,name:m.name,color:i,down:0,escaped:false,look:SurvivorArt.look(m.id===session.id?appearance:m.input?.look||inputs[m.id]?.look||{p:i}),pace:0,phase:0}}
let lastRoster=[];
function newEncounter(){
 try{const ids=JSON.parse(sessionStorage.getItem('blackout.previous')||'[]');if(Array.isArray(ids))lastRoster=ids}catch{}
 const encounter=Haunting.round(Math.random,lastRoster);
 lastRoster=encounter.ghosts.map(g=>g.id);
 try{sessionStorage.setItem('blackout.previous',JSON.stringify(lastRoster))}catch{}
 return encounter;
}
function freshState(){const previous=state?.layoutSeed??-1;let layoutSeed=1+Math.floor(Math.random()*12);if(layoutSeed===previous)layoutSeed=1+layoutSeed%12;useMansionLayout(layoutSeed);let players={};members.forEach((m,i)=>{players[m.id]=newSurvivor(m,i,Object.values(players))});if(!players[session.id])players[session.id]=newSurvivor({id:session.id,name:$('name').value},0);return{players,layoutSeed,...newEncounter(),events:[],eventId:0,time:0,done:false,round:Date.now(),tick:0}}
function start(){if(!hosting)return;prepareAudio();state=freshState();Mansion.setInteractions(state.interactions);lastUse.clear();lastItemUse.clear();lastDrop.clear();selectedSlot=0;inventoryKey='';resetCrouch();for(const id in state.players){lastUse.set(id,id===session.id?useSequence:inputs[id]?.use||0);lastItemUse.set(id,id===session.id?itemUseSequence:inputs[id]?.itemUse||0);lastDrop.set(id,id===session.id?dropSequence:inputs[id]?.drop||0);}localAngle=state.players[session.id].a;viewPitch=0;active=true;show('hud');$('footer').textContent='';lockView();publishMotion()}
$('start').onclick=$('again').onclick=start;
function receive(s){if(!s||!s.players||!s.players[session?.id]||!Array.isArray(s.ghosts)||!Array.isArray(s.items))return;if(state?.round===s.round&&(state.tick>s.tick||state.tick===s.tick&&(!s.done||state.done)))return;const newRound=!state||state.round!==s.round;if(newRound)useMansionLayout(s.layoutSeed||0);previousState=state;state=s;Mansion.setInteractions(s.interactions||{});const now=performance.now();
 if(!newRound)snapInterval=clamp(.75*snapInterval+.25*(now-lastSnap),20,175);
 lastSnap=now;
 reconcile(s.players[session.id],newRound||s.done);
 if(!newRound&&previousState?.players?.[session.id]?.down>0&&s.players[session.id].down<=0)localAngle=s.players[session.id].a;if(newRound){selectedSlot=0;inventoryKey='';resetCrouch();localAngle=s.players[session.id].a;viewPitch=0;active=true;show('hud');$('footer').textContent=''}if(s.done)showEnd()}
function showEnd(){
 recordCaptures();
 active=false;show('end');
 const escaped=Object.values(state.players).filter(p=>p.escaped).length;
 $('ending').textContent=escaped?'Escaped':'Lost in the mansion';
 $('endDetails').textContent=escaped?escaped+' made it out in '+Math.floor(state.time)+' seconds.':'No survivors made it out.';
 $('again').style.display=hosting?'block':'none';
}
addEventListener('keydown',e=>{
 if(!active)return;
 if(e.code==='KeyP'){
  e.preventDefault();if(e.repeat)return;
  if(gameMenu==='controls'||gameMenu==='mic')openGameMenu('pause');
  else if(gameMenu)resume();else openGameMenu('pause');
  return;
 }
 if(e.code==='KeyI'&&(gameMenu===''||gameMenu==='inventory')){
  e.preventDefault();if(!e.repeat){if(gameMenu)resume();else openGameMenu('inventory')}return;
 }
 if(gameMenu)return;
 if(/^Digit[1-5]$/.test(e.code)||/^Numpad[1-5]$/.test(e.code)){e.preventDefault();selectSlot(Number(e.code.slice(-1))-1);return;}
 if(e.code==='KeyF'){e.preventDefault();if(!e.repeat)requestItemUse();return;}
 if(e.code==='KeyQ'||e.code==='KeyG'){e.preventDefault();if(!e.repeat)requestDrop(e.code==='KeyG');return;}
 if(e.code==='KeyE'){e.preventDefault();if(!e.repeat)requestUse();return}
 if(e.code==='KeyC'){e.preventDefault();if(!e.repeat)toggleCrouch();return;}
 if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();keys[e.code]=true}
});
addEventListener('wheel',e=>{if(active&&!gameMenu&&e.deltaY){e.preventDefault();selectSlot(selectedSlot+(e.deltaY>0?1:-1));}},{passive:false});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{keys={};stick={x:0,y:0};touchRunning=false});
document.addEventListener('pointerlockchange',()=>{
 const wasLocked=mouseLocked;mouseLocked=document.pointerLockElement===cv;
 if(wasLocked&&!mouseLocked&&active&&!gameMenu){keys={};stick={x:0,y:0};touchRunning=false;}
});
cv.addEventListener('click',lockView);
document.addEventListener('mousemove',e=>{
 if(active&&!gameMenu&&mouseLocked){localAngle=norm(localAngle+e.movementX*.0026);viewPitch=clamp(viewPitch-e.movementY*.0026,-1.40,1.40)}
});
function handleStick(e){const box=$('stick').getBoundingClientRect(),x=(e.clientX-box.left-box.width/2)/48,y=(e.clientY-box.top-box.height/2)/48,l=Math.max(1,Math.hypot(x,y));stick={x:x/l,y:y/l};$('nub').style.transform='translate('+stick.x*40+'px,'+stick.y*40+'px)'}
$('stick').onpointerdown=e=>{$('stick').setPointerCapture(e.pointerId);handleStick(e)};$('stick').onpointermove=e=>{if($('stick').hasPointerCapture(e.pointerId))handleStick(e)};for(const event of ['pointerup','pointercancel'])$('stick').addEventListener(event,()=>{stick={x:0,y:0};$('nub').style.transform='none'});
let lookX=0,lookY=0;$('look').onpointerdown=e=>{lookX=e.clientX;lookY=e.clientY;$('look').setPointerCapture(e.pointerId)};$('look').onpointermove=e=>{if($('look').hasPointerCapture(e.pointerId)){localAngle=norm(localAngle+(e.clientX-lookX)*.008);viewPitch=clamp(viewPitch-(e.clientY-lookY)*.006,-1.13,1.13);lookX=e.clientX;lookY=e.clientY}};$('touchRun').onpointerdown=e=>{$('touchRun').setPointerCapture(e.pointerId);touchRunning=true};$('touchRun').onpointerup=$('touchRun').onpointercancel=()=>touchRunning=false;
$('touchCrouch').onclick=()=>{if(active&&!gameMenu)toggleCrouch()};
$('touchUse').onclick=()=>{if(active)requestUse()};
function getInput(dt){const noise=VoiceMeter.read(audioCtx,mic,voiceOn&&!micMuted),gp=navigator.getGamepads?.()[0],crouchPressed=!!gp?.buttons[1]?.pressed;if(!gameMenu&&crouchPressed&&!gamepadCrouch)toggleCrouch();gamepadCrouch=crouchPressed;if(gameMenu)return sanitize({a:localAngle,pitch:viewPitch,noise,crouch:crouchToggled,look:appearance,use:useSequence,itemUse:itemUseSequence,drop:dropSequence,toss:throwSelected,itemUseSlot,dropSlot});let f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-stick.y,s=(keys.KeyD?1:0)-(keys.KeyA?1:0)+stick.x;
 localAngle=norm(localAngle+((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*dt*1.9);if(gp){const dead=v=>Math.abs(v)>.15?v:0;f-=dead(gp.axes[1]||0);s+=dead(gp.axes[0]||0);localAngle=norm(localAngle+dead(gp.axes[2]||0)*dt*2.2);viewPitch=clamp(viewPitch-dead(gp.axes[3]||0)*dt*1.8,-1.13,1.13)}
 const pressed=!!gp?.buttons[2]?.pressed;
 if(pressed&&!gamepadUse)requestUse();
 const itemPressed=!!gp?.buttons[3]?.pressed;if(itemPressed&&!gamepadItemUse)requestItemUse();gamepadItemUse=itemPressed;
 gamepadUse=pressed;
 const hidden=state?.players?.[session?.id]?.hidden,pose=Mansion.wardrobePose(hidden,state?.time??0);if(pose&&!pose.transition)localAngle=norm(hidden.yaw+Mansion.wardrobeLookOffset(hidden,pose,localAngle));
 return sanitize({f,s,a:localAngle,pitch:viewPitch,noise,run:keys.ShiftLeft||keys.ShiftRight||touchRunning||gp?.buttons[0]?.pressed,crouch:crouchToggled,look:appearance,use:useSequence,itemUse:itemUseSequence,drop:dropSequence,toss:throwSelected,itemUseSlot,dropSlot})}
function move(p,i,dt,predict=false){
 p.a=i.a;p.pitch=i.pitch||0;p.noise=i.noise||0;
 if(p.hidden&&p.hidden.kind!=="desk"){p.vx=p.vy=p.pace=0;return}
 const ox=p.x,oy=p.y,floor=floorOf(p),wasStair=Mansion.stairFlight(p);if(i.look)p.look=SurvivorArt.look(i.look);
 const low=Mansion.deskUnder(p.x,p.y,floor,.18);
 p.crouching=!!i.crouch||!!low&&!!p.crouching;
 const n=Math.max(1,Math.hypot(i.f,i.s)),speed=(p.crouching?WALK_SPEED*.47:i.run?RUN_SPEED:WALK_SPEED)/n;
 const vx=(Math.cos(i.a)*i.f-Math.sin(i.a)*i.s)*speed,vy=(Math.sin(i.a)*i.f+Math.cos(i.a)*i.s)*speed;
 const surface=Mansion.themeAt(p.x,p.y,floor).pattern;
 const traction=surface==='marble'||surface==='tile'?.83:1;
 const blend=1-Math.exp(-dt*traction*(i.f||i.s?16:22));
 p.vx=(p.vx||0)*(1-blend)+vx*blend;p.vy=(p.vy||0)*(1-blend)+vy*blend;
 if(Math.hypot(p.vx,p.vy)<.005)p.vx=p.vy=0;
 const others=Object.values(state?.players||{});
 Mansion.slideBody(p,dt,undefined,state?.interactions||null,predict?others.filter(o=>o!==state.players[session.id]):others);
 const under=p.crouching?Mansion.deskUnder(p.x,p.y,floorOf(p)):null;
 if(under&&p.hidden?.kind!=='desk')p.hidden={id:under.id,kind:'desk',z:.49,entry:{x:under.x,y:under.y,floor:under.floor},automatic:true};
 if(!under&&p.hidden?.kind==='desk')p.hidden=null;
 const eyeTarget=p.crouching?(Mansion.deskUnder(p.x,p.y,floorOf(p),.19)?.49:.96):Mansion.EYE;
 p.crouchEye=(p.crouchEye??Mansion.EYE)+(eyeTarget-(p.crouchEye??Mansion.EYE))*(1-Math.exp(-dt*18));
 if(!predict&&!wasStair&&Mansion.stairFlight(p)&&state&&typeof Haunting!=='undefined')Haunting.emit(state,'stair',p);
 p.pace=dt?Math.hypot(p.x-ox,p.y-oy)/dt:0;p.phase=((p.phase||0)+p.pace*dt*(i.run?3.1:4.0))%(Math.PI*2);p.stairFlash=Math.max(0,(p.stairFlash||0)-dt);
 p.stairCooldown=Math.max(0,(p.stairCooldown||0)-dt);
}

// Use the same aim and host-authoritative positions for prompts and pickup.
// A carried object retains its previous place until it is set down, so a
// disconnect or knockout returns it without deleting or duplicating it.
function sceneryAction(p,game,a,pitch){
 const floor=floorOf(p),eye=p.crouchEye??Mansion.EYE,carried=Mansion.loose[p.carry];
 const aim=(o,height,limit)=>{
  if(o.floor!==floor)return Infinity;
  const dx=o.x-p.x,dy=o.y-p.y,d=Math.hypot(dx,dy);
  if(d>1.78||d<.03)return Infinity;
  const angle=Math.atan2(dy,dx),z=o.z+height;
  const err=Math.hypot(norm(angle-a)*Math.max(.35,Math.cos(pitch)),Math.atan2(z-eye,d)-pitch);
  if(err>limit||Mansion.ray(p.x,p.y,angle,floor,game.interactions||{}).d<d-.015||
     Mansion.obstructed(p,o,eye,z,o.support))return Infinity;
  return err+.009*d;
 };
 let best=null,score=Infinity;
 if(!carried){
  for(const o of Mansion.looseIn(game)){
   const height=({plate:.02,knife:.01,fork:.01,book:.025,pan:.034,candle:.21,portrait:.14})[o.model]??.085;
   const rank=aim(o,height,.15);
   if(rank<score){score=rank;best={kind:'lift',target:o,text:'Pick up '+o.name}}
  }
  return best;
 }
 const others=Mansion.loose.filter(o=>o.id!==p.carry).map(o=>Mansion.smallAt(game,o));
 const width=model=>({fork:.025,knife:.025,plate:.15,bowl:.16,pan:.2,pot:.24,portrait:.12,book:.115,pitcher:.12})[model]??.09;
 const free=spot=>!others.some(o=>o.floor===floor&&Math.abs(o.z-spot.z)<.13&&Math.hypot(o.x-spot.x,o.y-spot.y)<width(o.model)+width(carried.model));
 const previous=Mansion.smallAt(game,carried);
 for(const [i,spot] of Mansion.surfacesForObjects.entries()){
  if(spot.floor!==floor)continue;
  const rank=aim(spot,.035,.25);
  const original=previous.x===spot.x&&previous.y===spot.y&&previous.z===spot.z&&previous.floor===floor;
  // Keep large cookware out of narrow cutlery slots and off small ledges.
  if(!original&&((spot.fit&&width(spot.fit)<width(carried.model))||(!spot.fit&&width(carried.model)>.15)))continue;
  if(rank<score&&(original||free(spot))){
   score=rank;best={kind:'setDown',target:spot,place:i,text:'Set down '+carried.name};
  }
 }
 if(best)return best;
 const reach=Math.min(1.35,Math.max(.55,eye/Math.tan(Math.max(.1,-pitch))));
 const wall=Mansion.ray(p.x,p.y,a,floor,game.interactions||{}).d;
 for(let d=Math.min(reach,wall-.28);d>.32;d-=.11){
  const x=+(p.x+d*Math.cos(a)).toFixed(3),y=+(p.y+d*Math.sin(a)).toFixed(3),spot={x,y,z:0,floor};
  if(!Mansion.clear(x,y,floor,game.interactions)||!free(spot)||
     !Mansion.clear(x+(carried.model==='pan'?.3:.08),y,floor,game.interactions)||
     !Mansion.clear(x-.08,y,floor,game.interactions)||Mansion.obstructed(p,spot,eye,.03)||
     Mansion.interactives.some(o=>o.floor===floor&&o.kind==='door'&&Math.abs(o.x-x)<1.5&&Math.abs(o.y-y)<1.5))continue;
  return {kind:'setDown',target:spot,place:[x,y,floor],text:'Set down '+carried.name};
 }
 return {kind:'putBack',target:Mansion.smallAt(game,carried),text:'Return '+carried.name};
}
function interaction(p,game,a=p.a,id=session?.id,pitch=p.pitch,itemMode=false,slot=selectedSlot){
 if(Mansion.stairFlight(p))return null;
 if(p.hidden?.kind==='desk')return null;
 if(p.hidden){if(itemMode)return null;const pose=Mansion.wardrobePose(p.hidden,game.time);if(pose?.transition||pose?.exiting)return null;return {kind:'unhide',text:p.hidden.kind==='wardrobe'?(mobile?'Leave · hold forward to peek':'Leave · hold W to peek'):'Leave hiding spot'};}
 const floor=floorOf(p);
 if(p.carry!=null)return itemMode?null:sceneryAction(p,game,a,pitch||0);
 const keypad=Mansion.safeKeyAt({...p,pitch},a,game.interactions||{});
 if(keypad&&!itemMode)return {target:keypad.safe,kind:'safeKey',key:keypad.key,text:keypad.key==='clear'?'Clear code':keypad.key==='enter'?'Confirm code':'Press '+keypad.key};
 let best=null;
 const consider=(target,kind,reach,text,extra={})=>{
  const pickup=kind==='supply'||kind==='full',pose=pickup?Mansion.itemPose(target):null;
  const point=pose||target,d=dist(p,point),eye=p.crouchEye??Mansion.EYE;
  if(d>reach+(pickup?.12:0))return;
  const angle=Math.atan2(point.y-p.y,point.x-p.x),offset=Math.abs(norm(a-angle));
  let rank;
  if(pickup){
   const hit=Mansion.aimVolume(p,a,pitch||0,pose);
   if(hit===null||hit>Math.hypot(reach+.12,eye-pose.z)+.12||Mansion.ray(p.x,p.y,angle,floor,game.interactions||{}).d<d-.06||Mansion.obstructed(p,point,eye,pose.z,pose.holder))return;
   rank=hit;
  }else{
   const targetHeight=['stun','capture','salt','defense'].includes(kind)?(target.height||0)+(target.id==='crawler'?.46:target.id==='rattle'?.34:target.minor?.84:1.1):kind==='exit'||kind==='locked'?1.3:target.kind==='bed'?.45:target.kind==='bath'?.8:1.35;
   const half=['stun','capture','salt','defense'].includes(kind)?[.45,.45,target.id==='rattle'?.36:.65]:kind==='exit'||kind==='locked'?[.65,.42,1.2]:[.48,.48,.72];
   const hit=Mansion.aimVolume(p,a,pitch||0,{x:target.x,y:target.y,z:targetHeight,half});
   if(hit===null||Mansion.ray(p.x,p.y,angle,floor,game.interactions||{}).d<d-.06)return;
   if(['stun','capture','salt','defense'].includes(kind)&&Mansion.obstructed(p,target,eye,targetHeight))return;
   rank=hit;
  }
  if(!best||rank<best.rank)best={target,kind,text,rank,...extra};
 };
 if(!itemMode)for(const item of game.items)if(!Mansion.flightOf(game,item.id)&&!item.owner&&!item.spent&&(!item.containerId||item.revealed&&Mansion.isOpen(item.containerId,game.interactions||{})))consider(item,Haunting.inventory(game,id).includes(null)?'supply':'full',1.28,Haunting.inventory(game,id).includes(null)?'Take '+item.name+' | '+Haunting.describeItem(item):'Inventory full | Q to drop an item');
 const equipped=chosenItem(game,id,slot),pack=equipped?[equipped]:[];
 if(itemMode)for(const ghost of game.ghosts){
  if(ghost.captured||ghost.mode==='hidden'||ghost.mode==='idle')continue;
  const info=Haunting.byId[ghost.id],match=pack.some(i=>i.id===ghost.id);
  const disguised=['furniture','disguise','lure'].includes(ghost.mode);
  if(match&&ghost.boundUntil>game.time)consider(ghost,'capture',1.62,'Capture '+info.name);
  else if(match)consider(ghost,'stun',disguised?1.82:info.reach,disguised?'Expose mimic with seal camera':'Bind '+info.name+' with '+info.tool);
  const canBind=match&&dist(p,ghost)<=(disguised?1.82:info.reach);
  if(!canBind){const options=Haunting.defendOptions(pack,ghost,game.time);
   for(const d of options){const old=best;consider(ghost,'defense',d.reach,'Use '+d.name,{defenseId:d.id});if(best!==old)break}
   if(!disguised&&!options.some(d=>dist(p,ghost)<=d.reach)&&pack.some(i=>i.id==='salt')&&ghost.until<=game.time&&!(ghost.defendUntil>game.time))consider(ghost,'salt',2.25,'Throw ward salt');
  }
 }
 if(itemMode){if(best)return best;const target=Mansion.targetInteraction({...p,pitch:pitch||0},a,game.interactions||{});if(equipped?.key&&target&&!target.codeLock&&Mansion.isLocked(target,game.interactions)&&Mansion.keyRequirement(target,game.interactions)===(equipped.sealFor||equipped.keyTier||'basic'))return {target,kind:'object',text:'Unlock '+target.label};return null;}
 const small=sceneryAction(p,game,a,pitch||0);
 if(small)return small;
 const powered=game.ghosts.every(ghost=>ghost.captured);
 consider(exit,powered?'exit':'locked',1.62,powered?'Open exit':'Capture every creature to unlock the exit');
 if(best&&best.kind!=='locked')return best;
 const wardrobes=Mansion.cover[floor].filter(c=>c.kind==='wardrobe'&&!Object.values(game.players).some(other=>other!==p&&other.hidden?.id===c.id));
 const wardrobe=wardrobes.filter(c=>{const m=c.model,front=m.rotation===Math.PI?1:-1,dx=m.x-p.x,dy=m.y-p.y,d=Math.hypot(dx,dy);return (p.y-m.y)*front>.30&&d<1.55&&Mansion.aimVolume(p,a,pitch||0,{x:m.x,y:m.y,z:1.15,half:[.67,.30,1.15]})!==null&&ray(p.x,p.y,Math.atan2(dy,dx),floor).d>=d-.15}).sort((a,b)=>dist(p,a.model)-dist(p,b.model))[0];
 if(wardrobe){const seen=game.ghosts.some(g=>Haunting.notices(g,p,game.time));return {target:wardrobe,kind:seen?'seen':'hide',text:seen?'A creature can see you':'Hide in wardrobe'};}
 const target=Mansion.targetInteraction({...p,pitch:pitch||0},a,game.interactions||{});
 if(target){const locked=Mansion.isLocked(target,game.interactions);if(locked&&target.codeLock)return {target,kind:'locked',text:'Aim at a keypad number'};const seal=game.interactions?.['seal:'+target.id],label=seal?Haunting.sealSymbols[seal][0]+' seal chest':target.label;const required=Mansion.keyRequirement(target,game.interactions),canUnlock=locked&&(target.kind==='container'||target.atticLock)&&equipped?.key&&(equipped.sealFor||equipped.keyTier||'basic')===required;return {target,kind:locked?'locked':'object',text:locked?(canUnlock?'F | Unlock '+label:seal?'Requires '+Haunting.sealSymbols[seal][0]+' seal key':'Requires '+(required==='attic'?'attic key':required==='ornate'?'ornate chest key':'basic storage key')):(Mansion.isOpen(target,game.interactions)?'Close ':'Open ')+label};}
 const visible=game.ghosts.some(g=>Haunting.notices(g,p,game.time));
 const labels={bed:'Hide under bed',wardrobe:'Hide in wardrobe',curtain:'Hide behind curtain',desk:'Hide under desk',bath:'Hide in bathtub'};
 for(const cover of Mansion.cover[floor]){
  if(cover.kind==='wardrobe'||cover.kind==='desk')continue;
  if(Object.values(game.players).some(other=>other!==p&&other.hidden?.id===cover.id))continue;
  consider(cover,visible?'seen':'hide',1.03,visible?'A creature can see you':labels[cover.kind]);
 }

 return best;
}

function useTarget(p,game,id,itemMode=false,slot=selectedSlot){
 const hit=interaction(p,game,p.a,id,p.pitch,itemMode,slot);
 if(!hit)return;
 if(['lift','setDown','putBack'].includes(hit.kind)){
  const lifting=hit.kind==='lift',o=lifting?hit.target:Mansion.loose[p.carry];
  if(lifting)p.carry=o.id;
  else{
   if(hit.kind==='setDown')(game.placed??={})[p.carry]=hit.place;
   delete p.carry;
  }
  Haunting.emit(game,['cup','flask','plate','pitcher','goblet'].includes(o.model)?'jar':'pickup',p,lifting?'lift':'drop');
  return;
 }
 if(hit.kind==='safeKey'){
  if(p.safeId!==hit.target.id){p.safeId=hit.target.id;p.safeEntry='';}p.safeEntry=p.safeEntry||'';
  if(hit.key==='clear'){p.safeEntry='';p.safeFeedback='';return;}
  if(hit.key!=='enter'&&p.safeEntry.length<4)p.safeEntry+=hit.key;
  if(p.safeEntry.length===4){const code=p.safeEntry,result=Haunting.trySafeCode(game,p,code);p.safeFeedback=result;p.safeFeedbackUntil=game.time+1.6;p.safeEntry='';}
  return;
 }
 if(hit.kind==='object'){
  const changes=game.interactions||(game.interactions={});
  const required=Mansion.keyRequirement(hit.target,changes),selected=chosenItem(game,id,slot),key=itemMode&&selected?.key&&(selected.sealFor||selected.keyTier||'basic')===required?selected:null;const result=Mansion.useInteraction(p,p.a,changes,[...Object.values(game.players),...game.ghosts],key?required:false);if(result?.unlocked&&key)key.spent=true;
  if(result&&!result.locked&&!result.occupied){const target=hit.target;if(result.open&&target.kind==='container')for(const item of game.items)if(item.containerId===target.id)item.revealed=true;const cue=target.kind==='door'?'door':target.kind==='window'?'window':['desk','nightstand'].includes(target.prop?.type)?'drawer':'cupboard';Haunting.emit(game,cue,target,result.open?'open':'close',result.unlocked&&key?{actor:id,item:key.id,kind:'key'}:null);}
  return;
 }
 if(hit.kind==='unhide'){
  const {entry,kind}=p.hidden;
  if(!Mansion.survivorClear(p,entry.x,entry.y,entry.floor,Object.values(game.players)))return;
  if(kind==='wardrobe'&&p.hidden.inside){p.hidden.exitPeek=p.hidden.peek||0;p.hidden.exitAt=game.time;Haunting.emit(game,'door',p,'wardrobe');return;}
  Object.assign(p,entry,{hidden:null,vx:0,vy:0});
  Haunting.emit(game,['curtain','bath'].includes(kind)?'curtain':'hide',p,kind);
  return;
 }
 if(hit.kind==='hide'){
  const {target}=hit,inside=target.inside,entry={x:p.x,y:p.y,floor:p.floor};
  if(!Mansion.survivorClear(p,inside.x,inside.y,floorOf(p),Object.values(game.players)))return;
  p.hidden={id:target.id,kind:target.kind,z:inside.z,yaw:inside.yaw,entry};
  if(target.kind==='wardrobe'){Object.assign(p.hidden,{inside,startedAt:game.time});Haunting.emit(game,'door',p,'wardrobe');}
  else{p.x=inside.x;p.y=inside.y;}p.vx=p.vy=p.pace=0;
  Haunting.emit(game,['curtain','bath'].includes(target.kind)?'curtain':'hide',p,target.kind);
  return;
 }
 if(hit.kind==='exit'){p.escaped=true;Haunting.emit(game,'door',exit);return}
 Haunting.use(game,p,id,hit);
}
function tick(dt){if(!state||state.done)return;Mansion.setInteractions(state.interactions||{});state.tick++;state.time+=dt;
 for(const [i,m] of members.entries())if(!state.players[m.id])state.players[m.id]=newSurvivor(m,i);
 for(const id of Object.keys(state.players))if(!members.some(m=>m.id===id)&&id!==session.id){
  for(const item of state.items)if(item.owner===id&&!item.spent){delete item.owner;delete item.inventorySlot;}
  delete state.players[id];lastUse.delete(id);lastItemUse.delete(id);lastDrop.delete(id);forgetLure(id);
 }
 for(const [id,p] of Object.entries(state.players)){
 const inp=id===session.id?localInput:inputs[id]&&performance.now()-inputs[id].stamp<650?inputs[id]:{a:p.a,f:0,s:0,run:false};
 if(inp.seq)p.ack=inp.seq;
 const using=inp.use>(lastUse.get(id)||0);if(using)lastUse.set(id,inp.use);
 const itemUsing=inp.itemUse>(lastItemUse.get(id)||0),dropping=inp.drop>(lastDrop.get(id)||0);if(itemUsing)lastItemUse.set(id,inp.itemUse);if(dropping)lastDrop.set(id,inp.drop);
 if(p.escaped||p.dead||p.down>0)delete p.carry;
 if(p.escaped||p.dead)continue;
 if(p.down>0){
  p.pace=p.vx=p.vy=0;p.down-=dt;
  if(p.down<=0){
   p.down=0;p.grace=state.time+3.1;
   if(!p.stagger){
    Object.assign(p,safeSurvivorSpawn(p,p.color,Object.values(state.players)),{crouching:false,crouchEye:Mansion.EYE,hidden:null});delete p.stairId;p.stairCooldown=0;p.stairFlash=.55;
    if(id===session.id){localAngle=p.a;viewPitch=0}
   }
   p.stagger=false;
  }
  continue;
 }
 const hidePose=Mansion.updateWardrobePeek(p.hidden,state.time,inp.f>.2,dt);
 if(hidePose){
  if(hidePose.transition&&!Mansion.survivorClear(p,hidePose.x,hidePose.y,floorOf(p),Object.values(state.players))){if(hidePose.exiting)p.hidden.exitAt+=dt;else p.hidden.startedAt+=dt;p.pace=p.vx=p.vy=0;continue;}
  p.x=hidePose.x;p.y=hidePose.y;p.vx=p.vy=0;p.pace=hidePose.transition?1.35:0;p.phase=((p.phase||0)+p.pace*dt*4)%(Math.PI*2);p.a=Mansion.wardrobeLookYaw(p.hidden,hidePose,inp.a);p.pitch=clamp(inp.pitch||0,-(.12+.65*hidePose.lean),.12+.65*hidePose.lean);p.noise=inp.noise||0;
  if(hidePose.exiting&&hidePose.finished){p.hidden=null;p.pace=0;if(id===session.id)localAngle=p.a;}
  else if(using)useTarget(p,state,id);continue;
 }
 move(p,inp,dt);
 if(using)useTarget(p,state,id);
 if(itemUsing)useTarget(p,state,id,true,inp.itemUseSlot);
 if(dropping)Haunting.dropItem(state,p,id,inp.dropSlot,inp.toss);
 }
 Haunting.advance(state,dt,{has:id=>performance.now()-(lureClips.get(id)?.time??-Infinity)<60000,play:sendLure});
 if(Object.values(state.players).length&&Object.values(state.players).every(p=>p.escaped||p.dead)){
  state.done=true;publishMotion();showEnd();
 }
}
function ray(px,py,aa,f=0){return Mansion.ray(px,py,aa,f,state?.interactions||null)}
let depthCache=new Float32Array(0);
const monsterMeshes=new Map();
function monsterGeometry(t,monster){
 const phase=monster.id==='watcher'&&monster.mode==='stone'?0:Math.floor(t*12)/12;
 const key=monster.type+':'+phase+':'+monster.mode;
 let entry=monsterMeshes.get(monster.id);
 if(entry?.key!==key){
  const mesh=SurvivorArt.creature(monster.type||0,phase*(monster.id==='mimic'?8.4:5));
  entry={key,mesh};monsterMeshes.set(monster.id,entry);
 }
 return entry.mesh;
}
// A curtain conceals a physical body rather than deleting it; normal depth
// testing still occludes it behind fabric. Keep closed wardrobes hidden.
function survivorModelVisible(p,t){return !p.escaped&&!p.dead&&(!p.hidden||['desk','curtain'].includes(p.hidden.kind)||Mansion.wardrobePose(p.hidden,t)?.transition||(p.hidden.peek||0)>.04)}
function drawWorld(p,a,t,flash,now,dt){
 const f=floorOf(p),round=state?.round??0;
 if(f!==viewFloor||round!==viewRound||Math.hypot(p.x-viewX,p.y-viewY)>.65){
  viewFloor=f;viewRound=round;viewX=p.x;viewY=p.y;viewPhase=0;viewPace=0;
 }
 const follow=hosting?1:1-Math.exp(-dt*50);
 viewX+=(p.x-viewX)*follow;viewY+=(p.y-viewY)*follow;
 const hidePose=Mansion.wardrobePose(p.hidden,t);
 const position=hidePose?{x:hidePose.cameraX,y:hidePose.cameraY}:open(viewX,viewY,f)?{x:viewX,y:viewY}:p;
 // Fixed eye height and pitch: no head bob or sprint shake.
 const camera={...position,f,yaw:hidePose?Mansion.wardrobeLookYaw(p.hidden,hidePose,a):a,pitch:hidePose?clamp(viewPitch,-(.12+.65*hidePose.lean),.12+.65*hidePose.lean):active?viewPitch:-.045,fov:fieldOfView,z:hidePose?.z??(p.hidden&&p.hidden.kind!=='desk'?p.hidden.z:undefined)??((p.down?.58:p.crouchEye??Mansion.EYE)+Mansion.stairElevation({...p,x:position.x}))};
 const players=[],items=[],visibleFloors=[f,...Mansion.nearFlights(position.x,position.y,f,13).map(s=>s.low===f?s.high:s.low)];
 const baseZ=o=>(floorOf(o)-f)*Mansion.HEIGHT+Mansion.stairElevation(o);
 if(state){
  for(const [id,body] of Object.entries(state.players))if(id!==session?.id&&body!==p&&survivorModelVisible(body,t)&&visibleFloors.includes(floorOf(body))){
   const old=!hosting&&previousState?.round===round?previousState.players[id]:null;
   const m=clamp((now-lastSnap)/snapInterval,0,1);
   const blend=old&&floorOf(old)===floorOf(body)&&dist(body,old)<.9?m:1;
   players.push({...body,baseZ:baseZ(body),x:blend===1?body.x:old.x+(body.x-old.x)*blend,
    y:blend===1?body.y:old.y+(body.y-old.y)*blend,look:body.look||{p:body.color%6},labelColor:PALETTE[body.color%6]});
  }
  for(const item of state.items)if(!item.owner&&!item.spent&&(!item.containerId||item.revealed&&Mansion.isOpen(item.containerId,state.interactions||{}))&&floorOf(item)===f)items.push(Mansion.inFlight(state,item));else if(!item.owner&&!item.spent&&item.caseSlot!==undefined&&floorOf(item)===f)items.push({...item,displayBehindGlass:true});
 }
 const ghosts=state?.ghosts.filter(g=>!g.captured&&g.mode!=='hidden'&&visibleFloors.includes(floorOf(g))).map(g=>{
  const prev=!hosting&&previousState?.round===round&&previousState.ghosts.find(o=>o.id===g.id);
  const blend=prev&&dist(prev,g)<1.5?clamp((now-lastSnap)/snapInterval,0,1):1;
  return {...g,baseZ:baseZ(g),x:blend===1?g.x:prev.x+(g.x-prev.x)*blend,y:blend===1?g.y:prev.y+(g.y-prev.y)*blend};
 })||[];
 // Reflect the local survivor using the same model, outfit and current pose as peers.
 // Keep this separate from the normal first-person scene and its camera.
 const mirrorSelf=active&&survivorModelVisible(p,t)?
  {...p,a:camera.yaw,baseZ:baseZ(p),look:p.look||appearance}:null;
 const usableView=active&&!gameMenu&&!p.dead&&!p.down&&!p.escaped&&!p.hidden,heldActivation=usableView&&p.carry==null?Haunting.itemActivation(state,session?.id):null;
 const scene=worldRenderer.render(camera,t,flash,{players,items,ghosts,mirrorSelf,loose:state?Mansion.looseIn(state,true):[],heldItem:usableView?(Mansion.loose[p.carry]||heldActivation?.item||chosenItem(state,session?.id)):null,heldActivation,heldLook:p.look||appearance,
  ghostMesh:ghost=>monsterGeometry(t,ghost),bodies:state?.players,roundSeed:state?.round??0,safeEntry:p.safeEntry||'',safeFeedback:p.safeFeedbackUntil>state?.time?p.safeFeedback:'',safeHover:Mansion.safeKeyAt({...p,pitch:viewPitch},camera.yaw,state?.interactions||{}),
  powered:!!state?.ghosts.every(g=>g.captured),exit:f===0?exit:null,interactions:state?.interactions||{},drawerJunk:state?.drawerJunk||{}});
 if(!scene)return false;
 recordSightings(ghosts,position,f,camera.z,scene);
 ctx.clearRect(0,0,cv.width,cv.height);ctx.textAlign='center';
 for(const label of scene.labels){
  const {x,y,depth}=scene.project(label.x,label.y,label.z);
  if(depth<.5||depth>15||x<8||x>cv.width-8||y<8||y>cv.height-8)continue;
  const dx=label.x-position.x,dy=label.y-position.y,d=Math.hypot(dx,dy);
  if(floorOf(label)!==f||Mansion.stairFlight(label)||ray(position.x,position.y,Math.atan2(dy,dx),f).d<d-.05||Mansion.obstructed({...position,floor:f},label,camera.z,label.z))continue;
  ctx.globalAlpha=clamp(1.12-depth*.052,0,1);
  ctx.font='600 '+Math.round(clamp(scene.F/depth*.15,9,15))+'px system-ui';
  ctx.fillStyle=label.color;ctx.strokeStyle='#111318';ctx.lineWidth=2;
  ctx.strokeText(label.text,x,y);ctx.fillText(label.text,x,y);
 }
 ctx.globalAlpha=1;
 if(Mansion.isExterior(p)){const w=cv.width,h=cv.height;ctx.strokeStyle='rgba(166,197,222,.24)';ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<80;i++){const x=((i*173.42+now*.055)%w),y=((i*91.75+now*.31)%h);ctx.moveTo(x,y);ctx.lineTo(x-5,y+17)}ctx.stroke()}
 if(p.hidden){
  const w=cv.width,h=cv.height,shade=ctx.createRadialGradient(w/2,h*.57,h*.10,w/2,h*.5,w*.54);
  shade.addColorStop(0,'#0a0b0c00');shade.addColorStop(1,'#08090bc9');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
 }
 return true;
}

const matchMotion=matchMedia('(prefers-reduced-motion: reduce)');
function draw(dt){const w=cv.width,h=cv.height;let p=localBody();const now=performance.now(),t=state?.time??now/1000;if(!p)p={x:23.5,y:69.6,floor:0,a:-Math.PI/2+Math.sin(now/9000)*.105};
 if(p.dead)p=Object.values(state.players).find(other=>!other.dead&&!other.escaped)||p;
 const hiding=p.hidden?.id??null;
 if(hiding!==viewHide){viewHide=hiding;viewRound=null;if(hiding){localAngle=p.hidden.yaw;viewPitch=0}}
 const peek=Mansion.wardrobePose(p.hidden,t),rawYaw=active?localAngle:p.a,a=peek?Mansion.wardrobeLookYaw(p.hidden,peek,rawYaw):rawYaw,pos=peek?{...p,x:peek.cameraX,y:peek.cameraY}:p,floor=floorOf(p),flash=Mansion.lightning(t);
 if(worldRenderer){
  try{if(drawWorld(p,rawYaw,t,flash,now,dt))return}catch(e){console.warn('Using the compatibility renderer',e)}
  worldRenderer=null;resize();return;
 }
 const outside=Mansion.isExterior(pos),FOV=fieldOfView*Math.PI/180,F=Mansion.focal(w,outside,fieldOfView),half=h*(outside?.61:.5)+Math.tan(active?viewPitch:0)*F,eye=(p.hidden&&p.hidden.kind!=='desk'?p.hidden.z:undefined)??((p.crouchEye??Mansion.EYE)+Mansion.stairElevation(p)),wallHeight=Mansion.HEIGHT;Mansion.surfaces(ctx,w,h,pos,a,t,flash,half,eye,fieldOfView);
 if(depthCache.length!==w)depthCache=new Float32Array(w);const depths=depthCache,step=2,flicker=state?.ghosts.some(g=>!g.captured&&g.mode==='hunt'&&dist(pos,g)<3)?(.80+.13*Math.sin(now/55)):1;
 for(let x=0;x<w;x+=step){const q=(x-w/2)/(w/2),angle=a+Math.atan(q*Math.tan(FOV/2)),r=ray(pos.x,pos.y,angle,floor),z=Math.max(.035,r.d*Math.cos(angle-a));depths[x]=depths[x+1]=z;const scale=F/z,wh=scale*wallHeight,top=half-scale*(wallHeight-eye);Mansion.wall(ctx,x,step,top,wh,r,z,q,t,flash,flicker)}
 const ownWardrobe=peek&&Mansion.cover[floor].find(c=>c.id===p.hidden.id)?.model;
 const objs=Mansion.decor[floor].filter(o=>o!==ownWardrobe&&Mansion.isPresent(o,state?.interactions)).map(o=>({...o,kind:'decor',viewX:pos.x,viewY:pos.y}));
 for(const stair of Mansion.stairs[floor])objs.push({...stair,kind:'stairs',w:1.85,h:1.83});
 if(state){
  for(const o of Mansion.looseIn(state,true))if(o.floor===floor)objs.push({...o,kind:'decor',type:['plate','book','fork','knife','block'].includes(o.model)?'crate':'vase',lift:o.z,w:.19,h:.16});
  for(const [id,o] of Object.entries(state.players))if(id!==session?.id&&o!==p&&survivorModelVisible(o,t)&&floorOf(o)===floor)objs.push({...o,kind:'player'});
  for(const item of state.items.map(o=>Mansion.inFlight(state,o)))if(!item.owner&&!item.spent&&(!item.containerId||item.revealed&&Mansion.isOpen(item.containerId,state.interactions||{}))&&floorOf(item)===floor)objs.push({...item,...Mansion.itemPose(item),lift:Mansion.itemPose(item).base,kind:'fuse'});
  if(floor===floorOf(exit))objs.push({...exit,kind:'exit',open:state.ghosts.every(g=>g.captured)});
  for(const ghost of state.ghosts)if(!ghost.captured&&ghost.mode!=='hidden'&&floorOf(ghost)===floor){
   const copy=state.players[ghost.copy];
   if(ghost.mode==='furniture')objs.push({...ghost,kind:'decor',type:'clock',w:.61,h:2.15});
   else if(copy&&(ghost.mode==='disguise'||ghost.mode==='lure'))objs.push({...copy,...ghost,kind:'player',phase:t*7});
   else objs.push({...ghost,kind:'monster'});
  }
 }
 for(const o of objs){const dx=o.x-pos.x,dy=o.y-pos.y,theta=norm(Math.atan2(dy,dx)-a);o.z=Math.hypot(dx,dy)*Math.cos(theta);o.theta=theta}
 for(const o of objs.filter(o=>o.z>.09&&o.z<36&&Math.abs(o.theta)<1.02).sort((a,b)=>b.z-a.z)){
  const x=w/2+Math.tan(o.theta)/Math.tan(FOV/2)*w/2,size=F/o.z,base=half+size*eye,d=depths[clamp(Math.floor(x),0,w-1)];
  if(o.kind==='decor'||o.kind==='stairs'){Mansion.drawProp(ctx,o,x,base,size,o.z,depths,w,t,flash);continue}
  if(o.z>d+.15)continue;
  const sw=size*(o.kind==='fuse'?.27:o.kind==='exit'?1.24:.56),sh=size*(o.kind==='fuse'?.34:o.kind==='exit'?2.45:1.9),y=base-sh;
  ctx.save();ctx.globalAlpha=clamp(1/(1+o.z*.07),.34,1);
  if(o.kind==='fuse'){
   // Brass fuse cartridge in a worn floor pedestal, golden glint and legible marker.
   ctx.fillStyle='#473127';ctx.fillRect(x-sw*.62,base-sh*.22,sw*1.24,sh*.22);ctx.shadowColor='#ffd16e';ctx.shadowBlur=9;
   ctx.fillStyle='#d8b973';ctx.fillRect(x-sw*.42,y,sw*.84,sh*.71);ctx.shadowBlur=0;ctx.fillStyle='#5a3e25';ctx.fillRect(x-sw*.32,y+sh*.16,sw*.64,sh*.32);ctx.fillStyle='#fbdb8b';ctx.fillRect(x-sw*.21,y+sh*.24,sw*.42,sh*.10);
   if(sw>9){ctx.font=Math.max(8,Math.min(13,sw*.52))+'px system-ui';ctx.textAlign='center';ctx.fillStyle='#ffe09b';ctx.fillText(o.name,x,y-5)}
  }else if(o.kind==='exit'){
   ctx.fillStyle='#24170f';ctx.fillRect(x-sw*.53,y-sw*.07,sw*1.06,sh+sw*.07);ctx.fillStyle=o.open?'#38513f':'#533125';ctx.fillRect(x-sw/2,y,sw,sh);
   ctx.strokeStyle='#9b7951';ctx.lineWidth=Math.max(1,sw*.028);ctx.strokeRect(x-sw*.42,y+sh*.06,sw*.84,sh*.86);
   ctx.strokeRect(x-sw*.34,y+sh*.15,sw*.27,sh*.55);ctx.strokeRect(x+sw*.07,y+sh*.15,sw*.27,sh*.55);ctx.fillStyle='#c5a978';ctx.beginPath();ctx.arc(x+sw*.07,y+sh*.64,Math.max(1,sw*.028),0,Math.PI*2);ctx.fill();
   ctx.fillStyle=o.open?'#bfe4ab':'#e6bc92';ctx.font=Math.max(8,Math.min(15,sw*.19))+'px system-ui';ctx.textAlign='center';ctx.fillText(o.open?'EXIT':'LOCKED',x,y+sh*.12)
  }else if(o.kind==='monster'){
   if(active&&!gameMenu&&o.minor&&y<h&&base>0&&x>0&&x<w&&o.z<16&&Haunting.sight(pos,o)&&!Mansion.obstructed(pos,o,eye,(o.height||0)+.6))discover(o);
   const monsterMesh=monsterGeometry(t,o);

   if(monsterMesh?.length){const yaw=norm(Math.atan2(pos.y-o.y,pos.x-o.x)-(o.a||0));SurvivorArt.render(ctx,monsterMesh,x,base-(o.height||0)*size,size*(o.minor?.655:.78),yaw,clamp(.66/(1+o.z*.10)+flash*.15,.19,.9),.035,false)}
   else{ctx.fillStyle='#120b0c';ctx.beginPath();ctx.ellipse(x,y+sh*.18,sw*.32,sh*.22,0,0,Math.PI*2);ctx.fill();ctx.fillRect(x-sw*.43,y+sh*.35,sw*.86,sh*.59);ctx.fillStyle='#dc765a';ctx.shadowColor='#ff4b2f';ctx.shadowBlur=9;ctx.fillRect(x-sw*.15,y+sh*.16,sw*.09,sh*.035);ctx.fillRect(x+sw*.06,y+sh*.16,sw*.09,sh*.035)}
  }else{
   const yaw=norm(Math.atan2(pos.y-o.y,pos.x-o.x)-(o.a||0)),pace=o.pace||0,phase=(o.phase||0)+(hosting?0:Math.min(.24,Math.max(0,(now-lastSnap)/1000))*pace*5),bodyScale=size*.89,look=o.look||{p:o.color%6},light=clamp(.85/(1+o.z*.115)+flash*.13,.27,.93);
   if(SurvivorArt.paintAvatar)SurvivorArt.paintAvatar(ctx,look,phase,pace,x,base,bodyScale,yaw,light);else SurvivorArt.render(ctx,SurvivorArt.humanoid(look,phase,pace,bodyScale>85?1:0),x,base,bodyScale,yaw,light,.035);
   ctx.font=Math.max(8,Math.min(16,sw*.34))+'px system-ui';ctx.textAlign='center';ctx.fillStyle=PALETTE[o.color%6];if(!o.hidden)ctx.fillText(o.name,x,base-bodyScale*1.89-4)
  }
  ctx.restore()
 }
 Mansion.dust(ctx,w,h,t,flash);
 const vign=ctx.createRadialGradient(w/2,h*.5,h*.07,w/2,h*.5,Math.max(w,h)*.66);vign.addColorStop(0,'rgba(0,0,0,0)');vign.addColorStop(.46,'rgba(0,0,0,.09)');vign.addColorStop(1,'rgba(0,0,0,.79)');ctx.fillStyle=vign;ctx.fillRect(0,0,w,h);
 if(peek){const slit=w*(.075+.98*peek.lean+.13*peek.door)*.63,edge=(w-slit)*.5;ctx.fillStyle='#100b08';ctx.fillRect(0,0,edge,h);ctx.fillRect(w-edge,0,edge,h);ctx.fillStyle='#3e2a20';ctx.fillRect(edge-4,0,4,h);ctx.fillRect(w-edge,0,4,h);}

}
function updateHud(){
 recordCaptures();
 if(!state||!session)return;
 updateVoice();
 const p=localBody();
 if(!p)return;
 const key=JSON.stringify(Object.entries(state.players).map(([id,m])=>[id,m.name,!!m.down,!!m.dead,!!m.escaped,floorOf(m)]));
 if(key!==rosterKey){
  rosterKey=key;
  const list=$('liveRoster');list.replaceChildren();
  for(const [id,m] of Object.entries(state.players)){
   const li=document.createElement('li');
   li.textContent=m.name+(id===session.id?' (you)':'')+(m.escaped?' · Safe':m.dead?' · Lost':m.down?' · Down':' · '+Mansion.floorName(floorOf(m)));
   li.className=m.escaped?'escaped':m.down||m.dead?'down':'';
   list.append(li);
  }
 }
 const count=state.ghosts.filter(g=>g.captured).length;
 $('captureCount').textContent=count+' / '+state.ghosts.length;
 $('objective').textContent=count===state.ghosts.length?'Return to courtyard exit':Mansion.themeAt(p.x,p.y,floorOf(p)).name;
 $('clock').textContent=Math.floor(state.time/60).toString().padStart(2,'0')+':'+Math.floor(state.time%60).toString().padStart(2,'0');
 $('teamCount').textContent=Object.keys(state.players).length+' / 6';
 $('connection').textContent=hosting?'HOST':direct(peers.get(session.host))?'DIRECT P2P':'RELAY';
 $('footer').textContent=gameMenu?'':serverStatus;
 updateMicMenu();
 updateInventory();
 const close=state.ghosts.some(g=>!g.captured&&['hunt','drop'].includes(g.mode)&&dist(p,g)<3.1);
 $('shade').classList.toggle('danger',close||p.down>0);
 const status=gameMenu?null:Haunting.visibility(p,state),visibilityBadge=$('shadowStatus');
 visibilityBadge.hidden=!status;
 if(status&&visibilityBadge.dataset.state!==status){
  visibilityBadge.dataset.state=status;
  const label={hidden:'Hidden',exposed:'Exposed',seen:'Seen by creature'}[status];
  visibilityBadge.setAttribute('aria-label',label);visibilityBadge.title=label;
 }
 const watching=p.dead?Object.values(state.players).find(o=>!o.dead&&!o.escaped):null;
 $('alert').textContent=gameMenu?'':p.dead?(watching?'Eliminated · Watching '+watching.name:'Eliminated'):
  p.down>0?(p.stagger?'Knocked down':'Injured · Returning to courtyard'):
  p.escaped?'Safe · Waiting for team':p.stairFlash>0?Mansion.floorName(floorOf(p)):'';
 const itemHit=gameMenu||p.down||p.dead||p.escaped?null:interaction(p,state,localAngle,session.id,viewPitch,true,selectedSlot);
 const hit=itemHit||(gameMenu||p.down||p.dead||p.escaped?null:interaction(p,state,localAngle,session.id,viewPitch));
 $('interactPrompt').hidden=!hit;$('interactPrompt').classList.toggle('safeKeyPrompt',hit?.kind==='safeKey');
 const available=hit&&!['locked','seen','full'].includes(hit.kind);
 $('interactPrompt').textContent=hit?(available&&!mobile?(itemHit?'F | ':'E | '):'')+hit.text:'';
 $('touchUse').disabled=!available||!!itemHit;$('touchItemUse').disabled=!itemHit;
 updateGameSound(p);
}
function drawModel(canvas,mesh,yaw,baseFactor=.93,scaleFactor=.43,light=1){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 c.clearRect(0,0,w,h);
 c.fillStyle='#0005';c.beginPath();c.ellipse(w*.5,h*baseFactor,w*.21,h*.045,0,0,Math.PI*2);c.fill();
 SurvivorArt.render(c,mesh,w/2,h*baseFactor,h*scaleFactor,yaw,light,.055);
}

let styleCategory='hair';
function refreshAppearance(){
 const p=SurvivorArt.presets[draftAppearance.p],root=$('styleGrid');
 $('selectedModel').textContent=p.name;
 for(const [i,b] of Array.from($('presetGrid').children).entries()){
  b.classList.toggle('selected',i===draftAppearance.p);b.setAttribute('aria-pressed',String(i===draftAppearance.p));
 }
 const tabs=document.querySelectorAll('[data-style]');
 for(const tab of tabs){const current=tab.dataset.style===styleCategory;tab.classList.toggle('selected',current);tab.setAttribute('aria-pressed',String(current))}
 const options={hair:SurvivorArt.hairNames[p.gender],shirt:p.gender==='Female'?SurvivorArt.shirts.map((v,i)=>i===4?['Fitted tank top',...v.slice(1)]:i===5?['Scoop-neck tank',...v.slice(1)]:v):SurvivorArt.shirts,pants:SurvivorArt.pants,shoes:SurvivorArt.shoes}[styleCategory];
 const part={hair:[4.4,2.36],shirt:[1.56,.99],pants:[.93,.72],shoes:[.84,1.36]}[styleCategory];
 const category=styleCategory;
 root.replaceChildren();
 for(const [i,option] of options.entries()){
  const name=Array.isArray(option)?option[0]:option,b=document.createElement('button'),c=document.createElement('canvas'),label=document.createElement('span');
  c.width=125;c.height=94;label.textContent=name;
  const look=SurvivorArt.look({...draftAppearance,[category]:i});
  b.append(c,label);root.append(b);
  b.classList.toggle('selected',draftAppearance[category]===i);b.setAttribute('aria-pressed',String(draftAppearance[category]===i));
  b.onclick=()=>{
   draftAppearance=look;
   for(const choice of root.children){choice.classList.toggle('selected',choice===b);choice.setAttribute('aria-pressed',String(choice===b))}
  };


  SurvivorArt.render(c.getContext('2d'),SurvivorArt.humanoid(look),c.width/2,c.height*part[0],c.height*part[1],.32,1.19,.035,false);
 }
}

function openAppearance(){
 draftAppearance={...appearance};previewMode=0;previewYaw=.4;styleCategory='hair';
 const root=$('presetGrid');root.replaceChildren();
 for(const [i,p] of SurvivorArt.presets.entries()){
  const b=document.createElement('button'),c=document.createElement('canvas'),label=document.createElement('span');
  c.width=92;c.height=100;label.textContent=p.name;b.append(c,label);
  b.onclick=()=>{draftAppearance=SurvivorArt.initial(i);refreshAppearance()};
  root.append(b);drawModel(c,SurvivorArt.humanoid(SurvivorArt.initial(i)),.32);
 }
 refreshAppearance();show('appearance');
}
$('characterMenu').onclick=openAppearance;
$('characterBack').onclick=()=>{draftAppearance=null;show('menu')};
$('characterDone').onclick=()=>{
 appearance=SurvivorArt.look(draftAppearance);
 try{localStorage.setItem('blackout.look.v1',JSON.stringify(appearance))}catch{}
 $('characterMenu').textContent='Survivor · '+SurvivorArt.presets[appearance.p].name;
 draftAppearance=null;show('menu');
};
for(const tab of document.querySelectorAll('[data-style]'))tab.onclick=()=>{if(draftAppearance){styleCategory=tab.dataset.style;refreshAppearance()}};
for(const el of document.querySelectorAll('[data-motion]'))el.onclick=()=>{previewMode=Number(el.dataset.motion);for(const b of document.querySelectorAll('[data-motion]'))b.classList.toggle('selected',b===el)};
$('modelView').onpointerdown=e=>{previewDrag=e.clientX;$('modelView').setPointerCapture(e.pointerId)};$('modelView').onpointermove=e=>{if(previewDrag!==null){previewYaw+= (e.clientX-previewDrag)*.012;previewDrag=e.clientX}};$('modelView').onpointerup=$('modelView').onpointercancel=()=>previewDrag=null;
const seenThreats=new Set();
try{
 const found=JSON.parse(localStorage.getItem('blackout.sightings.v1')||'[]');
 if(Array.isArray(found))for(const id of found)seenThreats.add(id);
}catch{}
function discover(g){
 if(!g.minor||seenThreats.has(g.id))return;
 seenThreats.add(g.id);
 try{localStorage.setItem('blackout.sightings.v1',JSON.stringify([...seenThreats]))}catch{}
}
function recordCaptures(){
 for(const g of state.ghosts)if(g.captured&&g.owner===session?.id)discover(g);
}
function recordSightings(ghosts,pos,f,eye,scene){
 if(!active||gameMenu||!session||state.players[session.id]?.dead)return;
 for(const g of ghosts){
  if(!g.minor||seenThreats.has(g.id)||floorOf(g)!==f||g.captured||g.mode==='hidden')continue;
  const z=(g.height||0)+(g.id==='rattle'?.32:.88);
  const pt=scene.project(g.x,g.y,z);
  if(pt.depth<=0||pt.depth>16||pt.x<0||pt.x>cv.width||pt.y<0||pt.y>cv.height)continue;
  if(Haunting.sight({...pos,floor:f},g)&&!Mansion.obstructed({...pos,floor:f},g,eye,z))discover(g);
 }
}
let gallery=[],selectedCreature=null,galleryYaw=.27,creatureDrag=null,lastGallery=-Infinity;
function showCreatures(){
 gallery=[...Haunting.definitions,...Haunting.minor.filter(d=>seenThreats.has(d.id))];
 $('discoveryCount').textContent=(gallery.length-Haunting.definitions.length)+' / '+Haunting.minor.length;
 $('discoverHint').hidden=gallery.length>Haunting.definitions.length;
 for(const d of Haunting.minor)$('entry-'+d.id).hidden=!seenThreats.has(d.id);
 toggleComparison(false);show('creatures');
 for(const d of gallery){
  const btn=$('entry-'+d.id);
  btn.onclick=()=>selectCreature(d);
  previewCreature(d,0,.28);
 }
 selectCreature(Haunting.definitions[0]);
}
function selectCreature(d){
 selectedCreature=d;galleryYaw=.25;
 for(const entry of gallery)$('entry-'+entry.id).setAttribute('aria-pressed',String(entry===d));
 $('specimen').textContent=d.name;
 $('creatureNote').textContent=$('entry-'+d.id).dataset.note;
 $('sealTool').textContent=d.tool;
}
function previewCreature(d,time,yaw,large=false){
 const mesh=monsterGeometry(time,{id:d.id,type:d.rig,mode:'hunt'});
 const low=d.id==='crawler'||d.id==='rattle';
 const scale=low?.59:d.id==='ember'?.47:.423;
 drawModel($(large?'specimenCanvas':'study-'+d.id),mesh,yaw,low?.72:.93,scale,1.37);
}
let comparing=false,comparePair=[],modelClock=0,playingModels=true;
function toggleComparison(enabled){
 comparing=enabled;
 $('singleGuide').hidden=enabled;$('comparison').hidden=!enabled;
 $('compareMode').textContent=enabled?'All creatures':'Compare models';
 if(!enabled)return;
 const other=gallery.find(d=>d.id===(selectedCreature.id==='whisper'?'drifter':'whisper')&&d!==selectedCreature)||gallery.find(d=>d!==selectedCreature);
 comparePair=selectedCreature.id==='drifter'?[other,selectedCreature]:[selectedCreature,other];
 for(let side=0;side<2;side++){
  const root=$('choices'+side);root.replaceChildren();
  const select=d=>{
   comparePair[side]=d;
   $('modelName'+side).textContent=d.name;
   $('modelType'+side).textContent=d.minor?'Lesser threat':'Sealable creature';
   for(const button of root.children)button.setAttribute('aria-pressed',String(button.dataset.id===d.id));
  };
  for(const d of gallery){
   const button=document.createElement('button');
   button.textContent=d.name.replace(/^The /,'');button.dataset.id=d.id;button.onclick=()=>select(d);root.append(button);
  }
  select(comparePair[side]);
 }
}
$('compareMode').onclick=()=>toggleComparison(!comparing);
$('modelFront').onclick=()=>galleryYaw=0;
$('modelSide').onclick=()=>galleryYaw=Math.PI/2;
$('modelMotion').onclick=()=>{playingModels=!playingModels;$('modelMotion').textContent=playingModels?'Pause':'Play'};
function paintGuide(now){
 if(playingModels||!comparing)modelClock+=Math.min(.12,(now-lastGallery)/1000);
 lastGallery=now;
 if(!comparing){previewCreature(selectedCreature,modelClock,galleryYaw,true);return}
 const zoom=Number($('modelZoom').value);
 comparePair.forEach((d,i)=>{
  const scale=zoom*(d.minor&&!$('modelScale').checked?.84:1);
  const mesh=monsterGeometry(modelClock,{id:d.id,type:d.rig,mode:'hunt'});
  const base=d.rig===2||d.rig===6?.69:.93;
  drawModel($('compareCanvas'+i),mesh,galleryYaw,base+(scale-1)*.55,.431*scale,1.35);
 });
}
for(const id of ['specimenCanvas','compareCanvas0','compareCanvas1']){
 const canvas=$(id);
 canvas.onpointerdown=e=>{creatureDrag=e.clientX;canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(creatureDrag!==null){galleryYaw+=(e.clientX-creatureDrag)*.014;creatureDrag=e.clientX}};
 canvas.onpointerup=canvas.onpointercancel=()=>{creatureDrag=null};
}
$('creatureMenu').onclick=showCreatures;$('creatureBack').onclick=()=>show('menu');
let lastShowcase=-Infinity;function showcase(now){if(now-lastShowcase<41)return;lastShowcase=now;if(draftAppearance&&$('appearance').style.display==='grid'){const pace=previewMode===0?0:previewMode===1?2.35:4.35,phase=now/1000*(previewMode===2?11:previewMode===1?6:1);drawModel($('modelView'),SurvivorArt.humanoid(draftAppearance,phase,pace),previewYaw,.93,.49,1.35)}if($('creatures').style.display==='grid'&&selectedCreature&&now-lastGallery>=65){paintGuide(now)}}
function simulationSteps(seconds){const elapsed=clamp(seconds,0,.50),n=Math.max(1,Math.ceil(elapsed/(1/50)));return{elapsed,count:n,dt:elapsed/n}}
let last=performance.now(),lastDraw=-Infinity;
function frame(now,background=false){
 const actual=Math.max(0,(now-last)/1000),steps=simulationSteps(actual);last=now;
 frameAvg=frameAvg*.90+Math.min(actual*1000,200)*.10;
 if(active&&session){
  const old=localInput;
  localInput=getInput(Math.min(actual,.12));localInput.seq=++inputSerial;
  if(hosting&&!soloPaused())for(let i=0;i<steps.count;i++)tick(steps.dt);
  if(!hosting)guestFrame(localInput,Math.min(actual,.1));
  const changed=!hosting&&['f','s','run','crouch','use','itemUse','drop'].some(k=>old[k]!==localInput[k]);
  if(now-lastTx>=32||changed){
   lastTx=now;
   if(hosting)publishMotion();
   else sendPeer(peers.get(session.host),{type:'input',input:localInput});
  }
  if(!background)updateHud();
 }
 if(background)return;
 if((active&&!gameMenu)||now-lastDraw>=(gameMenu?95:66)){
  if(drawSamples>=10){
   if((drawAvg>23||frameAvg>45)&&sceneScale>(mobile?.55:.65)){sceneScale=Math.max(mobile?.54:.64,sceneScale*.90);resize();drawSamples=0}
   else if(drawSamples>=180&&drawAvg<9&&frameAvg<22&&sceneScale<.98){sceneScale=Math.min(1,sceneScale*1.10);resize();drawSamples=0}
  }
  const before=performance.now();draw(Math.min(actual,.12));const cost=performance.now()-before;lastDraw=now;
  drawAvg=drawSamples===0?cost:drawAvg*.87+cost*.13;drawSamples++;
 }
 showcase(now);requestAnimationFrame(frame)
}requestAnimationFrame(frame);
// Browsers suspend animation frames in background tabs. Keep the shared
// simulation and inputs ticking even while the host checks another window.
let backgroundClock;
function updateClock(){
 if(backgroundClock)clearInterval(backgroundClock);
 backgroundClock=document.hidden?setInterval(()=>{
  const now=performance.now();
  if(active&&session&&now-last>=24)frame(now,true);
 },33):null;
}
document.addEventListener('visibilitychange',updateClock);
updateClock();
