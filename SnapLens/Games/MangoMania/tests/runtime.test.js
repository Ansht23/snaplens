// Host-side contract test only. These doubles do not verify native rendering/API behavior.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const C=require('../Assets/Scripts/Harvest');
function inspectMesh(){
 this.appendVerticesInterleaved=vertices=>{this.vertices=vertices;};
 this.appendIndices=indices=>{this.indices=indices;};
 this.updateMesh=()=>{
  const v=this.vertices,t=this.indices;
  let area=0;
  for(let i=0;i<t.length;i+=3){
   const a=t[i]*8,b=t[i+1]*8,c=t[i+2]*8;
   const cross=(v[b]-v[a])*(v[c+1]-v[a+1])-(v[c]-v[a])*(v[b+1]-v[a+1]);
   assert(cross>=-1e-10,'reverse-facing or invalid triangle');
   area+=cross;
  }
  assert(area>0,'mesh has no visible surface');
 };
 this.getMesh=()=>this;
}
function host(random,api,mode){
 const events={},objects=[];let dt=1/60;
 function make(name){const o={name,enabled:true,position:null,setParent(){},getTransform(){return {setLocalPosition(p){o.position=p;},setLocalScale(s){assert(s.x>0&&s.y>0&&s.z>0,name+' reversed or collapsed');},setLocalRotation(){}};},createComponent(type){const c={text:'',textFill:{},stop(){},play(){},getSceneObject(){return o;}};o[type]=c;return c;}};objects.push(o);return o;}
 function Vector(x,y,z,w){Object.assign(this,{x,y,z,w});}
 const core=C; const context={Math:Object.assign(Object.create(Math),{random}),global:{scene:{createSceneObject:make},touchSystem:{enableTouchBlockingException(){}}},script:{getSceneObject:()=>make('root'),material:{clone:()=>({mainPass:{}})},camera:{size:20,getOrthographicSize:()=>({x:11.25,y:20}),screenSpaceToWorldSpace:p=>p},createEvent:n=>({bind:f=>events[n]=f})},vec3:Vector,vec4:Vector,quat:{angleAxis(){}},Rect:{create(){}},HorizontalAlignment:{Center:0},VerticalAlignment:{Center:0},MeshTopology:{Triangles:0},MeshIndexType:{UInt16:0},MeshBuilder:inspectMesh,getDeltaTime:()=>dt};
 context.global.deviceInfoSystem={isEditor:()=>mode==='isEditor',isCameraKit:()=>mode==='isCameraKit'};
 context.script.leaderboardInfo=api;
 context.print=()=>{};
 context.require=name=>{assert.equal(name,'./Harvest');return core;};
 vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../Assets/Scripts/Game'),'utf8'),context);
 return {context,objects,setDelta:v=>{dt=v;},tick:(n=1)=>{for(let i=0;i<n;i++)events.UpdateEvent();},tap:(x,y)=>events.TouchStartEvent({getTouchPosition:()=>({x,y})}),events};
}


test('one score per completed throw, including zero, a partial chain and a win',()=>{
 const sent=[];
 const h=host(()=>0.5,{async submitScoreAsync(n){sent.push(n);}});
 const run=h.context.run;
 function until(check){for(let i=0;i<1400;i++){if(check())return;h.tick();}assert.fail('timeout');}
 until(()=>run.height>70);
 h.tap(0,0);until(()=>run.phase==='miss');
 assert.deepEqual(sent,[0]);
 until(()=>run.phase==='aim'&&run.height>28);
 h.tap(0,0);until(()=>run.phase==='miss');
 const first=run.score;
 assert(first>0&&first<1000);
 assert.deepEqual(sent,[0,first]);
 until(()=>run.phase==='aim'&&run.height>2&&run.height<10);
 h.tap(0,0);until(()=>run.score>=20);h.tap(0,0);
 assert.deepEqual(sent,[0,first]);
 until(()=>run.phase==='won');h.tick(70);h.tap(0,0);
 assert.equal(run.phase,'aim');assert.equal(run.best,1000);
 assert.deepEqual(sent,[0,first,1000]);
});

test('editor, Camera Kit and offline hosts never submit',()=>{
 for(const mode of ['isEditor','isCameraKit','offline']){
  const calls=[];
  const h=host(()=>0.5,mode==='offline'?undefined:{async submitScoreAsync(n){calls.push(n);}},mode);
  h.context.submitResult(5);
  assert.deepEqual(calls,[]);
 }
});
test('a failed submission cannot interrupt play or block the next score',async()=>{
 const sent=[];
 const h=host(()=>0.5,{submitScoreAsync(n){
  sent.push(n);
  if(n===1)throw Error('initializing');
  if(n===2)return Promise.reject(Error('offline'));
  return Promise.resolve();
 }});
 h.context.submitResult(1);h.context.submitResult(2);
 await Promise.resolve();h.tick();h.context.submitResult(3);
 assert.deepEqual(sent,[1,2,3]);
});
test('the native score text uses the imported component without a trophy button',()=>{
 const line={textFill:{},getSceneObject:()=>obj};
 const obj={setParent(p){obj.parent=p;},getTransform:()=>({setLocalPosition(){}})};
 const h=host(()=>0.5,{texts:[line]},'isEditor');
 h.events.OnStartEvent();
 assert.equal(obj.parent.name,'Friend standings');
 assert(!h.objects.some(o=>o.name==='Leaderboard'||o.name==='Leaderboard status'));
});
