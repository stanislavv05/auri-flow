const ring=(r,size=30,w=2.2)=>`<svg aria-hidden="true" class="ring" width="${size}" height="${size}" viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="currentColor" stroke-opacity=".16" stroke-width="${w}"/><circle cx="22" cy="22" r="20" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.max(0,Math.min(r,100))} 100" transform="rotate(-90 22 22)"/></svg>`;
const bar=(r)=>`<div class="bar"><span data-fill="${r/100}" style="transform:scaleX(${r/100})"></span></div>`;
const dot=p=>`<i class="pdot" data-project="${p}" style="--pc:${accents[p%accents.length]}"></i>`;
const check=done=>`<span class="box ${done?'done':''}">${done?icon('Check',14):''}</span>`;
const btn=(a,html,cls='',tip='')=>`<button type="button" class="${cls}" data-a="${a}" ${tip?`title="${tip}" aria-label="${tip}"`:''}>${html}</button>`;
function windowStrip(){
  return `<header>
    <div class="looks" role="group" aria-label="${tr('Оформление','Appearance')}">${modes.map((m,i)=>btn('look:'+i,'<span class="swatch"></span>',i===state.look?'selected':'',m)).join('')}</div>
    ${btn('language',lang.toUpperCase(),'language',tr('Язык - English','Language - Russian'))}
    ${btn('search',icon('Search',18),'reset',tr('Найти задачу','Find a task'))}
    ${btn('prefs',icon('Settings2',18),'reset',tr('Настройки','Settings'))}
  </header>`;
}
const tile=(ic,i)=>`<i class="tile tile${i}">${icon(ic,17)}</i>`;

const connected=()=>access==='authorized'&&!syncError;
const allName=()=>tr('Все задачи','All tasks');
function syncLabel(){
 return syncError?tr('Обновить','Refresh'):connected()?tr('Синхронизировано','Synced'):access==='loading'?tr('Загрузка','Connecting'):tr('Подключить','Connect')
}
function sidebar(){return `<aside>
 <div class="brand"><div class="appicon">${logo}</div><strong>Auri Flow</strong></div>
 <nav aria-label="${tr('Основное','Main')}">${tabs.map(([ic,t],i)=>btn('tab:'+i,tile(ic,i)+'<span>'+t+'</span>'+(i?'':'<small></small>'),'nav')).join('')}</nav>
 <div class="block projects"><div class="kicker">${tr('Списки','Lists')} <em class="listCount">${lists.length}</em>${btn('sync',icon(connected()?'CloudCheck':access==='loading'?'RefreshCw':'CloudAlert',16),'cloud '+(connected()?'ok':''),'Apple Reminders · '+syncLabel())}</div>
 <div class="scroller">${btn('all',icon('LayoutList',19)+'<span>'+allName()+'</span><small></small>', 'nav aggregate')}
 ${projs.map((p,i)=>btn('proj:'+i,'<i class="folder" data-project="'+i+'" style="--pc:'+accents[i%accents.length]+'">'+icon(i?'Folder':'Monitor',19)+'</i><span>'+escapeText(p)+'</span>'+(lists[i].writable?'':icon('LockKeyhole',13))+'<small></small>', 'nav project',escapeText(p))).join('')}</div></div>
 <div class="block habits"><div class="kicker">${tr('Привычки сегодня','Today’s habits')} <em></em></div>
 ${habits.map(([ic,h],i)=>btn('habit:'+i,icon(ic,17)+'<span>'+escapeText(h)+'</span>'+check(state.hab[i]),'nav habit '+(state.hab[i]?'checked':''))).join('')}</div>
 <div class="foot">${btn('tab:1',`<div class="avatar">${icon(['Orbit','Gem','Mountain'][motif],20)}</div><div>${tr('Мой прогресс','My progress')}<small></small></div>${icon('ChevronRight',15)}`,'profile')}
 ${windowStrip()}</div></aside>`}
function pageHeading(title,sub,action){return `<div class="head"><div><div class="eyebrow">${sub}</div><h1>${title}</h1></div>${action||''}</div>`}
const addButton=()=>btn('new',icon('Plus',18)+tr('Новая задача','New task'),'primary');
const progressBar=()=>`<div class="lvlBar">${bar(progress()/10)}<div class="between"><span>${xpTotal()}</span><span>${xpRemaining()}</span></div></div>`;
const arcs=`<svg class="arcs" viewBox="0 0 320 320" aria-hidden="true"><g fill="none" stroke="currentColor">${[78,96,124,159].map((r,i)=>`<circle cx="160" cy="160" r="${r}" stroke-width="${i===1?2:0.6}" opacity="${[.56,.7,.38,.16][i]}" ${i===1?'stroke-dasharray="0.7 5"':''}/>`).join('')}</g><g fill="currentColor"><circle cx="36" cy="160" r="3"/><circle cx="247.68" cy="72.32" r="2.8"/></g></svg>`;
function mini(){return btn('tab:1',`<div class="aura"></div><div class="bust" aria-hidden="true">${artMarkup('mini')}</div><div class="miniText"><div class="miniLabel">${tabs[1][1]}</div><div class="bigNum">${level()}</div><div class="lvllabel">${tr('уровень','level')}</div></div><div class="expand">${icon('ArrowUpRight',18)}</div>${progressBar()}`,'mini',tr('Открыть прогресс','View progress'))}
function left(){return timer.end?Math.max(0,Math.ceil((timer.end-Date.now())/1000)):timer.seconds}
function stamp(){let v=left();return [Math.floor(v/60),v%60].map(s=>String(s).padStart(2,'0')).join(':')}
function clockButton(){return btn('play',icon(timer.end?'Pause':'Play',18),'play',timer.end?tr('Пауза','Pause'):tr('Начать фокус','Start focus session'))}
function focusBox(){
let task=focusedTask(state);
return `<section class="focus"><div class="between"><h3>${icon('Focus',18)}${tr('Фокус','Focus')}</h3>${btn('zero',icon('RotateCcw',15),'plain',tr('Сбросить таймер','Reset timer'))}</div><div class="timerRow"><span id="digits">${stamp()}</span>${clockButton()}</div><div class="focusFooter">${btn('choose',(task?escapeText(taskTitle(task)):tr('Свободная сессия','Open session'))+icon('ChevronDown',15),'choose')}</div></section>`
}

function stats(ts){
 const done=ts.filter(t=>t.done),r=Math.round(done.length/(ts.length||1)*100),remain=sum(ts.filter(t=>!t.done),t=>t.m);
 const daily=state.filter===-1;
 const score=sum(done,points)+(daily?(state.habitLog[day]||[]).filter(Boolean).length*10:0);
 return `<div class="stats"><div>${ring(r,42,3.8)}<div><span>${tr('Выполнено','Completed')}</span><strong>${done.length} <em>${tr('из','of')} ${ts.length}</em></strong></div></div><div><div><span>${tr('Запланировано','Time planned')}</span><strong>${remain?mins(remain):'–'}</strong></div></div><div><div><span>${daily&&day===realDay?tr('Опыт за день','XP today'):tr('Опыт','XP earned')}</span><strong class="xp">+${score} XP</strong></div></div></div>`
}
function formatDate(d,opts){
 return noon(d).toLocaleDateString(lang==='ru'?'ru-RU':'en-US',opts)
}
function shortDay(d){
 return d?formatDate(d,{month:'short',day:'numeric',...(d.slice(0,4)!==realDay.slice(0,4)?{year:'numeric'}:{})}):''
}
function taskRow(t,timeline){
 const overdue=!t.done&&t.date&&t.date<realDay;
 const hint=[...(t.date&&(state.filter!==-1||t.date!==day)?[shortDay(t.date)]:[]),t.time].filter(Boolean).join(' · ');
 const locked=!lists[t.p].writable;
 return `<div data-id="${t.id}" class="task ${t.done?'done':''}">
 ${btn('done:'+t.id,locked?icon('LockKeyhole',15):check(t.done),'checkHit',escapeText(locked?tr('Только чтение','Read only'):checkLabel(t)))}
 ${btn('edit:'+t.id,`<span>${escapeText(t.title)||tr('Без названия','Untitled')}</span>${timeline||t.recurring||hint?`<small>${timeline?dot(t.p)+escapeText(projs[t.p]):''}${t.recurring?icon('Repeat2',12):''}${hint?`<em class="${overdue?'late':''}">${escapeText(hint)}</em>`:''}</small>`:''}`,'taskName')}
 ${!t.done?btn('focus:'+t.id,icon('Focus',14),'quick',tr('Взять в фокус','Choose a task')):''}
 <span class="duration">${t.m?mins(t.m):''}</span></div>`
}
function order(a,b){
 if(a.done!==b.done)return a.done?1:-1;
 if(a.done)return b.completed.localeCompare(a.completed);
 return (a.date||'z').localeCompare(b.date||'z')||(a.time||'z').localeCompare(b.time||'z')||a.id-b.id
}
const rowLimit=new Map();
function tasksPanel(ts){
 const chrono=state.sort===1,done=ts.filter(t=>t.done).length,canCollapse=state.filter!==-1&&done;
 const shown=(canCollapse&&!state.showDone?ts.filter(t=>!t.done):ts).sort(order);
 const maxRows=rowLimit.get(route())||100;
 const visible=shown.slice(0,maxRows);
 const groups=chrono?[visible]:projs.map((p,i)=>visible.filter(t=>t.p===i));
 return `<div class="tasksPanel"><div class="between tTop"><h2>${tr('Задачи','Tasks')}</h2><div class="taskTools">
 ${canCollapse?btn('showDone',icon('CircleCheck',15)+(state.showDone?tr('Скрыть','Hide'):tr('Показать','Show'))+' '+done,'textButton',tr('Показать или скрыть выполненные','Show or hide completed tasks')):''}
 ${btn('sort',icon(chrono?'Clock3':'Layers3',15)+(chrono?tr('По дате','By date'):tr('По спискам','By list'))+icon('ArrowUpDown',14),'textButton',tr('Сменить вид списка','Change list order'))}</div></div>
 ${visible.length?'':'<div class="empty">'+icon('ListChecks',29)+'<span>'+(canCollapse?tr('Все задачи выполнены','All caught up'):state.filter===-1?tr('На этот день задач нет','Nothing scheduled for this day'):tr('В списке пока нет задач','No tasks in this list yet'))+'</span></div>'}
 ${groups.map((g,i)=>!g.length?'':`<div data-p="${i}" class="group ${chrono?'chrono':''}">${chrono?'':`<h4>${dot(i)}${escapeText(projs[i])}<span>${g.filter(t=>t.done).length}/${g.length}</span></h4>`}${g.map(t=>taskRow(t,chrono)).join('')}</div>`).join('')}
 ${shown.length>maxRows?btn('more',tr('Показать ещё','Show more')+' · '+(shown.length-maxRows),'addLine'):shown.length<7&&lists[state.filter]?.writable!==false?btn('new',icon('Plus',16)+tr('Добавить задачу','Add task'),'addLine'):''}</div>`
}
function dayTitle(){
 if(day===realDay)return tabs[0][1];
 if(day===shift(realDay,-1))return tr('Вчера','Yesterday');
 if(day===shift(realDay,1))return tr('Завтра','Tomorrow');
 return shortDay(day)
}
function today(){
 const ts=state.tasks.filter(inView),daily=state.filter===-1;
 const heading=daily?dayTitle():state.filter===-2?allName():escapeText(projs[state.filter]);
 const subtitle=daily?formatDate(day,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):state.filter===0?tr('Локальные задачи','Local tasks'):state.filter<0?tr('Все списки','All lists'):'Apple Reminders';
 const tools=`<div class="dayTools">${daily?`<div class="dateTools">${btn('prev',icon('ChevronLeft',17),'',tr('Предыдущий день','Previous day'))}${btn('calendar',icon('CalendarDays',18),'',tr('Выбрать дату','Choose date'))}${btn('next',icon('ChevronRight',17),'',tr('Следующий день','Next day'))}</div>`:''}${lists[state.filter]?.writable===false?tr('Только чтение','Read only'):addButton()}</div>`;
 const banner=connected()||!native||access==='loading'&&!syncError?'':btn('sync',icon('CloudAlert',18)+(syncError?tr('Обновить Напоминания','Refresh Apple Reminders'):tr('Подключить Apple Напоминания','Connect Apple Reminders'))+icon('ChevronRight',14),'banner');
 return pageHeading(heading,subtitle,tools)+banner+`<div class="dayLayout"><div class="agenda">${stats(ts)}${tasksPanel(ts)}</div><div class="rail">${mini()}${focusBox()}<section class="next"><div class="between"><h3>${tr('Главный навык','Top skill')}</h3>${icon('TrendingUp',18)}</div>${bestSkill(ts)}</section></div></div>`
}
function bestSkill(ts){
 const best=skills.map((s,i)=>[i,sum(ts.filter(t=>t.done&&t.s===i),points)+(state.filter===-1&&habits.some((h,j)=>h[2]===i&&state.habitLog[day]?.[j])?10:0)]).sort((a,b)=>b[1]-a[1])[0];
 return best[1]?btn('skill:'+best[0],`<span class="skillSquare">${icon(skills[best[0]][1],19)}</span><div>${escapeText(skills[best[0]][0])}<small>+${best[1]} XP</small></div>${icon('ChevronRight',15)}`,'best'):tr('<small>Выбери навык в задаче</small>','<small>Assign a skill to a task</small>')
}
function character(){
 const spokes=Array.from({length:96},(_,i)=>`<path d="M250 10v${i%8===0?12:4}" transform="rotate(${i*3.75} 250 250)"/>`).join('');
 const wiring=[0,1].map(side=>`<g transform="${side?'translate(1000 0) scale(-1 1)':''}"><path d="M397 247H345 M345 247C307 247 326 62 268 62H225 M345 247C301 247 330 185 276 185H225 M345 247C301 247 330 309 276 309H225 M345 247C307 247 326 432 268 432H225" fill="none" stroke="currentColor" stroke-width="1.25"/><circle fill="currentColor" cx="345" cy="247" r="4"/></g>`).join('');
 const branch=(start,name)=>`<section class="tree ${start?'right':'left'}"><div class="branchLabel">${name}<span>0${start?2:1}</span></div>${skills.slice(start,start+4).map(([skill,ic],idx)=>{
 const s=start+idx;
 return btn('skill:'+s,`<div class="skdesc"><strong>${escapeText(skill)}</strong><small>${tr('Ур.','Lv.')} ${skillLevel(s)}<span>·</span>${skillPct(s)}/100 XP</small></div><div class="node">${ring(skillPct(s),56,2)}${icon(ic,21)}${skillPoints(s)?'<em>+'+skillPoints(s)+'</em>':''}</div>`,'skillnode')}).join('')}</section>`
 return pageHeading(tabs[1][1],tr('Карта навыков','Skill map'),'<div class="progressTools">'+motifControl()+btn('rules',icon('Info',19),'outline',tr('Как растёт уровень','How levels work'))+'</div>')+
 `<div class="map"><div class="plane"></div><svg class="compass" viewBox="0 0 500 500"><g fill="none" stroke="currentColor" stroke-width="0.9"><circle cx="250" cy="250" r="220"/><circle cx="250" cy="250" r="184" stroke-dasharray="2 6"/><circle cx="250" cy="250" r="239" opacity=".22"/>${spokes}</g></svg><svg class="lines" viewBox="0 0 1000 494" preserveAspectRatio="none">${wiring}</svg>
 ${branch(0,tr('Дело','Work'))}<div class="person"><div class="shadow"></div><div class="model" aria-hidden="true">${artMarkup('map')}</div></div>${branch(4,tr('Развитие','Growth'))}</div>
 <div class="level"><div class="between"><div>${tr('Уровень','Level')} <strong>${level()}</strong></div><div class="gain">+${xp()} XP ${tr('сегодня','today')}</div></div>${progressBar()}</div><div class="visualNote">${motifDescription()}</div>`
}
// Keep the sidebar, active controls and main scroll container mounted.
// A navigation entry owns its detached contents until the underlying data changes.
const navigable=typeof root.replaceChildren==='function';
const pages=new Map(),positions=new Map();
let displayed,main,appliedLook;
const route=()=>state.tab===0?'day:'+(state.filter===-1?day:state.filter===-2?'all':'list:'+lists[state.filter].id):'tab:'+state.tab;
const setText=(el,value)=>{if(el && el.textContent!==String(value))el.textContent=String(value)};
const control=(key,scope=document)=>scope.querySelector('[data-a="'+key+'"]');
const pageMarkup=()=>[today,character,insights][state.tab]();
function applyTheme(){
  if(appliedLook===state.look)return;
  appliedLook=state.look;
  document.body.dataset.look=String(appliedLook);
  if(!navigable)return;
  document.querySelectorAll('.looks button').forEach((el,i)=>{
    el.classList.toggle('selected',i===appliedLook);
    el.setAttribute('aria-pressed',String(i===appliedLook));
  });
  window.webkit?.messageHandlers?.formaTheme?.postMessage(state.look===0?'dark':'light');
}
function highlight(){
  const target=control(state.filter===-2?'all':state.filter<0?'tab:'+state.tab:'proj:'+state.filter);
  const old=$('.nav.active');
  if(old && old!==target){old.classList.remove('active');old.removeAttribute('aria-current')}
  target.classList.add('active');
  target.setAttribute('aria-current','page');
}
function sidebarNumbers(){
  const pending=state.tasks.filter(t=>!t.done);
  setText($('nav small'),pending.filter(t=>onDay(t,realDay)).length);
  setText($('.aggregate small'),pending.length);
  document.querySelectorAll('.project small').forEach((el,i)=>setText(el,pending.filter(t=>t.p===i).length));
  document.querySelectorAll('.habit').forEach((el,i)=>{
    const done=state.hab[i];
    el.setAttribute('aria-pressed',String(done));
    if(el.classList.contains('checked')===done)return;
    el.classList.toggle('checked',done);
    el.querySelector('.box').outerHTML=check(done);
  });
  setText($('.habits em'),state.hab.filter(Boolean).length+'/3');
  setText($('.profile small'),tr('Уровень ','Level ')+level());
}
function updateFocus(){
  if(!navigable || state.tab!==0)return;
  setText($('#digits'),stamp());
  const play=control('play'), label=timer.end?tr('Пауза','Pause'):tr('Начать фокус','Start focus session');
  if(play.title!==label){
    play.setAttribute('aria-label',label);
    play.title=label;
    play.innerHTML=icon(timer.end?'Pause':'Play',18);
  }
  const task=focusedTask(state), choose=control('choose');
  const title=task?taskTitle(task):tr('Свободная сессия','Open session');
  if(choose.textContent!==title)choose.innerHTML=escapeText(title)+icon('ChevronDown',15);
}
function visit(){
  const id=route();
  if(displayed===id)return;
  const before=displayed==null?null:flowBefore('navigate');
  if(displayed!=null){
    positions.set(displayed,main.scrollTop);
    cancelFlowArt(main.querySelector('.bust,.model'));
    clearFlowGlints(main);
    const page=document.createDocumentFragment();
    while(main.firstChild)page.appendChild(main.firstChild);
    if(pages.size>=12)pages.delete(pages.keys().next().value);
    pages.set(displayed,page);
  }
  displayed=id;
  main.className='view'+state.tab;
  if(pages.has(id)){
    main.replaceChildren(pages.get(id));
    pages.delete(id);
  }else main.innerHTML=pageMarkup();
  highlight();
  main.scrollTop=positions.get(id)||0;
  updateFocus();
  if(before)flowAfter(before,'navigate')
}

function render(reason='sync'){
 const before=flowBefore(reason);
 const top=$('.scroller')?.scrollTop||0;
 if(displayed&&main)positions.set(displayed,main.scrollTop);
 pages.clear();displayed=null;appliedLook=undefined;
 document.body.dataset.motif=String(motif);
 root.innerHTML=sidebar()+'<main></main>';main=$('main');
 applyTheme();sidebarNumbers();visit();$('.scroller').scrollTop=top;
 flowAfter(before,reason)
}
function repaint(reason){
 if(reason==='navigate'){visit();return}
 if(reason==='look'){applyTheme();flowPop(control('look:'+state.look)?.querySelector('.swatch'))}
 else if(reason==='timer'){updateFocus();flowPop(control('play')?.querySelector('svg'))}
 else{
  const before=flowBefore(reason);
  pages.clear();
  const top=main.scrollTop;
  sidebarNumbers();
  const current=document.activeElement?.dataset.a;
  main.innerHTML=pageMarkup();main.scrollTop=top;
  flowAfter(before,reason);
  if(current&&document.activeElement===document.body)control(current)?.focus({preventScroll:true})
 }
 save()
}
function toggleLanguage(){
 lang=tr('en','ru');localizeData();updateLocale();render();save();
 notice.classList.remove('show');if(saveFailed)warning()
}
function show(title,body){
 finishRetiring();
 const swap=modal.open;
 if(swap)modal.close();
 modal.innerHTML='<div class="between modalTop"><h2>'+title+'</h2>'+btn('close',icon('X',19),'plain',tr('Закрыть','Close'))+'</div>'+body;
 modal.showModal();modal.scrollTop=0;flowDialogOpen(swap)
}
function skillDialog(i){
 let list=state.tasks.filter(t=>t.s===i);
 show(escapeText(skills[i][0]),`<p>${tr('Уровень','Level')} ${skillLevel(i)} · ${100-skillPct(i)} XP ${tr('до следующего','to next level')}</p>${bar(skillPct(i))}<div class="modalList">${list.map(t=>`<div class="between">${check(t.done)}<span>${escapeText(taskTitle(t))}</span><small>${t.done?'+':''}${points(t)} XP</small></div>`).join('')}${habits.map(([ic,n,s],j)=>s!==i?'':`<div class="between">${check(state.hab[j])}<span>${escapeText(n)}</span><small>10 XP</small></div>`).join('')||(!list.length?tr('<p>Задач с этим навыком пока нет.</p>','<p>No tasks for this skill yet.</p>'):'')}</div>${btn('newSkill:'+i,icon('Plus')+tr('Новая задача','New task'),'primary')}`);
}
function resetTime(){Object.assign(timer,freshTimer())}
function expire(){
 if(!timer.end || left()>0)return false;
 resetTime();
 toast(tr('Сессия завершена · время отдохнуть','Session complete · Time for a break'));
 repaint('timer');
 return true;
}

