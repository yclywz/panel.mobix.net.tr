<script setup>
    import {ref, watch, nextTick, onBeforeUnmount} from 'vue';

    const props = defineProps({
        items: {type: Array, default: () => []},
        command: {type: Function, required: true},
    });

    defineOptions({inheritAttrs: false});

    const selectedIndex = ref(0);
    const listRef = ref(null);

    watch(
        () => props.items,
        () => {
            selectedIndex.value = 0;
        }
    );

    const selectItem = (index) => {
        const item = props.items[index];
        if (item) props.command(item);
    };

    const scrollIntoView = () => {
        nextTick(() => {
            const list = listRef.value;
            if (!list) return;
            const el = list.querySelector(`[data-mention-index="${selectedIndex.value}"]`);
            if (el && el.scrollIntoView) el.scrollIntoView({block: 'nearest'});
        });
    };

    const onKeyDown = (event) => {
        if (props.items.length === 0) return false;
        if (event.key === 'ArrowUp') {
            selectedIndex.value = (selectedIndex.value - 1 + props.items.length) % props.items.length;
            scrollIntoView();
            return true;
        }
        if (event.key === 'ArrowDown') {
            selectedIndex.value = (selectedIndex.value + 1) % props.items.length;
            scrollIntoView();
            return true;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
            selectItem(selectedIndex.value);
            return true;
        }
        return false;
    };

    defineExpose({onKeyDown});

    onBeforeUnmount(() => {
        selectedIndex.value = 0;
    });
</script>

<template>
    <div class="mention-menu" @mousedown.prevent>
        <div v-if="items.length === 0" class="mention-empty">Sonuç yok</div>
        <div v-else ref="listRef" class="mention-list">
            <button
                v-for="(item, index) in items"
                :key="item.id"
                type="button"
                class="mention-item"
                :data-mention-index="index"
                :class="{'is-selected': index === selectedIndex}"
                @click="selectItem(index)"
                @mouseenter="selectedIndex = index"
            >
                <span class="mention-avatar">{{ (item.label || item.id || '?').charAt(0).toUpperCase() }}</span>
                <span class="mention-label">{{ item.label || item.id }}</span>
            </button>
        </div>
    </div>
</template>

<style scoped>
    .mention-menu {
        width: 220px;
        max-height: 280px;
        overflow: hidden;
        background: var(--n-menu-bg);
        border: 1px solid var(--n-border);
        border-radius: 10px;
        box-shadow: 0 8px 24px -6px rgba(15, 23, 42, 0.3);
        z-index: 1000;
    }

    .mention-empty {
        padding: 14px;
        font-size: 13px;
        color: var(--n-text-muted);
        text-align: center;
    }

    .mention-list {
        padding: 6px;
        display: flex;
        flex-direction: column;
        gap: 2px;
        max-height: 270px;
        overflow-y: auto;
    }

    .mention-item {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 6px 8px;
        border: none;
        background: transparent;
        border-radius: 6px;
        cursor: pointer;
        text-align: left;
    }

    .mention-item.is-selected {
        background: var(--n-hover);
    }

    .mention-avatar {
        flex: 0 0 28px;
        height: 28px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 50%;
        background: var(--n-mention-avatar-bg);
        color: var(--n-mention-avatar-text);
        font-size: 12px;
        font-weight: 600;
    }

    .mention-label {
        font-size: 13px;
        color: var(--n-text);
    }
</style>