<script setup>
import { computed, ref, watch } from 'vue';
import { router, useForm, usePage } from '@inertiajs/vue3';
import AdminLayout from '../AdminLayout.vue';

defineOptions({ layout: AdminLayout });

const props = defineProps({
    roles: { type: Array, default: () => [] },
    catalog: { type: Array, default: () => [] },
});
const page = usePage();
const roles = ref(props.roles.map(role => ({ ...role })));
const selectedRoleId = ref(roles.value[0]?.id ?? null);
const creating = ref(false);
const form = useForm({ name: '', permissions: [] });

const rolePermissionKey = computed(() =>
    page.props.auth?.catalog?.find(item => item.route === '/settings/permissions')?.key || 'settings.yetkiler'
);
const roleActions = computed(() => page.props.auth?.permissions?.[rolePermissionKey.value] || {});
const canCreateRole = computed(() => roleActions.value.create === true);
const canEditRole = computed(() => roleActions.value.edit === true);
const canDeleteRole = computed(() => roleActions.value.delete === true);
const selectedRole = computed(() =>
    roles.value.find(role => Number(role.id) === Number(selectedRoleId.value)) || null
);
const isSystemRole = computed(() => Boolean(selectedRole.value?.is_system));

const menuLabels = {
    dashboard: 'Dashboard',
    apps: 'Mobix Data',
    finance: 'Finans',
    service: 'Hizmetler',
    mobilyabizde: 'Mobilyan Bizde',
    support: 'Destek',
    integrations: 'Entegrasyonlar',
    kodkasasi: 'Kod Kasası',
    server: 'Sunucu',
    settings: 'Ayarlar',
};

const groupedCatalog = computed(() => {
    const groups = new Map();
    for (const item of form.permissions) {
        const groupName = menuLabels[item.menu_id] || item.menu_id;
        if (!groups.has(groupName)) groups.set(groupName, []);
        groups.get(groupName).push(item);
    }
    return [...groups.entries()].map(([name, items]) => ({ name, items }));
});

function makePermissionRows(role = null) {
    return (props.catalog || []).map(item => ({
        key: item.key,
        menu_id: item.menu_id,
        labels: item.labels || [item.label],
        route: item.route,
        actions: Object.fromEntries((item.actions || []).map(action => {
            const saved = role?.permissions?.[item.key];
            const hasSaved = saved && Object.prototype.hasOwnProperty.call(saved, action.key);
            return [
                action.key,
                Boolean(action.disabled || (hasSaved ? saved[action.key] : (action.default ?? action.key === 'list'))),
            ];
        })),
        actionDefinitions: item.actions || [],
    }));
}

function loadRole(role) {
    form.name = role?.name || '';
    form.permissions = makePermissionRows(role);
    form.clearErrors();
}

watch(() => props.roles, nextRoles => {
    roles.value = (nextRoles || []).map(role => ({ ...role }));
    if (!roles.value.some(role => Number(role.id) === Number(selectedRoleId.value))) {
        selectedRoleId.value = roles.value[0]?.id ?? null;
    }
    if (!creating.value) loadRole(selectedRole.value);
}, { deep: true });

watch(selectedRole, role => {
    if (!creating.value) loadRole(role);
}, { immediate: true });

function selectRole(role) {
    creating.value = false;
    selectedRoleId.value = role.id;
    loadRole(role);
}

function createRole() {
    creating.value = true;
    selectedRoleId.value = null;
    form.name = '';
    form.permissions = makePermissionRows();
    form.clearErrors();
}

function saveRole() {
    if (!form.name.trim() || form.processing) return;

    const creatingNow = creating.value;
    const roleName = form.name.trim();
    form.transform(data => ({
        role_id: creatingNow ? null : selectedRole.value?.id,
        name: data.name.trim(),
        permissions: data.permissions.map(({ key, actions }) => ({ key, actions })),
    })).post(
        creatingNow ? '/settings/permissions/create' : '/settings/permissions/save',
        {
            preserveScroll: true,
            onSuccess: () => {
                const saved = props.roles.find(role => role.name === roleName);
                if (saved) selectedRoleId.value = saved.id;
                creating.value = false;
                form.reset();
            },
        },
    );
}

function deleteRole() {
    if (!selectedRole.value || isSystemRole.value || form.processing) return;
    if (!window.confirm(`“${selectedRole.value.name}” yetki grubu silinsin mi?`)) return;

    router.delete(`/settings/permissions/${selectedRole.value.id}`, {
        preserveScroll: true,
        onSuccess: () => {
            const remaining = roles.value.filter(role => Number(role.id) !== Number(selectedRoleId.value));
            roles.value = remaining;
            selectedRoleId.value = remaining[0]?.id ?? null;
            loadRole(remaining[0] || null);
        },
    });
}
</script>

<template>
    <div class="mx-auto max-w-[1500px] space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3">
                <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 text-white shadow-md">
                    <i class="pi pi-lock text-lg"></i>
                </div>
                <div>
                    <h1 class="text-xl font-bold text-slate-800">Kullanıcı Yetkileri</h1>
                    <p class="mt-1 text-sm text-slate-500">Sayfa erişimlerini ve işlem izinlerini profillere göre ayarlayın.</p>
                </div>
            </div>
            <button v-if="canCreateRole" @click="createRole" class="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700">
                <i class="pi pi-plus mr-2"></i>Yeni Yetki Profili
            </button>
        </div>

        <p v-if="page.props.flash?.success" class="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-700">
            {{ page.props.flash.success }}
        </p>

        <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-[18rem_minmax(0,1fr)]">
            <aside class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div class="border-b border-slate-100 px-4 py-3">
                    <h2 class="font-semibold text-slate-800">Yetki profilleri</h2>
                    <p class="mt-1 text-xs text-slate-500">Sistem profilleri görüntülenebilir, değiştirilemez.</p>
                </div>
                <div class="space-y-1 p-2">
                    <button
                        v-for="role in roles"
                        :key="role.id"
                        type="button"
                        @click="selectRole(role)"
                        class="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition"
                        :class="!creating && Number(selectedRoleId) === Number(role.id) ? 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-100' : 'text-slate-700 hover:bg-slate-50'"
                    >
                        <span class="min-w-0">
                            <span class="block truncate text-sm font-semibold">{{ role.name }}</span>
                            <span class="mt-0.5 block text-[11px] text-slate-400">{{ role.is_system ? 'Sistem profili' : 'Yetki profili' }}</span>
                        </span>
                        <span v-if="!role.is_system" class="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                            {{ role.users_count || 0 }} kullanıcı
                        </span>
                        <i v-else class="pi pi-lock shrink-0 text-xs text-slate-400"></i>
                    </button>
                    <div v-if="creating" class="rounded-xl bg-indigo-50 px-3 py-2.5 text-sm font-semibold text-indigo-800">Yeni yetki profili</div>
                    <p v-if="!roles.length && !creating" class="p-3 text-sm text-slate-500">Henüz yetki profili yok.</p>
                </div>
            </aside>

            <section class="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <template v-if="selectedRole || creating">
                    <div class="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 px-4 py-4">
                        <label class="min-w-[15rem] flex-1 text-xs font-medium text-slate-500">
                            Yetki profili adı
                            <input v-model="form.name" :disabled="isSystemRole || !(creating ? canCreateRole : canEditRole)" maxlength="120" class="mt-1.5 w-full max-w-md rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-800 disabled:bg-slate-100">
                            <span v-if="form.errors.name" class="mt-1 block text-xs text-red-600">{{ form.errors.name }}</span>
                        </label>
                        <div class="flex gap-2">
                            <button
                                v-if="canDeleteRole && !isSystemRole && !creating"
                                @click="deleteRole"
                                class="rounded-xl px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                            >
                                <i class="pi pi-trash mr-1"></i>Sil
                            </button>
                            <button
                                v-if="!isSystemRole && (creating ? canCreateRole : canEditRole)"
                                @click="saveRole"
                                :disabled="form.processing || !form.name.trim()"
                                class="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                            >
                                {{ form.processing ? 'Kaydediliyor…' : creating ? 'Profil Oluştur' : 'Değişiklikleri Kaydet' }}
                            </button>
                        </div>
                    </div>

                    <div v-if="isSystemRole" class="mx-4 mt-4 flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50 p-3 text-sm text-sky-800">
                        <i class="pi pi-info-circle mt-0.5"></i>
                        <p>Sistem yöneticisi profili kilitlidir; görüntülenebilir ancak düzenlenemez veya silinemez.</p>
                    </div>

                    <div class="max-h-[70vh] space-y-4 overflow-auto p-4">
                        <section v-for="group in groupedCatalog" :key="group.name" class="overflow-hidden rounded-xl border border-slate-100">
                            <h3 class="bg-slate-50 px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-500">{{ group.name }}</h3>
                            <div
                                v-for="item in group.items"
                                :key="item.key"
                                class="grid gap-3 border-t border-slate-100 px-3 py-3 sm:grid-cols-[minmax(12rem,1fr)_minmax(18rem,1.4fr)] sm:items-center"
                            >
                                <div class="min-w-0">
                                    <div class="truncate text-sm font-medium text-slate-700">{{ item.labels.join(' / ') }}</div>
                                    <div class="truncate text-[10px] text-slate-400">{{ item.route }}</div>
                                </div>
                                <div class="flex flex-wrap gap-2 sm:justify-end">
                                    <label
                                        v-for="action in item.actionDefinitions"
                                        :key="action.key"
                                        class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition"
                                        :class="item.actions[action.key]
                                            ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                                            : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'"
                                    >
                                        <input
                                            v-model="item.actions[action.key]"
                                            type="checkbox"
                                            :disabled="isSystemRole || action.disabled || (creating ? !canCreateRole : !canEditRole)"
                                            class="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                                        >
                                        <span>{{ action.label }}</span>
                                        <span v-if="action.disabled" class="rounded bg-emerald-50 px-1 py-0.5 text-[9px] font-semibold text-emerald-600">Sabit</span>
                                    </label>
                                </div>
                            </div>
                        </section>
                        <p v-if="form.errors.permissions" class="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                            {{ form.errors.permissions }}
                        </p>
                    </div>
                </template>
                <div v-else class="px-6 py-16 text-center text-sm text-slate-500">
                    Düzenlemek için soldan bir yetki profili seçin veya yeni profil oluşturun.
                </div>
            </section>
        </div>
    </div>
</template>
