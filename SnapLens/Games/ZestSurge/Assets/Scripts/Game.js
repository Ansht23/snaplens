//@component
//@input Asset.Material material
//@input Component.Camera camera
//@input Asset.Font font
//@input Asset.AudioTrackAsset hitSound
//@input Asset.AudioTrackAsset music
//@input Component.ScriptComponent leaderboardInfo
var Round=require('./Round').Round;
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

// Palette and drawing routines. Polygons use convex fans in the Lens and
// the same boundaries in the offline Canvas renderer.
var ink='101637',deep='111d44',cream='fffbe2',mint='52ffcc',gold='ffda39',pink='ff4971';
var game=new Round(),clock=0,muted=false,storage,down=null,endTime=-10,pulse=-10;
var music=root.createComponent('Component.AudioComponent');
music.audioTrack=script.music;music.volume=.46;
var snip=root.createComponent('Component.AudioComponent');
snip.audioTrack=script.hitSound;snip.volume=.78;
try{
    storage=global.persistentStorageSystem.store;
    if(storage.has('zestLivesBest'))game.best=storage.getInt('zestLivesBest');
    muted=storage.has('zestMuted')&&storage.getInt('zestMuted')===1;
}catch(ignore){storage=null;}
function persist(k,n){try{if(storage)storage.putInt(k,n);}catch(ignore){}}
function arc(P,z,c,x,y,r,a,b,n){
    var p=[x,y];
    for(var i=0;i<=n;i++){
        var t=mix(a,b,i/n);p.push(x+Math.cos(t)*r,y+Math.sin(t)*r);
    }
    P(z,c,p);
}
function spark(P,z,c,x,y,r){
    P(z,c,[x-r*.72,y,x,y-r*.24,x+r*.72,y,x,y+r*.24]);
    P(z,c,[x,y-r,x+r*.22,y,x,y+r,x-r*.22,y]);
}
function leaf(P,z,x,y,u,v,w,c,d){
    var a=Math.atan2(v-y,u-x),dx=w*Math.sin(a),dy=-w*Math.cos(a);
    for(var i=-1;i<=1;i+=2){
        var p=[x,y];
        for(var j=1;j<=8;j++){
            var t=j/8,b=i*Math.sin(pi*t)*(.8+.3*t);
            p.push(mix(x,u,t)+b*dx,mix(y,v,t)+b*dy);
        }
        P(z,i===1?d:c,p);
    }
}
function wedge(P,z,c,x,y,r,a,b){
    var p=[x,y];
    for(var i=0;i<=6;i++){
        var t=mix(a,b,i/6);p.push(x+r*Math.cos(t),y+r*Math.sin(t));
    }
    P(z,c,p);
}
var sky=paint('Moonlit cove',root,0,function(P,B,O,L){
    B(0,'111532',-1000,-1000,2000,2600);
    ['151d43','14264d','133256','113f61','0f506b','096378','087681'].forEach(function(c,i){
        O(i+1,c,0,404,504-i*57,432-i*45);
    });
    for(var i=0;i<16;i++){
        var a=i*pi/8;
        P(8,'12617a',[0,404,190*Math.cos(a),404+154*Math.sin(a),190*Math.cos(a+.125),404+154*Math.sin(a+.125)]);
    }
    for(i=0;i<66;i++){
        var x=((i*197)%587)-294,y=(i*373)%713-30;
        if(i%5===0)spark(P,9,'6bdcce',x,y,3+i%6);
        else O(9,i%2?'407f93':'2c93a0',x,y,1.5,1.5);
    }
    for(i=-1;i<2;i+=2){
        for(var j=0;j<3;j++){
            O(10,'11516a',i*(199+j*52),624-j*26,115,85);
            O(11,'103957',i*(218+j*52),645-j*22,124,86);
        }
    }
    B(12,'134662',-600,608,1200,200);
    for(i=0;i<27;i++){
        B(13,'1b6a7d',((i*137)%570)-287,614+i*3,12+(i*37)%53,2,1);
    }
    O(14,'102849',-195,765,404,112);
    O(15,'101c3d',204,777,430,106);
    B(16,'101c3d',-600,774,1200,800);
    // Fronds frame the edges and stay outside the swipe lanes.
    for(var s=-1;s<=1;s+=2){
        for(i=0;i<9;i++){
            leaf(P,17,261*s,724,s*(66+16*i),721-31*i+12*s,20+i,'12405a','17566b');
            leaf(P,18,230*s,772,s*(16+23*i),761-26*i+7*s,21,'101f43','112e4a');
            leaf(P,19,250*s,-2,s*(46+23*i),-14+32*i+s*12,21,'101834','192e50');
        }
        for(i=0;i<6;i++){
            leaf(P,20,246*s,837,s*(9+37*i),780-34*i,29,'0e1634','101e3c');
            leaf(P,21,218*s,30,s*(69+34*i),-24+35*i,22,'101630','111c3b');
        }
    }
});
place(sky,0,0);
var palettes=[
    ['ff7021','ffae18','fff2aa','ff9221','ffd443'],
    ['38a956','99e652','f9ffb8','ff325d','ff6b70'],
    ['32965c','5dd64e','f2ffa1','9adc24','cef548']
];
// Each half has its own rind, pith, pulp, seeds and reflected light.
function crossSection(P,B,O,L,k){
    var c=palettes[k];
    [ink,c[0],c[1],c[2],c[3]].forEach(function(col,i){
        arc(P,i,col,0,0,[39,36.6,35,31,28][i],pi,2*pi,24);
    });
    if(k===0){
        for(var j=0;j<5;j++){
            var a=pi+j*pi/5,b=a+pi/5;
            wedge(P,5,j%2?'ffb321':'ff9b12',0,0,27,a+.05,b-.05);
            L(6,c[2],0,0,28*Math.cos(a),28*Math.sin(a),1.45);
            for(var h=1;h<=3;h++){
                var t=a+.135*h,r=20+(j+h)%4;
                L(6,c[4],r*Math.cos(t),r*Math.sin(t),(r-4)*Math.cos(t),(r-4)*Math.sin(t),1.7);
            }
        }
        arc(P,7,c[2],0,0,4,pi,2*pi,8);
    }else if(k===1){
        arc(P,5,c[4],0,0,23,pi,2*pi,20);
        for(j=0;j<7;j++){
            a=pi+.25+j*.44;r=j%2?12:21;
            var x=r*Math.cos(a),y=r*Math.sin(a);
            O(6,ink,x,y,1.6,2.45);
            O(7,cream,x-.4,y-1,.54,.66);
        }
    }else{
        for(j=0;j<13;j++){
            a=pi+.12+j*pi/13;
            L(5,c[4],0,0,25*Math.cos(a),25*Math.sin(a),2.4);
            r=j%2?12:16;
            O(6,ink,r*Math.cos(a),r*Math.sin(a),1.18,1.67);
        }
        arc(P,7,c[2],0,0,8,pi,2*pi,14);
    }
    for(j=0;j<4;j++){
        a=3.83+j*.124;
        L(8,cream,33*Math.cos(a),33*Math.sin(a),33*Math.cos(a+.13),33*Math.sin(a+.13),1.9);
    }
}
function half(parent,order,k){
    return paint('Citrus pulp '+k,parent,order,function(P,B,O,L){crossSection(P,B,O,L,k);});
}
function fruitBody(parent,order,k){
    if(k===3)return paint('Bomb',parent,order,function(P,B,O,L){
        L(0,gold,0,-32,8,-43,4);L(0,gold,7,-42,16,-42,4);
        B(1,pink,-10,-35,20,12,4);
        O(2,pink,0,0,33,33);O(3,ink,0,0,29,29);O(4,'342256',0,-3,25,23);
        O(5,'72558d',-14,-15,5,3);
        L(6,cream,-10,-9,10,11,6);L(6,cream,-10,11,10,-9,6);
        spark(P,7,'ff8a2c',17,-42,13);spark(P,8,cream,17,-42,8);
    });
    var body=node('Fresh fruit',parent);
    paint('Leaf',body,order,function(P,B,O){
        leaf(P,0,1,-29,27,-50,9,'22b873','93f351');
        leaf(P,0,2,-28,-7,-49,6,'53d844','cef65b');
    });
    half(body,order+1,k);
    pose(half(body,order+1,k),0,0,1,pi);
    paint('Gleam',body,order+10,function(P,B,O){
        O(0,cream,-16,-16,3,2.6);O(0,cream,-11,-20,1.5,1.5);
        spark(P,1,'ffffff',21,-20,6);
    });
    return body;
}
var hero=node('Fruit splash');
var heroL=fruitBody(hero,55,2),heroR=fruitBody(hero,59,1),heroO=fruitBody(hero,73,0);
var sweep=paint('Comet',hero,90,function(P,B,O,L){
    for(var i=0;i<24;i++){
        var t=i/24,u=(i+1)/24;
        function path(q){return [314*q-157,67-25*q-92*q*q];}
        var a=path(t),b=path(u),w=Math.sin(t*pi);
        L(0,deep,a[0],a[1]+5,b[0]+1,b[1]+4.6,w*14);
        L(1,mint,a[0],a[1],b[0]+1,b[1]-.5,w*14);
        L(2,cream,a[0],a[1]-1,b[0]+1,b[1]-1.6,w*6);
    }
    spark(P,3,cream,131,-30,22);
    spark(P,3,gold,-138,-23,14);
    spark(P,3,cream,62,-62,9);
    spark(P,3,cream,-56,77,8);
    for(i=0;i<14;i++){
        var angle=i*2.399;O(2,i%2?gold:mint,Math.cos(angle)*(99+i*4),Math.sin(angle)*(76+i%4*3),2+i%4,2+i%4);
    }
});


// Headline lettering and controls
var intro=node('Title'),finish=node('Podium'),hud=node('HUD'),cta=node('Play');
function title(word,size,y,c){
    var group=node(word,intro);
    pose(group,0,y,1,-.087);
    for(var j=0;j<8;j++){
        label(word+j,group,4*Math.cos(j*pi/4),6+4*Math.sin(j*pi/4),size,ink,word,115);
    }
    label(word+' drop',group,0,6,size,'f46632',word,116);
    label(word+' edge',group,0,2,size,ink,word,117);
    label(word,group,0,0,size,c,word,118);
}
title('ZEST',79,0,cream);
title('SURGE',76,63,gold);
label('guide',intro,0,312,17,cream,'Swipe fruit. Avoid bombs.',135);
label('sub',intro,0,428,14,'a4ecdd','Fill the meter for double points',135);
paint('Play button',cta,125,function(P,B,O,L){
    B(0,ink,-118,-29,236,68,34);B(1,'ea6b20',-114,-26,228,60,30);
    B(2,gold,-114,-28,228,56,28);B(3,'fff485',-92,-24,184,4,2);
});
var playMark=paint('Play arrow',cta,133,function(P){
    P(0,ink,[-9,-11,-9,11,9,0]);
});
label('start',cta,15,0,23,ink,'PLAY',136);
var audioIcon=paint('Sound',root,145,function(P,B,O,L){
    O(0,ink,0,0,21,21);O(1,'27375d',0,-1,18,18);
    B(2,cream,-10,-4,6,8,1);P(2,cream,[-6,-4,0,-9,0,9,-6,4]);
    for(var j=0;j<5;j++){
        var a=-.78+j*.312;
        L(2,cream,9*Math.cos(a),9*Math.sin(a),9*Math.cos(a+.32),9*Math.sin(a+.32),2.2);
    }
});
place(audioIcon,126,132);
var slash=paint('Muted',audioIcon,150,function(P,B,O,L){L(0,pink,-11,11,11,-11,3.5);});
function heart(P,O,z,x,c){
    O(z,c,x-5,-3,6.7,6.7);O(z,c,x+5,-3,6.7,6.7);
    P(z,c,[x-11,-.5,x,-5,x+11,-.5,x,11.5]);
}
var hudBase=paint('Round panel',hud,100,function(P,B,O,L){
    B(0,ink,-155,-24,139,48,24);
    O(1,gold,-132,0,14,14);O(2,'ee761f',-132,0,10,10);spark(P,3,cream,-132,0,9);
    B(0,ink,-9,-24,102,48,24);
    for(var i=0;i<3;i++)heart(P,O,1,14+28*i,'414364');
    B(0,ink,-155,34,302,26,13);B(1,'24335c',-71,41,211,12,6);
});
place(hud,0,132);
label('score',hud,-70,0,25,cream,'0',109);
var hearts=[];
for(var life=0;life<3;life++){
    var h=paint('Life',hud,105,function(P,B,O){
        heart(P,O,0,0,pink);O(1,'ffadb7',-6,-5,2.7,1.8);
    });
    pose(h,14+28*life,0);hearts.push(h);
}
label('boost',hud,-112,47,14,mint,'SURGE',109);
var chargeBar=paint('Energy',hud,106,function(P,B){B(0,mint,0,-6,211,12,6);});
var rushBar=paint('Rush',hud,106,function(P,B){B(0,gold,0,-6,211,12,6);});
var resultCard=paint('Results',finish,105,function(P,B,O,L){
    B(0,ink,-149,-98,298,210,40);B(1,'293c62',-145,-96,290,200,37);
    B(2,deep,-141,-92,282,192,34);B(3,'334268',-116,18,232,2,1);
    spark(P,4,gold,-112,-58,10);spark(P,4,mint,110,-47,14);
});
label('done',finish,0,-62,19,mint,'GAME OVER',122);
label('final',finish,0,-18,53,gold,'0',122);
label('stats',finish,0,43,16,cream,'',122);
label('best',finish,0,75,18,mint,'',122);
label('record',intro,0,-61,15,mint,'',128);
place(finish,0,380);
// The packaged Snap component owns authentication, sorting and score storage.
// Keep the board out of the offline copy and Camera Kit.
var device=global.deviceInfoSystem;
var leaderboard=script.leaderboardInfo&&device&&!device.isCameraKit()?script.leaderboardInfo:null;
var boardOpen=false,boardButton,board,hasRecords=false,submission=0;
if(leaderboard){
    texts.sub.getSceneObject().enabled=false;
    boardButton=paint('Leaderboard button',root,138,function(P,B){
        B(0,ink,-113,-20,226,40,20);
        for(var i=0;i<3;i++)B(1,gold,-90+8*i,[0,-9,-4][i],6,[9,18,13][i],1);
    });
    place(boardButton,0,617);
    label('boardButton',boardButton,13,0,16,mint,'LEADERBOARD',140);
    board=paint('Friends leaderboard',root,160,function(P,B){
        B(0,ink,-166,-228,332,456,36);
        B(1,deep,-161,-223,322,446,33);
        for(var i=0;i<5;i++)B(2,'23335b',-143,-140+43*i,286,38,14);
        B(2,'113f57',-143,82,286,46,16);
        B(2,gold,-90,151,180,45,23);
    });
    place(board,0,381);board.enabled=false;
    label('friends',board,0,-191,23,cream,'FRIENDS',165);
    label('boardState',board,0,-162,13,mint,'Loading scores...',165);
    for(var rank=0;rank<5;rank++){
        var row=-121+rank*43;
        label('rank'+rank,board,-120,row,15,gold,String(rank+1),165);
        label('name'+rank,board,-28,row,15,cream,'-',165);
        label('pts'+rank,board,95,row,15,mint,'-',165);
    }
    label('mine',board,0,105,16,mint,'YOUR BEST    -',165);
    label('close',board,0,173,19,ink,'BACK',165);
    script.createEvent('OnStartEvent').bind(function(){
        leaderboard.onLeaderboardRecordsUpdated.add(function(records){
            var rows=records.userRecords||[],me=records.currentUserRecord;
            hasRecords=true;
            say('boardState',device.isEditor()?'Preview scores':rows.length?'Top scores this year':'No scores yet');
            for(var i=0;i<5;i++){
                var r=rows[i],user=r&&r.snapchatUser;
                var name=user&&user.displayName?user.displayName:(r?'Player':'-');
                name=name.replace(/[\r\n\t]/g,' ');
                var chars=Array.from(name);
                say('name'+i,chars.length>11?chars.slice(0,10).join('')+'...':name);
                say('pts'+i,r&&r.score!=null?String(r.score):'-');
            }
            say('mine','YOUR BEST    '+(me&&me.score!=null?me.score:'-'));
        });
    });
}
function submitResult(score){
    if(!leaderboard||device.isEditor())return;
    var request=++submission;
    function failed(){
        if(request===submission)say('boardState','Score not synced. Best saved locally.');
    }
    try{leaderboard.submitScoreAsync(score).catch(failed);}catch(e){failed();}
}
var targets=[],fragments=[],drops=[],messages=[],trails=[];
for(var k=0;k<4;k++){
    for(var m=0;m<3;m++){
        var sprite=fruitBody(root,30+m*13,k);
        sprite.enabled=false;targets.push(sprite);
    }
    if(k===3)continue;
    for(m=0;m<2;m++){
        var pair=[half(root,66,k),half(root,66,k)];
        pair[0].enabled=pair[1].enabled=false;
        fragments.push({pair:pair,t:-10});
    }
}
for(var n=0;n<40;n++){
    var dot=paint('Droplet',root,80,function(P,B,O){O(0,[gold,pink,mint,cream][n%4],0,0,4,6);});
    dot.enabled=false;drops.push({o:dot,t:-10});
}
for(n=0;n<14;n++){
    var dash=paint('Trail',root,95,function(P,B){
        B(0,mint,0,-5,1,10);B(1,cream,0,-2,1,4);
    });
    dash.enabled=false;trails.push({o:dash,t:-10});
}
for(n=0;n<6;n++){
    var message=node('Points');
    label('shade'+n,message,0,2,21,ink,'',97);
    label('msg'+n,message,0,0,21,cream,'',98);
    message.enabled=false;messages.push({o:message,t:-10});
}
// Reuse two independent bursts so a second bomb can go off mid-animation.
// Only local effects move. There is no full-screen flash.
function makeBlast(){
    var group=node('Explosion'),clouds=[],embers=[];
    group.enabled=false;
    var fire=paint('Fireball',group,87,function(P,B,O){
        var colors=['d6295c','ff5b18','ffb414','fff473','ffffee'];
        for(var j=0;j<5;j++){
            var r=[67,59,46,35,21][j];
            O(j,colors[j],0,0,r*.61,r*.61);
            for(var i=0;i<12;i++){
                var a=i*pi/6+j*.07,tip=r*(i%2?.78:1.12);
                P(j,colors[j],[0,0,r*.56*Math.cos(a-.38),r*.56*Math.sin(a-.38),
                    tip*Math.cos(a),tip*Math.sin(a),r*.56*Math.cos(a+.38),r*.56*Math.sin(a+.38)]);
            }
        }
    });
    var wave=paint('Shock ring',group,85,function(P,B,O,L){
        for(var i=0;i<48;i++){
            var a=i*pi/24,b=a+.14;
            if(i%8<6)L(0,'ffda63',80*Math.cos(a),80*Math.sin(a),80*Math.cos(b),80*Math.sin(b),3);
        }
    });
    for(var i=0;i<7;i++){
        clouds.push(paint('Smoke puff',group,81,function(P,B,O){
            O(0,'292042',0,0,17,17);O(1,'514063',1,-3,14,13);
            O(2,'88617a',-3,-8,8,5);
        }));
    }
    for(i=0;i<14;i++){
        embers.push(paint('Flying spark',group,93,function(P,B,O){
            if(i%3===0)spark(P,0,cream,0,0,8);
            else B(0,i%2?gold:'ff6925',-8,-2,16,4,2);
        }));
    }
    return {group:group,fire:fire,wave:wave,clouds:clouds,embers:embers,t:-10};
}
var blasts=[makeBlast(),makeBlast()],blastIndex=0;
function explode(f){
    var b=blasts[blastIndex++%blasts.length];
    b.t=clock;b.seed=f.angle;place(b.group,f.x,f.y);
}
function animateBlast(b){
    var t=clock-b.t;
    b.group.enabled=t>=0&&t<.65;
    if(!b.group.enabled)return;
    var size=(.23+.87*(1-Math.pow(1-clamp(t/.115),3)))*(1-smooth((t-.12)/.24));
    b.fire.enabled=t<.36;
    if(b.fire.enabled)pose(b.fire,0,-t*29,size,b.seed+t*1.3);
    b.wave.enabled=t<.28;
    if(b.wave.enabled)pose(b.wave,0,0,.27+smooth(t/.28),b.seed-t*1.6);
    var i,a,r,s;
    for(i=0;i<b.clouds.length;i++){
        a=b.seed+2*pi*i/7;
        r=18+smooth(t/.42)*(27+7*(i%3));
        s=smooth(t/.19)*(1-smooth((t-.22)/(.33+.04*(i%3))));
        pose(b.clouds[i],r*Math.cos(a),r*Math.sin(a)-t*70,Math.max(.001,s),0);
    }
    for(i=0;i<b.embers.length;i++){
        a=b.seed+i*2.4;
        r=18+(i%5*21+64)*(1-Math.exp(-6*t));
        s=1-smooth((t-.11)/(.27+.05*(i%5)));
        pose(b.embers[i],r*Math.cos(a),r*Math.sin(a)+232*t*t-57*t,Math.max(.001,s),a+t*1.8);
    }
}
var dIndex=0,tIndex=0,mIndex=0,fIndex=[0,0,0],lastSound=-10;
function burst(hit,a){
    var f=hit.f,k=f.kind;
    pulse=clock;
    if(k<3){
        var part=fragments[2*k+(fIndex[k]++%2)];
        part.x=f.x;part.y=f.y;part.a=a;part.t=clock;
        part.vy=Math.max(-185,Math.min(45,2*(870-f.top)*((game.t-f.birth)/f.flight-1)/f.flight*.34));
        if(!muted&&clock-lastSound>.065){snip.stop(false);snip.play(1);lastSound=clock;}
    }else explode(f);
    for(var i=0;k<3&&i<10;i++){
        var d=drops[dIndex++%drops.length],dir=i*2.4+clock,vel=80+Math.random()*165;
        d.t=clock;d.x=f.x;d.y=f.y;d.vx=Math.cos(dir)*vel;d.vy=Math.sin(dir)*vel-118;
    }
    var idx=mIndex++%messages.length,msg=messages[idx];
    msg.x=Math.max(-121,Math.min(121,f.x));msg.y=k===3?Math.max(280,f.y-33):f.y;msg.t=clock;
    var note=k===3?'-1 LIFE':(hit.surge?'SURGE!  ':'')+'+'+hit.points;
    say('shade'+idx,note);say('msg'+idx,note);
    texts['msg'+idx].textFill.color=color(k===3?pink:hit.combo>1?gold:cream);
}
function drawEffects(){
    var play=game.state==='play'||clock-endTime<.68,i,j,t;
    for(i=0;i<blasts.length;i++)animateBlast(blasts[i]);
    var used=[0,0,0,0];
    for(i=0;i<game.fruit.length;i++){
        var f=game.fruit[i],o=targets[f.kind*3+used[f.kind]++];
        o.enabled=true;place(o,f.x,f.y,1,f.angle);
    }
    for(i=0;i<4;i++)for(j=used[i];j<3;j++)targets[i*3+j].enabled=false;
    for(i=0;i<fragments.length;i++){
        var p=fragments[i];t=clock-p.t;
        p.pair[0].enabled=p.pair[1].enabled=play&&t<.68;
        if(p.pair[0].enabled)for(j=0;j<2;j++){
            var a=p.a+j*pi,speed=t*183;
            place(p.pair[j],p.x+speed*Math.sin(a),p.y-speed*Math.cos(a)+p.vy*t+690*t*t,
                1-clamp((t-.39)/.29),a+(j?3:-3)*t);
        }
    }
    for(i=0;i<drops.length;i++){
        var d=drops[i];t=clock-d.t;
        d.o.enabled=play&&t<.46;
        if(d.o.enabled)place(d.o,d.x+t*d.vx,d.y+t*d.vy+373*t*t,1-t/.46,Math.atan2(d.vy,d.vx)+pi/2);
    }
    for(i=0;i<trails.length;i++){
        var h=trails[i];t=clock-h.t;
        h.o.enabled=play&&t<.14;
        if(h.o.enabled)place(h.o,h.x,h.y,h.len,h.a,1-t/.14);
    }
    for(i=0;i<messages.length;i++){
        var q=messages[i];t=clock-q.t;
        q.o.enabled=play&&t<.68;
        if(q.o.enabled)place(q.o,q.x,q.y-46-85*t,(1+.2*clamp(1-t*5))*clamp((.68-t)*6));
    }
}
function display(){
    var ready=game.state==='ready',play=game.state==='play'||clock-endTime<.68,end=game.state==='result';
    intro.enabled=ready;hero.enabled=!play;finish.enabled=end&&!play;hud.enabled=play;cta.enabled=!play;
    slash.enabled=muted;
    if(leaderboard){
        boardButton.enabled=!play&&!boardOpen;
        board.enabled=boardOpen;
        if(!hasRecords&&clock>8){
            say('boardState','Scores unavailable');
        }
        if(boardOpen){
            intro.enabled=hero.enabled=finish.enabled=cta.enabled=false;
            return;
        }
    }
    if(!play){
        place(hero,0,ready?383:212,ready?1:.62,.023*Math.sin(clock*2));
        pose(heroO,0,-9+4*Math.sin(clock*3),1.9,-.27+.1*Math.cos(clock*1.6));
        pose(heroL,-91,17+5*Math.sin(clock*2),1.22,-.46);
        pose(heroR,93,14+6*Math.cos(clock*2),1.36,.55);
        place(intro,0,183);place(cta,0,554+2*Math.sin(clock*3));
        pose(playMark,end?-76:-42,0);
        say('start',end?'PLAY AGAIN':'PLAY');
        say('record',game.best?'BEST   '+game.best:'');
        if(end){
            say('done',game.record?'NEW BEST!':'GAME OVER');
            say('final',String(game.score));say('best','BEST   '+game.best);
            pose(texts.final.getSceneObject(),0,-18,Math.min(1,6/String(game.score).length));
            say('stats',game.sliced+' sliced     '+game.longest+'x best combo');
        }
    }else{
        var hot=game.surgeUntil>game.t;
        say('score',String(game.score));
        for(var i=0;i<3;i++)hearts[i].enabled=i<game.lives;
        say('boost',hot?'2x RUSH':'SURGE');
        pose(texts.score.getSceneObject(),-70,0,Math.min(1,5/String(game.score).length)*(1+.12*clamp(1-(clock-pulse)*6)));
        chargeBar.enabled=!hot&&game.charge>0;rushBar.enabled=hot;
        pose(hot?rushBar:chargeBar,-71,47,hot?(game.surgeUntil-game.t)/5:game.charge/8,0,1);
    }
    drawEffects();
}
function pointer(e){
    var p=script.camera.screenSpaceToWorldSpace(e.getTouchPosition(),40);
    return {x:p.x*40,y:400-p.y*40,id:e.getTouchId?e.getTouchId():0};
}
script.createEvent('TouchStartEvent').bind(function(e){
    if(down)return;
    var p=pointer(e);
    if(Math.abs(p.x-126)<24&&Math.abs(p.y-132)<24){
        muted=!muted;music.volume=muted?0:.46;snip.stop(false);
        persist('zestMuted',muted?1:0);display();return;
    }
    if(game.state!=='play'){
        if(leaderboard&&boardOpen){
            if(Math.abs(p.x)<104&&Math.abs(p.y-554)<32){boardOpen=false;display();}
            return;
        }
        if(leaderboard&&clock-endTime>.68&&Math.abs(p.x)<120&&Math.abs(p.y-617)<24){
            boardOpen=true;display();return;
        }
        if(clock-endTime<.85||Math.abs(p.x)>132||Math.abs(p.y-554)>43)return;
        game.start();music.stop(false);music.volume=muted?0:.46;music.play(-1);display();
    }
    down=p;
});
function move(e){
    if(!down||game.state!=='play')return;
    var p=pointer(e);if(p.id!==down.id)return;
    var dx=p.x-down.x,dy=p.y-down.y,len=Math.sqrt(dx*dx+dy*dy);
    if(len<3)return;
    var h=trails[tIndex++%trails.length];
    h.x=down.x;h.y=down.y;h.a=Math.atan2(dy,dx);h.len=len+1;h.t=clock;
    var hits=game.swipe(down.x,down.y,p.x,p.y);
    for(var i=0;i<hits.length;i++)burst(hits[i],h.a);
    if(game.state==='result'){
        down=null;endTime=clock;
        music.stop(false);snip.stop(false);
        persist('zestLivesBest',game.best);
        submitResult(game.score);
    }else down=p;
}
script.createEvent('TouchMoveEvent').bind(move);
script.createEvent('TouchEndEvent').bind(function(e){
    if(down&&down.id===pointer(e).id){move(e);down=null;}
});
script.createEvent('UpdateEvent').bind(function(){
    var view=script.camera.getOrthographicSize();
    if(view.x>0&&view.y>0){
        var fit=Math.max(9.65/view.x,20/view.y);
        if(Math.abs(fit-1)>.001)script.camera.size*=fit;
    }
    var dt=Math.max(0,Math.min(.25,getDeltaTime()));
    clock+=dt;
    if(game.state==='play')game.tick(dt);
    display();
});
display();
