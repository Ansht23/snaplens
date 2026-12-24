// Render publishing media from the game's existing vector artwork and gameplay code.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../../ansh-portfolio-new/node_modules/playwright');
const base=path.resolve(__dirname,'..'),out=path.join(base,'publishing');
const ffmpeg=path.resolve(base,'../.mango-tools/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe');
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(path.join(out,'frames'),{recursive:true});
function ff(args){const r=spawnSync(ffmpeg,['-hide_banner','-nostdin',...args],{windowsHide:true,encoding:'utf8'});if(r.error)throw r.error;assert.equal(r.status,0,r.stderr);return r.stderr;}
const iconCode=`
function publishingIcon(){
 [street,player.root,stash,hud,title,result,board,cue,trophy,soundButton,impact,powerFill].forEach(o=>o.enabled=false);
 farDrums.concat(nearDrums,balls,dots).forEach(o=>o.enabled=false);
 var bg=paint('Icon background',root,-10,function(P,B,E,L){
  B(0,'a9d9df',-200,-200,400,400);E(1,'cbe7da',28,-26,134,134);
  P(2,'91b6ad',[-200,95,17,0,200,100,200,200,-200,200]);
  L(3,'f9e8b9',63,20,145,-68,11);L(3,'f9e8b9',80,37,153,-25,5);
 });
 enemy.root.enabled=true;pose(enemy.root,-24,81,1.22);pose(enemy.arm,0,0,1,-.4);
 var cover=drum('Icon teal drum',0,0,1,110,'319ba0');pose(cover,-28,115,1.37);
 var ball=plasticBall('Icon plastic ball',200);pose(ball,77,-45,2.8,-.35);
}
`;
let src=fs.readFileSync(path.join(base,'preview.html'),'utf8');
assert(src.includes('return {game,cancelInput,updateVisuals,openBoard};'));
src=src.replace('return {game,cancelInput,updateVisuals,openBoard};',iconCode+'\nreturn {game,cancelInput,updateVisuals,openBoard,publishingIcon};');
src=src.replace("const exports={};","window.freezeGame=true;window.recordedSounds=[];window.captureFrame=0;const exports={};");
src=src.replace(/return \{stop\(\)\{this\.player\?\.pause\(\);\},play\(\)\{[^\n]+?\}\};/,
 "return {stop(){},play(){window.recordedSounds.push({frame:window.captureFrame,name:Object.keys(audioTracks).find(k=>audioTracks[k]===this.audioTrack).replace('Sound','')});}};");
assert(!src.includes('this.player=new Audio'), 'Capture audio must be recorded as events');
src=src.replace('canvas width="800" height="1600"','canvas width="720" height="1280"')
 .replace('ctx.setTransform(2,0,0,2,400,800);','ctx.setTransform(...(window.iconMode?[1,0,0,1,160,160]:[1.6,0,0,1.6,360,640]));');
const capture=path.join(out,'capture.html');fs.writeFileSync(capture,src);
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:720,height:1280}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(capture).href);
  await page.evaluate(async()=>{await document.fonts.ready;window.iconMode=true;canvas.width=canvas.height=320;streetShowdown.publishingIcon();visuals.sort((a,b)=>a.renderOrder-b.renderOrder);streetShowdown.render();});
  const icon=await page.evaluate(()=>canvas.toDataURL('image/png').split(',')[1]);
  fs.writeFileSync(path.join(out,'Street-Showdown-icon.png'),Buffer.from(icon,'base64'));
  await page.reload();
  await page.evaluate(async()=>{
   await document.fonts.ready;
   streetShowdown.game.random=()=>.5;
   window.input=(name,x,y)=>streetShowdown.events[name]({getTouchPosition:()=>({x:x/40,y:(400-y)/40}),getTouchId:()=>1});
  });
  const fps=30,frames=288;
  for(let i=0;i<frames;i++){
   const data=await page.evaluate(i=>{
    window.captureFrame=i;
    if(i===20)input('TouchStartEvent',0,620);
    if(i===21)input('TouchEndEvent',0,620);
    if(i===60||i===210)input('TouchStartEvent',0,440);
    if(i>=60&&i<=82)input('TouchMoveEvent',0,440+(i-60)/22*101.5);
    if(i>=210&&i<=232)input('TouchMoveEvent',0,440+(i-210)/22*101.5);
    if(i===83||i===233)input('TouchEndEvent',0,541.5);
    if(i===145)input('TouchStartEvent',137,683);
    if(i===198)input('TouchEndEvent',137,683);
    streetShowdown.step(1/30);
    return canvas.toDataURL('image/png').split(',')[1];
   },i);
   fs.writeFileSync(path.join(out,'frames',String(i).padStart(4,'0')+'.png'),Buffer.from(data,'base64'));
   if(i%90===0)console.log('Rendered '+i+'/'+frames+' preview frames');
  }
  const result=await page.evaluate(()=>({sounds:recordedSounds,hits:streetShowdown.game.hits,hp:streetShowdown.game.hp,shots:streetShowdown.game.shots}));
  assert.equal(result.shots,2);assert(result.hits>=1);assert.equal(result.hp,4);
  assert.deepEqual(errors,[]);
  const args=['-v','error','-y','-framerate',String(fps),'-i',path.join(out,'frames','%04d.png')];
  const sampleRate=22050,mix=new Float64Array(Math.round(9.6*sampleRate));
  for(const e of result.sounds){
   const wav=fs.readFileSync(path.join(base,'Assets','Audio',e.name+'.wav'));
   assert.equal(wav.readUInt16LE(20),1);assert.equal(wav.readUInt16LE(22),1);
   assert.equal(wav.readUInt32LE(24),sampleRate);assert.equal(wav.readUInt16LE(34),16);
   let dataStart=-1,dataSize=0;
   for(let pos=12;pos+8<=wav.length;){const length=wav.readUInt32LE(pos+4);if(wav.toString('ascii',pos,pos+4)==='data'){dataStart=pos+8;dataSize=length;break;}pos+=8+length+(length%2);}
   assert(dataStart>=0&&dataStart+dataSize<=wav.length);
   const start=Math.round(e.frame/fps*sampleRate);
   for(let n=0;n<dataSize/2&&start+n<mix.length;n++)mix[start+n]+=wav.readInt16LE(dataStart+n*2)*.52;
  }
  const pcm=Buffer.alloc(mix.length*2);for(let i=0;i<mix.length;i++)pcm.writeInt16LE(Math.round(Math.max(-32767,Math.min(32767,mix[i]))),i*2);
  const audioFile=path.join(out,'preview-audio.raw');fs.writeFileSync(audioFile,pcm);
  args.push('-f','s16le','-ar',String(sampleRate),'-ac','1','-i',audioFile,'-map','0:v','-map','1:a','-c:a','aac','-b:a','128k');
  const video=path.join(out,'Street-Showdown-preview.mp4');
  args.push('-t','9.6','-c:v','libx264','-threads','2','-preset','medium','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',video);
  ff(args);
  const decoded=ff(['-xerror','-i',video,'-f','null','-']);
  const durationMatch=decoded.match(/Duration: (\d+):(\d+):(\d+\.\d+)/);assert(durationMatch);
  const duration=Number(durationMatch[1])*3600+Number(durationMatch[2])*60+Number(durationMatch[3]);
  assert(duration>=9.6&&duration<=9.75);assert.match(decoded,/Video: h264.*720x1280/);
  assert(fs.statSync(video).size<32*1024*1024);
  const png=fs.readFileSync(path.join(out,'Street-Showdown-icon.png'));
  assert.equal(png.readUInt32BE(16),320);assert.equal(png.readUInt32BE(20),320);
  ff(['-v','error','-y','-i',video,'-vf','select=eq(n\\,0)+eq(n\\,75)+eq(n\\,110)+eq(n\\,165)+eq(n\\,195)+eq(n\\,268),scale=180:320,tile=6x1','-frames:v','1',path.join(out,'preview-contact-sheet.png')]);
  fs.writeFileSync(path.join(out,'media-validation.json'),JSON.stringify({checkedAt:new Date().toISOString(),icon:{width:320,height:320,format:'PNG'},
    preview:{width:720,height:1280,duration,codec:'H.264',bytes:fs.statSync(video).size,fullDecode:'passed',audioEvents:result.sounds.length},
    capture:'Offline renderer using the same game scripts; not a native Lens Studio capture',gameplay:result,
    importedIntoLensStudio:false},null,2)+'\n');
  console.log('Publishing media validated: 320x320 icon and 9.6-second 720x1280 H.264 preview.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
