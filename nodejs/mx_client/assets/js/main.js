let veriSayisi = 0;
let baglantilar = {};
let httpOlaySayisi = 0;
const _seenEventIds = new Set();
let _clearedMaxId = 0;
let _maxSeenId = 0;
let _qsDismissed = false;
let _selftestBusy = false;
let _lastServerStart = 0;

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
    hideQuickstart();
    document.getElementById('empty-state')?.remove();
    document.getElementById('total-counter').textContent = `${veriSayisi} paket`;
    veriKarti(data);
});

// ── Sunucu aksiyon sonucu ──
if (window.electronAPI.onActionResult) {
    window.electronAPI.onActionResult((r) => {
        const el = document.getElementById('action-result');
        if (el) {
            const label = { 'clear-cache': 'Önbellek', 'pool-warm': 'Tarayıcı açma', 'pool-close': 'Tarayıcı kapatma' }[r.action] || r.action;
            el.textContent = r.ok ? `✔ ${label} tamam${r.cleared !== undefined ? ` (${r.cleared} kayıt)` : ''}` : `✖ ${label}: ${r.message || 'hata'}`;
        }
        refreshServerInfo();
    });
}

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
    httpOlaySayisi = 0;
    // Sunucu tamponundaki eski olaylar geri gelmesin: temizleme çizgisini hatırla
    _clearedMaxId = _maxSeenId;
    _qsDismissed = false;
    const qs = document.getElementById('quickstart');
    if (qs) qs.style.display = 'flex';
    document.getElementById('data-stream').querySelectorAll('.data-card').forEach(el => el.remove());
    document.getElementById('total-counter').textContent = '0 paket';
    const hc = document.getElementById('http-counter');
    if (hc) hc.textContent = '0 olay';
    if (!document.getElementById('empty-state')) {
        const d = document.createElement('div');
        d.className = 'empty-state';
        d.id = 'empty-state';
        d.innerHTML = '<div class="empty-icon">⚡</div><div class="empty-text">Veri bekleniyor...</div>';
        document.getElementById('data-stream').appendChild(d);
    }
}

function hideQuickstart() {
    const qs = document.getElementById('quickstart');
    if (qs) qs.style.display = 'none';
}

function dismissQuickstart() {
    _qsDismissed = true;
    hideQuickstart();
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
    if (!settings) return;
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

// Başlangıçta kayıtlı temayı + sunucu bilgisini uygula
(async () => {
    try {
        const s = await window.electronAPI.getSettings();
        applyTheme(s.theme || 'light');
    } catch (e) { }
    refreshServerInfo();
    setInterval(refreshServerInfo, 5000);
})();

async function refreshServerInfo() {
    try {
        const info = await window.electronAPI.getServerInfo();
        if (!info) return;
        _lastServerInfo = info;
        const portLine = document.getElementById('server-port-line');
        if (portLine) portLine.textContent = 'Çalışıyor : ' + info.port;
        const statsLine = document.getElementById('server-stats-line');
        if (statsLine) {
            const pool = info.pool || {};
            const renders = pool.renders ?? pool.renderCount ?? 0;
            const browser = pool.browserAlive ? 'tarayıcı açık' : 'tarayıcı kapalı';
            const cache = info.cacheSize ?? 0;
            statsLine.textContent =
                `${info.connections} aktif bağlantı · ${info.requests} istek · ${info.errors || 0} hata · önbellek ${cache} · dynamic ${renders} (${browser}) · v${info.version}`;
            statsLine.title = `Detay için 📊 butonuna tıklayın`;
        }
        if (_statsOpen) renderStatsDetail(false);
        // Sunucu yeniden başladıysa olay id'leri sıfırlanır → görülenleri temizle
        if (info.serverStartedAt && info.serverStartedAt !== _lastServerStart) {
            _lastServerStart = info.serverStartedAt;
            _seenEventIds.clear();
        }
        renderHttpEvents(info.recent || []);
        renderHealthBox(info);
        renderMiniStats(info);
        renderRecentSites(info.recent || []);
    } catch (e) { }
}

const ROUTE_ICON = {
    'proxy': '🌐', 'verify-images': '🖼️', 'download-zip': '📦',
    'electron-file': '📥', 'proxy-image': '🖼️', 'cache': '🧹', 'pool': '🔥',
    'health': '💚', 'profiles-get': '👥', 'profiles-set': '👥'
};

function fmtClock(t) {
    try {
        return new Date(t).toLocaleTimeString('tr-TR');
    } catch (e) {
        return '';
    }
}

function renderHttpEvents(recent) {
    if (!Array.isArray(recent) || !recent.length) return;
    const stream = document.getElementById('data-stream');
    if (!stream) return;
    // Yüksek-su işareti: sunucu tamponu temizlenmediği için eski id'leri yoksay
    (recent || []).forEach(ev => {
        if (ev && typeof ev.id === 'number' && ev.id > _maxSeenId) _maxSeenId = ev.id;
    });
    // Temizleme çizgisinin üstündekiler + daha önce işlenmeyenler
    const fresh = recent.filter(ev => ev && ev.id > _clearedMaxId && !_seenEventIds.has(ev.id));
    if (!fresh.length) return;
    // Aynı içerikli art arda olayları grupla (örn. 15× "0/1 geçerli")
    const groups = [];
    fresh.slice().reverse().forEach(ev => {
        _seenEventIds.add(ev.id);
        httpOlaySayisi++;
        const key = `${ev.route}|${ev.text}|${ev.ok}`;
        const g = groups[groups.length - 1];
        if (g && g.key === key) g.items.push(ev);
        else groups.push({ key, items: [ev] });
    });
    // Set şişmesin: tampon dışı kalan eski id'leri buda
    if (_seenEventIds.size > 300) {
        const floor = _maxSeenId - 100;
        for (const id of _seenEventIds) {
            if (id < floor) _seenEventIds.delete(id);
        }
    }
    let added = 0;
    groups.forEach(g => {
        const ev = g.items[0];
        const n = g.items.length;
        added++;
        const card = document.createElement('div');
        card.className = 'data-card';
        const icon = ROUTE_ICON[ev.route] || '•';
        const lastT = n > 1 ? ` → ${fmtClock(g.items[n - 1].t)}` : '';
        card.innerHTML = `
        <div class="data-card-header">
          <div class="data-card-meta">
            <span class="data-number">${icon} ${escHtml(ev.route || '')}</span>
            <span class="data-val">${escHtml(ev.text || '')}${ev.ms != null ? ` · ${ev.ms}ms` : ''}${n > 1 ? ` <b>×${n}</b>` : ''}</span>
          </div>
          <span class="data-time">${fmtClock(ev.t)}${lastT}${ev.ok === false ? ' · ✖' : ''}</span>
        </div>`;
        if (ev.ok === false) card.style.borderColor = 'var(--accent2)';
        stream.insertBefore(card, stream.firstChild);
    });
    if (added > 0) {
        hideQuickstart();
        document.getElementById('empty-state')?.remove();
        const hc = document.getElementById('http-counter');
        if (hc) hc.textContent = `${httpOlaySayisi} olay`;
        // Akışı şişirmemek için en eski HTTP kartlarını buda (en fazla 60)
        const cards = stream.querySelectorAll('.data-card');
        if (cards.length > 80) {
            for (let i = 80; i < cards.length; i++) cards[i].remove();
        }
    }
}

function renderHealthBox(info) {
    const box = document.getElementById('health-box');
    if (!box) return;
    const st = info.settings || {};
    const portMoved = info.wantedPort !== info.port;
    const rows = [
        ['🔌 Port', `${info.port}${portMoved ? ` (ayar ${info.wantedPort} doluydu)` : ''}`, portMoved ? 'warn' : 'ok'],
        ['🔑 Token', st.tokenSet ? 'Korumalı' : 'Açık mod', st.tokenSet ? 'ok' : 'warn'],
        ['🌍 Domain', (st.allowedDomains || 0) === 0 ? 'Açık mod' : `${st.allowedDomains} adet`, (st.allowedDomains || 0) === 0 ? 'warn' : 'ok'],
        ['🌐 Tarayıcı', (info.pool || {}).browserAlive ? 'Açık' : 'Kapalı (normal)', (info.pool || {}).browserAlive ? 'ok' : ''],
        ['📤 Yükleme', st.uploadOn ? 'Tanımlı' : 'Kapalı', '']
    ];
    box.innerHTML = rows.map(([k, v, c]) =>
        `<div class="health-row"><span>${k}</span><span class="hv ${c}">${escHtml(v)}</span></div>`
    ).join('');
}

function renderMiniStats(info) {
    const el = document.getElementById('mini-stats');
    if (!el) return;
    const errs = info.errors || 0;
    const reqs = info.requests || 0;
    const rate = reqs > 0 ? Math.round(errs / reqs * 100) : 0;
    // En çok istek alan domain (son olaylardan)
    const counts = {};
    (info.recent || []).forEach(ev => {
        if (ev && ev.route === 'proxy' && ev.ok !== false) {
            const host = String(ev.text || '').split(' ')[0];
            if (host) counts[host] = (counts[host] || 0) + 1;
        }
    });
    const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    el.innerHTML = `
      <div class="mini-stat"><div class="k">İstek</div><div class="v">${reqs}</div></div>
      <div class="mini-stat"><div class="k">Hata %</div><div class="v" style="${rate > 10 ? 'color:var(--accent2)' : ''}">%${rate}</div></div>
      <div class="mini-stat"><div class="k">Önbellek hit</div><div class="v">${info.cacheHits || 0}</div></div>
      <div class="mini-stat"><div class="k">Top site</div><div class="v" style="font-size:10px;word-break:break-all;">${top ? escHtml(top) + ` (${counts[top]})` : '—'}</div></div>`;
}

function renderRecentSites(recent) {
    const el = document.getElementById('recent-sites');
    if (!el) return;
    const seen = [];
    const used = new Set();
    (recent || []).forEach(ev => {
        if (ev && ev.route === 'proxy' && ev.ok !== false) {
            const host = String(ev.text || '').split(' ')[0];
            if (host && !used.has(host) && seen.length < 5) {
                used.add(host);
                seen.push({ host, t: ev.t });
            }
        }
    });
    if (!seen.length) {
        el.innerHTML = '<div class="conn-hint">Henüz proxy isteği yok</div>';
        return;
    }
    el.innerHTML = seen.map(s =>
        `<div class="recent-site" title="Kopyalamak için tıkla" onclick="copyText('${escHtml(s.host)}')">
           <span class="u">${escHtml(s.host)}</span><span class="t">${fmtClock(s.t)}</span>
         </div>`
    ).join('');
}

function copyText(t) {
    try {
        navigator.clipboard.writeText(t);
    } catch (e) { }
}

function copySnippet(id) {
    const el = document.getElementById(id);
    if (el) copyText(el.innerText);
}

async function serverAction(action) {
    const slot = document.getElementById('action-result');
    if (slot) slot.textContent = '…';
    try {
        const r = await window.electronAPI.serverAction(action);
        if (slot) {
            if (action === 'open-logs') slot.textContent = r && r.ok ? '✔ Log klasörü açıldı' : `✖ ${r.message || 'hata'}`;
            else if (r && r.ok && r.sent) slot.textContent = '… sunucu yanıtı bekleniyor';
            else if (slot && !(r && r.ok)) slot.textContent = `✖ ${r.message || 'hata'}`;
        }
        setTimeout(refreshServerInfo, 1200);
    } catch (e) {
        if (slot) slot.textContent = '✖ ' + e.message;
    }
}

async function quickHealth() {
    const slot = document.getElementById('quickstart-result');
    const port = (_lastServerInfo && _lastServerInfo.port) || 34561;
    if (slot) slot.textContent = '…';
    try {
        const res = await fetch(`http://localhost:${port}/health`);
        const data = await res.json();
        if (slot) slot.textContent = `✔ Sunucu yanıt veriyor (v${data.version}, port ${data.port}, ${data.stats.requests} istek)`;
        hideQuickstartSoon();
    } catch (e) {
        if (slot) slot.textContent = '✖ Erişilemedi: ' + e.message;
    }
}

function hideQuickstartSoon() {
    setTimeout(() => { if (!_qsDismissed && (veriSayisi > 0 || httpOlaySayisi > 0)) hideQuickstart(); }, 1500);
}

function loadSocketIo(port) {
    return new Promise((resolve, reject) => {
        if (window.io) return resolve();
        const s = document.createElement('script');
        s.src = `http://localhost:${port}/socket.io/socket.io.js`;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('socket.io istemcisi yüklenemedi'));
        document.head.appendChild(s);
    });
}

async function selfTestSocket() {
    const slot = document.getElementById('selftest-result');
    const btn = document.getElementById('selftest-btn');
    if (_selftestBusy) return;
    _selftestBusy = true;
    if (btn) btn.disabled = true;
    if (slot) slot.textContent = 'Bağlanıyor…';
    try {
        const port = (_lastServerInfo && _lastServerInfo.port) || 34561;
        await loadSocketIo(port);
        let token = '';
        try {
            const s = await window.electronAPI.getSettings();
            token = (s && s.proxyToken) || '';
        } catch (e) { }
        const sock = window.io(`http://localhost:${port}`, token ? { auth: { token } } : {});
        await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('zaman aşımı')), 8000);
            sock.on('connect', () => {
                clearTimeout(timer);
                resolve();
            });
            sock.on('connect_error', (e) => {
                clearTimeout(timer);
                reject(new Error((e && e.message) || 'bağlanamadı'));
            });
        });
        sock.emit('webden-veri', { url: 'self-test', mesaj: 'panelden test paketi 👋' });
        if (slot) slot.textContent = '✔ Bağlandı + test paketi gönderildi (listede görünmelisin)';
        setTimeout(() => { try { sock.disconnect(); } catch (e) { } }, 4000);
    } catch (e) {
        if (slot) slot.textContent = '✖ ' + e.message;
    } finally {
        _selftestBusy = false;
        if (btn) btn.disabled = false;
    }
}

// ── Sunucu Detay Modalı ──────────────────────────────────────────────────
let _lastServerInfo = null;
let _statsOpen = false;
let _statsTab = 'genel';
let _statsTimer = null;

const ROUTE_LABELS = {
    'proxy': ['🌐 /proxy', 'Site HTML önizleme proxy’si (iframe buradan beslenir)'],
    'verify-images': ['🖼️ /verify-images', 'Galeri öncesi gerçek boyut/kriter doğrulaması'],
    'download-zip': ['📦 /download-zip', 'Seçili resimlerin ZIP olarak indirilmesi'],
    'electron-file': ['📥 /electron-file', 'Tek resmin WEBP resize öncesi indirilmesi'],
    'proxy-image': ['🖼️ /proxy-image', 'Tek resim proxy (önizleme/thumbnail)'],
    'health': ['💚 /health', 'İzleme ve port keşfi için herkese açık durum ucu'],
    'profiles-get': ['👥 /profiles GET', 'Profil senkronu (okuma)'],
    'profiles-set': ['👥 /profiles POST', 'Profil senkronu (yazma)']
};

function fmtUptime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return `${h}sa ${m}dk`;
    if (m > 0) return `${m}dk ${s}sn`;
    return `${s}sn`;
}

function escHtml(v) {
    return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function openStatsDetail() {
    _statsOpen = true;
    document.getElementById('stats-overlay').style.display = 'flex';
    await refreshStatsDetail(true);
    if (_statsTimer) clearInterval(_statsTimer);
    _statsTimer = setInterval(() => { if (_statsOpen) refreshStatsDetail(false); }, 5000);
}

function closeStatsDetail() {
    _statsOpen = false;
    document.getElementById('stats-overlay').style.display = 'none';
    if (_statsTimer) { clearInterval(_statsTimer); _statsTimer = null; }
}

function switchStatsTab(tab) {
    _statsTab = tab;
    document.querySelectorAll('.stats-tab').forEach(el => el.classList.toggle('active', el.dataset.tab === tab));
    renderStatsDetail(false);
}

async function refreshStatsDetail(force) {
    try {
        const info = await window.electronAPI.getServerInfo();
        if (info) _lastServerInfo = info;
    } catch (e) { }
    renderStatsDetail(force);
}

function copyStatsJson() {
    try {
        navigator.clipboard.writeText(JSON.stringify(_lastServerInfo || {}, null, 2));
    } catch (e) { }
}

function renderStatsDetail() {
    const info = _lastServerInfo;
    const body = document.getElementById('stats-body');
    const sub = document.getElementById('stats-modal-sub');
    if (!info) {
        body.innerHTML = '<div class="stat-note">Sunucu bilgisi alınamadı. Uygulama yeni açılıyorsa birkaç saniye bekleyip ↻ ile yenileyin.</div>';
        return;
    }
    sub.textContent = `v${info.version} · port ${info.port}${info.wantedPort !== info.port ? ` (istenen ${info.wantedPort} doluydu)` : ''} · çalışma süresi ${fmtUptime(info.uptime)}`;

    if (_statsTab === 'genel') {
        const st = info.settings || {};
        body.innerHTML = `
        <div class="stats-grid">
          <div class="stat-card"><div class="k">Aktif bağlantı</div><div class="v">${info.connections}</div>
            <div class="h">Şu an bağlı socket.io istemcisi. Web paneli açıkken genelde 0’dır; veri gönderimi anlık bağlantıyla olur.</div></div>
          <div class="stat-card"><div class="k">Toplam bağlantı</div><div class="v">${info.totalConnections}</div>
            <div class="h">Açılıştan beri kurulan toplam bağlantı + alınan mesaj: <b>${info.messagesIn}</b> paket.</div></div>
          <div class="stat-card"><div class="k">HTTP isteği</div><div class="v">${info.requests}</div>
            <div class="h">Tüm route’ların toplamı. Detay için “İstekler” sekmesi.</div></div>
          <div class="stat-card"><div class="k">Hata</div><div class="v" style="color:${info.errors ? 'var(--accent2)' : 'inherit'}">${info.errors}</div>
            <div class="h">Başarısız istek/doğrulama sayacı. Detay için “Hatalar” sekmesi.</div></div>
        </div>
        <div class="stat-note">
          🔌 <b>Port:</b> ${info.port}${info.wantedPort !== info.port ? ` (ayar ${info.wantedPort} dolu olduğu için otomatik geçildi)` : ''} ·
          ♻️ <b>Yeniden başlatma:</b> ${info.restarts || 0} ·
          🛡️ <b>Canlı:</b> ${info.alive ? 'evet' : 'hayır'}<br>
          🔑 <b>Token:</b> ${st.tokenSet ? 'ayarlı (istekler korumalı)' : 'ayarlı değil (açık mod)'} ·
          🌍 <b>Domain filtresi:</b> ${st.allowedDomains || 0} adet${(st.allowedDomains || 0) === 0 ? ' (açık mod)' : ''} ·
          📤 <b>Yükleme endpoint:</b> ${st.uploadOn ? 'tanımlı' : 'kapalı'}
        </div>`;
    } else if (_statsTab === 'istek') {
        const byRoute = info.byRoute || {};
        const total = info.requests || 0;
        const keys = Object.keys(byRoute).sort((a, b) => byRoute[b] - byRoute[a]);
        if (!keys.length) {
            body.innerHTML = '<div class="stat-note">Henüz istek yok. Panelden bir site yüklediğinizde burada route bazında sayaçlar belirir.</div>';
            return;
        }
        body.innerHTML = keys.map(k => {
            const label = ROUTE_LABELS[k] || ['/' + k, ''];
            const pct = total > 0 ? Math.round(byRoute[k] / total * 100) : 0;
            return `<div class="stat-row"><div><div><b>${escHtml(label[0])}</b></div>
              <div style="font-size:10px;color:var(--text2)">${escHtml(label[1])}</div>
              <div class="stat-bar"><div style="width:${pct}%"></div></div></div>
              <div class="rv">${byRoute[k]} <span style="font-size:10px;color:var(--text2)">(%${pct})</span></div></div>`;
        }).join('') + '<div class="stat-note">Sayaçlar uygulama açılışından beri tutulur; sıfırlamak için uygulamayı yeniden başlatın.</div>';
    } else if (_statsTab === 'hata') {
        const byKey = info.byKey || {};
        const keys = Object.keys(byKey).sort((a, b) => byKey[a] - byKey[b]);
        if (!keys.length) {
            body.innerHTML = `<div class="stat-note">🎉 Kayıtlı hata yok (toplam ${info.errors || 0}). Hata olursa burada hangi uçta ve kaç kez olduğu listelenir; örn. <i>route:proxy</i> = hedef siteye ulaşılamadı.</div>`;
            return;
        }
        body.innerHTML = keys.map(k =>
            `<div class="stat-row"><div>${escHtml(k)}</div><div class="rv">${byKey[k]}</div></div>`
        ).join('') + '<div class="stat-note"><i>route:proxy</i> genelde hedef sitenin kapalı/engelli olmasıdır. Sürekli artıyorsa domain filtresini veya zaman aşımını kontrol edin (Ayarlar → Sunucu).</div>';
    } else if (_statsTab === 'havuz') {
        const pool = info.pool || {};
        body.innerHTML = `
        <div class="stats-grid">
          <div class="stat-card"><div class="k">Resim önbelleği</div><div class="v">${info.cacheSize}</div>
            <div class="h">Doğrulanmış resim boyutu (URL → en/boy). Aynı resim tekrar sorulmaz; 500 kayıt / 30 dk tutulur.</div></div>
          <div class="stat-card"><div class="k">Dynamic render</div><div class="v">${pool.renders || 0}</div>
            <div class="h">Puppeteer ile JS’li sayfa çevirme sayısı. Her biri tek Chromium’da sırayla çalışır.</div></div>
        </div>
        <div class="stat-note">
          🌐 <b>Tarayıcı:</b> ${pool.browserAlive ? 'açık (kullanımda veya 60 sn soğuma süresinde)' : 'kapalı — “tarayıcı kapalı” bir hata değildir; dynamic istek gelince otomatik açılır, 60 sn boş kalınca kapanır.'}<br>
          ⏱️ <b>Zaman aşımı:</b> ${(info.settings || {}).proxyTimeout || 30}sn ·
          ↔️ <b>Min genişlik:</b> ${(info.settings || {}).minImageWidth || 100}px ·
          📦 <b>ZIP limiti:</b> ${(info.settings || {}).zipMaxCount || 100} adet / ${(info.settings || {}).zipMaxMB || 200}MB
        </div>`;
    } else if (_statsTab === 'test') {
        body.innerHTML = `
        <div class="stat-note" style="margin-top:0;margin-bottom:8px;">Uçları doğrudan bu pencereden test eder. 401 = token koruması devrede (normal); 403 = origin/domain engeli.</div>
        <button class="test-btn" id="t-health" onclick="testEndpoint('health')">💚 GET /health <span id="r-health"></span></button>
        <button class="test-btn" id="t-profiles" onclick="testEndpoint('profiles')">👥 GET /profiles <span id="r-profiles"></span></button>
        <button class="test-btn" id="t-settings" onclick="window.electronAPI.openSettings()">⚙️ Ayarları aç (port / token / domain)</button>`;
    }
}

async function testEndpoint(which) {
    const info = _lastServerInfo || {};
    const port = info.port || 34561;
    const slot = document.getElementById(which === 'health' ? 'r-health' : 'r-profiles');
    if (slot) slot.textContent = '…';
    try {
        const res = await fetch(`http://localhost:${port}/${which === 'health' ? 'health' : 'profiles'}`);
        const txt = which === 'health' ? JSON.stringify(await res.json()).substring(0, 120) + '…' : `${(await res.json()).profiles?.length ?? 0} profil`;
        if (slot) slot.innerHTML = res.ok ? ` <span class="ok">✔ ${res.status}</span> <span style="color:var(--text2)">${escHtml(txt)}</span>` : ` <span class="fail">✖ ${res.status}</span>`;
    } catch (e) {
        if (slot) slot.innerHTML = ` <span class="fail">✖ erişilemedi</span>`;
    }
}