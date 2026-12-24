//@component
// Pure scoring and gameplay rules. Also executed unchanged by the Node test suite.
var LEVELS = {
    Easy: { flight: 1.08, perfect: 0.095, good: 0.18, meter: 0.65, ai: 0.30 },
    Medium: { flight: 0.87, perfect: 0.068, good: 0.135, meter: 0.90, ai: 0.55 },
    Hard: { flight: 0.72, perfect: 0.048, good: 0.10, meter: 1.2, ai: 0.78 }
};
function innings(team) { return {team:team, runs:0, wickets:0, balls:0, extras:0, freeHit:false, history:[]}; }
function Match(level, rng) {
    this.level = LEVELS[level] ? level : 'Medium';
    this.rng = rng || Math.random;
    this.first = this.rng() < 0.5 ? 'YOU' : 'CPU';
    this.innings = [innings(this.first), innings(this.first === 'YOU' ? 'CPU' : 'YOU')];
    this.index = 0; this.phase = 'first'; this.target = null; this.result = null;
}
Match.prototype.current = function() { return this.innings[this.index]; };
Match.prototype.isOver = function() {
    var s=this.current(); return s.balls >= 12 || s.wickets >= 10 || (this.index===1 && s.runs >= this.target);
};
Match.prototype.deliver = function(o) {
    if(this.phase !== 'first' && this.phase !== 'second') { throw new Error('Innings is not active'); }
    var s=this.current(), extra=o.extra || null, runs=o.runs || 0;
    if(['wide','noBall',null].indexOf(extra)<0 || [0,1,2,3,4,6].indexOf(runs)<0 || (extra==='wide' && runs!==0)) { throw new Error('Invalid delivery'); }
    var wicket=!!o.wicket && !extra && !s.freeHit;
    if(wicket) { runs=0; s.wickets++; }
    if(extra) { s.extras++; } else { s.balls++; }
    s.runs += runs + (extra ? 1 : 0);
    var token = extra==='wide' ? 'WD' : extra==='noBall' ? 'NB'+(runs?'+'+runs:'') : wicket ? 'W' : ''+runs;
    s.history.push({runs:runs,extra:extra,wicket:wicket,token:token});
    if(extra==='noBall') { s.freeHit=true; } else if(!extra) { s.freeHit=false; }
    if(this.isOver()) {
        if(this.index===0) { this.target=s.runs+1; this.phase='interval'; }
        else {
            this.phase='result';
            var a=this.innings[0],b=this.innings[1];
            this.result = b.runs===a.runs ? {winner:'TIE',margin:'Scores level'} : b.runs>a.runs ?
                {winner:b.team,margin:'by '+(10-b.wickets)+' wickets'} : {winner:a.team,margin:'by '+(a.runs-b.runs)+' runs'};
        }
    }
    return s.history[s.history.length-1];
};
Match.prototype.resume = function() { if(this.phase!=='interval') {throw new Error('No interval');} this.index=1;this.phase='second'; };
function overs(n) { return Math.floor(n/6)+'.'+(n%6); }
function timing(delta, level) {
    var l=LEVELS[level];
    if(delta===null) {return 'NO SHOT';}
    if(Math.abs(delta)<=l.perfect) {return 'PERFECT';}
    if(Math.abs(delta)<=l.good) {return 'GOOD';}
    return delta<0?'EARLY':'LATE';
}
function batting(grade, rng) {
    var r=rng();
    if(grade==='PERFECT') {return {runs:r<0.46?6:r<0.85?4:2};}
    if(grade==='GOOD') {return {runs:r<0.40?1:r<0.78?2:r<0.94?4:0};}
    if(grade==='EARLY') {return r<0.18?{wicket:true}:{runs:r<0.6?0:1};}
    if(grade==='LATE') {return r<0.32?{wicket:true}:{runs:r<0.82?0:1};}
    return r<0.25?{wicket:true}:{runs:0};
}
function bowling(quality, level, rng) {
    var l=LEVELS[level], r=rng();
    if(quality<0.22 && r<0.30) {return {runs:0,extra:r<0.15?'wide':'noBall'};}
    var wicket=0.04+quality*0.23-l.ai*0.07;
    if(r<wicket) {return {wicket:true};}
    var aggression=(1-quality)*0.30+l.ai*0.28;
    if(r>1-aggression*0.38) {return {runs:6};}
    if(r>1-aggression) {return {runs:4};}
    return {runs:r<0.48+quality*0.15?0:r<0.78?1:2};
}
// All trajectories use the same pitch coordinates, from release (0) to bat (1).
// Line and height are measured at the near crease before perspective projection.
function delivery(level,rng) {
    var pace=rng(), line=rng(), roll=rng();
    var extra=roll<0.014?'wide':roll<0.026?'noBall':null;
    return {duration:LEVELS[level].flight*(0.88+pace*0.24),
        curve:(rng()-0.5)*25, bounce:0.54+0.21*rng(),
        line:extra==='wide'?73:Math.round(line*38-20),extra:extra};
}
function release(d,offset,level,rng) {
    var quality=1-Math.abs(offset);
    d.duration*=1.13-quality*0.26;
    d.line=offset*58;
    d.bounce=0.66+offset*0.12;
    d.curve*=0.45;
    var o=bowling(quality,level,rng);
    if(o.extra==='wide'){d.line=offset<0?-74:74;}
    d.extra=o.extra||null;
    return o;
}
function trajectory(d,p,batting) {
    var depth=batting?1-p:p, scale=1/(1+1.46*depth);
    var t=p/d.bounce, after=(p-d.bounce)/(1-d.bounce);
    var height=t<=1 ? (batting?204:170)*(1-t)*(1+0.84*t) :
        (63-85*(d.bounce-0.54))*after*(1.53-0.53*after);
    var line=(batting?-13:13)*(1-p)+d.line*p+Math.sin(p*Math.PI)*d.curve;
    var ground=137+402*scale;
    return {x:(batting?1:-1)*line*scale,y:ground-(height+6)*scale,ground:ground,scale:scale};
}
function strike(d,delta,level,rng) {
    if(d.extra==='wide'){return {extra:'wide',runs:0};}
    var grade=timing(delta,level), error=delta===null?Infinity:Math.abs(delta);
    var o;
    if(error>LEVELS[level].good*1.36){
        o={runs:0,wicket:Math.abs(d.line+12)<12,miss:true};
    } else if(grade==='PERFECT'){
        o={runs:error<=LEVELS[level].perfect*0.62?6:4};
    } else {
        o=batting(grade,rng);
    }
    if(d.extra){o.extra=d.extra;}
    return o;
}
exports.release=release;exports.trajectory=trajectory;exports.strike=strike;
exports.Match=Match;exports.LEVELS=LEVELS;exports.overs=overs;exports.timing=timing;
exports.batting=batting;exports.bowling=bowling;exports.delivery=delivery;
