import sys,time
from playwright.sync_api import sync_playwright
ARGS=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']
import os,glob
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE=max(glob.glob(ROOT+'/dist/*.html'),key=os.path.getmtime) # the newest, named after TITLE in src/title.js
URL='file://'+FILE
def page(p,w=1280,h=800,test=True,init=None):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS);g=b.new_page(viewport={'width':w,'height':h});g.set_default_timeout(280000)
    g.on('console',lambda m:None if 'GPU stall' in m.text or 'GL Driver' in m.text else print('CON',m.type,m.text[:900]));g.on('pageerror',lambda e:print('ERR',e,(e.stack or '')[:600]))
    if init:g.add_init_script(init)
    g.goto(URL+('#test' if test else ''));g.wait_for_function('window.ready',timeout=240000)
    if test:g.evaluate(open(ROOT+'/test/legacy.js').read())
    return b,g
