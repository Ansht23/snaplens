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
global.touchSystem.enableTouchBlockingException('TouchTypePan',true);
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

var space=false;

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
    var g=game,old=g.state,n=g.score;
    clock+=dt;g.tick(dt);
    if(g.score>n){
        lastHit=clock;
        if(clock-lastAudio>.072){sound('hit');lastAudio=clock;splash(contactX(),contactY(),7);}
    }
    if(g.state==='over'&&old!=='over'){
        submit();sound(won()||g.reason==='FULL STACK!'?'boundary':'wicket');splash(contactX(),contactY(),24);
    }else if(g.state==='dock'&&old!=='dock'){sound('boundary');splash(contactX(),contactY(),16);}
    commonDraw();draw();
}
script.createEvent('TouchStartEvent').bind(function(e){
    var p=script.camera.screenSpaceToWorldSpace(e.getTouchPosition(),40);
    if(Math.abs(40*p.x-132)<24&&Math.abs(400-40*p.y-110)<24){
        muted=!muted;save('Mute',muted?1:0);
        if(muted)Object.keys(sounds).forEach(function(k){sounds[k].stop(false);});
    }else game.tap();
    commonDraw();draw();
});
script.createEvent('UpdateEvent').bind(function(){
    var v=script.camera.getOrthographicSize();
    if(v.x>0&&v.y>0){
        var k=Math.max(9.65/v.x,20/v.y);if(Math.abs(k-1)>.001)script.camera.size*=k;
    }
    update(Math.max(0,Math.min(.10,getDeltaTime())));
});


// The pastry counter
var bg=paint('Sugar sky',root,0,function(P,B,O,L){
    B(0,'58c6df',-700,-800,1400,2400);
    for(var i=0;i<8;i++)B(1+i,['60cce3','6cd3e8','7bdcec','8fe3ec','a5eced','b9f3ed','cefaeb','e4ffec'][i],-700,62+i*64,1400,65);
    for(var side=-1;side<=1;side+=2){
        for(i=0;i<4;i++){
            var x=side*(165+53*i),y=258+side*25-i*18;
            O(11,'e9fffa',x,y,38+i*9,32+i*7);
            B(11,'e9fffa',x-46,y+6,92,13,6);
            O(12,'c2f2eb',x+side*23,490,55,146-i*9);
            O(13,'69d5cf',x+side*14,551,47,131-i*11);
            B(13,'f9b290',x-6,395,13,194,6);
            O(14,ink,x,394,36,36);O(15,'ff6692',x,394,33,33);
            for(var j=0;j<42;j++){
                var a=j*.32,r=j*.71;
                L(16,paper,x+r*Math.cos(a),394+r*Math.sin(a),x+(r+.8)*Math.cos(a+.35),394+(r+.8)*Math.sin(a+.35),4);
            }
        }
    }
    B(17,'ffd8b4',-700,520,1400,200);
    for(i=-9;i<=9;i++)P(18,'ffb298',[i*50-12,520,i*50+12,520,i*92+22,655,i*92-22,655]);
    B(19,'ffe6c0',-700,650,1400,26);B(20,'9f4553',-700,675,1400,12);
    B(21,'ff7890',-700,687,1400,960);
    for(i=-12;i<12;i++){
        B(22,'ff97a7',i*61,687,30,960);
        O(23,'b64866',i*61,692,31,30);O(24,paper,i*61,685,31,29);
    }
    B(25,paper,-700,660,1400,26);
    for(i=-10;i<10;i++){
        var u=i*39;
        P(26,ink,[u-25,-60,u+25,-60,u+22,41,u-22,41]);
        O(26,ink,u,41,22,22);
        var c=i%2?'ff547c':'fff1d3';
        B(27,c,u-19.5,-68,39,110);O(27,c,u,41,19.5,18);
        B(28,i%2?'e53f67':'ffd9a5',u-19.5,26,39,8);
    }
    for(i=0;i<15;i++)star(P,29,paper,(i%2?1:-1)*(90+(i*43)%86),176+i*19,3+i%6);
});
place(bg,0,0);
var icing=[['ff4982','ff8aaf','bf3564'],['30cac5','94ffe8','188ca4'],['a062f5','e09aff','753cc3'],['944035','d97447','76293a'],['ed8726','ffdc56','cb5e24']];
function donut(index){
    var c=icing[index%5],o=node('Donut '+index);
    var base=paint('Frosting',o,60,function(P,B,O,L){
        O(0,ink,0,5,106,38);O(1,'c15b32',0,7,102,32);O(2,'ffac42',0,3,102,31);
        O(3,'ffda77',0,-1,101,29);
        for(var i=0;i<6;i++){
            var x=-76+i*30,y=17-9*Math.pow(x/86,2),h=(i*11+index*17)%13+6;
            B(4,c[2],x-7,y-12,14,15+h,7);B(5,c[0],x-6,y-12,12,12+h,6);
        }
        O(4,ink,0,-6,106,30);O(5,c[0],0,-6,102,27);O(6,c[1],0,-10,99,22);
        O(7,c[0],0,-7,97,21);
        arc(L,8,c[1],0,-9,89,17,3.29,4.44,4,14);
        for(i=0;i<30;i++){
            var a=i*pi/15,r=76+12*Math.sin(7*a+index);
            x=r*Math.cos(a);y=-6+(i%3+1)*1.55*Math.sin(a)+14*Math.sin(a);
            var b=i*2.7+index;
            L(9,[paper,'ffed56','62ffff','ffbad7','672951'][i%5],x-4*Math.cos(b),y-2*Math.sin(b),x+4*Math.cos(b),y+2*Math.sin(b),3.4);
        }
        O(10,paper,-84,-13,6,2.8);O(10,paper,-72,-17,2.5,1.8);
    });
    var hole=paint('Opening',o,72,function(P,B,O){
        O(0,c[2],0,0,47,13);O(1,'ffcb68',0,1,45,11);
        O(2,ink,0,2,42,9);O(3,'5c3144',0,4,37,6);
    });
    return {o:o,hole:hole,base:base};
}
var rings=[];
for(var i=0;i<5;i++)rings.push(donut(i));
// Steel point, knurled brass barrel, slim black stem and four folded flights.
var dart=paint('Steel tip dart',root,95,function(P,B,O,L){
    P(0,ink,[0,-10,4,22,-4,22]);P(1,'a3d7ec',[0,-7,1.8,22,-1.6,22]);
    P(2,ink,[-4,16,4,16,9,28,8,49,4,57,-4,57,-8,49,-9,28]);
    P(3,'ad531c',[-3,19,3,19,6,28,6,48,3,54,-3,54,-6,48,-6,28]);
    B(4,'ffc533',-5,24,8,26,3);B(5,'fffaac',-4,24,3,24,1);
    for(var i=0;i<5;i++)B(6,ink,-7,29+i*4,14,1.8);
    B(2,ink,-3.6,52,7.2,41,2);B(3,'6e8da9',-2,54,2,30,1);
    B(4,'ffd24c',-3.6,62,7.2,3);
    for(var s=-1;s<=1;s+=2){
        P(6,ink,[0,67,22*s,87,25*s,108,0,99]);
        P(7,s<0?'f22156':'b01652',[s*2,73,s*19,89,s*21,103,s*2,96]);
        P(8,s<0?'ff7795':'fa3c69',[s*3,75,s*19,89,s*20,94,s*3,85]);
        L(9,paper,s*6,87,s*17,94,2);
    }
    P(10,ink,[0,68,6,92,0,112,-6,92]);
    P(11,'ff4561',[0,76,3,92,0,106,-3,92]);L(12,paper,-1,86,-1,98,1.7);
});

// Twin pieces of the same board slide apart. Their inside edges agree with
// the half-width used by the collision check in Rules.js.
function boardHalf(side){
    return paint('Maple plank',root,78,function(P,B,O,L){
        function rect(z,c,x,y,w,h,r){B(z,c,side===1?x:-x-w,y,w,h,r);}
        rect(0,ink,0,-18,258,40,6);
        rect(1,'823c30',3,-15,252,34,4);
        rect(2,'b05a33',3,-12,252,27,3);
        rect(3,'df883e',3,-14,252,25,3);
        rect(4,'f6ac56',3,-14,252,18,3);
        rect(5,'ffdc87',5,-15,248,5,2);
        rect(6,'faaa52',5,9,248,2,1);
        for(var i=0;i<7;i++){
            var x=side*(27+35*i),y=-6+i*4%13;
            L(7,i%2?'c86a36':'de843e',x,y,x+side*18,y-1,2);
            L(7,'ffcf74',x+side*6,y+4,x+side*29,y+3,1.6);
        }
        for(i=0;i<2;i++){
            x=side*(60+i*104);y=i?3:-1;
            O(8,'cc6d34',x,y,14,5);O(9,'f8ac52',x,y,11,3.5);
            O(10,'b75c34',x,y,6,2);
        }
        rect(10,'99462e',5,-11,4,22,2);
        rect(11,'ffdb86',4,-12,2,24,1);
        for(i=0;i<2;i++){
            x=side*(18+104*i);
            O(11,ink,x,0,6,6);O(12,'778699',x,0,4.5,4.5);O(13,'d6fcfc',x-1,-1,3,3);
            L(14,'50556b',x-2,1.5,x+2,-1.5,1.6);
        }
    });
}
var boards=[boardHalf(-1),boardHalf(1)];
var hinge=paint('Launch pivot',root,50,function(P,B,O,L){
    arc(L,0,'a8554c',0,0,65,65,-2.24,-.90,5,32);
    arc(L,1,paper,0,0,65,65,-2.24,-.90,2,32);
    for(var i=-4;i<=4;i++){
        var a=i*.16;
        L(2,ink,Math.sin(a)*61,-Math.cos(a)*61,Math.sin(a)*69,-Math.cos(a)*69,2);
    }
    O(0,ink,0,0,13,13);O(1,'ffd340',0,0,9,9);
});
place(hinge,0,Rules.pivot);
var guide=paint('Dotted sight',root,89,function(P,B,O){
    for(var i=0;i<5;i++){
        O(0,ink,0,-i*10,2.5,2.5);O(1,'fffada',0,-i*10,1.2,1.2);
    }
});
var mark=paint('Projected tip',root,90,function(P,B,O,L){
    O(0,ink,0,0,5,5);O(1,'ffdc52',0,0,3,3);
});

var sparks=[];
for(var si=0;si<2;si++)sparks.push(paint('Perfect marker',root,93,function(P,B,O,L){
    var edge=si===0?-252:-14;
    B(0,'ffd129',edge,-17,238,4,2);
    B(0,'ffca23',edge,12,238,4,2);
    O(0,ink,0,0,10,10);O(1,'ffce27',0,0,8,8);star(P,2,paper,0,0,6);
}));
var logo=title('DONUT DART',42,161);
var info=node('Readout');
label('hint',info,0,0,16,ink,'',211);
var tag=paint('Callout',root,206,function(P,B){B(0,ink,-128,-16,256,32,16);});
label('tag',tag,0,0,16,paper,'',209);
place(tag,0,214);
function contactX(){return game.blocked?game.gateX:game.error;}
function contactY(){return game.blocked?Rules.plank:418;}
function won(){return game.score===1000;}
function draw(){
    var g=game,aim=g.state==='aim',over=g.state==='over',q=g.progress;
    // Compress the scrolling distance at high streaks to avoid flickering.
    // Every individual donut still has its own hit test and point.
    var travel=q<=14?q:q<990?14+222*(Math.sqrt(q)-Math.sqrt(14))/(Math.sqrt(990)-Math.sqrt(14)):236+q-990;
    var zoom=Rules.size(g.score),first=Math.floor(travel);
    if(over&&!won()&&!g.blocked&&g.reason!=='FULL STACK!')travel=first=Math.ceil(travel);
    logo.enabled=aim;scorePanel.enabled=!aim;info.enabled=aim;
    place(info,0,207);
    say('hint',g.gold?'Gold! Aim dead center for 1,000':'Gold opens once every 6 swings');
    if(aim||g.blocked)place(cue,0,599+2*Math.sin(clock*3));
    say('action',aim?(g.gold?'GOLD   /   TAP TO FIRE':'TAP TO FIRE'):won()?'PLAY AGAIN':'TAP TO RESET');
    say('score',g.score+' / 1000');
    tag.enabled=!aim;
    say('tag',over?g.reason:g.score>=990?'FINAL TEN':g.score>=100?'SUGAR RUSH!':'ON TARGET');
    var stuck=g.blocked,ang=g.angle,launch=aim||stuck||(!over&&!g.cleared);
    var advance=launch?0:over?1:smooth((g.t-Rules.gateTime)/.27);
    var rise=68*advance;
    var bump=stuck?Math.sin(g.t*58)*Math.max(0,1-4*g.t)*4:0;
    var boardY=Rules.plank+advance*450+bump;
    for(var side=0;side<2;side++){
        sparks[side].enabled=g.gold&&boardY<835;
        place(sparks[side],(side?1:-1)*(g.gap+18),boardY);
        boards[side].enabled=boardY<835;
        place(boards[side],(side?1:-1)*g.gap,boardY);
    }
    guide.enabled=mark.enabled=hinge.enabled=aim;
    var scale=.78,tipY=Rules.pivot-106*scale*Math.cos(ang);
    var guideY=tipY-8,guideX=Rules.project(ang,guideY);
    place(guide,guideX,guideY,1,ang,(guideY-Rules.plank)/(50*Math.cos(ang)));
    place(mark,Rules.project(ang,Rules.plank),Rules.plank);
    if(!aim){
        if(launch)tipY=mix(tipY,Rules.plank,stuck?1:clamp(g.t/Rules.gateTime));
        else tipY=mix(Rules.plank,Rules.face,over?1:clamp((g.t-Rules.gateTime)/(.34-Rules.gateTime)));
    }
    var tipX=Rules.project(ang,tipY);
    if(stuck){
        tipY+=bump;ang+=Math.sin(g.t*46)*Math.max(0,1-g.t*3)*.10;
    }else if(!launch){
        tipY+=rise;scale=mix(scale,.40+.38*zoom,advance);
        if(over&&!won()&&g.reason!=='FULL STACK!'){tipY+=Math.min(76,490*g.t*g.t);tipX+=(tipX>0?1:-1)*g.t*45;ang+=g.t*3;}
    }
    place(dart,tipX-10*scale*Math.sin(ang),tipY+10*scale*Math.cos(ang),scale,ang);

    for(var i=0;i<rings.length;i++){
        var ring=rings[i],n=first+(i-first%5+5)%5;
        if(over&&!won()&&!g.blocked&&n===first+4)n-=5;
        var above=n+1-Math.max(1,travel);
        var y=350+rise-above*mix(70,42+zoom*39,advance);
        var index=Math.max(0,g.score+(n-first));
        var size=Rules.size(index)*Math.pow(.82,Math.max(0,above));
        if(!launch&&y<272)size*=clamp((y-235)/37);
        ring.o.enabled=index<1000&&y>231&&size>.04&&above>=-.001;
        if(ring.o.enabled){
            place(ring.o,0,y,size);
            pose(ring.hole,0,-6,Rules.radius(index)/42/Rules.size(index),0,1);
        }
    }
    if(won()||g.reason==='FULL STACK!'){
        rings[0].o.enabled=true;place(rings[0].o,0,356,1.4);pose(rings[0].hole,0,-6,1,0,1);
        place(dart,0,348+Math.sin(clock*6)*6,1.34);
    }
}
update(0);
