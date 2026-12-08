/* Rooftop Run: race across the roofs of tall buildings, high above a busy city.
   Roof-to-roof gap jumps, a drop onto a lower roof, and a split: a glass skyway tunnel or a billboard ramp jump.
   The road also goes INSIDE buildings: an open-plan office floor, a shopping-mall atrium and a parking-garage spiral ramp.
   Pictures: Poly Haven (CC0): table_mountain_1_puresky (sky), concrete_pavers (roofs), asphalt_04 (roads),
   brick_wall_02 + exterior_wall_cladding (in the facades), laminate_floor_02 (office floor), marble_01 (mall floor),
   garage_floor (garage), white_plaster_02 (ceilings). The window facades, shop fronts, signs and the helipad are drawn by a script. */
(()=>{
const A=n=>'rooftop/'+n,PI=Math.PI,TAU=2*PI,N=900,HW=8,V=(x,y,z)=>new THREE.Vector3(x,y,z);
let sd=719;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,r2=n=>(rnd()-.5)*2*n;
let CITY=null,world=null,SPACING=1.2;
const concreteM=()=>CONC||(CONC=triMat('rooftop/concrete',{scale:.12,color:0xd6d6d4,rough:.9,side:THREE.DoubleSide}));let CONC=null;
// every road point of this map (main road and the split roads), read through the game's own nearestRoad()
function harvest(){const seen=new Map(),queue=[];
  const add=r=>{if(!r)return;const q=r.q,k=q.r+':'+q.i;if(seen.has(k))return;seen.set(k,q);queue.push(q);};
  for(let x=-250;x<=250;x+=5)for(let z=-250;z<=250;z+=5){const r=nearestRoad(x,z,5);if(r&&r.d<5)add(r);}
  while(queue.length){const q=queue.pop(),tx=-q.nz,tz=q.nx;
    for(const a of [-2.4,-1.2,0,1.2,2.4])for(const l of [0,-2,2,-5,5]){if(!a&&!l)continue;const r=nearestRoad(q.x+tx*a+q.nx*l,q.z+tz*a+q.nz*l,3);if(r&&r.d<1.5)add(r);}}
  const pts=[...seen.values()].map(q=>({x:q.x,z:q.z,y:q.y,hw:q.hw,i:q.i,r:q.r,nx:q.nx,nz:q.nz,tx:-q.nz,tz:q.nx,head:Math.atan2(-q.nz,q.nx),sup:!q.bridge,bridge:!!q.bridge,indoor:false}));
  pts.sort((a,b)=>a.r-b.r||a.i-b.i);return pts;}   // what this map's frame() animates: cars, blinking lights

// ---- materials ----
// building walls: window facades placed by world position (so every building, any size, gets whole windows); roofs get paving
function facadeMat(name){
  const m=new THREE.MeshStandardMaterial({map:atex(A(name+'.jpg')),roughness:.85,metalness:0});
  const mask=atex(A(name+'_mask.png'),{srgb:false}),roof=atex(A('roof_color.jpg'));
  m.onBeforeCompile=sh=>{sh.uniforms.maskMap={value:mask};sh.uniforms.roofMap={value:roof};
    sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 vWP2;\nvarying vec3 vWN2;\nvoid main() {').replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
  vec4 wp2=vec4(transformed,1.0);vec3 on2=objectNormal;
  #ifdef USE_INSTANCING
  wp2=instanceMatrix*wp2;on2=mat3(instanceMatrix)*on2;
  #endif
  vWP2=(modelMatrix*wp2).xyz;vWN2=normalize(mat3(modelMatrix)*on2);`);
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','uniform sampler2D maskMap;\nuniform sampler2D roofMap;\nvarying vec3 vWP2;\nvarying vec3 vWN2;\nvoid main() {').replace('#include <map_fragment>',`vec3 fn=normalize(vWN2);float glassF=0.0;
  if(fn.y>.5){vec3 rc=mapTexelToLinear(texture2D(roofMap,vWP2.xz*.09)).rgb;rc=mix(vec3(dot(rc,vec3(.33))),rc,.35)*1.15;diffuseColor.rgb*=rc;diffuseColor.rgb*=.9+.2*texture2D(roofMap,vWP2.xz*.011).g;}
  else if(fn.y<-.5){diffuseColor.rgb*=.25;}
  else{vec2 tg=normalize(vec2(-fn.z,fn.x));float hh=dot(vWP2.xz,tg);vec2 fu=vec2(hh/8.0,vWP2.y/7.2);
    diffuseColor*=mapTexelToLinear(texture2D(map,fu));glassF=texture2D(maskMap,fu).r;
    float cell=fract(sin(floor(vWP2.y/3.6)*12.9+floor(hh/2.0)*7.3)*437.5);diffuseColor.rgb*=mix(1.0,.75+.5*cell,glassF);   // some windows lighter, some darker (blinds, rooms)
    diffuseColor.rgb*=mix(.82,1.0,smoothstep(0.0,14.0,vWP2.y));}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.05,glassF);').replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(metalness,.8,glassF);');};
  m.customProgramCacheKey=()=>'rooftopFacade';
  return m;}
const S=o=>new THREE.MeshStandardMaterial(o);

// runs of road that buildings hold up (they break at gaps, at drops and at bridges)
function roadRuns(PTS){const runs=[];
  for(const r of [...new Set(PTS.map(p=>p.r))]){const L=PTS.filter(p=>p.r===r);let cur=null;
    const push=()=>{if(cur&&cur.pts.length>3)runs.push(cur);cur=null;};
    // start after the biggest hole so a run never wraps round the lap
    let st=0,big=-1;for(let k=0;k<L.length;k++){const nx=L[(k+1)%L.length],gap=(nx.i-L[k].i+N)%N;if(gap>big){big=gap;st=(k+1)%L.length;}}
    for(let k=0;k<L.length;k++){const p=L[(st+k)%L.length],prev=k?L[(st+k-1)%L.length]:null;
      const broken=!prev||((p.i-prev.i+N)%N)>1||Math.abs(p.y-prev.y)>1||!p.sup;
      if(broken&&cur){cur.endGap=true;push();}
      if(!p.sup)continue;
      if(!cur)cur={main:r<0,r,pts:[],startGap:true};
      cur.pts.push(p);}
    push();}
  return runs;}

// a box building: {x,z,w,d,rot,top,style}
function obbHas(b,x,z,pad=0){const dx=x-b.x,dz=z-b.z,c=Math.cos(b.rot),s=Math.sin(b.rot),a=dx*s+dz*c,l=dx*c-dz*s;return Math.abs(a)<=b.d/2+pad&&Math.abs(l)<=b.w/2+pad;}

function trackBuildings(SAMP){const blocks=[],runs=roadRuns(SAMP);
  for(const run of runs){const pts=run.pts;let k=0;
    while(k<pts.length-1){let len=0,e=k;const want=run.main?30+rnd()*18:1e9;
      while(e<pts.length-1&&len<want){len+=Math.hypot(pts[e+1].x-pts[e].x,pts[e+1].z-pts[e].z);e++;}
      let rest=0;for(let q=e;q<pts.length-1;q++)rest+=Math.hypot(pts[q+1].x-pts[q].x,pts[q+1].z-pts[q].z);
      if(rest<16){e=pts.length-1;}   // no tiny building at the end of a run
      const ch=pts.slice(k,e+1),first=ch[0],last=ch[ch.length-1],i0=first.i;
      let dx=last.x-first.x,dz=last.z-first.z,L=Math.hypot(dx,dz);if(L<3){dx=first.tx;dz=first.tz;L=1;}dx/=L;dz/=L;
      const px=-dz,pz=dx,ox=first.x,oz=first.z,hw=run.main?HW:(first.hw||HW);
      let a0=1e9,a1=-1e9,l0=1e9,l1=-1e9,ymin=1e9;for(const p of ch){const a=(p.x-ox)*dx+(p.z-oz)*dz,l=(p.x-ox)*px+(p.z-oz)*pz;a0=Math.min(a0,a);a1=Math.max(a1,a);l0=Math.min(l0,l);l1=Math.max(l1,l);ymin=Math.min(ymin,p.y);}
      const atStart=k===0,atEnd=e===pts.length-1;
      a0-=atStart?(run.startGap?.4:1.5):0;a1+=atEnd?(run.endGap?.4:1.5):0;
      let mL=run.main?3+rnd()*9:1.6,mR=run.main?3+rnd()*9:1.6;
      const top=run.main?ymin-.6:ymin-.06-.04*run.r;
      // never swallow a lower part of the track: shrink the roof on that side
      for(const q of SAMP){if(q.y>top+.4)continue;const a=(q.x-ox)*dx+(q.z-oz)*dz;if(a<a0-q.hw-2||a>a1+q.hw-(-2))continue;
        const l=(q.x-ox)*px+(q.z-oz)*pz;
        if(l>l1){mR=Math.min(mR,l-l1-hw-q.hw-2.5);}else if(l<l0){mL=Math.min(mL,l0-l-hw-q.hw-2.5);}}
      mL=Math.max(0,mL);mR=Math.max(0,mR);
      const lo=l0-hw-mL,hi=l1+hw+mR,ca=(a0+a1)/2,cl=(lo+hi)/2;
      blocks.push({x:ox+dx*ca+px*cl,z:oz+dz*ca+pz*cl,d:a1-a0,w:hi-lo,rot:Math.atan2(dx,dz),top,style:Math.floor(rnd()*3),track:true,main:run.main,
        dx,dz,px,pz,ox,oz,a0,a1,lo,hi,roadLo:l0-hw-.5,roadHi:l1+hw+.5,pts:ch});
      k=e+(run.main&&!atEnd?Math.max(2,Math.round((3+rnd()*4)/SPACING)):0);   // an alley between two buildings (the road deck bridges it)
      if(!run.main)break;}}
  return blocks;}

// ---- INDOOR: parts of the lap that run inside buildings. Every wall, floor and ceiling here is swept along the road itself,
//      so nothing can stick into the road on a bend. ----
const SECS=[
  {kind:'office',from:[159,-97],to:[161,-30],W:19,Hc:5.6,top:27,fac:'fac_glass',exp:1.3},
  {kind:'mall',from:[56,40],to:[55,93],W:21,Hc:13,top:13.6,fac:'fac_conc',exp:1.0},
  {kind:'garage',from:[101,113],to:[118,177],W:16,Hc:5.2,top:5.65,fac:'fac_conc',exp:1.28}];
let INF=null,EX0=1.55,EXM=1;            // per road index: which indoor part (0 = outside); skyway indices on route 0
const KIND={office:1,mall:2,garage:3};
function nearMain(x,z){let b=0,bd=1e18;for(let i=0;i<N;i++){if(FKI[i]>=0)continue;const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;}
function seq(a,b){const L=[];let s=0,prev=-1;for(let i=a;;i=(i+1)%N){if(prev>=0)s+=Math.hypot(P[i].x-P[prev].x,P[i].z-P[prev].z);L.push({i,s});prev=i;if(i===b)break;}return L;}
function markIndoor(){INF=new Uint8Array(N);
  for(const S of SECS){S.i0=nearMain(...S.from);S.i1=nearMain(...S.to);S.L=seq((S.i0-1+N)%N,(S.i1+1)%N);S.len=S.L[S.L.length-1].s;
    for(const {i} of S.L)INF[i]=KIND[S.kind];}}
// geometry buckets: many swept strips merged into one mesh per material
function Bk(){const B={};const get=n=>B[n]||(B[n]={pos:[],uv:[],idx:[]});
  const at=(i,l,y,ab)=>[P[i].x+NR[i].x*l,ab?y:P[i].y+y,P[i].z+NR[i].z*l];
  // prof: [[lat,y,abs?],...] swept over the samples L; uvf(s,lat,yRel,yAbs) -> [u,v]; want: +1 make the face point up (for the facade shader's roofs)
  get.sweep=(name,L,prof,uvf,want=0)=>{const b=get(name),b0=b.pos.length/3,m=prof.length;
    for(const {i,s} of L)for(const [l,y,ab] of prof){const p=at(i,l,y,ab);b.pos.push(...p);b.uv.push(...uvf(s,l,p[1]-P[i].y,p[1]));}
    let flip=false;if(want&&L.length>1&&m>1){const q=k=>b.pos.slice(3*k,3*k+3),A=q(b0),Bq=q(b0+m),C=q(b0+1);
      const u=[C[0]-Bq[0],C[1]-Bq[1],C[2]-Bq[2]],v=[A[0]-Bq[0],A[1]-Bq[1],A[2]-Bq[2]],ny=u[2]*v[0]-u[0]*v[2];if(Math.sign(ny)!==want)flip=true;}
    for(let r=1;r<L.length;r++){const a=b0+(r-1)*m,c=b0+r*m;for(let k=0;k<m-1;k++){if(!flip)b.idx.push(a+k,c+k,a+k+1,c+k,c+k+1,a+k+1);else b.idx.push(a+k,a+k+1,c+k,c+k,a+k+1,c+k+1);}}};
  // a flat quad from 4 corners (world), uv = world metres
  get.quad=(name,ps)=>{const b=get(name),b0=b.pos.length/3;for(const p of ps){b.pos.push(...p);b.uv.push(p[0]*.7+p[2]*.7,p[1]);}b.idx.push(b0,b0+1,b0+2,b0,b0+2,b0+3);};
  get.mesh=(name,mat,shadow=true)=>{const b=B[name];if(!b||!b.idx.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.setIndex(b.idx);g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.castShadow=shadow;m.receiveShadow=true;world.add(m);return m;};
  get.at=at;return get;}
// instanced copies with full scale: [x,y,z,rotY,sx,sy,sz,pitch]
function inst(geo,mat,list,shadow=false){const im=new THREE.InstancedMesh(geo,mat,Math.max(1,list.length)),o=new THREE.Object3D();
  list.forEach(([x,y,z,r=0,sx=1,sy=1,sz=1,pt=0],k)=>{o.position.set(x,y,z);o.rotation.set(pt,r,0,'YXZ');o.scale.set(sx,sy,sz);o.updateMatrix();im.setMatrixAt(k,o.matrix);});
  im.count=list.length;im.castShadow=shadow;im.receiveShadow=true;im.frustumCulled=false;world.add(im);return im;}
const glow=(c,i=1)=>{const m=S({color:0xffffff,emissive:c,emissiveIntensity:i,roughness:.4});return m;};
// a sign: canvas text, lit
function signTex(w,h,bg,fg,t1,t2,font=0){return canvasTex(w,h,g=>{g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
  g.font='900 '+Math.round(h*(t2?.42:.6))+'px Arial,sans-serif';g.fillText(t1,w/2,h*(t2?.38:.52));if(t2){g.font='600 '+Math.round(h*.22)+'px Arial,sans-serif';g.fillText(t2,w/2,h*.76);}});}
let SIGNBACK=null;function signMesh(tex,w,h,x,y,z,ry){const bk=SIGNBACK||(SIGNBACK=S({color:0x24272c,roughness:.6,metalness:.4})),f=S({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.85,roughness:.5});
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,.12),[bk,bk,bk,bk,f,bk]);m.position.set(x,y,z);m.rotation.y=ry+PI;world.add(m);return m;}   // ry = the road's heading: the sign faces the karts coming
// shop fronts: 8 made-up shops in one picture, 10 m wide each
function shopTex(){const SH=[['LUMOLO','lamps & light','#f4c430','#1b1b1b'],['NORTHFERN','outdoor gear','#2f6b4f','#ffffff'],['PIXELPOP','games','#7b2ff7','#ffffff'],['BAO BAO BAR','dumplings','#d33f49','#fff3d6'],
  ['ZIPZAP KICKS','sneakers','#111316','#7fd3ff'],['PAPERJAM','books & paper','#f2efe6','#2a2a2a'],['TOFU & TEA','tea house','#8bb174','#ffffff'],['MOONBEAM TOYS','toys','#1f3a93','#ffd84d']];
  return canvasTex(4096,288,g=>{SH.forEach(([n,sub,bg,fg],k)=>{const x0=k*512;
    g.fillStyle='#2b2e33';g.fillRect(x0,0,512,288);                                   // frame
    const gr=g.createLinearGradient(0,70,0,288);gr.addColorStop(0,'#fdf6e8');gr.addColorStop(1,'#d9cbb2');g.fillStyle=gr;g.fillRect(x0+14,70,484,212);   // lit shop inside
    g.fillStyle=bg;for(let r=0;r<3;r++)for(let c=0;c<5;c++){if((r*5+c+k)%3===0)continue;g.globalAlpha=.55;g.fillRect(x0+40+c*90,110+r*52,60,34);}g.globalAlpha=1;   // goods on shelves
    g.fillStyle='rgba(60,50,40,.55)';for(let c=0;c<6;c++)g.fillRect(x0+30+c*84,140,70,4),g.fillRect(x0+30+c*84,192,70,4),g.fillRect(x0+30+c*84,244,70,4);
    g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.moveTo(x0+60,282);g.lineTo(x0+200,70);g.lineTo(x0+250,70);g.lineTo(x0+110,282);g.fill();   // glass sheen
    g.fillStyle='#3a3f46';for(const xx of [x0+14,x0+250,x0+492])g.fillRect(xx,70,6,212);g.fillStyle='#1d2024';g.fillRect(x0+220,150,72,132);   // mullions, door
    g.fillStyle=bg;g.fillRect(x0+8,6,496,58);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font='900 36px Arial,sans-serif';g.fillText(n,x0+256,30);g.font='600 15px Arial,sans-serif';g.fillText(sub,x0+256,53);});});}
function stripeTex(a='#f2b705',b='#1b1b1b',n=8){return canvasTex(256,64,g=>{g.fillStyle=a;g.fillRect(0,0,256,64);g.fillStyle=b;for(let k=-2;k<n+2;k++){g.beginPath();const x=k*256/n;g.moveTo(x,64);g.lineTo(x+128/n,64);g.lineTo(x+128/n+64,0);g.lineTo(x+64,0);g.fill();}});}

function buildIndoor(occMark){
  const K=Bk(),A2=(n,sz,o={})=>S(Object.assign({map:atex(A(n+'_color.jpg'),{rep:[1/sz,1/sz]}),normalMap:atex(A(n+'_normal.jpg'),{srgb:false,rep:[1/sz,1/sz]}),roughness:.6,side:THREE.DoubleSide},o));
  const FT=(n,sz)=>atex(A(n+'_color.jpg'),{rep:[1/sz,1/sz]});   // emissive = the floor's own picture, a little: light bouncing round the room
  const floorM={office:A2('office',2.2,{roughness:.7,color:0xc9c6c2,envMapIntensity:.5,emissive:0x6c6a68,emissiveMap:FT('office',2.2)}),mall:A2('mall',2.6,{roughness:.6,color:0xc4beb4,envMapIntensity:.6,normalScale:new THREE.Vector2(.35,.35)}),
    garage:A2('garage',3,{roughness:.9,color:0xffffff,envMapIntensity:.5,emissive:0x7a7c7e,emissiveMap:FT('garage',3)})};   // indoors the sky can't be seen everywhere: less sky reflection
  for(const m of Object.values(floorM)){m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-4;}
  const ceilT=atex(A('ceil_color.jpg'),{rep:[1/3,1/3]}),
    tileT=canvasTex(256,256,g=>{g.fillStyle='#ecebe7';g.fillRect(0,0,256,256);for(let k=0;k<2500;k++){const v=225+Math.random()*25|0;g.fillStyle=`rgb(${v},${v},${v-3})`;g.fillRect(Math.random()*256,Math.random()*256,2,2);}
      g.fillStyle='#a9aaa8';for(const t of [0,128]){g.fillRect(t,0,3,256);g.fillRect(0,t,256,3);}},1/1.2,1/1.2),   // office ceiling: 60 cm tiles
    ceilM=S({map:tileT,emissiveMap:tileT,emissive:0x5c5c5a,color:0xdcdcda,roughness:.9,side:THREE.DoubleSide}),plasM=A2('ceil',3,{roughness:.9,color:0xe9e4dc,emissive:0x3a3936,emissiveMap:ceilT});   // a little glow = light bouncing off the floor
  const gceilM=A2('ceil',3,{roughness:.95,color:0xb4b8bc,emissive:0x8a8e92,emissiveMap:ceilT}),gcolM=S({color:0xdadcdf,roughness:.8});
  const glassI=new THREE.MeshPhysicalMaterial({color:0xdff2f6,roughness:.05,metalness:.1,transparent:true,opacity:.2,side:THREE.DoubleSide,depthWrite:false,clearcoat:1});
  const glassWin=new THREE.MeshPhysicalMaterial({color:0xcfe6f0,roughness:.03,metalness:.2,transparent:true,opacity:.24,side:THREE.DoubleSide,depthWrite:false,clearcoat:1,envMapIntensity:1.4});
  const steel=S({color:0xc9cdd2,roughness:.3,metalness:.8,side:THREE.DoubleSide}),darkS=S({color:0x2c3036,roughness:.5,metalness:.6}),white=S({color:0xf3f2ef,roughness:.55}),yellow=S({color:0xf2c200,roughness:.6,side:THREE.DoubleSide});
  const facs={};const facOf=n=>facs[n]||(facs[n]=(()=>{const m=facadeMat(n);m.side=THREE.DoubleSide;return m;})());
  const panel=glow(0xfff6e8,1.6),tube=glow(0xf2fbff,1.9),screen=S({color:0x10141a,emissive:0x6fa8dc,emissiveIntensity:.7,roughness:.3});
  const hUV=(s,l)=>[l,s],vUV=(s,l,yr,ya)=>[s,ya];
  const lists={};const L_=n=>lists[n]||(lists[n]=[]);
  const pos=(i,l,dy=0)=>K.at(i,l,dy);
  const sampleAt=(S,s)=>{let b=S.L[0];for(const q of S.L)if(Math.abs(q.s-s)<Math.abs(b.s-s))b=q;return b;};
  for(const S of SECS){const L=S.L,W=S.W,Hc=S.Hc,top=S.top,fac=facOf(S.fac),HO=HW+1.4,in0=L[1].s,in1=L[L.length-2].s;
    occMark(L,W+3);
    // the shell outside: walls from the street up to the roof, the roof, and the two end walls with a hole for the road
    if(S.kind==='office')K.sweep('fac'+S.fac,L,[[-W,top],[W,top]],hUV,1);
    for(const sd of [-1,1]){K.sweep('fac'+S.fac,L,[[sd*W,0,true],[sd*W,-.05]],vUV);
      if(S.kind==='office')K.sweep('fac'+S.fac,L,[[sd*W,Hc],[sd*W,top]],vUV);
      if(S.kind==='mall'){K.sweep('fac'+S.fac,L,[[sd*W,-.05],[sd*W,top]],vUV);K.sweep('fac'+S.fac,L,[[sd*(W-5.5),top],[sd*W,top]],hUV,1);}
      K.sweep('fac'+S.fac,L,[[sd*W,top],[sd*(W+.25),top],[sd*(W+.25),top+1.1],[sd*(W-.2),top+1.1],[sd*(W-.2),top]],vUV);}   // roof edge wall (follows the road too)
    for(const e of [0,L.length-1]){const i=L[e].i,y=P[i].y,pp=(l,yy)=>[P[i].x+NR[i].x*l,yy,P[i].z+NR[i].z*l],T2=y+top;
      const hole=S.kind==='mall'?y+7.2:y+Hc-.01;
      K.quad('fac'+S.fac,[pp(-W,0),pp(-HO,0),pp(-HO,T2),pp(-W,T2)]);K.quad('fac'+S.fac,[pp(HO,0),pp(W,0),pp(W,T2),pp(HO,T2)]);
      K.quad('fac'+S.fac,[pp(-HO,0),pp(HO,0),pp(HO,y-.06),pp(-HO,y-.06)]);K.quad('fac'+S.fac,[pp(-HO,hole),pp(HO,hole),pp(HO,T2),pp(-HO,T2)]);
}
    // floor (over the road too: the road becomes the shop/office floor) and ceiling
    K.sweep('floor_'+S.kind,L,[[-W,.04],[-HW-.6,.04],[HW+.6,.04],[W,.04]],hUV,1);
    if(S.kind==='office'){
      K.sweep('ceil',L,[[-W,Hc],[W,Hc]],hUV);
      for(const sd of [-1,1]){K.sweep('win',L,[[sd*W,-.05],[sd*W,Hc]],vUV);
        K.sweep('glassI',L,[[sd*(HW+.35),.04],[sd*(HW+.35),1.05]],vUV);K.sweep('steel',L,[[sd*(HW+.28),1.07],[sd*(HW+.42),1.07]],hUV);
        K.sweep('steel',L,[[sd*(HW+.3),.04],[sd*(HW+.3),.12]],vUV);}
      // ceiling light panels, columns, desks with screens and chairs, plants, window mullions
      for(let s=in0+1.2;s<in1-1;s+=2.6){const q=sampleAt(S,s);for(const l of [-16.5,-12.5,-8.5,-4,0,4,8.5,12.5,16.5]){const p=pos(q.i,l,Hc-.03);L_('panel').push([...p,HEAD[q.i]]);}}
      for(let s=in0+4;s<in1-3;s+=9){const q=sampleAt(S,s);for(const sd of [-1,1]){L_('col').push([...pos(q.i,sd*(HW+1.9),Hc/2),0,1,Hc,1]);}}
      for(let s=in0+3.5;s<in1-3;s+=4.3){const q=sampleAt(S,s),h=HEAD[q.i];if(((s-in0-4)%9+9)%9<1.4)continue;
        for(const sd of [-1,1])for(const L0 of [12.2,15.8]){const c=sd*L0;
          L_('desk').push([...pos(q.i,c,.74),h]);L_('divider').push([...pos(q.i,c,.95),h]);for(const e of [-.76,.76])L_('dleg').push([...pos(q.i,c+e,.37),h]);
          for(const e of [-1,1])for(const f of [-.4,.4]){const p=pos(q.i,c+e*.32,1.02);const t=V(Math.sin(h),0,Math.cos(h));L_('mon').push([p[0]+t.x*f,p[1],p[2]+t.z*f,h]);
            const pc=pos(q.i,c+e*1.1,.5);if(rnd()<.85)L_('chair').push([pc[0]+t.x*f*1.3,pc[1],pc[2]+t.z*f*1.3,h+r2(.4)]);}}}
      for(let s=in0+2;s<in1-1;s+=6.5){const q=sampleAt(S,s);for(const sd of [-1,1]){const p=pos(q.i,sd*(W-1.1),.3);L_('pot').push([...p,0]);L_('bush').push([p[0],p[1]+.95,p[2],rnd()*TAU,1,1.25,1]);}}
      for(let s=0;s<S.len;s+=1.6){const q=sampleAt(S,s);for(const sd of [-1,1])L_('mull').push([...pos(q.i,sd*(W-.04),Hc/2),HEAD[q.i],1,Hc,1]);}
      // signs: the company name over the way in, a warning over the way out (the road drops a floor right after)
      {const q=L[0],p=pos(q.i,0,Hc+2.2);signMesh(signTex(1024,160,'#0f2f5c','#ffffff','NIMBUS AIR','headquarters · floor 14'),13,2.1,p[0],p[1],p[2],HEAD[q.i]);
       const q2=L[L.length-2],p2=pos(q2.i,0,Hc-.75);signMesh(signTex(1024,128,'#e8343f','#ffffff','MIND THE DROP!'),8,1,p2[0],p2[1],p2[2],HEAD[q2.i]);}
    }
    if(S.kind==='mall'){const G=W-5.5;
      for(const sd of [-1,1]){
        K.sweep('shop',L,[[sd*(W-.1),.04],[sd*(W-.1),5.4]],(s,l,yr)=>[sd*s/80+(sd>0?.5:0),yr/5.4]);   // sd*s: the shop names read the right way round on both sides
        K.sweep('shop',L,[[sd*(W-.1),6.2],[sd*(W-.1),11.6]],(s,l,yr)=>[sd*s/80+(sd>0?.25:.75),(yr-6.2)/5.4]);
        K.sweep('plas',L,[[sd*(W-.1),5.4],[sd*(W-.1),6.2]],vUV);K.sweep('plas',L,[[sd*(W-.1),11.6],[sd*(W-.1),Hc]],vUV);
        K.sweep('floor_mall',L,[[sd*G,6.2],[sd*(W-.1),6.2]],hUV,1);K.sweep('ceil',L,[[sd*G,5.85],[sd*(W-.1),5.85]],hUV);K.sweep('plas',L,[[sd*G,5.85],[sd*G,6.2]],vUV);   // upper gallery
        K.sweep('glassI',L,[[sd*G,6.2],[sd*G,7.25]],vUV);K.sweep('steel',L,[[sd*(G-.08),7.27],[sd*(G+.08),7.27]],hUV);
        K.sweep('ceil',L,[[sd*G,Hc],[sd*W,Hc]],hUV);K.sweep('plas',L,[[sd*G,Hc],[sd*G,top]],vUV);
        K.sweep('steel',L,[[sd*(HW+.3),.04],[sd*(HW+.3),.5]],vUV);K.sweep('steel',L,[[sd*(HW+.22),.5],[sd*(HW+.38),.5]],hUV);}   // low steel kerb wall at the road edge
      K.sweep('skylight',L,[[-G,Hc],[G,Hc]],hUV);
      for(let s=in0;s<in1;s+=4){const q=sampleAt(S,s);L_('beam').push([...pos(q.i,0,Hc-.2),HEAD[q.i],2*G+.6,1,1]);}
      for(let s=in0+1.5;s<in1-1;s+=3){const q=sampleAt(S,s);for(const sd of [-1,1])L_('gpanel').push([...pos(q.i,sd*(W-2.8),5.82),HEAD[q.i]]);}
      for(let s=in0+3;s<in1-2;s+=6.5){const q=sampleAt(S,s);for(const sd of [-1,1]){const p=pos(q.i,sd*(HW+1.7),.3);L_('planter').push([...p,HEAD[q.i]]);for(const f of [-.7,.7]){const t=V(Math.sin(HEAD[q.i]),0,Math.cos(HEAD[q.i]));L_('bush').push([p[0]+t.x*f,p[1]+.75,p[2]+t.z*f,rnd()*TAU,1.1,.9,1.1]);}}}
      // two escalators (one each side) up to the gallery, with a landing that joins it
      [[.22,1],[.55,-1]].forEach(([f,sd])=>{const s0=in0+(in1-in0)*f,a=sampleAt(S,s0),b=sampleAt(S,s0+10.7),lat=sd*12.2,A3=pos(a.i,lat,.05),B3=pos(b.i,lat,6.2);
        const dx=B3[0]-A3[0],dz=B3[2]-A3[2],dh=Math.hypot(dx,dz),ry=Math.atan2(dx,dz),pt=-Math.atan2(B3[1]-A3[1],dh),len=Math.hypot(dh,B3[1]-A3[1]),c=[(A3[0]+B3[0])/2,(A3[1]+B3[1])/2,(A3[2]+B3[2])/2];
        const ox=Math.cos(ry),oz=-Math.sin(ry);L_('esc').push([c[0],c[1]+.1,c[2],ry,1,1,len,pt]);L_('step').push([c[0],c[1]+.57,c[2],ry,1,1,len,pt]);
        for(const e of [-.66,.66]){L_('escG').push([c[0]+ox*e,c[1]+1.05,c[2]+oz*e,ry,1,1,len,pt]);L_('rail').push([c[0]+ox*e,c[1]+1.55,c[2]+oz*e,ry,1,1,len+.6,pt]);}
        const p=pos(b.i,sd*14.1,6.05);L_('landing').push([...p,HEAD[b.i],4.6,1,2.8]);});
      // banners hanging from the glass roof, and the mall's name over the way in
      const bt=[signTex(256,512,'#e8343f','#fff','SALE','up to 50%'),signTex(256,512,'#1f6fd1','#fff','NEW','spring styles'),signTex(256,512,'#f2b705','#1b1b1b','FOOD','level 2')];
      let bk=0;for(let s=in0+6;s<in1-4;s+=13){const q=sampleAt(S,s);for(const sd of [-1,1]){const p=pos(q.i,sd*(G-1.6),9.6);signMesh(bt[bk++%3],2.2,4.4,p[0],p[1],p[2],HEAD[q.i]);}}
      {const q=L[0],p=pos(q.i,0,9.6);signMesh(signTex(1024,200,'#f4efe6','#3a2f28','SKYLINE GALLERIA','shops · food · fun'),14,2.7,p[0],p[1],p[2],HEAD[q.i]);}
    }
    if(S.kind==='garage'){const sl=.45;
      K.sweep('gceil',L,[[-W,Hc],[W,Hc]],hUV);K.sweep('floor_garage',L,[[-W,Hc+sl],[W,Hc+sl]],hUV,1);
      for(const sd of [-1,1]){K.sweep('conc',L,[[sd*W,Hc],[sd*W,Hc+sl]],vUV);
        K.sweep('conc',L,[[sd*(W-.25),-.05],[sd*(W-.25),1.1],[sd*W,1.1],[sd*W,-.05]],vUV);   // low wall: the open sides look out on the city
        K.sweep('yline',L,[[sd*(HW-.5),.052],[sd*(HW-.25),.052]],hUV);
        K.sweep('steel',L,[[sd*(HW+.3),.04],[sd*(HW+.3),.35]],vUV);}
      for(let s=in0+2;s<in1-1;s+=7.8){const q=sampleAt(S,s);for(const l of [-(W-.5),-(HW+1.4),HW+1.4,W-.5]){const p=pos(q.i,l,Hc/2);L_('gcol').push([...p,HEAD[q.i],1,Hc,1]);L_('gstripe').push([p[0],P[q.i].y+.5,p[2],HEAD[q.i]]);}}
      const ccol=[0xd33f49,0x2f6fdb,0xf2b705,0xffffff,0x222428,0x8a9099,0x26a269,0xe66100,0xc9ccd1,0x5b3a8c];
      for(let s=in0+1.5;s<in1-1;s+=2.6){const q=sampleAt(S,s),h=HEAD[q.i];if(((s-in0-2)%7.8+7.8)%7.8<1.1)continue;
        for(const sd of [-1,1]){const p=pos(q.i,sd*12.8,0),q2=sampleAt(S,s+2.6),p2=pos(q2.i,sd*12.8,0);if(Math.hypot(p2[0]-p[0],p2[2]-p[2])<2.35)continue;   // inside of the bend: bays too squeezed
          if(rnd()<.72)L_('car').push([p[0],p[1]+.62,p[2],h+PI/2+(sd>0?PI:0)+r2(.05),ccol[(rnd()*ccol.length)|0]]);
          const e=pos(q.i,sd*12.8,.055);const t=V(Math.sin(h),0,Math.cos(h));L_('bay').push([e[0]+t.x*1.3,e[1],e[2]+t.z*1.3,h]);
          const rp=pos(q.i,sd*12.8,Hc+sl);if(rnd()<.3)L_('car').push([rp[0],rp[1]+.62,rp[2],h+PI/2+(sd>0?PI:0),ccol[(rnd()*ccol.length)|0]]);}}
      for(let s=in0+1;s<in1;s+=3.9){const q=sampleAt(S,s);for(const l of [-12.8,-4.5,0,4.5,12.8])L_('tube').push([...pos(q.i,l,Hc-.05),HEAD[q.i]]);}
      for(let s=in0+6;s<in1-3;s+=16){const q=sampleAt(S,s);for(const sd of [-1,1]){const p=pos(q.i,sd*(W-.9),Hc+sl);L_('pole').push([p[0],p[1]+3,p[2],0,1,6,1]);L_('lamp').push([p[0],p[1]+6.05,p[2],HEAD[q.i]]);}}
      {const q=L[1],p=pos(q.i,0,4.75);L_('bar').push([...p,HEAD[q.i],2*(HW+1.3),1,1]);const p2=pos(q.i,0,4.15);signMesh(signTex(512,96,'#1b1b1b','#f2c200','MAX HEIGHT 2.1 m'),3.4,.64,p2[0],p2[1],p2[2],HEAD[q.i]);}
      {const q=sampleAt(S,(in0+in1)/2),p=pos(q.i,0,Hc-.75);signMesh(signTex(768,128,'#f2c200','#1b1b1b','P3  ▲  ROOF'),5,.83,p[0],p[1],p[2],HEAD[q.i]);}
      {const q=L[0],p=pos(q.i,0,Hc+2.3);signMesh(signTex(1024,200,'#1f6fd1','#ffffff','SKYPARK','car park · levels 1 – 4'),12,2.3,p[0],p[1],p[2],HEAD[q.i]);}
    }}
  // meshes, one per material
  for(const n of ['fac_glass','fac_conc','fac_brick'])K.mesh('fac'+n,facOf(n));
  for(const k of ['office','mall','garage'])K.mesh('floor_'+k,floorM[k]);
  K.mesh('ceil',ceilM);K.mesh('gceil',gceilM);K.mesh('plas',plasM);K.mesh('conc',concreteM());K.mesh('steel',steel,false);K.mesh('yline',yellow,false);
  K.mesh('glassI',glassI,false);K.mesh('win',glassWin,true);   // tinted windows: they keep the hard sun out, so the office is lit evenly by its ceiling
  const sky=glassWin.clone();sky.opacity=.16;K.mesh('skylight',sky,false);
  const st=shopTex();K.mesh('shop',S({map:st,emissiveMap:st,emissive:0xffffff,emissiveIntensity:.55,roughness:.35,side:THREE.DoubleSide}),false);
  const G0=(n,geo,mat,sh=false)=>lists[n]&&inst(geo,mat,lists[n],sh);
  G0('panel',new THREE.BoxGeometry(1.25,.05,.62),panel);G0('col',new THREE.CylinderGeometry(.34,.34,1,18),white,true);
  G0('desk',new THREE.BoxGeometry(1.62,.04,1.5),S({color:0xf1efe9,roughness:.45}),true);G0('divider',new THREE.BoxGeometry(.04,.38,1.5),S({color:0x6f8f86,roughness:.95}));
  G0('dleg',new THREE.BoxGeometry(.04,.72,1.4),steel);G0('mon',new THREE.BoxGeometry(.035,.34,.56),screen);G0('chair',rbox(.56,.55,.56,.08),S({color:0x2d3138,roughness:.9}));
  G0('pot',new THREE.CylinderGeometry(.32,.24,.6,14),S({color:0xe9e6e0,roughness:.6}));
  G0('bush',lumpy(new THREE.IcosahedronGeometry(.6,2),.22,5),S({color:0x4f7d3a,roughness:.9}),true);G0('mull',new THREE.BoxGeometry(.08,1,.12),darkS);
  G0('beam',new THREE.BoxGeometry(1,.4,.28),S({color:0x9aa1a8,roughness:.35,metalness:.7}));G0('gpanel',new THREE.BoxGeometry(1.2,.05,.6),panel);G0('planter',new THREE.BoxGeometry(1.2,.6,3),S({color:0xc8bfb2,roughness:.8}),true);
  G0('esc',new THREE.BoxGeometry(1.25,.95,1),S({color:0x9aa1a8,roughness:.35,metalness:.7}),true);
  G0('step',new THREE.BoxGeometry(1.05,.04,1),S({map:canvasTex(64,256,g=>{g.fillStyle='#3a3d42';g.fillRect(0,0,64,256);g.fillStyle='#8a9097';for(let k=0;k<256;k+=8)g.fillRect(0,k,64,2);}),roughness:.5,metalness:.5}));
  G0('escG',new THREE.BoxGeometry(.04,.95,1),glassI);G0('rail',new THREE.BoxGeometry(.1,.1,1),S({color:0x16181b,roughness:.4}));G0('landing',new THREE.BoxGeometry(1,.3,1),S({color:0xe9e4dc,roughness:.6}),true);
  G0('gcol',new THREE.BoxGeometry(.7,1,.7),gcolM,true);G0('gstripe',new THREE.BoxGeometry(.74,1,.74),S({map:stripeTex(),roughness:.7}));
  G0('bay',new THREE.BoxGeometry(5.4,.02,.13),S({color:0xf2f2ee,roughness:.8}));G0('tube',new THREE.BoxGeometry(.16,.07,1.6),tube);
  G0('pole',new THREE.CylinderGeometry(.1,.13,1,8),steel);G0('lamp',new THREE.BoxGeometry(.5,.18,.9),glow(0xfff2d8,1.5));G0('bar',new THREE.BoxGeometry(1,.4,.32),S({map:stripeTex(),roughness:.7}));
  if(lists.car){const body=inst(rbox(1.9,.9,4.4,.16),S({roughness:.3,metalness:.55}),lists.car.map(([x,y,z,r])=>[x,y,z,r]),true),cab=inst(rbox(1.6,.55,2.3,.14),S({color:0x161b22,roughness:.08,metalness:.6}),lists.car.map(([x,y,z,r])=>[x,y+.66,z,r]));
    const c=new THREE.Color();lists.car.forEach((q,k)=>body.setColorAt(k,c.setHex(q[4])));
    inst(new THREE.CylinderGeometry(.36,.36,.25,12).rotateZ(PI/2),darkS,lists.car.flatMap(([x,y,z,r])=>[[-1,-1],[-1,1],[1,-1],[1,1]].map(([a,b])=>[x+Math.cos(r)*a*.86+Math.sin(r)*b*1.35,y-.28,z-Math.sin(r)*a*.86+Math.cos(r)*b*1.35,r])));}
}
// the road's own low side walls (part of the game's raised road) are flattened inside buildings: the rooms have their own edges
function flattenRoadWalls(m){const pa=m.geometry.attributes.position;let n=0;
  for(let k=0;k<pa.count;k++){const x=pa.getX(k),y=pa.getY(k),z=pa.getZ(k),r=nearestRoad(x,z,14);if(!r||r.q.r>=0||!INF[r.q.i])continue;
    if(y>r.q.y+.06){pa.setY(k,r.q.y-.04);n++;}}
  pa.needsUpdate=true;m.geometry.computeVertexNormals();return n;}

function build(def){sd=719;world=instances(new THREE.BoxGeometry(.01,.01,.01),new THREE.MeshBasicMaterial(),[]).parent;
  const SAMP=harvest();markIndoor();for(const p of SAMP)if(p.r<0&&INF[p.i]){p.sup=false;p.indoor=true;}{const m=SAMP.filter(p=>p.r<0);let t=0,n=0;for(let k=1;k<m.length;k++)if(m[k].i===m[k-1].i+1){t+=Math.hypot(m[k].x-m[k-1].x,m[k].z-m[k-1].z);n++;}if(n)SPACING=t/n;}
  const blocks=trackBuildings(SAMP),rng=rnd;
  // ---- heights the city may reach: well below the road near the track; nothing where the track's buildings stand ----
  const G=3,EXT=720,NG=Math.ceil(2*EXT/G),cap=new Float32Array(NG*NG).fill(1e9),gi=(x,z)=>{const a=Math.floor((x+EXT)/G),b=Math.floor((z+EXT)/G);return a<0||b<0||a>=NG||b>=NG?-1:b*NG+a;};
  for(const q of SAMP){const R=q.hw+16;for(let x=q.x-R;x<=q.x+R;x+=G)for(let z=q.z-R;z<=q.z+R;z+=G){const d=Math.hypot(x-q.x,z-q.z);if(d>R)continue;const k=gi(x,z);if(k>=0)cap[k]=Math.min(cap[k],q.y-(d<q.hw+3?60:9));}}
  for(const b of blocks){const R=Math.hypot(b.w,b.d)/2+4;for(let x=b.x-R;x<=b.x+R;x+=G)for(let z=b.z-R;z<=b.z+R;z+=G)if(obbHas(b,x,z,4)){const k=gi(x,z);if(k>=0)cap[k]=-1;}}
  const occ=new Uint8Array(NG*NG);for(const b of blocks){const R=Math.hypot(b.w,b.d)/2+4;for(let x=b.x-R;x<=b.x+R;x+=G)for(let z=b.z-R;z<=b.z+R;z+=G)if(obbHas(b,x,z,3)){const k=gi(x,z);if(k>=0)occ[k]=1;}}
  const occMark=(L,R)=>{for(const {i} of L){const p=P[i];for(let x=p.x-R;x<=p.x+R;x+=G)for(let z=p.z-R;z<=p.z+R;z+=G){if(Math.hypot(x-p.x,z-p.z)>R)continue;const k=gi(x,z);if(k>=0){cap[k]=-1;occ[k]=1;}}}};
  for(const S of SECS)occMark(S.L,S.W+3);
  const capOf=(x0,z0,x1,z1)=>{let m=1e9;for(let x=x0;x<=x1;x+=G)for(let z=z0;z<=z1;z+=G){const k=gi(x,z);if(k>=0)m=Math.min(m,cap[k]);}return m;};
  const mark=(x0,z0,x1,z1)=>{for(let x=x0;x<=x1;x+=G)for(let z=z0;z<=z1;z+=G){const k=gi(x,z);if(k>=0)cap[k]=-1;}};
  // ---- the city: a grid of streets; each block holds 1-4 buildings (or a small park) ----
  const city=[],parks=[],slabs=[],PER=58,BLK=44,OFF0=-PER*.5;
  // the helipad tower next to the start straight
  const heli={x:-58,z:-96,w:22,d:22,rot:0,top:47.5,style:1};const hc=capOf(heli.x-11,heli.z-11,heli.x+11,heli.z+11);if(hc>48){city.push(heli);mark(heli.x-12,heli.z-12,heli.x+12,heli.z+12);}else heli.skip=true;
  for(let gx=-7;gx<=7;gx++)for(let gz=-7;gz<=7;gz++){const bx=OFF0+gx*PER,bz=OFF0+gz*PER,dist=Math.hypot(bx,bz);if(dist>430)continue;
    slabs.push([bx,bz]);
    const parts=rng()<.35?1:rng()<.6?2:4;
    for(let p=0;p<parts;p++){let x0=bx-BLK/2,z0=bz-BLK/2,w=BLK,d=BLK;
      if(parts===2){if(gx%2){w=BLK/2-1;x0+=p*(BLK/2+1);}else{d=BLK/2-1;z0+=p*(BLK/2+1);}}
      if(parts===4){w=BLK/2-1;d=BLK/2-1;x0+=(p%2)*(BLK/2+1);z0+=Math.floor(p/2)*(BLK/2+1);}
      const inset=1+rng()*2;x0+=inset;z0+=inset;w-=2*inset;d-=2*inset;
      const c=capOf(x0,z0,x0+w,z0+d);if(c<0)continue;
      if(rng()<.07&&c>2){parks.push([x0+w/2,z0+d/2,w,d]);mark(x0,z0,x0+w,z0+d);continue;}
      let h=(dist<200?14+rng()*30:dist<320?20+rng()*55:40+rng()*90)*(rng()<.12?1.8:1);h=Math.min(h,c);if(h<8)continue;
      city.push({x:x0+w/2,z:z0+d/2,w,d,rot:0,top:h,style:Math.floor(rng()*3)});mark(x0,z0,x0+w,z0+d);}}
  for(let k=0;k<90;k++){const a=rng()*TAU,r=470+rng()*260,x=Math.cos(a)*r,z=Math.sin(a)*r,w=20+rng()*26;city.push({x,z,w,d:w*(.7+rng()*.6),rot:rng()*PI,top:50+rng()*130,style:Math.floor(rng()*3)});}   // the far skyline
  const all=blocks.concat(city);
  // ---- buildings: three facade styles, each one instanced draw ----
  const mats=[facadeMat('fac_glass'),facadeMat('fac_brick'),facadeMat('fac_conc')],geo=new THREE.BoxGeometry(1,1,1),o=new THREE.Object3D(),col=new THREE.Color();
  const tints=[[0xffffff,0xdfe8f0,0xe8f0e4,0xf2ece0],[0xffffff,0xf0e0d6,0xd8c8be,0xffe8d8],[0xffffff,0xe6e2da,0xd9dde2,0xf0e6d2]];
  for(let s=0;s<3;s++){const list=all.filter(b=>b.style===s);if(!list.length)continue;const im=new THREE.InstancedMesh(geo,mats[s],list.length);
    list.forEach((b,j)=>{o.position.set(b.x,b.top/2,b.z);o.rotation.set(0,b.rot,0);o.scale.set(b.w,b.top,b.d);o.updateMatrix();im.setMatrixAt(j,o.matrix);im.setColorAt(j,col.setHex(tints[s][j%4]));});
    im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;world.add(im);}
  // ---- roofs: low walls round the edge, and the stuff that lives on roofs ----
  const par=[],ac=[],fans=[],tanks=[],legs=[],ants=[],lights=[],sky=[],huts=[],vents=[];
  const onRoad=(x,z,y,pad)=>SAMP.some(q=>Math.abs(q.y-y)<6&&Math.hypot(q.x-x,q.z-z)<q.hw+pad);
  for(const b of all){const c=Math.cos(b.rot),s=Math.sin(b.rot),T0=b.top,far=Math.hypot(b.x,b.z)>440;
    const P2=(a,l)=>[b.x+s*a+c*l,b.z+c*a-s*l];   // a: along the building's length (d), l: across (w)
    if(!b.track)for(const [a,l,len,ry] of [[b.d/2,0,b.w,0],[-b.d/2,0,b.w,0],[0,b.w/2,b.d,1],[0,-b.w/2,b.d,1]]){const [x,z]=P2(a,l);par.push([x,T0+.5,z,b.rot+(ry?PI/2:0),len]);}   // walls along the width run on local x; along the length, turned 90 degrees
    else{   // track roofs: walls only on the outer edges, away from the road
      for(const side of [-1,1]){const l=side>0?b.w/2:-b.w/2,[x,z]=P2(0,l),room=side>0?b.roadLo-b.lo:b.hi-b.roadHi;if(room>2)par.push([x,T0+.5,z,b.rot+PI/2,b.d]);}}   // local +x is the 'lo' side
    if(far)continue;
    const n=Math.round(b.w*b.d/260)+1;
    for(let t=0;t<n*3&&t<40;t++){const a=r2(b.d/2-3),l=r2(b.w/2-3),[x,z]=P2(a,l);if(b.track&&onRoad(x,z,T0,5))continue;const kind=rng();
      if(kind<.38){ac.push([x,T0+.7,z,b.rot]);fans.push([x,T0+1.42,z,0]);}
      else if(kind<.52){tanks.push([x,T0+3.3,z,0]);for(const [u,v] of [[1,1],[1,-1],[-1,1],[-1,-1]])legs.push([x+u*1.1,T0+.9,z+v*1.1,0,0,1.8]);}
      else if(kind<.62){const h=6+rng()*10;ants.push([x,T0+h/2,z,0,0,h]);lights.push([x,T0+h+.2,z,0]);}
      else if(kind<.8)sky.push([x,T0+.35,z,b.rot]);
      else if(kind<.9)huts.push([x,T0+1.5,z,b.rot]);
      else vents.push([x,T0+.8,z,0]);}}
  const steel=S({color:0xb9bec5,roughness:.4,metalness:.7}),dark=S({color:0x3b4046,roughness:.6,metalness:.4});
  { const im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1.1,.45),concreteM(),par.length);par.forEach(([x,y,z,ry,len],j)=>{o.position.set(x,y,z);o.rotation.set(0,ry,0);o.scale.set(len,1,1);o.updateMatrix();im.setMatrixAt(j,o.matrix);});im.receiveShadow=true;im.castShadow=true;im.frustumCulled=false;world.add(im);}
  instances(rbox(2.4,1.4,1.7,.08),S({color:0xd5d8dc,roughness:.45,metalness:.5}),ac).castShadow=true;
  instances(new THREE.CylinderGeometry(.55,.55,.08,18),dark,fans);
  instances(new THREE.CylinderGeometry(1.5,1.5,3,20),S({color:0x8c7a63,roughness:.8,map:atex('j_planks_color.jpg',{rep:[3,1]})}),tanks).castShadow=true;
  instances(new THREE.ConeGeometry(1.6,.9,20).translate(0,1.95,0),dark,tanks.map(([x,y,z])=>[x,y,z,0]));
  instances(new THREE.CylinderGeometry(.09,.09,1,6),steel,legs);
  instances(new THREE.CylinderGeometry(.06,.14,1,6),steel,ants);
  const blink=S({color:0xff2a1a,emissive:0xff2010,emissiveIntensity:2});blink.userData.noPipe=true;instances(new THREE.SphereGeometry(.28,8,6),blink,lights);
  instances(new THREE.BoxGeometry(3,.7,2),new THREE.MeshPhysicalMaterial({color:0x9fc4d8,roughness:.08,metalness:.3,clearcoat:1}),sky);
  instances(new THREE.BoxGeometry(4,3,3.4),concreteM(),huts).castShadow=true;
  instances(new THREE.CylinderGeometry(.5,.6,1.6,12),steel,vents);
  // ramp and drop supports: concrete piers where the road deck is well above its roof
  const piers=[];for(const b of blocks){if(!b.main)continue;for(let q=0;q<b.pts.length;q+=3){const p=b.pts[q],h=p.y-.9-b.top;if(h>.8)piers.push([p.x,b.top+h/2,p.z,p.head,0,h]);}}
  instances(new THREE.BoxGeometry(HW*1.6,1,2.2),concreteM(),piers).castShadow=true;
  // ---- street level: asphalt, pavements round every block, dashed lines, parks, cars ----
  const gm=realGround({tex:A('road'),rep:520,color:0x8e9296});if(gm)gm.position.y=-.02;
  instances(new THREE.BoxGeometry(BLK+3,.3,BLK+3),triMat(A('roof'),{scale:.25,color:0xd8d6d0}),slabs.map(([x,z])=>[x,.15,z,0]));
  const dash=[];for(let k=-7;k<=8;k++){const c=OFF0+(k-.5)*PER;for(let t=-420;t<420;t+=7){dash.push([c,.04,t,0]);dash.push([t,.04,c,PI/2]);}}
  instances(new THREE.BoxGeometry(.25,.02,3),S({color:0xe8e4d8,roughness:.8}),dash);
  { const M=realMats(),shapes=[treeShape(),treeShape()],spots=[[],[]];const lawn=S({map:atex('grass_color.jpg',{rep:[6,6]}),color:0xc8d8b0,roughness:.95});
    for(const [x,z,w,d] of parks){const m=new THREE.Mesh(new THREE.BoxGeometry(w,.5,d),lawn);m.position.set(x,.25,z);m.receiveShadow=true;world.add(m);
      for(let t=0;t<Math.round(w*d/90);t++)spots[t%2].push([x+r2(w/2-2),z+r2(d/2-2),.9+rnd()*.5,rnd()*TAU,.5]);}
    plantTrees(shapes,spots,{bark:M.bark,leaf:M.leaves});}
  // cars drive along the streets (hidden where a track building stands on the street)
  const NC=160,body=new THREE.InstancedMesh(new THREE.BoxGeometry(1.9,1.0,4.4),S({roughness:.35,metalness:.5}),NC),cab=new THREE.InstancedMesh(new THREE.BoxGeometry(1.6,.6,2.2),S({color:0x1c232b,roughness:.1,metalness:.6}),NC);
  const cars=[];const ccol=[0xd33f49,0x2f6fdb,0xf2b705,0xffffff,0x222428,0x8a9099,0x26a269,0xe66100,0xc9ccd1];
  for(let k=0;k<NC;k++){const ax=rng()<.5,line=OFF0+(Math.floor(rng()*16)-7.5)*PER,dir=rng()<.5?1:-1;cars.push({ax,line:line+dir*2.6*(ax?1:-1),dir,s:r2(420),v:9+rng()*8});body.setColorAt(k,col.setHex(ccol[k%ccol.length]));}
  body.frustumCulled=cab.frustumCulled=false;body.castShadow=true;world.add(body);world.add(cab);
  // ---- helipad, billboards (made-up brands) ----
  if(!heli.skip){const hp=new THREE.Mesh(new THREE.CircleGeometry(9,48).rotateX(-PI/2),S({map:atex(A('helipad.png')),transparent:true,roughness:.7}));hp.position.set(heli.x,heli.top+.05,heli.z);world.add(hp);
    const hl=[];for(let k=0;k<12;k++){const a=k/12*TAU;hl.push([heli.x+Math.cos(a)*9.5,heli.top+.15,heli.z+Math.sin(a)*9.5,0]);}instances(new THREE.SphereGeometry(.18,8,6),S({color:0x9fd6ff,emissive:0x6fc0ff,emissiveIntensity:2}),hl);}
  const ads=[['SKYFIZZ','sparkling water','#1f6fd1','#ffffff'],['ZOOMA','energy bar','#f2b705','#1b1b1b'],['PIXELPHONE X','see more','#111316','#7fd3ff'],['KOPI KILAT','fast coffee','#6b3a1f','#ffd9a0'],['NIMBUS AIR','fly further','#ffffff','#2f6fdb'],['TURBO TYRES','grip the sky','#d33f49','#ffffff']];
  const adTex=ad=>canvasTex(512,224,g=>{g.fillStyle=ad[2];g.fillRect(0,0,512,224);g.fillStyle=ad[3];g.font='900 64px Arial,sans-serif';g.textAlign='center';g.fillText(ad[0],256,108);g.font='600 30px Arial,sans-serif';g.fillText(ad[1],256,162);
    g.fillStyle='rgba(255,255,255,.12)';g.fillRect(0,0,512,40);});
  const boards=[],postL=[];
  const board=(x,y,z,ry,ad,w=14,h=6)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,.35),[dark,dark,dark,dark,S({map:adTex(ad),roughness:.6}),dark]);m.position.set(x,y+h/2+3.2,z);m.rotation.y=ry;m.castShadow=true;world.add(m);
    for(const s of [-1,1])postL.push([x+Math.cos(ry)*s*w*.35,y+1.6,z-Math.sin(ry)*s*w*.35,0,0,3.4]);};
  let ai=0;for(const b of blocks){if(!b.main||ai>8)continue;for(const side of [-1,1]){const room=side>0?b.hi-b.roadHi:b.roadLo-b.lo;if(room<6||rnd()<.5)continue;
      const l=side>0?b.roadHi+room*.6:b.roadLo-room*.6,a=(b.a0+b.a1)/2,x=b.ox+b.dx*a+b.px*l,z=b.oz+b.dz*a+b.pz*l;board(x,b.top,z,Math.atan2(b.px,b.pz)+(side>0?PI:0),ads[ai++%ads.length]);break;}}
  // ---- the split: glass skybridge (glass deck + glass side walls) and the billboard ramp ----
  const glass=new THREE.MeshPhysicalMaterial({color:0xd8f0f6,roughness:.04,metalness:.1,transparent:true,opacity:.32,side:THREE.DoubleSide,depthWrite:false,clearcoat:1,envMapIntensity:1.6,
    map:canvasTex(128,128,g=>{g.fillStyle='#fff';g.fillRect(0,0,128,128);g.fillStyle='#7b8a94';g.fillRect(0,0,128,4);g.fillRect(0,0,4,128);})});
  const plank=atex('j_planks_color.jpg',{rep:[1,1]}),beige=atex('wall_color.jpg');
  world.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||!m.material)return;if(m.material.map===plank)m.material=glass;else if(m.material.map===beige){if(!m.geometry.index&&m.geometry.attributes.position.count>3000)flattenRoadWalls(m);m.material=concreteM();}});   // glass deck on the skybridge; grey concrete for the road deck
  const walls=[],rails=[],curbs=[],ribs=[];let ribHW=7;
  const byKey=new Map(SAMP.map(p=>[p.r+':'+p.i,p]));
  for(const r of [...new Set(SAMP.filter(p=>p.r>=0).map(p=>p.r))]){const L=SAMP.filter(p=>p.r===r),wp=[[],[]];
    L.forEach((p,k)=>{let other=null;for(let o=0;o<3;o++)if(o!==r&&byKey.get(o+':'+p.i))other=byKey.get(o+':'+p.i);
      const sep=other?Math.hypot(other.x-p.x,other.z-p.z):99;
      if(p.bridge){for(const [s2,kk] of [[1,0],[-1,1]])wp[kk].push(V(p.x+p.nx*s2*(p.hw+.1),p.y,p.z+p.nz*s2*(p.hw+.1)));}
      else if(k%2===0&&sep>2*p.hw+2){const a=L[k-1]||p,b=L[k+1]||p;let tx=b.x-a.x,tz=b.z-a.z;const tl=Math.hypot(tx,tz)||1;tx/=tl;tz/=tl;let nx=-tz,nz=tx;if(nx*p.nx+nz*p.nz<0){nx=-nx;nz=-nz;}   // this road's own direction (it runs at a slant while the roads split)
        for(const s2 of [1,-1])curbs.push([p.x+nx*s2*(p.hw+.3),p.y+.35,p.z+nz*s2*(p.hw+.3),Math.atan2(tx,tz)]);}
      const nx=L[k+1];if(nx&&nx.i-p.i>3&&!p.bridge&&other){   // a gap (the ramp jump) starts here: a big billboard beside it
        const side=((p.x-other.x)*p.nx+(p.z-other.z)*p.nz)>0?1:-1,x=p.x+p.nx*side*(p.hw+9.5),z=p.z+p.nz*side*(p.hw+9.5);   // the board is 16 m wide and faces the karts: keep all of it off the road
        board(x,p.y-3,z,Math.atan2(-p.tx,-p.tz),['KART RACER','grand prix tonight','#e8343f','#ffffff'],16,7);}});
    for(const side of wp)if(side.length>2){const pos=[],idx=[];side.forEach((p,k)=>{pos.push(p.x,p.y,p.z,p.x,p.y+4,p.z);if(k){const a2=(k-1)*2;idx.push(a2,a2+2,a2+1,a2+1,a2+2,a2+3);}});
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();walls.push(new THREE.Mesh(g,glass));
      rails.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(side.map(p=>p.clone().add(V(0,1.3,0)))),side.length*2,.07,6,false),steel));}
    const BL=L.filter(p=>p.bridge);if(BL.length>2){const hw=BL[0].hw+.1,AR=10,pos=[],idx=[];
      BL.forEach((p,k)=>{for(let a=0;a<=AR;a++){const t=a/AR*PI,l=Math.cos(t)*hw;pos.push(p.x+p.nx*l,p.y+4+Math.sin(t)*2.3,p.z+p.nz*l);}
        if(k){const b0=(k-1)*(AR+1),b1=k*(AR+1);for(let a=0;a<AR;a++)idx.push(b0+a,b1+a,b0+a+1,b1+a,b1+a+1,b0+a+1);}
        if(k%3===0){ribs.push([p.x,p.y,p.z,Math.atan2(p.nx,p.nz)]);}});
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();walls.push(new THREE.Mesh(g,glass));
      ribHW=hw;}}
  if(ribs.length){const pts=[];for(let a=0;a<=12;a++){const t=a/12*PI;pts.push(V(0,4+Math.sin(t)*2.3,Math.cos(t)*ribHW));}
    for(const z of [ribHW,-ribHW])for(let y=2;y>=0;y-=2)pts[z>0?'unshift':'push'](V(0,y,z));
    const rg=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,false,'catmullrom',.02),40,.1,6,false);inst(rg,steel,ribs.map(([x,y,z,r])=>[x,y,z,r]),true);}
  const glassW=glass.clone();glassW.map=null;glassW.opacity=.22;for(const m of walls){m.material=glassW;world.add(m);}for(const m of rails)world.add(m);
  instances(new THREE.BoxGeometry(.45,.7,SPACING*2.05),concreteM(),curbs);
  instances(new THREE.CylinderGeometry(.18,.22,1,8),steel,postL);
  buildIndoor(occMark);
  // ---- moving things ----
  const mtx=new THREE.Matrix4(),q=new THREE.Quaternion(),Y=V(0,1,0),sc=V(1,1,1),zero=V(0,0,0),tmp=V(0,0,0);let tb=0;
  CITY={tick(dt){tb+=dt;blink.emissiveIntensity=(Math.sin(tb*3)>.6)?3:.2;
    for(let k=0;k<NC;k++){const c=cars[k];c.s+=c.v*c.dir*dt;if(c.s>430)c.s=-430;if(c.s<-430)c.s=430;
      const x=c.ax?c.s:c.line,z=c.ax?c.line:c.s,gk=gi(x,z),hid=gk>=0&&occ[gk]===1;
      q.setFromAxisAngle(Y,c.ax?(c.dir>0?PI/2:-PI/2):(c.dir>0?0:PI));tmp.set(x,.85,z);mtx.compose(tmp,q,hid?zero:sc);body.setMatrixAt(k,mtx);tmp.y=1.55;mtx.compose(tmp,q,hid?zero:sc);cab.setMatrixAt(k,mtx);}
    body.instanceMatrix.needsUpdate=true;cab.instanceMatrix.needsUpdate=true;}};
}

KART_MAPS.push({id:'rooftop',name:'Rooftop Run',tag:'Roofs & indoors',desc:'Race across the roofs of a city, 45 m up, and right through its buildings: an office floor, a shopping mall, a car-park spiral and a glass skyway.',seed:719,
  ctrl:[[-130,-150],[-50,-150],[30,-150],[100,-150],[150,-130],[160,-80],[160,-20],[130,10],[80,10],[50,50],[60,100],[102,114],[140,126],[158,134],[166,152],[158,170],[140,178],[115,177],[40,165],[-30,160],[-90,150],[-140,130],[-160,80],[-160,20],[-130,-20],[-160,-70],[-150,-125]],
  height:[[[-130,-150],45],[[100,-150],45],[[157,-104],52,'lin'],[[160,-20],52],[{p:[160,-20],d:1},44],[[60,100],44],[[101,113],44],[[122,177],50,'lin'],[[-95,149],50],[{p:[-118,140],d:1},45],[[-160,80],45]],
  jumps:[{at:[-10,-150],rise:3,ramp:22,len:16},{at:[103,10],rise:3,ramp:20,len:14},{at:[-160,50],rise:3.2,ramp:22,len:17}],
  forks:[{a:[75,167],b:[-82,151],hw:6.5,split:56,merge:56,routes:[
    {name:'Glass skyway',off:14,bridge:[.3,.7]},
    {name:'Billboard ramp',off:-14,jumps:[{u:.52,rise:2.6,ramp:16,len:13}]}]}],
  void:true,noPosts:true,noStand:true,deck:0x9a9a9a,
  sky:0x9fc6ea,fog:[200,900],hemi:[0xffffff,0x6a7a8a],sun:0xfff4e0,ground:['#6f7680','#6a717a'],asphalt:'#474a52',roof:0xe8343f,
  scenery:{kind:'none'},back:{kind:'none'},
  song:[132,7,1],
  real:{sky:'rooftop/sky',sun:[.631,.55,.745],fog:0xaebfd2,fogFar:1150,exp:1.55,light:[.65,2.0],sunC:0xfff1de,hemiG:0x6a6e72,road:{tex:'rooftop/road',color:0xd0d0d0},scenery:'none'},
  build(def){EX0=def.real.exp;EXM=1;build(def);},
  frame(dt){if(CITY)CITY.tick(dt);
    // indoors the eyes adjust: a little more exposure in the office and the car park (the sun can't reach in there)
    if(INF&&typeof player!=='undefined'&&player&&player.idx!=null){const t=FKI[player.idx]<0?INF[player.idx]:0,want=t?SECS[t-1].exp:1;EXM+=(want-EXM)*Math.min(1,2.5*dt);EXPO=EX0*EXM;}
    // every road here is 44 m up or more: a kart standing far below that (not flying) has fallen off a split road: put it back
    for(const k of standings()){if(k.rail||k.air||k.mine===false)continue;if(k.pos.y<30)fellOff(k);}},
});
})();
