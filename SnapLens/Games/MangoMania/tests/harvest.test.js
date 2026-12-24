const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run,zoom,height}=require('../Assets/Scripts/Harvest');
function throwAt(h,fps=60){
    const r=new Run();
    // Wait for the descending pass through h instead of bypassing the aim phase.
    const t=(Math.PI-Math.asin((h-35)/54)+0.38)/3.12;
    for(let i=0;i<30;i++)r.tick(t/30);
    r.tap();
    assert(Math.abs(r.height-h)<1e-7);
    for(let i=0;i<fps*20&&r.phase!=='miss'&&r.phase!=='won';i++)r.tick(1/fps);
    return r;
}
test('both kinds of first-fruit miss reset to a new aim with no score',()=>{
    for(const [h,reason] of [[-4,'TOO LOW'],[70,'TOO HIGH']]){
        const r=throwAt(h);assert.equal(r.reason,reason);assert.equal(r.score,0);
        for(let i=0;i<18;i++)r.tick(.075);
        assert.equal(r.phase,'aim');assert.equal(r.best,0);
    }
});
test('the same throw misses high at 151 on both fast and slow devices',()=>{
    const y=height*(zoom(150)+zoom(151))/2;
    for(const fps of [15,30,60,120]){
        const r=throwAt(y,fps);
        assert.equal(r.score,151);assert.equal(r.reason,'TOO HIGH');
        for(let i=0;i<2*fps;i++)r.tick(1/fps);
        assert.equal(r.phase,'aim');assert.equal(r.score,0);assert.equal(r.best,151);
    }
});
test('rapid taps cannot redirect the knife or skip ahead, and the final ten slow down',()=>{
    const r=new Run();
    for(let i=0;i<100&&r.height>10;i++)r.tick(1/60);
    assert(r.height>0&&r.height<=10);
    const h=r.height;r.tap();
    let firstHundred,lastTen;
    for(let i=0;i<1200&&r.phase!=='won';i++){
        r.tap();r.tick(1/60);assert.equal(r.height,h);
        if(r.score>=100&&!firstHundred)firstHundred=i/60;
        if(r.score>=990&&!lastTen)lastTen=i/60;
    }
    assert(firstHundred>6&&firstHundred<7);assert(lastTen>13&&lastTen<14.5);
    assert.equal(r.phase,'won');assert.equal(r.score,1000);
    r.tap();assert.equal(r.phase,'won');
    for(let i=0;i<60;i++)r.tick(1/60);
    r.tap();assert.equal(r.phase,'aim');assert.equal(r.best,1000);assert.equal(r.score,0);
});
test('one low throw can finish at every supported frame rate',()=>{
    for(const fps of [15,30,60,120]){
        const r=throwAt(6,fps);
        assert.equal(r.phase,'won');assert.equal(r.best,1000);
    }
});
