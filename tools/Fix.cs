// 도록을 다시 찍은 사진의 색을 촬영 원본에 맞추는 보정기.
// 1) Norm  : 종이(무채색 밝은 곳)에 2차 곡면을 맞춰 조명 얼룩·색기를 나눠 없애고, 뜬 검정을 0 으로 내린다
// 2) Learn : 같은 장면의 원본이 있는 촬영본은 채널별 누적분포를 원본에 맞춘다(그 대응표를 이름 붙여 기억)
// 3) Apply : 원본이 없는 촬영본은 같은 유약 계열에서 배운 대응표를 적용한다
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class Fix {
  static Dictionary<string,double[][]> luts=new Dictionary<string,double[][]>();

  static double[] Solve(double[,] A, double[] b){ int n=b.Length;
    for(int i=0;i<n;i++){ int p=i; for(int k=i+1;k<n;k++) if(Math.Abs(A[k,i])>Math.Abs(A[p,i])) p=k;
      for(int j=0;j<n;j++){ double t=A[i,j];A[i,j]=A[p,j];A[p,j]=t; } double tb=b[i];b[i]=b[p];b[p]=tb;
      for(int k=i+1;k<n;k++){ double f=A[k,i]/A[i,i]; for(int j=i;j<n;j++) A[k,j]-=f*A[i,j]; b[k]-=f*b[i]; } }
    double[] x=new double[n]; for(int i=n-1;i>=0;i--){ double s=b[i]; for(int j=i+1;j<n;j++) s-=A[i,j]*x[j]; x[i]=s/A[i,i]; } return x; }
  static double Ev(double[] c,double x,double y){ return c[0]+c[1]*x+c[2]*y+c[3]*x*x+c[4]*x*y+c[5]*y*y; }

  // 잘라서 읽기 → BGR 0..1 배열
  static double[] Load(string src,int cx,int cy,int cw,int ch,int maxw,out int W,out int H){
    Image im=Image.FromFile(src); double sc=Math.Min(1.0,(double)maxw/cw); W=(int)(cw*sc); H=(int)(ch*sc);
    Bitmap bmp=new Bitmap(W,H,PixelFormat.Format24bppRgb);
    using(Graphics g=Graphics.FromImage(bmp)){ g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
      g.DrawImage(im,new Rectangle(0,0,W,H),cx,cy,cw,ch,GraphicsUnit.Pixel); } im.Dispose();
    BitmapData d=bmp.LockBits(new Rectangle(0,0,W,H),ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
    int st=d.Stride; byte[] px=new byte[st*H]; Marshal.Copy(d.Scan0,px,0,px.Length); bmp.UnlockBits(d); bmp.Dispose();
    double[] a=new double[W*H*3];
    for(int y=0;y<H;y++) for(int x=0;x<W;x++) for(int c=0;c<3;c++) a[(y*W+x)*3+c]=px[y*st+x*3+c]/255.0;
    return a; }

  static void Save(double[] a,int W,int H,string dst){
    Bitmap bmp=new Bitmap(W,H,PixelFormat.Format24bppRgb);
    BitmapData d=bmp.LockBits(new Rectangle(0,0,W,H),ImageLockMode.WriteOnly,PixelFormat.Format24bppRgb);
    int st=d.Stride; byte[] px=new byte[st*H];
    for(int y=0;y<H;y++) for(int x=0;x<W;x++) for(int c=0;c<3;c++){ double v=a[(y*W+x)*3+c]; px[y*st+x*3+c]=(byte)(Math.Max(0,Math.Min(1,v))*255+.5); }
    Marshal.Copy(px,0,d.Scan0,px.Length); bmp.UnlockBits(d);
    ImageCodecInfo enc=null; foreach(ImageCodecInfo e in ImageCodecInfo.GetImageEncoders()) if(e.MimeType=="image/jpeg") enc=e;
    EncoderParameters ep=new EncoderParameters(1); ep.Param[0]=new EncoderParameter(System.Drawing.Imaging.Encoder.Quality,91L);
    bmp.Save(dst,enc,ep); bmp.Dispose(); }

  // 종이 얼룩·색기 제거 + 검정 내리기. 결과: 종이=1, 가장 어두운 곳=0
  static void Norm(double[] a,int W,int H){
    double[][] fit=new double[3][]; bool first=true;
    for(int it=0;it<4;it++){
      double[][,] A=new double[3][,]; double[][] B=new double[3][]; for(int c=0;c<3;c++){A[c]=new double[6,6];B[c]=new double[6];}
      for(int y=0;y<H;y+=3) for(int x=0;x<W;x+=3){ int o=(y*W+x)*3; double b=a[o],g=a[o+1],r=a[o+2];
        double mx=Math.Max(r,Math.Max(g,b)),mn=Math.Min(r,Math.Min(g,b)); double l=(r+g+b)/3; double nx=2.0*x/W-1, ny=2.0*y/H-1;
        if(first){ if(l<0.5||(mx-mn)/mx>0.06) continue; }
        else { double fl=(Ev(fit[0],nx,ny)+Ev(fit[1],nx,ny)+Ev(fit[2],nx,ny))/3; double q=l/fl; if(q<0.96||q>1.06||(mx-mn)/mx>0.07) continue; }
        double[] ba={1,nx,ny,nx*nx,nx*ny,ny*ny}; double[] v={b,g,r};
        for(int c=0;c<3;c++) for(int i=0;i<6;i++){ B[c][i]+=ba[i]*v[c]; for(int j=0;j<6;j++) A[c][i,j]+=ba[i]*ba[j]; } }
      for(int c=0;c<3;c++) fit[c]=Solve(A[c],B[c]); first=false; }
    int[][] hist=new int[3][]; for(int c=0;c<3;c++) hist[c]=new int[1001];
    for(int y=0;y<H;y++) for(int x=0;x<W;x++){ int o=(y*W+x)*3; double nx=2.0*x/W-1, ny=2.0*y/H-1;
      for(int c=0;c<3;c++){ double v=a[o+c]/Math.Max(0.2,Ev(fit[c],nx,ny)); a[o+c]=v; hist[c][(int)Math.Max(0,Math.Min(1000,v*1000))]++; } }
    for(int c=0;c<3;c++){ int acc=0,t=(int)(W*H*0.004); double bp=0; for(int i=0;i<=1000;i++){ acc+=hist[c][i]; if(acc>=t){ bp=i/1000.0; break; } }
      for(int i=c;i<a.Length;i+=3) a[i]=Math.Max(0,(a[i]-bp)/(1-bp)); } }

  // 누적분포. cool=true 면 푸른 색유·청유만(채도 있고 파랑이 빨강보다 센 곳), false 면 흰 바탕을 뺀 전부
  static double[][] Cdf(double[] a,bool cool,out double share){
    double[][] cdf=new double[3][]; for(int c=0;c<3;c++) cdf[c]=new double[256]; double n=0;
    for(int o=0;o<a.Length;o+=3){ double b=a[o],g=a[o+1],r=a[o+2]; double mx=Math.Max(r,Math.Max(g,b)),mn=Math.Min(r,Math.Min(g,b)),l=(r+g+b)/3;
      if(cool){ if(l<0.15||mx<0.02||(mx-mn)/mx<0.10||b<=r) continue; } else { if(l>0.88) continue; }
      n++; for(int c=0;c<3;c++) cdf[c][(int)(Math.Max(0,Math.Min(1,a[o+c]))*255+.5)]++; }
    share=n/(a.Length/3);
    for(int c=0;c<3;c++){ double s=0; for(int i=0;i<256;i++){ s+=cdf[c][i]; cdf[c][i]=s; } if(s>0) for(int i=0;i<256;i++) cdf[c][i]/=s; }
    return cdf; }

  static double[] Curve(double[] cp,double[] co){ double[] L=new double[256]; int j=0;
    for(int i=0;i<256;i++){ while(j<255&&co[j]<cp[i]) j++; L[i]=j/255.0; }
    double[] S=new double[256]; for(int i=0;i<256;i++){ double s=0; int n=0; for(int k=-5;k<=5;k++){ int q=i+k; if(q<0||q>255) continue; s+=L[q]; n++; } S[i]=s/n; }
    for(int i=1;i<256;i++) if(S[i]<S[i-1]) S[i]=S[i-1];
    return S; }

  static double At(double[] L,double v){ double q=Math.Max(0,Math.Min(1,v))*255; int k=(int)q; if(k>254)k=254; double f=q-k; return L[k]*(1-f)+L[k+1]*f; }

  // lut[0..2] = 푸른 색 전용 채널별 대응표, lut[3] = 무채색·따뜻한 색용 밝기 대응표
  static void Lut(double[] a,double[][] lut){
    double[] v=new double[3];
    for(int i=0;i<a.Length;i+=3){
      for(int c=0;c<3;c++) v[c]=Math.Max(0,Math.Min(1,a[i+c]));
      double b=v[0],g=v[1],r=v[2]; double mx=Math.Max(r,Math.Max(g,b)), mn=Math.Min(r,Math.Min(g,b)), lum=(r+g+b)/3;
      double s=mx>0.02?(mx-mn)/mx:0; double w=Math.Max(0,Math.Min(1,(s-0.06)/0.10)); w=w*w*(3-2*w);
      if(lum<0.22) w*=lum/0.22;                                            // 어두운 곳의 잉크 색기는 색으로 치지 않는다
      double wc=mx>0.02?Math.Max(0,Math.Min(1,((b-r)/mx)/0.12)):0;          // 푸른 정도
      double t=Math.Max(0,Math.Min(1,(lum-0.80)/0.15)); t=t*t*(3-2*t);      // 밝은 무채색은 흰 바탕 그대로
      double[] n=new double[3]; double nl=0;
      for(int c=0;c<3;c++){ n[c]=At(lut[3],v[c]); nl+=n[c]/3; }
      for(int c=0;c<3;c++){
        double warm=nl+(n[c]-nl)*1.25;                                      // 따뜻한 색: 밝기만 맞추고 채도 조금 올림
        double neutral=n[c]*(1-t)+v[c]*t;
        double col=At(lut[c],v[c])*wc+warm*(1-wc);
        a[i+c]=col*w+neutral*(1-w); } } }

  public static string Learn(string key,string print,int cx,int cy,int cw,int ch,string orig,int ox,int oy,int ow,int oh,string dst){
    int W,H,W2,H2; double[] p=Load(print,cx,cy,cw,ch,1400,out W,out H); Norm(p,W,H);
    double[] o=Load(orig,ox,oy,ow,oh,1400,out W2,out H2);
    double sp,so,d1,d2; double[][] cp=Cdf(p,true,out sp), co=Cdf(o,true,out so), np=Cdf(p,false,out d1), no=Cdf(o,false,out d2);
    double[][] lut=new double[4][]; double[] N=new double[256];
    for(int c=0;c<3;c++){ double[] k=Curve(np[c],no[c]); for(int i=0;i<256;i++) N[i]+=k[i]/3; }
    lut[3]=N; bool hasCool=sp>0.004&&so>0.004;
    for(int c=0;c<3;c++) lut[c]=hasCool?Curve(cp[c],co[c]):N;
    luts[key]=lut; Lut(p,lut); Save(p,W,H,dst);
    return System.IO.Path.GetFileName(dst)+" (원본에 맞춤: "+key+", 푸른 색 비율 "+sp.ToString("0.000")+"/"+so.ToString("0.000")+")"; }

  public static string Apply(string keys,string print,int cx,int cy,int cw,int ch,string dst){
    int W,H; double[] p=Load(print,cx,cy,cw,ch,1400,out W,out H); Norm(p,W,H);
    string[] ks=keys.Split('+'); double[][] lut=new double[4][];
    for(int c=0;c<4;c++){ lut[c]=new double[256]; foreach(string k in ks) for(int i=0;i<256;i++) lut[c][i]+=luts[k][c][i]/ks.Length; }
    Lut(p,lut); Save(p,W,H,dst);
    return System.IO.Path.GetFileName(dst)+" (대응표: "+keys+")"; }
}