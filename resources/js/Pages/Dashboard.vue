<script setup>
import AdminLayout from '../Pages/AdminLayout.vue';
import { Head } from '@inertiajs/vue3';
import { ref } from 'vue';
import Carousel from 'primevue/carousel';
import Breadcrumb from 'primevue/breadcrumb'

defineOptions({ layout: AdminLayout });

const props = defineProps({
    exchangeRates: Array,
    mobixStatistics : Object
})


const widgets = ref([
    { id: 'stats', title: 'İstatistikler', bg : 'bg-white shadow-md' },
    { id: 'orders', title: 'Siparişler' , bg : 'bg-transparent' },
    { id: 'cards', title: 'Kredi Kartlarım', bg : 'bg-white shadow-md' },
    { id: 'actions', title: 'Hızlı İşlemler', bg : 'bg-transparent' },
    { id: 'market', title: 'Döviz / Altın Piyasası', bg : 'bg-white shadow-md' }
]);

const responsiveOptions = ref([
    { breakpoint: '1900px', numVisible: 4, numScroll: 1 },
    { breakpoint: '1899px', numVisible: 3, numScroll: 1 },
    { breakpoint: '1499px', numVisible: 2, numScroll: 1 },
    { breakpoint: '1299px', numVisible: 1, numScroll: 1 },
]);

const stats = ref([
    { title: 'Üretici', value: props.mobixStatistics?.prodecer, icon: 'fad fa-industry-alt', color: 'border-emerald-500 text-emerald-600', iconBg: 'bg-emerald-500 text-white' },
    { title: 'Bayi', value: props.mobixStatistics?.seller, icon: 'fad fa-store', color: 'border-blue-500 text-blue-600', iconBg: 'bg-blue-500 text-white' },
    { title: 'Ürün', value: props.mobixStatistics?.product, icon: 'fad fa-couch', color: 'border-amber-400 text-amber-500', iconBg: 'bg-amber-400 text-white' },
    { title: 'Ürün Resim', value: props.mobixStatistics?.product_count, icon: 'fad fa-image', color: 'border-slate-800 text-slate-800', iconBg: 'bg-slate-800 text-white' }
]);



const home = ref({
    icon: 'pi pi-home'
});
const breadcrumbs = ref([
    { label: 'İstatistikler' },
]);

const orderTab = ref('Teklif');
const cardTab = ref('Varlıklarım');
</script>

<template>
    <Head title="Dashboard">
        <link rel="stylesheet" href="assets/css/dashboard.css">
        <meta name="description" content="Dashboard sayfası açıklaması">
        <meta name="keywords" content="dashboard, istatistik, bayi">
        <meta name="author" content="Mobixsys">
    </Head>

  <div class="h-full flex flex-col bg-slate-50/50 p-2 dashboard-carousel-wrapper w-full">
    <Carousel :value="widgets" :numVisible="5" :numScroll="1" :responsiveOptions="responsiveOptions" circular class="h-full custom-carousel w-full" :showNavigators="false">
        <template #item="slotProps">
            <div class="h-full px-4 flex flex-col pt-2 rounded-xl" :class="slotProps.data.bg">
                <h3 class="text-sm font-bold text-slate-700 mb-6 px-1">{{ slotProps.data.title }}</h3>

                <div class="flex-1 overflow-y-auto overflow-x-hidden px-1 custom-scrollbar pb-10">

                    <!-- 1. İstatistikler -->
                    <div v-if="slotProps.data.id === 'stats'" class="flex flex-col space-y-4">
                        <div v-for="stat in stats" :key="stat.title" class="bg-white rounded-xl border-1 p-4 flex justify-between items-center shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow" :class="stat.color">
                            <div class="absolute left-0 top-0 bottom-0 w-1.5" :class="stat.iconBg"></div>
                            <div class="pl-2">
                                <p class="text-xs font-semibold text-slate-500 mb-1">{{ stat.title }}</p>
                                <div class="flex items-center space-x-1">
                                    <p class="text-xl font-bold" :class="stat.color.split(' ')[1]">{{ new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0 }).format(stat.value) }}</p>
                                </div>
                            </div>
                            <div class="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 shadow-sm" :class="stat.iconBg">
                                <i :class="stat.icon" class="text-lg"></i>
                            </div>
                        </div>
                    </div>

                    <!-- 2. Siparişler -->
                    <div v-else-if="slotProps.data.id === 'orders'" class="flex flex-col">
                        <div class="flex border-b border-slate-200 text-xs font-medium text-slate-400 mb-4">
                            <div @click="orderTab = 'Teklif'" class="py-2 flex-1 text-center cursor-pointer transition-colors" :class="orderTab === 'Teklif' ? 'text-indigo-600 border-b-2 border-indigo-600 font-bold' : 'hover:text-slate-600'">Teklif</div>
                            <div @click="orderTab = 'Onay'" class="py-2 flex-1 text-center cursor-pointer transition-colors" :class="orderTab === 'Onay' ? 'text-indigo-600 border-b-2 border-indigo-600 font-bold' : 'hover:text-slate-600'">Onay</div>
                            <div @click="orderTab = 'Ödeme'" class="py-2 flex-1 text-center cursor-pointer transition-colors" :class="orderTab === 'Ödeme' ? 'text-indigo-600 border-b-2 border-indigo-600 font-bold' : 'hover:text-slate-600'">Ödeme</div>
                            <div @click="orderTab = 'Onay2'" class="py-2 flex-1 text-center cursor-pointer transition-colors" :class="orderTab === 'Onay2' ? 'text-indigo-600 border-b-2 border-indigo-600 font-bold' : 'hover:text-slate-600'">Onay</div>
                        </div>

                        <div v-if="orderTab === 'Teklif'" class="bg-white rounded-xl shadow-sm border border-slate-100 p-6 text-center text-sm font-medium text-slate-600 leading-relaxed mb-6">
                            4000 - Süper Şube<br>
                            Güncel Müşteri Durumu<br>
                            Süper Şube Müşterisi
                        </div>
                        <div v-if="orderTab === 'Onay'" class="bg-white rounded-xl shadow-sm border border-slate-100 p-6 text-center text-sm font-medium text-slate-600 leading-relaxed mb-6">
                            test<br>
                            Güncel Müşteri Durumu<br>
                            Süper Şube Müşterisi
                        </div>

                        <div class="flex justify-between items-center text-xs font-bold text-slate-400 mt-auto">
                            <span>Gerçekleşen Hedefler</span>
                            <span class="text-slate-700 text-base">0</span>
                        </div>
                    </div>

                    <!-- 3. Kredi Kartlarım -->
                    <div v-else-if="slotProps.data.id === 'cards'" class="flex flex-col">
                        <div class="flex border-b border-slate-200 text-xs font-medium text-slate-400 mb-6">
                            <div @click="cardTab = 'Varlıklarım'" class="py-2 flex-1 text-center cursor-pointer transition-colors" :class="cardTab === 'Varlıklarım' ? 'text-indigo-600 border-b-2 border-indigo-600 font-bold' : 'hover:text-slate-600'">Varlıklarım</div>
                            <div @click="cardTab = 'Borçlarım'" class="py-2 flex-1 text-center cursor-pointer transition-colors" :class="cardTab === 'Borçlarım' ? 'text-indigo-600 border-b-2 border-indigo-600 font-bold' : 'hover:text-slate-600'">Borçlarım</div>
                        </div>

                        <!-- Credit Card -->
                        <div class="bg-slate-900 rounded-2xl p-5 text-white shadow-xl relative overflow-hidden mb-12 transform hover:scale-[1.02] transition-transform duration-300">
                            <div class="absolute -right-10 -top-10 w-32 h-32 bg-slate-800 rounded-full opacity-50"></div>

                            <div class="flex justify-between items-start mb-6 relative z-10">
                                <span class="text-lg font-bold tracking-widest uppercase">ZİRAAT</span>
                                <span class="text-[10px] font-semibold tracking-wider">bankkart</span>
                            </div>

                            <div class="w-10 h-7 bg-gradient-to-r from-yellow-200 to-yellow-500 rounded mb-4 relative z-10 shadow-sm"></div>

                            <div class="text-sm font-mono tracking-[0.2em] mb-4 text-slate-200 relative z-10">
                                •••• •••• •••• 1234
                            </div>

                            <div class="flex justify-between items-end relative z-10">
                                <span class="text-[9px] text-slate-400 font-semibold tracking-wider uppercase">ComboKart</span>
                                <span class="text-xs font-bold italic text-slate-300">VISA</span>
                            </div>
                        </div>

                        <div class="text-center text-slate-400 mb-8 mt-4">
                            <i class="pi pi-credit-card text-3xl mb-2 text-slate-300"></i>
                            <p class="text-[10px] font-medium">Kredi kartınız bulunmamaktadır.</p>
                        </div>

                        <button class="w-full bg-red-500 hover:bg-red-600 text-white text-xs font-bold py-3.5 rounded-full flex items-center justify-center space-x-2 transition-colors shadow-md shadow-red-500/20 mt-auto">
                            <i class="pi pi-check-circle"></i>
                            <span>Kart Başvurusu Yap</span>
                        </button>
                    </div>

                    <!-- 4. Hızlı İşlemler -->
                    <div v-else-if="slotProps.data.id === 'actions'" class="grid grid-cols-2 gap-4">
                        <button class="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-6 flex flex-col items-center justify-center text-slate-500 hover:text-indigo-600 transition-all shadow-sm group">
                            <i class="pi pi-cog text-3xl mb-3 text-slate-400 group-hover:text-indigo-500 transition-colors"></i>
                            <span class="text-xs font-semibold">Site Ayarları</span>
                        </button>
                        <button class="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-6 flex flex-col items-center justify-center text-slate-500 hover:text-indigo-600 transition-all shadow-sm group">
                            <i class="pi pi-plus text-3xl mb-3 text-slate-400 group-hover:text-indigo-500 transition-colors"></i>
                            <span class="text-xs font-semibold">Ekle</span>
                        </button>
                    </div>

                    <!-- 5. Döviz / Altın Piyasası -->
                    <div v-else-if="slotProps.data.id === 'market'" class="flex flex-col">
                        <div class="flex justify-end text-[10px] font-bold text-slate-400 mb-3 px-2">
                            <span class="w-16 text-right mr-4">Alış</span>
                            <span class="w-16 text-right">Satış</span>
                        </div>

                        <div class="flex flex-col space-y-1">
                            <div v-for="item in exchangeRates" :key="item.name" class="flex items-center justify-between py-3.5 border-b border-slate-100 hover:bg-white px-2 rounded-lg transition-colors cursor-pointer">
                                <div class="flex items-center w-28 shrink-0">
                                    <div class="w-6 flex justify-center mr-2">
                                        <i :class="[item.icon, item.iconColor ? item.iconColor : 'text-slate-500']" class="text-sm font-bold"></i>
                                    </div>
                                    <span class="text-xs font-semibold text-slate-700 truncate">{{ item.currency_statement }}</span>
                                </div>
                                <div class="flex-1 flex justify-end items-center">
                                    <span class="text-xs font-bold text-slate-700 w-16 text-right mr-4">{{ new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY',minimumFractionDigits: 2 }).format(item.buying) }}</span>
                                    <span class="text-xs font-bold text-slate-800 w-16 text-right">{{ new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY',minimumFractionDigits: 2 }).format(item.sales) }}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </template>
    </Carousel>
  </div>
</template>
