(()=>{
 const q=window.qa;
 const mm=window.matchMedia.bind(window);
 window.matchMedia=(query)=>{
  if(!/prefers-reduced-motion/.test(query))return mm(query);
  const object=mm(query);
  Object.defineProperty(object,'matches',{get:()=>q.reduced});
  return object;
 };
 const schedule=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);
 q.pulse=schedule;q.frames=new Set();
 q.framesRun=0;
 window.requestAnimationFrame=fn=>{
    const token=schedule(t=>{q.frames.delete(token);q.framesRun++;fn(t)});
    q.frames.add(token);
    return token;
 };
 window.cancelAnimationFrame=token=>{q.frames.delete(token);return cancel(token)};
 const animate=Element.prototype.animate;
 q.runs=[];
 Element.prototype.animate=function(...args){
    const value=animate.apply(this,args);
    q.runs.push([this.className?.baseVal??this.className, Math.round(performance.now()), value.effect?.getTiming().duration]);
    return value;
 };
})();
