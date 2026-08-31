let veriSayisi = 0;
let baglantilar = {};

// ── Bağlantı geldi ──
window.electronAPI.onBaglanti((data) => {
    baglantilar[data.id] = { ...data, online: true };
    baglantiListesiGuncelle();
});

// ── Bağlantı kesildi ──
window.electronAPI.onAyrildi((data) => {
    if (baglantilar[data.id]) {
        baglantilar[data.id].online = false;
        baglantilar[data.id].ayrilmaZamani = data.zaman;
    }
    baglantiListesiGuncelle();
});

// ── Yeni veri geldi ──
window.electronAPI.onYeniVeri((data) => {
    veriSayisi++;
    document.getElementById('empty-state')?.remove();
    document.getElementById('total-counter').textContent = `${veriSayisi} paket`;
    veriKarti(data);
});

function baglantiListesiGuncelle() {
    const liste = document.getElementById('connections-list');
    const ids = Object.keys(baglantilar);
    const aktif = ids.filter(id => baglantilar[id].online).length;
    document.getElementById('conn-count').textContent = aktif;

    if (ids.length === 0) {
        liste.innerHTML = '<div style="font-size:10px; color: var(--text2); text-align:center; margin-top:20px;">Henüz bağlantı yok</div>';
        return;
    }

    liste.innerHTML = ids.reverse().map(id => {
        const c = baglantilar[id];
        return `
          <div class="conn-item ${c.online ? '' : 'disconnected'}">
            <div class="conn-id">${id.substring(0, 16)}...</div>
            <div class="conn-time">Bağlandı: ${c.zaman}</div>
            <span class="conn-badge ${c.online ? 'online' : 'offline'}">
              ${c.online ? '● Bağlı' : '○ Ayrıldı'}
            </span>
          </div>
        `;
    }).join('');
}

function veriKarti(data) {
    const stream = document.getElementById('data-stream');
    const card = document.createElement('div');
    card.className = 'data-card';

    const satirlar = Object.entries(data)
        .filter(([k]) => k !== 'socketId' && k !== 'zaman')
        .map(([k, v]) => `
          <div class="data-row">
            <span class="data-key">${k}</span>
            <span class="data-val">${typeof v === 'object' ? JSON.stringify(v) : v}</span>
          </div>
        `).join('');

    card.innerHTML = `
        <div class="data-card-header">
          <div class="data-card-meta">
            <span class="data-number">#${String(veriSayisi).padStart(4, '0')}</span>
            <span class="data-socket">${(data.socketId || '').substring(0, 12)}...</span>
          </div>
          <span class="data-time">${data.zaman}</span>
        </div>
        <div class="data-card-body">${satirlar}</div>
      `;

    stream.insertBefore(card, stream.firstChild);
}

function webeSend() {
    const input = document.getElementById('send-input');
    if (!input.value.trim()) return;
    window.electronAPI.webeSend({
        mesaj: input.value,
        zaman: new Date().toLocaleTimeString('tr-TR')
    });
    input.value = '';
}

function temizle() {
    veriSayisi = 0;
    document.getElementById('data-stream').innerHTML = `
        <div class="empty-state" id="empty-state">
          <div class="empty-icon">⚡</div>
          <div class="empty-text">Veri bekleniyor...</div>
        </div>
      `;
    document.getElementById('total-counter').textContent = '0 paket';
}

// Enter ile gönder
document.getElementById('send-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') webeSend();
});

// ── Tema Yönetimi ────────────────────────────────────────────────────────────
let _currentTheme = 'light';

function applyTheme(theme) {
    _currentTheme = theme || 'light';
    document.documentElement.setAttribute('data-theme', _currentTheme);
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) btn.textContent = _currentTheme === 'dark' ? '🌙' : '☀️';
}

async function toggleTheme() {
    const next = _currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
        await window.electronAPI.saveSettings({ theme: next });
    } catch (e) { console.warn('Tema kaydedilemedi:', e); }
}

// Ayarlar güncellenince tema da güncelle
window.electronAPI.onSettingsUpdated((settings) => {
    if (settings.theme && settings.theme !== _currentTheme) {
        applyTheme(settings.theme);
    }
    // Toast bildirimi
    const toast = document.createElement('div');
    toast.style.cssText = `
      position:fixed; bottom:24px; right:24px;
      background: var(--bg2); border: 1px solid var(--accent);
      border-radius:8px; padding:12px 18px; font-size:10px;
      color: var(--accent); z-index:9999; animation:slideIn .3s ease;
      box-shadow: 0 4px 20px var(--shadow);
    `;
    toast.textContent = '✔ Ayarlar kaydedildi';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
});

// Başlangıçta kayıtlı temayı uygula
(async () => {
    try {
        const s = await window.electronAPI.getSettings();
        applyTheme(s.theme || 'light');
    } catch (e) { }
})();