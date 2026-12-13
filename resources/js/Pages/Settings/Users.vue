<script setup>
import { computed, ref } from 'vue';
import { router, useForm, usePage } from '@inertiajs/vue3';
import AdminLayout from '../AdminLayout.vue';

defineOptions({ layout: AdminLayout });

const props = defineProps({
    users: { type: Array, default: () => [] },
    roles: { type: Array, default: () => [] },
});
const page = usePage();
const showForm = ref(false);
const editingId = ref(null);
const search = ref('');

const form = useForm({
    name: '',
    username: '',
    email: '',
    permission_id: '',
    status: true,
    password: '',
    password_confirmation: '',
});

const userPermissionKey = computed(() =>
    page.props.auth?.catalog?.find(item => item.route === '/settings/users')?.key || 'settings.kullanicilar'
);
const userActions = computed(() => page.props.auth?.permissions?.[userPermissionKey.value] || {});
const canCreate = computed(() => userActions.value.create === true);
const canEdit = computed(() => userActions.value.edit === true);
const canDelete = computed(() => userActions.value.delete === true);
const isEditingSelf = computed(() => Number(editingId.value) === Number(page.props.auth?.id));

const defaultPermissionId = computed(() =>
    props.roles.find(role => role.slug === 'admin')?.id ?? props.roles[0]?.id ?? ''
);

const filteredUsers = computed(() => {
    const query = search.value.trim().toLocaleLowerCase('tr-TR');
    if (!query) return props.users;

    return props.users.filter(user => [
        user.name,
        user.username,
        user.email,
        user.permission?.name,
    ].some(value => String(value || '').toLocaleLowerCase('tr-TR').includes(query)));
});

function resetForm() {
    editingId.value = null;
    form.reset();
    form.clearErrors();
    form.permission_id = defaultPermissionId.value;
    form.status = true;
}

function openCreate() {
    resetForm();
    showForm.value = true;
}

function openEdit(user) {
    editingId.value = user.id;
    form.clearErrors();
    form.name = user.name || '';
    form.username = user.username || '';
    form.email = user.email || '';
    form.permission_id = user.permission_id;
    form.status = Boolean(user.status);
    form.password = '';
    form.password_confirmation = '';
    showForm.value = true;
}

function submit() {
    const options = {
        preserveScroll: true,
        onSuccess: () => {
            showForm.value = false;
            resetForm();
        },
    };

    if (editingId.value) {
        form.put(`/settings/users/${editingId.value}`, options);
    } else {
        form.post('/settings/users', options);
    }
}

function deleteUser(user) {
    if (Number(user.id) === Number(page.props.auth?.id)) return;
    if (!window.confirm(`“${user.name}” kullanıcısı silinsin mi?`)) return;
    router.delete(`/settings/users/${user.id}`, { preserveScroll: true });
}

function initials(name) {
    return String(name || '?')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part.charAt(0).toLocaleUpperCase('tr-TR'))
        .join('');
}

function formatDate(value) {
    if (!value) return 'Henüz giriş yapmadı';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
</script>

<template>
    <div class="mx-auto max-w-7xl space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3">
                <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 text-white shadow-md">
                    <i class="pi pi-users text-lg"></i>
                </div>
                <div>
                    <h1 class="text-xl font-bold text-slate-800">Kullanıcı Yönetimi</h1>
                    <p class="mt-1 text-sm text-slate-500">Kullanıcıları, durumlarını ve yetki gruplarını yönetin.</p>
                </div>
            </div>
            <button v-if="canCreate" @click="openCreate" class="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700">
                <i class="pi pi-plus mr-2"></i>Yeni Kullanıcı
            </button>
        </div>

        <p v-if="page.props.flash?.success" class="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-700">
            {{ page.props.flash.success }}
        </p>

        <section class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <header class="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 class="font-semibold text-slate-800">Panel kullanıcıları</h2>
                    <p class="mt-1 text-xs text-slate-500">{{ filteredUsers.length }} kullanıcı</p>
                </div>
                <label class="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 sm:w-80">
                    <i class="pi pi-search text-sm text-slate-400"></i>
                    <input v-model="search" type="search" placeholder="İsim, kullanıcı adı veya e-posta ara" class="h-10 min-w-0 flex-1 border-0 bg-transparent text-sm outline-none focus:ring-0">
                </label>
            </header>

            <div v-if="!filteredUsers.length" class="px-4 py-14 text-center">
                <i class="pi pi-users text-3xl text-slate-300"></i>
                <h3 class="mt-3 font-semibold text-slate-700">{{ search ? 'Eşleşen kullanıcı yok' : 'Henüz kullanıcı eklenmemiş' }}</h3>
                <p class="mt-1 text-sm text-slate-500">{{ search ? 'Farklı bir arama deneyin.' : 'Panele erişecek kullanıcıları buradan ekleyebilirsiniz.' }}</p>
            </div>

            <div v-else class="divide-y divide-slate-100">
                <article v-for="user in filteredUsers" :key="user.id" class="grid gap-4 px-4 py-4 transition hover:bg-slate-50/70 sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(26rem,1.4fr)] lg:items-center">
                    <div class="flex min-w-0 items-center gap-3">
                        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-100 to-sky-100 text-sm font-bold text-indigo-700">
                            {{ initials(user.name) }}
                        </div>
                        <div class="min-w-0">
                            <h3 class="truncate font-semibold text-slate-800">{{ user.name }}</h3>
                            <p class="truncate text-sm text-slate-500">{{ user.email || 'E-posta belirtilmemiş' }}</p>
                            <span class="mt-1 inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-500">
                                <i class="pi pi-at text-[10px]"></i>{{ user.username }}
                            </span>
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div class="rounded-xl bg-slate-50 px-3 py-2">
                            <div class="text-[10px] font-medium uppercase text-slate-400">Yetki grubu</div>
                            <div class="mt-1 truncate text-xs font-semibold text-slate-700">{{ user.permission?.name || 'Atanmamış' }}</div>
                        </div>
                        <div class="rounded-xl bg-slate-50 px-3 py-2">
                            <div class="text-[10px] font-medium uppercase text-slate-400">Durum</div>
                            <span :class="user.status ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'" class="mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold">
                                {{ user.status ? 'Aktif' : 'Pasif' }}
                            </span>
                        </div>
                        <div class="rounded-xl bg-slate-50 px-3 py-2 sm:col-span-2">
                            <div class="text-[10px] font-medium uppercase text-slate-400">Son giriş</div>
                            <div class="mt-1 truncate text-xs font-semibold text-slate-700">{{ formatDate(user.last_login_at) }}</div>
                        </div>
                        <div class="col-span-2 flex items-center justify-end gap-2 sm:col-span-4">
                            <button v-if="canEdit" @click="openEdit(user)" class="rounded-lg px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50">
                                <i class="pi pi-pencil mr-1"></i>Düzenle
                            </button>
                            <button v-if="canDelete && Number(user.id) !== Number(page.props.auth?.id)" @click="deleteUser(user)" class="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">
                                <i class="pi pi-trash mr-1"></i>Sil
                            </button>
                        </div>
                    </div>
                </article>
            </div>
        </section>

        <div v-if="showForm" class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/45 p-4" @click.self="showForm = false">
            <form @submit.prevent="submit" class="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
                <div class="flex items-start justify-between border-b border-slate-100 pb-4">
                    <div>
                        <h2 class="text-lg font-bold text-slate-800">{{ editingId ? 'Kullanıcıyı Düzenle' : 'Yeni Kullanıcı Ekle' }}</h2>
                        <p class="mt-1 text-xs text-slate-500">Şifre en az 10 karakter olmalıdır.</p>
                    </div>
                    <button type="button" @click="showForm = false" class="rounded-lg p-2 text-slate-400 hover:bg-slate-100">✕</button>
                </div>

                <div class="grid gap-4 sm:grid-cols-2">
                    <label class="text-sm font-medium text-slate-700">Ad Soyad
                        <input v-model="form.name" required autocomplete="name" class="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                        <span v-if="form.errors.name" class="mt-1 block text-xs text-red-600">{{ form.errors.name }}</span>
                    </label>
                    <label class="text-sm font-medium text-slate-700">Kullanıcı adı
                        <input v-model="form.username" required autocomplete="username" class="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                        <span v-if="form.errors.username" class="mt-1 block text-xs text-red-600">{{ form.errors.username }}</span>
                    </label>
                    <label class="text-sm font-medium text-slate-700">E-posta (isteğe bağlı)
                        <input v-model="form.email" type="email" autocomplete="email" class="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                        <span v-if="form.errors.email" class="mt-1 block text-xs text-red-600">{{ form.errors.email }}</span>
                    </label>
                    <label class="text-sm font-medium text-slate-700">Yetki grubu
                        <select v-model="form.permission_id" required :disabled="isEditingSelf" class="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm disabled:bg-slate-100">
                            <option value="">Yetki seçin</option>
                            <option v-for="role in roles" :key="role.id" :value="role.id">{{ role.name }}</option>
                        </select>
                        <span v-if="form.errors.permission_id" class="mt-1 block text-xs text-red-600">{{ form.errors.permission_id }}</span>
                    </label>
                    <label class="text-sm font-medium text-slate-700">Şifre{{ editingId ? ' (değiştirmek isteğe bağlı)' : '' }}
                        <input v-model="form.password" :required="!editingId" type="password" minlength="10" autocomplete="new-password" class="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                        <span v-if="form.errors.password" class="mt-1 block text-xs text-red-600">{{ form.errors.password }}</span>
                    </label>
                    <label class="text-sm font-medium text-slate-700">Şifre tekrarı
                        <input v-model="form.password_confirmation" :required="!editingId" type="password" minlength="10" autocomplete="new-password" class="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                    </label>
                </div>

                <label v-if="editingId" class="flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                    <input v-model="form.status" :disabled="isEditingSelf" type="checkbox" class="h-4 w-4 rounded border-slate-300">
                    Kullanıcı aktif
                </label>

                <div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
                    <button type="button" @click="showForm = false" class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Vazgeç</button>
                    <button type="submit" :disabled="form.processing" class="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60">
                        {{ form.processing ? 'Kaydediliyor…' : editingId ? 'Değişiklikleri Kaydet' : 'Kullanıcı Ekle' }}
                    </button>
                </div>
            </form>
        </div>
    </div>
</template>
