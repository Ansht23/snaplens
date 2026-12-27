// Love Thread | screen-space Snapchat Lens
var cameraObject = script.getSceneObject();
var ivory = new vec4(1,.98,.93,1), gold = new vec4(1,.83,.49,1);
var yellow=new vec4(1,.94,0,1), red=new vec4(1,0,.025,1);
function place(item,x,y,w,h){
    item.st.anchors = Rect.create(x-w/2,x+w/2,y-h/2,y+h/2);
}
function label(name,text,x,y,w,h,color,bg,order){
    var obj=global.scene.createSceneObject(name);
    obj.setParent(cameraObject);
    var st=obj.createComponent("Component.ScreenTransform");
    st.offsets=Rect.create(0,0,0,0);
    var t=obj.createComponent("Component.Text");
    var item={st:st,t:t,obj:obj};
    place(item,x,y,w,h);
    t.text=text;
    t.sizeToFit=true;
    t.horizontalOverflow=HorizontalOverflow.Shrink;
    t.verticalOverflow=VerticalOverflow.Shrink;
    t.textFill.color=color;
    t.setRenderOrder(order);
    if(bg){
        t.backgroundSettings.enabled=true;
        t.backgroundSettings.fill.color=bg;
        t.backgroundSettings.cornerRadius=.25;
    }
    return item;
}
var pools=[
 "Male|Female",null,null,null,
 "Cool|Calm|Lovely|Kind|Bold|Cheerful|Witty|Caring|Loyal|Gentle|Funny|Playful|Curious|Adventurous|Patient|Charming|Romantic|Creative|Thoughtful|Confident|Dreamy|Shy|Outgoing|Honest|Generous|Optimistic|Easygoing|Ambitious|Spontaneous|Quiet",
 "Singing|Dancing|Acting|Drawing|Cooking|Baking|Painting|Sculpting|Guitar|Piano|Violin|Drums|Flute|Rap|Beatboxing|Comedy|Poetry|Writing|Storytelling|Photography|Filmmaking|Magic tricks|Juggling|Coding|Chess|Origami|Calligraphy|Gymnastics|Swimming|Football|Cricket|Tennis|Skating|Surfing|Parkour|Knitting|Pottery|Design|Mimicry|Salsa",
 "Doctor|Nurse|Paramedic|Dentist|Pharmacist|Surgeon|Midwife|Vet|Therapist|Dietitian|Psychologist|Optician|Physicist|Chemist|Biologist|Astronomer|Geologist|Researcher|Historian|Archaeologist|Teacher|Professor|Tutor|Librarian|Translator|Interpreter|Journalist|Editor|Author|Poet|Actor|Singer|Dancer|Musician|DJ|Composer|Producer|Director|Photographer|Animator|Illustrator|Painter|Sculptor|Art dealer|Designer|Stylist|Model|Makeup artist|Barber|Hairdresser|Tailor|Weaver|Jeweller|Potter|Craft artist|Florist|Gardener|Farmer|Fisher|Beekeeper|Park ranger|Forester|Diver|Sailor|Ship captain|Pilot|Cabin crew|Train driver|Bus driver|Taxi driver|Truck driver|Courier|Tour guide|Hotelier|Chef|Baker|Barista|Chocolatier|Butcher|Grocer|Shopkeeper|Trader|Manager|Accountant|Banker|Economist|Auditor|Consultant|Recruiter|Founder|Sales agent|Real estate agent|Lawyer|Judge|Diplomat|Civil servant|Social worker|Firefighter|Police officer|Lifeguard|Athlete|Coach|Referee|Yoga teacher|Architect|Surveyor|Town planner|Engineer|Mechanic|Electrician|Plumber|Welder|Builder|Carpenter|Mason|Technician|Developer|Data analyst|Game designer|IT specialist|Web designer|UX designer|Roboticist|Astronaut|Marine biologist|Meteorologist|Winemaker|Tea grower|Silversmith|Podcast host|Art director|Curator|Archivist|Watchmaker|Shoemaker|Appraiser|Bookkeeper|Brewmaster|Counsellor|Zookeeper|Dog trainer|Sound engineer|Stunt artist|Cartographer|Arborist|Perfumer|Magician|Comedian|Ballet dancer|Content creator",
 "Hiking|Travel|Reading|Gaming|Cycling|Yoga|Gardening|Stargazing|Fishing|Running|Camping|Anime|Movies|Podcasts|Collecting|Volleyball|Basketball|Climbing|Skiing|Kayaking|Birdwatching|Puzzles|Karaoke|Board games|Journaling|DIY crafts|Meditation|Driving|Badminton|Snorkelling"
].map(function(s){return s?s.split("|"):null;});
function between(lo,hi){return lo+Math.floor(Math.random()*(hi-lo+1));}
function roll(i){
    if(i===1)return between(15,115)+" years";
    if(i===2)return between(140,235)+" cm";
    if(i===3)return between(50,250)+" kg";
    return pools[i][between(0,pools[i].length-1)];
}
var names=["Gender","Age","Height","Weight","Nature","Talent","Profession","Hobby"];
var ruby=new vec4(.94,.035,.085,.98), ink=new vec4(.57,.008,.035,.94);
function style(item,weight,italic){
    item.t.weight=weight;
    item.t.italic=italic;
    return item;
}
// Twin winged hearts and Cupid's arrow frame the two-line title.
var honey=new vec4(1,.73,.18,1), blush=new vec4(1,.81,.81,1);
function ornament(name,glyph,x,y,w,h,color,angle,order){
    var item=label(name,glyph,x,y,w,h,color,null,order);
    item.st.rotation=quat.angleAxis(angle,new vec3(0,0,1));
    return item;
}
function stroke(name,x,y,width,height,angle,color,order){
    var bar=ornament(name,"\u2588",x,y,.12,.12,color,angle,order);
    bar.st.scale=new vec3(width/.12,height/.109,1);
    return bar;
}
var topLine=style(label("Title lead","  Who'll be my  ",0,.842,.94,.074,ivory,ink,5),700,true);
var bottomLine=style(label("Title question","  life partner?  ",0,.762,1.15,.099,ivory,ruby,5),900,false);
var feathers=[], flutterTime=0;
function wingedHeart(side){
    var base=side*.673;
    for(var feather=0;feather<3;feather++){
        var plume=ornament("Wing feather","\u25cf",base+side*(.119-.023*feather),.833-.028*feather,.105,.065,ivory,side*(.45-.12*feather),3);
        plume.st.scale=new vec3(3.3-.4*feather,.81,1);
        plume.t.outlineSettings.enabled=true;
        plume.t.outlineSettings.fill.color=blush;
        plume.t.outlineSettings.size=.04;
        feathers.push({item:plume,side:side,angle:.45-.12*feather});
    }
    var gem=ornament("Cupid heart","\u2665",base,.792,.244,.146,red,side*.19,5);
    gem.t.outlineSettings.enabled=true;
    gem.t.outlineSettings.fill.color=ivory;
    gem.t.outlineSettings.size=.062;
    ornament("Glint","\u2666",base-.029,.806,.036,.026,ivory,0,6);
}
wingedHeart(-1);
wingedHeart(1);
stroke("Golden arrow",0,.696,1.23,.006,0,honey,4);
for(var n=0;n<3;n++){
    stroke("Upper fletching",-.605+n*.044,.705,.061,.007,-.55,honey,4);
    stroke("Lower fletching",-.605+n*.044,.687,.061,.007,.55,honey,4);
}
ornament("Heart arrowhead","\u2665",.629,.696,.109,.066,honey,Math.PI/2,5);
var hint=style(label("Prompt","  Tap to spin  ",0,-.678,1.45,.068,ivory,ink,5),700,false);
var slots=[],cards=[],start=.568,gap=.159,x=-.881,cx=-.502;
for(var j=0;j<names.length;j++){
    var y=start-j*gap;
    var card=label("Tile "+j,"MMMM",cx,y+.024,.612,.126,new vec4(0,0,0,0),ink,1);
    cards.push(card);
    style(label(names[j],names[j],cx,y+.049,.48,.044,gold,null,2),400,true);
    slots.push(style(label("Reel "+j,"?",cx,y,.508,.061,ivory,null,3),800,false));
}
var cord=label("Yellow thread","\u2588",x,start,.12,.12,yellow,null,0);
var pin=label("Pin","\u25c6",x,.67,.075,.05,yellow,null,4);
var bob=label("Pendant","\u2665",x,start,.231,.149,red,null,6);
bob.t.outlineSettings.enabled=true;
bob.t.outlineSettings.fill.color=ivory;
bob.t.outlineSettings.size=.065;
var hearts=[];
var colors=[red,new vec4(1,.14,.31,1),new vec4(1,.36,.53,1)];
for(var k=0;k<144;k++){
    var heart=label("Heart "+k,"\u2665",0,-1.1,.1,.06,colors[k%3],null,7);
    heart.obj.enabled=false;
    var row=Math.floor(k/12),col=k%12;
    heart.delay=row*.158+Math.random()*.14;
    heart.duration=2.05+Math.random()*.56;
    heart.lane=-.92+col*1.84/11+(Math.random()-.5)*.07;
    heart.size=.074+Math.random()*.106;
    hearts.push(heart);
}
var running=false,elapsed=0,locked=0,values=[],lastTick=-1,burst=-1;
function move(y){
    var length=.67-y;
    place(cord,x,.67-length/2,.12,.12);
    cord.st.scale=new vec3(.09,length/.109,1);
    place(bob,x,y,.231,.149);
}
move(.605);
function begin(){
    if(running)return;
    elapsed=0;locked=0;running=true;lastTick=-1;burst=-1;
    hearts.forEach(function(s){s.obj.enabled=false;});
    hint.obj.enabled=false;
    for(var i=0;i<slots.length;i++){
        values[i]=roll(i);
        slots[i].t.text="?";
        cards[i].t.backgroundSettings.fill.color=ink;
    }
}
script.createEvent("TapEvent").bind(begin);
script.createEvent("SnapRecordStartEvent").bind(begin);
script.createEvent("UpdateEvent").bind(function(e){
    var dt=e.getDeltaTime();
    flutterTime+=dt;
    var flutter=.13*Math.sin(flutterTime*4.2);
    for(var w=0;w<feathers.length;w++){
        var wing=feathers[w];
        wing.item.st.rotation=quat.angleAxis(wing.side*(wing.angle+flutter),new vec3(0,0,1));
    }
    if(burst>=0){
        burst+=dt;
        var pending=false;
        hearts.forEach(function(h,i){
            var p=(burst-h.delay)/h.duration;
            if(p<1)pending=true;
            h.obj.enabled=p>=0 && p<1;
            if(!h.obj.enabled)return;
            var drift=.06*Math.sin(8*p+i*2);
            place(h,h.lane+drift,-1.1+2.2*p,h.size*1.7,h.size);
        });
        if(!pending)burst=-1;
    }
    if(!running)return;
    elapsed+=dt;
    var spinTime=.62, holdTime=.50, cycle=spinTime+holdTime;
    var phase=elapsed/cycle,index=Math.min(names.length-1,Math.floor(phase));
    while(locked<names.length && elapsed>=locked*cycle+spinTime){
        var done=slots[locked];
        done.t.text=values[locked];
        place(done,cx,start-gap*locked,.508,.061);
        cards[locked].t.backgroundSettings.fill.color=ink;
        locked++;
    }
    var f=Math.min(1,(elapsed-index*cycle)/.38);
    var step=index===0?0:index-1+f*f*(3-2*f);
    move(start-step*gap);
    if(index===locked){
        cards[index].t.backgroundSettings.fill.color=ruby;
        var u=Math.min(1,(elapsed-index*cycle)/spinTime);
        var spin=8*(1-Math.pow(1-u,1.55)),tick=Math.floor(spin);
        if(lastTick!==index*10+tick){
            slots[index].t.text=roll(index);
            lastTick=index*10+tick;
        }
        var a=spin-tick;
        place(slots[index],cx,start-index*gap+(.5-a)*.019,.508,.037+.021*Math.sin(a*Math.PI));
    }
    if(elapsed>=names.length*cycle){
        running=false;burst=0;
        hint.t.text="  Tap again  ";
        hint.obj.enabled=true;
    }
});

