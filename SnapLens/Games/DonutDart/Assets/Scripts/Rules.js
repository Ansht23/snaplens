//@component
var goal=1000;
var pace=[[0,0],[.34,1],[1.36,5],[2.4,14],[3.8,42],[5.4,105],[7,260],[9,530],[11.6,950],[12.5,990],[14.9,1000]];
function count(t){
    for(var i=1;i<pace.length;i++){
        var a=pace[i-1],b=pace[i];
        if(t<=b[0])return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]);
    }
    return goal;
}
function size(n){return .235+.765/Math.sqrt(1+n/10);}
function radius(n){return 23*size(n)*Math.pow(1-n/1240,.72);}
// The steel tip travels along a ray from a fixed pivot. The face of the
// plank and the donut center are measured on that same ray.
var pivot=549,plank=422,face=344,clearance=6,gateTime=.132;
// One out of six sweeps is gold. Each sweep travels from one extreme
// to the other. The gate opens and closes once per two sweeps.
var sweepTime=1.6;
function angleAt(t){return -.64*Math.cos(t*Math.PI/sweepTime);}
function gapAt(t){
    var cycle=.5+.5*Math.cos(t*Math.PI/sweepTime);
    return 1+(24+11*Math.exp(-t*.08))*cycle;
}
exports.sweepTime=sweepTime;
function project(angle,y){return (pivot-y)*Math.tan(angle);}
function Run(random){this.random=random||Math.random;this.best=0;this.reset();}
Run.prototype.track=function(){
    this.pass=Math.floor((this.t+1e-8)/sweepTime)%6;this.gold=this.pass===this.goldPass;
    this.angle=angleAt(this.t);this.gap=gapAt(this.t);
};
Run.prototype.reset=function(){
    this.goldPass=Math.floor(this.random()*6);this.state='aim';this.t=this.progress=this.score=0;
    this.reason='';this.blocked=false;this.cleared=false;this.error=0;this.gateX=0;
    this.track();
};
Run.prototype.tap=function(){
    if(this.state==='aim'){
        this.gateX=project(this.angle,plank);
        this.error=project(this.angle,face);
        this.state='fly';this.t=0;
    }else if(this.state==='over'&&this.t>.42)this.reset();
};
Run.prototype.tick=function(dt){
    this.t+=dt;
    if(this.state==='aim'){this.track();return;}
    if(this.state==='over'){
        if(this.score<goal&&this.t>1.6)this.reset();
        return;
    }
    if(!this.cleared){
        if(this.t<gateTime)return;
        if(Math.abs(this.gateX)+clearance>this.gap+1e-8){
            this.state='over';this.blocked=true;this.t=0;
            this.reason=this.gap<clearance?'GAP CLOSED':'HIT THE PLANK';
            return;
        }
        this.cleared=true;
    }
    this.progress=count(this.t);
    var limit=this.gold?goal:goal-1;
    while(this.score<Math.min(limit,Math.floor(this.progress))){
        if(Math.abs(this.error)>radius(this.score)+1e-8){
            this.state='over';this.reason=this.error<0?'LEFT OF CENTER':'RIGHT OF CENTER';
            this.progress=this.score+1;this.t=0;return;
        }
        this.score++;this.best=Math.max(this.best,this.score);
    }
    if(this.score===limit){this.state='over';this.reason=this.gold?'PERFECT STACK!':'FULL STACK!';this.progress=limit;this.t=0;}
};
exports.Run=Run;exports.size=size;exports.radius=radius;exports.goal=goal;
exports.pivot=pivot;exports.plank=plank;exports.face=face;exports.project=project;
exports.gapAt=gapAt;exports.angleAt=angleAt;exports.gateTime=gateTime;exports.clearance=clearance;
