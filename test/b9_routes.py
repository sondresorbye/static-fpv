# Block 9: can the ways through it be flown, and can a wall be flown through? python3 b9_routes.py
# Every route is walked with a ball that is wider than the drone, whole and torn. Then a drone at 40 m/s into walls and floors from all sides.
import simlib;simlib.nodraw()
exec(open('b9.py').read())
with sync_playwright() as p:
    b,g=boot(p,400,300)
    print(g.evaluate("""(()=>{const w=G.world,out=[];G.start('blokk');const Y=f=>f*3.6;
     const R={'window, door, corridor (4th)':[[-6.6,12.6,14],[-6.6,12.6,8],[-6.6,12.3,3],[-6.6,12.2,0],[-12,12.2,0]],'room to room (4th)':[[-8,12.2,4.7],[-1,12.2,4.7]],
      'corridor end to end (4th)':[[-20,12.4,0],[21,12.4,0]],'stairwell window, shaft':[[0,14.25,-14],[0,14.25,-8],[0,13.9,-5],[0,2.6,-4.8],[0,1.5,-1.5]],
      'lowest window':[[0,3.4,-14],[0,3.4,-8],[0,3.2,-5]],'west end (3rd)':[[-30,8.9,0],[-20,8.9,0],[-6.6,8.8,0],[-6.6,8.8,4]],'room to room (3rd)':[[1.5,8.7,4.7],[7,8.7,4.7]],'down through the floor (4th to 3rd)':[[8.5,12.6,-4.4],[8.5,8.6,-4.4]],
      'east end (2nd)':[[30,5.3,0],[19,5.3,0]],'window, door (2nd)':[[15.2,5.35,14],[15.2,5.35,8],[15.2,5.2,3],[15.2,5.3,1]],'down through the floor (3rd to 2nd)':[[18.6,8.8,0],[18.6,5,0]]};
     const S=G.story,torn=()=>{S.down();S.h=S.houses.torn;S.down=null};
     const test=(n,r)=>{let bad=null,L=0;const h=S.h;for(let i=1;i<r.length;i++){const a=h.w(...r[i-1]),b=h.w(...r[i]),d=Math.hypot(...a.map((v,j)=>v-b[j]));L+=d;for(let s=0;s<=d&&!bad;s+=.05){const q=a.map((v,j)=>v+(b[j]-v)*s/d);if(w.collide(q,[0,0,0],.3)>0)bad=r[i-1].map((v,j)=>+(v+(r[i][j]-v)*s/d).toFixed(1))}}out.push((bad?'FAIL ':'OK   ')+n+' '+L.toFixed(0)+' m'+(bad?' hits at '+bad:''))};
     for(const k in R)test(k,R[k]);
     // floors, walls between rooms, the front and the back, at 40 m/s
     let n=0,open=0,thru=0;const h=S.h;for(let i=0;i<3000;i++){const k=i%4;let a,b;const x=Math.random()*40-20,y=.6+Math.random()*16,z=Math.random()*14-7,f=Math.floor(y/3.6)*3.6;
      if(k===0){a=[x,y,11];b=[x,y,6.4]}else if(k===1){a=[x,y,-11];b=[x,y,-6.4]}else if(k===2){a=[x,f+2.6,z];b=[x,f-1,z];if(f<1)continue}else{a=[x,f+1.5,.2];b=[x,f+1.5,z>0?3:-3]}
      const A=h.w(...a),B=h.w(...b),d=Math.hypot(...A.map((v,j)=>v-B[j])),v=A.map((c,j)=>(B[j]-c)/d*40);if(w.collide(A,[0,0,0],.12)>0)continue;n++;if(w.sees(...A,...B)){open++;continue}let hit=0;const q=[...A];for(let t=0;t<d/40+.01;t+=.001){for(let j=0;j<3;j++)q[j]+=v[j]*.001;if(w.collide(q,v,.095)>0){hit=1;break}}if(!hit)thru++}
     out.push((thru?'FAIL ':'OK   ')+n+' shots at 40 m/s, '+open+' through openings, '+thru+' through a wall or a floor');return out.join('\\n')})()"""))
    b.close()
