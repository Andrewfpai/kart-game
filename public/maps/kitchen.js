/* ---------- Kitchen Rush: tiny karts in a giant kitchen ----------
   Floor of checkered tiles -> a ramp up onto the counter -> gas burners that flash and launch you -> jump over the sink
   -> a split (cutting board or around the plates) -> down a ramp back to the floor, past the kitchen table.
   Scale: the counter top is 16 m high (a real counter is 90 cm), so 1 real cm is about 0.18 m here.
   Pictures: Poly Haven (CC0) floor_tiles_06, granite_tile, kitchen_wood, long_white_tiles, wood_table_001, plastered_wall, comfy_cafe.
   Food labels are made-up brands drawn by a script. */
(()=>{
const ID='kitchen',A=n=>ID+'/'+n;
const CT=16,TOP=CT-.9,TH=1.6;                 // road height on the counter, counter top surface, counter top thickness
const EAST={x0:136,x1:197,z0:-12,z1:197},NORTH={x0:-100,x1:136,z0:116,z1:197};   // the L-shaped counter along two walls
const SINK={x0:45,x1:58,z0:138,z1:168,depth:9};   // the sink basin in the counter (the road jumps over it)
const STOVE={x0:146,x1:188,z0:28,z1:96};       // gas hob on the east counter
const W=202,CEIL=48;                           // walls and ceiling
let dyn=false,fan=null,clockH=null,clockM=null,drip=null,steam=[],flames=[];

KART_MAPS.push({id:ID,name:'Kitchen Rush',tag:'Tiny karts',desc:'You are tiny again! Race across the kitchen floor, up onto the counter, over the gas burners and jump the sink.',seed:271,
  ctrl:[[-110,-150],[-20,-155],[70,-150],[135,-132],[163,-100],[168,-50],[168,0],[166,50],[163,100],[148,138],[105,152],[40,153],[-30,151],[-90,148],[-128,128],[-152,92],[-163,40],[-165,-20],[-162,-80],[-150,-125]],
  height:[[[163,-100],0,'lin'],[[168,-12],CT],[[-108,140],CT,'lin'],[[-152,92],0]],
  jumps:[{at:[58,153],rise:3,ramp:16,len:13}],                                    // over the sink
  forks:[{a:[30,153],b:[-88,148],hw:6,split:40,merge:40,routes:[
      {name:'Cutting board',off:8},
      {name:'Around the plates',off:-9,weight:1}]}],
  hazardsAt:{geysers:[[[167,44],-3,4.2,0],[[166,78],3,4.6,1.6]]},                   // gas burners: they flash, then a flame throws you up
  noPosts:true,noStand:true,noFence:true,noKerbs:true,noPillars:false,
  song:[124,5,1],
  sky:0xf1ebe2,fog:[260,800],hemi:[0xfff6e8,0x8a7a6a],sun:0xfff1d6,ground:['#b9b2a8','#8f877d'],asphalt:'#454a54',roof:0xd9dde2,
  scenery:{kind:'none'},back:{kind:'none'},
  real:{sky:A('sky'),sun:[-.12,.7,.7],ground:{tex:A('floor'),rep:112,color:0xdedcda,rough:.5,roughMap:true},road:'asphalt',scenery:'none',
    fog:0xd9d1c6,fogFar:2600,exp:1.0,light:[.85,1.45],sunC:0xfff4e6,hemiG:0xe2ddd6,bloom:.25},
  build(def){dyn=false;steam=[];flames=[];buildKitchen(def);},
  frame(dt){if(!dyn){dyn=true;addMoving();}tick(dt);}
});

// ----- small helpers -----
const S=o=>new THREE.MeshStandardMaterial(o);
const tri=(n,sc,o={})=>triMat(A(n),Object.assign({scale:sc},o));
function bx(x0,x1,y0,y1,z0,z1,mat,shadow=true){const m=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0),mat);m.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);m.castShadow=shadow;m.receiveShadow=true;world.add(m);return m;}
function mesh(g,mat,x,y,z,shadow=true){const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;world.add(m);return m;}
// a box (or can) whose front/back faces show one 256x512 cell of the label picture
function labelBox(w,h,d,cell,sideM,labelM,all=false){const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv;
  for(const f of all?[0,1,4,5]:[4,5])for(let k=0;k<4;k++){const i=f*4+k;uv.setX(i,cell*.25+uv.getX(i)*.25);}
  return new THREE.Mesh(g,[all?labelM:sideM,all?labelM:sideM,sideM,sideM,labelM,labelM]);}
function labelCan(r,h,cell,labelM,lidM){const g=new THREE.CylinderGeometry(r,r,h,32,1),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setX(i,cell*.25+uv.getX(i)*.25);return new THREE.Mesh(g,[labelM,lidM,lidM]);}

function buildKitchen(def){
  const M={
    cab:S({color:0xe9e4da,roughness:.55,normalMap:atex(A('cabinet_normal.jpg'),{srgb:false}),normalScale:new THREE.Vector2(.3,.3)}),   // cream painted cupboards
    door:S({color:0xf1ece3,roughness:.4,normalMap:atex(A('cabinet_normal.jpg'),{srgb:false}),normalScale:new THREE.Vector2(.3,.3)}),
    wood:tri('cabinet',.055,{color:0xe6d6c2,rough:.55}),
    granite:tri('granite',.045,{color:0xb4b4b4,rough:.3,env:1.2}),
    wall:S({color:0xefe9df,roughness:.92,side:THREE.DoubleSide,normalMap:atex(A('wall_normal.jpg'),{rep:[8,1],srgb:false}),normalScale:new THREE.Vector2(.4,.4)}),
    board:tri('board',.05,{color:0xf0d8b8,rough:.6}),
    steel:S({color:0xc9cdd2,roughness:.28,metalness:.9}),
    brushed:S({color:0xb2b6bb,roughness:.42,metalness:.85}),
    black:S({color:0x15171a,roughness:.18,metalness:.3}),
    iron:S({color:0x202224,roughness:.6,metalness:.7}),
    white:S({color:0xf6f6f2,roughness:.25}),
    plinth:S({color:0x3a3632,roughness:.8}),
    paint:S({color:0xfaf9f6,roughness:.4}),
    label:S({map:atex(A('labels.jpg')),roughness:.45}),
    trackSide:S({color:0xaab0b8,roughness:.4}),   // the raised race track kit: light grey plastic
  };
  // the race track on the counter and the ramps: light grey plastic instead of concrete
  const conc=concreteM();world.traverse(o=>{if(o.material===conc)o.material=M.trackSide;});
  const E=EAST,Nn=NORTH;
  // ---- the counter: cabinets, granite top (with a hole for the sink), plinth, doors and handles
  bx(E.x0+1.5,E.x1,0,2,E.z0+1.5,E.z1,M.plinth,false);bx(Nn.x0,Nn.x1,0,2,Nn.z0+1.5,Nn.z1,M.plinth,false);
  bx(E.x0,E.x1,2,TOP-TH,E.z0,E.z1,M.cab);
  bx(Nn.x0,SINK.x0,2,TOP-TH,Nn.z0,Nn.z1,M.cab);bx(SINK.x1,Nn.x1,2,TOP-TH,Nn.z0,Nn.z1,M.cab);
  bx(SINK.x0,SINK.x1,2,TOP-TH-SINK.depth,Nn.z0,Nn.z1,M.cab);
  bx(SINK.x0,SINK.x1,TOP-TH-SINK.depth,TOP-TH,Nn.z0,SINK.z0,M.cab);bx(SINK.x0,SINK.x1,TOP-TH-SINK.depth,TOP-TH,SINK.z1,Nn.z1,M.cab);
  const t0=TOP-TH;
  bx(E.x0-1.4,E.x1,t0,TOP,E.z0-1.4,E.z1,M.granite);                                   // east top
  bx(Nn.x0-1.4,SINK.x0,t0,TOP,Nn.z0-1.4,Nn.z1,M.granite);bx(SINK.x1,Nn.x1,t0,TOP,Nn.z0-1.4,Nn.z1,M.granite);   // north top, around the sink
  bx(SINK.x0,SINK.x1,t0,TOP,Nn.z0-1.4,SINK.z0,M.granite);bx(SINK.x0,SINK.x1,t0,TOP,SINK.z1,Nn.z1,M.granite);
  // the sink basin: steel walls and floor, a drain, and a tall tap that arches over the road
  const sb=TOP-SINK.depth;
  bx(SINK.x0,SINK.x1,sb-.3,sb,SINK.z0,SINK.z1,M.brushed,false);
  bx(SINK.x0-.4,SINK.x0,sb,TOP,SINK.z0,SINK.z1,M.brushed,false);bx(SINK.x1,SINK.x1+.4,sb,TOP,SINK.z0,SINK.z1,M.brushed,false);
  bx(SINK.x0,SINK.x1,sb,TOP,SINK.z0-.4,SINK.z0,M.brushed,false);bx(SINK.x0,SINK.x1,sb,TOP,SINK.z1,SINK.z1+.4,M.brushed,false);
  mesh(new THREE.CylinderGeometry(1.1,1.1,.1,24),M.iron,(SINK.x0+SINK.x1)/2,sb+.05,(SINK.z0+SINK.z1)/2,false);
  for(const s of [-1,1])mesh(new THREE.BoxGeometry(SINK.x1-SINK.x0+2,.35,.9),M.brushed,(SINK.x0+SINK.x1)/2,TOP+.17,s<0?SINK.z0-.9:SINK.z1+.9,false);   // the rim
  { const sx=(SINK.x0+SINK.x1)/2,pts=[V(sx,TOP,186),V(sx,TOP+14,186),V(sx,TOP+24,182),V(sx,TOP+27,172),V(sx,TOP+25,162),V(sx,TOP+20,157)];
    world.add(Object.assign(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),48,.9,16,false),M.steel),{castShadow:true}));
    mesh(new THREE.CylinderGeometry(1.8,2.2,1.2,24),M.steel,sx,TOP+.6,186);mesh(new THREE.CylinderGeometry(1.05,.9,1.4,20),M.steel,sx,TOP+19.6,157);
    const lever=mesh(new THREE.BoxGeometry(.5,.5,5),M.steel,sx+2.2,TOP+8,186);lever.rotation.x=-.4;mesh(new THREE.CylinderGeometry(1,1,3,16),M.steel,sx+2.2,TOP+6.5,186);}
  // doors on the faces you can see, with steel bar handles (oven instead of doors under the hob)
  const handles=[],doorH=TOP-TH-2.6;
  for(let z=E.z0+1.5;z+10<=E.z1-1;z+=12.2){if(z+12>STOVE.z0-2&&z<STOVE.z1+2)continue;
    bx(E.x0-.45,E.x0,2.4,2.4+doorH,z,z+11.6,M.door);handles.push([E.x0-.9,2.4+doorH-3,z+(Math.floor((z-E.z0)/12.2)%2?1.6:10)]);}
  for(let x=Nn.x0+.6;x+10<=Nn.x1;x+=12.2){bx(x,x+11.6,2.4,2.4+doorH,Nn.z0-.45,Nn.z0,M.door);handles.push([x+(Math.floor((x-Nn.x0)/12.2)%2?1.6:10),2.4+doorH-3,Nn.z0-.9,1]);}
  for(let x=E.x0+1.5;x+10<=E.x1;x+=12.2){bx(x,x+11.6,2.4,2.4+doorH,E.z0-.45,E.z0,M.door);handles.push([x+6,2.4+doorH-3,E.z0-.9,1]);}
  { const hg=new THREE.CylinderGeometry(.22,.22,5,10),o=new THREE.Object3D(),im=new THREE.InstancedMesh(hg,M.steel,handles.length);
    handles.forEach(([x,y,z,along],k)=>{o.position.set(x,y,z);o.rotation.set(0,0,0);o.updateMatrix();im.setMatrixAt(k,o.matrix);});im.castShadow=true;im.frustumCulled=false;world.add(im);}
  // the oven under the hob: black glass door, steel frame, handle bar, knobs
  { const z0=STOVE.z0,z1=STOVE.z1,x=E.x0;
    bx(x-.5,x,2.4,TOP-TH-.4,z0,z1,M.brushed);bx(x-.8,x-.4,4,TOP-TH-4.2,z0+3,z1-3,M.black);
    mesh(new THREE.BoxGeometry(.5,.5,z1-z0-12).translate(0,0,0),M.steel,x-1.8,TOP-TH-3.2,(z0+z1)/2);
    for(const dz of [-.5,.5])mesh(new THREE.BoxGeometry(1.4,.4,.4),M.steel,x-1.1,TOP-TH-3.2,(z0+z1)/2+dz*(z1-z0-14));
    for(let k=0;k<5;k++){const kn=mesh(new THREE.CylinderGeometry(1,1,1,20).rotateZ(PI/2),M.iron,x-.9,TOP-TH-1.6,z0+8+k*((z1-z0-16)/4));kn.castShadow=false;}}
  // the gas hob: a black glass panel on the counter with 4 cast-iron burners (2 of them are on the road and fire up)
  bx(STOVE.x0,STOVE.x1,TOP,TOP+.15,STOVE.z0,STOVE.z1,M.black,false);
  for(const [x,z] of [[152,40],[182,40],[152,84],[182,84]]){mesh(new THREE.CylinderGeometry(3.4,3.6,.5,28),M.iron,x,TOP+.4,z);mesh(new THREE.TorusGeometry(2.6,.25,8,28).rotateX(PI/2),M.iron,x,TOP+.8,z,false);}
  // burners that are on the road: a cast-iron crown, and blue flames when they fire
  for(const h of HAZ)if(h.type==='geyser'){
    mesh(new THREE.CylinderGeometry(2.9,3.1,.36,28),M.iron,h.x,h.y+.2,h.z,false);mesh(new THREE.TorusGeometry(2.2,.18,8,28).rotateX(PI/2),M.brushed,h.x,h.y+.42,h.z,false);
    h.glow.position.y=h.y+.43;h.glow.scale.setScalar(.9);h.glow.material=new THREE.MeshBasicMaterial({color:0x2f6fff,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false});
    h.col.material=new THREE.MeshBasicMaterial({color:0x3f8cff,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});flames.push(h);}
  colliders.push(...edgeColliders(EAST,TOP),...edgeColliders(NORTH,TOP));
  // ---- the race on the counter: sides under the split roads (no gap under them), a cutting board, stacks of plates
  for(const F of FORKS)for(let r=0;r<F.K;r++){const pos=[],idx=[];
    for(let j=0;j<=F.len;j++){const i=(F.a+j)%N,p=P[i],n=NR[i],c=OFF[r][i],hw=HWF[i]+.02,y=YR[r][i]+.015;
      for(const w of [1,-1])pos.push(p.x+n.x*(c+w*hw),y,p.z+n.z*(c+w*hw),p.x+n.x*(c+w*hw),TOP-.05,p.z+n.z*(c+w*hw));
      if(j<F.len){const a=j*4;idx.push(a,a+1,a+4,a+1,a+5,a+4,a+2,a+6,a+3,a+3,a+6,a+7);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xaab0b8,roughness:.4,side:THREE.DoubleSide}));m.receiveShadow=true;world.add(m);}
  const F=FORKS[0];
  if(F){ // cutting board under the left road (where it is clear of the other road), with carrot slices and a knife beside it
    let j0=-1,j1=-1;for(let j=0;j<=F.len;j++){const i=(F.a+j)%N;if(OFF[0][i]-OFF[1][i]>2*HWF[i]+2){if(j0<0)j0=j;j1=j;}}
    if(j0>=0){const ia=(F.a+j0)%N,ib=(F.a+j1)%N,ic=(F.a+((j0+j1)>>1))%N,c=OFF[0][ic],p=P[ic],n=NR[ic],len=Math.hypot(P[ib].x-P[ia].x,P[ib].z-P[ia].z)+8;
      const b=mesh(new THREE.BoxGeometry(HWF[ic]*2+7,.82,len),M.board,p.x+n.x*c,TOP+.41,p.z+n.z*c);b.rotation.y=HEAD[ic];
      const carrot=S({color:0xf07a1c,roughness:.5}),core=new THREE.CylinderGeometry(1.1,1.1,.35,18);
      for(let k=0;k<7;k++){const d=(k-3)*2.6,s=HWF[ic]+2.2,x=p.x+n.x*(c+s)+T[ic].x*d,z=p.z+n.z*(c+s)+T[ic].z*d;mesh(core,carrot,x,TOP+1,z);}
      const knife=new THREE.Group();knife.position.set(p.x+n.x*(c-HWF[ic]-2.4),TOP+.95,p.z+n.z*(c-HWF[ic]-2.4));knife.rotation.y=HEAD[ic]+.08;world.add(knife);
      const blade=new THREE.Mesh(new THREE.BoxGeometry(1.6,.12,13),M.steel);blade.position.z=-3;knife.add(blade);const grip=new THREE.Mesh(new THREE.BoxGeometry(1.3,.9,7),S({color:0x1a1a1a,roughness:.5}));grip.position.z=6.5;knife.add(grip);}
    // stacks of plates beside the right road and in the strip between the roads
    const plateG=new THREE.CylinderGeometry(4.2,3.4,.42,40),plateM=S({color:0xdcdcd6,roughness:.22,metalness:.05}),o=new THREE.Object3D(),plates=[];
    for(let j=Math.round(F.len*.38);j<F.len*.68;j+=9){const i=(F.a+j)%N,p=P[i],n=NR[i];
      for(const c of [OFF[1][i]-HWF[i]-5.2,(OFF[0][i]+OFF[1][i])/2]){if(c===(OFF[0][i]+OFF[1][i])/2&&OFF[0][i]-OFF[1][i]-2*HWF[i]<9)continue;const k=4+Math.floor(rnd()*5);
        for(let q=0;q<k;q++)plates.push([p.x+n.x*c+r2(.15),TOP+.21+q*.44,p.z+n.z*c+r2(.15)]);}}
    const im=new THREE.InstancedMesh(plateG,plateM,plates.length);plates.forEach(([x,y,z],k)=>{o.position.set(x,y,z);o.updateMatrix();im.setMatrixAt(k,o.matrix);});im.castShadow=im.receiveShadow=true;im.frustumCulled=false;world.add(im);}
  // ---- the room: walls, tiled splashback, upper cupboards, range hood, a window with a real sky, door, ceiling
  for(const [x,z,ry,w] of [[0,-W,0,2*W],[0,W,0,2*W],[-W,0,PI/2,2*W],[W,0,PI/2,2*W]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,CEIL),M.wall);m.position.set(x,CEIL/2,z);m.rotation.y=ry;m.receiveShadow=true;world.add(m);}
  bx(-W,W,CEIL,CEIL+1,-W,W,M.wall,false);
  for(const [x0,x1,z0,z1] of [[-W,W,-W,-W+.8],[-W,-W+.8,-W,W],[-W,Nn.x0,W-.8,W]])bx(x0,x1,0,3,z0,z1,M.paint,false);   // skirting boards
  const WIN={x0:28,x1:70,y0:TOP+8,y1:TOP+27};
  // splashback tiles behind the counters (north wall around the window, east wall)
  const tiles=(len,h)=>S({map:atex(A('backsplash_color.jpg'),{rep:[len/16,h/16]}),normalMap:atex(A('backsplash_normal.jpg'),{rep:[len/16,h/16],srgb:false}),roughness:.18,color:0xfbfbf8});
  for(const [x0,x1,y1] of [[Nn.x0,WIN.x0,30],[WIN.x1,W,30],[WIN.x0,WIN.x1,WIN.y0]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,y1-TOP),tiles(x1-x0,y1-TOP));m.position.set((x0+x1)/2,(TOP+y1)/2,W-.3);m.rotation.y=PI;m.receiveShadow=true;world.add(m);}
  { const m=new THREE.Mesh(new THREE.PlaneGeometry(W-E.z0,30-TOP),tiles(W-E.z0,30-TOP));m.position.set(W-.3,(TOP+30)/2,(E.z0+W)/2);m.rotation.y=-PI/2;m.receiveShadow=true;world.add(m);}
  // window above the sink: a real sky, white frame, sill
  { const win=new THREE.Mesh(new THREE.PlaneGeometry(WIN.x1-WIN.x0,WIN.y1-WIN.y0),new THREE.MeshBasicMaterial({map:atex('sky_sunny.jpg',{rep:[.3,.45]})}));
    win.material.map.offset.set(.1,.35);win.position.set((WIN.x0+WIN.x1)/2,(WIN.y0+WIN.y1)/2,W-.7);win.rotation.y=PI;world.add(win);
    for(const [w,h,x,y] of [[WIN.x1-WIN.x0+3,1.5,(WIN.x0+WIN.x1)/2,WIN.y1+.75],[WIN.x1-WIN.x0+3,1.5,(WIN.x0+WIN.x1)/2,WIN.y0-.75],[1.5,WIN.y1-WIN.y0,WIN.x0-.75,(WIN.y0+WIN.y1)/2],[1.5,WIN.y1-WIN.y0,WIN.x1+.75,(WIN.y0+WIN.y1)/2],[1,WIN.y1-WIN.y0,(WIN.x0+WIN.x1)/2,(WIN.y0+WIN.y1)/2],[WIN.x1-WIN.x0,.8,(WIN.x0+WIN.x1)/2,WIN.y0+(WIN.y1-WIN.y0)*.55]])
      mesh(new THREE.BoxGeometry(w,h,1.6),M.paint,x,y,W-1.2,false);
    mesh(new THREE.BoxGeometry(WIN.x1-WIN.x0+6,.8,5),M.paint,(WIN.x0+WIN.x1)/2,WIN.y0-1.4,W-2.5);
    const pot=mesh(new THREE.CylinderGeometry(2.2,1.6,3.6,20),S({color:0xb5553a,roughness:.8}),WIN.x0+5,WIN.y0+.8,W-3.2);   // a little plant on the sill
    const leafM=S({color:0x3f7a35,roughness:.7,side:THREE.DoubleSide});for(let k=0;k<9;k++){const l=mesh(new THREE.SphereGeometry(1.4,10,6),leafM,WIN.x0+5+r2(1.6),WIN.y0+3.6+rnd()*2.4,W-3.2+r2(1.6));l.scale.set(1,.45,.6);l.rotation.set(rnd(),rnd()*TAU,rnd());}}
  // upper cupboards (not above the window or the hob)
  for(const [x0,x1] of [[Nn.x0,WIN.x0-4],[WIN.x1+4,E.x0-2]]){bx(x0,x1,30,CEIL-2,W-11,W,M.cab);for(let x=x0+.5;x+8<=x1;x+=11){bx(x,x+10.4,30.6,CEIL-2.6,W-11.4,W-11,M.door);}}
  for(const [z0,z1] of [[E.z0,STOVE.z0-6],[STOVE.z1+6,W-11]]){bx(W-11,W,30,CEIL-2,z0,z1,M.cab);for(let z=z0+.5;z+8<=z1;z+=11)bx(W-11.4,W-11,30.6,CEIL-2.6,z,z+10.4,M.door);}
  { // range hood above the hob
    const cz=(STOVE.z0+STOVE.z1)/2,hood=new THREE.Mesh(new THREE.CylinderGeometry(8,22,8,4,1).rotateY(PI/4),M.brushed);hood.scale.set(.85,1,1.6);hood.position.set(W-12,33,cz);hood.castShadow=true;world.add(hood);
    bx(W-16,W,37,CEIL,cz-7,cz+7,M.brushed);mesh(new THREE.BoxGeometry(20,.4,38),M.black,W-12,29.1,cz,false);}
  // door on the west wall, and a wall clock
  bx(-W,-W+1.2,0,40,30,74,tri('cabinet',.04,{color:0xcfb08f,rough:.5}));bx(-W+1.2,-W+2,0,41.5,28.5,30,M.paint);bx(-W+1.2,-W+2,0,41.5,74,75.5,M.paint);bx(-W+1.2,-W+2,40,41.5,28.5,75.5,M.paint);
  mesh(new THREE.SphereGeometry(1.2,16,10),S({color:0xd8b25a,roughness:.25,metalness:1}),-W+2.4,19,68);
  { const face=new THREE.Mesh(new THREE.CylinderGeometry(6,6,.8,48).rotateX(PI/2),M.white);face.position.set(-20,36,-W+.6);world.add(face);
    mesh(new THREE.TorusGeometry(6,.5,10,48),S({color:0x2b2b2b,roughness:.4}),-20,36,-W+.8,false);
    for(let k=0;k<12;k++){const a=k/12*TAU,t=mesh(new THREE.BoxGeometry(.3,k%3?.7:1.4,.2),M.iron,-20+Math.sin(a)*5,36+Math.cos(a)*5,-W+1.2,false);t.rotation.z=-a;}}
  // ceiling: recessed lights
  { const lm=S({color:0xfff7e8,emissive:0xfff1d8,emissiveIntensity:1.4});for(let x=-150;x<=150;x+=75)for(let z=-150;z<=150;z+=75)mesh(new THREE.CylinderGeometry(3,3,.3,24),lm,x,CEIL-.1,z,false);}
  // ---- the fridge (steel, two doors, with notes and magnets)
  { const fx0=-140,fx1=-106,fz0=166,fz1=W-1,FH=34;bx(fx0,fx1,0,FH,fz0,fz1,M.brushed);bx(fx0+.4,fx1-.4,FH*.36+.15,FH-.4,fz0-.4,fz0,M.steel);bx(fx0+.4,fx1-.4,.6,FH*.36-.15,fz0-.4,fz0,M.steel);
    mesh(new THREE.BoxGeometry(.7,12,.7),M.brushed,fx1-3,FH*.66,fz0-1.2);mesh(new THREE.BoxGeometry(.7,6,.7),M.brushed,fx1-3,FH*.22,fz0-1.2);
    const cols=[0xffe066,0x9fd3ff,0xff9fb2,0xb4f0a8];for(let k=0;k<5;k++){const n=mesh(new THREE.BoxGeometry(4,4.6,.1),S({color:cols[k%4],roughness:.9}),fx0+6+k*5.2+r2(.6),FH*.6+r2(3),fz0-.5,false);n.rotation.z=r2(.18);
      mesh(new THREE.SphereGeometry(.45,10,8),S({color:[0xe24b4a,0x378add,0x22c55e][k%3],roughness:.3}),n.position.x,n.position.y+2,fz0-.65,false);}
    colliders.push({x:(fx0+fx1)/2,z:(fz0+fz1)/2,r:18});}
  // ---- things on the counters: toaster, kettle, cereal, milk, cans, tea tin, a fruit bowl on the table
  { const tx=186,tz=112;bx(tx-5,tx+5,TOP,TOP+7,tz-8,tz+8,M.steel);for(const dz of [-3,3]){bx(tx-1.2,tx+1.2,TOP+7,TOP+7.05,tz+dz-4,tz+dz+4,M.black,false);   // toaster, with toast
      bx(tx-.9,tx+.9,TOP+5,TOP+9.2,tz+dz-3.4,tz+dz+3.4,S({color:0xc98a45,roughness:.9}));}mesh(new THREE.BoxGeometry(1,1,2.4),M.black,tx-5.4,TOP+4,tz+5);}
  { const kx=104,kz=186;mesh(new THREE.CylinderGeometry(3.6,4.4,8.5,32),M.steel,kx,TOP+4.25,kz);mesh(new THREE.CylinderGeometry(4.6,4.6,.8,32),M.black,kx,TOP+.4,kz);   // kettle
    mesh(new THREE.SphereGeometry(1.1,16,10),M.black,kx,TOP+9.1,kz);const sp=mesh(new THREE.CylinderGeometry(.55,1.1,5,12),M.steel,kx-4.6,TOP+6,kz);sp.rotation.z=.85;
    const hd=new THREE.Mesh(new THREE.TorusGeometry(3.2,.55,10,24,PI),M.black);hd.position.set(kx+3.8,TOP+5,kz);hd.rotation.z=-PI/2;world.add(hd);steam.push([kx-7,TOP+8.6,kz]);}
  { const box1=labelBox(7,12,2.6,0,S({color:0xe0952a,roughness:.6}),M.label);box1.position.set(-30,TOP+6,186);box1.rotation.y=.12;box1.castShadow=true;world.add(box1);   // Crunchy Stars cereal
    const milk=labelBox(4.6,10,4.6,1,M.label,M.label,true);milk.position.set(-18,TOP+5,184);milk.rotation.y=-.3;milk.castShadow=true;world.add(milk);
    const roof=new THREE.Mesh(new THREE.CylinderGeometry(.01,3.3,2.2,4,1).rotateY(PI/4),M.white);roof.scale.set(1,1,.2);roof.position.set(-18,TOP+11.1,184);roof.rotation.y=-.3;world.add(roof);
    const lid=S({color:0xbfc3c8,roughness:.35,metalness:.85});
    for(const [x,z,c] of [[-6,185,2],[-1.5,187,2],[-3.8,181.5,2],[10,186,3]]){const can=labelCan(c===3?3:2.2,c===3?7:5.6,c,M.label,lid);can.position.set(x,TOP+(c===3?3.5:2.8),z);can.rotation.y=rnd()*TAU;can.castShadow=true;world.add(can);}}
  // on the floor: a spilled cereal box and cereal rings near the start straight
  { const box2=labelBox(7,12,2.6,0,S({color:0xe0952a,roughness:.6}),M.label);box2.position.set(-60,1.3,-124);box2.rotation.set(PI/2,0,.6);box2.castShadow=true;world.add(box2);colliders.push({x:-60,z:-124,r:6});
    const ringG=new THREE.TorusGeometry(.55,.28,8,14).rotateX(PI/2),cm=S({color:0xd99a42,roughness:.8}),o=new THREE.Object3D(),pts=[];
    for(let k=0;k<160;k++){const a=rnd()*TAU,d=Math.pow(rnd(),.6)*20;const x=-60+Math.cos(a)*d*1.3+12,z=-124+Math.sin(a)*d*.7;if(distToTrack(x,z)<HW+.6)continue;pts.push([x,.28,z]);}
    const im=new THREE.InstancedMesh(ringG,cm,pts.length);pts.forEach(([x,y,z],k)=>{o.position.set(x,y,z);o.rotation.set(r2(.3),rnd()*TAU,r2(.3));o.updateMatrix();im.setMatrixAt(k,o.matrix);});im.castShadow=im.receiveShadow=true;im.frustumCulled=false;world.add(im);}
  // the kitchen table and chairs in the middle, with a fruit bowl
  { const cx=-5,cz=-10,TW=62,TD=34,TY=13.4,wood=tri('board',.04,{color:0xe8cfae,rough:.5});
    bx(cx-TW/2,cx+TW/2,TY-1.2,TY,cz-TD/2,cz+TD/2,wood);for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){bx(cx+sx*(TW/2-3)-1,cx+sx*(TW/2-3)+1,0,TY-1.2,cz+sz*(TD/2-3)-1,cz+sz*(TD/2-3)+1,wood);colliders.push({x:cx+sx*(TW/2-3),z:cz+sz*(TD/2-3),r:1.4});}
    const chair=(x,z,ry)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;world.add(g);const add=(w,h,d,px,py,pz)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wood);m.position.set(px,py,pz);m.castShadow=m.receiveShadow=true;g.add(m);};
      add(10,1,10,0,8,0);for(const [a,b] of [[-4.3,-4.3],[4.3,-4.3],[-4.3,4.3],[4.3,4.3]])add(.9,8,.9,a,4,b);add(10,9,.9,0,13,4.6);add(.9,9,.9,-4.3,12.5,4.6);add(.9,9,.9,4.3,12.5,4.6);};
    for(const [dx,dz,ry] of [[-16,-TD/2-6,PI],[16,-TD/2-6,PI],[-16,TD/2+6,0],[16,TD/2+6,0],[-TW/2-6,0,-PI/2],[TW/2+6,0,PI/2]])chair(cx+dx,cz+dz,ry);
    const bowl=new THREE.Mesh(new THREE.LatheGeometry([0,1,2,3,4,5,6,7,8].map(k=>new THREE.Vector2(3+5.5*Math.sin(k/8*PI/2),k*.45)),40),S({color:0xf2efe8,roughness:.2,side:THREE.DoubleSide}));bowl.position.set(cx+8,TY,cz-2);bowl.castShadow=true;world.add(bowl);
    const fruit=[[0xc8202a,1.9],[0xd63a2a,1.8],[0xf28c1c,2],[0xf59a20,1.9],[0x8bc34a,1.8],[0xc8202a,1.7]];fruit.forEach(([c,r],k)=>{const a=k/fruit.length*TAU;mesh(new THREE.SphereGeometry(r,24,16),S({color:c,roughness:.35}),cx+8+Math.cos(a)*3.6,TY+2.6+(k%2)*1.3,cz-2+Math.sin(a)*3.6);});
    const ban=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-4,0,0),V(-1.5,1.4,0),V(1.5,1.4,0),V(4,0,0)]),20,.9,10,false),S({color:0xf3d23c,roughness:.5}));ban.position.set(cx+8,TY+4.6,cz-2);ban.rotation.y=.5;world.add(ban);
    mesh(new THREE.CylinderGeometry(1.6,1.6,4,20),S({color:0x6a3b8c,roughness:.3}),cx-14,TY+2,cz+4);   // a mug
    const mug=new THREE.Mesh(new THREE.TorusGeometry(1.1,.3,8,16),S({color:0x6a3b8c,roughness:.3}));mug.position.set(cx-12.2,TY+2.2,cz+4);mug.rotation.y=PI/2;world.add(mug);
    colliders.push({x:cx,z:cz,r:3});}
}

// moving things are added after the static scenery was merged (merged things cannot move)
function addMoving(){
  // ceiling fan over the table
  fan=new THREE.Group();fan.position.set(-5,CEIL-6,-10);world.add(fan);const fm=S({color:0xf2efe8,roughness:.4}),bm=S({color:0xb08a5a,roughness:.6});
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(2,2.4,2.4,20),fm);fan.add(hub);const rod=new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,5,8),fm);rod.position.y=3.6;fan.add(rod);
  for(let k=0;k<4;k++){const b=new THREE.Mesh(new THREE.BoxGeometry(18,.25,3.4),bm);b.position.x=10;const arm=new THREE.Group();arm.rotation.y=k/4*TAU;arm.add(b);b.rotation.x=.12;fan.add(arm);}
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(2.2,20,12,0,TAU,PI/2,PI/2),S({color:0xfff6e0,emissive:0xfff0d0,emissiveIntensity:1.2}));lamp.position.y=-1.2;fan.add(lamp);
  // clock hands
  const hm=S({color:0x111111,roughness:.4});clockH=new THREE.Mesh(new THREE.BoxGeometry(.5,3,.15).translate(0,1.3,0),hm);clockM=new THREE.Mesh(new THREE.BoxGeometry(.35,4.4,.15).translate(0,2,0),hm);
  for(const h of [clockH,clockM]){h.position.set(-20,36,-W+1.3);world.add(h);}
  // a drop of water from the tap
  drip=new THREE.Mesh(new THREE.SphereGeometry(.4,12,8),S({color:0xbfe2ff,roughness:.05,metalness:.1,transparent:true,opacity:.8}));drip.position.set((SINK.x0+SINK.x1)/2,TOP+18,157);world.add(drip);
  // steam from the kettle
  const sm=new THREE.SpriteMaterial({map:atex('cloud.png'),color:0xffffff,transparent:true,depthWrite:false,opacity:.35});
  steam=steam.map(([x,y,z])=>{const g=[];for(let k=0;k<6;k++){const s=new THREE.Sprite(sm);s.position.set(x,y+k*1.8,z);s.scale.setScalar(2+k);s.userData.k=k/6;world.add(s);g.push(s);}return {g,x,y,z};});}
let T0=0;
function tick(dt){T0+=dt;
  if(fan)fan.rotation.y+=dt*1.4;
  if(clockH){const d=new Date(),h=(d.getHours()%12+d.getMinutes()/60)/12*TAU,m=(d.getMinutes()+d.getSeconds()/60)/60*TAU;clockH.rotation.z=-h;clockM.rotation.z=-m;}
  if(drip){drip.position.y-=dt*(8+((T0*3)%1)*30);if(drip.position.y<TOP-SINK.depth+.5)drip.position.y=TOP+18.6;}
  for(const s of steam)for(const p of s.g){p.userData.k=(p.userData.k+dt*.25)%1;const k=p.userData.k;p.position.set(s.x-k*2,s.y+k*11,s.z+Math.sin(T0+k*6)*.8);p.scale.setScalar(2+k*7);p.material.opacity=.35*(1-k);}
  // burners: blue gas flames (the game flashes the burner yellow just before it fires: show that as light blue)
  for(const h of flames){const warn=h.glow.material.color.getHex()===0xffe08a;h.glow.material.color.setHex(warn?0x9fd0ff:0x2f6fff);}
}
})();
