'use strict';

const BlackoutAudio=(()=>{
 const actions=['wood','stone','pickup','jar','bind','capture','door','stair','salt','thunder','clock','furniture'];
 const creatures=['hollow','whisper','watcher','mimic','crawler'];
 const clips=Object.fromEntries([
  ...actions.map((cue,i)=>[cue,['actions',i*2+.08,1.74]]),
  ...creatures.map((cue,i)=>[cue,['creatures',i*3+.09,2.58]]),
  ['wood',['actions',.10,.45]],['woodAlt',['actions',1.08,.45]],
  ['stone',['actions',2.11,.46]],['stoneAlt',['actions',3.11,.47]],
  ['defense-stun',['actions',31.09,1.09]],['defense-repel',['actions',35.11,.71]],['defense-disorient',['actions',8.08,.85]],['stair',['actions',14.10,1.87]],['door',['actions',12.08,1.35]],['drawer',['actions',22.10,.56]],['cupboard',['actions',10.08,.65]],['window',['actions',22.82,.56]],['clock',['actions',20.10,.35]],
  ['thunder',['actions',24.0,5.74]],
  ['bind-hollow',['actions',30.09,.53]],['bind-whisper',['actions',31.09,1.93]],
  ['bind-watcher',['actions',33.12,.65]],['bind-mimic',['actions',34.12,.70]],
  ['bind-crawler',['actions',35.11,1.51]],['hide',['actions',37.11,1.38]],['curtain',['actions',39.11,1.44]]
 ]);
 let context=null,buffers={},bed=null,bedGain=null;
 const heardVoice=new Map();

 async function prepare(ctx){
  if(!ctx||context===ctx)return;
  context=ctx;buffers={};
  const available=typeof GAME_SOUND_TRACKS==='undefined'?[]:GAME_SOUND_TRACKS;
  await Promise.all(available.map(async name=>{
   try{
    const res=await fetch((typeof GAME_SOUND_BASE==='undefined'?'/sound/':GAME_SOUND_BASE)+name+'.mp3');
    if(res.ok&&res.headers.get('Content-Type')?.startsWith('audio/')){
     const decoded=await ctx.decodeAudioData(await res.arrayBuffer());
     if(context===ctx)buffers[name]=decoded;
    }
   }catch{}
  }));
 }

 function ambience(gain){
  if(!context||!buffers.ambient)return;
  if(!bed){
   bed=context.createBufferSource();bed.buffer=buffers.ambient;bed.loop=true;
   bedGain=context.createGain();bedGain.gain.value=0;bed.connect(bedGain).connect(context.destination);bed.start();
  }
  bedGain.gain.setTargetAtTime(gain,context.currentTime,.8);
 }

 function spatial(listener,at,volume){
  if(!listener||!at)return {volume,pan:0,filter:20000};
  if(Mansion.floorOf(listener)!==Mansion.floorOf(at))return null;
  const range=Mansion.dist(listener,at);
  if(range>20)return null;
  const angle=Math.atan2(at.y-listener.y,at.x-listener.x);
  const occluded=range>.3&&(Mansion.ray(listener.x,listener.y,angle,at.floor).d<range-.065||
   Mansion.obstructed(listener,at,listener.hidden?.z??Mansion.EYE,at.height||1.1));
  return {volume:volume/(1+range*.23+range*range*.019)*(occluded?.38:1),
   pan:Math.sin(angle-listener.a)*Math.min(1,range),filter:occluded?820:12500};
 }

 function play(buffer,listener,at,volume,rate,offset=0,seconds,cutoff=20000){
  if(!context||context.state!=='running'||!buffer)return null;
  const route=spatial(listener,at,volume);
  if(!route||offset>=buffer.duration)return null;
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),pan=context.createStereoPanner();
  source.buffer=buffer;source.playbackRate.value=rate;
  filter.type='lowpass';filter.frequency.value=Math.min(route.filter,cutoff);
  const now=context.currentTime,length=Math.min(seconds??buffer.duration,buffer.duration-offset);
  const ends=now+length/rate;
  gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(route.volume,Math.min(ends,now+.008));
  gain.gain.setValueAtTime(route.volume,Math.max(now+.008,ends-.032));gain.gain.linearRampToValueAtTime(0,ends);
  pan.pan.value=route.pan;
  source.connect(filter).connect(gain).connect(pan).connect(context.destination);
  source.start(0,offset,length);
  return source;
 }

 function cue(name,listener,at,volume=.6,rate=1){
  if(name==='carpet'||name==='carpetAlt'){
   const alt=name==='carpetAlt';
   // Soft carpet thud: suppress the hard wood transient and add a little cloth contact.
   play(buffers.actions,listener,at,volume*.49,rate*.96,alt?1.08:.10,.36,430);
   play(buffers.actions,listener,at,volume*.25,rate*(alt?1.04:.99),alt?37.43:37.11,.23,1650);
   return;
  }
  const clip=clips[name]||clips[name==='caught'?'crawler':name==='bait'?'mimic':''];
  if(clip){const factor={door:2.6,drawer:1.32,cupboard:1.15,window:1.42}[name]||1;play(buffers[clip[0]],listener,at,volume,rate*factor,clip[1],clip[2]);}
 }

 async function voice(ctx,clip,listener,at,valid){
  if(!ctx||context!==ctx)return;
  try{
   const binary=Uint8Array.from(atob(clip.data),ch=>ch.charCodeAt(0));
   const decoded=await ctx.decodeAudioData(binary.buffer);
   if(!valid()||context!==ctx)return;
   const source=play(decoded,listener,at,.93,.98);
   if(source){
    const list=heardVoice.get(clip.owner)||new Set();
    list.add(source);heardVoice.set(clip.owner,list);
    source.onended=()=>{list.delete(source);if(!list.size)heardVoice.delete(clip.owner)};
   }
  }catch{}
 }

 function revoke(id){
  for(const source of heardVoice.get(id)||[]){try{source.stop()}catch{}}
  heardVoice.delete(id);
 }

 function stop(){
  if(bed){try{bed.stop()}catch{}}
  for(const owner of heardVoice.keys())revoke(owner);
  bed=null;bedGain=null;context=null;buffers={};
 }
 return {prepare,ambience,cue,voice,revoke,stop};
})();

const VoiceMeter=(()=>{
 let input=null,stream=null,context=null,analyser=null,sink=null,buffer=null,level=0;
 function reset(){input?.disconnect();analyser?.disconnect();sink?.disconnect();input=null;stream=null;context=null;analyser=null;sink=null;buffer=null;level=0}
 function read(ctx,source,enabled){
  if(!ctx||!source||!enabled){if(input)reset();return 0}
  if(context!==ctx||stream!==source){
   reset();context=ctx;stream=source;
   try{
    input=ctx.createMediaStreamSource(stream);analyser=ctx.createAnalyser();analyser.fftSize=1024;
    sink=ctx.createGain();sink.gain.value=0;
    input.connect(analyser).connect(sink).connect(ctx.destination);buffer=new Float32Array(analyser.fftSize);
   }catch{reset();return 0}
  }
  analyser.getFloatTimeDomainData(buffer);let sum=0;
  for(const value of buffer)sum+=value*value;
  const rms=Math.sqrt(sum/buffer.length);
  const strength=Math.max(0,Math.min(1,(rms-.025)/.095));
  level=Math.max(strength,level*.91);
  return Math.round(level*100)/100;
 }
 return {read,reset};
})();

const MimicRecorder=(()=>{
 const MIME=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'];
 let consent=false,analysis=null,micNode=null,sink=null,stream=null,recorder=null,sample=null,epoch=0,nextAt=0,lastTest=0;

 function reset(){
  epoch++;
  if(recorder?.state==='recording'){try{recorder.stop()}catch{}}
  recorder=null;
  micNode?.disconnect();analysis?.disconnect();sink?.disconnect();micNode=null;analysis=null;sink=null;stream=null;sample=null;
 }

 function set(value){consent=value;if(!value)reset()}

 function update(ctx,source,allowed,send){
  if(!consent||!source||!allowed||!ctx||ctx.state!=='running'||typeof MediaRecorder==='undefined'){
   if(analysis||recorder)reset();
   return;
  }
  if(source!==stream){
   reset();stream=source;
   micNode=ctx.createMediaStreamSource(source);analysis=ctx.createAnalyser();analysis.fftSize=512;
   sink=ctx.createGain();sink.gain.value=0;
   micNode.connect(analysis).connect(sink).connect(ctx.destination);sample=new Float32Array(analysis.fftSize);
  }
  const now=performance.now();
  if(recorder||now<nextAt||now-lastTest<105)return;
  lastTest=now;analysis.getFloatTimeDomainData(sample);
  let rms=0;
  for(const value of sample)rms+=value*value;
  if(rms/sample.length<.00058)return;
  const mimeType=MIME.find(type=>MediaRecorder.isTypeSupported(type));
  if(!mimeType)return;
  let capture;
  try{capture=new MediaRecorder(source,{mimeType,audioBitsPerSecond:24000})}catch{return}
  const generation=epoch,parts=[];
  recorder=capture;nextAt=now+12000;
  capture.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
  capture.onstop=async()=>{
   if(recorder===capture)recorder=null;
   if(!consent||generation!==epoch)return;
   const blob=new Blob(parts,{type:mimeType});
   if(blob.size<500||blob.size>19000)return;
   const bytes=new Uint8Array(await blob.arrayBuffer());
   if(consent&&generation===epoch)send({mime:mimeType,data:btoa(String.fromCharCode(...bytes))});
  };
  try{
   capture.start();
   setTimeout(()=>{if(capture.state==='recording')capture.stop()},2150);
  }catch{recorder=null}
 }

 function valid(clip){
  return clip&&MIME.includes(clip.mime)&&typeof clip.data==='string'&&clip.data.length>=650&&clip.data.length<=25400&&/^[A-Za-z0-9+/]+={0,2}$/.test(clip.data);
 }
 return {set,reset,update,valid,supported:()=>typeof MediaRecorder!=='undefined'&&MIME.some(x=>MediaRecorder.isTypeSupported(x))};
})();
