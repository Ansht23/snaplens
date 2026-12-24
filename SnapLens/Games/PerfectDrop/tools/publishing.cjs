const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{spawnSync}=require('child_process');
const {chromium}=require('playwright');
const base=path.resolve(__dirname,'..'),out=path.join(base,'publishing');
const ff=process.env.CANDY_FFMPEG || 'ffmpeg';
(async()=>{fs.mkdirSync(path.join(out,'frames'),{recursive:true});const b=await chromium.launch({channel:'msedge',headless:true});
try{const p=await b.newPage({viewport:{width:400,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(require('url').pathToFileURL(path.join(base,'PlayOffline.html')).href);
await p.evaluate(async()=>{await document.fonts.ready;window.freezeGame=true;let seed=52;perfectDrop.game.random=()=>((seed=seed*16807%2147483647)/2147483647);});
const hits=[];let score=0;
for(let frame=0;frame<192;frame++){
 const data=await p.evaluate(frame=>{
  const g=perfectDrop.game;if(frame===18)g.start();
  if(g.phase==='playing'&&g.candies.length){
    const target=g.candies.reduce((a,b)=>a.y>b.y?a:b).x;
    g.move(g.basketX+Math.max(-10,Math.min(10,(target-g.basketX)*.25)));
  }
  perfectDrop.step(1/24);
  const c=document.createElement('canvas');c.width=720;c.height=1280;const x=c.getContext('2d');x.fillStyle='#f8e9df';x.fillRect(0,0,720,1280);x.drawImage(canvas,40,0,640,1280);
  return {image:c.toDataURL('image/png').split(',')[1],score:g.score};
 },frame);
 fs.writeFileSync(path.join(out,'frames',String(frame).padStart(4,'0')+'.png'),Buffer.from(data.image,'base64'));
 if(data.score>score){hits.push(frame);score=data.score;}
}
const icon=await p.evaluate(()=>{perfectDrop.game.candies=[{id:1,x:0,y:508,angle:-.38,type:0}];perfectDrop.game.noticeTime=0;perfectDrop.game.basketX=0;perfectDrop.updateVisuals();perfectDrop.render();const c=document.createElement('canvas');c.width=c.height=320;const x=c.getContext('2d');x.fillStyle='#fff8ee';x.fillRect(0,0,320,320);x.drawImage(canvas,180,938,440,440,0,0,320,320);return c.toDataURL('image/png').split(',')[1];});
fs.writeFileSync(path.join(out,'Candy-Catch-icon.png'),Buffer.from(icon,'base64'));
const wav=fs.readFileSync(path.join(base,'Assets/Audio/bite.wav'));let offset=12,samples;
while(offset<wav.length){const len=wav.readUInt32LE(offset+4);if(wav.toString('ascii',offset,offset+4)==='data'){samples=wav.subarray(offset+8,offset+8+len);break;}offset+=8+len+(len%2);}
assert(samples);const mix=new Float64Array(8*24000);for(const frame of hits)for(let i=0;i<samples.length/2&&frame*1000+i<mix.length;i++)mix[frame*1000+i]+=samples.readInt16LE(i*2)*.65;
const pcm=Buffer.alloc(mix.length*2);for(let i=0;i<mix.length;i++)pcm.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(mix[i]))),i*2);fs.writeFileSync(path.join(out,'audio.raw'),pcm);
const video=path.join(out,'Candy-Catch-preview.mp4');
const encode=spawnSync(ff,['-v','error','-y','-framerate','24','-i',path.join(out,'frames/%04d.png'),'-f','s16le','-ar','24000','-ac','1','-i',path.join(out,'audio.raw'),'-t','8','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',video],{encoding:'utf8',windowsHide:true});assert.equal(encode.status,0,encode.stderr);
const decode=spawnSync(ff,['-v','error','-xerror','-i',video,'-f','null','-'],{encoding:'utf8',windowsHide:true});assert.equal(decode.status,0,decode.stderr);assert.deepEqual(errors,[]);assert(score>=2);assert(fs.statSync(video).size<32*1024*1024);
fs.writeFileSync(path.join(out,'validation.json'),JSON.stringify({checkedAt:new Date().toISOString(),icon:'320x320 PNG',preview:'720x1280 H.264/AAC; approximately 8 seconds',decode:'passed',browserErrors:errors,catches:score,capture:'Offline renderer using the same game scripts, automated player movement',catchFrames:hits},null,2));console.log('Candy Catch publishing media passed validation; '+score+' catches.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
