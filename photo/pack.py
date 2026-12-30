# Puts the finished print and the places of the people into the game: python pack.py PRINT.webp PLACES.json
import sys, json, base64, os
at = json.load(open(sys.argv[2]))
b = base64.b64encode(open(sys.argv[1], 'rb').read()).decode()
rows = ''.join(f"  {k}: [{', '.join(f'{c:g}' for c in v)}],\n" for k, v in at.items())
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/ninepic.js'), 'w').write(
    '// Made by photo/pack.py, do not edit. The photograph of the nine, and where they are in it.\n'
    '// SPOT: the head and the hips of each of them, x and y from 0 to 1 in the picture.\n'
    f"export const SPOT = {{\n{rows}}};\nexport const NINE = 'data:image/webp;base64,{b}';\n")
print(len(b) // 1024, 'kB in the page')
