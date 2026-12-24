//@component
//@input Asset.Material material
//@input Component.Camera camera
//@input Asset.Font font
//@input Asset.AudioTrackAsset biteSound
//@input Asset.LeaderboardModule leaderboardModule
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
    B(0,'e9d4d4',-171,276,342,259,27);
    B(1,'ffffff',-171,269,342,259,27);
    B(2,'fce6ee',-162,278,324,241,21);
    B(3,'d65783',-135,455,270,53,18);
    B(4,'f06f98',-135,450,270,53,18);
});place(modal,0,0);
label('modalTitle',modal,0,306,32,dark,'CANDY CATCH',280);
label('modalLine1',modal,0,353,18,dark,'Move to munch the candy',280);
label('modalLine2',modal,0,384,15,'886f83','',280);
label('modalLine3',modal,0,411,15,'886f83','',280);
label('button',modal,0,476,22,'ffffff',"LET'S PLAY",280);
var decor=[];
for(var d=0;d<3;d++){var item=candyVisual(root,'display',d,80);decor.push(item);}

var boardOpen=false;
var trophy=paint('Leaderboard button',root,250,function(P,B,E,L){B(0,'493756',-87,-19,174,38,14);});place(trophy,0,723);label('trophy',trophy,0,0,14,'ffffff','LEADERBOARD',255);
var boardPanel=paint('Leaderboard status',root,400,function(P,B,E,L){B(0,'fff8ee',-185,270,370,280,20);});place(boardPanel,0,0);
label('offlineBoard',boardPanel,0,310,19,dark,'',410);label('boardDetail',boardPanel,0,350,13,dark,'',410);
label('boardInfo',boardPanel,0,395,13,dark,'',410);label('boardBest',boardPanel,0,480,16,pink,'',410);
label('boardClose',boardPanel,0,520,13,dark,'TAP TO CLOSE',410);label('resultUpload',modal,0,425,10,dark,'',285);
function isSnapchat(){return global.deviceInfoSystem&&!global.deviceInfoSystem.isEditor()&&!global.deviceInfoSystem.isCameraKit();}
var submittedMatch=-1,nativeBoard=script.leaderboardModule,lastScore=null;
var scoreState='none',scoreError='',scoreToken=0,scoreSince=0;
var boardState='idle',boardError='',boardToken=0,boardSince=0,pendingOpen=false;
function boardFailure(message){
    boardState='error';boardError=String(message||'Snapchat could not open the leaderboard.');pendingOpen=false;
    print('Candy Catch leaderboard: '+boardError);
}
function requestNativeBoard(){
    if(!boardOpen)return;
    if(!nativeBoard||typeof nativeBoard.show!=='function'){boardFailure('Update Snapchat; native leaderboard API unavailable.');return;}
    boardState='opening';boardSince=clock;var token=++boardToken;
    try{nativeBoard.show(function(){
        if(token!==boardToken||!boardOpen)return;
        boardState='shown';pendingOpen=false;
        print('Candy Catch: Snapchat leaderboard opened.');
    },function(message){if(token===boardToken&&boardOpen)boardFailure(message);});}
    catch(e){if(token===boardToken)boardFailure(e.message||e);}
}
function sendNativeScore(score){
    if(!isSnapchat())return;
    lastScore=score;scoreState='pending';scoreSince=clock;scoreError='';var token=++scoreToken;
    function failed(message){
        if(token!==scoreToken)return;
        scoreState='error';scoreError=String(message||'Score submission failed.');
        print('Candy Catch score not submitted: '+scoreError);
        if(boardOpen)boardFailure(scoreError);
    }
    if(!nativeBoard||typeof nativeBoard.submitScore!=='function'){failed('Update Snapchat; native score API unavailable.');return;}
    try{nativeBoard.submitScore(score,function(){
        if(token!==scoreToken)return;
        scoreState='saved';print('Candy Catch: Snapchat accepted score '+score+'.');
        if(boardOpen&&pendingOpen)requestNativeBoard();
    },failed);}catch(e){failed(e.message||e);}
}
function submitResult(){
    if(submittedMatch===game.matchId)return;submittedMatch=game.matchId;
    try{if(storage)storage.putInt('perfectDropCandyBest',game.best);}catch(e){}
    if(!isSnapchat())return;
    sendNativeScore(game.score);
}
function openBoard(){
    cancelInput();boardOpen=true;game.paused=true;activeTouch=null;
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

function updateVisuals(){
    boardPanel.enabled=boardOpen;texts.resultUpload.getSceneObject().enabled=game.phase==='over';updateLeaderboardStatus();if(game.phase==='over')submitResult();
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
        say('modalLine2','BEST '+game.best);say('modalLine3','Three misses. Try for more!');say('button','PLAY AGAIN');
    }else{
        say('modalTitle','CANDY CATCH');say('modalLine1','Move to munch the candy');
        say('modalLine2','');say('modalLine3','');say('button',"LET'S PLAY");
    }
    if(storage&&game.best>savedBest){try{storage.putInt('perfectDropCandyBest',game.best);savedBest=game.best;}catch(e){storage=null;}}
}
var activeTouch=null;
function screenPoint(e){var p=script.camera.screenSpaceToWorldSpace(e.getTouchPosition(),40);return {x:p.x*40,y:400-p.y*40};}
function touchId(e){return e.getTouchId?e.getTouchId():0;}
function down(e){
    if(activeTouch!==null)return;
    var p=screenPoint(e);
    if(boardOpen){if(boardState==='error'&&Math.abs(p.y-480)<25)openBoard();else closeBoard();updateVisuals();return;}
    if(Math.abs(p.x)<90&&Math.abs(p.y-723)<23){openBoard();updateVisuals();return;}
    if(game.phase!=='playing'){
        if(Math.abs(p.x)<=150&&p.y>=440&&p.y<=515){game.start();updateVisuals();}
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
    var dt=Math.max(0,Math.min(getDeltaTime(),.08));clock+=dt;chew=Math.max(0,chew-dt);if(!boardOpen)game.tick(dt);updateVisuals();
});
updateVisuals();
