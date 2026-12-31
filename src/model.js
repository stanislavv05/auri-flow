'use strict';
const $=q=>document.querySelector(q);
const escapeText=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const icon=(k,s=18,cls='')=>`<svg width="${s}" height="${s}" class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]||icons.Circle}</svg>`;

const logo=`<svg viewBox="0 0 64 64" class="mark" aria-hidden="true"><path fill="currentColor" d="M13 48 28 16Q32 9 36 16L51 48H42L32 25 22 48Z M26 46 29 39H35L38 46Z"/></svg>`;
let lang='en';
let lists=[{id:'',writable:true}], apple=[], access='loading', preferred='';
const accents=['#d7b678','#80c3ff','#98d2bd','#c6a9ec','#fa9b8a','#9db8ea','#bbc788','#e1b4cf','#8ad2dc','#ce9858','#adaaff','#ebad86'];
function tr(ru,en){return lang==='ru'?ru:en}
function updateLocale(){
  if(document.documentElement)document.documentElement.lang=lang;
  document.title='Auri Flow';
  window.webkit?.messageHandlers?.formaLocale?.postMessage(lang);
}
let modes,tabs,projs,skills,habits;
const prefs={motion:true,list:null,skillNames:Array(8).fill(''),habitNames:Array(3).fill('')};
function localizeData(){
 modes=tr(['Глубокий синий','Контраст','Кремовый'],['Deep Blue','Contrast','Cream']);
 tabs=[['Sun',tr('Сегодня','Today')],['Orbit',tr('Прогресс','Progress')],['ChartColumn',tr('Аналитика','Insights')]];
 projs=[tr('На Mac','On My Mac'),...lists.slice(1).map(l=>l.name)];
 skills=[
  [tr('Продажи','Sales'),'Handshake',1,0],
  [tr('Продукт','Product'),'Boxes',1,0],
  [tr('Маркетинг','Marketing'),'Megaphone',1,0],
  [tr('Стратегия','Strategy'),'Compass',1,0],
  [tr('Спорт','Fitness'),'Dumbbell',1,0],
  [tr('Обучение','Learning'),'BookOpen',1,0],
  [tr('ИИ и автоматизация','AI & Automation'),'BrainCircuit',1,0],
  [tr('Дисциплина','Discipline'),'Target',1,0]
 ];
 habits=[['BookOpen',tr('Чтение','Reading'),5],['Activity',tr('Разминка','Warm-up'),4],['NotebookText',tr('Итог дня','Daily review'),7]];
 prefs.skillNames.forEach((v,i)=>{if(v)skills[i][0]=v});
 prefs.habitNames.forEach((v,i)=>{if(v)habits[i][1]=v});
}

function isoDay(d=new Date()){
 return [String(d.getFullYear()).padStart(4,'0'),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function noon(day){return new Date(day+'T12:00:00')}
function shift(day,num){const d=noon(day);d.setDate(d.getDate()+num);return isoDay(d)}
function validDay(s){return typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && isoDay(noon(s))===s}
let realDay=isoDay(), day=realDay;
let modal=$('#modal'),root=$('#root'),notice=$('#notice'),toastTimer;
const freshTimer=()=>({seconds:1500,end:0,total:1500});
const timer=freshTimer();
const state={timer,tasks:[],local:[],meta:Object.create(null),habitLog:Object.create(null),hab:[],look:0,tab:0,filter:-1,sort:0,week:0,focus:'',nextId:1,showDone:false};
const key='auriflow.v1';
const native=window.webkit?.messageHandlers?.flow;
const send=payload=>native.postMessage(payload);
let ready=false, pendingSave=Promise.resolve(), writing=false, saveFailed=false, previousSave='', readFailed=false;
const taskTitle=t=>t.title;
const sessionActive=({timer})=>timer.end!==0 || timer.seconds<timer.total;
const onDay=(t,d)=>t.done?t.completed===d:!!t.date && (t.date===d || (d===realDay&&t.date<d));
const inView=t=>state.filter===-1?onDay(t,day):state.filter===-2||t.p===state.filter;
const openInView=t=>!t.done && inView(t);
function focusedTask(current){
 const selected=current.tasks.find(t=>!t.done && t.key===current.focus);
 if(sessionActive(current))return selected;
 return selected && openInView(selected)?selected:current.tasks.find(openInView)
}
function chooseDayHabits(){
 state.hab=state.habitLog[realDay]??Array(habits.length).fill(false);
}
function payload(){
 const {local,meta,habitLog,look,sort,focus,nextId,showDone}=state;
 return JSON.stringify({version:1,prefs,lang,motif,local,meta,habitLog,look,sort,focus,nextId,showDone,timer})
}
function restore(raw){
 if(!raw)return;
 const d=JSON.parse(raw);
 if(d?.version!==1||!Array.isArray(d.local)||!d.meta||!d.habitLog||!Number.isSafeInteger(d.nextId)||d.nextId<1)throw Error('DATA');
 const ids=new Set();
 const validMeta=t=>t&&Number.isInteger(t.s)&&t.s>=-1&&t.s<8&&Number.isInteger(t.m)&&t.m>=0&&t.m<=1440;
 for(const t of d.local){
   if(!validMeta(t)||typeof t.title!=='string'||!Number.isSafeInteger(t.id)||t.id<1||t.id>=d.nextId||ids.has(t.id)||
      !(t.date===''||validDay(t.date))||!(t.time===''||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t.time))||
      typeof t.done!=='boolean'||(t.done?!validDay(t.completed):t.completed!==''))throw Error('TASK');
   ids.add(t.id)
 }
 if(!Object.values(d.meta).every(validMeta)||!Object.entries(d.habitLog).every(([d,v])=>validDay(d)&&Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==='boolean')))throw Error('PROGRESS');
 state.local=d.local;state.meta=Object.assign(Object.create(null),d.meta);state.nextId=d.nextId;
 state.habitLog=Object.assign(Object.create(null),d.habitLog);state.showDone=!!d.showDone;
 state.focus=typeof d.focus==='string'?d.focus:'';
 if([0,1,2].includes(d.look))state.look=d.look;
 if([0,1,2].includes(d.motif))motif=d.motif;
 if(d.sort===1)state.sort=1;
 for(const k of ['skillNames','habitNames']){
   const names=d.prefs?.[k];
   if(Array.isArray(names)&&names.length===prefs[k].length&&names.every(v=>typeof v==='string'))prefs[k]=names
 }
 prefs.motion=d.prefs?.motion!==false;
 if(typeof d.prefs?.list==='string')prefs.list=d.prefs.list;
 if(d.lang==='ru')lang='ru';
 if(d.timer?.total===1500&&Number.isInteger(d.timer.seconds)&&d.timer.seconds>=0&&d.timer.seconds<=1500&&Number.isSafeInteger(d.timer.end)&&d.timer.end>=0)Object.assign(timer,d.timer)
}
function warning(){
 let n=$('#saveWarning');
 if(!n){n=document.createElement('button');n.id='saveWarning';document.body.appendChild(n)}
 n.hidden=!saveFailed;
 n.textContent=tr('Не сохранилось на Mac. Повторить','Could not save on Mac. Retry');
 n.onclick=()=>save(true)
}
function save(force=false){
 if(!ready||readFailed)return pendingSave;
 const json=payload();
 if(!force&&previousSave===json&&!saveFailed)return pendingSave;
 previousSave=json;
 pendingSave=pendingSave.then(async()=>{
   try{
    if(native)await send({op:'save',json});else localStorage.setItem(key,json);
    if(saveFailed){saveFailed=false;warning()}
   }catch{saveFailed=true;warning()}
 });
 return pendingSave
}
window.flowFlush=async()=>{
 if(writing)return false;
 await pendingSave;
 if(saveFailed)await save(true);
 return !saveFailed&&!writing
};
function toast(message,undoable=false){
  notice.textContent=message;
  if(undoable && notice.insertAdjacentHTML)notice.insertAdjacentHTML('beforeend',btn('undo',tr('Отменить','Undo'),'undoButton'));
  notice.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>notice.classList.remove('show'),undoable?4200:2200);
}
const mins=m=>m>=60?Math.floor(m/60)+tr(' ч','h')+(m%60?' '+m%60+tr(' мин','m'):''):m+tr(' мин',' min');
const xpTotal=()=>progress()+tr(' / 1 000 XP',' / 1,000 XP');
const xpRemaining=()=>tr('до ур. ','Level ')+(level()+1)+' · '+(1000-progress())+tr(' XP',' XP left');
const checkLabel=t=>(t.done?tr('Вернуть задачу - ','Mark incomplete - '):tr('Завершить задачу - ','Complete task - '))+taskTitle(t);
const sum=(list,f)=>list.reduce((v,t)=>v+f(t),0);

const points=t=>t.m||10;
const completed=()=>state.tasks.filter(t=>t.done&&t.completed===realDay);
const xp=()=>sum(completed(),points)+state.hab.filter(Boolean).length*10;
function lifetime(s){
 return sum(state.tasks,t=>t.done&&(s===undefined||t.s===s)?points(t):0)+sum(Object.values(state.habitLog),row=>row.reduce((v,yes,i)=>v+(yes&&(s===undefined||habits[i][2]===s)?10:0),0))
}
const level=()=>1+Math.floor(lifetime()/1000);
const progress=()=>lifetime()%1000;
const skillPoints=s=>sum(completed().filter(t=>t.s===s),points)+(habits.some((h,i)=>h[2]===s&&state.hab[i])?10:0);
const skillLevel=s=>1+Math.floor(lifetime(s)/100);
const skillPct=s=>lifetime(s)%100;
const remoteIds=new Map();
let nextRemote=1000000000;
function merge(){
 const byList=new Map(lists.map((l,i)=>[l.id,i]));
 const all=state.local.map(t=>({...t,key:'local:'+t.id,p:0}));
 for(const a of apple){
  const p=byList.get(a.list);
  if(!p)continue;
  if(!remoteIds.has(a.id))remoteIds.set(a.id,nextRemote++);
  const meta=state.meta[a.id];
  all.push({...a,s:meta?.s??-1,m:meta?.m??0,p,id:remoteIds.get(a.id),remote:a.id,key:'apple:'+a.id})
 }
 state.tasks=all;
}
function applySnapshot(s){
 if(!s||!['authorized','restricted','denied','notDetermined'].includes(s.status))throw Error('FLOW_FETCH');
 const prev=lists[state.filter]?.id, authorized=s.status==='authorized';
 access=s.status;
 lists=[lists[0],...(authorized?s.lists:[])];
 apple=authorized?s.tasks:[];
 preferred=s.defaultList||'';
 if(prev)state.filter=lists.findIndex(l=>l.id===prev);
 localizeData();merge()
}
function failure(e){
 const s=String(e);
 if(/STALE|NOT_FOUND/.test(s))return tr('Напоминание изменилось. Открой его заново.','Reminder changed. Reopen it to see the latest version.');
 if(/DENIED|READ_ONLY/.test(s))return tr('Нет доступа на запись. Проверь доступ к Напоминаниям.','No write access. Check Reminders permissions.');
 if(/NEEDS_APPLE|RECURR|COMPLEX|ALARM/.test(s))return tr('Измени эту задачу в Apple Напоминаниях, чтобы сохранить её настройки.','Edit this item in Apple Reminders to preserve its settings.');
 if(/DATE|TIME/.test(s))return tr('Проверь дату и время.','Check the date and time.');
 return tr('Не удалось подтвердить изменение. Проверь запись в Напоминаниях.','Change unconfirmed. Check the item in Apple Reminders.')
}
let writeEpoch=0,reading=false,refreshNeeded=false,lastSnapshot='',syncError=false;
function snapshotSignature(snap){
 return JSON.stringify([snap.status,snap.defaultList,
  snap.lists?.map(l=>[l.id,l.name,l.writable]),snap.tasks?.map(t=>[t.id,t.revision,t.list,t.title,t.date,t.time,t.done,t.completed,t.recurring]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)])
}
async function sync(manual=false){
 if(!native||!ready)return;
 if(reading||writing||modal.open){refreshNeeded=true;return}
 reading=true;refreshNeeded=false;
 const startEpoch=writeEpoch;
 try{
  let snap=await send({op:'snapshot'});
  if(snap.status==='notDetermined'&&(manual||access==='loading'))snap=await send({op:'authorize'});
  if(startEpoch!==writeEpoch||writing||modal.open){refreshNeeded=true;return}
  const fingerprint=snapshotSignature(snap);
  if(lastSnapshot!==fingerprint||syncError){
   applySnapshot(snap);lastSnapshot=fingerprint;syncError=false;render()
  }
  if(manual)toast(access==='authorized'?tr('Напоминания обновлены','Reminders updated'):tr('Доступ не предоставлен','Reminders access unavailable'))
 }catch{
  if(access==='loading')access='notDetermined';
  if(!syncError){syncError=true;render()}
  if(manual)toast(tr('Не удалось обновить Напоминания','Could not refresh Reminders'))
 }finally{reading=false;if(refreshNeeded&&!modal.open&&!writing)queueMicrotask(sync)}
}
window.flowRefresh=()=>{tick();sync()};
modal.addEventListener('close',()=>{if(refreshNeeded)sync()});
async function changeApple(req){
 if(writing)throw Error('FLOW_BUSY');
 writing=true;writeEpoch++;
 try{
  const {task,verified}=await send(req);
  if(!task?.id)throw Error('FLOW_SAVE');
  if(req.id&&req.id!==task.id&&state.meta[req.id])state.meta[task.id]={...state.meta[req.id]};
  apple=apple.filter(t=>t.id!==req.id && t.id!==task.id);
  apple.push(task);
  // A read-back identical to our just-rendered change need not replace the UI.
  lastSnapshot=snapshotSignature({status:access,defaultList:preferred,lists:lists.slice(1),tasks:apple});
  return {task,verified:verified===true}
 }finally{
  writing=false;
  setTimeout(()=>sync(),100)
 }
}

