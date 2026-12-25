//@component
// All angles are clockwise radians from vertical. The protected sector is below.
var limit=Math.PI/3,origin=635,maxRocks=9,period=.172;
// Four 15-second waves per step, plus one fixed increase above 5,000.
var hardThreshold=5000,powerDuration=10;
function level(wave){return Math.max(0,Math.min(4,Math.floor((wave-1)/4)));}
function speedFactor(wave,score){return (1+.08*level(wave))*(score>hardThreshold?1.2:1);}
exports.speedFactor=speedFactor;
function bound(v,a,b){return Math.min(b,Math.max(a,v));}
function entry(a,r){
    return Math.min((166-r*.35)/Math.max(.001,Math.abs(Math.sin(a))),
        (origin-200-r)/Math.max(.001,Math.cos(a)));
}
function Run(random){
    this.random=random||Math.random;this.best=0;this.round();
    this.state='aim';
}
Run.prototype.add=function(a,hp,distance,speed){
    if(this.rocks.length===maxRocks)return;
    var radius=14+hp*4;
    a=bound(a,-limit,limit);
    this.rocks.push({a:a,r:radius,range:distance||entry(a,radius),speed:speed||42,
        hp:hp,type:hp,spin:this.random()*6.28,flash:0,age:0});
};
Run.prototype.round=function(){
    this.state='play';this.t=0;this.rocks=[];this.lives=3;this.kills=0;
    this.score=0;this.dir=0;this.hold=false;this.cooldown=0;this.shot=0;this.beam=0;
    this.damage=0;this.events=[];this.next=.93;this.wave=1;this.spawned=0;this.hardSpawns=0;
    this.power=null;this.boost=0;this.shield=0;this.nextPower=3.75;
    this.powerIndex=0;this.guardFlash=0;
    this.add(0,1,317,61);this.add(-.46,2,267,44);this.add(.63,3,207,32);
};
Run.prototype.point=function(x,y){
    var a=Math.atan2(x,origin-y);
    if(Math.abs(x)<6&&y>=origin-6)return;
    this.dir=bound(a,-limit,limit);
};
Run.prototype.press=function(x,y){
    if(this.state==='over'&&this.t<.55)return;
    if(this.state!=='play')this.round();
    this.point(x,y);this.hold=true;
    if(this.cooldown<=0)this.fire();
};
Run.prototype.release=function(){this.hold=false;};
Run.prototype.fire=function(){
    this.shot=this.dir;this.cooldown=period;this.beam=.112;
    this.length=entry(this.dir,0)+15;
    var nearest=-1,dist=Infinity;
    for(var i=0;i<this.rocks.length;i++){
        var r=this.rocks[i],angle=r.a-this.dir;
        var side=r.range*Math.sin(angle),reach=r.range*Math.cos(angle),rad=r.r+3;
        if(reach<=0||Math.abs(side)>rad)continue;
        var edge=reach-Math.sqrt(Math.max(0,rad*rad-side*side));
        if(edge<dist){nearest=i;dist=edge;}
    }
    var event={kind:'laser',x:0,y:origin,value:0};
    var p=this.power;
    if(p){
        var dx=Math.sin(this.dir),dy=-Math.cos(this.dir),px=p.x,py=p.y-origin;
        var along=px*dx+py*dy,across=px*dy-py*dx;
        if(along>0&&Math.abs(across)<=26){
            var front=along-Math.sqrt(26*26-across*across);
            if(front<dist){
                this.power=null;this[p.kind]=powerDuration;this.length=front+12;
                this.events.push({kind:'power',bonus:p.kind,x:p.x,y:p.y});return;
            }
        }
    }
    if(nearest>=0){
        var rock=this.rocks[nearest];rock.hp--;rock.flash=.105;
        this.length=Math.max(28,dist+6);
        event.x=Math.sin(rock.a)*rock.range;event.y=origin-Math.cos(rock.a)*rock.range;
        event.kind='chip';
        if(rock.hp===0){
            this.kills++;event.kind='break';event.value=rock.type*(this.boost>0?20:10);
            this.score+=event.value;this.best=Math.max(this.best,this.score);
            this.rocks.splice(nearest,1);
        }
    }
    this.events.push(event);
};
Run.prototype.spawnRock=function(k,partner){
    if(this.rocks.length>=maxRocks)return;
    var a,tries=0,crowded;
    do{
        crowded=false;
        if(partner===undefined){
            a=(2*this.random()-1)*(this.random()<.42 ? .38 : limit);
        }else{
            // The partner arrives from the opposite side of the ship.
            var inner=Math.max(0,.60-Math.abs(partner));
            a=(partner<0?1:-1)*(inner+(limit-inner)*this.random());
        }
        for(var i=0;i<this.rocks.length;i++){
            if(Math.abs(a-this.rocks[i].a)<.26){crowded=true;break;}
        }
    }while(crowded&&++tries<14);
    var roll=this.random(),hp=roll<.48-.24*k?1:roll<.81-.18*k?2:3;
    var range=entry(a,14+hp*4);
    var speed=30*(1.08-this.random()*.16)*(1.12-.08*hp);
    this.add(a,hp,range,speed*Math.pow(range/165,.84));
    this.spawned++;
    return a;
};
Run.prototype.spawn=function(){
    var k=level(this.wave)/4,hard=this.score>hardThreshold;
    var first=this.spawnRock(k);
    if(hard&&first!==undefined){
        this.hardSpawns++;
        if(this.hardSpawns%3===0)this.spawnRock(k,first);
    }
    this.next+=(.96-.16*k+this.random()*.12)*(hard ? .90 : 1);
};
Run.prototype.tick=function(dt){
    if(this.state==='aim')return;
    this.t+=dt;this.damage=Math.max(0,this.damage-dt);this.beam=Math.max(0,this.beam-dt);
    if(this.state==='over')return;
    this.boost=this.boost<=dt+1e-8?0:this.boost-dt;
    this.shield=this.shield<=dt+1e-8?0:this.shield-dt;
    this.guardFlash=Math.max(0,this.guardFlash-dt);
    this.nextPower-=dt;
    if(this.nextPower<=0){
        this.nextPower+=11;
        this.power={kind:['boost','shield'][this.powerIndex++%2],age:0,sign:this.random()<.5?1:-1,x:0,y:296};
    }
    if(this.power){
        var p=this.power;p.age+=dt;
        p.x=p.sign*(139-55.6*p.age);p.y=298+36*Math.sin(p.age*1.8)+p.age*10;
        if(p.age>=5)this.power=null;
    }
    this.wave=1+Math.floor((this.t+1e-8)/15);this.next-=dt;
    if(this.next<=0)this.spawn();
    var speedScale=speedFactor(this.wave,this.score);
    for(var i=this.rocks.length-1;i>=0;i--){
        var r=this.rocks[i];r.range-=r.speed*speedScale*dt;r.age+=dt;r.flash=Math.max(0,r.flash-dt);
        if(this.shield>0&&r.range<=r.r+47){
            this.rocks.splice(i,1);this.guardFlash=.25;
            this.events.push({kind:'deflect',x:Math.sin(r.a)*47,y:origin-Math.cos(r.a)*47});
            continue;
        }
        if(r.range>r.r+22)continue;
        this.rocks.splice(i,1);this.lives--;this.damage=.36;
        this.events.push({kind:'impact',x:Math.sin(r.a)*24,y:origin-Math.cos(r.a)*24});
        if(this.lives===0){
            this.state='over';this.t=0;this.hold=false;this.beam=0;this.power=null;this.boost=this.shield=0;return;
        }
    }
    this.cooldown-=dt;
    if(this.hold&&this.cooldown<=0){
        var extra=Math.max(-dt,this.cooldown);this.fire();this.cooldown+=extra;
    }
};
exports.Run=Run;exports.limit=limit;exports.origin=origin;exports.maxRocks=maxRocks;exports.entry=entry;
