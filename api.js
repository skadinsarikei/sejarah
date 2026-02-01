// ============================================================
// api.js — Modul Komunikasi API
// Bertanggungjawab: Fetch data dari GAS, sync cloud save,
// dan gunakan localStorage sebagai backup/cache offline.
// ============================================================

// --- URL WEB APP GAS (Ganti dengan URL deploy anda) ---
// Contoh: https://script.google.com/macros/s/AKfyc.../exec
const GAS_URL = 'https://script.google.com/macros/s/AKfycbyOX0S4pBxbg6QSRcb5NqmnAjSxSETrqo1ca8TKolvz0Ci0UpHaw1t6zUvrE0YNEcHg/exec';

// --- KUNCI localStorage untuk caching ---
const CACHE_KEY_DATA = 'sejarah_game_data_cache';
const CACHE_KEY_PROGRESS = 'sejarah_game_progress_';
const CACHE_TIMESTAMP = 'sejarah_game_cache_time';

// Masa cache yang valid (dalam milikenaat) — 1 jam
const CACHE_TTL = 60 * 60 * 1000;

// ============================================================
// Fungsi: Muat semua data permainan (soalan + config + unit)
// Strategi: Cuba fetch dari GAS → jika gagal, guna cache
// ============================================================
export async function loadGameData() {
  // Cuba muat dari cache terlebih dahulu jika cache masih segar
  const cached = getCachedData();
  if (cached) {
    // Muat dari cache tetapi juga refresh di latar belakang
    fetchAndCache(); // Tidak await — jalan di latar belakang
    return cached;
  }

  // Tiada cache segar — fetch dari server
  try {
    const data = await fetchAndCache();
    return data;
  } catch (err) {
    console.warn('[API] Gagal fetch dari server, mencuba cache lama...');
    // Guna cache lama walaupun sudah tamat masa
    const oldCache = getOldCache();
    if (oldCache) {
      showToastNotification('Menggunakan data offline. Sambung internet untuk data terkini.');
      return oldCache;
    }
    // Tiada cache sama sekali
    throw new Error('Gagal muat data. Pastikan sambungan internet dan URL GAS betul.');
  }
}

// ============================================================
// Fungsi: Muat progress murid dari cloud (GAS)
// Jika gagal, guna progress dari localStorage
// ============================================================
export async function loadPlayerProgress(userId) {
  if (!userId) return getLocalProgress(userId);

  try {
    const response = await fetch(`${GAS_URL}?type=load&id=${encodeURIComponent(userId)}`, {
      method: 'GET',
      mode: 'cors'
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const result = await response.json();

    if (result.success && result.data) {
      // Simpan ke localStorage sebagai backup
      saveLocalProgress(userId, result.data.save);
      return result.data.save;
    }

    // Pengguna baru di server — guna localStorage jika ada
    return getLocalProgress(userId);

  } catch (err) {
    console.warn('[API] Gagal muat progress dari cloud:', err.message);
    // Fallback ke localStorage
    return getLocalProgress(userId);
  }
}

// ============================================================
// Fungsi: Simpan progress murid ke cloud (GAS) + localStorage
// Strategi: Simpan ke localStorage DULU (instant),
// kemudian sync ke cloud di latar belakang
// ============================================================
export async function savePlayerProgress(userId, saveData) {
  if (!userId || !saveData) return false;

  // LANGKAH 1: Simpan ke localStorage DULU (tiada tunggu)
  saveLocalProgress(userId, saveData);

  // LANGKAH 2: Sync ke cloud GAS (di latar belakang)
  try {
    const payload = JSON.stringify({ id: userId, save: saveData });

    const response = await fetch(GAS_URL, {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      // Nota: GAS tidak sokong Content-Type: application/json
      // dalam mode CORS, guna text/plain
      body: payload
    });

    const result = await response.json();

    if (result.success) {
      return true; // Sync berjaya
    } else {
      console.warn('[API] Cloud save gagal:', result.error);
      return false;
    }

  } catch (err) {
    console.warn('[API] Gagal sync ke cloud (data selamat di localStorage):', err.message);
    return false; // Gagal sync tetapi localStorage sudah disimpan
  }
}

// ============================================================
// FUNGSI PEMBANTU INTERNAL
// ============================================================

// --- Fetch data dari GAS dan simpan ke cache localStorage ---
async function fetchAndCache() {
  const response = await fetch(`${GAS_URL}?type=data`, {
    method: 'GET',
    mode: 'cors'
  });

  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const result = await response.json();

  if (result.success && result.data) {
    // Simpan ke localStorage cache
    try {
      localStorage.setItem(CACHE_KEY_DATA, JSON.stringify(result.data));
      localStorage.setItem(CACHE_TIMESTAMP, Date.now().toString());
    } catch (e) {
      console.warn('[Cache] Gagal simpan ke localStorage:', e);
    }
    return result.data;
  }

  throw new Error('Server pulangkan respons yang tidak sah.');
}

// --- Dapatkan data dari cache jika masih segar (belum tamat TTL) ---
function getCachedData() {
  try {
    const timestamp = localStorage.getItem(CACHE_TIMESTAMP);
    if (!timestamp) return null;

    const age = Date.now() - parseInt(timestamp, 10);
    if (age > CACHE_TTL) return null; // Cache sudah tamat masa

    const raw = localStorage.getItem(CACHE_KEY_DATA);
    if (!raw) return null;

    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

// --- Dapatkan cache lama (walaupun sudah tamat masa) sebagai fallback ---
function getOldCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY_DATA);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

// --- Simpan progress ke localStorage ---
function saveLocalProgress(userId, saveData) {
  try {
    const key = CACHE_KEY_PROGRESS + userId;
    localStorage.setItem(key, JSON.stringify(saveData));
  } catch (e) {
    console.warn('[Cache] Gagal simpan progress ke localStorage:', e);
  }
}

// --- Muat progress dari localStorage ---
function getLocalProgress(userId) {
  try {
    const key = CACHE_KEY_PROGRESS + userId;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

// --- Notification Toast (diimport dari main.js jika ada) ---
// Fungsi placeholder — akan di-override oleh main.js
function showToastNotification(msg) {
  console.info('[Toast]', msg);
}

// Export fungsi untuk diakses dari luar
export { showToastNotification as _setToast };
