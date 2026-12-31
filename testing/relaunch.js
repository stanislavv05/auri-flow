await window.flowReady;
if(!native||!ready||!connected())return "bridge missing";
if(!state.local.length){
 if(motif!==2||lang!=='en'||$('h1').textContent!=='Today'||level()!==1)return "initial";
 act('prefs');
 if(!$('#preferences').elements.enableMotion.checked)return "motion default";
 $('#preferences').elements.enableMotion.checked=false;
 $('#preferences').elements.skillNames2.value='Work <b> and 💡';
 $('#preferences').elements.habitNames1.value='Run & train';
 $('#preferences').requestSubmit();await flowFlush();
 act('proj:0');act('new');
 let fields=$('#taskform').elements;
 fields.title.value="Try <a> & café";fields.s.value='2';fields.m.value='60';
 $('#taskform').requestSubmit();
 await window.flowFlush();
 if(modal.open||state.tasks.length!==1||$('.taskName a'))return "local create";
 await act("done:1");
 act('habit:1');
 act("new");fields=$('#taskform').elements;
 fields.title.value="Test 2";fields.date.value="2030-01-03";fields.time.value="09:10";
 $('#taskform').requestSubmit();
 await window.flowFlush();
 act('focus:2');act('play');
 if(!timer.end||state.focus!=='local:2')return "timer";
 act('tab:1');act('motif:1');act('look:2');act('language');
 if(xp()!==70||!state.hab[1]||!state.local[0].done||state.local[1].time!=='09:10')return "first";
}else{
 if(motif!==1||state.look!==2||lang!=='ru'||$('h1').textContent!=='Сегодня')return "preferences";
 if(prefs.motion!==false||!document.documentElement.classList.contains('quiet'))return 'persisted motion';
 act('prefs');
 if($('#preferences').elements.enableMotion.checked)return 'motion setting';
 $('#preferences').elements.enableMotion.checked=true;
 $('#preferences').requestSubmit();await flowFlush();
 if(!prefs.motion)return 'motion restored';
 if(skills[2][0]!=='Work <b> and 💡'||habits[1][1]!=='Run & train')return 'custom labels';
 if(state.local.length!==2||xp()!==70||!state.hab[1]||state.local[0].title!=='Try <a> & café'||state.local[1].date!=='2030-01-03')return "restore";
 if(!timer.end||left()>1500||state.focus!=='local:2'||!$('.choose').textContent.includes('Test 2'))return "timer resume";
 act('zero');act('proj:0');act('edit:2');
 control('nodate').click();$('#taskform').requestSubmit();await window.flowFlush();
 if(state.local[1].date||state.local[1].time||state.filter!==0)return "local edit "+JSON.stringify([state.local[1],state.filter,modal.open,modal.querySelector("#formError")?.textContent,Array.from(document.querySelectorAll("dialog :invalid")).map(x=>[x.name,x.value,x.validationMessage,x.validity?.badInput,x.validity?.rangeUnderflow,x.validity?.valueMissing,x.outerHTML.slice(0,120)])]);
 act('tab:1');act('motif:0');act('motif:2');act('motif:1');act('tab:2');act('week:1');act('tab:0');
 await act('done:1');if(xp()!==10)return "reopen";
 await act('done:1');await act('undo');if(xp()!==10)return "undo";
}
return "OK"
