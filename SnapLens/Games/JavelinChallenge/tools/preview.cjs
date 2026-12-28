const fs=require('fs'),{createCanvas,GlobalFonts}=require('@napi-rs/canvas');
const Game=require('../Assets/Game').Game,draw=require('../Assets/Draw').draw;
const font=fs.readFileSync('Assets/Fonts/Arcade.ttf');
GlobalFonts.register(font,'Arcade');
function paint(ctx,g){
    const labels=[];
    draw(g,(c,p)=>{
        ctx.beginPath();ctx.moveTo(p[0],p[1]);
        for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);
        ctx.closePath();ctx.fillStyle='#'+c;ctx.fill();
    },(...a)=>labels.push(a));
    for(const [k,v,x,y,s,c] of labels){
        ctx.fillStyle='#'+c;ctx.font=s+'px Arcade';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(v,x,y+1);
    }
}
const src=f=>fs.readFileSync('Assets/'+f+'.js','utf8');
fs.writeFileSync('PlayOffline.html',`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Javelin Challenge | Practice</title>
<style>@font-face{font-family:Arcade;src:url(data:font/ttf;base64,${font.toString("base64")})}body{margin:0;display:grid;place-items:center;background:#0c152d;color:white;font:14px Arcade;height:100dvh}canvas{width:min(100vw,46dvh);border-radius:20px;touch-action:none;cursor:pointer}button{background:#caff39;color:#102044;border:0;padding:7px 12px;border-radius:12px;font:inherit}</style>
<canvas width="800" height="1600"></canvas><div>Offline practice &nbsp; <button>Reset trials</button></div><script>
var exports={};${src("Game")}
${src("Draw")}
${paint}
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');ctx.scale(2,2);ctx.translate(200,0);
const g=new Game({now:()=>new Date(),read:()=>0,write:()=>{},board:g=>g.boardNote='Rankings open in Snapchat',sound:k=>new Audio('Assets/Audio/'+k+'.wav').play().catch(()=>{}),offer:done=>done(confirm('Offline simulation only. Try unlimited throws? No purchase will be made.'))});
let last=performance.now();function loop(now){g.tick(Math.min(.08,(now-last)/1000));last=now;g.refresh();paint(ctx,g);requestAnimationFrame(loop)}requestAnimationFrame(loop);
canvas.onpointerdown=e=>{const r=canvas.getBoundingClientRect();g.touch((e.clientX-r.left)*400/r.width-200,(e.clientY-r.top)*800/r.height)};
document.querySelector('button').onclick=()=>location.reload();
</script>`);
const canvas=createCanvas(720,1280),ctx=canvas.getContext('2d');
ctx.scale(1.6,1.6);ctx.translate(225,0);
const g=new Game({now:()=>new Date(),random:()=>.5,read:()=>0,write:()=>{},sound:()=>{},offer:()=>{}});
const video=process.argv.includes('--video');
const pcm=require('os').tmpdir()+'/jav-preview.pcm';
if(video){
    const audio=Buffer.alloc(44100*2*9.4);
    for(const [k,f] of [['lock',44],['launch',58],['impact',208],['record',231]]){
        fs.readFileSync('Assets/Audio/'+k+'.wav').copy(audio,f*1470*2,44);
    }
    fs.writeFileSync(pcm,audio);
}
const ff=video?require('child_process').spawn(require.resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'),['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','720x1280','-r','30','-i','-','-f','s16le','-ar','44100','-ac','1','-i',pcm,'-c:a','aac','-pix_fmt','yuv420p','-c:v','libx264','-crf','19','-movflags','+faststart','preview.mp4'],{stdio:['pipe','inherit','inherit']}):null;
(async()=>{
for(let i=0;i<282;i++){
 if(i===44||i===58)g.tap(true);g.tick(1/30);
 if(!video&&![15,55,130,217,260].includes(i))continue;
 paint(ctx,g);
 if([15,55,130,217,260].includes(i)){
   const small=createCanvas(360,640);small.getContext('2d').drawImage(canvas,0,0,360,640);
   fs.writeFileSync(require('os').tmpdir()+'/jav'+i+'.png',small.toBuffer('image/png'));
 }
 if(video&&!ff.stdin.write(canvas.data()))await new Promise(r=>ff.stdin.once('drain',r));
}
if(video){ff.stdin.end();ff.on('close',code=>{if(code!==0)process.exitCode=1;});}
})();
const icon=createCanvas(320,320),ic=icon.getContext('2d');
ic.scale(320/190,320/190);ic.translate(193,-348);
const avatar=new Game({now:()=>new Date(),read:()=>0});avatar.angle=40;
paint(ic,avatar);
fs.writeFileSync('icon.png',icon.toBuffer('image/png'));


