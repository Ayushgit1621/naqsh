<div align="center">

# NAQSH
**Not a filter. A translation. — Ayush’s lens in living type.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-naqsh--studio21.netlify.app-3b82f6?style=for-the-badge)](https://naqsh-studio21.netlify.app)
[![JavaScript](https://img.shields.io/badge/Vanilla_JS-ES_Modules-f7df1e?style=for-the-badge&logo=javascript&logoColor=000)](./js)
[![Python](https://img.shields.io/badge/Python-Pillow_%2B_NumPy-3776ab?style=for-the-badge&logo=python&logoColor=fff)](./engine.py)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge)](./LICENSE)

<br />

<img src="./assets/preview.png" alt="NAQSH Micro-Typography Studio Preview" width="880" />

</div>

---

## Overview
**NAQSH** (*Imprint / Engraving*) is a micro-typographic media studio that translates photos and short video clips into dense, full-RGB, grayscale, or monochrome typography on an HTML5 Canvas. Instead of rendering static ASCII text, it treats every character as a living particle—assembling top-to-bottom on load and reacting smoothly to cursor movement.

**[Try the Live Studio →](https://naqsh-studio21.netlify.app)**

---

## Engineering Highlights
- **Zero-Build Modular Frontend:** Architected with native ES Modules (`config`, `renderer`, `animator`, `exporter`, `app`)—no bundlers or external JS frameworks required.
- **Dual-Mode Processing Pipeline:** Uses a local Python (`Pillow` + `NumPy`) backend when running via `server.py`, and automatically detects static hosting to switch seamlessly to an in-browser Canvas pixel engine.
- **Non-Destructive Cursor Physics:** Replaces harsh radial repulsion with a smooth spotlight luminance lift, capped directional micro-wave (`<= 2.5px`), and tone-matched glyph shimmer so portraits stay sharp while interacting.
- **Client-Side Media Exports:** Captures clean static renders to `.png`, exports raw character grids to `.txt`, and records live canvas animations/video loops to `.webm` via the `MediaRecorder` API.

---

## Architecture
- `index.html` — Semantic studio markup
- `css/styles.css` — Neutral dark-room editor UI
- `js/config.js` — Character ramps & default studio parameters
- `js/renderer.js` — In-browser Canvas engine & Python payload decoder
- `js/animator.js` — Particle assembly & cursor-reactive lighting engine
- `js/exporter.js` — PNG, TXT, and MediaRecorder `.webm` export pipeline
- `js/app.js` — State management, sliders, drag-and-drop & events
- `engine.py` — Local Python Pillow/NumPy luminance & RGB sampler
- `server.py` — Local HTTP server with ES Module MIME handling
- `assets/` — Demo screenshots & GIFs
- `requirements.txt` — Python dependencies

---

## Run Locally
    git clone https://github.com/<YOUR_USERNAME>/naqsh.git
    cd naqsh
    pip install -r requirements.txt
    python server.py

Open `http://127.0.0.1:8000` in your browser.

---

## Roadmap — Step Pro
- [ ] Custom text engraving (render portraits using user-typed words or quotes)
- [ ] Live webcam translation mode
- [ ] Curated one-click studio presets & light-paper / invert canvas modes
- [ ] Built-in sample portraits & before/after split comparison slider
- [ ] 2x / 4x high-resolution PNG export, copy-to-clipboard & keyboard shortcuts
- [ ] Custom SVG favicon, Open Graph social cards & mobile FPS auto-tuning
