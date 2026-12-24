(()=>{
const root=document.getElementById('afterimage-art');if(!root)return;const canvas=root.querySelector('canvas'),pause=root.querySelector('.afterimage-pause');if(!canvas||!pause)return;
const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});
function start2D(canvas){const c=canvas.getContext('2d');if(!c)return;
let fx=.5,fy=.5,tx=.5,ty=.5,power=0,target=0,t=0,held=false,frame=0,stop=matchMedia('(prefers-reduced-motion: reduce)').matches;
function resize2(){const b=canvas.getBoundingClientRect();canvas.width=Math.max(1,Math.min(800,Math.round(b.width*1.3)));canvas.height=Math.max(1,Math.round(canvas.width*b.height/b.width));paint();}
const mask=document.createElement('canvas');mask.width=144;mask.height=104;const mc=mask.getContext('2d');let maskFrame=0;
function hash2(x,y){const z=Math.sin(x*127.1+y*311.7)*43758.5453;return z-Math.floor(z)}
function noise2(x,y){const a=Math.floor(x),b=Math.floor(y);let u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return (hash2(a,b)*(1-u)+hash2(a+1,b)*u)*(1-v)+(hash2(a,b+1)*(1-u)+hash2(a+1,b+1)*u)*v}
function fractal2(x,y){let a=.55,sum=0;for(let j=0;j<5;j++){sum+=noise2(x,y)*a;const nx=x*1.67-y*1.07+13.7;y=x*1.07+y*1.67+4.8;x=nx;a*=.49}return sum}
function smooth2(a,b,x){let f=Math.max(0,Math.min(1,(x-a)/(b-a)));return f*f*(3-2*f)}
function maskDraw(){const mw=mask.width,mh=mask.height,img=mc.createImageData(mw,mh),d=img.data;for(let j=0;j<mh;j++)for(let i=0;i<mw;i++){const u=i/(mw-1),v=1-j/(mh-1),dx=u-fx,dy=v-(1-fy),pressure=.21*power*Math.exp(-(dx*dx+dy*dy)*13);let x=u+dx*pressure,y=v+dy*pressure;const qx=fractal2(x*4+6.2+t*.03,y*4+1.9),qy=fractal2(x*4+2.1,y*4+8.8-t*.03);x+=(qx-.5)*.27;y+=(qy-.5)*.27;const broad=Math.exp(-Math.pow(Math.abs((u-.49)/.39),4)-Math.pow(Math.abs((v-.5+.16*(u-.49))/.32),2));const spill=.56*fractal2(x*4.3+1.6,y*4.3+4.7)+.28*fractal2(x*10.7+4.9,y*10.7+1.1)+.40*broad+.05*(fractal2(x*25,y*25)-.48)-.555;const a=smooth2(-.012,.023,spill)*smooth2(.003,.10,Math.min(u,1-u,v,1-v));const k=(j*mw+i)*4;d[k]=d[k+1]=d[k+2]=255;d[k+3]=Math.round(a*255)}mc.putImageData(img,0,0)}
function paint(){const w=canvas.width,h=canvas.height;if(maskFrame++%5===0||stop)maskDraw();const bg=c.createRadialGradient(w*.48,h*.42,0,w*.5,h*.5,w*.76);bg.addColorStop(0,'#4e1536');bg.addColorStop(.55,'#211025');bg.addColorStop(1,'#100912');c.fillStyle=bg;c.fillRect(0,0,w,h);c.globalCompositeOperation='screen';
for(let n=0;n<125;n++){c.beginPath();const u=n/124,a=u*6.283,rad=.12+u*.42;for(let j=0;j<=145;j++){const q=j/145*6.283;let x=.49+rad*Math.cos(q+a*.55)*(.7+.16*Math.sin(q*3+t*.19+a));let y=.5+rad*Math.sin(q+a*.55)*(.8+.22*Math.cos(q*2-t*.24+a));x+=.065*Math.sin(q*3+a+t*.29);y+=.06*Math.cos(q*2-a+t*.21);const dx=x-fx,dy=y-fy,d=Math.exp(-(dx*dx+dy*dy)*13)*power;x+=d*dy*.8;y-=d*dx*.8;if(j)c.lineTo(x*w,y*h);else c.moveTo(x*w,y*h);}c.strokeStyle=n%5===0?'rgba(237,116,136,.19)':n%3===0?'rgba(144,59,151,.15)':'rgba(159,36,76,.11)';c.lineWidth=n%5===0?1.2:.65;c.stroke();}c.globalCompositeOperation='destination-in';c.drawImage(mask,0,0,w,h);c.globalCompositeOperation='source-over';}
function tick2(){if(stop)return;t+=.018;fx+=(tx-fx)*.1;fy+=(ty-fy)*.1;power+=(target-power)*.06;paint();frame=requestAnimationFrame(tick2);}
function at(e){const b=canvas.getBoundingClientRect();tx=(e.clientX-b.left)/b.width;ty=(e.clientY-b.top)/b.height;target=held?1.5:.65;if(stop){fx=tx;fy=ty;power=target;paint();}}
canvas.addEventListener('pointerdown',e=>{held=true;canvas.setPointerCapture(e.pointerId);at(e)});canvas.addEventListener('pointermove',at);['pointerup','pointercancel','pointerleave'].forEach(n=>canvas.addEventListener(n,()=>{held=false;target=0;}));pause.textContent=stop?'Play':'Pause';pause.addEventListener('click',()=>{stop=!stop;pause.textContent=stop?'Play':'Pause';if(stop)cancelAnimationFrame(frame);else frame=requestAnimationFrame(tick2);});new ResizeObserver(resize2).observe(root);resize2();if(!stop)frame=requestAnimationFrame(tick2);}
if(!gl){start2D(canvas);return;}
const vert='attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}';
const frag=`
precision highp float;
uniform vec2 res,point;
uniform float time,disturb;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float f=0.,a=.55;mat2 m=mat2(.84,.54,-.54,.84);for(int i=0;i<5;i++){f+=a*noise(p);p=m*p*2.06+vec2(13.7,4.8);a*=.49;}return f;}
void main(){
vec2 uv=gl_FragCoord.xy/res, p=(gl_FragCoord.xy-.5*res)/min(res.x,res.y);
vec2 shapeP=uv;
vec2 touch=uv-point;
shapeP+=touch*.21*disturb*exp(-dot(touch,touch)*13.);
float drift=time*.014;
vec2 warp=vec2(fbm(shapeP*4.0+vec2(6.2+drift,1.9)),fbm(shapeP*4.0+vec2(2.1,8.8-drift)));
shapeP+=(warp-.5)*.27;
float broad=exp(-pow(abs((uv.x-.49)/.39),4.)-pow(abs((uv.y-.50+.16*(uv.x-.49))/.32),2.));
float pool=.56*fbm(shapeP*4.3+vec2(1.6,4.7))+.28*fbm(shapeP*10.7+vec2(4.9,1.1))+.40*broad;
float wisps=.05*(fbm(shapeP*25.)-.48);
float spill=pool+wisps-.555;
float edgeDistance=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
float opacity=smoothstep(-.012,.023,spill)*smoothstep(.003,.10,edgeDistance);
float t=time*.081;
vec2 cursor=(point*res-.5*res)/min(res.x,res.y);
vec2 d=p-cursor;
float radius=length(d);
float energy=exp(-radius*radius*9.)*disturb;
float angle=.9*energy;
p=cursor+mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*d;
p+=.045*energy*normalize(d+vec2(.001))*sin(radius*36.-time*.8);
vec2 z=p*2.9+vec2(.1,-.18);
vec2 q=vec2(fbm(z+vec2(t,-t*.3)),fbm(z+vec2(7.4,3.1)-t*.31));
vec2 r=vec2(fbm(z+3.4*q+vec2(2.2,6.2)+t*.55),fbm(z+3.6*q+vec2(8.7,2.8)-t*.42));
float f=fbm(z+4.1*r);
float field=f+.12*sin(p.x*3.+p.y*4.+t);
float lines=pow(1.-abs(sin(field*51.+3.4*r.x)),4.);
float micro=pow(1.-abs(sin(field*107.+r.y*4.)),7.);
float body=smoothstep(.25,.63,f);
float veil=smoothstep(.18,.76,r.x);
float light=smoothstep(.43,.76,f)*(.35+.65*veil);
float shade=.55+.45*sin(r.x*8.+f*5.);
vec3 ink=vec3(.031,.012,.044);
vec3 blood=vec3(.42,.025,.105);
vec3 violet=vec3(.165,.045,.32);
vec3 rose=vec3(.92,.27,.35);
vec3 pearl=vec3(.94,.61,.54);
vec3 col=mix(ink,mix(blood,violet,smoothstep(.35,.68,r.y)),body*.85);
col+=mix(rose,vec3(.43,.19,.69),shade)*light*.62;
col+=mix(vec3(.28,.035,.09),rose,light)*lines*body*.30;
col+=pearl*micro*pow(light,2.)*.22;
float highlight=exp(-pow((field-.54)*15.,2.))*.11;
col+=vec3(.91,.17,.24)*highlight;
col+=vec3(.13,.022,.075)*energy*light;
float vign=1.-.43*pow(clamp(length(p*vec2(.74,.95))/.76,0.,1.),1.45);
col*=vign;
float grain=hash(gl_FragCoord.xy+floor(time*5.))-.5;
col+=grain*.026;
float rim=1.-smoothstep(.015,.08,spill);
col=mix(col,col*.64+vec3(.11,.024,.044)*rim,rim*.58);
gl_FragColor=vec4(clamp(col,0.,1.)*opacity,opacity);
}`;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
let pr;try{pr=gl.createProgram();gl.attachShader(pr,shader(gl.VERTEX_SHADER,vert));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);}catch(e){const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);start2D(replacement);return;}
const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const a=gl.getAttribLocation(pr,'pos');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
const u={};['res','point','time','disturb'].forEach(n=>u[n]=gl.getUniformLocation(pr,n));
let px=.53,py=.52,tx=px,ty=py,amp=0,target=0,down=false,stopped=matchMedia('(prefers-reduced-motion: reduce)').matches,clock=7,previous=0,frame=0;
// A low-resolution, noise-field opacity safeguard for touch browsers whose WebGL compositing
// may expose the rectangular backing surface. It follows the same moving, pressure-distorted field.
const coarse=matchMedia('(pointer:coarse)').matches;
const mobileMask=document.createElement('canvas');mobileMask.width=72;mobileMask.height=54;
const maskCtx=coarse?mobileMask.getContext('2d'):null;let lastMask=-Infinity;
function mh(x,y){const z=Math.sin(x*127.1+y*311.7)*43758.5453;return z-Math.floor(z)}
function mn(x,y){const i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return (mh(i,j)*(1-a)+mh(i+1,j)*a)*(1-b)+(mh(i,j+1)*(1-a)+mh(i+1,j+1)*a)*b}
function mf(x,y){let a=.55,s=0;for(let j=0;j<5;j++){s+=a*mn(x,y);const nx=1.7304*x-1.1124*y+13.7;y=1.1124*x+1.7304*y+4.8;x=nx;a*=.49}return s}
function sm(a,b,x){const z=Math.max(0,Math.min(1,(x-a)/(b-a)));return z*z*(3-2*z)}
function maskMobile(){if(!maskCtx)return;const now=performance.now();if(now-lastMask<200)return;lastMask=now;const w=mobileMask.width,h=mobileMask.height,img=maskCtx.createImageData(w,h),d=img.data,drift=clock*.014;for(let j=0;j<h;j++)for(let i=0;i<w;i++){const u=i/(w-1),v=1-j/(h-1),dx=u-px,dy=v-py,k=.21*amp*Math.exp(-(dx*dx+dy*dy)*13);let x=u+dx*k,y=v+dy*k;const a=mf(x*4+6.2+drift,y*4+1.9),b=mf(x*4+2.1,y*4+8.8-drift);x+=(a-.5)*.27;y+=(b-.5)*.27;const base=Math.exp(-Math.pow(Math.abs((u-.49)/.39),4)-Math.pow(Math.abs((v-.5+.16*(u-.49))/.32),2));const pool=.56*mf(x*4.3+1.6,y*4.3+4.7)+.28*mf(x*10.7+4.9,y*10.7+1.1)+.40*base+.05*(mf(x*25,y*25)-.48)-.515;const alpha=sm(-.022,.04,pool)*sm(.003,.1,Math.min(u,1-u,v,1-v));const z=(j*w+i)*4;d[z]=d[z+1]=d[z+2]=255;d[z+3]=Math.round(255*alpha)}maskCtx.putImageData(img,0,0);const url='url("'+mobileMask.toDataURL('image/png')+'")';canvas.style.webkitMaskImage=url;canvas.style.maskImage=url;canvas.style.webkitMaskSize='100% 100%';canvas.style.maskSize='100% 100%';canvas.style.webkitMaskRepeat='no-repeat';canvas.style.maskRepeat='no-repeat';}
function draw(){maskMobile();gl.uniform2f(u.res,canvas.width,canvas.height);gl.uniform2f(u.point,px,py);gl.uniform1f(u.time,clock);gl.uniform1f(u.disturb,amp);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
function resize(){const b=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,1.5,850/Math.max(b.width,b.height));canvas.width=Math.max(1,Math.round(b.width*ratio));canvas.height=Math.max(1,Math.round(b.height*ratio));gl.viewport(0,0,canvas.width,canvas.height);draw();}
function tick(now){if(stopped)return;const dt=previous?Math.min(.05,(now-previous)/1000):0;previous=now;clock+=dt;px+=(tx-px)*.085;py+=(ty-py)*.085;amp+=(target-amp)*.042;draw();frame=requestAnimationFrame(tick);}
function locate(e){const r=canvas.getBoundingClientRect();tx=(e.clientX-r.left)/r.width;ty=1-(e.clientY-r.top)/r.height;target=down?2.1:.75;if(stopped){px=tx;py=ty;amp=target;draw();}}
canvas.addEventListener('pointerdown',e=>{down=true;canvas.setPointerCapture(e.pointerId);locate(e)});
canvas.addEventListener('pointermove',locate);
canvas.addEventListener('pointerup',()=>{down=false;target=0;if(stopped){amp=0;draw();}});
canvas.addEventListener('pointerleave',()=>{if(!down)target=0;});
canvas.addEventListener('pointercancel',()=>{down=false;target=0;});
pause.textContent=stopped?'Play':'Pause';
pause.addEventListener('click',()=>{stopped=!stopped;pause.textContent=stopped?'Play':'Pause';pause.setAttribute('aria-label',stopped?'Play animation':'Pause animation');if(stopped)cancelAnimationFrame(frame);else{previous=0;frame=requestAnimationFrame(tick);}});
new ResizeObserver(resize).observe(root);resize();if(!stopped)frame=requestAnimationFrame(tick);
})();