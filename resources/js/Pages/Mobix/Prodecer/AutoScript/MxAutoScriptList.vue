<script setup>
import { ref, onMounted, watch } from "vue";
import AdminLayout from "@/Pages/AdminLayout.vue";
import { Head } from "@inertiajs/vue3";
import axios from "axios";
import Toolbar from "primevue/toolbar";
import Button from "primevue/button";
import InputText from "primevue/inputtext";
import Paginator from "primevue/paginator";
import { useAutoScript, rowToScript } from "./composables/useAutoScript.js";

defineOptions({ layout: AdminLayout });

const { scripts, scriptPage, load, apiRemoveScript } = useAutoScript();

const producers = ref([]);
const expanded = ref(null); // prodecer_id | "null" | null(kapalı)
const groupScripts = ref([]);
const groupPage = ref({ page: 1, perPage: 20, total: 0 });
const search = ref("");

const loadProducers = async () => {
    const { data } = await axios.post("/mobix/prodecer/autoscript-producers");
    producers.value = Array.isArray(data) ? data : data?.data || [];
};

const loadGroup = async (pid, page = 1) => {
    const { data } = await axios.post("/mobix/prodecer/autoscript-list", {
        page,
        prodecer_id: pid === "null" ? null : pid,
    });
    const rows = data?.data || [];
    groupScripts.value = rows.map(rowToScript);
    groupPage.value = {
        page: data?.current_page || 1,
        perPage: data?.per_page || 20,
        total: data?.total ?? rows.length,
    };
};

const toggleProducer = (pid) => {
    const key = pid === null ? "null" : pid;
    if (expanded.value === key) {
        expanded.value = null;
        return;
    }
    expanded.value = key;
    loadGroup(pid, 1);
};
const onGroupPage = (e) => {
    const pid = expanded.value === "null" ? null : expanded.value;
    loadGroup(pid, e.page + 1);
};

// Arama doluyken tüm scriptlerde düz arama, boşken grup görünümü
let searchTimer = null;
watch(search, () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        if (search.value) load(1, search.value);
    }, 500);
});
const onPage = (e) => load(e.page + 1, search.value);

onMounted(async () => {
    await Promise.all([loadProducers(), load(1, "")]);
});

const goDetail = (db_id) => {
    window.location.href = `/mobix/prodecer/autoscript/detail/${db_id}`;
};

const delScript = async (s, after) => {
    if (!confirm(`"${s.name}" silinsin mi?`)) return;
    await apiRemoveScript(s.db_id);
    await after();
    loadProducers();
};

const fmtDate = (v) => (v ? new Date(v).toLocaleString("tr-TR") : "");
</script>

<template>
    <Head title="Otomatik Ürün Scriptleri" />
    <div class="flex flex-col gap-4 p-4">
        <Toolbar>
            <template #start>
                <div class="font-bold">
                    🤖 Otomatik Ürün Scriptleri
                    <span class="text-xs font-normal text-slate-400"
                        >Üretici → script seç, detaya git</span
                    >
                </div>
            </template>
            <template #end>
                <div class="flex gap-2">
                    <a href="/mobix/prodecer/autoscript/wizard">
                        <Button
                            icon="pi pi-sparkles"
                            label="Sihirbaz"
                            severity="info"
                            size="small"
                        />
                    </a>
                    <a href="/mobix/prodecer/autoscript/add">
                        <Button
                            icon="pi pi-plus"
                            label="Yeni Script"
                            severity="success"
                            size="small"
                        />
                    </a>
                </div>
            </template>
        </Toolbar>

        <div class="flex flex-col gap-2 max-w-3xl">
            <InputText
                v-model="search"
                placeholder="Tüm scriptlerde ara..."
                class="w-full"
            />

            <!-- Arama modu: düz sonuç -->
            <template v-if="search">
                <div
                    v-for="s in scripts"
                    :key="s.db_id"
                    class="border rounded-xl p-3 cursor-pointer hover:border-sky-400 transition bg-white"
                    @click="goDetail(s.db_id)"
                >
                    <div class="font-bold text-sm">
                        {{ s.name || "(adsız)" }}
                        <span
                            v-if="s.prodecer_name"
                            class="ml-1 text-xs font-normal text-slate-400"
                            >· {{ s.prodecer_name }}</span
                        >
                    </div>
                    <div class="text-xs text-slate-400 font-mono truncate">
                        {{ s.source_url }}
                    </div>
                </div>
                <Paginator
                    v-if="scriptPage.total > scriptPage.perPage"
                    :rows="scriptPage.perPage"
                    :totalRecords="scriptPage.total"
                    :first="(scriptPage.page - 1) * scriptPage.perPage"
                    @page="onPage"
                    template="PrevPageLink PageLinks NextPageLink"
                    class="!bg-transparent !p-1"
                />
            </template>

            <!-- Grup modu: üretici akordeonu -->
            <template v-else>
                <div
                    v-for="p in producers"
                    :key="String(p.prodecer_id)"
                    class="border rounded-xl bg-white overflow-hidden"
                    :class="
                        expanded === (p.prodecer_id ?? 'null')
                            ? 'border-sky-500 ring-1 ring-sky-100'
                            : ''
                    "
                >
                    <div
                        class="flex items-center gap-3 p-3 cursor-pointer hover:bg-slate-50"
                        @click="toggleProducer(p.prodecer_id)"
                    >
                        <img
                            v-if="p.src"
                            :src="p.src"
                            class="w-10 h-10 rounded-lg border object-cover"
                        />
                        <div
                            v-else
                            class="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-lg"
                        >
                            📦
                        </div>
                        <div class="flex-1 min-w-0">
                            <div class="font-bold text-sm">{{ p.name }}</div>
                            <div class="text-[11px] text-slate-400">
                                {{ p.script_count }} script
                                <span v-if="p.last_run_at"
                                    >· son tarama
                                    {{ fmtDate(p.last_run_at) }}</span
                                >
                            </div>
                        </div>
                        <span class="text-slate-400 text-sm">{{
                            expanded === (p.prodecer_id ?? "null") ? "▲" : "▼"
                        }}</span>
                    </div>
                    <div
                        v-if="expanded === (p.prodecer_id ?? 'null')"
                        class="border-t border-slate-100 p-2 flex flex-col gap-2 bg-slate-50/50"
                    >
                        <div
                            v-for="s in groupScripts"
                            :key="s.db_id"
                            class="border rounded-lg p-2.5 cursor-pointer hover:border-sky-400 transition bg-white"
                            @click="goDetail(s.db_id)"
                        >
                            <div class="flex justify-between items-start gap-2">
                                <div class="min-w-0">
                                    <div class="font-bold text-[13px]">
                                        {{ s.name || "(adsız)" }}
                                    </div>
                                    <div
                                        class="text-[11px] text-slate-400 font-mono truncate"
                                    >
                                        {{ s.source_url }}
                                    </div>
                                    <div
                                        v-if="s.last_run_at"
                                        class="text-[11px] text-slate-400 mt-0.5"
                                    >
                                        🕘 {{ fmtDate(s.last_run_at) }}
                                        <span v-if="s.last_result">
                                            · {{ s.last_result.read || 0 }}
                                            okundu /
                                            {{ s.last_result.added || 0 }}
                                            yeni</span
                                        >
                                    </div>
                                    <div
                                        v-else
                                        class="text-[11px] text-slate-300 italic"
                                    >
                                        Henüz taranmadı
                                    </div>
                                </div>
                                <Button
                                    icon="pi pi-trash"
                                    severity="danger"
                                    size="small"
                                    text
                                    title="Sil"
                                    @click.stop="
                                        delScript(s, () =>
                                            loadGroup(
                                                p.prodecer_id,
                                                groupPage.page,
                                            ),
                                        )
                                    "
                                />
                            </div>
                        </div>
                        <Paginator
                            v-if="groupPage.total > groupPage.perPage"
                            :rows="groupPage.perPage"
                            :totalRecords="groupPage.total"
                            :first="(groupPage.page - 1) * groupPage.perPage"
                            @page="onGroupPage"
                            template="PrevPageLink PageLinks NextPageLink"
                            class="!bg-transparent !p-1"
                        />
                    </div>
                </div>
                <div
                    v-if="!producers.length"
                    class="text-xs text-slate-400 text-center border border-dashed rounded-xl p-6 bg-white"
                >
                    Henüz script yok — “Yeni Script” ile başla.
                </div>
            </template>
        </div>
    </div>
</template>
