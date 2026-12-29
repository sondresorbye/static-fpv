# the contact sheet: every picture with its number, time and what it is
from PIL import Image,ImageDraw,ImageFont
N=[('01_map','0:01','The river is drawn'),('02_column','0:08','Varek on the road'),('03_before','0:10','Ostrey, ten days ago'),('04_street','0:13','Ostrey, today. One bus'),('05_map','0:17','Red pencil stops at the nine'),('06_line','0:21','Drone 1: the line breaks'),('07_left','0:26','She goes left. One'),('08_under','0:31','Drone 2: left again. Two'),('09_shine','0:37','Drone 3: red on the wreck'),('10_red','0:41','It was waiting on her left'),('11_hit','0:43','The hit'),('12_logo','0:47','The title, no sound'),('13_bed','0:54','Her goggles, her drone'),('14_lift','1:04','You are flying')]
F=lambda s,b=1:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if b else ''),s)
W,H,P,T=780,439,20,62;C=3;R=5;m=Image.new('RGB',(P+C*(W+P),130+R*(H+T+P)),'#16141d');d=ImageDraw.Draw(m)
d.text((P,34),'STATIC  /  intro storyboard  /  70 seconds',font=F(38),fill='#e6e3ec')
for i,(n,t,s) in enumerate(N):
  im=Image.open(f'out/{n}.png').convert('RGB');assert im.size==(1600,900),n
  x,y=P+(i%C)*(W+P),110+(i//C)*(H+T+P);m.paste(im.resize((W,H),Image.LANCZOS),(x,y));d.text((x,y+H+12),f'{i+1:02d}',font=F(28),fill='#ff5a3c');d.text((x+58,y+H+12),t,font=F(28),fill='#b3a3e6');d.text((x+148,y+H+14),s,font=F(24,0),fill='#e6e3ec')
x,y=P+2*(W+P),110+4*(H+T+P)
for i,l in enumerate(['Real frames from the game, set up by script.','01, 05 and 12 are drawn from game data.','03 still needs people. 13 is part sketch.','They show framing and light, not finish.','The script is docs/intro.md on play/story.']):d.text((x+20,y+90+i*48),l,font=F(26,0),fill='#b4aec6')
m.save('out/contact_sheet.jpg',quality=88);m.resize((m.width*1500//m.width,m.height*1500//m.width)).save('out/_m.jpg',quality=88)
