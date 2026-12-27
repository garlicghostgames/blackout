'use strict';

const MansionRenderer = (() => {
  let {N, HEIGHT, open, maps, decor, stairs, hasWindow, lighting} = Mansion;
  const material = {plaster:0, oak:1, stone:2, paper:3, fabric:4, metal:5,
    glass:6, flame:7, runner:8, painting:9, organic:10, tile:11, parquet:12, paperBook:13, halo:14,
    solidWood:15, pickupShine:16, skin:17, hair:18, leather:19, denim:20, spectral:21, cloth:22, bone:23,skinPhoto:24,clothPhoto:25,hairPhoto:26,tankFabric:27,porcelain:28,mirror:29,chrome:30,gem:31,safeSteel:32,caseGlass:33,antiqueIron:34,antiqueBrass:35,oldCardboard:36,agedLeather:37};
  const wood = [91,50,30], darkWood = [59,32,23], trim = [115,69,39], brass = [160,118,64];
  const tint = (color, s) => color.map(channel => channel*s);
  const mix = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
  const fract = x => x-Math.floor(x);
  const noise = (x,y) => fract(Math.sin(x*127.1+y*311.7)*43758.5453);

  class Mesh {
    vertices=[];

    vertex(p,n,c,uv,m) {
      this.vertices.push(...p,...n,c[0]/255,c[1]/255,c[2]/255,...uv,material[m]);
    }

    quad(a,b,c,d,color,m,u=1,v=1) {
      const n=normal(a,b,c);
      this.vertex(a,n,color,[0,0],m);this.vertex(b,n,color,[u,0],m);
      this.vertex(c,n,color,[u,v],m);this.vertex(a,n,color,[0,0],m);
      this.vertex(c,n,color,[u,v],m);this.vertex(d,n,color,[0,v],m);
    }

    box(x,y,z,w,d,h,color,m='solidWood') {
      const x1=x-w/2,x2=x+w/2,y1=y-d/2,y2=y+d/2,z2=z+h;
      const a=[x1,y1,z],b=[x2,y1,z],c=[x2,y2,z],e=[x1,y2,z];
      const A=[x1,y1,z2],B=[x2,y1,z2],C=[x2,y2,z2],E=[x1,y2,z2];
      this.quad(a,b,B,A,color,m,w,h);this.quad(b,c,C,B,color,m,d,h);
      this.quad(c,e,E,C,color,m,w,h);this.quad(e,a,A,E,color,m,d,h);
      this.quad(A,B,C,E,color,m,w,d);this.quad(e,c,b,a,color,m,w,d);
    }

    lathe(x,y,profile,color,m,segments=12,yRatio=1) {
      const point=(a,z,r)=>[x+Math.cos(a)*r,y+Math.sin(a)*r*yRatio,z];
      for(let i=1;i<profile.length;i++){
        const [z0,r0]=profile[i-1],[z1,r1]=profile[i];
        const rise=z1-z0,slope=r0-r1,length=Math.hypot(rise,slope)||1;
        for(let j=0;j<segments;j++){
          const a=j/segments*Math.PI*2,b=(j+1)/segments*Math.PI*2;
          for(const [angle,z,r] of [[a,z0,r0],[b,z0,r0],[b,z1,r1],[a,z0,r0],[b,z1,r1],[a,z1,r1]]){
            let dr=rise,dz=slope;
            if(m==='porcelain'||m==='chrome'){
              // Average the adjoining profile directions so curves are genuinely smooth, not bands.
              const k=z===z0&&r===r0?i-1:i;
              const a=profile[Math.max(0,k-1)],b=profile[Math.min(profile.length-1,k+1)];
              dr=b[0]-a[0];dz=a[1]-b[1];
            }
            const norm=[Math.cos(angle)*dr,Math.sin(angle)*dr/yRatio,dz],mag=Math.hypot(...norm)||1;
            this.vertex(point(angle,z,r),norm.map(v=>v/mag),color,[angle*.12,z],m);
          }
        }
      }
    }
  }

  function normal(a,b,c) {
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
    const n=[y*w-z*v,z*u-x*w,x*v-y*u],length=Math.hypot(...n)||1;
    return n.map(k=>k/length);
  }

  function wall(mesh,x,y,dx,dy,f,theme) {
    const hx=x+dx,hy=y+dy,cx=x+.5+dx*.5,cy=y+.5+dy*.5;
    const p=(u,z,inset)=>[cx-(u-.5)*dy-dx*inset,cy+(u-.5)*dx-dy*inset,z];
    const panel=(a,b,z,h,c,m,inset=0)=>mesh.quad(p(b,z,inset),p(a,z,inset),p(a,z+h,inset),p(b,z+h,inset),c,m,b-a,h);
    const rail=(a,b,z,h,inset,c,m='solidWood')=>mesh.box(...p((a+b)/2,z,inset),dx?.025:b-a,dy?.025:b-a,h,c,m);
    const isWindow=hasWindow(x,y,hx,hy,f);
    if(theme.pattern==='tile'){mesh.quad(p(1,0,0),p(0,0,0),p(0,HEIGHT,0),p(1,HEIGHT,0),[157,168,163],'tile',3.1,HEIGHT*3.1);rail(0,1,.02,.09,.028,[72,89,86],'tile');}else{panel(0,1,0,HEIGHT,mix(theme.wall,[161,145,121],.3),'paper');
    panel(0,1,.12,.94,theme.panel,'solidWood',.014);
    panel(.10,.90,.22,.69,tint(theme.panel,.87),'solidWood',.021);
    rail(.06,.94,.18,.045,.032,trim);rail(.06,.94,.91,.045,.032,trim);
    for(const u of [.06,.90])rail(u,u+.035,.22,.69,.032,trim);
    rail(0,1,.01,.145,.048,darkWood);rail(0,1,.135,.039,.053,trim);
    rail(0,1,1.02,.072,.035,darkWood);rail(0,1,1.088,.046,.053,trim);
    rail(0,1,3.47,.17,.041,tint(theme.panel,1.28));rail(0,1,3.54,.058,.066,trim);
    rail(0,1,3.41,.049,.033,[135,118,99],'plaster');}
    if(isWindow){
      const curve=(u,lo,hi,h)=>h+.43*Math.sqrt(Math.max(0,1-((u-(lo+hi)/2)/((hi-lo)/2))**2));
      // The arch, jambs and sill remain static; the complete glass/mullion layer is
      // built once by windowSash on top. No opaque rectangle can cut the mullions.
      for(let i=0;i<24;i++){
        const a=.065+i*.87/24,b=a+.87/24;
        mesh.quad(p(b,1.13,.054),p(a,1.13,.054),p(a,curve(a,.065,.935,2.68),.054),p(b,curve(b,.065,.935,2.68),.054),trim,'solidWood');
      }
      for(let i=0;i<24;i++){
        const a=.112+i*.776/24,b=a+.776/24;
        mesh.quad(p(b,1.19,.075),p(a,1.19,.075),p(a,curve(a,.112,.888,2.65),.075),p(b,curve(b,.112,.888,2.65),.075),[15,25,38],'solidWood');
      }
      rail(.039,.961,1.14,.083,.104,wood);rail(.027,.973,1.205,.026,.129,trim);
      // Heavy timber casing sits in front of the glazing, overlapping every mullion endpoint.
      const archRing=(outerX,outerZ,innerX,innerZ,inset,c)=>{
        const q=(a,r,h)=>p(.5+Math.cos(a)*r,2.65+Math.sin(a)*h,inset);
        for(let k=0;k<48;k++){const a=k*Math.PI/48,b=(k+1)*Math.PI/48;mesh.quad(q(a,outerX,outerZ),q(b,outerX,outerZ),q(b,innerX,innerZ),q(a,innerX,innerZ),c,'solidWood',.065,.115)}
      };
      archRing(.47,.48,.335,.345,.174,darkWood);
      archRing(.456,.466,.363,.373,.184,trim);
      archRing(.361,.371,.337,.347,.192,[139,95,67]);
      for(const side of [-1,1]){
        const a=side<0?.03:.835,b=side<0?.165:.97;
        rail(a,b,1.21,1.45,.169,darkWood);
        rail(a+.018,b-.018,1.21,1.45,.181,trim);
        const margin=side<0?b-.024:a;rail(margin,margin+.024,1.21,1.45,.194,[139,95,67]);
      }
      rail(.018,.982,1.125,.136,.169,darkWood);
      rail(.038,.962,1.236,.039,.186,trim);
      rail(.004,.996,1.198,.045,.205,[139,95,67]);
    }else if(theme.pattern!=='tile'&&noise(hx+7*f,hy+17)>.64){
      rail(.18,.82,1.51,.95,.049,darkWood);
      panel(.198,.802,1.532,.907,brass,'metal',.066);
      panel(.219,.781,1.56,.851,[54+noise(hx,hy)*39,62,57],'painting',.072);
    }
  }

  function rotateMesh(dest,source,x,y,a){
    const c=Math.cos(a),s=Math.sin(a);
    for(let i=0;i<source.vertices.length;i+=12){
      const v=source.vertices,dx=v[i]-x,dy=v[i+1]-y,nx=v[i+3],ny=v[i+4];
      dest.vertices.push(x+dx*c-dy*s,y+dx*s+dy*c,v[i+2],nx*c-ny*s,nx*s+ny*c,...v.slice(i+5,i+12));
    }
  }
  // Low-profile, non-collectible household contents. All dimensions are in meters.
  function junkModel(m,kind,x,y,z,scale=1,seed=0,drawPaper=true,paperScale=scale,originX=x,originY=y){
    if(!kind)return;
    const q=new Mesh(),B=(a,b,c,w,d,h,col,mat='solidWood',rot=0)=>{
      if(rot){const tmp=new Mesh();tmp.box(a,b,c,w,d,h,col,mat);rotateMesh(q,tmp,a,b,rot)}
      else q.box(a,b,c,w,d,h,col,mat);
    },L=(a,b,p,c,mat='metal',n=18,ratio=1)=>q.lathe(a,b,p,c,mat,n,ratio);
    const ivory=[195,176,135],tobacco=[100,64,40],ink=[73,63,53],rust=[128,75,48],silver=[135,132,116];
    const page=(a,b,h,w,d,col,ang=0)=>{B(a,b,h,w,d,.004,col,'paper',ang);for(let i=0;i<5;i++)B(a-.008,b-d*.28+i*d*.135,h+.0045,w*(.51+(i%3)*.10),.002,.001,ink,'paper',ang)};
    const lettering=(str,a,b,h,sz,color)=>{
      const font={A:['010','101','111','101','101'],D:['110','101','101','101','110'],U:['101','101','101','101','111'],L:['100','100','100','100','111'],T:['111','010','010','010','010'],F:['111','100','110','100','100'],O:['111','101','101','101','111'],E:['111','100','110','100','111'],I:['111','010','010','010','111'],S:['111','100','111','001','111'],H:['101','101','111','101','101'],M:['101','111','111','101','101'],C:['111','100','100','100','111'],B:['110','101','110','101','110'],R:['110','101','110','101','101'],P:['110','101','110','100','100'],X:['101','101','010','101','101'],G:['111','100','101','101','111']};
      for(let i=0;i<str.length;i++){const glyph=font[str[i]];if(!glyph)continue;for(let j=0;j<5;j++)for(let k=0;k<3;k++)if(glyph[j][k]==='1')B(a+(str.length*4-1-i*4-k)*sz,b-j*sz,h,sz*.91,sz*.91,.0008,color,'paper')}
    };
    const ring=(a,b,h,r,col)=>L(a,b,[[h,r],[h+.004,r],[h+.008,r-.002],[h+.008,r-.006],[h,r-.006]],col,'metal',22);
    const lay=(src,a,b,c,ang=0)=>{const co=Math.cos(ang),si=Math.sin(ang);for(let i=0;i<src.vertices.length;i+=12){const v=src.vertices,p=[v[i],v[i+2],-v[i+1]],n=[v[i+3],v[i+5],-v[i+4]];q.vertices.push(a+p[0]*co-p[1]*si,b+p[0]*si+p[1]*co,c+p[2],n[0]*co-n[1]*si,n[0]*si+n[1]*co,n[2],...v.slice(i+6,i+12))}};
    switch(kind){
      case 'letters':
        for(let n=0;n<5;n++)B((n%2)*.009-.005,n*.005-.01,n*.006,.195,.135,.006,[174+n*5,154+n*5,115+n*5],'paper',(n-2)*.036);
        B(0,.005,.031,.005,.143,.003,[119,84,53],'fabric');B(0,.005,.031,.20,.005,.003,[119,84,53],'fabric');L(0,.005,[[.033,.009],[.039,.006],[.042,0]],[127,91,61],'fabric');
        for(let i=0;i<3;i++)B(-.035,.035-i*.012,.0315,.082,.002,.001,ink,'paper');break;
      case 'cloth':
        for(let n=0;n<4;n++)B(-.007+n*.004,-.004+n*.005,n*.011,.195-n*.012,.155-n*.011,.014,[124+n*12,117+n*10,100+n*9],'fabric',n*.025);
        for(let s of [-1,1]){B(s*.067,.01,.048,.003,.12,.001,[106,53,44],'fabric');B(0,s*.052+.01,.048,.138,.003,.001,[106,53,44],'fabric')}break;
      case 'comb':
        B(0,.052,0,.228,.036,.011,tobacco,'solidWood',-.09);
        for(let n=0;n<23;n++)B(-.106+n*.009,.01,0,.005,.061-(n%4)*.003,.008,[102+n%4*5,65,39],'solidWood',-.09);B(0,.06,.011,.204,.005,.001,[151,101,59],'solidWood');break;
      case 'spool':
        L(0,0,[[0,.043],[.011,.043],[.012,.029],[.066,.029],[.067,.044],[.079,.044],[.080,0]],[145,104,68],'solidWood',24);
        for(let k=0;k<8;k++)L(0,0,[[.014+k*.006,.033],[.020+k*.006,.033]],[119+k%2*9,72+k%2*6,57],'fabric',24);
        L(0,0,[[.081,.015],[.081,0]],[58,40,29],'solidWood',18);break;
      case 'matchbox':
        B(0,0,0,.126,.078,.025,[154,124,83],'paperBook');B(.048,0,.005,.10,.066,.017,ivory,'paperBook');B(.049,0,.022,.09,.056,.001,[52,40,29],'paper');
        B(-.017,0,.026,.094,.078,.004,[133,55,37],'paper');B(-.017,0,.030,.080,.055,.001,[177,153,98],'paper');lettering('MATCH',-.049,.013,.0315,.0035,[72,52,34]);B(-.017,-.039,.006,.094,.002,.013,[75,49,31],'paper');break;
      case 'scissors':
        ring(-.065,-.034,.008,.034,rust);ring(-.062,.039,.008,.031,rust);B(-.028,-.012,.006,.084,.014,.008,silver,'metal',.35);B(-.024,.013,.006,.086,.014,.008,silver,'metal',-.32);
        q.quad([.003,-.006,.014],[.123,-.037,.014],[.102,-.013,.016],[.007,.014,.016],silver,'metal');q.quad([.005,.007,.015],[.126,.035,.015],[.108,.014,.018],[.006,-.015,.018],[123,113,94],'metal');
        L(0,0,[[.014,.008],[.02,.008],[.022,0]],rust,'metal');break;
      case 'wallet':
        B(0,0,0,.146,.102,.023,[61,38,28],'leather');B(.001,0,.024,.145,.102,.006,[78,48,31],'leather');B(0,-.047,.030,.133,.004,.002,[128,85,47],'leather');
        for(let n=0;n<12;n++)B(-.063+n*.011,.046,.030,.003,.002,.001,[166,117,67],'fabric');B(0,0,.031,.009,.102,.002,tobacco,'leather');break;
      case 'medicine':
        L(0,0,[[0,.028],[.008,.034],[.079,.034],[.088,.024],[.091,.016],[.112,.016]],[108,71,27],'glass',24);L(0,0,[[.107,.02],[.122,.02],[.124,0]],[161,148,118],'metal',24);
        L(0,0,[[.025,.0345],[.064,.0345]],[194,183,145],'paper',24);B(0,-.035,.036,.036,.001,.008,[82,67,43],'paper');break;
      case 'mirror':
        L(0,0,[[0,.06],[.008,.072],[.014,.073],[.018,.070],[.018,0]],[98,78,55],'metal',32);
        L(0,0,[[.019,.061],[.020,.061],[.020,0]],[156,169,162],'chrome',32);
        for(const [a,b,w,d,ang] of [[-.013,.012,.082,.001,1.05],[.012,-.008,.067,.001,-.35],[.017,.02,.045,.001,-1.09]])B(a,b,.021,w,d,.001,[40,50,50],'metal',ang);
        B(0,-.078,0,.028,.039,.013,[94,72,47],'metal');break;
      case 'buttons':
        L(0,0,[[0,.064],[.008,.069],[.043,.069],[.044,.064],[.044,.059],[.013,.059],[.012,0]],[99,116,106],'metal',28);
        for(let i=0;i<8;i++){const a=Math.sin(i*2.4)*.042,b=Math.cos(i*2.4)*.041,c=.015+(i%3)*.006;L(a,b,[[c,.012],[c+.006,.012],[c+.007,0]],[[154,121,84],[68,69,61],[185,163,115]][i%3],'solidWood',12);for(let e of [-1,1])L(a+e*.004,b,[[c+.007,.0017],[c+.008,0]],ink,'solidWood',8)}
        L(.071,.055,[[0,.066],[.012,.066],[.016,.06],[.016,0]],[101,121,110],'metal',28);break;
      case 'paper':
        for(let n=0;n<6;n++)page(-.025+n*.003,-.015+n*.005,n*.004,.17,.137,[171+n*5,153+n*5,125+n*4],(n-3)*.06);
        for(const [a,b,ang] of [[.086,.04,.15],[.088,-.03,.55],[-.018,-.075,1.4]]){B(a,b,.027,.009,.138,.009,[178,127,38],'solidWood',ang);B(a-.065*Math.sin(ang),b+.065*Math.cos(ang),.027,.009,.016,.009,[138,76,61],'fabric',ang);B(a+.067*Math.sin(ang),b-.067*Math.cos(ang),.028,.005,.012,.005,[53,48,43],'solidWood',ang)}break;
      case 'lube': {
        const b=new Mesh();b.lathe(0,0,[[0,.026],[.014,.033],[.106,.033],[.12,.025],[.134,.014]],[93,127,145],'glass',24);
        b.lathe(0,0,[[.045,.034],[.095,.034]],[175,184,166],'paper',24);
        b.lathe(0,0,[[.129,.015],[.139,.015],[.14,.009],[.131,.009]],[52,72,88],'solidWood',24);lay(b,-.04,-.077,.035,.18);
        for(let i=0;i<3;i++)L(-.06+i*.024,.071+i*.006,[[0,.023+i*.008],[.0015,.026+i*.008],[.003,0]],[166,161,142],'porcelain',24,.65);
        L(.062,.045,[[0,.02],[.016,.02],[.017,.013],[.005,.013]],[52,72,88],'solidWood',24);
        lettering('LUBE',-.075,.005,.070,.0025,[31,65,90]);break;
      }
      case 'magazines':
        for(let n=0;n<2;n++){B(-.017+n*.024,-.005+n*.009,n*.010,.163,.22,.009,[174,154,123],'paperBook',n*.12);B(-.017+n*.024,-.005+n*.009,n*.010+.009,.163,.22,.003,n?[132,43,52]:[87,66,72],'paper',n*.12)}
        B(.007,.020,.023,.128,.12,.001,[98,56,64],'paper');B(.007,.009,.025,.089,.073,.001,[63,47,58],'paper');
        // Worn closed covers only: an abstract portrait and type, without explicit imagery.
        L(.007,.035,[[.025,.024],[.028,.026],[.030,0]],[169,122,102],'paper',20);
        B(.007,-.016,.027,.073,.048,.001,[57,43,54],'paper');lettering('ADULT',-.048,.096,.025,.0045,[245,213,157]);
        for(let i=0;i<3;i++)B(.009,-.071+i*.008,.025,.078,.002,.001,[225,174,136],'paper');break;
      case 'flyers':
        for(let n=0;n<4;n++){const a=-.027+n*.018,b=-.014+n*.012;B(a,b,n*.005,.155,.188,.004,[173+n*11,156+n*13,125+n*13],'paper',(n-1)*.09)}
        B(.027,.020,.020,.134,.164,.001,[175,64,33],'paper');lettering('FOOD',-.025,.085,.022,.006,[252,220,150]);
        for(let i=0;i<3;i++){L(.025,-.008,[[.022+i*.002,.035],[.024+i*.002,.039],[.025+i*.002,0]],[[216,163,84],[86,111,54],[182,73,32]][i],'paper',24,0.75)}
        for(let i=0;i<3;i++)B(.022,-.037-i*.009,.023,.103,.003,.001,[250,223,166],'paper');break;
    }
    // Loose paper makes the junk read as ordinary drawer contents instead of staged loot.
    // Stable per-container variation: the papers do not jump around as the camera moves.
    const r1=noise(seed,5),r2=noise(seed,11),r3=noise(seed,17);
    const paperCount=2+Math.floor(r1*3),paperBase=z;
    if(drawPaper)for(let j=0;j<paperCount;j++){
      const bg=new Mesh(),px=originX+((j%2?1:-1)*(.041+noise(seed,j+23)*.027))*paperScale,
        py=originY+((j%3-1)*.025+noise(seed,j+11)*.035)*paperScale,
        zz=paperBase+j*.0018*paperScale,ww=(.144+noise(seed,j+3)*.042)*paperScale,dd=(.116+noise(seed,j+9)*.039)*paperScale,
        cc=[132+j*6,116+j*5,90+j*4];
      bg.box(px,py,zz,ww,dd,.0018*paperScale,cc,'paper');
      for(let k=0;k<3+(j%2);k++)bg.box(px-.01*paperScale,py+(k-1.5)*.019*paperScale,zz+.0019*paperScale,ww*(.40+.13*noise(seed,j+k+51)),.0017*paperScale,.0007*paperScale,[99,86,65],'paper');
      rotateMesh(m,bg,px,py,(noise(seed,j+43)-.5)*.72);
    }
    // Bottles and bobbins lie on their sides rather than standing like a pickup.
    const side=kind==='spool'||kind==='medicine',flatten=side?.78:['letters','cloth','magazines','flyers','paper'].includes(kind)?.46:.63,
      shrink=.83*scale,turnAngle=(r2-.5)*.38+ (side?.70:0),co=Math.cos(turnAngle),si=Math.sin(turnAngle);
    const ox=(r2-.5)*.058*scale,oy=(r3-.5)*.04*scale;
    let low=Infinity,cy=0;
    if(side){let a=Infinity,b=-Infinity;for(let i=0;i<q.vertices.length;i+=12){a=Math.min(a,q.vertices[i+2]);b=Math.max(b,q.vertices[i+2]);low=Math.min(low,-q.vertices[i+1])}cy=(a+b)/2;}
    else for(let i=2;i<q.vertices.length;i+=12)low=Math.min(low,q.vertices[i]);
    for(let i=0;i<q.vertices.length;i+=12){
      const v=q.vertices,px=v[i],py=side?v[i+2]-cy:v[i+1],pz=(side?-v[i+1]:v[i+2])-low,
        nx=v[i+3],ny=side?v[i+5]:v[i+4],nz=(side?-v[i+4]:v[i+5])/flatten,
        len=Math.hypot(nx,ny,nz)||1,grey=(v[i+6]+v[i+7]+v[i+8])/3,
        shade=(c)=>(c*.78+grey*.22)*.90,
        mat=[material.glass,material.chrome,material.porcelain].includes(v[i+11])?material.leather:v[i+11];
      m.vertices.push(x+ox+(px*co-py*si)*shrink,y+oy+(px*si+py*co)*shrink,z+paperCount*.0018*paperScale+pz*shrink*flatten,
        (nx*co-ny*si)/len,(nx*si+ny*co)/len,nz/len,shade(v[i+6]),shade(v[i+7]),shade(v[i+8]),v[i+9],v[i+10],mat);
    }
  }
  function junkCluster(m,value,x,y,z,scale,seed){
    const kinds=(Array.isArray(value)?value:[value]).filter(Boolean).slice(0,3);if(!kinds.length)return;
    const placements=kinds.length===1?[[0,0]]:kinds.length===2?[[-.076,-.027],[.075,.032]]:[[-.075,.069],[.075,.069],[0,-.025]];
    const factor=kinds.length===1?1:kinds.length===2?.69:.58;
    for(let i=0;i<kinds.length;i++){const p=placements[i];junkModel(m,kinds[i],x+p[0]*scale,y+p[1]*scale,z,scale*factor,seed,i===0,scale,x,y)}
  }
  // The same physical glyph is stamped into the chest lock and its matching key.
  function sealMedallion(m,id,cx,cy,cz,r,front=true){
    const brass=[193,145,68],bright=[235,206,123],black=[35,34,30];
    const p=(u,v,depth=0)=>front?[cx+u*r,cy-depth,cz+v*r]:[cx+u*r,cy+v*r,cz+depth];
    function rim(lo,hi,dep,col,mat){for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24,q=(angle,r)=>p(Math.cos(angle)*r,Math.sin(angle)*r,dep);m.quad(q(a,hi),q(b,hi),q(b,lo),q(a,lo),col,mat)}}
    rim(0,1,.002,brass,'antiqueBrass');rim(0,.83,.007,black,'fabric');rim(.84,.93,.009,bright,'antiqueBrass');
    const circle=(x,y,r=1,n=26)=>Array.from({length:n+1},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)]);
    const spiral=Array.from({length:43},(_,i)=>{const a=i*Math.PI*4/42,r=.59*(1-i/48);return [Math.cos(a)*r,Math.sin(a)*r]});
    const paths={
      hollow:[[[-.38,-.58],[.38,-.58],[.28,-.38],[.27,.28],[.39,.42],[-.39,.42],[-.27,.28],[-.28,-.38],[-.38,-.58]],[[-.24,.42],[-.17,.64],[.17,.64],[.24,.42]],[[0,-.32],[-.12,-.14],[0,.13],[.12,-.14],[0,-.32]]],
      whisper:[[[-.53,-.31],[-.36,-.12],[-.34,.21],[-.19,.43],[0,.51],[.19,.43],[.34,.21],[.36,-.12],[.53,-.31],[-.53,-.31]],circle(0,-.49,.105),[[0,.51],[0,.65]]],
      watcher:[circle(0,.18,.43),[[0,-.25],[0,-.62]],[[ -.15,-.62],[.15,-.62]],[[ -.23,.33],[-.06,.50]]],
      mimic:[[[-.60,-.35],[.60,-.35],[.60,.36],[-.60,.36],[-.60,-.35]],circle(.05,0,.28),[[-.40,.36],[-.30,.52],[.02,.52],[.12,.36]]],
      crawler:[spiral,[[.49,-.30],[.65,-.52],[.30,-.60]]],
      drifter:[[[-.33,.59],[-.33,.13],[-.24,-.08],[0,-.20],[.24,-.08],[.33,.13],[.33,.59]],[[0,-.20],[0,-.64]]],
      rattle:[[[-.48,-.48],[.48,-.48],[.48,.48],[-.48,.48],[-.48,-.48]],[[-.37,-.22],[0,.41],[.37,-.22],[-.37,-.22]],[[0,-.22],[0,-.45]]],
      ember:[circle(0,0,.40),...Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return [[Math.cos(a)*.49,Math.sin(a)*.49],[Math.cos(a)*.65,Math.sin(a)*.65]]})]
    }[id]||[];
    for(const path of paths)for(let i=1;i<path.length;i++){const A=path[i-1],B=path[i],dx=B[0]-A[0],dy=B[1]-A[1],L=Math.hypot(dx,dy)||1,w=.048;
      const q=(P,k)=>p(P[0]-dy/L*w*k,P[1]+dx/L*w*k,.011);m.quad(q(A,-1),q(B,-1),q(B,1),q(A,1),bright,'antiqueBrass');}
  }
  function smallModel(m,o){
    const {x,y,z,model}=o,china=[226,217,195],steel=[169,177,181],iron=[50,52,55],jade=[42,99,94],wine=[103,44,36];
    const b=(u,v,h,w,d,t,c,mat)=>m.box(x+u,y+v,z+h,w,d,t,c,mat);
    const lathe=(p,c,mat='metal',n=12)=>m.lathe(x,y,p.map(([h,r])=>[h+z,r]),c,mat,n);
    switch(model){
      case 'plate':
        lathe([[0,.084],[.009,.1],[.024,.145],[.029,.145],[.015,.085],[.015,0]],china,'porcelain',20);
        lathe([[.027,.133],[.028,.137]],brass,'metal',20);break;
      case 'fork':
        b(0,0,0,.014,.144,.008,steel,'chrome');b(0,-.078,0,.033,.022,.008,steel,'chrome');
        for(const i of [-1,0,1])b(i*.013,-.11,0,.006,.047,.007,steel,'chrome');break;
      case 'knife':
        b(0,-.038,0,.031,.16,.009,steel,'chrome');b(0,.081,0,.024,.104,.016,darkWood);
        for(const v of [.052,.11])b(0,v,.016,.006,.006,.001,brass,'metal');break;
      case 'goblet':lathe([[0,.044],[.009,.044],[.019,.009],[.095,.009],[.129,.047],[.194,.051],[.194,.044],[.14,.037],[.126,0]],brass);break;
      case 'candle':
        lathe([[0,.079],[.026,.079],[.076,.024],[.226,.016],[.256,.049],[.26,0]],brass);
        lathe([[.256,.022],[.436,.021],[.436,0]],china,'porcelain');b(0,0,.436,.004,.004,.013,iron);break;
      case 'pot':
        lathe([[0,.15],[.197,.17],[.204,.18],[.217,.16],[.24,.04],[.277,.037],[.277,0]],[162,84,55],'metal',16);
        for(const side of [-1,1])b(side*.189,0,.147,.086,.047,.026,iron,'metal');break;
      case 'pan':
        lathe([[0,.128],[.064,.179],[.069,.17],[.014,.123],[.014,0]],iron,'antiqueIron',16);
        b(.27,0,.039,.237,.044,.03,darkWood);break;
      case 'bowl':
        lathe([[0,.09],[.023,.08],[.081,.157],[.091,.15],[.046,0]],steel,'metal',14);
        for(let i=0;i<6;i++)m.lathe(x+Math.cos(i*2.4)*.086,y+Math.sin(i*2.4)*.068,[[z+.06,.023],[z+.096,.051],[z+.136,.039],[z+.144,0]],i%2?[149,51,27]:[113,117,54],'organic',8);break;
      case 'book':
        for(const h of [0,.041])b(0,0,h,.18,.236,.007,wine,'agedLeather');
        b(0,0,.007,.17,.226,.034,china,'paperBook');b(-.086,0,0,.017,.236,.048,wine,'agedLeather');
        for(const i of [-1,1]){b(.006,i*.094,.048,.134,.003,.001,brass);b(.006+i*.066,0,.048,.003,.19,.001,brass)}
        b(0,0,.048,.075,.026,.002,brass);break;
      case 'portrait':
        b(0,0,0,.214,.042,.262,darkWood);
        for(const i of [-1,1]){
          b(0,.022*i,.022,.18,.003,.218,brass,'metal');
          const u=.024*i;m.quad([x-.081,y+u,z+.031],[x+.081,y+u,z+.031],[x+.081,y+u,z+.232],[x-.081,y+u,z+.232],[172,139,93],'painting');
        }
        b(0,0,0,.22,.096,.018,trim);break;
      case 'bell':
        lathe([[0,.083],[.014,.086],[.024,.075],[.098,.052],[.121,.025],[.128,.013],[.2,.016],[.212,.026],[.23,0]],brass,'antiqueBrass');break;
      case 'flask':
        lathe([[0,.046],[.018,.054],[.166,.054],[.2,.023],[.255,.021],[.262,.029],[.272,.029],[.272,0]],jade,'porcelain');
        lathe([[.065,.055],[.129,.055]],china,'paperBook');lathe([[.272,.018],[.303,.022],[.303,0]],trim,'oak');break;
      case 'tin':
        lathe([[0,.078],[.016,.08],[.017,.077],[.161,.077],[.162,.081],[.184,.081],[.185,0]],jade);
        for(const h of [.02,.146,.178])lathe([[h,.082],[h+.006,.082]],brass);
        b(0,-.076,.055,.061,.006,.055,[174,134,70],'paperBook');break;
      case 'soap':
        lathe([[0,.069],[.022,.101],[.029,.10],[.013,0]],china,'porcelain');
        b(0,0,.014,.112,.065,.039,[191,148,139],'porcelain');break;
      case 'block':
        b(0,0,0,.14,.14,.14,wine,'oak');b(0,-.071,.019,.097,.004,.097,brass);break;
      case 'cup':case 'pitcher': {
        const jug=model==='pitcher',k=jug?1.74:1;
        lathe(jug?[[0,.062],[.12,.097],[.21,.05],[.264,.064],[.264,.052],[.21,.04],[.11,.083],[.019,0]]:
          [[0,.035],[.018,.047],[.087,.061],[.092,.061],[.092,.054],[.031,.044],[.01,0]],china,'porcelain');
        lathe(jug?[[.13,.094],[.14,.09]]:[[.077,.06],[.084,.061]],jade,'porcelain');
        for(const h of [.023,.075])b(.069*k,0,h*k,.052*k,.016*k,.013*k,china,'porcelain');
        b(.091*k,0,.024*k,.014*k,.015*k,.059*k,china,'porcelain');break;
      }
    }
  }

  function furnishings(m,o) {
    if(o.rotation){const temp=new Mesh();furnishings(temp,{...o,rotation:0});rotateMesh(m,temp,o.x,o.y,o.rotation);return}
    const {x,y,type,seed}=o;
    const box=(dx,dy,z,w,d,h,c,mat)=>m.box(x+dx,y+dy,z,w,d,h,c,mat);
    const turn=(dx,dy,profile,c,mat,n,ratio)=>m.lathe(x+dx,y+dy,profile,c,mat,n,ratio);
    const legs=(w,d,h)=>{for(const X of [-w,w])for(const Y of [-d,d])
      turn(X,Y,[[.01,.045],[.08,.05],[.18,.025],[h-.08,.043],[h,.064]],darkWood,'oak',8);};
    switch(type){
      case 'console':
        legs(.545,.195,.79);box(0,0,.79,1.32,.58,.07,trim,'oak');
        box(0,0,.66,1.17,.45,.13,darkWood);box(0,0,.16,1.17,.43,.053,wood);
        for(const side of [-1,1]){
          box(0,side*.23,.69,1.06,.014,.065,wood);box(0,side*.24,.716,.24,.012,.012,brass,'metal');
        }
        break;
      case 'range':
      case 'banquet': {
        const china=[224,217,195],steel=[151,161,159],iron=[48,51,54],green=[49,85,72];
        const dish=(u,v,z)=>turn(u,v,[[z,.084],[z+.009,.1],[z+.024,.145],[z+.029,.145],[z+.015,.085],[z+.015,0]],china,'porcelain',16);
        if(type==='banquet'){
          legs(1.29,.42,.78);
          box(0,0,.68,2.78,1.02,.108,darkWood);box(0,0,.784,3,1.18,.073,trim,'oak');
          box(0,0,.857,3.01,.31,.005,[123,45,42],'fabric');
          for(const s of [-1,1]){
            box(s*1.5,0,.47,.014,.31,.39,[123,45,42],'fabric');
            box(0,s*.139,.862,3,.009,.002,brass);
            for(const u of [-1,0,1]){
              const v=s*.365;
              box(u,v,.857,.64,.37,.004,[166,148,112],'fabric');
            }
          }
          break;
        }
        // Enamel range and a recessed porcelain sink in a stone worktop.
        box(0,0,0,2.94,.94,.13,darkWood);box(0,0,.13,3,1,.57,green);
        for(const side of [-1,1])for(let i=0;i<6;i++){
          const u=-1.25+i*.5,oven=i>=4&&side<0;
          box(u,side*.49,.13,.49,.055,.72,oven?iron:green,oven?'antiqueIron':'solidWood');
          box(u,side*.524,.21,.403,.016,.547,oven?darkWood:tint(green,.78));
          box(u,side*.544,.745,.144,.025,.025,brass,'metal');
        }
        for(const [u,v,w,d] of [[-1.422,0,.256,1.1],[.478,0,2.144,1.1],[-.944,-.433,.70,.234],[-.944,.433,.70,.234]])
          box(u,v,.845,w,d,.074,[165,160,146],'stone');
        box(-.944,0,.695,.71,.64,.034,china,'porcelain');
        for(const s of [-1,1]){
          box(-.944+.342*s,0,.707,.024,.64,.216,china,'porcelain');
          box(-.944,.308*s,.707,.69,.024,.216,china,'porcelain');
          turn(-.944+s*.142,.418,[[.92,.028],[1,.025],[1,0]],brass,'metal',8);
        }
        turn(-.944,0,[[.729,.053],[.733,0]],iron,'chrome',10);
        turn(-.944,.418,[[.919,.036],[.96,.021],[1.257,.021]],brass,'metal',10);
        box(-.944,.279,1.225,.044,.32,.042,brass,'metal');box(-.944,.14,1.162,.044,.045,.067,brass,'metal');
        box(.97,0,.92,1.04,.96,.04,iron,'antiqueIron');
        for(const u of [.72,1.21])for(const v of [-.23,.23]){
          turn(u,v,[[.96,.184],[.978,.18],[.98,0]],steel,'metal',12);
          for(const s of [-1,1])box(u+.108*s,v,.98,.016,.29,.023,iron,'antiqueIron');
          turn(u+v*.48,-.467,[[.958,.041],[1.003,.036],[1.003,0]],brass,'metal',8);
        }
        for(let i=0;i<5;i++)dish(-.34,-.23,.92+i*.019);
        box(.105,-.167,.92,.38,.44,.032,trim,'oak');
        turn(.19,.296,[[.919,.077],[1.092,.086],[1.092,.072],[1.04,0]],china,'porcelain',12);
        for(const i of [-1,0,1]){const u=.19+i*.044,h=1.31+i*.035;
          box(u,.296,1.042,.019,.023,h-1.042,trim);turn(u,.296,[[h,.012],[h+.045,.034],[h+.085,0]],wood,'solidWood',8,.33)}
        break;
      }
      case 'pew':
        legs(.84,.23,.46);box(0,0,.436,2,.65,.073,trim,'oak');box(0,.291,.501,2,.068,.47,wood);
        box(0,.287,.97,2,.096,.065,trim);for(const s of [-1,1])box(s*.96,0,.51,.065,.58,.20,wood);break;
      case 'linen':
        for(const s of [-1,1])box(.59*s,0,0,.063,.56,1.63,wood);
        for(let i=0;i<=4;i++){
          box(0,0,.033+i*.39,1.26,.6,.052,trim);
          if(i<4)for(const s of [-1,1])for(let j=0;j<2+(i===2?0:1);j++)
            box(.281*s,.009*j,.085+i*.39+j*.085,.472,.47,.084,(i+j)%3?[192,184,158]:[102,135,131],'fabric');
        }break;
      case 'packing':
        for(const [u,v,z,w,d,h] of [[-.38,0,0,.72,.95,.71],[.38,.08,0,.7,.73,.49],[-.38,0,.71,.65,.61,.54]]){
          box(u,v,z,w,d,h,[131,94,63],'oldCardboard');
          box(u,v,z+h-.054,w+.015,d+.015,.054,trim);
          for(const side of [-1,1]){box(u+side*w*.31,v,z,.031,d+.018,h+.006,darkWood,'agedLeather');box(u,v+side*(d/2+.003),z+h*.39,.173,.012,.103,[195,176,136],'paperBook')}
        }break;
      case 'toys':
        box(0,.1,0,1.02,.55,.28,wood);
        for(let i=0;i<8;i++)box((i%4-1.5)*.21,.07,.28+.17*(i>>2),.17,.17,.17,[[127,54,44],[63,103,110],[174,130,57]][i%3]);
        break;
      case 'fern':
        turn(0,0,[[0,.144],[.42,.243],[.5,.255],[.51,0]],[133,66,45],'stone',12);
        for(let i=0;i<18;i++){
          const a=i*2.4,u=Math.cos(a),v=Math.sin(a),h=.86+.35*noise(i,seed),r=.22+.21*noise(i+1,seed);
          const A=[x,y,.51],B=[x+.17*u-.065*v,y+.17*v+.065*u,h],C=[x+r*u,y+r*v,h-.185],D=[x+.17*u+.065*v,y+.17*v-.065*u,h];
          m.quad(A,B,C,D,[55+i,88+i,49],'organic');
        }break;
      case 'suitcase': {
        // Vintage leather travel case with rounded shell, stitching, worn
        // reinforced corners, rounded handle, two brass latches and cloth lining.
        const z=o.baseZ||0,W=.62,D=.39,H=.19,T=.018,leather=[80,43,27],piping=[120,79,46],dark=[52,30,23],brass=[152,112,61],cloth=[115,95,71];
        const ring=(xx,yy,zz,w,d,r)=>{const p=[];for(let q=0;q<4;q++){const a=q*Math.PI/2,cx=xx+(q===0||q===3?1:-1)*(w/2-r),cy=yy+(q<2?1:-1)*(d/2-r);for(let j=0;j<=7;j++){let t=a+j*Math.PI/14;p.push([cx+r*Math.cos(t),cy+r*Math.sin(t),zz]);}}return p;};
        const strip=(dst,A,B,c,mat='agedLeather')=>{for(let i=0;i<A.length;i++){const j=(i+1)%A.length;dst.quad(A[i],A[j],B[j],B[i],c,mat)}};
        const low=ring(x,y,z+.008,W-.025,D-.025,.058),base=ring(x,y,z+.025,W,D,.062),lip=ring(x,y,z+H,W-.002,D-.002,.060),inner=ring(x,y,z+H,W-2*T,D-2*T,.043),bottom=ring(x,y,z+.026,W-2*T,D-2*T,.043);
        strip(m,low,base,dark);strip(m,base,lip,leather);strip(m,lip,inner,piping);strip(m,inner,bottom,cloth,'fabric');box(0,0,z+.019,W-.076,D-.076,.009,cloth,'fabric');
        for(const xx of [-.235,.235])for(const yy of [-.135,.135]){
          const a=ring(x+xx,y+yy,z+.012,.126,.112,.037),b=ring(x+xx,y+yy,z+.046,.128,.114,.039);strip(m,a,b,piping);
        }
        for(let j=0;j<36;j++){const xx=-.25+j*.014;box(xx,-D/2-.001,z+H-.013,.006,.003,.0015,[198,151,89],'fabric');}
        const hz=z+H,hy=y+D/2-.016,leaf=new Mesh(),angle=-(o.openAmount??(o.open?1:0))*1.95,cs=Math.cos(angle),sn=Math.sin(angle);
        const L=ring(x,y,hz,W+.006,D+.006,.063),M=ring(x,y,hz+.027,W+.007,D+.007,.063),U=ring(x,y,hz+.087,W-.022,D-.022,.053),P=ring(x,y,hz+.097,W-.039,D-.037,.046);
        strip(leaf,L,M,piping);strip(leaf,M,U,leather);strip(leaf,U,P,leather);
        for(let i=0;i<P.length;i++)leaf.quad(P[i],P[(i+1)%P.length],[x,y,hz+.097],[x,y,hz+.097],leather,'agedLeather');
        leaf.box(x,y,hz-.002,W-.067,D-.065,.008,cloth,'fabric');
        // Two raised leather straps; polished brass buckles.
        for(const xx of [-.20,.20]){
          leaf.box(x+xx,y,hz+.097,.034,D-.047,.008,dark,'agedLeather');
          for(const yy of [-.10,.11]){leaf.box(x+xx,y+yy,hz+.106,.049,.034,.006,brass,'antiqueBrass');leaf.box(x+xx,y+yy,hz+.112,.032,.020,.002,dark,'agedLeather');}
          box(xx,-D/2-.006,z+.064,.052,.016,.060,brass,'antiqueBrass');
          box(xx,-D/2-.016,z+.092,.029,.006,.027,dark,'agedLeather');
          leaf.box(x+xx,y-D/2-.009,hz-.020,.042,.016,.041,brass,'antiqueBrass');
        }
        // Raised, curved leather grip on the long front side.
        for(const dx of [-.085,.085])box(dx,-D/2-.005,z+.084,.031,.019,.032,brass,'antiqueBrass');
        for(let j=0;j<28;j++){const a=j*Math.PI/28,b=(j+1)*Math.PI/28;const pt=(q,u)=>[x+(.084+.011*Math.cos(u))*Math.cos(q),y-D/2-(.054+.011*Math.cos(u))*Math.sin(q),z+.10+.010*Math.sin(u)];for(let k=0;k<10;k++){const u=k*Math.PI/5,v=(k+1)*Math.PI/5;m.quad(pt(a,u),pt(b,u),pt(b,v),pt(a,v),dark,'agedLeather');}}
        // A worn travel tag and stitching on the top.
        const label=new Mesh();label.box(x-.07,y+.03,hz+.099,.102,.067,.002,[167,143,105],'oldCardboard');for(let j=0;j<3;j++)label.box(x-.07,y+.010+j*.015,hz+.102,.065,.002,.001,[96,68,45],'oldCardboard');rotateMesh(leaf,label,x-.07,y+.03,.14);
        for(let i=0;i<leaf.vertices.length;i+=12){const v=leaf.vertices,dy=v[i+1]-hy,dz=v[i+2]-hz,ny=v[i+4],nz=v[i+5];m.vertices.push(v[i],hy+dy*cs-dz*sn,hz+dy*sn+dz*cs,v[i+3],ny*cs-nz*sn,ny*sn+nz*cs,...v.slice(i+6,i+12));}
        if(o.open||o.openAmount>.15){
          // Discarded folded fabrics with rounded edges and creases, no pickups.
          const fold=(dx,dy,zz,w,d,h,c)=>{const a=ring(x+dx,y+dy,zz,w-.012,d-.012,.023),b=ring(x+dx,y+dy,zz+.009,w,d,.026),t=ring(x+dx,y+dy,zz+h,w-.010,d-.010,.022);strip(m,a,b,c,'fabric');strip(m,b,t,c,'fabric');for(let i=0;i<t.length;i++)m.quad(t[i],t[(i+1)%t.length],[x+dx,y+dy,zz+h+.005],[x+dx,y+dy,zz+h+.005],c,'fabric');};
          fold(-.13,0,z+.032,.226,.27,.055,[119,111,91]);fold(-.13,.01,z+.090,.205,.24,.034,[71,89,90]);fold(.13,.03,z+.033,.205,.23,.062,[82,60,53]);box(.13,.03,z+.095,.168,.072,.006,[127,112,88],'fabric');
        }
        break;
      }
      case 'hatbox':{
        // Vintage round hat carrier, faded textile covering and ornamental band.
        const z=o.baseZ||0,R=.206,H=.205,T=.007,body=[67,79,77],band=[148,116,73],inside=[151,128,94],dark=[45,38,30],rim=[92,82,64];
        turn(0,0,[[z,0],[z+.005,R-.018],[z+.018,R],[z+H-.012,R],[z+H,R-.004]],body,'oldCardboard',48);
        turn(0,0,[[z+H,R-.004],[z+H,R-T],[z+.013,R-T],[z+.013,0]],inside,'oldCardboard',48);
        turn(0,0,[[z+.014,R],[z+.016,R+.002],[z+.024,R+.002],[z+.027,R]],band,'antiqueBrass',48);
        for(const h of [z+.056,z+.161])turn(0,0,[[h,R+.0008],[h+.003,R+.002],[h+.005,R+.0008]],band,'oldCardboard',48);
        // Delicate repeated botanical ornament on the faded covering.
        for(let i=0;i<18;i++){
          const a=i*Math.PI/9,pt=(q,h)=>[x+(R+.001)*Math.cos(q),y+(R+.001)*Math.sin(q),z+h];
          for(const side of [-1,1]){const q=a+side*.07;
            m.quad(pt(a,.084),pt(q,.105),pt(q+side*.025,.129),pt(a,.118),band,'oldCardboard');
            m.quad(pt(a,.114),pt(q,.137),pt(q+side*.020,.148),pt(a,.143),band,'oldCardboard');}
          m.quad(pt(a-.006,.069),pt(a+.006,.069),pt(a+.006,.150),pt(a-.006,.150),band,'oldCardboard');
        }
        // Front rope carrying handle, dark, worn cords and brass grommets.
        for(const dx of [-.085,.085])turn(dx,-.188,[[z+.090,.009],[z+.102,.012],[z+.112,.009]],band,'antiqueBrass',20);
        const cord=[];for(let j=0;j<=28;j++){const a=j*Math.PI/28;cord.push([x+.085*Math.cos(a),y-.188-.045*Math.sin(a),z+.108-.037*Math.sin(a)]);}
        for(let j=1;j<cord.length;j++){const a=cord[j-1],b=cord[j];for(let k=0;k<8;k++){const th=k*Math.PI/4,ph=(k+1)*Math.PI/4,pt=(p,q)=>[p[0],p[1]+.006*Math.cos(q),p[2]+.006*Math.sin(q)];m.quad(pt(a,th),pt(b,th),pt(b,ph),pt(a,ph),[111,91,61],'fabric');}}
        const opened=!!o.open,lid=new Mesh(),lx=opened?x+.13:x,ly=y+(opened?.065:0),base=opened?z+H+.002:z+H-.030;
        lid.lathe(lx,ly,[[base,R+.006],[base+.004,R+.011],[base+.033,R+.011],[base+.041,R-.002],[base+.044,0]],body,'oldCardboard',48);
        lid.lathe(lx,ly,[[base+.005,R+.011],[base+.009,R+.012],[base+.013,R+.011]],band,'antiqueBrass',48);
        lid.lathe(lx,ly,[[base+.042,.168],[base+.044,.168],[base+.045,.164]],band,'oldCardboard',48);
        m.vertices.push(...lid.vertices);
        if(opened){
          // Smooth, slightly curled brim and a vintage felt crown with ribbon.
          turn(0,0,[[z+.027,.179],[z+.035,.183],[z+.045,.177],[z+.040,.116],[z+.039,.097]],dark,'fabric',52,.87);
          turn(0,.003,[[z+.037,.101],[z+.064,.100],[z+.136,.090],[z+.160,.082],[z+.168,.060],[z+.168,0]],[94,75,64],'fabric',40,.82);
          turn(0,.003,[[z+.057,.103],[z+.075,.103],[z+.077,.100]],[57,42,39],'fabric',40,.82);
          box(.081,-.012,z+.061,.027,.012,.014,[56,40,36],'fabric');
        }
        break;
      }
      case 'shoebox':{
        const z=o.baseZ||0,W=.34,D=.215,H=.115,T=.006,board=[111,86,57],paper=[100,54,47],edge=[145,119,84],lining=[139,120,88];
        // Old paper-wrapped cardboard carton, actual low-volume hollow interior.
        function ring(cx,cy,zz,w,d,r){const pts=[];for(let q=0;q<4;q++){let a=q*Math.PI/2,xx=cx+(q===0||q===3?1:-1)*(w/2-r),yy=cy+(q<2?1:-1)*(d/2-r);for(let j=0;j<=5;j++){let k=a+j*Math.PI/10;pts.push([xx+Math.cos(k)*r,yy+Math.sin(k)*r,zz]);}}return pts;}
        const shell=(dst,cx,cy,zz,w,d,h,color,closedTop=false)=>{
          const outside=ring(cx,cy,zz,w,d,.009),rim=ring(cx,cy,zz+h,w-.002,d-.002,.009),inner=ring(cx,cy,zz+h,w-2*T,d-2*T,.005),inside=ring(cx,cy,zz+.004,w-2*T,d-2*T,.005);
          for(let i=0;i<outside.length;i++){let j=(i+1)%outside.length;dst.quad(outside[i],outside[j],rim[j],rim[i],color,'oldCardboard');dst.quad(rim[i],rim[j],inner[j],inner[i],edge,'oldCardboard');dst.quad(inner[i],inner[j],inside[j],inside[i],lining,'oldCardboard');}
          dst.box(cx,cy,zz,w-.015,d-.015,.005,board,'oldCardboard');
          if(closedTop)dst.box(cx,cy,zz+h-.003,w-.012,d-.012,.004,color,'oldCardboard');
        };
        shell(m,x,y,z,W,D,H,board);
        // Scuffed paper label and folded side seam.
        box(0,-D/2-.001,z+.037,.107,.002,.054,[192,175,137],'oldCardboard');
        for(let j=0;j<3;j++)box(-.008,-D/2-.003,z+.050+j*.012,.071,.001,.002,[82,65,49],'oldCardboard');
        box(.134,-D/2-.0015,z+.011,.006,.003,.096,edge,'oldCardboard');
        for(const dx of [-.151,.151])box(dx,0,z+.006,.008,D-.015,.008,edge,'oldCardboard');
        const variant=(o.seed??0)%3,opened=(o.openAmount??(o.open!==undefined?(o.open?1:0):(variant===0?0:1)))>.1;
        if(!opened){shell(m,x,y,z+H-.025,W+.016,D+.014,.037,paper,true);m.box(x,y,z+H+.013,.136,.082,.001,[174,141,104],'oldCardboard');
          for(const dy of [-.025,-.005,.015])m.box(x,y+dy,z+H+.0145,.105,.004,.001,[102,68,47],'oldCardboard');
        }else{
          // The removed lid either rests diagonally across the rim or leans
          // against the side, with its lower edge supported by the ground.
          const lid=new Mesh(),pose=o.lidPose||(variant===1?'shift':'lean');
          shell(lid,x,y,0,W+.016,D+.014,.037,paper,true);
          lid.box(x,y,.038,.136,.082,.001,[174,141,104],'oldCardboard');
          for(const dy of [-.025,-.005,.015])lid.box(x,y+dy,.0395,.105,.004,.001,[102,68,47],'oldCardboard');
          const tilt=pose==='lean'?.58:0,angle=pose==='lean'?0:-.13,C=Math.cos(tilt),S=Math.sin(tilt),ca=Math.cos(angle),sa=Math.sin(angle);
          const lx=x+(pose==='lean'?.179:.125),ly=y+(pose==='lean'?0:.018),lz=z+(pose==='lean'?.110:H+.001);
          for(let i=0;i<lid.vertices.length;i+=12){const v=lid.vertices,dx=v[i]-x,dy=v[i+1]-y,dz=v[i+2],xx=dx*C+dz*S,zz=-dx*S+dz*C,nx=v[i+3]*C+v[i+5]*S,nz=-v[i+3]*S+v[i+5]*C,ny=v[i+4];m.vertices.push(lx+xx*ca-dy*sa,ly+xx*sa+dy*ca,lz+zz,nx*ca-ny*sa,nx*sa+ny*ca,nz,...v.slice(i+6,i+12));}
          // Two worn small leather dress shoes with soles, heel, tapered toe and laces.
          for(const dx of [-.066,.066]){
            const cx=x+dx,cy=y,shoe=new Mesh();
            shoe.lathe(cx,cy,[[z+.006,.035],[z+.011,.043],[z+.019,.043],[z+.022,.039]], [49,38,30],'leather',24,2.03);
            shoe.lathe(cx,cy-.023,[[z+.020,.038],[z+.037,.040],[z+.056,.032],[z+.066,.021],[z+.069,0]],[61,45,34],'leather',24,1.57);
            shoe.lathe(cx,cy+.048,[[z+.015,.035],[z+.040,.035],[z+.068,.031],[z+.077,.023],[z+.072,.018],[z+.037,.018],[z+.035,0]],[55,42,33],'leather',24,1.16);
            for(let j=0;j<3;j++)shoe.box(cx,cy-.001-j*.015,z+.062,.037,.003,.002,[131,109,77],'fabric');
            rotateMesh(m,shoe,cx,cy,dx<0?-.10:.14);
          }
        }
        break;
      }
      case 'documentTray':{
        // Antique letter tray, shallow scooped front and veneered wood edges.
        const z=o.baseZ??.935,W=.36,D=.28,H=.058,wood=[83,41,25],edge=[126,75,45],felt=[55,43,32];
        box(0,0,z,W,D,.011,wood);box(0,0,z+.011,W-.026,D-.026,.004,felt,'fabric');
        for(const side of [-1,1]){
          // Profile rises toward the back; front lips curve down for grabbing letters.
          for(let i=0;i<14;i++){
            const a=-D/2+i*D/14,b=a+D/14,ht=t=>z+.027+(H-.027)*Math.sin(Math.PI*.5*(t+D/2)/D);
            const x0=x+side*(W/2-.009),x1=x+side*(W/2-.001);
            m.quad([x0,y+a,z+.01],[x0,y+b,z+.01],[x0,y+b,ht(b)],[x0,y+a,ht(a)],wood,'oak');
            m.quad([x1,y+b,z+.01],[x1,y+a,z+.01],[x1,y+a,ht(a)],[x1,y+b,ht(b)],wood,'oak');
            m.quad([x0,y+a,ht(a)],[x0,y+b,ht(b)],[x1,y+b,ht(b)],[x1,y+a,ht(a)],edge,'oak');
          }
        }
        box(0,D/2-.009,z+.010,W-.016,.017,H-.010,wood);
        box(0,D/2-.009,z+H-.004,W-.016,.020,.007,edge);
        for(const side of [-1,1]){
          box(side*.127,-D/2+.009,z+.012,.088,.018,.020,wood);
          box(side*.127,-D/2+.009,z+.030,.089,.019,.005,edge);
        }
        // Loose aged envelopes and handwritten letters, irregular skew and thickness.
        if(o.filled!==false){
          const papers=[[-.028,.012,.22,.17,-.13],[.031,.008,.22,.15,.18],[-.012,-.025,.185,.115,-.05],[.047,.044,.157,.10,.22]];
          papers.forEach(([dx,dy,w,d,a],i)=>{
            const q=new Mesh(),h=z+.016+i*.006,col=[181-i*8,166-i*5,134-i*3];
            q.box(x+dx,y+dy,h,w,d,.004,col,'paperBook');
            for(let j=0;j<5;j++){const width=w*(.58+noise(i,j)*.25);q.box(x+dx-.015,y+dy-d*.27+j*d*.115,h+.004,width,.0017,.001,[83,68,51],'paperBook');}
            if(i===3){q.box(x+dx+w*.34,y+dy+d*.31,h+.005,.019,.023,.001,[119,58,51],'paperBook');}
            rotateMesh(m,q,x+dx,y+dy,a);
          });
          const a=.26,px=x+.11,py=y-.042,h=z+.044;
          const q=new Mesh();q.box(px,py,h,.006,.133,.006,[148,106,50],'oak');q.box(px,py-.069,h,.005,.012,.005,[43,41,38],'solidWood');q.box(px,py+.063,h,.006,.009,.006,[114,53,48],'paperBook');rotateMesh(m,q,px,py,a);
        }
        break;
      }
      case 'wastebasket': {
        // Woven willow, real tapered vessel and braided rim, open at top.
        const z=o.baseZ||0,H=.36,R=.185,radius=h=>.132+.053*Math.pow(Math.max(0,Math.min(1,h/H)),.74),brown=[102,69,37],tan=[133,91,47],dark=[57,40,24];
        const strand=(pts,r,c,mat='oak')=>{
          for(let i=1;i<pts.length;i++){
            const A=pts[i-1],B=pts[i],dir=B.map((q,k)=>q-A[k]),len=Math.hypot(...dir)||1,d=dir.map(q=>q/len),u=Math.abs(d[2])>.8?[1,0,0]:[-d[1],d[0],0],ul=Math.hypot(...u)||1,uu=u.map(q=>q/ul),v=[d[1]*uu[2]-d[2]*uu[1],d[2]*uu[0]-d[0]*uu[2],d[0]*uu[1]-d[1]*uu[0]];
            const pt=(P,a)=>P.map((q,k)=>q+r*(uu[k]*Math.cos(a)+v[k]*Math.sin(a)));
            for(let j=0;j<6;j++){let a=j*Math.PI/3,b=(j+1)*Math.PI/3;m.quad(pt(A,a),pt(B,a),pt(B,b),pt(A,b),c,mat);}
          }
        };
        turn(0,0,[[z,.105],[z+.013,.132],[z+.028,.133],[z+.031,0]],dark,'oak',40);
        const stakes=30;
        for(let j=0;j<stakes;j++){
          const a=j*2*Math.PI/stakes,pts=[];for(let k=0;k<=12;k++){const h=H*k/12,rr=radius(h);pts.push([x+rr*Math.cos(a),y+rr*Math.sin(a),z+h]);}
          strand(pts,.0058,tint(brown,.8+(j%5)*.10));
        }
        for(let row=0;row<27;row++){
          const h=.024+row*.012,pts=[];
          for(let j=0;j<=stakes*4;j++){const a=j*Math.PI*2/(stakes*4),rr=radius(h)+.0048*Math.cos(a*stakes/2+row*Math.PI);pts.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr,z+h]);}
          strand(pts,.0057,tint(row%3===0?brown:tan,.84+(row%5)*.078));
        }
        for(let pass=0;pass<2;pass++){const pts=[];for(let j=0;j<=120;j++){let a=j*Math.PI/60,rr=R+.006*Math.cos(a*15+pass*Math.PI);pts.push([x+rr*Math.cos(a),y+rr*Math.sin(a),z+H+.006*Math.sin(a*15+pass*Math.PI)]);}strand(pts,.009,tint(tan,.83+pass*.15));}
        if(o.filled!==false){
          // Loose folded and crumpled paper shapes, not flat decals or loot.
          const n=5;for(let j=0;j<n;j++){const a=j*2.399,h=z+.21+(j%3)*.036,rr=.052+(j%2)*.02,cx=x+Math.cos(a)*rr,cy=y+Math.sin(a)*rr,c=[173-j*7,157-j*5,126-j*3],points=[];
            for(let k=0;k<9;k++){const q=k*Math.PI*2/9,rad=.037+.014*noise(j+2,k+o.seed||0);points.push([cx+Math.cos(q)*rad,cy+Math.sin(q)*rad,h+.014*Math.sin(q*3+j)]);}
            const center=[cx+.008,cy-.007,h+.045];for(let k=0;k<points.length;k++)m.quad(points[k],points[(k+1)%points.length],center,center,tint(c,.84+(k%3)*.12),'paper');
          }
          for(let j=0;j<2;j++){const a=j*Math.PI*.7+.25,cx=x+Math.cos(a)*.05,cy=y+Math.sin(a)*.043,h=z+.245+j*.034,points=[[-.083,-.046,.0],[.073,-.046,.02],[.077,.047,.0],[-.081,.049,.035]].map(([dx,dy,dz])=>[cx+dx*Math.cos(a)-dy*Math.sin(a),cy+dx*Math.sin(a)+dy*Math.cos(a),h+dz]);m.quad(...points,[168,153,119],'paper');}
        }
        break;
      }
      case 'strongbox': {
        const z=o.baseZ??0,W=.44,D=.30,H=.162,T=.020,iron=[48,51,53],edge=[89,86,77],dark=[28,29,29],brass=[148,110,57],lining=[79,54,41];
        // Forged iron casket with curved shoulder, rounded corners and actual hollow recess.
        function ring(zz,w,d,r){const points=[];for(let q=0;q<4;q++){let a=q*Math.PI/2,xx=x+(q===0||q===3?1:-1)*(w/2-r),yy=y+(q<2?1:-1)*(d/2-r);for(let j=0;j<=7;j++){let k=a+j*Math.PI/14;points.push([xx+Math.cos(k)*r,yy+Math.sin(k)*r,zz]);}}return points;}
        const strip=(dst,A,B,c,mat='antiqueIron')=>{for(let i=0;i<A.length;i++)dst.quad(A[i],A[(i+1)%A.length],B[(i+1)%B.length],B[i],c,mat)};
        const low=ring(z+.008,W-.016,D-.016,.036),base=ring(z+.026,W,D,.046),upper=ring(z+H-.016,W,D,.046),lip=ring(z+H,W-.009,D-.009,.039),inside=ring(z+H,W-2*T,D-2*T,.026),innerFloor=ring(z+.030,W-2*T,D-2*T,.026);
        strip(m,low,base,edge);strip(m,base,upper,iron);strip(m,upper,lip,edge);strip(m,lip,inside,edge);strip(m,inside,innerFloor,dark);box(0,0,z+.018,W-.055,D-.053,.012,lining,'fabric');
        // Raised bands, round-headed rivets, aged brass lockplate and fittings.
        for(const dx of [-.135,.135]){
          box(dx,-D/2-.001,z+.027,.025,.012,H-.037,edge,'antiqueIron');
          box(dx,D/2+.001,z+.027,.025,.012,H-.037,edge,'antiqueIron');
          for(const zz of [z+.036,z+.067,z+.101,z+.132]){turn(dx,-D/2-.012,[[zz,.002],[zz+.004,.008],[zz+.009,.008],[zz+.013,.002]],brass,'antiqueBrass',16);}
        }
        const leaf=new Mesh(),hy=y+D/2-.017,hz=z+H,ang=-(o.openAmount??(o.open?1:0))*1.94,c=Math.cos(ang),sn=Math.sin(ang);
        const rim=ring(hz,W+.012,D+.012,.047),shoulder=ring(hz+.018,W+.010,D+.010,.043),cap=ring(hz+.057,W-.027,D-.025,.034),panel=ring(hz+.073,W-.058,D-.052,.026);
        strip(leaf,rim,shoulder,edge);strip(leaf,shoulder,cap,iron);strip(leaf,cap,panel,edge);for(let i=0;i<panel.length;i++)leaf.quad(panel[i],panel[(i+1)%panel.length],[x,y,hz+.073],[x,y,hz+.073],iron,'antiqueIron');
        leaf.box(x,y,hz-.004,W-.045,D-.044,.008,dark,'antiqueIron');
        for(const dx of [-.135,.135])leaf.box(x+dx,y,hz+.073,.026,D-.062,.006,edge,'antiqueIron');
        // Raised scrolls, a hand-engraved border and decorative medallions.
        const frontY=y-D/2-.010, topZ=hz+.077;
        const ribbon=(dst,pts,thick,face,col,mat='antiqueBrass')=>{
          for(let j=1;j<pts.length;j++){const A=pts[j-1],B=pts[j],dx=B[0]-A[0],dz=(face==='front'?B[2]-A[2]:B[1]-A[1]),l=Math.hypot(dx,dz)||1;
            const offset=(P,k)=>face==='front'?[P[0]-dz/l*thick*k,P[1],P[2]+dx/l*thick*k]:[P[0]-dz/l*thick*k,P[1]+dx/l*thick*k,P[2]];
            dst.quad(offset(A,-1),offset(B,-1),offset(B,1),offset(A,1),col,mat);}
        };
        for(const side of [-1,1]){
          const cx=x+side*.085,cz=z+.084,scroll=[];
          for(let j=0;j<=42;j++){const t=j/42,k=t*Math.PI*3.2,rr=.038*(1-t)+.003;scroll.push([cx+side*Math.cos(k)*rr,frontY,cz+Math.sin(k)*rr]);}
          ribbon(m,scroll,.0018,'front',brass);
          for(const yy of [-.047,.047]){
            const Cx=x+side*.075,Cy=y+yy,design=[];
            for(let j=0;j<=46;j++){let t=j/46,k=t*Math.PI*3.1,rr=.045*(1-t)+.002;design.push([Cx+Math.cos(k)*rr,Cy+side*Math.sin(k)*rr,topZ]);}
            ribbon(leaf,design,.0015,'top',brass);
          }
        }
        for(const ww of [.338,.354]){const outline=ring(topZ,ww,.215,.029);ribbon(leaf,[...outline,outline[0]],.00125,'top',brass);}
        // Beveled oval key escutcheon and keyhole silhouette, not a square new padlock.
        const plateZ=z+.095,plateY=y-D/2-.015;
        for(let j=0;j<40;j++){let a=j*Math.PI/20,b=(j+1)*Math.PI/20;const p=(q,ss,yy)=>[x+Math.cos(q)*.033*ss,yy,plateZ+Math.sin(q)*.042*ss];
          m.quad(p(a,.91,plateY),p(b,.91,plateY),p(b,1,plateY+.003),p(a,1,plateY+.003),brass,'antiqueBrass');
          m.quad(p(a,.91,plateY),p(b,.91,plateY),[x,plateY,plateZ],[x,plateY,plateZ],brass,'antiqueBrass');}
        for(let j=0;j<24;j++){let a=j*Math.PI/12,b=(j+1)*Math.PI/12;const q=k=>[x+.0075*Math.cos(k),plateY-.001,plateZ+.009+.0075*Math.sin(k)];m.quad(q(a),q(b),[x,plateY-.001,plateZ+.009],[x,plateY-.001,plateZ+.009],dark,'antiqueIron');}
        m.quad([x-.004,plateY-.001,plateZ+.008],[x+.004,plateY-.001,plateZ+.008],[x+.007,plateY-.001,plateZ-.013],[x-.007,plateY-.001,plateZ-.013],dark,'antiqueIron');
        // Carrying handle: continuous arched tube built from smooth cross-section rings.
        for(let i=0;i<20;i++){const a=i*Math.PI/20,b=(i+1)*Math.PI/20;const pt=(q,u)=>[x+(.069+.009*Math.cos(u))*Math.cos(q),y+.009*Math.sin(u),hz+.076+(.038+.009*Math.cos(u))*Math.sin(q)];for(let j=0;j<12;j++){const u=j*Math.PI/6,v=(j+1)*Math.PI/6;leaf.quad(pt(a,u),pt(b,u),pt(b,v),pt(a,v),brass,'antiqueBrass');}}

        leaf.box(x,y-D/2-.012,hz-.018,.043,.014,.036,brass,'antiqueBrass');
        for(const dx of [-.13,.13])turn(dx,D/2-.001,[[hz-.023,.011],[hz-.019,.017],[hz+.012,.017],[hz+.016,.011]],brass,'antiqueBrass',20);
        for(let i=0;i<leaf.vertices.length;i+=12){const v=leaf.vertices,dy=v[i+1]-hy,dz=v[i+2]-hz,ny=v[i+4],nz=v[i+5];m.vertices.push(v[i],hy+dy*c-dz*sn,hz+dy*sn+dz*c,v[i+3],ny*c-nz*sn,ny*sn+nz*c,...v.slice(i+6,i+12));}
        break;
      }
      case 'displayCase': {
        // Antique curio cabinet: sculpted mahogany base, molded cornice,
        // brass hinges and real glass panes, not a tinted opaque box.
        const z=o.baseZ||0, W=.94,D=.54, bot=z+.75, top=z+1.78,
          walnut=[82,43,28],edge=[128,74,44],gold=[179,133,66],liner=[53,43,39], pane=[185,217,219];
        const molding=(zz,w,d,h)=>{
          const profile=[[0,.89],[.12,.96],[.30,1],[.57,1],[.82,.95],[1,.91]];
          let rings=profile.map(([t,s])=>Array.from({length:40},(_,i)=>{
            const a=i*Math.PI/20,c=Math.cos(a),sn=Math.sin(a);
            return [x+Math.sign(c)*Math.pow(Math.abs(c),.18)*w*s/2,y+Math.sign(sn)*Math.pow(Math.abs(sn),.22)*d*s/2,zz+h*t];
          }));
          for(let j=1;j<rings.length;j++)for(let i=0;i<40;i++)m.quad(rings[j-1][i],rings[j-1][(i+1)%40],rings[j][(i+1)%40],rings[j][i],j===3?edge:walnut,'solidWood');
          box(0,0,zz+.003,w*.86,d*.86,h-.006,walnut);
        };
        for(const dx of [-.33,.33])for(const dy of [-.17,.17]){
          turn(dx,dy,[[z,.047],[z+.025,.055],[z+.08,.043],[z+.20,.037],[z+.38,.035],[z+.51,.071],[z+.62,.061]],walnut,'oak',24);
          turn(dx,dy,[[z+.013,.048],[z+.04,.052],[z+.06,.041]],gold,'metal',24);
        }
        molding(z+.54,W+.035,D+.035,.17);
        box(0,0,z+.674,W-.07,D-.06,.074,walnut);molding(z+.713,W+.05,D+.048,.055);
        box(0,.025,bot,W-.10,D-.11,.025,liner,'fabric');
        // Thin, shaped corner uprights and polished back panel.
        for(const dx of [-W/2+.045,W/2-.045])for(const dy of [-D/2+.042,D/2-.042]){
          turn(dx,dy,[[bot,.048],[bot+.05,.038],[bot+.09,.032],[top-.10,.032],[top-.05,.038],[top,.048]],walnut,'oak',24);
        }
        box(0,D/2-.03,bot,W-.082,.026,top-bot,walnut);
        box(0,D/2-.047,bot+.037,W-.13,.009,top-bot-.074,liner,'fabric');
        for(const side of [-1,1]){
          const xx=x+side*(W/2-.044);
          m.quad([xx,y-D/2+.055,bot+.035],[xx,y+D/2-.055,bot+.035],[xx,y+D/2-.055,top-.035],[xx,y-D/2+.055,top-.035],pane,'caseGlass');
          box(side*(W/2-.044),0,bot+.018,.038,D-.087,.045,edge);
          box(side*(W/2-.044),0,top-.052,.038,D-.087,.045,edge);
        }
        box(0,.014,z+1.23,W-.106,D-.10,.027,walnut);
        box(0,.014,z+1.257,W-.13,D-.119,.008,liner,'fabric');
        molding(top-.013,W+.047,D+.035,.15);
        molding(top+.123,W+.017,D+.016,.025);
        // Front door: one lightweight glass leaf, solid wood framing, hinges,
        // actual hinged swing, never a solid pane that obscures the valuables.
        const leaf=new Mesh(),hx=x-W/2+.045,hy=y-D/2+.012,cx=x,fw=W-.10;
        for(const dx of [-fw/2+.023,fw/2-.023]){
          leaf.box(cx+dx,hy,bot+.034,.046,.035,top-bot-.068,walnut);
          leaf.box(cx+dx,hy-.021,bot+.04,.015,.009,top-bot-.08,edge);
        }
        for(const zz of [bot+.030,top-.074]){
          leaf.box(cx,hy,zz,fw,.035,.044,walnut);
          leaf.box(cx,hy-.021,zz+.012,fw-.018,.010,.012,edge);
        }
        leaf.quad([cx-fw/2+.047,hy,bot+.076],[cx+fw/2-.047,hy,bot+.076],[cx+fw/2-.047,hy,top-.074],[cx-fw/2+.047,hy,top-.074],pane,'caseGlass');
        leaf.box(cx+fw/2-.023,hy-.026,z+1.17,.033,.013,.091,gold,'metal');
        leaf.lathe(cx+fw/2-.023,hy-.047,[[z+1.197,.012],[z+1.212,.025],[z+1.233,.025],[z+1.242,.008]],gold,'chrome',24);
        for(const zz of [bot+.16,top-.17])turn(-W/2+.045,-D/2+.003,[[zz-.035,.013],[zz-.03,.016],[zz+.03,.016],[zz+.035,.013]],gold,'metal',20);
        const a=-(o.openAmount??(o.open?1:0))*1.79,co=Math.cos(a),si=Math.sin(a);
        for(let i=0;i<leaf.vertices.length;i+=12){const v=leaf.vertices,dx=v[i]-hx,dy=v[i+1]-hy,nx=v[i+3],ny=v[i+4];m.vertices.push(hx+dx*co-dy*si,hy+dx*si+dy*co,v[i+2],nx*co-ny*si,nx*si+ny*co,...v.slice(i+5,i+12))}
        break;
      }
      case 'wallSafe': {
        const z=o.baseZ??1.03,W=.74,H=.57,D=.30,cz=z+H/2,front=y-D/2,
          graphite=[44,49,52],gunmetal=[67,74,78],rim=[101,109,111],inner=[36,40,43],brushed=[164,174,177],black=[20,24,27],white=[224,230,227];
        // Extruded rounded rectangles with multiple contour rings: real bevels
        // catch light, instead of a stack of square blocks.
        function contour(cx,cy,w,h,r,yy){
          const v=[];for(let j=0;j<4;j++){const a0=j*Math.PI/2, sx=j===0||j===3?1:-1,sy=j<2?1:-1,xx=cx+sx*(w/2-r),zz=cy+sy*(h/2-r);
            for(let k=0;k<=5;k++){let a=a0+k*Math.PI/10;v.push([xx+Math.cos(a)*r,yy,zz+Math.sin(a)*r]);}}
          return v;
        }
        const strip=(dst,a,b,color,mat='safeSteel')=>{for(let i=0;i<a.length;i++)dst.quad(a[i],a[(i+1)%a.length],b[(i+1)%a.length],b[i],color,mat)};
        const roundPanel=(dst,cx,center,w,h,r,yy,depth,bevel,col,mat='safeSteel')=>{
          const f=contour(cx,center,w-2*bevel,h-2*bevel,Math.max(.002,r-bevel),yy),
            a=contour(cx,center,w,h,r,yy+bevel),b=contour(cx,center,w,h,r,yy+depth-bevel),
            q=contour(cx,center,w-2*bevel,h-2*bevel,Math.max(.002,r-bevel),yy+depth);
          strip(dst,f,a,tint(col,1.10),mat);strip(dst,a,b,col,mat);strip(dst,b,q,tint(col,.83),mat);
          for(let i=0;i<f.length;i++){dst.quad(f[i],f[(i+1)%f.length],[cx,yy,center],[cx,yy,center],col,mat);dst.quad(q[(i+1)%q.length],q[i],[cx,yy+depth,center],[cx,yy+depth,center],tint(col,.85),mat)}
        };
        const flangeA=contour(x,cz,W+.064,H+.065,.035,front-.002),
              flangeB=contour(x,cz,W+.036,H+.038,.027,front-.018),
              flangeI=contour(x,cz,W-.058,H-.058,.015,front-.018),
              recess=contour(x,cz,W-.072,H-.072,.013,front+.015),
              back=contour(x,cz,W-.072,H-.072,.013,y+D/2-.043);
        strip(m,flangeA,flangeB,rim);strip(m,flangeB,flangeI,gunmetal);strip(m,flangeI,recess,rim);strip(m,recess,back,inner);
        roundPanel(m,x,cz,W-.077,H-.077,.013,y+D/2-.046,.021,.004,inner);
        box(0,0,z+.048,W-.10,D-.06,.009,[48,42,38],'fabric');
        box(0,-.005,z+.296,W-.105,D-.082,.013,gunmetal,'safeSteel');
        box(0,-D/2+.041,z+.293,W-.104,.027,.024,rim,'safeSteel');
        const leaf=new Mesh(),hx=x-W/2+.031,hy=front+.012,doorW=W-.081,doorH=H-.081,cx=hx+doorW/2,
          angle=-(o.openAmount??(o.open?1:0))*2.05,co=Math.cos(angle),si=Math.sin(angle);
        roundPanel(leaf,cx,cz,doorW,doorH,.021,hy-.044,.072,.008,graphite);
        roundPanel(leaf,cx,cz,doorW-.026,doorH-.026,.016,hy-.049,.012,.003,gunmetal);
        // inset electronic keypad with a glass display and rounded tactile keys
        const kx=cx+.128,kz=cz+.036,ky=hy-.063;
        roundPanel(leaf,kx,kz,.193,.253,.022,ky-.013,.021,.006,black);
        roundPanel(leaf,kx,kz+.087,.15,.043,.008,ky-.017,.008,.002,[31,55,48],'safeSteel');
        
        const font=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001010010010','111101111101111','111101111001111'];
        function digits(n,xx,zz,depth=ky-.029,unit=.0039,color=white){
          if(n===10||n===11){leaf.box(xx,ky-.028,zz,.012,.001,.005,n===10?[194,97,87]:[94,173,117],'safeSteel');return}
          const bits=font[n];for(let row=0;row<5;row++)for(let col=0;col<3;col++)if(bits[row*3+col]==='1')leaf.box(xx+(1-col)*unit,depth,zz+(2-row)*unit,unit*.90,.001,unit*.90,color,'safeSteel');
        }
        for(let i=0;i<4;i++){const val=(o.safeEntry||'')[i],xx=kx+.052-i*.035,col=o.safeFeedback==='wrong'?[211,76,63]:[119,210,146];if(val!==undefined)digits(Number(val),xx,kz+.087,ky-.021,.0032,col);else leaf.box(xx,ky-.021,kz+.084,.015,.002,.003,col,'safeSteel');}
        for(let row=0;row<4;row++)for(let col=0;col<3;col++){
          const xx=kx+(1-col)*.047,zz=kz+.046-row*.042,n=row===3?[10,0,11][col]:row*3+col+1;
          roundPanel(leaf,xx,zz,.038,.034,.006,ky-.026,.012,.003,o.safeHover?.row===row&&o.safeHover?.col===col?[110,151,133]:[83,89,91]);digits(n,xx,zz-.002);
        }
        // Raised circular escutcheon and beveled ergonomic lever.
        const handleX=cx-.125,handleZ=cz-.032,handleY=hy-.061,handle=new Mesh();
        handle.lathe(handleX,handleY,[[0,.048],[.01,.053],[.023,.048],[.027,.025],[.052,.025],[.054,0]],brushed,'chrome',32);
        for(let i=0;i<handle.vertices.length;i+=12){const v=handle.vertices;leaf.vertices.push(v[i],handleY-v[i+2],handleZ+(v[i+1]-handleY),v[i+3],-v[i+5],v[i+4],...v.slice(i+6,i+12))}
        roundPanel(leaf,handleX-.057,handleZ,.182,.039,.018,handleY-.061,.028,.009,brushed,'chrome');
        // Smooth cylindrical hinge sleeves and moving bolt ends.
        for(const dz of [.116,H-.116])turn(-W/2+.027,front-y-.013,[[z+dz-.044,.014],[z+dz-.040,.025],[z+dz+.04,.025],[z+dz+.044,.014]],rim,'safeSteel',24);
        for(const dz of [.105,H/2,H-.105]){const bolt=new Mesh();bolt.lathe(cx+doorW/2,hy+.019,[[0,.021],[.008,.024],[(o.openAmount??(o.open?1:0))*.037+.015,.024],[(o.openAmount??(o.open?1:0))*.037+.018,0]],brushed,'chrome',20);
          for(let i=0;i<bolt.vertices.length;i+=12){let v=bolt.vertices;leaf.vertices.push(cx+doorW/2+v[i+2],v[i+1],z+dz-(v[i]-(cx+doorW/2)),v[i+5],v[i+4],-v[i+3],...v.slice(i+6,i+12))}}
        for(let i=0;i<leaf.vertices.length;i+=12){const v=leaf.vertices,dx=v[i]-hx,dy=v[i+1]-hy,nx=v[i+3],ny=v[i+4];m.vertices.push(hx+dx*co-dy*si,hy+dx*si+dy*co,v[i+2],nx*co-ny*si,nx*si+ny*co,...v.slice(i+5,i+12))}
        break;
      }
      case 'jewelryBox': {
        // Small antique jewelry casket: mahogany shell, hinged lid and recessed velvet compartments.
        const z=o.baseZ||0,W=.36,D=.255,H=.103,T=.016,walnut=[82,39,27],border=[135,72,38],velvet=[61,22,30],gold=[185,138,66];
        box(0,0,z,W,D,.015,walnut);box(0,0,z+.015,W+.014,D+.012,.009,border);
        box(0,0,z+.024,W-.008,D-.008,.012,walnut);box(0,0,z+.036,W-2*T,D-2*T,.005,velvet,'fabric');
        for(const side of [-1,1]){
          box(side*(W/2-T/2),0,z+.024,T,D,H-.024,walnut);
          box(0,side*(D/2-T/2),z+.024,W,T,H-.024,walnut);
          box(side*(W/2-.002),0,z+.082,.006,D,.014,border);
          box(0,side*(D/2-.002),z+.082,W,.006,.014,border);
          for(const j of [-1,1])box(side*(W/2-.022),j*(D/2-.022),z,.026,.026,.008,gold,'metal');
        }
        // A larger flat compartment and a smaller velvet ring section.
        box(.061,0,z+.041,.012,D-.037,.032,velvet,'fabric');
        for(let i=0;i<4;i++)box(.112,-.078+i*.051,z+.041,.083,.019,.014,velvet,'fabric');
        box(0,-D/2-.006,z+.046,.051,.012,.041,gold,'metal');
        box(0,-D/2-.014,z+.056,.011,.003,.016,[64,43,27],'metal');
        for(const dx of [-.102,.102])box(dx,D/2-.003,z+H-.012,.044,.022,.014,gold,'metal');
        const lid=new Mesh(),hy=y+D/2-T/2,hz=z+H,angle=-(o.openAmount??(o.open?1:0))*1.92,c=Math.cos(angle),sn=Math.sin(angle);
        lid.box(x,y,hz,W+.012,D+.014,.023,walnut);
        lid.box(x,y,hz+.022,W-.018,D-.018,.011,border);
        lid.box(x,y,hz+.033,W-.052,D-.052,.005,[102,52,32]);
        lid.box(x,y,hz-.005,W-.044,D-.044,.005,velvet,'fabric');
        for(const side of [-1,1]){lid.box(x+side*(W/2-.023),y,hz+.036,.010,D-.047,.002,gold,'metal');lid.box(x,y+side*(D/2-.023),hz+.036,W-.038,.010,.002,gold,'metal');}
        lid.box(x,y-D/2-.009,hz-.009,.045,.009,.017,gold,'metal');
        for(let i=0;i<lid.vertices.length;i+=12){const v=lid.vertices,dy=v[i+1]-hy,dz=v[i+2]-hz,ny=v[i+4],nz=v[i+5];m.vertices.push(v[i],hy+dy*c-dz*sn,hz+dy*sn+dz*c,v[i+3],ny*c-nz*sn,ny*sn+nz*c,...v.slice(i+6,i+12));}
        break;
      }
      case 'cabinet':
      case 'cupboard': {
        // Fitted antique framed doors, recessed panels, real open shelves.
        const base=[78,43,28],face=[99,57,37],edge=[116,70,46],panel=[80,43,27];
        const tall=type==='cupboard',W=tall?1.16:1.06,H=tall?1.95:1.28,D=tall?.51:.47,half=W/2,wall=.047,dx=(W-1.06)/2,dy=(D-.47)/2,dz=H-1.28;
        box(0,.207+dy,.075,W,.05,H-.12,base);
        for(const side of [-1,1]){
          box(side*(half-wall/2),0,.115,wall,D,H-.17,face);
          box(side*(.502+dx),-.234-dy,.12,.052,.039,H-.19,edge);
          box(side*(.502+dx),.12,.12,.026,.043,H-.20,base);
          for(const d of [-.164,.164])box(side*(.448+dx),d,.01,.116,.10,.102,base);
        }
        box(0,0,.089,W,D-.01,.064,base);box(0,-.011,.136,W-.085,D-.08,.041,face);
        for(const z of tall?[.72,1.30]:[.704]){
          box(0,0,z,W-.094,D-.075,.045,face);box(0,-.21-dy,z,W-.094,.035,.045,edge);
        }
        box(0,0,1.194+dz,W,D,.032,base);
        box(0,0,1.221+dz,W+.042,D+.035,.025,edge);box(0,0,1.246+dz,W+.056,D+.047,.034,face);
        box(0,-.237-dy,1.167+dz,W-.018,.043,.029,edge);
        const angle=(o.openAmount??(o.open?1:0)),ease=angle*angle*(3-2*angle);
        for(const side of [-1,1]){
          const door=new Mesh(),cx=x+side*(.245+dx/2),front=y-.249-dy,bottom=.156,height=1.022+dz,width=.484+dx,hw=width/2;
          // Stiles and rails form a genuine panel frame; inset panel is the same on both sides.
          door.box(cx,front+.021,bottom,width,.043,height,base);
          for(const q of [-1,1]){
            door.box(cx+q*(hw-.023),front-.004,bottom,.046,.019,height,edge);
            door.box(cx,front-.004,q<0?bottom:bottom+height-.054,width-.089,.019,.054,edge);
          }
          const ring=(w,h,wi,hi,z,yOuter,yInner)=>{
            const corners=(w,h,y0)=>[[cx-w/2,y0,z-h/2],[cx+w/2,y0,z-h/2],[cx+w/2,y0,z+h/2],[cx-w/2,y0,z+h/2]];
            const a=corners(w,h,yOuter),b=corners(wi,hi,yInner);
            for(let k=0;k<4;k++)door.quad(a[k],a[(k+1)%4],b[(k+1)%4],b[k],face,'solidWood',.065,.48);
          };
          const pz=bottom+height/2;
          if(tall){
            door.box(cx,front-.004,pz-.032,width-.089,.019,.064,edge);
            for(const sign of [-1,1]){
              const ph=(height-.172)/2,zc=pz+sign*(ph/2+.032);
              ring(width-.092,ph,width-.139,ph-.047,zc,front-.014,front-.003);
              door.box(cx,front+.001,zc-(ph-.047)/2,width-.139,.012,ph-.047,panel);
            }
          }else{
            ring(width-.092,height-.108,width-.139,height-.155,pz,front-.014,front-.003);
            door.box(cx,front+.001,bottom+.077,width-.139,.012,height-.155,panel);
          }
          // Small brass escutcheon, round feet and arched pull, positioned by the meeting edge.
          const hx=x+side*.072,hz=tall?1.03:bottom+height*.68;
          door.box(hx,front-.012,hz-.062,.032,.015,.124,[133,93,48],'metal');
          for(const q of [-1,1])door.lathe(hx,front-.025,[[hz+q*.039-.012,.016],[hz+q*.039+.006,.017],[hz+q*.039+.014,.012]],brass,'metal',16);
          for(let k=0;k<12;k++){const t=(k+.5)/12;door.box(hx,front-.030-.023*Math.sin(t*Math.PI),hz-.043+t*.086,.018,.020,.010,brass,'metal');}
          const hinge=x+side*(.488+dx);
          for(const z of [bottom+.13,bottom+height-.17]){
            door.box(hinge,front+.023,z,.025,.028,.056,[105,82,49],'metal');
            door.lathe(hinge,front+.008,[[z,.013],[z+.056,.013]],brass,'metal',12);
          }
          rotateMesh(m,door,hinge,front+.022,side*ease*1.49);
        }
        break;
      }
      case 'bookshelf': {
        const shelf=type==='bookshelf',width=1.20,height=shelf?2.17:type==='cabinet'?1.28:2.00;
        box(0,.18,0,width,.10,height,wood);box(0,0,.03,width+.06,.47,.14,darkWood);
        for(const side of [-1,1])box(side*.57,0,.14,.065,.46,height-.24,wood);
        box(0,0,height-.09,width+.09,.50,.11,trim);box(0,0,height-.125,width,.47,.04,darkWood);
        if(!shelf){
          if(o.open){box(0,.03,.15,width-.10,.38,.05,trim);box(0,.03,height*.55,width-.10,.37,.045,trim);for(const side of [-1,1])box(side*.57,-.46,.14,.06,.48,height-.29,wood);break}
          for(const side of [-1,1]){
            box(side*.288,-.23,.14,.52,.06,height-.29,wood);
            box(side*.278,-.267,.25,.41,.03,height-.57,tint(wood,.78));
            box(side*.076,-.30,1.04,.023,.041,.10,brass,'metal');
          }
          break;
        }
        const spines=[[102,58,43],[80,93,79],[60,67,76],[132,99,63],[105,66,60],[77,63,50]];
        for(let i=0;i<5;i++){
          const z=.15+i*.383;
          box(0,0,z,1.13,.46,.048,trim);
          let left=-.53;
          for(let j=0;j<12&&left<.45;j++){
            const a=noise(j+seed,i),b=noise(j,i+seed),width=.049+a*.072,height=.18+b*.133;
            const bx=left+width/2,by=-.137+a*.09,col=spines[(j+i+seed)%spines.length];
            box(bx,by,z+.048,width,.19,height,col,'fabric');
            box(bx,by+.005,z+.057,width*.70,.17,height-.024,[155,140,113],'paperBook');
            box(bx,by-.099,z+.075+height*.64,width*.83,.009,.016,brass,'metal');
            left+=width+.012+b*.010;
          }
        }
        break;
      }
      case 'wardrobe': {
        const width=1.24,height=2.07,amount=o.wardrobeDoor??0;
        box(0,.198,.05,width,.055,height-.09,wood);
        for(const s of [-1,1])box(s*.596,0,.13,.048,.46,height-.24,wood);
        box(0,0,.06,width+.045,.49,.11,darkWood);box(0,0,.17,width-.08,.42,.04,wood);
        box(0,0,height-.105,width+.09,.52,.105,trim);
        // Center divider stops just short of the doors, leaving a real sightline through their seam.
        box(0,.042,.19,.033,.347,height-.33,darkWood);
        // Two rounded clothes rails, high above the standing/crouching bay.
        for(const s of [-1,1]){
          box(s*.30,0,1.83,.56,.027,.027,brass,'metal');
          for(const k of [-1,1])box(s*.30+k*.253,0,1.808,.04,.06,.075,brass,'metal');
        }
        const palette=[[84,75,65],[116,89,70],[90,106,107],[105,71,76],[147,131,106],[63,78,74]],variant=(seed+(o.wardrobeSeed||0))|0;
        const count=2+Math.floor(noise(variant,27)*3);
        const garment=(gx,j,short=false)=>{
          const col=palette[Math.floor(noise(variant+j*7,53)*palette.length)%palette.length],len=short?.44:.66+noise(j+variant,16)*.58,top=1.755,hem=top-len,depth=.31;
          // A simple wire hook, sloping hanger and draped garment with thickness and folds.
          turn(gx,0,[[1.77,.009],[1.825,.009],[1.854,.012]],brass,'metal',8);
          const cross=(a,b,z1,z2,c)=>m.quad([x+gx-.012,y+a,z1],[x+gx+.012,y+a,z1],[x+gx+.012,y+b,z2],[x+gx-.012,y+b,z2],c,'solidWood',.03,.15);
          cross(0,-.16,1.78,1.70,trim);cross(0,.16,1.78,1.70,trim);
          for(let k=0;k<7;k++){const a=-depth/2+k*depth/7,b=a+depth/7,fold=Math.sin(k*1.8+j)*.014,next=Math.sin((k+1)*1.8+j)*.014;
            const lo=hem+.024*Math.cos(k*1.75+j),hi=hem+.024*Math.cos((k+1)*1.75+j),shoulder=top-.11*Math.abs(a)/(depth/2),shoulder2=top-.11*Math.abs(b)/(depth/2);
            m.quad([x+gx+fold,y+a,lo],[x+gx+next,y+b,hi],[x+gx+next,y+b,shoulder2],[x+gx+fold,y+a,shoulder],tint(col,.84+.15*Math.cos(k*1.8)),'fabric',b-a,len);
            m.quad([x+gx+fold-.024,y+a,lo],[x+gx+fold-.024,y+a,shoulder],[x+gx+next-.024,y+b,shoulder2],[x+gx+next-.024,y+b,hi],tint(col,.76),'fabric',b-a,len);
          }
          // Side sleeve folds and cuff, shaped rather than a solid rectangular block.
          box(gx,-.165,top-.36,.043,.045,.19,tint(col,.88),'fabric');box(gx,.165,top-.34,.041,.044,.17,col,'fabric');
        };
        for(let j=0;j<count;j++)garment(-.50+j*.39/(count-1),j);
        // A shorter item at the far side of the other compartment leaves the peek bay clear.
        if(noise(variant,93)>.55)garment(.49,6,true);
        for(const side of [-1,1]){
          const door=new Mesh(),cx=x+side*.305,hinge=x+side*.585,front=y-.242,angle=side*(o.wardrobeDoors?.[side<0?0:1]??amount)*1.60;
          door.box(cx,front,.16,.558,.055,1.79,wood,'solidWood');
          door.box(cx,front-.032,.25,.446,.019,1.56,tint(wood,.78),'solidWood');
          for(const s of [-1,1])door.box(cx+s*.229,front-.035,.23,.018,.018,1.61,trim,'solidWood');
          door.box(x+side*.073,front-.063,1.03,.025,.043,.11,brass,'metal');
          rotateMesh(m,door,hinge,front,angle);
        }
        break;
      }
      case 'bed': {
        legs(.63,.86,.33);box(0,0,.24,1.52,2.04,.20,wood);
        box(0,.97,.25,1.55,.12,.95,darkWood);box(0,1.015,.63,1.45,.06,.48,trim);
        box(0,0,.43,1.42,1.91,.20,[147,139,118],'fabric');
        box(0,-.27,.62,1.45,1.34,.09,[104,72,77],'fabric');
        box(0,-.95,.37,1.45,.045,.34,[96,62,66],'fabric');
        for(const side of [-1,1])box(side*.34,.66,.64,.61,.43,.13,[163,152,126],'fabric');
        break;
      }
      case 'nightstand': {
        const count=o.drawerCount||2,step=.185,base=.15,top=base+count*step;
        // A hollow timber cabinet: sides, back, top, base and runner rails only.
        legs(.205,.19,.18);box(0,0,base-.035,.53,.49,.035,darkWood);
        box(0,.223,base,.53,.044,top-base,wood);for(const s of [-1,1]){
          box(s*.247,0,base,.036,.49,top-base,wood);
          box(s*.247,-.242,base,.045,.032,top-base,trim);
        }
        box(0,0,top,.56,.53,.065,trim);
        for(let i=0;i<count;i++){
          const z=base+(count-1-i)*step,amount=o.drawerOpens?.[i]??0,pull=.34*amount,front=-.25-pull,center=front+.214;
          // Thin rails keep the open recess dark and visibly deep with no false front wall.
          box(0,0,z,.455,.47,.023,darkWood);
          for(const s of [-1,1])box(s*.214,0,z+.023,.024,.43,.027,wood);
          // Drawer is an open-top tray, not a solid block: floor, side walls, rear and face.
          box(0,center,z+.035,.422,.426,.027,wood);
          for(const s of [-1,1])box(s*.201,center,z+.062,.022,.426,.102,wood);
          box(0,front+.414,z+.062,.422,.023,.102,wood);
          box(0,front,z+.025,.445,.035,.151,darkWood);
          box(0,front-.019,z+.041,.406,.012,.119,tint(wood,.87));
          // Real stand-off handle and two small attachment points.
          for(const s of [-1,1])box(s*.041,front-.043,z+.086,.026,.036,.027,brass,'metal');
          box(0,front-.067,z+.084,.115,.025,.030,brass,'metal');
          // Decorative junk rides the tray; no pickup label or collectible shimmer.
          if(amount>.03){const junk=o.drawerJunk?.[i],jz=z+.063;
            junkCluster(m,junk,x,y+center-.025,jz,1,(seed||0)+i*97);
          }
        }
        break;
      }
      case 'coffeeTable': {
        if(o.rug){
          const border=(w,d,z,c)=>m.quad([x-w,y-d,z],[x+w,y-d,z],[x+w,y+d,z],[x-w,y+d,z],c,'fabric',w*2,d*2);
          border(1.63,.92,.005,[107,47,41]);border(1.55,.84,.007,[157,119,70]);border(1.51,.80,.009,[58,77,74]);
          border(1.41,.70,.011,[129,86,52]);border(1.38,.67,.013,[91,40,37]);
          for(const side of [-1,1])for(let i=-8;i<=8;i++){
            const u=x+i*.154,v=y+side*.577;
            m.quad([u-.047,v,.015],[u,v-.047,.015],[u+.047,v,.015],[u,v+.047,.015],[161,116,71],'fabric');
          }
        }
        legs(.44,.24,.44);box(0,0,.40,1.10,.60,.08,darkWood);box(0,0,.48,1.21,.68,.055,trim);
        break;
      }
      case 'chair':
      case 'settee': {
        const sofa=type==='settee',w=sofa?1.86:.49,d=sofa?.80:.46,c=sofa?[116,72,66]:[108,82,57];
        legs(w*.42,d*.44,.46);box(0,0,.42,w,d,.11,wood);
        box(0,-.008,.51,w*.94,d*.88,.09,c,'fabric');
        box(0,d*.42,.53,w,.09,sofa?.55:.58,darkWood);
        box(0,d*.35,.62,w*.89,.094,.39,c,'fabric');
        if(sofa)for(const s of [-1,1])box(s*w*.47,0,.52,.12,d,.28,tint(c,.86),'fabric');
        break;
      }
      case 'desk': {
        const w=1.33,d=.57,count=o.drawerCount||2,columns=count===4?2:count,rows=count===4?2:1,spacing=1.18/columns,base=.675-(rows-1)*.185;
        legs(w*.42,d*.36,.83);
        // Hollow carcass with tabletop, undermount rails, outer sides and back.
        box(0,0,.85,w,d,.085,trim);box(0,0,.825,w-.025,d-.024,.025,darkWood);
        box(0,.245,base,1.22,.035,.15+(rows-1)*.185,wood);
        for(let i=0;i<=columns;i++){const xx=-.59+i*spacing;box(xx,0,base,.026,.51,.15+(rows-1)*.185,wood);}
        for(let i=0;i<count;i++){
          const xx=(i%columns-(columns-1)/2)*spacing,z=.675-Math.floor(i/columns)*.185,amount=o.drawerOpens?.[i]??0,pull=.34*amount,front=-.25-pull,center=front+.214,tw=spacing-.055;
          // Slim runners and recess base; the open tray has real sides, bottom and rear.
          box(xx,0,z,spacing-.035,.49,.023,darkWood);
          for(const side of [-1,1]){box(xx+side*(tw/2-.008),0,z+.023,.019,.46,.025,wood);
            box(xx+side*(tw/2-.010),center,z+.060,.020,.426,.105,wood);}
          box(xx,center,z+.035,tw,.426,.025,wood);
          box(xx,front+.414,z+.060,tw,.022,.105,wood);
          box(xx,front,z+.025,spacing-.021,.035,.151,darkWood);
          box(xx,front-.019,z+.041,spacing-.060,.012,.119,tint(wood,.87));
          for(const side of [-1,1])box(xx+side*.041,front-.043,z+.086,.026,.036,.027,brass,'metal');
          box(xx,front-.067,z+.084,.115,.025,.030,brass,'metal');
          if(amount>.03){const junk=o.drawerJunk?.[i],jz=z+.063;
            junkCluster(m,junk,x+xx,y+center-.025,jz,1,(seed||0)+i*97);
          }
        }
        if(!o.hasDocumentTray){box(.27,.11,.95,.15,.20,.032,[73,94,81],'fabric');box(.27,.11,.976,.138,.19,.017,[145,133,105],'paperBook');}break;
      }
      case 'table':
      case 'piano': {
        const piano=type==='piano',desk=type==='desk',w=piano?1.61:desk?1.33:1.55,d=desk?.57:.69;
        const c=piano?[44,28,25]:wood;
        legs(w*.42,d*.36,.83);box(0,0,.69,w*.91,d*.89,.19,c);
        box(0,0,.85,w,d,.11,piano?c:trim);
        box(0,0,.82,w-.025,d-.024,.026,darkWood);
        if(piano){
          box(0,.12,.96,w,.42,.31,c);box(0,.12,1.27,w+.04,.47,.04,darkWood);
          for(let i=0;i<34;i++){
            box(-.68+i*.041,-.243,.96,.039,.133,.027,[171,158,133],'stone');
            if(i%7!==2&&i%7!==6)box(-.66+i*.041,-.21,.986,.024,.078,.018,[27,24,24]);
          }
        }
        break;
      }
      case 'crate': {
        // Antique household storage box, a much lower, finer piece than a cargo crate or trunk.
        const walnut=[79,54,40],panel=[98,67,47],rail=[117,83,57],ironBrass=[143,112,55],w=.86,d=.62,h=.49,th=.041;
        // Complete hollow shell, consistently visible in both states.
        box(0,0,.025,w,d,.052,walnut);
        box(0,0,.010,w+.03,d+.03,.047,rail);
        box(0,-d/2+th/2,.077,w,th,h-.077,walnut);
        box(0,d/2-th/2,.077,w,th,h-.077,walnut);
        for(const side of [-1,1])box(side*(w/2-th/2),0,.077,th,d-2*th,h-.077,walnut);
        // Inset panels surrounded by restrained moulding, rather than oversized shipping slats.
        box(0,-d/2-.006,.145,w-.14,.013,.266,panel);
        for(const side of [-1,1]){
          box(side*(w/2-.046),-d/2-.012,.095,.042,.025,.352,rail);
          box(side*(w/2+.006),0,.145,.013,d-.14,.266,panel);
          box(side*(w/2+.014),0,.104,.022,d-.04,.026,rail);
          box(side*(w/2+.014),0,.418,.022,d-.04,.026,rail);
          for(const dy of [-.12,.12])box(side*(w/2+.022),dy,.260,.028,.048,.055,ironBrass,'metal');
          box(side*(w/2+.043),0,.278,.024,.245,.026,ironBrass,'metal');
        }
        box(0,-d/2-.015,.104,w-.035,.027,.025,rail);
        box(0,-d/2-.015,.421,w-.035,.027,.025,rail);
        // Rectangular escutcheon with a simple antique hasp.
        box(0,-d/2-.030,.367,.091,.021,.082,ironBrass,'metal');
        box(0,-d/2-.044,.384,.019,.012,.027,[43,34,25],'metal');
        // Rigid lid follows its real rear hinge through an 85-degree swing.
        const lid=new Mesh(),angle=-(o.openAmount??(o.open?1:0))*1.48,c=Math.cos(angle),sn=Math.sin(angle),hy=y+d/2-.014,hz=h;
        lid.box(x,y,h,w+.046,d+.046,.052,rail);
        lid.box(x,y,h+.052,w-.063,d-.063,.019,panel);
        for(const side of [-1,1]){
          lid.box(x+side*(w/2-.045),y,h+.058,.022,d-.06,.016,walnut);
          lid.box(x,y+side*(d/2-.045),h+.058,w-.08,.022,.016,walnut);
          box(side*.25,d/2-.012,h-.038,.085,.035,.046,ironBrass,'metal');
        }
        lid.box(x,y-d/2-.025,h-.012,.055,.025,.057,ironBrass,'metal');
        for(let i=0;i<lid.vertices.length;i+=12){
          const v=lid.vertices,dy=v[i+1]-hy,dz=v[i+2]-hz,ny=v[i+4],nz=v[i+5];
          m.vertices.push(v[i],hy+dy*c-dz*sn,hz+dy*sn+dz*c,v[i+3],ny*c-nz*sn,ny*sn+nz*c,...v.slice(i+6,i+12));
        }
        // Noncollectible household junk rests on the actual box floor.
        if(o.open)junkCluster(m,o.boxJunk,x,y,.075,1.25,seed||0);
        break;
      }
      case 'trunk': {
        // Victorian travel trunk: curved lid, aged leather, blackened corner
        // irons and two brass buckles, distinct from the domestic wooden box.
        const seal=o.sealId,w=.88,d=.62,h=.48,t=.045,
          theme={
            hollow:{wood:[55,32,23],lining:[63,24,36],trim:[127,94,49],metal:[205,160,75]},
            whisper:{wood:[60,64,71],lining:[55,58,78],trim:[103,109,118],metal:[183,199,209]},
            watcher:{wood:[25,43,55],lining:[36,64,80],trim:[88,111,127],metal:[183,203,218]},
            mimic:{wood:[76,39,30],lining:[47,68,47],trim:[136,98,50],metal:[201,153,76]},
            crawler:{wood:[34,40,31],lining:[43,62,34],trim:[101,95,63],metal:[179,151,86]},
            drifter:{wood:[39,64,62],lining:[55,85,80],trim:[97,115,99],metal:[172,198,177]},
            rattle:{wood:[56,53,48],lining:[88,72,62],trim:[112,103,89],metal:[199,182,151]},
            ember:{wood:[78,31,24],lining:[82,31,24],trim:[155,89,48],metal:[231,165,77]}
          }[seal],
          hide=theme?.wood||[96,55,43],inside=theme?.lining||[113,98,73],strap=seal?[82,49,26]:[48,35,30],iron=theme?.trim||[52,51,48],br=theme?.metal||[154,119,54],surfaceMat=seal?'solidWood':'leather';
        box(0,0,.022,w,d,.056,hide,surfaceMat);
        box(0,0,.075,w-.07,d-.07,.016,inside,'fabric');
        for(const side of [-1,1]){
          box(0,side*(d/2-t/2),.078,w,t,h-.078,hide,surfaceMat);
          box(side*(w/2-t/2),0,.078,t,d-2*t,h-.078,hide,surfaceMat);
          box(0,side*(d/2-t-.003),.092,w-.10,.007,h-.101,inside,'fabric');
          box(side*(w/2-t-.003),0,.092,.007,d-.11,h-.101,inside,'fabric');
          // Protective rim and small corner irons around a leather covered body.
          box(0,side*(d/2+.006),.032,w+.028,.029,.045,iron,'metal');
          box(0,side*(d/2+.006),h-.036,w+.028,.029,.035,iron,'metal');
          box(side*(w/2+.006),0,.032,.029,d+.026,.045,iron,'metal');
          box(side*(w/2+.006),0,h-.036,.029,d+.026,.035,iron,'metal');
          for(const at of [-1,1]){
            box(side*(w/2-.042),at*(d/2+.010),.079,.081,.034,h-.115,iron,'metal');
            box(side*(w/2+.010),at*(d/2-.042),.079,.034,.081,h-.115,iron,'metal');
            for(const z of [.12,.255,.395]){
              box(side*(w/2-.041),at*(d/2+.030),z,.018,.012,.018,br,'metal');
              box(side*(w/2+.030),at*(d/2-.041),z,.012,.018,.018,br,'metal');
            }
          }
          // Side carry handle, shaped as a U mounted on iron plates.
          for(const dy of [-.105,.105]){box(side*(w/2+.020),dy,.235,.035,.062,.068,iron,'metal');box(side*(w/2+.055),dy,.255,.060,.028,.032,strap,'leather');}
          box(side*(w/2+.079),0,.247,.035,.23,.045,strap,'leather');
          // Leather straps and paired buckles on the front.
          box(side*.24,-d/2-.008,.076,.092,.027,h-.076,strap,'leather');
          box(side*.24,-d/2-.033,h-.128,.112,.028,.092,br,'metal');
          box(side*.24,-d/2-.051,h-.112,.065,.009,.048,strap,'leather');
          box(side*.24,-d/2-.060,h-.110,.013,.014,.060,br,'metal');
          box(side*.25,d/2-.014,h-.028,.088,.030,.055,br,'metal');
        }
        if(seal){
          // Gilded corner feet, inlaid framed panels, and a central symbol lock.
          for(const dx of [-.37,.37])for(const dy of [-.23,.23])turn(dx,dy,[[.001,.047],[.009,.055],[.033,.052],[.051,.035],[.073,.047]],br,'antiqueBrass',24);
          for(const zz of [.075,h-.062])box(0,-d/2-.027,zz,w-.14,.016,.020,br,'antiqueBrass');
          for(const side of [-1,1]){
            const cx=x+side*.255;
            for(let j=0;j<16;j++){const t=j/15,a=t*Math.PI*2.5,rad=.068*(1-t)+.007,X=cx+Math.cos(a)*rad,Z=.245+Math.sin(a)*rad;
              const next=(j+1)/15,b=next*Math.PI*2.5,rr=.068*(1-next)+.007,Y=cx+Math.cos(b)*rr,WZ=.245+Math.sin(b)*rr;
              if(j<15){const dx=Y-X,dz=WZ-Z,L=Math.hypot(dx,dz)||1,off=.004;m.quad([X-dz/L*off,y-d/2-.066,Z+dx/L*off],[Y-dz/L*off,y-d/2-.066,WZ+dx/L*off],[Y+dz/L*off,y-d/2-.066,WZ-dx/L*off],[X+dz/L*off,y-d/2-.066,Z-dx/L*off],br,'antiqueBrass');}
            }
            for(const zz of [.12,.38])turn(side*.37,-d/2-.034,[[zz,.008],[zz+.006,.017],[zz+.012,.018],[zz+.019,.008]],br,'antiqueBrass',20);
          }
          // Physical brass escutcheon; unique glyph on its face, visible even
          // in low light without a floating label.
          sealMedallion(m,seal,x,y-d/2-.047,.265,.127,true);
          box(0,-d/2-.068,.112,.039,.014,.044,br,'antiqueBrass');
          box(0,-d/2-.077,.125,.012,.004,.018,[33,29,23],'safeSteel');
        }
        const lid=new Mesh(),w2=w+.030,d2=d+.025,segments=20;
        const p=(xx,t,inner=0)=>[x+xx,y-d2/2+d2*t,h+.026+.158*Math.sin(Math.PI*t)-inner];
        const surface=(x1,x2,t0,t1,offset,col,mat)=>lid.quad(p(x1,t0,offset),p(x2,t0,offset),p(x2,t1,offset),p(x1,t1,offset),col,mat,x2-x1,(t1-t0)*d2);
        for(let n=0;n<segments;n++){
          const t0=n/segments,t1=(n+1)/segments;
          surface(-w2/2,w2/2,t0,t1,0,hide,surfaceMat);
          lid.quad(p(w2/2-.035,t0,.026),p(-w2/2+.035,t0,.026),p(-w2/2+.035,t1,.026),p(w2/2-.035,t1,.026),inside,'fabric',w2-.070,(t1-t0)*d2);
          for(const side of [-1,1]){
            const xx=side*w2/2,a=p(xx,t0),b=p(xx,t1),baseA=[a[0],a[1],h],baseB=[b[0],b[1],h];
            lid.quad(...(side>0?[baseA,baseB,b,a]:[baseB,baseA,a,b]),hide,surfaceMat,(t1-t0)*d2,.16);
            const ix=side*(w2/2-.027);
            surface(Math.min(ix,xx),Math.max(ix,xx),t0,t1,-.004,iron,'metal');
            surface(side*.24-.044,side*.24+.044,t0,t1,-.008,strap,'leather');
            if(n%4===1){const riv=p(side*.24,t0,-.012);lid.box(riv[0],riv[1],riv[2],.018,.018,.008,br,'metal');}
          }
        }
        for(const side of [-1,1])lid.box(x,y+side*d2/2,h,w2,.030,.031,iron,'metal');
        for(const side of [-1,1])lid.box(x+side*.24,y-d2/2-.020,h-.012,.071,.025,.042,br,'metal');
        if(seal){
          // Ornamental raised rails follow the actual curved lid surface.
          for(let i=0;i<20;i++){const a=i/20,b=(i+1)/20;for(const dx of [-.395,.395])surface(dx-.012,dx+.012,a,b,-.012,br,'antiqueBrass');}
          for(const t of [.11,.89])surface(-.39,.39,t,t+.022,-.013,br,'antiqueBrass');
          const at=p(0,.49,-.011);sealMedallion(lid,seal,at[0],at[1],at[2],.102,false);
        }
        const ang=-(o.openAmount??(o.open?1:0))*1.07,c=Math.cos(ang),sn=Math.sin(ang),hy=y+d/2-.014,hz=h;
        for(let i=0;i<lid.vertices.length;i+=12){const v=lid.vertices,dy=v[i+1]-hy,dz=v[i+2]-hz,ny=v[i+4],nz=v[i+5];m.vertices.push(v[i],hy+dy*c-dz*sn,hz+dy*sn+dz*c,v[i+3],ny*c-nz*sn,ny*sn+nz*c,...v.slice(i+6,i+12));}
        break;
      }
      case 'tree':
        turn(0,0,[[0,.25],[.5,.22],[2.5,.17],[4.1,.09]],[71,52,40],'solidWood',10);
        for(let i=0;i<7;i++){const a=i*2.39;turn(Math.cos(a)*.9,Math.sin(a)*.83,[[2.4+(i%3)*.3,.10],[3.1+(i%3)*.3,.82],[4.0+(i%3)*.3,1.10],[5.1+(i%3)*.25,0]],[45,65,49],'organic',10)}
        break;
      case 'fireplace':
        for(const s of [-1,1])box(s*.53,0,0,.23,.48,1.20,[105,89,80],'stone');
        box(0,.20,0,1.19,.09,1.03,[53,44,40],'stone');
        box(0,0,1.04,1.38,.54,.22,[107,88,77],'stone');
        box(0,-.03,1.25,1.48,.63,.10,[139,117,101],'stone');
        box(0,-.12,0,1.37,.78,.11,[107,93,80],'stone');
        break;
      case 'vase':
        turn(0,0,[[0,.165],[.05,.185],[.14,.12],[.50,.118],[.53,.205],[.57,.205]],darkWood,'oak');
        turn(0,0,[[.57,.108],[.63,.14],[.72,.17],[.82,.136],[.90,.063],[.96,.061],[.98,.085],[1.01,.088],[1.013,.061]],
          [93,120,117],'tile',24);
        break;
      case 'statue':
        box(0,0,0,.48,.47,.13,[117,112,100],'stone');
        box(0,0,.13,.39,.37,.51,[101,95,86],'stone');
        box(0,0,.63,.45,.43,.096,[132,123,107],'stone');
        turn(0,0,[[.726,.15],[.80,.20],[1.02,.173],[1.23,.13],[1.41,.123],[1.55,.181],[1.66,.141],[1.69,.05]],
          [141,135,122],'stone',20,.72);
        turn(0,-.015,[[1.64,.053],[1.71,.063],[1.77,.083],[1.89,.091],[1.96,.056],[1.98,0]],
          [150,140,125],'stone',18,.87);
        break;
      case 'clock':
        box(0,0,0,.53,.34,.10,darkWood);
        box(0,0,.10,.45,.28,1.98,wood);box(0,-.15,.20,.34,.032,1.27,darkWood);
        box(0,-.175,.37,.018,.023,.97,brass,'metal');box(0,-.177,.37,.12,.027,.11,brass,'metal');
        box(0,-.154,1.58,.38,.036,.40,trim);
        clockFace(m,x,y-.179,1.78);
        box(0,0,2.06,.55,.35,.078,trim);
        break;
      case 'tub':{
        const porcelain=[198,205,197],inside=[139,158,153],chrome=[151,170,169];
        // Full-scale enamel bathtub, inset bowl and rolled lip.
        box(0,0,.10,1.65,.76,.38,porcelain,'plaster');box(0,0,.48,1.60,.70,.045,inside,'plaster');
        for(const s of [-1,1]){box(s*.84,0,.37,.11,.85,.23,porcelain,'plaster');box(0,s*.395,.37,1.78,.105,.23,porcelain,'plaster');box(s*.84,0,.60,.115,.88,.09,porcelain,'plaster');box(0,s*.405,.60,1.81,.10,.09,porcelain,'plaster');}
        legs(.66,.27,.12);turn(.65,.27,[[.55,.04],[.77,.04],[.80,.035]],chrome,'metal');box(.65,.19,.76,.065,.22,.06,chrome,'metal');
        // High curtain rod, rings and hanging cloth with deep repeating folds; curtain is the logical hide enclosure.
        box(0,-.40,2.02,1.86,.035,.035,chrome,'metal');for(const s of [-1,1])box(s*.91,0,2.02,.035,.80,.035,chrome,'metal');
        for(let k=0;k<34;k++){const u=-.91+k*.054,v=u+.055,dy=-.42+Math.sin(k*.91)*.065,ey=-.42+Math.sin((k+1)*.91)*.065;const c=tint([139,151,145],.76+.22*(1+Math.sin(k*.91))*.5);m.quad([x+u,y+dy,.58],[x+v,y+ey,.58],[x+v,y+ey,1.98],[x+u,y+dy,1.98],c,'fabric',.055,1.40);if(k%4===0)turn(u,-.4,[[1.98,.025],[2.04,.025]],chrome,'metal',9);}
        for(const s of [-1,1])for(let k=0;k<10;k++){const u=-.40+k*.08;m.quad([x+s*.91,y+u,.59],[x+s*.91,y+u+.08,.59],[x+s*.91,y+u+.08,1.98],[x+s*.91,y+u,1.98],tint([139,151,145],.74+.11*Math.sin(k)), 'fabric',.08,1.39);}
        break;}
      case 'toilet':{
        const enamel=[205,210,202];turn(0,-.03,[[0,.19],[.09,.24],[.25,.17],[.35,.27],[.42,.31],[.47,.29],[.48,.24],[.43,.22],[.32,.12],[.32,0]],enamel,'plaster',32,.82);
        box(0,.25,.49,.53,.24,.39,enamel,'plaster');box(0,.25,.88,.58,.27,.045,[216,218,208],'plaster');box(.21,.09,.76,.06,.06,.035,brass,'metal');
        turn(0,-.03,[[.48,.30],[.51,.30],[.54,.27],[.54,.22],[.51,.21]], [225,224,211],'plaster',32,.81);break;}
      case 'bathSink':{
        const enamel=[225,226,213],nickel=[180,190,192],cab=[76,91,86];
        turn(0,0,[[.01,.18],[.025,.21],[.045,.225],[.07,.221],[.10,.20],[.19,.155],[.44,.115],[.59,.12],[.66,.16],[.71,.20]],enamel,'porcelain',64);
        turn(0,-.02,[[.67,.26],[.70,.33],[.75,.38],[.80,.415],[.86,.432],[.895,.425],[.910,.406],[.914,.383],[.908,.363],[.889,.351],[.86,.33],[.815,.285],[.782,.22],[.767,.15],[.763,.06],[.763,0]],enamel,'porcelain',72,.66);
        turn(0,-.02,[[.764,.043],[.768,.044],[.772,.039],[.772,0]],[124,136,138],'chrome',32);
        turn(0,-.02,[[.773,.019],[.775,.019],[.775,0]],[39,43,42],'metal',24);
        turn(0,.20,[[.887,.048],[.898,.049],[.91,.043],[.92,.028],[.96,.026]],nickel,'chrome',40);
        // A rounded tubular gooseneck; smooth metal normals follow the curved pipe.
        const ringPoint=(t,a)=>{
          const q=1-t,cy=q*q*q*.20+3*q*q*t*.20+3*q*t*t*.035+t*t*t*.035,
            cz=q*q*q*.95+3*q*q*t*1.21+3*q*t*t*1.21+t*t*t*1.035,
            dy=3*q*q*(.20-.20)+6*q*t*(.035-.20)+3*t*t*(.035-.035),
            dz=3*q*q*(1.21-.95)+6*q*t*(1.21-1.21)+3*t*t*(1.035-1.21),
            l=Math.hypot(dy,dz)||1,n=[Math.cos(a),Math.sin(a)*dz/l,-Math.sin(a)*dy/l],r=.027;
          return {p:[x+r*n[0],y+cy+r*n[1],cz+r*n[2]],n};
        };
        for(let j=0;j<32;j++)for(let k=0;k<32;k++){
          const t=j/32,u=(j+1)/32,a=k*Math.PI/16,b=(k+1)*Math.PI/16;
          for(const [v,ang] of [[t,a],[t,b],[u,b],[t,a],[u,b],[u,a]]){const r=ringPoint(v,ang);m.vertex(r.p,r.n,nickel,[ang*.12,v],'chrome');}
        }
        turn(0,.035,[[1.014,.029],[1.025,.030],[1.049,.029]],nickel,'chrome',36);turn(0,.035,[[1.013,.021],[1.014,.021],[1.014,0]],[59,64,66],'metal',32);
        for(const s of [-1,1]){turn(s*.18,.16,[[.89,.048],[.905,.049],[.92,.031],[.96,.029],[.975,.071],[.992,.071],[1.008,.051]],nickel,'chrome',32);box(s*.18,.16,.978,.132,.035,.026,nickel,'chrome');}
        box(0,.278,1.17,.72,.07,.81,cab,'solidWood');for(const s of [-1,1])box(s*.335,.21,1.17,.05,.20,.81,cab,'solidWood');for(const z of [1.17,1.53,1.96])box(0,.21,z,.69,.18,.045,cab,'solidWood');
        const door=new Mesh();door.box(x,y+.095,1.18,.73,.05,.80,cab,'solidWood');door.box(x,y+.064,1.22,.65,.018,.72,[124,130,125],'chrome');door.quad([x-.311,y+.052,1.232],[x+.311,y+.052,1.232],[x+.311,y+.052,1.928],[x-.311,y+.052,1.928],[210,218,221],'mirror',.622,.696);door.box(x+.30,y+.035,1.46,.045,.055,.11,nickel,'metal');rotateMesh(m,door,x-.36,y+.09,-1.53*(o.openAmount??(o.open?1:0)));break;}

      case 'lantern':
        turn(0,0,[[.02,.15],[.05,.18],[.12,.09],[1.01,.025],[1.05,.19],[1.10,.17]],darkWood,'oak');
        candle(m,x,y,1.11,1.12);
        break;
      case 'chandelier': {
        turn(0,0,[[2.64,.12],[2.68,.13],[2.76,.054],[2.93,.045],[3.04,.086],[3.12,.035],[HEIGHT,.014]],brass,'metal',12);
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          for(let j=1;j<=9;j++){
            const d=j*.063;
            box(Math.cos(a)*d,Math.sin(a)*d,2.715+.12*(d/.57)**2,.082,.082,.047,brass,'metal');
          }
          candle(m,x+Math.cos(a)*.57,y+Math.sin(a)*.57,2.82,.85);
        }
        break;
      }
    }
  }

  function candle(mesh,x,y,z,scale) {
    mesh.lathe(x,y,[[z,.081*scale],[z+.034,.078*scale],[z+.062,.035*scale]],brass,'metal',12);
    mesh.lathe(x,y,[[z+.062,.030*scale],[z+.21*scale,.030*scale]],
      [171,150,108],'plaster',10);
    mesh.lathe(x,y,[[z+.21*scale,0],[z+.231*scale,.021*scale],[z+.273*scale,.018*scale],[z+.33*scale,0]],
      [255,160,65],'flame',9);
  }

  function clockFace(m,x,y,z) {
    const point=(a,r)=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,b=a+Math.PI/16;
      m.quad(point(a,.146),point(b,.146),point(b,.006),point(a,.006),[153,129,89],'metal');
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,p=point(a,.115);
      m.box(p[0],y-.006,p[2],.013,.01,.013,darkWood);
    }
    m.box(x+.04,y-.008,z,.075,.012,.012,darkWood);
    m.box(x,y-.008,z-.083,.013,.012,.083,darkWood);
  }

  function staircase(mesh,s,f) {
    const {x0,x1,y,width,dir,length,risers}=s,step=length/risers,rise=HEIGHT/risers,rail=width/2-.035;
    if(f===s.low){
      for(let i=0;i<risers;i++){
        const x=x0+dir*(i+.5)*step,z=(i+1)*rise;
        mesh.box(x,y,0,step+.002,width,z-.035,darkWood,'oak');
        mesh.box(x-dir*.012,y,z-.035,step+.028,width+.035,.035,trim,'oak');
        for(const side of [-1,1]){
          mesh.box(x,y+side*rail,z-.045,step+.005,.065,.07,wood,'oak');
          if(i%3===0||i===risers-1)mesh.lathe(x,y+side*rail,[[z,.044],[z+.12,.036],[z+.49,.024],[z+.98,.040],[z+1.02,.048]],wood,'oak',10);
        }
      }
      const corner=(u,side,off)=>[x0+dir*u,y+side*rail,u/length*HEIGHT+.99+off];
      for(const side of [-1,1])for(let i=0;i<risers;i++){
        const a=i*step,b=(i+1)*step,p=(u,l,z)=>{const q=corner(u,side,z);q[1]+=l;return q};
        for(const l of [-.043,.043])mesh.quad(p(a,l,-.045),p(b,l,-.045),p(b,l,.045),p(a,l,.045),trim,'oak',step,.09);
        mesh.quad(p(a,-.043,.045),p(b,-.043,.045),p(b,.043,.045),p(a,.043,.045),trim,'oak',step,.086);
      }
    }else{
      // Balustrade around the open top storey, leaving the high landing open.
      for(const side of [-1,1]){
        const yy=y+side*(width/2+.055);
        mesh.box((x0+x1)/2,yy,.015,length,.09,.07,wood,'oak');
        mesh.box((x0+x1)/2,yy,.99,length,.105,.105,trim,'oak');
        for(let i=0;i<=18;i++){
          const x=x0+dir*i*length/18;
          mesh.lathe(x,yy,[[.03,.043],[.12,.037],[.47,.024],[.93,.037],[1.01,.044]],wood,'oak',10);
        }
      }
      // The low end is guarded; only the high-end opening is walkable.
      mesh.box(x0,y,.99,.11,width+.15,.105,trim,'oak');
      for(let i=0;i<=5;i++)mesh.lathe(x0,y-width/2+i*width/5,[[.03,.045],[.14,.033],[.55,.024],[.99,.044]],wood,'oak',10);
    }
  }

  function curtain(mesh,spot) {
    const {x,y,inner}=spot.model;
    const cloth=Mansion.regionAt(spot.x,spot.y,spot.floor)==='bath'?[114,130,128]:[96,59,61],front=x+inner*.17,scale=(spot.model.halfWidth??.96)/.96;
    mesh.box(x,y,3.25,.082,2.03*scale,.08,brass,'metal');
    for(const side of [-1,1]){
      const start=side<0?-.96:.09;
      for(let i=0;i<17;i++){
        const a=(start+i*.87/17)*scale,b=(start+(i+1)*.87/17)*scale;
        const u=x+inner*Math.cos(i*Math.PI/3)*.067,v=x+inner*Math.cos((i+1)*Math.PI/3)*.067;
        const shade=.75+.22*(.5+.5*Math.cos(i*Math.PI/3));
        mesh.quad([u,y+a,.085],[v,y+b,.085],[v,y+b,3.22],[u,y+a,3.22],tint(cloth,shade),'fabric',b-a,3.13);
        mesh.quad([u,y+a,3.22],[v,y+b,3.22],[v,y+b,.085],[u,y+a,.085],tint(cloth,shade*.92),'fabric',b-a,3.13);
      }
      mesh.box(front,y+side*.57*scale,2.99,.14,.96*scale,.08,tint(cloth,1.1),'fabric');
    }
  }

  function facade(mesh,x,entrance=false){
    for(let tier=0;tier<3;tier++){
      const z=tier*HEIGHT,y=45.96,window=Mansion.windowAt(x+.5,45.5,tier)||Mansion.windowAt(x+.5,43.5,tier);
      if(entrance&&tier===0){mesh.box(x+.5,y,2.82,1,.22,HEIGHT-2.82,[122,115,103],'stone');}
      else if(window){
       mesh.box(x+.5,y,z,1,.24,1.15,[112,108,101],'stone');
       mesh.box(x+.5,y,z+3.0,1,.24,HEIGHT-3.0,[112,108,101],'stone');
       for(const side of [-1,1])mesh.box(x+.5+side*.43,y,z+1.15,.14,.24,1.85,[112,108,101],'stone');
       mesh.box(x+.5,y+.045,z+1.18,.73,.035,1.79,[37,54,72],tier?'glass':'stone');
       mesh.box(x+.5,y+.10,z+1.10,.89,.17,.09,[146,138,124],'stone');
       for(const side of [-1,1])mesh.box(x+.5+side*.405,y+.15,z+1.16,.07,.13,1.83,[146,138,124],'stone');
       mesh.box(x+.5,y+.15,z+2.99,.95,.14,.12,[146,138,124],'stone');
      }else mesh.box(x+.5,y,z,1,.24,HEIGHT,[112,108,101],'stone');
      if(tier||!entrance)mesh.box(x+.5,y+.125,z+.06,1,.20,.15,[133,125,110],'stone');
      if([2,7,18,28,39,44].includes(x)){mesh.box(x+.5,y+.22,z+.12,.34,.31,HEIGHT-.24,[139,132,119],'stone');mesh.box(x+.5,y+.25,z+.08,.52,.39,.21,[146,138,124],'stone');mesh.box(x+.5,y+.25,z+HEIGHT-.24,.52,.39,.24,[146,138,124],'stone');}
    }
    mesh.box(x+.5,46.04,HEIGHT*3-.10,1,.48,.25,[84,76,72],'stone');
    const roof=HEIGHT*3+1.7,base=HEIGHT*3+.05;
    mesh.quad([x,46.30,base],[x+1,46.30,base],[x+1,43.0,roof],[x,43.0,roof],[55,53,56],'stone',1,3.8);
  }
  function doorPanels(mesh,d,amount){
    const alongX=d.axis==='x',span=d.span,clear=span-.22,half=clear/2,baseAngle=alongX?0:Math.PI/2;
    const frame=new Mesh(),b=(u,v,z,w,dep,h,col,mat='solidWood')=>frame.box(d.x+u,d.y+v,z,w,dep,h,col,mat);
    b(0,0,2.72,span,.24,.16,trim);
    b(0,0,2.88,span,.65,HEIGHT-2.88,darkWood);
    for(const side of [-1,1]){b(side*(span/2-.055),0,0,.11,.25,2.78,darkWood);for(const off of [-.13,.13])b(side*(span/2-.055),off,0,.12,.06,2.82,trim)}
    rotateMesh(mesh,frame,d.x,d.y,baseAngle);
    const eased=amount*amount*(3-2*amount);
    for(const side of [-1,1]){
      const hingeX=d.x+side*half,leaf=new Mesh(),center=hingeX-side*half/2;
      const lb=(u,v,z,w,dep,h,c,m='solidWood')=>leaf.box(center+u,d.y+v,z,w,dep,h,c,m);
      // Leaves meet at the exact center; small overlapping rebate hides light through seam.
      lb(0,0,.012,half+.014,.09,2.707,wood,'oak');
      for(const face of [-1,1]){
       for(const [bottom,height] of [[.17,.85],[1.18,1.33]]){
        lb(0,face*.052,bottom,half*.78,.018,height,darkWood);
        lb(0,face*.067,bottom+.065,half*.65,.023,height-.13,trim,'oak');
       }
       lb(-side*(half/2-.075),face*.067,.91,.075,.028,.24,brass,'metal');
       lb(-side*(half/2-.075),face*.113,1.02,.115,.075,.06,brass,'metal');
      }
      for(const z of [.22,1.34,2.45])leaf.box(hingeX,d.y,z,.04,.13,.12,brass,'metal');
      const rotated=new Mesh();rotateMesh(rotated,leaf,hingeX,d.y,side*eased*Math.PI*.49);rotateMesh(mesh,rotated,d.x,d.y,baseAngle);
    }
  }
  function windowSash(mesh,o,opened,exterior=false){
    const {wallX:x,wallY:y,dx,dy}=o,cx=x+.5+dx*.5,cy=y+.5+dy*.5,side=exterior?-1:1;
    const p=(u,z,inset)=>[cx-(u-.5)*dy-dx*inset*side,exterior?46.115+inset*.4:cy+(u-.5)*dx-dy*inset*side,z];
    const top=u=>exterior?2.96:2.65+.43*Math.sqrt(Math.max(0,1-((u-.5)/.388)**2));
    const quad=(a,b,z0,z1,h0,h1,c,m,depth=.100)=>mesh.quad(p(b,z1,depth),p(a,z0,depth),p(a,h0,depth),p(b,h1,depth),c,m,b-a,(h0+h1-z0-z1)/2);
    const bar=(a,b,z0,z1,depth=.131)=>quad(a,b,z0,z0,z1,z1,darkWood,'solidWood',depth);
    const glass=[48,79,111],sill=1.23,split=2.65;
    // Arched glass panes are complete and continuous up to the arch springline.
    for(let k=0;k<24;k++){const a=.112+k*.776/24,b=a+.776/24;quad(a,b,split,split,top(a),top(b),glass,'glass',.103)}
    // Solid continuous crossbar supports the fixed upper arch; all bars end at the frame or sill.
    bar(.111,.889,split-.018,split+.022,.141);
    for(const u of [.30,.50,.70])bar(u-.014,u+.014,split,top(u),.144);
    if(!opened){
      quad(.112,.888,sill,sill,split,split,glass,'glass',.103);
      for(const u of [.30,.50,.70])bar(u-.014,u+.014,sill,split,.142);
      for(const z of [1.80,2.24])bar(.111,.889,z-.018,z+.019,.144);
    }else{
      quad(.112,.888,sill,sill,split,split,[12,21,32],'solidWood',.102);
      // Two inset casements swing into the room, retaining full-width supporting frames.
      for(const edge of [-1,1]){
       const hinge=edge<0?.112:.888,sign=-edge,width=.388,angle=.95;
       const wp=(u,z,depth)=>p(hinge+sign*u*Math.cos(angle),z,depth+u*Math.sin(angle));
       const sash=(a,b,lo,hi,c,mat,depth=.114)=>mesh.quad(wp(b,lo,depth),wp(a,lo,depth),wp(a,hi,depth),wp(b,hi,depth),c,mat,b-a,hi-lo);
       sash(.016,width-.016,sill+.025,split-.02,glass,'glass');
       for(const u of [0,width-.025,width*.5])sash(u,u+.025,sill,split,darkWood,'solidWood',.139);
       for(const z of [sill,1.80,2.24,split-.037])sash(0,width,z,z+.037,darkWood,'solidWood',.145);
      }
    }
  }
  // Collect sightlines once for both rendering passes. Keep the visible side of each wall
  // or closed door, plus a margin for projecting frames and moving leaves.
  function sightMask(x,y,f,motion){
    const stride=N+1, mask=new Uint16Array(stride*stride);
    for(let i=0;i<640;i++){
      const a=i*Math.PI/320,dx=Math.cos(a),dy=Math.sin(a),sx=dx<0?-1:1,sy=dy<0?-1:1;
      let u=Math.floor(x),v=Math.floor(y);
      const ax=1/Math.abs(dx),ay=1/Math.abs(dy);
      let tx=(dx<0?x-u:u+1-x)*ax,ty=(dy<0?y-v:v+1-y)*ay;
      while(u>=0&&u<N&&v>=0&&v<N){
        const k=(v+1)*stride+u+1;
        if(!mask[k]){
          const d=Mansion.doorAt(u,v,f);
          mask[k]=maps[f][v][u]||d&&!motion.get(d.id)?2:1;
        }
        if(mask[k]===2)break;
        if(tx<ty){u+=sx;tx+=ax}else{v+=sy;ty+=ay}
      }
    }
    // Summed area table gives constant time visibility for any mesh bounds.
    for(let j=1;j<=N;j++)for(let i=1;i<=N;i++){
      const k=j*stride+i;
      mask[k]=(mask[k]===1?1:0)+mask[k-1]+mask[k-stride]-mask[k-stride-1];
    }
    return (l,t,r,b)=>{
      const a=Math.max(0,Math.floor(l)),c=Math.min(N,Math.floor(r)+1),
        p=Math.max(0,Math.floor(t))*stride,q=Math.min(N,Math.floor(b)+1)*stride;
      return mask[q+c]-mask[q+a]-mask[p+c]+mask[p+a]>0;
    };
  }

  function floorGeometry(f) {
    const bins=new Map();
    const bin=(x,y)=>{
      const bx=Math.floor(x/4)*4,by=Math.floor(y/4)*4,key=bx+','+by;
      if(!bins.has(key))bins.set(key,{mesh:new Mesh(),x:bx+2,y:by+2});
      return bins.get(key).mesh;
    };
    for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
      if(maps[f][y][x])continue;
      const mesh=bin(x,y),theme=Mansion.themeAt(x,y,f),outside=Mansion.isExterior({x:x+.5,y:y+.5,floor:f}),floorMat={wood:'oak',marble:'stone',tile:'tile',parquet:'parquet',gravel:'stone'}[theme.pattern];
      const floorHole=Mansion.stairFlights.find(s=>s.high===f&&x>=Math.min(s.x0,s.x1)&&x<Math.max(s.x0,s.x1)&&y<s.y+s.width/2&&y+1>s.y-s.width/2);
      const ceilingHole=Mansion.stairFlights.find(s=>s.low===f&&x>=Math.min(s.x0,s.x1)&&x<Math.max(s.x0,s.x1)&&y<s.y+s.width/2&&y+1>s.y-s.width/2);
      const sections=hole=>hole?[[y,Math.min(y+1,hole.y-hole.width/2)],[Math.max(y,hole.y+hole.width/2),y+1]].filter(([a,b])=>b-a>.0001):[[y,y+1]];
      for(const [a,b] of sections(floorHole))mesh.quad([x,a,0],[x+1,a,0],[x+1,b,0],[x,b,0],outside?(x>=20&&x<=26?[112,107,94]:[49,65,47]):theme.floor,outside&&!(x>=20&&x<=26)?'organic':floorMat);
      if(outside){
        // Continuous garden boundary. The two stone piers meet the exit leaves.
        if(y===Mansion.COURTYARD_END){
          const mid=Mansion.escapePoint.x,side=Math.sign(x+.5-mid),u=x+.5;
          if(Math.abs(u-mid)>1){
            mesh.box(u,y+.99,0,1,.20,1.94,[91,91,88],'stone');
            mesh.box(u,y+.99,1.94,1,.26,.09,[136,132,118],'stone');
          }else if(side){
            mesh.box(mid+side*1.31,y+.99,0,.57,.44,2.98,[98,100,96],'stone');
            mesh.box(mid+side*1.31,y+.99,2.98,.66,.53,.14,[140,136,117],'stone');
          }
        }
        if(y===46&&maps[f][45][x])facade(mesh,x);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(maps[f][y+dy][x+dx]&&!(y===46&&dy===-1)&&!(y===Mansion.COURTYARD_END&&dy===1))mesh.box(x+.5+dx*.49,y+.5+dy*.49,0,dx?.13:1,dy?.13:1,.68,[80,82,76],'stone');continue}
      for(const [a,b] of sections(ceilingHole))mesh.quad([x,b,HEIGHT-.09],[x+1,b,HEIGHT-.09],[x+1,a,HEIGHT-.09],[x,a,HEIGHT-.09],theme.ceiling,'plaster');
      if(x>=22&&x<=24&&y>=3&&y<=41&&Mansion.regionAt(x,y,f)==='hall'){
        const lo=Math.max(x,22.57),hi=Math.min(x+1,24.43);
        mesh.quad([lo,y,.008],[hi,y,.008],[hi,y+1,.008],[lo,y+1,.008],[114,47,47],'runner');
      }
      if(y%3===0&&x>=21&&x<=25){
        mesh.box(x+.5,y,HEIGHT-.13,1,.16,.13,darkWood);
        mesh.box(x+.5,y,HEIGHT-.144,1,.12,.027,trim);
      }
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(maps[f][y+dy][x+dx])wall(mesh,x,y,dx,dy,f,theme);
      if(f===0&&y===45&&Mansion.doorAt(x+.5,y+.5,0))facade(mesh,x,true);
    }
    for(const o of decor[f])if(!o.interactiveId&&!['wardrobe','suitcase'].includes(o.type))furnishings(bin(o.x,o.y),o);
    for(const spot of Mansion.cover[f])if(spot.kind==='curtain')curtain(bin(spot.x,spot.y),spot);
    for(const s of Mansion.stairFlights)if(s.low===f||s.high===f){
      const mesh=bin((s.x0+s.x1)/2,s.y);
      staircase(mesh,s,f);
      for(const side of [-1,1])mesh.box((s.x0+s.x1)/2,s.y+side*s.width/2,f===s.high?-.09:HEIGHT-.09,s.length,.036,.09,darkWood,'oak');
    }
    return [...bins.values()].map(({mesh})=>{
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
      const v=mesh.vertices;
      for(let i=0;i<v.length;i+=12){l=Math.min(l,v[i]);r=Math.max(r,v[i]);t=Math.min(t,v[i+1]);b=Math.max(b,v[i+1]);}
      return {mesh,l,r,t,b,x:(l+r)/2,y:(t+b)/2,radius:Math.hypot(r-l,b-t)/2};
    });
  }

  const vertexSource=`#version 300 es
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  layout(location=2) in vec3 color;
  layout(location=3) in vec2 texcoord;
  layout(location=4) in float kind;
  uniform vec3 camera,right,up,forward;
  uniform vec2 lens;
  uniform float floorOffset;
  out vec3 point,N0,albedo;
  out vec2 uv;
  flat out int mat;
  void main(){
    point=position+vec3(0.,0.,floorOffset); N0=normal; albedo=color; uv=texcoord; mat=int(kind+.5);
    vec3 d=point-camera;
    float depth=dot(d,forward);
    gl_Position=vec4(dot(d,right)*lens.x,dot(d,up)*lens.y,depth*1.0011-.08004,depth);
  }`;

  const fragmentSource=`#version 300 es
  precision highp float;
  in vec3 point,N0,albedo;
  in vec2 uv;
  flat in int mat;
  uniform sampler2D lightmap,variation,humanAtlas,mirrorMap;
  uniform float itemActivation,itemDissolve;uniform vec3 activationTint,dissolveOrigin;
  uniform vec4 mirrorPlane;
  uniform vec2 mirrorViewport;
  uniform float mirrorPass,mirrorReady;
  uniform float humanAtlasReady;
  uniform vec3 camera,right,up,forward;
  uniform float time,storm,mansionSize;
  out vec4 frag;
  const vec3 fogColor=vec3(.028,.040,.061);
  float rand(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float grain(vec2 p){return clamp(.5+(texture(variation,p).r-.5)*1.68,0.,1.);}
  float fineGrain(vec2 p){return clamp(.5+(texture(variation,p).g-.5)*1.48,0.,1.);}
  float filteredWave(float q){float a=1.-smoothstep(.18,1.1,fwidth(q));return .5+.5*cos(6.2831853*q)*a;}
  float edge(float x,float width){return smoothstep(width,width+max(fwidth(x),.0004),x);}
  float repeatLine(float x,float width){float footprint=fwidth(x);float d=abs(fract(x+.5)-.5);return mix(1.-smoothstep(width,width+max(footprint,.0004),d),2.*width,smoothstep(.35,1.5,footprint));}
  vec3 bump(vec3 n,float height,float amount){
    vec3 a=dFdx(point),b=dFdy(point),r1=cross(b,n),r2=cross(n,a);
    float det=dot(a,r1);
    vec3 grad=sign(det)*(dFdx(height)*r1+dFdy(height)*r2);
    return normalize(max(abs(det),1.e-7)*n-amount*grad);
  }
  float dissolutionHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
  float dissolutionNoise(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    float a=mix(dissolutionHash(i),dissolutionHash(i+vec3(1,0,0)),f.x);
    float b=mix(dissolutionHash(i+vec3(0,1,0)),dissolutionHash(i+vec3(1,1,0)),f.x);
    float c=mix(dissolutionHash(i+vec3(0,0,1)),dissolutionHash(i+vec3(1,0,1)),f.x);
    float d=mix(dissolutionHash(i+vec3(0,1,1)),dissolutionHash(i+vec3(1,1,1)),f.x);
    return mix(mix(a,b,f.y),mix(c,d,f.y),f.z);
  }
  void main(){
    if(mirrorPass>.5 && dot(mirrorPlane.xyz,point)+mirrorPlane.w<.009)discard;
    float erosionEdge=0.;
    if(itemDissolve>0.){
      vec3 rel=point-dissolveOrigin;
      vec3 coords=vec3(dot(rel,right),dot(rel,forward),dot(rel,up));
      float field=clamp(.62*dissolutionNoise(coords*53.)+.30*dissolutionNoise(coords*103.)+.08-coords.z*.55,.02,.98);
      if(field<itemDissolve||itemDissolve>.985)discard;
      erosionEdge=(1.-smoothstep(0.,.075,field-itemDissolve))*(1.-itemDissolve*.45);
    }

    if(mat==29){
      if(mirrorPass>.5||mirrorReady<.5){frag=vec4(.044,.052,.058,1.);return;}
      vec3 reflection=texture(mirrorMap,gl_FragCoord.xy/mirrorViewport).rgb;
      float age=grain(uv*vec2(.35,.24));
      float edgeFade=1.-smoothstep(.0,.022,min(min(uv.x,.622-uv.x),min(uv.y,.696-uv.y)));
      frag=vec4(reflection*vec3(.91,.97,.99)*(.96+age*.045)+vec3(.014,.018,.020)*(1.+edgeFade*1.6),1.);return;
    }
    vec3 toEye=camera-point;
    float distance=length(toEye);
    if(mat==16){frag=vec4(vec3(.93,.95,.98)/(1.+distance*.042),1.);return;}
    if(mat==14){
      float r=length(uv*2.-1.);
      float halo=exp(-r*r*12.)*(1.-smoothstep(.26,1.,r));
      frag=vec4(albedo*halo*.11/(1.+distance*.045),0.);return;
    }
    vec3 V=toEye/max(distance,.001), n=normalize(N0);
    if(mat==33){
      float grazing=pow(1.-abs(dot(n,V)),3.);
      float reflection=pow(abs(dot(normalize(reflect(-V,n)),normalize(vec3(.27,.43,.86)))),38.);
      float streak=pow(max(0.,1.-abs(uv.x-.14-uv.y*.18)*13.),7.)*.12;
      float alpha=clamp(.055+grazing*.21+reflection*.25+streak,.05,.49);
      frag=vec4(vec3(.53,.68,.74)*( .40+reflection*.65+streak),alpha);return;
    }
    bool floorFace=abs(n.z)>.71;
    vec2 p=floorFace?point.xy:vec2(abs(n.x)>abs(n.y)?point.y:point.x,point.z);
    if(mat>=17)p=uv;
    float low=grain(p*.075),med=grain(p*.37),fine=fineGrain(p*.55),dust=fineGrain(p*1.9);
    vec3 c=albedo;
    float rough=.76, relief=(fine-.5)*.08, spec=.028, bumpAmount=.004;
    if(mat==1||mat==12||mat==15){
      vec2 q=p;
      if(mat==12){
        vec2 id=floor(point.xy*1.5);
        if(mod(id.x+id.y,2.)>0.)q=q.yx;
      }
      // Longitudinal fibers and yearly growth rings; mild irregularity per board.
      float board=floor(q.x*5.5),shift=rand(vec2(board,5.3))*2.7;
      float seamU=repeatLine(q.x*5.5,.011);
      float seamV=repeatLine((q.y+shift)/2.8,.0016);
      float warp=(grain(vec2(q.x*.24,q.y*.047))-.5)*.12;
      vec2 woodUV=vec2(q.x+warp,q.y);
      float growth=grain(woodUV*vec2(.72,.034));
      float fibres=fineGrain(woodUV*vec2(1.65,.085));
      float rings=filteredWave((woodUV.x+growth*.086)*37.0);
      vec2 local=vec2(fract(q.x*5.5)-.5,fract((q.y+shift)/2.8)-.52);
      float knot=exp(-dot(local*vec2(5.5,9.),local*vec2(5.5,9.)))*step(.78,rand(vec2(board,floor((q.y+shift)/2.8))));
      float knotRing=filteredWave(length(local*vec2(4.6,1.6))*16.+growth*1.2);
      float tone=.96+(growth-.5)*.41+(fibres-.5)*.22+(rings-.5)*.16+(med-.5)*.13-knot*(.30+(knotRing-.5)*.16);
      float joint=mat==15?0.:max(seamU,seamV);
      if(mat==12)joint=max(joint,max(repeatLine(point.x*1.5,.007),repeatLine(point.y*1.5,.007)));
      float boardTint=mat==15?(.96+low*.07):(.88+rand(vec2(board,floor((q.y+shift)/2.8)))*.20);
      c*=tone*boardTint*(1.-joint*.46);
      relief=(growth-.5)*.22+(fibres-.5)*.13+(rings-.5)*.045-joint*.50-knot*.11;
      rough=(mat==15?.30:.34)+med*.14;spec=mat==15?.16:.14;bumpAmount=.007;
    }else if(mat==2||mat==11){
      float tileScale=mat==11?1.62:1.11;
      vec2 tile=p*tileScale,id=floor(tile);
      float joint=max(repeatLine(tile.x,.011),repeatLine(tile.y,.011));
      float cloudy=grain(p*.15+vec2(med*.025,0.));
      float warp=grain(p*.41+vec2(2.4,5.8));
      float winding=sin((p.x*.62+p.y)*4.7+cloudy*4.8+warp*1.3);
      float veins=(1.-smoothstep(.025,.17,abs(winding)))*(.30+.70*grain(p*.07));
      float tone=floorFace?(.92+rand(id)*.12):.98;
      c=mix(c*(.91+(cloudy-.5)*.33+(fine-.5)*.10)*tone,c*1.35,veins*.42);
      c=mix(c,c*.40,joint*.80);
      relief=(cloudy-.5)*.16+(fine-.5)*.085-joint*.48;rough=mat==11?.24:.39;spec=mat==11?.23:.11;bumpAmount=.005;
    }else if(mat==3){
      vec2 q=vec2(uv.x*3.,uv.y*2.18);
      q.x+=floor(q.y)*.5;
      vec2 d=abs(fract(q)-.5);
      float petals=1.-smoothstep(.018,.049,abs(d.x+pow(d.y,1.45)*.96-.16));
      float stem=(1.-edge(d.x,.019))*(1.-edge(d.y,.32));
      float printed=max(petals*(1.-edge(d.y,.29)),stem*.57);
      float damp=smoothstep(.48,.64,low*.76+med*.24)*(1.-smoothstep(.0,2.3,point.z));
      c=mix(c,c*vec3(.74,.68,.60),printed*.37);
      c*=.97+(med-.5)*.24+(fine-.5)*.11-damp*.24;
      relief=(med-.5)*.12+(fine-.5)*.075+printed*.028;bumpAmount=.0032;rough=.64;spec=.065;
    }else if(mat==4||mat==8){
      float weft=(filteredWave(p.x*154.)+filteredWave(p.y*168.))*.5;
      float pile=grain(p*vec2(.67,.92));
      c*=.97+(med-.5)*.22+(fine-.5)*.16+(weft-.5)*.09+(pile-.5)*.24;
      if(mat==8){
        float across=abs(point.x-23.5);
        float line=max(1.-edge(abs(across-.81),.016),1.-edge(abs(across-.89),.009));
        float band=smoothstep(.72,.74,across)*(1.-smoothstep(.895,.917,across));
        vec2 cell=abs(vec2((point.x-23.5)*1.9,fract(point.y*.84)-.5));
        float diamond=abs(cell.x*.55+cell.y-.31);
        float scroll=abs(cell.x*.20+cell.y-.13+sin(cell.x*15.)*.035);
        float ornament=max(1.-edge(diamond,.016),1.-edge(scroll,.011))*(1.-edge(cell.x,.74));
        float braid=(.5+.5*cos(point.y*34.+across*79.))*(.5+.5*cos(point.y*34.-across*79.));
        c=mix(c,c*.56,band*.86);
        c=mix(c,vec3(.61,.46,.27)*(.65+fine*.41),max(line*.79,max(ornament*.60,band*braid*.81)));
        c*=.98+(low-.5)*.20;
      }
      relief=(weft-.5)*.05+(fine-.5)*.09+(pile-.5)*.11;rough=.82+med*.11;spec=.025;bumpAmount=.0034;
    }else if(mat==28){
      // Dense ceramic body and smooth glazed enamel; subtle age at the basin, no plaster grain.
      float stain=smoothstep(.55,.83,low*.68+med*.32);
      c*=.985+(low-.5)*.032-stain*.06;
      rough=.115;spec=.72;relief=0.;bumpAmount=0.;
    }else if(mat==37){
      vec2 w=vec2(point.x+point.y*.47,point.z+point.y*.62);
      float age=grain(w*1.7),wear=grain(w*4.9),pebble=fineGrain(w*12.);
      float scuff=smoothstep(.57,.83,age*.64+wear*.36);
      c=mix(c*(.68+wear*.46),vec3(.57,.36,.19),scuff*.64);c*=.92+.15*pebble;
      rough=.50+.25*age;spec=.14-.08*age;relief=(pebble-.5)*.085;bumpAmount=.00045;
    }else if(mat==36){
      vec2 w=vec2(point.x+point.y*.47,point.z+point.y*.62);float fade=grain(w*2.5),stain=grain(w*5.1),fiber=fineGrain(w*13.);
      c=mix(c*1.12,c*.61,smoothstep(.33,.76,fade*.70+stain*.30));c*=.92+.12*fiber;rough=.94;spec=.013;relief=(fiber-.5)*.025;bumpAmount=.00035;
    }else if(mat==34||mat==35){
      // Irregular oxidation, worn metal and shallow pitting. World-space noise
      // is continuous across the bevels rather than repeating per triangle.
      vec2 w=vec2(point.x+point.y*.64,point.z+point.y*.41);
      float broad=grain(w*1.5),small=grain(w*5.4),pit=fineGrain(w*12.),scratches=filteredWave(w.x*122.+grain(w*3.0)*1.4);
      float oxide=smoothstep(.38,.73,broad*.60+small*.40);
      float burnish=smoothstep(.49,.78,grain(w*4.5));
      if(mat==34){c=mix(c*1.10,vec3(.30,.145,.075),oxide*.72);c*=.66+.42*small+.10*scratches+.16*burnish;rough=.48+.37*oxide;spec=.26-.13*oxide;}
      else{c=mix(c*1.16,vec3(.12,.22,.18),oxide*.64);c*=.65+.45*small+.22*burnish;rough=.28+oxide*.49;spec=.65-.34*oxide;}
      relief=(pit-.5)*.07+(small-.5)*.15+(scratches-.5)*.012;bumpAmount=.00038;
    }else if(mat==32){
      float wear=grain(vec2(point.x*69.,point.z*9.)); c*=.965+(wear-.5)*.07;rough=.29;spec=.54;relief=(fine-.5)*.018;bumpAmount=.0005;
    }else if(mat==31){
      rough=.07;spec=.85;relief=0.;bumpAmount=0.;c*=.74+.26*abs(n.z);
    }else if(mat==30){
      vec3 R=reflect(-V,n);float bands=smoothstep(-.10,.53,R.z);c*=.43+.55*bands+abs(R.y)*.12;rough=.095;spec=.92;relief=0.;bumpAmount=0.;
    }else if(mat==5){
      float tarnish=smoothstep(.31,.69,low*.65+med*.35);
      float scratch=filteredWave(p.x*68.+grain(p*.11)*1.1);
      c*=.82+tarnish*.26+(fine-.5)*.09+(scratch-.5)*.044;
      rough=.25+tarnish*.30;spec=.34;relief=(fine-.5)*.06;bumpAmount=.0025;
    }else if(mat==6){
      float u=point.x+point.y;
      float drops=pow(texture(variation,vec2(u*.48,(point.z+time*.29)*.023)).g,8.);
      float rivulets=grain(vec2(u*1.2,(point.z+time*.22)*.051))*.17;
      float branch=abs(sin(u*9.8+sin(u*4.2+point.z*2.8)*.52));
      float canopy=1.-smoothstep(1.7,2.2,point.z+med*.29);
      float tree=(1.-smoothstep(.02,.22,branch))*canopy;
      vec3 night=mix(vec3(.021,.041,.079),vec3(.265,.384,.543),storm*.98);
      night*=.72+point.z*.16+med*.15-tree*.54;
      night+=vec3(.15,.21,.34)*(drops*.24+rivulets*.55+.095*pow(1.-max(dot(n,V),0.),4.));
      float facing=max(0.,dot(n,V)),fresnel=pow(1.-facing,4.);
      vec3 map=texture(lightmap,point.xy/mansionSize).rgb;
      night+=vec3(.85,.57,.30)*map.r*(.038+.13*fresnel)+vec3(.06,.09,.14)*fresnel;
      frag=vec4(mix(night,fogColor,1.-exp(-distance*.027)),1.);return;
    }else if(mat==7){
      float flicker=.91+.09*sin(time*23.+point.x*17.+point.y*11.);
      frag=vec4(mix(vec3(1.,.48,.16),vec3(1.,.93,.68),fine*.40+.47)*flicker,1.);return;
    }else if(mat==9){
      vec2 q=uv/vec2(.562,.851);
      float horizon=.43+sin(q.x*9.+point.x*.8)*.063+grain(q*.14)*.16;
      vec3 sky=mix(vec3(.36,.37,.28),vec3(.18,.20,.22),q.y);
      sky+=grain(q*.17)*.11;
      vec3 ground=mix(vec3(.10,.15,.12),vec3(.26,.25,.17),med);
      c=mix(sky,ground,smoothstep(-.021,.014,horizon-q.y));
      float tree=abs(fract(q.x*7.2)-.5);
      c*=1.-(1.-smoothstep(.04,.15,tree))*(1.-smoothstep(.39,.67,q.y+.10*sin(q.x*17.)))*.40;
      c*=.88+fine*.26;rough=.70;
    }else if(mat==10){
      c*=.95+(med-.5)*.14+(fine-.5)*.055;rough=.76;spec=.055;relief=(med-.5)*.09+(fine-.5)*.07;bumpAmount=.003;
    }else if(mat==17){ // Skin: fine pores, broad pigment variation, soft satin sheen.
      c*=.98+(low-.5)*.12+(med-.5)*.06+(fine-.5)*.028;
      c=mix(c,c*vec3(1.06,.93,.91),smoothstep(.50,.80,low)*.18);
      relief=(fine-.5)*.035;rough=.62+med*.10;spec=.028;bumpAmount=.0014;
    }else if(mat==24){ // Actual photographed skin albedo with subtle pores and physically softer highlights.
      c=mix(c,texture(humanAtlas,uv).rgb,humanAtlasReady);c*=.98+(med-.5)*.08+(fine-.5)*.045;relief=(fine-.5)*.09;rough=.61+med*.11;spec=.028;bumpAmount=.0016;
    }else if(mat==25){float photo=texture(humanAtlas,uv).r;c*=mix(1.,.60+photo*.80,humanAtlasReady);c*=.96+(low-.5)*.10+(fine-.5)*.07;relief=(fine-.5)*.10;rough=.81;spec=.035;bumpAmount=.0022;
    }else if(mat==26){vec4 h=texture(humanAtlas,uv);if(humanAtlasReady>.5&&h.a<.43)discard;c*=mix(1.,.58+h.r*1.10,humanAtlasReady);rough=.47;spec=.075;relief=(fine-.5)*.04;bumpAmount=.001;
    }else if(mat==27){c*=.975+(med-.5)*.045+(fine-.5)*.025;rough=.90;spec=.024;relief=(fine-.5)*.015;bumpAmount=.0005;
    }else if(mat==18){ // Hair: fine aligned strands, no speckled noise.
      float strands=grain(p*vec2(1.8,.052));
      c*=.94+(strands-.5)*.24+(low-.5)*.06;relief=(strands-.5)*.06;rough=.43;spec=.12;bumpAmount=.002;
    }else if(mat==19){ // Leather: fine hide grain, restrained semi-gloss.
      c*=.95+(low-.5)*.13+(fine-.5)*.08;relief=(fine-.5)*.09;rough=.48;spec=.085;bumpAmount=.0024;
    }else if(mat==20||mat==22){ // Denim and clothing use stable actor-local UVs.
      float twill=filteredWave((p.x+p.y*.59)*132.);
      float weave=(filteredWave(p.x*152.)+filteredWave(p.y*166.))*.5;
      c*=.96+(low-.5)*.12+(fine-.5)*.05+(mat==20?twill-.5:weave-.5)*.07;
      relief=(fine-.5)*.045;rough=.86;spec=.024;bumpAmount=.0018;
    }else if(mat==21||mat==23){
      c*=.94+(low-.5)*.17+(med-.5)*.10;rough=mat==23?.68:.73;spec=.035;relief=(med-.5)*.06;bumpAmount=.002;
    }else{
      c*=.94+(low-.5)*.17+(med-.5)*.09+(fine-.5)*.035;
      rough=mat==0?.52:.80;spec=mat==0?.095:.028;relief=(med-.5)*.09+(fine-.5)*.04;bumpAmount=.0025;
    }
    n=bump(n,relief,bumpAmount);
    vec3 map=texture(lightmap,(point.xy+n.xy*.13)/mansionSize).rgb;
    float warm=map.r*(.94+.06*sin(time*8.3));
    float cool=map.g*(.10+2.4*storm);
    float contact=1.-map.b*.59*(1.-smoothstep(.025,.75,point.z));
    float corner=mix(.65,1.,smoothstep(.0,.27,point.z)*smoothstep(.0,.21,3.65-point.z));
    // Same light-space threshold gameplay uses: genuinely concealed areas are markedly darker.
    bool outside=point.y>45.99;
    float sensed=(outside?.105+storm*.32:.012)+warm*.68+cool*.53;
    float concealment=mix(.33,1.,smoothstep(.025,.059,sensed));
    vec3 light=(vec3(.006,.008,.012)*corner+vec3(1.,.68,.39)*warm*1.05+vec3(.27,.53,1.)*cool)*concealment;
    if(outside)light+=vec3(.072,.102,.155)*(1.+storm*2.6);
    vec3 lit=pow(max(c,vec3(0.)),vec3(2.05))*light*contact;
    float fresnel=pow(1.-max(dot(n,V),0.),4.);
    vec3 specColor=(mat==5||mat==30)?mix(vec3(.85,.86,.89),c,.55):vec3(1.,.88,.75);
    if(mat==34||mat==35||mat==32||mat==31||mat==28||mat==30||mat==5||mat==11||mat==19||mat==1||mat==15||mat==12||mat==0||mat==3||mat==2){
      float reflected=pow(max(0.,dot(n,normalize(V+normalize(vec3(.22,.10,1.))))),mix(60.,10.,rough));
      lit+=specColor*spec*(fresnel*(warm*.18+cool*.12)+reflected*warm*.32)*(1.-rough)*contact;
    }
    if(mat==28||mat==30){
      vec3 R=reflect(-V,n);
      float broad=pow(max(0.,dot(R,normalize(vec3(.18,.42,.89)))),mat==28?12.:23.);
      float stripe=pow(max(0.,dot(R,normalize(vec3(-.4,-.1,.91)))),50.);
      lit+=vec3(.93,.96,1.)*(broad*.18+stripe*.11)*(warm+cool)*(mat==28?.6:1.15);
    }
    vec3 srgb=pow(lit/(lit+vec3(.89)),vec3(.47));
    srgb=mix(srgb,fogColor*.18,1.-exp(-distance*.029));
    float dither=(rand(gl_FragCoord.xy)-.5)*.0011;
    frag=vec4(srgb+dither+activationTint*(itemActivation*(.65+.35*max(0.,dot(n,V)))+erosionEdge*.76),1.);
  }`;

  function program(gl,vertex=vertexSource,fragment=fragmentSource) {
    const result=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(result,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(result);
    if(!gl.getProgramParameter(result,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(result));
    return result;
  }

  function texture(gl,unit,size,pixels,repeat=false) {
    const result=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,result);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,repeat?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    if(repeat){gl.generateMipmap(gl.TEXTURE_2D);const ext=gl.getExtension("EXT_texture_filter_anisotropic");if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));}
    return result;
  }

  function buffer(gl) {
    const vao=gl.createVertexArray(),data=gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,data);
    for(const [i,count,offset] of [[0,3,0],[1,3,3],[2,3,6],[3,2,9],[4,1,11]]){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,count,gl.FLOAT,false,48,offset*4);
    }
    return {vao,data,count:0};
  }

  function upload(gl,target,mesh,usage) {
    gl.bindBuffer(gl.ARRAY_BUFFER,target.data);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.vertices),usage);
    target.count=mesh.vertices.length/12;
    return target;
  }

  const hexColors=new Map();
  function actor(mesh,body,polys,style='') {
    const angle=body.a||0,c=Math.cos(angle),s=Math.sin(angle);
    const tilt=body.id==='crawler'?Math.PI*Math.min(1,Math.max(0,((body.height||0)-.5)/2.25)):0;
    const turnC=Math.cos(tilt),turnS=Math.sin(tilt),tumble=body.down>0?1.39:0;
    const fallC=Math.cos(tumble),fallS=Math.sin(tumble),height=(body.height||0)+.33*(1-turnC)+(tumble?.18:0);
    const world=(x,y,z)=>{
      const across=x*turnC-y*turnS;
      const vertical=x*turnS+y*turnC,along=z*fallC+vertical*fallS;
      return [along*c-across*s,along*s+across*c,vertical*fallC-z*fallS];
    };
    for(const poly of polys){
      if(poly.v.length<3)continue;
      if(!hexColors.has(poly.c)){
        const value=parseInt(poly.c.slice(1),16);
        hexColors.set(poly.c,[value>>16&255,value>>8&255,value&255]);
      }
      const base=hexColors.get(poly.c),color=style==='stone'?mix(base,[160,154,136],.78):
        style==='ember'?mix(base,[149,86,45],.39):style==='rattle'?mix(base,[118,107,91],.36):base;
      const n=poly.n||normal(poly.v[0],poly.v[1],poly.v[2]);
      for(let i=1;i<poly.v.length-1;i++)for(const j of [0,i,i+1]){
        const point=poly.v[j],pivot=body.id==='crawler'?.33:0;
        const size=body.minor?.84:1;
        const [x,y,z]=world(point[0]*size,point[1]*size-pivot,point[2]*size);
        mesh.vertex([x+body.x,y+body.y,z+height+pivot*turnC+(body.baseZ||0)],world(...(poly.ns?.[j]||n)),color,poly.uv?.[j]??[point[0]+point[2]*.7,point[1]],
          style==='stone'?'stone':({skin:'skin',skinPhoto:'skinPhoto',clothPhoto:'clothPhoto',hairPhoto:'hairPhoto',tankFabric:'tankFabric',hair:'hair',leather:'leather',denim:'denim',cloth:'cloth',flannel:'cloth',spectral:'spectral',bone:'bone'}[poly.m]||'organic'));
      }
    }
  }


  const survivorMats=[material.skin,material.hair,material.cloth,material.denim,material.cloth,material.leather,material.bone,material.spectral,material.organic,material.skinPhoto,material.clothPhoto,material.hairPhoto,material.tankFabric];
  function actorPacked(mesh,body,data,bend=null){
    const ca=Math.cos(body.a||0),sa=Math.sin(body.a||0),tumble=body.down>0?1.39:0,fc=Math.cos(tumble),fs=Math.sin(tumble),height=(body.height||0)+(tumble?.18:0)+(body.baseZ||0),out=mesh.vertices;
    for(let k=0;k<data.length;k+=12){let x=data[k],y=data[k+1],z=data[k+2],nx=data[k+3],ny=data[k+4],nz=data[k+5];
      if(bend){const u=Math.max(0,Math.min(1,(y-.78)/.83));x+=bend.lateral*u;y-=.09*u*bend.lean;z+=bend.forward*u}
      const along=z*fc+y*fs,vert=y*fc-z*fs,na=nz*fc+ny*fs,nv=ny*fc-nz*fs;
      out.push(body.x+along*ca-x*sa,body.y+along*sa+x*ca,height+vert,na*ca-nx*sa,na*sa+nx*ca,nv,data[k+6],data[k+7],data[k+8],data[k+9]>=9?data[k+10]:x+z*.7,data[k+9]>=9?data[k+11]:y,survivorMats[data[k+9]]??material.organic);
    }
  }
  function defenseSupply(mesh,o){
    const {x,y,color:c}=o, silver=[187,199,207],gold=[196,147,75],iron=[78,82,92],ink=[42,36,40],cream=[207,191,153];
    const b=(dx,dy,z,w,d,h,col=c,m='solidWood')=>mesh.box(x+dx,y+dy,z,w,d,h,col,m);
    const l=(dx,dy,p,col=c,m='metal',seg=16)=>mesh.lathe(x+dx,y+dy,p,col,m,seg);
    const line=(ax,ay,bx,by,z,w,col=c,mat='metal')=>{const d=Math.hypot(bx-ax,by-ay)||1,px=-(by-ay)*w/d*.5,py=(bx-ax)*w/d*.5;mesh.quad([x+ax+px,y+ay+py,z],[x+bx+px,y+by+py,z],[x+bx-px,y+by-py,z],[x+ax-px,y+ay-py,z],col,mat)};
    const disc=(r,h,col=c,mat='metal')=>l(0,0,[[.018,r*.87],[.038,r],[h,r],[h+.012,r*.9],[h+.013,0]],col,mat,32);
    const circle=(r,z,width,col,segments=24)=>{for(let i=0;i<segments;i++){let a=i*2*Math.PI/segments,e=(i+1)*2*Math.PI/segments;line(Math.cos(a)*r,Math.sin(a)*r,Math.cos(e)*r,Math.sin(e)*r,z,width,col)}};
    const vial=(col,cap,thin=false)=>{const r=thin?.07:.12;l(0,0,[[.015,r*.8],[.034,r],[.22,r],[.27,r*.62],[.33,r*.39]],col,'metal',20);l(0,0,[[.33,r*.55],[.38,r*.55]],cap,'oak',13);b(0,-r-.003,.10,.12,.012,.09,cream,'paperBook');for(let n=0;n<3;n++)b(0,-r-.013,.12+n*.02,.076,.008,.008,ink,'solidWood');};
    const crystal=(col,mat='stone')=>{l(0,0,[[.018,.065],[.10,.127],[.29,.11],[.46,.015],[.47,0]],col,mat,6);l(0,0,[[.021,.092],[.055,.121],[.075,.09]],silver,'metal',12);};
    switch(o.model){
      case 'filings':
        vial(c,[98,69,46]);for(let k=0;k<14;k++){const a=k*2.4;b(Math.cos(a)*.12,Math.sin(a)*.12,.025+(k%4)*.019,.024,.018,.014,k%2?silver:iron,'metal')}break;
      case 'threshold':
        disc(.164,.055,c);circle(.134,.071,.014,iron);line(-.075,-.075,-.075,.075,.072,.018,cream);line(.075,.075,.075,-.075,.072,.018,cream);line(-.075,.075,.075,.075,.072,.018,cream);line(0,-.075,0,.05,.072,.009,gold);break;
      case 'anchor':
        l(0,0,[[.012,.11],[.06,.161],[.16,.136],[.255,.117],[.29,.046]],c,'stone',7);for(let i=0;i<3;i++){circle(.144-i*.012,.075+i*.062,.027,iron,14)}break;
      case 'beads':
        for(let i=0;i<12;i++){const a=i*Math.PI/6,dx=Math.cos(a)*.12,dy=Math.sin(a)*.11;l(dx,dy,[[.013,.014],[.035,.035],[.064,.031],[.081,0]],i%3?c:silver,'metal',10)}b(.13,.03,.013,.04,.04,.09,gold,'metal');break;
      case 'brokenbell':
        l(0,0,[[.014,.143],[.036,.156],[.06,.127],[.15,.087],[.27,.05],[.32,.026]],c,'metal',18);l(0,0,[[.32,.022],[.36,.025]],silver,'metal',10);for(let k=0;k<11;k++){const a=k*Math.PI/6; l(Math.cos(a)*.034,Math.sin(a)*.034,[[.365,.012],[.385,.012]],silver,'metal',8)}l(0,0,[[.006,.036],[.045,.035],[.065,.014]],iron,'metal',12);b(-.056,-.117,.032,.021,.025,.14,ink,'solidWood');b(.038,-.141,.02,.037,.022,.065,ink,'solidWood');break;
      case 'echo':
        vial(c,[151,134,108],true);for(let i=0;i<4;i++){l(0,0,[[.045+i*.049,.061],[.059+i*.049,.076],[.069+i*.049,.065]],[170,223,226],'metal',18)}break;
      case 'frostglass':
        mesh.quad([x-.14,y-.07,.018],[x+.13,y-.09,.018],[x+.105,y-.09,.38],[x-.07,y-.07,.25],c,'metal');mesh.quad([x-.14,y-.06,.025],[x+.13,y-.08,.025],[x+.105,y-.08,.38],[x-.07,y-.06,.25],silver,'metal');line(-.10,-.10,.10,-.10,.022,.023,silver);break;
      case 'veil': {
        // A single supple embroidered cloth surface, softly crumpled and scalloped.
        const fabric=(u,v,offset=0)=>{
          const a=u*Math.PI*2,edge=Math.pow(Math.abs(v*2-1),6),scallop=.009*Math.sin(a*8)*edge;
          const dx=(u-.5)*.41+.022*Math.sin(v*6.1)+(v-.5)*.045;
          const dy=(v-.5)*(.32+.026*Math.sin(u*5.8))+scallop+.018*Math.sin(u*8);
          const wave=.024*(.5+.5*Math.sin(u*21+v*4.1))*(.65+.35*Math.cos(v*Math.PI));
          const crease=.043*Math.exp(-Math.pow((u-.42-v*.11)/.14,2));
          const curl=.041*Math.pow(Math.abs(v*2-1),8)*(.35+.65*(.5+.5*Math.cos(u*8.6)));
          return [x+dx,y+dy,.022+wave+crease+curl+offset];
        };
        const steps=32,rows=22,cloth=[40,36,48],threadCol=[91,82,104];
        for(let j=0;j<rows;j++)for(let i=0;i<steps;i++){
          const u=i/steps,v=j/rows,U=(i+1)/steps,V=(j+1)/rows;
          const border=i<2||i>=steps-2||j<2||j>=rows-2;
          const col=border?threadCol:cloth;
          const quad=[fabric(u,v),fabric(U,v),fabric(U,V),fabric(u,V)];
          mesh.quad(...quad,col,'fabric',.03,.03);
          mesh.quad(quad[3],quad[2],quad[1],quad[0],col,'fabric',.03,.03);
        }
        // Fine embroidery follows the same cloth curvature instead of floating above it.
        const stitch=(u,v,U,V,width,col)=>{
          const a=fabric(u,v,.0015),z=fabric(U,V,.0015),dx=z[0]-a[0],dy=z[1]-a[1],len=Math.hypot(dx,dy)||1,px=-dy/len*width*.5,py=dx/len*width*.5;
          mesh.quad([a[0]+px,a[1]+py,a[2]],[z[0]+px,z[1]+py,z[2]],[z[0]-px,z[1]-py,z[2]],[a[0]-px,a[1]-py,a[2]],col,'fabric');
        };
        for(let i=0;i<32;i++){const u=i/32,U=(i+1)/32;for(const v of [.047,.953]){stitch(u,v,U,v,.004,threadCol);stitch(u,v,(u+U)/2,v<.5?.091:.909,.003,[130,115,139]);stitch((u+U)/2,v<.5?.091:.909,U,v,.003,[130,115,139])}}
        for(let j=0;j<22;j++){const v=j/22,V=(j+1)/22;for(const u of [.045,.955])stitch(u,v,u,V,.004,threadCol)}
        // Loose corner, tasteful engraved clasp.
        const clasp=fabric(.75,.77,.009);const cx=clasp[0]-x,cy=clasp[1]-y;b(cx,cy,clasp[2],.056,.033,.012,silver,'metal');b(cx,cy,clasp[2]+.012,.037,.023,.007,ink,'metal');
        break;
      }
      case 'shutter':
        disc(.16,.048,c);circle(.13,.061,.014,ink);for(let k=0;k<6;k++){const a=k*Math.PI/3;line(Math.cos(a)*.113,Math.sin(a)*.113,Math.cos(a+1.2)*.044,Math.sin(a+1.2)*.044,.065,.018,ink)}circle(.044,.068,.013,silver,12);break;
      case 'nametag':
        b(0,0,.02,.31,.155,.038,c,'metal');b(-.12,0,.06,.045,.06,.014,ink,'metal');for(const y1 of [-.045,0,.04])line(-.05,y1,.115,y1,.065,.012,ink);line(-.08,-.06,.14,.06,.069,.013,silver);break;
      case 'thread':
        l(0,0,[[.015,.135],[.038,.135],[.052,.075],[.215,.075],[.23,.135],[.258,.135]],gold,'oak',20);for(let i=0;i<9;i++)l(0,0,[[.052+i*.019,.098],[.061+i*.019,.111],[.071+i*.019,.098]],c,'metal',20);break;
      case 'dustpouch':
        l(0,0,[[.013,.085],[.047,.135],[.14,.13],[.24,.065],[.28,.071]],c,'fabric',14);l(0,0,[[.22,.072],[.24,.078],[.253,.067]],gold,'metal',16);for(let i=0;i<7;i++)b(-.11+i*.034,-.14,.016,.018,.023,.016,i%2?[159,224,211]:[218,189,234],'metal');break;
      case 'amber':
        l(0,0,[[.015,.068],[.08,.145],[.21,.105],[.35,.04],[.40,0]],c,'metal',5);for(let i=0;i<2;i++)circle(.128-i*.032,.09+i*.12,.024,gold,7);l(.012,-.028,[[.19,.039],[.24,.016],[.28,0]],[255,194,90],'flame',7);break;
      case 'ceiling':
        b(0,0,.02,.28,.30,.063,c,'metal');line(0,-.10,0,.095,.087,.025,cream);line(0,.095,-.075,.015,.087,.026,cream);line(0,.095,.075,.015,.087,.026,cream);circle(.103,.091,.010,iron,8);break;
      case 'webwax':
        disc(.153,.060,c,'solidWood');for(let i=0;i<8;i++){const a=i*Math.PI/4;line(0,0,Math.cos(a)*.129,Math.sin(a)*.129,.075,.012,cream)}for(const r of [.045,.08,.115])circle(r,.079,.008,cream,8);break;
      case 'stillbead':
        l(0,0,[[.012,.014],[.04,.10],[.10,.128],[.17,.103],[.205,0]],c,'stone',20);for(let i=0;i<18;i++){const a=i*Math.PI/9;line(Math.cos(a)*.14,Math.sin(a)*.11,Math.cos(a+.3)*.14,Math.sin(a+.3)*.11,.016,.018,ink)}break;
      case 'windchime':
        b(0,0,.36,.28,.065,.036,gold,'metal');for(let i=0;i<4;i++)l(-.11+i*.073,0,[[.10+i*.034,.025],[.31,.025],[.33,.014]],c,'metal',12);b(0,0,.398,.027,.028,.052,silver,'metal');break;
      case 'mist':
        vial(c,[120,101,78]);for(let j=0;j<3;j++)l(0,0,[[.07+j*.052,.108],[.082+j*.052,.121],[.096+j*.052,.108]],[196,223,217],'metal',16);break;
      case 'muffbell':
        l(0,0,[[.012,.145],[.038,.155],[.08,.13],[.20,.077],[.28,.046]],c,'fabric',18);l(0,0,[[.28,.04],[.34,.04]],gold,'metal',12);for(let i=0;i<3;i++)circle(.143-i*.018,.034+i*.04,.018,ink,16);break;
      case 'silencewax':
        disc(.153,.065,c,'solidWood');for(let i=0;i<5;i++){const h=[.045,.10,.14,.08,.04][i],x=-.094+i*.046;line(x,-h/2,x,h/2,.079,.018,cream)}line(-.105,-.105,.105,.105,.084,.024,cream);break;
      case 'wax':
        b(0,0,.018,.30,.18,.105,c,'solidWood');for(let i=0;i<5;i++)l(-.12+i*.06,-.08,[[.017,.034],[.11,.022],[.135,.014]],c,'solidWood',9);b(.035,.027,.124,.10,.04,.018,gold,'metal');break;
      case 'moonstone':
        l(0,0,[[.018,.11],[.043,.145],[.075,.132],[.085,.117]],silver,'metal',24);l(0,0,[[.083,.10],[.12,.132],[.18,.139],[.23,.103],[.265,.05],[.27,0]],c,'metal',28);for(let i=0;i<8;i++){const a=i*Math.PI/4;l(Math.cos(a)*.128,Math.sin(a)*.128,[[.05,.016],[.15,.015],[.165,.009]],silver,'metal',8)}break;
      case 'frost':
        l(0,0,[[.015,.046],[.10,.088],[.36,.073],[.50,.018],[.58,0]],c,'metal',5);for(let i=0;i<4;i++)circle(.086-i*.006,.10+i*.071,.025,[177,113,65],8);l(0,0,[[.016,.105],[.042,.111]],silver,'metal',16);break;
      case 'sunburst':
        disc(.161,.050,c);circle(.128,.068,.016,gold);circle(.052,.070,.014,cream);for(let i=0;i<12;i++){const a=i*Math.PI/6;line(Math.cos(a)*.058,Math.sin(a)*.058,Math.cos(a)*.118,Math.sin(a)*.118,.074,.015,cream)}break;
    }
  }

  function supply(mesh,o) {
    const {x,y,color}=o,metal=(z,w,h)=>mesh.lathe(x,y,[[z,w*.81],[z+.022,w],[z+h,w],[z+h+.013,0]],color,'metal',18);
    if(o.clue){mesh.box(x,y,.002,.26,.20,.006,[206,183,140],'paper');for(let j=0;j<4;j++)mesh.box(x,y-.055+j*.034,.009,.18,.004,.001,[83,67,48],'paper');return;}
    if(o.valuable){
      const c=o.color,gold=[187,147,74],silver=[177,183,191],black=[48,42,38];
      const disc=(cx,cy,z,r,h,col,mat='metal')=>mesh.lathe(cx,cy,[[z,r*.85],[z+.008,r],[z+h,r],[z+h+.006,0]],col,mat,24);
      const ring=(cx,cy,r,z,col)=>{for(let n=0;n<28;n++){let a=n*Math.PI/14,b=(n+1)*Math.PI/14;mesh.quad([cx+Math.cos(a)*r,cy+Math.sin(a)*r,z],[cx+Math.cos(b)*r,cy+Math.sin(b)*r,z],[cx+Math.cos(b)*(r-.015),cy+Math.sin(b)*(r-.015),z],[cx+Math.cos(a)*(r-.015),cy+Math.sin(a)*(r-.015),z],col,'metal');}};
      const box=(dx,dy,z,w,d,h,col,mat='metal')=>mesh.box(x+dx,y+dy,z,w,d,h,col,mat);
      const gemstone=(dx,dy,z,r,col,n=8,sy=1)=>{
        const point=(i,rad,h,phase=0)=>[x+dx+Math.cos(i*2*Math.PI/n+phase)*rad,y+dy+Math.sin(i*2*Math.PI/n+phase)*rad*sy,z+h];
        for(let k=0;k<n;k++){
          mesh.quad(point(k,r,.065),point(k+1,r,.065),point(k+1,r*.57,.12,Math.PI/n),point(k,r*.57,.12,Math.PI/n),tint(col,.78+(k%3)*.11),'gem');
          mesh.quad(point(k,0,0),point(k+1,r,.065),point(k,r,.065),point(k,r,.065),tint(col,.72+(k%2)*.20),'gem');
          mesh.quad(point(k,r*.57,.12,Math.PI/n),point(k+1,r*.57,.12,Math.PI/n),point(k+1,0,.12),point(k,0,.12),col,'gem');
        }
      };
      const stem=(dx,dy,z,profile,col,mat='metal')=>mesh.lathe(x+dx,y+dy,profile.map(([h,r])=>[h+z,r]),col,mat,24);
      const rotated=(x0,y0,z0,w,d,h,col,ang,mat='metal')=>{const q=new Mesh();q.box(x0,y0,z0,w,d,h,col,mat);rotateMesh(mesh,q,x0,y0,ang)};
      const bead=(dx,dy,z,r,col,mat='porcelain')=>stem(dx,dy,z,[[0,.004],[r*.4,r*.8],[r,r],[r*1.6,r*.8],[r*2,0]],col,mat);
      if(o.model==='family-brooch'){
        // Black enamel house crest, raised gilt scrollwork, milgrain and
        // individual brilliant-cut stones set into an oval gold frame.
        const gold=[208,167,72],silver=[218,225,231],blue=[23,39,46],shadow=[78,53,29];
        stem(0,0,0,[[0,.102],[.009,.131],[.020,.155],[.034,.161],[.047,.148],[.053,.137]],gold,'antiqueBrass');
        const oval=(r,z,c,mat='gem')=>{for(let j=0;j<48;j++){const a=j*Math.PI/24,b=(j+1)*Math.PI/24;mesh.quad([x+Math.cos(a)*r,y+Math.sin(a)*r*.82,z],[x+Math.cos(b)*r,y+Math.sin(b)*r*.82,z],[x,y,z],[x,y,z],c,mat)}};
        oval(.141,.052,blue,'porcelain');ring(x,y,.149,.056,gold);
        for(let j=0;j<20;j++){const a=j*Math.PI/10,dx=Math.cos(a)*.139,dy=Math.sin(a)*.113,r=.012;
         bead(dx,dy,.054,.017,gold,'antiqueBrass');
         const pr=(k,rad,zz,phase=0)=>[x+dx+Math.cos(k*Math.PI/4+phase)*rad,y+dy+Math.sin(k*Math.PI/4+phase)*rad,zz];
         for(let n=0;n<8;n++){mesh.quad(pr(n,r,.083),pr(n+1,r,.083),pr(n+1,r*.55,.097,.39),pr(n,r*.55,.097,.39),tint(silver,.81+n%3*.09),'gem');mesh.quad(pr(n,r*.55,.097,.39),pr(n+1,r*.55,.097,.39),[x+dx,y+dy,.097],[x+dx,y+dy,.097],silver,'gem');}}
        // Heraldic shield and geometric crown above the family monogram.
        const shield=[[x-.065,y+.053,.058],[x+.065,y+.053,.058],[x+.054,y-.030,.058],[x,y-.073,.058],[x-.054,y-.030,.058]];
        for(let j=0;j<shield.length;j++){const A=shield[j],B=shield[(j+1)%shield.length];mesh.quad(A,B,[x,y,.058],[x,y,.058],gold,'metal');}
        const inner=shield.map(([px,py,pz])=>[x+(px-x)*.79,y+(py-y)*.79,.061]);
        for(let j=0;j<inner.length;j++)mesh.quad(inner[j],inner[(j+1)%inner.length],[x,y,.061],[x,y,.061],[73,23,31],'porcelain');
        box(0,-.003,.062,.015,.080,.005,gold,'metal');box(0,.008,.062,.059,.012,.005,gold,'metal');
        for(const dx of [-.036,.036])for(const dy of [-.025,.025])bead(dx,dy,.062,.007,gold,'metal');
        box(0,.070,.061,.073,.016,.006,gold,'metal');for(const dx of [-.026,0,.026])bead(dx,.085,.064,.010,gold,'metal');
        for(const side of [-1,1])for(let j=0;j<7;j++){const a=(.3+j*.19)*side,dx=side*(.082+.012*Math.sin(a)),dy=-.063+j*.019;bead(dx,dy,.057,.006,gold,'metal');}
      }
      else if(o.model==='diamond'){gemstone(0,0,0,.125,c,8);}
      else if(o.model==='gold-bar'){
        const p=(a,b,z)=>[x+a,y+b,z],lower=[p(-.23,-.115,0),p(.23,-.115,0),p(.23,.115,0),p(-.23,.115,0)],upper=[p(-.19,-.085,.105),p(.19,-.085,.105),p(.19,.085,.105),p(-.19,.085,.105)];
        for(let i=0;i<4;i++)mesh.quad(lower[i],lower[(i+1)%4],upper[(i+1)%4],upper[i],tint(c,.8+(i%2)*.15),'metal');mesh.quad(...upper,c,'metal');
        box(0,0,.106,.25,.08,.003,[184,121,32]);for(let i=0;i<4;i++)box(-.085+i*.056,0,.110,.028,.027,.004,gold);
      }
      else if(o.model==='wristwatch'){
        for(let j=-5;j<=5;j++)if(Math.abs(j)>1){box(0,j*.071,.006,.133,.063,.036,gold);for(let side of [-1,1])box(side*.053,j*.071,.044,.016,.053,.006,silver);}
        disc(x,y,.004,.126,.048,gold);disc(x,y,.055,.104,.010,[37,43,44],'metal');for(let i=0;i<12;i++){const a=i*Math.PI/6;rotated(x+Math.cos(a)*.084,y+Math.sin(a)*.084,.067,.019,.005,.003,silver,a);}
        box(.019,0,.071,.062,.008,.004,silver);box(0,.022,.071,.008,.075,.004,gold);disc(x+.133,y,.023,.023,.025,gold);
      }
      else if(o.model==='pocket-watch'){disc(x,y,.004,.12,.028,gold);disc(x,y,.038,.097,.008,[201,190,158],'porcelain');for(let i=0;i<12;i++){let a=i*Math.PI/6;rotated(x+Math.cos(a)*.079,y+Math.sin(a)*.079,.049,.014,.005,.003,black,a)}box(.014,0,.051,.045,.007,.005,black);box(0,.018,.051,.007,.054,.005,black);disc(x,y+.13,.004,.032,.026,gold);ring(x,y+.17,.032,.030,gold);}
      else if(o.model==='trophy'){
        box(0,0,0,.22,.18,.066,black,'solidWood');box(0,-.091,.015,.15,.003,.032,gold);stem(0,0,.064,[[0,.10],[.035,.11],[.055,.064],[.09,.035],[.19,.036],[.21,.072],[.25,.081]],silver,'chrome');
        stem(0,0,.31,[[0,.06],[.028,.10],[.06,.132],[.16,.16],[.18,.164],[.183,.14],[.164,.142],[.06,.111],[.015,.04],[.01,0]],silver,'chrome');
        for(let side of [-1,1])for(let n=0;n<14;n++){let a=n*Math.PI*2/14;box(side*(.146+.072*Math.cos(a)),0,.365+.063*Math.sin(a),.035,.034,.036,silver,'chrome')}
      }
      else if(o.model==='jeweled-egg'){
        stem(0,0,0,[[0,.105],[.025,.125],[.048,.10],[.052,.069]],gold);
        stem(0,0,.05,[[0,.028],[.05,.105],[.13,.14],[.21,.13],[.29,.096],[.35,.043],[.37,0]],c,'porcelain');
        for(let i=0;i<10;i++){let a=i*Math.PI/5;bead(Math.cos(a)*.132,Math.sin(a)*.132,.171,.024,gold,'metal');bead(Math.cos(a)*.13,Math.sin(a)*.13,.232,.015,[180,44,71],'gem')}bead(0,0,.42,.026,gold,'metal');
      }
      else if(o.model==='mini-painting'){
        box(0,0,0,.43,.30,.032,gold);box(0,0,.033,.382,.252,.007,[86,70,46],'solidWood');box(0,0,.041,.347,.217,.004,[124,122,99],'painting');
        box(0,.064,.046,.33,.077,.003,[138,154,150],'painting');for(let i=0;i<4;i++){box(-.12+i*.08,-.03,.047,.05,.07+i*.008,.002,[60+i*13,82+i*10,65],'painting');box(-.12+i*.08,-.035,.051,.008,.14,.002,[73,53,35],'painting')}
        for(let side of [-1,1]){box(side*.195,0,.041,.018,.27,.012,gold);box(0,side*.135,.041,.40,.018,.012,gold)}
      }
      else if(o.model==='jade-statuette'){
        stem(0,0,0,[[0,.10],[.04,.10],[.05,.07]],c,'porcelain');stem(0,0,.05,[[0,.072],[.09,.078],[.17,.048],[.21,.055],[.27,.046],[.3,.025],[.31,0]],c,'porcelain');
        for(let side of [-1,1]){bead(side*.063,0,.13,.045,c,'porcelain');bead(side*.055,.012,.25,.023,[53,120,91],'porcelain')}
      }
      else if(o.model==='gem-brooch'){disc(x,y,.004,.12,.025,gold);gemstone(0,0,.032,.071,c,8);for(let i=0;i<10;i++){let a=i*Math.PI/5;bead(Math.cos(a)*.092,Math.sin(a)*.092,.026,.018,[218,215,195],'gem');}}
      else if(o.model==='pearl-strand'){for(let i=0;i<30;i++){const a=i*Math.PI/15;bead(Math.cos(a)*.181,Math.sin(a)*.127,.002,.018,c,'porcelain');}box(0,.13,.005,.042,.029,.024,gold);}
      else if(o.model==='gold-coins'){for(const [a,b,z] of [[-.07,-.05,0],[.051,-.06,.005],[.035,.065,0],[-.039,.04,.027],[.072,.015,.031]]){disc(x+a,y+b,z,.073,.018,gold);ring(x+a,y+b,.059,z+.025,[233,182,62]);box(a,b,z+.026,.012,.046,.003,[133,97,40]);}}
      else if(o.model==='loose-gems'){const cut=o.cut??1,sz=o.gemScale??1;gemstone(0,0,0,.12*sz,c,[6,8,10][cut]||8,cut===0?.76:cut===2?1.18:1);}
      else if(o.model==='signet-ring'){ring(x,y,.12,.015,gold);stem(0,.081,0,[[0,.075],[.035,.075],[.05,.064]],gold);box(0,.081,.052,.11,.09,.008,[165,115,31]);box(0,.081,.061,.046,.038,.005,gold);}
      else if(o.model==='snuffbox'){box(0,0,0,.32,.205,.074,silver,'chrome');box(0,0,.075,.31,.20,.009,[156,169,174],'metal');for(let i=0;i<9;i++){const a=i*.035-.14;for(let side of [-1,1])box(a,side*.082,.085,.012,.015,.002,silver,'chrome')}ring(x,y,.061,.086,gold);box(0,-.104,.031,.077,.009,.022,gold);}
      else if(o.model==='porcelain-figurine'){
        stem(0,0,0,[[0,.102],[.045,.102],[.051,.09]],c,'porcelain');stem(0,0,.05,[[0,.078],[.07,.062],[.17,.038],[.21,.031],[.225,.038]],c,'porcelain');
        bead(0,0,.265,.046,c,'porcelain');for(let side of [-1,1]){bead(side*.043,.009,.17,.029,c,'porcelain');bead(side*.068,-.014,.12,.025,[211,197,163],'porcelain')}
        stem(0,0,.05,[[0,.079],[.018,.079],[.021,.074]],[173,147,100],'metal');
      }
      else if(o.model==='silver-pendant'){ring(x,y,.154,.018,silver);disc(x,y-.13,.006,.061,.030,silver);gemstone(0,-.13,.03,.033,c);}
      else if(o.model==='antique-coin'){disc(x,y,.006,.095,.020,c);ring(x,y,.077,.033,gold);}

      return;
    }
    if(o.key){
      // Brass skeleton key lying flat with a ring bow and two cut teeth.
      const c=[176,140,71],r=.11;
      if(o.keyTier==='attic'){
        const gold=[183,152,94],pts=[[-.24,-.07],[-.24,.055],[-.15,.125],[-.06,.055],[-.06,-.07],[-.24,-.07]],inner=[[-.21,-.04],[-.21,.04],[-.15,.083],[-.09,.04],[-.09,-.04],[-.21,-.04]];
        for(let i=0;i<5;i++)mesh.quad([x+pts[i][0],y+pts[i][1],.038],[x+pts[i+1][0],y+pts[i+1][1],.038],[x+inner[i+1][0],y+inner[i+1][1],.038],[x+inner[i][0],y+inner[i][1],.038],gold,'antiqueBrass');
        mesh.box(x+.055,y,.012,.34,.047,.034,gold,'antiqueBrass');mesh.box(x+.18,y-.06,.012,.048,.119,.034,gold,'antiqueBrass');mesh.box(x+.22,y-.032,.012,.035,.074,.034,gold,'antiqueBrass');return;
      }
      if(o.keyTier==='ornate'){
        // Trefoil bow: three holes and stepped collar, distinct from the circular basic key.
        const gold=[207,160,76],ring=(cx,cy,r)=>{for(let j=0;j<24;j++){const a=j*Math.PI/12,b=(j+1)*Math.PI/12,P=(t,rr,z)=>[cx+Math.cos(t)*rr,cy+Math.sin(t)*rr,z];mesh.quad(P(a,r,.048),P(b,r,.048),P(b,r*.55,.048),P(a,r*.55,.048),gold,'antiqueBrass');mesh.quad(P(a,r,.010),P(b,r,.010),P(b,r,.048),P(a,r,.048),gold,'antiqueBrass');}};
        ring(x-.185,y,.087);ring(x-.108,y+.057,.060);ring(x-.108,y-.057,.060);
        mesh.box(x+.055,y,.012,.31,.040,.031,gold,'antiqueBrass');for(const xx of [-.064,-.037])mesh.box(x+xx,y,.008,.019,.072,.039,gold,'antiqueBrass');
        mesh.box(x+.155,y-.045,.012,.046,.106,.031,gold,'antiqueBrass');mesh.box(x+.207,y-.030,.012,.030,.080,.031,gold,'antiqueBrass');return;
      }
      if(o.sealFor){sealMedallion(mesh,o.sealFor,x-.14,y,.036,.102,false);mesh.box(x+.025,y,.012,.31,.039,.029,c,'antiqueBrass');const n=['hollow','whisper','watcher','mimic','crawler','drifter','rattle','ember'].indexOf(o.sealFor);for(let j=0;j<3;j++)if((n+1)&(1<<j))mesh.box(x+.102+j*.040,y-.041,.012,.028,.081,.029,c,'antiqueBrass');return;}
      for(let j=0;j<24;j++){const a=j*Math.PI/12,b=(j+1)*Math.PI/12;const P=(angle,rr,z)=>[x-.14+Math.cos(angle)*rr,y+Math.sin(angle)*rr,z];
        mesh.quad(P(a,r,.035),P(b,r,.035),P(b,r*.63,.035),P(a,r*.63,.035),c,'metal');
        mesh.quad(P(a,r,.009),P(b,r,.009),P(b,r,.035),P(a,r,.035),c,'metal');
        mesh.quad(P(b,r*.63,.009),P(a,r*.63,.009),P(a,r*.63,.035),P(b,r*.63,.035),c,'metal');}
      mesh.box(x+.025,y,.012,.31,.048,.029,c,'metal');mesh.box(x+.145,y-.046,.012,.055,.105,.029,c,'metal');mesh.box(x+.19,y-.038,.012,.033,.085,.029,c,'metal');return;
    }
    if(o.defense){defenseSupply(mesh,o);return}
    mesh.box(x,y,.01,.46,.42,.125,darkWood);
    mesh.box(x,y,.135,.43,.40,.035,trim);
    switch(o.model||o.id){
      case 'hollow':
        metal(.17,.125,.064);metal(.43,.122,.065);
        for(const X of [-1,1])for(const Y of [-1,1])mesh.box(x+X*.079,y+Y*.079,.21,.017,.017,.255,brass,'metal');
        mesh.lathe(x,y,[[.22,.046],[.35,.043],[.38,.027]],[244,168,76],'flame',12);
        mesh.box(x,y,.53,.13,.035,.028,brass,'metal');
        break;
      case 'drifter':
        mesh.lathe(x,y,[[.17,.028],[.19,.034],[.21,.019],[.305,.019],[.312,.026]],brass,'metal',14);
        mesh.box(x,y,.30,.163,.031,.025,color,'metal');
        for(const sign of [-1,1]){
          mesh.box(x+sign*.069,y,.318,.025,.031,.225,color,'metal');
          mesh.box(x+sign*.069,y,.51,.028,.034,.011,brass,'metal');
        }
        break;
      case 'whisper':
        mesh.lathe(x,y,[[.17,.151],[.192,.157],[.22,.131],[.32,.081],[.41,.071],[.439,.039],[.498,.026]],color,'metal',26);
        break;
      case 'watcher':
        mesh.box(x,y,.235,.32,.067,.28,color,'metal');
        mesh.box(x,y-.037,.262,.27,.010,.227,[134,158,159],'metal');
        mesh.box(x,y,.169,.069,.058,.094,darkWood);
        break;
      case 'mimic':
        mesh.box(x,y,.17,.30,.19,.20,[63,57,52],'solidWood');
        mesh.box(x,y,.373,.23,.146,.052,color,'metal');
        mesh.box(x,y-.133,.214,.15,.15,.11,color,'metal');
        mesh.box(x,y-.213,.228,.115,.018,.08,[93,122,126],'metal');
        break;
      case 'crawler':
        for(let i=0;i<8;i++)mesh.lathe(x,y,[[.17+i*.025,.102],[.181+i*.025,.128],[.196+i*.025,.102]],color,'metal',18);
        metal(.36,.087,.062);
        break;
      default:
        mesh.lathe(x,y,[[.17,.105],[.205,.118],[.36,.109],[.403,.079],[.43,.075]],color,'tile',18);
        metal(.417,.079,.047);
    }
  }

  function door(mesh,o,unlocked) {
    const {x,y}=o,z=0;
    mesh.box(x,y+.27,z,2.10,.23,2.88,darkWood);
    mesh.box(x,y+.14,z+.048,1.92,.095,2.70,wood);
    for(const side of [-1,1]){
      mesh.box(x+side,y+.095,z,.114,.105,2.80,trim);
      for(const [bottom,height] of [[.24,.75],[1.15,1.31]]){
        mesh.box(x+side*.48,y+.077,z+bottom,.70,.06,height,darkWood);
        mesh.box(x+side*.48,y+.040,z+bottom+.058,.575,.048,height-.116,trim);
      }
      mesh.box(x+side*.10,y+.022,1.05,.075,.05,.24,brass,'metal');
      mesh.lathe(x+side*.10,y-.019,[[1.142,.011],[1.16,.039],[1.20,.039],[1.221,0]],brass,'metal',12);
    }
    mesh.box(x,y+.085,2.74,2.18,.12,.17,trim);
    mesh.box(x,y+.035,2.45,.046,.034,.035,unlocked?[119,230,122]:[251,112,49],'flame');
  }

  // Both the inventory portrait and viewmodel are derived from the live pickup mesh.
  function itemModelKey(o){return JSON.stringify([!!o.small,o.model||o.id,!!o.key,!!o.valuable,!!o.defense,!!o.clue,o.keyTier,o.sealFor,o.color,o.cut,o.gemScale]);}
  function itemGeometry(o){
    const mesh=new Mesh();if(o.small){smallModel(mesh,{...o,x:0,y:0,z:0});return mesh} supply(mesh,{...o,x:0,y:0,color:o.color||[170,148,105]});
    return mesh;
  }
  const itemPortraits=new Map();
  function itemPortrait(o){
    if(!o||typeof document==='undefined')return null;
    const key=itemModelKey(o);if(itemPortraits.has(key))return itemPortraits.get(key);
    const v=itemGeometry(o).vertices;if(!v.length)return null;
    const cv=document.createElement('canvas');cv.width=cv.height=144;const ctx=cv.getContext('2d');if(!ctx)return null;
    const yaw=.43,elev=(o.key||o.clue||['wristwatch','gem-brooch','family-brooch','pearl-strand','gold-bar','antique-coin'].includes(o.model))?1.08:.62;
    const co=Math.cos(yaw),si=Math.sin(yaw),ce=Math.cos(elev),se=Math.sin(elev);
    const project=(x,y,z)=>[co*x-si*y, -se*(si*x+co*y)+ce*z,ce*(si*x+co*y)+se*z];
    const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity],faces=[];
    for(let k=0;k<v.length;k+=36){
      const points=[0,12,24].map(j=>project(v[k+j],v[k+j+1],v[k+j+2]));
      for(const p of points)for(let j=0;j<2;j++){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j]);}
      const norm=[0,1,2].map(j=>(v[k+3+j]+v[k+15+j]+v[k+27+j])/3);
      const mag=Math.hypot(...norm)||1,n=project(...norm.map(a=>a/mag));
      const lambert=Math.max(0,n[0]*-.34+n[1]*.52+n[2]*.78),mat=v[k+11],spec=[material.metal,material.chrome,material.gem,material.antiqueBrass].includes(mat)?Math.pow(Math.max(0,n[2]),12)*.24:0;
      const color=[0,1,2].map(j=>Math.round(Math.min(255,255*v[k+6+j]*(.58+.57*lambert)+255*spec)));
      faces.push({points,depth:points.reduce((sum,p)=>sum+p[2],0)/3,color});
    }
    const scale=122/Math.max(hi[0]-lo[0],hi[1]-lo[1],.001),cx=(lo[0]+hi[0])/2,cy=(lo[1]+hi[1])/2;
    faces.sort((a,b)=>a.depth-b.depth);
    for(const face of faces){
      ctx.beginPath();face.points.forEach((p,j)=>{const x=72+(p[0]-cx)*scale,y=72-(p[1]-cy)*scale;j?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();
      ctx.fillStyle='rgb('+face.color.join(',')+')';ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.3;ctx.stroke();
    }
    const data=cv.toDataURL('image/png');itemPortraits.set(key,data);return data;
  }
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  // Smooth, tapered anatomical segments for the wrist, palm and curled digits.
  function handSegment(mesh,a,b,r0,r1,color,mat='skin',flatten=1){
    const d=b.map((v,i)=>v-a[i]),length=Math.hypot(...d)||1,u=d.map(x=>x/length);
    const seed=Math.abs(u[2])>.9?[0,1,0]:[0,0,1];
    const cross=(x,y)=>[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
    const raw=cross(u,seed),mag=Math.hypot(...raw)||1,side=raw.map(x=>x/mag),other=cross(u,side);
    const profile=[[0,.88*r0],[.12,r0],[.42,r0*.65+r1*.35],[.82,r1],[1,.88*r1]];
    const ring=(i,ang)=>{const [t,r]=profile[i],n=side.map((v,j)=>v*Math.cos(ang)+other[j]*Math.sin(ang));return {p:a.map((v,j)=>v+d[j]*t+r*(side[j]*Math.cos(ang)+other[j]*Math.sin(ang)*flatten)),n};};
    for(let i=0;i<profile.length-1;i++)for(let j=0;j<12;j++){const ang=j*Math.PI/6,next=(j+1)*Math.PI/6;for(const point of [ring(i,ang),ring(i,next),ring(i+1,next),ring(i,ang),ring(i+1,next),ring(i+1,ang)])mesh.vertex(point.p,point.n,color,[j/12,i/4],mat);}
  }
  function heldMesh(item,look){
    const source=itemGeometry(item),v=source.vertices,result=new Mesh();
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    for(let k=0;k<v.length;k+=12)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],v[k+j]);hi[j]=Math.max(hi[j],v[k+j]);}
    const size=Math.max(...hi.map((a,j)=>a-lo[j]),.01),center=hi.map((a,j)=>(a+lo[j])/2);
    const flat=item.key||item.clue||hi[2]-lo[2]<size*.24;
    const modelWidth=item.key?.12:item.clue?.16:['family-brooch','gem-brooch','signet-ring'].includes(item.model)?.075:flat?.135:.19;
    const scale=modelWidth/size;
    const tilt=flat?.32:0,co=Math.cos(tilt),si=Math.sin(tilt);
    let base=Infinity;
    for(let k=0;k<v.length;k+=12){
      const x=(v[k]-center[0])*scale,y=(v[k+1]-center[1])*scale,z=(v[k+2]-center[2])*scale;
      const zz=y*si+z*co;base=Math.min(base,zz);
      result.vertices.push(x,y*co-z*si,zz,v[k+3],v[k+4]*co-v[k+5]*si,v[k+4]*si+v[k+5]*co,...v.slice(k+6,k+12));
    }
    result.itemVertexCount=result.vertices.length/12;
    const preset=SurvivorArt.presets[look.p],skin=rgb(preset.skin),shirt=rgb(SurvivorArt.shirts[look.shirt][1]),cuff=rgb(SurvivorArt.shirts[look.shirt][2]);
    // Visible fingers of the textured original survivor hand curve across the front edge.
    const short=[2,4].includes(look.shirt)||(look.p>=4&&look.shirt===5);
    const wide=flat||hi[2]-lo[2]<size*.68||['bowl','pot','portrait','block'].includes(item.model);
    const hand=SurvivorArt.firstPersonHand(look);
    const hs=(preset.gender==='Female'?.174:.19)/Math.max(...hand.map(q=>q.p[2]));
    // Local axes are screen right, away from the viewer and up.
    // Support broad objects from below. For a narrow upright item, bring
    // the palm alongside it and bend the four fingers around the far side.
    const stem=item.model==='goblet'||item.model==='candle';
    const radius=stem?.009:Math.min(.056,Math.max(.018,Math.max(hi[0]-lo[0],hi[1]-lo[1])*scale*.5));
    const gripZ=stem?base+.057:Math.max(base+.036,base+(hi[2]-lo[2])*scale*.38);
    const wrist=wide?[.086,-.045,base-.029]:[radius+.028,-.074,gripZ-.029];
    // The elbow descends below the camera. Offset the perspective expansion
    // as the forearm approaches the viewer to keep its origin below the hand.
    const forearm=[wrist[0]+(wide?.035:.012),wrist[1]-.122,wrist[2]-.126];
    const elbow=[forearm[0]-.026,forearm[1]-.14,forearm[2]-.18];
    const forearmRadius=preset.gender==='Female'?.033:.037,wristRadius=preset.gender==='Female'?.023:.026;
    handSegment(result,elbow,forearm,forearmRadius*1.35,forearmRadius,short?skin:shirt,short?'skin':'cloth');
    const cuffEnd=wrist.map((v,i)=>v+(forearm[i]-v)*.08);
    handSegment(result,forearm,cuffEnd,forearmRadius,wristRadius,short?skin:shirt,short?'skin':'cloth');
    if(!short){const cuffStart=wrist.map((v,i)=>v+(forearm[i]-v)*.27);handSegment(result,cuffStart,cuffEnd,wristRadius*1.14,wristRadius*1.12,cuff,'cloth');}
    handSegment(result,cuffEnd,wrist.map((v,i)=>v+[-.005,.008,.003][i]),wristRadius*.9,wristRadius*.88,skin,'skin');
    const clamp01=x=>Math.min(1,Math.max(0,x));
    const pose=([rawS,rawN,rawT])=>{
      const t=rawT*hs,s=rawS*hs,n=rawN*hs;
      const thumb=clamp01((s-.044)/.031)*clamp01((.123-t)/.036);
      const taper=.72+.28*clamp01((t+.01)/.035);
      const lateral=(s-.098*t)*.85*taper;
      // Remove the relaxed hand's built-in curl before bending it to fit.
      const depth=(n+.17*t-.16*lateral)*taper;
      if(wide){
        const dx=-t*.78+lateral*.62,dy=t*.62+lateral*.78;
        const slope=flat?Math.tan(tilt):0;
        return [wrist[0]+dx,wrist[1]+dy,wrist[2]-depth+Math.max(0,t-.13)*.1+slope*dy*.59+thumb*.012];
      }
      const r=radius+.013,arc=Math.min(3.35,Math.max(0,t-.074)/(stem?.031:r))*(1-thumb);
      const x=r*Math.cos(arc)+depth*Math.cos(arc)+.016*clamp01(1-t/.074);
      const y=Math.min(0,t-.074)+(r+depth)*Math.sin(arc);
      const roll=clamp01((s-.026)/.074)*clamp01((.139-t)/.036)*2.06;
      const reach=Math.max(1,(radius+.001+thumb*.011)/Math.max(.001,Math.hypot(x,y)));
      return [(x*Math.cos(roll)+y*Math.sin(roll))*reach,(y*Math.cos(roll)-x*Math.sin(roll))*reach,wrist[2]+lateral+.014*clamp01(t/.07)-roll*.020];
    };
    for(const q of hand){
      const p=pose(q.p),next=pose(q.p.map((v,i)=>v+q.n[i]*.0001));
      const n=next.map((v,i)=>v-p[i]),length=Math.hypot(...n)||1;
      result.vertex(p,n.map(v=>v/length),skin,q.uv,'skinPhoto');
    }
    return result;
  }

  function create(canvas) {
    if(!canvas)return null;
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:!matchMedia('(pointer:coarse)').matches,depth:true,powerPreference:'high-performance'});
    if(!gl)return null;
    const shader=program(gl);
    gl.useProgram(shader);
    const uniforms=Object.fromEntries(['camera','right','up','forward','lens','floorOffset','lightmap','variation',
      'time','storm','mansionSize','mirrorMap','mirrorPlane','mirrorViewport','mirrorPass','mirrorReady','itemActivation','activationTint','itemDissolve','dissolveOrigin'].map(name=>[name,gl.getUniformLocation(shader,name)]));
    // Tileable correlated noise, not a grid of independent random pixels.
    // Four smoothly interpolated octaves preserve long material features and mipmap cleanly.
    const texSize=512,flakes=new Uint8Array(texSize*texSize*4);
    let seed=11237183;
    function noiseMap(cells){
      const grid=new Float32Array(cells*cells);
      for(let i=0;i<grid.length;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;grid[i]=(seed>>>0)/4294967295}
      return (x,y)=>{const a=x*cells/texSize,b=y*cells/texSize,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,U=u*u*(3-2*u),V=v*v*(3-2*v);
       const at=(xx,yy)=>grid[((yy+cells)%cells)*cells+(xx+cells)%cells];
       const p=at(i,j)*(1-U)+at(i+1,j)*U,q=at(i,j+1)*(1-U)+at(i+1,j+1)*U;return p*(1-V)+q*V};
    }
    const n8=noiseMap(8),n24=noiseMap(24),n64=noiseMap(64),n128=noiseMap(128),n256=noiseMap(256);
    for(let y=0;y<texSize;y++)for(let x=0;x<texSize;x++){
      const k=(y*texSize+x)*4;
      flakes[k]=Math.round(255*(.48*n8(x,y)+.30*n24(x,y)+.16*n64(x,y)+.06*n128(x,y)));
      flakes[k+1]=Math.round(255*(.22*n24(x,y)+.38*n64(x,y)+.28*n128(x,y)+.12*n256(x,y)));
      flakes[k+2]=Math.round(255*(.40*n8(y,x)+.35*n24(y,x)+.25*n64(y,x)));flakes[k+3]=255;
    }
    const detail=texture(gl,1,texSize,flakes,true),floors=[];
    const humanAtlas=SurvivorArt.bindSurfaceAtlas(gl,3);
    const moving=buffer(gl),glows=buffer(gl),mirrorActor=buffer(gl),glassBuffer=buffer(gl);
    gl.uniform1i(uniforms.lightmap,0);gl.uniform1i(uniforms.variation,1);
    gl.uniform1f(uniforms.mansionSize,N);
    const mirrorFrame=gl.createFramebuffer(),mirrorTexture=gl.createTexture(),mirrorDepth=gl.createRenderbuffer(),mirrorBlank=texture(gl,4,1,new Uint8Array([0,0,0,255]));
    let mirrorWidth=0,mirrorHeight=0;
    gl.uniform1i(uniforms.mirrorMap,4);
    function resizeMirror(w,h){
      const rw=Math.max(1,Math.round(w*.70)),rh=Math.max(1,Math.round(h*.70));
      if(rw===mirrorWidth&&rh===mirrorHeight)return;
      mirrorWidth=rw;mirrorHeight=rh;
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,mirrorTexture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,rw,rh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,mirrorFrame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,mirrorTexture,0);
      gl.bindRenderbuffer(gl.RENDERBUFFER,mirrorDepth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,rw,rh);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,mirrorDepth);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Mirror framebuffer incomplete');
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    let lost=false,doorMotion=new Map(),doorTime=null;
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});

    const idleMeshes=new Map();
    let renderedMansion=Mansion;
    function refreshLayout(){
      if(renderedMansion===Mansion)return;
      for(const scene of floors)if(scene){for(const chunk of scene.chunks){gl.deleteBuffer(chunk.data);gl.deleteVertexArray(chunk.vao);}gl.deleteTexture(scene.light);}
      for(const chunk of idleMeshes.values()){gl.deleteBuffer(chunk.data);gl.deleteVertexArray(chunk.vao)}
      idleMeshes.clear();
      floors.length=0;doorMotion.clear();doorTime=null;
      ({N,HEIGHT,open,maps,decor,stairs,hasWindow,lighting}=Mansion);renderedMansion=Mansion;
    }
    function floor(index) {
      refreshLayout();
      if(!floors[index]){
        const chunks=floorGeometry(index).map(({mesh,...bounds})=>({...bounds,...upload(gl,buffer(gl),mesh,gl.STATIC_DRAW)}));
        const {size,pixels}=lighting(index);
        floors[index]={chunks,light: texture(gl,0,size,pixels)};
      }
      return floors[index];
    }

    const heldBuffer=buffer(gl);
    let heldModel=null,heldGeometry=null;
    function drawHeldItem(item,look,camera,front,right,up,F,w,h,draw,activation){
      if(!item){heldModel=heldGeometry=null;return;}
      const outfit=SurvivorArt.look(look),key=JSON.stringify([itemModelKey(item),outfit.p,outfit.shirt]);
      if(heldModel!==key){
        heldGeometry=heldMesh(item,outfit);heldModel=key;
      }
      if(!heldGeometry?.vertices.length)return;
      const v=heldGeometry.vertices,mesh=new Mesh(),q=activation?.progress??1,dissolve=activation?.dissolve||0,raise=activation?Math.sin(Math.PI*q):0,flash=activation?Math.pow(Math.max(0,Math.sin(Math.PI*q)),.62):0,depth=.68+raise*.045;
      const offsetX=depth*w/F*.146-raise*.040,offsetY=-depth*h/F*.157+raise*.055;
      const origin=[camera.x,camera.y,camera.z].map((a,j)=>a+front[j]*depth+right[j]*offsetX+up[j]*offsetY);
      for(let k=0;k<v.length;k+=12){
        const twist=raise*(activation?.kind==='key'?.32:.13),co=Math.cos(twist),si=Math.sin(twist),dx=v[k]*co-v[k+2]*si,dy=v[k+1],dz=v[k]*si+v[k+2]*co,a=v[k+3]*co-v[k+5]*si,b=v[k+4],c=v[k+3]*si+v[k+5]*co;
        for(let j=0;j<3;j++)mesh.vertices.push(origin[j]+right[j]*dx+front[j]*dy+up[j]*dz);
        for(let j=0;j<3;j++)mesh.vertices.push(right[j]*a+front[j]*b+up[j]*c);
        mesh.vertices.push(...v.slice(k+6,k+12));
      }
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const uploaded=upload(gl,heldBuffer,mesh,gl.DYNAMIC_DRAW),count=heldGeometry.itemVertexCount||uploaded.count;
      gl.bindVertexArray(uploaded.vao);
      gl.uniform3fv(uniforms.activationTint,(activation?.color||[0,0,0]).map(c=>c/255));
      gl.uniform1f(uniforms.itemActivation,flash*(activation?.kind==='key'?.42:.72));
      gl.uniform1f(uniforms.itemDissolve,dissolve);gl.uniform3fv(uniforms.dissolveOrigin,origin);
      gl.drawArrays(gl.TRIANGLES,0,count);
      gl.uniform1f(uniforms.itemActivation,0);gl.uniform1f(uniforms.itemDissolve,0);
      if(uploaded.count>count)gl.drawArrays(gl.TRIANGLES,count,uploaded.count-count);
      if(dissolve>0){
        // Deterministic particles shed from the actual model surface, then float away.
        const motes=new Mesh(),seed=activation.event.id;
        for(let i=0;i<42;i++){
          const birth=(i%21)/25,life=(dissolve-birth)/.47;
          if(life<0||life>1)continue;
          const vIndex=(Math.floor(((i*7919+seed*193)%Math.max(1,count)))*12),verts=mesh.vertices;
          const drift=(Math.sin(i*12.989+seed)*.5),drift2=Math.cos(i*7.171+seed)*.5;
          const center=[0,1,2].map(j=>verts[vIndex+j]+up[j]*(.035+life*.16)+right[j]*drift*life*.14+front[j]*drift2*life*.085);
          const opacity=(1-life)*Math.min(1,life*8),r=(.009+.008*(i%3)/2)*(1-life*.55);
          const corner=(x,y)=>center.map((a,j)=>a+right[j]*x*r+up[j]*y*r);
          motes.quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),activation.color.map(c=>c*opacity*4.4),'halo');
        }
        if(motes.vertices.length){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);gl.disable(gl.DEPTH_TEST);draw(upload(gl,glows,motes,gl.DYNAMIC_DRAW));gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);}
      }
      if(flash>.02&&activation?.kind!=='key'){
        const haloMesh=new Mesh(),radius=.19+flash*.055;
        const center=origin.map((a,j)=>a+front[j]*.12);
        const corner=(x,y)=>center.map((a,j)=>a+right[j]*x*radius+up[j]*y*radius);
        haloMesh.quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),activation.color.map(c=>c*flash*1.7),'halo');
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);gl.disable(gl.DEPTH_TEST);draw(upload(gl,glows,haloMesh,gl.DYNAMIC_DRAW));gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
      }
    }

    function render(camera,t,storm,props) {
      if(lost)return null;
      const {x,y,z,yaw,pitch,f}=camera,w=canvas.width,h=canvas.height;
      const scene=floor(f),cs=Math.cos(yaw),sn=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
      const front=[cs*cp,sn*cp,sp],right=[-sn,cs,0],up=[-cs*sp,-sn*sp,cp],F=Mansion.focal(w,Mansion.isExterior({x,y,floor:f}),camera.fov||90);
      const project=(px,py,pz)=>{
        const dx=px-x,dy=py-y,dz=pz-z,flat=dx*cs+dy*sn,depth=flat*cp+dz*sp;
        return {x:w/2+(-dx*sn+dy*cs)*F/depth,y:h/2-(-flat*sp+dz*cp)*F/depth,depth};
      };
      gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
      const draw=mesh=>{gl.bindVertexArray(mesh.vao);gl.drawArrays(gl.TRIANGLES,0,mesh.count);};
      const frameDt=doorTime===null||t<doorTime?0:Math.min(.1,t-doorTime);if(doorTime!==null&&t<doorTime)doorMotion.clear();doorTime=t;
      for(const o of Mansion.interactives)if(o.kind==='door'||['bathSink','crate','trunk','cabinet','cupboard','jewelryBox','wallSafe','displayCase','strongbox'].includes(o.prop?.type)||o.drawerIndex!==undefined){
        const target=Mansion.isOpen(o,props.interactions)?1:0,old=doorMotion.get(o.id)??target;
        doorMotion.set(o.id,old<target?Math.min(target,old+frameDt/.42):Math.max(target,old-frameDt/.42));
      }
      const seen=sightMask(x,y,f,doorMotion);
      const inSight=o=>seen(o.x-1.25,o.y-1.25,o.x+1.25,o.y+1.25);
      const mirrorNearby=Mansion.interactives.some(o=>o.floor===f&&o.prop?.type==='bathSink'&&inSight(o)&&Math.hypot(o.x-x,o.y-y)<8&&(o.x-x)*cs+(o.y-y)*sn>-.7);
      const visibleChunks=[],slope=Math.max(.82,w/(2*F)),edge=Math.hypot(1,slope);
      const stairView=Mansion.nearFlights(x,y,f,13).filter(s=>seen(Math.min(s.x0,s.x1),s.y-1,Math.max(s.x0,s.x1),s.y+1));
      const inCone=(dx,dy,r)=>{const depth=dx*cs+dy*sn;
        return depth>=-r&&Math.abs(-dx*sn+dy*cs)<=Math.max(0,depth)*slope+r*edge+Math.abs(sp)*HEIGHT*2;
      };
      const levels=[f,...new Set(stairView.map(s=>s.low===f?s.high:s.low))];
      // Through a stairwell only the adjacent landing and its sightlines
      // can contribute. Sample both ends so climbing never hides the next step.
      const landingViews=new Map();
      for(const s of stairView){
        const other=s.low===f?s.high:s.low;
        const start=sightMask(s.x0,s.y,other,doorMotion),end=sightMask(s.x1,s.y,other,doorMotion);
        landingViews.set(other,(l,t,r,b)=>start(l,t,r,b)||end(l,t,r,b));
      }
      for(const level of levels)for(const chunk of floor(level).chunks){
        const dx=chunk.x-x,dy=chunk.y-y,d=Math.hypot(dx,dy);
        if(!(level===f?seen:landingViews.get(level))(chunk.l-.35,chunk.t-.35,chunk.r+.35,chunk.b+.35))continue;
        if((inCone(dx,dy,chunk.radius+.4)||mirrorNearby&&d<13)&&d<(level===f?62:22))visibleChunks.push({chunk,level,offset:(level-f)*HEIGHT});
      }
      visibleChunks.sort((a,b)=>Math.hypot(a.chunk.x-x,a.chunk.y-y)-Math.hypot(b.chunk.x-x,b.chunk.y-y));
      // Reuse stable geometry on the GPU. Only animate moving parts while in motion.
      const cached=(o,key,build,pos=o)=>{
        let chunk=idleMeshes.get(o);
        if(!chunk||chunk.key!==key){
          const mesh=new Mesh();build(mesh);
          chunk=upload(gl,chunk||buffer(gl),mesh,gl.STATIC_DRAW);
          Object.assign(chunk,{key,x:pos.x,y:pos.y});idleMeshes.set(o,chunk);
        }
        visibleChunks.push({chunk,level:pos.floor,offset:(pos.floor-f)*HEIGHT});
      };
      const objects=new Mesh(),halo=new Mesh(),labels=[];
      const visible=o=>{
        const dx=o.x-x,dy=o.y-y,depth=dx*cs+dy*sn;
        if((o.floor??f)===f){if(!inSight(o))return false}
        else if(!landingViews.get(o.floor)?.(o.x-1,o.y-1,o.x+1,o.y+1)&&!Number.isInteger(o.stairId)&&Math.hypot(dx,dy)>4)return false;
        return mirrorNearby&&Math.hypot(dx,dy)<7||depth<42&&inCone(dx,dy,2);
      };
      const glow=(gx,gy,gz,r,color)=>{
        const k=(s,v)=>[gx+right[0]*r*s-front[0]*.08,gy+right[1]*r*s-front[1]*.08,gz+r*v];
        halo.quad(k(-1,-1),k(1,-1),k(1,1),k(-1,1),color,'halo');
      };
      for(const level of levels)for(const o of decor[level])if(o.type==='suitcase'&&visible(o)){
        const st=objects.vertices.length;furnishings(objects,{...o,open:!!props.interactions?.['scenery-open:'+o.sceneryId]});const offset=(level-f)*HEIGHT;for(let i=st+2;i<objects.vertices.length;i+=12)objects.vertices[i]+=offset;
      }
      for(const o of props.loose||[]){
        if(!levels.includes(o.floor)||!visible(o)||Math.hypot(x-o.x,y-o.y)>15)continue;
        // Identity is stable even when the host changes its placement.
        const model=Mansion.loose[o.id],key=[o.x,o.y,o.z,o.floor].join('/');
        cached(model,key,m=>smallModel(m,o),o);
      }
      for(const o of props.items)if(visible(o)){
        const start=objects.vertices.length;supply(objects,o);
        const cabinet=o.containerId&&Mansion.interactiveById.get(o.containerId);
        const placement=Mansion.itemPose(o,cabinet?.drawerIndex!==undefined?doorMotion.get(cabinet.id)??1:1);
        let {x:pickupX,y:pickupY,base:pickupZ,scale:pickupScale}=placement;
        const broochScale=o.model==='family-brooch'||o.model==='gem-brooch'?pickupScale:null;
        if(['bathSink','strongbox','displayCase','wallSafe','cabinet','cupboard'].includes(cabinet?.prop?.type)){
          let minZ=Infinity;for(let i=start+2;i<objects.vertices.length;i+=12)minZ=Math.min(minZ,objects.vertices[i]);
          pickupZ-=(Number.isFinite(minZ)?minZ:0)*pickupScale;
        }
        if(o.flightZ!==undefined||broochScale!==null||['bathSink','crate','trunk','cabinet','cupboard','jewelryBox','wallSafe','displayCase','strongbox'].includes(cabinet?.prop?.type)||cabinet?.drawerIndex!==undefined){
          for(let i=start;i<objects.vertices.length;i+=12){objects.vertices[i]=pickupX+(objects.vertices[i]-o.x)*pickupScale;objects.vertices[i+1]=pickupY+(objects.vertices[i+1]-o.y)*pickupScale;objects.vertices[i+2]=pickupZ+objects.vertices[i+2]*pickupScale}
        }
        const period=5.1+noise(o.x,o.y)*3.4,phase=((t+noise(o.y,o.x+13)*period)%period)/.64;
        if(phase<1&&!o.displayBehindGlass){
          const sweep=-.13+phase*.85,v=objects.vertices;
          for(let i=start;i<v.length;i+=36){
           const z=((v[i+2]+v[i+14]+v[i+26])/3-pickupZ)/pickupScale+(v[i]+v[i+12]+v[i+24]-pickupX*3)*.15/pickupScale;
           if(Math.abs(z-sweep)<.065)for(let j=0;j<3;j++)v[i+j*12+11]=material.pickupShine;
          }
          glow(pickupX,pickupY,pickupZ+Math.max(.03,Math.min(.55,sweep))*pickupScale,.18*pickupScale,[240,248,255]);
        }
        if(!['wallSafe','displayCase','strongbox'].includes(cabinet?.prop?.type)&&!o.displayBehindGlass)labels.push({...o,x:pickupX,y:pickupY,z:pickupZ+.64*pickupScale,text:o.name,color:'#f3cb82'});
      }
      for(const o of Mansion.interactives)if(levels.includes(o.floor)&&visible(o)&&Mansion.isPresent(o,props.interactions)){
        const first=objects.vertices.length;
        const opened=Mansion.isOpen(o,props.interactions);
        const amount=doorMotion.get(o.id)??0;
        if(o.kind==='door'&&(amount===0||amount===1)){
          cached(o,amount,m=>doorPanels(m,o,amount));continue;
        }
        if(o.kind==='window'){
          cached(o,opened,m=>{
            windowSash(m,o,opened,false);
            if(o.floor===0&&[42,44].includes(o.wallY)&&o.dy===1)windowSash(m,o,opened,true);
          });continue;
        }
        if(o.kind==='container'&&o.drawerIndex>0)continue;
        if(o.kind==='container'&&!opened&&!amount&&!o.prop.drawerIds?.some(id=>doorMotion.get(id))&&
            !['bathSink','displayCase'].includes(o.prop.type)&&
            !(o.codeLock&&(props.safeEntry||props.safeFeedback||props.safeHover?.safe?.id===o.id))){
          const sealId=props.interactions?.['seal:'+o.id];
          cached(o,sealId,m=>furnishings(m,{...o.prop,open:false,openAmount:0,sealId}));continue;
        }
        if(o.kind==='door')doorPanels(objects,o,doorMotion.get(o.id)||0);
        else if(o.kind==='container'){if(o.drawerIndex!==undefined){if(o.drawerIndex===0)furnishings(objects,{...o.prop,drawerOpens:o.prop.drawerIds.map(id=>doorMotion.get(id)??0),drawerJunk:o.prop.drawerIds.map(id=>props.drawerJunk?.[id])});}else furnishings(objects,{...o.prop,open:opened,openAmount:doorMotion.get(o.id),boxJunk:props.drawerJunk?.[o.id],sealId:props.interactions?.['seal:'+o.id],safeEntry:o.codeLock?props.safeEntry:undefined,safeFeedback:o.codeLock?props.safeFeedback:undefined,safeHover:o.codeLock&&props.safeHover?.safe?.id===o.id?props.safeHover:undefined});}
        else if(o.kind==='window'){windowSash(objects,o,opened,false);if(o.floor===0&&[42,44].includes(o.wallY)&&o.dy===1)windowSash(objects,o,opened,true)}
        const offset=(o.floor-f)*HEIGHT;for(let i=first+2;i<objects.vertices.length;i+=12)objects.vertices[i]+=offset;
      }
      for(const level of levels)for(const spot of Mansion.cover[level])if(spot.kind==='wardrobe'&&visible(spot.model)){
        const first=objects.vertices.length,occupant=Object.values(props.bodies||{}).find(p=>p.hidden?.id===spot.id),pose=Mansion.wardrobePose(occupant?.hidden,t);
        if(!pose&&props.wardrobeInspect!==spot.id){
          const wardrobeSeed=(props.roundSeed||0)%9973;
          cached(spot.model,wardrobeSeed,m=>furnishings(m,{...spot.model,wardrobeSeed}));continue;
        }
        furnishings(objects,{...spot.model,wardrobeDoor:props.wardrobeInspect===spot.id?1:pose?.door??0,wardrobeDoors:props.wardrobeInspect===spot.id?[1,1]:pose?.doors,wardrobeSeed:(props.roundSeed||0)%9973});
        const shift=(level-f)*HEIGHT;for(let i=first+2;i<objects.vertices.length;i+=12)objects.vertices[i]+=shift;
      }
      if(props.exit&&visible(props.exit)){
        door(objects,props.exit,props.powered);
        labels.push({...props.exit,z:2.56,text:props.powered?'EXIT':'LOCKED',color:props.powered?'#bfe4ab':'#e6bc92'});
      }
      // Extract panes before adding avatars so a display case never causes
      // another allocation and copy of the full character meshes.
      const panes=new Mesh(),glassTriangles=[];
      const vertices=objects.vertices;
      let write=0;
      for(let i=0;i<vertices.length;i+=36){
        if(vertices[i+11]===material.caseGlass){
          const tri=vertices.slice(i,i+36);
          const d=(tri[0]+tri[12]+tri[24]-3*x)*cs+(tri[1]+tri[13]+tri[25]-3*y)*sn;
          glassTriangles.push({tri,d});
        }else{
          if(write!==i)for(let k=0;k<36;k++)vertices[write+k]=vertices[i+k];
          write+=36;
        }
      }
      vertices.length=write;
      glassTriangles.sort((a,b)=>b.d-a.d);
      for(const {tri} of glassTriangles)panes.vertices.push(...tri);
      for(const g of props.ghosts)if(visible(g)){
        const copy=props.bodies?.[g.copy],near=Math.hypot(g.x-x,g.y-y)<.18;
        if(g.mode==='furniture')furnishings(objects,{...g,type:'clock'});
        else if(copy&&(g.mode==='disguise'||g.mode==='lure')){
          if(!near)actor(objects,g,SurvivorArt.humanoid(copy.look,t*5,g.mode==='disguise'?1.2:0,0));
          labels.push({...g,z:1.95+(g.baseZ||0),text:copy.name,color:'#d0dace'});
        }else if(!near)actor(objects,g,props.ghostMesh(g),g.id==='watcher'?'stone':g.id);
        if(g.mode==='bound'){
          glow(g.x,g.y,.72,.79,[141,195,245]);
          glow(g.x,g.y,1.42,.49,[196,224,255]);
        }else if(g.defendUntil>t){const c=g.mode==='dazed'?[255,198,126]:g.mode==='repelled'?[177,226,184]:[216,176,245];glow(g.x,g.y,.81,.7+Math.sin(t*8)*.07,c);glow(g.x,g.y,1.45,.37,c);}
      }
      const addSurvivor=(mesh,o,far=false)=>{
        const peek=Mansion.wardrobePose(o.hidden,t);
        if(peek&&!peek.transition&&peek.lean>.01){const inside=o.hidden.inside,dx=inside.peek.x-inside.x,dy=inside.peek.y-inside.y,heading=inside.peek.yaw,forward=(dx*Math.cos(heading)+dy*Math.sin(heading))*peek.lean,lateral=(-dx*Math.sin(heading)+dy*Math.cos(heading))*peek.lean;
          const packed=SurvivorArt.runtimeTriangles(o.look,0,0,false);
          actorPacked(mesh,{...o,x:inside.x,y:inside.y,a:inside.peek.yaw},packed,{lateral,forward,lean:peek.lean});
        }else actorPacked(mesh,o,SurvivorArt.runtimeTriangles(o.look,o.phase||0,o.pace||0,far,!!o.crouching));
      };
      for(const o of props.players)if(visible(o)){
        const held=Mansion.loose[o.carry];
        if(held&&!o.hidden){
          const c=Math.cos(o.a),s=Math.sin(o.a);
          smallModel(objects,{...held,x:o.x+c*.14-s*.32,y:o.y+s*.14+c*.32,z:(o.baseZ||0)+(o.crouching?.53:.81)});
        }
        addSurvivor(objects,o,Math.hypot(camera.x-o.x,camera.y-o.y)>5.5);
        if(!o.hidden)labels.push({...o,z:(o.crouching?1.35:1.95)+(o.baseZ||0),text:o.name,color:o.labelColor});
      }
      // Find the real transformed mirror face, including opened-door angles.
      let mirror=null;
      if(mirrorNearby){const v=objects.vertices;
        for(let i=0;i<v.length;i+=36)if(v[i+11]===material.mirror){
          const p=v.slice(i,i+3),n=v.slice(i+3,i+6),d=(x-p[0])*n[0]+(y-p[1])*n[1]+(z-p[2])*n[2];
          const q=project(p[0],p[1],p[2]+.35);
          if(d>.04&&q.depth>.05&&q.x>-w*.3&&q.x<w*1.3&&q.y>-h*.3&&q.y<h*1.3){mirror={p,n,d};break;}
        }
      }
      const dynamic=objects.vertices.length?upload(gl,moving,objects,gl.DYNAMIC_DRAW):null;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(shader);
      gl.viewport(0,0,w,h);gl.clearColor(.009+storm*.095,.014+storm*.12,.025+storm*.17,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,scene.light);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,detail);
      gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,humanAtlas.tex);gl.uniform1i(gl.getUniformLocation(shader,"humanAtlas"),3);gl.uniform1f(gl.getUniformLocation(shader,"humanAtlasReady"),humanAtlas.ready?1:0);
      gl.uniform1f(uniforms.mirrorReady,0);gl.uniform1f(uniforms.mirrorPass,0);gl.uniform2f(uniforms.mirrorViewport,w,h);
      gl.uniform3f(uniforms.camera,x,y,z);gl.uniform3fv(uniforms.right,right);
      gl.uniform3fv(uniforms.forward,front);gl.uniform3fv(uniforms.up,up);
      gl.uniform2f(uniforms.lens,2*F/w,2*F/h);gl.uniform1f(uniforms.time,t);
      gl.uniform1f(uniforms.storm,storm);
      // Reflect the entire scene about the physical door plane, then sample the
      // projected image at the matching screen pixel. No baked room image.
      if(mirror){
        resizeMirror(w,h);
        gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,mirrorBlank);
        gl.bindFramebuffer(gl.FRAMEBUFFER,mirrorFrame);gl.viewport(0,0,mirrorWidth,mirrorHeight);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        const {p,n,d}=mirror,reflect=a=>{const k=a[0]*n[0]+a[1]*n[1]+a[2]*n[2];return a.map((v,i)=>v-2*k*n[i]);};
        gl.uniform3fv(uniforms.camera,[x-2*d*n[0],y-2*d*n[1],z-2*d*n[2]]);
        gl.uniform3fv(uniforms.right,reflect(right));gl.uniform3fv(uniforms.up,reflect(up));gl.uniform3fv(uniforms.forward,reflect(front));
        gl.uniform4f(uniforms.mirrorPlane,...n,-p.reduce((sum,v,i)=>sum+v*n[i],0));gl.uniform1f(uniforms.mirrorPass,1);
        for(const {chunk,level,offset} of visibleChunks){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,floor(level).light);gl.uniform1f(uniforms.floorOffset,offset);draw(chunk);}
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,scene.light);gl.uniform1f(uniforms.floorOffset,0);if(dynamic)draw(dynamic);
        if(props.mirrorSelf){
          const self=new Mesh();addSurvivor(self,props.mirrorSelf,false);
          if(self.vertices.length)draw(upload(gl,mirrorActor,self,gl.DYNAMIC_DRAW));
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
        gl.uniform1f(uniforms.mirrorPass,0);gl.uniform1f(uniforms.mirrorReady,1);
        gl.uniform3f(uniforms.camera,x,y,z);gl.uniform3fv(uniforms.right,right);gl.uniform3fv(uniforms.up,up);gl.uniform3fv(uniforms.forward,front);
        gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,mirrorTexture);
      }else{gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,mirrorBlank); }
      for(const {chunk,level,offset} of visibleChunks){
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,floor(level).light);
        gl.uniform1f(uniforms.floorOffset,offset);draw(chunk);
      }
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,scene.light);
      gl.uniform1f(uniforms.floorOffset,0);if(dynamic)draw(dynamic);
      if(panes.vertices.length){
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
        draw(upload(gl,glassBuffer,panes,gl.DYNAMIC_DRAW));gl.depthMask(true);gl.disable(gl.BLEND);
      }
      for(const o of decor[f])if(visible(o)&&(o.type==='chandelier'||o.type==='lantern')){
        const d=Math.hypot(o.x-x,o.y-y);
        if(d<23)glow(o.x,o.y,o.type==='lantern'?1.47:3.04,o.type==='lantern'?.54:1.0,[255,129,49]);
      }
      if(halo.vertices.length){
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
        draw(upload(gl,glows,halo,gl.DYNAMIC_DRAW));gl.depthMask(true);gl.disable(gl.BLEND);
      }
      if(props.heldItem)drawHeldItem(props.heldItem,props.heldLook,camera,front,right,up,F,w,h,draw,props.heldActivation);
      return {labels,project,F};
    }
    return {render,prepare:floor};
  }

  return {create,itemPortrait,itemGeometry,heldMesh};
})();
