# The campaign pilots of the repo (test/camp.py) as text for film.mjs: python3 camp.py <game folder> <out.json>
import os, sys, json
out = os.path.abspath(sys.argv[2]); os.chdir(sys.argv[1] + '/test'); sys.path.insert(0, '.'); a = sys.argv; sys.argv = ['camp.py']
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
json.dump(dict(mock=MOCK, js=[BOT, PILOT, open('pilots.js').read(), open('chasepilot.js').read(), HARD, open('acro.js').read()], skill=skill('blokk', 'B')), open(out, 'w'))
