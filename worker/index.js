const MAX=6, TTL=35000, LIFE=7200000;
// GitHub project Pages share their owner origin; trust that exact HTTPS origin only.
const PAGES_ORIGIN='https://garlicghostgames.github.io';
const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers});
const err=(s,status=400)=>json({error:s},status);
const rnd=()=>crypto.randomUUID();
const codegen=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('');
const nameOf=v=>String(v||'Survivor').trim().slice(0,18)||'Survivor';
const safeObj=(v,max)=>{const s=JSON.stringify(v??{});if(s.length>max)throw Error('Payload too large');return s};
const parsed=s=>{try{return JSON.parse(s)}catch{return null}};
async function api(req,env,path){
 if(req.method!=='POST')return err('POST required',405);
 if(Number(req.headers.get('content-length')||0)>85000)return err('Request too large',413);
 let b;try{const t=await req.text();if(t.length>85000)return err('Request too large',413);b=JSON.parse(t)}catch{return err('Invalid request')}
 if(!b||typeof b!=='object')return err('Invalid request');
 const db=env.DB, now=Date.now(), cutoff=now-TTL, build=[5,6,7,8,9,10,11,12,13,14,15,16,17].includes(b.build)?b.build:4;
 if(path==='/api/list'){
 const rows=(await db.prepare("SELECT r.code,r.title,r.state,(SELECT count(*) FROM members m WHERE m.room=r.code AND m.seen>=?) AS players FROM rooms r WHERE public=1 AND seen>=? AND created>=? AND COALESCE(json_extract(state,'$.build'),4)=? ORDER BY seen DESC LIMIT 35").bind(cutoff,cutoff,now-LIFE,build).all()).results;
 return json({rooms:rows.map(x=>({room:x.code,title:x.title,players:x.players,active:!!parsed(x.state)?.players}))});
 }
 if(path==='/api/create'){
   const id=rnd(),token=rnd(),room=codegen();
   // Expired rooms and abandoned members are ephemeral.
   await db.batch([db.prepare('DELETE FROM members WHERE room IN (SELECT code FROM rooms WHERE seen<? OR created<?)').bind(cutoff,now-LIFE),db.prepare('DELETE FROM rooms WHERE seen<? OR created<?').bind(cutoff,now-LIFE),db.prepare('INSERT INTO rooms(code,host,created,seen,public,title,state) VALUES(?,?,?,?,?,?,?)').bind(room,id,now,now,b.public===true?1:0,nameOf(b.name)+"'s room",JSON.stringify({build})),db.prepare('INSERT INTO members(room,id,token,name,seen) VALUES(?,?,?,?,?)').bind(room,id,token,nameOf(b.name),now)]);
   return json({room,id,token,host:id,build});
 }
 const room=String(b.room||'').toUpperCase();
 if(!/^[A-Z2-9]{8}$/.test(room))return err('Enter a valid 8-character room code.');
 const r=await db.prepare('SELECT host,seen,created,state FROM rooms WHERE code=?').bind(room).first();
 if(!r||r.seen<cutoff||r.created<now-LIFE)return err('Room ended or not found.',404);
 const roomBuild=parsed(r.state)?.build??4;
 if(path==='/api/join'&&roomBuild!==build)return err('This room uses a different game version. Refresh and start a new room.',409);
 if(path==='/api/join'){
   const id=rnd(),token=rnd();
   const ins=await db.prepare('INSERT INTO members(room,id,token,name,seen) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM members WHERE room=? AND seen>=?) < ?').bind(room,id,token,nameOf(b.name),now,room,cutoff,MAX).run();
   if(!ins.meta.changes)return err('Room is full (6 players).',409);
   return json({room,id,token,host:r.host,build:roomBuild});
 }
 const id=String(b.id||''),token=String(b.token||'');
 const own=await db.prepare('SELECT id,seen FROM members WHERE room=? AND id=? AND token=?').bind(room,id,token).first();
 if(!own||own.seen<cutoff)return err('Connection expired; join again.',403);
 const host=id===r.host;
 if(path==='/api/leave'){
   if(host)await db.batch([db.prepare('DELETE FROM members WHERE room=?').bind(room),db.prepare('DELETE FROM rooms WHERE code=?').bind(room)]);
   else await db.prepare('DELETE FROM members WHERE room=? AND id=?').bind(room,id).run();
   return json({ok:true});
 }
 if(path!=='/api/sync')return err('Not found',404);
 let storedRevision;
 const writes=[db.prepare('UPDATE members SET seen=?, input=?, answer=CASE WHEN ?<>\'\' THEN ? ELSE answer END WHERE room=? AND id=?').bind(now,safeObj(b.input,512),String(b.answer||'').slice(0,12000),String(b.answer||'').slice(0,12000),room,id)];
 if(host){
   // Only merge motion into the exact stored room snapshot. On a mismatch
   // the acknowledgement requests a full replacement on the next poll.
   let snapshot=b.state;
   if(roomBuild>=16&&b.motion){
    const previous=parsed(r.state);
    if(previous?.round&&previous.round===b.motion.round&&previous.revision===b.motion.revision)
      snapshot={...previous,...b.motion};
   }
   const encoded=snapshot?safeObj({...snapshot,build:roomBuild},58000):'';
   if(snapshot)storedRevision=snapshot.revision;
   writes.push(db.prepare("UPDATE rooms SET seen=?,state=CASE WHEN ?<>'' THEN ? ELSE state END WHERE code=?").bind(now,encoded,encoded,room));
   if(b.offers&&typeof b.offers==='object')for(const [target,offer] of Object.entries(b.offers).slice(0,5))if(typeof offer==='string'&&offer.length<12000)writes.push(db.prepare('UPDATE members SET offer=? WHERE room=? AND id=? AND id<>?').bind(offer,room,target,id));
 }
 await db.batch(writes);
 const rows=(await db.prepare('SELECT id,name,input,offer,answer FROM members WHERE room=? AND seen>=? ORDER BY rowid').bind(room,cutoff).all()).results;
 const state=host?null:parsed(r.state);
 if(state&&roomBuild>=16&&state.round&&state.round===b.knownRound&&state.revision===b.knownRevision){
  delete state.items;delete state.drawerJunk;delete state.interactions;delete state.placed;
 }
 return json({host:r.host,storedRevision,members:rows.map(m=>({id:m.id,name:m.name,...(host?{input:parsed(m.input),answer:Array.isArray(b.connected)&&b.connected.includes(m.id)?undefined:m.answer}:m.id===id?{offer:b.connected===true?undefined:m.offer}:{})})),state});
}
export default {async fetch(req,env){
 const p=new URL(req.url).pathname;
 if(p.startsWith('/api/')){
  const origin=req.headers.get('Origin');
  const trustedPage=origin===PAGES_ORIGIN;
  // Keep the same-origin/no-origin behavior for the hosted site, local developer server,
  // and direct API calls; reject any other supplied Origin before touching room data.
  const done=response=>{response.headers.append('Vary','Origin');if(trustedPage)response.headers.set('Access-Control-Allow-Origin',PAGES_ORIGIN);return response};
  if(origin&&!trustedPage&&origin!==new URL(req.url).origin)return done(err('Origin not allowed',403));
  if(trustedPage&&req.method==='OPTIONS'){
   const requestedMethod=req.headers.get('Access-Control-Request-Method');
   const requestedHeaders=(req.headers.get('Access-Control-Request-Headers')||'').split(',').map(h=>h.trim().toLowerCase()).filter(Boolean);
   if(requestedMethod!=='POST'||requestedHeaders.some(h=>h!=='content-type'))return done(err('CORS preflight not allowed',403));
   return done(new Response(null,{status:204,headers:{'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600','Cache-Control':'no-store','Vary':'Access-Control-Request-Method, Access-Control-Request-Headers'}}));
  }
  try{return done(await api(req,env,p))}catch(e){console.error('room API error',e.message);return done(err('Room service unavailable. Try again.',503))}
 }
 if(p==='/health')return json({ok:true,capacity:MAX});
 const sound=p.match(/^\/sound\/(ambient|actions|creatures)\.mp3$/);
 if(sound&&SOUNDS[sound[1]]&&(req.method==='GET'||req.method==='HEAD')){
  const data=Uint8Array.from(atob(SOUNDS[sound[1]]),c=>c.charCodeAt(0));
  return new Response(req.method==='HEAD'?null:data,{headers:{'Content-Type':'audio/mpeg','Content-Length':String(data.length),'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
 }
 if(p!=='/'&&p!=='/index.html')return new Response('Not found',{status:404});
 return new Response(PAGE,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
}};
