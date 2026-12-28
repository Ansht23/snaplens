const assert=require('node:assert/strict');
const {Game}=require('../Assets/Game'),{draw}=require('../Assets/Draw');
let now=new Date(2026,11,31,23,59,58),saved={},offer,requests=0;
const io={read:k=>saved[k]||0,write:(k,v)=>saved[k]=v,now:()=>now,sound:()=>{},offer:cb=>{requests++;offer=cb}};
function check(g){
    let count=0;
    draw(g,(c,p)=>{assert(p.every(Number.isFinite));count++},(k,v)=>assert(!/undefined|NaN/.test(v)));
    assert(count<700);
}
function play(g,angle=45,power=1){
    assert.equal(g.phase,'angle');
    let used=g.used;
    g.tick(Math.acos((45-angle)/35)/g.aimRate);g.tap();g.tap();
    assert.equal(g.phase,'power');assert.equal(g.used,used);
    g.tick((power/g.powerRate<=.12?2-power:power)/g.powerRate);g.tap();assert.equal(g.used,used+(g.plus?0:1));
    assert.equal(g.phase,'throw');check(g);
    for(let i=0;i<280&&g.phase!=='result';i++){g.tick(1/30);if(i%7===0)check(g)}
    assert.equal(g.phase,'result');assert.equal(g.y,0);check(g);
    return g.score;
}
let g=new Game(io);check(g);let top=play(g);assert.equal(top,10323);
g=new Game(io);assert.equal(g.used,1);assert.equal(g.best,top);
assert(play(g,15,.4)<top);g.tap(true);play(g,80,.99);assert.equal(g.used,3);
g=new Game(io);assert.equal(g.phase,'locked');check(g);
g.tap(false);assert.equal(requests,0);g.tap(true);g.tap(true);assert.equal(requests,1);
offer(false);assert.equal(g.phase,'locked');g.tap(true);offer(true);
for(let i=0;i<6;i++){play(g);g.tap(true)}
assert.equal(saved.quota,202612313);
g=new Game(io);assert.equal(g.phase,'locked');g.access(true);assert.equal(g.phase,'angle');
g=new Game(io);now=new Date(2027,0,1);g.refresh();assert.equal(g.used,0);assert.equal(g.best,top);
play(g);assert.equal(saved.quota,202701011);
console.log('PASS: two taps, trajectory, distance scoring, rendering, quota, reload, personal best, decline, upgrade, subscriber, year rollover');
// Exercise the Lens adapter against simulated native responses.
const vm=require('vm'),fs=require('fs');
function session(eligible){
    let calls=[],events={},storage={jav1_quota:202612313};
    const ctx={require:id=>require('../Assets/'+id),Date:class extends Date{constructor(...args){super(...(args.length?args:[2026,11,31,18]))}},
        print:()=>{},RemoteApiRequest:{create:()=>({})},getDeltaTime:()=>1,
        script:{getSceneObject:()=>({}),createEvent:n=>({bind:f=>events[n]=f}),
            camera:{getOrthographicSize:()=>({x:10,y:20})},
            lensPlus:{performApiRequest:(req,cb)=>calls.push([req.endpoint,cb])}},
        global:{deviceInfoSystem:{isEditor:()=>false},touchSystem:{},persistentStorageSystem:{store:{getInt:k=>storage[k]||0,putInt:(k,v)=>storage[k]=v}}}};
    vm.runInNewContext(fs.readFileSync('Assets/Javelin.js','utf8'),ctx);
    ctx.render=()=>{};events.OnStartEvent();
    const [name,respond]=calls.shift();assert.equal(name,'is_user_eligible_for_exclusive_lens');
    respond({statusCode:1,body:JSON.stringify({eligible})});
    return {game:ctx.game,calls,events,script:ctx.script};
}
let a=session(true);assert(a.game.plus);assert.equal(a.game.phase,'angle');
a=session(false);assert.equal(a.game.phase,'locked');a.game.tap(true);
let [api,reply]=a.calls.shift();assert.equal(api,'show_exclusive_lens_upsell');
reply({statusCode:1,body:'{"subscribed":false}'});assert(!a.game.plus);
a.game.tap(true);a.calls.shift()[1]({statusCode:2,metadata:{error:'too_soon'}});assert(!a.game.plus);
a.game.tap(true);let late=a.calls.shift()[1];for(let i=0;i<91;i++)a.events.UpdateEvent();
late({statusCode:1,body:'{"subscribed":true}'});assert(!a.game.plus&&!a.game.busy);
a.game.tap(true);a.calls.shift()[1]({statusCode:1,body:'{"subscribed":true}'});assert(a.game.plus);
console.log('PASS: simulated native eligibility, cancellation, API error, timeout, retry and upgrade');
const b=session(true),scores=[];
let opened=0;
b.script.leaderboardModule={
    submitScore:(cm,done)=>{scores.push(cm);done()},
    show:done=>{opened++;done()}
};
let first=play(b.game,40,.64);b.game.touch(0,591);
assert.equal(opened,1);assert.equal(b.game.phase,'result');
b.game.touch(0,485);play(b.game,11,.23);assert.equal(b.game.best,first);
assert.deepEqual(scores,[first]);
b.game.touch(0,485);let improved=play(b.game,44,1);
assert.deepEqual(scores,[first,improved]);assert.equal(b.game.previous,first);
const labels={};draw(b.game,()=>{},(k,v)=>labels[k]=v);
assert.equal(labels.challenge,'Can you beat my '+(improved/100).toFixed(2)+' m?');
assert.match(labels.hint,/Improved/);
const c=session(false);c.script.leaderboardModule=b.script.leaderboardModule;
c.game.touch(0,591);assert.equal(opened,2);assert.equal(c.calls.length,0);
assert.equal(c.game.used,3);assert.equal(c.game.phase,'locked');
c.script.leaderboardModule={show:(ok,fail)=>fail('unavailable')};
c.game.touch(0,591);assert.match(c.game.boardNote,/unavailable/);
console.log('PASS: best-only submissions, improvement, challenge text, panel after trial limit, panel failure');
for(const fps of [30,60,120]){
    for(let i=0;i<=100;i++){
        const trial=new Game({...io,read:()=>0,write:()=>{},random:()=>i/100});
        const aim=Math.acos((45-trial.optimum)/35)/trial.aimRate;
        const frames=Math.round(aim*fps);
        for(let j=0;j<frames;j++)trial.tick(1/fps);
        trial.tap();
        for(let j=0;j<Math.round(fps/trial.powerRate);j++)trial.tick(1/fps);
        trial.tap();
        assert(trial.perfect);
        trial.tick(.43);trial.tick(10);assert.equal(trial.score,10323);
    }
}
for(let aimError=-25;aimError<=25;aimError++){
    for(let powerError=-25;powerError<=25;powerError++){
        let trial=new Game({...io,read:()=>0,write:()=>{},random:()=>.5});
        trial.tick(Math.acos((45-trial.optimum)/35)/trial.aimRate+aimError/1000);trial.tap();
        trial.tick(1/trial.powerRate+powerError/1000);trial.tap();
        trial.tick(.43);trial.tick(10);
        assert.equal(trial.perfect,trial.score===10323);
        if(Math.max(Math.abs(aimError),Math.abs(powerError))<=17)assert(trial.perfect);
        if(Math.max(Math.abs(aimError),Math.abs(powerError))>=19)assert(!trial.perfect);
    }
}
console.log('PASS: max 103.23 m, 303 frame-rate/tempo combinations and 2601 timing pairs');
