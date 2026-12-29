<script setup lang="ts">
import {onBeforeUnmount, watch} from 'vue';
import {EditorContent, useEditor} from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';

const props = withDefaults(
  defineProps<{
    modelValue: string;
    placeholder?: string;
    minHeight?: string;
  }>(),
  {
    placeholder: 'Sorunu, düzeltmeyi veya geliştirme detayını yazın… (Ctrl+Enter)',
    minHeight: '88px',
  },
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'submit'): void;
}>();

const editor = useEditor({
  content: props.modelValue || '',
  extensions: [
    StarterKit.configure({
      heading: false,
      horizontalRule: false,
    }),
    Underline,
    Placeholder.configure({
      placeholder: props.placeholder,
    }),
  ],
  editorProps: {
    attributes: {
      class: 'dev-note-prose focus:outline-none px-3 py-2 text-xs leading-5 text-slate-800',
    },
    handleKeyDown: (_view, event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        emit('submit');
        return true;
      }
      return false;
    },
  },
  onUpdate: ({editor: instance}) => {
    emit('update:modelValue', instance.isEmpty ? '' : instance.getHTML());
  },
});

watch(
  () => props.modelValue,
  (nextValue) => {
    const instance = editor.value;
    if (!instance) return;
    const normalizedNext = nextValue || '';
    const currentHtml = instance.isEmpty ? '' : instance.getHTML();
    if (normalizedNext !== currentHtml) {
      instance.commands.setContent(normalizedNext, {emitUpdate: false});
    }
  },
);

const focus = () => {
  editor.value?.chain().focus().run();
};

const onSurfaceClick = (event: MouseEvent) => {
  const instance = editor.value;
  if (!instance) return;
  const target = event.target as HTMLElement | null;
  if (!target?.closest('.ProseMirror')) {
    instance.chain().focus('end').run();
  }
};

const getTextLength = () => {
  return editor.value?.getText().trim().length ?? 0;
};

defineExpose({focus, getTextLength});

onBeforeUnmount(() => {
  editor.value?.destroy();
});

const toolBtnClass = (active: boolean) =>
  active
    ? 'bg-violet-100 text-violet-700 ring-1 ring-violet-200'
    : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800';
</script>

<template>
  <div class="overflow-hidden rounded-lg border border-slate-200 bg-slate-50/70 transition focus-within:border-violet-400 focus-within:bg-white">
    <!-- Compact Toolbar -->
    <div v-if="editor" class="flex flex-wrap items-center gap-0.5 border-b border-slate-200/80 bg-slate-100/80 px-1.5 py-1">
      <button
        type="button"
        class="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[11px] font-bold transition"
        :class="toolBtnClass(editor.isActive('bold'))"
        title="Kalın (Ctrl+B)"
        @mousedown.prevent="editor.chain().focus().toggleBold().run()"
      >
        B
      </button>
      <button
        type="button"
        class="flex h-6 w-6 cursor-pointer items-center justify-center rounded font-serif text-[12px] italic transition"
        :class="toolBtnClass(editor.isActive('italic'))"
        title="İtalik (Ctrl+I)"
        @mousedown.prevent="editor.chain().focus().toggleItalic().run()"
      >
        I
      </button>
      <button
        type="button"
        class="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[11px] underline transition"
        :class="toolBtnClass(editor.isActive('underline'))"
        title="Altı çizili (Ctrl+U)"
        @mousedown.prevent="editor.chain().focus().toggleUnderline().run()"
      >
        U
      </button>
      <button
        type="button"
        class="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[11px] line-through transition"
        :class="toolBtnClass(editor.isActive('strike'))"
        title="Üstü çizili"
        @mousedown.prevent="editor.chain().focus().toggleStrike().run()"
      >
        S
      </button>

      <span class="mx-1 h-3.5 w-px bg-slate-300/80" />

      <button
        type="button"
        class="flex h-6 w-6 cursor-pointer items-center justify-center rounded transition"
        :class="toolBtnClass(editor.isActive('bulletList'))"
        title="Madde işareti listesi"
        @mousedown.prevent="editor.chain().focus().toggleBulletList().run()"
      >
        <i class="pi pi-list text-[11px]" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[10px] font-bold transition"
        :class="toolBtnClass(editor.isActive('orderedList'))"
        title="Numaralı liste"
        @mousedown.prevent="editor.chain().focus().toggleOrderedList().run()"
      >
        1.
      </button>
      <button
        type="button"
        class="flex h-6 w-6 cursor-pointer items-center justify-center rounded transition"
        :class="toolBtnClass(editor.isActive('blockquote'))"
        title="Alıntı"
        @mousedown.prevent="editor.chain().focus().toggleBlockquote().run()"
      >
        <i class="fa-light fa-quote-right text-[10px]" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="flex h-6 w-6 cursor-pointer items-center justify-center rounded transition"
        :class="toolBtnClass(editor.isActive('code'))"
        title="Satır içi kod"
        @mousedown.prevent="editor.chain().focus().toggleCode().run()"
      >
        <i class="pi pi-code text-[10px]" aria-hidden="true" />
      </button>

      <span class="mx-1 h-3.5 w-px bg-slate-300/80" />

      <button
        type="button"
        class="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800"
        title="Alt satıra geç (Shift+Enter)"
        @mousedown.prevent="editor.chain().focus().setHardBreak().run()"
      >
        <i class="pi pi-arrow-down-left text-[10px]" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800"
        title="Biçimlendirmeyi temizle"
        @mousedown.prevent="editor.chain().focus().unsetAllMarks().clearNodes().run()"
      >
        <i class="pi pi-eraser text-[10px]" aria-hidden="true" />
      </button>
    </div>

    <!-- Editor Surface -->
    <EditorContent
      :editor="editor"
      :style="{'--editor-min-height': minHeight}"
      class="max-h-52 cursor-text overflow-y-auto"
      @click="onSurfaceClick"
    />
  </div>
</template>

<style scoped>
:deep(.dev-note-prose) {
  min-height: var(--editor-min-height, 88px);
}

:deep(.tiptap p.is-editor-empty:first-child::before) {
  color: #94a3b8;
  content: attr(data-placeholder);
  float: left;
  height: 0;
  pointer-events: none;
}

:deep(.dev-note-prose p) {
  margin: 0.2rem 0;
}
:deep(.dev-note-prose p:first-child) {
  margin-top: 0;
}
:deep(.dev-note-prose p:last-child) {
  margin-bottom: 0;
}
:deep(.dev-note-prose ul) {
  list-style-type: disc;
  padding-left: 1.25rem;
  margin: 0.35rem 0;
}
:deep(.dev-note-prose ol) {
  list-style-type: decimal;
  padding-left: 1.25rem;
  margin: 0.35rem 0;
}
:deep(.dev-note-prose blockquote) {
  border-left: 2px solid #cbd5e1;
  padding-left: 0.65rem;
  color: #475569;
  margin: 0.35rem 0;
}
:deep(.dev-note-prose code) {
  background: #f1f5f9;
  border-radius: 0.25rem;
  padding: 0.05rem 0.3rem;
  font-size: 0.72rem;
  color: #7c3aed;
}
:deep(.dev-note-prose strong) {
  font-weight: 700;
  color: #0f172a;
}
</style>
