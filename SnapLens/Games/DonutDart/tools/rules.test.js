const {test}=require('node:test'),assert=require('node:assert/strict');
const {Run,radius}=require('../Assets/Scripts/Rules');
function shoot(x,hz=30){
 const g=new Run(()=>0);g.gap=34;g.angle=Math.atan(x/205);g.tap();
 for(let i=0;i<16*hz&&g.state==='fly';i++){g.tick(1/hz);g.tap();}
 return g;
}
test('each aperture is smaller and still reachable',()=>{
 for(let i=1;i<1000;i++)assert(radius(i)>0&&radius(i)<radius(i-1));
});
for(const hz of [15,30,60,120]){
 test('streaks and exact collision boundaries at '+hz+' fps',()=>{
   for(const n of [0,1,20,187,467,988,999,1000]){
     const pos=n===0?24:radius(n-1);
     for(const x of [pos,-pos]){
       const g=shoot(x,hz);assert.equal(g.state,'over');assert.equal(g.score,n);assert.equal(g.best,n);
     }
   }
 });
}
test('failure auto-retries, win waits for a tap, personal best survives',()=>{
 const g=shoot(-18);assert.equal(g.reason,'LEFT OF CENTER');const record=g.score;
 g.tick(1.61);assert.equal(g.state,'aim');assert.equal(g.score,0);assert.equal(g.best,record);
 const v=shoot(0);v.tick(3);assert.equal(v.state,'over');v.tap();assert.equal(v.state,'aim');assert.equal(v.best,1000);
});

const {project,face,plank,gapAt,clearance,gateTime}=require('../Assets/Scripts/Rules');
test('an angled throw cannot bypass a closed gate, even with a long time step',()=>{
 for(const dt of [gateTime,.5,3]){
   const g=new Run();g.gap=4;g.angle=0;g.tap();g.tick(dt);
   assert.equal(g.reason,'GAP CLOSED');assert(g.blocked);assert.equal(g.score,0);
 }
});
test('a tight plank can catch a throw that would otherwise score',()=>{
 const g=new Run();g.angle=Math.atan(12/205);g.gap=10;g.tap();
 const gap=g.gap,angle=g.angle;g.tick(gateTime/2);
 assert.equal(g.gap,gap);assert.equal(g.angle,angle);g.tick(gateTime);
 assert.equal(g.reason,'HIT THE PLANK');assert.equal(g.score,0);
 assert(Math.abs(project(angle,face))<radius(0));assert(Math.abs(project(angle,plank))+clearance>gap);
 assert(shoot(12).score>0);
});
test('the slot narrows and reopens and its maximum width shrinks',()=>{
 assert(gapAt(0)>gapAt(1.6));assert(gapAt(3.2)>gapAt(1.6));assert(gapAt(3.2)<gapAt(0));
});
test('a perfect throw is reachable with an actual timed tap',()=>{
 for(const hz of [15,30,60,120]){
   const g=new Run();
   for(let i=0;i<30*hz&&g.state==='aim';i++){
      g.tick(1/hz);
      if(g.gold&&Math.abs(project(g.angle,face))<=radius(999)&&g.gap>clearance+2)g.tap();
   }
   assert.equal(g.state,'fly');for(let i=0;i<16*hz;i++)g.tick(1/hz);
   assert.equal(g.score,1000);assert(g.cleared);
 }
});

test('one visible gold opportunity per six passes, with ordinary points otherwise',()=>{
 const {sweepTime}=require('../Assets/Scripts/Rules');assert.equal(sweepTime,1.6);
 for(let gold=0;gold<6;gold++){
   let perfect=0;
   for(let i=0;i<12;i++){
      const g=new Run(()=>(gold+.5)/6);g.tick((i+.5)*sweepTime);
      assert.equal(g.gold,i%6===gold);g.tap();g.tick(15);
      assert.equal(g.score,g.gold?1000:999);if(g.score===1000)perfect++;
   }
   assert.equal(perfect,2);
 }
});
test('normal and gold passes both score by accuracy and can miss',()=>{
 for(const value of [0,.6]){
   const g=new Run(()=>value);g.tick(.75);g.tap();g.tick(15);
   assert(g.score>0&&g.score<999);const m=new Run(()=>value);m.tap();m.tick(1);assert.equal(m.score,0);
 }
});
