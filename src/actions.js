
let undoAction=null;
function goDate(d){
 if(!validDay(d))return;
 state.filter=-1;state.tab=0;day=d;
 repaint('navigate')
}
function calendar(){
 show(tr('Выбери день','Choose a date'),`<form id="calendar">
  <input type="date" name="date" aria-label="${tr('Дата','Date')}" required value="${day}">
  <div class="modalFoot">${btn('now',tabs[0][1],'outline')}<button class="primary">${tr('Перейти','Go to date')}</button></div></form>`);
 $('#calendar').onsubmit=e=>{e.preventDefault();const d=e.target.elements.date.value;if(validDay(d)){dismissFlowDialog();goDate(d)}}
}
function search(){
 show(tr('Поиск по всем спискам','Search all lists'),`<input autofocus id="query" type="search" placeholder="${tr('Название задачи или списка','Task or list name')}"><div class="modalList" id="results"></div>`);
 const items=state.tasks.slice().sort(order);
 const input=$('#query'),out=$('#results');
 input.oninput=()=>{
  const q=input.value.toLocaleLowerCase().trim();
  const matches=items.filter(t=>(t.title+' '+projs[t.p]).toLocaleLowerCase().includes(q));
  out.innerHTML=matches.slice(0,100).map(t=>btn('edit:'+t.id,check(t.done)+'<span>'+escapeText(t.title)+'<small>'+escapeText(projs[t.p])+'</small></span><small>'+shortDay(t.date)+'</small>','between')).join('')||tr('<p>Совпадений нет.</p>','<p>No results.</p>');
  if(matches.length>100)out.insertAdjacentHTML('beforeend',tr('<p>Первые 100. Уточни запрос.</p>','<p>First 100 shown. Narrow your search.</p>'))
 };
 input.oninput();input.focus()
}
function defaultProject(){
 if(state.tab===0&&state.filter>=0)return state.filter;
 return preferredProject()
}
function preferredProject(){
 const chosen=lists.findIndex(l=>l.id===prefs.list&&l.writable);
 if(chosen>=0)return chosen;
 const now=lists.filter(l=>l.name==='Now'&&l.writable);
 if(now.length===1)return lists.indexOf(now[0]);
 const first=lists.findIndex(l=>l.id===preferred&&l.id&&l.writable);
 return first>0?first:Math.max(0,lists.findIndex((l,i)=>i>0&&l.writable))
}
function edit(id,skill=-1){
 if(writing)return;
 const t=state.tasks.find(t=>t.id===id);
 if(id!==undefined&&!t)return;
 const o=t||{title:'',s:skill,p:defaultProject(),date:state.tab===0&&state.filter===-1?day:realDay,time:'',m:0};
 if(!lists[o.p]?.writable){
   show(tr('Только чтение','Read only'),'<p>'+escapeText(o.title)+'</p><p>'+escapeText(projs[o.p])+' · '+shortDay(o.date)+' '+escapeText(o.time)+'</p>');return
 }
 const opts=(arr,v,offset=0)=>arr.map((name,i)=>`<option value="${i+offset}" ${i+offset===v?'selected':''}>${escapeText(name)}</option>`).join('');
 const projOpts=projs.map((p,i)=>!lists[i].writable||t&&!!t.remote!==!!i?'':opts([p],o.p,i)).join('');
 show(t?tr('Изменить задачу','Edit task'):tr('Новая задача','New task'),`<form id="taskform" novalidate>
  <label>${tr('Задача','Task')}<textarea name="title" rows="1" autocomplete="off" maxlength="4096" required autofocus placeholder="${tr('Что хочешь сделать?','What needs to be done?')}">${escapeText(o.title)}</textarea></label>
  <div class="pair"><label>${tr('Список','List')}<select name="p">${projOpts}</select></label>
  <label>${tr('Навык','Skill')}<select name="s">${opts([tr('Без навыка','Unassigned'),...skills.map(s=>s[0])],o.s,-1)}</select></label></div>
  <div class="pair"><label>${tr('Дата','Date')}<input type="date" name="date" value="${escapeText(o.date)}"></label>
  <label>${tr('Время','Time')}<input type="time" name="time" value="${escapeText(o.time)}"></label></div>
  <div class="pair"><label>${tr('Длительность, мин','Estimate in minutes')}<input type="number" placeholder="${tr('Необязательно','Optional')}" min="1" max="1440" name="m" value="${o.m||''}"></label>
  <div class="clearTools">${btn('nodate',tr('Без даты','No date'),'textButton')}${btn('notime',tr('Без времени','All day'),'textButton')}</div></div>
  <div id="source"></div><div id="formError" role="alert"></div>
  <div class="modalFoot">${btn('close',tr('Отмена','Cancel'),'outline')}<button class="primary" type="submit">${t?tr('Сохранить','Save'):tr('Добавить','Add')}</button></div></form>`);
 const form=$('#taskform'),fields=form.elements;
 fields.title.value=o.title;
 const initialTitle=fields.title.value;
 const autosize=()=>{fields.title.style.height='auto';fields.title.style.height=Math.min(106,fields.title.scrollHeight+2)+'px'};
 autosize();fields.title.oninput=autosize;
 fields.title.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}};

 const error=message=>{$('#formError').textContent=message};
 function indicate(){
  if(!fields.date.value)fields.time.value='';
  fields.time.disabled=!fields.date.value;
  $('#source').textContent=fields.p.value==='0'?tr('Только на этом Mac.','Stored only on this Mac.'):
   tr('Список, название, дата и время сохраняются в Apple Напоминаниях. Навык и длительность остаются на Mac.','List, title, date and time sync with Apple Reminders. Skill and estimate stay on this Mac.')
 }
 indicate();form.addEventListener('change',indicate);
 control('nodate').onclick=()=>{fields.date.value='';indicate()};
 control('notime').onclick=()=>{fields.time.value='';indicate()};
 form.onsubmit=async e=>{
  e.preventDefault();
  if(writing||form.dataset.busy)return;
  const title=t&&fields.title.value===initialTitle?t.title:fields.title.value.trim(),p=+fields.p.value,s=+fields.s.value,m=+fields.m.value,date=fields.date.value,time=fields.time.value;
  if(!title)return error(tr('Напиши название.','Add a title.'));
  if(fields.date.validity.badInput||fields.time.validity.badInput||fields.m.validity.badInput||fields.m.value&&m<1||title.length>4096||!lists[p]?.writable||(!skills[s]&&s!==-1)||!Number.isInteger(m)||m<0||m>1440||date&&!validDay(date)||time&&!date)return error(tr('Проверь поля задачи.','Check task details.'));
  if(t&&!!t.remote!==!!p)return;
  if(!t&&state.tasks.some(x=>x.p===p&&x.title.trim().toLocaleLowerCase()===title.toLocaleLowerCase()&&x.date===date&&x.time===time&&!x.done))return error(tr('Такая задача уже есть в этом списке.','That task is already in this list.'));
  const data={title,date,time,m,s};
  if(t&&p===t.p&&Object.entries(data).every(([k,v])=>t[k]===v)){dismissFlowDialog();return}
  form.dataset.busy='true';form.querySelector('[type=submit]').disabled=true;
  const original=state.local.find(x=>x.id===id);
  let resultId,verified=true;
  try{
   if(p){
    const patch={};
    if(t){
     if(p!==t.p)patch.list=lists[p].id;
     if(title!==t.title)patch.title=title;
     if(date!==t.date)patch.date=date;
     if(time!==t.time)patch.time=time
    }
    let remote=t?.remote;
    if(!t||Object.keys(patch).length){
     const result=await changeApple(t?{op:'update',id:remote,revision:t.revision,...patch}:{op:'create',list:lists[p].id,title,date,time});
     remote=result.task.id;verified=result.verified
    }
    if(s!==-1||m||state.meta[remote])state.meta[remote]={s,m};
    merge();resultId=remoteIds.get(remote)
   }else{
    if(t)Object.assign(original,data);
    else state.local.push({...data,id:state.nextId++,done:false,completed:''});
    resultId=t?t.id:state.nextId-1;merge()
   }
   undoAction=null;
   dismissFlowDialog();repaint('edit');await pendingSave;
   const dest=projs[p];
   if(!saveFailed)toast(!verified?tr('Проверь сохранение в Apple Напоминаниях.','Check the saved item in Apple Reminders.'):t?tr('Сохранено в «','Saved to “')+dest+tr('»','”'):tr('Добавлено в «','Added to “')+dest+tr('»','”'));
   if(state.tab===0)control('edit:'+resultId)?.closest('.task')?.scrollIntoView({block:'nearest'})
  }catch(e){
   error(failure(e));
   delete form.dataset.busy;form.querySelector('[type=submit]').disabled=false;
   if(/STALE|NOT_FOUND|SAVE/.test(String(e)))form.querySelector('[type=submit]').disabled=true
  }
 }
}
async function toggleDone(i,undo=false){
 const t=state.tasks.find(t=>t.id===i);
 if(!t||writing)return;
 if(!lists[t.p].writable){toast(tr('Только чтение','Read only'));return}
 const selected=focusedTask(state),old=level();
 let verified=true;
 if(t.remote){
  const button=control('done:'+i);button?.classList.add('pending');
  try{
   const result=await changeApple({op:'complete',id:t.remote,revision:t.revision,done:!t.done});
   verified=result.verified
  }catch(e){button?.classList.remove('pending');toast(failure(e));return}
 }else{
  const local=state.local.find(x=>x.id===i);
  local.done=!t.done;local.completed=local.done?realDay:''
 }
 if(!t.done&&selected===t){resetTime();state.focus=''}
 merge();repaint('done');
 const after=state.tasks.find(x=>x.id===i);
 undoAction=!undo&&!t.done&&verified&&!t.recurring&&after?.done?{id:i,revision:after.revision}:null;
 const msg=level()>old?tr('Новый уровень · ','New level · ')+level():(t.done?'−':'+')+points(t)+' XP'+(t.s!==-1?' · '+skills[t.s][0]:'');
 toast(verified?msg:tr('Проверь запись в Apple Напоминаниях','Check this item in Apple Reminders'),!!undoAction)
}
function act(a){
 if(typeof a!=='string'||!ready||writing)return;
 const [k,v]=a.split(':'),i=Number(v);
 const bound={motif:3,tab:tabs.length,look:modes.length,proj:projs.length,week:2,habit:habits.length,skill:skills.length,newSkill:skills.length};
 if(Object.hasOwn(bound,k)||['focus','done','edit'].includes(k)){
   if(!/^\d+$/.test(v)||a!==k+':'+i||!Number.isSafeInteger(i)||i>=bound[k])return
 }else if(v!==undefined)return;
 switch(k){
 case 'sync':
  if(access==='denied'||access==='restricted')return send({op:'settings'}).catch(()=>toast(tr('Проверь разрешения macOS','Check macOS permissions')));
  return sync(true);
 case 'prefs':return preferences();
 case 'search':return search();
 case 'calendar':return calendar();
 case 'now':dismissFlowDialog();goDate(realDay);return;
 case 'prev':return goDate(shift(day,-1));
 case 'next':return goDate(shift(day,1));
 case 'all':state.tab=0;state.filter=-2;return repaint('navigate');
 case 'motif':chooseMotif(i);return;
 case 'language':toggleLanguage();return;
 case 'close':dismissFlowDialog();return;
 case 'look':
   if(state.look===i)return;
   state.look=i;repaint('look');return;
 case 'tab':
   if(i===0)return goDate(realDay);
   if(state.tab===i && state.filter===-1)return;
   state.tab=i;state.filter=-1;repaint('navigate');return;
 case 'proj':
   if(state.tab===0 && state.filter===i)return;
   state.tab=0;state.filter=i;repaint('navigate');return;
 case 'week':
   if(state.tab!==2 || state.week===i)return;
   state.week=i;repaint('week');return;
 case 'more':rowLimit.set(route(),(rowLimit.get(route())||100)+100);return repaint('more');
 case 'showDone':state.showDone=!state.showDone;return repaint('showDone');
 case 'sort':state.sort=1-state.sort;repaint('sort');return;
 case 'newSkill':edit(undefined,i);return;
 case 'new':edit();return;
 case 'edit':if(state.tasks.some(t=>t.id===i))edit(i);return;
 case 'skill':skillDialog(i);return;
 case 'rules':show(tr('Как растёт уровень','How levels work'),tr(
   '<p>Задача приносит 1 XP за каждую запланированную минуту, а без оценки времени - 10 XP. Каждая привычка даёт 10 XP в день. За 100 XP растёт уровень навыка, за 1 000 XP - общий уровень.</p><p>Учитывается история выполненных задач на Mac и в Apple Напоминаниях. Выбери навык в задаче, чтобы направить опыт в нужную ветку.</p>',
   '<p>Earn 1 XP per planned minute or 10 XP for a task without an estimate. Each habit earns 10 XP per day. Skills level up every 100 XP. Your overall level increases every 1,000 XP.</p><p>Progress includes completed tasks on this Mac and in Apple Reminders. Assign a skill to a task to grow that branch.</p>'
 ));return;
 case 'habit':{
   state.hab[i]=!state.hab[i];state.habitLog[realDay]=state.hab;
   undoAction={habit:i,day:realDay};repaint('habit');
   toast((state.hab[i]?'+10':'−10')+' XP · '+skills[habits[i][2]][0],true);return
 }
 case 'done':return toggleDone(i);
 case 'undo':{
  const before=undoAction;undoAction=null;if(!before)return;
  if(before.habit!==undefined&&before.day===realDay){
    state.hab[before.habit]=!state.hab[before.habit];repaint('habit');toast(tr('Отменено','Undone'));return
  }
  const task=state.tasks.find(t=>t.id===before.id);
  if(task?.done&&task.revision===before.revision)return toggleDone(before.id,true);
  toast(tr('Задача изменилась','Task has changed'));return
 }
 case 'choose':show(tr('Взять в фокус','Choose a task'),`<div class="modalList">${state.tasks.filter(openInView).sort(order).map(t=>btn('focus:'+t.id,escapeText(t.title)+icon('ChevronRight',16),'between')).join('')||tr('<p>Можно начать свободную сессию.</p>','<p>You can start an open session.</p>')}</div>`);return;
 case 'focus':{
   const task=state.tasks.find(t=>t.id===i&&!t.done);if(!task)return;
   dismissFlowDialog();if(focusedTask(state)?.id!==i)resetTime();
   state.focus=task.key;toast(tr('Задача выбрана для фокуса','Focus task selected'));repaint('timer');return
 }
 case 'play':
   if(expire())return;
   if(timer.end){timer.seconds=left();timer.end=0}
   else{state.focus=focusedTask(state)?.key||'';timer.end=Date.now()+(timer.seconds||1500)*1000}
   repaint('timer');return;
 case 'zero':resetTime();repaint('timer');return;
 }
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-a]');
 if(button){act(button.dataset.a);return}
 if(e.target===modal&&!writing){
   const r=modal.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismissFlowDialog()
 }
});
modal.addEventListener('cancel',e=>{e.preventDefault();if(!writing)dismissFlowDialog()});
document.addEventListener('keydown',e=>{
 if(modal.open||e.altKey||e.ctrlKey||e.isComposing||e.repeat)return;
 const number=Number(e.key);
 if(e.metaKey&&e.code==='KeyZ'&&!e.shiftKey&&notice.querySelector('.undoButton')&&notice.classList.contains('show')){e.preventDefault();act('undo');return}
 if(e.code==='KeyN'){e.preventDefault();act('new');return}
 if(e.metaKey&&e.code==='KeyF'){e.preventDefault();act('search');return}
 if(number>=1&&number<=3){e.preventDefault();act((e.metaKey?'tab:':'look:')+(number-1))}
});
function tick(){
 if(!ready)return;
 const now=isoDay();
 if(now!==realDay){
  if(day===realDay)day=now;
  realDay=now;chooseDayHabits();undoAction=null;render()
 }
 if(timer.end&&!expire())setText($('#digits'),stamp())
}
async function boot(){
 let recovered=false;
 try{
  const result=native?await send({op:'load'}):{json:localStorage.getItem(key)};
  restore(result.json);recovered=!!result.recovered
 }catch{
  readFailed=true;root.innerHTML='<div class="failed">Auri Flow<br>Could not load your saved data. Nothing was overwritten.<br>Не удалось открыть данные. Файлы оставлены без изменений.</div>';return
 }
 syncMotionPreference();localizeData();updateLocale();chooseDayHabits();merge();
 ready=true;render();tick();
 flowTween(root,[{opacity:.45},{opacity:1}],175);
 if(!native)access='denied';else await sync();
 if(recovered)toast(tr('Данные восстановлены из резервной копии','Restored your previous backup'));
 setInterval(tick,500);setInterval(()=>{if(!document.hidden)sync()},120000);
 document.addEventListener('visibilitychange',tick);
 window.addEventListener('pageshow',tick)
}
window.flowReady=boot();


function preferences(){
 const initial=preferredProject();
 const options=lists.map((l,i)=>!l.writable?'':`<option value="${i}" ${i===initial?'selected':''}>${escapeText(projs[i])}</option>`).join('');
 const names=(kind,items)=>items.map(([symbol,name],i)=>`<label>${icon(symbol,16)}<input name="${kind}${i}" maxlength="24" autocomplete="off" placeholder="${escapeText(name)}" aria-label="${escapeText(name)}" value="${escapeText(prefs[kind][i])}"></label>`).join('');
 show(tr('Настройки','Settings'),`<form id="preferences">
 <label>${tr('Список для новых задач','Default list for new tasks')}<select name="targetList">${options}</select></label>
 <h3>${tr('Привычки','Habits')}</h3>
 <div class="nameGrid dailyNames">${names('habitNames',habits.map(([ic,name])=>[ic,name]))}</div>
 <h3>${tr('Навыки','Skills')}</h3>
 <div class="nameGrid">${names('skillNames',skills.map(([name,ic])=>[ic,name]))}</div>
 <label id="motionSetting">${tr('Плавные анимации','Smooth animations')}${reduceMotion.matches?'<small>'+tr('В macOS включено уменьшение движения','Reduce Motion is on in macOS')+'</small>':''}<input type="checkbox" name="enableMotion" ${prefs.motion?'checked':''}></label>
 <p>${tr('Переименование сохранит накопленный опыт. Очисти поле, чтобы вернуть исходное название.','Renaming keeps your progress. Clear a field to restore its default name.')}</p>
 <div class="modalFoot">${btn('close',tr('Отмена','Cancel'),'outline')}<button class="primary" type="submit">${tr('Сохранить','Save')}</button></div></form>`);
 $('#preferences').onsubmit=async e=>{
  e.preventDefault();const inputs=e.target.elements;
  if(+inputs.targetList.value!==initial)prefs.list=lists[+inputs.targetList.value].id;
  for(const kind of ['skillNames','habitNames'])prefs[kind]=prefs[kind].map((_,i)=>inputs[kind+i].value.trim());
  prefs.motion=inputs.enableMotion.checked;syncMotionPreference();
  localizeData();dismissFlowDialog();render();await save();
  if(!saveFailed)toast(tr('Настройки сохранены','Settings saved'))
 }
}

