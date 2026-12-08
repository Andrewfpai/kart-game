/* Haunted Hollow: a misty graveyard valley at night. Moonlight, lanterns, gravestones, an old chapel,
   friendly ghosts that drift across the road (touch one and you slow down), and a 3-way split:
   Crypt (a dark tunnel), Graveyard path (straight through the graves) or Bell-tower jump.
   Pictures: Poly Haven (CC0) moonlit_golf sky, cobblestone_floor_01, brown_mud_leaves_01, rock_pitted_mossy,
   mossy_stone_wall, dark_wooden_planks. Ghost, moon, weeds and pumpkin faces are drawn by a script. */
(()=>{const HAUNT={};   // this map's own state (wrapped so its names never clash with the engine or other maps)
KART_MAPS.push({
  id:'haunted',name:'Haunted Hollow',tag:'Night',seed:666,
  desc:'A misty graveyard at night. Dodge the drifting ghosts, then pick the crypt, the graves or the bell-tower jump.',
  ctrl:[[-120,-150],[-50,-150],[10,-140],[60,-150],[115,-135],[155,-95],[160,-40],[130,-5],[150,40],[150,90],[115,130],[60,150],[0,140],[-40,160],[-95,150],[-140,115],[-160,60],[-150,10],[-165,-40],[-150,-110]],
  height:[[[130,-5],0],[[150,40],6,'lin'],[[150,88],6],[{p:[150,88],d:1},0]],   // the chapel hill: up, then drive off its edge
  jumps:[{at:[150,88],rise:1.4,ramp:10}],
  forks:[{a:[-42,159],b:[-160,58],hw:5.5,split:62,merge:55,routes:[
    {name:'Crypt',off:17,cave:[.33,.7]},
    {name:'Graveyard path',off:0,weight:1.1},
    {name:'Bell-tower jump',off:-17,h:[[.27,0],[.45,7,'lin'],[.5,7],[.5005,0]],jumps:[{u:.5,rise:1.6,ramp:9}]}]}],
  terrain:{},
  sky:0x1b2233,fog:[60,420],hemi:[0x9fb0d8,0x1a1e14],sun:0xb8c8ff,ground:['#2f3326','#2a2e22'],asphalt:'#5a5852',roof:0x6b5a8a,
  scenery:{kind:'none'},back:{kind:'none'},noPosts:true,noStand:true,noKerbs:true,
  song:[96,2,0],
  real:{sky:'haunted/sky',sun:[.704,.665,.25],fog:0x1d2333,fogFar:430,exp:1.2,light:[.95,1.15],sunC:0x93aaff,hemiG:0x2a2a22,bloom:.7,
    road:{tex:'haunted/road',color:0xa7a29a,rough:1,roughMap:true},scenery:'none'},

  // NOTE: the game's own variables (world, P, karts, ...) are inside a { } block in index.html, so a map file cannot see them.
  // Only plain functions are visible (atex, triMat, nearestRoad, terrainAt, centreLine, instances, standings, flash, ...), so this map finds
  // what it needs through those: the world group through instances(), the road through centreLine()+nearestRoad(), the karts through standings().
  build(def){const H=HAUNT,PI=Math.PI,TAU=PI*2,rnd=Math.random,r2=n=>(rnd()-.5)*2*n,V=(x,y,z)=>new THREE.Vector3(x,y,z);
    H.ghosts=[];H.wander=[];H.bats=[];H.cool=new Map();H.t=0;H.plantsFixed=0;
    const probe=instances(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial(),[]),world=probe.parent;world.remove(probe);H.world=world;
    const S=o=>new THREE.MeshStandardMaterial(o),A=(n,o)=>atex('haunted/'+n,o),ground=(x,z)=>terrainAt(x,z);
    const pts=(list,size,color,opacity,map,add)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(list.flatMap(p=>[p[0],p[1],p[2]]),3));
      const m=new THREE.PointsMaterial({map,size,color,transparent:true,opacity,depthWrite:false,sizeAttenuation:true,blending:add?THREE.AdditiveBlending:THREE.NormalBlending,fog:!add});
      const p=new THREE.Points(g,m);p.frustumCulled=false;world.add(p);return p;};   // many glows or fog puffs in one draw
    const near=(x,z,R=60)=>nearestRoad(x,z,R),far=(x,z,d)=>{const r=near(x,z);return !r||r.d>r.q.hw+d;};
    const sd=def.real.sun,sl=Math.hypot(...sd);H.moonDir=V(sd[0]/sl,sd[1]/sl,sd[2]/sl);
    // the road as a list of evenly spaced points (x,z from the centre line; height, sideways direction and road/fork from the nearest road point)
    const LINE=centreLine(def,540).map(p=>{const r=near(p.x,p.z,30);return r?{x:p.x,z:p.z,y:r.q.y,nx:r.q.nx,nz:r.q.nz,hw:r.q.hw,fork:r.q.r>=0}:null;});
    const L=LINE.length,step=1094/L;   // about 2 m apart
    const flat=k=>{for(let d=-6;d<=6;d++){const a=LINE[(k+d+L)%L],b=LINE[(k+d+1+L)%L];if(!a||!b||Math.abs(a.y-b.y)>.35)return false;}return true;};
    const head=k=>{const a=LINE[(k-1+L)%L],b=LINE[(k+1)%L];return Math.atan2(b.x-a.x,b.z-a.z);};
    // --- the valley floor: muddy grass with fallen leaves (re-dress the terrain), darker far ring ---
    for(const o of world.children){if(!o.isMesh)continue;const g=o.geometry;
      if(g.type==='PlaneGeometry'&&g.parameters.width===560){const m=o.material,prev=m.onBeforeCompile,mud=A('ground_color.jpg');m.map=mud;m.color.setHex(0x8f897c);
        m.onBeforeCompile=sh=>{prev(sh);if(sh.uniforms.litMap)sh.uniforms.litMap.value=A('litter_color.jpg');};m.needsUpdate=true;}   // the jungle's orange leaf patches become more mud
      else if(g.type==='ShapeGeometry'&&o.material.color)o.material.color.setHex(0x1b1d16);}
    // --- no palms or leafy trees here: palms go, trees keep only their bare branches (dead trees) ---
    const frond=atex('j_frond.png'),leaves=atex('leaves.png'),deadBark=realMats().bark.clone();deadBark.color.setHex(0x5e5a55);
    const kids=world.children.slice();
    for(let i=0;i<kids.length;i++){const o=kids[i];if(!o.isInstancedMesh||!o.material||!o.material.map)continue;const prev=kids[i-1];
      if(o.material.map===frond){world.remove(o);if(prev&&prev.isInstancedMesh)world.remove(prev);}
      else if(o.material.map===leaves){world.remove(o);if(prev&&prev.isInstancedMesh)prev.material=deadBark;}}
    // weeds instead of jungle plants (dry grass, thistles, dead ferns, brambles): swapped in frame() once the game has planted them
    const wm=A('weeds.png');H.weedM=S({map:wm,alphaTest:.45,side:THREE.DoubleSide,roughness:.9,color:0xaaa491});
    H.weedM.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:wm,alphaTest:.45});H.plantMap=atex('j_plants.png');
    try{JPLANT_M=H.weedM;}catch(e){}   // when the engine lets us, the weeds are planted straight away
    // --- the chapel: on the highest spot in the middle of the valley ---
    const ctrX=def.ctrl.reduce((s,p)=>s+p[0],0)/def.ctrl.length,ctrZ=def.ctrl.reduce((s,p)=>s+p[1],0)/def.ctrl.length;
    let cx=ctrX,cz=ctrZ,best=-1e9;for(let t=0;t<300;t++){const x=ctrX+r2(70),z=ctrZ+r2(70);if(!far(x,z,45))continue;const y=ground(x,z);if(y>best){best=y;cx=x;cz=z;}}
    const stone=triMat('haunted/wall',{scale:.22,color:0xb8b4ac}),roofM=S({map:A('planks_color.jpg',{rep:[3,2]}),color:0x5a5560,roughness:.8});
    const chapel=new THREE.Group(),cy=ground(cx,cz)-.4;chapel.position.set(cx,cy,cz);chapel.rotation.y=Math.atan2(ctrX-cx+40,ctrZ-cz+40);world.add(chapel);
    const blk=(w,h,d,x,y,z,m=stone)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=b.receiveShadow=true;chapel.add(b);return b;};
    blk(14,4,24,0,-1,0);blk(12,9,20,0,5.5,0);   // plinth and nave
    const roof=new THREE.Mesh(new THREE.CylinderGeometry(.01,8.4,6,4,1).rotateY(PI/4).scale(1,1,1.75),roofM);roof.position.set(0,13,0);roof.castShadow=true;chapel.add(roof);
    blk(6,18,6,0,9,12.5);const spire=new THREE.Mesh(new THREE.ConeGeometry(4.6,10,4).rotateY(PI/4),roofM);spire.position.set(0,23,12.5);spire.castShadow=true;chapel.add(spire);
    const winM=S({color:0x2a1a08,emissive:0xffb347,emissiveIntensity:2.2,roughness:.4});
    for(const s of [-1,1])for(const z of [-6,0,6]){const w=new THREE.Mesh(new THREE.PlaneGeometry(1.6,3.4),winM);w.position.set(s*6.05,6.5,z);w.rotation.y=s*PI/2;chapel.add(w);
      const arch=new THREE.Mesh(new THREE.CircleGeometry(.8,12,0,PI),winM);arch.position.set(s*6.06,8.2,z);arch.rotation.y=s*PI/2;chapel.add(arch);}
    const rose=new THREE.Mesh(new THREE.CircleGeometry(.95,20),winM);rose.position.set(0,14,15.55);chapel.add(rose);
    const door=new THREE.Mesh(new THREE.PlaneGeometry(3,5),S({map:A('planks_color.jpg'),roughness:.8,color:0x8a6f55}));door.position.set(0,3.5,15.56);chapel.add(door);
    const bellGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:A('glow.png'),color:0xffb347,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.55}));bellGlow.scale.set(9,9,1);bellGlow.position.set(0,15,15.8);chapel.add(bellGlow);
    for(const s of [-1,1]){const l=new THREE.Mesh(new THREE.BoxGeometry(.45,.6,.45),S({color:0x332211,emissive:0xffb24a,emissiveIntensity:3}));l.position.set(s*2.3,5.2,15.8);chapel.add(l);
      const lg=new THREE.Sprite(new THREE.SpriteMaterial({map:A('glow.png'),color:0xffaa44,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.6}));lg.scale.set(5,5,1);lg.position.set(s*2.3,5.2,16);chapel.add(lg);}   // lanterns by the door
    H.chapel={x:cx,y:cy+20,z:cz};
    // --- gravestones: in rings round the chapel, and scattered beside every road (also in the strips between the split roads) ---
    const graveM=triMat('haunted/grave',{scale:.5,color:0x9a9c9a,rough:.95}),slabs=[],crosses=[],obel=[];
    const putGrave=(x,z,face)=>{const y=ground(x,z),k=rnd(),tilt=r2(.12),s=1.05+rnd()*.55;(k<.6?slabs:k<.85?crosses:obel).push([x,y,z,face+r2(.25),tilt,s]);};
    for(let ring=0;ring<8;ring++){const R=21+ring*6.5,n=Math.round(R*1.05);for(let q=0;q<n;q++){const a=q/n*TAU+ring*.37+r2(.05),x=cx+Math.cos(a)*R+r2(1),z=cz+Math.sin(a)*R+r2(1);
      if(!far(x,z,4)||rnd()<.12)continue;putGrave(x,z,Math.atan2(cx-x,cz-z));}}
    for(let t=0,made=0;t<12000&&made<560;t++){const x=r2(220),z=r2(220),r=near(x,z,40);if(!r)continue;const d=r.d-r.q.hw;if(d<2.5||d>20)continue;putGrave(x,z,Math.atan2(r.q.x-x,r.q.z-z));made++;}
    const slabShape=new THREE.Shape();slabShape.moveTo(-.55,0);slabShape.lineTo(-.55,1.05);slabShape.absarc(0,1.05,.55,PI,0,true);slabShape.lineTo(.55,0);slabShape.lineTo(-.55,0);
    const slabG=new THREE.ExtrudeGeometry(slabShape,{depth:.22,bevelEnabled:true,bevelThickness:.04,bevelSize:.04,bevelSegments:2,curveSegments:10});slabG.translate(0,0,-.11);
    const crossG=mergeGeos([new THREE.BoxGeometry(.26,2.1,.26).translate(0,1.05,0),new THREE.BoxGeometry(1.1,.24,.24).translate(0,1.45,0),new THREE.BoxGeometry(.7,.3,.5).translate(0,.15,0)]);
    const obelG=mergeGeos([new THREE.CylinderGeometry(.18,.34,2.4,4).rotateY(PI/4).translate(0,1.5,0),new THREE.BoxGeometry(.9,.35,.9).translate(0,.17,0),new THREE.ConeGeometry(.24,.4,4).rotateY(PI/4).translate(0,2.9,0)]);
    const o=new THREE.Object3D();
    for(const [geo,list] of [[slabG,slabs],[crossG,crosses],[obelG,obel]]){if(!list.length)continue;const im=new THREE.InstancedMesh(geo,graveM,list.length);
      list.forEach(([x,y,z,ry,tilt,s],j)=>{o.position.set(x,y-.15,z);o.rotation.set(tilt,ry,tilt*.6);o.scale.setScalar(s);o.updateMatrix();im.setMatrixAt(j,o.matrix);});
      im.castShadow=im.receiveShadow=true;im.frustumCulled=false;world.add(im);}
    // iron fence round the churchyard, with a gate gap
    const ironM=S({color:0x1d1d22,roughness:.45,metalness:.8}),bars=[],rails=[],R0=76;
    for(let q=0;q<520;q++){const a=q/520*TAU;if(Math.abs(((a-1.2+PI)%TAU+TAU)%TAU-PI)<.07)continue;const x=cx+Math.cos(a)*R0,z=cz+Math.sin(a)*R0;if(!far(x,z,3))continue;bars.push([x,ground(x,z),z,a]);}
    const barG=mergeGeos([new THREE.CylinderGeometry(.045,.045,2.1,5).translate(0,1.05,0),new THREE.ConeGeometry(.09,.25,4).translate(0,2.2,0)]),barIM=new THREE.InstancedMesh(barG,ironM,Math.max(1,bars.length));
    bars.forEach(([x,y,z],j)=>{o.position.set(x,y-.1,z);o.rotation.set(0,0,0);o.scale.setScalar(1);o.updateMatrix();barIM.setMatrixAt(j,o.matrix);});barIM.count=bars.length;barIM.frustumCulled=false;barIM.castShadow=true;world.add(barIM);
    for(let q=0;q<bars.length-1;q++){const [x1,y1,z1]=bars[q],[x2,y2,z2]=bars[q+1],Ln=Math.hypot(x2-x1,z2-z1);if(Ln>2)continue;for(const h of [.45,1.8])rails.push([(x1+x2)/2,(y1+y2)/2+h-.1,(z1+z2)/2,Math.atan2(x2-x1,z2-z1),Ln]);}
    const railIM=new THREE.InstancedMesh(new THREE.BoxGeometry(.06,.07,1),ironM,Math.max(1,rails.length));rails.forEach(([x,y,z,ry,Ln],j)=>{o.position.set(x,y,z);o.rotation.set(0,ry,0);o.scale.set(1,1,Ln+.02);o.updateMatrix();railIM.setMatrixAt(j,o.matrix);});
    railIM.count=rails.length;railIM.frustumCulled=false;world.add(railIM);
    // --- lanterns on iron posts along the road (warm light on the cobbles) ---
    const lamps=[],pools=[],glows=[],every=Math.round(26/step);
    for(let k=0;k<L;k+=every){const q=LINE[k];if(!q||q.fork||!flat(k))continue;const s=(k/every)%2?1:-1,d=q.hw+1.8,x=q.x+q.nx*s*d,z=q.z+q.nz*s*d,y=Math.max(ground(x,z),q.y-.2);
      lamps.push([x,y,z,head(k)]);glows.push([x,y+3.35,z]);pools.push([q.x+q.nx*s*(q.hw-2.5),q.y+.06,q.z+q.nz*s*(q.hw-2.5)]);}
    const postG=mergeGeos([new THREE.CylinderGeometry(.08,.12,3,6).translate(0,1.5,0),new THREE.BoxGeometry(.5,.12,.5).translate(0,3.05,0),new THREE.ConeGeometry(.42,.4,4).rotateY(PI/4).translate(0,3.85,0)]);
    const postIM=new THREE.InstancedMesh(postG,ironM,lamps.length),glassIM=new THREE.InstancedMesh(new THREE.BoxGeometry(.4,.55,.4),S({color:0x332211,emissive:0xffb24a,emissiveIntensity:3}),lamps.length);
    lamps.forEach(([x,y,z,h],j)=>{o.position.set(x,y,z);o.rotation.set(0,h,0);o.scale.setScalar(1);o.updateMatrix();postIM.setMatrixAt(j,o.matrix);o.position.y=y+3.38;o.updateMatrix();glassIM.setMatrixAt(j,o.matrix);});
    postIM.castShadow=true;postIM.frustumCulled=glassIM.frustumCulled=false;world.add(postIM,glassIM);
    pts(glows,4.2,0xffaa44,.6,A('glow.png'),true);
    const poolM=new THREE.MeshBasicMaterial({map:A('glow.png'),color:0x7a5426,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
    const poolIM=new THREE.InstancedMesh(new THREE.PlaneGeometry(9,9).rotateX(-PI/2),poolM,Math.max(1,pools.length));pools.forEach(([x,y,z],j)=>{o.position.set(x,y,z);o.rotation.set(0,0,0);o.scale.setScalar(1);o.updateMatrix();poolIM.setMatrixAt(j,o.matrix);});
    poolIM.count=pools.length;poolIM.frustumCulled=false;poolIM.renderOrder=2;world.add(poolIM);
    // --- pumpkins with glowing carved faces, in little groups by the road and at the chapel door ---
    const pumpG=new THREE.SphereGeometry(.6,20,12);{const pa=pumpG.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),a=Math.atan2(z,x),f=1+.09*Math.cos(a*8);pa.setXYZ(i,x*f*1.15,y*.78,z*f*1.15);}pumpG.computeVertexNormals();}
    const stemG=new THREE.CylinderGeometry(.06,.09,.3,6).translate(0,.55,0),pumps=[];
    const addP=(x,z,face)=>{pumps.push([x,ground(x,z)+.42,z,face,.8+rnd()*.6]);};
    for(let k=11;k<L;k+=Math.round(58/step)){const q=LINE[k];if(!q||q.fork)continue;const s=rnd()<.5?1:-1;
      for(let m=0;m<3;m++){const d=q.hw+2.8+m*1.3+rnd(),x=q.x+q.nx*s*d+r2(.6),z=q.z+q.nz*s*d+r2(.6);if(far(x,z,2))addP(x,z,Math.atan2(q.x-x,q.z-z));}}
    for(const s of [-1,1]){const ry=chapel.rotation.y,lx=cx+Math.sin(ry)*19+Math.cos(ry)*s*2.5,lz=cz+Math.cos(ry)*19-Math.sin(ry)*s*2.5;addP(lx,lz,ry);}
    const pumpM=S({color:0xd8661a,roughness:.55}),faceM=new THREE.MeshBasicMaterial({map:A('pumpkin_face.png'),transparent:true,alphaTest:.3,color:0xffffff,depthWrite:false});
    const pIM=new THREE.InstancedMesh(pumpG,pumpM,pumps.length),sIM=new THREE.InstancedMesh(stemG,S({color:0x4a5a2a,roughness:.8}),pumps.length),fIM=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.05,1.05).translate(0,.02,.8),faceM,pumps.length);
    pumps.forEach(([x,y,z,f,s],j)=>{o.position.set(x,y,z);o.rotation.set(0,f,0);o.scale.setScalar(s);o.updateMatrix();pIM.setMatrixAt(j,o.matrix);sIM.setMatrixAt(j,o.matrix);fIM.setMatrixAt(j,o.matrix);});
    pIM.castShadow=true;for(const m of [pIM,sIM,fIM]){m.frustumCulled=false;world.add(m);}
    pts(pumps.map(([x,y,z])=>[x,y+.1,z]),2.8,0xff7a1a,.45,A('glow.png'),true);
    // --- ground fog: big soft puffs lying low across the valley ---
    const fogA=[],fogB=[];for(let q=0;q<170;q++){const x=r2(230),z=r2(230),onRoad=!far(x,z,0);if(onRoad&&rnd()<.75)continue;(q%2?fogA:fogB).push([x,ground(x,z)+(onRoad?3.4:1.6+rnd()*1.6),z]);}
    pts(fogA,26,0x8a96b0,.22,atex('cloud.png'),false);pts(fogB,38,0x6d7890,.26,atex('cloud.png'),false);   // low ground fog
    // --- ghosts: some drift across the road (touching one slows you), more wander over the graves ---
    const gm=new THREE.SpriteMaterial({map:A('ghost.png'),transparent:true,depthWrite:false,opacity:.82,color:0xe8f0ff});
    const gl=()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:A('glow.png'),color:0x9fc8ff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.35}));s.scale.set(7,7,1);world.add(s);return s;};
    const addGhost=(q,k,amp)=>{const sp=new THREE.Sprite(gm);sp.scale.set(3,3,1);world.add(sp);H.ghosts.push({q,sp,glow:gl(),per:5.5+k%3*1.3,ph:k*1.7,amp,x:0,y:0,z:0});};
    let gk=0;for(let k=Math.round(70/step);k<L-20;k+=Math.round(105/step)){const q=LINE[k];if(!q||q.fork||!flat(k))continue;addGhost(q,gk++,q.hw+3.5);}
    const fa=def.forks[0];if(fa){const ia=LINE.reduce((b,q,k)=>q&&Math.hypot(q.x-fa.a[0],q.z-fa.a[1])<Math.hypot(LINE[b].x-fa.a[0],LINE[b].z-fa.a[1])?k:b,0),k=(ia+Math.round(95/step))%L,q=LINE[k];
      if(q){const r=near(q.x,q.z,30);addGhost({x:q.x,z:q.z,y:r?r.q.y:q.y,nx:q.nx,nz:q.nz},gk++,7);}}   // one haunts the graveyard path in the split
    for(let q=0;q<14;q++){const sp=new THREE.Sprite(gm);sp.scale.set(2.6,2.6,1);world.add(sp);H.wander.push({sp,a:q/14*TAU,r:30+rnd()*40,sp0:.05+rnd()*.06,h:1.8+rnd()*2});}
    // --- bats circling the chapel spire ---
    const batTex=canvasTex(64,32,c=>{c.fillStyle='#0b0b10';c.beginPath();c.moveTo(32,18);c.quadraticCurveTo(24,6,4,10);c.quadraticCurveTo(10,14,8,20);c.quadraticCurveTo(16,16,22,22);c.quadraticCurveTo(28,20,32,26);
      c.quadraticCurveTo(36,20,42,22);c.quadraticCurveTo(48,16,56,20);c.quadraticCurveTo(54,14,60,10);c.quadraticCurveTo(40,6,32,18);c.fill();c.beginPath();c.arc(32,16,4,0,TAU);c.fill();});
    const batM=new THREE.SpriteMaterial({map:batTex,transparent:true,depthWrite:false});
    for(let q=0;q<9;q++){const sp=new THREE.Sprite(batM);sp.scale.set(1.6,.8,1);world.add(sp);H.bats.push({sp,a:q/9*TAU,r:7+rnd()*9,h:18+rnd()*10,w:.6+rnd()*.5});}
    // --- a big moon (the photo sky has one too: this one is bigger and brighter); it follows the camera so it always looks far away ---
    const moon=new THREE.Sprite(new THREE.SpriteMaterial({map:A('moon.png'),transparent:true,depthWrite:false,fog:false,color:0xf4f6ff})),halo=new THREE.Sprite(new THREE.SpriteMaterial({map:A('glow.png'),transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending,color:0x6d7fb0,opacity:.7}));
    moon.scale.set(90,90,1);halo.scale.set(300,300,1);moon.renderOrder=-50;halo.renderOrder=-51;world.add(halo,moon);
    for(const sp of [moon,halo])sp.onBeforeRender=(r,sc,cam)=>{sp.position.copy(cam.position).addScaledVector(H.moonDir,560);sp.updateMatrixWorld();H.scene=sc;};},

  frame(dt){const H=HAUNT;if(!H.ghosts)return;H.t+=dt;const t=H.t,TAU=Math.PI*2;
    if(H.scene&&H.scene.fog)H.scene.fog.near=45;   // misty: things fade sooner at night
    if(H.plantsFixed++%20===0){for(const o of H.world.children)if(o.isInstancedMesh&&o.material&&o.material.map===H.plantMap)o.material=H.weedM;}   // jungle plants become dry weeds
    for(const g of H.ghosts){const q=g.q,s=Math.sin(TAU*(t/g.per)+g.ph),lat=s*g.amp,y=q.y+1.9+Math.sin(t*2.3+g.ph)*.35;
      g.x=q.x+q.nx*lat;g.z=q.z+q.nz*lat;g.y=y;g.sp.position.set(g.x,y,g.z);g.glow.position.set(g.x,y,g.z);g.sp.material.rotation=0;}
    const c=H.chapel;
    for(const w of H.wander){w.a+=dt*w.sp0;const x=c.x+Math.cos(w.a)*w.r,z=c.z+Math.sin(w.a)*w.r;w.sp.position.set(x,terrainAt(x,z)+w.h+Math.sin(t*1.7+w.r)*.4,z);}
    for(const b of H.bats){b.a+=dt*b.w;b.sp.position.set(c.x+Math.cos(b.a)*b.r,c.y+b.h-20+Math.sin(b.a*3)*1.2,c.z+Math.sin(b.a)*b.r);b.sp.scale.y=.8*(.5+.5*Math.abs(Math.sin(t*14+b.r)));}
    H.now=(H.now||0)+dt;
    for(const k of standings()){if(k.gone||!k.mine||k.rail||k.done)continue;if((H.cool.get(k)||0)>H.now)continue;   // a ghost goes right through you: a chill that slows you down
      for(const g of H.ghosts){const dx=k.pos.x-g.x,dz=k.pos.z-g.z;if(dx*dx+dz*dz<2.3*2.3&&Math.abs(k.pos.y+1-g.y)<2.6){H.cool.set(k,H.now+1.6);if(k.speed>8)k.speed*=.6;k.spin=Math.max(k.spin||0,.35);
        if(!k.isBot)flash('Boo! A ghost went through you','blue');break;}}}}
});
})();
