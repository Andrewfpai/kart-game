/* Alpine Pass: stacked hairpins climb 40 m to a snowy summit, a 3-way choice (tunnel, ridge road, ski jump), then a fast run down.
   Pictures: Poly Haven (CC0): sky table_mountain_2_puresky, meadow aerial_grass_rock. Flowers and cow hide are drawn by a script.
   This map makes its own mountain ground (so roads stacked above each other work), its own guard rails and scenery. */
(function(){
const A='alpine/';
// the track: a start straight, five rows of hairpins up the east side, the summit road (where it splits) and a sweeping run down the west side
const CTRL=[[-70,-150],[-21.2,-150],[27.5,-150],[76.2,-150],[125,-150],[145.6,-143.3],[158.3,-125.8],[158.3,-104.2],[145.6,-86.7],[125,-80],[98.5,-80],[72,-80],
  [59.1,-75.8],[51.1,-64.8],[51.1,-51.2],[59.1,-40.2],[72,-36],[98.5,-36],[125,-36],[137.9,-31.8],[145.9,-20.8],[145.9,-7.2],[137.9,3.8],[125,8],[98.5,8],[72,8],
  [59.1,12.2],[51.1,23.2],[51.1,36.8],[59.1,47.8],[72,52],[96,52],[120,52],[140,57.4],[154.6,72],[160,92],[160,120],[154.6,140],[140,154.6],[120,160],[83.3,160],
  [46.7,160],[10,160],[-26.7,160],[-63.3,160],[-100,160],[-120,154.6],[-134.6,140],[-140,120],[-140,70],[-128,25],[-150,-15],[-150,-60],[-150,-110],[-145.3,-127.5],[-132.5,-140.3]];

// the natural mountain land (before it is shaped around the roads): a big peak inside the track, land rising to the north, high ridges all round
let seed=419;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const ridge=(x,z)=>1-Math.abs(Math.sin(x*.021+Math.sin(z*.013)*1.7)*Math.cos(z*.017+Math.sin(x*.011)*1.3));
function nat(x,z){const rg=ridge(x,z);
  const pk=Math.exp(-(((x+45)/78)**2+((z-5)/92)**2)),peak=pk*(100*(.72+.28*rg)+10*Math.abs(hillN(x*2.1,z*2.4)));
  const north=30*sstep(-80,175,z)*(.6+.4*rg);
  const rf=sstep(215,305,Math.max(Math.abs(x),Math.abs(z))),rim=rf*(80*(.6+.4*rg)+14*Math.abs(hillN(x*2.3,z*2.1))+6*Math.abs(Math.sin(x*.13)*Math.sin(z*.11)));
  return Math.max(-1,1+hillN(x,z)*3+Math.max(peak,north)+rim);}

function build(def){seed=419;
  // the far mountain ring: grey granite with snow (instead of the reddish rock it gets by default)
  const cliffT=texCache['cliff_color.jpg|1,1'];for(const o of world.children)if(o.isMesh&&o.material&&o.material.map===cliffT&&o.geometry.index&&o.geometry.index.count>100000)o.material=triMat('vrock',{scale:.025,snow:42,color:0xd2d0cc});
  // each summit road as a table: index along the track -> its road point (no entry = a gap); OFF/YR/GR come from here
  const RT=FORKS.map(F=>F.routes.map(()=>new Map()));for(const q of ROADPTS)if(q.r>=0)RT[FKI[q.i]][q.r].set(q.i,q);
  const rp=(F,r,i)=>RT[F.k][r].get(i),latOf=(q)=>(q.x-P[q.i].x)*NR[q.i].x+(q.z-P[q.i].z)*NR[q.i].z;
  // 1. the engine's raised-road body is replaced by real ground and steel guard rails
  const wt=texCache['wall_color.jpg|1,1'];for(const o of [...world.children])if(o.isMesh&&!o.isInstancedMesh&&o.material&&o.material.map===wt)world.remove(o);   // the concrete body under raised roads
  const S=o=>new THREE.MeshStandardMaterial(o);

  // 2. every road point (main road and the three summit roads), with its slope, so the ground can hug the roads
  const pts=[];
  for(const q of ROADPTS){if(q.bridge)continue;const sl=q.r>=0?slopeS(q.i,q.r):SLOPE[q.i];pts.push({x:q.x,z:q.z,y:q.y,hw:q.hw,i:q.i,sl:Math.max(-1,Math.min(1,sl))});}
  for(const F of FORKS)F.routes.forEach((R,r)=>{for(const jp of R.jumps||[]){if(!jp.len)continue;   // under the ski jump: a deep dip
    const at=F.a+Math.round(jp.u*F.len),g=Math.round(jp.len/SPACING),lq=rp(F,r,(at+g+2)%N),land=lq?lq.y:P[at%N].y;
    for(let k=1;k<=g;k++){const i=(at+k)%N,c=R.off||0;pts.push({x:P[i].x+NR[i].x*c,z:P[i].z+NR[i].z*c,y:land-7,hw:7,i,sl:0,pit:true});}}});
  const cell=20,hash=new Map();for(const q of pts){const k=Math.floor(q.x/cell)+','+Math.floor(q.z/cell);let b=hash.get(k);if(!b)hash.set(k,b=[]);b.push(q);}
  const surf=(q,x,z)=>q.pit?q.y:q.y+q.sl*Math.max(-SPACING,Math.min(SPACING,(x-q.x)*T[q.i].x+(z-q.z)*T[q.i].z));

  // 3. the ground: right under each road it sits just below the road; between stacked rows it slopes from one road to the next; further away it becomes the natural mountain
  const n=257,size=640,step=size/(n-1),x0=-size/2,h=new Float32Array(n*n),near=new Float32Array(n*n);
  for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){const x=x0+ix*step,z=x0+iz*step,cx=Math.floor(x/cell),cz=Math.floor(z/cell);
    let ws=0,wy=0,emin=1e9,under=1e9;
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const B=hash.get((cx+a)+','+(cz+b));if(!B)continue;
      for(const q of B){const d=Math.hypot(q.x-x,q.z-z);if(d>44)continue;const e=d-q.hw,y=surf(q,x,z);
        if(d<q.hw+1.6)under=Math.min(under,y);if(e<emin)emin=e;const w=1/Math.max(.6,e)**2;ws+=w;wy+=w*y;}}
    let H=nat(x,z);
    if(ws>0){const rh=wy/ws-.3,t=sstep(1.5,26,emin);H=rh+(H-rh)*t;if(under<1e9)H=Math.min(H,under-.3);}
    h[iz*n+ix]=H;near[iz*n+ix]=emin;}
  TERR={n,step,x0,h,edge:60};   // the game reads the ground height from here (off-road, jumps, tree placement)

  const g=new THREE.PlaneGeometry(size,size,n-1,n-1);g.rotateX(-PI/2);const pa=g.attributes.position;
  for(let i=0;i<pa.count;i++){const ix=Math.round((pa.getX(i)-x0)/step),iz=Math.round((pa.getZ(i)-x0)/step);pa.setY(i,h[iz*n+ix]);}
  g.computeVertexNormals();const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,pa.getX(i)/4,pa.getZ(i)/4);
  const groundM=S({map:atex('grass_color.jpg'),normalMap:atex('grass_normal.jpg',{srgb:false}),normalScale:new THREE.Vector2(.6,.6),roughness:.96,color:0xc9d6b0});
  const U={meadow:{value:atex(A+'meadow_color.jpg')},rock:{value:atex('cliff_color.jpg')},snow:{value:atex('snow_color.jpg')}};
  groundM.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);injectWorldPos(sh);
    sh.vertexShader=sh.vertexShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n  vWN=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader=sh.fragmentShader.replace('varying vec3 vWP;','varying vec3 vWP;\nvarying vec3 vWN;\nuniform sampler2D meadow;\nuniform sampler2D rock;\nuniform sampler2D snow;').replace('#include <map_fragment>',`#include <map_fragment>
    vec3 md=pow(texture2D(meadow,vWP.xz*.022).rgb,vec3(2.2));diffuseColor.rgb=mix(diffuseColor.rgb,md*vec3(1.05,1.2,1.0),.5);   // alpine meadow seen from afar, fine grass up close
    float pn=sin(vWP.x*.031+.7)*sin(vWP.z*.027)+.5*sin(vWP.x*.083+vWP.z*.061);diffuseColor.rgb*=.92+.12*pn;
    vec3 n=normalize(vWN),an=pow(abs(n),vec3(3.0));an/=an.x+an.y+an.z;
    vec3 rk=pow(texture2D(rock,vWP.zy*.06).rgb*an.x+texture2D(rock,vWP.xz*.06).rgb*an.y+texture2D(rock,vWP.xy*.06).rgb*an.z,vec3(2.2));
    rk=mix(vec3(dot(rk,vec3(.3,.5,.2))),rk,.35)*1.15;   // grey granite, not red soil
    float steep=smoothstep(.8,.6,n.y)+smoothstep(.62,.9,pn)*smoothstep(30.0,60.0,vWP.y)*.6;diffuseColor.rgb=mix(diffuseColor.rgb,rk*.95,clamp(steep,0.0,1.0));   // rock on steep slopes and high up
    float sl=smoothstep(.45,.75,n.y)*smoothstep(44.0,62.0,vWP.y+pn*7.0+sin(vWP.x*.05)*4.0);
    float snp=smoothstep(.3,.9,pn)*smoothstep(33.0,40.0,vWP.y)*smoothstep(.7,.85,n.y);   // snow patches by the summit road
    vec3 sn=pow(texture2D(snow,vWP.xz*.12).rgb,vec3(2.2))*.78;float brk=smoothstep(.25,.65,.5+.5*sin(vWP.x*.11+sin(vWP.z*.07)*2.0)*sin(vWP.z*.09+vWP.x*.03));sl*=.55+.45*brk;diffuseColor.rgb=mix(diffuseColor.rgb,sn,clamp(max(sl,snp*.85),0.0,1.0)*(1.0-.75*smoothstep(.72,.5,n.y)));   // rock shows through on the steepest parts`);};
  groundM.customProgramCacheKey=()=>'alpineGround';
  const ground=new THREE.Mesh(g,groundM);ground.receiveShadow=true;world.add(ground);

  // 4. the summit roads: tunnel through the rock, a wooden ski-jump ramp, signs where the roads part
  const n0=world.children.length;
  CAVES=[];for(const F of FORKS)F.routes.forEach((R,r)=>{if(R.cave)caveMesh(F,r);if(R.bridge)bridgeMesh(F,r);});
  forkDecor(def);
  const moss=texCache['j_rock_color.jpg|1,1'],granite=triMat('vrock',{scale:.09,color:0xdedbd6,side:THREE.DoubleSide});   // the tunnel hill and strip rocks in grey alpine granite, not jungle moss
  for(const o of world.children.slice(n0))if(o.material&&o.material.map===moss)o.material=granite;
  const fs=[];   // earth/rock sides under the edges of the summit roads (where they stand above the ground next to them)
  for(const F of FORKS)for(let r=0;r<F.K;r++){const pos=[],idx=[],rk=triMat('cliff',{scale:.08,color:0xb8b0a6,side:THREE.DoubleSide});
    for(let j=0;j<=F.len;j++){const i=(F.a+j)%N,q=rp(F,r,i)||rp(F,r,(i+1)%N)||{x:P[i].x,z:P[i].z,y:P[i].y,i},p=P[i],nr=NR[i],c=latOf(Object.assign({},q,{i})),hw=HWF[i]+.05,y=q.y+.01;
      for(const w of [1,-1])pos.push(p.x+nr.x*(c+w*hw),y,p.z+nr.z*(c+w*hw),p.x+nr.x*(c+w*(hw+1.5)),y-9,p.z+nr.z*(c+w*(hw+1.5)));
      if(j<F.len&&rp(F,r,i)&&rp(F,r,(i+1)%N)&&!F.bridgeAt(i,r)&&!F.bridgeAt(i+1,r)){const a=j*4;idx.push(a,a+1,a+4,a+1,a+5,a+4,a+2,a+6,a+3,a+3,a+6,a+7);}}
    if(idx.length){const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));gg.setIndex(idx);gg.computeVertexNormals();const m=new THREE.Mesh(gg,rk);m.receiveShadow=true;world.add(m);fs.push(m);}}

  // 5. galvanised steel guard rails along the mountain road (outside the kart walls, so karts never clip them)
  const posts=[],rails=[],o=new THREE.Object3D(),strands=[];let cur=null,lastKey='';
  const railSide=(key,i,c,hw,y,side)=>{if(key!==lastKey||!cur){cur=[];strands.push(cur);lastKey=key;}const p=P[i],nr=NR[i],l=c+side*(hw+1.7),pt=[p.x+nr.x*l,y,p.z+nr.z*l];cur.push(pt);posts.push(pt);};
  for(const s of [1,-1]){cur=null;for(let i=0;i<N;i+=3){const y=P[i].y;if(FKI[i]>=0||y<1.2){cur=null;continue;}railSide('m'+s,i,0,HW,y,s);}}
  for(const F of FORKS)F.routes.forEach((R,r)=>{const side=r===F.order[0]?1:r===F.order[F.K-1]?-1:0;if(!side)return;cur=null;
    for(let j=0;j<=F.len;j+=3){const i=(F.a+j)%N,q=rp(F,r,i);if(!q||F.caveAt(i,r)||F.bridgeAt(i,r)){cur=null;continue;}railSide('f'+r,i,latOf(q),HWF[i],q.y,side);}});
  for(const st of strands)for(let k=0;k+1<st.length;k++){const a=st[k],b=st[k+1],L=Math.hypot(b[0]-a[0],b[2]-a[2]);if(L>8||L<.3)continue;   // a rail between neighbouring posts
    rails.push([(a[0]+b[0])/2,(a[1]+b[1])/2+.55,(a[2]+b[2])/2,Math.atan2(b[0]-a[0],b[2]-a[2]),Math.atan2(b[1]-a[1],L),L+.1]);}
  const steel=S({color:0xb9bec4,roughness:.4,metalness:.8}),postG=new THREE.BoxGeometry(.14,1.1,.14),railG=new THREE.BoxGeometry(.07,.32,1);
  const pm=new THREE.InstancedMesh(postG,steel,posts.length);posts.forEach(([x,y,z],k)=>{o.position.set(x,y+.25,z);o.rotation.set(0,0,0);o.scale.set(1,1,1);o.updateMatrix();pm.setMatrixAt(k,o.matrix);});
  const rm=new THREE.InstancedMesh(railG,steel,Math.max(1,rails.length));rails.forEach(([x,y,z,yaw,pit,L],k)=>{o.position.set(x,y,z);o.rotation.set(-pit,yaw,0,'YXZ');o.scale.set(1,1,L);o.updateMatrix();rm.setMatrixAt(k,o.matrix);});
  rm.count=rails.length;for(const m of [pm,rm]){m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;world.add(m);}

  // helpers for placing things on the mountain
  const gAt=(x,z)=>terrainAt(x,z),slopeAt=(x,z)=>Math.hypot(gAt(x+1,z)-gAt(x-1,z),gAt(x,z+1)-gAt(x,z-1))/2;
  const edgeD=(x,z)=>{const ix=Math.round((x-x0)/step),iz=Math.round((z-x0)/step);return ix<0||iz<0||ix>=n||iz>=n?1e9:near[iz*n+ix];};
  const clearOf=[];   // places kept free of trees (chalet, stations)

  // 6. a stone-and-wood chalet with a balcony and red flowers, near the start
  { const cx=12,cz=-116,ry=0,gr=new THREE.Group();let base=1e9;for(const [a,b] of [[-8,-6],[8,-6],[-8,6],[8,6]])base=Math.min(base,gAt(cx+a,cz+b));
    gr.position.set(cx,base,cz);gr.rotation.y=ry;world.add(gr);clearOf.push([cx,cz,16]);colliders.push({x:cx,z:cz,r:9});
    const stone=triMat('stone',{scale:.35,color:0xd9d2c8}),wood=triMat('j_planks',{scale:.45,color:0xa57650}),roofM=S({color:0x4a3328,roughness:.85}),white=S({color:0xf4f1ea,roughness:.5}),glass=S({color:0x223038,roughness:.08,metalness:.3});
    const add=(geo,m,x,y,z,rx=0,rz=0)=>{const q=new THREE.Mesh(geo,m);q.position.set(x,y,z);q.rotation.set(rx,0,rz);q.castShadow=q.receiveShadow=true;gr.add(q);return q;};
    const top=gAt(cx,cz)-base;add(new THREE.BoxGeometry(16,4+top,12),stone,0,(4+top)/2-.5,0);add(new THREE.BoxGeometry(16,5,12),wood,0,4+top+2.5-.5,0);
    for(const s of [1,-1])add(new THREE.BoxGeometry(10.4,.5,15),roofM,s*4.1,8.5+top+1.75,0,0,-s*.6);   // gable roof with a deep overhang
    add(new THREE.BoxGeometry(.6,.6,15.2),roofM,0,8.5+top+3.4,0);
    add(new THREE.BoxGeometry(1.2,4,1.2),stone,4,13+top,2);
    add(new THREE.BoxGeometry(17,.35,2.2),wood,0,4.6+top,-7);for(let k=-8;k<=8;k+=1.2)add(new THREE.BoxGeometry(.12,1.1,.12),wood,k,5.3+top,-8);add(new THREE.BoxGeometry(17,.16,.16),wood,0,5.85+top,-8);   // balcony
    for(const [x,y] of [[-5,2.4],[0,2.4],[5,2.4],[-5,7.2],[0,7.2],[5,7.2]]){add(new THREE.BoxGeometry(2.2,1.8,.2),glass,x,y+top,-6.05);add(new THREE.BoxGeometry(2.6,.2,.3),white,x,y+1+top,-6.1);add(new THREE.BoxGeometry(2.6,.2,.3),white,x,y-1+top,-6.1);
      const fb=add(new THREE.BoxGeometry(2.4,.5,.6),wood,x,y-1.3+top,-6.4);for(let k=0;k<6;k++)add(new THREE.SphereGeometry(.22,8,6),S({color:0xd2232a,roughness:.6}),x-1+k*.4,y-.9+top,-6.5);}}

  // 7. a cable car from the valley up to the peak, with two cabins going up and down
  { const a=V(-62,0,-112),b=V(-45,0,8);a.y=gAt(a.x,a.z);b.y=nat(b.x,b.z);b.y=Math.max(b.y,gAt(b.x,b.z));clearOf.push([a.x,a.z,14],[b.x,b.z,14]);
    const conc=triMat('wall',{scale:.09,color:0xc4beb3,rough:.9}),steelD=S({color:0x7c838c,roughness:.45,metalness:.75}),cab=S({color:0xc8202b,roughness:.35,metalness:.2}),win=S({color:0x9fb8c8,roughness:.05,metalness:.4});
    for(const [p,top] of [[a,9],[b,7]]){const st=new THREE.Mesh(new THREE.BoxGeometry(12,top,9),conc);st.position.set(p.x,p.y+top/2-1,p.z);st.castShadow=true;world.add(st);colliders.push({x:p.x,z:p.z,r:7});}
    const A0=a.clone().add(V(0,8,0)),B0=b.clone().add(V(0,6,0)),line=t=>A0.clone().lerp(B0,t).add(V(0,-Math.sin(t*PI)*6,0));
    for(const t of [.33,.66]){const p=line(t),gy=gAt(p.x,p.z),hgt=p.y-gy+2;const tw=new THREE.Mesh(new THREE.CylinderGeometry(.6,1.1,hgt,8),steelD);tw.position.set(p.x,gy+hgt/2-1,p.z);tw.castShadow=true;world.add(tw);
      const arm=new THREE.Mesh(new THREE.BoxGeometry(6,.5,.5),steelD);arm.position.set(p.x,p.y+.9,p.z);arm.rotation.y=Math.atan2(B0.x-A0.x,B0.z-A0.z)+PI/2;world.add(arm);clearOf.push([p.x,p.z,6]);}
    for(const s of [-2.4,2.4]){const sd=V(B0.z-A0.z,0,-(B0.x-A0.x)).normalize().multiplyScalar(s),pp=[];for(let k=0;k<=24;k++)pp.push(line(k/24).add(sd));
      world.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pp),48,.05,5,false),steelD));}
    const cabins=[];for(const s of [-2.4,2.4]){const c=new THREE.Group();const body=new THREE.Mesh(rbox(3,2.4,3.6,.3),cab);body.position.y=-3.2;c.add(body);
      const w=new THREE.Mesh(new THREE.BoxGeometry(3.05,.9,3.3),win);w.position.y=-2.9;c.add(w);const hang=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,2,5),steelD);hang.position.y=-1;c.add(hang);
      world.add(c);cabins.push({c,s,sd:V(B0.z-A0.z,0,-(B0.x-A0.x)).normalize().multiplyScalar(s)});}
    let tt=0;ANIMS.push(dt=>{tt+=dt*.025;for(const q of cabins){let t=(tt+(q.s>0?.5:0))%2;t=t<1?t:2-t;t=.04+t*.92;q.c.position.copy(line(t)).add(q.sd);}});
    // a summit cross on the peak
    const wd=S({color:0x6b4a2f,roughness:.8});const cr=new THREE.Mesh(new THREE.BoxGeometry(.5,9,.5),wd);cr.position.set(b.x+10,nat(b.x+10,b.z+6)+4,b.z+6);world.add(cr);
    const cb=new THREE.Mesh(new THREE.BoxGeometry(4,.5,.5),wd);cb.position.set(b.x+10,cr.position.y+2,b.z+6);world.add(cb);}

  // 8. pine forest (thick low down, thinning out towards the snow), boulders, meadow grass and flowers, cows
  const pm2=atex('pine_branch.png'),leaf=S({map:pm2,alphaTest:.45,side:THREE.DoubleSide,roughness:.85,color:0xb8cfae});
  leaf.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:pm2,alphaTest:.45});
  const bark=realMats().bark.clone();bark.color.setHex(0x8a7866);
  const shapes=[pineShape(),pineShape(),pineShape()],spots=[[],[],[]],free=(x,z)=>!clearOf.some(([a,b,r])=>Math.hypot(x-a,z-b)<r);
  let made=0;for(let t=0;t<9000&&made<760;t++){const x=r2(305),z=r2(305),e=edgeD(x,z);if(e<9||!free(x,z))continue;const y=gAt(x,z);if(y>58+r2(8))continue;
    if(slopeAt(x,z)>1.1)continue;const forest=.5+.5*Math.sin(x*.023+1)*Math.sin(z*.019+2);if(rnd()>.25+.75*forest&&e<70)continue;   // clumps of forest with open meadows between
    spots[made%3].push([x,z,.75+rnd()*.55,rnd()*TAU,y-.4]);if(e<22)colliders.push({x,z,r:.6});made++;}
  plantTrees(shapes,spots,{bark,leaf});
  const rocks=[],rkM=triMat('cliff',{scale:.18,color:0xa8a6a2});for(let t=0;t<2000&&rocks.length<90;t++){const x=r2(300),z=r2(300),e=edgeD(x,z);if(e<5)continue;const sl=slopeAt(x,z);if(sl<.35&&rnd()<.7)continue;
    const s=.6+rnd()*2.2;rocks.push([x,gAt(x,z)-s*.1,z,s]);if(e<20)colliders.push({x,z,r:s});}
  const rg=lumpy(new THREE.DodecahedronGeometry(1,2),.18,1.3),ri=new THREE.InstancedMesh(rg,rkM,rocks.length);rocks.forEach(([x,y,z,s],k)=>{o.position.set(x,y,z);o.rotation.set(rnd()*.3,rnd()*TAU,rnd()*.3);o.scale.set(s*1.25,s*.95,s);o.updateMatrix();ri.setMatrixAt(k,o.matrix);});
  ri.castShadow=ri.receiveShadow=true;ri.frustumCulled=false;world.add(ri);
  const L=gfxLevel(),nG={vlow:2500,low:7000,med:15000,high:26000}[L]||5000,nF={vlow:600,low:1500,med:3000,high:5000}[L]||1500;
  const cross=()=>{const parts=[];for(const a of [0,PI/2]){const q=new THREE.PlaneGeometry(1,1);q.translate(0,.5,0);q.rotateY(a);const na=q.attributes.normal;for(let i=0;i<na.count;i++)na.setXYZ(i,0,1,0);parts.push(q);}return mergeGeos(parts);};
  const fl=atex(A+'flowers.png'),flM=S({map:fl,alphaTest:.5,side:THREE.DoubleSide,roughness:.8,color:0xd0dcc4});flM.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:fl,alphaTest:.5});
  const scatterCards=(geo,mat,count,big)=>{const im=new THREE.InstancedMesh(geo,mat,count);let c=0;
    for(let t=0;t<count*6&&c<count;t++){const q=ROADPTS[Math.floor(rnd()*ROADPTS.length)],sd=rnd()<.5?1:-1,d=q.hw+2+Math.min(40,-Math.log(1-rnd())*(big?10:7)),x=q.x+q.nx*sd*d+r2(2),z=q.z+q.nz*sd*d+r2(2);
      if(edgeD(x,z)<1.6)continue;const y=gAt(x,z);if(y>45||slopeAt(x,z)>.7||!free(x,z))continue;
      const w=big?.6+rnd()*.5:.45+rnd()*.45,hh=big?w*(.7+rnd()*.4):.18+rnd()*.22;o.position.set(x,y-.05,z);o.rotation.set(0,rnd()*TAU,0);o.scale.set(w,hh,w);o.updateMatrix();im.setMatrixAt(c++,o.matrix);}
    im.count=c;im.receiveShadow=true;im.frustumCulled=false;world.add(im);};
  scatterCards(cross(),realMats().grass,nG,false);
  for(let k=0;k<3;k++)scatterCards(plantG(),flM,Math.round(nF/3),true);
  { const hide=S({map:atex(A+'cow.jpg'),roughness:.8}),parts=[];const bx=(w,hh,d,x,y,z)=>{const q=new THREE.BoxGeometry(w,hh,d);q.translate(x,y,z);parts.push(q);};
    bx(1.1,1,2.2,0,1.35,0);bx(.6,.6,.8,0,1.6,1.4);for(const [x,z] of [[-.35,-.8],[.35,-.8],[-.35,.8],[.35,.8]])bx(.22,.9,.22,x,.45,z);bx(.08,.08,.5,.2,1.95,1.5);bx(.08,.08,.5,-.2,1.95,1.5);
    const cg=mergeGeos(parts),cows=[];for(let t=0;t<600&&cows.length<14;t++){const x=r2(240),z=r2(240),e=edgeD(x,z);if(e<14||e>70||!free(x,z))continue;const y=gAt(x,z);if(y>30||slopeAt(x,z)>.35)continue;cows.push([x,y,z]);colliders.push({x,z,r:1.6});}
    const ci=new THREE.InstancedMesh(cg,hide,Math.max(1,cows.length));cows.forEach(([x,y,z],k)=>{o.position.set(x,y-.05,z);o.rotation.set(0,rnd()*TAU,0);o.scale.setScalar(1.1);o.updateMatrix();ci.setMatrixAt(k,o.matrix);});
    ci.count=cows.length;ci.castShadow=true;ci.frustumCulled=false;world.add(ci);}

  // 9. the pass sign at the summit, and flags along the ski-jump ramp
  { const tex=canvasTex(512,256,c=>{c.fillStyle='#f3efe4';c.fillRect(0,0,512,256);c.fillStyle='#8a1c1c';c.fillRect(10,10,492,236);c.fillStyle='#f3efe4';c.fillRect(22,22,468,212);
      c.fillStyle='#8a1c1c';c.font='bold 64px system-ui,sans-serif';c.textAlign='center';c.fillText('ALPENPASS',256,112);c.font='bold 52px system-ui,sans-serif';c.fillText('2104 m',256,190);},1,1);
    const F0=FORKS[0],i=(F0.a-20+N)%N,lat=-(HW+5),x=P[i].x+NR[i].x*lat,z=P[i].z+NR[i].z*lat,y=gAt(x,z);
    const sg=new THREE.Mesh(new THREE.BoxGeometry(4.2,2.1,.12),[S({color:0x777777}),S({color:0x777777}),S({color:0x777777}),S({color:0x777777}),S({map:tex,roughness:.6}),S({color:0x777777})]);
    sg.position.set(x,y+2.6,z);sg.lookAt(x-T[i].x*20+NR[i].x*6,y+2.6,z-T[i].z*20+NR[i].z*6);world.add(sg);
    for(const s of [-1.6,1.6]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,2.6,6),steel);p.position.set(x+NR[i].x*s*.0+T[i].x*s,y+1.3,z+T[i].z*s);world.add(p);}
    colliders.push({x,z,r:1.5});
    const flags=[];for(const F of FORKS)F.routes.forEach((R,r)=>{if(!R.bridge)return;for(let j=0;j<=F.len;j+=9){const ii=(F.a+j)%N,q=rp(F,r,ii);if(!q||!F.bridgeAt(ii,r))continue;for(const w of [1,-1]){const l=latOf(q)+w*(HWF[ii]+1.2);flags.push([P[ii].x+NR[ii].x*l,q.y,P[ii].z+NR[ii].z*l,flags.length]);}}});
    const cols=[0xd52b1e,0xffffff,0x1f5fbf,0xf2c230];flags.forEach(([x,y,z,k])=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,3,5),steel);p.position.set(x,y+1.5,z);world.add(p);
      const f=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.8),S({color:cols[k%4],side:THREE.DoubleSide,roughness:.7}));f.position.set(x+.6,y+2.6,z);world.add(f);});}
}

KART_MAPS.push({id:'alpine',name:'Alpine Pass',tag:'Mountain',desc:'Climb stacked hairpins to a snowy summit, pick the tunnel, the ridge or the ski jump, then race down the valley.',seed:419,
  ctrl:CTRL,
  height:[[[-70,-150],0],[[110,-150],0,'lin'],[[125,-80],6,'lin'],[[72,-36],14,'lin'],[[125,8],22,'lin'],[[72,52],30,'lin'],[[160,92],36],[[120,160],40],[[-100,160],40,'lin'],[[-140,70],26,'lin'],[[-150,-15],10],[[-150,-110],0]],
  forks:[{a:[110,160],b:[-140,100],hw:6,split:100,merge:90,routes:[
    {name:'Ridge road',off:18,h:[[.3,0],[.42,3],[.62,3],[.74,0]]},
    {name:'Ski jump',off:0,h:[[.3,0],[.42,7,'lin'],[.46,7],[.4605,-6],[.64,-6],[.78,0]],jumps:[{u:.46,rise:2.5,ramp:12,len:30}],bridge:[.29,.46]},
    {name:'Summit tunnel',off:-26,cave:[.3,.7]}]}],
  sky:0x9fc4e8,hemi:[0xffffff,0x6a7a3a],sun:0xfff4e6,ground:['#7fb05a','#77a653'],asphalt:'#4a4d55',roof:0xb33a2a,
  scenery:{kind:'none'},back:{kind:'none'},noPosts:true,noKerbs:true,noPillars:true,noFence:true,
  song:[128,2,1],
  real:{sky:A+'sky',sun:[.625,.55,.767],fog:0xc3d3e3,fogFar:1100,exp:1.6,light:[.9,2.1],sunC:0xfff4e6,hemiG:0x5a6a44,ground:'none',road:'asphalt',scenery:'none',back:'mountains'},
  build});
})();
