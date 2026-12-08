/* ---------- Cloud Kingdom: a kingdom of floating islands high above a sea of clouds ----------
   A lap is mostly FLYING. Two short island roads (the start island and the castle island) and two LONG flights:
   1) Falls Canyon (about 1200 m): drop off the island into a canyon of floating rocks, dodge the waterfall curtains
      (they slow you), slalom the rock spires, thread two giant spinning windmills, then a circling flock of giant birds.
   2) The Thunderhead (about 1210 m): a storm with lightning (red warning rings) and wind gusts, three airships circling
      across the path, a long curved tunnel through a cloud mountain with a spinning crystal turnstile, a deep dive and
      a swoop up onto the start island.
   Pictures: the game's shared sky_sunny, cliff rock, grass, trees, cloud.png, metal, planks and the castle map's walls,
   roof slates and cobbled road. Drawn by a script: waterfalls, windmill sails, airship panels. */
(()=>{
const ID='cloudkingdom',PI_=Math.PI,TAU_=Math.PI*2;
let sd=5113;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,r2=n=>(rnd()-.5)*2*n;
const U={t:{value:0}};               // clock for the waterfalls
let C=null;                          // this map's live state (made in build, animated in frame)
const FOG=0xc6dcef,FOGFAR=1500,DARKFOG=0x3b4452;
const ZR=18;                         // half width of the flight tubes

// ---- the lap: start island road (south, heading east) → flight 1 (east) → castle island road (north, heading west) → flight 2 (west) ----
const PT={start:[-20,-158],f1a:[176,-154],f1b:[175,178],f2a:[-172,165],f2b:[-180,-172],jumpB:[40,174]};
const CTRL=[[-20,-158],[50,-150],[115,-165],[170,-152],
  [240,-185],[320,-235],[410,-260],[500,-240],[570,-180],[600,-90],[590,10],[555,110],[490,190],[400,240],[310,250],[235,215],
  [175,178],[110,162],[40,175],[-40,165],[-110,175],[-172,165],
  [-245,190],[-330,235],[-420,250],[-510,225],[-580,160],[-615,70],[-610,-30],[-575,-120],[-510,-195],[-420,-240],[-330,-250],[-250,-215],
  [-180,-172],[-100,-166]];

// ---- where things are in the flights (u = 0..1 along the flight) ----
const F1U={falls:[[.185,-6],[.24,7],[.295,-1]],spires:[.40,.425,.45,.475,.50,.525],
  mills:[{u:.62,x:0,y:3,w:.8,ph:0},{u:.70,x:-3,y:-1,w:-.95,ph:1}],birds:.8};
const F2U={storm:[.02,.44],blimps:[{u:.46,R:30,y:3,ph:0,w:.35},{u:.46,R:30,y:-4,ph:PI_,w:.35},{u:.535,R:24,y:1,ph:1.3,w:-.42}],
  tunnel:[.585,.795],ts:{u:.69,w:1.05}};

// ---- moving (and some standing) obstacles in the flights: the engine moves and tests them, build() makes their meshes ----
function mv(key,r,len,effect){return {kind:'mover',get mesh(){return C&&C.mv[key]?C.mv[key].mesh:null;},
  path:t=>{const m=C&&C.mv[key];return m?m.fn(t):null;},r,len,effect};}
const F1_HZ=[
  ...[0,1,2].map(k=>mv('fall'+k,3.2,22,'slow')),                       // waterfall curtains across the canyon
  ...[0,1,2,3,4,5].map(k=>mv('spire'+k,3.3,24,'bump')),                // rock spires: a slalom
  ...[0,1].flatMap(w=>[mv('w'+w+'hub',2.6,3,'bump'),mv('w'+w+'tower',3.4,30,'bump'),...[0,1,2].map(b=>mv('w'+w+'b'+b,1.8,8,'bump'))]),   // two giant windmills
  ...[0,1,2,3,4].map(k=>mv('bird'+k,3,1.6,'slow'))];                   // a circling flock of giant birds
const F2_HZ=[
  {kind:'lightning',near:[[.09,0,0],[.14,-7,3],[.19,6,-2],[.24,0,5],[.29,-6,-3]],warn:.9,r:6,every:[2.4,4.2]},
  {kind:'lightning',near:[[.12,5,2],[.17,-3,-4],[.22,-8,1],[.27,7,4],[.33,0,0],[.37,-5,2]],warn:.9,r:6,every:[2.8,4.8]},
  ...[0,1,2].map(k=>mv('blimp'+k,4.2,6.8,'bump')),                     // airships circling across the path
  mv('tshub',2.6,2,'bump'),mv('ts0',1.8,6.7,'bump'),mv('ts1',1.8,6.7,'bump')];   // the crystal turnstile in the tunnel

/* ================= helpers ================= */
const SM=o=>new THREE.MeshStandardMaterial(o);
const idxOf=([x,z])=>{let b=0,bd=1e18;for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;};
// a point of a flight path: u along, x sideways (+ = left), y up
function at(Z,u,x=0,y=0){const b=zoneBase(Z,u*Z.len),h=b.h;return {x:b.x+b.nx*x,y:b.y+y,z:b.z+b.nz*x,h,nx:b.nx,nz:b.nz,tx:Math.sin(h),tz:Math.cos(h)};}
// is a box (centre x,z, radius R, heights yLo..yHi) clear of the road and of the flight tubes?
function clear(x,z,R,yLo,yHi){for(let i=0;i<N;i+=2){const p=P[i],zn=ZI[i]>=0,mh=zn?ZR+4:HW+3,mvv=zn?15:6,d=Math.hypot(p.x-x,p.z-z);
    if(d<R+mh&&p.y>yLo-mvv&&p.y<yHi+mvv)return false;}return true;}
function add(geo,mat,x,y,z,o={}){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(o.ry)m.rotation.y=o.ry;m.castShadow=!!o.shadow;m.receiveShadow=true;world.add(m);return m;}
// keep a moving mesh out of the engine's 'merge everything that stands still' step (a mesh with a child is never merged)
function keep(o){o.traverse(c=>{if(c.isMesh&&!c.isInstancedMesh&&!c.children.length)c.add(new THREE.Object3D());});return o;}
// a geometry built standing up, turned so a mover that returns rx:-PI/2 stands it up again (its capsule then points up)
const upright=g=>g.rotateX(PI_/2);
// a floating-island rock (top at y=0, point at -h); the engine's shape, or a lumpy cone if it is missing
const islG=(r,h)=>typeof islandG==='function'?islandG(r,h):lumpy(new THREE.ConeGeometry(r,h,14,6).rotateX(PI_).translate(0,-h/2,0),.15,.4);

/* ================= materials and pictures ================= */
let MT=null;
function mats(){
  const sail=canvasTex(64,128,g=>{g.fillStyle='#efe6d2';g.fillRect(0,0,64,128);g.fillStyle='#c8463c';for(let y=0;y<128;y+=32)g.fillRect(0,y,64,10);
    g.fillStyle='rgba(90,60,30,.5)';for(let x=0;x<64;x+=16)g.fillRect(x,0,2,128);g.fillRect(0,0,64,2);});
  const envT=canvasTex(128,64,g=>{for(let x=0;x<128;x+=16){g.fillStyle=(x/16)%2?'#f4efe6':'#d8483c';g.fillRect(x,0,16,64);}g.fillStyle='rgba(0,0,0,.12)';for(let x=0;x<128;x+=16)g.fillRect(x,0,1,64);});
  MT={rock:triMat('cliff',{scale:.06,color:0xd6cec2}),grass:triMat('grass',{scale:.09,color:0xb9cc9a,rough:.97}),
    wall:triMat('castle/wall',{scale:.16,color:0xf0ebe2}),
    roofB:SM({map:atex('castle/slates_color.jpg',{rep:[3,2]}),color:0x7f9ae0,roughness:.65}),roofR:SM({map:atex('castle/slates_color.jpg',{rep:[3,2]}),color:0xe07a62,roughness:.65}),
    wood:SM({map:atex('j_planks_color.jpg'),normalMap:atex('j_planks_normal.jpg',{srgb:false}),roughness:.8,color:0xc9a88a}),
    sail:SM({map:sail,side:THREE.DoubleSide,roughness:.9}),env:SM({map:envT,roughness:.55,color:0xffffff}),
    metal:SM({map:atex('metal_color.jpg'),normalMap:atex('metal_normal.jpg',{srgb:false}),roughness:.45,metalness:.6,color:0xd8dde4}),
    gold:SM({color:0xe8b64a,metalness:.8,roughness:.3}),dark:SM({color:0x3a3f48,roughness:.6,metalness:.3}),
    white:SM({color:0xf4f1ea,roughness:.7}),grey:SM({color:0x5a5f68,roughness:.8}),beak:SM({color:0xf0a030,roughness:.5}),
    flagR:SM({color:0xd83a34,side:THREE.DoubleSide,roughness:.8}),flagB:SM({color:0x2f62c8,side:THREE.DoubleSide,roughness:.8}),
    glow:SM({color:0x9fe8ff,emissive:0x3fc0ff,emissiveIntensity:2.2,roughness:.2,metalness:.1}),
    glowP:SM({color:0xffc8f0,emissive:0xff5ad0,emissiveIntensity:1.8,roughness:.2})};}
// falling water streaks (white on black, wraps both ways)
function streakTex(){return canvasTex(128,256,g=>{g.fillStyle='#000';g.fillRect(0,0,128,256);
  for(let i=0;i<520;i++){const x=rnd()*128,y=rnd()*256,len=20+rnd()*120,w=1+rnd()*3,a=.15+rnd()*.5;
    for(const dx of [0,-128])for(const dy of [0,-256]){const gr=g.createLinearGradient(0,y+dy,0,y+dy+len);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.5,`rgba(255,255,255,${a})`);gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x+dx,y+dy,w,len);}}});}
// waterfalls: streaks that run down, fade at the sides and towards the bottom (uv.x across, uv.y = metres from the top, aF = 0 top .. 1 bottom)
function fallMat(){const m=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{map:{value:null}}]),
  vertexShader:`attribute float aF;varying vec2 vUv;varying float vF;
#include <fog_pars_vertex>
void main(){vUv=uv;vF=aF;vec4 mvPosition=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader:`uniform sampler2D map;uniform float uT;varying vec2 vUv;varying float vF;
#include <fog_pars_fragment>
void main(){float a=texture2D(map,vec2(vUv.x*.9,vUv.y*.025-uT*.55)).r,b=texture2D(map,vec2(vUv.x*.6+.37,vUv.y*.04-uT*.8)).r,s=max(a,b);
  float e=smoothstep(0.0,.22,vUv.x)*smoothstep(1.0,.78,vUv.x),f=smoothstep(0.0,.03,vF)*pow(1.0-vF,1.4);
  float al=(.3+.7*s)*e*f*.9;if(al<.01)discard;
  gl_FragColor=vec4(mix(vec3(.66,.83,.96),vec3(1.0),s),al);
#include <fog_fragment>
}`,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:true});
  m.uniforms.map.value=streakTex();m.uniforms.uT=U.t;return m;}
// clouds: camera-facing cards, all of one kind in ONE draw (instanced); cA = sunlit top colour, cB = shaded bottom
function cloudMat(top,bot,op){const m=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{map:{value:null},cA:{value:new THREE.Color(top)},cB:{value:new THREE.Color(bot)},op:{value:op}}]),
  vertexShader:`varying vec2 vUv;
#include <fog_pars_vertex>
void main(){vUv=uv;vec4 c=instanceMatrix*vec4(0.0,0.0,0.0,1.0);vec2 s=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
  vec4 mvPosition=modelViewMatrix*c;mvPosition.xy+=position.xy*s;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader:`uniform sampler2D map;uniform vec3 cA;uniform vec3 cB;uniform float op;varying vec2 vUv;
#include <fog_pars_fragment>
void main(){vec4 t=texture2D(map,vUv);float a=t.a*op;if(a<.02)discard;gl_FragColor=vec4(mix(cB,cA,smoothstep(.1,.9,vUv.y))*(.8+.2*t.r),a);
#include <fog_fragment>
}`,transparent:true,depthWrite:false,fog:true});
  m.uniforms.map.value=atex('cloud.png');return m;}
function cloudSet(list,mat){if(!list.length)return;const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),mat,list.length),o=new THREE.Object3D();
  list.forEach(([x,y,z,sx,sy],k)=>{o.position.set(x,y,z);o.scale.set(sx,sy,1);o.updateMatrix();im.setMatrixAt(k,o.matrix);});
  im.frustumCulled=false;im.renderOrder=1;world.add(im);}

/* ================= floating islands (instanced), trees, waterfalls ================= */
function isl(x,top,z,R,h,shadow=false){(shadow?C.islS:C.isl).push([x,top,z,R,h,rnd()*TAU_]);}
function islandMeshes(){const rockG=islG(10,10),topG=lumpy(new THREE.CylinderGeometry(10.25,9.8,1.6,26,1),.04,.6),o=new THREE.Object3D();
  for(const [list,sh] of [[C.islS,true],[C.isl,false]]){if(!list.length)continue;
    const rk=new THREE.InstancedMesh(rockG,MT.rock,list.length),tp=new THREE.InstancedMesh(topG,MT.grass,list.length);
    list.forEach(([x,top,z,R,h,ry],k)=>{o.position.set(x,top-.5,z);o.rotation.set(0,ry,0);o.scale.set(R/10,h/10,R/10);o.updateMatrix();rk.setMatrixAt(k,o.matrix);
      o.position.set(x,top-.8,z);o.scale.set(R/10,1,R/10);o.updateMatrix();tp.setMatrixAt(k,o.matrix);});
    for(const im of [rk,tp]){im.castShadow=sh;im.receiveShadow=true;im.frustumCulled=false;world.add(im);}}}
function trees(x,top,z,R,n){for(let q=0;q<n;q++){const a=rnd()*TAU_,d=R*(.15+.65*Math.sqrt(rnd())),tx=x+Math.cos(a)*d,tz=z+Math.sin(a)*d;
  if(!clear(tx,tz,3,top,top+11))continue;C.trees[q%3].push([tx,tz,.8+rnd()*.6,rnd()*TAU_,top]);}}
// a waterfall leaving an edge at (x,y,z) towards (ox,oz), w wide, L long; into one of the strip lists
function fall(F,x,y,z,ox,oz,w,L,arc=4){const ux=-oz,uz=ox,rows=[0,2,6,12,22,40,70,110,160].filter(v=>v<L).concat([L]),base=F.pos.length/3;
  for(const v of rows){const o=arc*Math.min(1,Math.sqrt(v/14)),ww=w*(1+.6*v/L),cx=x+ox*o,cz=z+oz*o;
    for(const s of [0,1]){F.pos.push(cx+ux*(s-.5)*ww,y-v,cz+uz*(s-.5)*ww);F.uv.push(s,v);F.f.push(v/L);}}
  for(let r=0;r<rows.length-1;r++){const a=base+r*2;F.idx.push(a,a+1,a+3,a,a+3,a+2);}}
function fallGeo(F){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(F.pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(F.uv,2));
  g.setAttribute('aF',new THREE.Float32BufferAttribute(F.f,1));g.setIndex(F.idx);g.computeBoundingSphere();return g;}
const strips=()=>({pos:[],uv:[],f:[],idx:[]});
// a waterfall off the edge of an island, facing direction a
function islFall(x,top,z,R,a,L,w){fall(C.falls,x+Math.cos(a)*R*1.14,top-.3,z+Math.sin(a)*R*1.14,Math.cos(a),Math.sin(a),w,L);}

/* ================= castles, towers, windmills ================= */
function tower(x,y,z,r,h,roof,flag){add(new THREE.CylinderGeometry(r,r*1.08,h,16),MT.wall,x,y+h/2,z,{shadow:true});
  add(new THREE.CylinderGeometry(r*1.2,r*1.2,1.4,16),MT.wall,x,y+h+.7,z);
  for(let k=0;k<8;k++){const a=k/8*TAU_;add(new THREE.BoxGeometry(r*.38,1.3,.9),MT.wall,x+Math.cos(a)*r*1.1,y+h+2,z+Math.sin(a)*r*1.1,{ry:-a});}
  add(new THREE.ConeGeometry(r*1.32,r*2.5,16),roof,x,y+h+1.4+r*1.25,z,{shadow:true});
  if(flag){const top=y+h+1.4+r*2.5;add(new THREE.CylinderGeometry(.12,.12,4,6),MT.dark,x,top+1.6,z);add(new THREE.PlaneGeometry(3.2,1.8),flag,x+1.6,top+2.6,z);}}
function castle(cx,cy,cz){const T_=(x,z,r,h,roof,fl)=>tower(cx+x,cy,cz+z,r,h,roof,fl);
  for(const [x,z] of [[-22,-22],[22,-22],[-22,22],[22,22]])T_(x,z,5,22,MT.roofB,MT.flagB);
  T_(0,0,9,40,MT.roofR,MT.flagR);T_(-9,11,5,30,MT.roofB,MT.flagR);T_(11,-9,4.5,34,MT.roofR,MT.flagB);
  for(const [x,z,ry] of [[0,-22,0],[0,22,0],[-22,0,PI_/2],[22,0,PI_/2]]){add(new THREE.BoxGeometry(40,13,3),MT.wall,cx+x,cy+6.5,cz+z,{ry,shadow:true});
    for(let k=-4;k<=4;k++){const ox=Math.cos(ry)*k*4.4,oz=-Math.sin(ry)*k*4.4;add(new THREE.BoxGeometry(2,1.6,3.2),MT.wall,cx+x+ox,cy+13.8,cz+z+oz,{ry});}}
  add(new THREE.BoxGeometry(7,9,3.6),MT.dark,cx,cy+4.5,cz-22.3);}   // the gate
// a windmill standing on an island, its sails turning (decoration)
function windmill(x,y,z,ry,s=1){add(new THREE.CylinderGeometry(2.6*s,3.8*s,18*s,12),MT.wall,x,y+9*s,z,{shadow:true});
  add(new THREE.ConeGeometry(3.6*s,5*s,12),MT.roofR,x,y+20.5*s,z,{shadow:true});
  const g=new THREE.Group(),rot=new THREE.Group();g.position.set(x,y+16.5*s,z);g.rotation.y=ry;rot.position.z=3.4*s;g.add(rot);
  for(let k=0;k<4;k++){const arm=new THREE.Group();arm.rotation.z=k*PI_/2;rot.add(arm);
    const spar=new THREE.Mesh(new THREE.BoxGeometry(.4*s,13*s,.4*s),MT.wood);spar.position.y=6.5*s;arm.add(spar);
    const sl=new THREE.Mesh(new THREE.PlaneGeometry(2.6*s,10*s),MT.sail);sl.position.set(1.5*s,7.5*s,.1);arm.add(sl);}
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.9*s,.9*s,1.4*s,10).rotateX(PI_/2),MT.dark);rot.add(hub);
  world.add(g);keep(g);C.spin.push({g:rot,w:.7+rnd()*.3});}

/* ================= the islands with roads, the Crown castle in the middle, far islands ================= */
function roadIslands(){const isZ=i=>ZI[i]>=0,gapNear=(i,w)=>{for(let d=-w;d<=w;d++){const k=(i+d+N)%N;if(GAP[k]&&!isZ(k))return true;}return false;};
  for(let i=0;i<N;i+=10){if(isZ(i)||gapNear(i,1))continue;const p=P[i];let R=HW+9+rnd()*8;
    for(let d=-12;d<=12;d++){const k=(i+d+N)%N;if(GAP[k]&&!isZ(k))R=Math.min(R,(Math.abs(d)*SPACING-2)/1.15);}   // leave the jump gap open
    const span=Math.ceil(R*1.2/SPACING)+3;let low=1e9;for(let d=-span;d<=span;d++){const k=(i+d+N)%N;if(!isZ(k))low=Math.min(low,P[k].y);}
    const top=low-.8;
    for(let d=-span-14;d<=span+14;d++){const k=(i+d+N)%N;if(!isZ(k))continue;const q=P[k];if(q.y>top+5)continue;R=Math.min(R,(Math.hypot(q.x-p.x,q.z-p.z)-3)/1.15);}   // stay out of the flights that start and end here
    if(R<HW+2)continue;
    isl(p.x,top,p.z,R,R*(1.6+rnd()*.9),true);trees(p.x,top,p.z,R,3);
    if(rnd()<.3){const sd2=rnd()<.5?1:-1;islFall(p.x,top,p.z,R,Math.atan2(NR[i].z*sd2,NR[i].x*sd2),120+rnd()*60,4+rnd()*3);}}
  // a few side islands joined to the road islands: towers, windmills
  const iS=idxOf(PT.start),iB=idxOf(PT.f1b);
  const side=(i,lat,R,fn)=>{const p=P[i],n=NR[i],x=p.x+n.x*lat,z=p.z+n.z*lat,top=p.y-.8;if(!clear(x,z,R*1.1-HW,top-R*2,top+20))return;isl(x,top,z,R,R*2.2,true);if(fn)fn(x,top,z);trees(x,top,z,R,4);};
  side((iS+14)%N,-(HW+24),13,(x,y,z)=>windmill(x,y,z,HEAD[(iS+14)%N]+PI_/2,1));
  side((iS+34)%N,HW+24,12,(x,y,z)=>tower(x,y,z,4,18,MT.roofB,MT.flagR));
  side((iB+62)%N,HW+24,13,(x,y,z)=>windmill(x,y,z,HEAD[(iB+62)%N]-PI_/2,1));
  side((iB+70)%N,-(HW+22),12,(x,y,z)=>tower(x,y,z,4.5,22,MT.roofR,MT.flagB));
  // the castle island's gatehouse over the road
  {const i=(iB+18)%N,p=P[i],n=NR[i],h=HEAD[i],y=p.y;for(const s of [1,-1])tower(p.x+n.x*s*(HW+5.5),y-.8,p.z+n.z*s*(HW+5.5),3.6,14,MT.roofR,s>0?MT.flagR:MT.flagB);
    add(new THREE.BoxGeometry(2*(HW+5.5),3,4),MT.wall,p.x,y+12.5,p.z,{ry:h,shadow:true});
    for(let k=-3;k<=3;k++)add(new THREE.BoxGeometry(1.6,1.4,4.2),MT.wall,p.x+n.x*k*2.6,y+14.7,p.z+n.z*k*2.6,{ry:h});}}
function crown(){const cx=0,cz=-5,top=34,R=62;isl(cx,top,cz,R,130,true);castle(cx,top,cz);
  for(const a of [.4,1.9,3.3,4.6,5.7])islFall(cx,top,cz,R,a,190,7+rnd()*4);
  for(let q=0;q<26;q++){const a=rnd()*TAU_,d=34+rnd()*24;C.trees[q%3].push([cx+Math.cos(a)*d,cz+Math.sin(a)*d,.9+rnd()*.6,rnd()*TAU_,top]);}
  for(const [x,z,r,t] of [[-82,40,20,22],[84,-42,18,46],[70,64,14,54],[-62,-74,12,28],[-20,82,11,62]]){if(!clear(x,z,r*1.15,t-r*2.2,t+12))continue;isl(x,t,z,r,r*2.2);trees(x,t,z,r,5);if(rnd()<.6)islFall(x,t,z,r,rnd()*TAU_,120,4);}
  windmill(84,46,-42,.6,1.1);}
function farIslands(){for(let k=0;k<26;k++){const a=k/26*TAU_+r2(.08),x=Math.cos(a)*(900+r2(110)),z=Math.sin(a)*(640+r2(90)),R=25+rnd()*38,top=-15+rnd()*120;
    isl(x,top,z,R,R*(1.8+rnd()*.6));trees(x,top,z,R,6);if(rnd()<.55)islFall(x,top,z,R,a+PI_+r2(.6),170,8+rnd()*6);if(rnd()<.35)tower(x+r2(R*.3),top,z+r2(R*.3),5,20+rnd()*18,rnd()<.5?MT.roofB:MT.roofR,MT.flagR);}}
function midIslands(){let n=0;for(let q=0;q<600&&n<34;q++){const x=r2(760),z=r2(470),R=9+rnd()*20,top=-20+rnd()*130,h=R*(1.8+rnd()*.5);
    if(Math.hypot(x,z+5)<100||!clear(x,z,R*1.15,top-h,top+12))continue;isl(x,top,z,R,h);trees(x,top,z,R,3);if(rnd()<.35)islFall(x,top,z,R,rnd()*TAU_,140,4+rnd()*3);n++;}}

/* ================= FLIGHT 1: Falls Canyon, the spires, the windmills, the birds ================= */
function flight1(Z){
  // the canyon: tall floating rocks on both sides, more far below, two rock arches over the path
  for(let u=.07;u<.38;u+=.014)for(const s of [1,-1]){const R=9+rnd()*12,b=at(Z,u,s*(ZR+5+R*1.15+rnd()*6),0),top=b.y+4+rnd()*32,h=60+rnd()*50;
    if(!clear(b.x,b.z,R*1.15,top-h,top+12))continue;isl(b.x,top,b.z,R,h);
    if(rnd()<.35)trees(b.x,top,b.z,R,2);if(rnd()<.4)fall(C.falls,b.x-b.nx*s*R*1.14,top-.3,b.z-b.nz*s*R*1.14,-b.nx*s,-b.nz*s,4+rnd()*3,150,2.5);}
  for(let u=.09;u<.38;u+=.03){const b=at(Z,u,r2(22),-(ZR*.72+16+rnd()*20)),R=8+rnd()*10;isl(b.x,b.y,b.z,R,30+rnd()*30);}
  const archG=lumpy(new THREE.TorusGeometry(ZR+9,5,8,28,PI_+.7).rotateZ(-.35),.15,.3);
  for(const u of [.27,.345]){const b=at(Z,u,0,0),m=add(archG,MT.rock,b.x,b.y,b.z,{shadow:true});m.rotation.y=b.h;}
  // waterfall curtains: water pouring from a floating rock straight across the path (flying through slows you)
  {const rockG=islG(6,9).translate(0,24,0),topG=new THREE.CylinderGeometry(6.2,6,1,16).translate(0,23.7,0);upright(rockG);upright(topG);
    const F=strips();fall(F,0,16,0,0,1,7,95,0);fall(F,0,16,0,1,0,5,95,0);const wG=upright(fallGeo(F));
    F1U.falls.forEach(([u,x],k)=>{const b=at(Z,u,x,0),g=new THREE.Group();g.add(new THREE.Mesh(rockG,MT.rock),new THREE.Mesh(topG,MT.grass),new THREE.Mesh(wG,C.fallM));
      const o={x:b.x,y:b.y,z:b.z,rx:-PI_/2,ry:b.h};g.position.set(o.x,o.y,o.z);world.add(g);C.mv['fall'+k]={mesh:g,fn:()=>o};});}
  // rock spires: a slalom
  {const body=mergeGeos([lumpy(new THREE.CylinderGeometry(2.8,3.5,46,10,12),.13,.5),lumpy(new THREE.ConeGeometry(3.5,16,10,4).rotateX(PI_).translate(0,-31,0),.1,.6)]),cap=new THREE.CylinderGeometry(3.1,2.9,1.2,10).translate(0,23.4,0);
    upright(body);upright(cap);
    F1U.spires.forEach((u,k)=>{const b=at(Z,u,k%2?-7:7,0),g=new THREE.Group();g.add(new THREE.Mesh(body,MT.rock),new THREE.Mesh(cap,MT.grass));g.children[0].castShadow=true;
      const o={x:b.x,y:b.y,z:b.z,rx:-PI_/2,ry:b.h+k};g.position.set(o.x,o.y,o.z);world.add(g);C.mv['spire'+k]={mesh:g,fn:()=>o};});}
  // two giant windmills: three sails each sweep the whole path; a stone tower stands below each hub
  {const L=16,bladeG=[new THREE.BoxGeometry(.7,.7,L),new THREE.BoxGeometry(.12,3.8,L*.85).translate(0,2.2,.4)],
      nac=[new THREE.CylinderGeometry(2.4,2.8,9,14).rotateX(PI_/2).translate(0,0,3.6),new THREE.ConeGeometry(2.4,3,14).rotateX(-PI_/2).translate(0,0,-2.4),new THREE.BoxGeometry(5.4,1,9.6).translate(0,2.7,3.6)],
      towG=upright(new THREE.CylinderGeometry(3.2,4.6,60,14));
    F1U.mills.forEach((m,w)=>{const hb=at(Z,m.u,m.x,m.y),R={hx:hb.x,hy:hb.y,hz:hb.z,nx:hb.nx,nz:hb.nz,tx:hb.tx,tz:hb.tz,w:m.w,nb:3,hubR:3,L,ph:m.ph};
      for(let k=0;k<3;k++){const g=new THREE.Group();g.add(new THREE.Mesh(bladeG[0],MT.wood),new THREE.Mesh(bladeG[1],MT.sail));world.add(g);C.mv['w'+w+'b'+k]={mesh:g,fn:bladeFn(R,k)};}
      {const g=new THREE.Group();g.add(new THREE.Mesh(nac[0],MT.wood),new THREE.Mesh(nac[1],MT.gold),new THREE.Mesh(nac[2],MT.roofR));const o={x:hb.x,y:hb.y,z:hb.z,rx:0,ry:hb.h};g.position.set(o.x,o.y,o.z);world.add(g);C.mv['w'+w+'hub']={mesh:g,fn:()=>o};}
      {const o={x:hb.x+hb.tx*6,y:hb.y-33,z:hb.z+hb.tz*6,rx:-PI_/2,ry:hb.h},g=new THREE.Mesh(towG,MT.wall);g.castShadow=true;g.position.set(o.x,o.y,o.z);world.add(g);C.mv['w'+w+'tower']={mesh:g,fn:()=>o};
        isl(o.x,hb.y-63,o.z,15,34);trees(o.x,hb.y-63,o.z,15,3);islFall(o.x,hb.y-63,o.z,15,Math.atan2(-hb.tz,-hb.tx),120,5);}});}
  // a flock of giant birds circling over the path (flying into one slows you)
  for(let k=0;k<5;k++){const c=at(Z,F1U.birds+k*.022,r2(4),0),Rr=15+rnd()*7,w=(k%2?-1:1)*(.55+rnd()*.2),ph=rnd()*TAU_,yb=r2(5),g=bird(k);world.add(g);
    const o={x:0,y:0,z:0};C.mv['bird'+k]={mesh:g,fn:t=>{const th=w*t+ph,cs=Math.cos(th),sn=Math.sin(th);o.x=c.x+c.nx*Rr*cs+c.tx*Rr*sn;o.z=c.z+c.nz*Rr*cs+c.tz*Rr*sn;o.y=c.y+yb+2.2*Math.sin(th*2+ph);return o;}};}
  // clouds drifting by at flying height near the windmills
}
// a blade of a rotor: its middle, and a turn that lays its length (local z) along the blade, its face towards the oncoming karts
function bladeFn(R,k){const o={x:0,y:0,z:0,quat:new THREE.Quaternion()},m=new THREE.Matrix4(),X=new THREE.Vector3(R.tx,0,R.tz),Y=new THREE.Vector3(),Zv=new THREE.Vector3(),d=R.hubR+R.L/2;
  return t=>{const th=R.w*t+R.ph+k*TAU_/R.nb,c=Math.cos(th),s=Math.sin(th);Zv.set(c*R.nx,s,c*R.nz);Y.crossVectors(Zv,X);m.makeBasis(X,Y,Zv);o.quat.setFromRotationMatrix(m);
    o.x=R.hx+Zv.x*d;o.y=R.hy+Zv.y*d;o.z=R.hz+Zv.z*d;return o;};}
// a giant white bird (nose = +z), its wings flap in frame()
function bird(k){const g=new THREE.Group(),sp=new THREE.SphereGeometry(1,12,8);
  const body=new THREE.Mesh(sp,MT.white);body.scale.set(1.3,1.1,3.2);g.add(body);
  const head=new THREE.Mesh(sp,MT.white);head.scale.setScalar(.95);head.position.set(0,.7,3.3);g.add(head);
  const bk=new THREE.Mesh(new THREE.ConeGeometry(.35,1.5,6).rotateX(PI_/2),MT.beak);bk.position.set(0,.55,4.6);g.add(bk);
  const tail=new THREE.Mesh(new THREE.BoxGeometry(2.4,.2,2),MT.white);tail.position.set(0,.2,-3.6);g.add(tail);
  const wing=s=>{const p=new THREE.Group();p.position.set(s*1,.45,.2);const w1=new THREE.Mesh(new THREE.BoxGeometry(3.4,.25,2.8),MT.white);w1.position.x=s*1.7;p.add(w1);
    const w2=new THREE.Mesh(new THREE.BoxGeometry(2.8,.2,2.1),MT.grey);w2.position.set(s*4.7,0,-.3);p.add(w2);g.add(p);return p;};
  C.flap.push({l:wing(1),r:wing(-1),ph:k*1.7,sp:3.6+k*.3});keep(g);return g;}

/* ================= FLIGHT 2: the Thunderhead, the airships, the cloud-mountain tunnel ================= */
function flight2(Z){
  // airships circling across the path
  F2U.blimps.forEach((B,k)=>{const c=at(Z,B.u,0,0),g=blimp();world.add(g);const o={x:0,y:0,z:0};
    C.mv['blimp'+k]={mesh:g,fn:t=>{const th=B.w*t+B.ph,cs=Math.cos(th),sn=Math.sin(th);o.x=c.x+c.nx*B.R*cs+c.tx*B.R*sn;o.z=c.z+c.nz*B.R*cs+c.tz*B.R*sn;o.y=c.y+B.y+.8*Math.sin(t*.7+k);return o;}};});
  tunnel(Z,F2U.tunnel[0],F2U.tunnel[1]);
  // the crystal turnstile inside the tunnel: a glowing bar spinning round a floating crystal
  {const hb=at(Z,F2U.ts.u,0,0),L=13.4,R={hx:hb.x,hy:hb.y,hz:hb.z,nx:hb.nx,nz:hb.nz,tx:hb.tx,tz:hb.tz,w:F2U.ts.w,nb:2,hubR:2.6,L,ph:0};
    const barG=new THREE.BoxGeometry(1.4,2.6,L),stG=new THREE.BoxGeometry(1.5,.5,L*.9);
    for(let k=0;k<2;k++){const g=new THREE.Group();g.add(new THREE.Mesh(barG,MT.metal),new THREE.Mesh(stG,MT.glow));world.add(g);C.mv['ts'+k]={mesh:g,fn:bladeFn(R,k)};}
    const hub=new THREE.Mesh(new THREE.OctahedronGeometry(2.8,0),MT.glowP);const o={x:hb.x,y:hb.y,z:hb.z,rx:0,ry:hb.h};hub.position.set(o.x,o.y,o.z);world.add(hub);keep(hub);C.mv.tshub={mesh:hub,fn:()=>o};}}
function blimp(){const g=new THREE.Group();
  const env=new THREE.Mesh(new THREE.SphereGeometry(1,28,16).rotateX(PI_/2),MT.env);env.scale.set(4.2,4.2,10.5);env.castShadow=true;g.add(env);
  for(let k=0;k<4;k++){const f=new THREE.Mesh(new THREE.BoxGeometry(.3,4,4.2),MT.flagR);const a=k*PI_/2;f.position.set(Math.sin(a)*3,Math.cos(a)*3,-8.6);f.rotation.z=-a;g.add(f);}
  const gon=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.8,6),MT.wood);gon.position.set(0,-4.9,.5);g.add(gon);
  for(const s of [1,-1]){const r=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,1.6,4),MT.dark);r.position.set(s*.9,-4,.5);g.add(r);}
  const pr=new THREE.Group();pr.position.set(0,-4.9,-3.1);for(let k=0;k<3;k++){const b=new THREE.Mesh(new THREE.BoxGeometry(.3,2.4,.12),MT.dark);b.position.y=1.2;const a=new THREE.Group();a.rotation.z=k*TAU_/3;a.add(b);pr.add(a);}g.add(pr);C.props.push(pr);
  keep(g);return g;}
// a mountain with a curved tunnel through it: inner wall just outside the flight tube, a lumpy outer side rising to a snowy peak
function tunnel(Z,u0,u1){const j0=Math.round(u0*Z.len),j1=Math.round(u1*Z.len),K=36,RX=ZR+5,RY=ZR*.72+5,inn=[],out=[],cen=[];
  for(let j=j0;j<=j1;j++){const b=zoneBase(Z,j),s=(j-j0)/(j1-j0),ri=[],ro=[];cen.push([b.x,b.y,b.z]);
    const thick=8+46*Math.pow(Math.sin(PI_*s),.7);
    for(let k=0;k<K;k++){const th=k/K*TAU_,c=Math.cos(th),sn=Math.sin(th),wob=1.2*Math.sin(3*th+j*.4);
      const ix=(RX+wob)*c,iy=(RY+wob)*sn;ri.push([b.x+b.nx*ix,b.y+iy,b.z+b.nz*ix]);
      const up=sn>0?1+1.3*Math.pow(sn,1.5):1-.2*(-sn),nz=1+.18*Math.sin(5*th+j*.23)+.1*Math.sin(11*th-j*.5),T=thick*up*nz,ox=(RX+T)*c,oy=(RY+T)*sn;
      ro.push([b.x+b.nx*ox,b.y+oy,b.z+b.nz*ox]);}
    inn.push(ri);out.push(ro);}
  const pos=[],idx=[],M2=inn.length;let v=0;
  const grid=G=>{const b=v;for(const r of G)for(const p of r){pos.push(p[0],p[1],p[2]);v++;}
    for(let i=0;i<M2-1;i++)for(let k=0;k<K;k++){const a=b+i*K+k,a2=b+i*K+(k+1)%K,c=a+K,c2=a2+K;idx.push(a,c,c2,a,c2,a2);}};
  grid(inn);grid(out);
  for(const i of [0,M2-1]){const b=v;for(const p of inn[i])pos.push(p[0],p[1],p[2]);for(const p of out[i])pos.push(p[0],p[1],p[2]);v+=2*K;   // the rims round the two mouths
    for(let k=0;k<K;k++){const a=b+k,a2=b+(k+1)%K,c=a+K,c2=a2+K;idx.push(a,c,c2,a,c2,a2);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const midY=cen[Math.floor(cen.length/2)][1],m=new THREE.Mesh(g,triMat('cliff',{scale:.05,color:0xd2cbc0,side:THREE.DoubleSide,snow:midY+34}));
  m.castShadow=true;m.receiveShadow=true;m.userData.camBlock=true;world.add(m);   // camBlock: the flight camera stays inside the tunnel
  // glowing crystals on the tunnel walls
  const cr=[],o=new THREE.Object3D();for(let q=0;q<110;q++){const i=1+Math.floor(rnd()*(M2-2)),k=Math.floor(rnd()*K),p=inn[i][k],c=cen[i];o.position.set(p[0]+(p[0]-c[0])*.02,p[1]+(p[1]-c[1])*.02,p[2]+(p[2]-c[2])*.02);
    o.rotation.set(r2(1),rnd()*TAU_,r2(1));o.scale.set(.6+rnd()*.7,1.4+rnd()*2.2,.6+rnd()*.7);o.updateMatrix();cr.push(o.matrix.clone());}
  for(const [mat,n0,n1] of [[MT.glow,0,70],[MT.glowP,70,110]]){const im=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0),mat,n1-n0);for(let q=n0;q<n1;q++)im.setMatrixAt(q-n0,cr[q]);im.frustumCulled=false;world.add(im);}
  // white clouds hugging the mountain (not in front of the mouths)
  for(let q=0;q<70;q++){const i=Math.floor((.2+rnd()*.65)*(M2-1)),k=Math.floor(rnd()*K*.5),p=out[i][k],c=cen[i],dx=p[0]-c[0],dy=p[1]-c[1],dz=p[2]-c[2],l=Math.hypot(dx,dy,dz)||1,s=40+rnd()*35;
    C.cl.mid.push([p[0]+dx/l*10,p[1]+dy/l*10,p[2]+dz/l*10,s,s*.55]);}}

/* ================= clouds: the sea below, puffs at flying height, the storm ================= */
function clouds(F2){const sea=[],mid=C.cl.mid,dark=[];
  for(let q=0;q<650;q++){const s=90+rnd()*130;sea.push([r2(1400),-60-rnd()*28,r2(1000),s,s*(.38+rnd()*.15)]);}
  for(let q=0,n=0;q<1200&&n<170;q++){const x=r2(1050),z=r2(720),y=-35+rnd()*160,s=28+rnd()*52;if(!clear(x,z,s*.55,y-s*.28,y+s*.28))continue;mid.push([x,y,z,s,s*.55]);n++;}
  if(F2)for(let q=0;q<170;q++){const u=F2U.storm[0]+rnd()*(F2U.storm[1]-F2U.storm[0]),kind=rnd(),side=rnd()<.5?-1:1,s=40+rnd()*36;let lat,y;
    if(kind<.45){lat=r2(80);y=34+rnd()*32;}else if(kind<.82){lat=side*(ZR+s*.5+6+rnd()*60);y=r2(26);}else{lat=r2(90);y=-30-rnd()*34;}
    const b=at(F2,u,lat,y);dark.push([b.x,b.y,b.z,s,s*.55]);}
  const sm=new THREE.Mesh(new THREE.PlaneGeometry(5000,5000).rotateX(-PI_/2),new THREE.MeshBasicMaterial({color:0xe2ebf5}));sm.position.y=-92;world.add(sm);
  cloudSet(sea,cloudMat(0xffffff,0xb4c4d8,.95));cloudSet(mid,cloudMat(0xffffff,0xc2cfdf,.9));cloudSet(dark,cloudMat(0x6a7280,0x2c323c,.96));}

/* ================= build and frame ================= */
function build(def){sd=5113;U.t.value=0;
  const F1=ZONES.find(z=>z.dz===0),F2=ZONES.find(z=>z.dz===1);
  C={mv:{},spin:[],flap:[],props:[],isl:[],islS:[],trees:[[],[],[]],falls:strips(),cl:{mid:[]},ds:0,dk:0,fogDirty:false,darkC:new THREE.Color(DARKFOG)};
  mats();C.fallM=fallMat();
  roadIslands();crown();
  if(F1)flight1(F1);if(F2)flight2(F2);
  farIslands();midIslands();clouds(F2);
  islandMeshes();
  if(C.falls.pos.length){const fm=new THREE.Mesh(fallGeo(C.falls),C.fallM);fm.renderOrder=2;world.add(fm);}
  const M2=realMats();plantTrees([treeShape(),treeShape(),treeShape()],C.trees,{bark:M2.bark,leaf:M2.leaves});
  for(const k in C.mv){const m=C.mv[k],q=m.fn(0);m.mesh.position.set(q.x,q.y,q.z);}}
function frame(dt){if(!C)return;U.t.value+=dt;const t=U.t.value;
  for(const s of C.spin)s.g.rotation.z+=s.w*dt;
  for(const f of C.flap){const a=Math.sin(t*f.sp+f.ph)*.55;f.l.rotation.z=a;f.r.rotation.z=-a;}
  for(const p of C.props)p.rotation.z+=dt*9;
  // the storm darkens the sky and closes in the fog; the tunnel is dim inside
  let ks=0,kt=0;const z=typeof player!=='undefined'&&player&&player.zone;
  if(z&&z.Z&&z.Z.dz===1&&z.Z.len){const u=z.j/z.Z.len;ks=sstep(F2U.storm[0],.1,u)*(1-sstep(.38,F2U.storm[1]+.03,u));kt=sstep(F2U.tunnel[0],F2U.tunnel[0]+.025,u)*(1-sstep(F2U.tunnel[1]-.02,F2U.tunnel[1]+.005,u));}
  C.ds+=(ks-C.ds)*Math.min(1,1.5*dt);C.dk+=(kt-C.dk)*Math.min(1,3*dt);if(C.ds<.002)C.ds=0;if(C.dk<.002)C.dk=0;
  if(C.ds>0||C.fogDirty){scene.fog.color.setHex(FOG).lerp(C.darkC,.8*C.ds);scene.fog.far=FOGFAR-1000*C.ds;scene.fog.near=150-100*C.ds;C.fogDirty=C.ds>0;}
  if(C.ds>0||C.dk>0)renderer.toneMappingExposure*=1-.32*C.ds-.28*C.dk;}

KART_MAPS.push({id:ID,name:'Cloud Kingdom',tag:'Long flights',seed:5113,
  desc:'Floating islands above a sea of clouds, and two LONG flights a lap: a waterfall canyon, rock spires, giant windmills and birds, then a thunderstorm, circling airships and a tunnel through a cloud mountain.',
  ctrl:CTRL,
  height:[[PT.f2b,40],[PT.start,40],[[115,-165],40],[PT.f1a,40],[PT.f1b,56],[[-40,165],56],[PT.f2a,56]],
  jumps:[{at:PT.jumpB,rise:3,ramp:22,len:16}],
  zones:[
    {kind:'air',a:PT.f1a,b:PT.f1b,r:ZR,
      alt:[[0,0],[.05,6,'out'],[.15,-38],[.23,-30],[.31,-37],[.42,-8],[.52,-2],[.6,22],[.7,24],[.8,-12],[.88,-8],[.95,4],[1,0]],
      rings:[[.04,0,3],[.13,0,-4],[.21,4,-3],[.27,-5,-2],[.345,2,-5],[.46,0,6],[.565,0,5],[.66,0,0],[.76,0,-4],[.85,-6,2],[.93,0,2]],
      hazards:F1_HZ},
    {kind:'air',a:PT.f2a,b:PT.f2b,r:ZR,wind:{strength:.55,gusts:true},
      alt:[[0,0],[.1,20,'out'],[.2,28],[.3,16],[.38,8],[.46,2],[.53,8],[.6,-6],[.69,-10],[.78,-4],[.86,-24],[.95,5],[1,0]],
      rings:[[.05,0,4],[.15,-5,5],[.23,5,1],[.31,-3,-2],[.41,0,0],[.5,0,-6],[.575,0,-3],[.64,4,-2],[.74,-4,1],[.86,0,-3],[.94,0,1]],
      hazards:F2_HZ}],
  void:true,noPosts:true,noStand:true,noFence:true,far:1700,deck:0xb9b2a6,
  sky:0x9fcbe8,fog:[150,FOGFAR],hemi:[0xffffff,0x8a9ab0],sun:0xfff4e0,ground:['#9fcbe8','#9fcbe8'],asphalt:'#4a4f58',roof:0xd85a4a,
  scenery:{kind:'none'},back:{kind:'none'},song:[140,7,1],
  real:{sky:'sky_sunny',sun:[.551,.749,.368],fog:FOG,fogFar:FOGFAR,exp:1.3,light:[.66,2.1],sunC:0xfff2de,hemiG:0x8a9ab0,bloom:.35,scenery:'none',
    road:{tex:'castle/road',color:0xc8c2b8,roughMap:true}},
  build,frame});
})();
