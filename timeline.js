// ============================================================
// timeline.js — Modul Permainan Timeline (Susun Garis Masa)
// Format JSON yang dijangka dari DATA_JSON:
// {
//   "items": [
//     { "year": 1511, "event": "Peristiwa A" },
//     { "year": 1957, "event": "Peristiwa B" },
//     { "year": 1963, "event": "Peristiwa C" }
//   ]
// }
// Murid perlu susun item mengikut tahun dari awal hingga akhir.
// ============================================================

// --- Referensi DOM ---
let containerEl = null;      // Kontainer utama game
let dropZoneEl = null;       // Zona drop (urutan murid)
let bankEl = null;           // Bank item (pilihan yang belum disusun)
let onCompleteCb = null;     // Callback apabila game selesai
let currentItems = [];       // Array item asal (belum disusun)
let shuffledItems = [];      // Array item setelah dikocok
let orderedItems = [];       // Urutan yang ditetapkan oleh murid
let isCompleted = false;     // Flag: sudah selesai atau belum

// --- Elemen yang sedang di-drag ---
let draggedEl = null;
let draggedIndex = null;

// ============================================================
// Fungsi Utama: Render permainan Timeline
// @param {Object} questionData — Data dari Google Sheets
// @param {HTMLElement} container — DOM element untuk render
// @param {Function} onComplete  — Callback apabila selesai (betul/salah)
// ============================================================
export function renderTimeline(questionData, container, onComplete) {
  // Validasi data
  if (!questionData || !questionData.items || questionData.items.length < 2) {
    container.innerHTML = '<p style="color:#e74c3c; text-align:center; padding:30px;">⚠️ Data Timeline tidak valid (perlu sekurang 2 item).</p>';
    console.error('[Timeline] Data tidak valid:', questionData);
    return;
  }

  // Simpan referensi
  containerEl = container;
  onCompleteCb = onComplete;
  isCompleted = false;
  currentItems = [...questionData.items]; // Salinan data asal
  orderedItems = [];

  // Kocok susunan item supaya tidak dalam urutan betul
  shuffledItems = shuffleArray([...currentItems]);

  // Render HTML
  container.innerHTML = buildTimelineHTML();

  // Dapatkan referensi DOM setelah render
  dropZoneEl = container.querySelector('#timeline-drop-zone');
  bankEl = container.querySelector('#timeline-bank');

  // Pasang event listener untuk drag and drop
  attachDragListeners();

  // Pasang listener untuk butang "Semak Jawapan"
  const btnSemak = container.querySelector('#btn-semak-timeline');
  if (btnSemak) {
    btnSemak.addEventListener('click', validateTimeline);
  }

  // Pasang listener untuk butang "Reset"
  const btnReset = container.querySelector('#btn-reset-timeline');
  if (btnReset) {
    btnReset.addEventListener('click', resetBoard);
  }
}

// ============================================================
// Bina HTML untuk permainan Timeline
// ============================================================
function buildTimelineHTML() {
  return `
    <div class="timeline-game">
      <p class="timeline-instruksi">
        📅 Susun peristiwa mengikut tahun dari <strong>awal hingga akhir</strong>.<br>
        Tarik dan lepas item ke zona di atas.
      </p>

      <!-- Zona Drop: Tempat murid susun jawapan -->
      <div class="timeline-drop-zone" id="timeline-drop-zone">
        <span class="drop-placeholder">Lepaskan item di sini untuk susun...</span>
      </div>

      <!-- Bank Item: Pilihan yang boleh dipilih -->
      <div style="margin-bottom: 12px;">
        <div style="font-size: 0.82rem; color: #a07146; margin-bottom: 8px; text-align: center; font-style: italic;">
          Pilih item dari bawah:
        </div>
        <div class="timeline-bank" id="timeline-bank">
          ${shuffledItems.map((item, idx) => buildItemHTML(item, idx)).join('')}
        </div>
      </div>

      <!-- Butang Aksi -->
      <div style="display: flex; gap: 10px; justify-content: center; margin-top: 18px;">
        <button class="btn-emas" id="btn-semak-timeline" style="padding: 10px 28px;">
          ✓ Semak Jawapan
        </button>
        <button class="btn-outline" id="btn-reset-timeline">
          ↺ Reset
        </button>
      </div>

      <!-- Area untuk keputusan (diisi selepas semak) -->
      <div id="timeline-result-area" style="margin-top: 16px;"></div>
    </div>
  `;
}

// ============================================================
// Bina HTML untuk satu item Timeline
// ============================================================
function buildItemHTML(item, index) {
  return `
    <div class="timeline-item"
         draggable="true"
         data-index="${index}"
         data-year="${item.year}"
         data-event="${escapeHtml(item.event)}">
      <span class="year-tag">${item.year}</span>
      <span>${escapeHtml(item.event)}</span>
    </div>
  `;
}

// ============================================================
// Pasang event listeners untuk Drag & Drop
// ============================================================
function attachDragListeners() {
  // --- Event pada setiap item di Bank ---
  bankEl.querySelectorAll('.timeline-item').forEach(attachItemEvents);
}

function attachItemEvents(itemEl) {
  // Drag Start
  itemEl.addEventListener('dragstart', function(e) {
    draggedEl = this;
    draggedIndex = parseInt(this.dataset.index, 10);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', draggedIndex);
    this.style.opacity = '0.5';
  });

  // Drag End
  itemEl.addEventListener('dragend', function() {
    this.style.opacity = '1';
    draggedEl = null;
    draggedIndex = null;
  });

  // Klik untuk tambah ke drop zone (alternatif drag untuk mobile)
  itemEl.addEventListener('click', function handleItemClick() {
    if (isCompleted) return;
    moveItemToDropZone(this);
  });
}

// ============================================================
// Drop Zone — Event Listeners
// ============================================================
function setupDropZone() {
  if (!dropZoneEl) return;

  dropZoneEl.addEventListener('dragover', function(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    this.classList.add('drag-over');
  });

  dropZoneEl.addEventListener('dragleave', function() {
    this.classList.remove('drag-over');
  });

  dropZoneEl.addEventListener('drop', function(e) {
    e.preventDefault();
    this.classList.remove('drag-over');

    if (draggedEl && isCompleted === false) {
      moveItemToDropZone(draggedEl);
    }
  });
}

// ============================================================
// Pindah item dari Bank ke Drop Zone
// ============================================================
function moveItemToDropZone(itemEl) {
  if (isCompleted) return;

  // Buang placeholder jika ada
  const placeholder = dropZoneEl.querySelector('.drop-placeholder');
  if (placeholder) placeholder.remove();

  // Klona dan dipindahkan item ke drop zone
  const clone = itemEl.cloneNode(true);
  clone.dataset.source = 'dropzone';

  // Pasang listener untuk klik kembali (balik ke bank)
  clone.addEventListener('click', function() {
    if (isCompleted) return;
    moveItemToBank(this);
  });

  // Tambah ke drop zone
  dropZoneEl.appendChild(clone);

  // Buang dari bank
  itemEl.remove();

  // Semakan: jika bank kosong, disable "Semak" butang hanya jika semua sudah di drop zone
  updateSemakButton();
}

// ============================================================
// Pindah item kembali dari Drop Zone ke Bank
// ============================================================
function moveItemToBank(itemEl) {
  // Klona dan beri semula event listeners
  const clone = itemEl.cloneNode(true);
  delete clone.dataset.source;
  attachItemEvents(clone);

  // Tambah kembali ke bank
  bankEl.appendChild(clone);

  // Buang dari drop zone
  itemEl.remove();

  // Jika drop zone kosong, tunjukkan placeholder semula
  if (dropZoneEl.children.length === 0) {
    dropZoneEl.innerHTML = '<span class="drop-placeholder">Lepaskan item di sini untuk susun...</span>';
  }

  updateSemakButton();
}

// ============================================================
// Kemas kini status butang Semak
// ============================================================
function updateSemakButton() {
  const btnSemak = containerEl.querySelector('#btn-semak-timeline');
  if (!btnSemak) return;

  const itemsInDropZone = dropZoneEl.querySelectorAll('.timeline-item').length;
  const totalItems = shuffledItems.length;

  // Aktifkan butang Semak hanya apabila semua item sudah di drop zone
  btnSemak.disabled = itemsInDropZone < totalItems;
  btnSemak.style.opacity = btnSemak.disabled ? '0.5' : '1';
  btnSemak.style.cursor = btnSemak.disabled ? 'not-allowed' : 'pointer';
}

// ============================================================
// Validasi jawapan Timeline
// Bandingkan urutan murid dengan urutan betul (tahun ascending)
// ============================================================
function validateTimeline() {
  if (isCompleted) return;
  isCompleted = true;

  // Dapatkan urutan murid dari drop zone
  const dropItems = dropZoneEl.querySelectorAll('.timeline-item');
  const muridOrder = [];
  dropItems.forEach((item) => {
    muridOrder.push({
      year: parseInt(item.dataset.year, 10),
      event: item.dataset.event
    });
  });

  // Urutan betul: sort mengikut tahun ascending
  const correctOrder = [...currentItems].sort((a, b) => a.year - b.year);

  // Bandingkan: semak jika setiap posisi matching tahun
  let isBetul = true;
  let skorItem = 0; // Skor berdasarkan bilangan item yang betul posisi

  muridOrder.forEach((item, idx) => {
    const itemEl = dropItems[idx];
    if (item.year === correctOrder[idx].year) {
      // Posisi betul — tandai hijau
      itemEl.style.borderColor = '#27AE60';
      itemEl.style.background = 'rgba(39, 174, 96, 0.2)';
      skorItem++;
    } else {
      // Posisi salah — tandai merah
      isBetul = false;
      itemEl.style.borderColor = '#E74C3C';
      itemEl.style.background = 'rgba(231, 76, 60, 0.15)';
    }
  });

  // Hitung skor: (bilangan betul / total) × 100
  const skor = Math.round((skorItem / currentItems.length) * 100);

  // Tunjukkan keputusan
  showTimelineResult(isBetul, skor, correctOrder);

  // Panggil callback selesai
  if (onCompleteCb) {
    onCompleteCb({ isBetul, skor, correctOrder });
  }
}

// ============================================================
// Tunjukkan keputusan Timeline
// ============================================================
function showTimelineResult(isBetul, skor, correctOrder) {
  const resultArea = containerEl.querySelector('#timeline-result-area');
  if (!resultArea) return;

  // Bina HTML urutan betul sebagai referensi
  const correctHTML = correctOrder.map(item =>
    `<span style="display:inline-block; background:#D4AF37; color:#fff; padding:4px 10px; border-radius:5px; font-size:0.78rem; margin:3px;">
      <strong>${item.year}</strong> — ${escapeHtml(item.event)}
    </span>`
  ).join(' ➜ ');

  const statusClass = isBetul ? 'betul' : 'salah';
  const statusIkon = isBetul ? '🎉' : '📚';
  const statusTeks = isBetul
    ? 'Betul! Anda berjaya menyusun garis masa dengan sempurna!'
    : `Tidak sempurna (Skor: ${skor}%). Semakan urutan betul di bawah:`;

  resultArea.innerHTML = `
    <div class="timeline-result ${statusClass}">
      ${statusIkon} ${statusTeks}
    </div>
    <div style="margin-top: 12px; padding: 12px; background: rgba(245,230,211,0.6); border-radius: 8px;">
      <div style="font-size: 0.78rem; color: #6B4226; margin-bottom: 6px; font-weight: 600;">Urutan Betul:</div>
      ${correctHTML}
    </div>
  `;
}

// ============================================================
// Reset Board — Kembalikan semua item ke Bank
// ============================================================
function resetBoard() {
  if (isCompleted) return;

  // Kosongkan drop zone
  dropZoneEl.innerHTML = '<span class="drop-placeholder">Lepaskan item di sini untuk susun...</span>';

  // Isi semula bank dengan item yang dikocok
  bankEl.innerHTML = shuffledItems.map((item, idx) => buildItemHTML(item, idx)).join('');

  // Pasang semula event listeners
  bankEl.querySelectorAll('.timeline-item').forEach(attachItemEvents);

  // Setup drop zone events
  setupDropZone();

  updateSemakButton();
}

// ============================================================
// Fungsi Reset Modul — Bersih semua state
// ============================================================
export function resetTimeline() {
  containerEl = null;
  dropZoneEl = null;
  bankEl = null;
  onCompleteCb = null;
  currentItems = [];
  shuffledItems = [];
  orderedItems = [];
  isCompleted = false;
  draggedEl = null;
  draggedIndex = null;
}

// ============================================================
// UTILITY: Kocok array (Fisher-Yates Shuffle)
// ============================================================
function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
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
