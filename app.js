const STORAGE_KEY = 'kaitenritsu_history_v1';
const BORDER_KEY = 'kaitenritsu_borders_v1';

const $ = (id) => document.getElementById(id);

let history = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let borders = JSON.parse(localStorage.getItem(BORDER_KEY) || '{}');
let currentMode = localStorage.getItem('kaitenritsu_mode') || 'equal';
let histMode = localStorage.getItem('kaitenritsu_hist_mode') || 'equal';

// 旧形式(数値)→新形式({equal, nonequal})にマイグレート
Object.keys(borders).forEach(k => {
  if (typeof borders[k] === 'number') borders[k] = { equal: borders[k] };
});

function saveHistory() { localStorage.setItem(STORAGE_KEY, JSON.stringify(history)); }
function saveBorders() { localStorage.setItem(BORDER_KEY, JSON.stringify(borders)); }

function calcRate() {
  const start = parseFloat($('start').value) || 0;
  const current = parseFloat($('current').value) || 0;
  const invest = parseFloat($('invest').value) || 0;
  const leftover = parseFloat($('leftover').value) || 0;
  const balls = parseFloat($('balls').value) || 0;
  const balls_after = parseFloat($('balls_after').value) || 0;
  const effectiveInvest = Math.max(0, invest - leftover * 4);
  const mochidamaYen = Math.max(0, balls - balls_after) * 4;
  const totalYen = effectiveInvest + mochidamaYen;
  const spun = (current - start) <= 0 ? start : (current - start);
  if (totalYen <= 0 || spun <= 0) return null;
  return spun / totalYen * 1000;
}

function updateResult() {
  const rate = calcRate();
  const resEl = $('result');
  const judgeEl = $('border-judge');
  resEl.classList.remove('win', 'lose');
  judgeEl.classList.remove('win', 'lose', 'even');
  if (rate === null) {
    resEl.textContent = '--';
    judgeEl.textContent = '';
    return;
  }
  resEl.textContent = rate.toFixed(2);
  const machine = $('machine').value.trim();
  const entry = machine ? borders[machine] : null;
  const b = entry && entry[currentMode] != null ? entry[currentMode] : null;
  if (b != null) {
    const diff = rate - b;
    const sign = diff >= 0 ? '+' : '';
    const diffText = `ボーダー ${b.toFixed(2)} / ${sign}${diff.toFixed(2)}`;
    if (diff >= 0.5) { resEl.classList.add('win'); judgeEl.classList.add('win'); judgeEl.textContent = `${diffText} 勝負`; }
    else if (diff <= -0.5) { resEl.classList.add('lose'); judgeEl.classList.add('lose'); judgeEl.textContent = `${diffText} 撤退`; }
    else if (diff >= 0) { resEl.classList.add('win'); judgeEl.classList.add('even'); judgeEl.textContent = `${diffText} 微妙`; }
    else { resEl.classList.add('lose'); judgeEl.classList.add('even'); judgeEl.textContent = `${diffText} 微妙`; }
  } else if (machine) {
    judgeEl.textContent = `${currentMode === 'equal' ? '等価' : '非等価'}ボーダー未設定`;
  }
}

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentMode = btn.dataset.mode;
    localStorage.setItem('kaitenritsu_mode', currentMode);
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === currentMode));
    updateResult();
  });
});
// 初期モード反映
document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === currentMode));

['start', 'current', 'invest', 'leftover', 'balls', 'balls_after', 'machine'].forEach(id => {
  $(id).addEventListener('input', updateResult);
});

document.querySelectorAll('.clear-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const el = $(btn.dataset.clear);
    if (el) { el.value = ''; updateResult(); }
  });
});

$('save-btn').addEventListener('click', () => {
  const rate = calcRate();
  if (rate === null) { alert('スタート・現在・投資額を入力してください'); return; }
  const entry = {
    id: Date.now(),
    date: new Date().toISOString(),
    shop: $('shop').value.trim(),
    machine: $('machine').value.trim(),
    start: +$('start').value || 0,
    current: +$('current').value || 0,
    invest: +$('invest').value || 0,
    leftover: +$('leftover').value || 0,
    balls: +$('balls').value || 0,
    balls_after: +$('balls_after').value || 0,
    rate: +rate.toFixed(2),
    mode: currentMode,
  };
  history.unshift(entry);
  saveHistory();
  renderHistory();
  refreshDatalists();
  $('reset-btn').click();
  flash('記録しました');
});

$('reset-btn').addEventListener('click', () => {
  ['start', 'current', 'invest', 'leftover', 'balls', 'balls_after'].forEach(id => $(id).value = '');
  updateResult();
});

function flash(msg) {
  const el = document.createElement('div');
  el.textContent = msg;
  el.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#38bdf8;color:#0f172a;padding:12px 24px;border-radius:24px;font-weight:700;z-index:100;box-shadow:0 4px 12px rgba(0,0,0,.4)';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}

// タブ切替
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    $('tab-' + btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'history') renderHistory();
    if (btn.dataset.tab === 'border') renderBorders();
  });
});

function renderHistory() {
  const filter = $('filter-input').value.trim().toLowerCase();
  const list = $('history-list');
  const filtered = history.filter(h =>
    !filter || h.shop.toLowerCase().includes(filter) || h.machine.toLowerCase().includes(filter)
  );
  list.innerHTML = filtered.map(h => {
    const d = new Date(h.date);
    const ds = `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    const be = borders[h.machine];
    const b = be && be[currentMode] != null ? be[currentMode] : null;
    let cls = '';
    if (b != null) cls = h.rate >= b ? 'win' : 'lose';
    return `<li>
      <div class="hist-main">
        <div class="hist-top">${escapeHtml(h.shop || '-')} / ${escapeHtml(h.machine || '-')}</div>
        <div class="hist-sub">${ds} ・ ${(() => {
          const used = Math.max(0, (Number(h.balls)||0) - (Number(h.balls_after)||0));
          if ((Number(h.invest)||0) <= 0 && used > 0) return `使用した持ち玉${used.toLocaleString()}玉`;
          if (used > 0) return `投資${h.invest}円 / 使用した持ち玉${used.toLocaleString()}玉`;
          return `投資${h.invest}円`;
        })()}</div>
      </div>
      <div class="hist-rate ${cls}">${h.rate.toFixed(2)}</div>
      <button class="del-btn" data-id="${h.id}">×</button>
    </li>`;
  }).join('');
  list.querySelectorAll('.del-btn').forEach(b => {
    b.addEventListener('click', () => {
      history = history.filter(h => h.id != b.dataset.id);
      saveHistory();
      renderHistory();
    });
  });
  renderSummary(filtered);
}

function renderSummary(items) {
  if (!items.length) { $('summary').innerHTML = ''; return; }
  const rates = items.map(i => i.rate);
  const avg = rates.reduce((a,b) => a+b, 0) / rates.length;
  let cashSpins = 0, ballSpins = 0;
  items.forEach(i => {
    const spun = Math.max(0, (Number(i.current)||0) - (Number(i.start)||0));
    const effInv = Math.max(0, (Number(i.invest)||0) - (Number(i.leftover)||0) * 4);
    const ballYen = Math.max(0, (Number(i.balls)||0) - (Number(i.balls_after)||0)) * 4;
    const tot = effInv + ballYen;
    if (tot <= 0 || spun <= 0) return;
    cashSpins += spun * effInv / tot;
    ballSpins += spun * ballYen / tot;
  });
  const totalSpins = Math.round(cashSpins + ballSpins);
  cashSpins = Math.round(cashSpins);
  ballSpins = Math.round(ballSpins);
  const borderOf = (i) => {
    const e = i.machine ? borders[i.machine] : null;
    return e && e[histMode] != null ? e[histMode] : null;
  };
  const diffClass = (rate, b) => {
    if (b == null) return '';
    const d = rate - b;
    if (d >= 0.5) return 'win';
    if (d <= -0.5) return 'lose';
    return 'even';
  };
  const maxIdx = rates.indexOf(Math.max(...rates));
  const minIdx = rates.indexOf(Math.min(...rates));
  const maxCls = diffClass(rates[maxIdx], borderOf(items[maxIdx]));
  const minCls = diffClass(rates[minIdx], borderOf(items[minIdx]));
  const withB = items.map(i => ({ rate: i.rate, b: borderOf(i) })).filter(x => x.b != null);
  let avgCls = '', avgBorderText = '';
  if (withB.length) {
    const avgB = withB.reduce((a,x) => a+x.b, 0) / withB.length;
    const avgR = withB.reduce((a,x) => a+x.rate, 0) / withB.length;
    avgCls = diffClass(avgR, avgB);
    const diff = avg - avgB;
    const sign = diff >= 0 ? '+' : '';
    avgBorderText = `ボーダー ${avgB.toFixed(2)} / ${sign}${diff.toFixed(2)}`;
  }
  $('summary').innerHTML = `
    <div><div class="lbl">現金回転</div><div class="val">${cashSpins.toLocaleString()}</div></div>
    <div><div class="lbl">持ち玉回転</div><div class="val">${ballSpins.toLocaleString()}</div></div>
    <div><div class="lbl">合計回転</div><div class="val">${totalSpins.toLocaleString()}</div></div>
    <div><div class="lbl">最高</div><div class="val ${maxCls}">${Math.max(...rates).toFixed(2)}</div></div>
    <div><div class="lbl">最低</div><div class="val ${minCls}">${Math.min(...rates).toFixed(2)}</div></div>
    <div class="summary-avg"><div class="lbl">平均</div><div class="val ${avgCls}">${avg.toFixed(2)}</div><div class="avg-border">${avgBorderText}</div></div>
  `;
}

document.querySelectorAll('.hist-mode-btn').forEach(btn => {
  btn.classList.toggle('active', btn.dataset.mode === histMode);
  btn.addEventListener('click', () => {
    histMode = btn.dataset.mode;
    localStorage.setItem('kaitenritsu_hist_mode', histMode);
    document.querySelectorAll('.hist-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === histMode));
    renderHistory();
  });
});

$('filter-input').addEventListener('input', renderHistory);

$('export-btn').addEventListener('click', () => {
  const rows = [['日付','店舗','機種','スタート','現在','投資','持玉','当後持玉','1k回転']];
  history.forEach(h => rows.push([h.date, h.shop, h.machine, h.start, h.current, h.invest, h.balls, h.balls_after, h.rate]));
  const csv = '\uFEFF' + rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kaitenritsu_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

$('clear-all-btn').addEventListener('click', () => {
  if (confirm('履歴を全削除します。よろしいですか？')) {
    history = [];
    saveHistory();
    renderHistory();
  }
});

// ボーダー
$('border-save').addEventListener('click', () => {
  const m = $('border-machine').value.trim();
  const eq = parseFloat($('border-equal').value);
  const neq = parseFloat($('border-nonequal').value);
  if (!m || (isNaN(eq) && isNaN(neq))) { alert('機種名と等価/非等価どちらかのボーダー値を入力'); return; }
  const existing = borders[m] || {};
  if (!isNaN(eq)) existing.equal = eq;
  if (!isNaN(neq)) existing.nonequal = neq;
  borders[m] = existing;
  saveBorders();
  $('border-machine').value = '';
  $('border-equal').value = '';
  $('border-nonequal').value = '';
  renderBorders();
  refreshDatalists();
  updateResult();
});

function renderBorders() {
  const list = $('border-list');
  const keys = Object.keys(borders).sort();
  list.innerHTML = keys.map(k => {
    const e = borders[k] || {};
    const eq = e.equal != null ? e.equal.toFixed(2) : '--';
    const neq = e.nonequal != null ? e.nonequal.toFixed(2) : '--';
    return `
    <li>
      <div class="hist-main">
        <div class="hist-top">${escapeHtml(k)}</div>
        <div class="hist-sub">等価 ${eq} ／ 非等価 ${neq}</div>
      </div>
      <button class="del-btn" data-key="${escapeHtml(k)}">×</button>
    </li>`;
  }).join('');
  list.querySelectorAll('.del-btn').forEach(b => {
    b.addEventListener('click', () => {
      delete borders[b.dataset.key];
      saveBorders();
      renderBorders();
      updateResult();
    });
  });
}

function refreshDatalists() {
  const shops = [...new Set(history.map(h => h.shop).filter(Boolean))];
  const machines = [...new Set([...history.map(h => h.machine), ...Object.keys(borders)].filter(Boolean))];
  $('shops').innerHTML = shops.map(s => `<option value="${escapeHtml(s)}">`).join('');
  $('machines').innerHTML = machines.map(s => `<option value="${escapeHtml(s)}">`).join('');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

refreshDatalists();
renderHistory();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
