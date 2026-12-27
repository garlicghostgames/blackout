// Procedural articulated creature concept meshes, shared world-unit geometry.
// The mesh is material-tagged for the same depth-sorted renderer as SurvivorArt.
const CreatureRealism=(()=>{
 const TAU=2*Math.PI,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=a=>mul(a,1/(Math.hypot(a[0],a[1],a[2])||1)),lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
 const shades=new Map(),noiseMemo=new Map(),byte=Array.from({length:256},(_,i)=>i.toString(16).padStart(2,'0'));
 const tint=(hex,f)=>{
  const k=Math.round(f*128),key=hex+':'+k;
  let value=shades.get(key);if(value)return value;
  const m=k/128,r=clamp(Math.round(parseInt(hex.slice(1,3),16)*m),0,255),g=clamp(Math.round(parseInt(hex.slice(3,5),16)*m),0,255),b=clamp(Math.round(parseInt(hex.slice(5,7),16)*m),0,255);
  value='#'+byte[r]+byte[g]+byte[b];shades.set(key,value);return value
 };
 const noise=(i,j,k)=>{
  const key=i+32*j+1024*k;
  if(noiseMemo.has(key))return noiseMemo.get(key);
  const n=Math.sin(i*15.32+j*37.97+k*71.11)*Math.cos(i*4.07-j*19.27+k*.71);noiseMemo.set(key,n);return n
 };
 function facet(out,v,c,m,ns=null){const face={v,c,m};if(ns){face.ns=ns;const a=ns[0],b=ns[1],d=ns[2],e=ns[3];face.n=unit([a[0]+b[0]+d[0]+e[0],a[1]+b[1]+d[1]+e[1],a[2]+b[2]+d[2]+e[2]])}out.push(face)}
 // Ring loft: oriented, anatomically shaped elliptical cross sections; use a
 // common reference axis so tapered joints do not acquire sudden twists.
 // Each ring may include a surface contour modulation callback.
 function loft(out,rings,c,m,sides=12,seed=0,flute=0){
  const pts=rings.map(([p,rx,rz],i)=>{
   const before=rings[Math.max(0,i-1)][0],after=rings[Math.min(rings.length-1,i+1)][0],t=unit(sub(after,before));
   const ref=Math.abs(t[0])>.85?[0,0,1]:[1,0,0],u=unit(sub(ref,mul(t,ref[0]*t[0]+ref[1]*t[1]+ref[2]*t[2]))),v=cross(u,t);
   return Array.from({length:sides},(_,j)=>{
    const a=j*TAU/sides,w=1+flute*(Math.cos(a*5+i*.32+seed)+.3*Math.sin(a*8-i*.45));
    const xx=Math.cos(a)*rx*w,zz=Math.sin(a)*rz*w;return [p[0]+u[0]*xx+v[0]*zz,p[1]+u[1]*xx+v[1]*zz,p[2]+u[2]*xx+v[2]*zz];
   })
  });
  // Average the local surface derivatives to supply smooth lighting
  // normals without increasing tessellation; ring shapes remain true 3D.
  const ns=sides>=10?pts.map((row,i)=>row.map((v,j)=>{
   const longitudinal=sub(pts[Math.min(pts.length-1,i+1)][j],pts[Math.max(0,i-1)][j]),circum=sub(row[(j+1)%sides],row[(j+sides-1)%sides]);
   return unit(cross(longitudinal,circum))
  })):null;
  for(let i=0;i<pts.length-1;i++)for(let j=0;j<sides;j++){
   const next=(j+1)%sides;
   const variation=(m==='cloth'||m==='spectral'?.11:m==='skin'?.045:.06)*noise(i,j,seed);
   facet(out,[pts[i][j],pts[i+1][j],pts[i+1][next],pts[i][next]],tint(c,1+variation),m,ns?[ns[i][j],ns[i+1][j],ns[i+1][next],ns[i][next]]:null);
  }
  facet(out,pts[0],tint(c,.88),m);facet(out,pts.at(-1).slice().reverse(),tint(c,.93),m);
 }
 // Vertical anatomy surface, preserving actual X width and front/back depth.
 const body=(o,r,c,m,s=14,k=0,f=0)=>loft(o,r.map(([y,x,z,rx,rz])=>[[x,y,z],rx,rz]),c,m,s,k,f);
 function oval(out,p,rx,ry,rz,c,m,sides=12,levels=7,seed=0,flute=0){
  body(out,Array.from({length:levels},(_,i)=>{
   const a=-Math.PI/2+i*Math.PI/(levels-1);return [p[1]+Math.sin(a)*ry,p[0],p[2],Math.max(.0006,Math.cos(a)*rx),Math.max(.0006,Math.cos(a)*rz)]
  }),c,m,sides,seed,flute)
 }
 function tube(out,points,r,c,m,sides=10,seed=0,flute=0){
  loft(out,points.map((p,i)=>[p,Array.isArray(r[i])?r[i][0]:r[i],Array.isArray(r[i])?r[i][1]:r[i]]),c,m,sides,seed,flute)
 }
 const limb=(o,a,b,r1,r2,c,m,s=10,k=0,flute=0)=>tube(o,[a,lerp(a,b,.2),lerp(a,b,.75),b],[r1,r1*.94,r2*1.08,r2],c,m,s,k,flute);
 function ridge(o,a,b,r,c,m='skin',k=0){tube(o,[a,lerp(a,b,.46),b],[r*.64,r,r*.51],c,m,6,k)}
 // Front-facing folded cloth ribbon; torn ends are geometric not painted.
 function strip(out,center,halfWidths,c,m='cloth',seed=0,depth=.018){
  for(let i=0;i<center.length-1;i++){
   const [x,y,z]=center[i],[xx,yy,zz]=center[i+1],w=halfWidths[i],ww=halfWidths[i+1];
   const a=[x-w,y,z-depth*.35],b=[x,y,z+depth],d=[x+w,y,z-depth*.42];
   const A=[xx-ww,yy,zz-depth*.35],B=[xx,yy,zz+depth],D=[xx+ww,yy,zz-depth*.42];
   facet(out,[a,A,B,b],tint(c,.91+.06*noise(i,0,seed)),m);
   facet(out,[b,B,D,d],tint(c,1.05+.06*noise(i,1,seed)),m);
  }
 }
 function grasp(out,root,forward,side,pale,dark,phase,scale=1,claws=false,grounded=false){
  const f=unit(forward),w=unit(cross(f,grounded?[0,1,0]:[0,0,1])),across=Math.hypot(...w)>.01?w:[1,0,0],n=unit(cross(across,f));
  const palm=add(root,mul(f,.053*scale)),edge=add(root,mul(f,.103*scale));
  tube(out,[root,palm,edge],[[.028*scale,.023*scale],[.043*scale,.025*scale],[.044*scale,.019*scale]],pale,'skin',grounded?8:10,side);
  for(let j=0;j<4;j++){
   const spread=(j-1.5)*.026*scale,base=add(edge,mul(across,spread)),len=[.092,.133,.128,.097][j]*scale;
   const bend=.11+.06*Math.sin(phase*.7+j*.7+side);
   const p1=add(base,add(mul(f,len*.45),mul(across,spread*.23))),p2=add(p1,add(mul(f,len*.36),mul(n,bend*.12*scale))),tip=add(p2,add(mul(f,len*.19),mul(n,bend*.19*scale)));
   tube(out,[base,p1,p2,tip],[.014*scale,.012*scale,.009*scale,.005*scale],pale,'skin',grounded?6:7,j+5);
   if(claws)tube(out,[p2,tip,add(tip,add(mul(f,.024*scale),mul(n,.013*scale)))],[.008*scale,.007*scale,.001],dark,'bone',grounded?5:6,j);
  }
  const thumb=add(palm,mul(across,side*.039*scale)),tk=add(thumb,add(mul(f,.034*scale),mul(across,side*.039*scale))),tt=add(tk,mul(f,.04*scale));
  tube(out,[thumb,tk,tt],[.016*scale,.012*scale,.006*scale],pale,'skin',grounded?6:7,2);
  ridge(out,add(root,mul(n,-.023*scale)),add(edge,mul(n,-.018*scale)),.006*scale,tint(dark,1.35),'skin');
 }
 // Distorted but anatomically identifiable human head, with sculpted orbital
 // depression, cheekbones and a jaw. No exposed injury or gore.
 function face(out,p,scale,pale,shade,mode,tilt=0){
  const P=(x,y,z)=>[p[0]+scale*(x+tilt*y),p[1]+scale*y,p[2]+scale*z];
  const rings=[
   [-.132,-.007,.028,.039,.046],[-.100,-.006,.018,.069,.061],
   [-.057,.0,.005,.091,.078],[-.014,0,-.004,.101,.084],
   [.040,.004,-.011,.096,.089],[.090,.005,-.018,.083,.080],[.124,.001,-.026,.047,.058],[.136,0,-.025,.006,.010]
  ];
  const verts=rings.map(([y,x,z,rx,rz],k)=>Array.from({length:16},(_,j)=>{
   let a=TAU*j/16,s=Math.sin(a),c=Math.cos(a),front=Math.max(0,s);
   // orbital depression for the apparition/crawler; faceless stalker remains
   // smooth, with only subtle asymmetry and cheek contours.
   const depression=mode==='blank'?.003:.017;
   const orbital=(k===3||k===4)?depression*front*Math.exp(-Math.pow((Math.abs(c)-.44)*3.8,2)):0;
   return P(x+c*rx,y,z+rz*s-orbital);
  }));
  for(let k=0;k<verts.length-1;k++)for(let j=0;j<16;j++){
   const n=(j+1)%16,front=Math.max(0,Math.sin((j+.5)*TAU/16)),f=1+.045*noise(k,j,13)-((k===2||k===3)?front*.05:0);
   facet(out,[verts[k][j],verts[k+1][j],verts[k+1][n],verts[k][n]],tint(pale,f),'skin')
  }facet(out,verts[0],pale,'skin');facet(out,verts.at(-1).slice().reverse(),pale,'skin');
  if(mode==='blank'){
   // Featureless pallid mask stretched over the skull's face: no mouth or eyes.
   const mask=Array.from({length:7},(_,i)=>{
    const y=-.101+i*.03,rx=Math.sin((i+.55)*Math.PI/7.2)*.077;
    return Array.from({length:9},(_,j)=>{
     const u=j/8*2-1;return P(rx*u,y,.052+.037*Math.sqrt(1-u*u)+.007*Math.cos((i-3)*.5))
    })
   });
   for(let k=0;k<6;k++)for(let j=0;j<8;j++)facet(out,[mask[k][j],mask[k][j+1],mask[k+1][j+1],mask[k+1][j]],tint(pale,.96+.05*noise(k,j,33)),'skin');
  }else{
   for(const s of [-1,1]){
    // Sunken, non-graphic eye sockets and low, bony brows.
    oval(out,P(s*.048,.017,.064),.034*scale,.022*scale,.013*scale,shade,'skin',10,5,7);
    oval(out,P(s*.048,.016,.078),.012*scale,.0075*scale,.004*scale,mode==='crawler'?'#81694e':'#182628','spectral',9,4,3);
    ridge(out,P(s*.016,.044,.080),P(s*.085,.039,.057),.010*scale,tint(pale,.83),'skin',2);
    ridge(out,P(s*.091,-.013,.036),P(s*.056,-.045,.077),.012*scale,tint(pale,.85),'skin',4);
    ridge(out,P(s*.063,-.062,.060),P(s*.041,-.104,.057),.010*scale,tint(pale,.75),'skin',7)
   }
   tube(out,[P(0,.040,.081),P(0,-.012,.100),P(0,-.037,.086)],[.010*scale,.019*scale,.014*scale],pale,'skin',8,3);
   const jaw=mode==='crawler'?-.079:-.086;
   const crease=[P(-.045,jaw,.063),P(-.021,jaw-.007,.083),P(.021,jaw-.006,.083),P(.045,jaw,.063)];
   tube(out,crease,[.004*scale,.0055*scale,.0055*scale,.004*scale],shade,'skin',6,8);
   ridge(out,P(-.035,jaw-.011,.064),P(.035,jaw-.011,.064),.007*scale,tint(pale,.78),'skin',5);
  }
 }
 function hollow(phase){
  const o=[],breath=Math.sin(phase*.42)*.008,bob=Math.abs(Math.sin(phase*.5))*.019;
  const cloth='#343832',lining='#272822',skin='#979484',shade='#605e53',bone='#b2a88f',sway=Math.sin(phase*.55)*.018;
  // Slender pelvis, narrow waist, hunched broad shoulder blades, long neck.
  body(o,[[.79+bob,0,-.018,.124,.086],[.92+bob,0,-.009,.139,.098],[1.035+bob,0,.018,.107,.075],[1.19+bob,sway,.054,.111,.086],[1.37+bob,sway,.075,.165,.107+breath],[1.48+bob,sway,.093,.20,.109+breath],[1.56+bob,sway,.12,.168,.089],[1.62+bob,sway,.14,.068,.065]],cloth,'cloth',16,8,.055);
  body(o,[[.72+bob,0,-.007,.11,.080],[.82+bob,0,-.013,.147,.102],[.91+bob,0,-.009,.137,.093]],lining,'cloth',13,3,.065);
  // Worn coat hanging open at the ribs, with fractured pleats and torn tails.
  for(const s of [-1,1]){
   const points=[[s*.085+sway,1.55+bob,.208],[s*.087,1.39+bob,.187],[s*.056,1.18+bob,.142],[s*.059,1.02+bob,.116],[s*.098,.81+bob,.103],[s*.119,.63+bob+Math.sin(phase*.65+s)*.018,.074]];
   strip(o,points,[.055,.067,.06,.072,.069,.002],s===1?'#41443b':'#3d4038','cloth',s+12,.017);
   ridge(o,[s*.18,1.48+bob,.135],[s*.048,1.59+bob,.17],.022,'#4a4c42','cloth',2)
  }
  for(let j=0;j<5;j++){
   const k=j-2,y=1.06+bob+j*.063;
   ridge(o,[k*.014-.039,y-.018,.118+j*.012],[k*.011+.041,y+.012,.123+j*.012],.007,'#242821','cloth',j)
  }
  // Ragged asymmetric coat edging; hanging strips and seams follow its
  // contours rather than reading as a smooth rectangular lower hem.
  for(let j=0;j<7;j++){
   const x=(j-3)*.037,side=j%2===0?1:-1,y=.79+bob,rz=.073;
   strip(o,[[x,y,rz],[x+side*.016,y-.075,rz-.009],[x+side*.025+.009*Math.sin(phase+j),y-.125-(j%3)*.025,rz-.032]],[.026,.018,.001],j%3===0?'#4b4b3e':'#34372e','cloth',j,.007)
  }
  for(let j=0;j<4;j++){
   const y=1.15+bob+j*.082;
   ridge(o,[.106,y,.159],[.145,y+.026,.136],.0055,'#686756','cloth',j);
   ridge(o,[-.117,y+.012,.145],[-.065,y+.003,.157],.004,'#232620','cloth',j);
  }
  // High collar, narrow neck tendons, broad cranium leaning ahead of body.
  body(o,[[1.53+bob,sway,.125,.073,.063],[1.61+bob,sway,.155,.059,.055],[1.72+bob,sway*.8,.179,.048,.050],[1.79+bob,sway*.7,.174,.055,.052]],skin,'skin',10,9);
  for(const s of [-1,1])ridge(o,[s*.039,1.60+bob,.199],[s*.027,1.77+bob,.219],.008,shade,'skin',3);
  face(o,[sway*.7,1.88+bob,.179],1.15,skin,'#383a31','blank',-.05);
  // Draped sleeves and unusually long forearms, joint tendons and hooked fingers.
  for(const s of [-1,1]){
   const step=Math.sin(phase+s*Math.PI*.5),swing=.11*step;
   const shoulder=[s*.174+sway,1.48+bob,.12],elbow=[s*.29+sway,1.035+bob,.047+swing],wrist=[s*.342,.58+bob,.161+swing*.6];
   tube(o,[shoulder,lerp(shoulder,elbow,.20),lerp(shoulder,elbow,.77),elbow],[.070,.071,.048,.043],cloth,'cloth',11,5+s,.085);
   for(let j=0;j<3;j++){
    const a=lerp(shoulder,elbow,.42+j*.15),b=lerp(shoulder,elbow,.52+j*.15);
    ridge(o,add(a,[s*.044,0,.013]),add(b,[s*.044,0,.008]),.009,'#43463b','cloth',j)
   }
   oval(o,elbow,.042,.047,.042,tint(cloth,1.1),'cloth',9,5,2);
   tube(o,[elbow,lerp(elbow,wrist,.24),lerp(elbow,wrist,.58),wrist],[[.035,.043],[.047,.039],[.032,.038],[.023,.024]],skin,'skin',11,s+7);
   ridge(o,add(elbow,[s*.023,-.018,.029]),add(wrist,[s*.012,.027,.018]),.008,shade,'skin',2);
   grasp(o,wrist,[s*.098,-1,.19],s,skin,bone,phase,1.02,true);
   // Slow asymmetric gait with knees and grounded foot plant.
   const a=phase+s*Math.PI*.5,k=Math.sin(a),lift=Math.max(0,k)*.055,z=.12*Math.cos(a);
   const hip=[s*.075,.82+bob,-.015],knee=[s*.105,.415+bob,z*.38+.045],ankle=[s*.118,.082+lift,z];
   tube(o,[hip,lerp(hip,knee,.25),lerp(hip,knee,.72),knee],[.071,.068,.052,.041],cloth,'cloth',12,s+1,.05);
   tube(o,[knee,lerp(knee,ankle,.20),lerp(knee,ankle,.66),ankle],[.043,.051,.036,.027],lining,'cloth',11,s+10,.06);
   for(let j=0;j<3;j++)ridge(o,add(lerp(knee,ankle,.42+j*.12),[.021,0,.029]),add(lerp(knee,ankle,.49+j*.12),[-.019,0,.030]),.006,cloth,'cloth',j)
   body(o,[[.022+lift,s*.118,z+.045,.052,.116],[.043+lift,s*.118,z+.05,.055,.114],[.083+lift,s*.118,z+.018,.051,.087],[.13+lift,s*.118,z+.003,.039,.042]],'#2c2b27','leather',10,2,.03);
  }
  // Distinct spine and scapula shapes beneath the worn fabric on back.
  for(let k=0;k<7;k++){const y=1.13+k*.055+bob,z=.052+k*.011;ridge(o,[sway-.023,y,z-.095],[sway+.023,y+.014,z-.101],.010,'#4b4c43','cloth',k)}
  return o
 }
 function whisper(phase){
  const o=[],hover=.035*Math.sin(phase*.58),flow=.06*Math.sin(phase*.87),pale='#b8c5bf',black='#253737',dark='#3c4c4e',shroud='#6b8284';
  const Y=y=>y+hover;
  // Inner body: narrow, hovering human silhouette behind an open spectral cloak.
  body(o,[[Y(.25),flow*.43,-.08,.015,.027],[Y(.52),flow*.55,-.06,.118,.078],[Y(.89),flow*.35,-.025,.119,.094],[Y(1.17),0,.01,.145,.115],[Y(1.36),0,.02,.195,.112],[Y(1.44),0,.017,.071,.064]],'#3e5052','spectral',14,2,.08);
  // Radial irregular cloth folds, open at front, each strip has its own tail
  // length and oscillates at a slightly different frequency.
  const N=28,rows=[1.46,1.39,1.30,1.16,1.02,.86,.69,.53,.38,.24],radius=[.072,.162,.217,.238,.249,.246,.232,.215,.190,.17];
  const cloak=rows.map((y,i)=>Array.from({length:N+1},(_,j)=>{
   const a=Math.PI*.64+j/N*Math.PI*1.72,lower=i/(rows.length-1),fold=1+.155*Math.cos(a*9+i*.38)+.045*Math.sin(a*17-i*.3);
   const tail=i===rows.length-1?(.075*Math.sin(j*2.49)+.11*Math.cos(j*.77)):0;
   const xx=Math.cos(a)*radius[i]*fold+flow*lower*.60,zz=Math.sin(a)*radius[i]*.70*fold-.035*lower+Math.sin(phase*.9+j*.53+lower*3)*.045*lower;
   return [xx,Y(y+tail),zz]
  }));
  for(let i=0;i<cloak.length-1;i++)for(let j=0;j<N;j++){
   const c=tint(shroud,.73+.20*(.5+.5*Math.cos(j*TAU*9/N+.3*i))+.05*noise(i,j,27));
   facet(o,[cloak[i][j],cloak[i][j+1],cloak[i+1][j+1],cloak[i+1][j]],c,'spectral')
  }
  // Longer independent hanging tongues reinforce the shredded fabric edge.
  for(let j=0;j<9;j++){
   const a=(j-.5)*TAU/9,x=.169*Math.cos(a),z=.10*Math.sin(a)-.035,dy=.08+.06*Math.sin(j*3.7);
   strip(o,[[x,Y(.51),z],[x+flow*.4,Y(.33),z-.04],[x+flow*.8+.02*Math.sin(phase+j),Y(.17+dy),z-.10],[x+flow*1.1,Y(.09+dy),z-.13]],[.038,.041,.026,.001],j%2?'#596e72':'#839798','spectral',j,.016);
  }
  tube(o,[[0,Y(1.37),.009],[0,Y(1.48),.02],[.006,Y(1.58),.032]],[.063,.058,.055],pale,'skin',10,1);
  face(o,[.007,Y(1.66),.031],1.15,pale,black,'ghost',.04);
  // Hood has a genuine opening. Outer fabric wraps back and sides of skull;
  // inner and outer rims follow the oval opening without covering the face.
  const rim=[],back=[],inner=[],top=[];
  for(let j=0;j<20;j++){
   const a=j*TAU/20,s=Math.sin(a),c=Math.cos(a),lower=s<0?1:0;
   rim.push([c*(.121+lower*.025),Y(1.656+s*.184),.124+lower*.012-.012*Math.abs(c)]);
   inner.push([c*.107,Y(1.653+s*.165),.115+.018*lower]);
   back.push([c*.168,Y(1.66+s*.213),-.044-.016*Math.cos(a*5)]);top.push([c*.086,Y(1.65+s*.125),-.146]);
  }
  for(let j=0;j<20;j++){const k=(j+1)%20;
   facet(o,[rim[j],back[j],back[k],rim[k]],tint('#72888b',.84+.16*noise(j,1,3)),'cloth');
   facet(o,[back[j],top[j],top[k],back[k]],tint('#506366',.84+.12*noise(j,2,3)),'spectral');
   facet(o,[rim[j],rim[k],inner[k],inner[j]],tint(dark,.91+.11*noise(j,3,3)),'cloth');
  }facet(o,top,'#465c60','spectral');
  for(const s of [-1,1]){
   const shoulder=[s*.162,Y(1.32),.015],elbow=[s*.31,Y(1.06+.035*Math.sin(phase*.67+s)),.095],wrist=[s*(.273+.012*Math.sin(phase+s)),Y(.85+.035*Math.cos(phase*.72+s)),.26];
   tube(o,[shoulder,lerp(shoulder,elbow,.32),elbow,lerp(elbow,wrist,.65),wrist],[.081,.100,.072,.066,.038],shroud,'spectral',13,s+444,.13);
   // Torn cuff pieces over the forearm, billowing as the fingers approach.
   for(let j=0;j<5;j++){
    const a=TAU*j/5,x=wrist[0]+Math.cos(a)*.051,z=wrist[2]+Math.sin(a)*.044;
    strip(o,[[x,Y(wrist[1]-hover+.02),z],[x+s*.013,Y(wrist[1]-hover-.052),z+.012],[x+s*.026,Y(wrist[1]-hover-.10-.02*(j%2)),z+.008]],[.025,.022,.001],tint(shroud,.78+.045*j),'spectral',j,.009);
   }
   grasp(o,wrist,[s*.08,-.65,.75],s,pale,'#c5d5ca',phase,.85,true)
  }
  // A layered cowl hanging diagonally across chest, darker folds beneath.
  for(const s of [-1,1])strip(o,[[s*.082,Y(1.51),.115],[s*.169,Y(1.31),.153],[s*.093,Y(1.09),.146],[s*.046,Y(.79),.106],[s*.074+flow,Y(.52),.053]],[.032,.045,.043,.034,.002],tint(shroud,s===1?1.17:.88),'spectral',s+8,.028)
  return o
 }
 function crawler(phase){
  const o=[],skin='#7c776c',dark='#4c4941',bone='#aaa18a',shadow='#3b3933',p=phase*1.6,breath=.009*Math.sin(p*.75),bob=.018*Math.abs(Math.sin(p));
  // Torso built along the spine instead of a humanoid upright stack. Broad
  // shoulder girdle, sunken waist, compact pelvis, arched back.
  loft(o,[[[0,.47+bob,-.46],.069,.075],[[0,.50+bob,-.34],.178,.151],[[0,.53+bob,-.17],.113,.107],[[0,.56+bob,.035],.171,.156+breath],[[0,.575+bob,.205],.222,.182],[[0,.549+bob,.32],.158,.137],[[0,.515+bob,.433],.086,.084]],skin,'skin',16,6,.032);
  // Muscle/osseous definition is sculpted underneath a continuous intact
  // outer surface. Vertebrae, ribs, scapula, and forelimb tendons.
  for(let j=0;j<8;j++){
   const z=-.30+j*.080,y=.64+bob+.09*Math.sin(j*Math.PI/8);
   oval(o,[0,y,z],.029,.025,.036,tint(skin,1.12),'skin',7,4,j)
  }
  for(const s of [-1,1]){
   for(let j=0;j<5;j++){
    const z=-.082+j*.060,w=.138+j*.013;
    tube(o,[[s*.065,.66+bob,z-.021],[s*w,.612+bob,z],[s*(w+.023),.54+bob,z+.028],[s*.126,.461+bob,z+.037]],[.012,.014,.012,.006],tint(skin,1.04),'skin',6,j+9)
   }
   oval(o,[s*.143,.604+bob,.206],.112,.072,.150,tint(skin,.96),'skin',10,5,4);
   ridge(o,[s*.072,.672+bob,.105],[s*.190,.61+bob,.272],.021,tint(bone,.85),'skin',4);
   oval(o,[s*.112,.53+bob,-.32],.115,.122,.16,skin,'skin',10,6,6);
   // Alternating four-beat crawling cycle. Forelegs bend at elbows; rear
   // legs use reversed knee/ankle placement like an emaciated quadruped.
   for(const front of [true,false]){
    const cycle=p+(s===1?Math.PI:0)+(front?0:Math.PI*.83),stride=Math.cos(cycle),swing=Math.max(0,Math.sin(cycle)),plantZ=(front?.43:-.47)+stride*.118;
    const root=[s*(front?.155:.125),front?.575+bob:.51+bob,front?.22:-.29];
    const knee=[s*(front?.43:.38)+s*.026*Math.sin(cycle),front?.28+bob:.34+bob,(front?.34:-.06)+stride*.087];
    const ankle=[s*(front?.47:.44),.061+swing*.072,plantZ];
    tube(o,[root,lerp(root,knee,.21),lerp(root,knee,.65),knee],front?[.070,.084,.053,.044]:[.087,.104,.060,.046],skin,'skin',12,s+(front?18:21),.04);
    oval(o,knee,.048,.057,.047,tint(skin,.91),'skin',9,5,3);
    tube(o,[knee,lerp(knee,ankle,.25),lerp(knee,ankle,.68),ankle],[.045,.057,.037,.028],tint(skin,.9),'skin',10,s+2);
    ridge(o,add(knee,[s*.027,-.012,.019]),add(ankle,[s*.014,.027,.021]),.011,tint(bone,.69),'skin',6);
    // Toe/finger pads face forward; low tendons and long articulated nails.
    grasp(o,ankle,[s*.16,-.13,1],s,skin,bone,p,front?.88:.72,true,true)
   }
  }
  const neckA=[0,.54+bob,.31],neckB=[.025*Math.sin(p*.45),.57+bob+.019*Math.sin(p*.7),.47];
  tube(o,[neckA,lerp(neckA,neckB,.5),neckB],[.085,.088,.063],skin,'skin',12,2);
  for(let s of [-1,1])ridge(o,add(neckA,[s*.063,0,.0]),add(neckB,[s*.048,-.017,.018]),.014,tint(dark,1.23),'skin',s+4);
  // Thrust-forward skull with heavy brow, sunken eyes, narrow closed jaw.
  const head=[neckB[0],neckB[1],.525];
  face(o,head,1.19,tint(skin,1.18),shadow,'crawler',Math.sin(p*.33)*.12);
  return o
 }
 // A suspended rib cage. The two resonant tines turn with the skull,
 // while the spine, hanging wrappings and wrists follow at different rates.
 function drifter(p){
  const o=[],bone='#d2b88b',edge='#887252',tar='#271e21',sinew='#6a3b35',rust='#813f30';
  const sway=.06*Math.sin(p*.78),breath=.018*Math.cos(p*1.2);
  const X=(x,y,z)=>[x+sway*(y-.8),y+breath,z];
  const tail=t=>X(.17*t*Math.sin(p*.97-t*3.8),1.14-t+.04*Math.sin(p-3*t),-.07-.22*t*t+.07*t*Math.cos(p*.8-4*t));
  const spine=Array.from({length:14},(_,i)=>tail(i/13));
  tube(o,spine,spine.map((_,i)=>.058-.0036*i),tar,'skin',10,6);
  spine.forEach(([x,y,z],i)=>{
   const r=.078-i*.0047;
   oval(o,[x,y,z],r,.028,r*.84,i%3?edge:bone,'bone',8,4,i,.1);
   if(i<10)limb(o,[x,y,z],[x,y-.066,z-r*1.8],r*.47,.002,bone,'bone',6,i);
  });
  // Sinews inside an open sternum and tapering bone hoops.
  body(o,[[.88,0,-.05,.045,.05],[1.05,.01,-.044,.114,.081],[1.24,.02,-.08,.162,.106],[1.36,.031,-.05,.086,.08]],tar,'skin',12,4,.1);
  tube(o,[X(0,1.12,-.08),X(0,1.39,-.09),X(0,1.45,.1)],[.115,.088,.063],sinew,'skin',12,4,.16);
  const yaw=.34*Math.sin(.71*p),nod=.1*Math.sin(p*1.35);
  const H=(x,y,z)=>X(x*Math.cos(yaw)+z*Math.sin(yaw),1.46+y+z*nod,.122+z*Math.cos(yaw)-x*Math.sin(yaw)-y*nod);
  oval(o,H(0,0,0),.149,.143,.121,bone,'bone',16,9,7,.054);
  tube(o,[H(0,.02,.046),H(0,-.05,.135),H(0,-.14,.222),H(0,-.25,.24)],[[.109,.096],[.078,.064],[.035,.041],[.004,.003]],bone,'bone',12,3,.07);
  for(const s of [-1,1]){
   const tine=[H(.095*s,.053,0),H(.157*s,.126,-.015),H(.174*s,.204,-.08),H(.165*s,.334,-.103),H(.142*s,.443,-.088)];
   tube(o,tine,[.062,.052,.038,.021,.001],bone,'bone',10,9,.12);
   for(let i=0;i<3;i++)ridge(o,lerp(tine[1],tine[2],i*.33),lerp(tine[1],tine[2],i*.33+.12),.049,edge,'bone',i);
   oval(o,H(s*.078,-.009,.094),.051,.062,.04,tar,'skin',10,6,8);
   oval(o,H(s*.079,-.015,.131),.012,.022,.009,'#ffd792','spectral',8,4,6);
   tube(o,[H(s*.139,-.008,.02),H(s*.118,-.089,.073),H(s*.04,-.177,.157)],[.03,.033,.005],edge,'bone',8,7);
   for(let j=0;j<5;j++){
    const y=1.28-j*.079,r=.237-j*.022+breath*.3;
    tube(o,[X(0,y,-.122),X(s*r*.79,y+.022,-.128),X(s*r,y-.02,-.024),X(s*r*.78,y-.068,.097),X(s*r*.23,y-.114,.134)],[.022,.026,.022,.015,.003],j%2?bone:'#b79b75','bone',8,j,.045);
   }
   const q=p*.88+s*1.65,shoulder=X(.277*s,1.29+.04*Math.sin(q),-.05);
   const elbow=X(.439*s,1.013+.048*Math.cos(q),-.157+.073*Math.sin(q));
   const wrist=X((.38+.046*Math.sin(q))*s,.694+.073*Math.cos(q),.099+.115*Math.cos(q));
   limb(o,X(0,1.304,-.041),shoulder,.112,.082,tar,'skin',12,3,.14);
   limb(o,shoulder,elbow,.078,.037,sinew,'skin',10,4,.18);
   oval(o,shoulder,.115,.082,.14,rust,'cloth',12,5,8,.21);
   ridge(o,X(.053*s,1.34,.04),add(shoulder,[s*.078,.045,.067]),.032,bone,'bone',4);
   for(const sign of [-1,1])limb(o,add(elbow,[s*sign*.024,0,0]),wrist,.024,.012,edge,'bone',8,2);
   oval(o,wrist,.051,.082,.052,tar,'skin',10,5);
   for(let i=-1;i<=1;i++){
    const k=(i+1)*.023;
    tube(o,[add(wrist,[i*.036,-.04,0]),add(wrist,[i*.048,-.146+k,.036]),add(wrist,[i*.039,-.19+k,.097]),add(wrist,[i*.027,-.164+k,.15])],[.019,.014,.009,.001],bone,'bone',7,i+1);
   }
   for(let i=0;i<3;i++){
    const root=add(shoulder,[s*(i-1)*.06,.04,-.075]);
    const trail=Array.from({length:7},(_,k)=>add(root,[s*.02*k+.015*k*Math.sin(p-.68*k+i),-k*(.106+i*.017),-.042*k+.01*k*Math.cos(p*.71-k)]));
    strip(o,trail,[.06,.063,.051,.047,.044,.023,.001],i===1?rust:'#49272b','cloth',i);
   }
  }
  return o;
 }
 // A carved sentinel. The animation clock freezes when gaze is broken.
 function watcher(p){
  const o=[],stone='#9d9a8e',dark='#464644',rim='#d0c7ac',gold='#ad8742';
  const step=Math.sin(p*1.25),shift=.055*step,up=.042*Math.abs(step);
  body(o,[[.07,0,0,.286,.238],[.16,0,0,.28,.224],[.59,-shift,0,.233,.186],[.93,shift,0,.172,.143],[1.18+up,shift,0,.234,.147],[1.38+up,shift,0,.31,.154],[1.49+up,shift,.01,.125,.117]],stone,'cloth',24,6,.15);
  for(let i=0;i<13;i++){
   const a=(i-6)*.236,x=Math.sin(a),z=Math.cos(a);
   strip(o,[[shift+.205*x,1.21+up,.163*z],[shift+.178*x,.91,.146*z],[-shift+.213*x,.62,.211*z],[.285*x,.14+.055*Math.sin(p+i),.254*z]],[.025,.024,.038,.044],i%2?rim:'#767669','cloth',i,.015);
  }
  const head=[shift+.038*Math.sin(p*.83),1.616+up,.068+.032*Math.cos(p*.91)],eye=add(head,[.04*step,.004,.124]);
  oval(o,head,.165,.207,.148,dark,'stone',16,9,9,.08);
  oval(o,eye,.113,.074,.055,rim,'bone',14,7);
  oval(o,add(eye,[0,0,.046]),.049,.057,.026,gold,'spectral',12,6);
  oval(o,add(eye,[0,0,.071]),.018,.045,.009,'#171719','skin',10,5);
  const crown=Array.from({length:33},(_,i)=>add(head,[.266*Math.cos(i*TAU/32),.28*Math.sin(i*TAU/32),-.123]));
  tube(o,crown,crown.map(()=>.018),gold,'bone',7,2);
  for(let i=0;i<17;i++){
   const a=i*Math.PI/16,tip=.307+(i%2)*.048;
   limb(o,add(head,[.24*Math.cos(a),.24*Math.sin(a),-.123]),add(head,[tip*Math.cos(a),tip*Math.sin(a),-.14]),.026,.002,rim,'bone',6);
  }
  for(const s of [-1,1]){
   const shoulder=[shift+s*.246,1.354+up,0],elbow=[shift+s*.342,1.075+up,.08+s*step*.115],palm=[shift+s*(.104+.051*step),1.28+up+s*step*.14,.32];
   oval(o,shoulder,.116,.109,.128,rim,'stone',10,5);
   limb(o,shoulder,elbow,.109,.074,dark,'cloth',12,2,.18);
   limb(o,elbow,palm,.082,.044,stone,'stone',12,3,.09);
   for(let j=0;j<4;j++){
    const a=add(palm,[s*j*.016,0,j*.009]);
    tube(o,[a,add(a,[-s*.027,.085,.011]),add(a,[-s*.055,.145-j*.014,-.025])],[.017,.013,.006],rim,'bone',7,j);
   }
   for(let j=0;j<3;j++)tube(o,[add(shoulder,[0,j*.04,0]),[shift+s*.161,1.226+j*.045+up,.146],[shift,1.099+j*.069+up,.178]],[.022,.015,.013],j===1?gold:rim,'bone',8);
  }
  return o
 }
 // The imitation splits along a vertical seam when the disguise breaks.
 function mimic(p){
  const o=[],hide='#382733',muscle='#93383b',tendon='#d09178',ivory='#e0cdad',voidColor='#150f18';
  const lurch=.078*Math.sin(p*.92),heave=.044*Math.sin(p*1.84),gap=.095+.069*(.5+.5*Math.sin(p*1.4));
  const B=(x,y,z)=>[x+lurch*(y-.69),y+heave,z+.069*Math.cos(p*.92)];
  body(o,[[.67,0,-.09,.123,.118],[.89,0,-.103,.147,.127],[1.12+heave,lurch*.42,-.11,.239,.181],[1.31+heave,lurch*.58,-.051,.21,.131],[1.51+heave,lurch,.013,.1,.087]],hide,'skin',16,4,.09);
  oval(o,B(0,1.343,.081),gap+.035,.37,.098,voidColor,'skin',14,9);
  for(const s of [-1,1]){
   const q=p*.92+(s>0?Math.PI:0),stride=.244*Math.sin(q),lift=.148*Math.max(0,Math.cos(q));
   const hip=B(s*.102,.783,-.047),knee=[s*.208,.461+lift,.112+stride*.64],heel=[s*.188,.151+lift,-.145+stride],toe=[s*.211,.036+lift,.036+stride];
   limb(o,hip,knee,.099,.071,hide,'skin',12,3,.123);limb(o,knee,heel,.062,.032,muscle,'skin',10,4,.11);limb(o,heel,toe,.043,.029,hide,'skin',10);
   for(let j=-1;j<=1;j++)ridge(o,toe,add(toe,[j*.049,-.014,.093]),.021,tendon,'bone');
   const lip=Array.from({length:13},(_,i)=>B(s*(.012+gap*Math.sin(Math.PI*i/12)),1.006+i*.057,.164+.041*Math.sin(i*.26)));
   tube(o,lip,lip.map((_,i)=>.016+.022*Math.sin(i*.255)),muscle,'skin',10,6,.14);
   for(let j=1;j<12;j++){
    const a=lip[j],r=Math.sin(j*Math.PI/12);
    tube(o,[a,add(a,[-s*.028,.007,.041]),add(a,[-s*r*(j%2?.117:.079),-.016,.018])],[.016,.012,.001],ivory,'bone',7,j);
    ridge(o,a,B(s*(gap+.058)*r,1.02+j*.058,.065),.026,tendon,'skin',j);
   }
   oval(o,B(s*(gap+.037),1.544,.094),.068,.137,.093,hide,'skin',12,6);
   for(let j=0;j<3;j++)oval(o,B(s*(gap+.045),1.506+j*.048,.182),.021,.016,.012,ivory,'spectral',8,4,j);
   for(let j=0;j<2;j++){
    const h=j*.185,a=B(s*(.235-h*.4),1.32-h,-.021),e=B(s*(.47-h*.46),.992-h,-.103-stride),w=B(s*(.345+j*.07),.65-h,.224-stride*.86);
    limb(o,a,e,.081-j*.023,.038,hide,'skin',10,j,.09);
    limb(o,e,w,.049,.025,muscle,'skin',10,j,.14);
    ridge(o,add(e,[0,.014,.032]),w,.015,tendon);
    for(let k=-1;k<=1;k++)tube(o,[w,add(w,[k*.044,-.092,.044]),add(w,[k*.062,-.138,.138]),add(w,[k*.05,-.116,.201])],[.022,.016,.009,.001],ivory,'bone',6,k);
   }
  }
  return o
 }
 // A layered, many-legged scavenger. Each pair plants on a different beat.
 function rattle(p){
  const o=[],shell='#75634d',dark='#332c29',ivory='#c9b78f';
  const spine=i=>[.057*Math.sin(p*1.4-i*.63),.32+.085*Math.cos(i*.51)+.021*Math.sin(p*3-i),.361-i*.117];
  for(let i=0;i<7;i++){
   const c=spine(i),r=.174-i*.009;
   oval(o,c,r,r*.84,.139,dark,'skin',10,5,i);
   oval(o,add(c,[0,r*.57,-.029]),r*1.1,r*.64,.113,i%2?shell:'#978365','bone',12,5,i,.094);
   for(const s of [-1,1]){
    const q=p*2.3+i*1.32+s*1.57,knee=add(c,[s*(r+.137),.048+.071*Math.cos(q),.063*Math.sin(q)]);
    const toe=[s*(.405+.054*Math.cos(q)),.016+.106*Math.max(0,Math.sin(q)),c[2]+.132*Math.cos(q)];
    limb(o,c,knee,.048,.029,ivory,'bone',7,i);
    tube(o,[knee,lerp(knee,toe,.68),toe],[.04,.021,.002],shell,'skin',8,i,.16);
   }
  }
  const head=spine(0);
  for(const s of [-1,1]){
   oval(o,add(head,[s*.079,.039,.12]),.043,.034,.031,'#e8a948','spectral',10,5);
   tube(o,[add(head,[s*.111,0,.051]),add(head,[s*.166,-.077,.183]),add(head,[s*(.058+.035*Math.sin(p*4)),-.101,.279])],[.047,.029,.002],ivory,'bone',10,3);
  }
  const root=spine(6);
  for(let j=0;j<7;j++){
   const r=.073-j*.004;
   oval(o,add(root,[.016*j*Math.sin(p*5-j*.22),.092*j,-.085*Math.sin(j*.5)]),r,.077,r,j%2?ivory:shell,'bone',10,5,j,.12);
  }
  return o
 }
 // The wings cup air on each downstroke. Veins and trailing sparks follow
 // the same bent surface so the markings stay attached through the stroke.
 function ember(p){
  const o=[],ash='#332832',fire='#ff9a47',red='#a03421';
  const lift=.055*Math.sin(p*1.81);
  const C=(x,y,z)=>[x,y+lift,z];
  body(o,[[.21+lift,0,-.122,.01,.01],[.6+lift,0,-.081,.073,.061],[.89+lift,0,0,.095,.091],[1.105+lift,0,0,.144,.129],[1.207+lift,0,0,.093,.086]],ash,'skin',14,5,.14);
  oval(o,C(0,1.282,.029),.116,.136,.109,ash,'skin',14,8,3,.08);
  for(let j=0;j<7;j++)oval(o,C(0,.53+j*.083,-.012+j*.014),.046+j*.004,.021,.033,fire,'spectral',10,4,j);
  for(const s of [-1,1]){
   oval(o,C(s*.064,1.292,.112),.043,.057,.024,fire,'spectral',12,6);
   tube(o,[C(s*.037,1.37,.041),C(s*.096,1.491,.008),C(s*.219,1.587+.041*Math.cos(p),-.024)],[.02,.012,.002],red,'bone',8);
   for(let l=0;l<2;l++){
    const W=(u,v)=>{
     const a=.91*Math.sin(p*1.81-u*.78+l*.72),r=u*(l?.401:.516)*(1-.25*v*v);
     return C(s*(.063+r*Math.cos(a)),1.042+u*(l?-.443:.434)+v*(.055+.249*u)+.041*Math.cos(u*5+v),-.064+r*Math.sin(a))
    };
    for(let j=0;j<12;j++)for(let k=0;k<8;k++){
     const u=j/12,v=k/4-1,A=W(u,v),B=W(u+1/12,v),D=W(u,v+.25),E=W(u+1/12,v+.25);
     const hot=(j-7)**2+(k-4)**2;
     facet(o,[A,B,E,D],hot<3?fire:hot<7?ash:tint(red,.61+.42*noise(j,k,l)),'cloth');
    }
    for(const v of [-1,-.52,0,.5,1])tube(o,Array.from({length:7},(_,i)=>W(i/6,v)),[.014,.013,.012,.009,.007,.005,.002],v===0?fire:ash,'bone',5,2);
   }
   for(let j=0;j<3;j++){
    const trail=Array.from({length:7},(_,i)=>C(s*(.081+j*.05+i*.027*Math.sin(p-j-i*.44)),.91-i*(.108+j*.017),-.103-.044*i));
    strip(o,trail,[.049,.055,.05,.043,.03,.018,.001],j===1?fire:red,'spectral',j);
   }
  }
  return o
 }
 const models=[hollow,whisper,crawler,drifter,watcher,mimic,rattle,ember];
 function creature(i,phase=0){
  const p=Number.isFinite(phase)?phase:0;return (models[i]||hollow)(p)
 }
 return {creature};
})();
