const vm=require('vm'),fs=require('fs'),assert=require('assert')
const dir=__dirname+'/../Assets/',code=fs.readFileSync(dir+'ParcelRush.js','utf8')
const store={},images={},objects=[],events={},script={spriteMat:{clone:()=>({mainPass:{}})},createEvent:k=>({bind:f=>events[k]=f}),getSceneObject:()=>({})}

let frame=-1,played=[],posts=[],panels=0
script.getSceneObject=()=>({createComponent:()=>({play(){played.push([frame,this.audioTrack])},isPlaying(){return false}})})
script.buzz='buzz';script.snip='snip'
script.leaderboard={show(ok){panels++;ok()},submitScore(n,ok){posts.push(n);ok()}}
let seed=55
const rand=Object.create(Math);rand.random=()=>((seed=seed*16807%2147483647)/2147483647)
const ctx={script,Math:rand,print:console.log,StretchMode:{Stretch:1},Rect:{create:(l,r,b,t)=>[l,r,b,t]},global:{touchSystem:{},persistentStorageSystem:{store:{getInt:k=>store[k]||0,putInt:(k,x)=>store[k]=x}},scene:{createSceneObject(name){let o={name,setParent(){},createComponent(){return this},setRenderOrder(){}};objects.push(o);return o}}}}
const tap=(x,y=.51)=>events.TouchStartEvent({getTouchPosition:()=>({x,y})})
const step=(n=1)=>{for(let i=0;i<n;i++)events.UpdateEvent({getDeltaTime:()=>1/30})}
for(const [,k] of code.matchAll(/@input Asset.Texture (\w+)/g)){assert(fs.existsSync(dir+k+'.png'));script[k]=k}
vm.runInNewContext(code,ctx)
assert.equal(ctx.state,'menu');tap(.5,.79);tap(.866,.09);step(180);assert.equal(ctx.state,'paused');tap(.5,.79)
 let lane=ctx.lanes.find(t=>!t.bad);tap(lane.x);tap(lane.x);assert.equal(ctx.points,10)
 tap(ctx.lanes.find(t=>t.bad).x);assert.equal(ctx.life,2);step(30);step(330);assert.equal(ctx.life,0);step(40);assert.equal(ctx.state,'over');
assert.deepEqual(played.map(p=>p[1]),['snip','buzz','buzz','buzz'])

assert.equal(posts.length,0);assert.equal(ctx.perfect,1)
tap(.275,.734);assert.equal(panels,1);assert.equal(posts.length,0)
tap(.5,.568);assert.deepEqual(posts,[10]);assert.equal(ctx.postState,'sent')
tap(.5,.568);assert.equal(posts.length,1)
tap(.725,.734);assert.equal(ctx.state,'menu');tap(.725,.685);assert.equal(ctx.state,'card')
tap(.5,.79);assert.equal(ctx.state,'menu');tap(.5,.79)
ctx.resultsScreen();tap(.5,.64);assert.equal(ctx.life,3);assert.equal(ctx.perfect,0);let prevLimit=10


 for(let i=0;i<30;i++){
  assert.equal(ctx.state,'playing');assert(ctx.limit>=1.35);assert(ctx.limit<prevLimit);prevLimit=ctx.limit;let prev=ctx.points
  for(let l of ctx.lanes)if(!l.bad)tap(l.x)
  assert(ctx.points>prev);assert(ctx.bin.length<=6);step(20)
 }
 assert.equal(ctx.clears,30);assert.equal(store.parcelBest,ctx.points);console.log('Passed pause, resume, scoring, duplicate tap, timeout, life loss, restart and 30 rounds.')
 
ctx.start();ctx.bestScore=1534;ctx.hud();seed=7723;played=[]
const bandit=objects.find(o=>o.name.startsWith('bandit '))
step(1);const low=bandit.anchors[3];step(110);assert(bandit.anchors[3]>low+.14);console.log('Raccoon emerged, sounds, increasing speed, opt-in leaderboard and challenge passed')
ctx.start()
for(let k=0;k<3;k++){for(let l of ctx.lanes)if(!l.bad)tap(l.x);step(20)}
for(let i=0;i<2;i++){tap(ctx.lanes.find(l=>l.bad).x);step(26)}
played=[]
