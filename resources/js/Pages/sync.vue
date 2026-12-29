<script setup>
import AdminLayout from '@/Pages/AdminLayout.vue';
import { Head } from '@inertiajs/vue3';
import { ref, reactive, computed } from 'vue';
import axios from 'axios';
import InputText from 'primevue/inputtext';
import Button from 'primevue/button';
import ProgressBar from 'primevue/progressbar';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Tag from 'primevue/tag';
import Dialog from 'primevue/dialog';
import Message from 'primevue/message';
import IconField from 'primevue/iconfield';
import InputIcon from 'primevue/inputicon';

defineOptions({ layout: AdminLayout });

const form = reactive({
  domain: '',
});

// Ana veriler
const prodecers = ref([]);
const allProducts = ref([]);

// Arayüz durumu
const activeTab = ref('prodecers'); // 'prodecers' | 'products' | 'logs'
const prodecerSearch = ref('');
const productSearch = ref('');
const logFilter = ref('all'); // 'all' | 'info' | 'success' | 'warn' | 'error'

// İşlem durumu
const loading = ref(false);
const syncing = ref(false);
const stopRequested = ref(false);
const syncStarted = ref(false);
const syncStatus = ref('idle'); // 'idle' | 'loading' | 'syncing' | 'done' | 'stopped' | 'error'
const error = ref(null);
const result = ref(null);
const currentStepLabel = ref('');

// İlerleme sayaçları
const progressProdecers = ref(0);
const progressProducts = ref(0);
const progressImages = ref(0);
const totalSyncedProducts = ref(0);
const totalSyncedImages = ref(0);
const totalExpectedImages = ref(0);
const warningCount = ref(0);
const errorCount = ref(0);

// Görsel önizleme modalı
const imageDialogVisible = ref(false);
const selectedProduct = ref(null);
const imageDialogLoading = ref(false);
const brokenImageKeys = ref(new Set());

// Günlük
const logs = ref([]);
let logSeq = 0;

const addLog = (msg, type = 'info') => {
  if (type === 'warn') warningCount.value++;
  if (type === 'error') errorCount.value++;
  logs.value.unshift({
    id: ++logSeq,
    time: new Date().toLocaleTimeString('tr-TR'),
    msg,
    type,
  });
  if (logs.value.length > 500) {
    logs.value.length = 500;
  }
};

const clearLogs = () => {
  logs.value = [];
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const formatNumber = (val) => {
  return new Intl.NumberFormat('tr-TR').format(Number(val) || 0);
};

const formatPrice = (price, currency) => {
  if (price === null || price === undefined || price === '') return '-';
  const num = Number(price);
  if (Number.isNaN(num)) return `${price} ${currency || ''}`.trim();
  return `${new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num)} ${currency || ''}`.trim();
};

const resolveImageUrl = (img) => {
  return img?.src || img?.orjinal || '';
};

const markImageBroken = (key) => {
  brokenImageKeys.value = new Set([...brokenImageKeys.value, key]);
};

const statusBadge = computed(() => {
  const map = {
    idle: { label: 'Hazır', severity: 'secondary', icon: 'pi pi-clock' },
    loading: { label: 'Listeleniyor', severity: 'info', icon: 'pi pi-spin pi-spinner' },
    syncing: { label: 'Senkronize Ediliyor', severity: 'info', icon: 'pi pi-spin pi-sync' },
    done: { label: 'Tamamlandı', severity: 'success', icon: 'pi pi-check-circle' },
    stopped: { label: 'Durduruldu', severity: 'warn', icon: 'pi pi-pause-circle' },
    error: { label: 'Hata Oluştu', severity: 'danger', icon: 'pi pi-exclamation-triangle' },
  };
  return map[syncStatus.value] || map.idle;
});

const expectedTotalProducts = computed(() =>
  prodecers.value.reduce((sum, p) => sum + (Number(p.product_count) || 0), 0)
);

const syncedProdecerCount = computed(() =>
  prodecers.value.filter((p) => p.status === 'done').length
);

const progressTotal = computed(() => {
  if (!syncStarted.value) return 0;
  return Math.round((progressProdecers.value + progressProducts.value + progressImages.value) / 3);
});

const filteredProdecers = computed(() => {
  const q = prodecerSearch.value.trim().toLowerCase();
  if (!q) return prodecers.value;
  return prodecers.value.filter((p) => {
    const text = `#${p.prodecer_id} ${p.name || ''} ${p.company || ''}`.toLowerCase();
    return text.includes(q);
  });
});

const filteredProducts = computed(() => {
  const q = productSearch.value.trim().toLowerCase();
  if (!q) return allProducts.value;
  return allProducts.value.filter((pr) => {
    const text = `${pr.prodecer_label || ''} ${pr.code || ''} ${pr.name || ''} ${pr.old_product?.name || ''}`.toLowerCase();
    return text.includes(q);
  });
});

const filteredLogs = computed(() => {
  if (logFilter.value === 'all') return logs.value;
  return logs.value.filter((l) => l.type === logFilter.value);
});

const getProdecerLabel = (p) => {
  return p.name || p.company || `Prodecer #${p.prodecer_id}`;
};

const getProdecerStatusMeta = (status) => {
  const map = {
    pending: { label: 'Bekliyor', severity: 'secondary' },
    syncing: { label: 'İşleniyor', severity: 'info' },
    done: { label: 'Tamamlandı', severity: 'success' },
    error: { label: 'Hata', severity: 'danger' },
  };
  return map[status] || map.pending;
};

const stopSync = () => {
  if (!syncing.value) return;
  stopRequested.value = true;
  currentStepLabel.value = 'Durdurma isteği alındı, mevcut istek tamamlanıyor...';
  addLog('Kullanıcı tarafından durdurma isteği gönderildi.', 'warn');
};

// --- Adım 1: Domain'e göre üretici (prodecer) listesini getir ---
const loadProdecers = async () => {
  const domain = form.domain.trim();
  if (!domain) {
    error.value = 'Lütfen geçerli bir domain girin.';
    return;
  }

  loading.value = true;
  syncStatus.value = 'loading';
  error.value = null;
  result.value = null;
  prodecers.value = [];
  allProducts.value = [];
  logs.value = [];
  warningCount.value = 0;
  errorCount.value = 0;
  totalSyncedProducts.value = 0;
  totalSyncedImages.value = 0;
  totalExpectedImages.value = 0;
  progressProdecers.value = 0;
  progressProducts.value = 0;
  progressImages.value = 0;
  syncStarted.value = false;
  currentStepLabel.value = '';
  activeTab.value = 'prodecers';

  try {
    const response = await axios.post('/sync/prodecers', { domain });
    result.value = response.data;
    prodecers.value = (response.data.prodecers || []).map((p) => ({
      ...p,
      status: 'pending',
      products_loaded: false,
      synced_product_count: 0,
      synced_image_count: 0,
    }));
    syncStatus.value = 'idle';
    addLog(`${prodecers.value.length} üretici (prodecer) bulundu.`, 'success');
  } catch (e) {
    const msg = e.response?.data?.message || 'Üretici listesi alınamadı.';
    error.value = msg;
    syncStatus.value = 'error';
    addLog(msg, 'error');
  } finally {
    loading.value = false;
  }
};

// --- Bir ürünün görsellerini getir ve seller_product_image'e kaydet ---
const fetchAndSaveProductImages = async (domain, product) => {
  let imagePage = 1;
  let hasMoreImages = true;
  let productImageCount = 0;
  let productSavedCount = 0;
  const collectedImages = [];

  while (hasMoreImages) {
    const response = await axios.post('/sync/images', {
      domain,
      old_product_id: product.old_product_id,
      seller_product_id: product.id,
      seller_prodecer_id: product.seller_prodecer_id,
      page: imagePage,
    });
    const data = response.data;

    if (data.warning) {
      product.image_warning = data.warning;
      addLog(`Ürün ${product.code || product.name}: ${data.warning}`, 'warn');
    }

    const pageImages = data.images || [];
    for (const img of pageImages) {
      collectedImages.push(img);
      productImageCount++;
      if (img.synced) {
        productSavedCount++;
      }
    }

    hasMoreImages = data.has_more_pages === true;
    imagePage++;

    if (hasMoreImages) {
      await delay(25);
    }
  }

  product.images = collectedImages;
  product.images_loaded = true;
  product.image_count_synced = productImageCount;
  product.image_saved_count = productSavedCount;

  return { productImageCount, productSavedCount };
};

// --- Tek bir üreticiyi (ürünler + görseller) senkronize et ---
const processProdecer = async (domain, prodecer, prodecerIndex, totalProdecerCount) => {
  prodecer.status = 'syncing';
  const label = getProdecerLabel(prodecer);
  currentStepLabel.value = `${label} (#${prodecer.prodecer_id}) — ürünler aktarılıyor...`;
  addLog(`Üretici işleniyor: ${label} (#${prodecer.prodecer_id})`, 'info');

  // Aynı üretici tekrar senkronize edilirse eski satırları temizle
  const existingProducts = allProducts.value.filter((pr) => pr.prodecer_id === prodecer.id);
  if (existingProducts.length > 0) {
    const removedImages = existingProducts.reduce((sum, pr) => sum + (pr.image_saved_count || 0), 0);
    const removedExpected = existingProducts.reduce((sum, pr) => sum + (pr.old_product?.image_count || 0), 0);
    totalSyncedProducts.value = Math.max(0, totalSyncedProducts.value - existingProducts.length);
    totalSyncedImages.value = Math.max(0, totalSyncedImages.value - removedImages);
    totalExpectedImages.value = Math.max(0, totalExpectedImages.value - removedExpected);
    allProducts.value = allProducts.value.filter((pr) => pr.prodecer_id !== prodecer.id);
  }

  let productPage = 1;
  let hasMoreProducts = true;
  let prodecerProductCount = 0;
  let prodecerImageCount = 0;
  const newProducts = [];

  while (hasMoreProducts) {
    if (stopRequested.value) {
      prodecer.status = 'pending';
      return { stopped: true, prodecerProductCount, prodecerImageCount };
    }

    const response = await axios.post('/sync/products', {
      domain,
      prodecer_id: prodecer.id,
      page: productPage,
    });
    const data = response.data;
    const pageProducts = data.products || [];

    for (const p of pageProducts) {
      const normalized = {
        ...p,
        prodecer_id: prodecer.id,
        prodecer_name: prodecer.prodecer_id,
        prodecer_label: label,
        images_loaded: false,
        images: [],
        image_count_synced: 0,
        image_saved_count: 0,
        image_warning: null,
      };
      allProducts.value.push(normalized);
      newProducts.push(normalized);
      prodecerProductCount++;
      totalSyncedProducts.value++;
      totalExpectedImages.value += Number(p.old_product?.image_count) || 0;
    }

    const targetProducts = expectedTotalProducts.value || totalSyncedProducts.value || 1;
    progressProducts.value = Math.min(100, Math.round((totalSyncedProducts.value / targetProducts) * 100));

    hasMoreProducts = data.has_more_pages === true;
    productPage++;
    if (hasMoreProducts) {
      await delay(40);
    }
  }

  prodecer.synced_product_count = prodecerProductCount;
  addLog(`${label}: ${prodecerProductCount} ürün aktarıldı. Görseller işleniyor...`, 'info');

  for (let i = 0; i < newProducts.length; i++) {
    if (stopRequested.value) {
      prodecer.status = 'pending';
      return { stopped: true, prodecerProductCount, prodecerImageCount };
    }

    const product = newProducts[i];
    currentStepLabel.value = `${label} — Görsel (${i + 1}/${newProducts.length}): ${product.name || product.code}`;

    try {
      const { productImageCount, productSavedCount } = await fetchAndSaveProductImages(domain, product);
      prodecerImageCount += productSavedCount;
      totalSyncedImages.value += productSavedCount;

      if (totalExpectedImages.value > 0) {
        progressImages.value = Math.min(100, Math.round((totalSyncedImages.value / totalExpectedImages.value) * 100));
      } else {
        progressImages.value = 100;
      }

      if (productImageCount > 0 && productSavedCount === 0) {
        addLog(`Ürün ${product.code || product.name}: ${productImageCount} görsel bulundu ancak kaydedilemedi.`, 'warn');
      }
    } catch (imgErr) {
      const msg = imgErr.response?.data?.message || imgErr.message || 'Görsel aktarımı başarısız.';
      product.image_warning = msg;
      addLog(`Ürün ${product.code || product.name} görsel hatası: ${msg}`, 'error');
    }

    await delay(25);
  }

  prodecer.synced_image_count = prodecerImageCount;
  prodecer.products_loaded = true;
  prodecer.status = 'done';
  progressProdecers.value = Math.min(100, Math.round(((prodecerIndex + 1) / totalProdecerCount) * 100));

  addLog(`${label}: ${prodecerProductCount} ürün, ${prodecerImageCount} görsel kaydedildi.`, 'success');
  return { stopped: false, prodecerProductCount, prodecerImageCount };
};

// --- Tüm üreticileri otomatik senkronize et ---
const syncAll = async () => {
  const domain = form.domain.trim();
  if (prodecers.value.length === 0) {
    error.value = 'Önce üretici listesini almalısınız.';
    return;
  }

  syncing.value = true;
  syncStarted.value = true;
  stopRequested.value = false;
  syncStatus.value = 'syncing';
  error.value = null;
  allProducts.value = [];
  totalSyncedProducts.value = 0;
  totalSyncedImages.value = 0;
  totalExpectedImages.value = 0;
  progressProdecers.value = 0;
  progressProducts.value = 0;
  progressImages.value = 0;
  prodecers.value.forEach((p) => {
    p.status = 'pending';
    p.products_loaded = false;
    p.synced_product_count = 0;
    p.synced_image_count = 0;
  });

  try {
    let wasStopped = false;
    for (let pi = 0; pi < prodecers.value.length; pi++) {
      const prodecer = prodecers.value[pi];
      try {
        const res = await processProdecer(domain, prodecer, pi, prodecers.value.length);
        if (res.stopped) {
          wasStopped = true;
          break;
        }
      } catch (e) {
        prodecer.status = 'error';
        const msg = e.response?.data?.message || e.message || 'Üretici senkronizasyon hatası.';
        addLog(`${getProdecerLabel(prodecer)} hatası: ${msg}`, 'error');
      }
    }

    if (wasStopped) {
      syncStatus.value = 'stopped';
      currentStepLabel.value = 'Senkronizasyon kullanıcı tarafından durduruldu.';
    } else {
      progressProdecers.value = 100;
      progressProducts.value = 100;
      progressImages.value = 100;
      syncStatus.value = 'done';
      currentStepLabel.value = 'Tüm üreticiler başarıyla işlendi.';
      addLog(
        `Senkronizasyon tamamlandı: ${totalSyncedProducts.value} ürün, ${totalSyncedImages.value} görsel kaydedildi.`,
        'success'
      );
    }

    result.value = {
      ...result.value,
      total_product: totalSyncedProducts.value,
      total_image: totalSyncedImages.value,
    };
  } catch (e) {
    const msg = e.response?.data?.message || 'Senkronizasyon sırasında beklenmeyen bir hata oluştu.';
    error.value = msg;
    syncStatus.value = 'error';
    addLog(msg, 'error');
  } finally {
    syncing.value = false;
    stopRequested.value = false;
  }
};

// --- Tek üreticiye özel senkronizasyon ---
const syncSingleProdecer = async (prodecer) => {
  const domain = form.domain.trim();
  if (!domain || syncing.value) return;

  syncing.value = true;
  syncStarted.value = true;
  stopRequested.value = false;
  syncStatus.value = 'syncing';
  error.value = null;

  try {
    const res = await processProdecer(domain, prodecer, syncedProdecerCount.value, prodecers.value.length);
    if (res.stopped) {
      syncStatus.value = 'stopped';
      currentStepLabel.value = 'Senkronizasyon durduruldu.';
    } else {
      progressProdecers.value = Math.min(
        100,
        Math.round((syncedProdecerCount.value / Math.max(1, prodecers.value.length)) * 100)
      );
      syncStatus.value = syncedProdecerCount.value === prodecers.value.length ? 'done' : 'idle';
      currentStepLabel.value = `${getProdecerLabel(prodecer)} senkronizasyonu tamamlandı.`;
    }

    result.value = {
      ...result.value,
      total_product: totalSyncedProducts.value,
      total_image: totalSyncedImages.value,
    };
  } catch (e) {
    prodecer.status = 'error';
    const msg = e.response?.data?.message || 'Üretici senkronizasyon hatası.';
    error.value = msg;
    syncStatus.value = 'error';
    addLog(msg, 'error');
  } finally {
    syncing.value = false;
    stopRequested.value = false;
  }
};

// --- Seçili ürünün görsellerini modalda göster ---
const showImages = async (product) => {
  selectedProduct.value = product;
  brokenImageKeys.value = new Set();
  imageDialogVisible.value = true;

  if (!product.images_loaded || !product.images?.length) {
    await refreshProductImages(product);
  }
};

const refreshProductImages = async (product) => {
  const domain = form.domain.trim();
  if (!domain || !product) return;

  imageDialogLoading.value = true;
  brokenImageKeys.value = new Set();
  try {
    const previousSaved = product.image_saved_count || 0;
    const { productSavedCount } = await fetchAndSaveProductImages(domain, product);
    totalSyncedImages.value = Math.max(0, totalSyncedImages.value - previousSaved + productSavedCount);
    addLog(
      `${product.name || product.code}: ${productSavedCount} görsel seller_product_image tablosuna senkronize edildi.`,
      'success'
    );
  } catch (e) {
    const msg = e.response?.data?.message || 'Görseller yüklenemedi.';
    addLog(`${product.name || product.code} görsel yenileme hatası: ${msg}`, 'error');
  } finally {
    imageDialogLoading.value = false;
  }
};
</script>

<template>
  <div class="p-4 md:p-6 max-w-[1600px] mx-auto space-y-5">
    <Head title="Mobix Senkronizasyon" />

    <!-- Üst Başlık -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div class="flex items-center gap-3">
        <div class="w-11 h-11 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
          <i class="pi pi-cloud-download text-xl"></i>
        </div>
        <div>
          <h1 class="text-xl font-bold text-slate-800 leading-tight">Mobix Veri Senkronizasyonu</h1>
          <p class="text-xs text-slate-500 mt-0.5">
            Domain üzerinden üretici, ürün ve <code class="text-slate-600 bg-slate-100 px-1 py-0.5 rounded">seller_product_image</code> görsel aktarımı
          </p>
        </div>
      </div>

      <Tag :value="statusBadge.label" :severity="statusBadge.severity" :icon="statusBadge.icon" class="self-start sm:self-center px-3 py-1.5 text-xs" />
    </div>

    <!-- Domain Sorgu & Aksiyon Çubuğu -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 md:p-5">
      <form class="flex flex-col md:flex-row gap-3 md:items-center" @submit.prevent="loadProdecers">
        <div class="flex-1 max-w-lg">
          <label for="sync-domain" class="block text-xs font-semibold text-slate-600 mb-1.5">Kaynak Domain</label>
          <IconField class="w-full">
            <InputIcon class="pi pi-globe text-slate-400" />
            <InputText
              id="sync-domain"
              v-model="form.domain"
              placeholder="ornek-site.com"
              class="w-full"
              :disabled="loading || syncing"
            />
          </IconField>
        </div>

        <div class="flex flex-wrap items-center gap-2 md:pt-5">
          <Button
            type="submit"
            label="Üreticileri Listele"
            icon="pi pi-search"
            severity="success"
            :loading="loading"
            :disabled="loading || syncing || !form.domain.trim()"
          />
          <Button
            type="button"
            label="Tümünü Senkronize Et"
            icon="pi pi-sync"
            :loading="syncing"
            :disabled="syncing || loading || prodecers.length === 0"
            @click="syncAll"
          />
          <Button
            v-if="syncing"
            type="button"
            label="Durdur"
            icon="pi pi-stop-circle"
            severity="danger"
            outlined
            @click="stopSync"
          />
        </div>
      </form>

      <Message v-if="error" severity="error" class="mt-4" :closable="true" @close="error = null">
        {{ error }}
      </Message>
    </div>

    <!-- KPI Özet Kartları -->
    <div v-if="result && result.success" class="grid grid-cols-2 lg:grid-cols-5 gap-3">
      <div class="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div class="flex items-center justify-between text-slate-400 mb-1.5">
          <span class="text-xs font-medium uppercase tracking-wide">Domain / Tenant</span>
          <i class="pi pi-building text-sky-500"></i>
        </div>
        <div class="text-sm font-bold text-slate-800 truncate" :title="result.domain">{{ result.domain }}</div>
        <div class="text-xs text-slate-500 mt-0.5">Tenant ID: <span class="font-semibold text-slate-700">{{ result.tenant_id }}</span></div>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div class="flex items-center justify-between text-slate-400 mb-1.5">
          <span class="text-xs font-medium uppercase tracking-wide">Üreticiler</span>
          <i class="pi pi-verified text-amber-500"></i>
        </div>
        <div class="text-2xl font-bold text-slate-800">
          {{ formatNumber(syncedProdecerCount) }}
          <span class="text-sm font-normal text-slate-400">/ {{ formatNumber(prodecers.length) }}</span>
        </div>
        <div class="text-xs text-slate-500 mt-0.5">Tamamlanan / Toplam</div>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div class="flex items-center justify-between text-slate-400 mb-1.5">
          <span class="text-xs font-medium uppercase tracking-wide">Ürünler</span>
          <i class="pi pi-box text-indigo-500"></i>
        </div>
        <div class="text-2xl font-bold text-slate-800">
          {{ formatNumber(totalSyncedProducts) }}
          <span class="text-sm font-normal text-slate-400">/ {{ formatNumber(expectedTotalProducts) }}</span>
        </div>
        <div class="text-xs text-slate-500 mt-0.5">Aktarılan / Beklenen</div>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div class="flex items-center justify-between text-slate-400 mb-1.5">
          <span class="text-xs font-medium uppercase tracking-wide">Görseller</span>
          <i class="pi pi-images text-emerald-500"></i>
        </div>
        <div class="text-2xl font-bold text-emerald-600">
          {{ formatNumber(totalSyncedImages) }}
          <span class="text-sm font-normal text-slate-400">/ {{ formatNumber(totalExpectedImages) }}</span>
        </div>
        <div class="text-xs text-slate-500 mt-0.5">Kaydedilen / Beklenen</div>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl p-4 shadow-sm col-span-2 lg:col-span-1">
        <div class="flex items-center justify-between text-slate-400 mb-1.5">
          <span class="text-xs font-medium uppercase tracking-wide">Uyarı / Hata</span>
          <i class="pi pi-shield" :class="errorCount > 0 ? 'text-red-500' : warningCount > 0 ? 'text-amber-500' : 'text-emerald-500'"></i>
        </div>
        <div class="text-2xl font-bold" :class="errorCount > 0 ? 'text-red-600' : warningCount > 0 ? 'text-amber-600' : 'text-slate-800'">
          {{ warningCount }} <span class="text-sm font-normal text-slate-400">/ {{ errorCount }}</span>
        </div>
        <div class="text-xs text-slate-500 mt-0.5">Uyarı / Hata kaydı</div>
      </div>
    </div>

    <!-- Canlı İlerleme Paneli -->
    <div v-if="syncStarted" class="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 md:p-5 space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div class="text-sm font-semibold text-slate-800">Genel İlerleme</div>
          <div class="text-xs text-slate-500 mt-0.5">{{ currentStepLabel || 'Hazır' }}</div>
        </div>
        <div class="text-lg font-bold text-sky-600">{{ progressTotal }}%</div>
      </div>

      <ProgressBar :value="progressTotal" :showValue="false" style="height: 10px" />

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
        <div>
          <div class="flex justify-between text-xs text-slate-600 mb-1">
            <span>Üreticiler</span>
            <span class="font-semibold">{{ progressProdecers }}%</span>
          </div>
          <ProgressBar :value="progressProdecers" :showValue="false" style="height: 6px" />
        </div>
        <div>
          <div class="flex justify-between text-xs text-slate-600 mb-1">
            <span>Ürünler</span>
            <span class="font-semibold">{{ progressProducts }}%</span>
          </div>
          <ProgressBar :value="progressProducts" :showValue="false" style="height: 6px" />
        </div>
        <div>
          <div class="flex justify-between text-xs text-slate-600 mb-1">
            <span>Görseller (seller_product_image)</span>
            <span class="font-semibold">{{ progressImages }}%</span>
          </div>
          <ProgressBar :value="progressImages" :showValue="false" style="height: 6px" />
        </div>
      </div>
    </div>

    <!-- Sekmeli Ana Çalışma Alanı -->
    <div v-if="prodecers.length || allProducts.length || logs.length" class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      <!-- Sekme Başlıkları -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 pt-3 bg-slate-50/60">
        <div class="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            :class="activeTab === 'prodecers' ? 'border-sky-500 text-sky-600 bg-white rounded-t-lg' : 'border-transparent text-slate-500 hover:text-slate-700'"
            @click="activeTab = 'prodecers'"
          >
            <i class="pi pi-building text-xs"></i>
            Üreticiler
            <span class="text-xs px-1.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700">{{ prodecers.length }}</span>
          </button>

          <button
            type="button"
            class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            :class="activeTab === 'products' ? 'border-sky-500 text-sky-600 bg-white rounded-t-lg' : 'border-transparent text-slate-500 hover:text-slate-700'"
            @click="activeTab = 'products'"
          >
            <i class="pi pi-box text-xs"></i>
            Aktarılan Ürünler
            <span class="text-xs px-1.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700">{{ allProducts.length }}</span>
          </button>

          <button
            type="button"
            class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            :class="activeTab === 'logs' ? 'border-sky-500 text-sky-600 bg-white rounded-t-lg' : 'border-transparent text-slate-500 hover:text-slate-700'"
            @click="activeTab = 'logs'"
          >
            <i class="pi pi-list text-xs"></i>
            İşlem Günlüğü
            <span
              class="text-xs px-1.5 py-0.5 rounded-full"
              :class="errorCount > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-200/80 text-slate-700'"
            >
              {{ logs.length }}
            </span>
          </button>
        </div>

        <!-- Sekmeye göre arama kutusu -->
        <div class="pb-2.5 w-full sm:w-64">
          <IconField v-if="activeTab === 'prodecers'" class="w-full">
            <InputIcon class="pi pi-search text-xs" />
            <InputText v-model="prodecerSearch" placeholder="Üretici ara..." size="small" class="w-full" />
          </IconField>
          <IconField v-else-if="activeTab === 'products'" class="w-full">
            <InputIcon class="pi pi-search text-xs" />
            <InputText v-model="productSearch" placeholder="Ürün veya kod ara..." size="small" class="w-full" />
          </IconField>
        </div>
      </div>

      <!-- TAB 1: Üreticiler -->
      <div v-show="activeTab === 'prodecers'" class="p-0">
        <DataTable
          :value="filteredProdecers"
          dataKey="id"
          paginator
          :rows="20"
          :rowsPerPageOptions="[10, 20, 50, 100]"
          stripedRows
          size="small"
          responsiveLayout="scroll"
          class="text-sm"
        >
          <template #empty>
            <div class="text-center py-10 text-slate-400 text-sm">Gösterilecek üretici bulunamadı.</div>
          </template>

          <Column header="Üretici" style="min-width: 240px">
            <template #body="{ data }">
              <div class="flex items-center gap-3 py-1">
                <div class="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    v-if="data.logo && data.src && !brokenImageKeys.has(`logo-${data.id}`)"
                    :src="data.src"
                    :alt="getProdecerLabel(data)"
                    class="w-full h-full object-contain p-0.5"
                    @error="markImageBroken(`logo-${data.id}`)"
                  />
                  <i v-else class="pi pi-building text-slate-400 text-sm"></i>
                </div>
                <div class="min-w-0">
                  <div class="font-semibold text-slate-800 truncate">{{ getProdecerLabel(data) }}</div>
                  <div class="text-xs text-slate-400">Prodecer ID: #{{ data.prodecer_id }}</div>
                </div>
              </div>
            </template>
          </Column>

          <Column header="Ürün / Özel" style="width: 150px">
            <template #body="{ data }">
              <div class="font-medium text-slate-700">{{ formatNumber(data.product_count) }} ürün</div>
              <div v-if="data.special_product_count" class="text-xs text-amber-600">{{ formatNumber(data.special_product_count) }} özel</div>
            </template>
          </Column>

          <Column header="Aktarılan" style="width: 180px">
            <template #body="{ data }">
              <div class="text-xs space-y-0.5">
                <div class="text-slate-700">
                  <i class="pi pi-box text-[10px] mr-1 text-indigo-500"></i>{{ formatNumber(data.synced_product_count) }} ürün
                </div>
                <div class="text-emerald-700">
                  <i class="pi pi-image text-[10px] mr-1 text-emerald-500"></i>{{ formatNumber(data.synced_image_count) }} görsel
                </div>
              </div>
            </template>
          </Column>

          <Column header="Durum" style="width: 130px">
            <template #body="{ data }">
              <Tag
                :value="getProdecerStatusMeta(data.status).label"
                :severity="getProdecerStatusMeta(data.status).severity"
                class="text-xs"
              />
            </template>
          </Column>

          <Column header="İşlem" style="width: 150px" headerClass="text-right" bodyClass="text-right">
            <template #body="{ data }">
              <Button
                :label="data.status === 'done' ? 'Tekrar' : 'Senkronize Et'"
                :icon="data.status === 'syncing' ? 'pi pi-spin pi-spinner' : 'pi pi-sync'"
                size="small"
                :severity="data.status === 'done' ? 'secondary' : 'primary'"
                outlined
                :disabled="syncing"
                @click="syncSingleProdecer(data)"
              />
            </template>
          </Column>
        </DataTable>
      </div>

      <!-- TAB 2: Ürünler -->
      <div v-show="activeTab === 'products'" class="p-0">
        <DataTable
          :value="filteredProducts"
          dataKey="id"
          paginator
          :rows="25"
          :rowsPerPageOptions="[10, 25, 50, 100]"
          stripedRows
          size="small"
          responsiveLayout="scroll"
          class="text-sm"
        >
          <template #empty>
            <div class="text-center py-10 text-slate-400 text-sm">
              Henüz aktarılan ürün yok. Üreticileri senkronize ettikten sonra ürünler burada listelenir.
            </div>
          </template>

          <Column field="prodecer_label" header="Üretici" style="min-width: 140px">
            <template #body="{ data }">
              <span class="text-xs font-medium text-slate-600">{{ data.prodecer_label || `#${data.prodecer_name}` }}</span>
            </template>
          </Column>

          <Column field="code" header="Kod" style="width: 120px">
            <template #body="{ data }">
              <code class="text-xs bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">{{ data.code || '-' }}</code>
            </template>
          </Column>

          <Column header="Ürün Adı" style="min-width: 240px">
            <template #body="{ data }">
              <div class="font-medium text-slate-800 truncate max-w-sm" :title="data.old_product?.name || data.name">
                {{ data.old_product?.name || data.name }}
              </div>
              <div v-if="data.image_warning" class="text-[11px] text-amber-600 mt-0.5 flex items-center gap-1">
                <i class="pi pi-exclamation-triangle text-[10px]"></i>
                {{ data.image_warning }}
              </div>
            </template>
          </Column>

          <Column header="Fiyat" style="width: 130px">
            <template #body="{ data }">
              <span class="text-slate-700 font-medium">{{ formatPrice(data.price, data.currency) }}</span>
            </template>
          </Column>

          <Column header="Statü" style="width: 100px">
            <template #body="{ data }">
              <Tag :value="String(data.statu ?? '-')" :severity="data.statu == 1 ? 'success' : 'secondary'" class="text-xs" />
            </template>
          </Column>

          <Column header="Görsel" style="width: 130px">
            <template #body="{ data }">
              <div class="flex items-center gap-1.5">
                <Tag
                  :value="`${data.image_saved_count ?? 0} / ${data.old_product?.image_count ?? 0}`"
                  :severity="
                    !data.images_loaded
                      ? 'secondary'
                      : (data.image_saved_count ?? 0) > 0
                        ? 'success'
                        : (data.old_product?.image_count ?? 0) > 0
                          ? 'warn'
                          : 'secondary'
                  "
                  class="text-xs"
                />
              </div>
            </template>
          </Column>

          <Column header="İşlem" style="width: 120px" headerClass="text-right" bodyClass="text-right">
            <template #body="{ data }">
              <Button
                label="Görseller"
                icon="pi pi-images"
                size="small"
                severity="info"
                outlined
                :disabled="syncing"
                @click="showImages(data)"
              />
            </template>
          </Column>
        </DataTable>
      </div>

      <!-- TAB 3: İşlem Günlüğü -->
      <div v-show="activeTab === 'logs'" class="p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <Button
              v-for="f in [
                { key: 'all', label: 'Tümü' },
                { key: 'info', label: 'Bilgi' },
                { key: 'success', label: 'Başarılı' },
                { key: 'warn', label: 'Uyarı' },
                { key: 'error', label: 'Hata' },
              ]"
              :key="f.key"
              :label="f.label"
              size="small"
              :severity="logFilter === f.key ? 'primary' : 'secondary'"
              :outlined="logFilter !== f.key"
              @click="logFilter = f.key"
            />
          </div>
          <Button label="Temizle" icon="pi pi-trash" size="small" severity="secondary" text :disabled="!logs.length" @click="clearLogs" />
        </div>

        <div class="bg-slate-950 rounded-xl p-4 max-h-[460px] overflow-y-auto font-mono text-xs space-y-1.5 border border-slate-800">
          <div v-if="!filteredLogs.length" class="text-slate-500 text-center py-8">Bu filtreye uygun kayıt yok.</div>
          <div
            v-for="log in filteredLogs"
            :key="log.id"
            class="flex items-start gap-2 leading-relaxed"
          >
            <span class="text-slate-500 shrink-0">[{{ log.time }}]</span>
            <span
              class="uppercase text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0"
              :class="{
                'bg-sky-500/20 text-sky-300': log.type === 'info',
                'bg-emerald-500/20 text-emerald-300': log.type === 'success',
                'bg-amber-500/20 text-amber-300': log.type === 'warn',
                'bg-red-500/20 text-red-300': log.type === 'error',
              }"
            >
              {{ log.type }}
            </span>
            <span class="text-slate-200 break-words">{{ log.msg }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Boş Durum -->
    <div v-else-if="!loading && !error" class="bg-white border border-dashed border-slate-300 rounded-2xl py-16 px-6 text-center">
      <div class="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-4">
        <i class="pi pi-cloud-download text-2xl"></i>
      </div>
      <h2 class="text-base font-semibold text-slate-700">Senkronizasyona Hazır</h2>
      <p class="text-sm text-slate-500 mt-1 max-w-md mx-auto">
        Yukarıdaki alana kaynak domain adresini girip <strong>Üreticileri Listele</strong> butonuna basın.
      </p>
    </div>

    <!-- Ürün Görselleri Modalı -->
    <Dialog
      v-model:visible="imageDialogVisible"
      modal
      :header="selectedProduct ? `${selectedProduct.old_product?.name || selectedProduct.name} — Görseller` : 'Ürün Görselleri'"
      :style="{ width: 'min(960px, 95vw)' }"
      :dismissableMask="true"
    >
      <div v-if="selectedProduct" class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs">
          <div class="flex flex-wrap items-center gap-3 text-slate-600">
            <span><strong>Kod:</strong> {{ selectedProduct.code || '-' }}</span>
            <span><strong>Seller Product ID:</strong> {{ selectedProduct.id }}</span>
            <span><strong>Seller Prodecer ID:</strong> {{ selectedProduct.seller_prodecer_id }}</span>
            <span><strong>Beklenen:</strong> {{ selectedProduct.old_product?.image_count ?? 0 }}</span>
            <span><strong>Kaydedilen:</strong> {{ selectedProduct.image_saved_count ?? 0 }}</span>
          </div>
          <Button
            label="Görselleri Yenile"
            icon="pi pi-refresh"
            size="small"
            outlined
            :loading="imageDialogLoading"
            @click="refreshProductImages(selectedProduct)"
          />
        </div>

        <Message v-if="selectedProduct.image_warning" severity="warn" :closable="false">
          {{ selectedProduct.image_warning }}
        </Message>

        <div v-if="imageDialogLoading" class="py-12 text-center text-slate-500 text-sm">
          <i class="pi pi-spin pi-spinner text-2xl text-sky-500 mb-2 block"></i>
          Görseller getiriliyor ve kaydediliyor...
        </div>

        <div v-else-if="selectedProduct.images?.length" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          <div
            v-for="(img, idx) in selectedProduct.images"
            :key="img.id || idx"
            class="group bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
          >
            <div class="aspect-square bg-slate-100 relative overflow-hidden flex items-center justify-center">
              <img
                v-if="resolveImageUrl(img) && !brokenImageKeys.has(`img-${selectedProduct.id}-${idx}`)"
                :src="resolveImageUrl(img)"
                :alt="img.alt || img.code || 'Ürün görseli'"
                class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                @error="markImageBroken(`img-${selectedProduct.id}-${idx}`)"
              />
              <div v-else class="text-slate-400 text-center p-2">
                <i class="pi pi-image text-xl block mb-1"></i>
                <span class="text-[10px]">Yüklenemedi</span>
              </div>

              <span class="absolute top-1.5 left-1.5 bg-slate-900/75 text-white text-[10px] px-1.5 py-0.5 rounded font-mono">
                #{{ img.sort ?? idx + 1 }}
              </span>
              <span
                class="absolute top-1.5 right-1.5 text-[10px] px-1.5 py-0.5 rounded font-semibold"
                :class="img.synced ? 'bg-emerald-600/90 text-white' : 'bg-amber-500/90 text-white'"
              >
                {{ img.synced ? 'DB' : 'Salt ok.' }}
              </span>
            </div>

            <div class="p-2 text-[11px] space-y-0.5">
              <div class="font-medium text-slate-700 truncate" :title="img.code">{{ img.code || '-' }}</div>
              <div class="text-slate-400 truncate" :title="resolveImageUrl(img)">ID: {{ img.seller_product_image_id ?? img.id }}</div>
            </div>
          </div>
        </div>

        <div v-else class="py-12 text-center text-slate-400 text-sm">
          <i class="pi pi-image text-3xl block mb-2"></i>
          Bu ürün için görsel bulunamadı.
        </div>
      </div>
    </Dialog>
  </div>
</template>
