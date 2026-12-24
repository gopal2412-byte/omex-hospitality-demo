// The hotel in 3D, drawn with three.js (three.min.js, loaded in index.html). Room colours follow the room board. Floor layout from hotelmap.js in the pilot app: 117 rooms, 4 floors, around the atrium.
// Matched to the 3D model Gopal signed off on 12/01/2026 (notes/hotel-facts.md, guest-experience/bld.js):
// always seen from the front entrance (-z side), front desk end on the left (+x), pool end on the right (-x).
// Front row x04 to x18 is -z, far row x22 to x35 is +z. Floors and roof turn to glass in place, nothing lifts off.
const TOP=[18,17,16,15,14,12,11,10,9,8,7,6,5,4],LIFT=9;
const F1=[110,111,112,114,115,116,117,119,120,121,124,125,126,127,129,130,131],ACC=[110,111,112,114,115,116,125,126,127,129],K1=[119,120,121,220,305,306,419,420,421];
const ROOMS=[];
for(let f=1;f<5;f++)for(let n=1;n<36;n++){const no=f*100+n;
 if(f===1?!F1.includes(no):(n===13||(f===2&&(n===6||n===7))))continue;
 const side=n<4?'desk':n<19?'top':n<22?'pool':'bottom',col=side==='top'?TOP.indexOf(n):side==='bottom'?n-22:side==='desk'?14:-1,s=String(no);
 ROOMS.push({no:s,f,n,side,col,far:Math.abs(col-LIFT),acc:ACC.includes(no),bed:K1.includes(no)||[110,125,126,127,129,130,131].includes(no)||(n>=22&&f>1)?'king':'queens',whirl:(f>1&&n>25)||no===130||no===131,rollin:no===114||no===115,st:'unknown'});}
const roomOf=no=>ROOMS.find(r=>r.no===String(no));

class Hotel{
 constructor(canvas,pins){
  this.cv=canvas;this.pins=pins;this.ok=false;this.calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{this.r=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});}catch{return;}
  this.ok=true;const r=this.r;r.outputEncoding=THREE.sRGBEncoding;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.1;
  r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;
  this.scene=new THREE.Scene();this.scene.environment=this.studio();this.scene.fog=new THREE.Fog(0x08090b,120,260);
  this.cam=new THREE.PerspectiveCamera(32,1,.1,300);
  this.scene.add(new THREE.HemisphereLight(0xdfe8f2,0x0a0b0e,.13));
  const k=this.key=new THREE.DirectionalLight(0xffffff,1.5);k.position.set(16,30,20);k.castShadow=true;k.shadow.mapSize.set(1024,1024);
  Object.assign(k.shadow.camera,{left:-26,right:26,top:20,bottom:-20,near:1,far:80});k.shadow.bias=-.0008;this.scene.add(k);
  this.spot=new THREE.PointLight(0xffffff,0,12,2);this.scene.add(this.spot);
  this.c={th:Math.PI-.9,ph:1.15,d:120,x:0,y:3,z:0};this.t={th:Math.PI-.36,ph:.5,d:54,x:0,y:2.5,z:0};this.off=[0,0];
  this.hi=new Map();this.pinList=[];this.inner=null;this.inside=false;this.hot=0;this.path=null;this.ring=null;
  this.raf=0;this.last=0;this.tick=this.tick.bind(this);this.glow=this.tex();this.build();
  // the two lamps of the room are always in the scene, so the number of lights never changes and no shader is built twice
  this.lampL=[-3.05,1.25].map(x=>{const l=new THREE.PointLight(0xffdfb0,.1,7,2);l.position.set(x,-58.3,-3.1);this.scene.add(l);return l;});this.ready=false;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.ok=false;});
 }
 studio(){const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d'),l=g.createLinearGradient(0,0,0,128);
  l.addColorStop(0,'#aeb8c4');l.addColorStop(.42,'#3b424b');l.addColorStop(.55,'#15181c');l.addColorStop(1,'#050607');g.fillStyle=l;g.fillRect(0,0,256,128);
  g.fillStyle='#fff';g.fillRect(30,22,46,16);g.fillRect(150,14,70,10);const t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;t.encoding=THREE.sRGBEncoding;
  const p=new THREE.PMREMGenerator(this.r),e=p.fromEquirectangular(t).texture;p.dispose();return e;}
 tex(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),l=g.createRadialGradient(32,32,0,32,32,32);l.addColorStop(0,'rgba(255,255,255,1)');l.addColorStop(.3,'rgba(255,255,255,.35)');l.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=l;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);}
 mat(o){return new THREE.MeshStandardMaterial(Object.assign({color:0x2a3038,metalness:.6,roughness:.38,envMapIntensity:.75},o));}
 box(w,h,d,m,x=0,y=0,z=0,p){const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.castShadow=b.receiveShadow=true;p&&p.add(b);return b;}
 // the outside, from Gopal's photos and Google Earth top view: green roof straight to both ends with 3 gables a side, lobby wing with cupola,
 // canopy front left, three flags on its right, conference wing on the left end, low annexes at the pool end
 outside(){const g=this.ext=new THREE.Group();g.userData={y:0,up:0,op:1,tup:0,top:1,m:[]};this.root.add(g);this.fl.push(g);
  const M=o=>{const m=this.mat(Object.assign({metalness:.25,roughness:.55,side:THREE.DoubleSide,flatShading:true},o));g.userData.m.push(m);return m;};
  const roof=M({color:0x2a3823}),green=M({color:0x0b3a2c}),wall=M({color:0x8d959e}),pil=M({color:0xd5dbe1}),sky=M({color:0xf4f6f8,emissive:0xffffff,emissiveIntensity:.35}),glass=M({color:0x0c1014,metalness:.8,roughness:.15,emissive:0xfff1d6,emissiveIntensity:.55});
  const lines=new THREE.LineBasicMaterial({color:0x9aa7b3,transparent:true,opacity:.34});
  const tri=(v,m)=>{const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute(v.flat(),3));b.computeVertexNormals();const o=new THREE.Mesh(b,m);o.castShadow=true;g.add(o);return o;};
  const quad=(a,b,c,d)=>[a,b,c,a,c,d];
  // hip roof: x, z half sizes, ridge half length, base and top height
  const hip=(cx,cz,w,d,r,y,h,m,edge)=>{const A=[cx-w,y,cz-d],B=[cx+w,y,cz-d],C=[cx+w,y,cz+d],D=[cx-w,y,cz+d],P=[cx-r,y+h,cz],Q=[cx+r,y+h,cz];const o=tri([...quad(A,B,Q,P),...quad(C,D,P,Q),B,C,Q,D,A,P],m);if(edge)g.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry,8),lines));return o;};
  hip(0,0,17.7,8.5,17.7,7.36,3.3,roof,true);for(const x of[-17.2,17.2])tri([[x,7.3,-8.2],[x,7.3,8.2],[x,10.5,0]],wall);
  // seams on the roof
  const seam=M({color:0x36462c});for(let x=-17;x<=17;x+=1)for(const s of[-1,1]){const b=this.box(.05,.05,9,seam,x,9.05,s*4.25,g);b.rotation.x=s*Math.atan(3.3/8.5);b.castShadow=false;}
  // three gabled bays on each long side, over two rooms each
  for(const s of[-1,1])for(const x of[10,2,-8]){const z=s*8.55,y=7.3,q=s*3.4;tri([[x-2.2,y,z],[x+2.2,y,z],[x,y+1.75,z]],wall);tri([...quad([x-2.35,y,z+s*.1],[x,y+1.9,z+s*.1],[x,y+1.9,q],[x-2.35,y,q*2.45]),...quad([x+2.35,y,z+s*.1],[x,y+1.9,z+s*.1],[x,y+1.9,q],[x+2.35,y,q*2.45])],green);for(const e of[-2,2])this.box(.3,7.4,.75,pil,x+e,3.65,s*8.05,g);}
  for(const x of[-10,-5.8,1,4.8,9.5])for(const s of[-1,1])for(const e of[-.45,.45]){const b=this.box(.62,.14,.75,sky,x+e,10.02,s*1.9,g);b.rotation.x=s*Math.atan(3.3/8.5);b.castShadow=false;}
  // lobby wing: waiting area on the left of the doors, bar side on the right
  this.box(7.4,1.5,2.7,wall,8.4,.75,-9.2,g);this.box(1.9,1.15,.06,glass,8.2,.62,-10.58,g);for(const x of[5.7,10.9])this.box(1.3,.8,.06,glass,x,.8,-10.58,g);hip(8.4,-9.3,4.1,1.9,2.4,1.5,.7,green);hip(8.2,-9.3,1.5,1.5,.05,2.5,1,green);this.box(2.2,.9,2.2,wall,8.2,2.1,-9.3,g);
  // canopy
  for(const x of[6.6,9.8])for(const z of[-12.2,-15.6])this.box(.24,1.7,.24,pil,x,.85,z,g);tri([...quad([6,1.7,-11],[8.2,2.9,-11],[8.2,2.9,-16.2],[6,1.7,-16.2]),...quad([10.4,1.7,-11],[8.2,2.9,-11],[8.2,2.9,-16.2],[10.4,1.7,-16.2])],green);tri([[6,1.7,-16.1],[10.4,1.7,-16.1],[8.2,2.85,-16.1]],wall);
  for(const x of[3.6,2.7,1.8]){this.box(.06,3.6,.06,pil,x,1.8,-14.4,g);this.box(.72,.44,.03,wall,x-.38,3.3,-14.4,g);}
  this.box(3,1.5,8.4,wall,18.7,.75,0,g);hip(18.7,0,1.8,4.6,.1,1.5,.9,roof);for(const z of[-4.9,4.9]){this.box(2.6,1.3,4.4,wall,-18.5,.65,z,g);hip(-18.5,z,1.5,2.4,.1,1.3,.7,roof);}
  const line=new THREE.MeshBasicMaterial({color:0x3a414b});for(let i=0;i<12;i++){const p=new THREE.Mesh(new THREE.PlaneGeometry(.07,2.6),line);p.rotation.x=-Math.PI/2;p.position.set(-1-i*1.45,-.14,-17);this.root.add(p);}}
 at(r){const y=(r.f-1)*1.9+.8;if(r.side==='top')return[(r.col-6.5)*2,y,-6.1,0,0,-1];if(r.side==='bottom')return[(r.col-6.5)*2,y,6.1,0,0,1];
  return r.side==='desk'?[15.5,y,(2-r.n)*2.35,1,0,0]:[-15.5,y,(r.n-20)*2.35,-1,0,0];}
 build(){
  const S=new THREE.Shape(),w=.93,h=.72,q=.07;S.moveTo(-w+q,-h);S.lineTo(w-q,-h);S.quadraticCurveTo(w,-h,w,-h+q);S.lineTo(w,h-q);S.quadraticCurveTo(w,h,w-q,h);S.lineTo(-w+q,h);S.quadraticCurveTo(-w,h,-w,h-q);S.lineTo(-w,-h+q);S.quadraticCurveTo(-w,-h,-w+q,-h);
  const geo=new THREE.ExtrudeGeometry(S,{depth:3,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:1,curveSegments:2});geo.translate(0,0,-1.5);
  const win=new THREE.PlaneGeometry(1.1,.82),door=new THREE.PlaneGeometry(.5,1.05);
  this.root=new THREE.Group();this.scene.add(this.root);this.fl=[];
  const ground=new THREE.Mesh(new THREE.CircleGeometry(60,48),this.mat({color:0x07080a,metalness:.35,roughness:.55,envMapIntensity:.12}));ground.rotation.x=-Math.PI/2;ground.position.y=-.16;ground.receiveShadow=true;this.root.add(ground);
  for(let f=1;f<5;f++){const g=new THREE.Group();g.position.y=(f-1)*1.9;g.userData={y:g.position.y,up:0,op:1,tup:0,top:1,m:[]};this.root.add(g);this.fl.push(g);
   const M=o=>{const m=this.mat(o);g.userData.m.push(m);return m;},slab=M({color:0x23282f,roughness:.45,envMapIntensity:.5});
   // the floor is a ring around the open atrium
   if(f===1)this.box(34.4,.14,15.6,slab,0,-.07,0,g);else{for(const z of[-5.2,5.2])this.box(34.4,.14,5.2,slab,0,-.07,z,g);for(const x of[-15.4,15.4])this.box(3.6,.14,5.2,slab,x,-.07,0,g);
    const rail=M({color:0xcfd6de,metalness:.9,roughness:.2});for(const z of[-2.62,2.62])this.box(27.2,.05,.05,rail,0,.5,z,g);for(const x of[-13.6,13.6])this.box(.05,.05,5.24,rail,x,.5,0,g);}
   // every space that is not a guest room: corners, stairs, bar, conference, laundry, maintenance. Entrance stays open.
   const plain=M({color:0x20252c,roughness:.6});(this.plain=this.plain||[]).push(plain);const has=n=>ROOMS.some(r=>r.f===f&&r.n===n);
   for(const[sx,z]of[[TOP,-6.1],[Array.from({length:14},(_,k)=>22+k),6.1]])sx.forEach((n,k)=>{if(!has(n)&&!(f===1&&z<0&&(k===10||k===11)))this.box(1.96,1.5,3.04,plain,(k-6.5)*2,.8,z,g);});
   for(const x of[-15.5,15.5])for(const z of[-6.1,6.1])this.box(3,1.5,3.04,plain,x,.8,z,g);
   for(const r of ROOMS.filter(r=>r.f===f)){const[x,,z,nx,,nz]=this.at(r),m=M({}),b=new THREE.Mesh(geo,m);b.castShadow=b.receiveShadow=true;const o=new THREE.Group();o.position.set(x,.8,z);o.rotation.y=nx?nx*Math.PI/2:nz>0?0:Math.PI;o.add(b);b.userData.no=r.no;
    const wm=new THREE.MeshStandardMaterial({color:0x07090b,metalness:.8,roughness:.15,emissive:0xfff1d6,emissiveIntensity:0});g.userData.m.push(wm);const wi=new THREE.Mesh(win,wm);wi.position.set(0,.05,1.542);wi.userData.no=r.no;o.add(wi);
    const dm=M({color:0x12151a,roughness:.6}),d=new THREE.Mesh(door,dm);d.position.set(-.35,-.18,-1.542);d.rotation.y=Math.PI;o.add(d);g.add(o);
    Object.assign(r,{o,m,wm,dm,col3:new THREE.Color(0x2a3038),e:0,te:0,rt:new THREE.Color()});}
   if(f===1){const pool=new THREE.Mesh(new THREE.PlaneGeometry(6.4,2.9),new THREE.MeshStandardMaterial({color:0x2f6e86,metalness:.1,roughness:.05,emissive:0x1b5a74,emissiveIntensity:.55}));pool.rotation.x=-Math.PI/2;pool.position.set(-9.6,.03,0);g.add(pool);
    const rim=M({color:0xd5dbe2,roughness:.3});for(const z of[-1.5,1.5])this.box(6.6,.08,.1,rim,-9.6,.04,z,g);for(const x of[-12.9,-6.3])this.box(.1,.08,3.1,rim,x,.04,0,g);
    const dark=M({color:0x4a515b}),top=M({color:0xe4e8ec,roughness:.2});for(let i=0;i<4;i++)for(const z of[-1.1,.9]){const t=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.05,20),top);t.position.set(-4.6+i*1.7,.42,z);t.castShadow=true;g.add(t);this.box(.07,.4,.07,dark,-4.6+i*1.7,.2,z,g);}
    this.box(3.2,.62,.7,dark,9.4,.31,1.5,g);this.box(3.4,.06,.86,top,9.4,.65,1.5,g);this.desk=[8.4,.5,0];
   }
  }
  this.outside();
  this.lift=[(LIFT-6.5)*2+.9,0];const gl=new THREE.MeshStandardMaterial({color:0xbfd0de,metalness:.3,roughness:.05,transparent:true,opacity:.14});this.cabs=[];
  for(const z of[-.62,.62]){this.box(1.1,7.6,1.1,gl,this.lift[0],3.8,z,this.root).castShadow=false;const c=this.box(.9,1.2,.9,this.mat({color:0xf4f6f8,emissive:0xffffff,emissiveIntensity:.12}),this.lift[0],.65,z,this.root);this.cabs.push(c);}
  this.halo=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glow,transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,opacity:0}));this.halo.scale.set(9,9,1);this.scene.add(this.halo);
  this.ring=new THREE.Mesh(new THREE.RingGeometry(.94,1,64),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,side:THREE.DoubleSide,depthTest:false}));this.scene.add(this.ring);
  this.paint(true);}
 // floors above f turn to glass in place, with the roof; f=0 is the whole hotel, solid
 glass(f){this.shown=f;for(const m of this.plain)m.color.set(f?0x20252c:0x7d858e);this.paint();for(const g of this.fl){const i=this.fl.indexOf(g);g.userData.top=g===this.ext?(f?.035:1):f&&i+1>f?(f<2?.05:.07):1;}}
 // colours follow the room status; hi overrides them: red, white
 paint(now){for(const r of ROOMS){const h=this.hi.get(r.no);r.rt.set(h==='red'?0xff4a50:h==='white'?0xf4f6f8:h==='way'?0x8f99a5:this.shown===0?0x7d858e:this.dim?0x262c34:{ready:0xc4ccd5,check:0x6b747f,ooo:0x14171b,cleaning:0x6b747f,dirty:0x2a3038}[r.st]??0x2a3038);
   if(this.lit!=null){r.rt.set(r.f<=this.lit?0x7d858e:0x2a2f36);r.te=r.f<=this.lit?1.9:0;}else r.te=h==='red'?.2:h==='way'?.9:h?1.6:this.dim?0:r.st==='ready'?.95:r.st==='cleaning'?.4:0;if(now){r.col3.copy(r.rt);r.e=r.te;r.m.color.copy(r.rt);r.wm.emissiveIntensity=r.e;}
   r.m.emissive.set(h==='red'?0xff2a32:0);r.m.emissiveIntensity=h==='red'?.55:0;}this.wake();}
 light(map,dim){this.hi=new Map(map);this.dim=dim;this.paint();}
 overview(f=0){this.exitRoom();this.focus=null;Object.assign(this.t,{th:Math.PI-(this.nar?.5:.36),ph:f?.62:.42,d:this.nar?140:72,x:this.nar?.8:0,y:this.nar&&!f?8:3.4,z:-2.5});this.glass(f);this.halo.material.opacity=0;this.spot.intensity=0;this.wake(8);}
 // the opening: n floors lit (0 to 4); -1 ends it
 opening(n){this.rest=false;if(n<0){this.lit=null;this.r.toneMappingExposure=1.1;return this.paint();}
  if(!n){this.exitRoom();this.clearWay();this.light([],false);Object.assign(this.c,{th:Math.PI-1.15,ph:.1,d:this.nar?92:50,x:0,y:5,z:-2});this.overview();for(const g of this.fl)g.userData.op=1;this.expo=.12;}this.lit=n;this.paint();this.wake(6);}
 // fly to a room, a floor, or a spot; the floors above lift away
 fly(k,red){this.exitRoom();let p,f,th;
  if(k==='desk'){p=[9.4,.6,1.4];f=1;th=-.2;}else if(k==='laundry'){p=[-15.5,.9,6.1];f=1;th=.35;}else if(k==='maint'){p=[-15.5,.9,-6.1];f=1;th=.3;}else if(k==='rest'){p=[-2,.6,0];f=1;th=.15;}else{const r=roomOf(k),a=this.at(r);p=a;f=r.f;th=a[3]>0?-.62:a[3]<0?.62:a[0]>0?.3:-.3;}
  this.focus={p:new THREE.Vector3(p[0],p[1],p[2]),red,f};th+=Math.PI;
  Object.assign(this.t,{th,ph:p[2]>1?.62:.42,d:this.nar?46:34,x:p[0]*(this.nar?.86:.72),y:p[1]*.8+.4,z:p[2]*(this.nar&&p[2]>1?1.25:.5)});
  this.glass(f);
  this.halo.position.copy(this.focus.p);this.halo.material.color.set(red?0xff4a50:0xffffff);this.spot.color.set(red?0xff4a50:0xffffff);this.wake(7);}
 ripple(){if(!this.focus)return;this.rp=0;this.ring.position.copy(this.focus.p);this.wake(3);}
 clearWay(){if(this.path){this.scene.remove(this.path.g);this.path=null;}}
 // a line of light from the lobby, up the lift, along the balcony to the door
 way(no,fast){this.clearWay();const r=roomOf(no),a=this.at(r),y=(r.f-1)*1.9+.3,lx=this.lift[0],z=r.side==='bottom'?3.5:-3.5,V=(...q)=>new THREE.Vector3(...q);
  const pts=[V(8.4,.3,.7),V(8.4,.3,0),V(lx,.3,0),V(lx,y,0),V(lx,y,z)];if(r.side==='top'||r.side==='bottom')pts.push(V(a[0],y,z),V(a[0],y,a[2]*.76));else{const e=Math.sign(a[0])*13.8;pts.push(V(e,y,z),V(e,y,a[2]),V(a[0]*.92,y,a[2]));}
  const c=new THREE.CurvePath();for(let i=1;i<pts.length;i++)if(pts[i].distanceTo(pts[i-1])>.01)c.add(new THREE.LineCurve3(pts[i-1],pts[i]));
  const g=new THREE.Group(),line=new THREE.Mesh(new THREE.TubeGeometry(c,160,.07,6),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95,depthTest:false}));line.renderOrder=5;g.add(line);const n=line.geometry.index.count;line.geometry.setDrawRange(0,0);
  const head=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glow,blending:THREE.AdditiveBlending,depthTest:false,transparent:true}));head.scale.set(2.6,2.6,1);head.renderOrder=6;g.add(head);
  this.scene.add(g);this.path={g,c,line,head,n,t:this.calm?1:0,s:fast?1.5:.62,f:r.f};this.wake(9);}
 // ---- inside a room ----
 buildRoom(){const g=this.inner=new THREE.Group();this.scene.add(g);g.position.set(0,-60,0);const M=o=>this.mat(Object.assign({metalness:.1,roughness:.7},o)),B=(w,h,d,m,x,y,z,k,p=g)=>{const b=this.box(w,h,d,m,x,y,z,p);if(k)b.userData.k=k;return b;};
  const wall=M({color:0x2b3139}),floor=M({color:0x1c2026,roughness:.5}),lin=M({color:0xf1f3f6,roughness:.9}),dark=M({color:0x20242a}),steel=M({color:0xc9ced4,metalness:.8,roughness:.25}),mid=M({color:0x6b747f});
  B(9,.2,8,floor,0,-.1,0);B(9.2,3.4,.16,wall,0,1.7,-4);B(.16,3.4,8,wall,-4.5,1.7,0);
  const rug=B(4.6,.03,3.2,M({color:0x343a43,roughness:1}),-.6,.02,.9);rug.castShadow=false;rug.userData.k='vac';
  // bed
  B(3,.5,3.6,dark,-.9,.3,-2,'bed');B(3.3,1.7,.2,mid,-.9,1.15,-3.8,'bed');B(2.9,.34,3.5,lin,-.9,.7,-1.95,'bed');
  this.cover=B(3.02,.2,2.2,mid,-.9,.86,-1.22,'bed');this.pil=[B(1.15,.26,.62,lin,-1.6,1,-3.25,'bed'),B(1.15,.26,.62,lin,-.2,1,-3.25,'bed')];
  this.lamps=[];for(const x of[-3.05,1.25]){B(.8,.75,.7,dark,x,.38,-3.5,'lamp');B(.07,.5,.07,steel,x,1,-3.5,'lamp');const sh=new THREE.Mesh(new THREE.CylinderGeometry(.22,.34,.42,20),new THREE.MeshStandardMaterial({color:0xf4ead2,emissive:0xffd9a0,emissiveIntensity:.2}));sh.position.set(x,1.42,-3.5);sh.userData.k='lamp';g.add(sh);this.lamps.push([sh,this.lampL[this.lamps.length]]);}
  // window, curtains, AC
  const w=B(.06,1.7,2.5,new THREE.MeshStandardMaterial({color:0x9fc0d8,emissive:0x8fb6d2,emissiveIntensity:.75}),-4.4,1.85,.9,'win');w.castShadow=false;for(const z of[-.55,2.35])B(.16,2.1,.55,M({color:0xd7dbe0,roughness:.95}),-4.26,1.75,z,'win');B(.1,.08,3.6,steel,-4.26,2.86,.9,'win');B(.5,.55,1.7,steel,-4.15,.38,.9,'ac');
  // desk corner: TV, kettle, microwave, fridge
  B(1.1,.1,2.9,steel,3.6,.95,1.5,'ket');B(1,.9,1,dark,3.62,.45,.55,'ket');B(1,.9,.1,dark,3.62,.45,2.9,'ket');B(.12,.1,.4,steel,3.05,.55,.75,'ket');
  B(.62,.42,.85,dark,3.65,1.21,.65,'ket');B(.03,.3,.5,mid,3.33,1.21,.6,'ket');const ke=new THREE.Mesh(new THREE.CylinderGeometry(.14,.19,.36,20),steel);ke.position.set(3.55,1.18,1.6);ke.castShadow=true;ke.userData.k='ket';g.add(ke);B(.05,.22,.05,dark,3.55,1.2,1.86,'ket');
  const tv=B(.08,1,1.6,new THREE.MeshStandardMaterial({color:0x050607,metalness:.6,roughness:.1,emissive:0x2c4356,emissiveIntensity:.4}),4.05,1.75,2.3,'tv');B(.14,.3,.14,steel,4.05,1.12,2.3,'tv');void tv;
  // bathroom, with low walls so you can see in
  B(.12,1.5,2.5,wall,2.25,.75,-2.7);B(2.2,1.5,.12,wall,3.4,.75,-1.45).scale.x=.52;B(2.2,.04,2.45,M({color:0xb9c1ca,roughness:.3}),3.38,.03,-2.7,'bath');B(2,.6,.85,lin,3.45,.32,-3.45,'bath');B(1.7,.06,.6,M({color:0x8fb6d2,roughness:.1}),3.45,.6,-3.45,'bath');B(.5,.45,.62,lin,2.7,.25,-2.4,'bath');B(.6,.8,.5,dark,4,.4,-2.2,'bath');B(.66,.08,.56,lin,4,.84,-2.2,'bath');
  B(.36,.5,.05,new THREE.MeshStandardMaterial({color:0xf4f6f8,emissive:0xffffff,emissiveIntensity:.35}),2,2,-3.88,'th');const al=new THREE.Mesh(new THREE.CylinderGeometry(.26,.26,.1,24),lin);al.rotation.x=Math.PI/2;al.position.set(.6,2.6,-3.86);al.userData.k='al';g.add(al);B(.05,.05,.03,new THREE.MeshBasicMaterial({color:0x46c08a}),.68,2.65,-3.79,'al');
  this.mess=[];for(const[x,z,a]of[[1.6,1.1,.5],[.9,2.1,1.2],[-2.9,1.2,.2]]){const m=B(.75,.12,.5,lin,x,.08,z);m.rotation.y=a;this.mess.push(m);}
  this.spots={bed1:[-.9,1.3,-.9],bath:[3.3,1.1,-2.6],bed:[-.9,1.5,-2.9],ket:[3.5,1.6,.6],lamp:[-3.05,1.8,-3.5],win:[-4.2,2.2,.9],tv:[3.95,2.5,2.7],th:[2,2.45,-3.85],al:[.6,2.55,-3.86],ac:[-4,.9,1.9],stock:[4,1.1,-1.9],vac:[-.4,.2,1.7]};this.clean=0;this.tclean=0;}
 enterRoom(level){if(!this.ok)return;if(!this.inner)this.buildRoom();if(!this.inside)this.clean=level;this.tclean=level;this.inside=true;this.inner.visible=true;this.root.visible=false;this.clearWay();this.halo.material.opacity=0;this.spot.intensity=0;this.focus=null;
  if(this.c.y>-30)Object.assign(this.c,{x:0,y:-59,z:0,th:.1,ph:.35,d:12});Object.assign(this.t,{x:this.nar?.75:-.15,y:this.nar?-58.1:-59.2,z:-.4,th:.22,ph:.6,d:this.nar?33:20.5});this.wake(5);}
 exitRoom(){if(!this.inside)return;this.inside=false;this.inner.visible=false;this.root.visible=true;Object.assign(this.c,{x:0,y:3,z:0,d:52,ph:.6,th:Math.PI});}
 size(w,h,nar,ox,oy){if(!this.ok)return;this.nar=nar;this.w=w;this.h=h;this.r.setPixelRatio(Math.min(devicePixelRatio||1,nar?1.75:2));this.r.setSize(w,h,false);this.cam.aspect=w/h;this.off=[ox,oy];this.cam.setViewOffset(w,h,-ox*w,-oy*h,w,h);this.cam.updateProjectionMatrix();this.wake();}
 pick(x,y){const v=new THREE.Vector2(x/this.w*2-1,1-y/this.h*2),rc=new THREE.Raycaster();rc.setFromCamera(v,this.cam);const h=rc.intersectObjects((this.inside?this.inner:this.root).children,true).find(i=>this.inside?i.object.userData.k:(i.object.userData.no&&i.object.material.opacity>.5));return h&&(this.inside?h.object.userData.k:h.object.userData.no);}
 // First use builds the shaders, which can hold a cheap phone for a moment. One piece at a time, so taps and SOS get through.
 async warm(){if(!this.ok)return;const seen=new Map();this.scene.traverse(o=>{const m=o.material;if(!m)return;const k=[m.type,m.side,m.flatShading,!!m.map,!!m.envMap,o.type,o.receiveShadow].join();if(!seen.has(k))seen.set(k,o);});
  const g=this.r.getContext(),px=new Uint8Array(4);for(const o of seen.values()){if(!this.ok)return;o.layers.enable(9);this.cam.layers.set(9);this.r.render(this.scene,this.cam);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);o.layers.disable(9);await new Promise(r=>setTimeout(r,16));}
  this.cam.layers.set(0);this.ready=true;this.wake(6);}
 wake(s=3){if(this.rest||!this.ready){this.until=performance.now()+s*1000;return;} // nothing is drawn while the logo covers the hotel
  this.until=Math.max(this.until||0,performance.now()+s*1000);if(this.ok&&!this.raf&&this.tick){this.last=performance.now();this.raf=requestAnimationFrame(this.tick);}}
 tick(now){this.raf=0;if(this.rest||!this.ready)return;this.step(Math.min(.05,(now-this.last)/1000));this.last=now;this.draw();this.onFrame&&this.onFrame();if(now<this.until&&!document.hidden)this.raf=requestAnimationFrame(this.tick);}
 step(dt){const k=this.calm?1:1-Math.exp(-dt*3.1),k2=this.calm?1:1-Math.exp(-dt*5),c=this.c,t=this.t;for(const a in c)c[a]+=(t[a]-c[a])*k;this.time=(this.time||0)+dt;
  for(const g of this.fl){const u=g.userData;u.up+=(u.tup-u.up)*k;u.op+=(u.top-u.op)*k2;g.position.y=u.y+u.up;g.visible=u.op>.03;for(const m of u.m){const tr=u.op<.985;if(m.transparent!==tr){m.transparent=tr;m.depthWrite=!tr;m.needsUpdate=true;}m.opacity=tr?u.op:1;}g.traverse(o=>{if(o.isMesh)o.castShadow=u.op>.6;});}
  for(const r of ROOMS){r.col3.lerp(r.rt,k2);r.m.color.copy(r.col3);r.e+=(r.te-r.e)*k2;r.wm.emissiveIntensity=r.e;}
  if(this.lit!=null){this.expo+=((.35+.19*this.lit)-this.expo)*k;this.r.toneMappingExposure=this.expo;}const pulse=.5+.5*Math.sin(this.time*3.2);if(this.focus&&!this.inside){this.halo.material.opacity+=((this.focus.red?.42:.2)+pulse*.14-this.halo.material.opacity)*k2;const q=this.focus.p;this.spot.position.set(q.x*1.08,q.y+1.1,q.z<1?q.z-1.9:q.z-2.6);this.spot.intensity=this.focus.red?2.2+pulse:.45;}
  if(this.rp!=null){this.rp+=dt*(this.calm?9:1.1);const s=.5+this.rp*9;this.ring.scale.set(s,s,s);this.ring.material.opacity=Math.max(0,.9-this.rp*1.1);if(this.rp>1){this.rp=null;this.ring.material.opacity=0;}}
  const p=this.path;let cf=1+Math.sin(this.time*.35)*.0;if(p){p.t=Math.min(1,p.t+dt*p.s);p.line.geometry.setDrawRange(0,Math.floor(p.t*p.n/3)*3);p.head.position.copy(p.c.getPoint(Math.min(.999,p.t)));p.head.material.opacity=p.t<1?1:.6+pulse*.4;cf=1+(p.f-1)*Math.min(1,Math.max(0,(p.t-.25)*3));}
  if(this.cabs){const y=(cf-1)*1.9+.65;this.cabs[0].position.y+=(y-this.cabs[0].position.y)*k2;this.cabs[1].position.y=.65+1.9*(1.5+1.5*Math.sin(this.time*.5));}
  if(this.inside){this.clean+=(this.tclean-this.clean)*k*.8;const q=this.clean,m=1-q;this.cover.rotation.set(m*.12,m*.5,m*.1);this.cover.position.set(-.9+m*.5,.86+m*.1,-1.22+m*.6);this.pil[0].rotation.set(0,m*.7,m*.3);this.pil[1].position.set(-.2+m*.6,1-m*.0,-3.25+m*1.1);this.pil[1].rotation.y=-m*.9;this.mess.forEach((o,i)=>{const s=Math.max(.001,m);o.scale.set(s,s,s);});for(const[s,l]of this.lamps){s.material.emissiveIntensity=.15+q*1.5;l.intensity=this.inside?.15+q*2.4:0;}}
 }
 draw(){const c=this.c,cam=this.cam;cam.position.set(c.x+c.d*Math.sin(c.th)*Math.cos(c.ph),c.y+c.d*Math.sin(c.ph),c.z+c.d*Math.cos(c.th)*Math.cos(c.ph));cam.lookAt(c.x,c.y,c.z);
  const o=this.inside?this.inner.position.y:0;this.key.position.set(cam.position.x*.5+10,o+28,cam.position.z*.6+6);this.key.target.position.set(0,o,0);this.key.target.updateMatrixWorld();if(this.inside)this.key.position.set(7,o+13,11);this.key.intensity=this.inside?.6+this.clean*.35:1.15;this.ring.quaternion.copy(cam.quaternion);
  this.r.render(this.scene,cam);const v=new THREE.Vector3();for(const p of this.pinList){v.set(...p.p);if(this.inside)v.y+=o;v.project(cam);p.el.style.transform=`translate(${((v.x+1)/2*this.w).toFixed(1)}px,${((1-v.y)/2*this.h).toFixed(1)}px)`;}}
 // labels that follow the 3D scene
 label(list){this.pinList=[];this.pins.innerHTML='';for(const l of list){const e=document.createElement(l.dot?'button':'div');if(l.dot){e.className='dot';e.dataset.item=l.k;e.setAttribute('aria-label',l.name);e.setAttribute('aria-pressed',!!l.on);const i=document.createElement('i');i.textContent=l.dot;e.append(i);}else{e.className='pin'+(l.red?' red':'');const b=document.createElement('b');b.textContent=l.text;e.append(b);}this.pins.append(e);this.pinList.push({el:e,p:l.p});}this.wake(1);}
 settle(n=220){for(let i=0;i<n;i++)this.step(.033);this.draw();}
}
export { ROOMS, roomOf, Hotel, LIFT };
