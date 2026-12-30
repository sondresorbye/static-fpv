# Can the player meet Norwegian text or an em dash? python3 english.py [static] [live] [unseen]     exit code 1 if so
# static: every string and template literal in src/, the text in index.html and the spoken lines in lines.js, and em dashes in every file.
# live: builds the game into a temporary folder, visits every page, plays every mission and reads everything that comes on the page or on a
# canvas, also what is there for one step only. unseen: also lists the sentences in the source that the live run did not meet.
# A name inside the code that has to stay Norwegian goes in ALLOW, with the reason, when you have made sure that it never is shown.
import glob,html.parser,json,os,re,subprocess,sys,tempfile,time
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DASH='\u2014' # the em dash, never written as itself in this file
DASHES=re.compile(r'\\u\{?2014|&mdash;|&#8212;|&#x2014;',re.I)

# (literals, the files where they may stand, why the player never sees them)
ALLOW=[
 (('tur','daggry','kroner','blokk','tower','blood'),('src/campaign.js','src/blocks.js','src/nine.js','src/story/*.js'),'mission ids. Saved games use them, the menu shows LIST[].name'),
 (('jordet','kvern','brannen','tallet'),('src/story/tur.js','src/story/pursuit.js','src/story/clipplan.js'),'ids of the parts of a story, saved at a checkpoint. The menu shows name, and a part without a name has no checkpoint'),
 (('lytteposten','royken','krateret','lettingen','siste','opprop'),('src/story/daggry.js','src/story/dawn.js','src/story/post.js','src/story/gun.js','src/story/chase.js','src/story/dawnplan.js'),'the same'),
 (('kart',),('src/story/block9.js',),'id of the caretaker in Block 9, on the screen he is The caretaker'),
 (('./story/tur.js','./story/daggry.js','./story/canopy.js'),('src/campaign.js',),'file names'),
(('./daggry.js',),('src/story/dawn.js','src/story/post.js','src/story/gun.js','src/story/chase.js','src/story/dawnplan.js'),'file name'),
 (('frontlinje.','frontlinje.got','frontlinje.set','frontlinje.service','frontlinje.camp'),('src/input.js','src/career.js','src/service.js','src/rec/*.js'),'localStorage keys, from before the game was in English'),
 (('FRONTLINJE-TJENESTE-1',),('src/career.js',),'first line of service records that were saved to a file by the Norwegian version. New files get HEAD'),
 (('(USB direkte)',),('src/input.js',),'part of the localStorage key of a calibration that was saved by the Norwegian version'),
 (('Kalibrert',),('src/input.js',),'cal.name, saved with the calibration and shown nowhere'),
]

# Data in quotes that is not text, and is taken out before the check:
IMAGE=re.compile(r'data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+') # pictures and sounds written as addresses (src/cards.js)
def kerning(f,t): return f=='src/brand.js' and len(t)>900 and not re.search(r'\s',t) # KERN, made by brand/tool: one letter for each pair of letters

# ---- what is Norwegian ----
# Words that are not English words too. Most of them stood in the Norwegian version of this game.
WORDS=set('''
akkurat aldri alene alle allerede alltid ammunisjon ammunisjonslager ammunisjonslagre angrep angrepet angrepsflyger annet antall antenne arbeid armer artilleri atten automatisk avbrutt avbryt avslutt avstand bak
bakfra bakke bakken bakover baksiden balanse balansert basen batteri batteriet bedre begge begynnelsen begynner bekreftet bensinstasjonen ber betongbygg betongbygget betongskjelett beveg bevegelse beveger bil bildet
bilen bilene biler ble bli blinkene blir blitt boligblokker bombekaster bombekastere bombekasteren bommet bordet bort borte brann brannen bremse broen bruk bruker brukt bryt bryter bryteren bulket bussen butikken
butikkene byen bygger bygget bygning bygninger bytt bytte byttet daggry dekning dekningen delen deler denne dere deres deretter derfor dette direkte disarmer disarmet droneenheten dronen dronene droner dronesverm du
dukker egen eget egne eksplosjon ekte eldre eller elleve endret ene enn erfaren erfaring etappe etasje etter fabrikken fabrikkhallen fagleder falle faller falt farge farvel feil feltkanon feltkanonen feltkanoner fem
femte femten femti ferdig fiende fienden fiendens fiender fikk filen finn fjerde fjern fjorten flere flest flyger flyging flymodus flyr flytid flytt foran forbi forbundet fordi forfra formler forrige forsvar
forsyningene forsyninger forsyningsbil forsyningsbilen forsyningsbilene forsyningsbiler fortsatt fortsett fortsetter fra frem fremdeles fremme fremover fremste friflyging fronten frontlinje frontlinjen fryser fugl
fugler fullskjerm funnet fylle fyller galt gamle gammel gangen ganger garasje gass gassen gikk gir gjelder gjemmer gjennom gjenta gjerne gjort gli gode godt grafikk granat granatdrone granatdroner granater grav
grensene gruppa gruppe gruppen grupper gryning gulv halv halvparten halvtime han har hardt hastighet hel hele helt heng hennes hent henter het himmel hjelp hjelpe hjelper hjem hjemme hodene holde holdt hopp
hovedangrep hovedangrepet hovedoppdraget hovedstyrken hovedveien hulladning hus huset hva hvem hver hverandre hvert hvil hvilke hvilken hvis hvor hvordan hvorfor idet igjen ikke ild imellom infanteri infanteriet
ingen ingenmannsland ingenting inne inneholder innenfor innstillingene innstillinger intet ja jakter jeg jegerdrone jegerdronen jevn jordene jordet jordflekk kabelen kaffe kalibrer kalibrering kalibreringen
kalibrert kall kalle kaller kamera kameraet kameravinkel kameravinkelen kamikazedroner kampen kan kanonen kanskje kapasitet kartet kasse kjelleren klar klare klarer klart klikk knappen knapper koble kobling kom
kommando komme kommer kontakten kontoret konvoien kopier kopiert kort kortere kraft kraftig krasjer krasjet krateret kraterfeltet krok kronene kulturhuset kveld kvern kvikk kvikkere ladeplass lader ladet lagene
lageret laget lagleder lagre lagres lagret lande landsbyen landsbykanten langs langt lar lastebil lastebilen lastebilene lastebiler lasten lavere lavt ledelsen ledig legger lende lenger lengre lengste leser lettere
lettingen levende ligger linja linje linjen liten litt lufta luften luftmotstand luftvernet lukk lukket lyd lyden lysere lyssterkt lytteposten maks mange mangler mann mannskapet maskin mekanikeren melder mellom
mellomrom meny menyen mer merke merker merket mest meste meterne middels midt midten midtpunkt midtpunktet mindre minst minutt minutter mislykket missil missiler missilet missillag missilvarsel mistet morgen
morgenen motangrep motoren motorene motorer motorlyd motorsykkel motorsykkelspor motorsykler museknapp musikk mye natt navneopprop nede nederste nedlastingsmappen nedover nedskyting nei neste nestkommanderende
nestleder nettleser nettleserdata nettleseren nitten nitti noe noen nok nord nordover nordsiden nordvest nye nytt nytte og oliven om omkrets omtrent operasjon operasjonsleder opp oppdiktet oppdrag oppdraget
oppdragsrapport oppe oppgave opprop oransje orre oss ovenfra overs overskyet panser panservern panservernlag panservogn panservogna panservognen panservogner pansrede parleder peker personer personlig pickupen pilen
piltastene poeng poengene portene posisjoner presisjon presisjonsflyger presisjonsflyging presset propell propellfarge prosjektiler puster pusterom radarvarsel radioen radiokalibrering radiostemme rakett raketter
rammen rask raskere realistisk regn reiret rekkevidde rekord rekrutt reparer reserveflyger resultat resultater rett retter riktig riste rolig rolige roligere rommet royken ruinbyen ruinene rull rullstikken runde
runden runder rundetid rundt rustjern rydd rydder ryddet rykker rykket salven samler samme samtidig sanitet satt satte scenen seg seier sekkene seks seksten seksti sekund sekunder selve sendt senere senter ser
setter settes sidene sideveis sier signalet signalstyrke signaltap sikrer sikret sikt sikte sikter simulatoren sirkler sist siste sjef sjefsflyger sjekk sjekkpunkt sjette sju skadet skal skarp skarpskytter skifter
skiltet skjelver skjulestedene skjulesteder skjult skog skogen skogkanten skolen skramme skritt skriv skriver skrur skudd skutt skylder skyt skyte skyter skyting skyts skytter skyttergrav skyttergraven
skyttergravene skyv skyvkraft slapp slett slette sletter slik slipp slippe slippet slitt sluppet sluttet smalere smellen snakke snart snitt snu snur sola soldat soldaten soldater soloppgang som sommer sotet sover
spenning sperret spiller spilleren spillet spist sporlysene sprengladningen sprengstoff standardoppsett standardoppsettet stanset starte startet startsted sted steder steg stemmer sterk sterkere sterkt stigning
stikke stikkene stille stillheten stillingen stillingene stilt stopp stoppede stoppes stoppet stormen straks streifet stridsvogn stridsvogna stridsvognen stridsvogner stund stygg stykker styrer styring svak svakere
svakt svar svare svarer svarte sving svinge svinger sykehuset sykehuskorridoren synsfelt synsfeltet sytten sytti takk takker tallene tallet talt tankene tapere tapt tapte tastatur tastaturet tatt tekst teksten tenn
tennes terne terreng terrengbil terrengbilen terrengbiler terrenget tid tiden tilbake tilkoblet tjeneste tjenesten tjue tolv tommeren tomt toppen toppfart torghuset totalt traff tredje treff treffe treffer
treffprosent treffsikkerhet tregere trekker trenger trerekka tretoppene tretten tretti troppsleder truffet trygt trykk tunet tur turene tyngre typiske ubegrenset underveis unna unnskyld urolig utbombede uten utenfor
utenfra utstyr valg valgfritt valgt vanlig vannet varsel ved vegg veggen vegger vei veien veileder veisperringen vekt velg velger vennlig venstre ventes ventet verksted verkstedet versjon viadukten videosenderen
videre vidvinkel vil vind vindu vinduer vinner vinter virker virkning viser visningen vrak vunnet yngste én
'''.split())
# These are English words as well, or parts of code: two different ones in one text are needed
WEAK=set('av bak ble de dem den der det din du er et ett for fra gi han har hun i inn kan lag med men min mot ned nett om opp seg siden skal som stor store ta tar til vent vest vi vil'.split())-{'for','i','de','min','men'}
SHAPE=re.compile(r'^(hv|kj|skj|gj|hj|bj|tj|sj)[a-z]|(sjon|sjonen|sjoner|heten|elig|elige|eligere|ninger|ningen|ningene|skapet|stedet|stedene)$|(?<!oo)kk')
NOT_SHAPE={'trekker','trekking'}
WORD=re.compile(r'[^\W\d_]+')
def norwegian(t):
    """[(position, word)] of the Norwegian words in a text"""
    a=[(m.start(),m.group().lower()) for m in WORD.finditer(t)]
    hit=[(p,w) for p,w in a if w in WORDS or re.search('[\u00e6\u00f8\u00e5]',w) or SHAPE.search(w) and w not in NOT_SHAPE]
    weak=[(p,w) for p,w in a if w in WEAK]
    return hit or (weak if len({w for _,w in weak})>1 else [])
def faults(t): return norwegian(t)+[(m.start(),'em dash') for m in re.finditer(DASH,t)]

# ---- JavaScript: all strings and all pieces of template literals, without comments and regular expressions ----
BEFORE_REGEX={'return','typeof','case','in','of','delete','void','throw','new','else','do','yield','await','instanceof'}
NAME=re.compile(r'[A-Za-z_$\u0080-\uffff][\w$]*|\d[\w.]*')
def plain(s):
    """what a literal says, with as many line breaks as in the source"""
    def one(m):
        c=m.group(1)
        if c[0] in 'ux' and len(c)>1: return chr(int(c[1:].strip('{}'),16))
        return {'n':' ','t':' ','r':' '}.get(c,c)
    return re.sub(r'\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])',one,s)
def literals(s):
    """[(line, text)]. Gives up with ValueError on something it does not understand, so that nothing is left out in silence."""
    out=[];i=0;n=len(s);stack=[];prev='';line=lambda k:s.count('\n',0,k)+1
    def piece(i): # of a template, from i to ` or ${
        j=i
        while s[j]!='`' and s[j:j+2]!='${': j+=2 if s[j]=='\\' else 1
        out.append((line(i),plain(s[i:j])));return (j+1,'x') if s[j]=='`' else (stack.append('$') or j+2,'(')
    try:
        while i<n:
            c=s[i]
            if c.isspace(): i+=1
            elif s.startswith('//',i): i=s.find('\n',i)%(n+1)
            elif s.startswith('/*',i): i=s.index('*/',i)+2
            elif c in '\'"':
                j=i+1
                while s[j]!=c:
                    if s[j]=='\n': raise ValueError('a string without an end')
                    j+=2 if s[j]=='\\' else 1
                out.append((line(i),plain(s[i+1:j])));i=j+1;prev='x'
            elif c=='`': i,prev=piece(i+1)
            elif c=='}' and stack[-1]=='$': stack.pop();i,prev=piece(i+1)
            elif c=='/' and (prev=='' or prev in BEFORE_REGEX or prev in '(,=:[!&|?{};+-*%<>~^'):
                j=i+1;group=False
                while group or s[j]!='/':
                    if s[j]=='\n': raise ValueError('a regular expression without an end')
                    group={'[':True,']':False}.get(s[j],group);j+=2 if s[j]=='\\' else 1
                i=j+1;prev='x'
                while i<n and s[i].isalpha(): i+=1
            elif m:=NAME.match(s,i): prev='x' if prev=='.' else m.group();i=m.end()
            else:
                if c=='{': stack.append(c)
                if c=='}': stack.pop()
                prev=c;i+=1
        if stack: raise ValueError('a brace without an end')
    except (IndexError,ValueError) as e: raise ValueError(f'line {line(min(i,n))}: {e}')
    return out

# ---- HTML ----
ATTR=('title','aria-label','aria-description','aria-valuetext','aria-roledescription','placeholder','alt','label','content','download')
class Page(html.parser.HTMLParser):
    def __init__(self): super().__init__();self.out=[];self.tag='';self.lang=None
    def handle_starttag(self,tag,at):
        self.tag=tag;at=dict(at)
        if tag=='html': self.lang=at.get('lang')
        for k in ATTR+(('value',) if tag=='input' and at.get('type') in ('button','submit','reset') else ()):
            if at.get(k): self.out.append((self.getpos()[0],at[k]))
    def handle_endtag(self,tag): self.tag=''
    def handle_data(self,t):
        if self.tag=='script': return
        if self.tag=='style': # only what the style sheet writes on the page
            for m in re.finditer(r'content:\s*(["\'])(.*?)\1',t): self.out.append((self.getpos()[0]+t.count('\n',0,m.start()),m.group(2)))
        elif t.strip(): self.out.append((self.getpos()[0],t))

# ---- the report ----
BAD=[0]
def ok(what,good,more=''):
    if not good: BAD[0]+=1
    print(('OK    ' if good else 'FAIL  ')+what,more,flush=True)
def show(t,p=0,n=46): return repr(' '.join((('...' if p>n else '')+t[max(0,p-n):p+n]+('...' if len(t)>p+n else '')).replace(DASH,'<em dash>').split()))
def sources():
    """{file: [(line, text)]} for everything in src/ that is code or page"""
    out={}
    for f in sorted(glob.glob(ROOT+'/src/**/*.js',recursive=True)):
        n=os.path.relpath(f,ROOT)
        try: out[n]=[(k,IMAGE.sub('data:',t)) for k,t in literals(open(f,encoding='utf8').read()) if not kerning(n,t)]
        except ValueError as e: out[n]=[];ok(n,False,'cannot be read, '+str(e))
    p=Page();p.feed(open(ROOT+'/src/index.html',encoding='utf8').read());out['src/index.html']=p.out;PAGE.append(p)
    return out
PAGE=[]
CATALOGUE='''import {LINES,SPEAKERS} from './src/lines.js';const o=[];for(const l of Object.values(LINES)){o.push([l.id,l.text]);if(l.say)o.push([l.id+' (say)',l.say])}
for(const [k,s] of Object.entries(SPEAKERS))o.push(['speaker '+k,s.name],['speaker '+k,s.role]);console.log(JSON.stringify([o,Object.keys(LINES)]))'''
def catalogue(): return json.loads(subprocess.run(['node','--input-type=module','-e',CATALOGUE],cwd=ROOT,capture_output=True,text=True,check=True).stdout)

def ignored(files):
    """the files that git leaves out, such as the log of the voice tool"""
    try: return set(subprocess.run(['git','check-ignore','--stdin'],cwd=ROOT,input='\n'.join(files),capture_output=True,text=True).stdout.splitlines())
    except FileNotFoundError: return set() # no git: everything is read
def static(SRC):
    from fnmatch import fnmatch
    print('-- static');used=set();n=0;bad0=BAD[0]
    for f,L in SRC.items():
        for line,t in L:
            n+=1;hit=faults(t)
            for a,(lit,files,_) in enumerate(ALLOW):
                if t in lit and any(fnmatch(f,q) for q in files): used.add((a,t));hit=[]
            for p,w in hit: ok(f'{f}:{line+t.count(chr(10),0,p)}',False,f'[{w}] {show(t,p)}')
    ok('strings, templates and page text in src/',BAD[0]==bad0,f'{n} texts in {len(SRC)} files')
    for a,(lit,files,_) in enumerate(ALLOW):
        for t in lit:
            if (a,t) not in used: print('NOTE  no longer needed in ALLOW:',t)
    ok('<html lang="en">',(PAGE[0].lang or '').startswith('en'),PAGE[0].lang or 'missing')
    bad0=BAD[0];C,_=catalogue()
    for i,t in C:
        for p,w in faults(t): ok('src/lines.js, line '+i,False,f'[{w}] {show(t,p)}')
    ok('the spoken lines, text and say',BAD[0]==bad0,f'{len(C)} texts')
    bad0=BAD[0];n=0
    FILES=sorted({*(f for d in ('src','test','voice','docs') for f in glob.glob(f'{ROOT}/{d}/**/*',recursive=True)),*glob.glob(ROOT+'/*.md'),*glob.glob(ROOT+'/*.mjs')});SKIP=ignored(FILES)
    for f in FILES:
        if os.path.isdir(f) or f in SKIP or '__pycache__' in f: continue
        try: t=open(f,encoding='utf8').read()
        except UnicodeDecodeError: continue # a sound file
        n+=1;r=os.path.relpath(f,ROOT)
        for k,l in enumerate(t.split('\n'),1):
            for m in re.finditer(DASH,l): ok(f'{r}:{k}',False,'[em dash] '+show(l,m.start()))
            if r.startswith('src'):
                for m in DASHES.finditer(l): ok(f'{r}:{k}',False,'[em dash, escaped] '+show(l,m.start()))
    ok('no em dash in src, test, voice, docs and *.md',BAD[0]==bad0,f'{n} files')

# ---- live ----
# Reads along from before the game starts. Changes of the page are kept by the observer, also those that are gone again in the same step.
HOOK=r"""
(()=>{const S=window.SEEN=new Map(),AT=%s,L=/\p{L}/u;window.STAGE='start';window.ERR=[];addEventListener('error',e=>ERR.push(STAGE+': '+e.message));
 const add=window.note_=(how,where,t)=>{t=String(t??'');if(!L.test(t))return;const k=how+t.replace(/\d+/g,'0');if(!S.has(k))S.set(k,{how,t:t.slice(0,4000),where:where(),stage:STAGE})};
 const path=e=>{const o=[];for(;e&&e.tagName;e=e.parentElement){o.unshift(e.tagName.toLowerCase()+(e.id?'#'+e.id:e.classList.length?'.'+e.classList[0]:''));if(e.id)break}return o.join('>')||'(taken out)'};
 const P=CanvasRenderingContext2D.prototype;for(const f of ['fillText','strokeText']){const o=P[f];P[f]=function(s,...a){const c=this.canvas;add('canvas',()=>'canvas'+(c.id?'#'+c.id:' '+c.width+'x'+c.height),s);return o.call(this,s,...a)}}
 for(const f of ['alert','confirm','prompt'])window[f]=s=>{add('dialog',()=>f,s);return null};
 const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download)add('file name',()=>'download',this.download);else click.call(this)};
 const text=(n,where)=>{const p=n.parentElement;if(!(p&&/^(SCRIPT|STYLE)$/.test(p.tagName)))add('text',()=>path(p||where),n.data)};
 const elem=(e)=>{if(/^(SCRIPT|STYLE)$/.test(e.tagName))return;for(const a of AT)if(e.hasAttribute(a))add(a,()=>path(e),e.getAttribute(a));if(e.tagName==='TEXTAREA')add('value',()=>path(e),e.value.split('\n')[0]);
  else if(e.tagName==='INPUT'&&!/^(range|number|file|checkbox|radio|hidden)$/.test(e.type))add('value',()=>path(e),e.value)};
 const walk=(n,where)=>{if(n.nodeType===3)return text(n,where);if(n.nodeType!==1&&n.nodeType!==9)return;const w=document.createTreeWalker(n,5);for(let c=w.currentNode;c;c=w.nextNode())c.nodeType===3?text(c,where):c.nodeType===1&&elem(c)};
 const got=l=>{for(const m of l){if(m.type==='childList')for(const n of m.addedNodes)walk(n,m.target);else if(m.type==='characterData'){text({data:m.oldValue,parentElement:m.target.parentElement||m.target},m.target);text(m.target,m.target)}else{add(m.attributeName,()=>path(m.target),m.oldValue);elem(m.target)}}};
 const O=new MutationObserver(got);O.observe(document,{childList:true,subtree:true,characterData:true,characterDataOldValue:true,attributes:true,attributeOldValue:true,attributeFilter:AT});
 window.catchUp=()=>got(O.takeRecords());
 window.scan=()=>{catchUp();walk(document);add('document.title',()=>'head',document.title)}})();
"""%json.dumps(ATTR)
STORIES=['tur','daggry','kroner','blokk','tower','blind','wire','bro','ship','train','lastbus','blood','nightdrive','snow']
DRIVE=f'window.STORIES={STORIES};'+r"""
G.snd.start=()=>{};G.post.render=()=>{};G.r.render=()=>{}; // the canvases are drawn as usual, the 3D picture is not needed
window.$=s=>document.querySelector(s);window.$$=s=>[...document.querySelectorAll(s)];window.FN=0;window.CRASH=[]; // CRASH: the game itself stopped in flight. No fault of the language, so it is told and the tour goes on
// the page after a mission is opened by the tour itself, at once
if(!window.later_){window.later_=setTimeout;window.setTimeout=(f,...a)=>/debrief/.test(f)?0:later_(f,...a)}
window.stage=(s)=>{scan();STAGE=s};
window.paint=()=>{G.osd.k=0;G.nav.k=0;G.ops.hud.was='';G.draw(.06)};
window.step=(n=1)=>{for(let i=0;i<n&&G.state==='fly';i++){G.input.poll();try{G.fly(1/60)}catch(e){CRASH.push(e.message);if(G.state==='fly')G.end(true,'');return}FN++;if(FN%8===0)paint();if(FN%12===0){ui.ht=0;ui.tick(.02)}if(FN%60===0)catchUp()}};
window.stick=(r=0,p=0,y=0,t=0,arm=1)=>{P.axes=[r,p,t*2-1,y,arm,0,0,0]};
window.enemies=()=>[...G.units.vehicles.filter(v=>v.alive&&!v.own&&!v.old),...G.units.men.filter(m=>m.alive&&!m.own&&!m.gone)];
// puts the drone on a target, by turns a vehicle and a man, and lets it go off
window.strike=(k,off=0)=>{if(G.q.dead||G.lost||G.ops.launch.hold)return;const V=G.units.vehicles.filter(v=>v.alive&&!v.own&&!v.old),M=G.units.men.filter(m=>m.alive&&!m.own&&!m.gone),t=(k%2?V[0]||M[0]:M[0]||V[0]);G.ops.launch.guard=0;
 if(t){G.q.p=[t.x+off,t.y+(t.hull?t.d.size[1]*.6:1),t.z];G.q.v=[0,0,-9]}G.loadLive=true;G.lose('crash',t&&t.hull&&!off?{u:t,h:9}:null)};
// every line that only shows in a certain condition, one after another
window.conditions=()=>{const T=G.threats,A=T.air,q=G.q,L=G.link,I=G.input,shot=()=>{for(const t of [.1,.5]){const o=G.t;G.t=Math.floor(o)+t;paint();G.t=o}ui.ht=0;ui.tick(.02);catchUp()};
 const w=(o,k,v)=>{const d=Object.getOwnPropertyDescriptor(o,k);Object.defineProperty(o,k,{value:v,configurable:true,writable:true});try{shot()}catch(e){ERR.push('condition '+k+': '+e.message)}d?Object.defineProperty(o,k,d):delete o[k]};
 if(G.state!=='fly'||q.dead)return 0;q.armed=true;shot();const bat=q.vbat;for(const v of [3.5,3.3]){q.vbat=v*q.f.cells;shot()}q.vbat=bat;w(L,'failsafe',true);w(L,'jam',9);w(L,'jam',0);w(L,'c',.2);
 w(G,'loadLive',true);w(G,'loadLive',false);q.armed=false;w(G,'low',true);w(G,'low',false);w(G,'wantArm',false);q.armed=true;for(const h of ['arm','gas'])w(G.ops.launch,'hold',h);
 w(G,'high',1);w(G,'high',3);w(A,'lock',{s:{u:{},x:q.p[0]+9,y:q.p[1],z:q.p[2]-60},t:0,T:2,beep:0,blind:0});w(A,'m',{p:[q.p[0]+30,q.p[1]+8,q.p[2]-60],v:[-8,0,20],a:[0,0,0],t:1,guided:true,blind:0,look:1,puff:0,min:1e9,beep:1,d:68});
 w(A,'h',{s:'chase',d:44,p:[q.p[0]-14,q.p[1]+4,q.p[2]-34],v:[0,0,0]});
 const E=enemies()[0]||{x:0,z:0};for(const k of ['fire','hit'])try{T.mark(k,E,9)}catch{}shot();
 if(G.bomb.on){w(G.bomb,'ring',.5);w(G.bomb,'n',0);w(G.bomb,'n',2);const h=T.hits;T.hits=9;shot();T.hits=h}
 const S=G.ops.support;if(G.ops.fast&&!G.m.story){S.stock={watch:2,swarm:1,arty:1};shot();S.watch();shot();S.stock.swarm=1;S.swarm();shot();S.stock.arty=1;G.cam.rotateX(-.6);G.cam.updateMatrixWorld();const c=G.cam.position,e=G.cam.matrixWorld.elements,l=Math.hypot(e[8],e[10])||1;for(const m of [20,35,60,100,170]){const at={x:c.x-e[8]/l*m,z:c.z-e[10]/l*m};for(const ok of [true,false])w(S,'aim',{...at,ok,sw:0,t:0});w(S,'salvo',{...at,t:3,n:0})}S.arty({x:q.p[0],z:q.p[2]-60,ok:true});shot();for(let i=0;i<4;i++)step(60)}
 return 1};
window.lossesOf=(id,frame)=>{for(const why of ['crash','tree','shot','link','reset','batt']){for(const live of [false,true]){G.start(id,frame);step(40);if(G.state!=='fly')continue;G.ops.launch.guard=0;G.ops.launch.hold='';G.loadLive=live;G.lose(why);paint();step(130)}}};
// everything that can stand in a report
window.earn=()=>{for(const k of ['first','two','three','four','long','inside','dug','fast','late','back'])try{G.ops.bonus(k)}catch{}for(const [e,o] of [['ownkill',{n:2}],['nearmiss',{kind:'bullet',d:1}],['dodged',{kind:'missile'}],['home',{}]])G.bus.emit(e,o)};
window.finish=(win)=>{if(G.state==='fly'){earn();if(!win&&G.trucks){G.trucks.forEach(t=>(t.arrived=true));step(4)}if(!win&&G.front){G.front.lostT=99;for(let i=0;i<3;i++)G.front.F.f[i]=-1;step(3)}}if(G.state==='fly'){if(G.m.limit&&!win){G.t=G.m.limit+200;step(200)}else if(G.m.drones<99&&!win&&!G.m.story&&!G.front){G.left=0;G.q.dead||G.lose('crash');step(500)}}if(G.state==='fly')G.end(win,'')};
0"""

def live(SRC,unseen):
    print('-- live');tmp=tempfile.TemporaryDirectory();env={**os.environ,'OUT':tmp.name};run=lambda **e:subprocess.run(['node','build.mjs'],cwd=ROOT,env={**os.environ,**e},check=True,capture_output=True)
    if not glob.glob(ROOT+'/dist/*.html'): run() # lib.py wants one there
    run(OUT=tmp.name)
    os.chdir(ROOT+'/test');import lib
    lib.URL='file://'+glob.glob(tmp.name+'/*.html')[0]
    MOCK=open('radio.py',encoding='utf8').read().split('MOCK="""',1)[1].split('"""',1)[0]
    IDS=catalogue()[1];seen={};told=0
    with lib.sync_playwright() as p:
        b,g=lib.page(p,960,540,init=HOOK+MOCK);g.evaluate(DRIVE)
        def stage(name,js,arg=None,least=1):
            """one part of the tour. least: so many texts that were not met before, or the part did not do what it should"""
            nonlocal told
            t0=time.time();g.evaluate("s=>stage(s)",name)
            try: g.evaluate(js,arg)
            except Exception as e: ok('live, '+name,False,'stopped: '+str(e).split('\n')[0][:300])
            g.wait_for_timeout(20);new=g.evaluate("()=>{scan();const o=[];for(const [k,v] of SEEN)if(!v.sent){v.sent=1;o.push(v)}return [o,ERR.splice(0),document.documentElement.lang,window.CRASH?CRASH.splice(0):[]]}")
            bad0=BAD[0]
            for v in new[0]:
                for q,w in faults(v['t']): ok(f"live, {v['stage']}: {v['how']} in {v['where']}",False,f"[{w}] {show(v['t'],q)}  from {origin(SRC,w)}")
                seen[v['t']]=v
            for e in new[1]: ok('live, '+name,False,'script error: '+e)
            for e in new[3]: print(f'NOTE  live, {name}: the game stopped with a script error in flight: {e}')
            if not (new[2] or '').startswith('en'): ok('live, '+name,False,'<html lang> is '+repr(new[2]))
            if len(new[0])<least: ok('live, '+name,False,f'only {len(new[0])} new texts, the tour does not reach this part any more')
            if BAD[0]==bad0: ok('live, '+name,True,f'{len(new[0])} new texts, {time.time()-t0:.0f} s')
        pages(stage,g)
        flights(stage,g,IDS)
        g.evaluate("()=>{STAGE='closing'}");b.close()
    kinds={}
    for v in seen.values(): kinds[v['how']]=kinds.get(v['how'],0)+1
    ok('live: text on the page and on canvas',kinds.get('text',0)>400 and kinds.get('canvas',0)>100,', '.join(f'{n} {k}' for k,n in sorted(kinds.items())))
    # how much of the source was met: sentences and labels with a space, without digits and markup
    key=lambda t:re.sub(r'[\W\d_]+',' ',re.sub(r'<[^>]*>|&\w+;',' ',t)).strip().lower();ALL=' | '.join(key(t) for t in seen);want={}
    for f,L in SRC.items():
        if f=='src/lines.js': continue
        for line,t in L:
            k=key(t)
            if re.search(r'^[^#.{]*[A-Za-z]{2,} [a-zA-Z]',t.strip()) and not re.search(r'[;{}=]|\b(px|rem|solid|rgba?|vec\d|sans-serif|monospace|uniform|varying|button|label)\b|#include',t) and len(k.split())>1: want.setdefault(k,(f,line,t))
    miss=[v for k,v in want.items() if k not in ALL];print(f'NOTE  the live run met {len(want)-len(miss)} of {len(want)} phrases in the source, the others are only read by the static part'+('' if unseen else ' (list them: unseen)'))
    if unseen:
        for f,line,t in miss: print(f'      {f}:{line}',show(t,0,90))

def origin(SRC,w):
    """where in the source a word can come from"""
    r=re.compile(re.escape(DASH if w=='em dash' else w),re.I);l=[f'{f}:{line+t.count(chr(10),0,m.start())}' for f,L in SRC.items() for line,t in L if (m:=r.search(t))]
    return ', '.join(l[:4])+(f' and {len(l)-4} more' if len(l)>4 else '') or 'no literal with this word, so it is put together or comes from the browser'

def pages(stage,g):
    stage('menu',"()=>{ui.show('menu');$$('details').forEach(d=>d.open=true);catchUp();const o=$('#c-open');o&&o.click();ui.show('menu')}")
    stage('every page',"()=>{for(const p of $$('.panel'))if(p.id!=='wizard'&&p.id!=='debrief'&&p.id!=='pause'){ui.show(p.id);ui.tick(.3);paint();scan()}}")
    stage('settings',"""()=>{ui.show('settings');for(const e of $$('[data-set]')){const v=e.value,s=e.options?[...e.options].map(o=>o.value):[e.min,e.max];if(e.dataset.set==='weather')continue;for(const x of [...s,v]){e.value=x;e.oninput();catchUp()}}
      for(const f of ['five','seven'])for(const t of ['betaflight','actual']){const a=$('#s-rframe'),b=$('#s-rtype');a.value=f;a.onchange({target:a});b.value=t;b.onchange({target:b});catchUp()}}""")
    stage('briefings',"""()=>{const T=G.set.tempo;for(const id in MISSIONS)for(const tempo of ['high','real'])for(const alt of ['','bomber']){G.set.tempo=tempo;localStorage.setItem('frontlinje.alt',JSON.stringify(alt));ui.brief(id);catchUp();const n=$$('#b-level button').length;for(let i=0;i<n;i++){$$('#b-level button')[i].click();catchUp()}if(n>1)$$('#b-level button')[1].click()}
      G.set.tempo=T;localStorage.removeItem('frontlinje.alt')}""",least=40)
    # the front starts from a random plan, and its text follows it
    stage('the front, different plans',"()=>{for(let i=0;i<14;i++){G.start('front');catchUp();G.toMenu();ui.brief('front');catchUp()}G.toMenu()}")
    stage('checkpoints in the menu',"""()=>{const D=G.camp.mem.d,keep=JSON.stringify(D);for(const id of STORIES){G.start(id);const B=G.story.def.beats.map(b=>b.id);G.toMenu();for(const beat of B)for(const done of [{},{tur:{n:1,t:200}},{tur:{n:1,t:200},daggry:{n:1,t:400}}]){D.done=done;D.at={id,beat,m:{}};D.open=false;ui.show('menu');catchUp();ui.brief(id);catchUp()}D.at=null;ui.show('menu');catchUp()}Object.assign(D,JSON.parse(keep));ui.show('menu')}""")
    stage('service record, new',"()=>{G.career.wipe();ui.show('menu');ui.show('service')}",least=0)
    SHOP="""()=>{ui.show('shop');const T=$$('#sh-t button').length;for(let i=0;i<T;i++){$$('#sh-t button')[i].click();for(let k=0,n=$$('#sh-o .op button').length;k<n;k++){const b=$$('#sh-o .op button')[k];b.onmouseenter();catchUp();b.onmouseleave()}catchUp()}
      for(let k=0,n=$$('#sh-o .op button').length;k<n;k+=3)$$('#sh-o .op button')[k].click();G.pages.open(null,'strike','front');catchUp();$('#sh-std').click();paint()}"""
    stage('workshop, everything locked',SHOP,least=10)
    stage('every level',"()=>{const r=G.career.r;for(let x=0;x<13000;x+=x<3000?35:300){r.xp=x;ui.show('menu');ui.show('service');catchUp()}}",least=20)
    stage('workshop, everything unlocked',"()=>{Object.assign(G.career.r,{xp:20000,inside:9,home:6,won:14,laps:2,longest:1100,missions:19,sec:7400,dist:151000,sent:120,lost:100,attacks:96,hits:71,men:148,lap:38.4,requests:4,dodged:33});G.career.r.kinds=Object.fromEntries(['tank','ifv','truck','jammer','uaz','gun','crates','nest','flatbed','lorry','mortar'].map(k=>[k,4]));G.career.r.per={kroner:{n:3,w:2},daggry:{n:1,w:1}};("+SHOP+")()}",least=10)
    stage('service record, full',"()=>{for(const id in MISSIONS)localStorage.setItem('frontlinje.best.'+id,1234);ui.show('menu');ui.show('service');const t=G.career.pack();$('#sv-out').click();catchUp();$('#sv-txt').click();scan();G.pages.offer('nothing');catchUp();G.pages.offer(t);catchUp();$('#s-copy').click()}",least=10)
    g.wait_for_timeout(100)
    stage('radio and calibration',"""async()=>{const I=G.input,k=(n,dt=1/60)=>{for(let i=0;i<n;i++){G.input.poll();ui.tick(dt)}};G.toMenu();ui.show('radio');P.on=true;stick();k(4,.3);for(let i=0;i<6;i++){stick(i%2?.05*i:0);k(6,.2);catchUp()}
      $('#r-cal').click();for(let i=0;i<11;i++){const w=ui.wz;w.step=i;w.t=0;w.lo=I.axes.map(()=>-1);w.hi=I.axes.map(()=>1);w.base=w.ref=I.axes.slice();k(1);catchUp()}G.input.cal={...G.input.cal,arm:{k:'b',i:4,on:1,off:0},done:true};ui.wz.step=10;ui.wz.res={...G.input.cal};ui.wz.next();k(2);catchUp();for(const b of [0,1]){P.buttons[4]=b;k(8,.2);catchUp()}P.buttons[4]=0;
      ui.show('menu');for(const id in MISSIONS)for(const t of ['high','real']){G.set.tempo=t;ui.brief(id);catchUp()}G.set.tempo='high';$('#r-std').click();catchUp();ui.show('radio');$('#r-sup').click();k(3);$('#w-skip').click();k(3);catchUp();$('#r-cal').click();k(2);P.on=false;k(3);catchUp();
      P.on=true;k(3);for(const std of [true,false]){I.std=std;ui.radio();catchUp()}G.start('storm','bomber');stick(0,0,0,.5);step(90);G.start('front');step(60);G.ops.launch.guard=0;G.lose('crash');step(20);ui.ht=0;ui.tick(.02);catchUp();
      G.start('free','five');step(30);P.on=false;I.poll();catchUp();G.toMenu();ui.show('radio');$('#r-hid').click();await new Promise(r=>setTimeout(r,150));DEV.send([0,0,-1,0,0,0,0,0]);k(3,.3);catchUp();navigator.hid.requestDevice=async()=>[];$('#r-hid').click();await new Promise(r=>setTimeout(r,60));catchUp();
      Object.defineProperty(navigator,'hid',{value:undefined,configurable:true});$('#r-hid').click();await new Promise(r=>setTimeout(r,60));catchUp()}""",least=40)

def flights(stage,g,IDS):
    # back to the keyboard, and to a drone that holds its height by itself
    g.reload();g.wait_for_function('window.ready');g.evaluate(open('legacy.js',encoding='utf8').read());g.evaluate(DRIVE);g.evaluate("G.set.voice='off';G.set.danger=1;0")
    stage('every spoken line, from both kinds of mission',"""ids=>{for(const m of ['free','tur']){G.start(m,'five');for(const id of ids){const R=G.ops.radio;R.clear();R.say(id,{wait:0,rank:3});R.update(.01);catchUp()}G.toMenu()}const T=$('#log');}""",IDS,least=600)
    M=g.evaluate("Object.keys(MISSIONS)")
    for m in M:
        story=m in STORIES
        for frame in ['']+(['bomber'] if g.evaluate("m=>!!(MISSIONS[m].bomber||MISSIONS[m].pick)",m) and not story else []):
            for tempo in (['high','real'] if not story and not frame else ['high']):
                stage(f"{m} {frame or 'own drone'}, {tempo} tempo","""([m,f,t,sec])=>{G.career.wipe();G.set.tempo=t;const go=()=>{G.start(m,f)};go();step(60);conditions();step(60);let k=0;
                  for(let i=0;i<sec&&G.state==='fly';i++){step(60);if(i%4===3){strike(k,k%5===4?9:0);k++}if(i%23===20)conditions()}
                  if(G.state==='fly'){G.pause();catchUp();G.resume()}finish(true);ui.debrief();scan();for(const w of [false,true]){go();step(90);strike(0);step(90);finish(w);ui.debrief();scan()}
                  G.toMenu();G.set.tempo='high'}""",[m,frame,tempo,30 if story else 110],least=0 if tempo=='real' or frame else 1)
    stage('every way to lose a drone',"()=>{for(const [m,f] of [['storm',''],['storm','bomber'],['free','five'],['tur','']])lossesOf(m,f);G.toMenu()}",least=0)
    stage('stories, part by part',"""()=>{for(const id of STORIES){G.start(id);const B=G.story.def.beats.map(b=>b.id);G.toMenu();
      for(const beat of B)for(const hit of [0,1]){G.camp.from={id,beat,m:{line:1,lost:{},hurt:{},own:0,tank:hit,krater:1,krok:hit,barn:1,fled:0}};G.start(id);for(let i=0;i<(beat==='lettingen'?150:60)&&G.state==='fly';i++){step(60);if(hit&&i%4===3)strike(i%8===3?1:0)}
        if(G.state==='fly'){G.story.tries=3;G.pause();catchUp();G.resume()}G.toMenu()}
      for(const m of [{wrecks:7,fled:0,krok:0,lost:{},far:3},{wrecks:1,fled:2,krok:1,lost:{lo:1,siv:1,berg:1},far:0,krater:1},{wrecks:12,fled:1,krok:0,lost:{eik:1,myr:1,rim:1,tinde:1,ask:1,vik:1},far:1}]){G.start(id);step(30);Object.assign(G.story.m,m);G.end(true,'');ui.debrief();scan();G.toMenu()}}}""",least=10)
    stage('the front, every request and result',"""()=>{const T=['mg','assault','armour','mortar','trucks','wounded','carrier'];for(const good of [true,false])for(let l=0;l<3;l++){G.start('front');step(120);const d=G.front;for(const t of T){for(let i=0;i<3;i++)d.F.f[i]=1;const r=d.start(t,l,{});if(!r)continue;r.wait=0;step(20);conditions.n=0;r.test=()=>null;for(let i=0;i<3;i++)step(60);if(G.state!=='fly')break;ui.ht=0;ui.tick(.02);paint();catchUp();r.test=()=>good;step(30);G.msgs.length=0}
      const F=d.F;if(G.state==='fly'){for(let i=0;i<3;i++)F.f[i]=good?2:-1;const g=F.gained;for(const v of [90,0,-90]){F.gained=()=>v;G.result=null;G.state='fly';G.end(v>-90||good,v<0?'The trench is lost.':'');ui.debrief();scan()}F.gained=g}G.toMenu()}}""",least=10)
    stage('the front, to the end',"()=>{const T=G.ops.stake.table.front,L=T.lost;T.lost=1e9;G.start('front');let k=0;for(let i=0;i<900&&G.state==='fly';i++){G.front.stock.strike=6;step(60);if(i%5===4)strike(k++)}if(G.state==='fly')G.end(true,'');T.lost=L;ui.debrief();scan();G.toMenu()}",least=5)
    stage('laps through the gates',"""()=>{for(const m of ['free','course']){G.start(m,'five');step(30);if(m==='free'){G.threats.air.call();catchUp()}const L=G.m.gates?G.m.gates(G):G.world.gates;for(let r=0;r<2;r++)for(const q of [...L,L[0]]){if(G.q.dead)break;for(const s of [-.6,.6]){G.lap.pp=[q.x-q.nx*.6,q.y,q.z-q.nz*.6];G.q.p=[q.x+q.nx*s,q.y,q.z+q.nz*s];G.q.v=[0,0,0];G.gates()}G.t+=2;paint();ui.ht=0;ui.tick(.02);catchUp()}G.lose('crash');step(200);G.toMenu()}}""",least=0)

if __name__=='__main__':
    A=set(sys.argv[1:])
    if A-{'static','live','unseen'}: sys.exit('usage: english.py [static] [live] [unseen]')
    SRC=sources()
    if 'static' in A or not A&{'live','unseen'}: static(SRC)
    if A&{'live','unseen'} or 'static' not in A: live(SRC,'unseen' in A)
    print('\nfaults:',BAD[0]);sys.exit(BAD[0]>0)
