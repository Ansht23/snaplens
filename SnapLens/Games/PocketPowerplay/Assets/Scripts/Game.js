//@component
//@input Asset.Material material
//@input Component.Camera camera
//@input Asset.Font font
//@input Asset.AudioTrackAsset hitSound
//@input Asset.AudioTrackAsset boundarySound
//@input Asset.AudioTrackAsset wicketSound
//@input Component.ScriptComponent leaderboardInfo
var C=require('./Cricket');
global.touchSystem.touchBlocking=true;
global.touchSystem.enableTouchBlockingException('TouchTypePan',true);
var root=script.getSceneObject(), mats={}, texts={}, sounds={}, pi=Math.PI;
var ink='10202c', night='112c37', teal='135661', jade='15b6a5', ice='99f2d2', gold='ffca53',
    paper='fff4d9', peach='ed9860', red='f35337', deep='253044', steel='465364';
var state='home',match=null,clock=0,phaseTime=0,shot=null,ballData=null,last=null,muted=false;
var batting=true,swingAt=-10,meterPhase=0,offset=0,outcome=null,grade='',contact,shotSide=1;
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
// Reflect vertices, never scene transforms. A negative parent scale reverses
// every child face in Lens, even though the Canvas preview still draws it.
function facingGroup(){
    var pairs=[],facing=1;
    return {
        add:function(visual,front,reverse){pairs.push([visual,front,reverse]);},
        face:function(dir){
            if(dir===facing){return;}
            facing=dir;
            for(var i=0;i<pairs.length;i++){var p=pairs[i];p[0].mesh=p[dir===1?1:2];}
        }
    };
}
function buildMesh(batch,dir){
    var builder=new MeshBuilder([{name:'position',components:3},{name:'normal',components:3},{name:'texture0',components:2}]);
    var vertices=batch.verts,indices=batch.indices;
    if(dir<0){
        vertices=vertices.slice();indices=indices.slice();
        for(var i=0;i<vertices.length;i+=8){vertices[i]=-vertices[i];}
        for(var j=0;j<indices.length;j+=3){
            var prev=indices[j+1];indices[j+1]=indices[j+2];indices[j+2]=prev;
        }
    }
    builder.topology=MeshTopology.Triangles;builder.indexType=MeshIndexType.UInt16;
    builder.appendVerticesInterleaved(vertices);builder.appendIndices(indices);builder.updateMesh();
    return builder.getMesh();
}
function paint(name,parent,order,draw,group){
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
        var b=batches[k],front=buildMesh(b,1);
        if(!mats[b.c]){
            var material=script.material.clone();
            material.mainPass.twoSided=true;material.mainPass.baseColor=color(b.c);
            mats[b.c]=material;
        }
        var mesh=node(name+' '+k,o).createComponent('Component.RenderMeshVisual');
        mesh.mesh=front;mesh.mainMaterial=mats[b.c];mesh.renderOrder=order+b.z;
        if(group){group.add(mesh,front,buildMesh(b,-1));}
    });
    return o;
}
function label(key,parent,x,y,size,c,value,order){
    var o=node(key,parent),t=o.createComponent('Component.Text');
    t.text=value||'';styleLabel(t,x,y,size,c,order);texts[key]=t;
}
function styleLabel(t,x,y,size,c,order){
    t.size=size*43.886/40;t.font=script.font;t.weight=650;
    t.horizontalAlignment=HorizontalAlignment.Center;t.verticalAlignment=VerticalAlignment.Center;
    t.layoutRect=Rect.create(-5,5,-1.5,1.5);t.textFill.color=color(c);t.depthTest=false;
    t.renderOrder=order||340;pose(t.getSceneObject(),x,y);
}
function say(k,s){if(texts[k].text!==s){texts[k].text=s;}}
function sound(k){if(!muted){sounds[k].stop(false);sounds[k].play(1);}}
['hit','boundary','wicket'].forEach(function(k){
    var a=root.createComponent('Component.AudioComponent');a.audioTrack=script[k+'Sound'];a.volume=0.52;sounds[k]=a;
});

// Golden hour in a residential lane. Walls, kerbs and shutters share a
// vanishing point. The street is reflected when the camera changes ends.
var streetEnds=facingGroup();
var street=paint('Sunset lane',root,0,function(P,B,E,L){
    var seed=73;
    function rand(){seed=seed*16807%2147483647;return seed/2147483647;}
    B(0,'edb783',-900,-900,1800,1900);
    B(1,'ffd391',-700,87,1400,220);B(2,'ffe3a4',-700,159,1400,135);
    E(3,'fff2bf',57,163,40,40);
    for(var i=0;i<32;i++){
        var x=-200+i*13,h=rand()*54+13;
        B(4,'d49272',x,235-h,15,h+26);B(4,'d49272',x+3,225-h,7,12);
        B(5,'b77760',x,231-h/2,17,h);
    }
    B(6,'737076',-900,226,1800,1350);
    P(7,'94807b',[-10,226,14,226,420,940,-240,940]);
    P(8,'68616a',[-900,267,900,739,900,1440,-900,1440]);
    P(9,'86726e',[-85,481,181,550,420,940,-240,940]);
    P(10,'49495a',[-900,270,-48,270,-235,1000,-900,1000]);
    P(10,'49495a',[900,270,53,270,292,1000,900,1000]);
    P(11,'343e50',[-850,717,850,564,850,1800,-850,1800]);
    P(12,'253043',[-850,870,850,668,850,1800,-850,1800]);
    for(i=0;i<260;i++){
        var y=255+rand()*580,u=(rand()-0.5)*550,f=(y-208)/510;
        L(13,i%3?'53515d':'aa9282',u,y,u+f*(1+rand()*4),y-0.3,f*1.3);
    }
    for(i=0;i<12;i++){
        x=(rand()-0.5)*420;y=330+rand()*470;
        for(var j=0;j<5;j++){var nx=x+rand()*21-8,ny=y+rand()*12;L(14,'3e4050',x,y,nx,ny,0.85);x=nx;y=ny;}
    }
    function side(s){
        // A cross section of the buildings at distance d.
        function face(z,c,l,r,top,bottom){
            P(z,c,[s*l,216+top*l,s*r,216+top*r,s*r,216+bottom*r,s*l,216+bottom*l]);
        }
        face(15,ink,12,800,0.57,1.05);
        face(16,'bd987e',13,800,0.60,0.98);
        face(17,'806863',13,800,0.98,1.035);
        for(var d=23;d<630;d*=1.25){L(18,'5e5557',s*d,216+d*0.64,s*d*0.82,216+d*0.86,1.3);}
        var wall=s<0?'a45a43':'d48a58', shade=s<0?'653f40':'995341';
        face(19,wall,15,840,-2.7,0.71);
        face(20,shade,15,840,0.55,0.71);
        face(20,shade,15,840,-1.31,-0.26);
        for(var h=-0.17;h<0.56;h+=0.074){face(21,shade,20,820,h,h+0.006);}
        for(d=18;d<690;d*=1.18){
            for(j=0;j<10;j++){
                x=s*d*(j%2?1.08:1);y=216+Math.abs(x)*(-0.17+j*0.074);
                L(21,shade,x,y,x,y+Math.abs(x)*0.074,Math.max(0.4,d*0.006));
            }
        }
        for(d=s<0?21:25;d<470;d*=1.98){
            var r=d*1.65;
            face(22,ink,d,r,-0.27,0.71);
            face(23,teal,d*1.045,r*0.965,-0.22,0.675);
            face(24,night,d*1.09,r*0.94,-0.17,0.665);
            for(j=0;j<10;j++){face(25,'276168',d*1.085,r*0.945,-0.14+j*0.075,-0.12+j*0.075);}
            face(26,'f5ba6d',d*1.055,d*1.071,-0.2,0.67);
            face(26,ink,d*1.29,d*1.315,-0.2,0.67);
            face(22,ink,d,r,-1.28,-0.68);
            face(23,'37666b',d*1.05,r*0.97,-1.22,-0.715);
            face(24,night,d*1.1,r*0.94,-1.15,-0.735);
            face(25,'ecac65',d*1.11,d*1.28,-1.12,-0.76);
            face(26,ink,d*1.265,d*1.29,-1.14,-0.735);
            for(j=0;j<7;j++){face(28,ink,d*(1+j*0.1),d*(1.012+j*0.1),-0.87,-0.49);}
        }
        face(27,'3e484a',18,850,-0.54,-0.43);
        face(28,ink,18,850,-0.48,-0.40);face(28,ink,18,850,-0.90,-0.875);
        face(29,'ffb969',18,850,-0.54,-0.515);
        face(29,ink,15,850,-1.55,-1.45);
        face(30,'ffb969',15,850,-1.54,-1.51);
        for(d=39;d<420;d*=2.16){
            var width=d*0.65;
            P(31,ink,[s*d,216-d*0.34,s*(d+width),216-(d+width)*0.34,s*(d+width)*0.9,216-d*0.18,s*d*0.88,216-d*0.11]);
            for(j=0;j<8;j++){
                var a=d+width*j/8,b=a+width/8;
                P(32,j%2?'237676':'35958b',[s*a,216-a*0.34,s*b,216-b*0.34,s*b*0.90,213-b*0.11,s*a*0.90,213-a*0.11]);
            }
        }
    }
    side(-1);side(1);
    for(i=0;i<4;i++){
        var prev=-170,py=13+i*44;
        for(j=1;j<=32;j++){
            var t=j/32; x=-170+340*t;y=13+i*44+Math.sin(t*pi)*(52-i*9)-t*24;
            L(33,'3a3740',prev,py,x,y,1.45-i*0.2);
            if(i===0&&j%2===0){P(34,j%4?red:gold,[x-9,y,x+7,y-2,x+1,y+17]);}
            prev=x;py=y;
        }
    }
    for(i=0;i<3;i++){
        x=[-181,72,177][i];y=216+Math.abs(x)*0.8;
        E(35,night,x,y,16,4);P(36,'a74e39',[x-13,y-26,x+13,y-26,x+9,y,x-9,y]);
        B(37,'e48a53',x-15,y-26,30,6);
        for(j=0;j<7;j++){var dx=rand()*38-19;L(38,j%2?'286452':'123b39',x,y-26,x+dx,y-39-rand()*26,5);}
    }
    // Painted curbs, gullies and long angled shadows around the playable lane.
    for(var sideIndex=-1;sideIndex<=1;sideIndex+=2){
        var s=sideIndex;
        for(var edge=32;edge<260;edge*=1.18){
            faceStripe(s,edge,edge*1.08);
        }
        P(16,'353848',[s*220,404,s*220,444,s*105,394,s*105,382]);
        P(16,'353848',[s*260,555,s*260,583,s*128,528,s*128,516]);
        for(j=0;j<6;j++){
            L(17,'766969',s*(147+j*12),543+j*4,s*(151+j*12),543+j*4,2);
        }
    }
    function faceStripe(s,a,b){
        P(18,'ddab63',[s*a,216+a*0.99,s*b,216+b*0.99,s*b,216+b*1.025,s*a,216+a*1.025]);
    }
    // Distant water tanks and a pair of kites in the gap above the score strip.
    for(j=0;j<3;j++){
        x=-41+28*j;y=196-9*(j%2);
        B(5,'b77760',x-5,y-10,10,19,2);B(5,'b77760',x-7,y-7,14,2);
        B(5,'b77760',x+9,y-16,1,28);B(5,'b77760',x+6,y-13,7,1);
    }
    L(33,'a45a43',51,23,38,39,0.8);L(33,'a45a43',38,39,30,58,0.8);
    P(34,red,[54,10,65,20,51,27,44,16]);P(35,gold,[54,10,65,20,51,27]);
    P(35,teal,[42,31,49,35,42,36]);
    // Keep foreground shadows at the margins, outside the strike brackets.
    E(38,'343440',-166,455,65,11);E(38,'343440',148,463,46,8);
    E(38,'343440',-110,328,52,5);E(38,'343440',127,345,63,6);
    function fan(x,y,h,shirt,hair,wave){
        var w=h/100;
        function limb(z,c,a,b,d,e,t){L(z,c,x+a*w,y+b*w,x+d*w,y+e*w,t*w);}
        function circle(z,c,a,b,r){E(z,c,x+a*w,y+b*w,w*r,w*r);}
        for(var sign=-1;sign<=1;sign+=2){
            limb(39,ink,sign*6,-47,sign*11,-2,11);
            limb(40,steel,sign*6,-46,sign*11,-5,6);
            limb(41,paper,sign*11-5,-2,sign*11+5,-2,4);
            var elbow=wave?sign*23:sign*20,hand=wave?sign*26:sign*3;
            limb(40,ink,sign*12,-71,elbow,wave?-77:-52,10);
            limb(41,shirt,sign*12,-71,elbow,wave?-77:-52,7);
            limb(42,peach,elbow,wave?-77:-52,hand,wave?-95:-61,6);
            circle(43,peach,hand,wave?-95:-61,4.2);
        }
        B(39,ink,x-16*w,y-77*w,32*w,37*w,6*w);
        B(40,shirt,x-14*w,y-75*w,28*w,32*w,5*w);
        limb(41,paper,-12,-49,12,-49,2);
        circle(41,ink,0,-86,13);circle(42,peach,0,-85,10.5);
        E(43,hair,x-1*w,y-93*w,12*w,6*w);
        circle(44,ink,-4,-85,1.3);circle(44,ink,4,-85,1.3);
        limb(44,ink,-3,-80,3,-80,1.6);
    }
    fan(-87,303,63,'7793ab',ink,false);
    fan(-117,329,82,gold,ink,true);
    fan(-144,346,78,'b86955',night,false);
    fan(96,311,71,teal,ink,false);
    fan(124,337,89,'548ce1',ink,false);
    fan(153,361,84,'e89e45',ink,true);
    // A parked mint scooter with a sprung seat, chrome mirrors and a headlamp.
    function wheel(x,y){
        E(41,ink,x,y,14,19);E(42,'b8bba9',x,y,10,14);E(43,steel,x,y,7,10);
        E(44,ink,x,y,3,5);L(45,'b8bba9',x-2,y-1,x+5,y-16,3);
    }
    wheel(-190,436);wheel(-131,439);
    B(44,ink,-212,401,54,32,14);B(45,teal,-210,403,50,27,12);
    B(46,'59b6ae',-205,403,41,16,8);B(47,ice,-200,406,31,2,1);
    B(47,red,-206,411,11,7,2);
    B(47,ink,-206,393,49,12,6);B(48,'924b38',-203,394,43,6,3);
    L(45,ink,-171,427,-138,429,9);L(46,'b8bba9',-171,426,-138,428,4);
    P(46,ink,[-153,387,-135,388,-123,425,-147,432,-156,426]);
    P(47,'59b6ae',[-150,388,-137,388,-126,423,-146,428,-153,425]);
    L(48,ice,-142,391,-134,419,3);
    L(49,ink,-157,387,-122,383,5);
    L(48,ink,-153,386,-159,373,2);L(48,ink,-130,384,-127,369,2);
    E(49,ink,-159,371,5,5);E(50,'b8bba9',-159,370,3,3);
    E(49,ink,-126,367,5,5);E(50,'b8bba9',-126,366,3,3);
    E(50,ink,-140,384,12,11);E(51,teal,-140,384,10,9);E(52,paper,-139,384,7,6);
    E(50,ink,-132,425,17,7);E(51,'59b6ae',-132,425,15,5);
    // A street dog watching from the other curb.
    L(39,ink,161,451,180,447,8);L(39,ink,179,449,188,435,8);
    L(40,'d78b51',161,451,180,447,5);L(40,'d78b51',179,449,188,435,5);
    E(41,ink,155,443,19,19);E(42,'d78b51',155,443,17,17);
    P(43,ink,[126,417,149,411,162,450,128,461]);
    P(44,'e6a365',[128,418,148,414,159,450,130,458]);
    P(45,paper,[129,421,143,421,138,447,131,452]);
    for(i=0;i<2;i++){
        x=131+i*12;L(46,ink,x,442,x-1,461,7);L(47,'e6a365',x,441,x-1,460,5);
        E(48,paper,x-3,460,6,3);
    }
    E(46,ink,133,408,17,16);E(47,'e6a365',133,408,15,14);
    P(48,ink,[119,402,117,385,130,395]);P(48,ink,[136,397,150,385,148,409]);
    E(48,paper,122,414,10,6);E(49,ink,114,411,4,3);E(49,ink,128,405,2.5,2.5);
    L(49,red,127,424,148,418,4);E(50,gold,131,426,3,3);
},streetEnds);
place(street,0,0);

// Creases and wickets stay fixed in perspective. Each bail can fly off its stump.
var markings=paint('Chalk lines',root,40,function(P,B,E,L){
    [-1,1].forEach(function(s){
        L(0,paper,s*106,532,s*124,584,2);L(0,paper,s*43,293,s*49,306,1.4);
        L(0,paper,s*43,293,-s*43,293,1.4);L(0,paper,s*49,306,-s*49,306,1.4);
    });
    L(0,paper,-114,532,114,532,2.3);L(0,paper,-125,584,125,584,1.5);
    for(var i=0;i<38;i++){B(1,'a59382',-110+i*6,530+i%4,2.8,1.5);}
});
place(markings,0,0);
function wicket(order,x,y,s){
    var o=paint('Ash stumps',root,order,function(P,B,E,L){
        E(0,deep,1,0,23,4);
        for(var i=-1;i<=1;i++){
            B(1,ink,i*10-4,-53,8,54,2);B(2,'ce7435',i*10-2.5,-52,5,52);
            B(3,gold,i*10-2.5,-52,2,50);B(3,paper,i*10-2.5,-40,5,6);
        }
    });
    var bail=paint('Bails',root,order+4,function(P,B){B(0,ink,-15,-3,30,6,2);B(1,gold,-14,-2,28,3,1);});
    place(o,x,y,s);place(bail,x,y-53*s,s);
    return function(t){place(bail,x+56*s*t,y-53*s+s*t*(121*t-75),s,t*7);};
}
var nearBail=wicket(150,-12,578,1),farBail=wicket(50,5,297,0.42);

function cricketer(isBat){
    var parts=facingGroup(),facing=1;
    function piece(name,parent,order,draw){return paint(name,parent,order,draw,parts);}
    function joint(o,x,y,s,a,sy){pose(o,facing*x,y,s,facing*(a||0),sy);}
    function limb(parent,order,length,width,c,trim){
        return piece('Joint',parent,order,function(P,B){
            B(0,ink,-width/2-1,-width/2,length+width+2,width+2,width/2);
            B(1,c,-width/2+1,1-width/2,length+width-2,width-1,width/2);
            B(2,trim,0,-width/2+1,length,width*0.22,1);
        });
    }
    function segment(o,x,y,u,v,length){
        var dx=u-x,dy=v-y;
        joint(o,x,y,Math.sqrt(dx*dx+dy*dy)/length,Math.atan2(dy,dx),1);
    }
    var person=node(isBat?'Striker':'Seam bowler'),kit=node('Strip',person);
    var c=isBat?'118f8a':'e55831',light=isBat?'47dbc6':'ffa654',dark=isBat?teal:'ae372b';
    var legs=[],arms=[],feet=[],pads=[];
    piece('Contact shadow',person,59,function(P,B,E){E(0,'373746',-8,1,54,7);E(1,deep,0,1,38,4);});
    for(var i=0;i<2;i++){
        legs.push([limb(kit,61,44,21,deep,steel),limb(kit,65,40,16,deep,steel)]);
        feet.push(piece('Trainers',kit,73,function(P,B){
            P(0,ink,[-11,-12,5,-13,21,-5,22,1,-12,1]);P(1,paper,[-9,-10,4,-11,18,-5,20,-2,-10,-2]);
            B(2,steel,-9,-8,12,3);B(2,gold,1,-5,4,2);
        }));
        if(isBat){pads.push(piece('Ribbed pads',kit,69,function(P,B,E){
            B(0,ink,-4,-11,40,22,5);B(1,paper,-3,-9,38,18,5);
            B(2,'c6bd9d',0,5,33,3);B(2,'c6bd9d',0,-2,33,1);
            B(3,steel,6,-10,3,20);B(3,steel,26,-10,3,20);
        }));}
        arms.push([limb(kit,i?93:77,31,15,c,light),limb(kit,i?96:80,30,12,'bc6740',peach)]);
    }
    var torso=piece('Match shirt',kit,83,function(P,B,E,L){
        P(0,ink,[-22,-4,-25,-51,-13,-64,12,-65,26,-53,20,1,-4,6]);
        P(1,dark,[-20,-5,-22,-50,-11,-61,12,-62,23,-52,18,-1,-4,3]);
        P(2,c,[-13,-14,-19,-53,-8,-61,12,-61,22,-50,17,-9,2,-5]);
        P(3,light,[-22,-49,-11,-62,13,-62,22,-52,9,-54,-8,-55]);
        P(3,dark,[-14,-17,14,-26,-11,-14]);B(3,'995033',-7,-75,15,17,4);
        if(isBat){L(4,paper,-6,-46,8,-46,4);L(4,paper,8,-47,-1,-28,4);}
        else {B(4,paper,-11,-44,22,4,1);B(4,paper,-6,-37,12,2);}
    });
    var head=piece(isBat?'Helmet and grille':'Cap',kit,100,function(P,B,E,L){
        E(0,ink,0,0,18,22);P(1,'bd653d',[-11,-12,14,-10,18,6,11,18,-6,13,-13,1]);
        P(2,peach,[3,-10,14,-8,17,3,12,14,6,12]);
        E(3,ink,12,0,1.8,2);E(3,ink,-5,0,1.8,2);
        P(3,ink,[8,10,15,9,12,15,6,15]);
        E(4,ink,-2,-9,20,16);B(4,ink,-21,-9,43,7,3);
        E(5,isBat?teal:dark,-2,-10,17,12);
        P(6,isBat?jade:light,[-17,-15,-10,-21,3,-21,11,-18,-2,-17,-14,-12]);
        B(6,gold,4,-9,22,4,2);
        if(isBat){
            B(6,ink,-20,-9,18,23,5);B(7,teal,-18,-8,13,19,4);
            E(8,jade,-10,1,3,3);L(8,ink,23,-6,20,16,2);L(8,ink,20,16,-4,10,2);
            L(8,ink,21,7,-3,4,1.5);L(8,ink,6,6,8,13,1.5);
        }
    });
    var bat,gloves,inHand;
    if(!isBat){
        inHand=piece('Grip',kit,111,function(P,B,E,L){
            E(0,paper,0,0,7,7);E(1,red,0,0,6,6);L(2,paper,-4,-4,4,4,1.6);
        });
    }
    if(isBat){
        bat=piece('Willow',kit,110,function(P,B,E,L){
            B(0,ink,-10,-5,37,10,4);B(1,'cb4932',-9,-3,31,6);
            P(2,ink,[17,-4,26,-10,83,-10,87,-7,87,8,80,11,26,10,17,5]);
            P(3,'d98b45',[19,-3,27,-8,84,-8,84,7,78,9,27,8,19,4]);
            P(4,'ffd585',[21,-2,27,-8,84,-8,81,3,26,4]);
            B(5,red,32,-8,13,16);B(6,ink,36,-8,4,16);B(6,paper,48,-6,31,1);
        });
        gloves=piece('Gloves',kit,118,function(P,B,E){
            E(0,ink,0,0,12,10);E(1,paper,0,0,10,8);B(2,jade,-5,-8,4,16,1);B(2,steel,2,-7,2,14,1);
        });
    }
    function animate(near,progress,swing,line){
        var wind=isBat?0:clamp(progress),walk=Math.sin(pi*wind);
        if(!isBat&&progress>2){wind=1-smooth(progress-2);}
        facing=near?1:-1;parts.face(facing);
        var step=isBat?swing:Math.sin(2*pi*wind),size=near?1:(isBat?0.45:0.48);
        var x=isBat?-69+6*swing:-63+8*wind,y=near?551:(isBat?296:307);
        if(!isBat){y+=(near?30:-18)*(1-wind);size*=1+(near?0.07:-0.06)*(1-wind);}
        place(person,near?x:-x*size,y,size,0);
        var hipX=step*5+wind*4,hipY=-83+Math.abs(step)*5+(isBat?5:0);
        var lean=isBat?0.20+swing*0.14:wind*0.12,shoulder=hipX+lean*51;
        joint(torso,hipX,hipY,1,lean);
        joint(head,shoulder+3,hipY-76,1,isBat?0.12+0.16*swing:0);
        for(var j=0;j<2;j++){
            var dir=j?1:-1,ankle=dir*(isBat?29:19)+step*(isBat?6:14)*dir;
            var footY=isBat?0:-Math.max(0,step*dir)*20;
            var knee=ankle*0.73+6+step*5;
            segment(legs[j][0],hipX+dir*10,hipY,knee,-46+footY*0.45,44);
            segment(legs[j][1],knee,-46+footY*0.45,ankle,footY-9,40);
            joint(feet[j],ankle,footY,1,footY*0.012);
            if(isBat){segment(pads[j],knee,-47,ankle,-12,34);}
        }
        var handX,handY;
        if(isBat){
            var age=clock-swingAt;
            var drive=smooth(age/0.105),follow=smooth((age-0.105)/0.20),reset=smooth((age-0.42)/0.27);
            var idle=Math.sin(clock*3)*0.036;
            var contactAngle=0;
            if(ballData){
                var hit=C.trajectory(ballData,1,near);
                var reach=Math.max(12,line-x-30-line*0.31);
                contactAngle=Math.atan2((hit.y-y)/size+68,reach);
            }
            var angle=mix(-2.02+idle,contactAngle,drive)-1.55*follow;
            handX=mix(4,30+line*0.31,drive)-5*follow;
            handY=mix(-94,-68,drive)-67*follow;
            angle=mix(angle,-2.02+idle,reset);handX=mix(handX,4,reset);handY=mix(handY,-94,reset);
            joint(bat,handX,handY,1,angle);joint(gloves,handX,handY,1,angle);
        }
        for(j=0;j<2;j++){
            var sx=shoulder+(j?-15:15)*(isBat?1:-1),sy=hipY-48;
            var hx=handX,hy=handY,ex,ey;
            if(isBat){
                ex=mix(sx,hx,0.5)+(j?-10:14);ey=mix(sy,hy,0.5)+16;
            }else{
                var theta=j?mix(1.14,-1.30,smooth(wind)):mix(1.9,4.4,walk);
                if(progress>1){theta=j?(progress<=2?-1.30+2.92*(progress-1):1.14+0.48*wind):1.9;}
                ex=sx+Math.cos(theta)*31;ey=sy+Math.sin(theta)*31;
                hx=ex+Math.cos(theta-0.45*(1-clamp(wind)))*31;hy=ey+Math.sin(theta-0.45*(1-clamp(wind)))*31;
                if(j){inHand.enabled=progress<=1&&state!=='flight'&&state!=='feedback';joint(inHand,hx,hy);}
            }
            segment(arms[j][0],sx,sy,ex,ey,31);segment(arms[j][1],ex,ey,hx,hy,30);
        }
    }
    return animate;
}
var striker=cricketer(true),seamer=cricketer(false);

var ball=paint('Leather ball',root,170,function(P,B,E,L){
    E(0,paper,0,0,8.6,8.6);E(1,'a02e1c',0,0,7.5,7.5);E(2,red,-1,-1,6.5,6.5);
    L(3,paper,-3,-7,2,7,1.6);E(3,'ffbf72',-3,-3,2,1.5);
});
var shadow=paint('Bounce shadow',root,47,function(P,B,E){E(0,'363343',0,0,10,3);});
var cue=paint('Strike brackets',root,45,function(P,B,E,L){
    [-1,1].forEach(function(s){
        L(0,gold,28*s,-11,28*s,11,3);L(0,gold,28*s,-11,17*s,-11,3);L(0,gold,28*s,11,17*s,11,3);
    });
});
function ring(name,c,order){
    return paint(name,root,order,function(P,B,E,L){
        for(var i=0;i<32;i++){
            var a=i*pi/16,b=(i+1)*pi/16;
            L(0,c,25*Math.cos(a),10*Math.sin(a),25*Math.cos(b),10*Math.sin(b),2.8);
        }
    });
}
var pitchMark=ring('Good length',ice,43),aim=ring('Line and length',gold,44);
paint('Release point',aim,45,function(P,B,E){E(0,ink,0,0,7,7);E(1,gold,0,0,5,5);});
var track=paint('Bowling line',root,42,function(P,B,E,L){
    for(var i=-4;i<=4;i++){L(0,paper,i*12-3,0,i*12+3,0,1.5);}
});
var streaks=[];
for(var n=0;n<3;n++){
    streaks.push(paint('Ball wake',root,162-n,function(P,B,E){E(0,'ffc577',0,0,4,4);}));
}
var scoreboard=paint('Score strip',root,200,function(P,B,E,L){
    B(0,ink,-165,-1,330,92,13);B(1,night,-163,0,326,87,12);
    B(2,gold,-146,0,292,3,1);B(2,'32515a',-10,12,1.5,27);
    for(var i=0;i<6;i++){B(2,'34535d',-150+i*51,49,45,23,4);}
});
place(scoreboard,0,68);
label('who',scoreboard,-118,26,13,ice);
label('score',scoreboard,-60,25,29,paper);
label('over',scoreboard,34,26,12,ice);
label('balls',scoreboard,102,25,24,gold);
for(n=0;n<6;n++){label('slot'+n,scoreboard,-127.5+n*51,60,14,paper);}
var activeSlot=paint('Next ball',scoreboard,205,function(P,B){B(0,gold,-16,0,32,3,1);});
var statusBand=paint('Chase',root,200,function(P,B){B(0,ink,-116,-13,232,26,10);});
place(statusBand,0,175);
label('target',statusBand,0,0,13,paper);
var advice=paint('Call',root,210,function(P,B){
    B(0,ink,-145,0,290,63,13);B(1,night,-143,0,286,60,12);B(2,jade,-130,15,4,30,2);
});
place(advice,0,560);
label('hint',advice,0,20,18,paper);label('note',advice,0,42,13,ice);
var toast=paint('Outcome',root,220,function(P,B){
    B(0,ink,-58,-23,116,46,9);B(1,gold,-56,-23,112,42,8);
});
label('call',toast,0,-2,18,ink);
var brand=paint('Series',root,202,function(P,B){
    B(0,ink,-142,0,284,84,13);B(1,night,-140,0,280,80,12);B(2,gold,-123,0,246,3,1);
});
place(brand,0,76);
label('brand',brand,0,25,13,ice,'G U L L Y');label('title',brand,0,52,34,gold,'CRICKET');
var card=paint('Match card',root,225,function(P,B){
    B(0,ink,-168,0,336,146,16);B(1,night,-166,0,332,142,14);B(2,jade,-24,0,48,3,1);
});
var cardTop=478;
place(card,0,cardTop);
label('heading',card,0,28,23,paper);label('detail',card,0,56,14,ice);
var button=paint('Play',card,230,function(P,B){
    B(0,'ce8933',-146,79,292,50,10);B(1,gold,-146,76,292,49,10);
});
label('action',button,0,100,19,ink);
var choices=[];
['EASY','MEDIUM','HARD'].forEach(function(s,i){
    var choice=paint(s,card,230,function(P,B){B(0,i===1?gold:teal,-48,76,96,50,9);});
    pose(choice,(i-1)*103,0);label('pace'+i,choice,0,101,15,i===1?ink:paper,s);choices.push(choice);
});
// Keep the control clear of both the game HUD and the camera controls.
var audioX=156,audioY=176;
var audioButton=paint('Audio',root,240,function(P,B,E,L){
    B(0,ink,-20,-20,40,40,12);
    B(1,paper,-11,-4,6,8,1);
    P(1,paper,[-7,-4,0,-10,0,10,-7,4]);
    L(1,paper,5,-6,9,0,2);L(1,paper,9,0,5,6,2);
});
place(audioButton,audioX,audioY);
var muteMark=paint('Muted',audioButton,243,function(P,B,E,L){
    L(0,'ff7040',-12,12,12,-12,4);
});
muteMark.enabled=false;
// LeaderboardInfo owns the text template and replaces its tags when records load.
var leaderboard=script.leaderboardInfo;
if(leaderboard){
    script.createEvent('OnStartEvent').bind(function(){
        var line=leaderboard.texts && leaderboard.texts[0];
        if(!line)return;
        var strip=paint('Friend standings',brand,203,function(P,B){
            B(0,night,-130,-13,260,26,9);
        });
        pose(strip,0,102);
        line.getSceneObject().setParent(strip);
        styleLabel(line,0,0,13,ice,340);
    });
}
function submitResult(score){
    if(!leaderboard || !global.deviceInfoSystem)return;
    if(global.deviceInfoSystem.isEditor()){
        print('Gully Cricket completed | local preview only | score='+score);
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
var levels=['Easy','Medium','Hard'],best={};
var store=null;
try{store=global.persistentStorageSystem&&global.persistentStorageSystem.store;}catch(e){}
function scoreKey(level){return 'powerplayRunsV1'+level;}
levels.forEach(function(level){
    best[level]=-1;
    try{if(store&&store.has(scoreKey(level))){best[level]=store.getInt(scoreKey(level));}}catch(e){}
});
function saveScore(){
    var innings=match.innings[match.first==='YOU'?0:1],level=match.level;
    submitResult(innings.runs);
    if(innings.runs<=best[level]){return;}
    best[level]=innings.runs;
    try{if(store){store.putInt(scoreKey(level),innings.runs);}}catch(e){}
}
function menu(){return ['home','difficulty','toss','interval','result'].indexOf(state)>=0;}
function screen(s){state=s;phaseTime=0;drawUI();}
function drawUI(){
    var show=menu(),choose=state==='difficulty';

    card.enabled=brand.enabled=show;scoreboard.enabled=statusBand.enabled=advice.enabled=!show;
    button.enabled=!choose;choices.forEach(function(o){o.enabled=choose;});
    toast.enabled=state==='feedback';
    if(show){
        var title,info,action;
        if(state==='home'){
            var high=Math.max(best.Easy,best.Medium,best.Hard);
            title='Street cricket';info=high<0?'Two overs each  /  Bat and bowl':'Two overs each  /  Best  '+high+' runs';
            action='PLAY MATCH';
        }
        if(choose){title='Choose difficulty';info='Faster deliveries, tighter timing';action='';}
        if(state==='toss'||state==='interval'){
            title=state==='toss'?(batting?'You bat first':'You bowl first'):'Target  '+match.target;
            info=batting?'Tap as the ball enters the brackets':'Tap when gold overlaps the green ring';
            action=batting?'START BATTING':'START BOWLING';
        }
        if(state==='result'){
            var a=match.innings[0],b=match.innings[1];
            title=match.result.winner==='TIE'?'Match tied':(match.result.winner==='YOU'?'You won ':'CPU won ')+match.result.margin;
            info=a.team+'  '+a.runs+'/'+a.wickets+'  ('+C.overs(a.balls)+')     '+b.team+'  '+b.runs+'/'+b.wickets+'  ('+C.overs(b.balls)+')';
            action='PLAY AGAIN';
        }
        say('heading',title);say('detail',info);say('action',action);return;
    }
    var s=match.current(),done=state==='feedback',history=s.history.filter(function(o){return !o.extra;});
    var filled=s.balls%6;
    if(done&&s.balls&&filled===0&&!last.extra){filled=6;}
    say('who',s.team);say('score',s.runs+'/'+s.wickets);say('over','OVERS');say('balls',C.overs(s.balls)+' / 2');
    for(var i=0;i<6;i++){
        var d=history[s.balls-filled+i],t=texts['slot'+i];
        say('slot'+i,d?(d.token==='0'?'•':d.token):'');
        t.textFill.color=color(d&&d.wicket?'ff9370':d&&d.runs>=4?gold:paper);
    }
    activeSlot.enabled=filled!==6&&!match.isOver();pose(activeSlot,-127.5+filled*51,74);
    say('target',(s.freeHit?'FREE HIT   ':batting?'BAT   ':'BOWL   ')+(match.target?
        'Need '+Math.max(0,match.target-s.runs)+' off '+(12-s.balls):'1st innings'));
    var titleText=batting?'Tap at the crease':state==='bowl'?'Tap to release':'Bowling';
    var caption=batting?'Time the bounce into the gold marks':'Match the gold and green rings';
    if(state==='flight'||state==='runup'){
        if(!batting){titleText='Ball in play';caption='Watch the bounce';}
        else if(shot!==null){titleText='Swing';caption='';}
    }
    if(done){
        var runs=last.runs;
        say('call',last.wicket?'OUT':last.extra==='wide'?'WIDE':last.extra?'NO BALL':runs===6?'SIX':runs===4?'FOUR':runs?'+'+runs:'DOT');
        titleText=last.extra?'+'+(1+runs)+'  /  Extra':last.wicket?'Wicket':runs===0?'Dot ball':runs+(runs===1?' run':' runs');
        caption=last.extra==='noBall'&&!match.isOver()?'Free hit next ball':grade;
        if(last.wicket){caption=(bowled()?'Bowled':'Caught')+'  /  '+grade;}
    }
    say('hint',titleText);say('note',caption);
}

function switchEnd(bat){
    batting=bat;streetEnds.face(bat?1:-1);
    swingAt=-10;last=null;ballData=null;shot=null;
}
function nextBall(){
    shot=null;last=null;outcome=null;grade='';swingAt=-10;
    ballData=C.delivery(match.level,Math.random);
    meterPhase=Math.random()<0.5?-pi/2:pi/2;
    screen(batting?'runup':'bowl');
}
function marker(){
    return Math.sin(meterPhase+phaseTime*C.LEVELS[match.level].meter*3);
}
function bowled(){return Math.abs(ballData.line+12)<12;}
function finishDelivery(){
    var delta=shot===null?null:shot-ballData.duration;
    if(batting){
        outcome=C.strike(ballData,delta,match.level,Math.random);
        grade=C.timing(delta,match.level);
    }else{
        grade=Math.abs(offset)<0.22?'On the spot':Math.abs(offset)<0.58?'Good line':'Loose line';
    }
    last=match.deliver(outcome);
    contact=C.trajectory(ballData,1,batting);
    shotSide=batting?(delta<0?-1:1):(offset<0?1:-1);
    if(last.wicket){sound('wicket');}
    else if(last.runs>=4){sound('boundary');}
    else if(!outcome.miss&&last.extra!=='wide'){sound('hit');}
    screen('feedback');
}
function tap(x,y){
    if(Math.abs(x-audioX)<22&&Math.abs(y-audioY)<=22){
        muted=!muted;muteMark.enabled=muted;return;
    }
    if(menu()){
        if(Math.abs(y-(cardTop+100))>28||Math.abs(x)>151){return;}
        if(state==='home'||state==='result'){match=null;switchEnd(true);screen('difficulty');}
        else if(state==='difficulty'){
            var index=Math.round(x/103)+1;
            if(Math.abs(x-(index-1)*103)>48){return;}
            match=new C.Match(levels[index]);
            switchEnd(match.first==='YOU');screen('toss');sound('hit');
        }else{
            if(state==='interval'){match.resume();}
            nextBall();
        }
        return;
    }
    if(state==='bowl'){
        offset=marker();outcome=C.release(ballData,offset,match.level,Math.random);screen('runup');
    }else if(state==='flight'&&batting&&shot===null){
        shot=phaseTime;
        swingAt=clock+Math.max(0,ballData.duration-shot-0.105)*0.65;
        drawUI();
    }
}
script.createEvent('TouchStartEvent').bind(function(e){
    var p=script.camera.screenSpaceToWorldSpace(e.getTouchPosition(),40);
    tap(40*p.x,400-40*p.y);
});
function drawBall(){
    var flight=state==='flight',done=state==='feedback',aiming=state==='bowl';
    var wind=state==='runup'?smooth(phaseTime/0.59):flight?1+smooth(phaseTime/0.32):done?2+clamp(phaseTime/0.62):0;
    var age=clock-swingAt,swing=smooth(age/0.11)*(1-smooth((age-0.36)/0.33));
    striker(batting,0,swing,ballData?ballData.line:0);seamer(!batting,wind,0,0);
    var broken=done&&last.wicket&&bowled()?clamp((phaseTime-0.13)*2.6):0;
    nearBail(batting?broken:0);farBail(batting?0:broken);
    var live=!menu(),d=ballData;
    cue.enabled=live&&batting&&!done;
    pitchMark.enabled=track.enabled=aiming;
    aim.enabled=aiming||(!batting&&(state==='runup'||(flight&&phaseTime<d.duration*d.bounce)));
    if(aim.enabled){
        var target=aiming?{line:marker()*58,bounce:0.66+marker()*0.12,curve:d.curve*0.45}:d;
        var mark=C.trajectory(target,target.bounce,false);
        var center=C.trajectory({line:0,bounce:0.66,curve:target.curve},0.66,false);
        place(aim,mark.x,mark.ground,0.52);
        place(pitchMark,center.x,center.ground,0.96);
        place(track,center.x,center.ground,0.8);
        if(aiming){say('hint',Math.abs(marker())<0.22?'Release now':'Tap to release');}
    }
    if(cue.enabled){
        var hit=C.trajectory(d,1,true);
        place(cue,hit.x,hit.y,1);
    }
    ball.enabled=shadow.enabled=flight||done;
    var p=flight?phaseTime/d.duration:0,b;
    // Slow the last few centimetres through the reaction window. Keep moving
    // until contact even when a late tap starts the swing after the cue.
    if(flight&&batting&&p>0.945){
        var end=shot===null?d.duration+C.LEVELS[match.level].good:Math.max(d.duration,shot+0.105);
        var remaining=clamp((end-phaseTime)/(end-d.duration*0.945));
        p=1-0.055*remaining*remaining;
    }
    if(flight){b=C.trajectory(d,p,batting);}
    if(done){
        var caught=last.wicket&&!bowled();
        var t=clamp(phaseTime/0.9),hitAway=last.runs>0||caught,loft=last.runs>=4;
        var distance=loft?288:145,rise=last.runs===6?280:last.runs===4?84:34;
        if(caught){distance=239;rise=145;}
        var factor=batting?1-0.63*t:1+1.9*t;
        var gy=mix(contact.ground,batting?282:688,t);
        if(hitAway){
            b={x:contact.x+shotSide*distance*t,ground:gy,scale:contact.scale*factor,
                y:gy-(contact.ground-contact.y)*(1-t)-rise*4*t*(1-t)};
        }else{
            var miss=outcome.miss||last.extra==='wide'||last.wicket;
            var travel=miss?(batting?210:-76):(batting?-70:42);
            b={x:contact.x+(miss?0:shotSide*64*t),ground:contact.ground+travel*t,
                y:contact.y+travel*t+(contact.ground-contact.y)*clamp(t*3)-7,
                scale:contact.scale*(1+(batting?0.22:-0.31)*t)};
        }
        place(toast,batting?96:88,batting?387:422,1+0.12*Math.sin(pi*clamp(phaseTime/0.18)));
    }
    if(flight||done){
        place(ball,b.x,b.y,b.scale,clock*13);
        place(shadow,b.x,b.ground,b.scale);
    }
    for(var j=0;j<streaks.length;j++){
        var o=streaks[j];o.enabled=flight&&p>0.05&&p<1;
        if(o.enabled){
            var q=C.trajectory(d,p-0.016*(j+1),batting);
            place(o,q.x,q.y,q.scale*(0.82-j*0.2));
        }
    }
}
script.createEvent('UpdateEvent').bind(function(){
    var dt=Math.min(getDeltaTime(),0.05);clock+=dt;phaseTime+=dt;
    var view=script.camera.getOrthographicSize();
    if(view.x>0&&view.y>0){
        var fit=Math.max(9.6/view.x,20/view.y);
        if(Math.abs(fit-1)>0.001){script.camera.size*=fit;}
    }
    if(state==='runup'&&phaseTime>=0.59){screen('flight');}
    if(state==='flight'){
        var d=ballData.duration;
        if(!batting&&shot===null&&phaseTime>=d-0.105&&ballData.extra!=='wide'){
            shot=phaseTime;swingAt=clock;
        }
        var deadline=batting&&shot===null?d+C.LEVELS[match.level].good:d;
        if(batting&&shot!==null){deadline=Math.max(d,shot+0.105);}
        if(phaseTime>=deadline){finishDelivery();}
    }else if(state==='feedback'&&phaseTime>=1.02){
        if(match.phase==='interval'){switchEnd(match.innings[1].team==='YOU');screen('interval');}
        else if(match.phase==='result'){saveScore();screen('result');sound('boundary');}
        else {nextBall();}
    }
    drawBall();
});
drawUI();drawBall();
