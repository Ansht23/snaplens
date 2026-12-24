//@component
//@input Asset.Material sprite
//@input Asset.Texture burst
//@input Asset.Texture art
//@input Asset.Texture photo
//@input Asset.Texture tiles

// Advance once per touch-down, regardless of frame rate or display size.
var FINAL_SLICE=72, slices=0;
var dirty=true, settled=false;
var camera=script.getSceneObject().getComponent("Component.Camera");
var lastTap=-100,viewScale=1,W=1000,H=1800,unit=1;
var PI=Math.PI;
function clamp(n){return Math.min(1,Math.max(0,n));}
function Batch(name,texture,order,dimX,dimY){
    var mesh=new MeshBuilder([{name:"position",components:3},{name:"normal",components:3},{name:"texture0",components:2}]);
    mesh.topology=MeshTopology.Triangles;
    mesh.indexType=MeshIndexType.UInt16;
    var obj=global.scene.createSceneObject(name);
    var visual=obj.createComponent("Component.RenderMeshVisual");
    visual.mainMaterial=script.sprite.clone();
    visual.mainPass.baseTex=texture;
    visual.mainPass.baseColor=new vec4(1,1,1,1);
    visual.setRenderOrder(order);
    var vertex=[],index=[],angle=0,scale=1,centerY=0,cs=1,sn=0;
    this.pose=function(a,s,y){angle=a;scale=s;centerY=y;cs=Math.cos(angle);sn=Math.sin(angle);};
    function point(x,y,u,v){
        vertex.push((cs*x-sn*y)*viewScale*scale,-((sn*x+cs*y)*scale+centerY)*viewScale,0,0,0,1,u/dimX,1-v/dimY);
    }
    this.rect=function(x,y,w,h,u,v,tw,th){
        if(w<=0||h<=0)return;
        var i=vertex.length/8;
        point(x,y,u,v);point(x,y+h,u,v+th);point(x+w,y+h,u+tw,v+th);point(x+w,y,u+tw,v);
        index.push(i,i+1,i+2,i,i+2,i+3);
    };
    this.alpha=function(a){visual.mainPass.baseColor=new vec4(1,1,1,a);};
    this.flush=function(){
        obj.enabled=vertex.length>0;
        if(!obj.enabled)return;
        if(mesh.getIndicesCount())mesh.eraseIndices(0,mesh.getIndicesCount());
        if(mesh.getVerticesCount())mesh.eraseVertices(0,mesh.getVerticesCount());
        mesh.appendVerticesInterleaved(vertex);mesh.appendIndices(index);
        mesh.updateMesh();
        if(!visual.mesh)visual.mesh=mesh.getMesh();
        vertex.length=0;index.length=0;
    };
}
var intro=new Batch("Sunburst",script.burst,1,768,1366);
var knife=new Batch("Slice",script.art,4,1024,1024);
var ui=new Batch("Prompts",script.art,5,1024,1024);
// All mosaic stages are baked into a single 4 x 3 atlas. At most two
// adjoining rectangles are visible, even during the finest pass.
var grid=new Batch("Mosaic",script.tiles,2,1024,1536);
var PHOTO_W=235, PHOTO_H=382, FOCUS_X=116, FOCUS_Y=165;
var photo=new Batch("Photo",script.photo,3,PHOTO_W,PHOTO_H);
function passFor(count){
    var level=0,n=1;
    while(count>=n){
        count-=n;
        level++;
        if(level%2===0)n*=2;
    }
    return {level:level,vertical:level%2===1,split:count/n,line:(count+.5)/n};
}
function tileRegion(level,x,y,w,h){
    var u=256*(level%4),v=512*Math.floor(level/4);
    grid.rect((x-.5)*W,(y-.5)*H,w*W,h*H,u+.5+255*x,v+.5+511*y,255*w,511*h);
}
function drawBoard(){
    if(slices===FINAL_SLICE){
        // Use the original image and preserve its aspect ratio at every phone size.
        var scale=Math.max(W/PHOTO_W,H/PHOTO_H);
        var w=W/scale,h=H/scale;
        var l=Math.max(0,Math.min(PHOTO_W-w,FOCUS_X-w/2));
        var t=Math.max(0,Math.min(PHOTO_H-h,FOCUS_Y-h/2));
        photo.rect(-W/2,-H/2,W,H,l,t,w,h);
    }else if(slices>0){
        var p=passFor(slices),q=p.split;
        if(p.vertical){
            tileRegion(p.level,q,0,1-q,1);
            if(q>0)tileRegion(p.level+1,0,0,q,1);
        }else{
            tileRegion(p.level,0,q,1,1-q);
            if(q>0)tileRegion(p.level+1,0,0,1,q);
        }
    }
    grid.flush();
    photo.flush();
}
function spark(x,y,r,gold){
    ui.rect(x-r,y-1.2*r,r*2,r*2.4,gold?850:32,408,140,174);
}
function button(index,y,width){
    ui.rect(-width*.5,y-width*.1515,width,width*.303,340*index,904,340,103);
}
function drawCut(prev,age){
    // The edge falls onto the new seam and lifts away after the slice.
    var duration=.33;
    if(age>=duration)return;
    var k=clamp(age/duration);
    var distance=prev.vertical?H:W;
    var line=(prev.line-.5)*(prev.vertical?-W:H);
    var length=distance*1.025,thickness=unit*(84-26*Math.sin(PI*k));
    var offset=line-18*unit*Math.pow(2*k-1,2);
    knife.pose(prev.vertical?PI*.5:0,1,0);
    knife.alpha(1-clamp((k-.54)/.46));
    knife.rect(-length*.50,offset-.705*thickness,length,thickness,0,811,1024,78);
    ui.pose(prev.vertical?PI*.5:0,1,0);
    spark(-distance*.28+k*52*unit,line-k*73*unit,38*(1-k)*unit,false);
    spark(distance*.29-k*44*unit,line+k*49*unit,31*(1-k)*unit,true);
    ui.pose(0,1,0);
}
function drawGame(age){
    if(slices===FINAL_SLICE){
        if(age>=.9)button(2,H*.29,365*unit);
        return;
    }
    drawCut(passFor(slices-1),age);
    var titleWidth=unit*764;
    ui.rect(-titleWidth*.5,-H*.304-titleWidth*.121,titleWidth,titleWidth*.242,0,0,1024,248);
    button(1,H*.28,(444-23*(1-clamp(age/.17)))*unit);
}
function drawIntro(now){
    intro.rect(-W/2,-H/2,W,H,0,0,768,1366);
    var w=unit*986;
    ui.rect(-w/2,-H*.266-w*.121,w,w*.242,0,0,1024,248);
    var hover=Math.sin(now*2.65);
    ui.pose(.076*hover,unit*(1+.024*hover),-H*.005+hover*unit*13);
    ui.rect(-240,-283,480,566,296,256,432,510);
    ui.pose(0,unit,0);
    spark(-321,-182,31+9*hover,true);spark(313,120,23-7*hover,false);
    spark(-285,168,16-4*hover,false);spark(261,-236,18+7*hover,true);
    ui.pose(0,1,0);
    button(0,H*.248,unit*(549+13*Math.sin(4*now)));
}
global.touchSystem.touchBlocking=true;
script.createEvent("TouchStartEvent").bind(function(e){
    var now=getTime();
    if(slices===FINAL_SLICE){
        // Ignore follow-through taps. Only the replay control can restart the Lens.
        var p=e.getTouchPosition();
        if(now-lastTap<.9||Math.abs(p.x-.5)*W>222*unit||Math.abs(p.y-.79)*H>85*unit)return;
        slices=0;
    }else{
        slices++;
    }
    lastTap=now;
    dirty=true;
});
script.createEvent("UpdateEvent").bind(function(){
    var extent=camera.getOrthographicSize();
    if(extent.x<=0||extent.y<=0)return;
    var nextScale=extent.x/1000,nextH=extent.y/nextScale;
    if(nextScale!==viewScale||nextH!==H)dirty=true;
    if(slices>0&&settled&&!dirty)return;
    viewScale=nextScale;H=nextH;
    unit=Math.min(1,H/1550);
    var now=getTime(),age=now-lastTap;
    if(dirty){drawBoard();dirty=false;}
    if(slices===0)drawIntro(now);
    else drawGame(age);
    intro.flush();knife.flush();ui.flush();
    settled=slices>0&&age>=(slices===FINAL_SLICE ? .9 : .33);
});
