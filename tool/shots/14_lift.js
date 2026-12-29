(()=>{const S=begin('tur','jordet',null,1.2);const p=S.pick,u=S.uaz;const a=Math.sin(p.yaw),b=Math.cos(p.yaw),P=(x,y,z)=>[p.x+b*x+a*z,p.y+y,p.z-a*x+b*z];
u.x=p.x-a*40;u.z=p.z-b*40;u.place();S.harm.to(1);const m=S.stage.man(p.x,p.z,{});m.m.own=1;m.ride(p,-.3,1.15,-1.5,'sit',Math.PI);m.m.own=1;for(let i=0;i<4;i++)G.units.update(1/60,G.q);
S.stage.dust(p.x-a*3,p.z-b*3,10,1.2);for(let i=0;i<3;i++)trace(P(-2+i*2,2,-30),P(-1.5+i*2.4,1.6,6),[.8,.95,.7][i],4);
hang(P(.35,3.6,-4.6),P(-.1,1.2,2.5),.06);G.camera(0);roll(.5);osd({spd:58,alt:4,time:'00:01',no:'1/8'});pic({m:0,d:60,osd:1,an:.45})})()
