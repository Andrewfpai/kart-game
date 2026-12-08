/* Harbour Docks: a working container port. Stacked containers, giant ship-to-shore cranes, a car-carrier ship you drive
   across, a jump over the water between two piers, a container-maze split and a swinging crane load.
   Pictures: Poly Haven (CC0): the shared kloofendal_48d sky, container_side, concrete_floor_02, corrugated_iron_02, rusty_metal_02, rusty_painted_metal. */
(function(){
const ID='docks',A=n=>ID+'/'+n;
const WATER_Y=-1.6;
// the land: one big concrete quay with the sea to the north, west and east, a channel cut in for the pier jump,
// and a basin in the north-east where the car carrier is moored (x, z points, clockwise)
const COAST=[[-188,-1200],[176,-1200],[176,-58],[138,-58],[138,-40],[176,-40],[176,64],[122,64],[122,192],[-188,192]];
const SHEDS=[[-60,-190,0,70,14,26,0],[40,-192,0,60,12,24,1],[-160,-192,0,40,11,20,0],[-80,70,Math.PI/2,46,13,24,1],[105,-196,0,40,10,18,0]];
const SHIP={x:148,z0:64,z1:189,beam:32,deck:5.85};
const HOOK={at:[40,35],period:5.2,amp:.62,len:26.9,top:29};
let hook=null;   // the swinging crane load (set up in build, moved in frame)

KART_MAPS.push({
  id:ID,name:'Harbour Docks',tag:'Port',seed:617,
  desc:'Race through a container port: under giant cranes, over a car carrier, a jump across the water and a swinging crane load.',
  ctrl:[[-120,-150],[-30,-155],[60,-150],[130,-140],[160,-100],[160,-40],[130,-10],[80,-20],[40,10],[40,60],[90,90],[150,110],[140,155],[80,165],[10,150],[-50,165],[-110,155],[-150,120],[-160,60],[-120,20],[-150,-30],[-160,-90],[-150,-135]],
  // up the south pier, jump the water channel, and up the ramp onto the ship's deck and back down
  height:[[[130,-140],0],[[160,-100],0],[[160,-78],3],[[160,-60],3],[{p:[160,-60],d:1},0],[[40,60],0],[[90,90],0,'lin'],[[124,101],6],[[140,155],6],[[126,160],6,'lin'],[[80,165],0]],
  jumps:[{at:[160,-60],rise:2.2,ramp:14,len:20}],
  forks:[{a:[-50,165],b:[-160,60],hw:5.5,split:56,merge:56,routes:[
    {name:'Quayside',off:14,weight:1},
    {name:'Container maze',off:-12,weight:1}]}],
  sky:0x9fc4e0,hemi:[0xffffff,0x6a6a60],sun:0xfff4e0,ground:['#8a8a86','#80807c'],asphalt:'#474a52',roof:0x2f6fb0,
  scenery:{kind:'none'},back:{kind:'none'},noPosts:true,noFence:true,
  song:[126,2,1],
  real:{sky:'sky_sunny',sun:[.551,.749,.368],fog:0xb9c6d1,fogFar:1300,exp:1.35,light:[.6,1.9],sunC:0xfff1de,hemiG:0x6c6a64,bloom:.35,
    ground:'none',road:'asphalt',scenery:'none'},
  build(def){buildDocks();},
  frame(dt){moveHook(dt);},
});

/* ---------------- helpers ---------------- */
const S=o=>new THREE.MeshStandardMaterial(o);
const lin=h=>new THREE.Color(h).convertSRGBToLinear();
const nearIdx=(x,z)=>{let b=0,bd=1e18;for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;};
const AVOID=[];   // round areas kept free of yard clutter (crane bases, sheds)
const clear=(x,z,need)=>distToTrack(x,z)>=need&&!AVOID.some(a=>Math.hypot(x-a[0],z-a[1])<a[2]);
function inWater(x,z){ // the same shape as the land outline: is (x,z) over water?
  let inside=false;for(let i=0,j=COAST.length-1;i<COAST.length;j=i++){const [xi,zi]=COAST[i],[xj,zj]=COAST[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;}return !inside;}
function shipAt(x,z){return Math.abs(x-SHIP.x)<SHIP.beam/2+1&&z>SHIP.z0-1&&z<SHIP.z1+1;}
// many boxes in one draw: list of [x,y,z,rotY,sx,sy,sz,colorHex?]
function boxes(list,mat,geo){if(!list.length)return null;const g=geo||new THREE.BoxGeometry(1,1,1),im=new THREE.InstancedMesh(g,mat,list.length),o=new THREE.Object3D(),c=new THREE.Color();
  list.forEach(([x,y,z,ry,sx,sy,sz,col],k)=>{o.position.set(x,y,z);o.rotation.set(0,ry||0,0);o.scale.set(sx,sy,sz);o.updateMatrix();im.setMatrixAt(k,o.matrix);if(col!=null)im.setColorAt(k,c.setHex(col).convertSRGBToLinear());});
  im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;world.add(im);return im;}
function cylinders(list,mat,rt=1,rb=1,seg=10){if(!list.length)return null;const g=new THREE.CylinderGeometry(rt,rb,1,seg),im=new THREE.InstancedMesh(g,mat,list.length),o=new THREE.Object3D();
  list.forEach(([x,y,z,sx,sy,sz,rx=0,rz=0],k)=>{o.position.set(x,y,z);o.rotation.set(rx,0,rz);o.scale.set(sx,sy,sz);o.updateMatrix();im.setMatrixAt(k,o.matrix);});
  im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;world.add(im);return im;}
// container colours of real shipping lines' boxes (plain colours, no names)
const BOX_COLS=[0x2f6fa8,0x8a2b22,0xc6541b,0x2e6b3f,0x7d8288,0xd8d6cf,0xd6a21c,0x1f3554,0x2a7f86,0x9b3a2f,0x5a6b7a,0xb8b3a6,0x3b5f8a,0xa8471e];
const pickCol=()=>BOX_COLS[Math.floor(rnd()*BOX_COLS.length)];

function buildDocks(){
  // the cartoon "crack" plane and edges the engine puts over a gap jump: this map has real water there instead
  const drop=[];world.children.forEach(o=>{const p=o.geometry&&o.geometry.parameters;if(!p)return;
    if(o.geometry.type==='PlaneGeometry'&&o.material&&o.material.isMeshBasicMaterial&&Math.abs(p.width-2*(HW+6))<.01)drop.push(o);
    if(o.geometry.type==='BoxGeometry'&&Math.abs(p.width-2*(HW+6))<.01&&Math.abs(p.height-.6)<.01&&Math.abs(p.depth-1.2)<.01)drop.push(o);});
  for(const o of drop)world.remove(o);
  AVOID.length=0;hook=null;
  const craneM0=S({color:0x2c63a8,roughness:.45,metalness:.45}),contM=S({map:atex(A('container_color.jpg')),normalMap:atex(A('container_normal.jpg'),{srgb:false}),roughness:.55,metalness:.25});
  makeHook(craneM0,S({color:0xe9ecee,roughness:.5,metalness:.3}),S({color:0x2a2d31,roughness:.6,metalness:.5}),contM);   // the swinging crane load over the middle straight
  for(const [x,z,ry,w,h,d] of SHEDS)AVOID.push([x,z,Math.max(w,d)/2+3]);
  AVOID.push([-140,-188,18]);for(const cz of [-160,-88,22])AVOID.push([150,cz,14]);
  const steel=triMat(A('steel'),{scale:.12,rough:.55,metal:.35});
  const concrete=triMat(A('ground'),{scale:.09,color:0xc9c6bf,rough:.9});

  /* ---- the sea ---- */
  const wn=atex('j_water_normal.jpg',{srgb:false,rep:[160,160]});
  const seaM=S({color:0x243f4b,roughness:.06,metalness:.15,normalMap:wn,normalScale:new THREE.Vector2(.35,.35),envMapIntensity:1.15});
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(2400,2400).rotateX(-PI/2),seaM);sea.position.y=WATER_Y;sea.receiveShadow=true;world.add(sea);
  ANIMS.push(dt=>{wn.offset.x+=dt*.006;wn.offset.y+=dt*.004;});

  /* ---- the quay: concrete land with the channel and the basin cut out ---- */
  const sh=new THREE.Shape(COAST.map(([x,z])=>new THREE.Vector2(x,-z)));
  const gG=new THREE.ShapeGeometry(sh);gG.rotateX(-PI/2);   // shape (x,y) -> world (x,0,-y): y=-z gives back z
  const uv=gG.attributes.uv,pa=gG.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,pa.getX(i)/7,pa.getZ(i)/7);
  const gM=S({map:atex(A('ground_color.jpg')),normalMap:atex(A('ground_normal.jpg'),{srgb:false}),roughness:.96,envMapIntensity:.6,color:0xb0aea9});
  gM.onBeforeCompile=sh2=>{injectWorldPos(sh2);sh2.fragmentShader=sh2.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 big=texture2D(map,vUv*0.083+.31).rgb;diffuseColor.rgb*=mix(vec3(1.0),big*2.0,0.35);
    float n=sin(vWP.x*.023)*sin(vWP.z*.019)+.5*sin(vWP.x*.051+1.3)*sin(vWP.z*.043+.7);diffuseColor.rgb*=1.0+.07*n;   // patches of older and newer concrete
    vec2 slab=abs(fract(vWP.xz/9.0)-.5);diffuseColor.rgb*=1.0-.22*smoothstep(.485,.5,max(slab.x,slab.y));   // joints between the big concrete slabs`);};
  gM.customProgramCacheKey=()=>'docksGround';
  const ground=new THREE.Mesh(gG,gM);ground.receiveShadow=true;world.add(ground);
  // quay walls down to the water, a light coping on top, black rubber fenders and bollards
  const wallPos=[],copes=[],fenders=[],bolls=[];
  for(let i=0;i<COAST.length;i++){const [ax,az]=COAST[i],[bx,bz]=COAST[(i+1)%COAST.length];if(Math.abs(ax)>=1200||Math.abs(az)>=1200)if(Math.abs(bx)>=1200||Math.abs(bz)>=1200)continue;
    const L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,nx=uz,nz=-ux;   // n: out to the water (shape is clockwise in x,z)
    const cl=(x,z)=>Math.max(-260,Math.min(260,x));const x0=cl(ax),z0=cl(az),x1=cl(bx),z1=cl(bz),L2=Math.hypot(x1-x0,z1-z0);if(L2<1)continue;
    wallPos.push(x0,0,z0,x1,0,z1,x1,-5,z1, x0,0,z0,x1,-5,z1,x0,-5,z0);
    copes.push([(x0+x1)/2-nx*.4,.08,(z0+z1)/2-nz*.4,Math.atan2(-(z1-z0),x1-x0),L2,.16,.9]);
    for(let d=4;d<L2-3;d+=9){const x=x0+ux*d,z=z0+uz*d;fenders.push([x+nx*.25,-.7,z+nz*.25,Math.atan2(-uz,ux),1.4,1.6,.5]);
      if(d%18<9){const bx2=x-nx*1.4,bz2=z-nz*1.4;if(clear(bx2,bz2,HW+2.5))bolls.push([bx2,.35,bz2,.32,.7,.32]);}}}
  const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(wallPos,3));wg.computeVertexNormals();
  const qw=triMat(A('ground'),{scale:.12,color:0x9a968e,side:THREE.DoubleSide});world.add(new THREE.Mesh(wg,qw));
  boxes(copes,S({color:0xd9d6ce,roughness:.8}));
  boxes(fenders,S({color:0x141414,roughness:.85}));
  cylinders(bolls,S({color:0x2b2f33,roughness:.45,metalness:.6}),1,1.15,12);
  for(const [x,,z] of bolls)colliders.push({x,z,r:.5});

  /* ---- yard paint: yellow lane lines and bay markings on the concrete ---- */
  const lines=[];
  for(let k=0;k<1400&&lines.length<260;k++){const x=r2(185),z=-200+rnd()*390;if(inWater(x,z)||!clear(x,z,HW+3))continue;lines.push([x,.025,z,rnd()<.5?0:PI/2,6,.02,.25]);}
  boxes(lines,S({color:0xd8b22a,roughness:.7}));

  /* ---- ship-to-shore cranes on the east quay (one stands right over the road) ---- */
  const craneM=S({color:0x2c63a8,roughness:.45,metalness:.45}),white=S({color:0xe9ecee,roughness:.5,metalness:.3}),dark=S({color:0x2a2d31,roughness:.6,metalness:.5});
  const legs=[],beams=[],booms=[],cabs=[],ropes=[];
  for(const cz of [-160,-88,22]){const xl=148,xs=173,H=24;
    for(const x of [xl,xs])for(const z of [cz-7,cz+7])legs.push([x,H/2,z,0,1.3,H,1.3]);
    for(const z of [cz-7,cz+7])beams.push([(xl+xs)/2,H,z,0,xs-xl+1.3,1.4,1.4]);
    for(const x of [xl,xs])beams.push([x,H,cz,PI/2,15.3,1.4,1.4],[x,H*.45,cz,PI/2,15.3,.9,.9]);
    booms.push([(xl+xs)/2+18,H+12,cz,0,92,2.2,3.2]);                         // the long boom out over the water
    booms.push([xl-8,H+15,cz,0,18,1.6,2.6]);                                  // back reach with the counterweight
    for(const z of [cz-6,cz+6])beams.push([(xl+xs)/2-2,H+8,z,0,4,16,1],[xl-2,H+5.5,z,0,1.2,11,1.2]);
    cabs.push([xl+2,H+3.5,cz,0,12,6,9]);                                     // machinery house
    cabs.push([xs+20,H+9,cz,0,4,3,4]);                                       // the trolley on the boom
    ropes.push([xs+20,H-4,cz,.06,17,.06]);
    colliders.push({x:xl,z:cz-7,r:1.2},{x:xl,z:cz+7,r:1.2});}
  boxes(legs,craneM);boxes(beams,craneM);boxes(booms,white);boxes(cabs,white);
  cylinders(ropes,dark,1,1,6);
  // rails the cranes run on, along the quay
  const rails=[];for(const x of [148,173])rails.push([x,.06,-60,0,.25,.12,280]);boxes(rails,S({color:0x6b6f73,roughness:.35,metalness:.9}));

  /* ---- the car carrier you drive across ---- */
  buildShip(steel);

  /* ---- sheds, offices, light towers, straddle carriers, trucks ---- */
  const shedM=S({map:atex(A('shed_color.jpg'),{rep:[10,2]}),normalMap:atex(A('shed_normal.jpg'),{rep:[10,2],srgb:false}),roughness:.6,metalness:.4,color:0xc8ccd0});
  const redShedM=S({map:atex(A('redshed_color.jpg'),{rep:[10,2]}),roughness:.65,metalness:.3});
  const roofM=S({color:0x8d9399,roughness:.5,metalness:.6}),doorM=S({color:0x3d4248,roughness:.5,metalness:.5});
  const sheds=SHEDS;
  const shedBoxes=[[],[]],roofs=[],doors=[];
  for(const [x,z,ry,w,h,d,red] of sheds){if(distToTrack(x,z)<HW+d/2+4)continue;shedBoxes[red].push([x,h/2,z,ry,w,h,d]);roofs.push([x,h+.4,z,ry,w+1.2,.8,d+1.2]);
    for(let k=-1;k<=1;k++){const c=Math.cos(ry),s=Math.sin(ry);doors.push([x+c*k*w*.3+s*(d/2+.05),3.5,z-s*k*w*.3+c*(d/2+.05),ry,7,7,.2]);}
    colliders.push({x,z,r:Math.min(w,d)/2});}
  boxes(shedBoxes[0],shedM);boxes(shedBoxes[1],redShedM);boxes(roofs,roofM);boxes(doors,doorM);
  // tall floodlight towers
  const poles=[],heads=[];for(let k=0;k<40&&poles.length<9;k++){const x=r2(180),z=r2(180);if(inWater(x,z)||!clear(x,z,HW+5))continue;poles.push([x,15,z,.35,30,.35]);heads.push([x,30.5,z,0,3.4,1,1.6]);AVOID.push([x,z,3]);}
  cylinders(poles,S({color:0x9aa0a6,roughness:.4,metalness:.8}),1,1.4,10);boxes(heads,S({color:0xf2f0e6,emissive:0xfff2cc,emissiveIntensity:.6,roughness:.3}));
  // straddle carriers: tall machines that carry one container between their legs
  const sc=[],scDark=[];for(let k=0;k<60&&sc.length<5*6;k++){const x=r2(175),z=r2(175),ry=rnd()*PI;if(inWater(x,z)||!clear(x,z,HW+9))continue;const c=Math.cos(ry),s=Math.sin(ry);
    for(const a of [-1,1])for(const b of [-1,1])sc.push([x+c*a*5+s*b*1.9,6,z-s*a*5+c*b*1.9,ry,.6,12,.6]);
    sc.push([x+c*0,11.8,z,ry,11,1,4.4]);scDark.push([x,13,z,ry,2.6,2,2.4]);
    AVOID.push([x,z,9]);}
  boxes(sc,S({color:0xe0e2e2,roughness:.5,metalness:.4}));boxes(scDark,S({color:0x2e3d55,roughness:.4,metalness:.3}));
  // trucks with a container on the trailer
  const cabsT=[],chassis=[],tcont=[],wheels=[];
  for(let k=0;k<80&&cabsT.length<8;k++){const x=r2(180),z=r2(180),ry=rnd()<.5?0:PI/2;if(inWater(x,z)||!clear(x,z,HW+8))continue;const c=Math.cos(ry),s=Math.sin(ry);
    const at=d=>[x+c*d,z-s*d];const [cx,cz]=at(8.2);cabsT.push([cx,2.1,cz,ry,3.2,3,2.6,[0xb3261e,0xe9e9e6,0x2a5caa,0xf0b400][k%4]]);
    chassis.push([x,1.2,z,ry,12.6,.35,2.4,0x26282b]);tcont.push([x,2.75,z,ry,12.2,2.6,2.44,pickCol()]);
    for(const d of [-5,-3.8,8.6])for(const b of [-1,1]){const [wx,wz]=at(d);wheels.push([wx-s*b*1.1,.55,wz-c*b*1.1,ry]);}AVOID.push([x,z,9]);}
  boxes(cabsT,S({roughness:.35,metalness:.4}));boxes(chassis,S({roughness:.6,metalness:.5}));boxes(tcont,contM);
  instances(new THREE.CylinderGeometry(.55,.55,.45,14).rotateX(PI/2),S({color:0x161616,roughness:.85}),wheels);
  // concrete road barriers on the outside of some bends (close objects give the sense of speed)
  const jers=[];for(let i=0;i<N;i+=3){if(P[i].y>.3||GAP[i]||FKI[i]>=0)continue;const bend=TURN[i];if(Math.abs(bend)<.06)continue;const s=-Math.sign(bend),o=HW+1.4,p=P[i],n=NR[i],x=p.x+n.x*s*o,z=p.z+n.z*s*o;
    if(inWater(x,z)||!clear(x,z,HW+1))continue;jers.push([x,.45,z,HEAD[i],.6,.9,SPACING*3]);}
  boxes(jers,S({color:0xd7d4cc,roughness:.85}));
  // an office block by the start with a control tower
  const offM=S({map:canvasTex(256,256,c=>{c.fillStyle='#c9cdd1';c.fillRect(0,0,256,256);for(let y=0;y<4;y++)for(let x=0;x<6;x++){c.fillStyle=(x+y)%3?'#2b3a4a':'#45607a';c.fillRect(8+x*41,14+y*62,32,38);}}),roughness:.5,metalness:.2});
  if(clear(-140,-185,HW+10)){const o=new THREE.Mesh(new THREE.BoxGeometry(28,18,14),offM);o.position.set(-140,9,-188);o.castShadow=o.receiveShadow=true;world.add(o);}


  /* ---- container stacks: the yard in the middle, the far yards, and walls along the container maze ---- */
  const cont=[],CL=12.2,CH=2.6,CW=2.44;
  const stack=(x,z,ry,h)=>{for(let k=0;k<h;k++)cont.push([x,CH/2+k*CH+.01,z,ry,CL,CH,CW,pickCol()]);};
  const fits=(x,z,ry,need)=>{const c=Math.cos(ry),s=Math.sin(ry);for(const d of [-6,0,6]){const px=x+c*d,pz=z-s*d;if(inWater(px,pz)||shipAt(px,pz)||!clear(px,pz,need))return false;}return true;};
  // big yard blocks: rows of stacks, 2.8 m apart, with lanes between blocks
  for(let bx=-205;bx<200;bx+=40)for(let bz=-215;bz<200;bz+=21){const ry=0,bh=[2,3,3,4,4,5][Math.floor(rnd()*6)];   // one block: 6 rows x 3 boxes, mostly the same height
    for(let r=0;r<6;r++){const z=bz+r*2.75;
      for(let c=0;c<3;c++){const x=bx+c*(CL+.35);if(!fits(x,z,ry,HW+7))continue;const h=rnd()<.15?Math.max(1,bh-1-Math.floor(rnd()*2)):bh;stack(x,z,ry,h);}}}
  // the maze: tall walls of boxes between the two fork roads and on the inside edge of the maze road
  const F=FORKS[0];if(F){const maze=F.routes.findIndex(r=>r.name==='Container maze');
    for(let j=6;j<F.len-6;j+=5){const i=(F.a+j)%N,p=P[i],n=NR[i],ry=Math.atan2(-T[i].z,T[i].x),gap=Math.abs(OFF[0][i]-OFF[1][i])-2*HWF[i];
      if(gap>6){const c=(OFF[0][i]+OFF[1][i])/2,x=p.x+n.x*c,z=p.z+n.z*c;stack(x,z,ry,2+Math.floor(rnd()*3));}
      const o=OFF[maze][i]-(HWF[i]+2.2)*Math.sign(OFF[1-maze][i]-OFF[maze][i]||1),x=p.x+n.x*o,z=p.z+n.z*o;if(!inWater(x,z))stack(x,z,ry,3+Math.floor(rnd()*2));}}
  boxes(cont,contM);

  /* ---- boats, buoys and gulls ---- */
  boats();skyline();
}

function buildShip(steel){
  const {x:X,z0,z1,beam,deck}=SHIP,L=z1-z0,st=40,pos=[],col=[],uvs=[],idx=[],ring=18;
  const halfB=t=>beam/2*(t<.26?Math.max(.03,Math.pow(t/.26,.7)):t>.95?1-.08*((t-.95)/.05):1);   // long pointed bow (south), square stern (north)
  const c1=lin(0x7a2a22),c2=lin(0x111316),c3=lin(0x1d2f4d),c4=lin(0xe8e8e2);
  for(let s=0;s<=st;s++){const t=s/st,z=z0+L*t,hb=halfB(t),keel=-9+(t<.1?3*(1-t/.1):0);
    const prof=[[-1,deck],[-1,deck-1.1],[-1,deck-1.25],[-1,WATER_Y+1.25],[-1,WATER_Y+1.15],[-1,WATER_Y+.8],[-.98,WATER_Y+.7],[-.9,-5.5],[-.62,-8.2],[0,keel],[.62,-8.2],[.9,-5.5],[.98,WATER_Y+.7],[1,WATER_Y+.8],[1,WATER_Y+1.15],[1,WATER_Y+1.25],[1,deck-1.25],[1,deck-1.1],[1,deck]];
    for(const [sx,y] of prof){const x=X+sx*hb;pos.push(x,y,z);uvs.push(z/9,y/9+(sx>0?.37:0));   // straight steel sides, then the round bottom under the water
      const c=y<WATER_Y+.85?c1:y<WATER_Y+1.2?c2:y>deck-1.2?c4:c3;col.push(c.r,c.g,c.b);}
    if(s)for(let k=0;k<ring;k++){const a=(s-1)*(ring+1)+k,b=s*(ring+1)+k;idx.push(a,b,a+1,b,b+1,a+1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(idx);g.computeVertexNormals();
  const hullM=S({map:atex(A('steel_color.jpg')),vertexColors:true,roughness:.5,metalness:.3,side:THREE.DoubleSide});
  const hull=new THREE.Mesh(g,hullM);hull.castShadow=true;hull.receiveShadow=true;world.add(hull);
  // flat stern plate and the deck
  const deckShape=new THREE.Shape();for(let s=0;s<=st;s++){const t=s/st;deckShape[s?'lineTo':'moveTo'](X-halfB(t),-(z0+L*t));}for(let s=st;s>=0;s--){const t=s/st;deckShape.lineTo(X+halfB(t),-(z0+L*t));}
  const dg=new THREE.ShapeGeometry(deckShape);dg.rotateX(-PI/2);const dpa=dg.attributes.position,duv=dg.attributes.uv;for(let i=0;i<duv.count;i++)duv.setXY(i,dpa.getX(i)/6,dpa.getZ(i)/6);
  const deckM=S({map:atex(A('steel_color.jpg')),color:0x8a918f,roughness:.7,metalness:.3});const dm=new THREE.Mesh(dg,deckM);dm.position.y=deck;dm.receiveShadow=true;world.add(dm);
  const stern=new THREE.Mesh(new THREE.PlaneGeometry(halfB(1)*2,deck+9),S({color:0x1d2f4d,roughness:.5,metalness:.3,side:THREE.DoubleSide}));stern.position.set(X,(deck-9)/2,z1);world.add(stern);
  const rail=[],posts=[];for(let s=0;s<st;s++){const t0=s/st,t1=(s+1)/st;for(const sd of [-1,1]){const xa=X+sd*halfB(t0)*.98,xb=X+sd*halfB(t1)*.98,za=z0+L*t0,zb=z0+L*t1,len=Math.hypot(xb-xa,zb-za);
      rail.push([(xa+xb)/2,deck+1.05,(za+zb)/2,Math.atan2(-(zb-za),xb-xa),len,.07,.07]);posts.push([xa,deck+.55,za,0,.07,1.1,.07]);}}
  boxes(rail,S({color:0xe8e8e2,roughness:.4,metalness:.4}));boxes(posts,S({color:0xe8e8e2,roughness:.4,metalness:.4}));
  const hullName=new THREE.Mesh(new THREE.PlaneGeometry(26,2.4),S({map:canvasTex(512,48,c=>{c.fillStyle='rgba(0,0,0,0)';c.clearRect(0,0,512,48);c.fillStyle='#f2f2ee';c.font='bold 38px Arial,sans-serif';c.textAlign='center';c.fillText('BLUE HERON',256,38);}),transparent:true,roughness:.5}));
  hullName.position.set(X-beam/2-.08,deck-2.6,z0+L*.62);hullName.rotation.y=-PI/2;world.add(hullName);
  // bridge tower at the stern, funnel, mast
  const tw=new THREE.Mesh(new THREE.BoxGeometry(beam-4,13,13),S({map:canvasTex(256,128,c=>{c.fillStyle='#ecebe6';c.fillRect(0,0,256,128);c.fillStyle='#1d2733';for(let y=0;y<4;y++)for(let x=0;x<14;x++)c.fillRect(4+x*18,8+y*30,12,14);c.fillStyle='#2a3d55';c.fillRect(0,0,256,7);}),roughness:.45,metalness:.2}));
  tw.position.set(X,deck+6.5,z1-9);tw.castShadow=tw.receiveShadow=true;world.add(tw);
  const wing=new THREE.Mesh(new THREE.BoxGeometry(beam+2,2.6,5),S({color:0xeeeeea,roughness:.4}));wing.position.set(X,deck+11.7,z1-15);wing.castShadow=true;world.add(wing);
  const fun=new THREE.Mesh(new THREE.BoxGeometry(5,9,7),S({color:0x1d2f4d,roughness:.4,metalness:.3}));fun.position.set(X,deck+17,z1-6);fun.castShadow=true;world.add(fun);
  const band=new THREE.Mesh(new THREE.BoxGeometry(5.1,1.6,7.1),S({color:0xd9a521,roughness:.4}));band.position.set(X,deck+19.5,z1-6);world.add(band);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,10,8),S({color:0xdedfdc,roughness:.4,metalness:.5}));mast.position.set(X,deck+18,z1-14);world.add(mast);
  // cargo on the bow deck (south part, away from the road)
  const cargo=[];for(let r=0;r<4;r++)for(let c=-1;c<=1;c++){const x=X+c*(2.44+.3)*2,z=z0+25+r*3.2;if(!clear(x,z,HW+2))continue;for(let k=0;k<2+((r+c)&1);k++)cargo.push([x,deck+1.3+k*2.6,z,PI/2,12.2,2.6,2.44,pickCol()]);}
  boxes(cargo,S({map:atex(A('container_color.jpg')),normalMap:atex(A('container_normal.jpg'),{srgb:false}),roughness:.55,metalness:.25}));
  // pillars under the ramps that reach the sea, and mooring lines to the quay
  const pil=[];for(let i=0;i<N;i+=10){const p=P[i];if(p.y<2||!inWater(p.x,p.z)||shipAt(p.x,p.z))continue;pil.push([p.x,(p.y-1+WATER_Y-3)/2,p.z,1.1,p.y-1-WATER_Y+3,1.1]);}
  cylinders(pil,concreteM(),1,1.2,12);
  const ropeM=S({color:0xd8cfb2,roughness:.9});
  for(const [sz,qz] of [[z0+20,z0+12],[z0+40,z0+46],[z1-20,z1-26],[z1-8,z1+2]]){const a=V(X-halfB((sz-z0)/L),deck-.3,sz),b=V(121,.4,qz),m=a.clone().lerp(b,.5);m.y-=2.2;
    world.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,m,b),16,.09,6,false),ropeM));}}

function skyline(){
  const win=canvasTex(128,256,c=>{c.fillStyle='#c9cfd4';c.fillRect(0,0,128,256);for(let y=0;y<16;y++)for(let x=0;x<8;x++){const v=95+Math.floor(Math.random()*60);c.fillStyle=`rgb(${v},${v+14},${v+30})`;c.fillRect(3+x*16,4+y*16,10,10);}},1,1);
  const bl=[];for(let k=0;k<70;k++){const side=k%3,t=rnd();let x,z;if(side===0){x=-600+t*1200;z=640+rnd()*200;}else if(side===1){x=-640-rnd()*200;z=-450+t*1050;}else{x=600+rnd()*220;z=-350+t*950;}
    const h=18+Math.pow(rnd(),2)*75,w=18+rnd()*30,d=18+rnd()*30;bl.push([x,h/2+WATER_Y,z,rnd()*PI,w,h,d,[0xd9dcdf,0xb9c0c7,0xa7b1ba,0xe6e2da,0x8f9aa5][k%5]]);}
  boxes(bl,S({map:win,roughness:.4,metalness:.3}));
  const hills=[];for(let k=0;k<12;k++){const a=k/12*TAU+.3,r=900+rnd()*200;if(Math.cos(a)>.6&&Math.abs(Math.sin(a))<.6)continue;hills.push([Math.cos(a)*r,-10,Math.sin(a)*r,0,260+rnd()*200,80+rnd()*60,260+rnd()*200]);}
  const hm=new THREE.InstancedMesh(new THREE.SphereGeometry(.5,24,12),S({color:0x6f7d6a,roughness:1}),hills.length),o=new THREE.Object3D();hills.forEach(([x,y,z,,sx,sy,sz],k)=>{o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.updateMatrix();hm.setMatrixAt(k,o.matrix);});world.add(hm);}
function boats(){
  const hullC=S({color:0xb5261f,roughness:.5,metalness:.2}),cab=S({color:0xf1f1ec,roughness:.4}),blk=S({color:0x1a1b1d,roughness:.5});
  const tug=new THREE.Group();const th=new THREE.Mesh(rbox(7,3,18,.8),hullC);th.position.y=WATER_Y+1;tug.add(th);
  const tc=new THREE.Mesh(rbox(5,4,6,.3),cab);tc.position.set(0,WATER_Y+4.2,1);tug.add(tc);const tf=new THREE.Mesh(new THREE.CylinderGeometry(.6,.7,3,10),blk);tf.position.set(0,WATER_Y+7,-1);tug.add(tf);
  tug.position.set(200,0,40);tug.rotation.y=.3;tug.traverse(o=>{o.castShadow=true;});world.add(tug);
  ANIMS.push(dt=>{tug.position.y=Math.sin(performance.now()*.0011)*.15;tug.rotation.z=Math.sin(performance.now()*.0009)*.02;});
  // buoys
  const bu=[];for(let k=0;k<14;k++){const a=k/14*TAU,r=230+rnd()*60,x=Math.cos(a)*r,z=Math.sin(a)*r;if(!inWater(x,z))continue;bu.push([x,WATER_Y+.6,z,.8,1.8,.8]);}
  cylinders(bu,S({color:0xd8392b,roughness:.4}),.6,1,12);
  // big ships far out at sea
  for(const [x,z,ry,len] of [[520,-260,.2,220],[-620,300,1.4,180],[380,560,-.5,160]]){const g=new THREE.Group();g.position.set(x,WATER_Y,z);g.rotation.y=ry;world.add(g);
    const h=new THREE.Mesh(new THREE.BoxGeometry(len,12,30),S({color:0x26364f,roughness:.6}));h.position.y=4;g.add(h);
    const t=new THREE.Mesh(new THREE.BoxGeometry(18,22,26),cab);t.position.set(len/2-14,20,0);g.add(t);
    const cl=[];for(let k=0;k<40;k++)cl.push([-len/2+12+(k%10)*14,12+Math.floor(k/10)*2.6,(-1.5+(k%4))*6,0,12.2,2.6,2.44,pickCol()]);
    const im=boxes(cl,S({roughness:.6}));if(im){world.remove(im);g.add(im);}}
  // seagulls circling
  const gm=new THREE.SpriteMaterial({map:canvasTex(64,32,c=>{c.strokeStyle='#f4f4f2';c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(4,20);c.quadraticCurveTo(18,6,32,18);c.quadraticCurveTo(46,6,60,20);c.stroke();}),transparent:true,depthWrite:false});
  const gulls=[];for(let k=0;k<14;k++){const s=new THREE.Sprite(gm);s.scale.set(2.2,1.1,1);world.add(s);gulls.push({s,cx:r2(160),cz:r2(160),r:20+rnd()*40,h:18+rnd()*25,w:(.2+rnd()*.25)*(rnd()<.5?1:-1),a:rnd()*TAU});}
  ANIMS.push(dt=>{for(const g of gulls){g.a+=g.w*dt;g.s.position.set(g.cx+Math.cos(g.a)*g.r,g.h+Math.sin(g.a*3)*1.5,g.cz+Math.sin(g.a)*g.r);}});}

/* ---- the swinging crane load: a mobile harbour crane beside the road swings a container across it ---- */
function makeHook(craneM,white,dark,contM){
  const i=nearIdx(...HOOK.at),p=P[i],t=V(T[i].x,0,T[i].z).normalize(),n=NR[i].clone();
  const side=1,base=p.clone().addScaledVector(n,side*26);base.y=0;     // the crane stands on the left of the road
  const pivot=p.clone();pivot.y=p.y+HOOK.top;
  const g=new THREE.Group();world.add(g);
  const tower=new THREE.Mesh(new THREE.CylinderGeometry(1.6,2.2,HOOK.top+4,14),craneM);tower.position.set(base.x,(HOOK.top+4)/2,base.z);tower.castShadow=true;g.add(tower);
  const body=new THREE.Mesh(new THREE.BoxGeometry(9,6,14),white);body.position.set(base.x,6,base.z);body.rotation.y=Math.atan2(n.x,n.z);body.castShadow=true;g.add(body);
  const jibLen=26+6,jib=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.4,jibLen),craneM);const jm=base.clone().lerp(pivot,.5);jm.y=pivot.y+1.6;   // reaches over the road
  jib.position.copy(jm);jib.position.y=pivot.y+1.4;jib.lookAt(pivot.x,pivot.y+1.4,pivot.z);jib.castShadow=true;g.add(jib);
  for(const [dx,dz] of [[-4,-6],[4,-6],[-4,6],[4,6]]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.8,1,6),dark);leg.position.set(base.x+dx,.5,base.z+dz);g.add(leg);}
  colliders.push({x:base.x,z:base.z,r:6});AVOID.push([base.x,base.z,14]);
  // the load: a container under a spreader frame on a steel cable
  const load=new THREE.Group();const c=new THREE.Mesh(new THREE.BoxGeometry(2.44,2.6,6.1),contM);c.castShadow=true;load.add(c);
  const spr=new THREE.Mesh(new THREE.BoxGeometry(2.8,.5,6.6),S({color:0xe8b31c,roughness:.5,metalness:.4}));spr.position.y=1.55;load.add(spr);
  load.rotation.y=Math.atan2(t.x,t.z);world.add(load);
  const cable=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,1,6),dark);world.add(cable);
  // hazard stripes on the road under the swing
  const strip=canvasTex(128,32,cx=>{for(let x=-32;x<160;x+=32){cx.fillStyle='#e8b31c';cx.beginPath();cx.moveTo(x,0);cx.lineTo(x+16,0);cx.lineTo(x+32,32);cx.lineTo(x+16,32);cx.fill();}},4,1);
  for(const d of [-6,6]){const m=new THREE.Mesh(new THREE.PlaneGeometry(2*HW,1.2).rotateX(-PI/2),S({map:strip,transparent:true,roughness:.7}));
    m.position.copy(p).addScaledVector(t,d);m.position.y=p.y+.035;m.rotation.y=Math.atan2(t.x,t.z)+PI/2;world.add(m);}
  hook={i,pivot,t,n,load,cable,qy:load.quaternion.clone(),_v:V(0,0,0),_q:new THREE.Quaternion(),_up:V(0,1,0),_d:V(0,0,0)};}
function moveHook(dt){if(!hook)return;
  const h=hook,now=(state==='race'||state==='done')?raceT:performance.now()/1000,th=HOOK.amp*Math.sin(TAU*now/HOOK.period);
  const L=HOOK.len,lat=Math.sin(th)*L,y=h.pivot.y-Math.cos(th)*L;
  h.load.position.copy(h.pivot).addScaledVector(h.n,lat);h.load.position.y=y;
  h._q.setFromAxisAngle(h.t,th);h.load.quaternion.copy(h._q).multiply(h.qy);
  // cable from the jib tip to the top of the load
  const top=h._v.copy(h.load.position);top.y+=1.8;h._d.copy(h.pivot).sub(top);const len=h._d.length();
  h.cable.position.copy(top).addScaledVector(h._d,.5);h.cable.scale.set(1,len,1);h.cable.quaternion.setFromUnitVectors(h._up,h._d.normalize());
  if(state!=='race')return;
  const bottom=y-1.3-P[h.i].y;if(bottom>1.6)return;
  for(const k of karts){if(!k.mine||k.gone||k.rail||k.done)continue;const dx=k.pos.x-h.load.position.x,dz=k.pos.z-h.load.position.z;
    const along=dx*h.t.x+dz*h.t.z,side=dx*h.n.x+dz*h.n.z;
    if(Math.abs(along)<3.05+1.2&&Math.abs(side)<1.22+1.0&&!(k.hazCool>raceT)&&k.pos.y<y+1.3){k.hazCool=raceT+1.5;hitKart(k);
      const push=(side>=0?1:-1)*(2.4-Math.abs(side));k.pos.x+=h.n.x*push;k.pos.z+=h.n.z*push;if(k===player)flash('Crane load!','');}}}
})();
