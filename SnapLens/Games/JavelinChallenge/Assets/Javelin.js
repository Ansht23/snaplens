//@component
//@input Asset.Material material
//@input Component.Camera camera
//@input Asset.Font font
//@input Asset.AudioTrackAsset launch
//@input Asset.AudioTrackAsset lock
//@input Asset.AudioTrackAsset impact
//@input Asset.AudioTrackAsset record
//@input Asset.LeaderboardModule leaderboardModule
//@input Asset.RemoteServiceModule lensPlus
//@input int editorMode = 0 {"widget":"combobox","values":[{"label":"Free, accept upgrade","value":0},{"label":"Free, decline upgrade","value":1},{"label":"Already eligible","value":2}]}
var Game=require('./Game').Game, draw=require('./Draw').draw;
var root=script.getSceneObject(),editor=global.deviceInfoSystem.isEditor();
var store=global.persistentStorageSystem.store, local={}, sounds={}, pending=null;
global.touchSystem.touchBlocking=true;
function read(k){
    try{if(!editor)return store.getInt('jav1_'+k);}
    catch(e){print('Local read: '+e);}
    return local[k]||0;
}
function write(k,v){
    local[k]=v;
    try{if(!editor)store.putInt('jav1_'+k,v);}
    catch(e){print('Local write: '+e);}
}
function sound(k){
    try{
        if(!sounds[k]){
            var player=root.createComponent('Component.AudioComponent');
            player.audioTrack=script[k];player.volume=.65;sounds[k]=player;
        }
        sounds[k].play(1);
    }catch(e){print('Sound: '+e);}
}
function request(offer,done){
    if(editor){pending={time:.45,done:done,ok:script.editorMode===2||(offer&&script.editorMode===0)};return;}
    var once=false;
    function complete(ok,reason){
        if(once)return;
        once=true;pending=null;done(ok,reason);
    }
    pending={time:offer?90:7,done:complete,ok:false,reason:'Connection timed out. Tap to retry.'};
    try{
        var req=RemoteApiRequest.create();
        req.endpoint=offer?'show_exclusive_lens_upsell':'is_user_eligible_for_exclusive_lens';
        script.lensPlus.performApiRequest(req,function(r){
            if(once)return;
            if(r.statusCode!==1){
                var reason=r.metadata&&r.metadata.error;
                print('Lens+ status '+r.statusCode+' '+reason);
                complete(false,reason==='user_ineligible'?'Upgrade unavailable on this account':'Try again in a moment');
                return;
            }
            try{
                var body=JSON.parse(r.body);
                complete(offer?body.subscribed===true:body.eligible===true);
            }catch(e){complete(false,'Try again in a moment');}
        });
    }catch(e){print('Lens+ '+e);complete(false,'Try again in a moment');}
}
// Native panel handles friends and privacy. Never request full user records.
var synced=0, submitting=0;
function submitBest(cm){
    if(editor||!cm||cm<=synced||cm<=submitting)return;
    submitting=cm;
    function failed(message){
        if(submitting===cm)submitting=0;
        print('Leaderboard: '+message);
    }
    try{
        script.leaderboardModule.submitScore(cm,function(){
            synced=Math.max(cm,synced);
            if(submitting===cm)submitting=0;
        },failed);
    }catch(e){failed(e);}
}
function showBoard(g){
    if(editor){g.boardNote='Rankings open in Snapchat';return;}
    function failed(message){g.boardNote='Rankings unavailable. Try again.';print('Leaderboard: '+message);}
    try{
        submitBest(g.best);
        script.leaderboardModule.show(function(){g.boardNote='';},failed);
    }catch(e){failed(e);}
}
var game=new Game({now:function(){return new Date();},read:read,write:write,sound:sound,submit:submitBest,board:showBoard,
    offer:function(done){request(true,done);}});
script.createEvent('OnStartEvent').bind(function(){
    game.busy=game.phase==='locked';
    request(false,function(ok){game.busy=false;game.access(ok);});

});
function color(c){
    var n=parseInt(c,16);
    return new vec4((n>>16)/255,((n>>8)&255)/255,(n&255)/255,1);
}
function node(name){var obj=global.scene.createSceneObject(name);obj.setParent(root);return obj;}
var batches={},labels={},depth=0,frame=0;
function batch(c){
    var b=new MeshBuilder([{name:'position',components:3},{name:'normal',components:3},{name:'texture0',components:2}]);
    b.topology=MeshTopology.Triangles;b.indexType=MeshIndexType.UInt16;
    var m=script.material.clone();m.mainPass.baseColor=color(c);m.mainPass.twoSided=true;
    var v=node('Ink '+c).createComponent('Component.RenderMeshVisual');
    v.mainMaterial=m;v.renderOrder=1;
    return {b:b,v:v,verts:[],ids:[],linked:false};
}
function polygon(c,p){
    var a=batches[c]||(batches[c]=batch(c)),offset=a.verts.length/8;
    depth+=.02;
    for(var i=0;i<p.length;i+=2){
        a.verts.push(p[i]/40,(400-p[i+1])/40,depth,0,0,1,.5,.5);
        if(i>=4)a.ids.push(offset,offset+i/2,offset+i/2-1);
    }
}
function label(key,value,x,y,size,c){
    var a=labels[key];
    if(!a){
        var o=node(key),t=o.createComponent('Component.Text');
        t.font=script.font;t.weight=700;t.horizontalAlignment=HorizontalAlignment.Center;
        t.verticalAlignment=VerticalAlignment.Center;t.layoutRect=Rect.create(-5,5,-1.5,1.5);
        t.depthTest=false;t.renderOrder=340;
        a=labels[key]={o:o,t:t};
    }
    a.frame=frame;a.o.enabled=true;
    if(a.value!==value){a.value=value;a.t.text=value;}
    if(a.size!==size){a.size=size;a.t.size=size*43.886/40;}
    if(a.c!==c){a.c=c;a.t.textFill.color=color(c);}
    a.o.getTransform().setLocalPosition(new vec3(x/40,(400-y)/40,14));
}
function render(){
    depth=0;frame++;
    if(editor&&frame===60)print('Javelin ready. Lens+ module linked: '+!!script.lensPlus+' | Leaderboard linked: '+!!script.leaderboardModule);
    draw(game,polygon,label);
    Object.keys(labels).forEach(function(k){if(labels[k].frame!==frame)labels[k].o.enabled=false;});
    Object.keys(batches).forEach(function(k){
        var a=batches[k],b=a.b;
        a.v.enabled=a.ids.length>0;
        if(!a.ids.length)return;
        if(a.linked){b.eraseIndices(0,b.getIndicesCount());b.eraseVertices(0,b.getVerticesCount());}
        b.appendVerticesInterleaved(a.verts);b.appendIndices(a.ids);b.updateMesh();
        if(!a.linked){a.v.mesh=b.getMesh();a.linked=true;}
        a.verts.length=0;a.ids.length=0;
    });
}
script.createEvent('TouchStartEvent').bind(function(e){
    var p=script.camera.screenSpaceToWorldSpace(e.getTouchPosition(),40);
    game.touch(p.x*40,400-p.y*40);
});
var refresh=0,last='';
script.createEvent('UpdateEvent').bind(function(){
    var view=script.camera.getOrthographicSize();
    if(view.x>0&&view.y>0){var fit=Math.max(10/view.x,20/view.y);if(Math.abs(fit-1)>.001)script.camera.size*=fit;}
    var dt=getDeltaTime();
    if(pending&&(pending.time-=dt)<=0){var job=pending;pending=null;job.done(job.ok,job.reason);}
    refresh-=dt;if(refresh<=0){game.refresh();refresh=.5;}
    game.tick(Math.min(.08,dt));
    var key=[game.phase,game.seconds,game.busy,game.plus,game.notice,game.boardNote].join();
    if(key!==last||(game.phase!=='result'&&game.phase!=='locked'))render();
    last=key;
});
