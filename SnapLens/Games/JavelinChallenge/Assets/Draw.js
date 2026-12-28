// Shared vector scene. The Lens renderer batches polygons into depth-tested meshes.
var ink='102044',blue='24467C',sky='60C9FF',light='ACEAFF',white='FFFFFF',
    mint='CAFF39',red='FF5331',dark='A82E38',gold='FFBC36',green='169A73',
    grass='42C882',shade='0D635E',skin='BF5B34',tan='F38F4C',pi=Math.PI;
function clamp(v){return Math.min(1,Math.max(0,v));}
function pad(n){return (n<10?'0':'')+n;}
function metres(n){return (n/100).toFixed(2)+' m';}
function draw(g,poly,text){
    function box(c,x,y,w,h,r){
        if(!r)return poly(c,[x,y,x+w,y,x+w,y+h,x,y+h]);
        var p=[];r=Math.min(r,w/2,h/2);
        for(var i=0;i<4;i++)for(var j=0;j<=4;j++){
            var a=(i+j/4)*pi/2;
            p.push(x+(i===0||i===3?w-r:r)+r*Math.cos(a),y+(i<2?h-r:r)+r*Math.sin(a));
        }
        poly(c,p);
    }
    function oval(c,x,y,w,h){
        var p=[];for(var i=0;i<24;i++)p.push(x+w*Math.cos(i*pi/12),y+h*Math.sin(i*pi/12));
        poly(c,p);
    }
    function line(c,x,y,u,v,width){
        var dx=u-x,dy=v-y,s=.5*width/Math.sqrt(dx*dx+dy*dy||1),a=s*dy,b=-s*dx;
        poly(c,[x+a,y+b,u+a,v+b,u-a,v-b,x-a,y-b]);
    }
    function spear(x,y,a,len){
        var dx=Math.cos(a)*len,dy=-Math.sin(a)*len;
        function part(c,f,t,w){line(c,x-dx*f,y-dy*f,x-dx*t,y-dy*t,w*len/155);}
        part(ink,0,1,6);part(white,.02,.985,3);part(red,.12,.43,3.5);
        part(mint,.62,.98,3);part(ink,.44,.6,8);
        for(var i=0;i<6;i++)part(gold,.45+i*.025,.46+i*.025,7);
        poly(ink,[x+dx*.05,y+dy*.05,x-dx*.08-dy*.03,y-dy*.08+dx*.03,x-dx*.08+dy*.03,y-dy*.08-dx*.03]);
    }
    var phase=g.phase,t=g.age,flight=phase==='flight',land=phase==='land',result=phase==='result',
        locked=phase==='locked',end=result||locked,away=flight||land||result,
        x=away?g.x:0,y=away?g.y:0,pan=x*6,horizon=350+Math.min(155,y*6);
    box(sky,-600,-600,1200,1600);
    oval(light,98,253,60,60);oval(white,98,253,49,49);
    for(var i=0;i<4;i++){
        var cx=((i*175+630-pan*.18)%700+700)%700-350,cy=215+43*(i%3);
        box(light,cx-60,cy,122,10,5);box(white,cx-37,cy-7,72,12,6);box(white,cx-21,cy-14,34,15,7);
    }
    // Distant skyline, cantilevered roof, floodlights and crowd.
    for(i=-8;i<=8;i++){
        var bx=i*42-pan*.09%42,by=horizon-32-11*((i+9)*5%7);
        box(light,bx,by,36,130);box(sky,bx+28,by,8,115);
    }
    for(i=-1;i<=2;i++){
        var fx=-155+i*305-(pan*.21)%305;
        line(blue,fx,horizon+30,fx,horizon-98,6);
        box(ink,fx-26,horizon-103,52,27,3);
        for(var k=0;k<10;k++)box(white,fx-23+k%5*10,horizon-100+Math.floor(k/5)*11,7,8,1);
    }
    box(ink,-600,horizon-27,1200,115);box(blue,-600,horizon-22,1200,56);
    box(white,-600,horizon-33,1200,6);
    for(i=-10;i<=10;i++){
        var sx=i*36-pan*.52%36;
        line(ink,sx,horizon-21,sx-12,horizon+35,5);
        for(k=0;k<7;k++)box([white,sky,ink,gold,light][(i+10+k*3)%5],sx+(k*17)%29-8,horizon-15+7*k,5,4);
    }
    box(red,-600,horizon+35,1200,5);
    for(i=-5;i<=5;i++){
        sx=i*84-pan%84;
        for(k=0;k<3;k++)line(mint,sx+k*9,horizon+62,sx+7+k*9,horizon+48,5);
    }
    // Perspective projection of stripes on a field extending along the throw axis.
    var floor=horizon+70,focus=away?x:1,zoom=away?23:68;
    box(green,-600,floor,1200,1000);
    function ground(m,z){return [(m-focus)*zoom*z, floor+155*z];}
    function slab(c,a,b,z1,z2){poly(c,ground(a,z1).concat(ground(b,z1),ground(b,z2),ground(a,z2)));}
    for(i=-10;i<145;i+=10)slab(grass,i,i+5,.01,6);
    for(i=0;i<=110;i+=10)slab(white,i,i+.08,.1,5);
    if(!away){
        slab(red,-20,.34,.63,1.44);slab(dark,-20,.34,1.44,1.52);
        slab(white,-20,.38,.64,.66);slab(white,-20,.38,1.41,1.44);slab(white,.27,.39,.63,1.44);
    }else{
        for(i=10;i<=110;i+=10){
            var mx=ground(i,.58)[0],my=floor+90;
            if(Math.abs(mx)<215&&!end){
                box(ink,mx-2,my-34,4,34);box(ink,mx-22,my-53,44,23,4);
                text('flag'+i,String(i),mx,my-42,13,white);
            }
        }
    }
    if(flight&&g.best){
        var mark=g.best/100;
        slab(mint,mark-.12,mark+.12,.18,3);
        var xx=ground(mark,1)[0];
        if(Math.abs(xx)<145){
            box(ink,xx-28,floor+162,56,24,6);
            text('pbflag','BEST',xx,floor+174,13,mint);
        }
    }
    if(!away&&!locked){
        var q=phase==='throw'?clamp(t/.42):0, a=g.angle*pi/180;
        var hand=-124+108*q*q,hy=425-46*q+18*q*q,hip=-95+29*q,shoulder=-106+56*q;
        oval(dark,-90,578,82,9);
        // Rear leg, spikes, planted leg, shorts.
        line(ink,hip,501,-127+25*q,539,23);line(skin,-127+25*q,539,-150,569,15);
        line(ink,-151,562,-158,577,13);line(mint,-159,579,-139,579,7);
        line(ink,hip,502,-64,523,26);line(tan,-64,523,-31,568,17);
        oval(tan,-64,523,9,9);line(white,-43,552,-31,570,16);
        line(ink,-35,572,-10,575,13);line(mint,-40,579,-6,579,5);
        line(skin,shoulder,453,-51,448+26*q,14);line(tan,-51,448+26*q,-20,427+57*q,12);
        oval(tan,-20,427+57*q,8,8);
        line(skin,shoulder,459,shoulder+6,435,18);
        poly(ink,[hip-22,481,hip+16,481,hip+27,506,hip-21,515]);
        poly(red,[shoulder-14,444,shoulder+11,444,hip+17,488,hip-21,493]);
        line(gold,shoulder-12,451,hip-18,490,5);
        box(white,shoulder-6,460,19,16,2);line(ink,shoulder+5,463,shoulder+3,473,4);
        var hx=shoulder+7;
        box(tan,hx-14,410,29,31,9);box(ink,hx-17,404,32,15,6);
        box(ink,hx-16,413,9,16,3);box(mint,hx-18,414,35,5,2);
        box(ink,hx+1,421,16,6,2);oval(skin,hx-7,428,4,4);
        var elbow=hand-21+15*q;
        line(skin,shoulder-6,451,elbow,446-27*q,14);
        line(tan,elbow,446-27*q,hand,hy,13);oval(tan,elbow,446-27*q,7,7);
        spear(hand+79*Math.cos(a),hy-79*Math.sin(a),a,158);oval(tan,hand,hy,7,7);
        if(phase!=='throw'){
            var angle=phase==='angle',v=angle?(g.angle-10)/70:g.power;
            box(ink,-150,624,300,58,18);
            text('call',angle?'TAP TO LOCK ANGLE':'TAP TO THROW',0,653,21,white);
            box(ink,-143,218,286,60,16);
            text('metric',angle?'ANGLE    '+Math.round(g.angle)+'\u00b0':'POWER    '+Math.round(v*100)+'%',0,236,16,mint);
            for(i=0;i<25;i++){
                var d=angle?Math.abs(i-12):24-i;
                box(d<=5?gold:red,-124+10*i,253,8,13,2);
            }
            var left=angle?(g.optimum-10-g.angleBand)/70:1-g.powerBand;
            var span=angle?2*g.angleBand/70:g.powerBand;
            box(mint,-120+left*240,252,span*240,15,1);
            if(!angle){
                box(ink,-91,284,182,27,11);
                text('form',g.aimHit?'PERFECT ANGLE':g.angle.toFixed(1)+'\u00b0  LOCKED',0,297,14,g.aimHit?mint:white);
            }
            var px=-120+v*240;
            box(ink,px-6,246,12,27,4);box(white,px-3,247,6,25,3);
        }
    }
    if(flight||land){
        var sy=575-226*(1-Math.exp(-y/8)),tip=0, pitch=g.pitch;
        oval(shade,0,floor+157,50,5);
        if(flight){
            for(i=1;i<16;i++){
                var dt=i*.021,dx=g.vx*dt,dy=(g.vy-9.81*t)*dt+4.905*dt*dt;
                oval(i%2?white:mint,tip-92*Math.cos(pitch)-dx*23,sy+92*Math.sin(pitch)+dy*23,4-i*.21,4-i*.21);
            }
        }else{
            pitch-=.24*clamp(t*9)+.09*Math.sin(t*38)*Math.exp(-6*t);
            for(i=0;i<15;i++){
                var u=clamp(t*1.8);
                oval(i%2?mint:gold,tip+(i-7)*13*u,sy-(40+(i*37)%65)*4*u*(1-u),5*(1-u),4*(1-u));
            }
        }
        spear(tip,sy,pitch,114);
        box(ink,-102,222,204,63,18);text('range',x.toFixed(2)+' m',0,253,34,mint);
    }
    // Scoreboard
    box(ink,-159,92,318,101,21);box(mint,-159,92,318,55,19);box(mint,-159,126,318,21);
    text('title',g.best?'BEAT YOUR BEST':'SET YOUR BEST',0,120,26,ink);
    text('best',g.best?'BEST  '+metres(g.best):'FIRST THROW',-73,169,14,white);
    box(blue,9,157,2,24);
    text('quota',g.plus?'UNLIMITED':(3-g.used)+' FREE',80,169,15,mint);
    if(end){
        var limit=!g.plus&&g.used>=3;
        box(shade,-160,247,320,421,24);box(ink,-160,239,320,421,24);
        text('heading',locked?'DAILY LIMIT':g.perfect?'PERFECT THROW':g.pb?'NEW PERSONAL BEST':'YOUR THROW',0,274,20,mint);
        text('distance',metres(locked?g.best:g.score),0,326,44,white);
        var diff=g.score-g.previous;
        var hint=locked?'Your personal best':!g.previous?'Your first mark':diff>0?'Improved by '+metres(diff):diff===0?'Matched your best':metres(-diff)+' short of your best';
        text('hint',hint,0,363,14,light);
        if(!locked){
            var feedback=(g.aimHit?'Perfect angle':g.angle.toFixed(1)+'\u00b0')+'   /   '+(g.powerHit?'Full power':Math.floor(g.power*100)+'% power');
            text('release',feedback,0,387,13,g.perfect?mint:white);
        }
        text('challenge','Can you beat my '+metres(g.best)+'?',0,426,16,white);
        box(mint,-139,454,278,62,16);
        text('action',g.busy?'CHECKING...':limit?'UNLIMITED WITH LENS+':'THROW AGAIN',0,485,limit?17:22,ink);
        var s=g.seconds;
        text('sub',g.notice||(limit?'Free throws in '+pad(Math.floor(s/3600))+':'+pad(Math.floor(s/60)%60)+':'+pad(s%60):'Snap this score to a friend'),0,538,14,white);
        box(blue,-139,567,278,48,14);
        text('board','LEADERBOARD',0,591,18,white);
        text('boardNote',g.boardNote||'Best throws ranked in cm',0,638,13,light);
    }
}
exports.draw=draw;
