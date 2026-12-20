"use strict";
(function () {
  const DATA = window.RADIO_ENCOURAGEMENT;
  if (!DATA || !DATA.chapters || !DATA.chapters.length) return;

  const STORE_KEY = "zunrel-radio-v2";
  const SPEEDS = [0.9, 1.0, 1.1];
  const PLAY_SVG = '<path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11-6.86a1 1 0 0 0 0-1.7l-11-6.86A1 1 0 0 0 8 5.14z"/>';
  const PAUSE_SVG = '<rect x="6" y="5" width="4.5" height="14" rx="1.2"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.2"/>';

  const audio = document.getElementById("radio-audio");
  const card = document.getElementById("radio-card");
  const cardPlayBtn = document.getElementById("rc-play-btn");
  const cardPlayIcon = document.getElementById("rc-play-icon");
  const cardLiveLabel = document.getElementById("rc-live-label");
  const cardDuration = document.getElementById("rc-duration");
  const cardChPreview = document.getElementById("rc-chapter-preview");

  const overlay = document.getElementById("radio-overlay");
  const closeBtn = document.getElementById("ro-close");
  const clockEl = document.getElementById("ro-clock");
  const speakerEl = document.getElementById("ro-speaker");
  const subWrap = document.getElementById("ro-subtitle-wrap");
  const subEl = document.getElementById("ro-subtitle");
  const chLabelEl = document.getElementById("ro-ch-label");
  const seekEl = document.getElementById("ro-seek");
  const elapsedEl = document.getElementById("ro-elapsed");
  const totalEl = document.getElementById("ro-total");

  const playBtn = document.getElementById("ro-play");
  const playSvg = document.getElementById("ro-play-svg");
  const prevBtn = document.getElementById("ro-prev");
  const nextBtn = document.getElementById("ro-next");
  const rewBtn = document.getElementById("ro-rew");
  const fwdBtn = document.getElementById("ro-fwd");

  const speedBtn = document.getElementById("ro-speed");
  const subToggleBtn = document.getElementById("ro-sub-toggle");
  const chaptersBtn = document.getElementById("ro-chapters-btn");
  const drawer = document.getElementById("ro-drawer");
  const drawerClose = document.getElementById("ro-drawer-close");
  const chapterListEl = document.getElementById("ro-chapter-list");

  const totalDur = Math.round(DATA.totalDuration || 1590);
  let chIdx = 0;
  let speedIdx = 1;
  let showSubtitles = true;
  let isSeeking = false;
  let pendingSeekTime = null;
  let lastSavedAt = 0;

  function fmt(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (!saved) return;
      if (typeof saved.chIdx === "number" && saved.chIdx >= 0 && saved.chIdx < DATA.chapters.length) {
        chIdx = saved.chIdx;
      }
      if (typeof saved.speedIdx === "number" && saved.speedIdx >= 0 && saved.speedIdx < SPEEDS.length) {
        speedIdx = saved.speedIdx;
      }
      if (typeof saved.showSubtitles === "boolean") {
        showSubtitles = saved.showSubtitles;
      }
      if (typeof saved.time === "number" && saved.time > 0) {
        pendingSeekTime = saved.time;
      }
    } catch (e) {}
  }

  function saveState(force) {
    const now = Date.now();
    if (!force && now - lastSavedAt < 2500) return;
    lastSavedAt = now;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        chIdx,
        speedIdx,
        showSubtitles,
        time: Math.floor(audio.currentTime || 0)
      }));
    } catch (e) {}
  }

  function currentChapter() {
    return DATA.chapters[chIdx];
  }

  function globalTime() {
    const ch = currentChapter();
    return Math.min(totalDur, (ch.offset || 0) + (audio.currentTime || 0));
  }

  function updateMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const ch = currentChapter();
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: ch.shortTitle || ch.title,
        artist: "Radio Encouragement · 108.5 FM",
        album: "Léo & Clara",
        artwork: [
          { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" }
        ]
      });
      navigator.mediaSession.playbackState = audio.paused ? "paused" : "playing";
    } catch (e) {}
  }

  function renderChapterList() {
    chapterListEl.innerHTML = DATA.chapters.map((ch, idx) => {
      const active = idx === chIdx ? " active" : "";
      return '<button type="button" class="ro-ch-item' + active + '" data-idx="' + idx + '">' +
        '<span class="ro-ch-item-title">' + (idx + 1) + '. ' + ch.title + '</span>' +
        '<span class="ro-ch-item-meta">' + fmt(ch.offset) + '</span>' +
      '</button>';
    }).join("");
  }

  function updateCue(t) {
    const ch = currentChapter();
    const lines = ch.lines || [];
    let match = null;
    for (let i = 0; i < lines.length; i++) {
      if (t >= lines[i].start - 0.15) {
        match = lines[i];
      } else {
        break;
      }
    }
    if (!match && lines.length) match = lines[0];
    if (match) {
      const sp = DATA.speakers[match.s];
      speakerEl.textContent = sp ? sp.role : "À L'ANTENNE · 108.5 FM";
      subEl.textContent = match.t;
    }
  }

  function updateUI() {
    const ch = currentChapter();
    const g = globalTime();
    const playing = !audio.paused && !audio.ended;

    overlay.classList.toggle("playing", playing);
    playSvg.innerHTML = playing ? PAUSE_SVG : PLAY_SVG;
    cardPlayIcon.innerHTML = playing ? PAUSE_SVG : PLAY_SVG;
    cardLiveLabel.textContent = playing ? "EN LECTURE" : "EN DIRECT";
    cardChPreview.textContent = ch.shortTitle;

    chLabelEl.textContent = "Chapitre " + (chIdx + 1) + " / " + DATA.chapters.length + " · " + ch.title;
    if (!isSeeking) seekEl.value = String(Math.floor(g));
    elapsedEl.textContent = fmt(g);
    totalEl.textContent = fmt(totalDur);
    clockEl.textContent = fmt(g) + " / " + fmt(totalDur);

    updateCue(audio.currentTime || 0);
  }

  function loadChapter(idx, startTime, autoPlay) {
    chIdx = ((idx % DATA.chapters.length) + DATA.chapters.length) % DATA.chapters.length;
    const ch = currentChapter();
    const wantSrc = ch.src;
    const currentAttr = audio.getAttribute("src");

    pendingSeekTime = typeof startTime === "number" ? Math.max(0, startTime) : 0;

    if (currentAttr !== wantSrc) {
      audio.src = wantSrc;
      audio.load();
    } else if (audio.readyState >= 1) {
      try { audio.currentTime = pendingSeekTime; } catch (e) {}
      pendingSeekTime = null;
    }

    audio.playbackRate = SPEEDS[speedIdx];
    renderChapterList();
    updateUI();
    updateMediaSession();
    saveState(true);

    if (autoPlay) {
      const p = audio.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }
  }

  function togglePlay() {
    if (audio.paused || audio.ended) {
      if (!audio.getAttribute("src")) {
        loadChapter(chIdx, pendingSeekTime || 0, true);
      } else {
        audio.playbackRate = SPEEDS[speedIdx];
        const p = audio.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    } else {
      audio.pause();
    }
  }

  function openOverlay(startPlaying) {
    overlay.classList.add("open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (!audio.getAttribute("src")) {
      loadChapter(chIdx, pendingSeekTime || 0, !!startPlaying);
    } else if (startPlaying && audio.paused) {
      audio.playbackRate = SPEEDS[speedIdx];
      const p = audio.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }
    updateUI();
  }

  function closeOverlay() {
    overlay.classList.remove("open");
    overlay.setAttribute("aria-hidden", "true");
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    saveState(true);
  }

  function seekGlobal(targetGlobalSec) {
    const g = Math.max(0, Math.min(totalDur - 0.5, targetGlobalSec));
    let targetIdx = 0;
    for (let i = 0; i < DATA.chapters.length; i++) {
      if (g >= (DATA.chapters[i].offset || 0)) {
        targetIdx = i;
      } else {
        break;
      }
    }
    const localTime = Math.max(0, g - (DATA.chapters[targetIdx].offset || 0));
    const wasPlaying = !audio.paused;
    if (targetIdx !== chIdx) {
      loadChapter(targetIdx, localTime, wasPlaying);
    } else {
      try { audio.currentTime = localTime; } catch (e) {}
      updateUI();
      saveState(true);
    }
  }

  // Event bindings
  card.addEventListener("click", (e) => {
    const hitPlay = e.target.closest && e.target.closest("#rc-play-btn");
    openOverlay(hitPlay || audio.paused);
  });
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openOverlay(true);
    }
  });
  cardPlayBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openOverlay(true);
  });

  closeBtn.addEventListener("click", closeOverlay);
  playBtn.addEventListener("click", togglePlay);
  prevBtn.addEventListener("click", () => {
    if ((audio.currentTime || 0) > 4) {
      try { audio.currentTime = 0; } catch (e) {}
      updateUI();
    } else {
      loadChapter(chIdx - 1, 0, !audio.paused);
    }
  });
  nextBtn.addEventListener("click", () => loadChapter(chIdx + 1, 0, !audio.paused));
  rewBtn.addEventListener("click", () => seekGlobal(globalTime() - 15));
  fwdBtn.addEventListener("click", () => seekGlobal(globalTime() + 15));

  seekEl.addEventListener("input", () => {
    isSeeking = true;
    const val = Number(seekEl.value) || 0;
    elapsedEl.textContent = fmt(val);
    clockEl.textContent = fmt(val) + " / " + fmt(totalDur);
  });
  seekEl.addEventListener("change", () => {
    isSeeking = false;
    seekGlobal(Number(seekEl.value) || 0);
  });

  speedBtn.addEventListener("click", () => {
    speedIdx = (speedIdx + 1) % SPEEDS.length;
    const sp = SPEEDS[speedIdx];
    audio.playbackRate = sp;
    speedBtn.textContent = "Vitesse · " + sp.toFixed(1).replace(".", ",") + "×";
    saveState(true);
  });

  subToggleBtn.addEventListener("click", () => {
    showSubtitles = !showSubtitles;
    subToggleBtn.classList.toggle("on", showSubtitles);
    subWrap.classList.toggle("hidden", !showSubtitles);
    saveState(true);
  });

  chaptersBtn.addEventListener("click", () => {
    renderChapterList();
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
  });
  drawerClose.addEventListener("click", () => {
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
  });
  chapterListEl.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest(".ro-ch-item");
    if (!btn) return;
    const idx = Number(btn.getAttribute("data-idx"));
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    loadChapter(idx, 0, true);
  });

  // Audio events
  audio.addEventListener("loadedmetadata", () => {
    if (pendingSeekTime !== null) {
      try {
        audio.currentTime = Math.min(pendingSeekTime, Math.max(0, (audio.duration || 0) - 1));
      } catch (e) {}
      pendingSeekTime = null;
    }
    audio.playbackRate = SPEEDS[speedIdx];
    updateUI();
  });

  audio.addEventListener("timeupdate", () => {
    updateUI();
    saveState(false);
  });

  audio.addEventListener("play", () => {
    updateUI();
    updateMediaSession();
  });

  audio.addEventListener("pause", () => {
    updateUI();
    updateMediaSession();
    saveState(true);
  });

  audio.addEventListener("ended", () => {
    // Seamless radio loop ch1 -> ch8 -> ch1
    loadChapter(chIdx + 1, 0, true);
  });

  // MediaSession action handlers (iPhone Lock Screen & AirPods)
  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", () => { audio.play().catch(() => {}); });
      navigator.mediaSession.setActionHandler("pause", () => { audio.pause(); });
      navigator.mediaSession.setActionHandler("previoustrack", () => { loadChapter(chIdx - 1, 0, true); });
      navigator.mediaSession.setActionHandler("nexttrack", () => { loadChapter(chIdx + 1, 0, true); });
      navigator.mediaSession.setActionHandler("seekbackward", (d) => { seekGlobal(globalTime() - (d.seekOffset || 15)); });
      navigator.mediaSession.setActionHandler("seekforward", (d) => { seekGlobal(globalTime() + (d.seekOffset || 15)); });
    } catch (e) {}
  }

  // Initial setup
  loadState();
  seekEl.max = String(totalDur);
  cardDuration.textContent = Math.round(totalDur / 60) + " min";
  speedBtn.textContent = "Vitesse · " + SPEEDS[speedIdx].toFixed(1).replace(".", ",") + "×";
  subToggleBtn.classList.toggle("on", showSubtitles);
  subWrap.classList.toggle("hidden", !showSubtitles);
  loadChapter(chIdx, pendingSeekTime || 0, false);
})();
