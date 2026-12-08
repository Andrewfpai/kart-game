/* ---------- Steelworks: a race through a steel plant ----------
   A big factory hall with glowing furnaces and an overhead crane, conveyor belts that push you faster,
   a bridge over a channel of molten steel, a pipe bridge, and a split: the dark furnace hall or the high steel gantry.
   Pictures: Poly Haven (CC0) - sky abandoned_tank_farm_05; textures concrete_floor_worn_001, factory_wall,
   rusty_corrugated_iron, metal_grate_rusty, factory_brick. Belt and hazard stripes drawn by a script. */
(function(){
const A='steelworks/';
// the main factory hall around the start straight (x from -45 to 95, z from -178 to -122)
const HALL={x0:-45,x1:95,z0:-178,z1:-122,h:24};
// conveyor belts: [from x,z] to [to x,z] on the main road
const BELTS=[[[2,-150],[66,-150]],[[-160,-62],[-156,-98]]];
let belts=[],hallSpots=[],baseExp=1.6,wasOn=false;

// one mesh per material from many pieces (pieces are placed in world space, so triplanar textures line up)
function Merger(){const lists=new Map();
  return {add(mat,geo){let l=lists.get(mat);if(!l)lists.set(mat,l=[]);l.push(geo.index?geo.toNonIndexed():geo);},
    box(mat,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0){const g=new THREE.BoxGeometry(sx,sy,sz);g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')));g.translate(x,y,z);this.add(mat,g);},
    cyl(mat,x,y,z,r0,r1,h,seg=16,rx=0,ry=0,rz=0){const g=new THREE.CylinderGeometry(r0,r1,h,seg);g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')));g.translate(x,y,z);this.add(mat,g);},
    flush(shadow=true){for(const [mat,l] of lists){let n=0;for(const g of l)n+=g.attributes.position.count;
        const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2);let o=0;
        for(const g of l){pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);if(g.attributes.uv)uv.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count;g.dispose();}
        const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(pos,3));G.setAttribute('normal',new THREE.BufferAttribute(nor,3));G.setAttribute('uv',new THREE.BufferAttribute(uv,2));
        const m=new THREE.Mesh(G,mat);m.castShadow=shadow&&!mat.transparent;m.receiveShadow=true;m.frustumCulled=false;world.add(m);}lists.clear();}};}
const nearIdx=(x,z)=>{let b=0,bd=1e18;for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;};
const S=(c,r,m=0,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:r,metalness:m},o));

KART_MAPS.push({
  id:'steelworks',name:'Steelworks',tag:'Factory',seed:419,
  desc:'Race through a steel plant: a furnace hall, conveyor belts that push you, molten steel under a bridge and a high gantry.',
  ctrl:[[-120,-150],[-50,-150],[20,-150],[90,-150],[140,-130],[160,-80],[130,-50],[60,-60],[20,-30],[30,20],[90,30],[150,40],[165,90],[140,140],[80,160],[20,130],[-30,160],[-90,160],[-140,130],[-160,80],[-128,42],[-160,0],[-160,-60],[-150,-120]],
  height:[[[60,-60],0],[[20,-30],5,'lin'],[[30,20],5],[[90,30],0,'lin'],[[150,40],0],[[165,90],9,'lin'],[[140,140],9],[[80,160],0,'lin']],
  lavaAt:[[[25,-5],60]],
  forks:[{a:[-30,160],b:[-160,80],hw:6.5,split:58,merge:58,routes:[
    {name:'Furnace hall',off:14},
    {name:'Gantry walkway',off:-14,h:[[.3,0],[.44,5,'lin'],[.58,5],[.72,0,'lin']]}]}],
  sky:0xb9a796,hemi:[0xfff0dc,0x5a5248],sun:0xffd7b0,ground:['#6f6a64','#66615b'],asphalt:'#45474c',roof:0xe8b41c,
  scenery:{kind:'none'},back:{kind:'none'},noPosts:true,noStand:true,deck:0x8a8f96,
  song:[132,2,0],
  real:{sky:A+'sky',sun:[.754,.52,.555],fog:0xb6a898,fogFar:950,exp:1.6,light:[.75,2.1],sunC:0xffdcb8,hemiG:0x6a6258,bloom:.55,
    ground:{tex:A+'ground',rep:300,rough:.97,color:0xd6d0c8},road:'asphalt',scenery:'none'},

  build(def){
    baseExp=def.real.exp;const M=Merger();
    const wall=triMat(A+'wall',{scale:.08,color:0xe0dcd6}),iron=triMat(A+'iron',{scale:.07,side:THREE.DoubleSide,color:0xd8ccc2}),brick=triMat(A+'brick',{scale:.12}),grate=triMat(A+'grate',{scale:.25,metal:.4,rough:.6});
    const glass=S(0x34404c,.12,.7),steel=S(0x7c838c,.42,.85),paintY=S(0xd9a414,.45,.3),paintB=S(0x2a5a8c,.5,.25),dark=S(0x2b2d31,.6,.5),conc=triMat(A+'wall',{scale:.09,color:0xc9c4bb,rough:.9}),haz=S(0xffffff,.6,0,{map:atex(A+'hazard.jpg',{rep:[1,1]})});
    const lampM=S(0xfff3d6,.3,0,{emissive:0xfff0cc,emissiveIntensity:2.2}),skyM=S(0xdfe9f2,.3,0,{emissive:0xc9dcef,emissiveIntensity:1.1,side:THREE.DoubleSide});
    const glowM=lavaMat([1,1]);glowM.emissive.setHex(0xffc890);glowM.emissiveIntensity=2.6;

    // ---- 1. the main hall ----
    const H=HALL,W=H.x1-H.x0,D=H.z1-H.z0,cx=(H.x0+H.x1)/2,cz=(H.z0+H.z1)/2,door=13,doorH=13;
    for(const z of [H.z0,H.z1])M.box(wall,cx,H.h/2,z,W,H.h,.8);                                   // long walls
    for(const x of [H.x0,H.x1]){M.box(wall,x,H.h/2,H.z0+(D/2-door)/2,.8,H.h,D/2-door);M.box(wall,x,H.h/2,H.z1-(D/2-door)/2,.8,H.h,D/2-door);M.box(wall,x,(H.h+doorH)/2,cz,.8,H.h-doorH,2*door);   // end walls with a big door
      M.box(paintY,x,doorH+.4,cz,1.1,.8,2*door+1);M.box(haz,x+(x<0?-.5:.5),doorH-.2,cz,.05,.8,2*door);}
    for(const s of [-1,1])M.box(iron,cx,H.h+3.2+s*0,cz+s*D/4,W+2,.25,D/2+1.5,0,s*.22);              // the roof: two sloping sheets
    for(const x of [H.x0,H.x1])for(const s of [-1,1]){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([x,H.h,cz+s*D/2, x,H.h,cz, x,H.h+6.2,cz],3));g.computeVertexNormals();M.add(wall,g);}   // gable ends
    for(let x=H.x0+5;x<H.x1;x+=10){                                                              // steel columns and roof trusses
      for(const z of [H.z0+1.2,H.z1-1.2]){M.box(steel,x,H.h/2,z,.7,H.h,.9);M.box(steel,x,H.h/2,z,.2,H.h,1.6);}
      M.box(steel,x,H.h-.3,cz,.35,.5,D-2);
      for(let k=-3;k<=3;k++){const z=cz+k*D/8;M.box(steel,x,H.h+1.8-Math.abs(k)*.45,z,.18,3.4-Math.abs(k)*.9,.18);}
      for(const s of [-1,1])M.box(steel,x,H.h+1.6,cz+s*D/4,.22,.22,D/2+.5,0,s*.22);
      if((x-H.x0-5)%20===0){M.box(skyM,x+5,H.h+3.0,cz-D/4,6,.05,D/2-4,0,-.22);M.box(skyM,x+5,H.h+3.0,cz+D/4,6,.05,D/2-4,0,.22);}   // skylights
      for(const z of [cz-9,cz+9]){M.cyl(dark,x,H.h-3,z,.08,.08,5,6);M.cyl(dark,x,H.h-5.6,z,1.1,.5,.8,16);M.cyl(lampM,x,H.h-6.05,z,.95,.95,.06,16);}}   // hanging lamps
    for(const z of [H.z0+3,H.z1-3])M.box(paintY,cx,16,z,W-2,1.2,1.2);                              // crane rails
    // furnaces along the back wall, each with a glowing mouth
    for(const x of [-25,15,55]){const z=H.z0+6;M.box(brick,x,8,z,14,16,10);M.box(brick,x,18,z,9,4,7);M.cyl(brick,x,26,z,2.2,2.6,12,16);
      const mouth=new THREE.Mesh(new THREE.PlaneGeometry(6,5),glowM);mouth.position.set(x,4,z+5.06);world.add(mouth);
      M.box(dark,x,7.2,z+5.3,7.4,.7,.7);M.box(dark,x-3.5,4,z+5.3,.7,6,.7);M.box(dark,x+3.5,4,z+5.3,.7,6,.7);
      const gl=new THREE.Sprite(new THREE.SpriteMaterial({map:atex('cloud.png'),color:0xff8a3a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.55}));gl.scale.set(16,10,1);gl.position.set(x,4.5,z+7);world.add(gl);
      hallSpots.push(gl);}
    {const pl=new THREE.PointLight(0xff8a40,2.2,46,2);pl.position.set(15,6,H.z0+14);world.add(pl);}
    // steel coils, a ladle and barrels on the hall floor (away from the road)
    const coil=new THREE.TorusGeometry(1.1,.55,10,20);
    for(let k=0;k<14;k++){const x=H.x0+8+k*9+r2(1.5),z=H.z1-6.5+(k%2)*2.2,g=coil.clone();g.translate(x,1.65,z);M.add(steel,g);}
    M.cyl(dark,80,3.2,H.z0+8,4.2,3.2,6.4,20);M.cyl(glowM.clone(),80,6.45,H.z0+8,3.9,3.9,.1,20);
    // barriers along the road inside the hall (yellow and black)
    for(let x=H.x0+3;x<H.x1-3;x+=4)for(const s of [-1,1]){M.box(conc,x,.45,-150+s*(HW+1.6),3.6,.9,.6);M.box(haz,x,.95,-150+s*(HW+1.6),3.6,.2,.62);}
    // the overhead crane that moves slowly along the hall
    const crane=new THREE.Group();crane.position.set(cx,16.8,cz);world.add(crane);
    const cb=new THREE.Mesh(new THREE.BoxGeometry(2,1.4,D-4),paintY);cb.castShadow=true;crane.add(cb);
    const trol=new THREE.Mesh(new THREE.BoxGeometry(3,1.6,3),paintY);trol.position.y=-1;crane.add(trol);
    const rope=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,7,6),dark);rope.position.y=-5;crane.add(rope);
    const hook=new THREE.Mesh(new THREE.TorusGeometry(.6,.18,8,16,PI*1.4),steel);hook.position.y=-8.8;hook.rotation.z=PI;crane.add(hook);
    const load=new THREE.Mesh(new THREE.BoxGeometry(5,.7,1.6),steel);load.position.y=-9.8;crane.add(load);
    ANIMS.push(dt=>{const t=performance.now()/1000;crane.position.x=cx+Math.sin(t*.07)*(W/2-12);trol.position.z=Math.sin(t*.13)*(D/2-10);rope.position.z=hook.position.z=load.position.z=trol.position.z;});

    // ---- 2. conveyor belts (they push karts that drive on them) ----
    const beltTex=atex(A+'belt.jpg',{rep:[1,1]}),beltM=S(0xffffff,.7,.1,{map:beltTex,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
    ANIMS.push(dt=>{beltTex.offset.y-=dt*1.6;});belts=[];
    for(const [a,b] of BELTS){let i0=nearIdx(...a),i1=nearIdx(...b);if((i1-i0+N)%N>N/2)[i0,i1]=[i1,i0];const len=(i1-i0+N)%N,hw=2.6,pos=[],uv=[],idx=[];
      for(let j=0;j<=len;j++){const i=(i0+j)%N,p=P[i],n=NR[i];pos.push(p.x+n.x*hw,p.y+.045,p.z+n.z*hw,p.x-n.x*hw,p.y+.045,p.z-n.z*hw);uv.push(0,j*SPACING/5,1,j*SPACING/5);if(j<len){const q=j*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      const m=new THREE.Mesh(g,beltM);m.receiveShadow=true;world.add(m);
      for(let j=0;j<=len;j+=3){const i=(i0+j)%N,p=P[i],n=NR[i];for(const s of [-1,1])M.box(dark,p.x+n.x*s*(hw+.15),p.y+.12,p.z+n.z*s*(hw+.15),.3,.18,SPACING*3.1,HEAD[i]);}   // rails
      belts.push({i0,len,hw});}

    // ---- 3. molten steel: make the lava white-hot, add heat glow and steam over the channel ----
    world.traverse(o=>{const m=o.material;if(o.isMesh&&m&&m.emissiveMap&&m.map===m.emissiveMap&&m!==glowM&&/lava/.test(m.map.image&&m.map.image.src||m.map.name||'lava')){m.emissive.setHex(0xffd2a0);m.emissiveIntensity=2.4;}});
    {const i=nearIdx(25,-5),p=P[i],t=T[i],n=NR[i];
      for(let k=-6;k<=6;k++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:atex('cloud.png'),color:k%2?0xffa060:0xd8d0c8,transparent:true,depthWrite:false,opacity:.35}));const s=6+rnd()*6;sp.scale.set(s*1.4,s,1);sp.position.set(p.x+n.x*k*9,1.5+rnd()*3,p.z+n.z*k*9);world.add(sp);hallSpots.push(sp);}
      const pl=new THREE.PointLight(0xff9a50,1.6,38,2);pl.position.set(p.x,2.5,p.z);world.add(pl);
      for(const s of [-1,1])for(let j=-12;j<=12;j++){const q=(i+j+N)%N,pp=P[q],nn=NR[q];M.box(steel,pp.x+nn.x*s*(HW+.5),pp.y+1.3,pp.z+nn.z*s*(HW+.5),.12,1.2,SPACING*1.05,HEAD[q]);   // bridge handrails
        if(j%3===0)M.box(steel,pp.x+nn.x*s*(HW+.5),pp.y+.7,pp.z+nn.z*s*(HW+.5),.14,1.4,.14,HEAD[q]);}}

    // ---- 4. the fork: the furnace hall (route 0) and the gantry walkway (route 1) ----
    const F=FORKS[0];
    if(F){for(let j=Math.round(F.len*.3);j<Math.round(F.len*.7);j+=3){const i=(F.a+j)%N,p=P[i],n=NR[i],c=OFF[0][i],hw=HWF[i]+2.6,y=YR[0][i],L=SPACING*3.2,h=HEAD[i];
        for(const s of [-1,1]){const o=c+s*hw;M.box(brick,p.x+n.x*o,y+1.6,p.z+n.z*o,.9,3.2,L,h);M.box(wall,p.x+n.x*o,y+7.1,p.z+n.z*o,.7,7.8,L,h);if(j%12===0)M.box(steel,p.x+n.x*(o-s*.5),y+5.5,p.z+n.z*(o-s*.5),.5,11,.5,h);}
        M.box(iron,p.x+n.x*c,y+11.3,p.z+n.z*c,2*hw+1.4,.3,L,h);
        if(j%9===0){M.box(steel,p.x+n.x*c,y+10.6,p.z+n.z*c,2*hw,.5,.4,h);M.cyl(lampM,p.x+n.x*c,y+10.2,p.z+n.z*c,.9,.9,.08,16);}
        if(j%24===12){const o=c+(hw-1.2)*Math.sign(c||1),x=p.x+n.x*o,z=p.z+n.z*o;M.box(brick,x,y+4,z,3,8,6,h);   // small furnaces on the outer wall
          const mo=new THREE.Mesh(new THREE.PlaneGeometry(3.2,3),glowM);mo.position.set(p.x+n.x*(o-1.55*Math.sign(c||1)),y+2.2,p.z+n.z*(o-1.55*Math.sign(c||1)));mo.rotation.y=h+(c>0?-PI/2:PI/2);world.add(mo);}}
      {const i=(F.a+Math.round(F.len*.5))%N,c=OFF[0][i];const pl=new THREE.PointLight(0xff8a40,2,40,2);pl.position.set(P[i].x+NR[i].x*c,6,P[i].z+NR[i].z*c);world.add(pl);}
      // the gantry: a grated deck on steel columns, with side beams and handrails
      const pos=[],idx=[],uv=[];let v=0;
      for(let j=0;j<=F.len;j++){const i=(F.a+j)%N,p=P[i],n=NR[i],c=OFF[1][i],hw=HWF[i],y=YR[1][i]+.035;pos.push(p.x+n.x*(c+hw),y,p.z+n.z*(c+hw),p.x+n.x*(c-hw),y,p.z+n.z*(c-hw));uv.push(0,j*SPACING/3,hw*2/3,j*SPACING/3);
        const up=y-P[i].y;if(j<F.len&&up>.25&&YR[1][(i+1)%N]-P[(i+1)%N].y>.25){const q=j*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);}
        if(up>.6&&j%3===0){for(const s of [-1,1]){const o=c+s*(hw+.25);M.box(paintB,p.x+n.x*o,y-.5,p.z+n.z*o,.3,1,SPACING*3.15,HEAD[i]);M.box(steel,p.x+n.x*o,y+1.15,p.z+n.z*o,.1,.1,SPACING*3.15,HEAD[i]);
            if(j%6===0){M.box(steel,p.x+n.x*o,y+.6,p.z+n.z*o,.1,1.2,.1,HEAD[i]);if(up>1.2)M.box(paintB,p.x+n.x*o,(y-1)/2,p.z+n.z*o,.45,y-1,.45,HEAD[i]);}}
          M.box(paintB,p.x+n.x*c,y-.6,p.z+n.z*c,2*hw,.25,.4,HEAD[i]);}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      const gm=S(0xd8dce0,.55,.6,{map:atex(A+'grate_color.jpg',{rep:[1,1]}),normalMap:atex(A+'grate_normal.jpg',{rep:[1,1],srgb:false}),polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-6,side:THREE.DoubleSide});
      const deck=new THREE.Mesh(g,gm);deck.receiveShadow=true;deck.castShadow=true;world.add(deck);}

    // ---- 5. the pipe bridge: pipes run under the high road ----
    {const i=nearIdx(165,90),p=P[i],t=T[i],n=NR[i];
      for(let k=0;k<4;k++){const g=new THREE.CylinderGeometry(.7-k*.1,.7-k*.1,140,14);g.rotateZ(PI/2);g.rotateY(-HEAD[i]);   // pipes across the road, 3 m under the deck
        g.translate(p.x+t.x*(k*1.8-2.7),p.y-3.4+(k%2)*.5,p.z+t.z*(k*1.8-2.7));M.add(k%2?paintB:steel,g);}
      for(let d=-60;d<=60;d+=12)if(Math.abs(d)>HW+3)for(const s of [-1,1])M.box(steel,p.x+n.x*d+t.x*s*4,(p.y-3)/2,p.z+n.z*d+t.z*s*4,.4,p.y-3,.4);}

    // ---- 6. outside: chimneys with smoke, storage tanks, cooling towers, distant buildings, floodlights ----
    const smokeM=[0,1,2].map(k=>new THREE.SpriteMaterial({map:atex('cloud.png'),color:0x9a9692,transparent:true,depthWrite:false,opacity:.32,rotation:k*2.1})),puffs=[];
    const chim=[[120,-185,58],[-60,-190,50],[205,20,62],[-200,40,54]];
    for(const [x,z,h] of chim){M.cyl(brick,x,h/2,z,2.6,4.2,h,24);M.cyl(dark,x,h+.5,z,2.9,2.9,1,24);for(let y=8;y<h;y+=12)M.cyl(dark,x,y,z,4.4-y/h*1.7,4.4-y/h*1.7,.5,24);
      for(let k=0;k<7;k++){const sp=new THREE.Sprite(smokeM[k%3]);sp.position.set(x+k*k*.9,h+4+k*8.5,z+k*.8);world.add(sp);puffs.push({sp,x,z,h,k});}}
    ANIMS.push(dt=>{for(const q of puffs){q.sp.position.y+=dt*3;q.sp.position.x+=dt*2.2;if(q.sp.position.y>q.h+60){q.sp.position.y=q.h+4;q.sp.position.x=q.x;}const f=(q.sp.position.y-q.h)/60;q.sp.scale.set(10+f*55,(10+f*55)*.8,1);}});
    for(const [x,z,r,h] of [[205,-120,14,22],[222,-85,12,18],[-205,-110,15,24],[-215,120,13,20],[60,215,16,26],[110,212,11,18]]){M.cyl(iron,x,h/2,z,r,r,h,32);M.cyl(steel,x,h+1.2,z,r*.2,r,2.4,32);M.box(paintY,x,h*.55,z+r*.98,.6,h*.9,.3);}
    for(const [x,z] of [[-330,-260],[360,240]]){const prof=[];for(let k=0;k<=20;k++){const t=k/20;prof.push(new THREE.Vector2(38*(1-.42*Math.sin(t*PI*.85))+ (t>.85?6*(t-.85)/.15:0),t*95));}   // cooling towers
      const g=new THREE.LatheGeometry(prof,48);g.translate(x,0,z);M.add(conc,g);
      for(let k=0;k<5;k++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:atex('cloud.png'),color:0xf2f0ec,transparent:true,depthWrite:false,opacity:.42,rotation:k*1.3}));const s=70+k*22;sp.scale.set(s,s*.7,1);sp.position.set(x+k*14,105+k*20,z+k*5);world.add(sp);}}
    for(let k=0;k<34;k++){const a=k/34*TAU+r2(.04),r=250+rnd()*150,x=Math.cos(a)*r,z=Math.sin(a)*r,w=24+rnd()*40,d=18+rnd()*30,h=14+rnd()*30,ry=a+r2(.3);   // a ring of factory buildings
      const wm=[wall,iron,brick][k%3],cs=Math.cos(ry),sn=Math.sin(ry);M.box(wm,x,h/2,z,w,h,d,ry);M.box(dark,x,h+.3,z,w+1,.6,d+1,ry);
      for(const s2 of [-1,1])M.box(glass,x+sn*s2*(d/2+.05),h*.68,z+cs*s2*(d/2+.05),w*.86,h*.12,.3,ry);   // a band of windows on both long sides
      if(k%2){M.box(iron,x,h+1.6,z,w*.7,3.2,d*.3,ry);M.box(glass,x,h+1.7,z,w*.66,1.2,d*.32,ry);}   // a raised roof light along the top
      else for(let q=0;q<3;q++)M.cyl(steel,x+cs*(q-1)*w/4,h+1.2,z-sn*(q-1)*w/4,1.2,1.2,2.4,12);
      if(k%4===0)M.cyl(brick,x+cs*w*.3,h+12,z-sn*w*.3,1.6,2.2,24,12);}
    const lights=[];   // floodlight towers beside the track
    for(let i=0;i<N;i+=55){const p=P[i],n=NR[i],s=i%110?1:-1,x=p.x+n.x*s*(HW+7),z=p.z+n.z*s*(HW+7);if(p.y>.5||x>HALL.x0-6&&x<HALL.x1+6&&z>HALL.z0-6&&z<HALL.z1+6)continue;if(distToTrack(x,z)<HW+5)continue;
      M.cyl(steel,x,9,z,.18,.32,18,8);M.box(dark,x,18.2,z,3.2,1.2,.5,HEAD[i]);lights.push([x,z,i]);colliders.push({x,z,r:.5});}
    for(const [x,z,i] of lights)for(const d of [-1,0,1]){const g=new THREE.BoxGeometry(.8,.7,.12);g.rotateY(HEAD[i]);g.translate(x+T[i].x*d*1,18.2,z+T[i].z*d*1);M.add(lampM,g);}
    // props near the road: oil drums, pallets of steel coils, a forklift or two
    const drums=[];scatter(26,6,(x,z)=>{if(x>HALL.x0-4&&x<HALL.x1+4&&z>HALL.z0-4&&z<HALL.z1+4)return;for(let k=0;k<3+rnd()*4;k++){const dx=x+r2(2.5),dz=z+r2(2.5);M.cyl(k%3?paintB:S(0xa33a2a,.55,.3),dx,.9,dz,.6,.6,1.8,14);}colliders.push({x,z,r:2.2});});
    scatter(18,9,(x,z)=>{if(x>HALL.x0-4&&x<HALL.x1+4&&z>HALL.z0-4&&z<HALL.z1+4)return;M.box(S(0x8a6a44,.9),x,.15,z,4,.3,4);for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const g=coil.clone();g.translate(x+dx*1,1.95,z+dz*1);M.add(steel,g);}colliders.push({x,z,r:2.8});});
    scatter(5,10,(x,z)=>{if(x>HALL.x0-4&&x<HALL.x1+4&&z>HALL.z0-4&&z<HALL.z1+4)return;const ry=rnd()*TAU;M.box(paintY,x,1.1,z,2.2,1.4,3.4,ry);M.box(dark,x,2.6,z,1.9,1.6,1.6,ry);M.box(dark,x+Math.sin(ry)*2,1.6,z+Math.cos(ry)*2,1.6,3,.2,ry);
      for(const [a,b] of [[-.9,-1.1],[.9,-1.1],[-.9,1.1],[.9,1.1]])M.cyl(dark,x+Math.cos(ry)*a+Math.sin(ry)*b,.45,z-Math.sin(ry)*a+Math.cos(ry)*b,.45,.45,.4,12,0,0,PI/2);colliders.push({x,z,r:2});});
    // the yard: piles of iron ore and scrap, a railway with ore wagons, ground pipes, stacks of steel beams
    const ore=triMat('vrock',{scale:.18,color:0x8a6a58});
    scatter(14,14,(x,z)=>{if(x>HALL.x0-6&&x<HALL.x1+6&&z>HALL.z0-6&&z<HALL.z1+6)return;const r=4+rnd()*4,g=lumpy(new THREE.ConeGeometry(r,r*.9,18,4),.14,.5);g.translate(x,r*.42,z);M.add(ore,g);colliders.push({x,z,r:r*.8});});
    const line=(ax,az,bx,bz,fn)=>{const L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L;for(let d=0;d<L;d+=2.5){const x=ax+ux*d,z=az+uz*d;if(distToTrack(x,z)>HW+3&&!(x>HALL.x0-3&&x<HALL.x1+3&&z>HALL.z0-3&&z<HALL.z1+3))fn(x,z,Math.atan2(ux,uz),d);}};
    line(-185,-112,185,-108,(x,z,ry,d)=>{M.box(S(0x5a4632,.9),x,.12,z,2.6,.24,.5,ry);if(d%5<2.5)for(const s2 of [-.72,.72])M.box(steel,x+Math.cos(ry)*s2,.32,z-Math.sin(ry)*s2,.12,.16,5.1,ry);});   // railway
    for(const [x,z] of [[-110,-110],[-96,-110],[150,-108],[164,-108]])if(distToTrack(x,z)>HW+6){M.box(S(0x5d3a2a,.8,.3),x,2.2,z,12,3,3.2,PI/2);M.box(S(0x2b2622,.9),x,3.8,z,11,.6,2.8,PI/2);for(const dx of [-4,4])M.cyl(dark,x+dx,.6,z,.55,.55,3.4,12,PI/2,0,0);colliders.push({x,z,r:6});}
    line(-60,40,-60,140,(x,z,ry,d)=>{for(const o of [-.8,.8])M.cyl(o<0?steel:paintB,x+Math.cos(ry)*o,2.2,z-Math.sin(ry)*o,.5,.5,2.6,10,PI/2,ry,0);if(d%10<2.5)M.box(dark,x,1,z,2.4,2,.3,ry);});
    line(100,-30,175,-20,(x,z,ry,d)=>{for(const o of [-.8,.8])M.cyl(steel,x+Math.cos(ry)*o,2.2,z-Math.sin(ry)*o,.45,.45,2.6,10,PI/2,ry,0);if(d%10<2.5)M.box(dark,x,1,z,2.4,2,.3,ry);});
    scatter(10,7,(x,z)=>{if(x>HALL.x0-4&&x<HALL.x1+4&&z>HALL.z0-4&&z<HALL.z1+4)return;const ry=rnd()*PI;for(let q=0;q<4;q++)for(let w=0;w<3-q%2;w++)M.box(q%2?paintB:steel,x+Math.cos(ry)*(w-1)*.9,.35+q*.7,z-Math.sin(ry)*(w-1)*.9,.6,.6,9,ry);colliders.push({x,z,r:4});});
    // concrete barriers with hazard stripes on the outside of the sharpest corners
    for(let i=0;i<N;i+=3){if(Math.abs(TURN[i])<.1||P[i].y>.3||FKI[i]>=0)continue;const s=-Math.sign(TURN[i]),p=P[i],n=NR[i],x=p.x+n.x*s*(HW+2.4),z=p.z+n.z*s*(HW+2.4);
      if(x>HALL.x0-2&&x<HALL.x1+2&&z>HALL.z0-2&&z<HALL.z1+2)continue;M.box(conc,x,.5,z,.7,1,SPACING*3.1,HEAD[i]);M.box(haz,x,1.05,z,.72,.25,SPACING*3.1,HEAD[i]);}
    M.flush();
  },

  frame(dt){
    if(!player||!currentMap)return;const p=player.pos,H=HALL;
    // inside a building the light is dimmer (like your eyes in a dark room)
    let inside=p.x>H.x0&&p.x<H.x1&&p.z>H.z0&&p.z<H.z1&&p.y<H.h;
    const F=FORKS[0];if(!inside&&F&&FKI[player.idx]===0&&player.route()===0){const u=((player.idx-F.a+N)%N)/F.len;inside=u>.3&&u<.7;}
    const want=baseExp*(inside?.72:1);EXPO+=(want-EXPO)*Math.min(1,2.5*dt);
    // flickering furnace glow
    const t=performance.now()/1000;for(let k=0;k<hallSpots.length;k++){const m=hallSpots[k].material;m.opacity=.4+.12*Math.sin(t*7+k*1.7)+.06*Math.sin(t*13+k);}
    // conveyor belts push karts forward
    if(state==='race')for(const k of karts){if(!k.mine||k.gone||k.air||k.rail)continue;let on=false;
      for(const b of belts){const d=(k.idx-b.i0+N)%N;if(d<=b.len&&Math.abs(lateral(k))<b.hw+.3){on=true;break;}}
      if(on&&k.padBoost<.25){k.padBoost=.3;if(k===player&&!wasOn)sfx.pad();}
      if(k===player)wasOn=on;}
  },
});
})();
