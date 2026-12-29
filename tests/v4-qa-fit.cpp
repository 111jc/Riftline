// Offline joint fit for the user's RIFTLINE models. Only a game-asset test.
// Uses the exact triangle BVH and nearest-point routines of the independent scan.
#define main ReplayDriver
#include "v4-qa-surfaces.cpp"
#undef main
#include <random>
inline float sq(float x){return x*x;}
inline V unit(V x){return x*(1.f/max(1e-8f,x.len()));}
inline float pos(float x){return max(0.f,x);}
struct Finger {V p[4];};
struct Shape {
 V u[3],x[3],y[3];float lens[3],radius[3],angle[2];
};
static constexpr float radii[5][3]={
 {10.0f,9.f,7.7f},{10.2f,9.2f,7.7f},{9.6f,8.5f,7.1f},{8.8f,7.9f,6.6f},{11.8f,10.5f,8.9f}};
float jointAngle(V a,V b){return acosf(clamp(a.dot(b),-1.f,1.f));}
struct Frame {
 Part surface;Finger hands[10],original[10];Shape shape[10];
 int id,grip,flags;V pivot,wrist;
 void setup(){
  for(int i=0;i<10;i++){
   auto& t=shape[i];const auto& f=hands[i];original[i]=f;
   for(int j=0;j<3;j++){
    auto d=f.p[j+1]-f.p[j];
    t.lens[j]=d.len();t.u[j]=unit(d);t.radius[j]=radii[i%5][j];
    if(j>0)t.angle[j-1]=jointAngle(t.u[j-1],t.u[j]);
   }
   V normal=t.u[0].cross(t.u[1]);
   if(normal.len()<.08f)normal=t.u[0].cross(t.u[2]);
   if(normal.len()<.08f)normal=t.u[0].cross(abs(t.u[0].y)<.9f?V{0,1,0}:V{0,0,1});
   for(int j=0;j<3;j++){
    t.x[j]=unit(normal.cross(t.u[j]));t.y[j]=unit(t.u[j].cross(t.x[j]));
   }
  }
 }
};
struct Score{
 float value=0,minDistance=1e6f,span=0,displacement=0;
 int centres=0;
};
using Vars=array<float,6>;
struct Candidate {Vars v{};Finger finger{};Score score{};};

float segmentGap(V a,V u,float l,V b,V v,float m){
  V delta=b-a;
  float du=delta.dot(u),dv=delta.dot(v),p=u.dot(v);
  const float w=1-p*p;
  float s=w<.000001f?0:clamp((du-p*dv)/w,0.f,l);
  float t=clamp(p*s-dv,0.f,m);
  s=clamp(du+p*t,0.f,l);
  return (a+u*s-b-v*t).len();
}
struct Optimize {
  Frame& f;int i;
  const Finger& init;
  const Shape& t;
  vector<int> similar;
  std::minstd_rand gen;
  Optimize(Frame& frame,int index):f(frame),i(index),init(f.original[index]),t(f.shape[index]),
    gen(1907+frame.id*24+frame.grip*131+i){
    for(int k=0;k<10;k++)if(k!=i&&(init.p[0]-f.hands[k].p[0]).len()<192)similar.push_back(k);
  }
  Candidate evaluate(const Vars& vars,float limit=1e10f){
    Candidate c;c.v=vars;
    auto& a=c.finger;auto& s=c.score;
    auto& cost=s.value;
    V dir[3];a.p[0]=init.p[0];
    for(int j=0;j<3;j++){
      float x=c.v[j*2],y=c.v[j*2+1];
      dir[j]=unit(t.u[j]+t.x[j]*x+t.y[j]*y);
      a.p[j+1]=a.p[j]+dir[j]*t.lens[j];
      const float move=(a.p[j+1]-init.p[j+1]).len();
      s.displacement=max(s.displacement,move);
      cost+=sq(move)*.065f+64*sq(x)+145*sq(y);
      cost+=40*sq(pos(move-(j==0?15.f:20.f)));
      cost+=4000*sq(pos(abs(x)-.55f))+6500*sq(pos(abs(y)-.34f));

      if(j){
        float angle=jointAngle(dir[j-1],dir[j]),dev=angle-t.angle[j-1];
        cost+=128*sq(dev)+4500*sq(pos(abs(dev)-.51f));
        cost+=11000*sq(pos(angle-max(t.angle[j-1]+.02f,1.72f)));
        const V bend=dir[j-1].cross(dir[j]),old=t.u[j-1].cross(t.u[j]);
        if(old.len()>.08f)cost+=48000*sq(pos(-bend.dot(unit(old))-.015f));
      }
    }
    if(cost>limit)return c;
    for(int k:similar){
      const Finger& other=f.hands[k];
      for(int j=0;j<3;j++)for(int z=0;z<3;z++){
        const auto& adjacent=f.shape[k];
        const V d=other.p[z+1]-other.p[z];
        float gap=segmentGap(a.p[j],dir[j],t.lens[j],other.p[z],unit(d),adjacent.lens[z]);
        const float minGap=(t.radius[j]+adjacent.radius[z])*(k/5==i/5?.91f:.78f);
        if(gap>=minGap)continue;
        cost+=sq(minGap-gap)*3.5f+sq(pos(10-gap))*58;
      }
    }
    if(cost>limit)return c;
    float least=1000.f;
    for(int j=0;j<3;j++){
      const V x=a.p[j],d=a.p[j+1]-x;
      const float cap=(j==2?.88f:1.f);
      Box box;box.reset();box.add(x);box.add(x+d*cap);
      float lo=2,hi=-1;
      sweepPart(f.surface,box,x,d*cap,0,lo,hi);
      if(hi>=0){
        s.centres++;
        const float span=(hi-lo)*d.len()*cap;
        s.span=max(s.span,span);
        cost+=(j==2?1450:2850)+span*104;
      }
      if(cost>limit)return c;
    }

    for(int j=0;j<3;j++){
      const V x=a.p[j],d=a.p[j+1]-x;
      const float taps[]={.26f,.54f,.79f,.998f};
      float local=1000;
      for(float u:taps){
        if(j==2&&u>.9f)continue;
        const float r=t.radius[j];
        const float dmin=sqrtf(nearest(x+d*u,f.surface,0,900));
        least=min(least,dmin-r);local=min(local,dmin-r);
        s.minDistance=min(s.minDistance,dmin);
        cost+=1.35f*sq(pos(r-dmin))+.045f*sq(pos(dmin-r-4));
        if(cost>limit)return c;
      }
      cost+=.25f*sq(pos(local-2));
    }
    cost+=1.2f*sq(pos(least-.5f));
    return c;
  }
  float uniform(){return 2.f*(float(gen())/float(gen.max()))-1.f;}
  Candidate pinned(const Candidate& start){
    if(start.score.centres==0)return start;
    Candidate best=start;
    auto test=[&](float a,float b,float turn){
      const V dir=unit(t.u[0]+t.x[0]*a+t.y[0]*b);
      const V joint=init.p[0]+dir*t.lens[0],line=init.p[3]-joint;
      const float length=line.len(),u=t.lens[1],v=t.lens[2];
      if(length>u+v-1e-6f||length<abs(u-v)+1e-6f)return;
      const V w=unit(line),orig=init.p[2]-joint;
      const V rx=unit(orig-w*orig.dot(w)),ry=w.cross(rx);
      const float h=(sq(length)+sq(u)-sq(v))/(2*length);
      const V mid=joint+w*h+(rx*cosf(turn)+ry*sinf(turn))*sqrtf(max(0.f,sq(u)-sq(h)));
      const V d1=unit(mid-joint),d2=unit(init.p[3]-mid);
      const float m1=d1.dot(t.u[1]),m2=d2.dot(t.u[2]);
      if(m1<.75f||m2<.75f)return;
      Vars x={a,b,d1.dot(t.x[1])/m1,d1.dot(t.y[1])/m1,d2.dot(t.x[2])/m2,d2.dot(t.y[2])/m2};
      for(float n:x)if(abs(n)>.51f)return;
      auto c=evaluate(x,best.score.value);
      if(c.score.value<best.score.value&&(c.finger.p[3]-init.p[3]).len()<.01f)best=c;
    };
    for(int k=0;k<4500;k++){
      const float sweep=k%2?.31f:.115f;
      test(uniform()*sweep,uniform()*sweep,uniform()*.65f);
    }
    if(best.score.centres<start.score.centres||best.score.span<start.score.span-3.f)return best;
    return start;
  }
  Candidate solve(const Candidate& start,int repeat){
    Candidate best=start;
    if(start.score.value<27&&!start.score.centres)return best;
    auto attempt=[&](Vars v){
      auto c=evaluate(v,best.score.value);
      if(c.score.value<best.score.value)best=c;
    };
    // Broad directions first. Arc and out-of-plane corrections are independent.
    if(!repeat&&start.score.centres){
      for(float h:{.17f,.36f,.52f}){
        for(int k=0;k<12;k++){
          const float a=k*.5235987756f;
          const float x=cosf(a)*h,y=sinf(a)*h;
          attempt({x,y,0,0,0,0});
          attempt({x,y,x*.42f,y*.42f,-x*.5f,-y*.5f});
          attempt({0,0,x,y,x*.44f,y*.44f});
        }
      }
      for(int k=0;k<130;k++){
        Vars c{};
        for(int j=0;j<6;j++)c[j]=(j%2?.237f:.38f)*uniform();
        attempt(c);
      }
    }

    const float steps[]={.29f,.155f,.081f,.045f,.022f,.011f};
    for(int r=repeat?2:0;r<6;r++){
      const float step=steps[r];
      for(int walk=0;walk<2;walk++){
        const float prev=best.score.value;
        for(int j=0;j<6;j++){
          Vars c=best.v;
          for(float d:{-step,step}){
            Vars v=c;v[j]+=d;
            if(abs(v[j])>.7f)continue;
            attempt(v);
            if(j<4){v[j+2]-=d*.63f;attempt(v);}
          }
        }
        if(best.score.value>prev-.6f)break;
      }
    }
    if(!repeat&&best.score.centres&&best.score.span>1){
      for(int k=0;k<1400;k++){
        float spread=(k%3==0?.125f:.39f);
        Vars c=k%4?best.v:Vars{};
        for(int j=0;j<6;j++)c[j]+=uniform()*spread*(j%2?.73f:1.f);
        attempt(c);
      }
    }
    return best;
  }
};

V rotateEuler(V v,const Vars& t) {
 const float x=t[3],y=t[4],z=t[5];
 v={v.x*cosf(z)-v.y*sinf(z),v.x*sinf(z)+v.y*cosf(z),v.z};
 v={v.x*cosf(y)+v.z*sinf(y),v.y,v.z*cosf(y)-v.x*sinf(y)};
 return {v.x,v.y*cosf(x)-v.z*sinf(x),v.y*sinf(x)+v.z*cosf(x)};
}
V positionOffset(V v,V origin,const Vars& t){
 return origin+rotateEuler(v-origin,t)+V{t[0],t[1],t[2]};
}
float penalties(const Vars& t,Frame& f){
 const V delta=positionOffset(f.wrist,f.pivot,t)-f.wrist;
 const float d=delta.len(),angle=sqrtf(sq(t[3])+sq(t[4])+sq(t[5]));
 return .43f*sq(d)+.09f*(sq(t[0])+sq(t[1])+sq(t[2]))+950*sq(angle)
   +180*sq(pos(d-19))+20000*sq(pos(angle-.42f));
}
void refineLeft(Frame& f,Candidate* found,Vars& change){
 if(!(f.flags&8))return;
 int count=0;float width=0,best=0;
 for(int i=5;i<10;i++){
   auto& s=found[i].score;
   count+=s.centres;width=max(width,s.span);best+=s.value;
 }
 if(!count)return;
 Finger initial[10];copy(f.original,f.original+10,initial);
 const auto place=[&](const Vars& t){
   for(int j=5;j<10;j++)for(int k=0;k<4;k++)f.hands[j].p[k]=positionOffset(initial[j].p[k],f.pivot,t);
   f.setup();
 };
 vector<pair<float,Vars>> trials;
 const auto seed=[&](Vars t){
   const float tax=penalties(t,f);
   if(tax>3500)return;
   place(t);
   float score=tax*2;
   for(int i=5;i<10;i++)score+=Optimize(f,i).evaluate({}).score.value;
   trials.emplace_back(score,t);
 };
 std::minstd_rand rng(7507+f.id*4+f.grip);
 const auto u=[&](){return float(rng())/rng.max()*2-1;};
 for(int k=0;k<(count>=2||width>8?430:96);k++){
   const float scale=k%2==0?.56f:1.f;
   seed({roundf(u()*11*scale),roundf((u()*12-4)*scale),roundf(u()*15*scale),u()*.23f*scale,u()*.28f*scale,u()*.15f*scale});
   if(f.id==65)seed({roundf(u()*6),roundf(u()*12-13),roundf(u()*9-14),u()*.22f-.31f,u()*.19f,u()*.09f});
 }
 sort(trials.begin(),trials.end());
 const size_t N=min<size_t>(count>=2||width>8?14:4,trials.size());
 int bestN=count;float bestSpan=width;
 for(size_t k=0;k<N;k++){
   const Vars& t=trials[k].second;
   float score=penalties(t,f);
   if(score>best)continue;
   place(t);
   Candidate next[10];
   for(int i=5;i<10;i++)next[i]=Optimize(f,i).evaluate({});
   for(int pass=0;pass<2;pass++){
     for(int n=0;n<5;n++){
       int i=pass?9-n:5+n;
       Optimize current(f,i);
       auto c=current.solve(current.evaluate(next[i].v),pass);
       if(c.score.displacement<=25.f){next[i]=c;f.hands[i]=c.finger;}
     }
   }
   int total=0;float span=0;
   for(int i=5;i<10;i++){
     score+=next[i].score.value;total+=next[i].score.centres;
     span=max(span,next[i].score.span);
   }
   if(score+18<best&&total<=bestN&&span<=max(3.f,bestSpan)){
     best=score;bestN=total;bestSpan=span;change=t;copy(next+5,next+10,found+5);
   }
 }
 for(int j=5;j<10;j++)f.hands[j]=found[j].finger;
}

void fit(Frame& f){
 f.setup();
 Candidate before[10],found[10];
 for(int i=0;i<10;i++)before[i]=found[i]=Optimize(f,i).evaluate({});
 for(int pass=0;pass<3;pass++){
   for(int k=0;k<10;k++){
     int i=pass%2?9-k:k;
     if((i==0&&(!(f.flags&4)||pass))||!(f.flags&(i<5?1:2)))continue;
     Optimize solve(f,i);
     const auto initial=solve.evaluate(found[i].v);
     auto best=i==0?solve.pinned(initial):solve.solve(initial,pass);
     if(best.score.value>=initial.score.value-.4f)continue;
     if(best.score.displacement>27 || best.score.centres>before[i].score.centres)continue;
     found[i]=best;f.hands[i]=best.finger;
   }
 }
 Vars change{};
 refineLeft(f,found,change);
 printf("{\"id\":%d,\"grip\":%d,\"delta\":[%.3f,%.3f,%.3f,%.7f,%.7f,%.7f],\"fingers\":[",
    f.id,f.grip,change[0],change[1],change[2],change[3],change[4],change[5]);

 for(int i=0;i<10;i++){
   const auto& a=before[i].score;const auto& b=found[i].score;
   printf("%s{\"i\":%d,\"was\":[%d,%.3f,%.3f,%.3f],\"now\":[%d,%.3f,%.3f,%.3f],\"move\":%.3f,\"points\":[",
      i?",":"",i,a.centres,a.span,a.minDistance,a.value,b.centres,b.span,b.minDistance,b.value,b.displacement);
   for(int j=0;j<4;j++){
     V p=f.hands[i].p[j];printf("%s[%.6f,%.6f,%.6f]",j?",":"",p.x,p.y,p.z);
   }
   printf("]}");
 }
 printf("]}\n");fflush(stdout);
}
int main(){
#ifdef _WIN32
 _setmode(_fileno(stdin),_O_BINARY);
#endif
 try{
   if(readInt(0x7fffffff)!=0x46495434)throw runtime_error("wrong header");
   while(readInt(1)){
     Frame f{};f.id=readInt(999);f.grip=readInt(3);f.flags=readInt(15);
     readTo(f.hands,10);readTo(&f.pivot);readTo(&f.wrist);
     int n=readInt(1000000);
     auto& p=f.surface;
     fillVector(p.bind,n*3);
     p.faces.reserve(n);p.n=3*n;
     for(int j=0;j<n;j++)p.faces.push_back({3*j,3*j+1,3*j+2});
     p.wt.resize(3*n,Skin{{0,0,0,0},{1,0,0,0}});p.xyz.resize(3*n);
     Mat m{{1,0,0,0,0,1,0,0,0,0,1,0}};
     p.build(0,n);p.pose(&m,0,0);
     fit(f);
   }
   return 0;
 }catch(const exception& e){fprintf(stderr,"v4-qa finger calibration: %s\n",e.what());return 1;}
}
