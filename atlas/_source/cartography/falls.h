// The spring at Wellinghall feeds one continuous descent to the Entwash.
// The downstream projection increases through every bend of this stream.
// Anchor both the source and the confluence, then spend part of the
// available fall at the curtain. Never raise a ledge above its headwater.
void wellinghall(){
 for(int iy=475*S;iy<520*S;iy++)for(int ix=618*S;ix<656*S;ix++){
  int i=ind(ix,iy);
  F x=F(ix)/S,y=F(iy)/S,bank=max(0.f,slope[i]);
  F t=.848f*(x-625.879f)+.53f*(y-482.422f);
  F spread=mix(2.6f,1.3f,grad(3.f,10.f,t));
  F reach=grad(spread,.19f,bank)*grad(41.1f,39.86f,t);
  if(reach<=0.f)continue;
  F ledge=grad(.03f,1.05f,bank),grain=fbm(x*1.19f,y*.94f,3);
  F q=t+ledge*grain*.39f,run=.277f+.38f*bank;
  F h=4.36f+grad(run,-run,q)*1.84f+.088f*max(0.f,-t)
      -.114f*clamp(t,0.f,8.f)-.157f*clamp(t-8.f,0.f,8.f)
      -.056f*clamp(t-16.f,0.f,24.88f);
  F bluff=grad(1.95f,.25f,abs(q));
  h+=bank*.33f+ledge*(bank*.48f+.28f*grain+.21f*facet(x,y*2.7f)+.65f*bluff);
  heights[i]=mix(heights[i],h,reach);
  rock[i]=max(rock[i],22.f*reach*bluff);
  trees[i]*=1.f-reach*grad(1.13f,.25f,bank)*bluff;
 }
}

// Drops are part of the continuous heightfield. Extend each lip into the
// banks, varying the reach of the rocky flanks to break a straight wall.
void cascadeSteps(){
 // Raise the perched lake and all three hills by the same amount. The
 // Anduin falls to the low floodplain above the mouth of the Entwash.
 for(int iy=552*S;iy<609*S;iy++)for(int ix=744*S;ix<800*S;ix++){
  int i=ind(ix,iy); F x=F(ix)/S,y=F(iy)/S;
  F u=x-775.684f,v=y-599.219f;
  F room=grad(552,575,y)*grad(609,604,y)*grad(24,12,abs(x-771-.21f*(y-590)));
  F bank=max(0.f,slope[i]);
  F noiseA=fbm(x*.57f,y*.81f,3);
  F q=.41f*u+.912f*v+.048f*noiseA+.39f*noiseA*grad(.09f,1.3f,bank);
  F scallop=.082f*noise(4.81f*u,3.8f*v)+.14f*noise(1.43f*u,1.96f*v);
  F run=.305f+.076f*noise(2.36f*u,3.48f*v)+min(4.5f,bank)*.39f,cut=grad(run,-run,q+scallop);
  F top=max(0.f,3.15f-min(2.4f,max(0.f,576.1f-y)*.154f));
  F tail=grad(606.5f,601.f,y)*.66f;
  F lift=mix(tail,top,cut);
  heights[i]+=room*lift;
  if(abs(q)<3.15f&&abs(u)<6.4f){
   F outcrop=grad(.03f,1.34f,bank)*grad(3.13f,.77f,abs(q))*grad(6.39f,3.3f,abs(u));
   heights[i]+=outcrop*(.92f+.88f*noiseA+.29f*facet(x*.94f,y*1.55f));
   rock[i]=max(rock[i],outcrop*22.f);
   trees[i]*=1-outcrop;
  }
 }
 // axis = unit downhill vector. X and Y anchor the visible curtain.
 // Shape two drops at Erebor and a pair of smaller ledges on the Sirannon.
 struct Site {F x,y,dx,dy,r;};
 wellinghall();
 const Site fall[]={{864.80f,173.90f,.8f,.6f,7.f},{597.949f,382.129f,-.94f,.342f,5.6f},
                    {842.969f,647.461f,-1,0,9.f}};
 for(int j=0;j<3;j++){
  const auto &p=fall[j];
  for(int iy=int((p.y-p.r)*S);iy<=(p.y+p.r)*S;iy++)for(int ix=int((p.x-p.r)*S);ix<=(p.x+p.r)*S;ix++){
   int i=ind(ix,iy); F x=F(ix)/S,y=F(iy)/S;
   F t=(x-p.x)*p.dx+(y-p.y)*p.dy,u=(x-p.x)*p.dy-(y-p.y)*p.dx;
   F ripple=fbm(x*1.19f,y*.94f,3);
   // The west-facing curtain opens into the oval Forbidden Pool.
   if(j==2&&t>0&&t<2.6f){
    F bowl=.68f*(sqrt(ell(x,y,841.90f,647.48f,.94f,.67f))-1)+.055f*ripple;
    slope[i]=min(slope[i],bowl);
    if(!(iy&1)&&!(ix&1)&&slope[i]<0)water[(iy/2)*3900+ix/2]=2;
   }
   F bank=max(0.f,slope[i]),rim=grad(.02f,1.4f,bank);
   F turn=t+(.085f+.23f*rim)*ripple+.057f*noise(3.43f*u,4.52f*t),run=.267f+.28f*min(3.f,bank);
   F reach,z;
   if(j==0){
    reach=grad(-4.75f,-2.62f,t)*grad(6.6f,4.2f,t)*grad(3.7f,.06f,bank);
    z=2.06f+grad(2.15f+run,2.15f-run,turn)*2.65f+grad(run,-run,turn)*2.45f
      +max(0.f,2.81f-t)*.134f;
   }else if(j==1){
    reach=grad(-1.9f,-.65f,t)*grad(5.3f,2.84f,t)*grad(2.1f,.11f,bank)*grad(.16f,-.56f,roads[i]);
    z=10.14f+grad(1.46f+run,1.46f-run,turn)*.86f+grad(run,-run,turn)*1.43f
      +clamp(3.3f-t,0.f,3.8f)*.104f;
   }else{
    reach=grad(-7.74f,-5.27f,t)*grad(8.9f,6.35f,t)*grad(2.45f,.13f,bank);
    z=2.17f+grad(run,-run,turn)*1.57f+max(.0f,-t)*.102f-max(0.f,t-2.1f)*.156f;
   }
   if(reach<=0)continue;
   F rockFace=grad(2.16f,.19f,abs(turn))+.61f*grad(1.37f,.2f,abs(turn-2.15f));
   z+=bank*.33f+rim*(.52f*bank+.46f*ripple+.22f*facet(x,y*2.7f)+.75f*rockFace);
   heights[i]=mix(heights[i],z,reach);
   rock[i]=max(rock[i],22.f*reach*rim*rockFace);
   trees[i]*=1-reach*grad(1.13f,.25f,bank);
  }
 }
}

Color cascadeColor(Color water,F x,F y,F scratch,F fine){
  // Distinct whitewater in both the close and overview textures. Use
  // world coordinates so the small rivulets also meet across tile edges.
  if((x>771&&x<780&&y>596&&y<603)||(x>861&&x<870&&y>171&&y<178)
    ||(x>593&&x<601&&y>380&&y<386)||(x>840&&x<845&&y>645&&y<650)
    ||(x>623&&x<629&&y>480&&y<485)){
   F q,r;
   if(y>630){q=842.969f-x;r=647.461f-y;}
   else if(y>570){q=(x-775.684f)*.41f+(y-599.219f)*.912f;r=(x-775.684f)*.912f-(y-599.219f)*.41f;}
   else if(y>460){q=(x-625.879f)*.848f+(y-482.422f)*.53f;r=(x-625.879f)*.53f-(y-482.422f)*.848f;}
   else if(y>350){q=(x-597.949f)*(-.94f)+(y-382.129f)*.342f;r=(x-597.949f)*.342f+(y-382.129f)*.94f;if(q>.79f)q-=1.46f;}
   else{q=(x-864.80f)*.8f+(y-173.90f)*.6f;r=(x-864.80f)*.6f-(y-173.90f)*.8f;if(q>1.12f)q-=2.15f;}
   F filaments=fbm(8.7f*r,.92f*q,4),churn=noise(11.f*q,13.f*r);
   F white=grad(-.67f,-.19f,q)*grad(1.43f,.34f,q+.27f*scratch);
   Color spray=mix(Color{57,119,128},Color{221,244,235},sat(.68f+.59f*filaments));
   spray=spray+(churn*22+fine*13+grad(.1f,.42f,q)*24);
   water=mix(water,spray,white*.91f);
  }
  return water;
}
