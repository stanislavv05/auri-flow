await window.flowReady;
const q=window.qa;
const checkResults={checks:0,failed:[],viewport:[innerWidth,innerHeight],reduced:q.reduced,api:typeof motionEnabled==="function",samples:{}};
const assert=(condition,why)=>{checkResults.checks++;if(!condition)checkResults.failed.push(why)};
const durations=[];
const pulse=ms=>new Promise((resolve,reject)=>{
  const t=performance.now();
  function turn(now){
    if(performance.now()-t>ms)resolve(true);
    else q.pulse(turn)
  }
  q.pulse(turn)
});
const cssActive=()=>document.getAnimations().filter(a=>a.playState==="running"||a.pending);
const checkFinished=(stage)=>{
  const active=cssActive();
  const names=active.map(a=>[a.effect.target?.className?.baseVal??a.effect.target?.className,a.animationName||a.transitionProperty||"web",a.playState,a.effect.getTiming().duration]);
  assert(!names.length,stage+" not settled "+JSON.stringify(names.slice(0,8)));
  assert(!q.frames.size,stage+" queued frames "+q.frames.size)
};
const selected=()=>document.querySelector('.nav.active')?.dataset.a;
const targetFor=(list)=>'proj:'+list;
const rowCount=()=>main.querySelectorAll('.task[data-id]').length;
const immediate=key=>{
  const button=control(key);if(!button)throw Error('Missing button '+key);
  button.click()
};
const widthOkay=(stage)=>{
  for (const element of [main,document.querySelector('aside'),modal.open?modal:null]){
    if(element)assert(element.scrollWidth<=element.clientWidth+4,stage+" overflow "+element.tagName+' '+(element.scrollWidth-element.clientWidth))
  }
};
const artCorrect=(stage)=>{
 const ratio=progress()/1000;
 const mount=document.querySelector('.model,.bust');
 const ring=mount?.querySelector('.orbProgress');
 const fill=mount?.querySelector('.crystalFill');
 const marker=mount?.querySelector('.beacon');
 if(motif===2&&marker){
   const [x,y]=summitRoute.at(ratio);
   assert(Math.abs(+marker.getAttribute('cx')-x)<0.2 && Math.abs(+marker.getAttribute('cy')-y)<0.2,stage+' Summit marker');
 }else if(motif===1&&fill)assert(Math.abs(+fill.getAttribute('y')-(369-342*ratio))<0.2, stage+' Crystal fill');
 else if(motif===0&&ring)assert(Math.abs(parseFloat(ring.getAttribute('stroke-dasharray'))-ratio*100)<0.1,stage+' Orbit ring');
 else assert(false,stage+' missing art');
 const bar=document.querySelector('.lvlBar .bar span');
 assert(!!bar&&Math.abs(bar.getBoundingClientRect().width-bar.parentElement.getBoundingClientRect().width*ratio)<2,stage+' XP meter')
};
try{
 assert(document.visibilityState==='visible','harness suspended');
 assert(state.tasks.length===714,'fixture loaded');
 if(checkResults.api)assert(motionEnabled()===!q.reduced,'reduce motion flag');
 await pulse(1320);
 checkFinished('boot');
 artCorrect('boot');
 const m1=q.runs.length;
 immediate('new');
 assert(modal.open&&document.activeElement?.name==='title','autofocus immediately');
 const sampleModal=()=>[+getComputedStyle(modal).opacity,getComputedStyle(modal).transform,cssActive().length];
 const samples=[sampleModal()];
 assert(getComputedStyle(modal).pointerEvents!=='none'&&!modal.inert,'modal interactive immediately');
 await pulse(52);samples.push(sampleModal());
 widthOkay('new');
 await pulse(310);samples.push(sampleModal());
 checkResults.samples.dialog=samples;
 assert(samples.at(-1)[0]===1,'dialog fully visible');
 if(!q.reduced&&checkResults.api)assert(samples[0][0]!==1||samples[0][1]!==samples[2][1]||q.runs.length>m1,'no modal entrance');
 if(q.reduced)assert(samples[0][0]===1&&samples[0][1]===samples[2][1],'reduced modal entrance');
 for(let i=0;i<6;i++){
  immediate('close');
  assert(!modal.open,'modal not immediately closed '+i);
  immediate('search');
  assert(modal.open&&document.activeElement.id==='query','find after close '+i);
  immediate('close');
  immediate('new');
  assert(modal.open&&document.activeElement?.name==='title','new after search '+i)
 }
 await pulse(360);
 assert(modal.open&&document.activeElement?.name==='title','reopen survived closing transition');
 immediate('close');
 await pulse(380);
 checkFinished('modal cycles');
 if(checkResults.api){
   const shade=document.querySelector('#flowShade');
   assert(!modal.hasAttribute('data-leaving')&&!modal.inert,'orphaned closing state');
   if(shade)assert(getComputedStyle(shade).pointerEvents==='none'&&getComputedStyle(shade).opacity==='0','backdrop blocked clicks');
 }
 assert(!document.querySelector('dialog[open]'),'ghost modal');
 for(let i=0;i<45;i++){
   const j=1+i%11;
   const dest=targetFor(j);
   const started=performance.now();
   immediate(dest);
   void main.offsetHeight;
   durations.push(performance.now()-started);
   assert(state.filter===j&&selected()===dest&&document.querySelector('h1')?.textContent===projs[j],'list identity '+i);
   assert(rowCount()===state.tasks.filter(t=>!t.done&&t.p===j).length,'list row count '+i);
   if(i%5===1)await pulse(10)
 }
 const settled=selected();await pulse(1220);
 assert(selected()===settled,'late nav callback');
 widthOkay('lists');
 checkFinished('lists');
 artCorrect('lists');
 immediate('proj:4');
 main.scrollTop=500;const prev=main.scrollTop;
 immediate('proj:7');immediate('proj:4');
 assert(Math.abs(main.scrollTop-prev)<2,'cached scroll position');
 await pulse(200);
 assert(Math.abs(main.scrollTop-prev)<2,'late cached scroll');
 immediate('tab:0');
 const xp0=xp();
 immediate('habit:1');
 assert(state.hab[1]&&control('habit:1').getAttribute('aria-pressed')==='true','habit immediate');
 assert(xp()===xp0+10,'habit XP');
 const observed=()=>{const span=document.querySelector('.lvlBar .bar span');return Math.round(span.getBoundingClientRect().width/span.parentElement.getBoundingClientRect().width*1000)};
 const meterStart=observed();
 await pulse(90);
 const meterHalf=observed();
 checkResults.samples.meter=[meterStart,meterHalf,progress()];
 if(checkResults.api&&!q.reduced)assert(meterHalf!==meterStart&&Math.abs(progress()-meterHalf)<Math.abs(progress()-meterStart),'XP meter moves');
 if(checkResults.api&&q.reduced)assert(Math.abs(progress()-meterStart)<2,'XP meter instant');
 immediate('habit:1');
 assert(xp()===xp0,'habit reset');
 immediate('proj:1');
 if(!state.showDone)immediate('showDone');
 const task0=state.tasks.find(t=>t.remote==='q-task-0');
 await act('done:'+task0.id);
 assert(state.tasks.find(t=>t.id===task0.id).done && xp()===xp0+10,'complete XP');
 assert(control('done:'+task0.id)?.querySelector('.box.done'),'completion visible');
 await pulse(360);
 assert(state.tasks.find(t=>t.id===task0.id).done&&selected()==='proj:1','resync preserves completion');
 await act('undo');
 assert(!state.tasks.find(t=>t.id===task0.id).done && xp()===xp0,'undo XP');
 assert(q.writes.length===2,'check/uncheck only');
 await pulse(1290);
 artCorrect('undo');
 checkFinished('undo');
 immediate('tab:2');
 checkResults.samples.chart=cssActive().length;
 for(const i of [1,0,1,0]){
   immediate('week:'+i);
   assert(state.week===i&&control('week:'+i)?.getAttribute('aria-pressed')==='true','week selected '+i);
   const values=[...document.querySelectorAll('.ins-time')].map(e=>+e.textContent);
   const expected=insWeek(i===1).filter(d=>!d.future).map(d=>d.done);
   assert(JSON.stringify(values)===JSON.stringify(expected),'week data '+i);
   await pulse(34)
 }
 await pulse(1650);
 checkFinished('weeks');
 widthOkay('weeks');
 immediate('tab:1');
 for(const i of [0,1,2]){
  immediate('motif:'+i);
  assert(motif===i&&control('motif:'+i).getAttribute('aria-pressed')==='true','selected motif '+i);
  await pulse(80);
  immediate('tab:0');immediate('tab:1');
  await pulse(1100);
  checkFinished('motif '+i);
  artCorrect('motif '+i);
 }
 immediate('skill:2');immediate('newSkill:2');
 assert(modal.open&&document.activeElement?.name==='title'&&modal.querySelector('[name="s"]')?.value==='2','skill dialog to task');
 immediate('close');
 immediate('tab:0');
 await pulse(1280);checkFinished('final');
 artCorrect('final');
 if(checkResults.api&&!q.reduced) {
   immediate('tab:1'); immediate('motif:0'); act('new'); await pulse(55);
   q.reduced=true;
   reduceMotion.dispatchEvent(new Event('change'));
   await pulse(60);
   assert(!motionEnabled()&&document.documentElement.classList.contains('quiet'),'live reduced setting');
   checkFinished('reduce during animations');
   immediate('close');
   assert(!modal.open&&!modal.hasAttribute('data-leaving')&&!modal.inert,'instant close in reduced mode');
   artCorrect('reduced');
 }
 assert(!q.errors.length,'JS '+JSON.stringify(q.errors));
 assert(!q.injection,'unsafe task contents');
 if(checkResults.api&&checkResults.reduced)assert(q.runs.length===0,'WAAPI despite reduce '+JSON.stringify(q.runs.slice(0,5)));
 if(checkResults.api&&!checkResults.reduced)assert(q.runs.length>0||q.framesRun>0||checkResults.samples.chart>0,'missing motion')
}catch(e){checkResults.failed.push(String(e)+' '+String(e.stack).slice(0,180))}
durations.sort((a,b)=>a-b);
checkResults.navMs={p50:durations[22],p95:durations[42],worst:durations.at(-1)};
checkResults.waapiStarts=q.runs.length;checkResults.rafCalls=q.framesRun;
checkResults.errors=q.errors.slice(0,3);
return JSON.stringify(checkResults);
