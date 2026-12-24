(() => {
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const NS='http://www.w3.org/2000/svg';
const roles=['PLAN','TYPE','DRAW','LAYOUT','BUILD','STYLE','DETAIL','CHECK','REVIEW','VERIFY','TEST','POLISH','MOTION','COPY','FORM','TRACE','SHIP','FINISH'];
const colors=['#eaff32','#ff5d61','#72d8ff','#c29cff','#68e0bf','#ffa86b','#f5f0e6','#9cb7ff','#f5a9da','#d4ec83','#ff8e71','#91e2ff','#e0c1ff','#c9ff70','#ffc66b','#f2a5a5','#a7e4cb','#f1efdf'];
const agents=[],scenes=[],items=[];
let raf=0,lastY=window.scrollY||0,lastTime=performance.now(),direction=0;
let accent=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#eaff32';
let drawSvg=null,followCanvas=$('#followCanvas'),followCtx=null,followW=0,followH=0,followDpr=1,followPoints=[];

function makeSvg(name,attrs={}){const el=document.createElementNS(NS,name);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));return el;}
function setStatus(state,detail=''){const a=$('#buildState'),b=$('#buildStatus');if(a)a.textContent=state;if(b)b.innerHTML='18 CURSORS <span>'+state+'</span>'+(detail?' / <span>'+detail+'</span>':'');}
function cursorSvg(){return '<svg viewBox="0 0 22 28" aria-hidden="true"><path d="M2 1L2 22L7.5 16.5L12 26L16 24L11.4 14.9L20 14.6Z"/></svg>';}

function createScenes(){
  $$('main>[data-section]').forEach((shell,index)=>{
    if($('.scene-stage',shell))return;
    const stage=document.createElement('div');
    stage.className='scene-stage '+[...shell.classList].join(' ');
    stage.dataset.sceneStage='';
    while(shell.firstChild)stage.appendChild(shell.firstChild);
    shell.className='scene-shell';shell.dataset.pinnedScene='';shell.dataset.sceneIndex=String(index);shell.appendChild(stage);
  });
}
function createAgents(){
  const layer=$('#agentLayer');
  drawSvg=makeSvg('svg',{class:'construction-overlay','aria-hidden':'true'});
  layer.appendChild(drawSvg);
  roles.forEach((role,i)=>{
    const el=document.createElement('div');
    el.className='agent';el.style.setProperty('--agent-color',colors[i]);
    el.innerHTML=cursorSvg()+'<span class="agent-tag">'+role+'</span>';
    layer.appendChild(el);agents.push(el);
  });
  const count=$('#agentCount');if(count)count.textContent=agents.length;
}
function markNested(){
  $$('[data-build="box"]').forEach(parent=>{
    const children=$$('h2,h3,p,strong,em,small,.project-art,.project-tags,.project-open,.stack-badges',parent);
    children.forEach(child=>{
      if(child.hasAttribute('data-build')||child.closest('[data-build]')!==parent)return;
      child.dataset.build=child.classList.contains('project-art')?'art':'type';
      child.dataset.order=String(Number(parent.dataset.order||10)+1);
    });
  });
}
function headerHeight(){
  const css=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height'));
  return css||$('.site-header')?.getBoundingClientRect().height||76;
}
function sceneMetrics(){
  const height=Math.max(260,window.innerHeight-headerHeight());
  const runway=clamp(height*.43,260,360);
  const overlap=height*.68;
  return {height,runway,overlap,transition:height-overlap};
}
function createOutline(item){
  const group=makeSvg('g',{class:'construction-group'});
  const path=makeSvg('path',{class:'construction-outline'});
  const anchors=[0,1,2,3].map(()=>makeSvg('circle',{class:'construction-anchor',r:2.3}));
  const labelBg=makeSvg('rect',{class:'construction-label-bg',rx:1.5,height:10});
  const label=makeSvg('text',{class:'construction-label-text',y:7});
  group.append(path,...anchors,labelBg,label);
  drawSvg.appendChild(group);
  item.outline={group,path,anchors,labelBg,label};
}
function cursorLabel(el,index){
  if(el.dataset.cursorLabel)return el.dataset.cursorLabel;
  if(el.classList.contains('hero-portrait'))return 'PORTRAIT';
  if(el.classList.contains('project-card'))return 'PROJECT '+String(index+1).padStart(2,'0');
  if(el.classList.contains('stack-panel'))return 'TOOLSET '+String(index+1).padStart(2,'0');
  if(el.classList.contains('timeline-item'))return 'MILESTONE '+String(index+1).padStart(2,'0');
  if(el.classList.contains('now-item'))return 'CURRENT WORK';
  if(el.classList.contains('stat'))return 'PROFILE DATA';
  return 'ELEMENT '+String(index+1).padStart(2,'0');
}
function buildDuration(el,rect){
  const kind=el.dataset.build||'type';
  if(kind==='box')return clamp((rect.width+rect.height)*.21,170,400);
  if(kind==='media')return clamp(Math.max(rect.width,rect.height)*.55,160,340);
  if(kind==='art')return clamp(rect.width*.35,110,250);
  return clamp(rect.width*.28+rect.height*.5,110,280);
}
function measureScenes(){
  scenes.length=0;
  const shells=$$('main>[data-pinned-scene]');
  const metrics=sceneMetrics();
  shells.forEach((shell,index)=>{
    const stage=$('.scene-stage',shell);
    shell.style.height=(metrics.height+metrics.runway)+'px';
    shell.style.marginBottom=index===shells.length-1?'0px':(-metrics.overlap)+'px';
    stage.style.height=metrics.height+'px';stage.style.minHeight=metrics.height+'px';
    scenes.push({shell,stage,index,start:0,runway:metrics.runway,transition:metrics.transition,height:metrics.height,progress:0});
  });
  scenes.forEach(scene=>{
    scene.start=scene.shell.getBoundingClientRect().top+window.scrollY-headerHeight();
  });
}
function assignItems(){
  items.length=0;
  const groups=new Map(scenes.map(scene=>[scene,[]]));
  const targets=$$('[data-build]').filter(el=>!el.closest('.build-controls,.build-status,.agent-layer,.real-cursor'));
  targets.forEach((el,index)=>{
    const shell=el.closest('[data-pinned-scene]');
    let scene=shell?scenes.find(x=>x.shell===shell):null;
    if(!scene&&el.closest('.site-header'))scene=scenes[0];
    if(!scene)return;
    const kind=el.dataset.build||'type';
    const item={el,kind,scene,order:Number(el.dataset.order||100+index),index,progress:0,outline:null};
    if(kind==='box'||kind==='art'||kind==='media'){
      createOutline(item);
      item.label=cursorLabel(el,index);
      item.outline.label.textContent=item.label;
      const width=Math.max(32,item.label.length*4.15+10);
      item.outline.labelBg.setAttribute('width',width);
      item.outline.labelBg.setAttribute('x',-width/2);
      item.outline.label.setAttribute('x',0);
      item.labelWidth=width;
    }
    groups.get(scene).push(item);items.push(item);
  });
  scenes.forEach(scene=>{
    const arr=groups.get(scene)||[];
    const orders=[...new Set(arr.map(x=>x.order))].sort((a,b)=>a-b);
    const n=Math.max(1,orders.length);
    const duration=n===1?1:clamp(1.7/n,.11,.22);
    arr.forEach(item=>{
      item.startPhase=n===1?0:(orders.indexOf(item.order)/(n-1))*(1-duration);
      item.durationPhase=duration;
    });
  });
}
function layout(){
  measureScenes();
  assignItems();
  if(followCanvas)prepareFollow();
}
function pathRect(rect){
  return 'M '+rect.left+' '+rect.top+' H '+rect.right+' V '+rect.bottom+' H '+rect.left+' Z';
}
function pathCircle(rect){
  const r=Math.min(rect.width,rect.height)*.47;
  const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  return 'M '+cx+' '+(cy-r)+' A '+r+' '+r+' 0 1 1 '+cx+' '+(cy+r)+' A '+r+' '+r+' 0 1 1 '+cx+' '+(cy-r);
}
function perimeter(rect,kind){
  if(kind==='media'){const r=Math.min(rect.width,rect.height)*.47;return 2*Math.PI*r;}
  return 2*(rect.width+rect.height);
}
function pointOnRect(rect,p){
  const w=Math.max(1,rect.width),h=Math.max(1,rect.height),length=2*(w+h);
  let d=clamp(p,0,1)*length;
  if(d<=w)return{x:rect.left+d,y:rect.top};
  d-=w;if(d<=h)return{x:rect.right,y:rect.top+d};
  d-=h;if(d<=w)return{x:rect.right-d,y:rect.bottom};
  d-=w;return{x:rect.left,y:rect.bottom-d};
}
function pointFor(item,index){
  const r=item.el.getBoundingClientRect(),p=clamp(item.progress-(index%agents.length)*.018,0,1);
  if(item.kind==='media'){
    const a=-Math.PI/2+p*Math.PI*2,rad=Math.min(r.width,r.height)*.47;
    return{x:r.left+r.width/2+Math.cos(a)*rad,y:r.top+r.height/2+Math.sin(a)*rad};
  }
  if(item.kind==='box'||item.kind==='art')return pointOnRect(r,p);
  return{x:r.left+r.width*p,y:r.top+r.height*(.5+((index%3)-1)*.11)};
}
function applyItem(item,p){
  item.progress=p;
  const el=item.el;
  if(item.kind==='box'){
    const hide=(1-p)*100;
    el.style.clipPath='inset(0 '+hide+'% 0 0)';
    el.style.webkitClipPath=el.style.clipPath;
  }else if(item.kind==='media'){
    const rad=47*p;
    el.style.clipPath='circle('+rad+'% at 50% 50%)';
    el.style.webkitClipPath=el.style.clipPath;
  }else{
    const hide=(1-p)*100;
    el.style.clipPath='inset(0 '+hide+'% 0 0)';
    el.style.webkitClipPath=el.style.clipPath;
  }
  if(item.outline){
    const r=el.getBoundingClientRect(),o=item.outline;
    o.group.style.display=p>0?'':'none';
    o.path.setAttribute('d',item.kind==='media'?pathCircle(r):pathRect(r));
    const len=perimeter(r,item.kind);
    o.path.style.strokeDasharray=String(len);
    o.path.style.strokeDashoffset=String(len*(1-p));
    o.path.style.opacity=String(.35+.65*p);
    const corners=[[r.left,r.top],[r.right,r.top],[r.right,r.bottom],[r.left,r.bottom]];
    o.anchors.forEach((a,i)=>{
      a.setAttribute('cx',corners[i][0]);a.setAttribute('cy',corners[i][1]);a.style.opacity=String(item.kind==='media'?0:(p>.48?1:p*2));
    });
    const lx=(r.left+r.right)/2,ly=r.bottom+12;
    o.labelBg.setAttribute('x',lx-item.labelWidth/2);
    o.labelBg.setAttribute('y',ly-8);
    o.label.setAttribute('x',lx);o.label.setAttribute('y',ly-1);
    o.group.style.opacity=String(p);
  }
}
function createFollowPoints(){
  if(!followCanvas)return;
  const r=followCanvas.getBoundingClientRect();
  followDpr=Math.min(window.devicePixelRatio||1,1.35);
  followW=Math.max(1,r.width);followH=Math.max(1,r.height);
  followCanvas.width=Math.max(1,Math.floor(followW*followDpr));
  followCanvas.height=Math.max(1,Math.floor(followH*followDpr));
  followCtx=followCanvas.getContext('2d');
  if(!followCtx)return;
  followCtx.setTransform(followDpr,0,0,followDpr,0,0);
  const off=document.createElement('canvas');off.width=followCanvas.width;off.height=followCanvas.height;
  const c=off.getContext('2d');c.setTransform(followDpr,0,0,followDpr,0,0);
  const size=Math.min(followH*.7,followW/6.3);
  c.font='900 '+size+'px Impact,Arial Black,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';
  c.fillText('FOLLOW',followW/2,followH/2);
  const px=c.getImageData(0,0,off.width,off.height).data,coords=[],step=Math.max(4,Math.round(5*followDpr));
  for(let y=0;y<off.height;y+=step)for(let x=0;x<off.width;x+=step)if(px[(y*off.width+x)*4+3]>125)coords.push({x:x/followDpr,y:y/followDpr});
  for(let i=coords.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[coords[i],coords[j]]=[coords[j],coords[i]];}
  followPoints=Array.from({length:760},(_,i)=>{
    const t=coords[i%Math.max(1,coords.length)]||{x:followW/2,y:followH/2};
    return{sx:Math.random()*followW,sy:Math.random()*followH,tx:t.x,ty:t.y,scale:.7+Math.random()*.7,color:i%4};
  });
}
function cursorShape(ctx,x,y,s,color){
  ctx.save();ctx.translate(x,y);ctx.scale(s/14,s/14);ctx.fillStyle=color;ctx.strokeStyle='#090909';ctx.lineWidth=.7;
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,13);ctx.lineTo(3.4,9.7);ctx.lineTo(6.1,15);ctx.lineTo(8.2,14);ctx.lineTo(5.8,8.6);ctx.lineTo(11,8.2);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}
function drawFollow(p){
  if(!followCtx||!followPoints.length)return;
  followCtx.clearRect(0,0,followW,followH);
  const palette=['#f2f0e8','#fff','#c7c8c2',accent];
  followPoints.forEach(point=>cursorShape(followCtx,point.sx+(point.tx-point.sx)*p,point.sy+(point.ty-point.sy)*p,point.scale,palette[point.color]));
}
function prepareFollow(){
  if(!followCanvas)return;
  createFollowPoints();
  const scene=scenes.find(x=>x.stage.contains(followCanvas));
  if(scene)drawFollow(scene.progress);
}
function smooth(value){const t=clamp(value,0,1);return t*t*(3-2*t);}
function updateTransitions(y){
  scenes.forEach((scene,index)=>{
    const buildStart=scene.index===0?scene.start:scene.start-scene.transition;
    const buildEnd=scene.start+scene.runway;
    scene.progress=clamp((y-buildStart)/Math.max(1,buildEnd-buildStart),0,1);
    const enter=smooth((y-(scene.start-scene.transition))/Math.max(1,scene.transition));
    const exit=index===scenes.length-1?0:smooth((y-(scene.start+scene.runway))/Math.max(1,scene.transition));
    const opacity=Math.max(.001,enter*(1-exit));
    const translate=(1-enter)*18-exit*26;
    const scale=.992+.008*enter-.01*exit;
    scene.stage.style.opacity=String(opacity);
    scene.stage.style.transform='translate3d(0,'+translate+'px,0) scale('+scale+')';
    scene.stage.style.zIndex=String(10+index);
  });
}
function update(){
  raf=0;
  const y=window.scrollY||0,now=performance.now(),delta=y-lastY,dt=Math.max(1,now-lastTime);
  if(Math.abs(delta)>.25)direction=delta>0?1:-1;
  const speed=Math.abs(delta)/dt;
  updateTransitions(y);
  let activeScene=scenes[0];
  scenes.forEach(scene=>{const buildStart=scene.index===0?scene.start:scene.start-scene.transition;if(y>=buildStart)activeScene=scene;});
  const candidates=items.filter(item=>item.scene===activeScene);
  const active=[];
  candidates.forEach(item=>{
    const p=clamp((activeScene.progress-item.startPhase)/Math.max(.001,item.durationPhase),0,1);
    applyItem(item,p);
    if((p>.005&&p<.995)||(p<=.005&&activeScene.progress<.12))active.push(item);
    if(followCanvas&&item.el.contains(followCanvas))drawFollow(p);
  });
  // The 18 cursors work across the current scene's unfinished components, not random screen positions.
  agents.forEach((agent,i)=>{
    if(!active.length){agent.style.opacity='0';return;}
    const item=active[i%active.length],point=pointFor(item,i);
    agent.style.opacity='1';
    agent.style.transform='translate3d('+(point.x-2)+'px,'+(point.y-2)+'px,0)';
  });
  const current=activeScene||scenes[0];
  const percent=$('#buildPercent');if(percent)percent.textContent='SCENE '+(current.index+1)+' / '+scenes.length+' · '+Math.round(current.progress*100)+'%';
  setStatus(direction>0?'BUILDING':direction<0?'REVERSING':'HELD',speed<.07?'SLOW':speed<.65?'STEADY':'FAST');
  lastY=y;lastTime=now;
}
function schedule(){if(!raf)raf=requestAnimationFrame(update);}
function setAccent(color){
  accent=color;document.documentElement.style.setProperty('--accent',color);
  const rgb=color.slice(1).match(/.{2}/g).map(v=>parseInt(v,16));document.documentElement.style.setProperty('--accent-rgb',rgb.join(','));
  $$('.swatch').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.color.toLowerCase()===color.toLowerCase())));
  schedule();
}
function bind(){
  $$('.swatch').forEach(button=>button.addEventListener('click',()=>setAccent(button.dataset.color)));
  const toggle=$('#mobileToggle');
  if(toggle)toggle.addEventListener('click',()=>{
    const nav=$('#mobileNav'),open=nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'CLOSE ×':'MENU +';
    layout();schedule();
  });
  $$('#mobileNav a').forEach(a=>a.addEventListener('click',()=>{
    $('#mobileNav').classList.remove('open');
    if(toggle){toggle.setAttribute('aria-expanded','false');toggle.textContent='MENU +';}
  }));
  const reset=$('#resetBuild');if(reset)reset.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
  const real=$('#realCursor');
  if(real&&matchMedia('(pointer:fine)').matches)window.addEventListener('pointermove',e=>{
    real.style.opacity='1';real.style.transform='translate3d('+(e.clientX-2)+'px,'+(e.clientY-2)+'px,0)';
  },{passive:true});
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',()=>{layout();schedule();},{passive:true});
  window.addEventListener('orientationchange',()=>{layout();schedule();},{passive:true});
  window.addEventListener('load',()=>{layout();schedule();},{once:true});
}
function init(){
  createScenes();markNested();createAgents();layout();
  document.documentElement.classList.add('swarm-ready');
  bind();schedule();
}
init();
})();