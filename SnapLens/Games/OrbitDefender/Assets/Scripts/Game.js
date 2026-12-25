//@component
//@input Asset.Material material
//@input Component.Camera camera
//@input Asset.Font font
//@input Asset.AudioTrackAsset hitSound
//@input Asset.AudioTrackAsset boundarySound
//@input Asset.AudioTrackAsset wicketSound
//@input Component.ScriptComponent leaderboardInfo
var Rules=require('./Rules');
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

var space=true;

// Shared portrait UI and native Snapchat bridge. All nodes are allocated once.
var game=new Rules.Run(),clock=0,muted=false,lastHit=-10,lastAudio=-10,storage=null;
var key=space?'orbitDefender':'donutDart',ink=space?'101137':'50223e',paper=space?'f6fbff':'fff9e8';
var accent=space?'63f6ec':'ffcf31',bright=space?'ffce48':'ff7797';
try{
    storage=global.persistentStorageSystem.store;
    if(storage.has(key+'Hi'))game.best=storage.getInt(key+'Hi');
    if(storage.has(key+'Mute'))muted=storage.getInt(key+'Mute')===1;
}catch(ignore){}
function save(k,v){try{if(storage)storage.putInt(key+k,v);}catch(ignore){}}
function star(P,z,c,x,y,r){
    P(z,c,[x-r*.8,y,x,y-r*.25,x+r*.8,y,x,y+r*.25]);
    P(z,c,[x,y-r,x+r*.21,y,x,y+r,x-r*.21,y]);
}
function arc(L,z,c,x,y,w,h,a,b,thick,n){
    for(var i=0;i<n;i++){
        var t=mix(a,b,i/n),u=mix(a,b,(i+1.08)/n);
        L(z,c,x+w*Math.cos(t),y+h*Math.sin(t),x+w*Math.cos(u),y+h*Math.sin(u),thick);
    }
}
function title(text,size,y){
    var group=node('Lettering');
    for(var i=0;i<8;i++){
        label('rim'+i,group,3*Math.sin(i*pi/4),3+3*Math.cos(i*pi/4),size,ink,text,222);
    }
    label('shadow',group,0,3,size,space?'8454da':'f1714b',text,223);
    label('title',group,0,-1,size,paper,text,224);
    place(group,0,y,1,-.05);return group;
}
var hud=paint('Best and sound',root,205,function(P,B,O,L){
    B(0,ink,-152,-17,128,34,17);
    B(1,accent,-137,-8,14,11,4);B(1,accent,-132,1,4,6);B(1,accent,-137,6,14,3,1);
    L(1,accent,-136,-1,-141,-6,3);L(1,accent,-124,-1,-119,-6,3);
    O(0,ink,132,0,19,19);
    B(1,paper,122,-4,5,8,1);P(1,paper,[126,-4,132,-9,132,9,126,4]);
    arc(L,1,paper,132,0,8,9,-.85,.85,2.2,7);
});
place(hud,0,110);
label('best',hud,-77,0,14,paper,'',213);
var slash=paint('Off',hud,214,function(P,B,O,L){L(0,'ff526d',122,10,143,-10,3.5);});
var board=script.leaderboardInfo,friends=null;
if(board){
    script.createEvent('OnStartEvent').bind(function(){
        var line=board.texts&&board.texts[0];if(!line)return;
        friends=paint('Friends',root,240,function(P,B){B(0,ink,-139,-13,278,26,13);});
        place(friends,0,635);
        line.getSceneObject().setParent(friends);styleLabel(line,0,0,13,paper,242);
    });
}
function submit(){
    save('Hi',game.best);
    if(!board||!global.deviceInfoSystem||global.deviceInfoSystem.isEditor()||global.deviceInfoSystem.isCameraKit())return;
    try{board.submitScoreAsync(game.score).catch(function(){print('Score sync unavailable');});}
    catch(e){print('Score sync unavailable');}
}
var cue=paint('Prompt',root,215,function(P,B){
    B(0,ink,-139,-21,278,49,24);
    B(1,accent,-136,-21,272,43,22);
});
label('action',cue,0,0,19,ink,'',219);
var scorePanel=paint('Score',root,212,function(P,B){
    B(0,ink,-91,-22,182,49,22);
    B(1,space?'29225b':'7a324c',-87,-19,174,39,19);
});
label('score',scorePanel,0,0,24,paper,'',216);
var particles=[];
for(var j=0;j<26;j++){
    var particle=paint('Spark',root,190,function(P,B,O){
        var c=[accent,bright,paper,space?'bf8cff':'39e2cb'][j%4];
        if(j%3===0)star(P,0,c,0,0,7);else B(0,c,-2,-5,4,10,2);
    });
    particle.enabled=false;particles.push({o:particle,t:-10});
}
var nextParticle=0;
function splash(x,y,n){
    for(var i=0;i<n;i++){
        var p=particles[nextParticle++%particles.length],a=2*pi*i/n+clock;
        var v=95+(nextParticle*73)%182;
        p.x=x;p.y=y;p.t=clock;p.vx=Math.cos(a)*v;p.vy=Math.sin(a)*v-96;
    }
}
function commonDraw(){
    var g=game,over=g.state==='over',aim=g.state==='aim';
    if(friends)friends.enabled=aim||over;
    slash.enabled=muted;say('best','BEST   '+g.best);
    cue.enabled=aim||over;place(cue,0,587+2*Math.sin(clock*3));
    var kick=clamp(1-(clock-lastHit)*6);
    place(scorePanel,0,space?162:160,1+.09*kick);
    for(var i=0;i<particles.length;i++){
        var p=particles[i],t=clock-p.t;p.o.enabled=t<.52;
        if(p.o.enabled)place(p.o,p.x+t*p.vx,p.y+t*p.vy+306*t*t,1-t/.52,t*8+i);
    }
}
function update(dt){
    var g=game,old=g.state;
    clock+=dt;g.tick(dt);processHits();
    if(g.state==='over'&&old!=='over'){submit();finger=null;}
    commonDraw();draw();
}
var finger=null;
function touch(e){return script.camera.screenSpaceToWorldSpace(e.getTouchPosition(),40);}
function touchId(e){return e.getTouchId?e.getTouchId():0;}
script.createEvent('TouchStartEvent').bind(function(e){
    var p=touch(e),x=p.x*40,y=400-40*p.y;
    if(Math.abs(x-132)<24&&Math.abs(y-110)<24){
        muted=!muted;save('Mute',muted?1:0);
        if(muted)Object.keys(sounds).forEach(function(k){sounds[k].stop(false);});
    }else if(finger===null){
        game.press(x,y);
        if(game.hold)finger=touchId(e);
        processHits();
    }
    commonDraw();draw();
});
script.createEvent('TouchMoveEvent').bind(function(e){
    if(finger!==touchId(e))return;
    var p=touch(e);game.point(40*p.x,400-40*p.y);
});
script.createEvent('TouchEndEvent').bind(function(e){
    if(finger===touchId(e)){finger=null;game.release();}
});

script.createEvent('UpdateEvent').bind(function(){
    var v=script.camera.getOrthographicSize();
    if(v.x>0&&v.y>0){
        var k=Math.max(9.65/v.x,20/v.y);if(Math.abs(k-1)>.001)script.camera.size*=k;
    }
    update(Math.max(0,Math.min(.10,getDeltaTime())));
});

function rocketShape(parent){
    return paint('Comet',parent,120,function(P,B,O,L){
        for(var s=-1;s<=1;s+=2){
            P(0,ink,[s*11,6,s*28,21,s*30,42,s*10,32]);
            P(1,'fe5169',[s*13,11,s*25,22,s*26,36,s*10,29]);
            L(2,'ffad69',s*19,20,s*24,25,3);
        }
        B(3,ink,-14,23,28,17,4);B(4,'777ec8',-11,25,22,11,2);
        P(5,ink,[0,-44,12,-29,19,-10,19,10,14,30,-14,30,-19,10,-19,-10,-12,-29]);
        P(6,'a29be5',[0,-39,10,-26,16,-8,16,8,11,27,-11,27,-16,8,-16,-8,-10,-26]);
        P(7,paper,[0,-38,7,-23,11,-6,9,10,4,23,-10,23,-15,6,-15,-8,-9,-26]);
        P(8,'ff546f',[0,-39,10,-26,13,-17,-13,-17,-10,-26]);
        O(9,ink,0,0,12,12);O(10,'188ccf',0,0,9,9);O(11,accent,-2,-2,6.5,6.5);O(12,paper,-4,-5,2.5,2.5);
        B(9,'fa5266',-11,18,22,5,2);
    });
}
var rocket=node('Rocket');
var flame=paint('Booster',rocket,115,function(P,B,O){
    P(0,'ff4769',[-12,0,0,60,12,0]);P(1,'ffb633',[-9,0,0,47,9,0]);P(2,paper,[-6,0,0,29,6,0]);
});
var ship=rocketShape(rocket);
var backdrop=paint('Midnight',root,0,function(P,B,O,L){
    B(0,'090c2c',-900,-1000,1800,3000);
    for(var i=0;i<20;i++)B(i+1,['100f35','15113e','191343','1f174e','261954','2b1c59','331e61','392067','42216d','4a2472','542578','60277f','6c2880','77297f','852c7f','922e80','9a3079','812c75','5e2765','281747'][i],-900,i*40,1800,41);
    for(i=0;i<175;i++){
        var x=(i*137)%553-272,y=(i*i*47+i*141)%773-28;
        if(i%18===0)star(P,21,i%2?paper:'caa4ff',x,y,4+i%7);
        else O(21,i%3?'776fc9':'adabec',x,y,1+i%3*.38,1+i%3*.38);
    }
});
place(backdrop,0,0);
// Layered station below the flight path. Altitude is measured from the dock.
var pivot=Rules.origin;
var station=paint('Helios orbital dock',root,23,function(P,B,O,L){
    var steel='8988c4',light='e4e3fc',shade='484984',dark='272654',blue='3377e1';
    B(0,ink,-430,33,860,38,6);B(1,steel,-430,38,860,28);
    B(2,dark,-430,42,860,21);
    for(var i=-12;i<=12;i++){
        L(3,steel,30*i,62,30*i+15,42,4);L(3,steel,30*i+15,42,30*i+30,62,4);
    }
    for(var s=-1;s<=1;s+=2){
        // Foreshortened photovoltaic wings with a bright aluminium rim.
        function wing(z,c,x,y,w,h){
            P(z,c,[s*x,y,s*(x+w),y-.19*w,s*(x+w+8),y-.19*w+h,s*(x+8),y+h]);
        }
        for(i=0;i<3;i++){
            var px=98+i*78,py=17-i*15;
            wing(4,ink,px-4,py-4,82,61);wing(5,light,px,py,73,52);
            wing(6,shade,px+3,py+3,67,46);
            for(var j=0;j<5;j++)for(var k=0;k<3;k++){
                wing(7,['5abfff','3975da','314bab'][k],px+5+j*12.8,py+5-j*2.43+k*14.5,11,12);
            }
        }
        var x=s*83;
        B(8,ink,x-5,-28,10,62,3);B(9,steel,x-2,-26,4,54);
        O(10,'ff5277',x,-28,5,5);
        B(11,ink,x-21,4,42,90,9);B(12,steel,x-17,8,34,81,6);
        B(13,light,x-15,10,30,42,4);B(14,shade,x+4,10,9,77);
        for(i=0;i<3;i++)B(15,ink,x-18,21+i*24,36,6,1);
        B(16,'ff824d',x-14,29,27,8,2);
        B(16,accent,x-11,54,22,5,2);
        B(9,ink,x-12,-4,24,15,4);B(10,light,x-9,0,18,8,3);
    }
    B(17,ink,-49,4,98,144,12);B(18,steel,-43,9,86,128,8);
    B(19,shade,-40,30,80,90,5);
    B(20,ink,-68,10,136,36,10);B(21,light,-64,14,128,25,7);
    B(22,shade,-63,23,126,16,4);B(23,ink,-55,24,110,11,4);
    for(i=-4;i<=4;i++)B(24,i===0?'ffbf4c':accent,11*i-3,26,6,6,1);
    B(20,ink,-45,-2,90,19,6);B(21,steel,-41,2,82,11,4);B(22,accent,-38,2,76,4,2);
    B(20,ink,-60,52,120,40,6);B(21,steel,-56,56,112,31,3);
    B(22,light,-54,57,108,8,2);
    for(i=-4;i<=4;i++)B(23,ink,i*11-3.8,69,7.6,12,2);
    O(24,ink,0,68,28,28);O(25,light,0,68,23,23);
    O(26,shade,0,68,19,19);O(27,ink,0,68,15,15);
    O(28,blue,0,68,11,11);O(29,accent,-2,65,8,7);O(30,paper,-5,62,3,3);
    for(s=-1;s<=1;s+=2){
        P(21,dark,[s*44,74,s*267,89,s*330,251,s*38,244]);
        P(22,shade,[s*60,79,s*260,93,s*260,103,s*60,87]);
        for(i=0;i<8;i++)B(23,i%4===0?'ffac56':'8e99ee',s*(78+21*i)-6,95+i*1.6,12,4,1);
    }
});
place(station,0,684);
var beacons=paint('Beacons',root,55,function(P,B,O,L){
    for(var s=-1;s<=1;s+=2)star(P,0,'ffe7b8',s*83,0,8);
});
place(beacons,0,656);

var aimLine=paint('Laser sight',root,35,function(P,B,O){
    for(var i=0;i<19;i++)O(0,'70cedd',0,-48-i*18,1.6,2.5);
});
var laser=paint('Pulse',root,44,function(P,B,O,L){
    B(0,'3d86ff',-6,-100,12,100,6);B(1,'19f6ff',-4,-100,8,100,4);B(2,'f2ffff',-1.7,-100,3.4,100,1);
    star(P,3,paper,0,-99,9);
});
function meteor(i){
    var group=node('Meteor '+i);
    var trail=paint('Embers',group,50,function(P,B,O,L){
        P(0,'8f395c',[-18,-12,-10,-40,4,-16]);P(0,'8f395c',[-13,-10,2,-64,16,-10]);
        P(0,'8f395c',[0,-6,15,-34,19,-8]);
        P(1,'ed5548',[-15,-15,-7,-35,1,-17]);P(1,'ed5548',[-11,-15,2,-52,12,-12]);
        P(2,'ffac42',[-11,-16,0,-38,9,-13]);
        O(2,'ffc782',17,-43,2,4);O(2,'ffc782',-12,-52,1.7,3);
    });
    var shell=paint('Stone',group,60,function(P,B,O,L){
        var p=[-25,-7,-18,-21,-1,-26,15,-22,25,-9,24,10,12,23,-5,26,-21,15];
        function layer(z,c,x,y,k){
            var points=[];
            for(var j=0;j<p.length;j+=2)points.push(p[j]*k+x,p[j+1]*k+y);
            P(z,c,points);
        }
        layer(0,'0b0c26',0,0,1.14);layer(1,'ff7546',0,0,1.015);
        layer(2,'59355b',0,0,.91);layer(3,'ab6077',-2,-4,.76);
        P(4,'ed936e',[-21,-6,-15,-18,-1,-22,9,-19,-10,-14]);
        P(4,'754260',[4,17,6,3,20,-7,18,8,12,15]);
        O(5,'ffc18d',-7,-6,8,7);O(6,'533354',-6,-7,7.8,6.7);
        O(7,'79415c',-5,-5,6,4);O(6,'542f52',11,-10,4,3.5);
        O(6,'542f52',-10,10,5,4);O(7,'d17a77',-13,6,3,1);
        L(8,'ffaf61',14,21,8,14,2.4);L(8,'ffaf61',8,14,10,7,2.4);
        L(8,'ffef9b',10,7,3,4,1.6);
    });
    var pips=[];
    for(var j=0;j<3;j++)pips.push(paint('Armor',group,82,function(P,B){
        B(0,'100f2c',-6,-5,12,10,3);B(1,['ffdf77','71fbff','ff82d9'][j],-4,-3,8,6,2);
    }));
    var chip=paint('Impact',group,77,function(P,B,O,L){
        star(P,0,'fff5b9',0,0,25);star(P,1,paper,0,0,16);
    });
    return {o:group,shell:shell,pips:pips,chip:chip,trail:trail};
}
var rocks=[];
for(var ri=0;ri<Rules.maxRocks;ri++)rocks.push(meteor(ri));
var life=[];
for(var h=0;h<3;h++){
    life.push(paint('Hull',root,210,function(P,B,O){
        for(var j=0;j<2;j++){
            var c=j?'ff4967':ink,r=j?5.8:8;
            O(j,c,-4,-3,r,r);O(j,c,4,-3,r,r);
            P(j,c,[-4-r,-2,4+r,-2,0,j?10:14]);
        }
        O(3,'ffb6b5',-4.5,-5,3,1.8);
    }));
    place(life[h],-1+h*29,110);
}
var coin=paint('Double points',root,87,function(P,B,O,L){
    for(var k=0;k<8;k++){
        var a=k*pi/4,u=Math.sin(a),v=Math.cos(a);
        L(0,'ffee91',25*u,25*v,31*u,31*v,2.5);
    }
    O(1,'6e3626',0,1,24,24);O(2,'ffa32f',0,1,22,22);
    O(3,'fff696',0,-2,21,21);O(4,'ffca39',0,0,17,17);
    star(P,5,paper,14,-17,8);star(P,5,paper,-14,15,5);
});
label('double',coin,0,0,20,ink,'2x',94);
function bonusIcon(type){
    return paint(type,root,87,function(P,B,O,L){
        var shade='12a680',rim='74ffba';
        for(var k=0;k<8;k++){
            var t=k*pi/4;
            L(0,rim,25*Math.sin(t),25*Math.cos(t),31*Math.sin(t),31*Math.cos(t),2);
        }
        O(1,ink,0,1,24,24);O(2,shade,0,1,22,22);O(3,rim,0,-2,21,21);

            P(4,'076152',[-14,-10,0,-15,14,-10,12,5,0,15,-12,5]);
            P(5,'22ca87',[-10,-7,0,-11,10,-7,9,3,0,11,-9,3]);
            P(6,paper,[-9,-7,0,-10,0,9,-8,3]);
        star(P,8,paper,-14,-15,6);
    });
}
var guard=bonusIcon('shield');
function timerBadge(key,c){
    var panel=paint(key,root,213,function(P,B){B(0,c,-44,-16,88,32,16);});
    place(panel,114,161);label(key,panel,0,0,14,ink,'',217);
    return panel;
}
var guardTime=timerBadge('guardTime','74ffba');
var bubble=paint('Deflector',root,157,function(P,B,O,L){
    arc(L,0,'13b98d',0,0,47,47,0,2*pi,6,54);
    arc(L,1,'6fffc1',0,0,47,47,0,2*pi,3,54);
    arc(L,2,paper,0,0,44,44,3.57,4.32,3,14);
    star(P,3,paper,34,32,8);
});

var boostPanel=paint('Power time',root,213,function(P,B){
    B(0,'ffc837',-43,-16,86,32,16);
});
label('powerTime',boostPanel,0,0,16,ink,'',217);
var waveText=node('Wave');place(waveText,-112,161);
label('wave',waveText,0,0,14,accent,'',216);
var charged=paint('Golden laser',root,45,function(P,B,O,L){
    B(0,'ff7436',-7,-100,14,100,6);B(1,'ffdd48',-4,-100,8,100,4);B(2,paper,-2,-100,4,100,2);
    star(P,3,paper,0,-99,10);
});

var logo=title('ORBIT DEFENDER',34,161);
var endTitle=title('GAME OVER',42,311);
var summary=node('Results');place(summary,0,373);
label('total',summary,0,0,32,accent,'',226);
label('kills',summary,0,38,17,paper,'',226);
var hint=paint('Tips',root,206,function(P,B){B(0,ink,-152,-14,304,28,14);});
label('tip',hint,0,0,15,paper,'',210);
var pops=[],popId=0;
for(var n=0;n<4;n++){
    var stamp=node('Reward');label('bonus'+n,stamp,0,0,21,'ffed95','',197);
    pops.push({o:stamp,time:-3,x:0,y:0});
}
var ring=paint('Blast',root,167,function(P,B,O,L){
    arc(L,0,'ff6065',0,0,32,32,0,2*pi,4,32);
    for(var i=0;i<12;i++){
        var t=i*pi/6;
        L(1,'ffc461',37*Math.cos(t),37*Math.sin(t),46*Math.cos(t),46*Math.sin(t),3);
    }
});
function processHits(){
    var g=game;
    for(var i=0;i<g.events.length;i++){
        var e=g.events[i];
        if(e.kind==='deflect'){sound('boundary');splash(e.x,e.y,14);}
        else if(e.kind==='impact'){
            sound('wicket');splash(e.x,e.y,20);
        }else{
            sound('hit');
            if(e.kind==='chip')splash(e.x,e.y,5);
            if(e.kind==='break'||e.kind==='power'){
                sound('boundary');splash(e.x,e.y,16);lastHit=clock;
                var id=popId++%pops.length,p=pops[id];p.time=clock;p.x=e.x;p.y=e.y;
                say('bonus'+id,e.kind==='power'?(e.bonus==='shield'?'SHIELD UP':'2x POINTS!'):'+'+e.value);
            }
        }
    }
    g.events.length=0;
}
function draw(){
    var g=game,aim=g.state==='aim',over=g.state==='over',play=g.state==='play';
    logo.enabled=aim;scorePanel.enabled=play;summary.enabled=endTitle.enabled=over&&g.t>.38;
    if(over)cue.enabled=g.t>.55;
    if(aim)place(cue,0,522+2*Math.sin(clock*3));
    if(friends)place(friends,0,aim?241:635);
    hint.enabled=aim||(play&&g.damage>0);place(hint,0,aim?203:219);
    say('tip',aim?'Hold to fire. Shoot the power-ups!':'IMPACT!   -1 LIFE');
    var bonus=play&&g.power;
    coin.enabled=!!bonus&&bonus.kind==='boost';
    guard.enabled=!!bonus&&bonus.kind==='shield';
    if(bonus)place(coin.enabled?coin:guard,bonus.x,bonus.y,1+.07*Math.sin(clock*9));
    bubble.enabled=play&&g.shield>0;place(bubble,0,pivot,1+.02*Math.sin(8*clock)+g.guardFlash*.57);
    guardTime.enabled=bubble.enabled;
    say('guardTime','SHIELD '+Math.ceil(g.shield-1e-8)+'s');
    var boost=g.boost>0;
    // A late pickup can overlap the next one. Keep both timers visible.
    var both=boost&&g.shield>0;
    place(boostPanel,both?-112:112,161);
    waveText.enabled=play&&!both;say('wave','WAVE '+g.wave);
    boostPanel.enabled=play&&boost;say('powerTime','2x   '+Math.ceil(g.boost-1e-8)+'s');
    if(play)place(scorePanel,0,161,.74+.07*clamp(1-(clock-lastHit)*6));
    say('action',over?'PLAY AGAIN':'HOLD TO FIRE');
    say('score',g.score+' PTS');say('total',g.score+' PTS');
    say('kills',g.kills+' destroyed   /   Wave '+g.wave);
    for(var i=0;i<3;i++)life[i].enabled=g.lives>i;
    rocket.enabled=!over;beacons.enabled=clock%1.2<.48;
    var kick=clamp(g.beam/.112),shake=g.damage*16*Math.sin(clock*112);
    place(rocket,shake,pivot+kick*3,.74,g.dir);
    pose(flame,0,37,1,0,.45+.1*Math.sin(clock*38));
    aimLine.enabled=!over&&g.beam<=0;place(aimLine,0,pivot,1,g.dir,Rules.entry(g.dir,0)/382);
    laser.enabled=g.beam>0&&!over&&!boost;charged.enabled=g.beam>0&&!over&&boost;
    place(boost?charged:laser,0,pivot,.58+.51*kick,g.shot,g.length/100);
    ring.enabled=g.damage>0;place(ring,0,pivot,1+1.6*(1-g.damage/.36));
    for(i=0;i<rocks.length;i++){
        var r=g.rocks[i],v=rocks[i];v.o.enabled=!!r&&!over;if(!v.o.enabled)continue;
        var x=Math.sin(r.a)*r.range,y=pivot-Math.cos(r.a)*r.range;
        var size=r.r/26*(1+r.flash*1.35);
        place(v.o,x,y);pose(v.shell,0,0,size,r.spin+(aim?clock:r.age)*.68);
        var room=Math.min(1,(195-Math.abs(x))/55,(y-189)/64);
        pose(v.trail,0,0,size,r.a,size*Math.max(.3,room)*(.88+.1*Math.cos(clock*24+r.spin)));
        v.chip.enabled=r.flash>0;
        for(var j=0;j<3;j++){
            v.pips[j].enabled=j<r.hp;pose(v.pips[j],(j-(r.hp-1)/2)*11,-r.r-7);
        }
    }
    for(i=0;i<pops.length;i++){
        var p=pops[i],t=clock-p.time;p.o.enabled=t<.62&&!over;
        if(p.o.enabled)place(p.o,Math.max(-126,Math.min(126,p.x)),Math.max(205,p.y-6-54*t),clamp((.62-t)*5)*(1+.22*Math.sin(t*9)));
    }
}
update(0);
