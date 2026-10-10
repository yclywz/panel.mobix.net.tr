// SiteBot Inspector Script - iframe içine enjekte edilir
(function () {
    // Vue her loadSite'te benzersiz frameToken üretir ve postMessage ile iletir;
    // inspector ilk mesajda öğrenir, sonraki tüm yanıtlarda geri ekler.
    let frameToken = '';
    function notify(msg) {
        try {
            window.parent.postMessage({ frameToken: frameToken, ...msg }, '*');
        } catch (e) {}
    }
    let hoverHighlightEl = null;
    let hoverTooltipEl = null;
    let selectionHighlights = new Map();
    let selectedElements = new Set();
    let isInspectorActive = true;
    let isMouseInteractionActive = window.__sitebotMouseInteraction !== undefined ? window.__sitebotMouseInteraction : false;
    let currentHoveredElement = null; // Gizleme özelliği için
    let hideTooltipTimer = null; // tooltip gizleme zamanlayıcısı
    let zapperTarget = null; // X butonu için hedef element (her zaman güncel)

    // ===== ŞEFFAF KATMAN (ZOOM) ENGELLEYİCİ =====
    const style = document.createElement('style');
    style.innerHTML = `
        img.zoomImg, .zoomContainer, .yith_magnifier_zoom_wrap, .zoom-wrapper, .magic-zoom {
            pointer-events: none !important;
        }
    `;
    if (document.head) document.head.appendChild(style);


    // ===== XHR & Fetch Interceptor (AĞ TRAFİĞİNDEKİ JSON GÖRSELLERİNİ YAKALAMA) =====
    // Sadece JSON içerik + 2MB cap: büyük HTML/binary yanıtlarda .text() maliyetini önler.
    // Mutlak + relative URL'ler yakalanır, baseURI ile tam URL'ye çevrilir.
    window.__sitebotCapturedImages = new Set();
    const IMG_ABS_RE = /(https?:\/\/[^\s"'<>,\\]+\.(?:jpg|jpeg|png|webp|avif)(?:\?[^\s"'<>,\\]+)?)/gi;
    const IMG_REL_RE = /([\/a-z0-9_.\-][\/a-z0-9_.\-%]*\.(?:jpg|jpeg|png|webp|avif)(?:\?[^\s"'<>,\\]*)?)/gi;
    function collectImgUrls(text) {
        if (!text || text.length < 50 || text.length > 2 * 1024 * 1024) return;
        if (text.indexOf('.jpg') === -1 && text.indexOf('.png') === -1 && text.indexOf('.webp') === -1 && text.indexOf('.jpeg') === -1 && text.indexOf('.avif') === -1) return;
        let m;
        IMG_ABS_RE.lastIndex = 0;
        while ((m = IMG_ABS_RE.exec(text)) !== null) {
            window.__sitebotCapturedImages.add(m[1].replace(/\\\//g, '/'));
            if (window.__sitebotCapturedImages.size > 500) break;
        }
        IMG_REL_RE.lastIndex = 0;
        let rel = 0;
        while ((m = IMG_REL_RE.exec(text)) !== null && rel < 50) {
            try {
                const abs = new URL(m[1], document.baseURI).href;
                if (abs.indexOf('/proxy?') === -1) window.__sitebotCapturedImages.add(abs);
                rel++;
            } catch (_) {}
            if (window.__sitebotCapturedImages.size > 500) break;
        }
    }
    const originalFetch = window.fetch;
    window.fetch = async function (...args) {
        try {
            const response = await originalFetch.apply(this, args);
            try {
                const ct = (response.headers && response.headers.get('content-type')) || '';
                const len = parseInt((response.headers && response.headers.get('content-length')) || '0', 10);
                if (len > 2 * 1024 * 1024) return response;
                // JSON/text olmayan (resim, font, octet) yanıtlarda parse etme
                if (ct && ct.indexOf('json') === -1 && ct.indexOf('text') === -1 && ct.indexOf('javascript') === -1) return response;
                const clone = response.clone();
                clone.text().then(collectImgUrls).catch(e => { });
            } catch (_) {}
            return response;
        } catch (e) { return originalFetch.apply(this, args); }
    };

    // XHR Override
    const rawOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function () {
        this.addEventListener('load', function () {
            try {
                const ct = (this.getResponseHeader && this.getResponseHeader('Content-Type')) || '';
                if (ct && ct.indexOf('json') === -1 && ct.indexOf('text') === -1 && ct.indexOf('javascript') === -1) return;
                collectImgUrls(this.responseText);
            } catch (e) { }
        });
        rawOpen.apply(this, arguments);
    };
    // ==============================================================================

    function createHighlight(id, color) {
        const el = document.createElement('div');
        el.id = id;
        el.style.cssText = 'position:absolute;pointer-events:none;border:2px solid ' + color + ';background:rgba(' + (color === '#00d4ff' ? '0,212,255' : '0,255,136') + ',0.1);z-index:999999;transition:all 0.1s ease;box-shadow:0 0 10px rgba(' + (color === '#00d4ff' ? '0,212,255' : '0,255,136') + ',0.5);display:none;';
        document.body.appendChild(el);
        return el;
    }

    function extractElementData(el) {
        const rect = el.getBoundingClientRect();
        const computedStyle = window.getComputedStyle(el);
        let className = '';
        try {
            if (el.className instanceof SVGAnimatedString) className = el.className.baseVal;
            else className = String(el.className || '');
        } catch (e) { className = ''; }

        function getOptimalSelector(currentEl) {
            if (currentEl.tagName === 'BODY') return 'body';
            if (currentEl.id) return '#' + currentEl.id;

            // 1. data- nitelikleri (E-Ticaret idleri)
            for (let attr of Array.from(currentEl.attributes)) {
                if (attr.name.startsWith('data-') && attr.value && attr.name !== 'data-src' && attr.name !== 'data-lazy') {
                    try { if (document.querySelectorAll(`[${attr.name}="${attr.value}"]`).length === 1) return `[${attr.name}="${attr.value}"]`; } catch (ek) { }
                }
            }

            // 2. class nitelikleri
            if (currentEl.className && typeof currentEl.className === 'string') {
                const classes = currentEl.className.trim().split(/\s+/).filter(c => c && !c.includes(':') && !c.includes('['));
                for (let c of classes) {
                    try { if (document.querySelectorAll(`.${c}`).length === 1) return `.${c}`; } catch (ek) { }
                }
                if (classes.length > 0) {
                    try {
                        const multiClass = '.' + classes.slice(0, 3).join('.');
                        if (document.querySelectorAll(multiClass).length === 1) return multiClass;
                    } catch (ek) { }
                }
            }

            // 3. Fallback to Parent
            const parent = currentEl.parentElement;
            if (!parent) return currentEl.tagName.toLowerCase();
            const parentSelector = getOptimalSelector(parent);

            let localSel = currentEl.tagName.toLowerCase();
            if (currentEl.className && typeof currentEl.className === 'string') {
                const classes = currentEl.className.trim().split(/\s+/).filter(c => c);
                if (classes.length > 0) localSel += '.' + classes[0];
            }
            try { if (parent.querySelectorAll(localSel).length === 1) return parentSelector + ' > ' + localSel; } catch (ek) { }

            // 4. Fallback root (nth-of-type)
            let sib = currentEl, nth = 1;
            while (sib = sib.previousElementSibling) { if (sib.tagName === currentEl.tagName) nth++; }
            return parentSelector + ' > ' + currentEl.tagName.toLowerCase() + ':nth-of-type(' + nth + ')';
        }

        let selector = '';
        try { selector = getOptimalSelector(el); } catch (e) { selector = el.tagName.toLowerCase(); }

        function getXPath(element) {
            if (element.id) return '//*[@id="' + element.id + '"]';
            if (element === document.body) return '/html/body';
            let ix = 0;
            const siblings = element.parentNode ? element.parentNode.childNodes : [];
            for (let i = 0; i < siblings.length; i++) {
                const sibling = siblings[i];
                if (sibling === element) {
                    const parentPath = element.parentNode ? getXPath(element.parentNode) : '';
                    return parentPath + '/' + element.tagName.toLowerCase() + '[' + (ix + 1) + ']';
                }
                if (sibling.nodeType === 1 && sibling.tagName === element.tagName) ix++;
            }
        }

        const links = [];
        if (el.tagName === 'A' && el.href) links.push(el.href);
        el.querySelectorAll('a[href]').forEach(a => { if (a.href && !links.includes(a.href)) links.push(a.href); });

        // ===== GÖRSEL TOPLAMA (Lazy-load + ALL Attributes desteği) =====
        const images = [];
        const seenSrcs = new Set();
        const pageUrl = window.location.href;

        const isValidImageSrc = (src) => {
            if (!src || typeof src !== 'string') return false;
            // E-ticaret sitelerinde //cdn... şeklinde başlayan linkler olabilir, başlarına https ekleyelim
            if (src.startsWith('//')) src = 'https:' + src;
            if (src.startsWith('data:')) return false;
            if (src === pageUrl || src === pageUrl + '/') return false;
            if (src.includes('/proxy?')) return false;
            return true;
        };

        const imgUrlPattern = /\.(jpg|jpeg|png|gif|webp|avif|svg|bmp|tiff?)(\?[^"']*)?$/i;

        // src tam url'ye dönüştürülmeli (eğer absolute/relative ise)
        const resolveImgUrl = (src) => {
            if (!src || typeof src !== 'string') return src;
            // Eger // ile basliyorsa force https donusumu (E-ticaret siteleri CDN)
            if (src.startsWith('//')) return 'https:' + src;
            
            // Tarayıcının <base> etiketini referans alarak native tam çözümleme
            try {
                const fullUrl = new URL(src, document.baseURI);
                return fullUrl.href;
            } catch (e) {
                return src;
            }
        };

        const addImageUrl = (src, alt, w, h) => {
            if (!src) return;
            src = resolveImgUrl(src);
            if (!isValidImageSrc(src) || seenSrcs.has(src)) return;
            seenSrcs.add(src);
            images.push({ src: src, alt: alt || '', width: w || 0, height: h || 0 });
        };

        const extractFromAllAttributes = (targetEl) => {
            if (!targetEl || !targetEl.attributes) return;
            Array.from(targetEl.attributes).forEach(attr => {
                const val = attr.value;
                if (!val || val.length < 5) return;

                // 1. Özellik değeri direk bir görsel uzantısıyla bitiyorsa
                if (imgUrlPattern.test(val)) {
                    addImageUrl(val, targetEl.getAttribute('title') || targetEl.getAttribute('alt') || '', targetEl.naturalWidth || 0, targetEl.naturalHeight || 0);
                }
                // 2. Özellik JSON veya çoklu veriyse içerisinde bir resim mi barındırıyor? 
                else if (val.includes('.jpg') || val.includes('.png') || val.includes('.webp') || val.includes('.jpeg')) {
                    // İçindeki http...jpg gibi kalıpları bul
                    const matches = val.match(/(https?:\/\/[^\s"',]+\.(?:jpg|jpeg|png|gif|webp|avif)(?:\?[^\s"',]+)?)/gi);
                    if (matches) {
                        matches.forEach(m => addImageUrl(m, targetEl.getAttribute('title') || targetEl.getAttribute('alt') || ''));
                    } else {
                        // Belki absolute url olmadan sadece path verilmiştir
                        const pathMatches = val.match(/([\/a-z0-9_-]+\.(?:jpg|jpeg|png|gif|webp|avif)(?:\?[^\s"',]+)?)/gi);
                        if (pathMatches) {
                            pathMatches.forEach(m => addImageUrl(m, targetEl.getAttribute('title') || targetEl.getAttribute('alt') || ''));
                        }
                    }
                }
            });
        };

        const processImgElement = (imgEl) => {
            const rawSrc = imgEl.getAttribute('src') || '';
            const resolvedSrc = imgEl.src || '';

            if (resolvedSrc && isValidImageSrc(resolvedSrc) && rawSrc && rawSrc.length > 1) {
                addImageUrl(resolvedSrc, imgEl.alt, imgEl.naturalWidth, imgEl.naturalHeight);
            }

            const srcset = imgEl.getAttribute('srcset') || imgEl.getAttribute('data-srcset') || '';
            if (srcset) {
                srcset.split(',').forEach(entry => {
                    const parts = entry.trim().split(/\s+/);
                    if (parts[0]) addImageUrl(parts[0], imgEl.alt, 0, 0);
                });
            }

            extractFromAllAttributes(imgEl);
        };

        // Config okuma (app.js'den gelen arama ayarları)
        const sConf = window.__sitebotSearchConfig || { imgTags: true, aHref: true, fancybox: true, dataImage: true, cssBackground: true, lazyLoadTags: true };

        // 1. Standart İmage Taraması
        if (sConf.imgTags) {
            extractFromAllAttributes(el);
            el.querySelectorAll('*').forEach(child => extractFromAllAttributes(child));
            
            if (el.tagName === 'IMG') processImgElement(el);
            el.querySelectorAll('img').forEach(img => processImgElement(img));

            el.querySelectorAll('picture source').forEach(source => {
                const srcset = source.getAttribute('srcset') || '';
                srcset.split(',').forEach(entry => {
                    const parts = entry.trim().split(/\s+/);
                    if (parts[0]) addImageUrl(parts[0], '', 0, 0);
                });
            });
        }

        // 1.5. Spesifik Modern Tembel Yükleme (Lazy Load) Taraması
        if (sConf.lazyLoadTags) {
            const lazyAttrs = ['data-src', 'data-lazy', 'data-original', 'data-lazy-src', 'data-bg', 'data-bg-image', 'data-highres'];
            const selector = lazyAttrs.map(a => `[${a}]`).join(', ');
            
            // Seçilen elementin kendisi
            lazyAttrs.forEach(attr => {
                const val = el.getAttribute(attr);
                if (val && imgUrlPattern.test(val)) addImageUrl(val, attr, 0, 0);
            });
            
            // Çocukları
            el.querySelectorAll(selector).forEach(child => {
                lazyAttrs.forEach(attr => {
                    const val = child.getAttribute(attr);
                    if (val && imgUrlPattern.test(val)) addImageUrl(val, attr, 0, 0);
                });
            });
        }

        // 2. <a href> linklerinden resim arama
        if (sConf.aHref) {
            if (el.tagName === 'A' && el.href && imgUrlPattern.test(el.href)) {
                addImageUrl(el.href, el.getAttribute('title') || el.innerText, 0, 0);
            }
            el.querySelectorAll('a[href]').forEach(a => {
                if (imgUrlPattern.test(a.href)) addImageUrl(a.href, a.getAttribute('title') || a.innerText, 0, 0);
            });
        }

        // 3. Fancybox & Data-Image
        if (sConf.fancybox || sConf.dataImage) {
            if (el.tagName === 'A') {
                if (sConf.fancybox) {
                    const df = el.getAttribute('data-fancybox') ? el.getAttribute('href') : null;
                    if (df && imgUrlPattern.test(df) && !df.startsWith('javascript')) addImageUrl(df, '', 0, 0);
                }
                if (sConf.dataImage) {
                    const di = el.getAttribute('data-image');
                    if (di && imgUrlPattern.test(di)) addImageUrl(di, '', 0, 0);
                }
            }
            
            el.querySelectorAll('a[data-fancybox], a[data-image]').forEach(a => {
                const dataFancy = a.getAttribute('href'); 
                const dataImage = a.getAttribute('data-image');
                
                if (sConf.fancybox && dataFancy && imgUrlPattern.test(dataFancy) && !dataFancy.startsWith('javascript')) {
                    addImageUrl(dataFancy, '', 0, 0);
                }
                if (sConf.dataImage && dataImage && imgUrlPattern.test(dataImage)) {
                    addImageUrl(dataImage, '', 0, 0);
                }
            });
        }

        // 4. CSS Background-Image araması
        if (sConf.cssBackground) {
            el.querySelectorAll('[style*="background"]').forEach(elem => {
                try {
                    const cs = window.getComputedStyle(elem);
                    const bg = cs.backgroundImage;
                    if (bg && bg !== 'none') {
                        const matches = bg.matchAll(/url\(["']?([^"')]+)["']?\)/g);
                        for (const m of matches) {
                            addImageUrl(m[1], 'background-image', 0, 0);
                        }
                    }
                } catch (e) { }
            });
        }

        // 4b. Video poster + source srcset + og:image + ağda yakalananlar
        try {
            el.querySelectorAll('video[poster]').forEach(v => {
                const p = v.getAttribute('poster');
                if (p) addImageUrl(p, 'video-poster', 0, 0);
            });
            if (el.tagName === 'VIDEO' && el.getAttribute('poster')) addImageUrl(el.getAttribute('poster'), 'video-poster', 0, 0);
            el.querySelectorAll('source[srcset], source[src]').forEach(sr => {
                const ss = sr.getAttribute('srcset') || sr.getAttribute('src') || '';
                ss.split(',').forEach(entry => {
                    const parts = entry.trim().split(/\s+/);
                    if (parts[0]) addImageUrl(parts[0], 'source', 0, 0);
                });
            });
            // shadow DOM (açık kökler)
            el.querySelectorAll('*').forEach(child => {
                try {
                    if (child.shadowRoot) {
                        child.shadowRoot.querySelectorAll('img').forEach(si => {
                            if (si.src) addImageUrl(si.src, si.alt || 'shadow', si.naturalWidth || 0, si.naturalHeight || 0);
                        });
                    }
                } catch (_) {}
            });
            const og = document.querySelector('meta[property="og:image"]');
            if (og && og.content) addImageUrl(og.content, 'og:image', 0, 0);
            if (window.__sitebotCapturedImages) {
                window.__sitebotCapturedImages.forEach(u => addImageUrl(u, 'network', 0, 0));
            }
        } catch (_) {}

        // Parent <a> tag (seçilen element bir <a> içindeyse)
        const parentA = el.closest('a');
        const parentLink = parentA && parentA.href ? parentA.href : '';
        
        if (sConf.aHref) {
            if (parentA && parentA.href && imgUrlPattern.test(parentA.href)) {
                addImageUrl(parentA.href, parentA.getAttribute('title') || parentA.getAttribute('alt') || '', 0, 0);
            }
        }

        if (parentLink && !links.includes(parentLink)) links.unshift(parentLink);

        // 5. Ürün satırları (başlık-fiyat eşleşmesi): fiyat içeren en küçük bloklar
        const products = [];
        try {
            const priceRe = /(\d[\d\s.,]*)\s*(₺|TL|TRY|\$|€|USD|EUR)/;
            const seenProd = new Set();
            const blocks = [el].concat(Array.from(el.querySelectorAll('*')));
            blocks.forEach(b => {
                let txt = '';
                try { txt = b.innerText || ''; } catch (e2) {}
                if (!txt || !priceRe.test(txt)) return;
                // İç içe blokları ele: daha küçük çocukta da fiyat varsa bu bloğu atla
                let childHasPrice = false;
                try {
                    const kids = b.children || [];
                    for (let i = 0; i < kids.length; i++) {
                        let kt = '';
                        try { kt = kids[i].innerText || ''; } catch (e3) {}
                        if (kt && priceRe.test(kt) && kt.length < txt.length) { childHasPrice = true; break; }
                    }
                } catch (e4) {}
                if (childHasPrice) return;
                const pm = txt.match(priceRe);
                const price = pm ? pm[0].trim().replace(/\s+/g, ' ') : '';
                const lines = txt.split(/\n+/).map(s => s.trim()).filter(s => s.length > 1);
                let title = '';
                for (let li = 0; li < lines.length; li++) {
                    const ln = lines[li];
                    if (!priceRe.test(ln) && ln.length > title.length) title = ln;
                }
                if (!title && lines.length) title = lines[0];
                title = (title || '').slice(0, 120);
                if (!title && !price) return;
                let linkEl = null;
                try { linkEl = (b.closest && b.closest('a')) || b.querySelector('a[href]'); } catch (e5) {}
                const link = (linkEl && linkEl.href) ? linkEl.href : (parentLink || '');
                let imEl = null;
                try { imEl = (b.tagName === 'IMG') ? b : b.querySelector('img'); } catch (e6) {}
                const img = (imEl && (imEl.src || imEl.getAttribute('data-src'))) ? (imEl.src || imEl.getAttribute('data-src')) : '';
                const key = (title + '|' + price).slice(0, 160);
                if (!key || seenProd.has(key) || seenProd.size >= 50) return;
                seenProd.add(key);
                products.push({ title: title, price: price, link: link, img: img });
            });
        } catch (e7) {}

        // KAPSAMLI ÜST-KAPSAYICI ve AKILLI SAYFA GENELİ (Global Directory) tarama 
        // Kullanıcının "Sadece seçtiğim yeri tara" isteğini (143 adet rastgele resim dahil ederek) 
        // bozduğu için DEAKTİF edildi. Artık sadece "Tıklanan div ve içindeki (el.querySelectorAll)" resimler alınıyor.

        return {
            tagName: el.tagName.toLowerCase(), id: el.id || null, className: className || null,
            selector: selector, xpath: getXPath(el),
            text: el.innerText ? el.innerText.substring(0, 500) : '',
            texts: el.innerText ? el.innerText.split(/\n+/).map(t => t.trim()).filter(t => t.length > 0) : [],
            html: el.outerHTML.substring(0, 1000),
            attributes: Array.from(el.attributes).map(attr => ({ name: attr.name, value: attr.value })),
            links, parentLink, images, products,
            rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
        };
    }

    function showHoverHighlight(el) {
        if (!hoverHighlightEl) hoverHighlightEl = createHighlight('sitebot-hover-highlight', '#00d4ff');
        if (!hoverTooltipEl) {
            hoverTooltipEl = document.createElement('div');
            hoverTooltipEl.style.cssText = 'position:absolute;pointer-events:auto;background:#00d4ff;color:#000;font-family:sans-serif;font-size:11px;font-weight:bold;padding:2px 6px;border-radius:4px;z-index:1000001;white-space:nowrap;display:none;cursor:default;';
            document.body.appendChild(hoverTooltipEl);
        }

        zapperTarget = el; // Her zaman güncel hedefi sakla

        const rect = el.getBoundingClientRect();
        hoverHighlightEl.style.display = 'block';
        hoverHighlightEl.style.top = (rect.top + window.scrollY) + 'px';
        hoverHighlightEl.style.left = (rect.left + window.scrollX) + 'px';
        hoverHighlightEl.style.width = rect.width + 'px';
        hoverHighlightEl.style.height = rect.height + 'px';

        let tagText = el.tagName.toLowerCase();
        if (el.id) {
            tagText += '#' + el.id;
        } else if (el.className && typeof el.className === 'string') {
            const classes = el.className.trim().split(/\s+/);
            if (classes.length > 0 && classes[0] !== "") {
                tagText += '.' + classes.join('.');
            }
        }

        // Sadece tag adını göster, X butonu yok
        hoverTooltipEl.innerHTML = `<span>&lt;${tagText}&gt;</span>`;

        hoverTooltipEl.style.display = 'block';
        hoverTooltipEl.style.top = (rect.top + window.scrollY) + 'px';
        hoverTooltipEl.style.left = (rect.left + window.scrollX) + 'px';
        hoverTooltipEl.style.transform = 'translateY(-100%)';
        hoverTooltipEl.style.marginTop = '2px';
    }

    function addSelectionHighlight(el) {
        if (selectionHighlights.has(el)) return;
        const h = createHighlight('sitebot-sel-' + Date.now() + Math.random(), '#00ff88');
        const rect = el.getBoundingClientRect();
        h.style.display = 'block';
        h.style.top = (rect.top + window.scrollY) + 'px';
        h.style.left = (rect.left + window.scrollX) + 'px';
        h.style.width = rect.width + 'px';
        h.style.height = rect.height + 'px';

        const tooltip = document.createElement('div');
        // Only show tag name — deselect is handled via sidebar trash button
        tooltip.style.cssText = 'position:absolute;top:-22px;left:-2px;pointer-events:none;background:#00ff88;color:#000;font-family:sans-serif;font-size:11px;font-weight:bold;padding:2px 6px;border-radius:4px;white-space:nowrap;box-shadow:0 2px 5px rgba(0,0,0,0.2);';
        
        let tagText = el.tagName.toLowerCase();
        if (el.id) {
            tagText += '#' + el.id;
        } else if (el.className && typeof el.className === 'string') {
            const classes = el.className.trim().split(/\s+/);
            if (classes.length > 0 && classes[0] !== "") {
                tagText += '.' + classes.join('.');
            }
        }
        
        tooltip.innerHTML = `<span>&lt;${tagText}&gt;</span>`;
        
        tooltip.addEventListener('click', function(e) {
            if (e.target.classList.contains('sitebot-deselect-btn')) {
                e.preventDefault();
                e.stopPropagation();
                if (selectedElements.has(el)) {
                    selectedElements.delete(el);
                    removeSelectionHighlight(el);
                    
                    const selectedData = [];
                    selectedElements.forEach(selEl => {
                        try { selectedData.push(extractElementData(selEl)); } catch (err) {}
                    });
                    notify({ type: 'sitebot-select', data: selectedData, multi: selectedData.length > 1 }, '*');
                }
            }
        }, true);
        
        h.appendChild(tooltip);

        selectionHighlights.set(el, h);
    }

    function removeSelectionHighlight(el) {
        const h = selectionHighlights.get(el);
        if (h) { h.remove(); selectionHighlights.delete(el); }
    }

    function clearAllSelections() {
        selectionHighlights.forEach(h => h.remove());
        selectionHighlights.clear();
        selectedElements.clear();
    }

    // Element Silici (Zapper) için klavye dinleyicisi
    document.addEventListener('keydown', function(e) {
        if (!isInspectorActive) return;
        if ((e.key === 'x' || e.key === 'X' || e.key === 'Delete') && currentHoveredElement) {
            e.preventDefault();
            e.stopPropagation();
            const elToHide = currentHoveredElement;
            elToHide.style.setProperty('display', 'none', 'important');
            elToHide.style.setProperty('pointer-events', 'none', 'important');
            // Hover highlight'ı gizle
            if (hoverHighlightEl) hoverHighlightEl.style.display = 'none';
            if (hoverTooltipEl) hoverTooltipEl.style.display = 'none';
            currentHoveredElement = null;
            // Seçim highlight'ı da temizle (yeşil kutu)
            if (selectedElements.has(elToHide)) {
                selectedElements.delete(elToHide);
                removeSelectionHighlight(elToHide);
            }
            // Sidebar'ı güncelle
            const selectedData = [];
            try { selectedElements.forEach(sel => { try { selectedData.push(extractElementData(sel)); } catch(err) {} }); } catch(e2) {}
            notify({ type: 'sitebot-select', data: selectedData, multi: selectedData.length > 1 }, '*');
        }
    }, true);

    document.addEventListener('mouseover', function (e) {
        if (!isInspectorActive) return;
        // Tooltip veya X butonuna girildiğinde timer'ı iptal et (tooltip kaybolmasın)
        if (
            e.target.closest('#sitebot-hover-highlight') ||
            e.target.classList.contains('sitebot-zapper-btn') ||
            e.target.classList.contains('sitebot-deselect-btn') ||
            (hoverTooltipEl && (hoverTooltipEl === e.target || hoverTooltipEl.contains(e.target)))
        ) {
            if (hideTooltipTimer) { clearTimeout(hideTooltipTimer); hideTooltipTimer = null; }
            return;
        }
        
        e.stopPropagation();
        currentHoveredElement = e.target;
        showHoverHighlight(e.target);

        let cls = '';
        try {
            if (e.target.className instanceof SVGAnimatedString) cls = e.target.className.baseVal;
            else cls = String(e.target.className || '');
        } catch (err) { }

        notify({ type: 'sitebot-hover', data: { tagName: e.target.tagName.toLowerCase(), id: e.target.id || null, className: cls || null } }, '*');
    }, true);

    function hideHoverElements() {
        if (hoverHighlightEl) hoverHighlightEl.style.display = 'none';
        if (hoverTooltipEl) hoverTooltipEl.style.display = 'none';
        currentHoveredElement = null;
    }

    document.addEventListener('mouseout', function (e) {
        if (e.relatedTarget && (
            e.relatedTarget.id === 'sitebot-hover-highlight' ||
            e.relatedTarget.closest('#sitebot-hover-highlight') ||
            e.relatedTarget.classList.contains('sitebot-zapper-btn') ||
            e.relatedTarget.classList.contains('sitebot-deselect-btn') ||
            e.relatedTarget.hasAttribute('x-text') ||
            (hoverTooltipEl && (hoverTooltipEl === e.relatedTarget || hoverTooltipEl.contains(e.relatedTarget)))
        )) {
            return;
        }
        // Gecikme ekle → fare tooltip'e veya X'e geçiyorsa iptal edilsin
        if (hideTooltipTimer) clearTimeout(hideTooltipTimer);
        hideTooltipTimer = setTimeout(() => {
            if (currentHoveredElement === e.target || currentHoveredElement === null) {
                hideHoverElements();
            }
        }, 80);
    }, true);

    document.addEventListener('click', function (e) {
        if (!isInspectorActive) {
            if (!isMouseInteractionActive) {
                e.preventDefault();
                e.stopPropagation();
                return;
            }
            const link = e.target.closest('a[href]');
            if (link && link.href && !link.href.startsWith('javascript:') && link.href !== '#') {
                e.preventDefault();
                e.stopPropagation();
                notify({ type: 'sitebot-navigate', url: link.href }, '*');
            }
            return;
        }

        // Buton tıklamalarını doğrudan buradan yönet
        if (e.target.classList.contains('sitebot-zapper-btn')) {
            e.preventDefault();
            e.stopPropagation();
            if (currentHoveredElement) {
                currentHoveredElement.style.setProperty('display', 'none', 'important');
                currentHoveredElement.style.setProperty('pointer-events', 'none', 'important');
            }
            if (hoverHighlightEl) hoverHighlightEl.style.display = 'none';
            if (hoverTooltipEl) hoverTooltipEl.style.display = 'none';
            return;
        }

        if (e.target.classList.contains('sitebot-deselect-btn')) {
            e.preventDefault();
            e.stopPropagation();
            let targetEl = null;
            selectionHighlights.forEach((h, el) => { if (h.contains(e.target)) targetEl = el; });
            if (targetEl) {
                selectedElements.delete(targetEl);
                removeSelectionHighlight(targetEl);
                const selectedData = [];
                try { selectedElements.forEach(el => { try { selectedData.push(extractElementData(el)); } catch(err) {} }); } catch(e2) {}
                notify({ type: 'sitebot-select', data: selectedData, multi: selectedData.length > 1 }, '*');
            }
            return;
        }

        e.preventDefault();
        e.stopPropagation();
        if (e.ctrlKey || e.metaKey) {
            if (selectedElements.has(e.target)) { selectedElements.delete(e.target); removeSelectionHighlight(e.target); }
            else { selectedElements.add(e.target); addSelectionHighlight(e.target); }
        } else {
            clearAllSelections();
            selectedElements.add(e.target);
            addSelectionHighlight(e.target);
        }
        const selectedData = [];
        try { selectedElements.forEach(el => { try { selectedData.push(extractElementData(el)); } catch (err) { } }); } catch (e2) { }
        notify({ type: 'sitebot-select', data: selectedData, multi: selectedData.length > 1 }, '*');
        return false;
    }, true);

    let scrollTimer = null;
    let scanCancelledFlag = false;
    window.addEventListener('message', function (e) {
        if (!e.data || typeof e.data !== 'object') return;
        // Token öğrenme: ilk geçerli mesajdaki token oturuma bağlanır, sonrakiler doğrulanır
        if (e.data.frameToken) {
            if (!frameToken) frameToken = e.data.frameToken;
            else if (e.data.frameToken !== frameToken) return;
        }
        if (e.data.type === 'sitebot-cancel-scan') {
            scanCancelledFlag = true;
            if (scrollTimer) { clearInterval(scrollTimer); scrollTimer = null; }
            return;
        }
        if (e.data.type === 'sitebot-paginate-next') {
            try {
                const btn = document.querySelector(e.data.selector);
                if (btn) {
                    btn.click();
                    notify({ type: 'sitebot-scan-done', paginated: true, page: e.data.page });
                } else {
                    notify({ type: 'sitebot-next-failed' });
                }
            } catch (err) { notify({ type: 'sitebot-next-failed' }); }
            return;
        }
        if (e.data.type === 'sitebot-toggle-inspector' || e.data.type === 'TOGGLE_INSPECTOR') {
            isInspectorActive = e.data.active;
            if (!isInspectorActive && hoverHighlightEl) hoverHighlightEl.style.display = 'none';
        }
        if (e.data.type === 'TOGGLE_MOUSE_INTERACTION') {
            isMouseInteractionActive = e.data.active;
        }
        if (e.data.type === 'sitebot-update-config') {
            window.__sitebotSearchConfig = e.data.config;
        }
        if (e.data.type === 'sitebot-clear-selection') clearAllSelections();
        if (e.data.type === 'sitebot-test-selector') {
            try {
                const elements = document.querySelectorAll(e.data.selector);
                const results = [];
                elements.forEach((el, i) => { if (i < 10) results.push({ index: i, text: el.innerText ? el.innerText.substring(0, 200) : '', html: el.outerHTML.substring(0, 500) }); });
                notify({ type: 'sitebot-test-result', count: elements.length, results }, '*');
            } catch (err) { notify({ type: 'sitebot-test-result', error: err.message }, '*'); }
        }
        if (e.data.type === 'sitebot-deselect-selector') {
            try {
                const el = document.querySelector(e.data.selector);
                if (el) {
                    selectedElements.delete(el);
                    removeSelectionHighlight(el);
                }
            } catch (err) {}
        }
        if (e.data.type === 'sitebot-highlight-target') {
            try {
                const el = document.querySelector(e.data.selector);
                if (el) {
                    showHoverHighlight(el);
                }
            } catch (err) {}
        }
        if (e.data.type === 'sitebot-clear-target-highlight') {
            if (hoverHighlightEl) hoverHighlightEl.style.display = 'none';
            if (hoverTooltipEl) hoverTooltipEl.style.display = 'none';
        }
        if (e.data.type === 'sitebot-restore-selection') {
            try {
                const el = document.querySelector(e.data.selector);
                if (el) {
                    if (!e.data.append) {
                        clearAllSelections();
                    }
                    if (!selectedElements.has(el)) {
                        selectedElements.add(el);
                        addSelectionHighlight(el);
                    }
                    if (!e.data.append) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                    
                    const selectedData = [];
                    selectedElements.forEach(selEl => {
                        try { selectedData.push(extractElementData(selEl)); } catch (err) {}
                    });

                    notify({ type: 'sitebot-select', data: selectedData, multi: selectedData.length > 1 }, '*');
                }
            } catch (err) { }
        }

        // Sadece highlight günceller, parent'a mesaj atmaz (removeSelectedElement için)
        if (e.data.type === 'sitebot-set-highlights') {
            try {
                clearAllSelections();
                const selectors = Array.isArray(e.data.selectors) ? e.data.selectors : [];
                selectors.forEach(sel => {
                    try {
                        const el = document.querySelector(sel);
                        if (el && !selectedElements.has(el)) {
                            selectedElements.add(el);
                            addSelectionHighlight(el);
                        }
                    } catch (err2) {}
                });
            } catch (err) { }
        }
        
        if (e.data.type === 'sitebot-select-parent') {
            try {
                if (selectedElements.size > 0) {
                    const el = Array.from(selectedElements)[0];
                    if (el.parentElement && el.parentElement.tagName !== 'HTML') {
                        clearAllSelections();
                        selectedElements.add(el.parentElement);
                        addSelectionHighlight(el.parentElement);
                        el.parentElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        notify({ type: 'sitebot-select', data: [extractElementData(el.parentElement)], multi: false }, '*');
                    } else {
                        console.log('No parent element found');
                    }
                }
            } catch (err) { }
        }

        if (e.data.type === 'sitebot-re-evaluate') {
            try {
                if (selectedElements.size > 0) {
                    const selectedData = [];
                    selectedElements.forEach(el => {
                        try { selectedData.push(extractElementData(el)); } catch (err) {}
                    });
                    notify({ type: 'sitebot-select', data: selectedData, multi: selectedData.length > 1 }, '*');
                }
            } catch (err) { }
        }

        if (e.data.type === 'sitebot-select-child') {
            try {
                if (selectedElements.size > 0) {
                    const el = Array.from(selectedElements)[0];
                    if (el.firstElementChild) {
                        clearAllSelections();
                        selectedElements.add(el.firstElementChild);
                        addSelectionHighlight(el.firstElementChild);
                        el.firstElementChild.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        notify({ type: 'sitebot-select', data: [extractElementData(el.firstElementChild)], multi: false }, '*');
                    } else {
                        console.log('No child element found');
                    }
                }
            } catch (err) { }
        }
        if (e.data.type === 'sitebot-auto-scroll') {
            try {
                // Sadece aşağı inip tekrar yukarı çıkma işlemi
                const maxScroll = document.body.scrollHeight;
                window.scrollTo({ top: maxScroll, behavior: 'smooth' });

                setTimeout(() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    notify({ type: 'sitebot-scan-done' }, '*');
                }, 1000);
            } catch (err) {
                notify({ type: 'sitebot-scan-done' }, '*');
            }
        }

        if (e.data.type === 'sitebot-deep-scan') {
            try {
                // 1. POPÜLER CAROUSEL API'LERİNİ TETİKLEME
                if (window.jQuery) {
                    const $ = window.jQuery;
                    $('.owl-carousel').each(function () {
                        try { $(this).trigger('to.owl.carousel', [$(this).find('.owl-item:not(.cloned)').length || 50, 1]); } catch (er) { }
                    });
                    $('.slick-slider').each(function () {
                        try { $(this).slick('slickGoTo', 50); } catch (er) { }
                    });
                }

                // Swiper.js & Splide Desteği
                document.querySelectorAll('.swiper, .swiper-container').forEach(el => {
                    try { if (el.swiper) el.swiper.slideTo(50, 0); } catch (er) { }
                });
                document.querySelectorAll('.splide').forEach(el => {
                    try { if (el.splide) el.splide.go('>'); } catch (er) { }
                });

                // 2. OTOMATİK BUTON TIKLAYICISI (Tüm Oklara tıklayarak resimleri yükleme zorlaması)
                const nextButtons = document.querySelectorAll(
                    '.owl-next, .swiper-button-next, .slick-next, .flickity-button.next, .carousel-control-next, [aria-label*="next" i], [aria-label*="İleri" i], [class*="next" i]'
                );
                nextButtons.forEach(btn => {
                    try {
                        for (let i = 0; i < 3; i++) {
                            setTimeout(() => { btn.click(); }, i * 200);
                        }
                    } catch (er) { }
                });

                // 3. YATAY KAYDIRMA OLAN TÜM ALANLARI SÜRDÜRME
                document.querySelectorAll('[class*="carousel"], [class*="slider"]').forEach(el => {
                    try { el.scrollBy({ left: 3000, behavior: 'instant' }); setTimeout(() => el.scrollTo({ left: 0, behavior: 'instant' }), 800); } catch (er) { }
                });

                // 4. SAYFAYI GÜVENLİ VE GERÇEKÇİ ŞEKİLDE AŞAĞI KAYDIRMA
                let pos = 0;
                let originalPos = window.scrollY;
                let step = window.innerHeight / 2;
                if (step <= 0 || !step || isNaN(step)) step = 300; // Olası infinite loop'u engeller
                let maxScroll = document.body.scrollHeight;
                let iterations = 0;
                scanCancelledFlag = false;
                if (scrollTimer) { clearInterval(scrollTimer); scrollTimer = null; }

                scrollTimer = setInterval(() => {
                    if (scanCancelledFlag) {
                        clearInterval(scrollTimer);
                        scrollTimer = null;
                        window.scrollTo(0, originalPos);
                        return;
                    }
                    pos += step;
                    iterations++;
                    window.scrollTo(0, pos);
                    window.dispatchEvent(new Event('scroll'));
                    window.dispatchEvent(new Event('resize'));

                    if (pos >= maxScroll || iterations > 75) { // Yaklaşık ~11 sn limit
                        clearInterval(scrollTimer);
                        scrollTimer = null;
                        setTimeout(() => {
                            if (window.jQuery) {
                                try { window.jQuery('.owl-carousel').trigger('to.owl.carousel', [0, 1]); } catch (er) { }
                                try { window.jQuery('.slick-slider').slick('slickGoTo', 0); } catch (er) { }
                            }
                            document.querySelectorAll('.swiper, .swiper-container').forEach(el => {
                                try { if (el.swiper) el.swiper.slideTo(0, 0); } catch (er) { }
                            });

                            window.scrollTo(0, originalPos);
                            notify({ type: 'sitebot-scan-done' }, '*');
                        }, 1000);
                    }
                }, 150);
            } catch (e) {
                notify({ type: 'sitebot-scan-done' }, '*');
            }
        }

    });
    console.log('SiteBot Inspector aktif!');
})();
