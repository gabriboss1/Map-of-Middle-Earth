// Orthographic relief for the atlas. All distances in the 1300 x 975 reference grid.
#include <cmath>
#include <vector>
#include <algorithm>
#include <fstream>
#include <iostream>
#include <cstdint>
using namespace std;
const int S=6,W=1300*S,H=975*S,N=W*H;
using F=float;
using field=vector<F>;
struct P{F x,y;};
struct Color{
 F r,g,b;
 Color operator+(F a)const{return {r+a,g+a,b+a};}
 Color operator+(Color a)const{return {r+a.r,g+a.g,b+a.b};}
 Color operator*(F a)const{return {r*a,g*a,b*a};}
};
F sq(F x){return x*x;}
F sat(F x){return min(1.f,max(0.f,x));}
F fade(F x){return x*x*(3-2*x);}
F grad(F a,F b,F x){return fade(sat((x-a)/(b-a)));}
template<class T>T mix(T a,T b,F t){return a*(1-t)+b*t;}
inline F hash2(int x,int y){
 unsigned n=x*0x7f4a7c15u+y*0x850232d3u;
 n=(n^(n>>15))*0x85ebca6b; n=(n^(n>>13))*0xc2b2ae35; n^=n>>16;
 return (n>>8)*(1.f/8388608)-1;
}
F noise(F x,F y){
 int i=floor(x),j=floor(y);F a=fade(x-i),b=fade(y-j);
 return mix(mix(hash2(i,j),hash2(i+1,j),a),mix(hash2(i,j+1),hash2(i+1,j+1),a),b);
}
F fbm(F x,F y,int oct=5){
 F s=0,v=0.65f;
 for(int k=0;k<oct;k++){
  s+=v*noise(x,y);
  F ox=x; x=1.65f*x+1.23f*y+81; y=-1.23f*ox+1.65f*y+49; v*=.535f;
 }
 return s;
}
F ridge(F x,F y){
 F s=0,v=.56f,weight=1;
 for(int k=0;k<7;k++){
  F t=sq(1-abs(noise(x,y)))*weight;
  weight=sat(t*2.35f+.05f);s+=v*t;
  F ox=x;x=1.78f*x+1.05f*y+213;y=1.05f*ox-1.78f*y-86;v*=.53f;
 }
 return s;
}
int ind(int x,int y){return min(W-1,max(0,x))+min(H-1,max(0,y))*W;}
F at(const field&f,F x,F y){return f[ind(round(x*S),round(y*S))];}
field coast(N,-80),woods(N,-80),rivers(N,-8),roads(N,-8),ranges(N),heights(N),trees(N),slope(N),rock(N),dryness(N),gloom(N);
vector<unsigned char> elevation(N/4),water(N/4);
void poly(field&f,vector<P>pts,int sign){
 for(int y=0;y<H;y++){
  vector<F>xs;F v=F(y)/S;
  P a=pts.back();
  for(P b:pts){
   if((a.y>v)!=(b.y>v)) xs.push_back(a.x+(v-a.y)*(b.x-a.x)/(b.y-a.y));
   a=b;
  }
  sort(xs.begin(),xs.end());
  for(int j=0;j+1<xs.size();j+=2)
   for(int x=max(0,(int)ceil(xs[j]*S));x<min(W,(int)ceil(xs[j+1]*S));x++)f[y*W+x]=80*sign;
 }
}
void distanceMap(field&f){
 for(int pass=0;pass<2;pass++){
  int s=pass?-1:1;
  for(int j=0;j<N;j++){
   int i=pass?N-1-j:j;
   if(i%W==0||i%W==W-1||i<W||i>=N-W)continue;
   F v=f[i];F d=abs(v);
   for(int u:{1,W,W+1,W-1}){
    F n=f[i-u*s];d=min(d,(v*n<0?.45f/S:abs(n)+(u==1||u==W?1.f:1.414f)/S));
   }
   f[i]=copysign(d,v);
  }
 }
}
// A distance envelope for each mountain chain and watercourse.
// Signed unit direction in the downstream direction for each river sample.
// Always use the same winning segment as the channel envelope.
struct Current{int8_t x,y;};
vector<Current> current(N);
void line(field&f,vector<P> l,F radius,F peak=0){
 for(int j=1;j<l.size();j++){
  auto a=l[j-1],b=l[j]; F r=radius+(peak?0:4);
  F dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy+.0001f;
  for(int y=max(0,(int)((min(a.y,b.y)-r)*S));y<min(H,(int)((max(a.y,b.y)+r)*S+1));y++)
   for(int x=max(0,(int)((min(a.x,b.x)-r)*S));x<min(W,(int)((max(a.x,b.x)+r)*S+1));x++){
    F xx=F(x)/S-a.x,yy=F(y)/S-a.y,t=sat((xx*dx+yy*dy)/len);
    F dist=sqrt(sq(xx-dx*t)+sq(yy-dy*t));
    int i=x+y*W;
    if(&f==&rivers&&radius-dist>f[i]){
     F k=123.f/sqrtf(len);
     current[i]={int8_t(k*dx),int8_t(k*dy)};
    }
    f[i]=max(f[i],peak?peak*powf(sat(1-dist/radius),1.25f):radius-dist);
   }
 }
}
void chain(F r,F scale,vector<P> p){line(ranges,p,r,scale);}
struct Terrace {P xy; F radius,z;};
vector<Terrace> terraces;
vector<P> villages;
struct Station{F x,y,z;};
struct Track{int id; F radius; vector<Station> points;};
vector<Track> tracks;
void contours(){
 ifstream in("geometry.txt");int id,n;F w;
 while(in>>id>>w>>n){
  if(id==7){
   int road;in>>road;
   Track track{road,w,vector<Station>(n)};
   for(auto &p:track.points)in>>p.x>>p.y>>p.z;
   tracks.push_back(move(track));
   continue;
  }
  vector<P> p(n);for(auto& pt:p)in>>pt.x>>pt.y;
  if(id==1||id==2)poly(coast,p,id==1?1:-1);
  if(id==3)line(rivers,p,w*.57f);
  if(id==4)poly(woods,p,1);
  if(id==5)line(roads,p,.33f);
  if(id==6)terraces.push_back({p[0],p[1].x,p[1].y});
  if(id==8)villages.push_back(p[0]);
 }
 distanceMap(coast);distanceMap(woods);
 chain(51,30,{{559,82},{604,103},{636,137},{662,177},{666,223},{650,273},{651,307},{616,380},{599,412},{601,461},{567,507},{550,544}});
 chain(32,23,{{604,151},{641,168},{655,189}});
 chain(21,19,{{621,342},{581,359}});
 chain(19,15,{{581,149},{620,164}});
 chain(22,16,{{652,258},{676,271}});
 chain(28,16,{{622,321},{609,339},{621,370}});
 chain(20,14,{{600,394},{632,405}});
 chain(19,20,{{565,459},{593,442}});
 chain(22,16,{{610,443},{632,470}});
 chain(18,15,{{547,485},{584,467},{569,511}});
 chain(36,24,{{671,133},{714,121},{751,130},{799,119},{855,108},{887,132}});
 chain(28,19,{{426,69},{488,69},{564,85}});
 chain(21,15,{{782,138},{826,146},{870,139}});
 chain(21,19,{{954,172},{1011,179},{1054,164},{1095,174}});
 chain(27,34,{{862,168},{862,169}});
 chain(16,11,{{1078,442},{1097,475},{1066,494}});
 chain(30,18,{{244,38},{192,75},{165,107},{174,171},{181,206},{168,241}});
 chain(20,14,{{151,102},{171,117}});
 chain(28,18,{{211,303},{201,336},{230,373},{241,405}});
 chain(20,9,{{279,354},{324,348}});
 chain(29,9,{{294,149},{325,162},{303,218},{283,247}});
 chain(31,8,{{392,213},{439,171},{491,161}});
 chain(24,7,{{438,295},{495,301},{543,289}});
 chain(16,6,{{387,300},{417,322},{444,316}});
 chain(20,8,{{494,234},{481,213},{464,221}});
 chain(42,25,{{564,578},{586,601},{594,620},{641,621},{690,651},{753,667},{786,669},{826,688}});
 chain(18,16,{{578,587},{610,600},{628,614}});
 chain(30,20,{{403,689},{436,655},{477,629},{519,631},{591,620}});
 chain(24,15,{{367,746},{420,689}});
 chain(24,14,{{525,676},{565,656},{604,630}});
 chain(15,9,{{663,655},{696,682}});
 chain(20,10,{{648,800},{681,759},{704,736}});
 chain(20,8,{{471,720},{540,693},{587,686}});
 chain(22,8,{{753,598},{798,552},{829,562}});
 chain(26,21,{{865,609},{870,644},{873,693},{882,739},{880,792},{894,832},{1032,831},{1127,805},{1177,753},{1225,742}});
 chain(24,16,{{876,735},{923,720},{974,727}});
 chain(28,20,{{863,609},{895,606},{959,628},{1013,608},{1060,620},{1119,599},{1182,602}});
 chain(21,13,{{1001,698},{1053,661},{1090,618}});
 chain(17,11,{{965,643},{949,625}});
 chain(22,12,{{867,606},{888,599}});
 chain(23,25,{{917,654},{917,655}});
}
F ell(F x,F y,F cx,F cy,F rx,F ry){return sq((x-cx)/rx)+sq((y-cy)/ry);}

// Named wetlands do not share the surrounding upland palette. Their open
// pools, mud and sedge beds are at a different scale from a river channel.
F wetlands(F x,F y){
 if(x>860||x<310||y<245||y>643)return 0;
 F d=min({
  ell(x,y,829,593,24,17),ell(x,y,805,613,21,18),
  ell(x,y,448,260,11,8),ell(x,y,499,390,19,10),
  ell(x,y,721,318,14,9),ell(x,y,316,256,5,7)});
 return grad(1.14f,.22f,d);
}

// The roof of the Golden Hall stands on a grassy knoll in front of the
// mountains. Carve the dale from the Starkhorn north to the plains, then
// keep the shelf of Dunharrow on the eastern side of the Snowbourn.
void riddermark(F x,F y,F n,F r,F rv,F &h,F &f,F &mt){
 if(x<503||x>836||y<490||y>695)return;
 F v=x+1.6f*n,w=y+1.9f*n;
 F gap=grad(1.f,.26f,ell(v,w,561,559,54,18));
 // Nan Curunír and the Fords connect the Isen valley with the Westfold.
 F isen=grad(1.f,.36f,ell(v,w,573,541,17,38));
 F west=grad(1.f,.23f,ell(v,w-.64f*(v-598),598,573,50,16));

 F folde=grad(1.f,.16f,ell(v,w-.17f*(v-644),644,600,48,22));
 F east=grad(1.f,.28f,ell(v,w-.57f*(v-698),698,621,47,19));
 F anorien=grad(1.f,.32f,ell(v,w-.11f*(v-762),762,647,59,15));
 F pasture=max({gap,isen,west,folde,east,anorien});
 // Keep the hay meadows clear except for windbreaks along the streams.
 F steppe=grad(1.1f,.12f,ell(v,w,684,558,99,66));
 f*=1-.87f*max(pasture,steppe)*grad(-1,-4,rv);
 F shelf=2.7f+.46f*n+.85f*r;
 if(isen>.01f)shelf+=2.f*grad(559,519,y);
 h=mix(h,shelf-grad(-2.f,1.f,rv)*.88f,pasture);
 mt*=1-pasture;
 if(x>564&&x<681&&y>563&&y<661){
  // The Deeping-coomb is a ravine. Leave the walls high on either side.
  F comb=grad(12,4,abs(v-609))*grad(573,583,y)*grad(604,591,y);
  h=mix(h,3.8f+grad(580,598,y)*4.f+n*.4f,comb);
  mt*=1-comb*.61f;
  // First establish the grass-covered valley and its stony stream bed.
  F axis=641.25f+1.6f*grad(609,621,y)+n*.75f;
  F mouth=grad(1.f,.13f,ell(v,w,649,606,30,17));
  F dale=grad(1,0,abs(x-axis)/mix(16.f,8.7f,grad(603,623,y))-.48f)
         *grad(585,602,y)*grad(630,624,y);
  F valley=max(dale,mouth);
  F floor=1.86f+.12f*n+.18f*r+.09f*max(0.f,y-603)-.52f*grad(-1.6,.2,rv);
  h=mix(h,floor,valley);mt*=1-valley;f*=1-valley*.8f;
  F hill=ell(x,y,641.1133f,608.1055f,5.45f,5.3f);
  // Ease the northern approach from the Snowbourn through Barrowfield.
  h=mix(h,3.12f+.055f*r,grad(1,.26f,hill)*grad(-.2,-1.35,rv)*grad(603.25f,607.45f,y));
  F aldburg=grad(1,.08f,ell(x,y,662.7,611.9,6.7,5.6));
  h=mix(h,3.83f+.12f*r,aldburg);mt*=1-aldburg;
  F dunharrow=grad(645.3f,647.8f,x+.36f*n)*grad(654,650,x)*grad(1,.27f,ell(x,y,648,624.5f,7,5));
  h=mix(h,7.f+.25f*r,dunharrow);mt*=1-.72f*dunharrow;
  F summit=grad(1,.02f,ell(x,y,639.84,630.96,5.8,5.8));
  h=max(h,(15.4f+r)*summit);
  // Hold a clear sightline along the valley from its northern end.
  F line=grad(15,8,abs(x-642))*grad(613,619,y)*grad(654,641,y);
  F highland=3.58f+max(0.f,y-621)*.48f+.45f*n+.81f*r;
  highland+=2.97f*grad(645.1f,647.8f,x)+7.2f*grad(2.94f,0,abs(x-639.84f))*grad(624,631,y);
  // The eastern spur of the Dwimorberg rises behind the Firienfeld.
  highland-=grad(1.f,.08f,ell(x,y,649,629,4.5,4.3))*1.93f;
  h=mix(h,min(h,highland),line);
  F horizon=grad(625,629,y)*grad(661,640,y)*grad(16,6.6f,abs(x-641));
  h=mix(h,min(h,12.48f+.375f*(y-631)+.29f*n+.74f*r),horizon);
  F lowland=grad(15,7,abs(x-661))*grad(611,622,y)*grad(651,638,y);
  h=mix(h,min(h,4.f+max(0.f,y-614)*.43f+n+.85f*r),lowland);
  // Grimslade sits on a low spur of the Westfold. Open the meadow to
  // the north road and the Deeping-coomb, then let the foothills rise
  // gradually behind it instead of punching a round hole in the range.
  F u=x-592.87f,b=y-581.45f;
  // Break the uniform front of the escarpment into interleaved spurs.
  // Fade the offsets before the village and the road through the Westfold.
  F foot=grad(2.f,8.f,b);
  F ribs=fbm(u*.19f,b*.094f,4);
  F divide=u-.32f*b+.61f*n+1.64f*fbm(u*.14f,b*.18f,4);
  F field=grad(564,570,x)*grad(-21.f,-7.f,divide)*grad(13.f,6.f,u+.46f*n)
         *grad(-17.f,-8.f,b-.44f*u)*grad(563,568,y)*grad(21.f,5.f,b+.17f*u+2.7f*ribs*foot);
  F slope=max(0.f,b-2.6f+.22f*u+.55f*n);
  F rise=grad(1.f,.075f,ell(u-.25f*b,b,0,0,8.5f,7.9f));
  F meadow=3.18f+.3f*n+.42f*r+.21f*grad(-9,6,b)
          +slope*(.13f+.019f*slope)+rise*(1.01f-.23f*n-.37f*r);
  h=mix(h,meadow,field);
  mt*=1-field;f*=1-.88f*field;
  F apron=grad(14,4,abs(u-.04f*b+.72f*ribs))*grad(2,7,b)*grad(38,23,b);
  F spur=foot*(1.34f*ribs+.35f*fbm(u*.51f,b*.32f,3));
  h=mix(h,min(h,3.58f+max(0.f,b)*.423f+.37f*n+.55f*r+spur),apron);
  // Shelter belts west of the farm and along the turn of its approach.
  F hedge=min({ell(u+.31f*b,b,-3.9f,-.2f,1.52f,4.7f),
               ell(u,b-.23f*u,1.11f,-3.65f,3.9f,1.21f),
               ell(u,b,6.1f,1.44f,2.1f,2.45f)});
  f=max(f,.68f*grad(1.f,.08f,hedge+.21f*noise(u,b)));
 }
}
using Byte=unsigned char;
constexpr int T=12, fullW=1300*T,fullH=975*T;
F bilinear(const field &f,F x,F y){
 const F qx=clamp(x*S,0.f,W-1.0001f),qy=clamp(y*S,0.f,H-1.0001f);
 int a=min(int(qx),W-2),b=min(int(qy),H-2),j=a+W*b;
 return mix(mix(f[j],f[j+1],qx-a),mix(f[j+W],f[j+W+1],qx-a),qy-b);
}
void freeField(field&f){field().swap(f);}
void build(){
 #pragma omp parallel for schedule(dynamic,10)
 for(int iy=0;iy<H;iy++)for(int ix=0;ix<W;ix++){
  int i=iy*W+ix;F x=F(ix)/S,y=F(iy)/S;
  F dx=fbm(x/12,y/12)*1.61f+fbm(x/3,y/3,4)*.64f,dy=fbm(x/12+115,y/12)*1.52f+fbm(y/3,x/3,4)*.62f;
  F cx=x+dx,cy=y+dy,co=bilinear(coast,cx,cy)+.28f*noise(2.4f*x,2.4f*y);
  F rv=bilinear(rivers,x+dx*.115f,y+dy*.115f);
  F u=x+7*fbm(x/26,y/26,4)+dx*1.7f,v=y+7*fbm(y/26,x/26,4)+dy*1.7f;
  F mt=bilinear(ranges,u,v);
  // Long spurs follow the central ridgeline, with smaller, sharper secondary peaks.
  F r=ridge((x+dx*.63f)/27,(y+dy*.63f)/27);
  F n=fbm(x/85,y/85);
  F dry=grad(740,1000,y+51*n)+grad(856,1165,x+54*n)*.68f+grad(370,570,y)*grad(750,570,y)*.22f;
  F dark=grad(839,900,x+n*26)*grad(571,651,y+n*28)*grad(870,791,y)*grad(1200,1020,x+n*40);
  F forest=bilinear(woods,x+dx*3.1,y+dy*3.1)+fbm(y/2,x/2,4)*4;
  F f=grad(-9,6,forest);
  F copse=grad(.13,.5,fbm(x/32+12,y/32,7)+n*.18f)*grad(13,3,mt)*grad(0,8,co)*grad(.96,0,dry)*(1-dark);
  f=max(f,copse*.86f);
  F h=(mt*(.22f+.93f*r)+2.2f+1.6f*n+r*1.85f+fbm(x/18,y/18)*1.65f);
  F cone=sqrt(sq(x-917)+sq(y-654));h=max(h,27*sat(1-cone/22)-8*grad(4,1,cone));
  F peak=sqrt(sq(x-863)+sq(y-169));h=max(h,(31+7*r)*sat(1-peak/21));
  h*=grad(-.35,13,co)*mix(1.f,.60f,grad(-7,.2,rv));
  h+=fbm(x/4,y/4,5)*(.17f+sat(mt/15)*.71f);
  riddermark(x,y,n,r,rv,h,f,mt);
  F marsh=wetlands(cx,cy)*grad(.1f,2.f,co);
  h=mix(h,1.35f+.42f*n+.16f*r,marsh);
  f*=1-.91f*marsh;
  // Low groves trace the floodplain and leave a band at the bank.
  if(rv> -4&&co>1&&h<6.4f&&dark<.4f){
   F thicket=grad(.03f,.52f,noise(.42f*x,.37f*y)+n*.18f)
            *grad(-4,-.54f,rv)*grad(0,-.8f,rv)*(1-marsh);
   f=max(f,.74f*thicket);
  }
  // The two hills and the island at the foot of Nen Hithoel. The lawn
  // at Parth Galen must remain on the western shore, below Amon Hen.
  if(x>752&&x<795&&y>572&&y<603){
   F west=ell(x,y,765.45,593.2,4.45,5.8);
   F east=ell(x,y,779.6,591.5,4.9,6.9);
   F bank=grad(1.f,.04f,min(west,east))*grad(.05f,1.72f,co);
   F lawn=grad(1.f,.22f,ell(x,y,768.3,592.2,2.17,4.4));
   // Lower the lake rim towards the water instead of leaving a sharp
   // step all along the bank. Keep the two wooded summits distinct.
   F rim=grad(1,.17f,ell(x,y,771.94,589.6,18.3,13.8));
   h=mix(h,min(3.13f+.61f*r,h)*grad(0.f,3.8f,co),rim);
   h=max(h,bank*(2.94f+.41f*r));f=max(f,grad(1.5,.25,min(east,west))*.7f);
   // The Argonath straddle the bend into Nen Hithoel. The bearing and
   // inset pedestals match the two plinths in architecture.js.
   F X=x-768.0664f,Y=y-580.1758f;
   F U=abs(.877583f*X-.479426f*Y),V=.479426f*X+.877583f*Y;
   F gorge=grad(1.f,.09f,ell(U,V,0,0,8.7f,6.6f));
   F shelf=grad(.59f,2.4f,U)*(.41f+.16f*r)
          +grad(2.56f,5.48f,U+.26f*dx)*(2.18f+.53f*r+.4f*n);
   h=mix(h,shelf,gorge);
   mt=max(mt,gorge*grad(2.4f,4.1f,U)*39.f);
   f*=1-gorge;
   co=mix(co,max(co,1.7f*lawn-.44f),grad(0,.35f,lawn));
   rv=mix(rv,min(rv,.21f-lawn),grad(0,.35f,lawn));
   h=mix(h,1.f+.14f*r,lawn);f*=1-lawn;
   // The Tindrock is a long, tilted shelf at the fork above Rauros.
   // Broad skerries, a steep lower wall and a broken summit give it
   // a readable silhouette without overtopping the two stone kings.
   F t=x-771.94f-.26f*(y-591.88f),l=y-591.88f;
   F seam=noise(x*1.72f,y*1.11f);
   F tol=1-sqrt(ell(t+.13f*dx,l+.11f*dy,.32f,.06f,1.77f,2.51f))+.058f*seam;
   // Keep the west channel open between the rock and Parth Galen.
   F channel=grad(1.f,.23f,ell(t+.16f*dy,l,-1.89f,.13f,1.17f,4.23f));
   if(channel>0)co=min(co,4.f-5.3f*channel);
   if(tol>0){
    co=max(co,tol*6.3f);rv=min(rv,-tol*6.3f);
    F crag=grad(0,.29f,tol)*(1.59f+.23f*seam);
    F crest=grad(.16f,.74f,tol)*1.26f+grad(1,.02f,ell(t,l,.46f,-.44f,.72f,1.16f))*.38f;
    h=crag+crest;mt=48.f+grad(.68f,.18f,tol)*15.f;
    f=.16f*grad(.56f,.81f,tol);
   }
  }
  if(y>632&&y<655&&x>820&&x<840){
   F island=grad(1,.17f,ell(x,y,830.27,643.55,3.48,5.8));
   h=mix(h,2.85f+.14f*r,island);f=max(f,.7f*island*grad(1,3,abs(y-643.6f)));
  }
  // The lakes at both gates of Khazad-dûm are high in the mountains.
  // Their outlets fall towards Eregion and Lórien. Leave the watershed
  // unbroken above the underground city; only the portals meet the surface.
  if(x>567&&x<662&&y>352&&y<437){
   F t=x-603.02734f,l=y-380.85938f;
   F west=grad(1.f,.21f,ell(x,y,597.5f,382.f,16,10))*grad(6.6f,1.74f,t);
   F east=grad(1.f,.13f,ell(x,y,637.f,381.2f,11,13));
   F sirannon=grad(1.f,.3f,ell(x,y,589,384,13,6))*grad(-3.3,0,rv);
   F z=9.6f+grad(-9.f,-2.f,t)*3.3f;
   F lip=grad(.03f,1.52f,co)*.63f;
   h=mix(h,z+lip+r*.14f,max(west,sirannon));
   h=mix(h,6.35f+lip+r*.14f+.47f*max(0.f,-l-3.f),east);
   if(t> -10.f&&t<3.6f&&abs(l)<4){
    co=max(co,1.f);
    F lake=1.f-sqrt(ell(x+.12f*dx,y+.097f*dy,600.26f,380.95f,2.28f,1.42f));
    rv=mix(rv,lake,grad(-4.f,-2.f,t)*grad(4.f,2.1f,abs(l)));
    h=mix(h,12.87f,grad(1.38f,.46f,abs(l))*grad(-6.1f,-4.2f,t)*grad(1,0,t));
    F flat=grad(3.2f,1.5f,t)*grad(-1.6f,.03f,t)*grad(4,2,abs(l));
    h=mix(h,13.63f,flat);
   }

   F wall=grad(-.1f,1.84f,t)*grad(8.7f,5.f,t)*grad(7.f,3.f,abs(l));
   h=mix(h,max(h,13.56f+max(0.f,t-1.6f)*1.12f+.23f*n),wall);
   if(l>0){
    F approach=grad(13.f,4.6f,abs(t+3.1f))*grad(50.f,31.f,l)*grad(0.f,3.2f,l);
    F dale=grad(12,4,abs(x-636))*grad(40,25,l)*grad(0,4,l);
    h=mix(h,min(h,13.49f+.35f*l+.4f*n+.43f*r),approach);
    h=mix(h,min(h,6.91f+.40f*l+.58f*n+.6f*r),dale);
   }
   // Mirrormere is a perched lake. Carry the entire bank through the
   // inland channel field, including the land side of the waterline.
   // Otherwise the general coastal falloff pulls the bank to sea level.
   if(east>0){
    F bowl=grad(1.f,.45f,ell(x,y,636.1f,381.f,7.4f,6.4f));
    co=max(co,1.8f);
    F u=x-636.04f,v=y-380.86f;
    F bank=1.36f-sqrt(sq(u+.37f+.075f*v+.085f*dx)+sq((v+.04f*dy)*.51f));
    // The stream enters from the north and exits below the eastern
    // headland. Durin's Stone stands above the water on that headland.
    F inlet=.48f-abs(u+.37f+.405f*v+.09f*dx);
    F outlet=.54f-abs(v-1.73f-.214f*u+.12f*dy);
    inlet=min(inlet,-v-.91f);
    outlet=min(outlet,u+.46f);
    rv=mix(rv,max({bank,inlet,outlet}),bowl);
    // Keep the headwater west of the Dimrill Gate. The party emerging
    // from Moria can reach the eastern headland on foot.
    F head=grad(369.8f,372.1f,y)*grad(376.06f,374.94f,y)*grad(6.f,3.8f,abs(u));
    F channel=633.32f+.29f*(y-373.24f)+3.6f*grad(373.16f,375.95f,y);
    rv=mix(rv,.71f-abs(x-channel+.057f*dx),head);
    F ledge=grad(1.f,.04f,ell(u,v,1.34f,0,.76f,.89f));
    rv-=ledge*.18f;
    F shore=grad(-.11f,-1.63f,rv);
    F level=6.5f+.43f*max(0.f,-v-2.85f)-.061f*max(0.f,u-2.f);
    h=mix(h,level+shore*(.50f+.16f*r+.12f*n)+.105f*ledge,bowl);
    mt*=1-.84f*bowl;f*=1-bowl;
   }
  }
  F plants=f*grad(12,5,h)*grad(.5,-2,rv)*grad(0,3,co);
  heights[i]=max(0.f,h)*grad(0,.5,co)+plants*.65f;
  F valley=grad(1.f,.08f,ell(x,y,840,683,23,36))*grad(.05f,.89f,ell(x,y,822,685,10,26)) + grad(1.f,.05f,ell(x,y,859,681,12,5));
  heights[i]=mix(heights[i],1.7f+.25f*n,sat(valley)*.92f);
  trees[i]=plants*grad(.12f,-.92f,roads[i]);
  rock[i]=mt;dryness[i]=sat(dry);gloom[i]=dark;slope[i]=min(co,-rv);
  if(ix%2==0&&iy%2==0){
   // Byte 2 designates inland river channels. Ocean depths start at 4.
   water[(iy/2)*3900+ix/2]=co<0?Byte(clamp(4.f-co*4,4.f,255.f)):rv>0?2:0;
  }
 }
 // The Sirannon drops out of its cleft into the open western valley of
 // Eregion. Continue the low ground past the ruins, towards the Glanduin.
 for(int y=368*S;y<400*S;y++)for(int x=559*S;x<601*S;x++){
  int i=ind(x,y); F u=F(x)/S-581.45f,v=F(y)/S-385.94f;
  F side=abs(v+.29f*u-.65f*noise(u*.33f,v*.24f));
  F valley=grad(13,3,side)*grad(-21,-10,u)*grad(17,9,u);
  F bed=7.76f+u*.284f+max(0.f,side-2.8f)*.38f+.26f*fbm(u*.48f,v*.46f,3);
  heights[i]=mix(heights[i],bed-.31f*grad(.88f,-.2f,slope[i]),valley);
  rock[i]*=1.f-valley;
 }
 // Smooth just the footprint of smaller settlements into a shallow
 // tangent plane. Retain the shape of the hillside and bypass wet banks.
 for(auto q:villages){
  F h=bilinear(heights,q.x,q.y);
  if(bilinear(slope,q.x,q.y)<.22f)continue;
  F gx=clamp(.24f*(bilinear(heights,q.x+2,q.y)-bilinear(heights,q.x-2,q.y)),-.12f,.12f);
  F gy=clamp(.24f*(bilinear(heights,q.x,q.y+2)-bilinear(heights,q.x,q.y-2)),-.12f,.12f);
  for(int y=int(q.y*S)-31;y<=int(q.y*S)+31;y++)for(int x=int(q.x*S)-31;x<=int(q.x*S)+31;x++){
   int i=ind(x,y); F u=F(x)/S-q.x,v=F(y)/S-q.y;
   F d=sqrt(sq(u+.21f*v)+.88f*sq(v))+.27f*noise(u,v);
   F blend=grad(4.14f,1.07f,d)*grad(.05f,.91f,slope[i]);
   heights[i]=mix(heights[i],h+u*gx+v*gy,blend);
   trees[i]*=1-grad(2.35f,1.f,d);
   rock[i]*=1.f-.96f*blend;
  }
 }
 // Preserve a small building pad, then let its edge run out into
 // asymmetric folds. Blend into the existing drainage below each site.
 for(auto t:terraces){
  int cx=round(t.xy.x*S),cy=round(t.xy.y*S),r=ceil((t.radius+17)*S);
  for(int y=cy-r;y<=cy+r;y++)for(int x=cx-r;x<=cx+r;x++){
   const int i=ind(x,y);
   F u=F(x)/S-t.xy.x,v=F(y)/S-t.xy.y;
   F d=sqrt(u*u+v*v);
   F pad=max(1.22f,t.radius*.54f);
   F lip=grad(pad,pad+4.5f,d);
   F warp=fbm((u+t.xy.x)*.18f,v*.22f,4);
   F run=clamp(5.f+.49f*t.radius,5.2f,8.5f);
   if(t.z>20.f)run=3.5f;
   F flank=d+lip*(warp*1.67f+.21f*u-.16f*v+.037f*u*v/(1.f+d*.11f));
   F a=grad(t.radius+run,pad,flank)*grad(t.radius+16,t.radius+9,d)*grad(0.f,1.f,coast[i]);
   F bank=grad(-1.07f,.45f,rivers[i]);
   F ground=t.z+min(.18f,heights[i]*.008f)-min(.65f,t.z*.147f)*bank;
   ground+=lip*(.29f*warp+.09f*noise(u*.71f,v*.6f));
   heights[i]=mix(heights[i],ground,a);
   trees[i]*=1.f-grad(t.radius+1,pad,flank);
   rock[i]*=1.f-.92f*a;
  }
 }
 // The River Running turns around Dale at the foot of the Mountain.
 // Keep the alluvial shelf below Erebor clear on the Long Lake side.
 for(int y=172*S;y<194*S;y++)for(int x=854*S;x<882*S;x++){
  int i=ind(x,y); F u=F(x)/S-867.09f,v=F(y)/S-181.54f;
  F dist=sqrtf(sq(u*.82f)+sq(v));
  F reach=grad(9.4f,2.4f,dist+.48f*noise(u,v))*grad(-8,-3.3f,v+.26f*u);
  F shelf=2.28f-.035f*v+.17f*max(0.f,-v-2.f)+.07f*noise(u,v);
  heights[i]=mix(heights[i],shelf-.42f*grad(.84f,-.2f,slope[i]),reach);
  rock[i]*=1.f-reach;trees[i]*=1.f-reach;
 }
 // The neck towards Mindolluin touches the shoulder behind the Citadel.
 // Ease the front into farmland and do not lift the banks of the Anduin.
 for(int y=668*S;y<703*S;y++)for(int x=804*S;x<838*S;x++){
  int i=ind(x,y); F u=829.00391f-F(x)/S,v=F(y)/S-685.54687f;
  F bed=grad(1,.14f,ell(u,v,2,0,10.6f,7.8f))*grad(-.95f,-2.f,rivers[i]);
  F rise=grad(4.31f,8.35f,u)*grad(5.1f,1.f,abs(v));
  F spur=5.64f+4.83f*rise+.34f*rise*fbm(u/3,v/3);
  heights[i]=mix(heights[i],spur,bed*grad(-5.4f,-2.8f,u));
  F summit=grad(1,.03f,ell(u,v,9.45f,-1.3f,7.8f,9.6f))*grad(5.75f,9.4f,u);
  heights[i]=max(heights[i],summit*(17.f+3.5f*ridge(u/14,v/14)));
 }
 // Low approaches to the gates open onto the city plain. Preserve the
 // ridgelines beyond the walls to the north, west or east.
 for(auto t:terraces){
  bool gate=t.z==5.6f||t.z==3.1f||t.z==7.1f||t.z==4.4f||t.z==8.6f;
  if(!gate)continue;
  const int cx=round(t.xy.x*S),cy=round(t.xy.y*S),r=ceil(38*S);
  for(int y=cy;y<=cy+r;y++)for(int x=cx-r;x<=cx+r;x++){
   const int i=ind(x,y); F u=F(x)/S-t.xy.x,v=F(y)/S-t.xy.y;
   F w=grad(t.radius+6.6f,t.radius-.5f,abs(u))*grad(1.f,t.radius-.5f,v)*grad(36.f,23.f,v);
   F high=t.z+(t.z==7.1f?.39f:.48f)*max(0.f,v-t.radius)+.27f*max(0.f,abs(u)-t.radius);
   heights[i]=mix(heights[i],min(heights[i],high+.6f*fbm(x/26.f,y/26.f)),w);
  }
 }
 // Helm’s Gate. The Hornburg sits on the western heel of rock while
 // the opposite curtain runs into the eastern spur. Work in the same
 // frame as the fort, turned towards the approach from Deeping-coomb.
 for(int y=581*S;y<611*S;y++)for(int x=594*S;x<625*S;x++){
  int i=ind(x,y);
  F X=F(x)/S-609.375f,Y=F(y)/S-594.140625f;
  F u=.9689124f*X+.247404f*Y,v=-.247404f*X+.9689124f*Y;
  F fault=fbm(u*.8f,v*.46f,4),t=fbm(u*.48f,v*.31f,4);
  F side=abs(u)+.28f*fault;
  F bed=grad(1,.16f,ell(u,v,0,0,10.8f,11.8f));
  F banks=grad(-.11f,-.74f,rivers[i]);
  F floor=6.47f+.12f*min(0.f,v+3.f)+.31f*max(0.f,v-2.f)
         +.52f*banks+.06f*fault;
  // Rampart and ditch at Helm's Dike. Leave the road and watercourse
  // together in the central breach at the mouth of the valley.
  F line=Y+7.61f+.025f*X*X+.088f*t;
  F earth=grad(1.2f,3.6f,abs(X-.8f))*grad(8.13f,5.9f,abs(X));
  floor+=earth*(.87f*grad(.96f,.03f,abs(line))-.32f*grad(.61f,.07f,abs(line+1)));
  heights[i]=mix(heights[i],floor,bed);
  // Splayed ridges enclose the gorge but keep the ramp and stream in
  // full view. The crown of each shoulder tapers back into the range.
  F width=3.0f+.56f*max(0.f,-v-1.6f)-.15f*clamp(v,0.f,5.f);
  F base=width+(u>0?.13f:-.35f);
  F shoulder=grad(base,base+2.04f,side);
  F ridge=grad(1.f,.14f,ell(side,v,5.8f,2.5f,6.77f,10.9f));
  F peak=3.34f+1.12f*t+.68f*fault+1.11f*grad(-1.f,4.4f,v);
  F cliff=shoulder*ridge*grad(.28f,-.5f,rivers[i]);
  heights[i]=mix(heights[i],max(heights[i],floor+peak*cliff),grad(0,.27f,cliff));
  rock[i]=max(rock[i],cliff*(29.f+7.f*fault));
  trees[i]*=1.f-max(bed,cliff);
 }
 freeField(woods);freeField(ranges);freeField(rivers);
}
// Linear facets across a triangular lattice. Each change of plane gives a
// hard arris. Shear and rotate the frame between octaves to break up the grid.
F facet(F x,F y){
 x+=.5f*y;
 const int i=floor(x),j=floor(y);
 F a=x-i,b=y-j;
 return a+b<=1 ? (1-a-b)*hash2(i,j)+a*hash2(i+1,j)+b*hash2(i,j+1)
               : (a+b-1)*hash2(i+1,j+1)+(1-a)*hash2(i,j+1)+(1-b)*hash2(i+1,j);
}
vector<Byte> crags(N);
void fracture(){
 // Leave the engineered benches, stream banks, forest floors and roads
 // intact. The road surface has already been graded against the original relief.
 for(auto t:terraces){
  int cx=round(t.xy.x*S),cy=round(t.xy.y*S),r=ceil((t.radius+4)*S);
  for(int y=cy-r;y<=cy+r;y++)for(int x=cx-r;x<=cx+r;x++){
   F d=sqrt(sq(F(x)/S-t.xy.x)+sq(F(y)/S-t.xy.y))-t.radius;
   crags[ind(x,y)]=max(crags[ind(x,y)],Byte(255*grad(3.55f,.6f,d)));
  }
 }
 field result=heights;
 #pragma omp parallel for schedule(dynamic,12)
 for(int iy=0;iy<H;iy++)for(int ix=0;ix<W;ix++){
  const int i=iy*W+ix;
  const F h=heights[i],x=F(ix)/S,y=F(iy)/S;
  F w=grad(5.5f,14.f,h)*grad(3.1f,10.f,rock[i])*grad(.65f,3.8f,slope[i])
     *grad(-.31f,-1.23f,roads[i])*(1.f-crags[i]/255.f)*grad(.6f,.06f,trees[i]);
  crags[i]=0;
  if(w<=0)continue;
  // Protect the Moria portals and the narrow approach to the Hornburg.
  w*=grad(.72f,1.3f,ell(x,y,603.03f,380.86f,4.55f,5.f))
    *grad(.55f,1.12f,ell(x,y,636.1f,380.8f,5.6f,6.f))
    *grad(.53f,1.f,ell(x,y,609.375f,594.14f,10.f,10.3f));
  crags[i]=Byte(w*255+.5f);
  // Emphasise divides and troughs on the original ridge before splitting
  // them into fins. The two sets of faults cut across one another at an
  // oblique angle. Smaller ribs descend along the dominant strike.
  auto crest=[&](int k){
   return h-.25f*(heights[ind(ix-k,iy)]+heights[ind(ix+k,iy)]+
                   heights[ind(ix,iy-k)]+heights[ind(ix,iy+k)]);
  };
  F edge=clamp(.081f*crest(9)+.13f*crest(3),-.45f,.45f);
  F u=.91f*x-.41f*y+1.23f*noise(x*.13f,y*.13f)+.047f*h;
  F v=.41f*x+.91f*y+1.48f*noise(y*.112f,x*.112f)-.061f*h;
  F a=facet(u*.29f,v*.105f);
  F b=facet(.23f*u+.32f*v,.21f*u-.19f*v);
  F c=facet(.84f*u-.29f*v,.255f*v+.095f*u);
  F d=facet(1.63f*v+.58f*u,-1.23f*u+.44f*v);
  F e=facet(2.84f*u-.8f*v,1.84f*v+.23f*u);
  F spine=.29f-abs(a+.136f*b+.042f*c);
  F spur=.29f-abs(b+.17f*c);
  F flutes=.30f-abs(c+.16f*d);
  F rift=grad(.21f,.007f,abs(b-.23f+.16f*c+.058f*e));
  F block=1.95f*spine+1.08f*spur+.61f*flutes-.47f*rift;
  F ledge=.63f*h+.21f*u-.34f*v+.35f*c+.1f*e;
  F part=ledge-floor(ledge);
  F strata=grad(.39f,.55f,part)-part;
  F exposure=.54f+.25f*noise(u*.17f,v*.14f);
  F broken=h+edge+exposure*(block+.19f*d+.16f*e+.24f*strata+.107f*hash2(ix,iy));
  // Compress only the highest points to avoid flat-topping at the camera ceiling.
  if(broken>38.f)broken=38.f+4.4f*(1.f-expf((38.f-broken)/4.4f));
  result[i]=mix(h,broken,w);
 }
 heights.swap(result);
}
field canopy;
// Use a narrower reconstruction filter on broken rock than on the lowlands.
// Both elevation resolutions use this same surface at their common vertices.
F surfaceHeight(int x,int y){
 int i=ind(x,y);
 F sum=heights[ind(x-1,y)]+heights[ind(x+1,y)]+heights[ind(x,y-1)]+heights[ind(x,y+1)];
 F mean=(heights[i]*4+sum)*.125f;
 F edge=max(crags[i]*(.68f/255.f),.78f*grad(.02f,.38f,canopy[i]));
 return mix(mean,heights[i],edge);
}
#include "passes.h"
// Grade the actual path over the pass. The cut is level across the tread
// and eases back into the hillside. Neighbouring switchbacks share a bank.
void gradeTrack(const Track &track){
 const auto &p=track.points;
 const F radius=track.radius;
 F l=W,r=0,t=H,b=0;
 for(auto q:p){l=min(l,q.x);r=max(r,q.x);t=min(t,q.y);b=max(b,q.y);}
 int x0=floor((l-radius)*S),y0=floor((t-radius)*S);
 int w=ceil((r+radius)*S)-x0+1,h=ceil((b+radius)*S)-y0+1;
 field dist(w*h,100),amount(w*h),sum(w*h);
 for(int j=1;j<p.size();j++){
  auto a=p[j-1],q=p[j];
  F dx=q.x-a.x,dy=q.y-a.y,length=dx*dx+dy*dy;
  if(length<.0000001f)continue;
  for(int y=floor((min(a.y,q.y)-radius)*S);y<=ceil((max(a.y,q.y)+radius)*S);y++)
   for(int x=floor((min(a.x,q.x)-radius)*S);x<=ceil((max(a.x,q.x)+radius)*S);x++){
    F u=F(x)/S-a.x,v=F(y)/S-a.y,s=sat((u*dx+v*dy)/length);
    F d2=sq(u-s*dx)+sq(v-s*dy);
    if(d2>=sq(radius))continue;
    int k=x-x0+(y-y0)*w;
    F weight=1.f/sq(.038f+d2)*sqrtf(length);
    sum[k]+=weight*mix(a.z,q.z,s);
    amount[k]+=weight;dist[k]=min(dist[k],d2);
   }
 }
 for(int y=0;y<h;y++)for(int x=0;x<w;x++){
  int k=x+y*w,i=ind(x+x0,y+y0);
  if(amount[k]==0)continue;
  F d=sqrtf(dist[k]),z=sum[k]/amount[k];
  F cut=min(radius,1.08f+.55f*abs(z-heights[i]));
  F bed=grad(cut,.33f,d)*grad(.12f,.88f,slope[i]);
  F camber=.012f-.057f*min(.4f,d)+.019f*noise(x*.33f,y*.33f);
  heights[i]=mix(heights[i],z+camber,bed);
 }
}
// Fit one road surface to every connected crossing. Sweep a limiting
// grade along the tread from both directions. Water stays at its own
// elevation, and the two authored mountain profiles are applied afterwards.
void easeRoads(){
 vector<int> tread,verge;
 field bed=heights;
 for(int i=W+1;i<N-W-1;i++){
  if(roads[i]<-2.6f||i%W==0||i%W==W-1)continue;
  if(roads[i]>=-.075f)tread.push_back(i);
  else verge.push_back(i);
 }
 for(int pass=0;pass<10;pass++){
  bool changed=false;
  for(int dir:{1,-1})for(int k=0;k<tread.size();k++){
   int i=tread[dir==1?k:tread.size()-1-k];
   if(slope[i]<=0)continue;
   // The final ramp under the Great Gate must meet the existing
   // stone platform before the causeway descends to the Anduin.
   bool ramp=i%W>828*S&&i%W<837*S&&i/W>681*S&&i/W<689*S;
   F limit=(ramp?.435f:.256f+.08f*grad(5,11,heights[i]))/S;
   for(int n:{1,W,W+1,W-1}){
    int j=i-dir*n;
    if(roads[j]<-.075f)continue;
    F hi=bed[j]+limit*(n==1||n==W?1.f:1.414214f);
    if(bed[i]>hi){bed[i]=hi;changed=true;}
   }
  }
  if(!changed)break;
 }
 // Cut into the centre and feather the cut into adjacent banks. Blend
 // nearby shoulders to avoid making a notch between parallel hairpins.
 #pragma omp parallel for schedule(static)
 for(int k=0;k<verge.size();k++){
  int i=verge[k],x=i%W,y=i/W;
  F d=.33f-roads[i],amount=0,total=0;
  int r=ceilf((d+.19f)*S);
  for(int dy=-r;dy<=r;dy+=2)for(int dx=-r;dx<=r;dx+=2){
   int j=ind(x+dx,y+dy);
   if(roads[j]<-.075f)continue;
   F w=1.f/sq(3.f+dx*dx+dy*dy);
   amount+=w*(bed[j]-heights[j]);total+=w;
  }
  if(total>0){
   F cut=amount/total;
   F reach=min(2.93f,1.21f+.85f*abs(cut));
   heights[i]+=cut*grad(reach,.39f,d)*grad(0,.41f,slope[i]);
  }
 }
 for(int i:tread)heights[i]=mix(heights[i],bed[i],grad(0,.41f,slope[i]));
}

#include "falls.h"
#include "gates.h"

// Keep a rolling shelf between the mountains and the old road through
// Hollin. A low ridge with clumps of holly marks the northern approach.
void hollin(){
 for(int iy=326*S;iy<382*S;iy++)for(int ix=561*S;ix<604*S;ix++){
  int i=ind(ix,iy);
  F x=F(ix)/S,y=F(iy)/S,dx=x-589.06f;
  F undulation=fbm(x*.41f,y*.35f,3),grain=facet(x*.49f,y*.68f);
  F spine=y-335.16f+.28f*dx+.64f*undulation;
  F crest=grad(4.12f,.25f,abs(spine))*grad(12,2,abs(dx));
  F bend=587.f-.19f*(y-360)+1.4f*undulation;
  F rim=grad(570,582,x)*grad(bend+11,bend+1,x)*grad(342,351,y)*grad(381,372,y);
  F dry=grad(.1f,2.f,slope[i]);
  F plain=6.9f+.054f*(y-350)+.068f*(x-586)+.48f*undulation+.17f*grain;
  heights[i]=mix(heights[i],min(heights[i],plain),rim*dry)+crest*(1.16f+.18f*grain)*dry;
  rock[i]*=1.f-.86f*rim;
  F stand=grad(.22f,.62f,.72f*undulation+.28f*grain+.21f);
  F clear=grad(1.7f,3.8f,hypotf(x-590.332f,y-349.12f))*grad(1.38f,2.4f,hypotf(dx,y-335.16f));
  trees[i]=max(trees[i],.82f*stand*dry*clear*max(crest,rim)*grad(.02f,-1.23f,roads[i]));
 }
}

// Relax the water surface more strongly across a channel than along its
// current. Anchor mountain pools, falls and engineered crossings. Spread
// the correction over dry gravel as well, so cliffs cannot split a bank.
void riverBeds(){
 vector<int> wet,margin;
 field level=heights;
 for(int i=0;i<N;i++){
  if(slope[i]>2.5f)continue;
  int x=i%W,y=i/W;
  if(x<=2||x>=W-3||y<=2||y>=H-3)continue;
  if((x>628*S&&x<644*S&&y>373*S&&y<386*S)||
     (x>596*S&&x<607*S&&y>377*S&&y<384*S)||
     (x>604*S&&x<616*S&&y>590*S&&y<598*S))continue;
  if(slope[i]<=0){
   if(!current[i].x&&!current[i].y&&coast[i]>1)continue;
   if(coast[i]<-.12f&&slope[i]<-2.6f)continue;
   wet.push_back(i);
   if(coast[i]<=0)level[i]=0;
  }else if(heights[i]>.02f)margin.push_back(i);
 }
 for(int pass=0;pass<6;pass++)for(int dir:{1,-1}){
  for(int k=0;k<wet.size();k++){
   int i=wet[dir>0?k:wet.size()-1-k];
   F along=current[i].x/123.f,down=current[i].y/123.f;
   for(int step:{1,W,W+1,W-1}){
    int j=i-dir*step;
    if(slope[j]>0)continue;
    F forward=abs((step==W?0:step==W-1?-along:along)+(step==1?0:down));
    F limit=.032f+forward*(.136f+.39f*grad(4,17,heights[i]));
    level[i]=min(level[i],level[j]+limit/S);
   }
  }
 }
 #pragma omp parallel for schedule(dynamic,128)
 for(int k=0;k<margin.size();k++){
  int i=margin[k],x=i%W,y=i/W;
  F d=slope[i],z=0,a=0;
  int radius=int(S*(d+.73f));
  for(int u=-radius;u<=radius;u+=2)for(int v=-radius;v<=radius;v+=2){
   int j=ind(x+u,y+v);
   if(slope[j]>0)continue;
   F w=1.f/sq(3.f+u*u+v*v);
   z+=level[j]*w;a+=w;
  }
  if(a<=0)continue;
  F bank=z/a+.24f*d+.10f*d*d;
  F blend=grad(2.42f,0.f,d)*grad(.32f,-.26f,roads[i]);
  // Keep the immediate shore continuous even at fords.
  heights[i]=mix(heights[i],bank,max(blend,grad(.58f,0.f,d)));
 }
 for(int i:wet)heights[i]=level[i];
}

#include "approaches.h"
vector<Byte> foliage,leaders;
// Each crown owns its colour, including the lateral boughs. Layer lobes over
// one another, keeping only the highest sun-facing surface at each sample.
void grove(){
 canopy.resize(N,0);
 foliage.resize(N,0);
 leaders.resize(N,0);
 for(int iy=7;iy<H-7;iy++)for(int ix=7;ix<W-7;ix++){
  int i=iy*W+ix;
  const F chance=hash2(iy+421,ix+224)+1;
  if(trees[i]<.08f||chance>.165f*trees[i]||slope[i]<.61f||roads[i]>-.36f)continue;
  const F x=F(ix)/S,y=F(iy)/S;
  F stand=noise(x*.131f,y*.131f),gap=noise(x*.39f+31,y*.39f);
  if(chance>trees[i]*(.115f+.036f*stand+.076f*gap))continue;
  const F sap=hash2(ix,iy)*.5f+.5f;
  F cold=.16f+grad(425,136,y)*.56f+grad(3,8,heights[i])*.31f
         +noise(x*.031f,y*.031f)*.38f+stand*.19f;
  const bool pine=hash2(ix+983,iy+231)<2*cold-1;
  F hue=sat((pine?.19f:.64f)+.21f*stand+.19f*hash2(ix-417,iy)+dryness[i]*.09f);
  F h=(.61f+.84f*sap+.16f*stand)*(pine?1.12f:.91f);
  F r=(2.11f+1.74f*sap+.53f*hash2(ix+85,iy-21))*(pine?.88f:1.02f);
  F angle=3.141593f*hash2(ix+53,iy);
  // A central leader, surrounded by uneven, successively lower sprays.
  // High firs have a narrow spire. The broad crowns fork out to the sides.
  for(int n=0;n<7;n++){
   F q=hash2(ix+n*37,iy-313),jitter=hash2(ix-103,iy+n*43);
   F turn=angle+n*2.39996f+.38f*q;
   F reach=n?r*(.39f+.066f*n+.12f*jitter):0;
   F u=cosf(turn)*reach,v=sinf(turn)*reach;
   F rad=r*(n?.42f+.08f*q:pine?.48f:.61f);
   F top=h*(n?(pine?.89f-.074f*n:.99f-.046f*n)+jitter*.114f:1.f);
   int cx=round(u),cy=round(v),bound=ceil(rad);
   for(int ry=cy-bound;ry<=cy+bound;ry++)for(int rx=cx-bound;rx<=cx+bound;rx++){
    F d=(sq(rx-u)+sq(ry-v))/(rad*rad);
    if(d>=1.f)continue;
    int j=i+ry*W+rx;
    if(slope[j]<.32f||trees[j]<.024f)continue;
    F edge=hash2(ix+rx*83,iy+ry*39);
    F z=top*(pine?1.f-.53f*sqrtf(d):sqrtf(1.f-d*.71f))*(.95f+.147f*edge);
    z*=grad(.32f,.74f,slope[j])*grad(.024f,.13f,trees[j]);
    if(z>canopy[j]){
     canopy[j]=z;
     foliage[j]=Byte(255*sat(hue+.08f*q));
     // Record only leaders that break through the surrounding canopy.
     // Lateral sprays can hide a shorter tree at the same sample.
     leaders[j]=j==i&&!n?(pine?1+min(2,int(hue*5)):4+min(3,int(hue*4))):0;
    }
   }
  }
 }
 // Cut a narrow corridor at roads. Keep the low-frequency relief of the
 // surrounding hills and remove individual crowns from the road surface.
 field grade=heights;
 #pragma omp parallel for schedule(static)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){
  int i=y*W+x;
  if(roads[i]<-1.3f)continue;
  F sum=0;
  for(int v=-6;v<=6;v+=2)for(int u=-6;u<=6;u+=2)
   sum+=grade[ind(x+u,y+v)]*(8-abs(u))*(8-abs(v));
  heights[i]=mix(grade[i],sum/1024.f,grad(-1.3f,.03f,roads[i]));
  canopy[i]*=grad(-.08f,-.76f,roads[i]);
 }
 freeField(grade);
 easeRoads();
 approachGrades();
 stairsOfTheHold();
 passValley();
 for(const auto &track:tracks){
  if(track.id==20||track.id==1)terracePass(track,track.id==20);
  else gradeTrack(track);
 }
 ereborLanding();
 fracture();
 // Keep a low base of interlocking boughs for the distant forest.
 // At close zoom the individual leaders rise above this layer.
 // Crowns are separate geometry. Leave the actual forest floor at grade
 // so there is no second hill poking through a trunk during a camera turn.
 for(int y=0;y<H;y+=2)for(int x=0;x<W;x+=2){
  F h=surfaceHeight(x,y);
  elevation[(y/2)*(W/2)+x/2]=Byte(clamp(h*6.f+.5f,0.f,255.f));
 }
}
field shadow;
void shadows(){
 shadow.resize(N);
 #pragma omp parallel for schedule(dynamic,16)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){
  int i=y*W+x;
  if(slope[i]<0)continue;
  F shade=-1,occlusion=0;
  for(int k=2;k<450;k+=k/3+1){
   int l=k*2/3;
   int j=ind(x-k,y-l);
   F d=(heights[j]+.61f*canopy[j]-heights[i])*S/k;
   shade=max(shade,d);
   if(k<80)occlusion+=clamp(d,-.6f,.6f);
  }
  shadow[i]=grad(.46f,1.08f,shade)*.79f+clamp(occlusion*.054f,-.2f,.32f);
 }
}
struct Plot {F crop,edge;};
Plot parcels(F x,F y){
 F a=0,dist=1000,next=1000;
 int u=floor(x),v=floor(y);
 for(int iy=v-1;iy<=v+1;iy++)for(int ix=u-1;ix<=u+1;ix++){
  F d=sq(x-ix-.5f-.45f*hash2(ix,iy))+sq(y-iy-.5f-.45f*hash2(iy+828,ix));
  if(d<dist){next=dist;dist=d;a=hash2(ix,iy+170);}
  else next=min(next,d);
 }
 return {a,grad(.093f,.004f,next-dist)};
}
Color terrainColor(F x,F y){
 F h=bilinear(heights,x,y),sd=bilinear(slope,x,y);
 F n=fbm(x/82+10,y/82,7),n2=fbm(x/26,y/26,6),n3=fbm(x/4,y/4,5);
 F fine=hash2(x*T+151,y*T+11);
 F scratch=fbm(x*1.15f,y*1.15f,3);
 sd+=scratch*.17f;
 if(sd<0){
  F sea=bilinear(coast,x,y);
  F depth=grad(0,-62,sea+n*8+n2*4+n3*1.6f);
  Color water=mix(Color{30,133,145},Color{13,54,78},depth);
  water=mix(water,{13,39,67},grad(-55,-95,sea+n2*25+n*30)*.66f);
  water=mix(water,{54,169,168},grad(-18,-1,sd)*.85f);
  F ocean=grad(5,-3,sea);
  F waves=fbm(x/7,y/.72f,4)*9+fbm(x/42,y/3,4)*6;
  water=water+(n*15+n2*9+n3*4+fine*4+waves);
  water=mix(water,{153,218,191},grad(-4,0,sd)*.58f);
  Color river=Color{27,93,105}+(n*16+n3*11+waves*1.7f+fine*6);
  river=mix(river,Color{105,169,159}+(scratch*47),grad(-.67f,0,sd)*.62f);
  // Gravel and broken whitewater are especially visible at the edges of
  // the rivers. Keep the deeper channel darker between those shallows.
  if(ocean<1){
   F shallows=grad(-.69f,-.04f,sd+.11f*scratch);
   F rock=grad(.14f,.54f,scratch+.25f*fine);
   F bankFoam=grad(.33f,.60f,scratch+.23f*noise(.51f*x,4.4f*y));
   river=mix(river,{157,157,122},shallows*.86f*rock);
   river=river+Color{57,71,66}*((bankFoam+rock*.43f)*shallows);
   F falls=grad(1,.01f,ell(x,y,775.7,599.25,2.5,2.8));
   river=mix(river,Color{199,222,215}+waves*2.7f+fine*20,falls);
  }
  water=mix(water,river,1-ocean);
  water=mix(water,{206,233,206},grad(-1.3,0,sd)*(.68f+scratch*.42f)*ocean);
  if(sd> -11&&sea<-1){
   F l=sd+n2*.55f+scratch*.34f;
   F a=abs(l+2.6f),b=abs(l+5.9f);
   water=water+(grad(.47,.1,a)*58+grad(.56,.1,b)*37)*sat(.55f+n3*.94f+scratch*.54f);
  }
  // Mountain pools are in the shadow of their cirques. The Watcher's
  // Pool is darker than Mirrormere, unlike the sandy ocean shallows.
  F westPool=grad(1,.17f,ell(x,y,600.26f,380.95f,3.8,2.1));
  F mirror=grad(1,.22f,ell(x,y,636.1f,380.8f,3.8,4.6));
  water=mix(water,Color{28,55,57}+n3*18+waves*1.6f+fine*4,westPool);
  water=mix(water,Color{37,80,107}+n3*14+waves*1.2f+fine*6,mirror);
  F lake=grad(1,.19f,ell(x,y,772,589.2f,14.f,15.f));
  water=mix(water,Color{49,114,128}+n3*13+waves*1.4f+fine*6,lake*grad(-.03f,-.79f,sd)*.89f);
  return cascadeColor(water,x,y,scratch,fine);
 }
 F dx=0,dy=0;
 for(int k:{1,3,10}){
  F a=k==1?.44f:k==3?.36f:.20f;
  F l=F(k)/S;
  dx+=a*(bilinear(heights,x+l,y)-bilinear(heights,x-l,y))/(2*l);
  dy+=a*(bilinear(heights,x,y+l)-bilinear(heights,x,y-l))/(2*l);
 }
 F mt=bilinear(rock,x,y),dry=bilinear(dryness,x,y),dark=bilinear(gloom,x,y),f=bilinear(trees,x,y);
 F c=bilinear(canopy,x,y);
 F light=(.53f+dx*.72f+dy*.43f)/sqrt(1+dx*dx+dy*dy);
 F shade=bilinear(shadow,x,y);
 F green=grad(1.37,0,ell(x,y,338,267,154,107));
 F mark=grad(1.f,.12f,ell(x,y-.27f*(x-655),655,579,121,73))*grad(8.7f,3.9f,h);
 F pelennor=grad(1.04f,.16f,ell(x,y,834,683,7.3,12.5))*grad(6.f,3.6f,h);
 F marsh=wetlands(x+n3*1.77f,y+n3*2.21f);
 F meadow=grad(1,.05f,ell(x,y,644,608,24,17))*grad(6.7f,3.4f,h);
 F lawn=grad(1,.19f,ell(x,y,768.15,592.1,2.7,4.2));
 F moist=sat(.57f+n*.51f+.41f*n2+.2f*n3-.55f*dry+green*.43f);
 Color base=mix(Color{217,191,118},Color{105,141,68},moist);
 base=mix(base,Color{221,176,104},dry*.64f);
 base=mix(base,Color{155,157,138},grad(190,51,y+n*65));
 base=mix(base,Color{114,76,58},dark);
 base=mix(base,Color{163,163,78}+n3*15,mark*.67f);
 base=mix(base,Color{126,154,70}+n2*17,sat(.72f*meadow+.84f*lawn));
 F pasture=max(green,.91f*pelennor)+grad(5,2,h)*grad(.8f,.26f,dry)*grad(.01,.38,noise(x/80,y/72))*.46f;
 pasture=max(pasture,.83f*grad(1,.17f,ell(x,y,592.87f,579.74f,10.6f,8.4f)));
 pasture=sat(max(pasture,.5f*meadow)*(1-marsh)*(1-lawn));
 if(pasture>.01f&&f<.44f){
  // Separate fields share a hedgerow. The furrows and orchard rows
  // change bearing at the boundary, with light gaps in each hedge.
  F a=.92f*x-.37f*y+n2,b=.37f*x+.92f*y+n3*.2f;
  Plot plot=parcels(a/4.8f,b/3.45f);
  F hedge=plot.edge*sat(.79f+.51f*scratch+.23f*fine);
  F seed=plot.crop;
  F along=seed>.25f?b-.15f*a:seed<-.21f?a+.07f*b:a+.7f*b;
  F row=sin(along*(17+3.1f*seed))*grad(-.4f,.12f,seed);
  F plant=0;
  if(seed<-.51f){
   F m=a*2.02f,k=b*1.77f;
   F ds=sq(m-floor(m)-.5f)+sq(k-floor(k)-.5f);
   plant=grad(.15f,.03f,ds)*grad(-.49f,-.86f,seed);
  }
  F strength=pasture*grad(.5f,.06f,f);
  base=base+Color{34,21,5}*(seed*strength)+(row*10*strength);
  base=mix(base,Color{48,77,39}+scratch*25,strength*sat(.65f*hedge+.69f*plant));
 }
 Color moss=mix(Color{41,81,61},Color{85,119,51},sat(.5f+n+n2*.55f+n3*.75f))+c*13;
 base=mix(base,moss,sat(f*.95f+c*.62f));
 if(marsh>.01f){
  F channel=fbm(x*.57f+n2,y*.77f+n3,4)+n3*.51f+.085f*fine;
  F reed=grad(.42f,.07f,abs(channel+.14f));
  F pond=grad(.27f,.4f,-channel);
  F dead=grad(803,826,x)*grad(622,593,y);
  Color grass=mix(Color{112,133,66},Color{101,99,68},dead)+scratch*47+fine*11;
  Color bog=mix(grass,Color{139,135,81}+n3*16+fine*21,reed);
  bog=mix(bog,mix(Color{55,113,109},Color{37,68,71},dead)+n3*24+noise(x*1.04f,y*3.86f)*16,pond);
  base=mix(base,bog,marsh);
 }
 // Below the snow line, the Stair is cut into rock. Keep the lip of
 // the Firienfeld and the bottom of Harrowdale grass-covered.
 F face=0;
 if(x>643&&x<650&&y>615&&y<630){
  F slope=sqrtf(dx*dx+dy*dy)+.128f*n3+.12f*scratch;
  face=grad(.32f,.92f,slope)*grad(3.42f,1.51f,abs(x-646.51f))*grad(7.f,3.8f,abs(y-622.08f));
 }
 F stone=max(face,grad(4.35,10.6,h+n2+n3+mt*.109f));
 Color crag=mix(Color{136,122,103},Color{91,71,64},dark);
 crag=mix(crag,Color{116,118,123},grad(9,17,h)*.82f);
 F snow=grad(12+n2*2,17+n2*2,h+2*n3-y*.0035f+grad(285,91,y)*4.3f-1.45f*sqrt(dx*dx+dy*dy)+1.2f*scratch)*(1-dark);
 // On exposed faces the snow breaks at the edge of each shelf. Tilt
 // the bedding across the fault direction so it cuts through the ridges.
 const F alpine=max(.85f*face,grad(5.5f,14.f,h)*grad(3.f,11.f,mt)*grad(.3f,1.5f,sd));
 F flake=0,lip=0;
 if(alpine>0){
  F u=.91f*x-.41f*y,v=.41f*x+.91f*y;
  F bed=.66f*h+.21f*u-.34f*v+.28f*n3+.12f*scratch;
  F plates=facet(.92f*u+.26f*v,bed*1.35f);
  F grain=facet(2.82f*v-.83f*u,3.54f*bed+plates*.4f);
  F fall=sqrt(dx*dx+dy*dy)+.47f*plates+.34f*grain+.69f*scratch+.13f*fine;
  const F drift=grad(1.33f,3.8f,fall-.25f*n2);
  snow*=1-alpine*drift*.82f;
  const F fissure=abs(plates+.12f*grain+.055f*fine);
  flake=alpine*(plates*19.f+grain*21.f+fine*8.f-32.f*grad(.107f,0,fissure)
               +19.f*grad(.078f,.01f,abs(fissure-.17f)));
  // Rock protrudes into the light above a crack and occludes its foot.
  F k=.19f;
  F curve=4*h-bilinear(heights,x-k,y)-bilinear(heights,x+k,y)
               -bilinear(heights,x,y-k)-bilinear(heights,x,y+k);
  lip=alpine*clamp(curve,-.43f,.36f);
  crag=mix(crag,Color{106,105,104}+plates*19+grain*7,alpine*.73f*(1-dark));
 }
 F stark=grad(1,.08f,ell(x,y,639.84,630.96,4.1,4.6));
 snow=max(snow,stark*grad(8.1f,12.6f,h+1.6f*scratch));
 crag=mix(crag,Color{253,249,232},snow);
 base=mix(base,crag,stone);
 base=base+(n*14+n2*13+n3*12+fine*6+scratch*(10+stone*21+f*10));
 // Compress direct light at grazing angles. Preserve the rock striations
 // even on steep faces turned completely away from the sun.
 F illumination=(light-.53f)*(.71f+stone*.21f+f*.08f)-shade*(.31f+stone*.13f);
 illumination+=lip*.52f;
 F illum=illumination<-.54f?-.54f+.35f*(illumination+.54f):min(illumination,.55f);
 illum=max(illum,-.915f);
 Color ground=illum<0?mix(base,Color{22,40,52},-illum):mix(base,Color{255,235,171},illum*(.97f-f*.33f));
 ground=ground+max(0.f,illum)*24;
 if(face>0)ground=mix(ground,crag+scratch*39+n3*14,face*.43f);
 if(snow>.04f)ground=mix(ground,Color{159,187,222},sat(-illum)*snow*.35f);
 ground=ground+flake*(1-.67f*snow)+lip*(31-21*snow);
 ground=mix(ground,Color{101,121,139},alpine*.32f*grad(-.27f,-.89f,illum));
 if(stone>.03f){
  F seam=fbm(x*1.35f+.19f*y+.28f*n3,y*.44f+.26f*n2,4);
  F striation=grad(.03f,-.5f,seam)*grad(.1f,1.64f,abs(dx)+abs(dy));
  F weather=seam*13+scratch*10+n3*6+fine*6-striation*(19+16*sat(-illum));
  ground=ground+weather*stone;
 }
 ground=ground+(fine*4+scratch*5)*(1-stone);
 // Resolve leafy highlights independently of the wider hill shading. The
 // hollows between overlapping crowns remain cooler than the upper branches.
 if(c>.01f){
  F hue=foliage[ind(round(x*S),round(y*S))]/255.f;
  F k=1.f/S;
  F left=bilinear(canopy,x-k,y),right=bilinear(canopy,x+k,y);
  F north=bilinear(canopy,x,y-k),south=bilinear(canopy,x,y+k);
  F tip=clamp(4*c-left-right-north-south,-.84f,.94f);
  F facing=(right-left)*.74f+(south-north)*.48f;
  F bud=facet(x*4.4f+y*.7f,y*4.1f-x*1.3f)+fine*.47f;
  F sun=sat(.33f+.37f*facing+.34f*tip+.25f*light-.57f*shade+.29f*bud);
  Color leaf=mix(Color{31,71,55},Color{101,131,55},hue);
  Color low=mix(Color{10,29,25},leaf,.14f+grad(0,.82f,c)*.58f);
  Color high=mix(Color{117,151,98},Color{190,184,81},hue);
  Color crown=mix(low,high,sun*.55f)+bud*(13+14*sun)+7*scratch+n2*8;
  ground=mix(ground,crown,grad(.002f,.136f,c)*grad(.13f,.64f,sd));
 }
 Color shore=mix(ground,Color{233,208,149}+n3*20,grad(1.92f+n3*.61f,0,sd)*.56f);
 if(x>629&&x<644&&y>374&&y<388){
  F bank=grad(1.f,.4f,ell(x,y,636.1f,381.f,6.f,6.f));
  Color shingle=mix(ground,Color{135,132,110}+n3*15+scratch*46+fine*14,grad(1.11f,.07f,sd));
  shore=mix(shore,shingle,bank);
 }
 // Roads have exposed gravel in the two wheel tracks, banking at the
 // edges and a darker strip of grass between the ruts. Carry them all
 // the way down to the meeting point with a bridge or ford.
 F road=bilinear(roads,x+.075f*n3,y+.06f*n2);
 if(y>619&&y<625)road-=.14f*grad(644.41f,645.18f,x)*grad(648.94f,648.f,x);
 if(road>-.21f){
  F climb=grad(5.3f,15.f,h);
  F scuff=facet(x*3.4f+y*.9f,y*3.6f)+fine*.52f;
  road-=climb*(.119f+.046f*n3)+.052f*scratch+.031f*scuff+.015f*n3;
  F wear=grad(.091f,.016f,abs(road-.185f+climb*.056f));
  F verge=grad(-.16f,.12f,road+.05f*scratch)*grad(0,.09f,sd);
  F warm=grad(910,600,x)+green;
  Color dirt=mix(Color{168,146,109},Color{193,158,105},sat(warm));
  dirt=mix(dirt,Color{214,191,148},wear*.79f)+fine*17+n3*17+scratch*18;
  dirt=mix(dirt,Color{151,130,103}+Color{18,22,25}*scuff+wear*19+scratch*27+fine*17,climb*.89f);
  // Carry the blue of the mountain's cast shadow across the gravel.
  // On the exposed edge a few patches of the snowpack extend onto the track.
  F lee=grad(.03f,-.58f,illum)*climb;
  F drift=snow*grad(.147f,.014f,road)*grad(.02f,.47f,n3+.4f*scuff);
  dirt=mix(dirt,Color{48,60,74},.56f*lee);
  dirt=mix(dirt,ground,.52f*drift);
  shore=mix(shore,Color{83,69,37}+scratch*26,verge*(.64f-.21f*climb));
  shore=mix(shore,dirt,grad(.006f,.13f,road+.028f*scratch)*.86f);
 }
 F magma=sqrt(sq(x-917)+sq(y-654));
 if(magma<30){
  shore=mix(shore,Color{45,43,44},grad(30,8,magma)*.64f);
  shore=mix(shore,Color{214,64,14},grad(14,1,magma)*.6f);
  if(magma<3+n3)shore=Color{255,177,49}+scratch*55;
 }
 return shore;
}
// Save independent overlapping tiles and a filtered overview without assembling
// the full 182 megapixel image in RAM. The overlap gives bilinear sampling a border.
extern "C" size_t WebPEncodeRGB(const Byte*,int,int,int,float,Byte**);
extern "C" size_t WebPEncodeLosslessRGB(const Byte*,int,int,int,Byte**);
extern "C" void WebPFree(void*);
// The overview is quantized to 1/6 and samples every other point. Retain
// the native surface here before dropping either precision or resolution.
// One tile covers 487.5 samples. Extra rows at both ends allow filtering
// across the half-sample offset of alternating tiles without a seam.
void relief(const string &path){
 constexpr int side=492;
 #pragma omp parallel for schedule(dynamic)
 for(int i=0;i<192;i++){
  int tx=i%16,ty=i/16;
  vector<Byte> rgb(side*side*3),banks(side*side*3);
  for(int j=0;j<side;j++)for(int k=0;k<side;k++){
   int x=tx*975/2+k-2,y=ty*975/2+j-2;
   F h=surfaceHeight(x,y);
   int v=clamp(int(h*96.f+.5f),0,4080),pos=(j*side+k)*3;
   rgb[pos]=v>>4;
   int tree=ind(x,y);
   // Six samples per atlas unit and a two-sample overlap. The signed
   // distance feeds the same shore profile on both sides of tile edges.
   F bank=slope[tree];
   banks[pos]=clamp(int(128.5f-bank*60),0,255);
   Current flow=current[tree];
   if(bank>.89f||coast[tree]<1.25f)flow={0,0};
   banks[pos+1]=128+int(flow.x);banks[pos+2]=128+int(flow.y);
   int green=int(sat(canopy[tree]*.64f)*31.f+.5f);
   rgb[pos+2]=Byte((green<<3)|(green>=7&&roads[tree]<-.62f?leaders[tree]:0));
   // The spare low nibble marks where the browser may fracture an
   // interpolated half-step. Leave the 12 height bits untouched.
   rgb[pos+1]=((v&15)<<4)|(crags[ind(x,y)]>>4);
  }
  Byte* buf=nullptr;
  size_t size=WebPEncodeLosslessRGB(rgb.data(),side,side,side*3,&buf);
  ofstream out(path+"/relief/"+to_string(tx)+"-"+to_string(ty)+".webp",ios::binary);
  if(!out||!size){cerr<<"Relief encoding failed"<<endl;abort();}
  out.write((char*)buf,size);
  WebPFree(buf);
  size=WebPEncodeLosslessRGB(banks.data(),side,side,side*3,&buf);
  ofstream channels(path+"/banks/"+to_string(tx)+"-"+to_string(ty)+".webp",ios::binary);
  if(!channels||!size){cerr<<"River encoding failed"<<endl;abort();}
  channels.write((char*)buf,size);
  WebPFree(buf);
 }
}
void writeWebp(string file,const vector<Byte>&img,int w,int h,int quality){
 Byte* buf=nullptr;
 size_t size=WebPEncodeRGB(img.data(),w,h,3*w,quality,&buf);
 ofstream out(file,ios::binary);
 if(!out||!size){cerr<<"Encoding failed "<<file<<endl;abort();}
 out.write((char*)buf,size);
 WebPFree(buf);
}
void render(string path){
 vector<Byte> overview(W/2*H/2*3);
 constexpr int edge=975,pad=4,len=edge+pad*2;
 #pragma omp parallel for schedule(dynamic,1)
 for(int ty=0;ty<12;ty++)for(int tx=0;tx<16;tx++){
  vector<Byte> tex(len*len*3);
  for(int j=0;j<len;j++)for(int i=0;i<len;i++){
   const int x=tx*edge+i-pad,y=ty*edge+j-pad;
   Color rgb=terrainColor((x+.5f)/T,(y+.5f)/T);
   int pos=(i+j*len)*3;
   tex[pos]=clamp(rgb.r,0.f,255.f);
   tex[pos+1]=clamp(rgb.g,0.f,255.f);
   tex[pos+2]=clamp(rgb.b,0.f,255.f);
  }
  for(int y=ty*edge;y<(ty+1)*edge;y++)for(int x=tx*edge;x<(tx+1)*edge;x++){
   if(x%4||y%4)continue;
   for(int k=0;k<3;k++){
    int sum=0;
    for(int j=0;j<4;j++)for(int i=0;i<4;i++)sum+=tex[(x-tx*edge+pad+i+(y-ty*edge+pad+j)*len)*3+k];
    overview[(y/4*3900+x/4)*3+k]=(sum+8)/16;
   }
  }
  writeWebp(path+"/detail/"+to_string(tx)+"-"+to_string(ty)+".webp",tex,len,len,90);
  if(tx==15)cerr<<"Row "<<ty<<" ready"<<endl;
 }
 writeWebp(path+"/terrain.webp",overview,3900,2925,94);
}
int main(int argc,char**argv){
 contours();build();hollin();riverBeds();cascadeSteps();mountainGates();grove();
 relief(argc>1?argv[1]:".");
 if(argc>2&&string(argv[2])=="--relief-only")return 0;
 shadows();
 ofstream("elevation.raw",ios::binary).write((char*)elevation.data(),elevation.size());
 ofstream("water.raw",ios::binary).write((char*)water.data(),water.size());
 cerr<<"Geometry ready"<<endl;
 render(argc>1?argv[1]:".");
}
