/* Neon City: a night race on wet streets under neon signs, in the rain.
   A highway flyover on the main road, and a 3-way split: Flyover (up high), Alley (middle), Subway (a covered tunnel).
   Pictures: Poly Haven (CC0): rooftop_night (sky + light), asphalt_04 (wet road), pavement_02 (sidewalks), concrete_tile_facade (buildings).
   Neon signs, windows, rain and light pools are drawn by the game itself (made-up shop names only). */
(function(){
// engine names (the game makes them globals once it has started); read again on every map load
const PI=Math.PI,TAU=PI*2;
let triMat,world,P,T,NR,HEAD,N,HW,SPACING,GAP,TURN,FKI,OFF,YR,HWF,FORKS,camera,rnd,r2,V,atex,canvasTex,rbox,mergeGeos,distToTrack,nearestRoad,concreteM,instances,colliders,gfxLevel;
function grab(){({triMat,world,P,T,NR,HEAD,N,HW,SPACING,GAP,TURN,FKI,OFF,YR,HWF,FORKS,camera,rnd,r2,V,atex,canvasTex,rbox,mergeGeos,distToTrack,nearestRoad,concreteM,instances,colliders,gfxLevel}=window);}
const NEON_COLS=['#ff2a8a','#29e6ff','#ffd23a','#9b5bff','#3bff8a','#ff6a2a','#ff3b3b','#5aa8ff'];
const WORDS=['NEON NOODLE','HOTEL ORBIT','PIXEL ARCADE','KARAOKE 88','LUCKY CAT','RAMEN 24H','CYBER CAFE','BAR LUNA','SUSHI ZEN','GAME ZONE','STAR MART','JAZZ CLUB','DRAGON TEA','OPEN 24H','VOLT GYM','MOON BAR'];
const VWORDS=['HOTEL','RAMEN','BAR','TEA','SUSHI','CAFE','PIZZA','GAMES'];
let rainU=null,steam=[],blink=null,signM=null,concN=null;
const conc=()=>concN||(concN=triMat('wall',{scale:.09,color:0x8e8c94,rough:.9,side:THREE.DoubleSide}));

function signAtlas(){ // 2048x2048: 16 shop signs (512x256) on top, 8 tall signs (256x1024) below
  return canvasTex(2048,2048,g=>{g.fillStyle='#000';g.fillRect(0,0,2048,2048);
    const glow=(txt,x,y,font,col)=>{g.font=font;g.textAlign='center';g.textBaseline='middle';
      for(const [b,a] of [[38,.9],[18,1],[6,1]]){g.shadowColor=col;g.shadowBlur=b;g.fillStyle=col;g.globalAlpha=a;g.fillText(txt,x,y);}
      g.shadowBlur=0;g.globalAlpha=1;g.fillStyle='#fff8f0';g.fillText(txt,x,y);};
    WORDS.forEach((w,k)=>{const cx=(k%4)*512+256,cy=Math.floor(k/4)*256+128,col=NEON_COLS[k%NEON_COLS.length];
      g.strokeStyle=col;g.lineWidth=6;g.shadowColor=col;g.shadowBlur=20;g.strokeRect(cx-236,cy-108,472,216);g.shadowBlur=0;   // a glowing tube frame
      glow(w,cx,cy,`bold ${w.length>10?66:78}px Arial,sans-serif`,col);});
    VWORDS.forEach((w,k)=>{const cx=k*256+128,col=NEON_COLS[(k+3)%NEON_COLS.length];
      g.strokeStyle=col;g.lineWidth=6;g.shadowColor=col;g.shadowBlur=20;g.strokeRect(cx-108,1024+20,216,984);g.shadowBlur=0;
      const step=Math.min(170,900/w.length);[...w].forEach((ch,j)=>glow(ch,cx,1024+70+step*(j+.5)+(900-step*w.length)/2,'bold 150px Arial,sans-serif',col));});},1,1);}

// buildings: one box shape for all, with lit windows, dark glass and glowing shop fronts worked out in the shader
function buildingMat(){
  const m=new THREE.MeshStandardMaterial({map:atex('neon/facade_color.jpg'),roughness:.85,metalness:.05,color:0xffffff,emissive:0xffffff});
  m.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 vWP;\nvarying vec3 vWN;\nvarying vec3 vBS;\nvoid main() {')
      .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
  mat4 im=mat4(1.0);
  #ifdef USE_INSTANCING
  im=instanceMatrix;
  #endif
  vWP=(modelMatrix*im*vec4(transformed,1.0)).xyz;vWN=normalize(mat3(modelMatrix)*mat3(im)*objectNormal);vBS=(modelMatrix*im*vec4(0.0,0.0,0.0,1.0)).xyz;`);
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','varying vec3 vWP;\nvarying vec3 vWN;\nvarying vec3 vBS;\nfloat nh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\nvoid main() {')
      .replace('#include <map_fragment>',`vec3 nW=normalize(vWN);float wall=step(abs(nW.y),.5);
    vec2 fuv=abs(nW.x)>.5?vec2(vWP.z,vWP.y):(abs(nW.z)>.5?vec2(vWP.x,vWP.y):vWP.xz);
    diffuseColor*=mapTexelToLinear(texture2D(map,fuv*.11));
    float seed=nh(floor(vBS.xz));
    vec2 cs=vec2(2.6+seed*1.0,3.4);vec2 cell=fuv/cs;vec2 f=fract(cell);vec2 id=floor(cell);
    float shop=wall*step(vWP.y,4.4)*step(.4,vWP.y);
    float win=wall*(1.0-shop)*step(.14,f.x)*step(f.x,.86)*step(.2,f.y)*step(f.y,.84)*step(4.6,vWP.y)*(1.0-step(abs(f.x-.5),.025));
    float h=nh(id+seed*91.7);float lit=win*step(.5+seed*.2,h);
    vec3 wc=mix(vec3(1.0,.78,.52),vec3(1.0,.9,.75),step(.7,h));wc=mix(wc,vec3(.62,.8,1.0),step(.9,h));wc=mix(wc,vec3(1.0,.5,.85),step(.975,h));wc*=.55+.45*smoothstep(.2,.84,f.y)*(.6+.4*nh(id+3.1));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.025,.035),win*.9);
    float sf=fract(fuv.x/7.0);float door=shop*step(.12,sf)*step(sf,.88)*step(.6,vWP.y)*step(vWP.y,3.4)*step(.35,nh(floor(vec2(fuv.x/7.0,seed*7.0))));
    vec3 shopC=mix(vec3(1.0,.7,.42),vec3(.75,.9,1.0),step(.7,nh(floor(vec2(fuv.x/7.0,seed*13.0)))));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03),door);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n    roughnessFactor=mix(roughnessFactor,.08,win+door);')
      .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance=wc*lit*(.4+.4*h)+shopC*door*(.35+.25*f.y);`);};
  m.customProgramCacheKey=()=>'neonbuilding';return m;}

function placeBuildings(){
  const near=[],far=[],o=new THREE.Object3D();
  const clear=(x,z,hw,hd)=>distToTrack(x,z)-Math.hypot(hw,hd)>HW+4;
  for(let gx=-196;gx<=196;gx+=26)for(let gz=-196;gz<=196;gz+=26){const w=14+rnd()*9,d=14+rnd()*9,x=gx+r2(3),z=gz+r2(3);
    if(!clear(x,z,w/2,d/2)){ // try a smaller block in the same spot
      const w2=w*.6,d2=d*.6;if(!clear(x,z,w2/2,d2/2))continue;near.push([x,z,w2,d2,10+rnd()*28]);continue;}
    const dt=distToTrack(x,z),tall=dt<45?16+rnd()*40:22+rnd()*70;near.push([x,z,w,d,rnd()<.12?tall*1.7:tall]);}
  for(let k=0;k<170;k++){const a=rnd()*TAU,r=225+rnd()*260,w=18+rnd()*22;far.push([Math.cos(a)*r,Math.sin(a)*r,w,w*(.7+rnd()*.6),40+rnd()*140]);}   // the skyline around the city
  const all=near.concat(far),geo=new THREE.BoxGeometry(1,1,1);geo.translate(0,.5,0);
  const im=new THREE.InstancedMesh(geo,buildingMat(),all.length),col=new THREE.Color();
  all.forEach(([x,z,w,d,h],j)=>{o.position.set(x,-.05,z);o.rotation.set(0,0,0);o.scale.set(w,h,d);o.updateMatrix();im.setMatrixAt(j,o.matrix);
    const g=.55+rnd()*.45;im.setColorAt(j,col.setRGB(g,g*(.95+rnd()*.08),g*(1+rnd()*.12)));});
  im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;world.add(im);
  for(const [x,z,w,d] of near)if(distToTrack(x,z)<Math.hypot(w,d)/2+HW+12)colliders.push({x,z,r:Math.min(w,d)/2});
  return near;}

// neon signs on the buildings that face a road, plus tall signs sticking out from the corners
function placeSigns(near){const pos=[],uv=[],idx=[],pools=[];let n=0;
  const quad=(c,ax,ay,w,h,cell)=>{const [u0,v0,u1,v1]=cell;   // c: centre, ax: across direction, ay: up
    for(const [sx,sy,u,v] of [[-1,-1,u0,v0],[1,-1,u1,v0],[1,1,u1,v1],[-1,1,u0,v1]]){pos.push(c.x+ax.x*sx*w/2+ay.x*sy*h/2,c.y+ax.y*sx*w/2+ay.y*sy*h/2,c.z+ax.z*sx*w/2+ay.z*sy*h/2);uv.push(u,v);}
    idx.push(n,n+1,n+2,n,n+2,n+3);n+=4;};
  const cellH=k=>{const cx=k%4,cy=Math.floor(k/4);return [cx/4,1-(cy+1)/8,(cx+1)/4,1-cy/8];};   // atlas rows from the top (flipY)
  const cellV=k=>[k/8,0,(k+1)/8,.5];
  const up=V(0,1,0),c=V(0,0,0);
  for(const [x,z,w,d,h] of near){const r=nearestRoad(x,z,90);if(!r||h<9)continue;
    const dx=r.q.x-x,dz=r.q.z-z;let nx=0,nz=0,half;   // the face that looks at the road
    if(Math.abs(dx)/w>Math.abs(dz)/d){nx=Math.sign(dx);half=w/2;}else{nz=Math.sign(dz);half=d/2;}
    const faceW=nx?d:w;if(faceW<8||r.d>70)continue;
    const ax=V(nz,0,-nx);   // across the face
    const sw=Math.min(12,faceW*.8),y=5.6+rnd()*Math.min(10,h-10);
    c.set(x+nx*(half+.12),y,z+nz*(half+.12));quad(c,ax,up,sw,sw/2,cellH(Math.floor(rnd()*16)));
    if(rnd()<.7){const k=Math.floor(rnd()*8),side=rnd()<.5?1:-1,vh=Math.min(h-6,9+rnd()*5);   // a tall sign sticking out from the wall
      c.set(x+nx*(half+1.4)+ax.x*side*(faceW/2-1),5+vh/2,z+nz*(half+1.4)+ax.z*side*(faceW/2-1));quad(c,V(nx,0,nz),up,3.2,vh,cellV(k));}
    pools.push([r.q,k=>NEON_COLS[k]]);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
  signM=new THREE.MeshBasicMaterial({map:signAtlas(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false,color:0xffffff});
  const m=new THREE.Mesh(g,signM);m.renderOrder=2;world.add(m);return pools;}

// soft light on the wet road: orange under street lamps, pink/blue near the signs
function lightPools(list){const tex=canvasTex(128,128,g=>{const r=g.createRadialGradient(64,64,2,64,64,62);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.35,'rgba(255,255,255,.45)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);},1,1);
  const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-PI/2),new THREE.MeshBasicMaterial({map:tex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),list.length),o=new THREE.Object3D(),col=new THREE.Color();
  list.forEach(([x,y,z,sx,sz,ry,c,a],j)=>{o.position.set(x,y,z);o.rotation.set(0,ry,0);o.scale.set(sx,1,sz);o.updateMatrix();im.setMatrixAt(j,o.matrix);im.setColorAt(j,col.set(c).multiplyScalar(a));});
  im.frustumCulled=false;im.renderOrder=1;world.add(im);}

// street lamps along every road (on the sidewalk, or on the barrier of raised roads)
function streetLamps(pools){const poles=[],heads=[],o=new THREE.Object3D();
  const add=(px,py,pz,ax,az)=>{const th=Math.atan2(-az,ax);poles.push([px,py,pz,th]);heads.push([px-ax*2.5,py+6.75,pz-az*2.5,th]);
    pools.push([px-ax*3.2,py+.06,pz-az*3.2,11,11,0,0xffa64d,.3]);};
  const step=Math.round(24/SPACING);let side=1;
  for(let i=0;i<N;i+=step){side=-side;if(GAP[i])continue;const p=P[i],n=NR[i];
    if(FKI[i]>=0){const F=FORKS[FKI[i]];for(let r=0;r<F.K;r++){if(r===2)continue;const c=OFF[r][i],hw=HWF[i];const s=r===0?1:side;   // flyover: lamps on its outer barrier; alley: both sides
        add(p.x+n.x*(c+s*(hw+.8)),YR[r][i],p.z+n.z*(c+s*(hw+.8)),n.x*s,n.z*s);}continue;}
    add(p.x+n.x*side*(HW+1.6),p.y,p.z+n.z*side*(HW+1.6),n.x*side,n.z*side);}
  const pg=mergeGeos([new THREE.CylinderGeometry(.11,.16,7,8).translate(0,3.5,0),new THREE.CylinderGeometry(.07,.07,2.6,6).rotateZ(PI/2).translate(-1.3,6.95,0)]);
  const metal=new THREE.MeshStandardMaterial({color:0x3a3f47,roughness:.45,metalness:.8});
  const pm=new THREE.InstancedMesh(pg,metal,poles.length),hm=new THREE.InstancedMesh(new THREE.BoxGeometry(1.1,.22,.5),new THREE.MeshStandardMaterial({color:0xffe2b0,emissive:0xffc070,emissiveIntensity:3}),heads.length);
  poles.forEach(([x,y,z,th],j)=>{o.position.set(x,y,z);o.rotation.set(0,th,0);o.updateMatrix();pm.setMatrixAt(j,o.matrix);});
  heads.forEach(([x,y,z,th],j)=>{o.position.set(x,y,z);o.rotation.set(0,th,0);o.updateMatrix();hm.setMatrixAt(j,o.matrix);});
  pm.castShadow=true;pm.frustumCulled=hm.frustumCulled=false;world.add(pm,hm);}

// a side strip of a fork road from u0 to u1: fn(i,c,hw,y) gives back points; used for the flyover body and the subway tube
function routeIdx(F,u0,u1){const out=[];for(let j=Math.round(u0*F.len);j<=Math.round(u1*F.len);j++)out.push((F.a+j)%N);return out;}
function flyover(F,r){ // concrete deck underside, low walls with a glowing strip, and pillars
  const list=routeIdx(F,0,1).filter(i=>YR[r][i]>.35),pos=[],pil=[],strip=[];if(list.length<3)return;
  const tri=(a,b,c)=>pos.push(...a,...b,...c),quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
  const sect=i=>{const p=P[i],n=NR[i],c=OFF[r][i],hw=HWF[i]+.6,y=YR[r][i],at=(o,h)=>[p.x+n.x*(c+o),h,p.z+n.z*(c+o)];
    return {L:[at(hw-.6,y+.02),at(hw,y+1.0),at(hw,y-.9)],R:[at(-hw+.6,y+.02),at(-hw,y+1.0),at(-hw,y-.9)],y};};
  for(let k=0;k<list.length-1;k++){const i=list[k],j=list[k+1];if((j-i+N)%N!==1)continue;const A=sect(i),B=sect(j);
    for(const s of ['L','R']){quad(A[s][0],B[s][0],B[s][1],A[s][1]);quad(A[s][1],B[s][1],B[s][2],A[s][2]);}
    quad(A.L[2],B.L[2],B.R[2],A.R[2]);
    if(k%10===0&&A.y>2){const p=P[i],c=OFF[r][i];pil.push([p.x+NR[i].x*c,(A.y-.9)/2,p.z+NR[i].z*c,0,0,A.y-.9]);}
    if(k%2===0)for(const s of [1,-1]){const p=P[i],c=OFF[r][i]+s*(HWF[i]+.6);strip.push([p.x+NR[i].x*c,A.y+1.02,p.z+NR[i].z*c,HEAD[i]]);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();
  const body=new THREE.Mesh(g,conc());body.castShadow=true;body.receiveShadow=true;world.add(body);
  instances(new THREE.CylinderGeometry(.9,1.1,1,12),conc(),pil).castShadow=true;
  instances(new THREE.BoxGeometry(.12,.08,SPACING*2.1),new THREE.MeshStandardMaterial({color:0x29e6ff,emissive:0x29e6ff,emissiveIntensity:2.2}),strip);}
function subway(F,r,u0,u1){ // a concrete tunnel over the Subway road, with ceiling lights and two lit entrances
  const list=routeIdx(F,u0,u1),pos=[],lights=[];const H=5.6;
  const tri=(a,b,c)=>pos.push(...a,...b,...c),quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
  const sect=i=>{const p=P[i],n=NR[i],c=OFF[r][i],hw=HWF[i]+.7,y=YR[r][i],at=(o,h)=>[p.x+n.x*(c+o),h,p.z+n.z*(c+o)];
    return [at(hw,y-.1),at(hw,y+H),at(hw+1,y+H+.6),at(-hw-1,y+H+.6),at(-hw,y+H),at(-hw,y-.1),at(hw+1,y-.1),at(-hw-1,y-.1)];};
  for(let k=0;k<list.length-1;k++){const A=sect(list[k]),B=sect(list[k+1]);
    quad(A[0],B[0],B[1],A[1]);quad(A[1],B[1],B[4],A[4]);quad(A[4],B[4],B[5],A[5]);   // inner walls and ceiling
    quad(A[6],B[6],B[2],A[2]);quad(A[2],B[2],B[3],A[3]);quad(A[3],B[3],B[7],A[7]);    // outside walls and roof
    if(k%4===0){const i=list[k],p=P[i];lights.push([p.x+NR[i].x*OFF[r][i],YR[r][i]+H-.08,p.z+NR[i].z*OFF[r][i],HEAD[i]]);}}
  for(const e of [0,list.length-1]){const A=sect(list[e]);quad(A[1],A[2],A[3],A[4]);quad(A[0],A[6],A[2],A[1]);quad(A[5],A[4],A[3],A[7]);}   // portal faces
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();
  const m=new THREE.Mesh(g,conc());m.castShadow=true;m.receiveShadow=true;world.add(m);
  instances(new THREE.BoxGeometry(2.6,.1,.5),new THREE.MeshStandardMaterial({color:0xdff6ff,emissive:0xcfefff,emissiveIntensity:2.6}),lights);
  // the entrance signs: METRO 7 in a blue box
  const sg=canvasTex(512,128,c=>{c.fillStyle='#0d3fb8';c.fillRect(0,0,512,128);c.fillStyle='#fff';c.font='bold 74px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('METRO  7',256,68);},1,1);
  const sm=new THREE.MeshStandardMaterial({map:sg,emissiveMap:sg,emissive:0xffffff,emissiveIntensity:1.6});
  for(const e of [0,list.length-1]){const i=list[e],p=P[i],c=OFF[r][i],s=new THREE.Mesh(new THREE.BoxGeometry(8,2,.3),sm);
    s.position.set(p.x+NR[i].x*c,YR[r][i]+H+1.6,p.z+NR[i].z*c);s.rotation.y=HEAD[i];world.add(s);}}

// rain: streaks that live in a box around the camera, moved by the graphics card (no work for the computer per frame)
function rain(){const L=gfxLevel(),n={vlow:900,low:1600,med:2600,high:3600}[L]||1600;
  const g=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(.025,1.1));g.instanceCount=n;
  const off=new Float32Array(n*3);for(let k=0;k<n;k++){off[k*3]=Math.random()*70;off[k*3+1]=Math.random()*36;off[k*3+2]=Math.random()*70;}
  g.setAttribute('aOff',new THREE.InstancedBufferAttribute(off,3));
  rainU={uT:{value:0},uCam:{value:V(0,0,0)}};
  const m=new THREE.ShaderMaterial({uniforms:rainU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float uT;uniform vec3 uCam;attribute vec3 aOff;varying float vA;
      void main(){vec3 B=vec3(70.0,36.0,70.0);vec3 p=aOff;p.y-=uT*26.0;p.x-=uT*2.0;p=mod(p-uCam+B*.5,B)-B*.5+uCam;
        vec4 mv=viewMatrix*vec4(p,1.0);mv.xy+=position.xy;vA=uv.y;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:'varying float vA;void main(){gl_FragColor=vec4(vec3(.62,.7,.85)*vA*.55,1.0);}'});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=5;world.add(mesh);}

// steam rising from street vents, and parked cars along the sidewalks
function steamVents(){steam=[];const mat=new THREE.SpriteMaterial({map:atex('cloud.png'),color:0x8c8aa0,transparent:true,depthWrite:false,opacity:.35});
  for(let k=0;k<9;k++){const i=Math.floor(rnd()*N);if(FKI[i]>=0||P[i].y>.3||GAP[i])continue;const s=rnd()<.5?1:-1,x=P[i].x+NR[i].x*s*(HW+2.6),z=P[i].z+NR[i].z*s*(HW+2.6);
    const vent=new THREE.Mesh(new THREE.CylinderGeometry(.7,.7,.06,16),new THREE.MeshStandardMaterial({color:0x222428,roughness:.4,metalness:.8}));vent.position.set(x,.03,z);world.add(vent);
    for(let q=0;q<5;q++){const sp=new THREE.Sprite(mat);sp.position.set(x,q*1.2,z);sp.scale.setScalar(2+q);world.add(sp);steam.push({sp,x,z,t:q/5});}}}
function parkedCars(){const spots=[],o=new THREE.Object3D(),col=new THREE.Color();
  for(let k=0;k<40;k++){const i=Math.floor(rnd()*N);if(FKI[i]>=0||P[i].y>.3||GAP[i]||Math.abs(TURN[i])>.05)continue;const s=rnd()<.5?1:-1,c=HW+2.4,x=P[i].x+NR[i].x*s*c,z=P[i].z+NR[i].z*s*c;
    if(distToTrack(x,z)<HW+1.5||spots.some(q=>Math.hypot(q[0]-x,q[1]-z)<7))continue;spots.push([x,z,HEAD[i]]);colliders.push({x,z,r:1.2});}
  const body=mergeGeos([rbox(1.9,.85,4.5,.3).translate(0,.75,0),rbox(1.7,.7,2.4,.28).translate(0,1.45,-.2)]),wheel=new THREE.CylinderGeometry(.36,.36,.3,14).rotateZ(PI/2);
  const bm=new THREE.InstancedMesh(body,new THREE.MeshPhysicalMaterial({roughness:.25,metalness:.6,clearcoat:1,clearcoatRoughness:.1}),spots.length),wm=new THREE.InstancedMesh(wheel,new THREE.MeshStandardMaterial({color:0x151515,roughness:.8}),spots.length*4);
  const lights=new THREE.InstancedMesh(new THREE.BoxGeometry(1.6,.14,.06),new THREE.MeshStandardMaterial({color:0xff2020,emissive:0xff1010,emissiveIntensity:2}),spots.length);
  const paints=[0xb3121b,0x15171c,0xe8e8ea,0x1a3f8f,0x6b6f76,0xd9a400,0x0f5e4a];
  spots.forEach(([x,z,h],j)=>{o.position.set(x,0,z);o.rotation.set(0,h,0);o.scale.setScalar(1);o.updateMatrix();bm.setMatrixAt(j,o.matrix);bm.setColorAt(j,col.setHex(paints[j%paints.length]));
    o.position.set(x-Math.sin(h)*2.27,.85,z-Math.cos(h)*2.27);o.updateMatrix();lights.setMatrixAt(j,o.matrix);
    let q=0;for(const [ax,az] of [[.85,1.45],[-.85,1.45],[.85,-1.45],[-.85,-1.45]]){o.position.set(x+Math.cos(h)*ax+Math.sin(h)*az,.36,z-Math.sin(h)*ax+Math.cos(h)*az);o.updateMatrix();wm.setMatrixAt(j*4+q++,o.matrix);}});
  for(const m of [bm,wm,lights]){m.castShadow=true;m.frustumCulled=false;world.add(m);}}
// red blinking lights on top of the tallest towers
function towerLights(near){const tops=near.filter(b=>b[4]>55).map(([x,z,w,d,h])=>[x,h+.6,z,0]);if(!tops.length)return;
  const m=new THREE.MeshStandardMaterial({color:0x400000,emissive:0xff2020,emissiveIntensity:3});blink=m;instances(new THREE.SphereGeometry(.6,10,8),m,tops);}
// glowing arrows where the three roads split
function splitSigns(F){const i=(F.a+Math.round(F.len*.06))%N,p=P[i],n=NR[i];
  const tx=canvasTex(1024,128,c=>{c.fillStyle='#05060c';c.fillRect(0,0,1024,128);c.font='bold 58px Arial,sans-serif';c.textBaseline='middle';
    const names=F.order.map(r=>F.routes[r].name);const cols=['#29e6ff','#ffd23a','#ff2a8a'];
    names.forEach((nm,k)=>{c.fillStyle=cols[k];c.textAlign='center';c.fillText((k===0?'◀ ':'')+nm+(k===names.length-1?' ▶':''),170+k*342,66);});},1,1);
  const m=new THREE.Mesh(new THREE.BoxGeometry(18,2.2,.3),[0,0,0,0,new THREE.MeshStandardMaterial({map:tx,emissiveMap:tx,emissive:0xffffff,emissiveIntensity:1.5}),0].map(x=>x||new THREE.MeshStandardMaterial({color:0x202228,metalness:.7,roughness:.4})));
  m.position.set(p.x,9,p.z);m.rotation.y=HEAD[i]+PI;world.add(m);
  for(const s of [1,-1]){const post=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,9,8),new THREE.MeshStandardMaterial({color:0x2a2d33,metalness:.8,roughness:.4}));post.position.set(p.x+n.x*s*(HW+1.5),4.5,p.z+n.z*s*(HW+1.5));world.add(post);}}

KART_MAPS.push({id:'neon',name:'Neon City',tag:'Night',desc:'A rainy night race on wet, shining streets under neon signs. Take the flyover, the alley or the subway.',seed:997,
  ctrl:[[-130,-150],[-40,-150],[50,-150],[120,-150],[150,-120],[150,-60],[110,-40],[60,-40],[30,-10],[30,40],[60,70],[120,70],[150,100],[150,145],[110,160],[20,160],[-60,160],[-120,150],[-150,110],[-150,40],[-110,10],[-110,-40],[-150,-70],[-155,-125]],
  height:[[[110,-40],0],[[62,-40],8,'lin'],[[30,8],8],[[30,40],0,'lin']],
  forks:[{a:[92,160],b:[-98,157],hw:5.5,split:62,merge:62,routes:[
    {name:'Flyover',off:16,h:[[.26,0],[.42,7,'lin'],[.56,7],[.7,0,'lin']]},
    {name:'Alley',off:0,weight:.9},
    {name:'Subway',off:-16}]}],
  sky:0x241c3a,fog:[150,650],hemi:[0x9a8cff,0x1c1830],sun:0xb8c4ff,ground:['#2a2c34','#24262d'],asphalt:'#2b2d33',roof:0xff2a8a,
  scenery:{kind:'none'},back:{kind:'none'},noPosts:true,noStand:true,noKerbs:true,noFence:true,
  song:[124,9,0],
  real:{sky:'neon/sky',sun:[.09,.75,-.65],fog:0x2c2442,fogFar:640,exp:1.45,light:[.85,.5],sunC:0xbcc8ff,hemiG:0x2a2438,bloom:.75,
    ground:{tex:'neon/ground',rep:500,color:0x9a98a4,rough:.85},road:{tex:'neon/road',roughMap:true,color:0xb8b6c0,env:1.6},scenery:'none'},
  build(def){grab();steam=[];concN=null;
    const near=placeBuildings(),pools=[];
    for(const [q] of placeSigns(near)){const c=NEON_COLS[Math.floor(rnd()*NEON_COLS.length)];pools.push([q.x+r2(2),q.y+.06,q.z+r2(2),5+rnd()*3,9+rnd()*5,rnd()*TAU,c,.22]);}
    streetLamps(pools);
    const F=FORKS[0];if(F){flyover(F,0);subway(F,2,.3,.72);splitSigns(F);}
    lightPools(pools);rain();steamVents();parkedCars();towerLights(near);},
  frame(dt){if(rainU){rainU.uT.value+=dt;rainU.uCam.value.copy(camera.position);}
    for(const s of steam){s.t+=dt*.25;if(s.t>1)s.t-=1;s.sp.position.y=s.t*7;s.sp.scale.setScalar(1.5+s.t*5);}
    if(blink)blink.emissiveIntensity=(performance.now()%1600)<500?3:.1;}
});
})();
