<template>
    <Dialog v-model:visible="visible" maximized modal :style="{ width: '100vw', height: '100vh' }" :breakpoints="{ '1199px': '75vw', '575px': '90vw' }" :pt="{ root: { class: '!border-0 !rounded-none !max-h-screen !h-screen' }, content: { class: '!p-0 !h-full !w-full' }, header: { class: '!hidden' } }">
        <template #header>
            <div style="display:none"></div>
        </template>
        <div class="sitebot-app">
            <!-- Header -->
            <header class="header relative">
                <button type="button" class="absolute top-4 right-4 text-gray-500 hover:text-gray-800 text-3xl font-semibold leading-none z-50 focus:outline-none transition-colors" @click="webSiteImageModalClose">
                    &times;
                </button>
                <div class="flex flex-wrap gap-3 w-full" style="margin-bottom: 10px !important;">
                    <div class="w-[95%] lg:w-[800px]">
                        <div class="header-url">
                            <div class="url-input-wrapper">
                                <span class="url-icon">🌐</span>
                                <input type="text" v-model="urlInput" ref="urlInputRef" placeholder="Site URL'si girin (örn: example.com)" autocomplete="off" @keydown.enter="loadSite()"/>
                                <button class="w-[100px] h-[40px] bg-purple-500 hover:bg-purple-750 text-white font-semibold rounded-md " @click="loadSite()">
                                    <span class="btn-icon">🚀</span> Yükle
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="flex-none flex flex-wrap gap-2">
                        <div class="header-actions flex items-center gap-2">
                            <div class="w-[120px] h-[45px] bg-gray-50 border border-gray-300 rounded-md py-1.5 flex items-center gap-1" style="padding: 0px 10px">
                                <span class="text-sm">🖼️</span>
                                <input type="number" v-model="minImgWidth" placeholder="Min px" title="Görseller için minimum genişlik (px)" class="w-full bg-transparent border-0 focus:outline-none focus:ring-0 text-sm p-0"/>
                            </div>
                            <button class="w-10 h-10 flex items-center justify-center bg-gray-50 hover:bg-gray-150 active:scale-95 border border-gray-200 text-lg rounded-lg transition-all" :class="{ 'bg-purple-100 border-purple-300 text-purple-700': isAggressiveScan }" @click="toggleAggressiveScan()" title="Agresif Taramayı Aç/Kapat (API'leri ve Gizli Klasörleri Tarar)">
                                <span v-text="isAggressiveScan ? '🔥' : '❄️'"></span>
                            </button>
                            <button class="w-10 h-10 flex items-center justify-center bg-gray-50 hover:bg-gray-150 active:scale-95 border border-gray-200 text-lg rounded-lg transition-all" :class="{ 'bg-purple-100 border-purple-300 text-purple-700': isMouseInteractionActive }" @click="toggleMouseInteraction()" title="Tıklama Özgürlüğü (Fare Etkileşimi Aktif/Pasif)">
                                <span>🖱️</span>
                            </button>
                            <button class="w-10 h-10 flex items-center justify-center bg-gray-50 hover:bg-gray-150 active:scale-95 border border-gray-200 text-lg rounded-lg transition-all" :class="{ 'bg-purple-100 border-purple-300 text-purple-700': isInspectorActive }" @click="toggleInspector()" title="Inspector Aç/Kapat">
                                <span>🎯</span>
                            </button>
                            <button class="w-10 h-10 flex items-center justify-center bg-gray-50 hover:bg-gray-150 active:scale-95 border border-gray-200 text-lg rounded-lg transition-all hover:text-red-500" @click="clearSelection()" title="Seçimi Temizle">
                                <span>🗑️</span>
                            </button>
                        </div>
                    </div>
                </div>
                <div class="flex gap-3">
                    <div class="w-full">
                        <div class="flex flex-wrap items-center gap-2">
                            <label class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-lg border border-[var(--border-color)]" style="padding: 5px 10px">
                                <input type="checkbox" v-model="searchConfig.imgTags" @change="updateSearchConfig()" class="w-3.5 h-3.5 accent-[var(--accent-primary)]"/>
                                <span class="text-xs text-[var(--text-primary)]">Resimleri (img) ara</span>
                            </label>
                            <label class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-lg border border-[var(--border-color)]" style="padding: 5px 10px">
                                <input type="checkbox" v-model="searchConfig.aHref" @change="updateSearchConfig()" class="w-3.5 h-3.5 accent-[var(--accent-primary)]"/>
                                <span class="text-xs text-[var(--text-primary)]">&lt;a href="..."&gt; içindeki linkleri ara</span>
                            </label>
                            <label class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-lg border border-[var(--border-color)]" style="padding: 5px 10px">
                                <input type="checkbox" v-model="searchConfig.lazyLoadTags" @change="updateSearchConfig()" class="w-3.5 h-3.5 accent-[var(--accent-primary)]"/>
                                <span class="text-xs text-[var(--text-primary)]">(data-src, data-lazy) ara</span>
                            </label>
                            <label class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-lg border border-[var(--border-color)]" style="padding: 5px 10px">
                                <input type="checkbox" v-model="searchConfig.fancybox" @change="updateSearchConfig()" class="w-3.5 h-3.5 accent-[var(--accent-primary)]"/>
                                <span class="text-xs text-[var(--text-primary)]">Fancybox galerilerini ara</span>
                            </label>
                            <label class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-lg border border-[var(--border-color)]" style="padding: 5px 10px">
                                <input type="checkbox" v-model="searchConfig.cssBackground" @change="updateSearchConfig()" class="w-3.5 h-3.5 accent-[var(--accent-primary)]"/>
                                <span class="text-xs text-[var(--text-primary)]">Arkaplan resimleri (background)</span>
                            </label>
                            <button type="button" class="px-3 py-1.5 bg-gray-50 text-gray-650 hover:bg-gray-250 text-xs font-semibold rounded-md border border-gray-205 " @click="activeTab = 'settings'" style="padding: 5px 10px">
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
                    </div>
                    <div class="preview-wrapper">
                        <div class="preview-placeholder" v-show="!showFrame">
                            <div class="placeholder-content">
                                <span class="placeholder-icon">🌐</span>
                                <h2>Site Ön İzleme</h2>
                                <p>Yukarıdaki URL kutusuna bir site adresi girin ve "Yükle" butonuna
                                    tıklayın</p>
                            </div>
                        </div>
                        <iframe ref="previewFrame" v-show="showFrame" id="previewFrame"></iframe>
                        <!-- iframe shield: sidebar ile etkileşim sırasında iframe'in click'leri yutmasını engeller -->
                        <div class="iframe-shield" v-show="showFrame && iframeBlocked" @click.prevent></div>
                    </div>
                </div>

                <!-- Sidebar -->
                <aside class="sidebar" @mouseenter="iframeBlocked = true" @mouseleave="iframeBlocked = false">
                    <div class="sidebar-tabs" style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div style="display:flex; flex:1;">
                            <button class="tab-btn" :class="{ active: activeTab === 'element' }" @click="activeTab = 'element'" style="flex:1; margin:0;">
                                📦 Element
                            </button>
                            <button class="tab-btn" :class="{ active: activeTab === 'history' }" @click="activeTab = 'history'" style="flex:1; margin:0;">
                                📋 Profil
                            </button>
                            <button class="tab-btn" :class="{ active: activeTab === 'settings' }" @click="activeTab = 'settings'" style="flex:1; margin:0;">
                                ⚙️ Arama Kriterleri
                            </button>
                        </div>
                    </div>

                    <!-- Element Tab -->
                    <div class="tab-content" :class="{ active: activeTab === 'element' }">
                        <!-- No Selection -->
                        <div class="empty-state" v-show="!hasSelection">
                            <span class="empty-icon">🎯</span>
                            <p>Bir element seçin</p>
                            <small>Site üzerinde bir elemente tıklayarak seçin</small>
                        </div>


                        <!-- Single Element Info -->
                        <div class="element-info" v-show="hasSelection && !isMultiSelect">
                            <div class="info-section">
                                <div class="d-flex align-items-center justify-content-between">
                                    <h3 style="margin:0; margin-bottom: 5px">📍 Element Seçici</h3>
                                    <div>
                                        <button class="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs font-semibold rounded hover:shadow-sm active:scale-95 transition-all mr-1" style="margin-right: 5px; padding: 5px 10px" @click="selectParent()" title="Üst (Kapsayıcı) Elementi Seç">
                                            🔼 Üst
                                        </button>
                                        <button class="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs font-semibold rounded hover:shadow-sm active:scale-95 transition-all" style="padding: 5px 10px" @click="selectChild()" title="Alt (İç) Elementi Seç">
                                            🔽 Alt
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div class="info-section" v-show="primaryElement?.images && primaryElement?.images.length > 0">

                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                                    <h3 style="margin:0;">🖼️ Görseller
                                        (<span v-text="getFilteredImages(primaryElement?.images).length"></span>
                                        / <span v-text="primaryElement?.images.length"></span>) </h3>
                                </div>

                                <!-- Kelime Bazlı Filtre -->
                                <div style="background:var(--bg-tertiary); padding:8px 10px; border-radius:6px; border:1px solid var(--border-color); display:flex; flex-direction:column; gap:4px; margin-bottom:12px;">
                                    <span style="font-size:12px; color:var(--text-primary); font-weight:600;">🔍 Kelime Bazlı Filtre <small class="text-muted" style="font-weight:normal;">(Görsellerde ara)</small></span>
                                    <div style="display:flex; gap:6px;">
                                        <input type="text" v-model="searchConfig.keywordFilter" @input="updateSearchConfig()" class="form-control form-control-sm" placeholder="Örn: yatak, masa, ön arka..." style="background:var(--bg-secondary); color:var(--text-primary); border-color:var(--border-color); font-size:12px; flex:1;"/>
                                        <button v-show="searchConfig.keywordFilter" @click="searchConfig.keywordFilter = ''; updateSearchConfig()" class="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-xs font-semibold rounded active:scale-95 transition-all" title="Temizle">
                                            ✖
                                        </button>
                                    </div>
                                </div>

                                <!-- İlerleme Çubuğu (Üst Kısma Taşındı) -->
                                <div class="mb-3 w-full" v-show="verifyTotal > 0 && verifyProgress < verifyTotal">
                                    <div class="w-full bg-gray-200 rounded-full h-2.5 mb-2 dark:bg-gray-700">
                                        <div class="bg-blue-600 h-2.5 rounded-full transition-all duration-300" :style="{ width: (verifyProgress / verifyTotal * 100) + '%' }"></div>
                                    </div>
                                    <p class="text-xs text-center text-gray-500 mb-2 font-semibold">Taranıyor: {{ verifyProgress }} / {{ verifyTotal }} resim</p>
                                </div>

                                <div style="max-height: 600px; overflow-y: auto; padding-right: 4px; margin-bottom: 12px;" v-show="getFilteredImages(primaryElement?.images).length > 0">
                                    <div class="images-grid">
                                        <template v-for="img in getFilteredImages(primaryElement?.images)" :key="img.src">
                                            <div :class="img.width < img.height ? 'd-flex justify-content-center' : ''">
                                                <img :src="img.src" :alt="img.alt" :title="img.alt + ' (' + img.width + 'x' + img.height + ')'" onerror="this.style.display='none'" :style="img.width < img.height ? 'max-height: 115px' : 'max-width:100%'"/>
                                            </div>
                                        </template>
                                    </div>
                                </div>
                                <div v-show="getFilteredImages(primaryElement?.images).length === 0" style="text-align:center; padding:15px; color:var(--text-muted); font-size:12px; background:var(--bg-tertiary); border-radius:6px; border:1px dashed var(--border-color); margin-top:10px;">
                                    Eşleşen görsel bulunamadı. Filtreyi temizlemeyi deneyin.
                                </div>
                            </div>


                            <!-- Görsel Seçimi Butonu -->
                            <div class=" w-full flex flex-col gap-2" v-show="galleryImages.length > 0">
                                <button class="w-full px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5" @click="galleryModalOpen = true" :disabled="uploadSelectedImagesLoading">
                                    Sırala/Seç ve Yükle
                                </button>
                                <div class="flex gap-2 w-full">
                                    <button class="flex-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5" @click="uploadSelectedImages()" :class="{'sending d-flex align-items-center' : uploadSelectedImagesLoading}" :disabled="uploadSelectedImagesLoading">
                                        <span v-show="!uploadSelectedImagesLoading">Hemen Yükle</span>
                                        <span v-show="uploadSelectedImagesLoading">İşleniyor</span>
                                    </button>
                                    <button class="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5" @click="downloadZip()" :class="{'sending d-flex align-items-center' : downloadZipLoading}" :disabled="downloadZipLoading">
                                        <span v-show="!downloadZipLoading">ZIP İndir</span>
                                        <span v-show="downloadZipLoading">Hazırlanıyor...</span>
                                    </button>
                                </div>
                            </div>


                            <div class="info-section mt-20">
                                <h3 class="mb-1">📍 Seçilen Element</h3>

                                <span class="tag-badge me-2" v-text="primaryElement?.tagName"></span>
                                <code v-text="formattedClass"></code>

                                <div class="info-row" v-show="primaryElement?.parentLink">
                                    <label>Parent 🔗:</label>
                                    <code v-text="primaryElement?.parentLink || '-'"></code>
                                    <button class="btn-copy" @click="copyToClipboard(primaryElement?.parentLink)">
                                        📋
                                    </button>
                                </div>
                            </div>

                            <div class="info-section">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 5px">
                                    <h3 style="margin:0;">🎯 CSS ve Xpath</h3>
                                </div>
                                <div class="selector-box">
                                    <code v-text="primaryElement?.selector"></code>
                                    <button class="px-2 py-1 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded active:scale-95 transition-all" @click="copyToClipboard(primaryElement?.selector)">
                                        📋
                                    </button>
                                </div>
                                <div class="selector-box">
                                    <small>XPath:</small>
                                    <code v-text="primaryElement?.xpath"></code>
                                    <button class="px-2 py-1 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded active:scale-95 transition-all" @click="copyToClipboard(primaryElement?.xpath)">
                                        📋
                                    </button>
                                </div>
                            </div>


                            <div class="info-section" v-show="primaryElement?.links?.length > 0">
                                <h3>🔗 Linkler (<span v-text="primaryElement?.links?.length || 0"></span>)</h3>
                                <ul class="links-list">
                                    <template v-for="link in (primaryElement?.links || [])" :key="link">
                                        <li>
                                            <a href="#" @click.prevent="navigateToLink(link)" class="sidebar-link" v-text="link" title="Site içinde aç"></a>
                                        </li>
                                    </template>
                                </ul>
                            </div>

                            <div class="info-section" v-show="primaryElement?.attributes?.length > 0">
                                <h3>🏷️ Attributes</h3>
                                <div class="attributes-list">
                                    <template v-for="attr in (primaryElement?.attributes || [])" :key="attr.name">
                                                <span class="attr-tag">
                                                    <span class="attr-name" v-text="attr.name"></span>=<span class="attr-value" v-text="'&quot;' + attr.value + '&quot;'"></span>
                                                </span>
                                    </template>
                                </div>
                            </div>


                            <div class="info-section">
                                <h3>📝 İçerik</h3>
                                <div class="content-preview" v-text="primaryElement?.text || '(içerik yok)'"></div>
                            </div>

                        </div>

                        <!-- Multi Element Info -->
                        <div class="element-info" v-show="isMultiSelect">
                            <!-- Multi: Görseller Section -->
                            <div class="info-section" v-show="allSelectedImages.length > 0">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                                    <h3 style="margin:0;">🖼️ Görseller
                                        (<span v-text="getFilteredImages(allSelectedImages).length"></span> /
                                        <span v-text="allSelectedImages.length"></span>)</h3>
                                </div>

                                <!-- Kelime Bazlı Filtre -->
                                <div style="background:var(--bg-tertiary); padding:8px 10px; border-radius:6px; border:1px solid var(--border-color); display:flex; flex-direction:column; gap:4px; margin-bottom:12px;">
                                    <span style="font-size:12px; color:var(--text-primary); font-weight:600;">🔍 Kelime Bazlı Filtre <small class="text-muted" style="font-weight:normal;">(Görsellerde ara)</small></span>
                                    <div style="display:flex; gap:6px;">
                                        <input type="text" v-model="searchConfig.keywordFilter" @input="updateSearchConfig()" class="form-control form-control-sm" placeholder="Örn: yatak, masa, ön arka..." style="background:var(--bg-secondary); color:var(--text-primary); border-color:var(--border-color); font-size:12px; flex:1;"/>
                                        <button v-show="searchConfig.keywordFilter" @click="searchConfig.keywordFilter = ''; updateSearchConfig()" class="btn btn-secondary" style="padding:4px 8px; font-size:12px;" title="Temizle">
                                            ✖
                                        </button>
                                    </div>
                                </div>

                                <div class="images-grid" v-show="getFilteredImages(allSelectedImages).length > 0">
                                    <template v-for="img in getFilteredImages(allSelectedImages)" :key="img.src">
                                        <img :src="img.src" :alt="img.alt" :title="img.alt + ' (' + img.width + 'x' + img.height + ')'" onerror="this.style.display='none'"/>
                                    </template>
                                </div>
                                <div v-show="getFilteredImages(allSelectedImages).length === 0" style="text-align:center; padding:15px; color:var(--text-muted); font-size:12px; background:var(--bg-tertiary); border-radius:6px; border:1px dashed var(--border-color); margin-top:10px;">
                                    Eşleşen görsel bulunamadı. Filtreyi temizlemeyi deneyin.
                                </div>
                            </div>
                            <!-- Multi: Görsel Seçimi Butonu -->
                            <div class=" w-full flex flex-col gap-2" v-show="galleryImages.length > 0">
                                <button class="w-full px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5" @click="galleryModalOpen = true" :disabled="uploadSelectedImagesLoading">
                                    Sırala/Seç ve Yükle
                                </button>
                                <div class="flex gap-2 w-full">
                                    <button class="flex-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5" @click="uploadSelectedImages()" :class="{'sending d-flex align-items-center' : uploadSelectedImagesLoading}" :disabled="uploadSelectedImagesLoading">
                                        <span v-show="!uploadSelectedImagesLoading">Hemen Yükle</span>
                                        <span v-show="uploadSelectedImagesLoading">İşleniyor</span>
                                    </button>
                                    <button class="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg active:scale-[0.98] transition-all flex items-center justify-center gap-1.5" @click="downloadZip()" :class="{'sending d-flex align-items-center' : downloadZipLoading}" :disabled="downloadZipLoading">
                                        <span v-show="!downloadZipLoading">ZIP İndir</span>
                                        <span v-show="downloadZipLoading">Hazırlanıyor...</span>
                                    </button>
                                </div>
                            </div>

                            <!-- Seçilen Elementlerin Listesi -->
                            <div class="info-section">
                                <h3>📌 Seçili Elementler</h3>
                                <div style="max-height: 250px; overflow-y: auto; padding-right: 5px;">
                                    <template v-for="(selItem, idx) in selectedElements" :key="idx">
                                        <div style="margin-bottom: 10px; padding: 10px; background: var(--bg-tertiary); border-radius: 6px; border: 1px solid var(--border-color); transition: border-color 0.2s;" @mouseenter="highlightElementInIframe(selItem.selector)" @mouseleave="clearHighlightInIframe()" onmouseover="this.style.borderColor='var(--accent-primary)';" onmouseout="this.style.borderColor='var(--border-color)';">
                                            <div
                                                style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                                                <div style="display:flex; align-items:center; gap:6px;">
                                                    <h4 style="margin:0; font-size:12px; color:var(--text-secondary);">
                                                        Element <span v-text="idx + 1"></span>
                                                    </h4>
                                                    <span class="badge" v-text="selItem.tagName" style="background:var(--bg-secondary); color:#333; font-size:10px;"></span>
                                                </div>
                                                <button @click.stop="removeSelectedElement(idx)" title="Bu seçimi kaldır" style="background:rgba(220,50,50,0.15); border:1px solid rgba(220,50,50,0.3); color:#e05252; border-radius:5px; padding:3px 7px; font-size:13px; cursor:pointer; line-height:1; transition:background 0.15s;" onmouseover="this.style.background='rgba(220,50,50,0.35)'" onmouseout="this.style.background='rgba(220,50,50,0.15)'">
                                                    🗑️
                                                </button>
                                            </div>
                                            <div class="info-row" style="margin-bottom:5px;">
                                                <label>Selector</label>
                                                <div class="code-block">
                                                    <code v-text="selItem.selector" style="word-break: break-all;"></code>
                                                </div>
                                            </div>
                                            <div class="info-row">
                                                <label>XPath</label>
                                                <div class="code-block">
                                                    <code v-text="selItem.xpath" style="color:var(--text-secondary); word-break: break-all;"></code>
                                                </div>
                                            </div>
                                        </div>
                                    </template>
                                </div>
                            </div>

                            <!-- Multi: Linkler Section -->
                            <div class="info-section" v-show="allSelectedLinks.length > 0">
                                <h3>🔗 Linkler (<span v-text="allSelectedLinks.length"></span>)</h3>
                                <ul class="links-list" style="max-height:150px; overflow-y:auto;">
                                    <template v-for="link in allSelectedLinks" :key="link">
                                        <li>
                                            <a href="#" @click.prevent="navigateToLink(link)" class="sidebar-link" v-text="link" title="Site içinde aç"></a>
                                        </li>
                                    </template>
                                </ul>
                            </div>

                            <!-- Multi: İçerik Section -->
                            <div class="info-section" v-show="allSelectedTexts.length > 0">
                                <h3>📝 İçerik (Karma)</h3>
                                <div class="content-preview" style="max-height:150px; overflow-y:auto;">
                                    <template v-for="txt in allSelectedTexts" :key="txt">
                                        <div style="margin-bottom:8px; padding-bottom:8px; border-bottom:1px solid var(--border-color);" v-text="txt"></div>
                                    </template>
                                </div>
                            </div>

                            <div class="info-section">
                                <h3>🔢 Çoklu Seçim</h3>
                                <div class="info-row">
                                    <label>Element Sayısı:</label>
                                    <span class="tag-badge" style="background:var(--accent-primary)"
                                          v-text="multiStats.count"></span>
                                </div>
                                <div class="info-row">
                                    <label>Ortak Tag:</label>
                                    <code v-text="multiStats.commonTag"></code>
                                </div>
                            </div>

                            <div class="info-section">
                                <h3>📊 Özet</h3>
                                <ul style="list-style:none; padding:0; margin:0; font-size:13px; color:var(--text-secondary);">
                                    <li style="margin-bottom:5px;">📝 Toplam Karakter:
                                        <strong v-text="multiStats.totalText"></strong></li>
                                    <li style="margin-bottom:5px;">🔗 Toplam Link:
                                        <strong v-text="multiStats.totalLinks"></strong></li>
                                    <li style="margin-bottom:5px;">🖼️ Toplam Görsel:
                                        <strong v-text="multiStats.totalImages"></strong></li>
                                </ul>
                            </div>
                        </div>
                    </div>

                    <!-- History / Profiller Tab -->
                    <div class="tab-content" :class="{ active: activeTab === 'history' }">
                        <!-- Site Profilleri -->
                        <div style="padding:0 0 10px 0; margin-bottom:10px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                                <h3 style="margin:0; font-size:14px; color:var(--text-primary);">🏢 Site
                                    Profilleri</h3>
                                <button class="btn btn-success" style="padding:4px 12px; font-size:12px;" @click="openProfileModal()">
                                    ➕ Yeni Profil
                                </button>
                            </div>

                            <div style="margin-bottom: 10px;">
                                <input type="text" v-model="profileSearchTerm" placeholder="Profil ara (isim veya domain)..."
                                       style="width:100%; padding:8px 12px; background:var(--bg-tertiary); border:1px solid var(--border-color); border-radius:var(--radius-md); color:var(--text-primary); font-size:13px; outline:none;"/>
                            </div>
                            <div v-show="filteredProfiles.length === 0"
                                 style="text-align:center; padding:10px; color:var(--text-secondary); font-size:13px;">
                                Eşleşen profil bulunamadı
                            </div>
                            <template v-for="profile in filteredProfiles" :key="profile.id">
                                <div class="history-item" style="cursor:pointer; position:relative; margin-bottom: 5px;"
                                     @click="loadProfile(profile)"
                                     :style="isProfileMatch(profile) ? { borderColor: '#00a86b', boxShadow: '0 0 0 2px rgba(0,168,107,0.3)', background: 'rgba(0,168,107,0.05)' } : {}">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <div style="display:flex; align-items:center; gap:6px;">
                                    <span v-show="isProfileMatch(profile)" style="font-size:14px;"
                                          title="Bu site ile eşleşiyor!">✅</span>
                                            <span style="font-weight:600; color:var(--accent-primary); font-size:14px;"
                                                  v-text="profile.name"></span>
                                        </div>
                                        <div style="display:flex; gap:5px;">
                                    <span v-show="profile.isBuiltin" style="font-size:12px; opacity:0.5;"
                                          title="Varsayılan şablon">🔒</span>
                                            <button class="history-item-delete" v-show="!profile.isBuiltin"
                                                    @click.stop="openProfileModal(profile)" title="Düzenle">✏️
                                            </button>
                                            <button class="history-item-delete" v-show="!profile.isBuiltin"
                                                    @click.stop="deleteProfile(profile.id)" title="Sil">🗑️
                                            </button>
                                        </div>
                                    </div>
                                    <div v-show="profile.domain"
                                         style="font-size:11px; color:var(--text-muted); margin-top:4px;">
                                        🌐 <span v-text="profile.domain"></span>
                                    </div>
                                    <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:6px;">
                                        <template v-for="(sel, idx) in profile.selectors" :key="idx">
                                    <span
                                        style="background:var(--bg-tertiary); color:var(--text-secondary); padding:2px 8px; border-radius:10px; font-size:11px; border:1px solid var(--border-color);"
                                        v-text="sel.selector"></span>
                                        </template>
                                    </div>
                                </div>
                            </template>
                        </div>
                    </div>

                    <!-- Settings Tab -->
                    <div class="tab-content" :class="{ active: activeTab === 'settings' }">
                        <div style="padding:0 0 10px 0; margin-bottom:10px;">
                            <h3 style="margin:0; font-size:14px; color:var(--text-primary); margin-bottom:15px;">
                                ⚙️ Görsel Arama Kriterleri</h3>

                            <p style="color:var(--text-secondary); font-size:12px; margin-bottom:15px; line-height:1.4;">
                                Seçtiğiniz alanda resimleri nerede veya hangi HTML özelliklerinin içinde
                                arayacağınızı belirleyin. İstemediğiniz yerlerdeki aramaları kapatarak noktayı
                                vuruşu sonuçlar elde edebilirsiniz.
                            </p>

                            <div style="display:flex; flex-direction:column; gap:15px;">
                                <!-- 1. Bölüm (Kaynak Filtreleri) -->
                                <div style="display:flex; flex-direction:column; gap:8px;">
                                    <label class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-[6px] border border-[var(--border-color)]" style="padding: 5px 10px">
                                        <input type="checkbox" v-model="searchConfig.imgTags" @change="updateSearchConfig()" class="w-3.5 h-3.5 accent-[var(--accent-primary)]"/>
                                        <span class="text-xs text-[var(--text-primary)]">Standart resimleri (img) ara</span>
                                    </label>

                                    <label class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-[6px] border border-[var(--border-color)]" style="padding: 5px 10px">
                                        <input type="checkbox" v-model="searchConfig.lazyLoadTags" @change="updateSearchConfig()" class="w-3.5 h-3.5 accent-[var(--accent-primary)]"/>
                                        <span class="text-xs text-[var(--text-primary)]">Tembel Yükleme Modellerini (data-src, data-lazy) ara</span>
                                    </label>

                                    <label class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-[6px] border border-[var(--border-color)]" style="padding: 5px 10px">
                                        <input type="checkbox" v-model="searchConfig.aHref" @change="updateSearchConfig()" class="w-3.5 h-3.5 accent-[var(--accent-primary)]"/>
                                        <span class="text-xs text-[var(--text-primary)]">&lt;a href="..."&gt; içindeki linkleri ara</span>
                                    </label>

                                    <label class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-[6px] border border-[var(--border-color)]" style="padding: 5px 10px">
                                        <input type="checkbox" v-model="searchConfig.fancybox" @change="updateSearchConfig()" class="w-3.5 h-3.5 accent-[var(--accent-primary)]"/>
                                        <span class="text-xs text-[var(--text-primary)]">Fancybox galerilerini ara</span>
                                    </label>

                                    <label class="flex items-center gap-2 cursor-pointer bg-[var(--bg-tertiary)] py-2 px-2.5 rounded-[6px] border border-[var(--border-color)]" style="padding: 5px 10px">
                                        <input type="checkbox" v-model="searchConfig.cssBackground" @change="updateSearchConfig()" class="w-3.5 h-3.5 accent-[var(--accent-primary)]"/>
                                        <span class="text-xs text-[var(--text-primary)]">CSS arkaplan resimleri (background)</span>
                                    </label>
                                </div>

                                <div style="height:1px; background:var(--border-color); margin:5px 0;"></div>

                                <!-- 2. Bölüm (Daraltma / Engelleme Filtreleri) -->
                                <div style="display:flex; flex-direction:column; gap:8px;">
                                    <label style="display:flex; align-items:center; gap:8px; cursor:pointer; background:var(--bg-secondary); padding:8px 10px; border-radius:6px; border:1px solid var(--border-color);">
                                        <input type="checkbox" v-model="searchConfig.onlyModernFormats" @change="updateSearchConfig()" style="width:14px; height:14px; accent-color:#f1c40f;"/>
                                        <span style="font-size:12px; color:var(--text-primary);">Sadece .jpg, .png, .webp <small class="text-muted">(SVG atla)</small></span>
                                    </label>

                                    <label style="display:flex; align-items:center; gap:8px; cursor:pointer; background:var(--bg-secondary); padding:8px 10px; border-radius:6px; border:1px solid var(--border-color);">
                                        <input type="checkbox" v-model="searchConfig.blockExternal" @change="updateSearchConfig()" style="width:14px; height:14px; accent-color:#e74c3c;"/>
                                        <span style="font-size:12px; color:var(--text-primary);">Dış Bağlantıları Atla <small class="text-muted text-warning">(⚠️ CDN!)</small></span>
                                    </label>

                                    <div style="background:var(--bg-tertiary); padding:8px 10px; border-radius:6px; border:1px solid var(--border-color); display:flex; flex-direction:column; gap:4px;">
                                        <span style="font-size:12px; color:var(--text-primary); font-weight:600;">🖼️ Şekil ve Oran Kısıtı</span>
                                        <select v-model="searchConfig.aspectRatio" @change="updateSearchConfig()" class="form-control form-control-sm" style="background:var(--bg-secondary); color:var(--text-primary); border-color:var(--border-color); font-size:12px;">
                                            <option value="all">Fark Etmez (Her oranı getir)</option>
                                            <option value="square">🔲 Sadece Kare'ye Yakın</option>
                                            <option value="portrait">📱 Sadece Dikey</option>
                                            <option value="landscape">🖥️ Sadece Yatay</option>
                                            <option value="not_square">📱🖥️ Yatay veya Dikey (Kare Hariç)
                                            </option>
                                        </select>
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
            <Dialog v-model:visible="profileModalOpen" :header="editingProfileId ? '✏️ Profil Düzenle' : '➕ Yeni Profil'" modal :style="{ width: '90vw', maxWidth: '500px' }">
                <div class="space-y-4 pt-2">
                    <div>
                        <label class="block mb-1 text-sm font-semibold text-gray-700">Site Adı</label>
                        <input type="text" v-model="profileName" placeholder="Örn: Kınık Mobilya" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition" />
                    </div>
                    <div>
                        <label class="block mb-1 text-sm font-semibold text-gray-700">Eşleşme Alan Adı (Opsiyonel)</label>
                        <input type="text" v-model="profileDomain" placeholder="Örn: kinikmobilya.com.tr" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition" />
                        <small class="text-xs text-gray-400 block mt-1">Bu alan adı mevcut siteyle eşleşirse profil yeşil renkle vurgulanır.</small>
                    </div>
                    <div class="p-3 bg-white border border-gray-200 rounded-lg space-y-3 shadow-sm">
                        <label class="block text-sm font-semibold text-gray-805">📸 Profile Özel Görsel Arama Kriterleri</label>
                        <div class="flex flex-col gap-2 max-h-[250px] overflow-y-auto pr-1">
                            <div class="flex items-center justify-between bg-gray-50 p-2 border border-gray-200 rounded-lg">
                                <span class="text-xs text-gray-600">Minimum Genişlik (px)</span>
                                <input type="number" v-model="profileMinImgWidth" class="w-20 px-2 py-1 bg-white border border-gray-200 rounded-md text-xs text-center focus:outline-none focus:border-purple-500 transition" />
                            </div>

                            <label class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none" style="padding: 5px 10px">
                                <input type="checkbox" v-model="profileSearchConfig.imgTags" class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500" />
                                <span class="text-xs text-gray-600">Standart resimleri (img) ara</span>
                            </label>

                            <label class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none" style="padding: 5px 10px">
                                <input type="checkbox" v-model="profileSearchConfig.lazyLoadTags" class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500" />
                                <span class="text-xs text-gray-600">Tembel Yükleme Modellerini (data-src, vb) ara</span>
                            </label>

                            <label class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none" style="padding: 5px 10px">
                                <input type="checkbox" v-model="profileSearchConfig.aHref" class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500" />
                                <span class="text-xs text-gray-600">&lt;a href="..."&gt; içindeki linkleri ara</span>
                            </label>

                            <label class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none" style="padding: 5px 10px">
                                <input type="checkbox" v-model="profileSearchConfig.fancybox" class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500" />
                                <span class="text-xs text-gray-600">Fancybox galerilerini ara</span>
                            </label>

                            <label class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none" style="padding: 5px 10px">
                                <input type="checkbox" v-model="profileSearchConfig.cssBackground" class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500" />
                                <span class="text-xs text-gray-600">CSS arkaplan resimleri (background)</span>
                            </label>

                            <label class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none" style="padding: 5px 10px">
                                <input type="checkbox" v-model="profileSearchConfig.onlyModernFormats" class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500" />
                                <span class="text-xs text-gray-600 ">Sadece .jpg, .png, .webp (SVG atla)</span>
                            </label>

                            <label class="flex items-center gap-2 cursor-pointer bg-gray-50 p-2 border border-gray-200 rounded-lg hover:bg-gray-100 transition select-none" style="padding: 5px 10px">
                                <input type="checkbox" v-model="profileSearchConfig.blockExternal" class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500" />
                                <span class="text-xs text-gray-600">Dış Bağlantıları Atla (CDN vb.)</span>
                            </label>

                            <div class="bg-gray-50 p-2 border border-gray-200 rounded-lg space-y-1">
                                <span class="text-xs font-semibold text-gray-600">🖼️ Şekil ve Oran Kısıtı</span>
                                <select v-model="profileSearchConfig.aspectRatio" class="w-full bg-white border border-gray-200 rounded-md text-xs py-1.5 px-2 focus:outline-none focus:border-purple-500 transition">
                                    <option value="all">Fark Etmez (Her oranı getir)</option>
                                    <option value="square">🔲 Sadece Kare'ye Yakın</option>
                                    <option value="portrait">📱 Sadece Dikey</option>
                                    <option value="landscape">🖥️ Sadece Yatay</option>
                                    <option value="not_square">📱🖥️ Yatay veya Dikey (Kare Hariç)</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div>
                        <label class="block mb-1 text-sm font-semibold text-gray-700">Selector'ler</label>
                        <div class="flex gap-2 mb-2">
                            <input type="text" v-model="newSelectorInput" placeholder="CSS Selector girin" @keypress.enter="addSelectorToProfile()" class="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-purple-500 transition" />
                            <button class="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-sm font-medium rounded-lg active:scale-95 transition-all flex items-center justify-center" @click="addSelectorToProfile()">
                                ➕
                            </button>
                            <button class="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg active:scale-95 transition-all flex items-center justify-center" @click="addCurrentSelectorToProfile()" title="Mevcut seçimi ekle">
                                🎯
                            </button>
                        </div>
                        <div class="max-h-[200px] overflow-y-auto space-y-1.5">
                            <template v-for="(sel, idx) in profileSelectors" :key="idx">
                                <div class="flex items-center gap-2 p-2 bg-gray-50 border border-gray-200 rounded-lg">
                                    <span class="flex-1 text-xs font-mono text-gray-800 word-break-all" v-text="sel.selector"></span>
                                    <button @click="removeSelectorFromProfile(idx)" class="text-gray-400 hover:text-red-500 transition-colors text-sm">
                                        ❌
                                    </button>
                                </div>
                            </template>
                            <div v-show="profileSelectors.length === 0" class="text-center py-4 text-xs text-gray-400 italic">
                                Henüz selector eklenmedi
                            </div>
                        </div>
                    </div>
                </div>
                <template #footer>
                    <div class="flex justify-end gap-2 pt-2 border-t border-gray-100">
                        <button class="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 text-sm font-medium rounded-lg transition" @click="closeProfileModal()">İptal</button>
                        <button class="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium rounded-lg transition" @click="saveProfile()">💾 Kaydet</button>
                    </div>
                </template>
            </Dialog>

            <!-- Gallery Dialog -->
            <Dialog v-model:visible="galleryModalOpen" header="🖼️ Görsel Seçimi" modal :style="{ width: '95vw', maxWidth: '1140px' }">
                <div class="pt-2">
                    <!-- Grid -->
                    <div class="columns-1 sm:columns-2 md:columns-3 lg:columns-4 gap-4 max-h-[60vh] overflow-y-auto p-1">
                        <template v-for="(img, idx) in galleryImages" :key="img.src + idx">
                            <div draggable="true" @dragstart="galleryDragStart(idx)"
                                 @dragover.prevent="galleryDragOver(idx)" @drop="galleryDrop(idx)"
                                 @dragend="galleryDragEnd()" @click="toggleImageSelection(img)" :style="{
                                        opacity: _galleryDragIdx === idx ? 0.4 : 1,
                                        borderColor: img.checked ? 'var(--accent-primary)' : 'var(--border-color)',
                                        boxShadow: img.checked ? '0 0 0 2px var(--accent-primary)' : 'none'
                                    }"
                                 class="relative bg-gray-50 border-2 rounded-xl cursor-pointer transition-all overflow-hidden mb-4 break-inside-avoid w-full">
                                <!-- Sıra numarası -->
                                <span v-show="getSelectionOrder(img)" class="absolute top-2 left-2 bg-black/70 text-white text-[10px] font-bold px-2 py-0.5 rounded-full z-10" v-text="getSelectionOrder(img)"></span>
                                <!-- Checkbox -->
                                <label class="absolute top-2 right-2 z-10 cursor-pointer pointer-events-none">
                                    <input type="checkbox" :checked="img.checked" class="w-5 h-5 rounded text-purple-600 accent-purple-600" />
                                </label>
                                <!-- Resim -->
                                <div class="w-full aspect-square overflow-hidden bg-white flex items-center justify-center border-b border-gray-150">
                                    <img :src="img.src" class="w-full h-full object-cover" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22100%22 height=%22100%22 /><text x=%2250%%22 y=%2250%%22 text-anchor=%22middle%22 dy=%220.35em%22 font-size=%2230%22>🖼️</text></svg>'">
                                </div>
                                <!-- Bilgi -->
                                <div class="p-3 space-y-2">
                                    <div class="text-xs text-gray-500 truncate" v-text="img.src.split('/').pop().substring(0, 30) + '...'"></div>
                                    <div class="flex gap-2">
                                        <div class="bg-white px-2 py-0.5 border border-gray-150 rounded text-[10px] font-semibold text-gray-655 flex items-center">
                                            ↔ <span class="ml-1" v-text="img.width"></span>
                                        </div>
                                        <div class="bg-white px-2 py-0.5 border border-gray-150 rounded text-[10px] font-semibold text-gray-650 flex items-center">
                                            ↕ <span class="ml-1" v-text="img.height"></span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </template>
                    </div>
                </div>
                <template #footer>
                    <div class="flex items-center justify-between w-full pt-2 border-t border-gray-100">
                        <div class="flex items-center gap-2 cursor-pointer text-sm text-gray-600 select-none" @click="toggleAllGallery()">
                            <input type="checkbox" :checked="selectedGalleryCount === galleryImages.length && galleryImages.length > 0" class="w-4 h-4 rounded text-purple-600 pointer-events-none" />
                            Tümünü Seç
                        </div>
                        <button v-show="selectedGalleryCount > 0" class="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-600 hover:to-indigo-700 text-white text-sm font-semibold rounded-lg shadow active:scale-95 transition-all flex items-center gap-2" @click="uploadSelectedImages(); galleryModalOpen = false">
                            📤 Seçtiğim Görselleri Yükle (<span v-text="selectedGalleryCount"></span>)
                        </button>
                    </div>
                </template>
            </Dialog>
        </div>
    </Dialog>

</template>

<script setup>

    import {ref, reactive, computed, onMounted, onBeforeUnmount, nextTick, watch} from 'vue';
    import Dialog from 'primevue/dialog';
    import Toast from 'primevue/toast';
    import { useToast } from 'primevue/usetoast';
    import { io } from 'socket.io-client';

    const props = defineProps({
        visible: {
            type: Boolean,
            default: false
        },
        resizeConfig: {
            type: Object,
            default: () => ({ width: 2560, height: 1440 })
        }
    });

    const toast = useToast();

    const emit = defineEmits(['update:visible', 'select']);

    const visible = computed({
        get: () => props.visible,
        set: (value) => emit('update:visible', value)
    });

    const DEFAULT_PROFILES = [
        {
            id: 'tpl_kinik',
            name: 'Kınık Mobilya',
            domain: 'kinikmobilya.com.tr',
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
                aspectRatio: 'all',
                keywordFilter: ''
            },
            selectors: [
                {name: 'Ürün Resimleri', selector: 'div.urun_resmi.owl-carousel.owl-theme'}
            ]
        }
    ];

    // STATE refs
    const PROXY_API_URL = ref('https://webproxy.mobixsys.com');
    const urlInput = ref('');
    const currentUrl = ref('');
    const selectedElements = ref([]);
    const isInspectorActive = ref(true);
    const isAggressiveScan = ref(true);
    const isDynamicScraping = ref(false);
    const socketClient = ref(null);
    const verifyProgress = ref(0);
    const verifyTotal = ref(0);
    const iframeBlocked = ref(false);
    const activeTab = ref('element');
    const activeCodeTab = ref('puppeteer');
    const isLoading = ref(false);
    const loadingText = ref('Yükleniyor...');
    const statusType = ref('');
    const statusText = ref('Hazır');
    const previewUrl = ref('');
    const showFrame = ref(false);
    const generatedCode = ref('// Bir element seçin...');
    const showTestResults = ref(false);
    const testResultsData = ref(null);
    const history = ref([]);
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
        aspectRatio: 'all',
        keywordFilter: ''
    });

    const searchConfigModalOpen = ref(false);
    const isMouseInteractionActive = ref(false);

    const profiles = ref([]);
    const profileSearchTerm = ref('');
    const profileModalOpen = ref(false);
    const profileName = ref('');
    const profileDomain = ref('');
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
        aspectRatio: 'all',
        keywordFilter: ''
    });
    const editingProfileId = ref(null);
    const newSelectorInput = ref('');

    const galleryImages = ref([]);
    const gallerySelectionOrder = ref([]);
    const galleryModalOpen = ref(false);
    const _galleryDragIdx = ref(null);


    let _scanTimeout = null;

    const exportModalOpen = ref(false);
    const exportSections = ref(['text', 'links', 'images']);
    const checkedLinks = ref({});
    const checkedImages = ref({});
    const checkedTexts = ref({});
    const _draggedType = ref(null);
    const uploadSelectedImagesLoading = ref(false);
    const downloadZipLoading = ref(false);

    const urlInputRef = ref(null);
    const previewFrame = ref(null);

    // COMPUTED
    const hasSelection = computed(() => selectedElements.value.length > 0);
    const isMultiSelect = computed(() => selectedElements.value.length > 1);
    const primaryElement = computed(() => selectedElements.value[0] || null);

    const formattedClass = computed(() => {
        if (!primaryElement.value || !primaryElement.value.className) return '-';
        return primaryElement.value.className.trim().split(/\s+/).map(c => '.' + c).join(' ');
    });

    const formattedId = computed(() => {
        if (!primaryElement.value || !primaryElement.value.id) return '-';
        return '#' + primaryElement.value.id;
    });

    const multiStats = computed(() => {
        if (!isMultiSelect.value) return {};
        const tags = selectedElements.value.map(e => e.tagName);
        const uniqueTags = [...new Set(tags)];
        return {
            count: selectedElements.value.length,
            commonTag: uniqueTags.length === 1 ? uniqueTags[0] : 'Karma (' + uniqueTags.join(', ') + ')',
            totalText: selectedElements.value.reduce((a, e) => a + (e.text ? e.text.length : 0), 0),
            totalLinks: selectedElements.value.reduce((a, e) => a + (e.links ? e.links.length : 0), 0),
            totalImages: selectedElements.value.reduce((a, e) => a + (e.images ? e.images.length : 0), 0),
        };
    });

    const allSelectedTexts = computed(() => getAggregatedData().texts || []);
    const allSelectedLinks = computed(() => getAggregatedData().links || []);
    const allSelectedImages = computed(() => getAggregatedData().images || []);

    const filteredProfiles = computed(() => {
        let filtered = [...profiles.value];
        if (profileSearchTerm.value) {
            const term = profileSearchTerm.value.toLowerCase();
            filtered = filtered.filter(p =>
                (p.name && p.name.toLowerCase().includes(term)) ||
                (p.domain && p.domain.toLowerCase().includes(term))
            );
        }
        return filtered.sort((a, b) => {
            const matchA = isProfileMatch(a) ? 1 : 0;
            const matchB = isProfileMatch(b) ? 1 : 0;
            return matchB - matchA;
        });
    });

    const selectedGalleryCount = computed(() => galleryImages.value.filter(img => img.checked).length);

    // METHODS
    const getFilteredImages = (images) => {
        if (!images || images.length === 0) return [];
        const min = parseInt(minImgWidth.value) || 0;

        let passed = images.filter(img => {
            let w = img.width || (knownImageDimensions.value && knownImageDimensions.value[img.src] && knownImageDimensions.value[img.src].width) || 0;
            return w >= min || w === 0 || w === -1;
        });

        if (searchConfig.keywordFilter) {
            const kw = searchConfig.keywordFilter.toLowerCase().trim();
            if (kw) {
                passed = passed.filter(img => {
                    return (img.src && img.src.toLowerCase().includes(kw)) ||
                        (img.alt && img.alt.toLowerCase().includes(kw));
                });
            }
        }

        if (searchConfig.onlyModernFormats) {
            passed = passed.filter(img => {
                return !img.src.toLowerCase().includes('.svg') &&
                    !img.src.toLowerCase().includes('.gif') &&
                    !img.src.toLowerCase().includes('data:image/svg+xml') &&
                    !img.src.toLowerCase().includes('data:image/gif');
            });
        }

        if (searchConfig.blockExternal && currentUrl.value) {
            try {
                const targetDomain = new URL(currentUrl.value).hostname.replace('www.', '');
                passed = passed.filter(img => {
                    try {
                        const imgDomain = new URL(img.src).hostname.replace('www.', '');
                        return imgDomain.includes(targetDomain) || targetDomain.includes(imgDomain);
                    } catch (e) {
                        return true;
                    }
                });
            } catch (e) {
            }
        }

        passed.forEach(img => {
            const url = img.src;
            if ((!img.width || !img.height) && url && !knownImageDimensions.value[url]) {
                knownImageDimensions.value[url] = {pending: true};
                const tmpImg = new Image();
                tmpImg.onload = () => {
                    knownImageDimensions.value[url] = {width: tmpImg.width, height: tmpImg.height};
                    knownImageDimensions.value = {...knownImageDimensions.value};
                };
                tmpImg.onerror = () => {
                    knownImageDimensions.value[url] = {width: -1, height: -1};
                    knownImageDimensions.value = {...knownImageDimensions.value};
                };
                tmpImg.src = url;
            }
        });

        passed = passed.map(img => {
            let w = img.width || (knownImageDimensions.value[img.src] && knownImageDimensions.value[img.src].width) || 0;
            let h = img.height || (knownImageDimensions.value[img.src] && knownImageDimensions.value[img.src].height) || 0;

            if (w > 0 && h > 0) {
                img.width = w;
                img.height = h;
            }
            return img;
        });

        if (searchConfig.aspectRatio !== 'all') {
            passed = passed.filter(img => {
                let w = img.width;
                let h = img.height;

                if (w === 0 || h === 0) return false;
                if (w === -1 || h === -1) return true;

                const ratio = w / h;

                if (searchConfig.aspectRatio === 'square') {
                    return ratio >= 0.75 && ratio <= 1.33;
                } else if (searchConfig.aspectRatio === 'portrait') {
                    return ratio < 0.75;
                } else if (searchConfig.aspectRatio === 'landscape') {
                    return ratio > 1.33;
                } else if (searchConfig.aspectRatio === 'not_square') {
                    return ratio < 0.75 || ratio > 1.33;
                }

                return true;
            });
        }

        const unique = new Map();
        passed.forEach(img => {
            try {
                let urlObj = new URL(img.src);
                let fileName = urlObj.pathname.split('/').pop().toLowerCase();
                fileName = fileName.replace(/^\d+x-?\d+x-/i, '').replace(/^\d+x\d+-/i, '').replace(/-\d+x\d+(?=\.[a-z]+$)/i, '');

                if (fileName && fileName.includes('.')) {
                    const exist = unique.get(fileName);
                    if (!exist) unique.set(fileName, img);
                    else if ((exist.width || 0) === 0 && (img.width || 0) > 0) unique.set(fileName, img);
                } else {
                    unique.set(img.src, img);
                }
            } catch (e) {
                unique.set(img.src, img);
            }
        });
        return Array.from(unique.values());
    };

    const highlightElementInIframe = (selector) => {
        if (previewFrame.value && previewFrame.value.contentWindow) {
            previewFrame.value.contentWindow.postMessage({type: 'sitebot-highlight-target', selector: selector}, '*');
        }
    };

    const clearHighlightInIframe = () => {
        if (previewFrame.value && previewFrame.value.contentWindow) {
            previewFrame.value.contentWindow.postMessage({type: 'sitebot-clear-target-highlight'}, '*');
        }
    };

    const removeSelectedElement = (idx) => {
        const el = selectedElements.value[idx];
        if (!el) return;
        selectedElements.value.splice(idx, 1);

        if (previewFrame.value && previewFrame.value.contentWindow) {
            const remainingSelectors = selectedElements.value
                .filter(r => r.selector)
                .map(r => r.selector);
            previewFrame.value.contentWindow.postMessage({
                type: 'sitebot-set-highlights',
                selectors: remainingSelectors
            }, '*');
        }
    };

    const getAggregatedData = () => {
        const allLinks = new Set();
        const allImages = [];
        const allTexts = new Set();
        const seenSrcs = new Set();
        selectedElements.value.forEach(el => {
            if (el.texts && el.texts.length > 0) el.texts.forEach(t => allTexts.add(t));
            else if (el.text && el.text.trim()) allTexts.add(el.text.trim());
            if (el.links) el.links.forEach(l => allLinks.add(l));
            if (el.images) el.images.forEach(img => {
                if (!seenSrcs.has(img.src)) {
                    seenSrcs.add(img.src);
                    allImages.push(img);
                }
            });
        });
        return {
            texts: Array.from(allTexts),
            links: Array.from(allLinks),
            images: allImages
        };
    };

    const init = async () => {
        try {
            const res = await fetch('http://localhost:34561/health');
            const data = await res.json();
            if (data.status == 'ok') {
                PROXY_API_URL.value = 'http://localhost:34561';

                // Initialize socket
                /*socketClient.value = io(PROXY_API_URL.value);
                socketClient.value.on('verify-progress', (data) => {
                    verifyProgress.value = data.processed;
                    verifyTotal.value = data.total;
                });*/
            }
        } catch (e) {
            // Servis kapalı
        }
        console.log(PROXY_API_URL.value);

        loadHistory();
        loadProfiles();
        window.addEventListener('message', handleFrameMessage);
    };

    const loadSite = async (urlOverride, skipClear = false) => {
        let url = typeof urlOverride === 'string' ? urlOverride : urlInput.value.trim();
        if (typeof urlOverride === 'string') urlInput.value = url;
        if (!url) {
            showToast('Lütfen bir URL girin', 'error');
            return;
        }
        if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;

        if (!isPaginationRunning.value && !skipClear) {
            selectedElements.value = [];
            galleryImages.value = [];
            generatedCode.value = '// Bir element seçin...';
            pendingSelector.value = null;
        }

        isProxyError.value = false;
        isLoading.value = true;
        loadingText.value = 'Site Yükleniyor 🌐...';
        statusType.value = 'loading';
        statusText.value = 'Yükleniyor...';

        try {
            const proxyUrl = `${PROXY_API_URL.value}/proxy?url=${encodeURIComponent(url)}&mode=${isDynamicScraping.value ? 'dynamic' : 'static'}`;
            const frame = previewFrame.value;
            if (!frame) return;

            frame.onload = () => {
                if (isProxyError.value) return;

                currentUrl.value = url;
                previewUrl.value = url;

                setTimeout(() => {
                    try {
                        if (frame.contentWindow) {
                            frame.contentWindow.postMessage({
                                type: 'TOGGLE_INSPECTOR',
                                active: isInspectorActive.value
                            }, '*');
                            frame.contentWindow.postMessage({
                                type: 'sitebot-toggle-inspector',
                                active: isInspectorActive.value
                            }, '*');
                            frame.contentWindow.postMessage({
                                type: 'TOGGLE_MOUSE_INTERACTION',
                                active: isMouseInteractionActive.value
                            }, '*');
                        }
                    } catch (e) {
                    }
                }, 300);

                if (urlInput.value != '') {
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

                statusType.value = 'success';
                statusText.value = 'Yüklendi';
                isLoading.value = false;
                showToast('Site başarıyla yüklendi', 'success');
            };

            frame.onerror = () => {
                statusType.value = 'error';
                statusText.value = 'Yükleme hatası';
                isLoading.value = false;
                showToast('Site yüklenemedi', 'error');
            };

            frame.src = proxyUrl;
            showFrame.value = true;
        } catch (error) {
            statusType.value = 'error';
            statusText.value = 'Hata';
            isLoading.value = false;
            showToast('Site yüklenemedi: ' + error.message, 'error');
        }
    };

    const handleFrameMessage = (event) => {
        const {type, data, status, message} = event.data || {};

        if (type === 'sitebot-proxy-error') {
            isProxyError.value = true;
            isLoading.value = false;
            statusType.value = 'error';
            statusText.value = 'Bağlantı Hatası: ' + (status || 502);
            if (_scanTimeout) clearTimeout(_scanTimeout);
            return;
        }

        if (type === 'sitebot-select') {
            const dataArr = Array.isArray(data) ? data : [data];
            selectedElements.value = dataArr;
            if (hasSelection.value) generateCode(activeCodeTab.value);
            buildGalleryImages();
        }
        if (type === 'sitebot-test-result') {
            testResultsData.value = event.data;
            showTestResults.value = true;
        }
        if (type === 'sitebot-screenshot-result') {
            downloadScreenshot(data);
        }
        if (type === 'sitebot-navigate') {
            const navUrl = event.data.url;
            if (navUrl) {
                urlInput.value = navUrl;
                loadSite(navUrl);
            }
        }
        if (type === 'sitebot-scan-done') {
            if (_scanTimeout) clearTimeout(_scanTimeout);
            isLoading.value = false;
            statusType.value = 'success';
            statusText.value = 'Tarama Bitti';
            showToast('Tarama/Kaydırma tamamlandı! Şimdi seçiminizi yapabilirsiniz. ⚡', 'success');

            if (!isPaginationRunning.value) {
                clearSelection();
                const matchedProfile = profiles.value.find(p => isProfileMatch(p));
                if (matchedProfile) {
                    setTimeout(() => {
                        loadProfile(matchedProfile);
                        showToast(`✨ ${matchedProfile.name} profili otomatik olarak uygulandı!`, 'success');
                    }, 300);
                }
            }
        }
        if (type === 'sitebot-next-failed') {
            stopPagination();
            showToast('Sonraki sayfa butonu bulunamadı, tarama bitti.', 'success');
        }
    };

    const stopPagination = () => {
        isPaginationRunning.value = false;
    };

    const downloadScreenshot = (data) => {
        try {
            const link = document.createElement('a');
            link.href = data;
            link.download = `screenshot_${Date.now()}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            showToast('Ekran görüntüsü indirildi', 'success');
        } catch (e) {
            showToast('Ekran görüntüsü indirilemedi', 'error');
        }
    };

    const toggleInspector = () => {
        isInspectorActive.value = !isInspectorActive.value;
        if (previewFrame.value && previewFrame.value.contentWindow) {
            previewFrame.value.contentWindow.postMessage({
                type: 'TOGGLE_INSPECTOR',
                active: isInspectorActive.value
            }, '*');
        }
        showToast(isInspectorActive.value ? 'Inspector açık' : 'Inspector kapalı', 'success');
    };

    const toggleAggressiveScan = () => {
        isAggressiveScan.value = !isAggressiveScan.value;
        if (isAggressiveScan.value) {
            showToast('🔥 Agresif Tarama AKTİF. DeepScan (⚡) kullanıldığında derinlemesine taranacak.', 'success');
        } else {
            showToast('❄️ Normal Tarama AKTİF. DeepScan (⚡) kullanıldığında sadece sayfa kaydırılacak.', 'info');
        }
    };

    const toggleDynamicScraping = () => {
        isDynamicScraping.value = !isDynamicScraping.value;
        if (isDynamicScraping.value) {
            showToast('🤖 Dinamik Tarama AÇIK. Site yüklenirken Puppeteer kullanılacak (Daha yavaş ama kesin).', 'success');
        } else {
            showToast('⚡ Dinamik Tarama KAPALI. Hızlı Axios proxy kullanılacak.', 'info');
        }
    };

    const toggleMouseInteraction = () => {
        isMouseInteractionActive.value = !isMouseInteractionActive.value;
        if (previewFrame.value && previewFrame.value.contentWindow) {
            previewFrame.value.contentWindow.postMessage({
                type: 'TOGGLE_MOUSE_INTERACTION',
                active: isMouseInteractionActive.value
            }, '*');
        }
        showToast(isMouseInteractionActive.value ? 'Fare Tıklamaları Açıldı (Sitede gezinebilirsiniz)' : 'Fare Tıklamaları Kapatıldı (Tıklamalar engellenecek)', 'info');
    };

    const updateSearchConfig = () => {
        if (previewFrame.value && previewFrame.value.contentWindow) {
            previewFrame.value.contentWindow.postMessage({
                type: 'sitebot-update-config',
                config: JSON.parse(JSON.stringify(searchConfig))
            }, '*');

            if (hasSelection.value) {
                setTimeout(() => {
                    if (previewFrame.value && previewFrame.value.contentWindow) {
                        previewFrame.value.contentWindow.postMessage({type: 'sitebot-re-evaluate'}, '*');
                    }
                }, 100);
            }
        }
    };

    const deepScan = () => {
        const frame = previewFrame.value;
        if (!frame || !frame.contentWindow) return;

        isLoading.value = true;
        loadingText.value = isAggressiveScan.value ? 'Derin API Taraması Yapılıyor 🔍 (Lütfen Bekleyin)...' : 'Sayfa Taranıyor 🚀...';
        statusType.value = 'loading';
        statusText.value = 'Tarama Yapılıyor...';

        if (_scanTimeout) clearTimeout(_scanTimeout);
        _scanTimeout = setTimeout(() => {
            if (isLoading.value) {
                isLoading.value = false;
                statusType.value = 'error';
                statusText.value = 'Tarama Zaman Aşımı';
                showToast('Tarama başarısız oldu veya çok uzun sürdü!', 'error');
            }
        }, 15000);

        if (isAggressiveScan.value) {
            showToast('🔥 Agresif Tarama: Öğeler API düzeyinde tetikleniyor (Lütfen bekleyin)...', 'success');
            frame.contentWindow.postMessage({type: 'sitebot-deep-scan'}, '*');
        } else {
            showToast('❄️ Normal Tarama: Sayfa yavaşça kaydırılıyor...', 'success');
            frame.contentWindow.postMessage({type: 'sitebot-auto-scroll'}, '*');
        }
    };

    const clearSelection = () => {
        selectedElements.value = [];
        galleryImages.value = [];
        searchConfig.keywordFilter = '';
        const frame = previewFrame.value;
        if (frame && frame.contentWindow) {
            frame.contentWindow.postMessage({type: 'sitebot-clear-selection'}, '*');
        }
        generatedCode.value = '// Bir element seçin...';
        showToast('Seçim temizlendi', 'success');
    };

    const clearAll = () => {
        urlInput.value = '';
        currentUrl.value = '';
        previewUrl.value = '';
        showFrame.value = false;

        selectedElements.value = [];
        isInspectorActive.value = true;
        isAggressiveScan.value = true;
        activeTab.value = 'element';
        activeCodeTab.value = 'puppeteer';
        isLoading.value = false;
        loadingText.value = 'Yükleniyor...';
        statusType.value = '';
        statusText.value = 'Hazır';
        generatedCode.value = '// Bir element seçin...';
        showTestResults.value = false;
        testResultsData.value = null;
        pendingSelector.value = null;
        pendingSelectors.value = [];

        galleryImages.value = [];
        gallerySelectionOrder.value = [];
        galleryModalOpen.value = false;
        _galleryDragIdx.value = null;

        exportModalOpen.value = false;
        exportSections.value = ['text', 'links', 'images'];
        checkedLinks.value = {};
        checkedImages.value = {};
        checkedTexts.value = {};
        _draggedType.value = null;

        profileModalOpen.value = false;
        editingProfileId.value = null;
        profileName.value = '';
        profileDomain.value = '';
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
        profileSearchConfig.aspectRatio = 'all';
        profileSearchConfig.keywordFilter = '';
        newSelectorInput.value = '';
        uploadSelectedImagesLoading.value = false;



        const frame = previewFrame.value;
        if (frame) {
            frame.src = 'about:blank';
        }

        showToast('Uygulama sıfırlandı 🔄', 'success');
    };

    const restoreSelection = (selector) => {
        showToast('Seçim geri yükleniyor...', 'success');
        setTimeout(() => {
            const frame = previewFrame.value;
            if (frame && frame.contentWindow) {
                frame.contentWindow.postMessage({type: 'sitebot-restore-selection', selector}, '*');
            }
        }, 1000);
    };

    const captureScreenshot = () => {
        if (!hasSelection.value) {
            showToast('Önce bir element seçin', 'error');
            return;
        }
        showToast('Screenshot alınıyor...', 'success');
        const frame = previewFrame.value;
        if (frame && frame.contentWindow) {
            frame.contentWindow.postMessage({type: 'sitebot-screenshot'}, '*');
        }
    };

    const testSelector = () => {
        if (!hasSelection.value || !currentUrl.value) {
            showToast('Önce bir element seçin', 'error');
            return;
        }
        showTestResults.value = true;
        const frame = previewFrame.value;
        if (frame && frame.contentWindow) {
            frame.contentWindow.postMessage({
                type: 'sitebot-test-selector',
                selector: primaryElement.value.selector
            }, '*');
        }
    };

    const selectParent = () => {
        if (!hasSelection.value) return;
        const frame = previewFrame.value;
        if (frame && frame.contentWindow) {
            frame.contentWindow.postMessage({type: 'sitebot-select-parent'}, '*');
        }
    };

    const selectChild = () => {
        if (!hasSelection.value) return;
        const frame = previewFrame.value;
        if (frame && frame.contentWindow) {
            frame.contentWindow.postMessage({type: 'sitebot-select-child'}, '*');
        }
    };

    const buildGalleryImages = async () => {
        const rawImages = [];
        const seenSrcs = new Set();

        selectedElements.value.forEach(el => {
            if (el.images) {
                el.images.forEach(img => {
                    if (!seenSrcs.has(img.src)) {
                        seenSrcs.add(img.src);
                        rawImages.push({
                            src: img.src,
                            alt: img.alt || ''
                        });
                    }
                });
            }
        });

        if (rawImages.length === 0) {
            galleryImages.value = [];
            return;
        }

        const min = parseInt(minImgWidth.value) || 0;
        galleryImages.value = [];
        verifyProgress.value = 0;
        verifyTotal.value = rawImages.length;
        showToast(`⏳ ${rawImages.length} resim backend'de doğrulanıyor...`, 'success');

        try {
            const response = await fetch(`${PROXY_API_URL.value}/verify-images`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    images: rawImages,
                    minWidth: min
                })
            });

            if (!response.ok) throw new Error('API Hatası');
            const data = await response.json();

            const uniqueFiles = new Map();
            const validImages = data.success || [];

            validImages.forEach(img => {
                try {
                    let urlObj = new URL(img.src);
                    let fileName = urlObj.pathname.split('/').pop().toLowerCase();
                    fileName = fileName.replace(/^\d+x-?\d+x-/i, '').replace(/^\d+x\d+-/i, '').replace(/-\d+x\d+(?=\.[a-z]+$)/i, '');

                    if (fileName && fileName.includes('.')) {
                        if (uniqueFiles.has(fileName)) {
                            const exist = uniqueFiles.get(fileName);
                            if (img.width > exist.width) {
                                uniqueFiles.set(fileName, img);
                            }
                        } else {
                            uniqueFiles.set(fileName, img);
                        }
                    } else {
                        uniqueFiles.set(img.src, img);
                    }
                } catch (e) {
                    uniqueFiles.set(img.src, img);
                }
            });

            let finalImages = Array.from(uniqueFiles.values());

            if (searchConfig.aspectRatio !== 'all') {
                finalImages = finalImages.filter(img => {
                    if (!img.width || !img.height) return true;

                    const ratio = img.width / img.height;

                    if (searchConfig.aspectRatio === 'square') {
                        return ratio >= 0.75 && ratio <= 1.33;
                    } else if (searchConfig.aspectRatio === 'portrait') {
                        return ratio < 0.75;
                    } else if (searchConfig.aspectRatio === 'landscape') {
                        return ratio > 1.33;
                    } else if (searchConfig.aspectRatio === 'not_square') {
                        return ratio < 0.75 || ratio > 1.33;
                    }

                    return true;
                });
            }

            galleryImages.value = finalImages.map(img => ({
                ...img,
                checked: img.checked ?? true
            }));
            gallerySelectionOrder.value = galleryImages.value.filter(img => img.checked);

            if (galleryImages.value.length > 0) {
                showToast(`✅ ${galleryImages.value.length} orijinal benzersiz görsel onaylandı!`, 'success');
            } else {
                showToast('Görsel bulundu ama minWidth kriterini (küçük oldukları için) geçemediler.', 'error');
            }
        } catch (err) {
            console.error('Verify error:', err);
            showToast('Backend doğrulama hatası! (Küçük resimler elenmeden tamamı gösteriliyor)', 'error');
            galleryImages.value = rawImages.map(img => ({...img, checked: true, width: 0, height: 0}));
            gallerySelectionOrder.value = galleryImages.value.filter(img => img.checked);
        }
    };

    const toggleAllGallery = () => {
        const allChecked = galleryImages.value.every(img => img.checked);
        if (allChecked) {
            galleryImages.value.forEach(img => img.checked = false);
            gallerySelectionOrder.value = [];
        } else {
            galleryImages.value.forEach(img => {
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
        return idx > -1 ? idx + 1 : '';
    };

    const galleryDragStart = (idx) => {
        _galleryDragIdx.value = idx;
    };
    const galleryDragOver = (idx) => { /* prevent default */
    };
    const galleryDrop = (targetIdx) => {
        if (_galleryDragIdx.value === null || _galleryDragIdx.value === targetIdx) return;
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
            .filter(img => img.checked)
            .map((img, idx) => ({
                order: idx + 1,
                src: img.src,
                alt: img.alt,
                width: img.width,
                height: img.height
            }));

        urlImageData.value = [];

        try {
            if (PROXY_API_URL.value == 'https://webproxy.mobixsys.com') {
                for (const item of selected) {
                    urlImageData.value.push(item);
                }
            } else {
                const results = await Promise.all(
                    selected.map(item => electronDownloadAndAdd(item))
                );

                results
                    .filter(r => r !== null)
                    .forEach(fileData => urlImageData.value.push(fileData));
            }

            emit('select', urlImageData.value);
            showToast('Görseller başarıyla eklendi', 'success');

            clearAll();
            visible.value = false;
        } catch (err) {
            console.error('Upload error:', err);
            showToast('Görsel ekleme hatası!', 'error');
        } finally {
            uploadSelectedImagesLoading.value = false;
        }
    };

    const downloadZip = async () => {
        const selected = galleryImages.value.filter(img => img.checked).map(img => img.src);
        if (selected.length === 0) return showToast('Lütfen indirilecek resimleri seçin.', 'error');

        downloadZipLoading.value = true;
        showToast(`ZIP hazırlanıyor... (${selected.length} resim)`, 'info');
        try {
            const res = await fetch(`${PROXY_API_URL.value}/download-zip`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ images: selected })
            });
            if(!res.ok) throw new Error('ZIP API Hatası');
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `images-${Date.now()}.zip`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            showToast('ZIP başarıyla indirildi!', 'success');
        } catch(e) {
            console.error('ZIP Error:', e);
            showToast('ZIP indirme hatası!', 'error');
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
                    finalHeight = origHeight > targetHeight ? targetHeight : origHeight;
                    finalWidth = Math.round(finalHeight * (origWidth / origHeight));
                } else {
                    finalWidth = origWidth > targetWidth ? targetWidth : origWidth;
                    finalHeight = Math.round(finalWidth * (origHeight / origWidth));
                }

                let currentWidth = origWidth;
                let currentHeight = origHeight;
                let canvas = document.createElement('canvas');
                let ctx = canvas.getContext('2d');

                canvas.width = currentWidth;
                canvas.height = currentHeight;
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, currentWidth, currentHeight);

                while (currentWidth * 0.5 > finalWidth || currentHeight * 0.5 > finalHeight) {
                    const stepWidth = Math.max(Math.round(currentWidth * 0.5), finalWidth);
                    const stepHeight = Math.max(Math.round(currentHeight * 0.5), finalHeight);

                    const stepCanvas = document.createElement('canvas');
                    stepCanvas.width = stepWidth;
                    stepCanvas.height = stepHeight;

                    const stepCtx = stepCanvas.getContext('2d');
                    stepCtx.imageSmoothingEnabled = true;
                    stepCtx.imageSmoothingQuality = 'high';
                    stepCtx.drawImage(canvas, 0, 0, stepWidth, stepHeight);

                    canvas = stepCanvas;
                    currentWidth = stepWidth;
                    currentHeight = stepHeight;
                }

                const finalCanvas = document.createElement('canvas');
                finalCanvas.width = finalWidth;
                finalCanvas.height = finalHeight;

                const finalCtx = finalCanvas.getContext('2d');
                finalCtx.imageSmoothingEnabled = true;
                finalCtx.imageSmoothingQuality = 'high';
                finalCtx.drawImage(canvas, 0, 0, finalWidth, finalHeight);

                URL.revokeObjectURL(url);

                const mimeType = 'image/webp';

                finalCanvas.toBlob(
                    (resizedBlob) => {
                        if (resizedBlob) {
                            resolve({
                                blob: resizedBlob,
                                width: finalWidth,
                                height: finalHeight
                            });
                        } else {
                            reject(new Error('Canvas toBlob başarısız'));
                        }
                    },
                    mimeType,
                    quality
                );
            };

            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error('Görsel yüklenemedi'));
            };

            img.src = url;
        });
    };

    const electronDownloadAndAdd = async (item, targetWidth = props.resizeConfig.width, targetHeight = props.resizeConfig.height) => {
        try {
            const response = await fetch(`${PROXY_API_URL.value}/electron-file/` + item.src);
            if (!response.ok) throw new Error('İndirme başarısız: ' + response.status);

            const blob = await response.blob();

            const rawName = new URL(item.src).pathname.split('/').pop() || ('image_' + Date.now());
            const baseName = rawName.includes('.') ? rawName.substring(0, rawName.lastIndexOf('.')) : rawName;
            const fileName = baseName + '.webp';

            const resizeResult = await resizeImage(blob, targetWidth, targetHeight);
            const file = new File([resizeResult.blob], fileName, {type: 'image/webp'});

            return {
                type: 'local',
                file: file,
                name: file.name,
                src: URL.createObjectURL(file),
                size: file.size,
                sizeKB: (file.size / 1024).toFixed(1),
                sizeMB: (file.size / 1024 / 1024).toFixed(2),
                width: resizeResult.width,
                height: resizeResult.height
            };
        } catch (err) {
            console.warn('Görsel indirilemedi:', item.src, err.message);
            return null;
        }
    };

    const generateCode = (type) => {
        if (!hasSelection.value) return;
        activeCodeTab.value = type;
        const el = primaryElement.value;
        const url = currentUrl.value || 'https://example.com';
        const selector = el.selector;

        switch (type) {
            case 'puppeteer':
                generatedCode.value = `const puppeteer = require('puppeteer');\n\nasync function scrape() {\n    const browser = await puppeteer.launch({ headless: 'new' });\n    const page = await browser.newPage();\n    \n    await page.goto('${url}', { waitUntil: 'networkidle2' });\n    \n    const data = await page.evaluate(() => {\n        const elements = document.querySelectorAll('${selector}');\n        return Array.from(elements).map(el => ({\n            text: el.innerText?.trim() || '',\n            href: el.href || el.closest('a')?.href || el.querySelector('a')?.href || '',\n            parentLink: el.closest('a')?.href || '',\n            src: el.src || el.querySelector('img')?.src || '',\n            html: el.outerHTML\n        }));\n    });\n    \n    await browser.close();\n    console.log(JSON.stringify(data, null, 2));\n    return data;\n}\n\nscrape();`;
                break;
            case 'cheerio':
                generatedCode.value = `const axios = require('axios');\nconst cheerio = require('cheerio');\n\nasync function scrape() {\n    const response = await axios.get('${url}', {\n        headers: {\n            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'\n        }\n    });\n    \n    const $ = cheerio.load(response.data);\n    const data = [];\n    \n    $('${selector}').each((index, element) => {\n        data.push({\n            text: $(element).text().trim(),\n            href: $(element).attr('href') || $(element).closest('a').attr('href') || $(element).find('a').attr('href') || '',\n            parentLink: $(element).closest('a').attr('href') || '',\n            src: $(element).attr('src') || $(element).find('img').attr('src') || '',\n            html: $(element).html()\n        });\n    });\n    \n    console.log(JSON.stringify(data, null, 2));\n    return data;\n}\n\nscrape();`;
                break;
            case 'n8n':
                generatedCode.value = JSON.stringify({
                    name: 'SiteBot Scraper Workflow',
                    nodes: [
                        {
                            parameters: {url: url, options: {response: {response: {fullResponse: true}}}},
                            name: 'HTTP Request',
                            type: 'n8n-nodes-base.httpRequest',
                            position: [250, 300]
                        },
                        {
                            parameters: {jsCode: `const cheerio = require('cheerio');\nconst $ = cheerio.load($input.first().json.body);\nconst results = [];\n\n$('${selector}').each((i, el) => {\n    results.push({\n        text: $(el).text().trim(),\n        href: $(el).attr('href') || $(el).closest('a').attr('href') || '',\n        src: $(el).attr('src') || ''\n    });\n});\n\nreturn results.map(item => ({ json: item }));`},
                            name: 'Extract Data',
                            type: 'n8n-nodes-base.code',
                            position: [450, 300]
                        }
                    ],
                    connections: {'HTTP Request': {main: [[{node: 'Extract Data', type: 'main', index: 0}]]}}
                }, null, 2);
                break;
            case 'json':
                generatedCode.value = JSON.stringify({
                    selector: el.selector, xpath: el.xpath, tagName: el.tagName,
                    attributes: el.attributes,
                    extractedData: {text: el.text, links: el.links, parentLink: el.parentLink, images: el.images}
                }, null, 2);
                break;
        }
    };

    const loadHistory = () => {
        try {
            const data = localStorage.getItem('sitebot_history');
            history.value = data ? JSON.parse(data) : [];
        } catch (e) {
            history.value = [];
        }
    };

    const _saveHistoryStorage = () => {
        localStorage.setItem('sitebot_history', JSON.stringify(history.value));
    };

    const saveToHistory = () => {
        if (!hasSelection.value || !currentUrl.value) {
            showToast('Önce bir element seçin', 'error');
            return;
        }
        const el = primaryElement.value;
        history.value.unshift({
            id: Date.now(),
            selector: el.selector,
            url: currentUrl.value,
            elementData: el,
            createdAt: new Date().toISOString()
        });
        if (history.value.length > 50) history.value = history.value.slice(0, 50);
        _saveHistoryStorage();
        showToast('Geçmişe kaydedildi', 'success');
    };

    const deleteHistory = (id) => {
        history.value = history.value.filter(h => h.id !== id);
        _saveHistoryStorage();
        showToast('Silindi', 'success');
    };

    const loadFromHistory = (selector, url) => {
        urlInput.value = url;
        pendingSelector.value = selector;
        loadSite(url, true);
    };

    const formatDate = (dateStr) => {
        return new Date(dateStr).toLocaleString('tr-TR');
    };

    const loadProfiles = () => {
        try {
            const data = localStorage.getItem('sitebot_profiles');
            const userProfiles = data ? JSON.parse(data) : [];
            const existingIds = new Set(userProfiles.map(p => p.id));
            DEFAULT_PROFILES.forEach(dp => {
                if (!existingIds.has(dp.id)) {
                    userProfiles.push({...dp});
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
            const hostname = new URL(currentUrl.value).hostname.replace('www.', '');
            return hostname.includes(profile.domain.replace('www.', ''));
        } catch {
            return false;
        }
    };

    const _saveProfiles = () => {
        localStorage.setItem('sitebot_profiles', JSON.stringify(profiles.value));
    };

    const openProfileModal = (profile = null) => {
        if (profile) {
            if (profile.isBuiltin) {
                showToast('Varsayılan şablonlar düzenlenemez', 'error');
                return;
            }
            editingProfileId.value = profile.id;
            profileName.value = profile.name;
            profileDomain.value = profile.domain || '';
            profileSelectors.value = [...profile.selectors];
            profileMinImgWidth.value = profile.minImgWidth !== undefined ? profile.minImgWidth : minImgWidth.value;
            profileSearchConfig.imgTags = profile.searchConfig?.imgTags ?? searchConfig.imgTags;
            profileSearchConfig.aHref = profile.searchConfig?.aHref ?? searchConfig.aHref;
            profileSearchConfig.fancybox = profile.searchConfig?.fancybox ?? searchConfig.fancybox;
            profileSearchConfig.dataImage = profile.searchConfig?.dataImage ?? searchConfig.dataImage;
            profileSearchConfig.cssBackground = profile.searchConfig?.cssBackground ?? searchConfig.cssBackground;
            profileSearchConfig.lazyLoadTags = profile.searchConfig?.lazyLoadTags ?? searchConfig.lazyLoadTags;
            profileSearchConfig.onlyModernFormats = profile.searchConfig?.onlyModernFormats ?? searchConfig.onlyModernFormats;
            profileSearchConfig.blockExternal = profile.searchConfig?.blockExternal ?? searchConfig.blockExternal;
            profileSearchConfig.aspectRatio = profile.searchConfig?.aspectRatio ?? searchConfig.aspectRatio;
            profileSearchConfig.keywordFilter = profile.searchConfig?.keywordFilter ?? searchConfig.keywordFilter;
        } else {
            editingProfileId.value = null;
            profileName.value = '';

            let autoDomain = '';
            try {
                const u = currentUrl.value || urlInput.value;
                if (u) {
                    autoDomain = new URL(u.startsWith('http') ? u : 'https://' + u).hostname.replace('www.', '');
                }
            } catch (e) {
            }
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
                    name: primaryElement.value.tagName + ' - ' + (primaryElement.value.selector || ''),
                    selector: primaryElement.value.selector,
                    xpath: primaryElement.value.xpath || ''
                });
            }
        }
        newSelectorInput.value = '';
        profileModalOpen.value = true;
    };

    const closeProfileModal = () => {
        profileModalOpen.value = false;
        editingProfileId.value = null;
    };

    const addSelectorToProfile = () => {
        const sel = newSelectorInput.value.trim();
        if (!sel) return;
        profileSelectors.value.push({name: sel, selector: sel, xpath: ''});
        newSelectorInput.value = '';
    };

    const addCurrentSelectorToProfile = () => {
        if (!hasSelection.value) {
            showToast('Önce bir element seçin', 'error');
            return;
        }
        const el = primaryElement.value;
        profileSelectors.value.push({
            name: el.tagName + ' - ' + (el.selector || ''),
            selector: el.selector,
            xpath: el.xpath || ''
        });
        showToast('Selector eklendi', 'success');
    };

    const removeSelectorFromProfile = (index) => {
        profileSelectors.value.splice(index, 1);
    };

    const saveProfile = () => {
        if (!profileName.value.trim()) {
            showToast('Profil adı girin', 'error');
            return;
        }
        if (profileSelectors.value.length === 0) {
            showToast('En az bir selector ekleyin', 'error');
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
            keywordFilter: profileSearchConfig.keywordFilter
        };

        if (editingProfileId.value) {
            const idx = profiles.value.findIndex(p => p.id === editingProfileId.value);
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
                createdAt: new Date().toISOString()
            });
        }

        _saveProfiles();
        closeProfileModal();
        showToast('Şablon kaydedildi ✅', 'success');
    };

    const deleteProfile = (id) => {
        const profile = profiles.value.find(p => p.id === id);
        if (profile && profile.isBuiltin) {
            showToast('Varsayılan şablonlar silinemez', 'error');
            return;
        }
        profiles.value = profiles.value.filter(p => p.id !== id);
        _saveProfiles();
        showToast('Profil silindi', 'success');
    };

    const loadProfile = (profile) => {
        if (!currentUrl.value) {
            showToast('Önce bir site yükleyin', 'error');
            return;
        }
        pendingSelectors.value = profile.selectors.map(s => s.selector);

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
            setTimeout(() => {
                const frame = previewFrame.value;
                if (frame && frame.contentWindow) {
                    frame.contentWindow.postMessage({
                        type: 'sitebot-restore-selection',
                        selector: selector,
                        append: i > 0
                    }, '*');

                    activeTab.value = 'element';
                }
            }, delay + (i * 500));
        });
        showToast(`${selectors.length} selector uygulanıyor...`, 'success');
    };

    const openExportModal = () => {
        if (!hasSelection.value) {
            showToast('Önce bir element seçin', 'error');
            return;
        }
        const data = getAggregatedData();
        if (Object.keys(checkedTexts.value).length === 0) data.texts.forEach(t => checkedTexts.value[t] = true);
        if (Object.keys(checkedLinks.value).length === 0) data.links.forEach(l => checkedLinks.value[l] = true);
        if (Object.keys(checkedImages.value).length === 0) data.images.forEach(i => checkedImages.value[i.src] = true);
        exportModalOpen.value = true;
    };

    const closeExportModal = () => {
        exportModalOpen.value = false;
    };

    const toggleAllExport = (type) => {
        const data = getAggregatedData();
        if (type === 'text') {
            const allChecked = data.texts.every(t => checkedTexts.value[t]);
            data.texts.forEach(t => checkedTexts.value[t] = !allChecked);
        } else if (type === 'links') {
            const allChecked = data.links.every(l => checkedLinks.value[l]);
            data.links.forEach(l => checkedLinks.value[l] = !allChecked);
        } else if (type === 'images') {
            const allChecked = data.images.every(i => checkedImages.value[i.src]);
            data.images.forEach(i => checkedImages.value[i.src] = !allChecked);
        }
    };

    const generateFinalJson = () => {
        const formatted = selectedElements.value.map(el => {
            const result = {};
            exportSections.value.forEach(type => {
                if (type === 'text') {
                    if (el.texts && el.texts.length > 0) {
                        result.text = el.texts.filter(t => checkedTexts.value[t]);
                    } else {
                        const txt = el.text ? el.text.trim() : '';
                        result.text = (txt && checkedTexts.value[txt]) ? txt : '';
                    }
                } else if (type === 'links') {
                    result.links = (el.links || []).filter(l => checkedLinks.value[l]);
                } else if (type === 'images') {
                    result.images = (el.images || []).filter(img => checkedImages.value[img.src]);
                }
            });
            result.tagName = el.tagName;
            result.selector = el.selector;
            return result;
        });
        return JSON.stringify({
            url: currentUrl.value,
            timestamp: new Date().toISOString(),
            selection: formatted
        }, null, 2);
    };

    const copyExportJson = () => {
        navigator.clipboard.writeText(generateFinalJson()).then(() => {
            showToast('JSON kopyalandı! 📋', 'success');
            closeExportModal();
        });
    };

    const sendExportApi = async () => {
        const finalData = JSON.parse(generateFinalJson());
        console.log('API Gönderilecek Veri:', finalData);
        showToast('Veri console\'a yazıldı (Demo)', 'success');
    };

    const dragStart = (type) => {
        _draggedType.value = type;
    };
    const dragOver = (e) => {
        e.preventDefault();
    };
    const dropOn = (targetType) => {
        if (!_draggedType.value || _draggedType.value === targetType) return;
        const arr = [...exportSections.value];
        const fromIdx = arr.indexOf(_draggedType.value);
        const toIdx = arr.indexOf(targetType);
        arr.splice(fromIdx, 1);
        arr.splice(toIdx, 0, _draggedType.value);
        exportSections.value = arr;
        _draggedType.value = null;
    };
    const dragEnd = () => {
        _draggedType.value = null;
    };

    const showToast = (message, type = 'success') => {
        let severity = type;
        if (type === 'warning') severity = 'warn';
        toast.removeAllGroups();
        toast.add({ group: 'dialog-toast', severity, summary: message, life: 3000 });
    };

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text).then(() => showToast('Kopyalandı!', 'success'));
    };

    const copyCode = () => {
        navigator.clipboard.writeText(generatedCode.value).then(() => showToast('Kod kopyalandı!', 'success'));
    };

    const navigateToLink = (url) => {
        loadSite(url);
    };

    const webSiteImageModalClose = () => {
        visible.value = false;
    };

    watch(() => visible.value, (newVal) => {
        if (newVal) {
            nextTick(() => {
                urlInputRef.value?.focus();
            });
        }
    });

    onMounted(() => {
        init();
    });

    onBeforeUnmount(() => {
        window.removeEventListener('message', handleFrameMessage);

        if (_scanTimeout) clearTimeout(_scanTimeout);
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

        font-family: 'Inter', sans-serif;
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
        gap: 20px
    }

    .header-brand {
        display: flex;
        align-items: center;
        gap: 10px
    }

    .header-brand .logo {
        font-size: 28px;
        animation: pulse 2s infinite
    }

    @keyframes pulse {
        0%, 100% {
            transform: scale(1)
        }
        50% {
            transform: scale(1.1)
        }
    }

    .header-brand h1 {
        font-size: 22px;
        font-weight: 700;
        background: linear-gradient(135deg, var(--accent-primary), var(--accent-secondary));
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent
    }

    .header-url {
        flex: 1;
        max-width: 800px
    }

    .url-input-wrapper {
        display: flex;
        align-items: center;
        background: var(--bg-tertiary);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-lg);
        padding: 4px;
        transition: .25s
    }

    .url-input-wrapper:focus-within {
        border-color: var(--accent-primary);
        box-shadow: var(--shadow-glow)
    }

    .url-icon {
        padding: 0 12px;
        font-size: 18px;
        opacity: .6
    }

    .url-input-wrapper input {
        flex: 1;
        background: transparent;
        border: none;
        color: var(--text-primary);
        font-size: 14px;
        padding: 12px 0;
        outline: none
    }

    .url-input-wrapper input::placeholder {
        color: var(--text-muted)
    }

    .header-actions {
        display: flex;
        gap: 8px
    }

    .main-content {
        display: flex;
        height: calc(100vh - var(--header-height))
    }

    .preview-container {
        flex: 1;
        display: flex;
        flex-direction: column;
        background: var(--bg-secondary)
    }

    .preview-header {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 16px;
        background: var(--bg-tertiary);
        border-bottom: 1px solid var(--border-color)
    }

    .preview-status {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        color: var(--text-secondary)
    }

    .status-dot {
        width: 8px;
        height: 8px;
        background: var(--accent-secondary);
        border-radius: 50%;
        animation: statusPulse 2s infinite
    }

    @keyframes statusPulse {
        0%, 100% {
            opacity: 1
        }
        50% {
            opacity: .5
        }
    }

    .preview-status.loading .status-dot {
        background: var(--accent-warning)
    }

    .preview-status.error .status-dot {
        background: var(--accent-tertiary)
    }

    .preview-url {
        font-size: 12px;
        color: var(--text-muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap
    }

    .preview-wrapper {
        flex: 1;
        position: relative;
        overflow: hidden
    }

    .preview-placeholder {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--bg-primary)
    }

    .placeholder-content {
        text-align: center
    }

    .placeholder-icon {
        font-size: 64px;
        display: block;
        margin-bottom: 20px;
        opacity: .3
    }

    .placeholder-content h2 {
        font-size: 24px;
        font-weight: 600;
        margin-bottom: 10px;
        color: var(--text-secondary)
    }

    .placeholder-content p {
        color: var(--text-muted);
        font-size: 14px
    }

    #previewFrame {
        width: 100%;
        height: 100%;
        border: none;
        background: #fff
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
        overflow: hidden
    }

    .sidebar-tabs {
        display: flex;
        background: var(--bg-tertiary);
        padding: 8px;
        gap: 4px;
        border-bottom: 1px solid var(--border-color)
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
        transition: .15s
    }

    .tab-btn:hover {
        background: var(--bg-card);
        color: var(--text-primary)
    }

    .tab-btn.active {
        background: var(--accent-primary);
        color: #fff
    }

    .tab-content {
        display: none;
        flex: 1;
        overflow-y: auto;
        padding: 16px
    }

    .tab-content.active {
        display: block
    }

    .empty-state {
        text-align: center;
        padding: 40px 20px
    }

    .empty-icon {
        font-size: 48px;
        display: block;
        margin-bottom: 16px;
        opacity: .4
    }

    .empty-state p {
        color: var(--text-secondary);
        margin-bottom: 8px
    }

    .empty-state small {
        color: var(--text-muted);
        font-size: 12px
    }
    .mt-20{
        margin-top:20px !important;
    }
    .info-section {
        margin-bottom: 0px;
        padding-bottom: 20px;
    }

    .info-section:last-child {
        border-bottom: none
    }

    .info-section h3 {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-secondary);
        margin-bottom: 12px
    }

    .info-row {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        margin-bottom: 8px
    }

    .info-row label {
        min-width: 50px;
        color: var(--text-muted);
        font-size: 12px
    }

    .info-row code {
        flex: 1;
        font-family: 'Fira Code', monospace;
        font-size: 12px;
        color: var(--accent-primary);
        word-break: break-all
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
        margin-bottom: 8px
    }

    .selector-box code {
        flex: 1;
        font-family: 'Fira Code', monospace;
        font-size: 12px;
        color: var(--accent-secondary);
        word-break: break-all
    }

    .selector-box small {
        color: var(--text-muted);
        font-size: 10px;
        min-width: 45px
    }

    .content-preview {
        background: var(--bg-tertiary);
        padding: 12px;
        border-radius: var(--radius-sm);
        font-size: 13px;
        line-height: 1.5;
        max-height: 120px;
        overflow-y: auto;
        color: var(--text-secondary)
    }

    .links-list {
        list-style: none;
        max-height: 150px;
        overflow-y: auto
    }

    .links-list li {
        padding: 8px 0;
        border-bottom: 1px solid var(--border-color)
    }

    .links-list li:last-child {
        border-bottom: none
    }

    .links-list a {
        color: var(--accent-primary);
        text-decoration: none;
        font-size: 12px;
        word-break: break-all
    }

    .links-list a:hover {
        text-decoration: underline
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
        border-color: var(--accent-primary)
    }

    .attributes-list {
        display: flex;
        flex-wrap: wrap;
        gap: 6px
    }

    .attr-tag {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        background: var(--bg-tertiary);
        border-radius: var(--radius-sm);
        font-size: 11px
    }

    .attr-tag .attr-name {
        color: var(--accent-tertiary)
    }

    .attr-tag .attr-value {
        color: var(--accent-secondary);
        max-width: 100px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap
    }

    .code-tabs {
        display: flex;
        gap: 4px;
        margin-bottom: 12px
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
        transition: .15s
    }

    .code-tab-btn:hover {
        border-color: var(--accent-primary)
    }

    .code-tab-btn.active {
        background: var(--accent-primary);
        border-color: var(--accent-primary);
        color: #fff
    }

    .code-output {
        background: var(--bg-tertiary);
        border-radius: var(--radius-md);
        overflow: hidden;
        margin-bottom: 12px
    }

    .code-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px 12px;
        background: rgba(0, 0, 0, 0.04);
        border-bottom: 1px solid var(--border-color)
    }

    .code-header span {
        font-size: 11px;
        color: var(--text-muted);
        text-transform: uppercase
    }

    #codeOutput {
        padding: 12px;
        margin: 0;
        max-height: 300px;
        overflow: auto;
        font-family: 'Fira Code', monospace;
        font-size: 12px;
        line-height: 1.6;
        color: var(--text-secondary)
    }

    #codeOutput code {
        white-space: pre-wrap;
        word-break: break-all
    }

    .test-results {
        background: var(--bg-tertiary);
        border-radius: var(--radius-md);
        padding: 12px;
        margin-top: 12px
    }

    .test-results h4 {
        font-size: 13px;
        margin-bottom: 10px;
        color: var(--accent-secondary)
    }

    #testResultsContent {
        font-size: 12px;
        max-height: 200px;
        overflow-y: auto
    }

    .test-item {
        padding: 8px;
        background: var(--bg-card);
        border-radius: var(--radius-sm);
        margin-bottom: 8px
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
        margin-right: 8px
    }

    .export-form {
        display: flex;
        flex-direction: column;
        gap: 16px
    }

    .form-group {
        display: flex;
        flex-direction: column;
        gap: 6px
    }

    .form-group label {
        font-size: 12px;
        color: var(--text-secondary);
        font-weight: 500
    }

    .form-group input, .form-group select, .form-group textarea {
        padding: 10px 12px;
        background: var(--bg-tertiary);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-sm);
        color: var(--text-primary);
        font-size: 13px;
        outline: none;
        transition: .15s
    }

    .form-group input:focus, .form-group select:focus, .form-group textarea:focus {
        border-color: var(--accent-primary)
    }

    .form-group textarea {
        min-height: 80px;
        resize: vertical;
        font-family: 'Fira Code', monospace
    }

    .export-data-preview {
        padding: 12px;
        background: var(--bg-tertiary);
        border-radius: var(--radius-sm);
        font-family: 'Fira Code', monospace;
        font-size: 11px;
        max-height: 150px;
        overflow: auto;
        color: var(--accent-secondary);
        white-space: pre-wrap;
        word-break: break-all
    }

    .api-response {
        background: var(--bg-tertiary);
        border-radius: var(--radius-md);
        padding: 12px
    }

    .api-response h4 {
        font-size: 13px;
        margin-bottom: 10px
    }

    #apiResponseContent {
        font-family: 'Fira Code', monospace;
        font-size: 11px;
        max-height: 150px;
        overflow: auto;
        white-space: pre-wrap
    }

    .history-list {
        display: flex;
        flex-direction: column;
        gap: 8px
    }

    .history-item {
        background: var(--bg-tertiary);
        border-radius: var(--radius-sm);
        padding: 12px;
        cursor: pointer;
        transition: .15s;
        border: 1px solid var(--border-color)
    }

    .history-item:hover {
        border-color: var(--accent-primary)
    }

    .history-item-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 6px
    }

    .history-item-selector {
        font-family: 'Fira Code', monospace;
        font-size: 12px;
        color: var(--accent-secondary)
    }

    .history-item-delete {
        background: transparent;
        border: none;
        color: var(--accent-tertiary);
        cursor: pointer;
        padding: 4px;
        opacity: .6;
        transition: .15s
    }

    .history-item-delete:hover {
        opacity: 1
    }

    .history-item-url {
        font-size: 11px;
        color: var(--text-muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap
    }

    .history-item-time {
        font-size: 10px;
        color: var(--text-muted);
        margin-top: 4px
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
        transition: opacity .25s, visibility .25s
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
        animation: spin 1s linear infinite
    }

    @keyframes spin {
        to {
            transform: rotate(360deg)
        }
    }

    @media (max-width: 1200px) {
        .sidebar {
            width: 350px
        }
    }

    @media (max-width: 900px) {
        .main-content {
            flex-direction: column
        }

        .sidebar {
            width: 100%;
            height: 50%
        }

        .preview-container {
            height: 50%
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
