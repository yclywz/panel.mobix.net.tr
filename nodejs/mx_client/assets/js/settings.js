let currentSettings = {};

  if (window.electronAPI.onUpdateStatus) {
    window.electronAPI.onUpdateStatus((status) => {
      const title = document.getElementById('update-status-text');
      const desc = document.getElementById('update-status-desc');
      const actions = document.getElementById('update-actions');
      if (!title) return;

      if (status.type === 'checking') {
        title.textContent = 'Kontrol ediliyor...';
        desc.textContent = 'Sunucu ile iletişim kuruluyor.';
        actions.innerHTML = '<span class="pill purple">Bekleniyor...</span>';
      } else if (status.type === 'available') {
        title.textContent = 'Yeni bir güncelleme mevcut!';
        desc.textContent = 'Versiyon ' + status.version + ' indirilmeye hazır.';
        actions.innerHTML = '<button class="btn btn-primary" onclick="window.electronAPI.downloadUpdate()">İndir</button>';
      } else if (status.type === 'up-to-date') {
        title.textContent = 'Uygulama güncel.';
        desc.textContent = 'Şu anda en son sürümü kullanıyorsunuz.';
        actions.innerHTML = '<button class="btn btn-ghost" onclick="window.electronAPI.checkForUpdates()">Tekrar Kontrol Et</button>';
      } else if (status.type === 'downloading') {
        title.textContent = 'İndiriliyor... %' + status.percent;
        desc.textContent = 'Hız: ' + status.speed + ' KB/s';
        actions.innerHTML = '<span class="pill green">İndiriliyor...</span>';
      } else if (status.type === 'downloaded') {
        title.textContent = 'Güncelleme hazır!';
        desc.textContent = 'Yeni sürüm indirildi. Yüklemek için uygulamayı yeniden başlatın.';
        actions.innerHTML = '<button class="btn btn-primary" onclick="window.electronAPI.installUpdate()">Yeniden Başlat ve Yükle</button>';
      } else if (status.type === 'error') {
        title.textContent = 'Güncelleme hatası!';
        desc.textContent = status.message;
        actions.innerHTML = '<button class="btn btn-ghost" onclick="window.electronAPI.checkForUpdates()">Tekrar Dene</button>';
      }
    });
  }
  // ── Navigation ──────────────────────────────────────────────────────────────
  function switchSection(name) {
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.section === name);
    });
    document.querySelectorAll('.section').forEach(el => {
      el.classList.toggle('active', el.id === 'section-' + name);
    });
  }

  // ── Toggle Label ────────────────────────────────────────────────────────────
  function updateToggleLabel(input, labelId) {
    document.getElementById(labelId).textContent = input.checked ? 'AÇIK' : 'KAPALI';
  }

  // ── Instant Startup Save ────────────────────────────────────────────────────
  async function onStartupToggle(input) {
    updateToggleLabel(input, 'startup-label');
    try {
      const enabled = input.checked;
      const res = await window.electronAPI.saveSettings({ ...currentSettings, startWithWindows: enabled });
      if (res.success) {
        currentSettings = res.settings;
        const pill = document.getElementById('startup-status-pill');
        if (enabled) {
          pill.textContent = '● Kayıtlı';
          pill.className = 'pill green';
        } else {
          pill.textContent = '● Kayıtsız';
          pill.className = 'pill red';
        }
        showToast(enabled ? 'Windows başlangıcına eklendi.' : 'Windows başlangıcından kaldırıldı.');
      } else {
        showToast('Başlangıç ayarı kaydedilemedi!', true);
        input.checked = !enabled; // revert
        updateToggleLabel(input, 'startup-label');
      }
    } catch(e) {
      showToast('Hata: ' + e.message, true);
    }
  }

  // ── Toast ───────────────────────────────────────────────────────────────────
  function showToast(msg, isError = false) {
    const t = document.getElementById('toast');
    t.textContent = (isError ? '✕ ' : '✓ ') + msg;
    t.className = 'toast' + (isError ? ' error' : '') + ' show';
    setTimeout(() => t.className = 'toast', 3000);
  }

  // ── Load Settings ───────────────────────────────────────────────────────────
  async function loadSettingsUI() {
    try {
      currentSettings = await window.electronAPI.getSettings();
      applyToUI(currentSettings);

      // Startup durumu
      const startupStatus = await window.electronAPI.getStartupStatus();
      const pill = document.getElementById('startup-status-pill');
      if (startupStatus.enabled) {
        pill.textContent = '● Kayıtlı';
        pill.className = 'pill green';
      } else {
        pill.textContent = '● Kayıtsız';
        pill.className = 'pill red';
      }

      // App info
      const info = await window.electronAPI.getAppInfo();
      document.getElementById('app-version').textContent = 'v' + info.version;
      document.getElementById('info-version').textContent = info.version;
      document.getElementById('info-electron').textContent = info.electronVersion;
      document.getElementById('info-node').textContent = info.nodeVersion;
      document.getElementById('info-platform').textContent = info.platform + ' (' + info.arch + ')';
      document.getElementById('info-arch').textContent = info.arch;
      document.getElementById('info-userData').textContent = info.userData;
      document.getElementById('info-path').textContent = info.path;

      document.getElementById('footer-status').textContent = 'Son kayıt: ' + new Date().toLocaleTimeString('tr-TR');

    } catch (e) {
      showToast('Ayarlar yüklenemedi: ' + e.message, true);
    }
  }

  function applyToUI(s) {
    // Genel
    setSelectVal('s-language', s.language);

    // Başlangıç
    setCheckbox('s-startWithWindows', s.startWithWindows, 'startup-label');

    // Sunucu
    setInputVal('s-port', s.port);
    setInputVal('s-proxyTimeout', s.proxyTimeout);
    setInputVal('s-minImageWidth', s.minImageWidth);
    setInputVal('s-maxImageMB', Math.round((s.maxImageBytes || 5000000) / 1000000));

    // Görünüm
    setCheckbox('s-fullscreen', s.fullscreen, 'fullscreen-label');

    // Tema
    const isDark = (s.theme === 'dark');
    const darkCb = document.getElementById('s-darkmode');
    if (darkCb) darkCb.checked = isDark;
    const lbl = document.getElementById('theme-label');
    if (lbl) lbl.textContent = isDark ? 'AÇIK' : 'KAPALI';
    applyTheme(s.theme || 'light');
  }

  function setCheckbox(id, val, labelId) {
    const el = document.getElementById(id);
    if (el) {
      el.checked = !!val;
      if (labelId) document.getElementById(labelId).textContent = val ? 'AÇIK' : 'KAPALI';
    }
  }

  function setInputVal(id, val) {
    const el = document.getElementById(id);
    if (el && val !== undefined) el.value = val;
  }

  function setSelectVal(id, val) {
    const el = document.getElementById(id);
    if (el && val) el.value = val;
  }

  // ── Tema Yönetimi ──────────────────────────────────────────────────────────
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
    const cb = document.getElementById('s-darkmode');
    if (cb) cb.checked = (next === 'dark');
    const lbl = document.getElementById('theme-label');
    if (lbl) lbl.textContent = next === 'dark' ? 'AÇIK' : 'KAPALI';
    try {
      await window.electronAPI.saveSettings({ theme: next });
    } catch(e) { console.warn('Tema kaydedilemedi:', e); }
  }

  async function onThemeToggle(input) {
    updateToggleLabel(input, 'theme-label');
    const theme = input.checked ? 'dark' : 'light';
    applyTheme(theme);
    try {
      const res = await window.electronAPI.saveSettings({ theme });
      if (res.success) {
        currentSettings = res.settings;
        showToast(theme === 'dark' ? 'Karanlık mod açıldı.' : 'Aydınlık mod açıldı.');
      }
    } catch(e) { showToast('Tema kaydedilemedi!', true); }
  }

  // ── Save Settings ───────────────────────────────────────────────────────────
  async function saveAllSettings() {
    const newSettings = {
      language:        document.getElementById('s-language').value,
      startWithWindows: document.getElementById('s-startWithWindows').checked,
      port:            parseInt(document.getElementById('s-port').value) || 3456,
      proxyTimeout:    parseInt(document.getElementById('s-proxyTimeout').value) || 30,
      minImageWidth:   parseInt(document.getElementById('s-minImageWidth').value) || 100,
      maxImageBytes:   (parseInt(document.getElementById('s-maxImageMB').value) || 5) * 1000000,
      fullscreen:      document.getElementById('s-fullscreen').checked,
      theme:           document.getElementById('s-darkmode').checked ? 'dark' : 'light',
    };

    try {
      const result = await window.electronAPI.saveSettings(newSettings);
      if (result.success) {
        currentSettings = result.settings;
        showToast('Ayarlar kaydedildi!');

        // Startup pill güncelle
        const pill = document.getElementById('startup-status-pill');
        if (newSettings.startWithWindows) {
          pill.textContent = '● Kayıtlı';
          pill.className = 'pill green';
        } else {
          pill.textContent = '● Kayıtsız';
          pill.className = 'pill red';
        }

        document.getElementById('footer-status').textContent = 'Son kayıt: ' + new Date().toLocaleTimeString('tr-TR');
      } else {
        showToast('Kaydetme başarısız!', true);
      }
    } catch (e) {
      showToast('Hata: ' + e.message, true);
    }
  }

  // ── Reset ───────────────────────────────────────────────────────────────────
  function resetSettings() {
    if (!confirm('Tüm ayarlar varsayılana sıfırlanacak. Emin misiniz?')) return;
    const defaults = {
      port: 3456, fullscreen: true, startWithWindows: false,
      proxyTimeout: 30, minImageWidth: 100, maxImageBytes: 5000000,
      language: 'tr', theme: 'light'
    };
    applyToUI(defaults);
    showToast('Değerler sıfırlandı — kaydetmeyi unutmayın!');
  }

  // ── Init ────────────────────────────────────────────────────────────────────
  loadSettingsUI();
