/* Rooftop Run: race across the roofs of tall buildings, high above a busy city.
   Roof-to-roof gap jumps, a drop onto a lower roof, and a split: a see-through glass skybridge or a billboard ramp jump.
   Pictures: Poly Haven (CC0): table_mountain_1_puresky (sky), concrete_pavers (roofs), asphalt_04 (roads),
   brick_wall_02 + exterior_wall_cladding (in the facades). The window facades and the helipad are drawn by a script. */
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
  const pts=[...seen.values()].map(q=>({x:q.x,z:q.z,y:q.y,hw:q.hw,i:q.i,r:q.r,nx:q.nx,nz:q.nz,tx:-q.nz,tz:q.nx,head:Math.atan2(-q.nz,q.nx),sup:!q.bridge,bridge:!!q.bridge}));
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

function build(def){sd=719;world=instances(new THREE.BoxGeometry(.01,.01,.01),new THREE.MeshBasicMaterial(),[]).parent;
  const SAMP=harvest();{const m=SAMP.filter(p=>p.r<0);let t=0,n=0;for(let k=1;k<m.length;k++)if(m[k].i===m[k-1].i+1){t+=Math.hypot(m[k].x-m[k-1].x,m[k].z-m[k-1].z);n++;}if(n)SPACING=t/n;}
  const blocks=trackBuildings(SAMP),rng=rnd;
  // ---- heights the city may reach: well below the road near the track; nothing where the track's buildings stand ----
  const G=3,EXT=720,NG=Math.ceil(2*EXT/G),cap=new Float32Array(NG*NG).fill(1e9),gi=(x,z)=>{const a=Math.floor((x+EXT)/G),b=Math.floor((z+EXT)/G);return a<0||b<0||a>=NG||b>=NG?-1:b*NG+a;};
  for(const q of SAMP){const R=q.hw+16;for(let x=q.x-R;x<=q.x+R;x+=G)for(let z=q.z-R;z<=q.z+R;z+=G){const d=Math.hypot(x-q.x,z-q.z);if(d>R)continue;const k=gi(x,z);if(k>=0)cap[k]=Math.min(cap[k],q.y-(d<q.hw+3?60:9));}}
  for(const b of blocks){const R=Math.hypot(b.w,b.d)/2+4;for(let x=b.x-R;x<=b.x+R;x+=G)for(let z=b.z-R;z<=b.z+R;z+=G)if(obbHas(b,x,z,4)){const k=gi(x,z);if(k>=0)cap[k]=-1;}}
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
  const hideIn=blocks.map(b=>b);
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
  world.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||!m.material)return;if(m.material.map===plank)m.material=glass;else if(m.material.map===beige)m.material=concreteM();});   // glass deck on the skybridge; grey concrete for the road deck
  const walls=[],rails=[],curbs=[];
  const byKey=new Map(SAMP.map(p=>[p.r+':'+p.i,p]));
  for(const r of [...new Set(SAMP.filter(p=>p.r>=0).map(p=>p.r))]){const L=SAMP.filter(p=>p.r===r),wp=[[],[]];
    L.forEach((p,k)=>{let other=null;for(let o=0;o<3;o++)if(o!==r&&byKey.get(o+':'+p.i))other=byKey.get(o+':'+p.i);
      const sep=other?Math.hypot(other.x-p.x,other.z-p.z):99;
      if(p.bridge){for(const [s2,kk] of [[1,0],[-1,1]])wp[kk].push(V(p.x+p.nx*s2*(p.hw+.1),p.y,p.z+p.nz*s2*(p.hw+.1)));}
      else if(k%2===0&&sep>2*p.hw+2)for(const s2 of [1,-1])curbs.push([p.x+p.nx*s2*(p.hw+.25),p.y+.35,p.z+p.nz*s2*(p.hw+.25),p.head]);
      const nx=L[k+1];if(nx&&nx.i-p.i>3&&!p.bridge&&other){   // a gap (the ramp jump) starts here: a big billboard beside it
        const side=((p.x-other.x)*p.nx+(p.z-other.z)*p.nz)>0?1:-1,x=p.x+p.nx*side*(p.hw+5),z=p.z+p.nz*side*(p.hw+5);
        board(x,p.y-3,z,Math.atan2(-p.tx,-p.tz),['KART RACER','grand prix tonight','#e8343f','#ffffff'],16,7);}});
    for(const side of wp)if(side.length>2){const pos=[],idx=[];side.forEach((p,k)=>{pos.push(p.x,p.y,p.z,p.x,p.y+1.25,p.z);if(k){const a2=(k-1)*2;idx.push(a2,a2+2,a2+1,a2+1,a2+2,a2+3);}});
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();walls.push(new THREE.Mesh(g,glass));
      rails.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(side.map(p=>p.clone().add(V(0,1.3,0)))),side.length*2,.07,6,false),steel));}}
  const glassW=glass.clone();glassW.map=null;glassW.opacity=.22;for(const m of walls){m.material=glassW;world.add(m);}for(const m of rails)world.add(m);
  instances(new THREE.BoxGeometry(.45,.7,SPACING*2.05),concreteM(),curbs);
  instances(new THREE.CylinderGeometry(.18,.22,1,8),steel,postL);
  // ---- moving things ----
  const mtx=new THREE.Matrix4(),q=new THREE.Quaternion(),Y=V(0,1,0),sc=V(1,1,1),zero=V(0,0,0),tmp=V(0,0,0);let tb=0;
  CITY={tick(dt){tb+=dt;blink.emissiveIntensity=(Math.sin(tb*3)>.6)?3:.2;
    for(let k=0;k<NC;k++){const c=cars[k];c.s+=c.v*c.dir*dt;if(c.s>430)c.s=-430;if(c.s<-430)c.s=430;
      const x=c.ax?c.s:c.line,z=c.ax?c.line:c.s;let hid=false;for(const b of hideIn)if(obbHas(b,x,z,3)){hid=true;break;}
      q.setFromAxisAngle(Y,c.ax?(c.dir>0?PI/2:-PI/2):(c.dir>0?0:PI));tmp.set(x,.85,z);mtx.compose(tmp,q,hid?zero:sc);body.setMatrixAt(k,mtx);tmp.y=1.55;mtx.compose(tmp,q,hid?zero:sc);cab.setMatrixAt(k,mtx);}
    body.instanceMatrix.needsUpdate=true;cab.instanceMatrix.needsUpdate=true;}};
}

KART_MAPS.push({id:'rooftop',name:'Rooftop Run',tag:'Roof jumps',desc:'Race across the roofs of a city, 45 m up. Jump the streets between buildings, drop onto a lower roof, and pick a glass skybridge or a billboard ramp.',seed:719,
  ctrl:[[-130,-150],[-50,-150],[30,-150],[100,-150],[150,-130],[160,-80],[160,-20],[130,10],[80,10],[50,50],[60,100],[110,120],[150,150],[110,168],[40,165],[-30,160],[-90,150],[-140,130],[-160,80],[-160,20],[-130,-20],[-160,-70],[-150,-125]],
  height:[[[-130,-150],45],[[100,-150],45],[[160,-80],52,'lin'],[[160,-20],52],[{p:[160,-20],d:1},44],[[60,100],44],[[150,150],50,'lin'],[[-95,149],50],[{p:[-118,140],d:1},45],[[-160,80],45]],
  jumps:[{at:[-10,-150],rise:3,ramp:22,len:16},{at:[103,10],rise:3,ramp:20,len:14},{at:[-160,50],rise:3.2,ramp:22,len:17}],
  forks:[{a:[75,167],b:[-82,151],hw:6.5,split:56,merge:56,routes:[
    {name:'Glass skybridge',off:14,bridge:[.3,.7]},
    {name:'Billboard ramp',off:-14,jumps:[{u:.52,rise:2.6,ramp:16,len:13}]}]}],
  void:true,noPosts:true,noStand:true,deck:0x9a9a9a,
  sky:0x9fc6ea,fog:[200,900],hemi:[0xffffff,0x6a7a8a],sun:0xfff4e0,ground:['#6f7680','#6a717a'],asphalt:'#474a52',roof:0xe8343f,
  scenery:{kind:'none'},back:{kind:'none'},
  song:[132,7,1],
  real:{sky:'rooftop/sky',sun:[.631,.55,.745],fog:0xaebfd2,fogFar:1150,exp:1.55,light:[.65,2.0],sunC:0xfff1de,hemiG:0x6a6e72,road:{tex:'rooftop/road',color:0xd0d0d0},scenery:'none'},
  build,
  frame(dt){if(CITY)CITY.tick(dt);
    // every road here is 44 m up or more: a kart standing far below that (not flying) has fallen off a split road: put it back
    for(const k of standings()){if(k.rail||k.air||k.mine===false)continue;if(k.pos.y<30)fellOff(k);}},
});
})();
