<script setup>
import { computed, ref } from 'vue';
import { usePage } from '@inertiajs/vue3';
import axios from 'axios';
import AutoComplete from 'primevue/autocomplete';
import Button from 'primevue/button';
import Card from 'primevue/card';
import Message from 'primevue/message';
import Tag from 'primevue/tag';
import Toast from 'primevue/toast';
import { useToast } from 'primevue/usetoast';
import AdminLayout from '../AdminLayout.vue';

defineOptions({ layout: AdminLayout });

const props = defineProps({
    templateSummary: {
        type: Object,
        default: () => ({ meta: {}, counts: {} }),
    },
});

const page = usePage();
const toast = useToast();

const selectedService = ref(null);
const suggestions = ref([]);
const searching = ref(false);
const submitting = ref(false);
const resultMessage = ref(null);
const errorMessage = ref(null);

const permissionKey = computed(() =>
    page.props.auth?.catalog?.find(item => item.route === '/settings/builder')?.key || 'settings.olusturucu'
);
const actions = computed(() => page.props.auth?.permissions?.[permissionKey.value] || {});
const canCreate = computed(() => actions.value.create === true);

const selectedItem = computed(() => {
    if (!selectedService.value || typeof selectedService.value !== 'object') {
        return null;
    }
    return selectedService.value;
});

const canSubmit = computed(() =>
    canCreate.value
    && selectedItem.value !== null
    && !selectedItem.value.already_built
    && selectedItem.value.seller_config_id !== null
    && !submitting.value
);

async function searchDomains(event) {
    searching.value = true;
    try {
        const { data } = await axios.post('/settings/builder/search-domain', {
            query: event.query || '',
        });
        suggestions.value = Array.isArray(data?.items) ? data.items : [];
    } catch (error) {
        suggestions.value = [];
        const message = error?.response?.data?.message || 'Domain araması sırasında bir hata oluştu.';
        toast.add({ severity: 'error', summary: 'Hata', detail: message, life: 4000 });
    } finally {
        searching.value = false;
    }
}

async function runBuilder() {
    if (!selectedItem.value) return;

    submitting.value = true;
    resultMessage.value = null;
    errorMessage.value = null;

    try {
        const { data } = await axios.post('/settings/builder/run', {
            id: selectedItem.value.id,
        });

        resultMessage.value = data;
        selectedService.value = {
            ...selectedItem.value,
            already_built: true,
        };

        toast.add({
            severity: 'success',
            summary: 'Başarılı',
            detail: data?.message || 'Kayıtlar oluşturuldu.',
            life: 5000,
        });
    } catch (error) {
        const message =
            error?.response?.data?.message
            || error?.response?.data?.errors?.id?.[0]
            || 'Oluşturma işlemi sırasında bir hata oluştu.';
        errorMessage.value = message;
        toast.add({ severity: 'error', summary: 'Hata', detail: message, life: 5000 });
    } finally {
        submitting.value = false;
    }
}
</script>

<template>
    <div class="p-4 md:p-6 space-y-6 max-w-4xl">
        <Toast />

        <div class="flex flex-col gap-1">
            <h1 class="text-2xl font-semibold text-surface-900 dark:text-surface-0">Oluşturucu</h1>
            <p class="text-sm text-surface-600 dark:text-surface-400">
                <code>mx_service</code> üzerinden domain seçerek sabit şablondan varsayılan tema ve menü kayıtlarını oluşturun.
            </p>
        </div>

        <Card>
            <template #title>Domain Seçimi</template>
            <template #content>
                <div class="space-y-4">
                    <div class="flex flex-col gap-2">
                        <label for="domain-search" class="text-sm font-medium text-surface-700 dark:text-surface-200">
                            Domain Ara (<code>mx_service.domain</code>)
                        </label>
                        <div class="flex flex-col sm:flex-row gap-3">
                            <AutoComplete
                                input-id="domain-search"
                                v-model="selectedService"
                                :suggestions="suggestions"
                                option-label="domain"
                                placeholder="Domain yazın (örn: mobix.net.tr)..."
                                :loading="searching"
                                :dropdown="true"
                                :force-selection="true"
                                class="flex-1"
                                input-class="w-full"
                                @complete="searchDomains"
                            >
                                <template #option="slotProps">
                                    <div class="flex items-center justify-between gap-3 w-full">
                                        <div class="flex flex-col">
                                            <span class="font-medium">{{ slotProps.option.domain }}</span>
                                            <span class="text-xs text-surface-500">
                                                mx_service.id: {{ slotProps.option.id }}
                                                <template v-if="slotProps.option.seller_config_id">
                                                    · seller_config.id: {{ slotProps.option.seller_config_id }}
                                                </template>
                                            </span>
                                        </div>
                                        <Tag
                                            v-if="slotProps.option.already_built"
                                            value="Kurulu"
                                            severity="warn"
                                        />
                                        <Tag
                                            v-else-if="!slotProps.option.seller_config_id"
                                            value="Config Yok"
                                            severity="danger"
                                        />
                                        <Tag
                                            v-else
                                            value="Hazır"
                                            severity="success"
                                        />
                                    </div>
                                </template>
                            </AutoComplete>

                            <Button
                                label="Oluştur"
                                icon="pi pi-play"
                                :loading="submitting"
                                :disabled="!canSubmit"
                                @click="runBuilder"
                            />
                        </div>
                    </div>

                    <div v-if="selectedItem" class="rounded-lg border border-surface-200 dark:border-surface-700 p-4 space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="font-medium text-surface-900 dark:text-surface-0">
                                {{ selectedItem.domain }}
                            </div>
                            <Tag
                                v-if="selectedItem.already_built"
                                value="Zaten Kurulmuş"
                                severity="warn"
                            />
                            <Tag
                                v-else-if="!selectedItem.seller_config_id"
                                value="seller_config Bulunamadı"
                                severity="danger"
                            />
                            <Tag
                                v-else
                                value="Oluşturmaya Hazır"
                                severity="success"
                            />
                        </div>
                        <div class="text-sm text-surface-600 dark:text-surface-400 flex flex-wrap gap-4">
                            <span><strong>mx_service.id (tenant_id):</strong> {{ selectedItem.id }}</span>
                            <span><strong>seller_config.id:</strong> {{ selectedItem.seller_config_id ?? 'Yok' }}</span>
                        </div>
                    </div>

                    <Message v-if="selectedItem?.already_built" severity="warn" :closable="false">
                        Bu tenant için zaten tema/menü kaydı bulunduğundan çift kayıt oluşturulması engellendi.
                    </Message>

                    <Message v-if="selectedItem && !selectedItem.seller_config_id" severity="error" :closable="false">
                        <code>seller_config</code> tablosunda <code>tenant_id = {{ selectedItem.id }}</code> kaydı bulunamadı.
                    </Message>

                    <Message v-if="errorMessage" severity="error" :closable="false">
                        {{ errorMessage }}
                    </Message>

                    <Message v-if="resultMessage?.ok" severity="success" :closable="false">
                        <div class="space-y-1">
                            <div>{{ resultMessage.message }}</div>
                            <div v-if="resultMessage.data?.counts" class="text-xs opacity-90 flex flex-wrap gap-3">
                                <span>seller_theme_settings: {{ resultMessage.data.counts.seller_theme_settings }}</span>
                                <span>seller_menus: {{ resultMessage.data.counts.seller_menus }}</span>
                                <span>seller_menu_items: {{ resultMessage.data.counts.seller_menu_items }}</span>
                                <span>seller_menu_item_translations: {{ resultMessage.data.counts.seller_menu_item_translations }}</span>
                            </div>
                        </div>
                    </Message>
                </div>
            </template>
        </Card>

        <Card>
            <template #title>Sabit Şablon Özeti</template>
            <template #content>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                    <div class="rounded-lg border border-surface-200 dark:border-surface-700 p-3">
                        <div class="text-surface-500 text-xs">seller_theme_settings</div>
                        <div class="text-lg font-semibold mt-1">{{ templateSummary?.counts?.seller_theme_settings ?? 0 }}</div>
                    </div>
                    <div class="rounded-lg border border-surface-200 dark:border-surface-700 p-3">
                        <div class="text-surface-500 text-xs">seller_menus</div>
                        <div class="text-lg font-semibold mt-1">{{ templateSummary?.counts?.seller_menus ?? 0 }}</div>
                    </div>
                    <div class="rounded-lg border border-surface-200 dark:border-surface-700 p-3">
                        <div class="text-surface-500 text-xs">seller_menu_items</div>
                        <div class="text-lg font-semibold mt-1">{{ templateSummary?.counts?.seller_menu_items ?? 0 }}</div>
                    </div>
                    <div class="rounded-lg border border-surface-200 dark:border-surface-700 p-3">
                        <div class="text-surface-500 text-xs">seller_menu_item_translations</div>
                        <div class="text-lg font-semibold mt-1">{{ templateSummary?.counts?.seller_menu_item_translations ?? 0 }}</div>
                    </div>
                </div>
                <p v-if="templateSummary?.meta?.exported_at" class="text-xs text-surface-500 mt-3">
                    Kaynak: <code>tenant_id = {{ templateSummary.meta.source_tenant_id }}</code> · Dışa aktarma: {{ templateSummary.meta.exported_at }} · Dosya: <code>database/data/seller_builder_template.json</code>
                </p>
            </template>
        </Card>
    </div>
</template>
