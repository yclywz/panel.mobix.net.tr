<script setup>
import { ref, computed } from "vue";
import axios from "axios";
import Button from "primevue/button";
import Checkbox from "primevue/checkbox";
import ProgressBar from "primevue/progressbar";
import Message from "primevue/message";
import Image from "primevue/image";
import {
    slugifyTR,
    fetchDocSmart,
    verifyWidths,
    dedupeImages,
    proxyCandidates,
    queryText,
    queryImages,
    elText,
    absolutize,
    proxyBase,
    apiLog,
} from "../composables/useAutoScript.js";

const props = defineProps({
    script: { type: Object, required: true },
    categoryList: { type: Array, default: () => [] },
});
const emit = defineEmits(["log", "done", "review-request", "proxy-base"]);

const running = ref(false);
const stopFlag = ref(false);
const phase = ref("idle"); // idle | listing | detail | downloading | inserting | finished
const progress = ref(0);
const statusText = ref("Hazır");
const links = ref([]); // { url, namePreview }
const results = ref([]); // { url, name, slug, categoryText, category_id, category_sub_id, images[], exists, selected, inserted, error }
const existingCount = ref(0);
const existingSlugs = ref(new Set());
const runError = ref("");

const log = (msg, type = "info") =>
    emit("log", { msg, type, at: new Date().toLocaleTimeString("tr-TR") });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// İnsan ritmi: verilen sürenin ±%30'u rastgele sapma (bot izini kırar)
const nap = (ms) => {
    const base = Math.max(300, ms || 1500);
    return sleep(Math.round(base * (0.7 + Math.random() * 0.6)));
};
const pct = computed(() => Math.round(progress.value));

// Teste/taramaya başlamadan proxy zincirinde çalışanı bul
const checkProxyAlive = async () => {
    for (const base of proxyCandidates()) {
        try {
            const ctrl = new AbortController();
            const t = setTimeout(() => ctrl.abort(), 8000);
            const r = await fetch(`${base}/health`, {
                signal: ctrl.signal,
            });
            clearTimeout(t);
            if (!r.ok) throw new Error("HTTP " + r.status);
            if (base !== proxyBase()) emit("proxy-base", base);
            return true;
        } catch (_) {}
    }
    log(
        "❌ Hiçbir proxy adresine ulaşılamıyor — üstteki Proxy kutusunu ve Kontrol Et sonucunu kontrol edin",
        "error",
    );
    statusText.value = "Proxy'ye ulaşılamıyor";
    return false;
};

// Tüm yüklemeler buradan geçer: kayıtlı proxy ölü ise otomatik yedeğe düşer.
const lastBase = ref("");
const loadDoc = async (url) => {
    const { doc, base, fellBack } = await fetchDocSmart(
        url,
        !!props.script.dynamicMode,
    );
    lastBase.value = base;
    if (fellBack) emit("proxy-base", base);
    return doc;
};

const resolveCategory = (siteText) => {
    const t = (siteText || "").toLocaleLowerCase("tr-TR");
    for (const row of props.script.categoryMap || []) {
        if (
            row.match &&
            t.includes(String(row.match).toLocaleLowerCase("tr-TR"))
        ) {
            return {
                category_id: row.category_id || null,
                category_sub_id: row.category_sub_id || null,
                via: row.match,
            };
        }
    }
    return {
        category_id: props.script.default_category_id || null,
        category_sub_id: props.script.default_category_sub_id || null,
        via: "varsayılan",
    };
};

// ---- 1) Liste sayfalarını gez, detay linklerini topla ----
const collectLinks = async () => {
    phase.value = "listing";
    const s = props.script;
    const seen = new Set();
    const out = [];
    const seenPages = new Set();
    let pageUrl = s.source_url;

    for (let p = 1; p <= (s.maxPages || 5); p++) {
        if (stopFlag.value) break;
        if (seenPages.has(pageUrl)) {
            log(
                "↩ Bu sayfa zaten gezildi (ileri/geri döngüsü) — sayfalama durduruldu. Sonraki-seçicinin hep İLERİ linkini verdiğinden emin olun (örn. [rel=next])",
            );
            break;
        }
        seenPages.add(pageUrl);
        statusText.value = `Liste taranıyor (${p}/${s.maxPages})`;
        log(`📄 Liste sayfası: ${pageUrl}`);
        const doc = await loadDoc(pageUrl);
        let cards = [];
        try {
            cards = Array.from(doc.querySelectorAll(s.cardSelector));
        } catch (e) {
            throw new Error("Kart seçici hatalı: " + e.message);
        }

        log(`▪ ${cards.length} kart bulundu`);
        let newOnPage = 0;
        for (const card of cards) {
            if (out.length >= (s.maxProducts || 100)) break;
            let a = null;
            try {
                a = card.matches?.(s.linkSelector)
                    ? card
                    : card.querySelector(s.linkSelector);
            } catch (_) {}
            const href = a?.getAttribute?.("href") || a?.href || "";
            if (!href) continue;
            const abs = absolutize(pageUrl, href);
            if (seen.has(abs)) continue;
            seen.add(abs);
            out.push({
                url: abs,
                namePreview: elText(card).slice(0, 80),
            });
            newOnPage++;
        }
        if (!newOnPage) {
            log("▪ Bu sayfada yeni link yok — sayfalama durduruldu");
            break;
        }
        progress.value = (p / (s.maxPages || 5)) * 30;

        // sonraki sayfa — öncelik: 1) link seçici 2) sayfa parametresi 3) ?page= tahmini
        let next = "";
        if (s.nextPageSelector) {
            try {
                const nEl = doc.querySelector(s.nextPageSelector);
                const nh = nEl?.getAttribute?.("href");
                if (nh) next = absolutize(pageUrl, nh);
                else
                    log(
                        `⚠ Sonraki-sayfa seçicisi eşleşmedi ya da href yok [${s.nextPageSelector}] — sayfalama burada bitti`,
                    );
            } catch (_) {}
        } else if (s.pageParam) {
            try {
                const u = new URL(pageUrl);
                const cur = parseInt(u.searchParams.get(s.pageParam)) || 1;
                u.searchParams.set(s.pageParam, String(cur + 1));
                next = u.href;
                log(`➡ ?${s.pageParam}=${cur + 1} ile devam`);
            } catch (_) {}
        } else {
            // ?page= / ?sayfa= artırma denemesi
            try {
                const u = new URL(pageUrl);
                const keys = ["page", "sayfa", "p"];
                let k = keys.find((x) => u.searchParams.has(x));
                if (!k) {
                    k = "page";
                    u.searchParams.set(k, String(p + 1));
                } else
                    u.searchParams.set(
                        k,
                        String(Number(u.searchParams.get(k)) + 1),
                    );
                next = u.href;
            } catch (_) {}
        }
        if (!next || seen.has("page:" + next)) {
            // link yoksa dur; ?page= denemesi boş sayfa verebilir — 1 boş kartta dur
            if (!cards.length) break;
            if (s.nextPageSelector) break;
        }
        pageUrl = next;
        await nap(s.pageDelayMs || 1500);
        if (out.length >= (s.maxProducts || 100)) break;
    }
    links.value = out;
    return out;
};

// ---- 2) Detay sayfalarını gez, name/kategori/resim çıkar ----
const collectDetails = async (list, onOne) => {
    phase.value = "detail";
    const s = props.script;
    const selectors = String(s.imageSelector || "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
    let i = 0;
    for (const item of list) {
        if (stopFlag.value) break;
        i++;
        statusText.value = `Detay okunuyor (${i}/${list.length})`;
        progress.value = 30 + (i / list.length) * 70;
        try {
            const doc = await loadDoc(item.url);
            const name = queryText(doc, s.nameSelector);
            const categoryText = queryText(doc, s.categorySelector);
            let images = [];
            for (const sel of selectors)
                images.push(...queryImages(doc, sel, item.url));
            images = [...new Set(images)].slice(0, 12);
            // Dar resimleri proxy'nin hazır eleğinden geçir (sabit 1000px)
            const minW = s.minImageWidth || 1000;
            if (images.length && minW > 0) {
                try {
                    const verified = await verifyWidths(
                        lastBase.value || proxyBase(),
                        images,
                        minW,
                    );
                    const ok = new Set(verified.map((v) => v.src));
                    const before = images.length;
                    images = images.filter((u) => ok.has(u));
                    if (images.length < before)
                        log(
                            `▪ ${before - images.length} dar resim elendi (<${minW}px): ${name || item.url}`,
                        );
                    // Aynı karenin kopyaları: en geniş hali tutulur
                    const deduped = dedupeImages(verified);
                    if (deduped.length < images.length)
                        log(
                            `▪ ${images.length - deduped.length} kopya resim elendi (aynı karenin farklı boyutu)`,
                        );
                    images = deduped;
                } catch (e) {
                    log(
                        `⚠ genişlik eleği çalışmadı, resimler aynen alındı: ${e.message}`,
                    );
                }
            }
            const slug = slugifyTR(name);
            const exists = s.skipExisting
                ? existingSlugs.value.has(slug)
                : false;
            const cat = resolveCategory(categoryText);
            const row = {
                url: item.url,
                name,
                slug,
                categoryText,
                category_id: cat.category_id,
                category_sub_id: cat.category_sub_id,
                catVia: cat.via,
                images,
                exists,
                selected:
                    !exists &&
                    !!name &&
                    images.length >= (s.minImageCount || 1),
                inserted: false,
                error: !name
                    ? "Ad bulunamadı — name seçiciyi kontrol et"
                    : images.length < (s.minImageCount || 1)
                      ? `Yetersiz resim (${images.length})`
                      : "",
            };
            results.value.push(row);
            onOne?.(row);
            if (s.autoUpload && row.selected && !row.error)
                await insertOne(row);
        } catch (e) {
            results.value.push({
                url: item.url,
                name: "",
                slug: "",
                categoryText: "",
                images: [],
                exists: false,
                selected: false,
                inserted: false,
                error: e.message,
            });
        }
        await nap(s.detailDelayMs || 2500);
    }
};

// ---- 3) Tek ürünü indir + sisteme kaydet ----
const insertOne = async (row) => {
    const s = props.script;
    try {
        // resimleri temp'e indir
        const dl = await axios.post("/lookup/download-images", {
            urls: row.images,
        });
        const ok = dl.data?.success || [];
        if (!ok.length) throw new Error("Resim indirilemedi");
        const download_urls = ok.map((x) => x.url);
        // ürünü aç
        const fd = new FormData();
        fd.append("name", row.name);
        fd.append("prodecer_id", s.prodecer_id);
        if (row.category_id) fd.append("category_id", row.category_id);
        if (row.category_sub_id)
            fd.append("category_sub_id", row.category_sub_id);
        fd.append("season", String(new Date().getFullYear()));
        download_urls.forEach((u) => fd.append("download_urls[]", u));
        await axios.post("/mobix/product/set-insert", fd);
        row.inserted = true;
        row.selected = false;
        log(`✅ Eklendi: ${row.name} (${ok.length} görsel)`, "success");
    } catch (e) {
        row.error = e.response?.data?.message || e.message;
        log(`❌ Eklenemedi: ${row.name || row.url} — ${row.error}`, "error");
    }
};

const start = async (fetchExisting) => {
    if (running.value) return;
    if (
        !props.script.cardSelector ||
        !props.script.nameSelector ||
        !props.script.imageSelector
    ) {
        log("❌ cardSelector + nameSelector + imageSelector zorunlu", "error");
        return;
    }
    running.value = true;
    stopFlag.value = false;
    results.value = [];
    links.value = [];
    progress.value = 0;
    if (!(await checkProxyAlive())) {
        running.value = false;
        return;
    }
    {
        const s = props.script;
        log(
            `🧩 Kart:[${s.cardSelector}] Link:[${s.linkSelector}] Ad:[${s.nameSelector}] Kat:[${s.categorySelector}] Resim:[${s.imageSelector}] Sayfa:${s.nextPageSelector || (s.pageParam ? "?" + s.pageParam + "=" : "-")}${s.dynamicMode ? " · dinamik" : ""}`,
        );
        log(`🌐 Kaynak: ${s.source_url}`);
        if (s.db_id)
            apiLog({
                script_id: s.db_id,
                prodecer_id: s.prodecer_id,
                action: "run_start",
                message: `Tarama başladı — ${s.source_url}`,
                meta: null,
            });
    }
    try {
        statusText.value = "Mevcut ürünler kontrol ediliyor...";
        existingSlugs.value = await fetchExisting(props.script.prodecer_id);
        existingCount.value = existingSlugs.value.size;
        log(`ℹ Üreticide kayıtlı ${existingCount.value} ürün slug'ı yüklendi`);

        const list = await collectLinks();
        log(`🔗 ${list.length} detay linki toplandı`, "success");
        await collectDetails(list);

        const yeni = results.value.filter((r) => r.selected).length;
        const varOlan = results.value.filter((r) => r.exists).length;
        phase.value = "finished";
        progress.value = 100;
        statusText.value = `Bitti — ${results.value.length} okundu, ${yeni} yeni, ${varOlan} zaten kayıtlı`;
        log(`🏁 ${statusText.value}`, "success");
    } catch (e) {
        phase.value = "finished";
        statusText.value = "Hata: " + e.message;
        log("❌ " + e.message, "error");
        runError.value = e.message;
    } finally {
        running.value = false;
        emit("done", {
            results: results.value,
            error: runError.value,
            stopped: stopFlag.value,
        });
        runError.value = "";
    }
};

const stop = () => {
    stopFlag.value = true;
    log("⏹ Durdurma istendi...");
};

const toggleAll = (v) =>
    results.value.forEach((r) => {
        if (!r.exists && !r.error && !r.inserted) r.selected = v;
    });

defineExpose({ start, stop, results, existingCount });
</script>

<template>
    <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center gap-2">
            <slot name="actions" />
            <div class="flex-1" />
            <Button
                v-if="!running"
                icon="pi pi-play"
                label="Taramayı Başlat"
                severity="success"
                @click="$emit('start-request')"
            />
            <Button
                v-else
                icon="pi pi-stop"
                label="Durdur"
                severity="danger"
                @click="stop"
            />
            <Button
                icon="pi pi-eye"
                label="Kontrole Gönder"
                severity="info"
                :disabled="!results.filter((r) => r.selected).length || running"
                @click="$emit('review-request')"
            />
            <Button
                label="Tümünü seç"
                size="small"
                text
                @click="toggleAll(true)"
            />
            <Button
                label="Seçimi bırak"
                size="small"
                text
                @click="toggleAll(false)"
            />
        </div>

        <Message
            v-if="phase !== 'idle'"
            :severity="phase === 'finished' ? 'success' : 'info'"
            :closable="false"
        >
            {{ statusText }}
            <span v-if="existingCount">· kayıtlı: {{ existingCount }}</span>
            <span v-if="links.length">· link: {{ links.length }}</span>
        </Message>
        <ProgressBar v-if="running || pct > 0" :value="pct" :showValue="true" />

        <div v-if="results.length" class="border rounded-xl overflow-hidden">
            <table class="w-full text-xs">
                <thead>
                    <tr class="bg-slate-50 text-slate-500 uppercase">
                        <th class="p-2 w-8"></th>
                        <th class="p-2 text-left">Ürün (siteden)</th>
                        <th class="p-2 text-left">Kategori yazısı → eşleşme</th>
                        <th class="p-2 text-center">Resim</th>
                        <th class="p-2 text-center">Durum</th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="(r, i) in results"
                        :key="i"
                        class="border-t hover:bg-slate-50/60"
                    >
                        <td class="p-2 text-center">
                            <Checkbox
                                v-model="r.selected"
                                :binary="true"
                                :disabled="
                                    r.exists || !!r.inserted || !!r.error
                                "
                            />
                        </td>
                        <td class="p-2">
                            <a
                                :href="r.url"
                                target="_blank"
                                class="text-sky-600 hover:underline font-bold"
                                >{{ r.name || "(adsız)" }}</a
                            >
                            <div
                                class="text-slate-400 font-mono truncate max-w-[320px]"
                            >
                                {{ r.url }}
                            </div>
                            <div v-if="r.error" class="text-red-500">
                                {{ r.error }}
                            </div>
                        </td>
                        <td class="p-2">
                            <div class="text-slate-600">
                                {{ r.categoryText || "—" }}
                            </div>
                            <div class="text-slate-400">
                                → kat:{{ r.category_id || "—" }} / alt:{{
                                    r.category_sub_id || "—"
                                }}
                                <span class="italic">({{ r.catVia }})</span>
                            </div>
                        </td>
                        <td class="p-2">
                            <div class="flex gap-1 justify-center">
                                <Image
                                    v-for="(src, k) in r.images.slice(0, 3)"
                                    :key="k"
                                    :src="src"
                                    width="48"
                                    height="48"
                                    class="rounded border object-cover"
                                    preview
                                />
                                <span
                                    v-if="r.images.length > 3"
                                    class="text-slate-400 self-center"
                                    >+{{ r.images.length - 3 }}</span
                                >
                            </div>
                        </td>
                        <td class="p-2 text-center">
                            <span
                                v-if="r.inserted"
                                class="px-2 py-1 rounded bg-green-100 text-green-700 font-bold"
                                >Eklendi</span
                            >
                            <span
                                v-else-if="r.exists"
                                class="px-2 py-1 rounded bg-slate-100 text-slate-500 font-bold"
                                >Zaten var</span
                            >
                            <span
                                v-else-if="r.error"
                                class="px-2 py-1 rounded bg-red-100 text-red-600 font-bold"
                                >Hata</span
                            >
                            <span
                                v-else
                                class="px-2 py-1 rounded bg-amber-100 text-amber-700 font-bold"
                                >Yeni</span
                            >
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>
