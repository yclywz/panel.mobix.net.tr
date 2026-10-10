<script setup>
import AdminLayout from '@/Pages/AdminLayout.vue';
import {Head} from '@inertiajs/vue3';
import {ref, reactive, onMounted, computed, nextTick, watch} from 'vue';
import { FilterService } from '@primevue/core/api'
import Toolbar from 'primevue/toolbar';
import Checkbox from 'primevue/checkbox';
import Divider from 'primevue/divider';
import Select from 'primevue/select';
import InputText from 'primevue/inputtext';
import Paginator from 'primevue/paginator';
import Skeleton from 'primevue/skeleton';
import Dialog from 'primevue/dialog';
import Button from 'primevue/button';
import ToggleSwitch from 'primevue/toggleswitch';

import axios from 'axios';

import {MxMap} from '@/plugins/leaflet/index.js';

import {useLocalStorage} from "@/plugins/localStorage/vueLocalStorage.js";
const {storageGet,storageSet,storageClearTag,storageTagKeys} = useLocalStorage()

defineOptions({layout: AdminLayout});

// Filtre menüsünün açık/kapalı durumu
const isFilterOpen = ref(false);

const toggleFilter = () => {
  isFilterOpen.value = !isFilterOpen.value;
};

const props = defineProps({
  prodecer: Object,
  category : Object
})

// Kategori Filtreleme State'leri
const filtre = reactive({
  page: 1,
  search: '',
  orderBy: [
    {value: 'id@desc', name: 'En son eklenen'},
    {value: 'id@asc', name: 'İlk eklenen'},
    {value: 'seller_count@desc', name: 'En çok bayi olan'},
    {value: 'seller_count@asc', name: 'En az bayi olan'},
  ],
  prodecerList : [],
  prodecerIdSelect : null,
  categoryList : [],
  categoryIdSelect : null,
  categorySubList : [],
  categorySubIdSelect : null,
  prodecerShow: false,
  statisticsShow: false,
  premiumProdecer: false,
  selectOrderBy: 'id@desc',
  processList: [],
});

// Grid Layout State (Listeleme Seçenekleri)
const gridLayouts = [
  {
    value: 'xxlarge',
    icon: 'fa-light fa-2',
    class: 'grid-cols-1 sm:grid-cols-2',
    skeletonHeight: 'h-[284px]'
  },
  {
    value: 'xlarge',
    icon: 'fa-light fa-3',
    class: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-3',
    skeletonHeight: 'h-[284px]'
  },
  {
    value: 'large',
    icon: 'fa-light fa-4',
    class: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4',
    skeletonHeight: 'h-[284px]'
  },
  {
    value: 'medium',
    icon: 'fa-light fa-5',
    class: 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5',
    skeletonHeight: 'h-[224px]'
  },
  {
    value: 'small',
    icon: 'fa-light fa-6',
    class: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6',
    skeletonHeight: 'h-[185px]'
  }
];
const selectedGridLayout = ref('medium');
const activeGridClass = computed(() => {
  const layout = gridLayouts.find(g => g.value === selectedGridLayout.value);
  return layout ? layout.class : gridLayouts[1].class;
});
const activeSkeletonHeightClass = computed(() => {
  const layout = gridLayouts.find(g => g.value === selectedGridLayout.value);
  return layout ? layout.skeletonHeight : gridLayouts[1].skeletonHeight;
});

const prodecerWidthClass = computed(() => {
  const widths = {
    small: 'w-[60px]',
    medium: 'w-[80px]',
    large: 'w-[100px]',
    xlarge: 'w-[120px]',
    xxlarge: 'w-[140px]'
  }
  return widths[selectedGridLayout.value] || 'w-[75px]'
})

let isInitialLoad = true;
const isLoading = ref(true);
const scrollContainer = ref(null);

// Hızlı Bakış (Quick View) State (Madde 3)
const isQuickViewOpen = ref(false);
const selectedProdecer = ref(null);

const openQuickView = (prodecer) => {
  selectedProdecer.value = prodecer;
  isQuickViewOpen.value = true;
};

const toggleProcess = (id) => {
  const index = filtre.processList.indexOf(id);
  if (index === -1) {
    filtre.processList.push(id);
  } else {
    filtre.processList.splice(index, 1);
  }
};

// Tüm Filtreleri Temizle (Madde 6)
const clearAllFilters = () => {
  filtre.search = '';
  filtre.selectOrderBy = 'id@desc';
  filtre.prodecerIdSelect = filtre.prodecerList[0] || {id: null, name: 'Tüm Üreticiler'};
  filtre.categoryIdSelect = filtre.categoryList[0] || {id: null, name: 'Tüm Kategoriler'};
  filtre.categorySubIdSelect = filtre.categorySubList[0] || {id: null, name: 'Tüm Alt Kategoriler'};
  filtre.sponsorProdecer = false;
  filtre.premiumProdecer = false;
  updateUrl();
};

// URL'yi güncelleyen fonksiyon
const updateUrl = (resetPage = false, fetchData = true) => {
  if (resetPage) {
    filtre.page = 1;
  }

  storageSet({
    page: filtre.page > 1 ? filtre.page : null,
    q: filtre.search ? filtre.search.trim() : null,
    prodecer: filtre.prodecerIdSelect ? filtre.prodecerIdSelect.id : null,
    category: filtre.categoryIdSelect ? filtre.categoryIdSelect.id : null,
    category_sub: filtre.categorySubIdSelect ? filtre.categorySubIdSelect.id : null,
    prodecer_show: filtre.prodecerShow ? filtre.prodecerShow : null,
    statistics: filtre.statisticsShow ? filtre.statisticsShow : null,
    layout : selectedGridLayout.value != 'medium' ? selectedGridLayout.value : null
  }, { namespace: `product_list`});

  // Sayfa ilk yüklenirken değil, sadece kullanıcı filtre değiştirdiğinde API'den veriyi çek
  if (!isInitialLoad && fetchData) {
    fetchProdecer(filtre.page);
  }
};

const changeLayout = (val) => {
  selectedGridLayout.value = val;
  updateUrl(false,false); // Harita geçişinde sayfayı sıfırlamadan veriyi yenile
};

const onPageChange = (event) => {
  filtre.page = event.page + 1; // PrimeVue page 0 indexli çalışır
  updateUrl(false); // Filtreleri koru, sayfayı sıfırlama
};

// Sayfa yüklendiğinde Ana Kategorileri Çek ve URL'ye bak
onMounted(async () => {
  filtre.prodecerList = [{id: null, name: 'Tüm Üreticiler'}, ...props.prodecer];
  filtre.categoryList = [{id: null, name: 'Tüm Kategoriler'}, ...props.category];

  const prodecer_id = storageGet('prodecer', null, 'number',`product_list`);
  const category_id = storageGet('category', null, 'number',`product_list`);
  const category_sub_id = storageGet('category_sub', null, 'number',`product_list`);
  const orderParam = storageGet('order', 'id@desc',`product_list`);
  const searchParam = storageGet('q', '','string',`product_list`);
  const pageParam = storageGet('page', 1, 'number',`product_list`);
  const layoutParam = storageGet('layout', 'medium','string',`product_list`);
  const prodecerShow = storageGet('prodecer_show', false, 'boolean',`product_list`);
  const statisticsShow = storageGet('statistics', false, 'boolean',`product_list`);

  filtre.page = pageParam;
  filtre.prodecerIdSelect = prodecer_id > 0 ? filtre.prodecerList.find(c => c.id === prodecer_id) : filtre.prodecerList[0];
  filtre.categoryIdSelect = category_id > 0 ? filtre.categoryList.find(c => c.id === category_id) : filtre.categoryList[0];

  filtre.selectOrderBy = orderParam;
  filtre.search = searchParam;
  selectedGridLayout.value = layoutParam;
  filtre.prodecerShow = prodecerShow;
  filtre.statisticsShow = statisticsShow;

  await fetchCategorySub(category_sub_id)

  // İlk yükleme (setup) bittikten sonra flag'i kapatıyoruz.
  isInitialLoad = false;
  await fetchProdecer(pageParam)
});

const prodecerList = ref({});

// Arka uçtan (backend) ister sayfalamalı nesne (object with .data) ister düz dizi (array) dönsün, bunu yakalar.
const displayedProduct = computed(() => {
  if (Array.isArray(prodecerList.value)) {
    return prodecerList.value;
  }
  return prodecerList.value?.data || [];
});

const fetchProdecer = async (page) => {
  isLoading.value = true;

  if (scrollContainer.value) {
    scrollContainer.value.scrollTop = 0;
  }

  try {
    const response = await axios.post('/mobix/product/get-list', {
      page: page,
      search: filtre.search,
      prodecer_id: filtre.prodecerIdSelect?.id || null,
      category_id: filtre.categoryIdSelect?.id || null,
      category_sub_id: filtre.categorySubIdSelect?.id || null,
      orderby: filtre.selectOrderBy,
    });
    prodecerList.value = response.data;

  } catch (error) {
    console.error("Üreticiler yüklenirken hata oluştu", error);
  } finally {
    isLoading.value = false;
  }
}
const fetchCategorySub = async (preseCategorySubId = null) => {
  // Olay (Event) parametresi geldiyse, preselectedSubId string değil obje olur. Temizleyelim.
  if (typeof preseCategorySubId === 'object') {
    preseCategorySubId = null;
  }

  // Önceki alt kategori seçimini temizle
  filtre.categorySubIdSelect = null;
  filtre.categorySubList = [];

  if (!filtre.categoryIdSelect || filtre.categoryIdSelect.id === null) {
    updateUrl();
    return;
  }

  try {
    const response = await axios.post('/lookup/get-category-sub-list', {category_id: filtre.categoryIdSelect.id});
    filtre.categorySubList = [{id: null, name: 'Tüm Alt Kategoriler'}, ...response.data];

    // URL'den gelen subId varsa onu seç
    if (preseCategorySubId) {
      const foundSub = filtre.categorySubList.find(c => c.id === preseCategorySubId);
      if (foundSub) {
        filtre.categorySubIdSelect = foundSub;
      } else {
        filtre.categorySubIdSelect = filtre.categorySubList[0]; // Tüm Alt Kategoriler
      }
    } else {
      filtre.categorySubIdSelect = filtre.categorySubList[0]; // Tüm Alt Kategoriler
    }
  } catch (error) {
    console.error("Alt kategoriler yüklenemedi", error);
  }

  updateUrl(); // Seçimler değişti, URL'yi güncelle
};

// Aktif Filtreleri Döndüren Computed Property
const activeFilters = computed(() => {
  let active = [];
  if (filtre.search && filtre.search.trim() !== '') {
    active.push({
      type: 'search',
      label: `"${filtre.search}" aranıyor`,
      colorClass: 'bg-amber-50 text-amber-600 border-amber-200'
    });
  }
  if (filtre.selectOrderBy && filtre.selectOrderBy !== 'id@desc') {
    const sortObj = filtre.orderBy.find(o => o.value === filtre.selectOrderBy);
    if (sortObj) active.push({
      type: 'order',
      label: `Sıralama: ${sortObj.name}`,
      colorClass: 'bg-slate-100 text-slate-600 border-slate-200'
    });
  }
  if (filtre.prodecerIdSelect && filtre.prodecerIdSelect.id !== null) {
    active.push({
      type: 'prodecer',
      label: filtre.prodecerIdSelect.name,
      colorClass: 'bg-[#20a8e1]/10 text-[#20a8e1] border-[#20a8e1]/20'
    });
  }
  if (filtre.categoryIdSelect && filtre.categoryIdSelect.id !== null) {
    active.push({
      type: 'category',
      label: filtre.categoryIdSelect.name,
      colorClass: 'bg-indigo-50 text-indigo-600 border-indigo-100'
    });
  }
  if (filtre.categorySubIdSelect && filtre.categorySubIdSelect.id !== null) {
    active.push({
      type: 'category_sub',
      label: filtre.categorySubIdSelect.name,
      colorClass: 'bg-emerald-50 text-emerald-600 border-emerald-100'
    });
  }
  if (filtre.sponsorProdecer) {
    active.push({
      type: 'sponsorProdecer',
      label: 'Sponsorlar gösteriliyor',
      colorClass: 'bg-gradient-to-r from-blue-400 to-blue-500 text-white'
    });
  }
  if (filtre.premiumProdecer) {
    active.push({
      type: 'premiumProdecer',
      label: 'Premiumlar gösteriliyor',
      colorClass: 'bg-gradient-to-r from-amber-400 to-orange-500 border-orange-200 text-white'
    });
  }
  return active;
});

// Filtre Temizleme Fonksiyonu
const removeFilter = (type) => {
  if (type === 'search') {
    filtre.search = '';
    debouncedSearch();
  }
  if (type === 'order') {
    filtre.selectOrderBy = 'id@desc';
    updateUrl();
  }
  if (type === 'prodecer') {
    filtre.prodecerIdSelect = filtre.prodecerList[0] || {id: null, name: 'Tüm Ülkeler'};
    updateUrl();
  }
  if (type === 'category') {
    filtre.categoryIdSelect = filtre.categoryList[0] || {id: null, name: 'Tüm Kategoriler'};
    fetchCategorySub();
  }
  if (type === 'category_sub') {
    filtre.categorySubIdSelect = filtre.categorySubList[0] || {id: null, name: 'Tüm Alt Kategoriler'};
    updateUrl();
  }
  if (type === 'sponsorProdecer') {
    filtre.sponsorProdecer = false;
    updateUrl();
  }
  if (type === 'premiumProdecer') {
    filtre.premiumProdecer = false;
    updateUrl();
  }
};

// Arama için Debounce (Gecikme) Fonksiyonu
let searchTimeout = null;
const debouncedSearch = () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    updateUrl();
    // İPUCU: İleride veritabanında arama yapmak için API isteğini (axios) tam bu satıra ekleyebilirsiniz.
    // Örnek: fetchProductsFromApi();
  }, 600); // 600 milisaniye (0.6 saniye) bekler
};

const goToDetail = (id) => {
  window.location.href = `/mobix/prodecer/detail/${id}`
}


const selectSearch = ref({
  prodecer : null,
  category : null,
  category_sub : null,
})

const trNormalize = (str) => {
  if (!str) return ''
  return String(str ?? '')
      .replace(/İ/g, 'i')
      .replace(/I/g, 'i')
      .replace(/ı/g, 'i')
      .replace(/ş/g, 's')
      .replace(/Ş/g, 's')
      .replace(/ğ/g, 'g')
      .replace(/Ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/Ü/g, 'u')
      .replace(/ö/g, 'o')
      .replace(/Ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/Ç/g, 'c')
      .toLowerCase()
      .trim()
}

FilterService.register('trContains', (value, filter) => {
  if (filter === undefined || filter === null || filter === '') return true
  if (value === undefined || value === null) return false
  return trNormalize(value).includes(trNormalize(filter))
})

const clickCategory = (category_id) => {
  const foundSub = filtre.categoryList.find(c => c.id === category_id);
  if (foundSub) {
    filtre.categoryIdSelect = foundSub;
  } else {
    filtre.categoryIdSelect = filtre.categoryList[0]; // Tüm Alt Kategoriler
  }
  updateUrl()
}
const clickCategorySub = (category_id,category_sub_id) => {
  const foundSub = filtre.categoryList.find(c => c.id === category_id);
  if (foundSub) {
    filtre.categoryIdSelect = foundSub;
  } else {
    filtre.categoryIdSelect = filtre.categoryList[0]; // Tüm Alt Kategoriler
  }

  if (filtre.categoryIdSelect || filtre.categoryIdSelect.id) {
    fetchCategorySub(category_sub_id)
  }

  updateUrl()
}

</script>

<template>
  <Head title="Ürünler"/>

  <div class="flex flex-col h-full overflow-hidden">
    <Toolbar class="mb-4 shrink-0">
      <template #start>
        <div class="font-bold">
          Ürün Listesi
        </div>
      </template>

      <template #end>
        <button type="button" v-if="filtre.processList.length > 0" class="bg-red-500 hover:bg-red-700 text-white font-medium px-4 py-2 mr-2 rounded-lg transition-colors cursor-pointer">
          Seçilenleri Sil
        </button>
        <a href="/mobix/product/add" class="bg-green-500 hover:bg-green-600 text-white font-medium px-4 py-2 rounded-lg transition-colors">Yeni Ürün</a>
      </template>
    </Toolbar>

    <div class="flex flex-1 w-full bg-slate-50 overflow-hidden relative">

      <!-- Sol Filtre Menüsü -->
      <!-- Kapalıyken 0 width alır, açıldığında mobil/tablet ekranlarda içeriği itmemesi için "absolute" (üstten açılır) olarak çalışır. XL ve üzeriyse "relative" olarak yan yana durur -->
      <div class="h-full shrink-0 bg-white transition-all duration-300 ease-in-out flex flex-col z-30 border-slate-200 border"
           :class="isFilterOpen ? 'w-64 opacity-100 border-r absolute xl:relative left-0 shadow-[4px_0_24px_rgba(0,0,0,0.1)] xl:shadow-none' : 'w-0 opacity-0 absolute xl:relative left-0 xl:w-64 xl:opacity-100 border-r-0 xl:border-r overflow-hidden'"
           @mouseleave="isFilterOpen = false">

        <div class="p-4 w-64 border-b border-slate-100 flex justify-between items-center shrink-0">
          <h3 class="font-bold text-slate-700 uppercase tracking-wider text-xs">Filtreler</h3>
          <!-- XL ve sonrasında gizli çarpı butonu -->
          <button @click="isFilterOpen = false" class="xl:hidden text-slate-400 hover:text-red-500 transition-colors w-6 h-6 flex justify-center items-center rounded-full hover:bg-red-50">
            <i class="pi pi-times"></i>
          </button>
        </div>

        <div class="p-4 w-64 flex-1 overflow-y-auto">

          <div class="mb-5">
            <label class="block text-xs font-semibold text-slate-500 mb-2">Liste Görünümü</label>
            <div class="flex rounded-lg overflow-hidden border border-[#1e293b] bg-[#334155]">
              <button v-for="layout in gridLayouts" :key="layout.value"
                      @click="changeLayout(layout.value)"
                      class="flex-1 py-1.5 text-center transition-colors flex items-center justify-center text-[1.1rem]"
                      :class="selectedGridLayout === layout.value ? 'bg-[#0f172a] text-white' : 'text-slate-300 hover:bg-[#1e293b] hover:text-white'">
                <i :class="layout.icon"></i>
              </button>
            </div>
          </div>

          <div class="mb-5">
            <label class="block text-xs font-semibold text-slate-500 mb-2" for="on_label">Arama</label>
            <InputText id="on_label" class="w-full" v-model="filtre.search" @input="debouncedSearch"/>
          </div>

          <div class="mb-5">
            <label class="block text-xs font-semibold text-slate-500 mb-2">Sıralama</label>
            <Select v-model="filtre.selectOrderBy"
                    :options="filtre.orderBy"
                    optionLabel="name"
                    optionValue="value"
                    placeholder="Sıralama Seçiniz"
                    class="w-full text-sm"
                    @change="updateUrl"/>
          </div>

          <div class="mb-5">
            <label class="block text-xs font-semibold text-slate-500 mb-2">Üretici</label>
            <Select v-model="filtre.prodecerIdSelect"
                    :options="filtre.prodecerList"
                    optionLabel="name"
                    filter
                    :filterFields="['search_key']"
                    filterMatchMode="trContains"
                    class="w-full text-sm"
                    @change="updateUrl">
            </Select>
          </div>
          <div class="mb-5">
            <label class="block text-xs font-semibold text-slate-500 mb-2">Kategori</label>
            <Select v-model="filtre.categoryIdSelect"
                    :options="filtre.categoryList"
                    optionLabel="name"
                    filter
                    filterMatchMode="trContains"
                    placeholder="Ülke Seçiniz"
                    class="w-full text-sm"
                    @change="fetchCategorySub()"/>
          </div>
          <div class="mb-5">
            <label class="block text-xs font-semibold text-slate-500 mb-2">Alt Kategori</label>
            <Select v-model="filtre.categorySubIdSelect"
                    :options="filtre.categorySubList"
                    optionLabel="name"
                    filter
                    filterMatchMode="trContains"
                    placeholder="Kategori Seçiniz"
                    class="w-full text-sm"
                    @change="updateUrl()"
            />
          </div>


          <!-- Buraya daha sonra fiyat, marka vb. diğer filtreler eklenebilir -->

          <Divider align="center" type="dotted">
            <i class="fa-regular fa-circle"></i>
          </Divider>

          <div>
            <label for="prodecerShow" class="flex text-left justify-start mb-3">
              <ToggleSwitch v-model="filtre.prodecerShow" inputId="prodecerShow" @change="updateUrl(false,false)" size="sm"/>
              <div v-if="filtre.prodecerShow == false" class="ml-1 text-sm">Üreticiyi göster</div>
              <div v-else class="ml-1 text-sm">Üreticiyi gizle</div>
            </label>
          </div>
          <div>
            <label for="statisticsShow" class="flex text-left justify-start">
              <ToggleSwitch v-model="filtre.statisticsShow" inputId="statisticsShow" @change="updateUrl(false,false)" size="sm"/>
              <div v-if="filtre.statisticsShow == false " class="ml-1 text-sm">İstatistikleri göster</div>
              <div v-else class="ml-1 text-sm">İstatistikleri gösterme</div>
            </label>
          </div>
        </div>
      </div>

      <!-- Orta / Sağ Alan: Ürünler Bölümü -->
      <div class="flex-1 flex flex-col h-full overflow-hidden transition-all duration-300">

        <!-- Üst Bar (Filtre Butonu ve Başlık) -->
        <div class="p-4 bg-white border-b border-slate-200 shrink-0 mb-4 z-10 border border-l-0 relative" :class="activeFilters.length > 0 ? 'flex items-center' : 'flex items-center xl:hidden'">
          <!-- Filtre butonu XL ve sonrasında gizli -->
          <button @click="toggleFilter"
                  class="xl:hidden w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 mr-4 border shadow-sm group"
                  :class="isFilterOpen ? 'bg-gradient-to-br from-[#20a8e1]/10 to-transparent text-[#20a8e1] border-[#20a8e1]/20' : 'bg-slate-50 text-slate-500 border-slate-200 hover:text-[#20a8e1] hover:border-[#20a8e1]/30 hover:bg-[#20a8e1]/5'">
            <i class="pi pi-filter text-lg transition-transform duration-300 group-hover:scale-110"></i>
          </button>
          <div class="flex flex-col w-full">
            <!-- Rozetler (Badges) Alanı -->
            <div class="flex items-center flex-wrap gap-2 mb-1" v-if="activeFilters.length > 0">
                        <span v-for="filter in activeFilters" :key="filter.type"
                              class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[0.75rem] font-bold shadow-sm border"
                              :class="filter.colorClass">
                            {{ filter.label }}
                            <button @click="removeFilter(filter.type)" class="hover:bg-red-500 hover:text-white rounded-full w-4 h-4 flex items-center justify-center transition-colors">
                                <i class="pi pi-times text-[0.5rem]"></i>
                            </button>
                        </span>

              <button v-if="activeFilters.length > 1" @click="clearAllFilters" class="text-xs font-bold text-red-500 hover:text-red-700 ml-2 transition-colors flex items-center">
                <i class="fa-solid fa-trash-can mr-1"></i> Tümünü Temizle
              </button>
            </div>
          </div>
        </div>

        <!-- Ürün Grid Alanı / Harita -->
        <div ref="scrollContainer" class="flex-1 overflow-y-auto custom-scrollbar bg-slate-50/50 flex flex-col relative z-0">

          <!-- Grid Görünümü -->
          <div class="grid gap-4 p-4 mt-0 transition-all duration-500" :class="activeGridClass">

            <!-- Skeleton Loader (Yüklenirken) -->
            <template v-if="isLoading">
              <div v-for="i in 15" :key="i" class="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col">
                <!-- Skeleton Resim Alanı -->
                <div class="border-b border-slate-200 rounded-xl rounded-b-none overflow-hidden w-full p-2 transition-all duration-300" :class="activeSkeletonHeightClass">
                  <Skeleton width="100%" height="100%" class="rounded-lg"/>
                </div>
                <!-- Skeleton İçerik Alanı -->
                <div class="p-4 flex flex-col flex-1">
                  <!-- Başlık ve Yıldızlar -->
                  <div class="flex justify-between items-center mb-3">
                    <Skeleton width="60%" height="1.2rem" class="rounded-md"/>
                    <Skeleton width="20%" height="1rem" class="rounded-md"/>
                  </div>
                  <!-- Adres / Lokasyon -->
                  <Skeleton width="80%" height="0.8rem" class="rounded-md mb-2"/>
                  <Skeleton width="40%" height="0.8rem" class="rounded-md mb-4"/>

                  <div class="mt-auto"></div> <!-- İtekleme -->

                  <!-- Alt İstatistikler (3'lü yapı) -->
                  <div class="grid gap-4 grid-cols-3">
                    <div class="flex flex-col items-center">
                      <Skeleton shape="" size="1.5rem" height="24px" class="mb-2"/>
                      <Skeleton width="30%" height="1rem"/>
                    </div>
                    <div class="flex flex-col items-center">
                      <Skeleton shape="" size="1.5rem" width="26px" height="24px" class="mb-2"/>
                      <Skeleton width="30%" height="1rem"/>
                    </div>
                    <div class="flex flex-col items-center">
                      <Skeleton shape="" size="1.5rem" width="26px" height="26px" class="mb-2"/>
                      <Skeleton width="30%" height="1rem"/>
                    </div>
                  </div>
                </div>
              </div>
            </template>

            <!-- Gerçek İçerik (Yüklendikten Sonra) -->
            <template v-else-if="displayedProduct.length > 0">
              <div v-for="product in displayedProduct" :key="product.id">
                <div class="bg-white rounded-2xl border border-slate-200 hover:shadow-lg hover:border-slate-300 transition-all duration-300 group/card relative overflow-hidden cursor-pointer">

                  <!-- BİZE İLETTİĞİNİZ ÜRÜN RESMİ (HOVER) KODU -->
                  <div @click="toggleProcess(product.id)" class="border-b border-slate-200 hover:border-slate-300 rounded-xl rounded-b-none overflow-hidden relative cursor-pointer">
                    <!-- İLK RESİM: Sadece 2. resim varsa hover durumunda gizle -->
                    <div class="product-wrapper z-0 relative aspect-square overflow-hidden">

                      <!-- 1. resim (varsayılan görünen) -->
                      <img
                          v-lazy="product.image[0].min_src"
                          class="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
                          :class="{ 'group-hover/card:opacity-0': product.image.length > 1 }"
                      >

                      <!-- 2. resim (sadece varsa render edilir, hover'da görünür) -->
                      <img
                          v-if="product.image.length > 1"
                          v-lazy="product.image[1].min_src"
                          class="absolute inset-0 w-full h-full object-cover opacity-0 group-hover/card:opacity-100 transition-opacity duration-500"
                      >

                      <!-- Premium ve Puan Rozetleri (Madde 7) -->
                      <div class="absolute top-3 right-3  z-10">
                        <Checkbox v-model="filtre.processList" :inputId="'check-' + product.id" name="prodecerCheck" :value="product.id" @click.stop/>
                      </div>

                      <div v-if="filtre.prodecerShow == false && product.prodecer" class="absolute bottom-2 left-2 px-2 py-1 rounded-lg z-10 shadow bg-white border border-gray-200 p-2" :class="prodecerWidthClass">
                        <img :src="product.prodecer.src" class="w-full rounded-xl">
                      </div>

                      <div class="absolute bottom-3 right-3 bg-white/90 backdrop-blur-sm text-slate-700 text-[0.7rem] font-bold px-2 py-1 rounded-lg shadow-sm flex items-center gap-1 z-10">
                        <i class="fa-solid fa-star text-amber-400"></i> {{ product.rating || '4.8' }}
                      </div>
                    </div>

                  </div>

                  <div class="px-3 py-2 relative">
                    <a :href="`/mobix/product/detail/${product.id}`"><div class="font-bold text-slate-700 text-[16px] mt-[2px] mb-3 group-hover/card:text-[#20a8e1] transition-colors">{{ product.name }}</div></a>
                    <div class="text-sm text-slate-400 font-light" @click="clickCategory(product.category_id)">{{ product.category?.name }}</div>
                    <div class="text-sm text-slate-400 font-light" @click="clickCategorySub(product.category_id,product.category_sub_id)">{{ product.category_sub?.name }}</div>
                  </div>

                  <div v-if="filtre.statisticsShow == true" class="grid gap-4 grid-cols-3 p-4">
                    <div class="text-center">
                      <div>
                        <i class="fa-light fa-store text-slate-400 group-hover:text-[#20a8e1]/80 text-[1.2rem] transition-colors duration-300"></i>
                      </div>
                      {{ product.seller_count }}
                    </div>
                    <div class="text-center">
                      <div>
                        <i class="fa-light fa-image text-slate-400 group-hover:text-[#20a8e1]/80 text-[1.2rem] transition-colors duration-300"></i>
                      </div>
                      {{ product.image_count }}
                    </div>
                    <div class="text-center">
                      <div>
                        <i class="fa-light fa-calendar text-slate-400 group-hover:text-[#20a8e1]/80 text-[1.2rem] transition-colors duration-300"></i>
                      </div>
                      {{ product.season }}
                    </div>
                  </div>

                  <a v-if="filtre.prodecerShow == true && product.prodecer" :href="`mobix/prodecer/detail/${product.prodecer_id}`" class="hover:text-orange-600 hover:bg-orange-100/50 grid grid-cols-12 gap-4 p-4 group/prodecer" >
                    <div class="col-span-4"><img :src="product.prodecer.src" class="w-full bg-white border border-gray-200 rounded-xl p-2 group-hover/prodecer:border-orange-400"></div>
                    <div class="col-span-8">
                      <div>{{ product.prodecer?.name }}</div>
                      <div class="text-sm text-slate-400 font-light">{{ product.prodecer?.town_name }} / {{ product.prodecer?.city_name }} / {{ product.prodecer?.country_name }}</div>
                    </div>
                  </a>

                </div>
              </div>
            </template>

            <!-- Boş Durum (Sonuç Bulunamadı - Madde 1) -->
            <template v-else>
              <div class="col-span-full flex flex-col items-center justify-center py-20 px-4 bg-white rounded-2xl border border-dashed border-slate-300 text-center">
                <div class="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mb-5 border border-slate-100">
                  <i class="fa-light fa-box-open text-5xl text-slate-300"></i>
                </div>
                <h3 class="text-xl font-bold text-slate-700 mb-2">Sonuç Bulunamadı</h3>
                <p class="text-slate-500 text-sm mb-6 max-w-md">Aradığınız kriterlere uygun üretici bulunamadı. Lütfen
                  filtrelerinizi gevşeterek tekrar deneyin.</p>
                <button v-if="activeFilters.length > 0" @click="clearAllFilters" class="px-6 py-2.5 bg-[#20a8e1] text-white rounded-xl font-medium hover:bg-[#1a8fc2] transition-colors shadow-sm inline-flex items-center gap-2">
                  <i class="fa-solid fa-trash-can"></i> Filtreleri Temizle
                </button>
              </div>
            </template>

          </div>
        </div>

        <!-- Sayfalama (Pagination) Alanı -->
        <div class="p-4 bg-white border border-l-0 border-slate-200 shrink-0 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.02)]" v-if="prodecerList.total > 0 && selectedGridLayout !== 'map'">
          <Paginator
              :rows="prodecerList.per_page"
              :totalRecords="prodecerList.total"
              :first="(prodecerList.current_page - 1) * prodecerList.per_page"
              @page="onPageChange"
              template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink JumpToPageDropdown CurrentPageReport"
              currentPageReportTemplate="{first} - {last} arası gösteriliyor (Toplam: {totalRecords})"
              class="!bg-transparent"
          />
        </div>

      </div>
    </div>

  </div> <!-- Wrapper Kapanışı -->

  <!-- Hızlı Bakış Modalı (Madde 3) -->
  <Dialog v-model:visible="isQuickViewOpen" modal :style="{ width: '50rem' }" :breakpoints="{ '1199px': '75vw', '575px': '90vw' }" :dismissableMask="true" draggable maximizable>
    <template #header>
      <div class="flex items-center gap-4">
        <div class="w-12 h-12 rounded-full border border-slate-200 overflow-hidden shrink-0 shadow-sm">
          <img :src="selectedProdecer?.src" class="w-full h-full object-cover">
        </div>
        <div>
          <h3 class="font-bold text-xl text-slate-800 leading-tight">{{ selectedProdecer?.name }}</h3>
          <p class="text-xs text-slate-500 mt-1 font-medium">
            <i class="fa-light fa-location-dot mr-1"></i>{{ selectedProdecer?.country?.name }} /
            {{ selectedProdecer?.city?.name }}</p>
        </div>
      </div>
    </template>
    <div class="py-2" v-if="selectedProdecer">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
        <!-- Sol Görsel -->
        <div class="rounded-xl overflow-hidden border border-slate-200 shadow-sm relative">
          <img :src="selectedProdecer.src" class="w-full h-auto">
          <div class="absolute top-3 right-3 bg-white/90 backdrop-blur-sm text-slate-700 text-[0.8rem] font-bold px-3 py-1.5 rounded-lg shadow-sm flex items-center gap-1.5">
            <i class="fa-solid fa-star text-amber-400"></i> {{ selectedProdecer.rating || '4.8' }}
          </div>
        </div>
        <!-- Sağ Bilgiler -->
        <div class="flex flex-col justify-center">
          <div class="flex items-center gap-2 mb-6" v-if="selectedProdecer.is_premium">
                        <span class="bg-gradient-to-r from-amber-400 to-orange-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow-sm">
                            <i class="fa-solid fa-crown"></i> Premium Üretici
                        </span>
          </div>

          <h4 class="font-semibold text-slate-700 mb-3 text-sm uppercase tracking-wider">İstatistikler</h4>
          <div class="grid grid-cols-3 gap-3 mb-8">
            <div class="bg-slate-50 p-3 rounded-xl border border-slate-100 text-center">
              <div class="text-xl font-bold text-slate-700">{{ selectedProdecer.seller_count }}</div>
              <div class="text-[0.65rem] font-bold text-slate-400 uppercase tracking-wider mt-1">Bayi</div>
            </div>
            <div class="bg-slate-50 p-3 rounded-xl border border-slate-100 text-center">
              <div class="text-xl font-bold text-slate-700">{{ selectedProdecer.product_count }}</div>
              <div class="text-[0.65rem] font-bold text-slate-400 uppercase tracking-wider mt-1">Ürün</div>
            </div>
            <div class="bg-slate-50 p-3 rounded-xl border border-slate-100 text-center">
              <div class="text-xl font-bold text-slate-700">{{ selectedProdecer.special_product_count }}</div>
              <div class="text-[0.65rem] font-bold text-slate-400 uppercase tracking-wider mt-1">Özel</div>
            </div>
          </div>

          <div class="mt-auto">
            <button class="w-full py-3.5 bg-[#20a8e1] text-white rounded-xl font-bold hover:bg-[#1a8fc2] transition-colors shadow-sm flex items-center justify-center gap-2 text-sm">
              Profili ve Ürünleri İncele <i class="fa-solid fa-arrow-right"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Dialog>

</template>

<style scoped>
:deep(.p-paginator-page) {
  padding: 0px 5px !important;
}

:deep(.p-paginator-page:hover),
:deep(.p-paginator-page:focus) {
  background-color: rgb(83 183 223) !important;
  color: #fff !important;
  border-color: rgb(31 168 224) !important;
  border-radius: 7px !important;
}

/* Aktif sayfa - hover kuralından SONRA gelmeli ki ezilmesin */
:deep(.p-paginator-page[data-p-active="true"]) {
  background-color: rgb(31 168 224) !important;
  color: #fff !important;
  border-color: rgb(10 96 130) !important;
  border-radius: 7px !important;
  padding: 0px 10px !important;
}

/* Aktif sayfanın üstüne hover gelirse rengi değişmesin istiyorsanız */
:deep(.p-paginator-page[data-p-active="true"]:hover) {
  background-color: rgb(31 168 224) !important;
  border-color: rgb(10 96 130) !important;
  border-radius: 7px !important;
}
</style>
