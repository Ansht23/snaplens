// Build a portable, offline review copy from the Lens scripts and their local media.
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..');
function read(file,encoding='utf8'){return fs.readFileSync(path.join(base,'Assets',file),encoding);}
const html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>Candy Catch</title>
<!-- ${read('Fonts/OFL.txt')} -->
<style>
@font-face{font-family:Fredoka;src:url(data:font/ttf;base64,${read('Fonts/Arcade.ttf','base64')})}
body{margin:0;background:#172b3c;display:grid;place-items:center;height:100dvh;overflow:hidden}
canvas{display:block;width:min(100vw,50dvh);height:min(200vw,100dvh);touch-action:none;cursor:pointer}
</style>
<canvas width="800" height="1600" aria-label="Candy Catch. Drag the character to catch candy. Three misses end the game."></canvas>
<script>
const exports={};
(function(exports){${read('CandyGame.js')}
})(exports);
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),events={},visuals=[];
const audioTracks={biteSound:'data:audio/wav;base64,${read('Audio/bite.wav','base64')}'};
let dt=0,prev=0;
function Vector(x,y,z,w){Object.assign(this,{x,y,z,w});}
function make(name){
    const o={name,enabled:true,x:0,y:0,sx:1,sy:1,angle:0,setParent(p){this.parent=p;},
        getTransform(){return this;},setLocalPosition(p){this.x=p.x*40;this.y=-p.y*40;},
        setLocalScale(s){this.sx=s.x;this.sy=s.y;},setLocalRotation(a){this.angle=-a;},
        createComponent(type){
            if(type==='Component.AudioComponent'){
                return {isPlaying(){return !!this.player&&!this.player.paused&&!this.player.ended;},stop(){this.player?.pause();},play(){this.player=new Audio(this.audioTrack);this.player.volume=this.volume;this.player.play().catch(()=>{});}};
            }
            const c={type,o,textFill:{},getSceneObject(){return o;}};visuals.push(c);return c;
        }};
    return o;
}
function Mesh(){
    this.appendVerticesInterleaved=v=>this.v=v;
    this.appendIndices=i=>this.i=i;
    this.updateMesh=()=>{};
    this.getMesh=()=>{
        const path=new Path2D();
        // Each fan starts at a new vertex index. Keep the polygon outline to avoid triangle seams.
        for(let i=0;i<this.i.length;){
            const first=this.i[i],p=this.v;
            path.moveTo(p[first*8]*40,-p[first*8+1]*40);
            path.lineTo(p[(first+1)*8]*40,-p[(first+1)*8+1]*40);
            while(i<this.i.length&&this.i[i]===first){
                const j=Math.max(this.i[i+1],this.i[i+2])*8;
                path.lineTo(p[j]*40,-p[j+1]*40);i+=3;
            }
            path.closePath();
        }
        return path;
    };
}
const script={...audioTracks,getSceneObject:()=>make('root'),material:{clone:()=>({mainPass:{}})},
    camera:{size:20,getOrthographicSize:()=>({x:10,y:20}),screenSpaceToWorldSpace:p=>p},
    createEvent:n=>({bind:f=>events[n]=f})};
const print=message=>console.log(message);
const global={scene:{createSceneObject:make},touchSystem:{enableTouchBlockingException(){}},
    persistentStorageSystem:{store:{
        has:key=>localStorage.getItem(key)!==null,getInt:key=>Number(localStorage.getItem(key)),
        putInt:(key,value)=>localStorage.setItem(key,String(value))
    }}};
function rgb(c){return 'rgb('+[c.x,c.y,c.z].map(n=>Math.round(n*255)).join(',')+')';}
function render(){
    for(const c of visuals){
        const chain=[];
        let o=c.o;
        while(o&&o.enabled){chain.push(o);o=o.parent;}
        if(o)continue;
        ctx.setTransform(2,0,0,2,400,800);
        for(let i=chain.length-1;i>=0;i--){
            const a=chain[i];ctx.translate(a.x,a.y);ctx.rotate(a.angle);ctx.scale(a.sx,a.sy);
        }
        if(c.mesh){ctx.fillStyle=rgb(c.mainMaterial.mainPass.baseColor);ctx.fill(c.mesh);}
        else{
            ctx.font='650 '+c.size*40/43.886+'px Fredoka';ctx.textAlign='center';ctx.textBaseline='middle';
            ctx.fillStyle=rgb(c.textFill.color);ctx.fillText(c.text,0,0);
        }
    }
}
const runtime=(function(require,vec3,vec4,quat,Rect,HorizontalAlignment,VerticalAlignment,MeshTopology,MeshIndexType,MeshBuilder,getDeltaTime){
${read('PerfectDrop.js')}
return {game,cancelInput,updateVisuals};
})(name=>name==='./CandyGame'?exports:null,Vector,Vector,{angleAxis:a=>a},{create(){}},{},{},{},{},Mesh,()=>dt);
visuals.sort((a,b)=>a.renderOrder-b.renderOrder);
function args(e){const r=canvas.getBoundingClientRect(),x=10*((e.clientX-r.left)/r.width-0.5),y=20*(0.5-(e.clientY-r.top)/r.height);return {getTouchPosition:()=>({x,y}),getTouchId:()=>e.pointerId};}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);events.TouchStartEvent(args(e));render();});
canvas.addEventListener('pointermove',e=>{events.TouchMoveEvent(args(e));render();});
canvas.addEventListener('pointerup',e=>{events.TouchEndEvent(args(e));render();});
canvas.addEventListener('pointercancel',()=>{runtime.cancelInput();runtime.updateVisuals();render();});
window.addEventListener('blur',()=>{runtime.cancelInput();runtime.updateVisuals();render();});
window.perfectDrop={...runtime,events,render,step(seconds){dt=seconds;events.UpdateEvent();render();},getVisualCount:()=>visuals.length};
function frame(now){if(window.freezeGame){prev=now;requestAnimationFrame(frame);return;}dt=prev?(now-prev)/1000:0;prev=now;events.UpdateEvent();render();requestAnimationFrame(frame);}
document.fonts.load('650 24px Fredoka').then(()=>requestAnimationFrame(frame));
</script></html>`;
fs.writeFileSync(path.join(base,'PlayOffline.html'),html);
