/* ---------- Savanna Sunset: golden plains under a low sun, acacias, a giant baobab you drive through, a rocky kopje jump,
   a running herd, dust behind every kart. Pictures: Poly Haven (CC0) plains_sunset, withered_grass, red_dirt_mud_01,
   rock_boulder_dry, bark_brown_01. Grass and animal pictures drawn by a small script. ---------- */
KART_MAPS.push({
  id:'savanna',name:'Savanna Sunset',tag:'Safari',seed:401,
  desc:'Golden plains at sunset: race into the low sun, drive through a giant baobab tree and fly off a rocky kopje.',
  ctrl:[[-120,-150],[-20,-158],[80,-150],[145,-120],[165,-60],[155,0],[160,60],[140,115],[90,150],[20,160],[-40,140],[-70,95],[-40,50],[-80,15],[-140,30],[-165,-20],[-160,-80],[-145,-130]],
  height:[[[165,-60],0],[[157,-8],6,'lin'],[{p:[157,-8],d:1},1.2],[[160,60],0]],
  jumps:[{at:[157,-8],rise:1.4,ramp:10}],
  forks:[{a:[145,108],b:[-40,140],hw:6.5,split:85,merge:85,routes:[   // on the gentle north side: an offset road on a sharp bend would kink
    {name:'Baobab tunnel',off:0},
    {name:'Around the tree',off:22}]}],
  sky:0xe9c38f,hemi:[0xffe2bd,0x6a5530],sun:0xffd0a0,ground:['#c9a35e','#bf9a55'],asphalt:'#8a5a3a',roof:0x8a6a3a,
  scenery:{kind:'none'},back:{kind:'none'},noPosts:true,noKerbs:true,
  song:[116,9,1],
  real:{sky:'savanna/sky',sun:[.783,.4,.548],fog:0xc4ab8a,fogFar:1150,exp:1.45,light:[.75,2.15],sunC:0xffcf98,hemiG:0x8a6a3a,bloom:.5,
    ground:{tex:'savanna/ground',rep:260,color:0xc4a676,rough:.97},road:{tex:'savanna/road',roughMap:true,color:0xe8d4c6},scenery:'none'},

  build(def){
    const S=o=>new THREE.MeshStandardMaterial(o),L=gfxLevel(),o3=new THREE.Object3D();
    const rockM=triMat('savanna/rock',{scale:.13,color:0xb09a80,side:THREE.DoubleSide});
    const barkM=S({map:atex('savanna/bark_color.jpg',{rep:[3,2]}),normalMap:atex('savanna/bark_normal.jpg',{rep:[3,2],srgb:false}),roughness:.95,color:0xc8b8a2,side:THREE.DoubleSide});
    const baoM=S({map:atex('savanna/bark_color.jpg',{rep:[5,1.2]}),normalMap:atex('savanna/bark_normal.jpg',{rep:[5,1.2],srgb:false}),normalScale:new THREE.Vector2(1.4,1.4),roughness:.9,color:0xb4a594,side:THREE.DoubleSide});
    const leafM=realMats().leaves.clone();leafM.color.setHex(0x98a466);leafM.customDepthMaterial=realMats().leaves.customDepthMaterial;
    const pond={x:10,z:-108,r:15},inPond=(x,z,m=0)=>Math.hypot(x-pond.x,z-pond.z)<pond.r*1.5+m;
    const far=(x,z,d)=>distToTrack(x,z)>d;
    const inst=(geo,mat,list,shadow=true)=>{if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length);
      list.forEach((m,j)=>im.setMatrixAt(j,m));im.castShadow=shadow;im.receiveShadow=true;im.frustumCulled=false;world.add(im);return im;};
    const mtx=(x,y,z,ry=0,sx=1,sy=sx,sz=sx,rx=0,rz=0)=>{o3.position.set(x,y,z);o3.rotation.set(rx,ry,rz);o3.scale.set(sx,sy,sz);o3.updateMatrix();return o3.matrix.clone();};

    // ---- the rocky kopje: the raised road becomes a heap of rock (no concrete), with boulders piled round it ----
    const cm=concreteM();world.traverse(o=>{if(o.material===cm)o.material=rockM;});
    const bigRock=lumpy(new THREE.DodecahedronGeometry(1,2),.18,1.6),boulders=[];
    for(let i=0;i<N;i+=2){const p=P[i];if(p.y<.6||FKI[i]>=0)continue;
      for(const s of [1,-1])for(let k=0;k<2;k++){const lat=s*(HW+1.5+k*3.5+rnd()*2),sz=Math.max(1.6,p.y*.55+rnd()*1.8)*(k?1.25:1),x=p.x+NR[i].x*lat,z=p.z+NR[i].z*lat;
        boulders.push(mtx(x,p.y*.45+sz*.1-k*.8,z,rnd()*TAU,sz*1.2,sz*.9,sz,rnd()*.4,rnd()*.4));}}
    // the drop: a rocky face under the end of the jump, and a few big rocks the karts fly over
    for(let i=0;i<N;i++){if(!(P[i].y>3&&P[(i+1)%N].y<P[i].y-2))continue;const p=P[i],t=T[i];
      for(let k=0;k<7;k++){const lat=r2(HW+2),sz=2+rnd()*2.6,x=p.x+NR[i].x*lat+t.x*(1+rnd()*2),z=p.z+NR[i].z*lat+t.z*(1+rnd()*2);boulders.push(mtx(x,p.y*.3,z,rnd()*TAU,sz,sz*.9,sz));}
      for(const s of [1,-1]){const x=p.x+NR[i].x*s*(HW+9)+t.x*14,z=p.z+NR[i].z*s*(HW+9)+t.z*14;boulders.push(mtx(x,2,z,rnd()*TAU,5,4.5,5));colliders.push({x,z,r:4.5});}}
    // loose rocks and small kopjes out on the plain
    scatter(46,9,(x,z)=>{if(inPond(x,z,2))return;const sz=.5+rnd()*1.3;boulders.push(mtx(x,sz*.3,z,rnd()*TAU,sz*1.3,sz*.8,sz));colliders.push({x,z,r:sz});});
    for(let k=0;k<7;k++){let x,z,t=0;do{x=r2(200);z=r2(200);}while((!far(x,z,36)||inPond(x,z,14))&&t++<200);
      for(let q=0;q<9;q++){const sz=2.5+rnd()*4.5,a=rnd()*TAU,d=rnd()*9;boulders.push(mtx(x+Math.cos(a)*d,sz*.35,z+Math.sin(a)*d,rnd()*TAU,sz*1.2,sz,sz));}colliders.push({x,z,r:9});}
    inst(bigRock,rockM,boulders);

    // ---- the giant baobab: a swollen bottle trunk with a tunnel through it (fork road 0), stubby branches on top ----
    const F=FORKS[0];
    if(F){const jc=Math.round(F.len*.5),ic=(F.a+jc)%N,c=V(P[ic].x+NR[ic].x*OFF[0][ic],YR[0][ic],P[ic].z+NR[ic].z*OFF[0][ic]),tx=T[ic].x,tz=T[ic].z;
      const prof=y=>{const t=y/24;return 10*(1+.12*Math.sin(Math.min(1,t)*PI*.8))*(1-.45*sstep(.5,1,t))+.35*Math.sin(y*1.3)+.6*sstep(.15,0,t);};   // trunk radius at height y
      const AW=HW+1.6,AH=8.2,inArch=(lat,y)=>(lat/AW)**2+(y/AH)**2<1;
      const seg=72,rings=26,pos=[],uv=[],idx=[],keep=[];
      for(let r=0;r<=rings;r++){const y=r/rings*25;for(let s=0;s<=seg;s++){const a=s/seg*TAU,R=prof(y)*(1+.05*Math.sin(a*5+y*.4)),al=Math.cos(a)*R,lat=Math.sin(a)*R;
          pos.push(0,c.y+y-.4,0);uv.push(s/seg,y/25);}}
      // (lateral axis = NR: for a track going along t=(tx,tz), the left normal is (-tz,tx)... use the track's own NR to stay exact)
      for(let r=0;r<=rings;r++)for(let s=0;s<=seg;s++){const k=r*(seg+1)+s,y=r/rings*25,a=s/seg*TAU,R=prof(y)*(1+.05*Math.sin(a*5+y*.4)+.03*Math.sin(a*11-y*.9)),al=Math.cos(a)*R,lat=Math.sin(a)*R;
        pos[k*3]=c.x+tx*al+NR[ic].x*lat;pos[k*3+2]=c.z+tz*al+NR[ic].z*lat;keep[k]=!inArch(lat,y);}
      for(let r=0;r<rings;r++)for(let s=0;s<seg;s++){const a=r*(seg+1)+s,b=a+seg+1;if(keep[a]&&keep[b]&&keep[a+1]&&keep[b+1])idx.push(a,b,a+1,b,b+1,a+1);}
      const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));tg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));tg.setIndex(idx);tg.computeVertexNormals();
      const trunk=new THREE.Mesh(tg,baoM);trunk.castShadow=true;trunk.receiveShadow=true;world.add(trunk);
      const cap=new THREE.Mesh(new THREE.CircleGeometry(prof(25)+.3,48).rotateX(-PI/2),baoM);cap.position.set(c.x,c.y+24.5,c.z);world.add(cap);
      // the tunnel lining: an arch following the road, dark and woody inside
      const apos=[],auv=[],aidx=[],A=16;let n=0;
      const AL=Math.ceil(11.5/SPACING);for(let j=jc-AL;j<=jc+AL;j++){const i=(F.a+j)%N,cc=OFF[0][i],y=YR[0][i];for(let k=0;k<=A;k++){const th=k/A*PI,lat=Math.cos(th)*AW,h=Math.sin(th)*AH;
          apos.push(P[i].x+NR[i].x*(cc+lat),y+h-.05,P[i].z+NR[i].z*(cc+lat));auv.push(k/A*4,j*SPACING/3);}
        if(n){for(let k=0;k<A;k++){const a=(n-1)*(A+1)+k,b=n*(A+1)+k;aidx.push(a,b,a+1,b,b+1,a+1);}}n++;}
      const ag=new THREE.BufferGeometry();ag.setAttribute('position',new THREE.Float32BufferAttribute(apos,3));ag.setAttribute('uv',new THREE.Float32BufferAttribute(auv,2));ag.setIndex(aidx);ag.computeVertexNormals();
      const inM=barkM.clone();inM.color.setHex(0x7a6650);world.add(new THREE.Mesh(ag,inM));
      // branches: thick stubby arms, then thinner twigs, sparse leaf clusters at the ends
      const bark=[],leaves=[],top=c.y+24;
      for(let b=0;b<9;b++){const a=b/9*TAU+rnd()*.4,len=7+rnd()*5,dir=V(Math.cos(a),.55+rnd()*.5,Math.sin(a)).normalize(),st=V(c.x+Math.cos(a)*2.5,top-1,c.z+Math.sin(a)*2.5);
        const g=new THREE.CylinderGeometry(.55,1.5,len,9,1,true);g.translate(0,len/2,0);g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir)));g.translate(st.x,st.y,st.z);bark.push(g);
        const end=st.clone().addScaledVector(dir,len);
        for(let q=0;q<3;q++){const d2=V(dir.x+r2(.6),.6+rnd()*.6,dir.z+r2(.6)).normalize(),l2=2.5+rnd()*2.5,g2=new THREE.CylinderGeometry(.15,.5,l2,6,1,true);g2.translate(0,l2/2,0);
          g2.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d2)));g2.translate(end.x,end.y,end.z);bark.push(g2);
          const e2=end.clone().addScaledVector(d2,l2);for(let f=0;f<10;f++){const s=1.6+rnd()*1.2,g3=new THREE.PlaneGeometry(s,s);g3.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-PI/2+r2(.6),rnd()*TAU,r2(.6))));
            g3.translate(e2.x+r2(1.8),e2.y+r2(.8),e2.z+r2(1.8));const cell=Math.floor(rnd()*4),u=g3.attributes.uv;for(let w=0;w<u.count;w++)u.setXY(w,u.getX(w)*.5+(cell%2)*.5,u.getY(w)*.5+Math.floor(cell/2)*.5);leaves.push(g3);}}}
      const bm=new THREE.Mesh(mergeGeos(bark),baoM);bm.castShadow=true;world.add(bm);
      const lm=new THREE.Mesh(mergeGeos(leaves),leafM);lm.castShadow=true;world.add(lm);
      // a wooden sign at the split
      def._baobab=c;}

    // ---- acacias: a short trunk that forks, and a flat umbrella of leaves ----
    function acacia(){const bark=[],leaf=[],H=5.5+rnd()*2.5,W=4.5+rnd()*2.5;
      const tr=new THREE.CylinderGeometry(.22,.38,H*.5,8,1,true);tr.translate(0,H*.25,0);bark.push(tr);
      const arms=3+Math.floor(rnd()*2);for(let b=0;b<arms;b++){const a=b/arms*TAU+rnd()*.6,end=V(Math.cos(a)*W*.6,H,Math.sin(a)*W*.6),st=V(0,H*.48,0),dir=end.clone().sub(st),len=dir.length();dir.normalize();
        const g=new THREE.CylinderGeometry(.08,.2,len,6,1,true);g.translate(0,len/2,0);g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir)));g.translate(st.x,st.y,st.z);bark.push(g);}
      for(let k=0;k<90;k++){const a=rnd()*TAU,d=Math.sqrt(rnd())*W,s=1.4+rnd()*1.1,g=new THREE.PlaneGeometry(s,s);
        g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-PI/2+r2(.35),rnd()*TAU,r2(.35))));g.translate(Math.cos(a)*d,H+.2+r2(.35)+(1-d/W)*.5,Math.sin(a)*d);
        const cell=Math.floor(rnd()*4),u=g.attributes.uv;for(let w=0;w<u.count;w++)u.setXY(w,u.getX(w)*.5+(cell%2)*.5,u.getY(w)*.5+Math.floor(cell/2)*.5);
        const na=g.attributes.normal;for(let w=0;w<na.count;w++)na.setXYZ(w,0,1,0);leaf.push(g);}
      return {bark:mergeGeos(bark),leaf:mergeGeos(leaf)};}
    const shapes=[acacia(),acacia(),acacia(),acacia()],spots=[[],[],[],[]];
    scatter(44,12,(x,z,n)=>{if(inPond(x,z,4))return;if(def._baobab&&Math.hypot(x-def._baobab.x,z-def._baobab.z)<34)return;const s=.85+rnd()*.5;spots[n%4].push([x,z,s,rnd()*TAU]);colliders.push({x,z,r:.5*s});});
    for(let q=0;q<230;q++){const a=rnd()*TAU,r=215+rnd()*420;spots[q%4].push([Math.cos(a)*r,Math.sin(a)*r,.9+rnd()*.7,rnd()*TAU]);}
    plantTrees(shapes,spots,{bark:barkM,leaf:leafM});

    // ---- termite mounds: tall knobbly towers of red earth ----
    const mprof=[];for(let k=0;k<=12;k++){const t=k/12;mprof.push(new THREE.Vector2(Math.max(.05,1.6*Math.pow(1-t,.8)*(1+.12*Math.sin(k*2.1))),t*4.2));}
    const moundG=lumpy(new THREE.LatheGeometry(mprof,14),.12,1.4),mounds=[];
    const moundM=triMat('savanna/road',{scale:.35,color:0xd9946a});
    scatter(26,8,(x,z)=>{if(inPond(x,z,3))return;const s=.7+rnd()*.9;mounds.push(mtx(x,-.2,z,rnd()*TAU,s*(.8+rnd()*.4),s,s*(.8+rnd()*.4)));colliders.push({x,z,r:1.4*s});});
    inst(moundG,moundM,mounds);

    // ---- tall golden grass everywhere (swaying in the wind) ----
    const gtex=atex('savanna/tallgrass.png'),gm=S({map:gtex,alphaTest:.42,side:THREE.DoubleSide,roughness:.95,color:0xbfa984});
    gm.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:gtex,alphaTest:.42});
    gm.onBeforeCompile=sh=>{sh.uniforms.uWind=windU;sh.vertexShader=sh.vertexShader.replace('void main() {','uniform float uWind;\nvoid main() {').replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 ip=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float hh=uv.y*uv.y;transformed.x+=sin(uWind*1.3+ip.x*.21+ip.z*.17)*.16*hh;transformed.z+=cos(uWind*1.1+ip.x*.13)*.12*hh;`);
      sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n  normal=normalize(vNormal);');};   // both sides of a grass card lit from above (no dark backs)
    gm.customProgramCacheKey=()=>'savgrass';
    const parts=[];for(const a of [0,PI/2]){const g=new THREE.PlaneGeometry(1,1);g.translate(0,.5,0);g.rotateY(a);const na=g.attributes.normal;for(let i=0;i<na.count;i++)na.setXYZ(i,0,1,0);parts.push(g);}
    const gg=mergeGeos(parts),cnt={vlow:2600,low:7000,med:15000,high:26000}[L]||2600,gl=[];
    for(let t=0;gl.length<cnt&&t<cnt*6;t++){let x,z;
      if(rnd()<.7){const i=Math.floor(rnd()*N),s=rnd()<.5?1:-1,d=HW+2+Math.min(60,-Math.log(1-rnd())*13);x=P[i].x+NR[i].x*s*d+r2(2);z=P[i].z+NR[i].z*s*d+r2(2);}
      else{x=r2(330);z=r2(330);}
      if(distToTrack(x,z)<HW+1.8||inPond(x,z,-3))continue;if(def._baobab&&Math.hypot(x-def._baobab.x,z-def._baobab.z)<14)continue;
      const w=1.1+rnd()*1.3,h=.7+rnd()*.9;gl.push(mtx(x,-.05,z,rnd()*TAU,w,h,w));}
    const gi=inst(gg,gm,gl,false);if(gi)gi.receiveShadow=false;

    // ---- a watering hole with standing elephants ----
    { const g=new THREE.CircleGeometry(pond.r,48),pa=g.attributes.position;for(let i=1;i<pa.count;i++){const a=Math.atan2(pa.getY(i),pa.getX(i)),f=1+.18*Math.sin(a*3+1)+.1*Math.sin(a*5);pa.setXY(i,pa.getX(i)*f,pa.getY(i)*f);}
      g.rotateX(-PI/2);const wn=atex('j_water_normal.jpg',{srgb:false,rep:[4,4]});const water=new THREE.Mesh(g,S({color:0x2e3a2c,roughness:.12,metalness:.05,normalMap:wn,normalScale:new THREE.Vector2(.3,.3),envMapIntensity:.55}));
      water.position.set(pond.x,.06,pond.z);world.add(water);ANIMS.push(dt=>{wn.offset.x+=dt*.01;wn.offset.y+=dt*.006;});
      const mud=new THREE.Mesh(new THREE.RingGeometry(pond.r*.85,pond.r*1.45,48).rotateX(-PI/2),S({map:atex('savanna/road_color.jpg',{rep:[3,3]}),color:0x9a7a62,roughness:.6}));mud.position.set(pond.x,.04,pond.z);world.add(mud);
      colliders.push({x:pond.x,z:pond.z,r:pond.r});}

    // ---- animals: picture cards, 2 running frames each (zebra, giraffe, wildebeest, elephant) ----
    const atl=atex('savanna/animals.png'),am=S({map:atl,alphaTest:.5,side:THREE.DoubleSide,roughness:.85});
    am.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:atl,alphaTest:.5});
    const animalG=(row,fr,w,h)=>{const g=new THREE.PlaneGeometry(w,h);g.translate(0,h/2-.15,0);const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*.5+fr*.5,u.getY(i)*.25+(3-row)*.25);return g;};
    const kinds={zebra:[0,4.6,2.3,13],giraffe:[1,6.4,3.2,9],wilde:[2,4.4,2.2,12],ele:[3,7.6,3.8,0]},herd=[];
    const add=(k,x,z,run)=>{const [row,w,h,sp]=kinds[k],g0=animalG(row,0,w,h),g1=animalG(row,1,w,h),m=new THREE.Mesh(g0,am);m.castShadow=true;m.position.set(x,0,z);world.add(m);herd.push({m,g:[g0,g1],sp:run?sp*(.9+rnd()*.2):0,ph:rnd(),t:0});};
    // the herd runs along the south side of the start straight
    const hz=-212;for(let k=0;k<7;k++)add('zebra',-200+k*7+r2(2),hz+r2(5),true);for(let k=0;k<4;k++)add('wilde',-160+k*8+r2(2),hz-4+r2(4),true);for(let k=0;k<2;k++)add('giraffe',-120+k*12,hz-10,true);
    add('ele',pond.x-10,pond.z-pond.r-3,false);add('ele',pond.x+12,pond.z-pond.r-1,false);add('giraffe',pond.x+22,pond.z+8,false);
    herd.forEach(a=>{if(a.sp)return;const r=nearestRoad(a.m.position.x,a.m.position.z,200);   // standing animals turn their side to the road, so you see them well
      if(r){a.m.rotation.y=Math.atan2(r.q.x-a.m.position.x,r.q.z-a.m.position.z);if(rnd()<.5)a.m.scale.x=-1;}});
    def._herd=herd;

    // ---- a safari jeep and a thatched lookout by the start ----
    { const i=18,p=P[i],n=NR[i],x=p.x+n.x*(HW+7),z=p.z+n.z*(HW+7),g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=HEAD[i]+.4;world.add(g);
      const khaki=S({color:0x8c8462,roughness:.6}),dark=S({color:0x2a2a28,roughness:.8});
      const body=new THREE.Mesh(rbox(2.1,1.1,4.6,.15),khaki);body.position.y=1.15;g.add(body);
      const hood=new THREE.Mesh(rbox(2,.5,1.5,.1),khaki);hood.position.set(0,1.85,1.3);g.add(hood);
      for(const [a,b] of [[-.95,1.5],[.95,1.5],[-.95,-1.5],[.95,-1.5]]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,.35,16).rotateZ(PI/2),dark);w.position.set(a,.45,b);g.add(w);}
      for(const [a,b] of [[-.95,-.2],[.95,-.2],[-.95,-2],[.95,-2]]){const r=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1.2),dark);r.position.set(a,2.2,b);g.add(r);}
      const roof=new THREE.Mesh(new THREE.BoxGeometry(2.1,.08,2.1),S({color:0x6d6a52,roughness:.9}));roof.position.set(0,2.8,-1.1);g.add(roof);
      g.traverse(o=>{if(o.isMesh)o.castShadow=true;});colliders.push({x,z,r:2.6});
      const j=60,q=P[j],m2=NR[j],lx=q.x-m2.x*(HW+12),lz=q.z-m2.z*(HW+12),hut=new THREE.Group();hut.position.set(lx,0,lz);world.add(hut);
      const pole=S({map:atex('savanna/bark_color.jpg'),roughness:.9});
      for(const [a,b] of [[-3,-3],[3,-3],[-3,3],[3,3]]){const p2=new THREE.Mesh(new THREE.CylinderGeometry(.2,.25,5,8),pole);p2.position.set(a,2.5,b);hut.add(p2);}
      const deck=new THREE.Mesh(new THREE.BoxGeometry(7,.3,7),pole);deck.position.y=2.6;hut.add(deck);
      const thatch=new THREE.Mesh(lumpy(new THREE.ConeGeometry(5.6,3.4,24,3),.04,2),S({map:atex('savanna/ground_color.jpg',{rep:[2,2]}),color:0xc9a16a,roughness:1}));thatch.position.y=6.6;hut.add(thatch);
      hut.traverse(o=>{if(o.isMesh)o.castShadow=true;});colliders.push({x:lx,z:lz,r:4.5});}

    // ---- dust: soft puffs behind every kart, one draw call for all ----
    const MAX=500,dpos=new Float32Array(MAX*3),dsz=new Float32Array(MAX),dal=new Float32Array(MAX),dg=new THREE.BufferGeometry();
    dg.setAttribute('position',new THREE.BufferAttribute(dpos,3));dg.setAttribute('aSize',new THREE.BufferAttribute(dsz,1));dg.setAttribute('aAlpha',new THREE.BufferAttribute(dal,1));
    const dm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uH:{value:600},uCol:{value:new THREE.Color(0xd9b98c)}},
      vertexShader:'attribute float aSize;attribute float aAlpha;varying float vA;uniform float uH;void main(){vA=aAlpha;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=aSize*projectionMatrix[1][1]*uH/max(.5,-mv.z);}',
      fragmentShader:'varying float vA;uniform vec3 uCol;void main(){vec2 d=gl_PointCoord-.5;float r=length(d)*2.0;float a=smoothstep(1.0,.15,r)*vA;if(a<.01)discard;gl_FragColor=vec4(uCol*(.85+.3*(1.0-gl_PointCoord.y)),a);}'});
    const dust=new THREE.Points(dg,dm);dust.frustumCulled=false;dust.renderOrder=2;world.add(dust);
    def._dust={dpos,dsz,dal,dg,dm,P:Array.from({length:MAX},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,age:9,life:1,s0:1})),next:0,acc:new Map()};

    // ---- birds circling high up, and a warm glare around the sun ----
    const birdM=S({color:0x1d1a18,roughness:1,side:THREE.DoubleSide}),bg=new THREE.BufferGeometry();
    bg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.4, -1.1,.25,-.2, 0,0,-.3, 0,0,.4, 0,0,-.3, 1.1,.25,-.2],3));bg.computeVertexNormals();
    def._birds=[];for(let k=0;k<7;k++){const b=new THREE.Mesh(bg,birdM);world.add(b);def._birds.push({b,cx:-40+r2(60),cz:20+r2(60),r:25+rnd()*25,y:45+rnd()*20,a:rnd()*TAU,w:.25+rnd()*.15});}
    const glare=new THREE.Sprite(new THREE.SpriteMaterial({map:atex('cloud.png'),color:0xffc27a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.32,fog:false}));
    glare.scale.set(320,240,1);world.add(glare);def._glare=glare;
  },

  frame(dt){const d=this;if(!d._dust)return;
    // herd: run along the straight, legs switch pictures, loop back far away
    for(const a of d._herd){a.t+=dt;if(a.sp){a.m.position.x+=a.sp*dt;if(a.m.position.x>240)a.m.position.x=-240;const f=Math.floor((a.t+a.ph)*a.sp*.42)%2;if(a.m.geometry!==a.g[f])a.m.geometry=a.g[f];
        a.m.position.y=Math.abs(Math.sin((a.t+a.ph)*a.sp*.66))*.18;}
}
    // dust behind karts
    const D=d._dust,PP=D.P;D.dm.uniforms.uH.value=renderer.domElement.height/2;
    for(const k of karts){if(k.gone||!k.root.visible||k.air||k.rail)continue;const sp=Math.abs(k.speed||0);if(sp<6)continue;
      if(k.pos.distanceToSquared(camera.position)>160*160)continue;
      let acc=(D.acc.get(k)||0)+dt*sp*.75;
      while(acc>=1){acc-=1;const q=PP[D.next];D.next=(D.next+1)%PP.length;const fx=Math.sin(k.heading),fz=Math.cos(k.heading),side=rnd()<.5?-1:1;
        q.x=k.pos.x-fx*1.3+fz*side*.8+r2(.3);q.z=k.pos.z-fz*1.3-fx*side*.8+r2(.3);q.y=k.pos.y+.25;q.vx=-fx*sp*.08+r2(.8);q.vz=-fz*sp*.08+r2(.8);q.vy=.6+rnd()*.8;q.age=0;q.life=1.3+rnd()*.9;q.s0=1+rnd()*.6;}
      D.acc.set(k,acc);}
    for(let i=0;i<PP.length;i++){const q=PP[i];if(q.age>=q.life){D.dal[i]=0;continue;}q.age+=dt;const t=q.age/q.life;
      q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vx*=1-dt*.8;q.vz*=1-dt*.8;q.vy*=1-dt*.6;
      D.dpos[i*3]=q.x;D.dpos[i*3+1]=q.y;D.dpos[i*3+2]=q.z;D.dsz[i]=q.s0*(1.2+t*3.6);D.dal[i]=.42*(1-t)*Math.min(1,t*6);}
    D.dg.attributes.position.needsUpdate=true;D.dg.attributes.aSize.needsUpdate=true;D.dg.attributes.aAlpha.needsUpdate=true;
    // birds and the sun glare
    for(const b of d._birds){b.a+=dt*b.w;b.b.position.set(b.cx+Math.cos(b.a)*b.r,b.y,b.cz+Math.sin(b.a)*b.r);b.b.rotation.set(0,-b.a,Math.sin(b.a*9)*.35);}
    d._glare.position.copy(camera.position).addScaledVector(SUN_DIR,600);}
});
