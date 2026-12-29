//@input Asset.Texture bestGap
//@input Asset.Texture tiedBest
//@input Asset.Texture personalBest
//@input Asset.Texture unavailable
//@input Asset.Texture zeroRun
//@input Asset.Texture retryPost
//@input Asset.Texture sending
//@input Asset.Texture sent
//@input Asset.Texture postNow
//@input Asset.Texture ink9
//@input Asset.Texture ink8
//@input Asset.Texture ink7
//@input Asset.Texture ink6
//@input Asset.Texture ink5
//@input Asset.Texture ink4
//@input Asset.Texture ink3
//@input Asset.Texture ink2
//@input Asset.Texture ink1
//@input Asset.Texture ink0
//@input Asset.Texture results
//@input Asset.LeaderboardModule leaderboard
//@input Asset.AudioTrackAsset buzz
//@input Asset.AudioTrackAsset snip
//@input Asset.Texture publishScore
//@input Asset.Texture waiting
//@input Asset.Texture offline
//@input Asset.Texture closeCard
//@input Asset.Texture sendHint
//@input Asset.Texture beat
//@input Asset.Texture duel
//@input Asset.Texture ranking
//@input Asset.Texture again
//@input Asset.Texture badTape
//@input Asset.Texture bandit
//@input Asset.Texture best
//@input Asset.Texture blade
//@input Asset.Texture bonus
//@input Asset.Texture car
//@input Asset.Texture dark
//@input Asset.Texture duck
//@input Asset.Texture full
//@input Asset.Texture gem
//@input Asset.Texture green
//@input Asset.Texture heart
//@input Asset.Texture help
//@input Asset.Texture lost
//@input Asset.Texture n0
//@input Asset.Texture n1
//@input Asset.Texture n2
//@input Asset.Texture n3
//@input Asset.Texture n4
//@input Asset.Texture n5
//@input Asset.Texture n6
//@input Asset.Texture n7
//@input Asset.Texture n8
//@input Asset.Texture n9
//@input Asset.Texture nice
//@input Asset.Texture oops
//@input Asset.Texture pad
//@input Asset.Texture parcel
//@input Asset.Texture pauseBtn
//@input Asset.Texture paused
//@input Asset.Texture play
//@input Asset.Texture red
//@input Asset.Texture resume
//@input Asset.Texture safeTape
//@input Asset.Texture seam
//@input Asset.Texture shop
//@input Asset.Texture stolen
//@input Asset.Texture teddy
//@input Asset.Texture ten
//@input Asset.Texture title
//@input Asset.Texture twenty
//@input Asset.Material spriteMat

// All coordinates use fractions of the full portrait screen, measured from top left.
var root=script.getSceneObject(), order=0, materials={};
function sprite(key){
    var obj=global.scene.createSceneObject(key+' '+order);
    obj.setParent(root);
    var st=obj.createComponent('Component.ScreenTransform');
    var img=obj.createComponent('Component.Image');
    img.setRenderOrder(order++);
    img.stretchMode=StretchMode.Stretch;
    var current='';
    function use(k){
        if(current===k)return;
        if(!materials[k]){
            var mat=script.spriteMat.clone();
            mat.mainPass.baseTex=script[k];
            materials[k]=mat;
        }
        img.mainMaterial=materials[k];current=k;
    }
    function at(x,y,w,h){
        st.anchors=Rect.create(2*x-1-w,2*x-1+w,1-2*y-h,1-2*y+h);
        obj.enabled=true;
    }
    use(key);obj.enabled=false;
    return {at:at,use:use,hide:function(){obj.enabled=false;}};
}
function make(n,key){var a=[];for(var i=0;i<n;i++)a.push(sprite(key));return a;}
function digits(group,num,x,y,w){
    var s=String(num).slice(-group.length);
    for(var j=0;j<group.length;j++){
        if(j<s.length){group[j].use('n'+s[j]);group[j].at(x+(j-(s.length-1)/2)*w*.86,y,w,w*.67);}
        else group[j].hide();
    }
}
sprite('shop').at(.5,.5,1,1);
var title=sprite('title'),bandit=sprite('bandit'),box=sprite('parcel'),tapes=make(5,'safeTape'),thief=sprite('bandit');
var track=sprite('dark'),bar=sprite('green'),prizes=make(6,'duck'),knife=sprite('blade'),pop=sprite('ten');
var hearts=make(3,'heart'),scoreDigits=make(7,'n0'),bestDigits=make(7,'n0'),pause=sprite('pauseBtn');
var note=sprite('help'),button=sprite('play');
var ranks=sprite('ranking'),challenge=sprite('duel'),statusLine=sprite('waiting');
var banner=sprite('beat'),resultDigits=make(7,'n0'),hint=sprite('sendHint'),back=sprite('closeCard');
var requestId=0,pending=0,posted=-1,returnTo='over',capturing=false;
var panel=sprite('results'),summary=sprite('bestGap'),submission=sprite('postNow');
var numbers=make(36,'ink0'),cursor=0,perfect=0,clean=0,runBest=0,precise=true,postState='postNow';
function numberRow(n,x,y,w,maxWidth){
    var s=String(n),size=Math.min(w,maxWidth/s.length);
    for(var i=0;i<s.length&&cursor<numbers.length;i++){
        var d=numbers[cursor++];d.use('ink'+s[i]);d.at(x+(i-(s.length-1)/2)*size,y,size,size*.755);
    }
}
function hideResults(){
    panel.hide();summary.hide();submission.hide();
    while(cursor>0)numbers[--cursor].hide();
}
function resultsScreen(){
    state='over';hideResults();hideSocial();button.hide();note.hide();pause.hide();
    title.hide();bandit.hide();box.hide();bar.hide();bestLabel.hide();
    var all=tapes.concat(scoreDigits,bestDigits,hearts);
    for(var j=0;j<all.length;j++)all[j].hide();
    panel.at(.5,.5,1,1);
    numberRow(points,.5,.327,.149,.78);
    if(points<bestScore){
        numberRow(bestScore-points+1,.214,.399,.029,.145);
        summary.use('bestGap');summary.at(.495,.399,.77,.043);
        numberRow(bestScore,.779,.399,.029,.145);
    }else{
        summary.use(points>runBest?'personalBest':points?'tiedBest':'zeroRun');
        summary.at(.5,.399,.81,.046);
    }
    numberRow(clears,.219,.467,.046,.235);
    numberRow(perfect,.5,.467,.046,.235);
    numberRow(clean,.781,.467,.046,.235);
    postState=points===0?'zeroRun':posted===points?'sent':'postNow';
    submission.use(postState);submission.at(.5,.568,.79,.042);
}
function postResult(){
    if(!points||postState==='sent'||pending>0)return;
    var id=++requestId,value=points;
    postState='sending';submission.use(postState);pending=7;
    function finish(ok){
        if(id!==requestId||state!=='over')return;
        pending=0;postState=ok?'sent':'retryPost';if(ok)posted=value;
        submission.use(postState);
    }
    try{script.leaderboard.submitScore(value,function(){finish(true);},function(){finish(false);});}
    catch(e){finish(false);}
}
function voice(track,level){
    var sound=root.createComponent('Component.AudioComponent');
    sound.audioTrack=track;sound.volume=level;sound.mixToSnap=true;
    return function(){if(sound.isPlaying())sound.stop(false);sound.play(1);};
}
var cuts=[voice(script.snip,.74),voice(script.snip,.74)],wrong=voice(script.buzz,.59),voiceIndex=0;
function hideSocial(){
    requestId++;pending=0;ranks.hide();challenge.hide();statusLine.hide();
    banner.hide();hint.hide();back.hide();
    for(var i=0;i<resultDigits.length;i++)resultDigits[i].hide();
}
function social(){
    hideSocial();track.hide();bar.hide();
    ranks.use('ranking');
    ranks.at(challengeScore()?.275:.5,.685,.421,.056);
    if(challengeScore())challenge.at(.725,.685,.421,.056);
}
function challengeScore(){return state==='menu'?bestScore:(points||bestScore);}
function showRankings(){
    if(pending>0)return;
    var id=++requestId;
    pending=6;
    if(state!=='over'){statusLine.use('waiting');statusLine.at(.5,.59,.66,.052);}
    function failed(){
        if(id!==requestId)return;
        requestId++;pending=-2;
        if(state==='over')submission.use('unavailable');else statusLine.use('offline');
    }
    function show(){
        if(id!==requestId)return;
        try{script.leaderboard.show(function(){
            if(id===requestId){pending=0;statusLine.hide();}
        },failed);}catch(e){failed();}
    }
    show();
}
function cardControls(){
    if(state!=='card'||capturing)return;
    hint.at(.5,.685,.79,.055);back.at(.5,.79,.32,.06);
}
function openChallenge(){
    var target=challengeScore();
    returnTo=state;state='card';hideSocial();button.hide();note.hide();
    banner.at(.5,.25,.74,.058);
    digits(resultDigits,target,.5,.514,Math.min(.138,.49/String(target).length));
    for(var i=0;i<tapes.length;i++)tapes[i].hide();
    cardControls();
}
function closeChallenge(){
    state=returnTo;hideSocial();layout(0,.514);
    notice(state==='menu'?'help':'lost');action(state==='menu'?'play':'again');social();
}
function sneak(f){
    // The parcel occludes the raccoon until the final third of the clock.
    var s=Math.min(1,Math.max(0,(.36-f)/.29));
    s=s*s*(3-2*s);
    var x=.5+.235*Math.sin(clock*1.94)*(1-.83*s);
    var y=.438+.007*Math.sin(clock*6)-.103*s;
    bandit.at(x,y,.335+.075*s,.117+.021*s);
}
var bestLabel=sprite('best');
track.at(.5,.696,.925,.022);
var state='menu',points=0,bestScore=0,life=3,clears=0,streak=0,round=0,clock=0,elapsed=0;
var remain=1,limit=1,delay=0,cutTime=0,cutX=0,lanes=[],gold=false,bin=[],album=0,store;
try{store=global.persistentStorageSystem.store;bestScore=store.getInt('parcelBest');album=store.getInt('parcelAlbum');}catch(e){}
function hud(){
    bestLabel.at(.435,.124,.11,.018);
    digits(scoreDigits,points,.5,.078,.085);
    digits(bestDigits,bestScore,.516+String(bestScore).length*.013,.124,.031);
    for(var i=0;i<3;i++){if(i<life)hearts[i].at(.118+.067*i,.09,.066,.031);else hearts[i].hide();}
}
function award(v){
    points+=v;
    if(points>bestScore){bestScore=points;try{store.putInt('parcelBest',bestScore);}catch(e){}}
    hud();
}
function notice(k){note.use(k);note.at(.5,.252,.61,.043);}
function action(k){button.use(k);button.at(.5,.789,.62,.078);}
function layout(dx,y){
    box.at(.5+dx,y,.97,.227);
    for(var i=0;i<5;i++){
        if(i>=lanes.length){tapes[i].hide();continue;}
        var l=lanes[i];tapes[i].use(l.hit?'seam':l.bad?'badTape':'safeTape');
        tapes[i].at(l.x+dx,y,.108,.219);
    }
}
function next(){
    state='playing';round++;gold=round%5===0;precise=true;
    limit=1.35+2.85*Math.exp(-.14*clears); remain=limit;
    var count=clears>=4?5:4,bad=Math.floor(Math.random()*count);
    lanes=[];
    for(var i=0;i<count;i++)lanes.push({x:.115+i*.61/(count-1),bad:i===bad||(clears>=8&&i===(bad+2)%count),hit:false});
    layout(0,.514);pause.at(.866,.091,.088,.045);button.hide();
    if(gold)notice('bonus');else if(round===1)notice('help');else note.hide();
    title.at(.5,.184,.315,.087);
    track.at(.5,.696,.925,.022);bar.use('green');bar.at(.5,.696,.9,.012);
    cutTime=0;knife.hide();pop.hide();
}
var toys=['teddy','duck','car','pad','gem'];
function clearBin(){bin=[];for(var i=0;i<6;i++)prizes[i].hide();}
function drop(){
    if(bin.length===6)clearBin();
    var n=bin.length,id=gold?4:Math.floor(Math.random()*4);
    album|=1<<id;try{store.putInt('parcelAlbum',album);}catch(e){}
    prizes[n].use(toys[id]);
    bin.push({x:.5,y:.45,v:-.66,target:.19+(n%3)*.31+(n>=3?.035:0),floor:n<3?.894:.791,id:id});
}
function prizesTick(dt){
    for(var i=0;i<bin.length;i++){
        var t=bin[i];if(t.rest)continue;
        t.v+=4.4*dt;t.y+=t.v*dt;t.x+=(t.target-t.x)*Math.min(1,dt*7);
        if(t.y>=t.floor){t.y=t.floor;t.v*=-.32;if(Math.abs(t.v)<.12)t.rest=true;}
        prizes[i].at(t.x,t.y,.225,[.134,.115,.084,.078,.096][t.id]);
    }
}
function resolve(win,reason){
    state=win?'reward':'failed';delay=win ? .33+.26*Math.exp(-clears*.14) : .82;pause.hide();
    if(win){
        streak++;clears++;if(precise)clean++;drop();
        award((Math.ceil(remain/limit*15)+Math.min(5,streak)*3)*(gold?2:1)+(bin.length===6?50:0));
        notice(bin.length===6?'full':'nice');
    }else{wrong();life--;streak=0;hud();notice(reason);cutTime=0;knife.hide();pop.hide();}
}
function start(){hideResults();hideSocial();runBest=bestScore;perfect=clean=0;life=3;points=clears=round=streak=0;clearBin();next();sneak(1);hud();}
function menu(){
    start();state='menu';lanes[0].bad=false;lanes[1].bad=true;lanes[2].bad=lanes[3].bad=false;
    layout(0,.514);pause.hide();action('play');hud();social();tick(0);
    for(var i=0;i<5;i++)if(album&(1<<i)){prizes[i].use(toys[i]);prizes[i].at(.14+i*.18,.897,.157,.078);}
}
function tap(x,y){
    if(state==='over'){
        if(x<.078||x>.922)return;
        if(y>.539&&y<.59)postResult();
        else if(y>=.595&&y<=.687)start();
        else if(y>=.698&&y<=.77){if(x<.486)showRankings();else if(x>.514)menu();}
        return;
    }
    if(state==='card'){if(!capturing&&Math.abs(x-.5)<.2&&Math.abs(y-.79)<.05)closeChallenge();return;}
    if((state==='menu'||state==='over')&&Math.abs(y-.685)<.038){
        if(!challengeScore()){if(Math.abs(x-.5)<.225)showRankings();return;}
        if(x>.045&&x<.495)showRankings();
        if(x>.505&&x<.955)openChallenge();
        return;
    }
    if(state==='menu'||state==='over'||state==='paused'){
        if(y<.735||y>.847||Math.abs(x-.5)>.36)return;
        if(state==='paused'){state='playing';button.hide();note.hide();pause.at(.866,.091,.088,.045);}
        else start();
        return;
    }
    if(state!=='playing')return;
    if(x>.79&&x<.95&&y>.052&&y<.135){state='paused';notice('paused');action('resume');pause.hide();return;}
    if(y<.39||y>.635)return;
    for(var i=0;i<lanes.length;i++){
        var t=lanes[i];if(Math.abs(x-t.x)>Math.min(.086,.30/(lanes.length-1))||t.hit)continue;
        if(t.bad){resolve(false,'oops');return;}
        if(Math.abs(x-t.x)<=.027)perfect++;else precise=false;
        cuts[voiceIndex]();voiceIndex=1-voiceIndex;
        t.hit=true;cutX=t.x;cutTime=.26;award(gold?20:10);layout(0,.514);
        for(var j=0;j<lanes.length;j++)if(!lanes[j].hit&&!lanes[j].bad)return;
        resolve(true);return;
    }
}
function tick(dt){
    if(state==='paused')return;
    clock+=dt;
    var f=remain/limit;
    if(state==='menu'||state==='over'||state==='card'){
        if(state!=='over')bandit.at(.51+.045*Math.sin(clock*2),.35+.004*Math.sin(clock*4),.36,.122);
        if(pending>0){
            pending-=dt;
            if(pending<=0){
                requestId++;pending=-2;statusLine.use('offline');
                if(postState==='sending')postState='retryPost';
                if(state==='over')submission.use(postState==='retryPost'?'retryPost':'unavailable');
            }
        }else if(pending<0){
            pending+=dt;if(pending>=0){pending=0;statusLine.hide();if(state==='over')submission.use(postState);}
        }
        return;
    }
    prizesTick(dt);
    if(cutTime>0){
        cutTime-=dt;knife.at(cutX+.073,.30+.24*cutTime/.26,.215,.11);
        pop.use(gold?'twenty':'ten');pop.at(cutX+.027,.315+cutTime*.15,.16,.029);
        if(cutTime<=0){knife.hide();pop.hide();}
    }
    if(state==='playing'){
        remain=Math.max(0,remain-dt);f=remain/limit;
        sneak(f);
        bar.use(f<.36?'red':'green');bar.at(.05+.45*f,.696,Math.max(.001,.9*f),.012);
        if(!remain)resolve(false,'stolen');
    }else{
        delay-=dt;
        if(state==='failed'){
            layout(.018*Math.sin(delay*51),.514-Math.max(0,.47-delay)*.39);
            bandit.hide();thief.at(.51,.35+Math.min(.08,(.82-delay)*.34)-Math.max(0,.47-delay)*.24,.46,.155);
        }else{
            bandit.hide();
            if(delay<.32)layout(-1.1*(1-delay/.32),.514);
        }
        if(delay<=0){
            thief.hide();
            if(life>0){next();sneak(1);}
            else resultsScreen();
        }
    }
}
menu();
global.touchSystem.touchBlocking=true;
script.createEvent('TouchStartEvent').bind(function(e){var p=e.getTouchPosition();tap(p.x,p.y);});
script.createEvent('UpdateEvent').bind(function(e){tick(Math.min(.08,e.getDeltaTime()));});
script.createEvent('SnapRecordStartEvent').bind(function(){capturing=true;back.hide();hint.hide();});
script.createEvent('SnapRecordStopEvent').bind(function(){capturing=false;cardControls();});
script.createEvent('SnapImageCaptureEvent').bind(function(){
    if(state==='card'){back.hide();hint.hide();var restore=script.createEvent('DelayedCallbackEvent');restore.bind(function(){cardControls();script.removeEvent(restore);});restore.reset(.5);}
});
print('Dont Cut It Social ready, sound tracks: '+!!script.buzz+' / '+!!script.snip+', leaderboard: '+!!script.leaderboard);

