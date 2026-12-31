(()=>{
if(!ready||native)throw Error('Use isolated browser');
const projects=['Studio','Ideas','Reading','Home','Shopping','Travel','Someday','Books','Work'];
const demo=[['Review interface with design team',1,'09:30',true],['Record a voice-over',1,'11:00'],['Prepare project handoff',1,''],['Try a new color palette',2,'13:00'],['Read two chapters',3,'17:00'],['Pick up the parcel',4,'16:00'],['Order coffee',5,''],['Book train tickets',6,''],['Get a bike',7,'']];
applySnapshot({status:'authorized',lists:projects.map((name,i)=>({id:'s'+(i+1),name,writable:true})),tasks:demo.map(([title,p,time,done],i)=>({id:'m'+i,list:'s'+p,title,date:i===3?shift(realDay,-2):realDay,time,done:!!done,completed:done?realDay:'',revision:'abc',recurring:false}))});
state.habitLog[realDay]=[true,false,false];chooseDayHabits();
state.meta['m0']={m:45,s:1};merge();render();return document.title
})()
