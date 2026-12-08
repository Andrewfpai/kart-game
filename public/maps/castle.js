// Castle Siege: a walled medieval town, a moat, a lifting drawbridge (jump the gap when it is up) or a ford through the moat,
// the gatehouse, the keep and the bailey. Pictures in assets/castle (Poly Haven, CC0) plus drawn banners and a flame.
(()=>{
const RECT={x0:-40,x1:75,z0:0,z1:95};          // the curtain wall (outer faces)
const MO=[6,18],WATER_Y=-0.9,BED=-2.8;          // the moat: from 6 m to 18 m outside the walls
const rectD=(x,z)=>{const dx=Math.max(RECT.x0-x,0,x-RECT.x1),dz=Math.max(RECT.z0-z,0,z-RECT.z1);return Math.hypot(dx,dz);};
const inRect=(x,z,m=0)=>x>RECT.x0-m&&x<RECT.x1+m&&z>RECT.z0-m&&z<RECT.z1+m;
const DB={};   // drawbridge state

KART_MAPS.push({
  id:'castle',name:'Castle Siege',tag:'Drawbridge',seed:271,
  desc:'Race through a walled medieval town into the castle. The drawbridge lifts on a timer: jump the moat at full speed, or splash through the ford.',
  ctrl:[[-120,-150],[-40,-152],[40,-150],[105,-142],[150,-115],[165,-65],[162,-15],[146,20],[118,38],[85,40],[50,39],[18,35],[-10,36],[-26,52],[-25,76],[-12,98],[-10,120],[-30,146],[-70,157],[-115,148],[-150,115],[-162,65],[-160,0],[-158,-60],[-150,-115]],
  forks:[{a:[162,-15],b:[18,35],hw:6,split:85,merge:60,routes:[
    {name:'Drawbridge',off:0,weight:1.2,h:[[.513,0],[.565,2.2,'lin'],[.70,2.2],[.745,0,'lin']],gaps:[[.566,.637]]},
    {name:'Moat ford',off:-22,weight:1,h:[[.49,0],[.55,-1.4,'lin'],[.65,-1.4],[.70,0,'lin']]}]}],
  noPosts:true,noStand:true,noKerbs:true,noFence:true,
  song:[122,2,0],
  sky:0xa9c4dc,hemi:[0xffffff,0x5a6a3a],sun:0xfff0d8,ground:['#6f9a4a','#689244'],asphalt:'#6a6862',roof:0x8a3a2a,
  scenery:{kind:'none'},back:{kind:'none'},
  real:{sky:'castle/sky',sun:[.772,.52,.569],fog:0xb9bbb6,fogFar:1100,exp:1.42,light:[.75,2.0],sunC:0xffe8cc,hemiG:0x5d6c40,bloom:.4,
    ground:'none',road:{tex:'castle/road',color:0xbab4aa,roughMap:true},scenery:'none'},
  build(def){buildCastle(def);},
  frame(dt){if(DB.ok)castleTick(dt,state==='race');},
});

// ---------- small helpers ----------
const SM=o=>new THREE.MeshStandardMaterial(o);
// join many geometries into one (position, normal, uv), so each material is one draw
function joinGeos(list){let n=0;const gs=list.map(g=>{const q=g.index?g.toNonIndexed():g;if(!q.attributes.normal)q.computeVertexNormals();n+=q.attributes.position.count;return q;});
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),col=gs.some(g=>g.attributes.color)?new Float32Array(n*3):null;let o=0;
  for(const g of gs){const c=g.attributes.position.count;pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);
    if(g.attributes.uv)uv.set(g.attributes.uv.array,o*2);if(col){if(g.attributes.color)col.set(g.attributes.color.array,o*3);else col.fill(1,o*3,(o+c)*3);}o+=c;}
  const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.BufferAttribute(pos,3));out.setAttribute('normal',new THREE.BufferAttribute(nor,3));out.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  if(col)out.setAttribute('color',new THREE.BufferAttribute(col,3));return out;}
const at=(g,x,y,z,ry=0)=>{g.rotateY(ry);g.translate(x,y,z);return g;};
function addMesh(geo,mat,shadow=true){const m=new THREE.Mesh(geo,mat);m.castShadow=shadow;m.receiveShadow=true;world.add(m);return m;}
// many copies of one shape: list of [x,y,z,ry,sx,sy,sz]
function inst(geo,mat,list,shadow=true,colors=null){if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length),o=new THREE.Object3D(),c=new THREE.Color();
  list.forEach(([x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0],k)=>{o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(sx,sy,sz);o.updateMatrix();im.setMatrixAt(k,o.matrix);if(colors)im.setColorAt(k,c.setHex(colors[k]).convertSRGBToLinear());});
  im.castShadow=shadow;im.receiveShadow=true;im.frustumCulled=false;world.add(im);return im;}
// points of a rounded rectangle D metres outside the walls
function contour(D,step=2){const R=RECT,pts=[];
  const seg=(ax,az,bx,bz)=>{const L=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(L/step));for(let k=0;k<n;k++){const t=k/n;pts.push([ax+(bx-ax)*t,az+(bz-az)*t]);}};
  const arc=(cx,cz,a0)=>{const n=Math.max(3,Math.ceil(D*PI/2/step));for(let k=0;k<n;k++){const a=a0+k/n*PI/2;pts.push([cx+Math.cos(a)*D,cz+Math.sin(a)*D]);}};
  seg(R.x0,R.z0-D,R.x1,R.z0-D);arc(R.x1,R.z0,-PI/2);seg(R.x1+D,R.z0,R.x1+D,R.z1);arc(R.x1,R.z1,0);seg(R.x1,R.z1+D,R.x0,R.z1+D);arc(R.x0,R.z1,PI/2);seg(R.x0-D,R.z1,R.x0-D,R.z0);arc(R.x0,R.z0,PI);return pts;}
// nearest road point (any road) and whether a spot is on/near a road
const nearRoad=(x,z,extra=0)=>{const r=nearestRoad(x,z,40);return r&&r.d<r.q.hw+extra?r:null;};

function buildCastle(def){
  DB.ok=false;keepMerl.length=0;towersLate.length=0;CUPS.length=0;
  const L=gfxLevel(),hi=L==='high'||L==='med';
  const stone=triMat('castle/wall',{scale:.16,color:0xe8e2d8}),stoneDark=triMat('castle/wall',{scale:.2,color:0xa8a29a}),stoneDS=triMat('castle/wall',{scale:.16,color:0xe8e2d8,side:THREE.DoubleSide}),mossy=triMat('castle/moat',{scale:.22,color:0xc8c8c0,side:THREE.DoubleSide});
  const wood=SM({map:atex('j_planks_color.jpg',{rep:[1,1]}),normalMap:atex('j_planks_normal.jpg',{srgb:false}),roughness:.85,color:0xb09a80});
  const darkWood=SM({color:0x3a2a1f,roughness:.8}),iron=SM({color:0x2c2c2e,roughness:.45,metalness:.8});
  const slates=SM({map:atex('castle/slates_color.jpg',{rep:[3,2]}),roughness:.8,color:0x6c7078});
  const tiles=SM({map:atex('castle/tiles_color.jpg',{rep:[1,1]}),normalMap:atex('castle/tiles_normal.jpg',{srgb:false}),roughness:.8,color:0xffffff});
  const plaster=SM({map:atex('castle/plaster_color.jpg',{rep:[1,1]}),normalMap:atex('castle/plaster_normal.jpg',{srgb:false}),roughness:.95,vertexColors:true,color:0xf4f0ea});
  const glass=SM({color:0x1d2633,roughness:.15,metalness:.3}),glow=SM({color:0xffc36b,emissive:0xffb347,emissiveIntensity:1.6});glow.userData.noPipe=true;
  const F=FORKS[0],stoneGeos=[],darkGeos=[],slateGeos=[],woodGeos=[];
  // ---------- ground: grass everywhere, the moat dug in, a cutting for the ford, packed dirt inside the walls ----------
  {const X0=-80,X1=120,Z0=-40,Z1=140,st=1.25,nx=Math.round((X1-X0)/st),nz=Math.round((Z1-Z0)/st);
    const gm=groundMat();
    const pos=[],uv=[],idx=[];
    for(let iz=0;iz<=nz;iz++)for(let ix=0;ix<=nx;ix++){const x=X0+ix*st,z=Z0+iz*st,d=rectD(x,z);let h=-.02;
      if(d>MO[0]-.2&&d<MO[1]+.2)h=BED;
      const r=nearestRoad(x,z,20);if(r&&r.q.y<-.05){const lo=r.q.y-.3,t=sstep(r.q.hw+1,r.q.hw+7,r.d);h=Math.min(h,lo+(h-lo)*t);}   // the ford's cutting down into the moat
      pos.push(x,h,z);uv.push((x+1200)/2400,(1200-z)/2400);
      if(ix<nx&&iz<nz){const a=iz*(nx+1)+ix,b=a+nx+1;idx.push(a,b,a+1,b,b+1,a+1);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const m=new THREE.Mesh(g,gm);m.receiveShadow=true;world.add(m);
    const sh=new THREE.Shape([[-1200,-1200],[1200,-1200],[1200,1200],[-1200,1200]].map(([a,b])=>new THREE.Vector2(a,b)));
    sh.holes.push(new THREE.Path([[X0,-Z0],[X0,-Z1],[X1,-Z1],[X1,-Z0]].map(([a,b])=>new THREE.Vector2(a,b))));
    const og=new THREE.ShapeGeometry(sh).rotateX(-PI/2),op=og.attributes.position,ou=new Float32Array(op.count*2);
    for(let i=0;i<op.count;i++){op.setY(i,-.02);ou[i*2]=(op.getX(i)+1200)/2400;ou[i*2+1]=(1200-op.getZ(i))/2400;}og.setAttribute('uv',new THREE.BufferAttribute(ou,2));og.computeVertexNormals();
    const om=new THREE.Mesh(og,gm);om.receiveShadow=true;world.add(om);}
  // ---------- the moat: water, stone sides, coping stones ----------
  {const sh=new THREE.Shape(contour(MO[1]).map(([x,z])=>new THREE.Vector2(x,-z)));sh.holes.push(new THREE.Path(contour(MO[0]).map(([x,z])=>new THREE.Vector2(x,-z)).reverse()));
    const wn=atex('j_water_normal.jpg',{rep:[.06,.06],srgb:false});
    const wm=SM({color:0x2f4a40,roughness:.1,metalness:.1,normalMap:wn,normalScale:new THREE.Vector2(.5,.5),transparent:true,opacity:.86,envMapIntensity:.8});
    const w=new THREE.Mesh(new THREE.ShapeGeometry(sh,4).rotateX(-PI/2),wm);w.position.y=WATER_Y;world.add(w);
    ANIMS.push(dt=>{wn.offset.x+=dt*.004;wn.offset.y+=dt*.002;});
    const quads=[],cope=[];
    for(const D of MO){const pts=contour(D,1.5);
      for(let k=0;k<pts.length;k++){const [ax,az]=pts[k],[bx,bz]=pts[(k+1)%pts.length],mx=(ax+bx)/2,mz=(az+bz)/2,r=nearestRoad(mx,mz,30);
        if(r&&r.q.y<-.05&&r.d<r.q.hw+1.5)continue;   // the ford goes through here
        quads.push(ax,-.03,az,bx,-.03,bz,bx,BED,bz,ax,-.03,az,bx,BED,bz,ax,BED,az);
        if(k%1===0&&!(r&&r.d<r.q.hw+1.2))cope.push([mx,.08,mz,-Math.atan2(bz-az,bx-ax),1.6,1,1]);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(quads,3));g.computeVertexNormals();addMesh(g,mossy,false);
    inst(new THREE.BoxGeometry(1,.28,1.1),stoneDark,cope,false);}
  // ---------- stone sides under raised roads: the drawbridge ramp and landing, and the causeway at the north gate ----------
  const sideWall=(pts,mat)=>{const pos=[];for(let k=0;k<pts.length-1;k++){const a=pts[k],b=pts[k+1];if(!a||!b)continue;pos.push(a[0],a[1],a[2],b[0],b[1],b[2],b[0],b[3],b[2],a[0],a[1],a[2],b[0],b[3],b[2],a[0],a[3],a[2]);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return addMesh(g,mat);};
  {// fork road 0 (the drawbridge road): solid stone under it wherever it is raised, and end walls down into the moat at the gap
    const inMoatAt=i=>{const x=P[i].x+NR[i].x*OFF[0][i],z=P[i].z+NR[i].z*OFF[0][i],d=rectD(x,z);return d>MO[0]-1.5&&d<MO[1]+1.5;};
    const gapI=[];for(let j=0;j<=F.len;j++){const i=(F.a+j)%N;if(GR[0][i])gapI.push(i);}
    DB.gap=gapI;DB.fk=0;DB.a=F.a;DB.len=F.len;
    for(const sd of [1,-1]){const pts=[];for(let j=0;j<=F.len;j++){const i=(F.a+j)%N,y=YR[0][i];if(GR[0][i]||y<.05){pts.push(null);continue;}
        const c=OFF[0][i]+sd*(HWF[i]+.05);pts.push([P[i].x+NR[i].x*c,y+.01,P[i].z+NR[i].z*c,inMoatAt(i)?BED:-.05]);}
      sideWall(pts,stoneDS);}
    for(const i of [(gapI[0]-1+N)%N,(gapI[gapI.length-1]+1)%N]){const c=OFF[0][i],hw=HWF[i]+.05,y=YR[0][i];   // abutment faces
      const a=[P[i].x+NR[i].x*(c+hw),y,P[i].z+NR[i].z*(c+hw)],b=[P[i].x+NR[i].x*(c-hw),y,P[i].z+NR[i].z*(c-hw)];
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,b[0],BED,b[2],...a,b[0],BED,b[2],a[0],BED,a[2]],3));g.computeVertexNormals();addMesh(g,stoneDS);}
    // parapets along the raised drawbridge road
    const par=[];for(let j=0;j<F.len;j+=2){const i=(F.a+j)%N,y=YR[0][i];if(GR[0][i]||y<.6)continue;for(const sd of [1,-1]){const c=OFF[0][i]+sd*(HWF[i]+.35);par.push([P[i].x+NR[i].x*c,y+.45,P[i].z+NR[i].z*c,HEAD[i],.6,1,SPACING*2+.1]);}}
    inst(new THREE.BoxGeometry(1,.9,1),stone,par);
  }
  {// main road over the north moat: a stone causeway with parapets
    const pts=[[],[]],par=[];
    for(let i=0;i<N;i++){if(FKI[i]>=0)continue;const d=rectD(P[i].x,P[i].z);if(d<MO[0]-2||d>MO[1]+2){pts[0].push(null);pts[1].push(null);continue;}
      [1,-1].forEach((sd,s)=>{const c=sd*(HW+.05);pts[s].push([P[i].x+NR[i].x*c,P[i].y+.01,P[i].z+NR[i].z*c,BED]);});
      if(i%2===0)for(const sd of [1,-1]){const c=sd*(HW+.4);par.push([P[i].x+NR[i].x*c,.5,P[i].z+NR[i].z*c,HEAD[i],.7,1,SPACING*2+.1]);}}
    sideWall(pts[0],stoneDS);sideWall(pts[1],stoneDS);inst(new THREE.BoxGeometry(1,1,1),stone,par);
    for(const p of par)colliders.push({x:p[0],z:p[2],r:.5});}
  // ---------- curtain walls with merlons, corner towers, gates where the roads pass ----------
  const openings=[],merlons=[],towers=[];
  {const TH=3,WH=10,edges=[[RECT.x0,RECT.z0,RECT.x1,RECT.z0,0,-1],[RECT.x1,RECT.z0,RECT.x1,RECT.z1,1,0],[RECT.x1,RECT.z1,RECT.x0,RECT.z1,0,1],[RECT.x0,RECT.z1,RECT.x0,RECT.z0,-1,0]];
    for(const [ax,az,bx,bz,ox,oz] of edges){const L0=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L0,uz=(bz-az)/L0,ix=-ox*TH/2,iz=-oz*TH/2,ry=-Math.atan2(uz,ux);
      const free=[];for(let s=0;s<=L0;s+=1){const x=ax+ux*s+ix,z=az+uz*s+iz;free.push(!nearRoad(x,z,1.2));}
      let s0=null;const runs=[];for(let s=0;s<=L0;s++){if(free[s]&&s0===null)s0=s;if((!free[s]||s===Math.floor(L0))&&s0!==null){runs.push([s0,free[s]?s:s-1]);s0=null;}}
      for(let k=0;k<runs.length-1;k++)openings.push({ax,az,ux,uz,ix,iz,ry,s0:runs[k][1]+1,s1:runs[k+1][0]-1});
      for(const [r0,r1] of runs){const len=r1-r0;if(len<1)continue;const m=(r0+r1)/2,x=ax+ux*m+ix,z=az+uz*m+iz;
        stoneGeos.push(at(new THREE.BoxGeometry(len+1,WH,TH),x,WH/2,z,ry));
        for(let s=r0+.8;s<r1;s+=2.4)merlons.push([ax+ux*s+ix+ox*1.1,WH+.75,az+uz*s+iz+oz*1.1,ry]);
        for(let s=r0;s<=r1;s+=2.5)colliders.push({x:ax+ux*s+ix,z:az+uz*s+iz,r:1.8});}}
    for(const [x,z] of [[RECT.x0,RECT.z0],[RECT.x1,RECT.z0],[RECT.x1,RECT.z1],[RECT.x0,RECT.z1]])towers.push({x,z,r:6,h:16,roof:true});
    // gates: a tower on each side, and a gatehouse over the opening (higher for the main gate)
    for(const o of openings){const w=o.s1-o.s0,mid=(o.s0+o.s1)/2,x=o.ax+o.ux*mid+o.ix,z=o.az+o.uz*mid+o.iz,r=nearestRoad(x,z,30),ry=r?r.q.y:0,main=w>12&&ry>1;
      for(const s of [o.s0-4.8,o.s1+4.8])towers.push({x:o.ax+o.ux*s+o.ix,z:o.az+o.uz*s+o.iz,r:main?4.6:3.8,h:main?19:15,roof:!main});
      const y0=Math.max(ry,0)+8.2,top=main?17:13;stoneGeos.push(at(new THREE.BoxGeometry(w+3,top-y0,TH+2),x,(y0+top)/2,z,o.ry));
      for(let s=-w/2;s<=w/2;s+=2.4)merlons.push([x+o.ux*s,top+.75,z+o.uz*s,o.ry]);
      // the portcullis, pulled up, its spikes showing under the arch
      const pc=new THREE.Mesh(new THREE.PlaneGeometry(w-.5,2.2),iron.clone());pc.material.map=portcullisTex();pc.material.alphaTest=.5;pc.material.side=THREE.DoubleSide;
      pc.position.set(x,y0-1.1,z);pc.rotation.y=o.ry;world.add(pc);
      bannerAt(x-o.ix*1.6,y0+2.4,z-o.iz*1.6,0,main?0:2,2.6,4,false,-o.ix,-o.iz);
      if(main){DB.gate={x,z};}}}
  // towers (stone drum, merlon ring, cone roof for some)
  for(const t of towers){stoneGeos.push(at(new THREE.CylinderGeometry(t.r,t.r*1.06,t.h,28),t.x,t.h/2,t.z));
    for(let k=0;k<12;k++){const a=k/12*TAU;merlons.push([t.x+Math.cos(a)*(t.r-.5),t.h+.75,t.z+Math.sin(a)*(t.r-.5),-a]);}
    if(t.roof){slateGeos.push(at(new THREE.ConeGeometry(t.r*1.18,t.r*1.7,28,1,true),t.x,t.h+1.5+t.r*.85,t.z));flagAt(t.x,t.h+1.5+t.r*1.7,t.z,Math.floor(rnd()*4));}
    colliders.push({x:t.x,z:t.z,r:t.r});torchAt(t.x+Math.cos(t.x)*t.r*1.02,5.5,t.z+Math.sin(t.x)*t.r*1.02);}
  inst(new THREE.BoxGeometry(1.3,1.5,.9),stone,merlons);
  // ---------- the keep: a tall square tower with four turrets, windows and banners ----------
  {const kx=5,kz=62,S=22,H=30;stoneGeos.push(at(new THREE.BoxGeometry(S,H,S),kx,H/2,kz));colliders.push({x:kx,z:kz,r:S*.62});
    for(let s=-S/2+.8;s<S/2;s+=2.4)for(const [dx,dz,ry] of [[s,-S/2,0],[s,S/2,0],[-S/2,s,PI/2],[S/2,s,PI/2]])keepMerl.push([kx+dx,H+.75,kz+dz,ry]);
    for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const x=kx+dx*S/2,z=kz+dz*S/2;stoneGeos.push(at(new THREE.CylinderGeometry(3.3,3.5,H+5,24),x,(H+5)/2,z));
      slateGeos.push(at(new THREE.ConeGeometry(4,6,24,1,true),x,H+8,z));flagAt(x,H+11,z,(dx+dz+4)%4);}
    const wins=[];for(const lv of [11,18,24])for(const [nx,nz] of [[0,-1],[1,0],[0,1],[-1,0]])for(const s of [-5,0,5]){if(lv===11&&s===0&&nz===-1)continue;
      wins.push([kx+nx*(S/2+.05)+(nz?s:0),lv,kz+nz*(S/2+.05)+(nx?s:0),nx?PI/2:0]);}
    inst(new THREE.BoxGeometry(1.1,2.4,.3),glass,wins,false);
    inst(new THREE.BoxGeometry(1.5,.3,.5),stoneDark,wins.map(w=>[w[0],w[1]-1.3,w[2],w[3]]),false);
    darkGeos.push(at(new THREE.BoxGeometry(4,6,.4),kx,3,kz-S/2-.1));   // the door
    for(const [nx,nz,k] of [[0,-1,0],[1,0,1],[-1,0,3]])bannerAt(kx+nx*(S/2+.12)+(nz?-6:0),20,kz+nz*(S/2+.12)+(nx?6:0),nx?(nx>0?PI/2:-PI/2):PI,k,3.2,8,false,nx,nz);
    inst(new THREE.BoxGeometry(1.3,1.5,.9),stone,keepMerl);}
  // ---------- the drawbridge: a timber deck that is hoisted straight up by chains; stone barbican towers on the outer bank ----------
  {const g=DB.gap,i0=(g[0]-1+N)%N,i1=(g[g.length-1]+1)%N,pos=[],uv=[],idx=[],y=YR[0][i0];
    for(let k=0;k<=g.length+1;k++){const i=(i0+k)%N,c=OFF[0][i],hw=HWF[i]+.4;pos.push(P[i].x+NR[i].x*(c+hw),y,P[i].z+NR[i].z*(c+hw),P[i].x+NR[i].x*(c-hw),y,P[i].z+NR[i].z*(c-hw));uv.push(0,k*SPACING/2,hw*2/2.4,k*SPACING/2);
      if(k<=g.length){const a=k*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}}
    const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));dg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));dg.setIndex(idx);dg.computeVertexNormals();
    const deck=new THREE.Group();world.add(deck);const top=new THREE.Mesh(dg,SM({map:atex('j_planks_color.jpg',{rep:[1,1]}),normalMap:atex('j_planks_normal.jpg',{srgb:false}),roughness:.85,color:0xc4ab8e,side:THREE.DoubleSide}));
    top.position.y=.04;top.castShadow=true;top.receiveShadow=true;deck.add(top);
    const und=top.clone();und.material=darkWood;und.position.y=-.45;deck.add(und);
    const ends=[i0,i1],corners=[];for(const i of ends)for(const sd of [1,-1]){const c=OFF[0][i]+sd*(HWF[i]+.2);corners.push([P[i].x+NR[i].x*c,P[i].z+NR[i].z*c]);}
    for(const [cx,cz] of corners){const post=new THREE.Mesh(new THREE.BoxGeometry(.5,.5,.5),iron);post.position.set(cx,y+.3,cz);deck.add(post);}
    // barbican towers at the outer end, and a timber beam over each side of the deck up to the gatehouse
    const ib=(g[0]-3+N)%N,hb=HEAD[ib];
    for(const sd of [1,-1]){const c=OFF[0][ib]+sd*(HWF[ib]+4.6),x=P[ib].x+NR[ib].x*c,z=P[ib].z+NR[ib].z*c;towersLate.push({x,z,r:3.4,h:17,roof:true});}
    const chains=[];const beamY=y+15;
    for(const sd of [1,-1]){const a=corners[sd>0?0:1],b=corners[sd>0?2:3],mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,len=Math.hypot(b[0]-a[0],b[1]-a[1])+7;
      const beam=new THREE.Mesh(new THREE.BoxGeometry(.9,.9,len),darkWood);beam.position.set(mx,beamY,mz);beam.rotation.y=Math.atan2(b[0]-a[0],b[1]-a[1]);beam.castShadow=true;world.add(beam);}
    for(const [p,q] of [[corners[0],corners[1]],[corners[2],corners[3]]]){const dx=q[0]-p[0],dz=q[1]-p[1],L2=Math.hypot(dx,dz)+3,ux=(corners[2][0]-corners[0][0]),uz=(corners[2][1]-corners[0][1]),ul=Math.hypot(ux,uz),e=(p===corners[0]?-1:1)*3.4;
      const cb=new THREE.Mesh(new THREE.BoxGeometry(L2,1,1),darkWood);cb.position.set((p[0]+q[0])/2+ux/ul*e,beamY+.1,(p[1]+q[1])/2+uz/ul*e);cb.rotation.y=-Math.atan2(dz,dx);cb.castShadow=true;world.add(cb);}
    const chainG=new THREE.CylinderGeometry(.09,.09,1,6);chainG.translate(0,-.5,0);
    for(const [cx,cz] of corners){const ch=new THREE.Mesh(chainG,iron);ch.position.set(cx,beamY,cz);world.add(ch);chains.push(ch);}
    Object.assign(DB,{deck,chains,y,beamY,t:0,lift:0,ok:true,warned:-1,i0,i1});}
  for(const t of towersLate.splice(0)){stoneGeos.push(at(new THREE.CylinderGeometry(t.r,t.r*1.06,t.h,24),t.x,t.h/2,t.z));slateGeos.push(at(new THREE.ConeGeometry(t.r*1.2,t.r*1.8,24,1,true),t.x,t.h+t.r*.9,t.z));
    flagAt(t.x,t.h+t.r*1.8,t.z,Math.floor(rnd()*4));colliders.push({x:t.x,z:t.z,r:t.r});torchAt(t.x,6,t.z);}
  // ---------- the town: half-timbered houses along the streets, market stalls, torches ----------
  const walls=[],roofs=[],beams=[],wins=[],doors=[],chim=[],spots=[];
  const free=(x,z,r)=>!inRect(x,z,MO[1]+6)&&distToTrack(x,z)>HW+r&&spots.every(s=>Math.hypot(s[0]-x,s[1]-z)>s[2]+r)&&Math.abs(x)<190&&Math.abs(z)<190;
  const tints=[0xfffaf2,0xf6efe2,0xfbf6ee,0xf3e6d2,0xf8eee4,0xebe2d2];
  const house=(x,z,ry,w,d,h)=>{const rh=w*.55,col=new THREE.Color(tints[Math.floor(rnd()*tints.length)]).convertSRGBToLinear();
    const g=new THREE.BoxGeometry(w,h,d);g.translate(0,h/2,0);const ua=g.attributes.uv,pa=g.attributes.position;for(let k=0;k<ua.count;k++){const nx=Math.abs(g.attributes.normal.getX(k));ua.setXY(k,(nx>.5?pa.getZ(k):pa.getX(k))/3,pa.getY(k)/3);}
    const gab=new THREE.BufferGeometry(),gp=[];gp.push(-w/2,h,d/2,w/2,h,d/2,0,h+rh,d/2, w/2,h,-d/2,-w/2,h,-d/2,0,h+rh,-d/2);gab.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));
    gab.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,w/3,0,w/6,rh/3,0,0,w/3,0,w/6,rh/3],2));gab.computeVertexNormals();
    for(const q of [g,gab]){q.rotateY(ry);q.translate(x,0,z);const c=new Float32Array(q.attributes.position.count*3);for(let k=0;k<c.length;k+=3){c[k]=col.r;c[k+1]=col.g;c[k+2]=col.b;}q.setAttribute('color',new THREE.BufferAttribute(c,3));walls.push(q);}
    const rp=[],ru=[],ov=.6,sl=Math.hypot(w/2+ov,rh+ov*rh/(w/2));
    for(const s of [1,-1]){const ex=s*(w/2+ov),ey=h-ov*rh/(w/2),R=h+rh+.05,D=d/2+ov,A=[ex,ey,-D],B=[0,R,-D],C=[0,R,D],E=[ex,ey,D],DD=(d+2*ov)/2.6,S=sl/2.6;
      if(s>0){rp.push(...A,...B,...C,...A,...C,...E);ru.push(0,0,0,S,DD,S,0,0,DD,S,DD,0);}else{rp.push(...A,...C,...B,...A,...E,...C);ru.push(0,0,DD,S,0,S,0,0,DD,0,DD,S);}}
    const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(rp,3));rg.setAttribute('uv',new THREE.Float32BufferAttribute(ru,2));rg.computeVertexNormals();rg.rotateY(ry);rg.translate(x,0,z);roofs.push(rg);
    const cs=Math.cos(ry),sn=Math.sin(ry),P2=(lx,lz)=>[x+lx*cs+lz*sn,z-lx*sn+lz*cs];
    for(const [lx,lz] of [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]){const [px,pz]=P2(lx,lz);beams.push([px,h/2,pz,ry,.32,h,.32]);}
    for(const yb of [.15,h*.5,h-.15])for(const s of [1,-1]){const [px,pz]=P2(0,s*(d/2+.02));beams.push([px,yb,pz,ry,w,.26,.16]);const [qx,qz]=P2(s*(w/2+.02),0);beams.push([qx,yb,qz,ry,.16,.26,d]);}
    for(const s of [1,-1])for(const fx of [-w/4,w/4])for(const lv of [h*.3,h*.75]){if(lv<1.5&&Math.abs(fx)<1.6&&s<0)continue;const [px,pz]=P2(fx,s*(d/2+.06));wins.push([px,lv,pz,ry]);}
    const [dx,dz]=P2(0,-d/2-.08);doors.push([dx,1.2,dz,ry]);
    if(rnd()<.6){const [cx,cz]=P2(w*.25,d*.2);chim.push([cx,h+rh*.7,cz,ry,1,rh*.9+1.5,1]);}
    spots.push([x,z,Math.max(w,d)*.62]);if(distToTrack(x,z)<HW+16)colliders.push({x,z,r:Math.min(w,d)*.55});};
  for(let i=0;i<N;i+=1){const p=P[i];if(inRect(p.x,p.z,MO[1]+20))continue;
    for(const sd of [1,-1])for(const row of [0,1]){if(rnd()>.12)continue;const w=6+rnd()*3,d=7+rnd()*3,h=5+rnd()*2.4,off=sd*(HW+3+d/2+row*15+rnd()*2);
      const x=p.x+NR[i].x*off,z=p.z+NR[i].z*off;if(!free(x,z,Math.max(w,d)*.62))continue;house(x,z,HEAD[i]+(sd>0?PI:0),w,d,h);}}
  addMesh(joinGeos(walls),plaster);addMesh(joinGeos(roofs),tiles);
  inst(new THREE.BoxGeometry(1,1,1),darkWood,beams);inst(new THREE.BoxGeometry(1.1,1.3,.12),glass,wins,false);inst(new THREE.BoxGeometry(1.4,2.4,.16),wood,doors,false);inst(new THREE.BoxGeometry(1,1,1),stoneDark,chim);
  // market stalls next to the start straight
  {const stalls=[],posts=[],crates=[],fruit=[],fcol=[],aw=awningTex();let n=0;
    for(let i=N-40;n<8&&i<N+60;i+=9){const ii=i%N,p=P[ii];for(const sd of [1,-1]){const off=sd*(HW+4),x=p.x+NR[ii].x*off,z=p.z+NR[ii].z*off;if(!free(x,z,2.6))continue;n++;spots.push([x,z,3]);
        stalls.push([x,1.1,z,HEAD[ii]]);for(const [a,b] of [[-1.7,-1.1],[1.7,-1.1],[-1.7,1.1],[1.7,1.1]]){const cs=Math.cos(HEAD[ii]),sn=Math.sin(HEAD[ii]);posts.push([x+a*cs+b*sn,1.5,z-a*sn+b*cs,0]);}
        const aws=new THREE.Mesh(new THREE.PlaneGeometry(4.4,3.2),SM({map:aw,roughness:.9,side:THREE.DoubleSide,color:[0xffffff,0xd8e6ff,0xfff0c0][n%3]}));aws.position.set(x,3.2,z);aws.rotation.set(0,HEAD[ii],0,'YXZ');aws.rotateX(-PI/2+sd*.28);aws.castShadow=true;world.add(aws);
        for(let k=0;k<3;k++){const cx=x+(k-1)*1.1*Math.cos(HEAD[ii]),cz=z-(k-1)*1.1*Math.sin(HEAD[ii]);crates.push([cx,1.55,cz,HEAD[ii]]);for(let f=0;f<5;f++){fruit.push([cx+r2(.3),1.85,cz+r2(.3),0,1,1,1]);fcol.push([0xc0392b,0xe67e22,0xf1c40f,0x6aa84f,0x8e44ad][k+n&3]);}}
        colliders.push({x,z,r:2.3});}}
    inst(new THREE.BoxGeometry(3.6,.12,2.4),wood,stalls);inst(new THREE.BoxGeometry(.18,3,.18),darkWood,posts);inst(new THREE.BoxGeometry(1,.4,.9),wood,crates);
    inst(new THREE.SphereGeometry(.14,10,8),SM({roughness:.4}),fruit,false,fcol);}
  // street torches along the town roads
  for(let i=0;i<N;i+=36){const p=P[i];if(FKI[i]>=0||inRect(p.x,p.z,MO[1]+4))continue;for(const sd of [1,-1]){const off=sd*(HW+1.8),x=p.x+NR[i].x*off,z=p.z+NR[i].z*off;if(distToTrack(x,z)<HW+1)continue;
      woodGeos.push(at(new THREE.CylinderGeometry(.11,.14,3,8),x,1.5,z));torchAt(x,3.15,z);colliders.push({x,z,r:.3});}}
  // ---------- inside the bailey: stables, a well, hay, barrels, a cart ----------
  {house(52,84,0,20,7,4.5);house(60,63,PI/2,9,12,6);
    stoneGeos.push(at(new THREE.CylinderGeometry(1.6,1.7,1,20),32,.5,72));darkGeos.push(at(new THREE.BoxGeometry(.25,3,.25),30.6,1.5,72),at(new THREE.BoxGeometry(.25,3,.25),33.4,1.5,72));
    slateGeos.push(at(new THREE.ConeGeometry(2.4,1.4,4,1,true),32,3.6,72,PI/4));colliders.push({x:32,z:72,r:2});
    const hay=[],bar=[];for(let k=0;k<14;k++){const x=36+rnd()*30,z=55+rnd()*12;if(nearRoad(x,z,2))continue;hay.push([x,.7,z,rnd()*PI,1,1,1,PI/2]);colliders.push({x,z,r:.9});}
    for(let k=0;k<18;k++){const x=40+rnd()*30,z=72+rnd()*6;bar.push([x,.6,z,rnd()*TAU]);}
    for(const [x,z] of [[-30,10],[-28,12],[68,8],[66,10],[70,11],[-33,88],[-30,90]])bar.push([x,.6,z,rnd()*TAU]);
    inst(new THREE.CylinderGeometry(.7,.7,1.3,16),SM({color:0xc9a45a,roughness:.95}),hay);inst(new THREE.CylinderGeometry(.42,.48,1.2,14),SM({map:atex('j_planks_color.jpg',{rep:[1,1]}),color:0x9c7652,roughness:.8}),bar);
    for(const b of bar)colliders.push({x:b[0],z:b[2],r:.5});}
  // ---------- merge and add the big stone, slate and wood parts ----------
  stoneGeos.forEach(g=>{if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));});
  addMesh(joinGeos(stoneGeos),stone);if(darkGeos.length)addMesh(joinGeos(darkGeos),darkWood);if(slateGeos.length){const sm=addMesh(joinGeos(slateGeos),slates);sm.material.side=THREE.DoubleSide;}
  if(woodGeos.length)addMesh(joinGeos(woodGeos),darkWood);
  // ---------- nature: trees around the town and castle, grass, low hills far away ----------
  {const M=realMats(),shapes=[treeShape(),treeShape(1.2),treeShape()],ts=[[],[],[]];let n=0;
    for(let t=0;t<2600&&n<150;t++){const x=r2(200),z=r2(200);if(!free(x,z,5))continue;const near=distToTrack(x,z)<HW+40;if(near&&rnd()<.6)continue;ts[n%3].push([x,z,.85+rnd()*.5,rnd()*TAU]);if(distToTrack(x,z)<HW+20)colliders.push({x,z,r:.6});n++;}
    for(let k=0;k<240;k++){const a=rnd()*TAU,r=205+rnd()*200;ts[k%3].push([Math.cos(a)*r,Math.sin(a)*r,1+rnd()*.8,rnd()*TAU]);}
    plantTrees(shapes,ts,{bark:M.bark,leaf:M.leaves});
    const gn={vlow:2500,low:7000,med:16000,high:30000}[L]||2500,parts=[];for(const a of [0,PI/2]){const g=new THREE.PlaneGeometry(1,1);g.translate(0,.5,0);g.rotateY(a);const na=g.attributes.normal;for(let i=0;i<na.count;i++)na.setXYZ(i,0,1,0);parts.push(g);}
    const gg=joinGeos(parts),im=new THREE.InstancedMesh(gg,M.grass,gn),o=new THREE.Object3D();let c=0;
    for(let t=0;t<gn*4&&c<gn;t++){const i=Math.floor(rnd()*N),sd=rnd()<.5?1:-1,d=HW+1.5+Math.min(45,-Math.log(1-rnd())*8),x=P[i].x+NR[i].x*sd*d+r2(2),z=P[i].z+NR[i].z*sd*d+r2(2);
      if(inRect(x,z,MO[1]+1)||distToTrack(x,z)<HW+1.2||spots.some(s=>Math.hypot(s[0]-x,s[1]-z)<s[2]))continue;
      const w=.5+rnd()*.5;o.position.set(x,-.05,z);o.rotation.set(0,rnd()*TAU,0);o.scale.set(w,.14+rnd()*.2,w);o.updateMatrix();im.setMatrixAt(c++,o.matrix);}
    im.count=c;im.receiveShadow=true;im.frustumCulled=false;world.add(im);
    // green hills all round, far away
    const seg=160,rings=18,R0=420,R1=1000,pos=[],idx=[];
    for(let j=0;j<=rings;j++){const t=j/rings,r=R0+(R1-R0)*t;for(let i=0;i<=seg;i++){const a=i/seg*TAU,x=Math.cos(a)*r,z=Math.sin(a)*r;
        pos.push(x,(55*sstep(0,.35,t)*(1-.3*t))*(.35+.65*(hillN(x*.6,z*.6)*.5+.5))-1,z);}
      if(j)for(let i=0;i<seg;i++){const p0=(j-1)*(seg+1)+i,p1=j*(seg+1)+i;idx.push(p0,p1,p0+1,p1,p1+1,p0+1);}}
    const hg=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));hg.setIndex(idx);hg.computeVertexNormals();
    world.add(new THREE.Mesh(hg,triMat('grass',{scale:.05,color:0xa4ba86,rough:.97})));
    const far=[[],[],[]];for(let k=0;k<240;k++){const a=rnd()*TAU,r=440+rnd()*260;far[k%3].push([Math.cos(a)*r,Math.sin(a)*r,2.2+rnd()*1.4,rnd()*TAU,hillY(Math.cos(a)*r,Math.sin(a)*r)]);}
    plantTrees(shapes,far,{bark:M.bark,leaf:M.leaves});
    function hillY(x,z){const r=Math.hypot(x,z),t=(r-R0)/(R1-R0);return t<0?0:(55*sstep(0,.35,t)*(1-.3*t))*(.35+.65*(hillN(x*.6,z*.6)*.5+.5))-1.5;}}
  // the engine's start gantry is modern: give it a stone and timber look instead
  world.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.type==='BoxGeometry'&&o.geometry.parameters.height===7&&o.geometry.parameters.width===.6)o.material=stone;});
  inst(new THREE.CylinderGeometry(.18,.1,.35,8),SM({color:0x222224,roughness:.5,metalness:.7}),CUPS.splice(0),false);
  installTick();}
const towersLate=[],keepMerl=[];

// ---------- materials and pictures ----------
function groundMat(){const m=SM({map:atex('grass_color.jpg',{rep:[300,300]}),normalMap:atex('grass_normal.jpg',{rep:[300,300],srgb:false}),normalScale:new THREE.Vector2(.7,.7),roughness:.97,color:0xc8d8b2});
  const dirt=atex('castle/dirt_color.jpg');
  m.onBeforeCompile=sh=>{sh.uniforms.dirtMap={value:dirt};injectWorldPos(sh);
    sh.fragmentShader=sh.fragmentShader.replace('varying vec3 vWP;','varying vec3 vWP;\nuniform sampler2D dirtMap;').replace('#include <map_fragment>',`#include <map_fragment>
    vec3 big=texture2D(map,vUv*0.067).rgb;diffuseColor.rgb*=mix(vec3(1.0),big*2.3,0.5);
    float n=sin(vWP.x*.021)*sin(vWP.z*.017)+.5*sin(vWP.x*.047+1.3)*sin(vWP.z*.039+.7);diffuseColor.rgb*=1.0+.1*n;
    vec3 dirt=pow(texture2D(dirtMap,vWP.xz*.21).rgb,vec3(2.2))*vec3(1.05,1.0,.92);
    vec2 q=max(vec2(${RECT.x0.toFixed(1)}-vWP.x,${RECT.z0.toFixed(1)}-vWP.z),vec2(vWP.x-${RECT.x1.toFixed(1)},vWP.z-${RECT.z1.toFixed(1)}));
    float inside=1.0-smoothstep(-2.0,0.0,max(q.x,q.y));
    float patchy=smoothstep(.62,.9,sin(vWP.x*.08+1.0)*sin(vWP.z*.07)*.5+.5+.25*sin(vWP.x*.31+vWP.z*.23));
    float bed=smoothstep(-.4,-1.4,vWP.y);
    float dm=max(max(inside*(.75+.25*patchy),patchy*.55),bed);
    diffuseColor.rgb=mix(diffuseColor.rgb,dirt*(1.0-.5*bed),dm);`);};
  m.customProgramCacheKey=()=>'castleground';return m;}
let _pc=null;function portcullisTex(){return _pc||(_pc=canvasTex(256,64,g=>{g.clearRect(0,0,256,64);g.fillStyle='#fff';for(let x=6;x<256;x+=20){g.fillRect(x,0,6,52);g.beginPath();g.moveTo(x,52);g.lineTo(x+3,64);g.lineTo(x+6,52);g.fill();}for(let y=8;y<50;y+=18)g.fillRect(0,y,256,5);},1,1));}
let _aw=null;function awningTex(){return _aw||(_aw=canvasTex(128,128,g=>{for(let x=0;x<128;x+=16){g.fillStyle=(x/16)%2?'#f2ece0':'#b2312b';g.fillRect(x,0,16,128);}g.fillStyle='rgba(0,0,0,.08)';for(let k=0;k<300;k++)g.fillRect(Math.random()*128,Math.random()*128,1,1);},1,1));}
let _ban=null,_flagM=null,_banM=null;
function banMats(){if(_flagM&&_ban===atex('castle/banners.png'))return;_ban=atex('castle/banners.png');
  const mk=flag=>{const m=SM({map:_ban,alphaTest:.5,side:THREE.DoubleSide,roughness:.8});
    m.onBeforeCompile=sh=>{sh.uniforms.uWind=windU;sh.vertexShader=sh.vertexShader.replace('void main() {','uniform float uWind;\nvoid main() {').replace('#include <begin_vertex>',`#include <begin_vertex>
      float amp=${flag?'uv.x':'1.0-uv.y'};transformed.z+=sin(uWind*${flag?'5.0':'1.6'}+position.x*1.3+position.y*.9)*${flag?'.35':'.12'}*amp;`);};
    m.customProgramCacheKey=()=>'castleban'+flag;m.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:_ban,alphaTest:.5});return m;};
  _flagM=mk(true);_banM=mk(false);}
// a banner cell k of the 4 coats of arms; hanging banner (flag=false) or flag on a pole (flag=true)
function bannerGeo(k,w,h){const g=new THREE.PlaneGeometry(w,h,6,8),u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,(k+u.getX(i))/4);return g;}
function bannerAt(x,y,z,ry,k,w,h,flag,nx=0,nz=0){banMats();const m=new THREE.Mesh(bannerGeo(k,w,h),_banM);m.position.set(x+nx*.15,y,z+nz*.15);m.rotation.y=nx?(nx>0?PI/2:-PI/2):(nz>0?0:PI);m.castShadow=true;world.add(m);}
function flagAt(x,y,z,k){banMats();const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,4.5,8),SM({color:0x4a3a2c,roughness:.7}));pole.position.set(x,y+2.25,z);world.add(pole);
  const g=bannerGeo(k,3,1.9);g.translate(1.5,0,0);const f=new THREE.Mesh(g,_flagM);f.position.set(x,y+3.5,z);f.rotation.y=-.6;f.castShadow=true;world.add(f);}
const TORCH=[];
function torchAt(x,y,z){const mat=new THREE.SpriteMaterial({map:atex('castle/flame.png'),color:0xffb060,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});mat.userData.noPipe=true;
  const s=new THREE.Sprite(mat);s.position.set(x,y+.45,z);s.scale.set(.7,1.1,1);world.add(s);TORCH.push({s,ph:Math.random()*10});
  CUPS.push([x,y,z,0]);}
const CUPS=[];

// ---------- the drawbridge timer, the torches and the bots' choice, every frame ----------
const CYCLE=16,UP0=9,UP1=10.6,DN0=14.4,DN1=16;   // down 0–9 s, rising 9–10.6, up 10.6–14.4, lowering 14.4–16
function liftAt(t){t=((t%CYCLE)+CYCLE)%CYCLE;if(t<UP0)return 0;if(t<UP1)return sstep(UP0,UP1,t);if(t<DN0)return 1;return 1-sstep(DN0,DN1,t);}
function installTick(){TORCH.length=0;world.traverse(o=>{if(o.isSprite&&o.material.map===atex('castle/flame.png'))TORCH.push({s:o,ph:Math.random()*10});});
  DB.t=0;DB.free=0;window.__castleDB=DB;}
function castleTick(dt,live){DB.free+=dt;DB.t=(state==='race'||state==='done')?raceT:DB.free;   // the race clock keeps every player's bridge in step
  const lift=liftAt(DB.t),open=lift>.02;DB.lift=lift;
  for(const i of DB.gap)GR[0][i]=open?1:0;   // a gap while the bridge is not fully down
  DB.deck.position.y=lift*7.8;for(const c of DB.chains)c.scale.y=Math.max(.5,DB.beamY-(DB.y+lift*7.8));
  for(const t of TORCH){const f=.82+.18*Math.sin(DB.t*17+t.ph)*Math.sin(DB.t*7.3+t.ph*2);t.s.scale.set(.62*f+.1,1.1*f,1);}
  // warn the player a little before it lifts, when the bridge is close ahead
  const tc=((DB.t%CYCLE)+CYCLE)%CYCLE,cyc=Math.floor(DB.t/CYCLE);
  if(live&&player&&!player.done&&tc>UP0-1.6&&tc<UP0&&DB.warned!==cyc){const ahead=(DB.gap[0]-player.idx+N)%N;if(ahead<160){DB.warned=cyc;flash('Drawbridge rising!','gold');}}
  // bots: take the ford when the bridge will be up as they get there, or carry enough speed to jump it
  for(const k of karts){if(!k.isBot||k.done||k.gone)continue;const ahead=(DB.gap[0]-k.idx+N)%N;if(ahead>170)continue;
    const eta=ahead*SPACING/Math.max(12,k.speed),lf=Math.max(liftAt(DB.t+eta),liftAt(DB.t+eta+.6)),j=(k.idx-FORKS[0].a+N)%N,early=FKI[k.idx]!==0||j<45;
    if(early&&lf>.02&&k.ai.route===0&&k.ai.forkSeen===FORKS[0].k+'|'+k.lap&&k.ai.castleLap!==k.lap+'|'+cyc){k.ai.route=1;k.ai.castleLap=k.lap+'|'+cyc;}
    if(FKI[k.idx]===0&&k.route()===0&&open&&ahead<30&&k.speed<31)k.speed=31;}}
})();
