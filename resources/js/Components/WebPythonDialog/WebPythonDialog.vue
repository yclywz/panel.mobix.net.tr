<script setup>
import {computed, reactive, ref, watch} from 'vue';
import Drawer from 'primevue/drawer';
import Dialog from 'primevue/dialog';
import Checkbox from 'primevue/checkbox';
import InputText from 'primevue/inputtext';
import InputGroup from "primevue/inputgroup";
import InputGroupAddon from "primevue/inputgroupaddon";
import Button from "primevue/button";
import Image from 'primevue/image';
import axios from 'axios';

const props = defineProps({
  visible: {
    type: Boolean,
    default: false,
  },
  downloading: {
    type: Boolean,
    default: false,
  },
});

const browserHelp = ref(false)
const urlFilterHelp = ref(false)

const python = reactive({
  url: '',
  witdh: 1000,
  browser: false,
  type: ['type_img'],
  formats: ['jpg'],
  aspect_ratio: ['landscape','portrait','square','landscape','widescreen'],
  url_filter : null,
})

const defaultPython = {
  url: '',
  witdh: 1000,
  browser: false,
  type: ['type_img'],
  formats: ['jpg'],
  aspect_ratio: ['landscape','portrait','square','landscape','widescreen'],
  url_filter: null,
};

const resetDialog = () => {
  Object.assign(python, defaultPython);
  progressPercent.value = 0;
  progressText.value = '0 / 0 (%0)';
  logs.value = [];
  results.value = [];
  selectedIds.value.clear();
  selectedIds.value = new Set();
  isScanning.value = false;
  finalResult.value = null;
  detailsDialogVisible.value = false;
  activeImageDetails.value = null;
  totalImages = 0;
  processedImages = 0;
};

// State
const progressPercent = ref(0);
const progressText = ref('0 / 0 (%0)');
const logs = ref([]);
const results = ref([]);       // { data, failed } | failed=null ise başarılı
const selectedIds = ref(new Set());
const isScanning = ref(false);
const finalResult = ref(null);
const detailsDialogVisible = ref(false);
const activeImageDetails = ref(null);

let totalImages = 0;
let processedImages = 0;

const showDetails = (img) => {
  activeImageDetails.value = img;
  detailsDialogVisible.value = true;
};

function formatBytes(bytes, decimals = 2) {
  if (!bytes || bytes === 0) return '0 Byte'

  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Byte', 'KB', 'MB', 'GB', 'TB', 'PB']

  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

const copyToClipboard = (text) => {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text);
  }
};

const showProgress = () => {
  isScanning.value = true;
  progressPercent.value = 0;
  progressText.value = '0 / 0 (%0)';
  logs.value = [];
  results.value = [];
  selectedIds.value.clear();
  finalResult.value = null;
  totalImages = 0;
  processedImages = 0;
};

const finishProgress = () => {
  isScanning.value = false;
  progressPercent.value = 100;
};

const updateProgress = () => {
  if (totalImages === 0) return;
  const pct = Math.min(100, Math.round((processedImages / totalImages) * 100));
  progressPercent.value = pct;
  progressText.value = `${processedImages} / ${totalImages} (%${pct}%)`;
};

const addLog = (msg, level = 'info') => {
  logs.value.push({msg, level, ts: new Date()});
};

const addResult = (item) => {
  results.value.push(item);
};

const successfulImages = computed(() => {
  return results.value.filter(item => !item.failed);
});

const toggleSelection = (src) => {
  if (selectedIds.value.has(src)) {
    selectedIds.value.delete(src);
  } else {
    selectedIds.value.add(src);
  }
  selectedIds.value = new Set(selectedIds.value);
};

const toggleSelectAll = () => {
  if (selectedIds.value.size === successfulImages.value.length) {
    selectedIds.value.clear();
  } else {
    successfulImages.value.forEach(img => selectedIds.value.add(img.src));
  }
  selectedIds.value = new Set(selectedIds.value);
};
const handleEvent = (event) => {
  switch (event.event) {
    case 'scan_start':
      totalImages += event.total_images ?? 0;
      addLog(`Tarama: ${event.url}  (${event.total_images} görsel)`);
      updateProgress();
      break;

    case 'image_progress':
      processedImages = Math.max(processedImages, event.current || 0);
      updateProgress();
      break;

    case 'image_result':
      addResult({failed: false, data: event.data, src: event.data.src});
      addLog(`${event.data.src}  ${event.data.width}×${event.data.height}`, 'success');
      updateProgress();
      break;

    case 'image_failed':
      addResult({failed: true, data: event.data, src: event.data.src});
      addLog(`${event.data.src}  ${event.data.reason}`, 'error');
      break;

    case 'scan_complete':
      addLog(`Tamam: ${event.url}  ${event.success_count} ✓  ${event.failed_count} ✗`, 'info');
      break;

    case 'complete':
      finalResult.value = {success: event.success, failed: event.failed};
      addLog(`İşlem bitti. ${event.success?.length ?? 0} başarılı, ${event.failed?.length ?? 0} başarısız.`);
      break;
  }
};

const pythonWebScraper = async () => {
  const payload = {
    url: python.url,
    min_width: python.witdh,
    browser: python.browser,
    type : python.type,
    stream: true,
    formats: python.formats.join(','),
    aspect_ratio: python.aspect_ratio.join(','),
    url_filter : python.url_filter
  };

  showProgress();

  const response = await fetch('/lookup/get-python-scrapper', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content,
    },
    body: JSON.stringify(payload),
  });

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, {stream: true});

    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      try {
        let cleanLine = line;
        if (cleanLine.startsWith('data:')) {
          cleanLine = cleanLine.substring(5).trim();
        }
        const event = JSON.parse(cleanLine);
        handleEvent(event);
      } catch (e) {
      }
    }
  }

  if (buffer.trim()) {
    try {
      let cleanLine = buffer.trim();
      if (cleanLine.startsWith('data:')) {
        cleanLine = cleanLine.substring(5).trim();
      }
      const event = JSON.parse(cleanLine);
      handleEvent(event);
    } catch (e) {
    }
  }

  finishProgress();
  return finalResult.value;
};

const exifTarihToTurkce = (exifTarih) => {
  // "2025:10:08 14:20:41" -> parçalara ayır
  const [tarihKisim, saatKisim] = exifTarih.split(' ');
  const [yil, ay, gun] = tarihKisim.split(':');

  // ISO formatına çevir: "2025-10-08T14:20:41"
  const isoTarih = `${yil}-${ay}-${gun}T${saatKisim}`;
  const dateObj = new Date(isoTarih);

  // Türkçe tarih formatı
  const tarihStr = dateObj.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  const saatStr = dateObj.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  return `${tarihStr} ${saatStr}`;
}
const aspectLabels = {
  square: 'Kare',
  portrait: 'Dikey',
  landscape: 'Yatay',
  widescreen: 'Geniş Ekran'
}

// Tek bir değeri çevirir: "landscape" -> "Yatay"
function translateAspect(value) {
  return aspectLabels[value] || value
}

// Virgülle ayrılmış string'i çevirir: "square,portrait" -> "Kare, Dikey"
function translateAspectGroup(value) {
  if (!value) return ''
  return value
      .split(',')
      .map(item => aspectLabels[item.trim()] || item.trim())
      .join(', ')
}


const emit = defineEmits(['update:visible', 'select', 'run', 'download']);

const visibleModel = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val),
});

watch(() => visibleModel.value, (isOpen) => {
  if (!isOpen) {
    resetDialog();
  }
});
</script>

<template src="./WebPythonDialog.html"></template>
<style src="./WebPythonDialog.css" scoped></style>
