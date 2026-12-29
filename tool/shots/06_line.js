(()=>{const S=begin('tur','jordet',NIGHT,.1);const L=[['tank',10,424,.12,60],['ifv',-9,414,.1,50],['truck',24,404,-.1,50],['tank',52,372,0,70],['truck',-40,376,.05,0],['ifv',14,356,0],['truck',-4,340,0],['uaz',38,336,.1],['flatbed',-28,330,0],['tank',64,322,0],['truck',10,308,0],['ifv',-56,312,0],['truck',44,296,0],['truck',-20,290,0],['tank',24,270,0],['uaz',-38,262,0],['truck',4,246,0],['truck',56,250,0]];
column(L);const U=G.units,tz=x=>430+26*Math.sin(x*.006);for(let i=0;i<9;i++){const x=-12+i*3.4;const m=U.man(x,tz(x),{trench:1,own:1});m.yaw=Math.PI}
for(let i=0;i<12;i++){const x=-14+i*4;trace([x,h(x,425,1.6),tz(x)-1],[L[i%5][1],h(0,370,1.6),370],.12+(i*.37)%.6,6,[1.2,3,1.2],.03)}
for(let i=0;i<20;i++){const v=L[i%7];trace([v[1],h(v[1],v[2],2.2),v[2]],[v[1]*.6+(i*7.3)%24-12,h(0,440,1+(i*1.7)%5),452],.15+(i*.31)%.75,7)}
S.sky.flare(-35,300,{up:46,life:30,k:.3});S.sky.flares[0].t=5;S.sky.update(1/30);
FIRE(-34,396,1.3,80);
hang([5,h(5,447,3.1),447],[4.5,h(5,412,1.9),412],-.1);G.camera(0);roll(2.2);S.stage.dirt(-3,414,1.6);G.fx.blast(-5,h(-5,412),412,1.5);pt([-5,h(-5,412,3),412],[1,.7,.35],60,40);roll(.13);
osd({spd:97,alt:3,time:'00:03',no:'1/3'});pic({d:56,osd:1,an:.5,x:.6})})()
