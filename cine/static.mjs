// The pictures that are static: node static.mjs [w]   gives out/ssnow, out/stitle, out/sboot, and out/s25x, where the daylight comes out of the noise.
// It is the game's own picture chain (src/post.js) and the game's own torn logo, so film and game are the same thing
import { build } from 'esbuild';
import { createRequire } from 'module';
import fs from 'fs';
import { CUT } from './edit.mjs';
const { chromium } = createRequire('/')('playwright'), PRE = process.env.PRE || 's', D = new URL('.', import.meta.url).pathname, w = +(process.argv[2] || 960), h = Math.round((w * 804) / 1920 / 2) * 2;
const js = (await build({ stdin: { resolveDir: D, contents: `
import * as T from 'three'; import { Post } from '../src/post.js'; import { letters, C } from '../src/brand.js';
const W=${w}, H=${h}, r=new T.WebGLRenderer({preserveDrawingBuffer:true}); r.setPixelRatio(1); r.setSize(W,H); r.outputColorSpace=T.LinearSRGBColorSpace; document.body.append(r.domElement);
const P=new Post(r,{msaa:0,height:H}), u=P.u; P.size(W,H); const m=P.s.children[0].material; m.fragmentShader=m.fragmentShader.replace(/vec3 smp\\(vec2 v\\)\\{[^}]*\\}/,'vec3 smp(vec2 v){ return texture2D(t,v).rgb; }').replace('c*=1.-.32*pow(length(p),3.);','');
const px=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1); px.needsUpdate=true; u.ae.value=px; u.mode.value=2; u.card.value=1; u.osdA.value=1; u.burst.value=0; u.th.value=0;
const cv=document.createElement('canvas'), off=document.createElement('canvas'); cv.width=off.width=W; cv.height=off.height=H; const g=cv.getContext('2d'), o=off.getContext('2d'), L=letters('STATIC'), F=new Path2D(L.d), k=W*.5/L.w, top=H/2-350*k; o.translate((W-L.w*k)/2,top); o.scale(k,k); o.fillStyle=C.snow; o.fill(F); const tx=new T.CanvasTexture(cv);
let seed=7; const R=()=>(seed=(seed*16807)%2147483647)/2147483647;
const logo=(b,dark)=>{ g.clearRect(0,0,W,H); const G=g.createLinearGradient(0,0,0,H); [[0,.3],[.24,.55],[.4,1],[.6,1],[.76,.55],[1,.3]].forEach(([y,a])=>G.addColorStop(y,'rgba(6,7,8,'+dark*a+')')); g.fillStyle=G; g.fillRect(0,0,W,H); const q=21*k; for(let i=-1;i<35;i++){ const y=top+i*q, v=(i*21-392)/168, z=v>=0&&v<1?150*(1-v)**2.2-24*Math.sin(v*Math.PI):0, s=b>.02?(R()-.5)*900*b*b+(R()<b*.4?(R()-.5)*1800*b:0):0, a=z||b>.02?q*.17:0; if(R()>b*.5) g.drawImage(off,0,y+a,W,q-2*a+(a?0:1),(z+s)*k,y+a,W,q-2*a+(a?0:1)); } };
const black=px; window.pic=async(f)=>{ seed=1000+f.i*77; u.time.value=f.t; u.air.value.set(f.A,f.S,f.z,f.w); u.dark.value=f.d||0; if(f.src){ const im=new Image(); im.src=f.src; await im.decode(); const t=new T.Texture(im); t.needsUpdate=true; t.generateMipmaps=false; t.minFilter=T.LinearFilter; u.t.value=t; } else u.t.value=black; if(f.logo!=null) logo(f.logo,.8); else g.clearRect(0,0,W,H); tx.needsUpdate=true; u.osd.value=tx; r.setRenderTarget(null); r.render(P.s,P.c); return r.domElement.toDataURL('image/png'); };` }, bundle: true, write: false, format: 'iife', target: 'chrome110' })).outputFiles[0].text;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 600)));
await p.setContent('<body></body>'); await p.addScriptTag({ content: js });
const sm = (a, c, x) => { const v = Math.min(1, Math.max(0, (x - a) / (c - a))); return v * v * (3 - 2 * v); }, len = (s) => CUT.find((c) => c.s === s).n, file = (s, i) => 'data:image/png;base64,' + fs.readFileSync(`${D}out/${PRE}${s}/${String(i).padStart(4, '0')}.png`).toString('base64');
// the picture slips now and then: a slow roll and a lost line sync, never a flash
const slip = (t) => ({ z: (t % 1.9) > 1.35 ? sm(1.35, 1.85, t % 1.9) : 0, S: 0.16 + 0.3 * Math.exp(-(((t % 1.9) - 1.5) ** 2) * 40) });
const JOBS = {
  snow: (i, t) => ({ A: 0.35 + 0.65 * sm(0, 0.4, t), ...slip(t + 1), w: 0.4, ...(t < 0.5 ? { S: 0.75 * (1 - sm(0.1, 0.5, t)) + 0.1, z: 0 } : {}), src: t < 0.45 ? file(24, fs.readdirSync(D + 'out/' + PRE + '24').length - 1) : null }),
  title: (i, t) => { const e = t > 2.7 ? sm(2.7, 3, t) : 0; return { A: 1, S: 0.5 * Math.exp(-t * 5) + 0.1 + 0.5 * e, z: 0, w: 0.4, logo: Math.max(Math.exp(-t * 4.2), e * 0.8) }; },
  '25x': (i, t) => ({ A: 1 - sm(0, 0.36, t), S: 0.6 * (1 - sm(0, 0.36, t)), z: 0, w: -0.3, src: file(25, i) }),
  boot: (i, t) => ({ A: 0.6 + 0.4 * sm(0, 0.15, t) - 0.3 * sm(2.1, 2.6, t), ...slip(t + 0.4), w: 0.4, d: 0.9 * (1 - sm(0, 0.12, t)) }),
};
for (const [s, f] of Object.entries(JOBS)) { const n = s === '25x' ? 9 : len(s); fs.mkdirSync(`${D}out/${PRE}${s}`, { recursive: true }); for (let i = 0; i < n; i++) { const d = await p.evaluate((q) => window.pic(q), { i, ...f(i, i / 24), t: 50 + i / 24 }); fs.writeFileSync(`${D}out/${PRE}${s}/${String(i).padStart(4, '0')}.png`, Buffer.from(d.split(',')[1], 'base64')); } }
await b.close();
