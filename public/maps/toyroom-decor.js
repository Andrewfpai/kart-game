/* ---------- Toy Room decorations: fill the giant bedroom with toys ----------
   The Toy Room map itself lives inside index.html. This file only adds the things that make the room feel lived-in:
   posters, curtains, shelves full of plush animals and books, a big teddy bear, a castle, a dollhouse, a toy train that
   drives round its own rails, a rocking horse, a spinning top, a jack-in-the-box, dinosaurs, toy soldiers watching the race,
   LEGO-style bricks, marbles, crayons, a ceiling mobile with planets, glow-in-the-dark stars and lots more.
   index.html calls TOYROOM_DECOR.build(def) after the room is built, and TOYROOM_DECOR.frame(dt) every frame.
   Room size (back:'room' in index.html): walls at x/z = +-202 m, ceiling at 180 m. The kart is tiny: a toy block is 4-7 m.
   Rules: things on the floor stay at least 14 m (plus their own size) from the middle of the road, and off the bed and desk
   the track runs over. Solid things get a collider so karts bump into them. Everything is drawn by a script (no downloads). */
(()=>{
const W=202,H=180,PI=Math.PI,TAU=PI*2;
const C={red:0xe23b3b,blue:0x2f6fdb,yellow:0xf6c435,green:0x3fae4a,purple:0x8e5bd6,orange:0xf28c28,pink:0xf48fb1,white:0xf7f4ee,black:0x1d1d22,
  brown:0x8a5a33,tan:0xd9b38c,grey:0xa9adb5,gold:0xd8b25a,skin:0xf2c9a0,teal:0x2bb3a6,navy:0x1f3a7a,dkgreen:0x2e7d32,cream:0xf3ead8,sky:0x9fd8ff};
const RAINBOW=[C.red,C.orange,C.yellow,C.green,C.blue,C.purple];
let G=null,WORLD=null,CL=null,dT=null,BOXES=[],FLAT=[],pre=[],MC={},GEO=null,FUZ=null,pending=[],anims=[],T0=0,sd=1,books=[],bricks=[],studs=[],marbles=[];

// ----- small helpers -----
const rn=()=>((sd=sd*16807%2147483647)-1)/2147483646,rr=n=>(rn()-.5)*2*n;   // our own random numbers: the same on every computer, and the game's own ones are not changed
const S=o=>new THREE.MeshStandardMaterial(o);
const M=(c,r=.38,o)=>{const k=c+'|'+r+'|'+(o?JSON.stringify(o):'');return MC[k]||(MC[k]=S(Object.assign({color:c,roughness:r},o||{})));};   // one material per colour: the game glues shapes with the same material together (fast)
const PL=c=>M(c,.35);                                                     // shiny painted plastic
const FB=c=>MC['f'+c]||(MC['f'+c]=S({color:c,map:FUZ,roughness:1}));      // soft fabric (plush toys, bean bag, backpack)
const GOLD=()=>M(C.gold,.3,{metalness:.85});
const GLOW=(c,i=1.3)=>M(c,.5,{emissive:c,emissiveIntensity:i});            // a light that does not change
const pic=(w,h,draw,rx=1,ry=1)=>{const t=canvasTex(w,h,draw,rx,ry);t.encoding=THREE.sRGBEncoding;return t;};   // a picture drawn by a script
// add one shape: 'box' | 'ball' | 'cyl' | 'cone' (all size 1, scaled) or any geometry
function part(to,shape,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){const m=new THREE.Mesh(typeof shape==='string'?GEO[shape]:shape,mat);
  m.position.set(x,y,z);m.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);m.rotation.set(rx,ry,rz);m.receiveShadow=true;(to||G).add(m);return m;}
const big=m=>{m.castShadow=true;return m;};
function grp(x,y,z,ry=0,to=G){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;if(to)to.add(g);return g;}
// moving things join the room on the first frame: the game glues all still things together right after build()
function mover(x,y,z,ry=0){const g=grp(x,y,z,ry,null);pending.push(g);return g;}
const pack=(g,keep=[])=>{try{mergeStatic(g,new Set(keep));}catch(e){}return g;};   // glue the still parts of a moving toy into a few meshes
const solid=(x,z,r)=>CL.push({x,z,r});
// many copies of one shape in one draw call. row: [x,y,z, rotY, sx,sy,sz, colour, rotX, rotZ]
function many(geo,mat,list,shadow=false){const im=new THREE.InstancedMesh(geo,mat,Math.max(1,list.length)),o=new THREE.Object3D(),c=new THREE.Color();
  list.forEach((q,k)=>{o.position.set(q[0],q[1],q[2]);o.rotation.set(q[8]||0,q[3]||0,q[9]||0,'YXZ');o.scale.set(q[4]||1,q[5]||q[4]||1,q[6]||q[4]||1);o.updateMatrix();im.setMatrixAt(k,o.matrix);
    if(q[7]!=null)im.setColorAt(k,c.setHex(q[7]));});
  im.count=list.length;im.castShadow=shadow;im.receiveShadow=true;im.frustumCulled=false;G.add(im);return im;}
// a group stuck to a wall: its local +z points into the room. wall 'N','S','E','W'; u = place along the wall (x on N/S, z on E/W)
function wallGrp(wall,u,y,out=0){const g=new THREE.Group();
  if(wall==='N'){g.position.set(u,y,W-out);g.rotation.y=PI;}else if(wall==='S')g.position.set(u,y,-W+out);
  else if(wall==='E'){g.position.set(W-out,y,u);g.rotation.y=-PI/2;}else{g.position.set(-W+out,y,u);g.rotation.y=PI/2;}
  G.add(g);return g;}
function plane(to,w,h,mat,x,y,z){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.position.set(x,y,z);m.receiveShadow=true;to.add(m);return m;}
// is this floor spot free? (away from the road, the bed, the desk, solid things and flat things like the play mat)
function free(x,z,r,need=14){if(Math.abs(x)>W-r-3||Math.abs(z)>W-r-3||dT(x,z)<need+r)return false;
  for(const b of BOXES)if(x>b.x0-r-3&&x<b.x1+r+3&&z>b.z0-r-3&&z<b.z1+r+3)return false;
  for(const c of CL)if(Math.hypot(c.x-x,c.z-z)<c.r+r+1)return false;
  for(const q of FLAT)if(Math.hypot(q.x-x,q.z-z)<q.r+r)return false;return true;}
// the game drops a few random blocks and toys on the floor: take away the ones that would sit inside one of our big things
function clearSpot(x,z,R){for(const c of pre){if(c.gone||c.r>8||Math.hypot(c.x-x,c.z-z)>R+c.r)continue;
  const o=WORLD.children.find(q=>q.position.y<7&&Math.abs(q.position.x-c.x)<.01&&Math.abs(q.position.z-c.z)<.01);if(!o)continue;
  WORLD.remove(o);o.traverse(q=>{if(q.geometry)q.geometry.dispose();});c.gone=true;const i=CL.indexOf(c);if(i>=0)CL.splice(i,1);}}
function starShape(r1,r2){const s=new THREE.Shape();for(let k=0;k<10;k++){const a=k/10*TAU+PI/2,r=k%2?r2:r1;if(k)s.lineTo(Math.cos(a)*r,Math.sin(a)*r);else s.moveTo(Math.cos(a)*r,Math.sin(a)*r);}return s;}
// a LEGO-style 2x4 brick (8 x 3.2 x 4 m) standing on height y, with its 8 studs
function brick(x,y,z,ry,col){bricks.push([x,y+1.6,z,ry,8,3.2,4,col]);const c=Math.cos(ry),s=Math.sin(ry);
  for(const a of [-3,-1,1,3])for(const b of [-1,1])studs.push([x+a*c+b*s,y+3.55,z-a*s+b*c,0,1,1,1,col]);}

// ----- pictures drawn by a script (posters, kids' drawings, labels) -----
const txt=(c,s,x,y,col,size)=>{c.fillStyle=col;c.font='bold '+Math.round(size)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y);};
const circ=(c,x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();};
const poly=(c,pts,col)=>{c.fillStyle=col;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();};
const paper=(c,w,h)=>{c.fillStyle='#fdfcf6';c.fillRect(0,0,w,h);};
const crayon=(c,col,lw)=>{c.strokeStyle=col;c.lineWidth=lw;c.lineCap='round';c.lineJoin='round';};
const DRAW={
  race(c,w,h){c.fillStyle='#1d3557';c.fillRect(0,0,w,h);for(let i=0;i*16<w;i++)for(let j=0;j<2;j++){c.fillStyle=(i+j)%2?'#ffffff':'#111111';c.fillRect(i*16,14+j*16,16,16);}
    c.fillStyle='#e63946';c.fillRect(w*.18,h*.52,w*.64,h*.1);c.fillRect(w*.36,h*.43,w*.26,h*.1);poly(c,[[w*.82,h*.52],[w*.92,h*.62],[w*.82,h*.62]],'#e63946');
    circ(c,w*.49,h*.4,h*.055,'#ffd166');circ(c,w*.3,h*.64,h*.06,'#222222');circ(c,w*.72,h*.64,h*.06,'#222222');
    crayon(c,'#ffffff',3);for(const y of [.48,.55,.6]){c.beginPath();c.moveTo(w*.03,h*y);c.lineTo(w*.14,h*y);c.stroke();}
    txt(c,'RACE DAY',w/2,h*.83,'#ffd166',w*.15);},
  rocket(c,w,h){c.fillStyle='#14213d';c.fillRect(0,0,w,h);for(let k=0;k<70;k++)circ(c,rn()*w,rn()*h,rn()*1.6+.4,'#ffffff');circ(c,w*.8,h*.17,w*.1,'#f1efe0');
    const x=w*.5;c.fillStyle='#f5f5f5';c.fillRect(x-w*.08,h*.3,w*.16,h*.34);poly(c,[[x-w*.08,h*.3],[x+w*.08,h*.3],[x,h*.15]],'#e63946');
    poly(c,[[x-w*.08,h*.52],[x-w*.17,h*.66],[x-w*.08,h*.64]],'#e63946');poly(c,[[x+w*.08,h*.52],[x+w*.17,h*.66],[x+w*.08,h*.64]],'#e63946');
    circ(c,x,h*.4,w*.045,'#4fc3f7');poly(c,[[x-w*.06,h*.64],[x+w*.06,h*.64],[x,h*.76]],'#ff9f1c');txt(c,'TO THE MOON!',w/2,h*.87,'#ffd166',w*.11);},
  planets(c,w,h){c.fillStyle='#0b0b2a';c.fillRect(0,0,w,h);for(let k=0;k<50;k++)circ(c,rn()*w,rn()*h,rn()+.4,'#ffffff');circ(c,0,h*.5,h*.42,'#ffcc33');
    [[.3,.05,'#b0a8a0'],[.4,.07,'#e8b86b'],[.52,.075,'#3f8fe0'],[.63,.06,'#d2552d'],[.77,.12,'#d9a066'],[.92,.08,'#7fd3e6']].forEach(([x,r,col],k)=>circ(c,w*x,h*(k%2?.58:.44),h*r,col));
    crayon(c,'#f3d9a0',3);c.beginPath();c.ellipse(w*.77,h*.44,h*.2,h*.05,-.3,0,TAU);c.stroke();txt(c,'OUR PLANETS',w/2,h*.88,'#ffffff',h*.1);},
  abc(c,w,h){c.fillStyle='#fff8e7';c.fillRect(0,0,w,h);const cols=['#e63946','#2f6fdb','#f6c435','#3fae4a','#8e5bd6','#f28c28'],L='ABCDEFGHIJKLMNOPQRSTUVWXYZ',cw=w/7,ch=(h-20)/4;
    for(let k=0;k<26;k++){const x=(k%7)*cw,y=10+Math.floor(k/7)*ch;c.fillStyle=cols[k%6];c.fillRect(x+3,y+3,cw-6,ch-6);txt(c,L[k],x+cw/2,y+ch/2+2,'#ffffff',ch*.6);}},
  dino(c,w,h){c.fillStyle='#bfe3a8';c.fillRect(0,0,w,h);circ(c,w*.85,h*.15,h*.09,'#ffd54a');c.fillStyle='#7cb356';c.fillRect(0,h*.78,w,h*.22);
    const g='#2e7d32';c.fillStyle=g;c.beginPath();c.ellipse(w*.48,h*.58,w*.24,h*.14,0,0,TAU);c.fill();crayon(c,g,w*.07);
    c.beginPath();c.moveTo(w*.66,h*.54);c.quadraticCurveTo(w*.82,h*.32,w*.74,h*.2);c.stroke();c.beginPath();c.moveTo(w*.28,h*.6);c.quadraticCurveTo(w*.08,h*.66,w*.04,h*.5);c.stroke();
    c.fillStyle=g;c.beginPath();c.ellipse(w*.77,h*.19,w*.07,h*.045,.2,0,TAU);c.fill();for(const x of [.36,.46,.54,.62])c.fillRect(w*x,h*.62,w*.05,h*.17);
    circ(c,w*.79,h*.18,w*.012,'#111111');txt(c,'DINO WORLD',w/2,h*.9,'#1b5e20',w*.12);},
  rainbow(c,w,h){c.fillStyle='#cfe8ff';c.fillRect(0,0,w,h);['#e63946','#f28c28','#f6c435','#3fae4a','#2f6fdb','#8e5bd6'].forEach((col,k)=>{crayon(c,col,w*.05);c.beginPath();c.arc(w/2,h*.7,w*(.42-k*.05),PI,TAU);c.stroke();});
    for(const [x,y] of [[.15,.7],[.85,.7]])for(const [dx,dy,r] of [[0,0,.08],[.07,-.02,.07],[-.07,.01,.06]])circ(c,w*(x+dx),h*(y+dy),w*r,'#ffffff');txt(c,'BE HAPPY',w/2,h*.9,'#8e5bd6',w*.13);},
  house(c,w,h){paper(c,w,h);crayon(c,'#3fae4a',6);c.beginPath();c.moveTo(0,h*.85);c.lineTo(w,h*.85);c.stroke();
    crayon(c,'#e63946',5);c.strokeRect(w*.3,h*.5,w*.3,h*.35);c.beginPath();c.moveTo(w*.27,h*.5);c.lineTo(w*.45,h*.3);c.lineTo(w*.63,h*.5);c.stroke();
    crayon(c,'#2f6fdb',4);c.strokeRect(w*.35,h*.58,w*.08,h*.08);c.strokeRect(w*.48,h*.65,w*.07,h*.2);
    crayon(c,'#f6c435',5);c.beginPath();c.arc(w*.82,h*.18,h*.08,0,TAU);c.stroke();
    for(let k=0;k<8;k++){const a=k/8*TAU;c.beginPath();c.moveTo(w*.82+Math.cos(a)*h*.11,h*.18+Math.sin(a)*h*.11);c.lineTo(w*.82+Math.cos(a)*h*.16,h*.18+Math.sin(a)*h*.16);c.stroke();}
    crayon(c,'#8e5bd6',4);for(const x of [.72,.86]){c.beginPath();c.arc(w*x,h*.58,h*.04,0,TAU);c.stroke();c.beginPath();c.moveTo(w*x,h*.62);c.lineTo(w*x,h*.74);c.moveTo(w*x-w*.04,h*.67);c.lineTo(w*x+w*.04,h*.67);
      c.moveTo(w*x,h*.74);c.lineTo(w*x-w*.03,h*.84);c.moveTo(w*x,h*.74);c.lineTo(w*x+w*.03,h*.84);c.stroke();}},
  cat(c,w,h){paper(c,w,h);crayon(c,'#f28c28',5);c.beginPath();c.arc(w*.5,h*.52,h*.25,0,TAU);c.stroke();
    c.beginPath();c.moveTo(w*.38,h*.33);c.lineTo(w*.36,h*.14);c.lineTo(w*.46,h*.28);c.moveTo(w*.62,h*.33);c.lineTo(w*.64,h*.14);c.lineTo(w*.54,h*.28);c.stroke();
    circ(c,w*.43,h*.47,h*.03,'#222222');circ(c,w*.57,h*.47,h*.03,'#222222');crayon(c,'#222222',2);
    for(const s of [-1,1])for(const d of [-.03,.03]){c.beginPath();c.moveTo(w*(.5+s*.05),h*(.58+d));c.lineTo(w*(.5+s*.2),h*(.56+d*2));c.stroke();}
    txt(c,'MY CAT',w/2,h*.9,'#2f6fdb',h*.1);},
  kart(c,w,h){paper(c,w,h);crayon(c,'#888888',6);c.beginPath();c.moveTo(0,h*.78);c.lineTo(w,h*.78);c.stroke();crayon(c,'#e63946',5);c.strokeRect(w*.25,h*.5,w*.45,h*.16);
    crayon(c,'#222222',5);for(const x of [.32,.62]){c.beginPath();c.arc(w*x,h*.7,h*.07,0,TAU);c.stroke();}crayon(c,'#f6c435',5);c.beginPath();c.arc(w*.45,h*.42,h*.08,0,TAU);c.stroke();
    txt(c,'ME!',w*.8,h*.25,'#3fae4a',h*.16);},
  clock(c,w){c.fillStyle='#ffffff';c.fillRect(0,0,w,w);for(let k=1;k<=12;k++){const a=k/12*TAU;txt(c,''+k,w/2+Math.sin(a)*w*.38,w/2-Math.cos(a)*w*.38,['#e63946','#2f6fdb','#3fae4a','#f28c28'][k%4],w*.11);}},
  giraffe(c,w,h){c.fillStyle='#f6c435';c.fillRect(0,0,w,h);c.fillStyle='#b5651d';for(let k=0;k<30;k++){c.beginPath();c.ellipse(rn()*w*.6,rn()*h,5+rn()*5,4+rn()*5,rn()*3,0,TAU);c.fill();}
    c.fillStyle='#ffffff';c.fillRect(w*.62,0,w*.38,h);for(let k=0;k<=20;k++){const y=h-k*h/20;c.fillStyle='#333333';c.fillRect(w*.62,y-1,k%2?w*.12:w*.22,2);if(k%2===0&&k&&k<20)txt(c,''+k*5,w*.88,y,'#333333',w*.13);}},
};
// a poster with a white border and two pins
function poster(wall,u,y,w,h,kind){const g=wallGrp(wall,u,y);part(g,'box',PL(C.white),0,0,.4,w+3,h+3,.8);
  plane(g,w,h,S({map:pic(256,Math.round(256*h/w),c=>DRAW[kind](c,256,Math.round(256*h/w))),roughness:.7}),0,0,.85);
  for(const s of [-1,1])part(g,'ball',PL(C.red),s*(w/2-2),h/2-2,1,.8);}

// ----- the walls: posters, cork board, clock, growth chart, basketball hoop, bunting, a kite, a night light -----
function walls(){
  poster('E',-105,58,36,46,'race');poster('E',105,58,36,46,'rocket');poster('E',0,112,64,40,'planets');
  poster('S',-140,72,50,40,'abc');poster('S',-10,78,44,34,'dino');poster('N',-165,112,34,44,'rainbow');
  { const g=wallGrp('S',150,64);part(g,'box',M(C.brown,.6),0,0,.6,38,30,1.2);plane(g,33,25,S({map:pic(256,196,c=>DRAW.house(c,256,196)),roughness:.8}),0,0,1.3);}   // a framed drawing
  { // cork board above the desk with three drawings pinned on it
    const g=wallGrp('W',-5,62),cork=pic(128,96,c=>{c.fillStyle='#c49a6c';c.fillRect(0,0,128,96);for(let k=0;k<600;k++){c.fillStyle=rn()<.5?'#b08356':'#d8b083';c.fillRect(rn()*128,rn()*96,2,2);}});
    part(g,'box',M(C.brown,.6),0,0,.6,58,40,1.2);plane(g,54,36,S({map:cork,roughness:.95}),0,0,1.25);
    [['cat',-15,4,.08],['kart',12,6,-.06],['house',-1,-8,.04]].forEach(([k,x,y,r],i)=>{const d=plane(g,16,12,S({map:pic(160,120,c=>DRAW[k](c,160,120)),roughness:.85}),x,y,1.35+i*.06);d.rotation.z=r;
      part(g,'ball',PL(RAINBOW[i*2]),x,y+5,1.7+i*.06,.6);});}
  { // wall clock with real-time hands
    const g=wallGrp('W',-60,100);part(g,'cyl',PL(C.blue),0,0,.8,12.5,1.6,12.5,PI/2);
    const f=new THREE.Mesh(new THREE.CircleGeometry(11,40),S({map:pic(256,256,c=>DRAW.clock(c,256)),roughness:.4}));f.position.z=1.7;g.add(f);
    const hands=mover(-W+1.95,100,-60,PI/2),hm=PL(C.black),hh=new THREE.Mesh(new THREE.BoxGeometry(1,6,.3).translate(0,2.6,0),hm),mh=new THREE.Mesh(new THREE.BoxGeometry(.7,9,.3).translate(0,4,0),hm);
    mh.position.z=.35;hands.add(hh,mh);part(hands,'ball',PL(C.red),0,0,.6,.9);let acc=1;
    anims.push(dt=>{acc+=dt;if(acc<.5)return;acc=0;const d=new Date();hh.rotation.z=-((d.getHours()%12)+d.getMinutes()/60)/12*TAU;mh.rotation.z=-(d.getMinutes()+d.getSeconds()/60)/60*TAU;});}
  { const g=wallGrp('W',118,46);plane(g,13,84,S({map:pic(64,400,c=>DRAW.giraffe(c,64,400)),roughness:.7}),0,0,.6);   // growth chart (a giraffe ruler)
    part(g,'ball',FB(C.yellow),0,46,2,3.4);part(g,'ball',PL(C.black),-1.2,47,4.8,.5);part(g,'ball',PL(C.black),1.2,47,4.8,.5);}
  { // basketball hoop (and the ball on the floor below it)
    const g=wallGrp('W',-110,0);part(g,'box',PL(C.white),0,74,.8,26,18,1.4);
    plane(g,10,8,S({map:pic(64,48,c=>{c.fillStyle='#ffffff';c.fillRect(0,0,64,48);c.strokeStyle='#e23b3b';c.lineWidth=5;c.strokeRect(4,4,56,40);}),roughness:.5}),0,70,1.55);
    part(g,'box',PL(C.orange),0,65,3.5,1.2,.8,5.4);part(g,new THREE.TorusGeometry(4.6,.4,8,28),PL(C.orange),0,65,9.6,1,1,1,PI/2);
    part(g,new THREE.CylinderGeometry(4.6,3.2,7,14,3,true),S({color:0xfdfdfd,wireframe:true}),0,61.3,9.6,1);
    clearSpot(-188,-96,6);const ball=part(G,'ball',S({map:pic(128,64,c=>{c.fillStyle='#e8762d';c.fillRect(0,0,128,64);crayon(c,'#2b1a10',3);c.beginPath();c.moveTo(0,32);c.lineTo(128,32);c.moveTo(32,0);c.lineTo(32,64);c.moveTo(96,0);c.lineTo(96,64);c.stroke();}),roughness:.7}),-188,4.2,-96,4.2);
    ball.rotation.set(.4,.8,0);solid(-188,-96,4.5);}
  { // bunting: little flags hanging in swags across the window wall
    const tri=new THREE.BufferGeometry(),flags=[],xs=[-195,-120,-40,40,120,195];tri.setAttribute('position',new THREE.Float32BufferAttribute([-3,0,0,3,0,0,0,-7,0],3));tri.computeVertexNormals();
    let n=0;for(let s=0;s<xs.length-1;s++){const pts=[];for(let k=0;k<=12;k++){const t=k/12,x=xs[s]+(xs[s+1]-xs[s])*t,y=176-12*Math.sin(PI*t);pts.push(new THREE.Vector3(x,y,W-3));
        if(k>0&&k<12)flags.push([x,y,W-3,0,1,1,1,RAINBOW[n++%6]]);}
      part(G,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.3,5,false),M(0xfafafa,.8),0,0,0,1);}
    many(tri,S({color:0xffffff,roughness:.7,side:THREE.DoubleSide}),flags);}
  { // a kite on the wall, with a long tail of bows
    const g=wallGrp('N',125,118,2),k=[[0,16],[10,0],[0,-22],[-10,0]];
    for(let i=0;i<4;i++){const s=new THREE.Shape();s.moveTo(0,0);s.lineTo(...k[i]);s.lineTo(...k[(i+1)%4]);s.closePath();part(g,new THREE.ShapeGeometry(s),M([C.red,C.yellow,C.blue,C.green][i],.5,{side:THREE.DoubleSide}),0,0,0,1);}
    part(g,'box',M(C.tan,.6),0,-3,.3,.5,38,.4);part(g,'box',M(C.tan,.6),0,0,.3,20,.5,.4);
    const tail=[];for(let t=0;t<=8;t++)tail.push(new THREE.Vector3(Math.sin(t*1.3)*5+t*1.2,-22-t*7,.4));part(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tail),40,.2,4,false),M(0xfafafa,.8),0,0,0,1);
    for(let t=1;t<8;t++){const p=tail[t];for(const s of [-1,1])part(g,'cone',PL(RAINBOW[t%6]),p.x+s*1.2,p.y,.6,.9,2.4,.4,0,0,s*PI/2);}}
  { // a night light shaped like a star in a wall socket (it glows softly)
    const g=wallGrp('S',-100,9);part(g,'box',PL(C.white),0,0,.3,5,7,.6);const gm=S({color:0xfff2a8,emissive:0xfff2a8,emissiveIntensity:1.2,roughness:.5});
    part(g,new THREE.ShapeGeometry(starShape(3.2,1.4)),gm,0,0,.9,1);anims.push((dt,t)=>{gm.emissiveIntensity=1.1+.5*Math.sin(t*1.4);});}
}

// ----- the window: curtains on a rod, a window sill with a robot, a fish bowl and a cactus -----
function windowSide(){
  const ct=pic(128,256,c=>{c.fillStyle='#f2c14e';c.fillRect(0,0,128,256);c.fillStyle='#fff6d8';
    for(let y=20;y<256;y+=42)for(let x=(Math.round(y/42)%2)*32+16;x<128;x+=64){c.beginPath();for(let k=0;k<10;k++){const a=k/10*TAU-PI/2,r=k%2?4:10;c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}c.closePath();c.fill();}},1,2);
  const cm=S({map:ct,roughness:.95,side:THREE.DoubleSide});
  for(const x of [-118,38]){const g=new THREE.PlaneGeometry(24,104,32,1),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*.8)*1.8);g.computeVertexNormals();
    const m=new THREE.Mesh(g,cm);m.position.set(x,97,W-5);m.rotation.y=PI;m.receiveShadow=true;G.add(m);}
  part(G,'cyl',GOLD(),-40,150,W-5,.9,186,.9,0,0,PI/2);for(const x of [-133,53])part(G,'ball',GOLD(),x,150,W-5,2.4);
  part(G,'box',PL(C.white),-40,51,W-5,134,3,10);const y=52.5,z=W-6.5;
  { // a toy robot
    const g=grp(-85,y,z,0),grey=M(C.grey,.3,{metalness:.6});for(const s of [-1,1]){part(g,'box',grey,s*1.6,2,0,1.8,4,2);part(g,'box',PL(C.red),s*1.6,.4,.4,2.2,.8,2.8);}
    part(g,'box',grey,0,7.5,0,7,7,4.4);part(g,'box',PL(C.blue),0,8,2.25,4,3,.2);for(let k=0;k<3;k++)part(g,'ball',GLOW(RAINBOW[k*2],1.2),-1.2+k*1.2,6,2.4,.45);
    part(g,'box',grey,0,13.6,0,5.4,4.6,4.4);for(const s of [-1,1]){part(g,'ball',GLOW(0x6fe3ff,1.6),s*1.3,14,2.3,.8);part(g,'cyl',grey,s*4.4,8,0,.8,6,.8,0,0,s*.25);part(g,'ball',PL(C.red),s*5.1,4.8,0,1.1);}
    part(g,'cyl',grey,0,17,0,.25,2.2,.25);part(g,'ball',GLOW(C.red,1),0,18.4,0,.8);part(g,'box',PL(C.black),0,12.4,2.25,2.6,.5,.2);}
  { // a fish bowl with a goldfish swimming round
    const x=-35,b=y+6;part(G,'cyl',M(0xe9d7b0,.9),x,y+.7,z,4.2,1.2,4.2);part(G,'ball',PL(C.dkgreen),x+2,y+2.4,z+1,.9,2.4,.5);
    part(G,'ball',S({color:0x7cc8ff,roughness:.1,transparent:true,opacity:.35}),x,b-.6,z,5.8,4.9,5.8);
    part(G,'ball',S({color:0xe8f4ff,roughness:.05,metalness:.1,transparent:true,opacity:.2,depthWrite:false}),x,b,z,6.5);
    const f=mover(x,b-.8,z);part(f,'ball',PL(C.orange),2.6,0,0,.7,1,1.8);part(f,'cone',PL(C.orange),2.6,0,2,.9,1.6,.3,-PI/2);part(f,'ball',PL(C.black),3.1,.4,-1.1,.2);
    anims.push((dt,t)=>{f.rotation.y+=dt*1.1;f.position.y=b-.8+Math.sin(t*1.7)*.6;});}
  { // a little cactus in a pot
    const g=grp(10,y,z);part(g,'cyl',M(0xc0603a,.8),0,2,0,2.6,4,2.6);part(g,'cyl',M(0x6a3b20,.9),0,4.05,0,2.3,.2,2.3);
    const cg=PL(0x4f9a3f);part(g,'cyl',cg,0,8,0,1.6,8,1.6);part(g,'ball',cg,0,12,0,1.6);for(const s of [-1,1]){part(g,'cyl',cg,s*2.4,8+s,0,.8,3.5,.8);part(g,'ball',cg,s*2.4,9.8+s,0,.8);part(g,'cyl',cg,s*1.5,6.8+s,0,.8,2,.8,0,0,PI/2);}
    part(g,'ball',PL(C.pink),0,13.5,0,.9);}
}

// ----- the ceiling: glow-in-the-dark stars, a mobile with the planets, a paper airplane -----
function ceiling(){
  const sg=new THREE.ShapeGeometry(starShape(3.2,1.3)).rotateX(PI/2),list=[];
  for(let k=0;k<160&&list.length<55;k++){const x=rr(190),z=rr(190);if(Math.hypot(x,z)<34||Math.hypot(x+55,z+45)<36)continue;list.push([x,H-.4,z,rn()*TAU,.7+rn()*.7]);}
  many(sg,S({color:0xeeffb0,emissive:0xd8ff9a,emissiveIntensity:.8,roughness:.6,side:THREE.DoubleSide}),list);
  { // the planets mobile turns slowly
    const g=mover(-55,H,-45),str=M(0xeeeeee,.8),wood=M(C.tan,.6);part(g,'cyl',str,0,-25,0,.18,50,.18);
    for(const r of [0,PI/2])part(g,'cyl',wood,0,-50,0,.5,62,.5,0,r,PI/2);part(g,'ball',wood,0,-50,0,1.2);
    const hang=(x,z,L,r,mat)=>{part(g,'cyl',str,x,-50-L/2,z,.12,L,.12);return part(g,'ball',mat,x,-50-L-r,z,r);};
    hang(30,0,14,5,S({map:atex('earth.jpg'),roughness:.8}));hang(0,30,10,3.4,PL(0xd2552d));
    hang(0,-30,16,6.5,S({map:pic(128,64,c=>{['#d9a066','#f1d3a0','#b9774a','#e8c89a','#c58a5a','#f1d3a0','#d9a066','#b9774a'].forEach((col,i)=>{c.fillStyle=col;c.fillRect(0,i*8,128,8);});}),roughness:.7}));
    const sat=hang(-30,0,20,4.5,PL(0xe8c37a));part(g,new THREE.RingGeometry(6.5,9.5,40),M(0xcfb27a,.5,{side:THREE.DoubleSide}),-30,sat.position.y,0,1,1,1,-PI/2+.4);
    hang(0,0,12,7,GLOW(0xffc83a,1.1));for(const [x,z] of [[15,15],[-15,-15],[15,-15],[-15,15]]){part(g,'cyl',str,x,-56,z,.1,12,.1);part(g,new THREE.ShapeGeometry(starShape(2.4,1)),M(C.yellow,.4,{side:THREE.DoubleSide,emissive:0x665500}),x,-63,z,1);}
    pack(g);anims.push(dt=>{g.rotation.y+=dt*.12;});}
  { // a paper airplane on a string, swinging gently
    const g=mover(95,H,-85),pg=new THREE.BufferGeometry();part(g,'cyl',M(0xeeeeee,.8),0,-24,0,.12,48,.12);
    pg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,9,-6,.8,-5,0,0,-5, 0,0,9,0,0,-5,6,.8,-5, 0,0,9,0,0,-5,0,-2.6,-5],3));pg.computeVertexNormals();
    part(g,pg,M(0xffffff,.7,{side:THREE.DoubleSide}),0,-49,0,1);pack(g);anims.push((dt,t)=>{g.rotation.y=.6*Math.sin(t*.35);g.rotation.z=.05*Math.sin(t*.9);});}
}

// ----- plush toys (soft fabric), facing their local +z -----
function plush(to,kind,x,y,z,s=1,ry=0){const g=grp(x,y,z,ry,to),dark=PL(C.black);g.scale.setScalar(s);
  const eyes=(yy,zz,dx=.9)=>{for(const k of [-1,1])part(g,'ball',dark,k*dx,yy,zz,.35);};
  if(kind==='penguin'){const b=FB(0x2a2d34),w=FB(C.white);part(g,'ball',b,0,4.5,0,3,4.5,2.8);part(g,'ball',w,0,4.2,1.9,2.2,3.6,1.2);part(g,'ball',b,0,9.4,0,2.3);
    part(g,'ball',w,0,9.2,1.5,1.6,1.4,1);eyes(9.8,2.1,.7);part(g,'cone',PL(C.orange),0,9,2.6,.5,1.4,.5,PI/2);for(const k of [-1,1])part(g,'ball',PL(C.orange),k*1.3,.3,1.4,1,.4,1.4);return g;}
  if(kind==='owl'){const b=FB(0x9b6a43);part(g,'ball',b,0,4.4,0,3.3,4.4,3);part(g,'ball',FB(C.tan),0,3.6,1.9,2.2,2.6,1.2);for(const k of [-1,1]){part(g,'ball',PL(C.white),k*1.3,6.6,2.4,1.3);
    part(g,'ball',dark,k*1.3,6.6,3.5,.55);part(g,'cone',b,k*2,8.9,0,.8,1.8,.8,0,0,-k*.3);part(g,'ball',b,k*3,4.2,0,1,2.6,2);}part(g,'cone',PL(C.orange),0,5.6,3.1,.4,1.2,.4,PI);return g;}
  if(kind==='frog'){const b=FB(0x5cbf4a);part(g,'ball',b,0,2.6,0,3.6,2.6,3.2);for(const k of [-1,1]){part(g,'ball',b,k*1.7,4.9,1,1.3);part(g,'ball',PL(C.white),k*1.7,5.2,1.9,.8);part(g,'ball',dark,k*1.7,5.3,2.5,.4);
    part(g,'ball',b,k*3,.6,2.2,1.4,.5,1.8);}part(g,'ball',PL(C.red),0,2.8,3,1.4,.3,.4);return g;}
  // bear, bunny and elephant share one body shape
  const col={bear:0xb07a4a,bunny:0xf4f0ea,elephant:0xa9b4c2}[kind]||0xb07a4a,b=FB(col),light=FB(kind==='bunny'?C.pink:C.tan);
  part(g,'ball',b,0,3.6,0,3.2,3.6,2.8);part(g,'ball',light,0,3.4,2,2,2.2,1);part(g,'ball',b,0,8.6,0,2.8);eyes(9.3,2.4);
  for(const k of [-1,1]){part(g,'ball',b,k*2.8,4.5,1,1,2,1,0,0,k*.5);part(g,'ball',b,k*1.6,1.2,1.8,1.3,1.3,2);}
  if(kind==='bunny'){for(const k of [-1,1]){part(g,'ball',b,k*1,12.4,0,.8,3.2,.6,0,0,k*.15);part(g,'ball',light,k*1,12.4,.4,.45,2.4,.3,0,0,k*.15);}part(g,'ball',light,0,8.2,2.6,.45);}
  else if(kind==='elephant'){for(const k of [-1,1])part(g,'ball',b,k*2.8,9,-.3,2.4,2.6,.5);part(g,'cyl',b,0,7,3.1,.6,3.6,.6,.9);}
  else{for(const k of [-1,1])part(g,'ball',b,k*2,10.8,0,1.1);part(g,'ball',light,0,8.1,2.5,1.3,1,1);part(g,'ball',dark,0,8.4,3.4,.45);}
  return g;}
// a small toy car facing its local +z
function toyCar(to,x,y,z,ry,col,s=1){const g=grp(x,y,z,ry,to);g.scale.setScalar(s);part(g,'box',PL(col),0,1.6,0,3.2,1.6,6.4);part(g,'box',PL(C.sky),0,3.1,-.4,2.8,1.4,3.2);
  part(g,'box',PL(col),0,3.95,-.4,2.9,.3,3);for(const a of [-1,1])for(const b of [-1,1])part(g,'cyl',PL(C.black),a*1.6,.8,b*2,.8,.6,.8,0,0,PI/2);
  for(const a of [-1,1])part(g,'ball',GLOW(0xfff2b0,1),a*.9,1.8,3.2,.35);return g;}

// ----- big things on the floor -----
function teddy(){const x=172,z=176;clearSpot(x,z,22);solid(x,z,19);   // a big teddy bear sitting in the corner, looking at the room
  const g=grp(x,0,z,Math.atan2(-x,-z)),fur=FB(0xa8743f),light=FB(C.tan),dark=PL(0x2a1c14);
  big(part(g,'ball',fur,0,15,0,13,15,11));part(g,'ball',light,0,14,8.6,8.5,9.5,3);big(part(g,'ball',fur,0,36,1,11,10,10));
  part(g,'ball',light,0,33,9.5,5,3.8,3.5);part(g,'ball',dark,0,34.6,12.8,1.8,1.2,1.2);
  for(const s of [-1,1]){part(g,'ball',dark,s*3.8,38.5,9.6,1.3);part(g,'ball',fur,s*8,44.5,0,3.8,3.8,2);part(g,'ball',light,s*8,44.5,1.6,2.3,2.3,1);
    big(part(g,'ball',fur,s*12.5,19,5,4,9,4,-.5,0,s*.6));part(g,'ball',fur,s*7,5,9,5,5,9);part(g,'ball',light,s*7,5,17.8,3.4,3.4,.8);
    part(g,'cone',PL(C.red),s*2.8,26.5,10.5,2.6,4.6,1.4,0,0,-s*PI/2);}
  part(g,'ball',PL(C.red),0,26.5,10.8,1.2);}
function castle(){const x=115,z=172;clearSpot(x,z,30);solid(x,z,28);   // a toy castle with towers, a keep, a gate and flags
  const g=grp(x,0,z),brickT=pic(128,128,c=>{c.fillStyle='#d9d2c4';c.fillRect(0,0,128,128);c.fillStyle='#bfb6a6';for(let r=0;r<8;r++)for(let k=-1;k<5;k++)c.fillRect(k*32+(r%2)*16,r*16,30,14);}),wall=S({map:brickT,roughness:.6});
  for(const [px,w] of [[-14,16],[14,16]])big(part(g,'box',wall,px,9,-14,w,18,3));big(part(g,'box',wall,0,15.5,-14,12,5,3));
  part(g,'box',PL(0x3a2418),0,6.5,-13.2,12,13,1.4);big(part(g,'box',wall,0,9,14,44,18,3));for(const s of [-1,1])big(part(g,'box',wall,s*22,9,0,3,18,28));
  part(g,'box',M(C.brown,.7),0,.4,-19.5,12,.8,10);for(const s of [-1,1])part(g,'cyl',M(0x777777,.5,{metalness:.6}),s*5.5,7,-17,.15,13,.15,-.9);
  const cr=[];for(let k=-18;k<=18;k+=4.5){cr.push([k,19.6,-14,0,2.6,3.2,3.2],[k,19.6,14,0,2.6,3.2,3.2]);}for(let k=-10;k<=10;k+=4.5)cr.push([-22,19.6,k,0,3.2,3.2,2.6],[22,19.6,k,0,3.2,3.2,2.6]);
  for(const q of cr)part(g,'box',wall,...q.slice(0,3),q[4],q[5],q[6]);
  const flag=(px,py,pz,col)=>{part(g,'cyl',M(0x666666,.5),px,py+3,pz,.25,6,.25);part(g,'box',PL(col),px+2.6,py+4.6,pz,5,3.2,.2);};
  for(const sx of [-1,1])for(const sz of [-1,1]){big(part(g,'cyl',wall,sx*22,14,sz*14,6.5,28,6.5));part(g,'cone',PL(sz<0?C.blue:C.purple),sx*22,34,sz*14,8,12,8);flag(sx*22,40,sz*14,sx<0?C.red:C.yellow);
    part(g,'box',PL(0x2a1c14),sx*22,20,sz*20.4,2.2,4,.4);}
  big(part(g,'cyl',wall,0,19,6,8,38,8));part(g,'cone',PL(C.red),0,45,6,10,14,10);flag(0,52,6,C.green);for(let k=0;k<3;k++)part(g,'box',PL(0x2a1c14),-3+k*3,30,-2,1.6,4,.4);}
function dollhouse(){const x=-158,z=186;clearSpot(x,z,26);solid(x-13,z,14);solid(x+13,z,14);   // a pink dollhouse against the wall, front facing the room
  const g=grp(x,0,z);big(part(g,'box',PL(0xf6b8c8),0,22,0,52,44,22));
  const face=pic(256,216,c=>{c.fillStyle='#f6b8c8';c.fillRect(0,0,256,216);c.fillStyle='#ffffff';c.fillRect(0,104,256,6);
    for(const [wx,wy] of [[30,30],[110,30],[190,30],[30,134],[190,134]]){c.fillStyle='#ffffff';c.fillRect(wx-4,wy-4,44,52);c.fillStyle='#9fd8ff';c.fillRect(wx,wy,36,44);c.fillStyle='#ffffff';c.fillRect(wx+16,wy,4,44);c.fillRect(wx,wy+20,36,4);
      c.fillStyle='#3fae4a';c.fillRect(wx-4,wy+48,44,8);for(let k=0;k<5;k++)circ(c,wx+k*9,wy+48,4,['#e63946','#f6c435','#8e5bd6'][k%3]);}
    c.fillStyle='#8a5a33';c.fillRect(106,126,44,90);circ(c,140,172,4,'#d8b25a');c.fillStyle='#e63946';c.fillRect(100,118,56,8);});
  plane(g,52,44,S({map:face,roughness:.6}),0,22,-11.05).rotation.y=PI;
  const tri=new THREE.Shape();tri.moveTo(-30,0);tri.lineTo(30,0);tri.lineTo(0,20);tri.closePath();
  big(part(g,new THREE.ExtrudeGeometry(tri,{depth:26,bevelEnabled:false}).translate(0,0,-13),PL(0xc0392b),0,44,0,1));
  part(g,'box',PL(0x9a3b2b),15,56,4,5,12,5);part(g,'box',PL(C.white),0,.75,-13,16,1.5,4);
  for(let k=-2;k<=2;k++)if(k)part(g,'box',PL(C.white),k*9,2.5,-16,.8,5,.8);part(g,'box',PL(C.white),-18,3.6,-16,8,.6,.5);part(g,'box',PL(C.white),18,3.6,-16,8,.6,.5);}
function train(){const cx=15,cz=168,R=22;clearSpot(cx,cz,R+5);FLAT.push({x:cx,z:cz,r:R+4});   // a toy train driving round its own circle of rails
  const rail=M(0xb8bec7,.3,{metalness:.8});for(const r of [R-1.6,R+1.6])part(G,new THREE.TorusGeometry(r,.35,6,96).rotateX(PI/2),rail,cx,1.1,cz,1);
  const sl=[];for(let k=0;k<64;k++){const a=k/64*TAU;sl.push([cx+Math.cos(a)*R,.4,cz+Math.sin(a)*R,-a,6.4,.8,1.6]);}many(GEO.box,M(C.brown,.7),sl);
  { const a=.6,tg=grp(cx+Math.cos(a)*R,0,cz+Math.sin(a)*R,-a-PI/2);   // a tunnel over the rails
    big(part(tg,new THREE.CylinderGeometry(12,12,16,24,1,true,0,PI).rotateZ(PI/2),M(C.green,.8,{side:THREE.DoubleSide}),0,0,0,1));
    for(const s of [-8,8])part(tg,new THREE.TorusGeometry(12,1.2,8,24,PI).rotateY(PI/2),PL(C.red),s,0,0,1);
    for(const [px,pz] of [[-3,0],[4,2]]){part(tg,'cyl',M(C.brown,.7),px,13,pz,.6,4,.6);part(tg,'cone',PL(C.dkgreen),px,17,pz,2.6,6,2.6);}solid(tg.position.x,tg.position.z,8);}
  const t=mover(cx,1.1,cz),wheel=(c,x,z,r)=>part(c,'cyl',PL(C.black),x,r,z,r,.8,r,0,0,PI/2),chassis=(c,len,col)=>part(c,'box',PL(col),0,2.1,0,5,1.2,len);
  const CAR={engine(c){part(c,'box',PL(C.red),0,2.2,0,5.4,1.4,12);for(const z of [-3.5,0])for(const s of [-1,1])wheel(c,s*3,z,1.8);for(const s of [-1,1])wheel(c,s*3,4.2,1.2);
      part(c,'cyl',PL(C.green),0,4.6,2.4,2.5,7.6,2.5,PI/2);part(c,'cyl',PL(C.black),0,4.6,6.3,2.1,.4,2.1,PI/2);part(c,'cyl',PL(C.black),0,7.4,4.6,.9,2.6,.9);
      part(c,'cone',PL(C.black),0,9,4.6,1.5,1.2,1.5,PI);part(c,'ball',GOLD(),0,7,1.6,1.2);part(c,'box',PL(C.red),0,5.4,-3.4,5.6,5.2,4.6);part(c,'box',PL(C.black),0,8.3,-3.4,6.6,.7,5.8);
      for(const s of [-1,1])part(c,'box',PL(C.sky),s*2.85,6.4,-3.4,.2,2,2.6);part(c,'ball',GLOW(0xfff2b0,1.3),0,5.6,6.5,.8);part(c,'cone',PL(C.yellow),0,1.7,6.9,2.4,2.2,1.4,PI/2);},
    tender(c){chassis(c,8,C.blue);for(const a of [-1,1])for(const b of [-1,1])wheel(c,a*2.8,b*2.6,1.3);part(c,'box',PL(C.navy),0,4.3,0,5,3.4,7.6);part(c,'ball',PL(C.black),0,6.1,0,2.2,1,3.4);},
    wagon(c){chassis(c,8,C.blue);for(const a of [-1,1])for(const b of [-1,1])wheel(c,a*2.8,b*2.6,1.3);part(c,'box',PL(C.yellow),0,4,0,5,3,8);
      [C.red,C.green,C.purple].forEach((col,k)=>part(c,'box',PL(col),0,6.6,-2.4+k*2.4,2.2,2.2,2.2,0,k*.5));},
    coach(c){chassis(c,10,C.blue);for(const a of [-1,1])for(const b of [-1,1])wheel(c,a*2.8,b*3.4,1.3);part(c,'box',PL(C.blue),0,4.8,0,5,4.6,10);part(c,'box',PL(C.sky),0,5.6,0,5.1,1.6,8.4);part(c,'box',PL(C.red),0,7.4,0,5.8,.7,10.8);}};
  for(const [a,k] of [[0,'engine'],[.52,'tender'],[.98,'wagon'],[1.46,'coach']])CAR[k](grp(Math.cos(a)*R,0,Math.sin(a)*R,PI-a,t));
  for(const c of t.children)for(const m of c.children)m.castShadow=true;pack(t);
  // smoke puffs from the chimney
  const puffs=[];for(let k=0;k<6;k++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:atex('cloud.png'),color:0xffffff,transparent:true,depthWrite:false,opacity:.5}));
    s.userData={k:k/6,x:cx+R,z:cz};pending.push(s);puffs.push(s);}
  anims.push(dt=>{t.rotation.y+=dt*.32;const th=-t.rotation.y,ex=cx+Math.cos(th)*R+Math.sin(th)*4.6,ez=cz+Math.sin(th)*R-Math.cos(th)*4.6;
    for(const s of puffs){const u=s.userData,k0=u.k;u.k=(k0+dt*.45)%1;if(u.k<k0){u.x=ex;u.z=ez;}s.position.set(u.x,11+u.k*12,u.z);s.scale.setScalar(2.4+u.k*7);s.material.opacity=.5*(1-u.k);}});}
function rocket(){const x=-108,z=178;clearSpot(x,z,10);solid(x,z,9);   // a toy rocket standing on its fins
  const g=grp(x,0,z,PI),wh=PL(C.white),red=PL(C.red);big(part(g,'cyl',wh,0,17,0,5,26,5));big(part(g,'cone',red,0,35,0,5,10,5));part(g,'cone',PL(0x444444),0,2.6,0,3.4,3,3.4,PI);
  for(const y of [8,26])part(g,'cyl',red,0,y,0,5.1,1.2,5.1);part(g,'cyl',PL(C.sky),0,21,4.7,2.2,.8,2.2,PI/2);part(g,'cyl',GOLD(),0,21,4.5,2.6,.6,2.6,PI/2);
  for(let k=0;k<3;k++){const a=k/3*TAU;part(g,'box',red,Math.sin(a)*6.5,6,Math.cos(a)*6.5,.7,9,5,0,a,0);}}
function jackBox(){const x=-45,z=160;clearSpot(x,z,10);solid(x,z,9);   // a jack-in-the-box: the clown pops out every few seconds
  const g=grp(x,0,z,.3),side=S({map:pic(64,64,c=>{c.fillStyle='#2f6fdb';c.fillRect(0,0,64,64);for(let i=0;i<2;i++)for(let j=0;j<2;j++)poly(c,[[16+i*32,4+j*32],[28+i*32,16+j*32],[16+i*32,28+j*32],[4+i*32,16+j*32]],(i+j)%2?'#f6c435':'#e63946');}),roughness:.4});
  big(part(g,'box',side,0,6,0,12,12,12));part(g,'cyl',GOLD(),6.6,7,0,.5,1.4,.5,0,0,PI/2);part(g,'box',GOLD(),7.3,8.6,0,.4,3.6,.4);part(g,'cyl',PL(C.red),7.8,10.2,0,.6,1.4,.6,0,0,PI/2);
  const m=mover(x,12,z,.3),hinge=grp(0,0,-6,0,m),lid=part(hinge,'box',PL(C.red),0,.5,6,12.4,1,12.4),sp=grp(0,0,0,0,m),spring=part(sp,'cyl',S({map:pic(16,64,c=>{for(let k=0;k<8;k++){c.fillStyle=k%2?'#e63946':'#ffffff';c.fillRect(0,k*8,16,8);}},1,3),roughness:.4}),0,0,0,2,1,2);
  const head=grp(0,-13,0,0,m);part(head,'ball',PL(C.skin),0,4,0,4);part(head,'ball',PL(C.red),0,4,3.9,1);for(const s of [-1,1]){part(head,'ball',PL(C.black),s*1.4,5.2,3.4,.5);part(head,'ball',FB(C.orange),s*3.6,5,0,1.8);}
  part(head,'cone',PL(C.purple),0,9.4,0,3,5,3);part(head,'ball',PL(C.yellow),0,12,0,.9);part(head,'cyl',FB(C.yellow),0,.8,0,4.6,1.2,4.6);
  anims.push((dt,t)=>{const p=(t+2)%7;let e=0;if(p>4.5&&p<6.6){const q=(p-4.5)/.35;e=q<1?q*q*(3-2*q)*1.15:1+.15*Math.cos((p-4.85)*9)*Math.exp(-(p-4.85)*2.2);}else if(p>=6.6)e=Math.max(0,1-(p-6.6)/.4);
    const hy=-13+26*e,L=Math.max(.05,hy+6.5);head.position.y=hy;spring.scale.y=L;spring.position.y=-6+L/2;hinge.rotation.x=-1.9*Math.min(1,e*4);});}
function beanBag(){const x=62,z=182;clearSpot(x,z,19);solid(x,z,17);   // a squashy bean bag with a comic book on it
  big(part(G,'ball',FB(C.teal),x,9,z,19,10,17));part(G,'ball',FB(0x26a094),x-2,15.5,z-2,11,4,9);
  const comic=part(G,'box',S({map:pic(64,96,c=>{c.fillStyle='#f6c435';c.fillRect(0,0,64,96);c.fillStyle='#e63946';c.fillRect(0,0,64,22);txt(c,'POW!',32,12,'#ffffff',16);circ(c,32,58,18,'#2f6fdb');poly(c,[[20,80],[44,80],[32,60]],'#e63946');}),roughness:.7}),x+4,19.3,z-6,7,.3,10);comic.rotation.set(-.15,.5,.1);}
function wardrobe(){const x=-192,z=-160;clearSpot(x+4,z,26);for(let k=-20;k<=20;k+=10)solid(x+3,z+k,7);   // a tall wardrobe against the left wall
  const g=grp(x,0,z,PI/2),wood=S({map:atex('desk_color.jpg',{rep:[2,3]}),color:0xe0cdb8,roughness:.6}),door=PL(0xa9d4f0);
  big(part(g,'box',wood,0,61,0,50,118,20));part(g,'box',wood,0,121.5,0,54,3,22);for(const s of [-1,1]){part(g,'box',door,s*12.4,64,10.3,24,100,.8);part(g,'ball',GOLD(),s*2.4,64,11.2,1.4);
    part(g,'box',PL(C.white),s*12.4,64,10.8,18,90,.2);}part(g,'box',door,0,8,10.3,48,9,.8);part(g,'ball',GOLD(),0,8,11.2,1.3);
  for(const s of [-1,1])part(g,'box',M(0x5a3a22,.7),s*22,1,8,3,2,3);
  part(g,'cyl',PL(C.pink),-12,129.5,0,7,13,7);part(g,'cyl',PL(C.purple),-12,136.2,0,7.4,.8,7.4);part(g,'box',PL(C.green),12,127,2,16,8,12,0,.2);plush(g,'elephant',12,131,2,1.2);}
function bookcase(){const x=70,z=-195;clearSpot(x,z+4,44);for(let k=-30;k<=30;k+=15)solid(x+k,z+1,8);   // a big bookcase full of books and toys
  const g=grp(x,0,z),wood=S({map:atex('desk_color.jpg',{rep:[3,2]}),color:0xf0e0cc,roughness:.6}),ys=[2,19.5,37,54.5,72];
  for(const s of [-1,1])big(part(g,'box',wood,s*39,45,0,2,90,14));big(part(g,'box',wood,0,89,0,80,2,14));part(g,'box',wood,0,45,-6.5,80,90,1);for(const y of ys)part(g,'box',wood,0,y,0,76,1.6,13.5);
  const keep=[[14,37],[-36,-16],[10,30],[-36,-18],[3,37]];   // on each shelf, this part is kept free for a toy
  ys.forEach((y,i)=>{let bx=-37;while(bx<36){const w=1.6+rn()*1.6,h=9+rn()*5;if(bx+w>keep[i][0]&&bx<keep[i][1]){bx=keep[i][1]+.5;continue;}
      books.push([x+bx+w/2,y+.8+h/2,z+.5,0,w,h,10,RAINBOW[Math.floor(rn()*6)]]);bx+=w+.15;}});
  // board games on the bottom shelf, a jar of marbles, plush owl and bunny, a trophy, toys on top
  ['RACE!','MEMORY','SNAKES'].forEach((s,k)=>{const b=part(g,'box',S({map:pic(128,64,c=>{c.fillStyle=['#e63946','#3fae4a','#8e5bd6'][k];c.fillRect(0,0,128,64);txt(c,s,64,34,'#ffffff',22);}),roughness:.5}),25,4.1+k*2.6,0,21,2.5,12);b.rotation.y=rr(.1);});
  { const jx=x-26,jy=20.3;part(G,'cyl',S({color:0xe8f4ff,roughness:.05,transparent:true,opacity:.25,depthWrite:false}),jx,jy+5,z,4,10,4);part(G,'cyl',PL(C.red),jx,jy+10.3,z,4.3,1,4.3);
    for(let k=0;k<22;k++)marbles.push([jx+rr(2.8),jy+1+Math.floor(k/6)*1.9+rn()*.4,z+rr(2.8),0,.95,.95,.95,RAINBOW[k%6]]);}
  plush(g,'owl',20,37.8,0);plush(g,'bunny',-26,55.3,1);
  { const tx=27,ty=72.8;part(g,'box',PL(C.black),tx,ty+1,0,6,2,5);part(g,'cyl',GOLD(),tx,ty+4,0,.8,4,.8);
    part(g,new THREE.LatheGeometry([[0,0],[1.2,.3],[2.6,1.6],[3.4,4],[3.6,6]].map(([a,b])=>new THREE.Vector2(a,b)),24),M(C.gold,.3,{metalness:.85,side:THREE.DoubleSide}),tx,ty+6,0,1);
    for(const s of [-1,1])part(g,new THREE.TorusGeometry(1.4,.3,6,14,PI),GOLD(),tx+s*3.6,ty+9.5,0,1,1,1,0,0,-s*PI/2);toyCar(g,8,ty,0,PI/2+.2,C.red,.8);}
  plush(g,'penguin',-25,90,0,1.1);toyCar(g,10,90,0,-.4,C.yellow);}
function toyChest(){const x=-60,z=-189;clearSpot(x,z,22);solid(x-8,z,10);solid(x+8,z,10);   // an open toy chest with toys spilling out
  const g=grp(x,0,z),paint=S({map:pic(128,64,c=>{c.fillStyle='#2f6fdb';c.fillRect(0,0,128,64);c.fillStyle='#f6c435';for(let k=0;k<9;k++){const sx=8+k*14,sy=12+(k%2)*30;c.beginPath();for(let q=0;q<10;q++){const a=q/10*TAU-PI/2,r=q%2?2.5:6;c.lineTo(sx+Math.cos(a)*r,sy+Math.sin(a)*r);}c.fill();}}),roughness:.5});
  big(part(g,'box',paint,0,8,0,36,16,18));for(const s of [-1,1])for(const t of [-1,1])part(g,'box',GOLD(),s*17.6,8,t*8.6,1.2,16,1.2);
  const lid=grp(0,16,-9,0,g);part(lid,'box',paint,0,.8,9,36.4,1.6,18.4);lid.rotation.x=-1.75;
  part(g,'ball',PL(C.red),-9,16,1,5);part(g,'ball',FB(0xb07a4a),6,15,-2,3,6,3,0,0,-.5);part(g,'ball',FB(0xb07a4a),8.6,20,-2,2.2);
  part(g,'box',M(C.grey,.3,{metalness:.6}),12,19,4,1,12,.5,.3,0,-.4);part(g,'box',PL(C.gold),10.2,14.6,3.2,4,.8,.8,.3,0,-.4);part(g,'ball',PL(C.yellow),-2,17,4,2.6);
  // spilled in front of it: a ball, two blocks, a jump rope
  part(G,'ball',PL(C.green),x+24,4,z+19,4);solid(x+24,z+19,4);
  [[x-14,z+16,C.purple],[x-6,z+21,C.orange]].forEach(([bx,bz,col],k)=>{part(G,'box',PL(col),bx,2.5,bz,5,5,5,0,k+.4,0);solid(bx,bz,3.4);});
  const rope=[];for(let k=0;k<=10;k++)rope.push(new THREE.Vector3(x+5+k*2.4,.4,z+14+Math.sin(k*.9)*4));part(G,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rope),40,.35,5,false),PL(C.pink),0,0,0,1);
  for(const p of [rope[0],rope[10]])part(G,'cyl',PL(C.yellow),p.x,.8,p.z,.8,4,.8,0,0,PI/2);}
function lego(){const x=172,z=-180;clearSpot(x,z,24);solid(x,z,19);   // a green baseplate with LEGO-style brick towers
  part(G,'box',PL(C.green),x,.5,z,36,1,36);for(let i=0;i<8;i++)for(let j=0;j<8;j++)studs.push([x-14+i*4,1.35,z-14+j*4,0,1,1,1,C.green]);
  [[x-10,z-8,14],[x+6,z+4,9],[x+12,z-12,5]].forEach(([bx,bz,n],t)=>{for(let k=0;k<n;k++)brick(bx+rr(.3),1+k*3.2,bz+rr(.3),(k%2)*PI/2+rr(.05),RAINBOW[(k*7+t*3)%6]);});
  for(let k=0;k<3;k++)brick(x-12+k*8,1,z+12,0,RAINBOW[k+2]);brick(x-8,4.2,z+12,0,C.red);}
function nightstand(){const x=191,z=80;clearSpot(x,z,12);solid(x,z,10);   // a nightstand by the bed with a glowing moon lamp and an alarm clock
  const g=grp(x,0,z,-PI/2),wood=S({map:atex('desk_color.jpg'),color:0xe0cdb8,roughness:.6});big(part(g,'box',wood,0,7,0,16,14,16));part(g,'box',wood,0,14.4,0,17,.8,17);
  part(g,'box',PL(C.cream),0,9,8.1,13,4,.4);part(g,'ball',GOLD(),0,9,8.5,.8);part(g,'cyl',PL(C.white),-3,15.3,0,2,1,2);
  const moon=S({color:0xfff4c2,emissive:0xffe9a0,emissiveIntensity:1.2,roughness:.6});part(g,'ball',moon,-3,20,0,4.2);anims.push((dt,t)=>{moon.emissiveIntensity=1+.35*Math.sin(t*.8);});
  part(g,'cyl',PL(C.blue),4,17.4,2,2.4,1.6,2.4,PI/2);part(g,'cyl',PL(C.white),4,17.4,2.85,2,.1,2,PI/2);for(const s of [-1,1]){part(g,'ball',GOLD(),4+s*1.6,19.7,2,1);part(g,'cyl',PL(C.black),4+s*1.3,15.4,2,.25,1.4,.25,0,0,s*.4);}}
function backpack(){const x=-190,z=110;clearSpot(x,z,9);solid(x,z,7);   // a school backpack by the door
  const g=grp(x,0,z,PI/2);big(part(g,'ball',FB(C.red),0,8,0,6,8,4.2,-.15));part(g,'ball',FB(C.yellow),0,5.5,3.4,4.2,3.6,1.6,-.15);part(g,'ball',FB(0xc22d2d),0,14,.4,5.6,2.4,3.4);
  part(g,'ball',PL(C.blue),2.4,13,3.4,.8);}
function rockingHorse(){const x=-72,z=-68;clearSpot(x,z,16);solid(x,z,13);   // a wooden rocking horse that rocks by itself
  const h=mover(x,30,z),b=grp(0,-30,0,0,h),wood=M(C.brown,.5),body=PL(C.cream),red=PL(C.red);
  for(const s of [-1,1]){part(b,new THREE.TorusGeometry(30,.9,8,28,.9).rotateZ(-PI/2-.45),wood,0,30,s*4.5,1);part(b,'box',wood,s*7.5,2.4,0,1.2,1.2,9);}
  for(const sx of [-1,1])for(const sz of [-1,1])part(b,'cyl',wood,sx*7.5,7,sz*3.6,.8,11,.8,sz*.12,0,-sx*.15);
  part(b,'cyl',body,0,15,0,4.5,15,4.5,0,0,PI/2);for(const s of [-1,1])part(b,'ball',body,s*7.5,15,0,4.5);
  part(b,'cyl',body,9.5,20.5,0,2.6,10,2.6,0,0,-.6);part(b,'ball',body,13.5,25.5,0,5.5,3.2,3,0,0,-.35);part(b,'ball',PL(C.tan),17.6,24,0,2.8,2.4,2.6);
  for(const s of [-1,1]){part(b,'ball',PL(C.black),14.2,26.6,s*2.5,.7);part(b,'cone',body,11.6,29.4,s*1.4,.9,2.8,.9);}
  for(let k=0;k<6;k++)part(b,'box',red,4.6+k*1.12,17.9+k*1.64,0,1.6,2.6,1.2,0,0,-.6);part(b,'cone',PL(0x7a3b1d),-11.2,12,0,1.8,9,1.8,0,0,2.36);
  part(b,'box',red,0,19.4,0,7,1.4,9.6);part(b,'box',PL(C.yellow),0,18.9,0,9,.5,10.6);part(b,'cyl',GOLD(),12.5,25.8,0,.45,9,.45,PI/2);part(b,'cyl',wood,6,9,0,.5,11,.5,PI/2);
  for(const m of b.children)m.castShadow=true;pack(h);anims.push((dt,t)=>{h.rotation.z=.15*Math.sin(t*1.7);});}
function spinningTop(){const x=28,z=-80;clearSpot(x,z,10);solid(x,z,8);   // a spinning top that spins, wobbles and wanders a little
  const pts=[[0,0],[.6,.2],[2.5,1.6],[5,3.6],[6.2,5],[6,6],[4.5,7],[2,7.6],[1,7.8],[1,11],[1.4,11.6],[0,11.8]].map(([a,b])=>new THREE.Vector2(a,b));
  const o=mover(x,0,z),tilt=grp(0,0,0,0,o),spin=new THREE.Mesh(new THREE.LatheGeometry(pts,32),S({map:pic(128,32,c=>{RAINBOW.forEach((col,k)=>{c.fillStyle='#'+col.toString(16).padStart(6,'0');c.fillRect(k*128/6,0,128/6+1,32);});c.fillStyle='rgba(255,255,255,.5)';c.fillRect(0,14,128,4);}),roughness:.3}));
  spin.castShadow=true;tilt.add(spin);anims.push((dt,t)=>{o.position.set(x+Math.cos(t*.6)*3,0,z+Math.sin(t*.6)*3);o.rotation.y=t*1.3;tilt.rotation.x=.12+.04*Math.sin(t*2.3);spin.rotation.y+=dt*16;});}
// dinosaurs (facing their local +z)
function dino(kind,x,z,ry,s,col){clearSpot(x,z,9*s);solid(x,z,7*s);const g=grp(x,0,z,ry),m=PL(col),dark=PL(C.black),wh=PL(C.white);g.scale.setScalar(s);
  if(kind==='rex'){big(part(g,'ball',m,0,11,0,4,4.5,7,-.35));big(part(g,'ball',m,0,17.5,6.5,3,3,4.5));part(g,'ball',m,0,15.6,7.4,2.6,1.2,3.6);
    for(const k of [-1,1]){part(g,'ball',wh,k*2.2,18.6,7.6,.8);part(g,'ball',dark,k*2.5,18.7,8,.4);part(g,'ball',m,k*3,7,-1,2.2,4,3);part(g,'cyl',m,k*3,3,0,1.2,6,1.2);
      part(g,'box',m,k*3,.5,1,2.4,1,4);part(g,'cyl',m,k*3,11,4.5,.6,3,.6,.8);}
    part(g,'cone',m,0,7.9,-11.7,3.2,14,3.2,-1.875);for(let k=0;k<5;k++)part(g,'cone',PL(C.yellow),0,15.6-k*1.6,3-k*3,.8,1.8,.8,-.3);}
  else if(kind==='long'){big(part(g,'ball',m,0,9,0,6,5,9));for(const a of [-1,1])for(const b of [-1,1])part(g,'cyl',m,a*3.5,3.5,b*5,1.8,7,1.8);
    big(part(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,11,7),new THREE.Vector3(0,18,12),new THREE.Vector3(0,24,13)]),12,1.4,8,false),m,0,0,0,1));
    part(g,'ball',m,0,25,15,2.2,1.8,3.2);for(const k of [-1,1])part(g,'ball',dark,k*1.6,25.6,16,.4);
    part(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,9,-8),new THREE.Vector3(0,6,-15),new THREE.Vector3(2,3,-22),new THREE.Vector3(5,1.5,-26)]),16,1.2,8,false),m,0,0,0,1);
    for(let k=0;k<5;k++)part(g,'ball',PL(C.pink),rr(3),12.6+rn(),rr(6),1.4,.4,1.4);}
  else{big(part(g,'ball',m,0,7,0,5,4,8));for(const a of [-1,1])for(const b of [-1,1])part(g,'cyl',m,a*3,2.5,b*4.5,1.4,5,1.4);part(g,'ball',m,0,5,9,1.6,1.5,2.6);
    for(const k of [-1,1])part(g,'ball',dark,k*1.2,5.6,10.2,.35);part(g,'cone',m,0,5,-11,1.6,9,1.6,-PI/2+.25);
    for(let k=0;k<7;k++)part(g,'box',PL(C.red),0,11-Math.abs(k-3)*.6,-6+k*2,.4,2.6,2.6,PI/4);for(const k of [-1,1])part(g,'cone',PL(C.white),k*1.2,6,-14.5,.4,2.2,.4,0,0,k*.8);}}
function dinos(){dino('rex',40,5,-2.2,1.2,0x3f9a4a);dino('long',50,45,-PI/2,1,0x8e5bd6);dino('stego',15,35,2.6,1,C.orange);dino('rex',25,-10,-2.6,.55,0x7ccf5c);}   // a dinosaur family between the rug and the bed
function soldiers(){const L={legs:[],body:[],belt:[],head:[],hat:[],base:[],gun:[],arm:[]};   // toy soldiers lined up watching the race
  for(let k=0;k<9;k++){const x=-92+k*8.6,z=-121;clearSpot(x,z,3);solid(x,z,2.2);
    L.base.push([x,.3,z,0,2,.6,2]);L.legs.push([x,2.6,z,0,2.6,4,1.6]);L.belt.push([x,4.9,z,0,3.1,.6,2.1]);L.body.push([x,6.9,z,0,3,4,2]);L.head.push([x,10.2,z,0,1.4]);
    L.hat.push([x,12.6,z,0,1.5,3.6,1.5]);L.arm.push([x-1.9,6.8,z,0,.8,3.8,1],[x+1.9,6.8,z,0,.8,3.8,1]);L.gun.push([x+2.4,8.4,z-.4,0,.5,7,.5]);}
  many(GEO.cyl,PL(C.dkgreen),L.base);many(GEO.box,PL(C.navy),L.legs);many(GEO.box,PL(C.white),L.belt);many(GEO.box,PL(C.red),L.body,true);many(GEO.box,PL(C.red),L.arm);
  many(GEO.ball,PL(C.skin),L.head);many(GEO.cyl,PL(C.black),L.hat,true);many(GEO.box,PL(0x5a3a22),L.gun);
  { const x=-102,z=-118;clearSpot(x,z,4);solid(x,z,3);part(G,'cyl',PL(C.white),x,4,z,3,5,3);part(G,'cyl',PL(C.red),x,4,z,3.1,1,3.1);part(G,'cyl',PL(C.dkgreen),x,.3,z,3.2,.6,3.2);}}   // and their drum
function raceMat(){const x=95,z=-95;FLAT.push({x,z,r:36});   // a play mat with a little town and roads, toy cars parked on it
  const t=pic(512,344,c=>{c.fillStyle='#7cc36b';c.fillRect(0,0,512,344);c.strokeStyle='#5d6470';c.lineWidth=40;c.strokeRect(70,70,372,204);c.strokeStyle='#ffffff';c.lineWidth=3;c.setLineDash([14,12]);c.strokeRect(70,70,372,204);c.setLineDash([]);
    c.strokeStyle='#5d6470';c.lineWidth=36;c.beginPath();c.moveTo(256,70);c.lineTo(256,274);c.stroke();
    for(const [hx,hy,col] of [[120,120,'#e63946'],[170,120,'#2f6fdb'],[120,200,'#f6c435'],[330,120,'#8e5bd6']]){c.fillStyle=col;c.fillRect(hx,hy,34,30);poly(c,[[hx-4,hy],[hx+38,hy],[hx+17,hy-18]],'#8a5a33');}
    c.fillStyle='#7fc3ff';c.beginPath();c.ellipse(360,205,40,24,0,0,TAU);c.fill();for(const [tx,ty] of [[20,20],[480,30],[30,320],[480,315],[200,190]])circ(c,tx,ty,14,'#2e7d32');
    c.fillStyle='#d0d4da';c.fillRect(296,150,64,36);txt(c,'TOY TOWN',256,30,'#ffffff',26);});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(62,42).rotateX(-PI/2),S({map:t,roughness:.95}));m.position.set(x,.06,z);m.receiveShadow=true;G.add(m);
  for(const [cx,cz,ry,col] of [[x-8,z-12.6,PI/2,C.red],[x+12,z+12.6,-PI/2,C.blue],[x+22.6,z-2,0,C.yellow],[x+11,z-2,.2,C.green],[x+16,z-2,.2,C.purple]]){toyCar(G,cx,.06,cz,ry,col);solid(cx,cz,3.5);}}
function floorToys(){
  { const x=-90,z=55;clearSpot(x,z,8);solid(x,z,7);part(G,'cyl',M(C.tan,.5),x,.8,z,6,1.6,6);part(G,'cyl',M(C.tan,.5),x,8,z,1,14,1);   // stacking rings
    let y=1.6;[[5.2,1.6],[4.6,1.5],[4,1.4],[3.4,1.3],[2.8,1.2]].forEach(([r,t],k)=>{y+=t;part(G,new THREE.TorusGeometry(r,t,10,28).rotateX(PI/2),PL(RAINBOW[k]),x,y,z,1);y+=t*.95;});part(G,'ball',PL(C.red),x,y+1.6,z,2.2);}
  { const x=-22,z=34;clearSpot(x,z,6);solid(x,z,4.5);part(G,'box',S({map:pic(96,96,c=>{c.fillStyle='#111111';c.fillRect(0,0,96,96);const cols=['#e63946','#2f6fdb','#f6c435','#3fae4a','#ffffff','#f28c28'];
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){c.fillStyle=cols[Math.floor(rn()*6)];c.fillRect(3+i*31,3+j*31,28,28);}}),roughness:.3}),x,3,z,6,6,6,0,.5,0);}   // a puzzle cube
  { const list=[],n=22;for(let k=0;k<n;k++){const t=k/(n-1),x=-55+60*t,z=-100+8*Math.sin(t*TAU),dx=60,dz=8*TAU*Math.cos(t*TAU),ry=Math.atan2(dx,dz),fall=k>=n-5;   // a line of dominoes, the last ones knocked over
      list.push([x+(fall?Math.sin(ry)*2.6:0),fall?1.4:3,z+(fall?Math.cos(ry)*2.6:0),ry,3,6,1,null,fall?1.25:0]);}
    many(GEO.box,S({map:pic(32,64,c=>{c.fillStyle='#fbf8f0';c.fillRect(0,0,32,64);c.fillStyle='#222222';c.fillRect(2,31,28,2);for(const [a,b] of [[10,10],[22,22],[16,16],[10,42],[22,42],[10,54],[22,54]])circ(c,a,b,3.2,'#222222');}),roughness:.4}),list);
    FLAT.push({x:-25,z:-100,r:34});}
  { const x=152,z=135;clearSpot(x,z,9);solid(x,z,7);part(G,'ball',S({map:pic(128,64,c=>{RAINBOW.forEach((col,k)=>{c.fillStyle='#'+col.toString(16).padStart(6,'0');c.fillRect(k*128/6,0,128/6+1,64);});c.fillStyle='#ffffff';c.fillRect(0,0,128,6);c.fillRect(0,58,128,6);}),roughness:.35}),x,7,z,7).rotation.set(.3,.5,.2);}   // beach ball
  { const x=-118,z=-182;FLAT.push({x,z,r:14});part(G,new THREE.TorusGeometry(12,.8,8,48).rotateX(PI/2),S({map:pic(64,8,c=>{for(let k=0;k<8;k++){c.fillStyle=k%2?'#f48fb1':'#ffffff';c.fillRect(k*8,0,8,8);}},6,1),roughness:.4}),x,.8,z,1);}   // hula hoop
  for(const [x,z,ry] of [[112,-62,.3],[120,-60,.1]]){const g=grp(x,0,z,ry),p=FB(C.pink);part(g,'ball',p,0,1.6,0,2.4,1.6,5);part(g,'ball',p,0,2.8,3.4,1.6);   // bunny slippers by the bed
    for(const s of [-1,1]){part(g,'ball',p,s*.7,4.8,2.8,.5,1.8,.4);part(g,'ball',PL(C.black),s*.6,3.2,4.8,.3);}solid(x,z,3);}
  { const x=128,z=-172;clearSpot(x,z,8);solid(x,z,7);for(let k=0;k<5;k++)books.push([x+rr(1),.7+k*1.4,z+rr(1),rr(.4),10+rn()*3,1.3,13+rn()*2,RAINBOW[k]]);plush(G,'frog',x,7,z,.8,-2.4);}   // a pile of picture books with a frog on top
  { const x=-30,z=-52;FLAT.push({x,z,r:18});   // a jigsaw puzzle on the floor, three pieces still missing
    const pt=pic(256,176,c=>{const gr=c.createLinearGradient(0,0,0,176);gr.addColorStop(0,'#7fc8ff');gr.addColorStop(1,'#d8f0ff');c.fillStyle=gr;c.fillRect(0,0,256,176);circ(c,200,40,22,'#ffd54a');
      c.fillStyle='#5aa83f';c.beginPath();c.ellipse(70,176,120,60,0,0,TAU);c.fill();c.fillStyle='#3f8a35';c.beginPath();c.ellipse(210,176,110,48,0,0,TAU);c.fill();
      c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=2;for(let i=1;i<8;i++){c.beginPath();c.moveTo(i*32,0);c.lineTo(i*32,176);c.stroke();}for(let j=1;j<6;j++){c.beginPath();c.moveTo(0,j*29.3);c.lineTo(256,j*29.3);c.stroke();}
      c.fillStyle='#6b5a48';for(const [i,j] of [[2,1],[5,3],[6,4]])c.fillRect(i*32,j*29.3,32,29.3);});
    const m=new THREE.Mesh(new THREE.PlaneGeometry(26,18).rotateX(-PI/2),S({map:pt,roughness:.8}));m.position.set(x,.07,z);m.rotation.y=.2;m.receiveShadow=true;G.add(m);
    for(let k=0;k<3;k++)part(G,'box',PL([0x7fc8ff,0x5aa83f,0x3f8a35][k]),x+16+k*3,.2,z+4-k*4,3.2,.3,2.3,0,rn()*TAU,0);}
}
function artCorner(){   // kids' drawings, a box of crayons and loose crayons on the floor near the desk
  FLAT.push({x:-88,z:5,r:22});[['house',-92,-10,.3],['cat',-80,8,-.4],['kart',-96,22,.9]].forEach(([k,x,z,ry],i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(10,13).rotateX(-PI/2),S({map:pic(160,208,c=>DRAW[k](c,160,208)),roughness:.85}));
    m.position.set(x,.08+i*.02,z);m.rotation.y=ry;m.receiveShadow=true;G.add(m);});
  const x=-84,z=-24;clearSpot(x,z,5);solid(x,z,4);part(G,'box',S({map:pic(64,96,c=>{c.fillStyle='#f6c435';c.fillRect(0,0,64,96);c.fillStyle='#2e7d32';c.fillRect(0,30,64,30);txt(c,'CRAYONS',32,46,'#ffffff',11);}),roughness:.6}),x,4,z,6,8,2.6,0,.4,0);
  const bodies=[],tips=[];for(let k=0;k<6;k++){const col=RAINBOW[k],bx=x-2.2+k*.9,bz=z+rr(.5);bodies.push([bx,8+.8+rn()*.6,bz,0,.4,3,.4,col]);}
  for(let k=0;k<9;k++){const a=rn()*TAU,d=5+rn()*9,cx=-88+Math.cos(a)*d,cz=2+Math.sin(a)*d,ry=rn()*TAU,col=RAINBOW[k%6];bodies.push([cx,.45,cz,ry,.45,6,.45,col,PI/2]);tips.push([cx+Math.sin(ry)*3.6,.45,cz+Math.cos(ry)*3.6,ry,.45,1.2,.45,col,PI/2]);}
  many(GEO.cyl,PL(0xffffff),bodies);many(GEO.cone,PL(0xffffff),tips);}
function music(){
  { const x=-118,z=-92;clearSpot(x,z,9);solid(x,z,7);   // a toy drum with drumsticks
    part(G,'cyl',S({map:pic(128,32,c=>{c.fillStyle='#e63946';c.fillRect(0,0,128,32);crayon(c,'#f6c435',3);c.beginPath();for(let k=0;k<=16;k++)c.lineTo(k*8,k%2?4:28);c.stroke();}),roughness:.4}),x,3.6,z,6.5,7,6.5);
    for(const y of [.25,7.1])part(G,'cyl',PL(C.white),x,y,z,6.7,.5,6.7);for(const y of [.6,6.8])part(G,'cyl',GOLD(),x,y,z,6.9,.5,6.9);
    for(const s of [-1,1]){const a=s*.4;part(G,'cyl',M(C.tan,.5),x,7.9+(s>0?.7:0),z,.35,11,.35,0,a,PI/2);part(G,'ball',M(C.tan,.5),x-Math.cos(a)*5.5,7.9+(s>0?.7:0),z+Math.sin(a)*5.5,.8);}}
  { const x=-120,z=-68;clearSpot(x,z,11);solid(x,z,9);const g=grp(x,0,z,.4);   // a xylophone and its mallets
    for(const s of [-1,1])part(g,'box',M(C.brown,.6),0,1,s*2.6,20,1.4,1.2);RAINBOW.concat([C.pink,C.teal]).forEach((col,k)=>part(g,'box',PL(col),-8.4+k*2.4,2.2,0,2,.8,11-k*.6));
    for(const s of [-1,1]){part(g,'cyl',M(C.tan,.5),s*3,.5,8,.25,8,.25,0,PI/2+s*.3,PI/2);part(g,'ball',PL(C.red),s*3-4*Math.sin(s*.3),.9,8-4*Math.cos(s*.3),.9);}}
}
function deskThings(b){if(!b)return;const top=b.top,x=b.x1-14,z=(b.z0+b.z1)/2+14;   // on the desk: a spinning globe, a pencil cup, books and a plush frog
  part(G,'cyl',PL(C.navy),x,top+.4,z,3.2,.8,3.2);part(G,'cyl',GOLD(),x,top+2.8,z,.4,4,.4);
  const arc=part(G,new THREE.TorusGeometry(7,.35,6,24,PI),GOLD(),x,top+11,z,1,1,1,0,0,PI/2+.41);arc.castShadow=true;
  const tilt=mover(x,top+11,z);tilt.rotation.z=.41;const globe=part(tilt,'ball',S({map:atex('earth.jpg'),roughness:.7}),0,0,0,6);globe.castShadow=true;anims.push(dt=>{globe.rotation.y+=dt*.5;});
  part(G,'cyl',PL(C.red),x+1,top+2.5,z-17,2.4,5,2.4);[C.yellow,C.blue,C.green,C.purple,C.orange].forEach((col,k)=>{const a=k/5*TAU;part(G,'cyl',PL(col),x+1+Math.cos(a)*1.1,top+6,z-17+Math.sin(a)*1.1,.35,8,.35,Math.sin(a)*.15,0,Math.cos(a)*.15);});
  for(let k=0;k<4;k++)books.push([x-6+rr(.6),top+.65+k*1.3,b.z0+12+rr(.6),rr(.3),9,1.2,12,RAINBOW[k+1]]);
  plush(G,'bear',b.x1-6,top,b.z1-8,.7,PI/2);}
// ----- small loose things scattered over the free floor: LEGO bricks and marbles -----
function looseBits(){
  for(let k=0,n=0;k<900&&n<42;k++){const x=rr(190),z=rr(190);if(!free(x,z,5,16))continue;n++;const ry=rn()*TAU,col=RAINBOW[Math.floor(rn()*6)];brick(x,0,z,ry,col);
    if(rn()<.25)brick(x+rr(1),3.2,z+rr(1),ry+(rn()<.5?PI/2:0),RAINBOW[Math.floor(rn()*6)]);solid(x,z,4);}
  let bag=false;for(const [cx,cz] of [[-20,-112],[8,14],[-58,-28],[62,-40],[140,-30],[-130,150],[-40,60]]){if(!free(cx,cz,6,14))continue;
    for(let k=0;k<11;k++){const r=1+rn()*.5,a=rn()*TAU,d=rn()*6;marbles.push([cx+Math.cos(a)*d,r,cz+Math.sin(a)*d,0,r,r,r,RAINBOW[Math.floor(rn()*6)]]);}
    if(!bag){bag=true;part(G,'ball',FB(C.purple),cx+7,3,cz+3,3.6,3,3.6);part(G,new THREE.TorusGeometry(1.6,.35,6,16).rotateX(PI/2),PL(C.yellow),cx+7,5.6,cz+3,1);part(G,'cone',FB(C.purple),cx+7,6.8,cz+3,1.8,2.4,1.8,PI);}}}
function finish(){   // all the repeated small things in a few draw calls
  if(books.length)many(GEO.box,M(0xffffff,.6),books,true);
  if(bricks.length)many(GEO.box,PL(0xffffff),bricks,true);
  if(studs.length)many(new THREE.CylinderGeometry(.65,.65,.7,10),PL(0xffffff),studs);
  if(marbles.length)many(GEO.ball,M(0xfefefe,.06,{metalness:.1}),marbles);}
// the shelves on the wall over the bed: plush animals, books, a snow globe, toy cars, a trophy and a piggy bank
function shelves(){const g=wallGrp('E',0,0),wood=S({map:atex('desk_color.jpg',{rep:[4,1]}),color:0xf0e0cc,roughness:.6});
  for(const y of [42,66]){part(g,'box',wood,0,y,5.5,104,1.8,11);for(const s of [-40,0,40])part(g,'box',wood,s,y-3.5,2,1.4,5.2,4);}
  const row=(y,a,b)=>{let lx=a;while(lx<b){const w=1.6+rn()*1.4,h=8+rn()*4;books.push([W-5.5,y+.9+h/2,lx+w/2,PI/2,w,h,8,RAINBOW[Math.floor(rn()*6)]]);lx+=w+.1;}};   // wall E: local x = world z
  plush(g,'bunny',-42,42.9,5.5,1);row(42.9,-34,-14);plush(g,'elephant',10,42.9,5,1);toyCar(g,24,42.9,5.5,PI/2,C.red,.8);toyCar(g,33,42.9,5.5,PI/2,C.blue,.8);
  { part(g,'cyl',M(C.brown,.6),-5,44.2,5.5,2.6,2.6,2.6);part(g,'ball',S({color:0xe8f4ff,roughness:.05,transparent:true,opacity:.3,depthWrite:false}),-5,49,5.5,3.6);part(g,'cone',PL(C.dkgreen),-5,48.6,5.5,1.6,4,1.6);
    for(let k=0;k<6;k++)part(g,'ball',PL(C.white),-5+rr(2),46+rn()*.3,5.5+rr(2),.3);}
  { part(g,'box',PL(C.black),44,44,5.5,5,2,4);part(g,'cyl',GOLD(),44,46.5,5.5,.7,3,.7);part(g,'cyl',GOLD(),44,50,5.5,2.6,4,1.6);part(g,'ball',GOLD(),44,52.6,5.5,1.2);}
  plush(g,'bear',-42,66.9,5.5,1.1);plush(g,'penguin',-28,66.9,5.5,.9);plush(g,'owl',-15,66.9,5.5,.9);row(66.9,-6,14);
  { const p=PL(0xf7a1c4);part(g,'ball',p,27,71,5.5,4,3.4,3.2);part(g,'cyl',p,27,71,8.9,1.2,1,1.2,PI/2);for(const s of [-1,1]){part(g,'cone',p,27+s*2,74,5.5,.9,1.8,.6);
      for(const t of [-1,1])part(g,'cyl',p,27+s*2,68,5.5+t*1.6,.6,2.4,.6);part(g,'ball',PL(C.black),27+s*1.3,72.3,8.3,.35);}}
  plush(g,'frog',42,66.9,5.5,1);}

function build(def){
  WORLD=world;G=new THREE.Group();WORLD.add(G);CL=colliders;dT=distToTrack;sd=20211;MC={};pending=[];anims=[];books=[];bricks=[];studs=[];marbles=[];FLAT=[];T0=0;pre=CL.slice();
  GEO={box:new THREE.BoxGeometry(1,1,1),ball:new THREE.SphereGeometry(1,18,12),cyl:new THREE.CylinderGeometry(1,1,1,16),cone:new THREE.ConeGeometry(1,1,16)};
  FUZ=pic(64,64,c=>{c.fillStyle='#e6e6e6';c.fillRect(0,0,64,64);for(let k=0;k<500;k++){const v=195+Math.floor(rn()*60);c.fillStyle='rgb('+v+','+v+','+v+')';c.fillRect(rn()*64,rn()*64,1+rn()*2,1);}},2,2);
  BOXES=[];for(const pr of def.props||[])if(pr.k==='bed'||pr.k==='desk'){const b=trackBox(pr.a,pr.b,pr.k==='bed'?14:10,pr.grow);b.top=b.y0-.9;b.k=pr.k;BOXES.push(b);}
  const desk=BOXES.find(b=>b.k==='desk');
  // each part on its own: if one goes wrong, the others are still built
  for(const f of [walls,windowSide,ceiling,shelves,teddy,castle,dollhouse,train,rocket,jackBox,beanBag,wardrobe,bookcase,toyChest,lego,nightstand,backpack,
    rockingHorse,spinningTop,dinos,soldiers,raceMat,floorToys,artCorner,music,()=>deskThings(desk),looseBits,finish])
    try{f();}catch(e){console.error('toy room decor: '+(f.name||'desk'),e);}
  // the room is one open space: glue all still decorations into one mesh per material (far fewer draw calls)
  try{mergeStatic(G,new Set(),0);}catch(e){}
}
function frame(dt){
  if(pending.length){for(const o of pending)G.add(o);pending=[];}
  T0+=dt;for(let i=0;i<anims.length;i++)try{anims[i](dt,T0);}catch(e){console.error('toy room decor',e);anims.splice(i--,1);}
}
window.TOYROOM_DECOR={build,frame};
})();
