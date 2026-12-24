// Host-side contract test only. These doubles do not verify native rendering/API behavior.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const C=require('../Assets/Scripts/Cricket');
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
 const core=Object.assign({},C,{Match:function(level){return new C.Match(level,random);}});
 const context={Math:Object.assign(Object.create(Math),{random}),global:{scene:{createSceneObject:make},touchSystem:{enableTouchBlockingException(){}}},script:{getSceneObject:()=>make('root'),material:{clone:()=>({mainPass:{}})},camera:{size:20,getOrthographicSize:()=>({x:11.25,y:20}),screenSpaceToWorldSpace:p=>p},createEvent:n=>({bind:f=>events[n]=f})},vec3:Vector,vec4:Vector,quat:{angleAxis(){}},Rect:{create(){}},HorizontalAlignment:{Center:0},VerticalAlignment:{Center:0},MeshTopology:{Triangles:0},MeshIndexType:{UInt16:0},MeshBuilder:inspectMesh,getDeltaTime:()=>dt};
 context.global.deviceInfoSystem={isEditor:()=>mode==='isEditor',isCameraKit:()=>mode==='isCameraKit'};
 context.script.leaderboardInfo=api;
 context.print=()=>{};
 context.require=name=>{assert.equal(name,'./Cricket');return core;};
 vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../Assets/Scripts/Game'),'utf8'),context);
 return {context,objects,setDelta:v=>{dt=v;},tick:(n=1)=>{for(let i=0;i<n;i++)events.UpdateEvent();},tap:(x,y)=>events.TouchStartEvent({getTouchPosition:()=>({x,y})}),events};
}
test('mocked Lens boots, navigates and completes both toss orders with replay',()=>{
 for(const toss of [0.1,0.9]){const posted=[];
  const h=host(()=>toss,{async submitScoreAsync(s){posted.push(s);}}),c=h.context;h.tick(10);assert.equal(c.state,'home');
  h.tap(0,-4.45);assert.equal(c.state,'difficulty');h.tap(0,-4.45);assert.equal(c.state,'toss');h.tap(0,-4.45);
  let frames=0,sawBat=false,sawBowl=false;while(c.state!=='result'){
   if(c.state==='interval'){assert.deepEqual(posted,[]);h.tap(0,-4.45);}
   if(c.state==='bowl'&&Math.abs(c.marker())<0.05){assert(!c.batting);assert(c.aim.enabled);sawBowl=true;h.tap(0,0);}
   if(c.state==='flight'&&c.match.current().team==='YOU'&&c.phaseTime>=c.ballData.duration&&c.shot===null){assert(c.batting&&c.cue.enabled);sawBat=true;h.tap(0,0);h.tap(0,0);}
   h.tick();assert(++frames<20000);
  }
  assert(sawBat&&sawBowl);assert(c.match.innings.every(i=>i.balls>0));assert(c.match.result);
  assert.equal(c.best.Medium,c.match.innings.find(i=>i.team==='YOU').runs);
  assert.deepEqual(posted,[c.best.Medium]);
  h.tick(90);assert.deepEqual(posted,[c.best.Medium]);
  h.tap(0,-4.45);assert.equal(c.state,'difficulty');h.tap(3.9,5.6);assert.equal(c.muteMark.enabled,true);assert.equal(c.muted,true);
 }
});
test('no-tap batting resolves and app resume gaps do not consume a delivery',()=>{
 const h=host(()=>0.1),c=h.context;h.tap(0,-4.45);h.tap(0,-4.45);h.tap(0,-4.45);h.tick(250);assert(c.match.current().balls>=1);assert(c.match.current().wickets>=1);
 const before=c.phaseTime;h.setDelta(120);h.tick();assert(c.phaseTime-before<=0.051);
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
