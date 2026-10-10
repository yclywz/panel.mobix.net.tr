<script setup>
    import {ref, watch, computed, onBeforeUnmount, nextTick} from 'vue';

    const CATEGORY_LABELS = {
        style: 'Style',
        list: 'List',
        media: 'Media',
        advanced: 'Advanced',
    };

    const props = defineProps({
        items: {type: Array, default: () => []},
        command: {type: Function, required: true},
        editor: {type: Object, required: true},
        range: {type: Object, default: null},
        query: {type: String, default: ''},
    });

    defineOptions({inheritAttrs: false});

    const selectedIndex = ref(0);
    const listRef = ref(null);

    const flatItems = computed(() => props.items);

    const groupedItems = computed(() => {
        const groups = {};
        for (const item of flatItems.value) {
            const cat = item.category || 'style';
            if (!groups[cat]) groups[cat] = [];
            groups[cat].push(item);
        }
        return Object.entries(groups).map(([id, items]) => ({
            id,
            label: CATEGORY_LABELS[id] || id,
            items,
        }));
    });

    const flatIndexToItem = computed(() => {
        const arr = [];
        for (const group of groupedItems.value) {
            for (const item of group.items) {
                arr.push(item);
            }
        }
        return arr;
    });

    watch(
        () => props.items,
        () => {
            selectedIndex.value = 0;
        }
    );

    const selectItem = (index) => {
        const item = flatIndexToItem.value[index];
        if (item) props.command(item);
    };

    const scrollIntoView = () => {
        nextTick(() => {
            const list = listRef.value;
            if (!list) return;
            const el = list.querySelector(`[data-flat-index="${selectedIndex.value}"]`);
            if (el && el.scrollIntoView) el.scrollIntoView({block: 'nearest'});
        });
    };

    const onKeyDown = (event) => {
        if (flatIndexToItem.value.length === 0) return false;
        if (event.key === 'ArrowUp') {
            selectedIndex.value = (selectedIndex.value - 1 + flatIndexToItem.value.length) % flatIndexToItem.value.length;
            scrollIntoView();
            return true;
        }
        if (event.key === 'ArrowDown') {
            selectedIndex.value = (selectedIndex.value + 1) % flatIndexToItem.value.length;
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
    <div class="slash-menu" @mousedown.prevent>
        <div class="slash-filter">
            <span class="slash-filter-icon">/</span>
            <span class="slash-filter-text">{{ query ? query : 'Filter...' }}</span>
        </div>
        <div v-if="flatIndexToItem.length === 0" class="slash-empty">"{{ query }}" için eşleşme bulunamadı</div>
        <div v-else ref="listRef" class="slash-list">
            <div v-for="group in groupedItems" :key="group.id" class="slash-group">
                <div class="slash-group-label">{{ group.label }}</div>
                <button
                    v-for="(item, idx) in group.items"
                    :key="item.title"
                    type="button"
                    class="slash-item"
                    :data-flat-index="flatIndexToItem.findIndex((i) => i === item)"
                    :class="{'is-selected': flatIndexToItem.findIndex((i) => i === item) === selectedIndex}"
                    @click="selectItem(flatIndexToItem.findIndex((i) => i === item))"
                    @mouseenter="selectedIndex = flatIndexToItem.findIndex((i) => i === item)"
                >
                    <span class="slash-icon">
                        <i :class="item.icon"></i>
                    </span>
                    <span class="slash-text">
                        <span class="slash-title">{{ item.title }}</span>
                        <span class="slash-desc">{{ item.desc }}</span>
                    </span>
                    <span v-if="item.a && item.a[0]" class="slash-alias">{{ item.a[0] }}</span>
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped>
    .slash-menu {
        width: 300px;
        max-height: 400px;
        display: flex;
        flex-direction: column;
        background: var(--n-menu-bg);
        border: 1px solid var(--n-border);
        border-radius: 12px;
        box-shadow: 0 10px 30px -10px rgba(15, 23, 42, 0.3);
        overflow: hidden;
        font-family: inherit;
        z-index: 1000;
    }

    .slash-filter {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 10px 12px;
        font-size: 13px;
        color: var(--n-text-muted);
        border-bottom: 1px solid var(--n-border);
    }

    .slash-filter-icon {
        font-weight: 600;
        color: var(--n-text-muted);
    }

    .slash-filter-text {
        color: var(--n-text);
    }

    .slash-list {
        overflow-y: auto;
        padding: 6px;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .slash-empty {
        padding: 18px 12px;
        font-size: 13px;
        color: var(--n-text-muted);
        text-align: center;
    }

    .slash-group-label {
        padding: 4px 8px;
        font-size: 11px;
        font-weight: 600;
        color: var(--n-text-muted);
    }

    .slash-item {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 7px 8px;
        border: none;
        background: transparent;
        border-radius: 8px;
        cursor: pointer;
        text-align: left;
        transition: background 0.08s ease;
    }

    .slash-item.is-selected {
        background: var(--n-hover);
    }

    .slash-item.is-selected .slash-icon {
        color: var(--n-accent-blue);
    }

    .slash-icon {
        flex: 0 0 32px;
        height: 32px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 6px;
        background: var(--n-icon-bg);
        color: var(--n-text);
        font-size: 13px;
    }

    .slash-text {
        display: flex;
        flex-direction: column;
        min-width: 0;
        flex: 1 1 auto;
    }

    .slash-title {
        font-size: 13px;
        font-weight: 600;
        color: var(--n-text);
        line-height: 1.3;
    }

    .slash-desc {
        font-size: 11px;
        color: var(--n-text-muted);
        line-height: 1.3;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .slash-alias {
        flex: 0 0 auto;
        font-size: 11px;
        color: var(--n-text-muted);
        background: var(--n-alias-bg);
        padding: 1px 6px;
        border-radius: 4px;
        font-family: ui-monospace, monospace;
    }
</style>