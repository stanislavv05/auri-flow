
/* Presentation only. Never await a visual before applying an action or saving. */
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const motionEnabled=()=>!document.hidden&&!reduceMotion.matches&&prefs.motion!==false&&typeof Element.prototype.animate==='function';
const flowEase='cubic-bezier(.18,.78,.22,1)';
const flowRuns=new WeakMap();
function flowTween(node,frames,ms,options={}){
 if(!node||!motionEnabled())return;
 flowRuns.get(node)?.cancel();
 const animation=node.animate(frames,{duration:ms,easing:flowEase,...options});
 flowRuns.set(node,animation);
 return animation
}
function flowReveal(node,depth=5,duration=210){
 flowTween(node,[{transform:`translateY(${depth}px)`,opacity:.58},{transform:'translateY(0)',opacity:1}],duration)
}
function flowPop(node){
 flowTween(node,[{scale:'.84',opacity:.67},{offset:.56,scale:'1.045',opacity:1},{scale:'1',opacity:1}],290,{easing:'cubic-bezier(.22,.6,.22,1)'})
}
function flowCheck(box){
 if(!box)return;
 flowPop(box);
 const stroke=box.querySelector('path,polyline');
 if(stroke){
  stroke.setAttribute('pathLength','1');
  flowTween(stroke,[{strokeDasharray:'1 1',strokeDashoffset:1},{strokeDasharray:'1 1',strokeDashoffset:0}],245,{easing:'ease-out'})
 }
}
function flowBar(span,from=0,wrap=false){
 if(!span)return;
 const to=Number(span.dataset.fill);
 if(from===to&&!wrap)return;
 const frames=wrap?
  [{transform:`scaleX(${from})`},{offset:.4,transform:'scaleX(1)',opacity:1},{offset:.5,transform:'scaleX(1)',opacity:0},{offset:.51,transform:'scaleX(0)',opacity:0},{transform:`scaleX(${to})`,opacity:1}]:
  [{transform:`scaleX(${from})`},{transform:`scaleX(${to})`}];
 flowTween(span,frames,wrap?560:395,{easing:wrap?'ease-in-out':flowEase});
 if(to>from||wrap)span.parentElement.classList.add('flow-fill')
}
// A second update may interrupt an in-flight fill. Resume at the visible value.
function flowMeterValue(span){
 if(!span)return null;
 const run=flowRuns.get(span);
 if(run?.playState==='running'){
  const transform=getComputedStyle(span).transform;
  if(transform!=='none')return new DOMMatrixReadOnly(transform).a
 }
 return Number(span.dataset.fill)
}
function clearFlowGlints(scope){
 scope.querySelectorAll('.mini.flow-glint,.bar.flow-fill').forEach(el=>el.classList.remove('flow-glint','flow-fill'))
}
document.addEventListener('animationend',e=>{
 if(e.animationName==='flow-sheen')e.target.classList.remove('flow-glint');
 if(e.animationName==='flow-sweep')e.target.closest('.bar')?.classList.remove('flow-fill')
});
function flowRing(circle,from=0){
 const to=parseFloat(circle.getAttribute('stroke-dasharray'));
 if(to===from)return;
 flowTween(circle,[{strokeDasharray:from+' 100'},{strokeDasharray:to+' 100'}],370)
}
function syncMotionPreference(){
 document.documentElement.classList.toggle('quiet',reduceMotion.matches||!prefs.motion);
 if(!motionEnabled()){
  clearFlowGlints(document);
  document.getAnimations().forEach(run=>run.cancel());
  document.querySelectorAll('.bust,.model').forEach(el=>cancelFlowArt(el));
  finishRetiring()
 }
}
reduceMotion.addEventListener('change',syncMotionPreference);
document.addEventListener('visibilitychange',syncMotionPreference);

let retiring=null;
function finishRetiring(){
 if(!retiring)return;
 const previous=retiring;
 retiring=null;previous.cancel();
 modal.removeAttribute('data-leaving');modal.inert=false
}
function flowDialogOpen(swap=false){
 if(!motionEnabled())return;
 flowTween(modal,[
  {opacity:swap?.5:.05,transform:swap?'translateY(3px) scale(.99)':'translateY(9px) scale(.97)'},
  {opacity:1,transform:'translateY(0) scale(1)'}
 ],swap?148:216,{easing:'cubic-bezier(.16,.84,.22,1)'});
 flowBar(modal.querySelector('.bar span'))
}
function dismissFlowDialog(){
 if(!modal.open)return;
 const animate=motionEnabled()&&!document.hidden;
 const style=animate?getComputedStyle(modal):null;
 const start=animate?{opacity:style.opacity,transform:style.transform}:null;
 const scroll=modal.scrollTop;
 if(animate)modal.setAttribute('data-leaving','');
 modal.close();
 if(!animate)return;
 modal.inert=true;modal.scrollTop=scroll;
 const exit=flowTween(modal,[start,{opacity:0,transform:'translateY(4px) scale(.981)'}],128,{easing:'cubic-bezier(.3,0,.52,1)',fill:'forwards'});
 retiring=exit;
 const reset=()=>{if(retiring===exit)finishRetiring()};
 exit.onfinish=reset;exit.oncancel=reset
}

// A lightweight snapshot of visual values, without titles or reminder content.
function flowBefore(reason){
 if(!motionEnabled()||!main)return null;
 const panel=main.querySelector('.lvlBar .bar span');
 const rings=[...main.querySelectorAll('.ring circle:last-child')].map(c=>parseFloat(c.getAttribute('stroke-dasharray')));
 const positions=new Map();
 if(['done','edit','showDone','sync'].includes(reason)&&main.classList.contains('view0')){
  const bounds=main.getBoundingClientRect();
  for(const row of main.querySelectorAll('.task[data-id]')){
   const rect=row.getBoundingClientRect();
   if(rect.bottom>=bounds.top-80&&rect.top<=bounds.bottom+80)positions.set(row.dataset.id,{y:rect.top,done:row.classList.contains('done')})
  }
 }
 return {
  view:main.className,route:displayed,rings,positions,
  habits:[...root.querySelectorAll('.habit')].map(el=>el.classList.contains('checked')),
  level:main.querySelector('.bigNum,.level strong')?.textContent,
  fraction:flowMeterValue(panel),
  score:main.querySelector('.xp,.gain')?.textContent,
  charts:main.classList.contains('view2')?readFlowCharts(main):null
 }
}
function flowRefreshRows(before,reason){
 if(!before?.positions.size)return;
 const moves=[];
 for(const node of main.querySelectorAll('.task[data-id]')){
  const old=before.positions.get(node.dataset.id);
  if(!old)continue;
  const delta=old.y-node.getBoundingClientRect().top;
  const changed=old.done!==node.classList.contains('done');
  if(changed||Math.abs(delta)>1)moves.push({node,delta,changed})
 }
 for(const {node,delta,changed} of moves.slice(0,30)){
  if(changed)flowCheck(node.querySelector('.box'));
  // Keep the new hit targets fixed even while the text settles in its new slot.
  if(Math.abs(delta)>1){
   const distance=Math.sign(delta)*Math.min(8,Math.abs(delta));
   flowReveal(node.querySelector('.taskName>span'),distance,changed?230:185)
  }
 }
}
function flowAfter(before,reason){
 if(!motionEnabled()||!main)return;
 const entering=!before||before.view!==main.className;
 const routeChange=before?.route!==displayed;
 const changePage=entering||reason==='navigate';
 if(changePage){
  flowReveal(main.querySelector('.head>div:first-child'),4,190);
  flowReveal(main.querySelector('.agenda,.ins-layout,.map'),5,216);
  if(entering)flowReveal(main.querySelector('.rail,.level'),6,240)
 }else if(reason==='sort'||reason==='showDone'){
  flowReveal(main.querySelector('.tasksPanel'),4,196)
 }
 if(before&&reason==='habit'){
  root.querySelectorAll('.habit').forEach((el,i)=>{
   if(before.habits[i]!==el.classList.contains('checked'))flowCheck(el.querySelector('.box'))
  })
 }
 if(state.tab===2){
  animateFlowCharts(main,entering?null:before.charts);
  return
 }
 const panel=main.querySelector('.lvlBar .bar span');
 const levelText=main.querySelector('.bigNum,.level strong');
 const levelUp=before?.level!=null&&Number(levelText?.textContent)>Number(before.level);
 const score=main.querySelector('.xp,.gain');
 const from=entering?null:before.fraction;
 const to=Number(panel?.dataset.fill);
 if(from!==to||levelUp){
  flowBar(panel,from??0,levelUp);
  const scene=main.querySelector('.bust,.model');
  if(scene)animateFlowArt(scene,levelUp?null:from,to,entering||levelUp);
  if(!entering&&(to>from||levelUp))main.querySelector('.mini')?.classList.add('flow-glint');
  if(levelUp)flowPop(levelText)
 }
 main.querySelectorAll('.ring circle:last-child').forEach((el,i)=>flowRing(el,entering?0:before.rings[i]??0));
 if(!routeChange&&score&&before.score!==score.textContent)flowReveal(score,4,270);
 if(!routeChange)flowRefreshRows(before,reason)
}
function flowSwapArt(art){
 if(!motionEnabled())return;
 const svg=art.querySelector('svg');
 flowTween(svg,[{opacity:.2,scale:'.955'},{opacity:1,scale:'1'}],250);
 animateFlowArt(art,null,progress()/1000,true);
 flowReveal(main.querySelector('.visualNote'),3,180);
 flowPop(main.querySelector('.motifs .picked .icon'))
}

