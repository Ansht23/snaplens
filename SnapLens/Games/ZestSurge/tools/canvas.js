function Vector(x,y,z,w){Object.assign(this,{x,y,z,w});}
function make(name){
    const o={name,enabled:true,x:0,y:0,sx:1,sy:1,angle:0,setParent(p){this.parent=p;},
        getTransform(){return this;},setLocalPosition(p){this.x=p.x*40;this.y=-p.y*40;},
        setLocalScale(s){this.sx=s.x;this.sy=s.y;},setLocalRotation(a){this.angle=-a;},
        createComponent(type){
            if(type==='Component.AudioComponent'){
                return {set volume(v){this.vol=v;if(this.player)this.player.volume=v},get volume(){return this.vol},stop(){this.player?.pause();},play(loops){if(typeof Audio==="undefined")return;this.player=new Audio(this.audioTrack);this.player.loop=loops===-1;this.player.volume=this.volume;this.player.play().catch(()=>{});}};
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
    camera:{size:20,getOrthographicSize:()=>({x:canvas.width/scale/40,y:canvas.height/scale/40}),screenSpaceToWorldSpace:p=>p},
    createEvent:n=>({bind:f=>events[n]=f})};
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
        ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
        for(let i=chain.length-1;i>=0;i--){
            const a=chain[i];ctx.translate(a.x,a.y);ctx.rotate(a.angle);ctx.scale(a.sx,a.sy);
        }
        if(c.mesh){ctx.fillStyle=rgb(c.mainMaterial.mainPass.baseColor);ctx.fill(c.mesh);}
        else{
            ctx.font='700 '+c.size*40/43.886+'px Fredoka';ctx.textAlign='center';ctx.textBaseline='middle';
            ctx.fillStyle=rgb(c.textFill.color);ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=c.size*.049;ctx.lineJoin='round';ctx.strokeText(c.text,0,0);ctx.fillText(c.text,0,0);
        }
    }
}
