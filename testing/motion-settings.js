await window.flowReady;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const output={failed:[],viewport:[innerWidth,innerHeight],dialogs:[],effects:[]};
await wait(900);
const assert=(x,where)=>{if(!x)output.failed.push(where)};
document.addEventListener('animationstart',e=>output.effects.push(e.animationName));
act('habit:1');await wait(1200);
assert(!document.querySelector('.flow-fill,.flow-glint'),'glints remain');
if(!qa.reduced)assert(output.effects.includes('flow-sheen')&&output.effects.includes('flow-sweep'),'missing shimmer');
if(qa.reduced)assert(output.effects.length===0,'unwanted glint');
for(const langId of ['en','ru']){
 if(lang!==langId)act('language');
 act('prefs');await wait(330);
 const tick=$('#preferences').elements.enableMotion;
 const header=document.querySelector('#motionSetting');
 const visible=getComputedStyle(modal);
 const label=header.getBoundingClientRect();
 const box=tick.getBoundingClientRect();
 assert(box.x>=label.x&&box.right<=label.right+1&&box.width>13&&box.height>13,'setting clipped '+langId);
 assert(modal.scrollWidth<=modal.clientWidth+1&&['auto','scroll'].includes(visible.overflowY),'dialog overflow '+langId);
 const r=modal.getBoundingClientRect();
 output.dialogs.push([langId,r.width,r.height,modal.scrollHeight,box.width,box.height,visible.overflowY]);
 modal.scrollTop=modal.scrollHeight;
 const f=document.querySelector('#preferences button[type="submit"]').getBoundingClientRect();
 assert(f.top>0&&f.bottom<innerHeight,'save clipped '+langId);
 tick.checked=false;$('#preferences').requestSubmit();await flowFlush();await wait(230);
 assert(!motionEnabled()&&!modal.open&&!modal.inert,'disabled '+langId);
 const before=qa.runs.length;
 act('new');act('close');act('tab:2');act('week:1');act('tab:0');act('prefs');await wait(60);
 assert(qa.runs.length===before,'animations persisted '+langId);
 $('#preferences').elements.enableMotion.checked=true;
 $('#preferences').requestSubmit();await flowFlush();await wait(280);
 assert(motionEnabled()===!qa.reduced&&!modal.open&&!modal.hasAttribute('data-leaving'),'enable '+langId);
}
assert(qa.errors.length===0,'script errors');
return JSON.stringify(output)
