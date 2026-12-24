(() => {
  'use strict';

  const $ = (selector, root=document) => root.querySelector(selector);
  const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const agentLayer = $('#agentLayer');
  const followCanvas = $('#followCanvas');
  const roles = ['PLAN','TYPE','DRAW','LAYOUT','BUILD','STYLE','DETAIL','CHECK','REVIEW','VERIFY','TEST','POLISH','MOTION','COPY','FORM','TRACE','SHIP','FINISH'];
  const colors = ['#eaff32','#ff5d61','#72d8ff','#c29cff','#68e0bf','#ffa86b','#f5f0e6','#9cb7ff','#f5a9da','#d4ec83','#ff8e71','#91e2ff','#e0c1ff','#c9ff70','#ffc66b','#f2a5a5','#a7e4cb','#f1efdf'];

  const agents = [];
  const items = [];
  let rafId = 0;
  let previousY = window.scrollY || 0;
  let previousTime = performance.now();
  let lastDirection = 0;
  let accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#eaff32';
  let followContext = null;
  let followWidth = 0;
  let followHeight = 0;
  let followDpr = 1;
  let followPoints = [];

  function cursorSVG() {
    return '<svg viewBox="0 0 22 28" aria-hidden="true"><path d="M2 1L2 22L7.5 16.5L12 26L16 24L11.4 14.9L20 14.6Z"/></svg>';
  }

  function setStatus(state, detail) {
    const label = $('#buildState');
    const status = $('#buildStatus');
    if (label) label.textContent = state;
    if (status) status.innerHTML = '18 CURSORS <span>' + state + '</span>' + (detail ? ' / <span>' + detail + '</span>' : '');
  }

  function createAgents() {
    roles.forEach((role, index) => {
      const agent = document.createElement('div');
      agent.className = 'agent';
      agent.style.setProperty('--agent-color', colors[index]);
      agent.innerHTML = cursorSVG() + '<span class="agent-tag">' + role + '</span>';
      agentLayer.appendChild(agent);
      agents.push(agent);
    });
    const count = $('#agentCount');
    if (count) count.textContent = String(agents.length);
  }

  // Each content section becomes a long scroll runway containing one sticky viewport.
  // The viewport itself stays still while the visitor's scroll input builds its contents.
  function createPinnedScenes() {
    const scenes = $$('main > [data-section]');
    scenes.forEach((shell) => {
      if ($('.scene-stage', shell)) return;
      const originalClasses = [...shell.classList].filter(name => name !== 'scene-shell');
      const stage = document.createElement('div');
      stage.className = 'scene-stage ' + originalClasses.join(' ');
      stage.dataset.sceneStage = '';
      while (shell.firstChild) stage.appendChild(shell.firstChild);
      shell.className = 'scene-shell';
      shell.appendChild(stage);
      shell.dataset.pinnedScene = '';
      shell.style.height = Math.max(window.innerHeight * 2, window.innerHeight + 700) + 'px';
    });
  }

  function markNestedContent() {
    $$('[data-build="box"]').forEach(parent => {
      const selectors = 'h2,h3,p,strong,em,small,.project-art,.project-tags,.project-open,.stack-badges';
      $$(selectors, parent).forEach(child => {
        if (child.hasAttribute('data-build') || child.closest('[data-build]') !== parent) return;
        child.dataset.build = child.classList.contains('project-art') ? 'media' : 'type';
        child.dataset.order = String(Number(parent.dataset.order || 10) + 1);
      });
    });
  }

  function headerHeight() {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) ||
      ($('#siteHeader')?.getBoundingClientRect().height || 76);
  }

  function buildDuration(element, rect) {
    const kind = element.dataset.build || 'type';
    if (kind === 'box') return clamp((rect.width + rect.height) * .22, 190, 440);
    if (kind === 'media') return clamp(Math.max(rect.width, rect.height) * .65, 180, 380);
    return clamp(rect.width * .36 + rect.height * .7, 130, 340);
  }

  function createOutline(element) {
    let svg = element.querySelector(':scope > .swarm-outline');
    if (svg) return svg;

    const rect = element.getBoundingClientRect();
    const width = Math.max(2, rect.width);
    const height = Math.max(2, rect.height);
    const inset = 1.5;

    if (getComputedStyle(element).position === 'static') element.style.position = 'relative';

    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'swarm-outline');
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M ' + inset + ' ' + inset + ' H ' + (width-inset) + ' V ' + (height-inset) + ' H ' + inset + ' Z');
    const perimeter = 2 * ((width - inset * 2) + (height - inset * 2));
    path.style.strokeDasharray = String(perimeter);
    path.style.strokeDashoffset = String(perimeter);
    path.style.stroke = accent;

    svg.dataset.perimeter = String(perimeter);
    svg.appendChild(path);
    element.appendChild(svg);
    return svg;
  }

  function measureAndSizeScenes() {
    items.length = 0;
    const buildElements = $$('[data-build]').filter(element =>
      !element.closest('.build-controls,.build-status,.agent-layer,.real-cursor')
    );

    // First pass: determine how far each scene needs to remain pinned.
    const extents = new Map();
    buildElements.forEach(element => {
      const shell = element.closest('[data-pinned-scene]');
      if (!shell) return;
      const stage = $('.scene-stage', shell);
      if (!stage) return;
      const rect = element.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const duration = buildDuration(element, rect);
      const childOffset = rect.top - stageRect.top;
      const endOffset = childOffset + duration + 60;
      extents.set(shell, Math.max(extents.get(shell) || 0, endOffset));
    });

    const stageHeight = Math.max(240, window.innerHeight - headerHeight());
    extents.forEach((extent, shell) => {
      // Sticky duration = shell height minus the sticky viewport height.
      shell.style.height = (stageHeight + Math.max(extent, window.innerHeight * .55)) + 'px';
    });

    // Second pass: refresh absolute document coordinates after every scene runway has a final size.
    buildElements.forEach((element, index) => {
      const rect = element.getBoundingClientRect();
      const kind = element.dataset.build || 'type';
      const isFixedHeader = !!element.closest('.site-header');
      const shell = element.closest('[data-pinned-scene]');
      let absoluteTop;
      if (isFixedHeader) {
        absoluteTop = rect.top;
      } else if (shell) {
        const stage = $('.scene-stage', shell);
        const shellDocumentTop = shell.getBoundingClientRect().top + window.scrollY;
        const stageRect = stage.getBoundingClientRect();
        // Use the element's offset inside the sticky stage, not its temporary viewport position.
        absoluteTop = shellDocumentTop + (rect.top - stageRect.top);
      } else {
        absoluteTop = rect.top + window.scrollY;
      }
      const duration = buildDuration(element, rect);
      if (kind === 'box') createOutline(element);
      element.style.visibility = 'visible';
      element.style.transition = 'none';
      if (getComputedStyle(element).display === 'inline') element.style.display = 'inline-block';
      items.push({
        element,
        kind,
        start: absoluteTop - 45,
        duration,
        progress: 0,
        index
      });
    });
  }

  function applyItemProgress(item, progress) {
    const element = item.element;
    item.progress = progress;
    element.style.visibility = 'visible';

    if (item.kind === 'box') {
      const inset = (1 - progress) * 100;
      element.style.clipPath = 'inset(0 ' + inset + '% 0 0)';
      element.style.webkitClipPath = element.style.clipPath;

      const outline = element.querySelector(':scope > .swarm-outline');
      if (outline) {
        const path = outline.querySelector('path');
        const length = Number(outline.dataset.perimeter || 1);
        path.style.strokeDasharray = String(length);
        path.style.strokeDashoffset = String(length * (1 - progress));
        path.style.stroke = accent;
      }
    } else if (item.kind === 'media') {
      const radius = 76 * progress;
      element.style.clipPath = 'circle(' + radius + '% at 50% 50%)';
      element.style.webkitClipPath = element.style.clipPath;
    } else {
      const hidden = (1 - progress) * 100;
      element.style.clipPath = 'inset(0 ' + hidden + '% 0 0)';
      element.style.webkitClipPath = element.style.clipPath;
    }
  }

  function pointOnOutline(rect, progress) {
    const inset = 2;
    const width = Math.max(1, rect.width - inset * 2);
    const height = Math.max(1, rect.height - inset * 2);
    const perimeter = 2 * (width + height);
    let distance = clamp(progress, 0, 1) * perimeter;

    if (distance <= width) return {x: rect.left + inset + distance, y: rect.top + inset};
    distance -= width;
    if (distance <= height) return {x: rect.right - inset, y: rect.top + inset + distance};
    distance -= height;
    if (distance <= width) return {x: rect.right - inset - distance, y: rect.bottom - inset};
    distance -= width;
    return {x: rect.left + inset, y: rect.bottom - inset - distance};
  }

  function pointForAgent(item, index) {
    const rect = item.element.getBoundingClientRect();
    const progress = clamp(item.progress - (index % agents.length) * .018, 0, 1);

    if (item.kind === 'box') return pointOnOutline(rect, progress);

    if (item.kind === 'media') {
      const angle = -Math.PI / 2 + progress * Math.PI * 2;
      const radius = Math.min(rect.width, rect.height) * .38;
      return {
        x: rect.left + rect.width / 2 + Math.cos(angle) * radius,
        y: rect.top + rect.height / 2 + Math.sin(angle) * radius
      };
    }

    return {
      x: rect.left + rect.width * progress,
      y: rect.top + rect.height * (.55 + ((index % 3) - 1) * .08)
    };
  }

  function moveAgent(agent, x, y, visible) {
    agent.classList.toggle('visible', visible);
    agent.style.opacity = visible ? '1' : '0';
    agent.style.transform = 'translate3d(' + (x - 2) + 'px,' + (y - 2) + 'px,0)';
  }

  function prepareFollow() {
    if (!followCanvas) return;
    const rect = followCanvas.getBoundingClientRect();
    followDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    followWidth = Math.max(1, rect.width);
    followHeight = Math.max(1, rect.height);
    followCanvas.width = Math.max(1, Math.floor(followWidth * followDpr));
    followCanvas.height = Math.max(1, Math.floor(followHeight * followDpr));
    followContext = followCanvas.getContext('2d');
    if (!followContext) return;

    followContext.setTransform(followDpr, 0, 0, followDpr, 0, 0);
    const offscreen = document.createElement('canvas');
    offscreen.width = followCanvas.width;
    offscreen.height = followCanvas.height;
    const offContext = offscreen.getContext('2d');
    offContext.setTransform(followDpr, 0, 0, followDpr, 0, 0);
    const fontSize = Math.min(followHeight * .72, followWidth / 6.4);
    offContext.font = '900 ' + fontSize + 'px Impact, Arial Black, sans-serif';
    offContext.textAlign = 'center';
    offContext.textBaseline = 'middle';
    offContext.fillStyle = '#fff';
    offContext.fillText('FOLLOW', followWidth / 2, followHeight / 2);

    const pixels = offContext.getImageData(0, 0, offscreen.width, offscreen.height).data;
    const coords = [];
    const step = Math.max(4, Math.round(6 * followDpr));
    for (let y = 0; y < offscreen.height; y += step) {
      for (let x = 0; x < offscreen.width; x += step) {
        if (pixels[(y * offscreen.width + x) * 4 + 3] > 120) coords.push({x:x/followDpr, y:y/followDpr});
      }
    }
    for (let i = coords.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [coords[i], coords[j]] = [coords[j], coords[i]];
    }

    followPoints = Array.from({length:760}, (_,i) => {
      const target = coords[i % Math.max(1, coords.length)] || {x:followWidth/2, y:followHeight/2};
      return {
        fromX:Math.random()*followWidth,
        fromY:Math.random()*followHeight,
        toX:target.x,
        toY:target.y,
        size:.75 + Math.random()*.65,
        shade:i%4
      };
    });
    drawFollow(0);
  }

  function drawCursorShape(context, x, y, size, color) {
    context.save();
    context.translate(x, y);
    context.scale(size / 14, size / 14);
    context.fillStyle = color;
    context.strokeStyle = '#080808';
    context.lineWidth = .65;
    context.beginPath();
    context.moveTo(0,0);
    context.lineTo(0,13);
    context.lineTo(3.4,9.7);
    context.lineTo(6.1,15);
    context.lineTo(8.2,14);
    context.lineTo(5.8,8.6);
    context.lineTo(11,8.2);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  function drawFollow(progress) {
    if (!followContext || !followPoints.length) return;
    const context = followContext;
    context.clearRect(0, 0, followWidth, followHeight);
    const shades = ['#f2f0e8','#ffffff','#d1d0c8',accent];
    followPoints.forEach(point => {
      const x = point.fromX + (point.toX - point.fromX) * progress;
      const y = point.fromY + (point.toY - point.fromY) * progress;
      drawCursorShape(context, x, y, point.size, shades[point.shade]);
    });
  }

  function updateBuild() {
    rafId = 0;
    const scrollPosition = window.scrollY || 0;
    const now = performance.now();
    const delta = scrollPosition - previousY;
    const elapsed = Math.max(1, now - previousTime);
    if (Math.abs(delta) > .25) lastDirection = delta > 0 ? 1 : -1;
    const velocity = Math.abs(delta) / elapsed;

    const activeItems = [];
    let sum = 0;
    items.forEach(item => {
      const progress = clamp((scrollPosition - item.start) / item.duration, 0, 1);
      applyItemProgress(item, progress);
      item.element.dataset.currentProgress = String(progress);
      sum += progress;

      if ((progress > 0 && progress < 1) || (progress === 0 && Math.abs(scrollPosition - item.start) < 85)) {
        activeItems.push(item);
      }
      if (followCanvas && item.element.contains(followCanvas)) drawFollow(progress);
    });

    agents.forEach((agent, index) => {
      if (!activeItems.length) {
        moveAgent(agent, -100, -100, false);
        return;
      }
      const item = activeItems[index % activeItems.length];
      const point = pointForAgent(item, index);
      moveAgent(agent, point.x, point.y, true);
    });

    const average = items.length ? sum / items.length : 0;
    const percent = $('#buildPercent');
    if (percent) percent.textContent = Math.round(average * 100) + '% BUILT';
    const state = lastDirection > 0 ? 'BUILDING' : lastDirection < 0 ? 'REVERSING' : 'HELD';
    const speedLabel = velocity < .08 ? 'SLOW' : velocity < .7 ? 'STEADY' : 'FAST';
    setStatus(state, speedLabel);

    previousY = scrollPosition;
    previousTime = now;
  }

  function scheduleUpdate() {
    if (!rafId) rafId = requestAnimationFrame(updateBuild);
  }

  function changeAccent(color) {
    accent = color;
    document.documentElement.style.setProperty('--accent', color);
    const rgb = color.replace('#','').match(/.{2}/g).map(value => parseInt(value,16));
    document.documentElement.style.setProperty('--accent-rgb', rgb.join(','));
    $$('.swatch').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.color.toLowerCase() === color.toLowerCase()));
    });
    items.forEach(item => {
      const outline = item.element.querySelector(':scope > .swarm-outline');
      if (outline) outline.querySelector('path').style.stroke = color;
    });
    scheduleUpdate();
  }

  function bindInterface() {
    $$('.swatch').forEach(button => button.addEventListener('click', () => changeAccent(button.dataset.color)));

    const toggle = $('#mobileToggle');
    if (toggle) {
      toggle.addEventListener('click', () => {
        const nav = $('#mobileNav');
        const open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(open));
        toggle.textContent = open ? 'CLOSE ×' : 'MENU +';
        measureAndSizeScenes();
        scheduleUpdate();
      });
    }

    $$('#mobileNav a').forEach(link => link.addEventListener('click', () => {
      $('#mobileNav').classList.remove('open');
      if (toggle) {
        toggle.setAttribute('aria-expanded', 'false');
        toggle.textContent = 'MENU +';
      }
    }));

    const reset = $('#resetBuild');
    if (reset) reset.addEventListener('click', () => window.scrollTo({top:0, behavior:'smooth'}));

    const realCursor = $('#realCursor');
    if (realCursor && matchMedia('(pointer:fine)').matches) {
      window.addEventListener('pointermove', event => {
        realCursor.style.opacity = '1';
        realCursor.style.transform = 'translate3d(' + (event.clientX - 2) + 'px,' + (event.clientY - 2) + 'px,0)';
      }, {passive:true});
      window.addEventListener('pointerleave', () => { realCursor.style.opacity = '0'; });
    }

    window.addEventListener('scroll', scheduleUpdate, {passive:true});
    window.addEventListener('resize', () => {
      measureAndSizeScenes();
      if (followCanvas) prepareFollow();
      scheduleUpdate();
    }, {passive:true});
    window.addEventListener('orientationchange', () => {
      measureAndSizeScenes();
      if (followCanvas) prepareFollow();
      scheduleUpdate();
    }, {passive:true});
    window.addEventListener('load', () => {
      measureAndSizeScenes();
      if (followCanvas) prepareFollow();
      scheduleUpdate();
    }, {once:true});
  }

  function init() {
    createPinnedScenes();
    markNestedContent();
    createAgents();
    measureAndSizeScenes();
    if (followCanvas) prepareFollow();
    document.documentElement.classList.add('swarm-ready');
    bindInterface();
    scheduleUpdate();
  }

  init();
})();