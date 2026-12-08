/* ---------- Sky & Sea: the test map for the transform mechanic ----------
   A big lap on a grassy headland. Off a launch ramp you grow wings and FLY a long way across a sea bay (rings give boosts, balloons drift across),
   then later the road runs into a lagoon and you turn into a SUBMARINE (bubble streams push you, kelp and sea turtles slow you). Each zone lasts about 25 seconds.
   Pictures: the game's shared sky_sunny, grass, cliff rock, and the reef map's sand, caustics and kelp. */
(()=>{
let seed=733;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
const SEA=0;                                   // sea and lagoon water level
const U={t:{value:0}};                         // time for the water and the caustics
let C=null;                                    // things frame() animates

// how far (x,z) is from the middle of a zone's path, and the path's height there
function nearZone(Z,x,z,step=2){let bd=1e18,bj=0;for(let j=0;j<=Z.len;j+=step){const i=(Z.a+j)%N,p=P[i],d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;bj=j;}}
  return {d:Math.sqrt(bd),j:bj,y:P[(Z.a+bj)%N].y,u:bj/Z.len};}
const noise=(x,z)=>Math.sin(x*.023+1.1)*Math.sin(z*.019+.7)*.6+Math.sin(x*.051-.4)*Math.sin(z*.047+1.3)*.3+Math.sin((x-z)*.11)*.1;

// the ground: a grassy plateau, sea cliffs down into the bay under the flight, a sandy lagoon under the dive
function reshape(){const T0=TERR,n=T0.n,step=T0.step,x0=T0.x0,h=T0.h,AIR=ZONES.find(z=>z.air),SUB=ZONES.find(z=>!z.air);
  for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){const x=x0+ix*step,z=x0+iz*step,id=iz*n+ix;
    const rd=nearestRoad(x,z,70),dR=rd?rd.d:99;
    let H=4.2+Math.abs(noise(x,z))*(1+9*sstep(20,110,dR))+22*sstep(200*K,270*K,Math.max(Math.abs(x),Math.abs(z)));
    // the sea to the east and the bay that cuts in under the flight
    let sea=sstep(176*K,198*K,x+noise(x*2,z*2)*8);
    if(AIR){const q=nearZone(AIR,x,z,1),mid=sstep(.04,.16,q.u)*sstep(.96,.84,q.u);sea=Math.max(sea,mid*sstep(40,24,q.d+noise(x*3,z*3)*6));}
    if(sea>0){const fl=-9+Math.abs(noise(x*1.7,z*1.7))*3;H=H+(fl-H)*sstep(0,.55,sea);}
    // the lagoon: deep under the dive path, a sandy slope up to the shore
    if(SUB){const q=nearZone(SUB,x,z,2),Z=SUB,u=q.u,open=sstep(0,.12,u)*sstep(1,.88,u);
      const deep=q.y-Z.ry*open-1.6,shore=SEA-1.2-2.5*open;
      if(q.d<46){const t=sstep(10,42,q.d+noise(x*2.3,z*2.3)*5),bed=deep+(shore-deep)*sstep(10,26,q.d),lake=Math.min(bed+(H-bed)*t,H);H=q.d<26?Math.min(lake,bed+(SEA+1.5-bed)*sstep(18,40,q.d)):Math.min(H,lake);}}
    if(rd&&!rd.q.bridge){const q=rd.q;let t=sstep(q.hw+1.5,q.hw+12,dR);
      if(q.edge){const along=((x-q.x)*T[q.i].x+(z-q.z)*T[q.i].z)*q.edge;if(along>0)t=Math.max(t,sstep(0,2.5,along));}   // past the end of the road (the cliff, the lagoon): no flat road ground
      H=(q.y-.3)+(H-(q.y-.3))*t;}   // flat ground right next to the road
    h[id]=H;}
  let ter=null;world.traverse(o=>{if(o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.widthSegments===n-1)ter=o;});
  if(ter){const pa=ter.geometry.attributes.position;for(let i=0;i<pa.count;i++){const ix=Math.round((pa.getX(i)-x0)/step),iz=Math.round((pa.getZ(i)-x0)/step);pa.setY(i,h[iz*n+ix]);}
    pa.needsUpdate=true;ter.geometry.computeVertexNormals();ter.material=groundMat();ter.receiveShadow=true;}}

// grass on top, white cliff rock where steep, sand near and under the water, with moving sunlight nets (caustics) under water
function groundMat(){
  const m=new THREE.MeshStandardMaterial({map:atex('grass_color.jpg',{rep:[1,1]}),normalMap:atex('grass_normal.jpg',{srgb:false}),roughness:.95,color:0xc6d6a0});
  m.onBeforeCompile=sh=>{sh.uniforms.sandMap={value:atex('reef/sand_color.jpg')};sh.uniforms.rockMap={value:atex('coast/cliff_color.jpg')};sh.uniforms.caust={value:atex('reef/caustics.jpg',{srgb:false})};sh.uniforms.uT=U.t;injectWorldPos(sh);
    sh.vertexShader=sh.vertexShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n  vWN=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader=sh.fragmentShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;\nuniform sampler2D sandMap;\nuniform sampler2D rockMap;\nuniform sampler2D caust;\nuniform float uT;')
      .replace('#include <map_fragment>',`vec4 texelColor=texture2D(map,vWP.xz*.09);texelColor=mapTexelToLinear(texelColor);diffuseColor*=texelColor;
    float pn=sin(vWP.x*.043+1.7)*sin(vWP.z*.051-.3)+.5*sin(vWP.x*.11+vWP.z*.07);diffuseColor.rgb*=.88+.12*pn;
    vec3 sd=pow(texture2D(sandMap,vWP.xz*.09).rgb,vec3(2.2))*vec3(1.0,.93,.8);
    float sw=1.0-smoothstep(${(SEA+.6).toFixed(2)},${(SEA+2.4).toFixed(2)},vWP.y+.6*pn);diffuseColor.rgb=mix(diffuseColor.rgb,sd,sw);
    vec3 an=abs(normalize(vWN));an=pow(an,vec3(3.0));an/=an.x+an.y+an.z;
    vec3 rk=texture2D(rockMap,vWP.zy*.05).rgb*an.x+texture2D(rockMap,vWP.xz*.05).rgb*an.y+texture2D(rockMap,vWP.xy*.05).rgb*an.z;rk=pow(rk,vec3(2.2))*1.1;
    float steep=smoothstep(.82,.6,abs(vWN.y));diffuseColor.rgb=mix(diffuseColor.rgb,rk,steep);
    float wet=1.0-smoothstep(${(SEA-.2).toFixed(2)},${(SEA+.5).toFixed(2)},vWP.y);diffuseColor.rgb*=1.0-.25*wet;
    float dep=clamp((${SEA.toFixed(2)}-vWP.y)/9.0,0.0,1.0);diffuseColor.rgb*=mix(vec3(1.0),vec3(.32,.62,.68),smoothstep(0.0,.6,dep));`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float uw=1.0-smoothstep(${(SEA-1.5).toFixed(2)},${(SEA-.2).toFixed(2)},vWP.y);
    float ca=texture2D(caust,vWP.xz*.05+vec2(uT*.02,uT*.013)).r,cb=texture2D(caust,vWP.xz*.071+vec2(-uT*.015,uT*.018)).r;
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(.65,.95,1.0)*pow(min(ca,cb)*1.8,1.6)*1.4*uw;`);};
  m.customProgramCacheKey=()=>'skyseaGround';return m;}

// the water: one big sheet at sea level (the bay, the open sea and the lagoon), seen from above and from below
function water(){const nm=atex('j_water_normal.jpg',{srgb:false,rep:[60,60]});
  const m=new THREE.MeshStandardMaterial({color:0x0f5b73,roughness:.08,metalness:.1,normalMap:nm,normalScale:new THREE.Vector2(.35,.35),transparent:true,opacity:.82,side:THREE.DoubleSide,envMapIntensity:1});
  m.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.fragmentShader='uniform float uT;\n'+sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    if(!gl_FrontFacing){diffuseColor.rgb=vec3(.35,.75,.85);}`);};
  const g=new THREE.PlaneGeometry(2600,2600,1,1);g.rotateX(-Math.PI/2);const w=new THREE.Mesh(g,m);w.position.y=SEA;w.renderOrder=2;world.add(w);
  WATER.push(nm);return w;}

// kelp: tall swaying ribbons (crossed pictures) on the lagoon floor, thicker in the patches that slow you down
function kelp(Z){const tex=atex('reef/kelp.png');const m=new THREE.MeshStandardMaterial({map:tex,transparent:true,alphaTest:.35,side:THREE.DoubleSide,roughness:.8,color:0x9fbf6a});
  m.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float sw=max(0.0,position.y)*.08;transformed.x+=sin(uT*1.3+instanceMatrix[3].x*.3+position.y*.4)*sw;transformed.z+=cos(uT*1.1+instanceMatrix[3].z*.3+position.y*.3)*sw*.6;`);};
  const g=new THREE.PlaneGeometry(1.8,1,1,6);g.translate(0,.5,0);const g2=g.clone().rotateY(Math.PI/2);
  const geo=new THREE.BufferGeometry();{const a=g.attributes,b=g2.attributes;const pos=[...a.position.array,...b.position.array],uv=[...a.uv.array,...b.uv.array],nor=[...a.normal.array,...b.normal.array];
    const ix=[...g.index.array,...g2.index.array.map(v=>v+a.position.count)];geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));geo.setIndex(ix);}
  const spots=[];
  for(const k of Z.kelp)for(let q=0;q<16;q++){const j=k.j+(rnd()-.5)*k.r*2/SPACING,b=zoneBase(Z,j),x=k.x+(rnd()-.5)*k.r*1.8;spots.push([b.x+b.nx*x,b.z+b.nz*x,6+rnd()*4]);}
  for(let q=0;q<320;q++){const j=Z.len*(.08+rnd()*.84),b=zoneBase(Z,j),s=rnd()<.5?-1:1,x=s*(Z.r+2+rnd()*16);spots.push([b.x+b.nx*x,b.z+b.nz*x,4+rnd()*6]);}
  const im=new THREE.InstancedMesh(geo,m,spots.length),o=new THREE.Object3D();
  spots.forEach(([x,z,hh],q)=>{const y=terrainAt(x,z);o.position.set(x,y-.2,z);o.rotation.set(0,rnd()*Math.PI,0);o.scale.set(1+rnd()*.5,Math.max(1,Math.min(hh,SEA-y-1.2)),1);o.updateMatrix();im.setMatrixAt(q,o.matrix);});
  world.add(im);}

// sea stacks and rocks in the bay, clouds at flying height, buoys marking the lagoon
function props(){const AIR=ZONES.find(z=>z.air),SUB=ZONES.find(z=>!z.air);
  const rockM=new THREE.MeshStandardMaterial({map:atex('coast/cliff_color.jpg',{rep:[2,2]}),normalMap:atex('coast/cliff_normal.jpg',{srgb:false,rep:[2,2]}),roughness:.9,color:0xd8d2c8});
  const stack=(x,z,r,hh)=>{const g=new THREE.CylinderGeometry(r*.7,r,hh,9,5);const pa=g.attributes.position;for(let i=0;i<pa.count;i++){const a=Math.atan2(pa.getZ(i),pa.getX(i)),y=pa.getY(i);const f=1+.18*Math.sin(a*3+y*.4)+.1*Math.sin(a*7);pa.setX(i,pa.getX(i)*f);pa.setZ(i,pa.getZ(i)*f);}
    g.computeVertexNormals();const m=new THREE.Mesh(g,rockM);m.position.set(x,-9+hh/2,z);m.castShadow=true;world.add(m);};
  if(AIR){for(const [u,side,r,hh] of [[.14,-1,5,24],[.2,1,4,18],[.3,1,5,26],[.36,-1.3,6,34],[.42,-1,4,20],[.5,1.6,3,14],[.6,1,6,30],[.66,-1.5,5,28],[.72,-1,4.5,22],[.8,1.2,5,24],[.88,-1,4,18]]){const b=zoneBase(AIR,u*AIR.len),x=side*(AIR.r+8);stack(b.x+b.nx*x,b.z+b.nz*x,r,hh);}
    const cm=new THREE.SpriteMaterial({map:atex('cloud.png'),transparent:true,opacity:.85,depthWrite:false,fog:true});
    for(let q=0;q<40;q++){const b=zoneBase(AIR,AIR.len*(.1+rnd()*.8)),s=rnd()<.5?-1:1,x=s*(AIR.r+6+rnd()*30),sp=new THREE.Sprite(cm);sp.position.set(b.x+b.nx*x,b.y+4+rnd()*14,b.z+b.nz*x);const sc=14+rnd()*16;sp.scale.set(sc,sc*.5,1);world.add(sp);}}
  if(SUB){const bm=new THREE.MeshStandardMaterial({color:0xff5a36,roughness:.5}),wm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.5});C.buoys=[];
    for(let q=0;q<16;q++){const b=zoneBase(SUB,SUB.len*(.08+q*.056)),x=(q%2?1:-1)*(SUB.r+3),g=new THREE.Group();g.add(new THREE.Mesh(new THREE.CylinderGeometry(.55,.7,1.3,12),q%2?bm:wm));
      g.position.set(b.x+b.nx*x,SEA+.3,b.z+b.nz*x);world.add(g);C.buoys.push(g);}
    const rk=new THREE.DodecahedronGeometry(1.4,0),wetRock=new THREE.MeshStandardMaterial({map:rockM.map,normalMap:rockM.normalMap,roughness:.85,color:0x5d7177});for(let q=0;q<60;q++){const b=zoneBase(SUB,SUB.len*(.1+rnd()*.8)),x=(rnd()<.5?-1:1)*(SUB.r+1+rnd()*12),m=new THREE.Mesh(rk,wetRock),px=b.x+b.nx*x,pz=b.z+b.nz*x;
      m.position.set(px,terrainAt(px,pz)+.3,pz);m.scale.set(1+rnd()*1.5,.6+rnd(),1+rnd()*1.5);m.rotation.set(rnd()*3,rnd()*3,0);world.add(m);}}}

// the terrain engine adds jungle things (trees, palms, big-leaf plants, rocks): this map is an open grassy headland instead
function clearJungle(){const kill=[],tc=k=>texCache[k];
  const bad=new Set([tc('leaves.png|1,1'),tc('j_frond.png|1,1'),tc('bark_color.jpg|1,3'),tc('j_rock_color.jpg|1,1')].filter(Boolean));
  world.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(Array.isArray(m)){if(o.geometry.parameters&&o.geometry.parameters.width===4.6)kill.push(o);return;}
    if(o.isInstancedMesh&&(bad.has(m.map)||m.color&&(m.color.getHex()===0xb9a58c||m.color.getHex()===0xb39d82)))kill.push(o);
    else if(o.geometry.type==='TubeGeometry'&&m.color&&m.color.getHex()===0x9b8460)kill.push(o);
    else if(o.geometry.type==='ShapeGeometry'&&o.position.y===29)kill.push(o);});
  for(const o of kill)o.parent.remove(o);
  for(const g of grassList)g.parent&&g.parent.remove(g);grassList.length=0;JPLANT_M=null;}

// moving obstacles: hot-air balloons drift across the flight path (a bump), big sea turtles swim across the dive (they slow you down)
// Each one sits at a place along its zone (u) and swings from side to side with time, so its path is a pure function of time.
const BALLOONS=[{u:.24,sp:.42,ph:0,dy:3},{u:.5,sp:.55,ph:2,dy:-1},{u:.68,sp:.37,ph:4,dy:5},{u:.84,sp:.5,ph:1,dy:0}];
const TURTLES=[{u:.3,sp:.33,ph:1,dy:-2},{u:.58,sp:.4,ph:3,dy:-3},{u:.78,sp:.3,ph:5,dy:-1}];
const _mp=BALLOONS.concat(TURTLES).map(()=>({x:0,y:-60,z:0}));
function moverPath(list,k,air,t){const o=_mp[(air?0:BALLOONS.length)+k],Z=ZONES.find(z=>z.air===air);if(!Z){o.y=-60;return o;}
  const m=list[k],b=zoneBase(Z,m.u*Z.len),x=Math.sin(t*m.sp+m.ph)*Z.r*.85;
  o.x=b.x+b.nx*x;o.z=b.z+b.nz*x;o.y=b.y+m.dy+Math.sin(t*.6+m.ph)*(air?3:1.5);return o;}
function moverMeshes(){C.bal=BALLOONS.map((m,q)=>{const g=new THREE.Group(),cols=[0xff5a36,0xffc83d,0x3db6ff,0x9b5cff];
    const env=new THREE.Mesh(new THREE.SphereGeometry(3.4,18,14),new THREE.MeshStandardMaterial({color:cols[q%4],roughness:.6}));env.scale.set(1,1.2,1);env.position.y=1.2;g.add(env);
    const band=new THREE.Mesh(new THREE.TorusGeometry(3.2,.25,8,24),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.6}));band.rotation.x=Math.PI/2;band.position.y=.6;g.add(band);
    const bk=new THREE.Mesh(new THREE.BoxGeometry(1.4,1,1.4),new THREE.MeshStandardMaterial({color:0x8a5a33,roughness:.9}));bk.position.y=-3.4;g.add(bk);
    for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const r=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,3,4),bk.material);r.position.set(sx*.9,-2,sz*.9);r.rotation.set(sz*.25,0,-sx*.25);g.add(r);}
    g.traverse(o=>{if(o.isMesh)o.castShadow=true;});return g;});
  C.tur=TURTLES.map(()=>{const g=new THREE.Group(),sh=new THREE.MeshStandardMaterial({color:0x5f7a3a,roughness:.7}),sk=new THREE.MeshStandardMaterial({color:0x9db07a,roughness:.8});
    const shell=new THREE.Mesh(new THREE.SphereGeometry(1.8,16,10),sh);shell.scale.set(1,.45,1.25);g.add(shell);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.55,12,8),sk);head.position.set(0,.1,2.3);g.add(head);
    g.fl=[];for(const [sx,sz,l] of [[-1,.8,1.6],[1,.8,1.6],[-1,-1.1,.9],[1,-1.1,.9]]){const f=new THREE.Mesh(new THREE.BoxGeometry(l,.12,.6),sk);f.position.set(sx*(1.4+l/2),0,sz);g.add(f);g.fl.push(f);}
    return g;});}
const MOVERS={air:BALLOONS.map((m,k)=>({kind:'mover',get mesh(){return C&&C.bal&&C.bal[k];},path:t=>moverPath(BALLOONS,k,true,t),r:3.6,effect:'bump'})),
  water:TURTLES.map((m,k)=>({kind:'mover',get mesh(){return C&&C.tur&&C.tur[k];},path:t=>moverPath(TURTLES,k,false,t),r:2.4,effect:'slow'}))};

function build(def){seed=733;C={};U.t.value=0;clearJungle();reshape();water();const SUB=ZONES.find(z=>!z.air);if(SUB)kelp(SUB);props();moverMeshes();}
function frame(dt){if(!C)return;U.t.value+=dt;if(C.tur)for(const g of C.tur)g.fl.forEach((f,q)=>{f.rotation.x=Math.sin(U.t.value*3+q)*.5;});if(C.buoys)for(let q=0;q<C.buoys.length;q++){const g=C.buoys[q];g.position.y=SEA+.3+Math.sin(U.t.value*1.6+q)*.12;g.rotation.z=Math.sin(U.t.value*1.2+q*2)*.08;}}

// the whole map is drawn at K times its first size, so the flight and the dive last about 25 seconds each (they were 5-6 s)
const K=2.6,k=([x,z])=>[x*K,z*K];
KART_MAPS.push({id:'skysea',name:'Sky & Sea',tag:'Fly & Dive',desc:'Launch off the cliff and FLY a long way across the bay through boost rings, then dive deep into the lagoon as a SUBMARINE.',seed:733,
  ctrl:[[-60,-122],[20,-124],[90,-117],[138,-95],[160,-50],[163,0],[158,55],[128,112],[70,145],[0,150],[-60,138],[-108,106],[-148,62],[-165,5],[-160,-52],[-132,-100],[-100,-118]].map(k),
  height:[[k([-60,-122]),4],[k([138,-95]),4],[k([-24,147]),4,'lin'],[k([-58,139]),.7,'lin'],[k([-150,-80]),.7],[k([-122,-108]),4,'lin']],
  zones:[
    {kind:'air',a:k([150,-80]),b:k([-24,147]),r:18,alt:[[0,0],[.12,10],[.26,22],[.36,8],[.48,6],[.6,18],[.72,26],[.86,12],[1,0]],ramp:{len:34,rise:3},
      rings:[.08,.15,[.22,0,4],[.3,-5,1],[.38,5,-2],[.46,0,-3],.54,[.62,-4,3],[.7,0,4],[.78,4,1],[.86,-3,-1],[.93,0,0]],wind:{strength:.35,gusts:true},hazards:MOVERS.air},
    {kind:'water',a:k([-62,137]),b:k([-150,-80]),r:13,ry:5.5,surface:0,depth:[[0,0],[.1,8],[.25,14],[.4,9],[.55,16],[.7,10],[.88,7],[1,0]],
      currents:[[.16,.3,0,0],[.44,.56,-4,-1],[.74,.86,3,1]],rings:[[.1,0,-1.5],[.22,3,-2],[.34,-3,0],[.47,0,-2],[.6,0,0],[.7,-3,-1.5],[.8,3,1],[.92,0,1]],
      kelp:[[.2,7,4],[.32,-7,4],[.5,6.5,4],[.64,-6.5,4],[.82,6.5,3.5]],hazards:MOVERS.water}],
  terrain:{rivers:[],size:1200,n:321},noPosts:true,noFence:true,
  sky:0x9fcbe8,hemi:[0xffffff,0x6a7a5a],sun:0xfff4e0,ground:['#8fbf6a','#86b462'],asphalt:'#4a4f58',roof:0x2a7fd4,
  scenery:{kind:'none'},back:{kind:'none'},song:[124,2,3],
  real:{sky:'sky_sunny',sun:[.5,.62,.6],fog:0xc4dbe8,fogFar:1500,exp:1.3,light:[.62,2.1],sunC:0xfff2de,hemiG:0x6f7a5c,bloom:.3},
  build,frame});
})();
