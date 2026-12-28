from lib import *
with sync_playwright() as p:
    b,g=page(p,1440,780);print(g.evaluate("(()=>{const m=document.querySelector('#menu');return [m.scrollHeight,m.clientHeight]})()"));g.screenshot(path='/tmp/fin/menu.png');b.close()
