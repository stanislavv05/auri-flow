(() => {
  const qa = window.qa = {
    errors:[], calls:[], disk:"", status:"notDetermined", pause:false, failSave:false,
    freezeRead: false, writeDelay: 0, count: 714, writes:[], snapshots:0, failed:false,
    sleep: t=>new Promise(resolve=>setTimeout(resolve,t)),
  };
  window.addEventListener("error", e=>{qa.errors.push("line "+e.lineno+": "+e.message)});
  window.addEventListener("unhandledrejection", e=>{qa.errors.push(String(e.reason))});
  const day = offset => {
    const d = new Date();
    d.setDate(d.getDate()+offset);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  };
  qa.marker = '" data-leak="1"><svg class="qaInjection" onload="window.qa.injection=true"></svg><b>';
  qa.lists = Array.from({length:11}, (_,i)=>({
    id:"q-list-"+i, name:i===0 ? "Mock list "+qa.marker : i===1 ? "LongTitle".repeat(18):i===5||i===6?"Twin":"Inbox "+(i+1),
    writable:i!==10
  }));
  qa.tasks = Array.from({length:qa.count},(_,i)=>({
    id:"q-task-"+i, list:qa.lists[i%qa.lists.length].id,
    title:i===0?"Fake "+qa.marker:i===1?"Long".repeat(200):"QASyntheticTask-"+i+"-Demo",
    date:i%8===1?"":day(i%4===2?2:i%3===0?0:-7),
    time:i%8===1?"":i%3===0?"":i%6===1?"00:00":"14:03",
    done:i%5===3, completed:i%5===3?day(i%3===0?0:-2):"",
    recurring:i%13===5, revision:"rev-1"
  }));
  qa.clone=x=>JSON.parse(JSON.stringify(x));
  const snapshot=()=>qa.clone({status:qa.status,defaultList:qa.lists[3].id,
      lists:qa.status==="authorized"?qa.lists:[], tasks:qa.status==="authorized"?qa.tasks:[]});
  qa.stub=async req=>{
    qa.calls.push(req.op);
    switch(req.op){
      case "save":
        if(qa.failSave)throw Error("FLOW_SAVE");
        qa.disk=req.json; return {ok:true};
      case "load": return {json:qa.disk,recovered:false};
      case "authorize": qa.status="authorized";return snapshot();
      case "snapshot":{
        if(qa.failed)throw Error("FLOW_FETCH");
        const captured=snapshot();
        qa.snapshots++;
        if(qa.freezeRead){
          qa.freezeRead=false;
          return await new Promise(resolve=>qa.releaseRead=()=>resolve(captured));
        }
        return captured;
      }
      case "complete":
      case "update":
      case "create":{
        qa.writes.push(req);
        if(qa.writeDelay)await qa.sleep(qa.writeDelay);
        if(qa.status!=="authorized")throw Error("FLOW_DENIED");
        const t=qa.tasks.find(t=>t.id===req.id);
        if(req.op!=="create"&&(!t||t.revision!==req.revision))throw Error("FLOW_STALE");
        if(t&&!qa.lists.find(l=>l.id===t.list)?.writable)throw Error("FLOW_READ_ONLY");
        const out=t||{id:"q-created-"+qa.tasks.length,done:false,completed:"",recurring:false};
        for(const k of ["title","date","time","list","done"])if(Object.hasOwn(req,k))out[k]=req[k];
        if(req.op==="complete")out.completed=req.done?day(0):"";
        if(!t)qa.tasks.push(out);
        out.revision="commit-"+qa.writes.length;
        return {task:qa.clone(out),verified:true};
      }
      default: throw Error("Unexpected bridge op "+req.op);
    }
  };
  Object.defineProperty(window,"webkit",{value:{messageHandlers:{
    flow:{postMessage:req=>qa.stub(req)},formaTheme:{postMessage(){}},formaLocale:{postMessage(){}}
  }}});
})();
