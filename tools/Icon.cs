using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

// 앱 아이콘: 흰수선화 합 사진을 정사각으로 잘라 흰 바탕 가운데에 놓는다.
// fill = 그릇이 차지하는 폭 비율(둥글게 잘리는 아이콘은 작게).
public static class Icon {
  public static void Run(string src, string dst, int size, double fill) {
    using (var im = new Bitmap(src)) {
      int cs = 800, cx = 72, cy = (im.Height - cs) / 2;  // 그릇 둘레에 여백이 남게 사진보다 큰 정사각
      int inner = (int)Math.Round(size * fill), off = (size - inner) / 2;
      using (var sq = new Bitmap(inner, inner, PixelFormat.Format24bppRgb)) {
        using (var g = Graphics.FromImage(sq)) {
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.PixelOffsetMode = PixelOffsetMode.HighQuality;
          g.Clear(Color.FromArgb(252, 252, 252));
          double k = inner / (double)cs;
          g.DrawImage(im, new RectangleF((float)(-cx * k), (float)(-cy * k), (float)(im.Width * k), (float)(im.Height * k)));
        }
        using (var o = new Bitmap(size, size, PixelFormat.Format24bppRgb)) {
          const int W = 252;
          for (int y = 0; y < size; y++) for (int x = 0; x < size; x++) {
            int ix = x - off, iy = y - off;
            if (ix < 0 || iy < 0 || ix >= inner || iy >= inner) { o.SetPixel(x, y, Color.FromArgb(W, W, W)); continue; }
            // 사진 가장자리 7% 는 흰 바탕으로 풀어 이음매를 없앤다
            double top = -cy * (inner / (double)cs), bot = inner - 1 - top;  // 사진의 위·아래 끝
            double e = Math.Min(Math.Min(ix, inner - 1 - ix), Math.Min(iy - top, bot - iy)) / (inner * 0.07);
            if (e < 0) e = 0;
            double a = e >= 1 ? 1 : e * e * (3 - 2 * e);
            Color c = sq.GetPixel(ix, iy);
            o.SetPixel(x, y, Color.FromArgb(
              (int)Math.Round(W + (c.R - W) * a), (int)Math.Round(W + (c.G - W) * a), (int)Math.Round(W + (c.B - W) * a)));
          }
          o.Save(dst, ImageFormat.Png);
        }
      }
    }
  }
}
