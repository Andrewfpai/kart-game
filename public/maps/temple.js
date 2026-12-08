/* Desert Temple: golden dunes, a step pyramid, obelisks, an oasis, and a temple carved into a sandstone cliff.
   Split on the north side: through the temple tunnel (a rolling boulder chases you) or over three big dune jumps. */
KART_MAPS.push({
  id:'temple',name:'Desert Temple',tag:'Adventure',seed:512,
  desc:'Golden dunes, a giant pyramid and an oasis. Race a rolling boulder through the temple, or fly over three dune jumps.',
  ctrl:[[-110,-150],[-30,-156],[50,-150],[110,-136],[150,-104],[166,-55],[162,-5],[150,45],[122,92],[72,124],[10,140],[-50,146],[-106,130],[-146,96],[-162,48],[-138,10],[-108,-28],[-128,-70],[-158,-104],[-142,-140]],
  height:[[[110,-136],0],[[150,-104],5,'lin'],[[166,-55],11,'lin'],[[162,-8],11],[{p:[162,-8],d:1},3],[[150,45],3],[[122,92],0]],
  jumps:[{at:[162,-8],rise:2,ramp:12,len:24}],   // off the dune ridge and over a deep sand pit
  forks:[{a:[122,92],b:[-106,130],hw:6.5,split:60,merge:60,routes:[
    {name:'Temple tunnel',off:16,cave:[.3,.72]},
    {name:'Dune jumps',off:-16,h:[[.29,0],[.349,3.4,'lin'],[.3495,0],[.49,0],[.548,3.4,'lin'],[.5485,0],[.685,0],[.739,3.4,'lin'],[.7395,0]]}]}],
  terrain:{rivers:[{pts:[[-82,18],[-62,30],[-44,26],[-36,14]],level:[.15,.15,.15,.15],bed:[-1.8,-1.8,-1.8,-1.8],w:[12,16,14,9]}]},   // the oasis pool
  noPosts:true,noKerbs:true,noFence:true,
  sky:0xbcd3e8,hemi:[0xfff4e0,0xb59a6a],sun:0xfff1d8,ground:['#d9b77a','#cfa96a'],asphalt:'#b9a17c',roof:0xc9a86a,
  scenery:{kind:'none'},back:{kind:'none'},
  song:[116,2,0],
  real:{sky:'temple/sky',sun:[.754,.62,.43],fog:0xdcc9a8,fogFar:950,exp:1.15,light:[.55,2.0],sunC:0xfff0d6,hemiG:0xb89c6c,bloom:.3,
    road:{tex:'temple/road',rough:.88,env:.8,color:0xb4a792}},

  // NOTE: the game's main code is inside a { } block, so its constants (P, NR, world, colliders...) can't be seen from here.
  // This map only uses the game's functions (atex, triMat, nearestRoad, terrainAt, instances, centreLine, standings, hitKart, flash...).
  build(def){
    const PI=Math.PI,TAU=PI*2,HW=8,NN=900;let sd=512;const rnd=()=>{sd=(sd+0x6D2B79F5)|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;},r2=n=>(rnd()-.5)*2*n;
    const dummy=instances(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),[]),world=dummy.parent;world.remove(dummy);
    const C=centreLine(def,NN),tan=i=>{const a=C[(i+NN-1)%NN],b=C[(i+1)%NN],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;return [dx/l,dz/l];};
    const nrm=i=>{const [fx,fz]=tan(i);return [fz,-fx];},head=i=>{const [fx,fz]=tan(i);return Math.atan2(fx,fz);};
    const near=(x,z)=>{const r=nearestRoad(x,z,90);return r?r.d:999;};
    const idxOf=([x,z])=>{let b=0,bd=1e9;C.forEach((p,i)=>{const d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;b=i;}});return b;};
    const injectWP=sh=>{sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 vWP;\nvarying vec3 vWN;\nvoid main() {').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n  vWP=(modelMatrix*vec4(transformed,1.0)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);');
      sh.fragmentShader=sh.fragmentShader.replace('void main() {','varying vec3 vWP;\nvarying vec3 vWN;\nvoid main() {');};
    const M=realMats(),S=o=>new THREE.MeshStandardMaterial(o),o3=new THREE.Object3D();
    const jr=atex('j_rock_color.jpg'),leafT=atex('leaves.png'),frondT=atex('j_frond.png'),waterT=atex('j_water_normal.jpg'),plantT=atex('j_plants.png');
    const sandRock=triMat('temple/rock',{scale:.085,color:0xe2d0b6,side:THREE.DoubleSide}),sandRockDark=triMat('temple/rock',{scale:.085,color:0xa38a6e,side:THREE.DoubleSide});
    const blocks=triMat('temple/blocks',{scale:.075,color:0xf6e4c8}),ruin=triMat('temple/ruin',{scale:.12,color:0xf0dcc0});
    this._plantT=plantT;this._world=world;this._t=0;this._sweep=0;
    // 1. golden sand instead of the jungle floor; jungle trees and plants go; mossy rock becomes sandstone
    function sandGround(){const m=S({map:atex('temple/sand_color.jpg'),normalMap:atex('temple/sand_normal.jpg',{srgb:false}),roughnessMap:atex('temple/sand_rough.jpg',{srgb:false}),roughness:1,color:0xd9ccb6});
      const rock=atex('temple/rock_color.jpg');
      m.onBeforeCompile=sh=>{sh.uniforms.rockMap={value:rock};injectWP(sh);
        sh.fragmentShader=sh.fragmentShader.replace('varying vec3 vWN;','varying vec3 vWN;\nuniform sampler2D rockMap;').replace('#include <map_fragment>',`#include <map_fragment>
        vec3 big=texture2D(map,vWP.xz*.011).rgb;diffuseColor.rgb*=mix(vec3(1.0),big*1.9,.3);
        diffuseColor.rgb*=.9+.14*sin(vWP.x*.019+1.3)*sin(vWP.z*.023);
        vec3 an=abs(normalize(vWN));an=pow(an,vec3(3.0));an/=an.x+an.y+an.z;
        vec3 rk=texture2D(rockMap,vWP.zy*.08).rgb*an.x+texture2D(rockMap,vWP.xz*.08).rgb*an.y+texture2D(rockMap,vWP.xy*.08).rgb*an.z;
        rk=pow(rk,vec3(2.2));diffuseColor.rgb=mix(diffuseColor.rgb,rk*vec3(1.05,.95,.82),smoothstep(.78,.55,abs(vWN.y)));`);};
      m.customProgramCacheKey=()=>'templesand';return m;}
    const kill=[];
    world.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(!m||Array.isArray(m))return;
      if(o.isInstancedMesh&&(m===M.bark||m.map===leafT||m.map===frondT||m.map===plantT)){kill.push(o);return;}
      if(m.map===jr)o.material=m.color.r<.8?sandRockDark:sandRock;
      if(m.normalMap===waterT){m.color.setHex(0x2e6664);m.userData.c0=0x2e6664;}
      if(o.geometry.type==='ShapeGeometry'&&m.color&&m.color.getHex()===0x48563a){m.color.setHex(0xc9a670);m.userData.c0=0xc9a670;}
      if(o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.widthSegments>=100)o.material=sandGround();});
    for(const o of kill)o.parent.remove(o);

    // 2. the step pyramid in the middle (gold cap), and two smaller ones
    const pyramid=(x,z,base,h,steps,rot)=>{const parts=[];for(let k=0;k<steps;k++){const s=base*(1-k/steps),st=h/steps,g=new THREE.BoxGeometry(s,st,s);g.translate(0,(k+.5)*st,0);parts.push(g);}
      const m=new THREE.Mesh(mergeGeos(parts),blocks);m.position.set(x,terrainAt(x,z)-1.5,z);m.rotation.y=rot;m.castShadow=true;m.receiveShadow=true;world.add(m);
      const cap=new THREE.Mesh(new THREE.ConeGeometry(base/steps*.75,h/steps*1.6,4),S({color:0xd9a93c,roughness:.25,metalness:1}));cap.position.set(x,m.position.y+h+h/steps*.8,z);cap.rotation.y=rot+PI/4;world.add(cap);};
    pyramid(10,-10,104,62,28,.12);pyramid(-38,-62,44,26,12,.12);pyramid(58,52,36,21,10,.12);

    // 3. obelisks with carved signs: pairs along the start straight, two by the pyramid
    const glyphM=S({map:atex('temple/glyphs.jpg'),color:0xc4a97c,roughness:.85});
    const obG=new THREE.CylinderGeometry(.75,1.25,16,4,1);obG.rotateY(PI/4);obG.translate(0,8,0);const tipG=new THREE.ConeGeometry(.75*1.414,1.8,4);tipG.translate(0,16.9,0);
    const tipM=S({color:0xe3b24a,roughness:.3,metalness:1}),obs=[];
    for(const i of [40,80,120])for(const s of [1,-1]){const [nx,nz]=nrm(i);obs.push([C[i].x+nx*s*(HW+7),C[i].z+nz*s*(HW+7),head(i)]);}
    obs.push([-48,-8,.3],[66,-14,.3]);
    const obI=new THREE.InstancedMesh(obG,glyphM,obs.length),tipI=new THREE.InstancedMesh(tipG,tipM,obs.length);
    obs.forEach(([x,z,h],j)=>{o3.position.set(x,terrainAt(x,z)-.2,z);o3.rotation.set(0,h,0);o3.scale.setScalar(1);o3.updateMatrix();obI.setMatrixAt(j,o3.matrix);tipI.setMatrixAt(j,o3.matrix);});
    for(const im of [obI,tipI]){im.castShadow=true;im.frustumCulled=false;world.add(im);}

    // 4. the temple carved into the cliff: pylons, columns and carvings at both ends of the tunnel
    const f0=def.forks[0],ia=idxOf(f0.a),ib=idxOf(f0.b),flen=(ib-ia+NN)%NN,[c0,c1]=f0.routes[0].cave,cave=[];
    for(let j=Math.round(c0*flen);j<=Math.round(c1*flen);j++){const i=(ia+j)%NN,[nx,nz]=nrm(i);let q=null;
      for(let l=10;l<=22&&!q;l+=1.5){const r=nearestRoad(C[i].x+nx*l,C[i].z+nz*l,3);if(r&&r.q.r===0)q=r.q;}
      if(q)cave.push({x:q.x,z:q.z,y:q.y,h:head(i)});}
    const facade=(c,back)=>{const g=new THREE.Group();g.position.set(c.x,c.y-.3,c.z);g.rotation.y=c.h+(back?PI:0);world.add(g);
      const add=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;};
      for(const s of [1,-1]){const py=new THREE.CylinderGeometry(5.2,7.4,27,4,1);py.rotateY(PI/4);py.scale(1,1,.55);add(py,blocks,s*16.5,13.5,-2.5);
        const pan=add(new THREE.PlaneGeometry(6.4,17),glyphM,s*16.5,13.5,-5.9);pan.rotation.y=PI;pan.castShadow=false;
        for(const x of [10.4,13.2]){add(new THREE.CylinderGeometry(.9,1.05,9.6,18),ruin,s*x,4.8,-6);add(new THREE.BoxGeometry(2.6,.9,2.6),ruin,s*x,10,-6);}
        const torch=add(new THREE.ConeGeometry(.45,1.4,10),S({color:0xffb347,emissive:0xff8a1c,emissiveIntensity:3}),s*8.8,7.2,-6.4);torch.castShadow=false;}
      add(new THREE.BoxGeometry(30,3,4.6),blocks,0,11.6,-5.4);add(new THREE.BoxGeometry(34,1.6,5.6),blocks,0,13.9,-5.6);
      const rel=add(new THREE.PlaneGeometry(22,8),glyphM,0,18.5,-4.2);rel.rotation.y=PI;rel.castShadow=false;
      add(new THREE.BoxGeometry(24,10,4),blocks,0,18.5,-1.9);
      add(new THREE.CylinderGeometry(3.2,3.2,.5,32).rotateX(PI/2),S({color:0xd9a93c,roughness:.3,metalness:1}),0,18.6,-4.5);};
    if(cave.length>8){facade(cave[0],false);facade(cave[cave.length-1],true);}

    // 5. ruins: rows of columns (some broken), fallen column pieces, wall pieces
    const colG=new THREE.CylinderGeometry(1,1.15,1,18),cols=[],drums=[],walls=[];
    const site=(cx,cz,rows,len,ang)=>{for(let r=0;r<rows;r++)for(let k=0;k<len;k++){const lx=(k-(len-1)/2)*5.2,lz=r*7,x=cx+Math.cos(ang)*lx-Math.sin(ang)*lz,z=cz+Math.sin(ang)*lx+Math.cos(ang)*lz;
        if(near(x,z)<HW+6)continue;const h=rnd()<.35?2+rnd()*4:8+rnd()*3;cols.push([x,z,h]);if(h<7&&rnd()<.8)drums.push([x+r2(5),z+r2(5),rnd()*TAU]);}
      for(let w=0;w<3;w++){const x=cx+r2(16),z=cz+r2(16);if(near(x,z)<HW+8)continue;walls.push([x,z,6+rnd()*10,2+rnd()*4,ang+r2(.2)]);}};
    site(-20,-110,2,7,.05);site(95,-60,2,5,1.4);site(-118,70,2,4,.9);site(30,95,1,6,.2);site(-60,-80,1,4,.6);
    const colI=new THREE.InstancedMesh(colG,ruin,cols.length);cols.forEach(([x,z,h],j)=>{o3.position.set(x,terrainAt(x,z)-.3+h/2,z);o3.rotation.set(0,rnd()*TAU,0);o3.scale.set(1,h,1);o3.updateMatrix();colI.setMatrixAt(j,o3.matrix);});
    const capI=new THREE.InstancedMesh(new THREE.BoxGeometry(2.7,.9,2.7),ruin,cols.length);cols.forEach(([x,z,h],j)=>{o3.position.set(x,terrainAt(x,z)-.3+h+.45,z);o3.rotation.set(0,0,0);o3.scale.setScalar(h>7?1:.001);o3.updateMatrix();capI.setMatrixAt(j,o3.matrix);});
    const drI=new THREE.InstancedMesh(colG,ruin,Math.max(1,drums.length));drI.count=drums.length;drums.forEach(([x,z,a],j)=>{o3.position.set(x,terrainAt(x,z)+.6,z);o3.rotation.set(0,a,PI/2);o3.scale.set(1,1.6+rnd()*2,1);o3.updateMatrix();drI.setMatrixAt(j,o3.matrix);});
    const wlI=new THREE.InstancedMesh(lumpy(new THREE.BoxGeometry(1,1,1,4,4,2),.04,3),ruin,Math.max(1,walls.length));wlI.count=walls.length;walls.forEach(([x,z,w,h,a],j)=>{o3.position.set(x,terrainAt(x,z)-.3+h/2,z);o3.rotation.set(0,a,0);o3.scale.set(w,h,1.6);o3.updateMatrix();wlI.setMatrixAt(j,o3.matrix);});
    for(const im of [colI,capI,drI,wlI]){im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;world.add(im);}

    // 6. the oasis: palms round the pool and here and there by the road; dry desert bushes everywhere
    const frondM=S({map:frondT,alphaTest:.5,side:THREE.DoubleSide,roughness:.8,color:0xa9bd86});
    frondM.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:frondT,alphaTest:.5});
    const palms=[palmShape(),palmShape(),palmShape()],spots=[[],[],[]];
    for(let k=0;k<26;k++){const a=k/26*TAU+r2(.1),r=19+rnd()*14,x=-58+Math.cos(a)*r*1.2,z=24+Math.sin(a)*r;if(near(x,z)<HW+5)continue;spots[k%3].push([x,z,.9+rnd()*.45,rnd()*TAU,terrainAt(x,z)-.3]);}
    for(let k=0;k<200;k++){const x=r2(240),z=r2(240),d=near(x,z);if(d<HW+6||d>60||Math.hypot(x-10,z+10)<75||rnd()<.45)continue;spots[k%3].push([x,z,.8+rnd()*.4,rnd()*TAU,terrainAt(x,z)-.3]);}
    plantTrees(palms,spots,{bark:M.bark,leaf:frondM});
    const scM=S({map:atex('temple/scrub.png'),alphaTest:.45,side:THREE.DoubleSide,roughness:.95,color:0xe0cfae});
    const cross=[];for(const a of [0,PI/2]){const g=new THREE.PlaneGeometry(1,1);g.translate(0,.5,0);g.rotateY(a);const na=g.attributes.normal;for(let i=0;i<na.count;i++)na.setXYZ(i,0,1,0);cross.push(g);}
    const scG=mergeGeos(cross),bush=[];
    for(let k=0;k<1500&&bush.length<520;k++){const x=r2(250),z=r2(250),d=near(x,z);if(d<HW+2.5||Math.hypot(x-10,z+10)<62)continue;bush.push([x,z]);}
    for(const im of [0,1,2,3]){const list=bush.filter((_,j)=>j%4===im),g=scG.clone(),uv=g.attributes.uv,uc=[(im%2)*.5,Math.floor(im/2)*.5];
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.5+uc[0],uv.getY(i)*.5+uc[1]);
      const I=new THREE.InstancedMesh(g,scM,Math.max(1,list.length));I.count=list.length;
      list.forEach(([x,z],j)=>{const w=1.2+rnd()*1.8;o3.position.set(x,terrainAt(x,z)-.1,z);o3.rotation.set(0,rnd()*TAU,0);o3.scale.set(w,w*(.6+rnd()*.4),w);o3.updateMatrix();I.setMatrixAt(j,o3.matrix);});
      I.receiveShadow=true;I.frustumCulled=false;world.add(I);}

    // 7. striped market canopies by the start, with crates and pots
    const stripe=(a,b)=>canvasTex(64,64,c=>{for(let x=0;x<64;x+=16){c.fillStyle=a;c.fillRect(x,0,8,64);c.fillStyle=b;c.fillRect(x+8,0,8,64);}},3,1);
    const cloths=[S({map:stripe('#b8322a','#efe3c8'),side:THREE.DoubleSide,roughness:.9}),S({map:stripe('#2a5d9a','#efe3c8'),side:THREE.DoubleSide,roughness:.9}),S({map:stripe('#c98a1e','#f2e8d2'),side:THREE.DoubleSide,roughness:.9})];
    const wood=S({color:0x6b4a2e,roughness:.85}),pot=S({color:0xa8582e,roughness:.7});
    [[18,1],[34,1],[60,-1],[88,1]].forEach(([i,side],ci)=>{const [nx,nz]=nrm(i),x=C[i].x+nx*side*(HW+11),z=C[i].z+nz*side*(HW+11),g=new THREE.Group();g.position.set(x,terrainAt(x,z)-.2,z);g.rotation.y=head(i);world.add(g);
      for(const [px,pz] of [[-3,-3],[3,-3],[-3,3],[3,3]]){const post=new THREE.Mesh(new THREE.CylinderGeometry(.09,.11,3.2,8),wood);post.position.set(px,1.6,pz);g.add(post);}
      const cl=new THREE.Mesh(new THREE.PlaneGeometry(7.2,7.2,8,8),cloths[ci%3]);const pa=cl.geometry.attributes.position;for(let q=0;q<pa.count;q++)pa.setZ(q,-.25*Math.cos(pa.getX(q)*.45)*Math.cos(pa.getY(q)*.45));cl.geometry.computeVertexNormals();
      cl.rotation.x=-PI/2;cl.position.y=3.25;cl.castShadow=true;g.add(cl);
      for(let q=0;q<4;q++){const b=new THREE.Mesh(new THREE.BoxGeometry(.9,.7,.9),wood);b.position.set(r2(2.2),.35,r2(2.2));b.rotation.y=rnd();b.castShadow=true;g.add(b);
        const pt=new THREE.Mesh(new THREE.SphereGeometry(.45,14,10),pot);pt.scale.y=1.3;pt.position.set(r2(2.4),.5,r2(2.4));g.add(pt);}});

    // 8. the rolling boulder that chases karts through the temple tunnel
    this._boulder=null;
    if(cave.length>8){const R=2.9,b=new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(R,3),.07,1.1),triMat('temple/rock',{scale:.25,color:0xc9b08a}));b.castShadow=true;b.visible=false;world.add(b);
      const shadow=new THREE.Mesh(new THREE.CircleGeometry(R*.9,20).rotateX(-PI/2),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.35,depthWrite:false}));shadow.visible=false;world.add(shadow);
      const L=cave.length,len=L*1.2,speed=20;this._boulder={b,shadow,R,cave,len,speed,cycle:len/speed+4.5,warned:-1};}
  },
  frame(dt){this._t+=dt;
    // the jungle grass code puts its big-leaf plants back after a graphics change: keep them out of the desert
    if((this._sweep-=dt)<=0){this._sweep=.5;const w=this._world;if(w)for(let i=w.children.length-1;i>=0;i--){const o=w.children[i];if(o.isInstancedMesh&&o.material&&o.material.map===this._plantT)w.remove(o);}}
    const B=this._boulder;if(!B)return;
    const t=this._t,c=t%B.cycle,d=c*B.speed-6,live=d>-6&&d<B.len+4;B.b.visible=B.shadow.visible=live;if(!live)return;
    const j=Math.max(0,Math.min(B.cave.length-1,Math.floor(d/B.len*B.cave.length))),q=B.cave[j],sw=Math.sin(t*1.3)*1.6,x=q.x+Math.cos(q.h)*sw,z=q.z-Math.sin(q.h)*sw;
    B.b.position.set(x,q.y+B.R,z);B.b.rotation.set(0,q.h,0);B.b.rotateX(d/B.R);B.shadow.position.set(x,q.y+.06,z);
    const ks=standings(),cyc=Math.floor(t/B.cycle);
    for(const k of ks){if(!k.mine||k.gone||k.rail||k.air||k.done)continue;const dx=k.pos.x-x,dz=k.pos.z-z,dd=Math.hypot(dx,dz);
      if(!k.isBot&&B.warned!==cyc&&dd<60&&dd>8&&Math.abs(k.pos.y-q.y)<4){B.warned=cyc;flash('Rolling boulder!','gold');}
      if(dd<B.R+1.3&&Math.abs(k.pos.y-q.y)<3&&!(k._tbCool>t)){k._tbCool=t+1.5;hitKart(k);}}},
});
