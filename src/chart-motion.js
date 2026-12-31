// The chart already contains its final values. WAAPI only changes presentation,
// so canceling a transition never delays navigation or leaves stale numbers.
const flowChartTweens = new WeakMap();

function readFlowCharts(scope) {
  const panel = scope?.querySelector('.ins-layout');
  if (!panel) return null;
  const sample = (el, end) => {
    const tween = flowChartTweens.get(el);
    // Take the currently displayed fraction on rapid week changes without
    // measuring layout. The timing includes the easing and any short stagger.
    const p = tween?.animation.effect?.getComputedTiming().progress;
    return p == null ? end : end.map((n, i) => tween.from[i] + (n - tween.from[i]) * p);
  };
  return {
    columns: Array.from(panel.querySelectorAll('.ins-day'), day => {
      const col = day.querySelector('.ins-column');
      return col ? sample(col, [parseFloat(col.style.height)])[0] : 0;
    }),
    // Skills are sorted by XP each week. The icon stays with the same skill
    // even if its label or position changes.
    skills: new Map(Array.from(panel.querySelectorAll('.ins-skill'), row => {
      const meter = row.querySelector('.ins-meter > div');
      return [row.querySelector('svg').innerHTML, sample(meter, [parseFloat(meter.style.width)])[0]];
    })),
    arcs: Array.from(panel.querySelectorAll('.ins-orbit circle'), circle =>
      sample(circle, [parseFloat(circle.getAttribute('stroke-dasharray')), parseFloat(circle.getAttribute('stroke-dashoffset'))]))
  };
}

function animateFlowCharts(scope, previous = null) {
  const panel = scope?.querySelector('.ins-layout');
  if (!panel || !panel.animate) return;
  const enabled = motionEnabled();
  const entering = !previous;
  function tween(el, from, to, frame, duration, delay = 0) {
    flowChartTweens.get(el)?.animation.cancel();
    flowChartTweens.delete(el);
    if (!enabled || from.every((v, i) => Math.abs(v - to[i]) < 0.001)) return;
    const animation = el.animate([frame(from), frame(to)], {
      duration, delay, easing:'cubic-bezier(.2,.8,.25,1)', fill:'backwards'
    });
    flowChartTweens.set(el, {animation, from});
  }
  // Animate the short, bottom-aligned columns in their own fixed grid cells.
  // This keeps the labels full size and the rounded caps intact throughout.
  panel.querySelectorAll('.ins-day').forEach((day, i) => {
    const col = day.querySelector('.ins-column');
    if (!col) return;
    tween(col, [previous?.columns[i] ?? 0], [parseFloat(col.style.height)],
      ([n]) => ({height:n + '%'}), entering ? 335 : 270, entering ? i * 10 : 0);
  });
  panel.querySelectorAll('.ins-skill').forEach((row, i) => {
    const meter = row.querySelector('.ins-meter > div');
    const before = previous?.skills.get(row.querySelector('svg').innerHTML) ?? 0;
    tween(meter, [before], [parseFloat(meter.style.width)],
      ([n]) => ({width:n + '%'}), entering ? 320 : 260, entering ? 20 + i * 9 : 0);
  });

  // Interpolate arc boundaries in angular order on a common clock. A list
  // changing rank must not drag its segment across other segments.
  const circles = panel.querySelectorAll('.ins-orbit circle');
  if (circles.length > 24) return;
  const morph = previous?.arcs.length === circles.length;
  circles.forEach((circle, i) => {
    const end = [parseFloat(circle.getAttribute('stroke-dasharray')), parseFloat(circle.getAttribute('stroke-dashoffset'))];
    const start = morph ? previous.arcs[i] : [0, end[1]];
    tween(circle, start, end, ([size, offset]) => ({
      strokeDasharray:size + ' 100', strokeDashoffset:String(offset)
    }), morph ? 295 : 335, morph ? 0 : Math.round(-end[1] * .6));
  });
}
