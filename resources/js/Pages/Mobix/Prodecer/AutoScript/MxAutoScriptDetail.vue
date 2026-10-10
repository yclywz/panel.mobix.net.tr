<script setup>
import { ref, reactive, onMounted, computed, watch } from "vue";
import AdminLayout from "@/Pages/AdminLayout.vue";
import { Head } from "@inertiajs/vue3";
import axios from "axios";
import Toolbar from "primevue/toolbar";
import Button from "primevue/button";
import Select from "primevue/select";
import InputText from "primevue/inputtext";
import Message from "primevue/message";

import ScriptForm from "./components/ScriptForm.vue";
import RunPanel from "./components/RunPanel.vue";
import {
    useAutoScript,
    defaultScript,
    rowToScript,
    proxyPageUrl,
    draftKey,
    loadDraft,
    saveDraft,
    clearDraft,
    loadPick,
    clearPick,
    loadProxyBase,
    saveProxyBase,
    setServerDefaultProxyBase,
    setServerDefaultProxyToken,
    proxyTokenFor,
    saveProxyTokenFor,
    saveReviewQueue,
    apiLog,
} from "./composables/useAutoScript.js";

defineOptions({ layout: AdminLayout });

const props = defineProps({
    script: { type: Object, default: null },
    webappUrl: { type: String, default: "" },
    webappToken: { type: String, default: "" },
});
// Sunucudan gelen varsayılanlar (öncelik: kutuda kayıtlı değerler)
setServerDefaultProxyBase(props.webappUrl);
setServerDefaultProxyToken(props.webappToken);

const { apiSaveScript, apiRemoveScript, fetchExistingSlugs } = useAutoScript();

const prodecerList = ref([]);
const categoryList = ref([]);
const form = reactive(
    props.script ? rowToScript(props.script) : defaultScript(),
);
const logs = ref([]);
const runRef = ref(null);
const proxyUrl = ref(loadProxyBase());
const proxyToken = ref(proxyTokenFor(loadProxyBase()));
const proxyChecking = ref(false);
const proxyStatus = ref("");
const scriptLogs = ref([]);

const pickBar = ref(null);
const applyPick = () => {
    const p = pickBar.value;
    if (!p) return;
    if (p.card) form.cardSelector = p.card;
    if (p.link) form.linkSelector = p.link;
    if (p.listUrl && !form.source_url) form.source_url = p.listUrl;
    if (p.name) form.nameSelector = p.name;
    if (p.category) form.categorySelector = p.category;
    if (p.images) form.imageSelector = p.images;
    if (p.detailUrl)
        pushLog({ msg: `🔗 Detay örneği: ${p.detailUrl}`, type: "info" });
    clearPick();
    pickBar.value = null;
    pushLog({ msg: "📥 Inspector seçimi forma yazıldı", type: "success" });
};

const isNew = computed(() => !form.db_id);
const dkey = ref(draftKey(form.db_id));

// Kaldırılan seçenekler sabit değerle çalışır:
// statik mod + kayıtlıları atla + kontrolsüz oto-yükleme kapalı
const forceFixedOptions = () => {
    form.dynamicMode = false;
    form.skipExisting = true;
    form.autoUpload = false;
};
forceFixedOptions();

// Yazdığın her şey taslak olarak otomatik saklanır (600ms debounce)
let draftTimer = null;
watch(
    form,
    () => {
        clearTimeout(draftTimer);
        draftTimer = setTimeout(() => saveDraft(dkey.value, { ...form }), 600);
    },
    { deep: true },
);

const pushLog = ({ msg, type }) => {
    logs.value.unshift({
        msg,
        type,
        at: new Date().toLocaleTimeString("tr-TR"),
    });
    logs.value = logs.value.slice(0, 200);
};

const fetchScriptLogs = async (db_id) => {
    if (!db_id) {
        scriptLogs.value = [];
        return;
    }
    try {
        const { data } = await axios.post("/mobix/prodecer/autoscript-logs", {
            script_id: db_id,
        });
        scriptLogs.value = data?.data || data || [];
    } catch (_) {
        scriptLogs.value = [];
    }
};

const onProxyChange = () => {
    proxyUrl.value = saveProxyBase(proxyUrl.value);
    // Adres değişince o adresin tokenı kutuya gelir
    proxyToken.value = proxyTokenFor(proxyUrl.value);
    pushLog({ msg: `🌐 Proxy adresi: ${proxyUrl.value}`, type: "info" });
};

const onProxyTokenChange = () => {
    proxyToken.value = saveProxyTokenFor(proxyUrl.value, proxyToken.value);
    pushLog({
        msg: proxyToken.value
            ? `🔑 Token kaydedildi (${proxyUrl.value})`
            : "🔑 Token temizlendi (açık mod)",
        type: "info",
    });
};

// Motor ölü proxy'den çalışana otomatik geçtiğinde kutuyu da güncelle
const onProxyBase = (base) => {
    proxyUrl.value = saveProxyBase(base);
    proxyToken.value = proxyTokenFor(base);
    pushLog({
        msg: `🔀 Çalışan proxy'ye geçildi: ${base}`,
        type: "success",
    });
};

const checkProxy = async () => {
    const base = saveProxyBase(proxyUrl.value);
    proxyUrl.value = base;
    proxyChecking.value = true;
    proxyStatus.value = "";
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch(`${base}/health`, { signal: ctrl.signal });
        clearTimeout(t);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json().catch(() => ({}));
        proxyStatus.value = `✅ bağlı${data.version ? " (v" + data.version + ")" : ""}`;
        pushLog({
            msg: `✅ Proxy bağlı: ${base}`,
            type: "success",
        });
    } catch (e) {
        proxyStatus.value = "❌ ulaşılamıyor";
        pushLog({
            msg: `❌ Proxy'ye ulaşılamıyor: ${base} — ${e.message}`,
            type: "error",
        });
    } finally {
        proxyChecking.value = false;
    }
};

const fetchProdecers = async () => {
    const { data } = await axios.post("/mobix/prodecer/list", {
        page: 1,
        search: "",
        orderby: "id@desc",
        grid: "map",
    });
    const rows = Array.isArray(data) ? data : data?.data || [];
    prodecerList.value = rows.map((r) => ({
        id: r.id,
        name: r.name,
        src: r.src,
        country_name: r.country_name,
        city_name: r.city_name,
        town_name: r.town_name,
        seller_count: r.seller_count,
        product_count: r.product_count,
        special_product_count: r.special_product_count,
    }));
};

const fetchProducerSites = async (id) => {
    try {
        const { data } = await axios.get(`/mobix/prodecer/detail/${id}`, {
            headers: { "X-Inertia": true },
        });
        return data?.props?.detail || {};
    } catch (_) {
        return {};
    }
};

const fetchCategories = async () => {
    const { data } = await axios.post("/mobix/mx-category-list");
    categoryList.value = Array.isArray(data) ? data : data?.data || [];
};

onMounted(async () => {
    await Promise.all([fetchProdecers(), fetchCategories()]);
    const draft = loadDraft(dkey.value);
    if (draft?.data) {
        Object.assign(form, { ...defaultScript(), ...draft.data });
        forceFixedOptions();
        pushLog({
            msg: "📝 Son taslak geri yüklendi — kaldığın yerden devam",
            type: "info",
        });
    }
    fetchScriptLogs(form.db_id);
    const held = loadPick();
    if (held && (held.card || held.name || held.images)) pickBar.value = held;
});

const persistForm = async () => {
    if (!form.cardSelector || !form.nameSelector || !form.imageSelector) {
        pushLog({
            msg: "❌ Kaydetmeden önce kart + ad + resim seçicileri doldurun",
            type: "error",
        });
        return null;
    }
    if (!form.name) form.name = `Script ${new Date().toLocaleString("tr-TR")}`;
    try {
        const saved = await apiSaveScript({ ...form });
        clearDraft(dkey.value);
        if (isNew.value) {
            window.location.href = `/mobix/prodecer/autoscript/detail/${saved.db_id}`;
            return saved;
        }
        Object.assign(form, saved);
        fetchScriptLogs(saved.db_id);
        pushLog({
            msg: `💾 Script kaydedildi: ${form.name}`,
            type: "success",
        });
        return saved;
    } catch (e) {
        pushLog({
            msg:
                "❌ Kaydedilemedi: " + (e.response?.data?.message || e.message),
            type: "error",
        });
        return null;
    }
};

const deleteOne = async () => {
    if (!form.db_id || !confirm(`"${form.name}" silinsin mi?`)) return;
    try {
        const { apiRemoveScript } = useAutoScript();
        await apiRemoveScript(form.db_id);
        window.location.href = "/mobix/prodecer/autoscript";
    } catch (e) {
        pushLog({ msg: "❌ Silinemedi: " + e.message, type: "error" });
    }
};

const onProducerPicked = async () => {
    if (!form.prodecer_id) return;
    const d = await fetchProducerSites(form.prodecer_id);
    const site = d.product_site_1 || d.product_site_2 || "";
    if (site && !form.source_url) {
        form.source_url = site.startsWith("http") ? site : `https://${site}`;
        pushLog({
            msg: `🌐 Üretici sitesi dolduruldu: ${form.source_url}`,
            type: "info",
        });
    }
};

// Taramayı başlat: kayıtlı değilse önce kaydet (damga+log satıra işlesin)
const onStartRequest = async () => {
    if (!form.db_id) {
        const saved = await persistForm();
        if (!saved) return;
    }
    runRef.value?.start(fetchExistingSlugs);
};

// Tarama bitince (başarılı/hatalı/durdurulmuş fark etmez): son tarama damgası + özet logu
const onDone = async (payload) => {
    const results = Array.isArray(payload) ? payload : payload?.results || [];
    const runErr = Array.isArray(payload) ? "" : payload?.error || "";
    const stopped = Array.isArray(payload) ? false : !!payload?.stopped;
    const read = (results || []).length;
    const added = (results || []).filter((r) => r.selected).length;
    const existing = (results || []).filter((r) => r.exists).length;
    const errors = (results || []).filter((r) => r.error).length;
    const db_id = form.db_id || null;
    if (!db_id) return;
    const result = {
        read,
        added,
        existing,
        errors,
        failed: runErr ? 1 : 0,
        stopped: stopped ? 1 : 0,
    };
    const { apiTouchRun } = useAutoScript();
    await apiTouchRun(db_id, result);
    const summary = runErr
        ? `Tarama hata ile bitti (${runErr}) — ${read} okundu`
        : stopped
          ? `Tarama durduruldu — ${read} okundu, ${added} yeni`
          : `Tarama bitti — ${read} okundu, ${added} yeni, ${existing} kayıtlı, ${errors} hata`;
    apiLog({
        script_id: db_id,
        prodecer_id: form.prodecer_id,
        action: "run",
        message: summary,
        meta: result,
    });
    const s = { last_run_at: new Date().toISOString(), last_result: result };
    Object.assign(form, s);
    fetchScriptLogs(db_id);
};

// Seçilenleri kontrol (detay) sayfasına gönder
const goReview = async () => {
    const rows = (runRef.value?.results || []).filter(
        (r) => r.selected && !r.error && !r.inserted,
    );
    if (!rows.length) {
        pushLog({ msg: "❌ Önce sonuç listesinden ürün seçin", type: "error" });
        return;
    }
    // Kuyruk DB'ye bağlı: önce script kayıtlı olmalı
    if (!form.db_id) {
        const saved = await persistForm();
        if (!saved) return;
    }
    const p = prodecerList.value.find((x) => x.id === form.prodecer_id) || {
        id: form.prodecer_id,
        name: "",
    };
    saveReviewQueue({
        scriptId: form.id,
        scriptDbId: form.db_id,
        scriptName: form.name,
        prodecer: {
            ...p,
            source_url: form.source_url,
            existingCount: runRef.value?.existingCount || 0,
        },
        // Site yeniden eskiye sıralı: yeniler arkada kalmasın diye sondan başla
        items: rows.reverse().map((r) => ({
            url: r.url,
            name: r.name,
            slug: r.slug,
            categoryText: r.categoryText,
            category_id: r.category_id,
            category_sub_id: r.category_sub_id,
            catVia: r.catVia,
            images: [...(r.images || [])],
            included: (r.images || []).map(() => true),
            status: "pending",
            error: "",
        })),
    });
    window.location.href = "/mobix/prodecer/autoscript-review";
};

const previewUrl = computed(() =>
    form.source_url ? proxyPageUrl(form.source_url) : "",
);
</script>

<template>
    <Head :title="isNew ? 'Yeni Script' : form.name || 'Script Detayı'" />
    <div class="flex flex-col gap-4 p-4">
        <div
            class="flex flex-wrap items-center gap-2 bg-white border rounded-2xl px-3 py-2"
        >
            <span class="text-xs font-bold text-slate-500">🌐 Proxy:</span>
            <InputText
                v-model="proxyUrl"
                class="flex-1 min-w-[240px] font-mono text-xs"
                placeholder="https://webproxy.mobixsys.com"
                @change="onProxyChange"
            />
            <span class="text-xs font-bold text-slate-500">🔑 Token:</span>
            <InputText
                v-model="proxyToken"
                type="password"
                class="w-48 font-mono text-xs"
                placeholder="Boş = açık mod"
                autocomplete="off"
                @change="onProxyTokenChange"
            />
            <Button
                label="Kontrol Et"
                size="small"
                outlined
                :loading="proxyChecking"
                @click="checkProxy"
            />
            <span v-if="proxyStatus" class="text-xs font-bold">{{
                proxyStatus
            }}</span>
            <span class="text-[11px] text-slate-400"
                >Test/tarama bu adres üzerinden çalışır ·
                <span
                    v-if="/localhost|127\.0\.0\.1/.test(proxyUrl || '')"
                    class="text-amber-600 font-bold"
                    >localhost = bu bilgisayar (sunucu değil)</span
                ></span
            >
        </div>

        <Toolbar>
            <template #start>
                <div class="flex items-center gap-3">
                    <a
                        href="/mobix/prodecer/autoscript"
                        class="text-sm text-sky-600 hover:underline"
                        >← Scriptler</a
                    >
                    <div class="font-bold">
                        {{ isNew ? "➕ Yeni Script" : form.name }}
                    </div>
                </div>
            </template>
            <template #end>
                <div class="flex gap-2">
                    <Button
                        v-if="!isNew"
                        icon="pi pi-trash"
                        severity="danger"
                        size="small"
                        outlined
                        @click="deleteOne"
                    />
                    <Button
                        icon="pi pi-save"
                        :label="isNew ? 'Oluştur' : 'Kaydet'"
                        size="small"
                        severity="success"
                        @click="persistForm"
                    />
                </div>
            </template>
        </Toolbar>

        <Message
            v-if="pickBar"
            severity="success"
            :closable="false"
            class="text-xs"
        >
            <div class="flex flex-wrap items-center gap-2">
                <span class="font-bold">📥 Inspector'dan seçim geldi:</span>
                <span
                    v-if="pickBar.card"
                    class="font-mono bg-white/60 rounded px-1"
                    >kart:{{ pickBar.card }}</span
                >
                <span
                    v-if="pickBar.name"
                    class="font-mono bg-white/60 rounded px-1"
                    >ad:{{ pickBar.name }}</span
                >
                <div class="flex-1" />
                <Button
                    label="Forma Yaz"
                    size="small"
                    severity="success"
                    @click="applyPick"
                />
                <Button
                    label="Vazgeç"
                    size="small"
                    text
                    @click="(clearPick(), (pickBar = null))"
                />
            </div>
        </Message>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <!-- sol: form -->
            <div class="xl:col-span-5">
                <div class="bg-white border rounded-2xl p-4">
                    <div class="flex justify-between items-center mb-3">
                        <h3 class="font-bold text-sm">
                            📦 Element Seçiciler (name + kategori + resimler)
                        </h3>
                        <div class="flex gap-2">
                            <Select
                                v-model="form.prodecer_id"
                                :options="prodecerList"
                                optionLabel="name"
                                optionValue="id"
                                placeholder="Üretici"
                                class="w-48"
                                filter
                                showClear
                                @change="onProducerPicked"
                            />
                        </div>
                    </div>
                    <ScriptForm
                        :model-value="form"
                        :prodecer-list="prodecerList"
                        :category-list="categoryList"
                        @update:model-value="Object.assign(form, $event)"
                    />
                    <div class="flex justify-end mt-3">
                        <Button
                            icon="pi pi-save"
                            :label="isNew ? 'Oluştur' : 'Scripti Kaydet'"
                            severity="success"
                            @click="persistForm"
                        />
                    </div>
                </div>
            </div>

            <!-- sağ: çalıştırma -->
            <div class="xl:col-span-7">
                <div v-if="!isNew" class="bg-white border rounded-2xl p-4">
                    <RunPanel
                        ref="runRef"
                        :script="{ ...form }"
                        :category-list="categoryList"
                        @log="pushLog"
                        @start-request="onStartRequest"
                        @review-request="goReview"
                        @proxy-base="onProxyBase"
                        @done="onDone"
                    />
                </div>
                <Message v-else severity="info" :closable="false">
                    Tarama yapmak için önce scripti oluşturun.
                </Message>
            </div>
        </div>

        <!-- alt: loglar (stick'siz) -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
                class="bg-slate-900 text-slate-100 rounded-2xl p-3 overflow-y-auto font-mono text-[11px] h-[300px]"
            >
                <div class="font-bold mb-2">📟 Canlı Log</div>
                <div v-if="!logs.length" class="opacity-50">
                    Henüz işlem yok.
                </div>
                <div
                    v-for="(l, i) in logs"
                    :key="i"
                    class="mb-1 break-words"
                    :class="
                        l.type === 'error'
                            ? 'text-red-400'
                            : l.type === 'success'
                              ? 'text-green-400'
                              : 'text-slate-200'
                    "
                >
                    <span class="opacity-50">[{{ l.at }}]</span> {{ l.msg }}
                </div>
            </div>
            <div
                v-if="!isNew"
                class="bg-white border rounded-2xl p-3 overflow-y-auto h-[300px]"
            >
                <div class="text-xs font-bold text-slate-500 mb-2">
                    📜 Son İşlemler
                </div>
                <div
                    v-if="!scriptLogs.length"
                    class="text-[11px] text-slate-400 italic"
                >
                    Kayıtlı işlem yok
                </div>
                <div
                    v-for="l in scriptLogs"
                    :key="l.id"
                    class="text-[11px] py-1 border-b last:border-0 border-slate-100"
                >
                    <div
                        class="text-slate-500 font-mono"
                        v-text="new Date(l.created_at).toLocaleString('tr-TR')"
                    ></div>
                    <div class="text-slate-700" v-text="l.message"></div>
                </div>
            </div>
        </div>
    </div>
</template>
