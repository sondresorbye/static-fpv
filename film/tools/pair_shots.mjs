// node shots.mjs OUTDIR [name,name] [DIST=path] [res=1080]  : the same moments with the same camera and the same random numbers
import { createRequire } from 'module';import fs from 'fs';import path from 'path';
const {chromium}=createRequire(import.meta.url)('playwright');
const out=process.argv[2],pick=(process.argv[3]||'').split(',').filter(Boolean),ROOT=process.env.ROOT||'/home/user/static-fpv',H=+(process.env.RES||1080),W=Math.round(H*16/9);
fs.mkdirSync(out,{recursive:true});
const SH=(await import('./pairs_list.mjs')).default.filter(s=>!pick.length||pick.some(p=>s.n.startsWith(p)));
const DIST=process.env.DIST||ROOT+'/dist',file=DIST+'/'+fs.readdirSync(DIST).find(f=>f.endsWith('.html'));
const groups={};for(const s of SH)(groups[s.m]||=[]).push(s);const G0=Object.values(groups);let gi=0;
const HELP=fs.readFileSync(new URL('../help.js',import.meta.url),'utf8');
const CLOCK=fs.readFileSync(ROOT+'/test/sim/clock.js','utf8')+';simSeed(5);';
async function worker(){const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 while(gi<G0.length){const L=G0[gi++];const g=await b.newPage({viewport:{width:W,height:H}});g.setDefaultTimeout(600000);
  g.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').slice(0,300)));g.on('console',m=>m.type()==='error'&&console.log('CON',m.text().slice(0,1500)));
  await g.addInitScript(CLOCK);await g.goto('file://'+file+'#test');await g.waitForFunction('window.ready');await g.evaluate('simWatch(G);0');await g.evaluate(HELP+';0');
  if(process.env.HIGH)await g.evaluate(`localStorage.setItem('frontlinje.set',JSON.stringify({look:4,feel:2,quality:'${process.env.HIGH}'}))`),await g.reload(),await g.waitForFunction('window.ready'),await g.evaluate('simWatch(G);0'),await g.evaluate(HELP+';0');
  for(const s of L){const t=Date.now();try{const r=await g.evaluate(`(()=>{const s=${JSON.stringify({...s,at:undefined,js:undefined,each:undefined})};s.at=${s.at||'null'};s.js=${s.js||'null'};s.each=${s.each||'null'};return SHOT(s)})()`);
   await g.evaluate(free=>{for(const e of document.querySelectorAll('#h-top'))e.style.display=free?'none':''},s.m==='free');await g.addStyleTag({content:'#h-cp,#h-place{display:none!important}'});for(let i=0;i<3;i++)await g.screenshot({type:'jpeg'});await g.evaluate('G.draw(1/30);0');await g.screenshot({path:`${out}/${s.n}.png`});console.log(s.n,JSON.stringify(r),((Date.now()-t)/1000).toFixed(1)+'s')}catch(e){console.log('FAIL',s.n,e.message.slice(0,500))}}
  await g.close()}
 await b.close()}
await Promise.all(Array.from({length:Math.min(+(process.env.JOBS||3),G0.length)},worker));
