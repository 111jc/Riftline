// Exact triangle/triangle test from the user's V4 Workshop/Source/cross.cpp,
// used here on the *live Three.js pose*, not on precomputed GLB motion.
// The Node runner copies that unmodified kernel into its private build folder.
#include "cross.cpp"
#include <array>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <limits>
#include <stdexcept>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif
using std::runtime_error;
using std::vector;

enum Body { BootR=1, BootL, GloveR, GloveL, ForeR, ForeL, CuffR, CuffL,
            Torso, Head, Leg, GearBody, GearHead, GearLeg, Knee, UpperR, UpperL,
            Gun=20, Magazine, Optic, Moving, Grip, Stock };
enum Tests { Self=1, GripFit=2, WeaponBody=4, Dense=8, Sole=16 };
struct Extra {
  int type;
  vector<unsigned char> digit;
  vector<int> taps;
  vector<V> rest;vector<vector<V>> extraMorphs;
  bool visible;
};
vector<Extra> extra;
template<class T> void readTo(T* a,size_t n=1){
 if(n && fread(a,sizeof(T),n,stdin)!=n)throw runtime_error("short record");
}
int readInt(int max=10000000){
 int a;readTo(&a);
 if(a<0||a>max)throw runtime_error("invalid length");
 return a;
}
template<class T> void fillVector(vector<T>& v,int n){v.resize(n);readTo(v.data(),n);}
void registerPart(int matrixCount,int meshCount) {
 int owner=readInt(meshCount-1),type=readInt(Stock),n=readInt(1000000),f=readInt(2000000);
 if(!n || !f)throw runtime_error("empty geometry");
 parts.emplace_back();
 auto& p=parts.back();
 p.n=n;p.owner=owner;p.xyz.resize(n);
 fillVector(p.bind,n);
 const int morph=readInt(64);
 if(morph>0)fillVector(p.m0,n);
 if(morph>1)fillVector(p.m1,n);
 extra.emplace_back();auto& x=extra.back();x.type=type;
 if(morph>2){
   x.rest=p.bind;x.extraMorphs.resize(morph-2);
   for(auto& v:x.extraMorphs)fillVector(v,n);
 }
 int rigid=readInt(matrixCount);
 if(!rigid)fillVector(p.wt,n);
 else {Skin skin={{rigid-1,0,0,0},{1,0,0,0}};p.wt.assign(n,skin);}
 for(auto& s:p.wt)for(int i=0;i<4;i++)if(s.w[i]!=0 && (s.j[i]<0 || s.j[i]>=matrixCount))throw runtime_error("skin index");
 fillVector(p.faces,f);
 for(auto& face:p.faces)if(min({face.a,face.b,face.c})<0||max({face.a,face.b,face.c})>=n)throw runtime_error("invalid face");
 p.build(0,f);
 if(type==GloveR || type==GloveL || type==Stock) {
   fillVector(x.digit,n);
   // Stratified taps. The exact intersection scan still checks every triangle.
   for(int d=0;d<6;d++){
     vector<int> vertices;
     for(int i=0;i<n;i++)if(x.digit[i]==d)vertices.push_back(i);
     const int taps=min<int>(vertices.size(),type==Stock?14:18);
     for(int i=0;i<taps;i++)x.taps.push_back(vertices[(i*2+1)*vertices.size()/(taps*2)]);
   }
 }
}
inline bool right(int a){return a==GloveR || a==ForeR || a==CuffR;}
inline bool left(int a){return a==GloveL || a==ForeL || a==CuffL;}
inline bool glove(int a){return a==GloveR || a==GloveL;}
inline bool trunk(int a){return a==Torso||a==GearBody||a==UpperL||a==UpperR;}
inline bool head(int a){return a==Head||a==GearHead;}
inline bool lower(int a){return a==Leg||a==Knee||a==GearLeg||a==BootR||a==BootL;}
inline bool selfPair(int a,int b){
 if(a==BootR&&b==BootL)return true;
 if(right(a)&&left(b))return true;
 return (right(a)||left(a))&&((b>=Torso&&b<=Knee)||b==BootR||b==BootL);
}
// Squared distance to a surface using the closest point of its triangles.
// The metric is unsigned; windings and watertightness vary by game weapon.
inline float dist2(V a){return a.dot(a);}
inline float pointBox(V p,const Box& b){
 float d=0;
 for(int i=0;i<3;i++){const float v=max(0.f,max(b.lo[i]-p[i],p[i]-b.hi[i]));d+=v*v;}
 return d;
}
inline float pointSegment(V p,V a,V b){
 const V ab=b-a;
 const float t=clamp((p-a).dot(ab)/max(1e-12f,ab.dot(ab)),0.f,1.f);
 return dist2(p-(a+ab*t));
}
inline float pointTriangle(V p,V a,V b,V c){
 const V ab=b-a,ac=c-a,ap=p-a;
 const V normal=ab.cross(ac);
 float nn=normal.dot(normal);
 if(nn>1e-12f){
   const float s=ap.cross(ac).dot(normal),t=ab.cross(ap).dot(normal);
   if(s>=0 && t>=0 && s+t<=nn){
     const float distance=ap.dot(normal);return distance*distance/nn;
   }
 }
 return min({pointSegment(p,a,b),pointSegment(p,b,c),pointSegment(p,c,a)});
}
float nearest(V p,const Part& q,int i,float best){
 const auto& node=q.tree[i];
 if(pointBox(p,node.b)>=best)return best;
 if(!node.l){
   for(int j=node.start;j<node.end;j++){
     const auto& t=q.faces[j];
     best=min(best,pointTriangle(p,q.xyz[t.a],q.xyz[t.b],q.xyz[t.c]));
   }
   return best;
 }
 int l=node.l,r=node.r;
 if(pointBox(p,q.tree[l].b)>pointBox(p,q.tree[r].b))swap(l,r);
 return nearest(p,q,r,nearest(p,q,l,best));
}
inline bool gun(int a){return a>=Gun;}
inline bool handle(int a){return a==Gun || a==Grip || a==Moving;}
struct Gap {
 float minimum=1e12f;int taps=0,nearCount=0;
 void add(float squared){
   if(squared>=1e12f)return;
   minimum=min(minimum,squared);taps++;nearCount+=(squared<100.f);
 }
 void print()const{printf("[%.3f,%d,%d]",taps?sqrtf(minimum):-1.f,taps,nearCount);}
};
// Columns 0..1 palm+fingers to gun, 2..3 index, 4..5 thumb, 6..7 left/right magazine,
// 8 left glove to right glove, 9 butt to chest or upper arm, 10 left to fore-end,
// 11 right to gun receiver, 12..13 middle, 14..15 ring, 16..17 little finger.
void gaps(bool dense) {
 Gap measurements[18];
 vector<int> gunParts,magParts,handleParts,bodyParts,rightParts;
 for(size_t j=0;j<parts.size();j++){
   if(!extra[j].visible)continue;
   int b=extra[j].type;
   if(gun(b))gunParts.push_back(j);
   if(b==Magazine)magParts.push_back(j);
   if(handle(b))handleParts.push_back(j);
   if(trunk(b))bodyParts.push_back(j);
   if(b==GloveR)rightParts.push_back(j);
 }
 for(size_t i=0;i<parts.size();i++){
   const auto& x=extra[i];const auto& p=parts[i];
   int a=x.type;
   if(!x.visible || !(glove(a)||a==Stock))continue;
   auto tap=[&](int k){
     V v=p.xyz[k];
     if(a==Stock){
       float best=1e12f;
       for(int j:bodyParts)best=nearest(v,parts[j],0,best);
       measurements[9].add(best);return;
     }
     float whole=1e12f,mag=1e12f,body=1e12f;
     for(int j:gunParts){
       int b=extra[j].type;
       if(b==Magazine){mag=nearest(v,parts[j],0,mag);continue;}
       if(handle(b)){body=nearest(v,parts[j],0,body);continue;}
       whole=nearest(v,parts[j],0,whole);
     }
     whole=min({whole,mag,body});
     const int side=a==GloveR?0:1;
     measurements[side].add(whole);
     const int digit=x.digit[k];
     const int fingers[6]={-1,2,4,12,14,16};
     if(digit>0&&digit<6)measurements[fingers[digit]+side].add(whole);
     measurements[7-side].add(mag);measurements[11-side].add(body);
     if(side){
        float other=1e12f;
        for(int j:rightParts)other=nearest(v,parts[j],0,other);
        measurements[8].add(other);
     }
   };
   if(dense){for(int k=0;k<p.n;k++)tap(k);}
   else for(auto k:x.taps)tap(k);
 }
 printf(",\"g\":[");
 for(int i=0;i<18;i++){if(i)printf(",");measurements[i].print();}
 printf("]");
}
void hitList(const vector<pair<int,int>>& tests) {
 printf(",\"h\":[");
 bool first=true;
 for(auto [i,j]:tests){
   auto& a=parts[i];auto& b=parts[j];
   if(!extra[i].visible||!extra[j].visible)continue;
   if(!a.tree[0].b.overlaps(b.tree[0].b))continue;
   Report report{};report.b.reset();
   find_hits(a,b,0,0,report);
   if(report.count<1)continue;
   const V center=(report.b.lo+report.b.hi)*.5f,span=report.b.hi-report.b.lo;
   printf("%s[%d,%d,%d,%.3f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f]",first?"":",",i,j,int(report.count),report.len,
     center.x,center.y,center.z,span.x,span.y,span.z);first=false;
 }
 printf("]");
}
// Test against the game's actual inspection fixture envelope (not a collider
// synthesized from the avatar). Depth is the shortest path out of the box
// at a tested vertex, not a sum over intersecting edges.
void fixture(Box bounds){
 printf(",\"fixture\":[");
 bool first=true;
 for(size_t i=0;i<parts.size();i++){
   if(!extra[i].visible||gun(extra[i].type))continue;
   const auto& p=parts[i];
   float nearest=1e8f,depth=0,top=1e8f;int hits=0;
   for(const V& point:p.xyz){
     nearest=min(nearest,pointBox(point,bounds));
     if(point.x<bounds.lo.x||point.x>bounds.hi.x||point.z<bounds.lo.z||point.z>bounds.hi.z)continue;
     top=min(top,abs(point.y-bounds.hi.y));
     if(point.y<bounds.lo.y||point.y>bounds.hi.y)continue;
     hits++;
     const V a=point-bounds.lo,b=bounds.hi-point;
     depth=max(depth,min({a.x,a.y,a.z,b.x,b.y,b.z}));
   }
   if(!hits&&!glove(extra[i].type)&&extra[i].type>BootL)continue;
   printf("%s[%d,%d,%.3f,%.3f,%.3f]",first?"":",",int(i),hits,depth,sqrtf(nearest),top>1e7f?-1.f:top);
   first=false;
 }
 printf("]");
}
// Phalanx centres are an additional conservative test. A centreline crossing
// catches deep gripping intersections which a zero unsigned gap alone hides.
// Do not treat the crossing count as a penetration depth or gameplay failure.
bool rayTri(V x,V d,V a,V b,V c,float& t) {
 const V e=b-a,f=c-a,p=d.cross(f);
 const float det=e.dot(p);
 if(abs(det)<1e-6f)return false;
 const float inv=1.f/det;
 const V s=x-a;
 const float u=s.dot(p)*inv;if(u<0||u>1)return false;
 const V q=s.cross(e);
 const float v=d.dot(q)*inv;if(v<0||u+v>1)return false;
 t=f.dot(q)*inv;
 return t>.00005f&&t<.99995f;
}
void sweepPart(const Part& p,const Box& b,V x,V d,int n,float& minT,float& maxT){
 const auto& node=p.tree[n];if(!node.b.overlaps(b))return;
 if(node.l){
  sweepPart(p,b,x,d,node.l,minT,maxT);sweepPart(p,b,x,d,node.r,minT,maxT);return;
 }
 for(int k=node.start;k<node.end;k++){
   const auto& f=p.faces[k];float t;
   if(rayTri(x,d,p.xyz[f.a],p.xyz[f.b],p.xyz[f.c],t)){
     minT=min(minT,t);maxT=max(maxT,t);
   }
 }
}
void phalanges(){
 V bones[30];readTo(bones,30);
 bool first=true;printf(",\"finger\":[");
 for(int side=0;side<2;side++)for(int finger=0;finger<5;finger++)for(int segment=0;segment<2;segment++){
   int b=side*15+finger*3+segment;
   const V x=bones[b],d=bones[b+1]-x;Box bounds;bounds.reset();bounds.add(x);bounds.add(bones[b+1]);
   for(size_t j=0;j<parts.size();j++){
     if(!extra[j].visible||!gun(extra[j].type)||!parts[j].tree[0].b.overlaps(bounds))continue;
     float minT=2,maxT=-1;
     sweepPart(parts[j],bounds,x,d,0,minT,maxT);
     if(maxT<0)continue;
     printf("%s[%d,%d,%d,%d,%.2f,%.2f]",first?"":",",side,finger,segment,int(j),minT*d.len(),maxT*d.len());
     first=false;
   }
 }
 printf("]");
}

void execute() {
 const int magic=readInt(0x7fffffff);
 if(magic!=0x41513456)throw runtime_error("protocol mismatch");
 int baseCount=0,meshCount=0,matrixCount=0,morphWidth=3;
 vector<Mat> matrices;vector<float> shapes;
 vector<pair<int,int>> selfTests,handTests,gunTests,run;
 for(;;){
   const int op=readInt(3);
   if(!op)break;
   if(op==1||op==2){
     if(op==1){clearParts();extra.clear();baseCount=0;}
     parts.resize(baseCount);extra.resize(baseCount);
     matrixCount=readInt(10000);meshCount=readInt(10000);int add=readInt(10000);morphWidth=readInt(65);
     for(int i=0;i<add;i++)registerPart(matrixCount,meshCount);
     if(op==1)baseCount=int(parts.size());
     selfTests.clear();handTests.clear();gunTests.clear();
     for(int i=0;i<int(parts.size());i++)for(int j=0;j<int(parts.size());j++){
       const int a=extra[i].type,b=extra[j].type;
       if(selfPair(a,b))selfTests.emplace_back(i,j);
       if(!gun(a)&&gun(b)){
         if(glove(a))handTests.emplace_back(i,j);
         else if(!lower(a)||a==GearLeg||a==Leg||a==Knee)gunTests.emplace_back(i,j);
       }
     }
     continue;
   }
   const int frame=readInt(100000000),mask=readInt(63);
   fillVector(matrices,matrixCount);fillVector(shapes,meshCount*morphWidth);
   float floor[6]={1e8f,1e8f,1e8f,1e8f,1e8f,1e8f},roof=-1e8f;
   for(size_t i=0;i<parts.size();i++){
     auto& p=parts[i];const int k=p.owner*morphWidth,t=extra[i].type;
     extra[i].visible=shapes[k+morphWidth-1]!=0;
     if(!extra[i].visible)continue;
     if((p.m0.empty()&&shapes[k]!=0) || (p.m1.empty()&&shapes[k+1]!=0))throw runtime_error("shape count");
     auto& ex=extra[i];
     if(!ex.extraMorphs.empty()){
       if(ex.extraMorphs.size()+3>size_t(morphWidth))throw runtime_error("extra shape count");
       p.bind=ex.rest;
       for(size_t z=0;z<ex.extraMorphs.size();z++){
         const float weight=shapes[k+2+z];
         if(weight!=0)for(int n=0;n<p.n;n++)p.bind[n]=p.bind[n]+ex.extraMorphs[z][n]*weight;
       }
     }
     p.pose(matrices.data(),shapes[k],shapes[k+1]);
     const Box& b=p.tree[0].b;
     if(!isfinite(b.lo.x+b.lo.y+b.lo.z+b.hi.x+b.hi.y+b.hi.z))throw runtime_error("non-finite skin");
     if(t>=BootR&&t<=GloveL)floor[t-BootR]=min(floor[t-BootR],b.lo.y);
     if(t==Knee)floor[4]=min(floor[4],b.lo.y);
     if(!gun(t)){floor[5]=min(floor[5],b.lo.y);roof=max(roof,b.hi.y);}
   }
   printf("{\"i\":%d,\"floor\":[",frame);
   for(int j=0;j<6;j++){if(j)printf(",");if(floor[j]>1e7f)printf("null");else printf("%.3f",floor[j]);}
   printf("],\"roof\":%.3f",roof);
   run.clear();
   if(mask&Self)run.insert(run.end(),selfTests.begin(),selfTests.end());
   if(mask&GripFit)run.insert(run.end(),handTests.begin(),handTests.end());
   if(mask&WeaponBody)run.insert(run.end(),gunTests.begin(),gunTests.end());
   printf(",\"pairs\":%d",int(run.size()));
   hitList(run);
   if(mask&GripFit)gaps(mask&Dense);
   if(mask&Sole){Box bounds;readTo(&bounds);fixture(bounds);}
   if(mask&32)phalanges();
   printf("}\n");
 }
}
int main(){
#ifdef _WIN32
 _setmode(_fileno(stdin),_O_BINARY);
#endif
 try{execute();return 0;}catch(const exception& e){fprintf(stderr,"v4-qa surface scan: %s\n",e.what());return 1;}
}
