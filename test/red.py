# The red light, Nightjar when it only watches (story/redlight.js). python3 red.py [kroner|blokk|tower|blind|train|lastbus|bro ...] [pics]
# Each mission from the part where it is seen: is it there, what is said while it is, does it leave when he flies at it, and does the part end.
# pics: pictures of it -> /tmp/red
import os,sys
pics='pics' in sys.argv
import simlib
if not pics: simlib.nodraw()
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
O=os.environ.get('OUT','/tmp/red/');os.makedirs(O,exist_ok=True)
bad=[]
def ok(n,c,x=''):
    print('OK   ' if c else 'FEIL ',n,x,flush=True)
    if not c: bad.append(n)
DEAD="G.input.keys={};if(!G.q.dead&&G.flown>.3)G.lose('hit');"
# mission: part, what it remembers, what is done every step, seconds after it came to take a picture, words that have to be said
M={
 'kroner':('hunter','{stop:2,wreck:null,told:0}',"if(G.flown>1){const p=S.stage.props.find(p=>p.name==='Launch crew');if(p&&p.live&&S.t>5){p.live=false;p.hit(1,0);G.lose('hit')}}",[1,5,9,11],['cn.another','cn.killer','cn.name']),
 'blokk':('wall','{lost:{},hurt:{},own:0,tank:0}',"if(!G.q.dead&&!S.red.on)stand([S.h.w(3,8,31)[0],8,S.h.w(3,8,31)[2]],(l=>[l[0],l[2]])(S.h.w(3,6,8)));",[1,4],['bl.red','bl.forpilot']),
 'tower':('fall','{legs:1}',"if(S.truck&&S.t>6&&S.truck.alive)S.truck.damage(1e4,[S.truck.x,S.truck.y,S.truck.z]);"+DEAD,[.3,'hr.empty'],['hr.empty']),
 'blind':('quiet','{}',DEAD,[2.5,5,8,10.5,'bt.mast'],['bt.end.3','bt.mast','bt.cable','bt.end.4','bt.end.6']),
 'train':('end','{freed:5,dead:["front","rear"]}',DEAD,[2,6,11,14],['tn.end.3','tn.foryou']),
 'lastbus':('gate','{}',"const E=S.gate&&S.gate.v;if(E&&E.alive&&S.t>4)E.damage(1e4,[E.x,E.y,E.z+E.d.size[2]]);",[1,5,7.5,9],['lb.dark','lb.last','lb.getout']),
}
JS=r"""window.bef=null;window.adv=(f,n,h)=>{for(let i=0;i<n*60&&G.state==='fly';i++){const S=G.story;window.lastS=S;h(S);G.left=Math.max(G.left,3);G.ops.launch.hold=0;G.input.poll();G.fly(1/60);G.world.time+=1/60;if(S.red&&S.red.on&&bef===null)bef=S.t;if(f(S))return true}return false};
0"""
SAY="window.said=[];{const S=G.story,s=S.say.bind(S);S.say=(i,o)=>{said.push(...[].concat(i));return s(i,o)}};0"
with sync_playwright() as p:
    want=[a for a in sys.argv[1:] if a in M] or list(M)
    b,g=boot(p,1280,720);g.evaluate(JS)
    for m in want:
        beat,mem,do,when,words=M[m]
        start=lambda:g.evaluate(f"G.camp.mem.d.at=null;G.set.danger=1;G.camp.from={{id:'{m}',beat:'{beat}',m:{mem}}};bef=null;G.start('{m}');"+SAY)
        start();h="(S)=>{"+do+"}"
        if m=='tower': g.evaluate(f"adv(S=>S.red.here,3,{h})");ok(m+': sits there from the start',g.evaluate("G.story.red.here"))
        for w in when:
            c=f"S=>said.includes('{w}')&&S.view" if isinstance(w,str) else f"S=>bef!==null&&S.t>bef+{w}"
            r=g.evaluate(f"adv({c},150,{h})")
            if isinstance(w,str): g.evaluate(f"adv(()=>false,1.5,{h})")
            if pics:
                g.evaluate("G.draw(.06);G.draw(.06);ui.ht=0;ui.tick(.3)");g.screenshot(path=O+f'{m}_{w}.png')
            print('    ',m,w,r,g.evaluate("G.story?[G.story.red.mode,G.story.red.p.map(v=>+v.toFixed(1)),!!G.story.view]:G.state"),flush=True)
        if m=='blokk':
            ok(m+': said',all(w in g.evaluate('said') for w in words))
            g.evaluate("(()=>{const r=G.story.red;stand([r.p[0]+10,r.p[1]-G.world.height(r.p[0]+10,r.p[2]),r.p[2]],[r.p[0],r.p[2]])})()");g.evaluate("adv(()=>false,.3,()=>{})")
            ok(m+': it leaves when he comes close',g.evaluate("G.story.red.mode==='go'&&G.story.red.met"));g.evaluate("adv(()=>false,9,()=>{})");ok(m+': and it is gone',g.evaluate("!G.story.red.on"))
        else:
            e=g.evaluate(f"adv(S=>S.beat.id!=='{beat}'||S.over,150,{h})")
            s=g.evaluate('said')
            ok(m+': said in this order',[w for w in s if w in words]==words,s[-14:]);ok(m+': the part ends',e or g.evaluate("G.state")!='fly',g.evaluate("G.state"))
            # here the part ends while it is still flying away. It has to do the rest by itself, further off all the time, in the next part and with him in the air
            if m=='kroner':
                # nine seconds of the mission: its clock stands still while the clip that opens the part is shown, and so does the light
                ok(m+': on its way when the next part begins',g.evaluate("G.story.beat.id==='bridge'&&G.story.red.mode==='go'"),g.evaluate("[G.story.beat.id,G.story.red.mode]"))
                r=g.evaluate("(()=>{const S=G.story,r=S.red,at=r.p.slice(),d=()=>Math.hypot(...r.p.map((v,i)=>v-at[i])),t0=S.t;let far=0,back=0,air=0,gone=null;adv(()=>S.t>t0+9,25,()=>{if(r.on){const n=d();if(n<far-.01)back++;far=n}else gone??=S.t-t0;if(!G.q.dead)air++});return {same:S===G.story,beat:S.beat.id,gone,far,back,air:air/60}})()")
                ok(m+': it leaves by itself in the next part',r['same'] and r['beat']=='bridge' and r['gone'] is not None and r['far']>60 and not r['back'] and r['air']>1,r)
            if m!='train': ok(m+': it is gone',g.evaluate("!G.story||!G.story.red.on"))
    b.close()
print('\nfeil:',len(bad),bad);sys.exit(bool(bad))
