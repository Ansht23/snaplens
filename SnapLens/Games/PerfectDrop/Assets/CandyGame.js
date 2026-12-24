// Shared candy-catching rules. Rendering and input live in PerfectDrop.js.
function clamp(n,a,b){return Math.max(a,Math.min(b,n));}
function CandyGame(random){
    this.matchId=0;this.random=random||Math.random;this.best=0;this.phase='title';
    this.score=0;this.lives=3;this.basketX=0;this.candies=[];
    this.time=0;this.nextSpawn=.6;this.serial=0;this.notice='';this.noticeTime=0;
}
CandyGame.prototype.speed=function(){return Math.min(540,210+this.score*12);};
CandyGame.prototype.interval=function(){return Math.max(.45,1.05-this.score*.022);};
CandyGame.prototype.start=function(){
    this.matchId++;this.phase='playing';this.score=0;this.lives=3;this.basketX=0;
    this.candies=[];this.time=0;this.nextSpawn=.6;this.notice='';this.noticeTime=0;
};
CandyGame.prototype.move=function(x){if(this.phase==='playing')this.basketX=clamp(x,-146,146);};
CandyGame.prototype.spawn=function(){
    if(this.candies.length>=8)return;
    this.candies.push({id:++this.serial,x:-144+288*this.random(),y:195,type:Math.floor(this.random()*4),angle:(this.random()-.5)*.4});
};
CandyGame.prototype.tick=function(dt){
    if(this.phase!=='playing'||!isFinite(dt)||dt<=0)return;
    dt=Math.min(dt,.1);this.time+=dt;this.noticeTime=Math.max(0,this.noticeTime-dt);
    this.nextSpawn-=dt;
    if(this.nextSpawn<=0){this.spawn();this.nextSpawn+=this.interval();}
    for(var i=this.candies.length-1;i>=0;i--){
        var candy=this.candies[i],before=candy.y;candy.y+=this.speed()*dt;
        if(before<610&&candy.y>=610&&Math.abs(candy.x-this.basketX)<=40){
            this.candies.splice(i,1);this.score++;this.best=Math.max(this.score,this.best);
            this.notice='+1 SWEET!';this.noticeTime=.65;
        }else if(candy.y>685){
            this.candies.splice(i,1);this.lives--;this.notice='MISSED!';this.noticeTime=.8;
            if(this.lives===0){this.phase='over';this.candies=[];break;}
        }
    }
};
exports.CandyGame=CandyGame;
