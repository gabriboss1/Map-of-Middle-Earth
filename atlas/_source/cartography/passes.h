// The road follows a mountain face. Build that face independently of the
// centre line, so the downhill edge never has to carry an isolated embankment.
void stairsOfTheHold(){
 for(int v=614*S;v<630*S;v++)for(int u=642*S;u<655*S;u++){
  int i=ind(u,v);
  F x=F(u)/S, y=F(v)/S, q=y-622.08f;
  F w=grad(642.6f,644.5f,x)*grad(654.f,649.7f,x)*grad(7.5f,2.4f,abs(q))*grad(.05f,.89f,slope[i]);
  if(!w)continue;
  F seam=facet(.91f*x-.43f*y,.55f*y)+.35f*facet(2.4f*x,.91f*y);
  F fang=grad(.04f,1.08f,-roads[i]);
  F slide=(.17f*seam+.22f*noise(.51f*y,.2f*x))*fang;
  F toe=645.14f+slide+grad(1.94f,6.1f,abs(q))*(.62f+noise(y*.68f,3.8f)*.42f);
  F t=sat((x-toe)/2.51f);
  F plane=mix(t,fade(t),.27f);
  F h=3.72f+3.32f*plane;
  F bluff=grad(.02f,.22f,t)*grad(1.f,.8f,t);
  F gate=grad(1.05f,.43f,abs(x-647.74f))*grad(1.26f,.27f,abs(y-623.48f));
  h+=fang*(.27f*seam*bluff+.063f*seam+.71f*gate)+.033f*noise(x*2.7f,y*3.1f);
  // A level field continues east behind the lip of the cliff.
  F field=grad(647.45f,648.06f,x)*grad(650.64f,649.42f,x)*grad(2.72f,1.15f,abs(y-623.56f));
  heights[i]=mix(heights[i],mix(h,7.045f+.043f*seam,field),w);
  rock[i]=mix(rock[i],1.61f+bluff*(16.f+4.f*seam)+gate*6.f,w);
  trees[i]*=1.f-w;
 }
}

// Coordinates of a broad hanging valley across the Misty Mountains.
// The western flank faces the Bruinen. Its opposite wall takes over
// on the descent toward the Anduin. Interpolate ridges, not road bends.
void passValley(){
 const Station axis[]={
  {626,258,4.7},{631,257.35,4.88},{634,256.4,5.63},{636,257.25,7.36},
  {637.45,254.7,10.14},{640,254.8,13.13},{643,251.98,15.92},
  {646,251.85,18.64},{649,250.7,20.54},{652,251.65,22.43},
  {656,251.83,23.12},{660,251,23.86},{663,250,22.6},
  {666.5,247.66,20.77},{668.18,247.9,17.92},{670.2,247.3,14.22},
  {673,246,12.67},{676,246,11.05},{681,247,9.24},{686,246.6,8.35},
  {691,247,7.09},{696,245.5,6.14},{701,246,5.16},{707,245.2,4.03}};
 int k=1;
 for(int u=627*S;u<707*S;u++){
  F x=F(u)/S;
  while(axis[k].x<x)k++;
  Station a=axis[k-1],b=axis[k];
  F t=(x-a.x)/(b.x-a.x);
  F center=mix(a.y,b.y,t),elev=mix(a.z,b.z,t);
  F ascent=grad(628.7f,635.f,x)*grad(707.f,700.f,x);
  F west=grad(664,648,x);
  for(int v=232*S;v<273*S;v++){
   int i=ind(u,v); F y=F(v)/S,q=y-center;
   F dry=grad(.07f,1.56f,slope[i]);
   F blend=grad(11.5f,3.86f,abs(q))*ascent*dry;
   if(blend<.0001f)continue;
   F rough=facet(.55f*x+.69f*y,.26f*y)+.41f*facet(1.17f*x,1.11f*y);
   F ribs=1.38f*(ridge(.38f*x+.16f*y,.077f*y)-.42f)+rough*.52f;
   F density=grad(.36f,3.41f,abs(q))*.68f+grad(-.11f,-1.23f,roads[i])*.32f;
   F scarp=grad(630.f,646.f,x)*grad(686.f,664.f,x);
   F rises=mix(-.47f,.56f,west)*q+scarp*.24f*abs(q);
   F high=grad(1.87f,7.65f,abs(q))*(1.9f+3.1f*scarp+1.6f*rough);
   F bed=elev+rises+high+density*(ribs+.69f*noise(x*.36f,y*.25f));
   // Preserve the outer summits, then fan the shoulder out below
   // the pass. There is deliberately no second hollow below the tread.
   F ridgeSide=grad(2.f,6.4f,abs(q))*grad(-.58f,1.9f,rises);
   bed+=ridgeSide*max(0.f,heights[i]-bed)*.68f;
   heights[i]=mix(heights[i],bed,blend);
   rock[i]=max(rock[i],blend*grad(4.4f,11.2f,elev)*(11.f+4.f*ribs));
   trees[i]*=1.f-blend*grad(5.5f,11.4f,elev);
  }
 }
}

// Soften deviations from the underlying slope over a broad neighbourhood.
// Diffusing height *corrections* preserves the strata of the surrounding
// land. An isolated positive ridge would result from feathering the absolute
// height only within the width of the trail.
void terracePass(const Track &track,bool stair){
 int x0=(stair?642:625)*S,y0=(stair?614:236)*S;
 int w=(stair?12:85)*S,h=(stair?16:31)*S;
 field diff(w*h),dst(w*h),weight(w*h),sum(w*h),fixed(w*h),temp(w*h);
 const auto &p=track.points;
 F rad=stair?.35f:.47f;
 fill(dst.begin(),dst.end(),rad);
 for(size_t j=1;j<p.size();j++){
  auto a=p[j-1],b=p[j];
  F dx=b.x-a.x,dy=b.y-a.y,len=hypotf(dx,dy);
  if(len<.00001f)continue;
  for(int v=floor((min(a.y,b.y)-rad)*S);v<=ceil((max(a.y,b.y)+rad)*S);v++)
   for(int u=floor((min(a.x,b.x)-rad)*S);u<=ceil((max(a.x,b.x)+rad)*S);u++){
    int x=u-x0,y=v-y0;
    if(x<1||x>=w-1||y<1||y>=h-1)continue;
    F px=F(u)/S-a.x,py=F(v)/S-a.y,t=sat((px*dx+py*dy)/(len*len));
    F d=hypotf(px-t*dx,py-t*dy);
    if(d>=rad)continue;
    int o=x+y*w;
    F g=len/sq(.004f+d*d);
    dst[o]=min(dst[o],d);weight[o]+=g;
    sum[o]+=g*mix(a.z,b.z,t);
   }
 }
 for(int y=1;y<h-1;y++)for(int x=1;x<w-1;x++){
  int o=x+y*w,i=ind(x+x0,y+y0);
  if(weight[o]<=0)continue;
  diff[o]=sum[o]/weight[o]-heights[i];
  fixed[o]=grad(rad,stair?.105f:.173f,dst[o]);
 }
 field goal=diff;
 for(int pass=0;pass<(stair?40:265);pass++){
  for(int y=1;y<h-1;y++)for(int x=1;x<w-1;x++){
   int o=x+y*w,i=ind(x+x0,y+y0);
   F mean=(diff[o-1]+diff[o+1]+diff[o-w]+diff[o+w])*.25f;
   temp[o]=mix(mean,goal[o],fixed[o])*grad(.02f,.56f,slope[i]);
  }
  diff.swap(temp);
 }
 for(int y=1;y<h-1;y++)for(int x=1;x<w-1;x++){
  int o=x+y*w;
  heights[ind(x+x0,y+y0)]+=diff[o];
 }
}

