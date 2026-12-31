// Count an item on its actual completion day. An Apple due date is not a completion date.
function insWeek(previous, now = new Date()) {
  const today = isoDay(now);
  // Calendar arithmetic at local noon spans both clock changes and New Year.
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() -
    (now.getDay() + 6) % 7 - (previous ? 7 : 0), 12);
  const days = Array.from({length:7}, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const key = isoDay(date);
    return {
      date, key, today:key === today, future:key > today,
      done:0, estimated:0, minutes:0, experience:0, unassigned:0,
      byProject:projs.map(() => 0), bySkill:skills.map(() => 0)
    };
  });
  const elapsed = new Map(days.filter(d => !d.future).map(d => [d.key, d]));
  function credit(day, skill, amount) {
    day.experience += amount;
    if (Number.isInteger(skill) && skill >= 0 && skill < day.bySkill.length) day.bySkill[skill] += amount;
    else day.unassigned += amount;
  }
  for (const task of state.tasks) {
    const day = task.done && elapsed.get(task.completed);
    if (!day) continue;
    day.done++;
    if (Number.isInteger(task.p) && task.p >= 0 && task.p < projs.length) day.byProject[task.p]++;
    if (Number.isFinite(task.m) && task.m > 0) {
      day.estimated++;
      day.minutes += task.m;
    }
    credit(day, task.s, points(task));
  }
  for (const day of elapsed.values()) {
    const log = state.habitLog[day.key];
    if (!Array.isArray(log)) continue;
    habits.forEach((habit, i) => {
      if (log[i] === true) credit(day, habit[2], 10);
    });
  }
  return days;
}

function insRange(days) {
  const first = days[0].date, last = days[6].date;
  const formatter = new Intl.DateTimeFormat(tr('ru-RU','en-US'), {day:'numeric', month:'short', year:'numeric'});
  return formatter.formatRange ? formatter.formatRange(first, last)
    : formatter.format(first) + ' - ' + formatter.format(last);
}

function insChart(days) {
  const weekdays = tr(['Пн','Вт','Ср','Чт','Пт','Сб','Вс'], ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']);
  const dateFmt = new Intl.DateTimeFormat(tr('ru-RU','en-US'), {day:'numeric', month:'long'});
  const step = Math.max(1, Math.ceil(Math.max(...days.map(d => d.done)) / 3));
  const lines = [0,1,2,3].map(i =>
    `<div class="ins-gridline" style="bottom:${i / 3 * 100}%"><span>${i * step}</span></div>`).join('');
  const columns = days.map((day, i) => {
    const label = `<time class="ins-date" datetime="${day.key}">${weekdays[i]} ${day.date.getDate()}</time>`;
    if (day.future) return `<div class="ins-day ins-future">${label}</div>`;
    const title = `${day.today ? tr('Сегодня','Today') : weekdays[i]}, ${dateFmt.format(day.date)}`;
    return `<div class="ins-day ins-detail${day.today ? ' ins-current' : ''}" tabindex="0" role="group"
      aria-label="${title}, ${tr('выполнено','completed')} ${day.done}" aria-describedby="ins-day-${i}"${day.today ? ' aria-current="date"' : ''}>
      ${label}
      <div class="ins-column" style="height:${day.done / (3 * step) * 100}%">
        <span class="ins-time">${day.done}</span>
      </div>
      <div id="ins-day-${i}" role="tooltip" class="ins-tip">
        <strong>${title}</strong>
        <span>${tr('Выполнено','Completed')} <b>${day.done}</b></span>
        ${day.estimated ? `<span>${tr('Оценка времени','Estimated time')} <b>${mins(day.minutes)}</b></span>` : ''}
        <span>${tr('Опыт','Experience')} <b>+${day.experience} XP</b></span>
      </div>
    </div>`;
  }).join('');
  return `<div class="ins-chart" role="group" aria-label="${tr('Выполненные задачи по дням','Completed tasks by day')}"
    style="--ins-axis:${Math.max(28, String(step * 3).length * 7 + 12)}px">
    <div aria-hidden="true">${lines}</div><div class="ins-days">${columns}</div></div>`;
}

function insProjects(days) {
  const parts = projs.map((name, i) => ({
    name:escapeText(name), index:i, color:accents[i % accents.length], count:sum(days, day => day.byProject[i])
  })).filter(p => p.count);
  if (!parts.length) return `<div class="ins-empty">${tr('За эту неделю нет выполненных задач','No completed tasks this week')}</div>`;
  const total = sum(parts, p => p.count);
  // Apportion whole percentages with stable rounding for tied lists.
  for (const p of parts) {
    p.share = 100 * p.count / total;
    p.percent = Math.floor(p.share);
    p.remainder = (100 * p.count) % total;
  }
  const extra = 100 - sum(parts, p => p.percent);
  [...parts].sort((a,b) => b.remainder - a.remainder).slice(0, extra).forEach(p => p.percent++);
  let offset = 0;
  const rows = parts.sort((a,b) => b.count - a.count).map(p => {
    const start = offset, gap = Math.min(0.85, p.share / 3, 100 - p.share);
    offset += p.share;
    const fraction = p.percent ? p.percent + '%' : '&lt;1%';
    return `<div class="ins-project" tabindex="0" role="group" data-project="${p.index}" style="--pc:${p.color}"
      title="${p.name}" aria-label="${p.name}, ${tr('выполнено','completed')} ${p.count}, ${fraction}">
      <svg class="ins-orbit" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="51" fill="none" stroke="currentColor"
          transform="rotate(-90 60 60)" pathLength="100"
          stroke-dasharray="${p.share - gap} 100" stroke-dashoffset="-${start + gap / 2}"/>
      </svg>
      <span class="ins-center" aria-hidden="true"><strong>${fraction}</strong><span>${p.name}</span></span>
      <span class="ins-key"></span><span class="ins-name">${p.name}</span><span class="ins-duration">${p.count}</span><span class="ins-pct">${fraction}</span>
    </div>`;
  }).join('');
  return `<div class="ins-projects"><div class="ins-rows">${rows}</div></div>`;
}

function insSkills(days) {
  const dateFmt = new Intl.DateTimeFormat(tr('ru-RU','en-US'), {month:'short', day:'numeric'});
  const gains = skills.map(([name, glyph], i) => {
    const values = days.map(d => d.bySkill[i]);
    return {name:escapeText(name), glyph, values, gain:sum(values, n => n)};
  }).sort((a,b) => b.gain - a.gain);
  const peak = gains[0]?.gain || 1;
  const unassigned = sum(days, d => d.unassigned);
  const note = unassigned ? `<span class="ins-unassigned">${tr('Без навыка','Unassigned')} +${unassigned} XP</span>` : '';
  return `<div class="ins-skill-head"><h2>${tr('Рост навыков','Skill growth')}</h2>${note}</div>
    <div class="ins-skills">${gains.map((s, i) => {
    const best = Math.max(...s.values);
    const peakDay = days[s.values.indexOf(best)].date;
    const detail = best
      ? `<span>${tr('Максимум','Peak')} <b>+${best} XP</b></span><span>${tr('Дата','Date')} <b>${dateFmt.format(peakDay)}</b></span>`
      : tr('За неделю опыта не было','No XP earned this week');
    return `<div class="ins-skill ins-detail" tabindex="0" role="group" aria-label="${s.name}, +${s.gain} XP ${tr('за неделю','for the week')}" aria-describedby="ins-skill-${i}">
      ${icon(s.glyph,16)}<span class="ins-name">${s.name}</span><span class="ins-gain">+${s.gain} XP</span>
      <div class="ins-meter"><div style="width:${100 * s.gain / peak}%"></div></div>
      <div id="ins-skill-${i}" class="ins-tip" role="tooltip"><strong>${s.name}</strong>${detail}</div>
    </div>`;
  }).join('')}</div>`;
}

function insights() {
  const previous = Number(state.week) === 1;
  const days = insWeek(previous);
  const done = sum(days, d => d.done), xpTotal = sum(days, d => d.experience);
  const estimated = sum(days, d => d.estimated), minutes = sum(days, d => d.minutes);
  const option = (i, label) => {
    const selected = i === Number(previous);
    return btn('week:' + i, label, selected ? 'ins-selected' : '')
      .replace('<button ', `<button aria-pressed="${selected}" `);
  };
  const switcher = `<div class="ins-switch" role="group" aria-label="${tr('Выбор недели','Select week')}">
    ${option(0,tr('Эта неделя','This week'))}${option(1,tr('Прошлая','Last week'))}</div>`;
  const estimateLabel = estimated ? tr(`Учтено задач с оценкой времени: ${estimated} из ${done}`,
    `Includes ${estimated} of ${done} completed tasks with a time estimate`)
    : tr('У выполненных задач нет оценки времени','No time estimates for completed tasks');
  return pageHeading(tabs[2][1],insRange(days),switcher) + `
    <div class="ins-layout${xpTotal >= 10000 || done >= 1000 ? ' ins-dense' : ''}">
      <section class="ins-card ins-overview" aria-label="${tr('Итоги недели','Weekly summary')}">
        <div class="ins-summary" aria-live="polite" aria-atomic="true">
          <div><div>${icon('CircleCheck',15)}${tr('Выполнено задач','Tasks completed')}</div><strong>${done}</strong></div>
          <div title="${estimateLabel}" aria-label="${estimateLabel}">
            <div>${icon('Clock3',15)}${tr('Оценка времени','Estimated time')}
            ${done && estimated !== done ? `<span class="ins-range">${estimated} ${tr('из','of')} ${done}</span>` : ''}</div>
            <strong>${estimated ? mins(minutes) : '-'}</strong></div>
          <div><div>${icon('Zap',15)}${tr('Опыт за неделю','Weekly XP')}</div><strong>+${xpTotal} XP</strong></div>
        </div>
        ${insChart(days)}
      </section>
      <section class="ins-card"><h2>${tr('Выполнено по спискам','Completed by list')}</h2>${insProjects(days)}</section>
      <section class="ins-card">${insSkills(days)}</section>
    </div>`;
}

// Один набор обработчиков сохраняется при перерисовке экрана.
if (typeof document !== 'undefined') {
  function insHint(target) {
    const open = document.querySelector('.ins-detail[data-open]');
    if (open !== target) {
      open?.removeAttribute('data-open');
      target?.setAttribute('data-open', '');
    }
  }
  for (const event of ['pointerover','focusin','click']) {
    document.addEventListener(event, e => {
      if (e.pointerType === 'touch' && event === 'pointerover') return;
      const item = e.target.closest?.('.ins-detail');
      if (item && !item.hasAttribute('data-open')) insHint(item);
      else if (!item && event === 'click') insHint(null);
    });
  }
  for (const event of ['pointerout','focusout']) {
    document.addEventListener(event, e => {
      if (e.pointerType === 'touch') return;
      const item = e.target.closest?.('.ins-detail[data-open]');
      if (item && !item.contains(e.relatedTarget)) insHint(null);
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') insHint(null);
  });
}
