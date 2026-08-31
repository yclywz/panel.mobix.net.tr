<script setup>
    import {ref, watch, onBeforeUnmount} from 'vue'
    import {EditorContent, useEditor} from '@tiptap/vue-3'
    import {BubbleMenu} from '@tiptap/vue-3/menus'

    import StarterKit from '@tiptap/starter-kit'
    import Placeholder from '@tiptap/extension-placeholder'
    import Image from '@tiptap/extension-image'
    import Link from '@tiptap/extension-link'
    import Underline from '@tiptap/extension-underline'
    import Highlight from '@tiptap/extension-highlight'
    import {TextStyle} from '@tiptap/extension-text-style'
    import Color from '@tiptap/extension-color'
    import TextAlign from '@tiptap/extension-text-align'
    import TaskList from '@tiptap/extension-task-list'
    import TaskItem from '@tiptap/extension-task-item'
    import Youtube from '@tiptap/extension-youtube'
    import Dropcursor from '@tiptap/extension-dropcursor'
    import Gapcursor from '@tiptap/extension-gapcursor'
    import Typography from '@tiptap/extension-typography'
    import Subscript from '@tiptap/extension-subscript'
    import Superscript from '@tiptap/extension-superscript'
    import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
    import Mention from '@tiptap/extension-mention'
    import {common, createLowlight} from 'lowlight'

    import {SlashCommand} from '@/Components/NotionEditor/extensions/SlashCommand.js'
    import {Callout} from '@/Components/NotionEditor/extensions/Callout.js'
    import {MentionSuggestionConfig} from '@/Components/NotionEditor/extensions/MentionSuggestion.js'

    import NotionBubbleMenu from '@/Components/NotionEditor/menus/BubbleMenu.vue'
    import NotionContextMenu from '@/Components/NotionEditor/menus/ContextMenu.vue'
    import NotionLinkPopover from '@/Components/NotionEditor/menus/LinkPopover.vue'
    import NotionEmojiPicker from '@/Components/NotionEditor/menus/EmojiPicker.vue'
    import NotionColorPicker from '@/Components/NotionEditor/menus/ColorPicker.vue'
    import Dialog from 'primevue/dialog'
    import FileUpload from 'primevue/fileupload'

    const lowlight = createLowlight(common)

    const props = defineProps({
        modelValue: {type: String, default: ''},
        placeholder: {type: String, default: "Yazmaya başlayın veya '/' komutunu kullanın"},
    })

    const emit = defineEmits(['update:modelValue'])

    const showEmojiPicker = ref(false)
    const showColorPicker = ref(false)
    const showImageDialog = ref(false)
    const imageUploading = ref(false)

    function resizeImage(file, maxWidth = 1200) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = (e) => {
                const img = new window.Image()
                img.onload = () => {
                    const canvas = document.createElement('canvas')
                    let w = img.width
                    let h = img.height
                    if (w > maxWidth) {
                        h = Math.round(h * maxWidth / w)
                        w = maxWidth
                    }
                    canvas.width = w
                    canvas.height = h
                    const ctx = canvas.getContext('2d')
                    ctx.drawImage(img, 0, 0, w, h)
                    canvas.toBlob((blob) => {
                        if (!blob) { reject(new Error('Resim sıkıştırılamadı')); return }
                        const name = file.name.replace(/\.[^.]+$/, '') + '.webp'
                        const resized = new File([blob], name, {type: 'image/webp', lastModified: Date.now()})
                        resolve(resized)
                    }, 'image/webp', 0.85)
                }
                img.onerror = reject
                img.src = e.target.result
            }
            reader.onerror = reject
            reader.readAsDataURL(file)
        })
    }

    async function handleImageUpload(files) {
        if (!files || files.length === 0) return
        imageUploading.value = true
        try {
            const file = await resizeImage(files[0], 1200)
            const formData = new FormData()
            formData.append('image', file)
            const response = await fetch('/mobix/editor/image-upload', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: formData,
            })
            if (!response.ok) throw new Error('Görsel yüklenemedi.')
            const result = await response.json()
            editor.value.chain().focus().setImage({src: result.url, alt: result.name || file.name}).run()
            showImageDialog.value = false
        } catch (error) {
            console.error(error)
            alert(error.message)
        } finally {
            imageUploading.value = false
        }
    }

    const editor = useEditor({
        content: props.modelValue || '<p></p>',
        extensions: [
            StarterKit.configure({
                dropcursor: false,
                gapcursor: false,
                codeBlock: false,
                heading: {levels: [1, 2, 3]},
            }),
            Dropcursor.configure({width: 2, color: 'var(--p-primary-400)'}),
            Gapcursor,
            Placeholder.configure({
                placeholder: ({node}) => {
                    if (node.type.name === 'heading') return 'Başlık yazın'
                    if (node.type.name === 'callout') return 'Not yazın...'
                    return props.placeholder
                },
                showOnlyCurrent: true,
            }),
            Image.configure({inline: false, allowBase64: false}),
            Link.configure({openOnClick: false, autolink: true, linkOnPaste: true}),
            Underline,
            Highlight.configure({multicolor: false}),
            TextStyle,
            Color,
            TextAlign.configure({types: ['heading', 'paragraph']}),
            TaskList,
            TaskItem.configure({nested: true}),
            Youtube.configure({controls: true, nocookie: true, width: 640, height: 360}),
            Typography,
            Subscript,
            Superscript,
            CodeBlockLowlight.configure({lowlight}),
            Mention.configure(MentionSuggestionConfig()),
            SlashCommand,
            Callout,
        ],
        editorProps: {
            attributes: {class: 'notion-prose focus:outline-none'},
            handleDrop(view, event) {
                const files = Array.from(event.dataTransfer?.files || [])
                const imageFile = files.find(file => file.type.startsWith('image/'))
                if (!imageFile) return false
                uploadImage(imageFile)
                return true
            },
            handlePaste(view, event) {
                const files = Array.from(event.clipboardData?.files || [])
                const imageFile = files.find(file => file.type.startsWith('image/'))
                if (!imageFile) return false
                uploadImage(imageFile)
                return true
            },
        },
        onUpdate({editor}) {
            emit('update:modelValue', editor.getHTML())
        },
    })

    watch(() => props.modelValue, (value) => {
        if (!editor.value) return
        const current = editor.value.getHTML()
        const next = value || '<p></p>'
        if (current !== next) {
            editor.value.commands.setContent(next, {emitUpdate: false})
        }
    })

    function insertYoutube() {
        const url = window.prompt('YouTube video adresini girin')
        if (!url) return
        editor.value.commands.setYoutubeVideo({src: url, width: 640, height: 360})
    }

    async function uploadImage(file) {
        const formData = new FormData()
        formData.append('image', file)
        try {
            const response = await fetch('/mobix/editor/image-upload', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: formData,
            })
            if (!response.ok) throw new Error('Görsel yüklenemedi.')
            const result = await response.json()
            editor.value.chain().focus().setImage({src: result.url, alt: result.name || file.name}).run()
        } catch (error) {
            console.error(error)
            alert(error.message)
        }
    }

    function setLink() {
        const prev = editor.value.getAttributes('link').href || ''
        const url = window.prompt('Bağlantı adresi', prev)
        if (url === null) return
        if (url === '') {
            editor.value.chain().focus().unsetLink().run()
        } else {
            editor.value.chain().focus().extendMarkRange('link').setLink({href: url}).run()
        }
    }

    onBeforeUnmount(() => {
        editor.value?.destroy()
    })
</script>

<template>
    <div v-if="editor" class="notion-editor-wrap">
        <div class="notion-editor-header">
            <span class="notion-editor-title">Ürün açıklaması</span>
            <span class="notion-editor-hint"><i class="fa-regular fa-keyboard"></i> / komutu ile hızlı ekle</span>
        </div>

        <div class="notion-block-toolbar">
            <button type="button" class="notion-tb-btn" title="Metin" @click="editor.chain().focus().setParagraph().run()">
                <i class="fa-regular fa-font-case"></i>
                <span>Metin</span>
            </button>
            <button type="button" class="notion-tb-btn" title="Başlık 1" @click="editor.chain().focus().toggleHeading({level:1}).run()">
                <span class="tb-h">H1</span>
                <span>Başlık</span>
            </button>
            <button type="button" class="notion-tb-btn" title="Başlık 2" @click="editor.chain().focus().toggleHeading({level:2}).run()">
                <span class="tb-h">H2</span>
                <span>Başlık</span>
            </button>
            <button type="button" class="notion-tb-btn" title="Madde listesi" @click="editor.chain().focus().toggleBulletList().run()">
                <i class="fa-solid fa-list-ul"></i>
                <span>Liste</span>
            </button>
            <button type="button" class="notion-tb-btn" title="Numaralı liste" @click="editor.chain().focus().toggleOrderedList().run()">
                <i class="fa-solid fa-list-ol"></i>
                <span>Sıralı</span>
            </button>
            <button type="button" class="notion-tb-btn" title="Görev listesi" @click="editor.chain().focus().toggleTaskList().run()">
                <i class="fa-regular fa-square-check"></i>
                <span>Görev</span>
            </button>
            <button type="button" class="notion-tb-btn" title="Alıntı" @click="editor.chain().focus().toggleBlockquote().run()">
                <i class="fa-solid fa-quote-right"></i>
                <span>Alıntı</span>
            </button>
            <button type="button" class="notion-tb-btn" title="Kod bloğu" @click="editor.chain().focus().toggleCodeBlock().run()">
                <i class="fa-solid fa-code"></i>
                <span>Kod</span>
            </button>
            <button type="button" class="notion-tb-btn" title="Callout" @click="editor.chain().focus().insertCallout().run()">
                <i class="fa-solid fa-lightbulb"></i>
                <span>Callout</span>
            </button>
            <span class="notion-tb-sep"></span>
            <button type="button" class="notion-tb-btn" title="Görsel" @click="showImageDialog = true">
                <i class="fa-regular fa-image"></i>
                <span>Görsel</span>
            </button>
            <button type="button" class="notion-tb-btn" title="YouTube" @click="insertYoutube">
                <i class="fa-brands fa-youtube"></i>
                <span>Video</span>
            </button>
            <button type="button" class="notion-tb-btn" title="Ayırıcı" @click="editor.chain().focus().setHorizontalRule().run()">
                <i class="fa-solid fa-minus"></i>
                <span>Çizgi</span>
            </button>
            <span class="notion-tb-sep"></span>
            <button type="button" class="notion-tb-btn" title="Emoji" @click="showEmojiPicker = !showEmojiPicker">
                <i class="fa-regular fa-face-smile"></i>
                <span>Emoji</span>
            </button>
            <button type="button" class="notion-tb-btn" title="Renk" @click="showColorPicker = !showColorPicker">
                <i class="fa-solid fa-palette"></i>
                <span>Renk</span>
            </button>
        </div>

        <div class="notion-editor-body">
            <BubbleMenu :editor="editor" :options="{placement: 'top', shouldShow: ({editor}) => !editor.isDestroyed && !editor.state.selection.empty}">
                <NotionBubbleMenu :editor="editor" />
            </BubbleMenu>

            <EditorContent :editor="editor" class="notion-editor-content" />

            <NotionContextMenu :editor="editor" />
            <NotionLinkPopover :editor="editor" />
        </div>

        <Dialog v-model:visible="showImageDialog" header="Görsel Yükle" :modal="true" :style="{width: '500px'}" :closable="!imageUploading">
            <div class="notion-image-dialog">
                <FileUpload
                    :customUpload="true"
                    accept="image/*"
                    :multiple="false"
                    :maxFileSize="10485760"
                    @uploader="(e) => handleImageUpload(e.files)"
                >
                    <template #empty>
                        <div class="notion-upload-placeholder">
                            <i class="fa-regular fa-image"></i>
                            <p>Görseli sürükleyin veya seçin</p>
                            <p class="text-xs text-surface-400">Maksimum 10MB · 1200px genişliğe otomatik boyutlandırılır</p>
                        </div>
                    </template>
                </FileUpload>
                <div v-if="imageUploading" class="notion-upload-loading">
                    <i class="fa-solid fa-spinner fa-spin"></i>
                    <span>Yükleniyor...</span>
                </div>
            </div>
        </Dialog>

        <Teleport to="body">
            <div v-if="showEmojiPicker" class="notion-overlay" @click="showEmojiPicker = false" />
            <div v-if="showEmojiPicker" class="notion-floating-panel notion-emoji-floating">
                <NotionEmojiPicker :editor="editor" />
            </div>
            <div v-if="showColorPicker" class="notion-overlay" @click="showColorPicker = false" />
            <div v-if="showColorPicker" class="notion-floating-panel notion-color-floating">
                <NotionColorPicker :editor="editor" />
            </div>
        </Teleport>
    </div>
</template>

<style>
    /* ─── CSS Değişkenleri (menü bileşenleri için) ─── */
    :root {
        --n-menu-bg: #ffffff;
        --n-border: #e2e8f0;
        --n-text: #0f172a;
        --n-text-muted: #94a3b8;
        --n-hover: #f1f5f9;
        --n-accent-blue: #3b82f6;
        --n-icon-bg: #f8fafc;
        --n-alias-bg: #f1f5f9;
        --n-bubble-bg: #ffffff;
        --n-bubble-text: #475569;
        --n-bubble-hover: #f1f5f9;
        --n-bubble-active: #0f172a;
        --n-bubble-sep: #e2e8f0;
        --n-bubble-link-bg: #ffffff;
        --n-mention-avatar-bg: #e0e7ff;
        --n-mention-avatar-text: #4338ca;
    }

    .dark {
        --n-menu-bg: #1e293b;
        --n-border: #334155;
        --n-text: #f1f5f9;
        --n-text-muted: #64748b;
        --n-hover: #334155;
        --n-accent-blue: #60a5fa;
        --n-icon-bg: #0f172a;
        --n-alias-bg: #334155;
        --n-bubble-bg: #1e293b;
        --n-bubble-text: #cbd5e1;
        --n-bubble-hover: #334155;
        --n-bubble-active: #f1f5f9;
        --n-bubble-sep: #334155;
        --n-bubble-link-bg: #0f172a;
        --n-mention-avatar-bg: #312e81;
        --n-mention-avatar-text: #c7d2fe;
    }

    /* ─── Ana Kap ─── */
    .notion-editor-wrap {
        position: relative;
        border-radius: 12px;
        border: 1px solid var(--p-surface-200);
        background: white;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
        overflow: hidden;
    }

    .dark .notion-editor-wrap {
        border-color: var(--p-surface-700);
        background: var(--p-surface-900);
    }

    /* ─── Başlık ─── */
    .notion-editor-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 16px;
        border-bottom: 1px solid var(--p-surface-100);
    }

    .dark .notion-editor-header {
        border-color: var(--p-surface-800);
    }

    .notion-editor-title {
        font-size: 13px;
        font-weight: 600;
        color: var(--p-surface-600);
    }

    .dark .notion-editor-title {
        color: var(--p-surface-300);
    }

    .notion-editor-hint {
        font-size: 11px;
        color: var(--p-surface-400);
    }

    .notion-editor-hint i {
        margin-right: 4px;
    }

    /* ─── Blok araç çubuğu ─── */
    .notion-block-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 2px;
        padding: 6px 12px;
        border-bottom: 1px solid var(--p-surface-100);
        background: var(--p-surface-50);
    }

    .dark .notion-block-toolbar {
        border-color: var(--p-surface-800);
        background: var(--p-surface-900);
    }

    .notion-tb-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        border: none;
        border-radius: 6px;
        background: transparent;
        color: var(--p-surface-500);
        cursor: pointer;
        font-size: 11px;
        font-weight: 500;
        white-space: nowrap;
        transition: all 0.1s ease;
    }

    .notion-tb-btn:hover {
        background: var(--p-surface-200);
        color: var(--p-surface-800);
    }

    .dark .notion-tb-btn:hover {
        background: var(--p-surface-700);
        color: var(--p-surface-100);
    }

    .notion-tb-btn i, .notion-tb-btn .tb-h {
        font-size: 13px;
        width: 16px;
        text-align: center;
    }

    .notion-tb-btn .tb-h {
        font-weight: 700;
        font-size: 11px;
    }

    .notion-tb-btn span:last-child {
        font-size: 10px;
        line-height: 1;
    }

    .notion-tb-sep {
        width: 1px;
        height: 20px;
        background: var(--p-surface-200);
        margin: 0 4px;
        flex-shrink: 0;
    }

    .dark .notion-tb-sep {
        background: var(--p-surface-700);
    }

    /* ─── Gövde ─── */
    .notion-editor-body {
        position: relative;
        min-height: 420px;
    }

    .notion-editor-content {
        padding: 20px 48px 20px 48px;
        outline: none;
    }

    .notion-editor-content .ProseMirror {
        min-height: 380px;
        outline: none;
    }

    /* ─── Açılır paneller ─── */
    .notion-overlay {
        position: fixed;
        inset: 0;
        z-index: 9998;
    }

    .notion-floating-panel {
        position: fixed;
        z-index: 9999;
    }

    .notion-emoji-floating {
        bottom: 24px;
        right: 24px;
    }

    .notion-color-floating {
        bottom: 24px;
        right: 64px;
    }

    /* ─── Notion Prose içerik stilleri ─── */
    .notion-prose {
        color: var(--p-surface-800);
        line-height: 1.7;
    }

    .dark .notion-prose {
        color: var(--p-surface-100);
    }

    .notion-prose > * + * {
        margin-top: 0.65rem;
    }

    .notion-prose p { margin: 0; }

    .notion-prose h1 {
        margin-top: 1.75rem;
        margin-bottom: 0.75rem;
        font-size: 2rem;
        font-weight: 700;
        line-height: 1.2;
    }

    .notion-prose h2 {
        margin-top: 1.5rem;
        margin-bottom: 0.65rem;
        font-size: 1.5rem;
        font-weight: 700;
        line-height: 1.3;
    }

    .notion-prose h3 {
        margin-top: 1.25rem;
        margin-bottom: 0.5rem;
        font-size: 1.25rem;
        font-weight: 600;
    }

    .notion-prose ul:not([data-type='taskList']),
    .notion-prose ol {
        padding-left: 1.5rem;
    }

    .notion-prose ul:not([data-type='taskList']) { list-style: disc; }
    .notion-prose ol { list-style: decimal; }

    .notion-prose ul[data-type='taskList'] {
        padding: 0;
        list-style: none;
    }

    .notion-prose ul[data-type='taskList'] li {
        display: flex;
        align-items: flex-start;
        gap: 0.5rem;
    }

    .notion-prose ul[data-type='taskList'] li > label { margin-top: 0.25rem; }
    .notion-prose ul[data-type='taskList'] li > div { flex: 1; }

    .notion-prose blockquote {
        border-left: 3px solid var(--p-surface-300);
        padding-left: 1rem;
        color: var(--p-surface-500);
    }

    .notion-prose pre {
        overflow-x: auto;
        border-radius: 10px;
        background: #0f172a;
        padding: 1rem 1.25rem;
        color: #e2e8f0;
        font-size: 0.875rem;
        tab-size: 2;
    }

    .notion-prose pre code {
        background: none;
        padding: 0;
        color: inherit;
        font-size: inherit;
    }

    .notion-prose code {
        border-radius: 4px;
        background: var(--p-surface-100);
        padding: 0.15em 0.3em;
        font-size: 0.875em;
    }

    .dark .notion-prose code { background: var(--p-surface-800); }

    .notion-prose hr {
        margin: 1.5rem 0;
        border: 0;
        border-top: 1px solid var(--p-surface-200);
    }

    .notion-prose img {
        max-width: 100%;
        border-radius: 8px;
        margin: 0.5rem 0;
    }

    .notion-prose a {
        color: var(--p-primary-500);
        text-decoration: underline;
        cursor: pointer;
    }

    .notion-prose p.is-editor-empty:first-child::before {
        float: left;
        height: 0;
        color: var(--p-surface-400);
        content: attr(data-placeholder);
        pointer-events: none;
    }

    /* ─── Callout blokları ─── */
    .notion-prose [data-callout] {
        display: flex;
        gap: 12px;
        padding: 14px 16px;
        border-radius: 8px;
        background: #f8fafc;
        border-left: 4px solid #3b82f6;
        margin: 0.75rem 0;
    }

    .dark .notion-prose [data-callout] {
        background: #1e293b;
    }

    .notion-prose [data-callout][data-type="warning"] { border-left-color: #f59e0b; }
    .notion-prose [data-callout][data-type="success"] { border-left-color: #10b981; }
    .notion-prose [data-callout][data-type="danger"] { border-left-color: #ef4444; }

    .notion-callout-emoji {
        flex: 0 0 auto;
        font-size: 1.25rem;
        line-height: 1.5;
        cursor: pointer;
        user-select: none;
    }

    .notion-callout-content {
        flex: 1;
        min-width: 0;
    }

    .notion-callout-content > * + * {
        margin-top: 0.35rem;
    }

    /* ─── Mention etiketi ─── */
    .notion-prose [data-type="mention"] {
        display: inline;
        padding: 0.1em 0.3em;
        border-radius: 4px;
        background: var(--p-primary-50);
        color: var(--p-primary-600);
        font-weight: 500;
    }

    .dark .notion-prose [data-type="mention"] {
        background: rgba(59, 130, 246, 0.15);
        color: var(--p-primary-300);
    }

    /* ─── Youtube ─── */
    .notion-prose [data-youtube-video] {
        margin: 1rem 0;
        border-radius: 8px;
        overflow: hidden;
    }

    .notion-prose [data-youtube-video] iframe {
        max-width: 100%;
    }

    /* ─── Görsel yükleme dialog ─── */
    .notion-image-dialog {
        min-height: 200px;
    }

    .notion-image-dialog .p-fileupload {
        border: 2px dashed var(--p-surface-300);
        border-radius: 12px;
        background: var(--p-surface-50);
        transition: all 0.15s ease;
    }

    .dark .notion-image-dialog .p-fileupload {
        border-color: var(--p-surface-600);
        background: var(--p-surface-800);
    }

    .notion-image-dialog .p-fileupload:hover {
        border-color: var(--p-primary-400);
        background: var(--p-primary-50);
    }

    .dark .notion-image-dialog .p-fileupload:hover {
        background: rgba(59, 130, 246, 0.08);
    }

    .notion-upload-placeholder {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 40px 20px;
        text-align: center;
        color: var(--p-surface-500);
        cursor: pointer;
    }

    .notion-upload-placeholder i {
        font-size: 36px;
        color: var(--p-surface-400);
    }

    .notion-upload-placeholder p {
        margin: 0;
        font-size: 14px;
        font-weight: 500;
    }

    .notion-upload-loading {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 16px;
        color: var(--p-primary-500);
        font-size: 14px;
        font-weight: 500;
    }
</style>
