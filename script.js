// Load Three.js dynamically so a blocked or slow CDN does not silently kill the whole module.
let THREE = null;
const THREE_SOURCES = [
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
  'https://unpkg.com/three@0.170.0/build/three.module.js'
];
let threeLoadError = null;
for (const source of THREE_SOURCES) {
  try {
    THREE = await import(source);
    break;
  } catch (error) {
    threeLoadError = error;
    console.warn('[particle portfolio] Three.js source failed:', source, error);
  }
}
if (!THREE) {
  const fallback = document.querySelector('#fallback');
  const detail = document.querySelector('#fallbackDetail');
  const title = document.querySelector('#fallbackTitle');
  if (title) title.textContent = 'The particle engine could not be downloaded.';
  if (detail) detail.textContent = `Tried both Three.js CDNs. ${threeLoadError?.message || 'Network request failed.'}`;
  if (fallback) fallback.hidden = false;
  document.querySelector('#retryEngine')?.addEventListener('click', () => location.reload());
  document.querySelector('#loader')?.classList.add('done');
  throw new Error('THREE_MODULE_LOAD_FAILED', { cause: threeLoadError });
}

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const smallScreen = () => innerWidth < 680;
const SECTIONS = [
  { id:'home', name:'INTRODUCTION', hint:'MOVE TO DISTURB THE FIELD', label:'01 / THE BUILDER' },
  { id:'about', name:'ABOUT', hint:'A LITTLE ABOUT THE PERSON BEHIND THE BUILDS', label:'02 / ABOUT THE BUILDER' },
  { id:'journey', name:'JOURNEY', hint:'THE WORK IS THE JOURNEY', label:'03 / THE JOURNEY' },
  { id:'projects', name:'PROJECTS', hint:'SELECT A PROJECT FORMATION TO OPEN IT', label:'04 / THINGS IN MOTION' },
  { id:'gozie', name:'GOZIE AI', hint:'AN INDEPENDENT AI MODEL, BUILT STEP BY STEP', label:'05 / THE INDEPENDENT MODEL' },
  { id:'stack', name:'INTERESTS', hint:'TOOLS ARE A MEANS. CURIOSITY IS THE ENGINE.', label:'06 / WHAT I EXPLORE' },
  { id:'contact', name:'CONTACT', hint:'THE NEXT IDEA COULD START HERE', label:'07 / THE NEXT BUILD' }
];
const PROJECTS = [
  {title:'GOZIE AI',sub:'Independent AI model development',tag:'AI / LOCAL INFERENCE',url:'https://github.com/henry-cee'},
  {title:'FUTO MAPS',sub:'FUTO campus map, places and routes',tag:'MAPPING / NAVIGATION',url:'https://github.com/henry-cee/futo-maps'},
  {title:'WORLD LAW ATLAS',sub:'Geography and legal information across countries',tag:'GLOBAL DATA / LEGAL TECH',url:'https://github.com/henry-cee/world-law-atlas'},
  {title:'GOZIE SEARCH',sub:'A search experience under the GOZIE identity',tag:'SEARCH / WEB',url:'https://github.com/henry-cee'},
  {title:'CHATER',sub:'A messaging-focused progressive web app',tag:'PWA / COMMUNICATION',url:'https://github.com/henry-cee'},
  {title:'GOZIE LAUNCHER',sub:'A personal Android launcher concept',tag:'ANDROID / INTERFACE',url:'https://github.com/henry-cee'},
  {title:'ANTHESIS',sub:'A procedural Three.js flower experience',tag:'THREE.JS / CREATIVE CODE',url:'https://github.com/henry-cee/petal-flower-shop'},
  {title:'SOFTWARE ENGINEERING LIST',sub:'A student-focused software resource',tag:'EDUCATION / WEB',url:'https://github.com/henry-cee/software-engineering-list'}
];

let renderer, scene, camera, points, geometry, material;
let width = innerWidth, height = innerHeight, dpr = Math.min(devicePixelRatio || 1, innerWidth < 680 ? 1.15 : 1.5);
let particleCount = 0, activeScene = 0, currentTargets = null, morphStart = 0, morphDuration = 1.25;
let pointer = new THREE.Vector2(-1000,-1000), pointerActive = false, pointerDown = false;
let attractionMode = false, modeOverrideUntil = 0, timeStart = performance.now(), lastSceneChange = 0;
let audio = null, soundOn = false, menuOpen = false;
let sectionObserver, frameId = 0, lastFrame = 0, fpsSamples = [], adaptiveQuality = 1;
const sceneButtons = $$('.scene-indicator button');

function palette() { return { yellow:'#e8f51d', white:'#f2f2e9', grey:'#a0a397', dim:'#687064', green:'#9caa80', line:'#666d51' }; }
function makeMaskCanvas() {
  const c = document.createElement('canvas'); c.width = Math.round(width); c.height = Math.round(height); return c;
}
function drawWrapped(ctx, text, x, y, maxWidth, lineHeight, font) {
  ctx.font = font; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const words = text.split(/\s+/); let line = '', lines = [];
  for (const word of words) { const test = line ? `${line} ${word}` : word; if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test; }
  if (line) lines.push(line); lines.forEach((part, i) => ctx.fillText(part, x, y + i * lineHeight)); return y + lines.length * lineHeight;
}
function text(ctx, value, x, y, size, color, weight=500, family='Space Grotesk', align='left') {
  ctx.font = `${weight} ${size}px "${family}", Arial, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.fillText(value, x, y);
}
function line(ctx,x1,y1,x2,y2,alpha=.3) { ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.strokeStyle=`rgba(232,245,29,${alpha})`;ctx.lineWidth=1;ctx.stroke(); }
function circle(ctx,x,y,r,color,widthPx=1) { ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=color;ctx.lineWidth=widthPx;ctx.stroke(); }
function drawHeader(ctx, idx) {
  const p=palette(), pad=smallScreen()?24:width*.055;
  text(ctx,'HC',pad,smallScreen()?38:46,smallScreen()?22:25,p.white,700);
  text(ctx,'✳',pad+31,smallScreen()?27:31,12,p.yellow,700);
  const nav=smallScreen()?[menuOpen?'CLOSE':'MENU']:['ABOUT','JOURNEY','PROJECTS','GOZIE AI','STACK'];
  const sizes=smallScreen()?8:9;
  if(smallScreen()){
    text(ctx,nav[0],width-pad,35,sizes,p.yellow,500,'DM Mono','right');
  }else{
    let x=width*.31;
    nav.forEach((item,i)=>{text(ctx,item,x,39,sizes,(idx===i+1)?p.yellow:p.grey,500,'DM Mono','left');ctx.font=`500 ${sizes}px "DM Mono", monospace`;x+=ctx.measureText(item).width+22;});
    text(ctx,'● BUILDING',width-pad-116,38,7,p.grey,400,'DM Mono','right');
    text(ctx,"LET'S TALK ↗",width-pad,55,7,p.yellow,500,'DM Mono','right');
  }
  line(ctx,pad,smallScreen()?60:70,width-pad,smallScreen()?60:70,.12);
  text(ctx,'INTERACTIVE PARTICLE PORTFOLIO',pad,smallScreen()?81:91,7,p.grey,400,'DM Mono');
  text(ctx,smallScreen()?'TOUCH / HOLD TO PULL':'MOVE = PUSH  /  HOLD = PULL',width-pad,smallScreen()?81:91,7,p.grey,400,'DM Mono','right');
}
function drawFooter(ctx, idx) {
  const p=palette(), pad=smallScreen()?22:width*.055;
  text(ctx,'HENRY CEE  ✳  GOZIE',pad,height-25,smallScreen()?7:8,p.grey,400,'DM Mono');
  text(ctx,`${String(idx+1).padStart(2,'0')} / 07`,width/2,height-25,8,p.yellow,500,'DM Mono','center');
  text(ctx,'SCROLL TO EXPLORE',width-pad,height-25,smallScreen()?7:8,p.grey,400,'DM Mono','right');
  text(ctx,soundOn?'SOUND ON':'SOUND OFF',pad,height-78,7,p.grey,400,'DM Mono');
  text(ctx,attractionMode?'ATTRACT MODE':'REPULSE MODE',width-pad,height-78,7,p.yellow,400,'DM Mono','right');
}
function label(ctx,value,x,y) { const p=palette(); text(ctx,value,x,y,smallScreen()?8:9,p.yellow,500,'DM Mono'); }
function drawMonogram(ctx,cx,cy,r) {
  const p=palette(); circle(ctx,cx,cy,r,p.yellow,1);circle(ctx,cx,cy,r-9,'rgba(232,245,29,.25)',1);
  ctx.textAlign='center';ctx.font=`700 ${Math.round(r*.54)}px "Space Grotesk", Arial`;ctx.fillStyle=p.white;ctx.fillText('HC',cx,cy+r*.2);
  for(let i=0;i<38;i++){const a=i/38*Math.PI*2;const rr=r+12+(i%3)*5;const x=cx+Math.cos(a)*rr,y=cy+Math.sin(a)*rr;ctx.fillStyle=i%4===0?p.white:p.yellow;ctx.fillRect(x,y,1.8,1.8);}
}
function drawHero(ctx) {
  const p=palette(), mobile=smallScreen(), left=mobile?width*.08:width*.105, top=mobile?height*.23:height*.265;
  label(ctx,'01 — INDEPENDENT MIND. CONTINUOUS BUILDER.',left,top-54);
  const big=mobile?Math.min(width*.105,46):Math.min(width*.089,116);
  ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.font=`700 ${big}px "Space Grotesk", Arial`;
  ctx.lineWidth=1.25;ctx.strokeStyle=p.yellow;ctx.strokeText('DEVELOPER',left,top+big*.68);
  text(ctx,'HENRY CEE',left,top+big*1.72,mobile?Math.min(width*.14,54):Math.min(width*.105,112),p.white,700);
  text(ctx,'ALSO KNOWN AS GOZIE',left,top+big*2.08,mobile?9:11,p.yellow,500,'DM Mono');
  const desc=mobile?'I build ideas into digital systems — exploring AI, software, mapping and the web.':'A technology-focused builder exploring artificial intelligence, software engineering, mapping, web development and independent digital products.';
  const y=drawWrapped(ctx,desc,left,top+big*2.55,mobile?width*.77:width*.51,mobile?21:27,`${mobile?13:16}px "Space Grotesk", Arial`);
  line(ctx,left,y+22,left+(mobile?width*.69:width*.4),y+22,.55);
  text(ctx,'SCROLL TO ENTER MY WORLD',left,y+51,8,p.grey,500,'DM Mono');
  const cx=mobile?width*.78:width*.77,cy=mobile?height*.75:height*.49,r=mobile?width*.115:Math.min(width*.105,128);
  drawMonogram(ctx,cx,cy,r);
  if(!mobile){
    text(ctx,'CURIOUS BY DEFAULT',width*.71,height*.76,9,p.grey,500,'DM Mono');
    text(ctx,'BUILDING WITH PURPOSE',width*.71,height*.79,9,p.grey,500,'DM Mono');
    text(ctx,'NIGERIA  /  THE INTERNET',width*.71,height*.82,8,p.dim,400,'DM Mono');
  } else {
    text(ctx,'HC / GOZIE',cx,cy+r+40,8,p.grey,500,'DM Mono','center');
  }
  text(ctx,'NOT JUST CODE. SYSTEMS.',left,height*.88,8,p.dim,400,'DM Mono');
}
function drawAbout(ctx) {
  const p=palette(),m=smallScreen(),x=m?width*.08:width*.105,y=m?height*.2:height*.23;
  label(ctx,'02 — THE PERSON BEHIND THE BUILDS',x,y);
  text(ctx,'ABOUT',x,y+(m?58:85),m?55:94,p.white,700);
  text(ctx,'THE BUILDER.',x,y+(m?108:155),m?38:67,p.yellow,600);
  const para='I am Henry Cee, also known as Gozie — a technology-focused builder drawn to the challenge of turning ambitious ideas into useful digital systems.';
  const next=drawWrapped(ctx,para,x,y+(m?150:194),m?width*.79:width*.53,m?20:27,`${m?12:16}px "Space Grotesk", Arial`);
  const para2='My interests span independent AI models, mobile applications, software engineering, campus mapping, worldwide legal information, web experiences and 3D creation.';
  drawWrapped(ctx,para2,x,next+(m?18:28),m?width*.79:width*.53,m?20:27,`${m?12:16}px "Space Grotesk", Arial`);
  const right=m?height*.74:height*.43, rx=m?x:width*.69, rw=m?width*.82:width*.23;
  label(ctx,'THE WAY I THINK',rx,right-80);
  ['QUESTION THE DEFAULT','BUILD INDEPENDENTLY','MAKE IT USEFUL','KEEP REFINING'].forEach((v,i)=>{text(ctx,`0${i+1}`,rx,right-45+i*35,8,p.yellow,500,'DM Mono');text(ctx,v,rx+30,right-45+i*35,m?8:9,p.white,500,'DM Mono');});
  if(!m){circle(ctx,width*.79,height*.22,62,'rgba(232,245,29,.4)');circle(ctx,width*.79,height*.22,80,'rgba(232,245,29,.12)');text(ctx,'HC',width*.79,height*.235,38,p.yellow,700,'Space Grotesk','center');}
}
function drawJourney(ctx) {
  const p=palette(),m=smallScreen(),x=m?width*.08:width*.105,y=m?height*.18:height*.23;
  label(ctx,'03 — LEARN / BUILD / TEST / REPEAT',x,y);text(ctx,'HOW I GOT',x,y+(m?58:80),m?48:77,p.white,700);text(ctx,'HERE.',x,y+(m?105:150),m?55:94,p.yellow,700);
  const items=[
    ['01','CURIOSITY','Exploring technology, understanding how software works and learning by building.'],
    ['02','FIRST SYSTEMS','Turning ideas into practical websites, applications and digital tools.'],
    ['03','INDEPENDENT AI','Experimenting with small language models, local inference and the GOZIE AI vision.'],
    ['04','BIGGER MAPS','Building ambitious systems for campus navigation and worldwide legal information.'],
    ['NOW','THE NEXT BUILD','Refining the craft — making products faster, more useful and more independent.']
  ];
  const start=m?height*.48:height*.45, gap=m?67:Math.min(89,height*.105), lineX=m?x+8:x+10;
  line(ctx,lineX,start-18,lineX,start+gap*(items.length-1)+5,.48);
  items.forEach((it,i)=>{const yy=start+i*gap;circle(ctx,lineX,yy-4,4,p.yellow,1);text(ctx,it[0],lineX+18,yy,m?8:9,p.yellow,500,'DM Mono');text(ctx,it[1],lineX+(m?53:63),yy,m?10:12,p.white,600);const max=m?width*.62:width*.55;drawWrapped(ctx,it[2],lineX+(m?53:63),yy+19,max,m?14:18,`${m?9:11}px "DM Mono", monospace`);});
}
function drawProjects(ctx) {
  const p=palette(),m=smallScreen(),x=m?width*.08:width*.105,y=m?height*.17:height*.205;
  label(ctx,'04 — SELECTED BUILDS / EXPERIMENTS',x,y-9);
  text(ctx,'THINGS I',x,y+(m?53:73),m?47:78,p.white,700);text(ctx,'AM BUILDING.',x,y+(m?99:145),m?43:72,p.yellow,700);
  const cols=2, rows=Math.ceil(PROJECTS.length/cols), cardW=m?width*.38:width*.345, cardH=72, gapY=m?80:92;
  const sx=x, sy=m?height*.43:height*.405;
  PROJECTS.forEach((item,i)=>{
    const col=i%cols,row=Math.floor(i/cols),cx=sx+col*(cardW+width*.055),cy=sy+row*gapY;
    line(ctx,cx,cy,cx+cardW,cy,.38);text(ctx,String(i+1).padStart(2,'0'),cx,cy+19,8,p.yellow,500,'DM Mono');
    text(ctx,item.title,cx,cy+38,m?8.1:13,p.white,600);
    text(ctx,item.sub.slice(0,m?22:38),cx,cy+52,m?6.1:9,p.grey,400,'Space Grotesk');
    text(ctx,item.tag,cx,cy+66,m?5.1:7,p.yellow,400,'DM Mono');
    if(!m)text(ctx,'↗',cx+cardW-7,cy+35,15,p.yellow,500,'Space Grotesk','right');
  });
  if(m)text(ctx,'TAP A PROJECT TO OPEN ITS REPOSITORY',x,height*.90,6,p.grey,400,'DM Mono');
  else text(ctx,'SELECT A FORMATION TO OPEN THE PROJECT REPOSITORY',x,height*.91,8,p.grey,400,'DM Mono');
}
function drawGozie(ctx) {
  const p=palette(),m=smallScreen(),x=m?width*.08:width*.105,y=m?height*.19:height*.22;
  label(ctx,'05 — THE INDEPENDENT MODEL PROJECT',x,y-9);
  text(ctx,'GOZIE',x,y+(m?56:82),m?59:98,p.white,700);text(ctx,'AI.',x,y+(m?111:160),m?61:100,p.yellow,700);
  drawWrapped(ctx,'A personal AI model project with a long-term goal: useful, locally runnable intelligence that does not depend permanently on paid cloud APIs.',x,y+(m?151:197),m?width*.81:width*.46,m?19:26,`${m?11:15}px "Space Grotesk", Arial`);
  const facts=[['GOZIE-100M','100.8M PARAMS · INITIAL WEIGHTS'],['MINI GOZIE V2','478K PARAMS · SMALL GPT-2 EXPERIMENT'],['LOCAL FIRST','PHONE INFERENCE · GGUF · LLAMA.CPP'],['LANGUAGE VISION','ENGLISH · IGBO · PIDGIN · INTERNATIONAL']];
  const sx=m?x:x+width*.56, sy=m?height*.61:height*.33, w=m?width*.8:width*.32, gap=m?43:58;
  facts.forEach((f,i)=>{const yy=sy+i*gap;line(ctx,sx,yy-17,sx+w,yy-17,.3);text(ctx,f[0],sx,yy, m?9:11,p.yellow,500,'DM Mono');text(ctx,f[1],sx,yy+17,m?7:8,p.grey,400,'DM Mono');});
  text(ctx,'100M CHECKPOINT: INITIALISED, NOT YET PRETRAINED',x,m?height*.84:height*.79,m?6.2:8,p.grey,400,'DM Mono');
  text(ctx,'A MODEL IS A JOURNEY, NOT A CHECKPOINT.',x,height*.91,m?7:8,p.dim,500,'DM Mono');
}
function drawStack(ctx) {
  const p=palette(),m=smallScreen(),x=m?width*.08:width*.105,y=m?height*.18:height*.22;
  label(ctx,'06 — TOOLS, QUESTIONS & CURIOSITY',x,y-9);text(ctx,'WHAT I',x,y+(m?56:78),m?52:84,p.white,700);text(ctx,'EXPLORE.',x,y+(m?109:155),m?53:88,p.yellow,700);
  const groups=[
    ['SOFTWARE & WEB','HTML','CSS','JAVASCRIPT','THREE.JS','SUPABASE / PWA'],
    ['AI & MODEL WORK','PYTHON','PYTORCH','GGUF','LLAMA.CPP','GOOGLE COLAB / CUDA'],
    ['DATA & INFRASTRUCTURE','POSTGRESQL','GEONAMES / GIS','CLOUDFLARE WORKERS','GITHUB ACTIONS'],
    ['CREATIVE TECHNOLOGY','WEBGL / GLSL','3D MODELLING','INTERACTIVE DESIGN','MOBILE APPLICATIONS']
  ];
  const colW=m?width*.81:width*.34, startY=m?height*.43:height*.43, colGap=m?0:width*.07, rowGap=m?96:height*.25;
  groups.forEach((g,i)=>{const col=m?0:i%2,row=m?i:Math.floor(i/2),cx=x+col*(colW+colGap),cy=startY+row*rowGap;line(ctx,cx,cy-17,cx+colW,cy-17,.36);text(ctx,g[0],cx,cy,8,p.yellow,500,'DM Mono');const labels=g.slice(1);labels.forEach((v,j)=>{const xx=cx+(j%2)*(colW*.51),yy=cy+25+Math.floor(j/2)*(m?18:22);text(ctx,v,xx,yy,m?8:10,p.white,500,'DM Mono');});});
  text(ctx,'LEARNING · EXPERIMENTING · SHIPPING',x,height*.91,8,p.dim,500,'DM Mono');
}
function drawContact(ctx) {
  const p=palette(),m=smallScreen(),x=m?width*.08:width*.105,y=m?height*.28:height*.31;
  label(ctx,'07 — THE NEXT IDEA STARTS SOMEWHERE',x,y-9);
  text(ctx,'GOT AN IDEA?',x,y,m?40:74,p.white,700);text(ctx,"LET'S BUILD",x,y+(m?58:91),m?48:86,p.yellow,700);text(ctx,'IT.',x,y+(m?116:175),m?61:104,p.white,700);
  drawWrapped(ctx,'I am interested in ambitious technology ideas, useful digital products and people who enjoy building beyond the obvious.',x,y+(m?157:220),m?width*.78:width*.47,m?20:27,`${m?12:16}px "Space Grotesk", Arial`);
  const by=y+(m?251:343);line(ctx,x,by,x+(m?width*.76:width*.43),by,.55);
  text(ctx,'FIND MY WORK ON GITHUB',x,by+31,9,p.yellow,500,'DM Mono');text(ctx,'github.com/henry-cee',x,by+58,m?12:15,p.white,500,'DM Mono');
  text(ctx,'CONTACT DETAILS CAN BE ADDED WHEN YOU ARE READY.',x,height*.89,7,p.grey,400,'DM Mono');
  const cx=m?width*.78:width*.78,cy=m?height*.77:height*.55,r=m?42:75;drawMonogram(ctx,cx,cy,r);
}
const DRAWERS=[drawHero,drawAbout,drawJourney,drawProjects,drawGozie,drawStack,drawContact];
function makeSceneMask(index) {
  const c=makeMaskCanvas(),ctx=c.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,width,height);drawHeader(ctx,index);DRAWERS[index](ctx);drawFooter(ctx,index);
  // Particle cursor legend and decorative crosshair marks are part of the particle image, too.
  const p=palette();const pad=smallScreen()?23:width*.055;
  if(index!==0){text(ctx,SECTIONS[index].label,pad,height*.13,8,p.grey,400,'DM Mono');}
  if(menuOpen && smallScreen()){const navItems=['ABOUT','JOURNEY','PROJECTS','GOZIE AI','STACK','CONTACT'];const nx=width-150,ny=height*.14;navItems.forEach((item,i)=>{text(ctx,item,nx,ny+i*39,9,p.yellow,500,'DM Mono');line(ctx,nx,ny+9+i*39,nx+112,ny+9+i*39,.24);});}
  const ix=width-(smallScreen()?15:width*.052), centerY=height/2;for(let i=0;i<7;i++){const cy=centerY+(i-3)*(smallScreen()?23:29);if(i===index){ctx.fillStyle=p.yellow;ctx.fillRect(ix-2,cy-7,4,14);}else{ctx.fillStyle='rgba(232,245,29,.45)';ctx.fillRect(ix-1.5,cy-1.5,3,3);}}
  return c;
}
function sampleMask(canvas) {
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  const step=Math.max(3.6,Math.sqrt(width*height/(smallScreen()?9500:24000))*0.95),samples=[];
  for(let y=0;y<canvas.height;y+=step)for(let x=0;x<canvas.width;x+=step){const k=(Math.floor(y)*canvas.width+Math.floor(x))*4,a=data[k+3];if(a>105){samples.push([x,canvas.height-y,data[k]/255,data[k+1]/255,data[k+2]/255]);}}
  const max=smallScreen()?7600:24000;let chosen=samples;
  if(chosen.length>max){const stride=chosen.length/max,cut=[];for(let i=0;i<max;i++)cut.push(chosen[Math.floor(i*stride)]);chosen=cut;}
  const count=Math.max(chosen.length,smallScreen()?6200:16000),targets=new Float32Array(count*3),colors=new Float32Array(count*3),seeds=new Float32Array(count);
  for(let i=0;i<count;i++){
    const s=chosen[i%chosen.length];const k=i*3;
    if(s){targets[k]=s[0];targets[k+1]=s[1];targets[k+2]=(Math.random()-.5)*1.5;colors[k]=s[2];colors[k+1]=s[3];colors[k+2]=s[4];}
    else {targets[k]=Math.random()*width;targets[k+1]=Math.random()*height;targets[k+2]=0;colors[k]=.91;colors[k+1]=.96;colors[k+2]=.15;}
    seeds[i]=Math.random();
  }
  return {targets,colors,seeds,count};
}
function pointShader() {
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime:{value:0},uMorph:{value:0},uPointer:{value:new THREE.Vector2(-1000,-1000)},uForce:{value:1},uRadius:{value:smallScreen()?110:170},uPixelRatio:{value:dpr},uOpacity:{value:1}},vertexShader:`
    attribute vec3 aFrom; attribute vec3 aTo; attribute vec3 aTint; attribute float aSeed;
    uniform float uTime; uniform float uMorph; uniform vec2 uPointer; uniform float uForce; uniform float uRadius; uniform float uPixelRatio;
    varying vec3 vTint; varying float vAlpha;
    void main(){
      vec3 pos=mix(aFrom,aTo,uMorph);
      float wobble=sin(uTime*0.75+aSeed*41.0)*0.9+cos(uTime*0.51+aSeed*19.0)*0.45;
      pos.x+=wobble*(0.15+aSeed*0.65);pos.y+=cos(uTime*0.62+aSeed*29.0)*(0.2+aSeed*0.5);
      vec2 delta=pos.xy-uPointer;float dist=length(delta);float influence=1.0-smoothstep(0.0,uRadius,dist);
      vec2 dir=normalize(delta+vec2(0.0001));pos.xy+=dir*influence*uForce*(9.0+17.0*aSeed);
      if(uForce<0.0){pos.xy-=dir*influence*abs(uForce)*1.5;}
      vec4 mv=modelViewMatrix*vec4(pos,1.0);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((1.15+aSeed*1.85)*uPixelRatio,1.0,5.5);
      vTint=aTint;vAlpha=0.72+aSeed*0.28;
    }`,fragmentShader:`
      varying vec3 vTint;varying float vAlpha;
      void main(){vec2 q=gl_PointCoord-0.5;float d=length(q);float a=1.0-smoothstep(0.22,0.5,d);if(a<0.02)discard;float glow=1.0-smoothstep(0.0,0.5,d);gl_FragColor=vec4(vTint*(0.88+glow*0.32),a*vAlpha);}
    `});
}
function currentStartFor(nextCount) {
  const out=new Float32Array(nextCount*3);
  if(currentTargets){for(let i=0;i<nextCount;i++){const from=(i%particleCount)*3,to=i*3;out[to]=currentTargets[from];out[to+1]=currentTargets[from+1];out[to+2]=currentTargets[from+2];}}
  else {for(let i=0;i<nextCount;i++){const k=i*3;out[k]=Math.random()*width;out[k+1]=Math.random()*height;out[k+2]=(Math.random()-.5)*35;}}
  return out;
}
function morphTo(index,initial=false) {
  const mask=makeSceneMask(index),data=sampleMask(mask),from=currentStartFor(data.count);
  if(geometry)geometry.dispose();
  geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(data.targets,3));geometry.setAttribute('aFrom',new THREE.BufferAttribute(from,3));geometry.setAttribute('aTo',new THREE.BufferAttribute(data.targets,3));geometry.setAttribute('aTint',new THREE.BufferAttribute(data.colors,3));geometry.setAttribute('aSeed',new THREE.BufferAttribute(data.seeds,1));
  if(points)scene.remove(points);points=new THREE.Points(geometry,material);points.frustumCulled=false;scene.add(points);
  particleCount=data.count;currentTargets=data.targets;activeScene=index;morphStart=performance.now();morphDuration=initial?0.7:(reduceMotion?0.01:1.35);
  material.uniforms.uMorph.value=0;$('#sceneCounter').textContent=`${String(index+1).padStart(2,'0')} / 07`;
  $('#sceneHint').textContent=SECTIONS[index].hint;$('#interactionLabel').textContent=smallScreen()?'TOUCH / DRAG TO INTERACT':'MOVE TO REPEL · HOLD TO ATTRACT';$('#particleCount').textContent=`${particleCount.toLocaleString()} PARTICLES`;
  sceneButtons.forEach((b,i)=>b.classList.toggle('active',i===index));
  $$('[data-nav]').forEach(a=>a.classList.toggle('active',Number(a.dataset.nav)===index));
}
let initializationStage = 'loading Three.js';
let rendererFailure = null;
function showEngineError(error, stage = initializationStage) {
  rendererFailure = error;
  console.error(`[particle portfolio] ${stage}:`, error);
  const fallback = $('#fallback');
  const title = $('#fallbackTitle');
  const detail = $('#fallbackDetail');
  if (title) title.textContent = 'Your browser supports WebGL. The particle engine hit an initialization error.';
  if (detail) {
    const message = error?.message || String(error || 'Unknown initialization error');
    detail.textContent = `Stage: ${stage}. ${message}`;
  }
  $('#loader')?.classList.add('done');
  if (fallback) fallback.hidden = false;
}
function setupThree() {
  try {
    initializationStage = 'checking WebGL 2';
    const canvas = $('#particleCanvas');
    const contextOptions = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
      failIfMajorPerformanceCaveat: false
    };
    // Let Three.js create the context itself. A separate probe context can
    // consume a device context slot and hide the original renderer exception.
    initializationStage = 'creating the WebGL renderer';
    renderer = new THREE.WebGLRenderer({ canvas, ...contextOptions });
    if (!renderer.capabilities.isWebGL2) throw new Error('This Three.js build requires WebGL 2, but the browser returned a different context.');
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x090a08, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.info.autoReset = true;
    renderer.debug.checkShaderErrors = true;

    initializationStage = 'creating the particle scene';
    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(0, width, height, 0, -1000, 1000);
    camera.position.z = 100;
    material = pointShader();
    material.uniforms.uPixelRatio.value = dpr;

    initializationStage = 'building the first particle formation';
    morphTo(0, true);
    initializationStage = 'rendering the first particle frame';
    animate(performance.now());
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      cancelAnimationFrame(frameId);
      showEngineError(new Error('The graphics context was lost. Reload this page to restore the particle engine.'), 'WebGL context lost');
    }, false);
    $('#retryEngine')?.addEventListener('click', () => location.reload());
    setTimeout(() => {
      if (!rendererFailure) {
        $('#loader')?.classList.add('done');
        $('#fallback').hidden = true;
      }
    }, 650);
  } catch (err) {
    showEngineError(err, initializationStage);
  }
}
function resize() {
  width = innerWidth;
  height = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, smallScreen() ? 1.15 : 1.5);
  if (renderer && camera && material) {
    try {
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.left = 0;
      camera.right = width;
      camera.top = height;
      camera.bottom = 0;
      camera.updateProjectionMatrix();
      material.uniforms.uPixelRatio.value = dpr;
      morphTo(activeScene, true);
    } catch (error) {
      showEngineError(error, 'resizing the WebGL canvas');
    }
  }
}
function animate(now) {
  frameId = requestAnimationFrame(animate);
  if (!renderer || !material) return;
  try {
    const dt = now - lastFrame;
    lastFrame = now;
    fpsSamples.push(dt);
    if (fpsSamples.length > 40) fpsSamples.shift();
    if (now - morphStart < morphDuration) {
      const t = Math.min(1, (now - morphStart) / morphDuration);
      material.uniforms.uMorph.value = 1 - Math.pow(1 - t, 3);
    } else material.uniforms.uMorph.value = 1;
    material.uniforms.uTime.value = (now - timeStart) / 1000;
    material.uniforms.uPointer.value.copy(pointer);
    const attracting = pointerDown || attractionMode;
    material.uniforms.uForce.value = attracting ? -1.0 : 1.0;
    material.uniforms.uRadius.value = smallScreen() ? 115 : 165;
    if (now > modeOverrideUntil && attractionMode) {
      attractionMode = false;
      updateModeLabel();
    }
    renderer.render(scene, camera);
  } catch (error) {
    cancelAnimationFrame(frameId);
    showEngineError(error, 'rendering the particle frame');
  }
}
function setScene(index,scroll=true) {
  index=Math.max(0,Math.min(6,index));if(index===activeScene&&scroll)return;
  if(scroll)document.getElementById(SECTIONS[index].id).scrollIntoView({behavior:reduceMotion?'auto':'smooth'});
  morphTo(index);lastSceneChange=performance.now();playTick(430+index*42);
}
function updateModeLabel(){const label=attractionMode?'ATTRACT':'REPULSE';$('#modeText').textContent=label;$('#modeButton').setAttribute('aria-label',`Particle mode: ${label.toLowerCase()}. Activate to switch.`);}
function pointFromEvent(e){pointer.set(e.clientX,height-e.clientY);pointerActive=true;}
function handlePointerMove(e){pointFromEvent(e);}
function handlePointerDown(e){if(e.pointerType==='mouse'&&e.button!==0)return;pointFromEvent(e);pointerDown=true;$('#cursorTip').classList.add('hidden');}
function handlePointerUp(){pointerDown=false;}
function showToastlessMode(){attractionMode=!attractionMode;modeOverrideUntil=performance.now()+4200;updateModeLabel();playTick(attractionMode?670:420);}
function setupInteraction(){
  const canvas=$('#particleCanvas');canvas.addEventListener('pointermove',handlePointerMove,{passive:true});canvas.addEventListener('pointerdown',handlePointerDown,{passive:true});window.addEventListener('pointerup',handlePointerUp,{passive:true});window.addEventListener('pointercancel',handlePointerUp,{passive:true});
  canvas.addEventListener('pointerleave',()=>{if(!pointerDown){pointerActive=false;pointer.set(-1000,-1000);}});
  // Right-click provides a temporary alternate attract gesture on desktop.
  canvas.addEventListener('contextmenu',e=>{e.preventDefault();showToastlessMode();});
  $('#modeButton').addEventListener('click',showToastlessMode);
  $('#mobileMenu').addEventListener('click',()=>{menuOpen=!menuOpen;$('#mobileNav').classList.toggle('open',menuOpen);$('#mobileMenu').setAttribute('aria-expanded',String(menuOpen));morphTo(activeScene);});
  $$('.mobile-nav a,.desktop-nav a,.brand,.contact-link').forEach(a=>a.addEventListener('click',()=>{if(menuOpen){menuOpen=false;$('#mobileNav').classList.remove('open');$('#mobileMenu').setAttribute('aria-expanded','false');morphTo(activeScene);}}));
  sceneButtons.forEach((b,i)=>b.addEventListener('click',()=>setScene(i,true)));
  $('#soundButton').addEventListener('click',toggleSound);
  // Scroll progress and an observer drive morph transitions.
  sectionObserver=new IntersectionObserver(entries=>{const best=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];if(best){const i=Number(best.target.dataset.scene);if(i!==activeScene)morphTo(i);}}, {threshold:[.32,.52,.72]});
  $$('.scroll-section').forEach(s=>sectionObserver.observe(s));
  window.addEventListener('scroll',()=>{const max=document.documentElement.scrollHeight-innerHeight;$('#scrollProgress').style.height=`${max?scrollY/max*100:0}%`;},{passive:true});
  window.addEventListener('resize',()=>{clearTimeout(resize.timer);resize.timer=setTimeout(resize,120);});
  // Pointer activation on section 3 opens real project repositories. The project names themselves remain particle-rendered.
  canvas.addEventListener('click',e=>{if(activeScene===6){const xx=e.clientX,yy=e.clientY;if(xx>width*.07&&xx<width*.86&&yy>height*.5&&yy<height*.88){window.open('https://github.com/henry-cee','_blank','noopener,noreferrer');return;}}if(activeScene!==3)return;const mobile=smallScreen(),left=mobile?width*.08:width*.105,top=mobile?height*.17:height*.205,headline=top+(mobile?99:145),sy=mobile?height*.43:height*.405,gapY=mobile?80:92,cardW=mobile?width*.38:width*.345,cols=2;
    const x=e.clientX,y=e.clientY;for(let i=0;i<PROJECTS.length;i++){const col=i%cols,row=Math.floor(i/cols),cx=left+col*(cardW+width*.055),cy=sy+row*gapY;if(x>=cx-10&&x<=cx+cardW+14&&y>=cy-22&&y<=cy+78){window.open(PROJECTS[i].url,'_blank','noopener,noreferrer');return;}}
  });
}
function getAudio(){if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(C)audio=new C();}if(audio?.state==='suspended')audio.resume();return audio;}
function playTick(freq=560){if(!soundOn)return;const a=getAudio();if(!a)return;const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.setValueAtTime(freq,a.currentTime);o.frequency.exponentialRampToValueAtTime(freq*.72,a.currentTime+.11);g.gain.setValueAtTime(.0001,a.currentTime);g.gain.exponentialRampToValueAtTime(.025,a.currentTime+.012);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+.14);o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+.15);}
function toggleSound(){soundOn=!soundOn;$('#soundButton').setAttribute('aria-pressed',String(soundOn));$('#soundText').textContent=soundOn?'SOUND ON':'SOUND OFF';if(soundOn)playTick(780);}

// Keep visible UI labels particle-generated. These DOM elements are retained for keyboard and screen-reader accessibility.
function reduceVisualDOM(){
  const visual=[...$$('.topbar'),...$$('.hud'),...$$('.bottom-note'),...$$('.cursor-tip'),...$$('.mode-control'),...$$('.sound-control'),...$$('.scene-indicator')];
  visual.forEach(el=>el.classList.add('particle-ui-overlay'));
  $('#cursorTip').classList.remove('hidden');
}

window.addEventListener('error', event => {
  if (!rendererFailure && event?.error) showEngineError(event.error, 'uncaught browser error');
});
window.addEventListener('unhandledrejection', event => {
  if (!rendererFailure) showEngineError(event.reason, 'unhandled asynchronous error');
});
$('#retryEngine')?.addEventListener('click', () => location.reload());
setupInteraction();
reduceVisualDOM();
updateModeLabel();
setupThree();