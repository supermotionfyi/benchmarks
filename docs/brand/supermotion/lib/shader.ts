import type { Look } from "./ink";
import type { P } from "./rig";

export const TILE = 1024;
const NUMBER: Record<Look, number> = { pencil: 0, blueprint: 1, paper: 5 };

const NOISE = `float h1(vec2 p){ p=fract(p*vec2(0.1031,0.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
vec2 spin(vec2 p,float a){ return vec2(p.x*cos(a)+p.y*sin(a),-p.x*sin(a)+p.y*cos(a)); }
vec3 ramp5(float t,vec3 a,vec3 b,vec3 c,vec3 d,vec3 e){ t=clamp(t,0.0,0.999)*5.0; return t<1.0?a:t<2.0?b:t<3.0?c:t<4.0?d:e; }`;
const SKIN = `vec3 inkOf(int id){ return id==0?vec3(0.957,0.945,1.0):vec3(1); }
float inkForce(int id){ return id==5?0.5:id==0?0.92:1.0; }
vec3 skin(int id,int mat,float t,vec2 b){
  if(mat==2) return id==0?vec3(0.03,0.02,0.07):id==1?vec3(0.08,0.22,0.69):vec3(0.075,0.035,0.2);
  bool w=mat==1;
  if(id==0){ vec3 on=w?vec3(0.957,0.945,1.0):t>0.6?vec3(0.85,0.795,1.0):vec3(0.56,0.39,1.0); float g=n(b*0.42)*0.5+n(b*0.95+9.0)*0.5; float s=0.5+0.5*sin(spin(b,-0.95).y*(t>0.3?0.42:0.62)+n(b*0.05)*2.2); float cover=(w?0.45:0.42)+t*0.42+(s-0.5)*(0.42-0.12*t); return mix(vec3(0.092,0.088,0.115),on,clamp(cover*smoothstep(0.16,0.42,g+t*0.16),0.0,1.0)); }
  if(id==1) return mix(vec3(0.082,0.275,0.753),w?vec3(1):vec3(0.663,0.545,1.0),0.2+0.62*t);
  vec3 v0=w?vec3(0.60,0.60,0.75):vec3(0.20,0.11,0.51), v2=w?vec3(0.88,0.87,0.94):vec3(0.47,0.29,0.93), v3=w?vec3(0.96,0.95,0.98):vec3(0.60,0.42,0.99), v4=w?vec3(1):vec3(0.82,0.73,1.0);
  float e=n(b*0.32)+n(b*0.75)-n(b*0.32-0.5)-n(b*0.75-0.9);
  return ramp5(t,v0*1.04,mix(v0,v2,0.5),v2,v3,v4)*(1.0+e*0.16);
}`;
const PAINT = `float figure(vec2 p){ vec4 q=CODE(p); return q.a; }
float soft(vec2 p,float r){ float s=0.0; for(int i=0;i<32;i++){ float g=float(i)*2.399, d=sqrt((float(i)+0.5)/32.0)*r; s+=figure(p+vec2(cos(g),sin(g))*d); } return s/32.0; }
vec3 back(vec2 p){
  vec2 s=vec2((p.x-mid.x)*fit+960.0,(p.y-cam.z)*fit+900.0);
  vec3 c=SKY(vec2(s.x+scenery*0.05,max(2.0,s.y)));
  vec4 m=NEAR(vec2(s.x+scenery*0.12,max(2.0,s.y)));
  c=c*(1.0-m.a)+m.rgb;
  if(p.y>cam.z){
    float k=max(0.02,(p.y-cam.z)/max(1.0,cam.y)), u=(p.x-mid.x)/k, v=cam.w*1100.0/k-1100.0;
    vec2 g=vec2(u+cam.x,-v);
    vec3 f=vec3(0.0);
    for(int i=0;i<6;i++) f+=FLOOR((g+vec2((float(i)/5.0-0.5)*(ID==1?0.0:blur),0.0))*grain)/6.0;
    vec3 far=(FLOOR(vec2(100.0,200.0))+FLOOR(vec2(520.0,700.0))+FLOOR(vec2(830.0,330.0)))/3.0;
    c=mix(far,f,smoothstep(0.12,0.5,k))*mix(0.9,1.0,smoothstep(0.0,90.0,p.y-cam.z));
  }
  return c;
}
vec4 main(vec2 at){
  vec2 raw=at/unit;
  float e=cut.y>0.5?raw.x-cut.x-tear(raw.y):1.0;
  if(e<=0.0){ float w=smoothstep(-44.0,0.0,e); return vec4(0.0,0.0,0.0,0.5*w*w); }
  vec2 p=raw;
  if(ID==0) p+=(vec2(n(p*0.05),n(p*0.05+40.0))-0.5)*3.0;
  vec3 c=back(p);
  if(ID==0){ vec2 a=max(calm.xy-raw,raw-calm.zw); c=mix(c,vec3(0.088,0.086,0.104),hush*(1.0-smoothstep(0.0,70.0,length(max(a,0.0))))); }
  float ground=cam.z+cam.y*cam.w;
  if(ID!=1){ vec2 o=(p-vec2(hip.x,ground))/vec2(300.0,30.0)/cam.w; c*=1.0-0.34*(1.0-smoothstep(0.1,1.0,length(o)))*lift; }
  if(ID==5) c*=1.0-0.5*soft(p-vec2(18.0,26.0),24.0);
  vec3 k=vec3(0.0); float hits=0.0; vec2 b=p-hip;
  for(int j=0;j<4;j++){
    vec4 z=CODE(p+vec2(j==0||j==2?-0.25:0.25,j<2?-0.25:0.25)/unit);
    if(z.a<0.5) continue;
    int m=z.g<0.125?1:z.g<0.375?0:2;
    k+=mix(skin(ID,m,z.r,b),inkOf(ID),z.b*inkForce(ID)); hits+=1.0;
  }
  if(hits>0.0) c=mix(c,k/hits,hits*0.25);
  if(ID==5){ float v=n(p*0.3)-n(p*0.3-0.6)+n(p*0.8)-n(p*0.8-0.9); c*=1.0+v*0.07; }
  return vec4(clamp(c,0.0,1.0),1.0);
}`;

const number = (v: number) => v.toFixed(3);
const tearLine = (points: P[]) =>
  "float tear(float y){\n" +
  points.slice(1).map((b, i) => {
    const a = points[i]!;
    return "  if(y<" + number(b[1]) + ") return mix(" + number(a[0]) + "," + number(b[0]) + ",(y-" + number(a[1]) + ")/" + number(b[1] - a[1]) + ");\n";
  }).join("") +
  "  return " + number(points.at(-1)![0]) + ";\n}";

export const sksl = (look: Look, tear: P[]) => `uniform shader sky; uniform shader near; uniform shader tile; uniform shader code;
uniform float unit, fit, scenery, blur, grain, lift, hush;
uniform vec2 mid, hip, cut;
uniform vec4 cam, calm;
vec3 SKY(vec2 p){ return vec3(sky.eval(p*0.75).rgb); }
vec4 NEAR(vec2 p){ return vec4(near.eval(p*0.75)); }
vec3 FLOOR(vec2 p){ return vec3(tile.eval(p).rgb); }
vec4 CODE(vec2 p){ return vec4(code.eval(p*unit*2.0)); }
${tearLine(tear)}
${[NOISE, SKIN, PAINT].join("\n").replace(/\bID\b/g, String(NUMBER[look]))}`;
