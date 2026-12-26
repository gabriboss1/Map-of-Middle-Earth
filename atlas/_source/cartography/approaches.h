// The generic road grade runs through each town's centre. The masonry
// starts further out on its hillside. Keep a shoulder under the outer
// bastions and blend the grade into the actual road beyond each gate.
void approachGrades(){
 const F gx=829.00390625f,gy=685.546875f,g=at(heights,gx,gy);
 for(int iy=680*S;iy<691*S;iy++)for(int ix=829*S;ix<837*S;ix++){
  int i=ind(ix,iy);
  F x=F(ix)/S-gx,y=F(iy)/S-gy;
  // Follow the turn of the road towards the bend at the
  // river. Give the bank the same grade without raising the Anduin.
  F across=abs(y-.32f*max(0.f,x-2.65f));
  F bench=g-.12f-.53f*max(0.f,x-1.94f)-.09f*across;
  F w=grad(.05f,1.56f,x)*grad(6.23f,4.24f,x)*grad(3.43f,.51f,across)*grad(0.f,1.26f,slope[i]);
  heights[i]=mix(heights[i],max(heights[i],bench),w);
 }
 const F ex=641.11328125f,ey=608.10546875f,e=at(heights,ex,ey);
 for(int iy=603*S;iy<609*S;iy++)for(int ix=638*S;ix<645*S;ix++){
  int i=ind(ix,iy);
  F x=F(ix)/S-ex,n=ey-F(iy)/S;
  // Edoras has a short level forecourt between the palisade and
  // the lateral track. Taper it before the ford on the west.
  F d=abs(x),bench=e-.068f-.175f*max(0.f,n-1.f)-.199f*max(0.f,d-.57f);
  F w=grad(.04f,1.34f,n)*grad(4.44f,3.04f,n+.25f*max(0.f,-x))*grad(2.61f,.65f,d)*grad(0.f,.85f,slope[i]);
  heights[i]=mix(heights[i],max(heights[i],bench),w);
 }
}
