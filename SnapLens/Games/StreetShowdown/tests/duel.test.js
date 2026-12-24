const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Duel,flightPoint}=require('../Assets/Scripts/Duel');
function advance(g,t){for(let left=t;left>1e-8;left-=.02)g.tick(Math.min(.02,left));}
function playing(){const g=new Duel(()=>.5);g.start();advance(g,1.3);return g;}
function hit(g){g.shots++;g.enemyHidden=false;g.resolve({side:'you',power:.7,x:g.enemyX});}

test('start, round countdown, and a complete downward drag fire once',()=>{
 const g=new Duel(()=>.5);assert.equal(g.beginAim(0,450),false);g.start();assert.equal(g.phase,'ready');
 advance(g,1.3);assert.equal(g.phase,'playing');g.beginAim(0,450);g.moveAim(-10,551.5);
 assert(Math.abs(g.power-.7)<1e-8);assert.equal(g.aimX,6.5);assert(g.release());
 assert.equal(g.shots,1);assert.equal(g.balls.length,1);assert(!g.release());assert(!g.beginAim(0,450));
 advance(g,.81);assert(g.beginAim(0,450));
});
test('taps, upward pulls and canceled drags do not consume throws',()=>{
 const g=playing();g.beginAim(0,400);assert(!g.release());
 g.beginAim(0,400);g.moveAim(0,350);assert(!g.release());
 g.beginAim(0,400);g.moveAim(0,500);g.cancelAim();assert(!g.release());assert.equal(g.shots,0);
});
test('low, high, off-target and covered throws miss; exposed target loses one health',()=>{
 const g=playing();for(const ball of [{power:.2,x:0},{power:.95,x:0},{power:.7,x:80}])g.resolve({side:'you',...ball});
 g.enemyHidden=true;g.resolve({side:'you',power:.7,x:g.enemyX});assert.equal(g.enemyHp,4);
 hit(g);assert.equal(g.enemyHp,3);assert.equal(g.hits,1);assert.equal(g.score,300);
});
test('holding hide cancels an aim, blocks damage and prevents shooting',()=>{
 const g=playing();g.beginAim(0,400);g.moveAim(0,500);g.setHidden(true);
 assert(!g.aiming);assert(!g.release());assert(!g.beginAim(0,400));
 g.resolve({side:'opponent',x:0});assert.equal(g.hp,4);assert.equal(g.enemyHits,0);
 g.setHidden(false);g.resolve({side:'opponent',x:0});assert.equal(g.hp,3);assert.equal(g.enemyHits,1);
});
test('best of three ends at two wins, preserving hits, accuracy and best score',()=>{
 const g=playing();g.shots=2;
 for(let round=0;round<2;round++){
  for(let n=0;n<4;n++)hit(g);
  assert.equal(g.phase,'roundEnd');assert.equal(g.balls.length,0);advance(g,3.1);
 }
 assert.equal(g.phase,'won');assert.equal(g.wins,2);assert.equal(g.losses,0);
 assert.equal(g.hits,8);assert.equal(g.score,2400);assert.equal(g.accuracy(),80);assert.equal(g.best,2400);
 const id=g.matchId;g.start();assert.equal(g.matchId,id+1);assert.equal(g.best,2400);assert.equal(g.score,0);assert.equal(g.shots,0);
});
test('a split match proceeds to round three; defeat ends the match',()=>{
 const g=playing();for(let n=0;n<4;n++)hit(g);advance(g,3.1);
 for(let n=0;n<4;n++)g.resolve({side:'opponent',x:0});advance(g,3.1);
 assert.equal(g.round,3);assert.equal(g.phase,'playing');assert.equal(g.hp,4);
 for(let n=0;n<4;n++)g.resolve({side:'opponent',x:0});advance(g,2);
 assert.equal(g.phase,'lost');assert.equal(g.losses,2);assert.equal(g.score,1200);
});
test('automatic opponent attacks on its timer and cover protects the human',()=>{
 const g=playing();g.setHidden(true);advance(g,10);
 assert.equal(g.hp,4);assert.equal(g.phase,'playing');assert(g.noticeId>2);
 g.setHidden(false);advance(g,25);assert(g.losses>=1);
});
test('paused leaderboard view freezes combat and a finished round ignores late collisions',()=>{
 const g=playing();g.paused=true;const t=g.time;advance(g,10);assert.equal(g.time,t);assert(!g.beginAim(0,400));
 g.paused=false;for(let n=0;n<4;n++)hit(g);const hp=g.hp;g.resolve({side:'opponent',x:0});assert.equal(g.hp,hp);
});
test('aim preview and throw share the same arc and end point',()=>{
 const ball={side:'you',x:17,power:.7,t:.9,duration:.9};
 assert.deepEqual(flightPoint(ball),flightPoint(ball,1));assert.equal(flightPoint(ball).x,17);assert.equal(flightPoint(ball).y,331);
 assert(flightPoint(ball,.5).y<440);assert.equal(flightPoint({...ball,power:.2}).y,496);
 const incoming=flightPoint({side:'opponent',fromX:10,x:0,t:1.05,duration:1.05});assert.equal(incoming.y,550);
});
