/* ---------- Glacier Fjord: a polar night under the northern lights ----------
   Lap: a snowy plateau with the start grid, a glacier road (a crevasse to jump, black ice), then a launch off the
   glacier's ice cliff into a long FLIGHT down the fjord (overhanging ice cornices drop chunks of ice into your path,
   ice arches and a narrow ice canyon), a PLUNGE into the icy water, a long SWIM under drifting icebergs (their keels
   bob and drift across your path) past an orca pod, a BREACH back into the air for a BLIZZARD flight (strong gusts)
   through a glacier ice tunnel where icicles drop, a frozen waterfall, then a landing on the shore road, an avalanche
   stretch (rolling snowballs, a big avalanche ball) and two hairpins climbing back up to the plateau.
   Pictures: the game's shared snow, ice, cliff and rock pictures, the storm map's night sky, j_water_normal,
   reef kelp and storm spray. Drawn by a script: the northern lights, snow, glow dots and marker poles. */
(()=>{
const ID='fjord',SEA=0,PI_=Math.PI;
let sd=4177;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,r2=n=>(rnd()-.5)*2*n;

// ---- the lap: named places on it (points near the road) ----
const PT={start:[-420,-5],glac1:[-480,73],crev:[-473,120],iceA:[-461,144],glac2:[-444,166],iceB:[-397,193],launch:[-345,205],
  plunge:[316,259],breach:[400,-235],land:[-210,-268],
  iceC:[-247,-272],shore:[-316,-275],iceD:[-309,-275],boul1:[-357,-271],boul2:[-406,-260],hp1:[-482,-160],
  aval:[-454,-227],leg:[-415,-125],iceE:[-371,-134],iceF:[-314,-126],hp2:[-259,-87],top:[-353,-19]};
const CTRL=[[-420,-5],[-475,50],[-470,130],[-420,185],[-345,205],
  [-250,250],[-130,215],[-10,270],[120,225],[250,275],[370,230],
  [470,140],[515,10],[485,-130],[400,-235],
  [280,-290],[150,-250],[20,-290],[-100,-250],[-210,-268],
  [-300,-275],[-400,-262],[-455,-230],[-494,-180],[-482,-128],[-435,-108],[-360,-128],[-300,-122],[-250,-100],[-236,-57],[-272,-24],[-350,-15]];   // (two wide hairpins: tight ones trapped karts on the inside wall)
// road heights: the plateau and glacier up high, the landing on the shore down low (the zones set their own heights)
const HEIGHTS=[[PT.start,40],[PT.glac1,40],[PT.glac2,37.5],[PT.launch,36],[PT.land,6],[PT.shore,8],[PT.hp1,15],[PT.leg,20],[PT.hp2,30],[PT.top,37]];

let C=null;     // this map's live state (made in build, animated in frame)
let ZC=null;    // the zone list, made once per build
const U={t:{value:0}};
const TXC={};const ctex=(k,...a)=>TXC[k]||(TXC[k]=canvasTex(...a));   // drawn pictures are made once and reused
const S_=o=>new THREE.MeshStandardMaterial(o);
const noise=(x,z)=>Math.sin(x*.023+1.1)*Math.sin(z*.019+.7)*.6+Math.sin(x*.051-.4)*Math.sin(z*.047+1.3)*.3+Math.sin((x-z)*.11)*.1;
const ridge=(x,z)=>{const a=x*.8+z*.6,b=z*.8-x*.6;return 1-Math.abs(Math.sin(a*.0105+Math.sin(b*.0071)*2.1)*Math.cos(b*.0093+Math.sin(a*.0123)*1.8));};
const ridge2=(x,z)=>{const a=x*.35-z*.94,b=x*.94+z*.35;return 1-Math.abs(Math.sin(a*.017+Math.sin(b*.011+1)*1.6+.7));};
const mount=(x,z)=>70+58*ridge(x,z)+46*ridge2(x,z)*ridge(z*.7+90,x*.7)+26*noise(x*.7,z*.7)+14*noise(x*2.3+40,z*2.3)+80*sstep(460,600,Math.max(Math.abs(x-20),Math.abs(z)));   // ridges and peaks, higher towards the edge
const idxOf=([x,z])=>{let b=0,bd=1e18;for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;};
// a mesh with an empty child is never merged into the static scenery (so it can still move)
function keep(o){o.traverse(c=>{if(c.isMesh&&!c.isInstancedMesh&&!c.children.length)c.add(new THREE.Object3D());});return o;}
// many copies of one shape: list of [x,y,z,ry,sx,sy,sz,rx,rz]
function inst(geo,mat,list,o={}){if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length),q=new THREE.Object3D();
  list.forEach((v,k)=>{q.position.set(v[0],v[1],v[2]);q.rotation.set(v[7]||0,v[3]||0,v[8]||0,'YXZ');q.scale.set(v[4]||1,v[5]!=null?v[5]:v[4]||1,v[6]!=null?v[6]:v[4]||1);q.updateMatrix();im.setMatrixAt(k,q.matrix);});
  im.castShadow=!!o.shadow;im.receiveShadow=true;im.frustumCulled=false;world.add(im);return im;}
// glue several shapes into one (non-indexed, same attributes)
function mergeG(list){const parts=list.map(g=>g.index?g.toNonIndexed():g),names=Object.keys(parts[0].attributes).filter(n=>parts.every(g=>g.attributes[n])),out=new THREE.BufferGeometry();
  for(const n of names){const s=parts[0].attributes[n].itemSize,tot=parts.reduce((a,g)=>a+g.attributes[n].count,0),arr=new Float32Array(tot*s);let off=0;
    for(const g of parts){arr.set(g.attributes[n].array,off);off+=g.attributes[n].array.length;}out.setAttribute(n,new THREE.BufferAttribute(arr,s));}
  return out;}

// ---- the zones: FLY down the fjord → PLUNGE → SWIM under the icebergs → BREACH → FLY through the blizzard ----
// air 1: overhanging ice cornices drop chunks of ice (where along, which side)
const CHUNK_U=[[.17,1],[.35,-1],[.52,1],[.68,-1],[.86,1]];
const CHUNK_HZ=CHUNK_U.map((c,k)=>({kind:'mover',get mesh(){return C&&C.chunks&&C.chunks[k];},path:t=>chunkPath(k,t),r:3,effect:'bump'}));
// water: three drifting icebergs whose keels bob slowly across the way, and two orca pods
const BERG=[[.24,0],[.5,2.1],[.79,4.2]];
const BERG_HZ=BERG.map((b,k)=>({kind:'mover',get mesh(){return C&&C.bergs&&C.bergs[k];},path:t=>bergPath(k,t),r:4.8,effect:'bump'}));
const ORCA=[[.33,0],[.33,1],[.33,2],[.68,0],[.68,1],[.68,2]];
const ORCA_HZ=ORCA.map((o,k)=>({kind:'mover',get mesh(){return C&&C.orcas&&C.orcas[k];},path:t=>orcaPath(k,t),r:1.6,len:2.4,effect:'bump'}));
// air 2: icicles drop from the roof of the ice tunnel
const ICIC=[[.35,-6],[.38,5],[.41,-1.5],[.44,7],[.465,-4]];
const ICIC_HZ=ICIC.map((c,k)=>({kind:'mover',get mesh(){return C&&C.icicles&&C.icicles[k];},path:t=>iciclePath(k,t),r:1,len:1.6,effect:'bump'}));
// the road: a big avalanche snowball rolls down the slope and across the road
const AVAL_HZ={kind:'mover',get mesh(){return C&&C.aval;},path:t=>avalPath(t),r:3.2,effect:'bump'};
const TUN=[.32,.47];   // where the ice tunnel is in air 2 (part of the zone)
const CANYON=[.44,.62];   // where the narrow ice canyon is in air 1
function zones(){return [
  {kind:'air',a:PT.launch,b:PT.plunge,into:'water',r:16,alt:[[0,0],[.14,10,'out'],[.32,13],[.53,7],[.74,12],[1,0,'in']],ramp:{len:34,rise:3.2},
    rings:[.1,[.24,-5,2],[.4,5,0],[.53,0,-1],[.6,-4,1],[.76,4,-1],[.9,0,2]],wind:{strength:.35,gusts:true},hazards:CHUNK_HZ},
  {kind:'water',a:PT.plunge,b:PT.breach,out:'air',surface:SEA,r:12,ry:5,tint:0x0b3a50,fogFar:85,depth:[[0,0],[.16,13,'out'],[.5,16],[.84,13],[1,0,'in']],
    rings:[[.1,0,-1],[.3,-5,0],[.42,5,1],[.58,0,-1],[.72,-5,0],[.9,0,1]],currents:[[.13,.22,0,0],[.84,.95,0,0]],kelp:[[.62,6,3.5]],
    hazards:[...BERG_HZ,...ORCA_HZ]},
  {kind:'air',a:PT.breach,b:PT.land,r:14,ramp:false,alt:[[0,0],[.25,12],[.55,15],[.85,9],[1,0]],
    rings:[[.15,0,0],[.4,0,0],[.58,-5,2],[.74,5,0],[.88,0,-1]],wind:{strength:1.1,gusts:true},hazards:ICIC_HZ}];}

// ---- the zone paths, copied once per build: x,y,z, sideways x,z for every sample ----
function zbase(){C.zb=[];for(const Z of ZONES){const n=Z.len+1,a=new Float32Array(n*5);
    for(let j=0;j<n;j++){const i=(Z.a+j)%N;a[j*5]=P[i].x;a[j*5+1]=P[i].y;a[j*5+2]=P[i].z;a[j*5+3]=NR[i].x;a[j*5+4]=NR[i].z;}
    C.zb[Z.dz]={Z,a,n};}}
// a point in zone k (def index): j samples along, lat sideways (+ = left), dy up
function zpt(k,j,lat,dy,o){const B=C&&C.zb&&C.zb[k];if(!B)return null;const n=B.n;j=Math.max(0,Math.min(n-1.0001,j));const f=Math.floor(j),t=j-f,a=B.a,p=f*5,q=Math.min(n-1,f+1)*5;
  let nx=a[p+3]+(a[q+3]-a[p+3])*t,nz=a[p+4]+(a[q+4]-a[p+4])*t;const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;
  o.x=a[p]+(a[q]-a[p])*t+nx*lat;o.y=a[p+1]+(a[q+1]-a[p+1])*t+dy;o.z=a[p+2]+(a[q+2]-a[p+2])*t+nz*lat;o.nx=nx;o.nz=nz;o.h=Math.atan2(-nz,nx);return o;}   // h: the heading (local x of a mesh turned by h points sideways)
const zlen=k=>C&&C.zb&&C.zb[k]?C.zb[k].n-1:1;

// ---- mover paths: pure functions of the race clock ----
function chunkPath(k,t){const S=C&&C.ch&&C.ch[k];if(!S)return null;const PER=4.6,c=((t+k*1.73)%PER+PER)%PER,o=S.o;o.ry=S.ry;
  if(c<1){const w=Math.sin(c*47)*.35*c;o.x=S.x0+w*S.nx;o.y=S.y0;o.z=S.z0+w*S.nz;o.rx=Math.sin(c*31)*.06*c;o.rz=0;return o;}   // it cracks and shakes: a warning
  if(c<3.2){const s=(c-1)/2.2;o.x=S.x0+(S.x1-S.x0)*s;o.z=S.z0+(S.z1-S.z0)*s;o.y=S.y0-(S.y0-S.y1)*s*s;o.rx=s*4.1;o.rz=s*2.3;return o;}   // the fall, faster and faster
  return null;}
const _ob=[],_oo=[];
function bergPath(k,t){const ph=BERG[k][1],o=_ob[k]||(_ob[k]={});if(!zpt(1,BERG[k][0]*zlen(1),6.2*Math.sin(.33*t+ph),.7*Math.sin(.55*t+ph*1.3),o))return null;
  o.rx=.035*Math.sin(.5*t+ph);o.rz=.045*Math.sin(.41*t+ph*2);o.ry=ph;return o;}
function orcaPath(k,t){const [u,m]=ORCA[k],pod=k<3?0:1,w=TAU/11,ph=t*w*(pod?-1:1)+pod*2.4-m*.42;
  return zpt(1,u*zlen(1)+30*Math.sin(ph)/SPACING,17*Math.cos(ph)+(m-1)*1.6,2.4*Math.sin(2*ph+m*.9)-.5,_oo[k]||(_oo[k]={}));}
function iciclePath(k,t){const S=C&&C.ic&&C.ic[k];if(!S)return null;const PER=2.9,c=((t+k*.83)%PER+PER)%PER,o=S.o;o.x=S.x;o.z=S.z;o.rx=-PI_/2;o.ry=S.ry;o.rz=0;
  if(c<.7){o.y=S.y0;o.rz=Math.sin(c*60)*.05;return o;}
  if(c<1.6){const s=(c-.7)/.9;o.y=S.y0-(S.y0-S.y1)*s*s;return o;}
  return null;}
function avalPath(t){const A=C&&C.av;if(!A)return null;const PER=7.5,c=((t%PER)+PER)%PER;if(c>3)return null;const s=c/3,f=s*32,f0=Math.min(31,Math.floor(f)),ft=f-f0,o=A.o;
  const lat=A.sg*(75-97*s);o.x=A.x+A.nx*lat;o.z=A.z+A.nz*lat;o.y=A.ys[f0]+(A.ys[f0+1]-A.ys[f0])*ft+3.2;o.rx=0;o.ry=A.h;o.rz=-lat/3.2;return o;}

// ---- materials ----
// ice: looked up from three sides in world space (also for copies), deep blue below the water line, snow on top, a faint glow at night
function iceMat(o={}){const m=S_({map:atex('ice_color.jpg'),normalMap:atex('ice_normal.jpg',{srgb:false}),normalScale:new THREE.Vector2(.7,.7),color:o.color!=null?o.color:0xe2f4ff,
    roughness:o.rough!=null?o.rough:.28,metalness:0,emissive:o.emi!=null?o.emi:0x0a2840,side:o.side!=null?o.side:THREE.FrontSide,envMapIntensity:1.4});
  m.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 vWP;\nvarying vec3 vWN;\nvoid main() {').replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
  vec4 fwp=vec4(transformed,1.0);vec3 fwn=objectNormal;
  #ifdef USE_INSTANCING
  fwp=instanceMatrix*fwp;fwn=mat3(instanceMatrix)*fwn;
  #endif
  vWP=(modelMatrix*fwp).xyz;vWN=normalize(mat3(modelMatrix)*fwn);`);
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','varying vec3 vWP;\nvarying vec3 vWN;\nvoid main() {').replace('#include <map_fragment>',`vec3 fan=abs(normalize(vWN));fan=pow(fan,vec3(4.0));fan/=fan.x+fan.y+fan.z;
    vec3 ftx=texture2D(map,vWP.zy*.06).rgb*fan.x+texture2D(map,vWP.xz*.06).rgb*fan.y+texture2D(map,vWP.xy*.06).rgb*fan.z;diffuseColor.rgb*=pow(ftx,vec3(2.2))*1.2;
    float uwI=smoothstep(.3,-2.5,vWP.y);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.32,.62,.85),uwI);   // below the water line: deep glacier blue
    float topS=smoothstep(.55,.85,normalize(vWN).y)*(1.0-uwI);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),topS*.8);   // snow on top`)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n    totalEmissiveRadiance*=1.0+1.6*uwI;');};
  m.customProgramCacheKey=()=>'fjordIce';return m;}
function snowMat(){return S_({map:atex('snow_color.jpg'),normalMap:atex('snow_normal.jpg',{srgb:false}),color:0xf2f6ff,roughness:.92});}
// the ground: snow, cliff rock where steep, glacier ice (aIce), dark wet shingle at the water line, blue-dark under water
function groundMat(){const m=S_({map:atex('snow_color.jpg'),normalMap:atex('snow_normal.jpg',{srgb:false}),roughness:.88,color:0xffffff});
  m.onBeforeCompile=sh=>{sh.uniforms.rockMap={value:atex('cliff_color.jpg')};sh.uniforms.iceMap={value:atex('ice_color.jpg')};sh.uniforms.gravMap={value:atex('j_rock_color.jpg')};injectWorldPos(sh);
    sh.vertexShader=sh.vertexShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;\nattribute float aIce;\nvarying float vIce;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n  vWN=normalize(mat3(modelMatrix)*objectNormal);vIce=aIce;');
    sh.fragmentShader=sh.fragmentShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;\nvarying float vIce;\nuniform sampler2D rockMap;\nuniform sampler2D iceMap;\nuniform sampler2D gravMap;')
      .replace('#include <map_fragment>',`vec3 sn=pow(texture2D(map,vWP.xz*.07).rgb,vec3(2.2))*vec3(.96,.98,1.04);
    float pn=sin(vWP.x*.043+1.7)*sin(vWP.z*.051-.3)+.5*sin(vWP.x*.11+vWP.z*.07);sn*=.92+.08*pn;
    vec3 an=abs(normalize(vWN));an=pow(an,vec3(3.0));an/=an.x+an.y+an.z;
    vec3 rk=texture2D(rockMap,vWP.zy*.035).rgb*an.x+texture2D(rockMap,vWP.xz*.035).rgb*an.y+texture2D(rockMap,vWP.xy*.035).rgb*an.z;rk=pow(rk,vec3(2.2))*vec3(.8,.85,.95);
    vec3 ic=texture2D(iceMap,vWP.zy*.03).rgb*an.x+texture2D(iceMap,vWP.xz*.03).rgb*an.y+texture2D(iceMap,vWP.xy*.03).rgb*an.z;ic=pow(ic,vec3(2.2));
    float ny=normalize(vWN).y;float steep=smoothstep(.78,.55,ny+.06*pn);
    vec3 land=mix(sn,rk,steep);
    vec3 gla=mix(mix(sn,ic*vec3(.8,.92,1.0),.45),ic*vec3(.3,.6,.9),steep);
    diffuseColor.rgb*=mix(land,gla,clamp(vIce,0.0,1.0));
    vec3 gv=pow(texture2D(gravMap,vWP.xz*.12).rgb,vec3(2.2))*.55;float shore=1.0-smoothstep(.6,2.6,vWP.y+.5*pn);diffuseColor.rgb=mix(diffuseColor.rgb,gv,shore*(1.0-clamp(vIce,0.0,1.0)));
    float dep=clamp(-vWP.y/22.0,0.0,1.0);diffuseColor.rgb*=mix(vec3(1.0),vec3(.2,.42,.55),smoothstep(0.0,.7,dep));`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n  roughnessFactor=mix(roughnessFactor,.3,clamp(vIce,0.0,1.0)*.7);');};
  m.customProgramCacheKey=()=>'fjordGround';return m;}

// ---- the ground: a plateau and glacier in the west, the fjord (a U of deep water) carved under the zones, big mountains everywhere else ----
function reshape(){const T0=TERR;if(!T0)return;const n=T0.n,step=T0.step,x0=T0.x0,h=T0.h,iL=ZONES.length?ZONES[0].a:100;
  const rd=[];for(let i=0;i<N;i++)if(ZI[i]<0&&!GAP[i])rd.push(i);
  const R=rd.length,RX=new Float32Array(R),RZ=new Float32Array(R),RY=new Float32Array(R),RG=new Uint8Array(R);
  rd.forEach((i,k)=>{RX[k]=P[i].x;RZ[k]=P[i].z;RY[k]=P[i].y;RG[k]=(i<=iL+2||i>=N-5)?1:0;});
  const cs=[];for(const Z of ZONES)for(let j=0;j<=Z.len;j++){const i=(Z.a+j)%N;cs.push([P[i].x,P[i].z,P[i].y,j/Z.len,Z.dz]);}
  const K=cs.length,CX=new Float32Array(K),CZ=new Float32Array(K),CY=new Float32Array(K),CU=new Float32Array(K),CD=new Uint8Array(K);
  cs.forEach((c,k)=>{CX[k]=c[0];CZ[k]=c[1];CY[k]=c[2];CU[k]=c[3];CD[k]=c[4];});
  const ice=C.iceW=new Float32Array(n*n),cv=C.crev;
  for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){const x=x0+ix*step,z=x0+iz*step,id=iz*n+ix;
    // the nearest road and glacier road (coarse, then exact near the best one)
    let bd=1e18,bk=0,gd=1e18;for(let k=0;k<R;k+=3){const d=(RX[k]-x)**2+(RZ[k]-z)**2;if(d<bd){bd=d;bk=k;}if(RG[k]&&d<gd)gd=d;}
    for(let k=Math.max(0,bk-3);k<=Math.min(R-1,bk+3);k++){const d=(RX[k]-x)**2+(RZ[k]-z)**2;if(d<bd){bd=d;bk=k;}}
    const dR=Math.sqrt(bd),yR=RY[bk],dG=Math.sqrt(gd);
    // the nearest point of the fly/dive path
    let cd=1e18,ck=0;if(K){for(let k=0;k<K;k+=4){const d=(CX[k]-x)**2+(CZ[k]-z)**2;if(d<cd){cd=d;ck=k;}}
      for(let k=Math.max(0,ck-4);k<=Math.min(K-1,ck+4);k++){const d=(CX[k]-x)**2+(CZ[k]-z)**2;if(d<cd){cd=d;ck=k;}}}
    const dC=Math.sqrt(cd),Mv=mount(x,z),G=sstep(180,100,dG);
    // land: a valley along the road (wide and smooth on the glacier), rising into the mountains
    const v=sstep(14+46*G,110+110*G,dR);
    let H=yR-.3+(Mv-yR)*Math.pow(v,1.25)+noise(x*2.1,z*2.1)*2.2*sstep(15,50,dR)*(1-G*.6);
    // the fjord: water as wide as hw, steep walls ww wide up to the mountains (a narrow ice canyon in air 1, a rounded end at the landing)
    if(K){const u=CU[ck],zd=CD[ck];let hw,ww;
      if(zd===0){hw=18+52*sstep(0,.08,u);ww=14+46*sstep(0,.08,u);const cn=sstep(CANYON[0]-.04,CANYON[0]+.02,u)*sstep(CANYON[1]+.04,CANYON[1]-.02,u);hw+=(30-hw)*cn;ww+=(42-ww)*cn;}
      else if(zd===1){hw=62;ww=58;}
      else{hw=30+36*sstep(1,.88,u);ww=40+20*sstep(1,.88,u);}
      const dn=dC+noise(x*3.1,z*3.1)*7;
      if(dn<hw+ww){let fl=Math.min(-14+2.5*noise(x*1.7,z*1.7),CY[ck]-9);if(zd===2)fl+=(4.5-fl)*sstep(.95,1,u);   // a shingle beach up to the landing
        const t1=sstep(hw*.4,hw,dn),hf=fl+(-1.6-fl)*t1,t2=sstep(hw,hw+ww,dn),HF=hf+(Mv-hf)*Math.pow(t2,.8);
        if(HF<H)H=HF;}}
    // flat ground right beside the road (not past the end of the road: the glacier's ice cliff, the crevasse, the shore)
    if(dR<HW+16){const r=nearestRoad(x,z,40);if(r&&!r.q.bridge){const q=r.q;let t=sstep(q.hw+1.5,q.hw+12,r.d);
      if(q.edge){const al=((x-q.x)*T[q.i].x+(z-q.z)*T[q.i].z)*q.edge;if(al>0)t=Math.max(t,sstep(0,2.5,al));}
      H=(q.y-.3)+(H-(q.y-.3))*t;}}
    // the crevasse: a deep crack across the glacier under the jump
    let ci=0;if(cv){const al=(x-cv.x)*cv.tx+(z-cv.z)*cv.tz,ac=(x-cv.x)*cv.nx+(z-cv.z)*cv.nz,w=sstep(6.2,4.2,Math.abs(al)+Math.sin(ac*.3)*1.2)*sstep(48,30,Math.abs(ac));if(w>0){H+=(cv.y-18-H)*w;ci=w;}}
    h[id]=H;ice[id]=Math.max(G,ci);}
  let ter=null;world.traverse(o=>{if(o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.widthSegments===n-1)ter=o;});
  if(ter){const g=ter.geometry,pa=g.attributes.position,ia=new Float32Array(pa.count);
    for(let i=0;i<pa.count;i++){const ix=Math.round((pa.getX(i)-x0)/step),iz=Math.round((pa.getZ(i)-x0)/step),id=iz*n+ix;pa.setY(i,h[id]);ia[i]=ice[id];}
    g.setAttribute('aIce',new THREE.BufferAttribute(ia,1));pa.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();
    ter.material=groundMat();ter.receiveShadow=true;}}
const iceAt=(x,z)=>{const T0=TERR,I=C&&C.iceW;if(!T0||!I)return 0;const ix=Math.round((x-T0.x0)/T0.step),iz=Math.round((z-T0.x0)/T0.step);if(ix<0||iz<0||ix>=T0.n||iz>=T0.n)return 0;return I[iz*T0.n+ix];};

// the water: one dark sheet over the whole fjord, seen from above and from below
function water(){const nm=atex('j_water_normal.jpg',{srgb:false,rep:[50,50]});
  const m=S_({color:0x0c2a3a,roughness:.06,metalness:.15,normalMap:nm,normalScale:new THREE.Vector2(.3,.3),transparent:true,opacity:.9,side:THREE.DoubleSide,envMapIntensity:1.2});
  m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n    if(!gl_FrontFacing){diffuseColor.rgb=vec3(.16,.42,.55);}');};
  m.customProgramCacheKey=()=>'fjordWater';
  const g=new THREE.PlaneGeometry(1060,760,1,1);g.rotateX(-PI_/2);const w=new THREE.Mesh(g,m);w.position.set(85,SEA,-8);w.renderOrder=2;world.add(w);WATER.push(nm);}

// the terrain engine adds jungle things (trees, palms, big-leaf plants, rocks): this map has its own snowy pines instead
function clearJungle(){const kill=[],tc=k=>texCache[k];
  const bad=new Set([tc('leaves.png|1,1'),tc('j_frond.png|1,1'),tc('bark_color.jpg|1,3'),tc('j_rock_color.jpg|1,1')].filter(Boolean));
  world.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(Array.isArray(m)){if(o.geometry.parameters&&o.geometry.parameters.width===4.6)kill.push(o);return;}
    if(o.isInstancedMesh&&(bad.has(m.map)||m.color&&(m.color.getHex()===0xb9a58c||m.color.getHex()===0xb39d82)))kill.push(o);
    else if(o.geometry.type==='TubeGeometry'&&m.color&&m.color.getHex()===0x9b8460)kill.push(o);
    else if(o.geometry.type==='ShapeGeometry'&&o.position.y===29)kill.push(o);});
  for(const o of kill)o.parent.remove(o);
  for(const g of grassList)g.parent&&g.parent.remove(g);grassList.length=0;JPLANT_M=null;}

// the road: frosty, with snow on its edges
function roadLook(){const tex=texCache['asphalt_color.jpg|1,1'];if(!tex)return;
  world.traverse(o=>{const m=o.material;if(!o.isMesh||!m||m.map!==tex||m.userData.fjordSnow)return;m.userData.fjordSnow=1;const f=m.onBeforeCompile;
    m.onBeforeCompile=(sh,r)=>{if(f)f.call(m,sh,r);sh.fragmentShader=sh.fragmentShader.replace('float e=abs(vSide-.5)*2.0;',
      'float e=abs(vSide-.5)*2.0;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.66,.74),.12);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.92),smoothstep(.74,.97,e)*.9);');};
    m.customProgramCacheKey=()=>'fjordRoad';m.needsUpdate=true;});}

// ---- shapes ----
// an ice arch (or a long tunnel) swept along zone k from j0 to j1: an opening wi wide and ti above the path, an outer shell wo wide and to above the path, feet at y=base
function archGeo(k,j0,j1,o){const M=26,ring=2*M+2,st=Math.max(2,Math.ceil((j1-j0)*SPACING/2.5)),pos=[],uv=[],idx=[],pt={};
  for(let s=0;s<=st;s++){const j=j0+(j1-j0)*s/st;zpt(k,j,0,0,pt);const sv=s*(j1-j0)*SPACING/st;
    for(let side=0;side<2;side++){const w=side?o.wo:o.wi,top=pt.y+(side?o.to:o.ti),e=side?o.eo:o.ei;
      for(let m=0;m<=M;m++){const th=side?PI_*(1-m/M):PI_*m/M,c=Math.cos(th),sn=Math.sin(th),L=1+(o.lump||.07)*(side?1.8:1)*(.5+.5*Math.sin(th*7+sv*.37+side*2)*Math.sin(th*3.1-sv*.21));
        const lx=w*Math.sign(c)*Math.pow(Math.abs(c),e)*L,ly=o.base+(top-o.base)*Math.pow(Math.max(0,sn),e)*(side?L:1+(L-1)*.5);
        pos.push(pt.x+pt.nx*lx,ly,pt.z+pt.nz*lx);uv.push((side?2*M-m:m)/5,sv/7);}}}
  for(let s=0;s<st;s++)for(let q=0;q<ring;q++){const a=s*ring+q,b=s*ring+(q+1)%ring,c=a+ring,d=b+ring;idx.push(a,b,c,b,d,c);}
  for(const s of [0,st])for(let m=0;m<M;m++){const i0=s*ring+m,i1=i0+1,o0=s*ring+M+1+(M-m),o1=o0-1;idx.push(i0,i1,o0,i1,o1,o0);}   // the end faces
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
// the roof height of an arch opening at sideways x (no lumps: the real roof is never lower)
const archRoof=(base,top,wi,ei,x)=>{const c=Math.pow(Math.min(1,Math.abs(x)/wi),1/ei);return base+(top-base)*Math.pow(Math.sqrt(Math.max(0,1-c*c)),ei);};
// a wall of ice along one side of zone k (the narrow canyon), leaning in at the top, flaring out at both ends
function wallGeo(k,j0,j1,side,w,top){const rows=12,st=Math.max(2,Math.ceil((j1-j0)*SPACING/2.5)),pos=[],uv=[],idx=[],pt={};
  for(let s=0;s<=st;s++){const f=s/st,j=j0+(j1-j0)*f;zpt(k,j,0,0,pt);const flare=34*(1-sstep(0,.2,f)*sstep(1,.8,f)),sv=f*(j1-j0)*SPACING;
    for(let r=0;r<=rows;r++){const v=r/rows,y=-3+(pt.y+top+3)*v,lat=side*(w+flare+3.5*Math.sin(sv*.13+v*5+side)*Math.sin(sv*.05+v*2.3)-5*v*v+2.5*Math.sin(v*9+sv*.2));
      pos.push(pt.x+pt.nx*lat,y,pt.z+pt.nz*lat);uv.push(sv/7,y/7);}}
  for(let s=0;s<st;s++)for(let r=0;r<rows;r++){const a=s*(rows+1)+r,b=a+1,c=a+rows+1,d=c+1;idx.push(a,c,b,b,c,d);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
// a lumpy iceberg shape: a flat-ish top above the water and a deeper keel below (y from -1.8 to 1)
function bergGeo(det=1){const g=new THREE.DodecahedronGeometry(1,det),pa=g.attributes.position;
  for(let i=0;i<pa.count;i++){const y=pa.getY(i);pa.setY(i,y<0?y*1.8:Math.min(y,.72+.28*y));}lumpy(g,.18,2.3);return g;}
function addMesh(geo,mat,o={}){const m=new THREE.Mesh(geo,mat);m.castShadow=!!o.shadow;m.receiveShadow=true;if(o.cam)m.userData.camBlock=true;world.add(m);return m;}

// ---- air 1: ice arches, the ice canyon, overhanging cornices whose tips break off, a frozen waterfall ----
function flight1(){const k=0,Z=C.zb[0]&&C.zb[0].Z;if(!Z)return;const L=Z.len,ice=iceMat({side:THREE.DoubleSide,emi:0x0c3250}),pt={},ry=Z.ry||Z.r*.72;
  // arches over the flight path (one closes the canyon)
  for(const u of [.27,CANYON[1]+.01,.8]){const j=u*L;zpt(k,j,0,0,pt);addMesh(archGeo(k,j-2,j+2,{wi:Z.r+7,ti:ry+7,ei:.5,wo:Z.r+15,to:ry+17,eo:.7,base:-3,lump:.08}),ice,{cam:true});}
  // the narrow ice canyon: two tall leaning walls of ice
  for(const s of [1,-1])addMesh(wallGeo(k,CANYON[0]*L-6,CANYON[1]*L+6,s,Z.r+12,36),ice,{cam:true});   // (never closer than ~4 m to the flying room)
  // the cornices: a long slab of ice from the mountain out over the fjord; its tip is the falling chunk
  const slab=[],chunkGeo=lumpy(new THREE.DodecahedronGeometry(2.8,1),.16,1.7),chunkM=iceMat({emi:0x14486a});C.chunks=[];C.ch=[];C.chY=[];
  CHUNK_U.forEach(([u,s],q)=>{const j=u*L,b=zpt(k,j,0,0,{}),y0=b.y+36,tip=zpt(k,j,s*22,36,{}),end=zpt(k,j+3,-s*3,0,{});
    let out=40;for(;out<170;out+=4){const p=zpt(k,j,s*out,0,{});if(terrainAt(p.x,p.z)>y0+4)break;}out+=10;   // reach into the mountain
    const mid=(22+out)/2,c=zpt(k,j,s*mid,36,{});slab.push([c.x,y0+2.5,c.z,b.h,out-22+8,4,11,0,s*.05]);
    C.ch.push({x0:tip.x,y0:y0-1,z0:tip.z,x1:end.x,y1:-4,z1:end.z,nx:b.nx,nz:b.nz,ry:rnd()*3,o:{}});
    const m=new THREE.Mesh(chunkGeo,chunkM);m.castShadow=true;m.position.set(tip.x,y0,tip.z);world.add(m);C.chunks.push(m);C.chY.push(99);
    // icicles under the slab
    for(let n=0;n<7;n++){const a=zpt(k,j+r2(4)/SPACING,s*(24+rnd()*(out-28)),0,{});C.icl.push([a.x,y0+.8,a.z,rnd()*3,.6+rnd()*.6,1+rnd()*1.6,.6+rnd()*.6]);}});
  const slabG=lumpy(new THREE.BoxGeometry(1,1,1,6,3,4),.12,2.2);inst(slabG,iceMat({emi:0x0c3250}),slab,{shadow:true});
  frozenFall(k,.25*L,-1);}
// a frozen waterfall hugging the fjord wall: several icy tubes from the cliff top down to the water
function frozenFall(k,j,s){const Z=C.zb[k].Z,mat=iceMat({emi:0x1d6a96,color:0xd8f4ff,rough:.2});
  for(let q=0;q<6;q++){const jj=j+(q-2.5)*4.5/SPACING,pts=[];
    let wet=null;for(let d=Z.r+12;d<=Z.r+170;d+=5){const p=zpt(k,jj,s*d,0,{}),g=terrainAt(p.x,p.z);if(g<-2.5){wet=p;continue;}   // from the water line up the cliff
      if(wet&&!pts.length)pts.push(new THREE.Vector3(wet.x,-2,wet.z));pts.push(new THREE.Vector3(p.x,g+1.5+.8*Math.sin(d*.3+q),p.z));if(g>95)break;}
    if(pts.length<3)continue;const g=lumpy(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),pts.length*3,2.2+rnd()*1.6,8,false),.18,.9);addMesh(g,mat);}}

// ---- the water: icebergs that drift (movers), orcas, a kelp patch, glowing plankton, rocks on the floor ----
function dive(){const B=C.zb[1];if(!B)return;const Z=B.Z,L=Z.len,mat=iceMat({emi:0x0f3c5a});C.bergs=[];
  BERG.forEach(([u],q)=>{const b=zpt(1,u*L,0,0,{}),py=b.y,g=new THREE.Group();   // the group's middle is the keel at the dive depth (what you bump into)
    const top=new THREE.Mesh(bergGeo(1),mat);top.scale.set(10,4.5,9);top.position.y=-py+1;g.add(top);   // stays above the swimming room
    const keel=new THREE.Mesh(lumpy(new THREE.DodecahedronGeometry(1,1),.2,1.9),mat);keel.scale.set(5.2,(-py)/2+5,5.2);keel.position.y=(-py)/2-2;g.add(keel);
    for(const m of [top,keel])m.castShadow=true;g.position.set(b.x,py,b.z);world.add(keep(g));C.bergs.push(g);});
  orcas();
  // kelp ribbons on the floor (the engine slows you inside the patch)
  const tex=atex('reef/kelp.png'),km=S_({map:tex,transparent:true,alphaTest:.35,side:THREE.DoubleSide,roughness:.8,color:0x6f8a52});
  km.onBeforeCompile=sh=>{sh.uniforms.uT=U.t;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float sw=max(0.0,position.y)*.08;transformed.x+=sin(uT*1.3+instanceMatrix[3].x*.3+position.y*.4)*sw;transformed.z+=cos(uT*1.1+instanceMatrix[3].z*.3+position.y*.3)*sw*.6;`);};
  km.customProgramCacheKey=()=>'fjordKelp';
  const g1=new THREE.PlaneGeometry(1.8,1,1,6);g1.translate(0,.5,0);const kg=mergeG([g1,g1.clone().rotateY(PI_/2)]);const spots=[];
  for(const kp of Z.kelp||[])for(let q=0;q<18;q++){const b=zpt(1,kp.j+r2(kp.r*1.3/SPACING),kp.x+r2(kp.r*.9),0,{});spots.push(b);}
  for(let q=0;q<60;q++){const s=rnd()<.5?-1:1,b=zpt(1,L*(.1+rnd()*.8),s*(Z.r+4+rnd()*18),0,{});spots.push(b);}
  const kl=spots.map(b=>{const y=terrainAt(b.x,b.z);return [b.x,y-.2,b.z,rnd()*PI_,1+rnd()*.5,Math.max(1,Math.min(5+rnd()*6,SEA-y-1.5)),1];}).filter(v=>v[1]<-3);inst(kg,km,kl);
  // glowing plankton in the dark water
  const pp=[];for(let q=0;q<1400;q++){const b=zpt(1,L*rnd(),r2(Z.r+18),0,{}),fl=terrainAt(b.x,b.z);pp.push(b.x,fl+1+(SEA-1.5-fl-1)*rnd(),b.z);}
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));
  const pm=new THREE.PointsMaterial({map:dotTex(),color:0x8ff0ff,size:.45,sizeAttenuation:true,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false});
  const pts=new THREE.Points(pg,pm);pts.frustumCulled=false;world.add(pts);
  // rocks on the fjord floor
  const rk=[];for(let q=0;q<90;q++){const b=zpt(1,L*(.06+rnd()*.88),(rnd()<.5?-1:1)*(Z.r+1+rnd()*30),0,{});rk.push([b.x,terrainAt(b.x,b.z)+.2,b.z,rnd()*3,1+rnd()*2.6,.6+rnd(),1+rnd()*2.2,rnd(),rnd()]);}
  inst(lumpy(new THREE.DodecahedronGeometry(1,1),.18,2),S_({map:atex('j_rock_color.jpg'),normalMap:atex('j_rock_normal.jpg',{srgb:false}),color:0x5d6c74,roughness:.9}),rk);}
function orcas(){const black=S_({color:0x101418,roughness:.3,metalness:.05}),white=S_({color:0xe6edf2,roughness:.4});C.orcas=[];
  const body=new THREE.SphereGeometry(1,18,12),fin=new THREE.BufferGeometry();fin.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.9, 0,2.2,-1.1, 0,0,.9],3));fin.computeVertexNormals();
  const fluke=new THREE.BoxGeometry(2.6,.12,.9),flip=new THREE.BoxGeometry(1.4,.1,.6);
  for(let q=0;q<ORCA.length;q++){const g=new THREE.Group(),sc=.85+rnd()*.3;
    const b=new THREE.Mesh(body,black);b.scale.set(.95,1,3.2);g.add(b);
    const belly=new THREE.Mesh(body,white);belly.scale.set(.7,.5,2.4);belly.position.set(0,-.48,.4);g.add(belly);
    for(const s of [-1,1]){const e=new THREE.Mesh(body,white);e.scale.set(.12,.22,.5);e.position.set(s*.78,.25,1.7);g.add(e);
      const f=new THREE.Mesh(flip,black);f.position.set(s*1,-.45,1.2);f.rotation.set(0,s*.4,s*-.5);g.add(f);}
    const d=new THREE.Mesh(fin,black);d.material=black;d.position.set(0,.85,-.2);g.add(d);
    const tail=new THREE.Group();tail.position.set(0,0,-3);const fl=new THREE.Mesh(fluke,black);fl.position.z=-.5;tail.add(fl);g.add(tail);g.userData.tail=tail;g.userData.ph=q*1.3;
    g.scale.setScalar(sc);g.position.set(0,-60,0);world.add(keep(g));C.orcas.push(g);}
  black.side=THREE.DoubleSide;}

// ---- air 2: the glacier ice tunnel with falling icicles, a frozen waterfall ----
function flight2(){const B=C.zb[2];if(!B)return;const Z=B.Z,L=Z.len,ry=Z.ry||Z.r*.72,pt={};
  const j0=TUN[0]*L,j1=TUN[1]*L,wi=Z.r+7,ti=ry+7;
  addMesh(archGeo(2,j0,j1,{wi,ti,ei:.5,wo:58,to:30,eo:.7,base:-3,lump:.09}),iceMat({side:THREE.DoubleSide,emi:0x145a80,color:0xcfeeff}),{cam:true,shadow:false});
  // icicles: hanging ones (just looks) and the ones that drop (movers)
  const icG=new THREE.ConeGeometry(.55,4.2,7);icG.rotateX(-PI_/2);
  const icM=iceMat({emi:0x2a7aa8,color:0xe8f8ff,rough:.15});C.icicles=[];C.ic=[];
  ICIC.forEach(([u,x],q)=>{zpt(2,u*L,x,0,pt);const base=-3,top=pt.y+ti,y0=archRoof(base,top,wi,.5,x)-2.4;
    C.ic.push({x:pt.x,z:pt.z,y0,y1:pt.y-ry-4,ry:pt.h,o:{}});const m=new THREE.Mesh(icG,icM);m.position.set(pt.x,y0,pt.z);m.rotation.x=-PI_/2;world.add(m);C.icicles.push(m);});
  for(let q=0;q<90;q++){const j=j0+(j1-j0)*rnd(),x=r2(wi*.85);zpt(2,j,x,0,pt);const y=archRoof(-3,pt.y+ti,wi,.5,x)-.6;if(Math.abs(x)<Z.r+1&&y-4.4<pt.y+ry+.5)continue;C.icl.push([pt.x,y,pt.z,rnd()*3,.7+rnd()*.7,.8+rnd()*1.4,.7+rnd()*.7]);}
  frozenFall(2,.72*L,1);}

// ---- the fjord's floating ice: icebergs, keels lining the dive, ice floes, seals ----
function floatingIce(){const mat=iceMat({emi:0x0c3250}),list=[],floes=[],seals=[];const pt={};
  const avoid=[];for(const Z of ZONES)if(Z.next){avoid.push(P[Z.b]);}   // keep the plunge and the breach clear
  const clearOf=(x,z,r)=>avoid.every(p=>Math.hypot(p.x-x,p.z-z)>r);
  // keels lining the dive path, like a slalom of ice pillars just outside the swimming room
  const W=C.zb[1];if(W){const Z=W.Z;for(let j=Z.len*.08;j<Z.len*.94;j+=16/SPACING+rnd()*8/SPACING){const s=rnd()<.5?-1:1,w=2.6+rnd()*2.2,b=zpt(1,j,s*(Z.r+3+w*1.1),0,pt),sy=Math.max(4,(7-b.y)/2.8+1);
    if(!clearOf(b.x,b.z,22))continue;list.push([b.x,4-sy,b.z,rnd()*3,w,sy,w*(.8+rnd()*.4)]);}}
  // big icebergs beside every part of the fjord
  for(let q=0;q<46;q++){const k=q%3,B=C.zb[k];if(!B)continue;const Z=B.Z,j=Z.len*(.06+rnd()*.88),s=rnd()<.5?-1:1,w=5+rnd()*9,b=zpt(k,j,s*(Z.r+10+w*1.4+rnd()*22),0,pt);
    if(terrainAt(b.x,b.z)>-6||!clearOf(b.x,b.z,30))continue;const sy=4+rnd()*8;list.push([b.x,-sy*.35,b.z,rnd()*3,w,sy,w*(.7+rnd()*.5)]);}   // two thirds of it under water
  inst(bergGeo(1),mat,list,{shadow:true});
  // ice floes and a few seals lying on them
  for(let q=0;q<260;q++){const k=q%3,B=C.zb[k];if(!B)continue;const Z=B.Z,j=Z.len*rnd(),s=rnd()<.5?-1:1,b=zpt(k,j,s*(Z.r+2+rnd()*40),0,pt);
    if(terrainAt(b.x,b.z)>-1.5||!clearOf(b.x,b.z,26))continue;const sc=1.4+rnd()*4.5;floes.push([b.x,.08,b.z,rnd()*3,sc,1,sc*(.6+rnd()*.5)]);
    if(seals.length<9&&sc>3.5&&rnd()<.35)seals.push([b.x+r2(1),.45,b.z+r2(1),rnd()*TAU]);}
  const fg=lumpy(new THREE.CylinderGeometry(1,1,.4,9,1),.14,2.6);inst(fg,snowMat(),floes);
  const sealM=S_({color:0x5a6066,roughness:.45}),sb=new THREE.SphereGeometry(1,12,8);
  inst(sb,sealM,seals.map(v=>[v[0],v[1],v[2],v[3],.55,.42,1.3]));
  inst(sb,sealM,seals.map(v=>[v[0]+Math.sin(v[3])*1.2,v[1]+.35,v[2]+Math.cos(v[3])*1.2,v[3],.36,.36,.42]));}

// ---- the glacier road: ice patches, a big snowball avalanche, snow on the boulders, pines, marker poles, lamps, cabins ----
const dotTex=()=>ctex('dot',64,64,g=>{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);});
function icePatches(def){const ranges=def.iceAt||[],pos=[],uv=[],aa=[],idx=[];let vb=0;
  for(const [fa,fb] of ranges){const i0=Math.round(fa*N),i1=Math.round(fb*N);let first=true,v=0;
    for(let i=i0;i<=i1;i++){const k=(i%N+N)%N;if(GAP[k]||ZI[k]>=0){first=true;continue;}const p=P[k],n=NR[k],w=HW-.5,y=p.y+.06,e=Math.min(1,(i-i0)/5,(i1-i)/5);
      pos.push(p.x+n.x*w,y,p.z+n.z*w,p.x-n.x*w,y,p.z-n.z*w);uv.push(0,v,2,v);aa.push(e*.95,e*.95);v+=SPACING/9;
      if(!first){const a=vb-2;idx.push(a,a+1,vb,a+1,vb+1,vb);}first=false;vb+=2;}}
  if(!pos.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('aA',new THREE.Float32BufferAttribute(aa,1));g.setIndex(idx);g.computeVertexNormals();
  const m=S_({map:atex('ice_color.jpg'),normalMap:atex('ice_normal.jpg',{srgb:false}),color:0xd6efff,roughness:.06,metalness:.1,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,envMapIntensity:2});
  m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('void main() {','attribute float aA;\nvarying float vA;\nvoid main() {\n  vA=aA;');
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','varying float vA;\nvoid main() {').replace('#include <map_fragment>','#include <map_fragment>\n    float ed=abs(vUv.x-1.0);diffuseColor.a*=vA*(1.0-smoothstep(.75,1.0,ed))*(.75+.25*sin(vUv.y*9.0+vUv.x*3.0));');};
  m.customProgramCacheKey=()=>'fjordIcePatch';const me=new THREE.Mesh(g,m);me.renderOrder=1;world.add(me);}
function avalanche(){const i=idxOf(PT.aval),p=P[i],n=NR[i];const up=terrainAt(p.x+n.x*45,p.z+n.z*45),dn=terrainAt(p.x-n.x*45,p.z-n.z*45),sg=up>=dn?1:-1;
  const ys=new Float32Array(33);for(let q=0;q<=32;q++){const lat=sg*(75-97*q/32);ys[q]=Math.abs(lat)<HW+1?p.y:terrainAt(p.x+n.x*lat,p.z+n.z*lat);}
  C.av={x:p.x,z:p.z,nx:n.x,nz:n.z,sg,ys,h:HEAD[i],o:{}};
  const g=new THREE.Group(),ball=new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(3.2,2),.1,1.4),snowMat());ball.castShadow=true;g.add(ball);
  const pm=new THREE.SpriteMaterial({map:dotTex(),color:0xe8f0ff,transparent:true,opacity:.55,depthWrite:false});
  for(let q=0;q<5;q++){const s=new THREE.Sprite(pm);s.position.set(r2(2.5),r2(1.5),r2(2.5));s.scale.setScalar(5+q*1.2);g.add(s);}
  g.position.set(p.x,-80,p.z);world.add(keep(g));C.aval=g;}
function roadside(def){const st=snowMat(),pt={};
  // the rolling boulders become snowballs
  const sbG=lumpy(new THREE.IcosahedronGeometry(2.4,2),.1,1.6);for(const h of HAZ)if(h.type==='boulder'&&h.m){h.m.geometry=sbG;h.m.material=st;}
  const J=(def._jumpIdx||[]).find(q=>q.gap),nearJ=i=>J&&Math.min(Math.abs(i-J.at),N-Math.abs(i-J.at))<8;
  const roadOK=i=>ZI[i]<0&&!GAP[i]&&!GAP[(i+1)%N]&&!GAP[(i-1+N)%N];
  // marker poles both sides (orange and black, like on real snowy mountain roads)
  const poles=[],lamps=[],glow=[];
  for(let i=0;i<N;i+=3){if(!roadOK(i)||nearJ(i))continue;for(const s of [1,-1]){const p=P[i],n=NR[i],x=p.x+n.x*s*(HW+1.3),z=p.z+n.z*s*(HW+1.3);poles.push([x,p.y+.9,z,0,1,1,1]);}}
  const pTex=ctex('pole',16,64,g=>{for(let y=0;y<64;y+=16){g.fillStyle='#ff6a10';g.fillRect(0,y,16,10);g.fillStyle='#16181c';g.fillRect(0,y+10,16,6);}});
  inst(new THREE.CylinderGeometry(.07,.08,1.8,6),S_({map:pTex,roughness:.5,emissive:0x331100}),poles);
  // lamps: the only light on a polar night road
  for(let i=0;i<N;i+=11){if(!roadOK(i)||nearJ(i))continue;const s=((i/11)|0)%2?1:-1,p=P[i],n=NR[i],x=p.x+n.x*s*(HW+2.6),z=p.z+n.z*s*(HW+2.6);lamps.push([x,p.y+2.4,z,0,1,1,1]);glow.push(x-n.x*s*.9,p.y+5,z-n.z*s*.9);}
  inst(new THREE.CylinderGeometry(.1,.14,5,6),S_({color:0x2a2e34,roughness:.5,metalness:.6}),lamps);
  const hg=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.Float32BufferAttribute(glow,3));
  const gp=new THREE.Points(hg,new THREE.PointsMaterial({map:dotTex(),color:0xffd9a0,size:5,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));gp.frustumCulled=false;world.add(gp);
  const hb=[];for(let q=0;q<glow.length;q+=3)hb.push([glow[q],glow[q+1]-.15,glow[q+2],0,1,1,1]);inst(new THREE.BoxGeometry(.5,.25,.5),S_({color:0xfff0d0,emissive:0xffc070,emissiveIntensity:2}),hb);
  // red wooden cabins by the shore where you land
  const iL=idxOf(PT.land);const wall=S_({map:atex('j_planks_color.jpg'),color:0xa83a2c,roughness:.8}),roof=snowMat(),win=S_({color:0x302010,emissive:0xffb050,emissiveIntensity:1.6});
  for(let q=0;q<6;q++){const i=(iL+10+q*6)%N,p=P[i],n=NR[i],a=terrainAt(p.x+n.x*25,p.z+n.z*25),b=terrainAt(p.x-n.x*25,p.z-n.z*25),s=a>=b?1:-1,lat=s*(HW+11+rnd()*9),x=p.x+n.x*lat,z=p.z+n.z*lat,y=terrainAt(x,z);
    if(Math.abs(y-p.y)>4)continue;const g=new THREE.Group(),h=HEAD[i]+(rnd()<.5?0:PI_/2);
    const bx=new THREE.Mesh(new THREE.BoxGeometry(6,3.2,4.4),wall);bx.position.y=1.6;g.add(bx);
    for(const r of [1,-1]){const rf=new THREE.Mesh(new THREE.BoxGeometry(6.6,.3,3),roof);rf.position.set(0,3.95,r*1.15);rf.rotation.x=r*.62;g.add(rf);}
    for(const wx of [-1.6,1.6]){const w=new THREE.Mesh(new THREE.PlaneGeometry(.9,.9),win);w.position.set(wx,1.8,2.21);g.add(w);const w2=w.clone();w2.position.z=-2.21;w2.rotation.y=PI_;g.add(w2);}
    g.position.set(x,y-.2,z);g.rotation.y=h;g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});world.add(g);}
  pines();
  // seracs (blocks of glacier ice) along the glacier and its ice cliff
  const sr=[];for(let q=0;q<70;q++){const i=(N-20+Math.floor(rnd()*(idxOf(PT.launch)+20)))%N,p=P[i],n=NR[i],s=rnd()<.5?-1:1,lat=s*(HW+8+rnd()*70),x=p.x+n.x*lat,z=p.z+n.z*lat,y=terrainAt(x,z);
    if(iceAt(x,z)<.6||Math.abs(y-p.y)>12)continue;{const r=nearestRoad(x,z,30);if(r&&r.d<HW+4)continue;}const sc=1.5+rnd()*4;sr.push([x,y+sc*.3,z,rnd()*3,sc,sc*(.6+rnd()*.8),sc*(.7+rnd()*.6),r2(.2),r2(.2)]);}
  inst(lumpy(new THREE.BoxGeometry(1,1,1,3,3,3),.16,2.4),iceMat({emi:0x0c3250}),sr,{shadow:true});
  // icicles made earlier (under the cornices and in the tunnel roof)
  if(C.icl.length){const g=new THREE.ConeGeometry(.35,3,6);g.rotateX(PI_);g.translate(0,-1.5,0);inst(g,iceMat({emi:0x2a7aa8,color:0xe8f8ff,rough:.15}),C.icl);}}
// snowy pines: dark green with white tops, on gentle slopes off the glacier
function pines(){const tr=[],fo=[];let made=0;
  for(let t=0;t<9000&&made<700;t++){const x=r2(560)+20,z=r2(560),y=terrainAt(x,z);if(y<3||y>115)continue;
    const gx=terrainAt(x+3,z)-terrainAt(x-3,z),gz=terrainAt(x,z+3)-terrainAt(x,z-3);if(Math.hypot(gx,gz)/6>.7||iceAt(x,z)>.3)continue;
    {const r=nearestRoad(x,z,30);if(r&&r.d<HW+6)continue;}if(distToTrack(x,z)>320)continue;const sc=.8+rnd()*.8,ry=rnd()*TAU;tr.push([x,y-.3,z,ry,sc]);fo.push([x,y-.3,z,ry,sc,sc*(.9+rnd()*.3),sc]);made++;
    if(made%6===0&&rnd()<.5){for(let c=0;c<3;c++){const a=x+r2(6),b=z+r2(6),yb=terrainAt(a,b);if(yb>3){const s2=.6+rnd()*.6;tr.push([a,yb-.3,b,rnd()*3,s2]);fo.push([a,yb-.3,b,rnd()*3,s2,s2,s2]);}}}}
  const trunk=new THREE.CylinderGeometry(.22,.32,3,6);trunk.translate(0,1.5,0);
  const cones=[[2.5,3.6,3.2],[2,3.2,5.1],[1.4,2.8,6.9],[.8,2,8.4]].map(([r,h,y])=>{const g=new THREE.ConeGeometry(r,h,8,2);g.translate(0,y,0);
    const pa=g.attributes.position,col=new Float32Array(pa.count*3);for(let i=0;i<pa.count;i++){const f=(pa.getY(i)-(y-h/2))/h,sn=Math.min(1,Math.max(0,(f-.25)*1.6))*.9+(pa.getY(i)<y-h/2+.01?.25:0);
      col[i*3]=.04+(.78-.04)*sn;col[i*3+1]=.1+(.82-.1)*sn;col[i*3+2]=.07+(.88-.07)*sn;}g.setAttribute('color',new THREE.BufferAttribute(col,3));return g;});
  inst(trunk,S_({map:atex('bark_color.jpg'),color:0x6a5a4a,roughness:.9}),tr);
  inst(mergeG(cones),S_({vertexColors:true,roughness:.85}),fo,{shadow:true});}

// ---- the sky: the northern lights, falling snow (a blizzard in air 2), far mountains all round ----
function aurora(){const g=new THREE.Group();
  const mat=new THREE.ShaderMaterial({uniforms:{uT:U.t},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
    vertexShader:`uniform float uT;attribute float aK;varying vec2 vU;varying float vK;
void main(){vU=uv;vK=aK;vec3 p=position;p.z+=sin(p.x*.004+uT*.15+aK*3.0)*60.0+sin(p.x*.011-uT*.27+aK)*22.0;p.y+=sin(p.x*.007+uT*.2+aK)*14.0*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}`,
    fragmentShader:`uniform float uT;varying vec2 vU;varying float vK;
void main(){float x=vU.x;float rays=.55+.45*sin(x*180.0+uT*.9+vK*5.0)*sin(x*67.0-uT*.6);float fall=smoothstep(0.0,.12,vU.y)*pow(1.0-vU.y,1.6);
float ends=smoothstep(0.0,.15,x)*smoothstep(1.0,.85,x);float pulse=.75+.25*sin(uT*.35+vK*2.0+x*9.0);
vec3 c=mix(vec3(.1,1.0,.45),vec3(.65,.25,1.0),smoothstep(.35,1.0,vU.y));c=mix(c,vec3(.2,.9,1.0),.3*(.5+.5*sin(x*13.0+vK)));
gl_FragColor=vec4(c*rays*fall*ends*pulse*.5,1.0);}`});
  for(const [x,y,z,ry,w,hh,k] of [[0,210,-640,0,1100,170,0],[-520,240,180,1.3,900,150,1],[480,260,320,-1.1,900,190,2],[120,300,620,.25,800,140,3]]){
    const geo=new THREE.PlaneGeometry(w,hh,140,6),n=geo.attributes.position.count;geo.setAttribute('aK',new THREE.BufferAttribute(new Float32Array(n).fill(k),1));
    const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;m.frustumCulled=false;m.renderOrder=-50;g.add(m);}
  world.add(g);C.aur=g;}
function snowfall(){const n=gfxLevel&&gfxLevel()==='vlow'?1500:4000,pos=new Float32Array(n*3),as=new Float32Array(n);
  for(let i=0;i<n;i++){pos[i*3]=r2(60);pos[i*3+1]=r2(30);pos[i*3+2]=r2(60);as[i]=rnd();}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aS',new THREE.BufferAttribute(as,1));
  const u={uOff:{value:new THREE.Vector3()},uCam:{value:new THREE.Vector3()},uAmt:{value:.35},uTex:{value:dotTex()}};
  const m=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,fog:false,
    vertexShader:`uniform vec3 uOff;uniform vec3 uCam;uniform float uAmt;attribute float aS;varying float vA;
void main(){vec3 B=vec3(120.0,60.0,120.0);vec3 p=position+uOff*(.75+aS*.5);p.x+=sin(uOff.y*.7+aS*40.0)*.8;p=mod(p-uCam+B*.5,B)+uCam-B*.5;
vec4 mv=modelViewMatrix*vec4(p,1.0);float d=max(.5,-mv.z);gl_Position=projectionMatrix*mv;gl_PointSize=min(26.0,(.7+aS)*90.0/d);
vA=uAmt*step(aS,uAmt)*smoothstep(58.0,12.0,d)*smoothstep(.6,2.2,d);}`,
    fragmentShader:`uniform sampler2D uTex;varying float vA;void main(){float a=texture2D(uTex,gl_PointCoord).a*vA;if(a<.01)discard;gl_FragColor=vec4(.9,.94,1.0,a*.85);}`});
  const p=new THREE.Points(g,m);p.frustumCulled=false;p.renderOrder=8;world.add(p);C.snow={p,u,amt:.35,wind:0};}
function farMountains(){const seg=128,rings=10,R0=640,R1=1450,pos=[],idx=[];
  for(let j=0;j<=rings;j++){const t=j/rings,r=R0+(R1-R0)*t;for(let i=0;i<=seg;i++){const a=i/seg*TAU,x=Math.cos(a)*r+40,z=Math.sin(a)*r;
      pos.push(x,(120+170*ridge(x*.45,z*.45)+40*noise(x*.25,z*.25))*(1-.45*t)*sstep(-.2,.15,t)-10,z);}
    if(j)for(let i=0;i<seg;i++){const p0=(j-1)*(seg+1)+i,p1=j*(seg+1)+i;idx.push(p0,p1,p0+1,p1,p1+1,p0+1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  world.add(new THREE.Mesh(g,triMat('cliff',{scale:.02,snow:70,color:0xb8bcc4})));}

// ---- splashes where falling ice hits the water ----
function splashes(){const m=atex('storm/spray.png');C.spl=[];for(let q=0;q<6;q++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:m,color:0xe8f4ff,transparent:true,opacity:0,depthWrite:false}));sp.visible=false;world.add(sp);C.spl.push({sp,life:0});}}
function splashTick(dt){const S=C.spl;if(!S||!C.chunks)return;
  for(let k=0;k<C.chunks.length;k++){const m=C.chunks[k],y=m.visible?m.position.y:99;if(C.chY[k]>1.5&&y<=1.5){const s=S.find(q=>q.life<=0)||S[0];s.life=1.1;s.sp.position.set(m.position.x,2,m.position.z);s.sp.visible=true;}C.chY[k]=y;}
  for(const s of S){if(s.life<=0)continue;s.life-=dt;const f=1-Math.max(0,s.life)/1.1;s.sp.scale.set(5+14*f,4+12*f,1);s.sp.position.y=2+5*f;s.sp.material.opacity=Math.max(0,.9*(1-f));if(s.life<=0)s.sp.visible=false;}}

function build(def){sd=4177;C={t:0,icl:[]};U.t.value=0;_ob.length=0;_oo.length=0;
  clearJungle();zbase();
  // the crevasse under the gap jump (for the ground)
  const J=(def._jumpIdx||[]).find(q=>q.gap);if(J){const g=Math.max(1,Math.round(9/SPACING)),i0=J.at%N,i1=(J.at+g+1)%N;C.crev={x:(P[i0].x+P[i1].x)/2,z:(P[i0].z+P[i1].z)/2,y:P[i1].y,tx:T[i0].x,tz:T[i0].z,nx:NR[i0].x,nz:NR[i0].z};}
  reshape();water();roadLook();
  const safe=(f,name)=>{try{f();}catch(e){console.error('fjord '+name,e);}};
  safe(()=>flight1(),'flight1');safe(()=>dive(),'dive');safe(()=>flight2(),'flight2');safe(()=>floatingIce(),'ice');
  safe(()=>icePatches(def),'icePatches');safe(()=>avalanche(),'avalanche');safe(()=>roadside(def),'roadside');
  safe(()=>aurora(),'aurora');safe(()=>snowfall(),'snow');safe(()=>farMountains(),'mountains');safe(()=>splashes(),'splash');
  ZC=null;}   // the next build makes fresh zone objects

function frame(dt){if(!C||window.paused)return;C.t+=dt;U.t.value+=dt;const cam=camera.position,t=C.t,under=cam.y<SEA-.2;
  if(C.aur){C.aur.position.set(cam.x,0,cam.z);C.aur.visible=!under;}
  const S=C.snow;if(S){const z=player&&player.zone,bl=!!(z&&z.Z&&z.Z.dz===2),want=under?0:bl?1:.35;S.amt+=(want-S.amt)*Math.min(1,dt*(want<S.amt?3:1.2));S.wind+=((bl?24:5)-S.wind)*Math.min(1,dt*.8);
    S.u.uOff.value.x+=.8*S.wind*dt;S.u.uOff.value.z+=.6*S.wind*dt;S.u.uOff.value.y-=(bl?5:2.2)*dt;S.u.uCam.value.copy(cam);S.u.uAmt.value=S.amt;S.p.visible=S.amt>.01;}
  if(C.orcas)for(const g of C.orcas){const tl=g.userData.tail;if(tl&&g.visible)tl.rotation.x=Math.sin(t*5+g.userData.ph)*.35;}
  splashTick(dt);}

KART_MAPS.push({id:ID,name:'Glacier Fjord',tag:'Fly · Dive · Fly',seed:4177,
  desc:'A polar night under the northern lights: launch off a glacier, FLY down a fjord past falling ice, PLUNGE under the icebergs and orcas, BREACH into a blizzard and fly through an ice tunnel.',
  ctrl:CTRL,height:HEIGHTS,jumps:[{at:PT.crev,rise:2.6,ramp:14,len:9}],
  get iceAt(){if(typeof P==='undefined'||!P||P.length!==N)return [];const f=p=>idxOf(p)/N;return [[f(PT.iceA),f(PT.iceB)],[f(PT.iceC),f(PT.iceD)],[f(PT.iceE),f(PT.iceF)]];},
  get zones(){if(!ZC)ZC=zones();return ZC;},
  hazardsAt:{boulders:[[PT.boul1,5.6,0],[PT.boul2,4.8,2.2]]},hazards:[AVAL_HZ],
  terrain:{rivers:[],size:1200,n:301},far:1500,noPosts:true,noStand:true,noFence:true,noKerbs:true,
  sky:0x1a2638,hemi:[0xc8d8ff,0x2a3040],sun:0xc8d8ff,ground:['#e8eef5','#dfe7f0'],asphalt:'#3c4048',roof:0x2a5f8a,
  scenery:{kind:'none'},back:{kind:'none'},song:[126,2,0],
  real:{sky:'storm/sky',sun:[.015,.316,-.949],fog:0x1a2638,fogFar:900,exp:1.55,light:[1.15,1.0],sunC:0xc8d8ff,hemiG:0x2c3644,bloom:.55},
  build,frame});
})();
