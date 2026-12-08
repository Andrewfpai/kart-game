/* ===== Construction Site =====
   A half-built tower site: mud roads, concrete jump ramps over dug trenches, a tower crane that swings a load of steel beams
   across the road, and a 3-way split on the north straight: up the scaffolding, through the ground floor of an unfinished
   concrete building, or over a row of dirt bumps.
   Pictures: Poly Haven (CC0): construction_yard (sky), dirt, brushed_concrete, sandy_gravel, plywood, corrugated_iron_02.
   The crane lattice, the site fence, barrier stripes, signs and the safety net are drawn here with canvas. */
(()=>{
const ID='construction';
let swing=null,slew=null,digger=null;   // moving parts, made in build()

// ---------- small helpers ----------
const S=o=>new THREE.MeshStandardMaterial(o);
const keep=o=>{o.traverse(m=>{if(m.isMesh&&!m.children.length)m.add(new THREE.Object3D());});return o;};   // moving parts must not be merged into the static world
function nearIdx(x,z){let b=0,bd=1e18;for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;}
// tubes between two points (scaffolding, rebar, rails): one InstancedMesh
function tubes(list,r,mat,seg=6){if(!list.length)return null;const geo=new THREE.CylinderGeometry(1,1,1,seg,1,false),im=new THREE.InstancedMesh(geo,mat,list.length);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=V(0,1,0),a=V(0,0,0),b=V(0,0,0),d=V(0,0,0),mid=V(0,0,0),sc=V(0,0,0);
  list.forEach((L,k)=>{a.set(L[0],L[1],L[2]);b.set(L[3],L[4],L[5]);mid.addVectors(a,b).multiplyScalar(.5);d.subVectors(b,a);const len=d.length()||.01;
    q.setFromUnitVectors(up,d.multiplyScalar(1/len));sc.set(L[6]||r,len,L[6]||r);m.compose(mid,q,sc);im.setMatrixAt(k,m);});
  im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;world.add(im);return im;}
// boxes: [x,y,z,rotY,sx,sy,sz]
function boxes(list,mat,geo=new THREE.BoxGeometry(1,1,1),colors){if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length),o=new THREE.Object3D(),c=new THREE.Color();
  list.forEach((L,k)=>{o.position.set(L[0],L[1],L[2]);o.rotation.set(L[7]||0,L[3]||0,L[8]||0,'YXZ');o.scale.set(L[4],L[5],L[6]);o.updateMatrix();im.setMatrixAt(k,o.matrix);if(colors)im.setColorAt(k,c.setHex(colors[k%colors.length]).convertSRGBToLinear());});
  im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;world.add(im);return im;}
const lattice=(rx,ry)=>canvasTex(128,128,c=>{c.clearRect(0,0,128,128);c.strokeStyle='#f2b705';c.lineWidth=12;c.strokeRect(6,6,116,116);c.lineWidth=7;c.beginPath();c.moveTo(6,122);c.lineTo(122,6);c.stroke();},rx,ry);
// a place beside the road: lateral offset 'lat' (+ = left) at track sample i
const side=(i,lat)=>({x:P[i].x+NR[i].x*lat,z:P[i].z+NR[i].z*lat});
const free=(x,z,need)=>Math.abs(x)<188&&Math.abs(z)<188&&distToTrack(x,z)>=need;

// ---------- the models ----------
function excavator(M){const g=new THREE.Group();
  for(const s of [-1,1]){const tr=new THREE.Mesh(rbox(.9,1.0,4.6,.35),M.rubber);tr.position.set(s*1.25,.5,0);g.add(tr);
    for(let k=-1;k<=1;k++){const w=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.95,14).rotateZ(PI/2),M.steel);w.position.set(s*1.25,.5,k*1.5);g.add(w);}}
  const up=new THREE.Group();up.position.y=1.2;g.add(up);
  const body=new THREE.Mesh(rbox(2.9,1.3,3.3,.2),M.yellow);body.position.set(0,.75,-.3);up.add(body);
  const cw=new THREE.Mesh(rbox(2.9,1.1,.8,.3),M.dark);cw.position.set(0,.7,-2.2);up.add(cw);
  const cab=new THREE.Mesh(rbox(1.2,1.6,1.5,.12),M.yellow);cab.position.set(-.75,2.15,.55);up.add(cab);
  const win=new THREE.Mesh(new THREE.BoxGeometry(1.22,1.0,1.3),M.glass);win.position.set(-.75,2.35,.62);up.add(win);
  const boom=new THREE.Group();boom.position.set(.55,1.3,1.1);up.add(boom);
  const b1=new THREE.Mesh(rbox(.55,.7,4.6,.12),M.yellow);b1.position.set(0,1.3,2.0);b1.rotation.x=-.55;boom.add(b1);
  const stick=new THREE.Group();stick.position.set(0,2.55,4.0);boom.add(stick);
  const b2=new THREE.Mesh(rbox(.45,.55,3.2,.1),M.yellow);b2.position.set(0,-1.2,.6);b2.rotation.x=.4;stick.add(b2);
  const bucket=new THREE.Mesh(rbox(1.2,.9,.9,.15),M.dark);bucket.position.set(0,-2.6,1.2);stick.add(bucket);
  const ram=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,2.6,8),M.chrome);ram.position.set(0,.9,1.2);ram.rotation.x=-.9;boom.add(ram);
  return {g,up,boom,stick};}
function dumpTruck(M,tip){const g=new THREE.Group(),paint=M.orange;
  const ch=new THREE.Mesh(new THREE.BoxGeometry(2.3,.5,7.4),M.dark);ch.position.set(0,1.05,0);g.add(ch);
  const cab=new THREE.Mesh(rbox(2.4,2.0,1.9,.2),paint);cab.position.set(0,2.2,2.6);g.add(cab);
  const ws=new THREE.Mesh(new THREE.BoxGeometry(2.1,.9,.05),M.glass);ws.position.set(0,2.65,3.56);g.add(ws);
  for(const s of [-1,1]){const sw=new THREE.Mesh(new THREE.BoxGeometry(.05,.75,1.2),M.glass);sw.position.set(s*1.21,2.65,2.6);g.add(sw);}
  const grill=new THREE.Mesh(new THREE.BoxGeometry(1.9,.6,.08),M.chrome);grill.position.set(0,1.55,3.57);g.add(grill);
  const bed=new THREE.Group();bed.position.set(0,1.45,-3.3);bed.rotation.x=tip?-.55:0;g.add(bed);
  const floor=new THREE.Mesh(new THREE.BoxGeometry(2.5,.2,5.2),M.steelP);floor.position.set(0,0,2.6);bed.add(floor);
  for(const s of [-1,1]){const wl=new THREE.Mesh(new THREE.BoxGeometry(.15,1.3,5.2),M.steelP);wl.position.set(s*1.2,.65,2.6);bed.add(wl);}
  const fr=new THREE.Mesh(new THREE.BoxGeometry(2.5,1.6,.15),M.steelP);fr.position.set(0,.8,5.2);bed.add(fr);
  if(!tip){const load=new THREE.Mesh(lumpy(new THREE.SphereGeometry(1.2,16,10),.15,2),M.gravel);load.scale.set(1,.45,2);load.position.set(0,1.1,2.6);bed.add(load);}
  for(const [z,dbl] of [[2.6,0],[-1.6,1],[-3.0,1]])for(const s of [-1,1]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,dbl?.7:.45,20).rotateZ(PI/2),M.rubber);w.position.set(s*(dbl?1.05:1.1),.55,z);g.add(w);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,dbl?.72:.47,12).rotateZ(PI/2),M.steel);hub.position.copy(w.position);g.add(hub);}
  return g;}
function cabin(M,x,y,z,ry){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;
  const box_=new THREE.Mesh(new THREE.BoxGeometry(6,2.6,2.5),M.iron);box_.position.y=1.3;g.add(box_);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(6.1,.12,2.6),M.white);roof.position.y=2.66;g.add(roof);
  for(const wx of [-1.6,1.2]){const w=new THREE.Mesh(new THREE.BoxGeometry(1.1,.8,.05),M.glass);w.position.set(wx,1.6,1.27);g.add(w);}
  const door=new THREE.Mesh(new THREE.BoxGeometry(.9,2,.05),M.white);door.position.set(2.4,1.0,1.27);g.add(door);
  world.add(g);return g;}
function towerCrane(M,x,z,H,jib,ry){   // lattice mast, jib, counter-jib with concrete weights, operator cab
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;world.add(g);
  const foot=new THREE.Mesh(new THREE.BoxGeometry(6,1.2,6),M.conc);foot.position.y=.6;g.add(foot);
  const mastM=S({map:lattice(1,H/2.2),alphaTest:.5,side:THREE.DoubleSide,roughness:.5,metalness:.3,color:0xffffff});
  mastM.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:mastM.map,alphaTest:.5});
  const mast=new THREE.Mesh(new THREE.BoxGeometry(2.2,H,2.2),mastM);mast.position.y=H/2+1.2;mast.castShadow=true;g.add(mast);
  const top=new THREE.Group();top.position.y=H+1.2;g.add(top);
  const jm=S({map:lattice(jib/1.8,1),alphaTest:.5,side:THREE.DoubleSide,roughness:.5,metalness:.3});jm.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:jm.map,alphaTest:.5});
  const j=new THREE.Mesh(new THREE.BoxGeometry(jib,1.8,1.8),jm);j.position.set(jib/2-1,1.2,0);j.castShadow=true;top.add(j);
  const cjm=S({map:lattice(8,1),alphaTest:.5,side:THREE.DoubleSide,roughness:.5,metalness:.3});
  const cj=new THREE.Mesh(new THREE.BoxGeometry(16,1.4,1.8),cjm);cj.position.set(-8,1.1,0);top.add(cj);
  for(let k=0;k<3;k++){const w=new THREE.Mesh(new THREE.BoxGeometry(1.3,2.6,2.4),M.conc);w.position.set(-12.5-k*1.4,-.2,0);w.castShadow=true;top.add(w);}
  const apex=new THREE.Mesh(new THREE.ConeGeometry(1.3,6,4),M.yellow);apex.position.set(0,5,0);apex.rotation.y=PI/4;top.add(apex);
  const cab=new THREE.Mesh(rbox(2.2,2.2,2.2,.2),M.white);cab.position.set(1.8,-1,1.6);top.add(cab);
  const cw=new THREE.Mesh(new THREE.BoxGeometry(1.6,1.2,.05),M.glass);cw.position.set(2.92,-.8,1.6);cw.rotation.y=PI/2;top.add(cw);
  const pend=[[0,8,0,jib*.7,2.1,0],[0,8,0,-15,1.8,0]];   // the stay cables from the apex
  const lineM=new THREE.LineBasicMaterial({color:0x333333});for(const p of pend){const lg=new THREE.BufferGeometry().setFromPoints([V(p[0],p[1],p[2]),V(p[3],p[4],p[5])]);top.add(new THREE.Line(lg,lineM));}
  const beacon=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),S({color:0xff3020,emissive:0xff2010,emissiveIntensity:3}));beacon.position.set(jib-1.5,2.4,0);top.add(beacon);
  return {g,top};}

KART_MAPS.push({
  id:ID,name:'Construction Site',tag:'Dirt + crane',seed:271,
  desc:'Mud roads, concrete jump ramps over dug trenches, a crane swinging steel beams across the road, and a 3-way split: scaffolding, through a half-built building, or over the dirt bumps.',
  ctrl:[[-120,-150],[-40,-152],[40,-148],[110,-140],[150,-110],[160,-60],[150,-10],[110,20],[60,10],[20,40],[30,90],[80,110],[140,120],[150,160],[90,168],[20,165],[-50,160],[-110,150],[-150,115],[-145,60],[-100,30],[-140,-10],[-165,-60],[-155,-120]],
  jumps:[{at:[160,-40],rise:3,ramp:18,len:16},{at:[-145,80],rise:2.5,ramp:14,len:13}],
  forks:[{a:[96,168],b:[-92,154],hw:5.5,split:66,merge:66,routes:[
    {name:'Scaffold ramp',off:17,h:[[.28,0],[.42,6,'lin'],[.6,6],[.74,0,'lin']],bridge:[.255,.765]},
    {name:'Through the building',off:0,weight:1.2},
    {name:'Dirt bumps',off:-17,h:[[.3,0],[.36,1.3],[.42,0],[.48,1.5],[.54,0],[.6,1.3],[.66,0]]}]}],
  sky:0xb9cfe4,hemi:[0xffffff,0x7a6a50],sun:0xfff4e0,ground:['#8a7356','#7f6a4f'],asphalt:'#5a4c3e',roof:0xf2b705,
  scenery:{kind:'none'},back:{kind:'none'},noPosts:true,noStand:true,noKerbs:true,
  song:[124,7,1],
  real:{sky:'construction/sky',sun:[.671,.568,.476],fog:0xbcb6ad,fogFar:950,exp:1.4,light:[.62,2.1],sunC:0xfff0dc,hemiG:0x6b5a44,bloom:.35,
    ground:{tex:'construction/ground',rep:240,roughMap:true,color:0xa8a39c},road:{tex:'construction/gravel',color:0x8f8a83,rough:.95,env:.8},scenery:'none'},

  build(def){
    const M={conc:triMat('construction/concrete',{scale:.14,color:0xd3d8dc}),dirt:triMat('construction/ground',{scale:.16,color:0xcdbfae}),gravel:triMat('construction/gravel',{scale:.3,color:0x9c958b}),
      yellow:S({color:0xf2b705,roughness:.4,metalness:.2}),orange:S({color:0xe8620c,roughness:.4,metalness:.2}),dark:S({color:0x2b2d31,roughness:.55,metalness:.4}),
      rubber:S({color:0x1e1e1e,roughness:.9}),steel:S({color:0x9aa0a8,roughness:.35,metalness:.85}),steelP:S({color:0x6f7378,roughness:.6,metalness:.6}),chrome:S({color:0xd8dde2,roughness:.15,metalness:1}),
      galv:S({color:0xb7bcc2,roughness:.35,metalness:.9}),white:S({color:0xf1f1ee,roughness:.5}),rust:S({color:0x7a4a2e,roughness:.8,metalness:.4}),
      glass:new THREE.MeshPhysicalMaterial({color:0x1d2a36,roughness:.05,metalness:.3,clearcoat:1}),
      iron:S({map:atex('construction/iron_color.jpg',{rep:[3,1]}),normalMap:atex('construction/iron_normal.jpg',{rep:[3,1],srgb:false}),roughness:.45,metalness:.55,color:0xe6ebef}),
      ply:S({map:atex('construction/plywood_color.jpg',{rep:[1,1]}),normalMap:atex('construction/plywood_normal.jpg',{rep:[1,1],srgb:false}),roughness:.8})};
    const F=FORKS[0];

    // --- 1. the unfinished concrete building around the middle road of the split ---
    { const i0=(F.a+Math.round(.37*F.len))%N,i1=(F.a+Math.round(.63*F.len))%N,ic=(F.a+Math.round(.5*F.len))%N;
      const a=P[i0],b=P[i1],len=Math.hypot(b.x-a.x,b.z-a.z),h=Math.atan2(b.x-a.x,b.z-a.z),cx=(a.x+b.x)/2,cz=(a.z+b.z)/2;
      const g=new THREE.Group();g.position.set(cx,P[ic].y,cz);g.rotation.y=h;world.add(g);
      const fl=[0,5.4,9.8,14.2,18.6],W=20,cols=[],slabs=[],rebar=[],panels=[];
      const n=Math.max(5,Math.round(len/7)),dz=len/n;
      for(let f=0;f<4;f++){const top=f===3,y0=fl[f]+(f?.45:0),y1=fl[f+1];
        for(let k=0;k<=n;k++){if(top&&k>n*.55)continue;const z=-len/2+k*dz;for(const x of [-8.7,8.7]){cols.push([x,(y0+y1)/2,z,0,.7,y1-y0,.7]);if(top)for(const rx of [-.2,.2])for(const rz of [-.2,.2])rebar.push([x+rx,y1,z+rz,x+rx,y1+1.6+Math.random()*.6,z+rz]);}}
        if(f<3){slabs.push([0,fl[f+1]+.225,0,0,W,.45,len+1.2]);}
        else slabs.push([0,fl[4]+.225,-len/2+len*.28,0,W,.45,len*.56]);}
      for(let k=0;k<n;k++)for(const s of [-1,1])for(const f of [1,2])if(Math.random()<.45&&!(f===1&&s>0))panels.push([s*10.05,fl[f]+.45+2.0,-len/2+(k+.5)*dz,0,.22,4.0,dz-.3]);
      const place=(list,mat)=>{const im=boxes(list,mat);if(im){g.add(im);}};   // instanced, in the building's own frame
      place(cols,M.conc);place(slabs,M.conc);place(panels,M.conc);
      const rb=tubes(rebar,.05,M.rust,5);if(rb){world.remove(rb);g.add(rb);}
      // orange safety net on the top floors' open edges, and work lamps hanging under the first slab
      const net=canvasTex(64,64,c=>{c.clearRect(0,0,64,64);c.strokeStyle='rgba(255,110,20,.95)';c.lineWidth=3;for(let k=0;k<=64;k+=10){c.beginPath();c.moveTo(k,0);c.lineTo(k,64);c.stroke();c.beginPath();c.moveTo(0,k);c.lineTo(64,k);c.stroke();}},len/2,2);
      const netM=S({map:net,alphaTest:.4,side:THREE.DoubleSide,roughness:.9});
      for(const s of [-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(len,3.6),netM);m.rotation.y=PI/2;m.position.set(s*10.3,fl[3]+2.3,0);g.add(m);}
      const lampM=S({color:0xfff2d0,emissive:0xffe9b8,emissiveIntensity:2.5}),lamps=[];
      for(let k=0;k<n;k++)lamps.push([0,fl[1]-.35,-len/2+(k+.5)*dz,0,.5,.25,1.4]);const li=boxes(lamps,lampM);if(li){world.remove(li);g.add(li);}
      // the name board on the building (made-up company)
      const board=canvasTex(512,128,c=>{c.fillStyle='#1d3557';c.fillRect(0,0,512,128);c.fillStyle='#f2b705';c.fillRect(0,96,512,10);c.fillStyle='#fff';c.font='bold 54px system-ui,sans-serif';c.textAlign='center';c.fillText('NORVAL BUILD CO.',256,66);c.font='22px system-ui,sans-serif';c.fillText('Riverside Tower · Phase 2',256,122);},1,1);
      for(const s of [-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(12,3),S({map:board,roughness:.6}));m.position.set(0,fl[2]+2.5,s*(len/2+.65));m.rotation.y=s>0?0:PI;g.add(m);}
    }

    // --- 2. scaffolding under the scaffold ramp, with hand rails ---
    { const r=0,list=[],rails=[];let last=null;
      for(let j=0;j<=F.len;j+=2){const i=(F.a+j)%N,y=YR[r][i];if(y<.35){last=null;continue;}const c=OFF[r][i],hw=HWF[i]+.2,p=P[i],n=NR[i];
        const pt=(lat,yy)=>[p.x+n.x*(c+lat),yy,p.z+n.z*(c+lat)];const now={L:pt(hw,0),R:pt(-hw,0),y};
        for(const s of [hw,-hw]){const q=pt(s,0);list.push([q[0],0,q[2],q[0],y+1.1,q[2]]);}
        for(let yy=2;yy<y-.3;yy+=2){const A=pt(hw,yy),B=pt(-hw,yy);list.push([...A,...B]);}
        list.push([...pt(hw,y-.15),...pt(-hw,y-.15)]);
        if(last){for(const s of ['L','R']){const A=last[s],B=now[s];rails.push([A[0],last.y+1.05,A[2],B[0],y+1.05,B[2]],[A[0],last.y+.55,A[2],B[0],y+.55,B[2]]);
            for(let yy=2;yy<Math.min(y,last.y)-.3;yy+=2)list.push([A[0],yy,A[2],B[0],yy,B[2]]);}
          if((j/2)%2===0){const A=last.L,B=now.L;list.push([A[0],.2,A[2],B[0],Math.min(y,last.y)-.4,B[2]]);const C=last.R,D=now.R;list.push([C[0],.2,C[2],D[0],Math.min(y,last.y)-.4,D[2]]);}}
        last=now;}
      tubes(list,.06,M.galv);tubes(rails,.045,M.galv);}

    // --- 3. dirt banks under the bumps road (so the bumps look like real dirt mounds) ---
    { const r=2,pos=[],idx=[];let k=0;
      for(let j=0;j<=F.len;j++){const i=(F.a+j)%N,y=YR[r][i],c=OFF[r][i],hw=HWF[i],p=P[i],n=NR[i],fl=hw+.5+Math.max(0,y)*1.8;
        for(const s of [1,-1])pos.push(p.x+n.x*(c+s*hw),y+.01,p.z+n.z*(c+s*hw),p.x+n.x*(c+s*fl),-.05,p.z+n.z*(c+s*fl));
        if(j<F.len&&(y>.03||YR[r][(i+1)%N]>.03)){const a=j*4;idx.push(a,a+1,a+4,a+1,a+5,a+4,a+2,a+6,a+3,a+3,a+6,a+7);}}
      if(idx.length){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
        const m=new THREE.Mesh(geo,(()=>{const d=M.dirt.clone();d.side=THREE.DoubleSide;d.onBeforeCompile=M.dirt.onBeforeCompile;d.customProgramCacheKey=M.dirt.customProgramCacheKey;return d;})());m.receiveShadow=true;world.add(m);}}
    // wooden signs where the roads part (left road on the left)
    { const wood=S({map:atex('j_planks_color.jpg'),roughness:.9,color:0xb39d82}),posts=[];
      for(let q=0;q<F.order.length-1;q++){const A=F.order[q],B=F.order[q+1];let js=-1;for(let j=0;j<=F.len;j++){const i=(F.a+j)%N;if(OFF[A][i]-OFF[B][i]-2*HWF[i]>4){js=j;break;}}if(js<0)continue;
        const i=(F.a+js+3)%N,c=(OFF[A][i]+OFF[B][i])/2,x=P[i].x+NR[i].x*c,z=P[i].z+NR[i].z*c;
        const tex=canvasTex(512,128,g=>{g.fillStyle='#f2b705';g.fillRect(0,0,512,128);g.fillStyle='#161616';g.fillRect(0,0,512,10);g.fillRect(0,118,512,10);g.font='bold 40px system-ui,sans-serif';g.textBaseline='middle';g.textAlign='left';g.fillText('◀ '+F.routes[A].name,16,64);g.textAlign='right';g.fillText(F.routes[B].name+' ▶',496,64);g.fillRect(254,20,4,88);},1,1);
        const board=new THREE.Mesh(new THREE.BoxGeometry(4.6,1.15,.1),[wood,wood,wood,wood,S({map:tex,roughness:.7}),wood]);board.position.set(x,2.3,z);board.lookAt(x-T[i].x,2.3,z-T[i].z);board.castShadow=true;world.add(board);
        for(const w2 of [-1.9,1.9])posts.push([x+NR[i].x*w2,0,z+NR[i].z*w2,x+NR[i].x*w2,2.9,z+NR[i].z*w2]);colliders.push({x,z,r:2});}
      tubes(posts,.07,M.galv);}

    // --- 4. the tower crane that swings a load of steel beams across the road ---
    { const i=nearIdx(-152,-35),p=P[i],n=NR[i],t=T[i],out=Math.sign(((p.x)*n.x+(p.z)*n.z))||1;   // put the mast on the outer side
      const mx=p.x+n.x*out*24,mz=p.z+n.z*out*24,H=32,jib=46,ry=Math.atan2(-(p.z-mz),(p.x-mx));
      const cr=towerCrane(M,mx,mz,H,jib,ry);colliders.push({x:mx,z:mz,r:4});
      const reach=Math.hypot(p.x-mx,p.z-mz);   // trolley right above the road
      const trolley=new THREE.Mesh(new THREE.BoxGeometry(1.6,.7,1.9),M.dark);trolley.position.set(reach,.1,0);cr.top.add(trolley);
      const pivot=V(p.x,H+1.2-.4,p.z),cable=pivot.y-(p.y+1.25);   // the cable hangs from the trolley; at the bottom of the swing the beams pass ~1 m above the road
      const load=new THREE.Group();world.add(load);
      const beamG=new THREE.BoxGeometry(.5,.55,6.5),beamM=S({color:0x9b3b22,roughness:.55,metalness:.6});
      for(const [x,y] of [[-.55,0],[0,0],[.55,0],[-.28,.55],[.28,.55]]){const b=new THREE.Mesh(beamG,beamM);b.position.set(x,y,0);b.castShadow=true;load.add(b);}
      const hook=new THREE.Mesh(new THREE.BoxGeometry(.7,.9,.5),M.yellow);hook.position.y=3.2;load.add(hook);
      const chainM=new THREE.LineBasicMaterial({color:0x222222});for(const z of [-2.6,2.6]){const lg=new THREE.BufferGeometry().setFromPoints([V(0,3.0,0),V(0,.3,z)]);load.add(new THREE.Line(lg,chainM));}
      const cg=new THREE.BufferGeometry().setFromPoints([V(0,0,0),V(0,1,0)]),cl=new THREE.Line(cg,chainM);world.add(cl);keep(load);
      // yellow-black warning stripes on the road under the swing
      const stripe=canvasTex(256,64,c=>{c.fillStyle='#f2b705';c.fillRect(0,0,256,64);c.fillStyle='#161616';for(let x=-64;x<256;x+=48){c.beginPath();c.moveTo(x,64);c.lineTo(x+24,64);c.lineTo(x+48,0);c.lineTo(x+24,0);c.fill();}},4,1);
      for(const d of [-5,5]){const q=(i+Math.round(d/SPACING)+N)%N,m=new THREE.Mesh(new THREE.PlaneGeometry(HW*2,1.2).rotateX(-PI/2),S({map:stripe,roughness:.7}));m.position.set(P[q].x,P[q].y+.035,P[q].z);m.rotation.y=HEAD[q];m.receiveShadow=true;world.add(m);}
      const sign=canvasTex(256,256,c=>{c.fillStyle='#f2b705';c.beginPath();c.moveTo(128,10);c.lineTo(246,236);c.lineTo(10,236);c.closePath();c.fill();c.lineWidth=12;c.strokeStyle='#161616';c.stroke();c.fillStyle='#161616';c.font='bold 120px sans-serif';c.textAlign='center';c.fillText('!',128,212);},1,1);
      const si=(i-Math.round(40/SPACING)+N)%N;for(const s of [1,-1]){const q=side(si,s*(HW+2.5)),post=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,2.6,8),M.galv);post.position.set(q.x,1.3,q.z);world.add(post);
        const pl=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.3),S({map:sign,alphaTest:.5,side:THREE.DoubleSide,roughness:.6}));pl.position.set(q.x,2.4,q.z);pl.rotation.y=HEAD[si]+PI;world.add(pl);colliders.push({x:q.x,z:q.z,r:.3});}
      const pos=V(0,0,0);
      swing={i,n:V(n.x,0,n.z).normalize(),pivot,cable,load,cl,cg,pos,beamAxis:Math.atan2(t.x,t.z),hits:0};def._swing=swing;}

    // --- 5. a second, taller crane beside a concrete tower in the infield, slowly turning ---
    { let best=null;for(let k=0;k<300;k++){const x=r2(120),z=r2(120);const d=distToTrack(x,z);if(d>42&&(!best||d>best.d))best={x,z,d};}
      if(best){const {x,z}=best,g=new THREE.Group();g.position.set(x,0,z);world.add(g);const fl=3.6,FL=9,W=22,cols=[],slabs=[],rb=[];
        for(let f=0;f<FL;f++){for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){if(f===FL-1&&a+b>0)continue;cols.push([a*W*.45,f*fl+fl/2,b*W*.45,0,.8,fl,.8]);if(f===FL-1)rb.push([x+a*W*.45,FL*fl,z+b*W*.45,x+a*W*.45,FL*fl+1.8,z+b*W*.45]);}
          slabs.push([0,(f+1)*fl,0,0,W,.4,W]);}
        const core=[[0,FL*fl/2+1,0,0,6,FL*fl+2,6]];
        const ci=boxes(cols,M.conc);world.remove(ci);g.add(ci);const si=boxes(slabs.slice(0,FL-1),M.conc);world.remove(si);g.add(si);const co=boxes(core,M.conc);world.remove(co);g.add(co);
        tubes(rb,.06,M.rust,5);colliders.push({x,z,r:W*.6});
        const cr=towerCrane(M,x+W*.5+4,z,FL*fl+14,38,0);keep(cr.top);slew=cr.top;colliders.push({x:x+W*.5+4,z,r:4});}}

    // --- 6. machines: excavators (one digging), dump trucks, site cabins ---
    { const spot=(need,tries=400)=>{for(let k=0;k<tries;k++){const x=r2(180),z=r2(180);if(free(x,z,need))return {x,z};}return null;};
      for(let k=0;k<4;k++){const s=spot(16);if(!s)continue;const ex=excavator(M);ex.g.position.set(s.x,0,s.z);ex.g.rotation.y=rnd()*TAU;ex.up.rotation.y=r2(1.2);world.add(ex.g);colliders.push({x:s.x,z:s.z,r:3});
        if(k===0){keep(ex.g);digger=ex;}   // this one digs
        const pile=new THREE.Mesh(lumpy(new THREE.ConeGeometry(4.5,3.2,24,4),.12,.5),M.dirt);pile.position.set(s.x+Math.sin(ex.g.rotation.y+ex.up.rotation.y)*7,1.4,s.z+Math.cos(ex.g.rotation.y+ex.up.rotation.y)*7);pile.receiveShadow=true;pile.castShadow=true;world.add(pile);}
      for(let k=0;k<4;k++){const s=spot(14);if(!s)continue;const tk=dumpTruck(M,k===1);tk.position.set(s.x,0,s.z);tk.rotation.y=rnd()*TAU;world.add(tk);colliders.push({x:s.x,z:s.z,r:3.5});}
      // site offices: cabins stacked two high near the start, with stairs
      const i=nearIdx(-60,-151),n=NR[i],out=Math.sign((P[i].x*n.x+P[i].z*n.z))||1,h=HEAD[i];
      for(let k=0;k<3;k++){const q=side((i+Math.round((k*7-7)/SPACING)+N)%N,out*(HW+11));if(!free(q.x,q.z,HW+8))continue;cabin(M,q.x,0,q.z,h);if(k<2)cabin(M,q.x,2.72,q.z,h);colliders.push({x:q.x,z:q.z,r:3});}
      // gravel and sand piles
      const piles=[];scatter(26,9,(x,z)=>{const s=1.2+rnd()*1.6;piles.push([x,z,s]);colliders.push({x,z,r:3.5*s});});
      for(const [x,z,s] of piles){const m=new THREE.Mesh(lumpy(new THREE.ConeGeometry(3.2,2.4,22,4),.14,.7),rnd()<.5?M.gravel:M.dirt);m.scale.set(s,s*(.7+rnd()*.4),s);m.position.set(x,s*.9,z);m.castShadow=m.receiveShadow=true;world.add(m);}
    }

    // --- 7. building materials: concrete pipes, rebar bundles, pallets of blocks, plywood stacks, a generator, portable toilets ---
    { const pipes=[],rebarB=[],blocks=[],ply=[],cones=[],toilets=[];
      scatter(16,8,(x,z)=>{const a=rnd()*TAU;for(let k=0;k<3;k++){const off=k<2?(k-.5)*2.1:0,y=k<2?.95:2.7;pipes.push([x+Math.cos(a)*off,y,z-Math.sin(a)*off,a]);}colliders.push({x,z,r:2.6});});
      scatter(16,7,(x,z)=>{const a=rnd()*TAU;for(let k=0;k<14;k++){const dx=r2(.35),dy=.1+Math.random()*.4;rebarB.push([x+dx-Math.sin(a)*3,dy,z-Math.cos(a)*3+dx,x+dx+Math.sin(a)*3,dy,z+Math.cos(a)*3+dx]);}colliders.push({x,z,r:1.5});});
      scatter(30,7,(x,z)=>{const a=rnd()*TAU;blocks.push([x,.55,z,a,1.3,.95,1.3]);if(rnd()<.5)blocks.push([x,1.5,z,a,1.3,.95,1.3]);colliders.push({x,z,r:1.2});});
      scatter(14,7,(x,z)=>{const a=rnd()*TAU;ply.push([x,.6,z,a,2.4,1.2,1.25]);colliders.push({x,z,r:1.6});});
      scatter(5,9,(x,z)=>{const a=rnd()*TAU;for(let k=0;k<3;k++)toilets.push([x+Math.cos(a)*k*1.4,1.15,z-Math.sin(a)*k*1.4,a,1.25,2.3,1.25]);colliders.push({x,z,r:2.5});});
      if(pipes.length){const pg=new THREE.CylinderGeometry(1,1,2.4,24,1,true).rotateZ(PI/2),pm=M.conc.clone();pm.side=THREE.DoubleSide;pm.onBeforeCompile=M.conc.onBeforeCompile;pm.customProgramCacheKey=M.conc.customProgramCacheKey;
        boxes(pipes.map(([x,y,z,a])=>[x,y,z,a,1,1,1]),pm,pg);}
      tubes(rebarB,.04,M.rust,4);
      boxes(blocks,S({color:0x9d9a94,roughness:.95,map:atex('construction/concrete_color.jpg',{rep:[1,1]})}));
      boxes(ply,M.ply);
      boxes(toilets,S({color:0x2f6fdb,roughness:.5}),new THREE.BoxGeometry(1,1,1),[0x2f6fdb,0x2f6fdb,0x26a269]);
    }

    // --- 7b. storage containers (stacked) and new foundations: low concrete walls with rebar cages sticking up ---
    { const cont=[],cols=[0x2f6f9f,0xb5392b,0x2e7d4f,0xc98a2b,0x6b6f75];
      scatter(9,10,(x,z,n)=>{const a=rnd()*TAU;cont.push([x,1.3,z,a,2.45,2.6,6.05]);if(n%3===0)cont.push([x,3.92,z,a+r2(.06),2.45,2.6,6.05]);colliders.push({x:x+Math.sin(a)*1.8,z:z+Math.cos(a)*1.8,r:2},{x:x-Math.sin(a)*1.8,z:z-Math.cos(a)*1.8,r:2});});
      const cm=S({map:atex('construction/iron_color.jpg',{rep:[4,1]}),normalMap:atex('construction/iron_normal.jpg',{rep:[4,1],srgb:false}),roughness:.5,metalness:.5});
      boxes(cont,cm,new THREE.BoxGeometry(1,1,1),cont.map((_,k)=>cols[k%cols.length]));
      const walls=[],cages=[];
      scatter(5,14,(x,z)=>{const a=rnd()*TAU,w=10+rnd()*8,d=8+rnd()*6,ca=Math.cos(a),sa=Math.sin(a),P2=(u,v)=>[x+u*ca+v*sa,z-u*sa+v*ca];
        for(const [u,v,L,rot] of [[0,-d/2,w,0],[0,d/2,w,0],[-w/2,0,d,1],[w/2,0,d,1]]){const [px,pz]=P2(u,v);walls.push([px,.6,pz,a+(rot?PI/2:0),L,1.2,.35]);
          for(let k=-L/2+.4;k<L/2;k+=.6){const [qx,qz]=rot?P2(u,v+k):P2(u+k,v);cages.push([qx,1.2,qz,qx,2.4+Math.random()*.4,qz]);}}
        colliders.push({x,z,r:Math.max(w,d)*.55});});
      boxes(walls,M.conc);tubes(cages,.035,M.rust,4);}

    // --- 8. orange-and-white plastic barriers on the outside of corners, and cones ---
    { const bar=[],cones=[];
      for(let i=0;i<N;i+=2){if(GAP[i]||P[i].y>.3||FKI[i]>=0||Math.abs(TURN[i])<.07)continue;const s=-Math.sign(TURN[i]),q=side(i,s*(HW+1.6));if(!free(q.x,q.z,HW+1.2))continue;
        bar.push([q.x,.5,q.z,HEAD[i],.55,1,SPACING*2-.15]);colliders.push({x:q.x,z:q.z,r:.8});}
      for(let i=0;i<N;i+=9){if(GAP[i]||P[i].y>.3||FKI[i]>=0)continue;for(const s of [1,-1]){if(rnd()<.6)continue;const q=side(i,s*(HW+.9));if(!free(q.x,q.z,HW+.6))continue;cones.push([q.x,.38,q.z,0,1,1,1]);}}
      const bg=rbox(.55,1,1.9,.15);boxes(bar.map(b=>[b[0],b[1],b[2],b[3],1,1,b[6]/1.9]),S({color:0xffffff,roughness:.45}),bg,[0xe8620c,0xf3f3f0]);
      boxes(cones,S({color:0xe8620c,roughness:.5}),new THREE.ConeGeometry(.3,.76,16));}

    // --- 9. the site fence all round (mesh panels on concrete feet) with banners, and floodlight towers ---
    { const L=192,step=3.5,pan=[],feet=[],ban=[];
      for(const [ax,az,bx,bz] of [[-L,-L,L,-L],[L,-L,L,L],[L,L,-L,L],[-L,L,-L,-L]]){const len=Math.hypot(bx-ax,bz-az),n=Math.floor(len/step),a=Math.atan2(bx-ax,bz-az);
        for(let k=0;k<n;k++){const t=(k+.5)/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t;pan.push([x,1.1,z,a+PI/2,step-.05,2.0,1]);feet.push([x-(bx-ax)/n*.5,.12,z-(bz-az)/n*.5,a,.4,.24,.7]);if(k%9===4)ban.push([x,1.1,z,a+PI/2,step-.2,1.2,1]);}}
      const fence=canvasTex(128,64,c=>{c.clearRect(0,0,128,64);c.strokeStyle='#c9ced3';c.lineWidth=5;c.strokeRect(2,2,124,60);c.lineWidth=1.5;for(let x=0;x<128;x+=8){c.beginPath();c.moveTo(x,0);c.lineTo(x,64);c.stroke();}for(let y=0;y<64;y+=8){c.beginPath();c.moveTo(0,y);c.lineTo(128,y);c.stroke();}},1,1);
      const fm=S({map:fence,alphaTest:.35,side:THREE.DoubleSide,roughness:.4,metalness:.7});
      boxes(pan,fm,new THREE.PlaneGeometry(1,1));boxes(feet,M.conc);
      const banner=canvasTex(512,160,c=>{c.fillStyle='#1d3557';c.fillRect(0,0,512,160);c.fillStyle='#f2b705';c.fillRect(0,0,512,14);c.fillRect(0,146,512,14);c.fillStyle='#fff';c.font='bold 56px system-ui,sans-serif';c.textAlign='center';c.fillText('NORVAL BUILD CO.',256,84);c.font='26px system-ui,sans-serif';c.fillText('Hard hats on site · Building your future',256,126);},1,1);
      boxes(ban,S({map:banner,side:THREE.DoubleSide,roughness:.7}),new THREE.PlaneGeometry(1,1));
      const lightsM=S({color:0xfffaf0,emissive:0xfff3d6,emissiveIntensity:1.2}),poles=[],heads=[];
      for(let k=0;k<8;k++){const i=Math.floor(k*N/8+20)%N,s=k%2?1:-1,q=side(i,s*(HW+7));if(!free(q.x,q.z,HW+5))continue;poles.push([q.x,0,q.z,q.x,14,q.z]);heads.push([q.x,14.3,q.z,HEAD[i],2.6,.9,.5]);colliders.push({x:q.x,z:q.z,r:.4});}
      tubes(poles,.18,M.galv,8);boxes(heads,lightsM);}

    // --- 9b. ground variety: big patches of gravel and dark wet mud, so the yard never looks flat and empty ---
    { const gm=S({map:atex('construction/gravel_color.jpg',{rep:[3,3]}),normalMap:atex('construction/gravel_normal.jpg',{rep:[3,3],srgb:false}),roughness:.95,color:0x847e76,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      const mm=S({map:atex('construction/ground_color.jpg',{rep:[3,3]}),roughness:.6,color:0x6e5a48,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      for(let k=0;k<34;k++){const x=r2(185),z=r2(185);if(distToTrack(x,z)<HW+4)continue;const R=6+rnd()*14,g2=new THREE.CircleGeometry(R,28),pa=g2.attributes.position;
        for(let v=1;v<pa.count;v++){const a=Math.atan2(pa.getY(v),pa.getX(v)),f=1+.22*Math.sin(a*3+k)+.12*Math.sin(a*7+k*2);pa.setXY(v,pa.getX(v)*f,pa.getY(v)*f*.7);}
        const m=new THREE.Mesh(g2.rotateX(-PI/2),k%3?gm:mm);m.position.set(x,.012,z);m.rotation.y=rnd()*TAU;m.receiveShadow=true;world.add(m);}
      // a cement mixer truck
      for(let k=0;k<2;k++){let s2=null;for(let q=0;q<300&&!s2;q++){const x=r2(180),z=r2(180);if(free(x,z,14))s2={x,z};}if(!s2)continue;
        const g=dumpTruck(M,false);g.children.filter(c=>c.position.z<0&&c.position.y>1.3).forEach(c=>g.remove(c));
        const drum=new THREE.Mesh(new THREE.CylinderGeometry(1.0,1.35,4.6,24,1).rotateX(PI/2-.25),S({color:0xe6e8ea,roughness:.35,metalness:.3}));drum.position.set(0,2.75,-1.3);g.add(drum);
        const st=new THREE.Mesh(new THREE.CylinderGeometry(.6,.9,1.3,16).rotateX(PI/2-.25),M.orange);st.position.set(0,2.4,-3.8);g.add(st);
        g.position.set(s2.x,0,s2.z);g.rotation.y=rnd()*TAU;world.add(g);colliders.push({x:s2.x,z:s2.z,r:3.5});}}

    // --- 10. muddy puddles beside the road ---
    { const pm=S({color:0x3b3227,roughness:.04,metalness:.1,envMapIntensity:1.4});
      for(let k=0;k<26;k++){const i=Math.floor(rnd()*N);if(P[i].y>.2||FKI[i]>=0||GAP[i])continue;const s=rnd()<.5?1:-1,q=side(i,s*(HW+1.5+rnd()*5));if(!free(q.x,q.z,HW+.5))continue;
        const gg=new THREE.CircleGeometry(1+rnd()*1.6,20),pa=gg.attributes.position;for(let v=1;v<pa.count;v++){const a=Math.atan2(pa.getY(v),pa.getX(v)),f=1+.25*Math.sin(a*3+k)+.12*Math.sin(a*5);pa.setXY(v,pa.getX(v)*f*1.5,pa.getY(v)*f);}
        const m=new THREE.Mesh(gg.rotateX(-PI/2),pm);m.position.set(q.x,.025,q.z);m.rotation.y=rnd()*TAU;m.receiveShadow=true;world.add(m);}}
  },

  frame(dt){
    const live=state==='race'||state==='done',t=live?raceT:performance.now()/1000;
    if(slew)slew.rotation.y+=dt*.05;
    if(digger){const a=Math.sin(t*.9);digger.boom.rotation.x=-.12+.22*a;digger.stick.rotation.x=.25*Math.sin(t*.9+1.1);digger.up.rotation.y+=dt*.12*Math.sign(Math.sin(t*.25));}
    if(!swing)return;
    const w=swing,th=.27*Math.sin(t*TAU/5.2),s=Math.sin(th),c=Math.cos(th);   // a pendulum across the road (5.2 s each way and back)
    w.pos.copy(w.pivot).addScaledVector(w.n,w.cable*s);w.pos.y-=w.cable*c;
    w.load.position.copy(w.pos);w.load.rotation.set(0,w.beamAxis,0);
    const pa=w.cg.attributes.position;pa.setXYZ(0,w.pivot.x,w.pivot.y,w.pivot.z);pa.setXYZ(1,w.pos.x,w.pos.y+3.4,w.pos.z);pa.needsUpdate=true;w.cg.computeBoundingSphere();
    if(state!=='race')return;
    for(const k of karts){if(!k.mine||k.gone||k.rail)continue;
      const dx=k.pos.x-w.pos.x,dz=k.pos.z-w.pos.z,lat=dx*w.n.x+dz*w.n.z,along=dx*w.n.z-dz*w.n.x;   // along = along the beams (the road direction)
      if(Math.abs(lat)<1.7&&Math.abs(along)<3.6&&k.pos.y+1.1>w.pos.y-.3&&k.pos.y<w.pos.y+.9&&!(k.hazCool>raceT)){k.hazCool=raceT+1.5;hitKart(k);w.hits++;
        const push=(lat>=0?1:-1)*2.2;k.pos.x+=w.n.x*push;k.pos.z+=w.n.z*push;if(k===player)flash('Watch the crane!','gold');}}
  },
});
})();
