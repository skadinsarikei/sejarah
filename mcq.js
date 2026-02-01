// ============================================================
// mcq.js — Modul Permainan MCQ (Kuiz Soalan Berbilangan Jawapan)
// Format JSON yang dijangka dari DATA_JSON:
// {
//   "q": "Soalan?",
//   "opt": ["Pilihan A", "Pilihan B", "Pilihan C", "Pilihan D"],
//   "ans": "Jawapan Betul",
//   "expl": "Penerangan mengapa jawapan ini betul"
// }
// ============================================================

// --- Referensi DOM yang diperlukan ---
let gameAreaEl = null;      // Kontainer utama permainan
let onCorrectCb = null;     // Callback apabila jawapan betul
let onWrongCb = null;       // Callback apabila jawapan salah
let currentQuestion = null; // Soalan semasa sedang dimainkan
let isAnswered = false;     // Flag: sudah jawab atau belum

// ============================================================
// Fungsi Utama: Render soalan MCQ ke dalam game area
// @param {Object} questionData — Data soalan dari Google Sheets
// @param {Function} onCorrect  — Callback jika jawapan betul
// @param {Function} onWrong    — Callback jika jawapan salah
// @param {HTMLElement} container — DOM element untuk render
// ============================================================
export function renderMCQ(questionData, container, onCorrect, onWrong) {
  // Validasi data masukan
  if (!questionData || !questionData.q || !questionData.opt || !questionData.ans) {
    container.innerHTML = '<p style="color:#e74c3c; text-align:center; padding:30px;">⚠️ Data soalan MCQ tidak valid.</p>';
    console.error('[MCQ] Data tidak valid:', questionData);
    return;
  }

  // Simpan referensi untuk kegunaan internal
  gameAreaEl = container;
  currentQuestion = questionData;
  onCorrectCb = onCorrect;
  onWrongCb = onWrong;
  isAnswered = false;

  // Bina HTML soalan
  const html = buildMCQHTML(questionData);
  container.innerHTML = html;

  // Pasang event listener pada setiap pilihan jawapan
  attachOptionListeners();
}

// ============================================================
// Bina HTML untuk soalan MCQ
// ============================================================
function buildMCQHTML(data) {
  const { q, opt } = data;

  // Huruf pilihan: A, B, C, D, E, ...
  const hurufPilihan = ['A', 'B', 'C', 'D', 'E', 'F'];

  // Bina HTML untuk setiap pilihan jawapan
  const optionsHTML = opt.map((pilihan, index) => {
    const huruf = hurufPilihan[index] || String.fromCharCode(65 + index);
    return `
      <div class="mcq-option" data-index="${index}" data-value="${escapeHtml(pilihan)}">
        <span class="opt-letter">${huruf}</span>
        <span class="opt-text">${escapeHtml(pilihan)}</span>
      </div>
    `;
  }).join('');

  return `
    <div class="mcq-container">
      <div class="mcq-soalan-num">Soalan</div>
      <div class="mcq-soalan">${escapeHtml(q)}</div>
      <div class="mcq-options">
        ${optionsHTML}
      </div>
      <!-- Ruang untuk penerangan (diisi selepas jawab) -->
      <div id="mcq-explanation-area"></div>
    </div>
  `;
}

// ============================================================
// Pasang event listener pada butang pilihan jawapan
// ============================================================
function attachOptionListeners() {
  const options = gameAreaEl.querySelectorAll('.mcq-option');

  options.forEach((optionEl) => {
    optionEl.addEventListener('click', function handleClick() {
      // Jika sudah jawab, abaikan klik tambahan
      if (isAnswered) return;
      isAnswered = true;

      const selectedValue = this.dataset.value;
      const correctAnswer = currentQuestion.ans;

      // Bandingkan jawapan (case-insensitive untuk fleksibiliti)
      const isBetul = selectedValue.toLowerCase() === correctAnswer.toLowerCase();

      // Tandai semua pilihan sebagai disabled
      disableAllOptions();

      if (isBetul) {
        // Tandai pilihan yang betul
        this.classList.add('betul');
        showExplanation(currentQuestion.expl, true);
        // Panggil callback betul
        if (onCorrectCb) onCorrectCb();
      } else {
        // Tandai pilihan yang salah
        this.classList.add('salah');
        // Tunjukkan jawapan yang betul
        highlightCorrectAnswer(correctAnswer);
        showExplanation(currentQuestion.expl, false);
        // Panggil callback salah
        if (onWrongCb) onWrongCb();
      }
    });
  });
}

// ============================================================
// Disable semua pilihan (cegah klik lagi)
// ============================================================
function disableAllOptions() {
  const options = gameAreaEl.querySelectorAll('.mcq-option');
  options.forEach(opt => opt.classList.add('disabled'));
}

// ============================================================
// Sorot pilihan jawapan yang betul (apabila murid jawab salah)
// ============================================================
function highlightCorrectAnswer(correctAnswer) {
  const options = gameAreaEl.querySelectorAll('.mcq-option');
  options.forEach((opt) => {
    if (opt.dataset.value.toLowerCase() === correctAnswer.toLowerCase()) {
      opt.classList.add('betul');
    }
  });
}

// ============================================================
// Tunjukkan penerangan di bawah soalan
// @param {string} explanation — Teks penerangan
// @param {boolean} isBetul    — Samada jawapan betul atau salah
// ============================================================
function showExplanation(explanation, isBetul) {
  const areaEl = gameAreaEl.querySelector('#mcq-explanation-area');
  if (!areaEl) return;

  // Jika tiada penerangan diberikan, tunjukkan mesej default
  const teks = explanation || (isBetul
    ? '✓ Selamat! Jawapan anda betul.'
    : '✗ Jawapan anda tidak betul. Semakan semula di buku teks.');

  areaEl.innerHTML = `
    <div class="mcq-explanation">
      ${isBetul ? '💡' : '📖'} ${escapeHtml(teks)}
    </div>
  `;
}

// ============================================================
// Fungsi Reset — Bersihkan state MCQ (guna sebelum load soalan baru)
// ============================================================
export function resetMCQ() {
  gameAreaEl = null;
  currentQuestion = null;
  onCorrectCb = null;
  onWrongCb = null;
  isAnswered = false;
}

// ============================================================
// UTILITY: Escape HTML untuk cegah XSS
// ============================================================
function escapeHtml(text) {
  if (typeof text !== 'string') return String(text || '');
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(text));
  return div.innerHTML;
}
