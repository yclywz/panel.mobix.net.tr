<script setup>
    import {ref, watch, onBeforeUnmount, computed} from 'vue';
    import {useEditor, EditorContent} from '@tiptap/vue-3';
    import StarterKit from '@tiptap/starter-kit';
    import TextAlign from '@tiptap/extension-text-align';
    import Placeholder from '@tiptap/extension-placeholder';

    const props = defineProps({
        modelValue: {
            type: String,
            default: ''
        },
        placeholder: {
            type: String,
            default: 'İçerik giriniz...'
        },
        height: {
            type: String,
            default: '378px'
        },
        editable: {
            type: Boolean,
            default: true
        }
    });

    const emit = defineEmits(['update:modelValue']);

    const editor = useEditor({
        content: props.modelValue,
        editable: props.editable,
        extensions: [
            StarterKit.configure({
                link: {
                    openOnClick: false,
                    HTMLAttributes: {
                        rel: 'noopener noreferrer nofollow',
                        target: '_blank'
                    }
                }
            }),
            TextAlign.configure({
                types: ['heading', 'paragraph']
            }),
            Placeholder.configure({
                placeholder: props.placeholder
            })
        ],
        onUpdate({editor}) {
            emit('update:modelValue', editor.getHTML());
        }
    });

    watch(() => props.modelValue, (value) => {
        if (editor.value && editor.value.getHTML() !== value) {
            editor.value.commands.setContent(value || '', false);
        }
    });

    onBeforeUnmount(() => {
        editor.value?.destroy();
    });

    const linkUrl = ref('');

    const setLink = () => {
        if (!editor.value) return;

        const previousUrl = editor.value.getAttributes('link').href;
        linkUrl.value = previousUrl || '';

        const url = window.prompt('Link URL giriniz:', linkUrl.value);

        if (url === null) return;

        if (url === '') {
            editor.value.chain().focus().extendMarkRange('link').unsetLink().run();
            return;
        }

        editor.value.chain().focus().extendMarkRange('link').setLink({href: url}).run();
    };

    const editorStyle = computed(() => ({
        minHeight: props.height
    }));

    const isActive = (name, attrs = null) => {
        if (!editor.value) return false;
        return attrs ? editor.value.isActive(name, attrs) : editor.value.isActive(name);
    };

    const run = (command) => {
        if (!editor.value) return;
        command(editor.value.chain().focus());
    };
</script>

<template>
    <div class="tiptap-editor border border-gray-300 rounded-lg overflow-hidden bg-white">
        <div v-if="editor" class="tiptap-toolbar flex flex-wrap items-center gap-1 px-2 py-2 border-b border-gray-200 bg-gray-50 sticky top-0 z-10">
            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive('bold') }"
                title="Kalın"
                @click="run(c => c.toggleBold().run())"
            >
                <i class="fa-solid fa-bold"></i>
            </button>
            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive('italic') }"
                title="İtalik"
                @click="run(c => c.toggleItalic().run())"
            >
                <i class="fa-solid fa-italic"></i>
            </button>
            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive('underline') }"
                title="Altı çizili"
                @click="run(c => c.toggleUnderline().run())"
            >
                <i class="fa-solid fa-underline"></i>
            </button>

            <span class="tiptap-sep"></span>

            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive('heading', { level: 1 }) }"
                title="Başlık 1"
                @click="run(c => c.toggleHeading({ level: 1 }).run())"
            >
                <i class="fa-solid fa-heading"></i><span class="text-[10px] ml-0.5">1</span>
            </button>
            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive('heading', { level: 2 }) }"
                title="Başlık 2"
                @click="run(c => c.toggleHeading({ level: 2 }).run())"
            >
                <i class="fa-solid fa-heading"></i><span class="text-[10px] ml-0.5">2</span>
            </button>
            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive('paragraph') }"
                title="Normal"
                @click="run(c => c.setParagraph().run())"
            >
                <i class="fa-solid fa-paragraph"></i>
            </button>

            <span class="tiptap-sep"></span>

            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive({ textAlign: 'left' }) }"
                title="Sola hizala"
                @click="run(c => c.setTextAlign('left').run())"
            >
                <i class="fa-solid fa-align-left"></i>
            </button>
            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive({ textAlign: 'center' }) }"
                title="Ortala"
                @click="run(c => c.setTextAlign('center').run())"
            >
                <i class="fa-solid fa-align-center"></i>
            </button>
            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive({ textAlign: 'right' }) }"
                title="Sağa hizala"
                @click="run(c => c.setTextAlign('right').run())"
            >
                <i class="fa-solid fa-align-right"></i>
            </button>
            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive({ textAlign: 'justify' }) }"
                title="İki yana yasla"
                @click="run(c => c.setTextAlign('justify').run())"
            >
                <i class="fa-solid fa-align-justify"></i>
            </button>

            <span class="tiptap-sep"></span>

            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive('orderedList') }"
                title="Numaralı liste"
                @click="run(c => c.toggleOrderedList().run())"
            >
                <i class="fa-solid fa-list-ol"></i>
            </button>
            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive('bulletList') }"
                title="Madde işaretli liste"
                @click="run(c => c.toggleBulletList().run())"
            >
                <i class="fa-solid fa-list-ul"></i>
            </button>

            <span class="tiptap-sep"></span>

            <button
                type="button"
                class="tiptap-btn"
                :class="{ 'is-active': isActive('link') }"
                title="Link"
                @click="setLink"
            >
                <i class="fa-solid fa-link"></i>
            </button>
            <button
                type="button"
                class="tiptap-btn"
                title="Formatı temizle"
                @click="run(c => c.unsetAllMarks().clearNodes().run())"
            >
                <i class="fa-solid fa-eraser"></i>
            </button>
        </div>

        <EditorContent
            :editor="editor"
            :style="editorStyle"
            class="tiptap-content"
        />
    </div>
</template>

<style scoped>
    .tiptap-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 30px;
        height: 30px;
        padding: 0 6px;
        border: 1px solid transparent;
        border-radius: 6px;
        background: transparent;
        color: #475569;
        cursor: pointer;
        font-size: 13px;
        transition: all 0.15s ease;
    }

    .tiptap-btn:hover {
        background: #e2e8f0;
        color: #0f172a;
    }

    .tiptap-btn.is-active {
        background: #0f172a;
        color: #fff;
    }

    .tiptap-btn.is-active:hover {
        background: #1e293b;
        color: #fff;
    }

    .tiptap-sep {
        display: inline-block;
        width: 1px;
        height: 20px;
        background: #cbd5e1;
        margin: 0 2px;
    }

    .tiptap-content :deep(.tiptap) {
        min-height: 378px;
        padding: 12px 14px;
        outline: none;
    }

    .tiptap-content :deep(.tiptap) :where(p.is-editor-empty:first-child)::before {
        content: attr(data-placeholder);
        color: #94a3b8;
        pointer-events: none;
        float: left;
        height: 0;
    }

    .tiptap-content :deep(.tiptap) :where(p) {
        margin: 0 0 0.6em;
    }

    .tiptap-content :deep(.tiptap) :where(h1) {
        font-size: 1.6em;
        font-weight: 700;
        margin: 0.5em 0 0.4em;
        line-height: 1.25;
    }

    .tiptap-content :deep(.tiptap) :where(h2) {
        font-size: 1.35em;
        font-weight: 700;
        margin: 0.5em 0 0.4em;
        line-height: 1.25;
    }

    .tiptap-content :deep(.tiptap) :where(ul) {
        list-style: disc;
        padding-left: 1.4em;
        margin: 0 0 0.6em;
    }

    .tiptap-content :deep(.tiptap) :where(ol) {
        list-style: decimal;
        padding-left: 1.4em;
        margin: 0 0 0.6em;
    }

    .tiptap-content :deep(.tiptap) :where(li) {
        margin: 0.15em 0;
    }

    .tiptap-content :deep(.tiptap) :where(blockquote) {
        border-left: 3px solid #cbd5e1;
        padding-left: 0.8em;
        color: #64748b;
        margin: 0 0 0.6em;
        font-style: italic;
    }

    .tiptap-content :deep(.tiptap) :where(a) {
        color: #2563eb;
        text-decoration: underline;
        cursor: pointer;
    }

    .tiptap-content :deep(.tiptap) :where(code) {
        background: #f1f5f9;
        padding: 0.15em 0.3em;
        border-radius: 4px;
        font-size: 0.9em;
    }

    .tiptap-content :deep(.tiptap) :where(pre) {
        background: #0f172a;
        color: #e2e8f0;
        padding: 0.8em;
        border-radius: 6px;
        overflow-x: auto;
        margin: 0 0 0.6em;
    }

    .tiptap-content :deep(.tiptap) :where(pre) code {
        background: none;
        color: inherit;
        padding: 0;
    }
</style>
