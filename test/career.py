# The service record and the workshop: saving, damaged data, counting, unlocking, export and import, keyboard. Run from test/.
import simlib;simlib.parts(logic='record damaged load',pictures='files keys')
from lib import *
import json,shutil,os
BAD=[0]
def ok(n,c,x=''):
    if not c: BAD[0]+=1
    print(('OK   ' if c else 'FEIL ')+n,x)
os.makedirs('/tmp/career',exist_ok=True)
SIM="""G.snd.start=()=>{};G.set.danger=0;window.step=(n=1)=>{for(let i=0;i<n;i++){G.input.poll();G.fly(1/60)}};
// one mission flown through the real game code: every drone is put next to a target and goes off there
window.play=(id,o={})=>{G.start(id,o.frame);step(3);let k=0;
 while(G.state==='fly'&&k<60){k++;
  const men=G.units.men.filter(m=>m.alive&&!m.own&&!m.gone),veh=G.units.vehicles.filter(v=>v.alive);
  const t=o.pick?o.pick(men,veh):men[0]||veh[0];
  if(t&&!G.q.dead&&!(o.miss&&k%o.miss===0)){const h=t.hull?t.d.size[1]*.6:1;G.q.p=[t.x,t.y+h,t.z];G.loadLive=true;for(let i=0;i<40;i++)G.career.tick(1/60);G.lose('crash',t.hull?{u:t,h:9}:null);if(o.emit)o.emit(t)}
  else if(!G.q.dead){G.q.p=[500,G.world.height(500,500)+1,500];G.loadLive=true;G.q.v=[0,0,-9];G.lose('crash')}
  step(o.wait||330);if(o.stop&&k>=o.stop)break}
 return {state:G.state,win:G.result&&G.result.win,men:G.men,hits:G.hits,sent:G.sent}};0"""
S="JSON.parse(localStorage.getItem('frontlinje.service'))"
def record(p):
    b,g=page(p,1440,780);g.evaluate("window.er=[];addEventListener('error',e=>er.push(e.message));0")
    # ---- a new player ----
    ok('ny spiller er nivå 1',g.evaluate("G.career.level===1&&G.career.r.missions===0"))
    ok('alle oppdrag ligger i menyen',g.evaluate("ui.missions().length>5&&ui.missions().every(([k])=>/storm|supply/.test(k)||document.querySelectorAll(`#missions [data-id=${k}]`).length===1)"),g.evaluate("ui.missions().map(m=>m[0]).join()")) # those two are only here for the tests (legacy.js)
    ok('ingen oppdrag er låst',g.evaluate("[...document.querySelectorAll('#missions .row')].every(b=>!b.disabled)"))
    g.evaluate("ui.brief('free')");ok('alle tre droner kan velges',g.evaluate("[...document.querySelectorAll('#b-pick button')].filter(b=>!b.disabled).length>=3"))
    ok('standard er dagens drone',g.evaluate("(()=>{for(const f of ['five','strike','seven']){const r=G.career.ready(f);if(!r.std||r.hover!==1)return false}return true})()"))
    # ---- the first mission ----
    g.evaluate(SIM);r=g.evaluate("play('storm')");g.wait_for_timeout(60);print('   stormen',json.dumps(r))
    s=g.evaluate(S);ok('første oppdrag gir nivå 2',g.evaluate("G.career.level")>=2,f"erfaring {s['xp']}")
    ok('soldater telt én gang',s['men']==r['men'],f"{s['men']} mot {r['men']}")
    ok('treff og droner telt én gang',s['hits']==r['hits'] and s['sent']==r['sent'] and s['missions']==1)
    ok('linje på sluttsiden',g.evaluate("!document.querySelector('#d-car').hidden"),g.evaluate("document.querySelector('#d-car').innerText.replace(/\\n/g,' | ')"))
    g.click("#d-car button");ok('prøv det nye: rett i verkstedet, montert',g.evaluate("ui.cur==='shop'&&G.pages.sel.prop==='soft'"),g.evaluate("document.querySelector('#sh-fly').textContent"))
    g.evaluate("G.career.close(true);G.bus.emit('end',{win:true});0");ok('sluttmelding to ganger teller ikke to ganger',g.evaluate(S)['missions']==1)
    g.click('#sh-fly');ok('fly igjen med ny propell',g.evaluate("G.state==='fly'&&G.mid==='storm'&&G.q.f.kT<1.95e-6&&G.units.range<130"),g.evaluate("G.units.range"))
    g.evaluate("G.toMenu()");ok('avbrutt med en gang teller ikke',g.evaluate(S)['missions']==1)
    # ---- the same mission with events from the other systems as well ----
    g.evaluate("localStorage.clear();G.career.wipe();0")
    r=g.evaluate("play('storm')");s=g.evaluate(S)
    ok('med hendelser i tillegg: fortsatt telt én gang',s['men']==r['men'] and s['hits']==r['hits'] and s['attacks']==r['hits'],json.dumps([s['men'],r['men'],s['attacks'],s['hits']]))
    g.evaluate("play('storm',{stop:3});G.bus.emit('end',{win:false});0");ok('modus som slutter bare med hendelsen teller',g.evaluate(S)['missions']==2 and g.evaluate("G.career.r.last.rows[0][1]")==40);g.evaluate("G.toMenu()");ok('og bare én gang',g.evaluate(S)['missions']==2)
    r=g.evaluate("(()=>{G.start('free','five');G.frame='seven';G.spawn();G.fly(.02);G.chase=true;G.fly(.02);G.chase=false;const m=G.q.f.mass;G.toMenu();return m})()");ok('bytte av drone midt i et oppdrag',r==2.1,r)
    # ---- vehicles, longest hit, indoors ----
    r=g.evaluate("play('convoy',{pick:(m,v)=>v.find(x=>x.type==='truck')})");s=g.evaluate(S);ok('konvoi: biler telt',s['kinds'].get('truck',0)==3 and r['win'],json.dumps(s['kinds']));ok('lengste treff',s['longest']>800,round(s['longest']))
    g.evaluate("G.career.r.per.daggry={n:1,w:1};0");ok('eget mål gir del',g.evaluate("G.career.has('link.anti')"))
    r=g.evaluate("play('ruins',{pick:(m)=>m.find(x=>x.floor!==undefined)})");s=g.evaluate(S);ok('mål inne i bygninger',s['inside']>=5 and r['win'],s['inside'])
    # ---- coming home ----
    h0=g.evaluate(S)['home']
    g.evaluate("G.start('free','five');step(3);G.q.speed;G.home=300;G.q.v=[0,0,-9];G.career.tick(.016);const b=G.base;G.q.p=[b.x+8,G.world.height(b.x+8,b.z)+.05,b.z];G.home=8;G.q.v=[0,0,0];G.career.tick(.016);G.career.tick(.016);G.bus.emit('home',{});G.career.run.sec=30;G.toMenu();0")
    ok('en drone hjem teller én gang',g.evaluate(S)['home']==h0+1)
    # ---- the pace of unlocking ----
    g.evaluate("localStorage.clear();G.career.wipe();0");got=[]
    for i,m in enumerate(['storm','forest','ruins','convoy','storm','convoy','forest','ruins','storm','convoy','forest','ruins']):
        pk={'convoy':"(m,v)=>v.find(x=>x.type==='truck')",'jammer':"(m,v)=>v.find(x=>x.type==='jammer')||v.find(x=>x.type==='tank')",'ruins':"m=>m.find(x=>x.floor!==undefined)"}.get(m,"m=>m[(Math.random()*m.length)|0]")
        g.evaluate(f"play('{m}',{{miss:{3 if i%3==0 else 2},pick:{pk}}})");n=g.evaluate("G.career.news");got.append(len(n['got']));print('   ',i+1,m,'vunnet' if g.evaluate("G.result.win") else 'tapt','+%d'%n['xp'],'nivå',n['level'],', '.join(n['got']))
    ok('noe nytt etter nesten hvert oppdrag den første timen',got[0]>0 and sum(x>0 for x in got[:10])>=8,got)
    # ---- the report says what happened to the last drone, and the curve belongs to that flight ----
    for n,js,want,lost in [('skutt ned',"G.lose('shot')",'Shot down at',0),('traff bakken',"G.loadLive=false;G.lose('crash')",'Crashed at',0),('tre',"G.lose('tree')",'Flew into a tree at',0),('levert',"const m=G.units.men.find(m=>m.alive&&!m.own);G.q.p=[m.x,m.y+1,m.z];G.loadLive=true;G.lose('crash')",'Delivered on target at',0),('traff ingen',"G.q.p=[500,G.world.height(500,500)+1,500];G.loadLive=true;G.lose('crash')",'without a hit',0),
      ('mistet signalet',"G.link.db=-90;for(let i=0;i<120;i++)G.link.update(1/60,G.q.p,G.base,[]);G.t+=2;G.lose('crash')",'Lost ',1),('lever fortsatt',"0",'still flying',0)]:
        r=g.evaluate("js=>{G.start('storm');G.set.danger=0;const p=G.q.p.slice();p[1]+=25;for(let i=0;i<360;i++){G.q.p=p.slice();G.q.v=[0,0,-1];step()}(0,eval)('(()=>{'+js+'})()');const t=G.t;G.end(false,'Prøve.');ui.debrief();const s=document.querySelector('#d-sig');const o=[s.hidden?'':s.innerText.trim(),s.querySelectorAll('path').length,t];G.toMenu();return o}",js)
        ok('rapporten sier: '+n,want in r[0] and r[1]==2+lost,r)
    r=g.evaluate("""(()=>{G.start('storm');const o=[],T=(v)=>{const u=v?G.units.vehicle('tank',60,300,0):null;if(u)u.hp=1;const m=u||G.units.men.find(m=>m.alive&&!m.own);G.q.p=[m.x,m.y+1,m.z];G.loadLive=true;G.lose('crash',u?{u,h:9}:null);step(330)},M=()=>{G.q.p=[500,G.world.height(500,500)+1,500];G.loadLive=true;G.lose('crash');step(330)};
      T();T(1);M();T();for(const k of ['burst','shotgun'])G.bus.emit('dodged',{kind:k});G.end(false,'Prøve.');ui.debrief();const t=document.querySelector('#d-rows').innerText.replace(/\\s+/g,' ');const s=G.ops.st;G.toMenu();return [t.match(/Hits (\\d+ of \\d+)/)[1],t.match(/in a row (\\d+)/)[1],s.dodge]})()""");ok('treff på rad er droner, ikke poeng for tanks',r[0]=='3 of 4' and r[1]=='2',r);ok('unngåtte skudd gir poeng',r[2]==[2,20],r[2])
    r=g.evaluate("(()=>{const L=G.link,b={x:0,z:478};L.reset();for(let i=0;i<60*900;i++)L.update(1/60,[0,60,300],b,[]);const f=L.flight();L.reset();return [f.v.length,L.trace.every,L.flight().v.length,Math.min(...f.v)>.3]})()");ok('et langt fly får plass i samme minne, og neste drone begynner på nytt',80<=r[0]<=160 and r[1]==.25 and r[2]==0 and r[3],r)
    # ---- the line from the squad can not say anything else than the numbers do ----
    r=g.evaluate("""(()=>{const o=[],see=(n)=>{ui.debrief();const e=document.querySelector('#d-say');o.push([n,e.hidden?'':e.innerText])};
      const front=(n,f0,f,g,win,own)=>{G.start('front');step(3);const F=G.front.F;F.f0=f0;F.f=f;F.gained=()=>g;G.ownLost=own||0;G.end(win,win?'':'The trench is lost.');see(n);G.toMenu()};
      front('fram',[1,1,1],[2,1,1],60,true);front('holdt',[1,1,0],[0,1,1],0,true);front('tilbake',[1,1,1],[1,0,1],-60,true);front('tapt',[0,1,1],[-1,-1,1],-200,false);front('tapt, aldri vår',[0,0,1],[-1,-1,1],-200,false);front('egne',[1,1,1],[2,2,2],150,true,2);
      const con=(n,dead,arr,win,why)=>{G.start('convoy');step(3);G.trucks.forEach((t,i)=>{t.alive=i>=dead;t.arrived=i>=dead&&i<dead+arr});G.end(win,why||'');see(n);G.toMenu()};
      con('tre av fire',3,0,true);con('en slapp gjennom',3,1,true);con('to slapp gjennom',1,2,false,'Two trucks reached the front.');con('tom for droner',1,0,false,'You are out of drones.');
      for(const [n,m,win,why] of [['storm','storm',true,''],['skog','forest',true,''],['ruiner','ruins',true,''],['tid','forest',false,'Time ran out.'],['tom','ruins',false,'You are out of drones.']]){G.start(m);step(3);G.men=36;G.ops.st.man=[36,1800];G.end(win,why);see(n);G.toMenu()}return o})()""")
    want=['Command We have their west trench. Hold it.',"Command We hold what we have. There's movement on the other side, so stay sharp.","Command We've lost the roadblock.","Command We've lost the roadblock.",'','Observer You hit our own people.','Observer No trucks got through. Good.','','Observer The trucks got through. Expect another attack soon.',"Workshop That's all of them. I'll fetch more.",'','','','',"Workshop That's all of them. I'll fetch more."]
    for (n,t),w in zip(r,want): ok('replikk: '+n,t==w,t)
    print('sidefeil:',g.evaluate("(window.er||[]).join()") or 'ingen');b.close()
def files(p):
    b,g=page(p,1440,780);g.evaluate("window.er=[];addEventListener('error',e=>er.push(e.message));0");g.evaluate(SIM)
    # a record to carry around, and how its line looks in the report
    g.evaluate("play('convoy',{pick:(m,v)=>v.find(x=>x.type==='truck')});G.toMenu()");g.evaluate("play('storm')");g.wait_for_timeout(60);ok('linje på sluttsiden har en høyde',g.evaluate("document.querySelector('#d-car').offsetHeight")>30);g.evaluate("G.draw(.06)");g.screenshot(path='/tmp/career/debrief.png')
    # ---- reload, and a new version of the file with another name in another folder ----
    g.evaluate("G.career.r.xp=20000;G.career.choose('strike','paint','olive');G.career.choose('strike','batt','light');0");lv=g.evaluate("G.career.level");x=g.evaluate("G.career.r.xp")
    g.reload();g.wait_for_function('window.ready');ok('overlever omlasting',g.evaluate("G.career.r.xp")==x and g.evaluate("G.career.build('strike').paint+G.career.build('strike').batt")=='olivelight')
    os.makedirs('/tmp/career/ny mappe',exist_ok=True);shutil.copy(FILE,'/tmp/career/ny mappe/frontlinje v9.html')
    g.goto('file:///tmp/career/ny%20mappe/frontlinje%20v9.html#test');g.wait_for_function('window.ready');ok('ny fil med annet navn i annen mappe har samme tjeneste',g.evaluate("G.career.r.xp")==x)
    # ---- export and import through the page ----
    g.evaluate("localStorage.setItem('frontlinje.cal.Prøveradio \"1\"',JSON.stringify({done:true,name:'æøå'}));ui.show('service')")
    BEST="JSON.stringify(Object.keys(localStorage).filter(k=>/\\.(best|rapport)\\./.test(k)).sort().map(k=>[k,localStorage[k]]))";best=g.evaluate(BEST)
    with g.expect_download() as d: g.click('#sv-out')
    f='/tmp/career/tjeneste.txt';d.value.save_as(f);print('   fil:',d.value.suggested_filename,os.path.getsize(f),'byte')
    g.evaluate("localStorage.clear();0");g.goto(URL+'#test');g.wait_for_function('window.ready');ok('tom nettleser er nivå 1',g.evaluate("G.career.level")==1)
    g.evaluate("ui.show('service')");g.set_input_files('#sv-file',f);g.wait_for_selector('#s-yes');print('   ',g.evaluate("document.querySelector('#s-msg').innerText"));ok('ingenting endret før du sier ja',g.evaluate("G.career.level")==1)
    g.evaluate("window.ready=0");g.click('#s-yes');g.wait_for_function('window.ready');ok('hentet fra fil',g.evaluate("G.career.r.xp")==x and g.evaluate("G.career.build('strike').paint")=='olive')
    ok('kalibrering og beste resultater følger med',g.evaluate("JSON.parse(localStorage.getItem('frontlinje.cal.Prøveradio \"1\"')||'{}').name==='æøå'") and best==g.evaluate(BEST) and best!='[]',best)
    g.evaluate("ui.show('service')");g.click('#sv-txt');t=g.input_value('#s-txt');g.evaluate("G.draw(.06)");g.screenshot(path='/tmp/career/service_text.png')
    for n,v in [('avkuttet',t[:200]),('endret',t.replace('A','B',3)),('tom',''),('noe helt annet','hei på deg')]:
        g.fill('#s-txt',v);g.click('#s-use');ok('avviser '+n+' tekst',g.evaluate("!document.querySelector('#s-yes')&&/Nothing has changed/.test(document.querySelector('#s-msg').textContent)"))
    g.fill('#s-txt','  '+t.replace('\n','\r\n')+'  ');g.click('#s-use');ok('tåler ekstra linjeskift',g.evaluate("!!document.querySelector('#s-yes')"))
    print('sidefeil:',g.evaluate("(window.er||[]).join()") or 'ingen');b.close()
def damaged(p):
    b,g=page(p,1440,780)
    for n,v in [('ikke JSON','{"xp":12'),('null','null'),('tall','7'),('liste','[1,2]'),('tekst i tallfelt','{"xp":"mye","men":-4,"kinds":5,"per":null,"builds":{"strike":{"motor":"rakett","paint":9},"ufo":{}},"seen":"x","last":{"rows":[1]}}'),('uendelig','{"xp":1e999,"sec":null}'),('prototype','{"xp":50,"builds":{"strike":{"motor":"constructor","paint":"toString"},"__proto__":{"a":1}}}')]:
        g.evaluate("v=>{localStorage.clear();localStorage.setItem('frontlinje.service',v)}",v);g.reload();g.wait_for_function('window.ready')
        r=g.evaluate("(()=>{for(const p of ['service','shop','menu'])ui.show(p);G.snd.start=()=>{};G.start('free','strike');G.fly(.02);const v=[G.career.level,G.q.f.mass,G.career.r.xp];G.toMenu();return v})()");ok('skadet: '+n,r[0]>=1 and r[1]==.95,r)
    g.evaluate("localStorage.setItem('frontlinje.service.old',JSON.stringify({xp:700,missions:4}));localStorage.setItem('frontlinje.service','{{{');0");g.reload();g.wait_for_function('window.ready');ok('skadet: bruker kopien fra forrige oppdrag',g.evaluate("G.career.r.xp")==700)
    print('sidefeil:',g.evaluate("(window.er||[]).join()") or 'ingen');b.close()
def keys(p):
    b,g=page(p,1440,780)
    g.evaluate("G.career.wipe();ui.show('menu')");g.focus('#m-sh');g.keyboard.press('Enter');ok('Enter åpner verkstedet',g.evaluate("ui.cur")=='shop')
    g.keyboard.press('ArrowDown');a=g.evaluate("document.activeElement.dataset.i");g.keyboard.press('ArrowRight');c=g.evaluate("document.activeElement.dataset.i");g.keyboard.press('ArrowDown');e=g.evaluate("document.activeElement.dataset.i");ok('piltaster flytter mellom valg og rader',a and c and a!=c and e and e.split('.')[0]!=c.split('.')[0],[a,c,e])
    o=g.evaluate("getComputedStyle(document.activeElement).outlineWidth+' '+getComputedStyle(document.activeElement).outlineStyle");ok('synlig fokus','3px' in o and 'none' not in o,o)
    g.keyboard.press('ArrowRight');g.keyboard.press('Enter');ok('låst del kan ikke monteres, men forklares',g.evaluate("G.career.build(G.pages.id).prop")=='std' and 'level' in g.evaluate("document.activeElement.closest('.sl').querySelector('p').textContent"),g.evaluate("document.activeElement.closest('.sl').querySelector('p').textContent"))
    g.evaluate("G.career.r.xp=20000;G.pages.shop();0");g.evaluate("document.querySelector('[data-i=\"motor.quick\"]').focus()");g.keyboard.press('Enter');ok('Enter monterer',g.evaluate("G.career.build(G.pages.id).motor==='quick'&&document.activeElement.dataset.i==='motor.quick'"))
    g.keyboard.press('Escape');ok('Esc går tilbake',g.evaluate("ui.cur")=='menu')
    # ---- memory: swapping builds must not leak ----
    g.evaluate("ui.show('shop');G.draw(.06);0");m0=g.evaluate("[G.r.info.memory.geometries,G.r.info.memory.textures]")
    g.evaluate("for(let i=0;i<8;i++){G.career.choose(G.pages.id,'batt',i%2?'long':'light');G.pages.shop();G.draw(.06)};0");m1=g.evaluate("[G.r.info.memory.geometries,G.r.info.memory.textures]");ok('bytte av deler lekker ikke',m1[0]<=m0[0]+1 and m1[1]<=m0[1]+1,[m0,m1])
    print('   tid per bytte, ms:',g.evaluate("(()=>{const t=[];for(const v of ['std','light','long','std']){G.career.choose(G.pages.id,'batt',v);const a=performance.now();G.pages.shop();t.push(Math.round(performance.now()-a))}return t})()"),'trekanter og kall på benken:',g.evaluate("(()=>{G.r.info.autoReset=false;G.r.info.reset();G.draw(.06);const i=G.r.info.render,o=[i.triangles,i.calls];G.r.info.autoReset=true;return o})()"))
    print('sidefeil:',g.evaluate("(window.er||[]).join()") or 'ingen');b.close()
def load(p):
    b,g=page(p,1440,780)
    g.evaluate("G.career.r.xp=20000;0")
    r=g.evaluate("""(()=>{G.snd.start=()=>{};const o={};for(const l of ['std','frag','shaped','light']){G.career.choose('strike','load',l);G.start('free','strike');const x=G.fit.x,U=G.units,z=G.world.height(0,0);const m=[3,5,6.8,9].map(d=>U.man(d,0));for(const q of m)q.y=z;const v=U.vehicle('tank',60,300,0);U.blast([0,z+.8,0],[0,-1,0],null,.7,x);const h=v.hp;U.blast([60,v.y+1,304],[0,0,-1],{u:v,h:9},.7,x);o[l]=[m.filter(q=>!q.alive).length,Math.round(h-v.hp)]}G.toMenu();return o})()""");ok('last: splint tar flest soldater, hulladning biter best på panser',r['frag'][0]>r['std'][0]>=r['shaped'][0] and r['shaped'][1]>r['std'][1]>r['light'][1],json.dumps(r))
    b.close()
with sync_playwright() as p:
    for a in sys.argv[1:]:globals()[a](p)
print('\nAlt i orden' if not BAD[0] else f'\n{BAD[0]} FEIL')
sys.exit(1 if BAD[0] else 0)
