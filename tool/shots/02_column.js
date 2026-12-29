(()=>{const S=begin('tur','jordet',{top:[.05,.07,.12],hor:[.26,.2,.17],air:[.1,.09,.095],sun:[1,.6,.35],sky:[.7,.75,1],i:.5,h:.5,fog:.0022,cov:.3,cum:.3,wisp:.6,cl:[.3,.3],az:3.7,el:.05,wind:2,turb:.2,exp:1.1,sat:.7},.1);
const rx=z=>46*Math.sin(z*.0031)+14*Math.sin(z*.011+1);const ty=['tank','ifv','truck','truck','tank','flatbed','truck','uaz','ifv','truck','truck','tank','truck','flatbed','truck','ifv','truck','truck'];
column(ty.map((t,i)=>{const z=-150-i*15;return[t,rx(z),z,Math.atan2(rx(z+4)-rx(z),4),i<3?60:0]}));for(let i=0;i<18;i++)S.stage.dust(rx(-155-i*15),-155-i*15,6,1.2);
hang([rx(-120)+9,h(rx(-120)+9,-118,2.6),-112],[rx(-190),h(rx(-190),-190,2),-190]);G.camera(0);roll(1);pic({m:2,c:0,d:26,x:.9})})()
