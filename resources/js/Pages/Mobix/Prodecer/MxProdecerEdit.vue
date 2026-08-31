<script setup>
    import AdminLayout from '@/Pages/AdminLayout.vue';
    import {Head} from '@inertiajs/vue3';
    import {ref, reactive, onMounted, computed, nextTick, watch, toRefs} from 'vue';

    defineOptions({layout: AdminLayout});

    import axios from 'axios';

    import Card from 'primevue/card';
    import Divider from 'primevue/divider';
    import Checkbox from 'primevue/checkbox';
    import Select from 'primevue/select';
    import InputText from 'primevue/inputtext';
    import Textarea from 'primevue/textarea';
    import InputGroup from 'primevue/inputgroup';
    import InputGroupAddon from 'primevue/inputgroupaddon';
    import ToggleButton from 'primevue/togglebutton';
    import Dialog from 'primevue/dialog';
    import Button from 'primevue/button';
    import InputMask from 'primevue/inputmask';
    import ToggleSwitch from 'primevue/toggleswitch';
    import vKeyfilter from 'primevue/keyfilter';

    import {useToast} from 'primevue/usetoast';
    import {useValidate} from '@/plugins/formvalidate/useValidate.js'

    import 'leaflet.fullscreen';
    import 'leaflet.fullscreen/dist/Control.FullScreen.css';
    import {MxMap} from '@/plugins/leaflet/index.js';

    import ImageCropper from '@/Components/ImageCropper.vue';

    const toast = useToast();

    const props = defineProps({
        edit: Object,
    })
    const {edit} = reactive(props)

    const form = reactive({
        id : edit.id,
        name: edit.name,
        logo: '/storage/'+edit.folder+'/'+edit.logo,
        old_logo: edit.logo,
        folder : edit.folder,
        logo_input: '',
        logo_upload:false,
        company: edit.company == 'null' ? '' : edit.company,
        tax_office: edit.tax_office == 'null' ? '' : edit.tax_office,
        tax_number: edit.tax_number == 'null' ? '' : edit.tax_number,
        country_id: edit.country_id,
        city_id: edit.city_id,
        town_id: edit.town_id,
        country_name: edit.country_name,
        city_name: edit.city_name,
        town_name: edit.town_name,
        address: edit.address,
        phone_country_id: edit.phone_country_id,
        phone_inputmask: '(999) 999 9999',
        phone_code: edit.phone_code,
        phone: edit.phone,
        whatsapp_country_id: edit.whatsapp_country_id,
        whatsapp_inputmask: '(999) 999 9999',
        whatsapp_code: edit.whatsapp_code,
        whatsapp: edit.whatsapp,
        email: edit.email == 'null' ? '' : edit.email,
        instagram: edit.instagram == 'null' ? '' : edit.instagram,
        facebook: edit.facebook == 'null' ? '' : edit.facebook,
        web: edit.web == 'null' ? '' : edit.web,
        product_site_1: edit.product_site_1 == 'null' ? '' : edit.product_site_1,
        product_site_2: edit.product_site_2 == 'null' ? '' : edit.product_site_2,
        map_x: edit.map_x,
        map_y: edit.map_y,
        is_premium:edit.is_premium == 1 ? true : false,
        is_sponsor:edit.is_sponsor == 1 ? true : false,
    })


    const list = reactive({
        countryList: [],
        cityList: [],
        townList: [],
        selectButton : [
            {name : 'Ekleme',value:0},
            {name : 'Elke',value:1}
        ]
    })

    onMounted(async () => {
        await fetchCountry();

        await startMap();

    });
    let mapInstance = null;
    const startMap = async () => {
        await nextTick();
        if (!mapInstance) {
            mapInstance = new MxMap('prodecer_map');
            mapInstance.initializeMap();

            if (edit.map_x || edit.map_y) {
                mapInstance.markerStart({lat: edit.map_x, lng: edit.map_y}, {
                    name: edit.company || edit.name,
                    address: edit.address
                }, true, 16);

                mapInstance.marker.on('dragend', (event) => {
                    const pos = event.target.getLatLng();
                    form.map_x = pos.lat;
                    form.map_y = pos.lng;
                });
            }
        }
    }

    const fetchCountry = async () => {
        const response = await axios.post('/lookup/country');
        list.countryList = [{id: null, name: 'Ülke Seçiniz'}, ...response.data];

        const foundMain = list.countryList.find(c => c.id === form.country_id);
        if (foundMain) {
            form.country_id = foundMain;
            // Alt kategorileri çek ve sub id'sini gönder
            await fetchCity();
        } else {
            form.country_id = list.countryList[0]; // Tüm Kategoriler
        }
    }
    const fetchCity = async () => {
        const response = await axios.post('/lookup/city', {
            country_id: form.country_id.id
        });
        list.cityList = [{id: null, name: 'Şehir Seçiniz'}, ...response.data];

        const foundMain = list.cityList.find(c => c.id === form.city_id);
        if (foundMain) {
            form.city_id = foundMain;
            // Alt kategorileri çek ve sub id'sini gönder
            await fetchTown();
        } else {
            form.city_id = list.cityList[0]; // Tüm Kategoriler
            await fetchTown();
        }
    }
    const fetchTown = async () => {
        const response = await axios.post('/lookup/town', {
            city_id: form.city_id.id
        });
        list.towList = [{id: null, name: 'İlçe seçiniz'}, ...response.data];

        const foundMain = list.towList.find(c => c.id === form.town_id);
        if (foundMain) {
            form.town_id = foundMain;
        } else {
            form.town_id = list.towList[0]; // Tüm Kategoriler
        }
    }

    // Maps

    const isLocationLoading = ref(false);

    const countrySelect = ref(null);
    const citySelect = ref(null);
    const townSelect = ref(null);
    const addressInput = ref(null);

    const focusSelectFilter = (selectRef) => {
        if (selectRef) {
            selectRef.show();
            setTimeout(() => {
                const filterInput = document.querySelector('.p-select-filter');
                if (filterInput) filterInput.focus();
            }, 100);
        }
    };

    const fetchLocation = async () => {
        if (!mapInstance) return;

        if (!form.country_id || form.country_id.id === null || form.country_id.name === 'Ülke Seçiniz') {
            toast.add({severity: 'warn', summary: 'Eksik Bilgi', detail: 'Lütfen Ülke seçiniz.', life: 4000});
            focusSelectFilter(countrySelect.value);
            return;
        }
        if (!form.city_id || form.city_id.id === null || form.city_id.name === 'Şehir Seçiniz') {
            toast.add({severity: 'warn', summary: 'Eksik Bilgi', detail: 'Lütfen Şehir seçiniz.', life: 4000});
            focusSelectFilter(citySelect.value);
            return;
        }
        if (!form.town_id || form.town_id.id === null || form.town_id.name === 'İlçe seçiniz') {
            toast.add({severity: 'warn', summary: 'Eksik Bilgi', detail: 'Lütfen İlçe seçiniz.', life: 4000});
            focusSelectFilter(townSelect.value);
            return;
        }
        if (!form.address || form.address.trim() === '') {
            toast.add({
                severity: 'warn',
                summary: 'Eksik Bilgi',
                detail: 'Lütfen Adres bilgisini giriniz.',
                life: 4000
            });
            if (addressInput.value) {
                // PrimeVue Textarea uses $el for the actual DOM element
                const el = addressInput.value.$el || addressInput.value;
                if (el && typeof el.focus === 'function') el.focus();
            }
            return;
        }

        let addressParts = [];
        if (form.country_id && form.country_id.name && form.country_id.name !== 'Ülke Seçiniz') addressParts.push(form.country_id.name);
        if (form.city_id && form.city_id.name && form.city_id.name !== 'Şehir Seçiniz') addressParts.push(form.city_id.name);
        if (form.town_id && form.town_id.name && form.town_id.name !== 'İlçe seçiniz') addressParts.push(form.town_id.name);
        if (form.address) addressParts.push(form.address);

        const searchAddress = addressParts.join(' ');
        if (!searchAddress) return;

        isLocationLoading.value = true;
        try {
            const coords = await mapInstance.getAddress(searchAddress);
            if (coords && coords.length === 2) {
                form.map_x = coords[0];
                form.map_y = coords[1];

                // Markerı detayla beraber ve sürüklenebilir olarak ekle
                mapInstance.markerStart(coords, {name: form.company || form.name, address: searchAddress}, true, 16);

                // Marker sürüklendiğinde form.map_x ve form.map_y değerlerini güncelle
                mapInstance.marker.on('dragend', (event) => {
                    const pos = event.target.getLatLng();
                    form.map_x = pos.lat;
                    form.map_y = pos.lng;
                });
            }
        } catch (error) {
            console.error("Konum bulunamadı", error);
        } finally {
            isLocationLoading.value = false;
        }
    };

    // Cropper State
    const isCropperVisible = ref(false);
    const cropperConfig = ref({
        path: `/storage/${edit.folder}/${edit.logo}`,
        width: 345,
        height: 259
    });

    const openCropper = (width, height, path) => {
        cropperConfig.value.width = width;
        cropperConfig.value.height = height;
        cropperConfig.value.path = path || '';
        isCropperVisible.value = true;
    };

    const handleCrop = (data) => {
        const imgUrl = URL.createObjectURL(data.blob);
        form.logo = imgUrl;
        form.logo_input = data.dataUrl;
        form.logo_upload = true;
    };

    const phoneSelect = () => {
        // ID'den objeyi bul
        const selected = list.countryList.find(c => c.id === form.phone_country_id);

        form.phone_code = selected.phonecode;
        form.phone_inputmask = selected.inputmask;
        form.phone = null;
    }
    const whatsappSelect = () => {
        // ID'den objeyi bul
        const selected = list.countryList.find(c => c.id === form.whatsapp_country_id);

        form.whatsapp_code = selected.phonecode;
        form.whatsapp_inputmask = selected.inputmask;
        form.whatsapp = null;
    }

    // FORM Validate
    const registerRules = {
        name: {
            required: true,
            minlength: 3,
            messages: {required: 'Üretici adı boş bırakılamaz.', minlength: 'En az 3 karakter giriniz.'}
        },
        country_id: {
            required: true,
            custom: val => val && val.id !== null && val.name !== 'Ülke Seçiniz',
            messages: {required: 'Lütfen Ülke seçiniz.', custom: 'Lütfen Ülke seçiniz.'}
        },
        city_id: {
            required: true,
            custom: val => val && val.id !== null && val.name !== 'Şehir Seçiniz',
            messages: {required: 'Lütfen Şehir seçiniz.', custom: 'Lütfen Şehir seçiniz.'}
        },
        town_id: {
            required: true,
            custom: val => val && val.id !== null && val.name !== 'İlçe seçiniz',
            messages: {required: 'Lütfen İlçe seçiniz.', custom: 'Lütfen İlçe seçiniz.'}
        },
        address: {required: true, messages: {required: 'Lütfen Adres bilgisini giriniz.'}}
    }
    const {
        errors: registerErrors,
        validate: registerValidate,
        validateField: registerValidateField,
        clearErrors: registerClearErrors,
    } = useValidate(form, registerRules, {
        toast,
        formId: 'default',
        focusFirst: true,
        scrollToFirst: true,
        shakeAll: true,
        stopOnFirst: true,
        labels: 'Zorunlu Alan'
    })

    async function onRegisterSubmit() {
        const ok = await registerValidate()
        if (ok) {

            const formData = new FormData();

            // Logo blob URL'den ekle

            if (form.logo_input) {
                const response = await fetch(form.logo_input);
                const blob = await response.blob();
                const extension = blob.type.split("/")[1];
                formData.append("logo", blob, `logo.${extension}`);
            }


            formData.append('id', form.id);
            formData.append('old_logo', form.old_logo);
            formData.append('logo_upload', form.logo_upload);
            formData.append('folder', form.folder);
            formData.append('name', form.name);
            formData.append('company', form.company);
            formData.append('tax_office', form.tax_office);
            formData.append('tax_number', form.tax_number);
            formData.append('country_id', form.country_id.id);
            formData.append('city_id', form.city_id.id);
            formData.append('town_id', form.town_id.id);
            formData.append('address', form.address);
            formData.append('phone_country_id', form.phone_country_id);
            formData.append('phone_code', form.phone_code);
            formData.append('phone', form.phone);
            formData.append('whatsapp_country_id', form.whatsapp_country_id);
            formData.append('whatsapp_code', form.whatsapp_code);
            formData.append('whatsapp', form.whatsapp);
            formData.append('email', form.email);
            formData.append('instagram', form.instagram);
            formData.append('facebook', form.facebook);
            formData.append('web', form.web);
            formData.append('product_site_1', form.product_site_1);
            formData.append('product_site_2', form.product_site_2);
            formData.append('map_x', form.map_x);
            formData.append('map_y', form.map_y);
            formData.append('country_name', form.country_id.name);
            formData.append('city_name', form.city_id.name);
            formData.append('town_name', form.town_id.name);
            formData.append('is_premium', form.is_premium);
            formData.append('is_sponsor', form.is_sponsor);

            const response = await axios.post("/mobix/prodecer/set-update", formData, {
                headers: {"Content-Type": "multipart/form-data"},
                onUploadProgress: (e) => {
                    console.log(`%${Math.round(e.loaded / e.total * 100)}`);
                },
            });

            if(response.data.status === 'success'){
                //location.href = '/mobix/prodecer/detail/' + form.id
            }
        }
    }

</script>
<template>
    <Head :title="`${edit.name} - Üretici Düzenle`"/>

    <Card class="border border-slate-200 shadow-none">
        <template #content>
            <div class="grid grid-cols-1 xl:grid-cols-2">
                <div class="p-4">

                    <label class="block text-xs font-semibold text-slate-500 mb-2"><span class="text-red-500">*</span>
                        Üretici Adı</label>
                    <InputText class="w-full" v-model="form.name" v-validate="'name'" :invalid="!!registerErrors.name"/>
                    <small v-if="registerErrors.name" class="text-red-500 mt-1 block">{{ registerErrors.name }}</small>

                    <div class="grid gap-4 grid-cols-2 mt-4 mb-4">
                        <div class="flex items-center gap-2">
                            <ToggleSwitch
                                v-model="form.is_premium"
                                :options="list.selectButton"
                                optionLabel="name"
                                optionValue="value"
                                size="small"
                            />
                            <span class="bg-gradient-to-r from-amber-400 to-orange-500 text-white text-[0.75rem] font-bold px-2 py-1 rounded-lg shadow-sm flex items-center gap-1 z-10">
                                <i class="fa-solid fa-crown"></i>Premium Üretici
                            </span>
                        </div>
                        <div class="flex items-center gap-2">
                            <ToggleSwitch
                                v-model="form.is_sponsor"
                                :options="list.selectButton"
                                optionLabel="name"
                                optionValue="value"
                                optionDisabled="constant"
                                size="small"
                            />
                            <span class="bg-gradient-to-r from-blue-400 to-blue-500 text-white text-[0.75rem] font-bold px-2 py-1 rounded-lg shadow-sm flex items-center gap-1 z-10">
                                <i class="fa-solid fa-crown"></i>Sponsor Üretici
                            </span>
                        </div>
                    </div>

                    <div class="grid gap-4 mb-4 grid-cols-1 xl:grid-cols-3">
                        <div class="">
                            <label class="block text-xs font-semibold text-slate-500 mb-2"><span class="text-red-500">*</span>
                                Ülke</label>
                            <Select v-model="form.country_id"
                                    ref="countrySelect"
                                    :options="list.countryList"
                                    optionLabel="name"
                                    filter
                                    :autoFilterFocus="true"
                                    class="w-full text-sm"
                                    v-validate="'country_id'"
                                    :invalid="!!registerErrors.country_id"
                                    @change="fetchCity();  form.town_id = ''">
                            </Select>
                            <small v-if="registerErrors.country_id" class="text-red-500 mt-1 block">{{ registerErrors.country_id }}</small>
                        </div>
                        <div class="">
                            <label class="block text-xs font-semibold text-slate-500 mb-2"><span class="text-red-500">*</span>
                                Şehir</label>
                            <Select v-model="form.city_id"
                                    ref="citySelect"
                                    :options="list.cityList"
                                    optionLabel="name"
                                    filter
                                    :autoFilterFocus="true"
                                    placeholder="Şehir Seçiniz"
                                    class="w-full text-sm"
                                    v-validate="'city_id'"
                                    :invalid="!!registerErrors.city_id"
                                    @change="fetchTown();"/>
                            <small v-if="registerErrors.city_id" class="text-red-500 mt-1 block">{{ registerErrors.city_id }}</small>
                        </div>
                        <div class="">
                            <label class="block text-xs font-semibold text-slate-500 mb-2"><span class="text-red-500">*</span>
                                İlçe</label>
                            <Select v-model="form.town_id"
                                    ref="townSelect"
                                    :options="list.towList"
                                    optionLabel="name"
                                    filter
                                    :autoFilterFocus="true"
                                    placeholder="İlçe Seçiniz"
                                    class="w-full text-sm"
                                    v-validate="'town_id'"
                                    :invalid="!!registerErrors.town_id"/>
                            <small v-if="registerErrors.town_id" class="text-red-500 mt-1 block">{{ registerErrors.town_id }}</small>
                        </div>
                    </div>

                    <label class="block text-xs font-semibold text-slate-500 mb-2"><span class="text-red-500">*</span>
                        Adres</label>
                    <InputGroup class="mb-4">
                        <Textarea v-model="form.address" ref="addressInput" class="w-full" autoResize rows="2" v-validate="'address'" :invalid="!!registerErrors.address"/>
                        <Button label="Konum Getir" class="text-xs" @click="fetchLocation" :loading="isLocationLoading"/>
                    </InputGroup>
                    <small v-if="registerErrors.address" class="text-red-500 mb-3 block">{{ registerErrors.address
                        }}</small>

                    <Divider align="center" class="text-xs" type="dotted">
                        Kurumsal / İletişim Bilgiler
                    </Divider>

                    <label class="block text-xs font-semibold text-slate-500 mb-2">Firma Ünvanı</label>
                    <InputText class="w-full mb-4" v-model="form.company"/>

                    <div class="grid gap-4 grid-cols-2 mb-4">
                        <div>
                            <label class="block text-xs font-semibold text-slate-500 mb-2">Vergi Dairesi</label>
                            <InputText class="w-full" v-model="form.tax_office" v-keyfilter.alpha/>
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-500 mb-2">Vergi No</label>
                            <InputText class="w-full" v-model="form.tax_number" v-keyfilter.int/>
                        </div>
                    </div>

                    <div class="grid gap-4 grid-cols-2 lg:grid-cols-1 mb-4">
                        <div>
                            <label class="block text-xs font-semibold text-slate-500 mb-2">Telefon</label>
                            <InputGroup>
                                <Select v-model="form.phone_country_id"
                                        class=""
                                        :options="list.countryList"
                                        optionLabel="name"
                                        optionValue="id"
                                        filter
                                        :autoFilterFocus="true"
                                        @change="phoneSelect()"/>
                                <InputGroupAddon>+{{form.phone_code}}</InputGroupAddon>
                                <InputMask id="basic" v-model="form.phone" :mask="form.phone_inputmask" :placeholder="(form.phone_inputmask).replaceAll('9','_')"/>
                            </InputGroup>
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-500 mb-2">Whatsapp</label>
                            <InputGroup>
                                <Select v-model="form.whatsapp_country_id"
                                        :options="list.countryList"
                                        optionLabel="name"
                                        optionValue="id"
                                        filter
                                        :autoFilterFocus="true"
                                        @change="whatsappSelect()"/>
                                <InputGroupAddon>+{{form.whatsapp_code}}</InputGroupAddon>
                                <InputMask id="basic" v-model="form.whatsapp" :mask="form.whatsapp_inputmask" :placeholder="(form.whatsapp_inputmask).replaceAll('9','_')"/>
                            </InputGroup>
                        </div>
                    </div>

                    <label class="block text-xs font-semibold text-slate-500 mb-2">E-posta</label>
                    <InputText class="w-full mb-4" v-model="form.email"/>

                    <div class="grid gap-4 grid-cols-2 mb-4">
                        <div>
                            <label class="block text-xs font-semibold text-slate-500 mb-2">İnstagram</label>
                            <InputText class="w-full" v-model="form.instagram"/>
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-500 mb-2">Facebook</label>
                            <InputText class="w-full" v-model="form.facebook"/>
                        </div>
                    </div>

                    <label class="block text-xs font-semibold text-slate-500 mb-2">Website</label>
                    <InputText class="w-full mb-4" v-model="form.web"/>

                    <label class="block text-xs font-semibold text-slate-500 mb-2">Resim Sitesi 1</label>
                    <InputText class="w-full mb-4" v-model="form.product_site_1"/>

                    <label class="block text-xs font-semibold text-slate-500 mb-2">Resim Sitesi 2</label>
                    <InputText class="w-full mb-4" v-model="form.product_site_2"/>
                </div>
                <div class="p-4 lg:p-6 flex flex-col gap-6 h-full">

                    <!-- Logo Seçimi -->
                    <div class="border border-slate-200 rounded-2xl p-4 sm:p-6 bg-white flex flex-col items-center shadow-sm">
                        <span class="text-xs font-semibold text-slate-400 mb-4 uppercase tracking-wider">Üretici Logosu</span>

                        <div class="w-full max-w-[345px] h-[259px]  rounded-2xl border border-slate-200 flex items-center justify-center overflow-hidden mb-5">
                            <img v-if="form.logo" :src="form.logo" class="w-full h-full object-contain rounded-2xl " alt="Logo">
                            <i v-else class="pi pi-image text-slate-300 text-5xl"></i>
                        </div>

                        <Button severity="contrast" rounded @click="openCropper(345, 259, form.logo)" icon="pi pi-plus" label="Logo Seç" class="px-6"/>
                    </div>

                    <!-- Harita -->
                    <div id="prodecer_map" class="w-full flex-1 min-h-[300px] lg:min-h-[400px] rounded-2xl border border-slate-300 shadow-sm z-0"></div>
                </div>
            </div>
        </template>
    </Card>

    <Button label="Kaydet" class="text-xs" @click="onRegisterSubmit"/>

    <ImageCropper
        v-model:visible="isCropperVisible"
        :initial-image="cropperConfig.path"
        :crop-width="cropperConfig.width"
        :crop-height="cropperConfig.height"
        @crop="handleCrop"
    />
</template>
