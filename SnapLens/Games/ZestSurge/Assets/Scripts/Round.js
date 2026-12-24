// The simulation uses the same 400 x 800 units as the portrait camera.
// Time is in seconds. A throw is evaluated analytically so its apex and
// flight time are independent of the frame rate.
var POINTS=[10,20,30]; // Orange, watermelon, kiwi.
function Round(random) {
    this.random=random||Math.random;
    this.best=0;
    this.state='ready';
    this.lives=3;
    this.fruit=[];
    this.t=0;
}
Round.prototype.start=function(){
    this.state='play';
    this.lives=3;
    this.record=false;
    this.t=0;
    this.next=0;
    this.wave=0;
    this.score=this.sliced=this.charge=this.longest=this.combo=0;
    this.surgeUntil=this.chainUntil=0;
    this.fruit.length=0;
    this.tick(0);
};
Round.prototype.launch=function(){
    // Difficulty follows points earned and caps at a sustainable pace.
    var r=this.random,n=this.wave++;
    var fast=.58*Math.min(1,this.score/650)+.42*Math.min(1,this.score/3000);
    var count=n===0?3:2+(r()<.48+fast*.35?1:0);
    var danger=n>=2 && (n%3===2 || r()<.16+fast*.16);
    var slot=danger?Math.floor(r()*count):-1;
    var offset=(r()-.5)*42;
    var lift=n===0?333:275+r()*120;
    var slope=(r()-.5)*105;
    // Scale both trajectory and cadence. Only new throws change pace.
    var speed=1.06-.44*fast;
    for(var i=0;i<count;i++){
        var side=i-(count-1)/2;
        var k=i===slot?3:(i+n)%3;
        var mid=offset+side*(count===2?148:103);
        var h=lift+side*slope;
        var a=(r()-.5)*.64;
        var f={kind:k,radius:k===3?29:35,mid:mid,top:h,
            dx:-side*(20+r()*16)+(r()-.5)*36,
            birth:this.t+i*.052,flight:speed*(.96+.08*r()),spin:(r()-.5)*(k===3?.58:3),
            initial:a,angle:a,x:mid,y:904};
        this.fruit.push(f);
    }
    this.next=this.t+1.42-.75*fast+r()*.08;
};
Round.prototype.tick=function(dt){
    if(this.state!=='play')return;
    this.t+=dt;
    if(this.t>=this.next)this.launch();
    if(this.t>this.chainUntil)this.combo=0;
    for(var i=this.fruit.length-1;i>=0;i--){
        var f=this.fruit[i],t=(this.t-f.birth)/f.flight-1;
        f.y=f.top+(870-f.top)*t*t;
        f.x=f.mid+f.dx*t;
        f.angle=f.initial+f.spin*t;
        if(t>1){
            if(f.kind!==3)this.charge=Math.max(0,this.charge-1);
            this.fruit.splice(i,1);
        }
    }
};
// Resolve intersections in travel order so a bomb cuts the chain even
// when the finger crosses multiple targets between consecutive frames.
Round.prototype.swipe=function(x,y,u,v){
    var dx=u-x,dy=v-y,len=dx*dx+dy*dy,hits=[];
    if(this.state!=='play'||len<1)return hits;
    this.fruit.forEach(function(f){
        var p=Math.max(0,Math.min(1,((f.x-x)*dx+(f.y-y)*dy)/len));
        var a=x+p*dx-f.x,b=y+p*dy-f.y;
        if(a*a+b*b<=f.radius*f.radius)hits.push({f:f,p:p});
    });
    hits.sort(function(a,b){return a.p-b.p;});
    for(var i=0;i<hits.length;i++){
        var hit=hits[i],q=hit.f;
        this.fruit.splice(this.fruit.indexOf(q),1);
        if(q.kind===3){
            hit.points=0;
            this.lives--;
            this.charge=this.combo=this.surgeUntil=0;
            if(this.lives===0){
                this.record=this.score>this.best;
                this.best=Math.max(this.best,this.score);
                this.state='result';
                this.fruit.length=0;
                hits.length=i+1;
                break;
            }
        }else{
            this.sliced++;
            this.combo++;
            this.longest=Math.max(this.longest,this.combo);
            this.chainUntil=this.t+.38;
            var hot=this.surgeUntil>this.t;
            hit.points=POINTS[q.kind]*(hot?2:1);
            if(!hot && ++this.charge===8){
                this.surgeUntil=this.t+5;
                this.charge=0;
                hit.surge=true;
            }
        }
        this.score+=hit.points;
        hit.combo=this.combo;
    }
    return hits;
};
exports.Round=Round;
