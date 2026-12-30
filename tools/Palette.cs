using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

// 사진에서 유약 색 5개와, 여러 색 조각이 몰린 자리 2곳을 뽑는다(화면 꾸밈용).
public static class Pal {
  public static string Run(string path){
    Bitmap src = new Bitmap(path);
    int w = src.Width, h = src.Height;
    Bitmap bm = new Bitmap(w, h, PixelFormat.Format24bppRgb);
    using (Graphics g = Graphics.FromImage(bm)) g.DrawImage(src, 0, 0, w, h);
    src.Dispose();
    BitmapData d = bm.LockBits(new Rectangle(0,0,w,h), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
    byte[] px = new byte[d.Stride*h]; Marshal.Copy(d.Scan0, px, 0, px.Length);
    int stride = d.Stride; bm.UnlockBits(d); bm.Dispose();

    double[] cnt = new double[4096]; double[] sr = new double[4096], sg = new double[4096], sb = new double[4096]; double[] n = new double[4096];
    int GX = 10, GY = 8; double[,] sat = new double[GY,GX]; int[,,] hue = new int[GY,GX,12]; int[,] tot = new int[GY,GX];
    for (int y = 0; y < h; y += 2) for (int x = 0; x < w; x += 2) {
      int i = y*stride + x*3; double b = px[i], g2 = px[i+1], r = px[i+2];
      double mx = Math.Max(r, Math.Max(g2, b)), mn = Math.Min(r, Math.Min(g2, b));
      double s = mx <= 0 ? 0 : (mx-mn)/mx, lum = (0.299*r+0.587*g2+0.114*b)/255.0;
      int cy = Math.Min(GY-1, y*GY/h), cx = Math.Min(GX-1, x*GX/w); tot[cy,cx]++;
      if (s > 0.22 && lum > 0.2 && lum < 0.92) {
        double hh; double dl = mx-mn;
        if (mx == r) hh = ((g2-b)/dl + 6) % 6; else if (mx == g2) hh = (b-r)/dl + 2; else hh = (r-g2)/dl + 4;
        hue[cy,cx,(int)(hh*2) % 12]++; sat[cy,cx] += 1;
      }
      if (s < 0.20 && lum > 0.12) continue;
      int k = ((int)r>>4)<<8 | ((int)g2>>4)<<4 | ((int)b>>4);
      cnt[k] += (lum <= 0.12 ? 0.02 : s*s); sr[k] += r; sg[k] += g2; sb[k] += b; n[k] += 1;
    }
    List<int[]> pick = new List<int[]>();
    for (int t = 0; t < 5; t++) {
      int best = -1; double bv = 0;
      for (int k = 0; k < 4096; k++) {
        if (n[k] < 1 || cnt[k] <= bv) continue;
        int r = (int)(sr[k]/n[k]), g2 = (int)(sg[k]/n[k]), b = (int)(sb[k]/n[k]); bool ok = true;
        foreach (int[] p in pick) { double dd = Math.Sqrt((p[0]-r)*(p[0]-r)+(p[1]-g2)*(p[1]-g2)+(p[2]-b)*(p[2]-b)); if (dd < 46) { ok = false; break; } }
        if (ok) { best = k; bv = cnt[k]; }
      }
      if (best < 0) break;
      pick.Add(new int[]{ (int)(sr[best]/n[best]), (int)(sg[best]/n[best]), (int)(sb[best]/n[best]) });
    }
    pick.Sort(delegate(int[] a, int[] b2){ return (a[0]*3+a[1]*6+a[2]).CompareTo(b2[0]*3+b2[1]*6+b2[2]); });
    string o = "";
    foreach (int[] p in pick) o += "#" + p[0].ToString("x2") + p[1].ToString("x2") + p[2].ToString("x2") + " ";
    o += "|";
    int fx = -1, fy = -1;
    for (int t = 0; t < 2; t++) {
      double bv = -1; int bx = 0, by = 0;
      for (int y = 1; y < GY-1; y++) for (int x = 1; x < GX-1; x++) {
        if (t == 1 && Math.Abs(x-fx) + Math.Abs(y-fy) < 3) continue;
        int kinds = 0; for (int q = 0; q < 12; q++) if (hue[y,x,q] > tot[y,x]*0.03) kinds++;
        double v = sat[y,x] * kinds * kinds;
        if (v > bv) { bv = v; bx = x; by = y; }
      }
      if (t == 0) { fx = bx; fy = by; }
      o += " " + (int)((bx+0.5)*100/GX) + "% " + (int)((by+0.5)*100/GY) + "%,";
    }
    return o;
  }
}
