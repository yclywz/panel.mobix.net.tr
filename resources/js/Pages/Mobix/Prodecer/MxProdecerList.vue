<script setup>
import AdminLayout from '@/Pages/AdminLayout.vue';
import {Head} from '@inertiajs/vue3';
import {ref, reactive, onMounted, computed, nextTick, watch} from 'vue';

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
import {useUrl} from '@/plugins/vueUrl.js'
import {MxMap} from '@/plugins/leaflet/index.js';

const {urlParams, urlGet, urlSet, urlRemove, urlAll, urlWatch} = useUrl()

defineOptions({layout: AdminLayout});

// Filtre menüsünün açık/kapalı durumu
const isFilterOpen = ref(false);

const toggleFilter = () => {
  isFilterOpen.value = !isFilterOpen.value;
};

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
  sponsorProdecer: false,
  premiumProdecer: false,
  selectOrderBy: 'id@desc',
  countyIdSelect: 225,
  countryList: [],
  cityIdSelect: null,
  cityList: [],
  townIdSelect: null,
  towList: [],
  processList: [],
});

// Grid Layout State (Listeleme Seçenekleri)
const gridLayouts = [
  {
    value: 'large',
    icon: 'fa-light fa-grid-2',
    class: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4',
    skeletonHeight: 'h-[284px]'
  },
  {
    value: 'medium',
    icon: 'fa-light fa-grid',
    class: 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5',
    skeletonHeight: 'h-[224px]'
  },
  {
    value: 'small',
    icon: 'fa-light fa-grid-round',
    class: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6',
    skeletonHeight: 'h-[185px]'
  },
  {value: 'map', icon: 'fa-light fa-map-location-dot', class: '', skeletonHeight: ''}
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

// Harita State & Mantığı
let mapInstance = null;

const renderMapMarkers = () => {
  if (!mapInstance || displayedProducers.value.length === 0) return;

  // Yalnızca map_x ve map_y (Enlem ve Boylam) değeri olan üreticileri filtreleyip haritaya yolluyoruz
  const locations = displayedProducers.value
      .filter(p => p.map_x && p.map_y)
      .map(p => {
        // Leaflet [Latitude, Longitude] formatında çalışır.
        // Veritabanınızda map_x Enlem (Lat), map_y Boylam (Lng) ise bu sıra doğrudur.
        return {
          position: [parseFloat(p.map_x), parseFloat(p.map_y)],
          detail: p
        };
      });

  mapInstance.markersStart(locations);
};

watch(selectedGridLayout, async (newVal) => {
  if (newVal === 'map') {
    await nextTick();
    if (!mapInstance) {
      mapInstance = new MxMap('prodecer_map');
      mapInstance.initializeMap();
    }
    renderMapMarkers();
  }
});

// Tüm Filtreleri Temizle (Madde 6)
const clearAllFilters = () => {
  filtre.search = '';
  filtre.selectOrderBy = 'id@desc';
  filtre.countyIdSelect = filtre.countryList[0] || {id: null, name: 'Tüm Ülkeler'};
  filtre.cityIdSelect = filtre.cityList[0] || {id: null, name: 'Tüm Şehirler'};
  filtre.townIdSelect = filtre.towList[0] || {id: null, name: 'Tüm İlçeler'};
  filtre.sponsorProdecer = false;
  filtre.premiumProdecer = false;
  updateUrl();
};

// URL'yi güncelleyen fonksiyon
const updateUrl = (resetPage = false, fetchData = true) => {
  if (resetPage) {
    filtre.page = 1;
  }

  urlSet({
    q: filtre.search ? filtre.search.trim() : null,
    country_id: filtre.countyIdSelect ? filtre.countyIdSelect.id : null,
    city_id: filtre.cityIdSelect ? filtre.cityIdSelect.id : null,
    order: filtre.selectOrderBy,
    page: filtre.page > 1 ? filtre.page : null,
    layout: selectedGridLayout.value !== 'medium' ? selectedGridLayout.value : null,
    sponsor: filtre.sponsorProdecer == true ? filtre.sponsorProdecer : null,
    premium: filtre.premiumProdecer == true ? filtre.premiumProdecer : null
  }, {history: 'replace'});

  // Sayfa ilk yüklenirken değil, sadece kullanıcı filtre değiştirdiğinde API'den veriyi çek
  if (!isInitialLoad && fetchData) {
    fetchProdecer(filtre.page);
  }
};

const changeLayout = (val) => {
  // Haritadan grid'e veya grid'den haritaya geçişte API verisini yenile
  const needFetch = (selectedGridLayout.value === 'map' && val !== 'map') || (selectedGridLayout.value !== 'map' && val === 'map');
  selectedGridLayout.value = val;
  updateUrl(false, needFetch); // Harita geçişinde sayfayı sıfırlamadan veriyi yenile
};

const onPageChange = (event) => {
  filtre.page = event.page + 1; // PrimeVue page 0 indexli çalışır
  updateUrl(false); // Filtreleri koru, sayfayı sıfırlama
};

// Sayfa yüklendiğinde Ana Kategorileri Çek ve URL'ye bak
onMounted(async () => {
  let country_id = urlGet('country_id', null, 'number');
  const city_id = urlGet('city_id', null, 'number');
  const town_id = urlGet('town_id', null, 'number');
  const orderParam = urlGet('order', 'id@desc');
  const searchParam = urlGet('q', '');
  const pageParam = urlGet('page', 1, 'number');
  const layoutParam = urlGet('layout', 'medium');
  const isSponsorParam = urlGet('sponsor', false, 'boolean');
  const isPremiumParam = urlGet('premium', false, 'boolean');

  filtre.page = pageParam;
  filtre.selectOrderBy = orderParam;
  filtre.search = searchParam;
  selectedGridLayout.value = layoutParam;
  filtre.sponsorProdecer = isSponsorParam;
  filtre.premiumProdecer = isPremiumParam;

  if(country_id == null){
    if(filtre.countyIdSelect == 225){
        country_id = 225
    }
  }

  await fetchCountry(country_id, city_id, town_id)

  // İlk yükleme (setup) bittikten sonra flag'i kapatıyoruz.
  isInitialLoad = false;
  await fetchProdecer(pageParam)
});

const prodecerList = ref({});

// Arka uçtan (backend) ister sayfalamalı nesne (object with .data) ister düz dizi (array) dönsün, bunu yakalar.
const displayedProducers = computed(() => {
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
    const response = await axios.post('/mobix/prodecer/list', {
      page: page,
      search: filtre.search,
      country_id: filtre.countyIdSelect?.id || null,
      city_id: filtre.cityIdSelect?.id || null,
      town_id: filtre.townIdSelect?.id || null,
      orderby: filtre.selectOrderBy,
      is_sponsor: filtre.sponsorProdecer,
      is_premium: filtre.premiumProdecer,
      grid: selectedGridLayout.value === 'map' ? 'map' : null
    });
    prodecerList.value = response.data;

    // Veri geldiğinde harita modundaysak işaretçileri güncelle
    if (selectedGridLayout.value === 'map') {
      renderMapMarkers();
    }
  } catch (error) {
    console.error("Üreticiler yüklenirken hata oluştu", error);
  } finally {
    isLoading.value = false;
  }
}

const fetchCountry = async (countryId = 225, city_id, town_id) => {
  const response = await axios.post('/lookup/country');
  filtre.countryList = [{id: null, name: 'Tüm Ülkeler'}, ...response.data];

  if (countryId) {
    const foundMain = filtre.countryList.find(c => c.id === countryId);
    if (foundMain) {
      filtre.countyIdSelect = foundMain;
      // Alt kategorileri çek ve sub id'sini gönder
      await fetchCity(city_id, town_id);
    } else {
      filtre.countyIdSelect = filtre.countryList[0]; // Tüm Kategoriler
    }
  } else {
    filtre.countyIdSelect = filtre.countryList[0]; // Tüm Kategoriler
  }

  updateUrl()
}

const fetchCity = async (cityID = null, townId = null) => {
  const response = await axios.post('/lookup/city', {country_id: filtre.countyIdSelect.id});
  filtre.cityList = [{id: null, name: 'Tüm Şehirler'}, ...response.data];

  if (cityID) {
    const foundMain = filtre.cityList.find(c => c.id === cityID);
    if (foundMain) {
      filtre.cityIdSelect = foundMain;
      // Alt kategorileri çek ve sub id'sini gönder
      await fetchTown(townId);
    } else {
      filtre.cityIdSelect = filtre.cityList[0]; // Tüm Kategoriler
    }
  } else {
    filtre.cityIdSelect = filtre.cityList[0]; // Tüm Kategoriler
  }

  updateUrl()
}

// Ana Kategori Seçildiğinde Alt Kategorileri Çek
const fetchTown = async (preseTownId = null) => {
  // Olay (Event) parametresi geldiyse, preselectedSubId string değil obje olur. Temizleyelim.
  if (typeof preseTownId === 'object') {
    preseTownId = null;
  }

  // Önceki alt kategori seçimini temizle
  filtre.townIdSelect = null;
  filtre.towList = [];

  if (!filtre.cityIdSelect || filtre.cityIdSelect.id === null) {
    updateUrl();
    return;
  }

  try {
    const response = await axios.post('/lookup/town', {city_id: filtre.cityIdSelect.id});
    filtre.towList = [{id: null, name: 'Tüm İlçeler'}, ...response.data];

    // URL'den gelen subId varsa onu seç
    if (preseTownId) {
      const foundSub = filtre.towList.find(c => c.id === preseTownId);
      if (foundSub) {
        filtre.townIdSelect = foundSub;
      } else {
        filtre.townIdSelect = filtre.towList[0]; // Tüm Alt Kategoriler
      }
    } else {
      filtre.townIdSelect = filtre.towList[0]; // Tüm Alt Kategoriler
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
  if (filtre.countyIdSelect && filtre.countyIdSelect.id !== null) {
    active.push({
      type: 'country',
      label: filtre.countyIdSelect.name,
      colorClass: 'bg-[#20a8e1]/10 text-[#20a8e1] border-[#20a8e1]/20'
    });
  }
  if (filtre.cityIdSelect && filtre.cityIdSelect.id !== null) {
    active.push({
      type: 'city',
      label: filtre.cityIdSelect.name,
      colorClass: 'bg-indigo-50 text-indigo-600 border-indigo-100'
    });
  }
  if (filtre.townIdSelect && filtre.townIdSelect.id !== null) {
    active.push({
      type: 'town',
      label: filtre.townIdSelect.name,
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
  if (type === 'country') {
    filtre.countyIdSelect = filtre.countryList[0] || {id: null, name: 'Tüm Ülkeler'};
    fetchCity();
  }
  if (type === 'city') {
    filtre.cityIdSelect = filtre.cityList[0] || {id: null, name: 'Tüm Şehirler'};
    fetchTown();
  }
  if (type === 'town') {
    filtre.townIdSelect = filtre.towList[0] || {id: null, name: 'Tüm İlçeler'};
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

</script>

<template>
  <Head title="Üreticiler"/>

  <div class="flex flex-col h-full overflow-hidden">
    <Toolbar class="mb-4 shrink-0">
      <template #start>
        <div class="font-bold">
          Üretici Listesi
        </div>
      </template>

      <template #end>
        <button type="button" v-if="filtre.processList.length > 0" class="bg-red-500 hover:bg-red-700 text-white font-medium px-4 py-2 mr-2 rounded-lg transition-colors cursor-pointer">
          Seçilenleri Sil
        </button>
        <a href="/mobix/prodecer/add" class="bg-green-500 hover:bg-green-600 text-white font-medium px-4 py-2 rounded-lg transition-colors">Yeni
          Üretici</a>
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
            <label class="block text-xs font-semibold text-slate-500 mb-2">Listeleme</label>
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
            <label class="block text-xs font-semibold text-slate-500 mb-2">Ülke</label>
            <Select v-model="filtre.countyIdSelect"
                    :options="filtre.countryList"
                    optionLabel="name"
                    filter
                    class="w-full text-sm"
                    @change="fetchCity">
            </Select>
          </div>
          <div class="mb-5">
            <label class="block text-xs font-semibold text-slate-500 mb-2">Şehir</label>
            <Select v-model="filtre.cityIdSelect"
                    :options="filtre.cityList"
                    optionLabel="name"
                    filter
                    placeholder="Ülke Seçiniz"
                    class="w-full text-sm"
                    @change="fetchTown()"/>
          </div>
          <div class="mb-5">
            <label class="block text-xs font-semibold text-slate-500 mb-2">İlçe</label>
            <Select v-model="filtre.townIdSelect"
                    :options="filtre.towList"
                    optionLabel="name"
                    filter
                    placeholder="Şehir Seçiniz"
                    class="w-full text-sm"/>
          </div>


          <!-- Buraya daha sonra fiyat, marka vb. diğer filtreler eklenebilir -->

          <Divider align="center" type="dotted">
            <i class="fa-regular fa-circle"></i>
          </Divider>

          <div>
            <label for="sponsorProdecer" class="flex text-left justify-start mb-3">
              <ToggleSwitch v-model="filtre.sponsorProdecer" inputId="sponsorProdecer" @change="updateUrl" size="sm"/>
              <div v-if="filtre.sponsorProdecer > 0" class="ml-1 text-sm">Sponsorları gösterme</div>
              <div v-else class="ml-1 text-sm">Sponsorları göster</div>
            </label>
          </div>
          <div>
            <label for="premiumProdecer" class="flex text-left justify-start">
              <ToggleSwitch v-model="filtre.premiumProdecer" inputId="premiumProdecer" @change="updateUrl" size="sm"/>
              <div v-if="filtre.premiumProdecer > 0" class="ml-1 text-sm">Premiumları gösterme</div>
              <div v-else class="ml-1 text-sm">Premiumları göster</div>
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

          <!-- Harita Görünümü -->
          <div v-show="selectedGridLayout === 'map'" class="flex-1 w-full p-4 mt-0 min-h-[500px]">
            <div id="prodecer_map" class="w-full h-full rounded-2xl border border-slate-300 shadow-sm z-0"></div>
          </div>

          <!-- Grid Görünümü -->
          <div v-show="selectedGridLayout !== 'map'" class="grid gap-4 p-4 mt-0 transition-all duration-500" :class="activeGridClass">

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
            <template v-else-if="displayedProducers.length > 0">
              <div v-for="prodecer in displayedProducers" :key="prodecer.id">
                <div class="bg-white rounded-2xl border border-slate-200  hover:shadow-lg hover:border-slate-300 transition-all duration-300 group/card relative overflow-hidden cursor-pointer">

                  <!-- BİZE İLETTİĞİNİZ ÜRÜN RESMİ (HOVER) KODU -->
                  <div @click="toggleProcess(prodecer.id)" class="border-b border-slate-200 hover:border-slate-300 rounded-xl rounded-b-none overflow-hidden relative cursor-pointer">
                    <!-- İLK RESİM: Sadece 2. resim varsa hover durumunda gizle -->
                    <div class="product-wrapper z-0">
                      <img v-lazy="prodecer.src" class=" inset-0 w-full transition-opacity duration-500">


                      <!-- Premium ve Puan Rozetleri (Madde 7) -->
                      <div class="absolute top-3 right-3  z-10">
                        <Checkbox v-model="filtre.processList" :inputId="'check-' + prodecer.id" name="prodecerCheck" :value="prodecer.id" @click.stop/>
                      </div>
                      <div v-if="prodecer.is_premium" class="absolute bottom-3 left-3 bg-gradient-to-r from-amber-400 to-orange-500 text-white text-[0.65rem] font-bold px-2 py-1 rounded-lg shadow-sm flex items-center gap-1 z-10">
                        <i class="fa-solid fa-crown"></i> Premium
                      </div>
                      <div v-if="prodecer.is_sponsor" class="absolute top-3 left-3 bg-gradient-to-r from-blue-400 to-blue-500 text-white text-[0.65rem] font-bold px-2 py-1 rounded-lg shadow-sm flex items-center gap-1 z-10">
                        <i class="fa-solid fa-crown"></i> Sponsor
                      </div>

                      <div class="absolute bottom-3 right-3 bg-white/90 backdrop-blur-sm text-slate-700 text-[0.7rem] font-bold px-2 py-1 rounded-lg shadow-sm flex items-center gap-1 z-10">
                        <i class="fa-solid fa-star text-amber-400"></i> {{ prodecer.rating || '4.8' }}
                      </div>
                    </div>

                  </div>

                  <div class="px-3 py-2 relative">
                    <h3 class="font-bold text-slate-700 text-[0.95rem] mt-[2px] group-hover/card:text-[#20a8e1] transition-colors">
                      {{ prodecer.name }}</h3>
                    <small class="text-xs text-slate-400 font-medium">{{ prodecer.town_name }} /
                      {{ prodecer.city_name }} / {{ prodecer.country_name }}</small>

                    <div class="absolute top-1 right-1 z-10">
                      <Button icon="pi pi-eye" label="Detay" severity="contrast" @click="goToDetail(prodecer.id)" size="small" rounded/>
                    </div>
                  </div>

                  <div class="grid gap-4 grid-cols-3 p-4">
                    <div class="text-center">
                      <div>
                        <i class="fa-light fa-store text-slate-400 group-hover:text-[#20a8e1]/80 text-[1.2rem] transition-colors duration-300"></i>
                      </div>
                      {{ prodecer.seller_count }}
                    </div>
                    <div class="text-center">
                      <div>
                        <i class="fa-light fa-couch text-slate-400 group-hover:text-[#20a8e1]/80 text-[1.2rem] transition-colors duration-300"></i>
                      </div>
                      {{ prodecer.product_count }}
                    </div>
                    <div class="text-center">
                      <div>
                        <i class="fa-light fa-eye text-slate-400 group-hover:text-[#20a8e1]/80 text-[1.2rem] transition-colors duration-300"></i>
                      </div>
                      {{ prodecer.special_product_count }}
                    </div>
                  </div>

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
