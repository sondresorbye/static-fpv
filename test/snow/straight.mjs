// how many of the ways straight on from the last gate count as a hit? From every place in the opening, up to 25 degrees to each side
import { boot } from '../sim/sim.mjs';
await boot({ seed: 1 });
for (const part of ['storm','fence','hangar','works']) {
  G.camp.from = { id:'snow', beat: part, m:{} }; G.start('snow');
  const S=G.story, L=G.gaps.rows[0].list, g=L.at(-1);
  const name={storm:'Radar',fence:'Generator',hangar:'Fuel truck',works:'Batteries'}[part], t=S.stage.props.find(p=>p.name===name);
  const res={};
  for (const deg of [0,5,10,15,20,25]) { let n=0,h=0;
    for (const s of [-1,1]) for (let a=-0.4;a<=0.41;a+=0.2) for (let u=-0.3;u<=0.31;u+=0.15) {
      const yaw=g.yaw+s*deg*Math.PI/180, dx=-Math.sin(yaw), dz=-Math.cos(yaw), p=[g.x+g.rx*a*g.w+dx*0.3,g.y+u*g.h,g.z+g.rz*a*g.w+dz*0.3];
      let hit=false; for (let i=0;i<900;i++){p[0]+=dx*.1;p[2]+=dz*.1; if (G.world.collide(p.slice(),[0,0,0],0.2)||p[1]<G.world.height(p[0],p[2])) {hit=true;break}}
      n++; const d=Math.hypot(p[0]-t.x,p[1]-t.y,p[2]-t.z); if (hit && d<t.r*Math.sqrt(S.k||1.0)) h++; }
    res[deg]=Math.round(100*h/n)+'%'; }
  console.log(part, 'last gate to target', Math.hypot(g.x-t.x,g.z-t.z).toFixed(1),'m, r',t.r, JSON.stringify(res));
  G.toMenu();
}
process.exit(0);
