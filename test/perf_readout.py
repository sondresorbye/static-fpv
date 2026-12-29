# The Performance readout (src/perf.js), in the real loop: off is nothing at all, the key and the setting turn it on, the summary after a
# failure and at the end, and what the button copies. python3 perf_readout.py [folder/ for the pictures]
import sys,tempfile
from lib import *
from playwright.sync_api import sync_playwright as chrome
import camp
bad=0;OUT=sys.argv[1] if len(sys.argv)>1 else tempfile.mkdtemp()+'/'
def ok(n,c,x=''):
    global bad;bad+=not c;print(('OK   ' if c else 'FAIL ')+n,'' if c else x,flush=True)
with chrome() as c:
    b,g=page(c,900,560,clock=1,init=camp.MOCK+open("cost.js").read()+"COST.skip=true;window.sentOut=[];for(const k of ['fetch'])window[k]=(...a)=>(sentOut.push(a),Promise.reject());navigator.sendBeacon=(...a)=>sentOut.push(a);")
    ok('off by default, and nothing of it on the page',g.evaluate("G.perf===null&&!G.set.perf&&!document.querySelector('#perf,#perfsum')"))
    g.evaluate("G.start('tur');for(let i=0;i<9;i++)G.frameStep(1/60);0");g.keyboard.press('i');g.evaluate("G.frameStep(1/60);0")
    ok('I turns it on',g.evaluate("!!G.perf&&G.set.perf===1"))
    # the loop with times of our own: three hitches, one of them when the drone is lost
    run="""(n,hit)=>{const o=G.input.poll;for(let i=0;i<n;i++){const r=i===hit?90:16.7;if(i===hit)G.ops.launch.saves=()=>false,G.lose('crash');G.frameStep(r/1000);G.perf.frame(r,4)}}"""
    g.evaluate(f"({run})(200,50)");t=g.evaluate("document.querySelector('#perf').textContent")
    ok('the line shows pictures and the longest','pictures a second' in t and 'longest' in t,t)
    g.evaluate(f"G.story.fail('empty',{{}});({run})(260,-1)");s=g.evaluate("document.querySelector('#perfsum').hidden?'':document.querySelector('#perfsum').innerText")
    ok('a summary after a failure','Last Light' in s and '(failed)' in s and 'Hitches over 33 ms: 1' in s and 'drone lost' in s,s);g.evaluate("COST.skip=false;G.frameStep(1/60);COST.skip=true;0");g.screenshot(path=OUT+'perf_fail.png')
    g.context.grant_permissions(['clipboard-read','clipboard-write']);g.evaluate("G.input.edge={};0");g.click('#perfsum button');g.wait_for_timeout(200)
    t=g.evaluate("navigator.clipboard.readText().catch(e=>G.perf.all)");ok('the button copies all of it as text',all(k in t for k in ('Average','Worst 1 %','Game code','Graphics','Window')),t);print(t)
    ok('and does not start the mission again',g.evaluate("!!G.story.failed&&!G.story.failed.go&&!Object.values(G.input.edge).some(Boolean)"))
    g.evaluate(f"G.story.failed.go=true;({run})(30,-1)");ok('gone when flying again',g.evaluate("document.querySelector('#perfsum').hidden&&!G.story.failed"))
    g.evaluate(f"({run})(120,-1);G.end(true,'Done');ui.debrief();({run})(9,-1)");s=g.evaluate("document.querySelector('#perfsum').hidden?'':document.querySelector('#perfsum').innerText");ok('a summary at the end','Average: 60' in s and 'failed' not in s,s);g.evaluate("COST.skip=false;G.frameStep(1/60);COST.skip=true;0");g.screenshot(path=OUT+'perf_end.png')
    g.evaluate("G.toMenu();ui.show('settings');const e=document.querySelector('[data-set=perf]');e.value='0';e.oninput();0");ok('Settings turns it off',g.evaluate("G.perf===null&&!document.querySelector('#perf,#perfsum')"))
    ok('nothing was sent',g.evaluate("sentOut.length")==0);b.close()
sys.exit(bool(bad))
