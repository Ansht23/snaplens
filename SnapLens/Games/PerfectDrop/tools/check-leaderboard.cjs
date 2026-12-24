const fs=require('fs'),assert=require('assert/strict'),vm=require('vm');
process.chdir(require('path').resolve(__dirname,'..'));
const read=f=>fs.readFileSync(f,'utf8');
const scene=read('Assets/Scene.scene'),source=read('Assets/PerfectDrop.js');
assert(scene.includes('leaderboardModule: !<reference.LeaderboardModule> b64949b3-b8e6-4e2f-9ebb-ef25f6f223d5'));
const component=scene.match(/leaderboardInfo: !<reference.ScriptComponent> ([a-f0-9-]+)/)[1];
const data=scene.split('- !<ScriptComponent/'+component+'>')[1].split('\n- !<')[0];
assert(data.includes(read('Packages/LeaderboardInfo.lsc.meta').match(/PrimaryAsset: !<reference> (.*)/)[1]));
for(const setting of ['autoInitialize: true','scoreLifetimeOption: 3','scoreOrdering: 1','leaderboardName: CandyCatch'])assert(data.includes(setting));
assert(!/rankAction|trophy|showRankings|board\.show|FRIENDS/.test(source));
for(const mode of ['snap','editor','kit']){
 const events={},scores=[],obj=()=>({enabled:true,setParent(p){this.parent=p},getTransform:()=>({setLocalPosition(){},setLocalScale(){},setLocalRotation(){}}),createComponent(){const o=this;return {enabled:true,textFill:{},getSceneObject:()=>o}}});
 let loads=0;
 const ctx={require:()=>require('../Assets/CandyGame'),print(){},getDeltaTime:()=>.02,script:{getSceneObject:obj,material:{clone:()=>({mainPass:{}})},camera:{screenSpaceToWorldSpace:p=>p,getOrthographicSize:()=>({x:10,y:20})},leaderboardInfo:{getLeaderboard(){loads++;return Promise.resolve({name:"CandyCatch"})},submitScoreAsync(s){scores.push(s);return Promise.resolve()}},createEvent:k=>({bind:f=>events[k]=f})},global:{scene:{createSceneObject:obj},touchSystem:{},deviceInfoSystem:{isEditor:()=>mode==='editor',isCameraKit:()=>mode==='kit'}},vec3:function(){},vec4:function(){},quat:{angleAxis(){}},Rect:{create(){}},HorizontalAlignment:{},VerticalAlignment:{},MeshTopology:{},MeshIndexType:{},MeshBuilder:function(){this.appendVerticesInterleaved=()=>{};this.appendIndices=()=>{};this.updateMesh=()=>{};this.getMesh=()=>({});}};
 vm.runInNewContext(source,ctx);
 events.OnStartEvent();assert.equal(loads,mode==='snap'?1:0);
 for(const score of [7,0]){
  events.TouchStartEvent({getTouchPosition:()=>({x:0,y:(400-446)/40})});events.UpdateEvent();assert(!ctx.modal.enabled);
  ctx.game.score=score;ctx.game.phase='over';events.UpdateEvent();events.UpdateEvent();assert(ctx.modal.enabled);
 }
 assert.deepEqual(scores,mode==='snap'?[7,0]:[]);
}
console.log('Startup, score submission, replay and absence of custom leaderboard UI passed.');
