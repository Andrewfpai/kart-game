/* ---------- Abyss Dive: a map about the SUBMARINE, with two LONG dives per lap ----------
   Lap (about 2.8 km): the harbour quay (start), down the slipway into DIVE 1 "Sunlit Reef" (about 920 m: a kelp maze with
   bubble-stream fast lanes, a drop into a sunken galleon's graveyard with fallen masts, a swinging anchor and ghost cannons,
   coral arches, swordfish alley, circling sharks), up the beach onto the lighthouse island, off the cliff (a short flight) and
   PLUNGE into DIVE 2 "The Abyss" (about 890 m: a black trench with stinging jellyfish, a volcano with hot vents and lava bombs,
   sea serpents, a whale skeleton, an anglerfish with a glowing lure, a crusher gate), then a BREACH: a dolphin leap home.
   Pictures: only the game's shared textures (grass, bark, palm fronds, planks, stone, vrock, j_water_normal) and the
   reef/, coast/ and storm/ folders (sand, caustics, kelp, coral rock, cliff, glow, shaft). Everything else is drawn by code. */
(()=>{
const ID='abyss',SEA=0,PI_=Math.PI,TAU_=Math.PI*2;
let sd=5150;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,r2=n=>(rnd()-.5)*2*n;
const md=(a,b)=>((a%b)+b)%b;
const U={t:{value:0}};   // shader clock (water, kelp, jellies, embers, fish)
let C=null;              // this map's live state (made in build, animated in frame)
let P_=null,N_=900,SP_=3,NR_=null,T_=null,HEAD_=null;   // engine track arrays, copied once per build (the window bridge is slow inside big loops)
const SM=o=>new THREE.MeshStandardMaterial(o);
const TXC={};const ctex=(k,...a)=>TXC[k]||(TXC[k]=canvasTex(...a));   // canvas pictures are made once and reused
const noise=(x,z)=>Math.sin(x*.023+1.1)*Math.sin(z*.019+.7)*.6+Math.sin(x*.051-.4)*Math.sin(z*.047+1.3)*.3+Math.sin((x-z)*.11)*.1;
const safe=(f,n)=>{try{f();}catch(e){console.warn('abyss: '+n+' skipped',e);}};

// ---- the lap: named places on it ----
const PT={start:[0,300],quay:[210,290],z1a:[280,250],z1b:[-30,-190],isl:[-110,-215],aira:[-190,-200],z2a:[-300,-100],z2b:[-350,215],land:[-270,305]};
const CTRL=[[0,300],[110,305],[210,290],[280,250],[340,190],[380,100],[375,-5],[310,-80],[230,-50],[170,40],[100,20],[80,-70],[30,-140],[-30,-190],
  [-110,-215],[-190,-200],[-250,-160],[-300,-100],[-320,-20],[-260,20],[-180,0],[-110,-25],[-45,30],[-65,120],[-140,170],[-220,150],[-280,110],
  [-340,150],[-350,230],[-310,295],[-200,312],[-100,305]];
// road heights: the harbour quay at 1.6 m (low enough for the quay-edge colliders), slipways at 0.6, the island climbs to its cliff at 9
const HEIGHTS=[[PT.start,1.6],[PT.quay,1.6],[PT.z1a,.6],[PT.z1b,.6],[PT.isl,4],[PT.aira,9],[PT.z2a,0],[PT.z2b,0],[PT.land,1.6]];

// ---- moving dangers (zone movers). Each path is a pure function of the race clock t ----
const MV=(key,path,r,len,effect)=>({kind:'mover',get mesh(){return C&&C.mv?C.mv[key]:undefined;},path,r,len,effect});
function clk(t){if(C&&t<C.cm)C.cm=t;return t;}   // remember the engine's clock (the smallest t asked this frame) for the warning lights
function hzStatic(k){return t=>{clk(t);const H=C&&C.hz[k];return H?H.o:null;};}
function anchorPath(t){clk(t);const H=C&&C.hz.anchor;if(!H)return null;const th=.95*Math.sin(TAU_*t/4.6),s=Math.sin(th)*H.L,o=H.o;
  o.x=H.px+H.nx*s;o.z=H.pz+H.nz*s;o.y=H.py-Math.cos(th)*H.L;o.rz=th;return o;}
function cannonPath(k,t){clk(t);const H=C&&C.hz['cb'+k];if(!H)return null;const ph=md(t+H.off,3.6);if(ph>1.05)return null;
  const f=ph/1.05,lat=-20+44*f,o=H.o;o.x=H.x+H.nx*lat;o.z=H.z+H.nz*lat;o.y=H.y+H.d*f+2*Math.sin(PI_*f);return o;}
function swordPath(k,t){clk(t);const H=C&&C.hz['sw'+k];if(!H)return null;const ph=md(t+H.off,4.4);if(ph>1.2)return null;
  const f=ph/1.2,lat=H.dir*(-28+56*f),o=H.o;o.x=H.x+H.nx*lat;o.z=H.z+H.nz*lat;o.y=H.y+1.5*Math.sin(PI_*f);return o;}
function sharkPath(k,t){clk(t);const H=C&&C.hz['sh'+k];if(!H)return null;const a=H.w*t+H.ph,c=Math.cos(a),s=Math.sin(a),o=H.o;
  o.x=H.x+(H.nx*c+H.tx*s)*H.R;o.z=H.z+(H.nz*c+H.tz*s)*H.R;o.y=H.y+1.2*Math.sin(t*.7+H.ph);o.ry=H.h-a+(H.w<0?PI_:0);o.rz=H.w>0?-.3:.3;return o;}
function jellyPath(k,t){clk(t);const H=C&&C.hz['jl'+k];if(!H)return null;const o=H.o,lat=H.lat+1.6*Math.sin(t*.37+H.ph);
  o.x=H.x+H.nx*lat;o.z=H.z+H.nz*lat;o.y=H.y+H.A*Math.sin(TAU_*t/H.P+H.ph);o.ry=t*.3+H.ph;return o;}
function bombPath(k,t){clk(t);const H=C&&C.hz['bm'+k];if(!H)return null;const ph=md(t+H.off,3.1);if(ph>1.5)return null;
  const o=H.o;o.x=H.x;o.z=H.z;o.y=H.y-15+29*(ph/1.5);o.rx=t*4;o.ry=t*3;return o;}
function serpentPath(k,t){clk(t);const H=C&&C.hz['sp'+k];if(!H)return null;const a=TAU_*t/H.P+H.ph,lat=46*Math.sin(a),o=H.o;
  o.x=H.x+H.nx*lat;o.z=H.z+H.nz*lat;o.y=H.y+2*Math.sin(t*.8+H.ph);o.ry=H.h+PI_/2*Math.max(-1,Math.min(1,4*Math.cos(a)));return o;}   // turns round (a U-turn) far out at each end
function anglerPath(t){clk(t);const H=C&&C.hz.ang;if(!H)return null;const o=H.o,lat=6*Math.sin(TAU_*t/7);
  o.x=H.x+H.nx*lat;o.z=H.z+H.nz*lat;o.y=H.y+2.5*Math.sin(TAU_*t/5.3);o.ry=H.h+PI_+.3*Math.sin(t*.5);return o;}   // it faces the swimmers coming at it
function crushOpen(t){const ph=md(t,4.6);return ph<2.2?1:ph<2.8?1-sstep(2.2,2.8,ph):ph<3.5?0:sstep(3.5,4.2,ph);}   // open, slam shut, shut, open again
function crushPath(k,side,inner,t){clk(t);const H=C&&C.hz[k];if(!H)return null;const lat=side*(inner+14*crushOpen(t)),o=H.o;   // shut: 4 pillars fill the whole width
  o.x=H.x+H.nx*lat;o.z=H.z+H.nz*lat;o.y=H.y;return o;}

// ---- the zones ----
// DIVE 1, bright and turquoise: kelp maze (u .1-.34, kelp slows you, bubble streams are the fast lanes), the galleon graveyard (.4-.56),
// coral arches on the climb (.62-.67), swordfish alley (.7-.8), sharks (.84-.9), up the beach
const Z1D={kind:'water',a:PT.z1a,b:PT.z1b,r:14,ry:7,surface:SEA,tint:0x1a8ea4,fogFar:115,
  depth:[[0,0],[.06,10],[.2,11],[.34,12],[.365,13],[.395,21],[.56,21],[.6,18],[.66,9],[.8,10],[.88,8],[1,0]],
  rings:[[.035,0,-1],[.17,9,0],[.27,0,1],[.38,0,-2],[.44,6,2],[.6,0,-1],[.645,0,2],[.75,0,0],[.87,0,0],[.95,0,0]],
  currents:[[.1,.135,0,0],[.155,.185,9,0],[.205,.235,-8,0],[.255,.285,0,0],[.3,.33,8,0]],
  kelp:[[.12,-9.5,4.5],[.12,9.5,4.5],[.17,-6,8],[.22,6,8],[.27,-9.5,4.5],[.27,9.5,4.5],[.315,-6,8]],
  hazards:[MV('mastA',hzStatic('mastA'),.9,8,'bump'),MV('mastB',hzStatic('mastB'),.9,8,'bump'),MV('anchor',anchorPath,1.8,0,'bump'),
    ...[0,1,2].map(k=>MV('cb'+k,t=>cannonPath(k,t),.8,0,'spin')),
    ...[0,1,2,3].map(k=>MV('sw'+k,t=>swordPath(k,t),.7,1.8,'spin')),
    ...[0,1].map(k=>MV('sh'+k,t=>sharkPath(k,t),1.1,2.2,'bump'))]};
// the cliff leap off the lighthouse island, straight into the trench
const A1D={kind:'air',a:PT.aira,b:PT.z2a,r:14,ramp:{len:30,rise:3},rings:[[.32,0,1]],into:'water'};
// DIVE 2, pitch dark: jellyfish (.08-.28), volcano vents + lava bombs (.34-.5), sea serpents (.56/.64), whale skeleton (.69-.78),
// anglerfish (.8), crusher gate (.9), breach
const Z2D={kind:'water',a:PT.z2a,b:PT.z2b,r:13,ry:7,surface:SEA,tint:0x04182a,fogFar:56,out:'air',
  depth:[[0,0],[.045,24],[.28,24],[.37,15],[.45,12],[.5,17],[.55,24],[.6,26],[.8,26],[.86,21],[.91,26],[.955,26],[1,0]],
  rings:[[.06,0,-2],[.17,-6,2],[.25,5,-3],[.39,-6,5],[.47,6,5],[.6,0,0],[.73,0,-3],[.785,0,2],[.86,0,0],[.935,0,0]],
  currents:[[.34,.4,-6,5],[.44,.5,6,5],[.7,.76,0,-3]],
  hazards:[...Array.from({length:10},(_,k)=>MV('jl'+k,t=>jellyPath(k,t),1.3,0,'slow')),
    ...[0,1,2].map(k=>MV('bm'+k,t=>bombPath(k,t),1.1,0,'spin')),
    ...[0,1].map(k=>MV('sp'+k,t=>serpentPath(k,t),1.5,9,'bump')),
    MV('ang',anglerPath,3.4,1.5,'spin'),
    ...[['crL',1,3],['crR',-1,3],['crL2',1,9.8],['crR2',-1,9.8]].map(([k,s,i0])=>MV(k,t=>crushPath(k,s,i0,t),2.4,9,'bump'))]};
// the dolphin leap back onto the harbour quay
const A2D={kind:'air',a:PT.z2b,b:PT.land,r:12,rings:[[.42,0,0]]};
const HINTS=[[Z1D,.085,'🌿 Kelp maze! Kelp slows you, bubble streams are fast lanes'],[Z1D,.4,'☠ Galleon graveyard: masts, a swinging anchor, ghost cannons!'],
  [Z1D,.69,'🗡 Swordfish alley: they dart across like torpedoes!'],[Z1D,.82,'🦈 Sharks!'],
  [Z2D,.07,'🪼 Jellyfish: they sting and slow you'],[Z2D,.33,'🌋 Ride the hot vents up, dodge the lava bombs!'],
  [Z2D,.53,'🐍 Sea serpents ahead!'],[Z2D,.75,'💡 Do NOT follow the light...'],[Z2D,.88,'⚠ Crusher gate: time it!']];

/* ================= helpers ================= */
const idxOf=([x,z])=>{let b=0,bd=1e18;for(let i=0;i<N_;i++){const d=(P_[i].x-x)**2+(P_[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;};
const inR=(i,a,b)=>((i-a+N_)%N_)<=((b-a+N_)%N_);
const zoneOf=d=>ZONES.find(z=>z.def===d);
// a snapshot of the zone path at fraction u: position, heading, sideways (n) and forward (t) directions
function fr(Z,u){const b=zoneBase(Z,Math.max(0,Math.min(1,u))*Z.len);return {x:b.x,y:b.y,z:b.z,h:b.h,nx:b.nx,nz:b.nz,tx:Math.sin(b.h),tz:Math.cos(b.h),sl:b.sl};}
const at=(f,lat,dy=0,al=0)=>[f.x+f.nx*lat+f.tx*al,f.y+dy,f.z+f.nz*lat+f.tz*al];
// glue geometries into one (position, normal, uv): works for any mix of indexed and plain geometries
function mg(list){let n=0;const parts=list.map(g=>{g=g.index?g.toNonIndexed():g;if(!g.attributes.normal)g.computeVertexNormals();n+=g.attributes.position.count;return g;});
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2);let o=0;
  for(const g of parts){const c=g.attributes.position.count;pos.set(g.attributes.position.array.subarray(0,c*3),o*3);nor.set(g.attributes.normal.array.subarray(0,c*3),o*3);
    if(g.attributes.uv)uv.set(g.attributes.uv.array.subarray(0,c*2),o*2);o+=c;}
  const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.BufferAttribute(pos,3));out.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  out.setAttribute('uv',new THREE.BufferAttribute(uv,2));out.computeBoundingSphere();return out;}
// many copies in one draw: [x,y,z,ry,sx,sy,sz,rx,rz,color]
function inst(geo,mat,list,o={}){if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length),q=new THREE.Object3D(),c=new THREE.Color();
  list.forEach(([x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0,col],k)=>{q.position.set(x,y,z);q.rotation.set(rx,ry,rz,'YXZ');q.scale.set(sx,sy,sz);q.updateMatrix();im.setMatrixAt(k,q.matrix);
    if(col!=null)im.setColorAt(k,c.setHex(col).convertSRGBToLinear());});
  im.castShadow=!!o.shadow;im.receiveShadow=o.recv!==false;im.frustumCulled=false;if(o.ro!=null)im.renderOrder=o.ro;world.add(im);return im;}
// keep a moving mesh out of the 'merge everything that stands still' step (a mesh with a child is never merged)
function keep(o){o.traverse(c=>{if(c.isMesh&&!c.isInstancedMesh&&!c.children.length)c.add(new THREE.Object3D());});return o;}
function glowSprite(col,s,fog,op){const m=new THREE.SpriteMaterial({map:atex('storm/glow.png'),color:col,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,fog});
  const sp=new THREE.Sprite(m);sp.scale.set(s,s,1);return sp;}
function zp(keys,u){if(!keys||!keys.length)return 0;if(u<=keys[0][0])return keys[0][1];   // the same height curve as the engine's zone profiles
  for(let k=1;k<keys.length;k++)if(u<keys[k][0]){const a=keys[k-1],b=keys[k],t=(u-a[0])/(b[0]-a[0]),m=b[2],e=m==='lin'?t:m==='in'?t*t:m==='out'?1-(1-t)*(1-t):t*t*(3-2*t);return a[1]+(b[1]-a[1])*e;}
  return keys[keys.length-1][1];}

/* ================= the trench path: put the drops and climbs back ================= */
// The engine shapes a chained (plunge + breach) dive as: a 32° dive down, a FLAT bottom at the deepest depth of each half, a 30° climb up.
// That would make the whole trench one flat floor, so here the middle part gets this map's own profile back (the dive-in and the
// climb-out stay exactly as the engine made them). The kart, the camera, rings and currents all read the path live; the ring meshes are moved.
function reprofile(){const Z=zoneOf(Z2D);if(!Z||!Z.prev||!Z.next)return;const len=Z.len,ys=[];
  for(let j=0;j<=len;j++)ys.push(P_[(Z.a+j)%N_].y);
  let d1=0,d2=0;for(let j=1;j<len*.5;j++)d1=Math.min(d1,ys[j]);for(let j=Math.floor(len*.5);j<len;j++)d2=Math.min(d2,ys[j]);
  let j1=-1,j2=-1;for(let j=1;j<len*.5;j++)if(ys[j]<=d1+.05){j1=j;break;}for(let j=len-1;j>=len*.5;j--)if(ys[j]<=d2+.05){j2=j;break;}
  if(j1<0||j2<=j1)return;
  for(let j=j1;j<=j2;j++)P_[(Z.a+j)%N_].y=Math.max(ys[j],Z.S-zp(Z2D.depth,j/len));
  const SL=SLOPE;if(SL)for(let j=Math.max(1,j1-2);j<=Math.min(len-1,j2+2);j++){const i=(Z.a+j)%N_;SL[i]=(P_[(i+1)%N_].y-P_[(i-1+N_)%N_].y)/(2*SP_);}
  for(const r of Z.rings)if(r.m){const b=zoneBase(Z,r.j);r.m.position.set(b.x+b.nx*r.x,b.y+r.y,b.z+b.nz*r.x);r.m.rotation.set(-Math.atan(b.sl),b.h,0,'YXZ');}}
// the volcano: 40 m beside the trench at u .42, on the side with more room
function volcanoAt(Z){const f=fr(Z,.42),j0=Math.round(.3*Z.len),j1=Math.round(.55*Z.len);let best=null,bd=-1;
  for(const s of [1,-1]){const p=at(f,s*40);let m=1e18;for(let i=0;i<N_;i+=2){const j=(i-Z.a+N_)%N_;if(j>=j0&&j<=j1)continue;m=Math.min(m,(P_[i].x-p[0])**2+(P_[i].z-p[2])**2);}
    if(m>bd){bd=m;best={x:p[0],z:p[2],top:-5,base:-32};}}return best;}

/* ================= the ground: mainland, harbour, island, reef plateau, canyons under the dives ================= */
function reshape(){const T0=TERR;if(!T0)return;const n=T0.n,step=T0.step,x0=T0.x0,h=T0.h,ZS=ZONES,HWr=HW;
  const key=(a,b)=>(a+4096)*8192+(b+4096);
  const RC=32,rh=new Map();for(const q of ROADPTS){const k=key(Math.floor(q.x/RC),Math.floor(q.z/RC));let b=rh.get(k);if(!b)rh.set(k,b=[]);b.push(q);}
  const ZC=24,zh=new Map();for(const Z of ZS)for(let j=0;j<=Z.len;j++){const p=P_[(Z.a+j)%N_],k=key(Math.floor(p.x/ZC),Math.floor(p.z/ZC));let b=zh.get(k);if(!b)zh.set(k,b=[]);b.push(Z.i,j,p.x,p.z);}
  const nz=Math.max(1,ZS.length),bd=new Float64Array(nz),bj=new Int32Array(nz),Z2=zoneOf(Z2D);
  const iLand=idxOf(PT.land),iZ1a=idxOf(PT.z1a),iZ1b=idxOf(PT.z1b),iAir=idxOf(PT.aira),V=C.V;
  for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){const x=x0+ix*step,z=x0+iz*step,nn=noise(x,z);
    // the reef plateau, about 8 m deep, falling to deep sea at the edge of the map
    let H=-8+2.2*nn-30*sstep(395,470,Math.max(Math.abs(x),Math.abs(z)));
    // the mainland north of the harbour: green hills
    const cz=322+9*noise(x*.7,40)-Math.max(0,x-250)*1.1,Lm=sstep(-4,14,z-cz)*sstep(470,430,Math.abs(x));
    if(Lm>0){const Hm=1.3+27*sstep(350,470,z+16*nn)+2*Math.abs(noise(x*2.1,z*2.1));H+=(Hm-H)*Lm;}
    // land along the roads: a quay on the harbour's sea side, the island around its road
    let q=null,dq=1e18;{const cx=Math.floor(x/RC),cz2=Math.floor(z/RC);for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const B=rh.get(key(cx+a,cz2+b));if(!B)continue;
      for(const p of B){const d=(p.x-x)**2+(p.z-z)**2;if(d<dq){dq=d;q=p;}}}}
    const dR=q?Math.sqrt(dq):999;let quay=false;
    if(q&&dR<80){
      if(inR(q.i,iLand,iZ1a)){const s=-Math.sign(q.nz)||1,lat=((x-q.x)*q.nx+(z-q.z)*q.nz)*s;
        if(lat>0){quay=true;if(dR<HWr+6)H=q.y-.3;}
        else{const L=1-sstep(48,64,dR),Hr=q.y-.3+1.2*sstep(HWr+6,40,dR)*(.5+.5*nn);H+=(Hr-H)*L;}}
      else if(inR(q.i,iZ1b,iAir)){const R0=40+10*noise(x*1.7,z*1.7),L=1-sstep(R0-8,R0+12,dR);let Hr=q.y-.3+4*sstep(HWr+8,30,dR)*(.6+.4*nn);Hr+=(.3-Hr)*sstep(R0-16,R0-2,dR);H+=(Hr-H)*L;}}
    // nearest point of each zone path
    bd.fill(1e18);{const cx=Math.floor(x/ZC),cz2=Math.floor(z/ZC);for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){const B=zh.get(key(cx+a,cz2+b));if(!B)continue;
      for(let k=0;k<B.length;k+=4){const d=(B[k+2]-x)**2+(B[k+3]-z)**2,zi=B[k];if(d<bd[zi]){bd[zi]=d;bj[zi]=B[k+1];}}}}
    // the trench: high jagged rims on both sides
    if(Z2&&bd[Z2.i]<1e17){const d=Math.sqrt(bd[Z2.i]),band=Z2.r+11,top=-3.5+2.5*noise(x*1.9,z*1.9);if(H<top)H+=(top-H)*(1-sstep(band,band+25,d));}
    // the volcano beside the trench (with a crater)
    if(V){const dv=Math.hypot(x-V.x,z-V.z);if(dv<34){let c=V.base+(V.top-V.base)*Math.pow(1-dv/34,1.4)+1.2*noise(x*3,z*3);if(dv<6)c-=4.5*(1-dv/6)*(1-dv/6);H=Math.max(H,c);}}
    // carve: the sea floor is always well below the dive path (path - room - 2.2 m), with canyon walls beside it; open sea under the flights
    for(const Z of ZS){const d2=bd[Z.i];if(d2>=1e17)continue;const d=Math.sqrt(d2),j=bj[Z.i],y=P_[(Z.a+j)%N_].y,u=j/Z.len;
      if(Z.air){const w=Z.def===A1D?sstep(0,3,j):sstep(Z.len-2,Z.len-10,j);if(w<=0)continue;const fl=-9+1.5*nn,prof=d<24?fl:fl+60*sstep(24,44,d);H=Math.min(H,prof+(1-w)*200);continue;}
      const open=(Z.prev?1:sstep(0,30/SP_,j))*(Z.next?1:sstep(Z.len,Z.len-60/SP_,j)),bed=y-Z.ry*open-2.2+.5*noise(x*3.1,z*3.1);
      const one=Z.def===Z1D,ex=one?20*sstep(.39,.43,u)*sstep(.61,.57,u):0,f0=Z.r+2+ex,W=one?12:9,top=one?-6+1.5*nn:-3.5+2.5*noise(x*1.9,z*1.9);
      const rim=Math.max(top,bed),band=f0+W,prof=d<f0?bed:d<band?bed+(rim-bed)*sstep(f0,band,d):rim+60*sstep(band,band+20,d);
      H=Math.min(H,prof);}
    // flat ground right beside the road (a hard edge at the quay: the stone wall hides it)
    if(q&&dR<HWr+14&&!q.bridge){let t=quay?(dR<HWr+6?0:1):sstep(q.hw+1.5,q.hw+12,dR);
      if(q.edge){const along=((x-q.x)*T_[q.i].x+(z-q.z)*T_[q.i].z)*q.edge;if(along>0)t=Math.max(t,sstep(0,2.5,along));}
      H=(q.y-.3)+(H-(q.y-.3))*t;}
    h[iz*n+ix]=H;}
  let ter=null;world.traverse(o=>{if(o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.widthSegments===n-1)ter=o;});
  if(ter){const pa=ter.geometry.attributes.position;for(let i=0;i<pa.count;i++){const ix=Math.round((pa.getX(i)-x0)/step),iz=Math.round((pa.getZ(i)-x0)/step);pa.setY(i,h[iz*n+ix]);}
    pa.needsUpdate=true;ter.geometry.computeVertexNormals();ter.geometry.computeBoundingSphere();ter.material=groundMat();ter.receiveShadow=true;}}

// grass on land, sand at and under the water, cliff rock where steep (dark volcanic rock deep down), caustics in the shallows, darker with depth
function groundMat(){
  const m=SM({map:atex('grass_color.jpg'),normalMap:atex('grass_normal.jpg',{srgb:false}),roughness:.95,color:0xc8d8a0});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{sandMap:{value:atex('reef/sand_color.jpg')},rockMap:{value:atex('coast/cliff_color.jpg')},deepMap:{value:atex('vrock_color.jpg')},caust:{value:atex('reef/caustics.jpg',{srgb:false})},uT:U.t});injectWorldPos(sh);
    sh.vertexShader=sh.vertexShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n  vWN=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader=sh.fragmentShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;\nuniform sampler2D sandMap;\nuniform sampler2D rockMap;\nuniform sampler2D deepMap;\nuniform sampler2D caust;\nuniform float uT;')
      .replace('#include <map_fragment>',`vec4 texelColor=texture2D(map,vWP.xz*.09);texelColor=mapTexelToLinear(texelColor);diffuseColor*=texelColor;
    float pn=sin(vWP.x*.043+1.7)*sin(vWP.z*.051-.3)+.5*sin(vWP.x*.11+vWP.z*.07);diffuseColor.rgb*=.88+.12*pn;
    vec3 sdc=pow(texture2D(sandMap,vWP.xz*.09).rgb,vec3(2.2))*vec3(1.0,.95,.82);
    float sw=1.0-smoothstep(1.4,3.2,vWP.y+.6*pn);diffuseColor.rgb=mix(diffuseColor.rgb,sdc,sw);
    vec3 an=abs(normalize(vWN));an=pow(an,vec3(3.0));an/=an.x+an.y+an.z;
    vec3 rk=texture2D(rockMap,vWP.zy*.05).rgb*an.x+texture2D(rockMap,vWP.xz*.05).rgb*an.y+texture2D(rockMap,vWP.xy*.05).rgb*an.z;rk=pow(rk,vec3(2.2))*1.1;
    vec3 dk=texture2D(deepMap,vWP.zy*.06).rgb*an.x+texture2D(deepMap,vWP.xz*.06).rgb*an.y+texture2D(deepMap,vWP.xy*.06).rgb*an.z;dk=pow(dk,vec3(2.2))*.75;
    rk=mix(rk,dk,1.0-smoothstep(-20.0,-9.0,vWP.y));
    float steep=1.0-smoothstep(.55,.8,abs(vWN.y));diffuseColor.rgb=mix(diffuseColor.rgb,rk,steep);
    float dep=clamp(-vWP.y/32.0,0.0,1.0);diffuseColor.rgb*=mix(vec3(1.0),vec3(.42,.72,.78),smoothstep(0.0,.2,dep));diffuseColor.rgb*=1.0-.6*smoothstep(.35,1.0,dep);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float uw=1.0-smoothstep(-1.5,-.2,vWP.y);float shal=smoothstep(-22.0,-5.0,vWP.y);
    float ca=texture2D(caust,vWP.xz*.05+vec2(uT*.02,uT*.013)).r;float cb=texture2D(caust,vWP.xz*.071+vec2(-uT*.015,uT*.018)).r;
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(.65,.95,1.0)*pow(min(ca,cb)*1.8,1.6)*1.5*uw*shal;`);};
  m.customProgramCacheKey=()=>'abyssGround';return m;}

// the terrain engine adds jungle things (trees, palms, big-leaf plants, rocks) and a high ring round the map: this map is an open sea instead
function clearJungle(){const kill=[],tc=k=>texCache[k];
  const bad=new Set([tc('leaves.png|1,1'),tc('j_frond.png|1,1'),tc('bark_color.jpg|1,3'),tc('j_rock_color.jpg|1,1')].filter(Boolean));
  world.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(Array.isArray(m)){if(o.geometry.parameters&&o.geometry.parameters.width===4.6)kill.push(o);return;}
    if(o.isInstancedMesh&&(bad.has(m.map)||m.color&&(m.color.getHex()===0xb9a58c||m.color.getHex()===0xb39d82)))kill.push(o);
    else if(o.geometry.type==='TubeGeometry'&&m.color&&m.color.getHex()===0x9b8460)kill.push(o);
    else if(o.geometry.type==='ShapeGeometry'&&o.position.y===29)kill.push(o);});
  for(const o of kill)o.parent.remove(o);
  for(const g of grassList)g.parent&&g.parent.remove(g);grassList.length=0;JPLANT_M=null;}

// the sea: one big sheet, seen from above and from below; a dark floor far out past the edge of the map
function water(){const nm=atex('j_water_normal.jpg',{srgb:false,rep:[90,90]});
  const m=SM({color:0x13788f,roughness:.06,metalness:.1,normalMap:nm,normalScale:new THREE.Vector2(.35,.35),transparent:true,opacity:.8,side:THREE.DoubleSide});
  m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    if(!gl_FrontFacing){diffuseColor.rgb=vec3(.4,.8,.88);}`);};m.customProgramCacheKey=()=>'abyssWater';
  const g=new THREE.PlaneGeometry(3000,3000,1,1);g.rotateX(-PI_/2);const w=new THREE.Mesh(g,m);w.position.y=SEA;w.renderOrder=2;world.add(w);WATER.push(nm);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(5000,5000).rotateX(-PI_/2),SM({color:0x24505c,roughness:1}));fl.position.y=-40;world.add(fl);}
// tiny specks drifting round the camera under water
function plankton(){const pp=[];for(let k=0;k<1200;k++)pp.push(r2(30),r2(30),r2(30));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));
  const camU={value:new THREE.Vector3()},m=new THREE.PointsMaterial({map:atex('reef/dot.png'),size:.16,color:0xcff6ff,transparent:true,opacity:.75,depthWrite:false});
  m.onBeforeCompile=sh=>{sh.uniforms.uCam=camU;sh.vertexShader=sh.vertexShader.replace('void main() {','uniform vec3 uCam;\nvoid main() {').replace('#include <begin_vertex>','#include <begin_vertex>\n  transformed=mod(transformed-uCam+30.0,60.0)-30.0+uCam;transformed.y=min(transformed.y,-.8);');};
  m.customProgramCacheKey=()=>'abyssPlank';const sp=new THREE.Points(g,m);sp.frustumCulled=false;sp.onBeforeRender=(r,s_,cam)=>camU.value.copy(cam.position);world.add(sp);}

/* ================= on land: the quay, the harbour town, palms, piers, boats, the lighthouse ================= */
function harbour(){const iL=idxOf(PT.land),iQ=idxOf(PT.z1a),i0=(iL+3)%N_,len=((iQ-2-i0)+N_)%N_;const pos=[],ix=[],bol=[];
  for(let j=0;j<=len;j++){const i=(i0+j)%N_,p=P_[i],n=NR_[i],s=-Math.sign(n.z)||1,top=p.y+.15,bot=-8;
    for(const [o,y] of [[HW+5.2,top],[HW+7,top],[HW+7,bot]])pos.push(p.x+n.x*s*o,y,p.z+n.z*s*o);
    if(j){const a=(j-1)*3,b=j*3;ix.push(a,b,a+1,b,b+1,a+1,a+1,b+1,a+2,b+1,b+2,a+2);}
    colliders.push({x:p.x+n.x*s*(HW+5.4),z:p.z+n.z*s*(HW+5.4),r:1.4});   // the quay edge stops you driving into the harbour
    if(j%5===0)bol.push([p.x+n.x*s*(HW+6.1),top+.35,p.z+n.z*s*(HW+6.1),0]);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(ix);g.computeVertexNormals();
  const wall=new THREE.Mesh(g,triMat('stone',{scale:.12,color:0xd6cfc0,side:THREE.DoubleSide}));wall.receiveShadow=true;world.add(wall);
  inst(new THREE.CylinderGeometry(.28,.34,.7,8),SM({color:0x2b2e33,roughness:.5,metalness:.6}),bol);
  // two wooden piers out into the harbour
  const plank=SM({map:atex('j_planks_color.jpg'),color:0xa58a6a,roughness:.85}),posts=[];
  for(const pt of [[-150,309],[120,303]]){const i=idxOf(pt),p=P_[i],n=NR_[i],s=-Math.sign(n.z)||1,ry=Math.atan2(n.x*s,n.z*s),L=30;
    const d=new THREE.Mesh(new THREE.BoxGeometry(3.6,.35,L),plank);d.position.set(p.x+n.x*s*(HW+7+L/2),p.y-.05,p.z+n.z*s*(HW+7+L/2));d.rotation.y=ry;d.castShadow=d.receiveShadow=true;world.add(d);
    for(let k=0;k<=6;k++)for(const sx of [-1,1]){const o=HW+7+k*L/6;posts.push([p.x+n.x*s*o+Math.cos(ry)*sx*1.6,p.y-4.6,p.z+n.z*s*o-Math.sin(ry)*sx*1.6,0]);}}
  inst(new THREE.CylinderGeometry(.18,.18,9,6),SM({color:0x5a4a3a,roughness:.9}),posts);
  // boats bobbing in the harbour
  C.boats=[];const bc=[0xd8452e,0x2f7fc4,0xf2c230,0xffffff,0x3fae6a,0xe07a2a],full=(iQ-iL+N_)%N_;
  for(let k=0;k<6;k++){const i=(iL+20+Math.floor(k*(full-40)/6))%N_,p=P_[i],n=NR_[i],s=-Math.sign(n.z)||1,o=HW+15+rnd()*14;
    const b=boat(bc[k]);b.position.set(p.x+n.x*s*o,SEA+.25,p.z+n.z*s*o);const ry=HEAD_[i]+r2(.5);b.rotation.y=ry;world.add(keep(b));C.boats.push({g:b,y:SEA,ph:rnd()*6,ry});}}
function boat(col){const g=new THREE.Group();const hull=new THREE.SphereGeometry(1,14,6,0,TAU_,PI_/2,PI_/2);hull.scale(1.4,1,3.4);
  g.add(new THREE.Mesh(hull,SM({color:col,roughness:.5,side:THREE.DoubleSide})));
  const deck=new THREE.CircleGeometry(1,14);deck.rotateX(-PI_/2);deck.scale(1.35,1,3.3);deck.translate(0,.05,0);g.add(new THREE.Mesh(deck,SM({map:atex('j_planks_color.jpg'),color:0xb89a72,roughness:.8})));
  const cab=new THREE.Mesh(new THREE.BoxGeometry(1.7,1.2,1.9),SM({color:0xf4f2ea,roughness:.6}));cab.position.set(0,.65,-.7);g.add(cab);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,5,6),SM({color:0xddd6c8,roughness:.6}));mast.position.set(0,2.5,.9);g.add(mast);return g;}
function palmGeos(){const pts=[];for(let k=0;k<=6;k++){const t=k/6;pts.push(new THREE.Vector3(1.8*t*t,9*t,0));}
  const trunk=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),12,.26,7,false),top=pts[6],fronds=[];
  for(let f=0;f<9;f++){const a=f/9*TAU_,len=4.8,g=new THREE.PlaneGeometry(1.5,len,1,5);g.translate(0,len/2,0);const pa=g.attributes.position;
    for(let i=0;i<pa.count;i++){const y=pa.getY(i),t=y/len;pa.setZ(i,-t*t*len*.55);pa.setY(i,y*(1-t*.25));}
    g.rotateX(-PI_/2+.35);g.rotateY(a);g.translate(top.x,top.y,top.z);g.computeVertexNormals();fronds.push(g);}
  return {trunk:mg([trunk]),leaf:mg(fronds)};}
function lighthouse(x,y,z){const g=new THREE.Group(),st=ctex('abyssLH',64,256,c=>{for(let k=0;k<8;k++){c.fillStyle=k%2?'#c8322c':'#f4f2ec';c.fillRect(0,k*32,64,32);}});
  const tw=new THREE.Mesh(new THREE.CylinderGeometry(1.7,2.5,17,18),SM({map:st,roughness:.6}));tw.position.y=8.5;g.add(tw);
  const gal=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,.4,18),SM({color:0x2b2e33,roughness:.5,metalness:.6}));gal.position.y=17.2;g.add(gal);
  const lamp=new THREE.Mesh(new THREE.CylinderGeometry(1.35,1.35,2.2,14),SM({color:0xfff2c0,emissive:0xffd27a,emissiveIntensity:1.6,roughness:.2}));lamp.position.y=18.5;g.add(lamp);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(1.9,2.1,14),SM({color:0xb52a24,roughness:.5}));roof.position.y=20.6;g.add(roof);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.8,1.2,18),triMat('stone',{scale:.15,color:0xcfc8b8}));base.position.y=.3;g.add(base);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;});const gl=glowSprite(0xffe09a,12,true,.7);gl.position.y=18.5;g.add(gl);
  g.position.set(x,y-.4,z);world.add(g);}
function land(){const iL=idxOf(PT.land),iQ=idxOf(PT.z1a),iB=idxOf(PT.z1b),iA=idxOf(PT.aira),len=(iQ-iL+N_)%N_;
  // the harbour town: little painted houses along the north side of the quay road
  const wallT=ctex('abyssHouse',128,128,g=>{g.fillStyle='#f4f1ea';g.fillRect(0,0,128,128);g.fillStyle='#2c4a66';for(let r=0;r<2;r++)for(let c=0;c<3;c++)g.fillRect(14+c*40,18+r*50,22,26);g.fillStyle='#7a4a2a';g.fillRect(54,92,20,36);});
  const hb=[],hr=[],cols=[0xf2d5a0,0xe8a6a0,0xa6d2e8,0xf2efe0,0xbde2b4,0xf4c490,0xd6b8ec],rc=[0xb5532e,0x2f6f9c,0xa8452a];
  for(let j=8;j<len-12;j+=6){const i=(iL+j)%N_,p=P_[i],n=NR_[i],s=Math.sign(n.z)||1,o=HW+13+rnd()*9,x=p.x+n.x*s*o,z=p.z+n.z*s*o,y=terrainAt(x,z);
    if(y>4||y<.5||rnd()<.2)continue;const w=5+rnd()*3,d=5+rnd()*3,hh=3.5+rnd()*3.5,ry=HEAD_[i]+r2(.08);
    hb.push([x,y-.3,z,ry,w,hh,d,0,0,cols[Math.floor(rnd()*cols.length)]]);hr.push([x,y-.3+hh,z,ry,w,2.2,d,0,0,rc[Math.floor(rnd()*rc.length)]]);colliders.push({x,z,r:Math.max(w,d)*.55});}
  const bg=new THREE.BoxGeometry(1,1,1);bg.translate(0,.5,0);const rg=new THREE.ConeGeometry(.75,1,4);rg.rotateY(PI_/4);rg.translate(0,.5,0);
  inst(bg,SM({map:wallT,roughness:.85}),hb,{shadow:true});inst(rg,SM({roughness:.7}),hr,{shadow:true});
  // palms: by the quay road, on the island, on the hills
  const PG=palmGeos(),pl=[],add=(x,z,y)=>pl.push([x,y-.2,z,rnd()*TAU_,.85+rnd()*.4,.85+rnd()*.4,.85+rnd()*.4]);
  for(let j=4;j<len-4;j+=3){if(rnd()<.45)continue;const i=(iL+j)%N_,p=P_[i],n=NR_[i],s=Math.sign(n.z)||1,o=HW+4+rnd()*7,x=p.x+n.x*s*o,z=p.z+n.z*s*o,y=terrainAt(x,z);
    if(y>.8&&y<5){add(x,z,y);colliders.push({x,z,r:.5});}}
  const il=(iA-iB+N_)%N_;for(let j=2;j<il-10;j+=2)for(const s of [1,-1]){if(rnd()<.5)continue;const i=(iB+j)%N_,p=P_[i],n=NR_[i],o=HW+5+rnd()*20,x=p.x+n.x*s*o,z=p.z+n.z*s*o,y=terrainAt(x,z);
    if(y>.6&&y<14){add(x,z,y);if(o<HW+8)colliders.push({x,z,r:.5});}}
  for(let k=0;k<60;k++){const x=-330+rnd()*630,z=335+rnd()*120,y=terrainAt(x,z);if(y>1.2)add(x,z,y);}
  const trunkM=SM({map:atex('bark_color.jpg'),color:0x9a8a70,roughness:.9}),fr_=atex('j_frond.png'),leafM=SM({map:fr_,alphaTest:.5,side:THREE.DoubleSide,roughness:.8,color:0x9fb487});
  leafM.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:fr_,alphaTest:.5});
  inst(PG.trunk,trunkM,pl,{shadow:true});inst(PG.leaf,leafM,pl,{shadow:true});
  // beach umbrellas where dive 1 comes up onto the island
  const up=[],uc=[];const ucol=[0xe8452e,0x2f8fd4,0xf2c230,0x3fae6a];
  for(let k=0;k<8;k++){const i=(iB+3+k*2)%N_,p=P_[i],n=NR_[i],s=k%2?1:-1,o=HW+6+rnd()*8,x=p.x+n.x*s*o,z=p.z+n.z*s*o,y=terrainAt(x,z);if(y<.25)continue;
    up.push([x,y+1.1,z,0]);uc.push([x,y+2.45,z,0,1,1,1,r2(.15),r2(.15),ucol[k%4]]);}
  inst(new THREE.CylinderGeometry(.05,.05,2.4,6),SM({color:0xeeeeee,roughness:.5}),up);inst(new THREE.ConeGeometry(1.5,.6,10),SM({roughness:.7,side:THREE.DoubleSide}),uc,{shadow:true});
  // the lighthouse at the top of the cliff you leap from
  {const i=(iA-12+N_)%N_,p=P_[i],n=NR_[i];let best=null;for(const s of [1,-1]){const x=p.x+n.x*s*22,z=p.z+n.z*s*22,y=terrainAt(x,z);if(!best||y>best[2])best=[x,z,y];}lighthouse(best[0],best[2],best[1]);}}

/* ================= DIVE 1: the sunlit reef ================= */
function staghornGeo(){const parts=[];for(let b=0;b<6;b++){const a=b*1.1,l=1.2+rnd()*.8,g=new THREE.CylinderGeometry(.1,.17,l,6);g.translate(0,l/2,0);g.rotateZ(.25+rnd()*.5);g.rotateY(a);parts.push(g);
  const t=new THREE.CylinderGeometry(.07,.1,l*.6,5);t.translate(0,l*.3,0);t.rotateZ(-.4);t.translate(0,l*.85,0);t.rotateZ(.25);t.rotateY(a+.6);parts.push(t);}return mg(parts);}
function brainGeo(){const g=lumpy(new THREE.SphereGeometry(1,16,10),.07,7);g.scale(1,.62,1);return g;}
function spongeGeo(){const parts=[];for(let k=0;k<4;k++){const h=1+rnd()*1.6,g=new THREE.CylinderGeometry(.3,.24,h,10,1,true);g.translate(r2(.5),h/2,r2(.5));parts.push(g);}return mg(parts);}
function fanTex(){return ctex('abyssFan',256,256,c=>{c.clearRect(0,0,256,256);c.strokeStyle='#fff';c.lineCap='round';
  const br=(x,y,a,l,w,d)=>{const x2=x+Math.cos(a)*l,y2=y-Math.sin(a)*l;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();if(d>0)for(const s of [-1,1])br(x2,y2,a+s*(.25+rnd()*.3),l*.72,w*.7,d-1);};
  for(let k=0;k<7;k++)br(128,250,PI_/2+(k-3)*.22,60,6,5);c.globalAlpha=.55;c.lineWidth=1.2;for(let r=40;r<240;r+=9){c.beginPath();c.arc(128,250,r,PI_*1.05,PI_*1.95);c.stroke();}});}
function fishGeo(){const body=new THREE.SphereGeometry(.5,10,8);body.scale(.3,.55,1.1);
  const s=new THREE.Shape();s.moveTo(-.45,0);s.lineTo(-.95,.38);s.lineTo(-.85,0);s.lineTo(-.95,-.38);s.lineTo(-.45,0);const tail=new THREE.ShapeGeometry(s);tail.rotateY(-PI_/2);return mg([body,tail]);}
function reef(Z){if(!Z)return;
  // kelp: tall swaying ribbons; a thick wall of it in each maze patch (those slow you), more along the canyon sides
  const kt=atex('reef/kelp.png'),km=SM({map:kt,alphaTest:.4,side:THREE.DoubleSide,roughness:.75,color:0x8faa62,emissive:0x081406});
  km.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float hk=uv.y;transformed.x+=sin(uT*1.1+ip.x*.2+hk*2.4)*.9*hk*hk;transformed.z+=cos(uT*.8+ip.z*.17+hk*1.9)*.6*hk*hk;`);};
  km.customProgramCacheKey=()=>'abyssKelp';
  const kg=mg([new THREE.PlaneGeometry(2.2,1,1,8).translate(0,.5,0),new THREE.PlaneGeometry(2.2,1,1,8).translate(0,.5,0).rotateY(PI_/2)]),kl=[];
  const put=(x,z,hMax)=>{const y=terrainAt(x,z);if(y>-3)return;kl.push([x,y-.3,z,rnd()*TAU_,1+rnd()*.6,Math.max(2,Math.min(hMax,-y-1.4)),1]);};
  for(const k of Z.kelp){const nk=Math.round(k.r*k.r*.55);for(let q=0;q<nk;q++){const p=at(fr(Z,(k.j+r2(k.r/SP_))/Z.len),k.x+r2(k.r*.95));put(p[0],p[2],40);}}
  for(let q=0;q<420;q++){const u=rnd()<.6?.06+rnd()*.32:.05+rnd()*.9,p=at(fr(Z,u),(rnd()<.5?-1:1)*(Z.r+2.5+rnd()*24));put(p[0],p[2],8+rnd()*12);}
  inst(kg,km,kl,{recv:false});
  // corals and rocks on the canyon walls and the reef top
  const coralM=SM({roughness:.8,color:0xffffff}),kinds=[staghornGeo(),brainGeo(),spongeGeo()],cs=[[],[],[]],fans=[],pal=[0xe8875a,0xd65a8a,0xf2c14a,0x9a6ad6,0x5ac8c8,0xf26a4a,0xc8e06a];
  for(let q=0;q<520;q++){const p=at(fr(Z,.04+rnd()*.92),(rnd()<.5?-1:1)*(Z.r+1+rnd()*32)),y=terrainAt(p[0],p[2]);if(y>-2.5)continue;
    const k=Math.floor(rnd()*4),s=.7+rnd()*1.3,col=pal[Math.floor(rnd()*pal.length)];
    if(k===3)fans.push([p[0],y-.1,p[2],rnd()*TAU_,s,s,s,0,0,col]);else cs[k].push([p[0],y+(k===1?s*.25:-.1),p[2],rnd()*TAU_,s,s,s,0,0,col]);}
  kinds.forEach((g,k)=>inst(g,coralM,cs[k]));
  inst(new THREE.PlaneGeometry(2.6,2.4).translate(0,1.2,0),SM({map:fanTex(),alphaTest:.4,side:THREE.DoubleSide,roughness:.8}),fans);
  const rk=[];for(let q=0;q<130;q++){const p=at(fr(Z,.03+rnd()*.94),(rnd()<.5?-1:1)*(Z.r+3+rnd()*28)),y=terrainAt(p[0],p[2]);if(y>-1.5)continue;const s=1+rnd()*2.2;rk.push([p[0],y+.2,p[2],rnd()*TAU_,s*1.2,s*.7,s,r2(.3),r2(.3)]);}
  inst(lumpy(new THREE.DodecahedronGeometry(1.3,1),.18,1.3),SM({map:atex('reef/rock_color.jpg'),roughness:.9,color:0x9aa49c}),rk);
  // light shafts from the surface
  const shM=new THREE.MeshBasicMaterial({map:atex('reef/shaft.png'),color:0xa8f0ff,transparent:true,opacity:.14,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});C.shaftM=shM;
  const sg=mg([new THREE.PlaneGeometry(7,34).translate(0,-17,0),new THREE.PlaneGeometry(7,34).translate(0,-17,0).rotateY(PI_/2)]),sl=[];
  for(let q=0;q<70;q++){const p=at(fr(Z,.03+rnd()*.9),r2(Z.r+22));sl.push([p[0],-.6,p[2],rnd()*TAU_,.7+rnd()*1.2,1,1,r2(.2),r2(.2)]);}
  inst(sg,shM,sl,{recv:false,ro:3});
  // fish schools circling (moved in frame)
  const fm=SM({roughness:.35,metalness:.3,side:THREE.DoubleSide,color:0xffffff});
  fm.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);transformed.x+=sin(uT*11.0+ip.x*1.7+ip.y*2.3)*.16*clamp(-position.z,0.0,1.2);`);};fm.customProgramCacheKey=()=>'abyssFish';
  const schools=[],fcol=[0xffd23a,0x3ab0ff,0xff7a3a,0xd8e8f0,0x7affc8,0xff5a8a];let nf=0;
  for(let k=0;k<7;k++){const b=fr(Z,.08+k*.12),side=k%3===1?0:(k%2?1:-1),n=22+Math.floor(rnd()*18);
    schools.push({cx:b.x+b.nx*side*(Z.r+9),cz:b.z+b.nz*side*(Z.r+9),cy:Math.min(-3,b.y+(side?1:4)),R:side?7+rnd()*5:Z.r+6,w:(.25+rnd()*.2)*(rnd()<.5?1:-1),ph:rnd()*6,n,first:nf,sz:.6+rnd()*.5,col:fcol[k%fcol.length],
      offs:Array.from({length:n},()=>[r2(2.5),r2(1.2),r2(3),rnd()*6])});nf+=n;}
  const fi=new THREE.InstancedMesh(fishGeo(),fm,nf),cc=new THREE.Color();for(const s of schools)for(let q=0;q<s.n;q++)fi.setColorAt(s.first+q,cc.setHex(s.col).convertSRGBToLinear());
  fi.frustumCulled=false;world.add(fi);C.fish={schools,fi,o:new THREE.Object3D()};swim(0);
  // coral arches over the climb out of the galleon graveyard (big enough that the swimming room never touches them)
  const arM=triMat('reef/coralrock',{scale:.15,color:0xe8b0a8});
  for(const u of [.62,.645,.67]){const b=fr(Z,u),m=new THREE.Mesh(lumpy(new THREE.TorusGeometry(25.5,2,8,44,PI_),.025,.4),arM);m.position.set(b.x,b.y-9.2,b.z);m.rotation.y=b.h;world.add(m);}}
function swim(t){const F=C.fish,o=F.o;
  for(const sc of F.schools){const a=sc.ph+t*sc.w,cx=sc.cx+Math.cos(a)*sc.R,cz=sc.cz+Math.sin(a)*sc.R,cy=sc.cy+Math.sin(t*.4+sc.ph)*1.2,sg=Math.sign(sc.w),yaw=Math.atan2(-Math.sin(a)*sg,Math.cos(a)*sg),c=Math.cos(yaw),s=Math.sin(yaw);
    for(let q=0;q<sc.n;q++){const f=sc.offs[q],ox=f[0]+Math.sin(t*.9+f[3])*.4,oz=f[2]+Math.cos(t*.7+f[3])*.4;o.position.set(cx+ox*c+oz*s,Math.min(-.8,cy+f[1]+Math.sin(t*1.3+f[3])*.3),cz-ox*s+oz*c);
      o.rotation.set(0,yaw+Math.sin(t*2+f[3])*.1,0);o.scale.setScalar(sc.sz);o.updateMatrix();F.fi.setMatrixAt(sc.first+q,o.matrix);}}
  F.fi.instanceMatrix.needsUpdate=true;}
// the sunken galleon (on the floor beside the path, cannons facing it), its broken stern on the other side, the rock arch the anchor hangs from
function galleon(Z){if(!Z)return;const wood=SM({map:atex('j_planks_color.jpg'),color:0x6a4b33,roughness:.92,side:THREE.DoubleSide}),dark=SM({color:0x2a2420,roughness:.8,metalness:.4});
  const f=fr(Z,.465),g=new THREE.Group();
  const hull=new THREE.SphereGeometry(1,22,10,0,TAU_,PI_/2,PI_/2);hull.scale(5.6,4.6,18);g.add(new THREE.Mesh(hull,wood));
  const side=new THREE.CylinderGeometry(1,1,1,22,1,true);side.scale(5.6,2.2,18);side.translate(0,1.1,0);g.add(new THREE.Mesh(side,wood));
  const deck=new THREE.CircleGeometry(1,22);deck.rotateX(-PI_/2);deck.scale(5.4,1,17.6);deck.translate(0,.9,0);g.add(new THREE.Mesh(deck,wood));
  const castle=new THREE.Mesh(new THREE.BoxGeometry(9,4.5,7),wood);castle.position.set(0,3,-13);g.add(castle);
  const fore=new THREE.Mesh(new THREE.BoxGeometry(7,2.5,5),wood);fore.position.set(0,2.2,13);g.add(fore);
  const stump=new THREE.Mesh(new THREE.CylinderGeometry(.5,.6,7,8),wood);stump.position.set(0,4,-2);stump.rotation.z=.3;g.add(stump);
  for(const z of [-10,-5,5,10]){const cn=new THREE.Mesh(new THREE.CylinderGeometry(.3,.38,2.2,8),dark);cn.rotation.z=PI_/2;cn.position.set(5.6,1.2,z);g.add(cn);}
  for(const x of [-3.5,3.5]){const l=glowSprite(0xffc070,3.5,true,.8);l.position.set(x,5.6,-16.4);g.add(l);}
  const p=at(f,-26,0),y=terrainAt(p[0],p[2]);g.position.set(p[0],y+2.6,p[2]);g.rotation.set(0,f.h+.12,-.22,'YXZ');world.add(g);
  const f2=fr(Z,.545),g2=new THREE.Group(),h2=new THREE.SphereGeometry(1,16,8,0,TAU_,PI_/2,PI_/2);h2.scale(5,4,7);g2.add(new THREE.Mesh(h2,wood));
  const c2=new THREE.Mesh(new THREE.BoxGeometry(8.5,5,6),wood);c2.position.set(0,2.6,-2);g2.add(c2);
  const win=new THREE.MeshBasicMaterial({color:0xffc070});for(const x of [-2.5,0,2.5]){const w=new THREE.Mesh(new THREE.PlaneGeometry(1.2,1.4),win);w.position.set(x,3.2,-5.02);w.rotation.y=PI_;g2.add(w);}
  const p2=at(f2,25,0),y2=terrainAt(p2[0],p2[2]);g2.position.set(p2[0],y2+2,p2[2]);g2.rotation.set(.15,f2.h-.4,.25,'YXZ');world.add(g2);
  // the rock arch over the path (the anchor swings from its top) and a treasure chest under it
  const fa=fr(Z,.505),arch=new THREE.Mesh(lumpy(new THREE.TorusGeometry(25,2.4,8,44,PI_),.025,.4),triMat('reef/coralrock',{scale:.15,color:0xb8b0a4}));
  arch.position.set(fa.x,fa.y-9.2,fa.z);arch.rotation.y=fa.h;world.add(arch);
  const cp=at(fa,9,0),cy=terrainAt(cp[0],cp[2]),ch=new THREE.Group(),w2=SM({color:0x6a4426,roughness:.8});
  const box=new THREE.Mesh(new THREE.BoxGeometry(2,1.1,1.3),w2);box.position.y=.55;ch.add(box);
  const lid=new THREE.Mesh(new THREE.CylinderGeometry(.65,.65,2,10,1,false,0,PI_),w2);lid.rotation.z=PI_/2;lid.position.y=1.1;ch.add(lid);
  const gold=new THREE.Mesh(new THREE.SphereGeometry(.9,10,6,0,TAU_,0,PI_/2),SM({color:0xffc83a,metalness:.9,roughness:.25,emissive:0x402a00}));gold.scale.set(1.4,.5,1);gold.position.set(0,0,1.4);ch.add(gold);
  const gs=glowSprite(0xffd060,5,true,.6);gs.position.set(0,1,1);ch.add(gs);ch.position.set(cp[0],cy,cp[2]);ch.rotation.y=fa.h+.6;world.add(ch);}

/* ================= DIVE 2: the abyss ================= */
function jellyGeo(){const bell=new THREE.SphereGeometry(1,16,8,0,TAU_,0,PI_/2);bell.scale(1,.8,1);const parts=[bell];
  const frill=new THREE.CylinderGeometry(.55,.25,1.1,10,1,true);frill.translate(0,-.45,0);parts.push(frill);
  for(let k=0;k<8;k++){const a=k/8*TAU_,t=new THREE.PlaneGeometry(.14,3.4,1,6);t.translate(0,-1.7,0);t.rotateY(a);t.translate(Math.cos(a)*.75,0,Math.sin(a)*.75);parts.push(t);}
  return mg(parts);}
function trench(Z){if(!Z)return;
  // glowing tube worms in clusters on the floor (small ones inside the swimming room)
  const wl=[],wc=[0xff4a6a,0xfff0f4,0x4affd2,0xb070ff,0xffb24a];
  for(let q=0;q<110;q++){const x=r2(Z.r+8),p=at(fr(Z,.03+rnd()*.94),x),y=terrainAt(p[0],p[2]);if(y>-12)continue;const col=wc[Math.floor(rnd()*wc.length)],mx=Math.abs(x)<Z.r?.9:2;
    for(let k=0;k<5;k++)wl.push([p[0]+r2(1.6),y-.1,p[2]+r2(1.6),rnd()*TAU_,1,Math.min(mx,.6+rnd()*1.4),1,r2(.25),r2(.25),col]);}
  const wg=new THREE.CylinderGeometry(.1,.14,1.6,5);wg.translate(0,.8,0);inst(wg,new THREE.MeshBasicMaterial({color:0xffffff}),wl,{recv:false});
  // glowing crystals in the trench walls
  const cl=[],ccol=[0x5af0ff,0xb36bff,0x5affa0];
  for(let q=0;q<170;q++){const p=at(fr(Z,.03+rnd()*.94),(rnd()<.5?-1:1)*(Z.r+3+rnd()*8)),y=terrainAt(p[0],p[2]);if(y>-6)continue;const s=.5+rnd()*1.1;
    cl.push([p[0],y+.2,p[2],rnd()*TAU_,s*.6,s*1.6,s*.6,r2(.5),r2(.5),ccol[Math.floor(rnd()*3)]]);}
  inst(new THREE.OctahedronGeometry(1,0),new THREE.MeshBasicMaterial({color:0xffffff}),cl,{recv:false});
  // glowing specks hanging in the dark water
  const sp=[];for(let q=0;q<1600;q++){const p=at(fr(Z,rnd()),r2(Z.r+10)),fl=terrainAt(p[0],p[2]);sp.push(p[0],fl+rnd()*Math.max(1,-3-fl),p[2]);}
  const sgeo=new THREE.BufferGeometry();sgeo.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
  const spts=new THREE.Points(sgeo,new THREE.PointsMaterial({map:atex('storm/glow.png'),size:.5,color:0x7ff0ff,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending}));spts.frustumCulled=false;world.add(spts);
  // harmless jellyfish drifting beside the path (the dangerous ones are pink and come later)
  const jm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  jm.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);transformed.y+=sin(uT*.6+ip.x*.31+ip.z*.17)*1.6;transformed.x+=sin(uT*2.0+position.y*1.4+ip.z)*.22*max(0.0,-position.y);
    float pu=1.0+.12*sin(uT*2.6+ip.x);if(position.y>-0.1){transformed.x*=pu;transformed.z*=pu;}`);};
  jm.customProgramCacheKey=()=>'abyssJelly';
  const jl=[],jc=[0x4ad8ff,0x8a6aff,0x4affc4,0x7ab8ff];
  for(let q=0;q<70;q++){const p=at(fr(Z,.03+rnd()*.94),(rnd()<.5?-1:1)*(Z.r+3+rnd()*14),r2(6)),fl=terrainAt(p[0],p[2]);if(p[1]<fl+3||p[1]>-3)continue;const s=.6+rnd()*.9;jl.push([p[0],p[1],p[2],rnd()*TAU_,s,s,s,0,0,jc[q%4]]);}
  inst(jellyGeo(),jm,jl,{recv:false,ro:3});
  // the whale skeleton: a spine above the path and ribs arching over it (the anglerfish's lair)
  const bone=SM({color:0xd9d2bf,roughness:.75,emissive:0x0c0c0a}),spine=[];
  for(let u=.68;u<=.7951;u+=.01)spine.push(new THREE.Vector3(...at(fr(Z,u),0,13.8)));
  world.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spine),40,.75,7,false),bone));
  for(let k=0;k<9;k++){const b=fr(Z,.692+k*.011),m=new THREE.Mesh(new THREE.TorusGeometry(23,.55,6,30,PI_),bone);m.position.set(b.x,b.y-9.2,b.z);m.rotation.y=b.h;world.add(m);}
  const b0=fr(Z,.672),sk=new THREE.Mesh(lumpy(new THREE.SphereGeometry(3.4,14,10),.08,1.2),bone);sk.position.set(...at(b0,0,14));sk.scale.set(1.3,.8,1.9);sk.rotation.y=b0.h;world.add(sk);
  // the crusher gate: a rock arch with boulders the pillars slide out of
  const fc=fr(Z,.905),rockM=SM({map:atex('vrock_color.jpg'),color:0x5a5250,roughness:.9});
  const ga=new THREE.Mesh(lumpy(new THREE.TorusGeometry(25,2,8,44,PI_),.025,.4),rockM);ga.position.set(fc.x,fc.y-9.2,fc.z);ga.rotation.y=fc.h;world.add(ga);
  const bl=[];for(const s of [1,-1])for(let k=0;k<3;k++){const p=at(fc,s*(21+k*2.5),-6+k*5,r2(2));bl.push([p[0],p[1],p[2],rnd()*TAU_,4,4.5,4]);}
  inst(lumpy(new THREE.DodecahedronGeometry(1,1),.2,1.5),rockM,bl);
  for(const s of [1,-1]){const e=glowSprite(0xff3a2a,4,false,.8);const p=at(fc,s*20,10);e.position.set(p[0],p[1],p[2]);world.add(e);}}
// the volcano's crater glow and rising embers
function volcanoFx(){const V=C.V;if(!V)return;const y=terrainAt(V.x,V.z);
  const lava=new THREE.Mesh(new THREE.CircleGeometry(5.5,20).rotateX(-PI_/2),new THREE.MeshBasicMaterial({color:0xff5a14}));lava.position.set(V.x,y+.4,V.z);world.add(lava);
  const gl=glowSprite(0xff6a20,34,false,.9);gl.position.set(V.x,y+6,V.z);world.add(gl);
  const pp=[];for(let k=0;k<260;k++){const a=rnd()*TAU_,r=rnd()*4.5;pp.push(V.x+Math.cos(a)*r,y,V.z+Math.sin(a)*r);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));
  const m=new THREE.PointsMaterial({map:atex('storm/glow.png'),size:.9,color:0xff8a3a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false});
  m.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float spd=2.2+2.0*fract(position.x*7.13+position.z*3.7);float hh=mod(uT*spd+fract(position.z*.917)*30.0,30.0);transformed.y=min(position.y+hh,-1.0);transformed.x+=sin(hh*.4+position.z)*hh*.08;`);};
  m.customProgramCacheKey=()=>'abyssEmber';const pts=new THREE.Points(g,m);pts.frustumCulled=false;world.add(pts);}

/* ================= the moving dangers' bodies ================= */
function mastGeo(){const pole=new THREE.CylinderGeometry(.42,.55,22,8,1);pole.rotateX(PI_/2);pole.translate(0,0,-3);   // z from -14 (the ship end) to +8
  const yard=new THREE.CylinderGeometry(.25,.25,9,6);yard.rotateZ(PI_/2);yard.translate(0,0,4);
  const nest=new THREE.CylinderGeometry(.8,.6,1.2,8);nest.rotateX(PI_/2);nest.translate(0,0,6.5);return mg([pole,yard,nest]);}
function sailMat(){const t=ctex('abyssSail',128,128,g=>{g.clearRect(0,0,128,128);g.fillStyle='rgb(214,200,170)';g.beginPath();g.moveTo(0,0);g.lineTo(128,0);
  for(let x=128;x>=0;x-=8)g.lineTo(x,86+Math.sin(x*.4)*16+((x*37)%23));g.closePath();g.fill();g.globalCompositeOperation='destination-out';
  for(let k=0;k<9;k++){g.beginPath();g.arc((k*41)%128,(k*67)%86,4+(k%3)*4,0,TAU_);g.fill();}g.globalCompositeOperation='source-over';});
  return SM({map:t,alphaTest:.5,side:THREE.DoubleSide,roughness:.9,color:0xb8ab90});}
function anchorMesh(L){const iron=SM({color:0x3a3430,roughness:.7,metalness:.6});
  const shank=new THREE.CylinderGeometry(.32,.32,4.4,8);shank.translate(0,.4,0);
  const arms=new THREE.TorusGeometry(1.9,.34,6,16,PI_);arms.rotateZ(PI_);arms.translate(0,-.1,0);
  const fl1=new THREE.ConeGeometry(.6,1.2,4);fl1.translate(1.9,.4,0);const fl2=fl1.clone();fl2.translate(-3.8,0,0);
  const stock=new THREE.CylinderGeometry(.22,.22,3.6,6);stock.rotateX(PI_/2);stock.translate(0,2.3,0);
  const ring=new THREE.TorusGeometry(.5,.14,6,12);ring.translate(0,2.95,0);
  const chain=new THREE.CylinderGeometry(.16,.16,L-3,6);chain.translate(0,3+(L-3)/2,0);   // up to the arch
  return new THREE.Mesh(mg([shank,arms,fl1,fl2,stock,ring,chain]),iron);}
function swordGeo(){const body=new THREE.SphereGeometry(.5,12,8);body.scale(.55,.7,2.8);
  const bill=new THREE.ConeGeometry(.09,2.6,6);bill.rotateX(PI_/2);bill.translate(0,.05,2.7);
  const t=new THREE.Shape();t.moveTo(0,0);t.lineTo(-.9,1);t.lineTo(-.35,0);t.lineTo(-.9,-1);t.lineTo(0,0);const tail=new THREE.ShapeGeometry(t);tail.rotateY(-PI_/2);tail.translate(0,0,-1.3);
  const s=new THREE.Shape();s.moveTo(-1,0);s.quadraticCurveTo(-.2,1.6,.9,0);s.lineTo(-1,0);const sail=new THREE.ShapeGeometry(s);sail.rotateY(-PI_/2);sail.translate(0,.3,0);
  return mg([body,bill,tail,sail]);}
function sharkGeo(){const body=new THREE.SphereGeometry(.5,16,10);body.scale(1.5,1.6,6);
  const fin=pts=>{const s=new THREE.Shape();s.moveTo(pts[0][0],pts[0][1]);for(const p of pts.slice(1))s.lineTo(p[0],p[1]);const g=new THREE.ShapeGeometry(s);g.rotateY(-PI_/2);return g;};
  const dorsal=fin([[-.7,0],[.2,1.5],[.6,0]]);dorsal.translate(0,.62,0);const tail=fin([[0,0],[-1.3,1.5],[-.9,0],[-1.2,-.9]]);tail.translate(0,0,-2.6);
  const pc=new THREE.Shape();pc.moveTo(.3,-.3);pc.lineTo(1.7,.9);pc.lineTo(.4,.5);pc.lineTo(.3,-.3);const pl=new THREE.ShapeGeometry(pc);pl.rotateX(-PI_/2);pl.translate(0,-.35,.6);const pr=pl.clone();pr.scale(-1,1,1);
  return mg([body,dorsal,tail,pl,pr]);}
function sharkMat(){const m=SM({color:0x6f7c88,roughness:.5,side:THREE.DoubleSide});
  m.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.x+=sin(uT*5.0-position.z*.9)*.12*max(0.0,-position.z);`);};m.customProgramCacheKey=()=>'abyssShark';return m;}
function serpentGeo(){const body=new THREE.CylinderGeometry(1.05,.25,18,10,30,false);body.rotateX(PI_/2);   // the thick (head) end at +z
  const head=new THREE.SphereGeometry(1.4,12,8);head.scale(1,.75,1.7);head.translate(0,.1,9.6);
  const jaw=new THREE.SphereGeometry(1.1,10,6);jaw.scale(.9,.45,1.5);jaw.translate(0,-.55,9.9);const parts=[body,head,jaw];
  for(let k=0;k<10;k++){const s=new THREE.Shape();s.moveTo(-.7,0);s.lineTo(0,1.1-k*.07);s.lineTo(.7,0);s.lineTo(-.7,0);const g=new THREE.ShapeGeometry(s);g.rotateY(-PI_/2);g.translate(0,.85-k*.06,7-k*1.6);parts.push(g);}
  return mg(parts);}
function serpentMat(){const m=SM({color:0x2f6a56,roughness:.45,metalness:.2,emissive:0x0a2a22,side:THREE.DoubleSide});m.fog=false;   // no fog: you see it coming in the dark
  m.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float kw=clamp((10.0-position.z)/20.0,0.0,1.0);transformed.x+=sin(position.z*.38-uT*6.0)*1.1*kw;`);
    sh.fragmentShader='uniform float uT;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float rim=pow(1.0-abs(dot(normalize(normal),normalize(vViewPosition))),2.0);totalEmissiveRadiance+=vec3(.25,1.0,.7)*rim*(.7+.3*sin(uT*3.0));`);};
  m.customProgramCacheKey=()=>'abyssSerp';return m;}
function anglerMesh(){const g=new THREE.Group(),skin=SM({color:0x3b3330,roughness:.85,emissive:0x080404});
  skin.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float rim=pow(1.0-abs(dot(normalize(normal),normalize(vViewPosition))),2.5);totalEmissiveRadiance+=vec3(.9,.25,.15)*rim*.6;`);};skin.customProgramCacheKey=()=>'abyssAngler';
  const body=lumpy(new THREE.SphereGeometry(3,22,14),.05,1.6);body.scale(1,.85,1.1);g.add(new THREE.Mesh(body,skin));
  const jaw=new THREE.SphereGeometry(2.9,18,8,0,TAU_,PI_/2,PI_/2);jaw.scale(1.05,.75,1.2);const jm=new THREE.Mesh(jaw,skin);jm.rotation.x=-.35;jm.position.set(0,-.7,.7);g.add(jm);
  const mouth=new THREE.Mesh(new THREE.CircleGeometry(2.5,20),new THREE.MeshBasicMaterial({color:0x120406}));mouth.position.set(0,-.9,2.9);mouth.rotation.x=-.2;g.add(mouth);
  const tooth=new THREE.ConeGeometry(.17,1,5),teeth=[];
  for(let k=0;k<11;k++){const a=-1.15+k*.23,up=tooth.clone();up.rotateX(PI_);up.translate(Math.sin(a)*2.55,-.35,Math.cos(a)*2.75+.35);teeth.push(up);
    const dn=tooth.clone();dn.translate(Math.sin(a)*2.5,-1.55,Math.cos(a)*2.95+.55);teeth.push(dn);}
  g.add(new THREE.Mesh(mg(teeth),SM({color:0xf2eee0,roughness:.4})));
  const eyeM=new THREE.MeshBasicMaterial({color:0xd8ff6a,fog:false});for(const sx of [-1.45,1.45]){const e=new THREE.Mesh(new THREE.SphereGeometry(.32,10,8),eyeM);e.position.set(sx,1.2,2.3);g.add(e);}
  const stalk=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,2.4,1),new THREE.Vector3(0,4.8,2.4),new THREE.Vector3(0,5.6,5),new THREE.Vector3(0,4.5,7)]),24,.12,5,false);g.add(new THREE.Mesh(stalk,skin));
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.6,12,10),new THREE.MeshBasicMaterial({color:0xd8fff0,fog:false}));bulb.position.set(0,4.1,7.2);g.add(bulb);
  const gl=glowSprite(0x9affd8,10,false,.9);gl.position.copy(bulb.position);g.add(gl);C.lure=gl;return g;}
function makeHazards(){const Z1=zoneOf(Z1D),Z2=zoneOf(Z2D),H=C.hz,M=C.mv;
  if(Z1){
    // two fallen masts lying across the path (one low on the right, one high on the left)
    const wood=SM({map:atex('j_planks_color.jpg'),color:0x5d4430,roughness:.9}),mgeo=mastGeo(),sail=sailMat();
    for(const [k,u,lat,dy,yaw] of [['mastA',.465,-6,-1.5,PI_/2+.3],['mastB',.535,7,2.5,-PI_/2-.25]]){const f=fr(Z1,u),p=at(f,lat,dy),m=new THREE.Mesh(mgeo,wood);
      const s=new THREE.Mesh(new THREE.PlaneGeometry(7,5,6,4),sail);s.rotation.x=-PI_/2+.5;s.position.set(0,-1.6,3.6);m.add(s);M[k]=m;
      H[k]={o:{x:p[0],y:p[1],z:p[2],ry:f.h+yaw,rx:-.12,rz:0}};}
    // the anchor swinging on its chain from the rock arch
    {const f=fr(Z1,.505),L=13.4,p=at(f,0,L);M.anchor=anchorMesh(L);H.anchor={px:p[0],py:p[1],pz:p[2],nx:f.nx,nz:f.nz,L,o:{x:p[0],y:p[1]-L,z:p[2],ry:f.h,rx:0,rz:0}};}
    // ghost cannons: balls fired across the path from the galleon's side (a glow at the gun port just before each shot)
    {const f=fr(Z1,.465),ballG=new THREE.SphereGeometry(.6,12,8),ballM=SM({color:0x222326,roughness:.5,metalness:.7});C.flashes=[];
      [[-10,4,0],[-5,-1,1.2],[5,2,2.4]].forEach(([al,d1,off],k)=>{const p0=at(f,0,-4.2,al),m=new THREE.Mesh(ballG,ballM);m.add(glowSprite(0xff9a40,3.2,true,.9));M['cb'+k]=m;
        H['cb'+k]={x:p0[0],y:p0[1],z:p0[2],nx:f.nx,nz:f.nz,d:d1+4.2,off,o:{x:0,y:0,z:0}};
        const fl=glowSprite(0xffc060,7,true,0),pm=at(f,-19.5,-4.2,al);fl.position.set(pm[0],pm[1],pm[2]);world.add(fl);C.flashes.push({sp:fl,off});});}
    // swordfish darting across like torpedoes
    {const g=swordGeo(),m0=SM({color:0x3d6fa8,roughness:.35,metalness:.45,side:THREE.DoubleSide,emissive:0x0a1a30});
      [[.705,1,-3,0],[.735,-1,2,1.1],[.765,1,-.5,2.2],[.795,-1,3,3.3]].forEach(([u,dir,dy,off],k)=>{const f=fr(Z1,u),p=at(f,0,dy);M['sw'+k]=new THREE.Mesh(g,m0);
        H['sw'+k]={x:p[0],y:p[1],z:p[2],nx:f.nx,nz:f.nz,dir,off,o:{x:0,y:0,z:0,ry:f.h+dir*PI_/2,rx:0,rz:0}};});}
    // two sharks circling over the path
    {const g=sharkGeo(),m0=sharkMat();[[.845,9,TAU_/6.5,0,0],[.895,8,-TAU_/7,-2.5,2]].forEach(([u,R,w,dy,ph],k)=>{const f=fr(Z1,u),p=at(f,0,dy);M['sh'+k]=new THREE.Mesh(g,m0);
      H['sh'+k]={x:p[0],y:p[1],z:p[2],nx:f.nx,nz:f.nz,tx:f.tx,tz:f.tz,h:f.h,R,w,ph,o:{x:0,y:0,z:0,ry:0,rx:0,rz:0}};});}}
  if(Z2){
    // stinging jellyfish bobbing up and down (slow you)
    const jg=jellyGeo(),jm=new THREE.MeshBasicMaterial({color:0xff4fb8,transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
    jm.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed.x+=sin(uT*2.2+position.y*1.4)*.25*max(0.0,-position.y);float pu=1.0+.14*sin(uT*3.0);if(position.y>-0.1){transformed.x*=pu;transformed.z*=pu;}`);};jm.customProgramCacheKey=()=>'abyssJelH';
    const core=new THREE.MeshBasicMaterial({color:0xffd0ec,fog:false}),coreG=new THREE.SphereGeometry(.45,10,8);
    for(let k=0;k<10;k++){const f=fr(Z2,.08+k*.021+r2(.004)),lat=r2(9),p=at(f,0,r2(2.5)),m=new THREE.Mesh(jg,jm);m.scale.setScalar(1.5);
      const c=new THREE.Mesh(coreG,core);c.position.y=.2;m.add(c);m.add(glowSprite(0xff5ac8,6,false,.55));M['jl'+k]=m;
      H['jl'+k]={x:p[0],y:p[1],z:p[2],nx:f.nx,nz:f.nz,lat,A:4+rnd()*1.5,P:5+rnd()*2.5,ph:rnd()*TAU_,o:{x:0,y:0,z:0,rx:0,ry:0,rz:0}};}
    // lava bombs shooting up out of vents (the vent glows brighter just before)
    const bg=lumpy(new THREE.IcosahedronGeometry(1.1,1),.15,2),bm=new THREE.MeshBasicMaterial({color:0xff6a1c,fog:false});
    const vg=new THREE.ConeGeometry(2.4,3.4,9,1);vg.translate(0,1.7,0);const vm=SM({map:atex('vrock_color.jpg'),color:0x4a4442,roughness:.9});C.vents=[];
    [[.37,4,0],[.43,-4,1.05],[.485,-2,2.1]].forEach(([u,lat,off],k)=>{const f=fr(Z2,u),p=at(f,lat,0),m=new THREE.Mesh(bg,bm);m.add(glowSprite(0xff7a2a,6.5,false,.9));M['bm'+k]=m;
      H['bm'+k]={x:p[0],y:p[1],z:p[2],off,o:{x:0,y:0,z:0,rx:0,ry:0,rz:0}};
      const fy=terrainAt(p[0],p[2])-.8,v=new THREE.Mesh(vg,vm);v.position.set(p[0],fy-.6,p[2]);world.add(v);
      const top=new THREE.Mesh(new THREE.CircleGeometry(.9,12).rotateX(-PI_/2),new THREE.MeshBasicMaterial({color:0xff7a2a}));top.position.set(p[0],fy+2.5,p[2]);world.add(top);
      const w=glowSprite(0xff8a30,9,false,.2);w.position.set(p[0],fy+3.4,p[2]);world.add(w);C.vents.push({sp:w,off});});
    // sea serpents sweeping right across the trench
    const sg=serpentGeo(),sm=serpentMat(),eyeM=new THREE.MeshBasicMaterial({color:0xfff06a,fog:false}),eg=new THREE.SphereGeometry(.2,8,6);
    [[.565,0,8.5,0],[.635,-2,9.5,2.1]].forEach(([u,dy,P0,ph],k)=>{const f=fr(Z2,u),p=at(f,0,dy),m=new THREE.Mesh(sg,sm);
      for(const sx of [-.7,.7]){const e=new THREE.Mesh(eg,eyeM);e.position.set(sx,.55,10.6);m.add(e);}M['sp'+k]=m;
      H['sp'+k]={x:p[0],y:p[1],z:p[2],nx:f.nx,nz:f.nz,h:f.h,P:P0,ph,o:{x:0,y:0,z:0,ry:0,rx:0,rz:0}};});
    // the anglerfish: its lure hangs right in front of its jaws
    {const f=fr(Z2,.805),p=at(f,0,0);M.ang=anglerMesh();H.ang={x:p[0],y:p[1],z:p[2],nx:f.nx,nz:f.nz,h:f.h,o:{x:0,y:0,z:0,ry:0,rx:0,rz:0}};}
    // the crusher gate: two rock pillars slam together and open again
    {const f=fr(Z2,.905),p=at(f,0,0),cg=lumpy(new THREE.CylinderGeometry(2.3,2.7,26,10,8),.08,.7);cg.rotateX(PI_/2);const cm=SM({map:atex('vrock_color.jpg'),color:0x6a605c,roughness:.9,emissive:0x1a0600});
      for(const k of ['crL','crR','crL2','crR2']){M[k]=new THREE.Mesh(cg,cm);H[k]={x:p[0],y:p[1],z:p[2],nx:f.nx,nz:f.nz,o:{x:0,y:0,z:0,ry:f.h,rx:-PI_/2,rz:0}};}}}
  for(const k in M)world.add(M[k]);}

/* ================= build and frame ================= */
function build(def){sd=5150;P_=P;N_=N;SP_=SPACING;NR_=NR;T_=T;HEAD_=HEAD;
  C={t:0,cm:1e18,clk:0,dark:0,pj:0,pz:null,mv:{},hz:{},V:null};U.t.value=0;
  const Z1=zoneOf(Z1D),Z2=zoneOf(Z2D);
  safe(clearJungle,'jungle');safe(reprofile,'trench profile');if(Z2)safe(()=>{C.V=volcanoAt(Z2);},'volcano spot');
  safe(reshape,'ground');safe(water,'water');safe(plankton,'plankton');
  safe(harbour,'harbour');safe(land,'land');
  safe(()=>reef(Z1),'reef');safe(()=>galleon(Z1),'galleon');safe(()=>trench(Z2),'trench');safe(volcanoFx,'volcano');
  safe(makeHazards,'hazards');
  if(TERR)TERR.edge=-38;}
function frame(dt){if(!C)return;U.t.value+=dt;const t=U.t.value;
  if(C.cm<1e17)C.clk=C.cm;C.cm=1e18;const ck=C.clk;
  if(C.fish)swim(t);
  if(C.boats)for(const b of C.boats){b.g.position.y=b.y+.25+Math.sin(t*1.3+b.ph)*.15;b.g.rotation.set(Math.sin(t*1.1+b.ph)*.05,b.ry,Math.sin(t*.9+b.ph*2)*.07);}
  if(C.flashes)for(const F of C.flashes){const ph=md(ck+F.off,3.6);F.sp.material.opacity=ph<.3?1-ph/.3:ph>3?(ph-3)/.6*.35:0;}
  if(C.vents)for(const v of C.vents){const ph=md(ck+v.off,3.1),warn=ph>2.3;v.sp.material.opacity=ph<1.5?.85:warn?.2+.7*(ph-2.3)/.8:.2;const s=warn?9+1.5*Math.sin(t*20):9;v.sp.scale.set(s,s,1);}
  if(C.lure){const s=9+1.8*Math.sin(t*3.1);C.lure.scale.set(s,s,1);}
  if(C.shaftM)C.shaftM.opacity=.12+.04*Math.sin(t*.7);
  // deep in the trench the light fades (the glowing things stay bright)
  const pz=player&&player.zone,inT=!!(pz&&pz.Z&&pz.Z.def===Z2D)&&camera.position.y<-1,want=inT?sstep(4,20,-camera.position.y):0;
  C.dark+=(want-C.dark)*Math.min(1,1.5*dt);
  if(C.dark>.002&&currentMap&&currentMap.real)renderer.toneMappingExposure=(+lightDim||1)*(+EXPO||1)*(1-.45*C.dark);
  // a hint as you reach each danger
  if(pz&&pz.Z&&state==='race'){const d=pz.Z.def;if(C.pz!==d){C.pz=d;C.pj=pz.j;}else{for(const [zd,u,txt] of HINTS)if(zd===d){const J=u*pz.Z.len;if(C.pj<J&&pz.j>=J)zhint(txt,2);}C.pj=pz.j;}}
  else C.pz=null;}

KART_MAPS.push({id:ID,name:'Abyss Dive',tag:'Long dives',seed:5150,
  desc:'Two LONG submarine dives a lap: a kelp maze and a sunken galleon, then a cliff plunge into a black trench of jellyfish, sea serpents and an anglerfish.',
  ctrl:CTRL,height:HEIGHTS,zones:[Z1D,A1D,Z2D,A2D],
  terrain:{rivers:[],size:960,n:289},noPosts:true,noFence:true,noStand:true,
  sky:0x9fd3ec,hemi:[0xffffff,0x5a8a80],sun:0xfff4e0,ground:['#8fbf6a','#86b462'],asphalt:'#4a4f58',roof:0x2a7fd4,
  scenery:{kind:'none'},back:{kind:'none'},song:[108,4,0],
  real:{sky:'sky_sunny',sun:[.45,.72,.53],fog:0xbfe2ec,fogFar:1100,exp:1.3,light:[.66,2.15],sunC:0xfff2dc,hemiG:0x6a8a80,bloom:.35},
  build,frame});
})();
