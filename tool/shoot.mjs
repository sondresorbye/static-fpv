// node shoot.mjs name,name  : renders frames defined in shots/*.js
import { createRequire } from 'module';import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const names=process.argv[2].split(','),W=+(process.env.W||1600),H=Math.round(W*9/16);
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
await Promise.all(names.map(async n=>{
 const g=await b.newPage({viewport:{width:W,height:H}});g.setDefaultTimeout(280000);
 g.on('pageerror',e=>console.log(n,'ERR',e.message,(e.stack||'').slice(0,300)));
 g.on('console',m=>/error/.test(m.type())&&console.log(n,m.text().slice(0,300)));
 await g.goto('file://'+process.cwd()+'/dist/static.html#test');await g.waitForFunction('window.ready');
 await g.evaluate(fs.readFileSync('common.js','utf8')+';0');await g.evaluate(l=>{window.MAPJS=l},fs.readFileSync('map.js','utf8'));await g.evaluate(l=>{window.LOGO=l},fs.readFileSync('logo.svg','utf8'));
 const r=await g.evaluate(fs.readFileSync('shots/'+n+'.js','utf8'));
 await g.waitForTimeout(150);await g.screenshot({path:'out/'+n+'.png'});console.log(n,'ok',r===undefined?'':JSON.stringify(r));await g.close();
}));await b.close();
