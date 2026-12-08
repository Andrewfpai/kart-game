/* Mars Mayhem: a race across the red planet in LOW GRAVITY (gravity 15 instead of 26: every jump floats).
   One lap (about 2.4 km: as long as the 390 m play area can hold):
     Ares Base start: a habitat tunnel, a rover crossing the road, a cargo crane swinging its load across the road
     -> rocket pad: flame jets fire across the road, one half at a time -> dust devils that throw you into the air
     -> a launch off a crater rim, over the crater -> Meteor Alley: a red target ring, then a meteor slams down there
     -> Rockfall slope (boulders roll across) and a cargo cannon shooting pods across the road
     -> split: 'Through the canyon' (rocks fall off the walls) or 'Over the dunes' (dune hops and a jump)
     -> the polar ice cap: slippery road and CO2 frost geysers that throw you up -> a huge jump across a Valles Marineris canyon.
   Pictures: the canyon, temple, savanna and shared textures, tinted Mars colours. The sky, the moons Phobos and Deimos,
   Olympus Mons, the base, the rocket and the rover are drawn by code. */
(function(){
const ID='mars',PI_=Math.PI,TAU_=Math.PI*2;
// engine arrays, copied from the engine in build() (so the hot code does not go through the window bridge)
let P,NR,T,HEAD,N,HW,SP,OFF,YR,HWF,GAP,FKI,GR,WD;
let C=null;      // this map's live state (made in build, animated in frame)
let CLK=null;    // the engine's hazard clock: a hidden mover copies it here every step
let sd=1;const rand=()=>{sd=(sd*16807)%2147483647;return (sd-1)/2147483646;},rr=n=>(rand()-.5)*2*n;
const hash=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s);};
const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const mod=(a,b)=>((a%b)+b)%b;

/* ================= the track ================= */
const CTRL=[[-110,-174],[-40,-175],[30,-174],[100,-172],[147,-162],[172,-127],[177,-70],[177,-10],[177,40],[177,100],[175,148],[158,174],[128,178],[110,160],
  [107,125],[102,80],[122,30],[102,-25],[120,-75],[108,-110],[82,-124],[58,-112],[48,-80],[50,-10],[46,60],[50,120],[40,155],[15,168],[-10,157],[-18,120],
  [-15,40],[-15,-40],[-18,-80],[-28,-112],[-50,-124],[-72,-114],[-82,-80],[-98,-35],[-76,15],[-100,65],[-84,110],[-95,150],[-125,172],[-158,162],
  [-174,125],[-176,60],[-176,0],[-176,-60],[-174,-110],[-167,-147],[-145,-170]];
// places along the lap (points near the road)
const PT={tunA:[-62,-175],tunB:[-3,-174.7],rover:[28.6,-174],crane:[66,-173.7],
  jets:[176.4,-99],
  crater:[177,90],cr0:[177,40],cr1:[177,68],lip1:[177,74],land1:[177,111],cr2:[177,115],cr3:[177,136],
  driver:[49.8,-3],forkA:[-17.2,130],forkB:[-16.8,-72],iceA:[-79.5,-92],iceB:[-84.1,118],
  cv0:[-176,100],cv1:[-176,55],lip2:[-176,30],land2:[-176,-16],cv2:[-176,-26],cv3:[-176,-60]};
const SUN=[-.42,.62,-.66];
const HAZE=0xd9ab86;   // the dusty butterscotch horizon (fog and sky meet here)

/* ================= moving dangers: every one is a pure function of the hazard clock (same on every screen, bots can predict it) ================= */
// meteors (Meteor Alley) and rocks falling off the canyon walls: a red ring warns first, then it lands there
const DROPS=[
  {kind:'meteor',at:[106,115],sp:5,per:7.0,ph:0.0,W:2.4,stay:1.1,r:2.2,scorch:4},
  {kind:'meteor',at:[103,70],sp:5,per:8.2,ph:2.9,W:2.4,stay:1.1,r:2.2,scorch:4},
  {kind:'meteor',at:[120,22],sp:5,per:7.6,ph:5.3,W:2.4,stay:1.1,r:2.2,scorch:4},
  {kind:'meteor',at:[103,-30],sp:5,per:6.8,ph:1.6,W:2.4,stay:1.1,r:2.2,scorch:4},
  {kind:'meteor',at:[119,-75],sp:4,per:8.8,ph:4.4,W:2.4,stay:1.1,r:2.2,scorch:4},
  {kind:'rock',route:0,u:.42,sp:3,per:5.6,ph:.8,W:1.6,stay:.9,r:1.8,scorch:2.5},
  {kind:'rock',route:0,u:.62,sp:3,per:6.3,ph:3.4,W:1.6,stay:.9,r:1.8,scorch:2.5}];
// rocket pad flame jets: one from each road edge, each covers half the road; they take turns
const JETS=[{side:1,a:.9,b:2.4},{side:-1,a:3.4,b:4.9}],JPER=5.0,JPH=0;
// dust devils wandering across the road (they throw you up and slow you)
const DEVILS=[{at:[177,-62],amp:11,per:8.6,ph:0,drift:7},{at:[177,-27],amp:12.5,per:7.2,ph:2.1,drift:8},{at:[177,5],amp:10.5,per:9.4,ph:4.0,drift:6}];
const ROVER={per:8,ph:1.3,E:17};                // drives across the road between its garage and the lab
const CRANE={R:20,per:8.5,ph:.4,lat:13,top:20.5};   // the crane turns round; its load sweeps across the road
const DRIVER={per:3.6,ph:.7,v:50,L:34};          // the cargo cannon: a pod shoots across the road at 50 m/s

function dropTarget(D,S,n){const o=S.tg,k=S.k,h1=hash(n+.5,k*17+3),h2=hash(n+.5,k*17+9.7),h3=hash(n+.5,k*17+21.1);
  const i=(S.i+Math.round((h1*2-1)*D.sp)+N)%N,rt=D.route;let lat,y;
  if(rt==null){lat=(h2*2-1)*(HW-2.6);y=P[i].y;}else{lat=OFF[rt][i]+(h2*2-1)*Math.max(0,HWF[i]-2.3);y=YR[rt][i];}
  const p=P[i],nr=NR[i],tt=T[i],s=h3<.5?-1:1;o.i=i;o.x=p.x+nr.x*lat;o.y=y;o.z=p.z+nr.z*lat;
  if(D.kind==='meteor'){o.ox=tt.x*60+nr.x*25*s;o.oz=tt.z*60+nr.z*25*s;o.oy=220;}   // it comes in from ahead and a bit to the side
  else{const w=(rt!=null?OFF[rt][i]:0)+s*(HWF[i]+6)-lat;o.ox=nr.x*w;o.oz=nr.z*w;o.oy=22;}   // a rock tumbles off the top of a canyon wall
  const l=Math.hypot(o.ox,o.oy,o.oz);o.ry=Math.atan2(o.ox,o.oz);o.rx=-Math.asin(o.oy/l);return o;}
function dropPath(k,t){const S=C&&C.drops&&C.drops[k];if(!S)return null;const D=DROPS[k],c=(t+D.ph)/D.per,n=Math.floor(c),u=(c-n)*D.per;
  if(u>=D.W+D.stay)return null;const g=dropTarget(D,S,n),o=S.out;
  if(u<D.W){const q=u/D.W,e=1-q*q;o.x=g.x+g.ox*e;o.y=g.y+D.r*.6+g.oy*e;o.z=g.z+g.oz*e;}   // falling faster and faster
  else{o.x=g.x;o.y=g.y+D.r*.45;o.z=g.z;}                                                 // landed: hot and still in the way for a moment
  o.rx=g.rx;o.ry=g.ry;o.rz=0;return o;}
function jetPath(k,t){if(!C||C.jetI==null)return null;const J=JETS[k],u=mod(t+JPH,JPER);if(u<J.a+.15||u>=J.b-.1)return null;
  const i=C.jetI,p=P[i],nr=NR[i],o=C.jetOut[k],lat=J.side*4.75;o.x=p.x+nr.x*lat;o.y=p.y+1.0;o.z=p.z+nr.z*lat;
  o.ry=Math.atan2(-J.side*nr.x,-J.side*nr.z);o.rx=0;o.rz=0;return o;}
function devilPath(k,t){const S=C&&C.devils&&C.devils[k];if(!S)return null;const D=DEVILS[k],i=S.i,p=P[i],nr=NR[i],tt=T[i];
  const al=D.drift*Math.sin(t*.19+D.ph),lat=D.amp*Math.sin(TAU_*t/D.per+D.ph)+2.2*Math.sin(t*1.7+D.ph*2),o=S.out;
  o.x=p.x+tt.x*al+nr.x*lat;o.y=p.y+1.2;o.z=p.z+tt.z*al+nr.z*lat;o.ry=-t*4.5;o.rx=0;o.rz=0;return o;}
function roverPath(t){if(!C||C.roverI==null)return null;const R=ROVER,u=mod(t+R.ph,R.per),i=C.roverI,p=P[i],nr=NR[i],o=C.roverOut;let lat,dir;
  if(u<3.2){lat=-R.E+2*R.E*sm(0,1,u/3.2);dir=1;}else if(u<4){lat=R.E;dir=1;}else if(u<7.2){lat=R.E-2*R.E*sm(0,1,(u-4)/3.2);dir=-1;}else{lat=-R.E;dir=-1;}
  o.x=p.x+nr.x*lat;o.y=p.y+.95;o.z=p.z+nr.z*lat;o.ry=Math.atan2(dir*nr.x,dir*nr.z);o.rx=0;o.rz=0;o.moving=u<3.2||(u>=4&&u<7.2);o.dir=dir;return o;}
const craneAng=t=>TAU_*t/CRANE.per+CRANE.ph;
function cranePath(t){if(!C||!C.piv)return null;const a=craneAng(t),o=C.craneOut;o.x=C.piv.x+Math.cos(a)*CRANE.R;o.z=C.piv.z+Math.sin(a)*CRANE.R;o.y=C.piv.y+1.65;
  o.ry=-a;o.rx=0;o.rz=0;return o;}
function driverPath(t){if(!C||C.drvI==null)return null;const D=DRIVER,u=mod(t+D.ph,D.per),s=-D.L+D.v*u;if(s>D.L)return null;
  const i=C.drvI,p=P[i],nr=NR[i],o=C.drvOut;o.x=p.x+nr.x*s;o.y=p.y+1.1;o.z=p.z+nr.z*s;o.ry=Math.atan2(nr.x,nr.z);o.rx=0;o.rz=0;return o;}

const HZ=[
  {kind:'mover',get mesh(){return C&&C.clockObj;},path:t=>{CLK=t;return null;},r:.1},   // never there: it only hands us the clock
  ...DROPS.map((D,k)=>({kind:'mover',get mesh(){return C&&C.drops&&C.drops[k]&&C.drops[k].mesh;},path:t=>dropPath(k,t),r:D.r,effect:'spin',face:false})),
  ...JETS.map((J,k)=>({kind:'mover',get mesh(){return C&&C.jets&&C.jets[k]&&C.jets[k].hit;},path:t=>jetPath(k,t),r:1.5,len:3.75,effect:'spin',face:false})),
  ...DEVILS.map((D,k)=>({kind:'mover',get mesh(){return C&&C.devils&&C.devils[k]&&C.devils[k].mesh;},path:t=>devilPath(k,t),r:2.4,effect:'slow',face:false})),
  {kind:'mover',get mesh(){return C&&C.rover;},path:t=>roverPath(t),r:1.5,len:1.1,effect:'bump',face:false},
  {kind:'mover',get mesh(){return C&&C.load;},path:t=>cranePath(t),r:1.7,len:1.2,effect:'bump',face:false},
  {kind:'mover',get mesh(){return C&&C.pod;},path:t=>driverPath(t),r:1.3,len:2.4,effect:'spin',face:false}];

/* ================= small helpers ================= */
const TXC={};const ctex=(k,...a)=>TXC[k]||(TXC[k]=canvasTex(...a));   // canvas pictures are made once
const S=o=>new THREE.MeshStandardMaterial(o);
const add=o=>{WD.add(o);return o;};
function mesh(geo,mat,x=0,y=0,z=0,o={}){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(o.ry)m.rotation.y=o.ry;m.castShadow=o.cast!==false;m.receiveShadow=true;(o.to||WD).add(m);return m;}
// keep a moving mesh out of the engine's 'merge everything that stands still' step (a mesh with a child is never merged)
function keep(o){o.traverse(c=>{if(c.isMesh&&!c.isInstancedMesh&&!c.children.length)c.add(new THREE.Object3D());});return o;}
function nearI(x,z){let b=0,bd=1e18;for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;}
function mk(pos,idx,mat,o={}){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  if(o.uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(o.uv,2));if(o.col)g.setAttribute('color',new THREE.Float32BufferAttribute(o.col,3));
  if(idx)g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.castShadow=o.cast!==false;m.receiveShadow=true;WD.add(m);return m;}
// many copies in one draw: [x,y,z,ry,sx,sy,sz,rx,rz]
function inst(geo,mat,list,o={}){if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length),q=new THREE.Object3D();
  list.forEach(([x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0],k)=>{q.position.set(x,y,z);q.rotation.set(rx,ry,rz,'YXZ');q.scale.set(sx,sy,sz);q.updateMatrix();im.setMatrixAt(k,q.matrix);});
  im.castShadow=!!o.cast;im.receiveShadow=true;im.frustumCulled=false;WD.add(im);return im;}
const at=(i,lat,dy=0)=>[P[i].x+NR[i].x*lat,P[i].y+dy,P[i].z+NR[i].z*lat];

/* ================= pictures drawn by code ================= */
const glowTex=()=>ctex('mglow',64,64,g=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.22,'rgba(255,236,200,.8)');r.addColorStop(.55,'rgba(255,170,90,.25)');r.addColorStop(1,'rgba(255,140,60,0)');g.fillStyle=r;g.fillRect(0,0,64,64);});
const tailTex=()=>ctex('mtail',16,128,g=>{const r=g.createLinearGradient(0,128,0,0);r.addColorStop(0,'rgba(255,250,220,1)');r.addColorStop(.15,'rgba(255,190,90,.85)');r.addColorStop(.5,'rgba(255,110,40,.35)');r.addColorStop(1,'rgba(180,60,20,0)');g.fillStyle=r;g.fillRect(0,0,16,128);});
const flameTex=()=>ctex('mflame',32,128,g=>{const r=g.createLinearGradient(0,128,0,0);r.addColorStop(0,'rgba(255,255,240,1)');r.addColorStop(.25,'rgba(255,210,110,.95)');r.addColorStop(.6,'rgba(255,110,30,.6)');r.addColorStop(1,'rgba(200,50,10,0)');g.fillStyle=r;g.fillRect(0,0,32,128);
  for(let k=0;k<40;k++){g.fillStyle='rgba(255,255,255,.08)';g.fillRect(Math.random()*32,Math.random()*128,2,10+Math.random()*20);}});
const panelTex=()=>ctex('mpanel',256,256,g=>{g.fillStyle='#ebe8e1';g.fillRect(0,0,256,256);
  for(let k=0;k<600;k++){g.fillStyle=Math.random()<.5?'rgba(0,0,0,.035)':'rgba(255,255,255,.05)';g.fillRect(Math.random()*256,Math.random()*256,3,3);}
  g.strokeStyle='rgba(80,82,88,.55)';g.lineWidth=2;for(let x=0;x<=256;x+=64){g.beginPath();g.moveTo(x,0);g.lineTo(x,256);g.stroke();}for(let y=0;y<=256;y+=32){g.beginPath();g.moveTo(0,y);g.lineTo(256,y);g.stroke();}
  g.fillStyle='rgba(30,44,60,.9)';for(let x=12;x<256;x+=64)g.fillRect(x,104,40,14);   // a row of small windows
  g.fillStyle='rgba(200,90,30,.8)';g.fillRect(0,200,256,6);});
const hazTex=()=>ctex('mhaz',128,32,g=>{g.fillStyle='#151515';g.fillRect(0,0,128,32);g.fillStyle='#e8b31c';for(let x=-32;x<160;x+=32){g.beginPath();g.moveTo(x,0);g.lineTo(x+16,0);g.lineTo(x+32,32);g.lineTo(x+16,32);g.fill();}},2,1);
const solarTex=()=>ctex('msolar',128,128,g=>{g.fillStyle='#0b1630';g.fillRect(0,0,128,128);for(let x=0;x<8;x++)for(let y=0;y<8;y++){g.fillStyle=`rgba(${40+Math.random()*30},${70+Math.random()*40},${150+Math.random()*60},.85)`;g.fillRect(x*16+1,y*16+1,14,14);}
  g.strokeStyle='#9aa6b8';g.lineWidth=1;g.strokeRect(0,0,128,128);});
const dustTex=()=>ctex('mdust',128,256,g=>{g.clearRect(0,0,128,256);for(let k=0;k<260;k++){const x=Math.random()*128,w=2+Math.random()*9,y=Math.random()*256,h=30+Math.random()*120,a=.05+Math.random()*.18;
    const gr=g.createLinearGradient(0,y,0,y+h);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.5,`rgba(255,255,255,${a})`);gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x,y,w,h);}},2,1);
const scorchTex=()=>ctex('mscorch',128,128,g=>{const r=g.createRadialGradient(64,64,4,64,64,64);r.addColorStop(0,'rgba(20,10,6,.95)');r.addColorStop(.55,'rgba(40,18,10,.7)');r.addColorStop(1,'rgba(60,30,15,0)');g.fillStyle=r;g.fillRect(0,0,128,128);
  for(let k=0;k<70;k++){const a=Math.random()*TAU_,d=Math.random()*34;g.fillStyle=`rgba(255,${90+Math.random()*90|0},20,${.5+Math.random()*.5})`;g.fillRect(64+Math.cos(a)*d,64+Math.sin(a)*d,2+Math.random()*3,2+Math.random()*3);}});
const signTex=(key,text,bg,fg)=>ctex(key,512,128,g=>{g.fillStyle=bg;g.fillRect(0,0,512,128);g.strokeStyle=fg;g.lineWidth=8;g.strokeRect(6,6,500,116);
  g.fillStyle=fg;g.font='bold 62px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,68);});
const flagTex=()=>ctex('mflag',128,80,g=>{g.fillStyle='#d9531e';g.fillRect(0,0,128,80);g.fillStyle='#f4f1ea';g.fillRect(0,30,128,20);g.beginPath();g.arc(40,40,16,0,TAU_);g.fillStyle='#b8401a';g.fill();
  g.strokeStyle='#f4f1ea';g.lineWidth=3;g.stroke();g.beginPath();g.arc(40,40,24,-.6,.9);g.stroke();});

/* ================= materials ================= */
function groundMat(){const rp=[.125,.125];   // the Mars ground: rusty regolith with stones, sandy drifts, dark basalt patches and the frost of the polar cap
  const m=S({map:atex('canyon/ground_color.jpg',{rep:rp}),normalMap:atex('canyon/ground_normal.jpg',{rep:rp,srgb:false}),roughness:.96,color:0xffcaa0});
  const sand=atex('temple/sand_color.jpg');
  m.onBeforeCompile=sh=>{injectWorldPos(sh);sh.uniforms.sandMap={value:sand};
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','uniform sampler2D sandMap;\nvoid main() {').replace('#include <map_fragment>',`#include <map_fragment>
    vec3 big=texture2D(map,vUv*0.071+.31).rgb;diffuseColor.rgb*=mix(vec3(1.0),big*2.0,0.35);
    float n1=sin(vWP.x*.012+1.7)*sin(vWP.z*.0105)+.55*sin(vWP.x*.029+vWP.z*.021+.6);
    vec3 sd=mapTexelToLinear(texture2D(sandMap,vWP.xz*.11)).rgb*vec3(1.5,.86,.55);
    diffuseColor.rgb=mix(diffuseColor.rgb,sd,smoothstep(.15,.85,n1)*.7);
    float n2=sin(vWP.x*.043+.3)*sin(vWP.z*.037+1.1);diffuseColor.rgb*=1.0-.18*smoothstep(.55,.95,n2);
    vec2 fq=(vWP.xz-vec2(-100.0,30.0))/vec2(62.0,120.0);
    float fr=(1.0-smoothstep(.55,1.0,length(fq)))*smoothstep(-.35,.35,n1*.6+sin(vWP.x*.08)*sin(vWP.z*.07)*.5+.25);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.9,.95),fr*.85);`);};
  m.customProgramCacheKey=()=>'marsground';return m;}
function makeMats(){
  const M={ground:groundMat(),
    sand:S({map:atex('temple/sand_color.jpg',{rep:[1/7,1/7]}),normalMap:atex('temple/sand_normal.jpg',{rep:[1/7,1/7],srgb:false}),roughness:.97,color:0xffa874,side:THREE.DoubleSide}),
    white:S({map:panelTex(),color:0xf4f1ea,roughness:.5,metalness:.15}),
    tube:S({map:panelTex(),color:0xf0ede6,roughness:.55,metalness:.15,side:THREE.DoubleSide}),
    white2:S({color:0xe8e4dc,roughness:.6,metalness:.1}),
    steel:S({map:atex('metal_color.jpg'),color:0xe6e9ee,roughness:.28,metalness:.9}),
    dark:S({color:0x34373d,roughness:.45,metalness:.7}),
    glass:S({color:0x22303c,roughness:.06,metalness:.9,emissive:0xffa860,emissiveIntensity:.35}),
    orange:S({color:0xe2611c,roughness:.55,metalness:.1}),
    foil:S({color:0xd6a443,roughness:.25,metalness:1}),
    hazard:S({map:hazTex(),roughness:.6}),
    solar:S({map:solarTex(),roughness:.2,metalness:.7}),
    lamp:S({color:0x222222,emissive:0xfff1d8,emissiveIntensity:2.5}),
    blue:S({color:0x0a1830,emissive:0x40b8ff,emissiveIntensity:1.6}),
    conc:S({color:0xb9aa9c,roughness:.92}),
    hot:S({map:atex('lava_color.jpg'),emissiveMap:atex('lava_color.jpg'),emissive:0xffffff,emissiveIntensity:1.6,color:0x553322,roughness:.9}),
    rock:triMat('canyon/rock',{scale:.06,color:0xe0a27c}),
    rockD:triMat('canyon/rock',{scale:.06,color:0xd09470,side:THREE.DoubleSide}),
    rockFar:triMat('canyon/rock',{scale:.015,color:0xd8a07a}),
    boulder:triMat('canyon/rock',{scale:.25,color:0xc07858}),
    ice:triMat('ice',{scale:.08,rough:.15,color:0xeef7ff,env:1.4}),
    snow:triMat('snow',{scale:.08,color:0xfbf6f0}),
    dustband:triMat('snow',{scale:.08,color:0xd9a988})};
  M.add=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
  return M;}

/* ================= sky: a butterscotch Mars sky, a small pale sun with a bluish glow, and the two moons ================= */
function marsSky(){const sdv=new THREE.Vector3(...SUN).normalize(),hz=new THREE.Color(HAZE);
  const m=new THREE.ShaderMaterial({uniforms:{sd:{value:sdv},hz:{value:new THREE.Vector3(hz.r,hz.g,hz.b)},m1:{value:new THREE.Vector3(.62,.36,.7).normalize()},m2:{value:new THREE.Vector3(.72,.52,-.46).normalize()}},
    side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,toneMapped:false,
    vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=vec4(p.xy,p.w*0.9999,p.w);}',
    fragmentShader:`uniform vec3 sd;uniform vec3 hz;uniform vec3 m1;uniform vec3 m2;varying vec3 vD;
    vec3 moon(vec3 d,vec3 m,float R,float lump,vec3 col,vec3 bg){if(dot(d,m)<0.9)return bg;vec3 u=normalize(cross(m,vec3(0.0,1.0,0.0)));vec3 v=cross(u,m);
      vec2 q=vec2(dot(d,u),dot(d,v))/R;float a=atan(q.y,q.x);float l=length(q)*(1.0+lump*(.5*sin(a*3.0+1.3)+.3*sin(a*5.0+.4)));if(l>1.0)return bg;
      vec3 n=normalize(q.x*u+q.y*v-sqrt(max(0.0,1.0-l*l))*m);float lit=max(dot(n,sd),0.0);float cr=.82+.18*sin(q.x*9.0+1.0)*sin(q.y*8.0+2.0);
      return mix(bg,col*(.1+.95*lit)*cr,smoothstep(1.0,.88,l)*.9);}
    void main(){vec3 d=normalize(vD);float y=d.y;
      vec3 top=vec3(.50,.33,.27),mid=vec3(.76,.55,.42);
      vec3 c=mix(hz,mid,smoothstep(.0,.22,y));c=mix(c,top,smoothstep(.18,.95,y));
      if(y<0.0)c=hz*mix(1.0,.86,smoothstep(0.0,-.2,y));
      float s=max(dot(d,sd),0.0);
      c+=vec3(.40,.50,.62)*pow(s,40.0)*.45;   // Mars dust makes the sky round the sun a little blue
      c+=vec3(.22,.16,.10)*pow(s,5.0);
      c=mix(c,vec3(1.0,.98,.94),smoothstep(.99972,.99986,s));
      c=moon(d,m1,.024,.18,vec3(.62,.55,.5),c);   // Phobos: lumpy
      c=moon(d,m2,.010,.1,vec3(.72,.66,.6),c);    // Deimos: small
      gl_FragColor=vec4(c,1.0);}`});
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),m);sky.frustumCulled=false;sky.renderOrder=-9.5;   // after the engine's photo sky (-100) and plain sky dome (-10): ours covers bothsky.scale.setScalar(10);
  sky.onBeforeRender=(r,s,cam)=>{sky.position.copy(cam.position);sky.updateMatrixWorld();sky.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse,sky.matrixWorld);};
  add(keep(sky));}

/* ================= the crater (the road jumps over it) and the big canyon (the road jumps across it) ================= */
function craterH(x,z){const cr=C.cr,dx=x-cr.cx,dz=z-cr.cz,r=Math.hypot(dx,dz),a=Math.atan2(dz,dx),f=.5+.5*Math.cos(a-cr.thn),H=5+2*f,Rc=25-3*f,Ro=46+4*f;
  const nz=.35*Math.sin(a*7+1.3)+.25*Math.sin(a*13+r*.2);
  if(r>=Ro)return -.08;
  if(r>Rc)return (H+nz*.6)*(1-sm(Rc,Ro,r))-.08;                    // the outer slope
  if(r>16)return H+nz*.5;                                           // the flat top of the rim
  if(r>9){const t=(r-9)/7;return -14+(H+14)*(1-(1-t)*(1-t))+nz*4*t*(1-t);}   // the steep inner wall
  return -14-1.5*(1-(r/9)*(r/9))+.4*Math.sin(x*.7)*Math.sin(z*.6);}   // the floor
// never above the road: near the road the crater is pushed just under it
function crClamp(x,z,h){let b=-1,bd=1e9;for(const i of C.crIdx){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}
  if(b<0||GAP[b])return h;const lat=Math.abs((x-P[b].x)*NR[b].x+(z-P[b].z)*NR[b].z);if(lat>HW+7)return h;
  return Math.min(h,P[b].y-.35+Math.max(0,lat-HW-1)*1.1);}
// the height of the ground at a point (only the crater changes it; the canyon is a hole you fall into)
function gH(x,z){const cr=C&&C.cr;if(!cr)return 0;const dx=x-cr.cx,dz=z-cr.cz,d2=dx*dx+dz*dz;if(d2>53*53)return 0;let h=craterH(x,z);if(d2>13*13)h=crClamp(x,z,h);return Math.max(h,-15.6);}
function craterSetup(){const [cx,cz]=PT.crater,lip=nearI(...PT.lip1);C.cr={cx,cz,thn:Math.atan2(P[lip].z-cz,P[lip].x-cx)};
  C.crIdx=[];const a=nearI(...PT.cr0),b=nearI(...PT.cr3);for(let i=(a-6+N)%N;i!==(b+7)%N;i=(i+1)%N)C.crIdx.push(i);}
function craterBuild(M){const cr=C.cr,R=[0,3,6,9,10.5,12,13.5,15,16,17.5,19,20.5,22,23.5,25,27,29.5,32,35,38,41,44,47,50,53],K=96;
  const parts=[{pos:[],idx:[],uv:[],r0:0,r1:16,mat:M.rockD},{pos:[],idx:[],uv:[],r0:16,r1:99,mat:M.ground}];
  for(const Q of parts){const rs=R.filter(r=>r>=Q.r0&&r<=Q.r1);
    rs.forEach((r,j)=>{for(let k=0;k<=K;k++){const a=k/K*TAU_,x=cr.cx+Math.cos(a)*r,z=cr.cz+Math.sin(a)*r;let h=craterH(x,z);if(r>13)h=crClamp(x,z,h);Q.pos.push(x,h,z);Q.uv.push(x,-z);}
      if(j)for(let k=0;k<K;k++){const p0=(j-1)*(K+1)+k,p1=j*(K+1)+k;Q.idx.push(p0,p0+1,p1,p1,p0+1,p1+1);}});
    mk(Q.pos,Q.idx,Q.mat,{uv:Q.uv});}
  // rocks on the crater floor
  const L=[];for(let k=0;k<26;k++){const a=rand()*TAU_,r=Math.sqrt(rand())*10,x=cr.cx+Math.cos(a)*r,z=cr.cz+Math.sin(a)*r,s=.4+rand()*1.4;L.push([x,craterH(x,z)+s*.2,z,rand()*TAU_,s*1.3,s*.8,s]);}
  inst(lumpy(new THREE.DodecahedronGeometry(1,1),.2,1.7),M.boulder,L);}
// the canyon: a long meandering hole in the ground with layered red walls, 75 m deep
function chasmSetup(){const lip=nearI(...PT.lip2);let a=lip;for(let k=0;k<6&&!GAP[(a+1)%N];k++)a=(a+1)%N;let b=(a+1)%N;for(let k=0;k<40&&GAP[b];k++)b=(b+1)%N;
  const pa=P[a],pb=P[b],gx=(pa.x+pb.x)/2,gz=(pa.z+pb.z)/2,len=Math.hypot(pb.x-pa.x,pb.z-pa.z)||1,tx=(pb.x-pa.x)/len,tz=(pb.z-pa.z)/len,half=len/2;
  let ax=tz,az=-tx;if(ax*(0-gx)+az*(0-gz)<0){ax=-ax;az=-az;}   // +s points to the middle of the map
  const s0=-560,s1=64,hwAt=s=>{const as=Math.abs(s);let w=half-.4;if(as>HW+5)w+=16*sm(HW+5,70,as)*(.75+.25*Math.sin(s*.045+1));return w*sm(s1,40,s)*sm(s0,s0+40,s);},
    cAt=s=>9*sm(HW+5,90,Math.abs(s))*Math.sin(s*.019+.7),W=(s,w)=>[gx+ax*s+tx*w,gz+az*s+tz*w];
  const ss=[];for(let s=s0+8;s<-30;s+=8)ss.push(s);for(let s=-30;s<30;s+=3)ss.push(s);for(let s=30;s<s1;s+=6)ss.push(s);
  const e1=ss.map(s=>W(s,cAt(s)-hwAt(s))),e2=ss.map(s=>W(s,cAt(s)+hwAt(s)));
  const poly=[W(s0,0),...e1,W(s1,cAt(s1)),...e2.reverse()];
  C.ch={poly,gx,gz,ax,az,tx,tz,half,ss};}
function inPoly(x,z,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,zi]=poly[i],[xj,zj]=poly[j];if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))c=!c;}return c;}
const inChasm=(x,z)=>!!(C.ch&&inPoly(x,z,C.ch.poly));
const inCrater=(x,z)=>{const cr=C.cr;return cr&&(x-cr.cx)**2+(z-cr.cz)**2<52*52;};
function chasmBuild(M){const poly=C.ch.poly,n=poly.length;let A=0;for(let i=0;i<n;i++){const [x0,z0]=poly[i],[x1,z1]=poly[(i+1)%n];A+=x0*z1-x1*z0;}const sg=A>0?1:-1;
  const ys=[.1,-3,-8,-15,-24,-35,-48,-62,-76],pos=[],col=[],idx=[];
  for(let k=0;k<=n;k++){const i=k%n,[x,z]=poly[i],[xp,zp]=poly[(i-1+n)%n],[xn,zn]=poly[(i+1)%n];let dx=xn-xp,dz=zn-zp;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const ox=sg*dz,oz=-sg*dx;   // out of the hole, into the rock
    ys.forEach((y,r)=>{const off=r?1.7*Math.sin(i*.41+r*1.7)+1.1*Math.sin(i*.13+r*.6)+.6*Math.sin(i*1.3+r*3.1):0;pos.push(x+ox*off,y,z+oz*off);
      const dk=1-.62*(r/(ys.length-1)),band=.9+.1*Math.sin(r*2.3+i*.05);col.push(dk*band,dk*band*.92,dk*band*.86);});
    if(k){const a=(k-1)*ys.length,b=k*ys.length;for(let r=0;r<ys.length-1;r++)idx.push(a+r,b+r,a+r+1,b+r,b+r+1,a+r+1);}}
  const wm=triMat('canyon/rock',{scale:.05,color:0xe0a27c,side:THREE.DoubleSide});wm.vertexColors=true;mk(pos,idx,wm,{col});
  const sh=new THREE.Shape(poly.map(([x,z])=>new THREE.Vector2(x,-z))),fg=new THREE.ShapeGeometry(sh);fg.rotateX(-PI_/2);fg.translate(0,-75,0);
  const fl=new THREE.Mesh(fg,S({color:0x4a2416,roughness:1}));fl.receiveShadow=true;add(fl);
  // rubble along the rims (not where the road crosses)
  const L=[],c=C.ch;for(let k=0;k<110;k++){const s=-260+rand()*320;if(Math.abs(s)<HW+8)continue;const q=rand()<.5?-1:1,j=c.ss.reduce((b,v,ii)=>Math.abs(v-s)<Math.abs(c.ss[b]-s)?ii:b,0),side=q<0?k%2:1-k%2;
    const e=poly[1+j+(side?0:0)];if(!e)continue;const x=e[0]+rr(3),z=e[1]+rr(3);if(inChasm(x,z))continue;const s2=.4+rand()*1.6;L.push([x,s2*.2,z,rand()*TAU_,s2*1.3,s2*.8,s2]);}
  inst(lumpy(new THREE.DodecahedronGeometry(1,1),.2,1.7),M.boulder,L);}

/* ================= the ground: one big sheet with two holes (the crater bowl and the canyon) ================= */
function groundBuild(M){const E=2200,sh=new THREE.Shape([new THREE.Vector2(-E,-E),new THREE.Vector2(E,-E),new THREE.Vector2(E,E),new THREE.Vector2(-E,E)]);
  const cr=C.cr,hole1=new THREE.Path();for(let k=0;k<48;k++){const a=k/48*TAU_,x=cr.cx+Math.cos(a)*30,z=cr.cz+Math.sin(a)*30;k?hole1.lineTo(x,-z):hole1.moveTo(x,-z);}hole1.closePath();
  const hole2=new THREE.Path(C.ch.poly.map(([x,z])=>new THREE.Vector2(x,-z)));hole2.closePath();sh.holes.push(hole1,hole2);
  const g=new THREE.ShapeGeometry(sh);g.rotateX(-PI_/2);const m=new THREE.Mesh(g,M.ground);m.receiveShadow=true;add(m);}

/* ================= raised road: rock banks under it (crater rim, canyon rim) and sand dunes under the dune road ================= */
function embank(i0,i1,strip,mat,o={}){const pos=[],idx=[],uv=[],k=o.k??.75,base=o.base??2.5;
  const push=(x,y,z)=>{pos.push(x,y,z);uv.push(x,-z);return pos.length/3-1;};
  const sect=(i,q)=>{const p=P[i],n=NR[i],cx=p.x+n.x*q.c,cz=p.z+n.z*q.c,sp=base+Math.max(0,q.y-gH(cx,cz))*k+.5*Math.sin(i*.37),out=[];
    for(const [w,dy] of [[q.hw+sp,null],[q.hw+.9,-.55],[q.hw+.05,-.05],[-q.hw-.05,-.05],[-q.hw-.9,-.55],[-q.hw-sp,null]]){const x=p.x+n.x*(q.c+w),z=p.z+n.z*(q.c+w);out.push(push(x,dy==null?gH(x,z)-.4:q.y+dy,z));}
    return out;};
  const cap=(Sx,flip)=>{const c=Sx.map(v=>push(pos[v*3],pos[v*3+1],pos[v*3+2]));for(let e=1;e<5;e++)flip?idx.push(c[0],c[e+1],c[e]):idx.push(c[0],c[e],c[e+1]);};
  let S0=null;const cnt=(i1-i0+N)%N;
  for(let j=0;j<=cnt;j++){const i=(i0+j)%N,q=strip(i);
    if(!q){if(S0)cap(S0,false);S0=null;continue;}
    const Sx=sect(i,q);if(!S0)cap(Sx,true);else for(let e=0;e<5;e++)idx.push(S0[e],Sx[e],S0[e+1],Sx[e],Sx[e+1],S0[e+1]);
    const nq=strip((i+1)%N);if(nq&&nq.y<q.y-1){cap(Sx,false);S0=null;continue;}
    S0=Sx;}
  if(S0)cap(S0,false);
  if(idx.length)mk(pos,idx,mat,{uv});}

/* ================= the split: slot canyon walls on one road, dunes under the other ================= */
function forkBuild(M){const F=window.FORKS&&window.FORKS[0];if(!F)return;C.F=F;const L=F.len;
  // canyon walls round 'Through the canyon' (route 0)
  const j0=Math.round(.27*L),j1=Math.round(.73*L);
  for(const side of [1,-1]){const pos=[],idx=[],K=9;
    for(let j=j0;j<=j1;j++){const i=(F.a+j)%N,p=P[i],n=NR[i],c=OFF[0][i],hw=HWF[i],t=(j-j0)/(j1-j0),rise=sm(0,.16,t)*sm(1,.84,t),H=4+22*rise+2*Math.sin(j*.13),s=j*.21+side*3;
      const atp=(w,y)=>pos.push(p.x+n.x*(c+side*w),y,p.z+n.z*(c+side*w));
      for(let k=0;k<=6;k++){const f=k/6;atp(hw+2.2+1.0*Math.sin(f*5.5+s)+.6*Math.sin(f*13+s*1.7)-1.1*f*f+(1-rise)*6,-.5+H*f);}
      atp(hw+8+2*rise,H+.3);atp(hw+13,-.5);
      if(j>j0){const a=(j-j0-1)*K,b=(j-j0)*K;for(let k=0;k<K-1;k++){if(side>0)idx.push(a+k,a+k+1,b+k,b+k,a+k+1,b+k+1);else idx.push(a+k,b+k,a+k+1,b+k,b+k+1,a+k+1);}}}
    mk(pos,idx,M.rockD);}
  // a natural rock arch over the canyon road
  {const i=(F.a+Math.round(.5*L))%N,p=P[i],n=NR[i],c=OFF[0][i],pts=[];for(let k=0;k<=20;k++){const a=k/20*PI_,w=Math.cos(a)*(HWF[i]+4),h=Math.sin(a)*13;pts.push(new THREE.Vector3(p.x+n.x*(c+w),h+5+Math.sin(k*.9)*.4,p.z+n.z*(c+w)));}
    const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),40,2.6,12,false);lumpy(g,.12,.6);mesh(g,M.rockD);}
  // dunes under 'Over the dunes' (route 1): soft sand slopes
  embank(F.a,(F.a+L)%N,i=>FKI[i]===F.k&&!GR[1][i]&&YR[1][i]>.25?{c:OFF[1][i],y:YR[1][i],hw:HWF[i]}:null,M.sand,{k:1.6,base:3});
  // a sign where the roads part
  {const i=(F.a+Math.round(.17*L))%N,p=P[i],g=new THREE.Group();g.position.set(p.x,0,p.z);g.rotation.y=HEAD[i]+PI_;add(g);
    for(const x of [-3.2,3.2])mesh(new THREE.BoxGeometry(.3,5,.3),M.dark,x,2.5,0,{to:g});
    mesh(new THREE.PlaneGeometry(8,2),S({map:signTex('msign','◀ CANYON   DUNES ▶','#1f2630','#f2b33a'),roughness:.6,side:THREE.DoubleSide}),0,4.6,.2,{to:g});}}

/* ================= road paint, marker posts, the icy road ================= */
function roadLines(){const wht=[],dash=[],o=new THREE.Object3D(),ICE=window.ICE;
  for(let i=0;i<N;i+=2){const i2=(i+2)%N;if(GAP[i]||GAP[(i+1)%N]||ICE[i])continue;const fk=FKI[i]>=0,routes=fk?[...Array(window.RK[i]).keys()]:[-1];
    for(const r of routes){if(fk&&(GR[r][i]||GR[r][i2]))continue;const c=r>=0?OFF[r][i]:0,y=r>=0?YR[r][i]:P[i].y,y2=r>=0?YR[r][i2]:P[i2].y;if(Math.abs(y2-y)>1)continue;
      const hw=r>=0?HWF[i]:HW,pitch=-Math.atan2(y2-y,2*SP),p=P[i],nn=NR[i],h=HEAD[i];
      for(const s of [-(hw-.55),hw-.55])wht.push([p.x+nn.x*(c+s),y+.035,p.z+nn.z*(c+s),h,pitch]);
      if(i%8===0)dash.push([p.x+nn.x*c,y+.035,p.z+nn.z*c,h,pitch]);}}
  for(const [arr,geo] of [[wht,new THREE.BoxGeometry(.15,.02,SP*2+.05)],[dash,new THREE.BoxGeometry(.2,.02,SP*2.2)]]){if(!arr.length)continue;
    const im=new THREE.InstancedMesh(geo,S({color:0xece6dc,roughness:.6}),arr.length);
    arr.forEach(([x,y,z,h,pt],k)=>{o.position.set(x,y,z);o.rotation.set(pt,h,0,'YXZ');o.updateMatrix();im.setMatrixAt(k,o.matrix);});im.receiveShadow=true;im.frustumCulled=false;add(im);}}
function markers(){const poles=[],tops=[],skip=[C.jetI,C.roverI,C.drvI,C.craneI],step=5;
  for(let i=0;i<N;i+=step){if(FKI[i]>=0||GAP[i]||P[i].y>.35||(C.tun&&((i-C.tun[0]+N)%N)<=((C.tun[1]-C.tun[0]+N)%N)+2))continue;
    if(skip.some(s=>s!=null&&Math.min(Math.abs(i-s),N-Math.abs(i-s))<6))continue;
    for(const sd2 of [1,-1]){const [x,y,z]=at(i,sd2*(HW+1.5));poles.push([x,.65,z]);tops.push([x,1.25,z,HEAD[i]]);}}
  inst(new THREE.CylinderGeometry(.07,.09,1.3,6),S({color:0xe2611c,roughness:.6}),poles);
  inst(new THREE.BoxGeometry(.16,.18,.05),S({color:0xffffff,emissive:0xffffff,emissiveIntensity:.25,roughness:.3}),tops);}
function iceRoad(i0,i1){const pos=[],uv=[],idx=[],side=[];let j=0;
  for(let i=i0;;i=(i+1)%N){const p=P[i],n=NR[i],y=p.y+.035;pos.push(p.x+n.x*HW,y,p.z+n.z*HW,p.x-n.x*HW,y,p.z-n.z*HW);side.push(0,1);const v=j*SP/4;uv.push(0,v,HW*2/4,v);
    if(j){const a=(j-1)*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}j++;if(i===i1||j>N)break;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('side',new THREE.Float32BufferAttribute(side,1));g.setIndex(idx);g.computeVertexNormals();
  const m=realRoadMat('ice');m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-4;const r=new THREE.Mesh(g,m);r.receiveShadow=true;add(r);}

/* ================= Ares Base ================= */
function dome(x,z,R,M){const g=new THREE.Group();g.position.set(x,0,z);add(g);
  mesh(new THREE.SphereGeometry(R,28,12,0,TAU_,0,PI_/2),M.white,0,0,0,{to:g});
  mesh(new THREE.CylinderGeometry(R+.35,R+.6,1.2,28),M.dark,0,.6,0,{to:g});
  mesh(new THREE.CylinderGeometry(R*.975,R*.985,1.1,28,1,true),M.glass,0,R*.3,0,{to:g,cast:false});
  mesh(new THREE.BoxGeometry(3.2,3.4,3),M.white2,0,1.7,-R+.6,{to:g});mesh(new THREE.BoxGeometry(2,2.6,.2),M.hazard,0,1.5,-R-.95,{to:g});
  mesh(new THREE.CylinderGeometry(.06,.06,4,6),M.dark,R*.3,R*.95+2,0,{to:g});mesh(new THREE.SphereGeometry(.18,8,6),M.lamp,R*.3,R*.95+4,0,{to:g});}
function habTunnel(M){const i0=nearI(...PT.tunA),i1=nearI(...PT.tunB);C.tun=[i0,i1];const R=HW+3,H=8.6,K=18,pos=[],uv=[],idx=[],cnt=(i1-i0+N)%N;
  for(let j=0;j<=cnt;j++){const i=(i0+j)%N,p=P[i],n=NR[i];for(let k=0;k<=K;k++){const a=k/K*PI_;pos.push(p.x+n.x*Math.cos(a)*R,p.y+Math.sin(a)*H,p.z+n.z*Math.cos(a)*R);uv.push(k/K*6,j*SP/6);}
    if(j){const a=(j-1)*(K+1),b=j*(K+1);for(let k=0;k<K;k++)idx.push(a+k,b+k,a+k+1,b+k,b+k+1,a+k+1);}}
  mk(pos,idx,M.tube,{uv});
  const lamps=[];
  for(let j=0;j<=cnt;j++){const i=(i0+j)%N;
    if(j%3===0||j===cnt){const big=j===0||j===cnt,g=new THREE.Group();g.position.copy(P[i]);g.rotation.y=HEAD[i];add(g);   // ribs, thick airlock rings at the ends
      const rib=mesh(new THREE.TorusGeometry(R+(big?.3:.12),big?.9:.32,6,30,PI_),big?M.orange:M.white2,0,0,0,{to:g});rib.scale.y=H/R;}
    if(j%2===0)for(const s of [-2.6,2.6]){const [x,y,z]=at(i,s,H-.35);lamps.push([x,y,z,HEAD[i]]);}}
  inst(new THREE.BoxGeometry(.5,.08,1.3),M.lamp,lamps);
  // the name over the entrance
  const p=P[i0],t=T[i0],g=new THREE.Group();g.position.set(p.x-t.x*1.2,p.y+H+1.6,p.z-t.z*1.2);g.rotation.y=HEAD[i0]+PI_;add(g);
  mesh(new THREE.PlaneGeometry(12,3),S({map:signTex('mares','ARES BASE','#e2611c','#fff6ea'),roughness:.6,side:THREE.DoubleSide,emissive:0x331100}),0,0,0,{to:g});
  // a short tube from the tunnel to a dome beside it
  {const j=Math.round(cnt*.45),i=(i0+j)%N,[x,y,z]=at(i,-(R+4),3.2),q=mesh(new THREE.CylinderGeometry(2.6,2.6,9,16),M.tube,x,y,z);q.rotation.set(PI_/2,HEAD[i]+PI_/2,0,'YXZ');}}
function baseBuild(M){
  // habitat domes beside the start straight (north side) and the far side
  for(const [x,z,R] of [[-95,-150,10],[-40,-150,8],[5,-150,9],[85,-150,10],[-70,-212,12],[20,-214,9]])if(window.distToTrack(x,z)>R+HW+2)dome(x,z,R,M);
  // a greenhouse: a glass dome glowing green
  {const g=mesh(new THREE.SphereGeometry(9,24,10,0,TAU_,0,PI_/2),S({color:0x9fe0a0,emissive:0x3a9a40,emissiveIntensity:.6,roughness:.1,metalness:.3,transparent:true,opacity:.85}),-20,0,-236,{cast:false});
    mesh(new THREE.CylinderGeometry(9.3,9.6,1,24),M.dark,-20,.5,-236);}
  // solar panel fields
  const pan=[],post=[];
  const field=(x0,z0,nx,nz,dx,dz)=>{for(let a=0;a<nx;a++)for(let b=0;b<nz;b++){const x=x0+a*dx,z=z0+b*dz;if(Math.abs(x)<196&&Math.abs(z)<196&&window.distToTrack(x,z)<HW+5)continue;pan.push([x,1.5,z,0,1,1,1,-.55,0]);post.push([x,.75,z]);}};
  field(-150,-205,14,4,6.5,6);field(-158,-150,4,3,6.5,5.5);field(130,-215,8,3,6.5,6);
  inst(new THREE.BoxGeometry(5.6,.08,3),M.solar,pan,{cast:true});inst(new THREE.CylinderGeometry(.09,.09,1.5,6),M.dark,post);
  // fuel tanks
  for(const [x,z] of [[70,-205],[78,-205],[86,-205]]){mesh(new THREE.SphereGeometry(3.4,18,12),M.white,x,3.6,z);mesh(new THREE.CylinderGeometry(.3,.3,3.6,6),M.dark,x,1.2,z);}
  // a landing pad with a lander standing on it
  {const x=-125,z=-215;mesh(new THREE.CylinderGeometry(13,13,.3,32),M.conc,x,.15,z,{cast:false});mesh(new THREE.RingGeometry(6,7,32).rotateX(-PI_/2),S({color:0xe8b31c,roughness:.6}),x,.32,z,{cast:false});
    const g=new THREE.Group();g.position.set(x,0,z);add(g);mesh(new THREE.CylinderGeometry(2.2,3.2,4,8),M.foil,0,4,0,{to:g});mesh(new THREE.ConeGeometry(2.2,2.6,8),M.white,0,7.3,0,{to:g});
    for(let k=0;k<4;k++){const a=k/4*TAU_+.4,l=mesh(new THREE.CylinderGeometry(.12,.12,4.2,6),M.steel,Math.cos(a)*3.4,1.6,Math.sin(a)*3.4,{to:g});l.rotation.set(Math.sin(a)*.5,0,-Math.cos(a)*.5);
      mesh(new THREE.CylinderGeometry(.6,.6,.12,10),M.dark,Math.cos(a)*4.4,.06,Math.sin(a)*4.4,{to:g});}}
  // radio masts and a big dish
  for(const [x,z,h] of [[-122,-152,22],[-150,-200,16]]){mesh(new THREE.CylinderGeometry(.18,.3,h,6),M.steel,x,h/2,z);mesh(new THREE.SphereGeometry(.3,8,6),M.lamp,x,h,z);
    for(const y of [h*.5,h*.8]){const d=mesh(new THREE.CylinderGeometry(.9,.2,.3,12),M.white2,x+.6,y,z);d.rotation.z=PI_/2;}}
  {const x=-100,z=-232,d=mesh(new THREE.SphereGeometry(9,24,10,0,TAU_,0,PI_*.32),S({color:0xe8e4dc,roughness:.35,metalness:.3,side:THREE.DoubleSide}),x,13,z);d.rotation.set(-2.2,.6,0);
    mesh(new THREE.CylinderGeometry(.8,1.4,11,8),M.dark,x,5.5,z);}
  // the flag of the Ares racing team by the start line
  {const x=-100,z=-160;mesh(new THREE.CylinderGeometry(.08,.1,9,8),M.steel,x,4.5,z);const f=mesh(new THREE.PlaneGeometry(3.2,2),S({map:flagTex(),roughness:.8,side:THREE.DoubleSide}),x+1.65,7.8,z,{cast:true});f.rotation.y=.3;
    mesh(new THREE.BoxGeometry(3.3,.06,.06),M.steel,x+1.65,8.8,z);}}
// the rover's garage (one side of the road) and the lab (other side)
function garageBuild(M){const i=C.roverI;for(const s of [-1,1]){const [x,,z]=at(i,s*(ROVER.E+1.5)),g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=HEAD[i];add(g);
    mesh(new THREE.BoxGeometry(5,4.2,.4),M.white,0,2.1,-3,{to:g});mesh(new THREE.BoxGeometry(5,4.2,.4),M.white,0,2.1,3,{to:g});mesh(new THREE.BoxGeometry(5.4,.4,6.4),M.white2,0,4.3,0,{to:g});
    mesh(new THREE.BoxGeometry(.4,4.2,6),M.white,s*2.6,2.1,0,{to:g});mesh(new THREE.BoxGeometry(.25,.5,6),M.hazard,-s*2.5,4,0,{to:g,cast:false});}
  // yellow and black stripes across the road where the rover crosses
  for(const d of [-3.2,3.2]){const p=P[i],t=T[i],m=mesh(new THREE.PlaneGeometry(2*HW,.8).rotateX(-PI_/2),S({map:hazTex(),roughness:.5,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),p.x+t.x*d,p.y+.045,p.z+t.z*d,{cast:false});m.rotation.y=HEAD[i];}}
function roverBuild(M){const g=new THREE.Group();C.wheels=[];
  mesh(new THREE.BoxGeometry(2.3,.7,3),M.white,0,.15,0,{to:g});mesh(new THREE.BoxGeometry(2.4,.12,3.1),M.foil,0,.56,0,{to:g});
  for(const z of [-1.25,0,1.25])for(const x of [-1.35,1.35]){const w=mesh(new THREE.CylinderGeometry(.48,.48,.42,14),M.dark,x,-.47,z,{to:g});w.rotation.z=PI_/2;C.wheels.push(w);}
  mesh(new THREE.BoxGeometry(.12,.5,2.6),M.steel,-1.35,-.05,0,{to:g});mesh(new THREE.BoxGeometry(.12,.5,2.6),M.steel,1.35,-.05,0,{to:g});
  mesh(new THREE.CylinderGeometry(.08,.08,1.9,6),M.steel,.6,1.5,1.0,{to:g});mesh(new THREE.BoxGeometry(.7,.4,.45),M.white2,.6,2.5,1.05,{to:g});
  mesh(new THREE.SphereGeometry(.09,8,6),M.blue,.45,2.5,1.3,{to:g});mesh(new THREE.SphereGeometry(.09,8,6),M.blue,.75,2.5,1.3,{to:g});
  const dish=mesh(new THREE.CylinderGeometry(.5,.1,.15,14),M.white2,-.55,.95,.2,{to:g});dish.rotation.x=-.8;
  mesh(new THREE.CylinderGeometry(.32,.32,.9,10),M.dark,0,.45,-1.75,{to:g}).rotation.x=PI_/2-.5;
  mesh(new THREE.CylinderGeometry(.02,.02,1.4,4),M.steel,-.9,1.2,-1,{to:g});
  C.rover=g;}
/* the crane: it turns all the time, and its load sweeps over the road at kart height */
function craneBuild(M){const i=C.craneI,[px,py,pz]=at(i,CRANE.lat);C.piv={x:px,y:py,z:pz};const g=new THREE.Group();g.position.set(px,py,pz);add(g);const top=CRANE.top;
  for(const [x,z] of [[-1.3,-1.3],[1.3,-1.3],[-1.3,1.3],[1.3,1.3]])mesh(new THREE.BoxGeometry(.35,top,.35),M.orange,x,top/2,z,{to:g});
  for(let y=2;y<top;y+=3){mesh(new THREE.BoxGeometry(2.9,.18,.18),M.orange,0,y,-1.3,{to:g});mesh(new THREE.BoxGeometry(2.9,.18,.18),M.orange,0,y,1.3,{to:g});mesh(new THREE.BoxGeometry(.18,.18,2.9),M.orange,-1.3,y,0,{to:g});mesh(new THREE.BoxGeometry(.18,.18,2.9),M.orange,1.3,y,0,{to:g});}
  mesh(new THREE.BoxGeometry(4,1,4),M.conc,0,.5,0,{to:g});
  const tur=new THREE.Group();tur.position.y=top;g.add(tur);C.turret=tur;
  mesh(new THREE.BoxGeometry(2.8,1.8,3),M.white,0,.9,0,{to:tur});mesh(new THREE.BoxGeometry(.9,.9,CRANE.R+2),M.orange,0,.3,(CRANE.R+2)/2-1,{to:tur});
  mesh(new THREE.BoxGeometry(.7,.7,7),M.orange,0,.3,-4.5,{to:tur});mesh(new THREE.BoxGeometry(2.2,1.8,2),M.conc,0,-.3,-7.5,{to:tur});
  mesh(new THREE.BoxGeometry(1.2,.5,1.2),M.dark,0,-.2,CRANE.R,{to:tur});
  const rad=new THREE.Group();rad.position.set(0,2.4,0);tur.add(rad);C.radar=rad;   // a radar dish spinning on top
  mesh(new THREE.CylinderGeometry(.15,.15,1.2,6),M.steel,0,-.3,0,{to:rad});const dsh=mesh(new THREE.SphereGeometry(1.7,16,8,0,TAU_,0,PI_/3),S({color:0xeeeeee,roughness:.4,metalness:.4,side:THREE.DoubleSide}),0,.6,0,{to:rad});dsh.rotation.x=PI_/2;
  keep(g);
  const cable=mesh(new THREE.CylinderGeometry(.06,.06,1,6),M.dark,0,0,0,{cast:false});keep(cable);C.cable=cable;
  // the load: a cargo container on a hook
  const L=new THREE.Group();mesh(new THREE.BoxGeometry(2.4,2.4,3.6),M.orange,0,0,0,{to:L});mesh(new THREE.BoxGeometry(2.45,.5,3.65),M.hazard,0,-.9,0,{to:L});
  mesh(new THREE.BoxGeometry(.5,.5,.5),M.dark,0,1.45,0,{to:L});C.load=L;}
/* the cargo cannon: rails across the road, a launcher and a catcher, warning lights */
function driverBuild(M){const i=C.drvI,p=P[i],g=new THREE.Group();g.position.copy(p);g.rotation.y=HEAD[i];add(g);   // local x = across the road
  for(const z of [-.9,.9])mesh(new THREE.BoxGeometry(2*DRIVER.L+8,.06,.35),M.dark,0,.04,z,{to:g,cast:false});
  mesh(new THREE.BoxGeometry(2*DRIVER.L+8,.03,.25),M.blue,0,.05,0,{to:g,cast:false});
  for(const s of [-1,1]){for(let x=HW+3;x<DRIVER.L-4;x+=4){const r=mesh(new THREE.TorusGeometry(2.1,.22,8,24),M.blue,s*x,1.4,0,{to:g});r.rotation.y=PI_/2;}
    const port=mesh(new THREE.TorusGeometry(2.8,.7,10,28),M.white,s*(DRIVER.L-8),1.6,0,{to:g});port.rotation.y=PI_/2;
    mesh(new THREE.BoxGeometry(9,5.4,6.4),M.white2,s*(DRIVER.L-3),2.7,0,{to:g});mesh(new THREE.BoxGeometry(.3,5.4,6.5),M.hazard,s*(DRIVER.L-7.6),2.7,0,{to:g});}
  C.warnM=S({color:0x300404,emissive:0xff2010,emissiveIntensity:.2});
  for(const s of [-1,1])for(const z of [-4,4]){mesh(new THREE.CylinderGeometry(.1,.1,3,6),M.dark,s*(HW+1.6),1.5,z,{to:g});mesh(new THREE.SphereGeometry(.32,10,8),C.warnM,s*(HW+1.6),3.1,z,{to:g});}
  const pod=new THREE.Group();const b=mesh(new THREE.CylinderGeometry(1.1,1.1,4.6,16),M.white,0,0,0,{to:pod});b.rotation.x=PI_/2;
  for(const z of [-2.3,2.3])mesh(new THREE.SphereGeometry(1.1,16,10),M.white,0,0,z,{to:pod});
  const st=mesh(new THREE.CylinderGeometry(1.13,1.13,.5,16),M.blue,0,0,.6,{to:pod});st.rotation.x=PI_/2;
  const tail=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:0x60c8ff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));tail.position.z=-3.6;tail.scale.set(4,4,1);pod.add(tail);
  C.pod=pod;}
/* the rocket on its launch pad, and the flame jets across the road */
function rocketBuild(M){const i=C.jetI,[cx,,cz]=at(i,42),g=new THREE.Group();g.position.set(cx,0,cz);g.rotation.y=HEAD[i];add(g);   // local x points away from the road
  mesh(new THREE.CylinderGeometry(15,16.5,1.4,40),M.conc,0,.7,0,{to:g});mesh(new THREE.CylinderGeometry(5.6,6.4,2.4,24),M.dark,0,2.6,0,{to:g});
  mesh(new THREE.BoxGeometry(30-HW,.25,5),S({color:0x2a201c,roughness:1}),-15-(42-HW-3-15)/2+1,.13,0,{to:g,cast:false});   // the flame trench to the road
  mesh(new THREE.CylinderGeometry(4.5,4.5,36,40),M.steel,0,3.8+18,0,{to:g});
  for(const y of [8,20,32])mesh(new THREE.CylinderGeometry(4.56,4.56,.35,40),M.dark,0,3.8+y,0,{to:g});
  {const pr=[];for(let k=0;k<=14;k++){const t=k/14;pr.push(new THREE.Vector2(4.5*Math.sqrt(Math.max(0,1-t*t*.98)),t*12));}mesh(new THREE.LatheGeometry(pr,40),M.steel,0,3.8+36,0,{to:g});}
  for(let k=0;k<4;k++){const a=k/4*TAU_+PI_/4,f=mesh(new THREE.BoxGeometry(.35,7,3.6),M.steel,Math.cos(a)*5.6,7.5,Math.sin(a)*5.6,{to:g});f.rotation.y=-a;}
  for(const s of [-1,1]){const f=mesh(new THREE.BoxGeometry(.3,5,2.2),M.dark,s*4.9,35,0,{to:g});f.rotation.z=s*.12;}
  C.rocketGlow=S({color:0x111111,emissive:0xff8a3a,emissiveIntensity:.1});
  for(const [x,z] of [[0,0],[1.7,1.2],[-1.7,1.2],[0,-2]]){mesh(new THREE.CylinderGeometry(.6,1.0,1.8,14,1,true),M.dark,x,3.0,z,{to:g});mesh(new THREE.CircleGeometry(.85,14).rotateX(PI_/2),C.rocketGlow,x,2.2,z,{to:g,cast:false});}
  // the launch tower
  const tw=13,H=56;for(const [x,z] of [[-2.2,-2.2],[2.2,-2.2],[-2.2,2.2],[2.2,2.2]])mesh(new THREE.BoxGeometry(.8,H,.8),M.dark,tw+x,H/2,z,{to:g});
  for(let y=4;y<H;y+=4){mesh(new THREE.BoxGeometry(5.2,.3,.3),M.dark,tw,y,-2.2,{to:g});mesh(new THREE.BoxGeometry(5.2,.3,.3),M.dark,tw,y,2.2,{to:g});mesh(new THREE.BoxGeometry(.3,.3,5.2),M.dark,tw-2.2,y,0,{to:g});mesh(new THREE.BoxGeometry(.3,.3,5.2),M.dark,tw+2.2,y,0,{to:g});
    const d=mesh(new THREE.BoxGeometry(.22,5.6,.22),M.dark,tw,y+2,2.2,{to:g});d.rotation.z=(y/4)%2?.75:-.75;}
  for(const y of [41,50]){mesh(new THREE.BoxGeometry(8,1,1.6),M.dark,tw-5.5,y,0,{to:g});mesh(new THREE.BoxGeometry(1.2,.6,6),M.orange,tw-9,y,0,{to:g});}
  mesh(new THREE.SphereGeometry(.4,8,6),S({color:0x300404,emissive:0xff2010,emissiveIntensity:2}),tw,H+.5,0,{to:g,cast:false});
  // the two vents at the road edges (one each side) and their flames
  C.jets=JETS.map((J,k)=>{const sdd=J.side,[x,y,z]=at(i,sdd*(HW+2.4)),h=new THREE.Group();h.position.set(x,y,z);h.rotation.y=Math.atan2(-sdd*NR[i].x,-sdd*NR[i].z);add(h);   // local +z = into the road
    mesh(new THREE.BoxGeometry(4,2.6,2.2),M.conc,0,1.3,-.6,{to:h});mesh(new THREE.BoxGeometry(4.05,.5,2.25),M.hazard,0,2.5,-.6,{to:h,cast:false});
    const nozM=S({color:0x221a16,emissive:0xff6a1a,emissiveIntensity:.15});const nz=mesh(new THREE.CylinderGeometry(.85,1.05,1,16),nozM,0,1.0,.6,{to:h});nz.rotation.x=PI_/2;
    const fl=new THREE.Group();fl.position.set(0,1.0,1.1);h.add(fl);
    const fm=new THREE.MeshBasicMaterial({map:flameTex(),color:0xffb070,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});fm.userData.noPipe=true;
    const fc=new THREE.MeshBasicMaterial({map:flameTex(),color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});fc.userData.noPipe=true;
    const og=new THREE.CylinderGeometry(2.6,.75,11,16,1,true).rotateX(PI_/2).translate(0,0,5.5),ig=new THREE.CylinderGeometry(1.2,.45,8,12,1,true).rotateX(PI_/2).translate(0,0,4);
    const o1=new THREE.Mesh(og,fm),o2=new THREE.Mesh(ig,fc);o1.renderOrder=o2.renderOrder=6;fl.add(o1,o2);fl.visible=false;keep(h);
    return {hit:new THREE.Object3D(),flame:fl,nozM,fire:false};});
  C.jetOut=[{},{}];}

/* ================= dust devils, meteors, falling rocks ================= */
function devilsBuild(){const tex=dustTex(),mat=new THREE.MeshStandardMaterial({map:tex,color:0xd09468,transparent:true,opacity:.62,depthWrite:false,side:THREE.DoubleSide,roughness:1});
  const skirt=new THREE.MeshBasicMaterial({map:glowTex(),color:0xb07048,transparent:true,opacity:.45,depthWrite:false});C.dustTex=tex;
  C.devils=DEVILS.map((D,k)=>{const g=new THREE.Group();
    for(const [rt,rb,h,y] of [[2.6,.8,6,0],[4.6,2.5,10,6],[7.5,4.4,14,16]]){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,22,1,true).translate(0,y+h/2-1.2,0),mat);m.renderOrder=3;g.add(m);}
    const sk=new THREE.Mesh(new THREE.PlaneGeometry(10,10).rotateX(-PI_/2),skirt);sk.position.y=-1.1;g.add(sk);
    return {i:nearI(...D.at),mesh:g,out:{}};});}
function dropsBuild(M){const F=C.F,rockG=lumpy(new THREE.DodecahedronGeometry(1.5,1),.2,1.8),stoneG=lumpy(new THREE.DodecahedronGeometry(1.3,1),.22,1.6);
  C.drops=DROPS.map((D,k)=>{let i0;if(D.route!=null){if(!F)i0=0;else i0=(F.a+Math.round(D.u*F.len))%N;}else i0=nearI(...D.at);
    const met=D.kind==='meteor',g=new THREE.Group(),rock=new THREE.Mesh(met?rockG:stoneG,met?M.hot:M.boulder);rock.castShadow=true;g.add(rock);let tail=null,glow=null;
    if(met){const tm=new THREE.MeshBasicMaterial({map:tailTex(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});tm.userData.noPipe=true;
      tail=new THREE.Mesh(new THREE.CylinderGeometry(.25,1.4,30,10,1,true).rotateX(PI_/2).translate(0,0,15),tm);g.add(tail);
      glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:0xffa050,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));glow.scale.set(11,11,1);g.add(glow);}
    // the warning: a red ring on the road and a shrinking 'target' ring (and a faint red beam for a meteor)
    const ring=new THREE.Group(),rm=new THREE.MeshBasicMaterial({color:0xff2a18,transparent:true,opacity:.6,depthWrite:false,side:THREE.DoubleSide}),im=rm.clone();
    const R=D.r+1.6,o=new THREE.Mesh(new THREE.RingGeometry(R-.55,R,48).rotateX(-PI_/2),rm),inn=new THREE.Mesh(new THREE.RingGeometry(R-.35,R,48).rotateX(-PI_/2),im);
    o.renderOrder=inn.renderOrder=7;ring.add(o,inn);let beam=null,bm=null;
    if(met){bm=M.add(0xff3a20);bm.opacity=.1;beam=new THREE.Mesh(new THREE.CylinderGeometry(.5,1.6,70,12,1,true).translate(0,35,0),bm);beam.renderOrder=7;ring.add(beam);}
    ring.visible=false;add(ring);
    const scM=new THREE.MeshBasicMaterial({map:scorchTex(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
    const scorch=new THREE.Mesh(new THREE.PlaneGeometry(met?8:5,met?8:5).rotateX(-PI_/2),scM);scorch.visible=false;scorch.renderOrder=2;add(scorch);
    const flash=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:met?0xffd2a0:0xd8b090,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));flash.visible=false;add(flash);
    return {k,i:i0,mesh:g,rock,tail,glow,ring,ringM:rm,inner:inn,innerM:im,beam,beamM:bm,scorch,scorchM:scM,flash,boomN:null,tg:{},out:{}};});}

/* ================= scenery ================= */
function rocksBuild(M,lo){const L=[];
  for(let t=0;t<3200&&L.length<(lo?170:320);t++){const x=rr(440),z=rr(440),ins=Math.abs(x)<196&&Math.abs(z)<196,d=window.distToTrack(x,z);if(d<HW+3)continue;
    if(inChasm(x,z)||inCrater(x,z))continue;if(!ins&&rand()<.4)continue;const s=.3+Math.pow(rand(),2.4)*(ins?2.0:4.2);L.push([x,s*.2,z,rand()*TAU_,s*1.3,s*.8,s,rr(.3),rr(.3)]);}
  inst(lumpy(new THREE.DodecahedronGeometry(1,1),.22,1.7),M.boulder,L,{cast:true});}
// sand dunes: soft mounds with a steep side away from the wind
function dunesBuild(M){const pos=[],uv=[],idx=[];
  const dune=(x0,z0,ra,rb,H,ang)=>{const K=20,Rn=8,base=pos.length/3,ca=Math.cos(ang),sa=Math.sin(ang);
    for(let j=0;j<=Rn;j++){const r=j/Rn;for(let k=0;k<=K;k++){const a=k/K*TAU_,u=Math.cos(a)*r,v=Math.sin(a)*r,h=H*Math.pow(Math.max(0,1-r*r),1.4)*(1+.35*u)-.12*r*r;
        const lx=u*ra,lz=v*rb,x=x0+lx*ca-lz*sa,z=z0+lx*sa+lz*ca;pos.push(x,h,z);uv.push(x,-z);}
      if(j)for(let k=0;k<K;k++){const p0=base+(j-1)*(K+1)+k,p1=base+j*(K+1)+k;idx.push(p0,p1,p0+1,p1,p1+1,p0+1);}}};
  let made=0;for(let t=0;t<900&&made<40;t++){const far=made<30,a=rand()*TAU_,r=far?230+rand()*380:rand()*200,x=far?Math.cos(a)*r:150+rr(18),z=far?Math.sin(a)*r:-20+rr(70);
    const ra=far?18+rand()*30:8+rand()*5,rb=ra*(.5+rand()*.3),H=far?4+rand()*7:2+rand()*1.5;if(window.distToTrack(x,z)<ra+HW+4||inChasm(x,z)||inCrater(x,z))continue;
    if(far&&Math.abs(x)<196&&Math.abs(z)<196)continue;dune(x,z,ra,rb,H,.7+rr(.3));made++;}
  if(idx.length){const m=mk(pos,idx,M.sand,{uv});m.castShadow=false;}}
// small craters: a raised rim of ground and a dark floor
function smallCraters(M){let made=0;const ground=M.ground;
  for(let t=0;t<600&&made<16;t++){const R=4+rand()*12,far=made>7,a=rand()*TAU_,r=far?220+rand()*300:rand()*190,x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(window.distToTrack(x,z)<R*1.6+HW+3||inChasm(x,z)||inCrater(x,z))continue;made++;
    const pos=[],uv=[],idx=[],K=36,rs=[0,.55,.8,.95,1.05,1.2,1.45,1.7];
    rs.forEach((q,j)=>{for(let k=0;k<=K;k++){const an=k/K*TAU_,rq=q*R,px=x+Math.cos(an)*rq,pz=z+Math.sin(an)*rq,h=q<1?-.05+.18*R*Math.pow(q,3):.18*R*Math.pow(Math.max(0,1-(q-1)/.7),2)-.05;pos.push(px,h,pz);uv.push(px,-pz);}
      if(j)for(let k=0;k<K;k++){const p0=(j-1)*(K+1)+k,p1=j*(K+1)+k;idx.push(p0,p0+1,p1,p1,p0+1,p1+1);}});
    mk(pos,idx,ground,{uv,cast:false});
    const fl=new THREE.Mesh(new THREE.CircleGeometry(R*.62,24).rotateX(-PI_/2),S({color:0x6a3420,roughness:1,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));fl.position.set(x,.02,z);fl.receiveShadow=true;add(fl);}}
// mesas and buttes in the middle distance
function mesaGeo(R,H){const seg=36,prof=[[0,1.3],[.12,1.1],[.22,1],[.6,.97],[.94,.95],[1,.9]],pos=[],idx=[],ph=rand()*9,ph2=rand()*9;
  const rad=a=>R*(1+.22*(.6*Math.sin(a*3+ph)+.3*Math.sin(a*7+ph2)+.15*Math.sin(a*13+ph)));
  for(let j=0;j<prof.length;j++){const [t,s]=prof[j];for(let i=0;i<=seg;i++){const a=i/seg*TAU_,r=rad(a)*s;pos.push(Math.cos(a)*r,t*H,Math.sin(a)*r);}
    if(j)for(let i=0;i<seg;i++){const p0=(j-1)*(seg+1)+i,p1=j*(seg+1)+i;idx.push(p0,p1,p0+1,p1,p1+1,p0+1);}}
  const c=pos.length/3;pos.push(0,H,0);const top=(prof.length-1)*(seg+1);for(let i=0;i<seg;i++)idx.push(top+i,c,top+i+1);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;}
function mesasBuild(M){for(let k=0;k<16;k++){const a=k/16*TAU_+rr(.15),r=330+rand()*380,x=Math.cos(a)*r,z=Math.sin(a)*r;if(inChasm(x,z))continue;
    const m=new THREE.Mesh(mesaGeo(20+rand()*45,25+rand()*55),M.rockFar);m.position.set(x,-1,z);m.rotation.y=rand()*TAU_;m.receiveShadow=true;add(m);}
  // two rock buttes guarding the canyon jump
  const lip=nearI(...PT.lip2);for(const s of [1,-1]){const [x,,z]=at(lip,s*(HW+20)),m=new THREE.Mesh(mesaGeo(9,17),M.rock);m.position.set(x,-.5,z);m.castShadow=m.receiveShadow=true;add(m);}}
// the polar cap: layered ice cliffs (white ice with red dust bands) and ice blocks by the icy road
function iceBuild(M,i0,i1){
  for(const [x,z,R] of [[-138,85,16],[-125,132,11],[-142,-52,12],[-48,-150,0]]){if(!R||window.distToTrack(x,z)<R*1.35+HW+3||inChasm(x,z))continue;
    let r=R,y=0;for(let k=0;k<5;k++){const h=2+rand()*1.4,g=lumpy(new THREE.CylinderGeometry(r*.92,r,h,28,2),.08,.25),m=new THREE.Mesh(g,k%2?M.dustband:M.snow);m.position.set(x+rr(1.5),y+h/2,z+rr(1.5));m.castShadow=m.receiveShadow=true;add(m);y+=h;r*=.78;}}
  const L=[],cnt=(i1-i0+N)%N;for(let k=0;k<46;k++){const i=(i0+Math.floor(rand()*cnt))%N,s=rand()<.5?-1:1,d=HW+3+Math.pow(rand(),1.5)*28,[x,,z]=at(i,s*d);
    if(window.distToTrack(x,z)<HW+2.5)continue;const sc=.4+rand()*1.5;L.push([x,sc*.3,z,rand()*TAU_,sc*1.2,sc*.9,sc,rr(.4),rr(.4)]);}
  inst(lumpy(new THREE.IcosahedronGeometry(1,1),.25,2.1),M.ice,L,{cast:true});}
// a crashed lander: tipped over, a broken leg, a heat shield and bits all around
function landerBuild(M){const x=-128,z=-110;if(window.distToTrack(x,z)<HW+12)return;const g=new THREE.Group();g.position.set(x,0,z);g.rotation.set(0,.8,.42);add(g);
  mesh(new THREE.CylinderGeometry(2.4,3.2,3.2,8),M.foil,0,2.2,0,{to:g});mesh(new THREE.ConeGeometry(2.4,2.2,8),M.white,0,4.9,0,{to:g});
  for(let k=0;k<3;k++){const a=k/3*TAU_,l=mesh(new THREE.CylinderGeometry(.12,.12,k?4:2,6),M.steel,Math.cos(a)*3,1,Math.sin(a)*3,{to:g});l.rotation.set(Math.sin(a)*.6,0,-Math.cos(a)*.6);}
  const hs=mesh(new THREE.SphereGeometry(4,20,6,0,TAU_,0,.6),S({color:0x6a4a3a,roughness:.8,side:THREE.DoubleSide}),x+9,-2.4,z-5);hs.rotation.set(.5,0,.3);
  const bits=[];for(let k=0;k<40;k++)bits.push([x+rr(16),.1,z+rr(16),rand()*TAU_,.3+rand()*1.2,.1+rand()*.3,.3+rand()*.9,rr(.4),rr(.4)]);inst(new THREE.BoxGeometry(1,1,1),M.foil,bits);
  const tr=new THREE.Mesh(new THREE.PlaneGeometry(6,40).rotateX(-PI_/2),S({color:0x4a2416,roughness:1,transparent:true,opacity:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));tr.position.set(x-12,.03,z+14);tr.rotation.y=.8;add(tr);}
// far away: a ring of hills and Olympus Mons, drawn in flat colours that already include the dusty haze (cheap, and they never fog away)
function rawMat(){return new THREE.ShaderMaterial({vertexShader:'attribute vec3 vcol;varying vec3 vC;void main(){vC=vcol;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.0);}',fog:false});}
function shadeRaw(g,base,hazeK){const pa=g.attributes.position,na=g.attributes.normal,sv=new THREE.Vector3(...SUN).normalize(),hz=new THREE.Color(HAZE),col=[];
  for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),l=Math.max(0,na.getX(i)*sv.x+na.getY(i)*sv.y+na.getZ(i)*sv.z),k=.42+.72*l,f=hazeK(Math.hypot(x,z),y);
    col.push(base.r*k*(1-f)+hz.r*f,base.g*k*(1-f)+hz.g*f,base.b*k*(1-f)+hz.b*f);}
  g.setAttribute('vcol',new THREE.Float32BufferAttribute(col,3));}
function farBuild(){const seg=180,rings=16,R0=700,R1=1500,pos=[],idx=[];
  for(let j=0;j<=rings;j++){const t=j/rings,r=R0+(R1-R0)*t;for(let i=0;i<=seg;i++){const a=i/seg*TAU_,x=Math.cos(a)*r,z=Math.sin(a)*r;
      const ridge=1-Math.abs(Math.sin(x*.006+Math.sin(z*.004)*2.2)*Math.cos(z*.007+Math.sin(x*.005)*1.9)),nw=sm(.4,1,(-x*.7+z*.7)/r);   // lower towards Olympus Mons (north-west)
      const h=(70*ridge+25*Math.sin(a*7+1)+15)*sm(0,.25,t)*(1-.35*t)*(1-.75*nw);pos.push(x,h-6,z);}
    if(j)for(let i=0;i<seg;i++){const p0=(j-1)*(seg+1)+i,p1=j*(seg+1)+i;idx.push(p0,p1,p0+1,p1,p1+1,p0+1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  shadeRaw(g,new THREE.Color(0xa25a36),(d,y)=>Math.min(.86,.38+.4*sm(700,1500,d)-.0015*y));const m=new THREE.Mesh(g,rawMat());m.frustumCulled=false;add(m);
  // Olympus Mons: the biggest volcano in the Solar System, a huge flat shield with a crater on top
  const pr=[];for(let k=0;k<=40;k++){const r=1150*(1-k/40),h=r>150?240*(1-Math.pow(r/1150,1.6))*(r>1060?sm(1150,1060,r)*.6+.4:1):240*(1-Math.pow(150/1150,1.6))-38*(1-(r/150)*(r/150));pr.push(new THREE.Vector2(Math.max(.01,r),h));}
  const og=new THREE.LatheGeometry(pr,72);og.computeVertexNormals();og.translate(-1750,-6,1520);
  shadeRaw(og,new THREE.Color(0xb46a40),(d,y)=>Math.min(.8,.74-.0011*y));const om=new THREE.Mesh(og,rawMat());om.frustumCulled=false;add(om);}

/* ================= the engine's own pieces we change ================= */
function fixEngineBits(M){const conc=concreteM(),rm=[];
  WD.traverse(o=>{if(!o.isMesh)return;const g=o.geometry,m=o.material;
    if(m&&m.isMeshBasicMaterial&&m.color&&m.color.getHex()===0x0a1620&&g.type==='PlaneGeometry')rm.push(o);   // the dark 'crack' over each gap: we have a real crater and canyon
    else if(m===conc&&g.type==='BoxGeometry'&&g.parameters&&Math.abs(g.parameters.height-.6)<1e-6&&Math.abs(g.parameters.depth-1.2)<1e-6)rm.push(o);});   // and its concrete lips
  for(const o of rm)o.parent.remove(o);
  WD.traverse(o=>{if(o.isMesh&&o.material===conc)o.material=M.rockD;});   // the raised road body: red rock, not concrete
  // boulders: red Mars rock; geysers: CO2 frost (white and blue, not lava orange)
  for(const h of window.HAZ||[]){if(h.type==='boulder'&&h.m)h.m.material=M.boulder;
    if(h.type==='geyser'){h.col.material.color.setHex(0xeaf6ff);h.col.material.opacity=.72;const gc=h.glow.material.color;gc.setHex(0x7fc8ff);
      gc.setHex=function(v){return THREE.Color.prototype.setHex.call(this,v===0xffe08a?0xffffff:0x7fc8ff);};}}}

/* ================= build ================= */
function build(def){sd=9137;CLK=null;
  P=window.P;NR=window.NR;T=window.T;HEAD=window.HEAD;N=window.N;HW=window.HW;SP=window.SPACING;OFF=window.OFF;YR=window.YR;HWF=window.HWF;GAP=window.GAP;FKI=window.FKI;GR=window.GR;WD=window.world;
  const L=gfxLevel(),lo=L==='vlow'||L==='low',M=makeMats();
  C={M,clockObj:new THREE.Object3D(),hinted:false,lgHint:false,fxAcc:0,jetOn:[false,false],drvLast:-1,
    jetI:nearI(...PT.jets),roverI:nearI(...PT.rover),craneI:nearI(...PT.crane),drvI:nearI(...PT.driver),roverOut:{},craneOut:{},drvOut:{}};
  marsSky();
  craterSetup();chasmSetup();
  fixEngineBits(M);
  groundBuild(M);craterBuild(M);chasmBuild(M);
  embank(0,N-1,i=>FKI[i]<0&&!GAP[i]&&P[i].y-gH(P[i].x,P[i].z)>.25?{c:0,y:P[i].y,hw:HW}:null,M.rockD);
  forkBuild(M);
  // the polar ice cap: a slippery road
  const i0=nearI(...PT.iceA),i1=nearI(...PT.iceB),ICE=window.ICE;for(let i=i0;i!==i1;i=(i+1)%N)ICE[i]=true;iceRoad(i0,i1);
  habTunnel(M);baseBuild(M);garageBuild(M);roverBuild(M);craneBuild(M);driverBuild(M);rocketBuild(M);
  devilsBuild();dropsBuild(M);
  roadLines();markers();
  rocksBuild(M,lo);dunesBuild(M);smallCraters(M);mesasBuild(M);iceBuild(M,i0,i1);landerBuild(M);farBuild();
  C.geys=(window.HAZ||[]).filter(h=>h.type==='geyser');}

/* ================= every frame ================= */
function boom(D,g,cam){const d=Math.hypot(cam.x-g.x,cam.y-g.y,cam.z-g.z);if(d>230)return;const nr=1-d/230,met=D.kind==='meteor';
  if(typeof zfxEmit==='function'){for(let q=0;q<(met?26:12);q++){const a=rand()*TAU_,sp=(met?9:5)+rand()*(met?14:6);zfxEmit(2,g.x,g.y+.6,g.z,Math.cos(a)*sp,(3+rand()*9)*(met?1:.6),Math.sin(a)*sp,.5+rand()*.5,.45+rand()*.4,1,1,met?.55:.8,met?.2:.6);}
    for(let q=0;q<(met?14:8);q++){const a=rand()*TAU_,sp=2+rand()*5;zfxEmit(3,g.x+Math.cos(a)*1.5,g.y+.8,g.z+Math.sin(a)*1.5,Math.cos(a)*sp,1+rand()*2.5,Math.sin(a)*sp,1.6+rand()*1.2,2.6+rand()*2.2,.55,.78,.5,.33);}}
  if(typeof zfxRing==='function')zfxRing(g.x,g.y+.12,g.z,1,met?11:6,.7,.8);
  if(typeof tone==='function')tone(met?52:80,met?1.1:.5,'sine',(met?.28:.14)*nr,.5);if(typeof hiss==='function')hiss(met?.7:.4,3000,250,(met?.16:.08)*nr);
  landShake=Math.max(landShake,(met?.45:.2)*nr*nr);}
function dropsTick(t,dt,cam,pl){for(const Sd of C.drops){const D=DROPS[Sd.k],c=(t+D.ph)/D.per,n=Math.floor(c),u=(c-n)*D.per,g=dropTarget(D,Sd,n);
    if(u<D.W){const p=u/D.W;Sd.ring.visible=true;Sd.ring.position.set(g.x,g.y+.08,g.z);Sd.inner.scale.set(1+(1-p)*3.2,1,1+(1-p)*3.2);
      const on=((u*(3+9*p))%1)<.55;Sd.ringM.opacity=on?.55+.4*p:.18;Sd.innerM.opacity=.3+.55*p;if(Sd.beamM)Sd.beamM.opacity=.05+.12*p;
      if(!C.hinted&&pl&&D.kind==='meteor'&&(pl.pos.x-g.x)**2+(pl.pos.z-g.z)**2<110*110){C.hinted=true;if(typeof zhint==='function')zhint('☄ Red ring = METEOR! Get out of it',2.2);}}
    else Sd.ring.visible=false;
    Sd.rock.rotation.x+=dt*4;Sd.rock.rotation.y+=dt*2.6;if(Sd.tail)Sd.tail.visible=u<D.W;if(Sd.glow)Sd.glow.visible=u<D.W;
    if(u>=D.W&&u<D.W+D.stay&&Sd.boomN!==n){Sd.boomN=n;boom(D,g,cam);}
    const sa=u-D.W;if(sa>=0&&sa<D.scorch){Sd.scorch.visible=true;Sd.scorch.position.set(g.x,g.y+.05,g.z);Sd.scorchM.opacity=Math.min(1,(D.scorch-sa)/1.2)*.9;}else Sd.scorch.visible=false;
    if(sa>=0&&sa<.35){const f=sa/.35;Sd.flash.visible=true;Sd.flash.position.set(g.x,g.y+2,g.z);Sd.flash.scale.setScalar((D.kind==='meteor'?26:10)*(.4+f));Sd.flash.material.opacity=1-f;}else Sd.flash.visible=false;}}
function jetsTick(t,cam){const u=mod(t+JPH,JPER);let any=0,warm=0;const [x,y,z]=at(C.jetI,0),d=Math.hypot(cam.x-x,cam.z-z),nr=Math.max(0,1-d/160);
  JETS.forEach((J,k)=>{const Sj=C.jets[k],w=u>=J.a-.9&&u<J.a,f=u>=J.a&&u<J.b;
    Sj.nozM.emissiveIntensity=f?4:w?(.6+2.4*(u-(J.a-.9))/.9)*(.6+.4*Math.sin(t*40)):.15;
    if(f){const gr=Math.min(1,(u-J.a)/.18),e=Math.min(1,(J.b-u)/.2);Sj.flame.visible=true;Sj.flame.scale.set(.85+.2*Math.sin(t*37+k),.85+.2*Math.sin(t*31+k*2),Math.max(.05,gr*e));any=1;}else Sj.flame.visible=false;
    if(w)warm=1;
    if(f&&!Sj.fire&&nr>0){if(typeof hiss==='function')hiss(1.4,1800,500,.14*nr);if(typeof tone==='function')tone(65,1.2,'sawtooth',.05*nr,.7);}
    Sj.fire=f;
    if(w&&nr>0&&typeof zfxEmit==='function'&&Math.random()<.5){const [nx,ny,nz]=at(C.jetI,J.side*(HW+1.4),1);zfxEmit(2,nx,ny,nz,-J.side*NR[C.jetI].x*6+rr(2),2+rand()*3,-J.side*NR[C.jetI].z*6+rr(2),.4,.35,1,1,.6,.25);}});
  if(C.rocketGlow)C.rocketGlow.emissiveIntensity=any?3.2:warm?1.2:.1;}
function craneTick(t,dt){if(!C.turret)return;const a=craneAng(t);C.turret.rotation.y=Math.atan2(Math.cos(a),Math.sin(a));C.radar.rotation.y+=dt*2.4;
  const q=cranePath(t);if(!q)return;const top=C.piv.y+CRANE.top-.2,lt=q.y+1.7;C.cable.position.set(q.x,(top+lt)/2,q.z);C.cable.scale.set(1,Math.max(.1,top-lt),1);}
function driverTick(t,cam){const D=DRIVER,u=mod(t+D.ph,D.per),travel=D.L*2/D.v,on=u<travel||u>D.per-1.0;C.warnM.emissiveIntensity=on&&(t*6)%1<.5?3:.15;
  const n=Math.floor((t+D.ph)/D.per);if(u<travel&&C.drvLast!==n){C.drvLast=n;const [x,,z]=at(C.drvI,0),d=Math.hypot(cam.x-x,cam.z-z);if(d<120&&typeof tone==='function')tone(900,.5,'sawtooth',.05*(1-d/120),.25);}}
function roverTick(t,dt){const q=roverPath(t);if(!q||!q.moving)return;for(const w of C.wheels)w.rotation.x+=dt*10;}
function devilsTick(t,dt,cam,st,ks,pl,rT){C.dustTex.offset.y=(C.dustTex.offset.y-dt*.9)%1;C.dustTex.offset.x=(C.dustTex.offset.x+dt*.35)%1;
  for(let k=0;k<C.devils.length;k++){const q=devilPath(k,t);if(!q)continue;const qx=q.x,qy=q.y,qz=q.z;
    if(typeof zfxEmit==='function'&&(cam.x-qx)**2+(cam.z-qz)**2<90*90&&Math.random()<.35){const a=rand()*TAU_;zfxEmit(3,qx+Math.cos(a)*2,qy-.8,qz+Math.sin(a)*2,-Math.sin(a)*5,2+rand()*3,Math.cos(a)*5,1.2,2.2,.35,.75,.5,.34);}
    if(st!=='race')continue;
    for(const kk of ks){if(!kk.mine||kk.gone||kk.air||kk.rail||kk.done||kk.zone)continue;const dx=kk.pos.x-qx,dz=kk.pos.z-qz;
      if(dx*dx+dz*dz<3.6*3.6&&Math.abs(kk.pos.y+.6-qy)<3&&!(kk.mmDevil>rT)){kk.mmDevil=rT+1.6;kk.air=true;kk.vy=11.5;kk.pos.y+=.25;   // a dust devil throws you up (and low gravity keeps you up there)
        if(kk===pl){flash('🌪 Dust devil!','gold');if(window.sfx&&sfx.whoosh)sfx.whoosh();}}}}}
function geysersTick(dt,cam,st){if(!C.geys||!C.geys.length||typeof zfxEmit!=='function')return;const t=st==='race'?raceT:performance.now()/1000;
  for(const h of C.geys){if((cam.x-h.x)**2+(cam.z-h.z)**2>120*120)continue;const c=mod(t+h.ph,h.period);
    if(c<1.1){for(let q=0;q<3;q++)zfxEmit(3,h.x+rr(1.2),h.y+.5,h.z+rr(1.2),rr(1.5),9+rand()*9,rr(1.5),1.4,2+rand()*1.5,.6,.9,.95,1);}
    else if(c>h.period-1.2&&Math.random()<.4)zfxEmit(3,h.x+rr(1),h.y+.3,h.z+rr(1),rr(1),1.5+rand()*2,rr(1),1,1.2,.45,.9,.95,1);}}
function frame(dt){if(!C||!C.drops)return;const t=CLK==null?performance.now()/1000:CLK,cam=camera.position,st=state,pl=player,ks=karts,rT=raceT;
  if(st==='race'&&!C.lgHint&&rT<6){C.lgHint=true;if(typeof zhint==='function')zhint('🚀 Low gravity: every jump flies far!',2.2);}
  dropsTick(t,dt,cam,pl);jetsTick(t,cam);craneTick(t,dt);driverTick(t,cam);roverTick(t,dt);devilsTick(t,dt,cam,st,ks,pl,rT);geysersTick(dt,cam,st);}

KART_MAPS.push({id:ID,name:'Mars Mayhem',tag:'Red planet',seed:4242,
  desc:'Low gravity on Mars! Jump a crater and a giant canyon, dodge meteors, dust devils, rocket flames, a rover and a cargo cannon, then slide over the polar ice.',
  ctrl:CTRL,
  height:[[PT.cr0,0],[PT.cr1,7],[PT.lip1,7],[PT.land1,5],[PT.cr2,5],[PT.cr3,0],[PT.cv0,0],[PT.cv1,10],[PT.lip2,10],[PT.land2,3],[PT.cv2,3],[PT.cv3,0]],
  jumps:[{at:PT.lip1,rise:4,ramp:18,len:34},{at:PT.lip2,rise:5,ramp:22,len:42}],
  forks:[{a:PT.forkA,b:PT.forkB,hw:5.5,split:48,merge:48,routes:[
    {name:'Through the canyon',off:19},
    {name:'Over the dunes',off:-19,h:[[.24,0],[.33,4.2],[.375,0],[.40,0],[.49,6],[.535,6],[.5355,0]],jumps:[{u:.535,rise:2,ramp:10,len:16}]}]}],
  hazardsAt:{boulders:[[[47.5,-56.6],5.2,0],[[47.5,28.8],4.6,1.9],[[48.9,92.7],5.6,3.7]],
    geysers:[[[-90.8,-60.3],-3,4.4,0],[[-87,-10.7],3,4.0,1.5],[[-97.6,56],-2.5,4.8,2.8],[[-84.5,106],2.5,4.2,.6]]},
  hazards:HZ,
  grav:15,far:3600,noPosts:true,noStand:true,noKerbs:true,noPillars:true,
  sky:HAZE,fog:[150,1500],hemi:[0xffe2c8,0x7a3f22],sun:0xfff0e0,ground:['#b5643a','#a95c36'],asphalt:'#7a4a32',roof:0xe2611c,
  scenery:{kind:'none'},back:{kind:'none'},
  song:[138,4,0],
  real:{sky:'sky_sunset',sun:SUN,fog:HAZE,fogFar:1500,exp:1.35,light:[.55,2.05],sunC:0xffeedd,hemiG:0x8a4a2a,bloom:.3,
    ground:'none',road:{tex:'savanna/road',color:0xffc7a2,rough:.95},scenery:'none'},
  build(def){build(def);},
  frame(dt){frame(dt);}
});
})();
