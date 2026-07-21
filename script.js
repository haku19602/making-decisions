/**
 * 選擇困難拯救者 - 核心邏輯架構 (Decision Master)
 */

// 預設與熱門資料庫範例
const PRESET_CATEGORIES = {
  noodles: [
    { name: '牛肉麵', price: 180, cat: '麵類' },
    { name: '豚骨拉麵', price: 240, cat: '麵類' },
    { name: '義大利麵', price: 220, cat: '麵類' }
  ],
  japanese: [
    { name: '綜合生魚片丼', price: 320, cat: '日式' },
    { name: '炙燒壽司', price: 280, cat: '日式' },
    { name: '炸豬排定食', price: 220, cat: '日式' }
  ],
  fried: [
    { name: '韓式炸雞', price: 350, cat: '炸物' },
    { name: '美式炸雞套餐', price: 190, cat: '炸物' },
    { name: '鹽酥雞拼盤', price: 120, cat: '炸物' }
  ],
  bbq: [
    { name: '和牛燒肉便當', price: 450, cat: '燒肉' },
    { name: '韓式烤肉', price: 380, cat: '燒肉' }
  ],
  dessert: [
    { name: '法式草莓塔', price: 160, cat: '甜點' },
    { name: '舒芙蕾鬆餅', price: 200, cat: '甜點' }
  ],
  coffee: [
    { name: '冰拿鐵', price: 120, cat: '咖啡' },
    { name: '手沖精品咖啡', price: 160, cat: '咖啡' }
  ]
};

const HOT_RANKINGS = [
  { name: '火鍋', badge: '🥇', price: 450, cat: '鍋物' },
  { name: '拉麵', badge: '🥈', price: 240, cat: '麵類' },
  { name: '牛排', badge: '🥉', price: 520, cat: '西式' },
  { name: '義大利麵', badge: '4', price: 220, cat: '麵類' },
  { name: '壽司', badge: '5', price: 300, cat: '日式' }
];

// 相近層次藍色色票 palette
const BLUE_PALETTE = [
  '#69B7FF', '#4EA2F0', '#38BDF8', '#2563EB', '#3B82F6', 
  '#60A5FA', '#0284C7', '#1D4ED8', '#0284C7', '#0369A1'
];

// 全域 State
let options = JSON.parse(localStorage.getItem('dm_options')) || [
  { id: '1', name: '牛肉麵', price: 180, cat: '麵類', fav: true, count: 0 },
  { id: '2', name: '豚骨拉麵', price: 240, cat: '麵類', fav: false, count: 0 },
  { id: '3', name: '綜合壽司', price: 280, cat: '日式', fav: true, count: 0 },
  { id: '4', name: '麻辣火鍋', price: 550, cat: '鍋物', fav: false, count: 0 }
];

let historyLogs = JSON.parse(localStorage.getItem('dm_history')) || [];
let currentFilterPrice = 'all';
let currentSearchQuery = '';
let startAngle = 0; // 當前轉盤弧度
let isSpinning = false;
let winningIndex = -1;

// Web Audio API 音效生成器 (無需外部音效檔)
class SoundFx {
  constructor() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
  }

  playClick() {
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(200, this.ctx.currentTime + 0.04);
    gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.04);
  }

  playDing() {
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(987.77, this.ctx.currentTime); // B5
    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.5);
  }
}

const sfx = new SoundFx();

// DOM 元素引用
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const spinBtn = document.getElementById('spinBtn');
const optionInput = document.getElementById('optionInput');
const addOptionBtn = document.getElementById('addOptionBtn');
const optionsList = document.getElementById('optionsList');
const activeCountBadge = document.getElementById('activeCountBadge');
const searchInput = document.getElementById('searchInput');
const hotRankList = document.getElementById('hotRankList');
const favoritesContainer = document.getElementById('favoritesContainer');
const resultModal = document.getElementById('resultModal');
const modalWinnerName = document.getElementById('modalWinnerName');
const modalWinnerMeta = document.getElementById('modalWinnerMeta');

// 初始化應用程式
document.addEventListener('DOMContentLoaded', () => {
  initEvents();
  renderHotRankings();
  renderFavorites();
  updateOptionsUI();
  drawWheel();
});

// 事件綁定
function initEvents() {
  // 深色/淺色主題切換
  document.getElementById('themeToggle').addEventListener('click', () => {
    document.body.classList.toggle('dark-theme');
    drawWheel();
  });

  // 新增選項
  addOptionBtn.addEventListener('click', handleAddOption);
  optionInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleAddOption();
  });

  // 搜尋過濾
  searchInput.addEventListener('input', (e) => {
    currentSearchQuery = e.target.value.toLowerCase().trim();
    updateOptionsUI();
    drawWheel();
  });

  // 轉盤旋轉觸發
  spinBtn.addEventListener('click', startSpin);

  // 快速動作按鈕
  document.getElementById('shuffleBtn').addEventListener('click', () => {
    options.sort(() => Math.random() - 0.5);
    saveData();
    updateOptionsUI();
    drawWheel();
  });

  document.getElementById('resetWheelBtn').addEventListener('click', () => {
    startAngle = 0;
    winningIndex = -1;
    drawWheel();
  });

  document.getElementById('clearAllBtn').addEventListener('click', () => {
    if (confirm('確定要一鍵清空所有選項嗎？')) {
      options = [];
      saveData();
      updateOptionsUI();
      drawWheel();
    }
  });

  // 價格單選
  document.querySelectorAll('#priceRadioGroup .price-pill').forEach(pill => {
    pill.addEventListener('click', (e) => {
      document.querySelectorAll('#priceRadioGroup .price-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      const radio = pill.querySelector('input');
      radio.checked = true;
      currentFilterPrice = radio.value;
      updateOptionsUI();
      drawWheel();
    });
  });

  // 分類點擊自動加入推薦
  document.querySelectorAll('.cat-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const catKey = chip.dataset.cat;
      if (PRESET_CATEGORIES[catKey]) {
        PRESET_CATEGORIES[catKey].forEach(item => {
          if (!options.some(o => o.name === item.name)) {
            options.push({ id: Date.now().toString() + Math.random(), ...item, fav: false, count: 0 });
          }
        });
        saveData();
        updateOptionsUI();
        drawWheel();
      }
    });
  });

  // 結果彈窗按鈕
  document.getElementById('reSpinBtn').addEventListener('click', () => {
    resultModal.classList.add('hidden');
    startSpin();
  });

  document.getElementById('confirmResultBtn').addEventListener('click', () => {
    resultModal.classList.add('hidden');
  });

  // Modal 打開關閉
  document.getElementById('historyModalBtn').addEventListener('click', openHistoryModal);
  document.getElementById('statsModalBtn').addEventListener('click', openStatsModal);

  document.querySelectorAll('.close-modal-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close).classList.add('hidden');
    });
  });

  // JSON 匯出匯入
  document.getElementById('exportJsonBtn').addEventListener('click', exportJSON);
  document.getElementById('importJsonBtn').addEventListener('click', () => document.getElementById('jsonFileInput').click());
  document.getElementById('jsonFileInput').addEventListener('change', importJSON);
}

// 取得當前經過搜尋與價格篩選後的有效選項
function getFilteredOptions() {
  return options.filter(opt => {
    // 搜尋比對
    const matchesSearch = opt.name.toLowerCase().includes(currentSearchQuery);
    // 價格比對
    let matchesPrice = true;
    if (currentFilterPrice === '100') matchesPrice = opt.price <= 100;
    else if (currentFilterPrice === '100-300') matchesPrice = opt.price >= 100 && opt.price <= 300;
    else if (currentFilterPrice === '300-600') matchesPrice = opt.price >= 300 && opt.price <= 600;
    else if (currentFilterPrice === '600') matchesPrice = opt.price >= 600;

    return matchesSearch && matchesPrice;
  });
}

// 繪製圓形轉盤 (Canvas)
function drawWheel() {
  const activeOptions = getFilteredOptions();
  const numOptions = activeOptions.length;
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const radius = canvas.width / 2 - 8;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 如果沒有選項，繪製引導文字
  if (numOptions === 0) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.fillStyle = document.body.classList.contains('dark-theme') ? '#1e293b' : '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#69B7FF';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = document.body.classList.contains('dark-theme') ? '#94a3b8' : '#64748b';
    ctx.font = 'bold 22px "Noto Sans TC"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('請新增選項', centerX, centerY);
    return;
  }

  const arcSize = (2 * Math.PI) / numOptions;

  for (let i = 0; i < numOptions; i++) {
    const angle = startAngle + i * arcSize;
    const isWinner = (i === winningIndex);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, isWinner ? radius + 4 : radius, angle, angle + arcSize);
    ctx.closePath();

    // 填滿顏色 (中獎時發出金黃色 Glow)
    if (isWinner) {
      ctx.fillStyle = '#FFB800'; // 金黃色
      ctx.shadowColor = '#FFB800';
      ctx.shadowBlur = 25;
    } else {
      ctx.fillStyle = BLUE_PALETTE[i % BLUE_PALETTE.length];
      ctx.shadowBlur = 0;
    }

    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // 繪製文字
    ctx.translate(centerX, centerY);
    ctx.rotate(angle + arcSize / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = isWinner ? '#1e293b' : '#ffffff';
    ctx.font = '900 18px "Noto Sans TC"';

    let displayText = activeOptions[i].name;
    if (displayText.length > 8) displayText = displayText.substring(0, 7) + '..';

    ctx.fillText(displayText, radius - 28, 6);
    ctx.restore();
  }
}

// 開始旋轉邏輯 (加速度 -> 慣性 -> 慢停)
function startSpin() {
  const activeOptions = getFilteredOptions();
  if (isSpinning || activeOptions.length === 0) return;

  isSpinning = true;
  winningIndex = -1;
  spinBtn.disabled = true;

  // 隨機旋轉圈數 (5 到 8 圈 + 隨機角度)
  const totalRotation = Math.random() * 2 * Math.PI + (5 + Math.floor(Math.random() * 4)) * 2 * Math.PI;
  const duration = 4500; // 4.5秒
  const startTime = performance.now();
  const initialAngle = startAngle;
  let lastAudioTickIndex = -1;

  function animate(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);

    // Ease-Out Cubic 緩動算法
    const easeOut = 1 - Math.pow(1 - progress, 3);
    startAngle = initialAngle + totalRotation * easeOut;

    // 算當前指針 (右側 3 點鐘方向, 即 0/2PI 弧度) 停在哪個 Slice
    const numOptions = activeOptions.length;
    const arcSize = (2 * Math.PI) / numOptions;
    let normalized = (2 * Math.PI - (startAngle % (2 * Math.PI))) % (2 * Math.PI);
    let currentSliceIndex = Math.floor(normalized / arcSize);

    // 當轉盤撥過刻度區塊時播放 Click 嗒聲
    if (currentSliceIndex !== lastAudioTickIndex) {
      sfx.playClick();
      lastAudioTickIndex = currentSliceIndex;
    }

    drawWheel();

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      isSpinning = false;
      spinBtn.disabled = false;
      winningIndex = currentSliceIndex;

      // 繪製中獎發光狀態
      drawWheel();
      onSpinComplete(activeOptions[winningIndex]);
    }
  }

  requestAnimationFrame(animate);
}

// 旋轉完成處理
function onSpinComplete(winner) {
  sfx.playDing();

  // 觸發 Confetti 煙火粒子效果
  if (typeof confetti === 'function') {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 }
    });
  }

  // 記錄次數與歷史
  winner.count = (winner.count || 0) + 1;
  historyLogs.unshift({
    name: winner.name,
    time: new Date().toLocaleTimeString(),
    date: new Date().toLocaleDateString()
  });

  saveData();
  renderFavorites();

  // 顯示結果 modal
  modalWinnerName.textContent = winner.name;
  modalWinnerMeta.textContent = `價格: $${winner.price || '未定'} | 分類: ${winner.cat || '自訂'}`;
  resultModal.classList.remove('hidden');
}

// UI 渲染與事件處理
function handleAddOption() {
  const text = optionInput.value.trim();
  if (!text) return;

  options.push({
    id: Date.now().toString(),
    name: text,
    price: 150,
    cat: '自訂',
    fav: false,
    count: 0
  });

  optionInput.value = '';
  saveData();
  updateOptionsUI();
  drawWheel();
}

function updateOptionsUI() {
  const activeOptions = getFilteredOptions();
  activeCountBadge.textContent = `${activeOptions.length} 個選項生效中`;

  optionsList.innerHTML = '';
  activeOptions.forEach(opt => {
    const card = document.createElement('div');
    card.className = 'option-item-card';
    card.innerHTML = `
      <i class="fa-solid fa-grip-lines option-drag-handle"></i>
      <span class="option-text-content">${opt.name}</span>
      <div class="option-tags-meta">
        <span class="meta-chip">$${opt.price || 150}</span>
        <span class="meta-chip">${opt.cat || '自訂'}</span>
      </div>
      <div class="option-actions">
        <button class="opt-action-btn star ${opt.fav ? 'active' : ''}" onclick="toggleFav('${opt.id}')" title="收藏">
          <i class="fa-solid fa-star"></i>
        </button>
        <button class="opt-action-btn delete" onclick="deleteOption('${opt.id}')" title="刪除">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
    `;
    optionsList.appendChild(card);
  });
}

function toggleFav(id) {
  const opt = options.find(o => o.id === id);
  if (opt) {
    opt.fav = !opt.fav;
    saveData();
    updateOptionsUI();
    renderFavorites();
  }
}

function deleteOption(id) {
  options = options.filter(o => o.id !== id);
  saveData();
  updateOptionsUI();
  drawWheel();
}

function renderHotRankings() {
  hotRankList.innerHTML = '';
  HOT_RANKINGS.forEach(item => {
    const div = document.createElement('div');
    div.className = 'hot-rank-item';
    div.innerHTML = `
      <div><span class="rank-badge">${item.badge}</span> <strong>${item.name}</strong></div>
      <span class="sub-tip">$${item.price}</span>
    `;
    div.addEventListener('click', () => {
      if (!options.some(o => o.name === item.name)) {
        options.push({ id: Date.now().toString(), name: item.name, price: item.price, cat: item.cat, fav: false, count: 0 });
        saveData();
        updateOptionsUI();
        drawWheel();
      }
    });
    hotRankList.appendChild(div);
  });
}

function renderFavorites() {
  favoritesContainer.innerHTML = '';
  const favs = options.filter(o => o.fav);
  if (favs.length === 0) {
    favoritesContainer.innerHTML = '<span class="sub-tip">尚未收藏任何常用選項</span>';
    return;
  }
  favs.forEach(item => {
    const tag = document.createElement('div');
    tag.className = 'fav-tag';
    tag.innerHTML = `<i class="fa-solid fa-star"></i> ${item.name}`;
    tag.addEventListener('click', () => {
      alert(`已選擇常用的：${item.name}`);
    });
    favoritesContainer.appendChild(tag);
  });
}

// Modal 統計與歷史
function openHistoryModal() {
  const container = document.getElementById('historyListContainer');
  container.innerHTML = '';
  if (historyLogs.length === 0) {
    container.innerHTML = '<li class="history-item">尚無抽籤紀錄</li>';
  } else {
    historyLogs.forEach(log => {
      const li = document.createElement('li');
      li.className = 'history-item';
      li.innerHTML = `<span><strong>${log.name}</strong></span> <span>${log.date} ${log.time}</span>`;
      container.appendChild(li);
    });
  }
  document.getElementById('historyModal').classList.remove('hidden');
}

function openStatsModal() {
  const container = document.getElementById('statsSummaryContent');
  container.innerHTML = '';

  const totalSpins = options.reduce((sum, o) => sum + (o.count || 0), 0);
  if (totalSpins === 0) {
    container.innerHTML = '<p class="sub-tip">開始旋轉轉盤後將會自動統計數據！</p>';
  } else {
    options.forEach(opt => {
      const cnt = opt.count || 0;
      const percent = ((cnt / totalSpins) * 100).toFixed(1);
      const div = document.createElement('div');
      div.className = 'stats-bar-item';
      div.innerHTML = `
        <div class="stats-bar-info">
          <span>${opt.name} (${cnt}次)</span>
          <span>${percent}%</span>
        </div>
        <div class="stats-progress-track">
          <div class="stats-progress-fill" style="width: ${percent}%;"></div>
        </div>
      `;
      container.appendChild(div);
    });
  }
  document.getElementById('statsModal').classList.remove('hidden');
}

// JSON 匯入匯出
function exportJSON() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(options));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", "decision_master_options.json");
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

function importJSON(e) {
  const fileReader = new FileReader();
  fileReader.onload = function (event) {
    try {
      const imported = JSON.parse(event.target.result);
      if (Array.isArray(imported)) {
        options = imported;
        saveData();
        updateOptionsUI();
        drawWheel();
        alert('成功匯入選項！');
      }
    } catch (err) {
      alert('JSON 格式不正確！');
    }
  };
  fileReader.readAsText(e.target.files[0]);
}

function saveData() {
  localStorage.setItem('dm_options', JSON.stringify(options));
  localStorage.setItem('dm_history', JSON.stringify(historyLogs));
}