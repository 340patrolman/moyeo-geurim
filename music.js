/* 배경 소리: 음원 파일 없이 기기에서 바로 만들어 낸다(Web Audio).
   화면 연출이 소리를 부른다 — 연출이 시작될 때 그 길이에 맞춰 울림을 짜 넣는다(MUSIC.cue).
     꽃 붙이기 = 조각이 아래에서 위로 붙는 동안 차례로 올라가는 맑은 울림
     색 입히기 = 낮은 음이 천천히 차오르는 소리      빛 들이기 = 왼쪽에서 오른쪽으로 지나가는 소리
     조각 모으기 = 흩어진 음이 한 음으로 모이는 소리  물러날 때 = 여운이 남는 화음
   연출이 없을 때는 낮은 바탕음 위에 드문드문 한 음씩만 울린다.
   화면을 처음 누를 때 저절로 켜지고, [data-music] 단추로 끄고 켠다(끈 기기는 다음에도 꺼진 채). 브라우저 규칙상 누르기 전에는 소리가 나지 않는다. */
(function () {
  "use strict";
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, wet = null, on = false, timer = 0, idx = 5, droneOn = false, lastCue = -99;
  var VOL = 0.9, armed = true;
  try { if (localStorage.getItem("dorok-music") === "off") armed = false; } catch (x) {}
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) armed = false;
  // 다섯 음(레·미·솔·라·시) — 낮은 라부터 높은 레까지
  var NOTES = [220.00, 246.94, 293.66, 329.63, 392.00, 440.00, 493.88, 587.33, 659.26, 783.99, 880.00, 987.77, 1174.66];

  function impulse(sec) {                       // 넓은 방의 울림
    var n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
    }
    return b;
  }

  function build() {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 5200;
    var comp = ctx.createDynamicsCompressor();   // 여러 울림이 겹쳐도 깨지지 않게
    comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.01; comp.release.value = 0.4;
    master.connect(lp); lp.connect(comp); comp.connect(ctx.destination);
    var conv = ctx.createConvolver(); conv.buffer = impulse(4.5);
    wet = ctx.createGain(); wet.gain.value = 0.55;
    wet.connect(conv); conv.connect(master);
  }

  function out(pan0, pan1, t, d) {              // 좌우 자리를 가진 출구(지원하지 않는 기기는 가운데)
    var g = ctx.createGain();
    if (ctx.createStereoPanner && (pan0 || pan1)) {
      var p = ctx.createStereoPanner();
      p.pan.setValueAtTime(pan0 || 0, t);
      if (pan1 !== undefined && pan1 !== pan0) p.pan.linearRampToValueAtTime(pan1, t + d);
      g.connect(p); p.connect(master); p.connect(wet);
    } else { g.connect(master); g.connect(wet); }
    return g;
  }

  function drone() {                            // 아주 낮게 깔리는 숨 같은 바탕
    if (droneOn) return; droneOn = true;
    [[146.83, 0.040, 0.050], [293.66, 0.030, 0.037], [440.00, 0.012, 0.029]].forEach(function (v) {
      var o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.type = "sine"; o.frequency.value = v[0]; g.gain.value = v[1];
      l.frequency.value = v[2]; lg.gain.value = v[1] * 0.7;      // 천천히 들고 나는 숨
      l.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(master); g.connect(wet);
      o.start(); l.start();
    });
  }

  function bell(f, t, vel, pan) {               // 맑은 울림 한 번
    var dur = 5.5 + Math.random() * 2, o0 = out(pan || 0, pan || 0, t, dur);
    o0.gain.setValueAtTime(0.0001, t);
    o0.gain.exponentialRampToValueAtTime(vel, t + 0.03);
    o0.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // 바탕음 + 위 울림 둘(도자기 울림처럼 살짝 어긋난 배음은 빨리 사라진다)
    [[1, 1, dur], [2.0, 0.22, dur * 0.45], [3.01, 0.08, dur * 0.2]].forEach(function (p) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f * p[0];
      g.gain.setValueAtTime(p[1], t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p[2]);
      o.connect(g); g.connect(o0);
      o.start(t); o.stop(t + dur + 0.1);
    });
  }

  // 길게 깔리는 소리: 천천히 차올랐다가 여운을 남기며 사라진다. 낮은 음은 작은 스피커에서도 들리게 삼각파를 쓴다.
  function pad(freqs, t, d, peak, pan0, pan1, open) {
    var o0 = out(pan0, pan1, t, d), f = ctx.createBiquadFilter(), tail = Math.max(2.2, d * 0.5);
    f.type = "lowpass"; f.Q.value = 0.6;
    f.frequency.setValueAtTime(open ? 320 : 900, t);
    f.frequency.linearRampToValueAtTime(open ? 2400 : 1500, t + d);   // open = 색이 차오르듯 점점 밝아진다
    f.connect(o0);
    o0.gain.setValueAtTime(0.0001, t);
    o0.gain.linearRampToValueAtTime(peak, t + d * 0.6);
    o0.gain.linearRampToValueAtTime(peak * 0.8, t + d);
    o0.gain.exponentialRampToValueAtTime(0.0001, t + d + tail);
    freqs.forEach(function (fr, i) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = fr < 260 ? "triangle" : "sine"; o.frequency.value = fr; o.detune.value = (i % 2 ? 5 : -5);
      g.gain.value = 1 / freqs.length;
      o.connect(g); g.connect(f);
      o.start(t); o.stop(t + d + tail + 0.1);
    });
  }

  function chord(t, vel) {                      // 여운: 레·라·미가 차례로 겹친다
    bell(146.83, t, vel * 0.9); bell(293.66, t + 0.02, vel); bell(440.00, t + 0.16, vel * 0.75); bell(659.26, t + 0.34, vel * 0.55);
  }

  /* 화면 연출에 맞춘 소리. name = bloom | glaze | light | shards | settle | turn | fly, ms = 연출 길이 */
  function cue(name, ms) {
    if (!on || !ctx || ctx.state !== "running") return;
    var now = ctx.currentTime, t = now + 0.06, d = Math.max(1.2, (ms || 4000) / 1000), k, n;
    if (name !== "settle" && now - lastCue < 1.4) return;      // 여러 사진이 한꺼번에 시작해도 소리는 하나만
    if (name !== "settle" && name !== "turn") lastCue = now;
    if (name === "bloom") {
      // 조각이 아래에서 위로 붙는다 → 낮은 음에서 높은 음으로, 붙는 박자에 맞춰
      n = Math.max(6, Math.min(16, Math.round(d / 0.42)));
      var at = 2;
      pad([146.83, 220.00], t, d, 0.05, 0, 0, false);
      for (k = 0; k < n; k++) {
        at = Math.max(1, Math.min(NOTES.length - 1, Math.round(2 + (k / (n - 1)) * 9 + (Math.random() * 2 - 1))));
        bell(NOTES[at], t + d * 0.92 * Math.pow(k / n, 0.9) + Math.random() * 0.05, 0.13 + Math.random() * 0.08, (k % 2 ? 0.35 : -0.35));
      }
      // 다 붙은 뒤 왼쪽에서 오른쪽으로 지나가는 자개 빛
      for (k = 0; k < 4; k++) bell(NOTES[[7, 9, 10, 12][k]], t + d + k * 0.11, 0.09, -0.6 + k * 0.4);
    } else if (name === "glaze") {
      pad([146.83, 220.00, 293.66], t, d, 0.16, 0, 0, true);
      bell(440.00, t + d * 0.45, 0.12); bell(587.33, t + d * 0.96, 0.16);
    } else if (name === "light") {
      pad([146.83, 293.66], t, d, 0.10, 0, 0, false);
      pad([440.00, 659.26], t, d, 0.08, -0.85, 0.85, true);     // 빛이 왼쪽에서 오른쪽으로
      bell(880.00, t + d * 0.3, 0.09, -0.4); bell(987.77, t + d * 0.62, 0.09, 0.3); bell(587.33, t + d * 0.95, 0.14, 0.6);
    } else if (name === "shards") {
      // 흩어진 음이 점점 가운데로, 점점 한 음으로 모인다
      n = 11;
      for (k = 0; k < n; k++) {
        var spread = 1 - k / (n - 1), ni = Math.round(7 + (Math.random() * 2 - 1) * 5 * spread);
        bell(NOTES[Math.max(0, Math.min(NOTES.length - 1, ni))], t + d * 0.9 * Math.pow(k / (n - 1), 0.75), 0.11 + 0.08 * (1 - spread), (Math.random() * 2 - 1) * 0.8 * spread);
      }
      pad([146.83, 220.00], t + d * 0.5, d * 0.5, 0.10, 0, 0, false);
      bell(293.66, t + d * 0.95, 0.2);
    } else if (name === "settle") {
      chord(t, 0.2);
    } else if (name === "turn") {
      pad([146.83, 220.00], t, 0.9, 0.09, 0, 0, false);
    } else if (name === "fly") {
      // 찻자리를 거닐 때: 조명을 따라 낮은 소리가 왼쪽에서 오른쪽으로 길게 지나간다
      var root = [146.83, 196.00, 220.00, 164.81][Math.floor(Math.random() * 4)];
      pad([root, root * 1.5], t, d * 0.8, 0.12, -0.8, 0.8, true);
      bell(root * 4, t + d * 0.25, 0.08, -0.3); bell(root * 3, t + d * 0.55, 0.08, 0.3);
    }
  }

  function next() {                             // 연출이 없을 때만 드문드문 한 음
    if (!on) return;
    var now = ctx.currentTime;
    if (now - lastCue > 9) {
      var step = [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)];
      idx = Math.max(2, Math.min(10, idx + step));
      bell(NOTES[idx], now + 0.08, 0.10 + Math.random() * 0.06);
    }
    timer = setTimeout(next, 4200 + Math.random() * 3800);
  }

  function paint() {
    var bs = document.querySelectorAll("[data-music]");
    for (var i = 0; i < bs.length; i++) {
      bs[i].setAttribute("aria-pressed", on ? "true" : "false");
      bs[i].classList.toggle("on", on);
      bs[i].title = on ? "소리 끄기" : "소리 켜기";
    }
  }

  function start() {
    if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}   // 아이폰 무음 스위치에서도 들리게
    if (!ctx) build();
    ctx.resume();
    on = true; drone();
    var t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(VOL, t + 1.5);
    clearTimeout(timer); timer = setTimeout(next, 2500);
    try { sessionStorage.setItem("dorok-music-live", "1"); } catch (x) {}
    paint();
  }

  function stop() {
    try { sessionStorage.removeItem("dorok-music-live"); } catch (x) {}
    on = false; clearTimeout(timer);
    if (ctx) {
      var t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0, t + 1.2);
      setTimeout(function () { if (!on && ctx) ctx.suspend(); }, 1500);
    }
    paint();
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-music]");
    if (b) { on ? stop() : start(); armed = false; try { localStorage.setItem("dorok-music", on ? "on" : "off"); } catch (x) {} return; }
    // 화면을 처음 누를 때 저절로 켠다(전에 꺼 둔 기기는 켜지 않는다). 브라우저는 누르기 전의 소리를 막는다.
    if (armed) { armed = false; start(); }
  }, true);
  // 누르기뿐 아니라 손을 대거나 떼는 어떤 동작에서도 바로 켠다
  ["pointerup", "touchend", "keydown"].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (!armed || (e.target.closest && e.target.closest("[data-music]"))) return;
      armed = false; start();
    }, true);
  });
  // 화면을 떠나면 멈추고, 돌아오면 켜 둔 경우에만 잇는다
  document.addEventListener("visibilitychange", function () {
    if (!ctx || !on) return;
    if (document.hidden) { clearTimeout(timer); ctx.suspend(); }
    else { ctx.resume(); clearTimeout(timer); timer = setTimeout(next, 1500); }
  });
  if (!AC) document.documentElement.classList.add("no-music");
  // 자동 보기가 다음 느낌으로 넘어가 화면이 새로 열려도 켜져 있던 소리는 잇는다(브라우저가 막으면 다음에 누를 때 켠다)
  try {
    // 소리는 켜진 것이 기본: 열자마자 켜 본다. 브라우저가 허락하는 경우(홈 화면에 설치한 앱, 컴퓨터에서 자주 본 경우 등)에는 바로 나고,
    // 막는 경우에는 화면에 손이 닿는 첫 순간에 켠다.
    if (AC && armed) {
      start(); armed = false;
      setTimeout(function () { if (ctx && ctx.state !== "running") { on = false; clearTimeout(timer); armed = true; paint(); } }, 600);
    }
  } catch (x) {}
  // 아직 소리가 꺼져 있으면 잠깐 알려 준다: 한 번 누르면 켜진다
  function hint() {
    if (!AC || !armed || on || !document.body || !document.querySelector("[data-music]")) return;
    var h = document.createElement("div");
    h.textContent = "화면에 손을 대면 소리가 함께 흐릅니다 ♪";
    h.setAttribute("role", "status");
    h.style.cssText = "position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:60;padding:9px 16px;border-radius:999px;background:rgba(20,22,25,.86);color:#f4f2ec;font-size:13px;white-space:nowrap;pointer-events:none;transition:opacity .8s";
    document.body.appendChild(h);
    var gone = function () { h.style.opacity = "0"; setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, 900); };
    setTimeout(gone, 9000); document.addEventListener("click", gone, true);
  }
  setTimeout(hint, 900);
  window.MUSIC = { start: start, stop: stop, cue: cue, isOn: function () { return on; } };
  paint();
})();
