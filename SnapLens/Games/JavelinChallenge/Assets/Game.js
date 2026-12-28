// Distances are metres. Store scores as integer centimetres.
// Each perfect window is +/-18 ms. Vary the tempo between attempts only.
var optimum=Math.atan(31.5/Math.sqrt(31.5*31.5+2*9.81*2.1))*180/Math.PI;
function tempo(g){
    var random=g.io.random||Math.random;
    g.aimRate=2.85+.7*random();
    g.powerRate=1.95+.5*random();
    g.angleBand=35*Math.sin(.018*g.aimRate);
    g.powerBand=.018*g.powerRate;
    g.optimum=optimum;
    g.aimHit=false;g.powerHit=false;g.perfect=false;
}
function Game(io){
    this.io=io;tempo(this); this.best=io.read('best'); this.phase='angle';
    this.plus=false; this.busy=false; this.notice=''; this.age=0;
    this.angle=10; this.power=0; this.today=-1; this.refresh();
}
Game.prototype.refresh=function(){
    var now=this.io.now(), key=now.getFullYear()*10000+(now.getMonth()+1)*100+now.getDate();
    if(key!==this.today){
        this.today=key;
        var saved=this.io.read('quota');
        this.used=Math.floor(saved/10)===key?saved%10:0;
        if(this.phase==='locked'&&!this.used)this.reset();
    }
    if(!this.plus&&this.used>=3&&this.phase==='angle')this.phase='locked';
    var midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
    this.seconds=Math.ceil((midnight-now)/1000);
};
Game.prototype.reset=function(){
    tempo(this);this.phase='angle';this.age=0;this.angle=10;this.power=0;this.notice='';this.boardNote='';
};
Game.prototype.access=function(yes){
    if(!yes)return;
    this.plus=true;this.notice='';
    if(this.phase==='locked')this.reset();
};
Game.prototype.tap=function(button){
    this.refresh();
    if(this.busy)return;
    if(this.phase==='result'||this.phase==='locked'){
        if(!button)return;
        if(!this.plus&&this.used>=3){
            var self=this;this.busy=true;this.notice='';
            this.io.offer(function(ok,reason){
                self.busy=false;
                if(ok){self.access(true);self.reset();}
                else self.notice=reason||'Come back tomorrow for 3 throws';
            });
        }else this.reset();
        return;
    }
    if(this.phase==='angle'){
        this.aimHit=Math.abs(this.angle-optimum)<=this.angleBand;
        if(this.aimHit)this.angle=optimum;
        this.phase='power';this.age=0;this.io.sound('lock');
    }else if(this.phase==='power'&&this.age>.12){
        if(!this.plus){
            if(this.used>=3){this.phase='locked';return;}
            this.io.write('quota',this.today*10+(++this.used));
        }
        this.powerHit=this.power>=1-this.powerBand;
        this.perfect=this.aimHit&&this.powerHit;
        if(this.powerHit)this.power=1;
        // A clean release needs both good form and power. Scale losses smoothly.
        var form=Math.max(0,Math.abs(this.angle-optimum)-this.angleBand);
        var miss=Math.max(0,1-this.power-this.powerBand);
        var speed=31.5-14.5*Math.pow(miss/(1-this.powerBand),.78)-Math.min(4,form*.18);
        // Reserve the final centimetre for a double hit even after rounding.
        if(!this.perfect)speed=Math.min(speed,31.49);
        var rad=this.angle*Math.PI/180;
        this.vx=speed*Math.cos(rad);this.vy=speed*Math.sin(rad);
        this.duration=(this.vy+Math.sqrt(this.vy*this.vy+2*9.81*2.1))/9.81;
        this.phase='throw';this.age=0;this.io.sound('launch');
    }
};
Game.prototype.tick=function(dt){
    this.age+=dt;
    if(this.phase==='angle')this.angle=45-35*Math.cos(this.age*this.aimRate);
    if(this.phase==='power')this.power=1-Math.abs((this.age*this.powerRate)%2-1);
    if(this.phase==='throw'&&this.age>=.42){this.phase='flight';this.age=0;}
    if(this.phase==='flight'){
        var t=Math.min(this.duration,this.age);
        this.x=this.vx*t;this.y=Math.max(0,2.1+this.vy*t-4.905*t*t);
        this.pitch=Math.atan2(this.vy-9.81*t,this.vx);
        if(t===this.duration){
            this.y=0;this.phase='land';this.age=0;this.score=Math.round(this.x*100);
            this.previous=this.best;this.pb=this.score>this.best;
            if(this.pb){this.best=this.score;this.io.write('best',this.score);}
            this.io.sound('impact');
            if(this.io.submit)this.io.submit(this.best);
        }
    }else if(this.phase==='land'&&this.age>.76){
        this.age=0;this.phase='result';if(this.pb)this.io.sound('record');
    }
};
Game.prototype.touch=function(x,y){
    if(this.phase==='locked'||this.phase==='result'){
        if(Math.abs(x)<=139&&Math.abs(y-591)<=24){
            if(this.io.board)this.io.board(this);
            return;
        }
    }
    this.tap(Math.abs(x)<=139&&Math.abs(y-485)<=31);
};
exports.Game=Game;
