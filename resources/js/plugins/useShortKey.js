import { onMounted, onUnmounted } from 'vue'

export function useKeyboardShortcuts(shortcuts) {
    // { 'ctrl+q': handler, 'ctrl+shift+s': handler }

    const parseKey = (combo) => {
        const parts = combo.toLowerCase().split('+')
        return {
            ctrl:  parts.includes('ctrl'),
            shift: parts.includes('shift'),
            alt:   parts.includes('alt'),
            meta:  parts.includes('meta'),
            key:   parts.find(p => !['ctrl','shift','alt','meta'].includes(p))
        }
    }

    const onKeyDown = (e) => {
        for (const [combo, handler] of Object.entries(shortcuts)) {
            const k = parseKey(combo)
            if (
                e.ctrlKey  === k.ctrl  &&
                e.shiftKey === k.shift &&
                e.altKey   === k.alt   &&
                e.metaKey  === k.meta  &&
                e.key.toLowerCase() === k.key
            ) {
                e.preventDefault()
                handler(e)
                return
            }
        }
    }

    onMounted(()  => window.addEventListener('keydown', onKeyDown))
    onUnmounted(()=> window.removeEventListener('keydown', onKeyDown))
}
