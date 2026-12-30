/* 배경 소리: 음원 파일 없이 기기에서 바로 만들어 낸다(Web Audio).
   그릇을 살짝 두드린 듯한 맑은 울림이 다섯 음(레·미·솔·라·시) 안에서 천천히 이어진다.
   [data-music] 단추를 누르면 켜지고 다시 누르면 꺼진다. 브라우저 규칙상 누르기 전에는 소리가 나지 않는다. */
(function () {
  "use strict";
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, wet = null, on = false, timer = 0, idx = 5, droneOn = false;
  var VOL = 0.5;
  // 레 장조 5음 — 낮은 라부터 높은 레까지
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
    master.connect(lp); lp.connect(ctx.destination);
    var conv = ctx.createConvolver(); conv.buffer = impulse(4.5);
    wet = ctx.createGain(); wet.gain.value = 0.55;
    wet.connect(conv); conv.connect(master);
  }

  function drone() {                            // 아주 낮게 깔리는 숨 같은 바탕
    if (droneOn) return; droneOn = true;
    [[146.83, 0.030, 0.050], [220.00, 0.018, 0.037], [293.66, 0.010, 0.029]].forEach(function (v) {
      var o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.type = "sine"; o.frequency.value = v[0]; g.gain.value = v[1];
      l.frequency.value = v[2]; lg.gain.value = v[1] * 0.7;      // 천천히 들고 나는 숨
      l.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(master); g.connect(wet);
      o.start(); l.start();
    });
  }

  function bell(f, t, vel) {                    // 맑은 울림 한 번
    var out = ctx.createGain(), dur = 5.5 + Math.random() * 2;
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(vel, t + 0.03);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    out.connect(master); out.connect(wet);
    // 바탕음 + 위 울림 둘(도자기 울림처럼 살짝 어긋난 배음은 빨리 사라진다)
    [[1, 1, dur], [2.0, 0.22, dur * 0.45], [3.01, 0.08, dur * 0.2]].forEach(function (p) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f * p[0];
      g.gain.setValueAtTime(p[1], t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p[2]);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + dur + 0.1);
    });
  }

  function next() {
    if (!on) return;
    var t = ctx.currentTime + 0.08;
    // 가까운 음으로 천천히 걷다가 가끔 멀리 뛴다
    var step = [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)];
    if (Math.random() < 0.12) step *= 2;
    idx = Math.max(0, Math.min(NOTES.length - 1, idx + step));
    if (idx < 2 && Math.random() < 0.6) idx += 2;
    if (idx > 10 && Math.random() < 0.6) idx -= 2;
    var vel = 0.10 + Math.random() * 0.07;
    bell(NOTES[idx], t, vel);
    var r = Math.random();
    if (r < 0.28 && idx + 2 < NOTES.length) bell(NOTES[idx + 2], t + 0.32 + Math.random() * 0.2, vel * 0.6);   // 뒤따르는 한 음
    else if (r < 0.40 && idx - 3 >= 0) bell(NOTES[idx - 3], t, vel * 0.5);                                     // 함께 울리는 낮은 음
    var gap = 2200 + Math.random() * 2600;
    if (Math.random() < 0.15) gap += 2500;      // 가끔 길게 쉰다
    timer = setTimeout(next, gap);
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
    if (!ctx) build();
    ctx.resume();
    on = true; drone();
    var t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(VOL, t + 2.5);
    clearTimeout(timer); timer = setTimeout(next, 500);
    paint();
  }

  function stop() {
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
    if (b) { on ? stop() : start(); }
  });
  // 화면을 떠나면 멈추고, 돌아오면 켜 둔 경우에만 잇는다
  document.addEventListener("visibilitychange", function () {
    if (!ctx || !on) return;
    if (document.hidden) { clearTimeout(timer); ctx.suspend(); }
    else { ctx.resume(); clearTimeout(timer); timer = setTimeout(next, 600); }
  });
  if (!AC) document.documentElement.classList.add("no-music");
  window.MUSIC = { start: start, stop: stop, isOn: function () { return on; } };
  paint();
})();
