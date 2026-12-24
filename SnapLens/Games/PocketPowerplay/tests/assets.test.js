const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..');
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(f=>f.isDirectory()?files(path.join(dir,f.name)):[path.join(dir,f.name)]);}
test('serialized scene, material and metadata references resolve to included assets',()=>{
 const paths=files(path.join(base,'Assets')).filter(p=>/\.(meta|scene|mat|renderTarget)$/.test(p));
 const texts=paths.map(p=>[p,fs.readFileSync(p,'utf8')]);const declared=new Set(['00000000-0000-0000-0000-000000000000']);
 // Lens Studio adds its inspection script as a packed package outside Assets.
 const pkg=path.join(base,'Packages','AiPreviewAgentInspect.lspkg');
 if(fs.existsSync(pkg)){
  const entry='Package/Assets/AgentInspectScript.ts.meta';
  const meta=require('node:child_process').execFileSync('tar',['-xOf',pkg,entry],{encoding:'utf8'});
  texts.push([entry,meta]);
 }
 // Resolve the packed component and its module references from their actual metadata.
 const board=path.join(base,'Packages','LeaderboardInfo.lsc');
 const entries=['LeaderboardInfo.ts','Modules/Bitmoji Module.bitmojiModule',
  'Modules/Remote Media Module.remoteMediaModule','Modules/Leaderboard Module.leaderBoardModule'];
 for(const file of entries){
  const entry='Package/Assets/CC Resources/'+file+'.meta';
  texts.push([entry,require('node:child_process').execFileSync('tar',['-xOf',board,entry],{encoding:'utf8'})]);
 }
 for(const [p,s] of texts){for(const m of s.matchAll(/!<[^>\s]+\/([\da-f-]{36})>/g))declared.add(m[1]);if(p.endsWith('.meta'))for(const m of s.matchAll(/!<reference> ([\da-f-]{36})/g))declared.add(m[1]);}
 for(const [p,s] of texts)for(const m of s.matchAll(/!<(?:reference(?:\.\w+)?|own)> ([\da-f-]{36})/g))assert(declared.has(m[1]),p+' missing '+m[1]);
 for(const p of paths.filter(p=>p.endsWith('.meta')))assert(fs.existsSync(p.slice(0,-5)),p+' has no asset');
 const project=fs.readFileSync(path.join(base,'PocketPowerplay.esproj'),'utf8');assert(project.includes('lensName: Gully Cricket'));assert(project.includes('targetPlatform: Snapchat'));assert(!project.includes('EXPERIMENTAL_API'));
});
test('shader, font and audio contain actual data, not Git LFS pointer files',()=>{
 for(const name of ['Materials/Arcade.graphShader','Fonts/Arcade.ttf','Audio/hit.wav','Audio/boundary.wav','Audio/wicket.wav']){
  const buf=fs.readFileSync(path.join(base,'Assets',name));assert(buf.length>1000);assert(!buf.toString('utf8',0,80).includes('git-lfs'));
  if(name.endsWith('.wav')){assert.equal(buf.toString('ascii',0,4),'RIFF');assert.equal(buf.readUInt32LE(4)+8,buf.length);}
 }
});

test('the game references the configured LeaderboardInfo component and score text',()=>{
 const scene=fs.readFileSync(path.join(base,'Assets','Scene.scene'),'utf8');
 const blocks=scene.split(/^- !</m);
 const game=blocks.find(b=>b.startsWith('ScriptComponent/')&&b.includes('Name: Game'));
 const id=game.match(/leaderboardInfo: !<reference.ScriptComponent> ([\da-f-]+)/)[1];
 const board=blocks.find(b=>b.startsWith('ScriptComponent/'+id+'>'));
 assert.match(board,/Name: LeaderboardInfo/);
 assert.match(board,/leaderboardName: GullyCricketRuns\s/);
 assert.match(board,/debugMode: 0/);
 const line=board.match(/texts: !<reference.Text\[\]>\s+- !<reference> ([\da-f-]+)/)[1];
 const template=blocks.find(b=>b.startsWith('Text/'+line+'>'));
 assert.match(template,/\{score\[0\]/);assert.match(template,/\{currentUserScore/);
});
