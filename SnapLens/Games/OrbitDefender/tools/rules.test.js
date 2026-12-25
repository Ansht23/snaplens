const {test}=require('node:test'),assert=require('node:assert/strict');
const {Run,origin,limit,entry,maxRocks,speedFactor}=require('../Assets/Scripts/Rules');
function empty(){
 let s=4242;const g=new Run(()=>{s=s*16807%2147483647;return s/2147483647});
 g.round();g.rocks=[];g.next=Infinity;return g;
}
for(const hp of [1,2,3])test(hp+' armor, score only on the killing shot',()=>{
 const g=empty();g.add(0,hp,160,31);
 for(let i=0;i<hp;i++){
    g.press(0,270);g.release();
    if(i+1<hp){assert.equal(g.score,0);assert.equal(g.rocks[0].hp,hp-i-1);}
    for(let j=0;j<6;j++)g.tick(1/30);
 }
 assert.equal(g.score,hp*10);assert.equal(g.best,g.score);assert.equal(g.kills,1);assert(!g.rocks.length);
});
test('laser hits the nearest rock and ignores rocks behind the ship',()=>{
 const g=empty();g.add(0,1,170);g.add(0,3,107);g.add(limit,1,72);
 g.press(0,300);assert.deepEqual(g.rocks.map(r=>r.hp),[1,2,1]);assert.equal(g.score,0);
 g.release();g.tick(.19);g.press(-144,origin);
 assert.equal(g.events.at(-1).kind,'laser');
});
test('direct aiming at both edges covers exactly 120 degrees',()=>{
 assert(Math.abs(2*limit*180/Math.PI-120)<.00001);
 for(const sign of [-1,1]){
    const g=empty(),a=sign*limit;g.add(a,1,116);
    g.press(Math.sin(a)*116,origin-Math.cos(a)*116);
    assert(Math.abs(g.dir-a)<1e-6);assert.equal(g.score,10);
    g.point(sign*300,750);assert(Math.abs(g.dir)<=limit);
 }
});
test('spawn distribution reaches both extremes, avoids the protected sector and ramps up',()=>{
 const g=empty();let lo=0,hi=0,early=0,late=0,first=0,last=0;
 for(let i=0;i<1200;i++){
    g.wave=i<600?1:17;g.next=0;g.rocks=[];g.spawn();const r=g.rocks[0];
    assert(r.a>=-limit&&r.a<=limit);assert(r.range===entry(r.a,r.r));
    lo=Math.min(lo,r.a);hi=Math.max(hi,r.a);
    if(i<600){early+=r.speed;first+=g.next;}else{late+=r.speed;last+=g.next;}
 }
 assert(lo< -limit+.02&&hi>limit-.02);assert(Math.abs(late/early-1)<.25&&last<first*.91);
});
test('one life per collision regardless of armor, third ends game, replay keeps best',()=>{
 const g=empty();g.score=g.best=60;
 for(let i=1;i<=3;i++){
    g.add(.25,i,40,60);g.tick(.1);assert.equal(g.lives,3-i);
    assert.equal(g.state,i===3?'over':'play');
 }
 assert.equal(g.score,60);assert.equal(g.events.filter(e=>e.kind==='impact').length,3);
 g.press(100,300);assert.equal(g.state,'over');g.tick(.60);
 g.press(146,588);assert.equal(g.state,'play');assert.equal(g.lives,3);assert.equal(g.score,0);assert.equal(g.best,60);
});
test('simultaneous impacts stop at zero and further shots stop',()=>{
 const g=empty();for(let i=0;i<5;i++)g.add(i*.45,2,42,55);
 g.hold=true;g.tick(.1);assert.equal(g.state,'over');assert.equal(g.lives,0);assert(!g.hold);
 for(let i=0;i<10;i++)g.tick(.1);assert.equal(g.lives,0);assert.equal(g.score,0);
});
for(const hz of [15,30,60,120]){
 test('sustained fire, release, and survival at '+hz+' fps',()=>{
    const g=empty();g.press(0,240);for(let i=0;i<hz;i++)g.tick(1/hz);
    assert.equal(g.events.length,6);g.release();g.tick(.1);assert.equal(g.events.length,6);
    g.round();
    for(let i=0;i<hz*90;i++){
        if(g.rocks.length){
            const m=g.rocks.reduce((a,b)=>a.range<b.range?a:b);
            const x=m.range*Math.sin(m.a),y=origin-m.range*Math.cos(m.a);
            if(!g.hold)g.press(x,y);else g.point(x,y);
        }
        g.tick(1/hz);assert(g.rocks.length<=maxRocks);assert.equal(g.state,'play');
    }
    assert(g.score>800&&g.wave>=6);
 });
}

test('the ship sits below the enlarged field and every direct touch uses the same aiming geometry',()=>{
 const g=empty();assert(origin>610);assert(entry(0,18)>400);
 for(const x of [-124,-50,0,50,124]){
    for(const y of [260,495,545,582,621]){
        g.point(x,y);assert(Math.abs(g.dir-Math.max(-limit,Math.min(limit,Math.atan2(x,origin-y))))<1e-9);
    }
 }
});
test('shooting a floating coin doubles every armor class and expiry restores the base score',()=>{
 const g=empty();g.nextPower=.1;g.tick(.1);assert(g.power);
 g.press(g.power.x,g.power.y);g.release();assert.equal(g.boost,10);assert(!g.power);
 assert.equal(g.score,0);assert.equal(g.events[0].kind,'power');
 let total=0;
 for(const hp of [1,2,3]){
    g.add(0,hp,200,20);
    for(let j=0;j<hp;j++){g.tick(.2);g.press(0,300);g.release();}
    total+=hp*20;assert.equal(g.score,total);
 }
 g.tick(8.79);assert(g.boost>0);g.tick(.01);assert.equal(g.boost,0);
 g.add(0,1,200,10);g.press(0,280);assert.equal(g.score,130);assert.equal(g.best,130);
});
test('exact ten second duration at 15, 30, 60 and 120 fps',()=>{
 for(const hz of [15,30,60,120]){
    const g=empty();g.nextPower=0;g.tick(1/hz);
    g.press(g.power.x,g.power.y);g.release();
    for(let i=0;i<hz*10-1;i++)g.tick(1/hz);
    assert(g.boost>0);g.tick(1/hz);assert.equal(g.boost,0);
 }
});
test('nearer objects block coins, missed coins leave safely and can respawn',()=>{
 const g=empty();g.nextPower=0;g.tick(.05);
 const p=g.power;g.add(Math.atan2(p.x,origin-p.y),1,120,1);
 g.press(p.x,p.y);g.release();assert.equal(g.score,10);assert(g.power);assert.equal(g.boost,0);
 for(let i=0;i<103;i++)g.tick(.05);
 assert(!g.power);assert.equal(g.lives,3);assert.equal(g.boost,0);
 for(let i=0;i<132;i++)g.tick(.05);assert(g.power);
});
test('a new round never inherits active double points',()=>{
 const g=empty();g.boost=9;
 for(let i=0;i<3;i++)g.add(.3,1,40,40);
 g.tick(.05);assert.equal(g.state,'over');assert.equal(g.boost,0);
 g.tick(.61);g.press(0,300);assert.equal(g.score,10);assert.equal(g.lives,3);
});

test('four waves per step, constant increments and a 32 percent cap',()=>{
 for(let w=1;w<50;w++){
   const expected=w<=4?1:w<=8?1.08:w<=12?1.16:w<=16?1.24:1.32;
   assert(Math.abs(speedFactor(w)-expected)<1e-9);
 }
});
test('in-flight speed steps at wave five through 5000 points and resets on replay',()=>{
 const g=empty();g.add(-1,1,150,40);g.score=5000;
 g.t=59.8;g.tick(.1);assert.equal(g.wave,4);assert.equal(g.rocks[0].range,146);
 g.tick(.1);assert.equal(g.wave,5);assert.equal(g.rocks[0].range,146-4*1.08);
 g.round();assert.equal(speedFactor(g.wave),1);
});

test('an actual kill crossing 5000 accelerates in-flight rocks once, not per point',()=>{
 const g=empty();g.score=5000;g.add(-1,1,165,40);g.add(0,1,150,40);
 g.tick(.1);assert.equal(g.rocks[0].range,161);
 g.press(0,290);g.release();assert.equal(g.score,5010);
 g.tick(.1);assert.equal(g.rocks[0].range,161-4.8);
 for(const wave of [1,5,9,13,17,99]){
    assert.equal(speedFactor(wave,5000),speedFactor(wave));
    assert.equal(speedFactor(wave,5001),speedFactor(wave)*1.2);
    assert.equal(speedFactor(wave,100000),speedFactor(wave,5001));
 }
});
test('above 5000 each third spawn adds a separated partner, and replay starts fresh',()=>{
 const g=empty();g.random=()=>.65;g.wave=17;g.score=5000;
 for(let i=0;i<6;i++){
    g.rocks=[];g.next=0;g.spawn();assert.equal(g.rocks.length,1);
 }
 const normal=g.next;g.score=5010;
 for(let i=1;i<=12;i++){
    g.rocks=[];g.next=0;g.spawn();
    assert.equal(g.next,normal*.9);
    assert.equal(g.rocks.length,i%3===0?2:1);
    if(i%3===0){
        const [a,b]=g.rocks.map(r=>r.a);
        assert(a*b<=0&&Math.abs(a-b)>=.60-1e-8&&Math.abs(b)<=limit);
    }
 }
 g.best=g.score;g.round();assert.equal(g.hardSpawns,0);assert.equal(g.score,0);
 g.rocks=[];g.next=0;g.spawn();assert.equal(g.rocks.length,1);
 assert(g.next>normal);assert.equal(g.best,5010);
});
test('extra spawns never overflow the nine rock render pool',()=>{
 const g=empty();g.score=8000;g.hardSpawns=2;g.next=0;
 for(let i=0;i<maxRocks-1;i++)g.add(-.9+i*.2,1);
 g.spawn();g.spawn();
 assert.equal(g.rocks.length,maxRocks);assert.equal(g.spawned,1);
});
for(const hz of [15,30,60,120])test('late waves can be defended with accurate fire at '+hz+' fps',()=>{
 const g=empty();g.t=240;g.score=5010;g.next=0;
 for(let i=0;i<hz*60;i++){
   if(g.rocks.length){
      const first=g.rocks.reduce((a,b)=>(a.range-a.r-22)/a.speed<(b.range-b.r-22)/b.speed?a:b);
      const x=first.range*Math.sin(first.a),y=origin-first.range*Math.cos(first.a);
      if(g.hold)g.point(x,y);else g.press(x,y);
   }
   g.tick(1/hz);assert(g.rocks.length<=maxRocks);assert.equal(g.state,'play');
 }
 assert(g.spawned>=99&&g.kills>90);
});

test('no asteroid or laser points below the horizon',()=>{
 const g=empty();
 for(const sign of [-1,1]){
    g.point(sign*70,origin+50);assert.equal(g.dir,sign*limit);
    g.add(sign*3,2);assert.equal(g.rocks.at(-1).a,sign*limit);
 }
});

function collect(kind){
 const g=empty();g.powerIndex=['boost','shield'].indexOf(kind);g.nextPower=0;g.tick(.01);
 assert.equal(g.power.kind,kind);g.press(g.power.x,g.power.y);g.release();
 assert.equal(g[kind],10);return g;
}
test('the shield intercepts every asteroid, gives no points and then expires',()=>{
 const g=collect('shield');
 for(let i=0;i<5;i++)g.add(-1+i*.4,3,72,30);
 g.tick(.1);assert.equal(g.rocks.length,0);assert.equal(g.lives,3);assert.equal(g.score,0);
 assert.equal(g.events.filter(e=>e.kind==='deflect').length,5);
 for(let i=0;i<99;i++)g.tick(.1);assert.equal(g.shield,0);
 g.add(0,3,49,30);g.tick(.1);assert.equal(g.lives,2);
});
test('ten seconds of real time for each pickup, cleared on replay',()=>{
 for(const kind of ['boost','shield'])for(const hz of [15,30,60,120]){
    const g=collect(kind);
    for(let i=0;i<10*hz-1;i++)g.tick(1/hz);
    assert(g[kind]>0);g.tick(1/hz);assert.equal(g[kind],0);
    const replay=collect(kind);replay.round();assert.equal(replay[kind],0);
 }
});
test('a missed power-up rotates to the next type',()=>{
 const g=empty(),seen=[];
 for(let i=0;i<400;i++){
    g.tick(.1);if(g.power&&g.power.age===.1)seen.push(g.power.kind);
 }
 assert.deepEqual(seen,['boost','shield','boost','shield']);
});
