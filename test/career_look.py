# Pictures of the workshop, the service record, the menu and the drone models -> /tmp/career. Usage: career_look.py [pages|models|air]
from lib import *
import sys,json
what=sys.argv[1:] or ['pages','models']
MAX="G.career.r.xp=20000;Object.assign(G.career.r,{inside:9,home:6,won:14,laps:2,longest:1100,missions:19,sec:7400,dist:151000,sent:120,lost:100,attacks:96,hits:71,men:148,lap:38.4});G.career.r.kinds={tank:3,ifv:4,truck:12,jammer:2,uaz:3};G.career.r.per={forest:{n:3,w:2}};0"
with sync_playwright() as p:
    b,g=page(p,1440,780)
    shot=lambda n,k=3:(g.evaluate(f"for(let i=0;i<{k};i++)G.draw(.3);0"),g.screenshot(path=f'/tmp/career/{n}.png'))
    if 'pages' in what:
        for w,h in [(1440,780),(1280,720)]:
            g.evaluate("localStorage.removeItem('frontlinje.service');G.career.r=(G.career.constructor.unpack,G.career.r);0");g.set_viewport_size({'width':w,'height':h});g.evaluate("G.resize()")
            g.evaluate("G.career.wipe();const o=ui.missions;0");g.evaluate("window.extra=n=>{const L=[...document.querySelectorAll('.cols')][0];for(let i=0;i<n;i++)L.append(L.lastChild.cloneNode(true))};ui.show('menu');extra(3)");print(w,'11 oppdrag',g.evaluate("[document.querySelector('#menu').scrollHeight,innerHeight]"));shot(f'menu11_{w}',1);g.evaluate("ui.show('menu')");shot(f'menu_{w}',1);print(w,'meny',g.evaluate("[document.querySelector('#menu').scrollHeight,innerHeight]"))
            g.evaluate("ui.show('service')");shot(f'service_new_{w}',1);print(w,'tjeneste ny',g.evaluate("[document.querySelector('#service').scrollHeight,innerHeight]"))
            g.evaluate("G.pages.id='strike';ui.show('shop');G.pages.stage.turn=0");shot(f'shop_new_{w}');print(w,'verksted ny',g.evaluate("[document.querySelector('#shop').scrollHeight,innerHeight]"))
            g.evaluate(MAX);g.evaluate("ui.show('service')");shot(f'service_{w}',1);g.evaluate("const o=ui.missions;ui.missions=()=>[...o(),['a',{name:'Frontlinjen'}],['b',{name:'Granat'}],['c',{name:'Tredje'}]];for(const [i] of ui.missions())localStorage.setItem('frontlinje.best.'+i,1234);Object.assign(G.career.r.kinds,{gun:2,crates:1});Object.assign(G.career.r,{requests:4,dodged:33});ui.show('service');ui.missions=o;0");print(w,'tjeneste, alt fylt',g.evaluate("[document.querySelector('#service').scrollHeight,innerHeight]"));shot(f'service_full_{w}',1);print(w,'tjeneste',g.evaluate("[document.querySelector('#service').scrollHeight,innerHeight]"))
            g.evaluate("for(const [k,v] of [['motor','lift'],['prop','hard'],['batt','long'],['link','far'],['load','shaped'],['paint','leaf']])G.career.choose('strike',k,v);G.pages.stage.yaw=2.3;ui.show('shop')");shot(f'shop_{w}');print(w,'verksted',g.evaluate("[document.querySelector('#shop').scrollHeight,innerHeight]"))
    if 'models' in what:
        g.set_viewport_size({'width':1440,'height':780});g.evaluate(MAX);g.evaluate("G.resize();ui.show('shop');G.pages.stage.turn=0;0")
        g.evaluate("document.querySelector('#ui').style.visibility='hidden';window.look=(id,s,yaw,pitch,dist)=>{G.career.r.builds[id]=s;G.pages.id=id;G.pages.shop();const S=G.pages.stage;S.yaw=yaw;S.pitch=pitch;S.dist=dist;const o=S.draw;S.draw=(dt,p)=>o.call(S,dt,p,0,0);for(let i=0;i<4;i++)G.draw(.3);S.draw=o;return [S.model.tris,G.r.info.render.calls]};0")
        for n,a in [('five_std',"'five',{},.7,.5,1"),('strike_std',"'strike',{},2.4,.35,1"),('strike_close',"'strike',{},2.8,.3,.5"),('seven_leaf',"'seven',{paint:'leaf',batt:'long',motor:'lift',link:'far',load:'shaped'},2.4,.4,1"),('seven_rear',"'seven',{paint:'winter',link:'anti',cam:'clear',load:'frag',blades:'signal'},.6,.45,1"),('strike_low',"'strike',{paint:'ruin',motor:'quick',prop:'soft',batt:'light',cam:'wide',load:'light',blades:'smoke'},2.2,.12,.9")]:
            print(n,g.evaluate(f"look({a})"));g.screenshot(path=f'/tmp/career/m_{n}.png')
    if 'air' in what:
        g.set_viewport_size({'width':1440,'height':780});g.evaluate(MAX);g.evaluate("G.resize();document.querySelector('#ui').style.visibility='';G.set.danger=0;G.snd.start=()=>{};0")
        for n,m,s in [x for x in [('strike_std','storm','{}'),('strike_leaf','storm',"{paint:'leaf',load:'shaped'}"),('strike_frag','storm',"{paint:'sand',load:'frag'}"),('strike_light','storm',"{paint:'winter',load:'light'}"),('seven_std','convoy','{}'),('ruin_leaf','ruins',"{paint:'leaf'}"),('seven_drill','convoy',"{paint:'drill',load:'frag',blades:'signal'}")] if len(what)<2 or x[0] in what]:
            g.evaluate(f"G.career.r.builds={{strike:{s},seven:{s}}};G.start('{m}');const q=G.q,y=G.world.height(q.p[0],q.p[2]-40);q.p=[q.p[0],y+9,q.p[2]-40];q.v=[0,0,-14];q.q=[Math.cos(.2),-Math.sin(.2),0,0];q.armed=true;q.om=[1500,1500,1500,1500];G.chase=false;G.fly(.002);0");shot('a_'+n,2)
            g.evaluate("G.chase=true;G.q.armed=true;G.q.om=[1500,1500,1500,1500];G.fly(.002);0");shot('c_'+n,2);print(n,g.evaluate("[G.frame,G.models[G.frame].visible]"))
    b.close()
