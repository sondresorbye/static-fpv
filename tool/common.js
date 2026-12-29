window.NIGHT={top:[.004,.006,.012],hor:[.022,.027,.036],air:[.016,.02,.026],sun:[.55,.68,1],sky:[.6,.7,1],i:.34,h:.1,fog:.0011,cov:0,cum:0,wisp:.35,cl:[.3,.3],az:2.2,el:.5,wind:2,turb:.2,exp:1.25,sat:.55};
window.begin=(id,beat,w,sec=.3)=>{G.snd.start=()=>{};if(beat)G.camp.from={id,beat,m:{}};G.start(id);const S=G.story;if(S){if(S.film)S.film.end();S.due=null;S.film=S.view=null}
 for(let i=0;i<sec*60;i++){G.input.poll();G.fly(1/60)}
 if(w){S.sky.start(w,{sun:w.sun,i:w.i,sky:w.sky,h:w.h,fog:w.air,d:w.fog,mist:0,exp:w.exp,murk:1e9,wind:w.wind,turb:w.turb})}
 document.querySelectorAll('#hud,#radio,#msgs,.hud').forEach(e=>e.style.display='none');return S};
window.look=(p,q,fov=60,roll=0)=>{G.camera=()=>{const C=G.cam;C.position.set(...p);C.up.set(0,1,0);C.lookAt(...q);C.rotateZ(roll);C.fov=fov;C.updateProjectionMatrix();C.updateMatrixWorld()}};
window.h=(x,z,a=0)=>G.world.height(x,z)+a;
window.lamp=(x,y,z,s,c,k=.45)=>G.story.sky.glow.add(x,y,z,s,c,k);
window.spot=(p,q,col,i,ang=.5,dist=90)=>{const s=new T.SpotLight(new T.Color(...col),i,dist,ang,.6,1.2);s.position.set(...p);s.target.position.set(...q);G.scene.add(s,s.target);return s};
window.pt=(p,col,i,dist=60)=>{const s=new T.PointLight(new T.Color(...col),i,dist,1.4);s.position.set(...p);G.scene.add(s);return s};
// headlights of a vehicle: two bright points, halo, a beam on the ground
window.heads=(v,o={})=>{const a=Math.sin(v.yaw),b=Math.cos(v.yaw),L=v.d.size[2]/2,w=v.d.size[0]*.36;v.hl=()=>{for(const e of [-w,w]){const p=[v.x+a*(L+.1)+b*e,v.y+1.05,v.z+b*(L+.1)-a*e];lamp(...p,.16,[3,2.6,1.9],.4);lamp(...p,.75*(o.k||1),[.09,.075,.05],.3);
 const t=[v.x-a*(L+.05)+b*e,v.y+1,v.z-b*(L+.05)-a*e];lamp(...t,.14,[1.2,.05,.02],.4)}};lampers.push(v.hl);if(o.beam!==0)spot([v.x+a*(L+.3),v.y+1.2,v.z+b*(L+.3)],[v.x+a*(L+16),v.y-.6,v.z+b*(L+16)],[1,.86,.62],o.i||60,.42,60)};
window.lampers=[];
window.trace=(a,b,s,l=5,c=[3.4,1.3,.35])=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],n=Math.hypot(...d);tracers.push([a.map((v,i)=>v+d[i]*s),a.map((v,i)=>v+d[i]*(s-l/n)),c])};
window.tracers=[];
// frames: simulate the smoke with step, then draw. mode: 0,1,2 picture kind
window.roll=(sec,every)=>{for(let i=0;i<sec*30;i++){every&&every(i/30);G.world.update(1/30,G.cam.position);G.fx.update(1/30,G.cam.position)}};
window.shootNow=(n=3,post)=>{for(let i=0;i<n;i++){G.camera(0);if(G.story){for(const f of lampers)f();G.story.sky.glow.end()}const F=G.threats.fx;if(tracers.length&&F.begin){F.begin();for(const t of tracers)F.streak(...t[0],...t[1],.03,1.6,t[2],1);F.end&&F.end()}G.world.update(1e-4,G.cam.position);G.draw(1/30);post&&post(i)}};
window.noJam=(u)=>{u.jam.value.set(0,0,0,0)};
window.osd=(o={})=>{const O=G.osd,g=O.g;O.aspect(16/9);const w=O.c.width;g.clearRect(0,0,w,500);const t=(s,x,y,a,z)=>O.text(s,x,y,a,z);
 t(o.bat||'15.2V',28,470);t(o.time||'01:12',w-28,470,'right');t(o.name||'MAGPIE',w/2,40,'center');t('LQ '+(o.lq??96),28,40);t(o.no||'',w-28,40,'right');t((o.spd||92)+' KM/H',28,262);t((o.alt||4)+' M',w-28,262,'right');if(o.warn)t(o.warn,w/2,400,'center',24);
 g.strokeStyle='#fff';g.lineWidth=2.4;g.beginPath();g.moveTo(w/2-16,250);g.lineTo(w/2-5,250);g.moveTo(w/2+5,250);g.lineTo(w/2+16,250);g.stroke();O.t.needsUpdate=true};
// pic: {m mode, d half diagonal in degrees, c curve, an, q, air:[n,s,roll,k], osd:bool, rain}
window.pic=(o={},n=3)=>{const p=G.post,u=p.u;G.nav.c&&(G.nav.c.style.display='none');p.size(innerWidth,innerHeight);u.sat.value=o.sat??G.world.sat;p.sun=G.world.sunDir;p.glare=o.glare??1;u.osd.value=G.osd.t;
 for(let i=0;i<n;i++){G.camera(0);const S=G.story;if(S){for(const f of lampers)f();S.sky.glow.end()}const F=G.threats.fx;F.begin();for(const t of tracers)F.streak(...t[0],...t[1],t[3]||.02,.8,t[2],1);F.end();
  u.time.value=(o.t||3)+i*.0333;u.expo.value=G.world.exposure*(o.x||1);u.mode.value=o.m??0;u.an.value=o.an??.6;u.q.value=o.q??1;u.osdA.value=o.osd?1:0;u.air.value.set(...(o.air||[0,0,0,0]));u.card.value=0;u.dark.value=o.dark||0;u.hit.value=o.hit||0;u.burst.value=0;window.noJam&&noJam(u);
  G.camera(0);p.ae.length&&(p.camP.set(1e9,0,0));G.world.update(1e-4,G.cam.position);p.render(G.scene,G.cam,(o.d||62)*Math.PI/180,o.c??1)}
 for(const e of document.querySelectorAll('body *'))if(!e.contains(G.r.domElement)&&e!==G.r.domElement)e.style.visibility='hidden';G.r.domElement.style.visibility='visible'};
window.hang=(p,q,roll=0)=>look(p,q,60,roll);
// eighteen vehicles coming south through the line
window.column=(list,o={})=>list.map(([t,x,z,y=0,k])=>{const v=G.units.vehicle(t,x,z,y);v.place();heads(v,{beam:k?1:0,i:k||0,k:o.k});return v});
window.FIRE=(x,z,s=1,k=90)=>{G.story.stage.burn(x,z,s,undefined,1e9,9);pt([x,h(x,z,3),z],[1,.48,.18],k,70)};
window.shine=(v,i=70)=>{}; // placeholder
window.Red=(p,s=1)=>{lampers.push(()=>{lamp(...p,.10*s,[7,.35,.12],.2);lamp(...p,.55*s,[.55,.02,.01],.1)})};
window.jar=(p,yaw,pitch=0,roll=0,s=1.5)=>{const H=G.threats.fx.hunter.clone();H.visible=true;H.position.set(...p);H.rotation.set(pitch,yaw,roll,'YXZ');H.scale.setScalar(s);G.scene.add(H);return H};
