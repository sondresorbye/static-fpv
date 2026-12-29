from lib import *
MOCK="""
const EDGE='OpenTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)';window.P={axes:Array(8).fill(0),buttons:Array(24).fill(0),on:false,id:EDGE,ts:1};P.axes[2]=-1;
navigator.getGamepads=()=>P.on?[{id:P.id,index:0,connected:true,mapping:'',timestamp:P.ts++,axes:P.axes.slice(),buttons:P.buttons.map(v=>({pressed:!!v,value:v}))},null,null,null]:[null,null,null,null];
// WebHID stand-in with the EdgeTX classic report: 24 buttons, then 8 axes of 16 bits
class Dev extends EventTarget{constructor(){super();this.opened=false;this.productName='Radiomaster Pocket Joystick';this.vendorId=0x1209;const ax=[0x30,0x31,0x32,0x33,0x34,0x35,0x36,0x37].map(u=>0x10000|u);const items=[{isRange:true,usageMinimum:0x90001,usageMaximum:0x90018,reportSize:1,reportCount:24,logicalMinimum:0,logicalMaximum:1},{isRange:false,usages:ax,reportSize:16,reportCount:8,logicalMinimum:0,logicalMaximum:2047}];this.collections=[{usagePage:1,usage:4,inputReports:[{reportId:0,items}],children:[{usagePage:1,usage:1,inputReports:[{reportId:0,items:[items[1]]}],children:[]}]}];}
async open(){this.opened=true}
send(ch,btn=0){const b=new DataView(new ArrayBuffer(19));b.setUint8(0,btn&255);b.setUint8(1,btn>>8&255);b.setUint8(2,btn>>16&255);ch.forEach((v,i)=>b.setUint16(3+i*2,Math.round((v+1)/2*2047),true));const e=new Event('inputreport');e.reportId=0;e.data=b;this.dispatchEvent(e);}}
window.DEV=new Dev();const hid=new EventTarget();hid.getDevices=async()=>[];hid.requestDevice=async()=>[DEV];Object.defineProperty(navigator,'hid',{value:hid,configurable:true});
"""
ok=lambda n,c,x='':print(('OK   ' if c else 'FEIL ')+n,x)
with sync_playwright() as p:
    b,g=page(p,1280,800,init=MOCK)
    g.evaluate("window.tick=(n=1,dt=1/60)=>{for(let i=0;i<n;i++){G.input.poll();ui.tick(dt)}};0")
    print('ekte getGamepads finnes', g.evaluate("typeof Navigator.prototype.getGamepads"))
    g.evaluate("P.on=true;tick(2)");ok('radio gjenkjent',g.evaluate("G.input.kind==='pad'&&G.input.cal.name==='EdgeTX'"),g.evaluate("document.querySelector('.rstat').textContent"))
    # directions in the world, acro, through the standard preset
    print(g.evaluate("""(()=>{const out={};G.set.danger=0;const t=(ax,v)=>{P.axes=[0,0,-1,0,0,0,0,0];G.start('free','five');G.q.p[1]+=60;for(let i=0;i<5;i++){G.input.poll();G.fly(1/60);}P.axes[2]=-.55;P.axes[ax]=v;for(let i=0;i<14;i++){G.input.poll();G.fly(1/60);}const q=G.q,r=q.rotate(1,0,0,[]),f=q.rotate(0,0,-1,[]);return {mode:G.mode,armed:q.armed,hoyreArm:+r[1].toFixed(2),neseY:+f[1].toFixed(2),neseX:+f[0].toFixed(2),rate:q.w.map(x=>Math.round(x*57.3))}};out.roll_hoyre=t(0,1);out.pitch_frem=t(1,1);out.yaw_hoyre=t(3,1);return JSON.stringify(out,null,1)})()"""))
    # wizard with odd wiring: throttle on 5 inverted, roll on 1, pitch on 0 inverted, yaw on 2 with reduced range, arm on 6 (three positions), load on button 4
    g.evaluate("""G.toMenu();ui.show('radio');P.axes=Array(8).fill(0);P.axes[5]=1;P.axes[6]=-1;
    window.stick=(r,p,y,t,arm=-1,load=0)=>{P.axes=[-p*.9,r*.95,y*.7+.05,0,0,-(t*2-1),arm,0].map(v=>v+(Math.random()-.5)*.004);P.buttons=Array(24).fill(0);P.buttons[4]=load;P.buttons[9]=1};
    document.querySelector('#r-cal').click();stick(0,0,0,0);tick(3);
    for(let i=0;i<300;i++){const a=i/40;stick(Math.max(-1,Math.min(1,1.4*Math.cos(a))),Math.max(-1,Math.min(1,1.4*Math.sin(a))),Math.max(-1,Math.min(1,1.4*Math.cos(a))),Math.max(0,Math.min(1,.5+.7*Math.sin(a))));tick();}
    window.log=[ui.wz&&ui.wz.step];const hold=(s,n=60)=>{for(let i=0;i<n;i++){stick(...s);tick();}log.push(ui.wz?ui.wz.step:'ferdig')};hold([0,0,0,0],100);hold([0,0,0,1]);hold([0,0,0,0],20);hold([0,0,1,0]);hold([0,0,0,0],20);hold([0,1,0,0]);hold([0,0,0,0],20);hold([1,0,0,0]);hold([0,0,0,0],20);0""")
    g.screenshot(path='/tmp/wiz.png')
    g.evaluate("""(()=>{const hold=(s,n=60)=>{for(let i=0;i<n;i++){stick(...s);tick();}log.push(ui.wz?ui.wz.step:'ferdig')};hold([0,0,0,0,1]);hold([0,0,0,0,1,0],40);hold([0,0,0,0,1,1]);hold([0,0,0,0,1,1],40);document.querySelector('#w-skip').click();tick(2);log.push(ui.wz?ui.wz.step:'ferdig');document.querySelector('#w-skip').click();tick(2);tick(40);P.axes[7]=1;for(let i=0;i<40;i++){stick(0,0,0,0,1,1);P.axes[7]=1;tick()}document.querySelector('#w-skip').click();tick(2);log.push(ui.wz?ui.wz.step:'ferdig')})()""")
    print('steg',g.evaluate("JSON.stringify(log)"));print(g.evaluate("JSON.stringify(G.input.cal)"))
    r=g.evaluate("(()=>{stick(1,-1,.5,.25,1,0);tick();const c=G.input.read(.016);return c})()");ok('kalibrert avlesing',abs(r['r']-1)<.03 and abs(r['p']+1)<.03 and abs(r['y']-.5)<.05 and abs(r['t']-.25)<.03 and r['arm'] is True and r['load'] is False and r['reset'] is None,str(r))
    g.evaluate("stick(.4,.6,-.3,.7,1,1);for(let i=0;i<60;i++)tick()");g.wait_for_timeout(100);g.screenshot(path='/tmp/radio.png')
    ok('bryter for støtte',g.evaluate("(()=>{const c=G.input.cal;stick(0,0,0,0,1);P.axes[7]=1;tick();const a=G.input.read(.01).reward;P.axes[7]=0;tick();return c.reward&&c.reward.i===7&&a===true&&G.input.read(.01).reward===false})()"))
    # an old saved calibration has no such switch, and it can be added without doing the rest again
    r=g.evaluate("(()=>{const old=JSON.parse(JSON.stringify(G.input.cal));delete old.reward;G.input.cal=old;const n=G.input.read(.01).reward;ui.show('radio');document.querySelector('#r-sup').click();const s=[document.querySelector('#w-t').textContent];stick(0,0,0,0,1,1);P.axes[7]=0;tick(45);for(let i=0;i<40;i++){stick(0,0,0,0,1,1);P.axes[7]=-1;tick()}const c=G.input.cal;return [n,c.reward&&c.reward.i,c.arm.i,c.load.i,c.t.i,c.done,ui.cur]})()");ok('gammel kalibrering',r==[None,7,6,4,5,True,'radio'],r)
    # a switch for letting go, spring loaded or not
    print("slipp-bryter:",g.evaluate("""(()=>{const o=[],keep=G.input.cal;for(const back of [true,false]){ui.show("radio");document.querySelector("#r-cal").click();const w=ui.wz;w.step=9;w.res={...keep};w.lo=[-1];w.hi=[1];const h=(n,v)=>{for(let i=0;i<n;i++){stick(0,0,0,0,-1,v);tick()}};h(45,0);h(20,1);h(80,back?0:1);document.querySelector("#w-skip").click();tick(2);o.push((back?"fjær ":"vippe ")+w.done+" "+JSON.stringify(w.res.drop))}G.input.cal=keep;G.input.save();ui.show("radio");return o.join(" | ")})()"""))
    # arm switch and unplugging in flight
    print(g.evaluate("""(()=>{const o=[];stick(0,0,0,.4,1);G.start('free','five');const f=n=>{for(let i=0;i<n;i++){G.input.poll();G.fly(1/60)}};f(5);o.push('arm på med gass oppe: '+G.q.armed);stick(0,0,0,0,1);f(5);o.push('gass ned: '+G.q.armed);stick(0,0,0,0,-1);f(3);o.push('bryter av: '+G.q.armed);stick(0,0,0,0,1);f(3);P.on=false;G.input.poll();o.push('frakoblet: '+G.state+' '+ui.cur);P.on=true;G.input.poll();o.push('tilbake: '+G.input.kind+' '+(G.input.cal.done?'kalibrering beholdt':'tapt'));return o.join(' | ')})()"""))
    # the direct USB route
    g.evaluate("P.on=false;G.input.poll();G.toMenu();ui.show('radio')");g.click('#r-hid');g.wait_for_timeout(200)
    r=g.evaluate("(()=>{DEV.send([.5,-.5,-1,1,0,0,-1,.25],1<<7);return {k:G.input.kind,ax:G.input.axes.map(v=>+v.toFixed(2)),b:G.input.buttons.map((b,i)=>b?i+1:0).filter(Boolean),c:G.input.read(.016)}})()");ok('USB direkte',r['k']=='hid' and r['ax'][:4]==[.5,-.5,-1,1] and r['b']==[8],str(r));b.close()
    # Real Chrome, no stand-ins: API present and permitted on a file page
    b,g=page(p,800,600);print('uten etterligning:',g.evaluate("({sikker:isSecureContext,hid:!!navigator.hid,pads:navigator.getGamepads().length})"));b.close()
