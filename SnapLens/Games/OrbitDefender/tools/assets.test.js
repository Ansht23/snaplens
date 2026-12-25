const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..');
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(f=>f.isDirectory()?files(path.join(dir,f.name)):[path.join(dir,f.name)]);}
test('serialized scene, material and metadata references resolve to included assets',()=>{
 const paths=files(path.join(base,'Assets')).filter(p=>/\.(meta|scene|mat|renderTarget)$/.test(p));
 const texts=paths.map(p=>[p,fs.readFileSync(p,'utf8')]);const declared=new Set(['00000000-0000-0000-0000-000000000000']);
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
 const project=fs.readFileSync(path.join(base,'OrbitDefender.esproj'),'utf8');assert(project.includes('lensName: Orbit Defender'));assert(project.includes('targetPlatform: Snapchat'));assert(!project.includes('EXPERIMENTAL_API'));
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
 assert.match(board,/leaderboardName: OrbitDefenderRocks\s/);
 assert.match(board,/debugMode: 0/);
 const line=board.match(/texts: !<reference.Text\[\]>\s+- !<reference> ([\da-f-]+)/)[1];
 const template=blocks.find(b=>b.startsWith('Text/'+line+'>'));
 assert.match(template,/\{score\[0\]/);assert.match(template,/\{currentUserScore/);
});

test('publication assets resolve, square icon is exactly 320, video and project hashes match',()=>{
 const crypto=require('node:crypto'),slug=path.basename(base);
 const p=fs.readFileSync(path.join(base,fs.readdirSync(base).find(f=>f.endsWith('.esproj'))),'utf8');
 for(const [key,file] of [['iconHash','icon.png'],['videoPreviewHash','preview.mp4']]){
   const bytes=fs.readFileSync(path.join(base,file));
   assert(p.includes(key+': '+crypto.createHash('md5').update(bytes).digest('hex')));
   if(file==='icon.png'){assert.equal(bytes.readUInt32BE(16),320);assert.equal(bytes.readUInt32BE(20),320);}
   else{assert.equal(bytes.toString('ascii',4,8),'ftyp');assert(bytes.length<32000000);}
 }
 assert(fs.readFileSync(path.join(base,'Assets/Scene.scene.meta'),'utf8').includes(p.match(/sceneId: (.+)/)[1]));
});
test('standalone demo uses shipped scripts and the native bridge sends one score per round',()=>{
 const vm=require('node:vm');
 const html=fs.readFileSync(path.join(base,'PlayOffline.html'),'utf8').replaceAll('\r','');
 const code=html.split('<script>')[1].split('</script>')[0];
 new vm.Script(code);
 for(const f of ['Game','Rules'])assert(code.includes(fs.readFileSync(path.join(base,'Assets/Scripts/'+f+'.js'),'utf8').replaceAll('\r','')));
 for(const editor of [false,true]){
  const scores=[],values={},store={getItem:k=>values[k]??null,setItem:(k,v)=>values[k]=v};
  const setup="script.leaderboardInfo={texts:[],submitScoreAsync(s){scores.push(s);return Promise.resolve()}}; global.deviceInfoSystem={isEditor:()=>editor,isCameraKit:()=>false};";
  const src=code.split('canvas.onpointerdown')[0].replace('const api=',setup+'const api=')+';({step,tap,events,g:api.game,cues})';
  const app=vm.runInNewContext(src,{document:{querySelector:()=>({getContext(){}})},Path2D:class{moveTo(){} lineTo(){} closePath(){}},scores,localStorage:store,editor});
  app.events.OnStartEvent();app.tap(132,110);assert.equal(app.g.state,'aim');
  app.tap(0,300);app.events.TouchEndEvent({getTouchId:()=>0});
  for(let i=0;i<600&&app.g.state!=='over';i++)app.step(1/30);
  assert.equal(app.g.state,'over');app.step(.05);assert(app.g.score>0);
  assert.deepEqual(scores,editor?[]:[app.g.score]);assert.equal(app.cues.length,0);
  assert(Object.values(values).includes(String(app.g.best)));
 }
});


test('demo pointer events start, track, and release the laser on a tall screen',()=>{
 const vm=require('node:vm'),html=fs.readFileSync(path.join(base,'PlayOffline.html'),'utf8');
 const code=html.split('<script>')[1].split('</script>')[0];
 const surface={getContext:()=>({}),setPointerCapture(){},getBoundingClientRect:()=>({left:13,top:27,width:360,height:640})};
 const game=vm.runInNewContext(code+';api.game',{document:{querySelector:()=>surface,fonts:{load:()=>({then(){}})}},Path2D:class{moveTo(){} lineTo(){} closePath(){}}});
 const at=(x,y,id=1)=>({pointerId:id,clientX:193+x*.8,clientY:27+y*.8});
 surface.onpointerdown(at(0,522));assert.equal(game.score,10);assert(game.hold);
 surface.onpointermove(at(-147,676));assert(Math.abs(game.dir+Math.PI/3)<1e-5);
 surface.onpointerup(at(12,300,2));assert(game.hold);
 surface.onpointermove(at(147,676));assert(Math.abs(game.dir-Math.PI/3)<1e-5);
 surface.onpointercancel(at(142,605));assert(!game.hold);
 surface.onpointerdown(at(0,300));surface.onpointermove(at(-100,635));
 assert.equal(game.dir,-Math.PI/3);surface.onpointerup(at(-100,441));assert(!game.hold);
});

test('late pickup leaves two readable countdowns, then restores the wave label',()=>{
 const vm=require('node:vm');
 const code=fs.readFileSync(path.join(base,'PlayOffline.html'),'utf8').split('<script>')[1].split('canvas.onpointerdown')[0];
 const {g,step,visuals}=vm.runInNewContext(code+';({g:api.game,step,visuals})',{
  document:{querySelector:()=>({getContext(){}})},Path2D:class{moveTo(){} lineTo(){} closePath(){}}
 });
 const text=name=>visuals.find(c=>c.type==='Component.Text'&&c.o.name===name);
 const coin=text('powerTime'),guard=text('guardTime'),wave=text('wave');
 g.round();g.next=Infinity;g.rocks=[];g.nextPower=.1;
 const collect=()=>{g.press(g.power.x,g.power.y);g.release();step(0);};
 for(let i=0;i<41;i++)step(.1);
 collect();assert.match(coin.text,/10s$/);
 for(let i=0;i<71;i++)step(.1);
 collect();assert.match(guard.text,/10s$/);assert.match(coin.text,/3s$/);
 assert(guard.o.parent.enabled&&coin.o.parent.enabled);
 assert(coin.o.parent.x<0&&guard.o.parent.x>0);
 assert.equal(wave.o.parent.enabled,false);
 for(let i=0;i<29;i++)step(.1);
 assert(!coin.o.parent.enabled&&guard.o.parent.enabled&&wave.o.parent.enabled);
});
