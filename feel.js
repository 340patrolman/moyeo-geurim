/* 느낌 고르기: 주소의 ?t= 값을 읽어 html 에 표시하고, 쪽 사이를 옮겨도 같은 느낌이 이어지게 한다. */
(function(){
  var NAMES = {mosaic:"모자이크", color:"색감", texture:"질감"};
  var t = new URLSearchParams(location.search).get("t");
  if(!NAMES[t]) t = "mosaic";
  document.documentElement.setAttribute("data-t", t);
  function withFeel(href, feel){
    var u = new URL(href, location.href);
    u.searchParams.set("t", feel);
    return u.toString();
  }
  /* 보는 느낌 설정(이 기기에 저장): speed = 화면이 바뀌는 빠르기, zoom = 다가가는 정도, tilt = 거닐 때 기울기,
     pearl = 자개 반짝임, lay = 자개가 붙는 빠르기. 모두 1 이 처음 값. */
  var DEF = {speed:1, zoom:1, tilt:1, pearl:1, lay:1}, set = {}, KEY = "dorok-set";
  function read(){
    var k, saved = {};
    try{ saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; }catch(e){}
    for(k in DEF){ var v = +saved[k]; set[k] = (isFinite(v) && v >= 0 && v <= 3 && saved[k] != null) ? v : DEF[k]; }
    if(set.speed < .3) set.speed = .3; if(set.lay < .3) set.lay = .3;
  }
  read();
  window.addEventListener("storage", function(e){ if(e.key === KEY) read(); });   // 끼워 넣은 쪽(찻자리 거닐기)에도 바로 전해진다
  window.FEEL = {t:t, names:NAMES, withFeel:withFeel, set:set, def:DEF,
    save:function(){ try{ localStorage.setItem(KEY, JSON.stringify(set)); }catch(e){} }};
  document.addEventListener("DOMContentLoaded", function(){
    document.querySelectorAll("a[data-keep]").forEach(function(a){ a.href = withFeel(a.getAttribute("href"), t); });
    var nav = document.querySelector(".feel");
    if(!nav) return;
    Object.keys(NAMES).forEach(function(k){
      var a = document.createElement("a");
      a.href = withFeel(location.href, k);
      a.textContent = NAMES[k];
      if(k === t) a.setAttribute("aria-current", "true");
      nav.appendChild(a);
    });
  });
})();
