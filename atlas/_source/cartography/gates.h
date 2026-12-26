// Gate positions match dist/siting.js. Cut the entrances in the relief so
// the rock stays part of the world even while the building layer is hidden.
void mountainGates(){
 // The Morannon looks out over Dagorlad. The road runs through the
 // gate into Udûn, while two continuous divides tie the outer curtain
 // back into the Ephel Dúath on the west and the Ered Lithui on the east.
 const P west[]={{878.52f,597.95f},{874.1f,601.4f},{871.7f,602.4f},{868.6f,607.5f},
                 {866.1f,609.8f},{866.8f,613.1f},{863.9f,618.3f},{865.4f,622.6f},
                 {864.7f,627.f},{866.3f,632.6f}};
 const P east[]={{878.52f,597.95f},{884.4f,595.4f},{887.3f,595.9f},{890.6f,595.3f},
                 {893.2f,598.5f},{898.2f,599.4f},{901.8f,603.3f},{906.2f,605.8f}};
 for(int iy=576*S;iy<647*S;iy++)for(int ix=850*S;ix<920*S;ix++){
  const int i=ind(ix,iy);
  F X=F(ix)/S,Y=F(iy)/S,x=X-878.515625f,y=Y-597.94921875f;
  F u=cosf(2.57f)*x+sinf(2.57f)*y,v=-sinf(2.57f)*x+cosf(2.57f)*y;
  F r=hypotf(x,y),d=abs(u);
  F folds=.74f*facet(.46f*x,.37f*y)+.45f*facet(1.43f*x,.71f*y)
           +.43f*(ridge(.72f*x-.24f*y,.28f*y)-.44f);
  F warp=grad(4,17,r);
  F a=X+warp*(1.12f*fbm(x*.33f,y*.22f,3)+.55f*folds);
  F b=Y+warp*(1.38f*fbm(y*.21f,x*.23f,3)+.47f*folds);
  auto distanceTo=[&](const auto& points){
   F distance=10000;
   P p=points[0];
   for(unsigned j=1;j<sizeof(points)/sizeof(P);j++){
    P q=points[j]; F dx=q.x-p.x,dy=q.y-p.y;
    F t=sat(((a-p.x)*dx+(b-p.y)*dy)/(dx*dx+dy*dy));
    distance=min(distance,sq(a-p.x-t*dx)+sq(b-p.y-t*dy));p=q;
   }
   return sqrtf(distance);
  };
  F side=min(distanceTo(west),distanceTo(east));
  F apron=grad(4.35f,1.98f,abs(v))*grad(5.3f,2.38f,d);
  // Keep the summit ridge at full relief where the two walls disappear
  // into it. Between the towers the paving sits on a level sill.
  F crest=grad(3.21f,7.44f,d-.085f*side+.38f*folds);
  F width=6.9f+4.4f*warp;
  F spur=grad(width,.19f,side)*crest*grad(.1f,-1.7f,roads[i]);
  F blend=grad(641.f,629.f,Y)*grad(915.f,902.f,X);
  F floor=8.64f+.014f*folds;
  F crown=6.3f+4.2f*warp+1.67f*folds+1.43f*facet(.31f*y,.23f*x)+1.85f*ridge(.23f*y,.33f*x);
  F peak=floor+spur*crown;
  // A shallow, sloping saddle through the pass separates the two ranges.
  // Leave the central floor of Udûn clear on the far side of the wall.
  F approach=grad(10.2f,2.52f,d)*grad(15.f,4.2f,v)*grad(-17.f,-5.f,v);
  F valley=grad(1.f,.23f,ell(X,Y,886.8f,613.f,11.8f,14.f));
  F trough=8.64f-.113f*max(0.f,v-3.1f)-.061f*max(0.f,-v-3.5f)+.12f*folds;
  F h=mix(heights[i],min(heights[i],trough+.7f+.46f*folds),valley);
  h=mix(h,trough,approach);
  h=mix(h,max(h,peak),blend*grad(0,.35f,spur));
  heights[i]=mix(h,floor,apron);
  rock[i]=max(rock[i]*(1-.72f*max(valley,approach)),spur*blend*36.f);
  gloom[i]=max(gloom[i],grad(15,4,r)*.79f);
  trees[i]*=1.f-max(grad(14,3,r),sat(4.f*spur)*blend);
 }
 // Constrict the Celduin to the central arch. It fans out into the
 // original channel just before the first fall. Keep the current from
 // the traced river, replacing its full valley width at the outlet.
 for(int iy=169*S;iy<177*S;iy++)for(int ix=858*S;ix<866*S;ix++){
  int i=ind(ix,iy);
  F x=F(ix)/S-861.05f,y=F(iy)/S-172.05f;
  F t=.8f*(x-3.75f)+.6f*(y-1.85f);
  F flow=grad(-.39f,-1.23f,t)*grad(3.2f,2.1f,abs(y-.8f));
  if(flow<=0)continue;
  F radius=.442f+.7265f*grad(.64f,3.54f,x);
  F bank=max(slope[i]+1.1685f-radius,.48f-y);
  slope[i]=mix(slope[i],bank,flow);
  if(!(iy&1)&&!(ix&1))water[(iy/2)*3900+ix/2]=slope[i]<0?2:0;
  if(y<1.46f&&abs(x)<.79f)current[i]={0,123};
 }
 // The mountain returns behind the two gate jambs.
 for(int iy=161*S;iy<185*S;iy++)for(int ix=847*S;ix<871*S;ix++){
  int i=ind(ix,iy);
  F x=F(ix)/S-861.05f,y=F(iy)/S-172.05f;
  F dry=grad(.025f,.79f,slope[i]);
  F mask=grad(-13.8f,-5.f,x)*grad(7.85f,1.53f,x)*grad(-7.3f,-3.15f,y)*grad(10.3f,4.2f,y)*dry;
  if(mask<=0)continue;
  F seam=.86f*facet(x*.49f+y*.62f,y*.51f)+.45f*facet(x*1.35f,y*1.36f)+.41f*ridge(x,y);
  F recess=.35f+.29f*seam+.055f*noise(x*5.7f,y*3.1f);
  F setback=max(0.f,abs(x)-1.04f);
  F face=max(.0f,-y-recess+.43f*setback);
  F apron=9.16f-.85f*max(.0f,y-.83f)+.52f*max(.0f,-x-1.6f);
  F cliff=face*4.74f;
  F h=apron+cliff+grad(.56f,2.45f,abs(x)+abs(y))*seam;
  // A knuckled spine breaks the flat lip left by the old summit pad.
  F crest=grad(-.69f,-3.25f,y);
  F high=heights[i]+crest*(.92f+1.15f*seam+1.78f*ridge(x*.71f,y*.53f));
  F cut=min(high,max(1.7f,h));
  F landing=grad(3.64f,1.09f,abs(x))*grad(3.15f,.74f,y)*grad(-4.f,-.97f,y);
  F target=mix(cut,max(cut,min(h,22.f)),landing);
  heights[i]=mix(heights[i],target,mask);
  rock[i]=max(rock[i],mask*(13.f+13.f*grad(.38f,2.64f,cliff)));
  trees[i]*=1.f-mask;
 }
}

// The doorway rests on a dry sill. Its projecting landing spans a
// lower river channel and meets the switchback on the western bank.
void ereborLanding(){
 for(int iy=169*S;iy<177*S;iy++)for(int ix=857*S;ix<866*S;ix++){
  int i=ind(ix,iy);
  F x=F(ix)/S-861.05f,y=F(iy)/S-172.05f;
  F w=grad(-2.94f,-1.36f,x)*grad(3.12f,1.31f,x)*grad(-2.39f,-1.25f,y)
     *grad(2.07f,1.14f,y);
  F granite=facet(x*1.72f-y*.47f,.92f*y);
  F rear=max(0.f,-y-.205f+.18f*max(0.f,-x-1.08f)+.078f*granite);
  F floor=9.16f-.34f*max(.0f,y-.30f)-.334f*max(.0f,-x-.03f);
  F h=floor+5.25f*rear+.19f*granite*grad(.5f,1.32f,rear);
  heights[i]=mix(heights[i],h,w);
  F t=.8f*(x-3.75f)+.6f*(y-1.85f);
  F waterline=7.5365f-.134f*t;
  F carve=grad(.40f,.012f,slope[i])*grad(-.42f,-.89f,t);
  heights[i]=mix(heights[i],waterline,carve);
  rock[i]=mix(rock[i],3.f+21.f*grad(.08f,.77f,rear),w);
 }
}
