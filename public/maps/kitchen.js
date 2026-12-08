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
  build(def){dyn=false;steam=[];flames=[];buildKitchen(def);try{decorate();}catch(e){console.error('kitchen decor',e);}},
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
  { const tx=186,tz=112;bx(tx-5,tx+5,TOP,TOP+7,tz-8,tz+8,M.steel);for(const dz of [-3,3]){bx(tx-1.2,tx+1.2,TOP+7,TOP+7.05,tz+dz-4,tz+dz+4,M.black,false);   // toaster (its toast pops up: made in addMoving)
      }mesh(new THREE.BoxGeometry(1,1,2.4),M.black,tx-5.4,TOP+4,tz+5);}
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

// ---------- extra clutter: the things that make the kitchen feel lived-in ----------
// Still things go into one group (KD) that is glued into one mesh per material at the end (few draw calls).
// Moving things (toast, cat, pea, grapes, robot vacuum) are made in addClutterMovers() and moved in tickClutter().
// Floor things stay at least 14 m from the middle of the road; counter things stay on the strips beside the road.
let KD=null,KM={},KG=null,ks=1,toast=[],cat=null,pea=null,grapes=[],vac=null,micro=null,microT=0;
const kr=()=>((ks=ks*16807%2147483647)-1)/2147483646,kr2=n=>(kr()-.5)*2*n;   // our own random numbers (the game's own ones stay the same)
const KC={red:0xd94b3d,blue:0x3b6fc4,yellow:0xf2c14e,green:0x5a9e45,cream:0xf3ead8,white:0xf6f4ef,black:0x1c1d20,wood:0xb98a5a,dkwood:0x6e4a2c,steel:0xc9cdd2,
  orange:0xe8862d,purple:0x6d3b8c,teal:0x2f9e94,pink:0xf2a0b5,copper:0xb87333,leaf:0x4f8a35};
const km=(c,r=.4,o)=>{const k=c+'|'+r+'|'+(o?JSON.stringify(o):'');return KM[k]||(KM[k]=S(Object.assign({color:c,roughness:r},o||{})));};   // one material per colour (shared)
const kmet=c=>km(c,.3,{metalness:.85});
const kglow=(c,i=1.3)=>km(c,.5,{emissive:c,emissiveIntensity:i});
const kpic=(w,h,draw,rx=1,ry=1)=>{const t=canvasTex(w,h,draw,rx,ry);t.encoding=THREE.sRGBEncoding;return t;};   // a picture drawn by a script
const kpm=(w,h,draw,o={})=>S(Object.assign({map:kpic(w,h,draw),roughness:.7},o));
// add one shape: 'box' | 'ball' | 'cyl' | 'cone' (size 1, scaled) or any geometry
function kp(to,shape,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){const m=new THREE.Mesh(typeof shape==='string'?KG[shape]:shape,mat);
  m.position.set(x,y,z);m.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);m.rotation.set(rx,ry,rz);m.receiveShadow=true;(to||KD).add(m);return m;}
const kbig=m=>{m.castShadow=true;return m;};
function kgrp(x,y,z,ry=0,to=KD){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;if(to)to.add(g);return g;}
// a group stuck to a wall, its local +z points into the room (wall 'S' or 'W'; u = place along the wall)
function kwall(wall,u,y,out=0){const g=new THREE.Group();if(wall==='S')g.position.set(u,y,-W+out);else{g.position.set(-W+out,y,u);g.rotation.y=PI/2;}KD.add(g);return g;}
function kplane(to,w,h,mat,x,y,z){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.position.set(x,y,z);m.receiveShadow=true;to.add(m);return m;}
// many copies of one shape in one draw call. row: [x,y,z, rotY, sx,sy,sz, colour, rotX]
function kmany(geo,mat,list,shadow=false){const im=new THREE.InstancedMesh(geo,mat,Math.max(1,list.length)),o=new THREE.Object3D(),c=new THREE.Color();
  list.forEach((q,k)=>{o.position.set(q[0],q[1],q[2]);o.rotation.set(q[8]||0,q[3]||0,0,'YXZ');o.scale.set(q[4]||1,q[5]||q[4]||1,q[6]||q[4]||1);o.updateMatrix();im.setMatrixAt(k,o.matrix);
    if(q[7]!=null)im.setColorAt(k,c.setHex(q[7]));});
  im.count=list.length;im.castShadow=shadow;im.receiveShadow=true;im.frustumCulled=false;KD.add(im);return im;}
const ksolid=(x,z,r)=>colliders.push({x,z,r});
// a soft cloth: a flat sheet with folds
function wavy(w,h,amp,f){const g=new THREE.PlaneGeometry(w,h,Math.max(2,Math.round(w*f)),1),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*f*2)*amp);g.computeVertexNormals();return g;}
// ----- pictures drawn by a script -----
const ktxt=(c,s,x,y,col,size)=>{c.fillStyle=col;c.font='bold '+Math.round(size)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y);};
const kcirc=(c,x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();};
const kpen=(c,col,lw)=>{c.strokeStyle=col;c.lineWidth=lw;c.lineCap='round';c.lineJoin='round';};
const gingham=col=>kpic(64,64,c=>{c.fillStyle='#ffffff';c.fillRect(0,0,64,64);c.globalAlpha=.5;c.fillStyle=col;c.fillRect(0,0,32,64);c.fillRect(0,0,64,32);c.globalAlpha=1;},4,4);
const KDRAW={
  sun(c,w,h){c.fillStyle='#fdfcf6';c.fillRect(0,0,w,h);kpen(c,'#f2c14e',5);c.beginPath();c.arc(w*.3,h*.3,h*.13,0,TAU);c.stroke();
    for(let k=0;k<8;k++){const a=k/8*TAU;c.beginPath();c.moveTo(w*.3+Math.cos(a)*h*.18,h*.3+Math.sin(a)*h*.18);c.lineTo(w*.3+Math.cos(a)*h*.26,h*.3+Math.sin(a)*h*.26);c.stroke();}
    kpen(c,'#5a9e45',6);c.beginPath();c.moveTo(0,h*.85);c.lineTo(w,h*.85);c.stroke();kpen(c,'#d94b3d',4);c.beginPath();c.arc(w*.72,h*.6,h*.08,0,TAU);c.stroke();
    c.beginPath();c.moveTo(w*.72,h*.68);c.lineTo(w*.72,h*.85);c.stroke();ktxt(c,'MOM',w*.72,h*.42,'#3b6fc4',h*.12);},
  kart(c,w,h){c.fillStyle='#fdfcf6';c.fillRect(0,0,w,h);kpen(c,'#888888',5);c.beginPath();c.moveTo(0,h*.8);c.lineTo(w,h*.8);c.stroke();kpen(c,'#3b6fc4',5);c.strokeRect(w*.22,h*.5,w*.5,h*.16);
    kpen(c,'#222222',5);for(const x of [.3,.64]){c.beginPath();c.arc(w*x,h*.7,h*.08,0,TAU);c.stroke();}ktxt(c,'VROOM!',w*.5,h*.22,'#d94b3d',h*.16);},
  fruit(c,w,h){c.fillStyle='#f4ead6';c.fillRect(0,0,w,h);c.fillStyle='#c9b48e';c.fillRect(0,h*.72,w,h*.28);
    [[.3,.6,.12,'#d94b3d'],[.5,.58,.13,'#e8862d'],[.68,.62,.11,'#f2c14e'],[.42,.45,.1,'#6d3b8c'],[.58,.42,.1,'#5a9e45']].forEach(([x,y,r,col])=>kcirc(c,w*x,h*y,h*r,col));},
  calendar(c,w,h){c.fillStyle='#ffffff';c.fillRect(0,0,w,h);c.fillStyle='#7fc8ff';c.fillRect(0,0,w,h*.45);kcirc(c,w*.75,h*.13,h*.07,'#ffd54a');
    c.fillStyle='#5aa83f';c.beginPath();c.ellipse(w*.4,h*.45,w*.6,h*.14,0,PI,TAU);c.fill();ktxt(c,'JUNE',w/2,h*.52,'#d94b3d',h*.07);
    for(let i=0;i<35;i++){const x=(i%7)*w/7,y=h*.58+Math.floor(i/7)*h*.08;c.strokeStyle='#cccccc';c.lineWidth=1;c.strokeRect(x+1,y,w/7-2,h*.08);
      if(i<30)ktxt(c,''+(i+1),x+w/14,y+h*.04,i===11?'#d94b3d':'#555555',h*.035);}
    kpen(c,'#d94b3d',3);c.beginPath();c.arc(4*w/7+w/14,h*.58+h*.12,h*.035,0,TAU);c.stroke();},
  apron(c,w,h){c.clearRect(0,0,w,h);c.fillStyle='#d94b3d';c.beginPath();c.moveTo(w*.3,0);c.lineTo(w*.7,0);c.lineTo(w*.72,h*.3);c.lineTo(w*.95,h*.38);c.lineTo(w*.88,h);c.lineTo(w*.12,h);c.lineTo(w*.05,h*.38);c.lineTo(w*.28,h*.3);c.closePath();c.fill();
    c.fillStyle='#ffffff';for(let y=0;y<h;y+=16)for(let x=(y/16%2)*8;x<w;x+=16)kcirc(c,x,y,2.5,'#ffffff');c.fillStyle='#f2c14e';c.fillRect(w*.3,h*.55,w*.4,h*.18);},
  rug(c,w,h){c.fillStyle='#d9c7a3';c.fillRect(0,0,w,h);const cols=['#b5533c','#3b6fc4','#e8b24a','#5a9e45'];for(let k=0;k<10;k++){c.fillStyle=cols[k%4];c.fillRect(0,14+k*15,w,6);}
    c.strokeStyle='#7a3b2a';c.lineWidth=8;c.strokeRect(6,6,w-12,h-12);},
  recycle(c,w,h){c.fillStyle='#2f6fb4';c.fillRect(0,0,w,h);kpen(c,'#ffffff',5);for(let k=0;k<3;k++){const a=k/3*TAU-PI/2;c.beginPath();c.arc(w/2+Math.cos(a)*10,h*.42+Math.sin(a)*10,12,a+.6,a+2.2);c.stroke();}
    ktxt(c,'RECYCLE',w/2,h*.82,'#ffffff',h*.14);},
};
function drawMicro(c){c.fillStyle='#050805';c.fillRect(0,0,128,48);const d=new Date();c.fillStyle='#5dff7a';c.font='bold 34px monospace';c.textAlign='center';c.textBaseline='middle';
  c.fillText(String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'),64,26);}

function decorate(){
  KD=new THREE.Group();world.add(KD);KM={};ks=27101;toast=[];grapes=[];cat=pea=vac=micro=null;microT=0;
  KG={box:new THREE.BoxGeometry(1,1,1),ball:new THREE.SphereGeometry(1,16,12),cyl:new THREE.CylinderGeometry(1,1,1,16),cone:new THREE.ConeGeometry(1,1,16)};
  // each part on its own: if one goes wrong, the rest of the kitchen is still built
  for(const f of [fridgeStuff,counterEast,counterNorth,windowDressing,southWall,westWall,tableSet,floorThings,ceilingLamps,crumbsAndPeas])
    try{f();}catch(e){console.error('kitchen decor: '+f.name,e);}
  try{mergeStatic(KD,new Set(),0);}catch(e){}   // glue the still things together: one mesh per material
}
// the fridge: kids' drawings, letter magnets, a shopping list, and a bread basket and cereal on top
function fridgeStuff(){const g=kgrp(-123,0,165.4,PI);   // local +z = out of the fridge door
  [['sun',9,28,.06],['kart',-7,28.5,-.05]].forEach(([k,x,y,r])=>{kplane(g,8,6.5,kpm(128,104,c=>KDRAW[k](c,128,104),{roughness:.85}),x,y,.25).rotation.z=r;kp(g,'ball',km(KC.red,.3),x,y+3,.5,.45);});
  kplane(g,13,4,S({map:kpic(128,40,c=>{c.clearRect(0,0,128,40);['A','B','C','1','2'].forEach((s,i)=>ktxt(c,s,14+i*25,22,['#e63946','#2f6fdb','#3fae4a','#f6c435','#8e5bd6'][i],32));}),transparent:true,roughness:.3}),0,9,.3);
  kplane(g,5,7,kpm(64,90,c=>{c.fillStyle='#fffbe0';c.fillRect(0,0,64,90);ktxt(c,'SHOP',32,12,'#d94b3d',14);c.fillStyle='#555555';for(let i=0;i<5;i++)c.fillRect(8,26+i*12,36+i*3,2);}),-9,6,.25).rotation.z=.05;
  const weave=S({map:kpic(64,32,c=>{c.fillStyle='#c9a06a';c.fillRect(0,0,64,32);c.fillStyle='#a87d4a';for(let i=0;i<8;i++)for(let j=0;j<4;j++)if((i+j)%2)c.fillRect(i*8,j*8,8,8);},3,1),roughness:.9});
  kp(g,'cyl',weave,-3,36.3,-17.6,6,4.6,5);kp(g,'ball',km(0xc98a45,.8),-4,38.6,-17.6,4.2,1.7,1.8,0,.3);kp(g,'ball',km(0xd9a55a,.8),-2,38.9,-17,3.6,1.6,1.7,0,-.4);
  const box=labelBox(7,11,3,0,km(0xe0952a,.6),S({map:atex(A('labels.jpg')),roughness:.45}));box.position.set(8,39.5,-17);box.rotation.y=.2;g.add(box);}
// east counter, on the strip between the road and the wall: knife block, spoons in a jar, cookbooks, a cutting board, spice rack, oil, a coffee machine, a blender
function counterEast(){const y=TOP,wood=km(KC.wood,.55),dk=km(KC.dkwood,.6);
  { const g=kgrp(190,y,132,-PI/2);kbig(kp(g,'box',dk,0,4.5,0,8,9,6,-.25));for(let k=0;k<4;k++)kp(g,'cyl',km(KC.black,.4),-2.7+k*1.8,9.8,-1.4,.45,3.4,.45,-.25);}   // knife block
  { const x=190,z=146;kp(KD,'cyl',km(KC.blue,.3),x,y+3,z,3,6,3);kp(KD,'cyl',dk,x,y+5.9,z,2.7,.2,2.7);   // a jar of spoons and spatulas
    [[-1,0,-.2,.15,'spoon'],[1,0,.2,-.1,'spat'],[0,1,.12,.2,'ladle'],[0,-1,-.15,-.2,'whisk']].forEach(([dx,dz,rx,rz,k])=>{const g=kgrp(x+dx,y+3,z+dz);g.rotation.set(rx,0,rz);
      kp(g,'cyl',k==='ladle'||k==='whisk'?kmet(KC.steel):wood,0,5,0,.3,10,.3);
      if(k==='spoon')kp(g,'ball',wood,0,10.6,0,1.2,1.8,.5);else if(k==='spat')kp(g,'box',km(KC.black,.5),0,11,0,2.4,3,.3);
      else if(k==='ladle')kp(g,'ball',kmet(KC.steel),0,10.8,0,1.4);else kp(g,'ball',km(0xdddddd,.4,{wireframe:true}),0,11.2,0,1.3,2.4,1.3);});}
  [KC.red,KC.green,KC.yellow,KC.blue].forEach((col,k)=>kp(KD,'box',km(col,.6),189,y+4.5,156+k*2.3,7,9,2,k===3?-.3:0));   // cookbooks
  kbig(kp(KD,'box',tri('board',.05,{color:0xf0d8b8,rough:.6}),196.5,y+8,178,1,16,12,0,0,-.18));   // a cutting board leaning on the wall
  { const z0=128,len=42;for(const sy of [19,25.5])kp(KD,'box',wood,W-2.6,sy,z0+len/2,4.4,.6,len);for(const z of [z0,z0+len])kp(KD,'box',wood,W-2.6,22.5,z,4.4,8,.6);   // spice rack on the wall
    const jars=[],lids=[],cols=[0xc0392b,0xe0a030,0x5a8a3a,0x3a2a20,0xd8c8a0,0x9a4a2a];
    for(const sy of [19.3,25.8])for(let k=0;k<9;k++){const z=z0+2.5+k*4.6;jars.push([W-2.6,sy+1.5,z,0,1,3,1,cols[(k+(sy|0))%6]]);lids.push([W-2.6,sy+3.25,z,0,1.1,.5,1.1,[0x222222,0xc9cdd2,0xd94b3d][k%3]]);}
    kmany(KG.cyl,km(0xffffff,.3),jars);kmany(KG.cyl,km(0xfefefe,.3),lids);}
  { kp(KD,'cyl',km(0x2f5a1e,.1),190,y+4.5,-4,1.8,9,1.8);kp(KD,'cyl',km(0x2f5a1e,.1),190,y+10.5,-4,.6,3,.6);kp(KD,'cyl',km(KC.black,.4),190,y+12.3,-4,.7,.8,.7);   // olive oil
    kp(KD,'box',kpm(32,32,c=>{c.fillStyle='#f3ead8';c.fillRect(0,0,32,32);ktxt(c,'OIL',16,16,'#2f5a1e',12);}),188.3,y+4.5,-4,.1,3,2.4);
    for(const [x,z,col] of [[189,5,KC.wood],[192,8,KC.dkwood]]){kp(KD,'cyl',km(col,.5),x,y+3,z,1.2,6,1.2);kp(KD,'ball',km(col,.5),x,y+6.4,z,1.1);}}   // salt and pepper grinders
  { const x=187,z=17;kp(KD,new THREE.LatheGeometry([[0,0],[3,.2],[4.6,1.6],[5.2,3.4]].map(([a,b])=>new THREE.Vector2(a,b)),20),km(0xc9a06a,.9,{side:THREE.DoubleSide}),x,y,z,1);   // fruit basket
    [[0,0,KC.yellow],[2,1.4,KC.yellow],[-2,1,KC.red],[1,-2,KC.yellow],[-1.4,-1.8,KC.green]].forEach(([dx,dz,col],k)=>kp(KD,'ball',km(col,.4),x+dx,y+2.6+(k%2)*.6,z+dz,1.6,1.4,1.4));}
  { const x=142,z=8;kp(KD,'cyl',S({color:0xe8f4ff,roughness:.05,transparent:true,opacity:.3,depthWrite:false}),x,y+4,z,3.4,8,3.4);   // a cookie jar
    for(let k=0;k<6;k++)kp(KD,'cyl',km(0xb7793e,.8),x+kr2(1.2),y+.6+k*1.1,z+kr2(1.2),1.6,.5,1.6,kr2(.3));kp(KD,'cyl',km(KC.red,.4),x,y+8.3,z,3.6,.8,3.6);kp(KD,'ball',km(KC.red,.4),x,y+9.2,z,.9);}
  { const x=170,z=190;kbig(kp(KD,'box',km(KC.black,.25),x,y+7,z+1,10,14,8));kp(KD,'box',kmet(KC.steel),x,y+12.5,z-3.2,9,2,1.6);kp(KD,'box',kmet(KC.steel),x,y+.4,z-3.4,7,.8,3);   // coffee machine
    kp(KD,'cyl',km(KC.white,.2),x,y+2,z-3.6,1.2,2.4,1.2);kp(KD,'ball',kglow(0x6fe36f,1.5),x+3.6,y+10.4,z-3.1,.35);}
  { const x=183,z=190;kp(KD,'box',km(KC.white,.3),x,y+2,z,6,4,6);kp(KD,'cyl',S({color:0xdff0ff,roughness:.05,transparent:true,opacity:.35,depthWrite:false}),x,y+9,z,2.8,10,2.8);   // blender
    kp(KD,'cyl',km(KC.black,.4),x,y+14.4,z,3,.8,3);kp(KD,'cyl',km(0xd94b6a,.5),x,y+6,z,2.3,4,2.3);for(let k=0;k<3;k++)kp(KD,'box',km(0x888888,.4),x-1.6+k*1.6,y+1.6,z-3.05,.9,.9,.2);}
  // a tea towel hanging on the oven door handle
  kp(KD,'box',S({map:kpic(32,64,c=>{c.fillStyle='#ffffff';c.fillRect(0,0,32,64);c.fillStyle='#d94b3d';for(let k=0;k<4;k++)c.fillRect(0,6+k*16,32,5);}),roughness:.95}),EAST.x0-1.8,6.2,50,.7,8.6,6);}
// north counter, behind and in front of the road: flour/sugar/coffee tins, a microwave with a glowing clock, paper towels, a dish rack, bread, lemons
function counterNorth(){const y=TOP;
  ['FLOUR','SUGAR','COFFEE'].forEach((s,k)=>{const x=-95+k*8,h=12-k*2,lab=kpm(128,64,c=>{c.fillStyle='#f3ead8';c.fillRect(0,0,128,64);c.fillStyle='#3b6fc4';c.fillRect(0,42,128,6);ktxt(c,s,64,24,'#3b6fc4',20);});
    const m=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.4,h,24),[lab,km(KC.cream,.3),km(KC.cream,.3)]);m.position.set(x,y+h/2,188);m.castShadow=true;KD.add(m);
    kp(KD,'cyl',km(KC.wood,.6),x,y+h+.5,188,3.6,1,3.6);kp(KD,'ball',km(KC.wood,.6),x,y+h+1.4,188,.9);});
  kp(KD,new THREE.CircleGeometry(3.5,20).rotateX(-PI/2),km(0xfafafa,.95),-98,y+.06,179,1);   // spilled flour
  { const x=-61,z=188;kbig(kp(KD,'box',km(KC.white,.3),x,y+6,z,22,12,14));kp(KD,'box',km(0x15171a,.15),x-3,y+6,z-7.05,15,9,.2);kp(KD,'box',kmet(KC.steel),x+4.6,y+6,z-7.2,.6,8,.4);   // microwave
    micro=kpic(128,48,drawMicro);kplane(KD,4.4,1.7,S({map:micro,emissive:0xffffff,emissiveMap:micro,roughness:.3}),x+8,y+9,z-7.15).rotation.y=PI;
    for(let k=0;k<6;k++)kp(KD,'box',km(0x888888,.4),x+7+(k%2)*2,y+6.2-Math.floor(k/2)*1.4,z-7.1,1.4,.8,.2);}
  { const x=22,z=190;kp(KD,'cyl',kmet(KC.steel),x,y+.25,z,2.5,.5,2.5);kp(KD,'cyl',kmet(KC.steel),x,y+6.5,z,.3,12,.3);kp(KD,'cyl',km(0xfbfbf6,.9),x,y+6.4,z,2.6,11,2.6);}   // paper towels
  { const x=73,z=188;kp(KD,'box',kmet(KC.steel),x,y+.4,z,20,.8,10);for(const s of [-1,1])kp(KD,'box',kmet(KC.steel),x,y+3,z+s*3.4,20,.3,.3);   // dish rack with plates and cups
    for(let k=0;k<7;k++){const px=x-7.5+k*2.3;kp(KD,'cyl',km(k%3?KC.white:0x9fc7e8,.2),px,y+5.2,z,4.2,.35,4.2,0,0,PI/2);for(const s of [-1,1])kp(KD,'cyl',kmet(KC.steel),px+1.15,y+2.5,z+s*3.4,.12,4,.12);}
    for(const [cx,col] of [[x+8,KC.red],[x+5,KC.yellow]])kp(KD,'cyl',km(col,.3),cx,y+2.3,z+3,1.3,3,1.1);}
  { const x=124,z=186;kp(KD,'box',km(KC.wood,.55),x,y+.4,z,16,.8,10);kbig(kp(KD,'ball',km(0xc98a45,.8),x-1,y+3,z,5.5,2.6,3.2));   // bread on a board
    for(let k=0;k<3;k++)kp(KD,'box',km(0x8a5528,.9),x-4+k*3,y+5.4,z,.4,.3,4.4,0,0,.2);for(let k=0;k<2;k++)kp(KD,'box',km(0xf0d9a8,.9),x+6.2+k*.7,y+2.4,z+1,.5,3.6,4.2,0,0,-.3-k*.2);
    kp(KD,'box',kmet(KC.steel),x+2,y+1,z-4,10,.2,1.4);kp(KD,'box',km(KC.black,.5),x-5,y+1.1,z-4,4,.6,1.2);}
  { const x=95,z=122;kp(KD,new THREE.LatheGeometry([[0,0],[2.6,.2],[4.4,1.6],[5,3]].map(([a,b])=>new THREE.Vector2(a,b)),20),km(KC.white,.25,{side:THREE.DoubleSide}),x,y,z,1);   // a bowl of lemons
    for(let k=0;k<5;k++)kp(KD,'ball',km(KC.yellow,.45),x+Math.cos(k*1.3)*1.8,y+2.2+(k===4?1.3:0),z+Math.sin(k*1.3)*1.8,1.6,1.3,1.3,0,k);
    kp(KD,'cyl',km(KC.white,.3),115,y+2,121,.9,4,.9);kp(KD,'cyl',km(KC.black,.3),118,y+2,123,.9,4,.9);kp(KD,'ball',kmet(KC.steel),115,y+4.1,121,.9);kp(KD,'ball',kmet(KC.steel),118,y+4.1,123,.9);}}   // salt and pepper
// the window over the sink: a red checked valance and side curtains, and three pots of herbs on the sill
function windowDressing(){const gm=S({map:gingham('#d94b3d'),roughness:.9,side:THREE.DoubleSide}),z=W-2.8;
  kp(KD,'cyl',kmet(KC.steel),49,44.6,z,.3,52,.3,0,0,PI/2);kp(KD,wavy(50,4.4,.45,.9),gm,49,42,z,1,1,1,0,PI,0);
  for(const x of [28,70])kp(KD,wavy(5,17,.45,1.6),gm,x,33.5,z,1,1,1,0,PI,0);
  const sill=TOP+8-1.4+.4,pz=W-3.6;
  [[41,'basil'],[49,'rosemary'],[57,'chives']].forEach(([x,k])=>{kp(KD,'cyl',km(0xc0603a,.8),x,sill+1.5,pz,1.5,3,1.5);kp(KD,'cyl',km(0x4a2e1a,.9),x,sill+2.95,pz,1.35,.1,1.35);
    kp(KD,'box',km(KC.white,.5),x+.8,sill+3.6,pz-.9,.8,.6,.1);const lf=km(k==='chives'?0x6fbf3a:KC.leaf,.7);
    if(k==='basil')for(let i=0;i<8;i++)kp(KD,'ball',lf,x+kr2(1.3),sill+4+kr()*2.2,pz+kr2(1.1),.9,.35,.65,kr(),kr()*TAU,0);
    else if(k==='rosemary')for(let i=0;i<7;i++)kp(KD,'cyl',km(0x3e6b3a,.8),x+kr2(.8),sill+5.4,pz+kr2(.8),.15,4.6,.15,kr2(.25),0,kr2(.25));
    else{for(let i=0;i<9;i++)kp(KD,'cyl',lf,x+kr2(.8),sill+6,pz+kr2(.8),.12,6,.12,kr2(.15),0,kr2(.15));kp(KD,'ball',km(0xb07acc,.6),x+.3,sill+9.2,pz,.6);}});}
// the south wall (you drive straight at it): pantry shelves full of food, pots and pans on a rail, a calendar, a drawing, a fruit painting
function southWall(){const wood=km(KC.wood,.55),lab=S({map:atex(A('labels.jpg')),roughness:.45}),lid=km(KC.steel,.35),z=-W+4;
  for(const sy of [8,21,34])kp(KD,'box',wood,-140,sy,-W+4,80,1,8);for(const x of [-180.5,-99.5])kp(KD,'box',wood,x,21.5,-W+4,1,28,8);
  // bottom shelf: cans, pasta jars, a bag of rice
  [-176,-171.5,-167,-160,-154].forEach((x,k)=>{const big=k>=3,c=labelCan(big?3:2.2,big?7:5.6,big?3:2,lab,lid);c.position.set(x,8.5+(big?3.5:2.8),z);c.rotation.y=-PI/2+kr2(.3);KD.add(c);});
  for(const x of [-146,-138]){kp(KD,'cyl',S({color:0xe8f4ff,roughness:.05,transparent:true,opacity:.3,depthWrite:false}),x,8.5+5,z,2.8,10,2.8);kp(KD,'cyl',km(0xf2c870,.8),x,8.5+4,z,2.5,7.6,2.5);kp(KD,'cyl',km(KC.red,.4),x,8.5+10.3,z,3,.6,3);}
  kp(KD,'box',kpm(64,64,c=>{c.fillStyle='#f6f1e4';c.fillRect(0,0,64,64);ktxt(c,'RICE',32,30,'#d94b3d',18);c.fillStyle='#5a9e45';c.fillRect(0,48,64,8);}),-124,8.5+5,z,9,10,4,0,.1);
  kp(KD,'box',kpm(64,64,c=>{c.fillStyle='#ffd23f';c.fillRect(0,0,64,64);ktxt(c,'PASTA',32,30,'#3b6fc4',15);}),-111,8.5+4,z,7,8,3,0,-.15);
  // middle shelf: cereal boxes
  [[-174,0,0xe0952a],[-166,0,0xe0952a],[-150,1,0x3b6fc4],[-126,0,0xe0952a]].forEach(([x,cell,col])=>{const b=labelBox(6,10,3,cell,km(col,.6),lab);b.position.set(x,21.5+5,z);b.rotation.y=kr2(.12);KD.add(b);});
  [['OATY O\'s','#5a9e45',-158],['CHOCO','#6b3a20',-140],['HONEY POPS','#e8a020',-117]].forEach(([s,col,x])=>kp(KD,'box',kpm(64,96,c=>{c.fillStyle=col;c.fillRect(0,0,64,96);c.fillStyle='#ffffff';c.fillRect(4,30,56,26);ktxt(c,s,32,43,col,s.length>6?9:13);kcirc(c,32,76,10,'#f2c14e');}),x,21.5+5,z,6,10,3,0,kr2(.12)));
  // top shelf: honey, cookie tin, bottles, a plant with long leaves hanging down
  kp(KD,'cyl',km(0xd98c1c,.15),-174,34.5+3,z,2.4,6,2.4);kp(KD,'cyl',km(KC.yellow,.5),-174,34.5+6.3,z,2.5,.6,2.5);
  kp(KD,'cyl',kpm(128,32,c=>{c.fillStyle='#d94b3d';c.fillRect(0,0,128,32);for(let k=0;k<8;k++)kcirc(c,8+k*16,16,5,'#f2c14e');}),-162,34.5+2.5,z,3.6,5,3.6);
  for(const [x,col,h] of [[-150,0x2f5a1e,11],[-146,0x6a1a2a,10]]){kp(KD,'cyl',km(col,.1),x,34.5+h/2,z,1.4,h,1.4);kp(KD,'cyl',km(KC.black,.4),x,34.5+h+.4,z,.5,.8,.5);}
  { const x=-118;kp(KD,'cyl',km(0xc0603a,.8),x,34.5+2.5,z,3,5,3);for(let k=0;k<7;k++){const a=k/7*TAU,pts=[];for(let t=0;t<=6;t++)pts.push(new THREE.Vector3(x+Math.cos(a)*(2+t*.8),34.5+5-t*t*.5,z+Math.sin(a)*(1.5+t*.3)));
      kp(KD,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),10,.35,4,false),km(KC.leaf,.7),0,0,0,1);}}
  // pots and pans hanging on a rail
  kp(KD,'cyl',kmet(KC.steel),-65,36,-W+1.4,.35,60,.35,0,0,PI/2);for(const x of [-95,-35])kp(KD,'box',kmet(KC.steel),x,36,-W+.7,.8,.8,1.6);
  const hook=(x,len)=>kp(KD,'cyl',kmet(KC.steel),x,36-len/2,-W+1.4,.12,len,.12),pan=km(0x2a2a2c,.35,{metalness:.5});
  hook(-88,2);kp(KD,'box',km(KC.black,.5),-88,30.5,-W+1.4,.9,8,.4);kbig(kp(KD,'cyl',pan,-88,22.5,-W+1.7,5.5,.8,5.5,PI/2));
  hook(-74,2.6);kp(KD,new THREE.TorusGeometry(1.2,.25,6,14),kmet(KC.copper),-74,32.6,-W+1.4,1);kbig(kp(KD,'cyl',kmet(KC.copper),-74,27.6,-W+4.4,4,5,4));kp(KD,'cyl',kmet(KC.copper),-74,30.2,-W+4.4,4.3,.3,4.3);
  hook(-62,2);kp(KD,'box',km(KC.black,.5),-62,31,-W+1.4,.8,6.5,.4);kp(KD,'cyl',pan,-62,24.2,-W+1.7,3.8,.6,3.8,PI/2);
  hook(-54,1);kp(KD,'cyl',kmet(KC.steel),-54,29,-W+1.4,.3,12,.3);kp(KD,new THREE.SphereGeometry(1.8,14,8,0,TAU,PI/2,PI/2),kmet(KC.steel),-54,23.4,-W+1.8,1,1,1,-PI/2);
  hook(-48,1);kp(KD,'cyl',km(KC.wood,.55),-48,30,-W+1.4,.3,10,.3);kp(KD,'box',km(KC.black,.5),-48,23.4,-W+1.4,3,4,.3);
  hook(-42,1);kp(KD,'cyl',kmet(KC.steel),-42,32,-W+1.4,.3,6,.3);kp(KD,'ball',km(0xdddddd,.4,{wireframe:true}),-42,26.5,-W+1.4,1.6,3,1.6);
  // a calendar, a child's drawing taped up, a fruit painting
  kplane(KD,12,17,kpm(128,180,c=>KDRAW.calendar(c,128,180),{roughness:.8}),6,27,-W+.4);kp(KD,'ball',kmet(KC.steel),6,36,-W+.5,.4);
  kplane(KD,10,8,kpm(128,104,c=>KDRAW.sun(c,128,104),{roughness:.85}),30,22,-W+.4).rotation.z=-.07;for(const s of [-1,1])kp(KD,'box',km(0xf4f0d0,.6),30+s*4.6,25.6+s*.3,-W+.5,2.4,.8,.05,0,0,-.6*s);
  kp(KD,'box',km(KC.dkwood,.6),80,31,-W+.5,22,16,.8);kplane(KD,19,13,kpm(192,130,c=>KDRAW.fruit(c,192,130),{roughness:.7}),80,31,-W+1);}
// the west wall: an apron and an oven glove on hooks, a light switch by the door, a mouse hole with cheese
function westWall(){
  { const g=kwall('W',95,30);kp(g,'box',km(KC.wood,.55),0,0,.4,14,1.6,.8);for(const x of [-4,4])kp(g,'cyl',kmet(KC.steel),x,0,1.2,.3,1.6,.3,PI/2);
    kplane(g,11,17,S({map:kpic(96,150,c=>KDRAW.apron(c,96,150)),transparent:true,roughness:.9,side:THREE.DoubleSide}),-4,-8.4,1.3);
    kp(g,'ball',km(KC.blue,.95),4,-4,1.5,2.2,3.6,1);kp(g,'ball',km(KC.blue,.95),5.8,-2.6,1.5,.9,1.6,.8,0,0,-.5);}
  { const g=kwall('W',80,22);kp(g,'box',km(KC.white,.4),0,0,.2,2.4,3.6,.4);kp(g,'box',km(0xe8e4dc,.4),0,.4,.5,.7,1.2,.4,-.3);}
  { const g=kwall('W',-60,0);kp(g,new THREE.CircleGeometry(2.6,16,0,PI),km(0x0b0b0b,.95),0,0,.85,1);
    kp(KD,new THREE.CylinderGeometry(2.6,2.6,1.8,4,1,false,0,1),km(0xf2c14e,.6),-195,.9,-56,1,1,1,0,2.2,0);}}
// the table: a checked tablecloth, breakfast for four, a teapot, milk, bread; pet bowls on the floor
function tableSet(){const cx=-5,cz=-10,TW=62,TD=34,TY=13.4,cloth=S({map:gingham('#3b6fc4'),roughness:.9,side:THREE.DoubleSide});
  kp(KD,'box',cloth,cx,TY+.12,cz,TW+4,.25,TD+4);
  for(const s of [-1,1]){kp(KD,wavy(TW+4,5,.25,1.2),cloth,cx,TY-2.4,cz+s*(TD/2+2),1);kp(KD,wavy(TD+4,5,.25,1.2),cloth,cx+s*(TW/2+2),TY-2.4,cz,1,1,1,0,PI/2,0);}
  const ty=TY+.26;
  [[-21,-22,0],[11,-22,1],[-21,2,2],[11,2,3]].forEach(([px,pz,k])=>{const side=pz<cz?-1:1;kp(KD,'cyl',km(KC.white,.2),px,ty+.15,pz,3.4,.3,3.4);
    kp(KD,'box',kmet(KC.steel),px-4.4,ty+.08,pz,.4,.15,4.6);kp(KD,'box',kmet(KC.steel),px+4.4,ty+.08,pz,.4,.15,5);
    kp(KD,'cyl',km([KC.red,KC.teal,KC.yellow,KC.purple][k],.3),px+5,ty+1.3,pz-side*3.6,1.2,2.6,1.2);
    if(k===0)for(let q=0;q<3;q++)kp(KD,'cyl',km(0xd9a055,.8),px,ty+.55+q*.45,pz,2.4-q*.1,.42,2.4-q*.1);      // pancakes
    else if(k===1){kp(KD,'ball',km(0xfdfdf8,.4),px,ty+.4,pz,2,.2,1.7);kp(KD,'ball',km(0xf5b21a,.3),px+.3,ty+.55,pz,.8,.45,.8);}   // a fried egg
    else if(k===2)kp(KD,'box',km(0xd9a055,.9),px,ty+.45,pz,3,.4,3,0,.4);      // toast
    else{kp(KD,new THREE.LatheGeometry([[0,0],[1.4,.1],[2.4,1],[2.6,1.8]].map(([a,b])=>new THREE.Vector2(a,b)),18),km(KC.white,.25,{side:THREE.DoubleSide}),px,ty+.3,pz,1);   // cereal bowl
      kp(KD,'cyl',km(0xe8c070,.8),px,ty+1.7,pz,2.3,.15,2.3);kp(KD,'box',kmet(KC.steel),px+1.4,ty+2.2,pz,.3,.2,4,.3,.5);}});
  { const x=-10,z=-14;kp(KD,'ball',km(KC.teal,.25),x,ty+2.6,z,3,2.6,3).castShadow=true;kp(KD,'cone',km(KC.teal,.25),x+3.6,ty+3.4,z,.7,3.6,.7,0,0,-1);   // teapot
    kp(KD,new THREE.TorusGeometry(1.6,.35,8,16),km(KC.teal,.25),x-3.3,ty+2.8,z,1);kp(KD,'ball',km(KC.teal,.25),x,ty+5,z,1.6,.6,1.6);kp(KD,'ball',km(KC.white,.3),x,ty+5.6,z,.5);}
  kp(KD,'cyl',S({color:0xe8f4ff,roughness:.05,transparent:true,opacity:.3,depthWrite:false}),14,ty+2.1,-4,1.3,4.2,1.3);kp(KD,'cyl',km(0xfafafa,.3),14,ty+1.7,-4,1.15,3.3,1.15);   // milk
  for(const [x,col] of [[-3,KC.white],[-1,KC.black]]){kp(KD,'cyl',km(col,.3),x,ty+1.4,-1,.6,2.8,.6);kp(KD,'ball',kmet(KC.steel),x,ty+2.9,-1,.6);}   // salt and pepper
  kp(KD,'box',km(KC.wood,.55),21,ty+.3,-12,11,.6,7);kp(KD,'ball',km(0xc98a45,.8),20,ty+2.2,-12,4.2,2,2.4);for(let k=0;k<2;k++)kp(KD,'box',km(0xf0d9a8,.9),24.6+k*.8,ty+1.8,-12,.4,2.8,3.4,0,0,-.2);
  for(const [x,col,food] of [[46,KC.red,0x8a5528],[52,KC.blue,0x9fd0ff]]){kp(KD,'cyl',km(col,.35),x,.6,-30,2.6,1.2,2.2);kp(KD,'cyl',km(food,.5),x,1.15,-30,2,.1,1.7);}}   // pet bowls (food and water)
// on the floor: a rug, bins, a mop and bucket, a broom, a shopping bag, a basket of onions, a step stool
function floorThings(){
  kp(KD,new THREE.PlaneGeometry(112,74).rotateX(-PI/2),kpm(256,170,c=>KDRAW.rug(c,256,170),{roughness:1}),-5,.07,-10,1);
  { const x=175,z=-185;kbig(kp(KD,'cyl',kmet(KC.steel),x,9,z,7,18,7));kp(KD,'cyl',kmet(KC.steel),x,18.4,z,7.2,.8,7.2);kp(KD,'box',km(KC.black,.5),x,.5,z+7.6,3,1,3);ksolid(x,z,8);   // pedal bin
    kbig(kp(KD,'box',S({map:kpic(64,64,c=>KDRAW.recycle(c,64,64)),roughness:.5}),154,7,-190,12,14,10));kp(KD,'box',km(0x2f6fb4,.5),154,14.3,-190,12.6,.8,10.6);ksolid(154,-190,8);}
  { const x=-188,z=-186;kp(KD,new THREE.CylinderGeometry(5,4,7,20,1,true),km(KC.yellow,.4,{side:THREE.DoubleSide}),x,3.5,z,1);kp(KD,'cyl',km(KC.yellow,.4),x,.2,z,4,.4,4);   // mop and bucket
    kp(KD,'cyl',km(0x7fb8e8,.1),x,5,z,4.6,.2,4.6);kp(KD,new THREE.TorusGeometry(5,.25,6,20,PI),kmet(KC.steel),x,7,z,1,1,1,0,.5,0);
    const a=.26,b=-.25;kp(KD,'cyl',km(KC.blue,.5),x-5,22,z-5,.45,42,.45,b,0,a);kp(KD,'ball',km(0xeeeeea,1),x-.3,4.5,z+.2,3.2,2.2,3.2);ksolid(x,z,6);}
  { const x=-193,z=184;kp(KD,'cyl',km(KC.red,.5),x-2,22,z+3,.4,42,.4,.12,0,.1);kp(KD,'box',km(0xd8b25a,.9),x+.1,2.6,z,9,4.6,3,0,.3,0);   // broom and dustpan
    kp(KD,'box',km(KC.green,.4),x+10,.3,z-4,7,.4,6,0,.4);kp(KD,'box',km(KC.green,.4),x+10,1.2,z-6.6,7,2,.4,0,.4);ksolid(x,z,5);}
  { const x=-188,z=98;kbig(kp(KD,'box',km(0xc9a06a,.95),x,6,z,7,12,10));kp(KD,'cyl',km(0xd9a055,.8),x+.5,12,z-2,1,10,1,.35,0,.1);   // shopping bag: bread, a leek, an apple
    kp(KD,'cyl',km(0xeef5e0,.6),x-.5,12.5,z+2,.9,8,.9,-.25);kp(KD,'cone',km(KC.leaf,.7),x-.5,18,z+3.3,1.2,4,1.2,-.25);kp(KD,'ball',km(KC.red,.35),x+6,1.6,z+6,1.6);ksolid(x,z,7);}
  { const x=125,z=60,weave=S({map:kpic(64,32,c=>{c.fillStyle='#b98a5a';c.fillRect(0,0,64,32);c.fillStyle='#8a6038';for(let i=0;i<8;i++)for(let j=0;j<4;j++)if((i+j)%2)c.fillRect(i*8,j*8,8,8);},4,1),roughness:.9});   // basket of onions
    kp(KD,'cyl',weave,x,2.5,z,6,5,6);for(let k=0;k<7;k++){const a=k/7*TAU;kp(KD,'ball',km(k%3?0xc9873f:0x7a2e5a,.6),x+Math.cos(a)*(k?3:0),5+(k?0:1),z+Math.sin(a)*(k?3:0),2,1.8,2);}
    kp(KD,'cone',km(0xc9873f,.6),x,8,z,.5,1.4,.5);ksolid(x,z,7);}
  { const x=110,z=103;kbig(kp(KD,'box',km(KC.white,.4),x,3,z,14,6,12));kp(KD,'box',km(KC.white,.4),x,8,z+3,14,4,6);kp(KD,'box',km(0x9ad0c0,.8),x,10.1,z+3,13,.2,5);ksolid(x,z,8);}   // step stool
  // a bunch of grapes that fell off the table (three of them roll around: see addClutterMovers)
  { const x=-52,z=30;for(let k=0;k<14;k++)kp(KD,'ball',km(KC.purple,.25),x+kr2(2),1.2+Math.floor(k/5)*1.6,z+kr2(1.6)+Math.floor(k/5)*.8,1.2);kp(KD,'cyl',km(0x6e5a2c,.8),x,5.2,z+2.6,.2,2.4,.2,.6);}}
// pendant lamps hanging over the north counter
function ceilingLamps(){for(const x of [-60,-10,100]){const z=150;kp(KD,'cyl',km(KC.black,.5),x,CEIL-3,z,.15,6,.15);
  kp(KD,new THREE.ConeGeometry(4.2,4,24,1,true),km(KC.teal,.35,{side:THREE.DoubleSide}),x,CEIL-7.6,z,1);kp(KD,'ball',kglow(0xfff2d0,1.8),x,CEIL-9.2,z,1.3);}}
// tiny things: crumbs by the toaster and on the bread board, sugar cubes, cereal rings on the counter, peas on the floor
function crumbsAndPeas(){
  const crumbs=[],cc=[0xd9a066,0xb7793e,0xe8c08a];
  for(let k=0;k<70&&crumbs.length<40;k++){const x=180+kr()*16,z=100+kr()*26;if(x>180&&x<192&&z>103&&z<121)continue;crumbs.push([x,TOP+.18,z,kr()*TAU,.3+kr()*.4,.25,.3+kr()*.4,cc[k%3]]);}
  for(let k=0;k<20;k++)crumbs.push([21+kr2(6),13.4+.6,-12+kr2(4),kr()*TAU,.25+kr()*.3,.2,.25+kr()*.3,cc[k%3]]);
  kmany(KG.box,km(0xffffff,.8),crumbs);
  const cubes=[];for(let k=0;k<8;k++)cubes.push([-84+kr2(4),TOP+.6+(k===7?1.2:0),179+kr2(1.5),kr()*TAU,1.2,1.2,1.2]);kmany(KG.box,km(0xfdfdfb,.7),cubes);
  const rings=[];for(let k=0;k<14;k++)rings.push([-31+kr2(8),TOP+.3,178+kr2(2.5),kr()*TAU,1,1,1,null,kr2(.3)]);kmany(new THREE.TorusGeometry(.55,.28,8,14).rotateX(PI/2),km(0xd99a42,.8),rings);
  const peas=[],dT=distToTrack;for(let k=0;k<200&&peas.length<60;k++){const a=kr()*TAU,d=Math.pow(kr(),.6)*10,x=62+Math.cos(a)*d*1.4,z=-122+Math.sin(a)*d;if(dT(x,z)<12)continue;peas.push([x,.65,z,0,.65,.65,.65]);}
  kmany(KG.ball,km(0x6fbf3a,.4),peas);
  kp(KD,new THREE.LatheGeometry([[0,0],[1.6,.1],[3,1.2],[3.4,2.4]].map(([a,b])=>new THREE.Vector2(a,b)),18),km(KC.white,.25,{side:THREE.DoubleSide}),76,3.4,-116,1,1,1,0,.4,1.75);ksolid(76,-116,4);}   // the spilled pea bowl
// moving clutter: popping toast, a sleeping cat that breathes, a bouncing pea, rolling grapes, a robot vacuum
function addClutterMovers(){
  const tm=S({color:0xc98a45,roughness:.9});toast=[-3,3].map((dz,k)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(1.8,4.2,6.8),tm);m.position.set(186,TOP+5.6,112+dz);m.castShadow=true;m.userData.ph=k*.12;world.add(m);return m;});
  { cat=new THREE.Group();cat.position.set(32,8.55,-10);cat.rotation.y=.4;world.add(cat);   // a ginger cat asleep on a chair
    const fur=S({color:0xe39b4f,roughness:.95}),lt=S({color:0xf6e3c8,roughness:.95}),dk=S({color:0x3a2a20,roughness:.6}),ball=new THREE.SphereGeometry(1,18,12),add=(mat,x,y,z,sx,sy,sz,rz=0)=>{const m=new THREE.Mesh(ball,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.z=rz;m.castShadow=true;cat.add(m);return m;};
    const body=add(fur,0,1.8,0,3.6,2,2.8);cat.userData.body=body;add(lt,-.6,1.4,1.9,2.2,1.3,1);
    const head=new THREE.Group();head.position.set(-3.4,1.7,1.4);cat.add(head);cat.userData.head=head;const hb=(m,x,y,z,s,sy=s,sz=s)=>{const q=new THREE.Mesh(ball,m);q.position.set(x,y,z);q.scale.set(s,sy,sz);head.add(q);};
    hb(fur,0,0,0,1.8,1.6,1.7);hb(lt,-1.3,-.4,.3,.8,.6,.8);hb(dk,-1.9,-.15,.3,.2);for(const s of [-1,1]){hb(dk,-1.5,.3,.3+s*.7,.12,.12,.4);const e=new THREE.Mesh(new THREE.ConeGeometry(.6,1.2,4),fur);e.position.set(-.2,1.5,s*.9);e.rotation.x=s*.3;head.add(e);}
    for(let k=0;k<3;k++)add(S({color:0xc4762f,roughness:.95}),.4+k*1.2,3.5,0,.35,.25,2.4);
    const tail=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(3.2,1,0),new THREE.Vector3(3.6,.6,2.4),new THREE.Vector3(1,.5,3.4),new THREE.Vector3(-2,.6,3.4)]),20,.55,8,false),fur);tail.castShadow=true;cat.add(tail);
    colliders.push({x:32,z:-10,r:7});}
  pea=new THREE.Mesh(new THREE.SphereGeometry(.7,12,8),S({color:0x6fbf3a,roughness:.4}));pea.castShadow=true;world.add(pea);   // one pea that will not stop bouncing
  const gm=S({color:0x6d3b8c,roughness:.25});grapes=[0,1,2].map(()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(1.2,14,10),gm);m.castShadow=true;world.add(m);return m;});
  { vac=new THREE.Group();world.add(vac);const add=(geo,mat,y)=>{const m=new THREE.Mesh(geo,mat);m.position.y=y;vac.add(m);return m;};   // a robot vacuum cleaning round the middle of the floor
    add(new THREE.CylinderGeometry(4.5,4.5,1.4,32),S({color:0x2b2d31,roughness:.4}),.9).castShadow=true;add(new THREE.CylinderGeometry(3.6,3.6,.2,32),S({color:0x9aa0a8,roughness:.3,metalness:.5}),1.7);
    const led=add(new THREE.SphereGeometry(.45,10,8),S({color:0x58ff8a,emissive:0x58ff8a,emissiveIntensity:2}),1.8);led.position.z=2.6;vac.userData.led=led;
    const br=add(new THREE.CylinderGeometry(1.2,1.2,.3,8),S({color:0xaaaaaa,roughness:.8}),.25);br.position.set(2.8,.25,2.4);vac.userData.brush=br;}}
function tickClutter(dt){
  for(const m of toast){const p=(T0+3+m.userData.ph)%9;let e=0;   // toast: down for 5 s, pops up, wobbles, goes back down
    if(p>=5&&p<7.5){const q=p-5;e=q<.2?q/.2*1.2:1+.2*Math.cos((q-.2)*14)*Math.exp(-(q-.2)*5);}else if(p>=7.5)e=Math.max(0,1-(p-7.5)/.6);m.position.y=TOP+5.6+4.5*e;}
  if(cat){cat.userData.body.scale.y=2+.09*Math.sin(T0*1.8);cat.userData.head.rotation.z=.05*Math.sin(T0*1.8);}
  if(pea)pea.position.set(45+22*Math.sin(T0*.25),.7+5*Math.abs(Math.sin(T0*2.6)),-126);
  grapes.forEach((g,k)=>{const a=T0*.35+k*.6;g.position.set(-60+Math.cos(a)*(7+k),1.2,40+Math.sin(a)*(7+k));g.rotation.x=a*6;});
  if(vac){const a=T0*.12;vac.position.set(70+22*Math.cos(a),0,40+22*Math.sin(a));vac.rotation.y=Math.atan2(-Math.sin(a),Math.cos(a));vac.userData.brush.rotation.y+=dt*12;
    vac.userData.led.material.emissiveIntensity=(T0%1.2)<.6?2.2:.4;}
  if(micro&&(microT-=dt)<0){microT=15;const c=micro.image&&micro.image.getContext&&micro.image.getContext('2d');if(c){drawMicro(c);micro.needsUpdate=true;}}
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
  steam=steam.map(([x,y,z])=>{const g=[];for(let k=0;k<6;k++){const s=new THREE.Sprite(sm);s.position.set(x,y+k*1.8,z);s.scale.setScalar(2+k);s.userData.k=k/6;world.add(s);g.push(s);}return {g,x,y,z};});
  try{addClutterMovers();}catch(e){console.error('kitchen decor',e);}}
let T0=0;
function tick(dt){T0+=dt;
  if(fan)fan.rotation.y+=dt*1.4;
  if(clockH){const d=new Date(),h=(d.getHours()%12+d.getMinutes()/60)/12*TAU,m=(d.getMinutes()+d.getSeconds()/60)/60*TAU;clockH.rotation.z=-h;clockM.rotation.z=-m;}
  if(drip){drip.position.y-=dt*(8+((T0*3)%1)*30);if(drip.position.y<TOP-SINK.depth+.5)drip.position.y=TOP+18.6;}
  for(const s of steam)for(const p of s.g){p.userData.k=(p.userData.k+dt*.25)%1;const k=p.userData.k;p.position.set(s.x-k*2,s.y+k*11,s.z+Math.sin(T0+k*6)*.8);p.scale.setScalar(2+k*7);p.material.opacity=.35*(1-k);}
  // burners: blue gas flames (the game flashes the burner yellow just before it fires: show that as light blue)
  for(const h of flames){const warn=h.glow.material.color.getHex()===0xffe08a;h.glow.material.color.setHex(warn?0x9fd0ff:0x2f6fff);}
  tickClutter(dt);
}
})();
