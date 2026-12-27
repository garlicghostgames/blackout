import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const c=vm.createContext({});
for(const n of ['characters','creature-realism','mansion','mansion-renderer','haunting'])vm.runInContext(readFileSync(new URL('../app/'+n+'.js',import.meta.url),'utf8'),c);
test('all collectible types use actual finite pickup geometry, with a supporting hand for all six survivor presets',()=>{
 const r=vm.runInContext(`(()=>{const unique=new Map;for(let n=0;n<160;n++)for(const i of Haunting.round().items){const k=JSON.stringify([i.model||i.id,i.keyTier,i.sealFor,i.cut,i.color]);unique.set(k,i)}let tested=0;for(const item of unique.values()){const original=MansionRenderer.itemGeometry(item).vertices;if(!original.length||original.some(x=>!Number.isFinite(x)))return false;for(let i=0;i<6;i++){const hand=MansionRenderer.heldMesh(item,SurvivorArt.initial(i)).vertices;if(hand.length<=original.length||hand.length%36||hand.some(x=>!Number.isFinite(x)))return false;}tested++}return tested>=45})()`,c);
 assert.equal(r,true);
});
test('all movable household objects have finite world and hand geometry',()=>{
 assert.equal(vm.runInContext(`(()=>{
  const seen=new Set();
  for(const o of Mansion.loose){
   if(seen.has(o.model))continue;
   seen.add(o.model);
   for(const mesh of [MansionRenderer.itemGeometry(o),MansionRenderer.heldMesh(o,SurvivorArt.initial(0))])
    if(!mesh.vertices.length||mesh.vertices.some(x=>!Number.isFinite(x)))return o.model;
  }
  return seen.size>=15;
 })()`,c),true);
});

test('held objects keep the forearm crossing the bottom of the view for each survivor',()=>{
 assert.equal(vm.runInContext(`(()=>{
  for(const model of ['flask','plate','book','goblet']){
   const item=Mansion.loose.find(o=>o.model===model);
   for(let i=0;i<6;i++){
    const mesh=MansionRenderer.heldMesh(item,SurvivorArt.initial(i)),v=mesh.vertices;
    for(const fov of [70,90,110]){
     const focal=Mansion.focal(1280,false,fov),depth=.68;
     const screen=k=>[(.146*1280*depth+focal*v[k])/(depth+v[k+1])+640,360+(.157*720*depth-focal*v[k+2])/(depth+v[k+1])];
     let bottom=false;
     for(let k=mesh.itemVertexCount*12;k<v.length;k+=36){
      const tri=[screen(k),screen(k+12),screen(k+24)];
      if(tri.some(([x,y])=>y<720&&x>=1280))return 'side '+model;
      if(tri.some(([x,y])=>y<720)&&tri.some(([x,y])=>y>=720))bottom=true;
     }
     if(!bottom)return 'bottom '+model;
    }
   }
  }
  return true;
 })()`,c),true);
});
