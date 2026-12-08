/* ---------- Sky & Sea: the test map for the transform mechanic ----------
   A short lap on a grassy headland. Off a launch ramp you grow wings and FLY across a sea bay (rings give boosts),
   then later the road runs into a lagoon and you turn into a SUBMARINE (bubble streams push you, kelp slows you).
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
    let H=4.2+Math.abs(noise(x,z))*(1+9*sstep(20,110,dR))+22*sstep(200,270,Math.max(Math.abs(x),Math.abs(z)));
    // the sea to the east and the bay that cuts in under the flight
    let sea=sstep(176,198,x+noise(x*2,z*2)*8);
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
  const g=new THREE.PlaneGeometry(1400,1400,1,1);g.rotateX(-Math.PI/2);const w=new THREE.Mesh(g,m);w.position.y=SEA;w.renderOrder=2;world.add(w);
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
  for(let q=0;q<160;q++){const j=Z.len*(.08+rnd()*.84),b=zoneBase(Z,j),s=rnd()<.5?-1:1,x=s*(Z.r+2+rnd()*16);spots.push([b.x+b.nx*x,b.z+b.nz*x,4+rnd()*6]);}
  const im=new THREE.InstancedMesh(geo,m,spots.length),o=new THREE.Object3D();
  spots.forEach(([x,z,hh],q)=>{const y=terrainAt(x,z);o.position.set(x,y-.2,z);o.rotation.set(0,rnd()*Math.PI,0);o.scale.set(1+rnd()*.5,Math.max(1,Math.min(hh,SEA-y-1.2)),1);o.updateMatrix();im.setMatrixAt(q,o.matrix);});
  world.add(im);}

// sea stacks and rocks in the bay, clouds at flying height, buoys marking the lagoon
function props(){const AIR=ZONES.find(z=>z.air),SUB=ZONES.find(z=>!z.air);
  const rockM=new THREE.MeshStandardMaterial({map:atex('coast/cliff_color.jpg',{rep:[2,2]}),normalMap:atex('coast/cliff_normal.jpg',{srgb:false,rep:[2,2]}),roughness:.9,color:0xd8d2c8});
  const stack=(x,z,r,hh)=>{const g=new THREE.CylinderGeometry(r*.7,r,hh,9,5);const pa=g.attributes.position;for(let i=0;i<pa.count;i++){const a=Math.atan2(pa.getZ(i),pa.getX(i)),y=pa.getY(i);const f=1+.18*Math.sin(a*3+y*.4)+.1*Math.sin(a*7);pa.setX(i,pa.getX(i)*f);pa.setZ(i,pa.getZ(i)*f);}
    g.computeVertexNormals();const m=new THREE.Mesh(g,rockM);m.position.set(x,-9+hh/2,z);m.castShadow=true;world.add(m);};
  if(AIR){for(const [u,side,r,hh] of [[.3,1,5,26],[.42,-1,4,20],[.6,1,6,30],[.72,-1,4.5,22],[.5,1.6,3,14]]){const b=zoneBase(AIR,u*AIR.len),x=side*(AIR.r+8);stack(b.x+b.nx*x,b.z+b.nz*x,r,hh);}
    const cm=new THREE.SpriteMaterial({map:atex('cloud.png'),transparent:true,opacity:.85,depthWrite:false,fog:true});
    for(let q=0;q<14;q++){const b=zoneBase(AIR,AIR.len*(.1+rnd()*.8)),s=rnd()<.5?-1:1,x=s*(AIR.r+6+rnd()*30),sp=new THREE.Sprite(cm);sp.position.set(b.x+b.nx*x,b.y+4+rnd()*14,b.z+b.nz*x);const sc=14+rnd()*16;sp.scale.set(sc,sc*.5,1);world.add(sp);}}
  if(SUB){const bm=new THREE.MeshStandardMaterial({color:0xff5a36,roughness:.5}),wm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.5});C.buoys=[];
    for(let q=0;q<10;q++){const b=zoneBase(SUB,SUB.len*(.12+q*.085)),x=(q%2?1:-1)*(SUB.r+3),g=new THREE.Group();g.add(new THREE.Mesh(new THREE.CylinderGeometry(.55,.7,1.3,12),q%2?bm:wm));
      g.position.set(b.x+b.nx*x,SEA+.3,b.z+b.nz*x);world.add(g);C.buoys.push(g);}
    const rk=new THREE.DodecahedronGeometry(1.4,0),wetRock=new THREE.MeshStandardMaterial({map:rockM.map,normalMap:rockM.normalMap,roughness:.85,color:0x5d7177});for(let q=0;q<26;q++){const b=zoneBase(SUB,SUB.len*(.1+rnd()*.8)),x=(rnd()<.5?-1:1)*(SUB.r+1+rnd()*12),m=new THREE.Mesh(rk,wetRock),px=b.x+b.nx*x,pz=b.z+b.nz*x;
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

function build(def){seed=733;C={};U.t.value=0;clearJungle();reshape();water();const SUB=ZONES.find(z=>!z.air);if(SUB)kelp(SUB);props();}
function frame(dt){if(!C)return;U.t.value+=dt;if(C.buoys)for(let q=0;q<C.buoys.length;q++){const g=C.buoys[q];g.position.y=SEA+.3+Math.sin(U.t.value*1.6+q)*.12;g.rotation.z=Math.sin(U.t.value*1.2+q*2)*.08;}}

KART_MAPS.push({id:'skysea',name:'Sky & Sea',tag:'Fly & Dive',desc:'Launch off the cliff and FLY across the bay through boost rings, then dive into the lagoon as a SUBMARINE.',seed:733,
  ctrl:[[-60,-122],[20,-124],[90,-117],[138,-95],[160,-50],[163,0],[158,55],[128,112],[70,145],[0,150],[-60,138],[-108,106],[-148,62],[-165,5],[-160,-52],[-132,-100],[-100,-118]],
  height:[[[-60,-122],4],[[138,-95],4],[[70,145],4],[[-40,142],4,'lin'],[[-100,112],.7,'lin'],[[-160,-40],.7],[[-122,-108],4,'lin']],
  zones:[
    {kind:'air',a:[162,-22],b:[52,148],r:16,alt:[[0,0],[.22,9],[.5,13],[.78,9],[1,0]],ramp:{len:34,rise:3},rings:[.2,.32,[.44,0,3],.56,.68,[.8,0,0]]},
    {kind:'water',a:[-118,98],b:[-163,-38],r:11,ry:4.5,surface:0,depth:[[0,0],[.18,7],[.5,8],[.82,7],[1,0]],currents:[[.3,.6,0,0]],rings:[[.2,0,-1.5],[.45,0,0],[.7,-3,-1.5],[.86,2.5,1]],kelp:[[.22,6,3.5],[.4,-6.5,3.5],[.72,6.5,3.5]]}],
  terrain:{rivers:[]},noPosts:true,noFence:true,
  sky:0x9fcbe8,hemi:[0xffffff,0x6a7a5a],sun:0xfff4e0,ground:['#8fbf6a','#86b462'],asphalt:'#4a4f58',roof:0x2a7fd4,
  scenery:{kind:'none'},back:{kind:'none'},song:[124,2,3],
  real:{sky:'sky_sunny',sun:[.5,.62,.6],fog:0xc4dbe8,fogFar:1000,exp:1.3,light:[.62,2.1],sunC:0xfff2de,hemiG:0x6f7a5c,bloom:.3},
  build,frame});
})();
