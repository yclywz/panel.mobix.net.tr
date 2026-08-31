<template>
  <Head title="Blog Editörü" />
<div class="blog-editor-wrapper">


  <!-- TOP BAR -->
  <nav id="top-bar">
    <div class="brand"><i class="bi bi-pencil-square"></i><span>Blog Editörü</span></div>
    <span class="topbar-meta" v-text="canvas.length + ' satır'"></span>
    <div class="ms-auto d-flex align-items-center gap-2">
      <button class="btn-ghost" :class="{ active: previewMode }" @click="previewMode = !previewMode">
        <i :class="previewMode ? 'bi bi-pencil' : 'bi bi-eye'"></i>
        <span v-text="previewMode ? 'Düzenle' : 'Önizle'"></span>
      </button>
      <button class="btn-outline-sec" @click="exportJSON()"><i class="bi bi-download"></i> JSON İndir</button>
      
      <!-- Laravel Form Submit Button Example -->
      <button class="btn-primary-ed" @click="submitToBackend()"><i class="bi bi-cloud-arrow-up"></i> Kaydet</button>
    </div>
  </nav>

  <!-- TOAST -->
  <div v-show="toastMsg"  
    style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:9999;
           background:#0f172a;color:#fff;padding:10px 18px;border-radius:8px;
           font-size:13px;font-weight:500;display:flex;align-items:center;gap:8px;box-shadow:0 4px 16px rgba(0,0,0,.2)">
    <i class="bi bi-info-circle"></i>
    <span v-text="toastMsg"></span>
  </div>

  <!-- MAIN -->
  <div id="editor-main">

    <!-- LEFT PANEL -->
    <aside id="widget-panel" v-show="!previewMode">
      <div class="panel-header"><i class="bi bi-grid-3x3-gap-fill"></i><span>Widget'lar</span></div>
      <div class="panel-search">
        <i class="bi bi-search"></i>
        <input type="text" placeholder="Widget ara..." v-model="searchQuery">
      </div>
      <div class="widget-list">
        <!-- Info note -->
        <div class="panel-info">
          <i class="bi bi-info-circle"></i>
          <strong>Row</strong> ekleyin, ardından içerik widget'larını Row kolonlarına sürükleyin.
        </div>

        <template v-for="cat in Object.keys(filteredCategories())" :key="cat">
          <div class="widget-category">
            <div class="category-label" v-text="cat"></div>
            <div class="widget-grid">
              <template v-for="w in filteredCategories()[cat]" :key="w.type">
                <div class="widget-item"
                  :class="{ 'row-widget': w.type === 'row' }"
                  draggable="true"
                  @dragstart="onPanelDragStart($event, w.type)"
                  @dragend="draggingType = null"
                  @click="w.type === 'row' ? addRowToCanvas() : showToast('Widget\'ı bir Row kolonuna sürükleyin')"
                  :style="`--widget-color: ${w.color}`"
                  :title="w.type === 'row' ? 'Yeni satır ekle' : w.label + ' → Row kolona sürükle'"
                >
                  <div class="widget-icon"><i :class="'bi ' + w.icon"></i></div>
                  <div class="widget-label" v-text="w.label"></div>
                </div>
              </template>
            </div>
          </div>
        </template>
      </div>
    </aside>

    <!-- CANVAS -->
    <main id="canvas-area"
      @dragover.prevent
      @drop.prevent="onCanvasDrop($event)"
      :class="{ 'drag-active-row': draggingType === 'row', 'preview-mode': previewMode }">

      <div id="canvas-header" v-show="!previewMode">
        <div class="canvas-title"><i class="bi bi-layout-text-window-reverse"></i><span>İçerik Alanı</span></div>
        <div style="font-size:12px;color:#94a3b8">Önce Row ekleyin, widget'ları kolonlara sürükleyin</div>
      </div>

      <!-- Empty state -->
      <div id="canvas-empty" v-show="canvas.length === 0">
        <div class="empty-icon"><i class="bi bi-layout-three-columns"></i></div>
        <h5>Henüz satır yok</h5>
        <p>İçerik eklemek için önce bir Row oluşturun</p>
        <div class="empty-quick-add">
          <button @click="addRowToCanvas()" class="btn btn-primary btn-sm">
            <i class="bi bi-plus-lg"></i> Row Ekle
          </button>
        </div>
      </div>

      <!-- Drop indicator for row drag -->
      <div id="canvas-drop-indicator" v-show="draggingType === 'row'" >
        <i class="bi bi-plus-circle-fill"></i>
        <span>Yeni Row buraya ekle</span>
      </div>

      <!-- ====================================== -->
      <!-- CANVAS: Only Row blocks at top level   -->
      <!-- ====================================== -->
      <div id="canvas-sortable">
        <template v-for="(row, rowIndex) in canvas" :key="row.id">
          <div class="canvas-block" :data-id="row.id">

            <!-- Row Toolbar -->
            <div class="block-toolbar" v-show="!previewMode">
              <div class="toolbar-left">
                <span class="drag-handle" title="Taşı"><i class="bi bi-grip-vertical"></i></span>
                <span class="block-type-badge" style="background:#ede9fe;color:#7c3aed">
                  <i class="bi bi-layout-three-columns"></i>
                  <span v-text="'Row — ' + row.data.cols + ' Kolon'"></span>
                </span>
                <!-- Template picker toggle -->
                <button class="tb-btn" style="font-size:11px;gap:3px;padding:3px 8px;width:auto"
                  :class="{ 'tb-edit': activeTemplateRow === row.id }"
                  @click="activeTemplateRow = activeTemplateRow === row.id ? null : row.id"
                  title="Hazır Şablon Seç">
                  <i class="bi bi-grid-3x2"></i> Şablon
                </button>
              </div>
              <div class="toolbar-right">
                <button class="tb-btn" @click="moveRow(rowIndex, rowIndex-1)" :disabled="rowIndex===0" title="Yukarı"><i class="bi bi-chevron-up"></i></button>
                <button class="tb-btn" @click="moveRow(rowIndex, rowIndex+1)" :disabled="rowIndex===canvas.length-1" title="Aşağı"><i class="bi bi-chevron-down"></i></button>
                <button class="tb-btn" @click="duplicateRow(row)" title="Kopyala"><i class="bi bi-copy"></i></button>
                <button class="tb-btn tb-edit" @click="openEdit(row)" title="Row Ayarları"><i class="bi bi-sliders"></i></button>
                <button class="tb-btn tb-delete" @click="removeRow(row.id)" title="Sil"><i class="bi bi-trash3"></i></button>
              </div>
            </div>

            <!-- Template Picker Strip -->
            <div class="template-strip" v-show="activeTemplateRow === row.id && !previewMode" >
              <span class="template-strip-label">Şablon seç:</span>
              <template v-for="tpl in rowTemplates" :key="tpl.label">
                <button class="tpl-btn" @click="applyTemplate(row.id, tpl)" :title="tpl.tip">
                  <div class="tpl-preview">
                    <template v-for="(w, wi) in tpl.widths" :key="wi">
                      <div class="tpl-col" :style="'flex:' + w"></div>
                    </template>
                  </div>
                  <span v-text="tpl.widths.join('+')"></span>
                </button>
              </template>
            </div>

            <!-- Row Columns -->
            <div class="row-columns">
              <template v-for="(col, colIdx) in row.data.children" :key="colIdx">
                <div class="row-col-zone"
                  :data-row-id="row.id"
                  :data-col-idx="colIdx"
                  :style="'flex:' + colFlex(row, colIdx)"
                  @dragover="onColDragOver($event)"
                  @dragleave="onColDragLeave($event)"
                  @drop.prevent="onColDrop($event, row.id, colIdx)"
                >
                  <div class="col-header" v-show="!previewMode">
                    <i class="bi bi-stop-fill" style="font-size:8px;opacity:.4"></i>
                    <span v-text="colLabel(row, colIdx)"></span>
                  </div>

                  <!-- Child blocks -->
                  <template v-for="(child, childIdx) in col" :key="child.id">
                    <div class="child-block"
                      draggable="true"
                      @dragstart="startChildDrag($event, row.id, colIdx, child.id)"
                      @dragend="endChildDrag($event)"
                      @dragover.prevent.stop="childBlockDragOver($event, $el)"
                      @dragleave.stop="childBlockDragLeave($el)"
                      @drop.prevent.stop="dropOnChild(row.id, colIdx, child.id)"
                    >
                      <!-- Child toolbar -->
                      <div class="child-toolbar" v-show="!previewMode">
                        <div class="d-flex align-items-center gap-1">
                          <span class="child-drag-handle" title="Sürükle" style="color:#94a3b8;cursor:grab;font-size:14px">
                            <i class="bi bi-grip-vertical"></i>
                          </span>
                          <span class="child-type-badge"
                            :style="`background:${getWidgetMeta(child.type).color}18;color:${getWidgetMeta(child.type).color}`">
                            <i :class="'bi ' + getWidgetMeta(child.type).icon"></i>
                            <span v-text="getWidgetMeta(child.type).label"></span>
                          </span>
                        </div>
                        <div class="d-flex align-items-center gap-0">
                          <button class="tb-btn" @click.stop="moveChildUp(row.id, colIdx, childIdx)" :disabled="childIdx===0" title="Yukarı" style="width:22px;height:22px;font-size:11px"><i class="bi bi-chevron-up"></i></button>
                          <button class="tb-btn" @click.stop="moveChildDown(row.id, colIdx, childIdx)" :disabled="childIdx===col.length-1" title="Aşağı" style="width:22px;height:22px;font-size:11px"><i class="bi bi-chevron-down"></i></button>
                          <button class="tb-btn tb-edit" @click.stop="openEdit(child, row.id, colIdx)" title="Düzenle" style="width:24px;height:24px;font-size:12px"><i class="bi bi-pencil"></i></button>
                          <button class="tb-btn tb-delete" @click.stop="removeChild(row.id, colIdx, child.id)" title="Sil" style="width:24px;height:24px;font-size:12px"><i class="bi bi-trash3"></i></button>
                        </div>
                      </div>
                      <!-- Child preview -->
                      <div class="child-preview" v-html="renderBlock(child)"></div>
                    </div>
                  </template>

                  <!-- Drop hint -->
                  <div class="col-drop-hint"
                    :class="{ 'drop-active': (draggingType && draggingType !== 'row') || draggingChild }"
                    v-show="col.length === 0 || draggingType || draggingChild">
                    <i class="bi bi-plus-circle"></i>
                    <span v-text="draggingChild ? 'Buraya taşı' : (draggingType && draggingType !== 'row') ? getWidgetMeta(draggingType).label + ' ekle' : 'Widget sürükle'"></span>
                  </div>
                </div>
              </template>
            </div>

          </div><!-- /canvas-block -->
        </template>
      </div><!-- /canvas-sortable -->

      <!-- Add Row button at bottom of canvas -->
      <div v-show="canvas.length > 0 && !previewMode" style="margin-top:12px">
        <button @click="addRowToCanvas()"
          style="width:100%;padding:10px;border:1.5px dashed #cbd5e1;border-radius:8px;
                 background:none;color:#94a3b8;font-size:13px;cursor:pointer;
                 display:flex;align-items:center;justify-content:center;gap:7px;transition:.18s"
          onmouseover="this.style.borderColor='#3b82f6';this.style.color='#3b82f6';this.style.background='#eff6ff'"
          onmouseout="this.style.borderColor='#cbd5e1';this.style.color='#94a3b8';this.style.background='none'">
          <i class="bi bi-plus-circle"></i> Yeni Row Ekle
        </button>
      </div>

    </main>
  </div><!-- /editor-main -->

  <!-- ======================================================== -->
  <!-- EDIT MODAL                                               -->
  <!-- ======================================================== -->
  <div id="modal-overlay" v-show="editingBlock"  @click.self="cancelEdit()">
    <div id="edit-modal" v-show="editingBlock">
      <div class="modal-hdr">
        <div class="d-flex align-items-center gap-2" v-show="editingBlock">
          <i :class="'bi ' + getWidgetMeta(editingBlock?.type).icon"
             :style="`color:${getWidgetMeta(editingBlock?.type).color}`"></i>
          <span class="fw-semibold" v-text="getWidgetMeta(editingBlock?.type).label + ' Düzenle'"></span>
        </div>
        <button class="modal-close" @click="cancelEdit()"><i class="bi bi-x-lg"></i></button>
      </div>

      <div class="modal-bdy">

        <!-- ROW settings -->
        <template v-if="editingBlock?.type === 'row'">
          <div class="edit-form">
            <div class="form-group">
              <label>Kolon Sayısı</label>
              <div class="col-selector">
                <template v-for="n in [1,2,3,4]" :key="n">
                  <button type="button" @click="editForm.cols = n" :class="{ active: editForm.cols == n }" class="col-btn">
                    <div><template v-for="i in n" :key="i"><div class="col-slot"></div></template></div>
                    <span v-text="n + ' Kolon'"></span>
                  </button>
                </template>
              </div>
            </div>
            <div class="form-group">
              <label>Kolon Boşluğu</label>
              <select v-model="editForm.gap" class="form-select form-select-sm">
                <option value="g-0">Yok</option><option value="g-2">Küçük</option>
                <option value="g-3">Orta</option><option value="g-4">Büyük</option>
              </select>
            </div>
          </div>
        </template>

        <!-- TEXT -->
        <template v-if="editingBlock?.type === 'text'">
          <div class="edit-form">
            <div class="form-group">
              <label>Etiket</label>
              <select v-model="editForm.tag" class="form-select form-select-sm">
                <option value="h1">H1 – Büyük Başlık</option><option value="h2">H2 – Başlık</option>
                <option value="h3">H3 – Alt Başlık</option><option value="h4">H4 – Küçük Başlık</option>
                <option value="p">Paragraf</option><option value="lead">Öne Çıkan Metin</option>
              </select>
            </div>
            <div class="form-group">
              <label>İçerik</label>
              <textarea v-model="editForm.content" rows="3" class="form-control form-control-sm"></textarea>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Hizalama</label>
                <select v-model="editForm.align" class="form-select form-select-sm">
                  <option value="left">Sol</option><option value="center">Orta</option>
                  <option value="right">Sağ</option><option value="justify">Kaplı</option>
                </select>
              </div>
              <div class="form-group">
                <label>Renk</label>
                <input type="color" v-model="editForm.color" class="form-control form-control-sm form-control-color">
              </div>
            </div>
          </div>
        </template>

        <!-- RICHTEXT -->
        <template v-if="editingBlock?.type === 'richtext'">
          <div class="edit-form">
            <div class="form-group">
              <label>İçerik</label>
              <div class="richtext-toolbar">
                <button type="button" @click="execCmd('bold')"                class="rt-btn"><i class="bi bi-type-bold"></i></button>
                <button type="button" @click="execCmd('italic')"              class="rt-btn"><i class="bi bi-type-italic"></i></button>
                <button type="button" @click="execCmd('underline')"           class="rt-btn"><i class="bi bi-type-underline"></i></button>
                <span class="rt-sep"></span>
                <button type="button" @click="execCmd('insertUnorderedList')" class="rt-btn"><i class="bi bi-list-ul"></i></button>
                <button type="button" @click="execCmd('insertOrderedList')"   class="rt-btn"><i class="bi bi-list-ol"></i></button>
                <span class="rt-sep"></span>
                <button type="button" @click="execCmd('justifyLeft')"         class="rt-btn"><i class="bi bi-text-left"></i></button>
                <button type="button" @click="execCmd('justifyCenter')"       class="rt-btn"><i class="bi bi-text-center"></i></button>
                <button type="button" @click="execCmd('justifyRight')"        class="rt-btn"><i class="bi bi-text-right"></i></button>
              </div>
              <div class="richtext-editor" id="richtext-editable" contenteditable="true"
                @input="editForm.content = $event.target.innerHTML"></div>
            </div>
          </div>
        </template>

        <!-- IMAGE -->
        <template v-if="editingBlock?.type === 'image'">
          <div class="edit-form">
            <div class="form-group"><label>Resim URL</label>
              <div class="d-flex gap-2">
                <input type="url" v-model="editForm.src" class="form-control form-control-sm" placeholder="https://..." style="flex:1">
                <button type="button" @click.prevent.stop="openFileManager('src')" class="btn btn-outline-secondary btn-sm" title="Görsel Seç">
                  <i class="bi bi-folder2-open"></i> Gözat
                </button>
              </div>
            </div>
            <div class="form-group"><label>Alt Metin</label>
              <input type="text" v-model="editForm.alt" class="form-control form-control-sm"></div>
            <div class="form-row">
              <div class="form-group"><label>Genişlik (%)</label>
                <input type="number" v-model="editForm.width" min="10" max="100" step="5" class="form-control form-control-sm"></div>
              <div class="form-group"><label>Link URL</label>
                <input type="url" v-model="editForm.link" class="form-control form-control-sm" placeholder="https://..."></div>
            </div>
            <div class="form-group"><label>Açıklama</label>
              <input type="text" v-model="editForm.caption" class="form-control form-control-sm"></div>
            <div class="image-preview-box" v-show="editForm.src">
              <img :src="editForm.src" :alt="editForm.alt" class="img-fluid">
            </div>
          </div>
        </template>

        <!-- HERO -->
        <template v-if="editingBlock?.type === 'hero'">
          <div class="edit-form">
            <div class="form-group"><label>Başlık</label>
              <input type="text" v-model="editForm.title" class="form-control form-control-sm"></div>
            <div class="form-group"><label>Alt Başlık</label>
              <textarea v-model="editForm.subtitle" rows="2" class="form-control form-control-sm"></textarea></div>
            <div class="form-row">
              <div class="form-group"><label>Arka Plan Rengi</label>
                <input type="color" v-model="editForm.bg" class="form-control form-control-color form-control-sm"></div>
              <div class="form-group"><label>Metin Rengi</label>
                <input type="color" v-model="editForm.textColor" class="form-control form-control-color form-control-sm"></div>
            </div>
            <div class="form-group"><label>Arka Plan Resim URL</label>
              <input type="url" v-model="editForm.bgImage" class="form-control form-control-sm" placeholder="https://..."></div>
            <div class="form-row">
              <div class="form-group"><label>CTA Metni</label>
                <input type="text" v-model="editForm.ctaText" class="form-control form-control-sm"></div>
              <div class="form-group"><label>CTA Stili</label>
                <select v-model="editForm.ctaStyle" class="form-select form-select-sm">
                  <option value="primary">Primary</option><option value="outline-light">Outline Light</option>
                  <option value="light">Light</option><option value="dark">Dark</option>
                </select></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label>CTA Link</label>
                <input type="url" v-model="editForm.ctaLink" class="form-control form-control-sm"></div>
              <div class="form-group"><label>Hizalama</label>
                <select v-model="editForm.align" class="form-select form-select-sm">
                  <option value="center">Orta</option><option value="left">Sol</option><option value="right">Sağ</option>
                </select></div>
            </div>
            <div class="form-check">
              <input type="checkbox" v-model="editForm.overlay" class="form-check-input" id="heroOverlay">
              <label class="form-check-label" for="heroOverlay">Karanlık katman</label>
            </div>
          </div>
        </template>

        <!-- BUTTON -->
        <template v-if="editingBlock?.type === 'button'">
          <div class="edit-form">
            <div class="form-group"><label>Metin</label>
              <input type="text" v-model="editForm.text" class="form-control form-control-sm"></div>
            <div class="form-group"><label>Link URL</label>
              <input type="url" v-model="editForm.link" class="form-control form-control-sm"></div>
            <div class="form-row">
              <div class="form-group"><label>Stil</label>
                <select v-model="editForm.style" class="form-select form-select-sm">
                  <option value="primary">Primary</option><option value="secondary">Secondary</option>
                  <option value="success">Success</option><option value="danger">Danger</option>
                  <option value="outline-primary">Outline Primary</option>
                  <option value="outline-secondary">Outline Secondary</option>
                  <option value="dark">Dark</option><option value="light">Light</option>
                </select></div>
              <div class="form-group"><label>Boyut</label>
                <select v-model="editForm.size" class="form-select form-select-sm">
                  <option value="sm">Küçük</option><option value="md">Orta</option><option value="lg">Büyük</option>
                </select></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label>Hizalama</label>
                <select v-model="editForm.align" class="form-select form-select-sm">
                  <option value="left">Sol</option><option value="center">Orta</option><option value="right">Sağ</option>
                </select></div>
              <div class="form-group"><label>İkon (bi-...)</label>
                <input type="text" v-model="editForm.icon" class="form-control form-control-sm" placeholder="bi-arrow-right"></div>
            </div>
            <div class="form-check">
              <input type="checkbox" v-model="editForm.newTab" class="form-check-input" id="btnNewTab">
              <label class="form-check-label" for="btnNewTab">Yeni sekmede aç</label>
            </div>
          </div>
        </template>

        <!-- DIVIDER -->
        <template v-if="editingBlock?.type === 'divider'">
          <div class="edit-form">
            <div class="form-group"><label>Stil</label>
              <select v-model="editForm.style" class="form-select form-select-sm">
                <option value="solid">Düz</option><option value="dashed">Kesik</option>
                <option value="dotted">Noktalı</option><option value="double">Çift</option>
              </select></div>
            <div class="form-row">
              <div class="form-group"><label>Renk</label>
                <input type="color" v-model="editForm.color" class="form-control form-control-color form-control-sm"></div>
              <div class="form-group"><label>Boşluk</label>
                <select v-model="editForm.margin" class="form-select form-select-sm">
                  <option value="1">1</option><option value="2">2</option><option value="3">3</option>
                  <option value="4">4</option><option value="5">5</option>
                </select></div>
            </div>
          </div>
        </template>

        <!-- VIDEO -->
        <template v-if="editingBlock?.type === 'video'">
          <div class="edit-form">
            <div class="form-group"><label>Video URL (YouTube / Vimeo)</label>
              <input type="url" v-model="editForm.url" class="form-control form-control-sm" placeholder="https://youtube.com/watch?v=..."></div>
            <div class="form-group"><label>En/Boy Oranı</label>
              <select v-model="editForm.ratio" class="form-select form-select-sm">
                <option value="16x9">16:9</option><option value="4x3">4:3</option><option value="1x1">1:1 – Kare</option>
              </select></div>
            <div class="d-flex gap-4">
              <div class="form-check">
                <input type="checkbox" v-model="editForm.controls" class="form-check-input" id="vControls">
                <label class="form-check-label" for="vControls">Kontroller</label>
              </div>
              <div class="form-check">
                <input type="checkbox" v-model="editForm.autoplay" class="form-check-input" id="vAutoplay">
                <label class="form-check-label" for="vAutoplay">Otomatik oynat</label>
              </div>
            </div>
          </div>
        </template>

        <!-- QUOTE -->
        <template v-if="editingBlock?.type === 'quote'">
          <div class="edit-form">
            <div class="form-group"><label>Alıntı Metni</label>
              <textarea v-model="editForm.text" rows="3" class="form-control form-control-sm"></textarea></div>
            <div class="form-group"><label>Kaynak / Yazar</label>
              <input type="text" v-model="editForm.author" class="form-control form-control-sm"></div>
            <div class="form-group"><label>Stil</label>
              <select v-model="editForm.style" class="form-select form-select-sm">
                <option value="bordered">Sol Kenarlıklı</option><option value="card">Kart</option><option value="minimal">Minimal</option>
              </select></div>
          </div>
        </template>

        <!-- HTML -->
        <template v-if="editingBlock?.type === 'html'">
          <div class="edit-form">
            <div class="form-group"><label>Ham HTML</label>
              <textarea v-model="editForm.content" rows="8" class="form-control form-control-sm"
                style="font-family:monospace;font-size:12px"></textarea></div>
            <div style="font-size:11px;color:#f59e0b;display:flex;align-items:center;gap:5px">
              <i class="bi bi-exclamation-triangle"></i> Ham HTML güvenlik açığı oluşturabilir.
            </div>
          </div>
        </template>

        <!-- CARD -->
        <template v-if="editingBlock?.type === 'card'">
          <div class="edit-form">
            <div class="form-group"><label>Resim URL</label>
              <input type="url" v-model="editForm.image" class="form-control form-control-sm" placeholder="https://..."></div>
            <div class="form-group"><label>Başlık</label>
              <input type="text" v-model="editForm.title" class="form-control form-control-sm"></div>
            <div class="form-group"><label>Metin</label>
              <textarea v-model="editForm.text" rows="2" class="form-control form-control-sm"></textarea></div>
            <div class="form-row">
              <div class="form-group"><label>Düğme Metni</label>
                <input type="text" v-model="editForm.btnText" class="form-control form-control-sm"></div>
              <div class="form-group"><label>Düğme Stili</label>
                <select v-model="editForm.btnStyle" class="form-select form-select-sm">
                  <option value="primary">Primary</option>
                  <option value="outline-primary">Outline Primary</option>
                  <option value="secondary">Secondary</option>
                </select></div>
            </div>
            <div class="form-group"><label>Link URL</label>
              <input type="url" v-model="editForm.link" class="form-control form-control-sm"></div>
          </div>
        </template>

        <!-- BLOG -->
        <template v-if="editingBlock?.type === 'blog'">
          <div class="edit-form">
            <div class="form-group"><label>Blog Başlığı</label>
              <input type="text" v-model="editForm.title" class="form-control form-control-sm"></div>
            <div class="form-group"><label>Özet</label>
              <textarea v-model="editForm.excerpt" rows="2" class="form-control form-control-sm"></textarea></div>
            <div class="form-row">
              <div class="form-group"><label>Etiket</label>
                <input type="text" v-model="editForm.tag" class="form-control form-control-sm"></div>
              <div class="form-group"><label>Tarih</label>
                <input type="date" v-model="editForm.date" class="form-control form-control-sm"></div>
            </div>
            <div class="form-group"><label>Kapak Resim URL</label>
              <input type="url" v-model="editForm.image" class="form-control form-control-sm" placeholder="https://..."></div>
            <div class="form-group"><label>Bağlantı URL</label>
              <input type="url" v-model="editForm.url" class="form-control form-control-sm"></div>
          </div>
        </template>

        <!-- GALLERY -->
        <template v-if="editingBlock?.type === 'gallery'">
          <div class="edit-form">
            <div class="form-row">
              <div class="form-group"><label>Görünüm</label>
                <select v-model="editForm.style" class="form-select form-select-sm">
                  <option value="carousel">Slider (Carousel)</option>
                  <option value="grid">Grid</option>
                </select></div>
              <div class="form-group" style="justify-content:flex-end">
                <div class="form-check mt-auto">
                  <input type="checkbox" v-model="editForm.showCaptions" class="form-check-input" id="galCap">
                  <label class="form-check-label" for="galCap">Açıklamalar</label>
                </div>
              </div>
            </div>
            <div class="form-group"><label>Resimler</label>
              <div style="display:flex;flex-direction:column;gap:8px">
                <template v-for="(img, i) in editForm.images" :key="i">
                  <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:6px">
                    <div style="display:flex;align-items:center;justify-content:space-between">
                      <span style="font-size:11px;font-weight:700;color:#94a3b8" v-text="'Resim ' + (i+1)"></span>
                      <button type="button" @click="removeEditItem('images', i)" class="tb-btn tb-delete" style="width:22px;height:22px;font-size:11px" v-show="editForm.images.length > 1"><i class="bi bi-trash3"></i></button>
                    </div>
                    <div class="d-flex gap-2">
                      <input type="url" v-model="img.src" class="form-control form-control-sm" placeholder="Resim URL" style="flex:1">
                      <button type="button" @click.prevent.stop="openFileManager('images', i)" class="btn btn-outline-secondary btn-sm">
                        <i class="bi bi-folder2-open"></i> Gözat
                      </button>
                    </div>
                    <div class="form-row" style="gap:6px">
                      <input type="text" v-model="img.alt" class="form-control form-control-sm" placeholder="Alt metin">
                      <input type="text" v-model="img.caption" class="form-control form-control-sm" placeholder="Açıklama (isteğe bağlı)">
                    </div>
                    <img v-show="img.src" :src="img.src" style="width:100%;height:80px;object-fit:cover;border-radius:4px">
                  </div>
                </template>
                <button type="button" @click="addEditItem('images', {src:'',alt:'',caption:''})"
                  style="padding:8px;border:1.5px dashed #cbd5e1;border-radius:6px;background:none;color:#64748b;font-size:12px;cursor:pointer;width:100%">
                  <i class="bi bi-plus-circle"></i> Resim Ekle
                </button>
              </div>
            </div>
          </div>
        </template>

        <!-- ICONBOX -->
        <template v-if="editingBlock?.type === 'iconbox'">
          <div class="edit-form">
            <div class="form-group"><label>İkon (bi-...)</label>
              <input type="text" v-model="editForm.icon" class="form-control form-control-sm" placeholder="bi-star-fill">
              <div v-show="editForm.icon" style="margin-top:6px;font-size:2em;" :style="'color:'+editForm.iconColor"><i :class="'bi '+editForm.icon"></i></div>
            </div>
            <div class="form-group"><label>Başlık</label>
              <input type="text" v-model="editForm.title" class="form-control form-control-sm"></div>
            <div class="form-group"><label>Açıklama</label>
              <textarea v-model="editForm.text" rows="2" class="form-control form-control-sm"></textarea></div>
            <div class="form-row">
              <div class="form-group"><label>İkon Rengi</label>
                <input type="color" v-model="editForm.iconColor" class="form-control form-control-color form-control-sm"></div>
              <div class="form-group"><label>Arka Plan Rengi</label>
                <input type="color" v-model="editForm.bg" class="form-control form-control-color form-control-sm"></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label>İkon Boyutu (em)</label>
                <input type="number" v-model="editForm.iconSize" min="1" max="6" step="0.5" class="form-control form-control-sm"></div>
              <div class="form-group"><label>Hizalama</label>
                <select v-model="editForm.align" class="form-select form-select-sm">
                  <option value="left">Sol</option><option value="center">Orta</option><option value="right">Sağ</option>
                </select></div>
            </div>
          </div>
        </template>

        <!-- ACCORDION -->
        <template v-if="editingBlock?.type === 'accordion'">
          <div class="edit-form">
            <div class="form-row">
              <div class="form-group"><label>Stil</label>
                <select v-model="editForm.style" class="form-select form-select-sm">
                  <option value="default">Varsayılan</option>
                  <option value="flush">Kenarsız (Flush)</option>
                </select></div>
              <div class="form-group" style="justify-content:flex-end">
                <div class="form-check mt-auto">
                  <input type="checkbox" v-model="editForm.openFirst" class="form-check-input" id="accOpen">
                  <label class="form-check-label" for="accOpen">İlki açık</label>
                </div>
              </div>
            </div>
            <div class="form-group"><label>Sorular ve Cevaplar</label>
              <div style="display:flex;flex-direction:column;gap:8px">
                <template v-for="(item, i) in editForm.items" :key="i">
                  <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:6px">
                    <div style="display:flex;align-items:center;justify-content:space-between">
                      <span style="font-size:11px;font-weight:700;color:#94a3b8" v-text="'#' + (i+1)"></span>
                      <button type="button" @click="removeEditItem('items', i)" class="tb-btn tb-delete" style="width:22px;height:22px;font-size:11px" v-show="editForm.items.length > 1"><i class="bi bi-trash3"></i></button>
                    </div>
                    <input type="text" v-model="item.question" class="form-control form-control-sm" placeholder="Soru...">
                    <textarea v-model="item.answer" rows="2" class="form-control form-control-sm" placeholder="Cevap..."></textarea>
                  </div>
                </template>
                <button type="button" @click="addEditItem('items', {question:'Yeni Soru',answer:'Cevap metni...'})"
                  style="padding:8px;border:1.5px dashed #cbd5e1;border-radius:6px;background:none;color:#64748b;font-size:12px;cursor:pointer;width:100%">
                  <i class="bi bi-plus-circle"></i> Soru Ekle
                </button>
              </div>
            </div>
          </div>
        </template>

        <!-- TABS -->
        <template v-if="editingBlock?.type === 'tabs'">
          <div class="edit-form">
            <div class="form-group"><label>Stil</label>
              <select v-model="editForm.style" class="form-select form-select-sm">
                <option value="tabs">Sekmeler</option>
                <option value="pills">Hap (Pills)</option>
              </select></div>
            <div class="form-group"><label>Sekmeler</label>
              <div style="display:flex;flex-direction:column;gap:8px">
                <template v-for="(tab, i) in editForm.tabs" :key="i">
                  <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:6px">
                    <div style="display:flex;align-items:center;gap:8px">
                      <input type="text" v-model="tab.label" class="form-control form-control-sm" placeholder="Sekme adı" style="flex:1">
                      <button type="button" @click="removeEditItem('tabs', i)" class="tb-btn tb-delete" style="width:22px;height:22px;font-size:11px" v-show="editForm.tabs.length > 1"><i class="bi bi-trash3"></i></button>
                    </div>
                    <textarea v-model="tab.content" rows="3" class="form-control form-control-sm" placeholder="Sekme içeriği (HTML destekler)..."></textarea>
                  </div>
                </template>
                <button type="button" @click="addEditItem('tabs', {label:'Yeni Sekme',content:'İçerik...'})"
                  style="padding:8px;border:1.5px dashed #cbd5e1;border-radius:6px;background:none;color:#64748b;font-size:12px;cursor:pointer;width:100%">
                  <i class="bi bi-plus-circle"></i> Sekme Ekle
                </button>
              </div>
            </div>
          </div>
        </template>

        <!-- EMBED -->
        <template v-if="editingBlock?.type === 'embed'">
          <div class="edit-form">
            <div class="form-group">
              <label>Embed Kodu</label>
              <textarea v-model="editForm.code" rows="8" class="form-control form-control-sm"
                style="font-family:monospace;font-size:12px"
                placeholder="&lt;blockquote class=&quot;twitter-tweet&quot;&gt;...&lt;/blockquote&gt;&#10;&lt;script src=&quot;...&quot;&gt;&lt;/script&gt;"></textarea>
            </div>
            <div style="font-size:11px;color:#64748b;line-height:1.6">
              <i class="bi bi-info-circle"></i>
              Twitter, Instagram, TikTok, YouTube veya herhangi bir embed kodunu yapıştırın.
            </div>
          </div>
        </template>

      </div><!-- /modal-bdy -->

      <div class="modal-ftr">
        <button class="btn-ghost" @click="cancelEdit()">İptal</button>
        <button class="btn-primary-ed" @click="saveEdit()"><i class="bi bi-check-lg"></i> Kaydet</button>
      </div>
    </div>
  </div>

  <!-- ======================================================== -->
  <!-- FILE MANAGER MODAL                                       -->
  <!-- ======================================================== -->
  <div id="fm-modal-overlay" v-show="fmOpen" style="display:none" @click.self="fmOpen = false">
    <div id="fm-modal" v-show="fmOpen">
      
      <div class="fm-hdr">
        <div class="d-flex align-items-center gap-2">
          <i class="bi bi-images" style="color:var(--accent)"></i>
          <span class="fw-semibold">Görsel Seçici</span>
        </div>
        <button class="modal-close" @click="fmOpen = false"><i class="bi bi-x-lg"></i></button>
      </div>

      <div class="fm-bdy">
        <div class="fm-tabs">
          <button class="fm-tab" :class="{active: fmTab === 'library'}" @click="fmTab = 'library'">Medya Kütüphanesi</button>
          <button class="fm-tab" :class="{active: fmTab === 'url'}" @click="fmTab = 'url'">URL'den Ekle</button>
        </div>

        <div v-show="fmTab === 'library'">
          <!-- Upload Zone -->
          <label class="fm-upload-zone" @dragover.prevent="$el.classList.add('drag-over')" @dragleave="$el.classList.remove('drag-over')" @drop.prevent="$el.classList.remove('drag-over'); handleFmDrop($event)">
            <input type="file" multiple accept="image/*" style="display:none" @change="handleFmUpload($event)">
            <i class="bi bi-cloud-arrow-up"></i>
            <div style="font-weight:600;color:var(--text-main);margin-bottom:4px">Görsel Yüklemek İçin Tıklayın</div>
            <div style="font-size:12px;color:var(--text-muted)">veya dosyaları buraya sürükleyin</div>
          </label>

          <!-- Grid -->
          <div class="fm-grid" v-show="fmImages.length > 0">
            <template v-for="(img, idx) in fmImages" :key="idx">
              <div class="fm-item" :class="{selected: fmSelected === img.url}" @click="fmSelectImage(img.url)" @dblclick="fmConfirm()">
                <img :src="img.url" :alt="img.name">
                <button class="fm-item-del" @click.stop="fmRemoveImage(idx)" title="Sil"><i class="bi bi-trash3"></i></button>
              </div>
            </template>
          </div>
          <div v-show="fmImages.length === 0" style="text-align:center;padding:40px 20px;color:var(--text-muted)">
            <i class="bi bi-image" style="font-size:36px;opacity:0.5"></i>
            <p style="margin-top:10px;font-size:14px">Henüz hiç görsel yüklenmemiş.</p>
          </div>
        </div>

        <div v-show="fmTab === 'url'">
          <div class="form-group" style="margin-top:20px">
            <label>Bağlantı Adresi (URL)</label>
            <input type="url" v-model="fmUrlInput" class="form-control" placeholder="https://..." @keydown.enter="fmConfirm()">
          </div>
          <div class="image-preview-box" v-show="fmUrlInput" style="margin-top:20px">
            <img :src="fmUrlInput" class="img-fluid" @error="$el.style.display='none'" @load="$el.style.display='block'">
          </div>
        </div>
      </div>

      <div class="fm-ftr">
        <button class="btn-ghost" @click="fmOpen = false">İptal</button>
        <button class="btn-primary-ed" @click="fmConfirm()" :disabled="fmTab === 'library' ? !fmSelected : !fmUrlInput.trim()">
          <i class="bi bi-check2"></i> Seçimi Onayla
        </button>
      </div>

    </div>
  </div>

  

  
  
  

</div>
</template>


<script setup>
import { ref, onMounted, nextTick } from 'vue';
import { Head, router } from '@inertiajs/vue3';
import AdminLayout from '../Pages/AdminLayout.vue';
import Sortable from 'sortablejs';

defineOptions({
  name: 'BlogEditor',
  layout: AdminLayout,
});

const canvas = ref([]);
const nextId = ref(1);
const editingBlock = ref(null);
const editingMeta = ref(null);
const editForm = ref({});
const draggingType = ref(null);
const draggingChild = ref(null);
const searchQuery = ref('');
const previewMode = ref(false);
const toastMsg = ref('');
const toastTimer = ref(null);
const activeTemplateRow = ref(null);
const fmOpen = ref(false);
const fmField = ref(null);
const fmArrayIdx = ref(null);
const fmSelected = ref(null);
const fmTab = ref('library');
const fmUrlInput = ref('');
const fmImages = ref([]);
const FM_KEY = 'blog_fm_images';

const rowTemplates = [
  { label: '12',        widths: [12],         tip: '1 Kolon (tam genişlik)' },
  { label: '6+6',       widths: [6, 6],        tip: '2 Eşit Kolon' },
  { label: '4+4+4',     widths: [4, 4, 4],     tip: '3 Eşit Kolon' },
  { label: '3+3+3+3',   widths: [3, 3, 3, 3],  tip: '4 Eşit Kolon' },
  { label: '8+4',       widths: [8, 4],         tip: 'Geniş + Dar' },
  { label: '4+8',       widths: [4, 8],         tip: 'Dar + Geniş' },
  { label: '9+3',       widths: [9, 3],         tip: 'Ana + Kenar' },
  { label: '3+9',       widths: [3, 9],         tip: 'Kenar + Ana' },
  { label: '3+6+3',     widths: [3, 6, 3],      tip: 'Kenar-Ana-Kenar' },
  { label: '6+3+3',     widths: [6, 3, 3],      tip: '6+3+3' },
  { label: '3+3+6',     widths: [3, 3, 6],      tip: '3+3+6' },
];

const widgetTypes = [
  { type: 'row',      label: 'Row / Grid',  icon: 'bi-layout-three-columns', cat: 'Düzen',      color: '#818cf8' },
  { type: 'divider',  label: 'Ayırıcı',      icon: 'bi-dash-lg',              cat: 'İçerik',     color: '#94a3b8' },
  { type: 'text',     label: 'Metin',        icon: 'bi-type',                 cat: 'İçerik',     color: '#10b981' },
  { type: 'richtext', label: 'Zengin Metin', icon: 'bi-file-richtext',        cat: 'İçerik',     color: '#34d399' },
  { type: 'quote',    label: 'Alıntı',       icon: 'bi-quote',                cat: 'İçerik',     color: '#f59e0b' },
  { type: 'html',     label: 'Ham HTML',     icon: 'bi-code-slash',           cat: 'İçerik',     color: '#6366f1' },
  { type: 'image',    label: 'Resim',        icon: 'bi-image',                cat: 'Medya',      color: '#f59e0b' },
  { type: 'video',    label: 'Video',        icon: 'bi-play-circle',          cat: 'Medya',      color: '#ef4444' },
  { type: 'hero',     label: 'Hero / Banner',icon: 'bi-badge-hd-fill',        cat: 'Bölümler',   color: '#8b5cf6' },
  { type: 'button',   label: 'Düğme / CTA',  icon: 'bi-cursor-fill',          cat: 'Bileşenler', color: '#ec4899' },
  { type: 'card',     label: 'Kart',         icon: 'bi-card-text',            cat: 'Bileşenler', color: '#06b6d4' },
  { type: 'blog',     label: 'Bağlı Blog',   icon: 'bi-link-45deg',           cat: 'Bileşenler', color: '#3b82f6' },
  { type: 'gallery',   label: 'Galeri',        icon: 'bi-images',               cat: 'Medya',      color: '#f59e0b' },
  { type: 'iconbox',   label: 'İkon Kutu',     icon: 'bi-star-fill',            cat: 'Bileşenler', color: '#8b5cf6' },
  { type: 'accordion', label: 'Akordeon / SSS',icon: 'bi-chevron-bar-down',     cat: 'Bileşenler', color: '#10b981' },
  { type: 'tabs',      label: 'Sekmeler',      icon: 'bi-folder2-open',         cat: 'Bileşenler', color: '#0ea5e9' },
  { type: 'embed',     label: 'Embed',         icon: 'bi-code-square',          cat: 'Bileşenler', color: '#64748b' },
];

const filteredCategories = () => {
  const cats = {};
  const q = searchQuery.value.toLowerCase();
  widgetTypes.forEach(w => {
    if (!q || w.label.toLowerCase().includes(q) || w.cat.toLowerCase().includes(q)) {
      if (!cats[w.cat]) cats[w.cat] = [];
      cats[w.cat].push(w);
    }
  });
  return cats;
};

const defaultData = (type) => {
  const d = {
    row:      { cols: 2, colWidths: [6, 6], gap: 'g-3', children: [[], []] },
    text:     { tag: 'h2', content: 'Başlığınızı buraya yazın', align: 'left', color: '' },
    richtext: { content: '<p>İçeriğinizi buraya yazın...</p>' },
    image:    { src: '', alt: 'Resim', width: '100', link: '', caption: '' },
    blog:     { title: 'Blog Yazısı', excerpt: 'Blog yazısının kısa özeti...', image: '', url: '#', date: '', tag: 'Genel' },
    hero:     { title: 'Hero Başlığı', subtitle: 'Etkileyici bir alt başlık', bg: '#1e293b', bgImage: '', ctaText: 'Keşfet', ctaLink: '#', ctaStyle: 'primary', overlay: true, textColor: '#ffffff', align: 'center' },
    button:   { text: 'Tıklayın', link: '#', style: 'primary', size: 'md', align: 'left', icon: '', newTab: false },
    divider:  { style: 'solid', color: '#e2e8f0', margin: '3' },
    video:    { url: '', autoplay: false, controls: true, ratio: '16x9' },
    quote:    { text: 'Alıntı metnini buraya yazınız.', author: 'Yazar Adı', style: 'bordered' },
    html:     { content: '<p>HTML içerik buraya gelir.</p>' },
    card:     { image: '', title: 'Kart Başlığı', text: 'Kart açıklama metni.', link: '#', btnText: 'Devamını Oku', btnStyle: 'outline-primary' },
    gallery:   { images: [{src:'',alt:'',caption:''}], style: 'carousel', showCaptions: true },
    iconbox:   { icon: 'bi-star-fill', title: 'İkon Başlığı', text: 'Açıklama metni buraya gelir.', align: 'center', iconColor: '#3b82f6', iconSize: '2.5', bg: '' },
    accordion: { items: [{question:'Soru 1',answer:'Cevap 1 metni buraya.'},{question:'Soru 2',answer:'Cevap 2 metni buraya.'}], style: 'default', openFirst: true },
    tabs:      { tabs: [{label:'Sekme 1',content:'İçerik 1'},{label:'Sekme 2',content:'İçerik 2'}], style: 'tabs' },
    embed:     { code: '', label: 'Embed' },
  };
  return JSON.parse(JSON.stringify(d[type] || {}));
};

const createBlock = (type) => {
  return { id: nextId.value++, type, data: defaultData(type) };
};

// ── ROW level ────────────────────────────────────────────────
const addRowToCanvas = (template = null) => {
  const block = createBlock('row');
  if (template) {
    block.data.colWidths = [...template.widths];
    block.data.cols = template.widths.length;
    block.data.children = template.widths.map(() => []);
  }
  canvas.value.push(block);
  nextTick(() => initCanvasSortable());
};

const applyTemplate = (rowId, template) => {
  const row = canvas.value.find(r => r.id === rowId);
  if (!row) return;
  const flat = row.data.children.flat();
  row.data.colWidths = [...template.widths];
  row.data.cols = template.widths.length;
  row.data.children = template.widths.map((_, i) => i === 0 ? flat : []);
  activeTemplateRow.value = null;
};

const removeRow = (rowId) => {
  if (confirm('Bu satırı ve içindeki tüm blokları silmek istediğinizden emin misiniz?')) {
    canvas.value = canvas.value.filter(r => r.id !== rowId);
  }
};

const duplicateRow = (row) => {
  const nr = JSON.parse(JSON.stringify(row));
  nr.id = nextId.value++;
  nr.data.children = nr.data.children.map(col => col.map(b => ({ ...b, id: nextId.value++ })));
  const idx = canvas.value.findIndex(r => r.id === row.id);
  canvas.value.splice(idx + 1, 0, nr);
  nextTick(() => initCanvasSortable());
};

const moveRow = (from, to) => {
  if (to < 0 || to >= canvas.value.length) return;
  const [item] = canvas.value.splice(from, 1);
  canvas.value.splice(to, 0, item);
};

// ── CHILD BLOCK – native DnD (no SortableJS) ─────────────────
// Start dragging an existing child block
const startChildDrag = (evt, rowId, colIdx, childId) => {
  draggingChild.value = { rowId, colIdx, childId };
  evt.dataTransfer.effectAllowed = 'move';
  evt.dataTransfer.setData('child-id', String(childId));
  evt.currentTarget.style.opacity = '0.35';
  evt.stopPropagation();
};

const endChildDrag = (evt) => {
  evt.currentTarget.style.opacity = '';
  draggingChild.value = null;
  _clearInsertIndicators();
};

// Dragging over a child block (show insert-before indicator)
const childBlockDragOver = (evt, childEl) => {
  if (!draggingChild.value) return;
  evt.preventDefault();
  evt.stopPropagation();
  _clearInsertIndicators();
  childEl.classList.add('insert-before');
};

const childBlockDragLeave = (childEl) => {
  childEl.classList.remove('insert-before');
};

// Drop on a child block → insert before it
const dropOnChild = (rowId, colIdx, beforeChildId) => {
  _clearInsertIndicators();
  if (!draggingChild.value) return;
  const { rowId: fromRowId, colIdx: fromColIdx, childId } = draggingChild.value;
  if (childId === beforeChildId) { draggingChild.value = null; return; }

  const fromRow = canvas.value.find(r => r.id === fromRowId);
  const toRow   = canvas.value.find(r => r.id === rowId);
  if (!fromRow || !toRow) return;

  const fromCol = fromRow.data.children[fromColIdx];
  const bi = fromCol.findIndex(b => b.id === childId);
  if (bi === -1) return;
  const [moved] = fromCol.splice(bi, 1);

  const toCol = toRow.data.children[colIdx];
  let insertAt = toCol.findIndex(b => b.id === beforeChildId);
  if (insertAt === -1) insertAt = toCol.length;
  toCol.splice(insertAt, 0, moved);
  draggingChild.value = null;
};

// Drop on empty column area → append
const onColDrop = (evt, rowId, colIdx) => {
  evt.preventDefault();
  _clearInsertIndicators();
  evt.currentTarget.classList.remove('drag-over');

  if (draggingChild.value) {
    // Moving an existing child
    const { rowId: fromRowId, colIdx: fromColIdx, childId } = draggingChild.value;
    const fromRow = canvas.value.find(r => r.id === fromRowId);
    const toRow   = canvas.value.find(r => r.id === rowId);
    if (!fromRow || !toRow) { draggingChild.value = null; return; }

    const fromCol = fromRow.data.children[fromColIdx];
    const bi = fromCol.findIndex(b => b.id === childId);
    if (bi === -1) { draggingChild.value = null; return; }
    const [moved] = fromCol.splice(bi, 1);
    toRow.data.children[colIdx].push(moved);
    draggingChild.value = null;
  } else {
    // Dropping a new widget from panel
    const type = evt.dataTransfer.getData('widget-type');
    if (!type || type === 'row') return;
    const row = canvas.value.find(r => r.id === rowId);
    if (!row) return;
    row.data.children[colIdx].push(createBlock(type));
    draggingType.value = null;
  }
};

const removeChild = (rowId, colIdx, childId) => {
  const row = canvas.value.find(r => r.id === rowId);
  if (!row) return;
  row.data.children[colIdx] = row.data.children[colIdx].filter(b => b.id !== childId);
};

const moveChildUp = (rowId, colIdx, childIdx) => {
  const col = canvas.value.find(r => r.id === rowId)?.data.children[colIdx];
  if (!col || childIdx === 0) return;
  [col[childIdx], col[childIdx - 1]] = [col[childIdx - 1], col[childIdx]];
};

const moveChildDown = (rowId, colIdx, childIdx) => {
  const col = canvas.value.find(r => r.id === rowId)?.data.children[colIdx];
  if (!col || childIdx === col.length - 1) return;
  [col[childIdx], col[childIdx + 1]] = [col[childIdx + 1], col[childIdx]];
};

// ── EDIT ARRAY HELPERS (gallery images, accordion items, tabs) ─
const addEditItem = (field, template) => {
  if (!Array.isArray(editForm.value[field])) editForm.value[field] = [];
  editForm.value[field].push(JSON.parse(JSON.stringify(template)));
};
const removeEditItem = (field, idx) => {
  editForm.value[field].splice(idx, 1);
};

// ── FILE MANAGER ──────────────────────────────────────────────
const openFileManager = (field, arrayIdx = null) => {
  fmField.value = field;
  fmArrayIdx.value = arrayIdx;
  fmSelected.value = null;
  fmTab.value = 'library';
  fmUrlInput.value = '';
  fmImages.value = JSON.parse(localStorage.getItem(FM_KEY) || '[]');
  fmOpen.value = true;
};

const fmConfirm = () => {
  let url = fmTab.value === 'url' ? fmUrlInput.value.trim() : fmSelected.value;
  if (!url) return;

  if (fmField.value === 'images' && fmArrayIdx.value !== null) {
    editForm.value.images[fmArrayIdx.value].src = url;
  } else {
    editForm.value[fmField.value] = url;
  }
  fmOpen.value = false;
};

const fmSelectImage = (url) => {
  fmSelected.value = url;
};

const fmRemoveImage = (idx) => {
  if (confirm('Görseli kütüphaneden silmek istediğinize emin misiniz?')) {
    fmImages.value.splice(idx, 1);
    localStorage.setItem(FM_KEY, JSON.stringify(fmImages.value));
  }
};

const handleFmUpload = (evt) => {
  const files = Array.from(evt.target.files).filter(f => f.type.startsWith('image/'));
  _readFmFiles(files);
  evt.target.value = '';
};

const handleFmDrop = (evt) => {
  const files = Array.from(evt.dataTransfer.files).filter(f => f.type.startsWith('image/'));
  _readFmFiles(files);
};

const _readFmFiles = (files) => {
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const stored = JSON.parse(localStorage.getItem(FM_KEY) || '[]');
      const exists = stored.some(i => i.name === file.name && i.size === file.size);
      if (!exists) {
        stored.unshift({
          url: e.target.result,
          name: file.name,
          size: file.size,
          date: new Date().toLocaleDateString('tr')
        });
        localStorage.setItem(FM_KEY, JSON.stringify(stored.slice(0, 50))); // Keep last 50
      }
      fmImages.value = JSON.parse(localStorage.getItem(FM_KEY) || '[]');
      fmSelected.value = e.target.result;
    };
    reader.readAsDataURL(file);
  });
};

const _clearInsertIndicators = () => {
  document.querySelectorAll('.insert-before').forEach(el => el.classList.remove('insert-before'));
};

// ── EDIT MODAL ────────────────────────────────────────────────
const openEdit = (block, rowId = null, colIdx = null) => {
  editingBlock.value = block;
  editingMeta.value = { rowId, colIdx };
  editForm.value = JSON.parse(JSON.stringify(block.data));
  if (block.type === 'row' && !editForm.value.colWidths) {
    editForm.value.colWidths = Array(parseInt(editForm.value.cols)).fill(Math.floor(12 / editForm.value.cols));
  }
  nextTick(() => {
    if (block.type === 'richtext') {
      const el = document.getElementById('richtext-editable');
      if (el) el.innerHTML = editForm.value.content;
    }
  });
};

const saveEdit = () => {
  if (!editingBlock.value) return;
  if (editingBlock.value.type === 'richtext') {
    const el = document.getElementById('richtext-editable');
    if (el) editForm.value.content = el.innerHTML;
  }
  if (editingBlock.value.type === 'row') {
    const cols = parseInt(editForm.value.cols);
    while (editForm.value.children.length < cols) editForm.value.children.push([]);
    editForm.value.children = editForm.value.children.slice(0, cols);
    while ((editForm.value.colWidths || []).length < cols) editForm.value.colWidths.push(Math.floor(12 / cols));
    editForm.value.colWidths = (editForm.value.colWidths || []).slice(0, cols);
  }
  Object.assign(editingBlock.value.data, editForm.value);
  editingBlock.value = null;
  editForm.value = {};
};

const cancelEdit = () => { editingBlock.value = null; editForm.value = {}; };

const execCmd = (cmd) => {
  document.execCommand(cmd, false, null);
  const el = document.getElementById('richtext-editable');
  if (el) editForm.value.content = el.innerHTML;
};

// ── PANEL DRAG ────────────────────────────────────────────────
const onPanelDragStart = (evt, type) => {
  draggingType.value = type;
  evt.dataTransfer.effectAllowed = 'copy';
  evt.dataTransfer.setData('widget-type', type);
};

const onCanvasDrop = (evt) => {
  const type = evt.dataTransfer.getData('widget-type');
  if (!type) return;
  if (type === 'row') {
    addRowToCanvas();
  } else {
    showToast('Widget\'ı bir Row kolonuna sürükleyin');
  }
  draggingType.value = null;
};

const onColDragOver = (evt) => {
  evt.preventDefault();
  const isChildMove = !!draggingChild.value;
  const isWidgetDrop = draggingType.value && draggingType.value !== 'row';
  if (isChildMove || isWidgetDrop) {
    evt.currentTarget.classList.add('drag-over');
  }
};

const onColDragLeave = (evt) => {
  evt.currentTarget.classList.remove('drag-over');
};

// ── HELPERS ───────────────────────────────────────────────────
const submitToBackend = () => {
  showToast('Kaydediliyor...');
  
  router.post('/blog/save', {
    blog_content_json: JSON.stringify(canvas.value) 
  }, {
    onSuccess: () => {
      showToast('✅ Başarıyla kaydedildi!');
    },
    onError: (errors) => {
      console.error('Kayıt hatası:', errors);
      showToast('❌ Kayıt sırasında bir hata oluştu.');
    }
  });
};

const exportJSON = () => {
  const blob = new Blob([JSON.stringify(canvas.value, null, 2)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'blog-content.json' });
  a.click();
};

const showToast = (msg) => {
  toastMsg.value = msg;
  if (toastTimer.value) clearTimeout(toastTimer.value);
  toastTimer.value = setTimeout(() => { toastMsg.value = ''; }, 3000);
};

const getWidgetMeta = (type) => {
  return widgetTypes.find(w => w.type === type) || { label: type, icon: 'bi-box', color: '#666' };
};

const colLabel = (row, colIdx) => {
  const w = row.data.colWidths?.[colIdx];
  return w ? `col-${w}` : `Kolon ${colIdx + 1}`;
};

const colFlex = (row, colIdx) => {
  return row.data.colWidths?.[colIdx] || (12 / row.data.cols);
};

const getEmbedUrl = (url) => {
  if (!url) return '';
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return url;
};

// ── RENDER ────────────────────────────────────────────────────
const renderBlock = (block) => {
  const d = block.data;
  const esc = s => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  switch (block.type) {
    case 'text': {
      const tag = d.tag === 'lead' ? 'p' : (d.tag || 'h2');
      const cls = d.tag === 'lead' ? ' class="lead"' : '';
      return `<${tag}${cls} style="text-align:${d.align||'left'};${d.color?'color:'+d.color+';':''}margin:0">${esc(d.content)}</${tag}>`;
    }
    case 'richtext':
      return `<div style="line-height:1.7;font-size:14px">${d.content || ''}</div>`;
    case 'image': {
      if (!d.src) return `<div class="img-placeholder"><i class="bi bi-image" style="font-size:20px"></i><span>Resim URL giriniz</span></div>`;
      const img = `<img src="${esc(d.src)}" alt="${esc(d.alt)}" style="width:${d.width||100}%;border-radius:4px;display:block" class="img-fluid">`;
      const cap = d.caption ? `<small style="display:block;text-align:center;color:#64748b;margin-top:5px">${esc(d.caption)}</small>` : '';
      return (d.link ? `<a href="${esc(d.link)}">${img}</a>` : img) + cap;
    }
    case 'hero': {
      const bgStyle = d.bgImage
        ? `background:linear-gradient(rgba(0,0,0,${d.overlay?.45:0}),rgba(0,0,0,${d.overlay?.45:0})),url('${esc(d.bgImage)}') center/cover`
        : `background:${d.bg || '#1e293b'}`;
      return `<div style="${bgStyle};color:${d.textColor||'#fff'};text-align:${d.align||'center'};padding:32px 20px;border-radius:4px">
        <h2 style="margin:0 0 8px;font-size:1.4em;font-weight:700">${esc(d.title)}</h2>
        <p style="margin:0 0 14px;opacity:.85;font-size:14px">${esc(d.subtitle)}</p>
        <a href="${esc(d.ctaLink)}" class="btn btn-${d.ctaStyle||'primary'} btn-sm">${esc(d.ctaText)}</a></div>`;
    }
    case 'button': {
      const sizeMap = { sm:'btn-sm', md:'', lg:'btn-lg' };
      const alignMap = { left:'text-start', center:'text-center', right:'text-end' };
      const icon = d.icon ? `<i class="bi ${esc(d.icon)} me-1"></i>` : '';
      return `<div class="${alignMap[d.align]||'text-start'}"><a href="${esc(d.link)}" class="btn btn-${d.style||'primary'} ${sizeMap[d.size]||''}"${d.newTab?' target="_blank"':''}>${icon}${esc(d.text)}</a></div>`;
    }
    case 'divider':
      return `<hr style="border:none;border-top:2px ${d.style||'solid'} ${d.color||'#e2e8f0'};margin:${(parseInt(d.margin)||3)*4}px 0">`;
    case 'video': {
      const url = getEmbedUrl(d.url);
      if (!url) return `<div class="video-placeholder"><i class="bi bi-play-circle" style="font-size:20px"></i><span>Video URL giriniz</span></div>`;
      return `<div class="ratio ratio-${d.ratio||'16x9'}"><iframe src="${url}?${d.autoplay?'autoplay=1&':''}${d.controls!==false?'controls=1':'controls=0'}" allowfullscreen></iframe></div>`;
    }
    case 'quote': {
      const cls = d.style==='card'?'quote-card':d.style==='minimal'?'':'quote-bordered';
      const auth = d.author ? `<footer style="margin-top:6px;font-size:12px;opacity:.65;font-style:normal">— ${esc(d.author)}</footer>` : '';
      return `<blockquote class="${cls}" style="margin:0;font-style:italic;font-size:14px">"${esc(d.text)}"${auth}</blockquote>`;
    }
    case 'html':
      return `<div><span class="html-badge"><i class="bi bi-code-slash"></i>HTML</span><div style="font-size:13px">${d.content||''}</div></div>`;
    case 'card':
      return `<div class="card-preview">
        ${d.image?`<img src="${esc(d.image)}" alt="${esc(d.title)}">`:`<div style="height:90px;background:#f1f5f9;display:flex;align-items:center;justify-content:center;color:#94a3b8"><i class="bi bi-image" style="font-size:22px"></i></div>`}
        <div class="card-preview-body">
          <div style="font-weight:600;font-size:13px;margin-bottom:4px">${esc(d.title)}</div>
          <div style="font-size:12px;color:#64748b;margin-bottom:8px">${esc(d.text)}</div>
          <a href="${esc(d.link)}" class="btn btn-${d.btnStyle||'outline-primary'} btn-sm" style="font-size:11px">${esc(d.btnText)}</a>
        </div></div>`;
    case 'blog':
      return `<div class="blog-card-preview">
        <div class="blog-img-ph">${d.image?`<img src="${esc(d.image)}" style="width:100%;height:100%;object-fit:cover">`:'<i class="bi bi-newspaper"></i>'}</div>
        <div class="blog-info">
          <div class="blog-tag">${esc(d.tag||'Genel')}</div>
          <div class="blog-title">${esc(d.title)}</div>
          <div style="font-size:11px;color:#64748b">${esc(d.excerpt)}</div>
        </div></div>`;
    case 'gallery': {
      const imgs = (d.images||[]).filter(i => i.src);
      if (!imgs.length) return `<div class="img-placeholder"><i class="bi bi-images" style="font-size:22px"></i><span>Galeri resmi ekleyiniz</span></div>`;
      if (d.style === 'grid') {
        const grid = imgs.map(i => `<div style="flex:1;min-width:100px"><img src="${esc(i.src)}" alt="${esc(i.alt)}" style="width:100%;height:110px;object-fit:cover;border-radius:4px"></div>`).join('');
        return `<div style="display:flex;gap:6px;flex-wrap:wrap">${grid}</div>`;
      }
      const first = imgs[0];
      return `<div style="position:relative;border-radius:4px;overflow:hidden">
        <img src="${esc(first.src)}" alt="${esc(first.alt)}" style="width:100%;max-height:200px;object-fit:cover">
        ${imgs.length>1?`<div style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,.5);color:#fff;padding:2px 8px;border-radius:99px;font-size:11px">1 / ${imgs.length}</div>`:''}
        ${first.caption&&d.showCaptions?`<div style="padding:6px 10px;font-size:12px;text-align:center;color:#64748b">${esc(first.caption)}</div>`:''}
      </div>`;
    }
    case 'iconbox': {
      const bgS = d.bg ? `background:${d.bg};padding:20px;border-radius:6px;` : '';
      return `<div style="${bgS}text-align:${d.align||'center'}">
        <div style="font-size:${d.iconSize||'2.5'}em;color:${d.iconColor||'#3b82f6'};margin-bottom:10px"><i class="bi ${esc(d.icon)}"></i></div>
        <h4 style="font-size:1.1em;font-weight:700;margin:0 0 6px">${esc(d.title)}</h4>
        <p style="margin:0;font-size:13px;color:#64748b;line-height:1.6">${esc(d.text)}</p>
      </div>`;
    }
    case 'accordion': {
      const items = (d.items||[]).map((item, i) => {
        const open = i === 0 && d.openFirst;
        const rTop = i===0 ? '6px 6px 0 0' : '0';
        const rBot = i===(d.items.length-1) ? '0 0 6px 6px' : '0';
        return `<div style="border:1px solid #e2e8f0;border-radius:${rTop} ${rBot};margin-top:${i?'-1px':'0'}">
          <div style="padding:11px 14px;font-weight:600;font-size:13px;display:flex;justify-content:space-between;background:${open?'#f8fafc':'#fff'}">
            <span>${esc(item.question)}</span><i class="bi bi-chevron-${open?'up':'down'}" style="font-size:11px;color:#94a3b8"></i>
          </div>
          ${open?`<div style="padding:10px 14px;font-size:13px;color:#64748b;border-top:1px solid #e2e8f0">${esc(item.answer)}</div>`:''}
        </div>`;
      }).join('');
      return `<div>${items}</div>`;
    }
    case 'tabs': {
      const ttabs = d.tabs||[];
      const isPills = d.style === 'pills';
      const navStyle = isPills ? 'display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap' : 'display:flex;border-bottom:2px solid #e2e8f0;margin-bottom:12px;gap:0;overflow-x:auto';
      const btns = ttabs.map((t,i) => {
        const a = i===0;
        const s = isPills
          ? `padding:5px 14px;border-radius:99px;font-size:13px;font-weight:500;background:${a?'#3b82f6':'#f1f5f9'};color:${a?'#fff':'#64748b'};border:none;cursor:pointer`
          : `padding:8px 16px;font-size:13px;font-weight:500;border:none;background:none;color:${a?'#3b82f6':'#64748b'};border-bottom:${a?'2px solid #3b82f6':'2px solid transparent'};margin-bottom:-2px;cursor:pointer;white-space:nowrap`;
        return `<button style="${s}">${esc(t.label)}</button>`;
      }).join('');
      return `<div><div style="${navStyle}">${btns}</div><div style="font-size:13px;color:#374151;line-height:1.7">${ttabs[0]?.content||''}</div></div>`;
    }
    case 'embed':
      if (!d.code) return `<div class="video-placeholder"><i class="bi bi-code-square" style="font-size:20px"></i><span>Embed kodu giriniz</span></div>`;
      return d.code;
    default:
      return `<div style="color:#94a3b8;font-size:12px">[${block.type}]</div>`;
  }
};

// ── SORTABLE (rows only) ──────────────────────────────────────
const initCanvasSortable = () => {
  const el = document.getElementById('canvas-sortable');
  if (!el) return;
  if (el._sortable) { el._sortable.destroy(); el._sortable = null; }
  el._sortable = Sortable.create(el, {
    animation: 200,
    handle: '.drag-handle',
    ghostClass: 'sortable-ghost',
    chosenClass: 'sortable-chosen',
    dragClass: 'sortable-drag',
    onEnd: (evt) => {
      if (evt.oldIndex !== evt.newIndex) {
        const [item] = canvas.value.splice(evt.oldIndex, 1);
        canvas.value.splice(evt.newIndex, 0, item);
        nextTick(() => initCanvasSortable());
      }
    }
  });
};

const init = (initialData = null) => {
  if (initialData && Array.isArray(initialData)) {
    canvas.value = initialData;
    // update nextId based on existing blocks to avoid collisions
    let maxId = 0;
    canvas.value.forEach(r => {
      if (r.id > maxId) maxId = r.id;
      r.data.children.forEach(col => col.forEach(c => { if(c.id > maxId) maxId = c.id; }));
    });
    nextId.value = maxId + 1;
  }
  nextTick(() => initCanvasSortable());
};

onMounted(() => {
  init();
});
</script>



<style scoped>
/* ===== BASE ===== */
*, *::before, *::after { box-sizing: border-box; }
:root {
  --bg: #f1f5f9;
  --panel: #ffffff;
  --card: #f8fafc;
  --border: #e2e8f0;
  --border-hover: #cbd5e1;
  --text: #0f172a;
  --text-muted: #64748b;
  --text-dim: #94a3b8;
  --accent: #3b82f6;
  --accent-hover: #2563eb;
  --danger: #ef4444;
  --success: #22c55e;
  --warning: #f59e0b;
  --radius: 8px;
  --radius-sm: 5px;
  --shadow: 0 4px 24px rgba(0,0,0,.08);
  --shadow-md: 0 8px 32px rgba(0,0,0,.12);
  --transition: .18s cubic-bezier(.4,0,.2,1);
  --top-bar-h: 52px;
  --panel-w: 252px;
}
body {
  margin: 0; padding: 0;
  background: var(--bg);
  color: var(--text);
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 14px;
  height: 100vh;
  overflow: hidden;
}
[x-cloak] { display: none !important; }

/* ===== SCROLLBAR ===== */
::-webkit-scrollbar { width: 5px; height: 5px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--border-hover); border-radius: 99px; }
::-webkit-scrollbar-thumb:hover { background: #94a3b8; }

/* ===== TOP BAR ===== */
#top-bar {
  height: var(--top-bar-h);
  background: var(--panel);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  padding: 0 16px;
  gap: 12px;
  position: fixed;
  top: 0; left: 0; right: 0;
  z-index: 100;
  box-shadow: 0 1px 4px rgba(0,0,0,.06);
}
#top-bar .brand { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 15px; color: var(--text); }
#top-bar .brand i { color: var(--accent); font-size: 18px; }
#top-bar .topbar-meta { color: var(--text-muted); font-size: 12px; background: var(--bg); padding: 2px 8px; border-radius: 99px; }
.btn-ghost {
  background: transparent; border: 1px solid transparent;
  color: var(--text-muted); padding: 5px 10px; border-radius: var(--radius-sm);
  cursor: pointer; transition: var(--transition); font-size: 13px;
  display: inline-flex; align-items: center; gap: 5px;
}
.btn-ghost:hover { background: var(--bg); border-color: var(--border); color: var(--text); }
.btn-ghost.active { background: #eff6ff; border-color: #bfdbfe; color: var(--accent); }
.btn-outline-sec {
  background: transparent; border: 1px solid var(--border);
  color: var(--text-muted); padding: 5px 12px; border-radius: var(--radius-sm);
  cursor: pointer; transition: var(--transition); font-size: 13px;
  display: inline-flex; align-items: center; gap: 5px;
}
.btn-outline-sec:hover { border-color: var(--border-hover); color: var(--text); background: var(--bg); }
.btn-primary-ed {
  background: var(--accent); border: none;
  color: #fff; padding: 6px 14px; border-radius: var(--radius-sm);
  cursor: pointer; transition: var(--transition); font-size: 13px; font-weight: 500;
  display: inline-flex; align-items: center; gap: 5px;
}
.btn-primary-ed:hover { background: var(--accent-hover); }

/* ===== LAYOUT ===== */
#editor-main {
  display: flex;
  height: calc(100vh - var(--top-bar-h));
  margin-top: var(--top-bar-h);
  overflow: hidden;
}

/* ===== LEFT PANEL ===== */
#widget-panel {
  width: var(--panel-w);
  min-width: var(--panel-w);
  background: var(--panel);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.panel-header {
  display: flex; align-items: center; gap: 8px;
  padding: 14px 14px 10px;
  font-weight: 700; font-size: 12px; letter-spacing: .04em; text-transform: uppercase;
  color: var(--text-dim);
  border-bottom: 1px solid var(--border);
}
.panel-search {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
}
.panel-search i { color: var(--text-dim); font-size: 13px; flex-shrink: 0; }
.panel-search input {
  background: none; border: none; outline: none;
  color: var(--text); font-size: 13px; width: 100%;
}
.panel-search input::placeholder { color: var(--text-dim); }
.widget-list { flex: 1; overflow-y: auto; padding: 8px 0; }
.widget-category { margin-bottom: 4px; }
.category-label {
  font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase;
  color: var(--text-dim); padding: 8px 14px 4px;
}
/* Row widget gets full width, others get 2-col grid */
.widget-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; padding: 0 10px; }
.widget-item {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 10px 8px 8px;
  cursor: grab;
  transition: var(--transition);
  display: flex; flex-direction: column; align-items: center; gap: 5px;
  user-select: none;
  position: relative;
  overflow: hidden;
}
.widget-item::before {
  content: ''; position: absolute; top: 0; left: 0; right: 0; height: 2px;
  background: var(--widget-color, #666); opacity: 0; transition: var(--transition);
}
.widget-item:hover {
  border-color: var(--widget-color, #999);
  background: white;
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(0,0,0,.07);
}
.widget-item:hover::before { opacity: 1; }
.widget-item:active { cursor: grabbing; transform: scale(.96); box-shadow: none; }
.widget-item.row-widget { grid-column: 1 / -1; flex-direction: row; padding: 10px 12px; }
.widget-icon {
  width: 32px; height: 32px;
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--widget-color, #666) 12%, transparent);
  display: flex; align-items: center; justify-content: center;
  font-size: 15px; color: var(--widget-color, #888);
}
.widget-label { font-size: 11px; text-align: center; color: var(--text-muted); font-weight: 500; line-height: 1.3; }
.widget-item.row-widget .widget-label { font-size: 12px; font-weight: 600; color: var(--text); }

/* Panel info note */
.panel-info {
  margin: 8px 10px;
  padding: 8px 10px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: var(--radius-sm);
  font-size: 11px;
  color: #1d4ed8;
  line-height: 1.5;
}
.panel-info i { margin-right: 4px; }

/* ===== CANVAS ===== */
#canvas-area {
  flex: 1;
  overflow-y: auto;
  background: var(--bg);
  padding: 20px;
  display: flex;
  flex-direction: column;
  position: relative;
}
#canvas-area.drag-active-row { background: #eff6ff; }
#canvas-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 16px; padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.canvas-title { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-muted); font-weight: 600; }
#canvas-empty {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 12px; text-align: center; color: var(--text-muted);
  padding: 60px 20px;
}
.empty-icon { font-size: 56px; opacity: .15; color: var(--accent); }
#canvas-empty h5 { color: var(--text); margin: 0; font-size: 16px; font-weight: 600; }
#canvas-empty p { margin: 0; font-size: 13px; }
.empty-quick-add { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin-top: 4px; }

#canvas-drop-indicator {
  border: 2px dashed var(--accent);
  border-radius: var(--radius);
  padding: 20px;
  text-align: center; color: var(--accent);
  display: flex; align-items: center; justify-content: center; gap: 10px;
  font-size: 14px; font-weight: 500;
  margin-bottom: 12px;
  background: #eff6ff;
  animation: pulse-border .8s ease-in-out infinite alternate;
}
@keyframes pulse-border { from { border-color: var(--accent); } to { border-color: #bfdbfe; } }

/* ===== ROW BLOCK ===== */
#canvas-sortable { display: flex; flex-direction: column; gap: 12px; min-height: 60px; }
.canvas-block {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  transition: border-color var(--transition), box-shadow var(--transition);
  box-shadow: var(--shadow);
}
.canvas-block:hover { border-color: var(--border-hover); box-shadow: var(--shadow-md); }

.block-toolbar {
  display: flex; align-items: center; justify-content: space-between;
  padding: 6px 10px;
  background: var(--bg);
  border-bottom: 1px solid var(--border);
  gap: 8px;
}
.toolbar-left { display: flex; align-items: center; gap: 6px; }
.toolbar-right { display: flex; align-items: center; gap: 2px; }
.drag-handle { color: var(--text-dim); cursor: grab; font-size: 16px; padding: 2px 0; transition: color var(--transition); }
.drag-handle:hover { color: var(--text-muted); }
.block-type-badge {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 99px;
}
.tb-btn {
  background: none; border: none; color: var(--text-dim); width: 28px; height: 28px;
  border-radius: var(--radius-sm); cursor: pointer; transition: var(--transition);
  display: flex; align-items: center; justify-content: center; font-size: 13px;
}
.tb-btn:hover { background: var(--border); color: var(--text); }
.tb-btn:disabled { opacity: .25; cursor: not-allowed; }
.tb-btn.tb-edit:hover { background: #eff6ff; color: var(--accent); }
.tb-btn.tb-delete:hover { background: #fef2f2; color: var(--danger); }

/* ===== ROW COLUMNS ===== */
.row-columns {
  display: flex;
  gap: 0;
  padding: 10px;
}
.row-col-zone {
  flex: 1;
  min-height: 80px;
  border: 1.5px dashed var(--border);
  border-radius: var(--radius-sm);
  margin: 0 5px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: var(--transition);
  position: relative;
}
.row-col-zone:first-child { margin-left: 0; }
.row-col-zone:last-child { margin-right: 0; }
.row-col-zone.drag-over {
  border-color: var(--accent);
  background: #eff6ff;
}
.col-header {
  font-size: 10px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase;
  color: var(--text-dim); padding: 0 4px 4px; display: flex; align-items: center; gap: 5px;
}
.col-drop-hint {
  border: 1.5px dashed #bfdbfe;
  border-radius: var(--radius-sm);
  padding: 12px;
  text-align: center;
  font-size: 12px; color: #93c5fd;
  flex: 1; display: flex; align-items: center; justify-content: center;
  gap: 6px;
  transition: var(--transition);
}
.col-drop-hint.drop-active {
  background: #eff6ff;
  border-color: var(--accent);
  color: var(--accent);
}

/* ===== CHILD BLOCK ===== */
.child-block {
  background: white;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  overflow: hidden;
  transition: var(--transition);
}
.child-block:hover { border-color: var(--accent); box-shadow: 0 0 0 2px #bfdbfe; }
.child-block.insert-before {
  border-top: 2.5px solid var(--accent);
  border-radius: 0 0 var(--radius-sm) var(--radius-sm);
  box-shadow: 0 -2px 0 var(--accent);
}
.child-toolbar {
  display: flex; align-items: center; justify-content: space-between;
  padding: 4px 8px;
  background: var(--bg);
  border-bottom: 1px solid var(--border);
}
.child-type-badge {
  display: inline-flex; align-items: center; gap: 4px;
  font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 99px;
}
.child-preview { padding: 10px 12px; }
.child-preview.no-pad { padding: 0; }

/* Preview-specific styles */
.child-preview .hero-preview { border-radius: 4px; padding: 24px 16px; }
.child-preview .quote-bordered { border-left: 3px solid var(--accent); padding: 10px 14px; background: #eff6ff; border-radius: 0 4px 4px 0; }
.child-preview .quote-card { background: var(--bg); border-radius: 4px; padding: 12px; }
.child-preview .card-preview { border: 1px solid var(--border); border-radius: 4px; overflow: hidden; }
.child-preview .card-preview img { width: 100%; height: 120px; object-fit: cover; }
.child-preview .card-preview-body { padding: 10px; }
.child-preview .html-badge {
  display: inline-flex; align-items: center; gap: 5px;
  background: #d1fae5; color: #065f46; font-size: 10px; font-weight: 700;
  padding: 2px 8px; border-radius: 99px; margin-bottom: 6px;
}
.child-preview .img-placeholder { background: var(--bg); border-radius: 4px; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 20px; color: var(--text-dim); font-size: 12px; }
.child-preview .video-placeholder { background: var(--bg); border-radius: 4px; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 20px; color: var(--text-dim); font-size: 12px; }
.blog-card-preview { border: 1px solid var(--border); border-radius: 4px; overflow: hidden; display: flex; }
.blog-card-preview .blog-img-ph { width: 72px; min-height: 66px; background: var(--border); display: flex; align-items: center; justify-content: center; color: var(--text-dim); font-size: 18px; flex-shrink: 0; }
.blog-card-preview .blog-info { padding: 8px 10px; flex: 1; }
.blog-card-preview .blog-tag { font-size: 10px; font-weight: 700; color: var(--accent); text-transform: uppercase; letter-spacing: .05em; margin-bottom: 3px; }
.blog-card-preview .blog-title { font-size: 12px; font-weight: 600; margin-bottom: 3px; }

/* Sortable states */
.sortable-ghost { opacity: .3; background: #eff6ff !important; border-color: var(--accent) !important; }
.sortable-chosen { box-shadow: var(--shadow-md); }
.sortable-drag { opacity: .9; transform: rotate(1deg); }

/* ===== EDIT MODAL ===== */
#modal-overlay {
  position: fixed; inset: 0;
  background: rgba(15,23,42,.35);
  backdrop-filter: blur(3px);
  z-index: 500;
  display: flex; align-items: center; justify-content: center;
  padding: 20px;
}
#edit-modal {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  width: 100%; max-width: 520px;
  max-height: 86vh;
  display: flex; flex-direction: column;
  box-shadow: var(--shadow-md);
  overflow: hidden;
}
.modal-hdr {
  display: flex; align-items: center; justify-content: space-between;
  padding: 15px 18px;
  border-bottom: 1px solid var(--border);
  font-size: 15px;
}
.modal-close {
  background: none; border: none; color: var(--text-dim);
  cursor: pointer; font-size: 16px; padding: 4px 6px; border-radius: 4px; transition: var(--transition);
}
.modal-close:hover { color: var(--text); background: var(--bg); }
.modal-bdy { flex: 1; overflow-y: auto; padding: 18px; }
.modal-ftr {
  display: flex; justify-content: flex-end; gap: 8px;
  padding: 12px 18px; border-top: 1px solid var(--border);
}

/* ===== FORM ELEMENTS ===== */
.edit-form { display: flex; flex-direction: column; gap: 14px; }
.form-group { display: flex; flex-direction: column; gap: 5px; }
.form-group label { font-size: 12px; font-weight: 600; color: var(--text-muted); }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.form-control, .form-select {
  background: var(--bg) !important; border: 1px solid var(--border) !important;
  color: var(--text) !important; border-radius: var(--radius-sm) !important;
  font-size: 13px !important; transition: var(--transition) !important;
}
.form-control:focus, .form-select:focus {
  border-color: var(--accent) !important;
  box-shadow: 0 0 0 3px rgba(59,130,246,.15) !important; outline: none !important;
}
.form-control::placeholder { color: var(--text-dim) !important; }
.form-check-label { color: var(--text-muted); font-size: 13px; }
.form-check-input:checked { background-color: var(--accent) !important; border-color: var(--accent) !important; }
.form-control-color { width: 48px !important; height: 34px !important; padding: 2px !important; cursor: pointer; }
.image-preview-box { border: 1px solid var(--border); border-radius: var(--radius-sm); overflow: hidden; }

/* Richtext */
.richtext-toolbar {
  display: flex; gap: 2px; align-items: center;
  background: var(--bg); border: 1px solid var(--border); border-bottom: none;
  padding: 5px; border-radius: var(--radius-sm) var(--radius-sm) 0 0;
}
.rt-btn { background: none; border: none; color: var(--text-muted); padding: 4px 7px; border-radius: 4px; cursor: pointer; font-size: 13px; transition: var(--transition); }
.rt-btn:hover { background: var(--border); color: var(--text); }
.rt-sep { width: 1px; height: 16px; background: var(--border); margin: 0 3px; }
.richtext-editor {
  background: white; border: 1px solid var(--border);
  border-radius: 0 0 var(--radius-sm) var(--radius-sm);
  min-height: 130px; padding: 10px 12px;
  color: var(--text); font-size: 14px; line-height: 1.7; outline: none;
}
.richtext-editor:focus { border-color: var(--accent); }

/* Col selector */
.col-selector { display: flex; gap: 8px; }
.col-btn {
  flex: 1; background: var(--bg); border: 1.5px solid var(--border);
  color: var(--text-muted); border-radius: var(--radius-sm);
  padding: 10px 6px; cursor: pointer; transition: var(--transition);
  display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 11px;
}
.col-btn:hover { border-color: var(--accent); }
.col-btn.active { border-color: var(--accent); background: #eff6ff; color: var(--accent); }
.col-btn > div { display: flex; gap: 3px; }
.col-slot { height: 16px; flex: 1; min-width: 10px; background: var(--border); border-radius: 2px; }
.col-btn.active .col-slot { background: var(--accent); opacity: .6; }

/* ===== TEMPLATE STRIP ===== */
.template-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: #f8fafc;
  border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
}
.template-strip-label {
  font-size: 11px; font-weight: 700; color: var(--text-dim);
  text-transform: uppercase; letter-spacing: .06em;
  white-space: nowrap; margin-right: 4px;
}
.tpl-btn {
  background: white;
  border: 1.5px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 5px 8px 4px;
  cursor: pointer;
  transition: var(--transition);
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  font-size: 10px; font-weight: 600; color: var(--text-muted);
  min-width: 52px;
}
.tpl-btn:hover { border-color: var(--accent); color: var(--accent); background: #eff6ff; }
.tpl-preview {
  display: flex; gap: 2px; height: 14px; width: 48px;
}
.tpl-col {
  background: #e2e8f0; border-radius: 2px; height: 100%;
  transition: background var(--transition);
}
.tpl-btn:hover .tpl-col { background: #bfdbfe; }

/* ============================
   FILE MANAGER MODAL
============================= */
#fm-modal-overlay {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(15,23,42,.4); backdrop-filter: blur(3px);
  z-index: 100000; display: flex; align-items: center; justify-content: center;
  padding: 20px;
}
#fm-modal {
  background: white; border-radius: var(--radius-lg); width: 100%; max-width: 800px;
  max-height: 90vh; display: flex; flex-direction: column; overflow: hidden;
  box-shadow: 0 20px 25px -5px rgba(0,0,0,.1), 0 8px 10px -6px rgba(0,0,0,.1);
}
.fm-hdr {
  display: flex; align-items: center; justify-content: space-between;
  padding: 16px 20px; border-bottom: 1px solid var(--border);
}
.fm-bdy {
  flex: 1; overflow-y: auto; padding: 20px; background: #f8fafc;
}
.fm-ftr {
  display: flex; align-items: center; justify-content: flex-end; gap: 10px;
  padding: 16px 20px; border-top: 1px solid var(--border); background: white;
}
.fm-tabs { display: flex; gap: 10px; margin-bottom: 16px; border-bottom: 2px solid var(--border); }
.fm-tab { 
  padding: 8px 16px; border: none; background: none; font-size: 14px; font-weight: 600; 
  color: var(--text-muted); cursor: pointer; border-bottom: 2px solid transparent; 
  margin-bottom: -2px; 
}
.fm-tab.active { color: var(--accent); border-color: var(--accent); }

.fm-upload-zone {
  border: 2px dashed #cbd5e1; border-radius: var(--radius-md); padding: 30px;
  text-align: center; background: white; cursor: pointer; transition: var(--transition);
  margin-bottom: 20px;
}
.fm-upload-zone:hover, .fm-upload-zone.drag-over { border-color: var(--accent); background: #eff6ff; }
.fm-upload-zone i { font-size: 32px; color: #94a3b8; margin-bottom: 10px; }

.fm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; }
.fm-item {
  position: relative; border: 2px solid transparent; border-radius: 6px; overflow: hidden;
  background: white; cursor: pointer; box-shadow: 0 1px 3px rgba(0,0,0,.1);
  aspect-ratio: 1; transition: var(--transition);
}
.fm-item img { width: 100%; height: 100%; object-fit: cover; }
.fm-item:hover { transform: translateY(-2px); box-shadow: 0 4px 6px rgba(0,0,0,.1); }
.fm-item.selected { border-color: var(--accent); }
.fm-item.selected::after {
  content: '\F62A'; font-family: 'bootstrap-icons'; position: absolute;
  top: 6px; right: 6px; background: var(--accent); color: white;
  width: 24px; height: 24px; border-radius: 50%; display: flex; 
  align-items: center; justify-content: center; font-size: 14px;
}
.fm-item-del {
  position: absolute; bottom: 6px; right: 6px; background: rgba(239,68,68,.9);
  color: white; border: none; border-radius: 4px; width: 26px; height: 26px;
  display: flex; align-items: center; justify-content: center; font-size: 12px;
  opacity: 0; transition: .2s;
}
.fm-item:hover .fm-item-del { opacity: 1; }

/* Preview mode */
#canvas-area.preview-mode { background: white; padding: 24px; }
#canvas-area.preview-mode .block-toolbar,
#canvas-area.preview-mode .child-toolbar,
#canvas-area.preview-mode .col-header { display: none !important; }
#canvas-area.preview-mode .canvas-block { border-color: transparent; box-shadow: none; }
#canvas-area.preview-mode .row-col-zone { border-style: solid; border-color: transparent; }
#canvas-area.preview-mode #canvas-header { display: none !important; }

</style>
