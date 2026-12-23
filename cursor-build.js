(() => {
  'use strict';
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const agentLayer = $('#agentLayer');
  const roles = ['PLAN','TYPE','DRAW','LAYOUT','BUILD','STYLE','DETAIL','CHECK','REVIEW','VERIFY','TEST','POLISH','MOTION','COPY','FORM','TRACE','SHIP','FINISH'];
  const colors = ['#eaff32','#ff5d61','#72d8ff','#c29cff','#68e0bf','#ffa86b','#f5f0e6','#9cb7ff','#f5a9da','#d4ec83','#ff8e71','#91e2ff','#e0c1ff','#c9ff70','#ffc66b','#f2a5a5','#a7e4cb','#f1efdf'];
  const agents = [];
  const items = [];
  let previousY = window.scrollY || 0;
  let previousTime = performance.now();
  let rafId = 0;
  let direction = 0;
  let accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#eaff32';
  const followCanvas = $('#followCanvas');
  let followContext = null, followWidth = 0, followHeight = 0, dpr = 1, followPoints = [];

  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const cursorSVG = () => '<svg viewBox="0 0 22 28" aria-hidden="true"><path d="M2 1L2 22L7.5 16.5L12 26L16 24L11.4 14.9L20 14.6Z"/></svg>';

  function addAgents() {
    roles.forEach((role,i) => {
      const el = document.createElement('div');
      el.className = 'agent';
      el.style.setProperty('--agent-color',colors[i]);
      el.innerHTML = cursorSVG() + '<span class="agent-tag">' + role + '</span>';
      agentLayer.appendChild(el);
      agents.push(el);
    });
    const count = $('#agentCount');
    if (count) count.textContent = String(agents.length);
  }

  function markNestedContent() {
    $$('[data-build="box"]').forEach(parent => {
      const selectors = 'h2,h3,p,strong,em,small,.project-art,.project-tags,.project-open,.stack-badges';
      $$(selectors,parent).forEach(child => {
        if (child.hasAttribute('data-build') || child.closest('[data-build]') !== parent) return;
        child.dataset.build = child.classList.contains('project-art') ? 'media' : 'type';
        child.dataset.order = String(Number(parent.dataset.order || 10) + 1);
      });
    });
  }

  function createOutline(el) {
    let svg = el.querySelector(':scope > .swarm-outline');
    if (svg) return svg;
    const r = el.getBoundingClientRect();
    const w = Math.max(2,r.width), h = Math.max(2,r.height), inset = 1.5;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','swarm-outline');
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.setAttribute('preserveAspectRatio','none');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d','M '+inset+' '+inset+' H '+(w-inset)+' V '+(h-inset)+' H '+inset+' Z');
    const perimeter = 2*((w-inset*2)+(h-inset*2));
    path.style.strokeDasharray = String(perimeter);
    path.style.strokeDashoffset = String(perimeter);
    path.style.stroke = accent;
    svg.dataset.perimeter = String(perimeter);
    svg.appendChild(path);
    el.appendChild(svg);
    return svg;
  }

  function measureItems() {
    items.length = 0;
    const maxScroll = Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
    $$('[data-build]').forEach((el,i) => {
      if (el.closest('.build-controls,.build-status,.agent-layer,.real-cursor')) return;
      const r = el.getBoundingClientRect();
      const fixed = !!el.closest('.site-header');
      const absTop = fixed ? r.top : r.top + window.scrollY;
      const kind = el.dataset.build || 'type';
      let duration;
      if (kind === 'box') duration = clamp((r.width+r.height)*.22,190,440);
      else if (kind === 'media') duration = clamp(Math.max(r.width,r.height)*.65,180,380);
      else duration = clamp(r.width*.36+r.height*.7,130,340);
      let start = Math.max(0,absTop-45);
      if (start+duration > maxScroll+100) start = Math.max(0,maxScroll-duration+55);
      if (kind === 'box') createOutline(el);
      el.style.visibility = 'visible';
      el.style.transition = 'none';
      if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block';
      items.push({el,kind,start,duration,progress:0,index:i});
    });
  }

  function applyProgress(item,p) {
    const el=item.el;
    item.progress=p;
    el.style.visibility='visible';
    if(item.kind==='box') {
      el.style.clipPath='inset(0 '+((1-p)*100)+'% 0 0)';
      el.style.webkitClipPath=el.style.clipPath;
      const svg=el.querySelector(':scope > .swarm-outline');
      if(svg) {
        const path=svg.querySelector('path');
        const length=Number(svg.dataset.perimeter||1);
        path.style.strokeDasharray=String(length);
        path.style.strokeDashoffset=String(length*(1-p));
        path.style.stroke=accent;
      }
    } else if(item.kind==='media') {
      const radius=76*p;
      el.style.clipPath='circle('+radius+'% at 50% 50%)';
      el.style.webkitClipPath=el.style.clipPath;
    } else {
      const right=(1-p)*100;
      el.style.clipPath='inset(0 '+right+'% 0 0)';
      el.style.webkitClipPath=el.style.clipPath;
    }
  }

  function rectPoint(r,t) {
    const w=Math.max(1,r.width-4), h=Math.max(1,r.height-4), per=2*(w+h);
    let d=clamp(t,0,1)*per;
    if(d<=w) return {x:r.left+2+d,y:r.top+2};
    d-=w;
    if(d<=h) return {x:r.right-2,y:r.top+2+d};
    d-=h;
    if(d<=w) return {x:r.right-2-d,y:r.bottom-2};
    d-=w;
    return {x:r.left+2,y:r.bottom-2-d};
  }

  function agentPoint(item,i) {
    const r=item.el.getBoundingClientRect();
    const p=clamp(item.progress-(i%18)*.018,0,1);
    if(item.kind==='box') return rectPoint(r,p);
    if(item.kind==='media') {
      const a=-Math.PI/2+p*Math.PI*2;
      const radius=Math.min(r.width,r.height)*.38;
      return {x:r.left+r.width/2+Math.cos(a)*radius,y:r.top+r.height/2+Math.sin(a)*radius};
    }
    return {x:r.left+r.width*p,y:r.top+r.height*(.55+((i%3)-1)*.08)};
  }

  function moveAgent(el,x,y,visible) {
    el.classList.toggle('visible',visible);
    el.style.opacity=visible?'1':'0';
    el.style.transform='translate3d('+(x-2)+'px,'+(y-2)+'px,0)';
  }

  function prepareFollowCanvas() {
    if(!followCanvas) return;
    const r=followCanvas.getBoundingClientRect();
    dpr=Math.min(window.devicePixelRatio||1,1.5);
    followWidth=Math.max(1,r.width);followHeight=Math.max(1,r.height);
    followCanvas.width=Math.max(1,Math.floor(followWidth*dpr));
    followCanvas.height=Math.max(1,Math.floor(followHeight*dpr));
    followContext=followCanvas.getContext('2d');
    if(!followContext) return;
    followContext.setTransform(dpr,0,0,dpr,0,0);
    const off=document.createElement('canvas');
    off.width=followCanvas.width;off.height=followCanvas.height;
    const o=off.getContext('2d');o.setTransform(dpr,0,0,dpr,0,0);
    const fontSize=Math.min(followHeight*.72,followWidth/6.4);
    o.font='900 '+fontSize+'px Impact, Arial Black, sans-serif';
    o.textAlign='center';o.textBaseline='middle';o.fillStyle='#fff';
    o.fillText('FOLLOW',followWidth/2,followHeight/2);
    const pix=o.getImageData(0,0,off.width,off.height).data, coords=[];
    const step=Math.max(4,Math.round(6*dpr));
    for(let y=0;y<off.height;y+=step) for(let x=0;x<off.width;x+=step) {
      if(pix[(y*off.width+x)*4+3]>120) coords.push({x:x/dpr,y:y/dpr});
    }
    for(let i=coords.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [coords[i],coords[j]]=[coords[j],coords[i]];
    }
    followPoints=Array.from({length:760},(_,i)=>{
      const dest=coords[i%Math.max(1,coords.length)]||{x:followWidth/2,y:followHeight/2};
      return {sx:Math.random()*followWidth,sy:Math.random()*followHeight,tx:dest.x,ty:dest.y,size:.75+Math.random()*.65,shade:i%4};
    });
    const wrap=followCanvas.closest('[data-build]');
    drawFollow(wrap?Number(wrap.dataset.currentProgress||0):0);
  }

  function drawCursorShape(ctx,x,y,size,color) {
    ctx.save();ctx.translate(x,y);ctx.scale(size/14,size/14);
    ctx.fillStyle=color;ctx.strokeStyle='#080808';ctx.lineWidth=.65;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,13);ctx.lineTo(3.4,9.7);ctx.lineTo(6.1,15);ctx.lineTo(8.2,14);ctx.lineTo(5.8,8.6);ctx.lineTo(11,8.2);ctx.closePath();
    ctx.fill();ctx.stroke();ctx.restore();
  }

  function drawFollow(p) {
    if(!followContext||!followPoints.length) return;
    const ctx=followContext;
    ctx.clearRect(0,0,followWidth,followHeight);
    const shades=['#f2f0e8','#ffffff','#d1d0c8',accent];
    followPoints.forEach(pt=>{
      const x=pt.sx+(pt.tx-pt.sx)*p;
      const y=pt.sy+(pt.ty-pt.sy)*p;
      drawCursorShape(ctx,x,y,pt.size,shades[pt.shade]);
    });
  }

  function updateBuild() {
    rafId=0;
    const y=window.scrollY||0, now=performance.now();
    const dt=Math.max(1,now-previousTime), dy=y-previousY;
    if(Math.abs(dy)>.3) direction=dy>0?1:-1;
    const speed=Math.abs(dy)/dt;
    const active=[];
    let total=0;
    items.forEach(item=>{
      const p=clamp((y-item.start)/item.duration,0,1);
      applyProgress(item,p);
      item.el.dataset.currentProgress=String(p);
      total+=p;
      if(p>0&&p<1) active.push(item);
      else if(p===0&&Math.abs(y-item.start)<75) active.push(item);
      if(followCanvas&&item.el.contains(followCanvas)) drawFollow(p);
    });
    agents.forEach((agent,i)=>{
      if(!active.length){moveAgent(agent,-80,-80,false);return;}
      const item=active[i%active.length],pt=agentPoint(item,i);
      moveAgent(agent,pt.x,pt.y,true);
    });
    const average=items.length?total/items.length:0;
    const state=$('#buildState'),percent=$('#buildPercent'),status=$('#buildStatus');
    const rate=speed<.08?'SLOW':speed<.7?'STEADY':'FAST';
    if(state) state.textContent=direction>0?'BUILDING':direction<0?'REVERSING':'SCROLL-SYNCED';
    if(percent) percent.textContent=Math.round(average*100)+'% BUILT';
    if(status) status.innerHTML='18 CURSORS <span>'+(direction>0?'BUILDING':direction<0?'REVERSING':'READY')+'</span> / <span>'+rate+' SCROLL</span>';
    previousY=y;previousTime=now;
  }

  function scheduleUpdate() {
    if(!rafId) rafId=requestAnimationFrame(updateBuild);
  }

  function setAccent(hex) {
    accent=hex;
    document.documentElement.style.setProperty('--accent',hex);
    const rgb=hex.replace('#','').match(/.{2}/g).map(v=>parseInt(v,16));
    document.documentElement.style.setProperty('--accent-rgb',rgb.join(','));
    $$('.swatch').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color.toLowerCase()===hex.toLowerCase())));
    items.forEach(item=>{
      const svg=item.el.querySelector(':scope > .swarm-outline');
      if(svg) svg.querySelector('path').style.stroke=hex;
    });
    scheduleUpdate();
  }

  function init() {
    markNestedContent();
    addAgents();
    measureItems();
    if(followCanvas) prepareFollowCanvas();
    document.documentElement.classList.remove('swarm-ready');
    scheduleUpdate();
    window.addEventListener('scroll',scheduleUpdate,{passive:true});
    window.addEventListener('resize',()=>{
      measureItems();
      if(followCanvas) prepareFollowCanvas();
      scheduleUpdate();
    },{passive:true});
    window.addEventListener('orientationchange',()=>{
      measureItems();
      if(followCanvas) prepareFollowCanvas();
      scheduleUpdate();
    },{passive:true});
    $$('.swatch').forEach(b=>b.addEventListener('click',()=>setAccent(b.dataset.color)));
    const toggle=$('#mobileToggle');
    if(toggle) toggle.addEventListener('click',()=>{
      const nav=$('#mobileNav'),open=nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded',String(open));
      toggle.textContent=open?'CLOSE ×':'MENU +';
      measureItems();scheduleUpdate();
    });
    $$('#mobileNav a').forEach(a=>a.addEventListener('click',()=>{
      $('#mobileNav').classList.remove('open');
      if(toggle){toggle.setAttribute('aria-expanded','false');toggle.textContent='MENU +';}
    }));
    const reset=$('#resetBuild');
    if(reset) reset.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
    const real=$('#realCursor');
    if(real&&matchMedia('(pointer:fine)').matches) {
      window.addEventListener('pointermove',e=>{
        real.style.opacity='1';
        real.style.transform='translate3d('+(e.clientX-2)+'px,'+(e.clientY-2)+'px,0)';
      },{passive:true});
      window.addEventListener('pointerleave',()=>{real.style.opacity='0';});
    }
    window.addEventListener('load',()=>{
      measureItems();
      if(followCanvas) prepareFollowCanvas();
      scheduleUpdate();
    },{once:true});
  }
  init();
})();