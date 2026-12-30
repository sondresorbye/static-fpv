// The pairs: same moment, same camera, same random numbers in both builds. Copied from ../list.mjs, with cameras that are aimed better.
const calm = `G.uav.next=99;G.uav.r=-1;G.msgs.length=0;ui.msgs(G.msgs);`; // no "Ready for takeoff" and no ring of the search drone over the ground
// the vehicle is turned so that the sun comes from beside the camera and its front three quarters is seen: d metres off, h up, off: camera from the sun, turn: vehicle from the camera
const OFF=.6;
const near=(d,h,up=1.1)=>`{const v=G.units.vehicles.find(v=>v.type===T),a=Math.atan2(G.world.sunDir.x,G.world.sunDir.z)+OFF,x=v.x+Math.sin(a)*${d},z=v.z+Math.cos(a)*${d};return [[x,y(x,z)+${h},z],[v.x,v.y+${up},v.z],12,.05]}`;
const face=(T,turn)=>`(S,t,G)=>{for(const v of G.units.vehicles){v.smoked=1;v.reload=99;if(v.type==='${T}'&&v.alive)v.yaw=Math.atan2(G.world.sunDir.x,G.world.sunDir.z)+${OFF}+${turn}}}`;
// tanks and carriers throw out smoke when the drone comes near: not here, it hides them
const dry=`(S,t,G)=>{for(const v of G.units.vehicles){v.smoked=1;v.reload=99}}`;
export default [
 {n:'1_field',m:'tur',beat:'jordet',sec:2.4,js:`(S,G,y)=>{${calm}}`,at:`(S,y)=>{const p=S.pick;return [[p.x-15,y(p.x-15,p.z+3)+2.2,p.z+3.5],[p.x+6,y(p.x,p.z)+1.6,p.z-2],17,.12]}`},
 {n:'2_corridor',m:'blokk',beat:'third',sec:3,js:`(S,G,y)=>{${calm}}`,at:`(S)=>[S.h.w(-8.2,8.75,-.3),S.h.w(4,8.3,.1),9,.05]`},
 {n:'x_tower',m:'tower',beat:'drop',sec:2,js:`(S,G,y)=>{${calm}}`,at:`(S)=>[S.h.w(-34,56,74),S.h.w(0,52,0),20,.2]`},
 {n:'x_bridge',m:'bro',beat:'ring',sec:6,js:`(S,G,y)=>{${calm}}`,at:`(S,y)=>[[-541,15,104],[-561,10,146],17,.12]`},
 {n:'4_blast',m:'free',sec:.6,js:`(S,G,y)=>{${calm}G.units.vehicles.find(v=>v.type==='uaz').damage(999)}`,after:.26,at:`(S,y)=>[[146.6,y(146.6,566.5)+1.9,566.5],[140,y(140,560)+2.1,560],14]`},
 {n:'5_observer',m:'free',each:dry,sec:.6,obs:1,js:`(S,G,y)=>{${calm}G.units.vehicles.find(v=>v.type==='tank').damage(999)}`,after:.55,at:`(S,y)=>[[86,y(86,322)+6.5,322],[70,y(70,300)+3.2,300],0]`},
 {n:'6_soldiers',m:'free',sec:.8,js:`(S,G,y)=>{${calm}for(let i=0;i<6;i++){const m=G.units.man(60+[-1.2,1.1,2.9,-2.8,.2,4.4][i],352-[0,1.4,3.4,4,6,7][i],{goal:[60,600]});m.dive=99;m.yaw=0}}`,after:.7,at:`(S,y)=>[[61.4,y(61.4,358.4)+1.7,358.4],[60.5,y(60,352)+1.05,352],12,.05]`},
 {n:'7_tank',m:'free',each:face('tank',.65),sec:.6,js:`(S,G,y)=>{${calm}const v=G.units.vehicles.find(v=>v.type==='tank');v.reload=99;v.smoked=99}`,after:.1,at:`(S,y,G)=>{const T='tank',OFF=${OFF};${near(8,2.5,1.2)}}`},
 {n:'8_wreck',m:'free',each:face('ifv',.7),sec:.4,js:`(S,G,y)=>{${calm}G.units.vehicles.find(v=>v.type==='ifv').damage(999)}`,after:10,at:`(S,y,G)=>{const T='ifv',OFF=${OFF};${near(8.6,2.4,1.4)}}`},
 {n:'3_truck',m:'free',each:face('truck',.65),sec:.4,js:`(S,G,y)=>{${calm}}`,after:.1,at:`(S,y,G)=>{const T='truck',OFF=${OFF};${near(8,2.2,1.4)}}`},
];
