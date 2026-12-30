# The pages around the game: python3 menu.py [version pages rows keys still loop air field] [all] [pics]
# One size of window, the tightest one, or with all: every size. pics: pictures of the pages in /tmp/menu. Exit code 1 if something is wrong.
# Fits without scrolling, everything can be reached, arrows, Enter and Esc, contrast of the text against the real picture, what the
# logo does and does not do, and the picture behind (src/field.js): when something happens there, that it is gone in a mission, that no text
# lies on the goggles, what is made ready for a mission meanwhile (src/quiet.js), and that it stands still for people who want less motion.
import simlib;simlib.parts(pictures='version pages rows keys still loop air field')
from lib import *
import io,json,subprocess
from PIL import Image
ALL='all' in sys.argv;PICS='pics' in sys.argv
OUT='/tmp/menu/';os.makedirs(OUT,exist_ok=True);bad=0
# the picture behind the text, in half the sharpness unless somebody is to look at it: the contrast is measured in blocks of 8 points and
# came out within 1.4 % for every text on every page, in 40 % of the time
BEHIND='for(let i=0;i<4;i++)G.draw(.06);0' if PICS else 'G.post.scale=.5;for(let i=0;i<2;i++)G.draw(.06);0'
# n whole frames where only the drawing itself is left out
FLAT="window.flat=n=>{const R=G.post.render,Z=G.r.render;G.post.render=G.r.render=()=>{};for(let i=0;i<n;i++)G.frameStep(.033);G.post.render=R;G.r.render=Z};0"
def ok(n,c,x=''):
    global bad;bad+=not c;print(('OK    ' if c else 'FAIL  ')+n,x,flush=True)
FIT="(()=>{const m=document.querySelector('.panel:not([hidden])');return [m.scrollHeight<=m.clientHeight+1&&m.scrollWidth<=m.clientWidth+1,m.id,m.scrollHeight,m.clientHeight]})()"
AT="document.activeElement.id||document.activeElement.dataset.id||document.activeElement.textContent"
WHERE="ui.cur+' '+ui.page"
# every piece of text that is seen on the page (not the missions that are scrolled out of the list): where it is and what colour it has
TEXTS="""(()=>{const o=[],p=document.querySelector('.panel:not([hidden])'),w=document.createTreeWalker(p,4);for(let n=w.nextNode();n;n=w.nextNode()){const e=n.parentElement;if(!n.data.trim()||e.closest('.sr,option,canvas')||!e.offsetParent)continue;const r=document.createRange();r.selectNodeContents(n);const b=r.getBoundingClientRect();if(b.width<2||b.bottom>innerHeight||b.right>innerWidth||b.top<0)continue;const l=e.closest('#camp ol');if(l){const q=l.getBoundingClientRect();if(b.top<q.top||b.bottom>q.bottom)continue}const c=getComputedStyle(e);o.push([n.data.trim().slice(0,40),b.x,b.y,b.width,b.height,c.color.match(/[\\d.]+/g).slice(0,3).map(Number),!!e.closest('.osd')])}return o})()"""
lum=lambda c:sum(k*((v/255/12.92) if v/255<=.04045 else ((v/255+.055)/1.055)**2.4) for k,v in zip((.2126,.7152,.0722),c))
def contrast(g,name):
    """the text is hidden for one picture, so that what is behind it can be measured. The camera's letters have a black edge and are left out"""
    T=g.evaluate(TEXTS);g.add_style_tag(content='.panel *{color:transparent!important;text-shadow:none!important}');im=Image.open(io.BytesIO(g.screenshot())).convert('RGB');g.evaluate("document.querySelector('head').lastElementChild.remove()")
    low=[]
    for t,x,y,w,h,c,osd in T:
        if osd: continue
        a,b=lum(c),lum(im.crop((int(x),int(y),int(x+w)+1,int(y+h)+1)).resize((max(1,int(w/8)),max(1,int(h/8))),Image.BOX).resize((1,1),Image.BOX).getpixel((0,0)))
        k=(max(a,b)+.05)/(min(a,b)+.05)
        if k<4.5: low.append((t,round(k,2)))
    ok(f'contrast, {name}',not low and len(T)>3,low or f'{len(T)} texts')
# everything on the title page that the version could lie on top of
OVER="""(()=>{const v=document.querySelector('#m-ver'),a=v.getBoundingClientRect(),o=[];for(const e of document.querySelectorAll('#menu :is(button,p,canvas,span,.osd)')){const b=e.getBoundingClientRect();if(e!==v&&b.width&&b.left<a.right&&b.right>a.left&&b.top<a.bottom&&b.bottom>a.top)o.push(e.id||e.textContent)}return [o,a.width>0&&a.left>=0&&a.top>=0&&a.right<=innerWidth&&a.bottom<=innerHeight,v.tabIndex,getComputedStyle(v).userSelect,getComputedStyle(v).pointerEvents]})()"""
def version(p):
    want=subprocess.run(['node',ROOT+'/version.mjs'],capture_output=True,text=True).stdout.strip()
    b,g=page(p,960,600)
    for w,h in ((960,600),(1280,745),(1920,1080)) if ALL else ((960,600),):
        size(g,w,h);g.evaluate("ui.turn('title');"+BEHIND);settle(g)
        if PICS: g.screenshot(path=f'{OUT}version_{h}.png')
        t=g.evaluate("document.querySelector('#m-ver').innerText");ok('the version is the one of this source (if not: build again)',t==want!='',[t,want])
        f=g.evaluate(FIT);ok(f'title fits in {w}x{h}',f[0],f);o=g.evaluate(OVER);ok(f'the version is on the page, on top of nothing and never in the way, {w}x{h}',o==[[],True,-1,'none','none'],o);contrast(g,f'title {w}x{h}')
        # black, grey and white: docs/static.md. The owner does not want purple, or any other tint
        v=g.evaluate("['tube','deck','panel','held','snow','soft','dim','off','sky'].map(k=>[k,getComputedStyle(document.documentElement).getPropertyValue('--'+k).trim()])");odd=[x for x in v if len(x[1])!=7 or max(int(x[1][i:i+2],16) for i in(1,3,5))-min(int(x[1][i:i+2],16) for i in(1,3,5))>2];ok('no tint in the menus',not odd and g.evaluate("G.post.u.mono.value")==1,odd)
        g.evaluate("ui.turn('missions')");ok('and only on the title',not g.evaluate("document.querySelector('#m-ver').offsetWidth"))
    b.close()
PAGES={'title':"ui.turn('title')",'missions':"ui.turn('missions')",'card_tur':"ui.brief('tur')",'card_daggry':"ui.brief('daggry')",**{'card_'+m:f"ui.brief('{m}')" for m in ('kroner','blokk','tower','blind','wire','bro','train','lastbus','blood','nightdrive','snow')},'card_front':"ui.brief('front')",'card_course':"ui.brief('course')",'card_free':"ui.brief('free')",'radio':"ui.show('radio')",'keys':"ui.show('keys')",'pause':"G.m=MISSIONS.free;ui.show('pause')",'settings':"ui.show('settings')"}
def pages(p):
        b,g=page(p,1280,745)
        for w,h in ((1280,745),(1440,780),(1440,900)) if ALL else ((1280,745),):
            size(g,w,h);g.evaluate("ui.show('menu');0")
            for n,js in PAGES.items():
                g.evaluate(js+";"+BEHIND);settle(g);f=g.evaluate(FIT)
                if PICS: g.screenshot(path=f'{OUT}{n}_{h}.png')
                if n!='settings': ok(f'{n} fits in {w}x{h}',f[0],f)
                contrast(g,f'{n} {h}')
        b.close()
# The list of missions, as long as it is and with 16 (rows put in here, not in the game): the chosen one is always whole, also when the page
# opens, no row is ever half, and the lines above and below say how many are hidden there, and nothing when none are
ROWS="""window.pad=0;{const old=G.camp.menu;G.camp.menu=function(...a){old.apply(this,a);const l=document.querySelector('#camp ol');for(;l.children.length<pad;){const e=l.children[l.children.length-2].cloneNode(true),b=e.firstChild;e.classList.remove('next');b.dataset.id='pad'+l.children.length;b.querySelector('b').textContent='Mission '+l.children.length;b.onclick=()=>ui.brief('tur');l.lastElementChild.before(e)}[...l.children].forEach((e,i)=>e.querySelector('i').textContent=i+1)}}
window.P={axes:[0,0,-1,0,0,0,0,0],on:false};navigator.getGamepads=()=>P.on?[{id:'OpenTX Radiomaster Pocket Joystick (Vendor: 1209 Product: 4f54)',index:0,connected:true,mapping:'',timestamp:performance.now(),axes:P.axes.slice(),buttons:Array(24).fill({pressed:false,value:0})}]:[];
window.push=v=>{for(const x of [0,v,0]){P.axes[1]=x;for(let i=0;i<9;i++)G.input.poll();ui.sticks()}};
window.openList=(n,done,open)=>{pad=n;const D=G.camp.mem.d,ids=ui.missions().map(m=>m[0]);D.open=open;D.at=null;D.done={};G.camp.menu(document.querySelector('#missions'),()=>document.createElement('i'));for(const b of [...document.querySelectorAll('#camp li button')].slice(0,done))D.done[b.dataset.id]={n:1,t:60};ui.page='missions';ui.show('menu')};
window.see=()=>{const l=document.querySelector('#camp ol'),L=l.getBoundingClientRect(),a=document.activeElement,R=[...l.children].map(e=>e.getBoundingClientRect()),n=q=>{const e=document.querySelector('#camp .more'+q),r=e&&e.getBoundingClientRect();return e&&r.height&&e.textContent.trim()?(r.bottom<=innerHeight?parseInt(e.textContent):-1):0},
 whole=r=>r.top>=L.top-1&&r.bottom<=L.bottom+1,out=r=>r.bottom<=L.top+1||r.top>=L.bottom-1,up=R.filter(r=>r.top<L.top-1).length,down=R.filter(r=>r.bottom>L.bottom+1).length,i=[...l.children].indexOf(a.closest('li')),nx=[...l.children].indexOf(l.querySelector('.next')),bad=[];
 if(L.bottom>innerHeight||L.top<0)bad.push('the list is outside the page');if(i>=0&&!whole(R[i]))bad.push('chosen row '+(i+1)+' is not whole');if(R.some(r=>!whole(r)&&!out(r)))bad.push('a row is cut');if(n('.up')!==up)bad.push('above: '+up+' hidden, the sign says '+n('.up'));if(n('.down')!==down)bad.push('below: '+down+' hidden, the sign says '+n('.down'));return {at:i,next:nx>=0&&whole(R[nx]),bad,up,down,on:[...l.children].flatMap((e,k)=>e.firstChild.disabled?[]:[k]),id:a.id||a.textContent.slice(0,20)}};0"""
# One row is lit, the chosen one, whoever chose it: a pointer that lies still lights nothing while the keys or the sticks choose, and one
# that moves takes the choice with it. The same on the title and in the list, and no button on a card is lit by a pointer nobody uses
LIT="""(()=>{const light=e=>getComputedStyle(e).backgroundColor.match(/\\d+/g).slice(0,3).every(v=>v>200)&&!/, 0\\)$/.test(getComputedStyle(e).backgroundColor),l=[...document.querySelectorAll(ui.cur==='menu'?ui.page==='title'?'.mn button':'#camp li button,#camp .row,#c-nine,#menu .bar button':'#brief button')].filter(e=>e.offsetParent&&light(e)),n=e=>e.id||e.dataset.id||e.textContent;return {lit:l.map(n),at:n(document.activeElement)}})()"""
def pointer(g,w,h):
    lit=lambda:g.evaluate(LIT);one=lambda s,at=None:s['lit']==[s['at']] and at in (None,s['at'])
    def rest(q): # moves there in two steps, so that it has really moved
        r=g.locator(q).bounding_box();g.mouse.move(r['x']+30,r['y']+r['height']/2-3);g.mouse.move(r['x']+34,r['y']+r['height']/2)
    for how in ('keys','sticks'):
        step=(lambda v:g.keyboard.press('ArrowDown' if v>0 else 'ArrowUp')) if how=='keys' else (lambda v:g.evaluate(f"push({-v*.9})"))
        for page,q,at,q2,at2 in (('title','#m-sh','m-sh','#m-ms','m-ms'),('missions','#camp li:nth-child(3) button','kroner','#camp li:nth-child(2) button','daggry')):
            g.mouse.move(w-5,5);g.evaluate("([p,s])=>{P.on=s;G.input.poll();openList(0,0,true);ui.turn(p)}",[page,how=='sticks']);bad=[]
            top=lambda:g.evaluate("document.querySelector('#camp ol').scrollTop")
            t0=top();rest(q);s=lit()
            if not one(s,at): bad.append(f'the pointer chooses: {s}')
            if top()!=t0: bad.append('the list slid away under the pointer')
            for v in (1,1,-1,-1,-1) if page=='title' else (1,)*9+(-1,)*3: # in the list so far that it slides under the pointer
                was=s;step(v);g.wait_for_timeout(60);s=lit()
                if not one(s) or s['at']==was['at']: bad.append(f'{v}: {s}, it was {was["at"]}')
            if page=='missions': g.evaluate("document.querySelector('#camp ol').scrollTop=0");g.wait_for_timeout(60)
            rest(q2);s=lit()
            if not one(s,at2): bad.append(f'the pointer again: {s}')
            if page=='missions':
                step(1);step(1);g.mouse.down();g.mouse.up() # a press without a move takes what lies under it
                if g.evaluate("ui.cur+ui.mid")!='brief'+at2: bad.append('a press on the row under the pointer: '+g.evaluate("ui.cur+ui.mid"))
                rest('#brief .bar [data-go=back]');s=lit();step(-1);n=lit()
                if 'Back' not in s['lit'] or 'Back' in n['lit']: bad.append(f'the card: {s}, {n}')
            ok(f'one light row, the chosen one: {page}, {how}, {w}x{h}',not bad,bad[:4])
    g.evaluate("P.on=false;G.input.poll();0")
def rows(p):
    b,g=page(p,1280,745);g.evaluate(ROWS);see=lambda:g.evaluate("see()")
    for w,h in ((1280,745),(1440,780),(1440,900)) if ALL else ((1280,745),):
        size(g,w,h)
        for n,done,free,name in ((16,8,True,'16 missions'),(16,0,False,'16, a new player'),(16,5,False,'16, the rest locked'),(16,99,True,'16, all done'),(0,3,True,'as many as there are'),(0,0,False,'as many as there are, a new player')):
            for how in ('keys','sticks'):
                g.evaluate("([n,d,o,s])=>{P.on=s;G.input.poll();openList(n,d,o)}",[n,done,free,how=='sticks']);settle(g);bad=[];s=see();on=s['on']
                step=(lambda v:g.keyboard.press('ArrowDown' if v>0 else 'ArrowUp')) if how=='keys' else (lambda v:g.evaluate(f"push({-v*.9})"))
                def look(where):
                    s=see();bad.extend(where+': '+x for x in s['bad'] if len(bad)<4);return s
                look('opened')
                if not s['next'] or s['id']!='c-now': bad.append(f'opened: the next one is not seen {s}')
                def walk(v,leave):
                    seen=[]
                    for i in range(40):
                        step(v);s=look('up' if v<0 else 'down')
                        if s['at']<0: break
                        seen.append(s['at'])
                    if s[leave]: bad.append(f'out of the list, and {s[leave]} still hidden')
                    return seen
                step(1);first=look('in')['at'];up=[first]+walk(-1,'up')
                if first not in on or up!=on[:on.index(first)+1][::-1]: bad.append(f'up: {up}')
                if see()['id']!='c-now': bad.append('up from the first is not the way on')
                down=walk(1,'down')
                if down!=on: bad.append(f'down: {down} of {on}')
                up=walk(-1,'up')
                if up!=on[::-1]: bad.append(f'up again: {up}')
                ok(f'{name}, {how}, {w}x{h}',not bad,bad or f'{len(on)} to choose')
        # the pictures, and the wheel
        g.mouse.move(w-5,5)
        g.evaluate("P.on=true;G.input.poll();openList(16,8,true)")
        for at in ('middle','top','bottom'):
            if at=='top': g.evaluate("for(let i=0;i<20;i++){push(.9);if(see().at===0)break}")
            if at=='bottom': g.evaluate("for(let i=0;i<20;i++){push(-.9);if(see().at===15)break}")
            if at=='middle': g.evaluate("push(-.9);push(-.9)")
            if PICS: g.evaluate(BEHIND);settle(g);g.screenshot(path=f'{OUT}list_{at}_{h}.png')
        if g.evaluate("(()=>{const l=document.querySelector('#camp ol');return l.scrollHeight>l.clientHeight+1})()"):
            g.evaluate("P.on=false;G.input.poll();openList(16,0,true)");g.hover('#camp li:nth-child(3)');a=see();g.mouse.wheel(0,90);g.wait_for_timeout(900);c=see()
            ok(f'the wheel, {w}x{h}',a['up']==0<c['up'] and not c['bad'],[a['up'],c])
            q=f"#camp li:nth-child({16-c['down']}) button";g.click(q);ok(f'a click on the last one that is seen, {w}x{h}',g.evaluate("ui.cur")=='brief')
        else: ok(f'all 16 have room in {w}x{h}',True)
        pointer(g,w,h)
    b.close()
def keys(p):
        b,g=page(p,1280,745);key=g.keyboard.press
        ok('starts on the title, with the way on in focus',g.evaluate(WHERE)=='menu title' and g.evaluate(AT)=='c-go',g.evaluate(AT))
        seen=[]
        for i in range(6): seen.append(g.evaluate(AT));key('ArrowDown')
        ok('down through the menu',seen==['c-go','m-ms','free','m-sh','m-sv','m-set'] and g.evaluate(AT)=='m-set',seen)
        key('ArrowRight');ok('right to the radio',g.evaluate(AT)=='m-st',g.evaluate(AT))
        key('Enter');ok('Enter opens the radio page',g.evaluate("ui.cur")=='radio');key('Escape');ok('Esc goes back',g.evaluate(WHERE)=='menu title')
        g.focus('#m-ms');key('Enter');ok('missions have a page',g.evaluate(WHERE)=='menu missions' and g.evaluate(AT)=='c-now',g.evaluate(AT))
        key('ArrowDown');ok('down to the first mission',g.evaluate(AT)=='tur',g.evaluate(AT));key('Enter');ok('the card',g.evaluate("ui.cur+ui.mid")=='brieftur')
        ok('Start is in focus',g.evaluate(AT)=='b-start');g.click('#brief [data-go=radio]');key('Escape');ok('radio, and back to the card',g.evaluate("ui.cur+ui.mid")=='brieftur');key('Escape');ok('back to the missions',g.evaluate(WHERE)=='menu missions')
        for q in ('#menu .list [data-go=keys]','#menu .list [data-go=radio]'): g.click(q);n=g.evaluate("ui.cur");key('Escape');ok(f'{n} from the missions, and back',n in q and g.evaluate(WHERE)=='menu missions')
        g.click('#missions [data-id=course]');ok('a practice card',g.evaluate("ui.cur+ui.mid")=='briefcourse');key('Escape');key('Escape');ok('Esc twice to the title',g.evaluate(WHERE)=='menu title');key('Escape');ok('and stays there',g.evaluate(WHERE)=='menu title')
        for q,n in (('#m-sh','shop'),('#m-sv','service'),('#m-set','settings')): g.click(q);c=g.evaluate("ui.cur");key('Escape');ok(f'{n} from the title, and back',c==n and g.evaluate(WHERE)=='menu title',c)
        g.click('#m-set');g.click('#settings [data-go=keys]');key('Escape');ok('keys from the settings, and back',g.evaluate("ui.cur")=='settings');key('Escape');ok('and out',g.evaluate(WHERE)=='menu title')
        g.focus('#c-go');key('Enter');key('Enter');ok('Enter twice flies the next mission',g.evaluate("G.state+G.mid")=='flytur')
        g.evaluate("G.pause()");g.click('#pause [data-go=settings]');g.click('#settings [data-go=radio]');key('Escape');key('Escape');ok('from the pause and back to it',g.evaluate("ui.cur+G.state")=='pausepause')
        g.click('#p-quit');ok('quit leads to the title',g.evaluate(WHERE)=='menu title');ok('the player keeps his own weather',g.evaluate("G.set.weather")=='summer')
        g.evaluate("G.start('free','five')");ok('and flies in it',g.evaluate("G.world.weatherId")=='summer');g.evaluate("G.toMenu()")
        g.evaluate("G.start('free','five');for(let k=0;k<30;k++){G.input.poll();G.fly(1/60)}G.draw(.06)");o=g.evaluate("G.post.u.osdA.value");g.evaluate("G.pause();G.draw(.06)");o=[o,g.evaluate("G.post.u.osdA.value")];g.evaluate("G.resume();G.end(true,'')");g.wait_for_function("ui.cur==='debrief'");g.evaluate("G.draw(.06)");o.append(g.evaluate("G.post.u.osdA.value"));ok('no camera text behind the pause and the report',o==[1,0,0],o);g.evaluate("G.toMenu()")
        # the logo: slips by itself, the readings go with it, the picture behind does not
        g.evaluate(FLAT);ok('one camera, one place',g.evaluate("(()=>{const a=G.cam.position.toArray()+'';flat(90);return a===G.cam.position.toArray()+''})()"))
        u=g.evaluate("[G.post.u.mode.value,G.post.u.burst?G.post.u.burst.value:'missing']");ok('analog, and no bursts of noise',u[0]==0 and u[1]==0,u)
        g.evaluate("window.q=[];window.o=new MutationObserver(()=>q.push(document.querySelector('#m-lq').textContent));o.observe(document.querySelector('#m-lq'),{childList:true,characterData:true,subtree:true});ui.logo.slip()");g.wait_for_timeout(400);g.screenshot(path=OUT+'slip.png');g.wait_for_timeout(1500)
        q=g.evaluate("q");ok('the readings slip with it and come back',len(q)>2 and min(map(int,q))<70 and q[-1]=='98',q[:12])
        i=g.evaluate("(()=>{G.r.info.autoReset=false;G.r.info.reset();G.draw(.03);const i=G.r.info.render;G.r.info.autoReset=true;return [i.calls,i.triangles]})()");g.evaluate("G.start('front');for(let k=0;k<60;k++){G.input.poll();G.fly(1/60)}")
        k=g.evaluate("(()=>{G.r.info.autoReset=false;G.r.info.reset();G.draw(.03);const i=G.r.info.render;G.r.info.autoReset=true;return [i.calls,i.triangles]})()");ok('the picture behind costs no more than the game',i[0]<=max(k[0],200) and i[1]<1.5e6,f'menu {i}, The Front Line {k}');b.close()
        # a save from when air resistance was a setting: it loads, and the drone flies like everybody else's
        b,g=page(p,480,300)
        r=g.evaluate("(()=>{const k='frontlinje.set',s=JSON.parse(localStorage.getItem(k)||'{}');localStorage.setItem(k,JSON.stringify({...s,look:4,feel:2,cam:1,drag:.7,vol:41}));return 1})()");g.reload();g.wait_for_function('window.ready')
        r=g.evaluate("(()=>{G.start('free','five');const d=G.q.drag;G.toMenu();return [d,G.set.vol,'drag' in G.set,!!document.querySelector('[data-set=drag]')]})()");ok('an old air resistance setting does nothing',r==[1.28,41,False,False],r);b.close()
def still(p):
        # less motion: nothing moves
        b,g=page(p,1280,745);g.emulate_media(reduced_motion='reduce');g.reload();g.wait_for_function('window.ready');g.evaluate(FLAT)
        g.evaluate("for(let i=0;i<4;i++)G.frameStep(.033)");a=g.screenshot();g.evaluate("flat(28);for(let i=0;i<2;i++)G.frameStep(.033);ui.logo.slip&&0");c=g.screenshot();ok('reduced motion: a still picture',Image.open(io.BytesIO(a)).tobytes()==Image.open(io.BytesIO(c)).tobytes());b.close()
def loop(p):
        # the real loop does not draw more than about thirty pictures a second behind the menus, when what a mission needs has been made ready (src/quiet.js)
        b,g=page(p,480,300,test=False);g.wait_for_function('G.quiet.done');n=g.evaluate("(async()=>{G.post.render=()=>{};let n=0;const d=G.draw.bind(G);G.draw=t=>{n++;d(t)};await new Promise(r=>setTimeout(r,3000));return n/3})()");ok('at most about thirty pictures a second',4<n<36,round(n,1));
        # and the logo draws in the same ones, so that Chrome is not asked for more than those
        n=g.evaluate("(async()=>{const A=ui.logo.air,d=G.draw.bind(G),p0=A.pics;let p=A.pics,own=0;G.draw=t=>{p=A.pics;d(t)};const go=()=>{if(A.pics!==p)own++;p=A.pics;requestAnimationFrame(go)};await new Promise(r=>setTimeout(r,200));own=0;go();await new Promise(r=>setTimeout(r,3000));return [A.pics-p0,own]})()");ok('the logo draws in the same pictures, and in none of its own',n[0]>5 and n[1]==0,n);b.close()
def air(p):
        # the logo on the title is a video link: never still there, and nothing of it runs anywhere else
        b,g=page(p,1280,720)
        g.evaluate("window.D={};for(const k of ['drawImage','putImageData']){const f=CanvasRenderingContext2D.prototype[k];CanvasRenderingContext2D.prototype[k]=function(...a){const e=this.canvas.parentNode;if(e&&e.closest&&e.closest('h1'))D.n=(D.n||0)+1;return f.apply(this,a)}};window.count=async()=>{await new Promise(r=>setTimeout(r,250));const a=D.n||0,q=ui.logo.air.pics;await new Promise(r=>setTimeout(r,1500));return [(D.n||0)-a,ui.logo.air.pics-q]}")
        n=g.evaluate("count()");ok('on the title it is never still, and about 25 pictures a second at most',n[0]>0 and 5<n[1]<=45,n)
        # every canvas on the page costs by its size in each picture, also an empty one: here there are only the picture behind and the two of the logo
        n=g.evaluate("[...document.querySelectorAll('canvas')].filter(c=>c.offsetParent!==null||getComputedStyle(c).position==='fixed'&&getComputedStyle(c).display!=='none').filter(c=>c.width*c.height>1).map(c=>c.id)");ok('no empty canvas lies over the title',sorted(n)==['','','gl'],n)
        for name,js in (('the mission list',"ui.turn('missions')"),('a mission card',"ui.brief('tur')"),('settings',"ui.show('settings')"),('the service record',"ui.show('service')"),('a mission',"G.start('free','five')"),('the pause',"G.pause()")):
            g.evaluate("ui.show('menu');ui.turn('title')");g.evaluate(js+';0');n=g.evaluate("count()");ok(f'nothing of it runs: {name}',n==[0,0],n)
        g.evaluate("G.toMenu();Object.defineProperty(document,'hidden',{get:()=>!!window.HID,configurable:true});window.HID=1;document.dispatchEvent(new Event('visibilitychange'))");n=g.evaluate("count()");ok('nothing of it runs: the tab is hidden',n==[0,0],n)
        g.evaluate("window.HID=0;document.dispatchEvent(new Event('visibilitychange'))");n=g.evaluate("count()");ok('and it goes on when the tab is seen again',n[1]>5,n)
        # two minutes of it with a clock of our own. How light the word and all round it is, in the whole and in three parts, for the flashes
        r=g.evaluate("""()=>{let now=performance.now()+1000,Q=[];const P=performance.now,RA=requestAnimationFrame,CA=cancelAnimationFrame;ui.logo.live(false);performance.now=()=>now;window.requestAnimationFrame=f=>Q.push(f);window.cancelAnimationFrame=()=>{Q=[]};
          const lq=document.querySelector('#m-lq'),[W,S]=document.querySelectorAll('#menu h1 canvas[aria-hidden]'),c=document.createElement('canvas');c.width=90;c.height=30;const x=c.getContext('2d',{willReadFrequently:true}),lin=[...Array(256)].map((_,i)=>(i/255)<=.04045?i/255/12.92:((i/255+.055)/1.055)**2.4);
          const light=()=>{x.fillStyle='#141414';x.fillRect(0,0,90,30);x.imageSmoothingQuality='high';const k=90/S.clientWidth,y=(W.offsetTop-S.offsetTop)*k;x.drawImage(W,0,y,90,W.clientHeight*k);x.drawImage(S,0,0,90,S.clientHeight*k);const d=x.getImageData(0,0,90,Math.min(30,Math.floor(S.clientHeight*k))).data,o=[0,0,0,0];for(let i=0;i<d.length;i+=4){const v=lin[d[i]],q=1+Math.floor((i/4%90)/30);o[0]+=v;o[q]+=v*3}return o.map(v=>v*4/d.length)};
          ui.logo.live(true);const A=ui.logo.air,at=[],L=[],n0=[A.tears,A.losses];let told=0,was='98',was1=0;const t0=now;
          for(let i=0;i<120*60;i++){now+=1000/60;const q=Q;Q=[];const p=A.pics;for(const f of q)f(now);if(A.at!==was1&&A.at>t0){at.push([A.at-t0,A.losses-n0[1]]);was1=A.at}if(lq.textContent!=='98'&&was==='98')told++;was=lq.textContent;if(A.pics>p)L.push([now,...light()])}
          const n=[A.tears-n0[0],A.losses-n0[1]];performance.now=P;window.requestAnimationFrame=RA;window.cancelAnimationFrame=CA;ui.logo.live(false);ui.logo.live(true);return {at,n,told,L}}""")
        at=[a for a,_ in r['at']];gap=[(y-x)/1000 for x,y in zip(at,at[1:])];pics=len(r['L'])/120
        ok('two minutes: tears 0.5 to 5.1 s apart, most of them 2 to 5, and a few heavy losses',len(at)>=24 and max(gap)<=5.1 and min(gap)>=.4 and 2<=sum(gap)/len(gap)<=4.5 and 3<=r['n'][1]<=8,f"{r['n'][0]} tears, {r['n'][1]} losses, apart min {min(gap):.1f} mean {sum(gap)/len(gap):.1f} max {max(gap):.1f} s: "+' '.join(f'{v:.1f}' for v in gap))
        ok('20 to 30 pictures a second',20<=pics<=30,round(pics,1));ok('the readings go with the big ones only',3<=r['told']<=24 and r['told']<len(at)*.6,r['told'])
        # a flash is a pair of changes of a tenth of full light, up and down or down and up
        worst=0
        for k in range(1,5):
            turns=[];ref=r['L'][0][k];way=0
            for l in r['L']:
                v=l[k]
                if way==0 and abs(v-ref)>=.1 or way>0 and ref-v>=.1 or way<0 and v-ref>=.1: way=1 if v>ref else -1;turns.append(l[0]);ref=v
                elif way>0: ref=max(ref,v)
                elif way<0: ref=min(ref,v)
            worst=max([worst]+[sum(1 for u in turns if t<=u<t+1000) for t in turns])
        v=[l[1] for l in r['L']];ok('never more than three flashes in a second',worst<=6,f'{worst} changes in the worst second, light {min(v):.3f} to {max(v):.3f}')
        b.close()
def field(p):
        # the field behind the menus. It has dice of its own, so forty minutes of it are the same forty every time
        b,g=page(p,1280,720);g.evaluate("window.F=G.field;G.draw(.03);G.draw(.03);0")
        r=g.evaluate("""()=>{const f=new F.constructor();f.u={uT:{},uGlow:{},uFl:{value:{set(x,y){this.y=y}}},uFa:{value:{w:0,set(x,y,z,w){this.w=w}}},uTr:{value:{set(){}}},uRed:{value:{z:0,set(x,y,z){this.z=z}}}};f.P=F.P;
          const o={flash:[],up:[],flare:[],red:[],heard:[]};let L=0,A=0,R=0,V=0,was=0,near=-9;f.onflash=(s,side,k)=>o.heard.push([f.t,s,side,k]);
          for(let i=0;i<40*60*60;i++){f.tick(1/60);const y=f.u.uFl.value.y;if(y>was&&V<=0){o.up.push(f.t);V=1;if(f.t-near>4)o.flash.push(f.t);near=f.t}else if(y<was)V=0;was=y;
            const a=f.u.uFa.value.w>0,r=f.u.uRed.value.z>0;if(a&&!A)o.flare.push(f.t);if(r&&!R)o.red.push(f.t);A=a;R=r}return o}""")
        gap=lambda l:[y-x for x,y in zip(l,l[1:])];say=lambda l:f'{len(l)+1} times, {min(l):.1f} to {max(l):.1f} s apart'
        q=gap(r['flash']);ok('far flashes come every 8 to 25 s',len(q)>90 and min(q)>=7.9 and max(q)<=25.2,say(q))
        q=max(sum(1 for u in r['up'] if t<=u<t+1) for t in r['up']);ok('and never more than three in a second',q<=3,q)
        q=gap(r['flare']);ok('a flare every 40 to 70 s',len(q)>30 and min(q)>=39.9 and max(q)<=70.2,say(q));q=gap(r['red']);ok('the red light comes every 40 to 60 s',len(q)>35 and min(q)>=39.9 and max(q)<=60.2,say(q))
        q=r['heard'];ok('each flash is heard, 2 to 8 seconds later',len(q)>=len(r['flash']) and all(2<=s<=8 and -1<=e<=1 and 0<k<=1 for _,s,e,k in q),[len(q),len(r['up'])])
        # no text on the goggles
        for w,h in ((1280,720),(1440,900),(1920,1080)):
            size(g,w,h);g.evaluate("ui.show('menu');ui.turn('title');G.draw(.03);0");settle(g)
            x=g.evaluate("""()=>{const o=F.gog,a=o.geometry.attributes.position,v=F.cam.position.clone(),b=[9e9,9e9,-9e9,-9e9];for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(o.matrix).project(F.cam);const x=(v.x+1)/2*innerWidth,y=(1-v.y)/2*innerHeight;b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y)}return b}""")
            on=[t for t,a,c,d,e,*_ in g.evaluate(TEXTS) if a<x[2]+12 and a+d>x[0]-12 and c<x[3]+12 and c+e>x[1]-12];ok(f'the goggles are in the picture and no text is on them, {w}x{h}',not on and x[0]>0 and x[2]<w and x[3]<h,[on,[round(v) for v in x]])
        # everything that can happen, and another size: the shaders are the ones that were there from the beginning
        n=lambda:g.evaluate("[G.r.info.programs.length,G.r.info.memory.geometries,G.r.info.memory.textures]");size(g,1280,720);g.evaluate("G.draw(.03);G.draw(.03);0");a=n()
        g.evaluate("F.next={flash:0,flare:0,red:0};for(let i=0;i<4;i++)G.draw(1);0");c=n();size(g,1000,640);g.evaluate("for(let i=0;i<3;i++)G.draw(.05);0");d=n();size(g,1280,720);g.evaluate("for(let i=0;i<3;i++)G.draw(.05);0");e=n()
        ok('no shader is built and nothing is left behind while the page is open',a[0]==c[0]==d[0]==e[0] and e==a,[a,c,d,e])
        # a mission: gone, and not drawn. And back again
        r=g.evaluate("""()=>{let n=0,k=0;const w=F.draw.bind(F),t=F.tick.bind(F);F.draw=(...a)=>{n++;w(...a)};F.tick=d=>{k++;t(d)};const T=[F.A.texture,F.B.texture,F.name,F.grit].map(t=>G.r.properties.has(t));const at=F.t;G.start('free','five');for(let i=0;i<6;i++)G.frameStep(.033);
          const o={n,k,had:T,gone:[F.scene,F.still,F.A,F.B,F.u,F.name].every(x=>!x),clock:F.t===at,shown:G.state};G.toMenu();G.draw(.03);G.draw(.03);o.back=!!F.scene&&n===2;return o}""")
        ok('in a mission nothing of it is drawn or kept, and it is there again afterwards',r['n']==0 and r['k']==0 and r['gone'] and r['clock'] and r['shown']=='fly' and r['back'],r);b.close()
        # what a mission needs is made ready while the title stands (src/quiet.js): in bites, only when nobody touches anything, only what a mission
        # uses, and after that no shader is built any more
        # a program is known by its source: this one page makes nothing ready, and says which ones the missions themselves build
        SRC="(()=>{const P=WebGL2RenderingContext.prototype,s=P.shaderSource,a=P.attachShader,M=new Map(),N=new Map();P.shaderSource=function(x,t){M.set(x,t);return s.call(this,x,t)};P.attachShader=function(p,x){N.set(p,(N.get(p)||'')+M.get(x));return a.call(this,p,x)};window.sources=()=>[...new Set(G.r.info.programs.map(p=>N.get(p.program)))]})()"
        b,g=page(p,1280,720,init=SRC);used=set()
        for a in ("'free','five'","'tur'","'front'","'blokk'"): used|=set(g.evaluate(f"(()=>{{G.quiet.stop();G.start({a});for(let i=0;i<2;i++)G.frameStep(.033);const l=sources();G.toMenu();return l}})()"))
        b.close();b,g=page(p,1280,720,init=SRC)
        r=g.evaluate("""()=>{const R=G.r,q=G.quiet,keys=()=>new Set(R.info.programs.map(x=>x.cacheKey)),flags=()=>{G.scene.onBeforeRender(R,G.scene,G.cam);const l=[];G.scene.traverse(o=>l.push([o.visible,o.frustumCulled,o.layers.mask,o.count,o.parent&&o.parent.id].join()));return l.join('|')},o={};
          ui.show('menu');ui.turn('title');G.draw(.03);while(!G.world.veg.bared)G.world.veg.prep(R);
          const A=keys(),Z=new Set(sources()),F=flags(),step=()=>{const t=performance.now();q.step(ui);return performance.now()-t};step();o.early=!!q.job;
          q.at=-1e9;step();o.begun=!!q.job;dispatchEvent(new KeyboardEvent('keydown',{key:'x'}));const n=JSON.stringify([...keys()].length),w=q.job;let k=0;for(let i=0;i<20;i++){const f=w.next;w.next=(...a)=>(k++,f.apply(w,a));step();w.next=f}o.pressed=k;
          ui.turn('missions');q.at=-1e9;for(let i=0;i<5;i++)step();o.elsewhere=performance.now()-q.at<1000;ui.turn('title');q.was=document.activeElement;
          let worst=0,i=0;for(;i<4000&&!q.done;i++){q.at=-1e9;worst=Math.max(worst,step())}o.done=q.done;o.pictures=i;o.worst=Math.round(worst);o.same=flags()===F;
          const B=keys();o.made=B.size-A.size;o.src=sources().filter(x=>!Z.has(x));for(let j=0;j<6;j++)G.frameStep(.033);o.later=keys().size-B.size;
          return o}""");r['wasted']=len([x for x in r.pop('src') if x not in used])
        ok('nothing is made ready before the title has stood, nor when a key is pressed, nor on another page',not r['early'] and r['begun'] and r['pressed']==0 and r['elsewhere'],r)
        ok('then what a mission needs is there, in bites, and everything on the map is as it was',r['done'] and r['made']>=25 and r['wasted']==0 and r['same'] and r['pictures']>20,r)
        ok('no bite stops the menu for long, and no shader is built after it',r['worst']<200 and r['later']==0,r);b.close()
        # the next mission's own needs come first (prep() in campaign.js), never in the same picture as the rest, and in bites as well
        b,g=page(p,1280,720)
        r=g.evaluate("""()=>{const q=G.quiet,c=G.camp,V=G.world.veg,o={both:0,own:0,rest:0,worst:0};ui.show('menu');ui.turn('title');Object.defineProperty(c,'next',{get:()=>({id:'front'})});while(!V.bared)V.prep(G.r);q.step(ui,true);
          for(let i=0;i<4000&&!q.done;i++){q.at=-1e9;const j=q.job,t=performance.now(),b=c.prep(ui);let n=0;if(j){const f=j.next;j.next=(...a)=>(n++,f.apply(j,a));q.step(ui,b);j.next=f}else{q.step(ui,b);n=!!q.job}o.worst=Math.max(o.worst,b?performance.now()-t:0);if(b){o.own++;if(n)o.both++}else o.rest++}
          o.worst=Math.round(o.worst);o.over=!c.prep(ui);const n=G.r.info.programs.length;for(let i=0;i<5;i++)c.prep(ui);o.again=G.r.info.programs.length-n;G.start('front');G.frameStep(.033);o.state=G.state;return o}""")
        ok('The Front Line next: its mud first, then the rest, never both at once and nothing twice',r['own']>5 and r['rest']>20 and r['both']==0 and r['over'] and r['again']==0 and r['state']=='fly',r)
        ok('and no bite of that stops the menu for long either',r['worst']<200,r);b.close()
        # a mission in the middle of it: it stops, and the long shadows on the ground are the ones they would have been
        b,g=page(p,1280,720)
        r=g.evaluate("""()=>{const q=G.quiet,W=G.world,sum=()=>{let h=0;const L=W.lush;for(let i=3;i<L.length;i+=4)h=(h*31+L[i])|0;return h},all=()=>{W.shadeKey='';W.shadeMem.length=0;W.dirty=true;W.bake(G.r);return sum()},o={},go=()=>{q.was=document.activeElement;q.at=-1e9;q.step(ui)};
          ui.show('menu');ui.turn('title');o.once=all();W.shadeKey='';W.shadeMem.length=0;W.lush.fill(0);W.dirty=true;for(let i=0;i<4000&&!q.half;i++)go();o.half=q.half;while(q.half)go();o.bites=sum();
          W.shadeKey='';W.shadeMem.length=0;W.dirty=true;q.job=null;while(!q.half)go();G.start('free','five');o.stopped=q.done&&!q.job;G.frameStep(.033);o.whole=!W.dirty&&!!W.shadeKey;return o}""")
        ok('a mission stops it, and what was half done is done whole',r['half'] and r['once']==r['bites'] and r['once']!=0 and r['stopped'] and r['whole'],r);b.close()
        # the menu has a picture of its own, so nothing of the last mission may wait on the map: free flight afterwards is as on a fresh page.
        # The menu's own shaders go with field.close(), what is left then has been built for the map. The light is counted, not looked at. z of the sun in the lens and w of the mist are how much there is of them
        LOOK="""()=>{const W=G.world,n=v=>+v.toPrecision(5),a=v=>(Array.isArray(v)?v:v.toArray()).map(n).join(),o={fog:n(W.scene.fog.density),colour:a(W.scene.fog.color),sun:a(W.sun.color),strength:n(W.sun.intensity),from:a(W.sunDir),sky:a(W.hemi.color),high:n(W.hemi.intensity),ground:a(W.hemi.groundColor),exposure:n(W.exposure),sat:n(W.sat),wind:a(W.wind),turb:n(W.turb),murk:W.murk,mist:n(W.skyU.mist.value.w),tint:a(W.skyU.tint.value),lit:a(W.uni.uSd.value),mute:n(W.veg.mute?.value??W.veg.mute??0),dirty:W.dirty,id:W.weatherId,cam:G.cam.position.toArray().map(v=>v.toFixed(1)).join(),lights:G.scene.children.filter(c=>c.isLight&&c.visible).length};
          for(const k in W.skyB.u){const v=W.skyB.u[k].value;if(typeof v==='number')o['sky '+k]=n(v);else if(v&&v.toArray)o['sky '+k]=a(v)}let h=0;for(let i=3;i<W.lush.length;i+=4)h=(h*31+W.lush[i])|0;o.shade=h;return o}"""
        FREE="G.start('free','five');for(let i=0;i<3;i++)G.frameStep(.033);0"
        def fresh(*do):
            b,g=page(p,640,400);g.evaluate("ui.show('menu');G.draw(.03);0");r=[g.evaluate(x) for x in do];g.evaluate(FREE);v=g.evaluate(LOOK);b.close();return v,r
        FLY="(()=>{G.start('%s');for(let i=0;i<20;i++)G.frameStep(.033);const f=G.world.scene.fog.density;let k=0;const W=G.world,w=W.weather,d=W.bake;W.weather=function(...a){k++;return w.apply(this,a)};let m=0;W.bake=function(...a){if(this.dirty)m++;return d.apply(this,a)};const was=new Set(G.r.info.programs);%s;for(let i=0;i<5;i++)G.frameStep(.033);W.weather=w;W.bake=d;G.field.close();const made=G.r.info.programs.filter(q=>!was.has(q)).length;return {f,k,m,made,own:G.world.weatherId===G.set.weather}})()"
        SET="(()=>{ui.settings();const e=document.querySelector('[data-set=weather]');e.value='wind';e.dispatchEvent(new Event('input',{bubbles:true})); return G.set.weather})()"
        A,_=fresh()
        for m in ('nightdrive','bro'):
            B,(r,)=fresh(FLY%(m,'G.toMenu()'));d={k:(A[k],B[k]) for k in A if A[k]!=B[k]}
            ok(f'free flight after {m} is as on a fresh page, and the way to the menu draws no sky for it',not d and r['f']!=A['fog'] and r['own'] and r['k']==1 and r['m']==0 and r['made']==0,(d,r))
        # another weather chosen in Settings on the way, and a mission that is tried again and then left straight for another
        C,(w,)=fresh(SET);B,(r,w2)=fresh(FLY%('nightdrive','G.toMenu()'),SET);d={k:(C[k],B[k]) for k in C if C[k]!=B[k]};ok('  also with another weather chosen in Settings after it',w==w2=='wind' and not d and C['fog']!=A['fog'],d)
        B,(r,)=fresh(FLY%('nightdrive',"G.start('nightdrive');for(let i=0;i<5;i++)G.frameStep(.033)"));d={k:(A[k],B[k]) for k in A if A[k]!=B[k]};ok('  and when it is tried again and never goes by the menu',not d,d)
if __name__=='__main__':
    with sync_playwright() as p:
        for a in sys.argv[1:]:
            if a not in ('all','pics'): globals()[a](p)
    print('\nfaults:',bad);sys.exit(bad>0)
