//@component
//@input Asset.Material sprite
//@input Asset.Texture burst
//@input Asset.Texture art
//@input Asset.Texture photo

// Each cut subdivides source-pixel rectangles. There is no score or tap limit.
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
var pixels,display,picture,sourceWidth,sourceHeight,sourceData,outputData;
var photoW,photoH,left,bottom,axes,pass,cut,started=false;
var shading={};
function loadPhoto(){
    sourceWidth=script.photo.getWidth();
    sourceHeight=script.photo.getHeight();
    if(sourceWidth<1||sourceHeight<1)return;
    // The only input is the local gorilla JPEG. Read once, then reuse the copy.
    pixels=ProceduralTextureProvider.createFromTexture(script.photo);
    sourceData=new Uint8Array(sourceWidth*sourceHeight*4);
    pixels.control.getPixels(0,0,sourceWidth,sourceHeight,sourceData);
    outputData=new Uint8Array(sourceData.length);
    display=ProceduralTextureProvider.createWithFormat(sourceWidth,sourceHeight,TextureFormat.RGBA8Unorm);
    picture=new Batch("Photo mosaic",display,2,sourceWidth,sourceHeight);
}
function prepare(){
    // Crop to cover the viewport, keeping the nose and hand in focus.
    var scale=Math.max(W/sourceWidth,H/sourceHeight);
    photoW=Math.max(1,Math.min(sourceWidth,Math.round(W/scale)));
    photoH=Math.max(1,Math.min(sourceHeight,Math.round(H/scale)));
    left=Math.max(0,Math.min(sourceWidth-photoW,Math.round(sourceWidth*260/612-photoW/2)));
    bottom=Math.max(0,Math.min(sourceHeight-photoH,Math.round(sourceHeight*244/459-photoH/2)));
    axes=[[[left,left+photoW]],[[bottom,bottom+photoH]]];
    // Initialize the margins to avoid transparent fringes with bilinear filtering.
    outputData.set(sourceData);
    pass=nextPass(photoH>=photoW?1:0);
    started=true;
}
function nextPass(axis){
    for(var k=0;k<2;k++,axis=1-axis){
        var bands=axes[axis],pending=[];
        for(var i=0;i<bands.length;i++)if(bands[i][1]-bands[i][0]>1)pending.push(bands[i]);
        if(pending.length){
            // Narrower strips can be sliced together as the grid becomes finer.
            var group=Math.max(1,Math.round(.58*Math.pow(bands.length,2/3)));
            return {axis:axis,pending:pending,index:0,group:group};
        }
    }
    return null;
}
// Cache the bevel per tile size. The edge disappears at fine resolutions.
function lightMap(w,h){
    var key=w+"x"+h;
    if(shading[key])return shading[key];
    var d=Math.min(w,h),radius=Math.min(14,d*.2);
    var result=new Uint8Array(w*h),strength=clamp((d-2)/9);
    for(var y=0;y<h;y++)for(var x=0;x<w;x++){
        var dx=Math.max(0,radius-Math.min(x+.5,w-x-.5));
        var dy=Math.max(0,radius-Math.min(y+.5,h-y-.5));
        var depth=Math.sqrt(dx*dx+dy*dy)/radius;
        var light=depth>1?-.73:depth*(-.25+((x<w/2 ? .31:-.31)*dx+(y<h/2?-.83:.78)*dy)*.4/radius);
        result[y*w+x]=Math.round(128*(1+strength*light));
    }
    shading[key]=result;
    return result;
}
function paint(xs,ys){
    var w=xs[1]-xs[0],h=ys[1]-ys[0],i,x,y;
    var r=0,g=0,b=0;
    var start=(ys[0]*sourceWidth+xs[0])*4;
    if(w===1&&h===1){
        outputData[start]=sourceData[start];outputData[start+1]=sourceData[start+1];
        outputData[start+2]=sourceData[start+2];outputData[start+3]=sourceData[start+3];
        return;
    }
    for(y=0;y<h;y++){
        i=start+y*sourceWidth*4;
        for(x=0;x<w;x++,i+=4){
            r+=sourceData[i];g+=sourceData[i+1];b+=sourceData[i+2];
        }
    }
    var factor=1/(w*h);
    r=Math.round(r*factor);g=Math.round(g*factor);b=Math.round(b*factor);
    var bevel=w>2&&h>2?lightMap(w,h):null;
    for(y=0;y<h;y++){
        i=start+y*sourceWidth*4;
        for(x=0;x<w;x++,i+=4){
            var m=bevel?bevel[y*w+x]:128;
            outputData[i]=Math.min(255,(r*m)>>7);
            outputData[i+1]=Math.min(255,(g*m)>>7);
            outputData[i+2]=Math.min(255,(b*m)>>7);
        }
    }
}
function subdivide(){
    var axis=pass.axis,across=axes[1-axis];
    var end=Math.min(pass.pending.length,pass.index+pass.group);
    var first=pass.pending[pass.index][0],last=pass.pending[end-1][1];
    var line=axis===0?((first+last)/2-left)/photoW:1-((first+last)/2-bottom)/photoH;
    cut={vertical:axis===0,line:line};
    while(pass.index<end){
        var band=pass.pending[pass.index++],mid=Math.floor((band[0]+band[1])/2);
        var other=[mid,band[1]];
        band[1]=mid;
        axes[axis].push(other);
        for(var j=0;j<across.length;j++){
            if(axis===0){paint(band,across[j]);paint(other,across[j]);}
            else{paint(across[j],band);paint(across[j],other);}
        }
    }
    display.control.setPixels(0,0,sourceWidth,sourceHeight,outputData);
    if(pass.index===pass.pending.length){
        axes[axis].sort(function(a,b){return a[0]-b[0];});
        pass=nextPass(1-axis);
    }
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
    // Keep the very same texture on screen from the first split to the last pixel.
    picture.rect(-W*.5,-H*.5,W,H,left,sourceHeight-bottom-photoH,photoW,photoH);
    drawCut(cut,age);
    if(!pass){
        if(age>.9)button(2,H*.29,365*unit);
        return;
    }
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
    if(!picture)return;
    var now=getTime();
    if(started&&!pass){
        var p=e.getTouchPosition();
        if(now-lastTap<=.9||Math.abs(p.x-.5)*W>222*unit||Math.abs(p.y-.79)*H>85*unit)return;
        started=false;
        return;
    }
    if(!started)prepare();
    if(pass)subdivide();
    lastTap=now;
});
script.createEvent("UpdateEvent").bind(function(){
    var extent=camera.getOrthographicSize();
    if(extent.x<=0||extent.y<=0)return;
    viewScale=extent.x/1000;
    W=1000;H=extent.y/viewScale;
    unit=Math.min(W/1000,H/1550);
    if(!picture)loadPhoto();
    var now=getTime();
    if(!started)drawIntro(now);
    else drawGame(now-lastTap);
    intro.flush();if(picture)picture.flush();knife.flush();ui.flush();
});
