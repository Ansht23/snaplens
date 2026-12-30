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
var track=sprite('dark'),bar=sprite('green'),prizes=make(9,'duck'),knife=sprite('blade'),pop=sprite('ten');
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
    rememberRun(points);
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
        requestId++;pending=0;postState=ok?'sent':'retryPost';if(ok)posted=value;else boardHandle=null;
        submission.use(postState);
    }
    withBoard(id,function(board){
        board.submitScore(value,function(){finish(true);},function(){finish(false);});
    },function(){finish(false);});
}
function voice(track,level){
    var sound=root.createComponent('Component.AudioComponent');
    sound.audioTrack=track;sound.volume=level;sound.mixToSnap=true;
    return function(){if(!soundOn)return;if(sound.isPlaying())sound.stop(false);sound.play(1);};
}
var cuts=[voice(script.snip,.74),voice(script.snip,.74)],wrong=voice(script.buzz,.59),voiceIndex=0;
function hideSocial(){
    requestId++;pending=0;ranks.hide();challenge.hide();statusLine.hide();
    banner.hide();hint.hide();back.hide();
    for(var i=0;i<resultDigits.length;i++)resultDigits[i].hide();
}
function challengeScore(){return state==='menu'?bestScore:(points||bestScore);}
// Use one named board for both posting and reading. Never post just for opening it.
var boardHandle=null,boardUI,boardBack='menu',boardMode=0,boardTimer=0,historyScores=[];
function withBoard(id,ready,failed){
    function use(b){
        if(id!==requestId)return;
        try{boardHandle=b;ready(b);}catch(e){boardHandle=null;failed();}
    }
    try{
        if(boardHandle){use(boardHandle);return;}
        var options=Leaderboard.CreateOptions.create();
        options.name='DontCutIt';options.orderingType=Leaderboard.OrderingType.Descending;
        options.ttlSeconds=365*24*60*60;
        script.leaderboard.getLeaderboard(options,use,function(message){print('Leaderboard initialization failed: '+message);if(id===requestId)failed();});
    }catch(e){print('Leaderboard setup: '+e);failed();}
}
function rememberRun(score){
    if(!score)return;
    historyScores.push(score);historyScores.sort(function(a,b){return b-a;});
    historyScores=historyScores.slice(0,5);
    try{store.putString('parcelRuns',JSON.stringify(historyScores));}catch(e){}
}
function rankLabel(x,y,w,h,weight,dark){
    var o=global.scene.createSceneObject('Ranking text');o.setParent(root);
    var st=o.createComponent('Component.ScreenTransform');
    st.anchors=Rect.create(2*x-1-w,2*x-1+w,1-2*y-h,1-2*y+h);
    var label=o.createComponent('Component.Text');
    label.setRenderOrder(order++);label.sizeToFit=true;label.size=90;label.weight=weight||700;
    label.enableRichText=false;label.textFill.color=dark?new vec4(.075,.12,.22,1):new vec4(1,1,1,1);
    o.enabled=false;
    return {show:function(s){label.text=String(s);o.enabled=true;},hide:function(){o.enabled=false;}};
}
function makeBoard(){
    var bg=sprite('dark'),foot=sprite('closeCard'),tabs=[],rows=[];
    var titleText=rankLabel(.5,.218,.68,.045,900);
    var info=rankLabel(.5,.666,.78,.032),refresh=rankLabel(.68,.745,.26,.031);
    var names=['Friends','Global','My runs'];
    for(var j=0;j<3;j++)tabs.push(rankLabel(.225+.275*j,.306,.242,.032));
    for(var i=0;i<5;i++)rows.push([rankLabel(.15,.38+i*.06,.09,.029),rankLabel(.445,.38+i*.06,.44,.029),rankLabel(.799,.38+i*.06,.197,.029)]);
    function clearRows(){rows.forEach(function(r){r.forEach(function(l){l.hide();});});}
    return {
        open:function(){
            bg.at(.5,.49,.944,.65);foot.at(.32,.745,.28,.054);
            titleText.show('LEADERBOARD');refresh.show('Refresh');
            tabs.forEach(function(t,i){t.show(i===boardMode?'[ '+names[i]+' ]':names[i]);});clearRows();
        },
        render:function(data,message){
            clearRows();info.show(message);
            data.slice(0,5).forEach(function(entry,i){
                rows[i][0].show(i+1);rows[i][1].show(entry.name);rows[i][2].show(entry.score);
            });
        },
        close:function(){
            clearRows();tabs.forEach(function(t){t.hide();});
            bg.hide();foot.hide();titleText.hide();refresh.hide();info.hide();
        }
    };
}
function loadTab(mode){
    boardMode=mode;var id=++requestId;boardTimer=0;boardUI.open();
    var mine=historyScores.map(function(score){return {name:'You',score:score};});
    if(!mine.length&&bestScore)mine.push({name:'You',score:bestScore});
    if(mode===2){boardUI.render(mine,mine.length?'Top scores on this device':'Finish a game to save a score');return;}
    boardTimer=5;boardUI.render([],'Loading scores...');
    function fail(){
        if(id!==requestId)return;
        requestId++;boardHandle=null;boardTimer=0;
        boardUI.render([],'Offline • Tap Refresh or My runs');
    }
    withBoard(id,function(board){
        var query=Leaderboard.RetrievalOptions.create();
        query.usersType=mode===0?Leaderboard.UsersType.Friends:Leaderboard.UsersType.Global;
        query.usersLimit=5;
        board.getLeaderboardInfo(query,function(others,me){
            if(id!==requestId)return;
            try{
                var data=(others||[]).map(function(r){
                    var u=r.snapchatUser;
                    return {name:String((u&&(u.displayName||u.userName))||'Player').replace(/[\r\n]/g,' ').slice(0,20),score:r.score};
                });
                if(me)data.push({name:'You',score:me.score});
                data.sort(function(a,b){return b.score-a.score;});
                boardUI.render(data,me?'Your score  '+me.score:data.length?'Post your score after a game':'No scores yet • Post after a game');
                boardTimer=0;requestId++;
            }catch(e){print('Leaderboard display: '+e);fail();}
        },function(status){print('Leaderboard fetch failed: '+status);fail();});
    },fail);
}
function showRankings(){
    if(pending>0)return;
    if(!boardUI)boardUI=makeBoard();
    boardBack=state;state='rankings';pending=0;loadTab(0);
}
function rankingTap(x,y){
    if(y>.265&&y<.345){loadTab(x<.363?0:x<.637?1:2);return;}
    if(y<.7||y>.796)return;
    if(x>.5){loadTab(boardMode);return;}
    requestId++;boardTimer=0;boardUI.close();state=boardBack;
    if(state==='over')submission.use(postState);
}
function cardControls(){
    if(state!=='card'||capturing)return;
    hint.at(.5,.685,.79,.055);back.at(.5,.79,.32,.06);
}
function openChallenge(){
    var target=challengeScore();
    returnTo=state;state='card';hideMenu();hideSocial();button.hide();note.hide();
    title.at(.5,.155,.48,.134);layout(0,.514);
    banner.at(.5,.25,.74,.058);
    digits(resultDigits,target,.5,.514,Math.min(.138,.49/String(target).length));
    for(var i=0;i<tapes.length;i++)tapes[i].hide();
    cardControls();
}
function closeChallenge(){
    menu();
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
try{var saved=JSON.parse(store.getString('parcelRuns')||'[]');if(Array.isArray(saved))historyScores=saved.slice(0,5);}catch(e){}
if(!historyScores.length&&bestScore)historyScores.push(bestScore);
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
        var guide=!l.hit&&!l.bad;
        tapes[i].at(l.x+dx,y+(guide?.012:0),guide?.093:(l.bad?.078:.062),guide?.244:.219);
    }
}
// One horizontal hit band per dashed guide. Gaps remain tappable mistakes.
var HIT=.033,previousMask=0,lastCenter=-1,missLife=0,missX=0,firstHint=0,soundOn=true;
try{soundOn=store.getInt('parcelMuted')!==1;}catch(e){}
var intro=sprite('help'),soundText=rankLabel(.716,.889,.285,.024,900,true),
    personal=rankLabel(.601,.725,.151,.023,900,true),demoTime=0,demoIndex=0;
var prompt=sprite('publishScore'),missed=sprite('lost'),cutValues=make(2,'n0');
var demoLayouts=[[.39,.57],[.28,.62],[.37,.51,.697],[.23,.42,.55]];
function hideMenu(){
    intro.hide();personal.hide();soundText.hide();challenge.hide();knife.hide();pop.hide();
}
function demo(dt){
    demoTime+=dt;
    if(demoTime>=1.55){demoTime-=1.55;demoIndex=(demoIndex+1)%demoLayouts.length;}
    var p=demoLayouts[demoIndex],step=.84/p.length;
    lanes=p.map(function(x,i){return {x:x,hit:demoTime>.32+step*i,bad:false};});
    var t=Math.max(0,(demoTime-1.17)/.38);
    layout(-1.1*t*t,.475);
    var k=Math.floor((demoTime-.28)/step),f=demoTime-.28-step*k;
    if(k>=0&&k<p.length&&f<.2)knife.at(p[k]+.065,.323+f*.94,.184,.095);
    else knife.hide();
    bandit.at(.54+.22*Math.sin(clock*2.7),.398-.085*t,.32,.112);
}
function positions(count){
    // Keep all targets to the left of the postage label. Allow tight pairs and wide gaps.
    var gaps=[],span=0;
    for(var j=1;j<count;j++){
        var gap=.109+Math.random()*(count===2?.251:count===3?.144:count===4?.076:.033);
        gaps.push(gap);span+=gap;
    }
    var room=.61-span,x=.135+Math.random()*room;
    if(Math.abs(x+span/2-lastCenter)<.048)x=.135+(lastCenter>.44?0:room);
    lastCenter=x+span/2;
    var result=[x];gaps.forEach(function(dx){x+=dx;result.push(x);});return result;
}
function clearFeedback(){
    missLife=0;missed.hide();prompt.hide();firstHint=0;
    cutValues.forEach(function(d){d.hide();});pop.hide();knife.hide();cutTime=0;
}
function next(){
    state='playing';round++;gold=round%5===0;precise=true;
    var opening=[2,2,2,2,3,2,3,3,2,4,3,2,2,2];
    var needed=clears<opening.length?opening[clears]:clears<20?2+Math.floor(Math.random()*3):3+Math.floor(Math.random()*2);
    var reds=clears<10?0:clears<14?(clears%2===0?1:0):Math.random()<.7?1:0;
    if(clears>=20&&needed===3&&Math.random()<.45)reds=2;
    var count=needed+reds;
    limit=Math.max(1.02,3.6-.083*clears-.26*Math.floor(clears/9));
    remain=limit;
    var choices=[];
    if(reds)for(var a=0;a<count;a++){
        if(reds===1)choices.push(1<<a);
        else for(var b=a+1;b<count;b++)choices.push((1<<a)|(1<<b));
    }
    var masks=choices.filter(function(m){return m!==previousMask;});
    previousMask=masks.length?masks[Math.floor(Math.random()*masks.length)]:0;
    var centers=positions(count);lanes=[];
    for(var i=0;i<count;i++)lanes.push({x:centers[i],bad:!!(previousMask&(1<<i)),hit:false});
    layout(0,.514);pause.at(.866,.091,.088,.045);button.hide();
    if(gold)notice('bonus');else note.hide();
    title.hide();clearFeedback();
    if(round===1){firstHint=1.6;prompt.at(.5,.766,.64,.05);}
    track.at(.5,.696,.925,.022);bar.use('green');bar.at(.5,.696,.9,.012);
    cutTime=0;knife.hide();pop.hide();
}
var toys=['teddy','duck','car','pad','gem'];
function clearBin(){bin=[];for(var i=0;i<6;i++)prizes[i].hide();}
function drop(){
    if(bin.length===9)clearBin();
    var n=bin.length,id=gold?4:Math.floor(Math.random()*4);
    album|=1<<id;try{store.putInt('parcelAlbum',album);}catch(e){}
    prizes[n].use(toys[id]);
    bin.push({x:.5,y:.45,v:-.66,target:.155+(n%3)*.31+(n>=3?.055:0),floor:.92-.073*Math.floor(n/3),id:id});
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
    state=win?'reward':'failed';delay=win ? .28+.115*Math.exp(-clears*.14) : .82;pause.hide();prompt.hide();
    if(win){
        streak++;clears++;if(precise)clean++;drop();
        award((Math.ceil(remain/limit*16)+(precise?14:0))*(gold?2:1)+(bin.length===9?25:0));
        if(bin.length===9)notice('full');else if(precise)notice('nice');
        else if(remain/limit>.45){note.use('again');note.at(.5,.295,.56,.05);}else note.hide();
    }else{wrong();life--;streak=0;hud();notice(reason);clearFeedback();}
}
function start(){hideMenu();hideResults();hideSocial();runBest=bestScore;perfect=clean=0;life=3;points=clears=round=streak=0;clearBin();next();sneak(1);hud();}
function menu(){
    hideResults();hideSocial();clearFeedback();clearBin();state='menu';
    track.hide();bar.hide();note.hide();pause.hide();button.hide();bestLabel.hide();
    hearts.concat(scoreDigits,bestDigits).forEach(function(s){s.hide();});
    title.at(.5,.146,.68,.194);
    intro.at(.5,.764,.93,.358);personal.show(bestScore);
    soundText.show(soundOn?'SOUND ON':'SOUND OFF');
    if(bestScore)challenge.at(.50,.299,.36,.05);
    demoTime=0;demoIndex=0;demo(0);
}
function miss(x,red){
    wrong();life--;streak=0;precise=false;hud();clearFeedback();note.hide();
    missX=Math.max(.17,Math.min(.83,x));missLife=.62;
    missed.use(red?'oops':'lost');missed.at(missX,.34,.33,.046);
    if(life===0){state='lastMiss';delay=.82;pause.hide();}
    else remain=Math.min(limit,remain+.25);
}
function tap(x,y){
    if(state==='rankings'){rankingTap(x,y);return;}
    if(state==='over'){
        if(x<.078||x>.922)return;
        if(y>.539&&y<.59)postResult();
        else if(y>=.595&&y<=.687)start();
        else if(y>=.698&&y<=.77){if(x<.486)showRankings();else if(x>.514)menu();}
        return;
    }
    if(state==='card'){if(!capturing&&Math.abs(x-.5)<.2&&Math.abs(y-.79)<.05)closeChallenge();return;}
    if(state==='menu'){
        if(bestScore&&Math.abs(y-.299)<.036&&Math.abs(x-.5)<.22)openChallenge();
        else if(y>.75&&y<.848&&x>.07&&x<.93)start();
        else if(y>.852&&y<.938&&x>.069&&x<.49)showRankings();
        else if(y>.852&&y<.938&&x>.51&&x<.93){
            soundOn=!soundOn;soundText.show(soundOn?'SOUND ON':'SOUND OFF');
            try{store.putInt('parcelMuted',soundOn?0:1);}catch(e){}
        }
        return;
    }
    if(state==='paused'){
        if(y<.735||y>.847||Math.abs(x-.5)>.36)return;
        state='playing';button.hide();note.hide();pause.at(.866,.091,.088,.045);
        return;
    }
    if(state!=='playing')return;
    if(x>.79&&x<.95&&y>.052&&y<.135){state='paused';notice('paused');action('resume');pause.hide();return;}
    if(y<.395||y>.643||x<.015||x>.985)return;
    for(var i=0;i<lanes.length;i++){
        var t=lanes[i],dist=Math.abs(x-t.x);if(dist>HIT)continue;
        if(t.bad||t.hit){miss(x,t.bad);return;}
        if(dist<=.012)perfect++;else precise=false;
        cuts[voiceIndex]();voiceIndex=1-voiceIndex;
        var earned=(dist<=.012?10+Math.floor((.012-dist)*270):dist<=.022?6:3)*(gold?2:1);
        t.hit=true;cutX=t.x;cutTime=.26;award(earned);layout(0,.514);
        digits(cutValues,earned,cutX,.365,.052);
        for(var j=0;j<lanes.length;j++)if(!lanes[j].hit&&!lanes[j].bad)return;
        resolve(true);return;
    }
    miss(x,false);
}
function tick(dt){
    if(state==='rankings'){
        if(boardTimer>0&&(boardTimer-=dt)<=0){
            requestId++;boardHandle=null;
            boardUI.render([],'Timed out • Tap Refresh or My runs');
        }
        return;
    }
    if(state==='paused')return;
    clock+=dt;
    if(state==='menu'){demo(dt);return;}
    if(missLife>0){
        missLife-=dt;
        if(missLife<=0)missed.hide();else missed.at(missX,.284+missLife*.09,.33,.046);
    }
    if(state==='lastMiss'){delay-=dt;if(delay<=0){clearFeedback();resultsScreen();}return;}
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
        if(cutTime<=0){knife.hide();cutValues.forEach(function(d){d.hide();});}
    }
    if(state==='playing'){
        if(firstHint>0){firstHint-=dt;if(firstHint<=0)prompt.hide();}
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
            if(delay<.235)layout(-1.1*(1-delay/.235),.514);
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
print('Dont Cut It ready, sound tracks: '+!!script.buzz+' / '+!!script.snip+', leaderboard: '+!!script.leaderboard);

