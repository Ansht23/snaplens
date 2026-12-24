const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../Assets/Scripts/Cricket');
function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
function match(){return new C.Match('Medium',()=>0);}
function finishFirst(m,run=0){while(m.phase==='first')m.deliver({runs:run});m.resume();}
test('six legal balls per over, twelve per innings, extras excluded',()=>{
 const m=match();m.deliver({extra:'wide'});m.deliver({extra:'noBall',runs:4});
 assert.equal(m.current().runs,6);assert.equal(m.current().extras,2);assert.equal(m.current().balls,0);
 for(let i=0;i<6;i++)m.deliver({});assert.equal(C.overs(m.current().balls),'1.0');
 for(let i=0;i<6;i++)m.deliver({});assert.equal(m.phase,'interval');assert.equal(m.target,7);assert.equal(C.overs(m.current().balls),'2.0');
 assert.throws(()=>m.deliver({}));m.resume();assert.equal(m.current().team,'CPU');assert.equal(m.current().balls,0);
});
test('ten wickets end innings and no further scoring is accepted',()=>{const m=match();for(let i=0;i<10;i++)m.deliver({wicket:true,runs:4});assert.equal(m.phase,'interval');assert.equal(m.current().runs,0);assert.equal(m.current().wickets,10);assert.throws(()=>m.deliver({runs:6}));});
test('no-ball and following legal free hit cannot dismiss, wides retain free hit',()=>{const m=match();m.deliver({extra:'noBall',wicket:true,runs:6});m.deliver({extra:'wide',wicket:true});assert.equal(m.current().freeHit,true);m.deliver({wicket:true});assert.equal(m.current().wickets,0);assert.equal(m.current().freeHit,false);m.deliver({wicket:true});assert.equal(m.current().wickets,1);});
test('target reached by extra ends chase immediately',()=>{const m=match();finishFirst(m);m.deliver({extra:'wide'});assert.equal(m.phase,'result');assert.equal(m.result.winner,'CPU');assert.equal(m.current().balls,0);assert.throws(()=>m.deliver({runs:6}));});
test('tie, successful chase, defended total and all-out tie',()=>{
 let m=match();finishFirst(m);for(let i=0;i<12;i++)m.deliver({});assert.equal(m.result.winner,'TIE');
 m=match();finishFirst(m,1);m.deliver({runs:6});m.deliver({runs:6});assert.equal(m.phase,'second');m.deliver({runs:1});assert.equal(m.result.winner,'CPU');
 m=match();finishFirst(m,1);for(let i=0;i<12;i++)m.deliver({});assert.equal(m.result.winner,'YOU');assert.equal(m.result.margin,'by 12 runs');
 m=match();finishFirst(m);for(let i=0;i<10;i++)m.deliver({wicket:true});assert.equal(m.result.winner,'TIE');
});
test('timing grades, outcome branches and invalid scores',()=>{
 assert.equal(C.timing(0,'Hard'),'PERFECT');assert.equal(C.timing(0.11,'Medium'),'GOOD');assert.equal(C.timing(0.15,'Medium'),'LATE');assert.equal(C.timing(-1,'Easy'),'EARLY');assert.equal(C.timing(1,'Easy'),'LATE');assert.equal(C.timing(null,'Easy'),'NO SHOT');
 assert.equal(C.batting('PERFECT',()=>0).runs,6);assert.equal(C.batting('PERFECT',()=>0.6).runs,4);assert.equal(C.batting('NO SHOT',()=>0).wicket,true);
 assert.equal(C.bowling(0,'Easy',()=>0.1).extra,'wide');assert.equal(C.bowling(0,'Easy',()=>0.2).extra,'noBall');
 assert.throws(()=>match().deliver({extra:'wide',runs:4}));assert.throws(()=>match().deliver({runs:-1}));
});
test('6000 seeded full matches: both roles, bounded score, legal totals and correct winners',()=>{
 const tosses=new Set();for(let seed=1;seed<=6000;seed++){
  const random=rng(seed),level=['Easy','Medium','Hard'][seed%3],m=new C.Match(level,random);tosses.add(m.first);let deliveries=0;
  while(m.phase!=='result'){
   if(m.phase==='interval'){m.resume();continue;}
   const s=m.current(),ball=C.delivery(level,random);
   const o=s.team==='YOU'?C.strike(ball,random()*0.55-0.275,level,random):C.release(ball,random()*2-1,level,random);
   m.deliver(o);assert(s.balls<=12);assert(s.wickets<=10);assert(s.runs>=0);assert(++deliveries<200);
   assert.equal(s.balls,s.history.filter(x=>!x.extra).length);assert.equal(s.runs,s.history.reduce((a,x)=>a+x.runs+(x.extra?1:0),0));
  }
  assert(m.innings.every(s=>s.history.length>0));assert.notEqual(m.innings[0].team,m.innings[1].team);
  const [a,b]=m.innings;assert.equal(m.result.winner,a.runs===b.runs?'TIE':a.runs>b.runs?a.team:b.team);
 }assert.equal(tosses.size,2);
});
test('the ball lands on the road once, approaching or receding with the camera end',()=>{
 const r=rng(97);
 for(const batting of [true,false])for(let i=0;i<100;i++){
  const d=C.delivery('Medium',r);
  if(!batting)C.release(d,r()*2-1,'Medium',r);
  const start=C.trajectory(d,0,batting),bounce=C.trajectory(d,d.bounce,batting),end=C.trajectory(d,1,batting);
  assert.equal(start.scale<end.scale,batting);
  assert.equal(start.ground<bounce.ground,batting);
  assert.equal(bounce.ground<end.ground,batting);
  assert(Math.abs(bounce.ground-bounce.y-6*bounce.scale)<1e-6);
  for(const p of [0,d.bounce-0.05,d.bounce+0.05,1]){
   const b=C.trajectory(d,p,batting);assert(b.y+6*b.scale<b.ground);
  }
 }
});
test('centered strikes clear the boundary, a missed straight ball hits the wicket and wides remain dead',()=>{
 const d={line:-12,extra:null},r=rng(23);
 assert.equal(C.strike(d,0,'Medium',r).runs,6);
 assert.equal(C.strike(d,-0.055,'Medium',r).runs,4);
 assert.equal(C.strike(d,null,'Medium',r).wicket,true);
 assert.equal(C.strike({...d,line:17},null,'Medium',r).wicket,false);
 assert.deepEqual(C.strike({...d,extra:'wide'},0,'Medium',r),{extra:'wide',runs:0});
});
test('perfect batting outperforms good; accurate bowling reduces AI scoring',()=>{
 for(const level of Object.keys(C.LEVELS)){
  let perfect=0,good=0,accurate=0,loose=0;const r=rng(17);
  for(let i=0;i<10000;i++){const q=r();perfect+=C.batting('PERFECT',()=>q).runs||0;good+=C.batting('GOOD',()=>q).runs||0;accurate+=C.bowling(1,level,()=>q).runs||0;loose+=C.bowling(0,level,()=>q).runs||0;}
  assert(perfect>good);assert(accurate<loose);
 }
});
