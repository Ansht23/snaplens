const vm=require('vm'),fs=require('fs'),assert=require('assert')
const dir=__dirname+'/../Assets/',code=fs.readFileSync(dir+'ParcelRush.js','utf8')
const store={},images={},objects=[],events={},script={spriteMat:{clone:()=>({mainPass:{}})},createEvent:k=>({bind:f=>events[k]=f}),getSceneObject:()=>({})}

let frame=-1,played=[],posts=[],panels=0
script.getSceneObject=()=>({createComponent:()=>({play(){played.push([frame,this.audioTrack])},isPlaying(){return false}})})
script.buzz='buzz';script.snip='snip'
let requests=[],failInit=false
const mockBoard={
 submitScore(n,ok){posts.push(n);ok()},
 getLeaderboardInfo(options,ok,fail){requests.push({options,ok,fail})}
}
script.leaderboard={getLeaderboard(opts,ok,fail){
 assert.equal(opts.name,'DontCutIt');assert(opts.ttlSeconds>0)
 if(failInit)fail('unavailable');else ok(mockBoard)
}}
let seed=55
const rand=Object.create(Math);rand.random=()=>((seed=seed*16807%2147483647)/2147483647)
const ctx={script,Math:rand,print:console.log,StretchMode:{Stretch:1},Rect:{create:(l,r,b,t)=>[l,r,b,t]},global:{touchSystem:{},persistentStorageSystem:{store:{getInt:k=>store[k]||0,putInt:(k,x)=>store[k]=x}},scene:{createSceneObject(name){let o={name,setParent(){},createComponent(){return this},setRenderOrder(){}};objects.push(o);return o}}}}
const tap=(x,y=.51)=>events.TouchStartEvent({getTouchPosition:()=>({x,y})})
const step=(n=1)=>{for(let i=0;i<n;i++)events.UpdateEvent({getDeltaTime:()=>1/30})}
for(const [,k] of code.matchAll(/@input Asset.Texture (\w+)/g)){assert(fs.existsSync(dir+k+'.png'));script[k]=k}
ctx.Leaderboard={CreateOptions:{create:()=>({})},RetrievalOptions:{create:()=>({})},OrderingType:{Descending:1},UsersType:{Friends:1,Global:2}}
ctx.vec4=function(){}
const create=ctx.global.scene.createSceneObject
ctx.global.scene.createSceneObject=name=>Object.assign(create(name),{textFill:{}})
store.putString=store.putInt;store.getString=k=>store[k]||''
const visible=s=>objects.some(o=>o.enabled&&o.text===s)
vm.runInNewContext(code,ctx)
assert.equal(ctx.lanes.length,2);assert(ctx.lanes.every(l=>!l.bad))
step(15);assert(ctx.lanes[0].hit);step(110);assert.equal(ctx.points,0);assert.equal(ctx.life,3)
tap(.72,.89);assert(!ctx.soundOn);ctx.wrong();assert.equal(played.length,0);tap(.72,.89);assert(ctx.soundOn)
tap(.25,.89);assert.equal(ctx.state,'rankings');assert.equal(requests[0].options.usersType,1)
tap(.5,.306);assert.equal(requests[1].options.usersType,2)
requests[1].ok([{score:72,snapchatUser:{displayName:'Mia'}}],{score:90})
requests[0].ok([{score:12,snapchatUser:{displayName:'Late'}}])
assert(visible('Mia')&&visible('You')&&!visible('Late'))
tap(.68,.745);step(160);assert(visible('Timed out • Tap Refresh or My runs'))
failInit=true;tap(.68,.745);assert(visible('Offline • Tap Refresh or My runs'))
failInit=false;tap(.68,.745);requests.at(-1).ok([]);assert(visible('No scores yet • Post after a game'))
tap(.32,.745)
assert.equal(ctx.state,'menu');tap(.5,.79);tap(.866,.09);step(180);assert.equal(ctx.state,'paused');tap(.5,.79)
 let lane=ctx.lanes[0];tap(lane.x);tap(lane.x);assert.equal(ctx.points,13);assert.equal(ctx.life,2)
 tap(.5,.22);assert.equal(ctx.life,2);tap(.91,.49);assert.equal(ctx.life,1)
 assert.equal(ctx.round,1);assert(ctx.lanes[0].hit);assert.equal(ctx.state,'playing')
 step(430);assert.equal(ctx.life,0);assert.equal(ctx.state,'over');
assert.deepEqual(played.map(p=>p[1]),['snip','buzz','buzz','buzz'])

assert.equal(posts.length,0);assert.equal(ctx.perfect,1)
tap(.275,.734);assert.equal(ctx.state,'rankings');assert.equal(posts.length,0)
tap(.78,.306);assert(visible('13'));tap(.32,.745);assert.equal(ctx.state,'over')
tap(.5,.568);assert.deepEqual(posts,[13]);assert.equal(ctx.postState,'sent')
tap(.5,.568);assert.equal(posts.length,1)
tap(.725,.734);assert.equal(ctx.state,'menu');tap(.5,.299);assert.equal(ctx.state,'card')
tap(.5,.79);assert.equal(ctx.state,'menu');tap(.5,.79)
ctx.resultsScreen();tap(.5,.64);assert.equal(ctx.life,3);assert.equal(ctx.perfect,0);let prevLimit=10


 for(let i=0;i<30;i++){
  assert.equal(ctx.state,'playing');assert(ctx.limit>=1.02);assert(ctx.limit<=prevLimit);prevLimit=ctx.limit;let prev=ctx.points
  assert(ctx.lanes.length<=5);ctx.lanes.forEach((l,k)=>{assert(l.x>=.13&&l.x<=.75);if(k)assert(l.x-ctx.lanes[k-1].x>.108)})
  let reds=ctx.lanes.filter(l=>l.bad).length
  if(i<14)assert.equal(ctx.lanes.length-reds,[2,2,2,2,3,2,3,3,2,4,3,2,2,2][i])
  assert(i<10?reds===0:reds<=2)
  if(reds)assert.notEqual(ctx.previousMask,ctx.lastMask);ctx.lastMask=ctx.previousMask
  for(let l of ctx.lanes)if(!l.bad)tap(l.x)
  assert(ctx.points>prev);assert(ctx.bin.length<=9);step(20)
 }
 assert.equal(ctx.clears,30);assert.equal(store.parcelBest,ctx.points);console.log('Passed pause, resume, scoring, duplicate tap, timeout, life loss, restart and 30 rounds.')
 
ctx.start();ctx.bestScore=1534;ctx.hud();seed=7723;played=[]
const bandit=objects.find(o=>o.name.startsWith('bandit '))
step(1);const low=bandit.anchors[3];step(95);assert(bandit.anchors[3]>low+.14);console.log('Raccoon, sound, cut progression, opt-in posting, ranking tabs, retry and stale responses passed')
ctx.start()
for(let k=0;k<10;k++){for(let l of ctx.lanes)if(!l.bad)tap(l.x);step(20)}
for(let i=0;i<2;i++){tap(ctx.lanes.find(l=>l.bad).x);step(26)}
assert.equal(ctx.life,1);assert.equal(played.at(-1)[1],'buzz')
console.log('Red strip penalty passed')
