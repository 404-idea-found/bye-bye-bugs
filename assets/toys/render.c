// Orthographic signed-distance toy sculptor. Output is raw, straight-alpha RGBA.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#define N 384
typedef struct {double x,y,z;} V;
V v(double x,double y,double z){return (V){x,y,z};}
V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);}
V mul(V a,double s){return v(a.x*s,a.y*s,a.z*s);}
double dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V norm(V a){return mul(a,1/sqrt(dot(a,a)));}
V mix(V a,V b,double t){return add(mul(a,1-t),mul(b,t));}
double clamp(double x){return fmax(0,fmin(1,x));}
double egg(V p,double x,double y,double z,double a,double b,double c,double rot){
 double X=p.x-x,Y=p.y-y,u=X*cos(rot)+Y*sin(rot),w=Y*cos(rot)-X*sin(rot);
 return (sqrt(u*u/(a*a)+w*w/(b*b)+(p.z-z)*(p.z-z)/(c*c))-1)*fmin(a,fmin(b,c));}
double join(double a,double b,double k){double h=fmax(0,k-fabs(a-b))/k;return fmin(a,b)-h*h*k*.25;}
int family;
double scene(V p){
 double x=fabs(p.x),s;
 switch(family){
 case 0:return egg(p,0,0,0,.87,.87,.87,0);
 case 1:case 7:{
 double X=p.x/(1-.18*p.y);
 s=egg(v(X,p.y,p.z),0,-.02,0,.78,.70,.67,0);
 for(int i=0;i<5;i++){double a=i*1.256+.25;s=join(s,egg(p,.55*cos(a),-.49,.39*sin(a),.29,.23,.30,0),.16);}
 if(family==7)for(int i=-1;i<=1;i++)s=join(s,egg(p,i*.23,.62,-.05,.13,.22-abs(i)*.06,.14,-i*.25),.09);
 return s;}
 case 2:s=egg(p,0,.01,0,.72,.75,.59,0);s=join(s,egg(v(x,p.y,p.z),.64,-.1,0,.19,.4,.17,.25),.055);return fmin(s,egg(v(x,p.y,p.z),.28,-.68,.06,.21,.14,.24,-.05));
 case 3:s=egg(p,0,-.20,-.07,.76,.39,.49,0);
 s=join(s,egg(p,-.54,-.01,.05,.34,.34,.4,0),.13);
 s=join(s,egg(p,-.12,.23,.045,.38,.44,.47,0),.15);
 return join(s,egg(p,.43,.10,.04,.39,.35,.44,0),.12);
 case 4:s=egg(p,0,-.08,0,.76,.71,.63,0);
 s=fmin(s,egg(p,-.17,.62,.02,.31,.085,.15,-.4));
 return fmin(s,egg(p,.10,.63,0,.16,.06,.11,.62));
 case 5:{s=egg(p,0,-.02,0,.52,.51,.40,0);for(int i=0;i<5;i++){
 double a=i*1.256637+1.56;double along=p.x*cos(a)+p.y*sin(a),across=-p.x*sin(a)+p.y*cos(a);
 double r=.245-.13*(along-.44);s=join(s,(sqrt(pow((along-.48)/.43,2)+pow(across/r,2)+pow(p.z/.255,2))-1)*.21,.145);}return s;}
 default:s=egg(p,.14,-.10,0,.52,.22,.25,0);
 s=fmin(s,egg(p,-.36,.15,0,.21,.34,.25,.28));
 s=fmin(s,egg(p,-.44,.35,.10,.30,.23,.26,-.15));
 s=fmin(s,egg(p,-.62,.3,.22,.22,.145,.21,0));
 s=fmin(s,egg(p,-.31,.61,.04,.145,.28,.15,-.30));
 s=fmin(s,egg(p,-.51,.60,-.1,.125,.24,.14,.19));
 s=fmin(s,egg(p,.63,.09,-.08,.13,.28,.14,-.68));
 for(int i=0;i<4;i++){double X=(i%2?.42:-.17)+(i/2?-.105:.03);s=fmin(s,egg(p,X,-.39+(i/2)*.07,(i/2?-.13:.13),.14,.30,.15,i%2?.25:-.23));}return s;
 }}
V rainbow(double t){return v(.65+.33*cos(t),.66+.31*cos(t-2.1),.75+.24*cos(t+2.1));}
int main(int argc,char**argv){family=atoi(argv[1]);V colors[]={ {1,1,1},{1,.38,.62},{.95,.49,.17},{.92,.93,1},{.48,.85,.34},{1,.81,.25},{1,1,1},{.62,.46,.98} };
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){double x=(i+.5-N*.5)*2.02/N,y=(N*.5-j-.5)*2.02/N;V p=v(x,y,1.65);
 double d=1;for(int k=0;k<110;k++){d=scene(p);if(d<.0006||p.z < -1)break;p.z-=d*.94;}
 unsigned char out[4]={0};if(p.z>=-1&&d<.0006){double e=.001;
 V n=norm(v(scene(add(p,v(e,0,0)))-d,scene(add(p,v(0,e,0)))-d,scene(add(p,v(0,0,e)))-d));V c=colors[family];
 double rim=pow(1-clamp(n.z),1.2),lit=clamp(dot(n,norm(v(-.55,.85,1.12))));double alpha=1;
 if(family==0){c=rainbow(1.4*n.x+2.2*n.y+rim*15);c=mix(v(.83,.93,1),c,.23+.72*rim);alpha=.27+.7*rim+.1*lit;}
 if(family==6)c=rainbow(x*3+y*2+1.8*n.y+3*rim);
 if(family==4){if(y<.48 && y>-.28+.27*x*x && p.z>.23){c=v(1,.48,.43);for(int k=0;k<7;k++){double sx=.54*sin(k*5.25), sy=.18+.17*cos(k*7.5);if(pow((x-sx)/.021,2)+pow((y-sy)/.034,2)<1)c=v(.38,.23,.20);}}else if(y>.56)c=v(.23,.65,.18);else c=mix(c,v(.19,.52,.22),.74*pow(clamp(.5+.5*cos(atan2(p.x,p.z)*11+.25*sin(y*9))),4));}
 if(family==7)c=mix(c,v(.40,.82,.99),clamp(.6-y)*.8);
 double diffuse=.55+.49*lit+.03*clamp(n.y);
 if(family==2){double fuzz=sin(i*452.7+j*65.3)*4231.254;diffuse+=.08*(fuzz-floor(fuzz)-.5);}
 c=mul(c,diffuse);c=mix(c,v(1,.83,.91),.23*rim);c.z+=.035*(1-lit);
 double h=exp(-pow((n.x+.44)/.235,2)-pow((n.y-.49)/.125,2))* (family==2||family==3?.23:.89);
 h+=.45*exp(-pow((n.x-.57)/.074,2)-pow((n.y-.24)/.14,2));
 c=mix(c,v(1,1,1),clamp(h));alpha=clamp(alpha+h); if(family==0){double arc=exp(-pow((n.z-.47)/.045,2))*clamp(2*n.y-0.4); c=mix(c,v(1,.98,1),.7*arc);alpha=clamp(alpha+.5*arc);}
 out[0]=clamp(c.x)*255;out[1]=clamp(c.y)*255;out[2]=clamp(c.z)*255;out[3]=255*alpha;
 }fwrite(out,1,4,stdout);}return 0;}
