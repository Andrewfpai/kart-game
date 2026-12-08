/* ---------- Storm Gauntlet: a night race along a stormy coast ----------
   Lap: a wet cliff road beside a sea wall (waves crash over it), a ramp off the lighthouse headland into a HURRICANE FLIGHT
   over the bay (rings, lightning), a DIVE through a broken sunken freighter (cargo hold, crew cabins, lanterns, a whale),
   a BREACH back into the air onto the oil docks (cranes swing their loads), then two climbing hairpins up through the old
   town to the finish. The storm grows every lap (bigger waves and more spray on lap 3).
   Pictures: Poly Haven (CC0): kloppenheim_07_puresky (sky, graded to night), asphalt_02 (road), seaside_rock (cliffs),
   plastered_wall_02 (house walls), clay_roof_tiles (roofs). Shared game pictures: grass, j_planks, j_water_normal,
   docks (containers, concrete, rusty steel), reef (sand, kelp), stone wall. Drawn by a script: facades, glow, spray, foam. */
(()=>{
const V2 = ()=>!!window.KART_ZONES_V2;   // the ONE switch: the new zone engine (plunge, breach, movers) is there. Read when the map is built.
const ID='storm',A=n=>'storm/'+n,SEA=0,PI_=Math.PI;
let sd=911;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,r2=n=>(rnd()-.5)*2*n;

// ---- the lap: named places on it (points near the road) ----
const PT={start:[-70,66],townEnd:[35,79],descent:[128,66],coastA:[152,20],coastB:[148,-40],head:[118,-90],
  launch:[72,-122],islet:[-55,-166],water:[-95,-163],wend:[-178.5,-105.1],slip:[-176,-68],land:[-98.2,-37.0],
  docksEnd:[35,-36],hp1:[68,-16],hp1b:[64,14],leg2a:[30,22],leg2b:[-85,10],hp2:[-148,42],hp2b:[-130,66]};
const CTRL=[[-70,66],[0,72],[55,82],[105,80],[140,55],[154,15],[152,-25],[140,-62],[112,-96],[72,-122],[25,-148],[-25,-163],[-72,-166],[-110,-160],[-148,-146],[-174,-118],[-180,-86],[-170,-58],[-140,-38],[-80,-38],[-20,-40],[35,-36],[68,-16],[64,14],[30,22],[-30,14],[-85,10],[-128,18],[-148,42],[-130,66]];
// road heights (zones overwrite the parts in the air and under water)
function heights(){const v2=V2();return [[PT.start,12],[PT.townEnd,12],[PT.descent,6],[PT.coastA,3.5],[PT.coastB,3.5],[PT.head,9],[PT.launch,9],
  [PT.islet,1.6],[PT.water,v2?0:.6],[PT.wend,v2?0:.6],[PT.slip,1.6],[PT.land,1.6],[PT.docksEnd,1.6],[PT.hp1,3],[PT.hp1b,4.5],[PT.leg2a,5.2],[PT.leg2b,8],[PT.hp2,9.5],[PT.hp2b,11]];}
// ---- the zones. V2: PLUNGE (air straight into water) and BREACH (water straight into air). Before V2: a short road between them.
const WHALE_HZ={kind:'mover',get mesh(){return C&&C.whale},path:t=>whalePath(t),r:3,len:5,effect:'slow'};
function zones(){const v2=V2();return [
  {kind:'air',a:PT.launch,b:v2?PT.water:PT.islet,r:16,alt:[[0,0],[.2,8],[.52,11],[.76,10],[1,0,'in']],ramp:{len:30,rise:3},
    rings:[.18,[.34,-4,2],.5,[.66,4,1],[.82,0,-1]],wind:{strength:.7,gusts:true},
    hazards:[{kind:'lightning',near:'rings',warn:.8,r:6}],...(v2?{into:'water'}:{})},
  {kind:'water',a:PT.water,b:PT.wend,r:9,ry:3.8,surface:SEA,tint:0x0b2e3a,fogFar:62,depth:[[0,0],[.14,10],[.76,10],[.9,4],[1,0]],
    rings:[[.12,0,-1],[.31,0,0],[.56,0,0],[.88,0,1.5]],currents:[[.8,1,0,0]],kelp:[[.72,-6,3]],
    hazards:[WHALE_HZ],...(v2?{out:'air'}:{})},
  {kind:'air',a:v2?PT.wend:PT.slip,b:PT.land,r:12,alt:[[0,0],[.42,13,'out'],[1,0]],ramp:v2?false:{len:14,rise:1.5},rings:[[.42,0,0]],wind:{strength:.5,gusts:true}}];}
// road surfaces, weather, sound (used by the new engine; the current engine ignores them)
const SURF=[
  {a:PT.start,b:PT.head,type:'wet'},
  {a:PT.coastA,b:PT.head,type:'wind',dir:1},
  {a:PT.land,b:PT.docksEnd,type:'wet'},
  {a:PT.land,b:PT.docksEnd,type:'oil',patches:[[.696,3.8,2.2],[.703,4.4,2.0]]},   // docks, one danger at a time: landing 556, boxes+pad 568 (engine), pad 594 (engine), crane 1 610, oil 626-633 (left lane only), crane 2 644
  {a:PT.docksEnd,b:PT.start,type:'wet'}];
const WEATHER={rain:[.5,.8,1],wind:[.4,.7,1],lightning:{every:[5,12],strikes:true},night:true,windDir:Math.atan2(-1,.25),   // the wind blows in from the sea (east) towards the town
  fog:{color:0x1a2230,near:26,far:420,byLap:[{far:420,near:26},{far:360,near:24},{far:300,near:20}]}};
// moving dangers on the road: two swinging crane loads on the docks, a barrel tumbling across the cliff road
const CRANES=[{u:.678,period:5.6,amp:.55,len:24.3,top:26,ph:0},{u:.7156,period:6.4,amp:.6,len:24.3,top:26,ph:2.1}];
const ROAD_HZ=[
  ...CRANES.map((c,k)=>({kind:'mover',get mesh(){return C&&C.cranes&&C.cranes[k]&&C.cranes[k].load},path:t=>cranePath(k,t),r:2.6,effect:'bump'})),
  {kind:'mover',get mesh(){return C&&C.barrel},path:t=>barrelPath(t),r:1.2,effect:'bump'}];

const TXC={};const ctex=(k,...a)=>TXC[k]||(TXC[k]=canvasTex(...a));   // canvas pictures are made once and reused on every visit (no GPU leak)
let ZC=null;   // the zone list, made once per build (read many times by the engine)
let C=null;   // this map's live state (made in build, animated in frame)
const U={t:{value:0},storm:{value:.4},flash:{value:0}};   // shader clocks: time, storm strength 0..1, lightning flash
const clock=()=>(state==='race'||state==='done')?raceT:performance.now()/1000;

/* ================= helpers ================= */
const S=o=>new THREE.MeshStandardMaterial(o);
const idxOf=(x,z)=>{let b=0,bd=1e18;for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;};
const I=k=>idxOf(...PT[k]);
const at=(i,lat,dy=0)=>[P[i].x+NR[i].x*lat,P[i].y+dy,P[i].z+NR[i].z*lat];
// many copies in one draw: [x,y,z,ry,sx,sy,sz,rx,rz,color]
function inst(geo,mat,list,o={}){if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length),q=new THREE.Object3D(),c=new THREE.Color();
  list.forEach(([x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0,col],k)=>{q.position.set(x,y,z);q.rotation.set(rx,ry,rz,'YXZ');q.scale.set(sx,sy,sz);q.updateMatrix();im.setMatrixAt(k,q.matrix);
    if(col!=null)im.setColorAt(k,c.setHex(col).convertSRGBToLinear());});
  im.castShadow=o.shadow===true;im.receiveShadow=o.shadow!==false;if(o.ro!=null)im.renderOrder=o.ro;world.add(im);
  // a bounding sphere round ALL the copies, so the whole set is skipped when it is out of view (fewer draws)
  const g=geo.clone();if(!geo.boundingSphere)geo.computeBoundingSphere();const r0=geo.boundingSphere.radius+geo.boundingSphere.center.length();let mx=1e9,Mx=-1e9,my=1e9,My=-1e9,mz=1e9,Mz=-1e9,ms=0;
  for(const [x,y,z,,sx=1,sy=1,sz=1] of list){mx=Math.min(mx,x);Mx=Math.max(Mx,x);my=Math.min(my,y);My=Math.max(My,y);mz=Math.min(mz,z);Mz=Math.max(Mz,z);ms=Math.max(ms,sx,sy,sz);}
  const cen=new THREE.Vector3((mx+Mx)/2,(my+My)/2,(mz+Mz)/2);g.boundingSphere=new THREE.Sphere(cen,Math.hypot(Mx-mx,My-my,Mz-mz)/2+r0*ms+1);im.geometry=g;im.frustumCulled=!o.noCull;return im;}
// keep a moving mesh out of the 'merge everything that stands still' step (a mesh with a child is never merged)
function keep(o){o.traverse(c=>{if(c.isMesh&&!c.isInstancedMesh&&!c.children.length)c.add(new THREE.Object3D());});return o;}
function addMesh(geo,mat,o={}){const m=new THREE.Mesh(geo,mat);m.castShadow=o.shadow===true;m.receiveShadow=true;if(o.ro!=null)m.renderOrder=o.ro;world.add(m);return m;}
// a strip swept along the road: prof = [[lat,dy],...] (dy above the road), from sample i0 to i1 (step 1)
function sweepGeo(i0,i1,prof,o={}){const pos=[],uv=[],idx=[],m=prof.length;let s=0,rows=0;
  const len=(i1-i0+N)%N;
  for(let j=0;j<=len;j++){const i=(i0+j)%N;if(j)s+=SPACING;
    let acc=0;for(let k=0;k<m;k++){const [l,dy]=prof[k];const p=at(i,l,o.abs?0:dy);if(o.abs)p[1]=dy;pos.push(...p);if(k)acc+=Math.hypot(l-prof[k-1][0],dy-prof[k-1][1]);uv.push(s/(o.u||4),acc/(o.v||4));}
    if(j){const a=(j-1)*m,b=j*m;for(let k=0;k<m-1;k++){if(o.flip)idx.push(a+k,a+k+1,b+k,b+k,a+k+1,b+k+1);else idx.push(a+k,b+k,a+k+1,b+k,b+k+1,a+k+1);}}rows++;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
const zoneOf=k=>ZONES[k];
// how far (x,z) is from the middle of a zone's path, and the path's height there
function nearZone(Z,x,z,step=2){let bd=1e18,bj=0;for(let j=0;j<=Z.len;j+=step){const i=(Z.a+j)%N,p=P[i],d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;bj=j;}}
  if(step>1){const j0=Math.max(0,bj-step),j1=Math.min(Z.len,bj+step);for(let j=j0;j<=j1;j++){const i=(Z.a+j)%N,p=P[i],d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;bj=j;}}}
  return {d:Math.sqrt(bd),j:bj,y:P[(Z.a+bj)%N].y,u:bj/Z.len};}
const noise=(x,z)=>Math.sin(x*.023+1.1)*Math.sin(z*.019+.7)*.6+Math.sin(x*.051-.4)*Math.sin(z*.047+1.3)*.3+Math.sin((x-z)*.11)*.1;
// storm strength 0..1: the new engine's stormLevel() if it is there, else our own (lap 1 .4, lap 2 .7, lap 3 1)
let stormOwn=.4;
const shape=v=>Math.pow(Math.max(0,Math.min(1,(v-.42)/.58)),1.15);   // lap 1 (≈.5) → ~.1 calm, lap 2 (.8) → ~.6, lap 3 (1) → 1
function storm(dt){if(typeof window.stormLevel==='function'){const v=+window.stormLevel();if(isFinite(v))return v;}
  const lap=player&&(state==='race'||state==='done')?Math.max(0,Math.min(2,(player.lap||1)-1)):0,want=[.4,.7,1][lap];
  stormOwn+=Math.sign(want-stormOwn)*Math.min(Math.abs(want-stormOwn),dt/5*.6);return stormOwn;}

/* ================= the ground: grassy cliff tops, rock faces, a shingle shore, the sea floor ================= */
let SEAPOLY=null;
function seaPoly(){const iA=I('descent'),iB=I('head'),pts=[];
  const quay=[[-165,-50],[52,-50],[56,-75],[53,-98],[89,-153],[130,-150],[165,-125],[172,-92]];
  pts.push(...quay);
  // the coast road's sea edge, from the headland back north (the sea wall stands on it)
  const cnt=(iB-iA+N)%N;for(let j=0;j<cnt;j+=3){const i=(iB-j+N)%N;const p=at(i,-(HW+2.4));pts.push([p[0],p[2]]);}
  pts.push([160,78],[176,112],[330,125],[330,-330],[-330,-330],[-330,-250],[-216,-200],[-208,-110],[-196,-76],[-182,-57]);
  return pts;}
function inPoly(poly,x,z){let ins=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,zi]=poly[i],[xj,zj]=poly[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)ins=!ins;}return ins;}
function polyDist(poly,x,z){let b=1e18;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [ax,az]=poly[j],[bx,bz]=poly[i],dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz;
  let t=l?((x-ax)*dx+(z-az)*dz)/l:0;t=Math.max(0,Math.min(1,t));const d=(x-ax-dx*t)**2+(z-az-dz*t)**2;if(d<b)b=d;}return Math.sqrt(b);}
// signed: + in the sea, - on land (metres from the shore)
function seaD(x,z){const d=polyDist(SEAPOLY,x,z);let s=inPoly(SEAPOLY,x,z)?d:-d;
  if(!V2()){   // before V2: a small rocky islet and a stone slipway carry the short roads between the zones
    for(const [cx,cz,rx,rz] of ISLES){const e=Math.hypot((x-cx)/rx,(z-cz)/rz);if(e<1.6)s=Math.min(s,(e-1)*Math.min(rx,rz));}}
  return s;}
let ISLES=[];
function landH(x,z){const n=noise(x,z);
  const north=12+16*sstep(110,230,z)+10*sstep(200,280,Math.abs(x)),low=1.4,v=sstep(-48,58,z);
  let H=low+(north-low)*v+Math.abs(n)*2.5;
  H+=11*Math.exp(-((x-110)**2/1600+(z-5)**2/5200));                       // the ridge between the coast road and the hairpins (a rock face above the road)
  if(x>58&&z<-52){const hd=9+Math.abs(n)*2;H=H+(hd-H)*sstep(58,80,x)*sstep(-52,-70,z);}   // the lighthouse headland
  return H;}
function reshape(){const T0=TERR,n=T0.n,step=T0.step,x0=T0.x0,h=T0.h;
  const ZA=ZONES.filter(z=>z.air),ZW=ZONES.filter(z=>!z.air);
  const iC0=I('descent'),iC1=I('head');const coastI=i=>((i-iC0+N)%N)<=((iC1-iC0+N)%N);
  const box=Z=>{let x0b=1e9,x1b=-1e9,z0b=1e9,z1b=-1e9;for(let j=0;j<=Z.len;j++){const p=P[(Z.a+j)%N];x0b=Math.min(x0b,p.x);x1b=Math.max(x1b,p.x);z0b=Math.min(z0b,p.z);z1b=Math.max(z1b,p.z);}return [x0b-40,x1b+40,z0b-40,z1b+40];};
  const bA=ZA.map(box),bW=ZW.map(box);
  for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){const x=x0+ix*step,z=x0+iz*step,id=iz*n+ix;
    const sdv=seaD(x,z),Lh=landH(x,z),nn=noise(x*1.7,z*1.7);
    let H;
    if(sdv<0){H=-2.6+(Lh+2.6)*sstep(0,7,-sdv);}                                  // land: a steep rocky drop at the shore
    else{const bed=-10-5*sstep(10,90,sdv)+nn*1.6;H=-2.6+(bed+2.6)*sstep(0,14,sdv);}   // the sea floor
    // flat ground beside the road (but never out into the sea past the sea wall or the quay)
    const rd=nearestRoad(x,z,60),dR=rd?rd.d:99;
    if(rd){const q=rd.q,cl=coastI(q.i),wide=cl?5:12;let t=sstep(q.hw+1.5,q.hw+wide,dR);
      if(q.edge){const along=((x-q.x)*T[q.i].x+(z-q.z)*T[q.i].z)*q.edge;if(along>0)t=Math.max(t,sstep(0,3,along));}   // past the end of a road: no flat road ground
      if(sdv>0&&dR>q.hw+1.8)t=1;
      H=(q.y-.3)+(H-(q.y-.3))*t;}
    // never into a flight path or a dive path
    ZA.forEach((Z,k)=>{const b=bA[k];if(x<b[0]||x>b[1]||z<b[2]||z>b[3])return;const q=nearZone(Z,x,z,3);if(q.d<Z.r+12){const top=q.y-5-q.d*.15;H=Math.min(H,top+(H-top)*sstep(Z.r+4,Z.r+12,q.d));}});
    ZW.forEach((Z,k)=>{const b=bW[k];if(x<b[0]||x>b[1]||z<b[2]||z>b[3])return;const q=nearZone(Z,x,z,3);
      if(q.d<Z.r+16){const open=sstep(0,.12,q.u)*sstep(1,.88,q.u),deep=q.y-Z.ry*open-1.6;H=Math.min(H,deep+(H-deep)*sstep(Z.r+3,Z.r+16,q.d));}});
    h[id]=H;}
  let ter=null;world.traverse(o=>{if(o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.widthSegments===n-1)ter=o;});
  if(ter){const pa=ter.geometry.attributes.position;for(let i=0;i<pa.count;i++){const ix=Math.round((pa.getX(i)-x0)/step),iz=Math.round((pa.getZ(i)-x0)/step);pa.setY(i,h[iz*n+ix]);}
    pa.needsUpdate=true;ter.geometry.computeVertexNormals();ter.material=groundMat();ter.receiveShadow=true;C.ter=ter;}}
// wet dark grass on top, rock where steep, shingle and sand at the waterline, darker when wet
function groundMat(){
  const m=S({map:atex('grass_color.jpg'),normalMap:atex('grass_normal.jpg',{srgb:false}),roughness:.8,color:0x9aa88a});
  m.onBeforeCompile=sh=>{sh.uniforms.sandMap={value:atex('reef/sand_color.jpg')};sh.uniforms.rockMap={value:atex(A('rock_color.jpg'))};injectWorldPos(sh);
    sh.vertexShader=sh.vertexShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n  vWN=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader=sh.fragmentShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;\nuniform sampler2D sandMap;\nuniform sampler2D rockMap;')
      .replace('#include <map_fragment>',`vec4 texelColor=texture2D(map,vWP.xz*.11);texelColor=mapTexelToLinear(texelColor);diffuseColor*=texelColor;
    float pn=sin(vWP.x*.043+1.7)*sin(vWP.z*.051-.3)+.5*sin(vWP.x*.11+vWP.z*.07);diffuseColor.rgb*=.85+.15*pn;
    vec3 sd=pow(texture2D(sandMap,vWP.xz*.12).rgb,vec3(2.2))*vec3(.62,.6,.56);
    float sw=1.0-smoothstep(.4,2.2,vWP.y+.6*pn);diffuseColor.rgb=mix(diffuseColor.rgb,sd,sw);
    vec3 an=abs(normalize(vWN));an=pow(an,vec3(3.0));an/=an.x+an.y+an.z;
    vec3 rk=texture2D(rockMap,vWP.zy*.07).rgb*an.x+texture2D(rockMap,vWP.xz*.07).rgb*an.y+texture2D(rockMap,vWP.xy*.07).rgb*an.z;rk=pow(rk,vec3(2.2))*.9;
    float steep=smoothstep(.8,.55,abs(vWN.y));diffuseColor.rgb=mix(diffuseColor.rgb,rk,steep);
    float wet=1.0-smoothstep(-.3,1.2,vWP.y);diffuseColor.rgb*=1.0-.35*wet;
    float dep=clamp((-vWP.y)/12.0,0.0,1.0);diffuseColor.rgb*=mix(vec3(1.0),vec3(.35,.55,.6),smoothstep(0.0,.6,dep));`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.35,1.0-smoothstep(-.3,1.4,vWP.y));`);};
  m.customProgramCacheKey=()=>'stormGround';return m;}
// the jungle things the terrain engine adds: this map is a bare stormy coast instead
function clearJungle(){const kill=[],tc=k=>texCache[k];
  const bad=new Set([tc('leaves.png|1,1'),tc('j_frond.png|1,1'),tc('bark_color.jpg|1,3'),tc('j_rock_color.jpg|1,1')].filter(Boolean));
  world.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(Array.isArray(m)){if(o.geometry.parameters&&o.geometry.parameters.width===4.6)kill.push(o);return;}
    if(o.isInstancedMesh&&(bad.has(m.map)||m.color&&(m.color.getHex()===0xb9a58c||m.color.getHex()===0xb39d82)))kill.push(o);
    else if(o.geometry.type==='TubeGeometry'&&m.color&&m.color.getHex()===0x9b8460)kill.push(o);
    else if(o.geometry.type==='ShapeGeometry'&&o.position.y===29)kill.push(o);});
  for(const o of kill)o.parent.remove(o);
  for(const g of grassList)g.parent&&g.parent.remove(g);grassList.length=0;JPLANT_M=null;}

/* ================= the sea: rolling waves with foam, seen from above and from below ================= */
function sea(){const nm=atex('j_water_normal.jpg',{srgb:false,rep:[1,1]}),foam=atex(A('foam.png'),{srgb:false});
  const m=S({color:0x0b2a36,roughness:.12,metalness:.15,normalMap:nm,normalScale:new THREE.Vector2(.5,.5),transparent:true,opacity:.86,side:THREE.DoubleSide,envMapIntensity:1.3});
  m.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.uniforms.uS=U.storm;sh.uniforms.foam={value:foam};
    sh.vertexShader='uniform float uT;\nuniform float uS;\nvarying vec3 vSW;\nvarying float vCrest;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 wq=modelMatrix*vec4(position,1.0);float A=.12+.8*uS;
    float w1=sin(wq.x*.045+wq.z*.03+uT*1.1),w2=sin(wq.x*-.02+wq.z*.07+uT*.8+1.3),w3=sin(wq.x*.11-wq.z*.06+uT*1.9);
    float wv=(w1*.55+w2*.35+w3*.12)*A;transformed.y+=wv;vCrest=smoothstep(.45,.95,(w1*.55+w2*.35+w3*.12));vSW=wq.xyz;`).replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>`);
    sh.fragmentShader='uniform float uT;\nuniform float uS;\nuniform sampler2D foam;\nvarying vec3 vSW;\nvarying float vCrest;\n'+sh.fragmentShader
      .replace('#include <normal_fragment_maps>',`vec3 mapN=texture2D(normalMap,vSW.xz*.045+vec2(uT*.012,uT*.007)).xyz*2.0-1.0;vec3 mapN2=texture2D(normalMap,vSW.xz*.013-vec2(uT*.006,-uT*.01)).xyz*2.0-1.0;
    mapN=normalize(mapN+mapN2);mapN.xy*=normalScale*(1.0+uS);normal=perturbNormal2Arb(-vViewPosition,normal,mapN,faceDirection);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float fo=texture2D(foam,vSW.xz*.02+vec2(uT*.01,-uT*.006)).r*texture2D(foam,vSW.xz*.047-vec2(uT*.008,uT*.012)).r;
    float fm=clamp(fo*(1.4+2.0*uS)*(.35+vCrest),0.0,1.0);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.62,.66),fm*.7);roughnessFactor=mix(roughnessFactor,.7,fm);
    if(!gl_FrontFacing){diffuseColor.rgb=vec3(.12,.3,.36);}`);};
  m.customProgramCacheKey=()=>'stormSea';
  const g=new THREE.PlaneGeometry(760,760,190,190);g.rotateX(-PI_/2);g.translate(0,0,-60);const w=new THREE.Mesh(g,m);w.position.y=SEA;w.renderOrder=2;w.receiveShadow=false;world.add(w);
  // the far sea (flat) all round
  const sh=new THREE.Shape([[-1500,-1500],[1500,-1500],[1500,1500],[-1500,1500]].map(([a,b])=>new THREE.Vector2(a,b)));sh.holes.push(new THREE.Path([[-379,-319],[-379,439],[379,439],[379,-319]].map(([a,b])=>new THREE.Vector2(a,b))));
  const fg=new THREE.ShapeGeometry(sh);fg.rotateX(-PI_/2);const fm=S({color:0x081d26,roughness:.2,metalness:.1,envMapIntensity:1.1});addMesh(fg,fm,{shadow:false}).position.y=SEA-.15;
  C.sea=w;return w;}

/* ---------- signs (made-up words only) ---------- */
function drawSign(g,kind,txt,sub){g.clearRect(0,0,256,256);
  if(kind==='tri'){g.fillStyle='#c81e1e';g.beginPath();g.moveTo(128,8);g.lineTo(250,230);g.lineTo(6,230);g.closePath();g.fill();g.fillStyle='#fff';g.beginPath();g.moveTo(128,40);g.lineTo(218,212);g.lineTo(38,212);g.closePath();g.fill();
    g.fillStyle='#111';g.font='900 64px Arial';g.textAlign='center';g.fillText(txt,128,190);}
  else if(kind==='chev'){g.fillStyle='#f2c200';g.fillRect(0,40,256,176);g.fillStyle='#111';for(const x of [30,110,190]){g.beginPath();g.moveTo(x,56);g.lineTo(x+40,128);g.lineTo(x,200);g.lineTo(x-26,200);g.lineTo(x+14,128);g.lineTo(x-26,56);g.fill();}}
  else if(kind==='speed'){g.fillStyle='#c81e1e';g.beginPath();g.arc(128,128,118,0,2*PI_);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(128,128,92,0,2*PI_);g.fill();g.fillStyle='#111';g.font='900 96px Arial';g.textAlign='center';g.fillText(txt,128,162);}
  else{g.fillStyle=kind==='blue'?'#1d4f91':'#f2f2ee';g.fillRect(0,48,256,160);g.strokeStyle=kind==='blue'?'#fff':'#c81e1e';g.lineWidth=10;g.strokeRect(8,56,240,144);
    g.fillStyle=kind==='blue'?'#fff':'#111';g.font=`900 ${txt.length>11?36:44}px Arial`;g.textAlign='center';g.fillText(txt,128,124);if(sub){g.font='700 24px Arial';g.fillText(sub,128,170);}}}
const SIGNS=[];
function sign(i,s,kind,txt,sub,d=2.3,flip=false){i=((i%N)+N)%N;const p=at(i,s*(HW+d));if(!clearOf(p[0],p[2],HW+1.3))return;const y0=P[i].y-.3;
  SIGNS.push({x:p[0],y:y0,z:p[2],h:HEAD[i]+(flip?0:PI_),key:kind+'|'+txt+'|'+(sub||'')});}
// all the signs share one picture (an atlas of 16 faces) and are one mesh
function placeSigns(){const iron=S({color:0x6c7177,roughness:.4,metalness:.7});const poles=[],keys=[...new Set(SIGNS.map(q=>q.key))].slice(0,16);
  const atl=ctex('t1',1024,1024,g=>{keys.forEach((k,n)=>{const [kind,txt,sub]=k.split('|');g.save();g.translate((n%4)*256,Math.floor(n/4)*256);g.beginPath();g.rect(0,0,256,256);g.clip();drawSign(g,kind,txt,sub);g.restore();});});
  atl.wrapS=atl.wrapT=THREE.ClampToEdgeWrapping;const gs=[];
  for(const q of SIGNS){const n=keys.indexOf(q.key);if(n<0)continue;poles.push([q.x,q.y+1.3,q.z,0,1,2.6,1]);
    const g=new THREE.PlaneGeometry(1.7,1.7);const uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,((n%4)+uv.getX(k))/4,1-(Math.floor(n/4)+1-uv.getY(k))/4);
    g.rotateY(q.h);g.translate(q.x,q.y+3.1,q.z);gs.push(g);}
  if(gs.length)addMesh(mergeGeoList(gs),S({map:atl,alphaTest:.3,side:THREE.DoubleSide,roughness:.5,emissive:0xffffff,emissiveMap:atl,emissiveIntensity:.25}),{shadow:false});
  inst(new THREE.CylinderGeometry(.06,.06,1,6),iron,poles);SIGNS.length=0;}

/* ---------- the cliff road: a wind sock, warning signs, a tumbling barrel, puddles, storm debris ---------- */
function coastBits(){const st=SECT,o=C.seaO||1;
  // wind sock: shows the coming gusts
  const ws=(st.wall0+12)%N,wp=at(ws,-o*(HW+3.4));C.sock={x:wp[0],y:P[ws].y-.3,z:wp[2]};
  const pole=addMesh(new THREE.CylinderGeometry(.08,.1,6,8),S({color:0xd8d8d8,roughness:.5,metalness:.6}));pole.position.set(wp[0],P[ws].y+2.7,wp[2]);
  const sockT=ctex('t2',128,32,g=>{for(let k=0;k<5;k++){g.fillStyle=k%2?'#f4f4f4':'#ff6a1a';g.fillRect(k*26,0,26,32);}});
  const sg=new THREE.CylinderGeometry(.45,.2,3,12,8,true);sg.rotateZ(-PI_/2);sg.translate(1.5,0,0);
  const sock=keep(new THREE.Mesh(sg,S({map:sockT,side:THREE.DoubleSide,roughness:.7,emissive:0x331100})));sock.position.set(wp[0],P[ws].y+5.5,wp[2]);world.add(sock);C.sock.m=sock;C.sock.g=sg;C.sock.base=sg.attributes.position.array.slice();
  sign((st.wall0+4)%N,-o,'tri','~','',2.4);sign((st.wall0+40)%N,-o,'plain','STRONG WIND','gusts from the sea');
  sign((st.wall0+80)%N,-o,'tri','!','',2.4);sign((st.wall0+110)%N,-o,'plain','WAVES','road may flood');
  sign((st.launch-30+N)%N,1,'plain','CLIFF EDGE','fly or swim!');sign((st.launch-30+N)%N,-1,'chev','');
  // the barrel that rolls across the road now and then (it washes over the wall)
  // the barrel: far from the item boxes (they sit at about 20% of the lap), painted with hazard stripes and reflective bands, with a blinking light
  const bi=Math.round(.155*N)%N;C.barrelI=bi;C.barrelO=o;
  const bt=ctex('barrel',256,128,g=>{g.fillStyle='#f2c200';g.fillRect(0,0,256,128);g.fillStyle='#d21e1e';for(let x=-128;x<256;x+=48){g.beginPath();g.moveTo(x,128);g.lineTo(x+24,128);g.lineTo(x+88,0);g.lineTo(x+64,0);g.fill();}
    g.fillStyle='#f4f4f4';g.fillRect(0,18,256,14);g.fillRect(0,96,256,14);});
  const be=ctex('barrelE',256,128,g=>{g.fillStyle='#000';g.fillRect(0,0,256,128);g.fillStyle='#fff';g.fillRect(0,18,256,14);g.fillRect(0,96,256,14);g.fillStyle='#553';g.fillRect(0,34,256,60);});
  const bar=keep(new THREE.Mesh(new THREE.CylinderGeometry(.6,.6,1.3,16),S({map:bt,emissiveMap:be,emissive:0xffffff,emissiveIntensity:.9,roughness:.45,metalness:.2})));bar.rotation.order='YXZ';
  const bl=new THREE.Mesh(new THREE.SphereGeometry(.16,8,6),S({color:0x221100,emissive:0xff8a10,emissiveIntensity:3}));bl.position.set(.62,0,0);bar.add(bl);C.barrelLight=bl.material;
  world.add(bar);C.barrel=bar;
  sign((bi-26+N)%N,-o,'plain','DEBRIS','rolls across!',2.4);sign((bi-12+N)%N,o,'tri','!','',2.4);
  // puddles: dark mirror-like patches on the road
  const pud=S({color:0x0b0e12,roughness:.02,metalness:.6,transparent:true,opacity:.75,alphaMap:atex(A('pool.png'),{srgb:false}),depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,envMapIntensity:2});
  const pl=[];for(let i=0;i<N;i+=9){if(!roadNear(i,3)||rnd()<.55||Math.abs(SLOPE[i])>.025)continue;const p=at(i,r2(HW-2.5));pl.push([p[0],p[1]+.035,p[2],rnd()*6,2.5+rnd()*3,1,1.5+rnd()*2]);}
  inst(new THREE.PlaneGeometry(1,1).rotateX(-PI_/2),pud,pl,{shadow:false,ro:2});
  // storm debris by the road: seaweed, broken branches, sandbags, a fallen traffic cone
  const kelpT=atex('reef/kelp.png');const weed=S({map:kelpT,alphaTest:.4,side:THREE.DoubleSide,color:0x3c4a2a,roughness:.5});
  const wl=[];for(let i=st.wall0;i!==st.wall1;i=(i+1)%N){if(i%5)continue;const p=at(i,o*(HW+.9+rnd()*.3));wl.push([p[0],p[1]+.03,p[2],rnd()*6,1.6+rnd(),1,.8+rnd()*.5,-PI_/2]);}
  inst(new THREE.PlaneGeometry(1,1),weed,wl,{shadow:false});
  const bags=[];for(let i=st.wall0;i!==st.wall1;i=(i+1)%N){if(i%23)continue;const p=at(i,-o*(HW+2.6));for(let q=0;q<4;q++)bags.push([p[0]+r2(.6),p[1]-.1+(q>2?.32:0),p[2]+r2(.6),rnd()*3,.9,.32,.55]);}
  inst(lumpy(new THREE.SphereGeometry(.5,10,6),.08,4),S({color:0x8a7a5a,roughness:.95}),bags);
}
function barrelPath(t){const o=_bp;if(!C||C.barrelI==null){o.x=0;o.y=-60;o.z=0;return o;}
  const per=9.5,f=((t/per)%1+1)%1,i=C.barrelI,s=C.barrelO,p=P[i],n=NR[i];
  let lat,y=p.y+.55;
  if(f<.5){const u=f/.5;lat=-s*(HW+1.4)+s*(2*HW+2.2)*u;}          // rolls from the cliff side across to the wall
  else if(f<.6){const u=(f-.5)/.1;lat=s*(HW+.8)+s*u*3.5;y+=Math.sin(u*PI_)*2.2-u*3;}   // a wave lifts it over the wall
  else{if(V2())return null;lat=s*(HW+20);y=-60;}
  const al=(f<.5?f/.5:1)*2.5;o.x=p.x+n.x*lat+T[i].x*al;o.y=y;o.z=p.z+n.z*lat+T[i].z*al;o.lat=lat;
  _bo.rotation.set(0,HEAD[i],0);_bo.rotateZ(PI_/2);_bo.rotateY(-lat/.55);_bo.rotation.reorder('YXZ');o.rx=_bo.rotation.x;o.ry=_bo.rotation.y;o.rz=_bo.rotation.z;o.order='YXZ';o.quat=_bo.quaternion;return o;}
const _bo=new THREE.Object3D();_bo.rotation.order='YXZ';
const _bp={x:0,y:-60,z:0,lat:0};

/* ---------- the lighthouse on the headland: a turning beam over the road and the bay ---------- */
function lighthouse(){const st=SECT,LX=122,LZ=-134,base=terrainAt(LX,LZ);C.lh={x:LX,z:LZ};
  const bandT=ctex('t3',64,256,g=>{for(let k=0;k<8;k++){g.fillStyle=k%2?'#b8262a':'#f0eee8';g.fillRect(0,k*32,64,32);}});
  const tower=addMesh(new THREE.CylinderGeometry(2.1,3.2,24,24,1),S({map:bandT,roughness:.6,color:0xdedcd6}));tower.position.set(LX,base+12,LZ);
  const dark=S({color:0x1f2328,roughness:.4,metalness:.7});
  addMesh(new THREE.CylinderGeometry(3.2,3.2,.4,24),dark).position.set(LX,base+24.2,LZ);
  const rail=[];for(let k=0;k<24;k++){const a=k/24*2*PI_;rail.push([LX+Math.cos(a)*3.05,base+24.9,LZ+Math.sin(a)*3.05,0,1,1.1,1]);}inst(new THREE.CylinderGeometry(.04,.04,1,4),dark,rail,{shadow:false});
  const glass=addMesh(new THREE.CylinderGeometry(1.7,1.7,2.8,16,1,true),S({color:0xfff6d8,emissive:0xfff0c0,emissiveIntensity:2.6,roughness:.1,transparent:true,opacity:.85}));glass.position.set(LX,base+25.8,LZ);
  addMesh(new THREE.SphereGeometry(1.9,16,8,0,2*PI_,0,PI_/2),dark).position.set(LX,base+27.2,LZ);
  // the keeper's cottage, lit
  const cot=addMesh(new THREE.BoxGeometry(7,3.6,5),S({color:0xd9d4c8,roughness:.8}));cot.position.set(LX-8,base+1.8,LZ+4);cot.rotation.y=.4;
  const roofG=new THREE.CylinderGeometry(.01,4.4,2.2,4,1);roofG.rotateY(PI_/4);roofG.scale(1.1,1,.8);const rf=addMesh(roofG,S({map:atex(A('roof_color.jpg')),color:0x9a6a5a,roughness:.7}));rf.position.set(LX-8,base+4.7,LZ+4);rf.rotation.y=.4;
  // the beam: two long soft cones that sweep round (soft at the edges, fading with distance from the lamp)
  const bm=new THREE.ShaderMaterial({uniforms:{uF:U.flash},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
    vertexShader:'varying float vA;varying vec3 vN;varying vec3 vV;void main(){vA=uv.y;vec4 mv=modelViewMatrix*vec4(position,1.0);vV=normalize(-mv.xyz);vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'varying float vA;varying vec3 vN;varying vec3 vV;void main(){float e=abs(dot(normalize(vN),normalize(vV)));float a=pow(vA,2.2)*pow(e,2.5)*.32;gl_FragColor=vec4(vec3(1.0,.95,.8)*a,a);}'});
  const cg=new THREE.ConeGeometry(8,110,24,1,true);cg.translate(0,-55,0);cg.rotateZ(PI_/2);   // apex at the lamp, opening along +x
  const beam=new THREE.Group();beam.position.set(LX,base+25.8,LZ);{const g1=cg.clone().rotateZ(-.06),g2=cg.clone().rotateZ(-.06).rotateY(PI_);const m=keep(new THREE.Mesh(mergeGeoList([g1,g2]),bm));m.renderOrder=6;beam.add(m);}world.add(beam);C.beam=beam;
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:atex(A('glow.png')),color:0xfff0c8,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));halo.scale.set(14,14,1);halo.position.copy(beam.position);world.add(halo);C.lhHalo=halo;
  colliders.push({x:LX,z:LZ,r:3.5});
  // spray bursting on the rocks below the headland
  const em=[];for(let k=0;k<14;k++){const a=-1.2+k*.22,x=LX+Math.cos(a)*16,z=LZ-14+Math.sin(a)*6;em.push({x:x+r2(4),y:0,z:z-8,dx:-.3,dz:.9,ph:rnd()});}
  sprayCloud(em,{n:40,h:11,reach:6,size:4.5});}

/* ---------- the hurricane flight: storm clouds at flying height, rain curtains, gulls, a ship in the waves, buoys ---------- */
function flightBits(){const Z=ZONES[0];if(!Z)return;
  // storm clouds: dark, lit from inside by the lightning (one draw: camera-facing cards)
  const cl=[];
  for(let q=0;q<26;q++){const b=zoneBase(Z,Z.len*(.05+rnd()*.95)),s2=rnd()<.5?-1:1,x=s2*(Z.r+5+rnd()*40),sc=22+rnd()*26;cl.push([b.x+b.nx*x,b.y+8+rnd()*16,b.z+b.nz*x,0,sc,sc*.45,1]);}
  for(let q=0;q<18;q++){const a=rnd()*2*PI_,r=180+rnd()*160,sc=80+rnd()*80;cl.push([Math.cos(a)*r,40+rnd()*40,-60+Math.sin(a)*r,0,sc,sc*.4,1]);}
  const cU={uCol:{value:new THREE.Color(0x3a4250)},map:{value:atex(A('cloud.png'))},...THREE.UniformsUtils.clone(THREE.UniformsLib.fog)};
  const cm=new THREE.ShaderMaterial({uniforms:cU,transparent:true,depthWrite:false,fog:true,
    vertexShader:`#include <fog_pars_vertex>
      varying vec2 vU;void main(){vU=uv;vec3 c=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;vec2 sc=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
      vec4 mvPosition=viewMatrix*vec4(c,1.0);mvPosition.xy+=position.xy*sc;gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader:`#include <fog_pars_fragment>
      uniform vec3 uCol;uniform sampler2D map;varying vec2 vU;void main(){vec4 t=texture2D(map,vU);gl_FragColor=vec4(uCol*t.rgb*2.2,t.a*.75);
      #include <fog_fragment>
      }`});
  C.cloudU=cU.uCol;C.cloudMesh=inst(new THREE.PlaneGeometry(1,1),cm,cl,{shadow:false,ro:1});
  // rain curtains: big soft sheets of falling rain over the bay (merged into one mesh)
  const rt=ctex('t4',128,256,g=>{g.clearRect(0,0,128,256);for(let k=0;k<160;k++){const x=Math.random()*128,y=Math.random()*256,l=20+Math.random()*40;const a=.15+Math.random()*.35;g.strokeStyle=`rgba(200,215,235,${a})`;g.lineWidth=1+Math.random();g.beginPath();g.moveTo(x,y);g.lineTo(x-4,y+l);g.stroke();}});
  rt.wrapS=rt.wrapT=THREE.RepeatWrapping;const rm=new THREE.MeshBasicMaterial({map:rt,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide,color:0xaab8cc,fog:true});
  C.sheetT=rt;C.sheetM=rm;const sheets=[];
  for(let q=0;q<9;q++){const b=zoneBase(Z,Z.len*(.1+q*.1)),s2=q%2?-1:1,x=s2*(Z.r+8+rnd()*30),w=40+rnd()*30;const g=new THREE.PlaneGeometry(w,48);g.translate(0,24,0);
    const uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*w/30,uv.getY(k)*2);g.rotateY(b.h+PI_/2+r2(.5));g.translate(b.x+b.nx*x,-1,b.z+b.nz*x);sheets.push(g);}
  const sm=keep(addMesh(mergeGeoList(sheets),rm,{shadow:false,ro:3}));C.sheets=[sm];
  // gulls: struggling against the wind over the bay and the docks
  const gw=new THREE.BufferGeometry();gw.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.35, -1.1,.0,-.1, 0,0,-.25, 0,0,.35, 0,0,-.25, 1.1,0,-.1, 0,-.05,.45, -.12,0,-.3, .12,0,-.3],3));gw.computeVertexNormals();
  const gm=S({color:0xe8e8e8,roughness:.8,side:THREE.DoubleSide,emissive:0x222222});
  gm.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);transformed.y+=sin(uT*7.0+ip.x*.7+ip.z*.3)*abs(position.x)*.55;`);};gm.customProgramCacheKey=()=>'stormGull';
  const G=[];for(let q=0;q<22;q++){const cx=-60+r2(140),cz=-110+r2(60);G.push({cx,cz,y:6+rnd()*14,R:8+rnd()*22,w:(.2+rnd()*.25)*(rnd()<.5?1:-1),ph:rnd()*6});}
  const gi=new THREE.InstancedMesh(gw,gm,G.length);gi.frustumCulled=false;world.add(gi);C.gulls={G,gi,o:new THREE.Object3D()};
  // a freighter out in the storm, rolling in the waves, with its lights on (a few draws: it moves as one group)
  const ship=new THREE.Group();const hull=S({map:atex('docks/redshed_color.jpg',{rep:[6,1]}),color:0x4a2a24,roughness:.6,metalness:.3}),white=S({color:0xc8ccd0,roughness:.6});
  const hs=new THREE.Shape();hs.moveTo(-7,6);hs.lineTo(-7,1);hs.quadraticCurveTo(-6.5,-2,0,-2.4);hs.quadraticCurveTo(6.5,-2,7,1);hs.lineTo(7,6);hs.lineTo(-7,6);
  const hg=new THREE.ExtrudeGeometry(hs,{depth:70,bevelEnabled:false});hg.translate(0,0,-35);ship.add(new THREE.Mesh(hg,hull));
  const sup=new THREE.Mesh(new THREE.BoxGeometry(12,9,9),white);sup.position.set(0,10.5,-27);ship.add(sup);
  ship.add(new THREE.Mesh(mergeGeoList([[-4,12],[0,12],[4,12],[-4,9],[4,9]].map(([x,y])=>new THREE.PlaneGeometry(1.6,1).translate(x,y,-22.4))),S({color:0x222,emissive:0xffd28a,emissiveIntensity:1.6})));
  const cim=new THREE.InstancedMesh(new THREE.BoxGeometry(12,5,10),S({roughness:.6}),5),o5=new THREE.Object3D(),c5=new THREE.Color();
  for(let k=0;k<5;k++){o5.position.set(0,8.5,-12+k*10.5);o5.updateMatrix();cim.setMatrixAt(k,o5.matrix);cim.setColorAt(k,c5.setHex([0x2f6fa8,0x8a2b22,0xc6541b,0x2e6b3f,0xd6a21c][k]).convertSRGBToLinear());}ship.add(cim);
  const nim=new THREE.InstancedMesh(new THREE.SphereGeometry(.5,8,6),new THREE.MeshBasicMaterial({color:0xffffff}),3);
  [[-7.2,7,-24,0xff2020],[7.2,7,-24,0x20ff40],[0,22,-27,0xffffff]].forEach(([x,y,z,col],k)=>{o5.position.set(x,y,z);o5.updateMatrix();nim.setMatrixAt(k,o5.matrix);nim.setColorAt(k,c5.setHex(col));});ship.add(nim);
  ship.position.set(-70,-1,-270);ship.rotation.y=1.2;keep(ship);world.add(ship);C.ship=ship;
  // buoys with blinking lights, marking the flight over the bay (3 instanced draws)
  const B=[];for(let q=0;q<6;q++){const b=zoneBase(Z,Z.len*(.15+q*.14)),x=(q%2?1:-1)*(Z.r+6);B.push({x:b.x+b.nx*x,z:b.z+b.nz*x,ph:q});}
  const bodyI=new THREE.InstancedMesh(mergeGeoList([new THREE.CylinderGeometry(.7,.9,1.6,12),new THREE.ConeGeometry(.6,2.2,4,1).translate(0,1.8,0)]),S({color:0xd23a1e,roughness:.5}),B.length);
  const lampI=new THREE.InstancedMesh(new THREE.SphereGeometry(.22,8,6).translate(0,3.1,0),new THREE.MeshBasicMaterial({color:0xffffff}),B.length);
  for(const m of [bodyI,lampI]){m.frustumCulled=false;world.add(m);}C.buoys={B,bodyI,lampI,o:new THREE.Object3D(),c:new THREE.Color()};}

/* ---------- the islet (only before V2: the short road between the flight and the dive) ---------- */
function islet(){if(V2())return;const a=I('islet'),b=I('water');
  const rockM=S({map:atex(A('rock_color.jpg')),normalMap:atex(A('rock_normal.jpg'),{srgb:false}),roughness:.6,color:0x6a6f74});
  const rk=[],g=lumpy(new THREE.DodecahedronGeometry(2,1),.2,1.3);
  for(let i=a;i!==b;i=(i+1)%N)for(const s of [1,-1]){if(rnd()<.5)continue;const sc=.8+rnd()*1.5,p=at(i,s*(HW+1.5+2.6*sc+rnd()*5));rk.push([p[0],.3,p[2],rnd()*6,sc,sc*.7,sc]);colliders.push({x:p[0],z:p[2],r:1.6*sc});}
  inst(g,rockM,rk);
  // a little beacon tower
  const m=(a+((b-a+N)%N>>1))%N,p=at(m,HW+7);const t=addMesh(new THREE.CylinderGeometry(.6,.9,6,10),S({color:0x2a8a3a,roughness:.6}));t.position.set(p[0],3,p[2]);
  const l=keep(addMesh(new THREE.SphereGeometry(.45,10,8),S({color:0x111,emissive:0x40ff70,emissiveIntensity:3})));l.position.set(p[0],6.4,p[2]);C.beacon=l;}

/* ---------- lightning (our own, only when the game has no storm engine): a flicker, then a bolt and a flash ---------- */
function bolts(){const n=10,pos=[];   // one jagged bolt, re-shaped each strike
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(64*3*2),3));
  const m=new THREE.LineBasicMaterial({color:0xeef4ff,transparent:true,opacity:0,fog:false,depthWrite:false});
  const ln=new THREE.LineSegments(g,m);ln.frustumCulled=false;ln.renderOrder=7;world.add(ln);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:atex(A('glow.png')),color:0xcfe0ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));glow.scale.set(60,60,1);world.add(glow);
  C.bolt={ln,g,m,glow,next:4,warn:0,life:0,pos:new THREE.Vector3()};}
function boltShape(B,top,bot){const a=B.g.attributes.position.array;let k=0;const seg=16;let px=top.x,py=top.y,pz=top.z;
  for(let q=1;q<=seg&&k<60;q++){const t=q/seg,nx=top.x+(bot.x-top.x)*t+(q<seg?r2(3.2):0),ny=top.y+(bot.y-top.y)*t,nz=top.z+(bot.z-top.z)*t+(q<seg?r2(3.2):0);
    a.set([px,py,pz,nx,ny,nz],k*6);k++;if(rnd()<.3&&k<60){const bx=nx+r2(7),bz=nz+r2(7),by=ny-4-rnd()*6;a.set([nx,ny,nz,bx,by,bz],k*6);k++;}px=nx;py=ny;pz=nz;}
  for(;k<64;k++)a.set([0,-999,0,0,-999,0],k*6);B.g.attributes.position.needsUpdate=true;}
function tickBolts(dt,st){const B=C.bolt;if(!B)return;U.flash.value=Math.max(0,U.flash.value-dt*3.5);
  const ownStorm=typeof window.flashLightning!=='function';   // the new engine does the flash and the thunder
  B.next-=dt;const WX=!!window.KART_WEATHER;
  if(B.next<=0){B.next=WX?18+rnd()*8:(14-9*st)*(.8+.4*rnd());if(WX&&(st<.8||!C.spire))return;
    // pick a spot: near the flight rings, at the church tower, or far out at sea
    const r=rnd(),Z=ZONES[0];let bot;
    if(WX){bot=C.spire.clone();}else if(r<.35&&Z&&Z.rings.length&&!V2()){const rg=Z.rings[Math.floor(rnd()*Z.rings.length)],b=zoneBase(Z,rg.j);const s=rnd()<.5?-1:1;bot=new THREE.Vector3(b.x+b.nx*s*(Z.r+8),SEA,b.z+b.nz*s*(Z.r+8));}
    else if(r<.55&&C.spire)bot=C.spire.clone();
    else{const a=rnd()*2*PI_,d=150+rnd()*150;bot=new THREE.Vector3(Math.cos(a)*d,SEA,-60+Math.sin(a)*d);}
    B.pos.copy(bot);B.warn=.45;U.flash.value=Math.max(U.flash.value,.3);}   // the warning flicker stays on the map side (no extra thunder)
  if(B.warn>0){B.warn-=dt;if(B.warn<=0){boltShape(B,new THREE.Vector3(B.pos.x+r2(10),B.pos.y+70,B.pos.z+r2(10)),B.pos);B.life=.32;
      if(ownStorm){U.flash.value=1;}else{try{window.flashLightning(B.pos,{power:1});}catch(e){}U.flash.value=.6;B.life=0;}}}
  if(B.life>0){B.life-=dt;const f=B.life>.2||(B.life>.08&&B.life<.14)?1:.25;B.m.opacity=f;B.glow.material.opacity=f*.8;B.glow.position.copy(B.pos);B.glow.position.y+=6;}
  else{B.m.opacity=0;B.glow.material.opacity=0;}B.ln.visible=B.glow.visible=B.life>0;}

/* ================= build and frame ================= */
function build(def){sd=911;C={t:0,gust:0};world.userData.stormC0=world.children.length;U.t.value=0;stormOwn=.4;
  scene.fog.near=30;
  clearJungle();SEAPOLY=seaPoly();
  ISLES=[];{const a=P[I('islet')],b=P[I('water')];ISLES.push([(a.x+b.x)/2,(a.z+b.z)/2,34,16]);const s=P[(I('wend')+8)%N];ISLES.push([s.x,s.z+4,10,16]);}
  reshape();sea();
  // the road: wet and shiny
  roadLook();
  try{scenery(def);}catch(e){console.error('storm scenery',e);}
  ZC=null;   // the next build makes fresh zone objects
}
function roadLook(){world.traverse(o=>{const m=o.material;if(o.isMesh&&m&&m.map&&m.map.image&&m.map===texCache[A('road_color.jpg')+'|1,1']&&!m.userData.stormWet){m.userData.stormWet=1;
  m.envMapIntensity=1.5;}});}
// ---- which samples are drivable road, and which side the sea is on ----
const onRoad=i=>ZI[((i%N)+N)%N]<0;
const roadNear=(i,k)=>{for(let q=-k;q<=k;q++)if(!onRoad(i+q))return false;return true;};
const range=(a,b)=>{const L=[];for(let i=a;i!==b;i=(i+1)%N)L.push(i);return L;};
const inR=(i,a,b)=>((i-a+N)%N)<=((b-a+N)%N);
const clearOf=(x,z,need)=>distToTrack(x,z)>=need;
let SECT=null;
function sections(){const s={};for(const k in PT)s[k]=I(k);
  s.coast0=s.descent;s.coast1=(s.head-8+N)%N;s.wall0=(s.descent-10+N)%N;s.wall1=(s.head-14+N)%N;s.docks0=s.land;s.docks1=s.docksEnd;return s;}
function seaSide(i){const a=at(i,HW+7),b=at(i,-(HW+7));const da=seaD(a[0],a[2]),db=seaD(b[0],b[2]);return da>db?1:-1;}
function scenery(def){SECT=sections();
  const parts=[['rain',rainFx],['lamps',lamps],['seawall',seaWall],['palms',palms],['coastBits',coastBits],['lighthouse',lighthouse],['flight',flightBits],['islet',islet],
    ['wreck',wreck],['seabed',seabed],['whale',whale],['docks',docks],['cranes',cranes],['town',town],['hairpins',hairpinBits],['finish',finish],['roadside',roadside],['density',density],['signs',placeSigns],['bolts',bolts],['glows',glowFlush],['regions',regions]];
  for(const [n,f] of parts){try{f(def);}catch(e){console.error('storm '+n,e);}}}

/* ---------- rain: streaks falling round the camera (more each lap) ---------- */
function rainFx(){const L=gfxLevel(),n={vlow:1400,low:2600,med:4200,high:6000}[L]||3000,pos=new Float32Array(n*6),R=34;
  for(let k=0;k<n;k++){const x=r2(R),y=rnd()*2*R,z=r2(R),len=.55+rnd()*.5,ph=rnd();pos.set([x,y,z,x,y+len,z],k*6);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const ph=new Float32Array(n*2);for(let k=0;k<n;k++){const v=rnd();ph[k*2]=v;ph[k*2+1]=v;}g.setAttribute('ph',new THREE.BufferAttribute(ph,1));
  const camU={value:new THREE.Vector3()};
  const m=new THREE.ShaderMaterial({uniforms:{uT:U.t,uS:U.storm,uCam:camU,uF:U.flash},transparent:true,depthWrite:false,fog:false,
    vertexShader:`uniform float uT;uniform float uS;uniform vec3 uCam;attribute float ph;varying float vA;
      void main(){vec3 p=position;float fall=uT*(16.0+6.0*ph);p.y=mod(p.y-fall-uCam.y+68.0,68.0)-34.0+uCam.y;
        float side=(position.y-floor(position.y))*0.0;p.x+=(p.y-uCam.y)*(.18+.25*uS);   // slanted by the wind
        p.x=mod(p.x-uCam.x+34.0,68.0)-34.0+uCam.x;p.z=mod(p.z-uCam.z+34.0,68.0)-34.0+uCam.z;
        vA=step(ph,.35+.65*uS);vec4 mv=modelViewMatrix*vec4(p,1.0);vA*=smoothstep(34.0,6.0,length(mv.xyz))*smoothstep(.6,2.5,length(mv.xyz));gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float uF;varying float vA;void main(){if(vA<.01)discard;gl_FragColor=vec4(vec3(.62,.7,.82)*(1.0+uF*2.0),.33*vA);}`});
  const ls=new THREE.LineSegments(g,m);ls.frustumCulled=false;ls.renderOrder=5;ls.onBeforeRender=(r,s,cam)=>camU.value.copy(cam.position);world.add(ls);C.rain=ls;}

/* ---------- street lamps: lanterns that swing in the wind, a glow, and a warm pool of light on the wet road ---------- */
function lamps(){const posts=[],arms=[],heads=[],pools=[],L=[];const st=SECT;
  const put=(i,s,kind)=>{const p=P[i],n=NR[i],lat=s*(HW+1.7),x=p.x+n.x*lat,z=p.z+n.z*lat;if(!clearOf(x,z,HW+1.25))return;
    const H=kind===1?7.2:4.8,reach=kind===1?2.4:1.5,y0=p.y-.3,h=HEAD[i];
    posts.push([x,y0+H/2,z,0,kind===1?.75:1,H,kind===1?.75:1]);
    const ax=p.x+n.x*(lat-s*reach/2),az=p.z+n.z*(lat-s*reach/2);arms.push([ax,y0+H-.1,az,h+PI_/2,reach,.12,.12]);
    const hx=p.x+n.x*(lat-s*reach),hz=p.z+n.z*(lat-s*reach);L.push({x:hx,y:y0+H-.15,z:hz,h,ph:rnd()*6,kind,col:kind===1?0xffb35c:0xffd59a});
    const pl=p.x+n.x*(lat-s*(reach+2.2)),pz=p.z+n.z*(lat-s*(reach+2.2));pools.push([pl,p.y+.045,pz,h,kind===1?8.5:7,1,kind===1?11:9]);};
  let k=0;for(let i=0;i<N;i+=16){if(!roadNear(i,10))continue;if(inR(i,st.docks0,st.docks1))continue;   // the docks have floodlights instead
    const coast=inR(i,st.wall0,st.wall1);const s=coast?seaSide(i):(k++%2?1:-1);put(i,s,coast?1:0);}
  const iron=S({color:0x23272c,roughness:.45,metalness:.7});
  inst(new THREE.CylinderGeometry(.07,.11,1,8),iron,posts);inst(new THREE.BoxGeometry(1,1,1),iron,arms);
  // lantern heads (moved every frame: they swing), glows, pools
  const hg=mergeGeoList([new THREE.CylinderGeometry(.2,.28,.12,8).translate(0,-.12,0),new THREE.CylinderGeometry(.24,.17,.5,8).translate(0,-.45,0),new THREE.ConeGeometry(.3,.25,8).translate(0,.02,0)]);
  const hm=S({color:0x2b2f33,emissive:0xffcf8a,emissiveIntensity:1.6,roughness:.4,metalness:.5});
  const him=new THREE.InstancedMesh(hg,hm,L.length);him.frustumCulled=false;world.add(him);
  const gp=new Float32Array(L.length*3),gc=new Float32Array(L.length*3),col=new THREE.Color();L.forEach((l,q)=>{col.setHex(l.col);gc.set([col.r,col.g,col.b],q*3);});
  const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.BufferAttribute(gp,3));gg.setAttribute('color',new THREE.BufferAttribute(gc,3));
  const glow=new THREE.Points(gg,new THREE.PointsMaterial({map:atex(A('glow.png')),size:5.5,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  glow.frustumCulled=false;glow.renderOrder=4;world.add(glow);
  const pm=new THREE.MeshBasicMaterial({map:atex(A('pool.png'),{srgb:false}),color:0xffb066,transparent:true,opacity:.3,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
  pm.userData.noPipe=true;pm.color.setHex(0xffb066).convertSRGBToLinear();
  inst(new THREE.PlaneGeometry(1,1).rotateX(-PI_/2),pm,pools,{shadow:false,ro:3});
  C.lamps={L,him,gp,gg,o:new THREE.Object3D()};}
function mergeGeoList(list){return mergeGeos(list.map(g=>g.index?g.toNonIndexed():g));}
function swingLamps(st){const S_=C.lamps;if(!S_)return;const t=C.t,o=S_.o,A_=.05+.28*st;
  S_.L.forEach((l,q)=>{const a=Math.sin(t*(1.7+.3*l.kind)+l.ph)*A_+Math.sin(t*3.1+l.ph*2)*A_*.3;o.position.set(l.x,l.y,l.z);o.rotation.set(0,l.h,0);o.rotateZ(a);o.updateMatrix();S_.him.setMatrixAt(q,o.matrix);
    S_.gp[q*3]=l.x+Math.cos(l.h)*Math.sin(a)*.45;S_.gp[q*3+1]=l.y-.45;S_.gp[q*3+2]=l.z-Math.sin(l.h)*Math.sin(a)*.45;});
  S_.him.instanceMatrix.needsUpdate=true;S_.gg.attributes.position.needsUpdate=true;}

/* ---------- the sea wall on the cliff road, rocks below it, and waves bursting over it ---------- */
function seaWall(){const st=SECT,i0=st.wall0,i1=st.wall1,s=seaSide((i0+((i1-i0+N)%N>>1))%N);
  const stone=S({map:atex('stone_color.jpg',{rep:[1,1]}),normalMap:atex('stone_normal.jpg',{srgb:false}),roughness:.6,color:0x9a9890,envMapIntensity:1.2});
  const o=s*1;   // +: the sea is on the left
  // the wall: from deep down (into the sea) up to a rounded top 1.1 m above the road
  const prof=[[o*(HW+5.2),-9],[o*(HW+2.6),-.4],[o*(HW+2.5),.95],[o*(HW+2.2),1.15],[o*(HW+1.6),1.15],[o*(HW+1.35),.95],[o*(HW+1.35),0]];
  const g=sweepGeo(i0,i1,prof,{u:3,v:3,flip:o<0});addMesh(g,stone);
  // a low concrete kerb on the cliff side, with a gutter full of running water
  const conc=S({map:atex('docks/ground_color.jpg'),roughness:.7,color:0x8e8c88});
  addMesh(sweepGeo(i0,i1,[[-o*(HW+1.35),0],[-o*(HW+1.35),.75],[-o*(HW+1.75),.8],[-o*(HW+2.0),.6],[-o*(HW+2.0),-.2]],{u:4,v:2,flip:o>0}),conc);
  // boulders at the foot of the wall, in the surf
  const rk=[],rkG=lumpy(new THREE.DodecahedronGeometry(1.3,1),.18,1.7);
  for(let i=i0;i!==i1;i=(i+1)%N){if(i%3)continue;for(let q=0;q<2;q++){const l=o*(HW+4+rnd()*6),p=at(i,l);const sc=1+rnd()*1.6;rk.push([p[0],-1.2+rnd()*1.2,p[2],rnd()*6,sc,sc*.8,sc,rnd(),rnd()]);}}
  const rockM=S({map:atex(A('rock_color.jpg')),normalMap:atex(A('rock_normal.jpg'),{srgb:false}),roughness:.55,color:0x7d8288});
  inst(rkG,rockM,rk);
  // wave spray: bursts that rise over the wall and blow across the road (bigger and more often as the storm grows)
  const em=[];for(let i=i0;i!==i1;i=(i+1)%N){if(i%7)continue;em.push(at(i,o*(HW+3.2)));}
  sprayCloud(em.map((p,k)=>{const i=(i0+k*7)%N;return {x:p[0],y:0,z:p[2],dx:-NR[i].x*o,dz:-NR[i].z*o,ph:rnd()};}),{n:60,h:8.5,reach:13,size:3.8});
  C.seaO=o;}
// a cloud of spray points: each emitter bursts now and then; the points fly up, drift with the wind and fade (all in the shader)
function sprayCloud(ems,o){const n=o.n,tot=ems.length*n,pos=new Float32Array(tot*3),aux=new Float32Array(tot*4);let k=0;
  for(const e of ems)for(let q=0;q<n;q++){pos.set([e.x+r2(2.2),e.y,e.z+r2(2.2)],k*3);aux.set([e.dx,e.dz,e.ph,rnd()],k*4);k++;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aux',new THREE.BufferAttribute(aux,4));
  const m=new THREE.ShaderMaterial({uniforms:{uT:U.t,uS:U.storm,map:{value:atex(A('spray.png'))},uH:{value:o.h},uR:{value:o.reach},uSz:{value:o.size},uF:U.flash,
      uPx:{value:1},...THREE.UniformsUtils.clone(THREE.UniformsLib.fog)},transparent:true,depthWrite:false,fog:true,
    vertexShader:`#include <fog_pars_vertex>
      uniform float uT;uniform float uS;uniform float uH;uniform float uR;uniform float uSz;uniform float uPx;attribute vec4 aux;varying float vA;
      void main(){float per=mix(7.0,3.2,uS);float tt=uT/per+aux.z;float cyc=floor(tt);float f=fract(tt);
        float big=fract(sin(cyc*12.9+aux.z*78.2)*43758.5);float on=step(big,.2+.8*uS);float life=f/(.38+.12*aux.w);
        vec3 p=position;float up=uH*(.5+.7*uS)*(.6+.5*aux.w)*(.7+.6*big);float tl=clamp(life,0.0,1.0);
        p.y+=up*(2.0*tl-tl*tl*1.15);p.x+=aux.x*uR*(.4+.8*uS)*tl*(.5+aux.w)+sin(aux.w*40.0)*tl*2.0;p.z+=aux.y*uR*(.4+.8*uS)*tl*(.5+aux.w)+cos(aux.w*40.0)*tl*2.0;
        vA=on*step(life,1.0)*smoothstep(0.0,.08,life)*(1.0-tl)*(1.0-tl);
        vec4 mvPosition=modelViewMatrix*vec4(p,1.0);vA*=smoothstep(2.5,9.0,-mvPosition.z);gl_PointSize=min(160.0*uPx,uSz*(1.0+2.2*tl)*(.7+.6*uS)*uPx*300.0/max(1.0,-mvPosition.z));gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`#include <fog_pars_fragment>
      uniform sampler2D map;uniform float uF;varying float vA;void main(){if(vA<.01)discard;vec4 c=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vec3(.74,.82,.88)*(1.0+uF*1.5),c.a*vA*.95);
      #include <fog_fragment>
      }`});
  const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.renderOrder=4;world.add(pts);(C.sprays||(C.sprays=[])).push(m);(C.above||(C.above=[])).push(pts);return pts;}

/* ---------- palms bent by the wind, fronds whipping (the cliff road and the town) ---------- */
function palms(){const st=SECT,spots=[];
  const tryAt=(i,s,d)=>{const p=at(i,s*(HW+d));if(!clearOf(p[0],p[2],HW+2.2)||seaD(p[0],p[2])>-1)return;spots.push([p[0],terrainAt(p[0],p[2])-.2,p[2]]);};
  for(let i=0;i<N;i+=6){if(!roadNear(i,6))continue;const coast=inR(i,st.wall0,st.wall1),dock=inR(i,st.docks0,st.docks1);if(dock)continue;
    if(coast){if(rnd()<.85)tryAt(i,-seaSide(i),3.0+rnd()*2.5);}else if(inR(i,st.townEnd,st.wall0)||inR(i,st.hp1,st.hp1b)||inR(i,st.wall1,st.launch)){if(rnd()<.45)tryAt(i,rnd()<.5?1:-1,3.5+rnd()*4);}}
  const sh=palmShape(),wind=new THREE.Vector3(-1,0,.25).normalize();   // the wind blows in from the sea (east)
  const bend=(m,key,leaf)=>{m.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.uniforms.uS=U.storm;
      sh.vertexShader='uniform float uT;\nuniform float uS;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float hy=max(0.0,position.y);float gust=.6+.4*sin(uT*1.3+ip.x*.05)+.25*sin(uT*3.7+ip.z*.1);
      float b=hy*hy*(.012+.016*uS);transformed.x+=b*(1.0+.25*gust);transformed.y-=b*.25;
      ${leaf?'float fl=smoothstep(3.0,6.0,hy)*length(position.xz);transformed.x+=fl*(.25+.35*uS)*(1.0+gust);transformed.y+=sin(uT*9.0+position.x*3.0+ip.x)*fl*(.05+.08*uS);transformed.z+=sin(uT*7.0+position.z*2.0+ip.z)*fl*(.08+.12*uS);':''}`);};
    m.customProgramCacheKey=()=>'stormPalm'+key;return m;};
  const barkM=bend(S({map:atex('bark_color.jpg',{rep:[1,3]}),normalMap:atex('bark_normal.jpg',{rep:[1,3],srgb:false}),roughness:.9,color:0x8a7c6c}),'b',false);
  const fr=atex('j_frond.png'),leafM=bend(S({map:fr,alphaTest:.5,side:THREE.DoubleSide,roughness:.7,color:0x6f8a5c}),'l',true);
  const ry=Math.atan2(-wind.z,wind.x);   // the bend goes along local +x: point it downwind
  const list=spots.map(([x,y,z])=>[x,y,z,ry+r2(.25),1,.9+rnd()*.35,1]);
  for(const [x,,z] of spots)colliders.push({x,z,r:.5});
  inst(sh.bark,barkM,list,{shadow:true});inst(sh.leaf,leafM,list,{shadow:true});}
function frame(dt){if(!C||window.paused)return;C.t+=dt;U.t.value+=dt;const st=shape(storm(dt));U.storm.value=st;const t=C.t;
  const uw=player&&player.zone&&!player.zone.Z.air;
  const WX=!!window.KART_WEATHER;if(!uw&&!WX){scene.fog.near=26;scene.fog.far=430-120*st;}
  if(C.rain)C.rain.visible=!WX;   // the engine draws its own world rain
  swingLamps(st);tickBolts(dt,st);tickRegions();
  if(C.sprays){for(const m of C.sprays)m.uniforms.uPx.value=Math.max(.5,renderer.domElement.height/540);}
  if(C.beam){C.beam.rotation.y=t*.75;C.lhHalo.material.opacity=.55+.45*Math.max(0,Math.cos(t*.75*2));}
  if(C.sock){const g=typeof window.windGust==='function'?Math.max(0,Math.min(1,(window.windGust(clock()+.8)-.25)/.75)):gustAt(t),m=C.sock.m,ga=m.geometry.attributes.position,b=C.sock.base;m.rotation.y=Math.atan2(.25,-1)*-1+PI_+Math.sin(t*.7)*.15+Math.sin(t*2.3)*.06*g;   // points downwind
    const droop=1-Math.min(1,.25+g*.9);for(let k=0;k<ga.count;k++){const x=b[k*3];ga.setY(k,b[k*3+1]-x*x*droop*.09+Math.sin(t*12+x*2)*.05*g);}ga.needsUpdate=true;}
  if(C.barrel&&!V2()){const q=barrelPath(clock());C.barrel.position.set(q.x,q.y,q.z);C.barrel.quaternion.copy(q.quat);
    if(state==='race')moverHit(q,1.25,'bump','Barrel!');}   // V2: the engine moves it and does the bump
  if(C.sheets){C.sheetT.offset.y+=dt*(1.6+1.6*st);C.sheetM.opacity=.12+.2*st;C.sheets[0].position.x=Math.sin(t*.1)*6;}
  if(C.cloudU){const f=U.flash.value;C.cloudU.value.setRGB(.045+.5*f,.055+.5*f,.07+.55*f);}
  if(C.gulls){const {G,gi,o}=C.gulls;G.forEach((g,k)=>{const a=g.ph+t*g.w;o.position.set(g.cx+Math.cos(a)*g.R+Math.sin(t*.7+k)*2*st,g.y+Math.sin(t*1.3+k)*1.2,g.cz+Math.sin(a)*g.R);
      o.rotation.set(Math.sin(t*2+k)*.2*st,Math.atan2(-Math.sin(a)*Math.sign(g.w),Math.cos(a)*Math.sign(g.w)),Math.sin(t*3.1+k)*.35*st,'YXZ');o.scale.setScalar(1.3);o.updateMatrix();gi.setMatrixAt(k,o.matrix);});gi.instanceMatrix.needsUpdate=true;}
  if(C.ship){C.ship.rotation.z=Math.sin(t*.6)*.06*(1+st);C.ship.rotation.x=Math.sin(t*.45+1)*.03*(1+st);C.ship.position.y=-1+Math.sin(t*.5)*.6*(1+st);}
  if(C.buoys&&C.buoys.bodyI.visible){const Bu=C.buoys,o=Bu.o;Bu.B.forEach((b,k)=>{o.position.set(b.x,SEA+Math.sin(t*1.4+k)*.35*(1+st),b.z);o.rotation.set(0,0,Math.sin(t*1.1+k*2)*.18*(1+st));o.updateMatrix();Bu.bodyI.setMatrixAt(k,o.matrix);Bu.lampI.setMatrixAt(k,o.matrix);
    Bu.lampI.setColorAt(k,Bu.c.setHex((t*1.3+k*.4)%2<.25?0xfff0b0:0x403010));});Bu.bodyI.instanceMatrix.needsUpdate=Bu.lampI.instanceMatrix.needsUpdate=true;Bu.lampI.instanceColor.needsUpdate=true;}
  if(C.beacon)C.beacon.material.emissiveIntensity=(t%1.6)<.3?4:.15;
  if(C.barrelLight)C.barrelLight.emissiveIntensity=(t%.8)<.35?4:.4;
  // a wave bursting over the wall splashes the screen (new engine only), more on lap 3
  if(player&&state==='race'&&SECT&&inR(player.idx,SECT.wall0,SECT.wall1)&&!player.zone){C.splT=(C.splT||3)-dt;if(C.splT<=0){C.splT=7-4*st+rnd()*3;
    if(st>.5){try{if(typeof window.screenSplash==='function')window.screenSplash(.35+.5*st);if(typeof window.camShake==='function')window.camShake(.1+.15*st,.35);}catch(e){}}}}
  frameMore(dt,st,t);}
// one shared push for a moving obstacle (before V2: the map does it itself)
function moverHit(q,r,effect,msg){if(q.y<-20)return;for(const k of karts){if(!k.mine||k.gone||k.rail||k.done||k.zone)continue;const dx=k.pos.x-q.x,dz=k.pos.z-q.z,d=Math.hypot(dx,dz);
  if(d<r+.9&&Math.abs(k.pos.y-q.y)<2&&!(k.hazCool>raceT)){k.hazCool=raceT+1.2;const nx=dx/(d||1),nz=dz/(d||1);k.pos.x=q.x+nx*(r+.95);k.pos.z=q.z+nz*(r+.95);k.bump(nx,nz);k.speed*=.72;
    if(k===player){flash(msg,'');sfx.thud&&sfx.thud(.25);}}}}
// the wind's gusts (the same shape the wind sock and the palms show)
function gustAt(t){const st=U.storm.value;return Math.max(0,Math.min(1,(.35+.25*Math.sin(t*.37)+.3*Math.sin(t*1.13+1)+.2*Math.sin(t*2.9))*(.6+.6*st)));}
function frameMore(dt,st,t){swingWreck(t);swimFish(t);moveWhale(t);whaleTick(dt);frameMore2(dt,st,t);}
function frameMore2(dt,st,t){moveCranes(t);if(C.boats&&C.boats.BI[0].im.visible){const Bo=C.boats;for(const b of Bo.boats){Bo.e.set(Math.sin(t*.8+b.ph*2)*.03*(1+st),b.yaw,Math.sin(t*1.1+b.ph)*.06*(1+st),'YXZ');Bo.q.setFromEuler(Bo.e);Bo.v.set(b.x,SEA+Math.sin(t*1.2+b.ph)*.25*(1+st),b.z);b.m.compose(Bo.v,Bo.q,Bo.one);}
    for(const {im,list} of Bo.BI){for(let k=0;k<list.length;k++){Bo.m.multiplyMatrices(Bo.boats[list[k][0]].m,list[k][1]);im.setMatrixAt(k,Bo.m);}im.instanceMatrix.needsUpdate=true;}}}
/* ---------- the sunken freighter: broken in two, you swim THROUGH it (crew deck, then the cargo hold), out of the torn front ---------- */
const zb=(Z,j)=>{const b=zoneBase(Z,j);return {x:b.x,y:b.y,z:b.z,h:b.h,nx:b.nx,nz:b.nz};};
function wreck(){const Z=ZONES.find(z=>!z.air);if(!Z)return;
  const rustOut=S({map:atex('docks/redshed_color.jpg',{rep:[1,1]}),color:0x6a4a40,roughness:.8,metalness:.3,side:THREE.DoubleSide});
  const rustIn=S({map:atex('docks/steel_color.jpg',{rep:[1,1]}),color:0x7a7468,roughness:.85,metalness:.3,side:THREE.DoubleSide});
  const dark=S({color:0x2a2c2e,roughness:.7,metalness:.5});
  const lampM=S({color:0x222,emissive:0xffc46a,emissiveIntensity:2.4,roughness:.4});
  const Wi=Z.r+5.5,FL=-(Z.ry+1.4),DK=Z.ry+3.0;   // inner half-width, floor and deck heights (from the swim path)
  const glows=[],lamps=[],fixtures=[];
  C.wreck={halves:[]};
  const half=(u0,u1,kind)=>{const A_=zb(Z,u0*Z.len),B_=zb(Z,u1*Z.len);const dx=B_.x-A_.x,dz=B_.z-A_.z,L=Math.hypot(dx,dz)+3,y=(A_.y+B_.y)/2;
    const g=new THREE.Group();g.position.set((A_.x+B_.x)/2,y,(A_.z+B_.z)/2);g.rotation.y=Math.atan2(dx,dz);g.rotateZ(kind==='hold'?.03:-.03);world.add(g);
    const add=(geo,mat,x,yy,z,ry=0,rx=0,rz=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,yy,z);m.rotation.set(rx,ry,rz);g.add(m);return m;};
    // the hull: a U section (outer skin + inner skin), ends open
    const sh=new THREE.Shape(),W2=Wi+.6;sh.moveTo(-W2,DK);sh.lineTo(-W2,FL+1);sh.quadraticCurveTo(-W2,FL-2.2,-W2+4,FL-2.4);sh.lineTo(W2-4,FL-2.4);sh.quadraticCurveTo(W2,FL-2.2,W2,FL+1);sh.lineTo(W2,DK);
    sh.lineTo(Wi,DK);sh.lineTo(Wi,FL);sh.lineTo(-Wi,FL);sh.lineTo(-Wi,DK);sh.lineTo(-W2,DK);
    const hg=new THREE.ExtrudeGeometry(sh,{depth:L,bevelEnabled:false,steps:1});hg.translate(0,0,-L/2);
    const uv=hg.attributes.uv,pa=hg.attributes.position;for(let k=0;k<uv.count;k++)uv.setXY(k,(pa.getZ(k)+pa.getX(k))*.12,pa.getY(k)*.12);
    add(hg,rustOut,0,0,0);
    // inside skin (rusty steel), floor plates, ribs and deck beams overhead
    const inner=new THREE.PlaneGeometry(L,DK-FL);const iu=inner.attributes.uv;for(let k=0;k<iu.count;k++)iu.setXY(k,iu.getX(k)*L/7,iu.getY(k)*(DK-FL)/7);
    add(inner,rustIn,Wi-.02,(DK+FL)/2,0,-PI_/2);add(inner,rustIn,-Wi+.02,(DK+FL)/2,0,PI_/2);
    const fl=new THREE.PlaneGeometry(2*Wi,L);const fu=fl.attributes.uv;for(let k=0;k<fu.count;k++)fu.setXY(k,fu.getX(k)*2*Wi/7,fu.getY(k)*L/7);add(fl,rustIn,0,FL+.02,0,0,-PI_/2);
    const ribs=[],beams=[];for(let z=-L/2+1.5;z<L/2-1;z+=2.4){for(const sx of [-1,1])ribs.push([sx*(Wi-.25),(DK+FL)/2,z,0,.3,DK-FL,.35]);
      if(Math.abs(z)%4.8<2.4)beams.push([0,DK-.3,z,0,2*Wi,.45,.4]);}
    const ribI=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),rustIn,ribs.length+beams.length),o=new THREE.Object3D();
    [...ribs,...beams].forEach(([x,yy,z,ry,sx,sy,sz],k)=>{o.position.set(x,yy,z);o.rotation.set(0,ry,0);o.scale.set(sx,sy,sz);o.updateMatrix();ribI.setMatrixAt(k,o.matrix);});g.add(ribI);
    // a broken deck along both sides (the middle is torn open: you can always see up and out)
    for(const sx of [-1,1]){const d=new THREE.Mesh(new THREE.BoxGeometry(3.2,.3,L*.92),rustOut);d.position.set(sx*(Wi-1.6),DK,(rnd()-.5)*2);d.rotation.z=sx*.08;g.add(d);
      const bent=new THREE.Mesh(new THREE.BoxGeometry(2.4,.25,4),rustOut);bent.position.set(sx*(Wi-3.6),DK+.6,L*.3*sx);bent.rotation.set(.3,0,-sx*.5);g.add(bent);}
    // torn plates hanging at the open ends
    for(const e of [-1,1])for(let q=0;q<5;q++){const sx=q%2?1:-1,w=1.5+rnd()*2.5,h=2+rnd()*3;const p=new THREE.Mesh(new THREE.BoxGeometry(w,h,.2),rustOut);
      p.position.set(sx*(Wi-1-rnd()*2),q<3?DK-h/2:FL+h/2,e*L/2);p.rotation.set(r2(.5),r2(.6),r2(.6));g.add(p);}
    // hanging lanterns over the way through, with glows
    for(let z=-L/2+3;z<L/2-2;z+=6.5){const lp=new THREE.Vector3(r2(3),DK-1.1,z);fixtures.push([g,lp]);}
    if(kind==='cabins'){
      // crew deck: a row of cabin fronts on both sides (doors, round windows, some open with warm light inside)
      const ct=ctex('t5',512,256,c=>{c.fillStyle='#5b5750';c.fillRect(0,0,512,256);for(let k=0;k<4;k++){const x0=k*128;c.fillStyle='#6e695f';c.fillRect(x0+4,0,120,256);
          const open=k%3===1;c.fillStyle=open?'#ffcf7a':'#3c3a35';c.fillRect(x0+30,70,62,186);if(!open){c.fillStyle='#2a2925';c.fillRect(x0+80,150,6,16);}
          c.fillStyle='#ffd889';c.beginPath();c.arc(x0+61,40,16,0,2*PI_);c.fill();c.strokeStyle='#2a2925';c.lineWidth=5;c.stroke();
          c.fillStyle='#ddd';c.font='bold 18px Arial';c.fillText('C'+(k+1),x0+50,120);}},1,1);
      const em=ctex('t6',512,256,c=>{c.fillStyle='#000';c.fillRect(0,0,512,256);for(let k=0;k<4;k++){const x0=k*128;if(k%3===1){c.fillStyle='#fff';c.fillRect(x0+30,70,62,186);}c.fillStyle='#fff';c.beginPath();c.arc(x0+61,40,14,0,2*PI_);c.fill();}},1,1);
      const cm=S({map:ct,emissiveMap:em,emissive:0xffc070,emissiveIntensity:1.4,roughness:.8,side:THREE.DoubleSide});
      const wallG=new THREE.PlaneGeometry(L-2,DK-FL-.8);const wu=wallG.attributes.uv;for(let k=0;k<wu.count;k++)wu.setXY(k,wu.getX(k)*(L-2)/12,wu.getY(k));
      ct.wrapS=em.wrapS=THREE.RepeatWrapping;
      for(const sx of [-1,1]){add(wallG,cm,sx*(Wi-1.1),(DK+FL)/2-.4,0,-sx*PI_/2);
        for(let z=-L/2+2;z<L/2-2;z+=3.1)fixtures.push([g,new THREE.Vector3(sx*(Wi-1.4),FL+3.6,z),'wall']);}
      // pipes along the top corners
      for(const sx of [-1,1])for(const yy of [DK-.9,DK-1.4]){const pp=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,L-1,8),dark);pp.rotation.x=PI_/2;pp.position.set(sx*(Wi-1.6),yy,0);g.add(pp);}
      // a collapsed bridge house off to one side, its windows still glowing
      const sup=new THREE.Mesh(new THREE.BoxGeometry(9,4,10),rustOut);sup.position.set(Wi-2.5,DK+2,-L*.18);sup.rotation.z=-.18;g.add(sup);
      const wint=ctex('t7',256,64,c=>{c.fillStyle='#000';c.fillRect(0,0,256,64);for(let k=0;k<6;k++){c.fillStyle=k%2?'#ffcf7a':'#4a4030';c.fillRect(10+k*41,18,32,24);}});
      const win=new THREE.Mesh(new THREE.PlaneGeometry(8.6,1.6),S({map:wint,emissiveMap:wint,emissive:0xffffff,emissiveIntensity:1.2,color:0x444}));win.position.set(Wi-2.5-4.55,DK+2.6,-L*.18);win.rotation.set(0,-PI_/2,-.18);g.add(win);
      const funnel=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.9,6,14),rustOut);funnel.position.set(Wi+3,FL-1,L*.1);funnel.rotation.set(1.3,0,.3);g.add(funnel);}
    else{
      // cargo hold: containers and crates stacked along the sides, a few spilled; nets hanging from the beams
      const cont=[],crate=[],barrel=[];
      for(let z=-L/2+3.2;z<L/2-3;z+=6.4)for(const sx of [-1,1]){if(rnd()<.2)continue;const tilt=rnd()<.3?r2(.25):0;cont.push([sx*(Wi-1.35),FL+1.3,z,r2(.06),2.44,2.6,6,0,tilt,[0x2f6fa8,0x8a2b22,0xc6541b,0x2e6b3f,0xd6a21c,0x7d8288][Math.floor(rnd()*6)]]);
        if(rnd()<.5)cont.push([sx*(Wi-1.35),FL+3.95,z+r2(.4),r2(.1),2.44,2.6,6,0,r2(.08),[0x1f3554,0x9b3a2f,0xb8b3a6][Math.floor(rnd()*3)]]);}
      for(let q=0;q<26;q++){const sx=rnd()<.5?-1:1,x=sx*(Z.r+2.6+rnd()*1.2),z=r2(L/2-2);crate.push([x,FL+.5+(rnd()<.3?1:0),z,rnd()*3,1,1,1]);}
      for(let q=0;q<18;q++){const sx=rnd()<.5?-1:1,x=sx*(Z.r+2.5+rnd()*1.6),z=r2(L/2-2);barrel.push([x,FL+.6,z,0,1,1,1,rnd()<.3?PI_/2:0]);}
      const ci=(geo,mat,list,col)=>{const im=new THREE.InstancedMesh(geo,mat,list.length),c=new THREE.Color();list.forEach(([x,yy,z,ry,sx,sy,sz,rx=0,rz=0,cc],k)=>{o.position.set(x,yy,z);o.rotation.set(rx,ry,rz);o.scale.set(sx,sy,sz);o.updateMatrix();im.setMatrixAt(k,o.matrix);if(cc!=null)im.setColorAt(k,c.setHex(cc).convertSRGBToLinear());});g.add(im);};
      ci(new THREE.BoxGeometry(1,1,1),S({map:atex('docks/container_color.jpg'),normalMap:atex('docks/container_normal.jpg',{srgb:false}),roughness:.7,metalness:.3}),cont);
      ci(new THREE.BoxGeometry(1,1,1),S({map:atex('j_planks_color.jpg'),color:0x8a7a62,roughness:.9}),crate);
      ci(new THREE.CylinderGeometry(.42,.42,1.1,10),S({color:0x3d6a8a,roughness:.6,metalness:.4}),barrel);
      const netT=ctex('t8',128,128,c=>{c.clearRect(0,0,128,128);c.strokeStyle='rgba(160,150,120,.9)';c.lineWidth=2;for(let k=-128;k<256;k+=12){c.beginPath();c.moveTo(k,0);c.lineTo(k+128,128);c.stroke();c.beginPath();c.moveTo(k,128);c.lineTo(k+128,0);c.stroke();}},1,1);
      const net=S({map:netT,transparent:true,alphaTest:.3,side:THREE.DoubleSide,roughness:.9});
      for(let q=0;q<4;q++){const ng=new THREE.PlaneGeometry(4,3,6,4);const np=ng.attributes.position;for(let k=0;k<np.count;k++)np.setZ(k,Math.sin(np.getX(k)*1.3)*.4);const nm=new THREE.Mesh(ng,net);nm.position.set((q%2?1:-1)*(Wi-2),DK-1.6,-L/2+5+q*L/4.5);nm.rotation.y=PI_/2;g.add(nm);}}
    g.traverse(m=>{if(m.isMesh)m.userData.camBlock=true;});keep(g);
    C.wreck.halves.push({g,L,kind});return g;};
  half(.22,.43,'cabins');half(.47,.68,'hold');
  {const arrT=ctex('arrow',128,128,g=>{g.clearRect(0,0,128,128);g.strokeStyle='#fff';g.lineWidth=16;g.lineCap='round';g.lineJoin='round';for(const y of [44,84]){g.beginPath();g.moveTo(28,y+22);g.lineTo(64,y-14);g.lineTo(100,y+22);g.stroke();}});
    const arr=[],dots=[];for(let u=.12;u<.97;u+=.035){const b=zb(Z,u*Z.len),inHull=(u>.2&&u<.45)||(u>.45&&u<.7),fy=inHull?b.y+FL+.06:Math.max(terrainAt(b.x,b.z)+.15,b.y-Z.ry-1.2);
      arr.push([b.x,fy,b.z,b.h,3.2,1,3.2]);for(const sx of [-1,1])dots.push(b.x+b.nx*sx*(Z.r+.8),b.y-Z.ry+.6,b.z+b.nz*sx*(Z.r+.8));}
    const am=new THREE.MeshBasicMaterial({map:arrT,color:0x6ff4ff,transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
    inst(new THREE.PlaneGeometry(1,1).rotateX(-PI_/2),am,arr,{shadow:false,ro:3});glowPoints(dots,0x7ff8ff,1.6);
    // a ring of lanterns round the torn stern (the way in) and round the torn bow (the way out)
    for(const u of [.215,.685]){const b=zb(Z,u*Z.len),ring=[];for(let k=0;k<14;k++){const a=k/14*2*PI_,x=Math.cos(a)*(Z.r+1.6),y=Math.sin(a)*(Z.ry+1.8);ring.push(b.x+b.nx*x,b.y+y,b.z+b.nz*x);}glowPoints(ring,0xffc46a,2.4);}}
  // the torn-off bow lies on the sea floor beside the way out
  {const b=zb(Z,.74*Z.len),x=-(Z.r+16);const bow=new THREE.Group();bow.position.set(b.x+b.nx*x,b.y-2,b.z+b.nz*x);bow.rotation.set(.1,b.h+.9,.35);
    const bs=new THREE.Shape();bs.moveTo(-8,0);bs.quadraticCurveTo(-7,-5,0,-5.5);bs.quadraticCurveTo(7,-5,8,0);bs.lineTo(8,6);bs.lineTo(-8,6);bs.lineTo(-8,0);
    const bg=new THREE.ExtrudeGeometry(bs,{depth:16,bevelEnabled:false,steps:6});const bp=bg.attributes.position;for(let k=0;k<bp.count;k++){const z=bp.getZ(k),f=1-Math.pow(z/16,1.6)*.95;bp.setX(k,bp.getX(k)*f);bp.setY(k,bp.getY(k)+Math.pow(z/16,2)*2.5);}bg.computeVertexNormals();
    bow.add(new THREE.Mesh(bg,rustOut));const anc=new THREE.Mesh(new THREE.TorusGeometry(1.2,.25,6,12,PI_),dark);anc.position.set(4,1,10);bow.add(anc);bow.traverse(m=>{if(m.isMesh)m.userData.camBlock=true;});keep(bow);world.add(bow);}
  // lanterns: placed in world space (they swing a little, glow and light the floor)
  const lv=new THREE.Vector3();
  for(const [g,lp,kind] of fixtures){g.updateMatrixWorld(true);lv.copy(lp).applyMatrix4(g.matrixWorld);lamps.push({x:lv.x,y:lv.y,z:lv.z,ph:rnd()*6,wall:kind==='wall'});}
  const lg=mergeGeoList([new THREE.CylinderGeometry(.22,.28,.55,8),new THREE.ConeGeometry(.3,.25,8).translate(0,.4,0),new THREE.TorusGeometry(.15,.03,4,8).translate(0,.6,0)]);
  const li=new THREE.InstancedMesh(lg,lampM,lamps.length);li.frustumCulled=false;world.add(li);
  const gp=new Float32Array(lamps.length*3);lamps.forEach((l,k)=>gp.set([l.x,l.y,l.z],k*3));
  const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.BufferAttribute(gp,3));
  const gm=new THREE.PointsMaterial({map:atex(A('glow.png')),size:6,color:0xffb860,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:true,opacity:.9});
  const gl=new THREE.Points(gg,gm);gl.frustumCulled=false;gl.renderOrder=4;world.add(gl);C.wreckGlow=gl;
  C.wreck.lamps={L:lamps,li,gp,gg,o:new THREE.Object3D()};
  // warm pools on the floor under the lanterns
  const pm=new THREE.MeshBasicMaterial({map:atex(A('pool.png'),{srgb:false}),color:0xffa850,transparent:true,opacity:.35,blending:THREE.AdditiveBlending,depthWrite:false});
  const pools=lamps.filter(l=>!l.wall).map(l=>[l.x,l.y-(DK-FL)+1.15,l.z,0,6,1,6]);inst(new THREE.PlaneGeometry(1,1).rotateX(-PI_/2),pm,pools,{shadow:false,ro:3});
  // cargo spilled on the sea floor around the wreck
  const spill=[];for(let q=0;q<16;q++){const u=.15+rnd()*.6,b=zb(Z,u*Z.len),s2=rnd()<.5?-1:1,x=s2*(Wi+3+rnd()*14);const px=b.x+b.nx*x,pz=b.z+b.nz*x;spill.push([px,terrainAt(px,pz)+1.1,pz,rnd()*3,2.44,2.6,6,r2(.3),r2(.4),[0x2f6fa8,0x8a2b22,0xc6541b,0x2e6b3f,0xd6a21c][q%5]]);}
  inst(new THREE.BoxGeometry(1,1,1),S({map:atex('docks/container_color.jpg'),roughness:.8,metalness:.2,color:0x9aa0a0}),spill);}
function swingWreck(t){const W=C.wreck&&C.wreck.lamps;if(!W||!W.li.visible)return;const o=W.o;
  W.L.forEach((l,k)=>{const a=l.wall?0:Math.sin(t*.9+l.ph)*.12;o.position.set(l.x,l.y,l.z);o.rotation.set(a,0,a*.6);o.updateMatrix();W.li.setMatrixAt(k,o.matrix);W.gp[k*3]=l.x+Math.sin(a)*.4;W.gp[k*3+2]=l.z;});
  W.li.instanceMatrix.needsUpdate=true;W.gg.attributes.position.needsUpdate=true;}

/* ---------- the sea floor along the dive: kelp forests, rocks, fish schools, glowing plankton ---------- */
function seabed(){const Z=ZONES.find(z=>!z.air);if(!Z)return;
  const kt=atex('reef/kelp.png'),km=S({map:kt,alphaTest:.4,side:THREE.DoubleSide,roughness:.75,color:0x5a7a4a,emissive:0x061008});
  km.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float h=uv.y;transformed.x+=sin(uT*1.1+ip.x*.2+h*2.4)*.6*h*h;transformed.z+=cos(uT*.8+ip.z*.17+h*1.9)*.5*h*h;`);};km.customProgramCacheKey=()=>'stormKelp';
  const kg=mergeGeoList([new THREE.PlaneGeometry(2.2,1,1,8).translate(0,.5,0),new THREE.PlaneGeometry(2.2,1,1,8).translate(0,.5,0).rotateY(PI_/2)]);
  const kl=[],rk=[];
  for(let q=0;q<260;q++){const u=rnd(),b=zb(Z,u*Z.len),s2=rnd()<.5?-1:1,x=s2*(Z.r+5+rnd()*26);const px=b.x+b.nx*x,pz=b.z+b.nz*x,y=terrainAt(px,pz);if(y>-3)continue;
    kl.push([px,y-.2,pz,rnd()*6,1+rnd()*.6,Math.min(-y-1.5,5+rnd()*6),1]);}
  for(const k of Z.kelp)for(let q=0;q<14;q++){const b=zb(Z,k.j+r2(k.r/SPACING)),x=k.x+r2(k.r*.9),px=b.x+b.nx*x,pz=b.z+b.nz*x,y=terrainAt(px,pz);kl.push([px,y-.2,pz,rnd()*6,1.2,Math.min(-y-1.5,8+rnd()*3),1]);}
  inst(kg,km,kl,{shadow:false});
  for(let q=0;q<60;q++){const u=rnd(),b=zb(Z,u*Z.len),s2=rnd()<.5?-1:1,x=s2*(Z.r+4+rnd()*22);const px=b.x+b.nx*x,pz=b.z+b.nz*x,sc=1+rnd()*2.5;rk.push([px,terrainAt(px,pz)+.2,pz,rnd()*6,sc,sc*.7,sc]);}
  inst(lumpy(new THREE.DodecahedronGeometry(1.2,1),.2,1.5),S({map:atex(A('rock_color.jpg')),roughness:.8,color:0x4a5a5c}),rk);
  // fish schools: silver fish circling the wreck, some swimming right through the hold
  const fg=(()=>{const body=new THREE.SphereGeometry(.5,10,8);body.scale(.3,.5,1.1);const tl=new THREE.BufferGeometry();tl.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.45,0,.35,-1,0,-.35,-1],3));tl.computeVertexNormals();
    return mergeGeoList([body,tl]);})();
  const fm=S({color:0xb8c4cc,roughness:.3,metalness:.6,side:THREE.DoubleSide,emissive:0x0a1418});
  fm.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);transformed.x+=sin(uT*11.0+ip.x*1.7+ip.y*2.3)*.16*clamp(-position.z,0.0,1.2);`);};fm.customProgramCacheKey=()=>'stormFish';
  const schools=[];let nf=0;for(let k=0;k<7;k++){const u=.1+k*.13,b=zb(Z,u*Z.len),n=24+Math.floor(rnd()*22),side=k%3===1?0:(k%2?1:-1);
    schools.push({cx:b.x+b.nx*side*(Z.r+8),cz:b.z+b.nz*side*(Z.r+8),cy:b.y+(side?0:3.2),R:side?7+rnd()*6:Z.r+5,w:(.25+rnd()*.2)*(rnd()<.5?1:-1),ph:rnd()*6,n,first:nf,sz:.5+rnd()*.5,
      offs:Array.from({length:n},()=>[r2(2.5),r2(1.2),r2(3),rnd()*6])});nf+=n;}
  const fi=new THREE.InstancedMesh(fg,fm,nf);fi.frustumCulled=false;world.add(fi);C.fish={schools,fi,o:new THREE.Object3D()};
  // glowing plankton drifting round the camera when under water
  const pp=[];for(let k=0;k<1400;k++)pp.push(r2(30),r2(30),r2(30));const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));
  const camU={value:new THREE.Vector3()};const pmm=new THREE.PointsMaterial({map:atex(A('glow.png')),size:.35,color:0x9ff8ff,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending});
  pmm.onBeforeCompile=sh=>{sh.uniforms.uCam=camU;sh.vertexShader=sh.vertexShader.replace('void main() {','uniform vec3 uCam;\nvoid main() {').replace('#include <begin_vertex>','#include <begin_vertex>\n  transformed=mod(transformed-uCam+30.0,60.0)-30.0+uCam;transformed.y=min(transformed.y,-.6);');};pmm.customProgramCacheKey=()=>'stormPlank';
  const sp=new THREE.Points(pg,pmm);sp.frustumCulled=false;sp.onBeforeRender=(r,s_,cam)=>camU.value.copy(cam.position);world.add(sp);C.plankton=sp;}
function swimFish(t){const F=C.fish;if(!F||!F.fi.visible)return;const o=F.o;
  for(const sc of F.schools){const a=sc.ph+t*sc.w,cx=sc.cx+Math.cos(a)*sc.R,cz=sc.cz+Math.sin(a)*sc.R,cy=sc.cy+Math.sin(t*.4+sc.ph)*1.2,yaw=Math.atan2(-Math.sin(a)*Math.sign(sc.w),Math.cos(a)*Math.sign(sc.w)),c=Math.cos(yaw),s_=Math.sin(yaw);
    for(let q=0;q<sc.n;q++){const f=sc.offs[q],ox=f[0]+Math.sin(t*.9+f[3])*.4,oz=f[2]+Math.cos(t*.7+f[3])*.4;o.position.set(cx+ox*c+oz*s_,cy+f[1]+Math.sin(t*1.3+f[3])*.3,cz-ox*s_+oz*c);
      o.rotation.set(0,yaw+Math.sin(t*2+f[3])*.1,0);o.scale.setScalar(sc.sz);o.updateMatrix();F.fi.setMatrixAt(sc.first+q,o.matrix);}}
  F.fi.instanceMatrix.needsUpdate=true;}

/* ---------- the whale: it crosses the way out of the wreck now and then (a bump and a slow-down, never a crash) ---------- */
function whale(){const Z=ZONES.find(z=>!z.air);if(!Z)return;
  const prof=[[0,-7.5],[.5,-6.6],[1.1,-5],[1.7,-2.5],[2.1,0],[2.2,2],[2.0,4],[1.5,5.6],[.8,6.6],[0,7]].map(([r,z])=>new THREE.Vector2(r,z));
  const body=new THREE.LatheGeometry(prof,18);body.rotateX(PI_/2);body.scale(1,.85,-1);   // long axis along z (head at +z)
  const fl=new THREE.Shape();fl.moveTo(0,0);fl.quadraticCurveTo(2.2,-.6,3.6,-1.6);fl.quadraticCurveTo(2.4,.2,0,.9);fl.lineTo(0,0);
  const flu=new THREE.ShapeGeometry(fl);flu.rotateX(-PI_/2);const flu2=flu.clone().scale(-1,1,1);flu.translate(0,0,-7.4);flu2.translate(0,0,-7.4);
  const fin=new THREE.ShapeGeometry((()=>{const s_=new THREE.Shape();s_.moveTo(0,0);s_.quadraticCurveTo(2.5,-1,4.2,-2.6);s_.quadraticCurveTo(2,0,0,1.2);s_.lineTo(0,0);return s_;})());fin.rotateX(-PI_/2);
  const finL=fin.clone().rotateZ(-.35).translate(1.8,-.9,2.4),finR=fin.clone().scale(-1,1,1).rotateZ(.35).translate(-1.8,-.9,2.4);
  const g=mergeGeoList([body,flu,flu2,finL,finR]);const pa=g.attributes.position,col=[];for(let k=0;k<pa.count;k++){const y=pa.getY(k);const t=Math.max(0,Math.min(1,(y+.6)/1.2));col.push(.55-.35*t,.6-.37*t,.66-.38*t);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
  const m=S({vertexColors:true,roughness:.55,metalness:.1,side:THREE.DoubleSide,emissive:0x0a3040});m.fog=false;   // no fog: you see its glowing shape from far away
  m.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float tz=clamp(-position.z/7.5,0.0,1.0);transformed.y+=sin(uT*1.4-position.z*.25)*tz*tz*1.4;`);
    sh.fragmentShader='uniform float uT;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float rim=pow(1.0-abs(dot(normalize(normal),normalize(vViewPosition))),2.0);totalEmissiveRadiance+=vec3(.25,.85,1.0)*rim*(1.1+.4*sin(uT*2.0));`);};m.customProgramCacheKey=()=>'stormWhale';
  const w=keep(new THREE.Mesh(g,m));w.scale.setScalar(1.25);world.add(w);C.whale=w;
  const b=zb(Z,.79*Z.len);C.whaleB=b;
  // a trail of glowing plankton stirred up behind it
  const tp=new Float32Array(48*3);const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(tp,3));
  const tr=new THREE.Points(tg,new THREE.PointsMaterial({map:atex(A('glow.png')),size:1.6,color:0x7ff8ff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));tr.frustumCulled=false;world.add(tr);
  C.whaleTrail=tr;C.trailP=tp;C.trailK=0;C.trailT=0;
  // warning panels at the way out of the wreck: a whale sign, lit, facing the swimmers
  const wt=ctex('whaleSign',256,128,g=>{g.fillStyle='#062a33';g.fillRect(0,0,256,128);g.strokeStyle='#ffcf4a';g.lineWidth=8;g.strokeRect(6,6,244,116);
    g.fillStyle='#ffcf4a';g.font='900 64px Arial';g.textAlign='center';g.fillText('!',40,90);g.fillStyle='#bff6ff';g.beginPath();g.ellipse(150,66,62,22,0,0,2*PI_);g.fill();g.beginPath();g.moveTo(206,66);g.lineTo(240,44);g.lineTo(232,66);g.lineTo(240,88);g.fill();
    g.fillStyle='#062a33';g.beginPath();g.arc(112,60,4,0,2*PI_);g.fill();});
  const wm=new THREE.MeshBasicMaterial({map:wt,side:THREE.DoubleSide});for(const u of [.6,.7])for(const sx of [-1,1]){const q=zb(Z,u*Z.len),x=sx*(Z.r+2.2),pl=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.6),wm);
    pl.position.set(q.x+q.nx*x,q.y+1.5,q.z+q.nz*x);pl.rotation.y=q.h+PI_;world.add(pl);}}
// the whale's call (a soft falling moan) and a sonar ping for the warning: small synth sounds through the game's own mixer
function whaleSound(kind){const ac_=window.ac,mx=window.master;if(!ac_||!mx||window.muted)return;try{const t0=ac_.currentTime,o=ac_.createOscillator(),g=ac_.createGain(),f=ac_.createBiquadFilter();f.type='lowpass';f.frequency.value=kind==='ping'?2400:700;
  o.type=kind==='ping'?'sine':'triangle';if(kind==='ping'){o.frequency.setValueAtTime(1450,t0);o.frequency.exponentialRampToValueAtTime(1150,t0+.35);g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.12,t0+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+.6);}
  else{o.frequency.setValueAtTime(320,t0);o.frequency.exponentialRampToValueAtTime(150,t0+1.7);g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.16,t0+.3);g.gain.exponentialRampToValueAtTime(.0001,t0+1.9);}
  o.connect(f);f.connect(g);g.connect(mx);o.start(t0);o.stop(t0+2);}catch(e){}}
function whaleTick(dt){if(!C.whale)return;const w=C.whale.position;
  // plankton trail: drop a dot behind it every few frames
  C.trailT-=dt;if(C.trailT<=0&&C.whaleTrail.visible){C.trailT=.06;const k=C.trailK++%48;C.trailP[k*3]=w.x+r2(1.2);C.trailP[k*3+1]=w.y+r2(1.2);C.trailP[k*3+2]=w.z+r2(1.2);C.whaleTrail.geometry.attributes.position.needsUpdate=true;}
  const pl=player;if(!pl||state!=='race'||!pl.zone||pl.zone.Z.air)return;const Z=pl.zone.Z,u=((pl.idx-Z.a+N)%N)/Z.len,b=C.whaleB;
  const lat=(w.x-b.x)*b.nx+(w.z-b.z)*b.nz,soon=whalePath(clock()+2.2),lat2=(soon.x-b.x)*b.nx+(soon.z-b.z)*b.nz;
  if(u>.45&&u<.76&&(Math.abs(lat)<34||Math.abs(lat2)<16)&&!(C.whaleWarn>raceT)){C.whaleWarn=raceT+7;flash('🐋 Whale ahead!','blue');whaleSound('ping');setTimeout(()=>whaleSound('call'),350);}}
function whalePath(t){const o=_wp,b=C&&C.whaleB;if(!b){o.x=0;o.y=-60;o.z=0;return o;}
  const per=20,f=((t/per)%1+1)%1,dir=Math.floor(t/per)%2?1:-1,lat=dir*(-48+96*f);
  o.x=b.x+b.nx*lat+Math.sin(t*.3)*3*Math.cos(b.h);o.y=b.y+1.2+Math.sin(t*.5)*1.4;o.z=b.z+b.nz*lat-Math.sin(t*.3)*3*Math.sin(b.h);o.dir=dir;return o;}
const _wp={x:0,y:-60,z:0,dir:1};
function moveWhale(t){if(!C.whale||V2())return;const q=whalePath(clock()),b=C.whaleB;C.whale.position.set(q.x,q.y,q.z);C.whale.rotation.set(Math.sin(t*.5)*.08,Math.atan2(b.nx*q.dir,b.nz*q.dir),Math.sin(t*.3)*.1);
  if(V2()||state!=='race')return;
  for(const k of karts){if(!k.mine||!k.zone||k.zone.Z.air||k.done)continue;const d=Math.hypot(k.pos.x-q.x,k.pos.y-q.y,k.pos.z-q.z);
    if(d<6.5&&!(k.whaleCool>raceT)){k.whaleCool=raceT+2;k.speed*=.62;if(k===player){flash('Whale!','blue');sfx.thud&&sfx.thud(.3);}}}}
/* ---------- the oil docks: a concrete quay, boats rocking at their ropes, sheds, a fish market, containers, oil drums ---------- */
const BOX_COLS=[0x2f6fa8,0x8a2b22,0xc6541b,0x2e6b3f,0x7d8288,0xd8d6cf,0xd6a21c,0x1f3554,0x2a7f86,0x9b3a2f];
function docks(){const st=SECT,i0=st.docks0,i1=st.docks1,len=(i1-i0+N)%N,ss=seaSide((i0+(len>>1))%N);
  const conc=S({map:atex('docks/ground_color.jpg'),normalMap:atex('docks/ground_normal.jpg',{srgb:false}),roughness:.45,color:0x8c8a86,envMapIntensity:1.3});
  conc.onBeforeCompile=sh=>{injectWorldPos(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`vec4 texelColor=mapTexelToLinear(texture2D(map,vWP.xz*.12));diffuseColor*=texelColor;
    vec2 slab=abs(fract(vWP.xz/8.0)-.5);diffuseColor.rgb*=1.0-.3*smoothstep(.485,.5,max(slab.x,slab.y));`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float pd=sin(vWP.x*.21+1.3)*sin(vWP.z*.27)+.5*sin(vWP.x*.6-vWP.z*.4);roughnessFactor=mix(roughnessFactor,.08,smoothstep(.55,.9,pd));diffuseColor.rgb*=1.0-.35*smoothstep(.55,.9,pd);`);};conc.customProgramCacheKey=()=>'stormConc';
  // the quay apron (a concrete deck over the ground) and the quay wall down into the water
  const qz=-50,x0=-166,x1=53;
  const ap=new THREE.PlaneGeometry(x1-x0,48).rotateX(-PI_/2);ap.translate((x0+x1)/2,1.36,qz+24);addMesh(ap,conc,{shadow:false});
  const qw=new THREE.PlaneGeometry(x1-x0,5.2);qw.translate((x0+x1)/2,-1.25,qz);const qwM=S({map:atex('docks/ground_color.jpg',{rep:[40,1.4]}),color:0x6a6864,roughness:.9});addMesh(qw,qwM);
  inst(new THREE.BoxGeometry(1,1,1),S({color:0xb9b6ae,roughness:.8}),[[(x0+x1)/2,1.42,qz+.35,0,x1-x0,.18,.8]]);
  const fend=[],boll=[],lad=[];for(let x=x0+4;x<x1-2;x+=7){fend.push([x,-.2,qz-.3,0,1.2,2.2,.5]);if((x-x0)%14<7){const b=[x,1.75,qz+1.4];if(clearOf(b[0],b[2],HW+1.2)){boll.push([b[0],b[1],b[2],0,1,1,1]);colliders.push({x:b[0],z:b[2],r:.45});}}if((x-x0)%35<7)lad.push([x+2,-.3,qz-.08,0,.7,4.2,.1]);}
  inst(new THREE.BoxGeometry(1,1,1),S({color:0x141414,roughness:.85}),fend);inst(new THREE.CylinderGeometry(.3,.36,.75,12),S({color:0x2b2f33,roughness:.4,metalness:.6}),boll);
  inst(new THREE.BoxGeometry(1,1,1),S({color:0xc9b02a,roughness:.5,metalness:.6}),lad);
  // fishing boats moored along the quay: they rock in the waves, their cabins lit, ropes to the bollards
  C.boats=[];const hullM=[0x2a4a6a,0x8a2a22,0x2e5a3a,0xd8d2c4,0x1f2f4a].map(c=>S({color:c,roughness:.55,metalness:.1}));
  const deckM=S({map:atex('j_planks_color.jpg'),color:0x9a8a72,roughness:.8}),white=S({color:0xe8e8e2,roughness:.6}),winM=S({color:0x222,emissive:0xffd08a,emissiveIntensity:1.8});
  const tyreM=S({color:0x151515,roughness:.9}),ropeM=S({color:0xc8b48a,roughness:.9});
  const hullG=(L,B)=>{const s_=new THREE.Shape();s_.moveTo(-B/2,1.6);s_.lineTo(-B/2,.4);s_.quadraticCurveTo(-B/2,-.9,0,-1.2);s_.quadraticCurveTo(B/2,-.9,B/2,.4);s_.lineTo(B/2,1.6);s_.lineTo(-B/2,1.6);
    const g=new THREE.ExtrudeGeometry(s_,{depth:L,bevelEnabled:false,steps:8});g.translate(0,0,-L/2);const pa=g.attributes.position;
    for(let k=0;k<pa.count;k++){const z=pa.getZ(k)/(L/2);if(z>.35){const f=1-Math.pow((z-.35)/.65,1.5)*.92;pa.setX(k,pa.getX(k)*f);pa.setY(k,pa.getY(k)+Math.pow((z-.35)/.65,2)*.8);}}g.computeVertexNormals();return g;};
  // (all boats are instanced: one draw per part; frame() moves the parts with each boat)
  const H0=hullG(12,4),boats=[],M4=THREE.Matrix4,parts={hull:[],deck:[],cab:[],win:[],mast:[],ml:[],tyre:[]},mk=(px,py,pz,ry,sx,sy,sz)=>new M4().compose(new THREE.Vector3(px,py,pz),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,0)),new THREE.Vector3(sx,sy,sz));
  const hullCols=[0x2a4a6a,0x8a2a22,0x2e5a3a,0xd8d2c4,0x1f2f4a];
  for(let k=0,x=x0+14;x<x1-10;k++,x+=17+rnd()*10){const L=10+rnd()*6,B=3.6+rnd()*.8,bz=qz-B/2-.9,bi=boats.length;
    boats.push({x,z:bz,ph:rnd()*6,yaw:PI_/2+r2(.05),m:new M4(),col:hullCols[k%5]});
    parts.hull.push([bi,mk(0,0,0,0,B/4,1,L/12)]);parts.deck.push([bi,mk(0,1.45,0,0,B-.3,.1,L*.8)]);parts.cab.push([bi,mk(0,2.5,-L*.12,0,B*.7,2,2.6)]);
    for(const sx of [-1,1])parts.win.push([bi,mk(sx*(B*.35+.01),2.9,-L*.12,sx*PI_/2,1.6,.6,1)]);parts.win.push([bi,mk(0,2.9,-L*.12+1.31,0,B*.6,.6,1)]);
    parts.mast.push([bi,mk(0,4.8,L*.1,0,1,6,1)]);parts.ml.push([bi,mk(0,7.9,L*.1,0,1,1,1)]);
    for(const sx of [-1,1])for(const z of [-L*.25,L*.1])parts.tyre.push([bi,mk(sx*(B/2+.1),1.1,z,PI_/2,1,1,1)]);
    for(const e of [-1,1]){const a=new THREE.Vector3(x+e*L*.38,1.6,bz+.6),b=new THREE.Vector3(x+e*(L*.38+2),1.6,qz+1.2),m=a.clone().lerp(b,.5);m.y-=.4;
      (C.ropes||(C.ropes=[])).push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,m,b),6,.05,4,false));}}
  if(C.ropes)addMesh(mergeGeoList(C.ropes),ropeM,{shadow:false});
  const mkI=(geo,mat,list)=>{const im=new THREE.InstancedMesh(geo,mat,list.length);im.frustumCulled=false;world.add(im);return {im,list};};
  const BI=[mkI(H0,S({roughness:.55,metalness:.1}),parts.hull),mkI(new THREE.BoxGeometry(1,1,1),deckM,parts.deck),mkI(new THREE.BoxGeometry(1,1,1),white,parts.cab),mkI(new THREE.PlaneGeometry(1,1),winM,parts.win),
    mkI(new THREE.CylinderGeometry(.07,.09,1,6),white,parts.mast),mkI(new THREE.SphereGeometry(.18,8,6),new THREE.MeshBasicMaterial({color:0xfff2d0}),parts.ml),mkI(new THREE.TorusGeometry(.35,.15,6,10),tyreM,parts.tyre)];
  {const c=new THREE.Color();parts.hull.forEach(([bi],k)=>BI[0].im.setColorAt(k,c.setHex(boats[bi].col).convertSRGBToLinear()));}
  C.boats={boats,BI,m:new M4(),q:new THREE.Quaternion(),e:new THREE.Euler(),v:new THREE.Vector3(),one:new THREE.Vector3(1,1,1)};
  // inland side: sheds, a fish market, container stacks, drums, crates, nets and lobster pots, forklifts
  const sideL=-ss;const put=C.put=[];const free=(x,z,r)=>clearOf(x,z,HW+r)&&put.every(q=>Math.hypot(q[0]-x,q[1]-z)>q[2]+r)&&seaD(x,z)<-2;
  const shedM=S({map:atex('docks/shed_color.jpg',{rep:[8,2]}),normalMap:atex('docks/shed_normal.jpg',{rep:[8,2],srgb:false}),roughness:.55,metalness:.15,color:0xc8d0d8,emissive:0x1a2028});
  const redM=S({map:atex('docks/redshed_color.jpg',{rep:[8,2]}),roughness:.6,metalness:.1,color:0xe0b0a0,emissive:0x201010});
  const doorLit=S({color:0x111,emissive:0xffd9a0,emissiveIntensity:.55});const sheds=[];
  for(const [u,w,d,h,red,far=0] of [[.12,34,18,10,0],[.42,26,16,9,1],[.78,30,18,11,0],[.27,28,14,8,1,24],[.6,32,16,10,0,26],[.92,24,14,8,1,22]]){const i=(i0+Math.round(len*u))%N,p=at(i,sideL*(HW+4+far+d/2));if(!free(p[0],p[2],d/2+1))continue;
    put.push([p[0],p[2],Math.max(w,d)/2]);const g=new THREE.Group();g.position.set(p[0],1.36,p[2]);g.rotation.y=HEAD[i]+PI_/2;world.add(g);
    const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),red?redM:shedM);b.position.y=h/2;g.add(b);const rf=new THREE.Mesh(new THREE.BoxGeometry(w+1,.5,d+1.4),S({color:0x4a5056,roughness:.5,metalness:.6}));rf.position.y=h+.25;g.add(rf);
    const fz=sideL*-1*(d/2+.03);   // the side facing the road
    const dm=new THREE.Mesh(new THREE.PlaneGeometry(7,6),doorLit);dm.position.set(-w*.2,3,0);dm.rotation.y=0;g.add(dm);dm.position.x=0;dm.position.z=0;
    // the open, lit door on the road side
    const door=new THREE.Mesh(new THREE.PlaneGeometry(7,5.5),doorLit);door.position.set(-w*.18,2.75,-sideL*(d/2+.04));door.rotation.y=sideL>0?PI_:0;g.add(door);g.remove(dm);
    const shut=new THREE.Mesh(new THREE.PlaneGeometry(6,5),S({color:0x6a7078,roughness:.5,metalness:.6}));shut.position.set(w*.22,2.5,-sideL*(d/2+.04));shut.rotation.y=sideL>0?PI_:0;g.add(shut);
    const wl=new THREE.Mesh(new THREE.BoxGeometry(.5,.3,.4),S({color:0x222,emissive:0xfff0d0,emissiveIntensity:2.5}));wl.position.set(-w*.18,6.3,-sideL*(d/2+.3));g.add(wl);
    const wt=ctex('t9',256,32,c=>{c.fillStyle='#000';c.fillRect(0,0,256,32);for(let k=0;k<8;k++){c.fillStyle=k%3?'#ffd9a0':'#3a3020';c.fillRect(6+k*32,6,24,20);}});
    const ws=new THREE.Mesh(new THREE.PlaneGeometry(w*.9,1.1),S({map:wt,emissiveMap:wt,emissive:0xffffff,emissiveIntensity:1.3,color:0x333}));ws.position.set(0,h-2,-sideL*(d/2+.05));ws.rotation.y=sideL>0?PI_:0;g.add(ws);
    g.updateMatrixWorld(true);const lv=new THREE.Vector3(-w*.18,6.3,-sideL*(d/2+.6)).applyMatrix4(g.matrixWorld);glowPoints([lv.x,lv.y,lv.z],0xfff0d0,5);
    const pp=new THREE.Vector3(-w*.18,0,-sideL*(d/2+5)).applyMatrix4(g.matrixWorld);(C.shedPools||(C.shedPools=[])).push([pp.x,1.45,pp.z,HEAD[i],12,1,9]);
    sheds.push({g,w,d,h,i});colliders.push({x:p[0],z:p[2],r:Math.min(w,d)/2});}
  C.sheds=sheds;
  // containers stacked in rows
  const cont=[];for(let q=0;q<200&&cont.length<90;q++){const u=rnd(),i=(i0+Math.round(len*u))%N,dd=HW+6+rnd()*40,p=at(i,sideL*dd);if(!free(p[0],p[2],7))continue;put.push([p[0],p[2],6.5]);
    const n=1+Math.floor(rnd()*3);for(let k=0;k<n;k++)cont.push([p[0],1.36+1.3+k*2.6,p[2],HEAD[i]+(rnd()<.5?0:PI_/2)+r2(.05),2.44,2.6,6.06,0,0,BOX_COLS[Math.floor(rnd()*BOX_COLS.length)]]);colliders.push({x:p[0],z:p[2],r:3});}
  inst(new THREE.BoxGeometry(1,1,1),S({map:atex('docks/container_color.jpg'),normalMap:atex('docks/container_normal.jpg',{srgb:false}),roughness:.55,metalness:.3}),cont,{shadow:true});
  // oil drums, crates, pallets, lobster pots, nets: in little clusters close to the road (they make the speed felt)
  const drums=[],crates=[],pots=[],nets=[];
  for(let i=i0;i!==i1;i=(i+1)%N){if(i%6)continue;const sd2=rnd()<.75?sideL:-sideL,d=HW+2.2+rnd()*3,p=at(i,sd2*d);if(!clearOf(p[0],p[2],HW+1.6)||seaD(p[0],p[2])>-1.2||put.some(q=>Math.hypot(q[0]-p[0],q[1]-p[2])<q[2]+1))continue;
    const r=rnd();if(r<.4){for(let k=0;k<1+Math.floor(rnd()*4);k++)drums.push([p[0]+r2(1.2),1.36+.45,p[2]+r2(1.2),rnd()*6,1,1,1,0,0,[0x2a5a8a,0xb03a22,0x2e6b3f,0xc9a227,0x333333][Math.floor(rnd()*5)]]);}
    else if(r<.7){for(let k=0;k<2+Math.floor(rnd()*3);k++)crates.push([p[0]+r2(1.4),1.36+.45+(k>2?.9:0),p[2]+r2(1.4),rnd()*3,1,.9,1]);}
    else if(r<.85){for(let k=0;k<3;k++)pots.push([p[0]+r2(1.2),1.36+.35+(k==2?.7:0),p[2]+r2(1.2),rnd()*3,1,1,1]);}
    else nets.push([p[0],1.36+.25,p[2],rnd()*6,2.2,.5,1.6]);}
  inst(new THREE.CylinderGeometry(.3,.3,.9,12),S({roughness:.45,metalness:.5,color:0xffffff}),drums);
  inst(new THREE.BoxGeometry(1,1,1),S({map:atex('j_planks_color.jpg'),color:0xa08a6a,roughness:.85}),crates);
  inst(new THREE.CylinderGeometry(.45,.5,.7,8,1,true),S({color:0x3a5a3a,roughness:.8,wireframe:true}),pots,{shadow:false});
  inst(lumpy(new THREE.SphereGeometry(.6,10,6),.25,3),S({color:0x2f4a5a,roughness:.95}),nets);
  // oil patches on the road (shiny with a rainbow sheen)
  const oilM=S({color:0x050608,roughness:.05,metalness:.9,transparent:true,opacity:.85,alphaMap:atex(A('pool.png'),{srgb:false}),depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,envMapIntensity:2.2});
  oilM.onBeforeCompile=sh=>{injectWorldPos(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    vec3 vd=normalize(cameraPosition-vWP);float an=dot(vd,vec3(0.0,1.0,0.0))*6.0+vWP.x*.9+vWP.z*.7;totalEmissiveRadiance+=(.5+.5*cos(an+vec3(0.0,2.1,4.2)))*.12;`);};oilM.customProgramCacheKey=()=>'stormOil';
  const op=[];for(const sf of SURF)if(sf.type==='oil')for(const [u,x,r] of sf.patches){const i=Math.round(u*N)%N,p=at(i,x);op.push([p[0],p[1]+.04,p[2],rnd()*6,r*2.4,1,r*2.4]);}
  inst(new THREE.PlaneGeometry(1,1).rotateX(-PI_/2),oilM,op,{shadow:false,ro:2});
  // floodlight towers
  const poles=[],heads=[],pools=[],glow=[];for(let k=0;k<6;k++){const i=(i0+Math.round(len*(.08+k*.17)))%N,p=at(i,sideL*(HW+3));if(!clearOf(p[0],p[2],HW+1.5))continue;
    poles.push([p[0],1.36+8,p[2],0,1,16,1]);heads.push([p[0],17.5,p[2],HEAD[i],2.6,.8,1.2]);glow.push(p[0],17.2,p[2]);const pp=at(i,-sideL*1);pools.push([pp[0],P[i].y+.05,pp[2],HEAD[i],20,1,16]);colliders.push({x:p[0],z:p[2],r:.5});}
  inst(new THREE.CylinderGeometry(.22,.3,1,8),S({color:0x8a9096,roughness:.4,metalness:.8}),poles);inst(new THREE.BoxGeometry(1,1,1),S({color:0x222,emissive:0xfff4dc,emissiveIntensity:2.2}),heads);
  const pm=new THREE.MeshBasicMaterial({map:atex(A('pool.png'),{srgb:false}),color:0xdde8ff,transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
  inst(new THREE.PlaneGeometry(1,1).rotateX(-PI_/2),pm,pools,{shadow:false,ro:3});
  glowPoints(glow,0xeef4ff,9);if(C.shedPools){const pw=pm.clone();pw.color.setHex(0xffd9a0);inst(new THREE.PlaneGeometry(1,1).rotateX(-PI_/2),pw,C.shedPools,{shadow:false,ro:3});}
  // the fish market: striped awnings, crates of fish on ice, strings of bulbs
  {const i=(i0+Math.round(len*.6))%N,p=at(i,sideL*(HW+3.4));if(clearOf(p[0],p[2],HW+1.5)){put.push([p[0],p[2],6]);const g=new THREE.Group();g.position.set(p[0],1.36,p[2]);g.rotation.y=HEAD[i]+PI_/2;world.add(g);
    const aw=ctex('t10',128,64,c=>{for(let k=0;k<8;k++){c.fillStyle=k%2?'#f2f2ee':'#2a6ab0';c.fillRect(k*16,0,16,64);}});
    for(let k=-1;k<=1;k++){const tbl=new THREE.Mesh(new THREE.BoxGeometry(3.2,.9,1.6),S({map:atex('j_planks_color.jpg'),roughness:.8}));tbl.position.set(k*3.6,.45,0);g.add(tbl);
      const ice=new THREE.Mesh(new THREE.BoxGeometry(3,.12,1.4),S({color:0xdfeef4,roughness:.2,emissive:0x203038}));ice.position.set(k*3.6,.95,0);g.add(ice);
      const a=new THREE.Mesh(new THREE.PlaneGeometry(3.6,2.4),S({map:aw,side:THREE.DoubleSide,roughness:.7}));a.position.set(k*3.6,2.9,-.6*sideL);a.rotation.x=sideL*.6;g.add(a);
      for(const sx of [-1.6,1.6]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,2.6,6),S({color:0x888,metalness:.7,roughness:.4}));pole.position.set(k*3.6+sx,1.3,-1.2*sideL);g.add(pole);}}
    const fishG=new THREE.SphereGeometry(.25,8,6);fishG.scale(.6,.35,1.6);const fl=[];for(let q=0;q<30;q++)fl.push([(Math.floor(q/10)-1)*3.6+r2(1.3),1.06,r2(.55),rnd()*6,1,1,1]);
    const fi=new THREE.InstancedMesh(fishG,S({color:0xaab4bc,metalness:.7,roughness:.25}),fl.length),o=new THREE.Object3D();fl.forEach(([x,y,z,ry],k)=>{o.position.set(x,y,z);o.rotation.set(0,ry,0);o.updateMatrix();fi.setMatrixAt(k,o.matrix);});g.add(fi);
    g.updateMatrixWorld(true);const v=new THREE.Vector3(),bulbs=[];for(let k=0;k<12;k++){v.set(-5.4+k,2.3+Math.sin(k/11*PI_)*-.3,-1.25*sideL);v.applyMatrix4(g.matrixWorld);bulbs.push(v.x,v.y,v.z);}glowPoints(bulbs,0xffd27a,1.6);
    colliders.push({x:p[0],z:p[2],r:4});}}
  // forklifts
  const fkM=S({color:0xe0a81c,roughness:.5,metalness:.3}),fkD=S({color:0x222,roughness:.6,metalness:.5});
  for(let k=0;k<3;k++){const i=(i0+Math.round(len*(.25+k*.25)))%N,p=at(i,sideL*(HW+4.5));if(!free(p[0],p[2],3))continue;put.push([p[0],p[2],2.5]);const g=new THREE.Group();g.position.set(p[0],1.36,p[2]);g.rotation.y=HEAD[i]+rnd()*3;world.add(g);
    const b=new THREE.Mesh(new THREE.BoxGeometry(1.2,1.2,2.2),fkM);b.position.y=.9;g.add(b);const cab=new THREE.Mesh(new THREE.BoxGeometry(1.1,.08,1.3),fkD);cab.position.set(0,2.2,-.2);g.add(cab);
    for(const sx of [-.5,.5]){const post=new THREE.Mesh(new THREE.BoxGeometry(.06,1.3,.06),fkD);post.position.set(sx,1.55,.35);g.add(post);const mast=new THREE.Mesh(new THREE.BoxGeometry(.1,2.6,.1),fkD);mast.position.set(sx*.8,1.3,1.2);g.add(mast);
      const fork=new THREE.Mesh(new THREE.BoxGeometry(.12,.06,1.2),fkD);fork.position.set(sx*.6,.25,1.8);g.add(fork);}
    for(const [x,z] of [[-.6,.7],[.6,.7],[-.6,-.7],[.6,-.7]]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.25,10),fkD);w.rotation.z=PI_/2;w.position.set(x,.3,z);g.add(w);}
    colliders.push({x:p[0],z:p[2],r:1.6});}
  C.dockSide=sideL;}
// glowing dots (lamps) that never move
// glowing dots (lamps) that never move: all collected and drawn as ONE cloud of points at the end
function glowPoints(arr,col,size){if(!arr.length)return;const G=C.glows||(C.glows={p:[],c:[],s:[]}),c=new THREE.Color(col);for(let k=0;k<arr.length;k+=3){G.p.push(arr[k],arr[k+1],arr[k+2]);G.c.push(c.r,c.g,c.b);G.s.push(size);}}
function glowFlush(){const G=C.glows;if(!G||!G.p.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(G.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(G.c,3));g.setAttribute('sz',new THREE.Float32BufferAttribute(G.s,1));
  const m=new THREE.ShaderMaterial({uniforms:{map:{value:atex(A('glow.png'))},uScale:{value:300}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:'attribute float sz;uniform float uScale;varying vec3 vC;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=sz*uScale/max(1.0,-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform sampler2D map;varying vec3 vC;void main(){float t=texture2D(map,gl_PointCoord).r;gl_FragColor=vec4(vC*t,t);}',vertexColors:true});
  const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.renderOrder=4;world.add(pts);C.glowU=m.uniforms.uScale;C.glows=null;}

/* ---------- two jib cranes swing their container loads across the docks road (time it, or squeeze past) ---------- */
function cranes(){C.cranes=[];const craneM=S({color:0xd8a21c,roughness:.45,metalness:.45}),dark=S({color:0x2a2d31,roughness:.6,metalness:.5}),white=S({color:0xe9ecee,roughness:.5,metalness:.3});
  const contM=S({map:atex('docks/container_color.jpg'),normalMap:atex('docks/container_normal.jpg',{srgb:false}),roughness:.6,metalness:.3,color:0x3d78b8});
  const sideL=C.dockSide||-1;
  CRANES.forEach((c,k)=>{const i=Math.round(c.u*N)%N,p=P[i],t=new THREE.Vector3(T[i].x,0,T[i].z).normalize(),n=NR[i].clone(),base=p.clone().addScaledVector(n,sideL*24);base.y=1.36;
    const pivot=p.clone();pivot.y=p.y+c.top;
    const g=new THREE.Group();world.add(g);
    const tower=new THREE.Mesh(new THREE.BoxGeometry(2.2,c.top+3,2.2),craneM);tower.position.set(base.x,base.y+(c.top+3)/2,base.z);g.add(tower);
    // lattice look: dark cross braces up the tower
    for(let y=3;y<c.top;y+=3.2)for(const r of [0,PI_/2]){const br=new THREE.Mesh(new THREE.BoxGeometry(2.9,.12,.12),dark);br.position.set(base.x,base.y+y,base.z);br.rotation.set(0,r,.75);g.add(br);}
    const cab=new THREE.Mesh(new THREE.BoxGeometry(3,2.6,3),white);cab.position.set(base.x,base.y+c.top-1,base.z);g.add(cab);
    const cw=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1),S({color:0x222,emissive:0xffe0a0,emissiveIntensity:1.5}));cw.position.set(base.x-n.x*sideL*1.52,base.y+c.top-.6,base.z-n.z*sideL*1.52);cw.lookAt(p.x,base.y+c.top-.6,p.z);g.add(cw);
    const jl=27+8,jib=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.6,jl),craneM);const mid=base.clone().lerp(new THREE.Vector3(pivot.x,base.y,pivot.z),.5).addScaledVector(n,sideL*-2);
    jib.position.set(mid.x,pivot.y+1.4,mid.z);jib.lookAt(pivot.x,pivot.y+1.4,pivot.z);g.add(jib);
    const back=new THREE.Mesh(new THREE.BoxGeometry(2.4,2.4,4),dark);back.position.copy(base).addScaledVector(n,sideL*5);back.position.y=pivot.y+1;g.add(back);
    const blink=new THREE.Mesh(new THREE.SphereGeometry(.3,8,6),S({color:0x111,emissive:0xff2a1a,emissiveIntensity:3}));blink.position.set(pivot.x,pivot.y+2.4,pivot.z);keep(blink);g.add(blink);
    colliders.push({x:base.x,z:base.z,r:2.2});
    const load=new THREE.Group();const cc=new THREE.Mesh(new THREE.BoxGeometry(2.44,2.6,6.1),contM);load.add(cc);
    const spr=new THREE.Mesh(new THREE.BoxGeometry(2.8,.5,6.6),S({color:0xe8b31c,roughness:.5,metalness:.4}));spr.position.y=1.55;load.add(spr);
    const ll=new THREE.Mesh(new THREE.SphereGeometry(.2,6,4),S({color:0x111,emissive:0xff8a20,emissiveIntensity:3}));ll.position.y=1.9;load.add(ll);
    keep(load);world.add(load);
    const cable=keep(new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,1,6),dark));world.add(cable);
    // yellow and black stripes on the road under the swing
    const strip=ctex('t11',128,32,cx=>{cx.fillStyle='#111';cx.fillRect(0,0,128,32);for(let x=-32;x<160;x+=32){cx.fillStyle='#e8b31c';cx.beginPath();cx.moveTo(x,0);cx.lineTo(x+16,0);cx.lineTo(x+32,32);cx.lineTo(x+16,32);cx.fill();}},4,1);
    for(const d of [-6,6]){const m=new THREE.Mesh(new THREE.PlaneGeometry(2*HW,1.1).rotateX(-PI_/2),S({map:strip,roughness:.5,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));
      m.position.copy(p).addScaledVector(t,d);m.position.y=p.y+.045;m.rotation.y=Math.atan2(t.x,t.z);world.add(m);}
    C.cranes.push({i,pivot,t,n,load,cable,c,blink,qy:new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(t.x,t.z)),_q:new THREE.Quaternion(),_v:new THREE.Vector3(),_d:new THREE.Vector3(),_up:new THREE.Vector3(0,1,0)});});}
// the swinging load: the SAME function for our own animation and for the engine's mover hazard
function craneAngle(k,t){const c=CRANES[k];return c.amp*Math.sin(2*PI_*t/c.period+c.ph);}
function cranePath(k,t){const o=_cp[k],h=C&&C.cranes&&C.cranes[k];if(!h){o.x=0;o.y=-60;o.z=0;return o;}const th=craneAngle(k,t),L=CRANES[k].len;
  o.x=h.pivot.x+h.n.x*Math.sin(th)*L;o.z=h.pivot.z+h.n.z*Math.sin(th)*L;o.y=h.pivot.y-Math.cos(th)*L;
  h._q.setFromAxisAngle(h.t,th).multiply(h.qy);_ce.setFromQuaternion(h._q);o.rx=_ce.x;o.ry=_ce.y;o.rz=_ce.z;o.order='YXZ';o.quat=h._q;return o;}
const _ce=new THREE.Euler(0,0,0,'YXZ');
const _cp=[{x:0,y:-60,z:0},{x:0,y:-60,z:0}];
function moveCranes(t){if(!C.cranes)return;const now=clock(),v2=V2();
  C.cranes.forEach((h,k)=>{let q;if(v2)q=h.load.position;else{q=cranePath(k,now);h.load.position.set(q.x,q.y,q.z);h.load.quaternion.copy(q.quat);}   // V2: the engine moves the load
    const top=h._v.copy(h.load.position);top.y+=1.8;h._d.copy(h.pivot).sub(top);const len=h._d.length();h.cable.position.copy(top).addScaledVector(h._d,.5);h.cable.scale.set(1,len,1);h.cable.quaternion.setFromUnitVectors(h._up,h._d.normalize());
    h.blink.material.emissiveIntensity=(t+k*.5)%1.4<.25?4:.2;
    if(V2()||state!=='race')return;
    const bottom=q.y-1.3-P[h.i].y;if(bottom>1.4)return;
    for(const kk of karts){if(!kk.mine||kk.gone||kk.rail||kk.done||kk.zone)continue;const dx=kk.pos.x-q.x,dz=kk.pos.z-q.z,along=dx*h.t.x+dz*h.t.z,side=dx*h.n.x+dz*h.n.z;
      if(Math.abs(along)<3.05+1.1&&Math.abs(side)<1.22+1.0&&!(kk.hazCool>raceT)){kk.hazCool=raceT+1.5;const sg=side>=0?1:-1;kk.pos.x+=h.n.x*sg*(2.3-Math.abs(side));kk.pos.z+=h.n.z*sg*(2.3-Math.abs(side));kk.bump(h.n.x*sg,h.n.z*sg);kk.speed*=.6;
        if(kk===player){flash('Crane load!','');sfx.thud&&sfx.thud(.3);}}}});}

/* ---------- the old town: houses with lit windows (start, finish and the hairpins), gutters pouring, bunting ---------- */
function facadeMat(){const m=S({map:atex(A('facade.jpg')),roughness:.75,color:0xffffff,envMapIntensity:.8});const mask=atex(A('facade_mask.png'),{srgb:false});
  m.onBeforeCompile=sh=>{sh.uniforms.maskMap={value:mask};sh.uniforms.uT=U.t;
    sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 vWP2;\nvarying vec3 vWN2;\nvoid main() {').replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
  vec4 wp2=vec4(transformed,1.0);vec3 on2=objectNormal;
  #ifdef USE_INSTANCING
  wp2=instanceMatrix*wp2;on2=mat3(instanceMatrix)*on2;
  #endif
  vWP2=(modelMatrix*wp2).xyz;vWN2=normalize(mat3(modelMatrix)*on2);`);
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','uniform sampler2D maskMap;\nuniform float uT;\nvarying vec3 vWP2;\nvarying vec3 vWN2;\nfloat hsh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\nvoid main() {').replace('#include <map_fragment>',`vec3 fn=normalize(vWN2);float glassF=0.0;float litF=0.0;
  if(abs(fn.y)>.5){diffuseColor.rgb*=.3;}
  else{vec2 tg=normalize(vec2(-fn.z,fn.x));float hh=dot(vWP2.xz,tg);vec2 fu=vec2(hh/6.0,(vWP2.y-.3)/6.4);
    vec4 tc=mapTexelToLinear(texture2D(map,fu));diffuseColor.rgb*=tc.rgb;glassF=texture2D(maskMap,fu).r;
    vec2 cell=vec2(floor(hh/3.0),floor((vWP2.y-.3)/3.2));float r=hsh(cell+floor(vWP2.xz/50.0));
    litF=step(.45,r)*(.75+.25*sin(uT*(.5+r)+r*20.0));
    diffuseColor.rgb*=mix(1.0,.55,smoothstep(2.0,0.0,vWP2.y-floor(vWP2.y/40.0)*0.0-0.0)*0.0);
    diffuseColor.rgb*=.62+.12*sin(hh*.7)+.08*sin(vWP2.y*1.3+hh*.2);float gr=fract(fu.y*2.0);diffuseColor.rgb*=1.0-.25*smoothstep(.55,1.0,gr)*(1.0-glassF);}`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  totalEmissiveRadiance+=vec3(1.0,.72,.38)*glassF*litF*1.3+vec3(.05,.07,.1)*glassF*(1.0-litF);`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n  roughnessFactor=mix(roughnessFactor,.08,glassF);');};
  m.customProgramCacheKey=()=>'stormFacade';return m;}
const PLASTER=[0xe8d4b0,0xd9b890,0xb0c4cc,0xe0b4a0,0xe8dcc4,0xa8bca0,0xdcc080,0xc0a8c0,0x9ab0c0,0xe0c8a8];
let HOUSES=[];
function houseRow(iFrom,iTo,sides,step=5){const placed=HOUSES;
  const cnt=(iTo-iFrom+N)%N;for(let j=0;j<cnt;j+=step){const i=(iFrom+j)%N;if(!roadNear(i,4))continue;
    for(const s of sides){if(rnd()<.12)continue;const w=[6,9,9,12,6][Math.floor(rnd()*5)],d=8+rnd()*3,fl=[2,2,3,3,4][Math.floor(rnd()*5)],H=fl*3.2+.3,set=HW+3.4+rnd()*1.5;
      const p=at(i,s*(set+d/2)),h=HEAD[i],c=Math.cos(h),sn=Math.sin(h);
      const corners=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2],[0,0]].map(([a,b])=>[p[0]+T[i].x*a+NR[i].x*b,p[2]+T[i].z*a+NR[i].z*b]);
      if(corners.some(([x,z])=>!clearOf(x,z,HW+2.6)||seaD(x,z)>-2))continue;
      if(placed.some(q=>Math.hypot(q.x-p[0],q.z-p[2])<(q.r+Math.hypot(w,d)/2)*.82))continue;
      const y0=Math.min(...corners.map(([x,z])=>terrainAt(x,z)),P[i].y)-.6;
      placed.push({x:p[0],z:p[2],r:Math.hypot(w,d)/2,w,d,H,fl,y0,h,i,s,top:Math.max(P[i].y-.3,y0+.6)+H,roof:rnd(),shop:rnd()});}}}
function town(){HOUSES=[];const st=SECT;
  houseRow((st.hp2b-6+N)%N,(st.townEnd+20)%N,[1,-1],4);          // the town street: start and finish
  houseRow((st.leg2a+4)%N,(st.hp2-10+N)%N,[1],5);                   // uphill side of the hairpin road
  houseRow((st.hp1b-4+N)%N,(st.leg2a+6)%N,[1],5);
  const walls=[],roofs=[],o=new THREE.Object3D(),col=new THREE.Color();
  for(const q of HOUSES){const base=Math.max(P[q.i].y-.3,q.y0+.6)-.0,hgt=q.top-q.y0;walls.push([q.x,q.y0+hgt/2,q.z,q.h,q.w,hgt,q.d,PLASTER[Math.floor(rnd()*PLASTER.length)]]);
    const rc=[0xd08a70,0xb07a62,0x8a8a96,0xc0907a,0x7a8a9a,0xa86a58][Math.floor(rnd()*6)];
    if(q.roof<.55)roofs.push([q.x,q.top,q.z,q.h,q.w+.6,2.2+rnd()*1.4,q.d+.8,rc]);else if(q.roof<.8)(C.hips||(C.hips=[])).push([q.x,q.top+1.3,q.z,q.h+PI_/4,1,2.6+rnd(),1,0,0,rc,q.w+.8,q.d+.8]);
    else (C.flats||(C.flats=[])).push([q.x,q.top+.3,q.z,q.h,q.d+.3,.6,q.w+.3,0,0,0x5a5a5e]);
    colliders.push({x:q.x,z:q.z,r:Math.min(q.w,q.d)/2});}
  const fm=facadeMat();const wi=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),fm,walls.length);
  walls.forEach(([x,y,z,h,w,hh,d,cc],k)=>{o.position.set(x,y,z);o.rotation.set(0,h,0);o.scale.set(d,hh,w);o.updateMatrix();wi.setMatrixAt(k,o.matrix);wi.setColorAt(k,col.setHex(cc).convertSRGBToLinear());});
  wi.castShadow=wi.receiveShadow=true;wi.frustumCulled=false;world.add(wi);
  const rg=new THREE.BufferGeometry();{const v=[-.5,0,-.5, .5,0,-.5, 0,1,-.5,  -.5,0,.5, 0,1,.5, .5,0,.5];   // a ridge roof: two slopes and two gable ends
    const pos=[],idx=[];const q=(a,b,c,d)=>{const n=pos.length/3;pos.push(...a,...b,...c,...d);idx.push(n,n+1,n+2,n,n+2,n+3);};const t=(a,b,c)=>{const n=pos.length/3;pos.push(...a,...b,...c);idx.push(n,n+1,n+2);};
    q([-.5,0,.5],[-.5,0,-.5],[0,1,-.5],[0,1,.5]);q([.5,0,-.5],[.5,0,.5],[0,1,.5],[0,1,-.5]);t([-.5,0,-.5],[.5,0,-.5],[0,1,-.5]);t([.5,0,.5],[-.5,0,.5],[0,1,.5]);
    rg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));rg.setIndex(idx);rg.computeVertexNormals();
    const uv=[];for(let k=0;k<pos.length/3;k++)uv.push(pos[k*3+2]+pos[k*3]*.0,pos[k*3+1]+Math.abs(pos[k*3]));rg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));}
  const rm=triMat(A('roof'),{scale:.3,rough:.45,color:0xffffff,env:1.4});
  const ri=new THREE.InstancedMesh(rg,rm,roofs.length);roofs.forEach(([x,y,z,h,w,hh,d,cc],k)=>{o.position.set(x,y,z);o.rotation.set(0,h+PI_/2,0);o.scale.set(w,hh,d);o.updateMatrix();ri.setMatrixAt(k,o.matrix);ri.setColorAt(k,col.setHex(cc).convertSRGBToLinear());});
  ri.castShadow=true;ri.receiveShadow=true;ri.frustumCulled=false;world.add(ri);
  if(C.hips){const hg=new THREE.ConeGeometry(Math.SQRT1_2,1,4,1);hg.rotateY(PI_/4);const hi=new THREE.InstancedMesh(hg,rm,C.hips.length);
    C.hips.forEach(([x,y,z,h,,hh,,,,cc,w,d],k)=>{o.position.set(x,y,z);o.rotation.set(0,h-PI_/4,0);o.scale.set(d,hh,w);o.updateMatrix();hi.setMatrixAt(k,o.matrix);hi.setColorAt(k,col.setHex(cc).convertSRGBToLinear());});
    hi.castShadow=true;hi.frustumCulled=false;world.add(hi);}
  if(C.flats)inst(new THREE.BoxGeometry(1,1,1),S({map:atex('docks/ground_color.jpg'),roughness:.8,color:0x8a8a8e}),C.flats);
  // rain gutters: a downpipe at a front corner and a stream of water pouring out at the bottom
  const pipes=[],streams=[];for(const q of HOUSES){if(rnd()<.45)continue;const c=Math.cos(q.h),sn=Math.sin(q.h),i=q.i,fx=-q.s*(q.d/2+.12),sx=(rnd()<.5?-1:1)*(q.w/2-.3);
    const x=q.x+NR[i].x*fx+T[i].x*sx,z=q.z+NR[i].z*fx+T[i].z*sx;pipes.push([x,(q.y0+q.top)/2,z,0,1,q.top-q.y0,1]);
    const ox=x-NR[i].x*q.s*.35,oz=z-NR[i].z*q.s*.35;const gy=Math.max(terrainAt(ox,oz),P[i].y-.3);streams.push([ox,gy+.55,oz,q.h,.32,1.1,1]);}
  inst(new THREE.CylinderGeometry(.07,.07,1,6),S({color:0x4a4f54,metalness:.6,roughness:.4}),pipes,{shadow:false});
  const wt=ctex('t12',32,128,g=>{g.clearRect(0,0,32,128);for(let k=0;k<26;k++){g.strokeStyle=`rgba(220,235,255,${.3+Math.random()*.6})`;g.lineWidth=1+Math.random()*2;const x=4+Math.random()*24;g.beginPath();g.moveTo(x,Math.random()*128);g.lineTo(x,Math.random()*128);g.stroke();}});
  const smt=new THREE.ShaderMaterial({uniforms:{map:{value:wt},uT:U.t,uS:U.storm},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform sampler2D map;uniform float uT;uniform float uS;varying vec2 vU;void main(){vec4 c=texture2D(map,vec2(vU.x,vU.y*.6+uT*3.0));float a=c.a*(.5+.5*uS)*smoothstep(0.0,.15,vU.x)*smoothstep(1.0,.85,vU.x);gl_FragColor=vec4(vec3(.75,.84,.95),a*.85);}'});
  const sg=mergeGeoList([new THREE.PlaneGeometry(1,1),new THREE.PlaneGeometry(1,1).rotateY(PI_/2)]);inst(sg,smt,streams,{shadow:false,ro:4});
  const splash=streams.map(([x,y,z])=>({x,y:y-.55,z,dx:0,dz:0,ph:rnd()}));if(splash.length)sprayCloud(splash,{n:6,h:.7,reach:.4,size:.9});
  // bunting across the town street
  const bun=[];const flagT=ctex('t13',64,64,g=>{g.clearRect(0,0,64,64);g.fillStyle='#fff';g.beginPath();g.moveTo(4,4);g.lineTo(60,4);g.lineTo(32,60);g.fill();});
  for(let i=(st.hp2b+4)%N,k=0;k!==(st.townEnd)%N&&k<200;i=(i+1)%N,k++){if(k%16!==8||!roadNear(i,3))continue;const a=at(i,HW+3.5,6.5),b=at(i,-(HW+3.5),6.5);
    for(let q=0;q<=14;q++){const u=q/14,x=a[0]+(b[0]-a[0])*u,z=a[2]+(b[2]-a[2])*u,y=a[1]-Math.sin(u*PI_)*1.4;bun.push([x,y,z,HEAD[i],1,1,1,0,0,[0xd23a2a,0xf2c200,0x2a6ab0,0x2e9a4a,0xf2f2ee][q%5]]);}}
  const bm=S({map:flagT,alphaTest:.4,side:THREE.DoubleSide,roughness:.7,emissive:0x111111});
  bm.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.uniforms.uS=U.storm;sh.vertexShader='uniform float uT;\nuniform float uS;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float d=.5-uv.y;transformed.z+=d*(.6+.9*uS)*(.6+.4*sin(uT*9.0+ip.x+ip.z))+sin(uT*14.0+ip.x*2.0)*d*.15;`);};bm.customProgramCacheKey=()=>'stormBunting';
  const bg=new THREE.PlaneGeometry(.45,.5);bg.translate(0,-.25,0);inst(bg,bm,bun,{shadow:false});
  // the church on the hill by the top hairpin: a bell tower with a lit clock (lightning likes its rod)
  const cx=-186,cz=76,cy=terrainAt(cx,cz);const stone=triMat('stone',{scale:.2,color:0xa8a49a});
  const tw=addMesh(new THREE.BoxGeometry(6,24,6),stone);tw.position.set(cx,cy+11,cz);
  const nave=addMesh(new THREE.BoxGeometry(10,9,22),stone);nave.position.set(cx-2,cy+3.5,cz+14);
  const nr=addMesh(new THREE.CylinderGeometry(.01,8.2,4.5,4,1),triMat(A('roof'),{scale:.25,color:0x6a5a52}));nr.rotation.y=PI_/4;nr.scale.set(.9,1,1.9);nr.position.set(cx-2,cy+10.2,cz+14);
  const sp=addMesh(new THREE.ConeGeometry(4.4,10,4),triMat(A('roof'),{scale:.25,color:0x4a4a52}));sp.rotation.y=PI_/4;sp.position.set(cx,cy+28,cz);
  const clk=ctex('t14',128,128,g=>{g.fillStyle='#f4ecd0';g.beginPath();g.arc(64,64,60,0,2*PI_);g.fill();g.strokeStyle='#222';g.lineWidth=5;g.stroke();for(let k=0;k<12;k++){const a=k/12*2*PI_;g.fillStyle='#222';g.fillRect(64+Math.cos(a)*48-3,64+Math.sin(a)*48-3,6,6);}
    g.lineWidth=6;g.beginPath();g.moveTo(64,64);g.lineTo(64,24);g.stroke();g.beginPath();g.moveTo(64,64);g.lineTo(92,70);g.stroke();});
  for(const [dx,dz,ry] of [[3.05,0,PI_/2],[0,-3.05,PI_]]){const cf=addMesh(new THREE.CircleGeometry(2,24),S({map:clk,emissiveMap:clk,emissive:0xffe2a0,emissiveIntensity:1.1}));cf.position.set(cx+dx,cy+17,cz+dz);cf.rotation.y=ry;}
  const bellOpen=S({color:0x0a0a0a,emissive:0x302010});for(const [dx,dz,ry] of [[3.02,0,PI_/2],[0,-3.02,PI_],[-3.02,0,-PI_/2],[0,3.02,0]]){const op=addMesh(new THREE.PlaneGeometry(2.4,3.4),bellOpen);op.position.set(cx+dx,cy+20.6,cz+dz);op.rotation.y=ry;}
  const rod=addMesh(new THREE.CylinderGeometry(.05,.05,3,6),S({color:0x333,metalness:.8}));rod.position.set(cx,cy+34.5,cz);C.spire=new THREE.Vector3(cx,cy+36,cz);
  colliders.push({x:cx,z:cz,r:4});}

/* ---------- the hairpins: crash barriers, chevron boards, a stone parapet above the docks, power lines ---------- */
function hairpinBits(){const st=SECT;
  // chevrons round the outside of both hairpins
  for(const [a,b] of [[(st.docksEnd+10)%N,st.hp1b],[(st.leg2b+8)%N,st.hp2b]]){let k=0;for(let i=a;i!==b;i=(i+1)%N){if(k++%9)continue;const s=-Math.sign(TURN[i]||1);sign(i,s,'chev','',null,2.0,true);}}
  // a steel crash barrier along the outside of the hairpins (on posts)
  const rail=S({color:0xb8bec4,metalness:.8,roughness:.35});const posts=[];
  for(const [a,b] of [[(st.docksEnd+4)%N,(st.hp1b+6)%N],[(st.leg2b+2)%N,(st.hp2b+4)%N]]){const s=-Math.sign(TURN[(a+((b-a+N)%N>>1))%N]||1);
    addMesh(sweepGeo(a,b,[[s*(HW+1.45),.45],[s*(HW+1.5),.6],[s*(HW+1.45),.75],[s*(HW+1.5),.9]],{u:4,v:1,flip:s<0}),rail,{shadow:false});
    for(let i=a;i!==b;i=(i+1)%N)if(i%2===0){const p=at(i,s*(HW+1.65));posts.push([p[0],p[1]+.2,p[2],HEAD[i],.12,1,.12]);}}
  inst(new THREE.BoxGeometry(1,1,1),S({color:0x6a7076,metalness:.7,roughness:.4}),posts,{shadow:false});
  // a stone parapet on the downhill side of the hairpin road (the harbour below)
  const stone=S({map:atex('stone_color.jpg'),normalMap:atex('stone_normal.jpg',{srgb:false}),roughness:.65,color:0x9a9890});
  const a=(st.hp1b+8)%N,b=(st.leg2b-4+N)%N,s=-1;
  addMesh(sweepGeo(a,b,[[s*(HW+1.35),-2.5],[s*(HW+1.35),.85],[s*(HW+1.6),1.0],[s*(HW+2.1),.85],[s*(HW+2.1),-3.5]],{u:3,v:3,flip:s<0}),stone);
  // power lines along the uphill side
  const poles=[],tops=[],wires=[];let prev=null;for(let i=(st.leg2a+2)%N,k=0;k<(((st.hp2-st.leg2a)+N)%N)-6;i=(i+1)%N,k++){if(k%22)continue;const p=at(i,HW+2.4);if(!clearOf(p[0],p[2],HW+1.4))continue;
    const y0=terrainAt(p[0],p[2]);poles.push([p[0],y0+4.5,p[2],0,1,9,1]);tops.push([p[0],y0+8.6,p[2],HEAD[i],2.4,.15,.15]);const cur=[p[0],y0+8.75,p[2],HEAD[i]];
    if(prev)for(const off of [-1,0,1]){const ax=prev[0]+Math.cos(prev[3])*off,az=prev[2]-Math.sin(prev[3])*off,bx=cur[0]+Math.cos(cur[3])*off,bz=cur[2]-Math.sin(cur[3])*off;
      const A_=new THREE.Vector3(ax,prev[1],az),B_=new THREE.Vector3(bx,cur[1],bz),M=A_.clone().lerp(B_,.5);M.y-=1.4;wires.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A_,M,B_),10,.03,3,false));}
    prev=cur;colliders.push({x:p[0],z:p[2],r:.3});}
  const wood=S({color:0x4a3a2a,roughness:.9});inst(new THREE.CylinderGeometry(.14,.18,1,8),wood,poles);inst(new THREE.BoxGeometry(1,1,1),wood,tops);
  if(wires.length)addMesh(mergeGeoList(wires),S({color:0x111111,roughness:.6}),{shadow:false});}

/* ---------- close to the road everywhere: wind-blown bushes, grass tufts, rocks, fence posts (they make the speed felt) ---------- */
function roadside(){const st=SECT,L=gfxLevel(),busy=(x,z,r)=>HOUSES.some(q=>Math.hypot(q.x-x,q.z-z)<q.r+r)||(C.put||[]).some(q=>Math.hypot(q[0]-x,q[1]-z)<q[2]+r);
  const bush=[],rock=[],tuft=[],fence=[];const dock=i=>inR(i,(st.docks0-4+N)%N,(st.docks1+4)%N);
  for(let i=0;i<N;i+=2){if(!roadNear(i,3)||dock(i))continue;const coast=inR(i,st.wall0,st.wall1),sea=coast?seaSide(i):0;
    for(const s of [1,-1]){if(s===sea)continue;
      if(rnd()<.55){const d=HW+2.6+Math.pow(rnd(),1.5)*14,p=at(i,s*d);if(clearOf(p[0],p[2],HW+3.2)&&seaD(p[0],p[2])<-2&&!busy(p[0],p[2],1.5)){const y=terrainAt(p[0],p[2]),sc=.6+rnd()*1.1;
        if(rnd()<.72||d<HW+6)bush.push([p[0],y+sc*.35,p[2],rnd()*6,sc*1.3,sc,sc*1.3,0,0,[0x3a5a2a,0x4a6a32,0x2e4a26,0x5a6a3a,0x4a5a2e][Math.floor(rnd()*5)]]);
        else{rock.push([p[0],y+sc*.2,p[2],rnd()*6,sc,sc*.7,sc*1.1,rnd()*.4,rnd()*.4]);}}}
      const nT={vlow:2,low:3,med:5,high:7}[L]||4;for(let q=0;q<nT;q++){const d=HW+1.6+Math.pow(rnd(),2)*12,p=at((i+Math.floor(rnd()*2))%N,s*d);if(seaD(p[0],p[2])>-1.5||!clearOf(p[0],p[2],HW+1.4)||busy(p[0],p[2],.5))continue;
        tuft.push([p[0],terrainAt(p[0],p[2])-.05,p[2],rnd()*6,.6+rnd()*.6,.35+rnd()*.45,.6+rnd()*.6]);}}}
  // a wooden fence along the cliff tops (the descent and the headland)
  for(const [a,b] of [[st.townEnd,st.wall0],[(st.wall1+6)%N,(st.launch-2+N)%N]]){const cnt=(b-a+N)%N;for(let j=0;j<cnt;j+=3){const i=(a+j)%N;for(const s of [1,-1]){const p=at(i,s*(HW+2.2));if(seaD(p[0],p[2])>-2&&clearOf(p[0],p[2],HW+1.6))fence.push([p[0],P[i].y+.25,p[2],HEAD[i],.12,1.1,.12]);}}}
  const bm=S({map:atex('grass_color.jpg'),roughness:.85,color:0xffffff});
  bm.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.uniforms.uS=U.storm;sh.vertexShader='uniform float uT;\nuniform float uS;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float h=max(0.0,position.y+.3);transformed.x-=h*(.12+.22*uS)*(1.0+.5*sin(uT*2.3+ip.x*.3));transformed.z+=h*.08*sin(uT*3.1+ip.z*.2);`);};bm.customProgramCacheKey=()=>'stormBush';
  inst(lumpy(new THREE.IcosahedronGeometry(1,1),.22,2.3),bm,bush);
  inst(lumpy(new THREE.DodecahedronGeometry(1,1),.2,1.6),S({map:atex(A('rock_color.jpg')),normalMap:atex(A('rock_normal.jpg'),{srgb:false}),roughness:.6,color:0x8a8e92}),rock);
  const tm=S({map:atex('grass_blades.png'),alphaTest:.45,side:THREE.DoubleSide,roughness:.9,color:0x8aa070});
  tm.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.uniforms.uS=U.storm;sh.vertexShader='uniform float uT;\nuniform float uS;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float h=uv.y*uv.y;transformed.x-=h*(.25+.35*uS)*(1.0+.6*sin(uT*4.0+ip.x*.4+ip.z*.3));`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n  normal=normalize(vNormal);');};tm.customProgramCacheKey=()=>'stormTuft';
  const tg=mergeGeoList([new THREE.PlaneGeometry(1,1).translate(0,.5,0),new THREE.PlaneGeometry(1,1).translate(0,.5,0).rotateY(PI_/2)]);{const na=tg.attributes.normal;for(let k=0;k<na.count;k++)na.setXYZ(k,0,1,0);}
  inst(tg,tm,tuft,{shadow:false});
  inst(new THREE.BoxGeometry(1,1,1),S({map:atex('j_planks_color.jpg'),color:0x7a6a5a,roughness:.9}),fence,{shadow:false});
  // a little stone shrine inside the first hairpin, with candles burning in its window
  {const a=(st.docksEnd+8)%N,b=st.hp1b,cnt=(b-a+N)%N;let cx=0,cz=0;for(let j=0;j<=cnt;j++){const p=P[(a+j)%N];cx+=p.x;cz+=p.z;}cx/=cnt+1;cz/=cnt+1;
    if(clearOf(cx,cz,HW+3)){const y=terrainAt(cx,cz),stone=triMat('stone',{scale:.25,color:0xb0aca0});const sh=addMesh(new THREE.BoxGeometry(3.4,3.2,3.4),stone);sh.position.set(cx,y+1.5,cz);
      const rf=addMesh(new THREE.ConeGeometry(2.8,1.8,4),triMat(A('roof'),{scale:.3,color:0xb07a62}));rf.rotation.y=PI_/4;rf.position.set(cx,y+3.95,cz);
      const toRoad=Math.atan2(P[st.hp1].x-cx,P[st.hp1].z-cz);const w=addMesh(new THREE.PlaneGeometry(1,1.4),S({color:0x111,emissive:0xffb050,emissiveIntensity:2}));w.position.set(cx+Math.sin(toRoad)*1.72,y+1.6,cz+Math.cos(toRoad)*1.72);w.rotation.y=toRoad;
      glowPoints([cx+Math.sin(toRoad)*2,y+1.6,cz+Math.cos(toRoad)*2],0xffb050,4);colliders.push({x:cx,z:cz,r:2.5});
      const sp=[];for(let k=0;k<10;k++){const a2=k/10*2*PI_,x=cx+Math.cos(a2)*5,z=cz+Math.sin(a2)*5;if(clearOf(x,z,HW+2))sp.push([x,terrainAt(x,z)+.4,z,rnd()*6,1.2,.8,1.2,0,0,0x3a5a2a]);}inst(lumpy(new THREE.IcosahedronGeometry(1,1),.22,2.3),bm,sp);}}}

/* ================= DENSITY PASS: street life, hairpin features, barriers and markers close to the road all round =================
   Everything here goes into a few big instanced meshes (KIT), so it costs very few draws. */
let KIT=null;
const kit=(type,x,y,z,ry=0,sx=1,sy=1,sz=1,col,rx=0,rz=0)=>{(KIT[type]||(KIT[type]=[])).push([x,y,z,ry,sx,sy,sz,rx,rz,col]);};
function bendMat(m,key,leaf){m.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.uniforms.uS=U.storm;
    sh.vertexShader='uniform float uT;\nuniform float uS;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float hy=max(0.0,position.y);float gust=.6+.4*sin(uT*1.3+ip.x*.05)+.25*sin(uT*3.7+ip.z*.1);
    float b=hy*hy*(.008+.012*uS);transformed.x+=b*(1.0+.25*gust);transformed.y-=b*.2;
    ${leaf?'transformed.x+=hy*.06*(.4+.6*uS)*sin(uT*5.0+ip.x+position.y);transformed.z+=hy*.04*(.4+.6*uS)*sin(uT*4.0+ip.z+position.x);':''}`);};
  m.customProgramCacheKey=()=>'stormBend'+key;return m;}
function kitFlush(){const W=S({color:0xffffff,roughness:.5,metalness:.3});
  const box=new THREE.BoxGeometry(1,1,1),cyl=(a,b,h=1,n=10)=>new THREE.CylinderGeometry(a,b,h,n);
  const bush=S({map:atex('grass_color.jpg'),roughness:.85,color:0xffffff});
  const D={
    carBody:[box,S({roughness:.25,metalness:.6,envMapIntensity:1.6,color:0xffffff}),true],carCab:[box,S({color:0x10151c,roughness:.05,metalness:.8,envMapIntensity:2})],
    carWheel:[cyl(.33,.33,.24,12).rotateZ(PI_/2),S({color:0x111111,roughness:.8})],carHL:[box,S({color:0x222,emissive:0xfff2d0,emissiveIntensity:2.5})],carTL:[box,S({color:0x220000,emissive:0xff1a10,emissiveIntensity:2})],
    bin:[cyl(.33,.28,1,10),S({color:0x2e4a32,roughness:.5,metalness:.4})],mail:[box,S({color:0xc81e1e,roughness:.4,metalness:.3})],
    bollard:[cyl(.1,.13,1,8),S({color:0x1e2226,roughness:.4,metalness:.7})],ybollard:[cyl(.13,.15,1,8),S({color:0xe8b31c,roughness:.5,metalness:.3})],
    bench:[mergeGeoList([new THREE.BoxGeometry(1.8,.08,.45).translate(0,.45,0),new THREE.BoxGeometry(1.8,.4,.06).translate(0,.72,-.2),new THREE.BoxGeometry(.06,.45,.4).translate(-.8,.22,0),new THREE.BoxGeometry(.06,.45,.4).translate(.8,.22,0)]),S({map:atex('j_planks_color.jpg'),color:0x8a6a4a,roughness:.8})],
    pot:[cyl(.38,.28,.55,10),S({color:0xa85a3a,roughness:.8})],plant:[lumpy(new THREE.IcosahedronGeometry(.5,1),.2,3),bush],
    bikeW:[new THREE.TorusGeometry(.33,.035,5,14),S({color:0x151515,roughness:.6})],bikeF:[box,S({color:0x2a6ab0,roughness:.4,metalness:.6})],
    table:[mergeGeoList([cyl(.42,.42,.05,12).translate(0,.75,0),cyl(.04,.04,.75,6).translate(0,.37,0)]),S({color:0xd8d8d0,roughness:.4,metalness:.5})],
    chair:[mergeGeoList([new THREE.BoxGeometry(.42,.05,.42).translate(0,.45,0),new THREE.BoxGeometry(.42,.45,.05).translate(0,.68,-.2),new THREE.BoxGeometry(.04,.45,.04).translate(-.18,.22,-.18),new THREE.BoxGeometry(.04,.45,.04).translate(.18,.22,.18)]),S({color:0x3a3a3a,roughness:.5,metalness:.6})],
    umbrella:[mergeGeoList([new THREE.ConeGeometry(1.4,.55,8,1,true).translate(0,2.35,0),cyl(.03,.03,2.2,5).translate(0,1.1,0)]),S({roughness:.7,side:THREE.DoubleSide,color:0xffffff})],
    hedge:[lumpy(new THREE.BoxGeometry(1,1,1,4,2,2),.08,3),bush],rail:[mergeGeoList([new THREE.BoxGeometry(2,.05,.05).translate(0,.95,0),new THREE.BoxGeometry(2,.05,.05).translate(0,.15,0),...[-.9,-.6,-.3,0,.3,.6,.9].map(x=>new THREE.BoxGeometry(.03,.8,.03).translate(x,.55,0))]),S({color:0x1e2226,roughness:.4,metalness:.7})],
    post:[box,S({color:0xe8e8e8,roughness:.5})],refl:[box,S({color:0x331a00,emissive:0xff9a20,emissiveIntensity:2.2})],reflW:[box,S({color:0x222,emissive:0xffffff,emissiveIntensity:1.6})],
    chimney:[box,S({map:atex('stone_color.jpg'),color:0x9a8a80,roughness:.8})],slab:[box,S({color:0xbab4a8,roughness:.7})],brail:[mergeGeoList([new THREE.BoxGeometry(1,.05,.05).translate(0,.9,0),...[-.45,-.3,-.15,0,.15,.3,.45].map(x=>new THREE.BoxGeometry(.025,.9,.025).translate(x,.45,0))]),S({color:0x1e2226,roughness:.4,metalness:.7})],
    awning:[new THREE.PlaneGeometry(1,1,1,1),S({map:ctex('t15',64,16,g=>{for(let k=0;k<8;k++){g.fillStyle=k%2?'#ffffff':'#b8b8b8';g.fillRect(k*8,0,8,16);}}),side:THREE.DoubleSide,roughness:.7,color:0xffffff})],
    hangLamp:[cyl(.15,.25,.35,8),S({color:0x222,emissive:0xffd08a,emissiveIntensity:2})],
    scope:[mergeGeoList([cyl(.06,.08,1.1,8).translate(0,.55,0),cyl(.12,.16,.6,10).rotateX(PI_/2-.3).translate(0,1.2,.1)]),S({color:0x2a6a8a,roughness:.3,metalness:.7})],
    step:[box,triMat('stone',{scale:.3,color:0xb0aca0})],pallet:[box,S({map:atex('j_planks_color.jpg'),color:0xb09a7a,roughness:.85})],carton:[box,S({color:0xa08a62,roughness:.9})],
    bumper:[box,S({color:0x151515,roughness:.8})],dockdoor:[box,S({color:0x111,emissive:0x5a4228,emissiveIntensity:1.1})],
    flower:[lumpy(new THREE.IcosahedronGeometry(.4,1),.3,4),S({roughness:.8,emissive:0x111111,color:0xffffff})],
    stoneW:[box,triMat('stone',{scale:.3,color:0xa8a49a})]};
  // most kit pieces are BAKED into a few big meshes (vertex colours), grouped by look: that keeps the draw calls low
  const BAKE={plain:'bin mail bollard ybollard bikeW bikeF table chair rail brail post scope bumper slab pot carWheel carton umbrella',glow:'refl reflW carHL carTL hangLamp dockdoor',
    planks:'bench pallet',stone:'step chimney stoneW',bush:'hedge plant flower'};
  const groupOf={};for(const g in BAKE)for(const t of BAKE[g].split(' '))groupOf[t]=g;
  const acc={};const o=new THREE.Object3D(),col=new THREE.Color(),tmp=new THREE.Color();
  for(const k in KIT){const d=D[k];if(!d){console.warn('kit?',k);continue;}const g=groupOf[k];if(!g){inst(d[0],d[1],KIT[k],{shadow:!!d[2]});continue;}
    const src=d[0].index?d[0].toNonIndexed():d[0],base=d[1].color?d[1].color.clone():new THREE.Color(1,1,1),em=d[1].emissive&&g==='glow'?d[1].emissive.clone():null;
    const A_=acc[g]||(acc[g]={pos:[],nor:[],uv:[],col:[]});const pa=src.attributes.position,na=src.attributes.normal,ua=src.attributes.uv;const nm=new THREE.Matrix3(),v=new THREE.Vector3();
    for(const [x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0,cc] of KIT[k]){o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(sx,sy,sz);o.updateMatrix();nm.getNormalMatrix(o.matrix);
      col.copy(em||base);if(cc!=null)col.multiply(tmp.setHex(cc));
      for(let q=0;q<pa.count;q++){v.fromBufferAttribute(pa,q).applyMatrix4(o.matrix);A_.pos.push(v.x,v.y,v.z);v.fromBufferAttribute(na,q).applyMatrix3(nm).normalize();A_.nor.push(v.x,v.y,v.z);
        A_.uv.push(ua?ua.getX(q):0,ua?ua.getY(q):0);A_.col.push(col.r,col.g,col.b);}}}
  const MAT={plain:S({vertexColors:true,roughness:.45,metalness:.45,side:THREE.DoubleSide}),glow:new THREE.MeshBasicMaterial({vertexColors:true}),
    planks:S({map:atex('j_planks_color.jpg'),vertexColors:true,roughness:.85}),stone:triMat('stone',{scale:.3,color:0xffffff}),bush:S({map:atex('grass_color.jpg'),vertexColors:true,roughness:.85})};
  MAT.stone.vertexColors=true;MAT.glow.userData.noPipe=true;
  for(const g in acc){const A_=acc[g],geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(A_.pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(A_.nor,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(A_.uv,2));const c=new Float32Array(A_.col.length);for(let q=0;q<c.length;q++)c[q]=Math.pow(A_.col[q],2.2);   // colours are sRGB: the realistic maps light in linear
    if(g==='glow')for(let q=0;q<c.length;q++)c[q]=Math.min(1,c[q]*1.8);geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    const m=new THREE.Mesh(geo,MAT[g]);m.receiveShadow=true;m.frustumCulled=false;m.add(new THREE.Object3D());world.add(m);}
  // bent trees: one draw for the trunks, one for the leaves
  if(C.trees&&C.trees.length){const sh=treeShape(1);const bk=bendMat(S({map:atex('bark_color.jpg',{rep:[1,3]}),normalMap:atex('bark_normal.jpg',{rep:[1,3],srgb:false}),roughness:.9,color:0x7a6c5c}),'b',false);
    const lf=bendMat(S({map:atex('leaves.png'),alphaTest:.5,side:THREE.DoubleSide,roughness:.8,color:0x6a8a52}),'l',true);inst(sh.bark,bk,C.trees,{shadow:true});inst(sh.leaf,lf,C.trees,{shadow:true});}
  KIT=null;}
const CARCOL=[0xb8262a,0x1f4f8a,0xe8e8e2,0x2a2a2e,0x6a8a9a,0xd8a21c,0x2e6b3f,0x8a8a90,0x5a2a4a];
function car(i,lat,flip,big=1){const p=at(i,lat),h=HEAD[i]+(flip?PI_:0),c=Math.cos(h),sn=Math.sin(h),f=(a,b)=>[p[0]+sn*a+c*b,p[2]+c*a-sn*b];const y=P[i].y+(big>1?-.24:.16),col=CARCOL[Math.floor(rnd()*CARCOL.length)];
  kit('carBody',p[0],y+.6*big,p[2],h,1.8*big,.75*big,4.2*big,col);const cb=f(-.2*big,0);kit('carCab',cb[0],y+1.22*big,cb[1],h,1.55*big,.6*big,2.2*big);
  for(const a of [-1.35,1.35])for(const b of [-.85,.85]){const w=f(a*big,b*big);kit('carWheel',w[0],y+.33,w[1],h);}
  for(const b of [-.6,.6]){const hl=f(2.11*big,b*big),tl=f(-2.11*big,b*big);kit('carHL',hl[0],y+.65*big,hl[1],h,.3,.12,.04);kit('carTL',tl[0],y+.7*big,tl[1],h,.3,.12,.04);}}
// a chain of items along one side of the road, one every ~step samples
function along(a,b,step,fn){const cnt=(b-a+N)%N;for(let j=0;j<cnt;j+=step){const i=(a+j)%N;if(roadNear(i,2))fn(i,j);}}
function density(){KIT={};C.trees=[];const st=SECT;
  const tA=(st.hp2b-6+N)%N,tB=(st.townEnd+20)%N,lA=(st.hp1b-4+N)%N,lB=(st.hp2-10+N)%N;
  const townI=i=>inR(i,tA,tB),legI=i=>inR(i,lA,lB),dockI=i=>inR(i,(st.docks0-4+N)%N,(st.docks1+4)%N),coastI=i=>inR(i,st.wall0,st.wall1);
  const lampNear=i=>{const m=i%16;return m<=2||m>=14;};
  // ---- pavements with kerbs in the town (both sides) and on the houses' side of the hairpin road
  const kerbM=S({color:0xb4b0a8,roughness:.6}),paveM=S({map:atex('rooftop/roof_color.jpg'),color:0x8a8884,roughness:.35,side:THREE.DoubleSide,envMapIntensity:1.4});
  paveM.onBeforeCompile=sh=>{injectWorldPos(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','vec4 texelColor=mapTexelToLinear(texture2D(map,vWP.xz*.18));diffuseColor*=texelColor;');};paveM.customProgramCacheKey=()=>'stormPave';
  kerbM.side=THREE.DoubleSide;
  for(const [a,b,sides] of [[tA,tB,[1,-1]],[lA,lB,[1]]])for(const sd of sides){
    addMesh(sweepGeo(a,b,[[sd*HW,-.05],[sd*HW,.16],[sd*(HW+.35),.16]],{u:2,v:1}),kerbM,{shadow:false});
    addMesh(sweepGeo(a,b,[[sd*(HW+.35),.15],[sd*(HW+4.6),.15],[sd*(HW+4.6),-1.2]],{u:3,v:3}),paveM,{shadow:false});}
  // ---- street furniture in the town: parked cars, bins, benches, mailboxes, bollards, pots, bikes, café tables, hedges, railings
  for(const [a,b,sides] of [[tA,tB,[1,-1]],[lA,lB,[1]]])for(const sd of sides){let gap=0;
    along(a,b,3,(i)=>{if(lampNear(i)||gap-->0)return;const r=rnd(),pv=P[i].y+.16,pt=(d)=>at(i,sd*(HW+d));
      if(r<.16){car(i,sd*(HW+1.55),rnd()<.5);gap=2;}
      else if(r<.26){const q=pt(2.3);kit('bench',q[0],pv,q[2],HEAD[i]+(sd>0?PI_/2:-PI_/2)*1+(sd>0?0:PI_)*0);const b2=pt(1.2);kit('bin',b2[0],pv+.5,b2[2]);}
      else if(r<.32){const q=pt(1.2);kit('mail',q[0],pv+.6,q[2],HEAD[i],.5,1.2,.42);}
      else if(r<.46){for(const k of [-1.2,0,1.2]){const q=at((i+Math.round(k/SPACING)+N)%N,sd*(HW+.85));kit('bollard',q[0],pv+.45,q[2],0,1,.9,1);}}
      else if(r<.56){for(const k of [-.6,.6]){const q=at(i,sd*(HW+2.8+k));kit('pot',q[0],pv+.27,q[2]);kit('plant',q[0],pv+.85,q[2],rnd()*6,1,1.1,1);}}
      else if(r<.63){const q=pt(2.2);const h=HEAD[i];for(const k of [-.55,.55]){kit('bikeW',q[0]+Math.sin(h)*k,pv+.36,q[2]+Math.cos(h)*k,h+PI_/2);}kit('bikeF',q[0],pv+.62,q[2],h,.06,.06,1.05,0x2a6ab0,.0,.0);}
      else if(r<.73&&townI(i)){const q=pt(2.6);kit('table',q[0],pv,q[2]);kit('umbrella',q[0],pv,q[2],0,1,1,1,[0xc81e1e,0x2a6ab0,0xe8e8e2,0x2e6b3f][Math.floor(rnd()*4)]);
        for(let k=0;k<3;k++){const a2=k*2.1+rnd(),cx=q[0]+Math.cos(a2)*.75,cz=q[2]+Math.sin(a2)*.75;kit('chair',cx,pv,cz,-a2-PI_/2);}gap=1;}
      else if(r<.83){const q=pt(3.9);kit('hedge',q[0],pv+.45,q[2],HEAD[i],.8,.9,3.2);}
      else{const q=pt(.9+.0);kit('rail',q[0],pv,q[2],HEAD[i]+PI_/2);}});}
  // the bus stop on the town street
  {const i=(tA+18)%N,q=at(i,-(HW+2.4));if(clearOf(q[0],q[2],HW+1.2)){const g=new THREE.Group();g.position.set(q[0],P[i].y+.16,q[2]);g.rotation.y=HEAD[i];world.add(g);
    const gl=new THREE.Mesh(new THREE.BoxGeometry(.05,2.2,3.2),S({color:0xbfe0ee,roughness:.05,metalness:.3,transparent:true,opacity:.35}));gl.position.set(-.9,1.1,0);g.add(gl);
    const rf=new THREE.Mesh(new THREE.BoxGeometry(1.6,.1,3.4),S({color:0x30353a,metalness:.6,roughness:.4}));rf.position.set(-.2,2.3,0);g.add(rf);
    const ad=new THREE.Mesh(new THREE.BoxGeometry(.08,1.6,1),S({color:0x111,emissive:0xbfe8ff,emissiveIntensity:1.4}));ad.position.set(-.85,1.2,1.25);g.add(ad);
    const bs=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,2.8,6),S({color:0x30353a}));bs.position.set(.7,1.4,-1.8);g.add(bs);
    const bsn=new THREE.Mesh(new THREE.CircleGeometry(.35,16),S({color:0x1d4f91,emissive:0x1d4f91,emissiveIntensity:.6}));bsn.position.set(.7,2.7,-1.8);g.add(bsn);}}
  // ---- the houses: shop fronts with lit signs and awnings, balconies, chimneys
  const SH=[['BAKERY','fresh bread','#7a3a1e'],['CAFE MAREA','coffee · cake','#1d4f91'],['NET & HOOK','fishing gear','#2e6b3f'],['LANTERN INN','rooms','#8a2a22'],['PHARMACY','open','#2a8a6a'],['BOOKS','new & old','#5a3a6a'],['FISH & CHIPS','takeaway','#b8262a'],['GROCER','fruit · veg','#6a7a2a']];
  const shopT=ctex('t16',2048,256,g=>{SH.forEach(([n,sub,bg],k)=>{const x0=k*256;g.fillStyle='#2b2e33';g.fillRect(x0,0,256,256);g.fillStyle=bg;g.fillRect(x0+6,6,244,56);
    g.fillStyle='#fff';g.textAlign='center';g.font='900 28px Arial';g.fillText(n,x0+128,38);g.font='600 14px Arial';g.fillText(sub,x0+128,56);
    const gr=g.createLinearGradient(0,70,0,256);gr.addColorStop(0,'#ffe2a8');gr.addColorStop(1,'#c89a5a');g.fillStyle=gr;g.fillRect(x0+12,72,150,184);g.fillRect(x0+180,72,64,184);
    g.fillStyle='rgba(80,50,30,.6)';for(let r=0;r<3;r++)for(let c=0;c<4;c++)g.fillRect(x0+20+c*36,95+r*50,26,22);g.fillStyle='#3a2a1a';g.fillRect(x0+190,100,44,156);});},1,1);
  const shopE=ctex('t17',2048,256,g=>{g.fillStyle='#000';g.fillRect(0,0,2048,256);SH.forEach((_,k)=>{const x0=k*256;g.fillStyle='#fff';g.fillRect(x0+6,6,244,56);g.fillStyle='#888';g.fillRect(x0+12,72,150,184);});},1,1);
  shopT.wrapS=shopE.wrapS=THREE.ClampToEdgeWrapping;const shops=[];
  for(const q of HOUSES){const i=q.i,fx=-q.s*(q.d/2+.06),cx=q.x+NR[i].x*fx,cz=q.z+NR[i].z*fx,base=P[i].y+.16,fr=-q.s;
    const ry=Math.atan2(NR[i].x*fr,NR[i].z*fr);
    if(townI(i)&&q.shop<.6){const n=Math.floor(rnd()*SH.length),w=Math.min(q.w-.8,5.6),g=new THREE.PlaneGeometry(w,3.1);const uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setX(k,(n+uv.getX(k))/8);
      g.rotateY(ry);g.translate(cx,base+1.55,cz);shops.push(g);const ax=cx+NR[i].x*fr*.7,az=cz+NR[i].z*fr*.7;
      kit('awning',ax,base+3.25,az,ry,w+.4,1.6,1,[0xc81e1e,0x2a6ab0,0x2e6b3f,0xd8a21c,0x6a3a6a][n%5],-1.0);}
    if(q.fl>=3&&rnd()<.6)for(let f=1;f<q.fl;f++){if(rnd()<.4)continue;const bx=cx+NR[i].x*fr*.5,bz=cz+NR[i].z*fr*.5,by=Math.max(P[i].y-.3,q.y0+.6)+f*3.2+.3;
      kit('slab',bx,by,bz,ry,2.6,.14,1.0);const rx2=cx+NR[i].x*fr*.98,rz2=cz+NR[i].z*fr*.98;kit('brail',rx2,by+.07,rz2,ry,2.6,1,1);}
    if(q.roof<.8&&rnd()<.7){const off=(rnd()-.5)*q.w*.5;kit('chimney',q.x+T[i].x*off+NR[i].x*q.s*q.d*.15,q.top+1.4,q.z+T[i].z*off+NR[i].z*q.s*q.d*.15,q.h,.7,2.4,.7);}}
  if(shops.length)addMesh(mergeGeoList(shops),S({map:shopT,emissiveMap:shopE,emissive:0xffc890,emissiveIntensity:.42,roughness:.4}),{shadow:false});
  // ---- wires across the street with a lamp hanging in the middle
  const wires=[],hang=[];along(tA,tB,14,(i)=>{const a=at(i,HW+4.2,6.8),b=at(i,-(HW+4.2),6.8),A_=new THREE.Vector3(...a),B_=new THREE.Vector3(...b),M=A_.clone().lerp(B_,.5);M.y-=1.1;
    wires.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A_,M,B_),10,.025,3,false));kit('hangLamp',M.x,(A_.y+M.y)/2-.35,M.z);hang.push(M.x,(A_.y+M.y)/2-.4,M.z);});
  if(wires.length)addMesh(mergeGeoList(wires),S({color:0x111111,roughness:.6}),{shadow:false});glowPoints(hang,0xffd08a,3.5);
  // ---- extra puddles along the town kerbs
  const pud=[];along(tA,tB,5,(i)=>{if(rnd()<.5||Math.abs(SLOPE[i])>.025)return;const sd=rnd()<.5?1:-1,p=at(i,sd*(HW-1.2-rnd()*2));pud.push([p[0],p[1]+.036,p[2],rnd()*6,2+rnd()*2.5,1,1.2+rnd()*1.5]);});
  inst(new THREE.PlaneGeometry(1,1).rotateX(-PI_/2),S({color:0x0b0e12,roughness:.02,metalness:.6,transparent:true,opacity:.75,alphaMap:atex(A('pool.png'),{srgb:false}),depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,envMapIntensity:2}),pud,{shadow:false,ro:2});
  // ---- town name signs and speed limits
  sign((tA+2)%N,-1,'blue','PORT KESTREL','harbour town',2.4);sign((st.townEnd+22)%N,1,'speed','30','',2.4);sign((st.land+10)%N,-(C.dockSide||-1),'speed','20','',2.4);
  sign((st.docksEnd-12+N)%N,-1,'tri','S','',2.4);sign((st.leg2b-14+N)%N,-1,'tri','S','',2.4);sign((st.hp1b+6)%N,1,'plain','VIEWPOINT','telescopes',2.4);
  // ---- the cliff road: a steel guard rail with reflectors on the cliff side
  {const o=C.seaO||1,a=st.wall0,b=st.wall1,s2=-o,rail=S({color:0xb8bec4,metalness:.8,roughness:.35,side:THREE.DoubleSide});
    addMesh(sweepGeo(a,b,[[s2*(HW+1.0),.48],[s2*(HW+1.06),.62],[s2*(HW+1.0),.76],[s2*(HW+1.06),.9]],{u:4,v:1}),rail,{shadow:false});
    along(a,b,2,(i)=>{const q=at(i,s2*(HW+1.18));kit('post',q[0],P[i].y+.35,q[2],HEAD[i],.1,.95,.1,0x6a7076);if(i%4===0){const r=at(i,s2*(HW+.98));kit('refl',r[0],P[i].y+.69,r[2],HEAD[i]+PI_/2,.03,.1,.14);}});
    // reflectors on top of the sea wall
    along(a,b,6,(i)=>{const r=at(i,o*(HW+1.4));kit('reflW',r[0],P[i].y+1.2,r[2],HEAD[i],.12,.1,.12);});}
  // ---- reflectors on the hairpin crash barriers
  for(const [a,b] of [[(st.docksEnd+4)%N,(st.hp1b+6)%N],[(st.leg2b+2)%N,(st.hp2b+4)%N]]){const s2=-Math.sign(TURN[(a+((b-a+N)%N>>1))%N]||1);
    along(a,b,4,(i)=>{const r=at(i,s2*(HW+1.4));kit('refl',r[0],P[i].y+.68,r[2],HEAD[i]+PI_/2,.03,.1,.14);});}
  // ---- marker posts with reflectors, every ~20 m on both sides, where nothing else stands
  for(let i=0;i<N;i+=13){if(!roadNear(i,3)||townI(i)||legI(i)||dockI(i))continue;for(const sd of [1,-1]){if(coastI(i)&&sd===(C.seaO||1))continue;const q=at(i,sd*(HW+1.35));if(!clearOf(q[0],q[2],HW+1.2))continue;
    kit('post',q[0],P[i].y+.25,q[2],HEAD[i],.13,1.1,.13);const r=at((i+N-0)%N,sd*(HW+1.35));kit(sd>0?'refl':'reflW',r[0],P[i].y+.62,r[2],HEAD[i],.1,.16,.15);}}
  // ---- hairpin 1: stone steps up to the shrine, bent trees and rocks inside; a viewpoint with telescopes outside
  {const a=(st.docksEnd+8)%N,b=st.hp1b,cnt=(b-a+N)%N;let cx=0,cz=0;for(let j=0;j<=cnt;j++){const p=P[(a+j)%N];cx+=p.x;cz+=p.z;}cx/=cnt+1;cz/=cnt+1;
    const ap=st.hp1,inS=Math.sign(TURN[ap]||1);const e=at(ap,inS*(HW+1.2));const n=14;
    for(let k=0;k<n;k++){const u=(k+.5)/n,x=e[0]+(cx-e[0])*u*.72,z=e[2]+(cz-e[2])*u*.72,y=terrainAt(x,z);if(!clearOf(x,z,HW+.9))continue;kit('step',x,y+.1,z,Math.atan2(cx-e[0],cz-e[2]),2.2,.35,.9);}
    for(let k=0;k<9;k++){const an=k/9*2*PI_+rnd(),r=7+rnd()*5,x=cx+Math.cos(an)*r,z=cz+Math.sin(an)*r;if(!clearOf(x,z,HW+5.8))continue;C.trees.push([x,terrainAt(x,z)-.2,z,-.25,.7+rnd()*.25,.7+rnd()*.3,.7+rnd()*.25]);}
    for(let k=0;k<8;k++){const an=rnd()*2*PI_,r=3.5+rnd()*8,x=cx+Math.cos(an)*r,z=cz+Math.sin(an)*r;if(!clearOf(x,z,HW+2.4))continue;const sc=.6+rnd();kit('flower',x,terrainAt(x,z)+.25,z,rnd()*6,sc,.6,sc,[0xd23a6a,0xf2c200,0xe8e8f0,0xa04ad0][k%4]);}
    const bq=at(ap,inS*(HW+3.4));if(clearOf(bq[0],bq[2],HW+2.5))kit('bench',bq[0],terrainAt(bq[0],bq[2]),bq[2],HEAD[ap]+PI_);
    // the viewpoint on the outside of the bend
    const vp=at(ap,-inS*(HW+5.6));if(clearOf(vp[0],vp[2],HW+2.5)&&seaD(vp[0],vp[2])<-2){const y=P[ap].y;kit('slab',vp[0],y-.2,vp[2],HEAD[ap],7,.5,9);
      for(const k of [-2.5,0,2.5]){const sp=[vp[0]+T[ap].x*k-NR[ap].x*inS*2.2,vp[2]+T[ap].z*k-NR[ap].z*inS*2.2];kit('scope',sp[0],y+.05,sp[1],HEAD[ap]-inS*PI_/2);}
      for(const k of [-3,-1,1,3]){const rp=[vp[0]+T[ap].x*k-NR[ap].x*inS*3.4,vp[2]+T[ap].z*k-NR[ap].z*inS*3.4];kit('rail',rp[0],y+.05,rp[1],HEAD[ap]+PI_/2);}
      const bp=[vp[0]+NR[ap].x*inS*1.5,vp[2]+NR[ap].z*inS*1.5];kit('bench',bp[0],y+.05,bp[1],HEAD[ap]-inS*PI_/2);}}
  // ---- hairpin 2: a low stone wall round the inside, a lit stone cross, benches, flowers and trees
  {const a=(st.leg2b+6)%N,b=(st.hp2b-2+N)%N,ap=st.hp2,inS=Math.sign(TURN[ap]||1);
    along(a,b,1,(i)=>{const q=at(i,inS*(HW+1.9));kit('stoneW',q[0],P[i].y+.35,q[2],HEAD[i],.7,1.1,SPACING*1.08);});
    let cx=0,cz=0,c=0;along(a,b,1,(i)=>{cx+=P[i].x;cz+=P[i].z;c++;});cx/=c;cz/=c;
    if(clearOf(cx,cz,HW+3)){const y=terrainAt(cx,cz);kit('stoneW',cx,y+1.5,cz,0,.6,3.2,.6);kit('stoneW',cx,y+2.4,cz,0,1.8,.5,.6);glowPoints([cx,y+.6,cz+.8,cx+.5,y+.5,cz+.6],0xffb050,2.2);
      for(let k=0;k<4;k++){const an=k/4*2*PI_+.4,x=cx+Math.cos(an)*3.4,z=cz+Math.sin(an)*3.4;if(clearOf(x,z,HW+2.5))kit('bench',x,terrainAt(x,z),z,-an+PI_/2);}
      for(let k=0;k<10;k++){const an=rnd()*2*PI_,r=2+rnd()*6,x=cx+Math.cos(an)*r,z=cz+Math.sin(an)*r;if(clearOf(x,z,HW+3))kit('flower',x,terrainAt(x,z)+.2,z,rnd()*6,.8,.5,.8,[0xd23a6a,0xf2c200,0xe8e8f0][k%3]);}
      for(let k=0;k<6;k++){const an=k/6*2*PI_+rnd(),r=7+rnd()*4,x=cx+Math.cos(an)*r,z=cz+Math.sin(an)*r;if(clearOf(x,z,HW+5.8))C.trees.push([x,terrainAt(x,z)-.2,z,-.25,.65+rnd()*.25,.7+rnd()*.3,.65+rnd()*.25]);}}}
  // ---- trees bending over the hairpin road's hillside and the cliff tops
  along(lA,lB,7,(i)=>{const q=at(i,-(HW+5+rnd()*6));if(clearOf(q[0],q[2],HW+5.8)&&seaD(q[0],q[2])<-3&&rnd()<.6)C.trees.push([q[0],terrainAt(q[0],q[2])-.2,q[2],-.25,.6+rnd()*.3,.6+rnd()*.35,.6+rnd()*.3]);});
  // ---- docks: hazard bollards along the road edge, loading bays with pallets, a parked truck
  {const sideL=C.dockSide||-1;along(st.docks0,st.docks1,7,(i)=>{const q=at(i,sideL*(HW+1.1));if(clearOf(q[0],q[2],HW+.9))kit('ybollard',q[0],P[i].y+.35,q[2],0,1,.95,1);});
    for(const sh of C.sheds||[]){sh.g.updateMatrixWorld(true);const v=new THREE.Vector3();for(const k of [-.36,-.06,.24]){if(Math.abs(k+.18)<.05)continue;
      v.set(sh.w*k,2.2,-sideL*(sh.d/2+.05)).applyMatrix4(sh.g.matrixWorld);kit('dockdoor',v.x,v.y,v.z,sh.g.rotation.y,3.2,3.4,.1);
      for(const bx of [-1.4,1.4]){const bv=new THREE.Vector3(sh.w*k+bx,.9,-sideL*(sh.d/2+.25)).applyMatrix4(sh.g.matrixWorld);kit('bumper',bv.x,bv.y,bv.z,sh.g.rotation.y,.35,.5,.35);}
      for(let m=0;m<3;m++){const pv=new THREE.Vector3(sh.w*k+r2(1.8),0,-sideL*(sh.d/2+1.8+rnd()*2.2)).applyMatrix4(sh.g.matrixWorld);if(!clearOf(pv.x,pv.z,HW+1.4))continue;
        kit('pallet',pv.x,1.36+.07,pv.z,sh.g.rotation.y+r2(.2),1.2,.14,1);const hgt=.4+rnd()*.9;kit('carton',pv.x,1.36+.14+hgt/2,pv.z,sh.g.rotation.y+r2(.1),1.1,hgt,.95);}}}
    const ti=(st.docks0+Math.round(((st.docks1-st.docks0+N)%N)*.5))%N;const tq=at(ti,sideL*(HW+3.2));if(clearOf(tq[0],tq[2],HW+2.2))car(ti,sideL*(HW+3.2),false,1.45);}
  kitFlush();}

// whole groups of moving things that are only near one part of the lap: hidden when the camera is far away
function regions(){const R=C.regions=[];const W=ZONES.find(z=>!z.air);
  if(W){const b=zb(W,W.len*.5);R.push({x:b.x,z:b.z,r:170,o:[C.fish&&C.fish.fi,C.whale,C.wreck&&C.wreck.lamps&&C.wreck.lamps.li,C.wreckGlow].filter(Boolean)});}
  if(C.boats)R.push({x:-55,z:-50,r:260,o:C.boats.BI.map(b=>b.im)});
  if(C.buoys)R.push({x:-10,z:-140,r:260,o:[C.buoys.bodyI,C.buoys.lampI]});
  if(C.gulls)R.push({x:-60,z:-110,r:260,o:[C.gulls.gi]});
  C.aboveList=[...(C.above||[]),C.ship,C.cloudMesh,C.sheets&&C.sheets[0],C.beam,C.lhHalo].filter(Boolean);   // made once (no array per frame)
  if(C.whaleTrail)R[0]&&R[0].o.push(C.whaleTrail);}
function tickRegions(){if(!C.regions)return;const c=camera.position;for(const g of C.regions){const v=Math.hypot(c.x-g.x,c.z-g.z)<g.r;for(const o of g.o)o.visible=v;}
  const under=c.y<-.5;if(C.plankton)C.plankton.visible=under;
  if(C.aboveList)for(const o of C.aboveList)o.visible=!under;if(C.glowU)C.glowU.value=renderer.domElement.height*.5;}
/* ---------- the finish: flags whipping in the wind beside the line ---------- */
function finish(){const i=0,flags=[],poles=[];
  for(const s of [1,-1])for(const k of [-6,0,6]){const q=(i+k+N)%N,p=at(q,s*(HW+2.3));if(!clearOf(p[0],p[2],HW+1.3))continue;poles.push([p[0],p[1]+4.2,p[2],0,1,9,1]);flags.push([p[0],p[1]+7.4,p[2],HEAD[q]+PI_/2*(s>0?1:-1)*0+PI_/2,1,1,1,0,0,[0xd23a2a,0x2a6ab0,0xf2c200][(k/6+1)|0]]);}
  inst(new THREE.CylinderGeometry(.07,.09,1,8),S({color:0xd8d8d8,metalness:.7,roughness:.3}),poles);
  const fT=ctex('t18',128,96,g=>{g.fillStyle='#fff';g.fillRect(0,0,128,96);g.fillStyle='rgba(0,0,0,.25)';for(let x=0;x<128;x+=16)for(let y=0;y<96;y+=16)if(((x+y)/16)%2)g.fillRect(x,y,16,16);
    g.fillStyle='#fff';g.font='900 26px Arial';g.textAlign='center';g.fillText('STORM',64,58);});
  const fm=S({map:fT,side:THREE.DoubleSide,roughness:.6,emissive:0x101010});
  fm.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.uniforms.uS=U.storm;sh.vertexShader='uniform float uT;\nuniform float uS;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float u=uv.x;float sp=10.0+8.0*uS;transformed.z+=sin(uT*sp-u*6.0+ip.x)*u*(.35+.45*uS);transformed.y+=sin(uT*sp*.7-u*4.0+ip.z)*u*.15;`);};fm.customProgramCacheKey=()=>'stormFlag';
  const fg=new THREE.PlaneGeometry(3.2,2,12,4);fg.translate(1.6,0,0);inst(fg,fm,flags,{shadow:false});}


KART_MAPS.push({id:ID,name:'Storm Gauntlet',tag:'Night storm',seed:911,
  desc:'A night storm on the coast: waves over the sea wall, a hurricane flight, a dive through a sunken ship, oil docks and lightning hairpins.',
  ctrl:CTRL,get height(){return heights();},get zones(){if(!ZC)ZC=zones();return ZC;},
  terrain:{rivers:[],n:241},noPosts:true,noStand:true,noFence:true,
  surfaces:SURF,weather:WEATHER,ambience:['rain','wind','waves','thunder','harbour'],hazards:ROAD_HZ,
  sky:0x1a2230,hemi:[0x9fb0c8,0x20242a],sun:0xb8c8ff,ground:['#3a4a3a','#344434'],asphalt:'#3a3d44',roof:0x2a3f5c,
  scenery:{kind:'none'},back:{kind:'none'},song:[132,9,0],
  real:{sky:A('sky'),sun:[.015,.316,-.949],fog:0x1a2230,fogFar:400,exp:1.55,light:[1.05,.75],sunC:0xb8c8ff,hemiG:0x262a30,bloom:.6,
    road:{tex:A('road'),color:0xc4c8d0,roughMap:true,env:1.5},scenery:'none'},
  build,frame});
})();
