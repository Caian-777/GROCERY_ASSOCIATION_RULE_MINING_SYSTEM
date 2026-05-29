/* ============================================================
   GROCERY ASSOCIATION RULE MINING — FRONTEND LOGIC
   Mirrors the Python/Pandas logic 100% in the browser.
   No backend required for class presentation mode.
   ============================================================ */

'use strict';

// ── STATE ─────────────────────────────────────────────────────
const state = {
  rawDf: [],           // [{TransactionID, Items}, ...]
  cleanDf: [],
  transactions: [],    // [[item,item,...], ...]
  allItems: [],
  frequencyTable: [],  // [{Item, Frequency, Support}, ...]
  frequentItems: [],
  pairTable: [],
  rulesDF: [],
  fileName: null,
  fileLoaded: false,
  minSupport: 0.20,
  charts: { freq: null, pair: null }
};

// ── DOM REFS ──────────────────────────────────────────────────
const $ = id => document.getElementById(id);

// ── BOOTSTRAP ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setupDropzone();
  setupNavButtons();
  setupActionButtons();
});

// ── DROPZONE SETUP ────────────────────────────────────────────
function setupDropzone() {
  const zone  = $('dropZone');
  const input = $('csvInput');

  ['dragenter','dragover'].forEach(evt => {
    zone.addEventListener(evt, e => {
      e.preventDefault();
      zone.classList.add('drag-over');
    });
  });

  ['dragleave','drop'].forEach(evt => {
    zone.addEventListener(evt, () => zone.classList.remove('drag-over'));
  });

  zone.addEventListener('drop', e => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  });

  input.addEventListener('change', () => {
    if (input.files[0]) handleFile(input.files[0]);
  });
}

// ── FILE HANDLING ─────────────────────────────────────────────
function handleFile(file) {
  if (!file.name.endsWith('.csv')) {
    showUploadStatus('error', '✗', file.name, 'Only .csv files are accepted.');
    showToast('Invalid file type. Please upload a .csv file.', 'error');
    return;
  }

  showLoading('Reading CSV file...');

  const reader = new FileReader();
  reader.onload = e => {
    try {
      parseCSV(e.target.result, file.name, file.size);
    } catch(err) {
      hideLoading();
      showUploadStatus('error', '✗', file.name, 'Could not parse CSV: ' + err.message);
      showToast('CSV parse error: ' + err.message, 'error');
    }
  };
  reader.onerror = () => {
    hideLoading();
    showToast('File read error.', 'error');
  };
  reader.readAsText(file);
}

// ── CSV PARSER ────────────────────────────────────────────────
function parseCSV(text, fileName, fileSize) {
  const lines = text.trim().split('\n').filter(l => l.trim() !== '');
  if (lines.length < 2) {
    hideLoading();
    showToast('CSV appears empty or has no data rows.', 'error');
    return;
  }

  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g,''));

  // Find TransactionID and Items columns (case-insensitive)
  const tidIdx   = headers.findIndex(h => h.toLowerCase().includes('transactionid') || h.toLowerCase() === 'id');
  const itemsIdx = headers.findIndex(h => h.toLowerCase() === 'items');

  if (itemsIdx === -1) {
    hideLoading();
    showToast('CSV must have an "Items" column.', 'error');
    return;
  }

  state.rawDf = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCSVLine(lines[i]);
    if (cols.length === 0) continue;
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = (cols[idx] !== undefined) ? cols[idx].trim().replace(/^"|"$/g,'') : '';
    });
    state.rawDf.push(row);
  }

  state.fileName  = fileName;
  state.fileLoaded = true;

  // Pre-run the full pipeline silently so all data is ready
  runFullPipeline();

  hideLoading();
  showUploadStatus(
    'success',
    '✓',
    fileName,
    `${state.rawDf.length} rows · ${formatBytes(fileSize)}`
  );
  showToast(`"${fileName}" loaded — ${state.rawDf.length} transactions ready.`);
  updateSidebarStatus('ready', 'Dataset loaded');
  updateHeroStats();
  enableActions();
}

function splitCSVLine(line) {
  const result = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQ = !inQ; continue; }
    if (ch === ',' && !inQ) { result.push(cur); cur = ''; continue; }
    cur += ch;
  }
  result.push(cur);
  return result;
}

// ── FULL PIPELINE (mirrors Python exactly) ───────────────────
function runFullPipeline() {
  // CLEANED DATA
  const seen = new Set();
  state.cleanDf = [];
  for (const row of state.rawDf) {
    const itemsVal = row['Items'];
    if (!itemsVal || itemsVal.trim() === '') continue; // dropna
    const key = JSON.stringify(row);
    if (seen.has(key)) continue;                       // drop_duplicates
    seen.add(key);
    const cleaned = { ...row };
    cleaned['Items'] = itemsVal.toLowerCase().replace(/\s/g,'');
    state.cleanDf.push(cleaned);
  }

  // TRANSACTIONS
  state.transactions = state.cleanDf.map(r =>
    r['Items'].replace(/\s/g,'').split(',').filter(x => x !== '')
  );

  // ALL ITEMS
  state.allItems = [];
  for (const transaction of state.transactions) {
    for (const item of transaction) {
      if (!state.allItems.includes(item)) {
        state.allItems.push(item);
      }
    }
  }

  // FREQUENCY TABLE
  const itemCount = {};
  for (const item of state.allItems) {
    let count = 0;
    for (const transaction of state.transactions) {
      if (transaction.includes(item)) count++;
    }
    itemCount[item] = count;
  }

  const totalTransactions = state.transactions.length;
  state.frequencyTable = Object.entries(itemCount).map(([item, freq]) => ({
    Item: item,
    Frequency: freq,
    Support: freq / totalTransactions
  }));

  // MINIMUM SUPPORT
  state.frequentItems = state.frequencyTable.filter(r => r.Support >= state.minSupport);

  // PAIR ITEMSET
  const pairCounts = {};
  for (const transaction of state.transactions) {
    for (let i = 0; i < transaction.length; i++) {
      for (let j = i + 1; j < transaction.length; j++) {
        const pair = [transaction[i], transaction[j]].sort().join('|||');
        pairCounts[pair] = (pairCounts[pair] || 0) + 1;
      }
    }
  }

  state.pairTable = Object.entries(pairCounts).map(([pair, freq]) => {
    const [a, b] = pair.split('|||');
    return {
      Item_A: a,
      Item_B: b,
      Frequency: freq,
      Support: freq / totalTransactions
    };
  });

  // ASSOCIATION RULES
  state.rulesDF = [];
  for (const row of state.pairTable) {
    const pairFrequency  = row.Frequency;
    const supportA       = itemCount[row.Item_A];
    const supportB       = itemCount[row.Item_B];
    const confAB         = pairFrequency / supportA;
    const confBA         = pairFrequency / supportB;

    state.rulesDF.push({ 'If Customer Buys': row.Item_A, 'They Also Buy': row.Item_B, Confidence: confAB });
    state.rulesDF.push({ 'If Customer Buys': row.Item_B, 'They Also Buy': row.Item_A, Confidence: confBA });
  }
}

// ── SIDEBAR NAV ────────────────────────────────────────────────
function setupNavButtons() {
  document.querySelectorAll('.nav-btn[data-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const action = btn.dataset.action;
      dispatchAction(action);
    });
  });
}

// ── ACTION BUTTONS ─────────────────────────────────────────────
function setupActionButtons() {
  document.querySelectorAll('.action-btn[data-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      dispatchAction(action);
    });
  });
}

function dispatchAction(action) {
  if (!state.fileLoaded && action !== 'upload') {
    showToast('Please upload a CSV file first.', 'warning');
    return;
  }
  const handlers = {
    'raw-data':       showRawData,
    'clean-data':     showCleanData,
    'transactions':   showTransactions,
    'all-items':      showAllItems,
    'frequency':      showFrequency,
    'frequent-items': showFrequentItems,
    'pair-itemsets':  showPairItemsets,
    'assoc-rules':    showAssocRules,
    'freq-chart':     showFreqChart,
    'pair-chart':     showPairChart,
  };
  if (handlers[action]) {
    showLoading('Processing...');
    setTimeout(() => {
      handlers[action]();
      hideLoading();
    }, 180);
  }
}

// ── OUTPUT RENDERERS ───────────────────────────────────────────
function setOutputTitle(title) {
  $('outputTitleActive').textContent = title;
}

function renderTable(containerId, rows, colDefs) {
  if (!rows || rows.length === 0) {
    setOutputEmpty('No data available.');
    return;
  }
  const wrap = document.createElement('div');
  wrap.className = 'data-table-wrap animate-in';

  const table = document.createElement('table');
  table.className = 'data-table';

  // Header
  const thead = table.createTHead();
  const hRow  = thead.insertRow();
  colDefs.forEach(col => {
    const th = document.createElement('th');
    th.textContent = col.label;
    hRow.appendChild(th);
  });

  // Body
  const tbody = table.createTBody();
  rows.forEach(row => {
    const tr = tbody.insertRow();
    colDefs.forEach(col => {
      const td = tr.insertCell();
      const val = row[col.key];
      if (col.format === 'percent') {
        td.innerHTML = formatSupportPill(val);
      } else if (col.format === 'confidence') {
        td.innerHTML = formatConfidencePill(val);
      } else {
        td.textContent = val !== undefined ? val : '—';
      }
    });
  });

  table.appendChild(tbody);
  wrap.appendChild(table);
  clearOutput();
  $('outputBody').appendChild(wrap);
}

function formatSupportPill(val) {
  if (val === undefined || val === null) return '—';
  const pct = (val * 100).toFixed(1) + '%';
  const cls = val >= 0.4 ? 'high' : val >= 0.2 ? 'mid' : 'low';
  return `<span class="val-pill ${cls}">${pct}</span>`;
}

function formatConfidencePill(val) {
  if (val === undefined || val === null) return '—';
  const pct = (val * 100).toFixed(1) + '%';
  const cls = val >= 0.6 ? 'high' : val >= 0.35 ? 'mid' : 'low';
  return `<span class="val-pill ${cls}">${pct}</span>`;
}

function clearOutput() {
  $('outputBody').innerHTML = '';
}

function setOutputEmpty(msg) {
  $('outputBody').innerHTML = `
    <div class="empty-state">
      <span class="empty-state-icon">📋</span>
      <p class="empty-state-title">${msg}</p>
    </div>`;
}

// ── 1. RAW DATA ───────────────────────────────────────────────
function showRawData() {
  setOutputTitle('RAW DATA');
  if (state.rawDf.length === 0) { setOutputEmpty('No data loaded.'); return; }
  const cols = Object.keys(state.rawDf[0]).map(k => ({ key: k, label: k }));
  renderTable('outputBody', state.rawDf, cols);
}

// ── 2. CLEANED DATA ───────────────────────────────────────────
function showCleanData() {
  setOutputTitle('CLEANED DATA');
  const cols = Object.keys(state.cleanDf[0] || {}).map(k => ({ key: k, label: k }));
  renderTable('outputBody', state.cleanDf, cols);
  const removed = state.rawDf.length - state.cleanDf.length;
  if (removed > 0) showToast(`${removed} duplicate/empty row(s) removed.`);
}

// ── 3. TRANSACTIONS ───────────────────────────────────────────
function showTransactions() {
  setOutputTitle('TRANSACTIONS');
  clearOutput();
  const wrap = document.createElement('div');
  wrap.className = 'animate-in';

  // Stats
  const stats = document.createElement('div');
  stats.className = 'stats-row';
  stats.innerHTML = `
    <div class="stat-card"><div class="stat-value">${state.transactions.length}</div><div class="stat-label">Total Transactions</div></div>
    <div class="stat-card"><div class="stat-value">${state.allItems.length}</div><div class="stat-label">Unique Items</div></div>
    <div class="stat-card"><div class="stat-value">${(state.transactions.reduce((s,t)=>s+t.length,0)/state.transactions.length).toFixed(1)}</div><div class="stat-label">Avg Items/Tx</div></div>
  `;
  wrap.appendChild(stats);

  const list = document.createElement('div');
  list.className = 'transactions-list';

  state.transactions.forEach((tx, i) => {
    const row = document.createElement('div');
    row.className = 'transaction-row';
    const itemsHtml = tx.map(it => `<span class="tx-item">${it}</span>`).join('');
    row.innerHTML = `<span class="tx-index">#${i}</span><div class="tx-items">${itemsHtml}</div>`;
    list.appendChild(row);
  });

  wrap.appendChild(list);
  $('outputBody').appendChild(wrap);
}

// ── 4. ALL ITEMS ──────────────────────────────────────────────
function showAllItems() {
  setOutputTitle('ALL ITEMS');
  clearOutput();
  const wrap = document.createElement('div');
  wrap.className = 'animate-in';

  const info = document.createElement('p');
  info.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--text-muted);margin-bottom:16px;';
  info.textContent = `${state.allItems.length} unique items extracted from dataset`;
  wrap.appendChild(info);

  const grid = document.createElement('div');
  grid.className = 'items-grid';
  state.allItems.forEach(item => {
    const chip = document.createElement('div');
    chip.className = 'item-chip';
    chip.innerHTML = `<span class="chip-dot"></span>${item}`;
    grid.appendChild(chip);
  });
  wrap.appendChild(grid);
  $('outputBody').appendChild(wrap);
}

// ── 5. FREQUENCY TABLE ────────────────────────────────────────
function showFrequency() {
  setOutputTitle('FREQUENCY TABLE');
  const sorted = [...state.frequencyTable].sort((a,b) => b.Frequency - a.Frequency);
  renderTable('outputBody', sorted, [
    { key: 'Item',      label: 'Item' },
    { key: 'Frequency', label: 'Frequency' },
    { key: 'Support',   label: 'Support', format: 'percent' },
  ]);
}

// ── 6. FREQUENT ITEMS ─────────────────────────────────────────
function showFrequentItems() {
  setOutputTitle(`FREQUENT ITEMS (min support ≥ ${(state.minSupport*100).toFixed(0)}%)`);
  clearOutput();
  const wrap = document.createElement('div');
  wrap.className = 'animate-in';

  const info = document.createElement('p');
  info.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--amber);margin-bottom:16px;';
  info.textContent = `min_support = ${state.minSupport} → ${state.frequentItems.length} frequent item(s) found`;
  wrap.appendChild(info);

  const sorted = [...state.frequentItems].sort((a,b) => b.Support - a.Support);
  const tableWrap = document.createElement('div');
  tableWrap.className = 'data-table-wrap';
  const table = buildTableElement(sorted, [
    { key: 'Item',      label: 'Item' },
    { key: 'Frequency', label: 'Frequency' },
    { key: 'Support',   label: 'Support', format: 'percent' },
  ]);
  tableWrap.appendChild(table);
  wrap.appendChild(tableWrap);
  $('outputBody').appendChild(wrap);
}

// ── 7. PAIR ITEMSETS ──────────────────────────────────────────
function showPairItemsets() {
  setOutputTitle('PAIR ITEMSET');
  const sorted = [...state.pairTable].sort((a,b) => b.Support - a.Support);
  renderTable('outputBody', sorted, [
    { key: 'Item_A',    label: 'Item A' },
    { key: 'Item_B',    label: 'Item B' },
    { key: 'Frequency', label: 'Frequency' },
    { key: 'Support',   label: 'Support', format: 'percent' },
  ]);
}

// ── 8. ASSOCIATION RULES ──────────────────────────────────────
function showAssocRules() {
  setOutputTitle('ASSOCIATION RULES');
  clearOutput();
  const wrap = document.createElement('div');
  wrap.className = 'animate-in';

  const info = document.createElement('p');
  info.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--teal-mid);margin-bottom:16px;';
  info.textContent = `${state.rulesDF.length} rules generated`;
  wrap.appendChild(info);

  const sorted = [...state.rulesDF].sort((a,b) => b.Confidence - a.Confidence);
  const tableWrap = document.createElement('div');
  tableWrap.className = 'data-table-wrap';
  const table = buildTableElement(sorted, [
    { key: 'If Customer Buys', label: 'If Customer Buys' },
    { key: 'They Also Buy',    label: 'They Also Buy' },
    { key: 'Confidence',       label: 'Confidence', format: 'confidence' },
  ]);
  tableWrap.appendChild(table);
  wrap.appendChild(tableWrap);
  $('outputBody').appendChild(wrap);
}

// Helper: build table element from rows + colDefs
function buildTableElement(rows, colDefs) {
  const table = document.createElement('table');
  table.className = 'data-table';

  const thead = table.createTHead();
  const hRow  = thead.insertRow();
  colDefs.forEach(col => {
    const th = document.createElement('th');
    th.textContent = col.label;
    hRow.appendChild(th);
  });

  const tbody = table.createTBody();
  rows.forEach(row => {
    const tr = tbody.insertRow();
    colDefs.forEach(col => {
      const td = tr.insertCell();
      const val = row[col.key];
      if (col.format === 'percent')     td.innerHTML = formatSupportPill(val);
      else if (col.format === 'confidence') td.innerHTML = formatConfidencePill(val);
      else td.textContent = val !== undefined ? val : '—';
    });
  });

  table.appendChild(tbody);
  return table;
}

// ── 9. FREQUENCY CHART ────────────────────────────────────────
function showFreqChart() {
  setOutputTitle('FREQUENCY BAR CHART');
  clearOutput();

  const card = $('freqChartCard');
  const section = $('chartSection');
  section.style.display = 'block';
  card.classList.add('visible');
  card.style.display = 'block';
  card.style.opacity = '1';
  card.style.transform = 'translateY(0)';

  const sorted = [...state.frequencyTable].sort((a,b) => b.Frequency - a.Frequency);

  setTimeout(() => {
    renderBarChart(
      'freqChart',
      sorted.map(r => r.Item),
      sorted.map(r => r.Frequency),
      'Item Frequency',
      '#00d4aa',
      state.charts,
      'freq'
    );
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 50);

  const msgDiv = document.createElement('div');
  msgDiv.className = 'animate-in';
  msgDiv.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--text-muted);';
  msgDiv.textContent = '↓ Scroll to see the chart below';
  $('outputBody').appendChild(msgDiv);
}

// ── 10. PAIR CHART ────────────────────────────────────────────
function showPairChart() {
  setOutputTitle('PAIR FREQUENCY BAR CHART');
  clearOutput();

  const card = $('pairChartCard');
  const section = $('chartSection');
  section.style.display = 'block';
  card.classList.add('visible');
  card.style.display = 'block';
  card.style.opacity = '1';
  card.style.transform = 'translateY(0)';

  const sorted = [...state.pairTable].sort((a,b) => b.Frequency - a.Frequency).slice(0, 20);

  setTimeout(() => {
    renderBarChart(
      'pairChart',
      sorted.map(r => `${r.Item_A}+${r.Item_B}`),
      sorted.map(r => r.Frequency),
      'Pair Frequency',
      '#f0a500',
      state.charts,
      'pair'
    );
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 50);

  const msgDiv = document.createElement('div');
  msgDiv.className = 'animate-in';
  msgDiv.style.cssText = 'font-family:var(--font-mono);font-size:12px;color:var(--text-muted);';
  msgDiv.textContent = '↓ Scroll to see the chart below';
  $('outputBody').appendChild(msgDiv);
}

// ── CHART RENDERER ────────────────────────────────────────────
function renderBarChart(canvasId, labels, data, title, color, chartsObj, key) {
  const canvas = $(canvasId);
  if (!canvas) return;

  if (chartsObj[key]) {
    chartsObj[key].destroy();
    chartsObj[key] = null;
  }

  const ctx = canvas.getContext('2d');

  // Gradient fill
  const gradient = ctx.createLinearGradient(0, 0, 0, 260);
  gradient.addColorStop(0, color + 'cc');
  gradient.addColorStop(1, color + '22');

  chartsObj[key] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: title,
        data: data,
        backgroundColor: gradient,
        borderColor: color,
        borderWidth: 1.5,
        borderRadius: 5,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 600, easing: 'easeOutQuart' },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1c2330',
          borderColor: color,
          borderWidth: 1,
          titleFont: { family: 'Space Mono', size: 11 },
          bodyFont:  { family: 'Space Mono', size: 11 },
          titleColor: '#e6edf3',
          bodyColor:  color,
          padding: 10,
          callbacks: {
            label: ctx => ` Frequency: ${ctx.parsed.y}`
          }
        }
      },
      scales: {
        x: {
          ticks: {
            color: '#8b949e',
            font: { family: 'Space Mono', size: 10 },
            maxRotation: 45,
            minRotation: 30,
          },
          grid: { color: 'rgba(48,60,78,0.5)' },
          border: { color: 'rgba(48,60,78,0.8)' }
        },
        y: {
          ticks: {
            color: '#8b949e',
            font: { family: 'Space Mono', size: 10 },
            stepSize: 1,
          },
          grid: { color: 'rgba(48,60,78,0.5)' },
          border: { color: 'rgba(48,60,78,0.8)' },
          beginAtZero: true
        }
      }
    }
  });
}

// ── UI HELPERS ────────────────────────────────────────────────
function showLoading(msg = 'Processing...', sub = '') {
  $('loadingText').textContent = msg;
  $('loadingSub').textContent  = sub;
  $('loadingOverlay').classList.add('visible');
}

function hideLoading() {
  $('loadingOverlay').classList.remove('visible');
}

function showUploadStatus(type, icon, filename, info) {
  const el = $('uploadStatus');
  el.className = 'upload-status visible' + (type === 'error' ? ' error' : '');
  el.innerHTML = `
    <span class="upload-status-icon">${icon}</span>
    <div>
      <div class="upload-status-text">
        <span class="upload-status-filename">${filename}</span>
      </div>
      <div class="upload-status-size">${info}</div>
    </div>`;
}

function updateSidebarStatus(type, text) {
  const dot  = $('statusDot');
  const span = $('statusText');
  dot.className = 'status-dot ' + type;
  span.textContent = text;
}

function enableActions() {
  document.querySelectorAll('.action-btn.disabled').forEach(btn => {
    btn.classList.remove('disabled');
  });
}

function updateHeroStats() {
  const el = $('heroStats');
  if (!el) return;
  el.innerHTML = `
    <div class="meta-item">
      <span class="meta-label">Transactions</span>
      <span class="meta-value">${state.transactions.length}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Unique Items</span>
      <span class="meta-value">${state.allItems.length}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Frequent Items</span>
      <span class="meta-value">${state.frequentItems.length}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Rules Generated</span>
      <span class="meta-value">${state.rulesDF.length}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Min Support</span>
      <span class="meta-value">${(state.minSupport*100).toFixed(0)}%</span>
    </div>`;
}

let toastTimer = null;
function showToast(msg, type = 'success') {
  const container = $('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 320);
  }, 3200);
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}
