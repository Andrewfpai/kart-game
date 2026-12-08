/* Autumn Lake: a red and gold forest round a calm lake.
   Fork 1: a short split round an old water mill (through the mill shed, or round the mill).
   Fork 2: a 3-way lake crossing (shore road, stepping stones, covered bridge).
   Falling leaves everywhere, and fast karts kick leaves up behind them.
   Pictures: Poly Haven (CC0) sky autumn_field_puresky, dry_decay_leaves, leaf_scattered_gravel, wood_planks, clay_roof_tiles.
   Leaves, bushes and birch bark are drawn by a small script. */
(function(){
const A='autumn/';
let LEAF=null;   // falling leaves (state lives here, filled in build)
KART_MAPS.push({
  id:'autumn',name:'Autumn Lake',tag:'Lake + splits',seed:417,
  desc:'A red and gold forest round a calm lake. Pick a road round the water mill, then cross the lake: shore, stepping stones or covered bridge.',
  ctrl:[[-120,-150],[-40,-150],[30,-140],[90,-150],[145,-125],[165,-75],[140,-30],[95,-5],[60,30],[80,75],[130,95],[160,135],[120,165],[50,155],[-20,160],[-80,150],[-130,125],[-160,80],[-150,30],[-105,0],[-125,-45],[-165,-80],[-155,-125]],
  height:[[[140,-30],6],[[60,30],0],[[160,135],8],[[-20,160],2],[[-130,125],10],[[-105,0],0]],
  forks:[
    {a:[-20,-150],b:[110,-140],hw:6,split:50,merge:50,routes:[
      {name:'Round the mill',off:13},
      {name:'Mill shed',off:-13}]},
    {a:[140,-30],b:[130,95],hw:5.5,split:75,merge:75,routes:[
      {name:'Shore road',off:20},
      {name:'Stepping stones',off:0,weight:.8,h:[[.43,0],[.445,.55],[.46,0],[.475,.55],[.49,0],[.505,.55],[.52,0],[.535,.55],[.55,0],[.565,.55],[.58,0]]},
      {name:'Covered bridge',off:-16,h:[[.28,0],[.39,2.4,'lin'],[.63,2.4],[.73,0,'lin']],bridge:[.41,.61]}]}],
  terrain:{rivers:[{pts:[[-40,45],[0,40],[30,34],[52,31],[66,31]],level:[-.9,-.9,-.9,-.9,-.9],bed:[-3.8,-3.8,-3.5,-3,-2.2],w:[45,40,32,24,9]}]},
  noPosts:true,noKerbs:true,
  sky:0xb9cbe0,hemi:[0xfff2e0,0x7a5a30],sun:0xffe2b8,ground:['#a8743a','#9c6a34'],asphalt:'#6a6258',roof:0xb0442c,
  scenery:{kind:'none'},back:{kind:'none'},song:[116,5,1],
  real:{sky:A+'sky',sun:[.712,.55,.498],fog:0xcbbfaa,fogFar:820,exp:1.5,light:[.72,2.1],sunC:0xffe6c8,hemiG:0x6a4a28,bloom:.35,
    road:{tex:A+'road',rough:1,roughMap:true,color:0xd8cfc4}},
  build(def){autumnBuild(def);},
  frame(dt){leavesFrame(dt);}
});

// ---------------- helpers ----------------
const S=o=>new THREE.MeshStandardMaterial(o);
const tx=(n,r,o={})=>atex(A+n,Object.assign({rep:r||[1,1]},o));
function mats(){return {
  planks:S({map:tx('planks_color.jpg'),normalMap:tx('planks_normal.jpg',null,{srgb:false}),roughness:.85,color:0xd9c4a8}),
  red:S({map:tx('planks_color.jpg',[1,1.5]),normalMap:tx('planks_normal.jpg',[1,1.5],{srgb:false}),roughness:.75,color:0xd05a4a}),
  roof:S({map:tx('roof_color.jpg',[2,2]),normalMap:tx('roof_normal.jpg',[2,2],{srgb:false}),roughness:.75,color:0xd8c8bc}),
  shingle:S({map:tx('roof_color.jpg',[1,1]),normalMap:tx('roof_normal.jpg',[1,1],{srgb:false}),roughness:.8,color:0xc4b0a4}),
  beam:S({map:tx('planks_color.jpg',[.3,2]),roughness:.85,color:0x8a6a4c}),
  stone:triMat('stone',{scale:.25,color:0xe0d6cc}),
  white:S({color:0xf2efe8,roughness:.5}),
};}
// place many boxes (one draw call); each item = [x,y,z, rotY, sx,sy,sz, tilt]
function boxes(list,mat,shadow=true){if(!list.length)return null;const im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,list.length),o=new THREE.Object3D();
  list.forEach(([x,y,z,ry,sx,sy,sz,tilt=0],k)=>{o.position.set(x,y,z);o.rotation.set(0,ry,0);if(tilt)o.rotateZ(tilt);o.scale.set(sx,sy,sz);o.updateMatrix();im.setMatrixAt(k,o.matrix);});
  im.castShadow=shadow;im.receiveShadow=true;im.frustumCulled=false;world.add(im);return im;}
const routeIdx=(F,name)=>F.routes.findIndex(r=>r.name===name);
const at=(i,lat,y)=>[P[i].x+NR[i].x*lat,y,P[i].z+NR[i].z*lat];

function autumnBuild(def){
  const M=mats();
  // ---- 1. turn the jungle look into autumn: autumn crowns, birches instead of palms, no rope bridge, a real lake ----
  const frond=atex('j_frond.png'),jleaves=atex('leaves.png'),waterN=atex('j_water_normal.jpg',{srgb:false,rep:[1,1]}),grassT=atex('grass_color.jpg');
  const aut=tx('leaves.png'),yel=tx('leaves_yellow.png'),kids=[...world.children];let lakeMat=null,terrainMesh=null;
  const birch=[treeShape(1.35),treeShape(1.25)],birchBark=S({map:tx('birch_color.jpg',[1,3]),roughness:.8,color:0xffffff});
  const birchLeaf=S({map:yel,alphaTest:.5,side:THREE.DoubleSide,roughness:.85,color:0xffffff});birchLeaf.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:yel,alphaTest:.5});
  let nb=0;
  kids.forEach((o,k)=>{const m=o.material;if(!m||Array.isArray(m))return;
    if(o.isInstancedMesh&&m.map===frond){const b=kids[k-1],sh=birch[nb++%2];o.geometry=sh.leaf;o.material=birchLeaf;if(b&&b.isInstancedMesh){b.geometry=sh.bark;b.material=birchBark;}}
    else if(o.isInstancedMesh&&m.map===jleaves){m.map=aut;m.color.setHex(0xf4ece4);if(m.customDepthMaterial)m.customDepthMaterial.map=aut;m.needsUpdate=true;}
    else if(!o.isInstancedMesh&&m.normalMap===waterN&&!m.isMeshBasicMaterial){lakeMat=m;world.remove(o);}
    else if(o.geometry&&o.geometry.type==='TubeGeometry'&&m.color&&m.color.getHex()===0x9b8460)world.remove(o);   // bridge ropes (the covered bridge has walls)
    else if(o.isInstancedMesh&&o.geometry.parameters&&o.geometry.parameters.radiusTop===.09)world.remove(o);   // rope posts
    else if(o.geometry&&o.geometry.parameters&&o.geometry.parameters.width===560&&m.map===grassT)terrainMesh=o;});
  if(terrainMesh){const tm=terrainMesh.material,orig=tm.onBeforeCompile,lit=tx('litter_color.jpg');tm.color.setHex(0xc4b27e);
    tm.onBeforeCompile=sh=>{orig(sh);sh.uniforms.litMap.value=lit;sh.fragmentShader=sh.fragmentShader.replace('smoothstep(.2,.9,pn)*.75','smoothstep(-.3,.7,pn)*.8').replace('vec3(.85,.95,.7)','vec3(1.05,.95,.82)');};
    tm.customProgramCacheKey=()=>'autumnTerrain';tm.needsUpdate=true;}
  // the lake: one calm water surface over the whole hollow (the ground hides it everywhere else)
  const R=def.terrain.rivers[0],lv=R.level[0];
  if(lakeMat){lakeMat.color.setHex(0x284652);lakeMat.opacity=.9;lakeMat.roughness=.06;lakeMat.envMapIntensity=.75;lakeMat.normalScale.set(.25,.25);
    const g=new THREE.PlaneGeometry(260,180,1,1).rotateX(-PI/2),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*260/16,uv.getY(i)*180/16);
    const lake=new THREE.Mesh(g,lakeMat);lake.position.set(-5,lv,40);lake.receiveShadow=true;world.add(lake);}

  // ---- 2. the water mill between the two roads of fork 1 ----
  const F0=FORKS[0],im=(F0.a+Math.round(F0.len*.5))%N,c0=(OFF[0][im]+OFF[1][im])/2,mp=at(im,c0,0);mp[1]=terrainAt(mp[0],mp[2]);
  const mill=new THREE.Group();mill.position.set(mp[0],mp[1],mp[2]);mill.rotation.y=HEAD[im];world.add(mill);
  const add=(geo,mat,x,y,z,ry=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;mill.add(m);return m;};
  add(new THREE.BoxGeometry(7.4,1.6,12.4),M.stone,0,.6,0);                              // stone base
  add(new THREE.BoxGeometry(7,5,12),M.planks,0,3.9,0);                                   // timber walls
  const roofG=new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-4.4,0),new THREE.Vector2(4.4,0),new THREE.Vector2(0,3.4)]),{depth:13.2,bevelEnabled:false});roofG.translate(0,0,-6.6);
  add(roofG,M.roof,0,6.4,0);
  add(new THREE.BoxGeometry(1.2,4,1.2),M.stone,2,8.4,-3.5);                              // chimney
  for(const z of [-3,3])add(new THREE.BoxGeometry(.2,1.6,1.6),M.white,-3.55,4.2,z);         // windows (frames) on the side of road 'Round the mill'
  add(new THREE.BoxGeometry(.25,3,2.4),M.beam,-3.6,2.7,0);                                 // door
  // the water wheel (on the side of the shed road), turning, fed by a wooden flume
  const wheel=new THREE.Group();wheel.position.set(4.4,3.4,0);mill.add(wheel);const WR=3.3;
  for(const x of [-.55,.55]){const rim=new THREE.Mesh(new THREE.TorusGeometry(WR,.16,6,36),M.beam);rim.rotation.y=PI/2;rim.position.x=x;wheel.add(rim);}
  for(let k=0;k<16;k++){const a=k/16*TAU,sp=new THREE.Mesh(new THREE.BoxGeometry(1.3,.12,.9),M.planks);sp.position.set(0,Math.sin(a)*WR,Math.cos(a)*WR);sp.rotation.x=-a;sp.castShadow=true;wheel.add(sp);
    if(k%2===0){const s2=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,WR*2),M.beam);s2.rotation.x=a;wheel.add(s2);}}
  const axle=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,1.8,12).rotateZ(PI/2),M.beam);wheel.add(axle);
  ANIMS.push(dt=>{wheel.rotation.x-=dt*.9;});
  const flume=new THREE.Group();flume.position.set(4.4,7.2,0);mill.add(flume);
  const fb=(w,h,d,x,y,z,m=M.planks)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=true;flume.add(b);};
  fb(1.4,.15,16,0,0,9);fb(.12,.6,16,-.7,.3,9);fb(.12,.6,16,.7,.3,9);
  for(const z of [6,11,16])fb(.25,7.2,.25,0,-3.6,z,M.beam);
  if(lakeMat){const fw=new THREE.Mesh(new THREE.PlaneGeometry(1.2,16).rotateX(-PI/2),lakeMat);fw.position.set(0,.22,9);flume.add(fw);
    const fall=new THREE.Mesh(new THREE.PlaneGeometry(1.1,3),new THREE.MeshBasicMaterial({color:0xd6e6ec,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}));fall.position.set(0,-1.2,.9);flume.add(fall);
    const pool=new THREE.Mesh(new THREE.BoxGeometry(2.4,.4,7),lakeMat);pool.position.set(4.4,.15,0);mill.add(pool);}
  colliders.push({x:mp[0],z:mp[2],r:5});
  // the shed: a timber frame with a roof over the road 'Mill shed'
  const rs=routeIdx(F0,'Mill shed'),posts=[],beams=[],roofs=[];
  const sseg=(i,i2,lat)=>{const a=at(i,OFF[rs][i]+lat,0),b=at(i2,OFF[rs][i2]+lat,0);return [(a[0]+b[0])/2,(a[2]+b[2])/2,Math.atan2(b[0]-a[0],b[2]-a[2]),Math.hypot(b[0]-a[0],b[2]-a[2])+.15];};
  for(let j=Math.round(F0.len*.36);j<=Math.round(F0.len*.64);j+=3){const i=(F0.a+j)%N,i2=(F0.a+j+3)%N,c=OFF[rs][i],hw=HWF[i],y=terrainAt(P[i].x+NR[i].x*c,P[i].z+NR[i].z*c),h=HEAD[i];
    for(const s of [1,-1]){const p=at(i,c+s*(hw+.9),y+2.6);posts.push([p[0],p[1],p[2],h,.35,5.2,.35]);
      if(j+3<=Math.round(F0.len*.64)){const r=sseg(i,i2,s*(hw*.5+.45));roofs.push([r[0],y+6.1,r[1],r[2],hw+1.6,.22,r[3],s*.32]);const b=sseg(i,i2,s*(hw+.9));beams.push([b[0],y+5.25,b[1],b[2],.3,.35,b[3]]);}}}
  boxes(posts,M.beam);boxes(beams,M.beam);boxes(roofs,M.shingle);

  // ---- 3. the covered bridge (barn-red walls with a window strip, shingle roof) over the lake ----
  const F1=FORKS[1],rb=routeIdx(F1,'Covered bridge'),walls=[],roof2=[],ridge=[],ends=[];let first=-1,last=-1;
  for(let j=0;j<=F1.len;j++){const i=(F1.a+j)%N;if(!F1.bridgeAt(i,rb))continue;if(first<0)first=j;last=j;}
  // each piece runs from this road point to the next one (so the walls follow the curve without gaps)
  const seg=(i,i2,r,lat,y)=>{const a=at(i,OFF[r][i]+lat,0),b=at(i2,OFF[r][i2]+lat,0);return [(a[0]+b[0])/2,y,(a[2]+b[2])/2,Math.atan2(b[0]-a[0],b[2]-a[2]),Math.hypot(b[0]-a[0],b[2]-a[2])+.12];};
  for(let j=first;j<last;j+=2){const i=(F1.a+j)%N,i2=(F1.a+Math.min(j+2,last))%N,hw=HWF[i],y=(YR[rb][i]+YR[rb][i2])/2;
    for(const s of [1,-1]){const w=seg(i,i2,rb,s*(hw+.6),0);walls.push([w[0],y+.75,w[2],w[3],.22,1.5,w[4]],[w[0],y+3.1,w[2],w[3],.22,1.3,w[4]]);
      const r=seg(i,i2,rb,s*(hw*.5+.5),0);roof2.push([r[0],y+4.85,r[2],r[3],hw+1.9,.25,r[4],s*.38]);}
    const rg=seg(i,i2,rb,0,0);ridge.push([rg[0],y+5.95,rg[2],rg[3],.35,.35,rg[4]]);
    if(j===first||j+2>=last){const h=HEAD[i];for(const s of [1,-1]){const p=at(i,OFF[rb][i]+s*(hw+.6),YR[rb][i]+2.1);ends.push([p[0],p[1],p[2],h,.5,4.2,.5]);}const hd=at(i,OFF[rb][i],YR[rb][i]+4.0);ends.push([hd[0],hd[1],hd[2],h,2*hw+1.8,.5,.6]);}}
  boxes(walls,M.red);boxes(roof2,M.shingle);boxes(ridge,M.beam);boxes(ends,M.red);

  // ---- 4. stepping stones along the causeway, and in the water beside it ----
  const rcw=routeIdx(F1,'Stepping stones'),stones=[];
  for(let j=Math.round(F1.len*.38);j<=Math.round(F1.len*.64);j+=3){const i=(F1.a+j)%N,c=OFF[rcw][i],hw=HWF[i];
    for(const s of [1,-1])for(let q=0;q<2;q++){const p=at(i,c+s*(hw+.8+q*2.3+rnd()*.8),0);const gy=terrainAt(p[0],p[2]);if(gy>lv+.6)continue;stones.push([p[0],lv+.05,p[2],rnd()*TAU,.8+rnd()*.9]);}}
  if(stones.length){const sg=lumpy(new THREE.CylinderGeometry(1,1.1,.6,10,1),.12,1.4),sm=triMat('stone',{scale:.35,color:0xbdb6ad}),ims=new THREE.InstancedMesh(sg,sm,stones.length),o=new THREE.Object3D();
    stones.forEach(([x,y,z,r,s],k)=>{o.position.set(x,y,z);o.rotation.set(0,r,0);o.scale.set(s*1.2,1,s);o.updateMatrix();ims.setMatrixAt(k,o.matrix);});ims.castShadow=ims.receiveShadow=true;ims.frustumCulled=false;world.add(ims);}

  // ---- 5. a jetty and a rowing boat on the lake, misty patches over the water ----
  const jx=-30,jz=86,jy=terrainAt(jx,jz+8);
  boxes([[jx,lv+.75,jz-6,0,3,.2,16]],M.planks);boxes([-1.3,1.3].flatMap(s=>[0,5,10,15].map(d=>[jx+s,lv-.4,jz-13+d,0,.25,2.6,.25])),M.beam);
  const hull=new THREE.Mesh(new THREE.SphereGeometry(1,20,10,0,TAU,PI/2,PI/2),S({map:tx('planks_color.jpg',[2,1]),color:0x8b4a32,roughness:.7,side:THREE.DoubleSide}));
  hull.scale.set(1.2,.7,3.2);const boat=new THREE.Group();boat.add(hull);boat.position.set(jx+4,lv+.35,jz-10);boat.rotation.y=.3;world.add(boat);
  for(const z of [-.9,.9]){const seat=new THREE.Mesh(new THREE.BoxGeometry(2.1,.1,.4),M.planks);seat.position.set(0,-.1,z);boat.add(seat);}
  let bt=0;ANIMS.push(dt=>{bt+=dt;boat.position.y=lv+.35+Math.sin(bt*1.3)*.05;boat.rotation.z=Math.sin(bt*1.1)*.03;});
  const mist=new THREE.SpriteMaterial({map:atex('cloud.png'),color:0xf2ede4,transparent:true,opacity:.2,depthWrite:false}),mists=[];
  for(let k=0;k<12;k++){const sp=new THREE.Sprite(mist),a=rnd()*TAU,r=rnd()*35;sp.position.set(-30+Math.cos(a)*r*1.2,lv+1.4+rnd()*1.2,42+Math.sin(a)*r);sp.scale.set(26+rnd()*14,6,1);world.add(sp);mists.push([sp,rnd()*TAU]);}
  ANIMS.push(dt=>{for(const m of mists){m[1]+=dt*.05;m[0].position.x+=Math.cos(m[1])*dt*.4;}});

  // ---- 6. pumpkins and hay bales round the start, a wooden fence along the start straight ----
  const pk=[],hay=[],fence=[];
  for(let n=0,t=0;n<26&&t<400;t++){const i=(N-60+Math.floor(rnd()*110))%N,s=rnd()<.5?1:-1,d=HW+4+rnd()*9,p=at(i,s*d,0);if(distToTrack(p[0],p[2])<HW+3)continue;p[1]=terrainAt(p[0],p[2]);
    if(n%3===0)hay.push([p[0],p[1]+.85,p[2],rnd()*TAU]);else pk.push([p[0],p[1],p[2],rnd()*TAU,.5+rnd()*.5]);n++;}
  const pg=new THREE.SphereGeometry(1,24,14),pa=pg.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),a=Math.atan2(z,x),f=1-.08*Math.abs(Math.cos(a*5));pa.setXYZ(i,x*f*1.15,y*.8,z*f*1.15);}pg.computeVertexNormals();
  const pim=new THREE.InstancedMesh(pg,S({color:0xe0701c,roughness:.45}),pk.length),o=new THREE.Object3D();
  pk.forEach(([x,y,z,r,s],k)=>{o.position.set(x,y+s*.75,z);o.rotation.set(0,r,0);o.scale.setScalar(s);o.updateMatrix();pim.setMatrixAt(k,o.matrix);});pim.castShadow=true;pim.frustumCulled=false;world.add(pim);
  for(const [x,y,z,r] of hay){const b=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,1.3,20).rotateZ(PI/2),S({map:tx('litter_color.jpg',[1,1]),color:0xe8c97a,roughness:.95}));b.position.set(x,y,z);b.rotation.y=r;b.castShadow=true;world.add(b);colliders.push({x,z,r:1});}
  for(let i=N-110;i<N+60;i+=4){const k=(i+N)%N;for(const s of [1,-1]){const p=at(k,s*(HW+6.5),0);p[1]=terrainAt(p[0],p[2]);fence.push([p[0],p[1]+.6,p[2],HEAD[k],.18,1.2,.18],[p[0],p[1]+.95,p[2],HEAD[k],.1,.12,SPACING*4+.1],[p[0],p[1]+.5,p[2],HEAD[k],.1,.12,SPACING*4+.1]);}}
  boxes(fence,M.beam);

  // ---- 7. bushes in autumn colours along every road (the 'big plants' of terrain maps) ----
  const bt2=tx('bushes.png'),bush=S({map:bt2,alphaTest:.5,side:THREE.DoubleSide,roughness:.8,color:0xffffff});
  bush.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:bt2,alphaTest:.5});
  JPLANT_M=bush;try{realGrass();}catch(e){}

  // ---- 8. falling leaves (one draw call) ----
  const L={vlow:140,low:240,med:400,high:650}[gfxLevel()]||300,lt=tx('leaf.png');
  const lm=S({map:lt,alphaTest:.5,side:THREE.DoubleSide,roughness:.8});
  const lim=new THREE.InstancedMesh(new THREE.PlaneGeometry(.34,.34),lm,L);lim.frustumCulled=false;lim.castShadow=false;
  const cols=[0xc0321c,0xd8501e,0xe58a22,0xeab432,0xb8401a,0xf0c040,0x9a5a22],cc=new THREE.Color();
  for(let k=0;k<L;k++)lim.setColorAt(k,cc.setHex(cols[k%cols.length]).convertSRGBToLinear());
  world.add(lim);
  LEAF={im:lim,n:L,p:new Float32Array(L*3),v:new Float32Array(L*3),r:new Float32Array(L*3),s:new Float32Array(L*3),ph:new Float32Array(L),o:new THREE.Object3D(),t:0,kick:0,ready:false,cam:camera};
}
function respawn(k,cx,cy,cz){const Lf=LEAF,a=Math.random()*TAU,d=Math.sqrt(Math.random())*38;
  Lf.p[k*3]=cx+Math.cos(a)*d;Lf.p[k*3+1]=cy+3+Math.random()*16;Lf.p[k*3+2]=cz+Math.sin(a)*d;
  Lf.v[k*3]=0;Lf.v[k*3+1]=-1;Lf.v[k*3+2]=0;for(let q=0;q<3;q++){Lf.r[k*3+q]=Math.random()*TAU;Lf.s[k*3+q]=(Math.random()-.5)*5;}Lf.ph[k]=Math.random()*TAU;}
function leavesFrame(dt){const Lf=LEAF;if(!Lf||!Lf.im.parent)return;dt=Math.min(dt,.05);Lf.t+=dt;
  const cp=Lf.cam.position,o=Lf.o,n=Lf.n,wx=.7+.5*Math.sin(Lf.t*.13),wz=.35*Math.sin(Lf.t*.09+1);
  if(!Lf.ready){for(let k=0;k<n;k++){respawn(k,cp.x,cp.y,cp.z);Lf.p[k*3+1]-=Math.random()*16;}Lf.ready=true;}
  // fast karts near the camera kick leaves up behind them
  Lf.kick+=dt;if(Lf.kick>.05){Lf.kick=0;for(const kt of karts){if(kt.gone||kt.air||Math.abs(kt.speed)<16)continue;const dx=kt.pos.x-cp.x,dz=kt.pos.z-cp.z;if(dx*dx+dz*dz>45*45)continue;
      const k=Math.floor(Math.random()*n),hs=Math.sin(kt.heading),hc=Math.cos(kt.heading);
      Lf.p[k*3]=kt.pos.x-hs*1.6+(Math.random()-.5)*1.5;Lf.p[k*3+1]=kt.pos.y+.25;Lf.p[k*3+2]=kt.pos.z-hc*1.6+(Math.random()-.5)*1.5;
      Lf.v[k*3]=-hs*kt.speed*.15+(Math.random()-.5)*3;Lf.v[k*3+1]=2.5+Math.random()*3;Lf.v[k*3+2]=-hc*kt.speed*.15+(Math.random()-.5)*3;}}
  for(let k=0;k<n;k++){const i=k*3;let vx=Lf.v[i],vy=Lf.v[i+1],vz=Lf.v[i+2];const ph=Lf.ph[k];
    vx+=(wx+Math.sin(Lf.t*1.7+ph)*.9-vx)*Math.min(1,dt*1.2);vz+=(wz+Math.cos(Lf.t*1.3+ph)*.9-vz)*Math.min(1,dt*1.2);vy+=(-1.1-vy)*Math.min(1,dt*1.5);   // air drag: leaves drift and flutter down
    Lf.v[i]=vx;Lf.v[i+1]=vy;Lf.v[i+2]=vz;Lf.p[i]+=vx*dt;Lf.p[i+1]+=vy*dt;Lf.p[i+2]+=vz*dt;
    const x=Lf.p[i],y=Lf.p[i+1],z=Lf.p[i+2],dx=x-cp.x,dz=z-cp.z;
    if(y<terrainAt(x,z)+.05||dx*dx+dz*dz>48*48||y>cp.y+30)respawn(k,cp.x,cp.y,cp.z);
    for(let q=0;q<3;q++)Lf.r[i+q]+=Lf.s[i+q]*dt;
    o.position.set(Lf.p[i],Lf.p[i+1],Lf.p[i+2]);o.rotation.set(Lf.r[i],Lf.r[i+1],Lf.r[i+2]);o.updateMatrix();Lf.im.setMatrixAt(k,o.matrix);}
  Lf.im.instanceMatrix.needsUpdate=true;}
})();
