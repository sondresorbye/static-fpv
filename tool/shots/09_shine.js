(()=>{const S=begin('tur','jordet',NIGHT,.1);const w=G.units.vehicle('truck',-2,456,1.35);w.damage(1e3,[w.x,w.y,w.z]);FIRE(-8,459,1.2,60);
column([['truck',10,560,0],['truck',18,585,0],['tank',24,545,0],['ifv',2,600,0]]);
spot([6,h(6,440,4.2),440],[-.5,h(0,455,2.4),455],[1,.02,.01],420,.22,40);
hang([3,h(3,446,1.9),446.5],[-.6,h(0,456,1.9),456],.05);G.camera(0);roll(3);
osd({spd:61,alt:2,time:'00:11',no:'3/3'});pic({d:54,osd:1,an:.5,x:.9,sat:.7})})()
