from lib import *
with sync_playwright() as p:
    b,g=page(p,700,440,test=False);g.click("[data-id=free]");g.click('#b-start');g.wait_for_timeout(1500);g.keyboard.press('Escape');g.wait_for_timeout(1500);print(g.evaluate("G.state"));g.keyboard.press('Escape');g.wait_for_timeout(1500);print(g.evaluate("G.state"));g.keyboard.press('Escape');g.wait_for_timeout(1500);g.click('#p-quit');g.wait_for_timeout(1500);print(g.evaluate("G.state+' '+ui.cur"));g.screenshot(path='/tmp/m.png');b.close()
