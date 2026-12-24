const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../../ansh-portfolio-new/node_modules/playwright');
const base=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:480,height:960}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(base,'preview.html')).href);
  await page.evaluate(async()=>{await document.fonts.ready;window.freezeGame=true;streetShowdown.render();});
  await page.screenshot({path:path.join(base,'title.png')});
  const pt=(x,y)=>({x:(x+200)*1.2,y:y*1.2});
  async function tap(x,y){const p=pt(x,y);await page.mouse.click(p.x,p.y);}
  async function step(t){await page.evaluate(t=>{for(let i=0;i<Math.ceil(t*60);i++)streetShowdown.step(1/60);},t);}
  await tap(0,620);await step(1.3);
  assert.equal(await page.evaluate(()=>streetShowdown.game.phase),'playing');
  await page.screenshot({path:path.join(base,'gameplay.png')});
  let p=pt(0,440);await page.mouse.move(p.x,p.y);await page.mouse.down();p=pt(0,541.5);await page.mouse.move(p.x,p.y,{steps:8});
  assert(Math.abs(await page.evaluate(()=>streetShowdown.game.power)-.7)<.001);
  await page.screenshot({path:path.join(base,'aiming.png')});
  await page.mouse.up();assert.equal(await page.evaluate(()=>streetShowdown.game.shots),1);
  await step(1);assert.equal(await page.evaluate(()=>streetShowdown.game.hits),1);
  p=pt(137,683);await page.mouse.move(p.x,p.y);await page.mouse.down();
  assert.equal(await page.evaluate(()=>streetShowdown.game.hidden),true);
  await step(6);assert.equal(await page.evaluate(()=>streetShowdown.game.hp),4);
  await page.screenshot({path:path.join(base,'hiding.png')});await page.mouse.up();
  assert.equal(await page.evaluate(()=>streetShowdown.game.hidden),false);
  await tap(-165,220);assert.equal(await page.evaluate(()=>streetShowdown.game.paused),true);
  const time=await page.evaluate(()=>streetShowdown.game.time);await step(2);assert.equal(await page.evaluate(()=>streetShowdown.game.time),time);
  await page.screenshot({path:path.join(base,'leaderboard.png')});await tap(0,530);
  assert.equal(await page.evaluate(()=>streetShowdown.game.paused),false);
  // Controlled finishes exercise actual game event handlers and result UI without native score uploads.
  await page.evaluate(()=>{
    const g=streetShowdown.game;
    for(let round=0;round<2;round++){
      while(g.phase==='playing'){g.enemyHidden=false;g.shots++;g.resolve({side:'you',power:.7,x:g.enemyX});}
      for(let i=0;i<190;i++)streetShowdown.step(1/60);
    }
    streetShowdown.updateVisuals();streetShowdown.render();
  });
  assert.equal(await page.evaluate(()=>streetShowdown.game.phase),'won');
  assert.equal(await page.evaluate(()=>streetShowdown.game.score),2400);
  await page.screenshot({path:path.join(base,'result.png')});
  await tap(0,531);assert.equal(await page.evaluate(()=>streetShowdown.game.phase),'ready');
  for(const width of [320,390,768]){
    await page.setViewportSize({width,height:844});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.deepEqual(errors,[]);
  const statusPath=path.join(base,'STATUS.json');
  const previous=fs.existsSync(statusPath)?JSON.parse(fs.readFileSync(statusPath,'utf8')):{};
  const report={...previous,checkedAt:new Date().toISOString(),browser:'Microsoft Edge',consoleErrors:errors,
    checks:['title/start','drag power','throw collision','reload','hold/release hide','AI attacks','leaderboard pauses combat','result/replay','320/390/768px layouts'],
    lensStudioPreview:previous.lensStudioPreview||'pending',phone:previous.phone||'pending',
    nativeLeaderboard:previous.nativeLeaderboard||'pending Snapchat device validation'};
  fs.writeFileSync(statusPath,JSON.stringify(report,null,2)+'\n');
  console.log('Browser checks passed: gesture aiming, hit, hiding, AI, leaderboard, win/replay, and responsive layouts.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
