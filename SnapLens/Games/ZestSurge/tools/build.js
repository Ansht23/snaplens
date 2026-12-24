// Produce the offline copy and render a reproducible demonstration using the
// Lens touch handlers, simulation, polygon geometry and text placements.
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const {createCanvas,GlobalFonts,Path2D}=require('@napi-rs/canvas');
const {execFileSync}=require('child_process');
process.chdir(path.resolve(__dirname,'..'));
// An open Lens Studio session can save its in-memory icon and preview over
// files written by this tool, even if their media hashes have been updated.
if(process.argv.includes('--video')||process.argv.includes('--sync-media')){
    if(fs.readdirSync('.').some(n=>/^ZestSurge\.esproj\..+\.lock$/.test(n))){
        throw Error('Save and close Zest Surge in Lens Studio before syncing project media.');
    }
    const icon=fs.readFileSync('icon.png');
    if(icon.length<24||icon.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||
        icon.readUInt32BE(16)!==320||icon.readUInt32BE(20)!==320){
        throw Error('Expected a 320 x 320 PNG in icon.png.');
    }
}
const read=(name,encoding='utf8')=>fs.readFileSync(name,encoding);
const b64=name=>read(name,'base64');
const shared=`
const exports={};
(function(exports){${read('Assets/Scripts/Round.js')}
})(exports);
const events={},visuals=[];
let dt=0,prev=0;
${read('tools/canvas.js')}
const view=(function(require,vec3,vec4,quat,Rect,HorizontalAlignment,VerticalAlignment,MeshTopology,MeshIndexType,MeshBuilder,getDeltaTime){
${read('Assets/Scripts/Game.js')}
return {game,hero,heroO,heroL,heroR,intro,audioIcon,cta,sky,pose,place,display};
})(()=>exports,Vector,Vector,{angleAxis:a=>a},{create(){}},{},{},{},{},Mesh,()=>dt);
visuals.sort((a,b)=>a.renderOrder-b.renderOrder);
function touch(type,x,y,id=1){
    events['Touch'+type+'Event']({getTouchPosition:()=>({x:x/40,y:(400-y)/40}),getTouchId:()=>id});
}
function step(delta){dt=delta;events.UpdateEvent()}
`;
const html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>Zest Surge</title><!-- ${read('Assets/Fonts/OFL.txt')} -->
<style>@font-face{font-family:Fredoka;src:url(data:font/ttf;base64,${b64("Assets/Fonts/Arcade.ttf")})}
body{margin:0;background:#0b1028;display:grid;place-items:center;height:100dvh;overflow:hidden}
canvas{display:block;width:min(100vw,56.25dvh);height:min(177.77778vw,100dvh);touch-action:none;cursor:crosshair}</style>
<canvas width="900" height="1600" aria-label="Zest Surge. Press play and swipe across the fruit. Avoid bombs."></canvas>
<script>
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),scale=2;
const audioTracks={music:"data:audio/wav;base64,${b64('Assets/Audio/Surge.wav')}",hitSound:"data:audio/wav;base64,${b64('Assets/Audio/Slice.wav')}"};
${shared}
function send(e,type){
    const r=canvas.getBoundingClientRect();
    touch(type,450*((e.clientX-r.left)/r.width-.5),800*(e.clientY-r.top)/r.height,e.pointerId);
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);send(e,'Start')};
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))send(e,'Move')};
canvas.onpointerup=canvas.onpointercancel=e=>send(e,'End');
function frame(now){step(prev?(now-prev)/1000:0);prev=now;render();requestAnimationFrame(frame)}
document.fonts.load('700 24px Fredoka').then(()=>requestAnimationFrame(frame));
</script></html>`;
fs.writeFileSync('PlayOffline.html',html);
GlobalFonts.registerFromPath(path.resolve('Assets/Fonts/Arcade.ttf'),'Fredoka');
function scene(w,h,scale){
    const canvas=createCanvas(w,h),ctx=canvas.getContext('2d');
    const math=Object.create(Math);
    let seed=807;
    math.random=()=>((seed=seed*16807%2147483647)/2147483647);
    const recording=shared.replace('return {game,hero,','return {get lastSlice(){return lastSound},game,hero,');
    const api=vm.runInNewContext(recording+';({view,step,touch,render,visuals})',{canvas,ctx,scale,Path2D,audioTracks:{},Math:math});
    return {...api,canvas};
}
// The illustrated icon is a standalone asset. Do not overwrite it on rebuild.
const video=process.argv.includes('--video'),frames=[],hitTimes=[];
const firstFrame=66,frameCount=240,fps=30;
const sim=video?scene(1080,1920,2.4):scene(720,1280,1.6);
const {touch,step,view,render,canvas}=sim;
const snap=file=>{render();fs.writeFileSync('publishing/'+file+'.png',canvas.toBuffer('image/png'))};
step(.01);snap('Start');
touch('Start',0,554);touch('End',0,554);
let bombSeen=false,rushed=false,blastFrame=-100;let pathPoints=[],last=0,swipes=0;
const game=view.game;
let previousHit=-10;
for(let f=0;f<2700;f++){
    step(1/30);
    const visible=game.fruit.filter(q=>q.y<460&&q.kind!==3).sort((a,b)=>a.x-b.x);
    if(visible.length&&f>last+16&&!pathPoints.length){
        const list=visible.filter(q=>q.y<445);
        if(list.length&&list.every(q=>q.y<425)&&game.fruit.every(q=>q.y<460||q.kind===3)){
            const dir=swipes++%2?-1:1;
            if(dir<0)list.reverse();
            const start=list[0],end=list.at(-1);
            const route=[[start.x-66*dir,start.y+35],...list.map(q=>[q.x,q.y-17]),[end.x+70*dir,end.y-58]];
            for(let j=1;j<route.length;j++){
                const a=route[j-1],b=route[j];
                for(let k=0;k<2;k++)pathPoints.push([a[0]+(b[0]-a[0])*k/2,a[1]+(b[1]-a[1])*k/2]);
            }
            pathPoints.push(route.at(-1));
            touch('Start',...pathPoints.shift());last=f;
        }
    }
    if(pathPoints.length)touch(pathPoints.length===1?'End':'Move',...pathPoints.shift());
    if(f===last+3&&swipes===1)snap('Slice');
    if(!bombSeen&&game.fruit.some(q=>q.kind===3&&q.y<400)){snap('Bomb');bombSeen=true}
    if(bombSeen&&blastFrame<0&&game.lives===3&&!pathPoints.length){
        const bomb=game.fruit.find(q=>q.kind===3&&q.y<395);
        if(bomb){
            touch('Start',bomb.x-46,bomb.y-24);
            touch('End',bomb.x+46,bomb.y+24);
            blastFrame=f;
        }
    }
    if(f===blastFrame+4)snap('Explosion');
    if(!rushed&&game.surgeUntil>game.t&&f===last+4){snap('Rush');rushed=true}
    if(game.state==='result'){
        for(let i=0;i<30;i++)step(1/30);
        snap('Result');break;
    }
    // Deliberately catch bombs in the demo after showing the score boost.
    if(f>430&&rushed&&!pathPoints.length){
        const bomb=game.fruit.find(q=>q.kind===3&&q.y<435);
        if(bomb){touch('Start',bomb.x-45,bomb.y);touch('End',bomb.x+45,bomb.y);}
    }
    if(video&&f>=firstFrame&&f<firstFrame+frameCount){
        render();frames.push(canvas.toBuffer('image/png'));
        if(f===firstFrame)fs.writeFileSync('publishing/PreviewCover.png',frames[0]);
    }
    if(view.lastSlice!==previousHit&&f>=firstFrame-1&&f<firstFrame+frameCount-1){
        hitTimes.push(Math.round((f+1-firstFrame)*1000/fps));
    }
    previousHit=view.lastSlice;
}
if(game.state!=='result'||!bombSeen||!rushed)throw Error('Demo did not cover all states: '+[game.state,bombSeen,rushed]);
console.log('Autoplay:',game.state,game.score,game.sliced,game.longest);
if(video){
    const ff=process.env.FFMPEG||'ffmpeg';
    if(frames.length!==frameCount||!hitTimes.length)throw Error('Missing preview frames or audio cues');
    // Reuse the actual game track and align its existing slice sample with each hit.
    const duration=frameCount/fps;
    const filters=[
        '[1:a]atrim=start='+firstFrame/fps+':duration='+duration+',asetpts=PTS-STARTPTS,volume=0.66[bed]',
        '[2:a]volume=0.74,asplit='+hitTimes.length+hitTimes.map((_,i)=>'[s'+i+']').join(''),
        ...hitTimes.map((t,i)=>'[s'+i+']adelay='+t+',apad[hit'+i+']'),
        '[bed]'+hitTimes.map((_,i)=>'[hit'+i+']').join('')+'amix=inputs='+(hitTimes.length+1)+
        ':duration=first:dropout_transition=0,volume='+(hitTimes.length+1)+
        ',afade=t=in:d=0.04,afade=t=out:st='+(duration-.27)+':d=0.27,aresample=48000[out]'
    ].join(';');
    execFileSync(ff,['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-i','pipe:0',
        '-i','Assets/Audio/Surge.wav','-i','Assets/Audio/Slice.wav','-filter_complex',filters,
        '-map','0:v','-map','[out]','-c:a','aac','-b:a','128k','-vcodec','libx264','-pix_fmt','yuv420p',
        '-crf','16','-movflags','+faststart','preview.mp4'],{input:Buffer.concat(frames)});
}
if(video||process.argv.includes('--sync-media')){
    let info=read('ZestSurge.esproj');
    for(const [key,file] of [['iconHash','icon.png'],['videoPreviewHash','preview.mp4']]){
        info=info.replace(new RegExp(key+': .*'),key+': '+crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex'));
    }
    fs.writeFileSync('ZestSurge.esproj',info);
}
