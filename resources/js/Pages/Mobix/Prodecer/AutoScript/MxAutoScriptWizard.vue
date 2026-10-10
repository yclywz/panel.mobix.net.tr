<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import AdminLayout from "@/Pages/AdminLayout.vue";
import { Head } from "@inertiajs/vue3";
import axios from "axios";
import Toolbar from "primevue/toolbar";
import Button from "primevue/button";
import Select from "primevue/select";
import InputText from "primevue/inputtext";
import Message from "primevue/message";
import WebImageDialog from "@/Components/WebImageDialog.vue";
import {
    useAutoScript,
    defaultScript,
    fetchDocSmart,
    absolutize,
} from "./composables/useAutoScript.js";

defineOptions({ layout: AdminLayout });

const { apiSaveScript } = useAutoScript();

const STEPS = [
    { key: "source", title: "1. Liste sayfası", role: null },
    { key: "card", title: "2. Ürün kutusu", role: "card" },
    { key: "link", title: "3. Ürün linki", role: "link" },
    { key: "name", title: "4. Ürün adı", role: "name" },
    { key: "category", title: "5. Kategori", role: "category" },
    { key: "images", title: "6. Resimler", role: "images" },
    { key: "done", title: "7. Oluştur", role: null },
];

const HINTS = {
    card: "Listedeki ürün kutularından BİRİNE tıklayın, sonra mor Kart butonuna basın.",
    link: "Aynı kutunun içindeki ürün adına (linkine) tıklayın, sonra mor Link butonuna basın.",
    name: "Ürün detay sayfası açıldı — büyük ürün başlığına tıklayın, sonra mor Ad butonuna basın.",
    category:
        "Kategori yazısına tıklayın (örn. Koltuk Takımları), sonra mor Kategori butonuna basın.",
    images:
        "Ürün fotoğraflarının olduğu kutuya tıklayın, sonra mor Resim butonuna basın.",
};

const stepIdx = ref(0);
const step = computed(() => STEPS[stepIdx.value]);
const prodecerList = ref([]);
const dialogOpen = ref(false);
const dialogKey = ref(0);
const dialogUrl = ref("");
const busy = ref(false);
const error = ref("");

const state = reactive({
    scriptName: "",
    prodecer_id: null,
    source_url: "",
    card: "",
    cardCount: 0,
    link: "",
    detailUrl: "",
    name: "",
    category: "",
    images: "",
});

onMounted(async () => {
    const { data } = await axios.post("/mobix/prodecer/list", {
        page: 1,
        search: "",
        orderby: "id@desc",
        grid: "map",
    });
    const rows = Array.isArray(data) ? data : data?.data || [];
    prodecerList.value = rows.map((r) => ({ id: r.id, name: r.name }));
});

const canNext = computed(() => {
    switch (step.value.key) {
        case "source":
            return !!state.source_url && !!state.prodecer_id;
        case "card":
            return !!state.card;
        case "link":
            return !!state.link && !!state.detailUrl;
        case "name":
            return !!state.name;
        case "category":
            return !!state.category;
        case "images":
            return !!state.images;
        default:
            return true;
    }
});

const openPicker = () => {
    error.value = "";
    dialogUrl.value =
        step.value.key === "name" ||
        step.value.key === "category" ||
        step.value.key === "images"
            ? state.detailUrl
            : state.source_url;
    dialogKey.value++;
    dialogOpen.value = true;
};

const normalizeUrl = (u) => {
    let s = String(u || "").trim();
    if (s && !s.startsWith("http://") && !s.startsWith("https://"))
        s = "https://" + s;
    return s;
};

const deriveDetail = async () => {
    busy.value = true;
    error.value = "";
    try {
        const { doc } = await fetchDocSmart(state.source_url);
        const cards = Array.from(doc.querySelectorAll(state.card));
        if (!cards.length)
            throw new Error("Kart bulunamadı — 2. adıma dönüp kutuyu yeniden seçin");
        const first = cards[0];
        const a =
            first.matches && first.matches(state.link)
                ? first
                : first.querySelector(state.link);
        const href = a?.getAttribute?.("href") || "";
        if (!href)
            throw new Error(
                "İlk kartta link yok — 3. adıma dönüp ürün linkini yeniden seçin",
            );
        state.detailUrl = absolutize(state.source_url, href);
    } catch (e) {
        error.value = e.message;
        throw e;
    } finally {
        busy.value = false;
    }
};

const onPick = async (p) => {
    dialogOpen.value = false;
    if (!p || p.role !== step.value.role) return;
    if (p.role === "card") {
        state.card = p.selector;
        state.cardCount = p.count || 0;
        state.source_url = normalizeUrl(p.pageUrl || state.source_url);
    }
    if (p.role === "link") {
        state.link = p.selector;
        try {
            await deriveDetail();
        } catch (_) {
            return;
        }
    }
    if (p.role === "name") state.name = p.selector;
    if (p.role === "category") state.category = p.selector;
    if (p.role === "images") state.images = p.selector;
    if (stepIdx.value < STEPS.length - 1) stepIdx.value++;
};

const goStep = (i) => {
    if (i >= 0 && i < STEPS.length) {
        error.value = "";
        stepIdx.value = i;
    }
};

const finish = async () => {
    if (!state.scriptName.trim()) {
        error.value = "Script adı yazın";
        return;
    }
    busy.value = true;
    error.value = "";
    try {
        const saved = await apiSaveScript({
            ...defaultScript(),
            name: state.scriptName.trim(),
            prodecer_id: state.prodecer_id,
            source_url: normalizeUrl(state.source_url),
            cardSelector: state.card,
            linkSelector: state.link,
            nameSelector: state.name,
            categorySelector: state.category,
            imageSelector: state.images,
        });
        window.location.href = `/mobix/prodecer/autoscript/detail/${saved.db_id}`;
    } catch (e) {
        error.value =
            "Kaydedilemedi: " + (e.response?.data?.message || e.message);
    } finally {
        busy.value = false;
    }
};
</script>

<template>
    <Head title="Script Sihirbazı" />
    <div class="flex flex-col gap-4 p-4 max-w-4xl">
        <Toolbar>
            <template #start>
                <div class="flex items-center gap-3">
                    <a
                        href="/mobix/prodecer/autoscript"
                        class="text-sm text-sky-600 hover:underline"
                        >← Scriptler</a
                    >
                    <div class="font-bold">🧙 Script Sihirbazı</div>
                </div>
            </template>
        </Toolbar>

        <div class="flex flex-wrap gap-1">
            <button
                v-for="(s, i) in STEPS"
                :key="s.key"
                class="text-xs px-2.5 py-1 rounded-full border"
                :class="
                    i === stepIdx
                        ? 'bg-sky-500 text-white border-sky-500 font-bold'
                        : i < stepIdx
                          ? 'bg-green-50 text-green-700 border-green-200'
                          : 'bg-white text-slate-400'
                "
                @click="goStep(i)"
            >
                {{ s.title }}
            </button>
        </div>

        <div class="bg-white border rounded-2xl p-5">
            <!-- 0: kaynak -->
            <div v-if="step.key === 'source'" class="flex flex-col gap-3">
                <h3 class="font-bold">Liste sayfasını seçin</h3>
                <div>
                    <label class="text-xs font-bold text-slate-500"
                        >Üretici</label
                    >
                    <Select
                        v-model="state.prodecer_id"
                        :options="prodecerList"
                        optionLabel="name"
                        optionValue="id"
                        placeholder="Üretici seç"
                        class="w-full"
                        filter
                        showClear
                    />
                </div>
                <div>
                    <label class="text-xs font-bold text-slate-500"
                        >Ürün listesi adresi</label
                    >
                    <InputText
                        v-model="state.source_url"
                        class="w-full font-mono text-xs"
                        placeholder="https://ornek-site.com/koltuk-takimlari"
                    />
                </div>
            </div>

            <!-- seçim adımları -->
            <div
                v-else-if="step.key !== 'done'"
                class="flex flex-col gap-3"
            >
                <h3 class="font-bold">{{ step.title }}</h3>
                <p class="text-sm text-slate-500" v-text="HINTS[step.key]"></p>
                <div
                    v-if="
                        (step.key === 'card' && state.card) ||
                        (step.key === 'link' && state.link) ||
                        (step.key === 'name' && state.name) ||
                        (step.key === 'category' && state.category) ||
                        (step.key === 'images' && state.images)
                    "
                    class="text-xs bg-green-50 border border-green-200 rounded-lg p-2 font-mono"
                >
                    ✓
                    {{
                        step.key === "card"
                            ? `${state.card} (${state.cardCount} ürün)`
                            : step.key === "link"
                              ? state.link
                              : step.key === "name"
                                ? state.name
                                : step.key === "category"
                                  ? state.category
                                  : state.images
                    }}
                </div>
                <div
                    v-if="step.key !== 'card' && step.key !== 'link'"
                    class="text-[11px] text-slate-400 font-mono truncate"
                >
                    Detay örneği: {{ state.detailUrl }}
                </div>
                <div>
                    <Button
                        icon="pi pi-external-link"
                        label="Siteyi Aç ve Seç"
                        severity="info"
                        :loading="busy"
                        @click="openPicker"
                    />
                </div>
            </div>

            <!-- final -->
            <div v-else class="flex flex-col gap-3">
                <h3 class="font-bold">Özet</h3>
                <div>
                    <label class="text-xs font-bold text-slate-500"
                        >Script adı</label
                    >
                    <InputText
                        v-model="state.scriptName"
                        class="w-full"
                        placeholder="Örn: Weltew - Koltuk Takımları"
                    />
                </div>
                <ul class="text-xs font-mono bg-slate-50 border rounded-lg p-3 flex flex-col gap-1">
                    <li>kart: {{ state.card }} ({{ state.cardCount }})</li>
                    <li>link: {{ state.link }}</li>
                    <li>detay: {{ state.detailUrl }}</li>
                    <li>ad: {{ state.name }}</li>
                    <li>kategori: {{ state.category }}</li>
                    <li>resim: {{ state.images }}</li>
                </ul>
                <div>
                    <Button
                        icon="pi pi-check"
                        label="Scripti Oluştur"
                        severity="success"
                        :loading="busy"
                        @click="finish"
                    />
                </div>
            </div>

            <Message v-if="error" severity="error" :closable="false" class="mt-3">{{
                error
            }}</Message>

            <div class="flex justify-between mt-4">
                <Button
                    label="← Geri"
                    text
                    :disabled="stepIdx === 0"
                    @click="goStep(stepIdx - 1)"
                />
                <Button
                    v-if="step.key !== 'done'"
                    label="İleri →"
                    :disabled="!canNext"
                    @click="goStep(stepIdx + 1)"
                />
            </div>
        </div>

        <WebImageDialog
            :key="dialogKey"
            v-model:visible="dialogOpen"
            :pick-role="step.role"
            :pick-hint="HINTS[step.key] || ''"
            :start-url="dialogUrl"
            @aspick="onPick"
        />
    </div>
</template>
