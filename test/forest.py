from lib import *
src=open('new.py').read();P0=open('play.py').read();exec(P0.split('with sync_playwright')[0])
nb='window.nb='+src.split('window.nb=')[1].split('"""')[0]
with sync_playwright() as p:
    b,g=page(p,640,400,init=MOCK);g.evaluate(BOT.replace("[0,15,30,50,75]","(o.near?[0,6,12,18]:[0,15,30,50,75])"));g.evaluate(nb.replace("v:17,","v:17,near:1,"))
    for i in range(6):
        g.evaluate("G.set.danger=1;G.start('forest');window.D=[];for(let i=0;i<24000&&G.state==='fly';i++){nb();step();if(G.lost&&!G.lost.seen){G.lost.seen=1;D.push(G.lost.why+(G.high>1?'(høyt)':''))}};0")
        print(g.evaluate("[G.result.win,Math.round(G.t)+' s',G.sent+' droner',G.all.filter(m=>!m.alive).length+' av '+G.need,D.join()].join(' | ')"))
    b.close()
