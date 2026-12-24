//@component
//@input Asset.Material material
//@input Component.Camera camera
//@input Asset.Font font
//@input Asset.AudioTrackAsset hitSound
//@input Asset.AudioTrackAsset boundarySound
//@input Asset.AudioTrackAsset wicketSound
//@input Component.ScriptComponent leaderboardInfo
var Harvest=require('./Harvest');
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
var pine='123e32',dark='0c302b',grass='519337',lime='aedb52',leafGreen='208252',
    gold='ffbf26',yellow='ffdf51',orange='f88019',red='ed5124',cream='fff7d3',white='ffffff';
var run=new Harvest.Run(),clock=0,muted=false,storage=null,rail=429;
try{
    storage=global.persistentStorageSystem.store;
    if(storage.has('mangoBest')){run.best=storage.getInt('mangoBest');}
}catch(e){storage=null;}
// Tapered two-tone leaves and fruit with a softly curved cheek.
function leaf(P,z,x,y,u,v,w,c,lit){
    var dx=u-x,dy=v-y,f=w/Math.sqrt(dx*dx+dy*dy||1),nx=-dy*f,ny=dx*f;
    P(z,c,[x,y,x+dx*.28+nx,y+dy*.28+ny,x+dx*.61+nx*.88,y+dy*.61+ny*.88,u,v,
        x+dx*.59-nx*.55,y+dy*.59-ny*.55,x+dx*.24-nx*.65,y+dy*.24-ny*.65]);
    P(z+1,lit,[x,y,x+dx*.28+nx,y+dy*.28+ny,x+dx*.61+nx*.88,y+dy*.61+ny*.88,u,v]);
}
function glint(P,z,c,x,y,r){
    P(z,c,[x,y-r,x+r*.27,y,x,y+r,x-r*.27,y]);
    P(z,c,[x-r*.8,y,x,y-r*.24,x+r*.8,y,x,y+r*.24]);
}
var orchard=paint('Orchard',root,0,function(P,B,E,L){
    var seed=64;
    function rnd(){seed=seed*16807%2147483647;return seed/2147483647;}
    // Misty morning sky, sun and clouds.
    B(0,'68d4e4',-750,-800,1500,1800);
    B(1,'8de1e4',-750,168,1500,340);
    B(2,'abe9e3',-750,265,1500,280);
    B(3,'d5f1d7',-750,350,1500,200);
    E(4,'fff1a1',86,314,53,53);E(5,'fffbd5',86,314,41,41);
    function cloud(x,y,s){
        E(6,'fffbe1',x,y,49*s,7*s);E(6,'fffbe1',x-17*s,y-6*s,17*s,12*s);
        E(6,'fffbe1',x+5*s,y-11*s,16*s,18*s);E(6,'fffbe1',x+21*s,y-5*s,11*s,11*s);
        B(6,'fffbe1',x-68*s,y+11*s,41*s,3*s,1);
    }
    cloud(-80,287,.85);cloud(142,316,.73);cloud(-10,333,.42);
    for(var i=0;i<5;i++){
        var x=-49+i*15,y=258+Math.sin(1.1*i)*9;
        L(7,'478d8c',x-5,y-2,x,y+1,1.6);L(7,'478d8c',x,y+1,x+4,y-3,1.6);
    }
    E(8,'83c6a4',-208,465,265,133);E(8,'83c6a4',254,457,253,112);
    E(9,'62af84',158,475,254,110);E(9,'62af84',-170,467,186,87);
    for(i=0;i<95;i++){x=rnd()*700-350;E(10,'448e65',x,414-rnd()*12,11+rnd()*18,16+rnd()*15);}
    B(11,'b6da4e',-800,417,1600,1200);
    // Rows of crops converging on the lane, and the dirt track to the farmhouse.
    for(i=-10;i<10;i+=2){
        P(12,'99c438',[i*13,420,(i+1)*13,420,(i+1)*124,765,i*124,765]);
    }
    P(13,'ffda7d',[-4,417,20,417,213,850,-212,850]);
    P(14,'edb663',[-15,478,40,478,130,850,-186,850]);
    E(15,'81b23a',-340,747,364,206);E(15,'81b23a',369,761,343,200);
    for(i=0;i<185;i++){
        x=rnd()*670-335;y=449+rnd()*344;
        var h,w=(y-410)*.02;
        if(Math.abs(x)>(y-412)*.46)E(16,i%3?'659f39':'d5e960',x,y,w*1.4,w*.43);
    }
    function farm(x,y){
        B(17,'e7ae62',x-28,y-33,47,34);
        P(18,'fff1b8',[x-28,y,x-28,y-32,x-11,y-50,x+5,y-32,x+5,y]);
        P(19,'c75832',[x-12,y-51,x+16,y-51,x+30,y-29,x+4,y-29]);
        L(20,'8b4d30',x-33,y-28,x-11,y-52,4);L(20,'8b4d30',x-11,y-52,x+8,y-29,4);
        B(21,'915337',x-17,y-20,12,20,1);B(21,'915337',x+10,y-22,6,9);
    }
    farm(49,414);
    for(i=0;i<9;i++){
        x=-248+i*64;y=446+Math.abs(x)*.32;
        var s=.46+Math.abs(x)/210;
        B(22,'714628',x-7*s,y-54*s,14*s,56*s,5*s);
        E(23,'33794a',x,y-66*s,37*s,31*s);E(24,'589b33',x-8*s,y-81*s,34*s,26*s);
        for(var j=0;j<7;j++)E(25,'ffc646',x+(rnd()-.5)*50*s,y-(54+rnd()*36)*s,2.8*s,4*s);
    }
    for(var side=-1;side<=1;side+=2){
        L(26,'995630',side*47,461,side*365,618,10);
        L(27,'f8ba68',side*47,457,side*365,614,4);
        for(i=0;i<5;i++){
            x=side*(55+20*i+i*i*11);y=453+Math.abs(x)*.52;s=.35+Math.abs(x)*.004;
            B(28,'895035',x-9*s,y-64*s,18*s,79*s,3*s);B(29,'d89148',x-6*s,y-64*s,9*s,76*s,2*s);
            E(30,'ffd282',x,y-63*s,9*s,3*s);
        }
    }
    // Foreground mango trees frame an open throwing lane.
    function tree(side){
        var x=side*228;
        P(31,'613c2c',[x-side*49,614,x-side*23,355,x-side*50,139,x+side*46,93,x+side*77,623]);
        P(32,'925432',[x-side*39,602,x-side*15,369,x-side*42,138,x-side*7,138,x+side*25,597]);
        L(33,'613c2c',x,295,x-side*94,169,31);L(34,'ac6435',x,278,x-side*94,165,12);
        for(var j=0;j<19;j++){
            var dx=side*(140+rnd()*158),dy=35+rnd()*200;
            E(35,pine,dx,dy,65,54);E(36,'136443',dx,dy-14,62,46);
        }
        for(j=0;j<94;j++){
            dx=side*(149+rnd()*113);dy=rnd()*246;
            var h=rnd()*42+19;
            leaf(P,37,dx,dy,dx-side*h*(rnd()*2-.5),dy+h*.77,h*.2,
                j%2?'185f3a':'237536',j%3?'439b39':'77b938');
        }
        for(j=0;j<6;j++){
            dx=side*[121,166,183,148,114,205][j];dy=[192,268,211,133,70,307][j]+(side<0?11:-6);
            L(39,'693c23',dx-4,dy-42,dx,dy,2);
            E(40,'e27017',dx,dy,10,15);E(41,'ffb214',dx-1,dy-2,9,13);
            E(42,'ffe264',dx-4,dy-6,3,5);leaf(P,43,dx,dy-15,dx+23,dy-8,5,pine,'6eb642');
        }
    }
    tree(-1);tree(1);
    for(i=0;i<46;i++){
        x=rnd()*720-360;y=720+rnd()*95;
        E(45,pine,x,y,59,49);E(46,'14634a',x,y-18,50,42);
    }
    B(46,pine,-600,763,1200,720);
    for(i=0;i<146;i++){
        x=rnd()*650-325;y=724+rnd()*131;
        h=32+62*rnd();
        leaf(P,47,x,y,x+(rnd()-.5)*130,y-h,h*.17,i%2?'0d533d':'1a7850',i%3?'309050':'80b737');
        if(i%5===0){E(49,cream,x,y-39,5,5);E(50,gold,x,y-39,2.5,2.5);}
    }
    for(i=0;i<37;i++){
        x=-310+i*18;E(51,pine,x,1,64,38+rnd()*22);
        leaf(P,52,x,17,x+(rnd()-.5)*100,49+40*rnd(),12,'176545','41983b');
    }
});
place(orchard,0,0);

// Each strip is a fixed mesh. Four strips can represent any 0–15 remaining
// mangoes, even when the viewport moves several fruit widths per frame.
var table=paint('Bamboo tray',root,60,function(P,B,E,L){
    B(0,'562b21',-770,0,770,22,7);B(1,'a34d22',-770,3,767,14,4);
    B(2,'de7926',-770,3,766,8,3);B(3,'ffcc65',-770,1,766,4,2);
    for(var i=0;i<14;i++){
        var x=-20-58*i;
        B(4,'76321e',x,4,3,12,1);B(5,'ffbd5d',x+3,6,2,8,1);
        L(4,'f99a42',x-48,12,x-19,12,2);
    }
});
function fruit(P,B,E,L,x){
    E(0,'7c461b',x,-1,25,3);
    function skin(z,c,dx,dy,s){
        var p=[-7,-60,4,-60,14,-56,21,-48,25,-36,24,-25,20,-15,12,-7,1,-2,-12,0,-22,-3,-26,-10,-26,-25,-24,-40,-18,-53];
        for(var i=0;i<p.length;i+=2){p[i]=x+dx+p[i]*s;p[i+1]=dy+p[i+1]*s;}
        P(z,c,p);
    }
    skin(1,'552c1c',0,0,1);skin(2,'e5521a',0,-3,.90);skin(3,'ff9014',-1,-3,.86);
    skin(4,'ffca1e',-4,-4,.72);
    E(5,'ffe958',x-11,-21,10,13);E(6,'fff6c4',x-12,-30,3,6);
    E(6,'fff6c4',x-8,-38,2,2);E(5,'f9631b',x+8,-44,8,8);
    L(7,'572a14',x-3,-57,x+2,-69,4);
    leaf(P,8,x,-61,x+31,-67,10,pine,'50b33b');
    L(10,lime,x+3,-61,x+20,-65,1.3);
}
var strips=[],peels=[];
[1,2,4,8].forEach(function(count){
    strips.push(paint('Ripe mangoes',root,70,function(P,B,E,L){
        for(var i=0;i<count;i++)fruit(P,B,E,L,-i*66);
    }));
    peels.push(paint('Cut cheeks',root,71,function(P,B,E,L){
        for(var i=0;i<count;i++){
            var x=i*66;
            P(0,'793523',[x-26,-21,x+25,-22,x+18,-10,x+3,-2,x-14,-1,x-22,-7]);
            P(1,orange,[x-23,-19,x+22,-18,x+10,-6,x-11,-3,x-20,-8]);
            E(2,yellow,x,-20,24,6);E(3,'f99412',x,-20,15,3);
        }
    }));
});
function positionStrips(items,count,x,step,scale){
    for(var i=0;i<items.length;i++){
        var active=!!(count&(1<<i));
        items[i].enabled=active;
        if(active){place(items[i],x,rail,scale);x+=step*(1<<i);}
    }
}
var knife=paint('Orchard knife',root,115,function(P,B,E,L){
    P(0,'173448',[0,0,12,-8,32,-12,75,-12,75,14,36,14,16,10,5,5]);
    P(1,'99c5d7',[4,0,22,-8,71,-9,71,10,34,10,19,7]);
    P(2,'f2ffff',[4,0,18,-5,70,-6,70,0,32,3,17,4]);
    P(2,'e1faff',[30,8,43,-9,52,-9,40,9]);
    L(3,white,32,10,70,10,2);
    B(4,'512516',71,-10,46,21,5);B(5,'8d3620',74,-7,40,15,4);
    B(6,'d86126',78,-6,34,5,2);B(7,'653320',67,-15,10,31,3);B(8,gold,69,-13,6,27,2);
    E(9,cream,85,0,2.6,2.6);E(9,cream,106,0,2.6,2.6);
});
var guide=paint('Throw line',root,91,function(P,B,E,L){
    for(var i=0;i<5;i++){E(0,dark,7+i*12,0,3,3);E(1,cream,7+i*12,0,1.6,1.6);}
});
var sparkle=paint('Steel glint',root,128,function(P){glint(P,0,white,0,0,10);});
var popPool=[],popIndex=0,lastPop=-10;
for(var i=0;i<7;i++){
    var half=paint('Flying slice',root,93,function(P,B,E,L){
        E(0,'913813',0,0,21,23);E(1,orange,0,-1,19,20);E(2,yellow,-1,-1,16,17);
        E(3,'fff296',-5,-4,7,10);
        L(4,'ffad13',-10,5,8,10,2);L(4,'ffad13',-1,-14,-6,12,2);
        L(4,'ffad13',-12,-5,13,2,2);L(4,'ffad13',8,-12,3,13,2);
        leaf(P,5,0,-19,18,-24,5,pine,grass);
    });
    var burst=paint('Juice',root,105,function(P,B,E){
        E(0,orange,10,-5,6,9);E(1,yellow,-13,-18,4,7);E(1,gold,24,11,3,5);
        E(2,cream,-13,-20,1.8,2);glint(P,3,cream,2,16,7);
    });
    half.enabled=burst.enabled=false;
    popPool.push({half:half,burst:burst,start:-10});
}
function pop(x,scale){
    var f=popPool[popIndex++%popPool.length];
    f.start=lastPop=clock;f.x=x;f.y=rail-run.height;f.scale=Math.max(.45,scale);
    f.v=210+Math.random()*220;f.dx=42+Math.random()*184;
}
function animatePops(){
    for(var i=0;i<popPool.length;i++){
        var f=popPool[i],t=clock-f.start;
        f.half.enabled=t<.75;f.burst.enabled=t<.44;
        if(t>=.75)continue;
        var size=f.scale*(1-smooth((t-.48)/.27));
        if(size<.001){f.half.enabled=false;continue;}
        place(f.half,f.x+f.dx*t,f.y-f.v*t+652*t*t,size,t*8);
        if(t<.44)place(f.burst,f.x-t*105,f.y-t*240+577*t*t,1.14-t*2.45,t*6);
    }
}
var mascot=paint('Mango mascot',root,136,function(P,B,E,L){
    fruit(P,B,E,L,0);
    E(12,dark,-11,-31,3.4,4);E(12,dark,8,-32,3.4,4);
    E(13,white,-10,-32,1.3,1.3);E(13,white,9,-33,1.3,1.3);
    E(14,'ff8040',-17,-24,4,2);E(14,'ff8040',14,-25,4,2);
    P(14,'712529',[-8,-25,5,-26,3,-20,0,-18,-4,-18,-7,-21]);E(15,'ff7255',-1,-20,3.4,1.6);
});
var confetti=[];
for(i=0;i<35;i++){
    confetti.push(paint('Confetti',root,144,function(P,B){B(0,[cream,red,yellow,'14c490','ff74ab'][i%5],-3,-6,6,12,1);}));
}

// The sign, tray, knife and score use separate layers so foliage never covers gameplay.
var title=paint('Farm sign',root,153,function(P,B,E,L){
    B(0,dark,-99,17,198,57,20);B(1,pine,-99,12,198,57,20);
    B(2,'25764b',-94,15,188,46,16);
    leaf(P,3,0,-28,51,-71,17,pine,'71b934');
    leaf(P,3,-4,-28,-45,-62,14,'167244',lime);
    glint(P,5,cream,-130,-27,13);glint(P,5,cream,132,17,12);
    glint(P,5,white,-116,35,6);
});
place(title,0,131,1,-.055);
function titleLine(key,word,y,size,fill){
    for(var i=0;i<8;i++){
        var a=i*pi/4;
        label(key+i,title,4*Math.cos(a),y+3+4*Math.sin(a),size,dark,word,169);
    }
    label(key+'shade',title,0,y+3,size,'dd6913',word,170);label(key,title,0,y,size,fill,word,171);
}
titleLine('mango','MANGO',-4,66,yellow);
titleLine('mania','MANIA',36,41,cream);
var record=paint('Record',root,178,function(P,B,E){
    B(0,dark,-139,-16,278,32,16);
    B(1,'35765b',-17,-9,2,18);
    E(2,gold,-119,0,6,7);leaf(P,3,-120,-6,-112,-10,2,grass,lime);
});
place(record,0,236);
label('best',record,-67,0,14,cream,'BEST  0');label('goal',record,60,0,13,yellow,'WORLD GOAL  1,000');
var scorePanel=paint('Harvest count',root,184,function(P,B,E){
    B(0,dark,-109,-31,218,66,22);B(1,'19543d',-107,-31,214,60,21);
    B(2,'36744d',-92,-28,184,2,1);
    E(3,gold,-96,1,3,3);E(3,gold,96,1,3,3);
});
place(scorePanel,0,489,.9);
label('points',scorePanel,0,-2,29,cream,'0 / 1,000');
var prompt=paint('Action',root,190,function(P,B,E,L){
    B(0,dark,-131,-31,262,67,30);B(1,'dc7417',-128,-30,256,60,28);
    B(2,yellow,-128,-31,256,55,28);B(3,'fff197',-106,-26,212,4,2);
    L(4,pine,95,-9,103,-2,4);L(4,pine,103,-3,95,5,4);
});
label('tap',prompt,-6,-3,21,dark,'TAP TO THROW');
var banner=paint('Cue',root,188,function(P,B){B(0,pine,-146,-17,292,34,17);});
place(banner,0,542);label('note',banner,0,0,15,cream,'Aim low to slice all 1,000');
var soundButton=paint('Sound',root,191,function(P,B,E,L){
    E(0,dark,0,0,20,20);B(1,cream,-11,-4,6,8,1);
    P(1,cream,[-7,-4,0,-10,0,10,-7,4]);L(1,cream,5,-6,9,0,2);L(1,cream,9,0,5,6,2);
});
place(soundButton,157,93);
var slash=paint('Muted',soundButton,194,function(P,B,E,L){L(0,'ff7040',-12,12,12,-12,4);});
// LeaderboardInfo owns the text template and replaces its tags when records load.
var leaderboard=script.leaderboardInfo,standings=null;
if(leaderboard){
    script.createEvent('OnStartEvent').bind(function(){
        var line=leaderboard.texts && leaderboard.texts[0];
        if(!line)return;
        standings=paint('Friend standings',record,179,function(P,B){
            B(0,dark,-126,-13,252,26,13);
        });
        pose(standings,0,34);
        line.getSceneObject().setParent(standings);
        styleLabel(line,0,0,13,cream,340);
    });
}
function submitResult(score){
    if(!leaderboard || !global.deviceInfoSystem)return;
    if(global.deviceInfoSystem.isEditor()){
        print('Mango Mania completed | local preview only | score='+score);
        return;
    }
    if(global.deviceInfoSystem.isCameraKit())return;
    // The package waits for initialization, even on a very early first finish.
    try{
        leaderboard.submitScoreAsync(score).catch(function(){
            print('Leaderboard unavailable. Local best retained.');
        });
    }catch(e){
        print('Leaderboard unavailable. Local best retained.');
    }
}
var before=0,phase='';
function draw(){
    var aim=run.phase==='aim',flying=run.phase==='throw',fail=run.phase==='miss',won=run.phase==='won';
    var q=run.progress,n=run.score,scale=Harvest.zoom(q),spacing=66*scale;
    var pan=smooth((q-1)/3.5),tip=mix(-30,-4,pan);
    var roll=q-n,first=tip+(roll-1)*spacing;
    if(n===0)first=-30;
    var head=first+spacing;
    var lastX=n===0?5:Math.min(304,head+spacing*(n-1)+35*scale);
    place(table,lastX,rail,1,0,.48+scale*.52);
    positionStrips(strips,Math.min(15,1000-n),first,-spacing,scale);
    positionStrips(peels,Math.min(15,n),head,spacing,scale);
    var x=aim?66:flying?mix(66,-30,run.t/.145):tip;
    if(fail){x-=clamp(run.t/.33)*263;}
    knife.enabled=!won;place(knife,x,rail-run.height,.55+scale*.45,fail?-run.t*3:0);
    guide.enabled=aim;place(guide,0,rail-run.height);
    sparkle.enabled=aim;place(sparkle,x+40,rail-run.height-6,.33+.59*Math.pow(Math.cos(clock*3),8));
    if(n!==before){
        if(n>before){
            if(clock-lastPop>.077){pop(tip,scale);sound('hit');}
            say('points',n===1000?'1,000 / 1,000':n+' / 1,000');
        }else{say('points','0 / 1,000');lastPop=-10;}
        before=n;
    }
    animatePops();
    var pulse=Math.max(0,1-(clock-lastPop)*6);
    place(scorePanel,0,489,.9+.055*pulse);
    if(run.phase!==phase){
        phase=run.phase;
        say('best','BEST  '+(run.best===1000?'1,000':run.best));
        if(fail||won){
            submitResult(n);
            try{if(storage){storage.putInt('mangoBest',run.best);}}catch(e){}
            sound(won?'boundary':'wicket');
        }
        if(fail){say('note','MISSED!   /   '+run.reason);}
        if(won){say('note','SUCCESS!   1,000 SLICED');say('tap','PLAY AGAIN');}
        if(aim){say('note','Aim low to slice all 1,000');say('tap','TAP TO THROW');}
        texts.points.textFill.color=color(won?yellow:cream);
    }
    var milestone=n>=100&&n<990&&run.phase==='chain';
    mascot.enabled=won||milestone;
    if(won)place(mascot,0,rail-1,1.85+.05*Math.sin(clock*5),.08*Math.sin(clock*4));
    if(milestone){
        var jump=(q%100)/100;
        place(mascot,104*(jump-.5),rail-120*Math.sin(jump*pi),1.05-jump*.26,(jump-.5)*.7);
    }
    for(var i=0;i<confetti.length;i++){
        var o=confetti[i],t=run.t-(i%8)*.05;
        o.enabled=won&&t>=0&&t<2.3;
        if(o.enabled){
            var side=i%2?1:-1;
            place(o,side*(160-t*(45+(i*47)%161)),440-t*(420+(i*37)%321)+395*t*t,.82,i+t*8);
        }
    }
    banner.enabled=aim||fail||won;
    if(standings)standings.enabled=banner.enabled;
    prompt.enabled=aim||(won&&run.t>=.85);
    // Keep the animated button above the bottom of the Preview safe region.
    place(prompt,0,590+Math.sin(clock*3)*2,.9);
    slash.enabled=muted;
}
script.createEvent('TouchStartEvent').bind(function(e){
    var p=script.camera.screenSpaceToWorldSpace(e.getTouchPosition(),40);
    if(Math.abs(40*p.x-157)<24&&Math.abs(400-40*p.y-93)<24){
        muted=!muted;slash.enabled=muted;return;
    }
    run.tap();draw();
});
script.createEvent('UpdateEvent').bind(function(){
    var view=script.camera.getOrthographicSize();
    if(view.x>0&&view.y>0){
        var fit=Math.max(9.55/view.x,20/view.y);
        if(Math.abs(fit-1)>.001)script.camera.size*=fit;
    }
    var dt=Math.max(0,Math.min(getDeltaTime(),.08));
    clock+=dt;run.tick(dt);draw();
});
draw();

