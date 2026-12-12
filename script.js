(() => {
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  const canvas = document.getElementById("signal-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const filterBtn = document.getElementById("toggle-filter");
  const pulseBtn = document.getElementById("trigger-pulse");
  const modeReadout = document.getElementById("scope-mode-readout");
  const snrReadout = document.getElementById("scope-snr-readout");
  const feedRows = Array.from(document.querySelectorAll("[data-signal-row]"));

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let isolateSignal = true;
  let phase = 0;
  let pulsePosition = 0.44;
  let pulseStrength = 1.0;
  let activeRow = 0;
  let lastFrame = performance.now();

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function highlightFeedRow(index) {
    feedRows.forEach((row, idx) => {
      const isTarget = idx === index;
      row.classList.toggle("is-highlighted", isTarget);
      const tag = row.querySelector(".feed-tag");
      if (tag) {
        tag.classList.toggle("tag-teal", isTarget);
        tag.textContent = isTarget ? "DETECTED" : idx === 1 ? "MONITORING" : "TRACKED";
      }
    });
  }

  // Damped oscilloscope transient matching the Faint Signal Labs emblem geometry
  function oscilloscopeImpulse(xNorm, centerNorm, amplitude) {
    const dx = (xNorm - centerNorm) * 16.5;
    if (Math.abs(dx) > 4.2) return 0;
    // Sharp upward primary spike -> sharp downward undershoot -> damped secondary wave
    const primary = Math.exp(-Math.pow((dx + 0.55) / 0.42, 2)) * 1.0;
    const undershoot = -Math.exp(-Math.pow((dx - 0.35) / 0.38, 2)) * 0.78;
    const rebound = Math.exp(-Math.pow((dx - 1.22) / 0.44, 2)) * 0.42;
    const tailDip = -Math.exp(-Math.pow((dx - 2.02) / 0.42, 2)) * 0.16;
    return (primary + undershoot + rebound + tailDip) * amplitude;
  }

  function drawFrame(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;

    if (!prefersReducedMotion) {
      phase += dt * 1.15;
      pulseStrength = Math.max(0.92, pulseStrength - dt * 0.45);
    }

    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (!w || !h) return;

    ctx.clearRect(0, 0, w, h);

    // Subtle oscilloscope reticle grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.07)";
    ctx.lineWidth = 1;
    const cols = 8;
    const rows = 4;
    for (let i = 1; i < cols; i++) {
      const x = (w / cols) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let j = 1; j < rows; j++) {
      const y = (h / rows) * j;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const midY = h * 0.54;

    // Background wave strata echoing the Concept-6 brand emblem
    const strataLayers = [
      { offset: 34, amp: 8, freq: 2.1, speed: 0.4, color: "rgba(35, 48, 65, 0.65)", width: 1.5 },
      { offset: 14, amp: 9, freq: 2.3, speed: 0.55, color: "rgba(52, 71, 94, 0.75)", width: 1.7 },
      { offset: -8, amp: 10, freq: 2.5, speed: 0.7, color: "rgba(76, 101, 130, 0.75)", width: 1.8 },
      { offset: -32, amp: 11, freq: 2.2, speed: 0.85, color: isolateSignal ? "rgba(45, 212, 191, 0.34)" : "rgba(45, 212, 191, 0.16)", width: 2.0 },
    ];

    strataLayers.forEach((layer, idx) => {
      ctx.beginPath();
      ctx.strokeStyle = layer.color;
      ctx.lineWidth = layer.width;
      const noiseScale = isolateSignal ? 0.55 : 1.45;
      for (let x = 0; x <= w; x += 3) {
        const xn = x / w;
        const wave =
          Math.sin(xn * Math.PI * layer.freq + phase * layer.speed + idx * 0.6) * layer.amp * noiseScale +
          Math.sin(xn * Math.PI * 7.5 - phase * 1.4 + idx) * (isolateSignal ? 1.2 : 5.5);
        const y = midY + layer.offset + wave;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    // Foreground true oscilloscope spike trace with clean obsidian knockout halo
    const tracePoints = [];
    const peakAmp = isolateSignal ? h * 0.31 * pulseStrength : h * 0.12;
    for (let x = 0; x <= w; x += 2) {
      const xn = x / w;
      const baseJitter = isolateSignal
        ? Math.sin(xn * 28 + phase * 2.2) * 0.8
        : Math.sin(xn * 36 + phase * 3.8) * 7.5 + Math.cos(xn * 62 - phase * 5.2) * 4.2;
      const spike = oscilloscopeImpulse(xn, pulsePosition, peakAmp);
      const y = midY - spike + baseJitter;
      tracePoints.push([x, y]);
    }

    // Obsidian knockout cutout behind trace (matches logo aesthetic)
    ctx.beginPath();
    ctx.strokeStyle = "#07090f";
    ctx.lineWidth = 8.5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    tracePoints.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    // Subtle teal glow under trace when isolated
    if (isolateSignal) {
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = "rgba(45, 212, 191, 0.32)";
      ctx.lineWidth = 5;
      ctx.lineJoin = "round";
      tracePoints.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      ctx.restore();
    }

    // Crisp pure-white main oscilloscope trace
    ctx.beginPath();
    ctx.strokeStyle = isolateSignal ? "#f8fafc" : "rgba(226, 232, 240, 0.72)";
    ctx.lineWidth = 2.6;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    tracePoints.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    if (!prefersReducedMotion) {
      requestAnimationFrame(drawFrame);
    }
  }

  function triggerImpulse() {
    pulseStrength = 1.24;
    pulsePosition = 0.36 + Math.random() * 0.24;
    activeRow = (activeRow + 1) % Math.max(feedRows.length, 1);
    highlightFeedRow(activeRow);

    if (snrReadout) {
      const snr = isolateSignal ? (14.2 + Math.random() * 2.1).toFixed(1) : (2.1 + Math.random() * 1.4).toFixed(1);
      snrReadout.textContent = `SNR +${snr} dB`;
    }

    if (prefersReducedMotion) {
      drawFrame(performance.now());
    }
  }

  if (filterBtn) {
    filterBtn.addEventListener("click", () => {
      isolateSignal = !isolateSignal;
      filterBtn.classList.toggle("is-active", isolateSignal);
      filterBtn.setAttribute("aria-pressed", String(isolateSignal));
      const label = filterBtn.querySelector(".toggle-label");
      if (label) {
        label.textContent = isolateSignal ? "Isolate Signal" : "Raw Noise";
      }
      if (modeReadout) {
        modeReadout.textContent = isolateSignal ? "FILTER: LOCKED" : "FILTER: BYPASSED";
      }
      if (snrReadout) {
        snrReadout.textContent = isolateSignal ? "SNR +14.8 dB" : "SNR +2.6 dB";
      }
      if (prefersReducedMotion) {
        drawFrame(performance.now());
      }
    });
  }

  if (pulseBtn) {
    pulseBtn.addEventListener("click", triggerImpulse);
  }

  resizeCanvas();
  window.addEventListener("resize", () => {
    resizeCanvas();
    if (prefersReducedMotion) drawFrame(performance.now());
  });

  drawFrame(performance.now());
})();
