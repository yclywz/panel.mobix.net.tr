<script setup>
import { ref } from 'vue';
import { useForm, Head } from '@inertiajs/vue3';
import AdminLayout from '../../Pages/AdminLayout.vue';

defineOptions({ layout: AdminLayout });

const props = defineProps({
    tasks: Array
});

// Ekleme formu için Inertia UseForm
const form = useForm({
    title: '',
    description: ''
});

// Düzenleme formu için Inertia UseForm
const editForm = useForm({
    title: '',
    description: '',
    status: false
});

const editingId = ref(null);

// Yeni veri ekleme
const submit = () => {
    form.post('/tasks', {
        onSuccess: () => form.reset(),
        preserveScroll: true
    });
};

// Düzenleme modunu açma
const editTask = (task) => {
    editingId.value = task.id;
    editForm.title = task.title;
    editForm.description = task.description;
    editForm.status = task.status;
};

// Güncelleme işlemi
const updateTask = (id) => {
    editForm.put(`/tasks/${id}`, {
        onSuccess: () => {
            editingId.value = null;
        },
        preserveScroll: true
    });
};

const cancelEdit = () => {
    editingId.value = null;
};

// Silme işlemi
const deleteTask = (id) => {
    if (confirm('Bu görevi silmek istediğinize emin misiniz?')) {
        form.delete(`/tasks/${id}`, {
            preserveScroll: true
        });
    }
};

// Sadece durumu güncelleme (Checkbox)
const toggleStatus = (task) => {
    editForm.title = task.title;
    editForm.description = task.description;
    editForm.status = !task.status;
    editForm.put(`/tasks/${task.id}`, { preserveScroll: true });
};
</script>

<template>
    <Head title="Görevler" />

    <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-8">
        <h3 class="text-2xl font-bold text-gray-800 mb-6">Görev Yönetimi (CRUD Örneği)</h3>

        <!-- Ekleme Formu -->
        <div class="bg-blue-50 p-6 rounded-lg mb-8 border border-blue-100">
            <h4 class="font-semibold text-blue-800 mb-4 flex items-center">
                <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
                Yeni Görev Ekle
            </h4>
            <form @submit.prevent="submit" class="space-y-4">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <input v-model="form.title" type="text" placeholder="Görev Başlığı" class="w-full rounded-md border-gray-300 shadow-sm px-4 py-2 border focus:ring-blue-500 focus:border-blue-500 outline-none transition">
                        <div v-if="form.errors.title" class="text-red-500 text-sm mt-1">{{ form.errors.title }}</div>
                    </div>
                    <div>
                        <input v-model="form.description" type="text" placeholder="Açıklama (İsteğe bağlı)" class="w-full rounded-md border-gray-300 shadow-sm px-4 py-2 border focus:ring-blue-500 focus:border-blue-500 outline-none transition">
                        <div v-if="form.errors.description" class="text-red-500 text-sm mt-1">{{ form.errors.description }}</div>
                    </div>
                </div>
                <button type="submit" :disabled="form.processing" class="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 transition font-medium shadow-sm">
                    {{ form.processing ? 'Ekleniyor...' : 'Kaydet' }}
                </button>
            </form>
        </div>

        <!-- Liste -->
        <div class="overflow-x-auto rounded-lg border border-gray-200">
            <table class="w-full text-left border-collapse">
                <thead>
                    <tr class="bg-gray-50 text-gray-600 uppercase text-xs leading-normal border-b border-gray-200">
                        <th class="py-4 px-6 font-semibold">Durum</th>
                        <th class="py-4 px-6 font-semibold">Başlık</th>
                        <th class="py-4 px-6 font-semibold">Açıklama</th>
                        <th class="py-4 px-6 font-semibold text-right">İşlemler</th>
                    </tr>
                </thead>
                <tbody class="text-gray-600 text-sm font-light">
                    <tr v-for="task in tasks" :key="task.id" class="border-b border-gray-100 hover:bg-gray-50 transition">

                        <!-- VIEW MODE -->
                        <template v-if="editingId !== task.id">
                            <td class="py-3 px-6">
                                <button @click="toggleStatus(task)" :class="task.status ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'" class="px-3 py-1 rounded-full text-xs font-bold transition">
                                    {{ task.status ? 'Tamamlandı' : 'Bekliyor' }}
                                </button>
                            </td>
                            <td class="py-3 px-6 font-medium text-gray-800">{{ task.title }}</td>
                            <td class="py-3 px-6 text-gray-500">{{ task.description || '-' }}</td>
                            <td class="py-3 px-6 text-right space-x-3 font-medium">
                                <button @click="editTask(task)" class="text-blue-500 hover:text-blue-700 transition">Düzenle</button>
                                <button @click="deleteTask(task.id)" class="text-red-500 hover:text-red-700 transition">Sil</button>
                            </td>
                        </template>

                        <!-- EDIT MODE -->
                        <template v-else>
                            <td class="py-3 px-6">
                                <input type="checkbox" v-model="editForm.status" class="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500">
                            </td>
                            <td class="py-3 px-6">
                                <input v-model="editForm.title" type="text" class="w-full rounded border-gray-300 px-3 py-2 border outline-none focus:border-blue-500">
                            </td>
                            <td class="py-3 px-6">
                                <input v-model="editForm.description" type="text" class="w-full rounded border-gray-300 px-3 py-2 border outline-none focus:border-blue-500">
                            </td>
                            <td class="py-3 px-6 text-right space-x-2">
                                <button @click="updateTask(task.id)" class="bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600 transition text-xs font-semibold shadow-sm">Kaydet</button>
                                <button @click="cancelEdit" class="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 transition text-xs font-semibold shadow-sm">İptal</button>
                            </td>
                        </template>

                    </tr>
                    <tr v-if="tasks.length === 0">
                        <td colspan="4" class="py-12 text-center text-gray-500 font-medium">
                            <svg class="mx-auto h-12 w-12 text-gray-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                            </svg>
                            Henüz hiç görev eklenmemiş.
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>
