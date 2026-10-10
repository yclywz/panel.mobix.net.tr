<script setup>
    import {ref, onMounted, onBeforeUnmount, nextTick} from 'vue';

    const props = defineProps({
        editor: {type: Object, required: true},
    });

    defineOptions({inheritAttrs: false});

    const visible = ref(false);
    const x = ref(0);
    const y = ref(0);
    const menuEl = ref(null);

    const onContextMenu = (event) => {
        if (!props.editor || !props.editor.isEditable) return;
        event.preventDefault();
        x.value = event.clientX;
        y.value = event.clientY;
        visible.value = true;
        nextTick(positionMenu);
    };

    const positionMenu = () => {
        const el = menuEl.value;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let left = x.value;
        let top = y.value;
        if (left + rect.width > vw - 8) left = vw - rect.width - 8;
        if (top + rect.height > vh - 8) top = vh - rect.height - 8;
        el.style.left = left + 'px';
        el.style.top = top + 'px';
    };

    const hide = () => {
        visible.value = false;
    };

    const duplicateBlock = () => {
        const editor = props.editor;
        if (!editor) return;
        const {from} = editor.state.selection;
        let $pos;
        try {$pos = editor.state.doc.resolve(from);} catch (e) {hide(); return;}
        if ($pos.depth < 1) {hide(); return;}
        const start = $pos.before(1);
        const node = $pos.node(1);
        const end = start + node.nodeSize;
        editor.chain().focus().insertContentAt(end, node.toJSON()).setTextSelection(end + 1).run();
        hide();
    };

    const deleteBlock = () => {
        const editor = props.editor;
        if (!editor) return;
        const {from} = editor.state.selection;
        let $pos;
        try {$pos = editor.state.doc.resolve(from);} catch (e) {hide(); return;}
        if ($pos.depth < 1) {hide(); return;}
        const start = $pos.before(1);
        const node = $pos.node(1);
        if (!node) {hide(); return;}
        const end = start + node.nodeSize;
        if (editor.state.doc.childCount <= 1) {
            editor.chain().focus().deleteRange({from: start, to: end}).setParagraph().run();
        } else {
            editor.chain().focus().deleteRange({from: start, to: end}).run();
        }
        hide();
    };

    const copyBlock = () => {
        const editor = props.editor;
        if (!editor) return;
        const {from} = editor.state.selection;
        let $pos;
        try {$pos = editor.state.doc.resolve(from);} catch (e) {hide(); return;}
        if ($pos.depth < 1) {hide(); return;}
        const node = $pos.node(1);
        try {
            navigator.clipboard?.writeText(node.textContent || '');
        } catch (e) { /* ignore */ }
        hide();
    };

    const onDoc = () => hide();
    const onScroll = () => hide();

    onMounted(() => {
        const editor = props.editor;
        if (editor && editor.view && editor.view.dom) {
            editor.view.dom.addEventListener('contextmenu', onContextMenu);
            document.addEventListener('click', onDoc);
            document.addEventListener('scroll', onScroll, true);
        }
    });

    onBeforeUnmount(() => {
        const editor = props.editor;
        if (editor && editor.view && editor.view.dom) {
            editor.view.dom.removeEventListener('contextmenu', onContextMenu);
        }
        document.removeEventListener('click', onDoc);
        document.removeEventListener('scroll', onScroll, true);
    });
</script>

<template>
    <div
        v-if="visible"
        ref="menuEl"
        class="context-menu"
        @click.stop
        @mousedown.prevent
    >
        <button type="button" class="context-item" @click="duplicateBlock">
            <i class="fa-regular fa-copy"></i>
            <span>Duplicate</span>
        </button>
        <button type="button" class="context-item" @click="copyBlock">
            <i class="fa-regular fa-clipboard"></i>
            <span>Copy</span>
        </button>
        <div class="context-sep"></div>
        <button type="button" class="context-item danger" @click="deleteBlock">
            <i class="fa-solid fa-trash"></i>
            <span>Delete</span>
        </button>
    </div>
</template>

<style scoped>
    .context-menu {
        position: fixed;
        z-index: 9999;
        min-width: 180px;
        background: var(--n-menu-bg);
        border: 1px solid var(--n-border);
        border-radius: 10px;
        box-shadow: 0 8px 24px -6px rgba(15, 23, 42, 0.3);
        padding: 5px;
    }

    .context-item {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 7px 10px;
        border: none;
        background: transparent;
        border-radius: 6px;
        cursor: pointer;
        text-align: left;
        font-size: 13px;
        color: var(--n-text);
    }

    .context-item:hover {
        background: var(--n-hover);
    }

    .context-item.danger {
        color: #ef4444;
    }

    .context-item.danger:hover {
        background: #fef2f2;
    }

    .context-item i {
        width: 16px;
        text-align: center;
        color: var(--n-text-muted);
    }

    .context-item.danger i {
        color: #ef4444;
    }

    .context-sep {
        height: 1px;
        background: var(--n-border);
        margin: 4px 0;
    }
</style>