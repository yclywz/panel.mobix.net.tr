<script setup>
    import {Head} from '@inertiajs/vue3';
    import AdminLayout from '@/Pages/AdminLayout.vue';
    import {ref, reactive, onMounted, computed, nextTick, watch} from 'vue';
    import axios from 'axios';

    import InputText from 'primevue/inputtext';

    defineOptions({layout: AdminLayout});
    import ProgressBar from 'primevue/progressbar';
    import Paginator from 'primevue/paginator';

    onMounted(() => {
        getList();
    })

    const isFilterOpen = ref(false);
    const toggleFilter = () => {
        isFilterOpen.value = !isFilterOpen.value;
    };

    const search = ref();

    const list = reactive({
        apilist: []
    })

    const getList = async (page = 1) => {
        try {
            const response = await axios.post('/integration/instagram/get-api-token-list', {
                page : page
            });
            list.apilist = response.data;
        } catch (error) {
            console.error('API listesi alınamadı:', error);
        }
    }

    const onPageChange = (event) => {
        const pages = event.page + 1
        getList(pages)
    }

    const progressBar = (usage, amaunt) => {
        if (!amaunt || amaunt <= 0) return 0;
        const percentage = (usage / amaunt) * 100;
        return Math.min(100, Math.max(0, Math.round(percentage)));
    };

    // Her item için hesaplanmış değerleri tek seferde üret
    const itemsWithProgress = computed(() => {
        if (!list.apilist?.data) return [];
        return list.apilist.data.map(item => ({
            ...item,
            progress: progressBar(item.usage, item.amount)
        }));
    });
</script>
<template>

    <div class="flex flex-1 w-full bg-slate-50 overflow-hidden relative">

        <!-- Sol Filtre Menüsü -->
        <div class="h-full shrink-0 bg-white transition-all duration-300 ease-in-out flex flex-col z-30 border-slate-200 border rounded-xl" :class="isFilterOpen ? 'w-64 opacity-100 border-r absolute xl:relative left-0 shadow-[4px_0_24px_rgba(0,0,0,0.1)] xl:shadow-none' : 'w-0 opacity-0 absolute xl:relative left-0 xl:w-64 xl:opacity-100 border-r-0 xl:border-r overflow-hidden'" @mouseleave="isFilterOpen = false">

            <div class="p-4 w-64 border-b border-slate-100 flex justify-between  items-center shrink-0">
                <div class="font-bold text-slate-700 uppercase tracking-wider w-full">
                    <InputText type="text" v-model="search" class="w-full" placeholder="Arama" size="small" />
                </div>
                <button @click="isFilterOpen = false" class="xl:hidden text-slate-400 hover:text-red-500 transition-colors w-6 h-6 flex justify-center items-center rounded-full hover:bg-red-50">
                    <i class="pi pi-times"></i>
                </button>
            </div>

            <div class="p-4 w-64 flex-1 overflow-y-auto">
                asd
            </div>
        </div>



        <!-- Orta / Sağ Alan: Ürünler Bölümü -->

        <div class="flex-1 flex flex-col h-full overflow-hidden transition-all duration-300 pb-[100px] lg:pb-0">
            <div class="p-4 ml-4 mr-4 bg-white border border-slate-200 shrink-0 mb-4 z-10 border rounded-xl" >
                <!-- Filtre butonu XL ve sonrasında gizli -->

                <div class="flex flex-1 w-full items-center justify-between-">
                    <button @click="toggleFilter"
                            class="xl:hidden w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 mr-4 border shadow-sm group"
                            :class="isFilterOpen ? 'bg-gradient-to-br from-[#20a8e1]/10 to-transparent text-[#20a8e1] border-[#20a8e1]/20' : 'bg-slate-50 text-slate-500 border-slate-200 hover:text-[#20a8e1] hover:border-[#20a8e1]/30 hover:bg-[#20a8e1]/5'">
                        <i class="pi pi-filter text-lg transition-transform duration-300 group-hover:scale-110"></i>
                    </button>
                    <div>
                        sadasd
                    </div>
                </div>
            </div>

            <div ref="scrollContainer" class="flex-1 overflow-y-auto custom-scrollbar bg-slate-50/50 flex flex-col relative z-0">
                <div class="grid gap-4 p-4 pt-0 grid-cols-1 lg:grid-cols-3 transition-all duration-500">
                    <div v-for="item in itemsWithProgress" :key="item.id"  class="bg-white rounded-2xl border border-slate-200 hover:shadow-lg hover:border-slate-300 transition-all duration-300 group/card relative overflow-hidden cursor-pointer p-4 flex flex-col gap-3 relative" >

                        <div v-if="item.tenant_id == 0" class="absolute top-3 right-3 bg-gradient-to-r from-amber-400 to-orange-500 text-white text-[0.65rem] font-bold px-2 py-1 rounded-lg shadow-sm flex items-center gap-1 z-10">ORTAK</div>

                        <!-- Üst kısım: hesap adı + api key -->
                        <div class="flex flex-col gap-1">
                            <div class="text-sm font-semibold text-slate-800 truncate">
                                {{ item.account }}
                            </div>
                            <div class="text-xs text-slate-400 font-mono truncate bg-slate-50 rounded-md px-2 py-1 w-fit">
                                {{ item.api_key }}
                            </div>
                        </div>

                        <!-- Alt kısım: kullanım + progress bar -->
                        <div class="flex flex-col gap-2 mt-auto">
                            <div class="flex items-baseline justify-between text-sm">
                            <span class="font-medium text-slate-700">
                                {{ item.usage.toFixed(2) }}$
                            </span>
                                <span class="text-slate-400">
                                {{ item.amount.toFixed(2) }}$
                            </span>
                            </div>

                            <div class="flex items-center gap-2">
                                <ProgressBar :value="item.progress" :show-value="false" class="flex-1 !h-2 !bg-slate-100 !rounded-full" />
                                <span class="text-xs font-semibold min-w-[2.5rem] text-right"
                                    :class="{
                                    'text-emerald-600': item.progress < 60,
                                    'text-amber-600': item.progress >= 60 && item.progress < 85,
                                    'text-red-600': item.progress >= 85
                                }"
                                >
                                %{{ item.progress }}
                            </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="p-4 ml-4 mr-4 bg-white border border-slate-200 rounded-xl" v-if="list.apilist.total > 0 && selectedGridLayout !== 'map'">
                <Paginator
                    :rows="list.apilist.per_page"
                    :totalRecords="list.apilist.total"
                    :first="(list.apilist.current_page - 1) * list.apilist.per_page"
                    @page="onPageChange"
                    template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink JumpToPageDropdown CurrentPageReport"
                    currentPageReportTemplate="{first} - {last} arası gösteriliyor (Toplam: {totalRecords})"
                    class="!bg-transparent"
                />
            </div>
        </div>

    </div>

</template>
