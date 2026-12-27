'use strict';
/* Deterministic three-storey manor with a separate locked attic; 2.5D scene art is generated once and shared by every client. */
const createMansion=(layoutSeed=0)=>{
 const layoutRoll=(n)=>layoutSeed===0?0:((Math.imul(layoutSeed+17,2654435761)^Math.imul(n+13,1597334677))>>>0);
 const N=77,FLOORS=4,COURTYARD_END=74,HEIGHT=3.65,EYE=1.55,TAU=Math.PI*2;
 const maps=Array.from({length:FLOORS},()=>Array.from({length:N},()=>Array(N).fill(1)));
 const regions=Array.from({length:FLOORS},()=>Array.from({length:N},()=>Array(N).fill('hall')));
 const roomLists=Array.from({length:FLOORS},()=>[]);
 const interactives=[],interactiveById=new Map(),doorCells=Array.from({length:FLOORS},()=>new Map()),windowCells=Array.from({length:FLOORS},()=>new Map());
 const register=o=>{interactives.push(o);interactiveById.set(o.id,o);return o};
 const isOpen=(target,states)=>!!(target&&states?.[typeof target==='string'?target:target.id]);
 const isLocked=(target,states)=>!!((target?.locked||states?.["locked:"+target?.id])&&!states?.["unlocked:"+target.id]);
 const keyRequirement=(target,states={})=>target?.codeLock?'code':target?.atticLock?'attic':states?.['seal:'+target?.id]||(['trunk','displayCase'].includes(target?.prop?.type)?'ornate':'basic');
 const isPresent=(target,states)=>!states?.["absent:"+(target?.interactiveId??target?.id)];
 function addDoor(f,cells,axis,label){const x=cells.reduce((v,p)=>v+p[0]+.5,0)/cells.length,y=cells.reduce((v,p)=>v+p[1]+.5,0)/cells.length;const d=register({id:'door:'+f+':'+cells[0].join(':'),kind:'door',floor:f,x,y,axis,span:cells.length,cells,locked:false,label});for(const [xx,yy] of cells)doorCells[f].set(xx+','+yy,d);return d}
 let currentInteractions=null;
 const setInteractions=states=>{currentInteractions=states||null};
 const palettes={
 exterior:{name:"Front Courtyard",wall:[106,102,98],panel:[60,54,53],floor:[66,65,55],ceiling:[18,27,42],pattern:"gravel"},
 hall:{name:'Grand Hall',wall:[121,88,75],panel:[61,36,28],floor:[68,42,29],ceiling:[89,79,73],pattern:'wood'},
 foyer:{name:'Grand Foyer',wall:[139,108,85],panel:[61,37,30],floor:[90,80,72],ceiling:[108,96,84],pattern:'marble'},
 library:{name:'Library',wall:[96,104,87],panel:[53,32,24],floor:[63,40,28],ceiling:[82,75,65],pattern:'wood'},
 music:{name:'Music Room',wall:[126,91,102],panel:[64,38,35],floor:[75,49,34],ceiling:[107,87,89],pattern:'wood'},
 dining:{name:'Dining Room',wall:[123,73,63],panel:[69,38,27],floor:[76,45,27],ceiling:[106,79,69],pattern:'wood'},
 conservatory:{name:'Conservatory',wall:[92,116,105],panel:[52,64,48],floor:[76,89,77],ceiling:[85,102,94],pattern:'tile'},
 gallery:{name:'Portrait Gallery',wall:[116,98,81],panel:[61,36,27],floor:[76,45,31],ceiling:[105,88,76],pattern:'wood'},
 study:{name:'Study',wall:[88,104,111],panel:[47,34,28],floor:[60,40,32],ceiling:[79,78,77],pattern:'wood'},
 kitchen:{name:'Kitchen',wall:[118,111,96],panel:[63,51,43],floor:[77,76,70],ceiling:[101,94,82],pattern:'tile'},
 ballroom:{name:'Ballroom',wall:[145,120,102],panel:[74,44,33],floor:[95,64,40],ceiling:[117,105,96],pattern:'parquet'},
 bedroom:{name:'Guest Bedroom',wall:[117,91,111],panel:[65,40,35],floor:[74,49,35],ceiling:[95,83,95],pattern:'wood'},
 nursery:{name:'Nursery',wall:[114,119,110],panel:[69,49,42],floor:[71,50,36],ceiling:[100,96,89],pattern:'wood'},
 master:{name:'Master Bedroom',wall:[105,69,81],panel:[60,34,27],floor:[69,38,30],ceiling:[93,73,78],pattern:'wood'},
 bath:{name:'Bathing Room',wall:[90,111,113],panel:[56,70,70],floor:[81,93,91],ceiling:[92,104,102],pattern:'tile'},
 sitting:{name:'Drawing Room',wall:[112,107,77],panel:[64,46,27],floor:[69,44,30],ceiling:[101,91,71],pattern:'wood'},
 servants:{name:'Servants’ Quarters',wall:[99,88,81],panel:[58,39,32],floor:[65,49,36],ceiling:[89,80,73],pattern:'wood'},
 attic:{name:'Storage Room',wall:[100,79,63],panel:[58,37,25],floor:[66,42,27],ceiling:[85,74,65],pattern:'wood'},
 archive:{name:'Archive',wall:[88,92,83],panel:[52,36,28],floor:[68,44,32],ceiling:[80,76,65],pattern:'wood'},
 observatory:{name:'Observatory',wall:[81,98,116],panel:[43,45,52],floor:[65,63,58],ceiling:[76,86,99],pattern:'tile'},
 chapel:{name:'Private Chapel',wall:[109,101,92],panel:[50,38,31],floor:[77,72,62],ceiling:[91,87,79],pattern:'marble'}
 };
 const themes=[
  [['library','gallery'],['music','sitting'],['study','kitchen'],['sitting','ballroom']],
  [['master','bedroom'],['nursery','study'],['sitting','bedroom'],['bedroom','gallery']],
  [['archive','sitting'],['attic','servants'],['chapel','archive'],['servants','attic']]
 ];
 // Keep related room pairs together; swap their wings and compatible room functions.
 if(layoutSeed){
  if(layoutRoll(2)%2){for(const row of themes[0])row.reverse();}
  if(layoutRoll(3)%2)themes[0][1][themes[0][1].indexOf('music')]='sitting';
  if(layoutRoll(4)%2){for(const row of themes[1])row.reverse();}
  if(layoutRoll(5)%2){for(const row of themes[2])row.reverse();}
 }
 // Keep a dining room beside the kitchen in every layout.
 themes[0][1][themes[0][2].indexOf('kitchen')]='dining';
 function rect(f,x1,y1,x2,y2,region='hall'){
  for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){maps[f][y][x]=0;regions[f][y][x]=region}
 }
 // Each wing now has two broad end rooms and a pair of more compact,
 // interconnecting middle rooms. Vary the divider by floor and wing.
 for(let f=0;f<3;f++){
  rect(f,21,2,25,44);
  for(const y of [10,28])rect(f,2,y,44,y+2);
  for(let wing=0;wing<2;wing++){
   const x1=wing===0?2:28,x2=wing===0?18:44,sign=wing===0?1:-1;
   const divider=wing===0?9+(f+wing+layoutRoll(10+f*2+wing)%3)%3:37-(f+wing+layoutRoll(10+f*2+wing)%3)%3;
   const outer=wing===0?[x1,divider-1]:[divider+1,x2];
   const inner=wing===0?[divider+1,x2]:[x1,divider-1];
   const shapes=[[x1,x2,3,8],[...outer,14,26],[...inner,14,26],[x1,x2,32,42]];
   // Carve a compact ensuite out of the exterior end bay. Keep the
   // remainder as a furnished drawing room or guest bedroom.
   const suiteRow=f===0?3:0;
   const suite=themes[f][suiteRow][wing]===(f===1?'bedroom':'sitting');
   const partition=wing===0?7:39;
   if(suite)shapes[suiteRow][wing]=partition+sign;
   const rooms=shapes.map(([x1,x2,y1,y2],row)=>{
    const type=themes[f][row][wing],r={floor:f,x1,x2,y1,y2,type,name:palettes[type].name,wing,row};
    roomLists[f].push(r);rect(f,x1,y1,x2,y2,type);return r;
   });
   if(suite){
    const bx=wing===0?2:40,by=f===0?38:3;
    const bath={floor:f,x1:bx,x2:bx+4,y1:by,y2:by+(f===0?4:5),type:'bath',name:palettes.bath.name,wing,row:4};
    roomLists[f].push(bath);
    rect(f,bath.x1,by,bath.x2,bath.y2,'bath');
    const y=by+2;
    rect(f,partition,y,partition,y+1,'bath');
    addDoor(f,[[partition,y],[partition,y+1]],'y','Bathroom door');
    // The space beside the ground-floor partition is a reading alcove.
    if(f===0)rect(f,Math.min(bx,partition),32,Math.max(bx+4,partition),36,'sitting');
   }
   // A stepped partition creates an L-shaped alcove without narrowing the main route.
   const outerRoom=rooms[1],innerRoom=rooms[2],stepY=20+(f+wing+layoutRoll(30+f*2+wing)%2)%2;
   for(let y=stepY;y<=stepY+2;y++){
    rect(f,divider,y,divider,y,outerRoom.type);
    rect(f,divider+sign,y,divider+sign,y,outerRoom.type);
    maps[f][y][divider+sign*2]=1;regions[f][y][divider+sign*2]='hall';
   }
   for(const y of [stepY-1,stepY+3])for(const dx of [sign,sign*2]){maps[f][y][divider+dx]=1;regions[f][y][divider+dx]='hall'}
   outerRoom.annex={x1:Math.min(divider,divider+sign),x2:Math.max(divider,divider+sign),y1:stepY,y2:stepY+2};
   // Doorways from the side corridors, and interior links between the paired rooms.
   const sideDoor=(r,y)=>{
    const yy=Math.max(r.y1,Math.min(r.y2-1,y));
    if(wing===0){rect(f,19,yy,20,yy+1,r.type);addDoor(f,[[19,yy],[19,yy+1]],'y',r.name+' door')}
    else {rect(f,26,yy,27,yy+1,r.type);addDoor(f,[[27,yy],[27,yy+1]],'y',r.name+' door')}
   };
   const crossDoor=(r,y,x=Math.floor((r.x1+r.x2)/2))=>{rect(f,x,y,x+1,y,r.type);addDoor(f,[[x,y],[x+1,y]],'x',r.name+' door')};
   sideDoor(rooms[0],5);crossDoor(rooms[0],9,suite&&suiteRow===0?(wing===0?11:34):(wing===0?8:37));
   sideDoor(innerRoom,18+layoutRoll(50+f*2+wing)%3);
   crossDoor(outerRoom,13);crossDoor(innerRoom,13);
   crossDoor(outerRoom,27);crossDoor(innerRoom,27);
   const linkY=15+layoutRoll(70+f*2+wing)%2;
   rect(f,divider,linkY,divider,linkY+1,outerRoom.type);
   addDoor(f,[[divider,linkY],[divider,linkY+1]],'y',outerRoom.name+' / '+innerRoom.name+' connecting door');
   sideDoor(rooms[3],37);crossDoor(rooms[3],31,suite&&suiteRow===3?(wing===0?11:34):(wing===0?8:37));
  }
  if(f===0){rect(f,20,35,26,44,'foyer');rect(f,2,46,44,COURTYARD_END,'exterior');rect(f,22,45,24,45,'foyer');addDoor(f,[[22,45],[23,45],[24,45]],'x','Mansion entrance')}
 }
 // Separate attic above the second floor. The stair landing is outside
 // one locked doorway; the storage area has no alternate entrance.
 rect(3,2,9,19,13,'hall');
 rect(3,21,3,43,26,'attic');
 roomLists[3].push({floor:3,x1:21,x2:43,y1:3,y2:26,type:'attic',name:'Attic',wing:1,row:0});
 rect(3,20,11,20,12,'attic');
 const atticDoor=addDoor(3,[[20,11],[20,12]],'y','Attic door');
 atticDoor.locked=true;atticDoor.atticLock=true;
 const floorOf=p=>Number.isInteger(p?.floor)&&p.floor>=0&&p.floor<FLOORS?p.floor:0;
 const doorAt=(x,y,f=0)=>doorCells[f]?.get(Math.floor(x)+','+Math.floor(y))||null;
 const windowAt=(x,y,f=0)=>windowCells[f]?.get(Math.floor(x)+','+Math.floor(y))||null;
 const open=(x,y,f=0,states=null)=>maps[f]?.[Math.floor(y)]?.[Math.floor(x)]===0&&(!states||!doorAt(x,y,f)||isOpen(doorAt(x,y,f),states));

 const regionAt=(x,y,f=0)=>regions[f]?.[Math.floor(y)]?.[Math.floor(x)]||'hall';
 const themeAt=(x,y,f=0)=>palettes[regionAt(x,y,f)]||palettes.hall;
 const carpetAt=(x,y,f=0)=>x>=22.57&&x<=24.43&&y>=3&&y<42&&regionAt(x,y,f)==='hall';
 const footstepSurface=p=>stairFlight(p)?'wood':carpetAt(p.x,p.y,floorOf(p))?'carpet':['marble','tile','gravel'].includes(themeAt(p.x,p.y,floorOf(p)).pattern)?'stone':'wood';
 function hasWindow(x,y,hx,hy,f){
  if(f===3)return false;
  const side=hx===1&&x===2||hx===45&&x===44,horizontal=hy===2&&y===3||hy===43&&y===42||hy===45&&y===44;
  if(!side&&!horizontal)return false;
  const room=roomLists[f].find(r=>x>=r.x1&&x<=r.x2&&y>=r.y1&&y<=r.y2);
  if(!room){
   // One centered window at the end of each transverse hallway, no corner panes.
   if(side)return [11,20,29].includes(y);
   return hy===45&&(x===20||x===26);
  }
  const at=side?y:x,start=side?room.y1:room.x1,end=side?room.y2:room.x2;
  // A bathroom gets a single privacy window, centered on the clear exterior wall.
  if(room.type==='bath')return side&&at===Math.floor((start+end)/2);
  const margin=side?1:2;
  if(at<start+margin||at>end-margin)return false;
  const pos=at-start-margin,phase=pos%6;
  // Paired windows have one solid wall cell between their frames, then three solid cells before the next group.
  return phase===0||(phase===2&&((Math.floor(pos/6)+f+room.row+room.wing)%3!==2));
 }
 const exit={floor:0,x:23.5,y:43.65};
 const escapePoint={floor:0,x:23.5,y:74.76};
 const isExterior=p=>floorOf(p)===0&&regionAt(p.x,p.y,0)==='exterior';
 const wingBounds=roomLists.map(rooms=>({
  left:Math.min(...rooms.map(r=>r.x1)),right:Math.max(...rooms.map(r=>r.x2))+1,
  back:Math.min(...rooms.map(r=>r.y1)),front:Math.max(...rooms.map(r=>r.y2))+1
 }));
 function insideMansion(x,y,f){
  const wings=wingBounds[f];
  if(!wings||regionAt(x,y,f)==='exterior'||(f===exit.floor&&y>=exit.y))return false;
  // The wings include interior partitions. Open landings and the foyer extend beyond them.
  return open(x,y,f)||(x>=wings.left&&x<wings.right&&y>=wings.back&&y<wings.front);
 }
 function creatureInside(x,y,f){
  if(f===exit.floor&&y>=exit.y-.4)return false;
  return insideMansion(x-BODY_RADIUS,y,f)&&insideMansion(x+BODY_RADIUS,y,f)&&
   insideMansion(x,y-BODY_RADIUS,f)&&insideMansion(x,y+BODY_RADIUS,f);
 }
 const spawn=[[-1.5,-1.15],[0,-1.15],[1.5,-1.15],[-1.5,.3],[0,.3],[1.5,.3]].map(([x,y])=>({floor:0,x:23.5+x,y:70+y,a:-Math.PI/2}));
 const fuseSpots=[[0,6.5,5.5],[0,40.5,36.5],[1,40.5,6.5],[1,6.5,35.5],[2,40.5,25.5],[2,8.5,16.5]].map(([floor,x,y])=>({floor,x,y,found:false}));
 const monsterSpawn={floor:2,x:23.5,y:6.5};
 // True straight flights share a 7m long opening through the ceiling/floor.
 const stairs=Array.from({length:FLOORS},()=>[]),stairFlights=[];
 for(const [low,high,y] of [[0,1,11.5],[1,2,29.5],[2,3,11.5]])for(const [x0,x1] of (low===2?[[3,10]]:((low+layoutRoll(90)%2)%2===0?[[3,10]]:[[43,36]]))){
  const dir=Math.sign(x1-x0),id=stairFlights.length,length=Math.abs(x1-x0),width=1.56;
  const flight={id,low,high,x0,x1,y,dir,length,width,risers:21};
  stairFlights.push(flight);
  stairs[low].push({id,x:x0-dir*.5,y,floor:low,to:high,targetX:x1+dir*.5,direction:1});
  stairs[high].push({id,x:x1+dir*.5,y,floor:high,to:low,targetX:x0-dir*.5,direction:-1});
 }
 const stairU=(s,x)=>(x-s.x0)*s.dir;
 const nearFlights=(x,y,f,range=13)=>stairFlights.filter(s=>(s.low===f||s.high===f)&&Math.hypot(x-Math.max(Math.min(s.x0,s.x1),Math.min(Math.max(s.x0,s.x1),x)),y-s.y)<range);
 const shaftAt=(x,y,f,pad=0)=>stairFlights.find(s=>(f===s.low||f===s.high)&&stairU(s,x)>-pad&&stairU(s,x)<s.length+pad&&Math.abs(y-s.y)<s.width/2+pad);
 const stairFlight=p=>Number.isInteger(p?.stairId)?stairFlights[p.stairId]||null:null;
 const stairElevation=p=>{const s=stairFlight(p);return s?HEIGHT*Math.max(0,Math.min(1,stairU(s,p.x)/s.length))-(floorOf(p)-s.low)*HEIGHT:0};
 function stairStep(p,dt){
  let s=stairFlight(p),x=p.x+(p.vx||0)*dt,y=p.y+(p.vy||0)*dt,f=floorOf(p);
  if(!s){
   s=stairFlights.find(s=>{
    if(Math.abs(y-s.y)>s.width/2-.17)return false;
    const u0=stairU(s,p.x),u1=stairU(s,x);
    return f===s.low&&u0<=0&&u1>0||f===s.high&&u0>=s.length&&u1<s.length;
   });
   if(!s)return false;
   p.stairId=s.id;
  }
  const edge=s.width/2-.17,clamped=Math.max(s.y-edge,Math.min(s.y+edge,y));
  if(Math.abs(clamped-y)>.00001)p.vy=0;
  p.x=x;p.y=clamped;
  const u=stairU(s,x);
  if(u<=0||u>=s.length){
   p.floor=u<=0?s.low:s.high;delete p.stairId;
  }
  return true;
 }
 const floorName=f=>['Ground floor','First floor','Second floor','Attic'][f]||'Ground floor';
 const hash=(x,y,s=0)=>{let n=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,2147483647);n=Math.imul(n^(n>>>13),1274126177);return (n^(n>>>16))>>>0};
 const nrand=(x,y,s=0)=>(hash(x,y,s)&65535)/65535;
 // Same visible window positions as the WebGL renderer.
 for(let f=0;f<FLOORS;f++)for(let y=2;y<=44;y++)for(let x=2;x<=44;x++){
  if(!open(x+.5,y+.5,f))continue;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const hx=x+dx,hy=y+dy;
   if(open(hx+.5,hy+.5,f)||!hasWindow(x,y,hx,hy,f)||windowAt(hx+.5,hy+.5,f))continue;
   const o=register({id:'window:'+f+':'+hx+':'+hy,kind:'window',floor:f,x:hx+.5,y:hy+.5,wallX:x,wallY:y,dx,dy,locked:hash(hx,hy,f+29)%6===0,label:'Window'});
   windowCells[f].set(hx+','+hy,o);
  }
 }
 const decor=Array.from({length:FLOORS},()=>[]),blocked=Array.from({length:FLOORS},()=>new Map());
 const props={
 console:{w:1.32,h:.86,r:.63},banquet:{w:3,h:1.32,r:1.5},range:{w:3.1,h:1.48,r:1.55},linen:{w:1.26,h:1.66,r:.63},
 pew:{w:2,h:1.04,r:1},packing:{w:1.52,h:1.4,r:.76},toys:{w:1.2,h:.69,r:.60},
 fern:{w:.86,h:1.22,r:.28},
 wastebasket:{w:.39,h:.37,r:.19},suitcase:{w:.63,h:.30,r:.31},
 displayCase:{w:.99,h:1.928,r:.46},bookshelf:{w:1.35,h:2.18,r:.42},cabinet:{w:1.06,h:1.28,r:.36},cupboard:{w:1.16,h:1.95,r:.4},trunk:{w:1.01,h:.73,r:.39},tree:{w:3.85,h:6.1,r:.38},wardrobe:{w:1.25,h:2.0,r:.43},bed:{w:1.55,h:1.15,r:.82},nightstand:{w:.55,h:.64,r:.29},coffeeTable:{w:1.18,h:.53,r:.46},table:{w:1.75,h:1.0,r:.5},chair:{w:.72,h:1.12,r:.25},settee:{w:1.85,h:1.16,r:.54},desk:{w:1.52,h:1.10,r:.46},clock:{w:.58,h:2.18,r:.28},statue:{w:.64,h:1.87,r:.28},vase:{w:.48,h:.91,r:.18},crate:{w:1.18,h:1.06,r:.44},fireplace:{w:1.58,h:1.47,r:.4},piano:{w:1.8,h:1.16,r:.5},tub:{w:1.86,h:2.08,r:.48},toilet:{w:.58,h:.82,r:.35},bathSink:{w:.85,h:2.02,r:.35},lantern:{w:.34,h:1.32,r:.13},chandelier:{w:1.45,h:.78,r:0,lift:2.6},web:{w:.9,h:.7,r:0,lift:2.65}
 };
 const footprints={console:[.66,.29],banquet:[1.5,.59],range:[1.55,.55],linen:[.63,.3],pew:[1,.33],packing:[.76,.5],toys:[.6,.4],suitcase:[.32,.22],wastebasket:[.19,.19],displayCase:[.495,.30],bookshelf:[.65,.25],cabinet:[.53,.25],cupboard:[.58,.27],trunk:[.45,.32],wardrobe:[.65,.28],bed:[.78,1.04],nightstand:[.28,.26],coffeeTable:[.61,.34],table:[.775,.35],
  chair:[.25,.245],settee:[.94,.41],desk:[.665,.31],clock:[.275,.20],statue:[.24,.235],
  crate:[.42,.36],fireplace:[.74,.52],piano:[.83,.32],tub:[.93,.45],toilet:[.32,.39],bathSink:[.43,.30]};
 const furniture={
 library:['bookshelf','bookshelf','desk','chair','clock','bookshelf','vase'],
 gallery:['statue','statue','vase','clock','settee','statue','chair'],
 music:['piano','chair','settee','vase','clock','chair'],
 study:['desk','chair','bookshelf','settee','cabinet','vase'],
 dining:['cabinet','clock','fireplace','vase'],
 kitchen:['cupboard','cabinet','cupboard','table'],
 conservatory:['vase','vase','table','chair','settee','vase'],
 ballroom:['settee','statue','clock','piano','settee','vase'],
 master:['bed','wardrobe','settee','clock','desk','chair'],
 bedroom:['bed','wardrobe','desk','vase','chair','clock'],
 nursery:['bed','wardrobe','chair','crate','settee','vase'],
 bath:['tub','toilet','bathSink'],
 sitting:['settee','chair','table','fireplace','clock','vase'],
 attic:['trunk','crate','wardrobe','trunk','clock','bookshelf','crate'],
 servants:['bed','wardrobe','crate','table','chair','vase'],
 archive:['bookshelf','bookshelf','desk','crate','bookshelf','chair'],
 observatory:['desk','chair','statue','vase','clock','bookshelf'],
 chapel:['statue','chair','chair','table','vase','lantern']
 };
 const pointDist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 // A desk's modeled drawers face local -Y. Choose the actual open room
 // side, not just a nominal wall label, before registering drawer targets.
 const drawerFront=o=>Math.cos(o.rotation||0)<0?1:-1;
 const deskApproach=(x,y,f,side)=>[-.38,0,.38].every(dx=>[.53,.83,1.12].every(d=>open(x+dx,y+side*d,f)));
 const deskFrontOccupied=(desk,x,y,w,d)=>Math.abs(x-desk.x)<.49+w&&(y-desk.y)*drawerFront(desk)>-.04-d&&(y-desk.y)*drawerFront(desk)<1.27+d;
 function addProp(f,x,y,type,seed=0,rotation=0){
  const spec=props[type];if(!spec||!open(x,y,f))return;
  if(type==='desk'){
   const intended=drawerFront({rotation});
   const facing=[intended,-intended].find(side=>deskApproach(x,y,f,side)&&!open(x,y-side*.64,f)&&!decor[f].some(other=>other.r&&deskFrontOccupied({x,y,rotation:side>0?Math.PI:0},other.x,other.y,other.footprint?.[0]??other.r,other.footprint?.[1]??other.r)));
   if(!facing)return;
   rotation=facing>0?Math.PI:0;
  }
  if(spec.r&&decor[f].some(desk=>desk.type==='desk'&&deskFrontOccupied(desk,x,y,footprints[type]?.[0]??spec.r,footprints[type]?.[1]??spec.r)))return;
  if(spec.r&&[...fuseSpots,...spawn,exit,...stairs[f]].some(p=>floorOf(p)===f&&pointDist({x,y},p)<spec.r+1.0))return;
  if(spec.r&&decor[f].some(p=>p.type==='wallSafe'&&Math.abs(x-p.x)<1.03+(footprints[type]?.[0]??spec.r)&&y>p.y-.45&&y<p.y+1.65+(footprints[type]?.[1]??spec.r)))return;
  if(spec.r&&decor[f].some(p=>p.r&&Math.abs(x-p.x)<(footprints[type]?.[0]??spec.r)+(p.footprint?.[0]??p.r)+.18&&Math.abs(y-p.y)<(footprints[type]?.[1]??spec.r)+(p.footprint?.[1]??p.r)+.18))return;
  if(spec.r&&type!=='tree'&&interactives.some(d=>d.floor===f&&d.kind==='door'&&Math.abs(d.x-x)<1.35+(footprints[type]?.[0]??spec.r)&&Math.abs(d.y-y)<1.30+(footprints[type]?.[1]??spec.r)))return;
  const footprint=footprints[type],rx=(footprint?.[0]??spec.r)+.17,ry=(footprint?.[1]??spec.r)+.17;
  const p={...spec,x,y,type,floor:f,seed,footprint,rotation};decor[f].push(p);
  if(type==='nightstand'){
   const count=2+hash(Math.round(x*100),Math.round(y*100),f+83)%2,base=.15,step=.185;
   p.h=base+count*step+.065;p.drawerIds=[];p.drawerCount=count;
   for(let i=0;i<count;i++){const id='drawer:'+f+':'+x+':'+y+':'+i,z=base+(count-i-.5)*step;
    p.drawerIds.push(id);register({id,kind:'container',floor:f,x,y,label:'Bedside drawer '+(i+1),locked:false,prop:p,drawerIndex:i,targetZ:z});}
   p.interactiveId=p.drawerIds[0];
  }else if(type==='desk'){
   const count=2+2*(hash(Math.round(x*100),Math.round(y*100),f+97)%2),columns=2,spacing=1.18/columns,sign=-drawerFront(p);
   p.drawerCount=count;p.drawerIds=[];
   for(let i=0;i<count;i++){const id='desk-drawer:'+f+':'+x+':'+y+':'+i,localX=(i%columns-(columns-1)/2)*spacing,row=Math.floor(i/columns);
    p.drawerIds.push(id);register({id,kind:'container',floor:f,x:x+localX*sign,y,label:'Desk drawer '+(i+1),locked:false,prop:p,drawerIndex:i,targetZ:.774-row*.185});}
   p.interactiveId=p.drawerIds[0];
  }else if(['cabinet','cupboard','crate','trunk','bathSink','displayCase'].includes(type)){
   const id='container:'+f+':'+x+':'+y,locked=type==='displayCase'?false:type==='trunk'?true:['wardrobe','desk','bathSink','crate'].includes(type)?false:hash(Math.round(x*10),Math.round(y*10),f+17)%6===0;
   p.interactiveId=id;register({id,kind:'container',floor:f,x,y,label:({displayCase:'Glass display case',crate:'Storage box',trunk:'Trunk',desk:'Desk drawer',nightstand:'Bedside drawer',bathSink:'Medicine cabinet mirror',cabinet:'Cabinet',cupboard:'Cupboard',wardrobe:'Wardrobe'})[type],locked,prop:p,targetZ:type==='displayCase'?1.21:undefined});
  }
  if(spec.r){for(let yy=Math.floor(y-ry);yy<=Math.floor(y+ry);yy++)for(let xx=Math.floor(x-rx);xx<=Math.floor(x+rx);xx++){
   const k=xx+','+yy;if(!blocked[f].has(k))blocked[f].set(k,[]);blocked[f].get(k).push(p);
  }}
  return p;
 }
 for(let f=0;f<FLOORS;f++){
  for(const r of roomLists[f]){
   const types=(furniture[r.type]||furniture.study).slice(),cx=(r.x1+r.x2+1)/2,cy=(r.y1+r.y2+1)/2;
   const placed=new Set(), seed=(i)=>hash(f,r.row,i+r.wing*13);
   const wall=(t,x,north,i)=>{const depth=footprints[t]?.[1]??props[t].r;const y=north?r.y1+depth+.09:r.y2+1-depth-.09;
    if(x-(footprints[t]?.[0]??props[t].r)<r.x1+.06||x+(footprints[t]?.[0]??props[t].r)>r.x2+.94)return false;
    // Place the back only against continuous partition (never across open doorways).
    if([-.35,0,.35].some(dx=>open(x+dx,north?r.y1-.25:r.y2+1.25,f)))return false;
    if(props[t].h>1.15&&interactives.some(o=>o.floor===f&&o.kind==='window'&&Math.abs(o.x-x)<(footprints[t]?.[0]??props[t].r)+.4&&Math.abs(o.y-y)<1.15))return false;
    return addProp(f,x,y,t,seed(i),north?Math.PI:0);
   };
   if(r.type==='bath'){
    const side=d=>r.wing?r.x2+1-d:r.x1+d;
    wall('tub',side(3.2),true,1);
    wall('toilet',side(.85),false,2);
    wall('bathSink',side(2.35),false,3);
    wall('linen',side(1.05),true,4);
    addProp(f,cx,cy,'chandelier',seed(5));
    addProp(f,side(.55),r.y1+1.59,'fern',seed(6));
    if(f===0){
     addProp(f,side(1.25),32.5,'bookshelf',7,Math.PI);
     addProp(f,side(3.25),32.5,'bookshelf',8,Math.PI);
     addProp(f,side(2.1),36.4,'settee',9);
     addProp(f,side(2.1),34.97,'coffeeTable',10);
     addProp(f,side(3),34.5,'chandelier',11);
    }
    continue;
   }
   const bedroom=types.includes('bed'),north=true,bedX=r.wing===0?r.x1+4.3:r.x2-3.3;
   if(bedroom){
    if(wall('bed',bedX,north,1)){
     placed.add('bed');wall('nightstand',bedX-1.34,north,2);wall('nightstand',bedX+1.34,north,3);
     if(wall('wardrobe',bedX+(r.wing===0?3.1:-3.1),north,4))placed.add('wardrobe');
    }
   }
   if(['sitting','music','ballroom','study','master','conservatory','gallery'].includes(r.type)){
    const x=r.wing===0?r.x1+2.8:r.x2-2.8,side=false,d=footprints.settee[1];
    if(wall('settee',x,side,8)){
     placed.add('settee');wall('nightstand',x-1.48,side,9);wall('nightstand',x+1.48,side,10);
     const y=r.y2+1-d-.09-1.43;if(y>r.y1+.8)addProp(f,x,y,'coffeeTable',seed(11));
    }
   }
   if(r.type==='kitchen'){
    const x=r.wing===0?r.x1+5.3:r.x2-4.3,y=r.y1+.5;
    if(wall('table',x,true,12)){placed.add('table');addProp(f,x,y+1.12,'chair',seed(13),Math.PI);placed.add('chair')}
   }
   const used=new Set();types.forEach((t,i)=>{
    if(placed.has(t))return;
    const candidates=[];for(let n=0;n<12;n++)for(const north of [i%2===0,i%2!==0]){
     const margin=t==='tub'?3.58:1.1; // Set the shower away from the window and its hiding curtain.
     const x=r.wing===0?r.x1+margin+n*1.24:r.x2+1-margin-n*1.24;candidates.push([x,north]);
    }
    for(const [x,north] of candidates){const key=x+':'+north;if(used.has(key))continue;if(wall(t,x,north,20+i)){used.add(key);break}}
   });
   addProp(f,cx,cy,'chandelier',seed(33));
   addProp(f,r.wing===0?r.x1+.48:r.x2+.5,r.y1+.55,'web',seed(34));
  }
  // Several viable wall recess candidates, but only one is active per round.
  let safeCandidates=0;
  for(const room of roomLists[f]){
   if(f===3||safeCandidates>=2||['bath','kitchen','nursery','servants'].includes(room.type))continue;
   for(let x=room.x1+1.5;x<room.x2-.7;x+=1){
    const y=room.y1+.19,art=Math.sin(Math.floor(x)*127.1+(room.y1+16)*311.7)*43758.5453;
    if(art-Math.floor(art)>.64||!open(x,y,f)||open(x,room.y1-.25,f))continue;
    if(decor[f].some(o=>o.r&&Math.abs(o.x-x)<1.0+(o.footprint?.[0]??o.r)&&o.y>y-.50&&o.y<y+1.70+(o.footprint?.[1]??o.r)))continue;
    if(interactives.some(o=>o.floor===f&&['door','window'].includes(o.kind)&&Math.abs(o.x-x)<1.72&&Math.abs(o.y-y)<1.35))continue;
    const id='wall-safe:'+f+':'+x+':'+y,p={type:'wallSafe',w:.74,h:.57,r:0,baseZ:1.03,x,y,floor:f,rotation:Math.PI,interactiveId:id,seed:hash(f,room.row,99+safeCandidates)};
    decor[f].push(p);register({id,kind:'container',floor:f,x,y,label:'Wall safe',locked:true,codeLock:true,prop:p,targetZ:1.32});safeCandidates++;break;
   }
  }
  // Dedicated jewelry cases sit on desks, adding no floor collision or blocked paths.
  const jewelryDesks=decor[f].filter(p=>p.type==='desk').sort((a,b)=>a.seed-b.seed).slice(0,2);
  for(const desk of jewelryDesks){
   const r=desk.rotation||0,x=desk.x-.20*Math.cos(r),y=desk.y-.20*Math.sin(r),id='jewelry-box:'+f+':'+desk.x+':'+desk.y;
   const p={type:'jewelryBox',w:.36,h:.14,r:0,baseZ:.935,x,y,floor:f,rotation:r,seed:desk.seed,interactiveId:id};
   decor[f].push(p);register({id,kind:'container',floor:f,x,y,label:'Jewelry box',locked:false,prop:p,targetZ:1.04});
  }
  // Letter trays replace the loose book at the far side of selected desks.
  for(const desk of jewelryDesks){
   desk.hasDocumentTray=true;const r=desk.rotation||0,x=desk.x+.27*Math.cos(r)-.09*Math.sin(r),y=desk.y+.27*Math.sin(r)+.09*Math.cos(r);
   decor[f].push({type:'documentTray',w:.36,h:.058,r:0,baseZ:.935,x,y,rotation:r,floor:f,seed:desk.seed,filled:true});
  }
  // A compact locked iron coffer on a desk with no jewelry box: keep clear of the book.
  const strongDesk=decor[f].filter(p=>p.type==='desk'&&!jewelryDesks.includes(p)).find(d=>open(d.x,d.y+drawerFront(d)*.92,f));
  if(strongDesk){const r=strongDesk.rotation||0,x=strongDesk.x-.16*Math.cos(r)+.045*Math.sin(r),y=strongDesk.y-.16*Math.sin(r)-.045*Math.cos(r),id='strongbox:'+f+':'+strongDesk.x+':'+strongDesk.y;
   const p={type:'strongbox',w:.46,h:.28,r:0,baseZ:.935,x,y,floor:f,rotation:r,seed:strongDesk.seed,interactiveId:id};
   decor[f].push(p);register({id,kind:'container',floor:f,x,y,label:'Antique strongbox',locked:true,prop:p,targetZ:1.10});}
  // Curio cases have one clear wall bay per floor, including a usable door swing.
  let displayPlaced=false;
  for(const room of [...roomLists[f]].filter(r=>['gallery','library','study','sitting','ballroom','music','master','conservatory'].includes(r.type)).sort((a,b)=>(a.type==='gallery'?-1:0)-(b.type==='gallery'?-1:0))){
   if(displayPlaced)break;
   for(const north of [true,false]){if(displayPlaced)break;
    for(let x=room.x1+1.5;x<room.x2-.65;x+=1){
     const y=north?room.y1+.36:room.y2+.64,sign=north?1:-1;
     if([-.55,0,.55].some(dx=>open(x+dx,north?room.y1-.25:room.y2+1.25,f)))continue;
     if(interactives.some(o=>o.floor===f&&['window','door','container'].includes(o.kind)&&Math.abs(o.x-x)<1.36&&Math.abs(o.y-y)<1.36))continue;
     if(decor[f].some(o=>o.r&&Math.abs(o.x-x)<.87+(o.footprint?.[0]??o.r)&&(o.y-y)*sign>-.38-(o.footprint?.[1]??o.r)&&(o.y-y)*sign<1.30+(o.footprint?.[1]??o.r)))continue;
     if(addProp(f,x,y,'displayCase',hash(f,room.row,117),north?Math.PI:0)){displayPlaced=true;break}
    }
   }
  }
  // Chest candidate locations are backed by north/south walls and clear of
  // doors, stairs and other furniture. The existing attic positions count too.
  let chestCount=decor[f].filter(o=>o.type==='trunk').length;
  for(const r of [...roomLists[f]].filter(r=>!['bath','kitchen','dining','chapel'].includes(r.type)).sort((a,b)=>hash(f,a.row,a.wing+97)-hash(f,b.row,b.wing+97))){
   if(chestCount>=4)break;
   for(const north of [true,false]){if(chestCount>=4)break;
    for(let x=r.x1+1.45;x<r.x2-.75;x+=1.35){
     const y=north?r.y1+.41:r.y2+.59;
     if([-.4,0,.4].some(dx=>open(x+dx,north?r.y1-.25:r.y2+1.25,f)))continue;
     if(decor[f].some(o=>o.type==='trunk'&&Math.hypot(x-o.x,y-o.y)<4))continue;
     if(addProp(f,x,y,'trunk',hash(f,r.row,81+chestCount),north?Math.PI:0)){chestCount++;break;}
    }
   }
  }
  // Wastebaskets are ordinary scenery beside a desk, out of the walking route.
  let basketCount=0;
  for(const desk of decor[f].filter(o=>o.type==='desk')){if(basketCount>=2)break;
   for(const side of [-1,1]){const x=desk.x+side*1.04,y=desk.y;
    if(!open(x-.19,y,f)||!open(x+.19,y,f)||!open(x,y-.19,f)||!open(x,y+.19,f))continue;
    if(interactives.some(o=>o.floor===f&&o.prop?.type!=='desk'&&Math.abs(o.x-x)<.52&&Math.abs(o.y-y)<.69))continue;
    const b=addProp(f,x,y,'wastebasket',hash(f,Math.round(x*20),Math.round(y*20)),0);
    if(b){b.filled=b.seed%4!==0;basketCount++;break;}
   }
  }
  // Low travel suitcases stay in bedrooms, closets (when added), and attic storage.
  let suitcaseCount=0;
  for(const r of roomLists[f].filter(r=>['bedroom','master','attic','closet','servants'].includes(r.type))){if(suitcaseCount>=2)break;
   for(const north of [true,false]){if(suitcaseCount>=2)break;
    for(let x=r.x1+1.25;x<r.x2-.7;x+=1.1){
     const y=north?r.y1+.50:r.y2+.50,front=north?1:-1;
     if([-.35,0,.35].some(dx=>open(x+dx,north?r.y1-.25:r.y2+1.25,f)))continue;
     if(interactives.some(o=>o.floor===f&&Math.abs(o.x-x)<.8&&Math.abs(o.y-y)<.85))continue;
     const p=addProp(f,x,y,'suitcase',hash(f,Math.round(x*20),Math.round(y*20)),north?Math.PI:0);
     if(p){p.sceneryId='suitcase:'+f+':'+x+':'+y;suitcaseCount++;break;}
    }
   }
  }
  // Furnish usable floor space in groups after reserving walls for loot.
  // Keep the approach to each drawer and the stepped partitions clear.
  for(const r of roomLists[f]){
   const cx=(r.x1+r.x2+1)/2,cy=(r.y1+r.y2+1)/2,dir=r.wing?-1:1;
   const place=(type,x,y,rot=0)=>{
    const [w,d]=footprints[type]||[props[type].r,props[type].r];
    if(x-w<r.x1+.14||x+w>r.x2+.86||y-d<r.y1+.14||y+d>r.y2+.86)return;
    for(let j=Math.floor(y-d);j<=Math.floor(y+d);j++)for(let i=Math.floor(x-w);i<=Math.floor(x+w);i++)
     if(!open(i,j,f)||regionAt(i,j,f)!==r.type)return;
    if(decor[f].some(p=>(p.interactiveId||p.type==='wardrobe')&&Math.abs(x-p.x)<w+(p.footprint?.[0]||.4)+.35&&Math.abs(y-p.y)<d+1.47))return;
    return addProp(f,x,y,type,hash(x*100,y*100,f),rot);
   };
   // The narrowest rooms lack a solid wall bay beside the cross doors.
   const has=t=>decor[f].some(o=>o.type===t&&o.x>=r.x1&&o.x<=r.x2+1&&o.y>=r.y1&&o.y<=r.y2+1);
   if(r.type==='bath')continue;
   if(r.type==='servants'&&!has('bed'))place('bed',cx,17.7,Math.PI);
   const pair=(x,y)=>{if(place('settee',x,y+.94)){
    const table=place('coffeeTable',x,y-.37);if(table)table.rug=true;for(const sign of [-1,1])place('chair',x+sign*1.4,y-.37,-sign*Math.PI/2);
   }};
   const study=(x,y)=>{if(place('table',x,y))for(const sign of [-1,1])place('chair',x+sign*.43,y+.87)};
   const ends=()=>{for(const sign of [-1,1])place('fern',cx+sign*((r.x2-r.x1+1)/2-1.1),r.y1+3.2)};
   switch(r.type){
    case 'kitchen':
     place('range',cx,17.5);study(cx,23.8);
     place('packing',cx+dir*2.35,24);break;
    case 'dining':
     if(place('banquet',cx,20.5))for(const sign of [-1,1])for(const dx of [-1,0,1])
      place('chair',cx+dx,20.5+sign*1.1,sign<0?Math.PI:0);
     place('fern',cx+dir*2.2,23.8);place('table',cx,24.3);break;
    case 'library':case 'archive':
     study(cx,cy-.3);
     for(const sign of [-1,1])for(const dx of [3.6,5.2])place('bookshelf',cx+sign*dx,cy,sign<0?Math.PI:0);
     if(r.row===2){study(cx,17);place('bookshelf',cx,24)}
     break;
    case 'sitting':case 'music':case 'study':
     if(r.row===0||r.row===3){pair(cx-dir*.5,cy-.5);if(r.row===3){pair(cx+dir*2.5,cy+2.5);ends()}break}
     pair(cx,17.6);pair(cx+dir*.35,23.4);ends();break;
    case 'gallery':case 'ballroom':
     for(const sign of [-1,1]){place('statue',cx+sign*3.5,cy);place('fern',cx+sign*6,cy+.9)}
     if(r.row===3){pair(cx-4,cy-2.5);pair(cx+4,cy+2.5)}
     else place('settee',cx,cy);break;
    case 'chapel':
     for(const y of [18,20.5,23])for(const s of [-1,1])place('pew',cx+s*1.75,y);
     place('table',cx,16.3);break;
    case 'attic':
     if(f===3){
      for(const y of [6,10,15,19,23])for(const x of [24,28,33,38,41]){
       place('packing',x,y);place((x+y)%2?'bookshelf':'packing',x+1.1,y+1.45);
      }
      for(const x of [26,39])for(const y of [8,21])place('chandelier',x,y);
     }else for(const y of [17.6,23.7,35,40])for(const x of [cx-5,cx-1.5,cx+1.5,cx+5])place('packing',x,y);
     break;
    case 'nursery':
     place('toys',cx,17.8);place('toys',cx+dir*1.8,22);pair(cx,23.6);break;
    case 'master':case 'bedroom':case 'servants':
     if(r.row===0){pair(cx+dir*2.4,cy);place('fern',cx+dir*5.6,cy);if(r.x2-r.x1===10)place('pew',cx+dir*1.2,cy+.42)}
     else if(r.row===3){pair(cx+dir*3,cy+1.8);study(cx-dir*4,cy-1.8);place('packing',cx-dir*5,cy+2.7);ends()}
     else {pair(cx,22.9);place('pew',cx,17.8);ends()}
     break;
   }
   // Sideboards and occasional tables use spare bays outside the central aisle.
   const extra=r.type==='attic'?'packing':['library','archive'].includes(r.type)?'bookshelf':'console';
   const count=f===3?5:r.x2-r.x1>12?3:2;
   let added=0;
   for(const y of [cy-2.75,cy+2.75,cy-1.6,cy+1.6,cy])for(const side of [-1,1]){
    const x=cx+side*((r.x2-r.x1+1)/2-1.5);
    if(r.row===0&&f!==3&&side===-dir&&y>cy)continue;
    if(added<count&&place(added%2?'fern':extra,x,y,y<cy?Math.PI:0))added++;
   }
  }
  // Keep all traffic corridors clear; only narrow decor backed by a real hall wall.
  if(f<3)for(const yy of [5.5,16.5,25.5,33.5,39.5])for(const x of [21.45,25.55]){
   const side=x<23?-1:1;
   if(!open(x+side*.75,yy,f))addProp(f,x,yy,['clock','vase','statue'][hash(Math.floor(yy),f,side)%3],f,0);
  }
  if(f<3)for(const yy of [7.5,16.5,25.5,38.5])addProp(f,23.5,yy,'chandelier',f);
 }
 // Foyer entrance stays generous and all six survivors begin looking down the central hall.
 addProp(0,20.7,41.8,'statue',1);addProp(0,26.3,41.8,'statue',2);
 addProp(0,20.7,47.2,'lantern',3);addProp(0,26.3,47.2,'lantern',4);addProp(0,18.2,48.3,'statue',2);addProp(0,28.8,48.3,'statue',3);
 for(const x of [8.5,13.5,33.5,38.5]){addProp(0,x,48.5,'vase',x|0);addProp(0,x,53.4,'lantern',x|0)}
 for(const y of [55.4,61.5,67.4,72.4]){addProp(0,19.0,y,'lantern',y|0);addProp(0,28.0,y,'lantern',y|0);addProp(0,7.2,y+1,'tree',y|0);addProp(0,39.8,y+.25,'tree',y|0)}

 for(const x of [20.92,26.08]){
  addProp(0,x,40.4,'console',5);addProp(0,x,43.55,'fern',3);
 }
 // Clients regenerate the same slots in layout order. Only moved pieces travel
 // over the network. No scenery ever occupies an inventory or loot slot.
 const loose=[],surfacesForObjects=[];
 const names={book:'bound journal',cup:'teacup',flask:'stoppered bottle',pitcher:'ceramic jug',portrait:'framed photograph',bell:'brass bell',tin:'tea caddy',plate:'dinner plate',goblet:'goblet',fork:'fork',knife:'table knife',candle:'candlestick',pan:'skillet',pot:'copper pot',soap:'soap dish',block:'toy block',bowl:'fruit bowl'};
 for(const o of decor.flat()){
  const {x,y,floor,type}=o,sign=o.rotation===Math.PI?-1:1;
  const put=(model,u,v,z)=>{
   const slot={x:x+sign*u,y:y+sign*v,z,floor,support:o,fit:model};
   surfacesForObjects.push(slot);
   if(model)loose.push({...slot,id:loose.length,model,name:names[model],small:true});
  };
  const theme=regionAt(x,y,floor);
  switch(type){
   case 'console':
    put(theme==='nursery'?'block':'portrait',-.43,.06,.86);
    put(theme==='dining'?'pitcher':'bell',.42,0,.86);put(null,0,0,.86);break;
   case 'nightstand':put(o.seed%2?'book':'portrait',-.074,.025,o.h);break;
   case 'coffeeTable':put('book',.25,.045,.535);put('cup',-.25,-.07,.535);put(null,0,.14,.535);break;
   case 'table':
    put(theme==='kitchen'?'tin':'book',.42,.06,.96);put(theme==='kitchen'?'pitcher':'flask',-.39,.04,.96);
    put(theme==='chapel'?'candle':'cup',0,-.09,.96);break;
   case 'piano':put('portrait',.43,.12,1.31);put('bell',-.51,.11,1.31);break;
   case 'fireplace':put('candle',-.55,0,1.35);put('portrait',0,0,1.35);put('candle',.55,0,1.35);break;
   case 'packing':put(o.seed%2?'tin':'flask',.38,.08,.49);if(o.seed%3)put('book',-.38,0,1.25);break;
   case 'linen':put('soap',-.34,0,1.645);put('flask',.33,0,1.645);break;
   case 'toys':for(const i of [-1,0,1])put('block',i*.265,-.27,0);break;
   case 'range':
    put('pot',.72,.23,1.003);put('pan',1.21,-.23,1.003);
    put('fork',.031,-.19,.953);put('knife',.155,-.19,.953);put('tin',-.34,.233,.919);break;
   case 'banquet':
    for(const side of [-1,1]){
     for(const u of [-1,0,1]){
      put('plate',u,side*.365,.861);put('fork',u-.205*side,side*.365,.861);
      put('knife',u+.201*side,side*.365,.861);put('goblet',u+.266*side,side*.221,.861);
     }
     put('candle',side*.68,0,.864);
    }
    put('bowl',0,0,.864);break;
  }
 }
 function smallAt(game,o){
  const p=game.placed?.[o.id];
  return p===undefined?o:typeof p==="number"?{...o,...surfacesForObjects[p]}:{...o,x:p[0],y:p[1],z:0,floor:p[2],support:null};
 }
 function flightOf(game,id,small=false){return game.flights?.find(f=>f.small===small&&f.id===id)}
 function inFlight(game,o,small=false){
  const f=flightOf(game,o.id,small);
  if(!f)return o;
  const t=Math.min(f.duration,Math.max(0,game.time-f.start)),d=Math.min(f.stop,f.speed*t);
  const z=Math.max(0,f.z+f.vz*t-4.905*t*t);
  return {...o,x:f.x+f.dx*d,y:f.y+f.dy*d,...(small?{z}:{flightZ:z})};
 }
 function looseIn(game,render=false){
  const held=new Set(Object.values(game.players||{}).map(p=>p.carry));
  return loose.filter(o=>!held.has(o.id)&&(render||!flightOf(game,o.id,true))).map(o=>render?inFlight(game,smallAt(game,o),true):smallAt(game,o));
 }
 const BODY_RADIUS=.16;
 const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 function propContact(x,y,prop){
  const dx=x-prop.x,dy=y-prop.y;
  if(prop.footprint){
   const [rx,ry]=prop.footprint,px=dx-limit(dx,-rx,rx),py=dy-limit(dy,-ry,ry),d=Math.hypot(px,py);
   if(d>0)return d<BODY_RADIUS?[px/d,py/d,BODY_RADIUS-d]:null;
   const ex=rx-Math.abs(dx),ey=ry-Math.abs(dy);
   return ex<ey?[Math.sign(dx)||1,0,ex+BODY_RADIUS]:[0,Math.sign(dy)||1,ey+BODY_RADIUS];
  }
  const d=Math.hypot(dx,dy),r=prop.r+BODY_RADIUS;
  return d>=r?null:d<1e-8?[1,0,r]:[dx/d,dy/d,r-d];
 }
 const clear=(x,y,f=0,states=null)=>{
  if(shaftAt(x,y,f,.155)||![-.16,.16].every(dx=>[-.16,.16].every(dy=>open(x+dx,y+dy,f,states))))return false;
  return !(blocked[f]?.get(Math.floor(x)+','+Math.floor(y))||[]).some(p=>isPresent(p,states??currentInteractions)&&propContact(x,y,p));
 };
 const cover=Array.from({length:FLOORS},()=>[]);
 for(let f=0;f<FLOORS;f++){
  for(const o of decor[f]){
   const kind={bed:'bed',wardrobe:'wardrobe',desk:'desk',tub:'bath'}[o.type];
   if(!kind||(kind==='desk'&&o.drawerCount!==2))continue;
   const front=kind==='wardrobe'||kind==='desk'||kind==='bath'?[drawerFront(o)]:[-1,1];
   for(const side of front){
    const offset=(o.footprint?.[1]||o.r)+.31,entry={x:o.x,y:o.y+side*offset,floor:f};
    if(!clear(entry.x,entry.y,f))continue;
    cover[f].push({id:`${f}-${kind}-${o.x}-${o.y}`,kind,...entry,
     inside:{x:kind==='wardrobe'?o.x-side*.19:o.x,y:kind==='wardrobe'?o.y-side*.105:o.y+side*(offset-.48),z:kind==='bed'?.18:kind==='desk'?.49:kind==='bath'?.79:1.40,
      yaw:kind==='wardrobe'?Math.atan2(side*.52,side*.19):side<0?-Math.PI/2:Math.PI/2,peek:kind==='wardrobe'?{x:o.x-side*.015,y:o.y+side*.44,z:1.53,yaw:side<0?-Math.PI/2:Math.PI/2,view:{x:o.x-side*.02,y:o.y+side*.21}}:undefined},model:o});
    break;
   }
  }
  for(const room of roomLists[f]){
   const inner=room.wing===0?1:-1,x=room.wing===0?room.x1+.26:room.x2+.74;
   const mid=Math.floor((room.y1+room.y2)/2)+.5;
   const bathroom=room.type==='bath',halfWidth=bathroom?.67:.96;
   for(const shift of bathroom?[0]:[0,.82,-.82,1.48,-1.48]){
    const y=mid+shift,entry={x:x+inner*.71,y,floor:f};
    if(bathroom&&!hasWindow(room.wing===0?room.x1:room.x2,Math.floor(y),room.wing===0?room.x1-1:room.x2+1,Math.floor(y),f))continue;
    if(y-halfWidth<room.y1||y+halfWidth>room.y2+1||![0,.71,1.16,1.64,2.07].every(d=>clear(x+inner*d,y,f)))continue;
    cover[f].push({id:`${f}-curtain-${x}-${y}`,kind:'curtain',...entry,
     inside:{x,y,z:1.38,yaw:inner>0?0:Math.PI},model:{x:x+inner*.30,y,inner,halfWidth}});
    break;
   }
  }
 }

 // One synchronized hide/leave animation; hands-free wardrobe doors and camera movement.
 const wardrobeDuration=.84;
 const easing=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
 function wardrobePose(hidden,t){
  if(!hidden||hidden.kind!=='wardrobe'||!hidden.inside)return null;
  const exiting=Number.isFinite(hidden.exitAt),u=Math.max(0,Math.min(1,(t-(exiting?hidden.exitAt:hidden.startedAt))/wardrobeDuration)),a=exiting?1-u:u;
  const step=easing((a-.18)/.54),turn=easing((a-.50)/.26),inside=hidden.inside,entry=hidden.entry;
  const rest=.20,lean=exiting?easing(1-u/.20)*(hidden.exitPeek||0):u>=1?easing(hidden.peek||0):0,peek=inside.peek||inside;
  const door=Math.max(a<.20?easing(a/.20):a<.72?1:1-(1-rest)*easing((a-.72)/.28),rest+.28*lean);
  const facing=Math.atan2(inside.y-entry.y,inside.x-entry.x),delta=Math.atan2(Math.sin(inside.yaw-facing),Math.cos(inside.yaw-facing)),peekDelta=Math.atan2(Math.sin((peek.yaw??inside.yaw)-inside.yaw),Math.cos((peek.yaw??inside.yaw)-inside.yaw));
  return {x:entry.x+(inside.x-entry.x)*step+(peek.x-inside.x)*lean,y:entry.y+(inside.y-entry.y)*step+(peek.y-inside.y)*lean,cameraX:entry.x+(inside.x-entry.x)*step+((peek.view?.x??peek.x)-inside.x)*lean,cameraY:entry.y+(inside.y-entry.y)*step+((peek.view?.y??peek.y)-inside.y)*lean,z:EYE+(inside.z-EYE)*step+((peek.z??inside.z)-inside.z)*lean,yaw:(exiting?inside.yaw:facing+delta*turn)+peekDelta*lean,door:a===0?0:door,doors:a===0?[0,0]:[door*(1-lean),door],transition:u<1,exiting,finished:u>=1,step,lean};
 }
 const wardrobeLookLimit=lean=>.10+(Math.PI/3-.10)*Math.max(0,Math.min(1,lean||0));
 function wardrobeLookOffset(hidden,pose,yaw){const delta=Math.atan2(Math.sin(yaw-hidden.yaw),Math.cos(yaw-hidden.yaw)),limit=wardrobeLookLimit(pose.lean);return Math.max(-limit,Math.min(limit,delta));}
 function wardrobeLookYaw(hidden,pose,yaw){return pose.transition?pose.yaw:pose.yaw+wardrobeLookOffset(hidden,pose,yaw);}
 function wardrobeExposed(p){return p?.hidden?.kind==='wardrobe'&&(p.hidden.peek||0)>=.78&&!Number.isFinite(p.hidden.exitAt)}
 function updateWardrobePeek(hidden,t,hold,dt){const pose=wardrobePose(hidden,t);if(!pose||pose.transition||pose.exiting)return pose;const current=hidden.peek||0;hidden.peek=Math.max(0,Math.min(1,current+(hold?1:-1)*dt/(hold?.24:.18)));return wardrobePose(hidden,t)}
 function obstructed(a,b,zA,zB,ignore){
  const f=floorOf(a),distance=pointDist(a,b),steps=Math.ceil(distance/.27);
  if(Math.abs(b.x-a.x)>.001){
   for(const spot of cover[f])if(spot.kind==='curtain'){
    const t=(spot.model.x-a.x)/(b.x-a.x);
    if(t<=0||t>=1)continue;
    const y=a.y+(b.y-a.y)*t,z=zA+(zB-zA)*t,offset=Math.abs(y-spot.model.y);
    const half=spot.model.halfWidth??.96;
    if(z>.09&&z<3.22&&offset>.09*half/.96&&offset<half)return true;
   }
  }
  for(let i=1;i<steps;i++){
   const t=i/steps,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,z=zA+(zB-zA)*t;
   const props=blocked[f]?.get(Math.floor(x)+','+Math.floor(y))||[];
   if(props.some(o=>o!==ignore&&isPresent(o,currentInteractions)&&o.h>z&&(o.footprint?
    Math.abs(o.x-x)<o.footprint[0]&&Math.abs(o.y-y)<o.footprint[1]:Math.hypot(o.x-x,o.y-y)<o.r)))return true;
  }
  return false;
 }
 // A crouched survivor may move through the clear central gap between the
 // four desk legs; stand-up clearance extends beyond the tabletop edge.
 function deskUnder(x,y,f,margin=0){
  return cover[f]?.find(c=>c.kind==='desk'&&Math.abs(x-c.model.x)<.40+margin&&Math.abs(y-c.model.y)<.28+margin)||null;
 }
 // Player-to-player capsule spacing. Separate floors do not collide, but
 // survivors on the same physical stair flight do even across a floor boundary.
 const SURVIVOR_RADIUS=.265;
 const survivorHeight=p=>p.down>0?.39:p.crouching?1.12:1.72;
 function survivorContacts(p,x,y,f,others=[],stairId=p.stairId){
  if(!others.length)return [];
  const at={...p,x,y,floor:f,stairId},z=f*HEIGHT+stairElevation(at),h=survivorHeight(p),out=[];
  for(const other of others){
   if(!other||other===p||other.dead||other.escaped)continue;
   const oz=floorOf(other)*HEIGHT+stairElevation(other);
   if(z+h<=oz+.04||oz+survivorHeight(other)<=z+.04)continue;
   const dx=x-other.x,dy=y-other.y,d=Math.hypot(dx,dy),r=SURVIVOR_RADIUS*2;
   if(d>=r-.00005)continue;
   const ox=p.x-other.x,oy=p.y-other.y,old=Math.hypot(ox,oy);
   const nx=d>1e-8?dx/d:old>1e-8?ox/old:Math.cos(p.a||0);
   const ny=d>1e-8?dy/d:old>1e-8?oy/old:Math.sin(p.a||0);
   out.push([nx,ny,r-d]);
  }
  return out;
 }
 const survivorClear=(p,x,y,f,others=[],stairId=p.stairId)=>!survivorContacts(p,x,y,f,others,stairId).length;
 function slideBody(p,dt,canOccupy,states=currentInteractions,others=[]){
  const steps=Math.max(1,Math.ceil(Math.hypot(p.vx,p.vy)*dt/.075)),step=dt/steps;
  for(let i=0;i<steps;i++){
   // Stair motion is also swept. Try sliding sideways along an occupied flight,
   // rather than letting two survivors cross through one another.
   if(others.length){
    const candidate={...p};
    if(stairStep(candidate,step)){
     if(survivorClear(p,candidate.x,candidate.y,floorOf(candidate),others,candidate.stairId)){
      Object.assign(p,candidate);if(candidate.stairId===undefined)delete p.stairId;
     }else{
      let slid=false;
      for(const [vx,vy] of [[0,p.vy],[p.vx,0]]){
       if(Math.hypot(vx,vy)<1e-6)continue;
       const side={...p,vx,vy};
       if(stairStep(side,step)&&survivorClear(p,side.x,side.y,floorOf(side),others,side.stairId)){
        Object.assign(p,side);if(side.stairId===undefined)delete p.stairId;slid=true;break;
       }
      }
      if(!slid)p.vx=p.vy=0;
     }
     continue;
    }
   }else if(stairStep(p,step))continue;
   const floor=floorOf(p);
   let x=p.x+p.vx*step,y=p.y+p.vy*step;
   // Resolve the candidate circle against nearby unit walls and rounded furniture footprints.
   for(let pass=0;pass<3;pass++){
    let changed=false;
    const resolve=(nx,ny,depth)=>{
     x+=nx*(depth+.0001);y+=ny*(depth+.0001);changed=true;
     const into=p.vx*nx+p.vy*ny;
     if(into<0){p.vx-=nx*into;p.vy-=ny*into}
    };
    const push=(cx,cy,r)=>{
     const dx=x-cx,dy=y-cy,length=Math.hypot(dx,dy);
     if(length>=r||length<1e-8)return;
     resolve(dx/length,dy/length,r-length);
    };
    // Rail and solid stair sides block stepping into an opening sideways.
    const shaft=shaftAt(x,y,floor,BODY_RADIUS);
    if(shaft){
      const u=stairU(shaft,x),oldU=stairU(shaft,p.x),dy=y-shaft.y;
      const gate=Math.abs(dy)<shaft.width/2-.17&&((floor===shaft.low&&oldU<=0&&u<=0)||(floor===shaft.high&&oldU>=shaft.length&&u>=shaft.length));
      if(!gate){
       const lo=Math.min(shaft.x0,shaft.x1)-BODY_RADIUS,hi=Math.max(shaft.x0,shaft.x1)+BODY_RADIUS,half=shaft.width/2+BODY_RADIUS;
       const options=[[x-lo,-1,0],[hi-x,1,0],[dy+half,0,-1],[half-dy,0,1]].sort((a,b)=>a[0]-b[0]);
       const [depth,nx,ny]=options[0];resolve(nx,ny,Math.max(0,depth));
      }
    }
    for(let yy=Math.floor(y-BODY_RADIUS);yy<=Math.floor(y+BODY_RADIUS);yy++){
     for(let xx=Math.floor(x-BODY_RADIUS);xx<=Math.floor(x+BODY_RADIUS);xx++){
      if(!open(xx+.5,yy+.5,floor,states))push(Math.max(xx,Math.min(xx+1,x)),Math.max(yy,Math.min(yy+1,y)),BODY_RADIUS);
     }
    }
    for(const o of blocked[floor].get(Math.floor(x)+','+Math.floor(y))||[]){
     if(!isPresent(o,states))continue;
     if(p.crouching&&o.type==="desk"&&o.drawerCount===2&&Math.abs(x-o.x)<.40)continue;const contact=propContact(x,y,o);if(contact)resolve(...contact);
    }
    // Slide along other survivors while preserving tangential velocity.
    for(const contact of survivorContacts(p,x,y,floor,others))resolve(...contact);
    if(!changed)break;
   }
   if(!open(x,y,floor,states)||(canOccupy&&!canOccupy(x,y,floor))||!survivorClear(p,x,y,floor,others)){p.vx=0;p.vy=0;break}
   p.x=x;p.y=y;
  }
 }
 const cells=maps.flatMap((m,f)=>m.flatMap((row,y)=>row.flatMap((v,x)=>!v&&clear(x+.5,y+.5,f)?[{x:x+.5,y:y+.5,floor:f}]:[])));
 const dist=(a,b)=>{
  const aF=floorOf(a),bF=floorOf(b),sa=stairFlight(a),sb=stairFlight(b);
  if(aF!==bF&&(!sa||sa!==sb)&&!((sa||sb)&&Math.abs(aF-bF)===1&&pointDist(a,b)<2.2))return Infinity;
  return Math.hypot(a.x-b.x,a.y-b.y,(aF-bF)*HEIGHT+stairElevation(a)-stairElevation(b));
 };
 const pursueDistance=(a,b)=>pointDist(a,b)+Math.abs(floorOf(a)-floorOf(b))*18;
 const nearestStair=p=>stairs[floorOf(p)].reduce((best,s)=>!best||pointDist(p,s)<pointDist(p,best)?s:best,null);

 const id=(x,y,f)=>f*N*N+y*N+x;
 const decode=k=>{const floor=Math.floor(k/(N*N)),cell=k-floor*N*N,y=Math.floor(cell/N),x=cell%N;return{x,y,floor}};
 const validCell=(x,y,f)=>x>=0&&x<N&&y>=0&&y<N&&f>=0&&f<FLOORS&&clear(x+.5,y+.5,f);
 const adjacency=Array(N*N*FLOORS);
 function neighbors(x,y,f){
  const key=id(x,y,f);if(adjacency[key])return adjacency[key];
  const out=[];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(validCell(nx,ny,f)&&clear(x+.5+dx*.5,y+.5+dy*.5,f))out.push(id(nx,ny,f))}
  for(const s of stairs[f])if(Math.floor(s.x)===x&&Math.floor(s.y)===y){
   const nx=Math.floor(s.targetX);if(validCell(nx,y,s.to))out.push(id(nx,y,s.to));
  }adjacency[key]=out;return out;
 }
 function nearestCell(p){const f=floorOf(p),x=Math.floor(p.x),y=Math.floor(p.y);if(validCell(x,y,f))return id(x,y,f);let best=null,bd=Infinity;for(const c of cells)if(c.floor===f){const d=pointDist(c,p);if(d<bd){bd=d;best=id(Math.floor(c.x),Math.floor(c.y),f)}}return best}
 function pathNext(a,b){
  const first=nearestCell(a),goal=nearestCell(b);if(first===null||goal===null)return null;
  if(first===goal)return {x:b.x,y:b.y,floor:floorOf(b)};
  const q=[first],seen=new Uint8Array(N*N*FLOORS),step=new Int32Array(N*N*FLOORS);seen[first]=1;step[first]=-1;
  for(let i=0;i<q.length;i++){const k=q[i],p=adjacency[k]?null:decode(k);for(const n of adjacency[k]||neighbors(p.x,p.y,p.floor)){if(seen[n])continue;seen[n]=1;step[n]=k===first?n:step[k];if(n===goal){const c=decode(step[n]);return{x:c.x+.5,y:c.y+.5,floor:c.floor}}q.push(n)}}
  return null;
 }
 function reachable(from=exit){const start=nearestCell(from),q=[start],seen=new Set(q);for(let i=0;i<q.length;i++){const p=decode(q[i]);for(const n of neighbors(p.x,p.y,p.floor))if(!seen.has(n)){seen.add(n);q.push(n)}}return seen}
 // Raycast from the player's actual center dot to the physical safe keypad.
 function safeKeyAt(p,angle,states={}){
  const pitch=p.pitch||0,f=floorOf(p),eye=p.crouchEye??EYE;let best=null,bestDist=Infinity;
  for(const safe of interactives){
   if(!safe.codeLock||safe.floor!==f||!isPresent(safe,states)||!isLocked(safe,states))continue;
   const r=safe.prop.rotation||0,cs=Math.cos(r),sn=Math.sin(r),dx=p.x-safe.x,dy=p.y-safe.y,
    ox=dx*cs+dy*sn,oy=-dx*sn+dy*cs,dir=Math.sin(angle-r)*Math.cos(pitch);
   if(dir<=.01||oy>-.23)continue;
   const t=(-.23-oy)/dir;if(t<.06||t>1.95)continue;
   const xx=ox+t*Math.cos(angle-r)*Math.cos(pitch),zz=eye+t*Math.sin(pitch);
   for(let row=0;row<4;row++)for(let col=0;col<3;col++){
    const kx=.1185+(1-col)*.047,kz=safe.prop.baseZ+.367-row*.042;
    if(Math.abs(xx-kx)>.0205||Math.abs(zz-kz)>.0185||t>=bestDist)continue;
    const key=row===3?['clear','0','enter'][col]:String(row*3+col+1);
    // Occlusion is measured from the same viewpoint; no activating a keypad through a wall.
    const rayHit=ray(p.x,p.y,angle,f,states);if(rayHit.d<Math.hypot(safe.x-p.x,safe.y-p.y)-.54)continue;
    best={safe,key,row,col};bestDist=t;
   }
  }
  return best;
 }
 // Intersect the center-dot view ray with the actual target volume.
 function aimVolume(p,angle,pitch,o){
  const eye=p.crouchEye??EYE,cs=Math.cos(pitch),direction=[Math.cos(angle)*cs,Math.sin(angle)*cs,Math.sin(pitch)],origin=[p.x,p.y,eye],center=[o.x,o.y,o.z],half=o.half;
  let enter=0,leave=Infinity;
  for(let i=0;i<3;i++){
   const lo=center[i]-half[i],hi=center[i]+half[i],d=direction[i];
   if(Math.abs(d)<1e-8){if(origin[i]<lo||origin[i]>hi)return null;continue;}
   const a=(lo-origin[i])/d,b=(hi-origin[i])/d;enter=Math.max(enter,Math.min(a,b));leave=Math.min(leave,Math.max(a,b));if(leave<enter)return null;
  }
  return enter;
 }
 // Same visible placement used by the WebGL pickup mesh. The stored item
 // x/y remain safe approach points for pathfinding and progression tests.
 function itemPose(item,amount=1){
  const o=interactiveById.get(item.containerId),p=o?.prop,r=p?.rotation||0,s=p?drawerFront(p):-1,c=Math.cos(r),n=Math.sin(r);
  let x=item.x,y=item.y,base=item.flightZ||0,scale=1;
  if(p?.type==='bathSink'){x=o.x;y=o.y-s*.195;base=1.578;scale=.52;}
  else if(p?.type==='strongbox'){x=o.x+(item.strongOffset??0)*c;y=o.y+(item.strongOffset??0)*n;base=p.baseZ+.034;scale=.32;}
  else if(p?.type==='displayCase'){const slot=item.caseSlot??0,dx=slot%2===0?-.20:.20;x=o.x+dx*c;y=o.y+dx*n;base=slot<2?.775:1.267;scale=item.model==='trophy'?.65:item.model==='jeweled-egg'?.70:.58;}
  else if(p?.type==='wallSafe'){const slot=item.safeSlot??0,dx=[-.20,0,.20,-.13,.13][slot];x=o.x+dx*c;y=o.y+dx*n;base=p.baseZ+(slot<3?.060:.315);scale=item.model==='wristwatch'?.24:item.model==='trophy'?.29:.33;}
  else if(p?.type==='jewelryBox'){x=o.x-.071*c;y=o.y-.071*n;base=p.baseZ+.044;scale=.38;}
  else if(o?.drawerIndex!==undefined){x=o.x;y=o.y+s*(.036+.34*amount);base=o.targetZ-.029;scale=.23;}
  else if(['crate','trunk'].includes(p?.type)){x=o.x;y=o.y;base=.085;scale=.58;}
  else if(['cabinet','cupboard'].includes(p?.type)){x=o.x;y=o.y;base=p.type==='cabinet'?.751:.767;scale=.42;}
  if(item.model==='family-brooch')scale=.169;else if(item.model==='gem-brooch')scale=.225;
  const small=['key','diamond','gold-coins','loose-gems','family-brooch','gem-brooch','signet-ring','wristwatch','pocket-watch','safe-note','gold-bar'].includes(item.model);
  const h=small?.13:.32,rad=Math.max(.045,(small?.15:.20)*scale);
  return {x,y,base,scale,z:base+h*scale/2,half:[rad,rad,Math.max(.05,h*scale/2)],floor:item.floor,holder:p};
 }
 function targetInteraction(p,angle,states={}){
  const f=floorOf(p),eye=p.crouchEye??EYE;let best=null,score=Infinity;
  for(const o of interactives){if(o.floor!==f||!isPresent(o,states))continue;const drawer=o.drawerIndex!==undefined,front=drawer?drawerFront(o.prop):0,drawY=drawer?o.y+front*(.275+(isOpen(o,states)?.34:0)):o.y;
   // Aim at the actual handle of the individual drawer, not the table center.
   if(drawer&&(p.y-o.y)*front<.25)continue;
   const dx=o.x-p.x,dy=drawY-p.y,d=Math.hypot(dx,dy),reach=o.kind==='door'?2.5:o.kind==='window'?3.25:1.95;
   if(d<.01||d>reach+.2)continue;
   const z=o.targetZ??(o.kind==='window'?2.05:o.kind==='door'?1.25:o.prop?.type==='bathSink'?1.58:Math.min(1.15,(o.prop?.h||1.2)*.56));
   const pitch=Number.isFinite(p.pitch)?p.pitch:Math.atan2(z-eye,d);
   const half=drawer?[o.prop.type==='desk'?.27:.26,.025,.086]:o.kind==='door'?(o.axis==='x'?[o.span/2,.48,1.33]:[.48,o.span/2,1.33]):o.kind==='window'?[.43,.43,.95]:o.prop?.type==='bathSink'?[.40,.32,.44]:o.prop?.type==='wallSafe'?[.39,.30,.32]:['jewelryBox','strongbox'].includes(o.prop?.type)?[(o.prop.w||.4)/2,.20,.14]:[o.prop?.footprint?.[0]??.45,o.prop?.footprint?.[1]??.36,Math.max(.20,(o.prop?.h??.65)*.5)];
   const hit=aimVolume(p,angle,pitch,{x:o.x,y:drawY,z,half});if(hit===null||hit>reach)continue;
   const r=ray(p.x,p.y,angle,f,states);if(r.d<hit-.08&&r.doorId!==o.id&&r.windowId!==o.id)continue;
   if(drawer||o.kind==='container'){if(obstructed(p,{x:o.x,y:drawY},eye,z,o.prop))continue;}
   // Favor the actual intersected face, then the closest individual handle.
   const err=Math.hypot(Math.atan2(Math.sin(angle-Math.atan2(dy,dx)),Math.cos(angle-Math.atan2(dy,dx))),pitch-Math.atan2(z-eye,d));const rank=hit+err*.08;if(drawer&&best?.prop===o.prop&&best.drawerIndex!==undefined){const by=best.y+drawerFront(best.prop)*(.275+(isOpen(best,states)?.34:0))-p.y,bx=best.x-p.x,berr=Math.hypot(Math.atan2(Math.sin(angle-Math.atan2(by,bx)),Math.cos(angle-Math.atan2(by,bx))),pitch-Math.atan2(best.targetZ-eye,Math.hypot(bx,by)));if(err<berr){score=rank;best=o;}}else if(rank<score){score=rank;best=o}
  }return best;
 }
 function occupiedDoor(d,actors){return actors.some(p=>p&&!p.escaped&&floorOf(p)===d.floor&&d.cells.some(([x,y])=>p.x>x-.20&&p.x<x+1.2&&p.y>y-.2&&p.y<y+1.2))}
 function useInteraction(p,angle,states,actors=[],hasKey=false){
  if(!p||p.escaped||p.down>0)return null;
  const o=targetInteraction(p,angle,states);if(!o)return null;
  let unlocked=false;if(isLocked(o,states)){const required=keyRequirement(o,states);if(o.codeLock||!(o.kind==='container'||o.atticLock)||hasKey!==required)return {id:o.id,locked:true,label:o.label};states["unlocked:"+o.id]=true;unlocked=true;}
  if(o.kind==='door'&&isOpen(o,states)&&occupiedDoor(o,actors))return {id:o.id,occupied:true,label:o.label};
  if(isOpen(o,states))delete states[o.id];else states[o.id]=true;
  return {id:o.id,open:isOpen(o,states),label:o.label,unlocked};
 }
 function ray(px,py,aa,f=0,states=currentInteractions){
  let dx=Math.cos(aa),dy=Math.sin(aa),ix=Math.floor(px),iy=Math.floor(py),deltaX=Math.abs(1/(dx||1e-8)),deltaY=Math.abs(1/(dy||1e-8)),sx=dx<0?-1:1,sy=dy<0?-1:1,tx=(dx<0?px-ix:ix+1-px)*deltaX,ty=(dy<0?py-iy:iy+1-py)*deltaY,t=0,side=0,ax=ix,ay=iy;
  for(let i=0;i<125;i++){ax=ix;ay=iy;if(tx<ty){t=tx;tx+=deltaX;ix+=sx;side=0}else{t=ty;ty+=deltaY;iy+=sy;side=1}if(!open(ix+.5,iy+.5,f,states))break}
  const wall=side?px+t*dx:py+t*dy,door=doorAt(ix+.5,iy+.5,f),window=windowAt(ix+.5,iy+.5,f),facade=f===0&&iy===45&&ay>=46&&ix>=1&&ix<=45;return {d:t,t:wall-Math.floor(wall),side,ix,iy,ax,ay,floor:f,doorId:door?.id||null,windowId:window?.id||null,windowOpen:isOpen(window,states),facade};
 }
 const cap=(x,a,b)=>Math.max(a,Math.min(b,x)),rgb=(r,g,b)=>'rgb('+Math.floor(cap(r,0,255))+','+Math.floor(cap(g,0,255))+','+Math.floor(cap(b,0,255))+')';
 function lightning(t){const span=14.8,p=((t+.35)%span+span)%span;return p<.12?.85*(1-p/.12):p>.22&&p<.50?.7*(1-(p-.22)/.28):0}
 const SAMPLES_PER_TILE=5, LIGHT_SIZE=N*SAMPLES_PER_TILE, lightmaps=[];
 // The renderer and the simulation read the same wall-occluded light field.
 function lighting(f){
  if(lightmaps[f])return lightmaps[f];
  const size=LIGHT_SIZE,pixels=new Uint8Array(size*size*4),units=SAMPLES_PER_TILE;
  function add(x,y,range,strength,channel){
   const angles=720, visibility=channel<2?new Float32Array(angles):null;
   for(let j=Math.max(0,Math.floor((y-range)*units));j<Math.min(size,Math.ceil((y+range)*units));j++){
    for(let i=Math.max(0,Math.floor((x-range)*units));i<Math.min(size,Math.ceil((x+range)*units));i++){
     const wx=(i+.5)/units,wy=(j+.5)/units,dx=wx-x,dy=wy-y,d=Math.hypot(dx,dy);
     if(d>=range||!open(wx,wy,f))continue;
     if(visibility&&d>.28){
      const index=(Math.round(Math.atan2(dy,dx)*angles/TAU)+angles)%angles;
      const reach=visibility[index]||(visibility[index]=ray(x,y,index*TAU/angles,f,null).d);
      if(reach<d-.06)continue;
     }
     const edge=1-d/range;
     const value=channel===2?160*edge**1.7:strength*edge*edge*(1+2*d/range)/(1+.21*d*d);
     const k=(j*size+i)*4+channel;
     pixels[k]=Math.min(255,pixels[k]+value);
    }
   }
  }
  for(const o of decor[f]){
   if(o.type==='chandelier')add(o.x,o.y,11,205,0);
   if(o.type==='lantern')add(o.x,o.y,7.5,195,0);
   if(o.r>.17)add(o.x,o.y,o.r+.58,160,2);
  }
  for(let y=2;y<N-1;y++)for(let x=2;x<N-1;x++)if(open(x+.5,y+.5,f)){
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    if(!open(x+.5+dx,y+.5+dy,f)&&hasWindow(x,y,x+dx,y+dy,f))add(x+.5+dx*.43,y+.5+dy*.43,7,154,1);
   }
  }
  return lightmaps[f]={size,pixels};
 }
 function lightAt(x,y,f,t=0,flash=lightning(t)){
  const {pixels,size}=lighting(f);
  const u=cap(x*SAMPLES_PER_TILE-.5,0,size-1),v=cap(y*SAMPLES_PER_TILE-.5,0,size-1);
  const i=Math.floor(u),j=Math.floor(v),dx=u-i,dy=v-j;
  const a=(j*size+i)*4,b=(j*size+Math.min(i+1,size-1))*4;
  const row=(Math.min(j+1,size-1)-j)*size*4;
  const sample=(channel)=>{
   const top=pixels[a+channel]*(1-dx)+pixels[b+channel]*dx;
   const bottom=pixels[a+row+channel]*(1-dx)+pixels[b+row+channel]*dx;
   return (top*(1-dy)+bottom*dy)/255;
  };
  return (isExterior({x,y,floor:f})?.105+flash*.32:.012)+sample(0)*(.94+.06*Math.sin(t*8.3))*.68+sample(1)*(.10+2.4*flash)*.53;
 }
 const deepShadow=.042;
 const shadowAt=(p,t=0)=>lightAt(p.x,p.y,floorOf(p),t)<deepShadow;
 const focal=(w,outside=false,fov=90)=>w/2/Math.tan(fov*Math.PI/360);
 let surfaceCache=null;
 // Textured perspective floor/ceiling, generated from world coordinates rather than screen bands.
 function surfaces(c,w,h,p,a,t,flash,half=h/2,eye=EYE,fov=90){
  if(!surfaceCache||surfaceCache.width!==w||surfaceCache.height!==h)surfaceCache=c.createImageData(w,h);
  const outside=isExterior(p),data=surfaceCache.data,F=focal(w,outside,fov),cs=Math.cos(a),sn=Math.sin(a),plane=Math.tan(fov*Math.PI/360),f=floorOf(p);
  const stride=w>500?3:2;
  for(let sy=0;sy<h;sy+=stride){
   const floor=sy>half,z=Math.min(42,(floor?eye:HEIGHT-eye)*F/Math.max(1,Math.abs(sy-half))),sky=sy<half;
   let wx=p.x+z*(cs+sn*plane),wy=p.y+z*(sn-cs*plane),sxStep=-z*sn*plane*2/w*stride,syStep=z*cs*plane*2/w*stride;
   for(let x=0;x<w;x+=stride,wx+=sxStep,wy+=syStep){
    const cx=Math.floor(wx),cy=Math.floor(wy),u=wx-cx,v=wy-cy,region=regions[f]?.[cy]?.[cx]||'hall',th=palettes[region],color=floor?th.floor:th.ceiling;
    const local=lightAt(wx,wy,f,t,flash),pool=.38+.62*cap((local-.025)/.034,0,1);const exposure=(.009+local*1.4)*pool;
    let detail=1;
    if(outside&&!floor){const cloud=.64+.23*Math.sin(wx*.12+wy*.1+t*.16);const rr=6+cloud*5+flash*52,gg=10+cloud*6+flash*65,bb=17+cloud*10+flash*86;for(let yy=sy;yy<Math.min(h,sy+stride);yy++)for(let xx=x;xx<Math.min(w,x+stride);xx++){let i=(yy*w+xx)*4;data[i]=rr;data[i+1]=gg;data[i+2]=bb;data[i+3]=255}continue}
    if(floor){
     if(region==='exterior'){const path=wx>20&&wx<27;detail=(path?1.25:.75)*(.65+nrand(Math.floor(wx*22),Math.floor(wy*22),f)*.65)}
     else if(th.pattern==='wood'){const plank=Math.floor(wx*4),cross=(wy+(plank%3)*.59)%2.2;detail=(u*4%1<.065||cross<.022)?.58:.9+nrand(plank,Math.floor(wy*3),f)*.22;detail*=.9+.13*Math.sin(wy*31+plank*1.71)}
     else if(th.pattern==='parquet'){const x2=Math.floor(wx*2),y2=Math.floor(wy*2);detail=(u*2%1<.045||v*2%1<.045)?.52:((x2+y2)%2?.94:1.15);detail*=.91+.12*Math.sin((x2%2?wx:wy)*39)}
     else {detail=(u<.055||v<.055)?.43:(cx+cy)%2?1.0:.70;detail*=.89+.13*Math.sin((wx+wy*.8)*14+Math.sin(wy*8))}
     // Worn crimson hall runner with gold edging, patterned by repeated small diamonds.
     if(carpetAt(wx,wy,f)){const border=wx<22.68||wx>24.32;const q=border?[129,98,48]:[75,25,34];let pat=border?1:(Math.abs((wx*2)%1-.5)+Math.abs((wy*2)%1-.5)<.18?1.35:.86);const rr=q[0]*pat*exposure,gg=q[1]*pat*exposure,bb=q[2]*pat*exposure;for(let yy=sy;yy<Math.min(h,sy+stride);yy++)for(let xx=x;xx<Math.min(w,x+stride);xx++){let i=(yy*w+xx)*4;data[i]=rr;data[i+1]=gg;data[i+2]=bb;data[i+3]=255}continue}
    }else {const U=(wx%2+2)%2,V=(wy%2+2)%2;detail=(U<.105||V<.105)?.48:(U<.19||V<.19)?.82:.9+nrand(cx,cy,f)*.12}
    const light=exposure*detail;
    const rr=color[0]*light,gg=color[1]*light,bb=color[2]*light;for(let yy=sy;yy<Math.min(h,sy+stride);yy++)for(let xx=x;xx<Math.min(w,x+stride);xx++){let i=(yy*w+xx)*4;data[i]=rr;data[i+1]=gg;data[i+2]=bb;data[i+3]=255}
   }
  }
  c.putImageData(surfaceCache,0,0);
 }
 function wall(c,x,step,top,height,r,z,q,t,flash,flicker=1){
  const theme=themeAt(r.ax+.5,r.ay+.5,r.floor),u=r.t,face=r.side?.77:1;
  const sx=r.side?r.ix+u:r.ax+.5+.38*(r.ix-r.ax);
  const sy=r.side?r.ay+.5+.38*(r.iy-r.ay):r.iy+u;
  const local=lightAt(sx,sy,r.floor,t,flash),pool=.38+.62*cap((local-.025)/.034,0,1);const light=(.009+local*1.4)*pool*face*flicker;
  const Y=v=>top+height*v,fill=(color,v,len,a=1)=>{c.fillStyle=rgb(color[0]*light*a,color[1]*light*a,color[2]*light*a);c.fillRect(x,Y(v),step+1,Math.max(.5,height*len))};
  const grain=.89+.11*Math.sin(u*TAU*8+r.ix*.8)+nrand(Math.floor(u*40),r.iy,r.floor)*.06;
  if(r.doorId){fill([108,72,46],0,1,1.15);fill([75,49,29],.07,.85,1.05);return}
  if(r.facade){fill([113,109,100],-2.0,3.0,1.45);for(const off of [-2,-1,0]){fill([54,52,50],off,.08,1.5);if(u>.20&&u<.80&&windowAt(r.ix+.5,r.iy+.5,-off))fill([42,76,106],off+.18,.53,1.5)}return}
  fill(theme.wall,0,1,grain);
  // Draw moulding, wallpaper bands, wooden wainscoting, inset panel seams.
  fill(theme.panel,.66,.34,.93);fill(theme.panel,.63,.023,1.23);fill(theme.panel,.62,.012,.65);fill(theme.panel,.94,.04,1.3);fill(theme.panel,.985,.015,.48);
  fill(theme.panel,0,.023,.66);fill(theme.panel,.023,.025,1.30);fill(theme.panel,.050,.013,.65);
  if(u<.045||u>.955){fill(theme.panel,.67,.275,.55);fill(theme.wall,.067,.55,.79)}
  else if(u<.075||u>.925)fill(theme.panel,.7,.21,1.34);
  if(Math.floor(u*13)%3===0){fill(theme.wall,.10,.49,.92);if(Math.floor(u*70)%2===0)fill(theme.wall,.26,.18,.78)}
  // Exterior arched stained windows, heavy wood surrounds, rain and distant lightning.
  const isWindow=hasWindow(r.ax,r.ay,r.ix,r.iy,r.floor);
  if(isWindow&&u>.075&&u<.925){
   if(r.windowOpen){fill([16,25,38],.16,.5,1.4);return}
   const curve=Math.sqrt(Math.max(0,1-Math.pow((u-.5)/.425,2))),head=.09+.19*(1-curve),foot=.66,frame=.035;
   fill([59,41,30],head-frame,foot-head+frame*2,1.26);
   if(u>.115&&u<.885){const glassHead=.122+.19*(1-Math.sqrt(Math.max(0,1-Math.pow((u-.5)/.385,2))));
    c.fillStyle=rgb(16+flash*34,30+flash*65,44+flash*100);c.fillRect(x,Y(glassHead),step+1,height*(foot-glassHead));
    const tree=.44+Math.sin(u*18+hash(r.ix,r.iy)%9)*.075+Math.sin(u*37)*.04;c.fillStyle=rgb(8+flash*13,15+flash*18,17+flash*24);c.fillRect(x,Y(Math.max(glassHead,tree)),step+1,height*(foot-Math.max(glassHead,tree)));
    for(let k=0;k<3;k++){const v=glassHead+((t*.68+k*.213+u*.85)%1)*(foot-glassHead);c.fillStyle='rgba(139,178,203,'+(.12+flash*.32)+')';c.fillRect(x,Y(v),Math.max(1,step),Math.max(.55,height*.023))}
    if(Math.abs(u-.5)<.026)fill([39,28,24],glassHead,foot-glassHead,1.36);
    fill([39,28,24],.385,.022,1.38);fill([39,28,24],.54,.016,1.19);
   }
   fill([57,37,23],.655,.025,1.5);return;
  }
  const feature=hash(r.ix,r.iy,r.floor+17)%13;
  // Framed portraits and landscapes in the gallery, periodically elsewhere; art is a dim stylised silhouette.
  if((regionAt(r.ax+.5,r.ay+.5,r.floor)==='gallery'||feature===1||feature===4)&&u>.18&&u<.82){
   fill([54,30,17],.20,.37,1.22);if(u>.215&&u<.785){fill([157,107,55],.22,.33,1.1);if(u>.25&&u<.75){
    const seed=hash(r.ix,r.iy,r.floor+8),background=seed%2?[38,53,50]:[52,45,43];fill(background,.244,.281,1);
    const v=(u-.5)/.25,shoulder=Math.sqrt(Math.max(0,1-v*v)),face=Math.sqrt(Math.max(0,1-Math.pow(v*1.78,2))),hair=seed%3===0?[50,43,39]:seed%3===1?[90,79,61]:[37,32,27];
    if(shoulder>0)fill(seed%2?[49,56,58]:[57,29,34],.391-.042*shoulder,.105+.042*shoulder,1);
    if(face>0){fill(hair,.257+.040*(1-face),.105*face,1);fill([115,86,69],.291+.027*(1-face),.072*face,1);if(Math.abs(v)>.225&&Math.abs(v)<.42)fill([47,33,30],.324,.006,1.2);if(Math.abs(v)<.10)fill([135,102,76],.326,.018,1.02);if(Math.abs(v)<.25)fill([75,45,44],.35,.004,1)}
    if(Math.abs(v)<.44){fill([128,118,93],.379,.033*(1-Math.abs(v)),1);if(Math.abs(v)<.09)fill([64,42,32],.407,.035,1)}
   }}
  }else if(feature===8&&u>.38&&u<.62){
   fill([61,43,25],.35,.18,.8);fill([132,104,56],.365,.12,1.3);
   if(Math.abs(u-.5)<.07){c.fillStyle=rgb(118*light+61,76*light+29,28*light+8);c.fillRect(x,Y(.32),step+1,height*.071)}
  }
  // Delicate cobwebs in corners of high walls, never abstract floating white triangles.
  if(hash(r.ix,r.iy,r.floor+33)%9===0&&(u<.24||u>.76)){
   const edge=Math.min(u,1-u),v=.065+edge*.9;
   c.fillStyle='rgba(170,168,156,'+(light*.35)+')';for(const k of [.0,.048,.096])c.fillRect(x,Y(v+k),step+1,Math.max(.4,height*.0028));
   if(Math.floor(edge*40)%5===0)c.fillRect(x,Y(.065),Math.max(.65,step),height*Math.min(.24,edge*.85));
  }
 }
 const imageCache=new Map();
 function sprite(type){
  if(imageCache.has(type))return imageCache.get(type);
  const cv=document.createElement('canvas');cv.width=192;cv.height=192;const c=cv.getContext('2d');
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)},line=(x1,y1,x2,y2,col,width=2)=>{c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()},poly=(p,col)=>{c.fillStyle=col;c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()},ell=(x,y,rx,ry,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill()};
  const wood='#4b2d22',edge='#77533a',dark='#2b1b17',gold='#baa16d',fabric='#66414c',hl='#9e7565';
  const frame=(x,y,w,h)=>{rect(x,y,w,h,dark);rect(x+5,y+4,w-10,h-8,wood);line(x+5,y+4,x+w-6,y+4,edge,3);line(x+w-5,y+5,x+w-5,y+h-5,'#2f1e1a',4)};
  const leg=(x,y,h)=>{rect(x,y,8,h,dark);line(x+2,y,x+2,y+h,edge,2)};
  const shadow=()=>ell(96,184,79,6,'#100c0b65');
  if(['range','linen'].includes(type)){shadow();frame(8,77,176,108);frame(14,90,73,85);frame(103,90,73,85);rect(5,70,182,9,'#bbb7a8');ell(53,68,31,7,dark);rect(54,38,6,29,gold);rect(52,36,22,5,gold);for(let i=0;i<4;i++)ell(137,66-i*5,29,6,'#d4cdba')}
  else if(type==='bookshelf'){shadow();frame(22,8,150,176);poly([[22,8],[172,8],[164,2],[30,2]],edge);for(let y=17;y<170;y+=38){rect(30,y+30,134,5,edge);const cols=['#7c4a3d','#756344','#394b51','#4f694e','#86684a','#493c57'];for(let j=0;j<11;j++){const bh=17+(hash(j,y)%13),bx=31+j*12;rect(bx,y+28-bh,9,bh,cols[hash(j,y)%cols.length]);line(bx+2,y+30-bh,bx+7,y+30-bh,'#a99b7a',1);line(bx+2,y+24,bx+6,y+24,'#c8a66d',1)}}rect(14,176,166,9,edge)}
  else if(type==='wardrobe'||type==='cabinet'||type==='cupboard'){shadow();frame(22,12,148,166);poly([[15,12],[178,12],[162,4],[31,4]],edge);for(const x of [30,99]){frame(x,25,62,140);rect(x+8,34,46,51,'#59392b');rect(x+8,91,46,66,'#523126');ell(x+48,96,3,3,gold)}rect(24,177,18,8,dark);rect(150,177,18,8,dark)}
  else if(type==='bed'){shadow();frame(18,20,155,95);for(const x of [16,166]){rect(x,7,11,146,wood);ell(x+5,8,8,7,edge)}poly([[26,80],[158,80],[178,158],[12,158]],'#d8ceba');poly([[18,109],[165,109],[177,157],[13,157]],fabric);for(let i=0;i<6;i++)line(20+i*25,113,15+i*28,155,'#825761',2);rect(15,153,164,17,wood);leg(22,170,14);leg(159,170,14);ell(58,89,29,11,'#f0e3cf');ell(131,89,27,11,'#d6c9b9')}
  else if(type==='table'||type==='desk'||type==='deskBack'){shadow();for(const x of [30,150])leg(x,104,77);poly([[20,69],[166,69],[181,106],[7,106]],edge);rect(7,103,174,12,wood);rect(15,115,165,9,dark);for(let i=0;i<12;i++)line(17+i*14,106,25+i*13,75,'#9a6b482a',1);if(type==='deskBack'){frame(30,119,130,32);}else if(type==='desk'){frame(30,119,130,32);line(91,123,91,147,dark,2);ell(56,134,4,2,gold);ell(123,134,4,2,gold);rect(61,71,62,25,'#8e7c66');line(92,72,92,95,'#4d4032')}else{ell(95,88,29,9,'#b4a48c');ell(95,88,21,5,'#6d5d4c');rect(90,55,9,30,gold);ell(94,54,5,4,'#e4b570')}}
  else if(type==='chair'||type==='settee'){shadow();const x=type==='chair'?45:14,w=type==='chair'?104:164;frame(x,15,w,104);rect(x+10,26,w-20,80,fabric);for(let i=0;i<4;i++)line(x+20+i*(w-30)/3,27,x+20+i*(w-30)/3,106,'#916472',1.5);poly([[x+7,103],[x+w-8,103],[x+w+3,135],[x-4,135]],'#815962');rect(x-4,135,w+8,19,wood);leg(x+5,152,31);leg(x+w-13,152,31);if(type==='settee'){rect(x-3,82,14,60,edge);rect(x+w-11,82,14,60,edge);ell(x+4,83,12,7,edge);ell(x+w-4,83,12,7,edge)}}
  else if(type==='clock'){shadow();frame(54,6,84,176);poly([[49,20],[143,20],[126,4],[66,4]],edge);ell(96,47,29,29,gold);ell(96,47,25,25,'#ccbfa1');for(let i=0;i<12;i++){const a=i*TAU/12;line(96+Math.cos(a)*20,47+Math.sin(a)*20,96+Math.cos(a)*23,47+Math.sin(a)*23,'#42362c',1.4)}line(96,47,88,31,'#39291f',2);line(96,47,108,51,'#39291f',3);frame(64,87,64,77);line(96,91,96,139,gold,3);ell(96,142,14,14,gold);rect(46,176,101,9,edge)}
  else if(type==='statue'){shadow();rect(55,144,82,37,'#625b53');rect(47,181,98,6,'#777068');ell(96,29,20,25,'#9c9991');poly([[76,45],[112,46],[123,74],[140,139],[53,139],[64,78]],'#777871');poly([[82,48],[94,56],[81,139],[58,139],[67,79]],'#a2a096');poly([[100,51],[111,50],[131,139],[102,139]],'#575953');line(77,63,91,93,'#b8b2a3',3);line(103,74,119,134,'#a4a096',2)}
  else if(type==='vase'){shadow();rect(63,121,66,63,wood);rect(59,120,74,8,edge);ell(96,116,37,18,'#527675');ell(96,99,29,29,'#6e8984');rect(85,64,22,19,'#668782');ell(96,64,14,5,'#668782');ell(96,63,9,2,'#263c3a');line(84,78,80,118,'#9bb0a2',3);for(let i=0;i<4;i++)line(72+i*15,94,76+i*12,106,'#b3a073',1)}
  else if(type==='crate'||type==='trunk'){shadow();for(const [x,y,w,h] of [[19,102,93,80],[103,115,72,68],[55,24,94,79]]){frame(x,y,w,h);line(x+6,y+7,x+w-6,y+h-6,edge,8);line(x+6,y+h-6,x+w-6,y+7,edge,8);for(let j=1;j<4;j++)line(x+j*w/4,y,x+j*w/4,y+h,'#34231f',1.2)}}
  else if(type==='fireplace'){shadow();frame(16,50,160,130);rect(4,46,184,15,edge);rect(63,103,66,77,'#151013');poly([[63,103],[96,76],[129,103]],'#221719');rect(54,179,83,8,'#332a25');for(const x of [24,147])for(let y=62;y<173;y+=15)line(x,y,x+18,y,'#8b6750',2);line(79,169,109,159,'#63422f',5);line(83,158,111,170,'#493226',5)}
  else if(type==='piano'){shadow();polygonPiano();function polygonPiano(){poly([[12,25],[157,25],[180,69],[22,69]],edge);frame(22,67,158,62);rect(30,118,139,20,'#dcd5bb');for(let j=0;j<22;j++){line(30+j*6.4,118,30+j*6.4,138,'#442d24',.8);if(j%7!==2&&j%7!==6)rect(33+j*6.4,118,4,12,dark)}rect(24,140,152,9,wood);leg(32,147,37);leg(156,147,37);frame(73,61,47,35)}}
  else if(type==='tub'){shadow();ell(96,73,85,31,'#b9b8b0');ell(96,73,76,21,'#5b6e6f');poly([[12,76],[180,76],[155,154],[37,154]],'#94a19e');ell(96,150,62,14,'#94a19e');line(25,80,45,137,'#d4d1c4',4);for(const x of [52,135])leg(x,150,25);rect(155,38,8,28,gold);rect(148,37,17,6,gold);ell(150,37,8,5,gold)}
  else if(type==='toilet'){shadow();rect(112,47,47,68,'#b4c0bd');ell(112,119,56,29,'#dde1dc');ell(112,118,43,17,'#829a99');poly([[56,121],[166,121],[136,159],[86,159]],'#b8c3be');rect(89,155,45,22,'#d2dcd6')}
  else if(type==='bathSink'){shadow();rect(51,8,91,91,'#697d7b');rect(58,15,77,77,'#aad0d2');ell(96,114,69,30,'#d2ddd9');ell(96,111,55,17,'#849e9a');rect(88,128,17,48,'#c0d1cc');rect(82,173,29,8,'#acbbb6')}
  else if(type==='lantern'){shadow();rect(85,65,22,109,dark);rect(61,174,70,10,edge);frame(61,22,70,63);poly([[62,22],[96,4],[130,22]],'#937b4d');rect(71,32,50,43,'#9a8051');rect(89,32,13,43,'#6d5839');ell(95,57,8,13,'#ffe2a3');line(69,30,69,77,gold,3);line(123,30,123,77,gold,3)}
  else if(type==='chandelier'){line(96,0,96,61,'#7e6848',8);ell(96,69,20,11,gold);line(17,100,176,100,gold,4);for(const x of [26,61,96,131,166]){line(96,64,x,103,'#aa9360',3);line(x,103,x,132,'#7b683d',3);ell(x,107,13,5,gold);rect(x-3,70,6,31,'#b89d79');ell(x,70,4,5,'#f6d4a5');poly([[x-3,129],[x+3,129],[x+1,167],[x-1,170]],'#bac3bfaa')}ell(96,138,7,8,gold);line(96,143,96,181,'#b6bcb07a',2)}
  else if(type==='tree'){rect(88,64,18,122,'#45392b');for(const [x,y,r] of [[96,35,48],[60,70,44],[135,71,43],[96,91,48]])ell(x,y,r,r*.75,'#293e35')}
  else if(type==='web'){for(const [x,y] of [[0,185],[0,115],[0,45],[43,0],[115,0],[185,0]])line(185,185,x,y,'#c7c6b984',1.5);for(let j=1;j<=4;j++){c.beginPath();c.strokeStyle='#cdcbbb66';c.lineWidth=1.1;c.arc(185,185,j*44,Math.PI,Math.PI*1.5);c.stroke()}}
  imageCache.set(type,cv);return cv;
 }
 function stairSprite(direction){
  const key=direction>0?'stairup':'stairdown';if(imageCache.has(key))return imageCache.get(key);
  const cv=document.createElement('canvas');cv.width=192;cv.height=192;const c=cv.getContext('2d');
  c.fillStyle='#2c1d18';c.fillRect(14,79,164,111);for(let i=0;i<9;i++){const y=190-i*12,w=166-i*10,x=(192-w)/2;c.fillStyle=i%2?'#6d4930':'#86603e';c.fillRect(x,y-11,w,8);c.fillStyle='#30211d';c.fillRect(x,y-3,w,4)}
  c.strokeStyle='#9c7950';c.lineWidth=5;c.beginPath();c.moveTo(9,188);c.lineTo(9,93);c.lineTo(55,55);c.moveTo(183,188);c.lineTo(183,93);c.lineTo(137,55);c.stroke();
  for(let i=0;i<5;i++){const y=172-i*19,x=9+i*9;c.beginPath();c.moveTo(x,y);c.lineTo(x,y-48);c.moveTo(192-x,y);c.lineTo(192-x,y-48);c.stroke()}
  c.fillStyle='#1e2726';c.fillRect(41,6,110,39);c.strokeStyle='#cdb782';c.lineWidth=2;c.strokeRect(41,6,110,39);c.fillStyle='#ffe0aa';c.textAlign='center';c.font='bold 23px system-ui';c.fillText(direction>0?'▲ UP':'▼ DOWN',96,33);imageCache.set(key,cv);return cv;
 }
 function drawProp(c,o,x,base,scale,z,depths,w,t,flash){
  const image=o.kind==='stairs'?stairSprite(o.direction):sprite(({console:"table",banquet:"table",coffeeTable:"table",pew:"settee",packing:"crate",toys:"crate",fern:"tree"})[o.type]||(o.type==='desk'&&Number.isFinite(o.viewY)&&(o.viewY-o.y)*drawerFront(o)<0?'deskBack':o.type)),width=(o.w||1.7)*scale,height=(o.h||1.8)*scale,y=base-(o.lift||0)*scale-height,left=x-width/2;
  if(width<2||height<2)return;
  c.save();const local=lightAt(o.x,o.y,o.floor??0,t,flash);const light=cap((.03+local*1.1)*(local<.089?.55:1),.045,1);c.globalAlpha=cap(.95/(1+z*.028),.43,1);c.filter='brightness('+light+')';
  // Per-strip wall occlusion prevents furniture sprites drawing through corners.
  const start=Math.max(0,Math.ceil(left)),end=Math.min(w,Math.floor(left+width));let run=-1;
  const drawRun=(a,b)=>{if(a<0||b<=a)return;const srcX=cap((a-left)/width*192,0,191.99),sw=Math.min(192-srcX,(b-a)/width*192);if(sw>0)c.drawImage(image,srcX,0,sw,192,a,y,b-a,height)};
  for(let px=start;px<=end;px++){const visible=px<end&&z<=depths[px]+.15;if(visible&&run<0)run=px;else if(!visible&&run>=0){drawRun(run,px);run=-1}}
  c.restore();
 }
 function dust(c,w,h,t,flash){
  for(let i=0;i<34;i++){const x=((nrand(i,7)*w+Math.sin(t*.31+i)*14+w)%w),y=((nrand(i,13)*h-t*(5+nrand(i,22)*9)%h+h)%h),a=(.08+flash*.09+nrand(i,3)*.13)*(1-Math.abs(x/w-.5)*.9);c.fillStyle='rgba(205,196,164,'+a.toFixed(3)+')';c.fillRect(x,y,i%7===0?1.8:.7,i%7===0?1.8:.7)}
 }
 return {flightOf,inFlight,aimVolume,itemPose,drawerFront,loose,looseIn,smallAt,surfacesForObjects,layoutSeed,N,FLOORS,HEIGHT,EYE,COURTYARD_END,atticDoor,escapePoint,isExterior,interactives,interactiveById,doorAt,windowAt,isOpen,isLocked,isPresent,keyRequirement,setInteractions,safeKeyAt,targetInteraction,useInteraction,maps,regions,roomLists,palettes,open,clear,insideMansion,creatureInside,slideBody,survivorClear,SURVIVOR_RADIUS,deskUnder,cover,hasWindow,lighting,lightAt,shadowAt,obstructed,cells,exit,spawn,fuseSpots,monsterSpawn,stairs,floorOf,floorName,regionAt,themeAt,carpetAt,footstepSurface,decor,dist,pursueDistance,nearestStair,stairFlights,nearFlights,shaftAt,stairFlight,stairElevation,neighbors,nearestCell,pathNext,reachable,id,ray,wardrobePose,wardrobeDuration,wardrobeLookLimit,wardrobeLookOffset,wardrobeLookYaw,wardrobeExposed,updateWardrobePeek,lightning,focal,surfaces,wall,drawProp,dust};
};
let Mansion=createMansion(0);
function useMansionLayout(seed=0){if(Mansion.layoutSeed!==seed)Mansion=createMansion(seed);return Mansion;}
