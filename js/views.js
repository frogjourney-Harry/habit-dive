// 畫面：頂端列、今日、習慣面板、圖鑑、生物個體與水族箱、商店、紀錄、關於。
/* ========= 畫面 ========= */
const IN_APP = /FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|MicroMessenger|Twitter|TikTok|musical_ly|Bytedance|KAKAOTALK|Snapchat|Pinterest/i.test(navigator.userAgent);
// A sync redraw must not remove the button between touch-down and click.
const TOUCH_RENDER = { held: false, queued: false, timer: 0 };
function releaseTouchRender() {
  TOUCH_RENDER.held = false; clearTimeout(TOUCH_RENDER.timer);
  if (TOUCH_RENDER.queued) setTimeout(() => { if (TOUCH_RENDER.queued) render(); }, 0);
}
document.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch') return;
  TOUCH_RENDER.held = true; clearTimeout(TOUCH_RENDER.timer);
}, { capture: true, passive: true });
document.addEventListener('pointerup', () => { if (TOUCH_RENDER.held) TOUCH_RENDER.timer = setTimeout(releaseTouchRender, 400); }, { capture: true, passive: true });
document.addEventListener('click', releaseTouchRender, true);
document.addEventListener('pointercancel', releaseTouchRender, true);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') releaseTouchRender(); });
function renderStat(D = derive()) {
  const lv = levelOf(D.xp), lo = xpFor(lv), hi = xpFor(lv + 1), pct = (D.xp - lo) / (hi - lo) * 100;
  document.getElementById('stat').innerHTML = `
    <button class="lvchip" data-act="tab" data-v="log" title="再 ${hi - D.xp} XP 升到 Lv.${lv + 1}">Lv.${lv}<small>${RANKS[rankIdx(lv)][1]}</small><i class="xpbar"><b style="width:${pct}%"></b></i></button>
    <span class="coin">${D.coins.toLocaleString()}${COIN}</span>`;
}
function render() {
  if (TOUCH_RENDER.held) { TOUCH_RENDER.queued = true; return; }
  const filterReturn = UI.tankFilterOpen && document.activeElement?.closest('.filter-menu') ? UI.tankFilterOpen : null;
  const reopenFilter = UI.tankFilterOpen && UI.tankFilterState === S ? { key: UI.tankFilterOpen, value: document.activeElement?.dataset.v, scroll: document.querySelector(`[data-filter-menu="${UI.tankFilterOpen}"]`)?.scrollTop || 0 } : null;
  closeTankFilter(); // 資料更新時收起舊選項，避免使用過時的清單。
  TOUCH_RENDER.queued = false;
  UI.renderedState = S;
  const D = derive();
  renderStat(D);
  document.getElementById('banner').innerHTML = (STORAGE_OK ? '' : `<div class="banner warn">這個瀏覽器目前無法儲存紀錄（可能是無痕模式，或封鎖了網站資料）。紀錄只在這個分頁裡，關掉就會消失。到「更多」→「備份」可以先下載一份。</div>`) + (IN_APP && !UI.iabOk
    ? `<div class="banner row"><span class="sp">你正在 App 內建的瀏覽器裡開啟，這裡的紀錄跟 Chrome、Safari 是分開的。建議用右上角選單「用瀏覽器開啟」。</span><button class="ghost" data-act="iabok">知道了</button></div>` : '');
  const tabs = [['today', '今日'], ['quest', '任務'], ['tank', '大海'], ['shop', '商店'], ['log', '紀錄'], ['about', '更多']];
  const pendN = dailyTasks(D).filter(t => t.pend.length).length;
  document.getElementById('nav').innerHTML = tabs.map(([k, n]) => `<button class="${UI.tab === k ? 'sel' : ''}" data-act="tab" data-v="${k}">${n}${k === 'quest' && pendN ? `<i class="badge">${pendN}</i>` : ''}</button>`).join('');
  document.getElementById('main').innerHTML = ({ today, quest: quests, tank, shop, log, about })[UI.tab](D);
  enhanceDropdowns(document.getElementById('main'));
  document.body.classList.toggle('sea-on', seaOn()); document.documentElement.classList.toggle('sea-on', seaOn());
  if (UI.tab === 'tank') { tankStart(); if (UI.tankEdit) applyTankFilters(); }
  if (reopenFilter && document.querySelector(`[data-tank-filter="${reopenFilter.key}"]`)?.getClientRects().length) {
    openTankFilter(reopenFilter.key);
    const menu = document.querySelector(`[data-filter-menu="${reopenFilter.key}"]`);
    [...menu.querySelectorAll('button')].find(button => button.dataset.v === reopenFilter.value)?.focus({ preventScroll: true });
    menu.scrollTop = reopenFilter.scroll;
  } else if (filterReturn) document.querySelector(`[data-tank-filter="${filterReturn}"]`)?.focus();

  for (const i of document.querySelectorAll('#main textarea, #main input:not([type]), #main input[type=text], #sheet input:not([type]), #sheet input[type=text]')) { i.setAttribute('autocomplete', 'off'); i.setAttribute('autocapitalize', 'off'); i.setAttribute('spellcheck', 'false'); }
  // 不是按鈕的可點元素（圖鑑格子、寶箱名稱、任務名稱…）：讓鍵盤和螢幕閱讀器也用得到
  for (const e of document.querySelectorAll('#main [data-act]')) if (!e.matches('button, input, select, a, [tabindex]')) { e.setAttribute('role', 'button'); e.setAttribute('tabindex', '0'); }
  for (const el of document.querySelectorAll('#six textarea.ptext')) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 180) + 'px'; }
  renderFocus();
  renderOnb();
}
const freqOpts = (h, sel) => (h.kind === 'custom' ? [[0, '每天']] : []).concat([[1, '每週'], [2, '每兩週']])
  .map(([v, n]) => `<option value="${v}" ${sel === v ? 'selected' : ''}>${n}</option>`).join('');
const targetOpts = sel => [1, 2, 3, 4, 5, 6, 7].map(n => `<option ${sel === n ? 'selected' : ''}>${n}</option>`).join('');

function habitEditor() {
  return `<section class="px">${sh('編輯習慣', 'HABITS', '<button class="pri" data-act="habdone">完成</button>')}
    <div class="mini">自訂習慣最多 ${CONFIG.maxCustom} 個。</div>
    ${S.habits.map((h, i) => h.off ? '' : `<div class="erow">
      <input class="sp" data-hf="n" data-hi="${i}" value="${esc(h.n)}" maxlength="20" placeholder="${h.kind === 'custom' ? '習慣名稱，例如：冥想' : '習慣名稱'}">
      <select data-hf="weeks" data-hi="${i}">${freqOpts(h, h.weeks)}</select>
      ${h.weeks ? `<span class="dim">至少</span><select data-hf="target" data-hi="${i}">${targetOpts(h.target)}</select><span class="dim">${esc(countWord(h))}</span>` : ''}
      <button class="ghost" data-act="habdel" data-v="${i}" title="刪除">✕</button></div>`).join('')}
    <div class="row" style="margin-top:8px"><button data-act="habadd" ${customCount() >= CONFIG.maxCustom ? 'disabled' : ''}>＋ 新增習慣 ${customCount()}/${CONFIG.maxCustom}</button>
      ${S.habits.filter(h => h.off && h.kind !== 'custom').map(h => `<button data-act="habrestore" data-v="${esc(h.id)}">加回 ${esc(h.n)}</button>`).join('')}</div>
    <div class="mini">每天的習慣漏一天就斷；每週／每兩週的習慣沒達標就斷。漏掉時會自動請假保住連勝：每天型每月 ${CONFIG.leavePerMonth} 天，每週型每月 ${CONFIG.leavePerMonthWeekly} 次，用完了再用商店的連勝保護卡。</div>
    </section>`;
}

/* ========= 每日任務 ========= */
const mdOf = k => k.slice(5).replace('-', '/').replace(/^0/, '').replace('/0', '/');   // 2026-11-02 → 11/2
// 任務就是會給獎勵的那些事；進度從紀錄算，獎勵是對應的 log（有 pend＝還沒領）
function dailyTasks(D) {
  const C = CONFIG.coins, X = CONFIG.xp;
  const d = dayKey(), d1 = addDays(d, 1), byKey = k => S.logs.filter(l => l.key === k), R = CONFIG.rewardRows;
  const checks = S.logs.filter(l => l.k === 'check' && l.d === d), completedRows = Math.min(R, filled(S.plans[d] || []).filter(x => x.done).length);
  const T = [
    { id: 'login', name: '每日登入', go: 'six', est: C.login, ex: X.login, logs: byKey('login:' + d) },
    // how＝一小句提示（名稱看得懂就不寫）；go＝點了跳到「今日」頁的哪一區
    // 今天或明天的清單都算「寫好清單」（寫兩份就領兩份，沒有加倍）；任意 R 件的打勾和「完成三件」加碼合成同一列
    { id: 'plan', name: '寫好清單', how: `今天或明天的都可以，寫至少 ${R} 件`, go: 'six', est: C.task, ex: X.plan, nx: `寫好清單（至少 ${R} 件）`, logs: [...byKey('plan:' + d), ...byKey('plan:' + d1)] },
    { id: 'rows', name: `完成 ${R} 件事`, how: `任意完成 ${R} 件有加碼`, go: 'six', n: completedRows, of: R, est: C.task * Math.max(R - checks.length, 0) + (byKey('top3:' + d).length ? 0 : C.top3), ex: X.check * Math.max(R - checks.length, 0) + (byKey('top3:' + d).length ? 0 : X.top3), logs: [...checks, ...byKey('top3:' + d)] },
    { id: 'anyhab', name: '任一個習慣打卡', go: 'habits', est: C.task, ex: X.anyhab, nx: '「習慣」區任選一張卡片打卡', logs: byKey('anyhab:' + d) },
    { id: 'pomo', name: `專注一段番茄鐘`, how: `滿 ${CONFIG.pomoRewardMin} 分鐘`, go: 'pomo', est: C.task, ex: X.pomo, nx: `專注一段番茄鐘（${CONFIG.pomoRewardMin} 分鐘）`, logs: byKey('pomo:' + d) },
  ];
  for (const h of activeHabits()) {
    const dayLogs = x => byKey(`hab:${h.id}:${x}`);
    if (!h.weeks) { T.push({ id: 'h_' + h.id, hab: true, name: h.n, how: onLeave(h.id, d) && !dayLogs(d).length ? '今天已請假' : '', go: 'habits', est: C.task, ex: h.kind === 'exercise' ? X.exercise : X.habit, logs: dayLogs(d) }); continue; }
    // 週期型（例如本週運動 3 天）：每次打卡和達標加碼合成一列，看得出這期的進度
    const p = periodKey(d, h.weeks), days = Array.from({ length: 7 * h.weeks }, (_, i) => addDays(p, i));
    const bonus = byKey(h.id === 'exercise' && h.weeks === 1 ? 'week:' + p : `per:${h.id}:${p}`);
    const left = Math.max(h.target - perCount(D, h, p), 0), last = !bonus.length;
    const est = left * C.task + (last ? C.period : 0);
    const ex = left * (h.kind === 'exercise' ? X.exercise : X.habit) + (last ? X.period : 0);
    T.push({ id: 'p_' + h.id, hab: true, week: true, est, ex, name: `${h.n}・${periodWord(h)} ${h.target} ${countWord(h)}`, go: 'habits',
      how: `${mdOf(p)}–${mdOf(days[days.length - 1])}`,
      n: Math.min(perCount(D, h, p), h.target), of: h.target, logs: [...days.flatMap(dayLogs), ...bonus] });
  }
  // 保險：今天待領取、卻不屬於任何任務的獎勵（例如習慣已刪除）一律放進「其他獎勵」，確保一定領得到
  const shown = new Set(T.flatMap(t => t.logs.map(l => l.id))), orphans = S.logs.filter(l => isPendingReward(l, d) && l.d === d && !shown.has(l.id));
  if (orphans.length) T.push({ id: 'misc', name: '其他獎勵', how: '', go: 'six', est: 0, ex: 0, logs: orphans });
  for (const t of T) {
    t.pend = t.logs.filter(l => isPendingReward(l, d));
    t.full = t.of ? t.n >= t.of : t.logs.length > 0;
    t.c = t.logs.reduce((a, l) => a + (l.c || 0), 0); t.xp = t.logs.reduce((a, l) => a + (l.xp || 0), 0);
  }
  return T;
}
function quests(D) {
  const T = dailyTasks(D), pend = T.flatMap(t => t.pend), pc = pend.reduce((a, l) => a + (l.c || 0), 0);
  // 拆成兩區：每日任務（清單、六件事、番茄鐘）和習慣養成（每天打卡＋本期目標）
  const { daily, done } = questCount(T);
  const base = T.filter(t => !t.hab), hab = T.filter(t => t.hab);
  const row = t => {
    const st = t.pend.length ? 'pend' : t.full ? 'got' : 'todo';
    // 按鈕一直都在，完成了才能按；金幣和經驗值寫在同一行
    const sum = k => t.pend.reduce((a, l) => a + (l[k] || 0), 0);
    const [c, xp] = st === 'pend' ? [sum('c'), sum('xp')] : st === 'got' ? [t.c, t.xp] : [t.est, t.ex];
    const amt = `+${c}${COIN}<small>+${xp} XP</small>`;
    const right = st === 'pend' ? `<button data-act="claim" data-v="${t.id}">領取 ${amt}</button>`
      : st === 'got' ? '<span class="qend">已完成</span>' : `<span class="qamt">${amt}</span>`;
    const sub = [st === 'todo' && t.how ? esc(t.how) : '', t.of && !t.full ? `<span class="qbar"><i style="width:${t.n / t.of * 100}%"></i></span>${t.n}/${t.of}` : ''].filter(Boolean).join('・');
    return `<div class="qc ${st}"><i class="qbox"></i>
      <div class="sp" ${st === 'todo' ? `data-act="goto" data-v="${t.go}"` : ''}><div class="qn">${esc(t.name)}</div>${sub ? `<small class="qhow">${sub}</small>` : ''}</div>
      ${right}</div>`;
  };
  const hd = hab.filter(t => t.full).length;
  return `<section class="px">${sh('每日任務', 'DAILY', `<span class="qcnt">${done}/${daily.length}</span>${pend.length ? `<button class="pri qall" data-act="claim" data-v="all">全部領取 +${pc}${COIN}</button>` : ''}`)}
      <div class="bar c qtop"><i style="width:${done / daily.length * 100}%"></i></div>${base.map(row).join('')}</section>
    ${hab.length ? `<section class="px">${sh('習慣養成', 'HABITS', `<span class="qcnt">${hd}/${hab.length}</span>`)}${hab.map(row).join('')}</section>` : ''}`;
}

// 首頁最上面一條：今天完成幾項、下一步做什麼（點了直接跳過去）、有幾份獎勵待領
// 每日任務完成幾項：只算「每日任務」那一區，任務頁和首頁共用
function questCount(T) { const daily = T.filter(t => !t.hab && t.id !== 'misc' && t.id !== 'login'); return { daily, done: daily.filter(t => t.full).length }; }
function nextStep(D, P) {
  const all = dailyTasks(D), { daily, done } = questCount(all), T = all.filter(t => !t.week && t.id !== 'login');
  // 下一步：照順序找還沒完成的
  const nx = T.find(t => !t.full);
  let label = '每日任務都完成了！';
  if (nx) {
    const i = P.findIndex(x => x.text.trim() && !x.done);
    label = nx.id === 'rows' ? (i < 0 ? nx.name : P[i].text.trim() ? `打勾第 ${i + 1} 件「${P[i].text.trim()}」` : `在六件事寫下第 ${i + 1} 件要做的事`)
      : nx.nx || nx.name;
  }
  return `<section class="px nextbar"><div class="row">
      <div class="sp" ${nx ? `data-act="goto" data-v="${nx.go}"` : ''}><small class="dim">每日任務 ${done}/${daily.length}${nx ? '・下一步' : ''}</small><div class="nx">${esc(label)}${nx ? ' ›' : ''}</div></div></div>
    <div class="bar c"><i style="width:${done / daily.length * 100}%"></i></div></section>`;
}
// 昨天有寫、沒打勾、而且還不在今天清單 P 裡的事（去掉重複）
function carryLeft(P) {
  const Y = S.plans[addDays(dayKey(), -1)] || [], have = new Set(P.map(x => x.text.trim()));
  return [...new Set(Y.filter(x => !x.done).map(x => x.text.trim()).filter(t => t && !have.has(t)))];
}
function today(D) {
  const st = streaks(D), td = dayKey(), d = viewDay(), P = getPlan(d);
  const claimed = D.claimed.has('plan:' + d);
  const chips = activeHabits().map(h => {
    const s = st[h.id], badge = s.n ? `<span class="streak">${s.n}<small>${h.weeks ? (h.weeks === 1 ? '週' : '次') : '天'}</small></span>` : '';
    let on, sub;
    if (h.weeks) {
      const p = periodKey(td, h.weeks), cnt = perCount(D, h, p);
      on = periodDone(D, h, p); sub = `${periodWord(h)} ${cnt}/${h.target} ${countWord(h)}`; if (!on && periodLeave(h, p)) sub += '・已請假';
    } else {
      on = dayDone(D, td, h.id); sub = on ? '今天 ✓' : onLeave(h.id, td) ? '今天已請假' : '今天還沒';
    }
    return `<button class="hab ${on ? 'on' : ''} ${!on && leaveHere(h, td) ? 'leave' : ''}" data-act="habtap" data-v="${esc(h.id)}">
      <div class="row"><span class="hn">${esc(h.n)}</span><span class="sp"></span>${badge}</div>
      <div class="hs">${esc(sub)}</div></button>`;
  }).join('');
  // 昨天（上一期）漏了：提示請假／保護卡或連勝中斷；做完或按「知道了」後，當天不再提醒。
  const yd = addDays(td, -1), cards = freezeLeft(D);
  const risky = S.riskSeen === td ? [] : activeHabits().map(h => {
    const p = h.weeks ? addDays(periodKey(td, h.weeks), -7 * h.weeks) : yd;
    if(!habitHistoryReady()||(h.weeks?periodDone(D,h,p):dayDone(D,p,h.id)))return '';
    if (h.weeks ? perCount(D, h, periodKey(td, h.weeks)) : dayDone(D, td, h.id)) return '';
    const v = autoLeaveOf(h, p), when = h.weeks ? (h.weeks === 1 ? '上週' : '上兩週') : '昨天';
    if (v) return `<div class="mini riskrow">${when}漏了「${esc(h.n)}」，自動用掉 1 ${v === 'f' ? `張連勝保護卡（還剩 ${cards} 張）` : `${h.weeks ? '次' : '天'}假（本月還剩 ${leaveLeft(h.id, td)} ${h.weeks ? '次' : '天'}）`}，連勝保住了。</div>`;
    if (!h.weeks && yd >= S.strictFrom && !dayDone(D, yd, h.id) && !onLeave(h.id, yd) && habitChain(D, h, addDays(yd, -1)).n)
      return `<div class="warn">昨天漏了「${esc(h.n)}」，剩下的假和保護卡不夠補，連勝從今天重新開始。</div>`;
    return '';
  }).filter(Boolean);
  const hint = UI.pday < 0 ? '補登昨天：只算完成，沒有獎勵'
    : UI.pday > 0 ? `先寫好明天的（至少 ${CONFIG.rewardRows} 件），一樣算「寫好清單」`
    // 今天的提示只在剛開始用的前幾天出現（以前寫過清單的天數還不到 CONFIG.sixTipDays），之後只留日期
    : Object.keys(S.plans).filter(x => x < dayKey() && S.plans[x].some(it => it.text.trim())).length < CONFIG.sixTipDays
      ? `每天任意完成 ${CONFIG.rewardRows} 件有獎勵・按住編號上下拖曳排順序` : '';
  const favs = S.favs || [];
  // 常用：點一下填進第一個空格，不用每天重打
  const favBar = favs.length ? `<div class="favs"><small class="dim">常用</small>${favs.map((t, i) => `<span class="fav"><button class="ghost" data-act="usefav" data-v="${i}">${esc(t)}</button><button class="ghost x" data-act="delfav" data-v="${i}" title="從常用移除">×</button></span>`).join('')}</div>` : '';
  // 昨天沒做完的：在今天點一下帶過來（一件一件，或全部帶入），已經在今天清單裡的不再列出；今天寫滿了就不顯示
  const left = UI.pday === 0 ? carryLeft(P) : [];
  const carryBar = left.length && P.some(x => !x.text.trim()) ? `<div class="favs carry"><small class="dim">昨天沒做完</small>${left.map((t, i) => `<span class="fav"><button class="ghost" data-act="carry" data-v="${i}" title="帶到今天">＋ ${esc(t)}</button></span>`).join('')}${left.length > 1 ? '<button class="ghost carryall" data-act="carryall">全部帶入</button>' : ''}</div>` : '';
  const last = P.reduce((a, it, i) => it.text.trim() ? i : a, -1), shown = Math.min(P.length, Math.max(CONFIG.rewardRows, last + 1, UI.showRows || 0));
  UI.shownRows = shown;
  const introTarget = S.introNextTask && UI.pday === 0 ? P.findIndex(it => it.text.trim() && !it.done) : -1;
  const rows = P.slice(0, shown).map((it, i) => {
    const starred = it.text.trim() && favs.includes(it.text.trim());
    return `<div class="prow ${it.done ? 'done' : ''} ${i === introTarget ? 'intro-target' : ''}">
      <input type="checkbox" data-act="pdone" data-v="${i}" aria-label="完成第 ${i + 1} 件" ${it.done ? 'checked' : ''} ${UI.pday > 0 ? 'disabled title="明天才能打勾"' : ''}>
      <button class="ghost no ${UI.swap === i ? 'sel' : ''}" data-act="swap" data-v="${i}" title="按住拖曳排序，或點兩個編號交換">${i + 1}</button>
      <textarea class="ptext" rows="1" title="${esc(it.text)}" data-pf="text" data-i="${i}" aria-label="第 ${i + 1} 件事" maxlength="200" placeholder="${i === 0 ? '今天最重要的事' : ''}">${esc(it.text)}</textarea>
      <button class="ghost star" data-act="fav" data-v="${i}" title="${starred ? '從常用移除' : '存成常用'}">${starred ? '★' : '☆'}</button>
      ${UI.pday >= 0 ? `<button class="ghost pdel" data-act="prowdel" data-v="${i}" title="刪掉這件">✕</button>` : '<span class="pdel"></span>'}</div>`;
  }).join('');
  const T = S.timer && S.timer.segs ? S.timer : null, seg = T && T.segs[T.si], pm = pomoMin();
  const PRESETS = [25, 45, 60, 90], custom = UI.pomoCustom || !PRESETS.includes(pm);
  const todayPomo = S.logs.filter(l => l.k === 'pomo' && l.d === td).length;
  const timer = T ? ''
    : `<section class="px" id="pomo">${sh('番茄鐘', 'FOCUS', `<small class="dim">今天 ${todayPomo} 段</small>`)}
      <div class="mini">工作階段總時長（含休息）；每天第一段滿 25 分鐘的專注可領獎勵。</div><div class="pomo-set"><div class="presets">${PRESETS.map(m => `<button class="${pm === m && !custom ? 'sel' : ''}" data-act="pomoset" data-v="${m}">${m} 分</button>`).join('')}
          <button class="${custom ? 'sel' : ''}" data-act="pomocustom">${custom ? `${pm} 分` : '自訂'}</button></div>
        <div class="pomo-go">${custom ? `<input type="number" id="pomoMin" min="5" max="120" step="5" value="${pm}" title="總長度（分鐘）"><span class="dim">分</span>` : ''}
        <button data-act="start">開始專注</button></div></div>
      <div class="segs" id="pomoPlan">${segLine(null, sessionPlan(pm))}</div>
</section>`;
  const habits = UI.habEdit ? habitEditor() : `<section class="px" id="habits">${sh('習慣', 'HABITS', '<button class="ghost" data-act="habedit">編輯</button>')}
      <div class="habits">${chips || '<button class="wide" data-act="habedit">新增第一個習慣</button>'}</div>
      ${risky.length ? `<div class="risk-notice" role="status">${risky.join('')}<button class="ghost" data-act="riskdismiss">知道了</button></div>` : ''}</section>`;
  return `${UI.pday === 0 ? autoNoticeCard() + tutorialResumeCard() + (S.introPending ? '' : nextStep(D, P)) + backupNudge() : ''}${habits}
    <section class="px" id="six">${sh('最重要的六件事', 'TODAY', `<span class="seg-switch">${[[-1, '昨天'], [0, '今天'], [1, '明天']].map(([o, n]) => `<button class="${UI.pday === o ? 'sel' : ''}" data-act="pday" data-v="${o}">${n}</button>`).join('')}</span>`)}
      <div class="mini" style="margin:-2px 0 4px">${UI.pday < 0 ? '昨天 ' : UI.pday > 0 ? '明天 ' : '今天 '}${d.slice(5).replace('-', '/')}${hint ? '・' + hint : ''}</div>
      ${UI.pday >= 0 && !S.tipSix ? `<div class="tip row"><span class="sp">小技巧：按住編號拖曳可以排順序，點 ☆ 存成常用。</span><button class="ghost" data-act="tipsix">知道了</button></div>` : ''}
      ${UI.pday === 0 ? `<div class="mini">已完成 ${Math.min(filled(P).filter(it => it.done).length, CONFIG.rewardRows)}/${CONFIG.rewardRows} 件・任意完成 ${CONFIG.rewardRows} 件有加碼</div>` : ''}
      ${introTarget >= 0 ? '<p class="mini intro-task-hint">完成這件事後，回來打勾領獎勵。</p>' : ''}${UI.pday >= 0 ? carryBar + favBar : ''}${rows}${UI.planUndo && UI.planUndo.d === d ? '<button class="ghost" data-act="planundo">復原剛才刪除的事項</button>' : ''}
      ${shown < P.length && UI.pday >= 0 ? `<button class="ghost addrow" data-act="addrow">＋ 再加一件</button>` : ''}
      ${UI.pday < 0 || claimed ? '' : '<div class="row" style="margin-top:8px"><button class="pri" data-act="plansave">寫好了</button></div>'}</section>
    ${timer}`;
}

const segLine = (T, segs) => segs.map((x, i) => `<span class="${T && i < T.si ? 'past' : T && i === T.si ? 'now' : ''}">${x.m === 'break' ? '休息' : '專注'} ${x.min}</span>`).join('<span>›</span>');
// 專注中：蓋住整個畫面，只剩計時器和「結束」，專心做事，不能跑去玩遊戲
function renderFocus() {
  let el = document.getElementById('focus');
  if (!el) { el = document.createElement('div'); el.id = 'focus'; document.body.appendChild(el); }
  const T = S.timer && S.timer.segs ? S.timer : null;
  el.classList.toggle('hidden', !T); document.body.classList.toggle('focusing', !!T);
  if (!T) { el.innerHTML = ''; return; }
  const seg = T.segs[T.si], br = seg.m === 'break';
  el.innerHTML = `<div class="fbox">
    <div class="label">${br ? '休息' : '專注'}・${T.si + 1}/${T.segs.length}</div>
    <div class="fsprite">${stageImg(CR.clown, 2, 6)}</div>
    <div>${br ? '休息一下，站起來動一動' : '專注中，先把手機放下'}</div>
    <div class="clock" id="tclock">--:--</div><div class="bar c"><i id="tbar" style="width:0"></i></div>
    <div class="segs">${segLine(T, T.segs)}</div>
    <div class="row" style="justify-content:center;margin-top:14px">${br ? '<button class="pri" data-act="skipbreak">跳過休息</button>' : ''}<button class="fend" data-act="cancel">結束</button></div></div>`;
}

/* ========= 第一次打開的引導 ========= */
// 三步新手導覽：選習慣 → 第一件事 → 餵魚；Google 登入只供接續舊紀錄。
const onbCustomCount = () => customCount() + ONB_HABITS.filter(h => h.kind === 'custom' && (UI.onbSel || {})[h.id] && !habit(h.id)).length + ((UI.onbName || '').trim() ? 1 : 0);
const onbLabel = () => '下一步：建立第一件事';
function renderOnbButton() { const b = document.querySelector('#onbbox [data-act=onbdone]'); if (b) b.textContent = onbLabel(); }   // 打字時只換按鈕上的字，不重畫（輸入框會失去焦點）
function renderOnb() {
  let el = document.getElementById('onb');
  const firstTask = S.onb && S.introPending && !window.__noOnb;
  if (!needOnb() && !firstTask) { if (el) el.classList.add('hidden'); if (GAME_READY) startGame(); return; }   // 引導做完（或雲端換成做過引導的紀錄）：開始遊戲
  if (!el) { el = document.createElement('div'); el.id = 'onb'; el.className = 'ov'; el.innerHTML = '<div class="px modal" id="onbbox"></div>'; document.body.appendChild(el); }
  el.classList.remove('hidden');
  const step = UI.onbStep || 1, sel = UI.onbSel || {};
  let html;
  if (firstTask) html = introTasks();
  else if (step === 1) {
    if (UI.onbReturning) cloudWarm();
    html = `<h2>歡迎來到習慣深潛</h2><p>每天完成一點事，收集海洋生物。</p>
      ${UI.onbReturning ? `<div class="mini">登入後接續你的雲端紀錄。</div>${IN_APP ? '<div class="warn">App 內建瀏覽器無法登入，請用 Chrome 或 Safari 開啟。</div>' : `${loginPrivacyNotice()}<button class="gbtn" data-act="login">${GOOGLE_G}${CLOUD.armed ? '再按一次，選擇 Google 帳戶' : '用 Google 帳戶登入'}</button>`}${CLOUD.error ? `<div class="warn">${esc(CLOUD.error)}</div>` : ''}<button class="ghost wide" data-act="onbback">返回</button>` : `<ol class="welcome-route"><li>選擇想養成的習慣</li><li>寫下第一件重要的事</li><li>認識小丑魚，試著餵食</li></ol><button class="pri wide" data-act="onbstart">開始新手導覽</button><div class="mini">不需註冊，紀錄先存在此瀏覽器。</div><div class="row intro-links">${FIREBASE_CONFIG ? '<button class="ghost" data-act="onbreturn">已有紀錄？登入接續</button>' : ''}</div>`}`;
  } else {
    html =`${tutorialProgress(1)}<h2>先選擇想養成的習慣</h2>
      ${CLOUD.user ? `<div class="mini" style="margin:0 0 6px">已綁定 ${esc(CLOUD.user.email || '')}</div>` : ''}
      <div class="onbgrid">${ONB_HABITS.map(h => `<button class="onbopt ${sel[h.id] ? 'sel' : ''}" data-act="onbpick" data-v="${h.id}" aria-pressed="${!!sel[h.id]}"><b>${esc(h.n)}</b><small>${esc(h.desc)}</small></button>`).join('')}</div>
      <div class="row onbcustom"><input class="sp" data-onb="name" maxlength="20" placeholder="自訂，例如：喝水" aria-label="自訂習慣名稱" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(UI.onbName || '')}"></div>
      <button class="pri wide" data-act="onbdone">${onbLabel()}</button>`;
  }
  const box = document.getElementById('onbbox');
  if (box.dataset.h !== html) { box.innerHTML = html; box.dataset.h = html; }   // 內容沒變就不重畫，免得打字到一半失去焦點
}
function finishOnb() {
  const sel = UI.onbSel || {}, name = (UI.onbName || '').trim().slice(0, 20);
  if (onbCustomCount() > CONFIG.maxCustom) { toast(`自訂型的習慣最多 ${CONFIG.maxCustom} 個，少選一個吧`); return false; }
  const out = [], mk = o => { const old = S.habits.find(h => h.id === o.id); return old ? { ...old, off: false } : { id: o.id, e: o.e, n: o.n, kind: o.kind, weeks: o.weeks, target: o.target, ...(o.unit ? { unit: o.unit } : {}) }; };
  for (const o of ONB_HABITS) {
    if (sel[o.id]) out.push(mk(o));
    else if (o.kind === 'exercise') { const old = S.habits.find(h => h.id === o.id); if (old) out.push({ ...old, off: true }); }   // 運動沒選也留著（編輯畫面可以加回）；沒選的其他習慣直接不放進來
  }
  const mine = S.habits.filter(h => !ONB_HABITS.some(o => o.id === h.id));   // 引導以外、舊存檔裡自己加的習慣原樣保留
  if (name) mine.push({ id: 'h' + rid(), e: '⭐', n: name, kind: 'custom', weeks: 0, target: 1 });
  S.habits = [...out, ...mine];
  S.onb = true; S.introPending = !derive().claimed.has('welcome'); Object.assign(UI, { onbStep: 0, onbSel: null, onbName: '' });
  save(); render();
  return true;
}

/* ========= 習慣打卡面板 ========= */
// 每種運動要記的欄位不一樣：潛水記深度和潛點、登山記爬升；跑步、游泳會算配速。[欄位, 名稱, 單位, 間隔]
const EX_FIELDS = {
  '其他運動': [['min', '時間', '分鐘', 1]],
  '走路': [['min', '時間', '分鐘', 1], ['dist', '距離', 'km', .1]],
  '跑步': [['min', '時間', '分鐘', 1], ['dist', '距離', 'km', .1]],
  '騎車': [['min', '時間', '分鐘', 1], ['dist', '距離', 'km', .1]],
  '重訓': [['min', '時間', '分鐘', 1]],
  '伸展／瑜伽': [['min', '時間', '分鐘', 1]],
  '游泳': [['min', '時間', '分鐘', 1], ['m', '距離', '公尺', 50]],
  '羽球': [['min', '時間', '分鐘', 1]],
};
const EX_LIMITS = { min: 1440, dist: 1000, m: 100000 };
function exerciseDraft() {
  const sheet = UI.sheet;
  if (!sheet || !sheet.id || habit(sheet.id)?.kind !== 'exercise') return null;
  if (sheet.exerciseState !== S) {
    sheet.exerciseDrafts = sheet.exerciseDrafts || {}; sheet.exerciseState = S;
  }
  const date = sheetDay();
  return sheet.exerciseDrafts[date] || (sheet.exerciseDrafts[date] = { type: ETAGS[0], min: '', note: '', specific: {} });
}
function stashExerciseDraft() {
  const draft = exerciseDraft(); if (!draft) return;
  for (const key of ['min', 'note']) {
    const input = document.getElementById('ex_' + key); if (input) draft[key] = input.value;
  }
  const values = draft.specific[draft.type] || (draft.specific[draft.type] = {});
  for (const [key] of EX_FIELDS[draft.type] || []) {
    const input = document.getElementById('ex_' + key); if (key !== 'min' && input) values[key] = input.value;
  }
  return true;
}
const fmtPace = sec => { const s = Math.round(sec); return `${Math.floor(s / 60)}'${pad(s % 60)}"`; };
const swimMeters = e => e.m || (e.type === '游泳' && e.dist ? e.dist * 1000 : 0);
function paceText(e) {
  if (!Number.isFinite(+e.min) || !(e.min > 0)) return '';
  if (e.type === '跑步' && Number.isFinite(+e.dist) && e.dist > 0) return `配速 ${fmtPace(e.min * 60 / e.dist)}/km`;
  if (e.type === '游泳' && Number.isFinite(+swimMeters(e)) && swimMeters(e) > 0) return `配速 ${fmtPace(e.min * 60 / (swimMeters(e) / 100))}/100m`;
  return '';
}
function exText(e) {
  const parts = [e.type];
  if (e.type === '游泳') { if (swimMeters(e)) parts.push(`${swimMeters(e)} m`); }
  else if (e.dist) parts.push(`${e.dist} km`);
  if (e.depth) parts.push(`最大 ${e.depth} m`);
  if (e.gain) parts.push(`爬升 ${e.gain} m`);
  if (e.min) parts.push(`${e.min} 分`);
  parts.push(paceText(e), e.site, e.note);
  return parts.filter(Boolean).join('・');
}
function renderSheet() {
  const ov = document.getElementById('sheetov'), el = document.getElementById('sheet');
  const dropdownReturn = UI.tankFilterOpen?.startsWith('native-') ? UI.tankFilterOpen : null;
  if (dropdownReturn) closeTankFilter();
  if (!UI.sheet) { ov.classList.add('hidden'); return; }
  ov.classList.remove('hidden');
  if (UI.sheet.creature) {   // 圖鑑放大：介紹、三種成長外觀、擁有幾隻
    const c = CR[UI.sheet.creature], R = RARITY[c.r], P = pets(c.id), seen = seenStage(c.id);
    el.style.textAlign = 'center';
    el.innerHTML = `<div class="row"><span class="rar" style="background:${R.color}">${R.name}</span><span class="sp"></span><button class="ghost" data-act="sheetclose">✕</button></div>
      ${stageImgFit(c, seen, 110, 110, 8, false, 'pop')}
      <h2>${c.name}</h2>${c.alias ? `<div class="alias">俗稱 ${c.alias}</div>` : ''}<p class="dim" style="margin:0 0 8px">${c.fact}</p>
      <div class="stages">${[1, 2, 3].map(s => `<div>${stageImgFit(c, s, 70, 70, 3, s > seen)}<small class="${s > seen ? 'dim' : ''}">${s > seen ? '？？？' : stageName(c, s)}</small></div>`).join('')}</div>
      <div class="mini">吃到 ${GROW[1]} 顆長成成體、${GROW[2]} 顆變成特殊型態</div><div class="mini">不用每天餵，牠們不會餓死，成長進度也不會倒退。</div>
      <div class="sub">${P.length ? `擁有 ${P.length}/${MAX_PETS} 隻` : derive().col[c.id] ? '都游走了，再抽到會回來。' : '還沒抽到，可以從商店的寶箱開出來。'}</div>`;
    return;
  }
  el.style.textAlign = '';
  const h = habit(UI.sheet.id); if (!h) { UI.sheet = null; renderSheet(); return; }
  const D = derive(), s = streaks(D)[h.id], day = UI.sheet.day, d = addDays(dayKey(), day), list = dayChecks(d, h.id);
  // 這一期的日期範圍，例如「本週（11/2–11/8）」
  const p0 = h.weeks && periodKey(dayKey(), h.weeks), md = mdOf;
  const goal = h.weeks ? `${h.weeks === 1 ? '每週' : '每兩週'} ${h.target} ${esc(countWord(h))}・${periodWord(h)}（${md(p0)}–${md(addDays(p0, 7 * h.weeks - 1))}）${perCount(D, h, p0)}/${h.target}` : '每天';
  let body;
  if (h.kind === 'exercise') {
    const draft = exerciseDraft(), type = ETAGS.includes(draft.type) ? draft.type : ETAGS[0];
    draft.type = type;
    body = `
      ${list.map((e, i) => `<div class="entry"><span class="sp">${esc(exText(e) || '運動')}</span><button class="ghost" data-act="chkdel" data-v="${i}" data-entry="${esc(JSON.stringify(e))}">✕</button></div>`).join('')}
      <div class="form">
        <div class="ex-type"><span>運動類型</span><select id="exType" aria-label="運動類型">${ETAGS.map(t => `<option ${t === type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        ${EX_FIELDS[type].map(([k, label, unit]) => `<label class="ex-field${EX_FIELDS[type].length === 1 ? ' full' : ''}"><span>${label}（${unit}）<small>選填</small></span><input id="ex_${k}" type="text" inputmode="decimal" maxlength="12" aria-label="${label}（${unit}）" aria-describedby="exError" value="${esc(k === 'min' ? draft.min : draft.specific[type]?.[k] || '')}" placeholder="例如：${k === 'dist' ? '3' : k === 'm' ? '500' : '30'}"></label>`).join('')}
        <span class="dim" id="exPace" style="align-self:center">${paceText({type,min:+draft.min,dist:+draft.specific[type]?.dist,m:+draft.specific[type]?.m})}</span>
        <label class="ex-field full"><span>備註<small>選填</small></span><input id="ex_note" maxlength="200" value="${esc(draft.note)}" placeholder="例如：公園健走、上肢訓練"></label>
      </div><div id="exError" class="warn" role="alert"></div><div class="mini">留空也能記錄完成；同一天多次運動只算一天。</div><button class="pri wide" data-act="exadd">記錄運動</button>`;
  } else body = list.length
      ? `<button class="wide" data-act="chk">✓ 已完成，點一下取消</button>`
      : `<button class="pri wide" data-act="chk">完成打卡</button>`;
  // 請假：每天型是「今天／昨天請假」（每月 2 天），每週型是「本週請假」整期（每月 1 次）；已經完成就不用請
  if (!(h.weeks ? periodDone(D, h, periodKey(d, h.weeks)) : list.length)) {
    const left = leaveLeft(h.id, d), unit = h.weeks ? '次' : '天';
    const who = h.weeks ? (periodKey(d, h.weeks) === p0 ? periodWord(h) : h.weeks === 1 ? '上週' : '上兩週') : day < 0 ? '昨天' : '今天';
    const complete=h.weeks?periodDone(D,h,periodKey(d,h.weeks)):dayDone(D,d,h.id);
    const auto = !habitHistoryReady()||complete?'':autoLeaveOf(h, h.weeks ? periodKey(d, h.weeks) : d);
    body += auto ? `<div class="mini" style="margin-top:8px">${who}漏了，自動用掉 1 ${auto === 'f' ? '張連勝保護卡' : unit + '假'}保住連勝；補打卡就會退回。</div>`
      : leaveHere(h, d) ? `<button class="wide" data-act="leave">${who}已請假，點一下取消</button>`
      : `<button class="wide" data-act="leave" ${left ? '' : 'disabled'}>${who}請假（本月還剩 ${left} ${unit}）</button>`;
  }
  el.innerHTML = `<div class="row"><b style="font-size:18px">${esc(h.n)}</b><span class="sp"></span><button class="ghost" data-act="sheetclose">✕</button></div>
    <div class="mini">${goal}${s.n ? `・連續 ${s.n} ${h.weeks ? (h.weeks === 1 ? '週' : '次') : '天'}` : ''}</div>
    <div class="row" style="margin-top:10px"><span class="seg-switch">${[[0, '今天'], [-1, '昨天']].map(([o, n]) => `<button class="${day === o ? 'sel' : ''}" data-act="shday" data-v="${o}">${n}</button>`).join('')}</span>
      <small class="dim">${day < 0 ? '補登只算連勝，沒有獎勵' : ''}</small></div>
    ${body}`;
  enhanceDropdowns(el);
  if (dropdownReturn) el.querySelector(`[data-tank-filter="${dropdownReturn}"]`)?.focus();
}

/* ========= 其他頁面 ========= */
// input=true 時多一個輸入框，按確定回傳輸入的文字，按取消回傳 false
function ask(msg, yes = '確定', no = '取消', input = false) {
  const inp = document.getElementById('askin');
  document.getElementById('askmsg').textContent = msg;
  document.getElementById('askyes').textContent = yes;
  document.getElementById('askno').textContent = no;
  inp.classList.toggle('hidden', !input); inp.value = '';
  document.getElementById('askov').classList.remove('hidden');
  if (input) inp.focus();
  return new Promise(res => { ask.res = v => { document.getElementById('askov').classList.add('hidden'); ask.res = null; res(v && input ? inp.value.trim() : v); }; });
}

/* ========= 生物個體與成長 ========= */
// 每一隻生物＝一筆抽到牠的紀錄（log.drop）；放生的記在 S.released。每種最多養 MAX_PETS 隻
const MAX_PETS = 5;
const GROW = [0, 10, 30];                                  // 吃到幾顆：幼體 → 成體 → 特殊型態
const fedOf = key => (S.fed && S.fed[key]) || 0;
const stageOf = n => GROW.filter(t => n >= t).length;
function growthText(fed) {
  if (fed >= GROW[2]) return '成長完成';
  const next = fed < GROW[1] ? GROW[1] : GROW[2];
  return `已吃 ${fed} 顆・再 ${next - fed} 顆${next === GROW[1] ? '長大' : '變特殊型態'}`;
}
const TANK_LIMIT = 12;
const tankOwned = () => S.logs.filter(l => CR[l.drop] && !(S.released && S.released[l.id]));
const tankResidents = () => tankOwned().filter(l => !(S.outTank && S.outTank[l.id])).slice(0, TANK_LIMIT);
const inTank = id => tankResidents().some(l => l.id === id);
function setTankSelection(ids) {
  const owned = tankOwned(), valid = new Set(owned.map(l => l.id)), selected = new Set(ids);
  if (selected.size > TANK_LIMIT || [...selected].some(id => !valid.has(id))) return false;
  // 個體 id 可能來自匯入；無原型字典避免 __proto__ 等名稱改變物件原型。
  const out = Object.assign(Object.create(null), S.outTank || {});
  for (const l of owned) { if (selected.has(l.id)) delete out[l.id]; else out[l.id] = true; }
  S.outTank = out;
  return true;
}
function beginTankSelection(preserveFilters = false) {
  if (!preserveFilters) UI.tankFilters = { location: '', growth: '', species: '' };
  UI.tankEdit = true; UI.tankDraft = tankResidents().map(l => l.id); UI.tankDraftState = S;
  UI.tankDraftNotice = ''; UI.nameEdit = null;
}
function tankSelectionDraft() {
  if (!UI.tankDraft || UI.tankDraftState !== S) {
    const changed = !!UI.tankDraft;
    beginTankSelection(true);
    if (changed) UI.tankDraftNotice = '資料已更新，展示選擇已重新載入，請確認後再完成。';
  }
  const owned = new Set(tankOwned().map(l => l.id));
  UI.tankDraft = [...new Set(UI.tankDraft)].filter(id => owned.has(id)).slice(0, TANK_LIMIT);
  return UI.tankDraft;
}
function closeTankSelection() {
  UI.tankEdit = false; UI.tankDraft = null; UI.tankDraftState = null; UI.nameEdit = null;
}
function releaseTankPet(id) {
  const l = tankOwned().find(p => p.id === id); if (!l) return false;
  const residents = tankResidents().map(p => p.id).filter(key => key !== id);
  S.seen = S.seen || {}; S.seen[l.drop] = seenStage(l.drop);
  S.released = S.released || {}; S.released[id] = true;
  if (S.names) delete S.names[id];
  setTankSelection(residents);
  if (UI.tankDraftState === S && UI.tankDraft) UI.tankDraft = UI.tankDraft.filter(key => key !== id);
  return true;
}
// 幫個體取的名字：存在 S.names（key 是個體 id），沒取名字就是空字串
const PET_NAME_MAX = 10;
const petName = id => { const n = S.names && typeof S.names === 'object' ? S.names[id] : ''; return typeof n === 'string' ? Array.from(n.trim()).slice(0, PET_NAME_MAX).join('') : ''; };
function setPetName(id, v) {
  if (!S.logs.some(l => l.id === id && l.drop)) return;
  if (!S.names || typeof S.names !== 'object') S.names = {};
  v = Array.from(String(v).trim()).slice(0, PET_NAME_MAX).join('');
  if (v) S.names[id] = v; else delete S.names[id];
  save();
}
function pets(sp) {
  return S.logs.filter(l => l.drop === sp && !(S.released && S.released[l.id])).map(l => ({ id: l.id, fed: fedOf(l.id) }));
}
// 圖鑑裡解鎖到第幾種外觀：看過的最高型態（放生了也算看過）
const seenStage = sp => Math.max(1, (S.seen && S.seen[sp]) || 1, ...pets(sp).map(p => stageOf(p.fed)));
// 三種外觀：幼體用各自的幼體圖（JUV）、成體是原圖、特殊型態換成各自的稀有配色（MORPH）
const stageUrl = {};
function stageImg(c, s, scale, sil = false, cls = '', box = null) {
  const logical = stageSize(c, s), dpr = Math.max(1, window.devicePixelRatio || 1);
  let width=logical.w*scale,height=logical.h*scale;
  if(box){const art=stageCanvas(c,s),fit=Math.min(scale,box.w/art.width,box.h/art.height);width=art.width*fit;height=art.height*fit;}
  if (c.id === MYTHIC_CLOWN && !sil) {
    startMythicSprites();
    return `<canvas class="sprite ${cls}" data-mythic-stage="${s}" width="${logical.w}" height="${logical.h}" style="object-fit:contain;width:${width}px;height:${height}px" role="img" aria-label="${c.name}・${stageName(c, s)}"></canvas>`;
  }
  const source = stageThumbnail(c, s, Math.max(1,Math.floor(width*dpr)), Math.max(1,Math.floor(height*dpr)));
  const key = c.id + s + sil + ':' + source.width + 'x' + source.height;
  if (!stageUrl[key]) {
    const src = source, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
    const x = cv.getContext('2d'); x.drawImage(src, 0, 0);
    if (sil) { x.globalCompositeOperation = 'source-in'; x.fillStyle = '#1b3a60'; x.fillRect(0, 0, cv.width, cv.height); }
    stageUrl[key] = { src: cv.toDataURL(), w: stageSize(c, s).w, h: stageSize(c, s).h };
  }
  const u = stageUrl[key];
  return `<img class="sprite ${cls}" style="object-fit:contain${box?`;width:${width}px;height:${height}px`:''}" src="${u.src}" width="${width}" height="${height}" alt="">`;
}
const stageImgFit=(c,s,w,h,scale=3,sil=false,cls='')=>stageImg(c,s,scale,sil,cls,{w,h});

function seaPageHeader(title, meta, actions) {
  return `<div class="sh sea-page-head"><div class="sea-page-title"><b>${title}</b>${meta}</div><div class="sea-page-actions">${actions}</div></div>`;
}
function dex(D) {
  return `<section class="px sea-collection">${seaPageHeader('水下生物圖鑑', `<div class="sea-page-meta">${Object.keys(D.col).length} / ${CREATURES.length} 種</div>`, '<button class="ghost" data-act="tankview" data-v="">返回大海</button>')}
    ${RARITY.map((R, r) => `<div class="grp row"><span class="rar" style="background:${R.color}">${R.name}</span></div>
      <div class="dex">${CREATURES.filter(c => c.r === r).map(c => D.col[c.id]
        ? `<div class="cell" style="--rc:${R.color}" data-act="fact" data-v="${c.id}"><div class="dex-art">${stageImgFit(c, seenStage(c.id), 100, 64, 5)}</div><div class="nm">${c.name}</div><small>${pets(c.id).length} 隻</small></div>`
        : `<div class="cell no"><div class="dex-art">${stageImgFit(c, 2, 100, 64, 5, true)}</div><div class="nm dim">？？？</div><small>&nbsp;</small></div>`).join('')}</div>`).join('')}</section>`;
}

/* ========= 水族箱小遊戲 ========= */
// 你養的生物會在這裡游；點水面撒飼料，吃到的那一隻會長大
// 每種生物的體型（相對大小）與游速，照真實生物的感覺；第三個值＝在海底爬
const TANK_SPECIES = {
  clown: [1, .45], damsel: [.9, .6], butterfly: [1, .4], star: [1, .05, 1], hermit: [1, .18, 1], urchin: [1, .04, 1],
  turtle: [1.2, .2], octopus: [1.3, .25], nudi: [.9, .07, 1], lion: [1.3, .2], puffer: [1.1, .25], cuttle: [1, .35],
  seahorse: [1, .1], shark: [1.6, .7], moray: [1, 0, 1], jelly: [1.3, .08], manta: [1.7, .35], mola: [1.8, .15],
  dolphin: [1.2, .9], whaleshark: [2.6, .2], 'mythic-clown': [1, .45],
};
const SWIM = .5;   // 游動速度倍率（水族箱每格 3 像素，原本的速度看起來太快）
const FOOD_RANGE = { notice: 1 / 3, abandon: 1 / 2, groundGap: 3 };
function findFishFood(f, foods, width, floor, tutorialId = null) {
  if (f.c?.id === 'moray') {
    if (!f.garden || f.garden.visible < .85) return f.foodTarget = null;
    const head=f.garden.head,range=Math.min(10,width*FOOD_RANGE.notice);
    const reachable=p=>Math.hypot(p.x-head.x,p.y-head.y)<=range;
    if(f.foodTarget&&foods.includes(f.foodTarget)&&reachable(f.foodTarget))return f.foodTarget;
    return f.foodTarget=foods.filter(reachable).sort((a,b)=>Math.hypot(a.x-head.x,a.y-head.y)-Math.hypot(b.x-head.x,b.y-head.y))[0]||null;
  }
  const distance = p => Math.hypot(p.x - (f.x + f.w / 2), p.y - (f.y + f.h / 2));
  const reachable = p => !f.ground || p.y >= floor - FOOD_RANGE.groundGap;
  const guided = tutorialId && f.key === tutorialId;
  let food = f.foodTarget;
  if (food && (!foods.includes(food) || !reachable(food) || (!guided && distance(food) > width * FOOD_RANGE.abandon))) food = null;
  if (!food) {
    let best = guided ? Infinity : width * FOOD_RANGE.notice;
    for (const p of foods) { const d = distance(p); if (reachable(p) && d <= best) { best = d; food = p; } }
  }
  f.foodTarget = food || null;
  return f.foodTarget;
}
const STAGE_SCALE = [1, 1, 1.1];   // 幼體圖本身就比較小
const FEED = { free: 10, pack: 10, price: 30 };           // 每天免費 10 顆；商店 30 金幣買 10 顆
// 水族箱設定：哪幾隻放進去記在 S.outTank
const freeLeft = () => S.feedDay && S.feedDay.d === dayKey() ? Math.max(0, FEED.free - S.feedDay.used) : FEED.free;
const feedLeft = () => freeLeft() + (S.feed || 0);
// 新手提示：撒滿這麼多顆飼料以前，海中間會有一句說明（S.tossed＝總共撒過幾顆）
const FEED_TIP_UNTIL = 3, FEED_TIP = '點生物附近撒飼料，吃到一定數量會長大';
const needFeedTip = () => {
  if (S.introFeedPending) {
    const pet = S.logs.find(l => l.k === 'welcome' && l.drop === 'clown');
    return !pet || stageOf(fedOf(pet.id)) < 2;
  }
  return (S.tossed || 0) < FEED_TIP_UNTIL;
};
function introFeedProgressText() {
  const pet = S.logs.find(l => l.k === 'welcome' && l.drop === 'clown');
  return `已吃到 ${Math.min(GROW[1], pet ? fedOf(pet.id) : 0)}／${GROW[1]} 顆`;
}
function feedTipHTML() {
  return S.introFeedPending ? `點水裡撒飼料，讓小丑魚長大<br><b id="introFeedProgress">${introFeedProgressText()}</b>` : FEED_TIP;
}
function updateFeedTipProgress() {
  const progress = document.getElementById('introFeedProgress'), text = introFeedProgressText();
  if (progress && progress.textContent !== text) progress.textContent = text;
}
function useFeed() {
  if (freeLeft() > 0) { if (!S.feedDay || S.feedDay.d !== dayKey()) S.feedDay = { d: dayKey(), used: 0 }; S.feedDay.used++; }
  else if ((S.feed || 0) > 0) S.feed--;
  else return false;
  S.tossed = (S.tossed || 0) + 1;
  save(); return true;
}
const TANK = { raf: 0 };
// 自由游動：每隻各自隨機挑一個目的地（左右上下都有可能）、用這一趟的速度游過去，到了偶爾停一下再挑下一個
function wander(f, dt, W, floorY) {
  const top = 2, bottom = floorY - f.h + 2, cx = f.x + f.w / 2;
  if (f.tx == null || f.wt <= 0) {
    const jelly = f.c.id === 'jelly';
    f.tx = jelly ? cx + (Math.random() - .5) * 60 : f.w / 2 + Math.random() * Math.max(1, W - f.w);
    f.ty = top + Math.random() * Math.max(1, bottom - top);
    f.pace = .45 + Math.random() * .9;            // 這一趟快一點或慢一點
    f.wt = 240 + Math.random() * 480;             // 太久沒到就換目的地
  }
  f.wt -= dt;
  let tvx = 0, tvy = 0;   // 想要的速度；實際速度 mx、my 慢慢追上去，起步、轉彎、停下都有緩衝
  if (f.rest > 0) f.rest -= dt;
  else {
    const dx = f.tx - cx, dy = f.ty - f.baseY, dist = Math.hypot(dx, dy);
    if (dist < 2) { f.tx = null; if (Math.random() < .35) f.rest = 30 + Math.random() * 150; }
    else {
      const sd = Math.abs(f.vx) * f.pace * (.3 + .7 * Math.min(1, dist / 16));   // 快到了會慢下來
      tvx = dx / dist * sd; tvy = dy / dist * sd * .6;   // 上下移動比左右慢一點
    }
  }
  steer(f, tvx, tvy, dt);
}
// 速度緩動：實際速度每一格往想要的速度靠一點，位置再用實際速度推進
function steer(f, tvx, tvy, dt, vertical = true) {
  const k = 1 - Math.pow(.94, dt);
  f.mx = (f.mx || 0) + (tvx - (f.mx || 0)) * k; f.my = (f.my || 0) + (tvy - (f.my || 0)) * k;
  f.x += f.mx * dt; if (vertical) f.baseY += f.my * dt;
  // 魚頭朝實際游的方向（不是朝目的地），掉頭時不會倒著滑
  if (vertical && Math.abs(f.mx) > Math.abs(f.vx) * .15) f.vx = Math.sign(f.mx) * Math.abs(f.vx);
}
// 海底工具列的飼料：小蝦圖示＋兩個標籤，今天免費的還剩幾顆（每天 FEED.free 顆）、買的還有幾顆
function tankFeedHTML() {
  const f = freeLeft(), b = S.feed || 0;
  return `${img(SHRIMP, 2, false, 'feedic')}<span class="fpills"><span class="fpill free${f ? '' : ' out'}" title="今天免費的飼料，每天 ${FEED.free} 顆">今日免費 ${f}/${FEED.free}</span><span class="fpill paid" title="用金幣買的飼料">已購 ${b}</span></span>`;
}
const TANK_FILTER_LABELS = { location: '位置', growth: '成長', species: '物種' };
// 原生select保留資料與既有input/change事件；共用同一種錨定下拉呈現。
function enhanceDropdowns(root) {
  for (const select of root.querySelectorAll('select#exType,select[data-hf=weeks],select[data-hf=target]')) {
    if (select.closest('.native-dropdown')) continue;
    if (!select.id) select.id = `habit-${select.dataset.hf}-${select.dataset.hi}`;
    const key = `native-${select.id}`, label = select.getAttribute('aria-label') || (select.dataset.hf === 'weeks' ? '頻率' : '目標次數');
    const wrapper = document.createElement('div'); wrapper.className = 'tank-filter-control native-dropdown'; wrapper.dataset.field = select.dataset.hf || 'exercise';
    wrapper.innerHTML = `<button type="button" data-act="selectopen" data-v="${key}" data-tank-filter="${key}" aria-label="${esc(label + '：' + (select.selectedOptions[0]?.textContent || ''))}" aria-haspopup="menu" aria-expanded="false" aria-controls="${key}-menu" ${select.disabled ? 'disabled' : ''}><span class="filter-value">${esc(select.selectedOptions[0]?.textContent || '')}</span></button><div id="${key}-menu" class="filter-menu" data-filter-menu="${key}" role="menu" aria-label="${esc(label)}" hidden>${[...select.options].map(option => `<button type="button" role="menuitemradio" data-act="selectpick" data-select-id="${select.id}" data-v="${esc(option.value)}" aria-checked="${option.selected}" ${option.disabled ? 'disabled' : ''}><span class="sp">${esc(option.textContent)}</span><span class="filter-check" aria-hidden="true">${option.selected ? '✓' : ''}</span></button>`).join('')}</div>`;
    select.after(wrapper); select.hidden = true; select.dataset.dropdownKey = key; wrapper.prepend(select);
  }
}
function tankFilterOptions(key) {
  if (key === 'location') return [['', '全部位置'], ['shown', '展示中'], ['stored', '收藏中']];
  if (key === 'growth') return [['', '全部成長'], ['growing', '成長中'], ['complete', '成長完成']];
  if (key === 'species') return [['', '全部物種'], ...CREATURES.filter(c => pets(c.id).length).map(c => [c.id, c.name])];
  return [];
}

function tankEditor(D) {
  const owned = CREATURES.filter(c => pets(c.id).length), draft = new Set(tankSelectionDraft());
  const shown = new Set(tankResidents().map(l => l.id));
  return `<section class="px tank-manager">${seaPageHeader('管理生物', `<div class="tank-summary sea-page-meta" role="status" aria-live="polite">已選 ${draft.size}／${TANK_LIMIT} 隻</div>`, '<button class="ghost" data-act="tankcancel">取消</button><button class="pri" data-act="tankdone">完成</button>')}
    <p class="mini tank-draft-hint">${draft.size >= TANK_LIMIT ? '已選滿，先取消一隻再替換。' : '勾選生物，按完成儲存。'}</p>
    ${UI.tankDraftNotice ? `<div class="warn" role="status">${UI.tankDraftNotice}</div>` : ''}
    <div class="tank-filters" role="group" aria-label="篩選生物">
      ${Object.entries(TANK_FILTER_LABELS).map(([key, label]) => `<div class="tank-filter-control"><button type="button" data-tank-filter="${key}" data-act="tankfilteropen" data-v="${key}" aria-label="${label}：全部" aria-haspopup="menu" aria-expanded="false" aria-controls="tank-filter-${key}"><span class="filter-value">${label}：全部</span></button><div id="tank-filter-${key}" class="filter-menu" data-filter-menu="${key}" role="menu" aria-label="${label}" hidden>${tankFilterOptions(key).map(([value, text]) => `<button type="button" role="menuitemradio" aria-checked="false" data-act="tankfilterpick" data-key="${key}" data-v="${esc(value)}"><span class="sp">${esc(text)}</span><span class="filter-check" aria-hidden="true"></span></button>`).join('')}</div></div>`).join('')}
    </div>
    <div class="tank-filter-result"><span role="status" aria-live="polite"></span><button class="ghost" data-act="tankfilterclear" hidden>清除篩選</button></div>
    ${owned.map(c => {
      const P = pets(c.id), numbers = new Map(S.logs.filter(l => l.drop === c.id).map((l, i) => [l.id, i + 1]));
      return `<div class="tset"><div class="row"><b class="sp">${c.name}</b></div>
        ${P.map(p => `<div class="entry" data-pet="${esc(p.id)}" data-species="${c.id}" data-location="${shown.has(p.id) ? 'shown' : 'stored'}" data-growth="${p.fed < GROW[2] ? 'growing' : 'complete'}"><label class="row sp tank-choice"><input type="checkbox" data-act="intank" data-v="${esc(p.id)}" ${draft.has(p.id) ? 'checked' : ''} ${!draft.has(p.id) && draft.size >= TANK_LIMIT ? 'disabled' : ''}>
          ${stageImgFit(c, stageOf(p.fed), 54, 54, 3)}<small><b>${esc(petName(p.id) || c.name + ' ' + numbers.get(p.id) + ' 號')}</b><span class="tank-pet-meta" title="吃了 ${p.fed} 顆">${stageName(c, stageOf(p.fed))}<span class="tank-pet-status">・${shown.has(p.id) ? '海中' : '收藏'}${draft.has(p.id) !== shown.has(p.id) ? draft.has(p.id) ? ' → 海中' : ' → 收藏' : ''}</span></span><span class="tank-pet-growth">${growthText(p.fed)}</span></small></label>
          <div class="tank-pet-actions"><button class="ghost" data-act="petname" data-v="${esc(p.id)}">${petName(p.id) ? '改名' : '取名'}</button><button class="ghost" data-act="release" data-v="${esc(p.id)}">放走</button></div>
          ${UI.nameEdit === p.id ? `<div class="pname"><input data-nf="${esc(p.id)}" value="${esc(petName(p.id))}" maxlength="${PET_NAME_MAX}" placeholder="名字自動儲存" aria-label="${esc(c.name)}的名字"><button class="pri" data-act="petnamedone">完成</button></div>` : ''}</div>`).join('')}</div>`;
    }).join('') || '<div class="dim">還沒有生物，到商店買寶箱吧。</div>'}</section>`;
}
function applyTankFilters() {
  const root = document.querySelector('.tank-manager'); if (!root) return;
  const filters = UI.tankFilters || (UI.tankFilters = { location: '', growth: '', species: '' });
  for (const button of root.querySelectorAll('[data-tank-filter]')) {
    const key = button.dataset.tankFilter, options = tankFilterOptions(key);
    if (!options.some(([value]) => value === filters[key])) filters[key] = '';
    const label = `${TANK_FILTER_LABELS[key]}：${filters[key] ? options.find(([value]) => value === filters[key])[1] : '全部'}`;
    button.value = filters[key]; button.querySelector('.filter-value').textContent = label;
    button.setAttribute('aria-label', label);
    button.classList.toggle('filtered', Boolean(filters[key]));
    for (const option of root.querySelectorAll(`[data-filter-menu="${key}"] [data-act=tankfilterpick]`)) {
      const selected = option.dataset.v === filters[key];
      option.setAttribute('aria-checked', String(selected)); option.querySelector('.filter-check').textContent = selected ? '✓' : '';
    }
  }
  const rows = [...root.querySelectorAll('[data-pet]')]; let count = 0;
  for (const row of rows) {
    row.hidden = Object.entries(filters).some(([key, value]) => value && row.dataset[key] !== value);
    if (!row.hidden) count++;
  }
  for (const group of root.querySelectorAll('.tset')) group.hidden = ![...group.querySelectorAll('[data-pet]')].some(row => !row.hidden);
  root.querySelector('.tank-filters').hidden = rows.length === 0;
  const filtered = rows.length > 0 && Object.values(filters).some(Boolean), result = root.querySelector('.tank-filter-result');
  result.querySelector('button').hidden = !filtered;
  result.querySelector('[role=status]').textContent = filtered ? `顯示 ${count}／${rows.length} 隻${count === 0 ? '・沒有符合的生物' : ''}` : '';
}
function closeTankFilter(returnFocus = false) {
  const key = UI.tankFilterOpen; UI.tankFilterOpen = null; UI.tankFilterState = null;
  for (const menu of document.querySelectorAll('[data-filter-menu]')) menu.hidden = true;
  for (const button of document.querySelectorAll('[data-tank-filter]')) button.setAttribute('aria-expanded', 'false');
  if (returnFocus && key) document.querySelector(`[data-tank-filter="${key}"]`)?.focus();
}
function openTankFilter(key) {
  const same = UI.tankFilterOpen === key; closeTankFilter(); if (same) return;
  const button = document.querySelector(`[data-tank-filter="${key}"]`), menu = document.querySelector(`[data-filter-menu="${key}"]`);
  if (!button || !menu) return;
  UI.tankFilterOpen = key; UI.tankFilterState = S; button.setAttribute('aria-expanded', 'true'); menu.hidden = false;
  const rect = button.getBoundingClientRect(), nav = document.getElementById('nav');
  const boundary = button.closest('.modal')?.getBoundingClientRect();
  const bottom = Math.min(getComputedStyle(nav).position === 'fixed' ? nav.getBoundingClientRect().top : innerHeight, boundary ? boundary.bottom - 6 : innerHeight);
  const below = bottom - rect.bottom - 8, above = rect.top - (boundary ? boundary.top + 8 : 14), up = below < Math.min(240, menu.scrollHeight) && above > below;
  menu.classList.toggle('up', up); menu.style.maxHeight = `${Math.max(44, Math.min(240, up ? above : below))}px`;
  menu.querySelector('[aria-checked=true]')?.focus();
}
function refreshTankSelection() {
  const draft = new Set(tankSelectionDraft()), shown = new Set(tankResidents().map(l => l.id));
  const summary = document.querySelector('.tank-summary');
  if (summary) summary.textContent = `已選 ${draft.size}／${TANK_LIMIT} 隻`;
  const hint = document.querySelector('.tank-draft-hint');
  if (hint) hint.textContent = draft.size >= TANK_LIMIT ? '已選滿，先取消一隻再替換。' : '勾選生物，按完成儲存。';
  for (const input of document.querySelectorAll('.tank-manager [data-act=intank]')) {
    const id = input.dataset.v;
    input.checked = draft.has(id); input.disabled = !draft.has(id) && draft.size >= TANK_LIMIT;
    const status = input.closest('label').querySelector('.tank-pet-status');
    status.textContent = (shown.has(id) ? '・海中' : '・收藏') +
      (draft.has(id) !== shown.has(id) ? draft.has(id) ? ' → 海中' : ' → 收藏' : '');
  }
}
function tank(D) {
  if (UI.tankEdit) return tankEditor(D);
  if (UI.tankView === 'dex') return dex(D);
  const n = tankResidents().length;
  // 沒有框：畫布透明、填滿整個視窗，魚直接游在網站背景的海裡。
  // 海裡不放任何按鈕：飼料、補充、圖鑑、設定都在最下面一條不透明的工具列（跟分頁列連在一起），海和沙地停在它上面；新手（還沒撒滿 3 顆飼料）海中間有一句說明
  return `<div class="sea"><canvas id="tank" class="tank" aria-label="大海，點水裡撒飼料"></canvas>
    <div class="seahud seabar"><div id="feedInfo">${tankFeedHTML()}</div><span class="sp"></span>
      <button class="sr-only" data-act="feedkeyboard">撒一顆飼料</button><button class="feedbuy" data-act="buyfeed" title="用 ${FEED.price} 金幣買 ${FEED.pack} 顆飼料" aria-label="${FEED.pack} 顆飼料，${FEED.price} 金幣">+${FEED.pack}<span class="price">${FEED.price}${COIN}</span></button>
      <div class="sea-nav"><button class="sea-action" data-act="tankview" data-v="dex" title="已解鎖 ${Object.keys(D.col).length} 種生物">圖鑑</button><button class="sea-action" data-act="tankedit" aria-label="管理生物，目前展示 ${n} 隻，最多 ${TANK_LIMIT} 隻">管理生物</button></div></div>
    ${tutorialSeaCard()}${!n ? '<div class="seaempty"><p>這片海還沒有展示生物</p><button data-act="tab" data-v="shop">前往商店</button><button data-act="tankedit">管理生物</button></div>' : ''}${needFeedTip() ? `<div class="seacoach" aria-live="polite"><i class="ring"></i><span>${feedTipHTML()}</span></div>` : ''}</div>`;
}
// 大海畫面時：頁尾藏起來、整頁不捲動，海填滿整個視窗
const seaOn = () => UI.tab === 'tank' && !UI.tankEdit && UI.tankView !== 'dex';
// 量這台電腦的捲軸有多寬（手機是 0）：大海頁拿掉捲軸時，內容欄要往左挪半條，才跟其他頁對齊（見 style.css 的 html.sea-on）
function measureScrollbar() {
  const p = document.createElement('div'); p.className = 'sbprobe';
  p.style.cssText = 'position:absolute;top:-999px;width:100px;height:100px;overflow:scroll';
  document.body.appendChild(p);
  document.documentElement.style.setProperty('--sbw', (p.offsetWidth - p.clientWidth) + 'px'); p.remove();
}
measureScrollbar();
// 視窗大小改變（手機轉橫向、電腦拉視窗）時重新量水族箱，不然畫面會被拉扁；每一隻留在原位
let tankResizeTimer = 0;
window.addEventListener('resize', () => {
  measureScrollbar();
  clearTimeout(tankResizeTimer);
  tankResizeTimer = setTimeout(() => { if (UI.tab === 'tank' && !UI.tankEdit && UI.tankView !== 'dex' && document.getElementById('tank')) tankStart(); }, 120);
});
function tankStart() {
  cancelAnimationFrame(TANK.raf);
  const cv = document.getElementById('tank'); if (!cv) return;
  // 海填滿整個視窗；手機的分頁列固定在底下，海底工具列貼在它上面（電腦上貼在畫面最底下），沙地要在工具列上面才看得到
  const nav = document.getElementById('nav'), navFixed = getComputedStyle(nav).position === 'fixed', navH0 = navFixed ? nav.offsetHeight : 0;
  const bar = document.querySelector('.seabar'), navH = navH0 + (bar ? bar.offsetHeight : 0);
  // 工具列橫跨整個寬度，裡面的東西對齊內容欄
  const col = document.querySelector('.wrap').getBoundingClientRect(), padL = Math.max(12, col.left + 14) + 'px', padR = Math.max(12, innerWidth - col.right + 14) + 'px';
  if (bar) Object.assign(bar.style, { bottom: navH0 + 'px', paddingLeft: padL, paddingRight: padR });
  const W = Math.floor(cv.clientWidth / 3), H = Math.floor(cv.clientHeight / 3);   // 每一格固定 3 個螢幕像素，手機上也看得清楚
  // 畫布用裝置的實際像素畫（遊戲裡一格＝ K 個裝置像素），位置可以對到裝置像素：慢的魚不再一格一格跳
  const K = Math.round(3 * Math.min(3, Math.max(1, window.devicePixelRatio || 1))), rp = v => Math.round(v * K) / K;
  cv.width = W * K; cv.height = H * K; TANK.W = W; TANK.H = H;
  const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
  const floorY = TANK.floorY = Math.max(40, Math.floor((cv.clientHeight - navH) / 3) - 16);   // 沙地（寄居蟹、海星這些海底生物走在上面）；底下的飼料列浮在沙地上
  const prev = new Map((TANK.fish || []).map(f => [f.key, f]));   // 重畫（例如買飼料）時，每一隻留在原位
  TANK.food = TANK.food || []; TANK.bub = TANK.bub || [];
  // 外觀和體型跟著型態走：物種大小 × 型態大小
  const look = f => {
    const st = stageOf(fedOf(f.key));
    f.st = st; f.s = stageCanvas(f.c, st);
    const sc = TANK_SPECIES[f.c.id][0] * STAGE_SCALE[st - 1];
    // 與尺寸預覽一致：保留原本的物種、型態大小，再將手機版寬高各縮小 20%。
    const sizeScale = cv.clientWidth <= 600 ? .8 : 1;
    const logical = stageSize(f.c, st);
    f.w = Math.round(logical.w * sc) * sizeScale; f.h = Math.round(logical.h * sc) * sizeScale;
    f.art = !!CREATURE_ART[f.c.id + ':' + st];
    const fit = Math.min(f.w / f.s.width, f.h / f.s.height);
    f.drawW = f.art ? f.s.width * fit : f.w; f.drawH = f.art ? f.s.height * fit : f.h;
  };
  TANK.fish = [];
  const residents = new Set(tankResidents().map(l => l.id));
  for (const c of CREATURES) {
    const P = pets(c.id), [, speed, ground] = TANK_SPECIES[c.id];
    P.forEach((p, i) => {
      if (!residents.has(p.id)) return;
      const f = { c, key: p.id, no: i + 1, many: P.length > 1, name: petName(p.id), ground: !!ground, ph: Math.random() * 6, rest: 0,
        vx: speed * SWIM * (.8 + Math.random() * .4) * (Math.random() < .5 ? -1 : 1) };
      look(f);
      const q = prev.get(f.key);
      if (q) { f.foodTarget = q.foodTarget; f.vx = q.vx; f.ph = q.ph; f.rest = q.rest; f.mx = q.mx || 0; f.my = q.my || 0; f.x = Math.min(q.x, Math.max(0, W - f.w)); f.baseY = ground ? floorY - f.h + 2 : Math.min(q.baseY, floorY - f.h + 2); f.y = ground ? f.baseY : q.y; }
      else { f.x = Math.random() * Math.max(1, W - f.w); f.y = f.baseY = ground ? floorY - f.h + 2 : 6 + Math.random() * Math.max(1, floorY - f.h - 24); }
      if(c.id==='moray'){
        f.vx=0;f.hideAt=q?.hideAt;f.hideUntil=q?.hideUntil;f.hideFrom=q?.hideFrom;f.reach=q?.reach||0;
        if(!q){const gardenPets=[...residents].filter(id=>pets('moray').some(p=>p.id===id)),index=gardenPets.indexOf(p.id);f.x=(index+1)*W/(gardenPets.length+1)-f.w/2;}
        f.garden=gardenEelPose(f,performance.now(),floorY);
      }
      TANK.fish.push(f);
    });
  }
  TANK.fish.sort((a, b) => b.w * b.h - a.w * a.h);   // 大的畫在後面，小的在前面
  // 海底的沙：顏色壓暗一點、邊緣起伏、往上淡淡地融進海水，不要像一條亮色的地板。只畫一次，每一格直接貼上去
  const sand = document.createElement('canvas'), sx = sand.getContext('2d'), FADE = 6;
  sand.width = W; sand.height = H - floorY + FADE;
  const hash = i => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };   // 固定的亂數：每次重畫長得一樣
  for (let i = 0; i < FADE; i++) { sx.fillStyle = `rgba(110,102,77,${(i + 1) / FADE * .22})`; sx.fillRect(0, i, W, 1); }
  for (let c = 0; c < W; c++) {
    const top = FADE + Math.round(Math.sin(c / 11) * .8 + Math.sin(c / 29 + 1) * .7);   // 平緩的沙丘
    sx.fillStyle = '#857a5b'; sx.fillRect(c, top, 1, 1);
    sx.fillStyle = '#6b634b'; sx.fillRect(c, top + 1, 1, 6);
    sx.fillStyle = '#58523f'; sx.fillRect(c, top + 7, 1, sand.height);
    if (hash(c) < .18) { sx.fillStyle = hash(c + .5) < .5 ? '#4a4435' : '#94896a'; sx.fillRect(c, top + 2 + Math.floor(hash(c + .3) * 9), 1, 1); }
  }
  for (let k = 0; k < Math.max(2, Math.floor(W / 70)); k++) {   // 幾顆石頭
    const rx = Math.floor(hash(k + 9) * (W - 8)), rw = 3 + Math.floor(hash(k + 3) * 4);
    sx.fillStyle = '#3e4a56'; sx.fillRect(rx, FADE - 1, rw, 3); sx.fillStyle = '#56636f'; sx.fillRect(rx + 1, FADE - 2, rw - 2, 1);
  }
  const weeds = Array.from({ length: Math.max(3, Math.floor(W / 60)) }, (_, i) => ({ x: 12 + i * (W - 24) / Math.max(1, Math.floor(W / 60) - 1), h: 18 + (i * 7) % 20 }));
  cv.onclick = e => {
    const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width, py = (e.clientY - r.top) * H / r.height;
    const eel=TANK.fish.find(f=>f.c.id==='moray'&&Math.abs(px-(f.x+f.w/2))<=Math.max(3,f.w/2)&&py>=f.garden.head.y-2&&py<=floorY+2);
    if(eel){hideGardenEel(eel,performance.now(),floorY);return;}
    if (py >= floorY - 4) return;
    if (!useFeed()) { toast(`飼料用完了，明天會再送 ${FEED.free} 顆，也可以用金幣買`); return; }
    TANK.food.push({ x: px, y: py, vy: .25 }); ac(); SFX.tap();
    const el = document.getElementById('feedInfo'); if (el) el.innerHTML = tankFeedHTML();
    if (!needFeedTip()) { const tip = document.querySelector('.seacoach'); if (tip) tip.remove(); }
  };
  let last = performance.now();
  const frame = now => {
    if (!document.body.contains(cv)) return;
    const dt = Math.min(3, (now - last) / 16.7); last = now;
    x.setTransform(K, 0, 0, K, 0, 0);
    // 背景：海水是透明的（直接看到網站背景的海），只畫沙地和海草
    x.clearRect(0, 0, W, H);
    x.drawImage(sand, 0, floorY - FADE);
    weeds.forEach((w, i) => { for (let j = 0; j < w.h; j += 3) { const sway = rp(Math.sin(now / 700 + i + j / 6) * 2); x.fillStyle = j % 6 ? '#38b764' : '#257179'; x.fillRect(w.x + sway, floorY - j, 3, 3); } });
    if (Math.random() < .03 * dt) TANK.bub.push({ x: Math.random() * W, y: floorY, s: 1 + Math.round(Math.random()) });
    TANK.bub = TANK.bub.filter(b => (b.y -= .5 * dt) > 0);
    x.fillStyle = 'rgba(180,240,255,.55)'; TANK.bub.forEach(b => x.fillRect(rp(b.x), rp(b.y), b.s, b.s));
    TANK.food.forEach(f => { if (f.y < floorY - 2) f.y += f.vy * dt; f.age = (f.age || 0) + dt; });
    const tutorialId = S.introFeedPending ? S.logs.find(l => l.k === 'welcome' && l.drop === 'clown')?.id : null;
    const guiding = tutorialId && fedOf(tutorialId) < GROW[1] && TANK.fish.some(f => f.key === tutorialId);
    // 教學只有10顆免費飼料：引導小丑魚仍可追遠處，且等待中的飼料不因教學耗時消失。
    TANK.food = TANK.food.filter(f => f.age < 1800 || guiding);
    x.fillStyle = '#ef7d57'; TANK.food.forEach(f => x.fillRect(rp(f.x), rp(f.y), 2, 2));
    // 生物：飼料碰到身體就算吃到；吃到的那一隻會長大
    const eats = (f, p) => p.x >= f.x - 2 && p.x <= f.x + f.w + 2 && p.y >= f.y - 2 && p.y <= f.y + f.h + 2;
    // 更新／吃食順序與繪圖分離，每幀洗牌，避免大體型固定先拿走同一顆飼料。
    const feedingOrder = TANK.fish.slice();
    for (let i = feedingOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [feedingOrder[i], feedingOrder[j]] = [feedingOrder[j], feedingOrder[i]];
    }
    for (const f of feedingOrder) {
      if(f.c.id==='moray'){
        f.garden=gardenEelPose(f,now,floorY);
        const food=findFishFood(f,TANK.food,W,floorY),target=food?Math.max(-5,Math.min(5,(food.x-f.garden.base)/f.garden.scale)):0;
        f.reach=(f.reach||0)+(target-(f.reach||0))*(1-Math.exp(-dt*.05));
        f.garden=gardenEelPose(f,now,floorY);
        if(food&&Math.hypot(food.x-f.garden.head.x,food.y-f.garden.head.y)<=Math.max(3,5*f.garden.scale)){
          TANK.food.splice(TANK.food.indexOf(food),1);f.foodTarget=null;SFX.eat();
          const before=f.st,center=f.x+f.w/2;S.fed=S.fed||{};S.fed[f.key]=fedOf(f.key)+1;
          updateFeedTipProgress();markTutorialFed(f.key);const after=stageOf(fedOf(f.key));
          if(after>before){S.seen=S.seen||{};S.seen.moray=Math.max(S.seen.moray||1,after);look(f);f.x=center-f.w/2;f.y=f.baseY=floorY-f.h+2;SFX.rank();toast(`${f.name||f.c.name}長成${stageName(f.c,after)}了！`);}
          save();
        }
        continue;
      }
      const sp0 = Math.abs(f.vx);
      // 追逐目標保持穩定，但飼料已碰到身體仍可順路吃掉，不必先追完另一顆。
      const touching = TANK.food.find(p => (!f.ground || p.y >= floorY - FOOD_RANGE.groundGap) && eats(f, p));
      const food = touching || findFishFood(f, TANK.food, W, floorY, guiding ? tutorialId : null);
      if (food) {
        // 成長後只降低追食加速，平常游速不變；由原速即時計算，不累乘或寫回存檔。
        const chaseScale = [1, .85, .75][stageOf(fedOf(f.key)) - 1];
        const dx = food.x - (f.x + f.w / 2), sp = Math.max(.12, sp0 * 1.8) * chaseScale;
        f.tx = null; f.rest = 0;   // 吃完再重新找地方游
        const dy = food.y - (f.y + f.h / 2);
        // 各軸接近對齊時漸減推力，避免越過中線反覆掉頭；遠處保留原本斜向追食速度。
        const ease = Math.min(1, Math.hypot(dx, dy) / 10);
        const sx = dx / Math.max(4, Math.abs(dx)), sy = dy / Math.max(4, Math.abs(dy));
        steer(f, sx * sp * ease, f.ground ? 0 : sy * sp * .8 * ease, dt, !f.ground);
        if (f.ground) f.vx = Math.abs(dx) > .5 ? Math.sign(dx) * sp0 : f.vx;
        if (eats(f, food)) {
          TANK.food.splice(TANK.food.indexOf(food), 1); SFX.eat();
          if (f.foodTarget === food) f.foodTarget = null;
          const before = stageOf(fedOf(f.key));
          S.fed = S.fed || {}; S.fed[f.key] = fedOf(f.key) + 1;
          updateFeedTipProgress();
          markTutorialFed(f.key);
          const after = stageOf(fedOf(f.key));
          if (after > before) {
            S.seen = S.seen || {}; S.seen[f.c.id] = Math.max(S.seen[f.c.id] || 1, after);
            const cx = f.x + f.w / 2, by = f.y + f.h; look(f); f.x = cx - f.w / 2; if (f.ground) f.y = floorY - f.h + 2; else f.baseY = by - f.h;
            SFX.rank(); toast(`${f.name || f.c.name + (f.many ? ` ${f.no} 號` : '')}長成${stageName(f.c, after)}了！`);
          }
          save();
        }
      } else if (f.ground) {
        if (f.rest > 0) f.rest -= dt;
        else {
          if (Math.random() < .004 * dt) f.rest = 60 + Math.random() * 180;
          if (Math.random() < .003 * dt) f.vx = -f.vx;   // 偶爾掉頭
        }
        steer(f, f.rest > 0 ? 0 : f.vx, 0, dt, false);
      } else wander(f, dt, W, floorY);
      if (!f.ground) {
        f.baseY = Math.max(2, Math.min(floorY - f.h + 2, f.baseY));
        f.y = f.baseY + Math.sin(now / (f.c.id === 'jelly' ? 1600 : 900) + f.ph) * (f.c.id === 'jelly' ? 8 : 3);
      }
      if (f.x < 0) { f.x = 0; f.vx = Math.abs(f.vx); f.mx = Math.max(0, f.mx || 0); } else if (f.x > W - f.w) { f.x = W - f.w; f.vx = -Math.abs(f.vx); f.mx = Math.min(0, f.mx || 0); }
    }
    // 仍依原本大小順序繪圖，小魚留在前景。
    for (const f of TANK.fish) {
      if(f.c.id==='moray'){drawGardenEel(x,f,now,floorY,W,rp);continue;}
      if (f.c.id === MYTHIC_CLOWN) f.s = mythicClownCanvas(f.st, now);
      x.save();
      if (f.vx < 0) {
        x.translate(rp(f.x + f.w), rp(f.y)); x.scale(-1, 1);
        if (f.art) x.drawImage(f.s, rp((f.w - f.drawW) / 2), rp((f.h - f.drawH) / 2), rp(f.drawW), rp(f.drawH));
        else x.drawImage(f.s, 0, 0, f.w, f.h);
      } else if (f.art) x.drawImage(f.s, rp(f.x + (f.w - f.drawW) / 2), rp(f.y + (f.h - f.drawH) / 2), rp(f.drawW), rp(f.drawH));
      else x.drawImage(f.s, rp(f.x), rp(f.y), f.w, f.h);
      x.restore();
    }
    // 有取名字的魚，頭上顯示名字（畫在所有魚的上面）
    x.font = '4.5px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineWidth = 1.2; x.lineJoin = 'round';
    for (const f of TANK.fish) {
      if (!f.name) continue;
      if(f.c.id==='moray'&&gardenEelPose(f,now,floorY).visible<.85)continue;
      const tw = x.measureText(f.name).width, cx = Math.max(tw / 2 + 1, Math.min(W - tw / 2 - 1, f.x + f.w / 2)), ty = f.y > 7 ? f.y - 1.5 : f.y + f.h + 5;
      x.strokeStyle = 'rgba(8,24,48,.85)'; x.strokeText(f.name, rp(cx), rp(ty)); x.fillStyle = '#eaf2ff'; x.fillText(f.name, rp(cx), rp(ty));
    }
    if (!TANK.fish.length) { x.fillStyle = '#eaf2ff'; x.font = '10px monospace'; x.textAlign = 'center'; x.fillText('這片海還是空的', W / 2, H / 2); }
    TANK.raf = requestAnimationFrame(frame);
  };
  TANK.raf = requestAnimationFrame(frame);
}

// 商店項目由使用者自己設定，存在 S.shop；沒設定過就用 CONFIG.shop 當預設
const shopItems = () => (S.shop || CONFIG.shop).filter(x => String(x.name || '').trim())
  .map(x => ({ ...x, price: Math.max(1, Math.round(+x.price) || 1) }));
function finishShop() {
  S.shop = (Array.isArray(S.shop) ? S.shop : shopItems()).filter(x => x.name.trim()).map(x => ({ ...x, icon: String(x.icon).trim() || '🎁', price: Math.max(1, Math.round(+x.price) || 1) }));
  UI.shopEdit = false; save();
}
function finishHabits() {
  for (const c of S.gcats) if (!String(c.e).trim()) c.e = '🔖';
  for (const c of S.gcats) if (!c.n.trim()) { if (c.id === 'other') c.n = '其他'; else c.off = true; }
  for (const h of S.habits) if (!String(h.e).trim()) h.e = '⭐';
  for (const h of S.habits) if (!h.n.trim()) {
    if (h.kind === 'custom') h.off = true;
    else h.n = DEFAULT_HABITS.find(x => x.id === h.id).n;
  }
  UI.habEdit = false; save();
}
// 六種寶箱照稀有度上色：灰、綠、藍、紫、金、夕陽橘
// 寶箱說明：開出哪個稀有度、有幾種可能，例如「普通生物 6 種隨機一種・25% 開出飼料」
const chestPool = ch => CREATURES.filter(c => c.r === ch.rates.findIndex(p => p > 0));
// 寶箱第二行：收集進度；點一下展開能抽到的生物（一次只展開一個）
function chestOdds(ch, D) {
  const pool = chestPool(ch), got = pool.filter(c => D.col[c.id]).length;
  return `已收集 ${got}/${pool.length}${ch.feed ? `・${ch.feed}% 開出飼料` : ''}`;
}
function shop(D) {
  if (UI.shopEdit && !Array.isArray(S.shop)) S.shop = shopItems().map(x => ({ ...x }));
  const hist = S.logs.filter(l => l.k === 'redeem' || l.k === 'chest').slice(-5).reverse();   // 兌換和買寶箱，只留最近 5 筆
  const histName = l => l.name || '寶箱';
  if (UI.shopEdit) return `<section class="px shop">${sh('編輯獎勵', 'REWARDS', '<button class="pri" data-act="shopdone">完成</button>')}
    <div class="mini">設定你真的想要的獎勵。參考：每天大約能賺 ${CONFIG.coinsPerDay} 金幣。</div>
    ${S.shop.map((it, i) => `<div class="it">
      <input data-sf="icon" data-si="${i}" aria-label="圖示" maxlength="8" value="${esc(it.icon)}" style="width:52px;text-align:center" title="圖示（可貼 emoji）">
      <input class="sp" data-sf="name" data-si="${i}" aria-label="獎勵名稱" maxlength="40" value="${esc(it.name)}" placeholder="獎勵名稱，例如：吃甜點（100 元內）">
      <input type="number" min="1" data-sf="price" data-si="${i}" aria-label="價格" value="${esc(it.price)}" style="width:90px">${COIN}
      <button class="ghost" data-act="shopdel" data-v="${i}" title="刪除">✕</button></div>`).join('')}
    <div class="row" style="margin-top:8px"><button data-act="shopadd">＋ 新增獎勵</button></div></section>`;
  const since = addDays(dayKey(), -13), recent = S.logs.filter(l => l.d >= since && l.c > 0 && l.k !== 'welcome');
  const activeDays = new Set(recent.map(l => l.d)).size;
  const rate = activeDays >= 5 ? Math.max(10, Math.round(recent.reduce((a, l) => a + l.c, 0) / 14)) : CONFIG.coinsPerDay;
  const daysFor = p => Math.max(1, Math.ceil(p / rate));
  const items = [...shopItems()].sort((a, b) => a.price - b.price), next = items.find(it => it.price > D.coins);
  return `<section class="px shop">${sh('生物寶箱', 'CHESTS')}
    <div class="mini">抽到的生物會游進你的大海。每種最多養 ${MAX_PETS} 隻；超過時可選擇讓哪一隻游走。</div>
    ${CONFIG.chests.map((ch, i) => `<div class="it chest"><span class="ic">${img(chestPx(i), 2)}</span>
      <span class="sp" data-act="chestpool" data-v="${ch.id}">${ch.name}<span class="more">${UI.chestOpen === ch.id ? '▴' : '▾'}</span><br><small>${chestOdds(ch, D)}</small></span>
      <span class="price">${ch.price}${COIN}</span><button data-act="buychest" data-v="${ch.id}" ${D.coins < ch.price ? 'disabled' : ''}>購買</button>
      ${UI.chestOpen !== ch.id ? '' : `<div class="cpool">${chestPool(ch).map(c => `<button class="ghost ${D.col[c.id] ? '' : 'new'}" data-act="fact" data-v="${c.id}" title="${c.name}">${stageImg(c, 2, 2)}<small>${c.name}</small></button>`).join('')}</div>`}</div>`).join('')}
    <div class="it chest"><span class="ic">${img(SHRIMP, 2)}</span><span class="sp">飼料 ${FEED.pack} 顆<br><small>每天另有免費 ${FEED.free} 顆・目前還有 ${feedLeft()} 顆</small></span>
      <span class="price">${FEED.price}${COIN}</span><button data-act="buyfeed" ${D.coins < FEED.price ? 'disabled' : ''}>購買</button></div></section>
  <section class="px shop">${sh('連勝保護', 'STREAK')}
    <div class="mini">免費假用完時自動補上漏掉的一天，最多帶 ${CONFIG.freeze.max} 張。</div>
    <div class="it"><span class="ic">${img(SHIELD, 2)}</span><span class="sp">連勝保護卡<br><small>目前有 ${freezeLeft(D)} / ${CONFIG.freeze.max} 張</small></span>
      <span class="price">${CONFIG.freeze.price}${COIN}</span><button data-act="buyfreeze" ${D.coins < CONFIG.freeze.price || freezeLeft(D) >= CONFIG.freeze.max ? 'disabled' : ''}>購買</button></div></section>
  <section class="px shop">${sh('獎勵商店', 'REWARDS', '<button class="ghost" data-act="shopedit">編輯</button>')}
    <div class="mini">由你自行安排的生活獎勵，非平台提供商品。</div><div class="mini">${activeDays >= 5 ? `最近 14 天平均每天賺 ${rate} 金幣。` : `目前以每天約 ${rate} 金幣估算。`}</div>
    ${items.length ? '' : '<div class="dim" style="margin-top:8px">還沒有獎勵，按「編輯」新增。</div>'}
    ${items.map(it => `<div class="it ${it === next ? 'next' : ''}"><span class="ic">${esc(it.icon)}</span><span class="sp">${esc(it.name)}</span>
      <span class="price">${esc(it.price)}${COIN}</span>
      ${D.coins >= it.price ? `<button data-act="redeem" data-v="${esc(it.id)}">兌換</button>`
        : `<span class="dim need">約 ${daysFor(it.price - D.coins)} 天</span>`}
      ${it === next ? `<div class="nextbar2"><small>下一個目標・${D.coins} / ${esc(it.price)}</small><div class="bar c"><i style="width:${Math.max(0, D.coins / it.price * 100)}%"></i></div></div>` : ''}</div>`).join('')}
  </section>
  <section class="px">${sh('消費紀錄', 'HISTORY', '<small class="dim">近五筆</small>')}${hist.length ? hist.map(l => `<div class="row"><span class="dim">${esc(l.d)}</span><span>${esc(histName(l))}</span><span class="sp"></span><span class="price">${esc(l.c)}${COIN}</span></div>`).join('') : '<div class="dim">還沒有消費過。</div>'}</section>`;
}

// 最近的打卡紀錄（含運動細節、文章標題）
function recentEntries() {
  const out = [];
  for (const [d, C] of Object.entries(S.checks)) for (const [id, arr] of Object.entries(C)) for (const e of arr) out.push({ d, id, t: e.t || 0, e });
  return out.sort((a, b) => b.d.localeCompare(a.d) || b.t - a.t);
}
function entryText(r) {
  const h = S.habits.find(x => x.id === r.id) || { n: r.id };
  const body = r.id === 'exercise' ? (exText(r.e) || '運動') : `${h.n} ✓`;
  return body;
}

// 稱號頁：從水面一路往下潛，越深的稱號越後面
const RANK_DEPTH = ['水面', '12 m', '18 m', '30 m', '', '', '', '40 m+', '', ''];
function ranks(D) {
  const lv = levelOf(D.xp), ri = rankIdx(lv), nxt = RANKS[ri + 1];
  const pct = nxt ? Math.max(0, Math.min(100, (D.xp - xpFor(RANKS[ri][0])) / (xpFor(nxt[0]) - xpFor(RANKS[ri][0])) * 100)) : 100;
  return `<section class="px">${sh('潛水稱號', 'RANKS', `<span class="dim">${ri + 1} / ${RANKS.length}</span><button data-act="logview" data-v="">返回紀錄</button>`)}
    <div class="mini">以潛水進階概念設計的遊戲稱號，不代表潛水證照或專業資格。點稱號看介紹。</div>
    <div class="dive">${RANKS.map(([at, name, en, desc], i) => {
      // 每個稱號一行：名稱和等級；只有目前的稱號和點開的那一個才顯示英文名稱和介紹，不然太密
      const st = i < ri ? 'got' : i === ri ? 'cur' : 'lock', open = i === ri || UI.rkOpen === i;
      return `<div class="rk ${st}${open ? ' open' : ''}" data-act="rkopen" data-v="${i}" aria-expanded="${open}">
        <div class="rkd">${RANK_DEPTH[i] || ''}</div><i class="rkn"></i>
        <div class="sp"><div class="rkt"><b>${name}</b>${st === 'cur' ? '<em>你在這裡</em>' : ''}<span class="sp"></span><span class="rklv">Lv.${at}</span></div>
          ${open ? `<small class="en">${en}</small><p>${desc}</p>` : ''}
          ${st === 'cur' && nxt ? `<div class="bar"><i style="width:${pct}%"></i></div><div class="mini">再 ${xpFor(nxt[0]) - D.xp} XP 成為「${nxt[1]}」</div>` : ''}</div></div>`;
    }).join('')}</div></section>`;
}

function log(D) {
  if (UI.logView === 'ranks') return ranks(D);
  const lv = levelOf(D.xp), ri = rankIdx(lv), nxt = RANKS[ri + 1], lo = xpFor(lv), hi = xpFor(lv + 1);
  const td = dayKey(), H = activeHabits();
  // 「有打卡的日子」＝當天有完成任何事：習慣打卡、六件事打勾、寫好清單、完成一段番茄鐘
  const actDays = new Set(Object.keys(D.days).filter(k => H.some(h => D.days[k][h.id])));
  for (const [d, P] of Object.entries(S.plans)) if (P.some(x => x.done && x.text.trim())) actDays.add(d);
  for (const d of Object.keys(S.doneDays || {})) actDays.add(d);   // 瘦身後的舊六件事只剩「那天有做事」
  for (const l of S.logs) if (l.k === 'plan' || l.k === 'pomo' || (l.k === 'sum' && (l.plan || l.pomo))) actDays.add(l.d);
  const active = k => actDays.has(k);
  const allDays = [...actDays].filter(k => k <= td).sort();
  let curRun = 0; for (let k = active(td) ? td : addDays(td, -1); active(k); k = addDays(k, -1)) curRun++;
  let best = 0, run = 0, prevDay = null;
  for (const k of allDays) { run = prevDay && addDays(prevDay, 1) === k ? run + 1 : 1; best = Math.max(best, run); prevDay = k; }
  const daysOf = k => Object.values(D.days).filter(x => x[k]).length;
  const rec = recentEntries();
  const runs = rec.filter(r => r.id === 'exercise' && r.e.type === '跑步' && r.e.dist > 0), runKm = runs.reduce((a, r) => a + +r.e.dist, 0);
  const pomos = S.logs.filter(l => l.k === 'pomo'), pomoSums = S.logs.filter(l => l.k === 'sum' && l.pomo);
  const pomoCount = pomos.length + pomoSums.reduce((a, l) => a + l.pomo, 0);
  const pomoHours = (pomos.reduce((a, l) => a + (l.min || CONFIG.pomodoroMin), 0) + pomoSums.reduce((a, l) => a + (l.pomoMin || 0), 0)) / 60;
  return `<section class="px">${sh('等級', 'LEVEL')}
    <div class="row"><div class="big-lv"><span>Lv.</span>${lv}</div><div><b>${RANKS[ri][1]}</b><div class="mini" style="margin:0">共 ${D.xp} XP</div></div></div>
    <div class="bar"><i style="width:${Math.max(0, Math.min(100, (D.xp - lo) / (hi - lo) * 100))}%"></i></div>
    <div class="mini">升到 Lv.${lv + 1} 還差 ${hi - D.xp} XP${nxt ? `・Lv.${nxt[0]} 成為「${nxt[1]}」` : ''}</div>
    <div class="mini xphow" data-act="tab" data-v="quest">經驗值靠完成任務拿，每項寫在「任務」頁 ›</div>
    <button class="ghost rkbtn" data-act="logview" data-v="ranks">所有稱號・已拿到 ${ri + 1} / ${RANKS.length} ›</button></section>
  <section class="px">${sh('打卡紀錄', 'ACTIVITY')}
    <div class="streakbox"><div><small>目前連續</small><b>${curRun}</b><small>天</small></div>
      <div><small>最長連續</small><b>${best}</b><small>天</small></div><div><small>總共打卡</small><b>${allDays.length}</b><small>天</small></div></div></section>
  ${rewardHistory()}<section class="px">${sh('最近習慣紀錄', 'RECENT HABIT')}
    ${rec.length ? compactHistory(rec.slice(0, 12).map(r => `<div class="entry"><span class="dim" style="flex:none">${r.d.slice(5).replace('-', '/')}</span><span class="sp">${esc(entryText(r))}</span></div>`), 5)
      : '<div class="dim">點「今日」的習慣卡片打卡，就會記在這裡。</div>'}</section>
  <section class="px">${sh('累積', 'TOTALS')}${(tot => tot ? `<div class="stat">${tot}</div>` : '<div class="dim">完成任務後，累積的數字會出現在這裡。</div>')([
    ...H.map(h => daysOf(h.id) && `<div><small>${esc(h.n)}</small><b>${daysOf(h.id)}</b><small>天</small></div>`),
    pomoCount && `<div><small>番茄鐘</small><b>${pomoCount}</b><small>段・${pomoHours.toFixed(1)} 小時</small></div>`,
    runs.length && `<div><small>跑步總距離</small><b>${runKm.toFixed(1)}</b><small>km・${runs.length} 次</small></div>`,
  ].filter(Boolean).join(''))}</section>`;
}

// 關於頁
const SALON = { name: 'Frog Journey｜兩棲類的冒險生活', url: 'https://vocus.cc/salon/frog-journey' };
const ABOUT_LINKS = [
  { title: '潛水日誌 #1｜Manta Point：5 隻鬼蝠魟從頭頂飛過', url: 'https://vocus.cc/article/6a8ec287fd897800012e765a' },
  { title: '潛水日誌 #2｜Crystal Bay：沒看到翻車魚！', url: 'https://vocus.cc/article/6ad986a9fd89780001033212' },
  { title: '潛水日誌 #3｜PED：珊瑚花園與大魚', url: 'https://vocus.cc/article/6ae17a47fd89780001bf3b6f' },
  { title: 'OW 潛水考照心得｜我的完整考照紀錄', url: 'https://vocus.cc/article/6a45ddadfd89780001dff50b' },
];
function manualBackupSection() {
  return `<details class="more-detail manual-backup" id="backupSection" ${UI.backupError ? 'open' : ''}><summary>手動備份與還原</summary><div class="more-content">
      <p class="mini">需要另存一份紀錄或從檔案復原時再使用，平常不必手動操作。</p>
      ${preLogin() ? `<div id="preloginBackup"><p class="mini">登入前的本機紀錄（${summary(preLogin().s)}）已另存備份，還原會取代目前帳號的雲端進度。</p><div class="row"><button data-act="prerestore">還原登入前的紀錄</button><button class="ghost" data-act="predrop">刪除此備份</button></div></div>` : ''}
      ${cloudChoiceBackup() ? '<button class="ghost" data-act="cloudbackuprestore">還原選擇前的雲端紀錄</button>' : ''}
      ${syncBackup() ? '<button class="ghost" data-act="syncbackuprestore">還原同步前的本機紀錄</button>' : ''}
      <div class="row"><button data-act="export">下載備份</button><button data-act="import">從檔案還原</button></div>
      ${hasBackupUndo() ? '<button class="ghost" data-act="backupundo">復原上次還原</button>' : ''}
      ${UI.backupError ? `<div class="warn" role="alert">${esc(UI.backupError)}</div>` : ''}
    </div></details>`;
}
// 「更多」：常用操作直接顯示，協助與關於按需展開。
function about() {
  return `<div class="more-page">
  <section class="px">${sh('資料與同步', '')}
    ${cloudSection()}
    ${manualBackupSection()}
  </section>
  <section class="px">${sh('設定', '')}<label class="switch more-sound"><span>音效</span><button class="toggle ${S.mute ? '' : 'on'}" data-act="mute" role="switch" aria-checked="${!S.mute}" aria-label="音效"><i></i></button></label></section>
  <section class="px more-links">${sh('協助', '')}
    <details class="more-detail"><summary>常見問題</summary><div class="more-content">
      <h3>需要每天餵魚嗎？</h3><p class="mini">不用，生物不會餓死或退化，餵食只會幫助成長。</p>
      <h3>獎勵什麼時候領？</h3><p class="mini">六件事每天任意完成三件可獲獎勵，請到「任務」領取。每天午夜 00:00 換日，未領獎勵會自動入帳，可在「紀錄」查看來源。</p>
      <h3>換裝置前要注意什麼？</h3>
      <p class="mini"><strong>沒有使用雲端同步：</strong>先在舊裝置下載備份，再到新裝置的「手動備份與還原」還原。新裝置若已有紀錄，請先另存備份，避免被取代。</p>
      <p class="mini"><strong>有使用雲端同步：</strong>舊裝置顯示「已同步」後，在新裝置登入同一個 Google 帳號即可接續。避免多台同時修改，仍建議定期下載備份。</p>
      <a href="privacy.html#reliability" target="_blank" rel="noopener">資料保存與同步說明 ↗</a>
    </div></details>
    <details class="more-detail" ${UI.diagnostics ? 'open' : ''}><summary>回報問題</summary><div class="more-content">
      <p class="mini">回報時可附上診斷資訊，僅含版本、瀏覽器、畫面大小與連線狀態，不包含清單、Email 或帳號資料。</p><button data-act="copydiagnostics">複製診斷資訊</button>
      ${UI.diagnostics ? `<textarea readonly aria-label="診斷資訊">${esc(UI.diagnostics)}</textarea>` : ''}
      ${/^https:\/\//.test(CONFIG.feedbackUrl || '') ? `<a class="link" href="${esc(CONFIG.feedbackUrl)}" target="_blank" rel="noopener">回報問題／提供建議 ↗</a>` : ''}
    </div></details>
  </section>
  <section class="px more-links">${sh('關於', '')}
    <div class="more-detail"><a class="link" href="privacy.html" target="_blank" rel="noopener"><span class="sp">隱私說明</span><span aria-hidden="true">↗</span></a></div>
    <div class="more-detail"><a class="link" href="credits.html" target="_blank" rel="noopener"><span class="sp">素材與來源</span><span aria-hidden="true">↗</span></a></div>
    <details class="more-detail"><summary>關於習慣深潛</summary><div class="more-content">
      <p>我是 Harry，喜歡潛水。我做了這個養成遊戲，希望用養魚陪自己持續寫作和運動。</p>
      <a class="link" href="${SALON.url}" target="_blank" rel="noopener">${SALON.name} ↗</a>
      <h3>潛水文章</h3>
      ${ABOUT_LINKS.map(l=>`<a class="link" href="${l.url}" target="_blank" rel="noopener"><span class="sp">${esc(l.title)}</span><span aria-hidden="true">↗</span></a>`).join('')}
    </div></details>
  </section></div>`;
}
