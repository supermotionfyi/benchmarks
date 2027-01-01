export const PAPER_SKSL = `uniform float3 iResolution;
uniform float iTime;
uniform float uMode;
uniform float uVignette;

float hash(float2 p) { return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
float noise(float2 p) {
    float2 q=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(q),hash(q+float2(1,0)),f.x),mix(hash(q+float2(0,1)),hash(q+1.),f.x),f.y);
}
half4 main(float2 p) {
    float2 uv=p/iResolution.xy;
    float2 d=(uv-float2(.52,.48))*float2(1.15,1.);
    float cloud=noise(p/280.)*.5+noise(p/81.)*.22+noise(p/14.)*.09;
    float grain=(hash(floor(p*.72)+floor(iTime*24.)*19.7)-.5)*.058;
    float edge=smoothstep(.20,.79,length(d));
    float3 c=float3(.883,.880,.857)+(cloud-.4)*.085+grain;
    c-=edge*(.10+uVignette*.72);
    if(uMode>.5 && uMode<1.5) c=float3(.048,.049,.048)+(cloud-.4)*.021+grain*.20;
    if(uMode>1.5) c=float3(.91,.105,.065)+(cloud-.4)*.09+grain*.7-edge*.10;
    return half4(c,1);
}`;

export const THERMAL_CUT_SKSL = `uniform int iFrame;
float hash(float2 p) {return fract(sin(dot(p,float2(127.1,311.7)))*43758.5453);}
half4 main(float2 p) {
    float f=float(iFrame);
    float grain=hash(floor(p*.8)+f*21.3)-.5;
    float reveal=smoothstep(.9,3.8,f);
    float vignette=smoothstep(220.,1050.,length((p-float2(735,590))*float2(1.,.8)));
    float3 paper=float3(.878,.875,.853)-vignette*.10;
    float3 c=mix(float3(.044,.043,.044),paper,reveal);
    float y=970.-f*134.;
    float glow=exp(-pow((p.y-y)/190.,2.)-pow((p.x-690.)/580.,2.));
    float strength=max(0.,1.-f*.36);
    c=mix(c,float3(.93,.018,.003),glow*strength);
    c=mix(c,float3(1.,.64,.025),pow(glow,2.6)*strength);
    c=mix(c,float3(1.,.94,.70),pow(glow,7.)*strength);
    c+=grain*mix(.014,.052,reveal);
    return half4(c,1);
}`;

export const IMPACT_SKSL = `uniform float uAge;
uniform float uSeed;
uniform float2 uDirection;
float hash(float p) { return fract(sin(p*127.1+uSeed*71.7)*43758.5453); }
half4 main(float2 p) {
    float2 q=p-float2(170.);
    float t=uAge;
    float fade=exp(-t*.42);
    float r=length(q);
    float grain=fract(sin(dot(floor(p),float2(127.1,311.7)))*43758.5453);
    float cloud=exp(-r*r/(2300.+t*380.))*.76;
    cloud*=smoothstep(.16,.92,grain);
    float rays=0.;
    for(int i=0;i<7;i++) {
        float fi=float(i);
        float angle=hash(fi)*6.283185;
        float2 v=float2(cos(angle),sin(angle));
        float along=dot(q,v);
        float side=abs(q.x*v.y-q.y*v.x);
        float start=32.+t*7.;
        float len=28.+hash(fi+11.)*54.;
        float tip=clamp((along-start)/len,0.,1.);
        float width=(1.-tip)*(2.+hash(fi+41.)*3.);
        float ray=(1.-smoothstep(width,width+1.,side))*step(start,along)*step(along,start+len);
        rays=max(rays,ray);
    }
    float alpha=clamp(max(cloud,rays)*fade,0.,1.);
    return half4(half3(float3(.96,.59,.025)*alpha),half(alpha));
}`;

export const SIGNAL_SKSL = `uniform float3 iResolution;
uniform float iTime;
uniform int iFrame;
uniform float4 uPose;
uniform float uAngle;
uniform float uPower;

float hash(float2 p) { return fract(sin(dot(p,float2(127.1,311.7)))*43758.5453); }
float noise(float2 p) {
    float2 q=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(q),hash(q+float2(1,0)),f.x),mix(hash(q+float2(0,1)),hash(q+1.),f.x),f.y);
}
float cusp(float2 p) {
    float2 q=p-uPose.xy;
    float2 radius=uPose.zw;
    q=float2(cos(uAngle)*q.x+sin(uAngle)*q.y,-sin(uAngle)*q.x+cos(uAngle)*q.y)/radius;
    float2 a=max(abs(q),float2(.00001));
    float f=pow(a.x,uPower)+pow(a.y,uPower)-1.;
    float2 gradient=uPower*pow(max(a,float2(.035)),float2(uPower-1.))/radius;
    return f/max(length(gradient),.0002);
}
half4 main(float2 p) {
    float f=float(iFrame);
    float2 warped=p+float2(noise(p/8.+float2(iTime*.4,0.))-.5,noise(p/13.)-.5)*2.;
    float fold=clamp(f-43.,0.,1.);
    float2 cuspPoint=float2(warped.x*mix(1.,.72,fold),535.+(warped.y-535.)*mix(1.,1.45,fold));
    float d=cusp(cuspPoint);
    float3 paper=float3(.896,.89,.885);
    float2 light=(p-float2(1190.,545.))/float2(800.,1160.);
    float illumination=exp(-dot(light,light)*1.16);
    float3 shadow=float3(.075,.071,.074);
    float3 c=mix(shadow,paper,smoothstep(.12,.94,illumination));
    c-=pow(max(0.,(500.-p.y)/500.),1.3)*.14*smoothstep(300.,850.,p.x);
    c+=exp(-pow((p.x-350.)/170.,2.))*float3(.105,.070,.067);
    float shoulder=exp(-abs(d)/125.)*.19;
    c+=float3(.36,.145,.072)*shoulder;
    float edge=exp(-abs(d)/8.5);
    float bloom=exp(-abs(d)/26.);
    float blue=smoothstep(4.,16.,f);
    float3 core=mix(float3(.06,.84,.76),float3(.12,.25,.81),blue);
    core+=float3(.02,.09,.03)*noise(p/100.);
    float softness=mix(17.,3.2,smoothstep(2.,8.,f));
    float inside=1.-smoothstep(-softness,softness,d);
    float3 electric=mix(core,float3(.12,.63,.54),exp(-abs(d)/14.)*.77);
    c=mix(c,electric,inside);
    c+=float3(.018,.14,.105)*bloom*(1.-inside)+float3(.01,.025,.018)*edge;
    float wash=f==3. ? .63 : f==4. ? .35 : f==5. ? .13 : 0.;
    c=mix(c,float3(.885,.885,.875),wash);
    if(f==0.) c=mix(float3(.90,.035,.028),float3(.95,.78,.17),inside);
    if(f==1.) c=mix(float3(.86,.67,.02),float3(.80,.93,.08),inside*.83);
    if(f==2.) c=float3(.89,.89,.88);
    if(f>=41.) {
        float a=clamp(f-41.,0.,1.);
        float b=clamp(f-42.,0.,1.);
        float e=clamp(f-43.,0.,1.);
        float2 centre=mix(float2(810,540),float2(730,530),a);
        centre=mix(centre,float2(610,550),b);
        centre=mix(centre,float2(430,540),e);
        float2 radius=mix(float2(590,650),float2(470,540),a);
        radius=mix(radius,float2(365,445),b);
        radius=mix(radius,float2(200,275),e);
        float2 q=(p-centre)/radius;
        float r=length(q);
        float glow=exp(-pow(r,2.55)*1.55);
        float halo=exp(-pow((r-.81)*3.8,2.));
        float3 hot=mix(float3(.84,.61,.47),float3(.94,.40,.19),a);
        hot=mix(hot,float3(.99,.35,.065),b);
        hot=mix(hot,float3(.96,.22,.015),e);
        float3 dark=float3(.045,.043,.044);
        c=dark+(hot-dark)*glow+float3(.15,-.026,-.012)*halo;
        float3 filament=mix(float3(.14,.075,.47),float3(.52,.012,.045),clamp((f-41.)*.5,0.,1.));
        c=mix(c,filament*(.60+.40*exp(-abs(d)/90.)),inside*.92);
        c+=float3(.10,.06,.042)*exp(-abs(d)/4.5);
    }
    float grain=(hash(floor(p*.73)+f*19.7)-.5)*.072;
    c+=(noise(p/77.)-.5)*.022+grain;
    return half4(clamp(c,0.,1.),1.);
}`;

export const OBJECT_SKSL = `uniform shader uAtlas;
uniform float2 uOrigin;
uniform float3 uCenter;
uniform float3 uRight;
uniform float3 uDown;
uniform float uSize;
uniform float2 uStretch;
uniform float2 uCell;
uniform float uHeat;
uniform float uSoot;
uniform float uPixels;

half4 sampleObject(float2 p) {
    float3 ray=float3((p+uOrigin-float2(720,540))/1250.,1.);
    float3 normal=cross(uRight,uDown);
    float den=dot(ray,normal);
    if(abs(den)<.00001) return half4(0);
    float3 hit=ray*(dot(uCenter,normal)/den)-uCenter;
    float2 uv=float2(dot(hit,uRight),dot(hit,uDown))/(uSize*uStretch)+.5;
    if(min(uv.x,uv.y)<0. || max(uv.x,uv.y)>=1.) return half4(0);
    half4 c=uAtlas.eval(uCell+floor((floor(uv*uPixels)+.5)*(64./uPixels))+.5);
    float shade=.82+.18*abs(normal.z);
    c.rgb*=shade;
    if(uHeat>0.) {
        float h=sin(uv.x*5.+uv.y*8.)*.5+.5;
        float3 heat=mix(float3(.9,.09,.015),float3(1.,.9,.39),h);
        c.rgb=mix(c.rgb,half3(heat)*c.a,uHeat);
    }
    float stain=1.-smoothstep(.28,.60,length((uv-float2(.43,.5))*float2(1.,.82)));
    c.rgb=mix(c.rgb,half3(.022,.019,.016)*c.a,uSoot*stain);
    return c;
}
half4 main(float2 p) {
    return (sampleObject(p+float2(-.28,-.28))+sampleObject(p+float2(.28,-.28))
           +sampleObject(p+float2(-.28,.28))+sampleObject(p+float2(.28,.28)))*.25;
}`;

export const HAND_SKSL = `uniform shader uField;
uniform float2 uAtlas;
uniform float4 uRect;
uniform float iTime;
uniform int iFrame;

float hash(float2 p) { return fract(sin(dot(p,float2(127.1,311.7)))*43758.5453); }
float noise(float2 p) {
    float2 a=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(a),hash(a+float2(1,0)),f.x),
               mix(hash(a+float2(0,1)),hash(a+1.),f.x),f.y);
}
half4 field(float2 p) {
    float2 q=p-uRect.xy;
    if(min(q.x,q.y)<0. || q.x>=uRect.z || q.y>=uRect.w) return half4(0);
    return uField.eval(uAtlas+q);
}
float3 thermal(float h) {
    float3 c=mix(float3(.15,.025,.28),float3(.65,.016,.14),smoothstep(.03,.24,h));
    c=mix(c,float3(.96,.075,.016),smoothstep(.24,.45,h));
    c=mix(c,float3(1.,.51,.018),smoothstep(.44,.72,h));
    c=mix(c,float3(1.,.83,.31),smoothstep(.69,.88,h));
    return mix(c,float3(1.,.96,.80),smoothstep(.87,1.,h));
}
half4 main(float2 p) {
    float grain=hash(floor(p*.84)+float(iFrame)*19.7)-.5;
    float cloud=(noise(p/290.)-.5)*.017+(noise(p/59.)-.5)*.005;
    float flare=smoothstep(1.65,2.0833,iTime);
    float light=exp(-length((p-float2(790,620))/float2(850,770)));
    float3 bg=float3(.046,.049,.050)+cloud+grain*.012;
    bg+=flare*(float3(.17,.14,.15)*light+float3(.024,.005,.002));
    half4 f=field(p);
    float alpha=float(f.a);
    float heat=alpha>.001 ? float(f.r)/alpha : .3;
    float halo=(field(p+float2(14,0)).a+field(p-float2(14,0)).a
               +field(p+float2(0,14)).a+field(p-float2(0,14)).a)*.25;
    bg+=float3(.16,.025,.004)*halo*(1.-alpha)*.18;
    float3 body=thermal(heat+grain*.018);
    body+=grain*.021+(noise(p/3.1)-.5)*.007;
    return half4(mix(bg,body,alpha),1);
}`;

export const PERFORMANCE_SKSL = `uniform shader uSource;
uniform int iFrame;
float box(float2 p,float4 r) {
    float2 d=max(r.xy-p,p-r.zw);
    return 1.-smoothstep(-3.,5.,max(d.x,d.y));
}
half4 boundary(float2 p) {
    return (uSource.eval(p+float2(5,0))+uSource.eval(p-float2(5,0))
        +uSource.eval(p+float2(0,5))+uSource.eval(p-float2(0,5)))*.25;
}
half4 main(float2 p) {
    half4 c=uSource.eval(p);
    if(iFrame<9) {
        float2 d=max(float2(150,466)-p,p-float2(782,610));
        float a=1.-smoothstep(-12.,18.,max(d.x,d.y));
        float chroma=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
        a*=1.-smoothstep(.08,.18,chroma);
        return mix(c,uSource.eval(float2(105.+p.x*.04,p.y)),a);
    }
    float4 r=float4(166,482,595,598);
    float2 uv=clamp((p-r.xy)/(r.zw-r.xy),0.,1.);
    half4 vertical=mix(boundary(float2(p.x,r.y)),boundary(float2(p.x,r.w)),uv.y);
    half4 horizontal=mix(boundary(float2(r.x,p.y)),boundary(float2(r.z,p.y)),uv.x);
    half4 corners=mix(mix(boundary(r.xy),boundary(r.zy),uv.x),
                      mix(boundary(r.xw),boundary(r.zw),uv.x),uv.y);
    half4 grain=uSource.eval(p-float2(0,137))-boundary(p-float2(0,137));
    float a=box(p,float4(181,499,579,578));
    c=mix(c,clamp(vertical+horizontal-corners+grain*.7,0.,1.),a);
    float caret=box(p,float4(630,505,662,570));
    c=mix(c,uSource.eval(p-float2(27,0)),caret);
    return c;
}`;

export const PRINT_SKSL = `uniform float iTime;
uniform float uStrength;
float hash(float2 p) { return fract(sin(dot(p,float2(17.13,93.17)))*47111.81); }
half4 main(float2 p) {
    float h=hash(floor(p*.78)+floor(iTime*24.)*float2(13,37));
    float a=abs(h-.5)*uStrength;
    return half4(half3(step(.5,h)*a),a);
}`;

export const SVG_LAYER_SKSL = `uniform shader uLayer;
half4 main(float2 p) {
    return uLayer.eval(p);
}`;
