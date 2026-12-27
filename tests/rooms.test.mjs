import { DatabaseSync } from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../drizzle/0000_rooms.sql',import.meta.url),'utf8'));
const D1={prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:db.prepare(sql).run(...args)})}}}},batch:async writes=>{for(const w of writes)await w.run()}};
async function call(action,data={}){const res=await worker.fetch(new Request('https://example.com/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}),{DB:D1});return [res.status,await res.json()]}
test('public and private rooms, six memberships, authenticated state and signaling, departure',async()=>{
 const [c,h]=await call('create',{name:'Host',public:true});assert.equal(c,200);const [,p]=await call('create',{name:'Private'});const [,l]=await call('list');assert.equal(l.rooms.length,1);assert.equal(l.rooms[0].room,h.room);
 const guests=[];for(let i=0;i<5;i++){const [status,g]=await call('join',{room:h.room,name:'G'+i});assert.equal(status,200);guests.push(g)}
 assert.equal((await call('join',{room:h.room,name:'Overflow'}))[0],409);const [,list]=await call('list');assert.equal(list.rooms[0].players,6);
 const state={players:{[h.id]:{x:1,y:2}},fuses:[],monster:{x:3,y:4},tick:2};
 const [hs,roster]=await call('sync',{...h,offers:{[guests[0].id]:'offer'},state});assert.equal(hs,200);assert.equal(roster.members.length,6);assert.equal(roster.members.every(m=>!('token'in m)),true);
 const [gs,gstate]=await call('sync',{...guests[0],answer:'answer',input:{f:1},state:{bad:true}});assert.equal(gs,200);assert.deepEqual(gstate.state,{...state,build:4});assert.equal(gstate.members.find(m=>m.id===guests[0].id).offer,'offer');
 const [,hostRoster]=await call('sync',h);assert.deepEqual(hostRoster.members.find(m=>m.id===guests[0].id).input,{f:1});assert.equal(hostRoster.members.find(m=>m.id===guests[0].id).answer,'answer');
 assert.equal((await call('sync',{...h,token:'fake'}))[0],403);assert.equal((await call('leave',guests[0]))[0],200);assert.equal((await call('join',{room:h.room,name:'Replacement'}))[0],200);assert.equal((await call('leave',h))[0],200);assert.equal((await call('sync',guests[1]))[0],404);assert.equal((await call('list'))[1].rooms.length,0);await call('leave',p)
});
test('entry point returns full page and no public source secrets',async()=>{const res=await worker.fetch(new Request('https://example.com/'),{DB:D1});assert.equal(res.status,200);const html=await res.text();assert.match(html,/BLACKOUT/);assert.match(html,/RTCPeerConnection/);assert.match(html,/Public lobbies/);assert.doesNotMatch(html,/\/\*GAME_JS\*\//)});

test('active facility rooms remain compatible and cannot mix into mansion lobbies',async()=>{const [,old]=await call('create',{name:'Legacy',public:true});const [,modern]=await call('create',{name:'Mansion',public:true,build:5});assert.equal((await call('list'))[1].rooms[0].room,old.room);assert.equal((await call('list',{build:5}))[1].rooms[0].room,modern.room);assert.equal((await call('join',{room:modern.room}))[0],409);assert.equal((await call('join',{room:old.room,build:5}))[0],409);assert.equal((await call('join',{room:modern.room,build:5}))[0],200);await call('leave',old);await call('leave',modern)});

test('capture-game clients share a room version and relay interactions to the host',async()=>{
 const [,host]=await call('create',{name:'Host',public:true,build:8});
 assert.equal(host.build,8);
 assert.equal((await call('join',{room:host.room,build:7}))[0],409);
 assert.equal((await call('list',{build:8}))[1].rooms[0].room,host.room);
 const [status,guest]=await call('join',{room:host.room,build:8});
 assert.equal(status,200);
 await call('sync',{...guest,input:{f:0,a:1,pitch:.2,use:3}});
 const [,roster]=await call('sync',host);
 assert.equal(roster.members.find(m=>m.id===guest.id).input.use,3);
 await call('leave',host);
});

test('the Worker ships all three recorded sound assets with matching sizes',async()=>{
 for(const name of ['ambient','actions','creatures']){
  const sample=readFileSync(new URL(`../app/sound/${name}.mp3`,import.meta.url));
  const url=`https://example.com/sound/${name}.mp3`;
  const res=await worker.fetch(new Request(url),{DB:D1});
  assert.equal(res.status,200);
  assert.equal(res.headers.get('Content-Type'),'audio/mpeg');
  assert.deepEqual(Buffer.from(await res.arrayBuffer()),sample);
  const head=await worker.fetch(new Request(url,{method:'HEAD'}),{DB:D1});
  assert.equal(Number(head.headers.get('Content-Length')),sample.length);
  assert.equal((await head.arrayBuffer()).byteLength,0);
 }
});

 test('courtyard revision has separate lobby compatibility and synchronizes object states',async()=>{const [,h]=await call('create',{name:'Host9',public:true,build:9});assert.equal(h.build,9);assert.equal((await call('join',{room:h.room,build:8}))[0],409);const [code,g]=await call('join',{room:h.room,build:9});assert.equal(code,200);const state={players:{},interactions:{'door:0:22:45':true},ghosts:[],items:[]};assert.equal((await call('sync',{...h,state}))[0],200);assert.deepEqual((await call('sync',g))[1].state.interactions,state.interactions);await call('leave',h)});

test('changed mansion geometry is isolated from the old build',async()=>{const [,h]=await call('create',{name:'Host10',public:true,build:10});assert.equal(h.build,10);assert.equal((await call('join',{room:h.room,build:9}))[0],409);assert.equal((await call('join',{room:h.room,build:10}))[0],200);await call('leave',h)});
test('inventory revision isolates build 12 and relays inventory state',async()=>{const [,h]=await call('create',{name:'Host12',public:true,build:12});assert.equal(h.build,12);assert.equal((await call('join',{room:h.room,build:11}))[0],409);const [code,g]=await call('join',{room:h.room,build:12});assert.equal(code,200);const items=[{id:'artifact-2',inventorySlot:1,owner:g.id,spent:false}];assert.equal((await call('sync',{...h,state:{players:{},items}}))[0],200);assert.deepEqual((await call('sync',g))[1].state.items,items);await call('leave',g);await call('leave',h)});

test('furnished layout clients cannot join a previous collision map',async()=>{
 const [,host]=await call('create',{name:'Host13',public:true,build:13});
 assert.equal(host.build,13);
 assert.equal((await call('join',{room:host.room,build:12}))[0],409);
 const [code,guest]=await call('join',{room:host.room,build:13});
 assert.equal(code,200);
 await call('leave',guest);await call('leave',host);
});

test('compact bathroom maps stay separate from the old room layout',async()=>{
 const [,host]=await call('create',{name:'Host14',public:true,build:14});
 assert.equal(host.build,14);
 assert.equal((await call('join',{room:host.room,build:13}))[0],409);
 const [code,guest]=await call('join',{room:host.room,build:14});
 assert.equal(code,200);
 await call('leave',guest);await call('leave',host);
});

test('build 16 relay merges motion on matching revisions and resends changed or missing room data',async()=>{
 const [,host]=await call('create',{name:'Host16',build:16});
 assert.equal((await call('join',{room:host.room,build:15}))[0],409);
 const [,guest]=await call('join',{room:host.room,build:16});
 const snapshot={round:100,revision:1,items:[{id:'key'}],drawerJunk:{},interactions:{},placed:{},players:{a:{x:1}},tick:1};
 const [,ack]=await call('sync',{...host,state:snapshot});
 assert.equal(ack.storedRevision,1);
 const motion={round:100,revision:1,tick:2,players:{a:{x:2}}};
 await call('sync',{...host,motion});
 const [,part]=await call('sync',{...guest,knownRound:100,knownRevision:1});
 assert.equal(part.state.players.a.x,2);
 for(const key of ['items','drawerJunk','interactions','placed'])assert.ok(!(key in part.state));
 const [,bad]=await call('sync',{...host,motion:{...motion,revision:2,tick:9}});
 assert.equal(bad.storedRevision,undefined);
 const [,full]=await call('sync',guest);
 assert.equal(full.state.tick,2);
 assert.deepEqual(full.state.items,snapshot.items);
 await call('sync',{...host,state:{...snapshot,tick:3,revision:2,interactions:{case:true}}});
 const [,changed]=await call('sync',{...guest,knownRound:100,knownRevision:1});
 assert.equal(changed.state.interactions.case,true);
 assert.deepEqual(changed.state.items,snapshot.items);
 await call('leave',guest);await call('leave',host);
});

test('GitHub Pages exact-origin CORS permits only POST JSON preflight and authenticates mixed-origin peers',async()=>{
 const page='https://garlicghostgames.github.io',site='https://blackout.arcanezinnia128.chatgpt.site';
 const preflight=(origin,method='POST',requestHeaders='content-type')=>worker.fetch(new Request(site+'/api/sync',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':method,'Access-Control-Request-Headers':requestHeaders}}),{DB:D1});
 const allowed=await preflight(page);
 assert.equal(allowed.status,204);assert.equal(allowed.headers.get('Access-Control-Allow-Origin'),page);
 assert.equal(allowed.headers.get('Access-Control-Allow-Methods'),'POST');assert.equal(allowed.headers.get('Access-Control-Allow-Headers'),'Content-Type');
 assert.equal(allowed.headers.get('Access-Control-Allow-Credentials'),null);assert.match(allowed.headers.get('Vary'),/Origin/i);
 for(const origin of ['https://bad.example','https://garlicghostgames.github.io.evil.example','http://garlicghostgames.github.io','null']){
  const denied=await preflight(origin);assert.equal(denied.status,403);assert.equal(denied.headers.get('Access-Control-Allow-Origin'),null);
  const post=await worker.fetch(new Request(site+'/api/list',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'}),{DB:D1});
  assert.equal(post.status,403);assert.equal(post.headers.get('Access-Control-Allow-Origin'),null);
 }
 assert.equal((await preflight(page,'GET')).status,403);assert.equal((await preflight(page,'POST','authorization')).status,403);
 const request=async(action,origin,data={})=>{
  const response=await worker.fetch(new Request(site+'/api/'+action,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({build:17,...data})}),{DB:D1});
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin===page?page:null);
  assert.equal(response.headers.get('Access-Control-Allow-Credentials'),null);
  assert.match(response.headers.get('Vary'),/Origin/i);
  return [response.status,await response.json()];
 };
 const [created,host]=await request('create',page,{name:'Pages host',public:true});assert.equal(created,200);assert.equal(host.build,17);
 try{
  const [,list]=await request('list',page);assert.equal(list.rooms.some(room=>room.room===host.room),true);
  const [joined,guest]=await request('join',site,{name:'Hosted browser',room:host.room});assert.equal(joined,200);
  const offer=JSON.stringify({type:'offer',sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'});
  const answer=JSON.stringify({type:'answer',sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'});
  const [synced]=await request('sync',page,{...host,offers:{[guest.id]:offer},state:{round:101,revision:1,players:{}}});assert.equal(synced,200);
  const [gs,guestState]=await request('sync',site,{...guest,answer,input:{f:1}});assert.equal(gs,200);
  assert.equal(guestState.members.find(m=>m.id===guest.id).offer,offer);assert.equal(guestState.state.round,101);
  const [,readAnswers]=await request('sync',page,host);
  assert.equal(readAnswers.members.find(m=>m.id===guest.id).answer,answer);
  assert.equal(readAnswers.members.some(m=>'token'in m),false);
  assert.equal((await request('sync',page,{...guest,token:'invalid'}))[0],403);
  assert.equal((await request('leave',site,guest))[0],200);
 }finally{assert.equal((await request('leave',page,host))[0],200);}
 const [,h]=await request('create',site,{name:'Hosted browser',public:false});
 try{
  const [joined,g]=await request('join',page,{room:h.room,name:'Pages guest'});assert.equal(joined,200);
  assert.equal((await request('sync',page,g))[0],200);assert.equal((await request('leave',page,g))[0],200);
 }finally{assert.equal((await request('leave',site,h))[0],200);}
});
