<template>
    <Dialog
        v-model:visible="visible"
        maximized
        modal
        :style="{ width: '100vw', height: '100vh' }"
        :breakpoints="{ '1199px': '75vw', '575px': '90vw' }"
        :pt="{
            root: { class: '!border-0 !rounded-none !max-h-screen !h-screen' },
            content: { class: '!p-0 !h-full !w-full' },
            header: { class: '!hidden' },
        }"
    >
        <template #header>
            <div style="display: none"></div>
        </template>
        <div class="sitebot-app">
            <!-- Header -->
            <header class="header relative">
                <button
                    type="button"
                    class="absolute top-4 right-4 text-gray-500 hover:text-gray-800 text-3xl font-semibold leading-none z-50 focus:outline-none transition-colors"
                    @click="webSiteImageModalClose"
                >
                    &times;
                </button>
                <div
                    class="flex flex-wrap gap-3 w-full"
                    style="margin-bottom: 10px !important"
                >
                    <div class="w-[95%] lg:w-[800px]">
                        <div class="header-url">
                            <div class="url-input-wrapper">
                                <span class="url-icon">🌐</span>
                                <input
                                    type="text"
                                    v-model="urlInput"
                                    ref="urlInputRef"
                                    placeholder="Site URL'si girin (örn: example.com)"
                                    autocomplete="off"
                                    @keydown.enter="loadSite()"
                                />
                                <button
                                    class="w-[100px] h-[40px] bg-purple-500 hover:bg-purple-750 text-white font-semibold rounded-md"
                                    @click="loadSite()"
                                >
                                    <span class="btn-icon">🚀</span> Yükle
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="flex-none flex flex-wrap gap-2">
                        <div class="header-actions flex items-center gap-2">
                            <div
                                class="w-[120px] h-[45px] bg-gray-50 border border-gray-300 rounded-md py-1.5 flex items-center gap-1"
                                style="padding: 0px 10px"
                            >
                                <span class="text-sm">🖼️</span>
                                <input
                                    type="number"
                                    v-model="minImgWidth"
                                    placeholder="Min px"
                                    title="Görseller için minimum genişlik (px)"
                                    class="w-full bg-transparent border-0 focus:outline-none focus:ring-0 text-sm p-0"
                                />
                            </div>
                            <button
                                class="w-10 h-10 flex items-center justify-center bg-gray-50 hover:bg-gray-150 active:scale-95 border border-gray-200 text-lg rounded-lg transition-all"
                                :class="{
                                    'bg-purple-100 border-purple-300 text-purple-700':
                                        isAggressiveScan,
                                }"
                                @click="toggleAggressiveScan()"
                                title="Agresif Taramayı Aç/Kapat (API'leri ve Gizli Klasörleri Tarar)"
                                aria-label="Agresif tarama aç/kapat"
                            >
                                <span
                                    v-text="isAggressiveScan ? '🔥' : '❄️'"
                                ></span>
                            </button>
                            <button
                                class="w-10 h-10 flex items-center justify-center bg-gray-50 hover:bg-gray-150 active:scale-95 border border-gray-200 text-lg rounded-lg transition-all"
                                :class="{
                                    'bg-purple-100 border-purple-300 text-purple-700':
                                        isMouseInteractionActive,
                                }"
                                @click="toggleMouseInteraction()"
                                title="Tıklama Özgürlüğü (Fare Etkileşimi Aktif/Pasif)"
                                aria-label="Fare etkileşimi aç/kapat"
                            >
                                <span>🖱️</span>
                            </button>
                            <button
                                class="w-10 h-10 flex items-center justify-center bg-gray-50 hover:bg-gray-150 active:scale-95 border border-gray-200 text-lg rounded-lg transition-all"
                                :class="{
                                    'bg-purple-100 border-purple-300 text-purple-700':
                                        isInspectorActive,
                                }"
                                @click="toggleInspector()"
                                title="Inspector Aç/Kapat"
                                aria-label="Inspector aç/kapat"
                            >
                                <span>🎯</span>
                            </button>
                            <button
                                class="w-10 h-10 flex items-center justify-center bg-gray-50 hover:bg-gray-150 active:scale-95 border border-gray-200 text-lg rounded-lg transition-all hover:text-red-500"
                                @click="clearSelection()"
                                title="Seçimi Temizle"
                                aria-label="Seçimi temizle"
                            >
                                <span>🗑️</span>
                            </button>
                            <button
                                class="h-10 px-3 flex items-center justify-center bg-gray-50 hover:bg-gray-150 active:scale-95 border border-gray-200 text-xs font-semibold rounded-lg transition-all"
                                @click="bulkModalOpen = true"
                                title="Toplu URL tarama (her satıra bir URL)"
                                aria-label="Toplu tarama aç"
                            >
                                📋 Toplu
                            </button>
                        </div>
                    </div>
                </div>
                <div class="flex gap-3">
                    <div class="w-full">
                        <div class="flex flex-wrap items-center gap-2">
                            <label
                                class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-lg border border-[var(--border-color)]"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="searchConfig.imgTags"
                                    @change="updateSearchConfig()"
                                    class="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                                />
                                <span class="text-xs text-[var(--text-primary)]"
                                    >Resimleri (img) ara</span
                                >
                            </label>
                            <label
                                class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-lg border border-[var(--border-color)]"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="searchConfig.aHref"
                                    @change="updateSearchConfig()"
                                    class="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                                />
                                <span class="text-xs text-[var(--text-primary)]"
                                    >&lt;a href="..."&gt; içindeki linkleri
                                    ara</span
                                >
                            </label>
                            <label
                                class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-lg border border-[var(--border-color)]"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="searchConfig.lazyLoadTags"
                                    @change="updateSearchConfig()"
                                    class="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                                />
                                <span class="text-xs text-[var(--text-primary)]"
                                    >(data-src, data-lazy) ara</span
                                >
                            </label>
                            <label
                                class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-lg border border-[var(--border-color)]"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="searchConfig.fancybox"
                                    @change="updateSearchConfig()"
                                    class="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                                />
                                <span class="text-xs text-[var(--text-primary)]"
                                    >Fancybox galerilerini ara</span
                                >
                            </label>
                            <label
                                class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-lg border border-[var(--border-color)]"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="searchConfig.cssBackground"
                                    @change="updateSearchConfig()"
                                    class="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                                />
                                <span class="text-xs text-[var(--text-primary)]"
                                    >Arkaplan resimleri (background)</span
                                >
                            </label>
                            <button
                                type="button"
                                class="px-3 py-1.5 bg-gray-50 text-gray-650 hover:bg-gray-250 text-xs font-semibold rounded-md border border-gray-205"
                                @click="activeTab = 'settings'"
                                style="padding: 5px 10px"
                            >
                                Daha Fazla
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            <main class="main-content">
                <!-- Preview Area -->
                <div class="preview-container">
                    <div class="preview-header lg:h-[55px]">
                        <span class="preview-status" :class="statusType">
                            <span class="status-dot"></span>
                            <span v-text="statusText"></span>
                        </span>
                        <span class="preview-url" v-text="previewUrl"></span>
                        <span
                            v-show="isOurBackend()"
                            class="preview-socket"
                            :class="{ on: socketConnected }"
                            :title="
                                socketConnected
                                    ? 'Socket bağlı — canlı doğrulama ilerlemesi'
                                    : 'Socket kapalı — tahmini ilerleme'
                            "
                            >●</span
                        >
                        <span
                            v-show="statusType === 'error' && previewUrl"
                            style="display: flex; gap: 6px; margin-left: auto"
                        >
                            <button
                                type="button"
                                class="px-3 py-1.5 bg-gray-50 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-md border border-gray-200"
                                @click="loadSite(previewUrl)"
                                aria-label="Tekrar dene"
                            >
                                ↻ Tekrar Dene
                            </button>
                            <button
                                type="button"
                                class="px-3 py-1.5 bg-gray-50 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-md border border-gray-200"
                                @click="
                                    isDynamicScraping = !isDynamicScraping;
                                    loadSite(previewUrl);
                                "
                                aria-label="Farklı mod ile dene"
                            >
                                🤖 Dinamik ile dene
                            </button>
                        </span>
                        <span
                            v-show="isLoading"
                            style="display: flex; gap: 6px; margin-left: auto"
                        >
                            <button
                                type="button"
                                class="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold rounded-md border border-red-200"
                                @click="cancelScan()"
                                aria-label="Taramayı iptal et"
                            >
                                ✖ İptal
                            </button>
                        </span>
                    </div>
                    <div
                        class="preview-wrapper"
                        @dragover.prevent="draggingOver = true"
                        @dragleave="draggingOver = false"
                        @drop="onPreviewDrop"
                        :class="{ 'drag-over': draggingOver }"
                    >
                        <div class="preview-placeholder" v-show="!showFrame">
                            <div class="placeholder-content">
                                <span class="placeholder-icon">🌐</span>
                                <h2>Site Ön İzleme</h2>
                                <p>
                                    Yukarıdaki URL kutusuna bir site adresi
                                    girin ve "Yükle" butonuna tıklayın<br /><small
                                        >veya bir linki buraya sürükleyip
                                        bırakın 📥</small
                                    >
                                </p>
                            </div>
                        </div>
                        <div class="drop-hint" v-show="draggingOver">
                            📥 Bırak — site yüklenecek
                        </div>
                        <iframe
                            ref="previewFrame"
                            v-show="showFrame"
                            id="previewFrame"
                        ></iframe>
                        <!-- iframe shield: sidebar ile etkileşim sırasında iframe'in click'leri yutmasını engeller -->
                        <div
                            class="iframe-shield"
                            v-show="showFrame && iframeBlocked"
                            @click.prevent
                        ></div>
                    </div>
                </div>

                <!-- Sidebar -->
                <aside
                    class="sidebar"
                    @mouseenter="iframeBlocked = true"
                    @mouseleave="iframeBlocked = false"
                >
                    <div
                        class="sidebar-tabs"
                        style="
                            display: flex;
                            justify-content: space-between;
                            align-items: center;
                            gap: 8px;
                        "
                    >
                        <div style="display: flex; flex: 1">
                            <button
                                class="tab-btn"
                                :class="{ active: activeTab === 'element' }"
                                @click="activeTab = 'element'"
                                style="flex: 1; margin: 0"
                            >
                                📦 Element
                            </button>
                            <button
                                class="tab-btn"
                                :class="{ active: activeTab === 'history' }"
                                @click="activeTab = 'history'"
                                style="flex: 1; margin: 0"
                            >
                                📋 Profil
                            </button>
                            <button
                                class="tab-btn"
                                :class="{ active: activeTab === 'settings' }"
                                @click="activeTab = 'settings'"
                                style="flex: 1; margin: 0"
                            >
                                ⚙️ Arama Kriterleri
                            </button>
                        </div>
                    </div>

                    <!-- Element Tab -->
                    <div
                        class="tab-content"
                        :class="{ active: activeTab === 'element' }"
                    >
                        <div
                            v-show="pickRole"
                            style="
                                background: rgba(124, 58, 237, 0.1);
                                border: 1px solid rgba(124, 58, 237, 0.35);
                                border-radius: 8px;
                                padding: 8px 10px;
                                margin-bottom: 10px;
                                font-size: 12px;
                                color: var(--text-primary);
                            "
                        >
                            <b>🧙 Sihirbaz:</b>
                            <span
                                v-text="
                                    pickHint ||
                                    'Sitede ilgili elemente tıklayın, sonra aşağıdaki role basın'
                                "
                            ></span>
                        </div>
                        <!-- No Selection -->
                        <div class="empty-state" v-show="!hasSelection">
                            <span class="empty-icon">🎯</span>
                            <p>Bir element seçin</p>
                            <small
                                >Site üzerinde bir elemente tıklayarak seçin<br />💡
                                İpucu: <kbd>Ctrl</kbd>+Tık ile çoklu seçim
                                yapabilirsiniz</small
                            >
                        </div>

                        <!-- Single Element Info -->
                        <div
                            class="element-info"
                            v-show="hasSelection && !isMultiSelect"
                        >
                            <div class="info-section">
                                <div
                                    class="d-flex align-items-center justify-content-between"
                                >
                                    <h3 style="margin: 0; margin-bottom: 5px">
                                        📍 Element Seçici
                                    </h3>
                                    <div>
                                        <button
                                            class="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs font-semibold rounded hover:shadow-sm active:scale-95 transition-all mr-1"
                                            style="
                                                margin-right: 5px;
                                                padding: 5px 10px;
                                            "
                                            @click="selectParent()"
                                            title="Üst (Kapsayıcı) Elementi Seç"
                                        >
                                            🔼 Üst
                                        </button>
                                        <button
                                            class="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs font-semibold rounded hover:shadow-sm active:scale-95 transition-all"
                                            style="padding: 5px 10px"
                                            @click="selectChild()"
                                            title="Alt (İç) Elementi Seç"
                                        >
                                            🔽 Alt
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div class="info-section">
                                <div
                                    style="
                                        display: flex;
                                        justify-content: space-between;
                                        align-items: center;
                                        margin-bottom: 5px;
                                    "
                                >
                                    <h3 style="margin: 0">
                                        🤖 AutoScript'e Gönder
                                    </h3>
                                    <span
                                        style="
                                            font-size: 10px;
                                            color: var(--text-muted);
                                        "
                                        >seçili elementi rol olarak al</span
                                    >
                                </div>
                                <div
                                    style="
                                        display: flex;
                                        flex-wrap: wrap;
                                        gap: 5px;
                                        margin-bottom: 6px;
                                    "
                                >
                                    <button
                                        class="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded active:scale-95 transition-all"
                                        :disabled="!!asTesting"
                                        @click="asAssign('card')"
                                        title="Liste sayfasında ürün kartı"
                                    >
                                        📋 Kart
                                    </button>
                                    <button
                                        class="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded active:scale-95 transition-all"
                                        :disabled="!!asTesting"
                                        @click="asAssign('link')"
                                        title="Kart içindeki ürün linki"
                                    >
                                        🔗 Link
                                    </button>
                                    <button
                                        class="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded active:scale-95 transition-all"
                                        :disabled="!!asTesting"
                                        @click="asAssign('name')"
                                        title="Detay sayfasında ürün adı"
                                    >
                                        📝 Ad
                                    </button>
                                    <button
                                        class="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded active:scale-95 transition-all"
                                        :disabled="!!asTesting"
                                        @click="asAssign('category')"
                                        title="Detay sayfasında kategori"
                                    >
                                        🗂️ Kategori
                                    </button>
                                    <button
                                        class="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded active:scale-95 transition-all"
                                        :disabled="!!asTesting"
                                        @click="asAssign('images')"
                                        title="Detay sayfasında galeri"
                                    >
                                        🖼️ Resim
                                    </button>
                                </div>
                                <div
                                    v-show="asTesting"
                                    style="
                                        font-size: 11px;
                                        color: var(--text-muted);
                                    "
                                >
                                    Test ediliyor: {{ asTesting }}…
                                </div>
                                <div
                                    v-show="!asTesting && asMsg"
                                    style="
                                        font-size: 11px;
                                        color: var(--accent-primary);
                                        margin-bottom: 6px;
                                    "
                                    v-text="asMsg"
                                ></div>
                                <div
                                    style="
                                        font-size: 11px;
                                        color: var(--text-secondary);
                                        background: var(--bg-tertiary);
                                        border: 1px solid var(--border-color);
                                        border-radius: 6px;
                                        padding: 6px 8px;
                                        margin-bottom: 6px;
                                        font-family: monospace;
                                        word-break: break-all;
                                    "
                                >
                                    <div>
                                        kart:
                                        <span
                                            v-text="asPick.card || '—'"
                                        ></span>
                                    </div>
                                    <div>
                                        link:
                                        <span
                                            v-text="asPick.link || '—'"
                                        ></span>
                                    </div>
                                    <div>
                                        ad:
                                        <span
                                            v-text="asPick.name || '—'"
                                        ></span>
                                    </div>
                                    <div>
                                        kategori:
                                        <span
                                            v-text="asPick.category || '—'"
                                        ></span>
                                    </div>
                                    <div>
                                        resim:
                                        <span
                                            v-text="asPick.images || '—'"
                                        ></span>
                                    </div>
                                </div>
                                <button
                                    class="w-full px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all"
                                    @click="asGoScript"
                                >
                                    ➕ Scripte Yaz (yeni script aç)
                                </button>
                            </div>

                            <div
                                class="info-section"
                                v-show="
                                    primaryElement?.images &&
                                    primaryElement?.images.length > 0
                                "
                            >
                                <div
                                    style="
                                        display: flex;
                                        justify-content: space-between;
                                        align-items: center;
                                        margin-bottom: 10px;
                                    "
                                >
                                    <h3 style="margin: 0">
                                        🖼️ Görseller (<span
                                            v-text="
                                                getFilteredImages(
                                                    primaryElement?.images,
                                                ).length
                                            "
                                        ></span>
                                        /
                                        <span
                                            v-text="
                                                primaryElement?.images.length
                                            "
                                        ></span
                                        >)
                                    </h3>
                                </div>

                                <!-- Kelime Bazlı Filtre -->
                                <div
                                    style="
                                        background: var(--bg-tertiary);
                                        padding: 8px 10px;
                                        border-radius: 6px;
                                        border: 1px solid var(--border-color);
                                        display: flex;
                                        flex-direction: column;
                                        gap: 4px;
                                        margin-bottom: 12px;
                                    "
                                >
                                    <span
                                        style="
                                            font-size: 12px;
                                            color: var(--text-primary);
                                            font-weight: 600;
                                        "
                                        >🔍 Kelime Bazlı Filtre
                                        <small
                                            class="text-muted"
                                            style="font-weight: normal"
                                            >(Görsellerde ara)</small
                                        ></span
                                    >
                                    <div style="display: flex; gap: 6px">
                                        <input
                                            type="text"
                                            v-model="searchConfig.keywordFilter"
                                            @input="updateSearchConfig()"
                                            class="form-control form-control-sm"
                                            placeholder="Örn: yatak, masa, ön arka..."
                                            style="
                                                background: var(--bg-secondary);
                                                color: var(--text-primary);
                                                border-color: var(
                                                    --border-color
                                                );
                                                font-size: 12px;
                                                flex: 1;
                                            "
                                        />
                                        <button
                                            v-show="searchConfig.keywordFilter"
                                            @click="
                                                searchConfig.keywordFilter = '';
                                                updateSearchConfig();
                                            "
                                            class="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs font-semibold rounded active:scale-95 transition-all"
                                            title="Temizle"
                                        >
                                            ✖
                                        </button>
                                    </div>
                                </div>

                                <!-- İlerleme Çubuğu (Üst Kısma Taşındı) -->
                                <div
                                    class="mb-3 w-full"
                                    v-show="
                                        verifyTotal > 0 &&
                                        verifyProgress < verifyTotal
                                    "
                                >
                                    <div
                                        class="w-full bg-gray-200 rounded-full h-2.5 mb-2 dark:bg-gray-700"
                                    >
                                        <div
                                            class="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                                            :style="{
                                                width:
                                                    (verifyProgress /
                                                        verifyTotal) *
                                                        100 +
                                                    '%',
                                            }"
                                        ></div>
                                    </div>
                                    <p
                                        class="text-xs text-center text-gray-500 mb-2 font-semibold"
                                    >
                                        Taranıyor: {{ verifyProgress }} /
                                        {{ verifyTotal }} resim
                                    </p>
                                </div>

                                <div
                                    style="
                                        max-height: 600px;
                                        overflow-y: auto;
                                        padding-right: 4px;
                                        margin-bottom: 12px;
                                    "
                                    v-show="
                                        getFilteredImages(
                                            primaryElement?.images,
                                        ).length > 0
                                    "
                                >
                                    <div class="images-grid">
                                        <template
                                            v-for="img in getFilteredImages(
                                                primaryElement?.images,
                                            )"
                                            :key="img.src"
                                        >
                                            <div
                                                :class="
                                                    img.width < img.height
                                                        ? 'd-flex justify-content-center'
                                                        : ''
                                                "
                                            >
                                                <PrimeImage
                                                    :src="img.src"
                                                    :alt="img.alt"
                                                    :title="
                                                        img.alt +
                                                        ' (' +
                                                        img.width +
                                                        'x' +
                                                        img.height +
                                                        ')'
                                                    "
                                                    preview
                                                    class="pv-thumb"
                                                    :imageStyle="
                                                        img.width < img.height
                                                            ? 'max-height:115px'
                                                            : ''
                                                    "
                                                    onerror="
                                                        this.parentElement.style.display =
                                                            'none'
                                                    "
                                                />
                                            </div>
                                        </template>
                                    </div>
                                </div>
                                <div
                                    v-show="
                                        getFilteredImages(
                                            primaryElement?.images,
                                        ).length === 0
                                    "
                                    style="
                                        text-align: center;
                                        padding: 15px;
                                        color: var(--text-muted);
                                        font-size: 12px;
                                        background: var(--bg-tertiary);
                                        border-radius: 6px;
                                        border: 1px dashed var(--border-color);
                                        margin-top: 10px;
                                    "
                                >
                                    Eşleşen görsel bulunamadı. Filtreyi
                                    temizlemeyi deneyin.
                                </div>
                            </div>

                            <div
                                class="info-section"
                                v-show="
                                    (primaryElement?.products || []).length > 0
                                "
                            >
                                <div
                                    style="
                                        display: flex;
                                        justify-content: space-between;
                                        align-items: center;
                                        margin-bottom: 10px;
                                    "
                                >
                                    <h3 style="margin: 0">
                                        💰 Ürünler (<span
                                            v-text="
                                                (primaryElement?.products || [])
                                                    .length
                                            "
                                        ></span
                                        >)
                                    </h3>
                                    <div style="display: flex; gap: 6px">
                                        <button
                                            class="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs font-semibold rounded active:scale-95 transition-all"
                                            @click="
                                                downloadProductsCsv(
                                                    primaryElement?.products ||
                                                        [],
                                                )
                                            "
                                            title="CSV indir"
                                        >
                                            ⬇ CSV
                                        </button>
                                        <button
                                            class="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs font-semibold rounded active:scale-95 transition-all"
                                            @click="
                                                copyProductsCsv(
                                                    primaryElement?.products ||
                                                        [],
                                                )
                                            "
                                            title="CSV kopyala"
                                        >
                                            📋
                                        </button>
                                    </div>
                                </div>
                                <div
                                    style="
                                        max-height: 300px;
                                        overflow-y: auto;
                                        border: 1px solid var(--border-color);
                                        border-radius: 6px;
                                    "
                                >
                                    <table
                                        style="
                                            width: 100%;
                                            font-size: 12px;
                                            border-collapse: collapse;
                                        "
                                    >
                                        <thead>
                                            <tr
                                                style="
                                                    background: var(
                                                        --bg-tertiary
                                                    );
                                                    position: sticky;
                                                    top: 0;
                                                "
                                            >
                                                <th
                                                    style="
                                                        text-align: left;
                                                        padding: 6px 8px;
                                                    "
                                                >
                                                    Başlık
                                                </th>
                                                <th
                                                    style="
                                                        text-align: right;
                                                        padding: 6px 8px;
                                                        white-space: nowrap;
                                                    "
                                                >
                                                    Fiyat
                                                </th>
                                                <th
                                                    style="
                                                        padding: 6px 8px;
                                                        width: 36px;
                                                    "
                                                >
                                                    🔗
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <template
                                                v-for="(
                                                    p, pi
                                                ) in primaryElement?.products ||
                                                []"
                                                :key="pi"
                                            >
                                                <tr
                                                    style="
                                                        border-top: 1px solid
                                                            var(--border-color);
                                                    "
                                                >
                                                    <td
                                                        style="padding: 6px 8px"
                                                        v-text="p.title"
                                                    ></td>
                                                    <td
                                                        style="
                                                            padding: 6px 8px;
                                                            text-align: right;
                                                            font-weight: 700;
                                                            white-space: nowrap;
                                                        "
                                                        v-text="p.price"
                                                    ></td>
                                                    <td
                                                        style="
                                                            padding: 6px 8px;
                                                            text-align: center;
                                                        "
                                                    >
                                                        <a
                                                            v-show="p.link"
                                                            href="#"
                                                            @click.prevent="
                                                                navigateToLink(
                                                                    p.link,
                                                                )
                                                            "
                                                            title="Bağlantıyı aç"
                                                            >🔗</a
                                                        >
                                                    </td>
                                                </tr>
                                            </template>
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <!-- Görsel Seçimi Butonu -->
                            <div
                                class="w-full flex flex-col gap-2"
                                v-show="galleryImages.length > 0"
                            >
                                <button
                                    class="w-full px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
                                    @click="galleryModalOpen = true"
                                    :disabled="uploadSelectedImagesLoading"
                                >
                                    Sırala/Seç ve Yükle
                                </button>
                                <div class="flex gap-2 w-full">
                                    <button
                                        class="flex-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
                                        @click="uploadSelectedImages()"
                                        :class="{
                                            'sending d-flex align-items-center':
                                                uploadSelectedImagesLoading,
                                        }"
                                        :disabled="uploadSelectedImagesLoading"
                                    >
                                        <span
                                            v-show="
                                                !uploadSelectedImagesLoading
                                            "
                                            >Hemen Yükle</span
                                        >
                                        <span
                                            v-show="uploadSelectedImagesLoading"
                                            >İşleniyor</span
                                        >
                                    </button>
                                    <button
                                        class="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
                                        @click="downloadZip()"
                                        :class="{
                                            'sending d-flex align-items-center':
                                                downloadZipLoading,
                                        }"
                                        :disabled="downloadZipLoading"
                                    >
                                        <span v-show="!downloadZipLoading"
                                            >ZIP İndir</span
                                        >
                                        <span v-show="downloadZipLoading"
                                            >Hazırlanıyor...</span
                                        >
                                    </button>
                                </div>
                            </div>

                            <div class="info-section mt-20">
                                <h3 class="mb-1">📍 Seçilen Element</h3>

                                <span
                                    class="tag-badge me-2"
                                    v-text="primaryElement?.tagName"
                                ></span>
                                <code v-text="formattedClass"></code>

                                <div
                                    class="info-row"
                                    v-show="primaryElement?.parentLink"
                                >
                                    <label>Parent 🔗:</label>
                                    <code
                                        v-text="
                                            primaryElement?.parentLink || '-'
                                        "
                                    ></code>
                                    <button
                                        class="btn-copy"
                                        @click="
                                            copyToClipboard(
                                                primaryElement?.parentLink,
                                            )
                                        "
                                    >
                                        📋
                                    </button>
                                </div>
                            </div>

                            <div class="info-section">
                                <div
                                    style="
                                        display: flex;
                                        justify-content: space-between;
                                        align-items: center;
                                        margin-bottom: 5px;
                                    "
                                >
                                    <h3 style="margin: 0">🎯 CSS ve Xpath</h3>
                                </div>
                                <div class="selector-box">
                                    <code
                                        v-text="primaryElement?.selector"
                                    ></code>
                                    <button
                                        class="px-2 py-1 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded active:scale-95 transition-all"
                                        @click="
                                            copyToClipboard(
                                                primaryElement?.selector,
                                            )
                                        "
                                    >
                                        📋
                                    </button>
                                </div>
                                <div class="selector-box">
                                    <small>XPath:</small>
                                    <code v-text="primaryElement?.xpath"></code>
                                    <button
                                        class="px-2 py-1 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded active:scale-95 transition-all"
                                        @click="
                                            copyToClipboard(
                                                primaryElement?.xpath,
                                            )
                                        "
                                    >
                                        📋
                                    </button>
                                </div>
                            </div>

                            <div
                                class="info-section"
                                v-show="primaryElement?.links?.length > 0"
                            >
                                <h3>
                                    🔗 Linkler (<span
                                        v-text="
                                            primaryElement?.links?.length || 0
                                        "
                                    ></span
                                    >)
                                </h3>
                                <ul class="links-list">
                                    <template
                                        v-for="link in primaryElement?.links ||
                                        []"
                                        :key="link"
                                    >
                                        <li>
                                            <a
                                                href="#"
                                                @click.prevent="
                                                    navigateToLink(link)
                                                "
                                                class="sidebar-link"
                                                v-text="link"
                                                title="Site içinde aç"
                                            ></a>
                                        </li>
                                    </template>
                                </ul>
                            </div>

                            <div
                                class="info-section"
                                v-show="primaryElement?.attributes?.length > 0"
                            >
                                <h3>🏷️ Attributes</h3>
                                <div class="attributes-list">
                                    <template
                                        v-for="attr in primaryElement?.attributes ||
                                        []"
                                        :key="attr.name"
                                    >
                                        <span class="attr-tag">
                                            <span
                                                class="attr-name"
                                                v-text="attr.name"
                                            ></span
                                            >=<span
                                                class="attr-value"
                                                v-text="
                                                    '&quot;' +
                                                    attr.value +
                                                    '&quot;'
                                                "
                                            ></span>
                                        </span>
                                    </template>
                                </div>
                            </div>

                            <div class="info-section">
                                <h3>📝 İçerik</h3>
                                <div
                                    class="content-preview"
                                    v-text="
                                        primaryElement?.text || '(içerik yok)'
                                    "
                                ></div>
                            </div>
                        </div>

                        <!-- Multi Element Info -->
                        <div class="element-info" v-show="isMultiSelect">
                            <!-- Multi: Görseller Section -->
                            <div
                                class="info-section"
                                v-show="allSelectedImages.length > 0"
                            >
                                <div
                                    style="
                                        display: flex;
                                        justify-content: space-between;
                                        align-items: center;
                                        margin-bottom: 10px;
                                    "
                                >
                                    <h3 style="margin: 0">
                                        🖼️ Görseller (<span
                                            v-text="
                                                getFilteredImages(
                                                    allSelectedImages,
                                                ).length
                                            "
                                        ></span>
                                        /
                                        <span
                                            v-text="allSelectedImages.length"
                                        ></span
                                        >)
                                    </h3>
                                </div>

                                <!-- Kelime Bazlı Filtre -->
                                <div
                                    style="
                                        background: var(--bg-tertiary);
                                        padding: 8px 10px;
                                        border-radius: 6px;
                                        border: 1px solid var(--border-color);
                                        display: flex;
                                        flex-direction: column;
                                        gap: 4px;
                                        margin-bottom: 12px;
                                    "
                                >
                                    <span
                                        style="
                                            font-size: 12px;
                                            color: var(--text-primary);
                                            font-weight: 600;
                                        "
                                        >🔍 Kelime Bazlı Filtre
                                        <small
                                            class="text-muted"
                                            style="font-weight: normal"
                                            >(Görsellerde ara)</small
                                        ></span
                                    >
                                    <div style="display: flex; gap: 6px">
                                        <input
                                            type="text"
                                            v-model="searchConfig.keywordFilter"
                                            @input="updateSearchConfig()"
                                            class="form-control form-control-sm"
                                            placeholder="Örn: yatak, masa, ön arka..."
                                            style="
                                                background: var(--bg-secondary);
                                                color: var(--text-primary);
                                                border-color: var(
                                                    --border-color
                                                );
                                                font-size: 12px;
                                                flex: 1;
                                            "
                                        />
                                        <button
                                            v-show="searchConfig.keywordFilter"
                                            @click="
                                                searchConfig.keywordFilter = '';
                                                updateSearchConfig();
                                            "
                                            class="btn btn-secondary"
                                            style="
                                                padding: 4px 8px;
                                                font-size: 12px;
                                            "
                                            title="Temizle"
                                        >
                                            ✖
                                        </button>
                                    </div>
                                </div>

                                <div
                                    class="images-grid"
                                    v-show="
                                        getFilteredImages(allSelectedImages)
                                            .length > 0
                                    "
                                >
                                    <template
                                        v-for="img in getFilteredImages(
                                            allSelectedImages,
                                        )"
                                        :key="img.src"
                                    >
                                        <PrimeImage
                                            :src="img.src"
                                            :alt="img.alt"
                                            :title="
                                                img.alt +
                                                ' (' +
                                                img.width +
                                                'x' +
                                                img.height +
                                                ')'
                                            "
                                            preview
                                            class="pv-thumb"
                                            onerror="
                                                this.parentElement.style.display =
                                                    'none'
                                            "
                                        />
                                    </template>
                                </div>
                                <div
                                    v-show="
                                        getFilteredImages(allSelectedImages)
                                            .length === 0
                                    "
                                    style="
                                        text-align: center;
                                        padding: 15px;
                                        color: var(--text-muted);
                                        font-size: 12px;
                                        background: var(--bg-tertiary);
                                        border-radius: 6px;
                                        border: 1px dashed var(--border-color);
                                        margin-top: 10px;
                                    "
                                >
                                    Eşleşen görsel bulunamadı. Filtreyi
                                    temizlemeyi deneyin.
                                </div>
                            </div>
                            <!-- Multi: Ürünler -->
                            <div
                                class="info-section"
                                v-show="allSelectedProducts.length > 0"
                            >
                                <div
                                    style="
                                        display: flex;
                                        justify-content: space-between;
                                        align-items: center;
                                        margin-bottom: 10px;
                                    "
                                >
                                    <h3 style="margin: 0">
                                        💰 Ürünler (<span
                                            v-text="allSelectedProducts.length"
                                        ></span
                                        >)
                                    </h3>
                                    <div style="display: flex; gap: 6px">
                                        <button
                                            class="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs font-semibold rounded active:scale-95 transition-all"
                                            @click="
                                                downloadProductsCsv(
                                                    allSelectedProducts,
                                                )
                                            "
                                            title="CSV indir"
                                        >
                                            ⬇ CSV
                                        </button>
                                        <button
                                            class="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs font-semibold rounded active:scale-95 transition-all"
                                            @click="
                                                copyProductsCsv(
                                                    allSelectedProducts,
                                                )
                                            "
                                            title="CSV kopyala"
                                        >
                                            📋
                                        </button>
                                    </div>
                                </div>
                                <div
                                    style="
                                        max-height: 300px;
                                        overflow-y: auto;
                                        border: 1px solid var(--border-color);
                                        border-radius: 6px;
                                    "
                                >
                                    <table
                                        style="
                                            width: 100%;
                                            font-size: 12px;
                                            border-collapse: collapse;
                                        "
                                    >
                                        <thead>
                                            <tr
                                                style="
                                                    background: var(
                                                        --bg-tertiary
                                                    );
                                                    position: sticky;
                                                    top: 0;
                                                "
                                            >
                                                <th
                                                    style="
                                                        text-align: left;
                                                        padding: 6px 8px;
                                                    "
                                                >
                                                    Başlık
                                                </th>
                                                <th
                                                    style="
                                                        text-align: right;
                                                        padding: 6px 8px;
                                                        white-space: nowrap;
                                                    "
                                                >
                                                    Fiyat
                                                </th>
                                                <th
                                                    style="
                                                        padding: 6px 8px;
                                                        width: 36px;
                                                    "
                                                >
                                                    🔗
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <template
                                                v-for="(
                                                    p, pi
                                                ) in allSelectedProducts"
                                                :key="pi"
                                            >
                                                <tr
                                                    style="
                                                        border-top: 1px solid
                                                            var(--border-color);
                                                    "
                                                >
                                                    <td
                                                        style="padding: 6px 8px"
                                                        v-text="p.title"
                                                    ></td>
                                                    <td
                                                        style="
                                                            padding: 6px 8px;
                                                            text-align: right;
                                                            font-weight: 700;
                                                            white-space: nowrap;
                                                        "
                                                        v-text="p.price"
                                                    ></td>
                                                    <td
                                                        style="
                                                            padding: 6px 8px;
                                                            text-align: center;
                                                        "
                                                    >
                                                        <a
                                                            v-show="p.link"
                                                            href="#"
                                                            @click.prevent="
                                                                navigateToLink(
                                                                    p.link,
                                                                )
                                                            "
                                                            title="Bağlantıyı aç"
                                                            >🔗</a
                                                        >
                                                    </td>
                                                </tr>
                                            </template>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <!-- Multi: Görsel Seçimi Butonu -->
                            <div
                                class="w-full flex flex-col gap-2"
                                v-show="galleryImages.length > 0"
                            >
                                <button
                                    class="w-full px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
                                    @click="galleryModalOpen = true"
                                    :disabled="uploadSelectedImagesLoading"
                                >
                                    Sırala/Seç ve Yükle
                                </button>
                                <div class="flex gap-2 w-full">
                                    <button
                                        class="flex-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
                                        @click="uploadSelectedImages()"
                                        :class="{
                                            'sending d-flex align-items-center':
                                                uploadSelectedImagesLoading,
                                        }"
                                        :disabled="uploadSelectedImagesLoading"
                                    >
                                        <span
                                            v-show="
                                                !uploadSelectedImagesLoading
                                            "
                                            >Hemen Yükle</span
                                        >
                                        <span
                                            v-show="uploadSelectedImagesLoading"
                                            >İşleniyor</span
                                        >
                                    </button>
                                    <button
                                        class="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
                                        @click="downloadZip()"
                                        :class="{
                                            'sending d-flex align-items-center':
                                                downloadZipLoading,
                                        }"
                                        :disabled="downloadZipLoading"
                                    >
                                        <span v-show="!downloadZipLoading"
                                            >ZIP İndir</span
                                        >
                                        <span v-show="downloadZipLoading"
                                            >Hazırlanıyor...</span
                                        >
                                    </button>
                                </div>
                            </div>

                            <!-- Seçilen Elementlerin Listesi -->
                            <div class="info-section">
                                <h3>📌 Seçili Elementler</h3>
                                <div
                                    style="
                                        max-height: 250px;
                                        overflow-y: auto;
                                        padding-right: 5px;
                                    "
                                >
                                    <template
                                        v-for="(
                                            selItem, idx
                                        ) in selectedElements"
                                        :key="idx"
                                    >
                                        <div
                                            style="
                                                margin-bottom: 10px;
                                                padding: 10px;
                                                background: var(--bg-tertiary);
                                                border-radius: 6px;
                                                border: 1px solid
                                                    var(--border-color);
                                                transition: border-color 0.2s;
                                            "
                                            @mouseenter="
                                                highlightElementInIframe(
                                                    selItem.selector,
                                                )
                                            "
                                            @mouseleave="
                                                clearHighlightInIframe()
                                            "
                                            onmouseover="
                                                this.style.borderColor =
                                                    'var(--accent-primary)'
                                            "
                                            onmouseout="
                                                this.style.borderColor =
                                                    'var(--border-color)'
                                            "
                                        >
                                            <div
                                                style="
                                                    display: flex;
                                                    justify-content: space-between;
                                                    align-items: center;
                                                    margin-bottom: 6px;
                                                "
                                            >
                                                <div
                                                    style="
                                                        display: flex;
                                                        align-items: center;
                                                        gap: 6px;
                                                    "
                                                >
                                                    <h4
                                                        style="
                                                            margin: 0;
                                                            font-size: 12px;
                                                            color: var(
                                                                --text-secondary
                                                            );
                                                        "
                                                    >
                                                        Element
                                                        <span
                                                            v-text="idx + 1"
                                                        ></span>
                                                    </h4>
                                                    <span
                                                        class="badge"
                                                        v-text="selItem.tagName"
                                                        style="
                                                            background: var(
                                                                --bg-secondary
                                                            );
                                                            color: #333;
                                                            font-size: 10px;
                                                        "
                                                    ></span>
                                                </div>
                                                <button
                                                    @click.stop="
                                                        removeSelectedElement(
                                                            idx,
                                                        )
                                                    "
                                                    title="Bu seçimi kaldır"
                                                    style="
                                                        background: rgba(
                                                            220,
                                                            50,
                                                            50,
                                                            0.15
                                                        );
                                                        border: 1px solid
                                                            rgba(
                                                                220,
                                                                50,
                                                                50,
                                                                0.3
                                                            );
                                                        color: #e05252;
                                                        border-radius: 5px;
                                                        padding: 3px 7px;
                                                        font-size: 13px;
                                                        cursor: pointer;
                                                        line-height: 1;
                                                        transition: background
                                                            0.15s;
                                                    "
                                                    onmouseover="
                                                        this.style.background =
                                                            'rgba(220,50,50,0.35)'
                                                    "
                                                    onmouseout="
                                                        this.style.background =
                                                            'rgba(220,50,50,0.15)'
                                                    "
                                                >
                                                    🗑️
                                                </button>
                                            </div>
                                            <div
                                                class="info-row"
                                                style="margin-bottom: 5px"
                                            >
                                                <label>Selector</label>
                                                <div class="code-block">
                                                    <code
                                                        v-text="
                                                            selItem.selector
                                                        "
                                                        style="
                                                            word-break: break-all;
                                                        "
                                                    ></code>
                                                </div>
                                            </div>
                                            <div class="info-row">
                                                <label>XPath</label>
                                                <div class="code-block">
                                                    <code
                                                        v-text="selItem.xpath"
                                                        style="
                                                            color: var(
                                                                --text-secondary
                                                            );
                                                            word-break: break-all;
                                                        "
                                                    ></code>
                                                </div>
                                            </div>
                                        </div>
                                    </template>
                                </div>
                            </div>

                            <!-- Multi: Linkler Section -->
                            <div
                                class="info-section"
                                v-show="allSelectedLinks.length > 0"
                            >
                                <h3>
                                    🔗 Linkler (<span
                                        v-text="allSelectedLinks.length"
                                    ></span
                                    >)
                                </h3>
                                <ul
                                    class="links-list"
                                    style="max-height: 150px; overflow-y: auto"
                                >
                                    <template
                                        v-for="link in allSelectedLinks"
                                        :key="link"
                                    >
                                        <li>
                                            <a
                                                href="#"
                                                @click.prevent="
                                                    navigateToLink(link)
                                                "
                                                class="sidebar-link"
                                                v-text="link"
                                                title="Site içinde aç"
                                            ></a>
                                        </li>
                                    </template>
                                </ul>
                            </div>

                            <!-- Multi: İçerik Section -->
                            <div
                                class="info-section"
                                v-show="allSelectedTexts.length > 0"
                            >
                                <h3>📝 İçerik (Karma)</h3>
                                <div
                                    class="content-preview"
                                    style="max-height: 150px; overflow-y: auto"
                                >
                                    <template
                                        v-for="txt in allSelectedTexts"
                                        :key="txt"
                                    >
                                        <div
                                            style="
                                                margin-bottom: 8px;
                                                padding-bottom: 8px;
                                                border-bottom: 1px solid
                                                    var(--border-color);
                                            "
                                            v-text="txt"
                                        ></div>
                                    </template>
                                </div>
                            </div>

                            <div class="info-section">
                                <h3>🔢 Çoklu Seçim</h3>
                                <div class="info-row">
                                    <label>Element Sayısı:</label>
                                    <span
                                        class="tag-badge"
                                        style="
                                            background: var(--accent-primary);
                                        "
                                        v-text="multiStats.count"
                                    ></span>
                                </div>
                                <div class="info-row">
                                    <label>Ortak Tag:</label>
                                    <code v-text="multiStats.commonTag"></code>
                                </div>
                            </div>

                            <div class="info-section">
                                <h3>📊 Özet</h3>
                                <ul
                                    style="
                                        list-style: none;
                                        padding: 0;
                                        margin: 0;
                                        font-size: 13px;
                                        color: var(--text-secondary);
                                    "
                                >
                                    <li style="margin-bottom: 5px">
                                        📝 Toplam Karakter:
                                        <strong
                                            v-text="multiStats.totalText"
                                        ></strong>
                                    </li>
                                    <li style="margin-bottom: 5px">
                                        🔗 Toplam Link:
                                        <strong
                                            v-text="multiStats.totalLinks"
                                        ></strong>
                                    </li>
                                    <li style="margin-bottom: 5px">
                                        🖼️ Toplam Görsel:
                                        <strong
                                            v-text="multiStats.totalImages"
                                        ></strong>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>

                    <!-- History / Profiller Tab -->
                    <div
                        class="tab-content"
                        :class="{ active: activeTab === 'history' }"
                    >
                        <!-- Akıllı Öneriler -->
                        <div
                            v-show="suggestedSelectors.length > 0"
                            style="
                                padding: 0 0 10px 0;
                                margin-bottom: 10px;
                                border-bottom: 1px solid var(--border-color);
                            "
                        >
                            <h3
                                style="
                                    margin: 0 0 8px 0;
                                    font-size: 13px;
                                    color: var(--text-primary);
                                "
                            >
                                💡 Önerilen Selector'ler
                                <small
                                    style="
                                        font-weight: normal;
                                        color: var(--text-muted);
                                    "
                                    >(geçmiş seçimlerinden)</small
                                >
                            </h3>
                            <template
                                v-for="s in suggestedSelectors"
                                :key="s.selector"
                            >
                                <div
                                    class="history-item"
                                    style="margin-bottom: 5px"
                                >
                                    <div
                                        style="
                                            display: flex;
                                            justify-content: space-between;
                                            align-items: center;
                                            gap: 6px;
                                        "
                                    >
                                        <code
                                            style="
                                                font-size: 11px;
                                                word-break: break-all;
                                                flex: 1;
                                            "
                                            v-text="s.selector"
                                        ></code>
                                        <button
                                            class="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded active:scale-95 transition-all"
                                            style="flex-shrink: 0"
                                            @click="applySuggested(s.selector)"
                                            title="Seçime ekle"
                                        >
                                            Uygula
                                        </button>
                                    </div>
                                    <div
                                        style="
                                            font-size: 10px;
                                            color: var(--text-muted);
                                            margin-top: 4px;
                                        "
                                    >
                                        <span v-text="s.tag"></span> ·
                                        <span v-text="s.count"></span> kez ·
                                        son:
                                        <span
                                            v-text="
                                                new Date(
                                                    s.lastUsed,
                                                ).toLocaleString('tr-TR')
                                            "
                                        ></span>
                                    </div>
                                </div>
                            </template>
                        </div>
                        <!-- Site Profilleri -->
                        <div style="padding: 0 0 10px 0; margin-bottom: 10px">
                            <div
                                style="
                                    display: flex;
                                    justify-content: space-between;
                                    align-items: center;
                                    margin-bottom: 10px;
                                "
                            >
                                <h3
                                    style="
                                        margin: 0;
                                        font-size: 14px;
                                        color: var(--text-primary);
                                    "
                                >
                                    🏢 Site Profilleri
                                </h3>
                                <button
                                    class="btn btn-success"
                                    style="padding: 4px 12px; font-size: 12px"
                                    @click="openProfileModal()"
                                >
                                    ➕ Yeni Profil
                                </button>
                            </div>

                            <div style="margin-bottom: 10px">
                                <input
                                    type="text"
                                    v-model="profileSearchTerm"
                                    placeholder="Profil ara (isim veya domain)..."
                                    style="
                                        width: 100%;
                                        padding: 8px 12px;
                                        background: var(--bg-tertiary);
                                        border: 1px solid var(--border-color);
                                        border-radius: var(--radius-md);
                                        color: var(--text-primary);
                                        font-size: 13px;
                                        outline: none;
                                    "
                                />
                            </div>
                            <div
                                v-show="filteredProfiles.length === 0"
                                style="
                                    text-align: center;
                                    padding: 10px;
                                    color: var(--text-secondary);
                                    font-size: 13px;
                                "
                            >
                                Eşleşen profil bulunamadı
                            </div>
                            <template
                                v-for="profile in filteredProfiles"
                                :key="profile.id"
                            >
                                <div
                                    class="history-item"
                                    style="
                                        cursor: pointer;
                                        position: relative;
                                        margin-bottom: 5px;
                                    "
                                    @click="loadProfile(profile)"
                                    :style="
                                        isProfileMatch(profile)
                                            ? {
                                                  borderColor: '#00a86b',
                                                  boxShadow:
                                                      '0 0 0 2px rgba(0,168,107,0.3)',
                                                  background:
                                                      'rgba(0,168,107,0.05)',
                                              }
                                            : {}
                                    "
                                >
                                    <div
                                        style="
                                            display: flex;
                                            justify-content: space-between;
                                            align-items: center;
                                        "
                                    >
                                        <div
                                            style="
                                                display: flex;
                                                align-items: center;
                                                gap: 6px;
                                            "
                                        >
                                            <span
                                                v-show="isProfileMatch(profile)"
                                                style="font-size: 14px"
                                                title="Bu site ile eşleşiyor!"
                                                >✅</span
                                            >
                                            <span
                                                style="
                                                    font-weight: 600;
                                                    color: var(
                                                        --accent-primary
                                                    );
                                                    font-size: 14px;
                                                "
                                                v-text="profile.name"
                                            ></span>
                                        </div>
                                        <div style="display: flex; gap: 5px">
                                            <span
                                                v-show="profile.isBuiltin"
                                                style="
                                                    font-size: 12px;
                                                    opacity: 0.5;
                                                "
                                                title="Varsayılan şablon"
                                                >🔒</span
                                            >
                                            <button
                                                class="history-item-delete"
                                                v-show="!profile.isBuiltin"
                                                @click.stop="
                                                    openProfileModal(profile)
                                                "
                                                title="Düzenle"
                                            >
                                                ✏️
                                            </button>
                                            <button
                                                class="history-item-delete"
                                                v-show="!profile.isBuiltin"
                                                @click.stop="
                                                    deleteProfile(profile.id)
                                                "
                                                title="Sil"
                                            >
                                                🗑️
                                            </button>
                                        </div>
                                    </div>
                                    <div
                                        v-show="profile.domain"
                                        style="
                                            font-size: 11px;
                                            color: var(--text-muted);
                                            margin-top: 4px;
                                        "
                                    >
                                        🌐 <span v-text="profile.domain"></span>
                                    </div>
                                    <div
                                        style="
                                            display: flex;
                                            flex-wrap: wrap;
                                            gap: 4px;
                                            margin-top: 6px;
                                            font-size: 11px;
                                        "
                                    >
                                        <span
                                            style="
                                                background: var(--bg-secondary);
                                                padding: 2px 8px;
                                                border-radius: 10px;
                                                border: 1px solid
                                                    var(--border-color);
                                            "
                                            >🎯
                                            <span
                                                v-text="
                                                    (profile.selectors || [])
                                                        .length
                                                "
                                            ></span>
                                            selector</span
                                        >
                                        <span
                                            v-show="
                                                profile.minImgWidth !==
                                                undefined
                                            "
                                            style="
                                                background: var(--bg-secondary);
                                                padding: 2px 8px;
                                                border-radius: 10px;
                                                border: 1px solid
                                                    var(--border-color);
                                            "
                                            >↔ ≥<span
                                                v-text="profile.minImgWidth"
                                            ></span
                                            >px</span
                                        >
                                        <span
                                            v-show="profile.searchConfig"
                                            style="
                                                background: var(--bg-secondary);
                                                padding: 2px 8px;
                                                border-radius: 10px;
                                                border: 1px solid
                                                    var(--border-color);
                                            "
                                            v-text="
                                                profile.searchConfig
                                                    ?.aspectRatio &&
                                                profile.searchConfig
                                                    .aspectRatio !== 'all'
                                                    ? '🖼️ ' +
                                                      profile.searchConfig
                                                          .aspectRatio
                                                    : '🖼️ tüm oranlar'
                                            "
                                        ></span>
                                    </div>
                                    <div
                                        style="
                                            display: flex;
                                            flex-wrap: wrap;
                                            gap: 4px;
                                            margin-top: 6px;
                                        "
                                    >
                                        <template
                                            v-for="(
                                                sel, idx
                                            ) in profile.selectors"
                                            :key="idx"
                                        >
                                            <span
                                                style="
                                                    background: var(
                                                        --bg-tertiary
                                                    );
                                                    color: var(
                                                        --text-secondary
                                                    );
                                                    padding: 2px 8px;
                                                    border-radius: 10px;
                                                    font-size: 11px;
                                                    border: 1px solid
                                                        var(--border-color);
                                                "
                                                v-text="sel.selector"
                                            ></span>
                                        </template>
                                    </div>
                                </div>
                            </template>
                            <div
                                style="display: flex; gap: 6px; margin-top: 8px"
                            >
                                <button
                                    class="px-3 py-1.5 bg-gray-50 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-md border border-gray-200"
                                    @click="syncProfilesFromBackend()"
                                    title="Yerel istemciden profilleri çek"
                                >
                                    ⬇️ İstemciden çek
                                </button>
                                <button
                                    class="px-3 py-1.5 bg-gray-50 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-md border border-gray-200"
                                    @click="syncProfilesToBackend()"
                                    title="Profillleri yerel istemciye yaz"
                                >
                                    ⬆️ İstemciye yaz
                                </button>
                            </div>
                        </div>
                        <!-- Son ziyaretler -->
                        <div style="padding: 0 0 10px 0">
                            <h3
                                style="
                                    margin: 0 0 8px 0;
                                    font-size: 13px;
                                    color: var(--text-primary);
                                "
                            >
                                🕘 Son Siteler
                            </h3>
                            <div
                                v-show="siteHistory.length === 0"
                                style="
                                    font-size: 12px;
                                    color: var(--text-muted);
                                "
                            >
                                Henüz ziyaret yok
                            </div>
                            <template
                                v-for="h in siteHistory"
                                :key="h.url + h.at"
                            >
                                <div
                                    class="history-item"
                                    style="cursor: pointer; margin-bottom: 5px"
                                    @click="
                                        urlInput = h.url;
                                        loadSite(h.url);
                                    "
                                >
                                    <div
                                        style="
                                            font-size: 12px;
                                            color: var(--accent-primary);
                                            word-break: break-all;
                                        "
                                        v-text="h.url"
                                    ></div>
                                    <div
                                        style="
                                            font-size: 10px;
                                            color: var(--text-muted);
                                        "
                                        v-text="
                                            new Date(h.at).toLocaleString(
                                                'tr-TR',
                                            )
                                        "
                                    ></div>
                                </div>
                            </template>
                        </div>
                    </div>

                    <!-- Settings Tab -->
                    <div
                        class="tab-content"
                        :class="{ active: activeTab === 'settings' }"
                    >
                        <div style="padding: 0 0 10px 0; margin-bottom: 10px">
                            <h3
                                style="
                                    margin: 0;
                                    font-size: 14px;
                                    color: var(--text-primary);
                                    margin-bottom: 15px;
                                "
                            >
                                ⚙️ Görsel Arama Kriterleri
                            </h3>

                            <p
                                style="
                                    color: var(--text-secondary);
                                    font-size: 12px;
                                    margin-bottom: 15px;
                                    line-height: 1.4;
                                "
                            >
                                Seçtiğiniz alanda resimleri nerede veya hangi
                                HTML özelliklerinin içinde arayacağınızı
                                belirleyin. İstemediğiniz yerlerdeki aramaları
                                kapatarak noktayı vuruşu sonuçlar elde
                                edebilirsiniz.
                            </p>

                            <div
                                style="
                                    display: flex;
                                    flex-direction: column;
                                    gap: 15px;
                                "
                            >
                                <!-- 1. Bölüm (Kaynak Filtreleri) -->
                                <div
                                    style="
                                        display: flex;
                                        flex-direction: column;
                                        gap: 8px;
                                    "
                                >
                                    <label
                                        class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-[6px] border border-[var(--border-color)]"
                                        style="padding: 5px 10px"
                                    >
                                        <input
                                            type="checkbox"
                                            v-model="searchConfig.imgTags"
                                            @change="updateSearchConfig()"
                                            class="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                                        />
                                        <span
                                            class="text-xs text-[var(--text-primary)]"
                                            >Standart resimleri (img) ara</span
                                        >
                                    </label>

                                    <label
                                        class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-[6px] border border-[var(--border-color)]"
                                        style="padding: 5px 10px"
                                    >
                                        <input
                                            type="checkbox"
                                            v-model="searchConfig.lazyLoadTags"
                                            @change="updateSearchConfig()"
                                            class="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                                        />
                                        <span
                                            class="text-xs text-[var(--text-primary)]"
                                            >Tembel Yükleme Modellerini
                                            (data-src, data-lazy) ara</span
                                        >
                                    </label>

                                    <label
                                        class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-[6px] border border-[var(--border-color)]"
                                        style="padding: 5px 10px"
                                    >
                                        <input
                                            type="checkbox"
                                            v-model="searchConfig.aHref"
                                            @change="updateSearchConfig()"
                                            class="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                                        />
                                        <span
                                            class="text-xs text-[var(--text-primary)]"
                                            >&lt;a href="..."&gt; içindeki
                                            linkleri ara</span
                                        >
                                    </label>

                                    <label
                                        class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-[6px] border border-[var(--border-color)]"
                                        style="padding: 5px 10px"
                                    >
                                        <input
                                            type="checkbox"
                                            v-model="searchConfig.fancybox"
                                            @change="updateSearchConfig()"
                                            class="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                                        />
                                        <span
                                            class="text-xs text-[var(--text-primary)]"
                                            >Fancybox galerilerini ara</span
                                        >
                                    </label>

                                    <label
                                        class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-[6px] border border-[var(--border-color)]"
                                        style="padding: 5px 10px"
                                    >
                                        <input
                                            type="checkbox"
                                            v-model="searchConfig.cssBackground"
                                            @change="updateSearchConfig()"
                                            class="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                                        />
                                        <span
                                            class="text-xs text-[var(--text-primary)]"
                                            >CSS arkaplan resimleri
                                            (background)</span
                                        >
                                    </label>
                                </div>

                                <div
                                    style="
                                        height: 1px;
                                        background: var(--border-color);
                                        margin: 5px 0;
                                    "
                                ></div>

                                <!-- 2. Bölüm (Daraltma / Engelleme Filtreleri) -->
                                <div
                                    style="
                                        display: flex;
                                        flex-direction: column;
                                        gap: 8px;
                                    "
                                >
                                    <label
                                        style="
                                            display: flex;
                                            align-items: center;
                                            gap: 8px;
                                            cursor: pointer;
                                            background: var(--bg-secondary);
                                            padding: 8px 10px;
                                            border-radius: 6px;
                                            border: 1px solid
                                                var(--border-color);
                                        "
                                    >
                                        <input
                                            type="checkbox"
                                            v-model="
                                                searchConfig.onlyModernFormats
                                            "
                                            @change="updateSearchConfig()"
                                            style="
                                                width: 14px;
                                                height: 14px;
                                                accent-color: #f1c40f;
                                            "
                                        />
                                        <span
                                            style="
                                                font-size: 12px;
                                                color: var(--text-primary);
                                            "
                                            >Sadece .jpg, .png, .webp
                                            <small class="text-muted"
                                                >(SVG atla)</small
                                            ></span
                                        >
                                    </label>

                                    <label
                                        style="
                                            display: flex;
                                            align-items: center;
                                            gap: 8px;
                                            cursor: pointer;
                                            background: var(--bg-secondary);
                                            padding: 8px 10px;
                                            border-radius: 6px;
                                            border: 1px solid
                                                var(--border-color);
                                        "
                                    >
                                        <input
                                            type="checkbox"
                                            v-model="searchConfig.blockExternal"
                                            @change="updateSearchConfig()"
                                            style="
                                                width: 14px;
                                                height: 14px;
                                                accent-color: #e74c3c;
                                            "
                                        />
                                        <span
                                            style="
                                                font-size: 12px;
                                                color: var(--text-primary);
                                            "
                                            >Dış Bağlantıları Atla
                                            <small
                                                class="text-muted text-warning"
                                                >(⚠️ CDN!)</small
                                            ></span
                                        >
                                    </label>

                                    <div
                                        style="
                                            background: var(--bg-tertiary);
                                            padding: 8px 10px;
                                            border-radius: 6px;
                                            border: 1px solid
                                                var(--border-color);
                                            display: flex;
                                            flex-direction: column;
                                            gap: 4px;
                                        "
                                    >
                                        <span
                                            style="
                                                font-size: 12px;
                                                color: var(--text-primary);
                                                font-weight: 600;
                                            "
                                            >🖼️ Şekil ve Oran Kısıtı</span
                                        >
                                        <select
                                            v-model="searchConfig.aspectRatio"
                                            @change="updateSearchConfig()"
                                            class="form-control form-control-sm"
                                            style="
                                                background: var(--bg-secondary);
                                                color: var(--text-primary);
                                                border-color: var(
                                                    --border-color
                                                );
                                                font-size: 12px;
                                            "
                                        >
                                            <option value="all">
                                                Fark Etmez (Her oranı getir)
                                            </option>
                                            <option value="square">
                                                🔲 Sadece Kare'ye Yakın
                                            </option>
                                            <option value="portrait">
                                                📱 Sadece Dikey
                                            </option>
                                            <option value="landscape">
                                                🖥️ Sadece Yatay
                                            </option>
                                            <option value="not_square">
                                                📱🖥️ Yatay veya Dikey (Kare
                                                Hariç)
                                            </option>
                                        </select>
                                    </div>
                                    <div
                                        style="
                                            background: var(--bg-tertiary);
                                            padding: 8px 10px;
                                            border-radius: 6px;
                                            border: 1px solid
                                                var(--border-color);
                                            display: flex;
                                            flex-direction: column;
                                            gap: 4px;
                                        "
                                    >
                                        <span
                                            style="
                                                font-size: 12px;
                                                color: var(--text-primary);
                                                font-weight: 600;
                                            "
                                            >🔑 Yerel API Token
                                            <small style="font-weight: normal"
                                                >(mx_client Ayarlar → Sunucu,
                                                veya altyapı tokenı)</small
                                            ></span
                                        >
                                        <div style="display: flex; gap: 6px">
                                            <input
                                                type="password"
                                                :value="proxyToken"
                                                @input="
                                                    saveProxyToken(
                                                        $event.target.value,
                                                    )
                                                "
                                                placeholder="Boş = açık mod"
                                                class="form-control form-control-sm"
                                                style="
                                                    background: var(
                                                        --bg-secondary
                                                    );
                                                    color: var(--text-primary);
                                                    border-color: var(
                                                        --border-color
                                                    );
                                                    font-size: 12px;
                                                    flex: 1;
                                                "
                                                autocomplete="off"
                                            />
                                            <button
                                                v-show="proxyToken"
                                                @click="saveProxyToken('')"
                                                class="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs rounded"
                                                title="Temizle"
                                            >
                                                ✖
                                            </button>
                                        </div>
                                        <small
                                            style="
                                                font-size: 11px;
                                                color: var(--text-muted);
                                            "
                                            >Token doluysa tüm yerel istekler
                                            ?token/x-proxy-token ile gider; 401
                                            alırsanız buraya yapıştırın.</small
                                        >
                                    </div>
                                    <div
                                        style="
                                            background: var(--bg-tertiary);
                                            padding: 8px 10px;
                                            border-radius: 6px;
                                            border: 1px solid
                                                var(--border-color);
                                            display: flex;
                                            flex-direction: column;
                                            gap: 4px;
                                        "
                                    >
                                        <span
                                            style="
                                                font-size: 12px;
                                                color: var(--text-primary);
                                                font-weight: 600;
                                            "
                                            >📄 Sayfalama (MVP)</span
                                        >
                                        <input
                                            type="text"
                                            v-model="paginationSelector"
                                            placeholder="Sonraki sayfa selector (örn: a.next)"
                                            class="form-control form-control-sm"
                                            style="
                                                background: var(--bg-secondary);
                                                color: var(--text-primary);
                                                border-color: var(
                                                    --border-color
                                                );
                                                font-size: 12px;
                                            "
                                        />
                                        <div
                                            style="
                                                display: flex;
                                                gap: 6px;
                                                align-items: center;
                                            "
                                        >
                                            <label style="font-size: 11px"
                                                >Max sayfa</label
                                            >
                                            <input
                                                type="number"
                                                v-model.number="
                                                    paginationMaxPages
                                                "
                                                min="2"
                                                max="20"
                                                class="form-control form-control-sm"
                                                style="
                                                    width: 70px;
                                                    background: var(
                                                        --bg-secondary
                                                    );
                                                    color: var(--text-primary);
                                                    border-color: var(
                                                        --border-color
                                                    );
                                                    font-size: 12px;
                                                "
                                            />
                                            <button
                                                class="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs rounded"
                                                @click="startPagination()"
                                            >
                                                ▶ Başlat
                                            </button>
                                            <button
                                                v-show="isPaginationRunning"
                                                class="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs rounded"
                                                @click="stopPagination()"
                                            >
                                                ⏹ Durdur
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </aside>
            </main>

            <!-- PrimeVue Toast -->
            <Toast position="top-right" group="dialog-toast" />

            <!-- Loading Overlay -->
            <div class="loading-overlay" :class="{ show: isLoading }">
                <div class="loading-spinner"></div>
                <p v-text="loadingText"></p>
            </div>

            <!-- Profile Dialog -->
            <Dialog
                v-model:visible="profileModalOpen"
                :header="
                    editingProfileId ? '✏️ Profil Düzenle' : '➕ Yeni Profil'
                "
                modal
                :style="{ width: '90vw', maxWidth: '500px' }"
            >
                <div class="space-y-4 pt-2">
                    <div>
                        <label
                            class="block mb-1 text-sm font-semibold text-gray-700"
                            >Site Adı</label
                        >
                        <input
                            type="text"
                            v-model="profileName"
                            placeholder="Örn: Kınık Mobilya"
                            class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition"
                        />
                    </div>
                    <div>
                        <label
                            class="block mb-1 text-sm font-semibold text-gray-700"
                            >Eşleşme Alan Adı (Opsiyonel)</label
                        >
                        <input
                            type="text"
                            v-model="profileDomain"
                            placeholder="Örn: kinikmobilya.com.tr"
                            class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition"
                        />
                        <small class="text-xs text-gray-400 block mt-1"
                            >Bu alan adı mevcut siteyle eşleşirse profil yeşil
                            renkle vurgulanır.</small
                        >
                    </div>
                    <div
                        class="p-3 bg-white border border-gray-200 rounded-lg space-y-3 shadow-sm"
                    >
                        <label class="block text-sm font-semibold text-gray-805"
                            >📸 Profile Özel Görsel Arama Kriterleri</label
                        >
                        <div
                            class="flex flex-col gap-2 max-h-[250px] overflow-y-auto pr-1"
                        >
                            <div
                                class="flex items-center justify-between bg-gray-50 p-2 border border-gray-200 rounded-lg"
                            >
                                <span class="text-xs text-gray-600"
                                    >Minimum Genişlik (px)</span
                                >
                                <input
                                    type="number"
                                    v-model="profileMinImgWidth"
                                    class="w-20 px-2 py-1 bg-white border border-gray-200 rounded-md text-xs text-center focus:outline-none focus:border-purple-500 transition"
                                />
                            </div>

                            <label
                                class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="profileSearchConfig.imgTags"
                                    class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                                />
                                <span class="text-xs text-gray-600"
                                    >Standart resimleri (img) ara</span
                                >
                            </label>

                            <label
                                class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="profileSearchConfig.lazyLoadTags"
                                    class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                                />
                                <span class="text-xs text-gray-600"
                                    >Tembel Yükleme Modellerini (data-src, vb)
                                    ara</span
                                >
                            </label>

                            <label
                                class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="profileSearchConfig.aHref"
                                    class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                                />
                                <span class="text-xs text-gray-600"
                                    >&lt;a href="..."&gt; içindeki linkleri
                                    ara</span
                                >
                            </label>

                            <label
                                class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="profileSearchConfig.fancybox"
                                    class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                                />
                                <span class="text-xs text-gray-600"
                                    >Fancybox galerilerini ara</span
                                >
                            </label>

                            <label
                                class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="profileSearchConfig.cssBackground"
                                    class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                                />
                                <span class="text-xs text-gray-600"
                                    >CSS arkaplan resimleri (background)</span
                                >
                            </label>

                            <label
                                class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="
                                        profileSearchConfig.onlyModernFormats
                                    "
                                    class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                                />
                                <span class="text-xs text-gray-600"
                                    >Sadece .jpg, .png, .webp (SVG atla)</span
                                >
                            </label>

                            <label
                                class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none"
                                style="padding: 5px 10px"
                            >
                                <input
                                    type="checkbox"
                                    v-model="profileSearchConfig.blockExternal"
                                    class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                                />
                                <span class="text-xs text-gray-600"
                                    >Dış Bağlantıları Atla (CDN vb.)</span
                                >
                            </label>

                            <div
                                class="bg-gray-50 p-2 border border-gray-200 rounded-lg space-y-1"
                            >
                                <span
                                    class="text-xs font-semibold text-gray-600"
                                    >🖼️ Şekil ve Oran Kısıtı</span
                                >
                                <select
                                    v-model="profileSearchConfig.aspectRatio"
                                    class="w-full bg-white border border-gray-200 rounded-md text-xs py-1.5 px-2 focus:outline-none focus:border-purple-500 transition"
                                >
                                    <option value="all">
                                        Fark Etmez (Her oranı getir)
                                    </option>
                                    <option value="square">
                                        🔲 Sadece Kare'ye Yakın
                                    </option>
                                    <option value="portrait">
                                        📱 Sadece Dikey
                                    </option>
                                    <option value="landscape">
                                        🖥️ Sadece Yatay
                                    </option>
                                    <option value="not_square">
                                        📱🖥️ Yatay veya Dikey (Kare Hariç)
                                    </option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div>
                        <label
                            class="block mb-1 text-sm font-semibold text-gray-700"
                            >Selector'ler</label
                        >
                        <div class="flex gap-2 mb-2">
                            <input
                                type="text"
                                v-model="newSelectorInput"
                                placeholder="CSS Selector girin"
                                @keypress.enter="addSelectorToProfile()"
                                class="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-purple-500 transition"
                            />
                            <button
                                class="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-sm font-medium rounded-lg active:scale-95 transition-all flex items-center justify-center"
                                @click="addSelectorToProfile()"
                            >
                                ➕
                            </button>
                            <button
                                class="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg active:scale-95 transition-all flex items-center justify-center"
                                @click="addCurrentSelectorToProfile()"
                                title="Mevcut seçimi ekle"
                            >
                                🎯
                            </button>
                        </div>
                        <div class="max-h-[200px] overflow-y-auto space-y-1.5">
                            <template
                                v-for="(sel, idx) in profileSelectors"
                                :key="idx"
                            >
                                <div
                                    class="flex items-center gap-2 p-2 bg-gray-50 border border-gray-200 rounded-lg"
                                >
                                    <span
                                        class="flex-1 text-xs font-mono text-gray-800 word-break-all"
                                        v-text="sel.selector"
                                    ></span>
                                    <button
                                        @click="removeSelectorFromProfile(idx)"
                                        class="text-gray-400 hover:text-red-500 transition-colors text-sm"
                                    >
                                        ❌
                                    </button>
                                </div>
                            </template>
                            <div
                                v-show="profileSelectors.length === 0"
                                class="text-center py-4 text-xs text-gray-400 italic"
                            >
                                Henüz selector eklenmedi
                            </div>
                        </div>
                    </div>
                </div>
                <template #footer>
                    <div
                        class="flex justify-end gap-2 pt-2 border-t border-gray-100"
                    >
                        <button
                            class="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-sm font-medium rounded-lg transition"
                            @click="closeProfileModal()"
                        >
                            İptal
                        </button>
                        <button
                            class="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium rounded-lg transition"
                            @click="saveProfile()"
                        >
                            💾 Kaydet
                        </button>
                    </div>
                </template>
            </Dialog>

            <!-- Gallery Dialog -->
            <Dialog
                v-model:visible="galleryModalOpen"
                header="🖼️ Görsel Seçimi"
                modal
                :style="{ width: '95vw', maxWidth: '1140px' }"
            >
                <div class="pt-2">
                    <div
                        style="
                            display: flex;
                            flex-wrap: wrap;
                            gap: 8px;
                            align-items: center;
                            margin-bottom: 10px;
                        "
                    >
                        <select
                            v-model="gallerySort"
                            class="text-xs border border-gray-200 rounded-md px-2 py-1.5"
                            title="Sıralama"
                            aria-label="Galeri sıralaması"
                        >
                            <option value="size-desc">
                                📐 Büyükten küçüğe
                            </option>
                            <option value="size-asc">📐 Küçükten büyüğe</option>
                            <option value="name">🔤 İsme göre</option>
                        </select>
                        <label
                            style="
                                display: flex;
                                align-items: center;
                                gap: 6px;
                                font-size: 12px;
                                cursor: pointer;
                            "
                        >
                            <input
                                type="checkbox"
                                v-model="galleryOnlyLarge"
                                class="w-3.5 h-3.5"
                            />
                            Sadece ≥ min px
                        </label>
                        <button
                            type="button"
                            class="text-xs px-2 py-1.5 bg-gray-50 border border-gray-200 rounded-md"
                            @click="selectOnlyLarge()"
                            title="Sadece min genişliği geçenleri seç"
                        >
                            ✅ Büyükleri seç
                        </button>
                        <span
                            style="
                                display: flex;
                                align-items: center;
                                gap: 6px;
                                font-size: 12px;
                                margin-left: auto;
                            "
                        >
                            <select
                                v-model="exportFormat"
                                class="text-xs border border-gray-200 rounded-md px-2 py-1.5"
                                title="Dışa aktarma formatı"
                                aria-label="Dışa aktarma formatı"
                            >
                                <option value="webp">WEBP</option>
                                <option value="jpeg">JPEG</option>
                                <option value="png">PNG</option>
                            </select>
                            <label
                                style="
                                    display: flex;
                                    align-items: center;
                                    gap: 4px;
                                "
                                >Kalite
                                <input
                                    type="range"
                                    v-model.number="exportQuality"
                                    min="0.5"
                                    max="1"
                                    step="0.05"
                                    style="width: 80px"
                                    aria-label="İhracat kalitesi" />
                                <span
                                    v-text="
                                        Math.round(exportQuality * 100) + '%'
                                    "
                                ></span
                            ></label>
                        </span>
                    </div>
                    <!-- Grid -->
                    <div
                        ref="galleryGridRef"
                        class="columns-1 sm:columns-2 md:columns-3 lg:columns-4 gap-4 max-h-[60vh] overflow-y-auto p-1"
                    >
                        <template
                            v-for="(img, idx) in galleryImages"
                            :key="img.src + idx"
                        >
                            <div
                                draggable="true"
                                @dragstart="galleryDragStart(idx)"
                                @dragover.prevent="galleryDragOver(idx)"
                                @drop="galleryDrop(idx)"
                                @dragend="galleryDragEnd()"
                                @click="toggleImageSelection(img)"
                                :data-idx="idx"
                                :style="{
                                    opacity: _galleryDragIdx === idx ? 0.4 : 1,
                                    borderColor: img.checked
                                        ? 'var(--accent-primary)'
                                        : 'var(--border-color)',
                                    boxShadow: img.checked
                                        ? '0 0 0 2px var(--accent-primary)'
                                        : 'none',
                                    outline:
                                        galleryFocusIdx === idx
                                            ? '2px solid #f59e0b'
                                            : 'none',
                                    outlineOffset: '2px',
                                }"
                                class="relative bg-gray-50 border-2 rounded-xl cursor-pointer transition-all overflow-hidden mb-4 break-inside-avoid w-full"
                            >
                                <!-- Sıra numarası -->
                                <span
                                    v-show="getSelectionOrder(img)"
                                    class="absolute top-2 left-2 bg-black/70 text-white text-[10px] font-bold px-2 py-0.5 rounded-full z-10"
                                    v-text="getSelectionOrder(img)"
                                ></span>
                                <!-- Checkbox -->
                                <label
                                    class="absolute top-2 right-2 z-10 cursor-pointer pointer-events-none"
                                >
                                    <input
                                        type="checkbox"
                                        :checked="img.checked"
                                        class="w-5 h-5 rounded text-purple-600 accent-purple-600"
                                    />
                                </label>
                                <!-- Resim (tıkla: PrimeVue önizleme; karta tıklamak seçim yapar) -->
                                <div
                                    class="w-full aspect-square overflow-hidden bg-white flex items-center justify-center border-b border-gray-150"
                                    @click.stop
                                >
                                    <PrimeImage
                                        :src="img.src"
                                        :alt="img.alt || 'Ürün görseli'"
                                        preview
                                        class="pv-thumb-fill"
                                        onerror="
                                            this.src =
                                                'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22100%22 height=%22100%22 /><text x=%2250%%22 y=%2250%%22 text-anchor=%22middle%22 dy=%220.35em%22 font-size=%2230%22>🖼️</text></svg>'
                                        "
                                    />
                                </div>
                                <!-- Bilgi -->
                                <div class="p-3 space-y-2">
                                    <div
                                        class="text-xs text-gray-500 truncate"
                                        v-text="
                                            img.src
                                                .split('/')
                                                .pop()
                                                .substring(0, 30) + '...'
                                        "
                                    ></div>
                                    <div class="flex gap-2">
                                        <div
                                            class="bg-white px-2 py-0.5 border border-gray-150 rounded text-[10px] font-semibold text-gray-655 flex items-center"
                                        >
                                            ↔
                                            <span
                                                class="ml-1"
                                                v-text="img.width"
                                            ></span>
                                        </div>
                                        <div
                                            class="bg-white px-2 py-0.5 border border-gray-150 rounded text-[10px] font-semibold text-gray-650 flex items-center"
                                        >
                                            ↕
                                            <span
                                                class="ml-1"
                                                v-text="img.height"
                                            ></span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </template>
                    </div>
                </div>
                <template #footer>
                    <div class="w-full pt-2 border-t border-gray-100">
                        <div class="flex items-center justify-between w-full">
                            <div
                                class="flex items-center gap-2 cursor-pointer text-sm text-gray-600 select-none"
                                @click="toggleAllGallery()"
                            >
                                <input
                                    type="checkbox"
                                    :checked="
                                        selectedGalleryCount ===
                                            galleryImages.length &&
                                        galleryImages.length > 0
                                    "
                                    class="w-4 h-4 rounded text-purple-600 pointer-events-none"
                                />
                                Tümünü Seç
                            </div>
                            <button
                                v-show="selectedGalleryCount > 0"
                                class="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-600 hover:to-indigo-700 text-white text-sm font-semibold rounded-lg shadow active:scale-95 transition-all flex items-center gap-2"
                                @click="
                                    uploadSelectedImages();
                                    galleryModalOpen = false;
                                "
                            >
                                📤 Seçtiğim Görselleri Yükle (<span
                                    v-text="selectedGalleryCount"
                                ></span
                                >)
                            </button>
                        </div>
                        <div
                            class="text-[10px] text-gray-400 mt-1.5 select-none"
                        >
                            ⌨️ ←/→ gezin • Space seç • Enter yükle • Esc kapat
                        </div>
                    </div>
                </template>
            </Dialog>

            <!-- Bulk Scan Dialog -->
            <Dialog
                v-model:visible="bulkModalOpen"
                header="📋 Toplu URL Tarama"
                modal
                :style="{ width: '90vw', maxWidth: '520px' }"
            >
                <div class="space-y-3 pt-2">
                    <p class="text-xs text-gray-500">
                        Her satıra bir URL yazın (en fazla 30). Sırayla yüklenip
                        taranır.
                    </p>
                    <textarea
                        v-model="bulkUrls"
                        rows="8"
                        placeholder="https://site1.com&#10;https://site2.com/urun"
                        class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-mono focus:outline-none focus:border-purple-500"
                    ></textarea>
                </div>
                <template #footer>
                    <div class="flex justify-end gap-2 pt-2">
                        <button
                            class="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm rounded-lg"
                            @click="bulkModalOpen = false"
                        >
                            İptal
                        </button>
                        <button
                            class="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-lg"
                            @click="startBulkScan()"
                            :disabled="bulkRunning"
                        >
                            ▶ Başlat
                        </button>
                    </div>
                </template>
            </Dialog>
        </div>
    </Dialog>
</template>

<script setup>
import {
    ref,
    reactive,
    computed,
    onMounted,
    onBeforeUnmount,
    nextTick,
    watch,
} from "vue";
import Dialog from "primevue/dialog";
import PrimeImage from "primevue/image";
import Toast from "primevue/toast";
import { useToast } from "primevue/usetoast";
import { io } from "socket.io-client";
import { imageDedupKey, orderedFileName } from "./webImageDialog.helpers.js";

const props = defineProps({
    visible: {
        type: Boolean,
        default: false,
    },
    resizeConfig: {
        type: Object,
        default: () => ({ width: 2560, height: 1440 }),
    },
    // Sihirbaz modu: belirli rol için seçim beklenir (card|link|name|category|images)
    pickRole: {
        type: String,
        default: null,
    },
    pickHint: {
        type: String,
        default: "",
    },
    startUrl: {
        type: String,
        default: "",
    },
});

const toast = useToast();

const emit = defineEmits(["update:visible", "select", "aspick"]);

const visible = computed({
    get: () => props.visible,
    set: (value) => emit("update:visible", value),
});

const DEFAULT_PROFILES = [
    {
        id: "tpl_kinik",
        name: "Kınık Mobilya",
        domain: "kinikmobilya.com.tr",
        isBuiltin: true,
        minImgWidth: 1000,
        searchConfig: {
            imgTags: false,
            aHref: true,
            fancybox: false,
            dataImage: false,
            cssBackground: false,
            lazyLoadTags: false,
            onlyModernFormats: true,
            blockExternal: false,
            aspectRatio: "all",
            keywordFilter: "",
        },
        selectors: [
            {
                name: "Ürün Resimleri",
                selector: "div.urun_resmi.owl-carousel.owl-theme",
            },
        ],
    },
];

// STATE refs
// İstemci kurulmadıysa düşülen altyapı sunucusu (mx_webapp)
const WEBAPP_URL = "https://webproxy.mobixsys.com";
const PROXY_API_URL = ref(WEBAPP_URL);
const urlInput = ref("");
const currentUrl = ref("");
const selectedElements = ref([]);
const isInspectorActive = ref(true);
const isAggressiveScan = ref(true);
const isDynamicScraping = ref(false);
const socketClient = ref(null);
const verifyProgress = ref(0);
const verifyTotal = ref(0);
const iframeBlocked = ref(false);
const activeTab = ref("element");
const isLoading = ref(false);
const loadingText = ref("Yükleniyor...");
const statusType = ref("");
const statusText = ref("Hazır");
const previewUrl = ref("");
const showFrame = ref(false);
const minImgWidth = ref(1000);
const pendingSelector = ref(null);
const pendingSelectors = ref([]);
const knownImageDimensions = ref({});
const isProxyError = ref(false);
const urlImageData = ref([]);
const isPaginationRunning = ref(false);

const searchConfig = reactive({
    imgTags: true,
    aHref: true,
    fancybox: true,
    dataImage: true,
    cssBackground: true,
    lazyLoadTags: true,
    onlyModernFormats: true,
    blockExternal: false,
    aspectRatio: "all",
    keywordFilter: "",
});

const searchConfigModalOpen = ref(false);
const isMouseInteractionActive = ref(false);
// Güvenlik: iframe postMessage doğrulama + yerel API token
const frameToken = ref("");
const proxyToken = ref("");
const PROXY_TOKEN_KEY = "sitebot_proxy_token";
// Galeri: sıralama / filtre / dışa aktarma
const gallerySort = ref("size-desc");
const galleryOnlyLarge = ref(false);
const exportFormat = ref("webp");
const exportQuality = ref(0.9);
// Toplu tarama + sayfalama (MVP)
const bulkModalOpen = ref(false);
const bulkUrls = ref("");
const bulkRunning = ref(false);
const siteHistory = ref([]);
const paginationSelector = ref("");
const paginationMaxPages = ref(5);
const scanCancelled = ref(false);

const profiles = ref([]);
const profileSearchTerm = ref("");
const profileModalOpen = ref(false);
const profileName = ref("");
const profileDomain = ref("");
const profileSelectors = ref([]);
const profileMinImgWidth = ref(0);
const profileSearchConfig = reactive({
    imgTags: true,
    aHref: true,
    fancybox: true,
    dataImage: true,
    cssBackground: true,
    lazyLoadTags: true,
    onlyModernFormats: true,
    blockExternal: false,
    aspectRatio: "all",
    keywordFilter: "",
});
const editingProfileId = ref(null);
const newSelectorInput = ref("");

const galleryImages = ref([]);
const gallerySelectionOrder = ref([]);
const galleryModalOpen = ref(false);
const _galleryDragIdx = ref(null);

let _scanTimeout = null;
let _verifyTimer = null;

const uploadSelectedImagesLoading = ref(false);
const downloadZipLoading = ref(false);

const urlInputRef = ref(null);
const previewFrame = ref(null);

// COMPUTED
const hasSelection = computed(() => selectedElements.value.length > 0);
const isMultiSelect = computed(() => selectedElements.value.length > 1);
const primaryElement = computed(() => selectedElements.value[0] || null);

const formattedClass = computed(() => {
    if (!primaryElement.value || !primaryElement.value.className) return "-";
    return primaryElement.value.className
        .trim()
        .split(/\s+/)
        .map((c) => "." + c)
        .join(" ");
});

const formattedId = computed(() => {
    if (!primaryElement.value || !primaryElement.value.id) return "-";
    return "#" + primaryElement.value.id;
});

const multiStats = computed(() => {
    if (!isMultiSelect.value) return {};
    const tags = selectedElements.value.map((e) => e.tagName);
    const uniqueTags = [...new Set(tags)];
    return {
        count: selectedElements.value.length,
        commonTag:
            uniqueTags.length === 1
                ? uniqueTags[0]
                : "Karma (" + uniqueTags.join(", ") + ")",
        totalText: selectedElements.value.reduce(
            (a, e) => a + (e.text ? e.text.length : 0),
            0,
        ),
        totalLinks: selectedElements.value.reduce(
            (a, e) => a + (e.links ? e.links.length : 0),
            0,
        ),
        totalImages: selectedElements.value.reduce(
            (a, e) => a + (e.images ? e.images.length : 0),
            0,
        ),
    };
});

const allSelectedTexts = computed(() => getAggregatedData().texts || []);
const allSelectedLinks = computed(() => getAggregatedData().links || []);
const allSelectedImages = computed(() => getAggregatedData().images || []);
const allSelectedProducts = computed(() => {
    const seen = new Set();
    const out = [];
    selectedElements.value.forEach((el) => {
        (el.products || []).forEach((p) => {
            const k = (p.title || "") + "|" + (p.price || "");
            if (!seen.has(k)) {
                seen.add(k);
                out.push(p);
            }
        });
    });
    return out;
});

const filteredProfiles = computed(() => {
    let filtered = [...profiles.value];
    if (profileSearchTerm.value) {
        const term = profileSearchTerm.value.toLowerCase();
        filtered = filtered.filter(
            (p) =>
                (p.name && p.name.toLowerCase().includes(term)) ||
                (p.domain && p.domain.toLowerCase().includes(term)),
        );
    }
    return filtered.sort((a, b) => {
        const matchA = isProfileMatch(a) ? 1 : 0;
        const matchB = isProfileMatch(b) ? 1 : 0;
        return matchB - matchA;
    });
});

const selectedGalleryCount = computed(
    () => galleryImages.value.filter((img) => img.checked).length,
);

// METHODS
const getFilteredImages = (images) => {
    if (!images || images.length === 0) return [];
    const min = parseInt(minImgWidth.value) || 0;

    let passed = images.filter((img) => {
        let w =
            img.width ||
            (knownImageDimensions.value &&
                knownImageDimensions.value[img.src] &&
                knownImageDimensions.value[img.src].width) ||
            0;
        return w >= min || w === 0 || w === -1;
    });

    if (searchConfig.keywordFilter) {
        const kw = searchConfig.keywordFilter.toLowerCase().trim();
        if (kw) {
            passed = passed.filter((img) => {
                return (
                    (img.src && img.src.toLowerCase().includes(kw)) ||
                    (img.alt && img.alt.toLowerCase().includes(kw))
                );
            });
        }
    }

    if (searchConfig.onlyModernFormats) {
        passed = passed.filter((img) => {
            return (
                !img.src.toLowerCase().includes(".svg") &&
                !img.src.toLowerCase().includes(".gif") &&
                !img.src.toLowerCase().includes("data:image/svg+xml") &&
                !img.src.toLowerCase().includes("data:image/gif")
            );
        });
    }

    if (searchConfig.blockExternal && currentUrl.value) {
        try {
            const targetDomain = new URL(currentUrl.value).hostname.replace(
                "www.",
                "",
            );
            passed = passed.filter((img) => {
                try {
                    const imgDomain = new URL(img.src).hostname.replace(
                        "www.",
                        "",
                    );
                    return (
                        imgDomain.includes(targetDomain) ||
                        targetDomain.includes(imgDomain)
                    );
                } catch (e) {
                    return true;
                }
            });
        } catch (e) {}
    }

    // Boyutlar salt-okunur cache'ten okunur; yükleme watch ile asenkron yapılır (render yan etkisiz)
    passed = passed.map((img) => {
        const cached = knownImageDimensions.value[img.src];
        const w = img.width || (cached && cached.width) || 0;
        const h = img.height || (cached && cached.height) || 0;
        if (w > 0 && h > 0 && (!img.width || !img.height)) {
            return { ...img, width: w, height: h };
        }
        return img;
    });

    if (searchConfig.aspectRatio !== "all") {
        passed = passed.filter((img) => {
            let w = img.width;
            let h = img.height;

            if (w === 0 || h === 0) return false;
            if (w === -1 || h === -1) return true;

            const ratio = w / h;

            if (searchConfig.aspectRatio === "square") {
                return ratio >= 0.75 && ratio <= 1.33;
            } else if (searchConfig.aspectRatio === "portrait") {
                return ratio < 0.75;
            } else if (searchConfig.aspectRatio === "landscape") {
                return ratio > 1.33;
            } else if (searchConfig.aspectRatio === "not_square") {
                return ratio < 0.75 || ratio > 1.33;
            }

            return true;
        });
    }

    // Dedup: klasör + dosya + boyut (aynı isimli farklı resimler ezilmez)
    const unique = new Map();
    passed.forEach((img) => {
        const key = imageDedupKey(img.src, img.width, img.height);
        const exist = unique.get(key);
        if (!exist) unique.set(key, img);
        else if ((exist.width || 0) === 0 && (img.width || 0) > 0)
            unique.set(key, img);
        else if (
            (img.width || 0) * (img.height || 0) >
            (exist.width || 0) * (exist.height || 0)
        )
            unique.set(key, img);
    });
    return Array.from(unique.values());
};

const _dimQueue = new Set();
let _dimRunning = false;
const ensureImageDimensions = (images) => {
    (images || []).forEach((img) => {
        const url = img && img.src;
        if (!url || img.width || knownImageDimensions.value[url]) return;
        _dimQueue.add(url);
    });
    if (_dimRunning) return;
    _dimRunning = true;
    const step = () => {
        const batch = [..._dimQueue].slice(0, 4);
        if (batch.length === 0) {
            _dimRunning = false;
            return;
        }
        batch.forEach((url) => {
            _dimQueue.delete(url);
            if (knownImageDimensions.value[url]) return;
            knownImageDimensions.value[url] = { pending: true };
            const tmp = new Image();
            tmp.onload = () => {
                knownImageDimensions.value[url] = {
                    width: tmp.width,
                    height: tmp.height,
                };
                knownImageDimensions.value = { ...knownImageDimensions.value };
            };
            tmp.onerror = () => {
                knownImageDimensions.value[url] = { width: -1, height: -1 };
                knownImageDimensions.value = { ...knownImageDimensions.value };
            };
            tmp.src = url;
        });
        setTimeout(step, 120);
    };
    step();
};

watch(
    selectedElements,
    (els) => {
        const all = [];
        (els || []).forEach((el) => {
            (el.images || []).forEach((img) => all.push(img));
        });
        if (all.length) ensureImageDimensions(all);
    },
    { deep: false },
);

const highlightElementInIframe = (selector) => {
    if (previewFrame.value && previewFrame.value.contentWindow) {
        previewFrame.value.contentWindow.postMessage(
            { type: "sitebot-highlight-target", selector: selector },
            "*",
        );
    }
};

const clearHighlightInIframe = () => {
    if (previewFrame.value && previewFrame.value.contentWindow) {
        previewFrame.value.contentWindow.postMessage(
            { type: "sitebot-clear-target-highlight" },
            "*",
        );
    }
};

const removeSelectedElement = (idx) => {
    const el = selectedElements.value[idx];
    if (!el) return;
    selectedElements.value.splice(idx, 1);

    if (previewFrame.value && previewFrame.value.contentWindow) {
        const remainingSelectors = selectedElements.value
            .filter((r) => r.selector)
            .map((r) => r.selector);
        previewFrame.value.contentWindow.postMessage(
            {
                type: "sitebot-set-highlights",
                selectors: remainingSelectors,
            },
            "*",
        );
    }
};

const getAggregatedData = () => {
    const allLinks = new Set();
    const allImages = [];
    const allTexts = new Set();
    const seenSrcs = new Set();
    selectedElements.value.forEach((el) => {
        if (el.texts && el.texts.length > 0)
            el.texts.forEach((t) => allTexts.add(t));
        else if (el.text && el.text.trim()) allTexts.add(el.text.trim());
        if (el.links) el.links.forEach((l) => allLinks.add(l));
        if (el.images)
            el.images.forEach((img) => {
                if (!seenSrcs.has(img.src)) {
                    seenSrcs.add(img.src);
                    allImages.push(img);
                }
            });
    });
    return {
        texts: Array.from(allTexts),
        links: Array.from(allLinks),
        images: allImages,
    };
};

const PROXY_PORT_START = 34561;
const PROXY_PORT_END = 34580;
const PROXY_STORAGE_KEY = "sitebot_proxy_url";

const fetchWithTimeout = async (url, ms = 1200) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        return res;
    } finally {
        clearTimeout(t);
    }
};

const loadProxyToken = () => {
    try {
        proxyToken.value = localStorage.getItem(PROXY_TOKEN_KEY) || "";
    } catch (_) {
        proxyToken.value = "";
    }
};
let _tokenReconnectTimer = null;
const saveProxyToken = (t) => {
    proxyToken.value = (t || "").trim();
    try {
        if (proxyToken.value)
            localStorage.setItem(PROXY_TOKEN_KEY, proxyToken.value);
        else localStorage.removeItem(PROXY_TOKEN_KEY);
    } catch (_) {}
    // Token değişince socket'i yeni kimlikle yeniden bağla (debounce)
    if (_tokenReconnectTimer) clearTimeout(_tokenReconnectTimer);
    _tokenReconnectTimer = setTimeout(() => {
        if (isOurBackend()) connectSocket();
    }, 800);
};

// Socket kurulabilen backend'ler: yerel mx_client veya altyapı (mx_webapp).
// Başka hostlara socket denenmez (CORS/token belirsizliği).
const socketConnected = ref(false);
let _socketErrToastShown = false;
const isOurBackend = () => {
    try {
        const u = new URL(PROXY_API_URL.value);
        if (/^(localhost|127\.0\.0\.1)$/i.test(u.hostname)) return true;
        try {
            const w = new URL(WEBAPP_URL);
            return u.protocol === "https:" && u.hostname === w.hostname;
        } catch (_) {
            return false;
        }
    } catch (_) {
        return false;
    }
};

const disconnectSocket = () => {
    try {
        if (socketClient.value) {
            socketClient.value.removeAllListeners();
            socketClient.value.disconnect();
        }
    } catch (_) {}
    socketClient.value = null;
    socketConnected.value = false;
    // Doğrulama sürerken koptuysa sahte animasyona geri dön (bar donmasın)
    if (
        verifyTotal.value > 0 &&
        verifyProgress.value < verifyTotal.value &&
        !_verifyTimer
    ) {
        _verifyTimer = setInterval(() => {
            const cap = Math.max(0, verifyTotal.value - 1);
            if (verifyProgress.value < cap) verifyProgress.value += 1;
        }, 400);
    }
};

const connectSocket = () => {
    disconnectSocket();
    _socketErrToastShown = false;
    if (!isOurBackend()) return;
    try {
        const opts = { reconnectionAttempts: 3, timeout: 5000 };
        if (proxyToken.value) opts.auth = { token: proxyToken.value };
        const s = io(PROXY_API_URL.value, opts);
        socketClient.value = s;
        s.on("connect", () => {
            socketConnected.value = true;
            _socketErrToastShown = false;
        });
        s.on("disconnect", () => {
            socketConnected.value = false;
            if (
                verifyTotal.value > 0 &&
                verifyProgress.value < verifyTotal.value &&
                !_verifyTimer
            ) {
                _verifyTimer = setInterval(() => {
                    const cap = Math.max(0, verifyTotal.value - 1);
                    if (verifyProgress.value < cap) verifyProgress.value += 1;
                }, 400);
            }
        });
        s.on("connect_error", (err) => {
            socketConnected.value = false;
            if (_socketErrToastShown) return;
            _socketErrToastShown = true;
            const msg = (err && err.message) || "bilinmeyen hata";
            if (/yetkisiz|token/i.test(msg)) {
                showToast(
                    "Socket token istiyor — Ayarlar sekmesine token girin",
                    "error",
                );
            } else {
                showToast(
                    "Yerel socket bağlanamadı (" +
                        msg +
                        ") — tahmini ilerleme kullanılacak",
                    "warning",
                );
            }
        });
        s.on("verify-progress", (data) => {
            if (!data || typeof data.processed !== "number") return;
            // Gerçek ilerleme geldi → sahte animasyonu durdur, gerçeği kullan
            if (_verifyTimer) {
                clearInterval(_verifyTimer);
                _verifyTimer = null;
            }
            verifyProgress.value = data.processed;
            if (typeof data.total === "number" && data.total > 0)
                verifyTotal.value = data.total;
        });
    } catch (e) {
        socketConnected.value = false;
    }
};
const authQuery = (qs = "") => {
    if (!proxyToken.value) return qs;
    const sep = qs ? "&" : "?";
    return `${qs}${sep}token=${encodeURIComponent(proxyToken.value)}`;
};
const authHeaders = (h = {}) => {
    if (!proxyToken.value) return h;
    return { ...h, "x-proxy-token": proxyToken.value };
};
const proxyOrigin = () => {
    try {
        return new URL(PROXY_API_URL.value).origin;
    } catch (_) {
        return "";
    }
};
const postToFrame = (msg) => {
    const frame = previewFrame.value;
    if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage(
            { ...msg, frameToken: frameToken.value },
            "*",
        );
    }
};

const detectLocalProxy = async () => {
    const candidates = [];
    try {
        const saved = localStorage.getItem(PROXY_STORAGE_KEY);
        if (saved && saved.startsWith("http://localhost:"))
            candidates.push(saved);
    } catch (_) {}
    for (let p = PROXY_PORT_START; p <= PROXY_PORT_END; p++) {
        const base = `http://localhost:${p}`;
        if (!candidates.includes(base)) candidates.push(base);
    }
    for (const base of candidates) {
        try {
            const res = await fetchWithTimeout(`${base}/health`, 1000);
            if (!res.ok) continue;
            const data = await res.json();
            if (data && data.status == "ok") return base;
        } catch (_) {
            // sonraki portu dene
        }
    }
    return null;
};

const init = async () => {
    loadProxyToken();
    try {
        const found = await detectLocalProxy();
        if (found) {
            PROXY_API_URL.value = found;
            try {
                localStorage.setItem(PROXY_STORAGE_KEY, found);
            } catch (_) {}
        } else {
            // Kayıtlı port da çalışmıyorsa temizle, uzak proxy'de kal
            try {
                localStorage.removeItem(PROXY_STORAGE_KEY);
            } catch (_) {}
        }
    } catch (e) {
        // Servis kapalı
    }
    console.log(PROXY_API_URL.value);

    connectSocket();
    loadProfiles();
    loadSiteHistory();
    window.addEventListener("message", handleFrameMessage);
};

const SITE_HISTORY_KEY = "sitebot_site_history";
const loadSiteHistory = () => {
    try {
        const raw = localStorage.getItem(SITE_HISTORY_KEY);
        siteHistory.value = raw ? JSON.parse(raw).slice(0, 20) : [];
    } catch (_) {
        siteHistory.value = [];
    }
};
const pushSiteHistory = (url) => {
    try {
        const entry = { url, at: new Date().toISOString() };
        siteHistory.value = [
            entry,
            ...siteHistory.value.filter((h) => h.url !== url),
        ].slice(0, 20);
        localStorage.setItem(
            SITE_HISTORY_KEY,
            JSON.stringify(siteHistory.value),
        );
    } catch (_) {}
};

const loadSite = async (urlOverride, skipClear = false) => {
    let url =
        typeof urlOverride === "string" ? urlOverride : urlInput.value.trim();
    if (typeof urlOverride === "string") urlInput.value = url;
    if (!url) {
        showToast("Lütfen bir URL girin", "error");
        return;
    }
    if (!url.startsWith("http://") && !url.startsWith("https://"))
        url = "https://" + url;

    if (!isPaginationRunning.value && !skipClear) {
        selectedElements.value = [];
        galleryImages.value = [];
        pendingSelector.value = null;
    }

    isProxyError.value = false;
    isLoading.value = true;
    loadingText.value = "Site Yükleniyor 🌐...";
    statusType.value = "loading";
    statusText.value = "Yükleniyor...";

    try {
        frameToken.value =
            Math.random().toString(36).slice(2) + Date.now().toString(36);
        const proxyUrl = `${PROXY_API_URL.value}/proxy?url=${encodeURIComponent(url)}&mode=${isDynamicScraping.value ? "dynamic" : "static"}${proxyToken.value ? `&token=${encodeURIComponent(proxyToken.value)}` : ""}`;
        const frame = previewFrame.value;
        if (!frame) return;

        frame.onload = () => {
            if (isProxyError.value) return;

            currentUrl.value = url;
            previewUrl.value = url;
            pushSiteHistory(url);

            setTimeout(() => {
                try {
                    if (frame.contentWindow) {
                        const tk = frameToken.value;
                        frame.contentWindow.postMessage(
                            {
                                type: "TOGGLE_INSPECTOR",
                                active: isInspectorActive.value,
                                frameToken: tk,
                            },
                            "*",
                        );
                        frame.contentWindow.postMessage(
                            {
                                type: "sitebot-toggle-inspector",
                                active: isInspectorActive.value,
                                frameToken: tk,
                            },
                            "*",
                        );
                        frame.contentWindow.postMessage(
                            {
                                type: "TOGGLE_MOUSE_INTERACTION",
                                active: isMouseInteractionActive.value,
                                frameToken: tk,
                            },
                            "*",
                        );
                    }
                } catch (e) {}
            }, 300);

            if (urlInput.value != "") {
                setTimeout(() => {
                    deepScan();
                }, 800);
            }

            if (pendingSelector.value) {
                restoreSelection(pendingSelector.value);
                pendingSelector.value = null;
            }
            if (pendingSelectors.value.length > 0) {
                applyPendingSelectors();
            }

            statusType.value = "success";
            statusText.value = "Yüklendi";
            isLoading.value = false;
            showToast("Site başarıyla yüklendi", "success");
        };

        frame.onerror = () => {
            statusType.value = "error";
            statusText.value = "Yükleme hatası";
            isLoading.value = false;
            showToast("Site yüklenemedi", "error");
        };

        frame.src = proxyUrl;
        showFrame.value = true;
    } catch (error) {
        statusType.value = "error";
        statusText.value = "Hata";
        isLoading.value = false;
        showToast("Site yüklenemedi: " + error.message, "error");
    }
};

const handleFrameMessage = (event) => {
    // Yalnızca proxy origin'inden gelen mesajları kabul et (sahte sitebot-select engeli)
    const expected = proxyOrigin();
    if (
        expected &&
        event.origin &&
        event.origin !== expected &&
        event.origin !== "null"
    ) {
        return;
    }
    const {
        type,
        data,
        status,
        message,
        frameToken: msgToken,
    } = event.data || {};
    // AutoScript seçici testi yanıtı
    if (type === "sitebot-test-result") {
        const cb = _asTestResolve;
        _asTestResolve = null;
        if (cb)
            cb({
                count: event.data?.count || 0,
                error: event.data?.error,
                first: event.data?.results?.[0]?.text || "",
                html: event.data?.results?.[0]?.html || "",
            });
        return;
    }
    // Token eşleşmiyorsa yoksay (eski inspector mesajları tokensiz olabilir → uyarıp kabul etme)
    if (
        frameToken.value &&
        msgToken !== undefined &&
        msgToken !== frameToken.value
    ) {
        return;
    }

    if (type === "sitebot-proxy-error") {
        isProxyError.value = true;
        isLoading.value = false;
        statusType.value = "error";
        statusText.value = "Bağlantı Hatası: " + (status || 502);
        if (_scanTimeout) clearTimeout(_scanTimeout);
        return;
    }

    if (type === "sitebot-select") {
        if (typeof _asSelectResolve === "function") {
            const f = _asSelectResolve;
            _asSelectResolve = null;
            try {
                f();
            } catch (_) {}
        }
        const dataArr = Array.isArray(data) ? data : [data];
        selectedElements.value = dataArr;
        recordSelectorMemory(dataArr);
        buildGalleryImages();
    }
    if (type === "sitebot-navigate") {
        const navUrl = event.data.url;
        if (navUrl) {
            urlInput.value = navUrl;
            loadSite(navUrl);
        }
    }
    if (type === "sitebot-scan-done") {
        if (_scanTimeout) clearTimeout(_scanTimeout);
        isLoading.value = false;
        statusType.value = "success";
        statusText.value = "Tarama Bitti";
        showToast(
            "Tarama/Kaydırma tamamlandı! Şimdi seçiminizi yapabilirsiniz. ⚡",
            "success",
        );

        if (!isPaginationRunning.value) {
            clearSelection();
            const matchedProfile = profiles.value.find((p) =>
                isProfileMatch(p),
            );
            if (matchedProfile) {
                setTimeout(() => {
                    loadProfile(matchedProfile);
                    showToast(
                        `✨ ${matchedProfile.name} profili otomatik olarak uygulandı!`,
                        "success",
                    );
                }, 300);
            } else {
                const sug = suggestedSelectors.value;
                if (sug.length && (sug[0].count || 0) >= 2) {
                    setTimeout(() => {
                        showToast(
                            `💡 Geçmişte bu sitede “${sug[0].selector}” kullandın (${sug[0].count} kez) — Profil sekmesinden uygulayabilirsin`,
                            "info",
                        );
                    }, 300);
                }
            }
        }
    }
    if (type === "sitebot-next-failed") {
        stopPagination();
        showToast("Sonraki sayfa butonu bulunamadı, tarama bitti.", "success");
    }
};

const stopPagination = () => {
    isPaginationRunning.value = false;
    postToFrame({ type: "sitebot-cancel-scan" });
};

const toggleInspector = () => {
    isInspectorActive.value = !isInspectorActive.value;
    if (previewFrame.value && previewFrame.value.contentWindow) {
        previewFrame.value.contentWindow.postMessage(
            {
                type: "TOGGLE_INSPECTOR",
                active: isInspectorActive.value,
            },
            "*",
        );
    }
    showToast(
        isInspectorActive.value ? "Inspector açık" : "Inspector kapalı",
        "success",
    );
};

const toggleAggressiveScan = () => {
    isAggressiveScan.value = !isAggressiveScan.value;
    if (isAggressiveScan.value) {
        showToast(
            "🔥 Agresif Tarama AKTİF. DeepScan (⚡) kullanıldığında derinlemesine taranacak.",
            "success",
        );
    } else {
        showToast(
            "❄️ Normal Tarama AKTİF. DeepScan (⚡) kullanıldığında sadece sayfa kaydırılacak.",
            "info",
        );
    }
};

const toggleDynamicScraping = () => {
    isDynamicScraping.value = !isDynamicScraping.value;
    if (isDynamicScraping.value) {
        showToast(
            "🤖 Dinamik Tarama AÇIK. Site yüklenirken Puppeteer kullanılacak (Daha yavaş ama kesin).",
            "success",
        );
    } else {
        showToast(
            "⚡ Dinamik Tarama KAPALI. Hızlı Axios proxy kullanılacak.",
            "info",
        );
    }
};

const toggleMouseInteraction = () => {
    isMouseInteractionActive.value = !isMouseInteractionActive.value;
    if (previewFrame.value && previewFrame.value.contentWindow) {
        previewFrame.value.contentWindow.postMessage(
            {
                type: "TOGGLE_MOUSE_INTERACTION",
                active: isMouseInteractionActive.value,
            },
            "*",
        );
    }
    showToast(
        isMouseInteractionActive.value
            ? "Fare Tıklamaları Açıldı (Sitede gezinebilirsiniz)"
            : "Fare Tıklamaları Kapatıldı (Tıklamalar engellenecek)",
        "info",
    );
};

const updateSearchConfig = () => {
    if (previewFrame.value && previewFrame.value.contentWindow) {
        previewFrame.value.contentWindow.postMessage(
            {
                type: "sitebot-update-config",
                config: JSON.parse(JSON.stringify(searchConfig)),
            },
            "*",
        );

        if (hasSelection.value) {
            setTimeout(() => {
                if (previewFrame.value && previewFrame.value.contentWindow) {
                    previewFrame.value.contentWindow.postMessage(
                        { type: "sitebot-re-evaluate" },
                        "*",
                    );
                }
            }, 100);
        }
    }
};

const cancelScan = () => {
    scanCancelled.value = true;
    if (_scanTimeout) {
        clearTimeout(_scanTimeout);
        _scanTimeout = null;
    }
    isLoading.value = false;
    statusType.value = "";
    statusText.value = "İptal edildi";
    postToFrame({ type: "sitebot-cancel-scan" });
    showToast("Tarama iptal edildi", "info");
};

const deepScan = () => {
    const frame = previewFrame.value;
    if (!frame || !frame.contentWindow) return;

    scanCancelled.value = false;
    isLoading.value = true;
    loadingText.value = isAggressiveScan.value
        ? "Derin API Taraması Yapılıyor 🔍 (Lütfen Bekleyin)..."
        : "Sayfa Taranıyor 🚀...";
    statusType.value = "loading";
    statusText.value = "Tarama Yapılıyor...";

    // Dinamik timeout: sayfa yüksekliğine göre 8-25sn
    let dynTimeout = 15000;
    try {
        const h = frame.contentDocument
            ? frame.contentDocument.body?.scrollHeight || 0
            : 0;
        dynTimeout = Math.max(
            8000,
            Math.min(25000, 8000 + Math.round(h / 400)),
        );
    } catch (_) {}
    if (_scanTimeout) clearTimeout(_scanTimeout);
    _scanTimeout = setTimeout(() => {
        if (isLoading.value && !scanCancelled.value) {
            isLoading.value = false;
            statusType.value = "error";
            statusText.value = "Tarama Zaman Aşımı";
            showToast("Tarama başarısız oldu veya çok uzun sürdü!", "error");
        }
    }, dynTimeout);

    if (isAggressiveScan.value) {
        showToast(
            "🔥 Agresif Tarama: Öğeler API düzeyinde tetikleniyor (Lütfen bekleyin)...",
            "success",
        );
        postToFrame({ type: "sitebot-deep-scan" });
    } else {
        showToast("❄️ Normal Tarama: Sayfa yavaşça kaydırılıyor...", "success");
        postToFrame({ type: "sitebot-auto-scroll" });
    }
};

const clearSelection = () => {
    selectedElements.value = [];
    galleryImages.value = [];
    searchConfig.keywordFilter = "";
    const frame = previewFrame.value;
    if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage(
            { type: "sitebot-clear-selection" },
            "*",
        );
    }
    showToast("Seçim temizlendi", "success");
};

const clearAll = () => {
    urlInput.value = "";
    currentUrl.value = "";
    previewUrl.value = "";
    showFrame.value = false;

    selectedElements.value = [];
    isInspectorActive.value = true;
    isAggressiveScan.value = true;
    activeTab.value = "element";
    isLoading.value = false;
    loadingText.value = "Yükleniyor...";
    statusType.value = "";
    statusText.value = "Hazır";
    pendingSelector.value = null;
    pendingSelectors.value = [];

    galleryImages.value = [];
    gallerySelectionOrder.value = [];
    galleryModalOpen.value = false;
    _galleryDragIdx.value = null;

    profileModalOpen.value = false;
    editingProfileId.value = null;
    profileName.value = "";
    profileDomain.value = "";
    profileSelectors.value = [];
    profileMinImgWidth.value = 0;
    profileSearchConfig.imgTags = true;
    profileSearchConfig.aHref = true;
    profileSearchConfig.fancybox = true;
    profileSearchConfig.dataImage = true;
    profileSearchConfig.cssBackground = true;
    profileSearchConfig.lazyLoadTags = true;
    profileSearchConfig.onlyModernFormats = true;
    profileSearchConfig.blockExternal = false;
    profileSearchConfig.aspectRatio = "all";
    profileSearchConfig.keywordFilter = "";
    newSelectorInput.value = "";
    uploadSelectedImagesLoading.value = false;

    const frame = previewFrame.value;
    if (frame) {
        frame.src = "about:blank";
    }

    showToast("Uygulama sıfırlandı 🔄", "success");
};

const restoreSelection = (selector) => {
    showToast("Seçim geri yükleniyor...", "success");
    setTimeout(() => {
        const frame = previewFrame.value;
        if (frame && frame.contentWindow) {
            frame.contentWindow.postMessage(
                { type: "sitebot-restore-selection", selector },
                "*",
            );
        }
    }, 1000);
};

const selectParent = () => {
    if (!hasSelection.value) return;
    const frame = previewFrame.value;
    if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ type: "sitebot-select-parent" }, "*");
    }
};

const selectChild = () => {
    if (!hasSelection.value) return;
    const frame = previewFrame.value;
    if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ type: "sitebot-select-child" }, "*");
    }
};

// ---- AutoScript köprüsü: Inspector seçimini script seçicisine çevir ----
const asPick = ref({
    card: "",
    link: "",
    name: "",
    category: "",
    images: "",
    listUrl: "",
    detailUrl: "",
});
const asTesting = ref("");
const asMsg = ref("");
let _asTestResolve = null;
let _asSelectResolve = null;
const waitSelect = (ms = 5000) =>
    new Promise((res) => {
        let done = false;
        const to = setTimeout(() => {
            if (!done) {
                done = true;
                _asSelectResolve = null;
                res(false);
            }
        }, ms);
        _asSelectResolve = () => {
            if (done) return;
            done = true;
            clearTimeout(to);
            res(true);
        };
    });
const stripNthLocal = (sel) =>
    String(sel || "").replace(/:nth-of-type\(\d+\)|:nth-child\(\d+\)/g, "");
const shortSelLocal = (tagName, className) => {
    const tag = String(tagName || "div").toLowerCase();
    const tokens = String(className || "")
        .trim()
        .split(/\s+/)
        .filter((c) => c && !/[:[\]]/.test(c));
    const stable = tokens.filter((c) => !/\d$/.test(c)).slice(0, 2);
    const use = stable.length ? stable : tokens.slice(0, 1);
    return use.length ? tag + "." + use.join(".") : tag;
};
const asTestCount = (selector, timeoutMs = 8000) =>
    new Promise((resolve) => {
        let done = false;
        const to = setTimeout(() => {
            if (!done) {
                done = true;
                _asTestResolve = null;
                resolve({ error: "zaman aşımı" });
            }
        }, timeoutMs);
        _asTestResolve = (payload) => {
            if (done) return;
            done = true;
            clearTimeout(to);
            resolve(payload || {});
        };
        postToFrame({ type: "sitebot-test-selector", selector });
    });
const asGeneralizeCard = async (sel) => {
    const segs = stripNthLocal(sel)
        .split(/\s*>\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
    const full = segs.join(" > ");
    let firstCount = 0;
    let fallback = null;
    for (let drop = 0; drop < segs.length; drop++) {
        const cur = segs.slice(0, segs.length - drop).join(" > ");
        if (!cur) break;
        const r = await asTestCount(cur);
        if (r.error) return { selector: full, count: 0, error: r.error };
        if (drop === 0) firstCount = r.count || 0;
        const hasLink = /<a[^>]+href/i.test(r.html || "");
        const hasText = (r.first || "").trim().length > 10;
        // Kart = link içeren + yazılı, tekrarlayan en derindeki kutu
        if ((r.count || 0) > 1 && hasLink) {
            if (hasText) return { selector: cur, count: r.count };
            if (!fallback) fallback = { selector: cur, count: r.count };
        }
    }
    if (fallback) return fallback;
    return { selector: full, count: firstCount, single: true };
};
const asAssign = async (role) => {
    const el = primaryElement.value;
    if (!el || !el.selector) {
        asMsg.value = "Önce sitede bir elemente tıklayın";
        return;
    }
    const pageUrl = previewUrl.value || currentUrl.value || urlInput.value;
    asTesting.value = role;
    asMsg.value = "";
    try {
        // Link rolü: <a> değilse parent linke kadar üste tırman
        // (hover katmanları tıklamayı yutar, Parent Link doğrudur)
        let tel = el;
        if (role === "link") {
            for (let i = 0; i < 6 && tel && tel.tagName !== "a"; i++) {
                if (!tel.parentLink) break;
                postToFrame({ type: "sitebot-select-parent" });
                await waitSelect(5000);
                tel = primaryElement.value;
            }
            if (!tel || tel.tagName !== "a") {
                asMsg.value = `❌ Link bulunamadı — ürün kutusunun içindeki bir bağlantıya tıklayın (şu an <${tel?.tagName || "?"}> seçili)`;
                return;
            }
        }
        if (role === "card") {
            const g = await asGeneralizeCard(el.selector);
            if (g.error) {
                asMsg.value = "Test hatası: " + g.error;
                return;
            }
            if (g.count <= 1) {
                asMsg.value =
                    `❌ Kart bulunamadı (${g.count} eşleşme) — ürün kutusunun TA KENDİSİNE tıklayın, sayfa kapsayıcısına değil ` +
                    `(örn. .proList değil .proList .item). Kaydedilmedi.`;
                return;
            }
            asPick.value.card = g.selector;
            asPick.value.listUrl = pageUrl;
            asPick.value._lastCardCount = g.count;
            asMsg.value = `Kart OK (${g.count} eşleşme)`;
        } else {
            const src = role === "link" ? tel : el;
            let short = shortSelLocal(src.tagName, src.className);
            // Kategori: breadcrumb içindeyse tek link değil kapsayıcı alınır
            // (derinlik üründen ürüne değişir, tüm yazı eşleşmede kullanılır)
            if (role === "category") {
                const m = String(src.selector || "").match(
                    /\.[\w-]*breadcrumb[\w-]*/i,
                );
                if (m) short = m[0];
            }
            const r = await asTestCount(short);
            if (r.error) {
                asMsg.value = "Test hatası: " + r.error;
                return;
            }
            const cnt = r.count || 0;
            const sample = (r.first || "").substring(0, 60);
            if (role === "link") {
                asPick.value.link = short;
                asPick.value.listUrl = asPick.value.listUrl || pageUrl;
            }
            if (role === "name") {
                asPick.value.name = short;
                asPick.value.detailUrl = pageUrl;
            }
            if (role === "category") {
                asPick.value.category = short;
                asPick.value.detailUrl = pageUrl;
            }
            if (role === "images") {
                asPick.value.images = short;
                asPick.value.detailUrl = pageUrl;
            }
            let warn = "";
            if ((role === "name" || role === "category") && cnt !== 1)
                warn = " (detayda 1 olmalı!)";
            if (role === "images" && cnt === 0) warn = " (hiç eşleşmedi!)";
            if (
                (role === "name" || role === "category" || role === "images") &&
                asPick.value.listUrl &&
                pageUrl === asPick.value.listUrl
            )
                warn += " ⚠ liste sayfasındasın — detay sayfasında seç";
            asMsg.value =
                `${short}: ${cnt} eşleşme` +
                (sample ? ` · örnek: "${sample}"` : "") +
                warn;
        }
        try {
            const PICK_KEY = "mx_autoscript_pick_v1";
            localStorage.setItem(
                PICK_KEY,
                JSON.stringify({ at: Date.now(), ...asPick.value }),
            );
            if (props.pickRole) {
                const savedSel =
                    role === "card"
                        ? asPick.value.card
                        : role === "link"
                          ? asPick.value.link
                          : role === "name"
                            ? asPick.value.name
                            : role === "category"
                              ? asPick.value.category
                              : asPick.value.images;
                emit("aspick", {
                    role,
                    selector: savedSel,
                    count:
                        role === "card"
                            ? asPick.value._lastCardCount || 0
                            : undefined,
                    pageUrl,
                    pick: { ...asPick.value },
                });
            }
        } catch (_) {}
    } finally {
        asTesting.value = "";
    }
};
const asGoScript = () => {
    try {
        const PICK_KEY = "mx_autoscript_pick_v1";
        localStorage.setItem(
            PICK_KEY,
            JSON.stringify({ at: Date.now(), ...asPick.value }),
        );
    } catch (_) {}
    window.location.href = "/mobix/prodecer/autoscript/add";
};

const buildGalleryImages = async () => {
    const rawImages = [];
    const seenSrcs = new Set();

    selectedElements.value.forEach((el) => {
        if (el.images) {
            el.images.forEach((img) => {
                if (!seenSrcs.has(img.src)) {
                    seenSrcs.add(img.src);
                    rawImages.push({
                        src: img.src,
                        alt: img.alt || "",
                    });
                }
            });
        }
    });

    if (rawImages.length === 0) {
        galleryImages.value = [];
        verifyProgress.value = 0;
        verifyTotal.value = 0;
        return;
    }

    const min = parseInt(minImgWidth.value) || 0;
    galleryImages.value = [];
    verifyProgress.value = 0;
    verifyTotal.value = rawImages.length;
    // /verify-images tek POST olduğu için gerçek ara ilerleme gelmez;
    // bar takılı kalmasın diye animasyonlu sahte ilerleme + bitişte kapatma
    if (_verifyTimer) {
        clearInterval(_verifyTimer);
        _verifyTimer = null;
    }
    _verifyTimer = setInterval(() => {
        const cap = Math.max(0, verifyTotal.value - 1);
        if (verifyProgress.value < cap) verifyProgress.value += 1;
    }, 400);
    const finishVerifyBar = () => {
        if (_verifyTimer) {
            clearInterval(_verifyTimer);
            _verifyTimer = null;
        }
        verifyProgress.value = verifyTotal.value;
        // v-show koşulu (progress < total) kapanınca bar gizlenir;
        // bir sonraki taramada temiz başlamak için sayaçları sıfırla
        setTimeout(() => {
            verifyProgress.value = 0;
            verifyTotal.value = 0;
        }, 600);
    };
    showToast(
        `⏳ ${rawImages.length} resim backend'de doğrulanıyor...`,
        "success",
    );

    try {
        const response = await fetch(`${PROXY_API_URL.value}/verify-images`, {
            method: "POST",
            headers: authHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({
                images: rawImages,
                minWidth: min,
            }),
        });

        if (response.status === 401) {
            finishVerifyBar();
            showToast(
                "Yerel API token istiyor — Ayarlar sekmesine token girin",
                "error",
            );
            activeTab.value = "settings";
            throw new Error("Yetkisiz (token)");
        }
        if (!response.ok) throw new Error("API Hatası");
        const data = await response.json();

        const uniqueFiles = new Map();
        const validImages = data.success || [];

        validImages.forEach((img) => {
            const key = imageDedupKey(img.src, img.width, img.height);
            const exist = uniqueFiles.get(key);
            if (!exist) uniqueFiles.set(key, img);
            else if (
                (img.width || 0) * (img.height || 0) >
                (exist.width || 0) * (exist.height || 0)
            )
                uniqueFiles.set(key, img);
        });

        let finalImages = Array.from(uniqueFiles.values());

        // Galeri sıralaması
        const sizeOf = (i) => (i.width || 0) * (i.height || 0);
        if (gallerySort.value === "size-desc")
            finalImages.sort((a, b) => sizeOf(b) - sizeOf(a));
        else if (gallerySort.value === "size-asc")
            finalImages.sort((a, b) => sizeOf(a) - sizeOf(b));
        else if (gallerySort.value === "name")
            finalImages.sort((a, b) =>
                String(a.src).localeCompare(String(b.src)),
            );
        if (galleryOnlyLarge.value) {
            const min = parseInt(minImgWidth.value) || 0;
            finalImages = finalImages.filter((i) => (i.width || 0) >= min);
        }

        if (searchConfig.aspectRatio !== "all") {
            finalImages = finalImages.filter((img) => {
                if (!img.width || !img.height) return true;

                const ratio = img.width / img.height;

                if (searchConfig.aspectRatio === "square") {
                    return ratio >= 0.75 && ratio <= 1.33;
                } else if (searchConfig.aspectRatio === "portrait") {
                    return ratio < 0.75;
                } else if (searchConfig.aspectRatio === "landscape") {
                    return ratio > 1.33;
                } else if (searchConfig.aspectRatio === "not_square") {
                    return ratio < 0.75 || ratio > 1.33;
                }

                return true;
            });
        }

        galleryImages.value = finalImages.map((img) => ({
            ...img,
            checked: img.checked ?? true,
        }));
        gallerySelectionOrder.value = galleryImages.value.filter(
            (img) => img.checked,
        );

        if (galleryImages.value.length > 0) {
            showToast(
                `✅ ${galleryImages.value.length} orijinal benzersiz görsel onaylandı!`,
                "success",
            );
        } else {
            showToast(
                "Görsel bulundu ama minWidth kriterini (küçük oldukları için) geçemediler.",
                "error",
            );
        }
        finishVerifyBar();
    } catch (err) {
        console.error("Verify error:", err);
        showToast(
            "Backend doğrulama hatası! (Küçük resimler elenmeden tamamı gösteriliyor)",
            "error",
        );
        galleryImages.value = rawImages.map((img) => ({
            ...img,
            checked: true,
            width: 0,
            height: 0,
        }));
        gallerySelectionOrder.value = galleryImages.value.filter(
            (img) => img.checked,
        );
        finishVerifyBar();
    }
};

const selectOnlyLarge = () => {
    const min = parseInt(minImgWidth.value) || 0;
    galleryImages.value.forEach((img) => {
        const ok = (img.width || 0) >= min;
        img.checked = ok;
    });
    gallerySelectionOrder.value = galleryImages.value.filter(
        (img) => img.checked,
    );
};

watch(gallerySort, () => {
    const sizeOf = (i) => (i.width || 0) * (i.height || 0);
    if (gallerySort.value === "size-desc")
        galleryImages.value.sort((a, b) => sizeOf(b) - sizeOf(a));
    else if (gallerySort.value === "size-asc")
        galleryImages.value.sort((a, b) => sizeOf(a) - sizeOf(b));
    else if (gallerySort.value === "name")
        galleryImages.value.sort((a, b) =>
            String(a.src).localeCompare(String(b.src)),
        );
});

const toggleAllGallery = () => {
    const allChecked = galleryImages.value.every((img) => img.checked);
    if (allChecked) {
        galleryImages.value.forEach((img) => (img.checked = false));
        gallerySelectionOrder.value = [];
    } else {
        galleryImages.value.forEach((img) => {
            if (!img.checked) {
                img.checked = true;
                gallerySelectionOrder.value.push(img);
            }
        });
    }
};

const toggleImageSelection = (img) => {
    img.checked = !img.checked;
    if (img.checked) {
        gallerySelectionOrder.value.push(img);
    } else {
        const idx = gallerySelectionOrder.value.indexOf(img);
        if (idx > -1) gallerySelectionOrder.value.splice(idx, 1);
    }
};

const getSelectionOrder = (img) => {
    const idx = gallerySelectionOrder.value.indexOf(img);
    return idx > -1 ? idx + 1 : "";
};

const galleryDragStart = (idx) => {
    _galleryDragIdx.value = idx;
};
const galleryDragOver = (idx) => {
    /* prevent default */
};
const galleryDrop = (targetIdx) => {
    if (_galleryDragIdx.value === null || _galleryDragIdx.value === targetIdx)
        return;
    const arr = [...galleryImages.value];
    const [moved] = arr.splice(_galleryDragIdx.value, 1);
    arr.splice(targetIdx, 0, moved);
    galleryImages.value = arr;
    _galleryDragIdx.value = null;
};
const galleryDragEnd = () => {
    _galleryDragIdx.value = null;
};

const uploadSelectedImages = async () => {
    uploadSelectedImagesLoading.value = true;
    const selected = gallerySelectionOrder.value
        .filter((img) => img.checked)
        .map((img, idx) => ({
            order: idx + 1,
            src: img.src,
            alt: img.alt,
            width: img.width,
            height: img.height,
        }));

    urlImageData.value = [];

    try {
        if (!isOurBackend()) {
            // Tanınmayan uzak sunucu: electron-file yok say, URL'leri aynen ilet
            for (const item of selected) {
                urlImageData.value.push(item);
            }
        } else {
            const UPLOAD_CONCURRENCY = 4;
            const results = await runWithConcurrency(
                selected,
                UPLOAD_CONCURRENCY,
                (item) => electronDownloadAndAdd(item),
            );

            results
                .filter((r) => r !== null)
                .forEach((fileData) => urlImageData.value.push(fileData));

            const failed = results.filter((r) => r === null).length;
            if (failed > 0) {
                showToast(`${failed} görsel indirilemedi (atlandı)`, "warning");
            }
        }

        emit("select", urlImageData.value);
        showToast("Görseller başarıyla eklendi", "success");

        clearAll();
        visible.value = false;
    } catch (err) {
        console.error("Upload error:", err);
        showToast("Görsel ekleme hatası!", "error");
    } finally {
        uploadSelectedImagesLoading.value = false;
    }
};

const downloadZip = async () => {
    const selected = galleryImages.value
        .filter((img) => img.checked)
        .map((img) => img.src);
    if (selected.length === 0)
        return showToast("Lütfen indirilecek resimleri seçin.", "error");

    downloadZipLoading.value = true;
    showToast(`ZIP hazırlanıyor... (${selected.length} resim)`, "info");
    try {
        const res = await fetch(`${PROXY_API_URL.value}/download-zip`, {
            method: "POST",
            headers: authHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ images: selected }),
        });
        if (res.status === 401) {
            showToast(
                "Yerel API token istiyor — Ayarlar sekmesine token girin",
                "error",
            );
            activeTab.value = "settings";
            throw new Error("Yetkisiz (token)");
        }
        if (res.status === 413) throw new Error("ZIP boyut limiti aşıldı");
        if (!res.ok) throw new Error("ZIP API Hatası");
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `images-${Date.now()}.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        showToast("ZIP başarıyla indirildi!", "success");
    } catch (e) {
        console.error("ZIP Error:", e);
        showToast("ZIP indirme hatası!", "error");
    } finally {
        downloadZipLoading.value = false;
    }
};

const resizeImage = (blob, targetWidth, targetHeight, quality = 0.95) => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(blob);

        img.onload = () => {
            const origWidth = img.naturalWidth;
            const origHeight = img.naturalHeight;

            let finalWidth, finalHeight;

            if (origHeight >= origWidth) {
                finalHeight =
                    origHeight > targetHeight ? targetHeight : origHeight;
                finalWidth = Math.round(finalHeight * (origWidth / origHeight));
            } else {
                finalWidth = origWidth > targetWidth ? targetWidth : origWidth;
                finalHeight = Math.round(finalWidth * (origHeight / origWidth));
            }

            let currentWidth = origWidth;
            let currentHeight = origHeight;
            let canvas = document.createElement("canvas");
            let ctx = canvas.getContext("2d");

            canvas.width = currentWidth;
            canvas.height = currentHeight;
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(img, 0, 0, currentWidth, currentHeight);

            while (
                currentWidth * 0.5 > finalWidth ||
                currentHeight * 0.5 > finalHeight
            ) {
                const stepWidth = Math.max(
                    Math.round(currentWidth * 0.5),
                    finalWidth,
                );
                const stepHeight = Math.max(
                    Math.round(currentHeight * 0.5),
                    finalHeight,
                );

                const stepCanvas = document.createElement("canvas");
                stepCanvas.width = stepWidth;
                stepCanvas.height = stepHeight;

                const stepCtx = stepCanvas.getContext("2d");
                stepCtx.imageSmoothingEnabled = true;
                stepCtx.imageSmoothingQuality = "high";
                stepCtx.drawImage(canvas, 0, 0, stepWidth, stepHeight);

                canvas = stepCanvas;
                currentWidth = stepWidth;
                currentHeight = stepHeight;
            }

            const finalCanvas = document.createElement("canvas");
            finalCanvas.width = finalWidth;
            finalCanvas.height = finalHeight;

            const finalCtx = finalCanvas.getContext("2d");
            finalCtx.imageSmoothingEnabled = true;
            finalCtx.imageSmoothingQuality = "high";
            finalCtx.drawImage(canvas, 0, 0, finalWidth, finalHeight);

            URL.revokeObjectURL(url);

            const fmt = (exportFormat.value || "webp").toLowerCase();
            const mimeType =
                fmt === "jpeg"
                    ? "image/jpeg"
                    : fmt === "png"
                      ? "image/png"
                      : "image/webp";
            const q = fmt === "png" ? undefined : quality;

            finalCanvas.toBlob(
                (resizedBlob) => {
                    if (resizedBlob) {
                        resolve({
                            blob: resizedBlob,
                            width: finalWidth,
                            height: finalHeight,
                            mimeType,
                        });
                    } else {
                        reject(new Error("Canvas toBlob başarısız"));
                    }
                },
                mimeType,
                q,
            );
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("Görsel yüklenemedi"));
        };

        img.src = url;
    });
};

const buildElectronFileUrl = (src) => {
    // Query-string tabanlı: ? & # içeren URL'ler path'e gömülünce kırılıyordu
    const tk = proxyToken.value
        ? `&token=${encodeURIComponent(proxyToken.value)}`
        : "";
    return `${PROXY_API_URL.value}/electron-file?url=${encodeURIComponent(src)}${tk}`;
};

const electronDownloadAndAdd = async (
    item,
    targetWidth = props.resizeConfig.width,
    targetHeight = props.resizeConfig.height,
    retries = 1,
) => {
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            const response = await fetch(buildElectronFileUrl(item.src));
            if (!response.ok)
                throw new Error("İndirme başarısız: " + response.status);

            const blob = await response.blob();

            let rawName = "image";
            try {
                rawName =
                    new URL(item.src).pathname.split("/").pop() || "image";
            } catch (_) {}
            const fmt = (exportFormat.value || "webp").toLowerCase();
            const ext = fmt === "jpeg" ? "jpg" : fmt === "png" ? "png" : "webp";
            // Sürükle-bırak sırası korunur: 01-isim.ext
            const fileName = orderedFileName(item.order, rawName, ext);

            const resizeResult = await resizeImage(
                blob,
                targetWidth,
                targetHeight,
                exportQuality.value || 0.9,
            );
            const file = new File([resizeResult.blob], fileName, {
                type: resizeResult.mimeType || "image/" + ext,
            });

            return {
                type: "local",
                file: file,
                name: file.name,
                src: URL.createObjectURL(file),
                size: file.size,
                sizeKB: (file.size / 1024).toFixed(1),
                sizeMB: (file.size / 1024 / 1024).toFixed(2),
                width: resizeResult.width,
                height: resizeResult.height,
                order: item.order || 1,
            };
        } catch (err) {
            lastErr = err;
            console.warn(
                `Görsel indirilemedi (deneme ${attempt + 1}/${retries + 1}):`,
                item.src,
                err.message,
            );
            if (attempt < retries)
                await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        }
    }
    console.warn("Görsel indirilemedi:", item.src, lastErr && lastErr.message);
    return null;
};

// Sınırlı concurrency ile paralel çalıştırma (RAM/CPU dostu yükleme)
const runWithConcurrency = async (items, limit, fn) => {
    const results = new Array(items.length);
    let next = 0;
    const workers = Array.from(
        { length: Math.min(limit, items.length) },
        async () => {
            while (true) {
                const i = next++;
                if (i >= items.length) break;
                try {
                    results[i] = await fn(items[i], i);
                } catch (e) {
                    results[i] = null;
                }
            }
        },
    );
    await Promise.all(workers);
    return results;
};

const PROFILES_KEY = "sitebot_profiles";
const PROFILES_VERSION = 1;
const loadProfiles = () => {
    try {
        const raw = localStorage.getItem(PROFILES_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        // Sürümlü format {version, profiles} veya eski düz array
        const userProfiles = Array.isArray(parsed)
            ? parsed
            : parsed && Array.isArray(parsed.profiles)
              ? parsed.profiles
              : [];
        const existingIds = new Set(userProfiles.map((p) => p.id));
        DEFAULT_PROFILES.forEach((dp) => {
            if (!existingIds.has(dp.id)) {
                userProfiles.push({ ...dp });
            }
        });
        profiles.value = userProfiles;
    } catch (e) {
        profiles.value = [...DEFAULT_PROFILES];
    }
};

const isProfileMatch = (profile) => {
    if (!profile.domain || !currentUrl.value) return false;
    try {
        const hostname = new URL(currentUrl.value).hostname.replace("www.", "");
        return hostname.includes(profile.domain.replace("www.", ""));
    } catch {
        return false;
    }
};

const _saveProfiles = () => {
    try {
        localStorage.setItem(
            PROFILES_KEY,
            JSON.stringify({
                version: PROFILES_VERSION,
                profiles: profiles.value,
            }),
        );
    } catch (_) {}
};

const syncProfilesFromBackend = async () => {
    try {
        const tk = proxyToken.value
            ? `?token=${encodeURIComponent(proxyToken.value)}`
            : "";
        const res = await fetch(`${PROXY_API_URL.value}/profiles${tk}`, {
            headers: authHeaders(),
        });
        if (res.status === 401) {
            showToast("Token gerekli — Ayarlar sekmesine girin", "error");
            activeTab.value = "settings";
            return;
        }
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        if (Array.isArray(data.profiles) && data.profiles.length) {
            const ids = new Set(profiles.value.map((p) => p.id));
            data.profiles.forEach((p) => {
                if (!ids.has(p.id)) profiles.value.push(p);
            });
            _saveProfiles();
            showToast(`⬇️ ${data.profiles.length} profil çekildi`, "success");
        } else {
            showToast("İstemcide profil yok", "info");
        }
    } catch (e) {
        showToast("Profil çekme hatası: " + e.message, "error");
    }
};

const syncProfilesToBackend = async () => {
    try {
        const res = await fetch(`${PROXY_API_URL.value}/profiles`, {
            method: "POST",
            headers: authHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({
                version: PROFILES_VERSION,
                profiles: profiles.value.filter((p) => !p.isBuiltin),
            }),
        });
        if (res.status === 401) {
            showToast("Token gerekli — Ayarlar sekmesine girin", "error");
            activeTab.value = "settings";
            return;
        }
        if (!res.ok) throw new Error("HTTP " + res.status);
        showToast("⬆️ Profiller istemciye yazıldı", "success");
    } catch (e) {
        showToast("Profil yazma hatası: " + e.message, "error");
    }
};

const startBulkScan = async () => {
    const urls = bulkUrls.value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 30);
    if (!urls.length) {
        showToast("En az bir URL girin", "error");
        return;
    }
    bulkRunning.value = true;
    bulkModalOpen.value = false;
    let ok = 0;
    for (const u of urls) {
        if (!bulkRunning.value) break;
        urlInput.value = u;
        await loadSite(u);
        // yükleme + deepScan bitene kadar bekle (basit: 6sn)
        await new Promise((r) => setTimeout(r, 6000));
        ok++;
    }
    bulkRunning.value = false;
    showToast(`📋 Toplu tarama bitti: ${ok}/${urls.length}`, "success");
};

const startPagination = () => {
    const sel = (paginationSelector.value || "").trim();
    if (!sel) {
        showToast("Sonraki sayfa selector girin", "error");
        return;
    }
    if (!currentUrl.value) {
        showToast("Önce bir site yükleyin", "error");
        return;
    }
    isPaginationRunning.value = true;
    let page = 0;
    const max = Math.max(2, Math.min(20, paginationMaxPages.value || 5));
    showToast(`📄 Sayfalama başladı (max ${max})`, "success");
    const step = () => {
        if (!isPaginationRunning.value || page >= max) {
            stopPagination();
            showToast("Sayfalama bitti", "success");
            return;
        }
        page++;
        postToFrame({ type: "sitebot-paginate-next", selector: sel, page });
        setTimeout(step, 7000);
    };
    step();
};

const openProfileModal = (profile = null) => {
    if (profile) {
        if (profile.isBuiltin) {
            showToast("Varsayılan şablonlar düzenlenemez", "error");
            return;
        }
        editingProfileId.value = profile.id;
        profileName.value = profile.name;
        profileDomain.value = profile.domain || "";
        profileSelectors.value = [...profile.selectors];
        profileMinImgWidth.value =
            profile.minImgWidth !== undefined
                ? profile.minImgWidth
                : minImgWidth.value;
        profileSearchConfig.imgTags =
            profile.searchConfig?.imgTags ?? searchConfig.imgTags;
        profileSearchConfig.aHref =
            profile.searchConfig?.aHref ?? searchConfig.aHref;
        profileSearchConfig.fancybox =
            profile.searchConfig?.fancybox ?? searchConfig.fancybox;
        profileSearchConfig.dataImage =
            profile.searchConfig?.dataImage ?? searchConfig.dataImage;
        profileSearchConfig.cssBackground =
            profile.searchConfig?.cssBackground ?? searchConfig.cssBackground;
        profileSearchConfig.lazyLoadTags =
            profile.searchConfig?.lazyLoadTags ?? searchConfig.lazyLoadTags;
        profileSearchConfig.onlyModernFormats =
            profile.searchConfig?.onlyModernFormats ??
            searchConfig.onlyModernFormats;
        profileSearchConfig.blockExternal =
            profile.searchConfig?.blockExternal ?? searchConfig.blockExternal;
        profileSearchConfig.aspectRatio =
            profile.searchConfig?.aspectRatio ?? searchConfig.aspectRatio;
        profileSearchConfig.keywordFilter =
            profile.searchConfig?.keywordFilter ?? searchConfig.keywordFilter;
    } else {
        editingProfileId.value = null;
        profileName.value = "";

        let autoDomain = "";
        try {
            const u = currentUrl.value || urlInput.value;
            if (u) {
                autoDomain = new URL(
                    u.startsWith("http") ? u : "https://" + u,
                ).hostname.replace("www.", "");
            }
        } catch (e) {}
        profileDomain.value = autoDomain;

        profileSelectors.value = [];
        profileMinImgWidth.value = minImgWidth.value;
        profileSearchConfig.imgTags = searchConfig.imgTags;
        profileSearchConfig.aHref = searchConfig.aHref;
        profileSearchConfig.fancybox = searchConfig.fancybox;
        profileSearchConfig.dataImage = searchConfig.dataImage;
        profileSearchConfig.cssBackground = searchConfig.cssBackground;
        profileSearchConfig.lazyLoadTags = searchConfig.lazyLoadTags;
        profileSearchConfig.onlyModernFormats = searchConfig.onlyModernFormats;
        profileSearchConfig.blockExternal = searchConfig.blockExternal;
        profileSearchConfig.aspectRatio = searchConfig.aspectRatio;
        profileSearchConfig.keywordFilter = searchConfig.keywordFilter;

        if (hasSelection.value) {
            profileSelectors.value.push({
                name:
                    primaryElement.value.tagName +
                    " - " +
                    (primaryElement.value.selector || ""),
                selector: primaryElement.value.selector,
                xpath: primaryElement.value.xpath || "",
            });
        }
    }
    newSelectorInput.value = "";
    profileModalOpen.value = true;
};

const closeProfileModal = () => {
    profileModalOpen.value = false;
    editingProfileId.value = null;
};

const addSelectorToProfile = () => {
    const sel = newSelectorInput.value.trim();
    if (!sel) return;
    profileSelectors.value.push({ name: sel, selector: sel, xpath: "" });
    newSelectorInput.value = "";
};

const addCurrentSelectorToProfile = () => {
    if (!hasSelection.value) {
        showToast("Önce bir element seçin", "error");
        return;
    }
    const el = primaryElement.value;
    profileSelectors.value.push({
        name: el.tagName + " - " + (el.selector || ""),
        selector: el.selector,
        xpath: el.xpath || "",
    });
    showToast("Selector eklendi", "success");
};

const removeSelectorFromProfile = (index) => {
    profileSelectors.value.splice(index, 1);
};

const saveProfile = () => {
    if (!profileName.value.trim()) {
        showToast("Profil adı girin", "error");
        return;
    }
    if (profileSelectors.value.length === 0) {
        showToast("En az bir selector ekleyin", "error");
        return;
    }

    const searchConfigCopy = {
        imgTags: profileSearchConfig.imgTags,
        aHref: profileSearchConfig.aHref,
        fancybox: profileSearchConfig.fancybox,
        dataImage: profileSearchConfig.dataImage,
        cssBackground: profileSearchConfig.cssBackground,
        lazyLoadTags: profileSearchConfig.lazyLoadTags,
        onlyModernFormats: profileSearchConfig.onlyModernFormats,
        blockExternal: profileSearchConfig.blockExternal,
        aspectRatio: profileSearchConfig.aspectRatio,
        keywordFilter: profileSearchConfig.keywordFilter,
    };

    if (editingProfileId.value) {
        const idx = profiles.value.findIndex(
            (p) => p.id === editingProfileId.value,
        );
        if (idx >= 0) {
            profiles.value[idx].name = profileName.value.trim();
            profiles.value[idx].domain = profileDomain.value.trim();
            profiles.value[idx].selectors = [...profileSelectors.value];
            profiles.value[idx].minImgWidth = profileMinImgWidth.value;
            profiles.value[idx].searchConfig = searchConfigCopy;
            profiles.value[idx].updatedAt = new Date().toISOString();
        }
    } else {
        profiles.value.push({
            id: Date.now(),
            name: profileName.value.trim(),
            domain: profileDomain.value.trim(),
            selectors: [...profileSelectors.value],
            minImgWidth: profileMinImgWidth.value,
            searchConfig: searchConfigCopy,
            createdAt: new Date().toISOString(),
        });
    }

    _saveProfiles();
    closeProfileModal();
    showToast("Şablon kaydedildi ✅", "success");
};

const deleteProfile = (id) => {
    const profile = profiles.value.find((p) => p.id === id);
    if (profile && profile.isBuiltin) {
        showToast("Varsayılan şablonlar silinemez", "error");
        return;
    }
    profiles.value = profiles.value.filter((p) => p.id !== id);
    _saveProfiles();
    showToast("Profil silindi", "success");
};

const loadProfile = (profile) => {
    if (!currentUrl.value) {
        showToast("Önce bir site yükleyin", "error");
        return;
    }
    pendingSelectors.value = profile.selectors.map((s) => s.selector);

    if (profile.minImgWidth !== undefined) {
        minImgWidth.value = profile.minImgWidth;
    }
    if (profile.searchConfig) {
        searchConfig.imgTags = profile.searchConfig.imgTags;
        searchConfig.aHref = profile.searchConfig.aHref;
        searchConfig.fancybox = profile.searchConfig.fancybox;
        searchConfig.dataImage = profile.searchConfig.dataImage;
        searchConfig.cssBackground = profile.searchConfig.cssBackground;
        searchConfig.lazyLoadTags = profile.searchConfig.lazyLoadTags;
        searchConfig.onlyModernFormats = profile.searchConfig.onlyModernFormats;
        searchConfig.blockExternal = profile.searchConfig.blockExternal;
        searchConfig.aspectRatio = profile.searchConfig.aspectRatio;
        searchConfig.keywordFilter = profile.searchConfig.keywordFilter;
        updateSearchConfig();
    }

    applyPendingSelectors();
};

const applyPendingSelectors = () => {
    const selectors = [...pendingSelectors.value];
    pendingSelectors.value = [];
    let delay = 1000;
    selectors.forEach((selector, i) => {
        setTimeout(
            () => {
                const frame = previewFrame.value;
                if (frame && frame.contentWindow) {
                    frame.contentWindow.postMessage(
                        {
                            type: "sitebot-restore-selection",
                            selector: selector,
                            append: i > 0,
                        },
                        "*",
                    );

                    activeTab.value = "element";
                }
            },
            delay + i * 500,
        );
    });
    showToast(`${selectors.length} selector uygulanıyor...`, "success");
};

const showToast = (message, type = "success") => {
    let severity = type;
    if (type === "warning") severity = "warn";
    toast.removeAllGroups();
    toast.add({
        group: "dialog-toast",
        severity,
        summary: message,
        life: 3000,
    });
};

const copyToClipboard = (text) => {
    navigator.clipboard
        .writeText(text)
        .then(() => showToast("Kopyalandı!", "success"));
};

const navigateToLink = (url) => {
    loadSite(url);
};

const webSiteImageModalClose = () => {
    visible.value = false;
};

// ---- Ürün CSV (başlık-fiyat eşleşmesi) ----
const productsToCsv = (rows) => {
    const esc = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const lines = ["Başlık,Fiyat,Link,Görsel"];
    (rows || []).forEach((p) => {
        lines.push(
            [esc(p.title), esc(p.price), esc(p.link), esc(p.img)].join(","),
        );
    });
    return "﻿" + lines.join("\r\n");
};

const downloadProductsCsv = (rows) => {
    if (!rows || !rows.length) {
        showToast("İndirilecek ürün yok", "error");
        return;
    }
    try {
        const blob = new Blob([productsToCsv(rows)], {
            type: "text/csv;charset=utf-8",
        });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `urunler-${Date.now()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        showToast(`⬇️ ${rows.length} ürün CSV indirildi`, "success");
    } catch (e) {
        showToast("CSV indirilemedi", "error");
    }
};

const copyProductsCsv = (rows) => {
    if (!rows || !rows.length) {
        showToast("Kopyalanacak ürün yok", "error");
        return;
    }
    navigator.clipboard
        .writeText(productsToCsv(rows))
        .then(() => showToast("Ürünler kopyalandı! 📋", "success"));
};

// ---- Selector hafızası (akıllı öneriler) ----
const SELECTOR_MEMORY_KEY = "sitebot_selector_memory";
const selectorMemory = ref([]);
const loadSelectorMemory = () => {
    try {
        const raw = localStorage.getItem(SELECTOR_MEMORY_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        selectorMemory.value = Array.isArray(arr) ? arr : [];
    } catch (_) {
        selectorMemory.value = [];
    }
};
const saveSelectorMemory = () => {
    try {
        localStorage.setItem(
            SELECTOR_MEMORY_KEY,
            JSON.stringify(selectorMemory.value.slice(0, 200)),
        );
    } catch (_) {}
};
const currentHost = () => {
    try {
        return new URL(currentUrl.value).hostname.replace("www.", "");
    } catch (_) {
        return "";
    }
};
const recordSelectorMemory = (items) => {
    const host = currentHost();
    if (!host || !items || !items.length) return;
    const now = Date.now();
    let changed = false;
    items.forEach((it) => {
        const sel = it && it.selector;
        if (!sel) return;
        const found = selectorMemory.value.find(
            (m) => m.domain === host && m.selector === sel,
        );
        if (found) {
            // Aynı selector'ü 5 dk içinde tekrar sayma (re-evaluate şişirmesin)
            if (now - (found.lastUsed || 0) > 5 * 60 * 1000) {
                found.count += 1;
                changed = true;
            }
            found.lastUsed = now;
            found.tag = it.tagName || found.tag;
        } else {
            selectorMemory.value.push({
                domain: host,
                selector: sel,
                tag: it.tagName || "",
                count: 1,
                lastUsed: now,
            });
            changed = true;
        }
    });
    if (selectorMemory.value.length > 200) {
        selectorMemory.value.sort(
            (a, b) => b.count - a.count || b.lastUsed - a.lastUsed,
        );
        selectorMemory.value = selectorMemory.value.slice(0, 200);
        changed = true;
    }
    if (changed) saveSelectorMemory();
    else {
        try {
            localStorage.setItem(
                SELECTOR_MEMORY_KEY,
                JSON.stringify(selectorMemory.value.slice(0, 200)),
            );
        } catch (_) {}
    }
};
const suggestedSelectors = computed(() => {
    const host = currentHost();
    if (!host) return [];
    return selectorMemory.value
        .filter(
            (m) =>
                m.selector &&
                (host.includes(m.domain) || m.domain.includes(host)),
        )
        .sort((a, b) => b.count - a.count || b.lastUsed - a.lastUsed)
        .slice(0, 3);
});
const applySuggested = (selector) => {
    postToFrame({
        type: "sitebot-restore-selection",
        selector: selector,
        append: true,
    });
    activeTab.value = "element";
    showToast("Öneri uygulandı", "success");
};

// ---- Sürükle-bırak URL ----
const draggingOver = ref(false);
const onPreviewDrop = async (e) => {
    try {
        e.preventDefault();
    } catch (_) {}
    draggingOver.value = false;
    const urls = new Set();
    try {
        const uri =
            (e.dataTransfer && e.dataTransfer.getData("text/uri-list")) || "";
        uri.split("\n").forEach((l) => {
            const u = l.trim();
            if (/^https?:\/\//i.test(u)) urls.add(u);
        });
        const txt =
            (e.dataTransfer && e.dataTransfer.getData("text/plain")) || "";
        (txt.match(/https?:\/\/[^\s"'<>]+/gi) || []).forEach((u) =>
            urls.add(u),
        );
        const files = (e.dataTransfer && e.dataTransfer.files) || [];
        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            if (/\.txt$/i.test(f.name || "") || f.type === "text/plain") {
                try {
                    const t = await f.text();
                    (t.match(/https?:\/\/[^\s"'<>]+/gi) || []).forEach((u) =>
                        urls.add(u),
                    );
                } catch (_) {}
            }
        }
    } catch (_) {}
    const list = [...urls].slice(0, 30);
    if (!list.length) {
        showToast("Sürüklenen içerikte URL bulunamadı", "error");
        return;
    }
    if (list.length === 1) {
        urlInput.value = list[0];
        loadSite(list[0]);
    } else {
        bulkUrls.value = list.join("\n");
        bulkModalOpen.value = true;
        showToast(`${list.length} URL toplu listeye eklendi`, "success");
    }
};

// ---- Klavye kısayolları ----
const galleryGridRef = ref(null);
const galleryFocusIdx = ref(0);
const moveGalleryFocus = (dir) => {
    if (!galleryImages.value.length) return;
    const n = galleryImages.value.length;
    galleryFocusIdx.value = (galleryFocusIdx.value + dir + n) % n;
    nextTick(() => {
        try {
            const root = galleryGridRef.value;
            const el =
                root &&
                root.querySelector(`[data-idx="${galleryFocusIdx.value}"]`);
            if (el && el.scrollIntoView)
                el.scrollIntoView({ block: "nearest" });
        } catch (_) {}
    });
};
const onKeyDown = (e) => {
    if (!visible.value) return;
    if (e.key === "Escape") {
        if (galleryModalOpen.value) {
            galleryModalOpen.value = false;
            return;
        }
        if (bulkModalOpen.value) {
            bulkModalOpen.value = false;
            return;
        }
        if (profileModalOpen.value) {
            profileModalOpen.value = false;
            return;
        }
        webSiteImageModalClose();
        return;
    }
    const ae = document.activeElement;
    const aeTag = (ae && ae.tagName) || "";
    // iframe veya form elemanındayken genel kısayolları işletme
    if (aeTag === "IFRAME" || aeTag === "BUTTON") return;
    const typing = /INPUT|TEXTAREA|SELECT/.test(aeTag);
    if (galleryModalOpen.value) {
        if (typing) return;
        if (e.key === "ArrowRight") {
            e.preventDefault();
            moveGalleryFocus(1);
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            moveGalleryFocus(-1);
        } else if (e.key === " ") {
            e.preventDefault();
            const f = galleryImages.value[galleryFocusIdx.value];
            if (f) toggleImageSelection(f);
        } else if (e.key === "Enter") {
            e.preventDefault();
            uploadSelectedImages();
            galleryModalOpen.value = false;
        }
        return;
    }
    if (typing || bulkModalOpen.value || profileModalOpen.value) return;
    if (e.key === "Enter") {
        if (urlInput.value.trim() || previewUrl.value) {
            e.preventDefault();
            loadSite();
        }
    }
};

watch(
    () => visible.value,
    (newVal) => {
        if (newVal) {
            nextTick(() => {
                urlInputRef.value?.focus();
            });
            // Sihirbaz modu: verilen adresle direkt aç (farklıysa yeniden yükle)
            if (newVal && props.startUrl && urlInput.value !== props.startUrl) {
                urlInput.value = props.startUrl;
                setTimeout(() => loadSite(), 400);
            }
        }
    },
);

watch(galleryImages, () => {
    galleryFocusIdx.value = 0;
});

onMounted(() => {
    init();
    loadSelectorMemory();
    // Sihirbaz modu: açık + adresli geldiyse direkt yükle
    if (props.visible && props.startUrl) {
        urlInput.value = props.startUrl;
        setTimeout(() => loadSite(), 600);
    }
    window.addEventListener("keydown", onKeyDown);
});

onBeforeUnmount(() => {
    window.removeEventListener("message", handleFrameMessage);
    window.removeEventListener("keydown", onKeyDown);

    if (_scanTimeout) clearTimeout(_scanTimeout);
    if (_verifyTimer) {
        clearInterval(_verifyTimer);
        _verifyTimer = null;
    }
    if (_tokenReconnectTimer) {
        clearTimeout(_tokenReconnectTimer);
        _tokenReconnectTimer = null;
    }
    disconnectSocket();
});
</script>

<style scoped>
.sitebot-app {
    --bg-primary: #f5f7fa;
    --bg-secondary: #ffffff;
    --bg-tertiary: #f0f2f5;
    --bg-card: rgba(255, 255, 255, 0.9);
    --text-primary: #1a1a2e;
    --text-secondary: #555570;
    --text-muted: #8888a0;
    --accent-primary: #0099cc;
    --accent-secondary: #00a86b;
    --accent-tertiary: #e53e3e;
    --accent-warning: #e68a00;
    --border-color: rgba(0, 0, 0, 0.1);
    --shadow-glow: 0 0 20px rgba(0, 153, 204, 0.15);
    --radius-sm: 6px;
    --radius-md: 10px;
    --radius-lg: 16px;
    --header-height: 125px;
    --sidebar-width: 400px;

    font-family: "Inter", sans-serif;
    background: var(--bg-primary);
    color: var(--text-primary);
    min-height: 100%;
    display: flex;
    flex-direction: column;
}

.sitebot-app * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

.header {
    background: linear-gradient(180deg, var(--bg-secondary), var(--bg-primary));
    border-bottom: 1px solid var(--border-color);
    padding: 10px 20px 10px;
    gap: 20px;
}

.header-brand {
    display: flex;
    align-items: center;
    gap: 10px;
}

.header-brand .logo {
    font-size: 28px;
    animation: pulse 2s infinite;
}

@keyframes pulse {
    0%,
    100% {
        transform: scale(1);
    }
    50% {
        transform: scale(1.1);
    }
}

.header-brand h1 {
    font-size: 22px;
    font-weight: 700;
    background: linear-gradient(
        135deg,
        var(--accent-primary),
        var(--accent-secondary)
    );
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
}

.header-url {
    flex: 1;
    max-width: 800px;
}

.url-input-wrapper {
    display: flex;
    align-items: center;
    background: var(--bg-tertiary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-lg);
    padding: 4px;
    transition: 0.25s;
}

.url-input-wrapper:focus-within {
    border-color: var(--accent-primary);
    box-shadow: var(--shadow-glow);
}

.url-icon {
    padding: 0 12px;
    font-size: 18px;
    opacity: 0.6;
}

.url-input-wrapper input {
    flex: 1;
    background: transparent;
    border: none;
    color: var(--text-primary);
    font-size: 14px;
    padding: 12px 0;
    outline: none;
}

.url-input-wrapper input::placeholder {
    color: var(--text-muted);
}

.header-actions {
    display: flex;
    gap: 8px;
}

.main-content {
    display: flex;
    height: calc(100vh - var(--header-height));
}

.preview-container {
    flex: 1;
    display: flex;
    flex-direction: column;
    background: var(--bg-secondary);
}

.preview-header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    background: var(--bg-tertiary);
    border-bottom: 1px solid var(--border-color);
}

.preview-status {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--text-secondary);
}

.status-dot {
    width: 8px;
    height: 8px;
    background: var(--accent-secondary);
    border-radius: 50%;
    animation: statusPulse 2s infinite;
}

@keyframes statusPulse {
    0%,
    100% {
        opacity: 1;
    }
    50% {
        opacity: 0.5;
    }
}

.preview-status.loading .status-dot {
    background: var(--accent-warning);
}

.preview-status.error .status-dot {
    background: var(--accent-tertiary);
}

.preview-url {
    font-size: 12px;
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.preview-socket {
    font-size: 12px;
    color: #c08497;
    flex-shrink: 0;
}

.preview-socket.on {
    color: #00a86b;
    text-shadow: 0 0 6px rgba(0, 168, 107, 0.6);
}

.preview-wrapper {
    flex: 1;
    position: relative;
    overflow: hidden;
}

.preview-wrapper.drag-over {
    outline: 3px dashed var(--accent-primary);
    outline-offset: -3px;
}

.drop-hint {
    position: absolute;
    inset: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 153, 204, 0.12);
    font-size: 22px;
    font-weight: 700;
    color: var(--accent-primary);
    pointer-events: none;
}

.preview-placeholder {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-primary);
}

.placeholder-content {
    text-align: center;
}

.placeholder-icon {
    font-size: 64px;
    display: block;
    margin-bottom: 20px;
    opacity: 0.3;
}

.placeholder-content h2 {
    font-size: 24px;
    font-weight: 600;
    margin-bottom: 10px;
    color: var(--text-secondary);
}

.placeholder-content p {
    color: var(--text-muted);
    font-size: 14px;
}

#previewFrame {
    width: 100%;
    height: 100%;
    border: none;
    background: #fff;
}

.iframe-shield {
    position: absolute;
    inset: 0;
    z-index: 10;
    background: transparent;
    cursor: default;
}

.sidebar {
    width: var(--sidebar-width);
    background: var(--bg-secondary);
    border-left: 1px solid var(--border-color);
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.sidebar-tabs {
    display: flex;
    background: var(--bg-tertiary);
    padding: 8px;
    gap: 4px;
    border-bottom: 1px solid var(--border-color);
}

.tab-btn {
    flex: 1;
    padding: 10px 8px;
    background: transparent;
    border: none;
    border-radius: var(--radius-sm);
    color: var(--text-secondary);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: 0.15s;
}

.tab-btn:hover {
    background: var(--bg-card);
    color: var(--text-primary);
}

.tab-btn.active {
    background: var(--accent-primary);
    color: #fff;
}

.tab-content {
    display: none;
    flex: 1;
    overflow-y: auto;
    padding: 16px;
}

.tab-content.active {
    display: block;
}

.empty-state {
    text-align: center;
    padding: 40px 20px;
}

.empty-icon {
    font-size: 48px;
    display: block;
    margin-bottom: 16px;
    opacity: 0.4;
}

.empty-state p {
    color: var(--text-secondary);
    margin-bottom: 8px;
}

.empty-state small {
    color: var(--text-muted);
    font-size: 12px;
}
.mt-20 {
    margin-top: 20px !important;
}
.info-section {
    margin-bottom: 0px;
    padding-bottom: 20px;
}

.info-section:last-child {
    border-bottom: none;
}

.info-section h3 {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-secondary);
    margin-bottom: 12px;
}

.info-row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    margin-bottom: 8px;
}

.info-row label {
    min-width: 50px;
    color: var(--text-muted);
    font-size: 12px;
}

.info-row code {
    flex: 1;
    font-family: "Fira Code", monospace;
    font-size: 12px;
    color: var(--accent-primary);
    word-break: break-all;
}

.tag-badge {
    display: inline-block;
    padding: 2px 8px;
    background: var(--accent-primary);
    color: #fff;
    border-radius: var(--radius-sm);
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    margin-right: 5px;
}

.selector-box {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    background: var(--bg-tertiary);
    padding: 10px 12px;
    border-radius: var(--radius-sm);
    margin-bottom: 8px;
}

.selector-box code {
    flex: 1;
    font-family: "Fira Code", monospace;
    font-size: 12px;
    color: var(--accent-secondary);
    word-break: break-all;
}

.selector-box small {
    color: var(--text-muted);
    font-size: 10px;
    min-width: 45px;
}

.content-preview {
    background: var(--bg-tertiary);
    padding: 12px;
    border-radius: var(--radius-sm);
    font-size: 13px;
    line-height: 1.5;
    max-height: 120px;
    overflow-y: auto;
    color: var(--text-secondary);
}

.links-list {
    list-style: none;
    max-height: 150px;
    overflow-y: auto;
}

.links-list li {
    padding: 8px 0;
    border-bottom: 1px solid var(--border-color);
}

.links-list li:last-child {
    border-bottom: none;
}

.links-list a {
    color: var(--accent-primary);
    text-decoration: none;
    font-size: 12px;
    word-break: break-all;
}

.links-list a:hover {
    text-decoration: underline;
}

.images-grid {
    column-count: 2;
    column-gap: 8px;
}

.images-grid > div {
    break-inside: avoid;
    margin-bottom: 8px;
}

.images-grid .images-ratio {
    /* aspect-ratio removed for masonry */
}

.images-grid img {
    overflow: hidden;
    object-fit: cover;
    width: 100%;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-color);
    cursor: pointer;
}

.images-grid img:hover {
    border-color: var(--accent-primary);
}

/* PrimeVue Image önizlemeli küçük resimler */
.pv-thumb {
    display: block;
    width: 100%;
}

.pv-thumb img {
    width: 100%;
    display: block;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-color);
    cursor: zoom-in;
}

.pv-thumb img:hover {
    border-color: var(--accent-primary);
}

.pv-thumb-fill {
    display: block;
    width: 100%;
    height: 100%;
}

.pv-thumb-fill img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    cursor: zoom-in;
}

.attributes-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.attr-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 8px;
    background: var(--bg-tertiary);
    border-radius: var(--radius-sm);
    font-size: 11px;
}

.attr-tag .attr-name {
    color: var(--accent-tertiary);
}

.attr-tag .attr-value {
    color: var(--accent-secondary);
    max-width: 100px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.code-tabs {
    display: flex;
    gap: 4px;
    margin-bottom: 12px;
}

.code-tab-btn {
    flex: 1;
    padding: 8px;
    background: var(--bg-tertiary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    color: var(--text-secondary);
    font-size: 12px;
    cursor: pointer;
    transition: 0.15s;
}

.code-tab-btn:hover {
    border-color: var(--accent-primary);
}

.code-tab-btn.active {
    background: var(--accent-primary);
    border-color: var(--accent-primary);
    color: #fff;
}

.code-output {
    background: var(--bg-tertiary);
    border-radius: var(--radius-md);
    overflow: hidden;
    margin-bottom: 12px;
}

.code-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 12px;
    background: rgba(0, 0, 0, 0.04);
    border-bottom: 1px solid var(--border-color);
}

.code-header span {
    font-size: 11px;
    color: var(--text-muted);
    text-transform: uppercase;
}

#codeOutput {
    padding: 12px;
    margin: 0;
    max-height: 300px;
    overflow: auto;
    font-family: "Fira Code", monospace;
    font-size: 12px;
    line-height: 1.6;
    color: var(--text-secondary);
}

#codeOutput code {
    white-space: pre-wrap;
    word-break: break-all;
}

.test-results {
    background: var(--bg-tertiary);
    border-radius: var(--radius-md);
    padding: 12px;
    margin-top: 12px;
}

.test-results h4 {
    font-size: 13px;
    margin-bottom: 10px;
    color: var(--accent-secondary);
}

#testResultsContent {
    font-size: 12px;
    max-height: 200px;
    overflow-y: auto;
}

.test-item {
    padding: 8px;
    background: var(--bg-card);
    border-radius: var(--radius-sm);
    margin-bottom: 8px;
}

.test-item-index {
    display: inline-block;
    width: 20px;
    height: 20px;
    background: var(--accent-primary);
    color: #fff;
    border-radius: 50%;
    text-align: center;
    line-height: 20px;
    font-size: 10px;
    margin-right: 8px;
}

.export-form {
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.form-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.form-group label {
    font-size: 12px;
    color: var(--text-secondary);
    font-weight: 500;
}

.form-group input,
.form-group select,
.form-group textarea {
    padding: 10px 12px;
    background: var(--bg-tertiary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    color: var(--text-primary);
    font-size: 13px;
    outline: none;
    transition: 0.15s;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
    border-color: var(--accent-primary);
}

.form-group textarea {
    min-height: 80px;
    resize: vertical;
    font-family: "Fira Code", monospace;
}

.export-data-preview {
    padding: 12px;
    background: var(--bg-tertiary);
    border-radius: var(--radius-sm);
    font-family: "Fira Code", monospace;
    font-size: 11px;
    max-height: 150px;
    overflow: auto;
    color: var(--accent-secondary);
    white-space: pre-wrap;
    word-break: break-all;
}

.api-response {
    background: var(--bg-tertiary);
    border-radius: var(--radius-md);
    padding: 12px;
}

.api-response h4 {
    font-size: 13px;
    margin-bottom: 10px;
}

#apiResponseContent {
    font-family: "Fira Code", monospace;
    font-size: 11px;
    max-height: 150px;
    overflow: auto;
    white-space: pre-wrap;
}

.history-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.history-item {
    background: var(--bg-tertiary);
    border-radius: var(--radius-sm);
    padding: 12px;
    cursor: pointer;
    transition: 0.15s;
    border: 1px solid var(--border-color);
}

.history-item:hover {
    border-color: var(--accent-primary);
}

.history-item-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
}

.history-item-selector {
    font-family: "Fira Code", monospace;
    font-size: 12px;
    color: var(--accent-secondary);
}

.history-item-delete {
    background: transparent;
    border: none;
    color: var(--accent-tertiary);
    cursor: pointer;
    padding: 4px;
    opacity: 0.6;
    transition: 0.15s;
}

.history-item-delete:hover {
    opacity: 1;
}

.history-item-url {
    font-size: 11px;
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.history-item-time {
    font-size: 10px;
    color: var(--text-muted);
    margin-top: 4px;
}

.loading-overlay {
    position: absolute;
    inset: 0;
    background: rgba(245, 247, 250, 0.9);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 20px;
    z-index: 9999;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition:
        opacity 0.25s,
        visibility 0.25s;
}

.loading-overlay.show {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
}

.loading-spinner {
    width: 50px;
    height: 50px;
    border: 3px solid var(--border-color);
    border-top-color: var(--accent-primary);
    border-radius: 50%;
    animation: spin 1s linear infinite;
}

@keyframes spin {
    to {
        transform: rotate(360deg);
    }
}

@media (max-width: 1200px) {
    .sidebar {
        width: 350px;
    }
}

@media (max-width: 900px) {
    .main-content {
        flex-direction: column;
    }

    .sidebar {
        width: 100%;
        height: 50%;
    }

    .preview-container {
        height: 50%;
    }
}

.image-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
}

/* Tablet — 640px+ */
@media (min-width: 640px) {
    .image-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 16px;
    }
}

/* Desktop 1080p — 1024px+ */
@media (min-width: 1024px) {
    .image-grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 20px;
    }
}

/* 2K — 1920px+ */
@media (min-width: 1920px) {
    .image-grid {
        grid-template-columns: repeat(6, 1fr);
        gap: 28px;
    }
}

/* 4K — 2560px+ */
@media (min-width: 2560px) {
    .image-grid {
        grid-template-columns: repeat(8, 1fr);
        gap: 28px;
    }
}

/* 1. Sınıf adını eşleştir: images-grid */
.images-grid-preview-div {
    max-height: 468px !important;
    overflow: hidden;
    overflow-y: auto;
}

.images-grid-preview {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    width: 100%; /* taşmayı önler */
    overflow: hidden; /* taşmayı önler */
    box-sizing: border-box;
}

/* 2. Resim oranı kutusu */
.images-grid-preview .images-ratio {
    position: relative;
    width: 100%;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    border-radius: 6px; /* isteğe bağlı */
}

.images-grid-preview .images-ratio img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
}
</style>
