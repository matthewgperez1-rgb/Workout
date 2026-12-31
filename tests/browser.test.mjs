import test from 'node:test';import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {serve} from '../scripts/serve.mjs';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
import {fresh} from '../modules/store.mjs';
let server,browser,base;const engine=process.env.BROWSER||'chromium';
test.before(async()=>{const s=await serve();server=s.server;base=s.url;browser=await (engine==='webkit'?webkit:chromium).launch({headless:true});await mkdir('qa-output',{recursive:true});});
test.afterEach(async()=>{for(const c of browser.contexts()){await c.setOffline(false).catch(()=>{});await c.close();}});
test.after(async()=>{await browser?.close();await new Promise(ok=>server?.close(ok));});
async function newPage(width=390,seed=null,origin=base,blockWorkers=false,now='2026-10-12T15:00:00-04:00'){const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,timezoneId:'America/New_York',deviceScaleFactor:1,serviceWorkers:blockWorkers?'block':'allow'});const page=await context.newPage();await page.clock.install({time:new Date(now)});if(seed)await page.addInitScript(value=>{if(!localStorage.getItem('rangeboard_v2'))localStorage.setItem('rangeboard_v2',JSON.stringify(value));},seed);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/',{waitUntil:'networkidle'});return {page,context,errors};}
const nav=(p,name)=>name==='Settings'?p.getByRole('button',{name,exact:true}).click():p.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name,exact:true}).click();
const start=p=>p.getByRole('button',{name:'Start workout',exact:true}).click();
async function storage(p){return p.evaluate(()=>JSON.parse(localStorage.getItem('rangeboard_v2')));}
async function noErrors(errors){assert.deepEqual(errors,[]);}

test('today shows independently planned lift and run; empty numbers are truthful',async()=>{const {page,context,errors}=await newPage();assert.match(await page.locator('main').innerText(),/Upper A/);assert.match(await page.locator('main').innerText(),/Easy.*Strides/);assert.equal(await page.locator('.metric strong').first().innerText(),'0');assert.equal(await page.getByRole('button',{name:'Start workout',exact:true}).count(),1);await noErrors(errors);await context.close();});
test('set autosave survives navigation, reload and resumed workout',async()=>{const {page,context,errors}=await newPage();await start(page);await page.locator('[data-field="weight"]').first().fill('10');await page.locator('[data-field="done"]').first().check();await nav(page,'Today');await page.getByRole('button',{name:'Continue workout',exact:true}).click();assert.equal(await page.locator('[data-field="weight"]').first().inputValue(),'10');assert.ok(await page.locator('[data-field="done"]').first().isChecked());await page.reload({waitUntil:'networkidle'});await page.getByRole('button',{name:'Continue workout',exact:true}).click();assert.ok(await page.locator('[data-field="done"]').first().isChecked());assert.match(await page.locator('#timer-value').innerText(),/0:5|1:00/);await noErrors(errors);await context.close();});
test('zero-duration or zero-rep set cannot be completed',async()=>{const {page,context}=await newPage();await start(page);await page.locator('[data-field="reps"]').first().fill('0');await page.locator('[data-field="done"]').first().click();assert.equal(await page.locator('[data-field="done"]').first().isChecked(),false);assert.equal((await storage(page)).lifts[0].exercises[0].sets[0].done,false);await context.close();});
test('substitution preserves completed power sets and matches movement patterns',async()=>{const {page,context,errors}=await newPage();await start(page);await page.locator('[data-field="weight"]').first().fill('10');await page.locator('[data-field="done"]').first().check();await page.locator('[data-action="replace"]').first().click();assert.match(await page.locator('main').innerText(),/matching movement patterns/);await page.locator('#lib-search').fill('Medicine ball slam');await page.locator('.library-item').first().click();await page.getByRole('button',{name:'Use this substitute',exact:true}).click();const d=await storage(page);assert.equal(d.lifts[0].exercises[0].name,'Medicine ball chest pass');assert.equal(d.lifts[0].exercises[0].sets[0].done,true);assert.equal(d.lifts[0].exercises[1].name,'Medicine ball slam');assert.equal(d.lifts[0].exercises[1].sets.length,2);assert.equal(d.lifts[0].exercises[1].sets.some(s=>s.done),false);await noErrors(errors);await context.close();});
test('run move preserves lift and original Tredict ID, multiple sessions remain visible',async()=>{const {page,context,errors}=await newPage();await nav(page,'Plan');await page.locator('.session-card.run').first().click();await page.getByRole('button',{name:'Move',exact:true}).click();await page.locator('#move-date').fill('2026-10-16');await page.locator('#move-date').dispatchEvent('change');assert.ok(await page.locator('#move-warnings .warning').count()>0);await page.getByRole('button',{name:'Move session',exact:true}).click();const d=await storage(page);assert.equal(d.moves.run['2026-10-12'],'2026-10-16');assert.equal(await page.locator('[data-date="2026-10-16"].session-card.run').count(),2);assert.equal(await page.locator('[data-date="2026-10-12"].session-card:not(.run)').count(),1);await noErrors(errors);await context.close();});
test('manual Garmin run draft survives leaving, pace calculates and history corrects safely',async()=>{const {page,context,errors}=await newPage();await page.locator('.session-card.run').click();await page.getByRole('button',{name:'Enter Garmin results',exact:true}).click();await page.locator('summary').filter({hasText:'Garmin session totals'}).click();await page.locator('#r-distance').fill('3');await page.locator('#r-minutes').fill('30');await page.locator('#r-seconds').fill('0');assert.equal(await page.locator('#run-pace').innerText(),'10:00');await page.locator('#r-limiter').evaluate(el=>el.closest('details').open=true);await page.locator('#r-limiter input[value="Feet"]').check();await page.locator('#r-limiter input[value="Time"]').check();await nav(page,'Today');await page.locator('.session-card.run').click();await page.getByRole('button',{name:'Enter Garmin results',exact:true}).click();assert.equal(await page.locator('#r-distance').inputValue(),'3');assert.equal(await page.locator('#r-limiter input:checked').count(),2);await page.getByRole('button',{name:'Save run',exact:true}).click();assert.ok(await page.getByRole('region',{name:'Run coaching review'}).isVisible());assert.match(await page.locator('.run-coaching .review-takeaway').innerText(),/Next run/);await page.locator('.history-group[data-kind="run"]>summary').click();await page.locator('.history-entry>summary').click();assert.match(await page.locator('.history-detail').innerText(),/10:00/);await page.getByRole('button',{name:'Correct entry',exact:true}).click();await page.locator('summary').filter({hasText:'Garmin session totals'}).click();await page.locator('#r-minutes').fill('31');await page.getByRole('button',{name:'Save corrections',exact:true}).click();const d=await storage(page);assert.equal(d.runs.length,1);assert.equal(d.runs[0].minutes,31);assert.deepEqual(d.runs[0].limiters,['Feet','Time']);assert.ok(d.audit.length);assert.ok(await page.evaluate(()=>localStorage.getItem('training-log-recovery')));await noErrors(errors);await context.close();});
test('optional mobility autosaves separately; all nine routines have offline guidance',async()=>{const {page,context,errors}=await newPage();await page.getByRole('button',{name:'Log activity',exact:true}).click();await page.getByRole('button',{name:/Mobility & stretching/}).click();assert.equal(await page.locator('#mobility-routines .mobility-card').count(),9);await page.locator('.mobility-card').first().click();await page.locator('[data-mstep]').first().check();await page.getByRole('button',{name:'Technique',exact:true}).first().click();assert.equal(await page.locator('.guide-steps li').count(),3);await page.getByRole('button',{name:'Got it',exact:true}).click();await page.getByRole('button',{name:'Save routine',exact:true}).click();const d=await storage(page);assert.equal(d.mobility.length,1);assert.equal(d.lifts.length,0);assert.equal(d.mobility[0].completed,false);await noErrors(errors);await context.close();});
test('library filters by equipment and muscle; custom exercise IDs stay stable',async()=>{const {page,context,errors}=await newPage();await nav(page,'Library');await page.locator('#lib-group').selectOption('Chest');await page.locator('#lib-equip').selectOption('Dumbbell');assert.ok(await page.locator('.library-item').count()>=3);await page.locator('#lib-search').fill('Incline');assert.match(await page.locator('.lib-results').innerText(),/Incline dumbbell press/);await page.getByRole('button',{name:'Create custom exercise',exact:true}).click();await page.locator('#custom-name').fill('My cable press');await page.locator('#custom-guide').fill('Brace and press smoothly.');await page.getByRole('button',{name:'Save exercise',exact:true}).click();const d=await storage(page);assert.match(d.customExercises[0].id,/custom-/);await noErrors(errors);await context.close();});
test('history shows original completed sets and exercise progression uses real data',async()=>{const d=fresh();d.lifts=[{id:'test-log-1',date:'2026-10-05',session:'Upper A — Push',finished:true,exercises:[{name:'DB bench press',sets:[{weight:35,reps:10,done:true}]}]},{id:'test-log-2',date:'2026-10-12',session:'Upper A — Push',finished:true,exercises:[{name:'DB bench press',sets:[{weight:40,reps:10,done:true}]}]}];const {page,context,errors}=await newPage(390,d);await nav(page,'History');await page.locator('.history-group[data-kind="lift"]>summary').click();await page.locator('.history-entry>summary').first().click();assert.match(await page.locator('.history-detail').first().innerText(),/40 lb \/ hand × 10 reps/);await nav(page,'Progress');await page.getByRole('button',{name:'Strength',exact:true}).click();assert.equal(await page.locator('.line-chart').count(),1);assert.match(await page.locator('main').innerText(),/35/);assert.match(await page.locator('main').innerText(),/40/);await noErrors(errors);await context.close();});
test('import merges safely, reports conflicts and export retains records',async()=>{const {page,context,errors}=await newPage();await start(page);await nav(page,'Settings');await page.locator('details[data-disclosure="settings-records"]>summary').click();const before=await storage(page),incoming=structuredClone(before);incoming.lifts[0].notes='Different version';await page.locator('#jsonfile').setInputFiles({name:'test-import.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(incoming))});assert.match(await page.locator('#dialog').innerText(),/1 conflicts/);await page.getByRole('button',{name:'Merge records',exact:true}).click();assert.equal((await storage(page)).conflicts.length,1);const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export JSON',exact:true}).click();assert.match((await download).suggestedFilename(),/training-log/);await noErrors(errors);await context.close();});
test('timer retains 60/90/120 options and advances through a 60-minute session',async()=>{const {page,context,errors}=await newPage();await start(page);await page.getByRole('button',{name:'90 second timer',exact:true}).click();await page.locator('#timer-toggle').click();await page.clock.fastForward(45000);assert.equal(await page.locator('#timer-value').innerText(),'0:45');await page.locator('#timer-toggle').click();await page.clock.fastForward(60000);assert.equal(await page.locator('#timer-value').innerText(),'0:45');await page.locator('#timer-toggle').click();await page.clock.fastForward(3600000);assert.equal(await page.locator('#timer-value').innerText(),'0:00');await page.getByRole('button',{name:'60 second timer',exact:true}).click();assert.equal(await page.locator('#timer-value').innerText(),'1:00');await noErrors(errors);await context.close();});
test('offline restart loads the entire app and retains set data',async()=>{const origin=engine==='webkit'?await serve():null;const {page,context,errors}=await newPage(390,null,origin?.url||base);await start(page);await page.locator('[data-field="weight"]').first().fill('10');await page.locator('[data-field="done"]').first().check();await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);if(origin){origin.server.closeAllConnections();await new Promise(ok=>origin.server.close(ok));assert.equal(origin.server.listening,false);}else await context.setOffline(true);await page.reload({waitUntil:'networkidle'});await page.getByRole('button',{name:'Continue workout',exact:true}).click();assert.equal(await page.locator('[data-field="weight"]').first().inputValue(),'10');assert.ok(await page.locator('[data-field="done"]').first().isChecked());if(!origin)assert.match(await page.locator('#save-state').innerText(),/offline/);await noErrors(errors);await context.close();});
for(const width of [360,390,430])test(`all screens fit ${width}px with no horizontal overflow and usable nav`,async()=>{const {page,context,errors}=await newPage(width);for(const name of ['Today','Plan','History','Progress','Library']){await nav(page,name);const bounds=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,nav:document.querySelector('.bottom').getBoundingClientRect().height}));assert.ok(bounds.scroll<=bounds.width+1,`${name}: ${JSON.stringify(bounds)}`);assert.ok(bounds.nav>=70);await page.screenshot({path:`qa-output/${engine}-${width}-${name.toLowerCase()}.png`,fullPage:true});}await nav(page,'Today');await start(page);const inputs=await page.locator('.set-row input').first().boundingBox();assert.ok(inputs.height>=48);const navBounds=await page.locator('.bottom').boundingBox();assert.ok(inputs.y+inputs.height<=navBounds.y,'First set should fit above navigation at '+width+'px');await page.screenshot({path:`qa-output/${engine}-${width}-active-lift.png`,fullPage:true});await nav(page,'Today');await page.getByRole('button',{name:'Log activity',exact:true}).click();await page.getByRole('button',{name:/Mobility & stretching/}).click();await page.screenshot({path:`qa-output/${engine}-${width}-mobility.png`,fullPage:true});await nav(page,'Settings');await page.screenshot({path:`qa-output/${engine}-${width}-settings.png`,fullPage:true});await noErrors(errors);await context.close();});
test('GitHub token stays out of storage and source, manual backup handles conflict safely',async()=>{const {page,context,errors}=await newPage(390,null,base,true);await nav(page,'Settings');await page.locator('details[data-disclosure="legacy-backup"]>summary').click();await page.locator('#token').fill('TEST_ONLY_TOKEN');await page.getByRole('button',{name:'Connect',exact:true}).click();assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('TEST_ONLY_TOKEN')),false);const remote=fresh();remote.runs=[{id:'remote-test',date:'2026-10-11',distance:2,minutes:20,seconds:0}];const content=Buffer.from(JSON.stringify(remote)).toString('base64');let put=false;await page.route('https://api.github.com/repos/**/contents/training-data.json',async route=>{const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,PUT,OPTIONS','Access-Control-Allow-Headers':'Authorization,Accept,Content-Type,X-GitHub-Api-Version'};if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});if(route.request().method()==='GET')await route.fulfill({headers,json:{sha:'old-sha',content}});else {put=true;const p=route.request().postDataJSON();assert.equal(p.sha,'old-sha');await route.fulfill({headers,json:{content:{sha:'new-sha'}}});}});await page.getByRole('button',{name:'Back up now',exact:true}).click();await page.waitForFunction(()=>document.getElementById('sync-status')?.textContent==='Backed up to GitHub').catch(async()=>assert.fail('Backup status: '+await page.locator('#sync-status').innerText()));assert.ok(put);assert.equal((await storage(page)).runs.length,1);assert.match(await page.locator('#sync-status').innerText(),/Backed up/);await noErrors(errors);await context.close();});

test('primary screens pass accessibility labels, semantics and contrast checks',async()=>{const {page,context}=await newPage();for(const name of ['Today','Plan','History','Progress','Library','Settings']){await nav(page,name);await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});const result=await page.evaluate(async()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[],name);}await context.close();});

test('set entry stays usable in a reduced keyboard-height viewport',async()=>{const {page,context,errors}=await newPage();await start(page);await page.setViewportSize({width:390,height:480});await page.locator('[data-field="weight"]').first().click();const bounds=await page.evaluate(()=>{const input=document.querySelector('[data-field="weight"]'),timer=document.querySelector('.timer'),nav=document.querySelector('.bottom');return {input:input.getBoundingClientRect().toJSON(),timer:timer.getBoundingClientRect().toJSON(),nav:nav.getBoundingClientRect().toJSON()};});assert.ok(bounds.input.bottom<=bounds.nav.top+1,JSON.stringify(bounds));assert.ok(bounds.input.top>=bounds.timer.bottom-1,JSON.stringify(bounds));await page.locator('[data-field="weight"]').first().fill('10');assert.equal((await storage(page)).lifts[0].exercises[0].sets[0].weight,10);await noErrors(errors);await context.close();});

test('history groups keep lifting, runs and mobility separate and dropdowns accessible',async()=>{const d=fresh();d.lifts=[{id:'group-lift',date:'2026-10-12',session:'Upper A',finished:false,exercises:[]}];d.runs=[{id:'group-run',date:'2026-10-12',distance:2,minutes:20,seconds:0}];d.mobility=[{id:'group-mob',date:'2026-10-12',program:'Core Stability',checks:[0],completed:false}];const {page,context,errors}=await newPage(390,d);await nav(page,'History');assert.equal(await page.locator('.history-group').count(),4);assert.equal(await page.locator('.history-group[open]').count(),0);for(const [kind,title] of [['lift','Upper A'],['run','Garmin run'],['mobility','Core Stability']]){const group=page.locator('.history-group[data-kind="'+kind+'"]');await group.locator(':scope>summary').click();assert.equal(await group.locator('.history-entry').count(),1);assert.match(await group.locator('.history-entry').innerText(),new RegExp(title));await group.locator(':scope>summary').click();}await noErrors(errors);await context.close();});
test('unfinished workouts and secondary actions have clear spacing at every phone width',async()=>{const d=fresh();d.lifts=[{id:'spacing-draft',date:'2026-10-17',session:'Optional mobility / lift',finished:false,exercises:[]},{id:'spacing-draft2',date:'2026-10-11',session:'Another saved draft',finished:false,exercises:[]}];for(const width of [360,390,430]){const {page,context,errors}=await newPage(width,d);const gaps=await page.evaluate(()=>{const a=[...document.querySelectorAll('.unfinished-list>.button')].map(x=>x.getBoundingClientRect());const quick=document.querySelector('.week-at-glance').getBoundingClientRect();return {between:a[1].top-a[0].bottom,after:quick.top-a[1].bottom,width:innerWidth,scroll:document.documentElement.scrollWidth};});assert.ok(gaps.between>=12,JSON.stringify(gaps));assert.ok(gaps.after>=24,JSON.stringify(gaps));assert.ok(gaps.scroll<=gaps.width+1);await page.screenshot({path:'qa-output/'+engine+'-'+width+'-spacing-drafts.png',fullPage:true});await noErrors(errors);await context.close();}});

test('profile bodyweight graph preserves workout history and supports dated corrections',async()=>{const d=fresh();d.lifts=[{id:'history-preserved',date:'2026-10-11',session:'Existing lift',finished:true,exercises:[{name:'DB bench press',sets:[{weight:30,reps:10,done:true}]}]}];d.runs=[{id:'run-preserved',date:'2026-10-11',distance:2,minutes:20,seconds:0}];const {page,context,errors}=await newPage(390,d);await nav(page,'Settings');await page.locator('details[data-disclosure="settings-profile"]>summary').click();await page.getByRole('button',{name:'Edit profile',exact:true}).click();await page.locator('#profile-name').fill('Test athlete');await page.getByRole('button',{name:'Save profile',exact:true}).click();for(const [date,weight] of [['2026-10-01','185'],['2026-10-12','184.2']]){await page.getByRole('button',{name:'Record body measurements',exact:true}).click();await page.locator('#measure-date').fill(date);await page.locator('#measure-weight').fill(weight);await page.getByRole('button',{name:'Save measurements',exact:true}).click();}assert.equal(await page.locator('.weight-chart circle').count(),2);assert.equal(await page.locator('.weight-point-list button').count(),2);const before=await storage(page);assert.deepEqual(before.lifts,d.lifts);assert.deepEqual(before.runs,d.runs);await page.locator('.weight-point-list button').last().click();await page.locator('#measure-weight').fill('183.9');await page.getByRole('button',{name:'Save measurements',exact:true}).click();assert.equal((await storage(page)).measurements.length,2);assert.ok((await storage(page)).audit.some(r=>r.reason==='Correct body measurement'));for(const width of [360,390,430]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:'qa-output/'+engine+'-profile-weight-'+width+'.png',fullPage:true});}await page.reload({waitUntil:'networkidle'});await nav(page,'Settings');await page.locator('details[data-disclosure="settings-profile"]>summary').click();assert.match(await page.locator('.profile-panel').innerText(),/Test athlete/);assert.deepEqual((await storage(page)).lifts,d.lifts);await noErrors(errors);await context.close();});
test('gym setup marks warmups, tracks skips and preserves entered loads',async()=>{const {page,context,errors}=await newPage();await start(page);await page.locator('[data-field="weight"]').first().fill('25');await page.locator('[data-action="set-kind"]').first().click();assert.equal((await storage(page)).lifts[0].exercises[0].sets[0].kind,'warmup');assert.equal((await storage(page)).lifts[0].exercises[0].sets[0].weight,25);await page.locator('.exercise-tools>summary').first().click();await page.getByRole('button',{name:'Setup',exact:true}).first().click();await page.locator('#load-basis').selectOption('Total load');await page.locator('#rep-basis').selectOption('Per side');await page.locator('#exercise-target').fill('4');await page.getByRole('button',{name:'Save setup',exact:true}).click();assert.equal((await storage(page)).lifts[0].exercises[0].loadBasis,'total');assert.equal((await storage(page)).lifts[0].exercises[0].target,4);await page.locator('.exercise-tools>summary').first().click();await page.getByRole('button',{name:'Skip / log later',exact:true}).first().click();await page.getByRole('button',{name:'Skipped',exact:true}).click();assert.equal((await storage(page)).lifts[0].exercises[0].status,'skipped');await noErrors(errors);await context.close();});
test('superset alternates paired movements and rests after the round; retrospective entry avoids timers',async()=>{const {page,context,errors}=await newPage();await start(page);await page.locator('.exercise-tools>summary').first().click();await page.getByRole('button',{name:'Pair superset',exact:true}).first().click();await page.locator('#pair-exercise').selectOption('1');await page.getByRole('button',{name:'Save pairing',exact:true}).click();await page.locator('[data-field="done"]').first().check();assert.equal(await page.locator('.exercise-box[open]').getAttribute('data-exercise-index'),'1');await page.locator('.exercise-box[open] [data-field="done"]').first().check();assert.match(await page.locator('#timer-toggle').innerText(),/Pause/);await page.locator('.session-options>summary').click();await page.locator('#log-mode').selectOption('Retrospective');await page.locator('.exercise-box[open] [data-field="done"]').nth(1).check();assert.match(await page.locator('#timer-toggle').innerText(),/Start/);assert.equal((await storage(page)).lifts[0].logMode,'backfill');await page.locator('.exercise-box[open] .exercise-tools>summary').click();await page.locator('.exercise-box[open] [data-action="pair-exercise"]').click();await page.locator('#pair-exercise').selectOption('');await page.getByRole('button',{name:'Save pairing',exact:true}).click();assert.ok((await storage(page)).lifts[0].exercises.every(e=>!e.superset));await noErrors(errors);await context.close();});


test('exact repeats save partial completion, retain drafts and correct splits safely',async()=>{const {page,context,errors}=await newPage();async function open(){await nav(page,'Plan');await page.locator('[data-date="2026-10-14"].session-card.run').click();assert.match(await page.locator('main').innerText(),/8 rounds/);assert.match(await page.locator('main').innerText(),/1:15/);await page.getByRole('button',{name:'Enter Garmin results',exact:true}).click();}await open();const work=page.locator('.planned-part[data-type="DISTANCE"] input[id^="part-time-"]');assert.equal(await work.count(),8);for(const [i,t] of ['61','57','52','55','52','56'].entries())await work.nth(i).fill(t);await nav(page,'Today');await open();assert.equal(await work.first().inputValue(),'61');for(const width of [360,390,430]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:'qa-output/'+engine+'-structured-run-'+width+'.png',fullPage:true});}await page.getByRole('button',{name:'Save run',exact:true}).click();let d=await storage(page);assert.equal(d.runs.length,1);assert.equal(d.runs[0].totalsComplete,false);assert.equal(d.runs[0].distance,0);assert.equal(d.runs[0].workout.steps.filter(s=>s.intensity==='INTERVAL'&&s.actualSeconds).length,6);assert.ok(d.runs[0].workout.steps.filter(s=>s.intensity==='RECOVERY').every(s=>s.actualSeconds===null));await page.locator('.history-group[data-kind="run"]>summary').click();await page.locator('.history-entry>summary').click();assert.match(await page.locator('.history-detail').innerText(),/6 \/ 8/);assert.match(await page.locator('.history-detail').innerText(),/0:55.5/);await page.getByRole('button',{name:'Correct entry',exact:true}).click();await work.first().fill('60');await page.getByRole('button',{name:'Save corrections',exact:true}).click();d=await storage(page);assert.equal(d.runs[0].workout.steps.find(s=>s.intensity==='INTERVAL').actualSeconds,60);assert.ok(d.audit.length);await noErrors(errors);await context.close();});
test('planned duration shortcut records a part without submitting the run',async()=>{const {page,context,errors}=await newPage();await nav(page,'Plan');await page.locator('[data-date="2026-10-16"].session-card.run').click();await page.getByRole('button',{name:'Enter Garmin results',exact:true}).click();await page.locator('[data-action="part-planned"]').first().click();assert.equal(await page.locator('#run-form').count(),1);assert.equal((await storage(page))?.runs?.length||0,0);assert.equal(await page.locator('.planned-part input[id^="part-time-"]').first().inputValue(),'10:00');await noErrors(errors);await context.close();});

test('Sunday recovery is optional, uses its calendar date and saves separately; stretching fits phones',async()=>{const seed=fresh();seed.runs=[{id:'keep-run',date:'2026-10-11',distance:2,minutes:20,seconds:0}];const {page,context,errors}=await newPage(390,seed);await nav(page,'Plan');await page.locator('.recovery-card[data-date="2026-10-18"]').click();assert.match(await page.locator('main').innerText(),/Sunday active recovery/);assert.match(await page.locator('main').innerText(),/Oct 18/i);assert.equal((await storage(page)).mobility.length,0);await page.locator('[data-mstep]').first().check();await page.getByRole('button',{name:'Save routine',exact:true}).click();let d=await storage(page);assert.equal(d.mobility[0].date,'2026-10-18');assert.equal(d.mobility[0].completed,false);assert.deepEqual(d.runs,seed.runs);assert.equal(d.lifts.length,0);assert.equal(await page.locator('#stretching-routines .mobility-card').count(),7);await page.locator('#stretching-routines .mobility-card').filter({hasText:'Running recovery stretches'}).click();assert.match(await page.locator('main').innerText(),/dynamic warm-up/);await page.getByRole('button',{name:'Technique',exact:true}).nth(1).click();assert.match(await page.locator('.guide-steps').innerText(),/heel down/);await page.getByRole('button',{name:'Got it',exact:true}).click();for(const width of [360,390,430]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:'qa-output/'+engine+'-running-stretches-'+width+'.png',fullPage:true});}await nav(page,'Today');await page.locator('.daychip[data-date="2026-10-18"]').click();await page.locator('.today-schedule-stack .recovery-card[data-date="2026-10-18"]').click();assert.ok(await page.locator('[data-mstep]').first().isChecked());for(const cb of await page.locator('[data-mstep]').all())await cb.check();await page.getByRole('button',{name:'Save routine',exact:true}).click();d=await storage(page);assert.equal(d.mobility.length,1);assert.equal(d.mobility[0].completed,true);assert.deepEqual(d.runs,seed.runs);assert.equal(d.lifts.length,0);await noErrors(errors);await context.close();});


test('revised week renders matching run days and 400m repeat logging on a phone',async()=>{const {page,context,errors}=await newPage(390,null,base,false,'2026-10-26T10:00:00-04:00');await nav(page,'Plan');assert.equal(await page.locator('.session-card.run').count(),4);assert.equal(await page.locator('[data-date="2026-10-29"].session-card').count(),0);assert.match(await page.locator('[data-date="2026-10-28"].session-card').innerText(),/Legs/);await page.screenshot({path:'qa-output/revised-plan-390.png',fullPage:true});await page.locator('[data-date="2026-10-27"].session-card.run').click();assert.match(await page.locator('h1').innerText(),/6 x 400m/);await page.getByRole('button',{name:'Enter Garmin results',exact:true}).click();assert.equal(await page.locator('.planned-part[data-type="DISTANCE"]').count(),6);assert.equal(await page.locator('.planned-part[data-type="DISTANCE"]').nth(2).getAttribute('data-dose'),'400');const bounds=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(bounds.scroll<=bounds.width+1);await noErrors(errors);await context.close();});

test('fatigue reset today shows recovery without scheduling hard work',async()=>{const {page,context,errors}=await newPage(390,null,base,false,'2026-10-23T10:00:00-04:00');assert.match(await page.locator('main').innerText(),/Recovery reset/);assert.equal(await page.locator('.session-card.run').count(),0);assert.equal(await page.getByRole('button',{name:'Start workout',exact:true}).count(),0);await noErrors(errors);await context.close();});
test('hybrid day preserves notes and actual sets, offers an offline technique image and a scoped export',async()=>{
 const {page,context,errors}=await newPage(390,null,base,false,'2026-12-27T10:00:00-05:00');
 await page.locator('[data-action="lift"]').first().click();
 await page.locator('[data-field="done"]').first().evaluate(e=>e.click());
 await page.reload();
 await page.locator('[data-action="lift"]').first().click();
 await page.locator('[data-key="B"]').first().click();
 await page.locator('[data-name="Pallof press"]').first().click();
 assert.ok(await page.locator('dialog .pose').isVisible());
 await page.locator('dialog [data-action="modal-close"]').first().click();
 await page.locator('[data-action="finish-lift"]').click();
 await page.locator('.finish-notes>summary').click();
 await page.locator('#lift-notes').fill('review sample');
 await page.locator('[data-action="finish-save"]').click();
 await page.locator('.history-group[data-kind="lift"]>summary').click();
 await page.locator('.history-entry>summary').click();
 await page.locator('.history-share>summary').click();
 await page.locator('.history-detail [data-action="review"]').first().click();
 const report=JSON.parse(await page.locator('dialog textarea').inputValue());
 assert.equal(report.lifts[0].notes,'review sample');
 assert.equal(report.lifts[0].exercises[0].sets.length,1);
 assert.equal(report.lifts[0].exercises[1].sets.length,0);
 await page.locator('dialog [data-action="modal-close"]').first().click();
 await noErrors(errors);await context.close();
});
test('blocks progress by round, time conditioning and preserve partial work',async()=>{
 const {page,context,errors}=await newPage(390,null,base,false,'2026-12-27T10:00:00-05:00');
 const at=s=>page.locator(s);
 assert.equal(await at('.today-scheduled-lift .station').count(),3);
 await at('[data-action="lift"]').first().click();
 assert.equal(await at('.movement').count(),2);
 const next=async()=>at('.movement.focus input[type=checkbox]').click();
 for(let i=0;i<6;i++)await next();
 assert.equal(await at('.movement').count(),3);
 await at('.block-note-disclosure>summary').click();
 await at('[data-block-note]').fill('grip fatigue');
 await next();
 assert.equal(await at('.movement.logged').count(),1);
 assert.ok((await at('#timer-toggle').innerText()).includes('Start'));
 await at('[data-key="C"]').first().click();
 await at('.work-clock').first().click();
 assert.equal(await at('#clock-title').innerText(),'Easy bike');
 assert.ok((await at('#timer-toggle').innerText()).includes('Pause'));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.screenshot({path:'qa-output/'+engine+'-blocks.png',fullPage:true});
 await at('[data-action="finish-lift"]').click();
 assert.match(await at('dialog').innerText(),/7 of .* sets recorded/);
 assert.match(await at('dialog').innerText(),/Only checked sets count/);
 await at('[data-action="finish-skip"]').click();
 const log=(await storage(page)).lifts[0];
 assert.equal(log.finished,true);
 assert.equal(log.blockNotes.B,'grip fatigue');
 assert.equal(log.exercises.flatMap(e=>e.sets).filter(s=>s.done).length,7);
 await noErrors(errors);await context.close();
});
test('adjust preview, start a Quick session, save effort and restore after reload',async()=>{
 const {page,context,errors}=await newPage(360,null,base,false,'2026-12-27T10:00:00-05:00');
 const pick=s=>page.locator(s);
 await pick('[data-action=adjust]').click();
 await pick('#volume').selectOption('Quick');
 await pick('#equipment').selectOption('Dumbbells + bench');
 await pick('[data-action=apply]').click();
 await pick('[data-action=lift]').first().click();
 assert.match(await pick('.round-panel h2').innerText(),/Block A/);
 assert.equal(await pick('#effort').count(),0);
 assert.equal(await pick('#limiter').count(),0);
 await pick('.movement.focus input[type=checkbox]').click();
 await pick('[data-action="finish-lift"]').click();
 await pick('#effort').selectOption('7');
 await pick('#limiter input[value="Grip"]').check();
 await page.getByRole('button',{name:'Back to workout',exact:true}).click();
 assert.equal((await storage(page)).lifts[0].finished,false);
 await pick('[data-action="finish-lift"]').click();
 await pick('#limiter input[value="Grip"]').check();
 await pick('#effort').selectOption('7');
 await pick('[data-action="finish-save"]').click();
 await page.reload();
 const log=(await storage(page)).lifts[0];
 assert.equal(log.effort,'7');assert.equal(log.limiter,'Grip');
 assert.ok(log.exercises.every(e=>e.sets.length===1));
 await noErrors(errors);await context.close();
});
test('resume on the selected block and round after leaving mid-circuit',async()=>{
 const {page,context,errors}=await newPage(390,null,base,false,'2026-12-27T10:00:00-05:00');
 await page.locator('[data-action="lift"]').first().click();
 await page.locator('[data-key="B"]').first().click();
 await page.locator('.rounds [data-key="B"][data-round="1"]').click();
 await page.locator('.movement.focus input[type=checkbox]').click();
 await page.reload();
 const resume=page.locator('[data-action="lift"]').first();
 assert.match(await resume.innerText(),/Block B · Round 2/);
 await resume.click();
 assert.match(await page.locator('.movement.focus header').innerText(),/Half-kneeling/);
 assert.equal(await page.locator('.movement.logged').count(),1);
 await noErrors(errors);await context.close();
});
test('readings import stays separate and review requires opt-in',async()=>{
 const seed=fresh(),date='2026-10-11';
 seed.runs=[{id:'example',date,distance:2,minutes:20,seconds:0}];
 const {page,context,errors}=await newPage(390,seed);
 await nav(page,'History');
 await page.getByRole('button',{name:'Daily readings',exact:true}).first().click();
 const sample={format:'apex-readings-1',rows:[{date,hrv:43}]};
 await page.locator('#reading-file').setInputFiles({name:'example.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample))});
 await page.getByText(/Imported · 1/).waitFor();
 await page.getByRole('button',{name:'Close dialog'}).click();
 await page.locator('.history-group[data-kind="run"]>summary').click();
 await page.locator('.history-entry>summary').click();
 await page.locator('.history-detail .history-share>summary').click();await page.locator('.history-detail [data-action="ai-review"]').click();
 assert.doesNotMatch(await page.locator('.review-text').inputValue(),/hrv/);
 await page.locator('#include-health').check();
 assert.match(await page.locator('.review-text').inputValue(),/hrv/);
 assert.doesNotMatch(JSON.stringify(await storage(page)),/hrv/);
 await noErrors(errors);await context.close();
});
test('January phone spacing, mobility and ladder cues',async()=>{
 const {page,context,errors}=await newPage(390,null,base,false,'2027-01-20T10:00:00-05:00');
 await page.locator('.today-schedule-stack .session-card.run').first().click();
 assert.equal(await page.locator('.run-steps .list-row').count(),12);
 assert.ok(await page.evaluate(()=>document.querySelector('.run-steps').getBoundingClientRect().top-document.querySelector('.session-preview>.actions').getBoundingClientRect().bottom>=12));
 await nav(page,'Today');
 await page.locator('[data-action="lift"]').first().click();
 await page.locator('summary').filter({hasText:'Warm-up + mobility'}).first().click();
 await page.locator('[data-stage="warmup"]').first().check();
 for(const width of [360,390,402,430]){
  await page.setViewportSize({width,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('.workout-tools').getBoundingClientRect().top-document.querySelector('[data-action="finish-lift"]').getBoundingClientRect().bottom>=12));
 }
 await noErrors(errors);await context.close();
});

test('workspace puts scheduled training first, visible coach note, and optional tools behind disclosure',async()=>{
 const d=fresh();d.overrides['2026-12-29']={name:'Coached pull',kind:'lift',role:'pull',gym:'Planet Fitness',focus:'upper',coach:'Rest 90 s. Coach check-in (Dec 29): Keep your grip fresh.',moves:[['Pull-up',3,4,0,'Controlled reps','A1','A',90,'reps'],['Face pull',3,10,0,'Smooth','A2','A',90,'reps']]};
 const {page,context,errors}=await newPage(390,d,base,false,'2026-12-29T10:00:00-05:00');
 assert.match(await page.locator('.coach-note').first().innerText(),/Keep your grip fresh/);
 assert.equal(await page.locator('[data-action="review"]').count(),0);
 assert.equal(await page.locator('.workout-overview').first().evaluate(e=>e.open),false);
 await page.locator('[data-action="lift"]').first().click();assert.match(await page.locator('.coach-note').innerText(),/Keep your grip fresh/);
 await nav(page,'Progress');await page.getByRole('button',{name:'Recovery',exact:true}).click();assert.equal(await page.getByText('Body measurements',{exact:true}).count(),1);assert.equal(await page.getByText('Strength progression',{exact:true}).count(),0);
 await nav(page,'Library');await page.getByRole('button',{name:'Mobility & recovery',exact:true}).click();assert.ok(await page.locator('#stretching-routines').isVisible());
 await nav(page,'Settings');assert.equal(await page.locator('details[data-disclosure="legacy-backup"]').evaluate(e=>e.open),false);assert.ok(await page.getByRole('button',{name:'Sync now',exact:true}).isVisible());await noErrors(errors);await context.close();
});

test('unified activity launcher routes by type without logging duplicates',async()=>{
 const {page,context,errors}=await newPage();const log=()=>page.getByRole('button',{name:'Log activity',exact:true}).click();
 await log();assert.ok(await page.getByRole('button',{name:/Scheduled strength/}).isVisible());
 await page.getByRole('button',{name:/Cardio Cycling/}).click();assert.ok(await page.locator('#cardio-form').isVisible());await nav(page,'Today');
 await log();await page.getByRole('button',{name:/Run Time/}).click();assert.ok(await page.locator('#run-form').isVisible());await nav(page,'Today');
 await log();await page.getByRole('button',{name:/Strength Build an unplanned/}).click();assert.ok(await page.locator('#lib-search').isVisible());
 await page.getByRole('button',{name:/Cancel/}).first().click();assert.match(await page.locator('main h1').innerText(),/Unplanned strength/);
 await nav(page,'Today');assert.match(await page.locator('.unfinished-list').innerText(),/Unplanned strength/);
 assert.equal((await storage(page)).lifts.length,1);
 await page.getByRole('button',{name:'Recovery details',exact:true}).click();assert.ok(await page.getByText('Recent readings',{exact:true}).isVisible());assert.ok(await page.getByText('Manual readings & recovery tools',{exact:true}).isVisible());
 await noErrors(errors);await context.close();
});

for(const width of [360,390,430])test(`History readings shortcut has breathing room at ${width}px`,async()=>{const {page,context,errors}=await newPage(width);await nav(page,'History');const shortcut=await page.getByRole('button',{name:'Daily readings',exact:true}).boundingBox();const first=await page.locator('.history-group').first().boundingBox();assert.ok(shortcut&&first&&first.y-(shortcut.y+shortcut.height)>=15,'Expected at least 15px below Daily readings');assert.ok(first.x>=0&&first.x+first.width<=width+1);await noErrors(errors);await context.close();});

test('linked Garmin activity is visible and removable without altering manual run data',async()=>{
 const d=fresh();const date='2026-10-12';
 d.runs=[{id:'fictional-linked-run',date,distance:2.71,minutes:34,seconds:17,avgHR:119,notes:'Fictional fixture only',runType:'Easy',deviceActivity:{id:'i9999900',date,type:'Run',source:'Garmin',elapsedSeconds:2061,movingSeconds:1931,averageHR:117,distanceM:4351}}];
 const {page,context,errors}=await newPage(390,d);
 await nav(page,'History');await page.locator('.history-group[data-kind="run"]>summary').click();await page.locator('.history-entry>summary').click();assert.match(await page.locator('.device-history').innerText(),/Garmin linked/);
 await page.getByRole('button',{name:'Correct entry',exact:true}).click();
 assert.ok(await page.getByText('Garmin activity linked',{exact:true}).isVisible());
 await page.getByRole('button',{name:'Remove link',exact:true}).click();
 assert.equal(await page.locator('#r-distance').inputValue(),'2.71');
 await page.getByRole('button',{name:'Save corrections',exact:true}).click();
 const saved=(await storage(page)).runs[0];assert.equal(saved.deviceActivity,null);assert.equal(saved.distance,2.71);assert.equal(saved.minutes,34);assert.equal(saved.avgHR,119);assert.equal(saved.notes,'Fictional fixture only');
 await noErrors(errors);await context.close();
});

test('historical run coaching review shows split evidence and weekly review fits mobile',async()=>{
 const d=fresh(),date='2026-10-12';
 const part=(i,seconds)=>({key:'fictional-'+i,label:'Work '+i,intensity:'INTERVAL',durationType:'DISTANCE',durationValue:350,actualSeconds:seconds,actualDistanceMeters:350});
 d.runs=[{id:'fictional-review',date,distance:2.23,minutes:28,seconds:15,effort:7,avgHR:116,runType:'Quality',workout:{planId:'fictional-plan',title:'Fictional repeat session',steps:[part(1,83),part(2,87),part(3,85)]}}];
 const {page,context,errors}=await newPage(360,d);
 await nav(page,'History');await page.locator('.history-group[data-kind="run"]>summary').click();await page.locator('.history-entry>summary').click();await page.locator('.run-review-disclosure>summary').click();
 assert.equal(await page.locator('.split-bar-row').count(),3);assert.match(await page.locator('.run-coaching').innerText(),/3 of 3 planned work parts/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await nav(page,'Progress');assert.ok(await page.getByRole('region',{name:'Weekly coaching review'}).isVisible());assert.match(await page.locator('.weekly-coaching').innerText(),/week to date/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual((await storage(page)).runs,d.runs);await noErrors(errors);await context.close();
});


test('APEX plan colors and chronological tempo stage logging on a phone',async()=>{
 const {page,context,errors}=await newPage(390,null,base,false,'2027-01-13T10:00:00-05:00');
 await nav(page,'Plan');
 assert.equal(await page.locator('.run-week').count(),1);
 await page.locator('.session-card.run[data-date="2027-01-13"]').click();
 assert.equal(await page.locator('.run-steps .stage-row').count(),6);
 assert.equal(await page.locator('.run-steps .stage-row.stage-tempo').count(),2);
 await page.getByRole('button',{name:'Enter Garmin results',exact:true}).click();
 const stages=page.locator('#planned-parts .planned-part');
 assert.equal(await stages.count(),6);
 assert.match(await stages.nth(2).getAttribute('class'),/stage-recovery/);
 assert.equal(await stages.nth(2).locator('details.stage-recovery').getAttribute('open'),null);
 await stages.nth(2).locator('summary').first().click();
 await stages.nth(2).locator('[id^="part-time-"]').fill('2:00');
 assert.equal(await stages.nth(3).locator('[id^="part-time-"]').inputValue(),'');
 for(const width of [360,390,430]){
  await page.setViewportSize({width,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await noErrors(errors);await context.close();
});

test('light appearance is default and dark preference survives reload',async()=>{
 const {page,context,errors}=await newPage(390,null,base,false,'2027-01-13T10:00:00-05:00');
 assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
 await nav(page,'Settings');
 assert.equal(await page.locator('#apex-theme').inputValue(),'Light');
 await page.locator('#apex-theme').selectOption('Dark');
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 await page.reload({waitUntil:'networkidle'});
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 await nav(page,'Settings');
 await page.locator('#apex-theme').selectOption('Light');
 assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
 await nav(page,'Plan');await page.locator('.session-card.run[data-date="2027-01-13"]').click();
 assert.equal(await page.locator('.stage-row.stage-tempo').count(),2);
 await page.screenshot({path:'qa-output/'+engine+'-light-tempo.png',fullPage:true});
 await noErrors(errors);await context.close();
});


test('completion feedback is optional and corrections retain prior ratings on skip',async()=>{
 const {page,context,errors}=await newPage(360,null,base,false,'2027-01-13T10:00:00-05:00');
 await page.locator('[data-action="lift"]').first().click();
 assert.equal(await page.locator('[data-action="finish-lift"]').count(),1);
 assert.equal(await page.locator('#effort').count(),0);
 assert.equal(await page.locator('#lift-notes').count(),0);
 assert.equal(await page.locator('.workout-tools').getAttribute('open'),null);
 await page.locator('[data-action="finish-lift"]').click();
 assert.equal(await page.locator('dialog').count(),0);
 await page.locator('.movement.focus input[type=checkbox]').click();
 await page.locator('[data-action="finish-lift"]').click();
 await page.locator('#effort').selectOption('6');
 await page.locator('#limiter input[value="Legs / calves"]').check();
 await page.locator('#limiter input[value="Time"]').check();
 await page.locator('#limiter input[value="None"]').check();
 assert.equal(await page.locator('#limiter input:checked').count(),1);
 await page.locator('#limiter input[value="Legs / calves"]').check();
 await page.locator('#limiter input[value="Time"]').check();
 assert.equal(await page.locator('#limiter input[value="None"]').isChecked(),false);
 await page.locator('.finish-notes>summary').click();
 await page.locator('#lift-notes').fill('Synthetic feedback note');
 assert.ok(await page.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1));
 await page.screenshot({path:'qa-output/'+engine+'-finish-feedback.png',fullPage:true});
 await page.locator('[data-action="finish-save"]').click();
 let saved=(await storage(page)).lifts[0];assert.equal(saved.finished,true);assert.equal(saved.effort,'6');assert.equal(saved.limiter,'Legs / calves');assert.deepEqual(saved.limiters,['Legs / calves','Time']);
 await page.locator('.history-group[data-kind="lift"]>summary').click();
 await page.locator('.history-entry>summary').click();
 await page.getByRole('button',{name:'Correct entry',exact:true}).click();
 await page.locator('[data-action="finish-lift"]').click();
 assert.equal(await page.locator('#effort').inputValue(),'6');assert.equal(await page.locator('#limiter input:checked').count(),2);
 await page.locator('#effort').selectOption('8');
 await page.locator('[data-action="finish-skip"]').click();
 saved=(await storage(page)).lifts[0];assert.equal(saved.effort,'6');assert.deepEqual(saved.limiters,['Legs / calves','Time']);assert.equal(saved.notes,'Synthetic feedback note');assert.equal(saved.exercises.flatMap(e=>e.sets).filter(s=>s.done).length,1);
 await noErrors(errors);await context.close();
});

test('private athlete history imports locally, survives reload and never enters training records',async()=>{
 const seed=fresh();seed.runs=[{id:'existing-run',date:'2026-10-11',distance:2,minutes:20,seconds:0}];
 const {page,context,errors}=await newPage(390,seed,base,false,'2026-10-12T10:00:00-04:00');
 const archive={schema:'apex-athlete-v1',runs:[{id:'run-test-1',date:'2026-09-03',surface:'outdoor',distance:5000,elapsed:1600,kind:'easy'}],bests:[],goals:{runSeconds:1500,pullups:15}};
 await nav(page,'Settings');
 await page.locator('details[data-disclosure="settings-archive"]>summary').click();
 await page.locator('#athlete-file').setInputFiles({name:'athlete-test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(archive))});
 await page.getByRole('button',{name:'Import history',exact:true}).click();
 assert.match(await page.locator('main').innerText(),/1 archived running records loaded/);
 assert.deepEqual((await storage(page)).runs,seed.runs);
 assert.equal((await storage(page)).athlete,undefined);
 await nav(page,'Progress');
 assert.match(await page.locator('main').innerText(),/Performance goals/);
 await page.getByRole('button',{name:'Running',exact:true}).click();
 assert.match(await page.getByRole('region',{name:'Personal running baseline'}).innerText(),/Historical runs/);
 for(const width of [360,390,430]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await page.reload({waitUntil:'networkidle'});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('apex-private-athlete-v1')).runs.length),1);
 assert.deepEqual((await storage(page)).runs,seed.runs);
 await noErrors(errors);await context.close();
});


test('mobile settings stay compact and light/dark input text remains legible',async()=>{
 const {page,context,errors}=await newPage(390,null,base,false,'2027-01-13T10:00:00-05:00');
 await nav(page,'Settings');
 assert.doesNotMatch(await page.locator('meta[name=viewport]').getAttribute('content'),/user-scalable=no/);
 await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}));
 await page.reload({waitUntil:'networkidle'});await nav(page,'Settings');
 assert.match(await page.locator('meta[name=viewport]').getAttribute('content'),/maximum-scale=1,user-scalable=no/);
 assert.ok(await page.locator('#apex-theme').isVisible());
 for(const id of ['profile','archive','records','preferences'])assert.equal(await page.locator('details[data-disclosure="settings-'+id+'"]').getAttribute('open'),null);
 await page.locator('details[data-disclosure="settings-records"]>summary').click();
 assert.ok(await page.getByRole('button',{name:'Export JSON',exact:true}).isVisible());
 const checkInputs=async()=>{const sample=await page.evaluate(()=>{const node=document.createElement('div');node.className='movement';node.innerHTML='<div class="set-row"><input type="number" value="6"></div><div class="field"><textarea>test</textarea></div>';document.querySelector('main').append(node);return [...node.querySelectorAll('input,textarea')].map(x=>({color:getComputedStyle(x).color,bg:getComputedStyle(x).backgroundColor,size:parseFloat(getComputedStyle(x).fontSize)}));});
 for(const field of sample){assert.notEqual(field.color,field.bg);assert.ok(field.size>=16);}};
 await checkInputs();
 await page.locator('#apex-theme').selectOption('Dark');
 await checkInputs();
 assert.ok(await page.locator('#apex-theme').isVisible());
 await noErrors(errors);await context.close();
});


test('adaptive coach previews a specific local adjustment without writing until confirmation',async()=>{
 const seed=fresh();seed.lifts=['2027-01-10','2027-01-12'].map((date,i)=>({id:'fictional-grip-'+i,date,session:'Fictional prior session',finished:true,effort:'6',limiter:'Grip',exercises:[]}));
 const {page,context,errors}=await newPage(390,seed,base,false,'2027-01-14T10:00:00-05:00');
 const card=page.getByRole('region',{name:'Adaptive coaching'});
 assert.match(await card.innerText(),/Keep pull-ups first/);
 assert.equal(await card.locator('.coach-card-details').getAttribute('open'),null);
 await card.locator('.coach-toggle').click();
 assert.ok(await card.locator('.coach-card-content').isVisible());
 await card.locator('.coach-toggle').click();assert.equal(await card.locator('.coach-card-content').isVisible(),false);
 await card.locator('.coach-toggle').click();
 await card.locator('[data-disclosure="coach-evidence"]>summary').click();assert.match(await card.innerText(),/grip fatigue or a grip limitation on 2 days/i);
 const before=await storage(page);
 await card.getByRole('button',{name:'Preview adjustment'}).click();
 assert.match(await page.locator('#dialog').innerText(),/sets/);
 await page.getByRole('button',{name:'Keep original plan'}).click();
 assert.deepEqual((await storage(page)).overrides,before.overrides);
 await card.getByRole('button',{name:'Preview adjustment'}).click();
 await page.getByRole('button',{name:'Apply to APEX plan'}).click();
 const after=await storage(page);assert.deepEqual(after.lifts,before.lifts);
 assert.deepEqual(after.runs,before.runs);assert.deepEqual(after.moves,before.moves);
 assert.ok(Object.values(after.overrides).some(p=>p.moves.some(m=>/carry/i.test(m[0])&&m[1]===1)));
 await noErrors(errors);await context.close();
});


test('stimulus advice stays collapsible and new prep checks persist after reopening',async()=>{
 const data=fresh();
 data.lifts=['2026-12-27','2026-12-31'].map((date,i)=>({id:'stimulus-fixture-'+i,date,session:'Example press',role:'push',finished:true,effort:5,limiters:['None'],exercises:[{name:'Dumbbell bench press',exerciseId:'dumbbell-bench-press',category:'A1',unit:'reps',target:8,sets:Array.from({length:3},()=>({done:true,reps:9,weight:50}))}]}));
 const {page,context,errors}=await newPage(390,data,base,false,'2027-01-05T10:00:00-05:00');
 const card=page.getByRole('region',{name:'Adaptive coaching'});
 assert.match(await card.innerText(),/Ready for a little more/);await card.locator('.coach-toggle').click();
 assert.match(await card.innerText(),/smallest weight increase/);await card.locator('[data-disclosure="coach-evidence"]>summary').click();assert.match(await card.innerText(),/50 × 9/);
 assert.deepEqual((await storage(page)).lifts.map(l=>({id:l.id,sets:l.exercises[0].sets})),data.lifts.map(l=>({id:l.id,sets:l.exercises[0].sets})));
 await page.locator('[data-action="lift"]').first().click();
 const warm=page.locator('[data-disclosure="warmup"]');await warm.locator('summary').click();const before=await warm.locator('.prep').allTextContents();
 assert.equal(before.length,4);await warm.locator('[data-stage="warmup"]').nth(1).check();
 await warm.getByRole('button',{name:'Guide'}).nth(1).click();assert.equal(await page.locator('.guide-steps li').count(),3);
 await page.getByRole('button',{name:'Close dialog'}).click();
 await nav(page,'Today');await page.locator('[data-action="lift"]').first().click();
 const restored=page.locator('[data-disclosure="warmup"]');assert.deepEqual(await restored.locator('.prep').allTextContents(),before);
 assert.equal(await restored.locator('[data-stage="warmup"]').nth(1).isChecked(),true);
 assert.equal((await storage(page)).lifts.find(x=>x.date==='2027-01-05').prepVersion,3);
 await noErrors(errors);await context.close();
});
