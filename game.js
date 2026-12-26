(function () {
  "use strict";

  // =========================================================================
  // BRIM BLITZ — Original 5-Stage Stickman vs. Cartoon Mafia Arcade Brawler
  // Plain HTML5 Canvas + Web Audio API. Zero external assets or dependencies.
  // =========================================================================

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  // Logical 16:9 world coordinates
  const W = 1280;
  const H = 720;
  const GROUND_Y = 588;
  const ARENA_LEFT = 82;
  const ARENA_RIGHT = W - 82;
  const GRAVITY = 2450;
  const INK = "#192038";

  // Viewport transform (computed on resize — portrait & landscape phone-aware!)
  let screenW = window.innerWidth;
  let screenH = window.innerHeight;
  let isPortrait = screenH > screenW * 1.05;
  let viewScale = 1;
  let viewX = 0;
  let viewY = 0;
  let dpr = 1;
  let touchBtns = {};
  let touchDeckTop = 0;

  function detectTouchCapable() {
    try {
      if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
      if ("ontouchstart" in window) return true;
      if (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) return true;
    } catch (_) {}
    return false;
  }

  let isTouchDevice = detectTouchCapable();

  function layoutTouchButtons() {
    const cw = screenW;
    const ch = screenH;
    if (isPortrait) {
      // Dedicated comfy gamepad deck below the 16:9 arena on portrait phones!
      const deckTop = Math.max(ch * 0.56, viewY + H * viewScale + 12);
      touchDeckTop = deckTop;
      const deckH = Math.max(180, ch - deckTop);
      const cy = deckTop + deckH * 0.66;
      const u = Math.max(28, Math.min(41, Math.min(cw * 0.092, deckH * 0.175)));
      const topRowY = Math.max(deckTop + u + 12, cy - u * 2.25);
      touchBtns = {
        left:    { x: Math.max(u + 16, cw * 0.15), y: cy, r: u * 1.04, label: "<" },
        right:   { x: Math.max(u * 3 + 28, cw * 0.39), y: cy, r: u * 1.04, label: ">" },
        slide:   { x: Math.max(u + 16, cw * 0.15), y: topRowY, r: u * 0.84, label: "SLIDE" },
        blitz:   { x: Math.max(u * 3 + 28, cw * 0.39), y: topRowY, r: u * 0.82, label: "BLITZ" },
        strike:  { x: cw - Math.max(u + 18, cw * 0.15), y: cy - u * 0.04, r: u * 1.15, label: "ATK" },
        jump:    { x: cw - Math.max(u * 3.1 + 30, cw * 0.39), y: cy + u * 0.12, r: u * 0.92, label: "JUMP" },
        dash:    { x: cw - Math.max(u * 1.15 + 18, cw * 0.15), y: topRowY - u * 0.06, r: u * 0.82, label: "DASH" },
        special: { x: cw - Math.max(u * 3.1 + 30, cw * 0.38), y: topRowY, r: u * 0.82, label: "STAR" }
      };
    } else {
      // Ergonomic real-corner translucent buttons for landscape phones & tablets!
      touchDeckTop = 0;
      const u = Math.max(28, Math.min(46, ch * 0.105));
      const edgeL = Math.max(22, cw * 0.035);
      const edgeR = Math.max(22, cw * 0.035);
      const bot = ch - Math.max(20, ch * 0.06);
      touchBtns = {
        left:    { x: edgeL + u * 1.05, y: bot - u * 1.05, r: u * 1.05, label: "<" },
        right:   { x: edgeL + u * 3.35, y: bot - u * 1.05, r: u * 1.05, label: ">" },
        slide:   { x: edgeL + u * 2.2,  y: bot - u * 3.05, r: u * 0.84, label: "SLIDE" },
        blitz:   { x: cw * 0.5,         y: bot - u * 1.15, r: u * 0.86, label: "BLITZ" },
        strike:  { x: cw - edgeR - u * 1.2,  y: bot - u * 1.2,  r: u * 1.22, label: "ATK" },
        jump:    { x: cw - edgeR - u * 3.6,  y: bot - u * 1.05, r: u * 0.95, label: "JUMP" },
        dash:    { x: cw - edgeR - u * 1.8,  y: bot - u * 3.35, r: u * 0.84, label: "DASH" },
        special: { x: cw - edgeR - u * 3.9,  y: bot - u * 2.95, r: u * 0.86, label: "STAR" }
      };
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vv = window.visualViewport;
    screenW = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
    screenH = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));
    isPortrait = screenH > screenW * 1.05;
    canvas.width = Math.max(1, Math.floor(screenW * dpr));
    canvas.height = Math.max(1, Math.floor(screenH * dpr));
    canvas.style.width = screenW + "px";
    canvas.style.height = screenH + "px";

    if (isPortrait && isTouchDevice) {
      // Shift game arena into top ~60% so bottom gamepad deck never covers Pip or enemies!
      const padReserve = Math.min(Math.max(210, screenH * 0.34), screenH * 0.42);
      const availH = Math.max(200, screenH - padReserve);
      viewScale = Math.min(screenW / W, availH / H);
      viewX = (screenW - W * viewScale) * 0.5;
      viewY = Math.max(8, (availH - H * viewScale) * 0.55);
    } else {
      viewScale = Math.min(screenW / W, screenH / H);
      viewX = (screenW - W * viewScale) * 0.5;
      viewY = (screenH - H * viewScale) * 0.5;
    }
    layoutTouchButtons();
  }

  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", function () { setTimeout(resize, 120); });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
  resize();

  // Safe localStorage wrapper (handles strict file:// environments)
  const STORAGE_KEY = "brim_blitz_best_v1";
  let bestScore = 0;
  try {
    const saved = parseInt(window.localStorage.getItem(STORAGE_KEY) || "0", 10);
    if (!isNaN(saved) && saved > 0) bestScore = saved;
  } catch (_) {}

  function saveBest(val) {
    if (val > bestScore) {
      bestScore = val;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(bestScore));
      } catch (_) {}
    }
  }

  // =========================================================================
  // Audio Engine (100% Web Audio API synthesized cartoon SFX)
  // =========================================================================
  const AudioFX = {
    ctx: null,
    muted: false,
    beatTimer: 0,
    beatStep: 0,
    unlock() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(function () {});
        }
      } catch (_) {}
    },
    tone(freq, endFreq, dur, type, vol, delay) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      try {
        const t = this.ctx.currentTime + (delay || 0);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || "triangle";
        osc.frequency.setValueAtTime(Math.max(40, freq), t);
        if (endFreq && endFreq !== freq) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
        }
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol || 0.14, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      } catch (_) {}
    },
    noise(dur, freq, vol) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      try {
        const sr = this.ctx.sampleRate;
        const len = Math.max(1, Math.floor(sr * dur));
        const buf = this.ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = freq || 900;
        filter.Q.value = 1.2;
        const gain = this.ctx.createGain();
        const t = this.ctx.currentTime;
        gain.gain.setValueAtTime(vol || 0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(t);
      } catch (_) {}
    },
    punch(combo, heavy) {
      const pitch = Math.min(1.6, 1 + combo * 0.045);
      this.tone((heavy ? 185 : 240) * pitch, 55, heavy ? 0.14 : 0.09, "square", heavy ? 0.16 : 0.11);
      this.noise(heavy ? 0.09 : 0.055, heavy ? 620 : 1200, heavy ? 0.14 : 0.09);
    },
    whiff() {
      this.noise(0.06, 1900, 0.04);
      this.tone(320, 170, 0.06, "sine", 0.04);
    },
    ko(big) {
      this.tone(big ? 160 : 310, big ? 48 : 85, big ? 0.28 : 0.16, "sawtooth", big ? 0.18 : 0.11);
      this.tone(big ? 520 : 660, big ? 980 : 1080, 0.12, "triangle", 0.08, 0.06);
      this.noise(0.12, 850, 0.11);
    },
    jump(isDouble) {
      this.tone(isDouble ? 360 : 250, isDouble ? 690 : 520, 0.11, "sine", 0.11);
    },
    dash() {
      this.noise(0.12, 2300, 0.09);
      this.tone(540, 180, 0.12, "triangle", 0.08);
    },
    special() {
      this.tone(220, 880, 0.26, "sawtooth", 0.14);
      this.tone(330, 1320, 0.34, "triangle", 0.12, 0.05);
      this.noise(0.24, 1500, 0.12);
    },
    hurt() {
      this.tone(190, 72, 0.22, "sawtooth", 0.16);
      this.noise(0.11, 480, 0.12);
    },
    pickup(kind) {
      if (kind === "heart") {
        this.tone(520, 780, 0.09, "triangle", 0.12);
        this.tone(780, 1040, 0.14, "triangle", 0.12, 0.07);
      } else {
        this.tone(660, 990, 0.08, "sine", 0.1);
        this.tone(880, 1320, 0.12, "sine", 0.1, 0.05);
      }
    },
    cork() {
      this.tone(300, 620, 0.08, "sine", 0.09);
    },
    bossWarn() {
      this.tone(145, 138, 0.18, "sawtooth", 0.1);
      this.tone(145, 138, 0.18, "sawtooth", 0.1, 0.2);
    },
    stageClear() {
      const notes = [523, 659, 784, 1047];
      for (let i = 0; i < notes.length; i++) {
        this.tone(notes[i], notes[i] * 1.01, 0.16, "triangle", 0.12, i * 0.08);
      }
    },
    victory() {
      const notes = [523, 659, 784, 659, 1047, 1319];
      const times = [0, 0.1, 0.2, 0.3, 0.4, 0.56];
      for (let i = 0; i < notes.length; i++) {
        this.tone(notes[i], notes[i], i === notes.length - 1 ? 0.38 : 0.14, "triangle", 0.14, times[i]);
      }
    },
    tickBeat(dt, isBoss) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      this.beatTimer += dt;
      const interval = isBoss ? 0.22 : 0.27;
      if (this.beatTimer >= interval) {
        this.beatTimer -= interval;
        const bass = isBoss
          ? [110, 110, 131, 110, 147, 131, 98, 123]
          : [131, 131, 165, 131, 175, 165, 147, 196];
        const f = bass[this.beatStep % bass.length];
        this.tone(f, f * 0.96, 0.11, "triangle", isBoss ? 0.048 : 0.032);
        if (this.beatStep % 2 === 1) {
          this.noise(0.03, 3200, 0.016);
        }
        this.beatStep++;
      }
    }
  };

  // =========================================================================
  // Stage Definitions (10 Bright, Distinct Locations with Steps & Heights!)
  // =========================================================================
  const STAGES = [
    {
      name: "Sunny Sidewalk",
      tag: "STREET BEATDOWN",
      skyTop: "#36b6ff", skyBot: "#b7f0ff", sunColor: "#fff176", farColor: "#80c4f0",
      groundTop: "#64d86b", groundMain: "#d8dee9", groundDark: "#aab4c8", accent: "#ff6b6b",
      theme: "street", quota: 30, maxAlive: 5, spawnDelay: 0.68,
      pool: ["goon", "goon", "tipper"],
      platforms: [
        { x: 250, y: 530, w: 110, h: 16, kind: "step" },
        { x: 360, y: 472, w: 220, h: 18, kind: "ledge" },
        { x: 840, y: 492, w: 190, h: 18, kind: "ledge" }
      ],
      obstacles: [
        { x: 660, kind: "hurdle" },
        { x: 470, y: 472, kind: "crate" },
        { x: 960, kind: "crate" }
      ]
    },
    {
      name: "Subway Station",
      tag: "METRO STEPS",
      skyTop: "#2b5876", skyBot: "#4e4376", sunColor: "#fff3b0", farColor: "#386890",
      groundTop: "#ffd166", groundMain: "#cbd5e1", groundDark: "#94a3b8", accent: "#00b4d8",
      theme: "subway", indoor: true, quota: 32, maxAlive: 6, spawnDelay: 0.64,
      pool: ["goon", "tipper", "popper"],
      platforms: [
        { x: 170, y: 526, w: 96, h: 16, kind: "step" },
        { x: 266, y: 464, w: 96, h: 16, kind: "step" },
        { x: 362, y: 406, w: 556, h: 20, kind: "ledge" },
        { x: 918, y: 464, w: 96, h: 16, kind: "step" },
        { x: 1014, y: 526, w: 96, h: 16, kind: "step" }
      ],
      obstacles: [
        { x: 520, kind: "hurdle" },
        { x: 760, kind: "hurdle" },
        { x: 640, y: 406, kind: "crate" },
        { x: 132, kind: "spring" }
      ]
    },
    {
      name: "Harbor Boardwalk",
      tag: "PIER BRAWL",
      skyTop: "#00b4d8", skyBot: "#caf0f8", sunColor: "#ffe066", farColor: "#0096c7",
      groundTop: "#e6b87a", groundMain: "#c99052", groundDark: "#9c6835", accent: "#06d6a0",
      theme: "harbor", quota: 34, maxAlive: 6, spawnDelay: 0.62,
      pool: ["goon", "tipper", "popper"],
      platforms: [
        { x: 140, y: 486, w: 220, h: 20, kind: "ledge" },
        { x: 470, y: 420, w: 240, h: 20, kind: "ledge" },
        { x: 840, y: 486, w: 240, h: 20, kind: "ledge" },
        { x: 360, y: 530, w: 80, h: 16, kind: "step" }
      ],
      obstacles: [
        { x: 250, y: 486, kind: "crate" },
        { x: 590, y: 420, kind: "crate" },
        { x: 775, kind: "spring" },
        { x: 650, kind: "hurdle" }
      ]
    },
    {
      name: "Bamboo Courtyard",
      tag: "NINJA BO STAFF UNLOCKED!",
      skyTop: "#61c9a8", skyBot: "#e9f5db", sunColor: "#fff1a8", farColor: "#4f9d69",
      groundTop: "#a3c962", groundMain: "#d7cab3", groundDark: "#aa9b82", accent: "#ff6b6b",
      theme: "dojo", grantStaff: true, quota: 36, maxAlive: 6, spawnDelay: 0.58,
      pool: ["goon", "tipper", "popper", "dasher"],
      platforms: [
        { x: 180, y: 528, w: 100, h: 16, kind: "step" },
        { x: 280, y: 468, w: 190, h: 18, kind: "ledge" },
        { x: 520, y: 400, w: 240, h: 20, kind: "ledge" },
        { x: 810, y: 468, w: 190, h: 18, kind: "ledge" },
        { x: 1000, y: 528, w: 100, h: 16, kind: "step" }
      ],
      obstacles: [
        { x: 375, y: 468, kind: "crate" },
        { x: 640, y: 400, kind: "crate" },
        { x: 905, y: 468, kind: "crate" },
        { x: 640, kind: "hurdle" }
      ]
    },
    {
      name: "City Plaza",
      tag: "MIDTOWN MAYHEM",
      skyTop: "#4ea8de", skyBot: "#e0fbfc", sunColor: "#fff3b0", farColor: "#72b6df",
      groundTop: "#7ae582", groundMain: "#e5e9f0", groundDark: "#b8c0d4", accent: "#8338ec",
      theme: "plaza", quota: 38, maxAlive: 7, spawnDelay: 0.56,
      pool: ["goon", "tipper", "popper", "brute"],
      platforms: [
        { x: 120, y: 474, w: 210, h: 18, kind: "ledge" },
        { x: 430, y: 528, w: 105, h: 16, kind: "step" },
        { x: 535, y: 466, w: 210, h: 18, kind: "ledge" },
        { x: 745, y: 528, w: 105, h: 16, kind: "step" },
        { x: 950, y: 474, w: 210, h: 18, kind: "ledge" }
      ],
      obstacles: [
        { x: 380, kind: "spring" },
        { x: 900, kind: "spring" },
        { x: 225, y: 474, kind: "crate" },
        { x: 1055, y: 474, kind: "crate" },
        { x: 640, y: 466, kind: "hurdle" }
      ]
    },
    {
      name: "Mansion Atrium",
      tag: "CLOSED 2-FLOOR BRAWL!",
      skyTop: "#f4e4c1", skyBot: "#e3c598", sunColor: "#ffd84d", farColor: "#c9a675",
      groundTop: "#d62839", groundMain: "#b57c4a", groundDark: "#7f5539", accent: "#ffd84d",
      theme: "mansion", indoor: true, twoFloor: true, quota: 40, maxAlive: 7, spawnDelay: 0.54,
      pool: ["goon", "tipper", "popper", "brute", "dasher"],
      platforms: [
        // Full 1st floor mezzanine (left + right wings with center stairwell opening)
        { x: 62, y: 360, w: 468, h: 24, kind: "floor" },
        { x: 750, y: 360, w: 468, h: 24, kind: "floor" },
        // Center grand double staircase steps linking Ground Floor (588) <-> First Floor (360)
        { x: 530, y: 532, w: 72, h: 18, kind: "step" },
        { x: 572, y: 476, w: 136, h: 18, kind: "step" },
        { x: 530, y: 418, w: 94, h: 18, kind: "step" },
        { x: 656, y: 418, w: 94, h: 18, kind: "step" },
        { x: 678, y: 532, w: 72, h: 18, kind: "step" }
      ],
      obstacles: [
        { x: 200, y: 360, kind: "crate" },
        { x: 1080, y: 360, kind: "crate" },
        { x: 300, kind: "hurdle" },
        { x: 980, kind: "hurdle" },
        { x: 136, kind: "spring" },
        { x: 1144, kind: "spring" }
      ]
    },
    {
      name: "Candy Factory",
      tag: "SWEET CATWALKS",
      skyTop: "#ff9ebb", skyBot: "#fff0f6", sunColor: "#fff8b8", farColor: "#f284b6",
      groundTop: "#00d4ff", groundMain: "#f8edeb", groundDark: "#d8c3c8", accent: "#ff477e",
      theme: "factory", quota: 42, maxAlive: 7, spawnDelay: 0.52,
      pool: ["goon", "tipper", "popper", "dasher"],
      platforms: [
        { x: 130, y: 460, w: 260, h: 18, kind: "ledge" },
        { x: 470, y: 372, w: 340, h: 20, kind: "ledge" },
        { x: 890, y: 460, w: 260, h: 18, kind: "ledge" }
      ],
      obstacles: [
        { x: 425, kind: "spring" },
        { x: 855, kind: "spring" },
        { x: 640, y: 372, kind: "crate" },
        { x: 260, kind: "hurdle" },
        { x: 1020, kind: "hurdle" },
        { x: 640, kind: "crate" }
      ]
    },
    {
      name: "Train Yard",
      tag: "BOXCAR LEAP",
      skyTop: "#ff9f1c", skyBot: "#fff3b0", sunColor: "#ffffff", farColor: "#d97724",
      groundTop: "#7f8c8d", groundMain: "#5c6670", groundDark: "#3f464e", accent: "#ff477e",
      theme: "trainyard", quota: 44, maxAlive: 8, spawnDelay: 0.49,
      pool: ["goon", "tipper", "popper", "brute", "dasher"],
      platforms: [
        { x: 120, y: 446, w: 320, h: 24, kind: "ledge" },
        { x: 440, y: 516, w: 80, h: 16, kind: "step" },
        { x: 520, y: 416, w: 240, h: 24, kind: "ledge" },
        { x: 760, y: 516, w: 80, h: 16, kind: "step" },
        { x: 840, y: 446, w: 320, h: 24, kind: "ledge" }
      ],
      obstacles: [
        { x: 280, y: 446, kind: "crate" },
        { x: 640, y: 416, kind: "crate" },
        { x: 1000, y: 446, kind: "crate" },
        { x: 380, kind: "hurdle" },
        { x: 900, kind: "hurdle" }
      ]
    },
    {
      name: "Rooftop Skyline",
      tag: "SUNSET SHOWDOWN",
      skyTop: "#ff6f59", skyBot: "#ffd166", sunColor: "#fff6cc", farColor: "#c8556e",
      groundTop: "#9aa5be", groundMain: "#636f8a", groundDark: "#454f68", accent: "#ffbe0b",
      theme: "rooftop", quota: 48, maxAlive: 8, spawnDelay: 0.46,
      pool: ["goon", "tipper", "popper", "brute", "dasher"],
      platforms: [
        { x: 110, y: 468, w: 210, h: 20, kind: "ledge" },
        { x: 360, y: 386, w: 210, h: 20, kind: "ledge" },
        { x: 710, y: 386, w: 210, h: 20, kind: "ledge" },
        { x: 960, y: 468, w: 210, h: 20, kind: "ledge" }
      ],
      obstacles: [
        { x: 640, kind: "spring" },
        { x: 210, y: 468, kind: "crate" },
        { x: 1070, y: 468, kind: "crate" },
        { x: 465, kind: "hurdle" },
        { x: 815, kind: "hurdle" }
      ]
    },
    {
      name: "Penthouse Deck",
      tag: "FINAL BOSS: BIG BRIM",
      skyTop: "#3a2c7a", skyBot: "#ff8866", sunColor: "#ffd84d", farColor: "#533d99",
      groundTop: "#ff477e", groundMain: "#363b5e", groundDark: "#242842", accent: "#ffd84d",
      theme: "boss", grantBlade: true, quota: 1, maxAlive: 4, spawnDelay: 4.0,
      pool: ["goon", "tipper", "popper", "dasher", "brute"],
      platforms: [
        { x: 120, y: 446, w: 240, h: 20, kind: "ledge" },
        { x: 920, y: 446, w: 240, h: 20, kind: "ledge" },
        { x: 360, y: 520, w: 72, h: 16, kind: "step" },
        { x: 848, y: 520, w: 72, h: 16, kind: "step" }
      ],
      obstacles: [
        { x: 240, y: 446, kind: "crate" },
        { x: 1040, y: 446, kind: "crate" },
        { x: 460, kind: "spring" },
        { x: 820, kind: "spring" }
      ]
    }
  ];

  // =========================================================================
  // Global Game State
  // =========================================================================
  let mode = "title"; // "title" | "playing" | "stage_clear" | "paused" | "gameover" | "victory"
  let prevModeBeforePause = "playing";
  let stageIdx = 0;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let comboTimer = 0;
  let runTime = 0;
  let koCount = 0;
  let stageKills = 0;
  let stageSpawned = 0;
  let spawnTimer = 0.4;
  let stageClearTimer = 0;
  let worldTime = 0;
  let hitstop = 0;
  let shakeMag = 0;
  let flashAlpha = 0;
  let bannerText = "";
  let bannerSub = "";
  let bannerTimer = 0;
  let turboTimer = 0;
  let bossDefeatedAnim = 0;
  let demoTimer = 0;

  // Entities
  let player = null;
  let enemies = [];
  let projectiles = [];
  let pickups = [];
  let hats = [];
  let particles = [];
  let popups = [];
  let afterimages = [];
  let bossHat = null;
  let shockwaves = [];
  let shurikens = [];
  let slashLines = [];
  let smokePuffs = [];
  let platforms = [];
  let obstacles = [];
  let skyHats = [];
  let cloneGhosts = [];

  // Input State
  const keys = Object.create(null);
  const justPressed = Object.create(null);
  const touchHeld = { left: false, right: false, slide: false, jump: false, strike: false, dash: false, special: false };
  let mouseDown = false;
  let mouseX = W * 0.5;
  let mouseY = H * 0.5;
  let mouseActiveTimer = 0;
  let activePointers = new Map();

  // HUD clickable button rects (in logical coords)
  const pauseBtn = { x: W - 64, y: 24, w: 42, h: 42 };
  const muteBtn = { x: W - 116, y: 24, w: 42, h: 42 };
  const startBtn = { x: W * 0.5 - 150, y: 468, w: 300, h: 78 };
  const restartBtn = { x: W * 0.5 - 155, y: 492, w: 310, h: 72 };
  const resumeBtn = { x: W * 0.5 - 140, y: 386, w: 280, h: 68 };

  function resetTouchHeld() {
    touchHeld.left = false;
    touchHeld.right = false;
    touchHeld.slide = false;
    touchHeld.jump = false;
    touchHeld.strike = false;
    touchHeld.dash = false;
    touchHeld.special = false;
  }

  function clearInputs() {
    for (const k in keys) keys[k] = false;
    for (const k in justPressed) justPressed[k] = false;
    resetTouchHeld();
    activePointers.clear();
    mouseDown = false;
  }

  function toLogical(clientX, clientY) {
    return {
      x: (clientX - viewX) / viewScale,
      y: (clientY - viewY) / viewScale
    };
  }

  function hitRect(px, py, r, pad) {
    const p = pad || 0;
    return px >= r.x - p && px <= r.x + r.w + p && py >= r.y - p && py <= r.y + r.h + p;
  }

  function hitCircle(px, py, c, pad) {
    const dx = px - c.x;
    const dy = py - c.y;
    const rr = c.r + (pad || 0);
    return dx * dx + dy * dy <= rr * rr;
  }

  // =========================================================================
  // Entity Factories
  // =========================================================================
  function createPlayer() {
    const band = [];
    for (let i = 0; i < 9; i++) band.push({ x: W * 0.28 - i * 8, y: GROUND_Y - 96 });
    return {
      x: W * 0.26,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: 5,
      maxHp: 5,
      onGround: true,
      jumpsLeft: 2,
      coyoteTimer: 0,
      jumpBuffer: 0,
      attackTimer: 0,
      attackDur: 0,
      attackCooldown: 0,
      comboStep: 0,
      comboWindow: 0,
      attackHitIds: new Set(),
      attackType: "jab",
      dashTimer: 0,
      dashCooldown: 0,
      dashHitIds: new Set(),
      slideTimer: 0,
      slideCooldown: 0,
      diveKick: false,
      shurikenCooldown: 0,
      wallDir: 0,
      flipSpin: 0,
      invuln: 0,
      hurtTimer: 0,
      special: 30, // starts partly charged so player gets a taste fast!
      maxSpecial: 100,
      specialTimer: 0,
      staffTimer: 0, // Stage 4 grants Ninja Bo Staff!
      hasBlade: false, // Stage 10 unlocks glowing Storm Blade!
      blitzUnlocked: false, // Stage 10 unlocks Thunder Clone Blitz [R]!
      blitzCooldown: 0,
      blitzTimer: 0,
      squashX: 1,
      squashY: 1,
      walkPhase: 0,
      band
    };
  }

  let nextEnemyId = 1;
  function createEnemy(type, side) {
    const spawnX = side < 0 ? ARENA_LEFT - 45 : ARENA_RIGHT + 45;
    const base = {
      id: nextEnemyId++,
      type,
      x: spawnX,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: side < 0 ? 1 : -1,
      hp: 3,
      maxHp: 3,
      speed: 175,
      scale: 1,
      radius: 26,
      height: 112,
      state: "enter",
      stateTimer: 0,
      attackCooldown: 0.7 + Math.random() * 0.5,
      windup: 0,
      activeAttack: 0,
      hurtTimer: 0,
      flash: 0,
      knockTimer: 0,
      walkPhase: Math.random() * 6.28,
      squashX: 1,
      squashY: 1,
      suit: "#3b5284",
      vest: "#5c76ad",
      hatColor: "#1f2438",
      hatBand: "#ffd84d",
      scoreVal: 120,
      hasHitPlayer: false,
      hatOn: true,
      phase: 1,
      bossPattern: 0,
      bossChargeDir: -1
    };

    if (type === "tipper") {
      base.hp = base.maxHp = 2;
      base.speed = 265;
      base.scale = 0.88;
      base.suit = "#1fa97c";
      base.vest = "#65e6b4";
      base.hatColor = "#1a3c34";
      base.hatBand = "#ffffff";
      base.scoreVal = 150;
    } else if (type === "popper") {
      base.hp = base.maxHp = 3;
      base.speed = 135;
      base.suit = "#7e4ac9";
      base.vest = "#b388ff";
      base.hatColor = "#3c1e66";
      base.hatBand = "#ffd166";
      base.attackCooldown = 1.2 + Math.random() * 0.6;
      base.scoreVal = 190;
    } else if (type === "brute") {
      base.hp = base.maxHp = 7;
      base.speed = 122;
      base.scale = 1.38;
      base.radius = 38;
      base.height = 148;
      base.suit = "#e63946";
      base.vest = "#ff8fa3";
      base.hatColor = "#192038";
      base.hatBand = "#ffbe0b";
      base.attackCooldown = 1.1;
      base.scoreVal = 320;
    } else if (type === "dasher") {
      base.hp = base.maxHp = 3;
      base.speed = 225;
      base.scale = 1.0;
      base.suit = "#ff7b00";
      base.vest = "#ffc300";
      base.hatColor = "#242423";
      base.hatBand = "#00f5d4";
      base.attackCooldown = 0.9;
      base.scoreVal = 240;
    } else if (type === "boss") {
      base.hp = base.maxHp = 145;
      base.speed = 195;
      base.scale = 2.15;
      base.radius = 62;
      base.height = 232;
      base.suit = "#a3164d";
      base.vest = "#ff477e";
      base.hatColor = "#241438";
      base.hatBand = "#ffd84d";
      base.scoreVal = 5000;
      base.state = "idle";
      base.stateTimer = 0.7;
      base.chargeComboLeft = 0;
      base.announcedPhase = 1;
      base.x = ARENA_RIGHT - 130;
      base.facing = -1;
    }
    return base;
  }

  // =========================================================================
  // Juice Helpers (Particles, Popups, Flying Fedoras, Afterimages)
  // =========================================================================
  function spawnParticles(x, y, color, count, speed, upBias, size) {
    for (let i = 0; i < count; i++) {
      if (particles.length > 180) particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * (speed || 280);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (upBias || 90),
        life: 0.35 + Math.random() * 0.42,
        maxLife: 0.77,
        size: (size || 7) * (0.65 + Math.random() * 0.7),
        color,
        shape: Math.random() < 0.35 ? "star" : Math.random() < 0.65 ? "square" : "circle",
        rot: Math.random() * 6.28,
        vrot: (Math.random() - 0.5) * 14,
        gravity: 780
      });
    }
  }

  function spawnConfetti(x, y, count) {
    const colors = ["#ff477e", "#ffd84d", "#00d4ff", "#70e000", "#ff8c42", "#ffffff"];
    for (let i = 0; i < count; i++) {
      if (particles.length > 220) particles.shift();
      const ang = -Math.PI * (0.1 + Math.random() * 0.8);
      const spd = 220 + Math.random() * 520;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 120,
        life: 1.1 + Math.random() * 1.1,
        maxLife: 2.2,
        size: 8 + Math.random() * 7,
        color: colors[i % colors.length],
        shape: "square",
        rot: Math.random() * 6.28,
        vrot: (Math.random() - 0.5) * 16,
        gravity: 480
      });
    }
  }

  function spawnPopup(x, y, text, color, scale) {
    if (popups.length > 18) popups.shift();
    let px = x + (Math.random() - 0.5) * 34;
    let py = y;
    for (let i = popups.length - 1; i >= Math.max(0, popups.length - 4); i--) {
      if (Math.abs(popups[i].x - px) < 75 && Math.abs(popups[i].y - py) < 36) {
        py -= 34;
      }
    }
    popups.push({
      x: px,
      y: py,
      text,
      color: color || "#ffd84d",
      life: 0.68,
      maxLife: 0.68,
      scale: scale || 1,
      rot: (Math.random() - 0.5) * 0.24,
      vy: -115
    });
  }

  function spawnHat(x, y, color, band, vx, scale, type) {
    if (hats.length > 14) hats.shift();
    hats.push({
      x,
      y,
      vx: vx || (Math.random() - 0.5) * 420,
      vy: -420 - Math.random() * 200,
      rot: 0,
      vrot: (vx >= 0 ? 1 : -1) * (10 + Math.random() * 6),
      color,
      band,
      scale: scale || 1,
      type: type || "fedora",
      life: 2.6
    });
  }

  function spawnPickup(x, y, kind) {
    if (pickups.length > 6) pickups.shift();
    pickups.push({
      x,
      y: Math.min(GROUND_Y - 24, y),
      vy: -320,
      kind,
      life: 11,
      bob: Math.random() * 6.28
    });
  }

  function showBanner(text, sub, dur) {
    bannerText = text;
    bannerSub = sub || "";
    bannerTimer = dur || 1.8;
  }

  function spawnSmoke(x, y, count) {
    for (let i = 0; i < (count || 6); i++) {
      if (smokePuffs.length > 48) smokePuffs.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 110;
      smokePuffs.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 20,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        r: 14 + Math.random() * 14,
        life: 0.32 + Math.random() * 0.22,
        maxLife: 0.54
      });
    }
  }

  function spawnSlash(x, y, angle, len, color) {
    if (slashLines.length > 18) slashLines.shift();
    slashLines.push({
      x,
      y,
      angle,
      len: len || 110,
      color: color || "#ffffff",
      life: 0.18,
      maxLife: 0.18
    });
  }

  function throwShuriken(x, y, dir, vy, isSpecial) {
    if (shurikens.length > 24) shurikens.shift();
    shurikens.push({
      x,
      y,
      vx: dir * (isSpecial ? 780 : 880),
      vy: vy || 0,
      rot: 0,
      r: isSpecial ? 16 : 13,
      life: 1.35,
      color: isSpecial ? "#ffd84d" : "#00d4ff",
      dmg: isSpecial ? 2 : 1,
      hitIds: new Set()
    });
  }

  function randWord(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // =========================================================================
  // Game Flow Control
  // =========================================================================
  function buildStageLayout(st) {
    platforms = (st.platforms || []).map(function (pl) {
      return { x: pl.x, y: pl.y, w: pl.w, h: pl.h || 18, kind: pl.kind || "ledge" };
    });
    obstacles = (st.obstacles || []).map(function (ob) {
      return {
        x: ob.x,
        y: ob.y || GROUND_Y,
        kind: ob.kind,
        hp: ob.kind === "crate" ? 2 : 1,
        maxHp: ob.kind === "crate" ? 2 : 1,
        w: ob.kind === "spring" ? 64 : ob.kind === "hurdle" ? 56 : 56,
        h: ob.kind === "spring" ? 22 : ob.kind === "hurdle" ? 44 : 52,
        flash: 0,
        bounce: 0
      };
    });
  }

  function resolveEntityPlatforms(ent, prevY) {
    for (let i = 0; i < platforms.length; i++) {
      const pl = platforms[i];
      if (ent.x < pl.x - 10 || ent.x > pl.x + pl.w + 10) continue;
      // Smooth stair-step climb when moving horizontally into a low step!
      if (pl.kind === "step" && Math.abs(ent.vx) > 25 && prevY > pl.y && prevY <= pl.y + 66 && ent.vy >= -120) {
        ent.y = pl.y;
        ent.vy = 0;
        if ("onGround" in ent) ent.onGround = true;
        return true;
      }
      // Standard one-way landing from above
      if (ent.vy >= 0 && prevY <= pl.y + 14 && ent.y >= pl.y) {
        ent.y = pl.y;
        ent.vy = 0;
        if ("onGround" in ent) ent.onGround = true;
        return true;
      }
    }
    return false;
  }

  function smashObstacleAt(hitX, hitY, radius, dir) {
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      if (ob.kind === "spring") continue;
      const cx = ob.x;
      const cy = ob.y - ob.h * 0.5;
      if (Math.hypot(cx - hitX, cy - hitY) < radius + ob.w * 0.55) {
        ob.hp--;
        ob.flash = 0.14;
        spawnParticles(cx, cy, ob.kind === "crate" ? "#d4a373" : "#ffd84d", 8, 260, 100, 7);
        AudioFX.punch(combo + 2, ob.hp <= 0);
        if (ob.hp <= 0) {
          addScore(ob.kind === "crate" ? 100 : 60, cx, cy - 26, ob.kind === "crate" ? "SMASH!" : "CRASH!");
          if (ob.kind === "crate") {
            const roll = Math.random();
            if (stageIdx >= 3 && player && player.staffTimer < 4 && roll < 0.36) {
              spawnPickup(cx, cy, "staff");
            } else if (player && player.hp < player.maxHp && roll < 0.68) {
              spawnPickup(cx, cy, "heart");
            } else {
              spawnPickup(cx, cy, "espresso");
            }
          }
          obstacles.splice(i, 1);
        }
      }
    }
  }

  function startStage(idx) {
    stageIdx = idx;
    const st = STAGES[stageIdx];
    stageKills = 0;
    stageSpawned = 0;
    spawnTimer = idx === 0 ? 0.35 : 0.7;
    projectiles = [];
    shockwaves = [];
    shurikens = [];
    slashLines = [];
    smokePuffs = [];
    skyHats = [];
    cloneGhosts = [];
    bossHat = null;
    enemies = [];
    buildStageLayout(st);

    if (player) {
      player.x = Math.min(Math.max(player.x, ARENA_LEFT + 60), st.twoFloor ? 260 : 320);
      player.y = GROUND_Y;
      player.vy = 0;
      if (idx === 4 && player.maxHp < 6) {
        player.maxHp = 6;
        player.hp = Math.min(player.maxHp, player.hp + 2);
      }
      if (st.grantStaff) {
        player.staffTimer = 999; // Full Stage 4 with Ninja Bo Staff!
      } else if (player.staffTimer > 120) {
        player.staffTimer = 18; // Bonus 18s carry-over after Stage 4!
      }
      if (st.grantBlade) {
        player.hasBlade = true;
        player.blitzUnlocked = true;
        player.staffTimer = 0; // Upgrades to legendary Storm Blade!
        player.maxHp = Math.max(player.maxHp, 7);
        player.hp = player.maxHp;
        player.special = player.maxSpecial;
      }
    }

    if (idx === STAGES.length - 1) {
      const boss = createEnemy("boss", 1);
      enemies.push(boss);
      stageSpawned = 1;
      AudioFX.bossWarn();
      showBanner("STAGE 10: FURIOUS BIG BRIM!", "NEW WEAPON: STORM BLADE + NEW SKILL: THUNDER BLITZ [R]!", 2.8);
    } else if (st.grantStaff) {
      showBanner("STAGE 4: " + st.name.toUpperCase(), "BO STAFF UNLOCKED! KO " + st.quota + "!", 2.4);
    } else if (st.twoFloor) {
      showBanner("STAGE 6: " + st.name.toUpperCase(), "CLOSED 2-FLOOR ROOM! KO " + st.quota + "!", 2.4);
    } else {
      showBanner("STAGE " + (idx + 1) + ": " + st.name.toUpperCase(), st.tag + " — KO " + st.quota + "!", 1.9);
    }

    // Fast fun moment: spawn a lively wave right away!
    if (idx === 0) {
      for (let s = 0; s < 3; s++) {
        const g = createEnemy("goon", s === 2 ? -1 : 1);
        g.x = s === 0 ? ARENA_RIGHT + 40 : s === 1 ? ARENA_RIGHT + 160 : ARENA_LEFT - 45;
        enemies.push(g);
      }
      stageSpawned = 3;
    } else if (st.twoFloor) {
      const topLeft = createEnemy("tipper", -1);
      topLeft.x = 240; topLeft.y = 360; topLeft.state = "chase";
      const topRight = createEnemy("popper", 1);
      topRight.x = 980; topRight.y = 360; topRight.state = "chase";
      enemies.push(topLeft, topRight);
      stageSpawned = 2;
    }
  }

  function startNewGame() {
    AudioFX.unlock();
    mode = "playing";
    score = 0;
    combo = 0;
    maxCombo = 0;
    comboTimer = 0;
    runTime = 0;
    koCount = 0;
    turboTimer = 0;
    hitstop = 0;
    shakeMag = 0;
    flashAlpha = 0;
    bossDefeatedAnim = 0;
    player = createPlayer();
    enemies = [];
    projectiles = [];
    pickups = [];
    hats = [];
    particles = [];
    popups = [];
    afterimages = [];
    bossHat = null;
    shockwaves = [];
    shurikens = [];
    slashLines = [];
    smokePuffs = [];
    skyHats = [];
    cloneGhosts = [];
    clearInputs();
    startStage(0);
    canvas.focus();
  }

  function setupTitleDemo() {
    player = createPlayer();
    player.x = W * 0.42;
    buildStageLayout(STAGES[0]);
    enemies = [];
    projectiles = [];
    hats = [];
    particles = [];
    popups = [];
    afterimages = [];
    shockwaves = [];
    const e1 = createEnemy("goon", 1);
    e1.x = W * 0.65;
    const e2 = createEnemy("tipper", -1);
    e2.x = W * 0.19;
    enemies.push(e1, e2);
    demoTimer = 0;
  }

  function pauseGame() {
    if (mode === "playing" || mode === "stage_clear") {
      prevModeBeforePause = mode;
      mode = "paused";
      clearInputs();
    }
  }

  function resumeGame() {
    if (mode === "paused") {
      AudioFX.unlock();
      mode = prevModeBeforePause || "playing";
      clearInputs();
      canvas.focus();
    }
  }

  // Pause automatically when tab is hidden
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      pauseGame();
    }
  });

  // =========================================================================
  // Input Handling (Keyboard + Mouse + Multi-Touch)
  // =========================================================================
  function bindKey(code, isDown) {
    if (isDown && !keys[code]) justPressed[code] = true;
    keys[code] = isDown;
  }

  window.addEventListener("keydown", function (e) {
    const code = e.code;
    if (
      code === "Space" ||
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight"
    ) {
      e.preventDefault();
    }
    AudioFX.unlock();
    bindKey(code, true);

    if (mode === "title" && (code === "Space" || code === "Enter")) {
      startNewGame();
      return;
    }
    if ((mode === "gameover" || mode === "victory") && (code === "Space" || code === "Enter" || code === "KeyR")) {
      startNewGame();
      return;
    }
    if (code === "KeyP" || code === "Escape") {
      if (mode === "paused") resumeGame();
      else pauseGame();
      return;
    }
    if (code === "KeyM") {
      AudioFX.muted = !AudioFX.muted;
    }
  }, { passive: false });

  window.addEventListener("keyup", function (e) {
    bindKey(e.code, false);
  });

  canvas.addEventListener("contextmenu", function (e) {
    e.preventDefault();
  });

  function recomputeTouchButtons() {
    resetTouchHeld();
    activePointers.forEach(function (info) {
      if (info.btn) touchHeld[info.btn] = true;
    });
  }

  function findTouchButton(sx, sy) {
    const order = (player && player.blitzUnlocked)
      ? ["blitz", "special", "dash", "slide", "jump", "strike", "left", "right"]
      : ["special", "dash", "slide", "jump", "strike", "left", "right"];
    for (let i = 0; i < order.length; i++) {
      const k = order[i];
      const b = touchBtns[k];
      if (b && hitCircle(sx, sy, b, 12)) return k;
    }
    return null;
  }

  function handlePointerDown(e) {
    AudioFX.unlock();
    const sx = e.clientX;
    const sy = e.clientY;
    const p = toLogical(sx, sy);
    mouseX = p.x;
    mouseY = p.y;

    if (e.pointerType === "touch") {
      if (!isTouchDevice) {
        isTouchDevice = true;
        resize();
      }
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    }

    const hudPad = e.pointerType === "touch" ? 16 : 0;

    // Mute button (all modes)
    if (hitRect(p.x, p.y, muteBtn, hudPad)) {
      AudioFX.muted = !AudioFX.muted;
      return;
    }

    if (mode === "title") {
      if (hitRect(p.x, p.y, startBtn, 20) || sy > screenH * 0.28) {
        startNewGame();
      }
      return;
    }

    if (mode === "paused") {
      if (hitRect(p.x, p.y, resumeBtn, 20) || sy > screenH * 0.34) {
        resumeGame();
      }
      return;
    }

    if (mode === "gameover" || mode === "victory") {
      if (hitRect(p.x, p.y, restartBtn, 20) || sy > screenH * 0.42) {
        startNewGame();
      }
      return;
    }

    // Pause button during play
    if (hitRect(p.x, p.y, pauseBtn, hudPad)) {
      pauseGame();
      return;
    }

    // Tap/click the glowing BLITZ badge in Stage 10 to trigger Thunder Blitz!
    if (player && player.blitzUnlocked && player.blitzCooldown <= 0 && mode === "playing") {
      if (hitRect(p.x, p.y, { x: 22, y: 102, w: 220, h: 34 }, hudPad)) {
        triggerThunderBlitz();
        return;
      }
    }

    if (e.pointerType === "touch") {
      const btn = findTouchButton(sx, sy);
      if (btn) {
        activePointers.set(e.pointerId, { btn, x: sx, y: sy });
        if (btn === "jump") justPressed["TouchJump"] = true;
        if (btn === "slide") justPressed["TouchSlide"] = true;
        if (btn === "strike") justPressed["TouchStrike"] = true;
        if (btn === "dash") justPressed["TouchDash"] = true;
        if (btn === "blitz") justPressed["TouchBlitz"] = true;
        if (btn === "special") justPressed["TouchSpecial"] = true;
        recomputeTouchButtons();
      } else if (sy < (touchDeckTop || screenH)) {
        // Friendly fallback: tapping directly on the arena turns & strikes!
        activePointers.set(e.pointerId, { btn: "strike", x: sx, y: sy });
        justPressed["TouchStrike"] = true;
        if (player) player.facing = p.x >= player.x ? 1 : -1;
        recomputeTouchButtons();
      }
      return;
    }

    // Mouse controls
    if (e.button === 2) {
      justPressed["MouseDash"] = true;
      if (player) player.facing = p.x >= player.x ? 1 : -1;
    } else {
      mouseDown = true;
      mouseActiveTimer = 0.45;
      justPressed["MouseStrike"] = true;
      if (player) player.facing = p.x >= player.x ? 1 : -1;
    }
  }

  function handlePointerMove(e) {
    const sx = e.clientX;
    const sy = e.clientY;
    const p = toLogical(sx, sy);
    mouseX = p.x;
    mouseY = p.y;
    if (e.pointerType === "touch" && activePointers.has(e.pointerId)) {
      const info = activePointers.get(e.pointerId);
      // Smooth thumb slide across <, >, and SLIDE on the left pad!
      if (info.btn === "left" || info.btn === "right" || info.btn === "slide") {
        if (sx < screenW * 0.5 && touchBtns.left && touchBtns.right) {
          if (touchBtns.slide && sy < (touchBtns.left.y - touchBtns.left.r * 0.72) && hitCircle(sx, sy, touchBtns.slide, 22)) {
            if (info.btn !== "slide") justPressed["TouchSlide"] = true;
            info.btn = "slide";
          } else {
            info.btn = sx < (touchBtns.left.x + touchBtns.right.x) * 0.5 ? "left" : "right";
          }
          recomputeTouchButtons();
        }
      }
      info.x = sx;
      info.y = sy;
    }
  }

  function handlePointerUp(e) {
    if (e.pointerType === "touch") {
      activePointers.delete(e.pointerId);
      recomputeTouchButtons();
    } else if (e.button !== 2) {
      mouseDown = false;
    }
  }

  // Extra iOS Safari guards: prevent scroll/zoom/callout & unlock audio on touchstart
  canvas.addEventListener("touchstart", function (e) {
    AudioFX.unlock();
    if (!isTouchDevice) { isTouchDevice = true; resize(); }
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  canvas.addEventListener("touchmove", function (e) {
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  canvas.addEventListener("dblclick", function (e) { e.preventDefault(); });
  canvas.addEventListener("pointerdown", handlePointerDown);
  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointerup", handlePointerUp);
  window.addEventListener("pointercancel", handlePointerUp);

  // =========================================================================
  // Combat Logic
  // =========================================================================
  function addScore(pts, x, y, label) {
    const mult = 1 + Math.min(4, Math.floor(combo / 5)) * 0.5;
    const total = Math.round(pts * mult);
    score += total;
    saveBest(score);
    if (label) {
      spawnPopup(x, y, label, "#ffd84d", 1.05);
    }
  }

  function registerCombo() {
    combo++;
    comboTimer = 2.6;
    if (combo > maxCombo) maxCombo = combo;
  }

  function hurtPlayer(dmg, fromX) {
    if (!player || player.invuln > 0 || player.dashTimer > 0 || player.specialTimer > 0 || mode !== "playing") return;
    player.hp = Math.max(0, player.hp - dmg);
    player.invuln = 1.05;
    player.hurtTimer = 0.25;
    player.attackTimer = 0;
    const dir = player.x >= fromX ? 1 : -1;
    player.vx = dir * 320;
    player.vy = -420;
    player.onGround = false;
    player.squashX = 1.3;
    player.squashY = 0.72;
    combo = 0;
    shakeMag = 14;
    hitstop = 0.055;
    flashAlpha = 0.28;
    AudioFX.hurt();
    spawnParticles(player.x, player.y - 58, "#ff477e", 12, 320, 120, 8);
    spawnPopup(player.x, player.y - 125, "OUCH!", "#ff477e", 1.15);

    if (player.hp <= 0) {
      mode = "gameover";
      saveBest(score);
      clearInputs();
    }
  }

  function triggerSpecial() {
    if (!player || player.special < player.maxSpecial) return;
    player.special = 0;
    player.specialTimer = 0.62;
    player.invuln = Math.max(player.invuln, 0.8);
    player.flipSpin = Math.PI * 6;
    player.vx *= 0.2;
    player.vy = -340;
    player.onGround = false;
    player.diveKick = false;
    hitstop = 0.055;
    shakeMag = 20;
    flashAlpha = 0.38;
    AudioFX.special();
    spawnSmoke(player.x, player.y - 52, 10);
    spawnSlash(player.x, player.y - 60, -0.3, 185, "#ffd84d");
    spawnSlash(player.x, player.y - 60, 0.4, 185, "#00d4ff");
    spawnPopup(player.x, player.y - 154, "CYCLONE STORM!", "#ffd84d", 1.45);
    spawnParticles(player.x, player.y - 60, "#ffd84d", 28, 640, 150, 10);
    spawnParticles(player.x, player.y - 60, "#00d4ff", 20, 540, 120, 8);

    // Fire 6 golden ninja shurikens radially!
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6;
      throwShuriken(player.x, player.y - 62, Math.cos(ang), Math.sin(ang) * 420, true);
    }

    // Clear enemy projectiles into sparkles!
    for (let i = projectiles.length - 1; i >= 0; i--) {
      spawnParticles(projectiles[i].x, projectiles[i].y, "#ffd84d", 6, 220, 40, 6);
      projectiles.splice(i, 1);
    }

    // Blast all nearby enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      if (Math.hypot(dx, dy) < 365) {
        const dir = dx >= 0 ? 1 : -1;
        damageEnemy(e, e.type === "boss" ? 6 : 5, dir, true, 560);
      }
    }
  }

  function damageEnemy(e, dmg, dir, heavy, knockSpeed) {
    if (e.hp <= 0) return;
    e.hp -= dmg;
    e.flash = 0.14;
    e.hurtTimer = e.type === "boss" ? 0.12 : 0.26;
    e.windup = 0;
    e.activeAttack = 0;
    e.squashX = 0.72;
    e.squashY = 1.28;

    const kMul = e.type === "boss" ? 0.18 : e.type === "brute" ? 0.55 : 1.0;
    e.vx = dir * (knockSpeed || (heavy ? 470 : 280)) * kMul;
    if (e.type !== "boss") {
      e.vy = heavy ? -390 : -180;
    }

    // Build player star meter
    if (player) {
      player.special = Math.min(player.maxSpecial, player.special + (heavy ? 10 : 6));
    }

    registerCombo();
    hitstop = Math.max(hitstop, heavy ? 0.04 : 0.022);
    shakeMag = Math.max(shakeMag, heavy ? 11 : 6);
    AudioFX.punch(combo, heavy);

    const hitX = e.x - dir * 16;
    const hitY = e.y - e.height * 0.56;
    spawnParticles(hitX, hitY, heavy ? "#ffd84d" : "#ffffff", heavy ? 12 : 7, heavy ? 380 : 250, 90, heavy ? 9 : 6);
    const words = heavy ? ["WHAM!", "KAPOW!", "BAM!", "BOOM!"] : ["POW!", "BONK!", "SMACK!", "BOP!"];
    if (heavy || combo % 2 === 1) {
      spawnPopup(hitX, hitY - 38, randWord(words), heavy ? "#ffd84d" : "#ffffff", heavy ? 1.18 : 0.92);
    }

    // Knock hat loose on half HP or KO!
    if (e.hatOn && e.type !== "boss" && e.hp <= e.maxHp * 0.5) {
      e.hatOn = false;
      spawnHat(e.x, e.y - e.height + 16, e.hatColor, e.hatBand, dir * (220 + Math.random() * 140), e.scale, e.type === "tipper" ? "bowler" : "fedora");
    }

    if (e.hp <= 0) {
      koEnemy(e, dir);
    }
  }

  function koEnemy(e, dir) {
    koCount++;
    stageKills++;
    if (e.hatOn && e.type !== "boss") {
      e.hatOn = false;
      spawnHat(e.x, e.y - e.height + 14, e.hatColor, e.hatBand, dir * 320, e.scale, e.type === "tipper" ? "bowler" : "fedora");
    }
    AudioFX.ko(e.type === "brute" || e.type === "boss");
    spawnParticles(e.x, e.y - e.height * 0.5, e.suit, e.type === "boss" ? 36 : 16, e.type === "boss" ? 640 : 420, 180, 9);
    spawnParticles(e.x, e.y - e.height * 0.5, "#ffd84d", e.type === "boss" ? 28 : 10, 480, 200, 8);
    spawnPopup(e.x, e.y - e.height - 10, e.type === "boss" ? "BOSS KO!!" : "KO!", "#00f5d4", e.type === "boss" ? 1.65 : 1.2);
    addScore(e.scoreVal, e.x, e.y - e.height * 0.6);

    if (e.type === "boss") {
      bossDefeatedAnim = 2.2;
      bossHat = null;
      shockwaves = [];
      projectiles = [];
      spawnConfetti(e.x, e.y - 120, 75);
      spawnHat(e.x, e.y - e.height + 10, e.hatColor, e.hatBand, -dir * 260, 2.2, "fedora");
      AudioFX.victory();
      shakeMag = 24;
      flashAlpha = 0.45;
      // Clear remaining mini goons joyfully!
      for (let i = enemies.length - 1; i >= 0; i--) {
        if (enemies[i] !== e) {
          spawnConfetti(enemies[i].x, enemies[i].y - 60, 12);
          enemies.splice(i, 1);
        }
      }
      return;
    }

    // Friendly pickups tuned for long 30-48 enemy stages!
    const roll = Math.random();
    if (player && player.hp < player.maxHp && (roll < 0.28 || (e.type === "brute" && roll < 0.65))) {
      spawnPickup(e.x, e.y - 40, "heart");
    } else if (stageIdx >= 3 && player && !player.hasBlade && player.staffTimer < 6 && roll > 0.88) {
      spawnPickup(e.x, e.y - 40, "staff");
    } else if (roll > 0.82) {
      spawnPickup(e.x, e.y - 40, "espresso");
    }
  }

  // =========================================================================
  // Update Loops
  // =========================================================================
  function triggerThunderBlitz() {
    if (!player || !player.blitzUnlocked || player.blitzCooldown > 0) return;
    player.blitzCooldown = 6.5;
    player.blitzTimer = 0.5;
    player.invuln = Math.max(player.invuln, 0.9);
    hitstop = 0.06;
    shakeMag = 22;
    flashAlpha = 0.42;
    AudioFX.special();
    spawnPopup(player.x, player.y - 160, "THUNDER BLITZ!", "#00f5d4", 1.5);
    spawnSmoke(player.x, player.y - 50, 10);

    // Clear enemy cork projectiles & sky hats right around Pip!
    for (let i = projectiles.length - 1; i >= 0; i--) {
      spawnParticles(projectiles[i].x, projectiles[i].y, "#00f5d4", 5, 200, 40, 5);
      projectiles.splice(i, 1);
    }

    // Target boss first, else nearest enemies!
    const targets = enemies.slice().sort(function (a, b) {
      if (a.type === "boss") return -1;
      if (b.type === "boss") return 1;
      return Math.abs(a.x - player.x) - Math.abs(b.x - player.x);
    }).slice(0, 3);

    if (targets.length === 0) {
      spawnSlash(player.x + player.facing * 90, player.y - 68, -0.25, 190, "#00f5d4");
      return;
    }

    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      const side = i % 2 === 0 ? -1 : 1;
      const gx = Math.max(ARENA_LEFT + 30, Math.min(ARENA_RIGHT - 30, t.x + side * 64));
      const gy = t.y;
      cloneGhosts.push({ x: gx, y: gy, facing: -side, life: 0.48, color: i === 0 ? "#ffd84d" : "#00f5d4" });
      spawnSlash(t.x, t.y - t.height * 0.55, (i % 2 === 0 ? -0.45 : 0.45), 210, "#00f5d4");
      spawnSlash(t.x, t.y - t.height * 0.55, 0.08, 185, "#ffd84d");
      spawnParticles(t.x, t.y - t.height * 0.5, "#00f5d4", 16, 480, 140, 8);
      damageEnemy(t, t.type === "boss" ? 9 : 8, -side, true, 540);
    }
    // Pip zips behind the primary target!
    const main = targets[0];
    player.x = Math.max(ARENA_LEFT + 30, Math.min(ARENA_RIGHT - 30, main.x + (player.x < main.x ? 92 : -92)));
    player.y = Math.min(GROUND_Y, main.y);
    player.facing = main.x >= player.x ? 1 : -1;
    spawnSmoke(player.x, player.y - 50, 8);
  }

  function updatePlayer(dt) {
    if (!player) return;
    const p = player;
    const turbo = turboTimer > 0;

    if (p.invuln > 0) p.invuln -= dt;
    if (p.hurtTimer > 0) p.hurtTimer -= dt;
    if (p.attackCooldown > 0) p.attackCooldown -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.slideCooldown > 0) p.slideCooldown -= dt;
    if (p.shurikenCooldown > 0) p.shurikenCooldown -= dt;
    if (p.comboWindow > 0) p.comboWindow -= dt;
    if (p.specialTimer > 0) p.specialTimer -= dt;
    if (p.blitzCooldown > 0) p.blitzCooldown = Math.max(0, p.blitzCooldown - dt);
    if (p.blitzTimer > 0) p.blitzTimer = Math.max(0, p.blitzTimer - dt);
    if (p.staffTimer > 0 && !STAGES[stageIdx].grantStaff) p.staffTimer = Math.max(0, p.staffTimer - dt);
    if (mouseActiveTimer > 0) mouseActiveTimer -= dt;
    if (p.flipSpin > 0) p.flipSpin = Math.max(0, p.flipSpin - dt * 19);

    p.squashX += (1 - p.squashX) * Math.min(1, dt * 16);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 16);

    // Gather inputs
    let moveDir = 0;
    if (keys["KeyA"] || keys["ArrowLeft"] || touchHeld.left) moveDir -= 1;
    if (keys["KeyD"] || keys["ArrowRight"] || touchHeld.right) moveDir += 1;

    // Gentle mouse follow while holding left button (only if not using keys)
    if (moveDir === 0 && mouseDown && !isTouchDevice) {
      const dx = mouseX - p.x;
      if (Math.abs(dx) > 58) moveDir = dx > 0 ? 1 : -1;
    }

    const jumpPress = justPressed["KeyW"] || justPressed["ArrowUp"] || justPressed["TouchJump"];
    const slidePress = justPressed["KeyS"] || justPressed["ArrowDown"] || justPressed["KeyC"] || justPressed["TouchSlide"];
    const strikePress = justPressed["Space"] || justPressed["KeyJ"] || justPressed["KeyZ"] || justPressed["TouchStrike"] || justPressed["MouseStrike"];
    const strikeHold = keys["Space"] || keys["KeyJ"] || keys["KeyZ"] || touchHeld.strike || mouseDown;
    const dashPress = justPressed["ShiftLeft"] || justPressed["ShiftRight"] || justPressed["KeyK"] || justPressed["KeyX"] || justPressed["TouchDash"] || justPressed["MouseDash"];
    const specialPress = justPressed["KeyE"] || justPressed["KeyL"] || justPressed["TouchSpecial"];
    const blitzPress = justPressed["KeyR"] || justPressed["KeyU"] || justPressed["KeyV"] || justPressed["TouchBlitz"];
    const shurikenPress = justPressed["KeyF"] || justPressed["KeyQ"];

    if (jumpPress) p.jumpBuffer = 0.14;
    if (p.jumpBuffer > 0) p.jumpBuffer -= dt;

    if (p.onGround) {
      p.coyoteTimer = 0.12;
      p.jumpsLeft = 2;
      p.diveKick = false;
      p.wallDir = 0;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer -= dt;
    }

    // Wall-cling check against arena edges when airborne
    if (!p.onGround && p.vy > -120) {
      if (p.x <= ARENA_LEFT + 6 && moveDir < 0) {
        p.wallDir = -1;
        p.vy = Math.min(p.vy, 165);
        p.jumpsLeft = 1;
        if (Math.random() < dt * 18) spawnParticles(p.x - 18, p.y - 38, "#00d4ff", 1, 90, 20, 4);
      } else if (p.x >= ARENA_RIGHT - 6 && moveDir > 0) {
        p.wallDir = 1;
        p.vy = Math.min(p.vy, 165);
        p.jumpsLeft = 1;
        if (Math.random() < dt * 18) spawnParticles(p.x + 18, p.y - 38, "#00d4ff", 1, 90, 20, 4);
      } else {
        p.wallDir = 0;
      }
    } else {
      p.wallDir = 0;
    }

    // Stage 10 Ultimate New Skill: Thunder Clone Blitz [R] / [U] / [V]
    if (blitzPress && p.blitzUnlocked && p.blitzCooldown <= 0 && p.hurtTimer <= 0) {
      triggerThunderBlitz();
    }

    // Special attack (on touch, STAR button throws shuriken when charging!)
    if (specialPress && p.hurtTimer <= 0) {
      if (p.special >= p.maxSpecial) {
        triggerSpecial();
      } else if (justPressed["TouchSpecial"] && p.shurikenCooldown <= 0) {
        p.shurikenCooldown = turbo ? 0.25 : 0.42;
        if (moveDir !== 0) p.facing = moveDir;
        throwShuriken(p.x + p.facing * 28, p.y - 72, p.facing, 0, false);
        AudioFX.whiff();
      }
    }

    // Dedicated Shuriken Throw [F] / [Q]
    if (shurikenPress && p.shurikenCooldown <= 0 && p.hurtTimer <= 0) {
      p.shurikenCooldown = turbo ? 0.25 : 0.42;
      if (moveDir !== 0) p.facing = moveDir;
      throwShuriken(p.x + p.facing * 28, p.y - 72, p.facing, 0, false);
      p.squashX = 1.16;
      p.squashY = 0.88;
      AudioFX.whiff();
    }

    // Slide Tackle (on ground) OR Ninja Meteor Dive Kick (in air)!
    if (slidePress && p.hurtTimer <= 0 && p.dashTimer <= 0 && p.specialTimer <= 0) {
      if (p.onGround && p.slideCooldown <= 0 && p.slideTimer <= 0) {
        p.slideTimer = 0.34;
        p.slideCooldown = turbo ? 0.38 : 0.56;
        if (moveDir !== 0) p.facing = moveDir;
        p.vx = p.facing * 790;
        p.attackTimer = 0;
        p.attackHitIds.clear();
        p.squashX = 1.35;
        p.squashY = 0.72;
        AudioFX.dash();
        spawnSmoke(p.x - p.facing * 18, p.y - 12, 4);
      } else if (!p.onGround && !p.diveKick) {
        p.diveKick = true;
        p.attackType = "divekick";
        p.attackDur = 0.6;
        p.attackTimer = 0.6;
        p.attackHitIds.clear();
        if (moveDir !== 0) p.facing = moveDir;
        p.vx = p.facing * 640;
        p.vy = 880;
        p.flipSpin = 0;
        AudioFX.dash();
        spawnSlash(p.x, p.y - 40, p.facing > 0 ? 0.9 : -0.9, 95, "#00d4ff");
      }
    }

    // Shadow-Step Ninja Dash (cuts through enemies with smoke puff!)
    if (dashPress && p.dashCooldown <= 0 && p.dashTimer <= 0 && p.hurtTimer <= 0) {
      p.dashTimer = 0.2;
      p.dashCooldown = turbo ? 0.44 : 0.7;
      p.slideTimer = 0;
      p.diveKick = false;
      if (moveDir !== 0) p.facing = moveDir;
      p.vx = p.facing * 1080;
      p.vy = Math.min(0, p.vy * 0.15);
      p.attackTimer = 0;
      p.dashHitIds.clear();
      p.squashX = 1.44;
      p.squashY = 0.68;
      AudioFX.dash();
      spawnSmoke(p.x, p.y - 48, 5);
      spawnParticles(p.x, p.y - 45, "#00d4ff", 9, 240, 40, 6);
    }

    // Jump / Wall-Jump / Ninja Front-Flip Double Jump
    if (p.jumpBuffer > 0 && p.hurtTimer <= 0 && p.dashTimer <= 0) {
      if (p.wallDir !== 0) {
        p.facing = -p.wallDir;
        p.vx = p.facing * 590;
        p.vy = -885;
        p.wallDir = 0;
        p.onGround = false;
        p.jumpsLeft = 1;
        p.jumpBuffer = 0;
        p.flipSpin = Math.PI * 2;
        AudioFX.jump(true);
        spawnSmoke(p.x, p.y - 36, 4);
        spawnPopup(p.x + p.facing * 30, p.y - 110, "WALL JUMP!", "#00f5d4", 0.85);
      } else if (p.coyoteTimer > 0 || p.jumpsLeft > 0) {
        const isDouble = p.coyoteTimer <= 0;
        p.vy = isDouble ? -820 : -875;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpsLeft = isDouble ? 0 : 1;
        p.jumpBuffer = 0;
        p.slideTimer = 0;
        p.diveKick = false;
        if (isDouble) p.flipSpin = Math.PI * 2;
        p.squashX = 0.76;
        p.squashY = 1.28;
        AudioFX.jump(isDouble);
        spawnParticles(p.x, p.y - 6, isDouble ? "#00d4ff" : "#ffffff", 8, 180, 35, 6);
      }
    }

    // 4-Hit Ninja Taijutsu Combo (Snap Palm → Low Sweep Kick → High Roundhouse → Tornado Flying Tackle)
    if ((strikePress || (strikeHold && p.attackCooldown <= 0)) && p.attackCooldown <= 0 && p.dashTimer <= 0 && p.hurtTimer <= 0 && p.specialTimer <= 0 && p.slideTimer <= 0) {
      if (!p.onGround && !p.diveKick) {
        p.attackType = "airkick";
        p.attackDur = 0.28;
        p.attackTimer = 0.28;
        p.attackCooldown = turbo ? 0.19 : 0.26;
        p.flipSpin = Math.PI * 2;
        p.vy = Math.max(p.vy, -120);
        p.vx = p.facing * 520;
      } else {
        if (p.comboWindow <= 0) p.comboStep = 0;
        const seq = ["jab", "sweep", "roundhouse", "tornado"];
        p.attackType = seq[p.comboStep];
        p.attackDur = p.attackType === "tornado" ? 0.34 : p.attackType === "roundhouse" ? 0.24 : 0.19;
        p.attackTimer = p.attackDur;
        p.attackCooldown = turbo
          ? (p.attackType === "tornado" ? 0.24 : 0.12)
          : (p.attackType === "tornado" ? 0.32 : p.attackType === "roundhouse" ? 0.2 : 0.16);
        p.comboStep = (p.comboStep + 1) % 4;
        p.comboWindow = 0.62;
        if (moveDir !== 0) p.facing = moveDir;
        if (p.attackType === "tornado") {
          p.vx = p.facing * 540;
          p.vy = -380;
          p.onGround = false;
          p.flipSpin = Math.PI * 2;
          spawnSmoke(p.x, p.y - 24, 5);
        } else if (p.attackType === "roundhouse") {
          p.vx = p.facing * 310;
          p.squashX = 0.84;
          p.squashY = 1.22;
        } else if (p.attackType === "sweep") {
          p.vx = p.facing * 360;
          p.squashX = 1.26;
          p.squashY = 0.78;
        } else {
          p.vx = p.facing * 240;
        }
      }
      p.attackHitIds.clear();
      AudioFX.whiff();
    }

    // Horizontal motion & Dash pass-through ninja tackle
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.24, color: "#00d4ff" });
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (p.dashHitIds.has(e.id) || e.hp <= 0) continue;
        if (Math.abs(e.x - p.x) < e.radius + 38 && Math.abs(e.y - p.y) < 95) {
          p.dashHitIds.add(e.id);
          damageEnemy(e, turbo ? 2 : 1, p.facing, false, 220);
          spawnSlash(e.x, e.y - 68, (Math.random() - 0.5) * 0.7, 130, "#00f5d4");
          spawnPopup(e.x, e.y - e.height - 20, "SHADOW CUT!", "#00f5d4", 0.92);
        }
      }
    } else if (p.slideTimer > 0) {
      p.slideTimer -= dt;
      p.vx *= Math.pow(0.28, dt);
      afterimages.push({ x: p.x, y: p.y + 18, facing: p.facing, life: 0.18, color: "#06d6a0" });
      if (Math.random() < dt * 20) spawnParticles(p.x - p.facing * 20, p.y - 6, "#ffffff", 1, 110, 45, 5);
      // Slide tackle knocks down & launches enemies into the air for juggles!
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (p.attackHitIds.has(e.id) || e.hp <= 0) continue;
        if (Math.abs(e.x - (p.x + p.facing * 28)) < e.radius + 46 && Math.abs(e.y - p.y) < 76) {
          p.attackHitIds.add(e.id);
          damageEnemy(e, turbo ? 2 : 1, p.facing, true, 320);
          if (e.type !== "boss") e.vy = -590;
          spawnPopup(e.x, e.y - e.height - 16, "TRIP!", "#06d6a0", 0.95);
        }
      }
    } else if (p.hurtTimer <= 0) {
      const topSpeed = turbo ? 610 : 510;
      const targetVx = (p.attackTimer > 0 && p.onGround) ? p.vx * 0.88 : (p.diveKick ? p.facing * 640 : moveDir * topSpeed);
      const accel = p.onGround ? 16 : 10;
      p.vx += (targetVx - p.vx) * Math.min(1, dt * accel);
      if (moveDir !== 0 && p.attackTimer <= 0) p.facing = moveDir;
    }

    // Vertical physics + platform/step resolution
    const prevY = p.y;
    const wasOnGround = p.onGround;
    p.vy += GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.onGround = false;

    const landedPlat = resolveEntityPlatforms(p, prevY);
    if (landedPlat && !wasOnGround) {
      p.squashX = 1.24;
      p.squashY = 0.78;
      if (p.diveKick) { AudioFX.ko(false); p.attackTimer = 0; }
      p.diveKick = false;
    }

    if (p.y >= GROUND_Y) {
      if (!wasOnGround && p.vy > 360) {
        p.squashX = 1.28;
        p.squashY = 0.74;
        spawnParticles(p.x, GROUND_Y, "#ffffff", p.diveKick ? 12 : 5, p.diveKick ? 260 : 130, 45, 5);
        if (p.diveKick) {
          AudioFX.ko(false);
          shakeMag = Math.max(shakeMag, 8);
          p.attackTimer = 0;
        }
      }
      p.y = GROUND_Y;
      p.vy = 0;
      p.onGround = true;
      p.diveKick = false;
    }

    // Spring pads & hurdle collisions
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      if (ob.kind === "spring") {
        if (p.vy >= 0 && Math.abs(p.x - ob.x) < ob.w * 0.65 && Math.abs(p.y - ob.y) < 28) {
          p.vy = -1090;
          p.onGround = false;
          p.jumpsLeft = 1;
          p.flipSpin = Math.PI * 2;
          ob.bounce = 1;
          AudioFX.jump(true);
          spawnParticles(ob.x, ob.y - 12, "#ffd84d", 10, 260, 120, 6);
          spawnPopup(ob.x, ob.y - 68, "BOING!", "#ffd84d", 0.95);
        }
      } else if (ob.kind === "hurdle" && p.slideTimer > 0) {
        // Slide tackle smashes right through hurdles!
        if (Math.abs(p.x - ob.x) < 42 && Math.abs(p.y - ob.y) < 46) {
          smashObstacleAt(ob.x, ob.y - 22, 46, p.facing);
        }
      } else if (ob.kind === "hurdle" && p.dashTimer <= 0 && p.hurtTimer <= 0 && p.onGround) {
        // Gentle hurdle hop prompt if player walks straight into a cone/barrier
        if (Math.abs(p.x - ob.x) < 28 && Math.abs(p.y - ob.y) < 34 && Math.abs(p.vx) > 90) {
          p.x = ob.x + (p.x < ob.x ? -29 : 29);
          p.vx *= -0.35;
          p.vy = -260;
          p.onGround = false;
        }
      }
    }

    // Arena clamp
    if (p.x < ARENA_LEFT) { p.x = ARENA_LEFT; p.vx = Math.max(0, p.vx); }
    if (p.x > ARENA_RIGHT) { p.x = ARENA_RIGHT; p.vx = Math.min(0, p.vx); }

    // Walk / ninja sprint animation
    if (p.onGround && Math.abs(p.vx) > 35) {
      p.walkPhase += dt * (Math.abs(p.vx) * 0.044);
    }

    // Active attack hitbox check
    if (p.attackTimer > 0) {
      p.attackTimer -= dt;
      const hasBlade = p.hasBlade;
      const hasStaff = !hasBlade && p.staffTimer > 0;
      const isHeavy = p.attackType === "roundhouse" || p.attackType === "tornado" || p.attackType === "airkick" || p.attackType === "divekick";
      const baseReach = p.attackType === "tornado" ? 136 : p.attackType === "roundhouse" ? 128 : p.attackType === "sweep" ? 124 : 108;
      const reach = baseReach + (hasBlade ? 64 : hasStaff ? 48 : 0);
      const hitCenterX = p.x + p.facing * (reach * 0.54);
      const hitCenterY = p.y - (p.attackType === "roundhouse" ? 86 : p.attackType === "sweep" ? 28 : p.attackType === "divekick" ? 36 : 64);

      smashObstacleAt(hitCenterX, hitCenterY, hasBlade ? 74 : hasStaff ? 66 : 48, p.facing);

      if (p.attackType === "tornado") {
        afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.16, color: hasBlade ? "#00f5d4" : "#ffd84d" });
      }

      // Deflect enemy cork projectiles with any ninja strike!
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];
        if (Math.hypot(pr.x - hitCenterX, pr.y - hitCenterY) < (hasBlade ? 96 : hasStaff ? 86 : 68)) {
          spawnParticles(pr.x, pr.y, "#ffd84d", 8, 260, 60, 6);
          spawnSlash(pr.x, pr.y, 0.4, 80, hasBlade ? "#00f5d4" : "#ffd84d");
          spawnPopup(pr.x, pr.y - 24, hasBlade ? "BLADE PARRY!" : hasStaff ? "STAFF PARRY!" : "PARRY!", "#00f5d4", 0.95);
          addScore(75, pr.x, pr.y - 10);
          projectiles.splice(i, 1);
          AudioFX.cork();
        }
      }

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (p.attackHitIds.has(e.id) || e.hp <= 0) continue;
        const ex = e.x;
        const ey = e.y - e.height * 0.5;
        const distX = Math.abs(ex - hitCenterX);
        const distY = Math.abs(ey - hitCenterY);
        if (distX < reach * 0.58 + e.radius && distY < 84 + e.height * 0.4) {
          p.attackHitIds.add(e.id);
          const weaponBonus = hasBlade ? 2 : hasStaff ? 1 : 0;
          const dmg = (turbo
            ? (p.attackType === "tornado" ? 4 : isHeavy ? 3 : 2)
            : (p.attackType === "tornado" ? 3 : isHeavy ? 2 : 1)) + weaponBonus;
          const kb = (p.attackType === "tornado" ? 640 : p.attackType === "roundhouse" ? 500 : p.attackType === "sweep" ? 260 : 300) + (hasBlade ? 120 : hasStaff ? 90 : 0);
          damageEnemy(e, dmg, p.facing, isHeavy || hasStaff || hasBlade, kb);

          if (hasBlade) {
            spawnSlash(ex, ey, p.facing > 0 ? -0.35 : 0.35, 175, "#00f5d4");
            if (p.attackType === "tornado") spawnPopup(ex, ey - 62, "STORM SLASH!", "#00f5d4", 1.2);
          } else if (hasStaff && p.attackType === "tornado") {
            spawnPopup(ex, ey - 58, "STAFF SLAM!", "#ffd84d", 1.15);
          }

          if (p.attackType === "sweep" && e.type !== "boss") {
            e.vy = -440; // pop up into a kick juggle!
          } else if (p.attackType === "roundhouse") {
            spawnSlash(ex, ey - 10, p.facing > 0 ? -0.45 : 0.45, hasStaff ? 168 : 130, hasStaff ? "#ffd84d" : "#00d4ff");
          } else if (p.attackType === "tornado") {
            spawnSlash(ex, ey, p.facing > 0 ? -0.2 : 0.2, hasStaff ? 195 : 165, "#ffd84d");
            spawnSmoke(ex, ey + 20, 4);
          }

          if (p.attackType === "airkick" || p.attackType === "divekick") {
            p.vy = p.attackType === "divekick" ? -640 : -450;
            p.vx = p.attackType === "divekick" ? -p.facing * 220 : p.vx * 0.65;
            p.jumpsLeft = 1;
            p.diveKick = false;
            p.flipSpin = Math.PI * 2;
            spawnSlash(ex, ey, 0.7, 110, "#00f5d4");
          }
        }
      }
    }

    // Update longer flowing ninja headband/scarf ribbon
    const headOffset = p.slideTimer > 0 ? -42 : -102;
    p.band[0].x = p.x - p.facing * (p.slideTimer > 0 ? 22 : 8);
    p.band[0].y = p.y + headOffset + Math.sin(worldTime * 10) * 1.5;
    for (let i = 1; i < p.band.length; i++) {
      const prev = p.band[i - 1];
      const cur = p.band[i];
      cur.x += (-p.facing * 155 - p.vx * 0.16) * dt;
      cur.y += Math.sin(worldTime * 16 + i * 1.15) * 58 * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      const seg = 9;
      if (dist > seg) {
        cur.x = prev.x + (dx / dist) * seg;
        cur.y = prev.y + (dy / dist) * seg;
      }
    }
  }

  function updateEnemies(dt) {
    if (!player) return;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hp <= 0) {
        enemies.splice(i, 1);
        continue;
      }
      if (e.flash > 0) e.flash -= dt;
      if (e.hurtTimer > 0) e.hurtTimer -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      e.squashX += (1 - e.squashX) * Math.min(1, dt * 14);
      e.squashY += (1 - e.squashY) * Math.min(1, dt * 14);

      if (e.type === "boss") {
        updateBoss(e, dt);
      } else {
        updateMob(e, dt);
      }

      // Gravity & platform/step resolution for enemies
      const ePrevY = e.y;
      e.vy += GRAVITY * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      resolveEntityPlatforms(e, ePrevY);
      if (e.y >= GROUND_Y) {
        e.y = GROUND_Y;
        e.vy = 0;
      }

      // Smart vertical jump when player is on a higher floor/balcony!
      if (e.type !== "boss" && e.state === "chase" && e.vy === 0 && player.y < e.y - 75 && Math.abs(player.x - e.x) < 280 && Math.random() < dt * 1.4) {
        e.vy = -820;
      }

      // Keep inside arena once entered
      if (e.state !== "enter") {
        if (e.x < ARENA_LEFT + 12) { e.x = ARENA_LEFT + 12; if (e.vx < 0) e.vx *= -0.3; }
        if (e.x > ARENA_RIGHT - 12) { e.x = ARENA_RIGHT - 12; if (e.vx > 0) e.vx *= -0.3; }
      }
      if (Math.abs(e.vx) > 25 && e.y >= GROUND_Y - 1) {
        e.walkPhase += dt * Math.abs(e.vx) * 0.045;
      }
    }

    // Soft enemy separation so mobsters fan out instead of stacking
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.type === "boss" || a.state === "enter") continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.type === "boss" || b.state === "enter") continue;
        const dx = b.x - a.x;
        const minGap = (a.radius + b.radius) * 0.92;
        if (Math.abs(dx) < minGap) {
          const push = (minGap - Math.abs(dx)) * 3.5 * dt;
          const dir = dx >= 0 ? 1 : -1;
          a.x = Math.max(ARENA_LEFT + 12, a.x - dir * push);
          b.x = Math.min(ARENA_RIGHT - 12, b.x + dir * push);
        }
      }
    }
  }

  function updateMob(e, dt) {
    const dx = player.x - e.x;
    const absDx = Math.abs(dx);
    const dirToPlayer = dx >= 0 ? 1 : -1;

    if (e.hurtTimer > 0) {
      e.vx *= Math.pow(0.08, dt);
      return;
    }

    if (e.state === "enter") {
      e.vx = e.facing * e.speed * 1.15;
      if (e.x > ARENA_LEFT + 35 && e.x < ARENA_RIGHT - 35) {
        e.state = "chase";
      }
      return;
    }

    if (e.windup > 0) {
      e.windup -= dt;
      e.vx *= Math.pow(0.05, dt);
      if (e.windup <= 0) {
        e.hasHitPlayer = false;
        if (e.type === "popper") {
          AudioFX.cork();
          projectiles.push({
            x: e.x + e.facing * 42,
            y: e.y - 68,
            vx: e.facing * 430,
            vy: -30,
            r: 14,
            color: "#ffd84d",
            life: 3.4
          });
          e.attackCooldown = 1.65 + Math.random() * 0.45;
        } else if (e.type === "dasher") {
          e.activeAttack = 0.28;
          e.vx = e.facing * 690;
          e.squashX = 1.32;
          e.squashY = 0.74;
          AudioFX.dash();
        } else if (e.type === "brute") {
          e.activeAttack = 0.34;
          e.vx = e.facing * 410;
          e.squashX = 1.24;
          e.squashY = 0.8;
        } else {
          e.activeAttack = 0.2;
          e.vx = e.facing * 260;
        }
      }
      return;
    }

    if (e.activeAttack > 0) {
      e.activeAttack -= dt;
      if (e.type === "dasher") {
        afterimages.push({ x: e.x, y: e.y, facing: e.facing, life: 0.16, color: "#ff9f1c" });
      }
      if (!e.hasHitPlayer) {
        const reach = e.type === "brute" ? 72 : e.type === "dasher" ? 56 : 58;
        const hx = e.x + e.facing * (reach * 0.55);
        if (Math.abs(player.x - hx) < reach * 0.58 + 20 && Math.abs(player.y - e.y) < 76) {
          e.hasHitPlayer = true;
          hurtPlayer(1, e.x);
        }
      }
      if (e.activeAttack <= 0) {
        e.attackCooldown = e.type === "tipper" ? 0.8 : e.type === "brute" ? 1.3 : 1.05;
      }
      return;
    }

    // Chase AI
    e.facing = dirToPlayer;
    if (e.type === "popper") {
      if (absDx < 250) {
        e.vx = -dirToPlayer * e.speed * 0.9;
      } else if (absDx > 480) {
        e.vx = dirToPlayer * e.speed;
      } else {
        e.vx *= Math.pow(0.08, dt);
      }
      if (e.attackCooldown <= 0 && absDx < 620) {
        e.windup = 0.5;
        e.squashX = 0.85;
        e.squashY = 1.15;
      }
    } else if (e.type === "dasher") {
      if (absDx > 290) {
        e.vx = dirToPlayer * e.speed;
      } else if (e.attackCooldown <= 0) {
        e.windup = 0.46;
        e.facing = dirToPlayer;
      } else {
        e.vx *= Math.pow(0.08, dt);
      }
    } else {
      const stopDist = e.type === "brute" ? 115 : 88;
      if (absDx > stopDist) {
        e.vx = dirToPlayer * e.speed;
      } else {
        e.vx *= Math.pow(0.08, dt);
        if (e.attackCooldown <= 0) {
          e.windup = e.type === "brute" ? 0.55 : e.type === "tipper" ? 0.34 : 0.42;
          e.facing = dirToPlayer;
          e.squashX = 0.82;
          e.squashY = 1.2;
        }
      }
    }
  }

  function updateBoss(b, dt) {
    if (bossDefeatedAnim > 0) {
      b.vx *= 0.9;
      return;
    }
    const dx = player.x - b.x;
    const dir = dx >= 0 ? 1 : -1;
    const hpPct = b.hp / b.maxHp;
    b.phase = hpPct <= 0.25 ? 4 : hpPct <= 0.5 ? 3 : hpPct <= 0.75 ? 2 : 1;

    // Dramatic phase rage announcements!
    if (b.phase > b.announcedPhase) {
      b.announcedPhase = b.phase;
      AudioFX.bossWarn();
      shakeMag = 18;
      flashAlpha = 0.28;
      const msg = b.phase === 4 ? "MEGA RAGE!!" : b.phase === 3 ? "FURIOUS!!" : "ANNOYED!";
      spawnPopup(b.x, b.y - 268, msg, "#ff477e", 1.55);
      spawnParticles(b.x, b.y - 120, "#ff477e", 22, 520, 140, 10);
      // Summon fierce reinforcements on each rage burst!
      const helper = createEnemy(b.phase >= 4 ? "brute" : b.phase === 3 ? "dasher" : "popper", b.x > W * 0.5 ? -1 : 1);
      enemies.push(helper);
    }

    if (b.state === "idle") {
      b.facing = dir;
      b.stateTimer -= dt;
      const spd = b.speed * (1 + (b.phase - 1) * 0.14);
      if (Math.abs(dx) > 330) b.vx = dir * spd;
      else if (Math.abs(dx) < 170) b.vx = -dir * spd * 0.65;
      else b.vx *= Math.pow(0.08, dt);

      if (b.stateTimer <= 0) {
        const mod = b.phase >= 3 ? 4 : 3;
        b.bossPattern = (b.bossPattern + 1) % mod;
        if (b.bossPattern === 0 && !bossHat) {
          b.state = "hat_windup";
          b.stateTimer = b.phase >= 4 ? 0.3 : b.phase === 3 ? 0.38 : 0.48;
          b.facing = dir;
          spawnPopup(b.x, b.y - 255, b.phase >= 3 ? "SUPER HAT TOSS!" : "HAT TOSS!", "#ffd84d", 1.15);
        } else if (b.bossPattern === 1) {
          b.state = "charge_windup";
          b.stateTimer = b.phase >= 4 ? 0.32 : b.phase === 3 ? 0.4 : 0.54;
          b.chargeComboLeft = b.phase >= 4 ? 3 : b.phase >= 2 ? 2 : 1;
          b.bossChargeDir = dir;
          b.facing = dir;
          spawnPopup(b.x, b.y - 255, b.chargeComboLeft > 1 ? "RAGE CHARGE x" + b.chargeComboLeft + "!" : "CHARGE!", "#ff477e", 1.2);
          AudioFX.bossWarn();
        } else if (b.bossPattern === 2) {
          b.state = "slam_jump";
          b.vy = b.phase >= 3 ? -860 : -790;
          b.vx = dir * (b.phase >= 3 ? 340 : 250);
          b.stateTimer = 0.2;
          b.squashX = 0.78;
          b.squashY = 1.28;
          spawnPopup(b.x, b.y - 255, b.phase >= 3 ? "MEGA SLAM!" : "BIG SLAM!", "#ffbe0b", 1.2);
          // Phase 2+: fire twin cork barrage mid-jump!
          if (b.phase >= 2) {
            AudioFX.cork();
            projectiles.push({ x: b.x + dir * 40, y: b.y - 130, vx: dir * 490, vy: -80, r: 16, color: "#ff477e", life: 3.4 });
            projectiles.push({ x: b.x + dir * 40, y: b.y - 90, vx: dir * 410, vy: 20, r: 16, color: "#ffd84d", life: 3.4 });
          }
        } else {
          // Furious Phase 3-4 signature: FEDORA RAIN from the sky!
          const count = b.phase === 4 ? 5 : 3;
          for (let i = 0; i < count; i++) {
            skyHats.push({
              x: ARENA_LEFT + 90 + Math.random() * (ARENA_RIGHT - ARENA_LEFT - 180),
              y: -80 - i * 160,
              vy: b.phase === 4 ? 520 : 410,
              rot: 0,
              warn: 0.55 + i * 0.14
            });
          }
          spawnPopup(b.x, b.y - 255, "FEDORA RAIN!", "#ffd84d", 1.25);
          AudioFX.bossWarn();
          b.stateTimer = b.phase === 4 ? 0.65 : 0.9;
        }
      }
      return;
    }

    if (b.state === "hat_windup") {
      b.vx *= Math.pow(0.08, dt);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.hatOn = false;
        bossHat = {
          x: b.x + b.facing * 50,
          y: b.y - 108,
          vx: b.facing * (b.phase >= 4 ? 800 : b.phase === 3 ? 720 : 580),
          returning: false,
          rot: 0,
          life: 3.4,
          didHit: false
        };
        AudioFX.dash();
        b.state = "idle";
        b.stateTimer = b.phase >= 4 ? 0.55 : b.phase === 3 ? 0.78 : 1.15;
      }
      return;
    }

    if (b.state === "charge_windup") {
      b.vx = -b.bossChargeDir * 70;
      b.squashX = 1.2;
      b.squashY = 0.82;
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = "charging";
        b.stateTimer = 0.76;
        b.hasHitPlayer = false;
        AudioFX.dash();
      }
      return;
    }

    if (b.state === "charging") {
      b.vx = b.bossChargeDir * (b.phase >= 4 ? 820 : b.phase === 3 ? 730 : 620);
      b.stateTimer -= dt;
      afterimages.push({ x: b.x, y: b.y, facing: b.facing, life: 0.16, color: b.phase >= 3 ? "#ffbe0b" : "#ff477e" });
      if (!b.hasHitPlayer && Math.abs(player.x - b.x) < 82 && Math.abs(player.y - b.y) < 126) {
        b.hasHitPlayer = true;
        hurtPlayer(1, b.x);
      }
      if (b.x <= ARENA_LEFT + 55 || b.x >= ARENA_RIGHT - 55 || b.stateTimer <= 0) {
        shakeMag = 12;
        b.vx *= -0.25;
        b.chargeComboLeft = Math.max(0, (b.chargeComboLeft || 1) - 1);
        if (b.chargeComboLeft > 0) {
          b.state = "charge_windup";
          b.stateTimer = 0.28;
          b.bossChargeDir = player.x >= b.x ? 1 : -1;
          b.facing = b.bossChargeDir;
          AudioFX.bossWarn();
        } else {
          b.state = "idle";
          b.stateTimer = b.phase >= 4 ? 0.52 : b.phase === 3 ? 0.72 : 1.05;
        }
      }
      return;
    }

    if (b.state === "slam_jump") {
      if (b.y >= GROUND_Y - 1 && b.vy >= 0) {
        b.squashX = 1.4;
        b.squashY = 0.64;
        shakeMag = 20;
        AudioFX.ko(true);
        spawnParticles(b.x, GROUND_Y, "#ffd84d", 24, 520, 190, 9);
        const spd = b.phase >= 4 ? 660 : b.phase === 3 ? 580 : 450;
        shockwaves.push({ x: b.x - 40, y: GROUND_Y, vx: -spd, w: 48, h: 52, life: 2.2 });
        shockwaves.push({ x: b.x + 40, y: GROUND_Y, vx: spd, w: 48, h: 52, life: 2.2 });
        if (b.phase >= 3) {
          shockwaves.push({ x: b.x - 95, y: GROUND_Y, vx: -spd * 0.72, w: 40, h: 40, life: 2.2 });
          shockwaves.push({ x: b.x + 95, y: GROUND_Y, vx: spd * 0.72, w: 40, h: 40, life: 2.2 });
        }
        // Fair heart drop if player is low
        if (player.hp <= 3 && pickups.length === 0 && Math.random() < 0.7) {
          spawnPickup(b.x < W * 0.5 ? W * 0.78 : W * 0.22, GROUND_Y - 140, "heart");
        }
        b.state = "idle";
        b.stateTimer = b.phase >= 4 ? 0.55 : b.phase === 3 ? 0.75 : 1.15;
      }
    }
  }

  function updateWorldObjects(dt) {
    // Boss boomerang fedora
    if (bossHat) {
      bossHat.life -= dt;
      bossHat.rot += dt * 16;
      const boss = enemies.find(function (e) { return e.type === "boss"; });
      if (!bossHat.returning) {
        bossHat.x += bossHat.vx * dt;
        if (bossHat.x < ARENA_LEFT + 30 || bossHat.x > ARENA_RIGHT - 30 || bossHat.life < 2.1) {
          bossHat.returning = true;
          bossHat.didHit = false;
        }
      } else if (boss) {
        const dx = boss.x - bossHat.x;
        const dist = Math.abs(dx);
        bossHat.x += Math.sign(dx) * Math.min(dist, 560 * dt);
        if (dist < 48 || bossHat.life <= 0) {
          boss.hatOn = true;
          bossHat = null;
        }
      } else {
        bossHat = null;
      }

      if (bossHat && player && !bossHat.didHit) {
        if (Math.abs(player.x - bossHat.x) < 62 && Math.abs((player.y - 56) - bossHat.y) < 48) {
          bossHat.didHit = true;
          hurtPlayer(1, bossHat.x);
        }
      }
    }

    // Shockwaves (jump over!)
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.x += s.vx * dt;
      s.life -= dt;
      if (player && Math.abs(player.x - s.x) < s.w * 0.65 && player.y > GROUND_Y - s.h) {
        hurtPlayer(1, s.x);
      }
      if (s.life <= 0 || s.x < -60 || s.x > W + 60) shockwaves.splice(i, 1);
    }

    // Cork projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.vy += 120 * dt;
      pr.life -= dt;
      if (player && Math.hypot(player.x - pr.x, (player.y - (player.slideTimer > 0 ? 22 : 58)) - pr.y) < pr.r + (player.slideTimer > 0 ? 12 : 24)) {
        if (player.slideTimer > 0 && pr.y < GROUND_Y - 46) {
          // Ninja duck-slide cleanly under cork shots!
          spawnPopup(player.x, player.y - 72, "SLIP!", "#06d6a0", 0.78);
          continue;
        }
        hurtPlayer(1, pr.x);
        spawnParticles(pr.x, pr.y, "#ffd84d", 8, 220, 60, 6);
        projectiles.splice(i, 1);
        continue;
      }
      if (pr.life <= 0 || pr.x < -40 || pr.x > W + 40 || pr.y > GROUND_Y) {
        projectiles.splice(i, 1);
      }
    }

    // Pickups (Donuts & Espresso)
    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i];
      pk.life -= dt;
      pk.bob += dt * 5;
      pk.vy += 1400 * dt;
      pk.y += pk.vy * dt;
      if (pk.y >= GROUND_Y - 26) {
        pk.y = GROUND_Y - 26;
        pk.vy = 0;
      }
      if (player && Math.hypot(player.x - pk.x, (player.y - 46) - pk.y) < 56) {
        AudioFX.pickup(pk.kind);
        if (pk.kind === "heart") {
          player.hp = Math.min(player.maxHp, player.hp + 1);
          spawnPopup(pk.x, pk.y - 36, "+1 HEART!", "#ff477e", 1.15);
          spawnParticles(pk.x, pk.y, "#ff477e", 12, 260, 120, 7);
        } else if (pk.kind === "staff") {
          player.staffTimer = Math.max(player.staffTimer, 22);
          spawnPopup(pk.x, pk.y - 36, "BO STAFF!", "#ffd84d", 1.25);
          spawnParticles(pk.x, pk.y, "#ffd84d", 16, 320, 140, 8);
        } else {
          turboTimer = 5.5;
          player.special = Math.min(player.maxSpecial, player.special + 25);
          spawnPopup(pk.x, pk.y - 36, "TURBO!", "#00f5d4", 1.2);
          spawnParticles(pk.x, pk.y, "#00f5d4", 14, 300, 120, 7);
        }
        pickups.splice(i, 1);
        continue;
      }
      if (pk.life <= 0) pickups.splice(i, 1);
    }

    // Flying hats
    for (let i = hats.length - 1; i >= 0; i--) {
      const h = hats[i];
      h.life -= dt;
      h.vy += 1350 * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.rot += h.vrot * dt;
      if (h.y >= GROUND_Y - 8) {
        h.y = GROUND_Y - 8;
        h.vy *= -0.42;
        h.vx *= 0.72;
        h.vrot *= 0.65;
      }
      if (h.life <= 0) hats.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vrot * dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.life -= dt;
      pp.y += pp.vy * dt;
      pp.vy *= 0.92;
      if (pp.life <= 0) popups.splice(i, 1);
    }

    // Dash afterimages
    for (let i = afterimages.length - 1; i >= 0; i--) {
      afterimages[i].life -= dt;
      if (afterimages[i].life <= 0) afterimages.splice(i, 1);
    }

    // Obstacle animation timers
    for (let i = 0; i < obstacles.length; i++) {
      if (obstacles[i].flash > 0) obstacles[i].flash -= dt;
      if (obstacles[i].bounce > 0) obstacles[i].bounce = Math.max(0, obstacles[i].bounce - dt * 5);
    }

    // Ninja Shurikens
    for (let i = shurikens.length - 1; i >= 0; i--) {
      const sh = shurikens[i];
      sh.life -= dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += dt * 26;

      // Slice cork shots out of the air!
      for (let j = projectiles.length - 1; j >= 0; j--) {
        const pr = projectiles[j];
        if (Math.hypot(pr.x - sh.x, pr.y - sh.y) < sh.r + pr.r + 6) {
          spawnParticles(pr.x, pr.y, "#ffd84d", 7, 220, 60, 5);
          spawnSlash(pr.x, pr.y, 0.5, 58, "#00f5d4");
          projectiles.splice(j, 1);
          AudioFX.cork();
        }
      }

      // Hit enemies
      let hitDone = false;
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (sh.hitIds.has(e.id) || e.hp <= 0) continue;
        if (Math.abs(e.x - sh.x) < e.radius + sh.r && Math.abs((e.y - e.height * 0.52) - sh.y) < e.height * 0.45 + sh.r) {
          sh.hitIds.add(e.id);
          damageEnemy(e, sh.dmg, sh.vx >= 0 ? 1 : -1, sh.dmg >= 2, 180);
          spawnSlash(sh.x, sh.y, Math.random() * 1.2 - 0.6, 68, sh.color);
          hitDone = true;
          break;
        }
      }

      if (hitDone || sh.life <= 0 || sh.x < -40 || sh.x > W + 40 || sh.y < -40 || sh.y > GROUND_Y + 20) {
        shurikens.splice(i, 1);
      }
    }

    // Smoke-bomb puffs
    for (let i = smokePuffs.length - 1; i >= 0; i--) {
      const sm = smokePuffs[i];
      sm.life -= dt;
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      sm.vx *= 0.92;
      sm.r += dt * 36;
      if (sm.life <= 0) smokePuffs.splice(i, 1);
    }

    // Speed slash lines
    for (let i = slashLines.length - 1; i >= 0; i--) {
      slashLines[i].life -= dt;
      if (slashLines[i].life <= 0) slashLines.splice(i, 1);
    }

    // Thunder Clone ghosts
    for (let i = cloneGhosts.length - 1; i >= 0; i--) {
      cloneGhosts[i].life -= dt;
      if (cloneGhosts[i].life <= 0) cloneGhosts.splice(i, 1);
    }

    // Boss Phase 3-4 Fedora Rain!
    for (let i = skyHats.length - 1; i >= 0; i--) {
      const sh = skyHats[i];
      if (sh.warn > 0) {
        sh.warn -= dt;
        continue;
      }
      sh.y += sh.vy * dt;
      sh.rot += dt * 16;
      if (player && Math.abs(player.x - sh.x) < 42 && Math.abs((player.y - 54) - sh.y) < 44) {
        hurtPlayer(1, sh.x);
        spawnParticles(sh.x, sh.y, "#ffd84d", 10, 260, 100, 7);
        skyHats.splice(i, 1);
        continue;
      }
      if (sh.y >= GROUND_Y - 10) {
        spawnParticles(sh.x, GROUND_Y, "#ffd84d", 8, 220, 80, 6);
        skyHats.splice(i, 1);
      }
    }
  }

  function updateTitleDemo(dt) {
    demoTimer += dt;
    if (!player) return;
    // Animated lively ninja stickman flipping, kicking & tossing stars on title screen
    player.x = W * 0.5 + Math.sin(worldTime * 1.2) * 190;
    player.facing = Math.cos(worldTime * 1.2) >= 0 ? 1 : -1;
    player.vx = Math.cos(worldTime * 1.2) * 340;
    player.walkPhase += dt * 13;
    player.y = GROUND_Y - Math.abs(Math.sin(worldTime * 3.0)) * 72;
    player.onGround = player.y >= GROUND_Y - 4;
    player.attackTimer = (worldTime % 0.65) < 0.24 ? 0.16 : 0;
    const demoMoves = ["roundhouse", "sweep", "tornado", "airkick"];
    player.attackType = demoMoves[Math.floor(worldTime / 0.65) % demoMoves.length];
    player.flipSpin = !player.onGround ? worldTime * 10 : 0;

    // Band trail
    player.band[0].x = player.x - player.facing * 8;
    player.band[0].y = player.y - 102;
    for (let i = 1; i < player.band.length; i++) {
      const prev = player.band[i - 1];
      const cur = player.band[i];
      cur.x = prev.x - player.facing * 10;
      cur.y = prev.y + Math.sin(worldTime * 12 + i) * 6;
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const target = i === 0 ? player.x + 125 : player.x - 125;
      e.x += (target - e.x) * Math.min(1, dt * 3.5);
      e.facing = player.x >= e.x ? 1 : -1;
      e.walkPhase += dt * 9;
      e.y = GROUND_Y - Math.max(0, Math.sin(worldTime * 3.0 + i * 2.1)) * 22;
    }

    if (demoTimer > 0.72) {
      demoTimer = 0;
      const hx = player.x + player.facing * 72;
      spawnParticles(hx, player.y - 68, "#ffd84d", 6, 220, 70, 6);
      spawnSlash(hx, player.y - 72, (Math.random() - 0.5) * 0.9, 100, "#00d4ff");
      if (Math.random() < 0.45) {
        spawnHat(hx, player.y - 100, "#1f2438", "#ffd84d", player.facing * 260, 0.95, "fedora");
      }
      if (Math.random() < 0.4) {
        throwShuriken(player.x + player.facing * 28, player.y - 72, player.facing, 0, false);
      }
    }
    updateWorldObjects(dt);
  }

  function update(dt) {
    worldTime += dt;
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.4);
    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - dt * 42);
    if (bannerTimer > 0) bannerTimer -= dt;

    if (mode === "title") {
      updateTitleDemo(dt);
      return;
    }
    if (mode === "paused" || mode === "gameover" || mode === "victory") {
      updateWorldObjects(dt * 0.6);
      return;
    }

    if (hitstop > 0) {
      hitstop -= dt;
      return;
    }

    if (mode === "stage_clear") {
      stageClearTimer -= dt;
      updatePlayer(dt);
      updateWorldObjects(dt);
      if (stageClearTimer <= 0) {
        mode = "playing";
        startStage(stageIdx + 1);
      }
      return;
    }

    // Playing state
    runTime += dt;
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }
    if (turboTimer > 0) turboTimer -= dt;

    AudioFX.tickBeat(dt, stageIdx === STAGES.length - 1);

    // Boss defeated celebration delay -> Victory!
    if (bossDefeatedAnim > 0) {
      bossDefeatedAnim -= dt;
      if (Math.random() < dt * 7) {
        spawnConfetti(Math.random() * W, 140 + Math.random() * 140, 6);
      }
      updatePlayer(dt);
      updateWorldObjects(dt);
      if (bossDefeatedAnim <= 0) {
        addScore(1500 + player.hp * 250, W * 0.5, 260);
        mode = "victory";
        clearInputs();
      }
      return;
    }

    const st = STAGES[stageIdx];
    const isBossStage = stageIdx === STAGES.length - 1;

    // Enemy spawning
    spawnTimer -= dt;
    if (isBossStage) {
      const miniCount = enemies.filter(function (e) { return e.type !== "boss"; }).length;
      const boss = enemies.find(function (e) { return e.type === "boss"; });
      const cap = boss && boss.phase >= 3 ? 4 : 3;
      if (spawnTimer <= 0 && miniCount < cap && enemies.length > 0) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const pick = st.pool[Math.floor(Math.random() * st.pool.length)];
        enemies.push(createEnemy(pick, side));
        spawnTimer = boss && boss.phase >= 3 ? 3.2 : 4.2;
      }
    } else if (stageSpawned < st.quota && enemies.length < st.maxAlive && spawnTimer <= 0) {
      const pick = st.pool[Math.floor(Math.random() * st.pool.length)];
      const side = Math.random() < 0.4 ? -1 : 1;
      const spawned = createEnemy(pick, side);
      // In Stage 6 closed 2-floor room, spawn from BOTH Ground Floor and First Floor doors!
      if (st.twoFloor && Math.random() < 0.5) {
        spawned.y = 360;
        spawned.x = side < 0 ? ARENA_LEFT + 18 : ARENA_RIGHT - 18;
        spawned.state = "chase";
      }
      enemies.push(spawned);
      stageSpawned++;
      spawnTimer = st.spawnDelay * (0.85 + Math.random() * 0.3);
    }

    updatePlayer(dt);
    updateEnemies(dt);
    updateWorldObjects(dt);

    // Check stage clear (Stages 1-9)
    if (!isBossStage && stageKills >= st.quota && enemies.length === 0) {
      mode = "stage_clear";
      stageClearTimer = 1.9;
      player.hp = Math.min(player.maxHp, player.hp + 2);
      addScore(500 + stageIdx * 200, W * 0.5, 280);
      spawnConfetti(W * 0.5, 200, 48);
      AudioFX.stageClear();
      showBanner("STAGE " + (stageIdx + 1) + " CLEAR!", "+2 HEARTS BONUS! NEXT STAGE INCOMING...", 1.85);
    }
  }

  // =========================================================================
  // Drawing Helpers (Bright, Crisp Shapes, Zero External Assets)
  // =========================================================================
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawStar(cx, cy, spikes, outerR, innerR, rot) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (rot || 0) + (i * Math.PI) / spikes;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawHatShape(type, color, band, scale) {
    ctx.save();
    ctx.scale(scale, scale);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.fillStyle = color;

    if (type === "bowler") {
      // Brim
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Dome
      ctx.beginPath();
      ctx.arc(0, -1, 18, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Band
      ctx.fillStyle = band;
      ctx.fillRect(-17, -6, 34, 5);
    } else {
      // Classic cartoon fedora
      ctx.beginPath();
      ctx.ellipse(0, 2, 31, 7.5, -0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-19, 1);
      ctx.lineTo(-14, -20);
      ctx.quadraticCurveTo(-5, -15, 0, -20);
      ctx.quadraticCurveTo(6, -15, 14, -20);
      ctx.lineTo(19, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Band
      ctx.fillStyle = band;
      ctx.fillRect(-17.5, -6, 35, 6);
      ctx.strokeRect(-17.5, -6, 35, 6);
    }
    ctx.restore();
  }

  function drawBackground() {
    const st = STAGES[stageIdx];
    const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    skyGrad.addColorStop(0, st.skyTop);
    skyGrad.addColorStop(1, st.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, GROUND_Y + 10);

    // Sun / Glow
    const sunX = st.theme === "boss" ? W * 0.5 : W * 0.8;
    const sunY = st.theme === "rooftop" ? 260 : st.theme === "boss" ? 310 : 140;
    ctx.fillStyle = st.sunColor;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(sunX, sunY, st.theme === "boss" ? 190 : 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(sunX, sunY, st.theme === "boss" ? 110 : 66, 0, Math.PI * 2);
    ctx.fill();

    // Soft puffy clouds
    ctx.fillStyle = st.theme === "boss" ? "rgba(255, 198, 224, 0.25)" : "rgba(255, 255, 255, 0.78)";
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 310 + worldTime * (14 + i * 3)) % (W + 240)) - 120;
      const cy = 92 + (i % 3) * 58;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.arc(cx + 30, cy - 10, 42, 0, Math.PI * 2);
      ctx.arc(cx + 68, cy, 32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Far skyline silhouettes
    ctx.fillStyle = st.farColor;
    const heights = [190, 260, 160, 310, 220, 280, 175, 295, 235, 200, 270];
    for (let i = 0; i < heights.length; i++) {
      const bx = i * 124 - 10;
      const bh = heights[i];
      ctx.fillRect(bx, GROUND_Y - bh, 118, bh);
      // Simple bright windows on rooftop/boss themes
      if (st.theme === "boss" || st.theme === "rooftop") {
        ctx.fillStyle = st.theme === "boss" ? "rgba(255, 216, 77, 0.55)" : "rgba(255, 240, 180, 0.45)";
        for (let wy = GROUND_Y - bh + 22; wy < GROUND_Y - 50; wy += 32) {
          for (let wx = bx + 16; wx < bx + 92; wx += 26) {
            if ((wx + wy + i) % 3 !== 0) ctx.fillRect(wx, wy, 12, 16);
          }
        }
        ctx.fillStyle = st.farColor;
      }
    }

    // Midground theme props
    if (st.theme === "street" || st.theme === "plaza") {
      // Cute colorful storefronts & awnings
      const shopColors = ["#fff1e6", "#fde2e4", "#e2ece9", "#dbe7e4"];
      const awningColors = ["#ff6b6b", "#00b4d8", "#ffbe0b", "#06d6a0"];
      for (let i = 0; i < 4; i++) {
        const sx = 65 + i * 315;
        ctx.fillStyle = shopColors[i % shopColors.length];
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        roundRect(sx, GROUND_Y - 195, 220, 195, 10);
        ctx.fill();
        ctx.stroke();

        // Striped awning
        ctx.fillStyle = awningColors[i % awningColors.length];
        ctx.fillRect(sx - 10, GROUND_Y - 148, 240, 28);
        ctx.strokeRect(sx - 10, GROUND_Y - 148, 240, 28);
        ctx.fillStyle = "#ffffff";
        for (let s = 0; s < 5; s++) {
          ctx.fillRect(sx + s * 48 + 4, GROUND_Y - 146, 20, 24);
        }

        // Shop window
        ctx.fillStyle = "#90e0ef";
        roundRect(sx + 28, GROUND_Y - 102, 164, 72, 6);
        ctx.fill();
        ctx.stroke();
      }
    } else if (st.theme === "harbor") {
      // Sparkling turquoise ocean
      ctx.fillStyle = "#00b4d8";
      ctx.fillRect(0, GROUND_Y - 125, W, 130);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      for (let i = 0; i < 10; i++) {
        const wx = ((i * 160 + worldTime * 28) % (W + 80)) - 40;
        ctx.fillRect(wx, GROUND_Y - 98 + (i % 3) * 26, 62, 6);
      }
      // Wooden posts & rope
      for (let i = 0; i < 7; i++) {
        const px = 80 + i * 186;
        ctx.fillStyle = "#8d5524";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.fillRect(px - 10, GROUND_Y - 78, 20, 82);
        ctx.strokeRect(px - 10, GROUND_Y - 78, 20, 82);
        if (i < 6) {
          ctx.strokeStyle = "#f4d35e";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(px + 8, GROUND_Y - 58);
          ctx.quadraticCurveTo(px + 93, GROUND_Y - 26, px + 178, GROUND_Y - 58);
          ctx.stroke();
        }
      }
    } else if (st.theme === "rooftop") {
      // Pennant banner flags fluttering
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 195);
      ctx.quadraticCurveTo(W * 0.5, 255, W, 195);
      ctx.stroke();
      const flagCols = ["#ffd84d", "#ff477e", "#00f5d4", "#ffffff"];
      for (let i = 0; i < 14; i++) {
        const fx = 55 + i * 90;
        const fy = 200 + Math.sin((i / 13) * Math.PI) * 32;
        ctx.fillStyle = flagCols[i % flagCols.length];
        ctx.beginPath();
        ctx.moveTo(fx - 14, fy);
        ctx.lineTo(fx + 14, fy);
        ctx.lineTo(fx + Math.sin(worldTime * 5 + i) * 5, fy + 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (st.theme === "subway") {
      // Bright tiled metro station with arched lamps & train silhouettes
      ctx.fillStyle = "#2b4257";
      ctx.fillRect(0, 0, W, GROUND_Y);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(0, 96, W, 42);
      ctx.fillStyle = "#1b2845";
      roundRect(40, 148, 1200, 140, 14);
      ctx.fill();
      // Metro tiles
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 2;
      for (let x = 0; x < W; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, 300); ctx.lineTo(x, GROUND_Y); ctx.stroke();
      }
      // Yellow platform ceiling lamps
      for (let i = 0; i < 5; i++) {
        const lx = 140 + i * 250;
        ctx.fillStyle = "#fff3b0";
        roundRect(lx - 42, 108, 84, 14, 7);
        ctx.fill();
      }
    } else if (st.theme === "dojo") {
      // Peaceful Bamboo Courtyard with tall bamboo stalks, stone lanterns & torii arch!
      for (let i = 0; i < 12; i++) {
        const bx = 56 + i * 108;
        ctx.fillStyle = i % 2 === 0 ? "#4f9d69" : "#6ab04c";
        ctx.fillRect(bx, 120, 18, GROUND_Y - 120);
        ctx.fillStyle = "#a3c962";
        for (let ny = 180; ny < GROUND_Y - 40; ny += 66) ctx.fillRect(bx - 2, ny, 22, 6);
      }
      // Red Torii gate centerpiece
      ctx.fillStyle = "#ff4757";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.fillRect(W * 0.5 - 120, 220, 22, GROUND_Y - 220);
      ctx.strokeRect(W * 0.5 - 120, 220, 22, GROUND_Y - 220);
      ctx.fillRect(W * 0.5 + 98, 220, 22, GROUND_Y - 220);
      ctx.strokeRect(W * 0.5 + 98, 220, 22, GROUND_Y - 220);
      roundRect(W * 0.5 - 158, 200, 316, 26, 8);
      ctx.fill(); ctx.stroke();
      roundRect(W * 0.5 - 134, 250, 268, 18, 6);
      ctx.fill(); ctx.stroke();
    } else if (st.theme === "mansion") {
      // CLOSED INDOOR 2-FLOOR MANSION ATRIUM!
      // Solid cream wallpaper + wainscotting panels
      ctx.fillStyle = "#f4e4c1";
      ctx.fillRect(0, 0, W, GROUND_Y);
      ctx.fillStyle = "#d9b99b";
      ctx.fillRect(0, 360, W, 228);
      ctx.fillStyle = "#9c6644";
      ctx.fillRect(0, 480, W, 108);
      // Solid ceiling beam
      ctx.fillStyle = "#582f0e";
      ctx.fillRect(0, 0, W, 44);
      // Warm glowing arched windows on upper floor
      for (let i = 0; i < 4; i++) {
        const wx = 180 + i * 265 + (i >= 2 ? 120 : 0);
        if (wx > W - 120) continue;
        ctx.fillStyle = "#bde0fe";
        ctx.strokeStyle = "#7f5539";
        ctx.lineWidth = 5;
        roundRect(wx - 44, 150, 88, 128, 36);
        ctx.fill(); ctx.stroke();
      }
      // Chandelier centerpiece
      ctx.strokeStyle = "#582f0e";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(W * 0.5, 44); ctx.lineTo(W * 0.5, 118); ctx.stroke();
      ctx.fillStyle = "#ffd84d";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      roundRect(W * 0.5 - 58, 114, 116, 18, 8);
      ctx.fill(); ctx.stroke();
      for (let c = -2; c <= 2; c++) {
        ctx.fillStyle = "#fff8db";
        ctx.beginPath(); ctx.arc(W * 0.5 + c * 22, 108, 8, 0, Math.PI * 2); ctx.fill();
      }
      // Solid left & right indoor walls + glowing entry doors on BOTH floors!
      ctx.fillStyle = "#582f0e";
      ctx.fillRect(0, 0, 56, H);
      ctx.fillRect(W - 56, 0, 56, H);
      const doors = [
        { x: 56, y: 268 }, { x: W - 92, y: 268 },
        { x: 56, y: 494 }, { x: W - 92, y: 494 }
      ];
      for (let d = 0; d < doors.length; d++) {
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        roundRect(doors[d].x, doors[d].y, 36, 94, 8);
        ctx.fill(); ctx.stroke();
      }
      // Red grand stair carpet backdrop
      ctx.fillStyle = "rgba(214, 40, 57, 0.35)";
      ctx.fillRect(540, 360, 200, 228);
    } else if (st.theme === "factory") {
      // Bright cheerful Candy Factory with pastel pipes & striped smokestacks
      for (let i = 0; i < 6; i++) {
        const px = 90 + i * 210;
        ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#ffc8dd";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.fillRect(px, 110, 42, GROUND_Y - 110);
        ctx.strokeRect(px, 110, 42, GROUND_Y - 110);
        ctx.fillStyle = "#ff477e";
        ctx.fillRect(px, 150 + (i % 3) * 40, 42, 18);
      }
    } else if (st.theme === "trainyard") {
      // Cheerful golden afternoon train yard with parked colorful boxcars behind steps!
      const cars = [
        { x: 110, w: 330, c: "#e63946" },
        { x: 510, w: 260, c: "#457b9d" },
        { x: 830, w: 330, c: "#2a9d8f" }
      ];
      for (let i = 0; i < cars.length; i++) {
        ctx.fillStyle = cars[i].c;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        roundRect(cars[i].x, 446, cars[i].w, 134, 12);
        ctx.fill(); ctx.stroke();
        // Wheels
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(cars[i].x + 56, 578, 16, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cars[i].x + cars[i].w - 56, 578, 16, 0, Math.PI * 2); ctx.fill();
      }
    } else if (st.theme === "boss") {
      // Grand art-deco golden spotlights
      for (let i = 0; i < 3; i++) {
        const sx = 240 + i * 400;
        const ang = Math.sin(worldTime * 0.9 + i * 2) * 0.35;
        ctx.save();
        ctx.translate(sx, GROUND_Y);
        ctx.rotate(ang);
        const beam = ctx.createLinearGradient(0, 0, 0, -560);
        beam.addColorStop(0, "rgba(255, 216, 77, 0.25)");
        beam.addColorStop(1, "rgba(255, 216, 77, 0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(-110, -560);
        ctx.lineTo(110, -560);
        ctx.lineTo(22, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Ground platform
    ctx.fillStyle = st.groundMain;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = st.groundDark;
    ctx.fillRect(0, GROUND_Y + 46, W, H - GROUND_Y - 46);

    // Top trim stripe
    ctx.fillStyle = st.groundTop;
    ctx.fillRect(0, GROUND_Y - 8, W, 16);
    ctx.fillStyle = INK;
    ctx.fillRect(0, GROUND_Y - 10, W, 4);
    ctx.fillRect(0, GROUND_Y + 8, W, 3);

    // Perspective sidewalk tiles / deck planks
    ctx.strokeStyle = "rgba(25, 32, 56, 0.16)";
    ctx.lineWidth = 3;
    for (let x = 0; x <= W; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y + 10);
      ctx.lineTo(x - 26, H);
      ctx.stroke();
    }

    // Arena edge bollards (skip in closed indoor mansion room!)
    if (!st.twoFloor) {
      ctx.fillStyle = st.accent;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      roundRect(14, GROUND_Y - 54, 24, 62, 8);
      ctx.fill();
      ctx.stroke();
      roundRect(W - 38, GROUND_Y - 54, 24, 62, 8);
      ctx.fill();
      ctx.stroke();
    }

    // Draw elevated platforms, balconies & staircase steps!
    for (let i = 0; i < platforms.length; i++) {
      const pl = platforms[i];
      ctx.save();
      ctx.fillStyle = pl.kind === "step" ? "#ffd166" : st.theme === "mansion" ? "#7f5539" : st.groundTop;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      roundRect(pl.x, pl.y, pl.w, pl.h, 6);
      ctx.fill();
      ctx.stroke();
      // Subtle carpet/trim highlight on top surface
      ctx.fillStyle = st.theme === "mansion" ? "#d62839" : "rgba(255,255,255,0.45)";
      ctx.fillRect(pl.x + 4, pl.y + 3, pl.w - 8, 5);
      // Support pillars for tall ledges
      if (pl.kind === "floor" || pl.kind === "ledge") {
        ctx.fillStyle = "rgba(25, 32, 56, 0.16)";
        ctx.fillRect(pl.x + 18, pl.y + pl.h, 12, Math.min(24, GROUND_Y - pl.y - pl.h));
        ctx.fillRect(pl.x + pl.w - 30, pl.y + pl.h, 12, Math.min(24, GROUND_Y - pl.y - pl.h));
      }
      ctx.restore();
    }

    // Draw stage hurdles, breakable crates & bouncy spring pads!
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      ctx.save();
      ctx.translate(ob.x, ob.y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      if (ob.kind === "crate") {
        ctx.fillStyle = ob.flash > 0 ? "#ffffff" : "#d4a373";
        roundRect(-26, -50, 52, 50, 6);
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#8d5524";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-20, -44); ctx.lineTo(20, -6);
        ctx.moveTo(20, -44); ctx.lineTo(-20, -6);
        ctx.stroke();
      } else if (ob.kind === "hurdle") {
        // Striped bright cartoon caution hurdle (jump or slide-smash!)
        ctx.fillStyle = ob.flash > 0 ? "#ffffff" : "#ff9f1c";
        roundRect(-28, -42, 56, 18, 5);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-16, -40, 10, 14);
        ctx.fillRect(6, -40, 10, 14);
        ctx.fillStyle = "#3b4252";
        ctx.fillRect(-22, -24, 8, 24);
        ctx.fillRect(14, -24, 8, 24);
      } else if (ob.kind === "spring") {
        const sq = 1 + ob.bounce * 0.4;
        ctx.scale(1, sq);
        ctx.fillStyle = "#454f68";
        roundRect(-30, -10, 60, 10, 4);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffd84d";
        roundRect(-26, -24, 52, 14, 6);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ff477e";
        ctx.fillRect(-14, -22, 28, 10);
      }
      ctx.restore();
    }
  }

  function drawShadow(x, y, rx) {
    const heightScale = Math.max(0.4, 1 - (GROUND_Y - y) / 360);
    ctx.fillStyle = "rgba(25, 32, 56, 0.24)";
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y + 6, rx * heightScale, 9 * heightScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer() {
    if (!player) return;
    const p = player;
    drawShadow(p.x, p.y, p.slideTimer > 0 ? 44 : 32);

    const accent = turboTimer > 0 ? "#ffd84d" : "#00d4ff";

    // Dual-tail flowing ninja headband ribbon (behind head)
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(p.band[0].x, p.band[0].y);
    for (let i = 1; i < p.band.length; i++) ctx.lineTo(p.band[i].x, p.band[i].y);
    ctx.stroke();

    // Second shorter fluttering tail
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(p.band[0].x, p.band[0].y + 4);
    for (let i = 1; i < Math.min(6, p.band.length); i++) {
      ctx.lineTo(p.band[i].x, p.band[i].y + 10 + i * 1.4);
    }
    ctx.stroke();

    // Blink on invulnerability
    if (p.invuln > 0 && Math.floor(worldTime * 18) % 2 === 0 && p.specialTimer <= 0) {
      ctx.globalAlpha = 0.5;
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.facing * p.squashX, p.squashY);

    // Cyclone Shuriken Storm aura!
    if (p.specialTimer > 0) {
      ctx.save();
      ctx.rotate(worldTime * 24);
      ctx.fillStyle = "rgba(255, 216, 77, 0.34)";
      drawStar(0, -64, 8, 185, 88, 0);
      ctx.fill();
      ctx.strokeStyle = "#ffd84d";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
    }

    // Turbo aura
    if (turboTimer > 0) {
      ctx.strokeStyle = "rgba(255, 216, 77, 0.65)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, -60, 56 + Math.sin(worldTime * 20) * 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Somersault flip spin rotation (double jump, wall jump, air kick, tornado!)
    if (!p.onGround && p.flipSpin > 0.08 && p.slideTimer <= 0 && !p.diveKick) {
      ctx.translate(0, -58);
      ctx.rotate(p.flipSpin);
      ctx.translate(0, 58);
    }

    const speed = Math.abs(p.vx);
    const moving = p.onGround && speed > 35;
    const ninjaLean = (moving && p.attackTimer <= 0 && p.slideTimer <= 0) ? Math.min(0.42, speed / 1200) : 0;
    const legSwing = moving ? Math.sin(p.walkPhase) * 24 : 0;
    const attacking = p.attackTimer > 0;
    const mv = attacking ? p.attackType : (p.slideTimer > 0 ? "slide" : (p.wallDir !== 0 ? "wall" : "idle"));

    if (ninjaLean > 0) ctx.rotate(ninjaLean);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;

    if (mv === "slide") {
      // Sleek low Ninja Slide Tackle pose!
      ctx.lineWidth = 11;
      // Back knee tucked, front leg spear-extended
      ctx.beginPath();
      ctx.moveTo(-18, -22);
      ctx.lineTo(-32, -8);
      ctx.moveTo(-18, -22);
      ctx.lineTo(44, -12);
      ctx.stroke();
      // Slide boot + glowing cyan tackle arc
      ctx.fillStyle = "#06d6a0";
      ctx.lineWidth = 3;
      roundRect(32, -22, 26, 14, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#06d6a0";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(16, -18, 48, -0.4, 0.35);
      ctx.stroke();
      // Torso leaned far back
      ctx.strokeStyle = INK;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(-18, -22);
      ctx.lineTo(-40, -48);
      ctx.stroke();
      // Head low under cork shots
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-44, -60, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(-62, -67, 36, 7);
      ctx.strokeRect(-62, -67, 36, 7);
      ctx.fillStyle = INK;
      ctx.fillRect(-38, -58, 5, 5);
      ctx.fillRect(-31, -58, 4, 5);
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }

    if (mv === "divekick") {
      // Meteor Ninja Dive Kick pose!
      ctx.rotate(0.55);
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.lineTo(-14, -22);
      ctx.moveTo(0, -52);
      ctx.lineTo(54, -20);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(58, -18, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-18, -70);
      ctx.lineTo(74, -8);
      ctx.stroke();
      // Torso & head
      ctx.strokeStyle = INK;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.lineTo(-10, -90);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-10, -104, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(-29, -112, 38, 8);
      ctx.strokeRect(-29, -112, 38, 8);
      ctx.fillStyle = INK;
      ctx.fillRect(-2, -101, 5, 6);
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }

    // Standard / Kick / Tornado / Ninja Run leg articulation
    ctx.lineWidth = 11;
    if (mv === "sweep") {
      // Low Ninja Sweep Kick — crouch low and whip leg horizontally!
      ctx.beginPath();
      ctx.moveTo(-8, -32);
      ctx.lineTo(-24, -6);
      ctx.moveTo(-8, -32);
      ctx.lineTo(62, -14);
      ctx.stroke();
      // Sweeping glowing cyan arc
      ctx.strokeStyle = accent;
      ctx.lineWidth = 10;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(26, -16, 56, 12, 0.06, -Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = accent;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      roundRect(48, -22, 24, 13, 6);
      ctx.fill();
      ctx.stroke();
    } else if (mv === "roundhouse") {
      // High Crescent Roundhouse Kick!
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(-14, -6);
      ctx.moveTo(0, -48);
      ctx.lineTo(58, -96);
      ctx.stroke();
      // Wide dramatic crescent kick trail
      ctx.strokeStyle = "#ffd84d";
      ctx.lineWidth = 11;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.arc(8, -62, 72, -Math.PI * 0.72, 0.32, false);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = accent;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(62, -100, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (mv === "tornado" || mv === "airkick") {
      // Spinning Tornado Kick / Air Bicycle Kick!
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(-26, -34);
      ctx.moveTo(0, -48);
      ctx.lineTo(56, -40);
      ctx.stroke();
      ctx.strokeStyle = mv === "tornado" ? "#ffd84d" : accent;
      ctx.lineWidth = 11;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.ellipse(10, -46, 76, 26, -0.15, 0, Math.PI * 1.65);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = mv === "tornado" ? "#ffd84d" : accent;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(62, -38, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Agile ninja stance / running legs
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(-10 - legSwing, -6);
      ctx.moveTo(0, -48);
      ctx.lineTo(10 + legSwing, -6);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.lineWidth = 3;
      roundRect(-20 - legSwing, -10, 22, 11, 5);
      ctx.fill();
      ctx.stroke();
      roundRect(0 + legSwing, -10, 22, 11, 5);
      ctx.fill();
      ctx.stroke();
    }

    // Torso (lower during sweep kick)
    const torsoTopY = mv === "sweep" ? -68 : -88;
    const torsoBotY = mv === "sweep" ? -30 : -46;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(mv === "sweep" ? -8 : 0, torsoBotY);
    ctx.lineTo(mv === "jab" ? 10 : mv === "sweep" ? -4 : 2, torsoTopY);
    ctx.stroke();

    // Arms & gloves — classic arms-swept-back NINJA SPRINT when running!
    let lHandX = -18, lHandY = -62, rHandX = 26, rHandY = -66;
    if (moving && !attacking) {
      lHandX = -40; lHandY = -74;
      rHandX = -28; rHandY = -64;
    } else if (mv === "jab") {
      rHandX = 64; rHandY = -74;
      lHandX = -22; lHandY = -68;
    } else if (mv === "sweep") {
      lHandX = -32; lHandY = -44;
      rHandX = 20; rHandY = -46;
    } else if (mv === "roundhouse") {
      lHandX = -32; lHandY = -70;
      rHandX = -14; rHandY = -56;
    } else if (mv === "wall") {
      lHandX = -12; lHandY = -98;
      rHandX = -12; rHandY = -76;
    }

    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(mv === "sweep" ? -4 : 2, torsoTopY + 8);
    ctx.lineTo(lHandX, lHandY);
    ctx.moveTo(mv === "sweep" ? -4 : 2, torsoTopY + 8);
    ctx.lineTo(rHandX, rHandY);
    ctx.stroke();

    // Palm thrust swoosh on jab
    if (mv === "jab") {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 8;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(22, rHandY);
      ctx.lineTo(rHandX + 26, rHandY);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Gloves
    ctx.fillStyle = accent;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(lHandX, lHandY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rHandX + (mv === "jab" ? 4 : 0), rHandY, mv === "jab" ? 14 : 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stage 10 Legendary Weapon: Glowing STORM BLADE!
    if (p.hasBlade && mv !== "slide") {
      ctx.save();
      ctx.translate(rHandX - 4, rHandY - 2);
      const bAng =
        mv === "tornado" ? worldTime * 32 :
        mv === "roundhouse" ? -1.15 :
        mv === "sweep" ? 0.16 :
        mv === "jab" ? -0.05 :
        -0.78 + Math.sin(worldTime * 5) * 0.06;
      ctx.rotate(bAng);
      // Hilt & guard
      ctx.fillStyle = INK;
      roundRect(-18, -4.5, 22, 9, 3); ctx.fill();
      ctx.fillStyle = "#ffd84d";
      roundRect(2, -11, 7, 22, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      // Glowing cyan-white energy blade!
      ctx.fillStyle = "#00f5d4";
      ctx.beginPath();
      ctx.moveTo(9, -6);
      ctx.lineTo(106, -3);
      ctx.lineTo(122, 0);
      ctx.lineTo(106, 4);
      ctx.lineTo(9, 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      if (attacking) {
        ctx.strokeStyle = "#ffd84d";
        ctx.lineWidth = 7;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(64, 0, 42, -1.0, 1.0);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    } else if (p.staffTimer > 0 && mv !== "slide") {
    // Ninja Bo Staff (Stick!) held right in Pip's hands from Stage 4 & pickups!
      ctx.save();
      ctx.translate(rHandX - 10, rHandY - 2);
      const staffAng =
        mv === "tornado" ? worldTime * 28 :
        mv === "roundhouse" ? -1.05 :
        mv === "sweep" ? 0.22 :
        mv === "jab" ? 0.02 :
        -0.55 + Math.sin(worldTime * 4) * 0.06;
      ctx.rotate(staffAng);
      ctx.fillStyle = "#e09f3e";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      roundRect(-64, -5.5, 134, 11, 5);
      ctx.fill(); ctx.stroke();
      // Glowing cyan ninja grip wraps
      ctx.fillStyle = "#00d4ff";
      ctx.fillRect(-14, -6, 28, 12);
      ctx.fillStyle = "#ffd84d";
      ctx.fillRect(56, -6, 12, 12);
      ctx.fillRect(-62, -6, 12, 12);
      // Dynamic attack tip glow
      if (attacking) {
        ctx.strokeStyle = "#ffd84d";
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(46, 0, 26, -1.1, 1.1);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    // Head (with sleek ninja headband & mask look!)
    const hx = mv === "sweep" ? -2 : 2;
    const hy = torsoTopY - 16;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(hx, hy, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Headband stripe
    ctx.fillStyle = accent;
    ctx.fillRect(hx - 20, hy - 8, 41, 8);
    ctx.strokeRect(hx - 20, hy - 8, 41, 8);

    // Determined ninja eyes
    ctx.fillStyle = INK;
    ctx.fillRect(hx + 4, hy + 2, 6, 5);
    ctx.fillRect(hx + 13, hy + 2, 5, 5);
    // Cute confident grin
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(hx + 9, hy + 10, 4.5, 0.1, Math.PI * 0.75);
    ctx.stroke();

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawEnemy(e) {
    drawShadow(e.x, e.y, e.radius * 1.15);

    // Furious Big Brim Phase 3-4 rage aura!
    if (e.type === "boss" && e.phase >= 2) {
      ctx.save();
      ctx.globalAlpha = 0.25 + (e.phase - 1) * 0.1;
      ctx.fillStyle = e.phase === 4 ? "#ff1744" : "#ff9100";
      ctx.beginPath();
      ctx.ellipse(e.x, e.y - 108, 92 + Math.sin(worldTime * 22) * 12, 128, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Warning telegraph icon above winding-up enemy
    if (e.windup > 0 || e.state === "charge_windup" || e.state === "hat_windup") {
      ctx.save();
      ctx.translate(e.x, e.y - e.height - 26 - Math.sin(worldTime * 30) * 4);
      ctx.fillStyle = "#ff477e";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", 0, 1);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(e.facing * e.scale * e.squashX, e.scale * e.squashY);

    const flash = e.flash > 0;
    const suit = flash ? "#ffffff" : e.suit;
    const vest = flash ? "#ffffff" : e.vest;
    const legSwing = Math.abs(e.vx) > 25 && e.y >= GROUND_Y - 1 ? Math.sin(e.walkPhase) * 14 : 0;

    // Legs
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, -38);
    ctx.lineTo(-10 - legSwing, -6);
    ctx.moveTo(8, -38);
    ctx.lineTo(10 + legSwing, -6);
    ctx.stroke();

    // Shoes
    ctx.fillStyle = "#192038";
    roundRect(-20 - legSwing, -10, 20, 10, 4);
    ctx.fill();
    roundRect(2 + legSwing, -10, 20, 10, 4);
    ctx.fill();

    // Chunky cartoon mobster body / suit jacket
    ctx.fillStyle = suit;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    roundRect(-22, -88, 44, 54, 14);
    ctx.fill();
    ctx.stroke();

    // Vest V & tie
    ctx.fillStyle = vest;
    ctx.beginPath();
    ctx.moveTo(-10, -86);
    ctx.lineTo(10, -86);
    ctx.lineTo(0, -56);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = e.type === "boss" ? "#ffd84d" : "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-3, -84);
    ctx.lineTo(3, -84);
    ctx.lineTo(5, -62);
    ctx.lineTo(0, -55);
    ctx.lineTo(-5, -62);
    ctx.closePath();
    ctx.fill();

    // Boss gold chain bling!
    if (e.type === "boss") {
      ctx.strokeStyle = "#ffd84d";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -76, 13, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }

    // Arm / weapon
    const punchOut = e.activeAttack > 0 ? 34 : e.windup > 0 ? -12 : 12;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(8, -74);
    ctx.lineTo(punchOut + 12, e.windup > 0 ? -82 : -62);
    ctx.stroke();

    if (e.type === "popper") {
      // Goofy cartoon cork-popper launcher
      ctx.fillStyle = "#d4a373";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      roundRect(14, -76, 28, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffd84d";
      ctx.beginPath();
      ctx.arc(44, -68, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = flash ? "#ffffff" : "#ffe0bd";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(punchOut + 16, e.windup > 0 ? -82 : -62, e.type === "brute" ? 11 : 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Head
    ctx.fillStyle = flash ? "#ffffff" : "#ffe0bd";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(2, -104, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes / cool shades for brute, dasher, boss
    if (e.type === "brute" || e.type === "dasher" || e.type === "boss") {
      ctx.fillStyle = "#192038";
      roundRect(0, -110, 20, 8, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.fillRect(3, -108, 6, 3);
    } else {
      ctx.fillStyle = INK;
      ctx.fillRect(6, -108, 4, 5);
      ctx.fillRect(14, -108, 4, 5);
    }

    // Goofy cartoon mustache!
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(9, -97, e.type === "boss" ? 11 : 8, 3.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(16, -97, e.type === "boss" ? 8 : 6, 3, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Fedora or Bowler Hat
    if (e.hatOn) {
      ctx.save();
      ctx.translate(2, -120);
      drawHatShape(e.type === "tipper" ? "bowler" : "fedora", e.hatColor, e.hatBand, e.type === "brute" ? 0.72 : 1.0);
      ctx.restore();
    } else if (e.type === "boss") {
      // Funny shiny bald dome sparkle when boomerang hat is flying!
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.ellipse(-4, -116, 6, 3, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Small mini HP bar above damaged non-boss enemies
    if (e.type !== "boss" && e.hp < e.maxHp) {
      const bw = 48;
      const bx = e.x - bw * 0.5;
      const by = e.y - e.height - 14;
      ctx.fillStyle = INK;
      roundRect(bx - 2, by - 2, bw + 4, 10, 4);
      ctx.fill();
      ctx.fillStyle = "#ff477e";
      roundRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 6, 3);
      ctx.fill();
    }
  }

  function drawWorldObjects() {
    // Thunder Clone ghosts
    for (let i = 0; i < cloneGhosts.length; i++) {
      const g = cloneGhosts[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, (g.life / 0.48) * 0.85);
      ctx.translate(g.x, g.y);
      ctx.scale(g.facing, 1);
      ctx.fillStyle = g.color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -104, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 10; ctx.strokeStyle = g.color;
      ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(0, -40); ctx.moveTo(0, -76); ctx.lineTo(54, -68); ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Boss Fedora Rain (warning shadow + falling spinning energy hats!)
    for (let i = 0; i < skyHats.length; i++) {
      const sh = skyHats[i];
      if (sh.warn > 0) {
        ctx.save();
        ctx.globalAlpha = 0.45 + Math.sin(worldTime * 26) * 0.25;
        ctx.fillStyle = "#ff477e";
        ctx.beginPath(); ctx.ellipse(sh.x, GROUND_Y + 4, 38, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.font = "900 22px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", sh.x, GROUND_Y - 18);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        drawHatShape("fedora", "#241438", "#ff477e", 1.3);
        ctx.restore();
      }
    }

    // Dash afterimages
    for (let i = afterimages.length - 1; i >= 0; i--) {
      const a = afterimages[i];
      ctx.globalAlpha = Math.max(0, a.life * 2.2);
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.ellipse(a.x, a.y - 62, 18, 42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Smoke-bomb puffs
    for (let i = 0; i < smokePuffs.length; i++) {
      const sm = smokePuffs[i];
      ctx.globalAlpha = Math.max(0, (sm.life / sm.maxLife) * 0.72);
      ctx.fillStyle = "#f1f5ff";
      ctx.strokeStyle = "rgba(25, 32, 56, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Ninja Shurikens
    for (let i = 0; i < shurikens.length; i++) {
      const sh = shurikens[i];
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = sh.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      drawStar(0, 0, 4, sh.r * 1.15, sh.r * 0.36, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Crisp katana/kick speed slash lines
    for (let i = 0; i < slashLines.length; i++) {
      const sl = slashLines[i];
      const a = Math.max(0, sl.life / sl.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(sl.x, sl.y);
      ctx.rotate(sl.angle);
      ctx.fillStyle = sl.color;
      ctx.beginPath();
      ctx.moveTo(-sl.len * 0.5, 0);
      ctx.quadraticCurveTo(0, -14 * a, sl.len * 0.5, 0);
      ctx.quadraticCurveTo(0, 14 * a, -sl.len * 0.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Pickups
    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      const py = pk.y + Math.sin(pk.bob) * 6;
      ctx.save();
      ctx.translate(pk.x, py);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      if (pk.kind === "heart") {
        // Cute pink frosted donut = +1 heart!
        ctx.fillStyle = "#f4a261";
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff477e";
        ctx.beginPath();
        ctx.arc(0, -1, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (pk.kind === "staff") {
        // Gleaming Ninja Bo Staff pickup!
        ctx.rotate(-0.45 + Math.sin(worldTime * 5) * 0.12);
        ctx.fillStyle = "#e09f3e";
        roundRect(-24, -5, 48, 10, 4);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#00d4ff";
        ctx.fillRect(-6, -5, 12, 10);
        ctx.fillStyle = "#ffd84d";
        ctx.fillRect(16, -5, 6, 10);
        ctx.fillRect(-22, -5, 6, 10);
      } else {
        // Golden espresso cup = turbo speed + power!
        ctx.fillStyle = "#00f5d4";
        roundRect(-13, -10, 26, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffd84d";
        drawStar(0, 1, 5, 8, 4, worldTime * 3);
        ctx.fill();
      }
      ctx.restore();
    }

    // Shockwaves
    for (let i = 0; i < shockwaves.length; i++) {
      const s = shockwaves[i];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = "#ffd84d";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-s.w * 0.6, 0);
      ctx.lineTo(0, -s.h - Math.sin(worldTime * 30) * 6);
      ctx.lineTo(s.w * 0.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Boss boomerang hat
    if (bossHat) {
      drawShadow(bossHat.x, bossHat.y, 44);
      ctx.save();
      ctx.translate(bossHat.x, bossHat.y);
      ctx.rotate(bossHat.rot);
      drawHatShape("fedora", "#241438", "#ffd84d", 2.0);
      ctx.restore();
    }

    // Cork projectiles
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.fillStyle = pr.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff477e";
      ctx.fillRect(-pr.r + 3, -3, pr.r * 2 - 6, 6);
      ctx.restore();
    }

    // Flying detached fedoras
    for (let i = 0; i < hats.length; i++) {
      const h = hats[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, h.life * 1.4);
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);
      drawHatShape(h.type, h.color, h.band, h.scale * 0.92);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Particles
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / Math.max(0.1, pt.maxLife));
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillStyle = pt.color;
      if (pt.shape === "star") {
        drawStar(0, 0, 5, pt.size, pt.size * 0.45, 0);
        ctx.fill();
      } else if (pt.shape === "square") {
        ctx.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Comic popups
    for (let i = 0; i < popups.length; i++) {
      const pp = popups[i];
      const t = 1 - pp.life / pp.maxLife;
      const popScale = t < 0.2 ? 0.4 + (t / 0.2) * 0.85 : 1.25 - (t - 0.2) * 0.3;
      ctx.save();
      ctx.globalAlpha = Math.min(1, pp.life * 2.5);
      ctx.translate(pp.x, pp.y);
      ctx.rotate(pp.rot);
      ctx.scale(pp.scale * popScale, pp.scale * popScale);
      ctx.font = "900 32px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 7;
      ctx.strokeStyle = INK;
      ctx.strokeText(pp.text, 0, 0);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawTopButtons() {
    // Mute toggle
    ctx.fillStyle = "rgba(25, 32, 56, 0.78)";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    roundRect(muteBtn.x, muteBtn.y, muteBtn.w, muteBtn.h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = AudioFX.muted ? "#ff6b6b" : "#ffd84d";
    ctx.font = "900 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(AudioFX.muted ? "OFF" : "SFX", muteBtn.x + muteBtn.w * 0.5, muteBtn.y + muteBtn.h * 0.5 + 1);

    // Pause button (only during active play)
    if (mode === "playing" || mode === "stage_clear") {
      ctx.fillStyle = "rgba(25, 32, 56, 0.78)";
      roundRect(pauseBtn.x, pauseBtn.y, pauseBtn.w, pauseBtn.h, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(pauseBtn.x + 13, pauseBtn.y + 12, 6, 18);
      ctx.fillRect(pauseBtn.x + 23, pauseBtn.y + 12, 6, 18);
    }
  }

  function drawHUD() {
    if (!player) return;

    // Hearts pill (expands cleanly as maxHp grows to 6 on Stage 5 and 7 on Stage 10!)
    const hpPillW = Math.max(212, 26 + player.maxHp * 38);
    ctx.fillStyle = "rgba(25, 32, 56, 0.78)";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    roundRect(22, 22, hpPillW, 46, 14);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < player.maxHp; i++) {
      const hx = 48 + i * 38;
      const hy = 45;
      ctx.save();
      ctx.translate(hx, hy);
      const alive = i < player.hp;
      ctx.fillStyle = alive ? "#ff477e" : "rgba(255,255,255,0.2)";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.bezierCurveTo(-15, -2, -14, -14, 0, -6);
      ctx.bezierCurveTo(14, -14, 15, -2, 0, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Star Spin meter
    const ready = player.special >= player.maxSpecial;
    ctx.fillStyle = "rgba(25, 32, 56, 0.78)";
    roundRect(22, 76, 212, 24, 10);
    ctx.fill();
    ctx.strokeStyle = ready ? "#ffd84d" : "#00d4ff";
    ctx.lineWidth = ready ? 3 : 2;
    ctx.stroke();

    const pct = player.special / player.maxSpecial;
    if (pct > 0) {
      ctx.fillStyle = ready ? (Math.sin(worldTime * 16) > 0 ? "#ffd84d" : "#fff176") : "#00d4ff";
      roundRect(25, 79, Math.max(8, 206 * pct), 18, 7);
      ctx.fill();
    }
    ctx.fillStyle = ready ? INK : "#ffffff";
    ctx.font = "900 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ready ? "STAR READY! [E]" : "STAR METER", 128, 89);

    // Stage progress or Boss HP bar (Top Center)
    const st = STAGES[stageIdx];
    const boss = enemies.find(function (e) { return e.type === "boss"; });
    ctx.fillStyle = "rgba(25, 32, 56, 0.82)";
    ctx.strokeStyle = "#ffd84d";
    ctx.lineWidth = 3;
    roundRect(W * 0.5 - 190, 20, 380, 56, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    if (boss) {
      const pTag = boss.phase === 4 ? " · MEGA RAGE!!" : boss.phase === 3 ? " · FURIOUS!" : boss.phase === 2 ? " · ANGRY!" : "";
      ctx.fillText("FINAL BOSS: BIG BRIM" + pTag, W * 0.5, 39);
    } else {
      ctx.fillText("STAGE " + (stageIdx + 1) + "/10 · " + st.name.toUpperCase() + " (" + stageKills + "/" + st.quota + ")", W * 0.5, 39);
    }

    if (player.hasBlade) {
      ctx.save();
      ctx.fillStyle = "rgba(25, 32, 56, 0.88)";
      ctx.strokeStyle = "#00f5d4";
      ctx.lineWidth = 2.5;
      roundRect(22, 106, 212, 24, 10);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#00f5d4";
      ctx.font = "900 12px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const bTxt = player.blitzCooldown > 0
        ? "BLITZ: " + Math.ceil(player.blitzCooldown) + "s"
        : "STORM BLADE · BLITZ [R]";
      ctx.fillText(bTxt, 128, 118);
      ctx.restore();
    } else if (player.staffTimer > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(25, 32, 56, 0.84)";
      ctx.strokeStyle = "#ffd84d";
      ctx.lineWidth = 2.5;
      roundRect(22, 106, 212, 24, 10);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffd84d";
      ctx.font = "900 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const sTxt = STAGES[stageIdx].grantStaff ? "BO STAFF EQUIPPED!" : "BO STAFF: " + Math.ceil(player.staffTimer) + "s";
      ctx.fillText(sTxt, 128, 118);
      ctx.restore();
    }

    ctx.fillStyle = "rgba(255,255,255,0.2)";
    roundRect(W * 0.5 - 160, 52, 320, 14, 7);
    ctx.fill();
    if (boss) {
      const bp = Math.max(0, boss.hp / boss.maxHp);
      if (bp > 0) {
        ctx.fillStyle = "#ff477e";
        roundRect(W * 0.5 - 160, 52, Math.max(14, 320 * bp), 14, 7);
        ctx.fill();
      }
    } else {
      const sp = Math.min(1, stageKills / Math.max(1, st.quota));
      if (sp > 0) {
        ctx.fillStyle = "#06d6a0";
        roundRect(W * 0.5 - 160, 52, Math.max(14, 320 * sp), 14, 7);
        ctx.fill();
      }
    }

    // Score pill (Top Right)
    ctx.fillStyle = "rgba(25, 32, 56, 0.78)";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    roundRect(W - 310, 22, 182, 46, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffd84d";
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(score.toLocaleString(), W - 144, 46);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("SCORE", W - 294, 46);

    // Combo badge
    if (combo >= 2) {
      const pulse = 1 + Math.sin(worldTime * 18) * 0.06;
      ctx.save();
      ctx.translate(W - 218, 98);
      ctx.scale(pulse, pulse);
      ctx.font = "900 28px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.strokeText(combo + " HIT COMBO!", 0, 0);
      ctx.fillStyle = combo >= 10 ? "#ffd84d" : "#00f5d4";
      ctx.fillText(combo + " HIT COMBO!", 0, 0);
      ctx.restore();
    }

    drawTopButtons();

    // Stage Banner popup
    if (bannerTimer > 0) {
      const a = Math.min(1, bannerTimer * 2.2);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(W * 0.5, 195);
      ctx.fillStyle = "rgba(25, 32, 56, 0.85)";
      ctx.strokeStyle = "#ffd84d";
      ctx.lineWidth = 4;
      roundRect(-300, -48, 600, 94, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffd84d";
      ctx.font = "900 38px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bannerText, 0, -10);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 18px system-ui, sans-serif";
      ctx.fillText(bannerSub, 0, 25);
      ctx.restore();
    }

    // Subtle desktop hint line along bottom curb (touch controls draw in screen-space!)
    if (!isTouchDevice) {
      ctx.fillStyle = "rgba(25, 32, 56, 0.72)";
      roundRect(W * 0.5 - 485, H - 38, 970, 28, 14);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 14.5px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        player.blitzUnlocked
          ? "A/D: Run · W: Flip · S: Slide/Dive · Space/Click: Storm Blade · Shift: Dash · F: Shuriken · E: Storm · R: Thunder Blitz!"
          : "A/D: Run  ·  W: Flip/Wall-Jump  ·  S: Slide Tackle / Dive Kick  ·  Space/Click: 4-Hit Kicks  ·  Shift: Shadow Dash  ·  F: Shuriken  ·  E: Storm",
        W * 0.5,
        H - 23
      );
    }
  }

  function drawTouchControlsScreen() {
    if (!isTouchDevice || (mode !== "playing" && mode !== "stage_clear")) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Subtle sleek gamepad deck backdrop on portrait phones
    if (isPortrait && touchDeckTop > 0) {
      ctx.fillStyle = "#161d34";
      ctx.fillRect(0, touchDeckTop, screenW, screenH - touchDeckTop);
      ctx.fillStyle = "#2b3863";
      ctx.fillRect(0, touchDeckTop, screenW, 3);
    }

    const keysOrder = (player && player.blitzUnlocked)
      ? ["left", "right", "slide", "blitz", "jump", "strike", "dash", "special"]
      : ["left", "right", "slide", "jump", "strike", "dash", "special"];
    for (let i = 0; i < keysOrder.length; i++) {
      const k = keysOrder[i];
      const b = touchBtns[k];
      if (!b) continue;
      const active = touchHeld[k];
      const readyStar = k === "special" && player && player.special >= player.maxSpecial;
      const readyBlitz = k === "blitz" && player && player.blitzCooldown <= 0;
      const rr = b.r * (active ? 0.91 : 1);

      ctx.save();
      ctx.globalAlpha = k === "blitz" && !readyBlitz ? 0.45 : isPortrait ? (active ? 1 : 0.95) : (active ? 0.95 : 0.74);

      // Soft drop shadow pill
      ctx.fillStyle = "rgba(8, 11, 22, 0.42)";
      ctx.beginPath();
      ctx.arc(b.x, b.y + 4, rr, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle =
        k === "strike" ? "#00d4ff" :
        k === "blitz" ? (readyBlitz ? "#00f5d4" : "#454f68") :
        k === "slide" ? "#06d6a0" :
        k === "special" ? (readyStar ? (Math.sin(worldTime * 16) > 0 ? "#ffd84d" : "#fff176") : "#4ea8de") :
        k === "dash" ? "#ff9f1c" :
        k === "jump" ? "#7ae582" :
        "#253159";
      ctx.strokeStyle = readyStar ? "#ffd84d" : readyBlitz ? "#ffffff" : "#ffffff";
      ctx.lineWidth = readyStar || readyBlitz ? 4 : 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = (k === "left" || k === "right" || (k === "blitz" && !readyBlitz)) ? "#ffffff" : INK;
      const fSize = (k === "left" || k === "right")
        ? Math.round(b.r * 0.95)
        : Math.max(11, Math.round(b.r * 0.34));
      ctx.font = "900 " + fSize + "px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const txt = k === "special"
        ? (readyStar ? "STORM" : "SHUR")
        : k === "blitz"
          ? (readyBlitz ? "BLITZ" : Math.ceil(player.blitzCooldown) + "s")
          : b.label;
      ctx.fillText(txt, b.x, b.y + 1);
      ctx.restore();
    }
  }

  function drawTitleScreen() {
    // Soft bright vignette over live demo action
    ctx.fillStyle = "rgba(25, 32, 56, 0.28)";
    ctx.fillRect(0, 0, W, H);

    // Floating title card
    const floatY = Math.sin(worldTime * 2.5) * 6;
    ctx.save();
    ctx.translate(W * 0.5, 198 + floatY);
    // Decorative gold fedora behind logo!
    ctx.save();
    ctx.translate(0, -82);
    ctx.rotate(-0.12);
    drawHatShape("fedora", "#192038", "#ffd84d", 2.2);
    ctx.restore();

    ctx.font = "900 108px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 18;
    ctx.strokeStyle = INK;
    ctx.strokeText("BRIM BLITZ", 0, 0);
    ctx.fillStyle = "#ffd84d";
    ctx.fillText("BRIM BLITZ", 0, 0);
    ctx.restore();

    // Clear goal pill
    ctx.fillStyle = "rgba(25, 32, 56, 0.88)";
    ctx.strokeStyle = "#00d4ff";
    ctx.lineWidth = 3;
    roundRect(W * 0.5 - 415, 290, 830, 50, 25);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 22px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Goal: Clear 10 stages, climb steps, wield the Bo Staff & KO Big Brim!", W * 0.5, 315);

    // Short how-to-play line
    ctx.fillStyle = "rgba(25, 32, 56, 0.84)";
    roundRect(W * 0.5 - 490, 354, 980, 50, 20);
    ctx.fill();
    ctx.fillStyle = "#fff8db";
    ctx.font = "800 19px system-ui, sans-serif";
    const howLine = isTouchDevice
      ? "Tap buttons to Run (< >), Flip (JUMP), Slide/Dive (SLIDE), Kick (ATK), Dash & Shuriken!"
      : "A/D: Run · W: Flip/Wall-Jump · S: Slide/Dive · Space/Click: Kicks · Shift: Dash · F: Shuriken · E: Storm";
    ctx.fillText(howLine, W * 0.5, 379);

    if (bestScore > 0) {
      ctx.fillStyle = "#ffd84d";
      ctx.font = "800 20px system-ui, sans-serif";
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
      ctx.strokeText("BEST SCORE: " + bestScore.toLocaleString(), W * 0.5, 434);
      ctx.fillText("BEST SCORE: " + bestScore.toLocaleString(), W * 0.5, 434);
    }

    // Play button
    const bp = 1 + Math.sin(worldTime * 5) * 0.04;
    ctx.save();
    ctx.translate(startBtn.x + startBtn.w * 0.5, startBtn.y + startBtn.h * 0.5);
    ctx.scale(bp, bp);
    ctx.fillStyle = "#06d6a0";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    roundRect(-startBtn.w * 0.5, -startBtn.h * 0.5, startBtn.w, startBtn.h, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = "900 38px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PLAY", 0, 2);
    ctx.restore();

    drawTopButtons();
  }

  function drawOverlayCard(title, titleColor, stats, btnObj, btnLabel) {
    ctx.fillStyle = "rgba(16, 21, 38, 0.72)";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    roundRect(W * 0.5 - 290, 148, 580, 448, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = titleColor;
    ctx.font = "900 60px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 10;
    ctx.strokeStyle = INK;
    ctx.strokeText(title, W * 0.5, 224);
    ctx.fillText(title, W * 0.5, 224);

    for (let i = 0; i < stats.length; i++) {
      const sy = 304 + i * 44;
      ctx.fillStyle = "#192038";
      ctx.font = "800 24px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(stats[i][0], W * 0.5 - 210, sy);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ff477e";
      ctx.fillText(stats[i][1], W * 0.5 + 210, sy);
    }

    ctx.fillStyle = "#06d6a0";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    roundRect(btnObj.x, btnObj.y, btnObj.w, btnObj.h, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = "900 32px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(btnLabel, btnObj.x + btnObj.w * 0.5, btnObj.y + btnObj.h * 0.5 + 2);
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#101526";
    ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);

    ctx.save();
    ctx.translate(viewX, viewY);
    ctx.scale(viewScale, viewScale);

    // Clip to logical 16:9 playfield
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();

    // Camera micro-shake
    if (shakeMag > 0.2) {
      ctx.translate((Math.random() - 0.5) * shakeMag * 2, (Math.random() - 0.5) * shakeMag * 2);
    }

    drawBackground();

    // Draw enemies, player, objects
    for (let i = 0; i < enemies.length; i++) drawEnemy(enemies[i]);
    drawPlayer();
    drawWorldObjects();

    // Impact screen flash
    if (flashAlpha > 0.01) {
      ctx.fillStyle = "rgba(255,255,255," + flashAlpha.toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }

    if (mode === "title") {
      drawTitleScreen();
    } else if (mode === "playing" || mode === "stage_clear") {
      drawHUD();
    } else if (mode === "paused") {
      drawHUD();
      drawOverlayCard(
        "PAUSED",
        "#ffd84d",
        [
          ["Stage", (stageIdx + 1) + " / 10"],
          ["Score", score.toLocaleString()]
        ],
        resumeBtn,
        "RESUME"
      );
    } else if (mode === "gameover") {
      const secs = Math.floor(runTime);
      drawOverlayCard(
        "KO'D!",
        "#ff477e",
        [
          ["Score", score.toLocaleString()],
          ["Best Score", bestScore.toLocaleString()],
          ["Stage Reached", (stageIdx + 1) + " / 10"],
          ["Time / Max Combo", secs + "s  ·  " + maxCombo + "x"]
        ],
        restartBtn,
        "PLAY AGAIN"
      );
    } else if (mode === "victory") {
      const secs = Math.floor(runTime);
      drawOverlayCard(
        "YOU WIN!",
        "#ffd84d",
        [
          ["Final Score", score.toLocaleString()],
          ["Best Score", bestScore.toLocaleString()],
          ["Mafia KO'd", String(koCount)],
          ["Clear Time / Combo", secs + "s  ·  " + maxCombo + "x"]
        ],
        restartBtn,
        "PLAY AGAIN"
      );
    }

    ctx.restore();

    // Draw crisp real-screen-space phone controls outside the 16:9 letterbox!
    drawTouchControlsScreen();
  }

  // =========================================================================
  // Main Loop (Stable 60fps with clamped dt)
  // =========================================================================
  let lastTime = performance.now();
  function loop(now) {
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const wasHitstop = hitstop > 0;
    update(dt);
    render();
    if (!wasHitstop) {
      for (const k in justPressed) justPressed[k] = false;
    }
    requestAnimationFrame(loop);
  }

  setupTitleDemo();
  requestAnimationFrame(loop);
})();
