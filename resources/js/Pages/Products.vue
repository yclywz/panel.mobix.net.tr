<script setup>
import AdminLayout from '../Pages/AdminLayout.vue';
import { Head } from '@inertiajs/vue3';
import { ref, reactive, onMounted, computed } from 'vue';

import Select from 'primevue/select';
import FloatLabel from 'primevue/floatlabel';
import InputText from 'primevue/inputtext';
import ToggleButton from 'primevue/togglebutton';
import axios from 'axios';
import { useUrl } from '@/plugins/vueUrl.js'


const { urlParams, urlGet, urlSet, urlRemove, urlAll, urlWatch } = useUrl()

defineOptions({ layout: AdminLayout });

// Filtre menüsünün açık/kapalı durumu
const isFilterOpen = ref(false);

const toggleFilter = () => {
    isFilterOpen.value = !isFilterOpen.value;
};

// Kategori Filtreleme State'leri
const filtre = reactive({
    search : '',
    orderBy : [
        { value : 'id@desc' , name : 'En son eklenen'},
        { value : 'id@asc' , name : 'İlk eklenen'},
        { value : 'seller_count@desc' , name : 'En çok bayi olan'},
        { value : 'seller_count@asc' , name : 'En az bayi olan'},
    ],
    showDeletedManufacturers: false,
    selectOrderBy : 'id@desc',
    selectedMainCategory: null,
    selectedSubCategory: null,
    categoryList: [],
    categorySubList: []
});

// URL'yi güncelleyen fonksiyon
const updateUrl = () => {
    urlSet({
        q: filtre.search ? filtre.search.trim() : null,
        category_id: filtre.selectedMainCategory ? filtre.selectedMainCategory.id : null,
        category_sub_id: filtre.selectedSubCategory ? filtre.selectedSubCategory.id : null,
        order: filtre.selectOrderBy
    }, { history: 'replace' });
};

// SAHTE VERİLER (API yerine)
const fakeMainCategories = [
    { id: 1, name: 'Elektronik' },
    { id: 2, name: 'Mobilya' },
    { id: 3, name: 'Giyim' }
];

const fakeSubCategories = {
    1: [
        { id: 4, name: 'Akıllı Telefon' },
        { id: 5, name: 'Bilgisayar' },
        { id: 6, name: 'Televizyon' }
    ],
    2: [
        { id: 7, name: 'Koltuk Takımı' },
        { id: 8, name: 'Yemek Odası' },
        { id: 9, name: 'Yatak Odası' }
    ],
    3: [
        { id: 10, name: 'Erkek Giyim' },
        { id: 11, name: 'Kadın Giyim' },
        { id: 12, name: 'Çocuk Giyim' }
    ]
};

// Sayfa yüklendiğinde Ana Kategorileri Çek ve URL'ye bak
onMounted(async () => {
    const getCategoryID = urlGet('category_id', null, 'number');
    const subId = urlGet('category_sub_id', null, 'number');
    const orderParam = urlGet('order', 'id@desc');
    const searchParam = urlGet('q', '');

    filtre.selectOrderBy = orderParam;
    filtre.search = searchParam;

    await fetchCategories(getCategoryID, subId)
});

const fetchCategories = async (getCategoryID = null, subId = null) => {
    const response = await axios.post('/mobix/mx-category-list');
    filtre.categoryList = [{ id: null, name: 'Tüm Kategoriler' }, ...response.data];

    if (getCategoryID) {
        const foundMain = filtre.categoryList.find(c => c.id === getCategoryID);
        if (foundMain) {
            filtre.selectedMainCategory = foundMain;
            // Alt kategorileri çek ve sub id'sini gönder
            await fetchSubCategories(subId);
        } else {
            filtre.selectedMainCategory = filtre.categoryList[0]; // Tüm Kategoriler
        }
    } else {
        filtre.selectedMainCategory = filtre.categoryList[0]; // Tüm Kategoriler
    }
}

// Ana Kategori Seçildiğinde Alt Kategorileri Çek
const fetchSubCategories = async (preselectedSubId = null) => {
    // Olay (Event) parametresi geldiyse, preselectedSubId string değil obje olur. Temizleyelim.
    if (typeof preselectedSubId === 'object') {
        preselectedSubId = null;
    }

    // Önceki alt kategori seçimini temizle
    filtre.selectedSubCategory = null;
    filtre.categorySubList = [];

    if (!filtre.selectedMainCategory || filtre.selectedMainCategory.id === null) {
        updateUrl();
        return;
    }

    try {
        const response = await axios.post('/mobix/mx-category-sub-list', { category_id: filtre.selectedMainCategory.id });
        filtre.categorySubList = [{ id: null, name: 'Tüm Alt Kategoriler' }, ...response.data];

        // URL'den gelen subId varsa onu seç
        if (preselectedSubId) {
            const foundSub = filtre.categorySubList.find(c => c.id === preselectedSubId);
            if (foundSub) {
                filtre.selectedSubCategory = foundSub;
            } else {
                filtre.selectedSubCategory = filtre.categorySubList[0]; // Tüm Alt Kategoriler
            }
        } else {
            filtre.selectedSubCategory = filtre.categorySubList[0]; // Tüm Alt Kategoriler
        }
    } catch (error) {
        console.error("Alt kategoriler yüklenemedi", error);
    }

    updateUrl(); // Seçimler değişti, URL'yi güncelle
};

// Alt kategori değiştiğinde sadece URL'yi güncelle
const onSubCategoryChange = () => {
    updateUrl();
};

// Rozetleri Temizleme (Badge Clear) Fonksiyonları
const clearMainCategory = () => {
    filtre.selectedMainCategory = filtre.categoryList[0] || { id: null, name: 'Tüm Kategoriler' };
    filtre.selectedSubCategory = null;
    filtre.categorySubList = [];
    updateUrl();
};

const clearSubCategory = () => {
    filtre.selectedSubCategory = filtre.categorySubList[0] || { id: null, name: 'Tüm Alt Kategoriler' };
    updateUrl();
};

const clearSearch = () => {
    filtre.search = '';
    updateUrl();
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

// Örnek Ürün Verileri (Kategori ID'leri ile zenginleştirildi)
// Varsayılan seeder verilerine göre: Elektronik(1), Mobilya(2), Giyim(3)
const allProducts = ref([
    { id: 1, name: 'Modern Koltuk', image1: '1.webp', image2: '2.webp', main_category_id: 2, sub_category_id: 7, seller_count: 5 },
    { id: 2, name: 'Tekli Berjer', image1: '1.webp', image2: null, main_category_id: 2, sub_category_id: 7, seller_count: 2 },
    { id: 3, name: 'Ahşap Sehpa', image1: '1.webp', image2: '2.webp', main_category_id: 2, sub_category_id: 8, seller_count: 12 },
    { id: 4, name: 'Şık Kitaplık', image1: '1.webp', image2: '2.webp', main_category_id: 2, sub_category_id: 9, seller_count: 8 },
    { id: 5, name: 'Akıllı Telefon', image1: '1.webp', image2: null, main_category_id: 1, sub_category_id: 4, seller_count: 45 },
    { id: 6, name: 'Kumaş Kanepe', image1: '1.webp', image2: '2.webp', main_category_id: 2, sub_category_id: 7, seller_count: 3 },
]);

// Filtrelenmiş Ürünleri Döndüren Computed Property
const filteredProducts = computed(() => {
    let result = allProducts.value.filter(product => {
        // Arama (Search) filtresi
        if (filtre.search && filtre.search.trim() !== '') {
            const searchTerm = filtre.search.toLowerCase().trim();
            if (!product.name.toLowerCase().includes(searchTerm)) {
                return false;
            }
        }

        // Alt kategori seçiliyse (ve 'Tüm Alt Kategoriler' değilse) sadece ona uyanları göster
        if (filtre.selectedSubCategory && filtre.selectedSubCategory.id !== null) {
            return product.sub_category_id === filtre.selectedSubCategory.id;
        }

        // Sadece Ana Kategori seçiliyse (ve 'Tüm Kategoriler' değilse) ona ait olanları göster
        if (filtre.selectedMainCategory && filtre.selectedMainCategory.id !== null) {
            return product.main_category_id === filtre.selectedMainCategory.id;
        }

        // Hiçbiri seçili değilse hepsini göster
        return true;
    });

    // Sıralama (Order By)
    if (filtre.selectOrderBy === 'id@desc') {
        result.sort((a, b) => b.id - a.id);
    } else if (filtre.selectOrderBy === 'id@asc') {
        result.sort((a, b) => a.id - b.id);
    } else if (filtre.selectOrderBy === 'seller_count@desc') {
        result.sort((a, b) => b.seller_count - a.seller_count);
    } else if (filtre.selectOrderBy === 'seller_count@asc') {
        result.sort((a, b) => a.seller_count - b.seller_count);
    }

    return result;
});
</script>

<template>
    <Head title="Ürünler" />

    <div class="flex h-full w-full bg-slate-50 overflow-hidden relative">

        <!-- Sol Filtre Menüsü -->
        <!-- Kapalıyken 0 width alır, açıldığında veya ekran XL ve üzeriyse 64 width (256px) alır -->
        <div class="h-full shrink-0 bg-white border-slate-200 transition-all duration-300 ease-in-out flex flex-col z-20 shadow-[4px_0_24px_rgba(0,0,0,0.03)]"
             :class="isFilterOpen ? 'w-64 opacity-100 border-r' : 'w-0 opacity-0 xl:w-64 xl:opacity-100 border-r-0 xl:border-r overflow-hidden'"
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
                    <label class="block text-xs font-semibold text-slate-500 mb-2" for="on_label">Arama</label>
                    <InputText id="on_label" class="w-full" v-model="filtre.search" @input="debouncedSearch" />
                </div>

                <div class="mb-5">
                    <label class="block text-xs font-semibold text-slate-500 mb-2">Sıralama</label>
                    <Select v-model="filtre.selectOrderBy"
                            :options="filtre.orderBy"
                            optionLabel="name"
                            optionValue="value"
                            placeholder="Sıralama Seçiniz"
                            class="w-full text-sm"
                            @change="updateUrl" />
                </div>

                <div class="mb-5">
                    <label class="block text-xs font-semibold text-slate-500 mb-2">Ana Kategori</label>
                    <Select v-model="filtre.selectedMainCategory"
                            :options="filtre.categoryList"
                            optionLabel="name"
                            filter
                            placeholder="Ana Kategori Seçiniz"
                            class="w-full text-sm"
                            @change="fetchSubCategories" />
                </div>

                <div class="mb-5">
                    <label class="block text-xs font-semibold text-slate-500 mb-2">Alt Kategori</label>
                    <Select v-model="filtre.selectedSubCategory"
                            :options="filtre.categorySubList"
                            optionLabel="name"
                            filter
                            placeholder="Alt Kategori Seçiniz"
                            class="w-full text-sm"
                            :disabled="filtre.categorySubList.length === 0"
                            @change="onSubCategoryChange" />
                </div>

                <!-- Buraya daha sonra fiyat, marka vb. diğer filtreler eklenebilir -->

                <div>
                    <ToggleButton
                        v-model="filtre.showDeletedManufacturers"
                        class="w-full transition-all duration-300"
                        :style="filtre.showDeletedManufacturers
                            ? 'background-color: #ef4444 !important; border-color: #ef4444 !important; color: white !important;'
                            : 'background-color: #f1f5f9 !important; border-color: #e2e8f0 !important; color: #475569 !important;'"
                        :pt="{ label: { style: 'font-size: 0.85rem; font-weight: 500;' } }"
                        onLabel="Silinecek üretici gösterme"
                        offLabel="Silinecek üretici göster"
                    />
                </div>
            </div>
        </div>

        <!-- Orta / Sağ Alan: Ürünler Bölümü -->
        <div class="flex-1 flex flex-col h-full overflow-hidden transition-all duration-300">

            <!-- Üst Bar (Filtre Butonu ve Başlık) -->
            <div class="p-4 bg-white border-b border-slate-200 shrink-0 z-10 shadow-sm relative"
                 :class="((filtre.selectedMainCategory && filtre.selectedMainCategory.id !== null) || (filtre.search && filtre.search.trim() !== '')) ? 'flex items-center' : 'flex items-center xl:hidden'">
                <!-- Filtre butonu XL ve sonrasında gizli -->
                <button @click="toggleFilter"
                        class="xl:hidden w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 mr-4 border shadow-sm group"
                        :class="isFilterOpen ? 'bg-gradient-to-br from-[#20a8e1]/10 to-transparent text-[#20a8e1] border-[#20a8e1]/20' : 'bg-slate-50 text-slate-500 border-slate-200 hover:text-[#20a8e1] hover:border-[#20a8e1]/30 hover:bg-[#20a8e1]/5'">
                    <i class="pi pi-filter text-lg transition-transform duration-300 group-hover:scale-110"></i>
                </button>
                <div class="flex flex-col w-full">
                    <!-- Rozetler (Badges) Alanı -->
                    <div class="flex items-center flex-wrap gap-2 mb-1" v-if="(filtre.selectedMainCategory && filtre.selectedMainCategory.id !== null) || (filtre.search && filtre.search.trim() !== '')">

                        <!-- Arama Rozeti -->
                        <span v-if="filtre.search && filtre.search.trim() !== ''" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[0.75rem] font-bold bg-amber-50 text-amber-600 border border-amber-200 shadow-sm">
                            "{{ filtre.search }}" aranıyor
                            <button @click="clearSearch" class="hover:bg-red-500 hover:text-white rounded-full w-4 h-4 flex items-center justify-center transition-colors">
                                <i class="pi pi-times text-[0.5rem]"></i>
                            </button>
                        </span>

                        <!-- Ana Kategori Rozeti -->
                        <span v-if="filtre.selectedMainCategory && filtre.selectedMainCategory.id !== null" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[0.75rem] font-bold bg-[#20a8e1]/10 text-[#20a8e1] border border-[#20a8e1]/20 shadow-sm">
                            {{ filtre.selectedMainCategory.name }}
                            <button @click="clearMainCategory" class="hover:bg-red-500 hover:text-white rounded-full w-4 h-4 flex items-center justify-center transition-colors">
                                <i class="pi pi-times text-[0.5rem]"></i>
                            </button>
                        </span>

                        <!-- Alt Kategori Rozeti -->
                        <span v-if="filtre.selectedSubCategory && filtre.selectedSubCategory.id !== null" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[0.75rem] font-bold bg-indigo-50 text-indigo-600 border border-indigo-100 shadow-sm">
                            {{ filtre.selectedSubCategory.name }}
                            <button @click="clearSubCategory" class="hover:bg-red-500 hover:text-white rounded-full w-4 h-4 flex items-center justify-center transition-colors">
                                <i class="pi pi-times text-[0.5rem]"></i>
                            </button>
                        </span>
                    </div>
                </div>
            </div>

            <!-- Ürün Grid Alanı -->
            <div class="flex-1 overflow-y-auto custom-scrollbar bg-slate-50/50">
                <div class="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 p-4">

                    <div v-for="product in filteredProducts" :key="product.id">
                        <div class="bg-white rounded-2xl border border-slate-200/60 p-2 shadow-sm hover:shadow-lg transition-all duration-300 group/card relative overflow-hidden">

                            <!-- BİZE İLETTİĞİNİZ ÜRÜN RESMİ (HOVER) KODU -->
                            <div class="product-wrapper group cursor-pointer rounded-xl overflow-hidden">
                                <!-- İLK RESİM: Sadece 2. resim varsa hover durumunda gizle -->
                                <img v-lazy="product.image1"
                                     class="absolute inset-0 transition-opacity duration-500"
                                     :class="{ 'group-hover:opacity-0': product.image2 }">

                                <!-- İKİNCİ RESİM: Eğer varsa koda ekle -->
                                <img v-if="product.image2"
                                     v-lazy="product.image2"
                                     class="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                            </div>

                            <div class="p-3">
                                <h3 class="font-bold text-slate-700 text-[0.95rem] mb-1 group-hover/card:text-[#20a8e1] transition-colors">{{ product.name }}</h3>
                                <p class="text-xs text-slate-400 font-medium">Stok Kodu: PRD-{{ product.id }}</p>
                            </div>

                        </div>
                    </div>

                </div>
            </div>

        </div>
    </div>
</template>
