import { DEFAULTS, RAMPS } from "./config.js";

function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function createCanvasAnimator(canvas, ctx) {
  let animId = null;
  let particles = [];
  let fontSize = DEFAULTS.fontSize;
  let ramp = RAMPS.micro;
  let activeColorMode = "rgb";
  let startTime = 0;
  let active = false;

  const pointer = {
    x: -9999,
    y: -9999,
    vx: 0,
    vy: 0,
    active: false,
  };

  function updatePointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nextX = ((clientX - rect.left) / rect.width) * canvas.width;
    const nextY = ((clientY - rect.top) / rect.height) * canvas.height;

    if (pointer.active) {
      pointer.vx = clamp(nextX - pointer.x, -28, 28);
      pointer.vy = clamp(nextY - pointer.y, -28, 28);
    }

    pointer.x = nextX;
    pointer.y = nextY;
    pointer.active = true;
  }

  function clearPointer() {
    pointer.active = false;
    pointer.x = -9999;
    pointer.y = -9999;
    pointer.vx = 0;
    pointer.vy = 0;
  }

  canvas.addEventListener("mousemove", (e) => updatePointer(e.clientX, e.clientY));
  canvas.addEventListener("mouseleave", clearPointer);
  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length > 0) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );
  canvas.addEventListener("touchend", clearPointer);

  function buildParticles(grid, size, colorMode, rampKey, animateIntro) {
    const { cols, rows, lines, rgb } = grid;
    fontSize = size;
    ramp = RAMPS[rampKey] || RAMPS.micro;
    activeColorMode = colorMode;

    const cellW = fontSize * DEFAULTS.cellWidthRatio;
    const cellH = fontSize * DEFAULTS.cellHeightRatio;

    canvas.width = Math.ceil(cols * cellW);
    canvas.height = Math.ceil(rows * cellH);

    particles = [];
    const totalIntroMs = 2400;
    const rampMax = ramp.length - 1;
    let idx = 0;

    for (let r = 0; r < rows; r++) {
      const line = lines[r];
      const homeY = r * cellH;
      const rowProgress = rows > 1 ? r / (rows - 1) : 0;

      for (let c = 0; c < cols; c++) {
        const red = rgb[idx++];
        const green = rgb[idx++];
        const blue = rgb[idx++];
        const lum = 0.299 * red + 0.587 * green + 0.114 * blue;

        if (lum < 12) continue;

        const homeX = c * cellW;
        const baseChar = line[c];
        const rampIndex = Math.min(rampMax, Math.max(0, Math.floor((lum / 255) * rampMax)));

        let baseColor;
        if (colorMode === "bw") {
          const g = Math.round(lum);
          baseColor = `rgb(${g},${g},${g})`;
        } else if (colorMode === "white") {
          const alpha = Math.min(1, Math.max(0.22, lum / 255)).toFixed(2);
          baseColor = `rgba(255,255,255,${alpha})`;
        } else {
          baseColor = `rgb(${red},${green},${blue})`;
        }

        // Organic top-to-bottom cascade intro
        const jitter = (Math.random() - 0.5) * 420;
        const delay = Math.max(0, rowProgress * totalIntroMs + jitter);
        const startOffsetX = (Math.random() - 0.5) * 42;
        const startOffsetY = -(20 + Math.random() * 85);

        particles.push({
          homeX,
          homeY,
          x: animateIntro ? homeX + startOffsetX : homeX,
          y: animateIntro ? homeY + startOffsetY : homeY,
          vx: 0,
          vy: 0,
          r: red,
          g: green,
          b: blue,
          lum,
          rampIndex,
          baseChar,
          char: baseChar,
          baseColor,
          delay: animateIntro ? delay : 0,
          appeared: !animateIntro,
          introSettled: !animateIntro,
          scrambleUntil: 0,
        });
      }
    }

    startTime = performance.now();
  }

  function frame(now) {
    if (!active) return;

    const elapsed = now - startTime;
    const radius = Math.max(85, Math.min(150, canvas.width * 0.11));
    const radiusSq = radius * radius;
    const rampMax = ramp.length - 1;
    const pointerSpeed = Math.hypot(pointer.vx, pointer.vy);

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `bold ${fontSize}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = "top";

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      if (!p.appeared) {
        if (elapsed < p.delay) continue;
        p.appeared = true;
      }

      let fillStyle = p.baseColor;

      if (pointer.active && p.introSettled) {
        const dx = p.homeX - pointer.x;
        const dy = p.homeY - pointer.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < radiusSq) {
          const t = 1 - Math.sqrt(distSq) / radius;
          const smooth = t * t * (3 - 2 * t);

          // Gentle directional wake (follows cursor motion instead of creating a hole)
          if (pointerSpeed > 0.4) {
            p.vx += pointer.vx * smooth * 0.045;
            p.vy += pointer.vy * smooth * 0.045;

            // Tone-faithful glyph shimmer (stays within +-2 steps of the original brightness)
            if (Math.random() < smooth * 0.22) {
              const shift = Math.floor(Math.random() * 5) - 2;
              const nextIdx = clamp(p.rampIndex + shift, 0, rampMax);
              p.char = ramp[nextIdx];
              p.scrambleUntil = now + 115;
            }
          }

          // Soft spotlight enhancement: lifts local luminance & clarity
          const boost = 1 + smooth * 0.34;
          const lift = smooth * 20;

          if (activeColorMode === "bw") {
            const g = Math.round(clamp255(p.lum * boost + lift));
            fillStyle = `rgb(${g},${g},${g})`;
          } else if (activeColorMode === "white") {
            const alpha = Math.min(1, p.lum / 255 + smooth * 0.45).toFixed(2);
            fillStyle = `rgba(255,255,255,${alpha})`;
          } else {
            const r = Math.round(clamp255(p.r * boost + lift));
            const g = Math.round(clamp255(p.g * boost + lift));
            const b = Math.round(clamp255(p.b * boost + lift));
            fillStyle = `rgb(${r},${g},${b})`;
          }
        }
      }

      // Spring back to home slot
      p.vx += (p.homeX - p.x) * 0.16;
      p.vy += (p.homeY - p.y) * 0.16;
      p.vx *= 0.74;
      p.vy *= 0.74;
      p.x += p.vx;
      p.y += p.vy;

      // Once intro finishes, cap any cursor displacement to 2.5px so the image never breaks
      if (p.introSettled) {
        p.x = clamp(p.x, p.homeX - 2.5, p.homeX + 2.5);
        p.y = clamp(p.y, p.homeY - 2.5, p.homeY + 2.5);
      } else if (Math.abs(p.homeX - p.x) < 0.6 && Math.abs(p.homeY - p.y) < 0.6) {
        p.introSettled = true;
      }

      // Restore original character after shimmer, plus rare subtle ambient pulse
      if (p.scrambleUntil > 0 && now > p.scrambleUntil) {
        p.char = p.baseChar;
        p.scrambleUntil = 0;
      } else if (p.scrambleUntil === 0 && p.introSettled && Math.random() < 0.0005) {
        const shift = Math.random() < 0.5 ? -1 : 1;
        p.char = ramp[clamp(p.rampIndex + shift, 0, rampMax)];
        p.scrambleUntil = now + 100;
      }

      ctx.fillStyle = fillStyle;
      ctx.fillText(p.char, p.x, p.y);
    }

    // Dampen cursor velocity smoothly between mousemove events
    pointer.vx *= 0.82;
    pointer.vy *= 0.82;

    animId = requestAnimationFrame(frame);
  }

  function start(grid, size, colorMode, rampKey, animateIntro = true) {
    stop();
    buildParticles(grid, size, colorMode, rampKey, animateIntro);
    active = true;
    animId = requestAnimationFrame(frame);
  }

  function replay(grid, size, colorMode, rampKey) {
    start(grid, size, colorMode, rampKey, true);
  }

  function renderCleanFrame() {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `bold ${fontSize}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = "top";
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.fillStyle = p.baseColor;
      ctx.fillText(p.baseChar, p.homeX, p.homeY);
    }
  }

  function stop() {
    active = false;
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
  }

  return { start, replay, stop, renderCleanFrame };
}
