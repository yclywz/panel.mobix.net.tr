<script setup>
    import {ref, computed, onMounted, onBeforeUnmount} from 'vue';

    const props = defineProps({
        editor: {type: Object, required: true},
    });

    defineOptions({inheritAttrs: false});

    const isActive = (name, attrs = null) => {
        if (!props.editor) return false;
        return attrs ? props.editor.isActive(name, attrs) : props.editor.isActive(name);
    };

    const run = (command) => {
        if (!props.editor) return;
        command(props.editor.chain().focus());
    };

    const linkInputRef = ref(null);
    const showLinkInput = ref(false);
    const linkUrl = ref('');

    const setLink = () => {
        if (!props.editor) return;
        const previousUrl = props.editor.getAttributes('link').href;
        linkUrl.value = previousUrl || '';
        showLinkInput.value = !showLinkInput.value;
    };

    const applyLink = () => {
        if (!props.editor) return;
        const url = linkUrl.value.trim();
        if (!url) {
            props.editor.chain().focus().unsetLink().run();
        } else {
            props.editor.chain().focus().extendMarkRange('link').setLink({href: url}).run();
        }
        showLinkInput.value = false;
        linkUrl.value = '';
    };

    const onLinkKey = (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            applyLink();
        }
        if (event.key === 'Escape') {
            showLinkInput.value = false;
            props.editor?.commands.focus();
        }
    };

    const show = computed(() => props.editor && !props.editor.isDestroyed);

    const onDocClick = (event) => {
        if (!linkInputRef.value) return;
        if (!linkInputRef.value.contains(event.target) && !event.target.closest('[data-bubble-link-btn]')) {
            showLinkInput.value = false;
        }
    };

    onMounted(() => {
        document.addEventListener('mousedown', onDocClick);
    });

    onBeforeUnmount(() => {
        document.removeEventListener('mousedown', onDocClick);
    });
</script>

<template>
    <div v-if="show" class="bubble-bar">
        <button type="button" class="bubble-btn" :class="{active: isActive('bold')}" title="Bold" @mousedown.prevent @click="run(c => c.toggleBold().run())">
            <i class="fa-solid fa-bold"></i>
        </button>
        <button type="button" class="bubble-btn" :class="{active: isActive('italic')}" title="Italic" @mousedown.prevent @click="run(c => c.toggleItalic().run())">
            <i class="fa-solid fa-italic"></i>
        </button>
        <button type="button" class="bubble-btn" :class="{active: isActive('underline')}" title="Underline" @mousedown.prevent @click="run(c => c.toggleUnderline().run())">
            <i class="fa-solid fa-underline"></i>
        </button>
        <button type="button" class="bubble-btn" :class="{active: isActive('strike')}" title="Strikethrough" @mousedown.prevent @click="run(c => c.toggleStrike().run())">
            <i class="fa-solid fa-strikethrough"></i>
        </button>
        <button type="button" class="bubble-btn" :class="{active: isActive('code')}" title="Code" @mousedown.prevent @click="run(c => c.toggleCode().run())">
            <i class="fa-solid fa-code"></i>
        </button>
        <span class="bubble-sep"></span>
        <button type="button" class="bubble-btn" :class="{active: isActive('superscript')}" title="Superscript" @mousedown.prevent @click="run(c => c.toggleSuperscript().run())">
            <i class="fa-solid fa-superscript"></i>
        </button>
        <button type="button" class="bubble-btn" :class="{active: isActive('subscript')}" title="Subscript" @mousedown.prevent @click="run(c => c.toggleSubscript().run())">
            <i class="fa-solid fa-subscript"></i>
        </button>
        <span class="bubble-sep"></span>
        <button type="button" data-bubble-link-btn class="bubble-btn" :class="{active: isActive('link')}" title="Link" @mousedown.prevent @click="setLink">
            <i class="fa-solid fa-link"></i>
        </button>
        <button type="button" class="bubble-btn" title="Clear" @mousedown.prevent @click="run(c => c.unsetAllMarks().clearNodes().run())">
            <i class="fa-solid fa-eraser"></i>
        </button>
        <div v-if="showLinkInput" ref="linkInputRef" class="bubble-link" @mousedown.stop>
            <input
                v-model="linkUrl"
                type="text"
                placeholder="URL..."
                class="bubble-link-input"
                autofocus
                @keydown="onLinkKey"
                @mousedown.stop
            >
            <button type="button" class="bubble-link-btn" @mousedown.prevent @click="applyLink">
                <i class="fa-solid fa-arrow-right"></i>
            </button>
        </div>
    </div>
</template>

<style scoped>
    .bubble-bar {
        display: flex;
        align-items: center;
        gap: 1px;
        padding: 4px;
        background: var(--n-bubble-bg);
        border-radius: 10px;
        box-shadow: 0 8px 24px -6px rgba(15, 23, 42, 0.4);
    }

    .bubble-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border: none;
        border-radius: 6px;
        background: transparent;
        color: var(--n-bubble-text);
        cursor: pointer;
        font-size: 12px;
        transition: all 0.1s ease;
    }

    .bubble-btn:hover {
        background: var(--n-bubble-hover);
    }

    .bubble-btn.active {
        background: var(--n-bubble-hover);
        color: var(--n-bubble-active);
    }

    .bubble-sep {
        display: inline-block;
        width: 1px;
        height: 18px;
        background: var(--n-bubble-sep);
        margin: 0 3px;
    }

    .bubble-link {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-left: 4px;
        padding-left: 6px;
        border-left: 1px solid var(--n-bubble-sep);
    }

    .bubble-link-input {
        width: 200px;
        height: 26px;
        padding: 0 8px;
        border: 1px solid var(--n-bubble-sep);
        border-radius: 6px;
        background: var(--n-bubble-link-bg);
        color: var(--n-bubble-text);
        font-size: 12px;
        outline: none;
    }

    .bubble-link-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        border: none;
        border-radius: 6px;
        background: var(--n-bubble-hover);
        color: var(--n-bubble-text);
        cursor: pointer;
        font-size: 11px;
    }
</style>