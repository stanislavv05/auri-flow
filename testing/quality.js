const failed=[],notes=[],timings=[];
let checks=0;
function check(condition,label){
  checks++;
  if(!condition)failed.push(label);
}
const qa=window.qa;
const wait=async(f,n=80)=>{
  while(!f()&&n-->0)await qa.sleep(15);
  return !!f();
};
const q=s=>document.querySelector(s), qaRows=()=>[...document.querySelectorAll("main .task[data-id]")];
const labels=()=>qaRows().map(r=>r.querySelector('.taskName span').textContent);
const task=i=>state.tasks.find(t=>t.remote==='q-task-'+i);
const safe=place=>check(!qa.injection&&!q("[data-leak],.qaInjection"),"escaped content in "+place);
const bounded=place=>{
  for(const s of ["main","aside",".head",".agenda",".scroller","dialog[open]"]){
    const el=q(s);
    if(el)check(el.scrollWidth<=el.clientWidth+(s===".agenda"?9:2),place+" horizontal overflow "+s+" "+(el.scrollWidth-el.clientWidth));
  }
};
const chosen=()=>q(".nav.active")?.dataset.a;
const settle=async()=>await wait(()=>!writing&&!reading&&!refreshNeeded);
const action=async a=>{await act(a)};
try{
  if(!await wait(()=>typeof ready!=='undefined'&&ready&&!reading&&access==='authorized'))throw Error("No synthetic snapshot");
  check(qa.calls.includes("load")&&qa.calls.includes("authorize"),"first launch requests access");
  check(qa.writes.length===0,"startup write");
  check(lang==="en"&&motif===2,"initial EN Summit");
  check(state.tasks.length===714&&projs.length===12,"714 tasks, 11 remote lists, 1 local");
  check(day===isoDay()&&realDay===day&&onDay(task(0),day)&&!onDay(task(1),day)&&!onDay(task(2),day),"today, undated, future");
  check(onDay(task(3),day)&&!onDay(task(8),day)&&onDay(task(4),day),"completion date vs due date");
  check(+q("nav small").textContent===qa.tasks.filter(t=>!t.done&&t.date&&t.date<=day).length,"today counter includes overdue");
  check(+q(".aggregate small").textContent===qa.tasks.filter(t=>!t.done).length,"all pending counter");
  check(shift('2027-03-28',1)==='2027-03-29'&&shift('2027-10-31',1)==='2027-11-01'&&shift('2026-12-31',1)==='2027-01-01',"DST, New Year");
  check(!validDay("2027-02-29")&&validDay("2028-02-29")&&!validDay("2028-01-00")&&!validDay("2028-20-20"),"date guards");
  safe("Today");bounded("Today");
  for(let i=0;i<36;i++){
    const index=i%11+1;
    const start=performance.now();
    await action("proj:"+index);
    const first=q("h1").textContent;
    void main.offsetHeight;
    timings.push(performance.now()-start);
    check(first===projs[index]&&chosen()==="proj:"+index&&state.filter===index,"correct list "+i);
    check(qaRows().every(r=>state.tasks.find(t=>t.id===+r.dataset.id)?.p===index),"no mixed lists "+i);
    if(i<11){bounded("list "+index);safe("list "+index)}
    if(i===2){
      main.scrollTop=500;
      const before=main.scrollTop;
      await action("proj:"+index);
      check(main.scrollTop===before&&chosen()==="proj:"+index,"same project remains selected");
      await action("tab:0");await action("proj:"+index);
      check(main.scrollTop===before,"project scroll remembered");
    }
  }
  await action("proj:2");
  check(labels().includes(task(1).title),"undated visible in list");
  await action("showDone");
  check(qaRows().length===qa.tasks.filter(t=>t.list==="q-list-1").length,"include completed");
  await action("showDone");
  await action("all");
  await action("more");
  const count=qaRows().length;
  check(count>100,"load more");
  await action("proj:1");await action("all");
  const pageSize=qaRows().length;
  await action("more");
  check(qaRows().length>pageSize,"load more after cached navigation");
  await action("tab:0"); await action("next");
  check(day===shift(realDay,1)&&state.filter===-1,"tomorrow nav");
  await action("next");
  check(qaRows().length>0&&qaRows().every(r=>state.tasks.find(t=>t.id===+r.dataset.id).date===day),"future day only");
  await action("tab:0");check(day===realDay,"today resets date");
  await action("proj:1");
  await action("sort");safe("sort");
  await action("edit:"+task(0).id);
  safe("edit");bounded("edit");
  if(modal.open)modal.close();
  await action("search");
  const search=q("dialog input");
  if(search){
    search.value="QASyntheticTask-713-";
    search.dispatchEvent(new Event('input',{bubbles:true}));
    check(await wait(()=>modal.textContent.includes("QASyntheticTask-713-Demo"),20),"search beyond page");
    search.value="Fake";
    search.dispatchEvent(new Event('input',{bubbles:true}));
    await qa.sleep(100);
    safe("search");
    check(modal.textContent.includes(qa.marker),"literal search markers");
  }else failed.push("search input");
  if(modal.open)modal.close();
  for(const language of ["en","ru"]){
    if(lang!==language)await action("language");
    for(let i=0;i<3;i++){
      await action("look:"+i);
      for(const actKey of ["tab:0","proj:1","proj:2","tab:1","tab:2"]){
        await action(actKey);
        bounded(language+" "+i+" "+actKey);safe(language+" "+i+" "+actKey);
      }
    }
  }
  check(qa.writes.length===0,"navigation and search triggered no writes");
  await action("tab:1");
  for(const i of [0,1,2]){
    await action("motif:"+i);
    check(motif===i&&document.body.dataset.motif===String(i),"art "+i);
  }
  await action("proj:6");
  const listID=lists[state.filter].id;
  qa.lists.reverse();await sync();
  check(lists[state.filter].id===listID&&q('h1').textContent===lists[state.filter].name,"selection survives reordered list IDs");
  qa.lists.reverse();await sync();
  await action("proj:11");
  const before=qa.writes.length;
  await action("done:"+task(10).id);
  check(qa.writes.length===before,"read-only cannot mark");
  if(modal.open)modal.close();
  await action("proj:1");
  const old=task(0);
  qa.tasks[0].revision="newer";
  qa.tasks[0].title="Edited remotely";
  await action("done:"+old.id);
  if(modal.open)modal.close();
  await sync();await settle();
  check(!task(0).done&&task(0).title==="Edited remotely","stale edit does not overwrite");
  const previous=qa.writes.length;
  qa.writeDelay=40;
  const a=action("done:"+task(0).id);
  const b=action("done:"+task(0).id);
  await Promise.all([a,b]);
  await settle();
  check(qa.writes.length===previous+1&&task(0).done,"double submit guard");
  qa.writeDelay=0;
  await qa.sleep(180);await settle();
  qa.freezeRead=true;
  const oldRead=sync();
  await wait(()=>!!qa.releaseRead,10);
  if(qa.releaseRead){
    await action("done:"+task(11).id);
    check(task(11).done,"complete while reading");
    qa.releaseRead();await oldRead;
    check(task(11).done,"no rollback from old snapshot");
    await sync();await settle();
  }else failed.push("pending snapshot start");
  const saveForm=async()=>{
    q("#taskform").requestSubmit();
    await wait(()=>!writing);
    await window.flowFlush();
    await settle();
  };
  const writesBeforeForm=qa.writes.length;
  await action("edit:"+task(0).id);
  q('[name="s"]').value="2";q('[name="m"]').value="45";
  await saveForm();
  check(!modal.open&&qa.writes.length===writesBeforeForm&&task(0).s===2&&task(0).m===45,"metadata stays local");
  await action("edit:"+task(11).id);
  q('[name="title"]').value="Synthetic changed";
  await saveForm();
  check(qa.writes.at(-1)?.op==="update"&&Object.keys(qa.writes.at(-1)).sort().join(",")==="id,op,revision,title","only title changed");
  await action("new");
  q('[name="title"]').value="Synthetic create";
  q('[name="date"]').value="2027-01-21";
  q('[name="time"]').value="";
  await saveForm();
  check(qa.writes.at(-1)?.op==="create"&&qa.writes.at(-1).time===""&&qa.writes.at(-1).date==="2027-01-21","day-only create");
  await action("new");
  q('[name="title"]').value="Synthetic create";
  q('[name="date"]').value="2027-01-21";
  q('[name="time"]').value="";
  q("#taskform").requestSubmit();
  check(modal.open&&q('#formError')?.textContent&&qa.writes.length===writesBeforeForm+2,"duplicate create blocked");
  if(modal.open)modal.close();
  await qa.sleep(175);await settle();
  const total=xp();
  await action('habit:1');check(xp()===total+10,"habit XP");
  await action('habit:1');check(xp()===total,"habit reversal");
  await window.flowFlush();
  check(qa.disk.length>0 && !/QASyntheticTask|Mock list|Edited remotely/.test(qa.disk),"remote titles and list names not persisted");
  const data=JSON.parse(qa.disk);
  check(data.lang==='ru'&&data.motif===2&&data.look===2&&data.version===1,"preferences persisted");
  qa.failSave=true;
  await action("look:0");
  check(!await window.flowFlush()&&saveFailed,"failed save detected");
  qa.failSave=false;
  check(await window.flowFlush()&&!saveFailed,"retry succeeded");
  qa.failed=true;
  await sync();
  check(syncError&&state.tasks.length===qa.tasks.length,"failed fetch retained previous snapshot");
  qa.failed=false;
  qa.status="denied";await sync();
  check(state.tasks.every(t=>!t.remote)&&!q("#root").textContent.includes("QASyntheticTask"),"authorization revoked, remote rows removed");
  check(projs.length===1&&!!q(".banner"),"denied access, local list and reconnect");
  qa.status="authorized";await sync();
  check(state.tasks.length===qa.tasks.length&&projs.length===12&&connected(),"reconnected");
  const titleGuard=qa.writes.length;
  qa.tasks[12].title="Imported\nmultiple lines\nwith spaces ";
  await sync();await action("edit:"+task(12).id);
  q('[name="m"]').value="90";
  await saveForm();
  check(qa.writes.length===titleGuard&&qa.tasks[12].title.includes("\n"),"metadata does not rewrite multiline titles");
  await settle();
  const actual=realDay;
  const beforeDay=shift(actual,-1);
  realDay=day=beforeDay;chooseDayHabits();
  await action("habit:2");
  tick();
  check(realDay===actual&&day===actual&&state.habitLog[beforeDay]?.[2]===true&&state.hab[2]===false,"midnight habit rollover");
  await action("proj:1");
  await action("edit:"+task(0).id);
  const titleNow=q('[name="title"]').value;
  qa.tasks[0].title="external edit";
  qa.tasks[0].revision="v-3";
  await sync();
  check(q('[name="title"]').value===titleNow&&modal.open,"active editor kept on external edit");
  if(modal.open)modal.close();
  await settle();
  check(task(0).title==="external edit","pending snapshot after editor close");
  check(!qa.errors.length,"script errors");
}catch(e){
  failed.push(String(e)+" "+String(e.stack).slice(0,200));
}
timings.sort((a,b)=>a-b);
return JSON.stringify({size:[innerWidth,innerHeight],checks,failed,errors:qa.errors.slice(0,4),navigationMs:{p50:timings[18],p95:timings[34],worst:timings.at(-1)},writes:qa.writes.map(t=>t.op),snapshots:qa.snapshots,notes});
