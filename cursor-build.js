(() => {
'use strict';
const $=(s,root=document)=>root.querySelector(s);
const all=(s,root=document)=>Array.from(root.querySelectorAll(s));
const root=document.documentElement;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=t=>t*t*(3-2*t);
const getPref=key=>{try{return localStorage.getItem('hc-'+key)}catch{return null}};
const savePref=(key,value)=>{try{localStorage.setItem('hc-'+key,value)}catch{}};
const cards=all('.project');
const modal=$('#details');
const gallery=$('#projects');
const sections=all('main>section');
const menu=$('.menu');
const navigation=$('nav');
const navLinks=all('a',navigation);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const small=matchMedia('(max-width:760px)');
const topBar=$('.top');
const colors=all('[data-color]');
const motion=$('.motion');
let animated=getPref('motion')===null?!reduce.matches:getPref('motion')==='on';
let accent=colors.find(el=>el.dataset.color===getPref('color'))?.dataset.color||colors[0].dataset.color;
let current=0;

function drawAccent(){
  root.style.setProperty('--accent',accent);
  colors.forEach(el=>{
    el.style.setProperty('--swatch',el.dataset.color);
    el.setAttribute('aria-pressed',String(el.dataset.color===accent));
  });
}
colors.forEach(el=>el.addEventListener('click',()=>{
  accent=el.dataset.color;
  savePref('color',accent);
  drawAccent();
  schedule();
}));
drawAccent();

function setMenu(open){
  menu.setAttribute('aria-expanded',String(open));
  navigation.classList.toggle('open',open);
}
menu.addEventListener('click',()=>{
  const open=!navigation.classList.contains('open');
  setMenu(open);
  if(open) navLinks[0].focus({preventScroll:true});
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && navigation.classList.contains('open')){
    setMenu(false);
    menu.focus();
  }
  if(modal.open){
    if(e.key==='ArrowLeft') showCard(current-1);
    if(e.key==='ArrowRight') showCard(current+1);
  }
});
document.addEventListener('click',e=>{
  if(navigation.classList.contains('open')&&!e.target.closest('.menu, nav'))setMenu(false);
});
document.addEventListener('focusin',e=>{
  if(navigation.classList.contains('open')&&!e.target.closest('.menu, nav'))setMenu(false);
  if(e.target.closest('[data-draw]')) schedule();
});
small.addEventListener('change',()=>setMenu(false));

// Each cover and description has one source in the underlying document.
function showCard(index){
  current=(index+cards.length)%cards.length;
  const card=cards[current];
  paintCover(card);
  const cover=$('.art',card).cloneNode(true);
  $('canvas',cover).getContext('2d')?.drawImage($('canvas',card),0,0);
  const info=$('.info',card).cloneNode(true);
  const title=document.createElement('h2');
  title.id='project-title';
  title.textContent=$('h3',card).textContent;
  $('.category',info).after(title);
  $('.detail-body').replaceChildren(cover,info);
  $('.detail-foot span').textContent=(current+1)+' / '+cards.length;
  modal.style.setProperty('--hue',card.style.getPropertyValue('--hue'));
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
all('[data-project]').forEach(el=>{
  el.setAttribute('aria-haspopup','dialog');
  el.addEventListener('click',()=>showCard(cards.indexOf($('#work-'+el.dataset.project))));
});
$('.previous').onclick=()=>showCard(current-1);
$('.next').onclick=()=>showCard(current+1);
$('.close').onclick=()=>modal.close();
modal.addEventListener('click',e=>{
  const box=modal.getBoundingClientRect();
  if(e.target===modal&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))modal.close();
});
modal.addEventListener('close',()=>{scheduleLayout()});
const views=all('.views button');
views.forEach((button,i)=>button.onclick=()=>{
  gallery.classList.toggle('as-list',i===1);
  views.forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
  layout();
});
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      paintCover(entry.target);observer.unobserve(entry.target);
    }
  },{rootMargin:'95% 0px'});
  cards.forEach(card=>observer.observe(card));
}else cards.forEach(paintCover);

// Project covers are drawn once at a shared resolution, then reused by the dialog.
function paintCover(card) {
  const surface = $('canvas',card);
  if (surface.dataset.painted) return;
  const c=surface.getContext('2d');
  if (!c) return;
  const hue=card.style.getPropertyValue('--hue');
  const {PI,cos,sin}=Math, tau=2*PI;
  function path(points,stroke=hue,width=1,fill='') {
    c.beginPath();
    for(const [x,y] of points) c.lineTo(x,y);
    finish(stroke,width,fill);
  }
  function finish(stroke,width,fill){
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  function ring(x,y,w,h,angle=0,color=hue,width=1,fill='') {
    c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);finish(color,width,fill);
  }
  function dot(x,y,r,color=hue){ring(x,y,r,r,0,'',0,color)}
  function rect(x,y,w,h,r,fill,stroke='',width=2){
    c.beginPath();
    if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
    finish(stroke,width,fill);
  }
  function light(x,y,r,color=hue){
    const gradient=c.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color+'55');gradient.addColorStop(1,color+'00');
    c.fillStyle=gradient;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function metallic(x,y,w,h){
    const g=c.createLinearGradient(x,y,x+w,y+h);
    g.addColorStop(0,'#fff');g.addColorStop(.4,hue);g.addColorStop(.85,hue+'88');g.addColorStop(1,'#fff');
    return g;
  }
  c.save();c.translate(400,230);c.lineJoin='round';c.lineCap='round';
  for(let x=-390;x<400;x+=24)for(let y=-220;y<230;y+=24)dot(x,y,1.2,'#ffffff25');
  light(0,0,247);
  switch(card.id){
    case 'work-ai':
      c.rotate(-.34);
      c.globalCompositeOperation='lighter';
      for(let i=0;i<104;i++){
        const a=i/104*tau,curves=[];
        for(let j=0;j<=220;j++){
          const t=j*tau/220, u=3*t+a;
          const r=119+45*cos(u)+18*sin(t*4);
          const x=r*cos(t)*1.11, y=r*sin(t)*.78+40*sin(u);
          curves.push([x,y]);
          if((i+j*5)%31===0)dot(x,y,1.45,hue+'99');
        }
        path(curves,hue+'42',1.25);
      }
      for(let i=0;i<240;i++){
        const r=210+68*sin(i*264.5),x=r*cos(i*3.68)*1.3,y=r*sin(i*3.68)*.85;
        dot(x,y,.45+(i%4)*.42,hue+'98');
      }
      break;
    case 'work-maps':
      c.translate(0,-20);c.scale(.94,.94);
      c.save();c.translate(0,54);c.scale(1,.53);c.rotate(-.64);
      for(let i=2;i>=0;i--){
        const k=i*35;rect(-172-k,-172+k,344,344,25,i?'#16130f':'#392918',i?hue+'aa':hue,i?2:4);
      }
      c.clip();
      for(let i=-190;i<180;i+=55)for(let j=-190;j<180;j+=48){
        rect(i,j,48,41,5,((i+j)%3)?'#624624':'#906531');
      }
      path([[-210,-105],[-43,-105],[63,100],[212,100]],'#201916',24);
      path([[-210,-105],[-43,-105],[63,100],[212,100]],'#e1bf84',5);
      path([[-60,133],[-60,39],[0,39],[0,0]],'#fff6d4',11);
      dot(-60,133,16,'#fff');dot(-60,133,9,'#eb8621');
      ring(0,0,46,46,0,hue,3,hue+'44');dot(0,0,14,'#fff');c.restore();
      c.beginPath();c.moveTo(0,49);c.bezierCurveTo(-32,12,-84,-45,-84,-91);
      c.arc(0,-91,84,PI,tau);c.bezierCurveTo(84,-45,32,12,0,49);
      finish('#fff0ca',3,metallic(-80,-175,160,200));
      dot(0,-91,36,'#392209');ring(0,-91,36,36,0,'#fff2d1',3);
      break;
    case 'work-law':
      c.rotate(-.31);
      ring(0,0,249,60,0,hue+'88',2);dot(0,0,162,'#0c2033');
      c.save();c.clip();light(115,-105,235);
      for(let i=-6;i<=6;i++){
        const a=i*PI/14;ring(0,0,Math.max(.1,162*Math.abs(sin(a))),162,0,hue+'63',1.2);
        const y=162*sin(a);path([[-165,y],[165,y]],hue+'66',1.5);
      }
      const land=[[-99,-38,35,32],[-60,-32,37,39],[-36,10,42,32],[-28,59,28,57],[8,-86,23,33],[48,-82,59,26],[96,-57,56,33],[57,-26,24,44],[117,65,32,26],[24,89,6,18],[-131,-96,16,33],[-41,-86,9,17],[104,8,10,8]];
      for(let y=-161;y<162;y+=6)for(let x=-162;x<162;x+=6){
        const dx=8*sin(.11*y+.19*x),dy=6*sin(x*.1-y*.2);
        if(land.some(([a,b,w,h])=>((x+dx-a)/w)**2+((y+dy-b)/h)**2<1))
          dot(x,y,2.2,'#bceaff');
      }
      c.restore();
      ring(0,0,162,162,0,hue,4);c.beginPath();c.ellipse(0,0,249,60,0,0,PI);finish('#e5f6ff',3);
      dot(214,30,10);dot(-210,-32,6,'white');
      break;
    case 'work-flower':
      for(let layer=0;layer<7;layer++){
        const count=14-layer,r=189-layer*24;
        for(let j=0;j<count;j++){
          c.save();c.rotate(j*tau/count+.53*layer);
          const g=c.createLinearGradient(0,0,0,-r);
          g.addColorStop(0,'#260e23');g.addColorStop(.52,'#a12660');g.addColorStop(.9,hue);g.addColorStop(1,'#ffe8da');
          c.beginPath();c.moveTo(0,0);
          c.bezierCurveTo(-.8*r,-r*.69,-.13*r,-1.16*r,.23*r,-.96*r);
          c.bezierCurveTo(.42*r,-.67*r,.21*r,-.47*r,0,0);
          finish('#ffc1da88',1.8,g);
          for(let q=-4;q<=4;q++){
            c.beginPath();c.moveTo(0,0);c.quadraticCurveTo((q/26-.15)*r,-r*.6,(q/18+.02)*r,-r*.92);finish('#ffe2d229',1);
          }
          c.restore();
        }
      }
      for(let i=0;i<88;i++)dot(2.45*Math.sqrt(i)*cos(2.4*i),2.45*Math.sqrt(i)*sin(2.4*i),2.9,i%2?'#ffdc86':'#ff9640');
      break;
    case 'work-live':
      for(let k=0;k<3;k++){
        const offset=[-158,159,0][k];
        c.save();c.translate(offset,k===2?20:-24);c.rotate(offset*.0013);
        rect(-125,-85,250,170,18,k===2?'#431916':'#28191a',hue,3);
        for(let j=0;j<5;j++){
          const line=[];
          for(let x=-121;x<123;x+=3)line.push([x,24*sin((x+offset)/44+j*.32)+20+j*7]);
          path(line,hue+'60',2);
        }
        dot(-95,-58,6);path([[-79,-58],[-42,-58]],hue,5);
        if(k===2){dot(0,0,45,hue);path([[-11,-19],[21,0],[-11,19]],'#190d0d',4,'#190d0d')}
        c.restore();
      }
      for(let i=-18;i<=18;i++){
        const height=5+25*(.5+.5*cos(i*1.8))*(.5+.5*cos(.56*i));path([[i*11,155-height],[i*11,155+height]],hue,5)
      }
      break;
    case 'work-search':
      c.rotate(-.14);
      for(let j=0;j<4;j++)rect(-258,-62-j*6,516,114,57,'#231b38',hue+'99',2);
      for(let x=-195;x<=75;x+=21)dot(x,-30,5,hue);
      c.translate(82,-17);c.rotate(.07);
      path([[74,74],[165,168]],'#160e26',47);path([[74,74],[165,168]],metallic(70,60,99,103),36);
      ring(0,0,110,110,0,metallic(-100,-100,180,200),18,'#1e1037d9');
      light(-45,-48,125);ring(0,0,93,93,0,'#ffffff88',2);
      for(let i=-1;i<2;i++)dot(i*35,0,8,'#f5eaff');
      break;
    case 'work-chat':
      for(let i=1;i>=0;i--){
        const x=i?-187:-62,y=i?-122:-55;
        c.save();c.translate(x,y);c.scale(i?1:-1,1);
        if(!i)c.translate(-246,0);
        const g=metallic(0,0,200,200);
        path([[24,130],[24,200],[95,136]],hue,4,i?'#35220f':hue);
        rect(0,0,246,162,46,'#271a10',hue,4);
        if(!i)rect(0,0,246,162,46,g,hue,4);
        for(let j=0;j<3;j++)dot(j*42+81,81,10,i?hue:'#301b07');
        c.restore();
      }
      break;
    case 'work-launcher':
      c.scale(.92,.92);
      c.rotate(-.24);
      for(let j=3;j>=0;j--){
        c.save();c.translate(j*33-46,j*20-32);
        rect(-105,-167,210,334,31,'#102726',hue,2);
        if(!j){
          rect(-31,-154,62,10,5,hue);
          for(let i=0;i<9;i++)rect(-78+(i%3)*57,-83+Math.floor(i/3)*63,41,41,12,i%3===0?hue:metallic(-32,-43,64,99));
          rect(-69,115,138,15,8,'#cefff2');
        }
        c.restore()
      }
      break;
    case 'work-list':
      c.translate(15,-10);c.scale(.95,.95);
      c.rotate(.17);
      for(let j=2;j>=0;j--){
        c.save();c.rotate(-j*.22);c.translate(-139-j*32,-142+j*12);
        rect(0,0,285,281,21,'#171830',hue,3);
        if(!j){
          dot(51,48,20);path([[97,38],[220,38]],hue,10);path([[97,62],[161,62]],hue+'99',7);
          for(let i=0;i<3;i++){
            const k=101+53*i;rect(34,k,28,28,5,hue);
            path([[40,k+14],[47,k+21],[56,k+8]],'#131525',4);
            path([[86,k+14],[242-i*19,k+14]],'#eeeefe',7);
          }
        }
        c.restore()
      }
  }
  c.restore();
  surface.dataset.painted='1';
}

// All motion is a function of scroll position. Nothing advances on a timer.
const draft=$('#draft'), knot=$('#knot'), follow=$('#follow');
const pen=draft.getContext('2d');
const marker=$('#reading');
const heading=$('h1');
const orbit=$('.orbit');
const nameTag=$('.gozie'), codeTag=$('.code'), designTag=$('.designer');
const heroParts=all('.intro .name, .intro .actions, .now button');
const photo=$('.print img');
const inks=['#ba99ff','#64c6ff','#ffc86c','#ff8065','#72ebc8','#f9aacc'];
const sequences=all('.sequence');
const rowShells=all('.row-shell');
const drawings=all('[data-draw]').map((el,i)=>({el,i,card:el.classList.contains('project')}));
let vw=0,vh=0,head=0,total=0,frame=0,layoutFrame=0,track=[],stops=[],cloud=[],activeSection;
let lastKnot='',lastFollow='';
const offsets=new Map();
const docY=el=>el.getBoundingClientRect().top+window.scrollY;
function sizeCanvas(el,w,h){
  const scale=Math.min(2,devicePixelRatio||1);
  el.width=Math.max(1,Math.round(w*scale));
  el.height=Math.max(1,Math.round(h*scale));
  el.getContext('2d')?.setTransform(scale,0,0,scale,0,0);
}
function pin(shell,stage,run,top){
  shell.style.setProperty('--run',run+'px');
  shell.style.setProperty('--pin',top+'px');
  (shell.classList.contains('sequence')?shell:stage).classList.toggle('pinned',run>0);
  const record={shell,stage,run,top};
  track.push(record);
  offsets.set(shell,record);
}
function layout(){
  head=topBar.offsetHeight;
  vw=root.clientWidth;vh=innerHeight;
  const area=vh-head;
  const stableHeight=Math.min(area,Math.round($('.screen-height').getBoundingClientRect().height)||area);
  track=[];offsets.clear();
  sequences.forEach(shell=>{
    const stage=$('.stage',shell);
    const fits=stage.offsetHeight<=area+2;
    const span=shell.id==='home' ? .43 : shell.id==='contact' ? .58 : .36;
    pin(shell,stage,animated&&fits?Math.round(stableHeight*span):0,head);
  });
  for(const shell of rowShells){
    const stage=$('.project-row',shell), h=stage.offsetHeight;
    const eligible=animated && !gallery.classList.contains('as-list') && h>0 && h<area*.87;
    pin(shell,stage,eligible?Math.round(.18*area):0,head+Math.round((area-h)*.47));
  }
  // Padding changes before a scene move every later scene, so measure after pinning.
  for(const entry of track){
    const top=entry.top;
    entry.start=docY(entry.shell)-top;
    entry.end=entry.start+entry.run;
  }
  stops=sections.map(s=>docY(s)-head);
  total=Math.max(1,root.scrollHeight-vh);
  sizeCanvas(draft,vw,vh);
  sizeCanvas(knot,knot.clientWidth,knot.clientHeight);
  sizeCanvas(follow,follow.clientWidth,follow.clientHeight);
  lastKnot=lastFollow='';
  for(const item of drawings){
    const el=item.el, shell=el.closest('.sequence,.row-shell'),entry=offsets.get(shell);
    const rect=el.getBoundingClientRect();
    const dist=entry?.run?rect.top-entry.stage.getBoundingClientRect().top:0;
    const docTop=entry?.run?entry.start+entry.top+dist:rect.top+scrollY;
    item.start=docTop-vh+Math.min(25,rect.height*.15);
    item.end=item.start+Math.min(.48*area,Math.max(.24*area,rect.height*.86));
    if(entry?.run){
      const fraction=clamp(dist/area);
      const delay=item.card?(cards.indexOf(el)%3)*.09:fraction*.33;
      item.start+=delay*area*.62;
      item.end=entry.start+entry.run*(item.card ? .44+delay*2 : .02+fraction*.92);
      if(el.classList.contains('display'))item.end=entry.start-.06*area;
      if(entry.shell.id==='contact')item.end=entry.start+entry.run*(.45+fraction*.56);
    }
    if(item.card && entry?.run && cards.indexOf(el)<3 && docTop+rect.height<stops[2]+vh-20)
      item.end=Math.min(item.end,stops[2]-2);
    if(item.card && gallery.classList.contains('as-list'))item.end=item.start+.19*area;
    item.end=Math.min(total,item.end);
    item.start=Math.min(item.start,item.end-44);
  }
  motion.setAttribute('aria-pressed',String(animated));
  motion.textContent='Scroll effects '+(animated?'on':'off');
  $('.scroll span').textContent=animated?'Scroll to build':'About me';
  paint();
}
function scheduleLayout(){
  if(!layoutFrame)layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;layout()});
}
function schedule(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()});
}
function progress(record,y){
  if(record.run)return clamp((y-record.start)/record.run);
  return clamp((y-record.start+vh*.35)/Math.max(1,record.stage.offsetHeight*.56));
}

// A small projected torus knot, made from circles perpendicular to its centreline.
function renderKnot(t){
  const w=knot.clientWidth,h=knot.clientHeight,key=t.toFixed(3)+accent;
  if(key===lastKnot||!w||!h)return;
  lastKnot=key;
  const c=knot.getContext('2d');if(!c)return;
  const {sin,cos,PI}=Math;
  c.clearRect(0,0,w,h);
  c.save();c.translate(w/2,h/2);
  const scale=Math.min(w/6.9,h/3.2);
  const phase=t*2.8;
  function point(u,v){
    const l=1.08+.42*cos(3*u+phase)+.27*cos(v);
    const x=l*cos(2*u),y=l*sin(2*u),z=.55*sin(3*u+phase)+.27*sin(v);
    return [x*1.93*scale,(y*.51+z*.76)*scale,z*.75-y*.55];
  }
  for(let i=0;i<180;i++){
    const u=i/180*2*PI;
    c.beginPath();
    for(let j=0;j<=22;j++){
      const [x,y]=point(u,j*PI/11);
      c.lineTo(x,y);
    }
    c.strokeStyle=accent;c.globalAlpha=.49+.25*point(u,0)[2];c.lineWidth=.9;c.stroke();
  }
  c.restore();
}

// Stable, evenly sampled destinations for the 760 tiny pointer silhouettes.
function makeCloud(){
  const mask=document.createElement('canvas');
  mask.width=980;mask.height=200;
  const ctx=mask.getContext('2d',{willReadFrequently:true});
  if(!ctx)return;
  ctx.font='700 265px Condensed, Impact, sans-serif';
  const metrics=ctx.measureText('FOLLOW');
  ctx.scale(962/metrics.width,184/(metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent||190));
  ctx.fillText('FOLLOW',6,metrics.actualBoundingBoxAscent+5);
  const pixels=ctx.getImageData(0,0,980,200).data;
  // Find a regular sampling interval close to the requested count.
  let dest=[];
  for(let gap=12;gap>=6;gap-=.18){
    dest=[];
    for(let j=0;j*gap<191;j++) for(let i=0;i*gap<970;i++){
      const x=Math.round((i+.4*(j%2))*gap+6),y=Math.round(j*gap+7);
      if(pixels[(y*980+x)*4+3]>120)dest.push([x,y]);
    }
    if(dest.length>=760)break;
  }
  if(!dest.length)return;
  cloud=Array.from({length:760},(_,i)=>{
    const [x,y]=dest[Math.floor(i*dest.length/760)];
    const a=i*2.399963, r=150+185*(1+Math.sin(i*66.74));
    return {x,y,dx:r*Math.cos(a),dy:r*.7*Math.sin(a),delay:(i*47%99)/330};
  });
  lastFollow='';follow.parentElement.classList.add('rendered');
}
function renderFollow(t){
  const key=t.toFixed(4)+accent;
  if(!cloud.length||key===lastFollow)return;
  lastFollow=key;
  const c=follow.getContext('2d');
  c.save();c.clearRect(0,0,follow.clientWidth,follow.clientHeight);
  c.scale(follow.clientWidth/1000,follow.clientHeight/218);
  cloud.forEach(({x,y,dx,dy,delay},i)=>{
    const k=1-ease(clamp((t-delay)/.7));
    const a=x+6+dx*k,b=y+7+dy*k;
    c.fillStyle=i%7===0?'#ffffff':accent;
    c.globalAlpha=1-k*.45;
    c.beginPath();c.moveTo(a-4.8,b-5.9);c.lineTo(a+6.5,b-.2);c.lineTo(a+.8,b+1);c.lineTo(a-1,b+6.7);c.closePath();c.fill();
  });
  c.restore();
}

function pointer(x,y,index,label,alpha=1){
  if(!pen||x<0||y<head||x>vw||y>vh)return;
  const ink=index%7===2?accent:inks[index%inks.length];
  const right=x+108>vw;
  pen.save();pen.translate(x,y);pen.globalAlpha=alpha;
  pen.fillStyle=ink;pen.strokeStyle='#141518';pen.lineJoin='round';pen.lineWidth=1.3;
  pen.beginPath();const side=right?-1:1,size=label?1:.7;
  pen.moveTo(0,0);pen.lineTo(side*20*size,9*size);pen.lineTo(side*10*size,12*size);
  pen.lineTo(side*7*size,21*size);pen.closePath();pen.fill();pen.stroke();
  if(label){
    pen.font='bold 13px DM, sans-serif';
    const w=pen.measureText(label).width+18;
    const left=right?-w-15:15;
    pen.beginPath();
    if(pen.roundRect)pen.roundRect(left,18,w,23,7);else pen.rect(left,18,w,23);
    pen.fill();pen.fillStyle='#101114';pen.fillText(label,left+9,34);
  }
  pen.restore();
}
function drawFrame(rect,t,index,caption,tagged){
  const {left:x,top:y,width:w,height:h}=rect;
  if(!pen||y+h<head||y>vh||!w||!h)return;
  const stroke=clamp(t/.3), reveal=ease(clamp((t-.22)/.73));
  const alpha=clamp(t*8)*clamp((1-t)*5);
  const blue='#75b5ff';
  pen.save();pen.globalAlpha=alpha;
  pen.fillStyle='#6db3ff1c';
  pen.fillRect(x+w*reveal,y,w*(1-reveal),h);
  pen.strokeStyle=blue;pen.lineWidth=1.25;
  // Two builders start at opposite corners, meeting on the far edge.
  const step=stroke*(w+h), dx=Math.min(w,step),dy=Math.max(0,step-w);
  pen.beginPath();
  pen.moveTo(x,y);pen.lineTo(x+dx,y);pen.lineTo(x+dx,y+dy);
  pen.moveTo(x+w,y+h);pen.lineTo(x+w-dx,y+h);pen.lineTo(x+w-dx,y+h-dy);
  pen.stroke();
  if(reveal>0){
    pen.beginPath();pen.moveTo(x+w*reveal,y);pen.lineTo(x+w*reveal,y+h);pen.stroke();
  }
  for(const [cx,cy] of [[x,y],[x+w,y+h],[x+dx,y+dy],[x+w-dx,y+h-dy]]){
    pen.fillStyle='#121b25';pen.fillRect(cx-3,cy-3,6,6);pen.strokeRect(cx-3,cy-3,6,6);
  }
  if(w>170&&h>85&&t<.88){
    const metrics=Math.round(w)+' × '+Math.round(h);
    pen.font='12px Mono, monospace';
    const lw=pen.measureText(metrics).width+12;
    pen.fillStyle=blue;pen.fillRect(x+(w-lw)/2,y+h-10,lw,19);
    pen.fillStyle='#08182d';pen.fillText(metrics,x+(w-lw)/2+6,y+h+4);
  }
  pen.restore();
  const px=t<.27?x+w-dx:x+w*reveal,py=t<.27?y+h-dy:y+h;
  pointer(px,py,index,tagged?caption:'',alpha);
  pointer(t<.3?x+dx:x+w*reveal,t<.3?y+dy:y,index+1,'',alpha);
  if(h>120&&w>250)pointer(x+w,y+h*(1-t),index+3,'',alpha);
}

function paintHero(y){
  const rec=offsets.get($('#home'));
  if(y>rec.end+rec.stage.offsetHeight+60)return;
  const t=animated?ease(clamp((y-rec.start)/(rec.run||vh*.42))):0;
  heading.style.setProperty('--slice',(t*100)+'%');
  designTag.style.translate=(-t*vw*(small.matches ? .55 : .66))+'px '+(-t*7)+'px';
  codeTag.style.translate=(t*vw*(small.matches ? .018 : .033))+'px '+(-t*Math.min(vh*.13,112))+'px';
  nameTag.style.translate=(t*vw*(small.matches?-.036:.04))+'px '+(t*Math.min(119,vh*.14))+'px';
  orbit.style.transform='rotate('+(-4+t*17)+'deg)';
  photo.style.filter='grayscale('+(1-t)+') contrast('+(1.21-t*.18)+') brightness('+(1.12-t*.13)+')';
  if(t>0&&t<1&&pen){
    // The type, actions and current projects keep their content while the
    // cursor team draws the blueprint and applies colour to the portrait.
    heroParts.forEach((el,i)=>{
      const start=[.02,.18,.12,.21,.30][i],p=clamp((t-start)/.62);
      if(p<=0||p>=1)return;
      const r=el.getBoundingClientRect();
      if(r.width===0)return;
      drawFrame(r,p,2+i,['Name','Links','Grid','Map','Data'][i],i===4||i===1);
    });

    const r=heading.getBoundingClientRect(),x=r.right-t*r.width;
    const alpha=clamp(t*10)*clamp((1-t)*10);
    pen.save();pen.strokeStyle='#75b5ff';pen.globalAlpha=alpha;
    // Keep the centre of the scan above the face at every width.
    const face=$('.print').getBoundingClientRect();
    const acrossFace=x>face.left+face.width*.23-75 && x<face.right-face.width*.23+10;
    const baseline=acrossFace?Math.min(face.top-3,r.bottom+8):r.bottom+8;
    pen.beginPath();pen.moveTo(x,r.top-8);pen.lineTo(x,baseline);pen.stroke();
    pen.restore();
    pointer(x,baseline,1,acrossFace?'':'Type',alpha);
    if(t<.48||t>.92)pointer(x,r.top-12,5,'',alpha);
    if(!small.matches)pointer(x,r.top+r.height*.45,3,'',alpha);
  }
}

function paint(){
  const y=Math.max(0,scrollY);
  pen?.clearRect(0,0,vw,vh);
  marker.style.transform='scaleX('+clamp(y/total)+')';
  const active=y>=total-2?4:Math.max(0,stops.filter(s=>s<=y+(vh-head)*.33).length-1);
  if(activeSection!==active){
    navLinks.forEach((a,i)=>i===active?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
    activeSection=active;
  }
  paintHero(y);
  const bio=offsets.get($('#about'));
  if(y>bio.start-vh && y<bio.end+bio.stage.offsetHeight)
    renderKnot(animated?clamp((y-bio.start+vh*.65)/(bio.stage.offsetHeight+bio.run+vh*.45)):1);
  const end=offsets.get($('#contact'));
  if(y>end.start-vh-20){
    const endOfWord=end.start+end.run*.85;
    renderFollow(animated?clamp((y-end.start+vh*.48)/Math.max(1,endOfWord-end.start+vh*.48)):1);
  }
  let tags=0;
  for(const item of drawings){
    const {el,i,start,end}=item;
    const t=(!animated||el.contains(document.activeElement))?1:clamp((y-start)/(end-start));
    if(t===item.last&&(t===1||t===0)) continue;
    item.last=t;
    const clip=t===1?'':'inset(0 '+(100-100*ease(clamp((t-.22)/.73))).toFixed(2)+'% 0 0)';
    if(t>0&&t<1){
      const role=item.card?['Build','Style','Code'][cards.indexOf(el)%3]:el.dataset.draw;
      drawFrame(el.getBoundingClientRect(),t,i,role,tags++<(small.matches?2:3));
    }
    el.style.clipPath=clip;
  }
}

function anchorY(section){
  const entry=offsets.get(section);
  return section===sections[0]?0:Math.min(total,entry?entry.end:docY(section)-head);
}
function jump(section,smooth){
  const y=anchorY(section);
  window.scrollTo({top:y,behavior:smooth&&animated?'smooth':'instant'});
  schedule();
}
function syncHash(){
  const section=sections.find(s=>'#'+s.id===location.hash);
  if(section)jump(section,false);
}
all('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const hash=a.getAttribute('href'), section=$(hash);
  if(!sections.includes(section))return;
  e.preventDefault();setMenu(false);
  if(location.hash!==hash)history.pushState(null,'',hash);
  section.setAttribute('tabindex','-1');
  section.focus({preventScroll:true});
  jump(section,true);
}));
window.addEventListener('hashchange',syncHash);
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',scheduleLayout,{passive:true});
window.addEventListener('pageshow',scheduleLayout);
function setMotion(value){
  const section=sections[activeSection]||sections[0];
  animated=value;
  layout();
  jump(section,false);
}
motion.onclick=()=>{
  savePref('motion',animated?'off':'on');
  setMotion(!animated);
};
reduce.addEventListener('change',()=>setMotion(!reduce.matches));
// Restore ordinary document flow if enhanced painting becomes unavailable.
function gracefulFallback(){
  animated=false;
  for(const item of drawings)item.el.style.clipPath='';
  all('.pinned').forEach(el=>el.classList.remove('pinned'));
  draft.hidden=true;
  $('.formation').classList.remove('rendered');
  root.classList.remove('enhanced');
}
window.addEventListener('error',event=>{
  if(event.filename?.includes('cursor-build.js'))gracefulFallback();
});
root.classList.add('enhanced');
makeCloud();
layout();
if('ResizeObserver' in window){
  const observer=new ResizeObserver(scheduleLayout);
  all('.stage,.project-row,.work-header').forEach(el=>observer.observe(el));
}
document.fonts.ready.then(()=>{
  makeCloud();
  layout();
});
window.addEventListener('load',()=>{
  layout();
  if(location.hash && performance.getEntriesByType('navigation')[0]?.type!=='back_forward') syncHash();
},{once:true});
})();
