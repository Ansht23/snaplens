//@component
// One throw, one fixed cutting height. The camera pulls back as the chain grows.
var goal=1000, height=60;
// Seconds after first contact, cumulative fruit count. Decelerate for the last ten.
var pace=[[0,1],[0.96,5],[1.90,10],[3.28,32],[4.7,60],[6.26,100],
          [6.8,125],[7.25,170],[8.24,297],[11.75,782],[12.99,956],
          [13.26,979],[13.52,988],[13.77,990],[16.57,1000]];
function countAt(t){
    for(var i=1;i<pace.length;i++){
        var a=pace[i-1],b=pace[i];
        if(t<=b[0])return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]);
    }
    return goal;
}
function zoom(n){
    return 0.2+0.8/Math.sqrt(1+Math.max(0,n)/6);
}
function aimAt(t){return 35+54*Math.sin(3.12*t-0.38);}
function Run(){
    this.best=0;
    this.reset();
}
Run.prototype.reset=function(){
    this.phase='aim';this.t=0;this.score=0;this.progress=0;this.reason='';
    this.height=aimAt(0);
};
Run.prototype.tap=function(){
    if(this.phase==='won'&&this.t>=0.85){this.reset();return;}
    if(this.phase!=='aim')return;
    this.phase='throw';this.t=0;
};
Run.prototype.tick=function(dt){
    this.t+=Math.max(0,Math.min(dt,0.08));
    if(this.phase==='aim'){this.height=aimAt(this.t);return;}
    if(this.phase==='miss'){if(this.t>=1.2)this.reset();return;}
    if(this.phase==='throw'){
        if(this.t<0.145)return;
        this.t-=0.145;this.phase='chain';
    }
    if(this.phase!=='chain')return;
    var target=countAt(this.t);
    // Even a slow frame must collide with every mango it passes.
    while(this.score<Math.floor(target)){
        if(this.height<1||this.height>height*zoom(this.score)){
            this.phase='miss';this.reason=this.height<1?'TOO LOW':'TOO HIGH';
            this.progress=this.score;this.t=0;return;
        }
        this.score++;
        this.best=Math.max(this.best,this.score);
    }
    this.progress=target;
    if(this.score===goal){this.phase='won';this.t=0;}
};
exports.Run=Run;exports.zoom=zoom;exports.goal=goal;exports.height=height;
