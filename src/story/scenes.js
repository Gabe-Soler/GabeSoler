// The 3D scenes behind the project slides. One WebGL canvas draws them all, each
// offset to follow the swipe, so only the slides on screen cost anything.
import * as T from 'three';
import marsPhoto from './assets/mars.webp';
import runUrl from './assets/run.json?url';
import shop from './assets/window-shop.webp';
import orders from './assets/window-orders.webp';
import game from './assets/window-game.webp';


/**
 * Starts drawing. `story` is live state owned by the page: `pos` (scroll position in
 * slides), `calm` (reduced motion) and `paused` (a panel covers the scene).
 * `onProgress(percent)` reports the landing pad; `onBugs(count)` the bugs left.
 * Returns { fixBug, dispose }.
 */
export function startScenes({canvas,stage,story,onProgress,onBugs}){
const R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.setScissorTest(true);
let W=1,H=1,live=true,raf=0,fixBug=()=>{};
const size=new ResizeObserver(()=>{W=stage.clientWidth;H=stage.clientHeight;R.setPixelRatio(Math.min(devicePixelRatio,2));R.setSize(W,H,false)});size.observe(stage);
const tex=u=>{const t=new T.TextureLoader().load(u);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;

/* ---------- 2. ArcadiaBench replay ---------- */
const SURF=['#8d553a','#7a4329','#c08a60','#94796a','#5b5f69','#c9783f','#6e3f28'].map(c=>new T.Color(c));
// Merge coloured boxes and cylinders into one geometry, so each robot is a single draw.
function build(parts){
  const P=[],N=[],C=[];
  for(const [kind,col,size,pos,rot] of parts){
    let g=(kind==='b'?new T.BoxGeometry(...size):new T.CylinderGeometry(size[0],size[0],size[1],14)).toNonIndexed();
    if(rot)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));g.translate(...pos);
    const c=new T.Color(col);P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);
    for(let i=0;i<g.attributes.position.count;i++)C.push(c.r,c.g,c.b);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));return g;
}
const wheels=(x,z,r)=>[-1,0,1].flatMap(i=>[-1,1].map(s=>['c','#1c1a1a',[r,.2],[s*x,r,i*z],[0,0,Math.PI/2]]));
const BOTS={
  sc:build([...wheels(.5,.5,.2),['b','#f1eee8',[.7,.26,1.1],[0,.45,0]],['b','#28384f',[.95,.05,.75],[0,.64,-.15]],['c','#d9d4cb',[.04,.8],[0,.98,.4]],['b','#f1eee8',[.36,.18,.16],[0,1.42,.42]],['b','#1a2230',[.28,.1,.03],[0,1.42,.51]]]),
  ex:build([...wheels(.68,.72,.28),['b','#f0a431',[1.05,.42,1.6],[0,.66,0]],['b','#f1eee8',[.7,.32,.6],[0,1.0,-.35]],['b','#3b3836',[.12,.12,1.1],[-.45,.85,1.05],[.35,0,0]],['b','#3b3836',[.12,.12,1.1],[.45,.85,1.05],[.35,0,0]],['c','#55504c',[.34,1.15],[0,.5,1.6],[0,0,Math.PI/2]]]),
  hl:build([...wheels(.7,.8,.3),['b','#f1eee8',[1.1,.3,1.9],[0,.62,0]],['b','#dcd6cc',[.08,.42,1.35],[-.55,.95,-.25]],['b','#dcd6cc',[.08,.42,1.35],[.55,.95,-.25]],['b','#dcd6cc',[1.1,.42,.08],[0,.95,-.92]],['b','#7c4730',[1,.3,1.2],[0,.88,-.25]],['b','#28384f',[1,.36,.4],[0,.92,.72]]]),
  cp:build([['c','#6a6663',[.42,1.25],[0,.42,.62],[0,0,Math.PI/2]],['c','#6a6663',[.42,1.25],[0,.42,-.62],[0,0,Math.PI/2]],['b','#f1eee8',[1.05,.42,1.25],[0,.92,0]],['b','#e2582a',[1.07,.12,1.27],[0,.82,0]],['b','#28384f',[.8,.06,.8],[0,1.17,0]]])
};
const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);return mix(mix(hash(i,j),hash(i+1,j),f),mix(hash(i,j+1),hash(i+1,j+1),f),g)};
const hill=(x,z)=>vn(x*.05+9,z*.05)*2.6+vn(x*.14,z*.14)*.9+vn(x*.5,z*.5)*.22;
function mars(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,.56,.5,900),haze=new T.Color('#b9835f');
  scene.background=new T.Color('#dcb086');scene.fog=new T.Fog(haze,45,200);
  const photo=tex(marsPhoto),back=new T.Mesh(new T.PlaneGeometry(300,252),new T.MeshBasicMaterial({map:photo,fog:false}));
  const uv=back.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*2);back.position.set(-22,63,-250);scene.add(back);
  scene.add(new T.HemisphereLight('#f0c9a4','#6e3a24',1.5));
  const sun=new T.DirectionalLight('#ffe3c0',3.4);sun.position.set(-34,22,8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:110});sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;scene.add(sun);
  // Ground: flat where the crew works, dunes beyond.
  const g=new T.PlaneGeometry(440,440,220,220).rotateX(-Math.PI/2),p=g.attributes.position,col=[],a=new T.Color('#9a5c3c'),b=new T.Color('#7a432b'),c=new T.Color();
  const lift=(x,z)=>{const d=Math.max(Math.abs(x),Math.abs(z));return clamp((d-17)/26)};
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,hill(x,z)*lift(x,z)-lift(x,z)*.8+vn(x*.7,z*.7)*.14-.12);c.copy(a).lerp(b,vn(x*.09+4,z*.13)*.75+hash(x,z)*.25);col.push(c.r,c.g,c.b)}
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
  const ground=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));ground.receiveShadow=true;scene.add(ground);
  const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(.5,0),new T.MeshStandardMaterial({color:'#6b3b27',roughness:1,flatShading:true}),190),m=new T.Object3D();
  for(let i=0;i<190;i++){let x,z;do{x=(rnd()-.5)*120;z=30-rnd()*120}while(Math.abs(x)<13&&Math.abs(z)<13);const s=.15+rnd()**4*1.9;m.position.set(x,hill(x,z)*lift(x,z)-lift(x,z)*.8,z);m.rotation.set(rnd()*6,rnd()*6,0);m.scale.set(s,s*.7,s);m.updateMatrix();rocks.setMatrixAt(i,m.matrix)}
  rocks.castShadow=rocks.receiveShadow=true;scene.add(rocks);
  let run=null,told=-1;
  fetch(runUrl).then(r=>r.json()).then(d=>{
    const index=new Map;for(let i=1;i<d.cells.length;i+=3)if(!index.has(d.cells[i]))index.set(d.cells[i],index.size);
    const cells=new T.InstancedMesh(new T.BoxGeometry(.95,.3,.95),new T.MeshStandardMaterial({roughness:.9}),index.size);cells.receiveShadow=true;cells.castShadow=true;cells.frustumCulled=false;scene.add(cells);
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.1});
    const bots=d.ids.map(id=>{const k=id.slice(0,2),b=new T.Mesh(BOTS[k],mat);b.castShadow=b.receiveShadow=true;b.scale.setScalar(1.15);scene.add(b);return b});
    for(const [x,y] of d.stations){const s=new T.Mesh(build([['b','#e9e5dd',[1.6,.9,1],[0,.45,0]],['c','#8c8781',[.06,2.4],[0,1.5,0]],['b','#28384f',[2.6,.06,1.6],[0,2.7,0],[.45,0,0]]]),mat);s.position.set(x-29.5,.0,29.5-y);s.castShadow=true;scene.add(s)}
    run={d,index,cells,bots,time:0,next:0,done:0,state:new Uint8Array(index.size),hot:new Float32Array(index.size)};reset();
  }).catch(()=>{});
  function put(i,cell,s){const {cells}=run,x=cell%60-29.5,z=29.5-Math.floor(cell/60);m.rotation.set(0,0,0);m.scale.set(1,s===5?2.8:1,1);m.position.set(x,s===0?-1:s===5?.25:s===6?.12:-.13+s*.035,z);m.updateMatrix();cells.setMatrixAt(i,m.matrix);cells.setColorAt(i,c.copy(SURF[s]).multiplyScalar(.93+hash(cell,3)*.14))}
  function reset(){run.time=0;run.next=0;run.done=0;run.state.fill(0);run.hot.fill(0);for(const [cell,i] of run.index)put(i,cell,0);run.cells.instanceMatrix.needsUpdate=run.cells.instanceColor.needsUpdate=true;place(1)}
  function place(k){const {d,bots,time}=run,n=d.paths[0].length/3,f=Math.min(time/d.dt,n-1.001),i=Math.floor(f);
    bots.forEach((b,j)=>{const s=d.paths[j],at=q=>[s.charCodeAt(q*3)-48-29.5,29.5-(s.charCodeAt(q*3+1)-48)],A=at(i),B=at(i+1),x=mix(A[0],B[0],f-i),z=mix(A[1],B[1],f-i),ox=b.position.x,oz=b.position.z;
      b.position.x+=(x-ox)*k;b.position.z+=(z-oz)*k;b.position.y=.06;const dx=b.position.x-ox,dz=b.position.z-oz;
      if(k<1&&dx*dx+dz*dz>4e-5){let r=Math.atan2(dx,dz)-b.rotation.y;r=Math.atan2(Math.sin(r),Math.cos(r));b.rotation.y+=r*Math.min(1,k*1.6)}})}
  const ember=new T.Color(5,1.5,.35);
  return{scene,cam,draw(t,dt){
    cam.aspect=W/H;const w=Math.sin(t*.09)*.3-.12,D=47;cam.position.set(Math.sin(w)*D,17,Math.cos(w)*D);cam.fov=58;cam.rotation.set(0,0,0);cam.lookAt(0,9.2,0);cam.updateProjectionMatrix();
    if(!run)return;const {d}=run;run.time+=dt*(story.calm?0:85);if(story.calm&&!run.time)run.time=d.T*.6;
    if(run.time>d.T+500)return reset();
    place(1-Math.exp(-dt*3));let dirty=false;
    while(run.next<d.cells.length&&d.cells[run.next]<=run.time){const cell=d.cells[run.next+1],s=d.cells[run.next+2],i=run.index.get(cell);if(s===4&&run.state[i]!==4){run.done++;run.hot[i]=1}run.state[i]=s;put(i,cell,s);run.next+=3;dirty=true}
    if(dirty)run.cells.instanceMatrix.needsUpdate=true;
    for(const [cell,i] of run.index)if(run.hot[i]>0){run.hot[i]=Math.max(0,run.hot[i]-dt*.28);run.cells.setColorAt(i,c.copy(SURF[4]).multiplyScalar(.93+hash(cell,3)*.14).lerp(ember,run.hot[i]**2));dirty=true}
    if(dirty)run.cells.instanceColor.needsUpdate=true;
    const v=Math.floor(run.done/4);if(v!==told)onProgress(told=v);
  }};
}

/* ---------- 3. Soler: finished projects riding the ring ---------- */
function saturn(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,.56,.1,100);scene.background=new T.Color('#000');
  const vs='varying vec3 n,w;varying vec2 q;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);w=p.xyz;q=position.xy;gl_Position=projectionMatrix*p;}';
  const globe=new T.Mesh(new T.SphereGeometry(1.32,96,64),new T.ShaderMaterial({vertexShader:vs,fragmentShader:`varying vec3 n;varying vec3 w;varying vec2 q;void main(){float d=dot(normalize(n),normalize(vec3(-.62,.66,.42)));vec3 c=mix(vec3(0.,.012,.04),vec3(.10,.16,.25),smoothstep(-.35,.15,d));c=mix(c,vec3(.36,.47,.64),smoothstep(.05,.62,d));c=mix(c,vec3(.72,.82,.95),smoothstep(.5,.86,d));c=mix(c,vec3(1.),smoothstep(.8,.99,d));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/90.;gl_FragColor=vec4(c,1.);}`}));
  const tilt=new T.Group();tilt.rotation.set(0,0,.62);const lean=new T.Group();lean.rotation.x=.36;tilt.add(lean);scene.add(globe,tilt);
  const ring=new T.Mesh(new T.RingGeometry(1.95,2.42,200,1),new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vs,fragmentShader:'varying vec3 n;varying vec3 w;varying vec2 q;void main(){float a=atan(q.y,q.x);float k=.5+.5*cos(a+1.75);vec3 c=mix(vec3(.30,.36,.47),vec3(.97,.98,1.),smoothstep(.1,.85,k));c*=.94+.06*smoothstep(1.95,2.42,length(q));gl_FragColor=vec4(c,1.);}'}));ring.rotation.x=-Math.PI/2;ring.material.depthWrite=false;ring.material.transparent=true;ring.renderOrder=1;lean.add(ring);
  const card=u=>{const m=new T.ShaderMaterial({transparent:true,uniforms:{m:{value:null},d:{value:1}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D m;uniform float d;varying vec2 v;void main(){vec2 s=vec2(1.5,1.),p=(v-.5)*s;vec2 q=abs(p)-s*.5+.06;float e=length(max(q,0.))-.06;if(e>0.)discard;vec3 c=texture2D(m,v).rgb;gl_FragColor=vec4(c*d,1.);}'});new T.TextureLoader().load(u,t=>{t.anisotropy=8;m.uniforms.m.value=t});const o=new T.Mesh(new T.PlaneGeometry(1.5,1),m);o.renderOrder=2;scene.add(o);return o};
  const cards=[shop,orders,game].map(card),v=new T.Vector3();
  return{scene,cam,draw(t){
    cam.aspect=W/H;cam.position.set(0,-.1,12.6/(W/H));cam.updateProjectionMatrix();tilt.rotation.z=.62+Math.sin(t*.2)*.04;scene.updateMatrixWorld();
    cards.forEach((o,i)=>{const a=(story.calm?0:t*.13)+i*2.094+.5;v.set(Math.cos(a)*2.18,.0,Math.sin(a)*2.18).applyMatrix4(lean.matrixWorld);o.position.copy(v);o.position.z+=v.z>0?.25:0;const s=mix(.62,1.02,clamp(v.z/4.2+.5));o.scale.setScalar(s);o.material.uniforms.d.value=mix(.42,1,clamp(v.z/2+.6))});
  }};
}

/* ---------- 4. RepoWorld: a repo as a voxel city ---------- */
function city(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,.56,.5,500);{const g=document.createElement('canvas');g.width=2;g.height=256;const q=g.getContext('2d'),l=q.createLinearGradient(0,0,0,256);l.addColorStop(0,'#74abe2');l.addColorStop(.36,'#b4d5ef');q.fillStyle=l;q.fillRect(0,0,2,256);const b=new T.CanvasTexture(g);b.colorSpace=T.SRGBColorSpace;scene.background=b}scene.fog=new T.Fog('#b4d5ef',75,230);
  scene.add(new T.HemisphereLight('#dcefff','#77663f',1.9));const sun=new T.DirectionalLight('#fff0cf',2.7);sun.position.set(-40,52,30);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-58,right:58,top:58,bottom:-58,near:1,far:170});sun.shadow.bias=-.0008;sun.shadow.normalBias=.06;scene.add(sun);
  const V=[],C=[],box=(x,y,z,c,j=.08,s=1)=>{V.push(x,y,z,s);const q=new T.Color(c).multiplyScalar(1-j/2+rnd()*j);C.push(q)};
  const wall={a:['#e6dcc3','#d9cdb0'],b:['#dfa877','#cf9866'],c:['#8fb0cf','#7ea0c0'],d:['#e6dcc3','#d9cdb0']},kinds=Object.keys(wall),tops=[];
  // 5 x 6 blocks of files, taller for bigger ones
  for(let i=-3;i<=3;i++)for(let k=-4;k<=3;k++){
    const bx=i*9,bz=k*9;if((i*2+k+20)%4===0){tree(bx,bz);continue}
    const w=4+(rnd()*3|0),d=4+(rnd()*3|0),near=1-Math.hypot(i,k)/7,h=3+Math.floor(rnd()**1.7*15*near+rnd()*3),[a,b]=wall[kinds[rnd()*kinds.length|0]],x0=bx-w/2,z0=bz-d/2;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let z=0;z<d;z++){const ex=x===0||x===w-1,ez=z===0||z===d-1;if(!(ex||ez||y===h-1))continue;const win=y%3===1&&y<h-1&&(ex!==ez)&&((ex?z:x)%2===1);box(x0+x+.5,y+.5,z0+z+.5,win?'#6b7885':y===h-1&&(ex||ez)?b:a,.035)}
    tops.push([bx,h,bz]);
  }
  function tree(x,z){const h=3+(rnd()*2|0),lf='#5f8f3a';for(let y=0;y<h;y++)box(x+.5,y+.5,z+.5,'#7a5230');for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let y=0;y<2;y++)box(x+a+.5,h+y+.5,z+b+.5,lf,.06);box(x+.5,h+2.5,z+.5,lf)}
  const m=new T.Object3D(),vox=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),C.length);C.forEach((c,i)=>{m.position.set(V[i*4],V[i*4+1],V[i*4+2]);m.updateMatrix();vox.setMatrixAt(i,m.matrix);vox.setColorAt(i,c)});vox.castShadow=vox.receiveShadow=true;vox.frustumCulled=false;scene.add(vox);
  // Pixel-textured lawn with dirt roads
  const cv=document.createElement('canvas');cv.width=cv.height=216;const x=cv.getContext('2d');for(let i=0;i<216;i++)for(let j=0;j<216;j++){const u=((i-108+4.5)%9+9)%9,w=((j-108+4.5)%9+9)%9,inn=Math.abs(i-108)<38&&Math.abs(j-108)<45,road=inn&&(u<1.5||u>7.5||w<1.5||w>7.5);x.fillStyle=road?['#cdb98a','#cab687','#d0bc8e'][rnd()*3|0]:['#7aa956','#7dac59','#77a653'][rnd()*3|0];x.fillRect(i,j,1,1)}
  const gt=new T.CanvasTexture(cv);gt.colorSpace=T.SRGBColorSpace;gt.magFilter=T.NearestFilter;const lawn=new T.Mesh(new T.PlaneGeometry(216,216).rotateX(-Math.PI/2),new T.MeshLambertMaterial({map:gt}));lawn.receiveShadow=true;scene.add(lawn);
  const far=new T.Mesh(new T.PlaneGeometry(900,900).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:'#7aa956'}));far.position.y=-.1;scene.add(far);
  const clouds=new T.Group(),cm=new T.MeshBasicMaterial({color:'#f6fbff',fog:false});for(let i=0;i<5;i++)for(let j=0;j<3;j++){const b=new T.Mesh(new T.BoxGeometry(7+rnd()*9,2.6,6),cm);b.position.set(-100+i*48+j*5+rnd()*4,13+(i%3)*4+(j%2)*2.6,-150-(i%2)*20+rnd()*6);clouds.add(b)}scene.add(clouds);
  // Bugs: a monster and a red beam on the roof
  tops.sort((a,b)=>(b[2]-a[2])+(Math.abs(a[0])-Math.abs(b[0]))*.8);const monster=build([['b','#d0342c',[1.7,1.5,1.4],[0,1.15,0]],['b','#fff',[.42,.42,.1],[-.4,1.4,.72]],['b','#fff',[.42,.42,.1],[.4,1.4,.72]],['b','#1c1210',[.2,.2,.1],[-.36,1.36,.78]],['b','#1c1210',[.2,.2,.1],[.44,1.36,.78]],['b','#1c1210',[.9,.22,.1],[0,.8,.72]],['b','#8f1f1a',[.45,.4,.5],[-.5,.2,0]],['b','#8f1f1a',[.45,.4,.5],[.5,.2,0]],['b','#8f1f1a',[.25,.5,.25],[-.6,2.1,0]],['b','#8f1f1a',[.25,.5,.25],[.6,2.1,0]]]),mm=new T.MeshLambertMaterial({vertexColors:true});
  const pick=tops.slice(0,40).reduce((a,p)=>a.length<5&&a.every(q=>Math.hypot(q[0]-p[0],q[2]-p[2])>17)?[...a,p]:a,[]),bugs=pick.map(([x,h,z],i)=>{const b=new T.Mesh(monster,mm);b.castShadow=true;b.position.set(x,h,z);b.scale.setScalar(1.35);const beam=new T.Mesh(new T.BoxGeometry(.8,14,.8),new T.MeshBasicMaterial({color:'#e0342b',transparent:true,opacity:.72,fog:false}));beam.position.set(x,h+7,z);scene.add(b,beam);return{b,beam,h,x,z,i,dead:0}});
  let left=bugs.length,focus=null,now=0;
  const text=()=>onBugs(left);text();
  fixBug=()=>{if(!left){bugs.forEach(b=>{b.dead=0;b.b.visible=b.beam.visible=true;b.b.scale.setScalar(1.35);b.beam.scale.set(1,1,1);b.beam.material.color.set('#e0342b');b.beam.material.opacity=.72});left=bugs.length;return text()}const see=b=>b.x*Math.sin(ang)+b.z*Math.cos(ang)-1.5*Math.abs(b.x*Math.cos(ang)-b.z*Math.sin(ang)),g=bugs.filter(b=>!b.dead).sort((a,b)=>see(b)-see(a))[0];g.dead=now;focus=g;left--;text()};
  let ang=.35;
  return{scene,cam,draw(t,dt){now=t;if(!story.calm)ang+=dt*.045;cam.aspect=W/H;const D=84,y=36;cam.position.set(Math.sin(ang)*D,y,Math.cos(ang)*D);cam.lookAt(0,19,0);cam.updateProjectionMatrix();clouds.position.x=(t*.6)%30;clouds.rotation.y=0;clouds.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),ang);
    for(const g of bugs){if(!g.dead){const j=Math.abs(Math.sin(t*3+g.i*1.7));g.b.position.y=g.h+(story.calm?0:j*1.1);g.b.rotation.y=ang+Math.sin(t+g.i)*.4;continue}
      const k=clamp((t-g.dead)/1.1);g.beam.material.color.set('#57c84d');g.beam.scale.set(1+Math.sin(k*3.14)*2.2,1,1+Math.sin(k*3.14)*2.2);g.beam.material.opacity=.85*(1-k**3);g.b.position.y=g.h+k*9;g.b.rotation.y+=dt*14;g.b.scale.setScalar(1.35*(1-k));if(k>=1)g.b.visible=g.beam.visible=false}
  }};
}

const make=[null,mars,saturn,city],views=[];let prev=performance.now(),clock=0;
function frame(ms){
  if(!live)return;raf=requestAnimationFrame(frame);const dt=Math.min(.05,(ms-prev)/1000);prev=ms;if(story.paused)return;clock+=dt;
  const near=Math.round(story.pos);
  // Build the current scene first, then one neighbour per frame while nothing is moving.
  const want=[near,near+1,near-1].find(i=>make[i]&&!views[i]);if(want!==undefined&&(want===near||(clock>4||near)&&Math.abs(story.pos-near)<.01)){views[want]=make[want]();if(want!==near)R.compile(views[want].scene,views[want].cam)}
  for(let i=0;i<make.length;i++){const off=(i-story.pos)*W;if(Math.abs(off)>=W-.5||!views[i])continue;const v=views[i];v.draw(clock,dt);R.setViewport(off,0,W,H);R.setScissor(Math.max(0,off),0,W-Math.abs(off),H);R.render(v.scene,v.cam)}
}
raf=requestAnimationFrame(frame);
return{fixBug:()=>fixBug(),dispose(){live=false;cancelAnimationFrame(raf);size.disconnect();R.dispose()}};
}
