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
