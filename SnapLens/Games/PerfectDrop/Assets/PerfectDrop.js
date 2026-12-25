//@component
//@input Asset.Material material
//@input Component.Camera camera
//@input Asset.Font font
//@input Asset.AudioTrackAsset biteSound
//@input Component.ScriptComponent leaderboardInfo
var Rules=require("./CandyGame");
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
var game=new Rules.CandyGame(),storage=null,savedBest=0,clock=0;
try{
    storage=global.persistentStorageSystem.store;
    if(storage.has('perfectDropCandyBest'))game.best=Math.max(0,storage.getInt('perfectDropCandyBest'));
    savedBest=game.best;
}catch(e){storage=null;}
var dark='493756',pink='f06f98',cream='fff8ee',teal='48baa8';
var backdrop=paint('Candy shop',root,0,function(P,B,E,L){
    B(0,'f8e9df',-1000,-1200,2000,2400);
    B(1,'fff8ee',-190,105,380,593,25);
    for(var i=0;i<11;i++){
        var x=-195+i*39;
        B(2,i%2?'ffdce4':'f7a6bc',x,168,39,28);
        E(2,i%2?'ffdce4':'f7a6bc',x+19.5,196,19.5,12);
    }
    B(3,'b58ca2',-198,157,396,13,6);
    B(4,'f4dce1',-185,690,370,7,3);
    for(i=0;i<12;i++){
        var y=230+(i*71)%365,x2=-173+(i*97)%346;
        E(2,i%2?'f5ddd9':'e5eee1',x2,y,3,3);
    }
    B(3,'eed1bc',-240,709,480,250);
    for(i=0;i<11;i++)L(4,'e5c3b1',-230+i*46,710,-230+i*46,1000,2);
    B(5,'dfb8a8',-240,707,480,6);
});
place(backdrop,0,0);
var hud=paint('Scoreboard',root,20,function(P,B,E,L){
    B(0,'493756',-177,76,354,69,20);B(1,'60486e',-169,81,338,2,1);
    L(2,'80698a',0,88,0,132,1);
});
place(hud,0,0);
label('brand',hud,0,49,24,dark,'CANDY CATCH',40);
label('scoreCaption',hud,-85,95,11,'f7cfdd','CANDIES',40);
label('score',hud,-85,120,27,'ffffff','0',40);
label('livesCaption',hud,85,95,10,'f7cfdd','LIVES',40);
var hearts=[];
for(var h=0;h<3;h++){
    var heart=paint('Life '+(h+1),hud,42,function(P,B,E,L){
        E(0,pink,-4,-3,5,5);E(0,pink,4,-3,5,5);P(0,pink,[-9,-2,9,-2,0,10]);
    });pose(heart,62+h*23,119);hearts.push(heart);
}
var basket=paint('Candy eater',root,160,function(P,B,E,L){
 E(0,'e1c6b9',0,75,46,8);B(1,'54c5b5',-34,28,68,49,18);
 E(2,'e6a47c',-34,-6,8,12);E(2,'e6a47c',34,-6,8,12);
 E(3,'f3bd96',0,-9,35,42);E(4,'493756',0,-39,34,20);
 B(5,'493756',-34,-38,10,27,5);B(5,'493756',24,-38,10,27,5);
 E(6,'493756',-12,-14,3,4);E(6,'493756',12,-14,3,4);
 E(6,'f18c97',-24,2,7,4);E(6,'f18c97',24,2,7,4);
});
var mouth=paint('Biting mouth',basket,170,function(P,B,E,L){
 E(0,'493756',0,0,16,12);E(1,'f17d96',0,6,9,4);B(2,'ffffff',-11,-10,22,5,2);
});pose(mouth,0,0);
var bite=root.createComponent('Component.AudioComponent');
bite.audioTrack=script.biteSound;bite.volume=.65;bite.enabled=true;
var biteWarningShown=false;
function playBite(){
    // A runtime-created player may not be ready while the Lens is enabling.
    // Never stop a player before its first playback, or let audio halt scoring.
    if(!script.biteSound||root.isEnabledInHierarchy===false)return;
    try{
        bite.enabled=true;
        if(bite.isEnabledInHierarchy===false)return;
        if(bite.isPlaying())bite.stop(false);
        bite.play(1);
    }catch(e){
        if(!biteWarningShown){print('Candy Catch bite audio unavailable: '+String(e));biteWarningShown=true;}
    }
}
var previousScore=0,chew=0;
var palette=['f06f98','54c5b5','ad8bdd','efba54'];
function candyVisual(parent,index,type,order){
    return paint('Candy '+index+' '+type,parent,order,function(P,B,E,L){
        var c=palette[type];
        P(0,c,[-16,-6,-30,-14,-27,0,-30,14,-16,7]);
        P(0,c,[16,-6,30,-14,27,0,30,14,16,7]);
        B(1,'fff8ee',-19,-16,38,32,13);B(2,c,-17,-14,34,28,12);
        L(3,'fff8ee',-8,-10,5,10,4);L(3,'fff8ee',3,-10,13,5,3);
        E(4,'ffffff',-9,-8,3,2);
    });
}
var candyPool=[];
for(var n=0;n<8;n++){
    var candyRoot=node('Falling candy '+n),variants=[];
    for(var k=0;k<4;k++)variants.push(candyVisual(candyRoot,n,k,90+n*6));
    candyPool.push({root:candyRoot,variants:variants});
}
var notice=node('Catch feedback');place(notice,0,555);
label('notice',notice,0,0,23,teal,'',230);
var footer=node('Instructions');place(footer,0,755);
label('hint',footer,0,0,17,dark,'DRAG LEFT & RIGHT',240);
label('best',footer,0,25,12,'886f83','BEST 0',240);
var modal=paint('Welcome and results',root,260,function(P,B,E,L){
    B(0,'e9d4d4',-171,276,342,229,27);
    B(1,'ffffff',-171,269,342,229,27);
    B(2,'fce6ee',-162,278,324,211,21);
    B(3,'d65783',-135,425,270,53,18);
    B(4,'f06f98',-135,420,270,53,18);
});place(modal,0,0);
label('modalTitle',modal,0,306,32,dark,'CANDY CATCH',280);
label('modalLine1',modal,0,353,18,dark,'Move to munch the candy',280);
label('modalLine2',modal,0,384,15,'886f83','',280);
label('button',modal,0,446,22,'ffffff',"LET'S PLAY",280);
var decor=[];
for(var d=0;d<3;d++){var item=candyVisual(root,'display',d,80);decor.push(item);}

// Snapchat owns the game action bar. Use the same startup component as Mango Mania.
var leaderboard=script.leaderboardInfo,submittedMatch=-1;
function inSnapchat(){
    var device=global.deviceInfoSystem;
    return device&&!device.isEditor()&&!device.isCameraKit();
}
if(leaderboard){
    script.createEvent('OnStartEvent').bind(function(){
        if(!inSnapchat())return;
        leaderboard.getLeaderboard().then(function(board){
            print('Candy Catch leaderboard initialized: '+board.name);
        }).catch(function(error){print('Candy Catch leaderboard initialization failed: '+String(error));});
    });
}else if(inSnapchat())print('Candy Catch: missing LeaderboardInfo component');
function submitResult(){
    if(submittedMatch===game.matchId)return;
    submittedMatch=game.matchId;
    if(!leaderboard||!inSnapchat())return;
    function failed(error){print('Candy Catch score submission failed: '+String(error));}
    try{
        leaderboard.submitScoreAsync(game.score).then(function(){
            print('Candy Catch score submitted.');
        }).catch(failed);
    }catch(error){failed(error);}
}
function updateVisuals(){
    if(game.phase==='over'){cancelInput();submitResult();}
    var playing=game.phase==='playing';modal.enabled=!playing;notice.enabled=playing&&game.noticeTime>0;
    place(basket,game.basketX,610,1);
    var caught=game.score>previousScore;previousScore=game.score;
    if(caught){chew=.32;playBite();}
    pose(mouth,0,0,1,0,chew>0?.3+.7*Math.abs(Math.cos(chew*30)):1);
    say('score',String(game.score));
    say('best','BEST '+game.best);say('notice',game.notice);
    texts.notice.textFill.color=color(game.notice==='MISSED!'?pink:teal);
    for(var i=0;i<3;i++)hearts[i].enabled=i<game.lives;
    for(i=0;i<candyPool.length;i++){
        var pooled=candyPool[i],c=game.candies[i];pooled.root.enabled=playing&&!!c;
        if(c){place(pooled.root,c.x,c.y,1,c.angle+Math.sin(clock*2+c.id)*.1);for(var j=0;j<4;j++)pooled.variants[j].enabled=j===c.type;}
    }
    for(i=0;i<decor.length;i++){decor[i].enabled=!playing;place(decor[i],-100+i*100,225,1,Math.sin(clock+i)*.16);}
    if(game.phase==='over'){
        say('modalTitle','SWEET RUN!');say('modalLine1',game.score+' CANDIES COLLECTED');
        say('modalLine2','BEST '+game.best);say('button','PLAY AGAIN');
    }else{
        say('modalTitle','CANDY CATCH');say('modalLine1','Move to munch the candy');
        say('modalLine2','BEST '+game.best);say('button',"LET'S PLAY");
    }
    if(storage&&game.best>savedBest){try{storage.putInt('perfectDropCandyBest',game.best);savedBest=game.best;}catch(e){storage=null;}}
}
var activeTouch=null;
function screenPoint(e){var p=script.camera.screenSpaceToWorldSpace(e.getTouchPosition(),40);return {x:p.x*40,y:400-p.y*40};}
function touchId(e){return e.getTouchId?e.getTouchId():0;}
function down(e){
    if(activeTouch!==null&&game.phase==='playing')return;
    var p=screenPoint(e);
    if(game.phase!=='playing'){
        if(Math.abs(p.x)<=150&&p.y>=410&&p.y<=485){
            game.start();updateVisuals();
        }
        return;
    }
    activeTouch=touchId(e);game.move(p.x);updateVisuals();
}
function move(e){if(activeTouch===touchId(e)){game.move(screenPoint(e).x);updateVisuals();}}
function up(e){if(activeTouch===touchId(e)){game.move(screenPoint(e).x);activeTouch=null;updateVisuals();}}
function cancelInput(){activeTouch=null;}
script.createEvent('TouchStartEvent').bind(down);
script.createEvent('TouchMoveEvent').bind(move);
script.createEvent('TouchEndEvent').bind(up);
script.createEvent('OnDisableEvent').bind(cancelInput);
script.createEvent('UpdateEvent').bind(function(){
    var view=script.camera.getOrthographicSize();
    if(view.x>0&&view.y>0){var fit=Math.max(10/view.x,20/view.y);if(Math.abs(fit-1)>.001)script.camera.size*=fit;}
    var dt=Math.max(0,Math.min(getDeltaTime(),.08));clock+=dt;chew=Math.max(0,chew-dt);game.tick(dt);updateVisuals();
});
updateVisuals();
