const fs=require('fs'),cp=require('child_process'),assert=require('assert/strict');
process.chdir(require('path').resolve(__dirname,'..'));
const read=f=>fs.readFileSync(f,'utf8');
const moduleMeta=cp.execFileSync('tar',['-xOf','Packages/LeaderboardInfo.lsc','Package/Assets/CC Resources/Modules/Leaderboard Module.leaderBoardModule.meta'],{encoding:'utf8'});
for(const [key,type,meta] of [
    ['biteSound','AudioTrackAsset',read('Assets/Audio/bite.wav.meta')],
    ['leaderboardModule','LeaderboardModule',moduleMeta]
]){
    const id=meta.match(/PrimaryAsset: !<reference> ([a-f0-9-]{36})/)[1];
    assert(!/^0{8}-/.test(id));
    for(const file of key==='biteSound'?['Assets/Scene.scene','Assets/PerfectDrop.js.meta']:['Assets/Scene.scene']){
        assert(read(file).includes(key+': !<reference.'+type+'> '+id),key+' disconnected in '+file);
    }
}
const wav=fs.readFileSync('Assets/Audio/bite.wav');
assert.equal(wav.toString('ascii',8,12),'WAVE');
assert(wav.subarray(wav.indexOf('data')+8).some(x=>x!==0));
console.log('Bite recording and packaged leaderboard resolve in scene and script defaults.');
