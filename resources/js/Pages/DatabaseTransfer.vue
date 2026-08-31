<script setup>
import AdminLayout from '../Pages/AdminLayout.vue';
import { Head } from '@inertiajs/vue3';
import { ref, onMounted } from 'vue';
import axios from 'axios';

import Card from 'primevue/card';
import Dropdown from 'primevue/dropdown';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import ProgressBar from 'primevue/progressbar';
import Button from 'primevue/button';
import Message from 'primevue/message';

defineOptions({ layout: AdminLayout });

const databases = ref([]);
const selectedDatabase = ref(null);
const tables = ref([]);
const selectedTables = ref([]);
const loading = ref(false);
const error = ref(null);
const success = ref(null);

const transferProgress = ref(0);
const transferStatus = ref('');
const isTransferring = ref(false);

const fetchDatabases = async () => {
    loading.value = true;
    error.value = null;
    try {
        const response = await axios.post('/db-transfer/databases');
        databases.value = response.data.databases.map(db => ({ name: db, code: db }));
    } catch (err) {
        error.value = err.response?.data?.error || 'Veritabanları yüklenirken hata oluştu.';
    } finally {
        loading.value = false;
    }
};

const fetchTables = async () => {
    if (!selectedDatabase.value) return;

    loading.value = true;
    error.value = null;
    tables.value = [];
    selectedTables.value = [];

    try {
        const response = await axios.post('/db-transfer/tables', {
            database: selectedDatabase.value.code
        });
        tables.value = response.data.tables;
    } catch (err) {
        error.value = err.response?.data?.error || 'Tablolar yüklenirken hata oluştu.';
    } finally {
        loading.value = false;
    }
};

const startTransfer = async () => {
    if (selectedTables.value.length === 0) {
        error.value = 'Lütfen aktarılacak tabloları seçin.';
        return;
    }

    isTransferring.value = true;
    error.value = null;
    success.value = null;
    transferProgress.value = 0;

    const totalTables = selectedTables.value.length;
    let completed = 0;

    for (const table of selectedTables.value) {
        transferStatus.value = `${table.name} aktarılıyor...`;

        try {
            await axios.post('/db-transfer/transfer', {
                database: selectedDatabase.value.code,
                table: table.name
            });
            completed++;
            transferProgress.value = Math.round((completed / totalTables) * 100);
        } catch (err) {
            error.value = `Hata (${table.name}): ` + (err.response?.data?.error || err.message);
            isTransferring.value = false;
            return;
        }
    }

    transferStatus.value = 'Aktarım tamamlandı!';
    success.value = `${completed} adet tablo başarıyla PostgreSQL'e aktarıldı.`;
    isTransferring.value = false;
};

onMounted(() => {
    fetchDatabases();
});
</script>

<template>
    <Head title="Veritabanı Aktarımı" />

    <div class="p-6 bg-slate-50/50 min-h-full">
        <div class="max-w-6xl mx-auto">

            <div class="flex items-center justify-between mb-8">
                <div>
                    <h1 class="text-2xl font-bold text-slate-800 tracking-tight">Veritabanı Aktarımı</h1>
                    <p class="text-sm text-slate-500 mt-1">MySQL'den PostgreSQL'e tablo ve veri kopyalama aracı.</p>
                </div>
                <div class="flex items-center space-x-3 bg-white px-4 py-2 rounded-xl shadow-sm border border-slate-100">
                    <div class="flex items-center">
                        <i class="pi pi-database text-blue-500 mr-2"></i>
                        <span class="text-sm font-semibold text-slate-700">MySQL</span>
                    </div>
                    <i class="pi pi-arrow-right text-slate-400 text-xs"></i>
                    <div class="flex items-center">
                        <i class="pi pi-database text-indigo-500 mr-2"></i>
                        <span class="text-sm font-semibold text-slate-700">PostgreSQL</span>
                    </div>
                </div>
            </div>

            <Message v-if="error" severity="error" :closable="true" @close="error = null" class="mb-6 shadow-sm">{{ error }}</Message>
            <Message v-if="success" severity="success" :closable="true" @close="success = null" class="mb-6 shadow-sm">{{ success }}</Message>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <!-- Sol Panel: Veritabanı Seçimi -->
                <div class="lg:col-span-1">
                    <Card class="shadow-sm border-0 bg-white/80 backdrop-blur-md rounded-2xl overflow-hidden">
                        <template #title>
                            <div class="flex items-center text-lg font-bold text-slate-700">
                                <i class="pi pi-server mr-3 text-indigo-500"></i>
                                Kaynak Seçimi
                            </div>
                        </template>
                        <template #content>
                            <div class="flex flex-col space-y-4">
                                <div>
                                    <label class="block text-xs font-semibold text-slate-500 mb-2 uppercase tracking-wider">Veritabanı (MySQL)</label>
                                    <Dropdown
                                        v-model="selectedDatabase"
                                        :options="databases"
                                        optionLabel="name"
                                        placeholder="Veritabanı Seçin"
                                        class="w-full"
                                        :loading="loading && databases.length === 0"
                                        @change="fetchTables"
                                    />
                                </div>
                                <div v-if="selectedDatabase" class="p-4 bg-indigo-50/50 rounded-xl border border-indigo-100">
                                    <div class="flex items-center justify-between text-sm">
                                        <span class="text-indigo-600/70 font-medium">Seçili:</span>
                                        <span class="font-bold text-indigo-700">{{ selectedDatabase.name }}</span>
                                    </div>
                                    <div class="flex items-center justify-between text-sm mt-2">
                                        <span class="text-indigo-600/70 font-medium">Toplam Tablo:</span>
                                        <span class="font-bold text-indigo-700">{{ tables.length }}</span>
                                    </div>
                                </div>
                            </div>
                        </template>
                    </Card>
                </div>

                <!-- Sağ Panel: Tablolar ve Aktarım -->
                <div class="lg:col-span-2">
                    <Card class="shadow-sm border-0 bg-white/80 backdrop-blur-md rounded-2xl overflow-hidden h-full flex flex-col">
                        <template #title>
                            <div class="flex items-center justify-between">
                                <div class="flex items-center text-lg font-bold text-slate-700">
                                    <i class="pi pi-table mr-3 text-blue-500"></i>
                                    Tablo Aktarımı
                                </div>
                                <Button
                                    v-if="selectedTables.length > 0"
                                    label="Seçilileri Aktar"
                                    icon="pi pi-cloud-upload"
                                    class="p-button-sm p-button-primary bg-indigo-600 hover:bg-indigo-700 border-none shadow-md shadow-indigo-200"
                                    :loading="isTransferring"
                                    @click="startTransfer"
                                />
                            </div>
                        </template>
                        <template #content>
                            <div v-if="!selectedDatabase" class="flex flex-col items-center justify-center py-16 text-slate-400">
                                <i class="pi pi-database text-6xl mb-4 text-slate-200"></i>
                                <p>Lütfen sol taraftan bir veritabanı seçin.</p>
                            </div>

                            <div v-else class="flex flex-col space-y-4">
                                <div v-if="isTransferring" class="bg-slate-50 p-6 rounded-xl border border-slate-100 shadow-inner">
                                    <div class="flex justify-between text-sm mb-2 font-semibold">
                                        <span class="text-indigo-600">{{ transferStatus }}</span>
                                        <span class="text-slate-600">{{ transferProgress }}%</span>
                                    </div>
                                    <ProgressBar :value="transferProgress" :showValue="false" class="h-3 rounded-full"></ProgressBar>
                                </div>

                                <DataTable
                                    v-model:selection="selectedTables"
                                    :value="tables"
                                    dataKey="name"
                                    :paginator="true"
                                    :rows="10"
                                    :loading="loading"
                                    class="p-datatable-sm rounded-xl overflow-hidden border border-slate-100"
                                    responsiveLayout="scroll"
                                    stripRows
                                >
                                    <Column selectionMode="multiple" headerStyle="width: 3rem"></Column>
                                    <Column field="name" header="Tablo Adı" :sortable="true">
                                        <template #body="slotProps">
                                            <span class="font-medium text-slate-700"><i class="pi pi-table text-slate-400 mr-2 text-xs"></i>{{ slotProps.data.name }}</span>
                                        </template>
                                    </Column>
                                </DataTable>
                            </div>
                        </template>
                    </Card>
                </div>
            </div>

        </div>
    </div>
</template>

<style scoped>
/* PrimeVue özel özelleştirmeleri (Tailwind ile uyuşması için) */
:deep(.p-card-body) {
    padding: 1.5rem;
}
:deep(.p-datatable-header) {
    background-color: transparent;
    border: none;
    padding-bottom: 1rem;
}
:deep(.p-datatable .p-datatable-thead > tr > th) {
    background-color: #f8fafc;
    color: #475569;
    font-weight: 600;
    text-transform: uppercase;
    font-size: 0.75rem;
    letter-spacing: 0.05em;
    padding: 1rem;
}
:deep(.p-datatable .p-datatable-tbody > tr) {
    transition: background-color 0.2s;
}
:deep(.p-datatable .p-datatable-tbody > tr:hover) {
    background-color: #f1f5f9;
}
:deep(.p-dropdown) {
    border-radius: 0.75rem;
    border-color: #e2e8f0;
}
:deep(.p-dropdown:hover) {
    border-color: #cbd5e1;
}
:deep(.p-dropdown:not(.p-disabled).p-focus) {
    border-color: #6366f1;
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2);
}
</style>
