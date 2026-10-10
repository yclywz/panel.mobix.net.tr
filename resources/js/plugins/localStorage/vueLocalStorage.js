// vueLocalStorage.js - Vue 3 Composable

import { reactive } from 'vue'

const _watchers = {}
const _timers = {}
const storeParams = reactive({})
const _TAG_INDEX_KEY = '__ls_tag_index__'


// ---------------------------------------------------------
// Helpers
// ---------------------------------------------------------

function _prefix(namespace) {
    return namespace ? `${namespace}:` : ''
}

function _fullKey(key, namespace) {
    return `${_prefix(namespace)}${key}`
}

function _serialize(value) {
    if (value === undefined || value === null) {
        return null
    }

    if (typeof value === 'string') {
        return value
    }

    try {
        return JSON.stringify(value)
    } catch {
        return String(value)
    }
}

function _deserialize(raw, type) {
    if (raw === null) {
        return null
    }

    switch (type) {
        case 'number': {
            const n = Number(raw)
            return isNaN(n) ? null : n
        }

        case 'boolean':
            return raw === 'true' || raw === '1'

        case 'array':
        case 'json':
            try {
                return JSON.parse(raw)
            } catch {
                return null
            }

        default:
            return raw
    }
}


// ---------------------------------------------------------
// Tag Index
// ---------------------------------------------------------

function _loadTagIndex() {
    try {
        return JSON.parse(
            localStorage.getItem(_TAG_INDEX_KEY)
        ) || {}
    } catch {
        return {}
    }
}

function _saveTagIndex(index) {
    localStorage.setItem(
        _TAG_INDEX_KEY,
        JSON.stringify(index)
    )
}

function _addKeyToTags(fullKey, tags = []) {
    if (!tags.length) {
        return
    }

    const index = _loadTagIndex()

    tags.forEach(tag => {
        if (!index[tag]) {
            index[tag] = []
        }

        if (!index[tag].includes(fullKey)) {
            index[tag].push(fullKey)
        }
    })

    _saveTagIndex(index)
}

function _removeKeyFromAllTags(fullKey) {
    const index = _loadTagIndex()
    let changed = false

    Object.keys(index).forEach(tag => {
        const before = index[tag].length

        index[tag] = index[tag].filter(
            key => key !== fullKey
        )

        if (index[tag].length !== before) {
            changed = true
        }

        if (index[tag].length === 0) {
            delete index[tag]
        }
    })

    if (changed) {
        _saveTagIndex(index)
    }
}


// ---------------------------------------------------------
// Namespace sync
// ---------------------------------------------------------

function _syncNamespace(namespace = null) {
    const prefix = _prefix(namespace)

    Object.keys(storeParams).forEach(key => {
        if (
            key.startsWith(prefix) &&
            localStorage.getItem(key) === null
        ) {
            delete storeParams[key]
        }
    })

    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)

        if (key && key.startsWith(prefix)) {
            storeParams[key] = localStorage.getItem(key)
        }
    }
}


// ---------------------------------------------------------
// Get
// ---------------------------------------------------------

function storageGet(
    key,
    defaultValue = null,
    type = 'string',
    namespace = null
) {
    const fullKey = _fullKey(key, namespace)

    const raw = localStorage.getItem(fullKey)

    if (raw === null) {
        return defaultValue
    }

    const value = _deserialize(raw, type)

    return value === null
        ? defaultValue
        : value
}


// ---------------------------------------------------------
// All
// ---------------------------------------------------------

function storageAll(namespace = null) {
    const prefix = _prefix(namespace)

    const entries = {}

    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)

        if (
            key &&
            key.startsWith(prefix)
        ) {
            entries[
                key.slice(prefix.length)
                ] = localStorage.getItem(key)
        }
    }

    return entries
}


// ---------------------------------------------------------
// Keys
// ---------------------------------------------------------

function storageKeys(namespace = null) {
    const prefix = _prefix(namespace)

    const keys = []

    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)

        if (
            key &&
            key.startsWith(prefix)
        ) {
            keys.push(
                namespace
                    ? key.slice(prefix.length)
                    : key
            )
        }
    }

    return keys
}


// ---------------------------------------------------------
// Group
// ---------------------------------------------------------

function storageGroup(namespace) {
    return storageAll(namespace)
}


// ---------------------------------------------------------
// Set
// ---------------------------------------------------------

function _performSet(
    key,
    value,
    namespace,
    tags = []
) {
    const fullKey = _fullKey(key, namespace)

    if (
        value === undefined ||
        value === null
    ) {
        localStorage.removeItem(fullKey)

        delete storeParams[fullKey]

        _removeKeyFromAllTags(fullKey)
    } else {
        const serialized = _serialize(value)

        localStorage.setItem(
            fullKey,
            serialized
        )

        storeParams[fullKey] = serialized

        if (tags && tags.length) {
            _addKeyToTags(
                fullKey,
                tags
            )
        }
    }

    _watchers[fullKey]?.forEach(
        callback => callback(value)
    )
}

function storageSet(
    key,
    value,
    options = {}
) {
    // Object kullanımını destekle
    //
    // storageSet({
    //     foo: 'bar',
    //     baz: 'test'
    // }, {
    //     namespace: 'product'
    // })

    if (
        typeof key === 'object' &&
        key !== null
    ) {
        const opts =
            value &&
            typeof value === 'object'
                ? value
                : options

        Object.keys(key).forEach(k => {
            storageSet(
                k,
                key[k],
                opts
            )
        })

        return
    }

    const opts = {
        debounce: 0,
        namespace: null,
        tags: [],
        ...options
    }

    const fullKey = _fullKey(
        key,
        opts.namespace
    )

    if (opts.debounce > 0) {
        clearTimeout(
            _timers[fullKey]
        )

        _timers[fullKey] = setTimeout(
            () => {
                _performSet(
                    key,
                    value,
                    opts.namespace,
                    opts.tags
                )
            },
            opts.debounce
        )
    } else {
        _performSet(
            key,
            value,
            opts.namespace,
            opts.tags
        )
    }
}


// ---------------------------------------------------------
// Remove
// ---------------------------------------------------------

function storageRemove(
    key,
    namespace = null
) {
    if (Array.isArray(key)) {
        key.forEach(k => {
            storageRemove(
                k,
                namespace
            )
        })

        return
    }

    const fullKey = _fullKey(
        key,
        namespace
    )

    localStorage.removeItem(fullKey)

    delete storeParams[fullKey]

    _removeKeyFromAllTags(fullKey)

    _watchers[fullKey]?.forEach(
        callback => callback(null)
    )
}


// ---------------------------------------------------------
// Clear Namespace / Group
// ---------------------------------------------------------

function storageClearGroup(namespace) {
    if (!namespace) {
        return
    }

    const prefix = _prefix(namespace)

    const toDelete = []

    for (
        let i = 0;
        i < localStorage.length;
        i++
    ) {
        const key = localStorage.key(i)

        if (
            key &&
            key.startsWith(prefix)
        ) {
            toDelete.push(key)
        }
    }

    toDelete.forEach(key => {
        localStorage.removeItem(key)

        delete storeParams[key]

        _removeKeyFromAllTags(key)

        _watchers[key]?.forEach(
            callback => callback(null)
        )
    })
}


// ---------------------------------------------------------
// Clear Tag
// ---------------------------------------------------------

function storageClearTag(tag) {
    const index = _loadTagIndex()

    const keys = index[tag] || []

    keys.forEach(fullKey => {
        localStorage.removeItem(fullKey)

        delete storeParams[fullKey]

        _watchers[fullKey]?.forEach(
            callback => callback(null)
        )
    })

    // Tag'i index'ten tamamen kaldır
    delete index[tag]

    // Bu key'leri diğer tag'lerden de temizle
    Object.keys(index).forEach(otherTag => {
        index[otherTag] =
            index[otherTag].filter(
                key => !keys.includes(key)
            )

        if (
            index[otherTag].length === 0
        ) {
            delete index[otherTag]
        }
    })

    _saveTagIndex(index)
}


// ---------------------------------------------------------
// Tag Keys
// ---------------------------------------------------------

/**
 * Tag'e bağlı tüm LocalStorage key'lerini döndürür.
 *
 * Örnek:
 *
 * {
 *     product_detail: [
 *         "product_22401:tabs"
 *     ]
 * }
 *
 * storageTagKeys('product_detail')
 *
 * =>
 *
 * [
 *     "product_22401:tabs"
 * ]
 */
function storageTagKeys(tag) {
    const index = _loadTagIndex()

    return [
        ...(index[tag] || [])
    ]
}


// ---------------------------------------------------------
// Tag Values
// ---------------------------------------------------------

/**
 * Tag'e bağlı key/value çiftlerini döndürür.
 *
 * Örnek:
 *
 * storageTagAll('product_detail')
 *
 * =>
 *
 * {
 *     "product_22401:tabs": "..."
 * }
 */
function storageTagAll(tag) {
    const index = _loadTagIndex()

    const keys = index[tag] || []

    const entries = {}

    keys.forEach(fullKey => {
        const value =
            localStorage.getItem(fullKey)

        // LocalStorage'dan silinmiş ama
        // tag index'te kalmışsa dahil etme
        if (value !== null) {
            entries[fullKey] = value
        }
    })

    return entries
}


// ---------------------------------------------------------
// Watch
// ---------------------------------------------------------

function storageWatch(
    key,
    callback,
    namespace = null
) {
    const fullKey = _fullKey(
        key,
        namespace
    )

    if (!_watchers[fullKey]) {
        _watchers[fullKey] = []
    }

    _watchers[fullKey].push(
        callback
    )

    // Unsubscribe fonksiyonu
    return () => {
        _watchers[fullKey] =
            _watchers[fullKey].filter(
                cb => cb !== callback
            )
    }
}


// ---------------------------------------------------------
// Browser Storage Event
// ---------------------------------------------------------

if (typeof window !== 'undefined') {
    window.addEventListener(
        'storage',
        event => {
            if (event.key === null) {
                return
            }

            if (event.newValue === null) {
                delete storeParams[event.key]
            } else {
                storeParams[event.key] =
                    event.newValue
            }

            _watchers[event.key]?.forEach(
                callback => callback(
                    event.newValue
                )
            )
        }
    )
}


// ---------------------------------------------------------
// Initial Sync
// ---------------------------------------------------------

if (typeof window !== 'undefined') {
    _syncNamespace(null)
}


// ---------------------------------------------------------
// Composable
// ---------------------------------------------------------

export function useLocalStorage() {
    return {
        storeParams,

        // Basic
        storageGet,
        storageSet,
        storageRemove,

        // Read
        storageAll,
        storageKeys,

        // Group
        storageGroup,
        storageClearGroup,

        // Tags
        storageClearTag,
        storageTagKeys,
        storageTagAll,

        // Watch
        storageWatch
    }
}