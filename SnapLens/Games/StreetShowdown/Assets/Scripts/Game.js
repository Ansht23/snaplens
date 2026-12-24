//@component
//@input Asset.Material material
//@input Component.Camera camera
//@input Asset.Font font
//@input Asset.AudioTrackAsset hitSound
//@input Asset.AudioTrackAsset boundarySound
//@input Asset.AudioTrackAsset wicketSound
//@input Component.ScriptComponent leaderboardInfo
//@input Asset.LeaderboardModule leaderboardModule
var Rules=require('./Duel');
global.touchSystem.touchBlocking=true;
var root=script.getSceneObject(), mats={}, texts={}, sounds={}, pi=Math.PI;
function clamp(x){return Math.max(0,Math.min(1,x));}
function mix(x,y,t){return x+(y-x)*t;}
function smooth(x){x=clamp(x);return x*x*(3-2*x);}
function color(hex){
    var n=parseInt(hex,16);
    return new vec4((n>>16)/255,((n>>8)&255)/255,(n&255)/255,1);
}
function node(name,parent){
    var o=global.scene.createSceneObject(name);o.setParent(parent||root);return o;
}
// 400 x 800 portrait coordinates. World origin is the center of the screen.
function pose(o,x,y,s,a,sy){
    var t=o.getTransform();
    t.setLocalPosition(new vec3(x/40,-y/40,0));
    if(s!==undefined){t.setLocalScale(new vec3(s,sy===undefined?s:sy,1));}
    if(a!==undefined){t.setLocalRotation(quat.angleAxis(-a,new vec3(0,0,1)));}
}
function place(o,x,y,s,a,sy){pose(o,x,y-400,s,a,sy);}
function buildMesh(batch){
    var builder=new MeshBuilder([{name:'position',components:3},{name:'normal',components:3},{name:'texture0',components:2}]);
    var vertices=batch.verts,indices=batch.indices;
    builder.topology=MeshTopology.Triangles;builder.indexType=MeshIndexType.UInt16;
    builder.appendVerticesInterleaved(vertices);builder.appendIndices(indices);builder.updateMesh();
    return builder.getMesh();
}
function paint(name,parent,order,draw){
    var o=node(name,parent), batches={};
    // The bundled shader always passes depth. Explicit painter layers preserve
    // occlusion across materials, while sharing one mesh per layer and color.
    function poly(z,c,p){
        var key=z+':'+c,b=batches[key];
        if(!b){b=batches[key]={z:z,c:c,verts:[],indices:[]};}
        var start=b.verts.length/8;
        for(var i=0;i<p.length;i+=2){
            b.verts.push(p[i]/40,-p[i+1]/40,0,0,0,1,0.5,0.5);
            if(i>=4){
                // Normalize every fan to +Z after converting from screen Y.
                var cross=(p[i-2]-p[0])*(p[i+1]-p[1])-(p[i-1]-p[1])*(p[i]-p[0]);
                var next=start+i/2;
                if(cross>0){b.indices.push(start,next,next-1);}
                else{b.indices.push(start,next-1,next);}
            }
        }
    }
    function box(z,c,x,y,w,h,r){
        if(!r){poly(z,c,[x,y,x+w,y,x+w,y+h,x,y+h]);return;}
        r=Math.min(r,w/2,h/2);
        var p=[];
        for(var i=0;i<4;i++){for(var j=0;j<=4;j++){
            var a=(i+j/4)*pi/2;
            p.push(x+(i===0||i===3?w-r:r)+r*Math.cos(a),y+(i<2?h-r:r)+r*Math.sin(a));
        }}
        poly(z,c,p);
    }
    function oval(z,c,x,y,w,h){
        var p=[];for(var i=0;i<24;i++){p.push(x+w*Math.cos(i*pi/12),y+h*Math.sin(i*pi/12));}
        poly(z,c,p);
    }
    function line(z,c,x,y,u,v,w){
        var dx=u-x,dy=v-y,k=w*0.5/Math.sqrt(dx*dx+dy*dy||1),a=dy*k,b=-dx*k;
        poly(z,c,[x+a,y+b,u+a,v+b,u-a,v-b,x-a,y-b]);
    }
    draw(poly,box,oval,line);
    Object.keys(batches).forEach(function(k){
        var b=batches[k],front=buildMesh(b);
        if(!mats[b.c]){
            var material=script.material.clone();
            material.mainPass.twoSided=true;material.mainPass.baseColor=color(b.c);
            mats[b.c]=material;
        }
        var mesh=node(name+' '+k,o).createComponent('Component.RenderMeshVisual');
        mesh.mesh=front;mesh.mainMaterial=mats[b.c];mesh.renderOrder=order+b.z;
    });
    return o;
}
function label(key,parent,x,y,size,c,value,order){
    var o=node(key,parent),t=o.createComponent('Component.Text');
    t.text=value||'';styleLabel(t,x,y,size,c,order);texts[key]=t;
}
function styleLabel(t,x,y,size,c,order){
    t.size=size*43.886/40;t.font=script.font;t.weight=700;
    t.horizontalAlignment=HorizontalAlignment.Center;t.verticalAlignment=VerticalAlignment.Center;
    t.layoutRect=Rect.create(-5,5,-1.5,1.5);t.textFill.color=color(c);t.depthTest=false;
    t.renderOrder=order||340;pose(t.getSceneObject(),x,y);
}
function say(k,s){if(texts[k].text!==s){texts[k].text=s;}}
function sound(k){if(!muted){sounds[k].stop(false);sounds[k].play(1);}}
['hit','boundary','wicket'].forEach(function(k){
    var a=root.createComponent('Component.AudioComponent');a.audioTrack=script[k+'Sound'];a.volume=0.52;sounds[k]=a;
});

var game=new Rules.Duel(),clock=0,muted=false,storage=null,boardOpen=false;
try { storage=global.persistentStorageSystem.store; if(storage.has('streetShowdownBest'))game.best=storage.getInt('streetShowdownBest'); } catch(e) {storage=null;}

var ink='172b3c',cream='fff5dd',yellow='ffe26a',teal='238e93',red='f16f52';
var street=paint('Afternoon on the street',root,0,function(P,B,E,L){
    B(0,'a9d9df',-900,-900,1800,2300);
    B(1,'cce6de',-800,220,1600,250);
    E(2,'fff2c2',110,188,45,45);
    E(3,'eaf0da',-35,234,65,10);E(3,'eaf0da',-12,224,30,17);
    // Distant buildings and the lane's vanishing point.
    B(4,'89b5b8',-111,253,44,96);B(4,'93bfc0',-62,225,53,125);
    B(4,'8aaead',11,242,49,110);B(4,'78a6a8',68,254,55,100);
    for(var j=0;j<5;j++)for(var k=0;k<4;k++)B(5,'bdd6ce',-103+j*44,267+k*18,8,9,1);
    B(6,'7f9291',-800,345,1600,1000);
    P(7,'707d7b',[-44,327,44,327,470,1000,-470,1000]);
    P(8,'91a29b',[-44,327,-53,327,-515,1000,-470,1000]);
    P(8,'91a29b',[44,327,53,327,515,1000,470,1000]);
    P(9,'c5c4aa',[-60,327,-68,327,-600,1000,-530,1000]);
    P(9,'c5c4aa',[60,327,68,327,600,1000,530,1000]);
    for(j=0;j<8;j++){
        var y=361+j*j*8,s=(y-315)/240;
        B(10,'d4cfaf',-2*s,y,4*s,10+7*s,1);
        L(10,'667472',-200,y+14,200,y+14,1);
    }
    function house(side,y,s,front,light){
        // Façades turn toward the center of the street.
        var x=side*(66+(y-320)*.43),w=92*s,h=160*s;
        var near=x+side*w,roof=y-h;
        P(12,front,[x,y,x,roof,near,roof-38*s,near,y+45*s]);
        P(13,light,[x,roof,near,roof-38*s,near+side*7*s,roof-30*s,x+side*6*s,roof+7*s]);
        L(14,'635f54',x,roof,near,roof-38*s,4*s);
        for(var row=0;row<2;row++)for(var col=0;col<2;col++){
            var wx=x+side*(18+col*37)*s,wy=roof+(37+row*48)*s-col*13*s;
            B(15,'f3d6a1',wx-11*s,wy-15*s,24*s,33*s,1);
            B(16,'34566b',wx-8*s,wy-12*s,18*s,26*s,1);
            B(17,'7caaa9',wx-6*s,wy-10*s,6*s,22*s);
            L(17,'e3cca3',wx+2*s,wy-11*s,wx+2*s,wy+13*s,2*s);
        }
        B(15,'4b6665',x+side*40*s-17*s,y-49*s,34*s,49*s,3*s);
        B(16,'638989',x+side*40*s-14*s,y-46*s,28*s,43*s,2*s);
        for(var z=0;z<4;z++)L(17,'416d70',x+side*40*s-13*s,y-40*s+z*9*s,x+side*40*s+13*s,y-40*s+z*9*s,2*s);
    }
    house(-1,360,.45,'cfb17e','ead1a5');house(1,360,.45,'d5a087','edc3a3');
    house(-1,424,.85,'dfac83','f4d29e');house(1,424,.85,'9fbbac','d2d8b4');
    house(-1,540,1.3,'e3a276','f5c28f');house(1,540,1.3,'c88b76','f2b995');
    // Shutter, striped shop awning, power cables and hanging pennants.
    P(20,'eee1b8',[-191,343,-84,369,-91,387,-202,365]);
    for(j=0;j<5;j++)P(21,j%2?'eee1b8':'d8634d',[-191+j*21,343+j*5,-180+j*21,346+j*5,-187+j*21,365+j*5,-199+j*21,362+j*5]);
    L(23,'46595c',-260,205,12,276,1.5);L(23,'46595c',12,276,246,193,1.5);
    L(23,'46595c',-250,218,16,288,1);L(23,'46595c',16,288,250,204,1);
    for(j=0;j<9;j++){
        var px=-155+j*38,py=254+Math.sin(j/8*pi)*32;
        P(24,j%3===0?'f4ce67':j%3===1?'d76d53':'478b91',[px,py,px+17,py+3,px+7,py+21]);
    }
    // Pavement details: chalk court, drain, bottles, plants, parked cycle.
    L(25,'c8c8b3',-111,503,110,503,2);L(25,'c8c8b3',-168,637,168,637,3);
    for(j=0;j<7;j++)L(25,'536866',-186+j*5,605,-174+j*5,621,2);
    E(25,'405e57',166,483,21,8);B(26,'b37553',151,463,30,26,4);
    for(j=0;j<7;j++)E(27,j%2?'719960':'497857',165+Math.sin(j*2)*17,451+Math.cos(j)*9,8,15);
    E(26,'354d50',-145,469,15,15);E(27,'b6bca8',-145,469,11,11);
    E(26,'354d50',-101,481,13,13);E(27,'b6bca8',-101,481,9,9);
    L(28,'d78f46',-145,469,-126,449,3);L(28,'d78f46',-126,449,-101,481,3);
    L(28,'d78f46',-145,469,-116,475,3);L(28,'d78f46',-116,475,-126,449,3);
    L(28,'435558',-126,449,-126,440,3);L(28,'435558',-133,440,-120,443,3);
    E(26,'a0aca0',111,612,13,3);E(26,'a0aca0',-111,689,18,3);
});
place(street,0,0);

function drum(name,x,y,s,order,c){
    var o=paint(name,root,order,function(P,B,E,L){
        E(0,'556c69',5,12,42,12);
        B(1,ink,-33,-71,66,77,8);E(1,ink,0,4,33,11);
        B(2,c,-30,-70,60,73,7);E(2,c,0,3,30,9);
        B(3,'ffffff',-24,-65,5,65,2);
        B(4,c,-23,-65,5,65,2);
        B(4,'265d65',21,-65,7,65,2);
        E(5,ink,0,-69,33,11);E(6,'80c5b8',0,-70,29,8);
        E(7,c,0,-70,24,5);E(8,'205768',13,-71,4,2);
        B(5,'1f6270',-31,-47,62,6,2);B(5,'1f6270',-31,-16,62,6,2);
        L(6,'a5d3bf',-25,-46,19,-46,1);L(6,'a5d3bf',-25,-15,19,-15,1);
        P(7,'f4db80',[-9,-38,7,-38,11,-28,0,-22,-11,-29]);
        L(8,'9e8050',-5,-32,5,-32,2);
    });place(o,x,y,s);return o;
}
// The opponent is occluded by their drums; the player is seen from behind.
function actor(name,order,back,shirt){
    var anchor=node(name),legs=paint(name+' legs',anchor,order,function(P,B,E,L){
        E(0,'4b6465',0,2,24,6);
        B(1,'1c344c',-17,-44,14,43,5);B(1,'1c344c',3,-44,14,43,5);
        B(2,'3f6585',-15,-42,9,39,4);B(2,'3f6585',5,-42,9,39,4);
        B(3,cream,-20,-6,18,9,4);B(3,cream,3,-6,18,9,4);
        B(4,'244458',-20,1,18,3,1);B(4,'244458',3,1,18,3,1);
    });
    var body=paint(name+' torso',anchor,order+5,function(P,B,E,L){
        B(0,ink,-24,-91,48,53,10);B(1,shirt,-21,-88,42,49,9);
        B(2,back?'e7b94f':'d15a41',-16,-87,5,43,2);
        B(2,'bf805a',-7,-103,14,20,4);B(3,'e3ad78',-5,-103,10,18,4);
        if(back){B(3,'fff1bd',-10,-73,20,23,3);B(4,shirt,-6,-69,12,15,1);}
        else{L(3,'ffc9a5',-12,-79,12,-79,2);B(3,'ffe5bc',-5,-63,10,8,2);}
        E(4,ink,0,-117,23,29);E(5,'d89a69',0,-116,20,26);
        E(6,'edba83',-2,-117,17,23);E(6,'d89a69',-21,-116,4,7);E(6,'d89a69',21,-116,4,7);
        E(7,'28333d',0,-132,22,14);B(7,'28333d',-20,-134,40,19,7);
        if(back){E(8,'27333d',0,-121,20,18);L(9,'46535c',-12,-135,8,-139,3);}
        else{
            E(8,'edba83',0,-116,17,18);B(9,'263744',-17,-127,16,10,3);B(9,'263744',2,-127,16,10,3);
            L(9,'263744',-2,-123,3,-123,3);L(10,'7fb4b4',-12,-124,-6,-124,2);
            E(9,'a96749',0,-112,3,4);B(9,'faf1d8',-6,-104,13,4,2);
        }
    });
    var arm=paint(name+' throwing arm',anchor,order+15,function(P,B,E,L){
        L(0,ink,18,-82,28,-57,15);L(1,shirt,18,-82,28,-57,11);
        L(2,'d89a69',28,-57,28,-43,9);E(3,'edba83',28,-42,6,7);
    });
    var other=paint(name+' left arm',anchor,order+4,function(P,B,E,L){
        L(0,ink,-18,-82,-27,-58,14);L(1,shirt,-18,-82,-27,-58,10);
        L(2,'d89a69',-27,-58,-24,-42,8);E(3,'edba83',-24,-41,5,7);
    });
    return {root:anchor,body:body,legs:legs,arm:arm};
}
var enemy=actor('Opponent',50,false,red);
var farDrums=[drum('Far left drum',-45,398,.65,80,'357d86'),drum('Far right drum',45,398,.65,80,'357d86'),drum('Far center drum',0,402,.70,90,'37969a')];
var nearDrums=[drum('Near left drum',-71,552,1.1,110,teal),drum('Near right drum',71,552,1.1,110,teal),drum('Near center drum',0,557,1.12,120,'319ba0')];
var player=actor('You',140,true,'f4c654');
function plasticBall(name,order){
    return paint(name,root,order,function(P,B,E,L){
        E(0,'c25d39',0,0,13,13);E(1,'fa9b38',-1,-1,11,11);
        P(2,'ffe27b',[-10,-5,0,-11,8,-6,6,0,-4,5,-10,1]);
        L(3,'d57238',-10,5,9,-4,1.6);L(3,'fbe69e',-4,-10,6,8,1.5);
        E(4,'fff3cd',-4,-5,3,2);
    });
}
var balls=[];for(var bi=0;bi<8;bi++)balls.push(plasticBall('Plastic ball '+bi,175+bi*5));
var stash=paint('Spare plastic balls',root,155,function(P,B,E,L){
    E(0,'546a68',0,0,28,8);E(1,'ef8350',-11,-12,12,12);E(1,'f4c654',12,-12,12,12);E(2,'69b5ae',0,-28,13,13);
    L(3,'cff4df',-8,-31,7,-24,2);L(3,'ffe4b0',6,-17,17,-8,2);
});place(stash,118,592,.8);
var dots=[];for(var di=0;di<12;di++){
    var dot=paint('Aim dot '+di,root,219,function(P,B,E){E(0,ink,0,0,3.6,3.6);E(1,yellow,0,0,2.5,2.5);});dots.push(dot);
}
var impact=paint('Hit burst',root,218,function(P,B,E,L){
    for(var j=0;j<9;j++){var a=j*pi*2/9;L(0,cream,Math.cos(a)*18,Math.sin(a)*18,Math.cos(a)*32,Math.sin(a)*32,4);}
    E(1,yellow,0,0,8,8);
});

var hud=node('Match HUD');
var hudPlate=paint('Round header',hud,240,function(P,B){B(0,ink,-110,-26,220,54,20);B(1,'29424d',-107,-25,214,48,18);});
place(hudPlate,0,91);label('round',hudPlate,0,-5,26,cream,'ROUND 1');
label('roundScore',hudPlate,0,21,13,yellow,'YOU  0 - 0  RIVAL');
label('enemyName',hud,0,-255,13,cream,'RIVAL');
function bar(name,parent,x,y,w,c,order){
    var track=paint(name+' track',parent,order,function(P,B){B(0,ink,-w/2,-8,w,16,8);B(1,'314957',-w/2+2,-6,w-4,12,6);});place(track,x,y);
    var fill=paint(name+' fill',parent,order+3,function(P,B){B(0,c,0,-5,w-6,10,5);});place(fill,x-w/2+3,y);
    return {fill:fill,x:x-w/2+3,y:y};
}
var enemyHealth=bar('Rival health',hud,0,164,222,red,245);
label('wind',hud,0,-210,12,cream,'NO WIND');
var myHealth=bar('Your health',hud,-52,700,218,'68cd9b',245);
label('you',hud,-135,280,13,cream,'YOU');
label('status',hud,0,245,15,yellow,'PULL DOWN & RELEASE');
var powerTrack=paint('Power track',hud,244,function(P,B){B(0,ink,-95,-7,190,14,7);B(1,'4c5962',-92,-4,184,8,4);B(2,'6ba88d',-92+184*.53,-4,184*.31,8,1);});place(powerTrack,0,618);
var powerFill=paint('Power',hud,248,function(P,B){B(0,yellow,0,-4,184,8,4);});place(powerFill,-92,618);
var hide=paint('Hide button',hud,260,function(P,B,E,L){
    B(0,cream,-48,-29,96,60,21);B(1,'164c6a',-45,-26,90,55,19);B(2,'3289b7',-45,-28,90,50,19);
    B(3,'62afd0',-31,-24,62,4,2);
});place(hide,137,683);label('hide',hide,0,-5,23,cream,'HIDE');label('hold',hide,0,15,9,'c9edec','HOLD TO DUCK');
var cue=node('Round cue');place(cue,0,243);label('cueShadow',cue,1,3,25,ink,'');label('cue',cue,0,0,25,yellow,'');

var trophy=paint('Leaderboard button',root,280,function(P,B,E,L){
    E(0,cream,0,0,22,22);E(1,ink,0,0,19,19);
    P(2,yellow,[-8,-9,8,-9,6,2,0,7,-6,2]);B(2,yellow,-2,5,4,5,1);B(2,yellow,-7,10,14,3,1);
    L(2,yellow,-8,-6,-12,-6,2);L(2,yellow,-12,-6,-10,0,2);L(2,yellow,8,-6,12,-6,2);L(2,yellow,12,-6,10,0,2);
});place(trophy,-165,220);
var soundButton=paint('Sound button',root,280,function(P,B,E,L){
    E(0,ink,0,0,18,18);P(1,cream,[-10,-4,-4,-4,2,-9,2,9,-4,4,-10,4]);L(1,cream,6,-6,10,0,2);L(1,cream,10,0,6,6,2);
});place(soundButton,165,220);
var muteSlash=paint('Muted',soundButton,284,function(P,B,E,L){L(0,red,-12,12,12,-12,3);});

var title=node('Title screen');place(title,0,0);
var titleBack=paint('Title panel',title,290,function(P,B){B(0,ink,-170,83,340,166,23);B(1,'244552',-166,87,332,155,20);});
label('titleStreet',title,0,112,36,cream,'STREET',310);label('titleShowdown',title,0,155,40,yellow,'SHOWDOWN',310);
label('tagline',title,0,199,13,cream,'PLASTIC BALLS. REAL BRAGGING RIGHTS.',310);
label('instructions',title,0,225,12,'b7d8d6','PULL TO THROW  /  HOLD HIDE TO DODGE',310);
var startButton=paint('Start button',title,300,function(P,B){B(0,ink,-131,-30,262,65,24);B(1,'d98235',-128,-29,256,58,22);B(2,yellow,-128,-31,256,53,22);});
pose(startButton,0,620);label('start',startButton,0,-6,25,ink,'LET\'S PLAY',320);
label('titleBest',title,0,668,13,cream,'BEST  0',310);

var result=node('Match result');place(result,0,400);
var resultPanel=paint('Result card',result,300,function(P,B){B(0,ink,-173,-191,346,388,26);B(1,cream,-168,-187,336,375,23);B(2,'e7e2cd',-148,-65,296,54,12);B(2,'e7e2cd',-148,0,296,54,12);});
label('resultTitle',result,0,-147,34,ink,'YOU WIN!',330);label('resultScore',result,0,-100,21,'ba6538','2 - 0   SCORE 2400',330);
label('resultYou',result,0,-38,21,ink,'YOU     8 HITS',330);label('resultEnemy',result,0,27,21,ink,'RIVAL    1 HIT',330);
label('accuracy',result,0,78,17,ink,'ACCURACY 80%',330);
var replay=paint('Play again',result,320,function(P,B){B(0,ink,-112,-25,224,55,19);B(1,'e6b64a',-109,-25,218,48,17);B(2,yellow,-109,-27,218,44,17);});pose(replay,0,131);label('replay',replay,0,-5,23,ink,'PLAY AGAIN',340);

var board=node('Leaderboard overlay');place(board,0,400);
var boardCard=paint('Weekly leaderboard card',board,400,function(P,B,L){B(0,ink,-175,-163,350,330,24);B(1,cream,-170,-159,340,320,21);B(2,'eee8d4',-153,-71,306,87,12);});
label('boardTitle',board,0,-119,20,ink,'SNAPCHAT LEADERBOARD',430);
label('boardInfo',board,0,48,12,ink,'Scores load directly in Snapchat',430);
label('boardBest',board,0,80,15,'b16d32','',430);
label('boardClose',board,0,132,16,ink,'TAP TO RETURN',430);
label('offlineBoard',board,0,-42,14,ink,'',430);
label('boardDetail',board,0,-16,13,ink,'',430);
label('resultUpload',result,0,172,10,ink,'',340);
var standings=null,leaderboard=script.leaderboardInfo;
if(leaderboard){script.createEvent('OnStartEvent').bind(function(){
    // Keep the copied asset, but never present its editor sample records as native rankings.
    var lines=leaderboard.texts||[];
    for(var i=0;i<lines.length;i++)if(lines[i])lines[i].getSceneObject().enabled=false;
});}
function isSnapchat(){return global.deviceInfoSystem&&!global.deviceInfoSystem.isEditor()&&!global.deviceInfoSystem.isCameraKit();}
var submittedMatch=-1,nativeBoard=script.leaderboardModule,lastScore=null;
var scoreState='none',scoreError='',scoreToken=0,scoreSince=0;
var boardState='idle',boardError='',boardToken=0,boardSince=0,pendingOpen=false;
function boardFailure(message){
    boardState='error';boardError=String(message||'Snapchat could not open the leaderboard.');pendingOpen=false;
    print('Street Showdown leaderboard: '+boardError);
}
function requestNativeBoard(){
    if(!boardOpen)return;
    if(!nativeBoard||typeof nativeBoard.show!=='function'){boardFailure('Update Snapchat; native leaderboard API unavailable.');return;}
    boardState='opening';boardSince=clock;var token=++boardToken;
    try{nativeBoard.show(function(){
        if(token!==boardToken||!boardOpen)return;
        boardState='shown';pendingOpen=false;
        print('Street Showdown: Snapchat leaderboard opened.');
    },function(message){if(token===boardToken&&boardOpen)boardFailure(message);});}
    catch(e){if(token===boardToken)boardFailure(e.message||e);}
}
function sendNativeScore(score){
    if(!isSnapchat())return;
    lastScore=score;scoreState='pending';scoreSince=clock;scoreError='';var token=++scoreToken;
    function failed(message){
        if(token!==scoreToken)return;
        scoreState='error';scoreError=String(message||'Score submission failed.');
        print('Street Showdown score not submitted: '+scoreError);
        if(boardOpen)boardFailure(scoreError);
    }
    if(!nativeBoard||typeof nativeBoard.submitScore!=='function'){failed('Update Snapchat; native score API unavailable.');return;}
    try{nativeBoard.submitScore(score,function(){
        if(token!==scoreToken)return;
        scoreState='saved';print('Street Showdown: Snapchat accepted score '+score+'.');
        if(boardOpen&&pendingOpen)requestNativeBoard();
    },failed);}catch(e){failed(e.message||e);}
}
function submitResult(){
    if(submittedMatch===game.matchId)return;submittedMatch=game.matchId;
    try{if(storage)storage.putInt('streetShowdownBest',game.best);}catch(e){}
    if(!isSnapchat())return;
    sendNativeScore(game.score);
}
function openBoard(){
    game.cancelAim();game.setHidden(false);boardOpen=true;game.paused=true;activeTouch=null;
    pendingOpen=true;boardError='';boardState='waiting';
    if(!isSnapchat()){pendingOpen=false;boardState='offline';return;}
    if(scoreState==='pending')return;
    if(scoreState==='error'&&lastScore!==null){sendNativeScore(lastScore);return;}
    requestNativeBoard();
}
function closeBoard(){boardOpen=false;game.paused=false;pendingOpen=false;boardToken++;}
function updateLeaderboardStatus(){
    if(scoreState==='pending'&&clock-scoreSince>12){
        scoreToken++;scoreState='error';scoreError='Score request timed out. Check your connection.';
        if(boardOpen)boardFailure(scoreError);
    }
    if(boardState==='opening'&&clock-boardSince>10){boardToken++;boardFailure('Leaderboard request timed out. Try again.');}
    var first='',second='',action='';
    if(boardState==='offline'){first='Open this lens in Snapchat';second='Live rankings are unavailable here.';}
    if(boardState==='waiting'){first='Saving your score...';second='Waiting for Snapchat confirmation.';}
    if(boardState==='opening'){first='Opening Snapchat...';second='Loading the native leaderboard.';}
    if(boardState==='shown'){first='Leaderboard opened in Snapchat';second='Return here after closing it.';}
    if(boardState==='error'){
        first='Leaderboard unavailable';second=boardError.length>37?boardError.slice(0,34)+'...':boardError;action='TAP HERE TO RETRY';
    }
    say('offlineBoard',first);say('boardDetail',second);say('boardBest',action);
    say('boardInfo',boardState==='error'?'Your score is kept locally.':'Scores load directly in Snapchat');
    say('resultUpload',!isSnapchat()?'LOCAL BEST SAVED':scoreState==='saved'?'SCORE SAVED IN SNAPCHAT':scoreState==='pending'?'SAVING SCORE...':'SCORE NOT SAVED - TAP TROPHY TO RETRY');
}
var lastNotice=-1,lastPhase='',effectTime=0,effectY=331;
function updateVisuals(){
    var titleMode=game.phase==='title',ended=game.phase==='won'||game.phase==='lost';
    title.enabled=titleMode;hud.enabled=!titleMode&&!ended;result.enabled=ended;board.enabled=boardOpen;
    trophy.enabled=!boardOpen;soundButton.enabled=!boardOpen;cue.enabled=!titleMode&&!ended&&!boardOpen&&game.noticeTime>0;
    place(player.root,0,game.hidden?621:595,game.hidden?.78:1);
    pose(player.body,0,game.hidden?13:Math.sin(clock*2)*1.1);
    pose(player.arm,0,0,1,-game.throwFlash*2);
    player.legs.enabled=!game.hidden;
    enemy.root.enabled=!game.enemyHidden;
    place(enemy.root,game.enemyX,399,.57);
    pose(enemy.arm,0,0,1,game.enemyThrowFlash*2.5);
    if(titleMode){place(player.root,0,561,1.4);place(enemy.root,0,399,.57);}
    var utilityY=titleMode?284:ended?180:220;
    place(trophy,-165,utilityY);place(soundButton,165,utilityY);
    if(ended){place(player.root,0,595,1);}
    for(var j=0;j<balls.length;j++){
        balls[j].enabled=j<game.balls.length&&!titleMode&&!ended;
        if(balls[j].enabled){var p=Rules.flightPoint(game.balls[j]);place(balls[j],p.x,p.y,p.scale,clock*5);}
    }
    var aiming=game.aiming&&!boardOpen;
    for(j=0;j<dots.length;j++){
        dots[j].enabled=aiming;
        if(aiming){var q=Rules.flightPoint({side:'you',x:game.aimX,power:game.power},(j+1)/13);place(dots[j],q.x,q.y,.7+q.scale*.4);}
    }
    powerTrack.enabled=aiming;powerFill.enabled=aiming;place(powerFill,-92,618,Math.max(.001,game.power),0,1);
    place(enemyHealth.fill,enemyHealth.x,enemyHealth.y,Math.max(.001,game.enemyHp/4),0,1);
    place(myHealth.fill,myHealth.x,myHealth.y,Math.max(.001,game.hp/4),0,1);
    say('round','ROUND '+game.round);say('roundScore','YOU  '+game.wins+' - '+game.losses+'  RIVAL');
    say('status',game.hidden?'HIDING...':game.reload>0?'RELOADING...':aiming?'RELEASE TO THROW':'PULL DOWN & RELEASE');
    say('hide',game.hidden?'SAFE':'HIDE');say('hold',game.hidden?'RELEASE TO STAND':'HOLD TO DUCK');
    say('cue',game.notice);say('cueShadow',game.notice);
    if(game.warning>0&&game.noticeTime<=0){cue.enabled=!boardOpen&&!ended;say('cue','INCOMING!');say('cueShadow','INCOMING!');}
    say('titleBest','BEST  '+game.best);muteSlash.enabled=muted;
    if(game.noticeId!==lastNotice){
        lastNotice=game.noticeId;
        if(game.noticeKind==='hit'||game.noticeKind==='hurt'){
            effectTime=.35;effectY=game.noticeKind==='hit'?331:531;sound(game.noticeKind==='hit'?'hit':'wicket');
        }
        if(game.noticeKind==='blocked')sound('hit');
        if(game.noticeKind==='roundWin')sound('boundary');
        if(game.noticeKind==='roundLoss')sound('wicket');
    }
    impact.enabled=effectTime>0;place(impact,effectY<400?game.enemyX:0,effectY,1+(0.35-effectTime)*2);
    if(ended){
        say('resultTitle',game.phase==='won'?'YOU WIN!':'REMATCH?');say('resultScore',game.wins+' - '+game.losses+'   SCORE '+game.score);
        say('resultYou','YOU     '+game.hits+' HITS');say('resultEnemy','RIVAL     '+game.enemyHits+' HITS');
        say('accuracy','ACCURACY '+game.accuracy()+'%');submitResult();
    }
    updateLeaderboardStatus();
    lastPhase=game.phase;
}
var activeTouch=null,touchMode='';
function screenPoint(e){var p=script.camera.screenSpaceToWorldSpace(e.getTouchPosition(),40);return {x:40*p.x,y:400-40*p.y};}
function touchId(e){return e.getTouchId?e.getTouchId():0;}
function down(e){
    if(activeTouch!==null)return;
    var p=screenPoint(e);
    if(boardOpen){
        if(boardState==='error'&&Math.abs(p.x)<150&&Math.abs(p.y-480)<25)openBoard();else closeBoard();
        updateVisuals();return;
    }
    var buttonY=game.phase==='title'?284:(game.phase==='won'||game.phase==='lost')?180:220;
    if(Math.abs(p.x+165)<25&&Math.abs(p.y-buttonY)<25){openBoard();updateVisuals();return;}
    if(Math.abs(p.x-165)<23&&Math.abs(p.y-buttonY)<23){muted=!muted;updateVisuals();return;}
    if(game.phase==='title'){game.start();updateVisuals();return;}
    if(game.phase==='won'||game.phase==='lost'){
        if(Math.abs(p.x)<120&&Math.abs(p.y-531)<37){game.start();updateVisuals();}return;
    }
    if(game.phase!=='playing')return;
    activeTouch=touchId(e);
    if(Math.abs(p.x-137)<51&&Math.abs(p.y-683)<35){touchMode='hide';game.setHidden(true);}
    else if(p.y>240&&p.y<650){touchMode=game.beginAim(p.x,p.y)?'aim':'';}
    else touchMode='';
    updateVisuals();
}
function move(e){if(activeTouch!==touchId(e))return;var p=screenPoint(e);if(touchMode==='aim')game.moveAim(p.x,p.y);updateVisuals();}
function up(e){
    if(activeTouch!==touchId(e))return;
    if(touchMode==='aim')game.release();if(touchMode==='hide')game.setHidden(false);
    activeTouch=null;touchMode='';updateVisuals();
}
function cancelInput(){game.cancelAim();game.setHidden(false);activeTouch=null;touchMode='';}
script.createEvent('TouchStartEvent').bind(down);script.createEvent('TouchMoveEvent').bind(move);script.createEvent('TouchEndEvent').bind(up);
script.createEvent('OnDisableEvent').bind(cancelInput);
script.createEvent('UpdateEvent').bind(function(){
    var view=script.camera.getOrthographicSize();
    if(view.x>0&&view.y>0){var fit=Math.max(10/view.x,20/view.y);if(Math.abs(fit-1)>.001)script.camera.size*=fit;}
    var dt=Math.max(0,Math.min(getDeltaTime(),.08));clock+=dt;effectTime=Math.max(0,effectTime-dt);
    game.tick(dt);updateVisuals();
});
updateVisuals();
