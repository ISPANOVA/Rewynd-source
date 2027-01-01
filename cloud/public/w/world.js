/* The night behind the first screen: a small WebGL2 world in the three colours of the app.
   Everything in it is a function of the distance, so it can run backwards as easily as forwards. */
const V = 92, J = 880, R0 = 560, RL = 34, RH = 5, G = 15.5;             // speed, jump period, ramp start/length/height, gravity
const VY = V * RH / RL * 1.02, AIR = (VY + Math.sqrt(VY * VY + 2 * G * RH)) / G;
export const JUMP = { at: R0 / V, every: J / V, up: RL / V, air: AIR };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) };
const mix = (a, b, k) => a + (b - a) * k;
export const height = s => {                                             // how high the racer is at a distance
  const u = ((s - R0) % J + J) % J;
  if (u < RL) { const k = u / RL; return RH * (k * k * .35 + k * .65) }
  const t = (u - RL) / V; if (t < AIR) return Math.max(0, RH + VY * t - G * t * t / 2);
  const b = t - AIR; return b < .5 ? Math.sin(b * 12.6) * .35 * Math.exp(-b * 7) * -1 : 0;
};
const COMMON = `#version 300 es
precision highp float;precision highp int;
uniform mat4 VP;uniform vec3 C;uniform float S,T,M,K;uniform vec2 R;uniform vec4 Mo;uniform vec3 Md;uniform float Hz,D0,Ch;
const vec3 Y=vec3(1.,.788,.235);
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
const float J=${J}.,R0=${R0}.,RL=${RL}.,RH=${RH.toFixed(1)},GAP=${(AIR * V * .93).toFixed(1)};
float gapAt(float a){float u=mod(a-R0-RL,J);return step(u,GAP);}
float rampAt(float a){float u=mod(a-R0,J);return step(u,RL);}
// the logo: a disc with one square corner
float logo(vec2 p){float c=length(p);vec2 q=abs(p);return (p.x>0.&&p.y<0.)?max(q.x,q.y)-1.:c-1.;}
`;
const VS_FULL = COMMON + `out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,.9999,1.);}`;
/* ---- sky and moon */
const FS_SKY = COMMON + `in vec2 uv;out vec4 o;
float tri(vec2 p){p.x=-p.x;return max(abs(p.y)*.866+p.x*.5,-p.x)-.5;}
void main(){
  vec2 p=uv*2.-1.;float a=R.x/R.y;
  if(M<0.)p.y=2.*Hz-p.y;
  vec3 c=vec3(.0);
  float up=p.y-Hz;
  c+=vec3(.052,.052,.058)*exp(-max(up,0.)*3.4)*step(0.,up+.002);
  vec2 g=vec2(p.x*a,p.y)*46.;vec2 i=floor(g);float h=h2(i+3.);
  vec2 f=fract(g)-.5-(vec2(h2(i+9.),h2(i+17.))-.5)*.7;
  c+=vec3(.85)*step(.93,h)*smoothstep(.075*fract(h*91.),.0,length(f))*smoothstep(.0,.5,up)*(.55+.45*sin(T*2.+h*400.));
  vec2 m=(vec2(p.x*a,p.y)-vec2(Mo.x*a,Mo.y))/Mo.z;
  float w=fwidth(m.y)*1.2;
  float d=logo(m);
  float in_=smoothstep(w,-w,d);
  // two rewind arrows cut out of it; they slide when the button is touched
  float sl=Mo.w;
  vec2 q=vec2(m.x+.02,m.y);
  float ar=0.;
  for(int k=-2;k<4;k++){vec2 z=q-vec2(-.235+float(k)*.47-fract(sl)*.47*step(.001,sl),0.);z.x/=.86;
    float t=max(abs(z.y)-(z.x+.27)*.575,z.x-.27);
    float vis=step(-1.5,float(k))*step(float(k),1.5);
    float e=(sl>.001)?smoothstep(.62,.5,abs(q.x)):step(abs(float(k)-.5),.6);
    ar=max(ar,smoothstep(w,-w,t)*e);}
  vec3 mc=Y*(1.-.020*smoothstep(.3,.75,vn(m*2.6+7.)));
  float glow=exp(-max(d,0.)*5.5)*.16+exp(-max(d,0.)*22.)*.28;
  c+=Y*glow*(1.-in_)*smoothstep(-.02,.05,up);
  c=mix(c,mix(mc,vec3(.018,.016,.01),ar),in_);
  o=vec4(c,1.);
}`;
/* ---- the wet ground */
const VS_GROUND = COMMON + `out vec3 w;void main(){vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
  w=vec3(mix(-900.,900.,q.x),0.,mix(260.,-1700.,q.y));w.xz+=vec2(C.x,C.z*0.);gl_Position=VP*vec4(w,1.);}`;
const FS_GROUND = COMMON + `in vec3 w;out vec4 o;uniform sampler2D Rf;
void main(){
  float a=S-w.z;float dist=length(w-C);
  vec2 uv=gl_FragCoord.xy/R;
  float road=smoothstep(11.6,11.4,abs(w.x));
  float gap=gapAt(a);
  float wet=vn(vec2(w.x*.16,a*.045))*.65+vn(vec2(w.x*.5+9.,a*.13))*.35;
  float pud=mix(smoothstep(.24,.5,wet),1.,gap);
  float fine=vn(vec2(w.x*5.,a*1.1))-.5,fin2=vn(vec2(w.x*1.3+4.,a*.42))-.5;
  float amp=mix(.05,.012,pud)+gap*.03;
  float att=1./(1.+dist*.012);
  vec2 off=vec2(fine*.012+fin2*.016,fin2*amp+fine*amp*.6)*(.35+.65*att);
  float rough=mix(.06,.014,pud)*(.5+.5*att);
  vec3 r=vec3(0);float n=0.;float j=h2(gl_FragCoord.xy+fract(T)*17.)-.5;
  for(int i=0;i<8;i++){float k=(float(i)+j*.7)/7.-.5;float g=exp(-k*k*6.);r+=texture(Rf,uv+off+vec2(k*rough*.12,k*rough*2.)).rgb*g;n+=g;}
  r/=n;{float l=max(r.r,max(r.g,r.b));r*=mix(smoothstep(.16,.72,l)*1.12,1.,gap*.35);}
  vec3 v=normalize(C-w);float fr=pow(1.-max(v.y,0.),4.);
  float refl=mix(mix(.16,.86,pud),.95,fr)*mix(.6,1.,road);
  vec3 c=vec3(.0085)+r*refl;
  c+=vec3(.05)*fine*road*(1.-pud)*att*att;
  // markings
  float fw=fwidth(w.x)+1e-4,fa=fwidth(a);
  float x=abs(abs(w.x)-3.7);
  float ds=mod(a,15.);float dash=smoothstep(0.,fa+.4,ds)*smoothstep(6.5+fa,6.1,ds);
  float line=smoothstep(.1+fw,.1-min(fw,.09),x)*dash;
  float edge=smoothstep(.16+fw,.16-min(fw,.15),abs(abs(w.x)-10.4));
  float mk=(line*.72+edge*.5)*(1.-gap)*(1.-rampAt(a))*smoothstep(900.,120.,dist);
  c+=vec3(.95)*mk*(.55+.45*pud);
  // the edge where the road breaks off, and where it starts again
  float u=mod(a-R0-RL,J);
  float lip=smoothstep(.55+fa,.2,abs(u-GAP-.6))*road;c+=vec3(1.)*lip*.9;
  // light the racer throws on the road
  vec2 e=vec2(w.x-K,w.z+.2);float ht=0.;
  c=mix(c,vec3(.0),smoothstep(700.,1500.,dist)*.85);
  c+=vec3(.05,.05,.056)*smoothstep(500.,1500.,dist)*.9;
  o=vec4(c,1.);
}`;
/* ---- the city: boxes by the hundred, each one a number */
const VS_CITY = COMMON + `layout(location=0)in vec3 p;layout(location=1)in vec3 n;out vec3 w,nn;flat out vec4 id;out float dd;
void main(){
  const int N=58;int i=gl_InstanceID%N,rw=gl_InstanceID/N;float row=float(rw/2),side=(rw%2==0)?-1.:1.;
  float sp=row<1.?16.:row<2.?24.:row<3.?36.:58.;
  float k=floor((S-D0)/sp)+float(i);float d=k*sp-S;
  vec4 h=vec4(h1(k*1.7+row*31.+side*7.),h1(k*2.3+row*17.+side*3.),h1(k*3.1+row*11.+side*13.),h1(k*.7+row*5.+side*23.));
  float X=row<1.?34.:row<2.?74.:row<3.?135.:235.;
  float H=row<1.?mix(3.,8.5,h.x*h.x):row<2.?mix(5.,14.,h.x*h.x):row<3.?mix(9.,29.,h.x*h.x):mix(18.,74.,h.x*h.x*h.x);
  vec3 sz=vec3(mix(.42,.9,h.y)*sp*.75,H*Ch,mix(.5,.94,h.z)*sp);
  vec3 q=vec3(p.x*sz.x,(p.y+.5)*sz.y,p.z*sz.z);
  w=vec3(side*(X+h.w*16.)+q.x,q.y*M,-d+q.z);nn=vec3(n.x,n.y*M,n.z);id=vec4(h.xyz,row);dd=d;
  gl_Position=VP*vec4(w,1.);
}`;
const FS_CITY = COMMON + `in vec3 w,nn;flat in vec4 id;in float dd;out vec4 o;
void main(){
  float y=w.y*M;float a=S-w.z;float dist=length(w-C);
  vec3 c=vec3(.011,.011,.0125);
  float far=smoothstep(60.,900.,dist);
  if(abs(nn.y)<.5){
    vec2 g=abs(nn.x)>.5?vec2(a,y):vec2(w.x,y);
    vec2 cell=vec2(mix(1.5,2.6,id.y),mix(1.9,2.7,id.z))*(id.w<1.?.8:1.);
    vec2 q=g/cell;vec2 i=floor(q),f=fract(q);
    float h=h2(i+id.xy*57.);
    vec2 fw=fwidth(q);float lod=smoothstep(.9,.35,max(fw.x,fw.y));
    float lit=step(mix(.90,.80,far),h);
    vec2 b=smoothstep(vec2(.18)-fw*.5,vec2(.18)+fw*.5,f)*smoothstep(vec2(.82)+fw*.5,vec2(.82)-fw*.5,f);
    vec3 wc=mix(Y,vec3(1.),step(.72,h2(i+5.+id.yx*31.)));
    float flick=.55+.45*h2(i+11.);
    c+=wc*lit*b.x*b.y*flick*lod*.95;
    c+=Y*(1.-lod)*.05;
    c+=vec3(.03)*smoothstep(.0,1.,nn.z);
    // floor lines on some of them
    if(id.z>.72)c+=vec3(.05)*smoothstep(.06,.0,abs(f.y-.02));
  }
  float top=id.w;
  c=mix(c,vec3(.040,.040,.045),far*.75*smoothstep(0.,40.,90.-y));
  o=vec4(c,1.);
}`;
/* ---- rings in the shape of the logo, rails, ramp */
const VS_RING = COMMON + `out vec2 q;out float fl;flat out float kk;void main(){
  const int N=72;int sgi=gl_VertexID/6,v=gl_VertexID%6;int s=sgi%N,f=sgi/N;
  vec2 c=v==0?vec2(0,0):v==1?vec2(1,0):v==2?vec2(1,1):v==3?vec2(0,0):v==4?vec2(1,1):vec2(0,1);
  float an=(float(s)+c.x)/float(N)*6.2831853;vec2 dr=vec2(cos(an),sin(an));
  float r=(dr.x>0.&&dr.y<0.)?1./max(dr.x,-dr.y):1.;
  float sp=176.;float k=floor((S-D0)/sp)+float(gl_InstanceID);float d=k*sp+40.-S;kk=k;
  float RR=19.;float th=f==0?.34:.34;
  float rr=RR+(f==0?(c.y-.5)*th*2.:(f==1?-th:th));
  float z=f==0?0.:(c.y-.5)*1.1;
  vec3 w=vec3(dr*r*rr+vec2(0.,8.5),-d+z);
  fl=smoothstep(1000.,700.,d);if(w.y<0.)w.y=-.02;
  w.y*=M;q=c;gl_Position=VP*vec4(w,1.);if(mod(k*sp+40.-R0,J)<300.)gl_Position=vec4(2,2,2,1);
}`;
const FS_RING = COMMON + `in vec2 q;in float fl;flat in float kk;out vec4 o;void main(){vec3 c=mod(kk,2.)<1.?Y:vec3(.96);o=vec4(c*fl,1.);}`;
const VS_BOX = COMMON + `layout(location=0)in vec3 p;layout(location=1)in vec3 n;out vec3 w;out vec3 nn;flat out int id;
void main(){id=gl_InstanceID;vec3 q=p+.5;nn=n;
  if(id<2){float s=id==0?-1.:1.;w=vec3(s*11.6+p.x*.16,(.46+p.y*.16),mix(60.,-1500.,q.z));}
  else if(id<4){float s=id==2?-1.:1.;w=vec3(s*11.9+p.x*.35,(.15+p.y*.3),mix(60.,-1500.,q.z));}
  else{float k=floor((S-60.)/22.)+float((id-4)/2);float d=k*22.-S;float s=(id%2)==0?-1.:1.;w=vec3(s*12.6+p.x*.16,(q.y*2.1),-d+p.z*.16);}
  w.y*=M;gl_Position=VP*vec4(w,1.);}`;
const FS_BOX = COMMON + `in vec3 w,nn;flat in int id;out vec4 o;void main(){float a=S-w.z;float y=w.y*M;
  if(gapAt(a)>.5)discard;
  vec3 c=vec3(.02);if(id<2)c=Y*1.0;else if(id>=4)c=y>1.82?vec3(1.):vec3(.03);
  float dist=length(w-C);c*=mix(1.,.5,smoothstep(300.,1200.,dist));o=vec4(c,1.);}`;
const VS_RAMP = COMMON + `out vec3 w;out vec2 q;flat out int f;void main(){
  int v=gl_VertexID%6;f=gl_VertexID/6;vec2 c=v==0?vec2(0,0):v==1?vec2(1,0):v==2?vec2(1,1):v==3?vec2(0,0):v==4?vec2(1,1):vec2(0,1);
  float k=floor((S+D0-R0)/J);if(mod(S-R0,J)>J*.55)k=floor((S-R0)/J)+1.;else k=floor((S-R0)/J);
  float a0=R0+k*J;q=c;vec3 p;
  if(f==0)p=vec3(mix(-9.5,9.5,c.x),c.y*(.65+.35*c.y)*RH,c.y*RL);
  else if(f<6){float t0=float(f-1)/5.,t1=float(f)/5.;float u=mix(t0,t1,c.x);p=vec3(-9.5,c.y*u*(.65+.35*u)*RH,u*RL);q=vec2(u,c.y);}
  else if(f<11){float t0=float(f-6)/5.,t1=float(f-5)/5.;float u=mix(t0,t1,c.x);p=vec3(9.5,c.y*u*(.65+.35*u)*RH,u*RL);q=vec2(u,c.y);}
  else {p=vec3(mix(-9.5,9.5,c.x),c.y*RH,RL);}
  w=vec3(p.x,p.y*M,-(a0+p.z-S));gl_Position=VP*vec4(w,1.);}`;
const FS_RAMP = COMMON + `in vec3 w;in vec2 q;flat in int f;out vec4 o;void main(){vec3 c=vec3(.014);
  if(f==0){vec2 p=vec2((q.x-.5)*19.,q.y*RL);float v=fract((p.y-abs(p.x)*.62)/8.5);float fw=fwidth((p.y-abs(p.x)*.62)/8.5);
    float ch=smoothstep(0.,fw,v-.02)*smoothstep(0.,fw,.34-v)*smoothstep(8.3,8.1,abs(p.x));c=mix(c,Y,ch);
    c+=vec3(1.)*smoothstep(.35,.15,abs(abs(p.x)-9.3));}
  else if(f==11){c+=vec3(1.)*smoothstep(.93,.95,q.y)+vec3(.05)*step(.5,fract(q.x*12.));}
  else c+=vec3(.9)*smoothstep(.9,.93,q.y);
  o=vec4(c,1.);}`;
/* ---- light that rushes past, rain, sparks: lines with a width in pixels */
const LINE = `void line(vec3 a,vec3 b,float px,int v){vec4 A=VP*vec4(a,1.),B=VP*vec4(b,1.);float e=.15;
  if(A.w<e&&B.w<e){gl_Position=vec4(2,2,2,1);return;}
  if(A.w<e)A=mix(A,B,(e-A.w)/(B.w-A.w));if(B.w<e)B=mix(B,A,(e-B.w)/(A.w-B.w));
  vec2 s=(B.xy/B.w-A.xy/A.w)*R;s=length(s)<1e-3?vec2(1,0):normalize(s);vec2 n=vec2(-s.y,s.x)/R*px;
  vec4 P=(v&1)==0?A:B;P.xy+=n*((v&2)==0?-1.:1.)*P.w;gl_Position=P;}
`;
const VS_STREAK = COMMON + LINE + `out vec2 q;out vec4 c;uniform float Sp;void main(){int i=gl_InstanceID;float f=float(i);
  float s=(i&1)==0?-1.:1.;float h=h1(f*1.3+.7),g=h1(f*2.1+4.),l=h1(f*3.7+2.),b=h1(f*5.3+1.);
  bool lane=i<46;
  float v=lane?(s<0.?.35:-.3):mix(-.1,.5,b);
  float span=lane?1100.:760.;
  float d=mod(h1(f*7.7)*span-S*(1.+v),span)+D0*.5;
  float len=lane?mix(26.,70.,l):mix(9.,46.,l*l);
  vec3 p=lane?vec3(s*(17.5+floor(g*3.)*2.6),.75,-d):vec3(s*(15.+95.*h*h),.6+16.*g*g,-d);
  p.y*=M;vec3 e=p+vec3(0,0,-len*Sp);
  float w=lane?2.2:mix(.8,1.7,b);
  line(p,e,w*R.y/900.,gl_VertexID);q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
  float dim=smoothstep(span,span*.55,d)*smoothstep(-60.,10.,d-D0*.5);
  c=vec4(lane?(s<0.?vec3(1.):Y):(b>.62?Y:vec3(1.)),dim*(lane?.95:.62));}`;
const FS_STREAK = COMMON + `in vec2 q;in vec4 c;out vec4 o;void main(){float a=c.a*smoothstep(0.,.25,q.x)*smoothstep(1.,.55,q.x)*(1.-pow(abs(q.y*2.-1.),2.));o=vec4(c.rgb*a,0.);}`;
const VS_RAIN = COMMON + LINE + `out vec2 q;out vec4 c;uniform vec3 Bx;uniform float Wl;void main(){float f=float(gl_InstanceID);
  vec3 h=vec3(h1(f*1.1),h1(f*2.7+1.),h1(f*4.3+2.));
  vec3 b=vec3(70.,30.,90.);
  vec3 p=vec3(mod(h.x*b.x-Bx.x,b.x)-b.x*.5+Bx.x,mod(h.y*b.y-T*16.,b.y),0.);
  float d=mod(h.z*b.z-S,b.z)-b.z*.5;p.z=-d+Bx.z;
  vec3 e=p+vec3(0.,.55,-1.9*Wl);line(p,e,.75*R.y/900.,gl_VertexID);q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
  c=vec4(vec3(1.),.2*smoothstep(45.,8.,abs(d)));}`;
const VS_SPARK = COMMON + LINE + `out vec2 q;out vec4 c;uniform vec4 P0;void main(){float f=float(gl_InstanceID);
  float t=P0.w-h1(f*9.1)*.22;if(t<0.||t>1.1){gl_Position=vec4(2,2,2,1);c=vec4(0);q=vec2(0);return;}
  vec3 h=vec3(h1(f*1.9),h1(f*3.3),h1(f*5.1));
  vec3 v=vec3((h.x-.5)*17.,2.+h.y*9.,10.+h.z*46.);float s=(gl_InstanceID&1)==0?-1.:1.;
  vec3 o=vec3(P0.x+s*1.25,P0.y-.3,P0.z+1.6+t*0.);
  vec3 p=o+v*t+vec3(0.,-11.*t*t,0.);vec3 e=p+(v+vec3(0.,-22.*t,0.))*.035;p.y=abs(p.y);e.y=abs(e.y);p.y*=M;e.y*=M;
  line(p,e,mix(1.,2.3,h.y)*R.y/900.,gl_VertexID);q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
  c=vec4(mix(vec3(1.,.97,.85),Y,smoothstep(0.,.5,t)),smoothstep(1.1,.2,t));}`;
/* ---- the racer */
const VS_SHIP = COMMON + `layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec2 am;uniform mat4 W;out vec3 w,nn,lp;out float ao;flat out int mt;
void main(){lp=p*4.;vec4 q=W*vec4(lp,1.);nn=mat3(W)*n;q.y*=M;nn.y*=M;w=q.xyz;ao=am.x/255.;mt=int(am.y+.5);gl_Position=VP*q;}`;
const FS_SHIP = COMMON + `in vec3 w,nn,lp;in float ao;flat in int mt;out vec4 o;uniform float Bo;
vec3 env(vec3 r,float ro){
  float y=r.y*M;
  vec3 c=vec3(.10,.10,.11)*exp(-abs(y)*7.);
  c+=vec3(.9)*smoothstep(.62,.9,y)*smoothstep(1.,.86,y)*(1.-ro*.6);
  float m=dot(vec3(r.x,y,r.z),Md);c+=Y*(smoothstep(.945-ro*.5,.968+ro*.02,m)*(4.6-ro*4.)+pow(max(m,0.),9.)*.25);
  // the lamps and rings overhead slide over the paint: this is where the speed is
  if(y>.05){vec2 q=vec2(r.x,-r.z)/y;float a=fract((q.y*7.+S)/44.);float l=smoothstep(.0,.05+ro*.2,a)*smoothstep(.17+ro*.3,.1,a)*smoothstep(2.6,1.2,abs(q.x))*smoothstep(7.,2.,abs(q.y));c+=mix(vec3(1.),Y,step(.5,fract((q.y*7.+S)/88.)))*l*2.6*(1.-ro*.7);}
  // the yellow rails of the road, seen from the side
  float sd=smoothstep(.06+ro*.1,.0,abs(y+.055))*smoothstep(.35,.8,abs(r.x));c+=Y*sd*2.4*(1.-ro*.6);
  return c;}
void main(){
  vec3 v=normalize(C-w);vec3 n=normalize(nn);if(dot(n,v)<0.)n=-n*1.;
  float f=pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);vec3 c;
  vec3 N=vec3(n.x,n.y*M,n.z);
  float key=max(dot(N,Md),0.);float top=max(N.y,0.);
  if(mt==0){c=vec3(.006)+env(r,.04)*(.045+.955*f)*mix(.35,1.,ao)+vec3(.012)*top*ao;}
  else if(mt==1){c=vec3(.009)*(.4+ao)+env(r,.45)*(.03+.3*f)*ao;}
  else if(mt==2){c=Y*(.34+.5*top+.45*key)*mix(.4,1.,ao)+env(r,.1)*(.05+.6*f);}
  else if(mt==3){c=Y*1.02;}
  else if(mt==4){c=mix(vec3(1.,.96,.82),Y,.12)*1.3*(1.+Bo*.4);}
  else {c=vec3(.003)+env(r,.0)*(.06+.94*f)*mix(.6,1.,ao);}
  o=vec4(c,1.);}`;
/* ---- trails and glows */
const VS_TRAIL = COMMON + `layout(location=0)in vec4 p;out vec2 q;void main(){vec3 w=p.xyz;w.y*=M;q=vec2(fract(p.w),floor(p.w)*.5);gl_Position=VP*vec4(w,1.);}`;
const FS_TRAIL = COMMON + `in vec2 q;out vec4 o;uniform float Tr;void main(){float a=pow(1.-q.x,1.7)*(1.-pow(abs(q.y*2.-1.),1.6));vec3 c=mix(Y,vec3(1.,.97,.86),pow(1.-q.x,6.));o=vec4(c*a*Tr,0.);}`;
const VS_GLOW = COMMON + `uniform vec3 P[3];uniform vec2 Gs;out vec2 q;void main(){q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;vec3 p=P[gl_InstanceID];p.y*=M;vec4 c=VP*vec4(p,1.);
  float s=gl_InstanceID==2?.55:1.;c.xy+=q*vec2(Gs.x*R.y/R.x,Gs.y)*s*VP[1][1]*.5;gl_Position=c;}`.replace('VP[1][1]*.5', '1.');
const FS_GLOW = COMMON + `in vec2 q;out vec4 o;uniform float Ga;void main(){float d=length(q);float a=pow(max(1.-d,0.),3.)*.5+pow(max(1.-d*1.9,0.),3.)*.9;float st=pow(max(1.-abs(q.y)*14.,0.),2.)*pow(max(1.-abs(q.x),0.),2.)*.5;o=vec4((Y*a+vec3(1.,.95,.8)*st)*Ga,0.);}`;
/* ---- the last look: glow, tape, grain */
const FS_BLUR = COMMON + `in vec2 uv;out vec4 o;uniform sampler2D A;uniform vec2 B;uniform float Th;void main(){vec3 c=vec3(0);float n=0.;
  for(int i=-4;i<=4;i++){float g=exp(-float(i*i)*.11);vec3 s=texture(A,uv+B*float(i)).rgb;if(Th>0.){float l=max(s.r,s.g);s*=smoothstep(Th,1.,l);}c+=s*g;n+=g;}o=vec4(c/n,1.);}`;
const FS_OUT = COMMON + `in vec2 uv;out vec4 o;uniform sampler2D A,G1,G2;uniform float Vh,Fl,Dk,Ti,Me;
void main(){
  vec2 u=uv;float y=u.y;float n1=0.;
  if(Vh>0.){
    float t=floor(Ti*24.);
    float b=h1(floor(y*42.)+t*3.);float big=smoothstep(.1,.0,abs(fract(y*1.-Ti*.9)-.5));
    u.x+=((b-.5)*.035*step(.72,b)+sin(y*260.+Ti*70.)*.0016+big*(h1(floor(y*240.)+t)-.5)*.14)*Vh;
    u.x+=(1.-smoothstep(0.,.11,y))*(h1(floor(y*380.)+t)-.35)*.11*Vh;
    n1=big*.5*step(.55,h2(vec2(floor(uv.x*130.),floor(y*330.))+t))+ (1.-smoothstep(0.,.09,y))*.35*step(.7,h2(vec2(floor(uv.x*90.),floor(y*300.))+t));
  }
  vec3 c=texture(A,u).rgb;
  if(Vh>0.){vec3 s=texture(A,u+vec2(.007*Vh,0.)).rgb;c=mix(c,max(c,s*vec3(.9,.62,.1)),.6*Vh);c*=1.-.16*Vh*step(.5,fract(gl_FragCoord.y*.34));c+=vec3(n1)*Vh;}
  float mx=max(c.r,max(c.g,c.b));c+=(texture(G1,u).rgb*.38+texture(G2,u).rgb*.34)*(1.-smoothstep(.25,.9,mx));
  c=c*(1.-Dk);c+=vec3(1.)*Fl*smoothstep(.05,.8,max(c.r,c.g))+vec3(.05)*Fl;
  c+=(h2(gl_FragCoord.xy+fract(Ti)*71.)-.5)*.018*(1.-Me);
  c=mix(c,Y,smoothstep(.55,1.,Me));
  o=vec4(c,1.);}`;

export async function world(cv, o = {}) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep, desynchronized: false });
  if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x };
  const P = (v, f) => { const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); return { p, a, b, u: {} } };
  const pr = { sky: P(VS_FULL, FS_SKY), gr: P(VS_GROUND, FS_GROUND), city: P(VS_CITY, FS_CITY), ring: P(VS_RING, FS_RING), box: P(VS_BOX, FS_BOX), ramp: P(VS_RAMP, FS_RAMP), str: P(VS_STREAK, FS_STREAK), rain: P(VS_RAIN, FS_STREAK), spk: P(VS_SPARK, FS_STREAK), ship: P(VS_SHIP, FS_SHIP), tr: P(VS_TRAIL, FS_TRAIL), glow: P(VS_GLOW, FS_GLOW), blur: P(VS_FULL, FS_BLUR), out: P(VS_FULL, FS_OUT) };
  // all of them are handed to the card at once and it is left alone until they are ready: the page never waits
  const side = gl.getExtension('KHR_parallel_shader_compile'), all = Object.values(pr); gl.flush();
  for (let i = 0; i < 600 && !gl.isContextLost() && (side ? !all.every(x => gl.getProgramParameter(x.p, side.COMPLETION_STATUS_KHR)) : i < 1); i++) await new Promise(r => setTimeout(r, 16));
  for (const x of all) {
    if (!gl.getProgramParameter(x.p, gl.LINK_STATUS)) throw new Error((gl.getShaderInfoLog(x.a) || '') + (gl.getShaderInfoLog(x.b) || '') + gl.getProgramInfoLog(x.p));
    const n = gl.getProgramParameter(x.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(x.p, i).name.replace('[0]', ''); x.u[k] = gl.getUniformLocation(x.p, k) }
  }
  // ---- meshes
  const none = gl.createVertexArray();
  const cube = gl.createVertexArray(); {
    const a = []; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[ax] = s; const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; if (s < 0) q.reverse(); for (const [b, c] of q) { const p = [0, 0, 0]; p[ax] = s * .5; p[(ax + 1) % 3] = b * .5; p[(ax + 2) % 3] = c * .5; a.push(...p, ...n) } }
    gl.bindVertexArray(cube); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12) }
  }
  let ship = null, nShip = 0;
  const loadShip = b => {
    const [nv, ni] = new Uint32Array(b, 0, 2); ship = gl.createVertexArray(); gl.bindVertexArray(ship);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, 8, nv * 12), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_BYTE, false, 12, 9);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b.slice(8 + nv * 12, 8 + nv * 12 + ni * 2)), gl.STATIC_DRAW); nShip = ni; gl.bindVertexArray(null);
  };
  const TN = 26, trBuf = gl.createBuffer(), trVao = gl.createVertexArray(), trData = new Float32Array(TN * 2 * 4 * 2); gl.bindVertexArray(trVao); gl.bindBuffer(gl.ARRAY_BUFFER, trBuf); gl.bufferData(gl.ARRAY_BUFFER, trData, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  // ---- targets
  let W = 0, H = 0, fb = {}; const MS = o.ms ?? 4;
  const tex = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t };
  const mk = (w, h, ms, depth) => {
    const f = { w, h, f: gl.createFramebuffer(), d: [] }; gl.bindFramebuffer(gl.FRAMEBUFFER, f.f);
    if (ms) { const c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); f.d.push(['r', c]) }
    else { f.t = tex(w, h); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.t, 0); f.d.push(['t', f.t]) }
    if (depth) { const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); ms ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); f.d.push(['r', d]) }
    return f;
  };
  const free = f => { f.d.forEach(([k, x]) => k === 't' ? gl.deleteTexture(x) : gl.deleteRenderbuffer(x)); gl.deleteFramebuffer(f.f) };
  const size = (w, h) => {
    w = Math.max(64, w | 0); h = Math.max(64, h | 0); if (w === W && h === H) return; W = cv.width = w; H = cv.height = h; Object.values(fb).forEach(free);
    const e = (a, n) => Math.max(8, Math.round(a / n));
    fb = { ms: mk(W, H, MS, true), main: mk(W, H, 0, false), rf: mk(e(W, 2), e(H, 2), 0, true), a1: mk(e(W, 4), e(H, 4)), b1: mk(e(W, 4), e(H, 4)), a2: mk(e(W, 10), e(H, 10)), b2: mk(e(W, 10), e(H, 10)) };
  };
  // ---- maths
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] };
  const view = (c, t, roll) => { const f = nz(sub(t, c)); let r = nz(cr(f, [0, 1, 0])), u = cr(r, f); if (roll) { const k = Math.cos(roll), s = Math.sin(roll), R = r.map((v, i) => v * k + u[i] * s), U = u.map((v, i) => v * k - r[i] * s); r = R; u = U } return { m: [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, c), -dot(u, c), dot(f, c), 1], f, r, u } };
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s } return o };
  const persp = (fv, as, n, f, sy) => { const t = 1 / Math.tan(fv / 2); return [t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, sy || 0, 2 * f * n / (n - f), 0].map((v, i) => i === 9 ? (sy || 0) : i === 13 ? 0 : v) };
  // ---- one picture.  st: {s,x,roll,pitch,yaw}   cam: {p,t,fov,roll,shift}   moon: [x,y,r,slide]
  const draw = (st, cam, moon, fx, path) => {
    const as = W / H, y = height(st.s), pv = view(cam.p, cam.t, cam.roll || 0), pj = persp(cam.fov, as, .2, 2200, cam.shift || 0), VP = mul(pj, pv.m);
    const tf = Math.tan(cam.fov / 2), hz = -pv.f[1] / Math.max(.05, Math.hypot(pv.f[0], pv.f[2])) / tf - (cam.shift || 0);
    const md = nz(pv.f.map((v, i) => v + pv.r[i] * (moon[0] * as * tf) + pv.u[i] * ((moon[1] + (cam.shift || 0)) * tf)));
    const rx = st.roll || 0, px = st.pitch || 0, yw = st.yaw || 0, cz = Math.cos(rx), sz = Math.sin(rx), cx = Math.cos(px), sx = Math.sin(px), cy = Math.cos(yw), sy = Math.sin(yw), hv = .95 + Math.sin(st.s / V * 5.2) * .05;
    const Rz = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], Rx = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1], Ry = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1];
    const Wm = mul([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, st.x, y + hv, st.z || 0, 1], mul(Ry, mul(Rx, Rz)));
    const at = (a, b, c) => [Wm[0] * a + Wm[4] * b + Wm[8] * c + Wm[12], Wm[1] * a + Wm[5] * b + Wm[9] * c + Wm[13], Wm[2] * a + Wm[6] * b + Wm[10] * c + Wm[14]];
    { const q = at(0, .2, -.3), cx_ = VP[0] * q[0] + VP[4] * q[1] + VP[8] * q[2] + VP[12], cw_ = VP[3] * q[0] + VP[7] * q[1] + VP[11] * q[2] + VP[15]; draw.px = Math.min(1, Math.max(0, cx_ / cw_ * .5 + .5)) } // where the racer is on the picture
    const use = (p, M, rw, rh) => { gl.useProgram(p.p); const u = p.u; u.VP && gl.uniformMatrix4fv(u.VP, false, VP); u.C && gl.uniform3fv(u.C, cam.p); u.S && gl.uniform1f(u.S, st.s); u.T && gl.uniform1f(u.T, st.s / V); u.M && gl.uniform1f(u.M, M); u.K && gl.uniform1f(u.K, st.x); u.R && gl.uniform2f(u.R, rw, rh); u.Mo && gl.uniform4fv(u.Mo, moon); u.Md && gl.uniform3fv(u.Md, md); u.Hz && gl.uniform1f(u.Hz, hz); u.D0 && gl.uniform1f(u.D0, -(cam.back ?? -40)); u.Ch && gl.uniform1f(u.Ch, cam.city ?? 1); return u };
    // trails from the two engines
    if (path) { let i = 0; for (const sd of [-1, 1]) for (let k = 0; k < TN; k++) { const a = k / (TN - 1), L = fx.trail * a, p = path(st.s - L), c = at(sd * 1.27, .14, 2.5), X = c[0] + (p.x - st.x), Yy = c[1] + (height(st.s - L) - y), Z = c[2] + L, w = (fx.tw || .07) * (1 - a * .6); for (const e of [-1, 1]) { trData[i++] = X + (cam.side ? 0 : e * w); trData[i++] = Yy + (cam.side ? e * w : 0); trData[i++] = Z; trData[i++] = Math.min(.999, a) + (e < 0 ? 0 : 2) } } gl.bindBuffer(gl.ARRAY_BUFFER, trBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, trData) }
    const landed = (((st.s - R0 - RL) % J + J) % J) / V - AIR;
    const scene = (M, w, h) => {
      let u; gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(none); use(pr.sky, M, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      if (M > 0) { u = use(pr.gr, M, w, h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb.rf.t); gl.uniform1i(u.Rf, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
      gl.bindVertexArray(cube); use(pr.city, M, w, h); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, 58 * 8);
      use(pr.box, M, w, h); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, 4 + 68);
      gl.bindVertexArray(none); if (fx.rings !== 0) { use(pr.ring, M, w, h); gl.drawArraysInstanced(gl.TRIANGLES, 0, 72 * 6 * 3, 7) }
      use(pr.ramp, M, w, h); gl.drawArrays(gl.TRIANGLES, 0, 72);
      if (ship) { u = use(pr.ship, M, w, h); gl.uniformMatrix4fv(u.W, false, Wm); gl.uniform1f(u.Bo, fx.boost || 0); gl.bindVertexArray(ship); gl.drawElements(gl.TRIANGLES, nShip, gl.UNSIGNED_SHORT, 0) }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindVertexArray(none);
      u = use(pr.str, M, w, h); gl.uniform1f(u.Sp, fx.len ?? 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, fx.streaks ?? 260);
      u = use(pr.rain, M, w, h); gl.uniform3f(u.Bx, cam.p[0], 0, cam.p[2] - 30); gl.uniform1f(u.Wl, fx.rain ?? 1); if (M > 0) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 420);
      if (landed > 0 && landed < 1.3) { u = use(pr.spk, M, w, h); gl.uniform4f(u.P0, st.x, .5, -((-landed) * V) * 0 + landed * V * 0, landed); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 150) }
      if (path) { u = use(pr.tr, M, w, h); gl.uniform1f(u.Tr, fx.tr ?? 1); gl.bindVertexArray(trVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, TN * 2); gl.drawArrays(gl.TRIANGLE_STRIP, TN * 2, TN * 2); gl.bindVertexArray(none) }
      if (fx.glow) { u = use(pr.glow, M, w, h); gl.uniform3fv(u.P, [...at(-1.27, .14, 2.6), ...at(1.27, .14, 2.6), ...at(0, .13, 2.3)]); gl.uniform2f(u.Gs, fx.gs || 1.5, fx.gs || 1.5); gl.uniform1f(u.Ga, fx.glow * (.92 + .08 * Math.sin(st.s * 1.7))); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 3) }
      gl.disable(gl.BLEND); gl.depthMask(true);
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.rf.f); scene(-1, fb.rf.w, fb.rf.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.ms.f); scene(1, W, H);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb.main.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none);
    const pass = (src, dst, bx, by, th) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); gl.useProgram(pr.blur.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(pr.blur.u.A, 0); gl.uniform2f(pr.blur.u.B, bx, by); gl.uniform1f(pr.blur.u.Th, th); gl.drawArrays(gl.TRIANGLES, 0, 3) };
    pass(fb.main.t, fb.a1, 1.2 / fb.a1.w, 0, .62); pass(fb.a1.t, fb.b1, 0, 1.2 / fb.a1.h, 0); pass(fb.b1.t, fb.a2, 1.3 / fb.a2.w, 0, 0); pass(fb.a2.t, fb.b2, 0, 1.3 / fb.a2.h, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(pr.out.p); const u = pr.out.u;
    [[fb.main.t, 'A'], [fb.b1.t, 'G1'], [fb.b2.t, 'G2']].forEach(([t, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i) });
    gl.uniform1f(u.Vh, fx.vhs || 0); gl.uniform1f(u.Fl, fx.flash || 0); gl.uniform1f(u.Dk, fx.dark || 0); gl.uniform1f(u.Ti, fx.time ?? 0); gl.uniform1f(u.Me, fx.melt || 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return { gl, draw, size, loadShip, get w() { return W }, get h() { return H } };
}
