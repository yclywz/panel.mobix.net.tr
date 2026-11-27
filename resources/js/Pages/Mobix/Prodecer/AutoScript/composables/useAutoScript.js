import { ref } from "vue";
import axios from "axios";

const STORAGE_KEY = "mx_autoscript_v1";
const DRAFT_KEY = "mx_autoscript_draft_v1";
const REVIEW_KEY = "mx_autoscript_review_v1";
const PROXY_URL_KEY = "sitebot_proxy_url";
const PROXY_TOKEN_KEY = "sitebot_proxy_token";
const FALLBACK_PROXY = "https://webproxy.mobixsys.com";

// Sunucudan (Inertia prop) gelen varsayılan adres — localStorage'daki
// kullanıcı seçimi her zaman önceliklidir
let serverDefaultProxy = "";
export function setServerDefaultProxyBase(v) {
    serverDefaultProxy = String(v || "")
        .trim()
        .replace(/\/$/, "");
}

export const defaultScript = () => ({
    id: "scr_" + Date.now().toString(36),
    name: "",
    prodecer_id: null,
    source_url: "",
    // Liste sayfası
    cardSelector: "",
    linkSelector: "a",
    nextPageSelector: "",
    pageParam: "",
    maxPages: 5,
    pageDelayMs: 1500,
    maxProducts: 100,
    detailDelayMs: 2500,
    dynamicMode: false, // JS ile render olan siteler için puppeteer modu
    // Detay sayfası — istenen 3 element
    nameSelector: "",
    categorySelector: "",
    imageSelector: "",
    minImageCount: 1,
    minImageWidth: 1000, // sabit: dar resimler proxy'de elenir
    // Kategori varsayılan + metin eşleştirme
    default_category_id: null,
    default_category_sub_id: null,
    categoryMap: [], // [{ match:'', category_id:null, category_sub_id:null }]
    skipExisting: true,
    autoUpload: false,
    createdAt: new Date().toISOString(),
});

// Türkçe slug — backend Str::slug ile aynı sonucu vermeli
export function slugifyTR(s = "") {
    return String(s || "")
        .replaceAll("İ", "i")
        .replaceAll("I", "ı")
        .replaceAll("Ş", "s")
        .replaceAll("Ğ", "g")
        .replaceAll("Ü", "u")
        .replaceAll("Ç", "c")
        .replaceAll("Ö", "o")
        .toLowerCase()
        .replaceAll("ş", "s")
        .replaceAll("ğ", "g")
        .replaceAll("ü", "u")
        .replaceAll("ç", "c")
        .replaceAll("ö", "o")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/[\s_]+/g, "-")
        .replace(/-+/g, "-");
}

export function proxyBase() {
    try {
        const saved = localStorage.getItem(PROXY_URL_KEY);
        if (saved && saved.startsWith("http")) return saved.replace(/\/$/, "");
    } catch (_) {}
    if (serverDefaultProxy) return serverDefaultProxy;
    return FALLBACK_PROXY;
}

export function proxyToken() {
    return proxyTokenFor(proxyBase());
}

const PROXY_TOKENS_KEY = "sitebot_proxy_tokens";

// Sunucudan gelen varsayılanlar (MX_WEBAPP_URL / MX_WEBAPP_TOKEN)
let serverDefaultToken = "";
export function setServerDefaultProxyToken(v) {
    serverDefaultToken = String(v || "").trim();
}

// Adres başına token: önce o adrese kayıtlı, yoksa sunucu varsayılanı
// (adres sunucu adresiyse), yoksa eski tekil anahtar
function loadTokenMap() {
    try {
        return JSON.parse(localStorage.getItem(PROXY_TOKENS_KEY)) || {};
    } catch (_) {
        return {};
    }
}
export function proxyTokenFor(base) {
    const b = String(base || "").replace(/\/$/, "");
    const map = loadTokenMap();
    if (b && map[b]) return map[b];
    if (
        serverDefaultToken &&
        serverDefaultProxy &&
        (!b || b === serverDefaultProxy)
    )
        return serverDefaultToken;
    try {
        return localStorage.getItem(PROXY_TOKEN_KEY) || "";
    } catch (_) {
        return "";
    }
}
export function saveProxyTokenFor(base, token) {
    const b = String(base || "").replace(/\/$/, "");
    const map = loadTokenMap();
    const clean = String(token || "").trim();
    if (b) {
        if (clean) map[b] = clean;
        else delete map[b];
        try {
            localStorage.setItem(PROXY_TOKENS_KEY, JSON.stringify(map));
        } catch (_) {}
    }
    return clean;
}
export function loadProxyBase() {
    return proxyBase();
}
export function saveProxyBase(v) {
    const clean = String(v || "")
        .trim()
        .replace(/\/$/, "");
    try {
        if (clean) localStorage.setItem(PROXY_URL_KEY, clean);
        else localStorage.removeItem(PROXY_URL_KEY);
    } catch (_) {}
    return clean || FALLBACK_PROXY;
}

// İnceleme (kontrol) sayfası kuyruğu — RunPanel'den Review sayfasına taşınır
export function saveReviewQueue(payload) {
    try {
        localStorage.setItem(
            REVIEW_KEY,
            JSON.stringify({ at: Date.now(), ...payload }),
        );
    } catch (_) {}
}
export function loadReviewQueue() {
    try {
        const raw = localStorage.getItem(REVIEW_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (_) {
        return null;
    }
}
export function clearReviewQueue() {
    try {
        localStorage.removeItem(REVIEW_KEY);
    } catch (_) {}
}

// Inspector'dan toplanan seçici taslağı (liste: kart+link, detay: ad+kategori+resim)
const PICK_KEY = "mx_autoscript_pick_v1";
export function savePick(pick) {
    try {
        localStorage.setItem(
            PICK_KEY,
            JSON.stringify({ at: Date.now(), ...(pick || {}) }),
        );
    } catch (_) {}
}
export function loadPick() {
    try {
        const raw = localStorage.getItem(PICK_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (_) {
        return null;
    }
}
export function clearPick() {
    try {
        localStorage.removeItem(PICK_KEY);
    } catch (_) {}
}

// :nth-of-type/:nth-child temizliği (Inspector tekile kilitler, script genele bakar)
export function stripNth(sel) {
    return String(sel || "").replace(
        /:nth-of-type\(\d+\)|:nth-child\(\d+\)/g,
        "",
    );
}

// TAG + rakamsız ilk 2 class (örn. a.buyuk_resim_0.buyutec -> a.buyutec)
export function shortSelector(tagName, className) {
    const tag = String(tagName || "div").toLowerCase();
    const tokens = String(className || "")
        .trim()
        .split(/\s+/)
        .filter((c) => c && !/[:[\]]/.test(c));
    const stable = tokens.filter((c) => !/\d$/.test(c)).slice(0, 2);
    const use = stable.length ? stable : tokens.slice(0, 1);
    return use.length ? `${tag}.${use.join(".")}` : tag;
}

// Kaydedilmemiş form taslağı (script başına; sayfa yenilense bile kaybolmaz)
export function draftKey(id) {
    return `${DRAFT_KEY}_${id || "new"}`;
}
export function loadDraft(key) {
    try {
        const raw = localStorage.getItem(key || DRAFT_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (_) {
        return null;
    }
}
export function saveDraft(key, formObj) {
    try {
        localStorage.setItem(
            key || DRAFT_KEY,
            JSON.stringify({ at: Date.now(), data: formObj }),
        );
    } catch (_) {}
}
export function clearDraft(key) {
    try {
        localStorage.removeItem(key || DRAFT_KEY);
    } catch (_) {}
}

// DB satırı -> form modeli
export const rowToScript = (r) => ({
    ...defaultScript(),
    ...(r.config || {}),
    db_id: r.id,
    prodecer_id: r.prodecer_id,
    name: r.name,
    source_url: r.source_url,
    last_run_at: r.last_run_at,
    last_result: r.last_result,
    prodecer_name: r.prodecer?.name,
});

export function proxyPageUrl(targetUrl, dynamic = false) {
    const token = proxyToken();
    let u = String(targetUrl || "").trim();
    if (u && !u.startsWith("http://") && !u.startsWith("https://"))
        u = "https://" + u;
    return `${proxyBase()}/proxy?url=${encodeURIComponent(u)}&mode=${dynamic ? "dynamic" : "static"}${token ? `&token=${encodeURIComponent(token)}` : ""}`;
}

export function absolutize(base, href) {
    if (!href) return "";
    try {
        return new URL(href, base).href;
    } catch (_) {
        return href;
    }
}

const IMG_EXT = /\.(jpg|jpeg|png|gif|webp|avif)(\?[^"'`\s]*)?$/i;
// Tembel-yükleme hayaletleri (gerçek resim data-*'tadır)
const PLACEHOLDER_RE =
    /(lazy|blank|placeholder|spacer|pixel|transparent|1x1|gif;base64)/i;
const VIDEO_RE = /(youtube\.com|youtu\.be|vimeo\.com|\.mp4|\.webm)/i;

export function pickImgSrc(el) {
    const attr = (n) => el.getAttribute?.(n);
    const fromSrcset = () => {
        const ss = attr("srcset") || attr("data-srcset") || "";
        const first = ss.split(",")[0]?.trim().split(/\s+/)[0];
        return first || "";
    };
    // data-* önce (gerçek resim), src en son (çoğu zaman hayalet)
    const cands = [
        attr("data-src"),
        attr("data-lazy"),
        attr("data-original"),
        attr("data-lazy-src"),
        attr("data-image"),
        fromSrcset(),
        attr("src"),
    ];
    for (const c of cands) {
        if (!c || c.length < 5 || c.startsWith("data:")) continue;
        if (PLACEHOLDER_RE.test(c)) continue;
        return c;
    }
    return "";
}

// Video afişlerini ürün resmi sayma (youtube/vimeo afişi)
export function anchorIsVideo(a) {
    const href = a?.getAttribute?.("href") || "";
    return VIDEO_RE.test(href);
}

// Aynı karenin farklı boyutları (_w1500, -500x500, _thumb, _op...) -> tek anahtar
const RESIZE_RE =
    /(_w\d+|_h\d+|-\d+x\d+|_thumb|_small|_medium|_large|_op)+(?=\.[a-z]+(\?|$))/i;
export function normalizeImgUrl(u) {
    try {
        const url = new URL(u);
        url.pathname = url.pathname.replace(RESIZE_RE, "");
        url.search = "";
        return url.href;
    } catch (_) {
        return String(u || "")
            .split("?")[0]
            .replace(RESIZE_RE, "");
    }
}

// Aday proxy listesi: 1) kutuda kayıtlı 2) sunucu varsayılanı 3) gömülü
export function proxyCandidates() {
    const out = [];
    try {
        const saved = localStorage.getItem(PROXY_URL_KEY);
        if (saved && saved.startsWith("http"))
            out.push(saved.replace(/\/$/, ""));
    } catch (_) {}
    if (serverDefaultProxy && !out.includes(serverDefaultProxy))
        out.push(serverDefaultProxy);
    if (!out.includes(FALLBACK_PROXY)) out.push(FALLBACK_PROXY);
    return out;
}

async function fetchDocOnce(base, targetUrl, dynamic, timeoutMs) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        let u = String(targetUrl || "").trim();
        if (u && !u.startsWith("http://") && !u.startsWith("https://"))
            u = "https://" + u;
        const token = proxyTokenFor(base);
        const url = `${base}/proxy?url=${encodeURIComponent(u)}&mode=${dynamic ? "dynamic" : "static"}${token ? `&token=${encodeURIComponent(token)}` : ""}`;
        const res = await fetch(url, { signal: ctrl.signal });
        const text = await res.text();
        if (!res.ok) {
            const m = text.match(/<code>([\s\S]*?)<\/code>/i);
            const msg = m
                ? m[1]
                      .replace(/<[^>]+>/g, "")
                      .trim()
                      .slice(0, 200)
                : res.statusText;
            const err = new Error(
                `Proxy hedefi yükleyemedi (HTTP ${res.status}): ${msg}`,
            );
            err.httpStatus = res.status;
            throw err;
        }
        return new DOMParser().parseFromString(text, "text/html");
    } finally {
        clearTimeout(t);
    }
}

// Proxy'nin hazır genişlik eleği: dar resimleri listeden çıkarır
// Dönüş: [{src, width, height}] (aynı karesi büyük olanı tutmak için)
export async function verifyWidths(base, urls, minWidth) {
    if (!urls.length) return [];
    const token = proxyTokenFor(base);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 90000);
    try {
        const res = await fetch(`${base}/verify-images`, {
            method: "POST",
            signal: ctrl.signal,
            headers: {
                "Content-Type": "application/json",
                ...(token ? { "x-proxy-token": token } : {}),
            },
            body: JSON.stringify({
                images: urls.map((u) => ({ src: u })),
                minWidth,
            }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        return (data.success || []).map((x) => ({
            src: x.src,
            width: x.width || 0,
            height: x.height || 0,
        }));
    } finally {
        clearTimeout(t);
    }
}

// Aynı karenin kopyalarını ele: normalize anahtarla grupla, en genişi tut
export function dedupeImages(verified) {
    const best = new Map();
    for (const v of verified || []) {
        if (!v?.src) continue;
        const k = normalizeImgUrl(v.src);
        const cur = best.get(k);
        if (!cur || (v.width || 0) > (cur.width || 0)) best.set(k, v);
    }
    return [...best.values()].map((v) => v.src);
}

// Akıllı yükleme: kayıtlı proxy ölü ise sıradakine düş
// (yalnızca ağ hatasında; HTTP hatası hedeften gelmiştir, düşülmez)
export async function fetchDocSmart(
    targetUrl,
    dynamic = false,
    timeoutMs = 45000,
) {
    const bases = proxyCandidates();
    let lastErr = null;
    for (let i = 0; i < bases.length; i++) {
        try {
            const doc = await fetchDocOnce(
                bases[i],
                targetUrl,
                dynamic,
                timeoutMs,
            );
            return { doc, base: bases[i], fellBack: i > 0 };
        } catch (e) {
            if (e.httpStatus) throw e;
            lastErr = e;
        }
    }
    throw lastErr || new Error("Proxy adreslerine ulaşılamadı");
}

// iframe'i verilen proxy URL ile yükleyip document'i döndürür (yedek yol)
export function loadFrameDoc(
    frame,
    targetUrl,
    timeoutMs = 45000,
    dynamic = false,
) {
    return new Promise((resolve, reject) => {
        let done = false;
        const timer = setTimeout(
            () => fail(new Error("Sayfa zaman aşımı: " + targetUrl)),
            timeoutMs,
        );
        const expectedOrigin = (() => {
            try {
                return new URL(proxyBase()).origin;
            } catch (_) {
                return "";
            }
        })();
        // Proxy hedefi indiremezse iframe'e hata sayfası + postMessage gönderir —
        // gerçek sebebi (403, timeout...) buradan yakala
        const onMsg = (ev) => {
            if (
                expectedOrigin &&
                ev.origin &&
                ev.origin !== expectedOrigin &&
                ev.origin !== "null"
            )
                return;
            const d = ev.data || {};
            if (d.type === "sitebot-proxy-error") {
                fail(
                    new Error(
                        `Proxy hedefi yükleyemedi (HTTP ${d.status || "?"}): ${d.message || "bilinmeyen hata"}`,
                    ),
                );
            }
        };
        const cleanup = () => window.removeEventListener("message", onMsg);
        const fail = (e) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            cleanup();
            reject(e);
        };
        const ok = (doc) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            cleanup();
            resolve(doc);
        };
        window.addEventListener("message", onMsg);
        frame.onload = () => {
            clearTimeout(timer);
            // proxy enjeksiyon + lazy load için kısa bekleme
            setTimeout(() => {
                try {
                    const doc = frame.contentDocument;
                    if (!doc || !doc.querySelectorAll) {
                        fail(
                            new Error(
                                "iframe okunamadı — tarayıcı gömülü sayfayı engelledi ya da proxy adresine ulaşılamadı. " +
                                    "Alttaki 'yeni sekmede aç' linkine tıklayın: sekmede site açılıyorsa çerçeveleme engelidir (Proxy kutusuna güncel sunucu adresini yazıp Kontrol Et'e basın); " +
                                    "sekmede de hata yazıyorsa o mesaj gerçek sebeptir (403/bot koruması, timeout).",
                            ),
                        );
                        return;
                    }
                    ok(doc);
                } catch (e) {
                    fail(e);
                }
            }, 1200);
        };
        frame.onerror = () => {
            fail(new Error("iframe yüklenemedi"));
        };
        frame.src = proxyPageUrl(targetUrl, dynamic);
    });
}

export function elText(el) {
    if (!el) return "";
    try {
        const t = el.innerText;
        if (t && t.trim()) return t.trim().replace(/\s+/g, " ");
    } catch (_) {}
    return (el.textContent || "").trim().replace(/\s+/g, " ");
}

export function queryText(doc, selector) {
    if (!selector) return "";
    try {
        return elText(doc.querySelector(selector));
    } catch (_) {
        return "";
    }
}

export function queryImages(doc, selector, pageUrl) {
    const out = [];
    const seen = new Set();
    if (!selector) return out;
    let nodes = [];
    try {
        nodes = Array.from(doc.querySelectorAll(selector));
    } catch (_) {
        return out;
    }
    const pushImg = (img) => {
        try {
            if (anchorIsVideo(img.closest?.("a"))) return;
        } catch (_) {}
        const raw = pickImgSrc(img);
        if (!raw) return;
        const abs = absolutize(pageUrl, raw);
        if (!seen.has(abs) && !abs.includes("/proxy?")) {
            seen.add(abs);
            out.push(abs);
        }
    };
    nodes.forEach((n) => {
        const tag = (n.tagName || "").toUpperCase();
        if (tag === "IMG") {
            pushImg(n);
        } else if (tag === "A") {
            if (anchorIsVideo(n)) return;
            const href = n.getAttribute("href");
            if (href && IMG_EXT.test(href)) {
                const abs = absolutize(pageUrl, href);
                if (!seen.has(abs)) {
                    seen.add(abs);
                    out.push(abs);
                }
            }
            n.querySelectorAll?.("img").forEach(pushImg);
        } else {
            // kapsayıcı seçildiyse içindeki tüm img'ler
            n.querySelectorAll?.("img").forEach(pushImg);
        }
    });
    return out;
}

export function useAutoScript() {
    const scripts = ref([]);
    const scriptPage = ref({ page: 1, perPage: 20, total: 0 });
    const csrf = () =>
        document.querySelector('meta[name="csrf-token"]')?.content || "";

    const load = async (page = 1, search = "", prodecer_id = undefined) => {
        const payload = { page, search };
        if (prodecer_id !== undefined) payload.prodecer_id = prodecer_id;
        const { data } = await axios.post(
            "/mobix/prodecer/autoscript-list",
            payload,
        );
        const rows = data?.data || (Array.isArray(data) ? data : []);
        scripts.value = rows.map(rowToScript);
        scriptPage.value = {
            page: data?.current_page || 1,
            perPage: data?.per_page || rows.length || 20,
            total: data?.total ?? rows.length,
        };
        // Tek seferlik taşıma: tarayıcıdaki eski scriptler DB'ye alınır
        if (scriptPage.value.total === 0 && page === 1 && !search)
            await migrateLocalOnce();
    };
    // localStorage'dan DB'ye tek seferlik taşıma
    const migrateLocalOnce = async () => {
        let local = [];
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            local = raw ? JSON.parse(raw) : [];
        } catch (_) {}
        if (!local.length || scripts.value.length) return;
        for (const s of local.slice(0, 50)) {
            try {
                await apiSaveScript({ ...defaultScript(), ...s });
            } catch (_) {}
        }
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (_) {}
        await load(1, "");
    };
    const apiSaveScript = async (s) => {
        const { data } = await axios.post("/mobix/prodecer/autoscript-save", {
            ...s,
            db_id: s.db_id || null,
        });
        return rowToScript(data);
    };
    const apiRemoveScript = async (db_id) => {
        await axios.post("/mobix/prodecer/autoscript-delete", {
            db_id,
        });
        return true;
    };
    const apiTouchRun = async (db_id, result) => {
        if (!db_id) return;
        await axios
            .post("/mobix/prodecer/autoscript-touch", {
                db_id,
                result,
            })
            .catch(() => {});
    };
    const exportJson = (s) => {
        const { db_id, last_run_at, last_result, prodecer_name, ...rest } = s;
        return JSON.stringify(rest, null, 2);
    };
    const importJson = async (text) => {
        const obj = JSON.parse(text);
        if (!obj.cardSelector || !obj.nameSelector)
            throw new Error(
                "Geçersiz script: cardSelector + nameSelector zorunlu",
            );
        return await apiSaveScript({ ...defaultScript(), ...obj });
    };

    // Üreticinin mevcut ürün slug seti (mükerrer eleme)
    const fetchExistingSlugs = async (prodecer_id, onProgress) => {
        const set = new Set();
        let page = 1;
        for (let i = 0; i < 250; i++) {
            const { data } = await axios.post(
                "/mobix/prodecer/get-prodecer-product-list",
                { prodecer_id, page },
            );
            const rows = data?.data || data || [];
            if (!rows.length) break;
            rows.forEach((r) => {
                if (r.search_key) set.add(r.search_key);
                else if (r.name) set.add(slugifyTR(r.name));
            });
            onProgress?.(set.size);
            if (data?.last_page && page >= data.last_page) break;
            if (rows.length < 20) break;
            page++;
        }
        return set;
    };

    return {
        scripts,
        scriptPage,
        load,
        apiSaveScript,
        apiRemoveScript,
        apiTouchRun,
        exportJson,
        importJson,
        fetchExistingSlugs,
        csrf,
    };
}

// Sunucuya işlem logu (sessiz — hata verse bile akışı bozmaz)
export function apiLog(entry) {
    axios.post("/mobix/prodecer/autoscript-log", entry).catch(() => {});
}
