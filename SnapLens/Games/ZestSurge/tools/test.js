// Run via node tools/test.js. This test double never transmits scores.
const fs=require('fs'), path=require('path'), vm=require('vm'), assert=require('node:assert/strict');
const crypto=require('crypto');
const {createCanvas,Path2D,GlobalFonts}=require('@napi-rs/canvas');
process.chdir(path.resolve(__dirname,'..'));
const read=p=>fs.readFileSync(p,'utf8');
// A matching manifest hash alone cannot prove the Lens icon is valid.
const icon=fs.readFileSync('icon.png');
assert.equal(icon.subarray(0,8).toString('hex'),'89504e470d0a1a0a','Snap requires a PNG icon');
assert.equal(icon.toString('ascii',12,16),'IHDR');
const width=icon.readUInt32BE(16),height=icon.readUInt32BE(20);
assert.deepEqual([width,height],[320,320],
    'Lens icon must be 320 x 320 pixels. Found '+width+' x '+height+'.');
console.log('PASS Lens icon is a 320 x 320 PNG');
const {Round}=require('../Assets/Scripts/Round');
const g=new Round();
g.start();
function target(kind,x=0){return {kind,x,y:345,radius:30,flight:1,top:345,birth:0};}
function hit(kind){
    g.fruit=[target(kind)];
    return g.swipe(-100,345,100,345)[0].points;
}
assert.deepEqual([hit(0),hit(1),hit(2)],[10,20,30]);
assert.equal(g.score,60);
for(let i=0;i<5;i++)hit(0);
assert.equal(hit(2),60);
assert.equal(hit(3),0);assert.equal(g.lives,2);assert.equal(g.surgeUntil,0);
assert.equal(hit(1),20);assert.equal(hit(3),0);
g.fruit=[target(2,80),target(3,0),target(0,-80)];
const before=g.score;
assert.equal(g.swipe(-130,345,130,345).length,2);
assert.equal(g.score,before+10);assert.equal(g.state,'result');assert.equal(g.lives,0);
assert.equal(g.best,g.score);assert.equal(g.swipe(-130,345,130,345).length,0);
g.start();assert.equal(g.lives,3);assert.equal(g.score,0);
assert.equal(g.best,before+10);
let previous=[Infinity,Infinity];
for(const score of [0,300,650,1500,3000]){
    const trial=new Round(()=>.5);
    trial.start();trial.fruit.length=0;trial.score=score;trial.launch();
    const duration=trial.fruit[0].flight;
    assert.ok(duration<previous[0]&&trial.next<previous[1]);
    previous=[duration,trial.next];
}
for(const points of [0,1000,20000]){
    g.score=points;
    for(let i=0;i<36000;i++){
        g.tick(1/60);
        const counts=[0,0,0,0];
        for(const t of g.fruit){
            assert.ok(++counts[t.kind]<=3);
            assert.ok(Number.isFinite(t.x+t.y));assert.ok(t.flight>.59);
        }
    }
    assert.equal(g.lives,3);assert.equal(g.state,'play');
}
assert.ok(g.wave>1100);
console.log('PASS scoring, surge, fatal swipe order, replay, 30 minutes without a deadline');
const scene=read('Assets/Scene.scene'),meta=read('Packages/LeaderboardInfo.lsc.meta');
assert.ok(fs.statSync('Packages/LeaderboardInfo.lsc').size>40000);
const id=scene.match(/leaderboardInfo: !<reference.ScriptComponent> ([-\w]+)/)[1];
assert.ok(scene.includes('!<ScriptComponent/'+id+'>'));
assert.ok(scene.includes('ScriptAsset: !<reference> '+meta.match(/PrimaryAsset: !<reference> ([-\w]+)/)[1]));
assert.match(scene,/leaderboardName: ZestSurgePoints/);assert.match(scene,/scoreOrdering: 1/);
for(const [k,file] of [['iconHash','icon.png'],['videoPreviewHash','preview.mp4']]){
    const md5=crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex');
    assert.ok(read('ZestSurge.esproj').includes(k+': '+md5));
}
console.log('PASS package and scene references, icon and preview hashes');
const html=read('PlayOffline.html');
for(const file of ['Game','Round'])assert.ok(html.includes(read('Assets/Scripts/'+file+'.js')));
GlobalFonts.registerFromPath(path.resolve('Assets/Fonts/Arcade.ttf'),'Fredoka');
const body=html.split('<script>')[1].split('</script>')[0].split('function send(')[0];
function simulate(mode){
    const canvas=createCanvas(900,1600),store=new Map(),scores=[];
    let updated;
    const api={
        onLeaderboardRecordsUpdated:{add(fn){updated=fn}},
        submitScoreAsync(x){scores.push(x);if(mode==='failed')throw Error('Offline');return Promise.resolve()}
    };
    const source=body.replace('const view=(function',mode==='offline'?'const view=(function':
        'global.deviceInfoSystem=device;script.leaderboardInfo=api;const view=(function');
    const run=vm.runInNewContext(source+';if(events.OnStartEvent)events.OnStartEvent();({view,touch,step,render,visuals})',
        {document:{querySelector:()=>canvas},Path2D,api,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
        device:{isEditor:()=>mode==='editor',isCameraKit:()=>mode==='kit'}});
    const {view,touch,step,render}=run;
    const game=view.game;
    function tap(y){touch('Start',0,y);touch('End',0,y);step(.02)}
    function cut(kind){game.fruit=[target(kind)];touch('Start',-90,345);touch('Move',90,345);touch('End',90,345);step(.02)}
    const label=k=>run.visuals.find(c=>c.o.name===k)?.text;
    if(mode==='offline'||mode==='kit'){
        assert.equal(updated,undefined);assert.equal(label('boardButton'),undefined);
    }else{
        const rows=[1234,955,650,420,100].map((score,i)=>({score,snapchatUser:{displayName:'Player '+(i+1)}}));
        updated({userRecords:rows,currentUserRecord:rows[2]});
        tap(617);render();assert.equal(view.cta.enabled,false);
        assert.equal(label('pts0'),'1234');assert.match(label('mine'),/650/);
        if(mode==='editor'&&process.env.QA_IMAGE)fs.writeFileSync(process.env.QA_IMAGE,canvas.toBuffer('image/png'));
        tap(554);assert.equal(view.cta.enabled,true);
    }
    assert.equal(label('start'),'PLAY');assert.equal(label('value0'),undefined);
    tap(554);assert.equal(game.state,'play');
    cut(1);cut(2);cut(3);cut(3);assert.equal(scores.length,0);assert.equal(game.lives,1);
    cut(3);assert.equal(game.state,'result');assert.equal(game.score,50);
    const fire=run.visuals.find(c=>c.o.name.startsWith('Fireball ')).o.parent;
    step(.12);assert.ok(fire.parent.enabled&&fire.enabled);
    assert.equal(view.cta.enabled,false);
    step(.25);assert.ok(!fire.enabled&&fire.parent.enabled);
    for(let i=0;i<100;i++)step(.02);
    assert.equal(fire.parent.enabled,false);assert.equal(view.cta.enabled,true);
    assert.deepEqual(scores,mode==='snap'||mode==='failed'?[50]:[]);
    assert.equal(store.get('zestLivesBest'),'50');
    if(mode==='failed')assert.match(label('boardState'),/not synced/);
    tap(554);assert.equal(game.lives,3);assert.equal(game.score,0);
}
for(const mode of ['offline','editor','kit','snap','failed'])simulate(mode);
console.log('PASS simulated native records, one submission per finish, local fallback, replay and offline mode');
