import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Script} from 'node:vm';
import worker from '../dist/server/index.js';
import {buildPages,PAGES_API_BASE} from '../scripts/build-pages.mjs';

test('Pages serves the full assembled Blackout client, correct API origin, and local sound assets',async()=>{
 const output=mkdtempSync(join(tmpdir(),'blackout-pages-test-'));
 try{
  buildPages(output);
  const page=readFileSync(join(output,'index.html'),'utf8');
  const hosted=await (await worker.fetch(new Request(PAGES_API_BASE+'/'),{})).text();
  assert.match(page,/BLACKOUT/);assert.match(page,/RTCPeerConnection/);assert.match(page,/Public lobbies/);assert.doesNotMatch(page,/\/\*GAME_JS\*\//);
  assert.match(page,/const GAME_API_BASE = "https:\/\/blackout\.arcanezinnia128\.chatgpt\.site";/);
  assert.match(page,/const GAME_SOUND_BASE = "\.\/sound\/";/);
  assert.doesNotMatch(hosted,/const GAME_API_BASE = "/);
  // Compare game logic exactly, not just the menu text, to catch generator drift.
  assert.equal(page.replace(/const GAME_API_BASE = .*;\nconst GAME_SOUND_BASE = .*;\n/,''),hosted);
  const script=page.match(/<script>([\s\S]*?)<\/script>/)?.[1];assert.ok(script);assert.doesNotThrow(()=>new Script(script));
  assert.match(script,/invite=new URL\(location.href\)/);assert.match(script,/invite\.searchParams\.set\('room',session\.room\)/);
  assert.match(script,/fetch\(apiEndpoint\(action\)/);assert.match(script,/fetch\(apiEndpoint\('leave'\),\{[^}]*headers:[^}]*\},credentials:'omit',keepalive:true/);
  for(const name of ['ambient','actions','creatures'])assert.deepEqual(readFileSync(join(output,'sound',name+'.mp3')),readFileSync(new URL('../app/sound/'+name+'.mp3',import.meta.url)));
  assert.equal(readFileSync(join(output,'.nojekyll'),'utf8'),'');
 }finally{rmSync(output,{recursive:true,force:true});}
});
