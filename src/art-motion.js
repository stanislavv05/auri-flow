// Home and Progress each own their SVG. Keep animation state out of the saved model.
const flowArtRuns = new WeakMap();

function cancelFlowArt(container){
  flowArtRuns.get(container)?.finish();
}

function animateFlowArt(container, from, to, enter=false){
  const svg=container?.querySelector('svg');
  const previous=flowArtRuns.get(container);
  const position=previous?.svg===svg ? previous?.position : null;
  previous?.finish();
  if(!svg || !Number.isFinite(to))return;

  const clamp=value=>Math.max(0,Math.min(1,value));
  const target=clamp(to);
  // Only reveal the last stretch when opening a view with existing progress.
  const start=position ?? (Number.isFinite(from)?clamp(from):Math.max(0,target-.085));
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const enabled=()=>!media.matches && !document.hidden && svg.isConnected &&
    svg.parentNode===container && (typeof motionEnabled!=='function'||motionEnabled());
  const ascent=svg.querySelector('.ascent');
  const crystal=svg.querySelector('.crystalFill');
  const orbit=svg.querySelector('.orbProgress');
  const animate=enabled() && (enter || start!==target);
  let draw, highlight;

  if(ascent){
    // The path, camps and light all use the same distance along the curve.
    const {at,total}=summitRoute;
    const lamps=svg.querySelectorAll('.beacon');
    const camps=svg.querySelectorAll('.camp');
    let lastCamp=-1;
    draw=(value,glow)=>{
      const [x,y]=at(value);
      ascent.setAttribute('stroke-dasharray',total*value+' '+(total+2));
      for(const light of lamps){
        light.setAttribute('cx',x);
        light.setAttribute('cy',y);
      }
      lamps[0].setAttribute('r',25+glow*9);
      const reached=Math.floor(value*4);
      if(reached!==lastCamp){
        camps.forEach((camp,i)=>camp.setAttribute('fill',i<=reached?'#ffcd72':'#163451'));
        lastCamp=reached;
      }
    };
  }else if(crystal){
    const edge=svg.querySelector('.waterline');
    if(animate){
      // A soft reflection under the crystal outline, clipped to the actual facets.
      highlight=edge.firstElementChild.cloneNode(false);
      highlight.setAttribute('rx',39);
      highlight.setAttribute('ry',310);
      highlight.setAttribute('cy',200);
      highlight.setAttribute('transform','rotate(22 200 200)');
      edge.parentNode.appendChild(highlight);
    }
    draw=(value,glow,t)=>{
      const y=369-342*value;
      crystal.setAttribute('y',y);
      edge.setAttribute('transform','translate(0 '+y+')');
      if(highlight){
        highlight.setAttribute('opacity',glow*.42);
        highlight.setAttribute('cx',18+t*364);
      }
    };
  }else if(orbit){
    // Reuse the artwork's radial gradient as a moving glint at the end of the arc.
    if(animate){
      highlight=svg.querySelector('.moon circle').cloneNode(false);
      svg.appendChild(highlight);
    }
    draw=(value,glow)=>{
      orbit.setAttribute('stroke-dasharray',value*100+' 100');
      if(highlight){
        const angle=value*2*Math.PI;
        highlight.setAttribute('cx',200+195*Math.sin(angle));
        highlight.setAttribute('cy',200-195*Math.cos(angle));
        highlight.setAttribute('opacity',.8*glow);
      }
    };
  }else return;

  if(!animate){draw(target,0,1);return}
  const began=performance.now();
  const duration=enter?480:320+Math.min(200,Math.abs(target-start)*600);
  let frame;
  const run={svg,position:start,finish};
  flowArtRuns.set(container,run);
  function finish(){
    if(flowArtRuns.get(container)!==run)return;
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange',finish);
    media.removeEventListener('change',finish);
    flowArtRuns.delete(container);
    highlight?.remove();
    // Cached views can be detached mid-flight. Leave their drawing at the true value.
    draw(target,0,1);
  }
  function advance(now){
    const t=clamp((now-began)/duration);
    if(t>=1 || !enabled()){finish();return}
    run.position=t===0?start:target+(start-target)*(1-t)**3;
    draw(run.position,Math.sin(Math.PI*t)**2,t);
    frame=requestAnimationFrame(advance);
  }
  media.addEventListener('change',finish);
  document.addEventListener('visibilitychange',finish);
  advance(began);
}
