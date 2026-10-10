// WebImageDialog ile mx_client arasında paylaşılan saf yardımcılar.
// Vue SFC'den ve Node tarafındaki security.imageDedupKey ile aynı mantık:
// dedup anahtarı = klasör + normalize dosya adı + boyut.

export function normalizeImageFileName(file) {
    return String(file || '')
        .toLowerCase()
        .replace(/^\d+x-?\d+x-/i, '')
        .replace(/^\d+x\d+-/i, '')
        .replace(/-\d+x\d+(?=\.[a-z]+$)/i, '');
}

export function imageDedupKey(src, w, h) {
    try {
        const u = new URL(String(src));
        const file = normalizeImageFileName(u.pathname.split('/').pop() || '');
        const dir = u.pathname.split('/').slice(0, -1).join('/').toLowerCase();
        if (file && file.includes('.')) return `${u.hostname}${dir}/${file}|${w || 0}x${h || 0}`;
        return String(src).split('?')[0] + `|${w || 0}x${h || 0}`;
    } catch (_) {
        return String(src) + `|${w || 0}x${h || 0}`;
    }
}

export function sanitizeBaseName(raw, maxLen = 40) {
    const base = String(raw || 'image').includes('.')
        ? String(raw).substring(0, String(raw).lastIndexOf('.'))
        : String(raw || 'image');
    return base.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, maxLen) || 'image';
}

export function orderedFileName(order, rawName, ext) {
    return `${String(order || 1).padStart(2, '0')}-${sanitizeBaseName(rawName)}.${ext}`;
}
