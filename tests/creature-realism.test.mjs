import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../app/creature-realism.js',import.meta.url),'utf8')+'\nthis.art=CreatureRealism;',ctx);
const art=ctx.art;
const bounds=mesh=>{const vs=mesh.flatMap(p=>p.v);return [0,1,2].map(k=>[Math.min(...vs.map(v=>v[k])),Math.max(...vs.map(v=>v[k]))])};
test('creature model concepts feature detailed deterministic geometry and safe preview bounds',()=>{
 for(let i=0;i<8;i++){
  const a=art.creature(i,0.7),b=art.creature(i,0.7);
  assert.equal(JSON.stringify(a),JSON.stringify(b));
  assert.ok(a.length>1000&&a.length<3000);
  assert.ok(new Set(a.map(p=>p.c)).size>50);
  assert.ok(new Set(a.map(p=>p.m)).size>=3);
  for(const p of a){assert.match(p.c,/^#[0-9a-f]{6}$/);assert.ok(p.v.length>=3&&p.v.every(v=>v.length===3&&v.every(Number.isFinite)));if(p.n){assert.ok(p.n.every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...p.n)-1)<1e-5||Math.hypot(...p.n)<1e-5)}}
  const [[xmin,xmax],[ymin,ymax],[zmin,zmax]]=bounds(a);
  assert.ok(xmin>-.6&&xmax<.6);assert.ok(ymin>-.03&&ymax<(i===0?2.12:i===2?.85:i===4?2.1:i===6?1.10:1.99));
  assert.ok(ymax>(i===2||i===6?.66:i===5?1.59:1.75));assert.ok(zmin>-.6&&zmax<.85)
 }
});
test('all concepts move convincingly across phase without crossing ground/preview bounds',()=>{
 for(let i=0;i<8;i++)for(const p of [0,1.3,2.7,4,5,6.1]){
  const a=art.creature(i,p),b=art.creature(i,p+.2);assert.equal(a.length,b.length);
  const n=a.filter((face,j)=>face.v.some((v,k)=>v.some((x,l)=>Math.abs(x-b[j].v[k][l])>.004))).length;
  assert.ok(n>a.length*.14,'animation changes substantial articulated geometry');
  const [x,y,z]=bounds(a);assert.ok(y[0]>(i===1?0:-.03));assert.ok(x[0]>-.62&&x[1]<.62);assert.ok(z[0]>-.65&&z[1]<.85)
 }
})
