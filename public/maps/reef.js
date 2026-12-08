// Coral Reef Tunnel: a race along the sandy sea floor, through glass tunnels, past coral reefs and kelp forests,
// with fish schools, manta rays, a turtle, light shafts from the surface and a jump over a broken sunken ship.
// Pictures: Poly Haven (CC0): aerial_beach_01 (sand), rock_tile_floor (road), coral_stone_wall, coral_fort_wall_01 (reef rock).
// Drawn by a script: underwater sky, caustics, kelp, bubbles, light shafts.
(function(){
const A='reef/';
// The game's main script keeps its variables private (inside a { } block), so this file works out what it needs itself:
// the track points (same maths as the game), the map's 3D group, and its own clock. Only the game's global functions are used directly.
const V=(x,y,z)=>new THREE.Vector3(x,y,z),PI=Math.PI,TAU=PI*2,N=900,HW=8;
let seed=271;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;},r2=n=>(rnd()-.5)*2*n;
const windU={value:0};
const injectWorldPos=sh=>{sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 vWP;\nvoid main() {').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n  vWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('void main() {','varying vec3 vWP;\nvoid main() {');};
let P,T,NR,HEAD,SPACING,GAP,world,scene;
function track(def){const curve=new THREE.CatmullRomCurve3(def.ctrl.map(([x,z])=>V(x,0,z)),true,'centripetal');
  P=curve.getSpacedPoints(N).slice(0,N);SPACING=curve.getLength()/N;GAP=new Array(N).fill(false);
  for(const j of def._jumpIdx||[]){const jd=(def.jumps||[])[(def._jumpIdx||[]).indexOf(j)]||{};for(let q=0;q<=j.n;q++)P[(j.at-j.n+q+N)%N].y+=(jd.rise||0)*q/j.n;
    if(j.gap){const g=Math.round((jd.len||0)/SPACING);for(let q=1;q<=g;q++)GAP[(j.at+q)%N]=true;}}
  T=P.map((p,i)=>P[(i+1)%N].clone().sub(P[(i-1+N)%N]).normalize());NR=T.map(t=>V(t.z,0,-t.x));HEAD=T.map(t=>Math.atan2(t.x,t.z));
  const probe=instances(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial(),[]);world=probe.parent;world.remove(probe);scene=world.parent;}
const distToTrack=(x,z)=>{let b=1e18;for(let i=0;i<N;i+=3){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<b)b=d;}return Math.sqrt(b);};
let U=null;   // shared shader numbers: time and the caustics picture
function uni(){if(!U)U={uT:windU,uCaust:{value:atex(A+'caustics.jpg',{srgb:false})}};return U;}
const CAUSTIC_FN=`uniform sampler2D uCaust;uniform float uT;
float caustAt(vec2 p){float a=texture2D(uCaust,p*.045+vec2(uT*.021,uT*.013)).r;float b=texture2D(uCaust,p*.067+vec2(-uT*.016,uT*.019)).r;return pow(min(a,b)*1.7,1.6);}`;
// the moving net of sunlight on the sea floor (added to a standard material)
function addCaustics(m,key,strength=1.3){m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uni());injectWorldPos(sh);
    sh.fragmentShader=sh.fragmentShader.replace('varying vec3 vWP;\nvoid main() {','varying vec3 vWP;\n'+CAUSTIC_FN+'\nvoid main() {')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.7,.95,1.0)*caustAt(vWP.xz)*${strength.toFixed(2)};`);};
  m.customProgramCacheKey=()=>'reefc|'+key;return m;}
// keep a moving object out of the 'merge everything that stands still' step (a mesh with a child is never merged)
function upNormals(g){const na=g.attributes.normal;for(let i=0;i<na.count;i++)na.setXYZ(i,0,1,0);return g;}
function keep(o){o.traverse(c=>{if(c.isMesh&&!c.isInstancedMesh&&!c.children.length)c.add(new THREE.Object3D());});return o;}
const near=(x,z)=>{let b=0,bd=1e18;for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;};
const offRoad=(x,z,m)=>distToTrack(x,z)>HW+m;

// ---------- sea floor: rippled sand with moving caustics and darker patches ----------
function seaFloor(){const rp=[260,260];
  const m=new THREE.MeshStandardMaterial({map:atex(A+'sand_color.jpg',{rep:rp}),normalMap:atex(A+'sand_normal.jpg',{rep:rp,srgb:false}),roughnessMap:atex(A+'sand_rough.jpg',{rep:rp,srgb:false}),
    roughness:1,color:0xd8d0bc,normalScale:new THREE.Vector2(1.2,1.2)});
  addCaustics(m,'floor',1.5);const ob=m.onBeforeCompile;
  m.onBeforeCompile=sh=>{ob(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 big=texture2D(map,vUv*0.067+.31).rgb;diffuseColor.rgb*=mix(vec3(1.0),big*2.0,0.4);
    float pn=sin(vWP.x*.031+1.7)*sin(vWP.z*.027-.3)+.5*sin(vWP.x*.083+vWP.z*.061);diffuseColor.rgb*=mix(vec3(1.0),vec3(.72,.78,.66),smoothstep(.55,1.2,pn));   // darker weedy patches`);};
  const g=new THREE.Mesh(new THREE.PlaneGeometry(2400,2400).rotateX(-PI/2),m);g.receiveShadow=true;world.add(g);}

// ---------- glass tunnels: clear glass arches on steel ribs, with lights along the floor ----------
function glassTunnel(i0,i1,glassM,steelM,ledM,ribs,leds){const R=HW+2.8,seg=18,pos=[],nor=[],idx=[];let rows=0;
  const len=(i1-i0+N)%N;
  for(let j=0;j<=len;j++){const i=(i0+j)%N,p=P[i],n=NR[i];
    for(let k=0;k<=seg;k++){const t=k/seg*PI,c=Math.cos(t),s=Math.sin(t);pos.push(p.x+n.x*R*c,p.y+R*s*.92,p.z+n.z*R*c);nor.push(n.x*c,s,n.z*c);}
    if(j){const a=(j-1)*(seg+1),b=j*(seg+1);for(let k=0;k<seg;k++)idx.push(a+k,b+k,a+k+1,b+k,b+k+1,a+k+1);}
    if(j%7===0||j===len)ribs.push([i,j===0||j===len]);if(j%2===0)for(const s of [1,-1])leds.push([p.x+n.x*s*(HW+.6),p.y+.12,p.z+n.z*s*(HW+.6),HEAD[i]]);rows++;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setIndex(idx);
  const m=new THREE.Mesh(g,glassM);m.renderOrder=2;world.add(m);
  // the low steel kerb the glass stands on
  const kp=[],ki=[];for(let j=0;j<=len;j++){const i=(i0+j)%N,p=P[i],n=NR[i];for(const s of [1,-1])for(const [o,h] of [[R-.35,0],[R-.35,.9],[R+.35,.9],[R+.35,0]])kp.push(p.x+n.x*s*o,p.y+h,p.z+n.z*s*o);
    if(j){const a=(j-1)*8,b=j*8;for(const q of [0,4])for(let e=0;e<3;e++)ki.push(a+q+e,b+q+e,b+q+e+1,a+q+e,b+q+e+1,a+q+e+1);}}
  const kg=new THREE.BufferGeometry();kg.setAttribute('position',new THREE.Float32BufferAttribute(kp,3));kg.setIndex(ki);kg.computeVertexNormals();
  const km=new THREE.Mesh(kg,steelM);km.material.side=THREE.DoubleSide;km.castShadow=km.receiveShadow=true;world.add(km);}
function glassMat(){const m=new THREE.MeshPhysicalMaterial({color:0xe4fbff,roughness:.03,metalness:0,transparent:true,opacity:.09,side:THREE.DoubleSide,depthWrite:false,envMapIntensity:1.6,clearcoat:1,clearcoatRoughness:.02});
  m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float fr=pow(1.0-abs(dot(normalize(vViewPosition),normal)),4.0);diffuseColor.a=mix(diffuseColor.a,.42,fr);   // glass looks clearer face-on, shinier at a slant`);};
  m.customProgramCacheKey=()=>'reefglass';m.userData.noPipe=false;return m;}

// ---------- coral, sponges and reef rocks ----------
function staghornG(){const parts=[];const grow=(p,dir,len,r,d)=>{const g=new THREE.CylinderGeometry(r*.65,r,len,7,1);g.translate(0,len/2,0);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir)));g.translate(p.x,p.y,p.z);parts.push(g);
    const tip=p.clone().addScaledVector(dir,len);if(d>0)for(let k=0;k<(d>1?3:2);k++){const nd=dir.clone().add(V(r2(.9),.2+rnd()*.5,r2(.9))).normalize();grow(tip,nd,len*(.62+rnd()*.2),r*.68,d-1);}
    else{const s=new THREE.SphereGeometry(r*.75,6,4);s.translate(tip.x,tip.y,tip.z);parts.push(s);}};
  for(let k=0;k<4;k++)grow(V(r2(.3),0,r2(.3)),V(r2(.5),1,r2(.5)).normalize(),.9+rnd()*.4,.16,3);return mergeGeos(parts);}
function tableG(){const top=lumpy(new THREE.CylinderGeometry(2.2,1.7,.32,26,1),.06,1.4);top.translate(0,1.2,0);const st=new THREE.CylinderGeometry(.22,.4,1.2,8);st.translate(0,.6,0);return mergeGeos([top,st]);}
function brainG(){const g=lumpy(new THREE.SphereGeometry(1,30,20),.05,9);const pa=g.attributes.position;for(let i=0;i<pa.count;i++){const y=pa.getY(i);pa.setY(i,Math.max(-.15,y)*.72);}g.computeVertexNormals();return g;}
function spongeG(){const parts=[];for(let k=0;k<5;k++){const h=1.2+rnd()*1.8,g=new THREE.CylinderGeometry(.32,.26,h,12,1,true);g.translate(r2(.6),h/2,r2(.6));parts.push(g);}return mergeGeos(parts);}
function fanG(){const g=new THREE.PlaneGeometry(3.2,2.8);g.translate(0,1.4,0);return g;}
function fanTex(){return canvasTex(256,256,c=>{c.clearRect(0,0,256,256);c.strokeStyle='#fff';c.lineCap='round';
  const br=(x,y,a,l,w,d)=>{const x2=x+Math.cos(a)*l,y2=y-Math.sin(a)*l;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();if(d>0)for(const s of [-1,1])br(x2,y2,a+s*(.25+Math.random()*.3),l*.72,w*.7,d-1);};
  for(let k=0;k<7;k++)br(128,250,PI/2+(k-3)*.22,60,6,5);
  c.globalAlpha=.55;c.lineWidth=1.2;for(let r=40;r<240;r+=9){c.beginPath();c.arc(128,250,r,PI*1.05,PI*1.95);c.stroke();}},1,1);}

// ---------- fish, manta, turtle ----------
function fishG(){const body=new THREE.SphereGeometry(.5,14,10);body.scale(.32,.5,1.1);
  const tri=(pts)=>{const sh=new THREE.Shape(pts.map(([z,y])=>new THREE.Vector2(z,y)));const g=new THREE.ShapeGeometry(sh);g.rotateY(-PI/2);return g;};   // a flat fin in the fish's middle plane
  const tail=tri([[-.45,0],[-.98,.34],[-.9,0],[-.98,-.34]]),fin=tri([[.2,.22],[-.15,.46],[-.3,.2]]);
  const g=mergeGeos([body,tail,fin]);const pa=g.attributes.position,col=[];
  for(let i=0;i<pa.count;i++){const y=pa.getY(i),t=Math.max(0,Math.min(1,(y+.15)/.4));col.push(.95-.7*t,.97-.62*t,1-.5*t);}   // dark back, silver belly
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return g;}
function swayMat(m,key,code,flat){m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uni());sh.vertexShader=sh.vertexShader.replace('void main() {','uniform float uT;\nvoid main() {').replace('#include <begin_vertex>','#include <begin_vertex>\n'+code);
    if(flat)sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n  normal=normalize(vNormal);');};   // flat cards: both sides lit like the top (no dark back side)
  m.customProgramCacheKey=()=>'reefs|'+key;return m;}
function mantaG(){const g=new THREE.PlaneGeometry(8,5,24,8);g.rotateX(-PI/2);const pa=g.attributes.position;
  for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i),w=Math.pow(Math.max(0,1-Math.abs(x)/4),.75)*2.5,zz=Math.max(-w*.8,Math.min(w,z))+Math.abs(x)*.25;pa.setZ(i,zz);pa.setY(i,(1-Math.abs(x)/4)*.35*Math.max(0,1-Math.abs(zz)/2));}
  g.computeVertexNormals();const tail=new THREE.CylinderGeometry(.04,.09,4,5);tail.rotateX(PI/2);tail.translate(0,0,-3.4);return mergeGeos([g,tail]);}
function turtle(){const g=new THREE.Group(),shellT=canvasTex(256,256,c=>{c.fillStyle='#5a4a2c';c.fillRect(0,0,256,256);c.strokeStyle='#2e2616';c.lineWidth=6;
    for(let y=0;y<5;y++)for(let x=0;x<5;x++){const cx=x*56+(y%2)*28,cy=y*52;c.fillStyle=['#6b5733','#7a6238','#5e4b2a'][(x+y)%3];c.beginPath();for(let k=0;k<6;k++){const a=k/6*TAU;c.lineTo(cx+Math.cos(a)*28,cy+Math.sin(a)*28);}c.closePath();c.fill();c.stroke();}});
  const skin=new THREE.MeshStandardMaterial({color:0x7c8a5a,roughness:.8});
  const shell=new THREE.Mesh(lumpy(new THREE.SphereGeometry(1,24,14),.03,3),new THREE.MeshStandardMaterial({map:shellT,roughness:.55}));shell.scale.set(1.3,.45,1.7);g.add(shell);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.42,14,10),skin);head.scale.set(1,.8,1.3);head.position.set(0,.05,1.9);g.add(head);
  const fl=[];for(const [x,z,s] of [[1.2,.9,1],[-1.2,.9,1],[.9,-1.2,.6],[-.9,-1.2,.6]]){const f=new THREE.Mesh(new THREE.BoxGeometry(1.6*s,.1,.7*s),skin);f.geometry.translate(Math.sign(x)*.8*s,0,0);f.position.set(x,0,z);f.rotation.y=Math.sign(x)*(z>0?-.4:.3);g.add(f);fl.push(f);}
  g.userData.fl=fl;return g;}

function build(def){const S=def._s={};seed=271;track(def);
  scene.fog.near=18;
  seaFloor();
  // the road gets the same caustics
  const roadTex=atex(A+'road_color.jpg');world.traverse(o=>{if(o.material&&o.material.map===roadTex&&!o.material.userData.reefC){o.material.userData.reefC=1;addCaustics(o.material,'road',.9);}});
  // the jump ramp and other raised parts: reef stone instead of concrete
  const stone=triMat(A+'coralrock',{scale:.12,color:0xc9c2b4});const conc=atex('wall_color.jpg');world.traverse(o=>{if(o.material&&o.material.map===conc)o.material=stone;});

  // glass tunnels
  const glassM=glassMat(),steelM=new THREE.MeshStandardMaterial({color:0xe3e9ee,roughness:.3,metalness:.45}),ledM=new THREE.MeshStandardMaterial({color:0x9ff3ff,emissive:0x5fe8ff,emissiveIntensity:2.2});
  const ribs=[],leds=[];
  for(const [a,b] of [[[-40,-155],[70,-138]],[[31,82],[-10,160]],[[-161,92],[-160,30]]])glassTunnel(near(...a),near(...b),glassM,steelM,ledM,ribs,leds);
  const ribG=new THREE.TorusGeometry(HW+2.8,.22,8,40,PI),o=new THREE.Object3D(),R=HW+2.8;
  // each rib is a half-ring across the road (local x = across, since rotation.y=HEAD puts local +z along the road): legs stand just outside both edges
  const rim=new THREE.InstancedMesh(ribG,steelM,ribs.length);ribs.forEach(([i,end],k)=>{o.position.copy(P[i]);o.rotation.set(0,HEAD[i],0);o.scale.set(1,.92,end?2.4:1);o.updateMatrix();rim.setMatrixAt(k,o.matrix);});rim.castShadow=true;world.add(rim);
  // portal frames at each tunnel mouth: a thick steel ring so the entrances read as deliberate
  const portG=new THREE.TorusGeometry(R+.15,.5,10,40,PI),port=new THREE.InstancedMesh(portG,steelM,ribs.filter(r=>r[1]).length);let pk=0;ribs.forEach(([i,end])=>{if(!end)return;o.position.copy(P[i]);o.rotation.set(0,HEAD[i],0);o.scale.set(1,.92,1);o.updateMatrix();port.setMatrixAt(pk++,o.matrix);});port.castShadow=true;world.add(port);
  const ledI=new THREE.InstancedMesh(new THREE.BoxGeometry(.25,.08,SPACING*1.8),ledM,leds.length);leds.forEach(([x,y,z,h],k)=>{o.position.set(x,y,z);o.rotation.set(0,h,0);o.scale.set(1,1,1);o.updateMatrix();ledI.setMatrixAt(k,o.matrix);});world.add(ledI);

  // guide lanterns along the road edges (they also make the road easy to read in the blue)
  const posts=[],caps=[];for(let i=0;i<N;i+=12){if(GAP[i]||GAP[(i+6)%N])continue;const p=P[i],n=NR[i];for(const s of [1,-1]){const x=p.x+n.x*s*(HW+1.6),z=p.z+n.z*s*(HW+1.6);posts.push([x,.6,z,0]);caps.push([x,1.3,z,0]);}}
  instances(new THREE.CylinderGeometry(.09,.13,1.2,8),steelM,posts).castShadow=true;
  instances(new THREE.SphereGeometry(.2,12,8),new THREE.MeshStandardMaterial({color:0xfff3c8,emissive:0xffd98a,emissiveIntensity:2.5}),caps);

  // reef clusters: rocks with coral growing on and around them
  const rockM=triMat(A+'coralrock',{scale:.22,color:0xd6cfc2}),rockG=lumpy(new THREE.DodecahedronGeometry(1.6,2),.18,1.2);
  const coralM=()=>new THREE.MeshStandardMaterial({roughness:.82,metalness:0,color:0xffffff});
  const fanM=new THREE.MeshStandardMaterial({map:fanTex(),alphaTest:.4,side:THREE.DoubleSide,roughness:.8});fanM.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:fanM.map,alphaTest:.4});
  const kinds=[{g:staghornG(),m:coralM(),cols:[0xe7a07a,0xd98fa8,0xc9b27c,0x9fb7d8],s:[.8,1.6]},{g:tableG(),m:coralM(),cols:[0x9fa678,0xc8a56b,0x8fb0a6],s:[.7,1.3]},
    {g:brainG(),m:coralM(),cols:[0xc9ad6a,0xb8a08a,0x9aa96a,0xd6b48a],s:[.6,1.4]},{g:spongeG(),m:coralM(),cols:[0xe08a3c,0xa76bc4,0xd9c24a,0xc4524a],s:[.7,1.2]},
    {g:fanG(),m:fanM,cols:[0xb04aa0,0xd65a4a,0xe8a33c,0x7a5ad0],s:[.8,1.5]}];
  const spots=kinds.map(()=>[]),rocks=[];let clusters=0;
  for(let t=0;t<900&&clusters<60;t++){const x=r2(220),z=r2(220);if(!offRoad(x,z,5))continue;clusters++;
    const nr=1+Math.floor(rnd()*3);for(let q=0;q<nr;q++){const rx=x+r2(4),rz=z+r2(4),s=1+rnd()*1.8,ra=rnd()*TAU;if(!offRoad(rx,rz,1.9*s+1))continue;rocks.push([rx,s*.35,rz,ra,s]);if(distToTrack(rx,rz)<HW+10)colliders.push({x:rx,z:rz,r:1.5*s});}
    const nc=8+Math.floor(rnd()*12);for(let q=0;q<nc;q++){const a=rnd()*TAU,d=1+rnd()*7,cx=x+Math.cos(a)*d,cz=z+Math.sin(a)*d;if(!offRoad(cx,cz,2.5))continue;const k=Math.floor(rnd()*5);spots[k].push([cx,cz,rnd()*TAU]);}}
  for(let t=0;t<500;t++){const x=r2(230),z=r2(230);if(!offRoad(x,z,3))continue;const k=Math.floor(rnd()*5);spots[k].push([x,z,rnd()*TAU]);}   // single corals everywhere
  const col=new THREE.Color();
  kinds.forEach((K,k)=>{const L=spots[k];if(!L.length)return;const im=new THREE.InstancedMesh(K.g,K.m,L.length);
    L.forEach(([x,z,a],j)=>{const s=K.s[0]+rnd()*(K.s[1]-K.s[0]);o.position.set(x,k===2?s*.45:0,z);o.rotation.set(0,a,0);o.scale.setScalar(s);o.updateMatrix();im.setMatrixAt(j,o.matrix);im.setColorAt(j,col.setHex(K.cols[j%K.cols.length]).convertSRGBToLinear());});
    im.castShadow=k!==4;im.receiveShadow=true;im.frustumCulled=false;world.add(im);});
  {const im=new THREE.InstancedMesh(rockG,rockM,rocks.length);rocks.forEach(([x,y,z,a,s],j)=>{o.position.set(x,y,z);o.rotation.set(rnd()*.4,a,rnd()*.4);o.scale.set(s*1.2,s*.8,s);o.updateMatrix();im.setMatrixAt(j,o.matrix);});
    im.castShadow=im.receiveShadow=true;im.frustumCulled=false;world.add(im);}

  // kelp forests: tall swaying blades
  const kt=atex(A+'kelp.png'),kelpM=swayMat(new THREE.MeshStandardMaterial({map:kt,alphaTest:.45,side:THREE.DoubleSide,roughness:.75,color:0x8fa66a,emissive:0x0c1a08}),'kelp',
    `vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float h=uv.y;transformed.x+=sin(uT*1.1+ip.x*.2+h*2.4)*.55*h*h;transformed.z+=cos(uT*.8+ip.z*.17+h*1.9)*.45*h*h;`,true);
  kelpM.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:kt,alphaTest:.45});
  const kg=upNormals(mergeGeos([new THREE.PlaneGeometry(2.4,9,1,10).translate(0,4.5,0),new THREE.PlaneGeometry(2.4,9,1,10).translate(0,4.5,0).rotateY(PI/2)])),kelp=[];
  for(let t=0;t<40;t++){const cx=r2(230),cz=r2(230);if(!offRoad(cx,cz,10))continue;for(let q=0;q<30;q++){const x=cx+r2(10),z=cz+r2(10);if(offRoad(x,z,7))kelp.push([x,z,1+rnd()*1.2,rnd()*TAU]);}}
  {const im=new THREE.InstancedMesh(kg,kelpM,kelp.length);kelp.forEach(([x,z,s,a],j)=>{o.position.set(x,0,z);o.rotation.set(0,a,0);o.scale.set(s,s*(.9+rnd()*.7),s);o.updateMatrix();im.setMatrixAt(j,o.matrix);});
    im.castShadow=true;im.frustumCulled=false;world.add(im);}
  // short sea grass near the road
  const sg=[];for(let t=0;t<5000&&sg.length<3200;t++){const i=Math.floor(rnd()*N),s=rnd()<.5?1:-1,d=HW+2.2+Math.min(30,-Math.log(1-rnd())*6),x=P[i].x+NR[i].x*s*d+r2(1.5),z=P[i].z+NR[i].z*s*d+r2(1.5);if(offRoad(x,z,1.8))sg.push([x,z]);}
  {const gm=swayMat(new THREE.MeshStandardMaterial({map:atex('grass_blades.png'),alphaTest:.45,side:THREE.DoubleSide,roughness:.9,color:0x9fb87a}),'grass',
      `vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float h=uv.y*uv.y;transformed.x+=sin(uT*1.5+ip.x*.4+ip.z*.3)*.18*h;`,true);
    const g2=upNormals(mergeGeos([new THREE.PlaneGeometry(1,1).translate(0,.5,0),new THREE.PlaneGeometry(1,1).translate(0,.5,0).rotateY(PI/2)])),im=new THREE.InstancedMesh(g2,gm,sg.length);
    sg.forEach(([x,z],j)=>{const w=.6+rnd()*.6;o.position.set(x,-.02,z);o.rotation.set(0,rnd()*TAU,0);o.scale.set(w,.35+rnd()*.5,w);o.updateMatrix();im.setMatrixAt(j,o.matrix);});im.frustumCulled=false;im.receiveShadow=true;world.add(im);}

  // the sunken ship, broken in two: the jump goes over the gap between the halves
  const J=(def._jumpIdx||[]).find(j=>j.gap);
  if(J){const gi=(J.at+4)%N,p=P[gi],n=NR[gi],t=T[gi];const wood=triMat('j_planks',{scale:.32,color:0xffffff}),dark=triMat('j_planks',{scale:.32,color:0xa89a86});
    const hullG=(bow)=>{const sh=new THREE.Shape();sh.moveTo(-4.5,5);sh.lineTo(-4.3,1.6);sh.quadraticCurveTo(-3.6,-.2,0,-.5);sh.quadraticCurveTo(3.6,-.2,4.3,1.6);sh.lineTo(4.5,5);sh.lineTo(4.1,5);sh.lineTo(3.9,1.8);sh.quadraticCurveTo(3.2,.3,0,0);sh.quadraticCurveTo(-3.2,.3,-3.9,1.8);sh.lineTo(-4.1,5);
      const g=new THREE.ExtrudeGeometry(sh,{depth:18,bevelEnabled:false,steps:12});const pa=g.attributes.position;
      if(bow)for(let i=0;i<pa.count;i++){const z=pa.getZ(i),f=z>11?1-Math.pow((z-11)/7,1.6)*.92:1;pa.setX(i,pa.getX(i)*f);pa.setY(i,pa.getY(i)+(z>11?Math.pow((z-11)/7,2)*1.6:0));}
      g.computeVertexNormals();return g;};
    for(const s of [1,-1]){const g=new THREE.Group(),hull=new THREE.Mesh(hullG(s>0),wood);hull.castShadow=hull.receiveShadow=true;g.add(hull);
      const deck=new THREE.Mesh(new THREE.BoxGeometry(8,.25,14),dark);deck.position.set(0,3.6,9);g.add(deck);
      if(s>0){const mast=new THREE.Mesh(new THREE.CylinderGeometry(.28,.36,14,10),dark);mast.position.set(0,9,8);mast.rotation.x=.5;mast.castShadow=true;g.add(mast);}
      // stand the half on the sea floor beside the road, rising away from it
      const base=V(p.x+n.x*s*(HW+1.5),-3.2,p.z+n.z*s*(HW+1.5));g.position.copy(base);
      const dir=V(n.x*s,0,n.z*s);g.quaternion.setFromUnitVectors(V(0,0,1),dir);g.rotateX(-.42);g.rotateZ(s*.18);world.add(g);colliders.push({x:base.x+dir.x*9,z:base.z+dir.z*9,r:5});}
    const barrel=new THREE.CylinderGeometry(.6,.6,1.4,14),bm=triMat('j_planks',{scale:.5,color:0xd8c8b0});
    for(let q=0;q<6;q++){const s=q%2?1:-1,d=HW+4+rnd()*10,a=r2(8),b=new THREE.Mesh(barrel,bm);b.position.set(p.x+n.x*s*d+t.x*a,.5,p.z+n.z*s*d+t.z*a);b.rotation.set(rnd()<.5?PI/2:0,rnd()*TAU,0);b.castShadow=true;world.add(b);}
    const chest=new THREE.Mesh(rbox(1.6,1,1,.08),triMat('j_planks',{scale:.6,color:0xe0b880}));chest.position.set(p.x+n.x*(HW+6)+t.x*5,.4,p.z+n.z*(HW+6)+t.z*5);chest.rotation.y=.4;world.add(chest);}

  // the water surface far above, seen from below
  const surfT=atex('j_water_normal.jpg',{srgb:false,rep:[30,30]});
  const surf=new THREE.Mesh(new THREE.PlaneGeometry(2400,2400).rotateX(PI/2),new THREE.MeshStandardMaterial({color:0x9fe6f2,emissive:0x3fb7cf,emissiveIntensity:.6,roughness:.1,normalMap:surfT,normalScale:new THREE.Vector2(.8,.8),transparent:true,opacity:.75,side:THREE.DoubleSide,depthWrite:false}));
  surf.position.y=46;world.add(surf);

  // light shafts from the surface
  const shaftM=new THREE.MeshBasicMaterial({map:atex(A+'shaft.png'),color:0x9fe9ff,transparent:true,opacity:.13,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  const sg2=mergeGeos([new THREE.PlaneGeometry(9,60).translate(0,-30,0),new THREE.PlaneGeometry(9,60).translate(0,-30,0).rotateY(PI/2)]);
  const shafts=new THREE.InstancedMesh(sg2,shaftM,40);for(let k=0;k<40;k++){o.position.set(r2(200),46,r2(200));o.rotation.set(r2(.18),rnd()*TAU,r2(.18));o.scale.set(.7+rnd()*1.2,1,1);o.updateMatrix();shafts.setMatrixAt(k,o.matrix);}
  shafts.renderOrder=3;shafts.frustumCulled=false;world.add(shafts);

  // fish schools
  const fishM=swayMat(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.35}),'fish',
    `vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);transformed.x+=sin(uT*11.0+ip.x*1.7+ip.y*2.3)*.16*clamp(-position.z,0.0,1.2);`);
  const schools=[];let nf=0;for(let k=0;k<9;k++){const n=26+Math.floor(rnd()*26);schools.push({ax:r2(150),az:r2(150),ay:3+rnd()*9,R:18+rnd()*40,w:(.12+rnd()*.12)*(rnd()<.5?1:-1),ph:rnd()*TAU,n,first:nf,sz:.6+rnd()*.7,col:[0xd9e4ea,0xf2c94c,0x6fa8dc,0xe8edf0,0xf0a050][k%5],
      offs:Array.from({length:n},()=>[r2(4),r2(1.6),r2(5),rnd()*TAU])});nf+=n;}
  const fish=new THREE.InstancedMesh(fishG(),fishM,nf);fish.frustumCulled=false;for(const sc of schools)for(let q=0;q<sc.n;q++)fish.setColorAt(sc.first+q,col.setHex(sc.col).convertSRGBToLinear());world.add(fish);
  // manta rays and a turtle
  const mantaM=swayMat(new THREE.MeshStandardMaterial({color:0x2f3a40,roughness:.6,side:THREE.DoubleSide}),'manta',`transformed.y+=sin(uT*1.7)*pow(abs(position.x)/4.0,1.6)*1.5;`);
  const mantas=[];for(let k=0;k<3;k++){const m=keep(new THREE.Mesh(mantaG(),mantaM));m.castShadow=true;world.add(m);mantas.push({m,ax:r2(90),az:r2(90),y:12+rnd()*8,R:60+rnd()*50,w:.07+rnd()*.04,ph:rnd()*TAU});}
  const tu=keep(turtle());world.add(tu);
  // plankton specks drifting around the camera, and bubble streams from vents
  const pp=[];for(let k=0;k<2200;k++)pp.push(r2(35),r2(35),r2(35));
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));
  const pm=new THREE.PointsMaterial({map:atex(A+'dot.png'),size:.16,color:0xd8f6ff,transparent:true,opacity:.7,depthWrite:false});const camU={value:V(0,0,0)};
  pm.onBeforeCompile=sh=>{sh.uniforms.uCam=camU;sh.vertexShader=sh.vertexShader.replace('void main() {','uniform vec3 uCam;\nvoid main() {').replace('#include <begin_vertex>','#include <begin_vertex>\n  transformed=mod(transformed-uCam+35.0,70.0)-35.0+uCam;');};
  pm.customProgramCacheKey=()=>'reefdots';const specks=new THREE.Points(pg,pm);specks.frustumCulled=false;specks.onBeforeRender=(r,sc,cam)=>camU.value.copy(cam.position);world.add(specks);
  const bubM=new THREE.PointsMaterial({map:atex(A+'bubble.png'),size:.5,transparent:true,depthWrite:false,color:0xe8fbff});
  bubM.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uni());sh.vertexShader=sh.vertexShader.replace('void main() {','uniform float uT;\nvoid main() {').replace('#include <begin_vertex>',
    '#include <begin_vertex>\n  float ph=fract(position.y*.137);transformed.y=mod(position.y+uT*(2.5+ph*2.0),30.0);transformed.x+=sin(uT*2.0+position.y)*.25;transformed.z+=cos(uT*1.7+position.y*1.3)*.25;');};
  bubM.customProgramCacheKey=()=>'reefbub';
  Object.assign(S,{surfT,schools,fish,mantas,tu,camU,bubM,shaftM,o:new THREE.Object3D(),padsDone:false});}

function addBubbles(S){const pts=[];const col=(x,z,n)=>{for(let k=0;k<n;k++)pts.push(x+r2(.8),rnd()*30,z+r2(.8));};
  const padMeshes=[];world.traverse(o=>{const m=o.material;if(o.isMesh&&m&&m.isMeshBasicMaterial&&m.map&&m.map.image&&m.map.image.width===128&&m.map.image.height===192)padMeshes.push(o);});
  for(const o of padMeshes)col(o.position.x,o.position.z,40);
  for(let k=0;k<30;k++){const x=r2(200),z=r2(200);if(offRoad(x,z,4))col(x,z,18);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));const b=new THREE.Points(g,S.bubM);b.frustumCulled=false;world.add(b);
  // the yellow boost arrows become glowing bubble vents
  const vent=new THREE.MeshStandardMaterial({map:canvasTex(128,192,c=>{c.fillStyle='#0d2b36';c.fillRect(0,0,128,192);c.fillStyle='#7ff0ff';for(let y=12;y<192;y+=22)for(let x=10;x<128;x+=22){c.beginPath();c.arc(x,y,6,0,TAU);c.fill();}
      c.strokeStyle='#bffaff';c.lineWidth=6;for(const y of [40,100,160]){c.beginPath();c.moveTo(20,y+24);c.lineTo(64,y-6);c.lineTo(108,y+24);c.stroke();}}),emissive:0xffffff,emissiveIntensity:.9,roughness:.4});
  vent.emissiveMap=vent.map;for(const o of padMeshes)o.material=vent;}

function frame(dt){const def=this,S=def._s;if(!S)return;
  windU.value+=dt;if(!S.padsDone){S.padsDone=true;addBubbles(S);}
  scene.fog.near=18;
  const t=windU.value,o=S.o;
  for(const sc of S.schools){const a=sc.ph+t*sc.w,cx=sc.ax+Math.cos(a)*sc.R,cz=sc.az+Math.sin(a)*sc.R,cy=sc.ay+Math.sin(t*.4+sc.ph)*1.5,dx=-Math.sin(a)*sc.w,dz=Math.cos(a)*sc.w,yaw=Math.atan2(dx,dz),c=Math.cos(yaw),s=Math.sin(yaw);
    for(let q=0;q<sc.n;q++){const f=sc.offs[q],ox=f[0]+Math.sin(t*.9+f[3])*.4,oz=f[2]+Math.cos(t*.7+f[3])*.4;o.position.set(cx+ox*c+oz*s,Math.max(.8,cy+f[1]+Math.sin(t*1.3+f[3])*.3),cz-ox*s+oz*c);
      o.rotation.set(0,yaw+Math.sin(t*2+f[3])*.08,0);o.scale.setScalar(sc.sz);o.updateMatrix();S.fish.setMatrixAt(sc.first+q,o.matrix);}}
  S.fish.instanceMatrix.needsUpdate=true;
  for(const m of S.mantas){const a=m.ph+t*m.w;m.m.position.set(m.ax+Math.cos(a)*m.R,m.y+Math.sin(t*.5+m.ph)*2,m.az+Math.sin(a)*m.R);const sg=m.w>0?1:-1;m.m.rotation.set(0,Math.atan2(-Math.sin(a)*sg,Math.cos(a)*sg),Math.sin(t*.3)*.08);}
  {const a=t*.05,tu=S.tu;tu.position.set(Math.cos(a)*120,6+Math.sin(t*.4)*1.2,Math.sin(a)*90);tu.rotation.y=Math.atan2(-Math.sin(a)*120,Math.cos(a)*90);
    tu.userData.fl.forEach((f,k)=>{f.rotation.z=Math.sin(t*1.8+(k<2?0:1.2))*(k%2?-.5:.5);});}
  S.shaftM.opacity=.11+.04*Math.sin(t*.7);S.surfT.offset.set(t*.01,t*.006);}

KART_MAPS.push({
  id:'reef',name:'Coral Reef Tunnel',tag:'Underwater',desc:'Race the sea floor through glass tunnels, past coral reefs and kelp forests, and jump the broken sunken ship.',seed:271,
  ctrl:[[-120,-150],[-40,-155],[40,-145],[110,-120],[150,-70],[155,-10],[125,35],[70,45],[30,75],[35,125],[0,160],[-60,165],[-120,150],[-160,105],[-160,40],[-130,-10],[-160,-60],[-150,-120]],
  jumps:[{at:[154,-38],rise:2.6,ramp:20,len:15}],
  sky:0x1d6a82,fog:[20,220],hemi:[0xbfefff,0x1a4a5a],sun:0xcff6ff,ground:['#c9bf9f','#bfb593'],asphalt:'#8a8478',roof:0x2fb7cf,
  scenery:{kind:'none'},back:{kind:'none'},noPosts:true,noStand:true,noKerbs:true,noFence:true,
  song:[104,2,0],
  real:{sky:A+'sky',sun:[.22,.95,.2],fog:0x1b6680,fogFar:210,exp:1.45,light:[1.05,1.55],sunC:0xc8f4ff,hemiG:0x1d4f5e,bloom:.5,
    ground:'none',road:{tex:A+'road',color:0xd9d4c8,roughMap:true},scenery:'none'},
  build,frame,
});
})();
