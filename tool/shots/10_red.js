(()=>{const S=begin('tur','jordet',NIGHT,.1);const w=G.units.vehicle('truck',-7,436,1.2);w.damage(1e3,[w.x,w.y,w.z]);FIRE(-8,438,2,150);
const p=[1.2,h(1,436,2.6),438.5];jar(p,Math.PI,0,0,1.5);Red([p[0],p[1]-.02,p[2]+.32],1);pt([p[0],p[1],p[2]+.6],[1,.05,.03],6,9);
S.sky.flare(20,380,{up:46,life:30,k:.15});S.sky.flares[0].t=6;S.sky.update(1/30);
hang([1,h(1,446,2.4),446],[.6,h(1,438,2.6),438],.04);G.camera(0);roll(3.2);
osd({spd:38,alt:2,time:'00:16',no:'3/3'});pic({d:52,osd:1,an:.5,x:.8,q:.9})})()
