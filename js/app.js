import { DEFAULTS, RAMPS } from "./config.js";
import { decodePythonGrid, extractGridFromSource, renderSourceToCanvas } from "./renderer.js";
import { createCanvasAnimator } from "./animator.js";
import { createVideoRecorder, downloadCanvasPng, downloadTextGrid } from "./exporter.js";

const dom = {
  fileInput: document.getElementById("fileInput"),
  fileName: document.getElementById("fileName"),
  statusText: document.getElementById("statusText"),
  stage: document.getElementById("stage"),
  emptyState: document.getElementById("emptyState"),
  canvas: document.getElementById("studioCanvas"),
  sourceVideo: document.getElementById("sourceVideo"),
  colsSlider: document.getElementById("colsSlider"),
  fontSlider: document.getElementById("fontSlider"),
  contrastSlider: document.getElementById("contrastSlider"),
  satSlider: document.getElementById("satSlider"),
  rampSelect: document.getElementById("rampSelect"),
  colorModeSelect: document.getElementById("colorModeSelect"),
  colsVal: document.getElementById("colsVal"),
  fontVal: document.getElementById("fontVal"),
  contrastVal: document.getElementById("contrastVal"),
  satVal: document.getElementById("satVal"),
  replayBtn: document.getElementById("replayBtn"),
  playPauseBtn: document.getElementById("playPauseBtn"),
  recordBtn: document.getElementById("recordBtn"),
  exportPngBtn: document.getElementById("exportPngBtn"),
  exportTxtBtn: document.getElementById("exportTxtBtn"),
  resetBtn: document.getElementById("resetBtn"),
};

const ctx = dom.canvas.getContext("2d");
const animator = createCanvasAnimator(dom.canvas, ctx);

const state = {
  mode: "none", // "image" | "video"
  imageDataUrl: null,
  imageObj: null,
  currentGrid: null,
  debounceTimer: null,
  videoAnimId: null,
  videoUrl: null,
  backendAvailable: true,
};

const recorder = createVideoRecorder(dom.canvas, {
  onStop: () => {
    dom.recordBtn.textContent = "Record .webm";
    dom.statusText.textContent = "Saved .webm";
  },
});

function getSettings() {
  return {
    cols: Number(dom.colsSlider.value),
    fontSize: Number(dom.fontSlider.value),
    contrast: Number(dom.contrastSlider.value),
    saturation: Number(dom.satSlider.value),
    rampKey: dom.rampSelect.value,
    colorMode: dom.colorModeSelect.value,
  };
}

function showCanvas() {
  dom.emptyState.classList.add("hidden");
  dom.canvas.classList.remove("hidden");
}

function stopActiveMedia() {
  animator.stop();
  if (state.videoAnimId) {
    cancelAnimationFrame(state.videoAnimId);
    state.videoAnimId = null;
  }
  recorder.stop();
  dom.sourceVideo.pause();
  if (state.videoUrl) {
    URL.revokeObjectURL(state.videoUrl);
    state.videoUrl = null;
  }
  dom.replayBtn.classList.add("hidden");
  dom.playPauseBtn.classList.add("hidden");
  dom.recordBtn.classList.add("hidden");
}

async function convertCurrentImage(animateIntro = false) {
  if (state.mode !== "image" || !state.imageDataUrl) return;
  dom.statusText.textContent = "Converting…";
  const settings = getSettings();

  if (state.backendAvailable) {
    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: state.imageDataUrl,
          cols: settings.cols,
          contrast: settings.contrast,
          saturation: settings.saturation,
          ramp: RAMPS[settings.rampKey] || RAMPS.micro,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok || !contentType.includes("application/json")) {
        throw new Error("Static mode");
      }

      const data = await res.json();
      state.currentGrid = decodePythonGrid(data);
      showCanvas();
      animator.start(state.currentGrid, settings.fontSize, settings.colorMode, settings.rampKey, animateIntro);
      dom.statusText.textContent = `${data.cols} × ${data.rows} chars`;
      dom.replayBtn.classList.remove("hidden");
      dom.recordBtn.classList.remove("hidden");
      dom.exportPngBtn.disabled = false;
      dom.exportTxtBtn.disabled = false;
      return;
    } catch {
      state.backendAvailable = false;
    }
  }

  if (state.imageObj) {
    state.currentGrid = extractGridFromSource(
      state.imageObj,
      state.imageObj.naturalWidth,
      state.imageObj.naturalHeight,
      settings
    );
    showCanvas();
    animator.start(state.currentGrid, settings.fontSize, settings.colorMode, settings.rampKey, animateIntro);
    dom.statusText.textContent = `${state.currentGrid.cols} × ${state.currentGrid.rows} chars`;
    dom.replayBtn.classList.remove("hidden");
    dom.recordBtn.classList.remove("hidden");
    dom.exportPngBtn.disabled = false;
    dom.exportTxtBtn.disabled = false;
  }
}

function scheduleConvert() {
  if (state.mode !== "image") return;
  clearTimeout(state.debounceTimer);
  state.debounceTimer = setTimeout(() => convertCurrentImage(false), 120);
}

function renderVideoFrame() {
  if (state.mode !== "video") return;
  if (dom.sourceVideo.readyState >= 2) {
    const vw = dom.sourceVideo.videoWidth || 640;
    const vh = dom.sourceVideo.videoHeight || 360;
    const res = renderSourceToCanvas(dom.canvas, ctx, dom.sourceVideo, vw, vh, getSettings());
    if (!recorder.isRecording()) {
      dom.statusText.textContent = `Video · ${res.cols} × ${res.rows}`;
    }
  }
  state.videoAnimId = requestAnimationFrame(renderVideoFrame);
}

function handleFile(file) {
  if (!file) return;
  stopActiveMedia();
  dom.fileName.textContent = file.name;

  if (file.type.startsWith("video/")) {
    state.mode = "video";
    state.currentGrid = null;
    dom.exportTxtBtn.disabled = true;
    dom.exportPngBtn.disabled = false;

    if (Number(dom.colsSlider.value) > 160) {
      dom.colsSlider.value = DEFAULTS.videoCols;
      dom.colsVal.textContent = String(DEFAULTS.videoCols);
    }

    state.videoUrl = URL.createObjectURL(file);
    dom.sourceVideo.src = state.videoUrl;
    dom.sourceVideo.play();

    showCanvas();
    dom.playPauseBtn.textContent = "Pause";
    dom.playPauseBtn.classList.remove("hidden");
    dom.recordBtn.classList.remove("hidden");
    renderVideoFrame();
  } else if (file.type.startsWith("image/")) {
    state.mode = "image";
    const reader = new FileReader();
    reader.onload = () => {
      state.imageDataUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        state.imageObj = img;
        convertCurrentImage(true); // Play generation animation on upload!
      };
      img.src = state.imageDataUrl;
    };
    reader.readAsDataURL(file);
  }
}

function rerenderImageAppearance() {
  if (state.mode !== "image" || !state.currentGrid) return;
  const { fontSize, colorMode, rampKey } = getSettings();
  animator.start(state.currentGrid, fontSize, colorMode, rampKey, false);
}

// --- EVENT BINDINGS ---
dom.fileInput.addEventListener("change", (e) => handleFile(e.target.files[0]));
dom.emptyState.addEventListener("click", () => dom.fileInput.click());

["dragenter", "dragover"].forEach((evt) => {
  dom.stage.addEventListener(evt, (e) => {
    e.preventDefault();
    dom.stage.classList.add("drag-over");
  });
});

["dragleave", "drop"].forEach((evt) => {
  dom.stage.addEventListener(evt, (e) => {
    e.preventDefault();
    dom.stage.classList.remove("drag-over");
  });
});

dom.stage.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});

dom.colsSlider.addEventListener("input", () => {
  dom.colsVal.textContent = dom.colsSlider.value;
  scheduleConvert();
});

dom.contrastSlider.addEventListener("input", () => {
  dom.contrastVal.textContent = Number(dom.contrastSlider.value).toFixed(2);
  scheduleConvert();
});

dom.satSlider.addEventListener("input", () => {
  dom.satVal.textContent = Number(dom.satSlider.value).toFixed(2);
  scheduleConvert();
});

dom.rampSelect.addEventListener("change", () => convertCurrentImage(false));

dom.fontSlider.addEventListener("input", () => {
  dom.fontVal.textContent = dom.fontSlider.value;
  rerenderImageAppearance();
});

dom.colorModeSelect.addEventListener("change", rerenderImageAppearance);

dom.replayBtn.addEventListener("click", () => {
  if (state.mode === "image" && state.currentGrid) {
    const { fontSize, colorMode, rampKey } = getSettings();
    animator.replay(state.currentGrid, fontSize, colorMode, rampKey);
  }
});

dom.resetBtn.addEventListener("click", () => {
  dom.colsSlider.value = state.mode === "video" ? DEFAULTS.videoCols : DEFAULTS.imageCols;
  dom.colsVal.textContent = dom.colsSlider.value;
  dom.fontSlider.value = DEFAULTS.fontSize;
  dom.fontVal.textContent = String(DEFAULTS.fontSize);
  dom.contrastSlider.value = DEFAULTS.contrast;
  dom.contrastVal.textContent = DEFAULTS.contrast.toFixed(2);
  dom.satSlider.value = DEFAULTS.saturation;
  dom.satVal.textContent = DEFAULTS.saturation.toFixed(2);
  dom.rampSelect.value = DEFAULTS.rampKey;
  dom.colorModeSelect.value = DEFAULTS.colorMode;
  if (state.mode === "image") convertCurrentImage(true);
});

dom.playPauseBtn.addEventListener("click", () => {
  if (dom.sourceVideo.paused) {
    dom.sourceVideo.play();
    dom.playPauseBtn.textContent = "Pause";
  } else {
    dom.sourceVideo.pause();
    dom.playPauseBtn.textContent = "Play";
  }
});

dom.recordBtn.addEventListener("click", () => {
  if (!recorder.isRecording()) {
    if (state.mode === "video") {
      dom.sourceVideo.currentTime = 0;
      dom.sourceVideo.play();
      dom.playPauseBtn.textContent = "Pause";
    } else if (state.mode === "image" && state.currentGrid) {
      const { fontSize, colorMode, rampKey } = getSettings();
      animator.replay(state.currentGrid, fontSize, colorMode, rampKey);
    }
    recorder.start(dom.colorModeSelect.value);
    dom.recordBtn.textContent = "Stop & Save";
    dom.statusText.textContent = "Recording…";
  } else {
    recorder.stop();
  }
});

dom.exportPngBtn.addEventListener("click", () => {
  if (state.mode === "image") {
    animator.renderCleanFrame();
  }
  downloadCanvasPng(dom.canvas, dom.colorModeSelect.value);
});

dom.exportTxtBtn.addEventListener("click", () => {
  if (state.currentGrid && state.currentGrid.lines) {
    downloadTextGrid(state.currentGrid.lines);
  }
});
