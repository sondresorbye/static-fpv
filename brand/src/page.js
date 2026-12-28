const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const OWN={A:'Static',B:'Low Ground',C:'One Way',D:'Nine Home',E:'Breakline'},KS=['A','B','C','D','E'];
const INFO={A:['Signalet','Bildet i det øyeblikket signalet glipper.'],B:['Måleboka','Krigen slik en landmåler noterer den.'],C:['Verkstedet','Teip, nummer og droner som skal én vei.'],D:['Ni prikker','Ni i laget, ni prikker i horisonten.'],E:['Linja','Fronten går tvers gjennom logoen.']};
const NAMES=[['Nine Home','Løftet til Eik, og målet i hele kampanjen. Kort, varmt og litt urovekkende.'],['Static','Støy på radioen, og en front som ikke flytter seg. Ett ord, men vanlig, så det kan være brukt.'],['Low Ground','Lavt terreng, der du flyr for å holde deg skjult. Det motsatte av high ground, som alle kjenner.'],['One Way','Dronene kommer ikke tilbake. Tørt, som Krok.'],['Breakline','Linja som brister. Ett ord, lett å si og skrive.'],['Roll Call','Oppropet etter hvert oppdrag. Roll er også det dronen gjør.'],['Failsafe','Det dronen gjør når den mister signalet. FPV-piloter kjenner ordet med en gang.']];
const PARTS=['logo','farger','tittelskjerm','oppdragskort','kamerabilde og radio','rapport','skrift og grafikk'];
const ld=()=>{try{return JSON.parse(localStorage.getItem('merkevare')||'{}')}catch(e){return{}}},S=Object.assign({fav:'',name:'',parts:{},cm:''},ld());if(!S.parts||typeof S.parts!=='object')S.parts={};
const save=()=>{try{localStorage.setItem('merkevare',JSON.stringify(S))}catch(e){}};
let shown={...OWN};
const rest=(k,n)=>k==='B'||k==='E'?'main':'main';
function draw(k,m,name){
 const d=L[k],e=m[0]==='s'?d.s[{s0:'0',s32:'32',s16:'16'}[m]]:m.startsWith('h:')?d.h[m.slice(2)]:d.w[name],one=m==='one',has=e.l.some(l=>l[0]==='mono');
 let o='';for(const [r,p] of e.l){if(r==='base'||(has&&(one||m.startsWith('h:')?r!=='mono':r==='mono')))continue;
  if(r==='dots')o+='<g class="r-dots">'+p.map(c=>c[3]?`<circle class="o" cx="${c[0]}" cy="${c[1]}" r="${c[2]*.84}" stroke-width="${c[2]*.32}"/>`:`<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/>`).join('')+'</g>';else o+=`<path class="r-${r}" d="${p}"/>`}
 const t=m[0]==='s'?'Symbol '+k:m.startsWith('h:')?m.slice(2):name;
 return `<svg viewBox="${e.vb.join(' ')}" class="${one?'one':''}" role="img" aria-label="${t}">${o}</svg>`}
function logos(r=document){for(const i of $$('i[data-logo]',r)){const k=i.dataset.logo;i.innerHTML=draw(k,i.dataset.m,i.dataset.n||shown[k])}for(const s of $$('[data-name]'))s.textContent=shown[s.dataset.name]}
// ---- top and overview
$('#nav .w').innerHTML=KS.map(k=>`<a href="#${k}" style="--l1:#fff;--l2:#fff;--ld:#fff;--t0:#fff;--t1:#fff;--t3:#15181a" aria-label="${k}, ${INFO[k][0]}">${draw(k,'s32')}<span class="nm">${INFO[k][0]}</span></a>`).join('')+'<a class="r" href="#names">Navn</a><a href="#sum">Valg&nbsp;<b id="n"></b></a>';
$('#over').innerHTML=KS.map(k=>`<a href="#${k}"><div class="th ${k} ${k==='C'?'mat':k==='B'?'grid':''}" style="background-color:var(--bg)"><i data-logo="${k}" data-m="full" data-n="${OWN[k]}"></i></div><div><b>${k}. ${INFO[k][0]}</b><span>${INFO[k][1]}</span></div></a>`).join('');
$('#nl').innerHTML=NAMES.map(([n,w])=>`<button data-n="${n}" aria-pressed="false"><b>${n}</b><span>${w}</span></button>`).join('');
// ---- choices
function text(){
 const o=[];o.push(S.fav?`Favoritt: ${S.fav} (${INFO[S.fav][0]})`:'Favoritt: ikke valgt');o.push('Navn: '+(S.name||'ikke valgt'));
 for(const p of PARTS)if(S.parts[p])o.push(p[0].toUpperCase()+p.slice(1)+` fra ${S.parts[p]} (${INFO[S.parts[p]][0]})`);
 if(S.cm.trim())o.push('Kommentar: '+S.cm.trim());return 'Valgene mine for logo og uttrykk\n'+o.join('\n')}
function paint(){
 for(const b of $$('.pick')){const on=S.parts[b.dataset.part]===b.dataset.k;b.setAttribute('aria-pressed',on);b.dataset.t??=b.textContent;b.textContent=on?'Valgt':b.dataset.t}
 for(const b of $$('.fav')){const on=S.fav===b.dataset.k;b.setAttribute('aria-pressed',on);b.textContent=on?'Favoritten din':'Dette er favoritten'}
 for(const b of $$('#nl button'))b.setAttribute('aria-pressed',S.name===b.dataset.n);
 const v=[['Favoritt',S.fav&&`${S.fav}, ${INFO[S.fav][0]}`],['Navn',S.name],...PARTS.map(p=>[p[0].toUpperCase()+p.slice(1),S.parts[p]&&`${S.parts[p]}, ${INFO[S.parts[p]][0]}`])];
 $('#sl').innerHTML=v.map(([a,b])=>`<div><dt>${a}</dt><dd class="${b?'':'no'}">${b||'Ikke valgt'}</dd></div>`).join('');const n=v.filter(x=>x[1]).length;$('#n').textContent=n||'';$('#ut').value=text();
 const pn=S.name||'Nine Home';$('#np').innerHTML=KS.map(k=>`<div class="${k} ${k==='C'?'mat':k==='B'?'grid':''}" style="background-color:var(--bg);${k==='D'&&!/^(Nine Home|Low Ground|One Way|Roll Call)$/.test(pn)?'--nd:20rem':''}">${`<i data-logo="${k}" data-m="full" data-n="${pn}"></i>`}</div>`).join('');logos($('#np'));
 $('#all').textContent=allOn?'Vis de opprinnelige navnene igjen':`Vis ${pn} i alle forslagene over`;
 $('#nn').textContent=/^(Nine Home)$/.test(pn)?'':'Prikkene i D er laget for Nine Home. Med andre navn ligger de på samme måte, men da forklarer ikke navnet hvorfor de er ni.'}
let allOn=false;
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.classList.contains('pick')){const p=b.dataset.part;if(S.parts[p]===b.dataset.k)delete S.parts[p];else S.parts[p]=b.dataset.k}
 else if(b.classList.contains('fav'))S.fav=S.fav===b.dataset.k?'':b.dataset.k;
 else if(b.dataset.n){S.name=S.name===b.dataset.n?'':b.dataset.n;if(allOn)names(true)}
 else if(b.id==='all'){allOn=!allOn;names(allOn)}
 else if(b.id==='rs'){S.fav=S.name='';S.parts={};S.cm=$('#cm').value='';$('#msg').textContent='Valgene er nullstilt.'}
 else if(b.id==='cp')return copy();
 else if(b.classList.contains('mv')){still=!still;for(const m of $$('.mv'))m.textContent=still?'Start bevegelsen':'Stopp bevegelsen';document.documentElement.classList.toggle('still',still);return}
 else return;
 save();paint()});
function names(on){for(const k of KS)shown[k]=on?(S.name||'Nine Home'):OWN[k];logos();setupA();setupD();setupE()}
$('#cm').value=S.cm;$('#cm').addEventListener('input',e=>{S.cm=e.target.value;save();$('#ut').value=text()});
async function copy(){const u=$('#ut'),m=$('#msg');u.value=text();let ok=false;try{await navigator.clipboard.writeText(u.value);ok=true}catch(e){try{u.focus();u.select();ok=document.execCommand('copy')}catch(e){}}
 if(ok)m.textContent='Kopiert. Lim det inn i chatten.';else{u.focus();u.select();m.textContent='Nettleseren sperret kopieringen. Teksten under er merket, så du kan kopiere den selv.'}}
// ---- motion
let still=false;const calm=matchMedia('(prefers-reduced-motion:reduce)'),go=k=>!still&&!calm.matches&&$(`.ts[data-ts=${k}]`).classList.contains('run');
new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle('run',e.isIntersecting)),{threshold:.1}).observe||0;
const io=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle('run',e.isIntersecting)),{threshold:.1});$$('.ts').forEach(t=>io.observe(t));
const nav=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)for(const a of $$('#nav a'))a.setAttribute('aria-current',a.getAttribute('href')==='#'+e.target.id)}),{rootMargin:'-30% 0px -65%'});$$('.dir,.plain').forEach(d=>nav.observe(d));
// A: noise, and the logo that loses its hold
{const c=document.createElement('canvas');c.width=c.height=180;const x=c.getContext('2d'),d=x.createImageData(180,180);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}x.putImageData(d,0,0);$('.A .noise').style.background=`url(${c.toDataURL()}) 0 0/270px`}
let Aq;function setupA(){const e=L.A.w[shown.A],b=e.l.find(l=>l[0]==='base')[1],c=$('.A canvas.lg'),W=1100,k=W/(e.vb[2]+260),h=Math.round((e.vb[3]+20)*k),o=document.createElement('canvas');c.width=o.width=W;c.height=o.height=h;c.setAttribute('aria-label',shown.A);const x=o.getContext('2d');x.scale(k,k);x.translate(-e.vb[0],-e.vb[1]+10);x.fillStyle='#e6e3ec';x.fill(new Path2D(b));Aq={c,o,k,h,W,y:-e.vb[1]+10};drawA(0)}
function drawA(b){const {c,o,k,h,W,y}=Aq,x=c.getContext('2d');x.clearRect(0,0,W,h);const y0=392-b*330,y1=560+b*150,n=Math.round((y1-y0)/21),r=(y1-y0)/n,Y=v=>(v+y)*k;
 const row=(a,z,dx)=>{a=Math.max(0,Y(a));z=Math.min(h,Y(z));if(z>a)x.drawImage(o,0,a,W,z-a,dx*k,a,W,z-a)};row(-y,y0,0);row(y1,900,0);
 for(let i=0;i<n;i++){const u=i/(n-1),j=b?(Math.random()-.5)*90*b:0;row(y0+i*r+3.5,y0+(i+1)*r-3.5,(150+b*110)*Math.pow(1-u,2.2)-24*Math.sin(u*Math.PI)+j+0)}}
let Ab=0,At=0;const CH=[5658,5695,5732,5769,5806,5843,5880,5917];
// D: the horizon tilts
let Dc=[];function setupD(){const s=$('.D .tilt svg');Dc=$$('circle',s).map(c=>({c,x:+c.getAttribute('cx'),y:+c.getAttribute('cy')}));const a=Dc[0],b=Dc[8];Dc.m=(a.x+b.x)/2;Dc.y=(a.y+b.y)/2;Dc.k=(a.y-b.y)/(b.x-a.x)}
function drawD(t){const k=Dc.k*Math.cos(t/5200)*(.82+.18*Math.cos(t/1900));for(const d of Dc)d.c.setAttribute('cy',(Dc.y-(d.x-Dc.m)*k).toFixed(1))}
// E: the front line
let Eq;const Er=[.3,-.7,.5,.9,-.4,.2,-.9,.6,-.2,.8,-.6,.1,.7,-.5,.4,-.8,.3,.6,-.3,.5,-.6,.2];
function setupE(){const t=$('.ts[data-ts=E]'),s=$('.fl',t),w=t.clientWidth,h=t.clientHeight,e=L.E.w[shown.E],b=e.l.find(l=>l[0]==='base')[1],m=w<700,lw=w*(m?.9:.8),k=lw/(e.vb[2]-240),gh=700*k,lx=w*(m?.05:.05)-(e.vb[0]+120)*k,ly=m?h*.16:h*.13;
 s.setAttribute('viewBox',`0 0 ${w} ${h}`);const p=Math.max(5,11*w/1200);s.innerHTML=`<defs><clipPath id="eu"><path/></clipPath><clipPath id="el"><path/></clipPath><pattern id="eh" width="${p}" height="${p}" patternUnits="userSpaceOnUse" patternTransform="rotate(-52)"><rect width="${p}" height="${p*.46}" fill="#c5d5ff"/></pattern></defs><g clip-path="url(#eu)"><rect width="${w}" height="${h}" fill="#1f4bb3"/><path transform="translate(${lx} ${ly}) scale(${k})" d="${b}" fill="#f4f6f2"/></g><g clip-path="url(#el)"><path transform="translate(${lx} ${ly}) scale(${k})" d="${b}" fill="url(#ehs)"/></g><path class="ln" fill="none" stroke="#f4f6f2" stroke-width="${Math.max(3,w/330)}" stroke-linejoin="miter"/>`;
 // the hatch must not grow with the letters
 const q=s.querySelector('#eh').cloneNode(true);q.id='ehs';q.setAttribute('patternTransform',`scale(${1/k}) rotate(-52)`);s.querySelector('defs').append(q);
 Eq={w,h,y:ly+gh*.62,a:gh*.15,u:$('#eu path'),l:$('#el path'),n:$('.ln',s),gh};drawE(0)}
function drawE(t){const {w,h,y,a,u,l,n,gh}=Eq,N=w<700?11:19,P=[];for(let i=0;i<=N;i++){const x=i/N,v=y-gh*.34*(x-.5)*Math.cos(t/9000)+a*(Er[i]*.55+.6*Math.sin(x*6+t/4300)+.25*Math.sin(x*15-t/3100+i));P.push((x*w).toFixed(1)+' '+v.toFixed(1))}
 const s='M'+P.join('L');u.setAttribute('d',s+`L${w} 0L0 0z`);l.setAttribute('d',s+`L${w} ${h}L0 ${h}z`);n.setAttribute('d',s)}
let last=0,T=0;function tick(t){requestAnimationFrame(tick);if(t-last<50)return;const dt=Math.min(100,t-last);last=t;T+=still?0:dt;
 if(go('A')){At+=dt;const c=At%10000,b=c>9000?Math.sin((c-9000)/1000*Math.PI):0;if(b||Ab){drawA(b);const g=$('.A .ts');$('.A .noise').style.opacity=.2+b*.7;$('.mhz',g).textContent=b?CH[Math.floor(c/90)%8]:5843;$('.lq',g).textContent=b?String(Math.round(98-b*80)).padStart(2,'0'):98}Ab=b}
 if(go('D'))drawD(T);if(go('E'))drawE(T)}
logos();paint();setupA();setupD();setupE();requestAnimationFrame(tick);
let rw=innerWidth;addEventListener('resize',()=>{if(innerWidth!==rw){rw=innerWidth;setupE()}});
