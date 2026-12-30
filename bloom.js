/* 꽃 붙이기: 그릇은 그대로 두고, 그 위의 꽃·잎 색면 조각만 하나씩 붙어 꽃과 식물이 완성된다.
   사진마다 「꽃이 있는 자리」(가로 %, 세로 %, 폭 %, 높이 %, 'e' 면 타원)를 적어 두고,
   그 안에서 유약 바탕과 다른 색의 화소를 조각으로 골라낸다. 조각을 지운 자리는 둘레의 유약 빛으로 메운다. */
(function(){
  var REGIONS = {
    "saffron-cups.jpg":    [[19,43,14,23],[44,59,15,27],[65,34,18,42]],
    "wild-rose-print.jpg": [[24,29,23,33],[62,62,27,26]],
    "narcissus-print.jpg": [[21,58,30,17],[72,31,18,35]],
    "iris.jpg":            [[31,36,16,17],[58,34,11,11],[42,49,17,11]],
    "saffron-two.jpg":     [[12,50,19,10,"e"],[33,61,20,9,"e"],[59,33,15,19,"e"],[59,64,20,17]],
    "white-narcissus.jpg": [[18,22,65,60,"e"]]
  };
  function key(img){ var s = (img.currentSrc || img.src || "").split("?")[0]; return s.slice(s.lastIndexOf("/")+1); }
  function has(img){ return !!REGIONS[key(img)]; }
  function rng(seed){ return function(){ return (seed=(seed*1664525+1013904223)>>>0)/4294967296; }; }

  function analyze(img, W, H, regs){
    var full = document.createElement("canvas"); full.width = W; full.height = H;
    var fx = full.getContext("2d", {willReadFrequently:true}); fx.drawImage(img, 0, 0, W, H);
    var pieces = [], rand = rng(W*31+H);
    regs.forEach(function(r){
      var x0 = Math.round(r[0]/100*W), y0 = Math.round(r[1]/100*H), w = Math.round(r[2]/100*W), h = Math.round(r[3]/100*H), ell = r[4]==="e";
      if(w<8 || h<8) return;
      var id = fx.getImageData(x0, y0, w, h), d = id.data, n = w*h, inside = new Uint8Array(n), i, x, y;
      for(y=0;y<h;y++) for(x=0;x<w;x++){ var ex=(x+.5)/w*2-1, ey=(y+.5)/h*2-1; inside[y*w+x] = (!ell || ex*ex+ey*ey<=1) ? 1 : 0; }
      /* 바탕 유약 빛 = 가운데값 */
      var R=[],G=[],B=[];
      for(i=0;i<n;i+=3) if(inside[i]){ R.push(d[i*4]); G.push(d[i*4+1]); B.push(d[i*4+2]); }
      function med(a){ a.sort(function(p,q){return p-q;}); return a[a.length>>1]||0; }
      var br=med(R), bg=med(G), bb=med(B), bsum=br+bg+bb+1, blum=(.299*br+.587*bg+.114*bb)/255;
      var bmx=Math.max(br,bg,bb), bsat = bmx ? (bmx-Math.min(br,bg,bb))/bmx : 0;
      var type = blum<.27 ? "dark" : (blum>.72 && bsat<.16) ? "light" : "glaze";
      /* 화소마다: 0 = 바탕, 1 = 검은 윤곽선, 2~ = 색 조각(색상·밝기 묶음) */
      var cls = new Uint8Array(n), bk = new Uint8Array(n), nosrc = new Uint8Array(n);
      for(i=0;i<n;i++){
        if(!inside[i]) continue;
        var pr=d[i*4], pg=d[i*4+1], pb=d[i*4+2], mx=Math.max(pr,pg,pb), mn=Math.min(pr,pg,pb);
        var sat = mx ? (mx-mn)/mx : 0, lum=(.299*pr+.587*pg+.114*pb)/255, piece=false, line=false;
        if(type==="dark"){ piece = (sat>.16 && mx>58) || lum>.5; bk[i] = (sat<.14 && lum>.5) ? 1 : 0;   /* bk = 흰 배경·그림자·비친 빛처럼 색 없는 밝은 화소 */ }
        else if(type==="light"){ line = lum<.38; piece = line || (sat>.17 && lum<.93); }
        else {
          var sum=pr+pg+pb+1, dc=Math.abs(pr/sum-br/bsum)+Math.abs(pg/sum-bg/bsum)+Math.abs(pb/sum-bb/bsum);
          /* 색 유약 그릇: 검은 윤곽선과 잎은 그릇에 남기고, 흰·노랑·보라 꽃잎만 조각으로 뗀다 */
          if(lum<blum*.55) nosrc[i]=1;
          piece = (sat<.2 && lum>.8) || (pr>pb+8 && lum>.5) || (sat>.12 && (pr-pg)>(br-bg)+62 && lum>.4);
        }
        if(!piece) continue;
        if(line){ cls[i]=1; continue; }
        var hb = 6;
        if(sat>=.14){ var dl=mx-mn, hh = mx===pr ? ((pg-pb)/dl+6)%6 : mx===pg ? (pb-pr)/dl+2 : (pr-pg)/dl+4; hb = Math.floor(hh)%6; }
        cls[i] = type==="dark" ? 2 : 2 + hb*3 + (lum<.45?0:lum<.72?1:2);
      }
      /* 검은 그릇: 자리 가장자리에 닿은 덩어리는 흰 배경이 새어 든 것이니 버린다 */
      var stack = [], q;
      if(type==="dark"){
        for(x=0;x<w;x++){ stack.push(x, (h-1)*w+x); }
        for(y=0;y<h;y++){ stack.push(y*w, y*w+w-1); }
        while(stack.length){ q=stack.pop(); if(!cls[q] || !bk[q]) continue; cls[q]=0; var qx=q%w;
          if(qx>0) stack.push(q-1); if(qx<w-1) stack.push(q+1); if(q>=w) stack.push(q-w); if(q<n-w) stack.push(q+w); }
      }
      /* 같은 묶음끼리 이어진 덩어리 = 조각 하나 */
      var lab = new Int32Array(n), comps = [null], c, id2 = 0;
      for(i=0;i<n;i++){
        if(cls[i]<2 || lab[i]) continue;
        c = {n:0, x1:w, y1:h, x2:0, y2:0, sx:0, sy:0}; id2++; lab[i]=id2; stack=[i];
        while(stack.length){ q=stack.pop(); var cx=q%w, cy=(q-cx)/w; c.n++; c.sx+=cx; c.sy+=cy;
          if(cx<c.x1)c.x1=cx; if(cx>c.x2)c.x2=cx; if(cy<c.y1)c.y1=cy; if(cy>c.y2)c.y2=cy;
          if(cx>0 && !lab[q-1] && cls[q-1]===cls[q]){ lab[q-1]=id2; stack.push(q-1); }
          if(cx<w-1 && !lab[q+1] && cls[q+1]===cls[q]){ lab[q+1]=id2; stack.push(q+1); }
          if(cy>0 && !lab[q-w] && cls[q-w]===cls[q]){ lab[q-w]=id2; stack.push(q-w); }
          if(cy<h-1 && !lab[q+w] && cls[q+w]===cls[q]){ lab[q+w]=id2; stack.push(q+w); } }
        comps.push(c);
      }
      /* 검은 그릇: 곧게 선 가는 줄(전·굽에 비친 빛)은 꽃이 아니니 뺀다 */
      if(type==="dark") for(i=1;i<comps.length;i++){ c=comps[i]; var cw2=c.x2-c.x1+1, ch2=c.y2-c.y1+1;
        if(Math.max(cw2,ch2) > 7*Math.min(cw2,ch2) && Math.max(cw2,ch2) > Math.max(w,h)*.12){ c.n=0;
          for(y=c.y1;y<=c.y2;y++) for(x=c.x1;x<=c.x2;x++) if(lab[y*w+x]===i){ lab[y*w+x]=0; cls[y*w+x]=0; } } }
      var minArea = Math.max(6, n*.00012), big = [];
      for(i=1;i<comps.length;i++) if(comps[i].n>=minArea) big.push(i);
      big.sort(function(a,b){ return comps[b].n-comps[a].n; });
      var keep = {}; big.slice(0,220).forEach(function(j){ keep[j]=1; });
      /* 지울 자리 = 조각 + 둘레 2화소 */
      var mask = new Uint8Array(n), any=false;
      for(i=0;i<n;i++) if(cls[i]){ mask[i]=1; any=true; }
      if(!any) return;
      for(var pass=0;pass<3;pass++){ var m2 = mask.slice();
        for(y=1;y<h-1;y++) for(x=1;x<w-1;x++){ i=y*w+x; if(!mask[i] && (mask[i-1]||mask[i+1]||mask[i-w]||mask[i+w])) m2[i]=1; }
        mask = m2; }
      /* 작게 줄여 둘레 빛을 안으로 번지게 한 뒤(유약의 명암이 이어진다) 다시 키워 메운다 */
      var s = Math.min(1, 150/Math.max(w,h)), lw=Math.max(4,Math.round(w*s)), lh=Math.max(4,Math.round(h*s)), ln=lw*lh;
      var lm=new Uint8Array(ln), lr=new Float32Array(ln), lg=new Float32Array(ln), lb=new Float32Array(ln), cnt=new Float32Array(ln);
      for(y=0;y<h;y++) for(x=0;x<w;x++){ i=y*w+x; var li=Math.min(lh-1,Math.floor(y*s))*lw+Math.min(lw-1,Math.floor(x*s));
        if(mask[i]) lm[li]=1; else if(!nosrc[i]) { lr[li]+=d[i*4]; lg[li]+=d[i*4+1]; lb[li]+=d[i*4+2]; cnt[li]++; } }
      for(i=0;i<ln;i++){ if(lm[i] || !cnt[i]){ lm[i]=1; lr[i]=br; lg[i]=bg; lb[i]=bb; } else { lr[i]/=cnt[i]; lg[i]/=cnt[i]; lb[i]/=cnt[i]; } }
      for(var it=0;it<90;it++) for(y=0;y<lh;y++) for(x=0;x<lw;x++){ i=y*lw+x; if(!lm[i]) continue;
        var a=i-(x>0), b2=i+(x<lw-1), u=i-(y>0?lw:0), v=i+(y<lh-1?lw:0);
        lr[i]=(lr[a]+lr[b2]+lr[u]+lr[v])/4; lg[i]=(lg[a]+lg[b2]+lg[u]+lg[v])/4; lb[i]=(lb[a]+lb[b2]+lb[u]+lb[v])/4; }
      var lc=document.createElement("canvas"); lc.width=lw; lc.height=lh; var lx=lc.getContext("2d"), lid=lx.createImageData(lw,lh);
      for(i=0;i<ln;i++){ lid.data[i*4]=lr[i]; lid.data[i*4+1]=lg[i]; lid.data[i*4+2]=lb[i]; lid.data[i*4+3]=255; }
      lx.putImageData(lid,0,0);
      var uc=document.createElement("canvas"); uc.width=w; uc.height=h; var ux=uc.getContext("2d",{willReadFrequently:true});
      ux.imageSmoothingEnabled=true; ux.imageSmoothingQuality="high"; ux.drawImage(lc,0,0,w,h);
      var ud=ux.getImageData(0,0,w,h).data, bare=fx.createImageData(w,h), o=bare.data;
      for(i=0;i<n;i++){ var src = mask[i] ? ud : d; o[i*4]=src[i*4]; o[i*4+1]=src[i*4+1]; o[i*4+2]=src[i*4+2]; o[i*4+3]=255; }
      /* 조각 그림 만들기 */
      function sprite(test, bx1, by1, bx2, by2){
        var sw=bx2-bx1+1, sh=by2-by1+1, sc=document.createElement("canvas"); sc.width=sw; sc.height=sh;
        var sx2=sc.getContext("2d"), sd=sx2.createImageData(sw,sh), p=sd.data, xx, yy, j, k2;
        for(yy=0;yy<sh;yy++) for(xx=0;xx<sw;xx++){ j=(by1+yy)*w+bx1+xx; if(!test(j)) continue; k2=(yy*sw+xx)*4;
          p[k2]=d[j*4]; p[k2+1]=d[j*4+1]; p[k2+2]=d[j*4+2]; p[k2+3]=255; }
        sx2.putImageData(sd,0,0); return sc;
      }
      /* 윤곽선·부스러기·둘레는 먼저 한꺼번에 옅게 올라온다(밑그림) */
      pieces.push({cv:sprite(function(j){ return mask[j] && !(lab[j] && keep[lab[j]]); },0,0,w-1,h-1), x:x0, y:y0, cx:x0+w/2, cy:y0+h/2, sketch:true, delay:0});
      Object.keys(keep).forEach(function(j){ j=+j; c=comps[j];
        pieces.push({cv:sprite(function(q2){ return lab[q2]===j; }, c.x1,c.y1,c.x2,c.y2), x:x0+c.x1, y:y0+c.y1,
          cx:x0+c.sx/c.n, cy:y0+c.sy/c.n, delay:.16+.56*(1-(c.sy/c.n)/h)+rand()*.1, ang:(rand()-.5)*.9 });
      });
      fx.putImageData(bare, x0, y0);
    });
    return {bare:full, pieces:pieces};
  }

  /* img 위에 캔버스를 얹어 연출한 뒤 치운다. 못 하면(조각 자리가 없거나 화소를 읽지 못하면) false. */
  function run(img, opts){
    opts = opts || {};
    if(!has(img) || img._busy || !img.complete || !img.naturalWidth) return false;
    var r = img.getBoundingClientRect(); if(r.width<10) return false;
    var dpr = Math.min(window.devicePixelRatio||1, 2), W = Math.round(r.width*dpr), H = Math.round(r.height*dpr), A;
    try{ A = analyze(img, W, H, REGIONS[key(img)]); }catch(e){ return false; }
    if(A.pieces.length<2) return false;
    img._busy = true;
    var cv = document.createElement("canvas"); cv.width=W; cv.height=H;
    var ctx = cv.getContext("2d"), D = opts.duration || 5200, pearl = opts.pearl || 1, t0 = performance.now(), u = W/900;
    img.parentElement.appendChild(cv); img.style.visibility="hidden";
    (function frame(now){
      var p=(now-t0)/D;
      if(p>=1 || !cv.isConnected){ img.style.visibility=""; cv.remove(); img._busy=false; if(opts.done) opts.done(); return; }
      ctx.globalAlpha=1; ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,W,H); ctx.drawImage(A.bare,0,0);
      for(var i=0;i<A.pieces.length;i++){ var s=A.pieces[i];
        if(s.sketch){ ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha=Math.max(0,Math.min(1,(p-.03)/.12)); if(ctx.globalAlpha>0) ctx.drawImage(s.cv,s.x,s.y); continue; }
        var k=(p-s.delay)/.13; if(k<=0) continue; if(k>1) k=1;
        var e=1-Math.pow(1-k,3), g=1-e, sc=1+g*.85;
        ctx.globalAlpha=Math.min(1,k*2.2);
        ctx.setTransform(1,0,0,1,0,0); ctx.translate(s.cx, s.cy-g*22*u); ctx.rotate(s.ang*g); ctx.scale(sc,sc); ctx.translate(-s.cx,-s.cy);
        ctx.drawImage(s.cv, s.x, s.y);
        /* 자개 빛: 조각이 내려앉는 순간 한 번, 다 붙은 뒤 왼쪽에서 오른쪽으로 한 번 반짝인다 */
        var land = Math.max(0, 1-Math.abs((p-s.delay-.13)/.07)), wave = Math.max(0, 1-Math.abs((p-.9)-(s.cx/W-.5)*.14)/.035);
        var glint = Math.max(land*.7, wave*.65)*pearl;
        if(glint>.01){ ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=Math.min(1,glint); ctx.drawImage(s.cv, s.x, s.y); ctx.globalCompositeOperation="source-over"; }
      }
      requestAnimationFrame(frame);
    })(t0);
    return true;
  }
  window.BLOOM = {has:has, run:run, analyze:analyze, regions:REGIONS};
})();
