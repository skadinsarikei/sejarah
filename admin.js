// ============================================================
// admin.js — Modul Panel Admin (Data Generator)
// Fungsi: Guru boleh generate JSON soalan mengikut jenis game
// tanpa perlu edit JSON secara manual.
// Password akses: hardcoded sementara waktu di sini.
// ============================================================

// --- PASSWORD ADMIN (Hardcoded sementara waktu) ---
const ADMIN_PASSWORD = 'sekolah';

// --- Referensi DOM ---
let adminOverlayEl = null;
let formContainerEl = null;
let jsonPreviewEl = null;
let statusEl = null;
let selectedGameType = null;

// --- Definisi setiap jenis game dan field yang diperlukan ---
// Struktur: { label, fields: [{name, label, type, placeholder}], builder }
const GAME_TYPES = {
  MCQ: {
    label: '📝 MCQ (Kuiz Objective)',
    fields: [
      { name: 'soalan',  label: 'Soalan',       type: 'text',     placeholder: 'Tuliskan soalan di sini...' },
      { name: 'jawapan', label: 'Jawapan Betul', type: 'text',     placeholder: 'Jawapan yang betul' },
      { name: 'penjelasan', label: 'Penerangan', type: 'textarea', placeholder: 'Jelaskan mengapa jawapan ini betul...' }
    ],
    dynamicRows: {
      label: 'Pilihan Jawapan',
      minRows: 4,
      placeholder: 'Pilihan jawapan (contoh: A, B, C, D)'
    },
    build: buildMCQJson
  },

  MATCHING: {
    label: '🔗 Matching (Padanan)',
    fields: [],
    dynamicRows: {
      label: 'Pasangan (Kiri ↔ Kanan)',
      minRows: 3,
      placeholder: 'Kiri | Kanan (pisahkan dengan |)',
      isTwoColumn: true
    },
    build: buildMatchingJson
  },

  TIMELINE: {
    label: '📅 Timeline (Garis Masa)',
    fields: [],
    dynamicRows: {
      label: 'Peristiwa (Tahun | Peristiwa)',
      minRows: 3,
      placeholder: 'Tahun | Peristiwa (contoh: 1511 | Portugis takluk Melaka)',
      isTwoColumn: true
    },
    build: buildTimelineJson
  },

  FILL_BLANK: {
    label: '✏️ Fill Blank (Isi Tempat Kosong)',
    fields: [
      { name: 'ayat', label: 'Ayat (guna {{jawapan}} untuk tempat kosong)', type: 'textarea', placeholder: 'Contoh: Raja {{Ahmad}} memerintah pada tahun 1500.' },
      { name: 'jawapan', label: 'Jawapan Betul', type: 'text', placeholder: 'Jawapan yang isi tempat kosong' }
    ],
    dynamicRows: {
      label: 'Distractor (Pilihan Salah)',
      minRows: 2,
      placeholder: 'Pilihan salah (contoh: Raja Badu)'
    },
    build: buildFillBlankJson
  },

  CLICK_MAP: {
    label: '🗺️ Click Map (Klik Gambar)',
    fields: [
      { name: 'imgUrl',  label: 'URL Gambar Peta', type: 'text',     placeholder: 'https://example.com/peta.jpg' },
      { name: 'target',  label: 'Nama Target',     type: 'text',     placeholder: 'Contoh: Melaka' },
      { name: 'task',    label: 'Arahan',          type: 'text',     placeholder: 'Contoh: Klik bandar Melaka pada peta' },
      { name: 'x',       label: 'Posisi X (%)',    type: 'number',   placeholder: '45' },
      { name: 'y',       label: 'Posisi Y (%)',    type: 'number',   placeholder: '60' },
      { name: 'radius',  label: 'Radius Klikan (%)', type: 'number', placeholder: '10' }
    ],
    dynamicRows: null,
    build: buildClickMapJson
  },

  HIDDEN_INFO: {
    label: '🔍 Hidden Info (Cari Fakta)',
    fields: [
      { name: 'bgUrl', label: 'URL Gambar Latar', type: 'text', placeholder: 'https://example.com/gambar.jpg' }
    ],
    dynamicRows: {
      label: 'Item tersembunyi (Nama | X% | Y%)',
      minRows: 2,
      placeholder: 'Contoh: Keris | 10 | 20'
    },
    build: buildHiddenInfoJson
  },

  SPEED_RUN: {
    label: '⚡ Speed Run (Lawan Masa)',
    fields: [
      { name: 'masa', label: 'Masa (saat)', type: 'number', placeholder: '30' }
    ],
    dynamicRows: {
      label: 'Soalan Betul/Salah (Soalan | betul/salah)',
      minRows: 3,
      placeholder: 'Contoh: Malaysia merdeka 1957 | betul'
    },
    build: buildSpeedRunJson
  },

  PUZZLE: {
    label: '🧩 Puzzle (Susun Ayat)',
    fields: [
      { name: 'ayat',  label: 'Ayat Sebenar',  type: 'textarea', placeholder: 'Tuliskan ayat yang perlu disusun...' },
      { name: 'petua', label: 'Petua / Klu',   type: 'text',     placeholder: 'Petua untuk membantu murid' }
    ],
    dynamicRows: null,
    build: buildPuzzleJson
  },

  ROLEPLAY: {
    label: '🎭 Roleplay (Pilih Tindakan)',
    fields: [
      { name: 'situasi', label: 'Situasi / Senario', type: 'textarea', placeholder: 'Jelaskan situasi sejarah...' }
    ],
    dynamicRows: {
      label: 'Pilihan Tindakan (Teks | Mata)',
      minRows: 2,
      placeholder: 'Contoh: Lawan penjajah | 5'
    },
    build: buildRoleplayJson
  },

  LEVEL_UP: {
    label: '👾 Level Up (Boss Stage)',
    fields: [
      { name: 'passMark',  label: 'Passing Mark (%)', type: 'number', placeholder: '80' },
      { name: 'bossQ',     label: 'Soalan Boss',      type: 'textarea', placeholder: 'Soalan akhir yang cabar...' },
      { name: 'bossAns',   label: 'Jawapan Boss',     type: 'text',     placeholder: 'Jawapan yang betul' },
      { name: 'badge',     label: 'Nama Lencana',     type: 'text',     placeholder: 'Contoh: Pahlawan Melaka' }
    ],
    dynamicRows: null,
    build: buildLevelUpJson
  }
};

// ============================================================
// Inisializasi Admin Panel — Pasang event listeners
// ============================================================
export function initAdmin() {
  adminOverlayEl = document.getElementById('admin-overlay');
  formContainerEl = document.getElementById('admin-form-container');
  jsonPreviewEl = document.getElementById('json-preview');
  statusEl = document.getElementById('admin-status');

  // Listener: Pilihan game type berubah
  const selectGameType = document.getElementById('select-game-type');
  if (selectGameType) {
    selectGameType.addEventListener('change', function() {
      selectedGameType = this.value;
      renderDynamicForm(selectedGameType);
      updatePreview();
    });

    // Populasi dropdown dengan game types
    populateGameTypeDropdown(selectGameType);

    // Pilih default pertama
    if (selectGameType.options.length > 0) {
      selectedGameType = selectGameType.value;
      renderDynamicForm(selectedGameType);
    }
  }

  // Listener: Butang Generate
  const btnGenerate = document.getElementById('btn-generate');
  if (btnGenerate) {
    btnGenerate.addEventListener('click', handleGenerate);
  }

  // Listener: Butang Copy
  const btnCopy = document.getElementById('btn-copy');
  if (btnCopy) {
    btnCopy.addEventListener('click', handleCopy);
  }

  // Listener: Butang Tutup Admin
  const btnTutup = document.getElementById('btn-tutup-admin');
  if (btnTutup) {
    btnTutup.addEventListener('click', closeAdminPanel);
  }
}

// ============================================================
// Buka Panel Admin (selepas password betul)
// ============================================================
export function openAdminPanel() {
  if (adminOverlayEl) {
    adminOverlayEl.classList.add('active');
  }
}

// ============================================================
// Tutup Panel Admin
// ============================================================
export function closeAdminPanel() {
  if (adminOverlayEl) {
    adminOverlayEl.classList.remove('active');
  }
}

// ============================================================
// Semak Password Admin
// @returns {boolean} — true jika password betul
// ============================================================
export function checkAdminPassword(inputPassword) {
  return inputPassword === ADMIN_PASSWORD;
}

// ============================================================
// Populasi Dropdown Game Type
// ============================================================
function populateGameTypeDropdown(selectEl) {
  Object.keys(GAME_TYPES).forEach((key) => {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = GAME_TYPES[key].label;
    selectEl.appendChild(option);
  });
}

// ============================================================
// Render Borang Dinamik berdasarkan jenis game yang dipilih
// ============================================================
function renderDynamicForm(gameType) {
  if (!formContainerEl || !GAME_TYPES[gameType]) return;

  const config = GAME_TYPES[gameType];
  let html = '';

  // --- Render field tetap (static fields) ---
  config.fields.forEach((field) => {
    const tagName = field.type === 'textarea' ? 'textarea' : 'input';
    const typeAttr = field.type === 'textarea' ? '' : `type="${field.type}"`;

    html += `
      <div class="admin-row">
        <label>${field.label}</label>
        <${tagName} ${typeAttr}
               class="admin-field"
               data-field="${field.name}"
               placeholder="${field.placeholder || ''}"
               ${field.type === 'textarea' ? 'rows="3"' : ''}
        ></${tagName}>
      </div>
    `;
  });

  // --- Render dynamic rows (item yang boleh tambah/hapus) ---
  if (config.dynamicRows) {
    html += `
      <div class="admin-row">
        <label>${config.dynamicRows.label}</label>
        <div id="dynamic-rows-container">
    `;

    // Tambah minimum rows
    for (let i = 0; i < config.dynamicRows.minRows; i++) {
      html += buildDynamicRowHTML(config.dynamicRows, i);
    }

    html += `
        </div>
        <button class="btn-tambah-item" id="btn-tambah-row">+ Tambah Item</button>
      </div>
    `;
  }

  formContainerEl.innerHTML = html;

  // Pasang event listener pada field untuk auto-update preview
  formContainerEl.querySelectorAll('.admin-field, .dynamic-input').forEach((el) => {
    el.addEventListener('input', updatePreview);
  });

  // Listener: Butang Tambah Row
  const btnTambah = formContainerEl.querySelector('#btn-tambah-row');
  if (btnTambah) {
    btnTambah.addEventListener('click', addDynamicRow);
  }
}

// ============================================================
// Bina HTML untuk satu dynamic row
// ============================================================
function buildDynamicRowHTML(config, index) {
  const placeholder = config.placeholder || '';

  return `
    <div class="admin-item-row" data-row-index="${index}">
      <input type="text"
             class="dynamic-input"
             placeholder="${placeholder}"
             data-row="${index}" />
      <button class="btn-hapus-item" onclick="removeDynamicRow(this)" title="Hapus">✕</button>
    </div>
  `;
}

// ============================================================
// Tambah row baru ke dynamic rows
// ============================================================
function addDynamicRow() {
  const container = formContainerEl.querySelector('#dynamic-rows-container');
  if (!container) return;

  const currentRows = container.querySelectorAll('.admin-item-row');
  const newIndex = currentRows.length;
  const config = GAME_TYPES[selectedGameType]?.dynamicRows;

  if (config) {
    const rowHTML = buildDynamicRowHTML(config, newIndex);
    container.insertAdjacentHTML('beforeend', rowHTML);

    // Pasang event listener pada input baru
    const newInput = container.querySelector(`.admin-item-row[data-row-index="${newIndex}"] .dynamic-input`);
    if (newInput) {
      newInput.addEventListener('input', updatePreview);
    }
  }
}

// ============================================================
// Hapus dynamic row (dipanggil dari HTML onclick)
// ============================================================
window.removeDynamicRow = function(btn) {
  const row = btn.closest('.admin-item-row');
  if (row) {
    // Jangan hapus jika hanya ada 1 row
    const container = row.parentElement;
    if (container.querySelectorAll('.admin-item-row').length <= 1) return;
    row.remove();
    updatePreview();
  }
};

// ============================================================
// Kemas kini Preview JSON apabila form berubah
// ============================================================
function updatePreview() {
  if (!selectedGameType || !jsonPreviewEl) return;

  try {
    const json = generateJSON(selectedGameType);
    jsonPreviewEl.textContent = JSON.stringify(json, null, 2);
  } catch (err) {
    jsonPreviewEl.textContent = '// Lengkapi semua field untuk preview...';
  }
}

// ============================================================
// Handle Butang Generate — Validasi dan update preview
// ============================================================
function handleGenerate() {
  if (!selectedGameType) return;

  try {
    const json = generateJSON(selectedGameType);

    // Validasi: pastikan JSON tidak kosong
    if (!json || Object.keys(json).length === 0) {
      setStatus('⚠️ Lengkapi semua field yang diperlukan.', 'error');
      return;
    }

    jsonPreviewEl.textContent = JSON.stringify(json, null, 2);
    setStatus('✓ JSON berjaya dijana! Klik "Copy" untuk salin.', 'success');

  } catch (err) {
    setStatus('⚠️ Ralat: ' + err.message, 'error');
  }
}

// ============================================================
// Handle Butang Copy — Salin JSON ke clipboard
// ============================================================
async function handleCopy() {
  if (!jsonPreviewEl) return;

  const jsonText = jsonPreviewEl.textContent;
  if (!jsonText || jsonText.startsWith('//')) {
    setStatus('⚠️ Generate JSON dahulu sebelum copy.', 'error');
    return;
  }

  try {
    await navigator.clipboard.writeText(jsonText);
    setStatus('✓ JSON telah disalin ke clipboard! Paste ke Google Sheets.', 'success');
  } catch (err) {
    // Fallback: guna execCommand
    const textarea = document.createElement('textarea');
    textarea.value = jsonText;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    setStatus('✓ JSON telah disalin! (Fallback method)', 'success');
  }
}

// ============================================================
// Isi status mesej
// ============================================================
function setStatus(msg, type) {
  if (!statusEl) return;
  statusEl.textContent = msg;
  statusEl.style.color = type === 'error' ? '#E74C3C' : '#27AE60';
}

// ============================================================
// Generate JSON mengikut jenis game yang dipilih
// ============================================================
function generateJSON(gameType) {
  const config = GAME_TYPES[gameType];
  if (!config || !config.build) throw new Error('Jenis game tidak dikenali.');
  return config.build();
}

// ============================================================
// Dapatkan nilai dari static field
// ============================================================
function getFieldValue(fieldName) {
  const el = formContainerEl.querySelector(`.admin-field[data-field="${fieldName}"]`);
  return el ? el.value.trim() : '';
}

// ============================================================
// Dapatkan array nilai dari dynamic rows
// ============================================================
function getDynamicRowValues() {
  const inputs = formContainerEl.querySelectorAll('.dynamic-input');
  const values = [];
  inputs.forEach((input) => {
    if (input.value.trim()) {
      values.push(input.value.trim());
    }
  });
  return values;
}

// ============================================================
// BUILDER FUNCTIONS — Bina JSON untuk setiap jenis game
// ============================================================

function buildMCQJson() {
  const soalan = getFieldValue('soalan');
  const jawapan = getFieldValue('jawapan');
  const penjelasan = getFieldValue('penjelasan');
  const pilihan = getDynamicRowValues();

  return {
    q: soalan,
    opt: pilihan,
    ans: jawapan,
    expl: penjelasan
  };
}

function buildMatchingJson() {
  const rows = getDynamicRowValues();
  const pairs = rows.map((row) => {
    const parts = row.split('|').map(s => s.trim());
    return { left: parts[0] || '', right: parts[1] || '' };
  });

  return { pairs };
}

function buildTimelineJson() {
  const rows = getDynamicRowValues();
  const items = rows.map((row) => {
    const parts = row.split('|').map(s => s.trim());
    return { year: parseInt(parts[0], 10) || 0, event: parts[1] || '' };
  });

  // Sort mengikut tahun untuk reference
  items.sort((a, b) => a.year - b.year);

  return { items };
}

function buildFillBlankJson() {
  const ayat = getFieldValue('ayat');
  const jawapan = getFieldValue('jawapan');
  const distractors = getDynamicRowValues();

  return {
    text: ayat,
    answer: jawapan,
    distractors: distractors
  };
}

function buildClickMapJson() {
  const imgUrl = getFieldValue('imgUrl');
  const target = getFieldValue('target');
  const task = getFieldValue('task');
  const x = parseFloat(getFieldValue('x')) || 0;
  const y = parseFloat(getFieldValue('y')) || 0;
  const radius = parseFloat(getFieldValue('radius')) || 10;

  return {
    img: imgUrl,
    target: { name: target, x, y, radius },
    task: task
  };
}

function buildHiddenInfoJson() {
  const bgUrl = getFieldValue('bgUrl');
  const rows = getDynamicRowValues();
  const items = rows.map((row) => {
    const parts = row.split('|').map(s => s.trim());
    return {
      name: parts[0] || '',
      x: parseFloat(parts[1]) || 0,
      y: parseFloat(parts[2]) || 0
    };
  });

  return { bg: bgUrl, items };
}

function buildSpeedRunJson() {
  const masa = parseInt(getFieldValue('masa'), 10) || 30;
  const rows = getDynamicRowValues();
  const set = rows.map((row) => {
    const parts = row.split('|').map(s => s.trim());
    return {
      q: parts[0] || '',
      a: (parts[1] || 'betul').toLowerCase() === 'betul'
    };
  });

  return { time: masa, set };
}

function buildPuzzleJson() {
  const ayat = getFieldValue('ayat');
  const petua = getFieldValue('petua');

  return { sentence: ayat, hint: petua };
}

function buildRoleplayJson() {
  const situasi = getFieldValue('situasi');
  const rows = getDynamicRowValues();
  const choices = rows.map((row) => {
    const parts = row.split('|').map(s => s.trim());
    return {
      txt: parts[0] || '',
      pts: parseInt(parts[1], 10) || 0
    };
  });

  return { situation: situasi, choices };
}

function buildLevelUpJson() {
  const passMark = parseInt(getFieldValue('passMark'), 10) || 80;
  const bossQ = getFieldValue('bossQ');
  const bossAns = getFieldValue('bossAns');
  const badge = getFieldValue('badge');

  return {
    pass_mark: passMark,
    boss_q: { q: bossQ, ans: bossAns },
    badge: badge
  };
}
