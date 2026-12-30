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
  window.FEEL = {t:t, names:NAMES, withFeel:withFeel};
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
