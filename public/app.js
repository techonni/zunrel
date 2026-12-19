(() => {
  "use strict";

  const STORE_KEY = "zunrel_brain_v1";
  const RING_C = 2 * Math.PI * 30;

  const LEVELS = [
    { lvl: 1,  mode: "seq",       circles: 4, taps: 9,  pts: 1,  turnMs: 4500, min: 1,   max: 30, desc: "Suite directe · 4 bulles" },
    { lvl: 2,  mode: "seq",       circles: 6, taps: 10, pts: 2,  turnMs: 4400, min: 1,   max: 40, desc: "Suite directe · 6 bulles" },
    { lvl: 3,  mode: "seq",       circles: 6, taps: 11, pts: 3,  turnMs: 4300, min: 1,   max: 50, desc: "Suite directe · 6 bulles" },
    { lvl: 4,  mode: "min",       circles: 5, taps: 10, pts: 4,  turnMs: 4400, min: 1,   max: 25, desc: "Plus petit (↓) · 5 bulles" },
    { lvl: 5,  mode: "max",       circles: 5, taps: 10, pts: 5,  turnMs: 4300, min: 1,   max: 35, desc: "Plus grand (↑) · 5 bulles" },
    { lvl: 6,  mode: "mix",       circles: 6, taps: 10, pts: 6,  turnMs: 4200, min: 1,   max: 45, desc: "Mixte ↓ / ↑ · 6 bulles" },
    { lvl: 7,  mode: "mix",       circles: 6, taps: 10, pts: 7,  turnMs: 4100, min: 10,  max: 75, desc: "Mixte ↓ / ↑ · 6 bulles", tight: true },
    { lvl: 8,  mode: "mix",       circles: 6, taps: 10, pts: 8,  turnMs: 4000, min: 10,  max: 89, desc: "Mixte ↓ / ↑ · 6 bulles", tight: true },
    { lvl: 9,  mode: "mix",       circles: 7, taps: 10, pts: 9,  turnMs: 3900, min: 10,  max: 99, desc: "Mixte ↓ / ↑ · 7 bulles", tight: true },
    { lvl: 10, mode: "mix",       circles: 7, taps: 10, pts: 10, turnMs: 3800, min: 10,  max: 99, desc: "Mixte ↓ / ↑ · 7 bulles", tight: true },
    { lvl: 11, mode: "mix_exact", circles: 7, taps: 10, pts: 11, turnMs: 3600, min: 1,   max: 99, desc: "Mixte + exact · 7 bulles", tight: true },
    { lvl: 12, mode: "mix_exact", circles: 7, taps: 10, pts: 12, turnMs: 3500, min: 10,  max: 99, desc: "Mixte + exact · 7 bulles", tight: true },
    { lvl: 13, mode: "mix_exact", circles: 7, taps: 10, pts: 13, turnMs: 3400, min: -15, max: 30, desc: "Négatifs · 7 bulles", tight: true },
    { lvl: 14, mode: "mix_exact", circles: 8, taps: 10, pts: 14, turnMs: 3300, min: -20, max: 35, desc: "Négatifs · 8 bulles", tight: true },
    { lvl: 15, mode: "mix_exact", circles: 8, taps: 10, pts: 15, turnMs: 3200, min: -25, max: 45, desc: "Négatifs · 8 bulles", tight: true },
    { lvl: 16, mode: "mix_exact", circles: 8, taps: 10, pts: 16, turnMs: 3100, min: -30, max: 50, desc: "Négatifs · 8 bulles", tight: true },
    { lvl: 17, mode: "mix_exact", circles: 8, taps: 10, pts: 17, turnMs: 3000, min: -35, max: 55, desc: "Expert · 8 bulles", tight: true },
    { lvl: 18, mode: "mix_exact", circles: 8, taps: 10, pts: 18, turnMs: 2900, min: -40, max: 60, desc: "Expert · 8 bulles", tight: true },
    { lvl: 19, mode: "mix_exact", circles: 8, taps: 10, pts: 19, turnMs: 2850, min: -45, max: 65, desc: "Expert · 8 bulles", tight: true },
    { lvl: 20, mode: "mix_exact", circles: 8, taps: 10, pts: 20, turnMs: 2800, min: -50, max: 75, desc: "Expert · 8 bulles", tight: true },
    { lvl: 21, mode: "mix_exact", circles: 9, taps: 10, pts: 21, turnMs: 2700, min: -55, max: 80, desc: "Maître · 9 bulles", tight: true },
    { lvl: 22, mode: "mix_exact", circles: 9, taps: 10, pts: 22, turnMs: 2650, min: -65, max: 85, desc: "Maître · 9 bulles", tight: true },
    { lvl: 23, mode: "mix_exact", circles: 9, taps: 10, pts: 23, turnMs: 2600, min: -75, max: 90, desc: "Maître · 9 bulles", tight: true },
    { lvl: 24, mode: "mix_exact", circles: 9, taps: 10, pts: 24, turnMs: 2500, min: -90, max: 99, desc: "Ultime · 9 bulles", tight: true }
  ];

  const $ = (id) => document.getElementById(id);

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        return {
          best: Number(d.best) || 0,
          maxLevel: Math.max(1, Math.min(24, Number(d.maxLevel) || 1)),
          duration: [90, 120, 180].includes(d.duration) ? d.duration : 120,
          startLevel: Math.max(1, Math.min(24, Number(d.startLevel) || 1)),
          vib: d.vib !== false,
          wake: d.wake !== false,
          sessions: Array.isArray(d.sessions) ? d.sessions.slice(0, 120) : []
        };
      }
    } catch (_) {}
    return { best: 0, maxLevel: 1, duration: 120, startLevel: 1, vib: true, wake: true, sessions: [] };
  }

  let store = loadStore();
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (_) {}
  }

  function dayKey(ts) {
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function calcStreak() {
    const days = new Set(store.sessions.map((s) => dayKey(s.ts)));
    if (!days.size) return 0;
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (!days.has(dayKey(d.getTime()))) {
      d.setDate(d.getDate() - 1);
      if (!days.has(dayKey(d.getTime()))) return 0;
    }
    let streak = 0;
    while (days.has(dayKey(d.getTime()))) {
      streak++;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  let wakeLock = null;
  async function acquireWake() {
    if (!store.wake || !("wakeLock" in navigator)) return;
    try { wakeLock = await navigator.wakeLock.request("screen"); } catch (_) {}
  }
  function releaseWake() {
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && G.running && !G.paused) acquireWake();
  });

  let flashTimer = 0;
  function pulseFlash() {
    const el = $("flash");
    el.classList.remove("on");
    void el.offsetWidth;
    el.classList.add("on");
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => el.classList.remove("on"), 120);
  }
  function haptic(kind) {
    if (!store.vib) return;
    const canVib = typeof navigator.vibrate === "function";
    if (kind === "ok") {
      if (canVib) navigator.vibrate(15);
    } else {
      if (canVib) navigator.vibrate([30, 30, 30]);
      pulseFlash();
    }
  }

  const ARROW_DOWN = '<svg viewBox="0 0 36 36"><path d="M18 7v22M9 20l9 9 9-9"/></svg>';
  const ARROW_UP   = '<svg viewBox="0 0 36 36"><path d="M18 29V7M9 16l9-9 9 9"/></svg>';
  const HEX_PATH   = "M33 6h46c6 0 11 3 14 8l14 26c3 5 3 13 0 18L93 84c-3 5-8 8-14 8H33c-6 0-11-3-14-8L5 58c-3-5-3-13 0-18l14-26c3-5 8-8 14-8z";

  const G = {
    running: false,
    paused: false,
    level: 1,
    maxLevelReached: 1,
    score: 0,
    tapsInLevel: 0,
    correctTaps: 0,
    totalTaps: 0,
    timeLeftMs: 120000,
    turnLeftMs: 4500,
    turnMaxMs: 4500,
    seqTarget: 1,
    seqNextSpawn: 5,
    currentRule: "seq",
    exactTarget: null,
    queue: [],
    bubbles: [],
    nextId: 1,
    lastFrame: 0,
    raf: 0
  };

  function getCfg(lvl) {
    return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, lvl - 1))];
  }

  function formatTime(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return m + ":" + String(s).padStart(2, "0");
  }

  function bubbleDiameter(count, w, h) {
    const minSide = Math.min(w, h);
    let base = count <= 6 ? 68 : count === 7 ? 64 : 60;
    if (minSide < 340) base -= 4;
    if (minSide < 300) base -= 4;
    return Math.max(54, Math.min(base, Math.floor(minSide * 0.19)));
  }

  function pickPosition(diameter, avoidX, avoidY) {
    const box = $("bubbles").getBoundingClientRect();
    const w = box.width || 340;
    const h = box.height || 420;
    const pad = 12;
    const r = diameter / 2;
    const minX = pad + r;
    const maxX = Math.max(minX + 1, w - pad - r);
    const minY = pad + r;
    const maxY = Math.max(minY + 1, h - pad - r);

    const gaps = [18, 12, 6, 2];
    for (const gap of gaps) {
      let best = null;
      let bestScore = -1;
      for (let i = 0; i < 65; i++) {
        const x = minX + Math.random() * (maxX - minX);
        const y = minY + Math.random() * (maxY - minY);
        let ok = true;
        let minDist = Infinity;
        for (const b of G.bubbles) {
          const dist = Math.hypot(x - b.x, y - b.y);
          const req = (diameter + b.d) / 2 + gap;
          if (dist < req) { ok = false; break; }
          if (dist < minDist) minDist = dist;
        }
        if (!ok) continue;
        const away = avoidX != null ? Math.min(120, Math.hypot(x - avoidX, y - avoidY)) : 60;
        const score = (minDist === Infinity ? 120 : Math.min(140, minDist)) + away * 0.4;
        if (score > bestScore) { bestScore = score; best = { x, y }; }
        if (i > 18 && best) break;
      }
      if (best) return best;
    }
    return {
      x: minX + Math.random() * (maxX - minX),
      y: minY + Math.random() * (maxY - minY)
    };
  }

  function pickUniqueValue(cfg) {
    const used = new Set(G.bubbles.map((b) => b.val));
    const span = cfg.max - cfg.min + 1;
    if (cfg.tight && G.bubbles.length > 0 && Math.random() < 0.55) {
      const anchor = G.bubbles[Math.floor(Math.random() * G.bubbles.length)].val;
      for (let tries = 0; tries < 24; tries++) {
        const delta = (Math.floor(Math.random() * 17) - 8) || 1;
        const v = Math.max(cfg.min, Math.min(cfg.max, anchor + delta));
        if (!used.has(v)) return v;
      }
    }
    for (let tries = 0; tries < 120; tries++) {
      const v = cfg.min + Math.floor(Math.random() * span);
      if (!used.has(v)) return v;
    }
    for (let v = cfg.min; v <= cfg.max; v++) {
      if (!used.has(v)) return v;
    }
    return cfg.min;
  }

  function spawnBubble(val, avoidX, avoidY) {
    const cfg = getCfg(G.level);
    const box = $("bubbles").getBoundingClientRect();
    const d = bubbleDiameter(cfg.circles, box.width || 340, box.height || 420);
    const pos = pickPosition(d, avoidX, avoidY);

    const el = document.createElement("button");
    el.type = "button";
    el.className = "bubble pop";
    if (G.level >= 15) el.classList.add("tier3");
    else if (G.level >= 8) el.classList.add("tier2");

    const str = String(val);
    const fontSize = str.length >= 3 ? Math.round(d * 0.33) : Math.round(d * 0.38);
    el.style.width = d + "px";
    el.style.height = d + "px";
    el.style.left = (pos.x - d / 2) + "px";
    el.style.top = (pos.y - d / 2) + "px";
    el.style.fontSize = fontSize + "px";
    el.textContent = str;

    const item = { id: G.nextId++, val, x: pos.x, y: pos.y, d, el };
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      onBubbleTap(item);
    });

    $("bubbles").appendChild(el);
    G.bubbles.push(item);
  }

  function removeBubble(item) {
    const idx = G.bubbles.indexOf(item);
    if (idx !== -1) G.bubbles.splice(idx, 1);
    if (item.el && item.el.parentNode) item.el.parentNode.removeChild(item.el);
  }

  function clearBubbles() {
    G.bubbles = [];
    $("bubbles").innerHTML = "";
  }

  function genRuleForLevel(lvl) {
    const cfg = getCfg(lvl);
    if (cfg.mode === "seq") return "seq";
    if (cfg.mode === "min") return "min";
    if (cfg.mode === "max") return "max";
    if (cfg.mode === "mix") return Math.random() < 0.5 ? "min" : "max";
    const r = Math.random();
    if (r < 0.22) return "exact";
    return r < 0.61 ? "min" : "max";
  }

  function peekLevelAtOffset(offset) {
    let lvl = G.level;
    let rem = getCfg(lvl).taps - G.tapsInLevel;
    let steps = offset;
    while (steps >= rem && lvl < 24) {
      steps -= rem;
      lvl++;
      rem = getCfg(lvl).taps;
    }
    return lvl;
  }

  function fillQueue() {
    if (G.level < 4) {
      G.queue = [];
      return;
    }
    while (G.queue.length < 3) {
      const futureLvl = peekLevelAtOffset(G.queue.length + 1);
      G.queue.push(genRuleForLevel(futureLvl));
    }
  }

  function renderQueue() {
    const qEl = $("g-queue");
    if (G.level < 4 || !G.queue.length) {
      qEl.innerHTML = "";
      return;
    }
    qEl.innerHTML = G.queue.map((r) => {
      const sym = r === "min" ? ARROW_DOWN : r === "max" ? ARROW_UP : "#";
      return '<div class="q-hex"><svg class="q-bg" viewBox="0 0 112 98"><path d="' + HEX_PATH + '"/></svg><span class="q-sym">' + sym + '</span></div>';
    }).join("");
  }

  function renderTarget(animate) {
    const valEl = $("g-target");
    valEl.classList.remove("small");
    if (G.currentRule === "seq") {
      const s = String(G.seqTarget);
      if (s.length >= 3) valEl.classList.add("small");
      valEl.textContent = s;
    } else if (G.currentRule === "min") {
      valEl.innerHTML = ARROW_DOWN;
    } else if (G.currentRule === "max") {
      valEl.innerHTML = ARROW_UP;
    } else if (G.currentRule === "exact") {
      const s = String(G.exactTarget);
      if (s.length >= 3) valEl.classList.add("small");
      valEl.textContent = s;
    }
    if (animate) {
      const wrap = $("g-target-wrap");
      wrap.classList.remove("bump");
      void wrap.offsetWidth;
      wrap.classList.add("bump");
    }
    renderQueue();
  }

  function renderHud() {
    const cfg = getCfg(G.level);
    $("g-lvl").textContent = "Niveau " + G.level + "/24";
    $("g-score").textContent = String(G.score);
    const ratio = Math.min(1, G.tapsInLevel / cfg.taps);
    const arc = $("g-arc");
    arc.style.strokeDasharray = String(RING_C);
    arc.style.strokeDashoffset = String(RING_C * (1 - ratio));

    const tEl = $("g-time");
    tEl.textContent = formatTime(G.timeLeftMs);
    tEl.classList.toggle("low", G.timeLeftMs <= 15000);
  }

  function snapTurnBar() {
    const cfg = getCfg(G.level);
    G.turnMaxMs = cfg.turnMs;
    G.turnLeftMs = cfg.turnMs;
    $("g-turn").style.transform = "scaleX(1)";
  }

  function flashCheck() {
    const el = $("bg-check");
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  }

  function spawnFloat(x, y, text) {
    const el = document.createElement("div");
    el.className = "float-pt";
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.textContent = text;
    $("floats").appendChild(el);
    setTimeout(() => el.remove(), 620);
  }

  function showPenalty() {
    const el = $("g-pen");
    el.classList.remove("show");
    void el.offsetWidth;
    el.classList.add("show");
  }

  function showLevelBanner(lvl) {
    const el = $("lvl-banner");
    el.textContent = "Niveau " + lvl + " ! · Bravo !";
    el.classList.remove("show");
    void el.offsetWidth;
    el.classList.add("show");
  }

  function setupBoardForLevel(lvl, isInitial) {
    const cfg = getCfg(lvl);
    if (cfg.mode === "seq") {
      if (isInitial) {
        clearBubbles();
        G.seqTarget = 1;
        G.currentRule = "seq";
        G.queue = [];
        for (let i = 0; i < cfg.circles; i++) {
          spawnBubble(1 + i, null, null);
        }
        G.seqNextSpawn = 1 + cfg.circles;
      } else {
        while (G.bubbles.length < cfg.circles) {
          spawnBubble(G.seqNextSpawn++, null, null);
        }
      }
    } else {
      if (isInitial || G.currentRule === "seq") {
        clearBubbles();
        for (let i = 0; i < cfg.circles; i++) {
          spawnBubble(pickUniqueValue(cfg), null, null);
        }
        G.queue = [];
        G.currentRule = genRuleForLevel(lvl);
        if (G.currentRule === "exact") {
          G.exactTarget = G.bubbles[Math.floor(Math.random() * G.bubbles.length)].val;
        }
        fillQueue();
      } else {
        while (G.bubbles.length < cfg.circles) {
          spawnBubble(pickUniqueValue(cfg), null, null);
        }
      }
    }
    renderTarget(!isInitial);
  }

  function isCorrectTap(item) {
    if (G.currentRule === "seq") return item.val === G.seqTarget;
    if (G.currentRule === "exact") return item.val === G.exactTarget;
    if (G.currentRule === "min") {
      let minVal = Infinity;
      for (const b of G.bubbles) if (b.val < minVal) minVal = b.val;
      return item.val === minVal;
    }
    if (G.currentRule === "max") {
      let maxVal = -Infinity;
      for (const b of G.bubbles) if (b.val > maxVal) maxVal = b.val;
      return item.val === maxVal;
    }
    return false;
  }

  function onBubbleTap(item) {
    if (!G.running || G.paused) return;
    G.totalTaps++;

    if (!isCorrectTap(item)) {
      item.el.classList.remove("wrong");
      void item.el.offsetWidth;
      item.el.classList.add("wrong");
      setTimeout(() => item.el && item.el.classList.remove("wrong"), 320);

      G.timeLeftMs = Math.max(0, G.timeLeftMs - 2000);
      showPenalty();
      haptic("err");
      renderHud();
      if (G.timeLeftMs <= 0) endGame(false);
      return;
    }

    G.correctTaps++;
    const cfg = getCfg(G.level);
    G.score += cfg.pts;
    G.tapsInLevel++;

    const tx = item.x;
    const ty = item.y;
    removeBubble(item);
    spawnFloat(tx, ty, "+" + cfg.pts);
    flashCheck();
    haptic("ok");

    let leveledUp = false;
    if (G.tapsInLevel >= cfg.taps) {
      if (G.level >= 24) {
        renderHud();
        endGame(true);
        return;
      }
      G.level++;
      G.tapsInLevel = 0;
      if (G.level > G.maxLevelReached) G.maxLevelReached = G.level;
      leveledUp = true;
      showLevelBanner(G.level);
    }

    const newCfg = getCfg(G.level);
    if (newCfg.mode === "seq") {
      G.seqTarget++;
      spawnBubble(G.seqNextSpawn++, tx, ty);
      if (leveledUp) setupBoardForLevel(G.level, false);
      renderTarget(true);
    } else if (leveledUp && G.currentRule === "seq") {
      setupBoardForLevel(G.level, false);
    } else {
      spawnBubble(pickUniqueValue(newCfg), tx, ty);
      if (leveledUp) setupBoardForLevel(G.level, false);
      fillQueue();
      const nextRule = G.queue.shift() || genRuleForLevel(G.level);
      G.currentRule = nextRule;
      if (nextRule === "exact") {
        G.exactTarget = G.bubbles[Math.floor(Math.random() * G.bubbles.length)].val;
      }
      fillQueue();
      renderTarget(true);
    }

    snapTurnBar();
    renderHud();
  }

  function tick(now) {
    if (!G.running) return;
    if (!G.paused) {
      const dt = Math.min(100, now - G.lastFrame);
      G.timeLeftMs = Math.max(0, G.timeLeftMs - dt);
      G.turnLeftMs -= dt;

      if (G.timeLeftMs <= 0) {
        renderHud();
        endGame(false);
        return;
      }

      if (G.turnLeftMs <= 0) {
        G.timeLeftMs = Math.max(0, G.timeLeftMs - 2000);
        showPenalty();
        haptic("err");
        snapTurnBar();
        if (G.timeLeftMs <= 0) {
          renderHud();
          endGame(false);
          return;
        }
      }

      const pct = Math.max(0, Math.min(1, G.turnLeftMs / G.turnMaxMs));
      $("g-turn").style.transform = "scaleX(" + pct + ")";
      const tEl = $("g-time");
      const txt = formatTime(G.timeLeftMs);
      if (tEl.textContent !== txt) {
        tEl.textContent = txt;
        tEl.classList.toggle("low", G.timeLeftMs <= 15000);
      }
    }
    G.lastFrame = now;
    G.raf = requestAnimationFrame(tick);
  }

  function startGame() {
    G.running = true;
    G.paused = false;
    G.level = Math.max(1, Math.min(store.maxLevel, store.startLevel));
    G.maxLevelReached = G.level;
    G.score = 0;
    G.tapsInLevel = 0;
    G.correctTaps = 0;
    G.totalTaps = 0;
    G.timeLeftMs = store.duration * 1000;
    G.currentRule = G.level < 4 ? "seq" : "min";

    $("game").classList.add("on");
    $("floats").innerHTML = "";
    $("lvl-banner").classList.remove("show");

    requestAnimationFrame(() => {
      setupBoardForLevel(G.level, true);
      snapTurnBar();
      renderHud();
      G.lastFrame = performance.now();
      cancelAnimationFrame(G.raf);
      G.raf = requestAnimationFrame(tick);
      acquireWake();
    });
  }

  function pauseGame(modalId) {
    if (!G.running) return;
    G.paused = true;
    if (modalId === "m-pause") {
      $("mp-sub").textContent = "Niveau " + G.level + "/24 · Score " + G.score;
    }
    $(modalId).classList.add("on");
  }

  function resumeGame() {
    $("m-pause").classList.remove("on");
    $("m-help").classList.remove("on");
    if (!G.running) return;
    G.paused = false;
    G.lastFrame = performance.now();
    acquireWake();
  }

  function quitToHome() {
    G.running = false;
    G.paused = false;
    cancelAnimationFrame(G.raf);
    releaseWake();
    $("m-pause").classList.remove("on");
    $("m-done").classList.remove("on");
    $("game").classList.remove("on");
    clearBubbles();
    renderAll();
  }

  function endGame(mastered) {
    G.running = false;
    G.paused = false;
    cancelAnimationFrame(G.raf);
    releaseWake();

    const acc = G.totalTaps > 0 ? Math.round((G.correctTaps / G.totalTaps) * 100) : 100;
    const isRecord = G.score > store.best && G.score > 0;
    if (G.score > store.best) store.best = G.score;
    if (G.maxLevelReached > store.maxLevel) store.maxLevel = G.maxLevelReached;

    store.sessions.unshift({
      ts: Date.now(),
      score: G.score,
      maxLevel: G.maxLevelReached,
      acc,
      dur: store.duration
    });
    if (store.sessions.length > 120) store.sessions.length = 120;
    saveStore();

    $("md-badge").classList.toggle("on", isRecord);
    $("md-t").textContent = mastered ? "Niveau 24 maîtrisé !" : "Session terminée";
    $("md-score").textContent = String(G.score);
    $("md-lvl").textContent = G.maxLevelReached + "/24";
    $("md-acc").textContent = acc + "%";
    $("md-best").textContent = String(store.best);
    $("md-streak").textContent = calcStreak() + " j";
    $("m-done").classList.add("on");
  }

  window.addEventListener("resize", () => {
    if (!G.running || !G.bubbles.length) return;
    const box = $("bubbles").getBoundingClientRect();
    const w = box.width, h = box.height;
    if (!w || !h) return;
    for (const b of G.bubbles) {
      const r = b.d / 2 + 10;
      b.x = Math.max(r, Math.min(w - r, b.x));
      b.y = Math.max(r, Math.min(h - r, b.y));
      b.el.style.left = (b.x - b.d / 2) + "px";
      b.el.style.top = (b.y - b.d / 2) + "px";
    }
  });

  function renderHome() {
    $("st-best").textContent = String(store.best);
    $("st-lvl").textContent = store.maxLevel + "/24";
    $("st-streak").textContent = calcStreak() + " j";
    $("st-prog").style.width = Math.max(4, Math.round((store.maxLevel / 24) * 100)) + "%";
    $("st-prog-lbl").textContent = "Niveau " + store.maxLevel + " sur 24 débloqué";

    document.querySelectorAll("#dur-seg button").forEach((btn) => {
      btn.classList.toggle("on", Number(btn.dataset.sec) === store.duration);
    });

    if (store.startLevel > store.maxLevel) store.startLevel = store.maxLevel;
    const cfg = getCfg(store.startLevel);
    $("start-lvl-num").textContent = "Niveau " + store.startLevel;
    $("start-lvl-desc").textContent = cfg.desc;
    $("lvl-dec").disabled = store.startLevel <= 1;
    $("lvl-inc").disabled = store.startLevel >= store.maxLevel;
  }

  function renderHistory() {
    const days = new Set(store.sessions.map((s) => dayKey(s.ts)));
    const cal = $("cal");
    cal.innerHTML = "";
    const today = new Date();
    const todayStr = dayKey(today.getTime());
    for (let i = 27; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const k = dayKey(d.getTime());
      const dot = document.createElement("i");
      if (days.has(k)) dot.classList.add("on");
      if (k === todayStr) dot.classList.add("t");
      cal.appendChild(dot);
    }

    $("h-cnt").textContent = String(store.sessions.length);
    $("h-best").textContent = String(store.best);
    $("h-maxl").textContent = store.maxLevel + "/24";

    const list = $("h-list");
    if (!store.sessions.length) {
      list.innerHTML = '<div class="empty">Aucune session enregistrée pour le moment.</div>';
      return;
    }
    const fmtDate = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
    list.innerHTML = store.sessions.slice(0, 30).map((s) => {
      const dt = fmtDate.format(new Date(s.ts));
      const m = Math.floor(s.dur / 60), sec = s.dur % 60;
      const durTxt = sec ? m + "m" + String(sec).padStart(2, "0") : m + " min";
      return '<div class="hr"><div><b>Niv. ' + s.maxLevel + '/24 · ' + s.acc + '%</b><span>' + dt + ' · ' + durTxt + '</span></div><div class="hr-r"><b>' + s.score + ' pts</b></div></div>';
    }).join("");
  }

  function renderSettings() {
    $("s-vib").checked = store.vib;
    $("s-wake").checked = store.wake;
  }

  function renderAll() {
    renderHome();
    renderHistory();
    renderSettings();
  }

  document.querySelectorAll("#tabs button").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b === btn));
      document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === btn.dataset.v));
      if (btn.dataset.v === "v-hist") renderHistory();
    });
  });

  document.querySelectorAll("#dur-seg button").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.duration = Number(btn.dataset.sec);
      saveStore();
      renderHome();
    });
  });

  $("lvl-dec").addEventListener("click", () => {
    if (store.startLevel > 1) { store.startLevel--; saveStore(); renderHome(); }
  });
  $("lvl-inc").addEventListener("click", () => {
    if (store.startLevel < store.maxLevel) { store.startLevel++; saveStore(); renderHome(); }
  });

  $("btn-start").addEventListener("click", startGame);
  $("g-help").addEventListener("click", () => pauseGame("m-help"));
  $("g-pause").addEventListener("click", () => pauseGame("m-pause"));
  $("mh-close").addEventListener("click", resumeGame);
  $("mp-resume").addEventListener("click", resumeGame);
  $("mp-quit").addEventListener("click", quitToHome);
  $("md-again").addEventListener("click", () => { $("m-done").classList.remove("on"); startGame(); });
  $("md-home").addEventListener("click", quitToHome);

  $("s-vib").addEventListener("change", (e) => { store.vib = e.target.checked; saveStore(); });
  $("s-wake").addEventListener("change", (e) => { store.wake = e.target.checked; saveStore(); });
  $("s-clear").addEventListener("click", () => $("m-clear").classList.add("on"));
  $("mc-no").addEventListener("click", () => $("m-clear").classList.remove("on"));
  $("mc-yes").addEventListener("click", () => {
    store = { best: 0, maxLevel: 1, duration: store.duration, startLevel: 1, vib: store.vib, wake: store.wake, sessions: [] };
    saveStore();
    $("m-clear").classList.remove("on");
    renderAll();
  });

  renderAll();
})();
