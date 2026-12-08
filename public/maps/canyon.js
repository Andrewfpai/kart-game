/* Red Rock Canyon: a red desert of mesas and buttes, a 30 m deep slot canyon, a ride up onto a mesa and off its edge,
   and a 3-way split: a cave arch through the rock, a dry riverbed with rolling tumbleweeds, or a jump off a mesa top.
   Pictures: Poly Haven (CC0): red_laterite_soil_stones (ground), cliff_side (red rock), mud_cracked_dry_riverbed_002 (riverbed),
   kloofendal_43d_clear_puresky (sky). Tumbleweed and desert plants are drawn by a script. */
(function(){
const ID='canyon',A=n=>ID+'/'+n;
let CANYON=null;   // things built for this map (tumbleweeds etc.)

// red sandstone: the texture looked up from three sides, with horizontal rock layers and dark 'desert varnish' streaks on cliffs
const rockMats={};
function redRock(scale=.05,tint=0xffffff){const key=scale+'|'+tint;if(rockMats[key])return rockMats[key];
  const m=new THREE.MeshStandardMaterial({map:atex(A('rock_color.jpg')),roughness:.93,color:tint,side:THREE.DoubleSide});
  const U={rS:{value:scale}};
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('void main() {','varying vec3 vWP2;\nvarying vec3 vWN2;\nvoid main() {').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n  vWP2=(modelMatrix*vec4(transformed,1.0)).xyz;vWN2=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','varying vec3 vWP2;\nvarying vec3 vWN2;\nuniform float rS;\nvoid main() {').replace('#include <map_fragment>',`vec3 an=abs(normalize(vWN2));an=pow(an,vec3(4.0));an/=an.x+an.y+an.z;
    vec2 sy=vec2(0.0,sin(vWP2.x*.013)*3.0);   // the rock layers wave a little
    vec4 rk=texture2D(map,(vWP2.zy+sy)*rS)*an.x+texture2D(map,vWP2.xz*rS*1.3)*an.y+texture2D(map,(vWP2.xy+sy)*rS)*an.z;diffuseColor*=mapTexelToLinear(rk);
    float y=vWP2.y+sin(vWP2.x*.021+vWP2.z*.017)*2.5;
    float band=.86+.14*sin(y*.55)+.08*sin(y*1.7+1.3)+.06*sin(y*.17);diffuseColor.rgb*=band;            // rock layers
    float steep=1.0-smoothstep(.35,.7,abs(normalize(vWN2).y));
    float streak=smoothstep(.55,.9,sin(vWP2.x*.31+sin(vWP2.z*.2)*2.0)*.5+.5)*steep*smoothstep(0.0,25.0,vWP2.y);
    diffuseColor.rgb*=1.0-.35*streak;                                                                     // dark desert varnish running down the cliffs
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,.93,.85),1.0-steep);              // flat tops a bit paler (dust)
    diffuseColor.rgb*=mix(.78,1.0,smoothstep(0.0,6.0,vWP2.y));`);};                                       // darker at the foot (shade, damp)
  m.customProgramCacheKey=()=>'canyonrock';return rockMats[key]=m;}

// a mesa / butte / hoodoo: an irregular footprint, a sloping pile of rubble at the foot, near-vertical walls and a flat top
function mesaGeo(R,H,o={}){const seg=o.seg||40,prof=o.prof||[[0,1.32],[.12,1.12],[.22,1.0],[.6,.97],[.94,.95],[1,.92]],pos=[],idx=[],ph=rnd()*9,ph2=rnd()*9,lumps=o.lumps??.22;
  const rad=a=>R*(1+lumps*(.6*Math.sin(a*3+ph)+.3*Math.sin(a*7+ph2)+.15*Math.sin(a*13+ph)));
  for(let j=0;j<prof.length;j++){const [t,s]=prof[j];for(let i=0;i<=seg;i++){const a=i/seg*TAU,r=rad(a)*s*(1+.03*Math.sin(a*19+t*7));pos.push(Math.cos(a)*r,t*H,Math.sin(a)*r);}
    if(j)for(let i=0;i<seg;i++){const p0=(j-1)*(seg+1)+i,p1=j*(seg+1)+i;idx.push(p0,p1,p0+1,p1,p1+1,p0+1);}}
  const c=pos.length/3;pos.push(0,H*(prof[prof.length-1][0]),0);const top=(prof.length-1)*(seg+1);for(let i=0;i<seg;i++)idx.push(top+i,c,top+i+1);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;}

// nearest centre-line sample to a point
function nearI(x,z){let b=0,bd=1e18;for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;}

// a rock embankment under a raised road strip (so a raised road looks like a ramp of rock, not a bridge). strip(i) -> {c, y, hw} or null
function embankment(i0,i1,strip,mat){const pos=[],idx=[];let n=0,prev=null;
  const sect=(i,s)=>{const p=P[i],nn=NR[i],q=s;const at=(o,y)=>[p.x+nn.x*(q.c+o),y,p.z+nn.z*(q.c+o)];const w=q.hw,dy=q.y,sp=2.5+dy*.75+Math.sin(i*.37)*.8;
    return [at(w+.05,dy+.02),at(w+.9,dy-.5),at(w+sp,-.3),at(-w-sp,-.3),at(-w-.9,dy-.5),at(-w-.05,dy+.02)];};
  for(let j=0;;j++){const i=(i0+j)%N;if(j>(i1-i0+N)%N)break;const q=strip(i);
    if(!q||q.y<.25){if(prev){const S=prev;const b=pos.length/3;for(const v of S)pos.push(...v);idx.push(b,b+1,b+2,b,b+2,b+3,b,b+3,b+4,b,b+4,b+5);}prev=null;continue;}   // close the end
    const S=sect(i,q);
    if(!prev){const b=pos.length/3;for(const v of S)pos.push(...v);idx.push(b,b+5,b+4,b,b+4,b+3,b,b+3,b+2,b,b+2,b+1);}   // open start cap
    const b=pos.length/3;for(const v of S)pos.push(...v);
    if(prev){const a=prev.b;for(let k=0;k<5;k++)idx.push(a+k,b+k,a+k+1,b+k,b+k+1,a+k+1);}
    const nx=strip((i+1)%N);const drop=nx&&nx.y<q.y-1;
    if(drop){const b2=pos.length/3;for(const v of S)pos.push(...v);idx.push(b2,b2+1,b2+2,b2,b2+2,b2+3,b2,b2+3,b2+4,b2,b2+4,b2+5);prev=null;continue;}   // a cliff edge: close with a wall
    prev=S;prev.b=b;}
  if(!pos.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;world.add(m);}

// the slot canyon: tall smooth walls of rock on both sides of the road, rising from nothing and falling away again
function slotCanyon(i0,len,mat){for(const side of [1,-1]){const pos=[],idx=[];const L=8;   // points per section: inner wall (bottom..top), plateau, outer wall
  for(let j=0;j<=len;j++){const i=(i0+j)%N,p=P[i],nn=NR[i],t=j/len,rise=sstep(0,.12,t)*sstep(1,.88,t),H=3+31*rise+3*Math.sin(j*.11);
    const s=j*.21+side*3,at=(o,y)=>[p.x+nn.x*side*o,y,p.z+nn.z*side*o];const sect=[];
    for(let k=0;k<=L;k++){const f=k/L,y=-.5+H*f,w=HW+2.4+1.1*Math.sin(f*5.5+s)+.7*Math.sin(f*13+s*1.7)-1.6*f*f+ (1-rise)*6;sect.push(at(w,y));}
    const top=HW+2.4+14+8*rise+4*Math.sin(j*.07+side);sect.push(at(top,H+.4+Math.sin(j*.3)*.5),at(top+3+2*Math.sin(j*.13),-.5));
    for(const v of sect)pos.push(...v);
    if(j){const a=(j-1)*sect.length,b=j*sect.length;for(let k=0;k<sect.length-1;k++){if(side>0)idx.push(a+k,a+k+1,b+k,b+k,a+k+1,b+k+1);else idx.push(a+k,b+k,a+k+1,b+k,b+k+1,a+k+1);}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;world.add(m);}}

// a natural rock tunnel around one fork road (a few holes in the roof let sun beams in)
function rockTunnel(F,r,u0,u1,mat){const pos=[],idx=[],RA=16;let rows=0;const list=[];
  for(let j=Math.round(u0*F.len);j<=Math.round(u1*F.len);j++)list.push((F.a+j)%N);
  list.forEach((i,j)=>{const p=P[i],nn=NR[i],c=OFF[r][i],y=YR[r][i],hw=HWF[i];
    for(const shell of [0,1])for(let k=0;k<=RA;k++){const a=PI*k/RA,nz=1+.1*Math.sin(i*.31+k*1.3)+.06*Math.sin(i*.13-k*.7);
      const R=shell?hw+4.6+1.3*Math.sin(i*.05+k):hw+1.8,top=shell?12+2*Math.sin(i*.07):7.5,w=Math.cos(a)*R*nz,h=Math.sin(a)*top*nz;pos.push(p.x+nn.x*(c+w),y-.4+h,p.z+nn.z*(c+w));}
    if(j){const per=2*(RA+1),a=(j-1)*per,b=j*per,hole=j%14>=6&&j%14<=8&&j>8&&j<list.length-8;
      for(const shell of [0,1])for(let k=0;k<RA;k++){if(hole&&k>=6&&k<=9)continue;const o=shell*(RA+1);if(shell)idx.push(a+o+k,b+o+k,a+o+k+1,b+o+k,b+o+k+1,a+o+k+1);else idx.push(a+o+k,a+o+k+1,b+o+k,b+o+k,a+o+k+1,b+o+k+1);}
      if(hole)for(const k of [6,10]){}}});
  // end caps (the rock face around each opening)
  for(const e of [0,list.length-1]){const base=e*2*(RA+1);for(let k=0;k<RA;k++){const i0=base+k,o0=base+RA+1+k;idx.push(i0,o0,i0+1,o0,o0+1,i0+1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;world.add(m);
  // sun beams through the roof holes
  const beamM=new THREE.MeshBasicMaterial({color:0xffe2b8,transparent:true,opacity:.16,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});beamM.userData.noPipe=true;
  list.forEach((i,j)=>{if(!(j%14===7&&j>8&&j<list.length-8))return;const p=P[i],nn=NR[i],c=OFF[r][i],y=YR[r][i];
    const b=new THREE.Mesh(new THREE.CylinderGeometry(1.6,2.6,9,12,1,true),beamM);b.position.set(p.x+nn.x*c,y+4,p.z+nn.z*c);b.rotation.z=.25;world.add(b);});
  return list;}

// road paint: a double yellow centre line and white edge lines (desert highway style)
function roadLines(){const yel=[],wht=[],o=new THREE.Object3D(),m4=[];
  const put=(arr,x,y,z,h,pitch)=>arr.push([x,y,z,h,pitch]);
  for(let i=0;i<N;i+=2){const i2=(i+2)%N;if(GAP[i]||GAP[(i+1)%N])continue;const fk=FKI[i]>=0,routes=fk?[...Array(RK[i]).keys()]:[-1];
    for(const r of routes){if(fk&&(GR[r][i]||GR[r][i2]))continue;const c=r>=0?OFF[r][i]:0,y=(r>=0?YR[r][i]:P[i].y),y2=(r>=0?YR[r][i2]:P[i2].y);if(Math.abs(y2-y)>1)continue;
      const hw=r>=0?HWF[i]:HW,pitch=-Math.atan2(y2-y,2*SPACING),p=P[i],nn=NR[i],h=HEAD[i];
      for(const s of [-.16,.16])put(yel,p.x+nn.x*(c+s),y+.035,p.z+nn.z*(c+s),h,pitch);
      for(const s of [-(hw-.6),hw-.6])put(wht,p.x+nn.x*(c+s),y+.035,p.z+nn.z*(c+s),h,pitch);}}
  const L=SPACING*2+.05;
  for(const [arr,col] of [[yel,0xd9a21b],[wht,0xe8e6e0]]){const im=new THREE.InstancedMesh(new THREE.BoxGeometry(.13,.02,L),new THREE.MeshStandardMaterial({color:col,roughness:.6}),arr.length);
    arr.forEach(([x,y,z,h,pt],k)=>{o.position.set(x,y,z);o.rotation.set(pt,h,0,'YXZ');o.updateMatrix();im.setMatrixAt(k,o.matrix);});im.receiveShadow=true;im.frustumCulled=false;world.add(im);}}

// desert plants: sagebrush, dry grass, dark shrubs and dead twigs (crossed picture cards)
function desertPlants(count){const tex=atex(A('plants.png')),m=new THREE.MeshStandardMaterial({map:tex,alphaTest:.45,side:THREE.DoubleSide,roughness:.9,color:0xb9ab98});
  m.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:tex,alphaTest:.45});
  const geos=[0,1,2,3].map(cell=>{const parts=[];for(const a of [0,PI/3,2*PI/3]){const g=new THREE.PlaneGeometry(1,1);g.translate(0,.5,0);g.rotateY(a);const uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.5+(cell%2)*.5,uv.getY(i)*.5+(1-Math.floor(cell/2))*.5);const na=g.attributes.normal;for(let i=0;i<na.count;i++)na.setXYZ(i,0,1,0);parts.push(g);}return mergeGeos(parts);});
  const spots=[[],[],[],[]];
  for(let t=0;t<count*6&&spots.flat().length<count;t++){const x=r2(330),z=r2(330),d=distToTrack(x,z);if(d<HW+2.5)continue;if(d>120&&rnd()<.6)continue;
    const cell=rnd()<.42?0:rnd()<.55?1:rnd()<.7?2:3;spots[cell].push([x,z]);}
  const o=new THREE.Object3D();
  spots.forEach((list,cell)=>{if(!list.length)return;const im=new THREE.InstancedMesh(geos[cell],m,list.length);
    list.forEach(([x,z],k)=>{const s=cell===1?.8+rnd()*.9:cell===3?.9+rnd()*.8:.9+rnd()*1.3;o.position.set(x,-.05,z);o.rotation.set(0,rnd()*TAU,0);o.scale.set(s*1.5,s*(cell===1?1.1:.9),s*1.5);o.updateMatrix();im.setMatrixAt(k,o.matrix);});
    im.castShadow=gfxLevel()!=='vlow';im.receiveShadow=true;im.frustumCulled=false;world.add(im);});}

// a tumbleweed: three crossed twig pictures (it looks like a ball from every side)
function tumbleGeo(){const parts=[];for(const [ax,ay] of [[0,0],[0,PI/2],[PI/2,0]]){const g=new THREE.PlaneGeometry(2,2);g.rotateX(ax);g.rotateY(ay);parts.push(g);}return mergeGeos(parts);}

// an old windmill water pump with a turning wheel, and a wooden water tower
function windmill(x,z){const g=new THREE.Group();g.position.set(x,0,z);world.add(g);const steel=new THREE.MeshStandardMaterial({color:0x8a8f96,roughness:.5,metalness:.7});
  for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const l=new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,12.5,6),steel);l.position.set(sx*1.1,6,sz*1.1);l.rotation.set(sz*.09,0,-sx*.09);l.castShadow=true;g.add(l);}
  const head=new THREE.Group();head.position.set(0,12.4,0);g.add(head);const rotor=new THREE.Group();rotor.position.z=.6;head.add(rotor);
  const blade=new THREE.MeshStandardMaterial({color:0xb8bcc2,roughness:.45,metalness:.6,side:THREE.DoubleSide});
  for(let k=0;k<18;k++){const b=new THREE.Mesh(new THREE.PlaneGeometry(.45,1.6),blade);const a=k/18*TAU;b.position.set(Math.cos(a)*1.4,Math.sin(a)*1.4,0);b.rotation.set(0,.35,a-PI/2);rotor.add(b);}
  const ring=new THREE.Mesh(new THREE.TorusGeometry(2.2,.05,6,40),steel);rotor.add(ring);
  const tail=new THREE.Mesh(new THREE.BoxGeometry(.05,1.2,2.4),blade);tail.position.set(0,0,-2);head.add(tail);
  ANIMS.push(dt=>{rotor.rotation.z+=dt*2.2;});colliders.push({x,z,r:1.6});}
function waterTower(x,z){const wood=new THREE.MeshStandardMaterial({map:atex('j_planks_color.jpg',{rep:[3,2]}),color:0xc9a98a,roughness:.9}),g=new THREE.Group();g.position.set(x,0,z);world.add(g);
  for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const l=new THREE.Mesh(new THREE.BoxGeometry(.35,7,.35),wood);l.position.set(sx*2,3.5,sz*2);l.castShadow=true;g.add(l);}
  const tank=new THREE.Mesh(new THREE.CylinderGeometry(2.8,2.8,3.6,24),wood);tank.position.y=8.8;tank.castShadow=true;g.add(tank);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(3.1,1.6,24),new THREE.MeshStandardMaterial({color:0x6b5a4a,roughness:.8}));roof.position.y=11.4;g.add(roof);
  const band=new THREE.MeshStandardMaterial({color:0x3a3632,roughness:.5,metalness:.6});for(const y of [7.6,8.8,10]){const b=new THREE.Mesh(new THREE.TorusGeometry(2.83,.06,6,32),band);b.rotation.x=PI/2;b.position.y=y;g.add(b);}
  colliders.push({x,z,r:3});}

KART_MAPS.push({id:ID,name:'Red Rock Canyon',tag:'Desert',seed:419,
  desc:'Red rock desert: blast through a 30 m deep slot canyon, drive off a mesa, and pick a cave arch, a dry riverbed or a mesa jump.',
  ctrl:[[-120,-150],[-30,-155],[60,-150],[125,-132],[158,-95],[165,-45],[150,0],[128,40],[138,85],[150,122],[120,158],[60,160],[20,140],[-20,152],[-60,135],[-105,150],[-145,125],[-160,80],[-163,25],[-162,-30],[-158,-85],[-148,-125]],
  height:[[[150,0],0],[[128,40],0],[[138,85],9,'lin'],[[148,110],9],[{p:[148,110],d:1},0]],
  forks:[{a:[-155,100],b:[-158,-90],hw:5.5,split:68,merge:62,routes:[
      {name:'Cave arch',off:19,cave:[.36,.6]},
      {name:'Dry riverbed',off:0,weight:1},
      {name:'Mesa jump',off:-19,h:[[.25,0],[.5,9,'lin'],[.6,9],[.6005,0]],jumps:[{u:.6,rise:2,ramp:12,len:20}]}]}],
  sky:0x9cc6ec,hemi:[0xfff2e0,0x8a5a3a],sun:0xfff1d6,ground:['#b5563a','#a94e34'],asphalt:'#4a4a4e',roof:0xc0392b,
  scenery:{kind:'none'},back:{kind:'none'},noKerbs:true,
  song:[116,9,0],
  real:{sky:A('sky'),sun:[.591,.683,.43],fog:0xd8b8a0,fogFar:1150,exp:1.45,light:[.65,2.1],sunC:0xfff0dc,hemiG:0x9a5a3e,bloom:.35,
    ground:{tex:A('ground'),rep:340,color:0xe6d6cc,rough:.97},road:'asphalt',scenery:'none'},

  build(def){
    CAVES=[];const L=gfxLevel(),rock=redRock(.045),rockFar=redRock(.012),near=redRock(.07);
    // the raised parts of the main road (the mesa ledge) become red rock instead of concrete
    const conc=concreteM();world.traverse(o=>{if(o.material===conc)o.material=near;});
    embankment(0,N-1,i=>FKI[i]<0&&P[i].y>.25&&!GAP[i]?{c:0,y:P[i].y,hw:HW}:null,near);
    // the mesa the main road climbs onto (east side), with its cliff edge where you drive off
    {let id=nearI(148,110);for(let q=0;q<40;q++){const j=(id+q)%N;if(P[(j+1)%N].y<P[j].y-1){id=j;break;}}   // the cliff edge
      const i=(id-Math.round(9/SPACING)+N)%N,p=P[i],nn=NR[i],side=Math.sign((p.x-0)*nn.x+(p.z-0)*nn.z)||1;   // outward = away from the centre of the map
      const g=mesaGeo(13,8.9,{prof:[[0,1.18],[.1,1.04],[.2,1],[.96,.98],[1,.96]],lumps:.12}),m=new THREE.Mesh(g,rock);m.position.set(p.x+nn.x*side*25,0,p.z+nn.z*side*25);m.castShadow=m.receiveShadow=true;world.add(m);}
    // the slot canyon on the north side
    slotCanyon(nearI(108,160),Math.round(205/SPACING),rock);
    // the 3-way split: a rock tunnel round the left road, a riverbed in the middle, a mesa under the right road
    const F=FORKS[0];
    if(F){const list=rockTunnel(F,0,.36,.6,near);CAVES.push({F,r:0,i0:list[0],i1:list[list.length-1]});
      embankment(F.a,(F.a+F.len)%N,i=>FKI[i]===0&&!GR[2][i]&&YR[2][i]>.25?{c:OFF[2][i],y:YR[2][i],hw:HWF[i]}:null,near);
      const im=(F.a+Math.round(.54*F.len))%N,p=P[im],nn=NR[im];   // the mesa top the right road runs over (and jumps off)
      const mg=mesaGeo(13,8.9,{prof:[[0,1.15],[.1,1.03],[.2,1],[.96,.98],[1,.96]],lumps:.12}),mm=new THREE.Mesh(mg,rock);mm.position.set(p.x+nn.x*(OFF[2][im]-25),0,p.z+nn.z*(OFF[2][im]-25));mm.castShadow=mm.receiveShadow=true;world.add(mm);
      // the dry riverbed: cracked mud wider than the road, with pebbles and dead logs
      const bedM=new THREE.MeshStandardMaterial({map:atex(A('bed_color.jpg'),{rep:[1,1]}),normalMap:atex(A('bed_normal.jpg'),{rep:[1,1],srgb:false}),roughness:.95,color:0xb88a70,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      const pos=[],uv=[],idx=[];for(let j=0;j<=F.len;j++){const i=(F.a+j)%N,p2=P[i],n2=NR[i],c=OFF[1][i],w=Math.min(16,(HWF[i]+2)+10*sstep(.1,.3,j/F.len)*sstep(.9,.7,j/F.len));
        for(const s of [1,-1])pos.push(p2.x+n2.x*(c+s*w),.012,p2.z+n2.z*(c+s*w));uv.push(0,j*SPACING/9,w*2/9,j*SPACING/9);if(j){const a=(j-1)*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}}
      const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));bg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));bg.setIndex(idx);bg.computeVertexNormals();
      const bed=new THREE.Mesh(bg,bedM);bed.receiveShadow=true;world.add(bed);}
    // big mesas and buttes all around the horizon (Monument Valley style), smaller buttes and hoodoos nearer
    for(let k=0;k<14;k++){const a=k/14*TAU+r2(.18),r=380+rnd()*320,R=40+rnd()*70,H=60+rnd()*90,m=new THREE.Mesh(mesaGeo(R,H,{seg:48}),rockFar);m.position.set(Math.cos(a)*r,-1,Math.sin(a)*r);m.rotation.y=rnd()*TAU;world.add(m);}
    for(let k=0;k<10;k++){const a=rnd()*TAU,r=230+rnd()*120,x=Math.cos(a)*r,z=Math.sin(a)*r;if(distToTrack(x,z)<60)continue;const R=10+rnd()*16,H=35+rnd()*45,tall=rnd()<.5;
      const m=new THREE.Mesh(mesaGeo(R,H,tall?{prof:[[0,1.5],[.15,1.15],[.25,.95],[.9,.85],[1,.82]]}:{}),rock);m.position.set(x,-1,z);m.rotation.y=rnd()*TAU;m.castShadow=true;world.add(m);}
    {let made=0;for(let t=0;t<400&&made<5;t++){const x=r2(110),z=r2(100);if(distToTrack(x,z)<40)continue;made++;const R=12+rnd()*10,H=22+rnd()*20;   // buttes in the middle of the track
      const m=new THREE.Mesh(mesaGeo(R,H,{prof:[[0,1.45],[.16,1.12],[.26,1.0],[.92,.94],[1,.9]]}),rock);m.position.set(x,-.5,z);m.rotation.y=rnd()*TAU;m.castShadow=m.receiveShadow=true;world.add(m);colliders.push({x,z,r:R*1.3});}}
    {let made=0;for(let t=0;t<600&&made<18;t++){const x=r2(200),z=r2(200),d=distToTrack(x,z);if(d<HW+10||d>90)continue;made++;   // hoodoos: thin spires with a cap rock
      const H=7+rnd()*12,R=1.3+rnd()*1.6,m=new THREE.Mesh(mesaGeo(R,H,{seg:16,lumps:.3,prof:[[0,1.9],[.15,1.2],[.4,.9],[.6,.7],[.8,.85],[.86,1.4],[1,1.25]]}),near);m.position.set(x,-.3,z);m.castShadow=true;world.add(m);colliders.push({x,z,r:R*1.5});}}
    // boulders and rock rubble
    {const rocks=[];for(let t=0;t<900&&rocks.length<(L==='vlow'?70:130);t++){const x=r2(260),z=r2(260),d=distToTrack(x,z);if(d<HW+3)continue;const s=.4+Math.pow(rnd(),2)*3.2;rocks.push([x,s*.3,z,rnd()*TAU,s]);if(d<40&&s>1)colliders.push({x,z,r:s*.9});}
      const geo=lumpy(new THREE.DodecahedronGeometry(1,2),.18,1.6),im=new THREE.InstancedMesh(geo,near,rocks.length),o=new THREE.Object3D();
      rocks.forEach(([x,y,z,a,s],k)=>{o.position.set(x,y,z);o.rotation.set(rnd()*.4,a,rnd()*.4);o.scale.set(s*1.3,s*.75,s);o.updateMatrix();im.setMatrixAt(k,o.matrix);});im.castShadow=im.receiveShadow=true;im.frustumCulled=false;world.add(im);}
    // a natural rock arch over the start straight
    {const i=nearI(40,-151),p=P[i],nn=NR[i],pts=[];for(let k=0;k<=24;k++){const a=k/24*PI,w=Math.cos(a)*(HW+7),h=Math.sin(a)*15;pts.push(V(nn.x*w,h+1+Math.sin(k*.9)*.5,nn.z*w));}
      const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),60,3.4,16,false),pa=g.attributes.position,v=V(0,0,0);   // rough the arch up a little (in its own space)
      for(let q=0;q<pa.count;q++){v.fromBufferAttribute(pa,q);const f=.55*Math.sin(v.x*.7+v.y*1.1)+.4*Math.sin(v.z*.9-v.y*.6)+.25*Math.sin(v.y*2.3);pa.setXYZ(q,v.x+f*.6,v.y+f*.5,v.z+f*.6);}g.computeVertexNormals();
      const m=new THREE.Mesh(g,near);m.position.set(p.x,0,p.z);m.castShadow=m.receiveShadow=true;world.add(m);
      for(const s of [1,-1]){const b=new THREE.Mesh(mesaGeo(5.5,4,{seg:20}),near);b.position.set(p.x+nn.x*s*(HW+7),-.5,p.z+nn.z*s*(HW+7));world.add(b);colliders.push({x:b.position.x,z:b.position.z,r:4.5});}}
    // junipers (small dark trees) and desert plants
    {const M=realMats(),leaf=M.leaves.clone();leaf.color.setHex(0x6f7d5a);const bark=M.bark.clone();bark.color.setHex(0x8a7a6a);const shapes=[treeShape(.55),treeShape(.6)],spots=[[],[]];
      for(let t=0;t<800&&spots[0].length+spots[1].length<46;t++){const x=r2(230),z=r2(230),d=distToTrack(x,z);if(d<HW+6||d>140)continue;spots[t%2].push([x,z,.55+rnd()*.35,rnd()*TAU]);if(d<40)colliders.push({x,z,r:.5});}
      plantTrees(shapes,spots,{bark,leaf});}
    desertPlants(L==='vlow'?700:L==='low'?1100:1700);
    windmill(-58,-126);waterTower(-84,-128);
    roadLines();
    // tumbleweeds: some just roll across the desert in the wind; on the riverbed they roll back and forth across the road
    const tw=atex(A('tumbleweed.png')),twM=new THREE.MeshStandardMaterial({map:tw,alphaTest:.4,side:THREE.DoubleSide,roughness:.9,color:0xe8d8c0});
    twM.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:tw,alphaTest:.4});
    const tg=tumbleGeo(),free=[],hz=[];
    for(let k=0;k<14;k++){const m=new THREE.Mesh(tg,twM);m.castShadow=true;const s=.6+rnd()*.5;m.scale.setScalar(s);m.position.set(r2(220),s,r2(220));world.add(m);free.push({m,s,v:4+rnd()*5,ph:rnd()*9});}
    if(F)for(let k=0;k<5;k++){const m=new THREE.Mesh(tg,twM);m.castShadow=true;m.scale.setScalar(1.15);world.add(m);hz.push({m,j:Math.round((.3+k*.08)*F.len),period:3.2+k*.55,ph:k*1.7,r:1.15});}
    CANYON={free,hz,F};},

  frame(dt){if(!CANYON)return;const C=CANYON,t=performance.now()/1000;
    for(const w of C.free){w.m.position.x+=w.v*dt;w.m.position.z+=Math.sin(t*.4+w.ph)*dt*1.5;w.m.rotation.z-=w.v*dt/w.s;w.m.position.y=w.s+Math.abs(Math.sin(t*2.2+w.ph))*.6*w.s;
      if(w.m.position.x>240)w.m.position.x=-240;}
    const F=C.F;if(!F||currentMap.id!==ID)return;const live=state==='race';
    for(const h of C.hz){const i=(F.a+h.j)%N,a=Math.sin(TAU*((live?raceT:t)+h.ph)/h.period),lat=OFF[1][i]+a*(HWF[i]+5),p=P[i],nn=NR[i];
      h.m.position.set(p.x+nn.x*lat,YR[1][i]+h.r+Math.abs(Math.sin(t*3+h.ph))*.5,p.z+nn.z*lat);h.m.rotation.set(0,HEAD[i],0);h.m.rotateZ(-lat/h.r);
      if(live)for(const k of karts){if(!k.mine||k.gone||k.rail||k.air)continue;const dx=k.pos.x-h.m.position.x,dz=k.pos.z-h.m.position.z;
        if(dx*dx+dz*dz<(h.r+1.1)**2&&Math.abs(k.pos.y-YR[1][i])<3&&!(k.twCool>raceT)){k.twCool=raceT+1.2;k.speed*=.62;k.air=true;k.vy=4.5;
          if(k===player){flash('Tumbleweed!','gold');sfx.thud&&sfx.thud(.2);}}}}}
});
})();
