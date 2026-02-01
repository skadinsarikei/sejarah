// ============================================================
// main.js — Enjin Utama Permainan Sejarah
// Tanggungjawab: Router, State Management, Game Loop,
// Transisi Layar, Tracking Progress, Toast System
// ============================================================

import { loadGameData, loadPlayerProgress, savePlayerProgress } from './api.js';
import { renderMCQ, resetMCQ } from './games/mcq.js';
import { renderTimeline, resetTimeline } from './games/timeline.js';
import { initAdmin, openAdminPanel, checkAdminPassword } from './admin.js';

// ============================================================
// STATE GLOBAL — Simpan semua data aplikasi
// ============================================================
const AppState = {
  // Data dari server / cache
  config: {},           // Tetapan global dari Google Sheets
  units: [],            // Senarai unit/topik
  questions: [],        // Bank soalan (semua)

  // Data pengguna semasa
  userId: null,        // ID pengguna (nama murid)
  playerProgress: {     // Progress pengguna
    level: 1,
    skor: 0,
    lencana: [],        // Array nama lencana yang telah diraih
    unitCompleted: {}   // { unitId: { completed: true, skor: 80 } }
  },

  // State permainan semasa
  currentScreen: 'home',     // Layar semasa: home | units | game
  currentUnit: null,         // Unit yang sedang dimainkan
  currentQuestions: [],      // Soalan untuk unit semasa
  currentQIndex: 0,          // Index soalan semasa
  currentGameScore: 0,       // Skor dalam permainan semasa
  currentGameTotal: 0,       // Total soalan dalam permainan semasa
  isLoading: false            // Flag: sedang loading atau tidak
};

// ============================================================
// INISIALIZASI — Mula apabila DOM siap
// ============================================================
document.addEventListener('DOMContentLoaded', async function() {
  console.log('[Main] Aplikasi bermula...');

  // Inisializasi Admin Panel
  initAdmin();

  // Pasang event listener untuk link Panel Guru di footer
  setupAdminLink();

  // Pasang event listener untuk Password Modal
  setupPasswordModal();

  // Mula muat data dari server
  await initializeApp();
});

// ============================================================
// Inisializasi aplikasi — Muat data dan tunjukkan layar pertama
// ============================================================
async function initializeApp() {
  showLoading(true);

  try {
    // Muat data permainan dari GAS / cache
    const data = await loadGameData();

    // Simpan ke AppState
    AppState.config = data.config || {};
    AppState.units = data.units || [];
    AppState.questions = data.questions || [];

    console.log(`[Main] Data loaded: ${AppState.units.length} unit, ${AppState.questions.length} soalan`);

  } catch (err) {
    console.error('[Main] Gagal muat data:', err);
    showToast('Gagal muat data. Pastikan sambungan internet.');
  }

  showLoading(false);

  // Tunjukkan layar Home
  navigateTo('home');
}

// ============================================================
// ROUTER — Navigasi antara layar
// Layar yang tersedia: home, units, game
// ============================================================
export function navigateTo(screen, params = {}) {
  // Sembunyikan semua layar
  hideAllScreens();

  AppState.currentScreen = screen;

  switch (screen) {
    case 'home':
      renderHomeScreen();
      showScreen('screen-home');
      break;

    case 'units':
      renderUnitsScreen();
      showScreen('screen-units');
      break;

    case 'game':
      // Mula permainan untuk unit yang dipilih
      startGame(params.unitId);
      showScreen('screen-game');
      break;

    default:
      console.warn('[Router] Layar tidak dikenali:', screen);
      navigateTo('home');
  }
}

// ============================================================
// Sembunyikan semua layar
// ============================================================
function hideAllScreens() {
  document.querySelectorAll('[id^="screen-"]').forEach((el) => {
    el.classList.add('hidden');
  });
}

// ============================================================
// Tunjukkan satu layar
// ============================================================
function showScreen(screenId) {
  const el = document.getElementById(screenId);
  if (el) el.classList.remove('hidden');
}

// ============================================================
// LAYAR HOME — Login / Nama Murid
// ============================================================
function renderHomeScreen() {
  const inputNama = document.getElementById('input-nama');
  const btnMasuk = document.getElementById('btn-masuk');

  if (!inputNama || !btnMasuk) return;

  // Jika sudah login sebelumnya, isi nama
  if (AppState.userId) {
    inputNama.value = AppState.userId;
  }

  // Listener: Butang Masuk
  btnMasuk.onclick = async function() {
    const nama = inputNama.value.trim();
    if (!nama) {
      showToast('Sila masukkan nama anda terlebih dahulu.');
      return;
    }

    // Simpan userId
    AppState.userId = nama;

    // Muat progress dari cloud / localStorage
    showLoading(true);
    const progress = await loadPlayerProgress(nama);
    if (progress) {
      AppState.playerProgress = progress;
    }
    showLoading(false);

    // Update header info
    updateHeaderInfo();

    // Navigasi ke layar Unit
    navigateTo('units');
  };

  // Izinkan tekan Enter
  inputNama.onkeypress = function(e) {
    if (e.key === 'Enter') btnMasuk.click();
  };
}

// ============================================================
// LAYAR UNITS — Pilih Unit / Topik
// ============================================================
function renderUnitsScreen() {
  const unitGrid = document.getElementById('unit-grid');
  if (!unitGrid) return;

  // Filter unit yang status AKTIF sahaja
  const activeUnits = AppState.units.filter(u => u.status === 'AKTIF');

  if (activeUnits.length === 0) {
    unitGrid.innerHTML = '<p style="text-align:center; color:#a07146; grid-column:1/-1; padding:40px;">Tiada unit tersedia buat masa ini.</p>';
    return;
  }

  // Ikon default untuk unit (boleh dikustomisasi)
  const defaultIcons = ['📜', '⚔️', '🏰', '👑', '🗺️', '🛡️', '📖', '🌿'];

  // Bina HTML kad unit
  unitGrid.innerHTML = activeUnits.map((unit, idx) => {
    // Hitung progres unit (dari progress pengguna)
    const unitProgress = AppState.playerProgress.unitCompleted?.[unit.id];
    const progressPct = unitProgress ? (unitProgress.skor || 0) : 0;
    const isCompleted = progressPct >= 100;
    const icon = defaultIcons[idx % defaultIcons.length];

    return `
      <div class="unit-card" data-unit-id="${unit.id}">
        <span class="card-number">${String(idx + 1).padStart(2, '0')}</span>
        <div class="card-icon">${icon} ${isCompleted ? '✓' : ''}</div>
        <h3>${escapeHtml(unit.tajuk)}</h3>
        <div class="card-meta">
          <span>${progressPct > 0 ? `Skor: ${progressPct}%` : 'Belum bermain'}</span>
        </div>
        <div class="progress-bar-mini">
          <div class="fill" style="width: ${progressPct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  // Pasang event listener pada setiap kad
  unitGrid.querySelectorAll('.unit-card').forEach((card) => {
    card.addEventListener('click', function() {
      const unitId = this.dataset.unitId;
      navigateTo('game', { unitId });
    });
  });
}

// ============================================================
// LAYAR GAME — Mula dan jalankan permainan
// ============================================================
function startGame(unitId) {
  if (!unitId) {
    navigateTo('units');
    return;
  }

  // Simpan unit semasa
  AppState.currentUnit = AppState.units.find(u => u.id === unitId) || null;

  // Filter soalan untuk unit ini
  AppState.currentQuestions = AppState.questions.filter(q => q.unit === unitId);

  if (AppState.currentQuestions.length === 0) {
    showToast('Tiada soalan tersedia untuk unit ini.');
    navigateTo('units');
    return;
  }

  // Reset state permainan
  AppState.currentQIndex = 0;
  AppState.currentGameScore = 0;
  AppState.currentGameTotal = AppState.currentQuestions.length;

  // Render game UI
  renderGameScreen();
}

// ============================================================
// Render Layar Game — Header + Soalan Semasa
// ============================================================
function renderGameScreen() {
  const gameHeader = document.querySelector('#screen-game .game-header');
  const gameArea = document.getElementById('game-area');
  const gameNav = document.querySelector('#screen-game .game-nav');

  if (!gameArea) return;

  // Nama unit
  const unitTajuk = AppState.currentUnit ? AppState.currentUnit.tajuk : 'Unit';

  // Soalan semasa
  const currentQ = AppState.currentQuestions[AppState.currentQIndex];
  if (!currentQ) return;

  // Update game header
  if (gameHeader) {
    gameHeader.innerHTML = `
      <div>
        <h2>${escapeHtml(unitTajuk)}</h2>
        <button class="btn-outline" style="margin-top:6px; font-size:0.75rem; padding:4px 12px;"
                onclick="navigateTo('units')">← Kembali</button>
      </div>
      <span class="game-type-badge">${currentQ.type}</span>
    `;
  }

  // Kosongkan game area dan render modul game yang sesuai
  gameArea.innerHTML = '';
  resetCurrentGame();
  loadGameModule(currentQ);

  // Update navigation bar bawah
  if (gameNav) {
    gameNav.innerHTML = `
      <span class="game-progress-text">
        Soalan ${AppState.currentQIndex + 1} dari ${AppState.currentGameTotal}
        &nbsp;|&nbsp; Skor: ${AppState.currentGameScore}
      </span>
      <button class="btn-emas" id="btn-seterusnya" style="display:none; padding:9px 24px; font-size:0.85rem;">
        Seterusnya →
      </button>
    `;
  }
}

// ============================================================
// Muat dan Render modul game berdasarkan jenis soalan
// ============================================================
function loadGameModule(question) {
  const gameArea = document.getElementById('game-area');
  if (!gameArea) return;

  const { type, data } = question;

  switch (type) {
    case 'MCQ':
      renderMCQ(data, gameArea, onAnswerCorrect, onAnswerWrong);
      break;

    case 'TIMELINE':
      renderTimeline(data, gameArea, function(result) {
        if (result.isBetul) {
          onAnswerCorrect();
        } else {
          // Skor partial berdasarkan keputusan timeline
          AppState.currentGameScore += Math.floor(result.skor / 100 * 10);
          showNextButton();
        }
      });
      break;

    default:
      // Jenis game lain belum diimplementasi — tunjukkan placeholder
      gameArea.innerHTML = `
        <div style="text-align:center; padding:60px 20px;">
          <div style="font-size:3rem; margin-bottom:16px;">🔧</div>
          <h3 style="color:#6B4226; font-family:'Rajdhani',sans-serif; margin-bottom:8px;">
            Jenis game "${type}" sedang dalam pembangunan
          </h3>
          <p style="color:#A0714F; font-size:0.88rem;">
            Modul ini akan ditambah kemudian. Klik "Seterusnya" untuk lanjut.
          </p>
        </div>
      `;
      // Auto-tunjukkan butang seterusnya
      setTimeout(showNextButton, 500);
  }
}

// ============================================================
// Callback: Jawapan Betul
// ============================================================
function onAnswerCorrect() {
  AppState.currentGameScore += 10; // Tambah 10 mata per jawapan betul
  updateHeaderInfo();
  showNextButton();
}

// ============================================================
// Callback: Jawapan Salah
// ============================================================
function onAnswerWrong() {
  // Tidak tambah skor tetapi tetap boleh lanjut
  showNextButton();
}

// ============================================================
// Tunjukkan Butang "Seterusnya" selepas jawab
// ============================================================
function showNextButton() {
  const btnSeterusnya = document.getElementById('btn-seterusnya');
  if (!btnSeterusnya) return;

  btnSeterusnya.style.display = 'inline-flex';

  btnSeterusnya.onclick = function() {
    // Maju ke soalan seterusnya
    AppState.currentQIndex++;

    if (AppState.currentQIndex < AppState.currentGameTotal) {
      // Ada soalan lagi — render soalan seterusnya
      renderGameScreen();
    } else {
      // Semua soalan selesai — tunjukkan keputusan akhir
      showGameComplete();
    }
  };
}

// ============================================================
// Permainan Selesai — Tunjukkan Modal Keputusan
// ============================================================
async function showGameComplete() {
  const unitId = AppState.currentUnit?.id;
  const totalSkor = AppState.currentGameScore;
  const maxSkor = AppState.currentGameTotal * 10;
  const pct = Math.round((totalSkor / maxSkor) * 100);

  // Update progress pengguna
  if (unitId) {
    if (!AppState.playerProgress.unitCompleted) {
      AppState.playerProgress.unitCompleted = {};
    }

    // Simpan skor tertinggi sahaja
    const prevSkor = AppState.playerProgress.unitCompleted[unitId]?.skor || 0;
    AppState.playerProgress.unitCompleted[unitId] = {
      completed: true,
      skor: Math.max(prevSkor, pct)
    };
  }

  // Kemas kini skor total
  AppState.playerProgress.skor = (AppState.playerProgress.skor || 0) + totalSkor;

  // Simpan progress ke cloud + localStorage
  await savePlayerProgress(AppState.userId, AppState.playerProgress);
  updateHeaderInfo();

  // Pilih emoji berdasarkan skor
  const emoji = pct >= 80 ? '🏆' : pct >= 50 ? '⭐' : '📚';

  // Tunjukkan modal keputusan
  showModal(
    `${emoji} Permainan Selesai!`,
    `Skor anda: <strong>${totalSkor} / ${maxSkor}</strong> (${pct}%)<br><br>${pct >= 80 ? 'Tahniah! Prestasi cemerlang!' : pct >= 50 ? 'Syabas! Cuba lagi untuk skor lebih tinggi.' : 'Cuba semula untuk prestasi yang lebih baik.'}`,
    [
      { label: 'Kembali ke Unit', action: () => { closeModal(); navigateTo('units'); } },
      { label: 'Main Semula', action: () => { closeModal(); startGame(unitId); } }
    ]
  );
}

// ============================================================
// Reset current game module (bersih state game sebelum mula baru)
// ============================================================
function resetCurrentGame() {
  resetMCQ();
  resetTimeline();
}

// ============================================================
// Update Header Info (Skor & Level)
// ============================================================
function updateHeaderInfo() {
  const chipSkor = document.getElementById('chip-skor');
  const chipNama = document.getElementById('chip-nama');

  if (chipSkor) {
    chipSkor.innerHTML = `<span class="chip-icon">⭐</span> Skor: ${AppState.playerProgress.skor || 0}`;
  }
  if (chipNama && AppState.userId) {
    chipNama.innerHTML = `<span class="chip-icon">👤</span> ${escapeHtml(AppState.userId)}`;
  }
}

// ============================================================
// LOADING OVERLAY
// ============================================================
function showLoading(show) {
  const container = document.getElementById('app-container');
  if (!container) return;

  // Buang loading yang sudah ada
  const existingLoader = document.getElementById('loading-overlay');
  if (existingLoader) existingLoader.remove();

  if (show) {
    AppState.isLoading = true;
    const loaderDiv = document.createElement('div');
    loaderDiv.id = 'loading-overlay';
    loaderDiv.style.cssText = 'position:fixed;inset:0;background:rgba(59,35,20,0.7);z-index:800;display:flex;flex-direction:column;align-items:center;justify-content:center;';
    loaderDiv.innerHTML = '<div class="spinner"></div><p class="loading-text" style="color:#F0D060;">Memuat data...</p>';
    document.body.appendChild(loaderDiv);
  } else {
    AppState.isLoading = false;
    const loader = document.getElementById('loading-overlay');
    if (loader) loader.remove();
  }
}

// ============================================================
// MODAL SYSTEM — Tunjukkan / Tutup Modal
// ============================================================
function showModal(title, body, actions = []) {
  const modal = document.getElementById('modal-overlay');
  const modalBox = document.getElementById('modal-box');
  if (!modal || !modalBox) return;

  // Bina HTML
  const actionsHTML = actions.map((act, idx) =>
    `<button class="btn-emas" id="modal-btn-${idx}" style="font-size:0.82rem; padding:9px 20px;">${act.label}</button>`
  ).join('');

  modalBox.innerHTML = `
    <h3>${title}</h3>
    <p>${body}</p>
    <div class="modal-actions">${actionsHTML}</div>
  `;

  modal.classList.remove('hidden');

  // Pasang event listener pada action buttons
  actions.forEach((act, idx) => {
    const btn = modalBox.querySelector(`#modal-btn-${idx}`);
    if (btn) btn.onclick = act.action;
  });
}

function closeModal() {
  const modal = document.getElementById('modal-overlay');
  if (modal) modal.classList.add('hidden');
}

// ============================================================
// TOAST NOTIFICATION — Tunjukkan mesej ringkas di bawah
// ============================================================
let toastTimeout = null;

export function showToast(message, duration = 3000) {
  let toast = document.getElementById('toast-notification');

  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast-notification';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.classList.add('show');

  // Auto-hide selepas duration
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, duration);
}

// ============================================================
// SETUP ADMIN LINK — Footer "Panel Guru" onclick
// ============================================================
function setupAdminLink() {
  const adminLink = document.getElementById('link-panel-guru');
  if (!adminLink) return;

  adminLink.addEventListener('click', function(e) {
    e.preventDefault();
    // Tunjukkan modal password
    showPasswordModal();
  });
}

// ============================================================
// PASSWORD MODAL — Minta password sebelum buka Admin
// ============================================================
function setupPasswordModal() {
  const btnSubmitPass = document.getElementById('btn-submit-password');
  const inputPass = document.getElementById('input-password');
  const errorMsg = document.getElementById('password-error');
  const btnBatalPass = document.getElementById('btn-batal-password');

  if (btnSubmitPass && inputPass) {
    btnSubmitPass.addEventListener('click', function() {
      const pass = inputPass.value;
      if (checkAdminPassword(pass)) {
        // Password betul — buka admin, tutup modal password
        closePasswordModal();
        openAdminPanel();
      } else {
        // Password salah
        if (errorMsg) errorMsg.textContent = '✗ Password tidak betul. Cuba semula.';
        inputPass.value = '';
        inputPass.focus();
      }
    });

    // Izinkan tekan Enter
    inputPass.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') btnSubmitPass.click();
    });
  }

  if (btnBatalPass) {
    btnBatalPass.addEventListener('click', closePasswordModal);
  }
}

function showPasswordModal() {
  const modal = document.getElementById('password-modal');
  if (modal) {
    modal.classList.remove('hidden');
    const input = document.getElementById('input-password');
    if (input) {
      input.value = '';
      input.focus();
    }
    const errorMsg = document.getElementById('password-error');
    if (errorMsg) errorMsg.textContent = '';
  }
}

function closePasswordModal() {
  const modal = document.getElementById('password-modal');
  if (modal) modal.classList.add('hidden');
}

// ============================================================
// UTILITY: Escape HTML
// ============================================================
function escapeHtml(text) {
  if (typeof text !== 'string') return String(text || '');
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(text));
  return div.innerHTML;
}

// Eksport untuk digunakan dari modul lain
export { AppState };
