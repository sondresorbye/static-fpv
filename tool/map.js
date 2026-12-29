window.MAP=(late)=>{G.start('tur');const W=innerWidth,H=innerHeight,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),k=W/2044,cx=-260,cz=372;
let sd=7;const R=()=>(sd=(sd*16807)%2147483647)/2147483647,X=(x,z)=>[(x-cx)*k,(z-cz)*k];
// the sheet: contours from the ground of the game itself
const s=1,w=Math.ceil(W*1.16),q=Math.ceil(H*1.2),m=document.createElement('canvas');m.width=w;m.height=q;const M=m.getContext('2d'),im=M.createImageData(w,q),st=3,gw=Math.ceil(w/st)+2,gh=Math.ceil(q/st)+2,B=new Float32Array(gw*gh);
for(let j=0;j<gh;j++)for(let i=0;i<gw;i++)B[j*gw+i]=G.world.height((i*st-w/2)/k+cx,(j*st-q/2)/k+cz);
const hh=(x,y)=>{const a=x/st,b=y/st,i=a|0,j=b|0,u=a-i,v=b-j,o=j*gw+i;return (B[o]*(1-u)+B[o+1]*u)*(1-v)+(B[o+gw]*(1-u)+B[o+gw+1]*u)*v};
const N=new Float32Array(130*80).map(R),nz=(x,y)=>{const i=x|0,j=y|0,u=x-i,v=y-j,f=(a,b)=>N[((b%80)*130+a%130)];return (f(i,j)*(1-u)+f(i+1,j)*u)*(1-v)+(f(i,j+1)*(1-u)+f(i+1,j+1)*u)*v};
const fold=[w*.26,w*.5,w*.75],fy=[q*.36,q*.68];
for(let y=0;y<q;y++)for(let x=0;x<w;x++){const a=hh(x,y),lv=Math.floor(a/2.5),e=Math.floor(hh(x+1.3*k*1.3,y)/2.5)!==lv||Math.floor(hh(x,y+1.3*k*1.3)/2.5)!==lv;let p=.80+.10*(nz(x/90,y/90)-.5)+.07*(nz(x/14,y/14)-.5)+.05*(R()-.5);
 let r=p,G2=p*.955,b=p*.83;const low=Math.max(0,Math.min(1,(-6-a)/14));r-=.09*low;G2-=.05*low;if(e){const d=lv%4===0?.30:.15;r-=d*.75;G2-=d*.95;b-=d*1.15}
 let f=0;for(const v of fold){const d=Math.abs(x-v-3*Math.sin(y*.02));f+=d<2*k?-.16:d<9*k?.05:0}for(const v of fy){const d=Math.abs(y-v-3*Math.sin(x*.017));f+=d<2*k?-.16:d<9*k?.05:0}
 const o=(y*w+x)*4;im.data[o]=(r+f)*255;im.data[o+1]=(G2+f)*255;im.data[o+2]=(b+f)*255;im.data[o+3]=255}
M.putImageData(im,0,0);M.translate(w/2,q/2);M.lineCap=M.lineJoin='round';
const line=(pts,col,lw,o={})=>{const P=[];const n=o.n||14;for(let i=0;i<pts.length-1;i++){const a=pts[Math.max(0,i-1)],b=pts[i],d=pts[i+1],e=pts[Math.min(pts.length-1,i+2)];for(let j=0;j<n;j++){const t=j/n,f=(v)=>.5*(2*b[v]+(d[v]-a[v])*t+(2*a[v]-5*b[v]+4*d[v]-e[v])*t*t+(3*b[v]-a[v]-3*d[v]+e[v])*t*t*t);P.push(X(f(0),f(1)))}}P.push(X(...pts.at(-1)));
 const L=Math.floor(P.length*(o.part??1));for(let r=0;r<(o.rep||1);r++){M.strokeStyle=col;M.setLineDash(o.dash||[]);M.lineWidth=lw*k*1.6;M.globalAlpha=(o.a||1);M.beginPath();for(let i=0;i<L;i++){const j=(o.j??1.2)*k;M[i?'lineTo':'moveTo'](P[i][0]+(R()-.5)*j*2,P[i][1]+(R()-.5)*j*2)}M.stroke()}M.setLineDash([]);M.globalAlpha=1;return P[L-1]};
const word=(t,x,z,px,col,rot=0,al='left')=>{const p=X(x,z);M.save();M.translate(...p);M.rotate(rot);M.scale(.86,1);M.font=`italic ${px*W/1600}px "DejaVu Sans","Liberation Sans"`;M.fillStyle=col;M.textAlign=al;let u=0;M.letterSpacing=px*.12*W/1600+'px';M.fillText(t,0,0);M.restore()};
const INK='#2c2a2e',BL='#2f5f86',GR='#1f6b3a',RD='#b02a1e';
// printed: roads, railway, towns
const rx=z=>46*Math.sin(z*.0031)+14*Math.sin(z*.011+1);const rd=[];for(let z=-420;z<=1200;z+=60)rd.push([rx(z),z]);line(rd,'#7d6248',4,{j:0,a:.55});line(rd,'#e8dcc0',2,{j:0});
line([[rx(700),700],[-150,690],[-325,600],[-420,760],[-450,900],[-430,1150]],'#7d6248',2.4,{j:0,a:.6});
const rail=[[-575,-420],[-562,-150],[-560,0],[-560,300],[-548,420],[-590,640],[-640,900],[-640,1150]];line(rail,INK,1.6,{j:0});line(rail,INK,5,{j:0,dash:[1.5*k,12*k]});
const town=(x,z,r,n)=>{for(let i=0;i<n;i++){const a=R()*6.28,d=r*Math.sqrt(R()),p=X(x+Math.cos(a)*d*1.3,z+Math.sin(a)*d);M.save();M.translate(...p);M.rotate(.2+(R()<.5?0:1.57)+R()*.2);M.fillStyle='#4b4248';M.globalAlpha=.85;M.fillRect(-7*k,-4.5*k,(9+R()*9)*k,(7+R()*5)*k);M.restore()}M.globalAlpha=1};town(-325,562,95,85);town(-450,900,80,45);town(100,742,36,9);
const riv=[[-1330,215],[-1000,205],[-780,160],[-560,130],[-400,95],[-230,112],[-40,160],[180,232],[340,268],[520,236],[800,190]];
let tip=line(riv,BL,5.5,{part:late?1:.44,rep:2,a:.75});
if(late){line(riv,BL,2,{a:.6})}
// the bridge: a ring in ink
const ring=(x,z,r,c,lw)=>{const p=[];for(let i=0;i<=26;i++){const a=i/12*3.1416-1;p.push([x+Math.cos(a)*r*(1+i*.004),z+Math.sin(a)*r*.86])}line(p,c,lw,{n:3})};
if(late)ring(-560,145,72,INK,2.6);
word('Viaduct',-660,30,23,INK,-.03,'right');word('Ostrey',-190,545,25,INK,-.02);word('Tarn',-345,925,22,INK,-.02);
if(late){word('Colver',150,752,20,INK,-.02);const tz=x=>430+26*Math.sin(x*.006);const tr=[];for(let x=-235;x<=460;x+=28)tr.push([x,tz(x)+(x%56?7:-7)]);line(tr,GR,4.2,{rep:2,a:.8,n:4});
 for(let i=0;i<9;i++){const x=-60+i*27;line([[x,tz(x)+22],[x+2,tz(x)+52]],GR,4,{n:3})}word('9',205,tz(205)+62,34,GR,-.04);
 const e=[];for(let x=-820;x<=560;x+=34)e.push([x,-40+16*Math.sin(x*.01)+(x%68?7:-7)]);line(e,RD,3.4,{a:.8,n:4});
 for(let i=0;i<20;i++){const x=-90+(i%10)*30,z=-128+(i/10|0)*40;const p=X(x,z);M.strokeStyle=RD;M.lineWidth=3*k*1.5;M.strokeRect(p[0]-8*k,p[1]-6*k,17*k,12*k)}
 const A=(p,part=1)=>line(p,RD,7,{rep:2,a:.75,part});A([[-300,-10],[-420,30],[-520,95]]);line([[-478,88],[-522,97],[-505,58]],RD,7,{n:4,a:.8});A([[330,-10],[370,130],[330,350]]);line([[300,318],[330,352],[362,322]],RD,7,{n:4,a:.8});
 tip=A([[60,-20],[72,120],[58,300],[50,420]],.74);word('20',215,-92,30,RD,-.04);word('Varek',340,-84,30,RD,-.03);word('Corrin',330,650,30,GR,-.03)}
// lay the sheet on the table
g.fillStyle='#050506';g.fillRect(0,0,W,H);const rot=late?-.035:-.05,z=late?1.03:1.22,ox=late?0:W*.10,oy=late?-H*.01:H*.16;g.translate(W/2+ox,H/2+oy);g.rotate(rot);g.scale(z,z);g.drawImage(m,-w/2,-q/2);
// pencil
g.translate(...tip);g.rotate(late?.62:.5);const u=k*1.5,pc=late?'#a3281c':'#2c5578';g.save();g.shadowColor='rgba(0,0,0,.65)';g.shadowBlur=16*u;g.shadowOffsetX=16*u;g.shadowOffsetY=16*u;g.fillStyle='#c9a271';g.beginPath();g.moveTo(0,0);g.lineTo(34*u,-9*u);g.lineTo(34*u,9*u);g.fill();g.fillStyle=pc;g.fillRect(33*u,-9*u,430*u,18*u);g.restore();g.fillStyle='rgba(255,255,255,.16)';g.fillRect(33*u,-9*u,430*u,5*u);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(33*u,4*u,430*u,5*u);g.fillStyle=pc;g.beginPath();g.moveTo(0,0);g.lineTo(11*u,-3*u);g.lineTo(11*u,3*u);g.fill();
g.setTransform(1,0,0,1,0,0);
if(late){for(let i=0;i<260;i++){g.fillStyle=`rgba(30,24,20,${.2+R()*.5})`;const r=(.6+R()*2.4)*W/1600;g.fillRect(R()*W,R()*H,r,r)}}
g.globalCompositeOperation='multiply';let L=g.createRadialGradient(W*(late?.52:.45),H*(late?.42:.5),0,W*(late?.52:.45),H*(late?.42:.5),W*(late?.62:.42));L.addColorStop(0,'#ffe9c4');L.addColorStop(.35,'#d9b98a');L.addColorStop(.72,late?'#5d4a38':'#2c231c');L.addColorStop(1,late?'#1c1612':'#040303');g.fillStyle=L;g.fillRect(0,0,W,H);
g.globalCompositeOperation='source-over';const I=g.getImageData(0,0,W,H);for(let i=0;i<I.data.length;i+=4){const n=(R()-.5)*13;I.data[i]+=n;I.data[i+1]+=n;I.data[i+2]+=n}g.putImageData(I,0,0);
c.style.cssText='position:fixed;inset:0;z-index:1e6;visibility:visible';document.body.append(c)}
