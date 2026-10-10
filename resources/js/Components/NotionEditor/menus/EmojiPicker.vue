<script setup>
    import {ref, computed} from 'vue';

    defineProps({
        editor: {type: Object, required: true},
    });

    defineOptions({inheritAttrs: false});

    const search = ref('');

    const popularEmojis = [
        '😀', '😄', '😁', '😊', '😍', '🤩', '😎', '🤔', '😴', '😭',
        '😡', '👍', '👎', '👏', '🙏', '💪', '🔥', '✨', '🎉', '❤️',
        '✅', '❌', '⚠️', '💡', '📌', '📍', '🔗', '💻', '🚀', '⭐',
        '☀️', '🌙', '🌈', '☕', '🍕', '⚽', '🎯', '🎨', '📚', '🏆',
    ];

    const filteredEmojis = computed(() => {
        const q = search.value.toLowerCase().trim();
        if (!q) return popularEmojis;
        return popularEmojis.filter((e) => e.includes(q));
    });

    const insertEmoji = (editor, emoji) => {
        editor.chain().focus().insertContent(emoji).run();
    };
</script>

<template>
    <div class="emoji-picker" @mousedown.prevent>
        <input v-model="search" type="text" class="emoji-search" placeholder="Emoji ara...">
        <div class="emoji-grid">
            <button
                v-for="emoji in filteredEmojis"
                :key="emoji"
                type="button"
                class="emoji-item"
                @click="insertEmoji(editor, emoji)"
            >{{ emoji }}</button>
        </div>
    </div>
</template>

<style scoped>
    .emoji-picker {
        min-width: 240px;
        max-height: 280px;
        padding: 8px;
        background: var(--n-menu-bg);
        border: 1px solid var(--n-border);
        border-radius: 10px;
        box-shadow: 0 8px 24px -6px rgba(15, 23, 42, 0.3);
        display: flex;
        flex-direction: column;
    }

    .emoji-search {
        width: 100%;
        padding: 6px 8px;
        border: 1px solid var(--n-border);
        border-radius: 6px;
        font-size: 13px;
        margin-bottom: 8px;
        outline: none;
        background: var(--n-menu-bg);
        color: var(--n-text);
    }

    .emoji-grid {
        display: grid;
        grid-template-columns: repeat(8, 1fr);
        gap: 2px;
        max-height: 220px;
        overflow-y: auto;
    }

    .emoji-item {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border: none;
        background: transparent;
        border-radius: 5px;
        cursor: pointer;
        font-size: 18px;
        padding: 0;
    }

    .emoji-item:hover {
        background: var(--n-hover);
    }
</style>