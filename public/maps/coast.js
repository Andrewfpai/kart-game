/* ---------- Cliffside Coast: a cliff-top road above a real-looking sea, down to a sandy beach and a wooden pier ----------
   Sky: Poly Haven "table_mountain_1_puresky". Textures: Poly Haven coast_sand_01, marble_cliff_04, stacked_stone_wall (all CC0).
   The sea, its foam, the boats, the lighthouse, the gulls and the pier are built here (no outside pictures). */
(()=>{
let seed=419;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};   // our own repeatable random numbers
const SEA_Y=-1.2;            // sea level
const SHORE_OFF=20,CLIFF_OFF=17;          // the beach: how far the waterline is from the middle of the beach road
let C=null;                  // things the frame() function animates
const U={t:{value:0}};       // time for the waves (one value shared by the sea's shader)

// signed distance to the coastline (positive = out at sea). The coastline is a line with the sea on its left.
function makeShore(){
  const pts=[[186,-330],[184,-200]];
  // the coast follows the road: close below the cliff road on the east side, a wider beach in the north
  const run=[];for(let i=0;i<N;i++){const p=P[i];if(p.x>118&&p.z>-138&&p.z<=128||p.z>128&&p.x<170&&p.x>-48)run.push(i);}
  for(let k=0;k<run.length;k+=4){const i=run[k],p=P[i],n=NR[i],o=p.z>105?SHORE_OFF:CLIFF_OFF;pts.push([p.x+n.x*o,p.z+n.z*o]);}
  pts.push([-75,140],[-140,152],[-220,158],[-340,162]);
  // drop points that turn back on themselves (the corner can make the offset line loop)
  const out=[pts[0]];for(let k=1;k<pts.length;k++){const a=out[out.length-1],b=pts[k];if(Math.hypot(b[0]-a[0],b[1]-a[1])>3)out.push(b);}
  return out;}
function shoreS(L,x,z){let best=1e9,sd=0;
  for(let k=0;k<L.length-1;k++){const [ax,az]=L[k],[bx,bz]=L[k+1],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l2)),px=ax+dx*t,pz=az+dz*t,d=Math.hypot(x-px,z-pz);
    if(d<best){best=d;const l=Math.sqrt(l2);sd=((x-px)*dz-(z-pz)*dx)/l;}}   // left of the line = sea = positive
  return sd>=0?best:-best;}

// reshape the ground: land follows the road height (no road on a dyke), hills inland, steep cliffs down to the sea
function reshapeTerrain(){
  const T0=TERR,n=T0.n,step=T0.step,x0=T0.x0,h=T0.h,L=makeShore();
  const pts=ROADPTS.filter((q,k)=>q.r<=0&&!q.bridge&&k%3===0);
  const mask=new Uint8Array(n*n*4);
  for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){const x=x0+ix*step,z=x0+iz*step,id=iz*n+ix;
    let sw=0,sy=0,dmin=1e9;for(const q of pts){const d2=(q.x-x)**2+(q.z-z)**2;if(d2<dmin)dmin=d2;const w=1/((d2+64)*(d2+64));sw+=w;sy+=q.y*w;}
    const dR=Math.sqrt(dmin),Hl=sy/sw,s=shoreS(L,x,z);
    const land=Hl-.25+Math.abs(hillN(x,z))*(.8+11*sstep(28,120,dR))+26*sstep(205,278,Math.max(Math.abs(x),Math.abs(z)));
    const bed=SEA_Y-.7-7*sstep(0,70,s),f=sstep(-8,1.5,s);let H=land+(bed-land)*f;
    const rd=nearestRoad(x,z,60);
    if(rd&&!rd.q.bridge){const q=rd.q,t=sstep(q.hw+2,q.hw+15,rd.d);H=t<=0?h[id]:(q.y-.3)+(H-(q.y-.3))*t;}
    h[id]=H;
    const sand=(1-sstep(16,38,-s))*(1-sstep(2.6,4.6,H));
    mask[id*4]=Math.max(0,Math.min(255,Math.round((H+12)/24*255)));mask[id*4+1]=Math.round(sand*255);mask[id*4+3]=255;}
  const tex=new THREE.DataTexture(mask,n,n,THREE.RGBAFormat);tex.magFilter=tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;
  // the ground mesh made by the engine: give it the new heights
  let ter=null;world.traverse(o=>{if(o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.widthSegments===n-1)ter=o;});
  if(ter){const pa=ter.geometry.attributes.position;for(let i=0;i<pa.count;i++){const ix=Math.round((pa.getX(i)-x0)/step),iz=Math.round((pa.getZ(i)-x0)/step);pa.setY(i,h[iz*n+ix]);}
    pa.needsUpdate=true;ter.geometry.computeVertexNormals();ter.material=groundMat(tex,T0);}
  return {L,tex};}

// grass on top, beach sand near the sea (wet and darker at the waterline), white cliff rock where it is steep
function groundMat(tex,T0){
  const m=new THREE.MeshStandardMaterial({map:atex('grass_color.jpg'),normalMap:atex('grass_normal.jpg',{srgb:false}),roughness:.95,color:0xc9d6a4});
  const sz=(T0.n*T0.step).toFixed(3),x0=T0.x0.toFixed(3);
  m.onBeforeCompile=sh=>{sh.uniforms.sandMap={value:atex('coast/sand_color.jpg')};sh.uniforms.rockMap={value:atex('coast/cliff_color.jpg')};sh.uniforms.terMask={value:tex};injectWorldPos(sh);
    sh.vertexShader=sh.vertexShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n  vWN=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader=sh.fragmentShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;\nuniform sampler2D sandMap;\nuniform sampler2D rockMap;\nuniform sampler2D terMask;').replace('#include <map_fragment>',`#include <map_fragment>
    float pn=sin(vWP.x*.043+1.7)*sin(vWP.z*.051-.3)+.5*sin(vWP.x*.11+vWP.z*.07);diffuseColor.rgb*=.9+.1*pn;
    vec2 tu=(vWP.xz-vec2(${x0}))/${sz}+vec2(.5/221.0);vec4 tm=texture2D(terMask,tu);
    vec3 sd=pow(texture2D(sandMap,vWP.xz*.11).rgb,vec3(2.2))*vec3(1.45,1.38,1.22);sd*=.85+.15*texture2D(sandMap,vWP.xz*.013).g;
    float sw=smoothstep(.15,.6,tm.g+.12*pn);diffuseColor.rgb=mix(diffuseColor.rgb,sd,sw);
    float wet=1.0-smoothstep(${(SEA_Y-.1).toFixed(2)},${(SEA_Y+.9).toFixed(2)},vWP.y);diffuseColor.rgb*=1.0-.4*wet;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,.9,.95),wet);
    vec3 an=abs(normalize(vWN));an=pow(an,vec3(3.0));an/=an.x+an.y+an.z;
    vec3 rk=texture2D(rockMap,vWP.zy*.06).rgb*an.x+texture2D(rockMap,vWP.xz*.06).rgb*an.y+texture2D(rockMap,vWP.xy*.06).rgb*an.z;rk=pow(rk,vec3(2.2))*1.05;
    float steep=smoothstep(.8,.58,abs(vWN.y));diffuseColor.rgb=mix(diffuseColor.rgb,rk,steep);`);};
  m.customProgramCacheKey=()=>'coastGround';return m;}

// the sea: long swells that move the surface, a moving ripple picture, shallow turquoise water and white foam at the beach
function sea(tex,T0){
  const nm=atex('j_water_normal.jpg',{srgb:false,rep:[90,90]});
  const m=new THREE.MeshStandardMaterial({color:0x123f55,roughness:.13,metalness:0,normalMap:nm,normalScale:new THREE.Vector2(.3,.3),envMapIntensity:.8});
  const sz=(T0.n*T0.step).toFixed(3),x0=T0.x0.toFixed(3);
  const WAVES=`
    float waveH(vec2 p,out vec2 g){float h=0.0;g=vec2(0.0);
      vec2 d=normalize(vec2(-.82,-.57));float k=.115,a=.26,ph=dot(d,p)*k-uT*1.05;h+=a*sin(ph);g+=a*k*cos(ph)*d;
      d=normalize(vec2(-.35,-.94));k=.19;a=.12;ph=dot(d,p)*k-uT*1.45;h+=a*sin(ph);g+=a*k*cos(ph)*d;
      d=normalize(vec2(-.97,.24));k=.31;a=.06;ph=dot(d,p)*k-uT*1.9;h+=a*sin(ph);g+=a*k*cos(ph)*d;
      return h;}`;
  m.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.uniforms.terMask={value:tex};
    sh.vertexShader=sh.vertexShader.replace('void main() {','uniform float uT;\nvarying float vH;\nvarying vec3 vSP;\n'+WAVES+'\nvoid main() {')
      .replace('#include <beginnormal_vertex>','vec2 wg;float wh=waveH(position.xz,wg);vec3 objectNormal=normalize(vec3(-wg.x,1.0,-wg.y));')
      .replace('#include <begin_vertex>','vec3 transformed=position;transformed.y+=wh;vH=wh;vSP=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('void main() {',`uniform float uT;\nuniform sampler2D terMask;\nvarying float vH;\nvarying vec3 vSP;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main() {`).replace('#include <color_fragment>',`#include <color_fragment>
      vec2 tu=(vSP.xz-vec2(${x0}))/${sz}+vec2(.5/221.0);float gh=texture2D(terMask,tu).r*24.0-12.0;
      float depth=(${SEA_Y.toFixed(2)}+vH)-gh;
      vec3 deep=vec3(.012,.06,.11),mid=vec3(.03,.16,.22),shal=vec3(.12,.40,.42);
      vec3 wc=mix(shal,mid,smoothstep(.0,2.5,depth));wc=mix(wc,deep,smoothstep(2.5,9.0,depth));
      float nz=vnoise(vSP.xz*.35+vec2(uT*.3,0.0))*.6+vnoise(vSP.xz*1.3-vec2(0.0,uT*.5))*.4;
      float band=smoothstep(.6,.95,sin(depth*3.2-uT*1.6+nz*2.5))*smoothstep(1.6,.15,depth);
      float foam=clamp(smoothstep(.4,.0,depth)*(.5+.6*nz)+band*.6*nz,0.0,1.0);
      foam+=smoothstep(.2,.34,vH)*.25*nz*smoothstep(12.0,3.0,depth);   // white caps on the biggest swells near the shore
      foam=clamp(foam,0.0,1.0);
      diffuseColor.rgb=mix(wc,vec3(.92,.95,.96),foam);`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n      roughnessFactor=mix(roughnessFactor,.85,foam);');};
  m.customProgramCacheKey=()=>'coastSea';
  const g=new THREE.PlaneGeometry(2600,2600,300,300);g.rotateX(-PI/2);
  const w=new THREE.Mesh(g,m);w.position.y=SEA_Y;w.receiveShadow=true;w.frustumCulled=false;world.add(w);
  return nm;}

// remove the jungle things the terrain engine adds (trees, palms, big-leaf plants, rope-bridge ropes and posts, sign, rocks)
function clearJungle(){
  const kill=[],tc=k=>texCache[k];
  const bad=new Set([tc('leaves.png|1,1'),tc('j_frond.png|1,1'),tc('bark_color.jpg|1,3'),tc('j_rock_color.jpg|1,1')].filter(Boolean));
  world.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(Array.isArray(m)){if(o.geometry.parameters&&o.geometry.parameters.width===4.6)kill.push(o);return;}
    if(o.isInstancedMesh&&(bad.has(m.map)||m.color&&(m.color.getHex()===0xb9a58c||m.color.getHex()===0xb39d82)))kill.push(o);
    else if(o.geometry.type==='TubeGeometry'&&m.color&&m.color.getHex()===0x9b8460)kill.push(o);
    else if(o.geometry.type==='ShapeGeometry'&&o.position.y===29)kill.push(o);});   // the flat land ring around jungle maps
  for(const o of kill)o.parent.remove(o);
  for(const g of grassList)g.parent&&g.parent.remove(g);grassList.length=0;JPLANT_M=null;}

const inst=(geo,mat,list,shadow=true)=>{if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length),o=new THREE.Object3D();
  list.forEach((a,j)=>{o.position.set(a[0],a[1],a[2]);o.rotation.set(a[4]||0,a[3]||0,a[6]||0,'YXZ');const s=a[5]??1;if(Array.isArray(s))o.scale.set(s[0],s[1],s[2]);else o.scale.setScalar(s);o.updateMatrix();im.setMatrixAt(j,o.matrix);});
  im.castShadow=shadow;im.receiveShadow=true;im.frustumCulled=false;world.add(im);return im;};

function build(def){
  clearJungle();
  const T0=TERR,{L,tex}=reshapeTerrain(),S=o=>new THREE.MeshStandardMaterial(o);
  const nm=sea(tex,T0);
  const F=FORKS[0],PIER=1;
  const shoreAt=(x,z)=>shoreS(L,x,z);
  const nearPier=(x,z,r)=>{if(!F)return false;for(let j=0;j<=F.len;j+=3){const i=(F.a+j)%N,c=ribC(i,PIER);if(Math.hypot(P[i].x+NR[i].x*c-x,P[i].z+NR[i].z*c-z)<r)return true;}return false;};

  // ---- the pier: wooden piles into the sea, posts and rails along both sides, lamps ----
  if(F){const wood=S({map:atex('j_planks_color.jpg',{rep:[1,3]}),color:0x9c8670,roughness:.9}),dark=S({map:atex('j_planks_color.jpg',{rep:[1,4]}),color:0x6e5a48,roughness:.95});
    const piles=[],posts=[],rails=[],lamps=[];let lastBridge=-1;
    for(let j=0;j<=F.len;j++){const i=(F.a+j)%N;if(!F.bridgeAt(i,PIER))continue;lastBridge=j;const p=P[i],n=NR[i],c=ribC(i,PIER),hw=HWF[i],y=roadY(i,PIER),h=HEAD[i];
      if(j%3===0)for(const w of [1,-1]){const x=p.x+n.x*(c+w*(hw-.35)),z=p.z+n.z*(c+w*(hw-.35)),g=Math.min(terrainAt(x,z),SEA_Y-.2);piles.push([x,(y+g)/2-.1,z,0,0,[1,y-g+.4,1]]);}
      if(j%2===0)for(const w of [1,-1]){const x=p.x+n.x*(c+w*(hw+.12)),z=p.z+n.z*(c+w*(hw+.12));posts.push([x,y+.55,z,h]);rails.push([x,y+1.08,z,h]);}
      if(j%22===11)lamps.push([p.x+n.x*(c+hw+.12),y,p.z+n.z*(c+hw+.12),h]);}
    inst(new THREE.CylinderGeometry(.24,.28,1,8),dark,piles);
    inst(new THREE.BoxGeometry(.16,1.1,.16),wood,posts);
    inst(new THREE.BoxGeometry(.1,.12,SPACING*2+.15),wood,rails);
    const lampM=S({color:0x2b2f33,roughness:.5,metalness:.6}),bulbM=S({color:0xfff2cc,emissive:0xffe2a0,emissiveIntensity:1.2});
    for(const [x,y,z,h] of lamps){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=h;world.add(g);
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,4.2,8),lampM);pole.position.y=2.1;g.add(pole);
      const head=new THREE.Mesh(new THREE.SphereGeometry(.28,12,8),bulbM);head.position.y=4.3;g.add(head);}
    // end of the pier: a sign and a red-white life ring
    const endI=(F.a+lastBridge)%N;C={pierEnd:endI};
    // the sign where the roads part: "Pier jump" to the left, "Beach sand" to the right
    let js=-1;for(let j=0;j<=F.len;j++){const i=(F.a+j)%N;if(ribC(i,PIER)-2*HWF[i]>5){js=j;break;}}
    if(js>0){const i=(F.a+js+3)%N,c=ribC(i,PIER)/2,x=P[i].x+NR[i].x*c,z=P[i].z+NR[i].z*c,y=Math.max(terrainAt(x,z),P[i].y);
      const tx=canvasTex(512,128,g=>{g.fillStyle='#5f4228';g.fillRect(0,0,512,128);g.fillStyle='rgba(0,0,0,.25)';for(let k=0;k<6;k++)g.fillRect(0,k*22+8,512,3);
        g.fillStyle='#f6ead0';g.font='bold 34px system-ui,sans-serif';g.textBaseline='middle';g.textAlign='left';g.fillText('◀ Pier jump',18,64);g.textAlign='right';g.fillText('Beach sand ▶',494,64);g.fillRect(254,18,4,92);});
      const board=new THREE.Mesh(new THREE.BoxGeometry(4.6,1.15,.12),[wood,wood,wood,wood,S({map:tx,roughness:.85}),wood]);board.position.set(x,y+2.3,z);board.lookAt(x-T[i].x,y+2.3,z-T[i].z);board.castShadow=true;world.add(board);
      for(const w of [-1.9,1.9]){const pst=new THREE.Mesh(new THREE.CylinderGeometry(.12,.14,2.6,8),wood);pst.position.set(x+NR[i].x*w,y+1.2,z+NR[i].z*w);world.add(pst);}}}

  // ---- sand on the beach road (it is a sandy track, and it slows you a little) ----
  if(F){const pos=[],uv=[],fade=[],idx=[];let k=0;const BEACH=0;
    for(let j=0;j<=F.len;j++){const i=(F.a+j)%N,sep=SEPM[i]-2*HWF[i];const a=sstep(-6,8,sep);
      const p=P[i],n=NR[i],c=ribC(i,BEACH),hw=HWF[i]+.25,y=roadY(i,BEACH)+.035;
      pos.push(p.x+n.x*(c+hw),y,p.z+n.z*(c+hw),p.x+n.x*(c-hw),y,p.z+n.z*(c-hw));uv.push(0,j*SPACING/5,hw*2/5,j*SPACING/5);fade.push(a,a);
      if(j<F.len){const q=k*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);}k++;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('fade',new THREE.Float32BufferAttribute(fade,1));g.setIndex(idx);g.computeVertexNormals();
    const m=S({map:atex('coast/sand_color.jpg'),normalMap:atex('coast/sand_normal.jpg',{srgb:false}),roughness:1,color:0xffffff,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8});
    m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('void main() {','attribute float fade;\nvarying float vF;\nvoid main() {\n  vF=fade;');
      sh.fragmentShader=sh.fragmentShader.replace('void main() {','varying float vF;\nvoid main() {').replace('#include <map_fragment>',`#include <map_fragment>
      float edge=abs(vUv.x/(${(2*HWF[F.a]+.5).toFixed(2)}/5.0)-.5)*2.0;float tracks=.88+.12*smoothstep(.05,.0,abs(abs(edge-.5)-.12));
      diffuseColor.rgb*=tracks*vec3(1.35,1.3,1.18);diffuseColor.a*=vF*(1.0-smoothstep(.9,1.0,edge)*.6);`);};
    m.customProgramCacheKey=()=>'coastSandRoad';
    const r=new THREE.Mesh(g,m);r.receiveShadow=true;r.renderOrder=2;world.add(r);}

  // ---- a low dry-stone wall on the sea side wherever the road runs along the top of a cliff ----
  {const wallM=triMat('coast/wall',{scale:.8,color:0xe8e2d8}),blocks=[],caps=[];
    for(let i=0;i<N;i+=2){if(FKI[i]>=0||GAP[i])continue;const p=P[i],n=NR[i];
      for(const w of [1,-1]){let lo=1e9;for(let o=HW+6;o<=HW+26;o+=4)lo=Math.min(lo,terrainAt(p.x+n.x*w*o,p.z+n.z*w*o));if(p.y-lo<4)continue;
        const xw=p.x+n.x*w*(HW+1.15),zw=p.z+n.z*w*(HW+1.15),ry=HEAD[i]+Math.atan(SLOPE[i])*0;
        blocks.push([xw,p.y+.38,zw,HEAD[i],-Math.atan(SLOPE[i]),[.62,.85,SPACING*2+.12]]);caps.push([xw,p.y+.84,zw,HEAD[i],-Math.atan(SLOPE[i]),[.74,.12,SPACING*2+.12]]);}}
    inst(new THREE.BoxGeometry(1,1,1),wallM,blocks);inst(new THREE.BoxGeometry(1,1,1),triMat('coast/wall',{scale:1.4,color:0xd2cbc0}),caps,false);}

  // ---- rocks along the foot of the cliffs and in the surf ----
  {const rockM=triMat('coast/cliff',{scale:.22,color:0xf2efe8}),rocks=[];
    for(let k=0;k<L.length-1;k++){const [ax,az]=L[k],[bx,bz]=L[k+1],len=Math.hypot(bx-ax,bz-az);
      for(let d=0;d<len;d+=7){const t=d/len,x=ax+(bx-ax)*t+r2(5),z=az+(bz-az)*t+r2(5);if(Math.abs(x)>270||Math.abs(z)>270)continue;
        const gy=terrainAt(x,z);if(gy>3||nearPier(x,z,9)||distToTrack(x,z)<HW+6)continue;
        const sz=.6+rnd()*rnd()*3.2;rocks.push([x,Math.max(gy,SEA_Y-1.5)+sz*.15,z,rnd()*TAU,0,[sz*1.2,sz*.8,sz]]);}}
    inst(lumpy(new THREE.DodecahedronGeometry(1,2),.16,1.4),rockM,rocks);}

  // ---- trees inland, palms by the beach ----
  {const M=realMats(),shapes=[treeShape(),treeShape(),treeShape()],spots=[[],[],[]];
    const fr=atex('j_frond.png'),frondM=S({map:fr,alphaTest:.5,side:THREE.DoubleSide,roughness:.8,color:0x9fb487});frondM.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:fr,alphaTest:.5});
    const palms=[palmShape(),palmShape()],pspots=[[],[]];
    let made=0;for(let t=0;t<3000&&made<170;t++){const x=r2(260),z=r2(260),d=distToTrack(x,z),s=shoreAt(x,z);if(d<HW+7||s>-14)continue;const y=terrainAt(x,z);if(y<3)continue;
      spots[made%3].push([x,z,.8+rnd()*.5,rnd()*TAU,y-.3]);if(d<40)colliders.push({x,z,r:.6});made++;}
    made=0;for(let t=0;t<2500&&made<46;t++){const i=Math.floor(rnd()*N),p=P[i];if(p.y>3.5)continue;const w=rnd()<.6?1:-1,off=HW+4+rnd()*14,x=p.x+NR[i].x*w*off,z=p.z+NR[i].z*w*off;
      const s=shoreAt(x,z),y=terrainAt(x,z);if(s>-4||y<SEA_Y+.4||distToTrack(x,z)<HW+3||nearPier(x,z,8))continue;pspots[made%2].push([x,z,.85+rnd()*.35,rnd()*TAU,y-.2]);colliders.push({x,z,r:.5});made++;}
    plantTrees(shapes,spots,{bark:M.bark,leaf:M.leaves});plantTrees(palms,pspots,{bark:M.bark,leaf:frondM});}

  // ---- grass blades on the cliff-top meadows ----
  {const L2=gfxLevel(),cnt={vlow:2500,low:7000,med:15000,high:28000}[L2]||8000,parts=[];
    for(const a of [0,PI/2]){const g=new THREE.PlaneGeometry(1,1);g.translate(0,.5,0);g.rotateY(a);const na=g.attributes.normal;for(let i=0;i<na.count;i++)na.setXYZ(i,0,1,0);parts.push(g);}
    const im=new THREE.InstancedMesh(mergeGeos(parts),realMats().grass,cnt),o=new THREE.Object3D();let c=0;
    for(let t=0;t<cnt*4&&c<cnt;t++){const q=ROADPTS[Math.floor(Math.random()*ROADPTS.length)],sd=Math.random()<.5?1:-1,d=q.hw+1.5+Math.min(45,-Math.log(1-Math.random())*8),x=q.x+q.nx*sd*d+r2(2),z=q.z+q.nz*sd*d+r2(2);
      if(distToTrack(x,z)<HW+1.2||shoreAt(x,z)>-12)continue;const y=terrainAt(x,z);if(y<2.8)continue;const w=.5+Math.random()*.5,hh=.16+Math.random()*.2+Math.min(.35,(d-HW)*.01);
      o.position.set(x,y-.05,z);o.rotation.set(0,Math.random()*TAU,0);o.scale.set(w,hh,w);o.updateMatrix();im.setMatrixAt(c++,o.matrix);}
    im.count=c;im.receiveShadow=true;im.frustumCulled=false;world.add(im);}

  // ---- the lighthouse on the south-east headland: white tower, red bands, a turning beam ----
  {let lx=176,lz=-168;const ly=terrainAt(lx,lz)-.5,g=new THREE.Group();g.position.set(lx,ly,lz);world.add(g);
    const white=S({map:atex('wall_color.jpg',{rep:[3,4]}),color:0xf7f5f0,roughness:.6}),red=S({color:0xb3261e,roughness:.55}),dark=S({color:0x23272b,roughness:.4,metalness:.7});
    const base=new THREE.Mesh(new THREE.CylinderGeometry(5.5,6.2,3,24),triMat('coast/wall',{scale:.8,color:0xe8e2d8}));base.position.y=1.5;g.add(base);
    const H=24,tw=new THREE.Mesh(new THREE.CylinderGeometry(2.6,3.9,H,32),white);tw.position.y=3+H/2;tw.castShadow=true;g.add(tw);
    for(const y of [8,15]){const b=new THREE.Mesh(new THREE.CylinderGeometry(2.6+(1-(y)/H)*1.3+.03,2.6+(1-(y-3)/H)*1.3+.03,3,32),red);b.position.y=3+y-1.5;g.add(b);}
    const gal=new THREE.Mesh(new THREE.CylinderGeometry(3.6,3.6,.35,32),dark);gal.position.y=3+H+.2;g.add(gal);
    for(let k=0;k<20;k++){const a=k/20*TAU,r=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1.1,6),dark);r.position.set(Math.cos(a)*3.5,3+H+.9,Math.sin(a)*3.5);g.add(r);}
    const glass=new THREE.Mesh(new THREE.CylinderGeometry(2,2,3,16,1,true),S({color:0xfff4d0,emissive:0xffe9a8,emissiveIntensity:1.4,transparent:true,opacity:.85,side:THREE.DoubleSide}));glass.position.y=3+H+1.9;g.add(glass);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(2.5,2.2,16),red);cap.position.y=3+H+4.5;g.add(cap);
    const beamG=new THREE.ConeGeometry(4,60,24,1,true);beamG.translate(0,-30,0);beamG.rotateZ(PI/2);
    const beamM=new THREE.MeshBasicMaterial({color:0xfff2c0,transparent:true,opacity:.11,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
    const beam=new THREE.Group();beam.position.y=3+H+1.9;g.add(beam);for(const s of [1,-1]){const b=new THREE.Mesh(beamG,beamM);b.rotation.y=s>0?0:PI;beam.add(b);}
    colliders.push({x:lx,z:lz,r:6.5});C=Object.assign(C||{},{beam});
    const house=new THREE.Group();house.position.set(lx-10,terrainAt(lx-10,lz+6),lz+6);world.add(house);   // the keeper's cottage
    const hb=new THREE.Mesh(new THREE.BoxGeometry(8,4,6),white);hb.position.y=2;hb.castShadow=true;house.add(hb);
    const roof=new THREE.Mesh(new THREE.CylinderGeometry(0,4.9,2.6,4,1),S({color:0x7d3b2c,roughness:.75}));roof.rotation.y=PI/4;roof.scale.set(1.15,1,.85);roof.position.y=5.3;roof.castShadow=true;house.add(roof);
    colliders.push({x:lx-10,z:lz+6,r:5});}

  // ---- beach life: striped umbrellas, towels, a lifeguard tower ----
  {const um=[],poles=[],towels=[];const cols=[0xd7263d,0x1b98e0,0xf4d35e,0x2ec4b6,0xff7f11,0xf7f7f7];
    let made=0;for(let t=0;t<1500&&made<22;t++){const i=Math.floor(rnd()*N),p=P[i];if(p.z<120||p.y>1.5)continue;const off=HW+3.5+rnd()*8,x=p.x+NR[i].x*off,z=p.z+NR[i].z*off;
      const s=shoreAt(x,z),y=terrainAt(x,z);if(s>-3.5||y<SEA_Y+.5||nearPier(x,z,8)||distToTrack(x,z)<HW+3||um.some(u=>Math.hypot(u[0]-x,u[2]-z)<6))continue;
      um.push([x,y+2.35,z,rnd()*TAU,0,1]);poles.push([x,y+1.2,z,0]);towels.push([x+r2(1.2)+1.2,y+.03,z+r2(1.2),rnd()*TAU,0,1]);colliders.push({x,z,r:.4});made++;}
    const canopy=new THREE.ConeGeometry(1.7,.7,16,1,true);const cm=S({roughness:.8,side:THREE.DoubleSide,vertexColors:false});
    const im=inst(canopy,cm,um);if(im){const col=new THREE.Color();um.forEach((_,j)=>im.setColorAt(j,col.setHex(cols[j%cols.length]).convertSRGBToLinear()));}
    inst(new THREE.CylinderGeometry(.04,.04,2.4,6),S({color:0xdddddd,roughness:.3,metalness:.8}),poles);
    const tg=new THREE.PlaneGeometry(1.1,2).rotateX(-PI/2),tw=inst(tg,S({roughness:.95}),towels,false);if(tw){const col=new THREE.Color();towels.forEach((_,j)=>tw.setColorAt(j,col.setHex(cols[(j+2)%cols.length]).convertSRGBToLinear()));}
    // lifeguard tower near the middle of the beach
    const i=(F?(F.a+Math.round(F.len*.45))%N:0),off=-(HW+6),x=P[i].x+NR[i].x*off,z=P[i].z+NR[i].z*off,y=terrainAt(x,z);
    if(!F||ribC(i,PIER)>10){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=HEAD[i];world.add(g);const wd=S({color:0xe9e4da,roughness:.7}),rd=S({color:0xc8322a,roughness:.6});
      for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const l=new THREE.Mesh(new THREE.BoxGeometry(.18,3,.18),wd);l.position.set(a*1,1.5,b*1);g.add(l);}
      const cab=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.6,2.4),rd);cab.position.y=3.8;cab.castShadow=true;g.add(cab);const rf=new THREE.Mesh(new THREE.BoxGeometry(2.9,.15,2.9),wd);rf.position.y=4.7;g.add(rf);colliders.push({x,z,r:1.6});}}

  // ---- sailing boats out at sea ----
  {const boats=[],hullM=S({color:0xf3f3f0,roughness:.35}),deckM=S({map:atex('j_planks_color.jpg'),color:0xb59a7a,roughness:.8}),mastM=S({color:0xd9dcdf,roughness:.3,metalness:.7});
    const sailM=S({color:0xfbfaf6,roughness:.9,side:THREE.DoubleSide});
    const sailG=(w,h)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,h,0,0,0,-w],3));g.computeVertexNormals();return g;};
    const spots=[[300,-120],[340,40],[260,210],[120,330],[-60,300],[-220,330],[420,-260],[520,160]];
    for(const [x,z] of spots){const g=new THREE.Group(),s=.8+rnd()*.6;g.position.set(x,SEA_Y,z);g.scale.setScalar(s);g.rotation.y=rnd()*TAU;world.add(g);
      const hull=new THREE.Mesh(rbox(2.4,1.2,8,.5),hullM);hull.position.y=.3;hull.castShadow=true;g.add(hull);const deck=new THREE.Mesh(new THREE.BoxGeometry(2.1,.1,7),deckM);deck.position.y=.92;g.add(deck);
      const mast=new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,10,8),mastM);mast.position.set(0,6,.8);g.add(mast);
      const main=new THREE.Mesh(sailG(3.6,8.6),sailM);main.position.set(0,1.4,.6);g.add(main);const jib=new THREE.Mesh(sailG(2.6,7.4),sailM);jib.rotation.y=PI;jib.position.set(0,1.4,1.1);g.add(jib);
      boats.push({g,x,z,ph:rnd()*TAU,sp:.6+rnd()*.8,hd:g.rotation.y});}
    C=Object.assign(C||{},{boats});}

  // ---- seagulls circling above the cliffs and the beach ----
  {const gt=canvasTex(128,64,c=>{c.strokeStyle='#f4f4f2';c.lineWidth=7;c.lineCap='round';c.beginPath();c.moveTo(8,30);c.quadraticCurveTo(34,10,64,34);c.quadraticCurveTo(94,10,120,30);c.stroke();
      c.strokeStyle='#3a3a3a';c.lineWidth=3;c.beginPath();c.moveTo(10,30);c.quadraticCurveTo(22,22,30,22);c.moveTo(118,30);c.quadraticCurveTo(106,22,98,22);c.stroke();});
    const gm=new THREE.SpriteMaterial({map:gt,transparent:true,depthWrite:false});const gulls=[];
    for(let k=0;k<12;k++){const sp=new THREE.Sprite(gm);sp.scale.set(1.6,.8,1);world.add(sp);gulls.push({sp,cx:[150,60,-20,175,100][k%5]+r2(30),cz:[-60,170,150,40,-150][k%5]+r2(30),r:14+rnd()*22,y:16+rnd()*16,w:(.25+rnd()*.3)*(rnd()<.5?1:-1),ph:rnd()*TAU});}
    C=Object.assign(C||{},{gulls});}

  C=Object.assign(C||{},{nm,t:0});}

function frame(dt){if(!C)return;C.t+=dt;U.t.value=C.t;
  C.nm.offset.x+=dt*.006;C.nm.offset.y-=dt*.004;
  if(C.beam)C.beam.rotation.y+=dt*.9;
  if(C.boats)for(const b of C.boats){b.g.position.y=SEA_Y+Math.sin(C.t*b.sp+b.ph)*.12;b.g.rotation.z=Math.sin(C.t*b.sp*.8+b.ph)*.06;b.g.rotation.x=Math.sin(C.t*b.sp*.6+b.ph*2)*.03;
    b.g.position.x=b.x+Math.sin(b.hd)*Math.sin(C.t*.02+b.ph)*30;b.g.position.z=b.z+Math.cos(b.hd)*Math.sin(C.t*.02+b.ph)*30;}
  if(C.gulls)for(const g of C.gulls){const a=C.t*g.w+g.ph;g.sp.position.set(g.cx+Math.cos(a)*g.r,g.y+Math.sin(C.t*.7+g.ph)*1.5,g.cz+Math.sin(a)*g.r);g.sp.scale.y=.8*(.55+.45*Math.abs(Math.sin(C.t*4+g.ph)));}
  // the sandy beach road: soft sand holds you back a little (the pier is quicker, if you land the jump)
  const F=FORKS[0];if(F&&state==='race')for(const k of karts){if(k.gone||k.air||!k.mine)continue;const i=k.idx;if(FKI[i]!==0||SEPM[i]<2*HWF[i])continue;
    if(k.route()===0&&k.speed>20)k.speed-=k.speed*.22*dt;}}

KART_MAPS.push({id:'coast',name:'Cliffside Coast',tag:'Seaside',desc:'A cliff-top road above the sea, then down to a sandy beach: race through the soft sand, or jump off the end of the pier.',seed:419,
  ctrl:[[-120,-150],[-40,-158],[40,-160],[110,-150],[155,-115],[168,-60],[160,-5],[140,45],[150,95],[130,145],[70,165],[10,150],[-30,110],[-60,60],[-100,40],[-140,60],[-165,20],[-160,-40],[-165,-95],[-148,-135]],
  height:[[[110,-150],14],[[168,-60],14],[[140,45],4,'lin'],[[130,145],0],[[-30,110],0],[[-100,40],6,'lin'],[[-165,20],14,'lin']],
  forks:[{a:[148,108],b:[-72,50],hw:5.5,split:100,merge:95,routes:[
    {name:'Beach sand',off:0,weight:1},
    {name:'Pier jump',off:26,h:[[.2,0],[.29,1.6,'lin'],[.58,1.6],[.5805,0]],bridge:[.3,.58],jumps:[{u:.58,rise:1.2,ramp:8,len:12}],weight:1}]}],
  terrain:{rivers:[]},
  noPosts:true,noStand:true,noFence:true,
  sky:0x9fcbe8,hemi:[0xffffff,0x6a7a5a],sun:0xfff4e0,ground:['#8fbf6a','#86b462'],asphalt:'#4a4f58',roof:0xd7263d,
  scenery:{kind:'none'},back:{kind:'none'},song:[116,2,1],
  real:{sky:'coast/sky',sun:[.55,.55,.63],fog:0xbcd0de,fogFar:950,exp:1.35,light:[.62,2.1],sunC:0xfff2de,hemiG:0x6f7a5c,bloom:.35},
  build,frame});
})();
