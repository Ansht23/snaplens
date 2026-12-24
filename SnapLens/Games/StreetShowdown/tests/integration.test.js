const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const Rules=require('../Assets/Scripts/Duel');
function host(editor=false,cameraKit=false,defer=false){
 const events={},submitted=[],stored={},messages=[],requests=[],opens=[];
 function node(){return {
  enabled:true,setParent(){},
  getTransform(){return {setLocalPosition(){},setLocalScale(){},setLocalRotation(){}};},
  createComponent(){return {mainPass:{},textFill:{},getSceneObject:node,stop(){},play(){}};}
 };}
 const sample=node();
 const board={texts:[{getSceneObject:()=>sample}],submitScoreAsync(){throw Error('Legacy/custom board must not receive native scores');}};
 const native={submitScore(score,ok,fail){submitted.push(score);requests.push({score,ok,fail});if(!defer)ok();},
  show(ok,fail){opens.push({ok,fail});if(!defer)ok();}};
 const h={require:()=>Rules,Math,print:m=>messages.push(m),getDeltaTime:()=>1/60,
  script:{getSceneObject:node,material:{clone:()=>({mainPass:{}})},camera:{size:20,getOrthographicSize:()=>({x:10,y:20}),screenSpaceToWorldSpace:p=>p},leaderboardInfo:board,leaderboardModule:native,
   createEvent:name=>({bind:f=>events[name]=f})},
  global:{scene:{createSceneObject:node},touchSystem:{},deviceInfoSystem:{isEditor:()=>editor,isCameraKit:()=>cameraKit},
   persistentStorageSystem:{store:{has:k=>k in stored,getInt:k=>stored[k],putInt:(k,v)=>stored[k]=v}}},
  vec3:function(){},vec4:function(){},quat:{angleAxis(){}},Rect:{create(){}},HorizontalAlignment:{Center:0},VerticalAlignment:{Center:0},MeshTopology:{},MeshIndexType:{},
  MeshBuilder:function(){this.appendVerticesInterleaved=()=>{};this.appendIndices=()=>{};this.updateMesh=()=>{};this.getMesh=()=>({});}}
 vm.runInNewContext(fs.readFileSync(require.resolve('../Assets/Scripts/Game.js'),'utf8'),h);
 return {h,events,submitted,stored,board,requests,opens,sample};
}
test('native adapter starts, draws, and submits one final score per completed match',()=>{
 const {h,events,submitted,stored}=host();events.OnStartEvent();h.game.start();h.game.phase='won';h.game.score=2400;h.game.best=2400;
 for(let i=0;i<10;i++)events.UpdateEvent();assert.deepEqual(submitted,[2400]);assert.equal(stored.streetShowdownBest,2400);
 h.game.start();h.game.phase='lost';h.game.score=300;events.UpdateEvent();assert.deepEqual(submitted,[2400,300]);
});
test('editor and Camera Kit never upload mock or local scores',()=>{
 for(const flags of [[true,false],[false,true]]){const {h,events,submitted}=host(...flags);h.game.start();h.game.phase='won';h.game.score=2400;events.UpdateEvent();assert.deepEqual(submitted,[]);}
});
test('native touch adapter responds to drag/release and ignores unrelated touch IDs',()=>{
 const {h,events}=host();const e=(x,y,id)=>({getTouchPosition:()=>({x:x/40,y:(400-y)/40}),getTouchId:()=>id});
 events.TouchStartEvent(e(0,620,1));for(let i=0;i<90;i++)events.UpdateEvent();
 events.TouchStartEvent(e(0,440,1));events.TouchMoveEvent(e(0,541.5,2));assert.equal(h.game.power,0);
 events.TouchMoveEvent(e(0,541.5,1));events.TouchEndEvent(e(0,541.5,2));assert.equal(h.game.shots,0);
 events.TouchEndEvent(e(0,541.5,1));assert.equal(h.game.shots,1);
 events.TouchStartEvent(e(137,683,1));assert(h.game.hidden);events.OnDisableEvent();assert(!h.game.hidden);
});
test('trophy waits for native score acknowledgement and then opens the same native service',()=>{
 const {h,events,requests,opens,sample}=host(false,false,true);events.OnStartEvent();assert.equal(sample.enabled,false);
 h.game.start();h.game.phase='won';h.game.score=2400;h.game.best=2400;events.UpdateEvent();
 h.openBoard();assert.equal(h.boardState,'waiting');assert.equal(opens.length,0);
 requests[0].ok();assert.equal(opens.length,1);assert.equal(h.scoreState,'saved');assert.equal(h.boardState,'opening');
 opens[0].ok();assert.equal(h.boardState,'shown');
});
test('submission failure is visible, retains local best, and retries only on an explicit retry',()=>{
 const {h,events,requests,opens,submitted,stored}=host(false,false,true);
 h.game.start();h.game.phase='won';h.game.score=2400;h.game.best=2400;events.UpdateEvent();h.openBoard();
 requests[0].fail('Network unavailable');events.UpdateEvent();assert.equal(h.boardState,'error');assert.equal(h.boardError,'Network unavailable');
 assert.equal(stored.streetShowdownBest,2400);assert.equal(opens.length,0);assert.equal(submitted.length,1);
 for(let i=0;i<30;i++)events.UpdateEvent();assert.equal(submitted.length,1);
 h.openBoard();assert.equal(submitted.length,2);requests[1].ok();assert.equal(opens.length,1);
});
test('dismissal prevents late score callbacks reopening the panel',()=>{
 const {h,events,requests,opens}=host(false,false,true);
 h.game.start();h.game.phase='lost';h.game.score=300;events.UpdateEvent();h.openBoard();h.closeBoard();
 requests[0].ok();assert.equal(opens.length,0);assert.equal(h.game.paused,false);
});
test('native opening failures and silent callbacks display errors rather than fake ranks',()=>{
 const {h,events,opens}=host(false,false,true);h.openBoard();opens[0].fail('No leaderboard data yet');events.UpdateEvent();
 assert.equal(h.boardState,'error');assert.equal(h.texts.offlineBoard.text,'Leaderboard unavailable');
 h.openBoard();for(let i=0;i<620;i++)events.UpdateEvent();assert.equal(h.boardState,'error');assert.match(h.boardError,/timed out/);
});
