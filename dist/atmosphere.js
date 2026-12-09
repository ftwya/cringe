// Decorative scene only; no application or personal data is read or stored.
const canvas=document.createElement('canvas');canvas.id='daylight-scene';canvas.setAttribute('aria-hidden','true');document.body.prepend(canvas);
const ctx=canvas.getContext('2d',{alpha:false}),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let W=0,H=0,dpr=1,target=0,current=0,raf=0,last=-1;
const smooth=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));const rgb=a=>'rgb('+a.join(',')+')';const lerp3=(day,dusk,night,p)=>p<.53?mix(day,dusk,smooth(.15,.53,p)):mix(dusk,night,smooth(.53,.87,p));let seed=1234;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};const stars=Array.from({length:85},()=>[rand(),rand()*.65,rand()*1.1+.35]);
function draw(p){const night=smooth(.52,.9,p),sunset=smooth(.18,.58,p),top=lerp3([170,214,238],[119,128,168],[7,15,32],p),bottom=lerp3([232,241,226],[246,183,135],[34,41,66],p);let sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,rgb(top));sky.addColorStop(.64,rgb(bottom));sky.addColorStop(1,rgb(lerp3([204,222,175],[162,127,117],[17,28,40],p)));ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
const sx=W*(.76-.12*sunset),sy=H*(.18+.65*sunset),r=Math.min(W,H)*.065;ctx.save();ctx.globalAlpha=1-night;const glow=ctx.createRadialGradient(sx,sy,r*.3,sx,sy,r*6);glow.addColorStop(0,'rgba(255,244,197,.7)');glow.addColorStop(.25,'rgba(255,224,161,.17)');glow.addColorStop(1,'rgba(255,218,156,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff5d5';ctx.beginPath();ctx.arc(sx,sy,r,0,Math.PI*2);ctx.fill();ctx.restore();
ctx.save();ctx.globalAlpha=night;stars.forEach(([x,y,s])=>{ctx.fillStyle='rgba(233,239,255,'+(.35+s*.35)+')';ctx.beginPath();ctx.arc(x*W,y*H,s,0,Math.PI*2);ctx.fill()});const mx=W*.79,my=H*.21,mr=Math.min(W,H)*.025;ctx.shadowColor='#dce8f6';ctx.shadowBlur=15;ctx.fillStyle='#dce8f6';ctx.beginPath();ctx.arc(mx,my,mr,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle=rgb(mix(top,bottom,.3));ctx.beginPath();ctx.arc(mx+mr*.4,my-mr*.22,mr*.93,0,Math.PI*2);ctx.fill();ctx.restore();
const hills=[{y:.72,c:lerp3([151,182,155],[146,122,126],[28,40,55],p),k:0},{y:.8,c:lerp3([117,157,127],[108,109,110],[20,33,45],p),k:1},{y:.91,c:lerp3([85,134,103],[74,87,83],[12,24,34],p),k:2}];hills.forEach(({y,c,k})=>{ctx.beginPath();ctx.moveTo(0,H*y);ctx.bezierCurveTo(W*.24,H*(y-.13),W*.36,H*(y+.17),W*.62,H*(y-.035));ctx.bezierCurveTo(W*.83,H*(y-.17+k*.02),W*.94,H*(y-.04),W,H*(y-.08));ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fillStyle=rgb(c);ctx.fill()});
// Foreground grasses remain decorative, never covering content.
ctx.strokeStyle=rgb(lerp3([62,108,77],[59,73,66],[10,20,29],p));ctx.lineWidth=.75;for(let i=0;i<100;i++){const x=i/99*W,h=18+Math.sin(i*12.23)*12;ctx.beginPath();ctx.moveTo(x,H);ctx.quadraticCurveTo(x-3,H-h*.6,x+Math.sin(i*3)*6,H-h);ctx.stroke()}
}

// Keep scroll rendering cheap: one viewport-sized layer, at most 30 frames/sec.
let lastFrame=0;
function frame(timestamp){raf=0;if(document.hidden||!ctx)return;if(timestamp-lastFrame<33){raf=requestAnimationFrame(frame);return;}lastFrame=timestamp;
 const still=reduced.matches||document.documentElement.dataset.reduceMotion==='true';
 current=still?target:current+(target-current)*.2;
 if(Math.abs(target-current)<.002)current=target;
 if(last<0||Math.abs(last-current)>.002){draw(current);last=current;}
 if(current!==target)raf=requestAnimationFrame(frame);
}
function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(frame);}
export function refreshAtmosphere(){
 // The landscape follows the page, not a saved dark/automatic UI preference.
 // Loading placeholders must never turn a short page into a full-night scene.
 const home=document.body.dataset.screen==='client/home',ready=document.querySelector('.daylight-hero');
 const distance=document.documentElement.scrollHeight-innerHeight;
 target=home&&ready&&distance>innerHeight*.5?Math.min(1,Math.max(0,scrollY/distance)):0;
 schedule();
}
function resize(){const width=innerWidth,height=innerHeight;
 if(width===W&&height===H)return;
 W=width;H=height;dpr=1;canvas.width=W;canvas.height=H;
 ctx?.setTransform(1,0,0,1,0,0);last=-1;refreshAtmosphere();
}
addEventListener('scroll',refreshAtmosphere,{passive:true});addEventListener('resize',resize,{passive:true});
addEventListener('hashchange',()=>{current=target=0;last=-1;schedule();});
// Content length changes are handled after rendering, without observing the whole body.
document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0;}else if(!document.hidden){last=-1;refreshAtmosphere();}});
reduced.addEventListener('change',refreshAtmosphere);
new MutationObserver(refreshAtmosphere).observe(document.documentElement,{attributes:true,attributeFilter:['data-reduce-motion']});resize();
