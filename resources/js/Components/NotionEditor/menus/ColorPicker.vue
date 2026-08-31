<script setup>
    defineProps({
        editor: {type: Object, required: true},
    });

    defineOptions({inheritAttrs: false});

    const textColors = [
        '#0f172a', '#475569', '#94a3b8', '#dc2626', '#f97316', '#f59e0b',
        '#16a34a', '#10b981', '#06b6d4', '#2563eb', '#4f46e5', '#7c3aed',
        '#ec4899', '#be185d',
    ];

    const highlightColors = [
        '#fef08a', '#fde68a', '#fbcfe8', '#ddd6fe', '#bbf7d0', '#bfdbfe',
        '#fed7aa', '#fecaca', '#e0e7ff',
    ];

    const setColor = (editor, color) => {
        editor.chain().focus().setColor(color).run();
    };

    const unsetColor = (editor) => {
        editor.chain().focus().unsetColor().run();
    };

    const setHighlight = (editor, color) => {
        editor.chain().focus().toggleHighlight({color}).run();
    };

    const unsetHighlight = (editor) => {
        editor.chain().focus().unsetHighlight().run();
    };
</script>

<template>
    <div class="color-picker" @mousedown.prevent>
        <div class="color-section">
            <div class="color-label">Color</div>
            <div class="color-grid">
                <button
                    v-for="c in textColors"
                    :key="c"
                    type="button"
                    class="color-swatch"
                    :style="{background: c}"
                    :title="c"
                    @click="setColor(editor, c)"
                ></button>
            </div>
            <button type="button" class="color-clear" @click="unsetColor(editor)">Default</button>
        </div>
        <div class="color-section">
            <div class="color-label">Highlight</div>
            <div class="color-grid">
                <button
                    v-for="c in highlightColors"
                    :key="c"
                    type="button"
                    class="color-swatch"
                    :style="{background: c}"
                    :title="c"
                    @click="setHighlight(editor, c)"
                ></button>
            </div>
            <button type="button" class="color-clear" @click="unsetHighlight(editor)">No highlight</button>
        </div>
    </div>
</template>

<style scoped>
    .color-picker {
        min-width: 220px;
        padding: 10px;
        background: var(--n-menu-bg);
        border: 1px solid var(--n-border);
        border-radius: 10px;
        box-shadow: 0 8px 24px -6px rgba(15, 23, 42, 0.3);
    }

    .color-section {
        margin-bottom: 10px;
    }

    .color-section:last-child {
        margin-bottom: 0;
    }

    .color-label {
        font-size: 11px;
        font-weight: 600;
        color: var(--n-text-muted);
        margin-bottom: 6px;
    }

    .color-grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 4px;
    }

    .color-swatch {
        width: 22px;
        height: 22px;
        border: 1px solid var(--n-border);
        border-radius: 5px;
        cursor: pointer;
        padding: 0;
        transition: transform 0.1s ease;
    }

    .color-swatch:hover {
        transform: scale(1.15);
    }

    .color-clear {
        margin-top: 6px;
        width: 100%;
        padding: 4px;
        border: 1px solid var(--n-border);
        border-radius: 6px;
        background: transparent;
        color: var(--n-text-muted);
        font-size: 12px;
        cursor: pointer;
    }

    .color-clear:hover {
        background: var(--n-hover);
    }
</style>