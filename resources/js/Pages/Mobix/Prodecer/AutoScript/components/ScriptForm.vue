<script setup>
import { reactive, watch, ref } from "vue";
import InputText from "primevue/inputtext";
import Select from "primevue/select";
import InputNumber from "primevue/inputnumber";
import Button from "primevue/button";
import Divider from "primevue/divider";

const props = defineProps({
    modelValue: { type: Object, required: true },
    prodecerList: { type: Array, default: () => [] },
    categoryList: { type: Array, default: () => [] },
});
const emit = defineEmits(["update:modelValue"]);

const form = reactive({ ...props.modelValue });
watch(
    () => props.modelValue,
    (v) => Object.assign(form, v),
    { deep: true },
);
watch(form, (v) => emit("update:modelValue", { ...v }), { deep: true });

const categorySubList = ref([]);
const mapSubLists = ref({}); // index -> sub list

const fetchSubs = async (category_id) => {
    if (!category_id) return [];
    const { default: axios } = await import("axios");
    const { data } = await axios.post("/lookup/get-category-sub-list", {
        category_id,
    });
    return Array.isArray(data) ? data : [];
};

const onCategoryChange = async () => {
    form.default_category_sub_id = null;
    categorySubList.value = await fetchSubs(form.default_category_id);
};

const onMapCategoryChange = async (i) => {
    const row = form.categoryMap[i];
    row.category_sub_id = null;
    mapSubLists.value[i] = await fetchSubs(row.category_id);
};

const addMapRow = () =>
    form.categoryMap.push({
        match: "",
        category_id: null,
        category_sub_id: null,
    });
const delMapRow = (i) => form.categoryMap.splice(i, 1);

const catName = (c) => c?.name || c?.json?.tr?.name || "#" + c?.id;
</script>

<template>
    <div class="flex flex-col gap-4">
        <div class="grid grid-cols-1 gap-3">
            <div>
                <label class="text-xs font-bold text-slate-500"
                    >Script Adı</label
                >
                <InputText
                    v-model="form.name"
                    class="w-full"
                    placeholder="Örn: Kınık - Koltuk Takımları"
                />
            </div>
            <div>
                <label class="text-xs font-bold text-slate-500">Üretici</label>
                <Select
                    v-model="form.prodecer_id"
                    :options="prodecerList"
                    optionLabel="name"
                    optionValue="id"
                    placeholder="Üretici seç"
                    class="w-full"
                    filter
                    showClear
                />
            </div>
        </div>

        <div>
            <label class="text-xs font-bold text-slate-500"
                >Başlangıç URL (liste sayfası — üreticinin
                product_site_1/2'sinden alınır)</label
            >
            <InputText
                v-model="form.source_url"
                class="w-full"
                placeholder="https://ornek-site.com/koltuk-takimlari"
            />
        </div>

        <Divider align="left"
            ><span class="text-xs font-bold text-slate-500"
                >📋 LİSTE SAYFASI</span
            ></Divider
        >
        <div class="grid grid-cols-1 gap-3">
            <div>
                <label class="text-xs font-bold text-slate-500"
                    >Ürün Kartı Seçici *</label
                >
                <InputText
                    v-model="form.cardSelector"
                    class="w-full font-mono text-xs"
                    placeholder=".product-card, .urun-karti"
                />
                <small class="text-slate-400"
                    >Her ürün kutusunu yakalayan kapsayıcı.</small
                >
            </div>
            <div>
                <label class="text-xs font-bold text-slate-500"
                    >Detay Link Seçici *</label
                >
                <InputText
                    v-model="form.linkSelector"
                    class="w-full font-mono text-xs"
                    placeholder="a, a.detay, h3 a"
                />
                <small class="text-slate-400"
                    >Kart içindeki ürün detay linki (kart başına göreli).</small
                >
            </div>
            <div>
                <label class="text-xs font-bold text-slate-500"
                    >Sonraki Sayfa Seçici</label
                >
                <InputText
                    v-model="form.nextPageSelector"
                    class="w-full font-mono text-xs"
                    placeholder=".pagination .next, a[rel=next]"
                />
                <div class="flex items-center gap-2 mt-2">
                    <span class="text-xs text-slate-400 whitespace-nowrap"
                        >yoksa parametre:</span
                    >
                    <InputText
                        v-model="form.pageParam"
                        class="w-full font-mono text-xs"
                        placeholder="syf"
                    />
                </div>
                <small class="text-slate-400"
                    >Önce link aranır; boşsa ?parametre= artırılır (örn. syf →
                    ?syf=2). İkisi de boşsa ?page= denenir.</small
                >
            </div>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-2 items-start">
                <div class="min-w-0">
                    <label class="text-xs font-bold text-slate-500"
                        >Max Sayfa</label
                    >
                    <InputNumber
                        v-model="form.maxPages"
                        :min="1"
                        :max="200"
                        class="w-full"
                        inputClass="w-full"
                    />
                </div>
                <div class="min-w-0">
                    <label class="text-xs font-bold text-slate-500"
                        >Max Ürün</label
                    >
                    <InputNumber
                        v-model="form.maxProducts"
                        :min="1"
                        :max="2000"
                        class="w-full"
                        inputClass="w-full"
                    />
                </div>
                <div class="min-w-0">
                    <label
                        class="text-xs font-bold text-slate-500 whitespace-nowrap"
                        title="Liste sayfaları arası bekleme"
                        >Liste (ms)</label
                    >
                    <InputNumber
                        v-model="form.pageDelayMs"
                        :min="300"
                        :max="10000"
                        :step="100"
                        class="w-full"
                        inputClass="w-full"
                    />
                </div>
                <div class="min-w-0">
                    <label
                        class="text-xs font-bold text-slate-500 whitespace-nowrap"
                        title="Detay sayfaları arası bekleme (±%30 rastgele sapma eklenir, bot izini kırar)"
                        >Detay (ms)</label
                    >
                    <InputNumber
                        v-model="form.detailDelayMs"
                        :min="500"
                        :max="15000"
                        :step="100"
                        class="w-full"
                        inputClass="w-full"
                    />
                </div>
            </div>
        </div>

        <Divider align="left"
            ><span class="text-xs font-bold text-slate-500"
                >🎯 DETAY SAYFASI — name + kategori + resimler</span
            ></Divider
        >
        <div class="grid grid-cols-1 gap-3">
            <div>
                <label class="text-xs font-bold text-slate-500"
                    >Ürün Adı Seçici (name) *</label
                >
                <InputText
                    v-model="form.nameSelector"
                    class="w-full font-mono text-xs"
                    placeholder="h1.product-title, .urun-adi"
                />
            </div>
            <div>
                <label class="text-xs font-bold text-slate-500"
                    >Kategori Seçici *</label
                >
                <InputText
                    v-model="form.categorySelector"
                    class="w-full font-mono text-xs"
                    placeholder=".breadcrumb li:last-child, .kategori-adi"
                />
                <small class="text-slate-400"
                    >Sayfadaki kategori yazısı alınır, aşağıdaki eşleştirme
                    tablosuyla Mobix kategorisine çevrilir.</small
                >
            </div>
            <div class="flex flex-wrap gap-3 items-start">
                <div class="flex-1 min-w-0">
                    <label class="text-xs font-bold text-slate-500"
                        >Ürün Resimleri Seçici *</label
                    >
                    <InputText
                        v-model="form.imageSelector"
                        class="w-full font-mono text-xs"
                        placeholder=".galeri img, .product-gallery img"
                    />
                    <small class="text-slate-400"
                        >img ise src/srcset, kapsayıcı ise içindeki tüm img'ler
                        toplanır. Virgülle birden fazla yazılabilir.</small
                    >
                </div>
                <div class="w-28 shrink-0">
                    <label class="text-xs font-bold text-slate-500"
                        >Min Resim</label
                    >
                    <InputNumber
                        v-model="form.minImageCount"
                        :min="1"
                        :max="20"
                        class="w-full"
                        inputClass="w-full"
                    />
                </div>
                <div class="w-28 shrink-0">
                    <label
                        class="text-xs font-bold text-slate-500"
                        title="Bundan dar resimler proxy eleğinde elenir (0 = eleme yok)"
                        >Min Genişlik</label
                    >
                    <InputNumber
                        v-model="form.minImageWidth"
                        :min="0"
                        :max="5000"
                        :step="50"
                        class="w-full"
                        inputClass="w-full"
                    />
                </div>
            </div>
        </div>

        <Divider align="left"
            ><span class="text-xs font-bold text-slate-500"
                >🗂️ KATEGORİ EŞLEŞTİRME</span
            ></Divider
        >
        <div class="grid grid-cols-1 gap-3">
            <div>
                <label class="text-xs font-bold text-slate-500"
                    >Varsayılan Kategori</label
                >
                <Select
                    v-model="form.default_category_id"
                    :options="categoryList"
                    :optionLabel="catName"
                    optionValue="id"
                    placeholder="Seç"
                    class="w-full"
                    showClear
                    filter
                    @change="onCategoryChange"
                />
            </div>
            <div>
                <label class="text-xs font-bold text-slate-500"
                    >Varsayılan Alt Kategori</label
                >
                <Select
                    v-model="form.default_category_sub_id"
                    :options="categorySubList"
                    :optionLabel="catName"
                    optionValue="id"
                    placeholder="Seç"
                    class="w-full"
                    showClear
                    filter
                />
            </div>
        </div>

        <div class="border rounded-xl overflow-hidden">
            <div
                class="flex justify-between items-center px-3 py-2 bg-slate-50 border-b"
            >
                <span class="text-xs font-bold text-slate-600"
                    >Sitedeki yazı → Mobix kategorisi (içerirse eşleşir)</span
                >
                <Button
                    icon="pi pi-plus"
                    label="Ekle"
                    size="small"
                    severity="secondary"
                    @click="addMapRow"
                />
            </div>
            <div
                v-if="!form.categoryMap.length"
                class="p-3 text-xs text-slate-400 text-center"
            >
                Kural yok — hepsi varsayılan kategoriye gider.
            </div>
            <div
                v-for="(row, i) in form.categoryMap"
                :key="i"
                class="grid grid-cols-12 gap-2 p-2 border-b last:border-0 items-center"
            >
                <InputText
                    v-model="row.match"
                    class="col-span-4"
                    placeholder="Örn: koltuk"
                />
                <Select
                    v-model="row.category_id"
                    :options="categoryList"
                    :optionLabel="catName"
                    optionValue="id"
                    placeholder="Kategori"
                    class="col-span-3"
                    filter
                    showClear
                    @change="onMapCategoryChange(i)"
                />
                <Select
                    v-model="row.category_sub_id"
                    :options="mapSubLists[i] || []"
                    :optionLabel="catName"
                    optionValue="id"
                    placeholder="Alt"
                    class="col-span-4"
                    filter
                    showClear
                />
                <Button
                    icon="pi pi-trash"
                    severity="danger"
                    text
                    class="col-span-1"
                    @click="delMapRow(i)"
                />
            </div>
        </div>
    </div>
</template>

<style scoped>
:deep(.p-inputnumber) {
    width: 100%;
    max-width: 100%;
}
:deep(.p-inputnumber input) {
    width: 100%;
    min-width: 0;
    max-width: 100%;
}
</style>
