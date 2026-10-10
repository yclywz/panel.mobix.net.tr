<script setup>
    import {ref, onMounted, onBeforeUnmount} from 'vue';

    const props = defineProps({
        editor: {type: Object, required: true},
    });

    defineOptions({inheritAttrs: false});

    const visible = ref(false);
    const x = ref(0);
    const y = ref(0);
    const popoverEl = ref(null);

    const onContextMenu = (event) => {
        if (!props.editor) return;
        if (props.editor.isActive('link')) {
            event.preventDefault();
            x.value = event.clientX;
            y.value = event.clientY;
            visible.value = true;
            positionMenu();
        }
    };

    const positionMenu = () => {
        const el = popoverEl.value;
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

    const openLink = () => {
        if (!props.editor) return;
        const url = props.editor.getAttributes('link').href;
        if (url) window.open(url, '_blank', 'noopener,noreferrer');
        hide();
    };

    const editLink = () => {
        if (!props.editor) return;
        const url = props.editor.getAttributes('link').href;
        const newUrl = window.prompt('Link URL:', url || '');
        if (newUrl === null) {
            hide();
            return;
        }
        if (newUrl === '') {
            props.editor.chain().focus().unsetLink().run();
        } else {
            props.editor.chain().focus().extendMarkRange('link').setLink({href: newUrl}).run();
        }
        hide();
    };

    const removeLink = () => {
        if (!props.editor) return;
        props.editor.chain().focus().unsetLink().run();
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
        ref="popoverEl"
        class="link-popover"
        @click.stop
        @mousedown.prevent
    >
        <button type="button" class="link-item" @click="openLink">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
            <span>Linki aç</span>
        </button>
        <button type="button" class="link-item" @click="editLink">
            <i class="fa-solid fa-pen"></i>
            <span>Düzenle</span>
        </button>
        <div class="link-sep"></div>
        <button type="button" class="link-item danger" @click="removeLink">
            <i class="fa-solid fa-trash"></i>
            <span>Linki kaldır</span>
        </button>
    </div>
</template>

<style scoped>
    .link-popover {
        position: fixed;
        z-index: 9999;
        min-width: 160px;
        background: var(--n-menu-bg);
        border: 1px solid var(--n-border);
        border-radius: 10px;
        box-shadow: 0 8px 24px -6px rgba(15, 23, 42, 0.3);
        padding: 5px;
    }

    .link-item {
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

    .link-item:hover {
        background: var(--n-hover);
    }

    .link-item.danger {
        color: #ef4444;
    }

    .link-item.danger:hover {
        background: #fef2f2;
    }

    .link-item i {
        width: 16px;
        text-align: center;
    }

    .link-item.danger i {
        color: #ef4444;
    }

    .link-sep {
        height: 1px;
        background: var(--n-border);
        margin: 4px 0;
    }
</style>