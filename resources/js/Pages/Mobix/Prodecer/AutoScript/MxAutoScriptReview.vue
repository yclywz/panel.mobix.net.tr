<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import AdminLayout from "@/Pages/AdminLayout.vue";
import { Head } from "@inertiajs/vue3";
import axios from "axios";
import Toolbar from "primevue/toolbar";
import Button from "primevue/button";
import Select from "primevue/select";
import InputText from "primevue/inputtext";
import Checkbox from "primevue/checkbox";
import Message from "primevue/message";
import ProgressBar from "primevue/progressbar";
import Image from "primevue/image";
import {
    loadReviewQueue,
    saveReviewQueue,
    apiLog,
} from "./composables/useAutoScript.js";

defineOptions({ layout: AdminLayout });

const queue = ref(null);
const index = ref(0);
const categoryList = ref([]);
const subList = ref([]);
const saving = ref(false);

const items = computed(() => queue.value?.items || []);
const current = computed(() => items.value[index.value] || null);
const inserted = computed(
    () => items.value.filter((i) => i.status === "inserted").length,
);
const pending = computed(
    () => items.value.filter((i) => i.status === "pending").length,
);
const pct = computed(() =>
    items.value.length
        ? Math.round((inserted.value / items.value.length) * 100)
        : 0,
);

const catName = (c) => c?.name || c?.json?.tr?.name || "#" + c?.id;

const persistQueue = () => {
    if (!queue.value) return;
    saveReviewQueue({
        scriptId: queue.value.scriptId,
        scriptName: queue.value.scriptName,
        prodecer: queue.value.prodecer,
        items: items.value,
    });
};

const fetchSubs = async (category_id) => {
    if (!category_id) {
        subList.value = [];
        return;
    }
    const { data } = await axios.post("/lookup/get-category-sub-list", {
        category_id,
    });
    subList.value = Array.isArray(data) ? data : [];
};

const onCategoryChange = async () => {
    if (!current.value) return;
    current.value.category_sub_id = null;
    await fetchSubs(current.value.category_id);
    persistQueue();
};

onMounted(async () => {
    queue.value = loadReviewQueue();
    if (!queue.value?.items?.length) return;
    queue.value.items.forEach((it) => {
        if (!Array.isArray(it.included))
            it.included = (it.images || []).map(() => true);
        if (!it.status) it.status = "pending";
    });
    const firstPending = queue.value.items.findIndex(
        (i) => i.status === "pending",
    );
    index.value = firstPending >= 0 ? firstPending : 0;
    const { data } = await axios.post("/mobix/mx-category-list");
    categoryList.value = Array.isArray(data) ? data : data?.data || [];
    if (current.value?.category_id) await fetchSubs(current.value.category_id);
});

const goTo = async (i) => {
    if (i < 0 || i >= items.value.length) return;
    index.value = i;
    if (current.value?.category_id) await fetchSubs(current.value.category_id);
    else subList.value = [];
};

// ← / → ile önceki/sonraki ürün (yazı alanlarındayken çalışmaz)
const onKey = (e) => {
    const tag = (document.activeElement?.tagName || "").toUpperCase();
    if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        document.activeElement?.isContentEditable
    )
        return;
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        goTo(index.value - 1);
    } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        goTo(index.value + 1);
    }
};
onMounted(() => window.addEventListener("keydown", onKey));
onUnmounted(() => window.removeEventListener("keydown", onKey));

const goNextPending = () => {
    const nx = items.value.findIndex(
        (i, k) => k > index.value && i.status === "pending",
    );
    if (nx >= 0) goTo(nx);
};

const flipOrder = async () => {
    if (!items.value.length) return;
    items.value.reverse();
    persistQueue();
    await goTo(0);
};

const toggleImage = (k) => {
    // Sürükle-bırak sonrası gelen hayalet tıklamayı yoksay
    if (Date.now() - lastDropAt < 350) return;
    if (!current.value) return;
    current.value.included[k] = !current.value.included[k];
    persistQueue();
};

// Sürükle-bırak sıralama (ilk resim = kapak)
const dragImgIdx = ref(null);
const dragOverIdx = ref(null);
let lastDropAt = 0;
const dragImgStart = (k, e) => {
    dragImgIdx.value = k;
    try {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(k));
    } catch (_) {}
};
const dragImgOver = (k, e) => {
    e.preventDefault();
    dragOverIdx.value = k;
};
const dropImg = (k) => {
    const from = dragImgIdx.value;
    dragImgIdx.value = null;
    dragOverIdx.value = null;
    const it = current.value;
    if (from === null || from === k || !it) return;
    const [img] = it.images.splice(from, 1);
    const [inc] = it.included.splice(from, 1);
    it.images.splice(k, 0, img);
    it.included.splice(k, 0, inc);
    lastDropAt = Date.now();
    persistQueue();
};
const dragImgEnd = () => {
    dragImgIdx.value = null;
    dragOverIdx.value = null;
};

// Resim çözünürlükleri (tarayıcıda okunur, rozette gösterilir;
// dar olanlar taramada proxy eleğinden zaten geçmiştir)
const dims = ref({});
const imgDim = (src) => {
    if (dims.value[src]) return dims.value[src];
    dims.value[src] = "…";
    try {
        const im = new window.Image();
        im.onload = () => {
            dims.value[src] = `${im.naturalWidth}×${im.naturalHeight}`;
        };
        im.onerror = () => {
            dims.value[src] = "?";
        };
        im.src = src;
    } catch (_) {
        dims.value[src] = "?";
    }
    return dims.value[src];
};

const setCover = (k) => {
    const it = current.value;
    if (!it || k === 0) return;
    const [img] = it.images.splice(k, 1);
    const [inc] = it.included.splice(k, 1);
    it.images.unshift(img);
    it.included.unshift(inc);
    persistQueue();
};

const skipCurrent = () => {
    if (!current.value) return;
    current.value.status = "skipped";
    current.value.error = "";
    persistQueue();
    goNextPending();
};

const saveCurrent = async () => {
    const it = current.value;
    if (!it || saving.value) return;
    it.error = "";
    if (!it.name?.trim()) {
        it.error = "Ürün adı boş olamaz";
        return;
    }
    const urls = it.images.filter((_, k) => it.included[k]);
    if (!urls.length) {
        it.error = "En az 1 resim seçin (kutulara tıklayın)";
        return;
    }
    saving.value = true;
    try {
        const dl = await axios.post("/lookup/download-images", { urls });
        const ok = dl.data?.success || [];
        if (!ok.length) throw new Error("Resimler indirilemedi");
        const fd = new FormData();
        fd.append("name", it.name.trim());
        fd.append("prodecer_id", queue.value.prodecer.id);
        if (it.category_id) fd.append("category_id", it.category_id);
        if (it.category_sub_id)
            fd.append("category_sub_id", it.category_sub_id);
        fd.append("season", String(new Date().getFullYear()));
        ok.forEach((x) => fd.append("download_urls[]", x.url));
        await axios.post("/mobix/product/set-insert", fd);
        it.status = "inserted";
        persistQueue();
        apiLog({
            script_id: queue.value.scriptDbId || null,
            prodecer_id: queue.value.prodecer?.id,
            action: "insert",
            message: `Eklendi: ${it.name} (${ok.length} görsel)`,
            meta: { url: it.url, images: ok.length },
        });
        goNextPending();
    } catch (e) {
        it.error =
            e.response?.data?.msg ||
            e.response?.data?.message ||
            e.message ||
            "Kaydedilemedi";
        apiLog({
            script_id: queue.value.scriptDbId || null,
            prodecer_id: queue.value.prodecer?.id,
            action: "insert_error",
            message: `Eklenemedi: ${it.name || it.url} — ${it.error}`,
            meta: { url: it.url },
        });
        persistQueue();
    } finally {
        saving.value = false;
    }
};

const statusBadge = (st) =>
    st === "inserted"
        ? "bg-green-100 text-green-700"
        : st === "skipped"
          ? "bg-slate-100 text-slate-500"
          : "bg-amber-100 text-amber-700";
const statusText = (st) =>
    st === "inserted" ? "Eklendi" : st === "skipped" ? "Atlandı" : "Bekliyor";
</script>

<template>
    <Head title="Ürün Kontrol" />
    <div class="flex flex-col gap-4 p-4">
        <Toolbar>
            <template #start>
                <div class="flex items-center gap-3">
                    <a
                        href="/mobix/prodecer/autoscript"
                        class="text-sm text-sky-600 hover:underline"
                        >← Tarama</a
                    >
                    <div class="font-bold">
                        🔍 Ürün Kontrol
                        <span
                            v-if="queue?.scriptName"
                            class="text-xs font-normal text-slate-400"
                            >{{ queue.scriptName }} · {{ inserted }}/{{
                                items.length
                            }}
                            eklendi</span
                        >
                    </div>
                </div>
            </template>
            <template #end>
                <div class="flex gap-2">
                    <Button
                        label="⇅ Sırayı Çevir"
                        size="small"
                        outlined
                        severity="secondary"
                        title="Listeyi ters çevir (sondan başa / baştan sona)"
                        @click="flipOrder"
                    />
                    <Button
                        label="Önceki"
                        size="small"
                        outlined
                        :disabled="!items.length || index <= 0"
                        @click="goTo(index - 1)"
                    />
                    <Button
                        label="Sonraki"
                        size="small"
                        outlined
                        :disabled="!items.length || index >= items.length - 1"
                        @click="goTo(index + 1)"
                    />
                </div>
            </template>
        </Toolbar>

        <div
            v-if="!items.length"
            class="bg-white border rounded-2xl p-10 text-center text-sm text-slate-500"
        >
            Kuyruk boş. Önce
            <a href="/mobix/prodecer/autoscript" class="text-sky-600 underline"
                >Otomatik Ürün Yükleme</a
            >
            sayfasında tarama yapıp <b>Kontrole Gönder</b>'e basın.
        </div>

        <div v-else>
            <ProgressBar :value="pct" :showValue="true" class="mb-1" />
            <div class="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <!-- SOL: üretici + kuyruk -->
                <div class="xl:col-span-4 flex flex-col gap-3">
                    <div class="bg-white border rounded-2xl p-4">
                        <div class="flex gap-3 items-center">
                            <img
                                v-if="queue.prodecer.src"
                                :src="queue.prodecer.src"
                                class="w-14 h-14 rounded-xl border object-cover"
                            />
                            <div>
                                <div class="font-bold">
                                    {{ queue.prodecer.name || "Üretici" }}
                                </div>
                                <div class="text-xs text-slate-400">
                                    {{ queue.prodecer.city_name || "" }}
                                    {{ queue.prodecer.town_name || "" }}
                                </div>
                            </div>
                        </div>
                        <div
                            class="grid grid-cols-3 gap-2 mt-3 text-center text-xs"
                        >
                            <div class="bg-slate-50 rounded-lg p-2">
                                <div class="font-bold text-sm">
                                    {{ queue.prodecer.product_count ?? "—" }}
                                </div>
                                <div class="text-slate-400">Ürün</div>
                            </div>
                            <div class="bg-slate-50 rounded-lg p-2">
                                <div class="font-bold text-sm">
                                    {{
                                        queue.prodecer.existingCount ??
                                        queue.prodecer.seller_count ??
                                        "—"
                                    }}
                                </div>
                                <div class="text-slate-400">Kayıtlı</div>
                            </div>
                            <div class="bg-slate-50 rounded-lg p-2">
                                <div class="font-bold text-sm">
                                    {{ pending }}
                                </div>
                                <div class="text-slate-400">Bekleyen</div>
                            </div>
                        </div>
                        <a
                            v-if="queue.prodecer.source_url"
                            :href="queue.prodecer.source_url"
                            target="_blank"
                            class="block mt-2 text-xs text-sky-600 hover:underline font-mono truncate"
                            >{{ queue.prodecer.source_url }}</a
                        >
                    </div>

                    <div
                        class="bg-white border rounded-2xl p-2 max-h-[460px] overflow-y-auto"
                    >
                        <div
                            v-for="(it, k) in items"
                            :key="k"
                            class="flex items-center gap-2 p-2 rounded-lg cursor-pointer hover:bg-slate-50"
                            :class="
                                k === index
                                    ? 'bg-sky-50 ring-1 ring-sky-200'
                                    : ''
                            "
                            @click="goTo(k)"
                        >
                            <span class="text-xs text-slate-400 w-6">{{
                                k + 1
                            }}</span>
                            <span
                                class="flex-1 text-xs font-bold truncate"
                                :class="
                                    it.status !== 'pending'
                                        ? 'line-through text-slate-400'
                                        : ''
                                "
                                >{{ it.name || "(adsız)" }}</span
                            >
                            <span
                                class="text-[10px] font-bold px-2 py-0.5 rounded"
                                :class="statusBadge(it.status)"
                                >{{ statusText(it.status) }}</span
                            >
                        </div>
                    </div>
                </div>

                <!-- SAĞ: ürün düzenleme -->
                <div
                    v-if="current"
                    class="xl:col-span-8 bg-white border rounded-2xl p-4 flex flex-col gap-3"
                >
                    <div class="flex items-center justify-between">
                        <h3 class="font-bold text-sm">
                            Ürün {{ index + 1 }}/{{ items.length }}
                        </h3>
                        <a
                            :href="current.url"
                            target="_blank"
                            class="text-xs text-sky-600 hover:underline font-mono truncate max-w-[50%]"
                            >{{ current.url }}</a
                        >
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-500"
                            >Ürün Adı</label
                        >
                        <InputText
                            v-model="current.name"
                            class="w-full"
                            @change="persistQueue"
                        />
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-500"
                                >Kategori</label
                            >
                            <Select
                                v-model="current.category_id"
                                :options="categoryList"
                                :optionLabel="catName"
                                optionValue="id"
                                placeholder="Seç"
                                class="w-full"
                                filter
                                showClear
                                @change="onCategoryChange"
                            />
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-500"
                                >Alt Kategori</label
                            >
                            <Select
                                v-model="current.category_sub_id"
                                :options="subList"
                                :optionLabel="catName"
                                optionValue="id"
                                placeholder="Önce kategori seç"
                                class="w-full"
                                filter
                                showClear
                                @change="persistQueue"
                            />
                        </div>
                    </div>
                    <div
                        v-if="current.categoryText"
                        class="text-[11px] text-slate-400"
                    >
                        Sitedeki yazı: "{{ current.categoryText }}"
                        <span v-if="current.catVia"
                            >→ "{{ current.catVia }}" kuralıyla eşleşti</span
                        >
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-500"
                            >Ürün Resimleri ({{
                                current.images.filter(
                                    (_, k) => current.included[k],
                                ).length
                            }}/{{ current.images.length }} seçili — sürükleyip
                            sırala, ilk resim kapak olur)</label
                        >
                        <div
                            class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 mt-1"
                        >
                            <div
                                v-for="(src, k) in current.images"
                                :key="src + k"
                                draggable="true"
                                title="Sürükleyerek sırala"
                                class="relative rounded-lg overflow-hidden border cursor-move group"
                                :class="[
                                    current.included[k]
                                        ? 'border-green-400 ring-1 ring-green-200'
                                        : 'opacity-40 grayscale',
                                    dragOverIdx === k
                                        ? 'ring-2 ring-sky-500 border-sky-500'
                                        : '',
                                    dragImgIdx === k ? 'opacity-30' : '',
                                ]"
                                @click="toggleImage(k)"
                                @dragstart="dragImgStart(k, $event)"
                                @dragover="dragImgOver(k, $event)"
                                @drop.prevent="dropImg(k)"
                                @dragend="dragImgEnd"
                            >
                                <Image
                                    :src="src"
                                    class="w-full h-28 object-cover"
                                    preview
                                    @click.stop
                                />
                                <span
                                    v-if="k === 0"
                                    class="absolute top-1 left-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-white"
                                    >KAPAK</span
                                >
                                <button
                                    v-else
                                    class="absolute top-1 left-1 text-[10px] px-1.5 py-0.5 rounded bg-black/50 text-white opacity-0 group-hover:opacity-100"
                                    title="Kapak yap"
                                    @click.stop="setCover(k)"
                                >
                                    ★
                                </button>
                                <span
                                    class="absolute bottom-1 left-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/60 text-white"
                                    >{{ imgDim(src) }}</span
                                >
                                <span
                                    class="absolute bottom-1 right-1"
                                    @click.stop
                                >
                                    <Checkbox
                                        v-model="current.included[k]"
                                        :binary="true"
                                        @change="persistQueue"
                                    />
                                </span>
                            </div>
                        </div>
                    </div>

                    <Message
                        v-if="current.error"
                        severity="error"
                        :closable="false"
                        >{{ current.error }}</Message
                    >
                    <Message
                        v-if="current.status === 'inserted'"
                        severity="success"
                        :closable="false"
                        >✅ Sisteme eklendi</Message
                    >

                    <div class="flex justify-end gap-2 mt-auto pt-2">
                        <Button
                            label="Atla"
                            severity="secondary"
                            outlined
                            :disabled="saving"
                            @click="skipCurrent"
                        />
                        <Button
                            icon="pi pi-upload"
                            label="Sisteme Ekle"
                            severity="success"
                            :loading="saving"
                            :disabled="current.status === 'inserted'"
                            @click="saveCurrent"
                        />
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
