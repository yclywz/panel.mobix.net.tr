// useUrl.js - Vue 3 Composable
import { reactive } from 'vue'

const _timers = {}
const _watchers = {}
const urlParams = reactive({})

function _syncParams() {
    const current = urlAll()
    Object.keys(urlParams).forEach(k => { if (!(k in current)) delete urlParams[k] })
    Object.assign(urlParams, current)
}

function urlGet(key, defaultValue = null, type = 'string') {
    const p = new URLSearchParams(window.location.search)
    let value = p.get(key)
    if (value === null) return defaultValue

    switch (type) {
        case 'number': { const n = Number(value); return isNaN(n) ? defaultValue : n }
        case 'boolean': return value === 'true' || value === '1' || value === ''
        case 'array': {
            const all = p.getAll(key)
            if (all.length > 1) return all
            return value.includes(',') ? value.split(',') : [value]
        }
        case 'json': try { return JSON.parse(value) } catch { return defaultValue }
        default: return value
    }
}

function urlAll() {
    const p = new URLSearchParams(window.location.search)
    const entries = {}
    for (const [key, value] of p.entries()) {
        if (key.endsWith('[]')) {
            const k = key.slice(0, -2)
            if (!entries[k]) entries[k] = []
            entries[k].push(value)
        } else {
            entries[key] = value
        }
    }
    return entries
}

function _performSet(key, value, options) {
    const url = new URL(window.location.href)
    const p = url.searchParams

    if (value === undefined || value === null) {
        p.delete(key)
    } else if (Array.isArray(value)) {
        p.delete(key)
        value.forEach(v => p.append(key, v))
    } else {
        p.set(key, value)
    }

    const newUrl = url.pathname + (p.toString() ? '?' + p.toString() : '')
    if (window.location.href !== newUrl) {
        options.history === 'replace'
            ? history.replaceState(window.history.state, '', newUrl)
            : history.pushState(window.history.state, '', newUrl)

        _watchers[key]?.forEach(cb => cb(value))
        _syncParams()
    }
}

function urlSet(key, value, options = {}) {
    if (typeof key === 'object' && key !== null) {
        Object.keys(key).forEach(k => urlSet(k, key[k], options))
        return
    }
    const opts = { debounce: 0, history: 'push', ...options }
    if (opts.debounce > 0) {
        clearTimeout(_timers[key])
        _timers[key] = setTimeout(() => _performSet(key, value, opts), opts.debounce)
    } else {
        _performSet(key, value, opts)
    }
}

function urlRemove(key) {
    const url = new URL(window.location.href)
    const p = url.searchParams
    Array.isArray(key) ? key.forEach(k => p.delete(k)) : p.delete(key)
    const newUrl = p.toString() ? `${url.pathname}?${p.toString()}` : url.pathname
    history.pushState(window.history.state, '', newUrl)
    _syncParams()
}

function urlWatch(key, callback) {
    if (!_watchers[key]) _watchers[key] = []
    _watchers[key].push(callback)
    return () => { _watchers[key] = _watchers[key].filter(cb => cb !== callback) }
}

window.addEventListener('popstate', _syncParams)
_syncParams()

export function useUrl() {
    return { urlParams, urlGet, urlSet, urlRemove, urlAll, urlWatch }
}
