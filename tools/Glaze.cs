using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

// 흑유의 결을 살리는 마무리: 어두운 곳의 잔잔한 명암(윤기·요철)을 조금 키우고, 검정에 낀 색기를 빼고, 윤곽을 살짝 또렷하게.
// 색은 건드리지 않는다(밝기만 더하고 뺀다). 도록 촬영본은 검정의 보랏빛을 더 많이 뺀다.
public static class Glaze {
  static float[] Box(float[] a, int w, int h, int r) {
    float[] t = new float[a.Length], o = new float[a.Length];
    for (int y = 0; y < h; y++) { double s = 0; int n = 0;
      for (int x = -r; x < w; x++) {
        int add = x + r; if (add < w) { s += a[y*w+add]; n++; }
        int sub = x - r - 1; if (sub >= 0) { s -= a[y*w+sub]; n--; }
        if (x >= 0) t[y*w+x] = (float)(s/n);
      } }
    for (int x = 0; x < w; x++) { double s = 0; int n = 0;
      for (int y = -r; y < h; y++) {
        int add = y + r; if (add < h) { s += t[add*w+x]; n++; }
        int sub = y - r - 1; if (sub >= 0) { s -= t[sub*w+x]; n--; }
        if (y >= 0) o[y*w+x] = (float)(s/n);
      } }
    return o;
  }
  static float Step(float a, float b, float x) { float t = (x-a)/(b-a); if (t < 0) t = 0; if (t > 1) t = 1; return t*t*(3-2*t); }

  public static void Run(string inPath, string outPath, int cx, int cy, int cw, int ch, bool print, float strength) {
    Bitmap src = new Bitmap(inPath);
    if (cw <= 0) { cx = 0; cy = 0; cw = src.Width; ch = src.Height; }
    Bitmap bm = new Bitmap(cw, ch, PixelFormat.Format24bppRgb);
    using (Graphics g = Graphics.FromImage(bm)) g.DrawImage(src, new Rectangle(0,0,cw,ch), new Rectangle(cx,cy,cw,ch), GraphicsUnit.Pixel);
    src.Dispose();
    int w = cw, h = ch;
    BitmapData d = bm.LockBits(new Rectangle(0,0,w,h), ImageLockMode.ReadWrite, PixelFormat.Format24bppRgb);
    int stride = d.Stride; byte[] px = new byte[stride*h]; Marshal.Copy(d.Scan0, px, 0, px.Length);
    float[] L = new float[w*h];
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { int i = y*stride + x*3; L[y*w+x] = (0.114f*px[i] + 0.587f*px[i+1] + 0.299f*px[i+2])/255f; }
    int R = Math.Max(6, w/70);
    float[] wide = Box(Box(Box(L, w, h, R), w, h, R), w, h, R);
    float[] fine = Box(L, w, h, 1), mid = Box(Box(L, w, h, 2), w, h, 2);
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
      int k = y*w+x, i = y*stride + x*3; float l = L[k];
      float dark = 1 - Step(0.16f, 0.5f, l);
      float texture = mid[k] - wide[k];                 // 넓은 명암(윤기)
      float edge = l - fine[k];                         // 잔 윤곽
      // 꽃 조각·그릇 가장자리처럼 밝기 차가 큰 곳에서는 번짐(후광)이 생기므로 작은 차이만 키운다
      if (texture > 0.03f) texture = 0.03f; if (texture < -0.03f) texture = -0.03f;
      if (edge > 0.05f) edge = 0.05f; if (edge < -0.05f) edge = -0.05f;
      float l2 = l + strength*(0.01f*dark + (1.6f*dark + 0.1f)*texture) + 0.3f*edge;
      if (l2 < 0) l2 = 0; if (l2 > 1) l2 = 1;
      float b = px[i]/255f, g2 = px[i+1]/255f, r = px[i+2]/255f;
      float keep = print ? 0.3f + 0.7f*Step(0.06f, 0.34f, l) : 0.7f + 0.3f*Step(0.05f, 0.25f, l);   // 검정의 색기 빼기
      float mx = Math.Max(r, Math.Max(g2, b)), mn = Math.Min(r, Math.Min(g2, b));
      float sat = mx <= 0 ? 0 : (mx-mn)/mx;
      if (sat > 0.15f && l > 0.22f && l < 0.9f) keep *= 1.06f;                                       // 색유는 아주 조금만 맑게
      r = l2 + (r-l)*keep; g2 = l2 + (g2-l)*keep; b = l2 + (b-l)*keep;
      px[i] = (byte)Math.Max(0, Math.Min(255, (int)(b*255f+0.5f)));
      px[i+1] = (byte)Math.Max(0, Math.Min(255, (int)(g2*255f+0.5f)));
      px[i+2] = (byte)Math.Max(0, Math.Min(255, (int)(r*255f+0.5f)));
    }
    Marshal.Copy(px, 0, d.Scan0, px.Length); bm.UnlockBits(d);
    ImageCodecInfo codec = null;
    foreach (ImageCodecInfo c in ImageCodecInfo.GetImageEncoders()) if (c.MimeType == "image/jpeg") codec = c;
    EncoderParameters ep = new EncoderParameters(1); ep.Param[0] = new EncoderParameter(Encoder.Quality, 93L);
    bm.Save(outPath, codec, ep); bm.Dispose();
  }
}
