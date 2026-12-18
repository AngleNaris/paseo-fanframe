// Port of the supplied Arcane Wizard Logo. Keep SVG, glyph metrics and sparks
// in the same 540 × 180 coordinate system, even at small switch sizes.
import { almendra } from "./wordmark-font.js";

let serial = 0;

export function mountWordmark(host) {
  const document = host.ownerDocument;
  const view = document.defaultView;
  const id = "xhl-mark-" + ++serial;
  host.innerHTML = `
    <style>
      @font-face {font-family:Almendra;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,${almendra}) format("woff2")}
      .xhl-symbol {display:block;position:relative;width:100%;aspect-ratio:3;cursor:pointer;user-select:none}
      .xhl-symbol svg,.xhl-symbol canvas {position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
    </style>
    <span class="xhl-symbol" aria-hidden="true">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 180" aria-label="xHighLight">
      <defs>
        <!-- 重调后的专属巫师 x：字重收细匹配 Almendra 400，右上角拉长延伸凌空挑出 -->
        <g id="${id}-wizardX">
          <!-- 主捺：与 Almendra 400 一致的纤细笔锋 + 锐利斜切衬线 -->
          <path d="M 96 85 L 104 77 C 110 78, 116 83, 123 92 C 130 101, 137 109, 144 112 L 148 110 L 142 118 C 135 117, 128 111, 121 101 C 113 91, 106 84, 100 83 L 96 85 Z"/>
          <!-- 细斜挑：左下哥特尖足，右上大幅拉长并凌空挑向 (163, 46) -->
          <path d="M 93 118 L 98 112 C 106 107, 115 98, 124 86 C 134 73, 145 59, 152 52 L 163 46 L 155 58 C 146 66, 136 78, 126 91 C 117 103, 108 113, 102 118 L 93 118 Z"/>
        </g>

        <!-- 常驻沉静星银底字渐变 -->
        <linearGradient id="${id}-wordGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#DCE6F7"/>
          <stop offset="55%" stop-color="#A6B8D6"/>
          <stop offset="100%" stop-color="#6B80A6"/>
        </linearGradient>

        <linearGradient id="${id}-xGrad" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#96B4E6"/>
          <stop offset="50%" stop-color="#DCE6F7"/>
          <stop offset="100%" stop-color="#F5DF98"/>
        </linearGradient>

        <!-- Hover 专属：低饱和、高晶透的光学棱镜散射渐变 -->
        <linearGradient id="${id}-prismGrad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2="0" spreadMethod="repeat" gradientTransform="rotate(-24 270 90)">
          <stop offset="0%"   stop-color="#E2E8F0" stop-opacity="0.06"/>
          <stop offset="25%"  stop-color="#CFE8F7" stop-opacity="0.34"/>
          <stop offset="34%"  stop-color="#E4DBF8" stop-opacity="0.48"/>
          <stop offset="42%"  stop-color="#F7E3EE" stop-opacity="0.56"/>
          <stop offset="50%"  stop-color="#FFFFFF" stop-opacity="0.96"/>
          <stop offset="58%"  stop-color="#FFF5D8" stop-opacity="0.60"/>
          <stop offset="67%"  stop-color="#D7F2EC" stop-opacity="0.36"/>
          <stop offset="79%"  stop-color="#E2E8F0" stop-opacity="0.08"/>
          <stop offset="100%" stop-color="#E2E8F0" stop-opacity="0.06"/>
        </linearGradient>

        <!-- 偏竖长的神秘魔法光晕 -->
        <filter id="${id}-mysticGlow" filterUnits="userSpaceOnUse" x="0" y="0" width="540" height="180">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.6 13.5" result="tallAura"/>
          <feColorMatrix in="tallAura" type="matrix"
            values="1 0 0 0 0
                    0 1 0 0 0
                    0 0 1 0 0
                    0 0 0 0.88 0" result="softTallAura"/>
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.4 3.8" result="coreAura"/>
          <feMerge>
            <feMergeNode in="softTallAura"/>
            <feMergeNode in="coreAura"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>

        <!-- Hover 棱镜光专属竖向晶透光晕 -->
        <filter id="${id}-prismGlow" filterUnits="userSpaceOnUse" x="0" y="0" width="540" height="180">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.0 10.5" result="pTall"/>
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.0 2.6" result="pCore"/>
          <feMerge>
            <feMergeNode in="pTall"/>
            <feMergeNode in="pCore"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>

      <!-- A. 常驻沉静底字层（统一字重 400） -->
      <use id="${id}-baseX" href="#${id}-wizardX" fill="url(#${id}-xGrad)"/>
      <text id="${id}-baseText" x="156" y="116" fill="url(#${id}-wordGrad)" font-family="'Almendra', 'Palatino Linotype', 'Book Antiqua', Georgia, serif" font-size="70" font-weight="400" letter-spacing="1.4">HighLight</text>

      <!-- B. 10 个字母各自独立持续呼吸的发光层 -->
      <g id="${id}-litGroup">
        <use id="${id}-lit-0" href="#${id}-wizardX" opacity="0" filter="url(#${id}-mysticGlow)"/>
      </g>

      <!-- C. Hover 光学棱镜散射层 -->
      <g class="xhl-prism" id="${id}-prismWrap" opacity="0">
        <g transform="translate(-1.3, 0)" opacity="0.22" fill="#BAE6FD">
          <use href="#${id}-wizardX"/>
          <text x="156" y="116" font-family="'Almendra', 'Palatino Linotype', 'Book Antiqua', Georgia, serif" font-size="70" font-weight="400" letter-spacing="1.4">HighLight</text>
        </g>
        <g transform="translate(1.3, 0)" opacity="0.20" fill="#FDE6C4">
          <use href="#${id}-wizardX"/>
          <text x="156" y="116" font-family="'Almendra', 'Palatino Linotype', 'Book Antiqua', Georgia, serif" font-size="70" font-weight="400" letter-spacing="1.4">HighLight</text>
        </g>
        <g fill="url(#${id}-prismGrad)" filter="url(#${id}-prismGlow)">
          <use href="#${id}-wizardX"/>
          <text x="156" y="116" font-family="'Almendra', 'Palatino Linotype', 'Book Antiqua', Georgia, serif" font-size="70" font-weight="400" letter-spacing="1.4">HighLight</text>
        </g>
      </g>
    </svg>
    <canvas></canvas>
    </span>`;
  const mark = host.querySelector(".xhl-symbol");
  const target = host.closest('[role="switch"]') || mark;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const canvas = mark.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const layer = name => mark.querySelector(`#${id}-${name}`);
  const baseText = layer('baseText');
  const litGroup = layer('litGroup');
  const litX = layer('lit-0');
  const prismWrap = layer('prismWrap');
  const prismGrad = layer('prismGrad');

  const W = 540;
  const H = 180;
  const dpr = Math.min(view.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  const WORD = 'HighLight';
  const FONT_FAMILY = "'Almendra', 'Palatino Linotype', 'Book Antiqua', Georgia, serif";
  const PRISM_PERIOD = 400;

  const RISE_BASE_MS = 1100;
  const FADE_BASE_MS = 3200;

  const MAGIC_THEMES = [
    { hex: '#FDE68A', start: [255, 253, 236], end: [245, 158, 11]  }, // 星辉暖金
    { hex: '#7DD3FC', start: [240, 250, 255], end: [14,  165, 233] }, // 月光冰蓝
    { hex: '#D8B4FE', start: [250, 245, 255], end: [168, 85,  247] }, // 秘境浅紫
    { hex: '#A5B4FC', start: [238, 242, 255], end: [99,  102, 241] }, // 极光星靛
    { hex: '#FDBA74', start: [255, 248, 238], end: [245, 158, 11]  }  // 晨曦琥珀
  ];

  const PRISM_THEMES = [
    { start: [255, 255, 255], end: [204, 232, 248] },
    { start: [255, 255, 255], end: [228, 218, 248] },
    { start: [255, 255, 255], end: [252, 238, 204] },
    { start: [255, 255, 255], end: [210, 242, 236] }
  ];

  // 同步扩展 x 的火花发射范围以涵盖拉长的右上角锋芒
  const letterStates = [
    { index: 0, el: litX, box: { x: 94, y: 48, width: 66, height: 70 }, lastThemeIdx: -1, breath: null }
  ];
  const sparks = [];

  let isHovered = false;
  let hoverStrength = 0;
  let prismOffset = 0;
  let lastFrameTime = 0;
  let lastPickedIdx = 0;
  let nextAwakenAt = 0;

  function buildPerLetterLayers() {
    for (let i = 0; i < WORD.length; i++) {
      const pos = baseText.getStartPositionOfChar(i);
      const ext = baseText.getExtentOfChar(i);

      const el = document.createElementNS(SVG_NS, 'text');
      el.textContent = WORD[i];
      el.setAttribute('x', pos.x);
      el.setAttribute('y', pos.y);
      el.setAttribute('font-family', FONT_FAMILY);
      el.setAttribute('font-size', '70');
      el.setAttribute('font-weight', '400');
      el.setAttribute('letter-spacing', '1.4');
      el.setAttribute('opacity', '0');
      el.setAttribute('filter', `url(#${id}-mysticGlow)`);

      litGroup.appendChild(el);
      letterStates.push({
        index: i + 1,
        el,
        box: { x: ext.x, y: ext.y, width: ext.width, height: ext.height },
        lastThemeIdx: -1,
        breath: null
      });
    }
  }

  function spawnSingleSpark(box, theme) {
    const sx = box.x + box.width * (0.15 + Math.random() * 0.7);
    const sy = box.y + box.height * (0.12 + Math.random() * 0.76);

    const baseAngle = -Math.PI / 2 + hoverStrength * 0.22;
    const angle = baseAngle + (Math.random() - 0.5) * Math.PI * 1.35;

    const lengthFactor = Math.pow(Math.random(), 1.3);
    const speed = 0.2 + lengthFactor * 0.8;
    const maxLife = 32 + lengthFactor * 78;
    const maxTrail = Math.round(3 + lengthFactor * 14);

    const activeTheme = (hoverStrength > 0.45)
      ? PRISM_THEMES[Math.floor(Math.random() * PRISM_THEMES.length)]
      : theme;

    sparks.push({
      x: sx,
      y: sy,
      vx: Math.cos(angle) * speed + hoverStrength * 0.07,
      vy: Math.sin(angle) * speed,
      drag: 0.983 + lengthFactor * 0.011,
      turn: (Math.random() - 0.5) * 0.024,
      lift: -(0.001 + Math.random() * 0.0028),
      size: 0.4 + Math.random() * 0.48,
      life: 0,
      maxLife,
      maxTrail,
      theme: activeTheme,
      trail: [{ x: sx, y: sy }]
    });
  }

  function startBreath(state, now, initialPhase = 0) {
    let tIdx;
    do {
      tIdx = Math.floor(Math.random() * MAGIC_THEMES.length);
    } while (tIdx === state.lastThemeIdx);
    state.lastThemeIdx = tIdx;

    const theme = MAGIC_THEMES[tIdx];
    const riseMs = RISE_BASE_MS + (Math.random() - 0.5) * 320;
    const fadeMs = FADE_BASE_MS + (Math.random() - 0.5) * 1100;
    const totalMs = riseMs + fadeMs;

    const startTime = now - initialPhase * totalMs;
    state.el.setAttribute('fill', theme.hex);

    const alreadyPassedPeak = (initialPhase * totalMs) > (riseMs * 0.8);
    const sparksLeft = alreadyPassedPeak ? 0 : (2 + Math.floor(Math.random() * 3));

    state.breath = {
      theme,
      startTime,
      riseMs,
      fadeMs,
      peakOpacity: 0.84 + Math.random() * 0.12,
      sparksLeft,
      nextSparkAt: startTime + riseMs * 0.72
    };
  }

  function pickRandomWithGentleRightBias(idleList) {
    const totalChars = letterStates.length;
    const weights = idleList.map(s => {
      const forwardDist = (s.index - lastPickedIdx + totalChars) % totalChars;
      return (forwardDist >= 1 && forwardDist <= 5) ? 2.1 : 1.0;
    });

    const sum = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum;
    for (let i = 0; i < idleList.length; i++) {
      r -= weights[i];
      if (r <= 0) return idleList[i];
    }
    return idleList[idleList.length - 1];
  }

  function prewarmRandomBreathing(now) {
    const indices = letterStates.map((_, i) => i).sort(() => Math.random() - 0.5);
    const presetPhases = [0.08, 0.22, 0.38, 0.54, 0.70, 0.85];
    for (let i = 0; i < presetPhases.length; i++) {
      startBreath(letterStates[indices[i]], now, presetPhases[i]);
    }
    lastPickedIdx = indices[0];
    nextAwakenAt = now + 450;
  }

  function loop(now) {
    const dtSec = lastFrameTime ? Math.min((now - lastFrameTime) / 1000, 0.05) : 0.016;
    lastFrameTime = now;

    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    // 1. 平滑更新 Hover 低饱和光学棱镜散射流动
    const targetHover = isHovered ? 1 : 0;
    const easeSpeed = isHovered ? 4.0 : 2.6;
    hoverStrength += (targetHover - hoverStrength) * Math.min(1, dtSec * easeSpeed);
    if (Math.abs(hoverStrength - targetHover) < 0.002) {
      hoverStrength = targetHover;
    }

    if (hoverStrength > 0.002) {
      prismOffset = (prismOffset + dtSec * 185) % PRISM_PERIOD;
      prismGrad.setAttribute('gradientTransform', `rotate(-24 270 90) translate(${prismOffset.toFixed(2)} 0)`);
      prismWrap.setAttribute('opacity', (hoverStrength * 0.96).toFixed(3));
    } else {
      prismWrap.setAttribute('opacity', '0');
    }

    const breathDamp = 1 - hoverStrength * 0.55;

    // 2. 更新所有持续呼吸的字母
    const idlePool = [];

    for (let i = 0; i < letterStates.length; i++) {
      const state = letterStates[i];
      const b = state.breath;

      if (!b) {
        idlePool.push(state);
        continue;
      }

      const dt = now - b.startTime;

      if (b.sparksLeft > 0 && now >= b.nextSparkAt) {
        spawnSingleSpark(state.box, b.theme);
        b.sparksLeft--;
        b.nextSparkAt = now + 90 + Math.random() * 110;
      }

      if (dt < b.riseMs) {
        const p = dt / b.riseMs;
        const eased = 0.5 - 0.5 * Math.cos(Math.PI * p);
        state.el.setAttribute('opacity', (eased * b.peakOpacity * breathDamp).toFixed(3));
      } else {
        const fadeDt = dt - b.riseMs;
        if (fadeDt < b.fadeMs) {
          const fp = fadeDt / b.fadeMs;
          const easedOut = 0.5 + 0.5 * Math.cos(Math.PI * fp);
          state.el.setAttribute('opacity', (easedOut * b.peakOpacity * breathDamp).toFixed(3));
        } else {
          state.el.setAttribute('opacity', '0');
          state.breath = null;
          idlePool.push(state);
        }
      }
    }

    // 3. 持续真随机接力唤醒
    if (now >= nextAwakenAt && idlePool.length > 0) {
      const picked = pickRandomWithGentleRightBias(idlePool);
      startBreath(picked, now, 0);
      lastPickedIdx = picked.index;
      nextAwakenAt = now + 520 + Math.random() * 240;
    }

    // 4. 更新并绘制极细微火花
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life++;

      if (p.life >= p.maxLife) {
        sparks.splice(i, 1);
        continue;
      }

      const cos = Math.cos(p.turn);
      const sin = Math.sin(p.turn);
      const nvx = p.vx * cos - p.vy * sin;
      const nvy = p.vx * sin + p.vy * cos;
      p.vx = nvx * p.drag;
      p.vy = nvy * p.drag + p.lift;

      p.x += p.vx;
      p.y += p.vy;

      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > p.maxTrail) {
        p.trail.shift();
      }

      const t = p.life / p.maxLife;
      const alpha = t < 0.14
        ? t / 0.14
        : Math.pow(1 - (t - 0.14) / 0.86, 1.55);

      const sC = p.theme.start;
      const eC = p.theme.end;
      const r = Math.round(sC[0] + (eC[0] - sC[0]) * t);
      const g = Math.round(sC[1] + (eC[1] - sC[1]) * t);
      const b = Math.round(sC[2] + (eC[2] - sC[2]) * t);

      if (p.trail.length > 1) {
        for (let j = 1; j < p.trail.length; j++) {
          const seg = j / p.trail.length;
          const prev = p.trail[j - 1];
          const curr = p.trail[j];
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha * seg * 0.55})`;
          ctx.lineWidth = p.size * seg * 1.1;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
      }

      const haloR = p.size * 2.5;
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloR);
      glow.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.95})`);
      glow.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, ${alpha * 0.52})`);
      glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, haloR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    frame = view.requestAnimationFrame(loop);
  }

  // Wait for the actual font and a visible layout before measuring SVG text.
  const motion = view.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, ready = false, disposed = false, frame = 0;
  function sync() {
    if (disposed) return;
    view.cancelAnimationFrame(frame);
    const live = visible && ready && !document.hidden && !motion.matches;
    mark.toggleAttribute('data-live', live);
    litGroup.style.display = live ? '' : 'none';
    prismWrap.style.display = live ? '' : 'none';
    if (!live) {
      ctx.clearRect(0, 0, W, H);
      return;
    }
    isHovered = target.matches(':hover');
    frame = view.requestAnimationFrame(() => {
      if (letterStates.length === 1) {
        buildPerLetterLayers();
        const now = view.performance.now();
        prewarmRandomBreathing(now);
        lastFrameTime = now;
      }
      frame = view.requestAnimationFrame(loop);
    });
  }
  const enter = () => { isHovered = true; };
  const leave = () => { isHovered = false; };
  target.addEventListener('mouseenter', enter);
  target.addEventListener('mouseleave', leave);
  const observer = new view.IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(mark);
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  const init = () => { ready = true; sync(); };
  // The original serif fallback stack also works if a host blocks font data URLs.
  if (document.fonts) document.fonts.load('400 70px Almendra', WORD).then(init, init);
  else init();

  return () => {
    disposed = true;
    observer.disconnect();
    view.cancelAnimationFrame(frame);
    motion.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    target.removeEventListener('mouseenter', enter);
    target.removeEventListener('mouseleave', leave);
    host.replaceChildren();
  };
}
