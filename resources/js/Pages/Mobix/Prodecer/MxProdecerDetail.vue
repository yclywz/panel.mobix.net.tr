<script setup>
    import AdminLayout from '@/Pages/AdminLayout.vue';
    import {Head} from '@inertiajs/vue3';
    import {ref, reactive, onMounted, computed, nextTick, watch, toRefs} from 'vue';

    defineOptions({layout: AdminLayout});

    import Button from 'primevue/button';
    import Tabs from 'primevue/tabs'
    import TabList from 'primevue/tablist'
    import Tab from 'primevue/tab'
    import TabPanels from 'primevue/tabpanels'
    import TabPanel from 'primevue/tabpanel'
    import Fieldset from 'primevue/fieldset';
    import Paginator from 'primevue/paginator';
    import SplitButton from 'primevue/splitbutton';
    import {useToast} from 'primevue/usetoast';

    const toast = useToast();
    import axios from 'axios';

    import {MxMap} from '@/plugins/leaflet/index.js';

    const props = defineProps({
        detail: Object,
    })

    const {detail} = reactive(props)

    const data = reactive({
        tabs: 'detay',
    });

    const list = reactive({
        sellerProdecer: [{ total : 0}],
        ProdecerProduct: [{ total : 0}],
        ProdecerSpecialProduct: [{ total : 0}],
        ProdecerComment: [{ total : 0}],
    });


    const loading = reactive({
        seller: false,
        product : false,
        special : false,
        comment: false,
    })

    let mapInstance = null;
    onMounted(async () => {
        startMap();
    })

    const startMap = async () => {
        await nextTick();
        if (!mapInstance) {
            mapInstance = new MxMap('prodecer_map');
            mapInstance.initializeMap();

            if (detail.map_x || detail.map_y) {
                mapInstance.markerStart({lat: detail.map_x, lng: detail.map_y}, {
                    name: detail.company || detail.name,
                    address: detail.address
                }, true, 16);
            }
        }
    }

    const getSellerProdecerList = async () => {
        if (data.tabs != 'seller') {
            loading.seller = true;
            const response = await axios.post('/mobix/prodecer/get-seller-prodecer-list', {prodecer_id: detail.id});
            list.sellerProdecer = response.data.data;
            loading.seller = false;
            data.tabs = 'seller';
        }
    }

    // Ürün List
    const getProdecerProductList = async (page = 1) => {
        if (data.tabs != 'product') {
            loading.product = true;
            const response = await axios.post('/mobix/prodecer/get-prodecer-product-list', {page : page ,prodecer_id: detail.id});
            list.ProdecerProduct = response.data;
            loading.product = false;
            data.tabs = 'product';
        }
    }
    const ProductPageChange = (event) => {
        data.tabs = null;
        const page = event.page + 1;
        getProdecerProductList(page)
    }

    // Özel Ürün Listesi
    const getProdecerSpecialProductList = async (page = 1) => {
        if (data.tabs != 'special-product') {
            loading.special = true;
            const response = await axios.post('/mobix/prodecer/get-prodecer-special-product-list', {page : page ,prodecer_id: detail.id});
            list.ProdecerSpecialProduct = response.data;
            loading.special = false;
            data.tabs = 'special-product';
        }
    }

    const SpecialProductPageChange = (event) => {
        data.tabs = null;
        const page = event.page + 1;
        getProdecerSpecialProductList(page)
    }

    // Üretici Yorumları
    const getProdecerCommentList = async (page = 1) => {
        if (data.tabs != 'comment') {
            loading.comment = true;
            const response = await axios.post('/mobix/prodecer/get-prodecer-comment-list', {page : page ,prodecer_id: detail.id});
            list.ProdecerComment = response.data;
            loading.comment = false;
            data.tabs = 'comment';
        }
    }

    const locationBack = () => {
        history.back();
    }

    const getProdecerEdit = () => {
        window.location.href = `/mobix/prodecer/edit/${detail.id}`
    }

    const detail_menu = computed(() => [
        {
            label: detail.is_sponsor == 1 ? 'Sponsordan Çıkar' : 'Sponsora Ekle',
            icon: 'fa-solid fa-crown',
            command: async () => {
                const response = await axios.post('/mobix/prodecer/set-sponsor-premium-update', {
                    prodecer_id: detail.id,
                    type: 'is_sponsor',
                    value: detail.is_sponsor == 1 ? 0 : 1
                });
                detail.is_sponsor = detail.is_sponsor == 1 ? 0 : 1;
                if (detail.is_sponsor == 1) {
                    toast.add({
                        severity: 'success',
                        detail: 'Üretici sponsor olarak eklendi.',
                        life: 3000
                    });
                } else {
                    toast.add({
                        severity: 'error',
                        detail: 'Üretici sponsordan çıkarıldı',
                        life: 3000
                    });
                }
                list.ProdecerComment = response.data;
            }
        },
        {
            label: detail.is_premium == 1 ? 'Premiumdan Çıkar' : 'Premiuma Ekle',
            icon: 'fa-sharp fa-light fa-award-simple',
            command: async () => {
                const response = await axios.post('/mobix/prodecer/set-sponsor-premium-update', {
                    prodecer_id: detail.id,
                    type: 'is_premium',
                    value: detail.is_premium == 1 ? 0 : 1
                });
                detail.is_premium = detail.is_premium == 1 ? 0 : 1;
                if (detail.is_premium == 1) {
                    toast.add({
                        severity: 'success',
                        detail: 'Üretici premium olarak eklendi.',
                        life: 3000
                    });
                } else {
                    toast.add({
                        severity: 'error',
                        detail: 'Üretici premiumdan çıkarıldı',
                        life: 3000
                    });
                }
                list.ProdecerComment = response.data;
            }
        },
        {
            separator: true
        },
        {
            label: 'Sil',
            icon: 'fa-solid fa-trash',
            command: () => {
                window.location.href = 'https://vuejs.org/';
            }
        }
    ]);

</script>
<template>
    <Head :title="`${detail.name} - Üretici Detayı`"/>

    <div class="bg-white rounded-2xl overflow-hidden border border-slate-200 mb-4">

        <div class="relative h-50 bg-gradient-to-br from-slate-200 to-slate-300" style="background-image: url('/assets/images/backgrounds/dark.jpg'); background-size: cover; background-repeat: no-repeat; background-position: bottom;">
            <div v-if="detail.is_premium" class="absolute bottom-3 left-3 bg-gradient-to-r from-amber-400 to-orange-500 text-white text-[0.65rem] font-bold px-2 py-1 rounded-lg shadow-sm flex items-center gap-1 z-10">
                <i class="fa-sharp fa-light fa-award-simple"></i> Premium
            </div>

            <div v-if="detail.is_sponsor" class="absolute top-3 left-3 bg-gradient-to-r from-blue-400 to-blue-500 text-white text-[0.65rem] font-bold px-2 py-1 rounded-lg shadow-sm flex items-center gap-1 z-10">
                <i class="fa-solid fa-crown"></i> Sponsor
            </div>

            <a class="absolute top-3 right-3 h-8 bg-white hover:bg-blue-700 hover:!text-white rounded-lg border border-slate-200 flex items-center justify-center transition px-2 cursor-pointer" @click="locationBack">
                <i class="fa-solid fa-arrow-left text-slate-500 text-sm mr-2"></i> <span class="text-[12px]">Üretici Listesi</span>
            </a>

            <div class="absolute bottom-3 right-3 bg-white/90 backdrop-blur-sm text-slate-700 text-[0.7rem] font-bold px-2 py-1 rounded-lg shadow-sm flex items-center gap-1 z-10">
                <i class="fa-solid fa-star text-amber-400"></i> {{ detail.rating }}
            </div>

            <div class="absolute left-1/2 -translate-x-1/2 bottom-0 translate-y-1/2 bg-white rounded-xl border border-slate-200 shadow p-2 md:px-5 md:py-3 text-center z-10">
                <img v-lazy="detail.src" class="w-[200px] h-[150px] object-contain">
            </div>
        </div>

        <div class="pt-25 pb-6 px-4 flex flex-col md:flex-row items-center justify-between gap-6 border-b border-slate-100">

            <div class="flex flex-wrap justify-center md:justify-start gap-4 md:gap-8 order-2 md:order-1 flex-1">
                <div class="flex items-center">
                    <i class="fa-duotone fa-light fa-store text-slate-400 text-3xl md:text-[40px] mr-2 md:mr-3"></i>
                    <div class="text-left">
                        <div class="text-base md:text-lg font-semibold text-slate-800 leading-tight">
                            {{detail.seller_count}}
                        </div>
                        <span class="text-xs md:text-[14px] text-slate-400">Bayi</span>
                    </div>
                </div>
                <div class="flex items-center">
                    <i class="fa-duotone fa-light fa-couch text-slate-400 text-3xl md:text-[40px] mr-2 md:mr-3"></i>
                    <div class="text-left">
                        <div class="text-base md:text-lg font-semibold text-slate-800 leading-tight">
                            {{detail.product_count}}
                        </div>
                        <span class="text-xs md:text-[14px] text-slate-400">Ürün</span>
                    </div>
                </div>
                <div class="flex items-center">
                    <i class="fa-duotone fa-light fa-eye text-slate-400 text-3xl md:text-[40px] mr-2 md:mr-3"></i>
                    <div class="text-left">
                        <div class="text-base md:text-lg font-semibold text-slate-800 leading-tight">
                            {{detail.special_product_count}}
                        </div>
                        <span class="text-xs md:text-[14px] text-slate-400">Özel Ürün</span>
                    </div>
                </div>
            </div>

            <div class="text-center order-1 md:order-2 flex-1 md:flex-none mt-2 md:mt-0">
                <h1 class="text-xl md:text-2xl font-bold text-slate-800">{{ detail.name || 'Florenza Mobilya' }}</h1>
                <p class="text-sm text-slate-400 mt-1">{{ detail.town_name}} / {{ detail.city_name}} / {{ detail.country_name}}</p>
            </div>

            <div class="flex justify-center md:justify-end order-3 flex-1 w-full md:w-auto">
                <SplitButton label="Düzenle" @click="getProdecerEdit" :model="detail_menu" severity="warn" /><!--
                <a type="button" class="bg-blue-500 hover:bg-blue-600 text-white py-2 px-3 rounded-lg mr-1 cursor-pointer">Düzenle</a>
                <button type="button" class="bg-red-500 hover:bg-red-600 text-white py-2 px-3 rounded-lg cursor-pointer">Sil</button>-->

            </div>
        </div>
    </div>

    <Tabs value="0" class="border border-slate-200 rounded-2xl" scrollable>
        <TabList class="sticky-tablist rounded-t-2xl">
            <Tab value="0">Detay</Tab>
            <Tab value="1" @click="getSellerProdecerList()">Bayiler</Tab>
            <Tab value="2" @click="getProdecerProductList()">Ürünler</Tab>
            <Tab value="3" @click="getProdecerSpecialProductList()">Özel Ürünler</Tab>
            <Tab value="4" @click="getProdecerCommentList()">Yorumlar</Tab>
        </TabList>
        <TabPanels class="rounded-b-2xl bg-transparent">
            <TabPanel value="0">
                <div class="grid grid-cols-12 gap-4">
                    <div class="col-span-12 md:col-span-4">
                        <div class="mb-3" v-if="detail.company">
                            <div class="mb-1"><i class="fa-light fa-buildings"></i><span class="font-bold text-sm p-2">Firma Ünvanı</span></div>
                            {{ detail.company}}
                        </div>
                        <div class="grid grid-cols-2 gap-4">
                            <div class="mb-3" v-if="detail.tax_office">
                                <div class="mb-1">
                                    <i class="fa-light fa-building"></i>
                                    <span class="font-bold text-sm p-2">Vergi Dairesi</span>
                                </div>
                                {{ detail.tax_office }}
                            </div>
                            <div class="mb-3" v-if="detail.tax_number">
                                <div class="mb-1">
                                    <i class="fa-light fa-hashtag"></i>
                                    <span class="font-bold text-sm p-2">Vergi No</span>
                                </div>
                                {{ detail.tax_number }}
                            </div>
                        </div>
                        <div class="mb-3" v-if="detail.address">
                            <div class="mb-1">
                                <i class="fa-light fa-location-dot"></i><span class="font-bold text-sm p-2">Adres</span>
                            </div>
                            {{ detail.address}} {{ detail.town_name}} / {{ detail.city_name}} / {{ detail.country_name}}
                        </div>
                        <div class="mb-3" v-if="detail.phone">
                            <div class="mb-1"><i class="fa-light fa-phone"></i><span class="font-bold text-sm p-2">Telefon</span>
                            </div>
                            {{ detail.phone_code}} {{ detail.phone}}
                        </div>
                        <div class="mb-3" v-if="detail.whatsapp">
                            <div class="mb-1"><i class="fa-brands fa-whatsapp"></i><span class="font-bold text-sm p-2">Whatsapp</span>
                            </div>
                            {{ detail.whatsapp_code}} {{ detail.whatsapp}}
                        </div>
                        <div class="mb-3" v-if="detail.web">
                            <div class="mb-1">
                                <i class="fa-light fa-globe-pointer"></i><span class="font-bold text-sm p-2">Website</span>
                            </div>
                            <a :href="`http://${detail.web}`" target="_blank">{{ detail.web.replaceAll('/','') }}</a>
                        </div>
                        <div class="mb-3" v-if="detail.instagram">
                            <div class="mb-1"><i class="fa-brands fa-instagram"></i><span class="font-bold text-sm p-2">İnstagram</span>
                            </div>
                            <a :href="`http://${detail.instagram}`" target="_blank">{{ detail.instagram}}</a>
                        </div>
                        <div class="mb-3" v-if="detail.facebook">
                            <div class="mb-1"><i class="fa-brands fa-facebook"></i><span class="font-bold text-sm p-2">Facebook</span>
                            </div>
                            <a :href="`http://${detail.facebook}`" target="_blank">{{ detail.facebook}}</a>
                        </div>
                        <div class="mb-3" v-if="detail.product_site_1">
                            <div class="mb-1">
                                <i class="fa-light fa-globe-pointer"></i><span class="font-bold text-sm p-2">Ürün Sitesi</span>
                            </div>
                            <a :href="`http://${detail.product_site_1}`" target="_blank">{{
                                detail.product_site_1.replaceAll('/','') }}</a>
                        </div>
                        <div class="mb-3" v-if="detail.product_site_2">
                            <div class="mb-1">
                                <i class="fa-light fa-globe-pointer"></i><span class="font-bold text-sm p-2">Ürün Sitesi</span>
                            </div>
                            <a :href="`http://${detail.product_site_2}`" target="_blank">{{
                                detail.product_site_2.replaceAll('/','') }}</a>
                        </div>
                    </div>
                    <div class="col-span-12 md:col-span-4"></div>
                    <div class="col-span-12 md:col-span-4">
                        <div v-if="detail.map_x || detail.map_y">
                            <div id="prodecer_map" class="w-full h-full min-h-[450px] rounded-2xl border border-slate-300 shadow-sm mb-5"></div>
                            <div class="flex grid-cols-3">
                            <a :href="`https://www.google.com/maps/dir/?api=1&destination=${detail.map_x},${detail.map_y}`" target="_blank" class="bg-blue-500 hover:bg-blue-700 text-white py-2 px-3 rounded-lg mr-1 cursor-pointer text-center w-full">Google Maps</a>
                            <a :href="`https://yandex.com/maps/?rtext=~${detail.map_x},${detail.map_y}&rtt=auto`" target="_blank" class="bg-red-500 hover:bg-red-700 text-white py-2 px-3 rounded-lg mr-1 cursor-pointer text-center w-full">Yande Maps</a>
                            <a :href="`https://www.bing.com/maps/default.aspx?rtp=~pos.${detail.map_x}_${detail.map_y}`" target="_blank" class="bg-green-600 hover:bg-green-700 text-white py-2 px-3 rounded-lg mr-1 cursor-pointer text-center w-full">Bing Maps</a>
                            </div>
                        </div>

                    </div>
                </div>
            </TabPanel>
            <TabPanel value="1">
                <div v-if="loading.seller" class="w-full text-center">
                    <div class="w-full bg-gray-100 border border-gray-300 rounded-lg py-7 flex flex-col items-center justify-center gap-2">
                        <div class="animate-spin w-18 h-18 border-4 border-gray-200 border-t-indigo-500 rounded-full mx-auto"></div>
                    </div>
                </div>
                <template v-else-if="list.sellerProdecer.total > 0">
                <div class="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4">
                    <div v-for="item in data.sellerProdecer" :key="item.id">
                        {{ item.seller.name }}
                    </div>
                </div>
                </template>
                <template v-else>
                    <div class="w-full bg-gray-100 border border-gray-300 rounded-lg py-7 flex flex-col items-center justify-center gap-2">
                        <div class="mb-2"><i class="fa-duotone fa-light fa-store text-[50px]"></i></div>
                        <span class="text-[14px] font-normal">Üretici için henuz bayi eklenmemiş</span>
                    </div>
                </template>
            </TabPanel>
            <TabPanel value="2">
                <div v-if="loading.product" class="w-full text-center">
                    <div class="w-full bg-gray-100 border border-gray-300 rounded-lg py-7 flex flex-col items-center justify-center gap-2">
                        <div class="animate-spin w-18 h-18 border-4 border-gray-200 border-t-indigo-500 rounded-full mx-auto"></div>
                    </div>
                </div>
                <template v-else-if="list.ProdecerProduct.total > 0">
                    <div class="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 mb-4">
                        <div v-for="product in list.ProdecerProduct.data" :key="product.id">
                            <div class="bg-white rounded-2xl border border-slate-200 hover:shadow-lg hover:border-slate-300 transition-all duration-300 group/card relative overflow-hidden cursor-pointer">
                                <div class="product-wrapper relative">
                                    <img v-lazy="product.min_image1"
                                         class="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
                                         :class="{ 'group-hover/card:opacity-0': product.min_image2 }">
                                    <img v-if="product.min_image2" v-lazy="product.min_image2"
                                         class="absolute inset-0 w-full h-full object-cover opacity-0 group-hover/card:opacity-100 transition-opacity duration-500">
                                </div>
                                <div class="p-2">
                                    <h3 class="font-bold text-slate-700 text-[0.95rem] mb-1 group-hover/card:text-[#20a8e1] transition-colors">
                                        {{ product.name }}
                                    </h3>
                                    <small class="text-xs text-slate-400 font-medium">
                                        {{ product.category_name }} / {{ product.category_sub_name }}
                                    </small>
                                </div>
                            </div>
                        </div>
                    </div>

                    <Paginator
                        :rows="list.ProdecerProduct.per_page"
                        :totalRecords="list.ProdecerProduct.total"
                        :first="(list.ProdecerProduct.current_page - 1) * list.ProdecerProduct.per_page"
                        @page="ProductPageChange"
                        template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink"
                        class="!bg-transparent"
                    />
                </template>
                <template v-else>
                    <div class="w-full bg-gray-100 border border-gray-300 rounded-lg py-7 flex flex-col items-center justify-center gap-2">
                        <div class="mb-2"><i class="fa-duotone fa-light fa-couch text-[50px]"></i></div>
                        <span class="text-[14px] font-normal">Üretici için henuz ürün eklenmemiş</span>
                    </div>
                </template>
            </TabPanel>
            <TabPanel value="3">
                <div v-if="loading.special" class="w-full text-center">
                    <div class="w-full bg-gray-100 border border-gray-300 rounded-lg py-7 flex flex-col items-center justify-center gap-2">
                        <div class="animate-spin w-18 h-18 border-4 border-gray-200 border-t-indigo-500 rounded-full mx-auto"></div>
                    </div>
                </div>
                <template v-else-if="list.ProdecerSpecialProduct.total > 0">
                    <div class="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 mb-4">
                        <div v-for="product in list.ProdecerSpecialProduct.data" :key="product.id">
                            <div class="bg-white rounded-2xl border border-slate-200 hover:shadow-lg hover:border-slate-300 transition-all duration-300 group/card relative overflow-hidden cursor-pointer">
                                <div class="product-wrapper relative">
                                    <img v-lazy="product.min_image1"
                                         class="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
                                         :class="{ 'group-hover/card:opacity-0': product.min_image2 }">
                                    <img v-if="product.min_image2" v-lazy="product.min_image2"
                                         class="absolute inset-0 w-full h-full object-cover opacity-0 group-hover/card:opacity-100 transition-opacity duration-500">
                                </div>
                                <div class="p-2">
                                    <h3 class="font-bold text-slate-700 text-[0.95rem] mb-1 group-hover/card:text-[#20a8e1] transition-colors">
                                        {{ product.name }}
                                    </h3>
                                    <small class="text-xs text-slate-400 font-medium">
                                        {{ product.category_name }} / {{ product.category_sub_name }}
                                    </small>
                                </div>
                            </div>
                        </div>
                    </div>

                    <Paginator
                        :rows="list.ProdecerSpecialProduct.per_page"
                        :totalRecords="list.ProdecerSpecialProduct.total"
                        :first="(list.ProdecerSpecialProduct.current_page - 1) * list.ProdecerSpecialProduct.per_page"
                        @page="SpecialProductPageChange"
                        template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink"
                        class="!bg-transparent"
                    />
                </template>
                <template v-else>
                    <div class="w-full bg-gray-100 border border-gray-300 rounded-lg py-7 flex flex-col items-center justify-center gap-2">
                        <div class="mb-2"><i class="fa-duotone fa-light fa-eye-slash text-[50px]"></i></div>
                        <span class="text-[14px] font-normal">Üretici için henuz bir özel ürünün eklenmemiş</span>
                    </div>
                </template>
            </TabPanel>
            <TabPanel value="4">
                <div v-if="loading.comment" class="w-full text-center">
                    <div class="w-full bg-gray-100 border border-gray-300 rounded-lg py-7 flex flex-col items-center justify-center gap-2">
                        <div class="animate-spin w-18 h-18 border-4 border-gray-200 border-t-indigo-500 rounded-full mx-auto"></div>
                    </div>
                </div>
                <div v-else-if="list.ProdecerComment.total > 0"></div>
                <div v-else>
                    <div class="w-full bg-gray-100 border border-gray-300 rounded-lg py-7 flex flex-col items-center justify-center gap-2">
                        <div class="mb-2"><i class="fa-duotone fa-light fa-comment-slash text-[50px]"></i></div>
                        <span class="text-[16px] font-normal">Üretici için henuz bir yorum yapılmamış</span>
                    </div>
                </div>
            </TabPanel>
        </TabPanels>
    </Tabs>
</template>
