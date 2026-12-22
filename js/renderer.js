import { DEFAULTS, RAMPS } from "./config.js";

const sampleCanvas = document.createElement("canvas");
const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });

function clamp255(value) {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

export function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function decodePythonGrid(data) {
  return {
    cols: data.cols,
    rows: data.rows,
    lines: data.lines,
    rgb: base64ToBytes(data.rgb_b64),
  };
}

/**
 * Extracts a standardized { cols, rows, lines, rgb } grid from an image in-browser
 * (used for static hosting fallback when server.py is not running).
 */
export function extractGridFromSource(sourceEl, srcW, srcH, settings) {
  const { cols, contrast, saturation, rampKey, colorMode } = settings;
  const ramp = RAMPS[rampKey] || RAMPS.micro;
  const rampMax = ramp.length - 1;

  const rows = Math.max(10, Math.floor((srcH / srcW) * cols * DEFAULTS.charAspect));
  if (sampleCanvas.width !== cols || sampleCanvas.height !== rows) {
    sampleCanvas.width = cols;
    sampleCanvas.height = rows;
  }

  sampleCtx.drawImage(sourceEl, 0, 0, cols, rows);
  const imgData = sampleCtx.getImageData(0, 0, cols, rows).data;

  const lines = [];
  const rgb = new Uint8Array(cols * rows * 3);
  let srcIdx = 0;
  let dstIdx = 0;

  for (let r = 0; r < rows; r++) {
    let rowStr = "";
    for (let c = 0; c < cols; c++) {
      let red = imgData[srcIdx++];
      let green = imgData[srcIdx++];
      let blue = imgData[srcIdx++];
      srcIdx++;

      if (contrast !== 1.0) {
        red = clamp255((red - 128) * contrast + 128);
        green = clamp255((green - 128) * contrast + 128);
        blue = clamp255((blue - 128) * contrast + 128);
      }

      const lum = 0.299 * red + 0.587 * green + 0.114 * blue;

      if (saturation !== 1.0 && colorMode === "rgb") {
        red = clamp255(lum + (red - lum) * saturation);
        green = clamp255(lum + (green - lum) * saturation);
        blue = clamp255(lum + (blue - lum) * saturation);
      }

      rowStr += ramp[Math.min(rampMax, Math.max(0, Math.floor((lum / 255) * rampMax)))];
      rgb[dstIdx++] = Math.round(red);
      rgb[dstIdx++] = Math.round(green);
      rgb[dstIdx++] = Math.round(blue);
    }
    lines.push(rowStr);
  }

  return { cols, rows, lines, rgb };
}

/**
 * Renders a video frame directly onto the studio canvas for real-time playback.
 */
export function renderSourceToCanvas(canvas, ctx, sourceEl, srcW, srcH, settings) {
  const { cols, fontSize, contrast, saturation, rampKey, colorMode } = settings;
  const ramp = RAMPS[rampKey] || RAMPS.micro;
  const rampMax = ramp.length - 1;

  const rows = Math.max(10, Math.floor((srcH / srcW) * cols * DEFAULTS.charAspect));
  if (sampleCanvas.width !== cols || sampleCanvas.height !== rows) {
    sampleCanvas.width = cols;
    sampleCanvas.height = rows;
  }

  const cellW = fontSize * DEFAULTS.cellWidthRatio;
  const cellH = fontSize * DEFAULTS.cellHeightRatio;
  const targetW = Math.ceil(cols * cellW);
  const targetH = Math.ceil(rows * cellH);

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  sampleCtx.drawImage(sourceEl, 0, 0, cols, rows);
  const imgData = sampleCtx.getImageData(0, 0, cols, rows).data;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `bold ${fontSize}px Consolas, "Courier New", monospace`;
  ctx.textBaseline = "top";

  let idx = 0;
  for (let r = 0; r < rows; r++) {
    const y = r * cellH;
    for (let c = 0; c < cols; c++) {
      let red = imgData[idx++];
      let green = imgData[idx++];
      let blue = imgData[idx++];
      idx++;

      if (contrast !== 1.0) {
        red = clamp255((red - 128) * contrast + 128);
        green = clamp255((green - 128) * contrast + 128);
        blue = clamp255((blue - 128) * contrast + 128);
      }

      const lum = 0.299 * red + 0.587 * green + 0.114 * blue;

      if (saturation !== 1.0 && colorMode === "rgb") {
        red = clamp255(lum + (red - lum) * saturation);
        green = clamp255(lum + (green - lum) * saturation);
        blue = clamp255(lum + (blue - lum) * saturation);
      }

      const ch = ramp[Math.min(rampMax, Math.max(0, Math.floor((lum / 255) * rampMax)))];

      if (colorMode === "bw") {
        const g = Math.round(lum);
        ctx.fillStyle = `rgb(${g},${g},${g})`;
      } else if (colorMode === "white") {
        ctx.fillStyle = "#ffffff";
      } else {
        ctx.fillStyle = `rgb(${Math.round(red)},${Math.round(green)},${Math.round(blue)})`;
      }

      ctx.fillText(ch, c * cellW, y);
    }
  }

  return { cols, rows };
}
