<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue';
import {Head, Link, router} from '@inertiajs/vue3';
import axios from 'axios';
import {useToast} from 'primevue/usetoast';
import Select from 'primevue/select';
import AdminLayout from '../AdminLayout.vue';

defineOptions({layout: AdminLayout});

type SupportCategory = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  sort_order: number;
  status: boolean;
};

type SupportType = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  sort_order: number;
  status: boolean;
};

type SupportTicket = {
  id: number;
  ticket_no: string;
  subject: string;
  message_preview: string;
  status: number;
  status_label: string;
  priority: string;
  priority_label: string;
  source: string;
  tenant_id: number | null;
  sender_company: string | null;
  sender_name: string | null;
  sender_email: string | null;
  assigned_user_id: number | null;
  assigned_user_name: string | null;
  unread_by_staff: boolean;
  last_reply_by: string | null;
  last_reply_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  replies_count: number;
  attachments_count: number;
  category: {id: number; name: string; slug: string; icon: string | null; color: string | null} | null;
  type: {id: number; name: string; slug: string; icon: string | null; color: string | null} | null;
};

type Counts = {
  status_1: number;
  status_2: number;
  status_3: number;
  status_4: number;
  total: number;
  unread: number;
  by_category: Record<string, number>;
};

const props = defineProps<{
  activeStatus: number;
  filters: {
    status: number;
    category_id: number | null;
    type_id: number | null;
    priority: string | null;
    search: string;
    unread_only: boolean;
  };
  tickets: SupportTicket[];
  counts: Counts;
  categories: SupportCategory[];
  types: SupportType[];
  staffUsers: Array<{id: number; name: string; email: string}>;
  services: Array<{id: number; parent_id?: number | null; domain: string; name?: string | null}>;
  statusLabels: Record<string, string>;
  priorityLabels: Record<string, string>;
  allowedExtensions: string[];
}>();

const toast = useToast();

const tickets = ref<SupportTicket[]>([...props.tickets]);
const counts = ref<Counts>({...props.counts});
const categories = ref<SupportCategory[]>([...props.categories]);
const types = ref<SupportType[]>([...props.types]);
const loading = ref(false);

const filterState = reactive({
  status: props.activeStatus || 1,
  category_id: props.filters.category_id as number | null,
  type_id: props.filters.type_id as number | null,
  priority: (props.filters.priority || '') as string,
  search: props.filters.search || '',
  unread_only: Boolean(props.filters.unread_only),
});

watch(
  () => props.activeStatus,
  (val) => {
    filterState.status = val;
    tickets.value = [...props.tickets];
    counts.value = {...props.counts};
  }
);

const statusTabs = computed(() => [
  {
    id: 1,
    label: 'Bekleyen',
    count: counts.value.status_1 ?? 0,
    icon: 'fa-light fa-circle-exclamation',
    activeClass: 'border-amber-500 bg-amber-50/90 text-amber-800',
    badgeClass: 'bg-amber-500/15 text-amber-700',
    iconColor: 'text-amber-500',
  },
  {
    id: 2,
    label: 'İşlemde',
    count: counts.value.status_2 ?? 0,
    icon: 'fa-light fa-spinner-scale',
    activeClass: 'border-sky-500 bg-sky-50/90 text-sky-800',
    badgeClass: 'bg-sky-500/15 text-sky-700',
    iconColor: 'text-sky-500',
  },
  {
    id: 3,
    label: 'Tamamlanan',
    count: counts.value.status_3 ?? 0,
    icon: 'fa-light fa-circle-check',
    activeClass: 'border-emerald-500 bg-emerald-50/90 text-emerald-800',
    badgeClass: 'bg-emerald-500/15 text-emerald-700',
    iconColor: 'text-emerald-500',
  },
  {
    id: 4,
    label: 'İptal',
    count: counts.value.status_4 ?? 0,
    icon: 'fa-light fa-circle-xmark',
    activeClass: 'border-slate-500 bg-slate-100 text-slate-800',
    badgeClass: 'bg-slate-500/15 text-slate-600',
    iconColor: 'text-slate-500',
  },
]);

const activeCategories = computed(() => categories.value.filter((c) => c.status));
const activeTypes = computed(() => types.value.filter((t) => t.status));

const priorityOptions = [
  {label: 'Düşük', value: 'low'},
  {label: 'Normal', value: 'normal'},
  {label: 'Yüksek', value: 'high'},
  {label: 'Acil', value: 'urgent'},
];

const serviceOptions = computed(() =>
  props.services.map((s) => ({
    id: s.id,
    domain: s.domain,
    name: s.name || null,
    label: s.name ? `${s.name} — ${s.domain} (#${s.id})` : `${s.domain} (#${s.id})`,
  }))
);

const acceptAttr = computed(() => props.allowedExtensions.map((e) => '.' + e).join(','));

let searchTimer: number | null = null;
const debouncedFetch = () => {
  if (searchTimer) window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => fetchList(), 320);
};

async function fetchList() {
  loading.value = true;
  try {
    const {data} = await axios.post('/support/list', {
      status: filterState.status,
      category_id: filterState.category_id,
      type_id: filterState.type_id,
      priority: filterState.priority || null,
      search: filterState.search,
      unread_only: filterState.unread_only,
    });
    tickets.value = data.tickets || [];
    if (data.counts) counts.value = data.counts;
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Destek talepleri yüklenemedi.', life: 3000});
  } finally {
    loading.value = false;
  }
}

function selectStatus(statusId: number) {
  if (filterState.status === statusId) return;
  router.visit(`/support/${statusId}`, {
    preserveScroll: true,
    data: {
      category_id: filterState.category_id || undefined,
      type_id: filterState.type_id || undefined,
      priority: filterState.priority || undefined,
      search: filterState.search || undefined,
      unread_only: filterState.unread_only ? 1 : undefined,
    },
  });
}

function selectCategory(catId: number | null) {
  filterState.category_id = catId;
  fetchList();
}

function resetFilters() {
  filterState.category_id = null;
  filterState.type_id = null;
  filterState.priority = '';
  filterState.search = '';
  filterState.unread_only = false;
  fetchList();
}

// Create ticket modal
const createModalOpen = ref(false);
const creating = ref(false);
const dragOver = ref(false);
const createFiles = ref<File[]>([]);
const createForm = reactive({
  category_id: null as number | null,
  type_id: null as number | null,
  tenant_id: null as number | null,
  sender_company: '',
  sender_name: '',
  sender_email: '',
  subject: '',
  message: '',
  priority: 'normal',
  assigned_user_id: null as number | null,
});

function openCreateModal() {
  createForm.category_id = activeCategories.value[0]?.id ?? null;
  createForm.type_id = activeTypes.value[0]?.id ?? null;
  createForm.tenant_id = null;
  createForm.sender_company = '';
  createForm.sender_name = '';
  createForm.sender_email = '';
  createForm.subject = '';
  createForm.message = '';
  createForm.priority = 'normal';
  createForm.assigned_user_id = null;
  createFiles.value = [];
  createModalOpen.value = true;
}

function onFilesSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.files) return;
  addFiles(Array.from(input.files));
  input.value = '';
}

function onDropFiles(event: DragEvent) {
  dragOver.value = false;
  if (!event.dataTransfer?.files) return;
  addFiles(Array.from(event.dataTransfer.files));
}

function addFiles(incoming: File[]) {
  for (const file of incoming) {
    if (createFiles.value.length >= 10) {
      toast.add({severity: 'warn', summary: 'Limit', detail: 'En fazla 10 dosya ekleyebilirsiniz.', life: 3000});
      break;
    }
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!props.allowedExtensions.includes(ext)) {
      toast.add({severity: 'warn', summary: 'Desteklenmeyen Dosya', detail: `${file.name} uzantısı desteklenmiyor.`, life: 3500});
      continue;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.add({severity: 'warn', summary: 'Boyut Aşıldı', detail: `${file.name} 15 MB sınırını aşıyor.`, life: 3500});
      continue;
    }
    createFiles.value.push(file);
  }
}

function removeCreateFile(index: number) {
  createFiles.value.splice(index, 1);
}

async function submitCreate() {
  if (!createForm.category_id || !createForm.type_id || !createForm.subject.trim() || !createForm.message.trim()) {
    toast.add({severity: 'warn', summary: 'Eksik Bilgi', detail: 'Kategori, tip, konu ve mesaj alanları zorunludur.', life: 3500});
    return;
  }

  creating.value = true;
  try {
    const fd = new FormData();
    fd.append('category_id', String(createForm.category_id));
    fd.append('type_id', String(createForm.type_id));
    if (createForm.tenant_id) fd.append('tenant_id', String(createForm.tenant_id));
    if (createForm.sender_company) fd.append('sender_company', createForm.sender_company);
    if (createForm.sender_name) fd.append('sender_name', createForm.sender_name);
    if (createForm.sender_email) fd.append('sender_email', createForm.sender_email);
    fd.append('subject', createForm.subject);
    fd.append('message', createForm.message);
    fd.append('priority', createForm.priority);
    if (createForm.assigned_user_id) fd.append('assigned_user_id', String(createForm.assigned_user_id));
    createFiles.value.forEach((f) => fd.append('files[]', f));

    const {data} = await axios.post('/support/store', fd, {
      headers: {'Content-Type': 'multipart/form-data'},
    });

    toast.add({severity: 'success', summary: 'Oluşturuldu', detail: data.message, life: 3000});
    createModalOpen.value = false;
    if (data.ticket?.id) {
      router.visit(`/support/detail/${data.ticket.id}`);
    } else {
      fetchList();
    }
  } catch (err: any) {
    const msg = err?.response?.data?.message || 'Talep oluşturulurken hata oluştu.';
    toast.add({severity: 'error', summary: 'Hata', detail: msg, life: 4000});
  } finally {
    creating.value = false;
  }
}

// Manage Categories & Types Modal
const settingsModalOpen = ref(false);
const settingsTab = ref<'categories' | 'types'>('categories');
const savingMeta = ref(false);

const colorOptions = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet', 'slate'];
const categoryForm = reactive({
  id: null as number | null,
  name: '',
  slug: '',
  description: '',
  icon: 'fa-light fa-store',
  color: 'indigo',
  sort_order: 0,
  status: true,
});
const typeForm = reactive({
  id: null as number | null,
  name: '',
  slug: '',
  description: '',
  icon: 'fa-light fa-tag',
  color: 'sky',
  sort_order: 0,
  status: true,
});

function editCategory(cat: SupportCategory) {
  categoryForm.id = cat.id;
  categoryForm.name = cat.name;
  categoryForm.slug = cat.slug;
  categoryForm.description = cat.description || '';
  categoryForm.icon = cat.icon || 'fa-light fa-folder';
  categoryForm.color = cat.color || 'indigo';
  categoryForm.sort_order = cat.sort_order || 0;
  categoryForm.status = cat.status;
}

function resetCategoryForm() {
  categoryForm.id = null;
  categoryForm.name = '';
  categoryForm.slug = '';
  categoryForm.description = '';
  categoryForm.icon = 'fa-light fa-folder';
  categoryForm.color = 'indigo';
  categoryForm.sort_order = categories.value.length + 1;
  categoryForm.status = true;
}

async function saveCategory() {
  if (!categoryForm.name.trim()) return;
  savingMeta.value = true;
  try {
    const {data} = await axios.post('/support/categories/save', categoryForm);
    categories.value = data.categories || categories.value;
    resetCategoryForm();
    toast.add({severity: 'success', summary: 'Kaydedildi', detail: data.message, life: 2500});
  } catch (err: any) {
    toast.add({severity: 'error', summary: 'Hata', detail: err?.response?.data?.message || 'Kaydedilemedi.', life: 3500});
  } finally {
    savingMeta.value = false;
  }
}

async function deleteCategory(id: number) {
  if (!window.confirm('Bu kategoriyi silmek istediğinize emin misiniz?')) return;
  try {
    const {data} = await axios.delete(`/support/categories/${id}`);
    categories.value = data.categories || categories.value;
    if (filterState.category_id === id) filterState.category_id = null;
    toast.add({severity: 'success', summary: 'Silindi', detail: data.message, life: 2500});
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Kategori silinemedi.', life: 3000});
  }
}

function editType(t: SupportType) {
  typeForm.id = t.id;
  typeForm.name = t.name;
  typeForm.slug = t.slug;
  typeForm.description = t.description || '';
  typeForm.icon = t.icon || 'fa-light fa-tag';
  typeForm.color = t.color || 'sky';
  typeForm.sort_order = t.sort_order || 0;
  typeForm.status = t.status;
}

function resetTypeForm() {
  typeForm.id = null;
  typeForm.name = '';
  typeForm.slug = '';
  typeForm.description = '';
  typeForm.icon = 'fa-light fa-tag';
  typeForm.color = 'sky';
  typeForm.sort_order = types.value.length + 1;
  typeForm.status = true;
}

async function saveType() {
  if (!typeForm.name.trim()) return;
  savingMeta.value = true;
  try {
    const {data} = await axios.post('/support/types/save', typeForm);
    types.value = data.types || types.value;
    resetTypeForm();
    toast.add({severity: 'success', summary: 'Kaydedildi', detail: data.message, life: 2500});
  } catch (err: any) {
    toast.add({severity: 'error', summary: 'Hata', detail: err?.response?.data?.message || 'Kaydedilemedi.', life: 3500});
  } finally {
    savingMeta.value = false;
  }
}

async function deleteType(id: number) {
  if (!window.confirm('Bu destek tipini silmek istediğinize emin misiniz?')) return;
  try {
    const {data} = await axios.delete(`/support/types/${id}`);
    types.value = data.types || types.value;
    if (filterState.type_id === id) filterState.type_id = null;
    toast.add({severity: 'success', summary: 'Silindi', detail: data.message, life: 2500});
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Tip silinemedi.', life: 3000});
  }
}

// Helpers
function colorBadgeClass(color?: string | null): string {
  switch (color) {
    case 'indigo': return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'emerald': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'amber': return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'rose': return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'sky': return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'violet': return 'bg-violet-50 text-violet-700 border-violet-200';
    default: return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function priorityBadge(priority: string): {label: string; cls: string; dot: string} {
  switch (priority) {
    case 'urgent': return {label: 'Acil', cls: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500'};
    case 'high': return {label: 'Yüksek', cls: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500'};
    case 'low': return {label: 'Düşük', cls: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400'};
    default: return {label: 'Normal', cls: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500'};
  }
}

function statusBadge(status: number): string {
  switch (status) {
    case 1: return 'bg-amber-50 text-amber-700 border-amber-200';
    case 2: return 'bg-sky-50 text-sky-700 border-sky-200';
    case 3: return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    default: return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

function relativeTime(iso: string | null): string {
  if (!iso) return '-';
  const date = new Date(iso);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Az önce';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} dk önce`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} sa önce`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)} gün önce`;
  return date.toLocaleDateString('tr-TR', {day: '2-digit', month: 'short', year: 'numeric'});
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function onServicePicked() {
  const found = props.services.find((s) => s.id === createForm.tenant_id);
  if (found) {
    createForm.sender_company = found.name || found.domain;
  }
}
</script>

<template>
  <Head title="Destek Merkezi" />

  <div class="mx-auto max-w-[1440px] space-y-4 p-4 md:p-6">
    <!-- Compact Header -->
    <div class="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-center gap-3.5">
        <Link
          href="/support/dashboard"
          class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600"
          title="Destek Genel Bakış"
        >
          <i class="fa-light fa-chart-pie"></i>
        </Link>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-lg font-bold tracking-tight text-slate-900">
              {{ statusLabels[String(filterState.status)] || 'Destek' }} Talepleri
            </h1>
            <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
              {{ tickets.length }}
            </span>
            <span
              v-if="counts.unread > 0"
              class="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2.5 py-0.5 text-[11px] font-semibold text-white"
            >
              <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-white"></span>
              {{ counts.unread }} Okunmamış
            </span>
          </div>
          <p class="text-xs text-slate-500">
            <Link href="/support/dashboard" class="font-medium text-indigo-600 hover:underline">Genel Bakış</Link>
            <span class="mx-1.5 text-slate-300">/</span>
            {{ statusLabels[String(filterState.status)] || 'Liste' }}
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div class="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 md:flex">
          <button
            v-for="tab in statusTabs"
            :key="tab.id"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
            :class="filterState.status === tab.id ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
            @click="selectStatus(tab.id)"
          >
            {{ tab.label }}
            <span class="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">{{ tab.count }}</span>
          </button>
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:from-indigo-500 hover:to-violet-500"
          @click="openCreateModal"
        >
          <i class="fa-light fa-plus"></i>
          Yeni Talep
        </button>
      </div>
    </div>

    <!-- Category Pills + Filter Bar -->
    <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <div class="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        <!-- Category Pills -->
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition"
            :class="filterState.category_id === null
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'"
            @click="selectCategory(null)"
          >
            <i class="fa-light fa-layer-group"></i>
            Tümü
            <span class="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">{{ counts.total }}</span>
          </button>

          <button
            v-for="cat in activeCategories"
            :key="cat.id"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition"
            :class="filterState.category_id === cat.id
              ? colorBadgeClass(cat.color) + ' ring-1 ring-current/20 shadow-sm'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'"
            @click="selectCategory(cat.id)"
          >
            <i :class="cat.icon || 'fa-light fa-folder'"></i>
            {{ cat.name }}
            <span class="rounded-full bg-slate-900/10 px-1.5 py-0.5 text-[10px]">
              {{ counts.by_category?.[cat.id] ?? 0 }}
            </span>
          </button>
        </div>

        <!-- Search & Selects -->
        <div class="flex flex-wrap items-center gap-2">
          <div class="relative min-w-[220px] flex-1 sm:flex-none">
            <i class="fa-light fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
            <input
              v-model="filterState.search"
              type="text"
              placeholder="Talep no, konu, firma..."
              class="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
              @input="debouncedFetch"
            />
          </div>

          <select
            v-model="filterState.type_id"
            class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
            @change="fetchList"
          >
            <option :value="null">Tüm Tipler</option>
            <option v-for="t in activeTypes" :key="t.id" :value="t.id">{{ t.name }}</option>
          </select>

          <select
            v-model="filterState.priority"
            class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
            @change="fetchList"
          >
            <option value="">Tüm Öncelikler</option>
            <option value="urgent">Acil</option>
            <option value="high">Yüksek</option>
            <option value="normal">Normal</option>
            <option value="low">Düşük</option>
          </select>

          <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100">
            <input v-model="filterState.unread_only" type="checkbox" class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" @change="fetchList" />
            Okunmamış
          </label>

          <button
            v-if="filterState.category_id || filterState.type_id || filterState.priority || filterState.search || filterState.unread_only"
            type="button"
            class="rounded-xl px-2.5 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            title="Filtreleri temizle"
            @click="resetFilters"
          >
            <i class="fa-light fa-rotate-left"></i>
          </button>
        </div>
      </div>
    </div>

    <!-- Tickets List -->
    <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <div v-if="loading" class="flex items-center justify-center py-20 text-slate-400">
        <i class="fa-light fa-spinner-third fa-spin mr-2 text-xl text-indigo-500"></i>
        Yükleniyor...
      </div>

      <div v-else-if="tickets.length === 0" class="flex flex-col items-center justify-center px-6 py-20 text-center">
        <div class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <i class="fa-light fa-inbox text-3xl"></i>
        </div>
        <h3 class="text-base font-semibold text-slate-800">Bu görünümde destek talebi bulunamadı</h3>
        <p class="mt-1 max-w-sm text-sm text-slate-500">
          Seçili durum ve filtrelere uygun kayıt yok. Filtreleri değiştirebilir veya yeni bir talep oluşturabilirsiniz.
        </p>
      </div>

      <div v-else class="divide-y divide-slate-100">
        <Link
          v-for="ticket in tickets"
          :key="ticket.id"
          :href="`/support/detail/${ticket.id}`"
          class="group flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50/90 lg:flex-row lg:items-center lg:justify-between"
          :class="ticket.unread_by_staff ? 'bg-indigo-50/35' : ''"
        >
          <!-- Left: Ticket info -->
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span
                v-if="ticket.unread_by_staff"
                class="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-600 ring-4 ring-indigo-500/20"
                title="Okunmamış"
              ></span>
              <span class="font-mono text-xs font-semibold text-slate-500">
                {{ ticket.ticket_no }}
              </span>
              <span
                v-if="ticket.category"
                class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                :class="colorBadgeClass(ticket.category.color)"
              >
                <i :class="ticket.category.icon || 'fa-light fa-folder'"></i>
                {{ ticket.category.name }}
              </span>
              <span
                v-if="ticket.type"
                class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
                :class="colorBadgeClass(ticket.type.color)"
              >
                <i :class="ticket.type.icon || 'fa-light fa-tag'"></i>
                {{ ticket.type.name }}
              </span>
              <span
                class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
                :class="priorityBadge(ticket.priority).cls"
              >
                <span class="h-1.5 w-1.5 rounded-full" :class="priorityBadge(ticket.priority).dot"></span>
                {{ priorityBadge(ticket.priority).label }}
              </span>
            </div>

            <div class="flex items-center gap-2">
              <h3
                class="truncate text-[15px] transition group-hover:text-indigo-600"
                :class="ticket.unread_by_staff ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'"
              >
                {{ ticket.subject }}
              </h3>
            </div>

            <p class="line-clamp-1 text-xs text-slate-500">
              {{ ticket.message_preview }}
            </p>
          </div>

          <!-- Right: Meta -->
          <div class="flex shrink-0 flex-wrap items-center gap-3 lg:flex-nowrap lg:gap-5">
            <!-- Sender -->
            <div class="min-w-[150px] text-left lg:text-right">
              <div class="truncate text-xs font-semibold text-slate-800">
                {{ ticket.sender_company || ticket.sender_name || '-' }}
              </div>
              <div class="truncate text-[11px] text-slate-500">
                {{ ticket.sender_name }}
                <span v-if="ticket.assigned_user_name" class="text-indigo-600">
                  · {{ ticket.assigned_user_name }}
                </span>
              </div>
            </div>

            <!-- Counts -->
            <div class="flex items-center gap-2.5 text-xs text-slate-500">
              <span class="inline-flex items-center gap-1" title="Mesaj sayısı">
                <i class="fa-light fa-comments"></i>
                {{ ticket.replies_count }}
              </span>
              <span v-if="ticket.attachments_count > 0" class="inline-flex items-center gap-1 text-indigo-600" title="Ekli dosya">
                <i class="fa-light fa-paperclip"></i>
                {{ ticket.attachments_count }}
              </span>
            </div>

            <!-- Status & Time -->
            <div class="flex min-w-[110px] flex-col items-start gap-1 lg:items-end">
              <span class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold" :class="statusBadge(ticket.status)">
                {{ ticket.status_label }}
              </span>
              <span class="text-[11px] text-slate-400">
                {{ relativeTime(ticket.last_reply_at || ticket.created_at) }}
              </span>
            </div>

            <i class="fa-light fa-chevron-right hidden text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-500 lg:block"></i>
          </div>
        </Link>
      </div>
    </div>

    <!-- Create Ticket Modal -->
    <div v-if="createModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" @click.self="createModalOpen = false">
      <div class="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div class="flex items-center gap-2.5">
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <i class="fa-light fa-plus"></i>
            </div>
            <div>
              <h2 class="text-base font-bold text-slate-900">Yeni Destek Talebi Oluştur</h2>
              <p class="text-xs text-slate-500">Bayi veya üretici adına yeni kayıt açın.</p>
            </div>
          </div>
          <button type="button" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" @click="createModalOpen = false">
            <i class="fa-light fa-xmark text-lg"></i>
          </button>
        </div>

        <form class="space-y-4 overflow-y-auto p-6" @submit.prevent="submitCreate">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Kategori *</label>
              <Select
                v-model="createForm.category_id"
                :options="activeCategories"
                optionLabel="name"
                optionValue="id"
                placeholder="Kategori seçin"
                class="w-full"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Talep Tipi *</label>
              <Select
                v-model="createForm.type_id"
                :options="activeTypes"
                optionLabel="name"
                optionValue="id"
                placeholder="Talep tipi seçin"
                filter
                filterPlaceholder="Tip ara..."
                class="w-full"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Bayi / Servis (Opsiyonel)</label>
              <Select
                v-model="createForm.tenant_id"
                :options="serviceOptions"
                optionLabel="label"
                optionValue="id"
                placeholder="Bayi / servis ara ve seç..."
                filter
                filterPlaceholder="Firma, domain veya ID ara..."
                emptyFilterMessage="Sonuç bulunamadı"
                showClear
                class="w-full"
                @change="onServicePicked"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Öncelik</label>
              <Select
                v-model="createForm.priority"
                :options="priorityOptions"
                optionLabel="label"
                optionValue="value"
                placeholder="Öncelik seçin"
                class="w-full"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Firma / Gönderen Adı</label>
              <input v-model="createForm.sender_company" type="text" placeholder="Örn: Demo Mobilya" class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white" />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Atanan Personel</label>
              <Select
                v-model="createForm.assigned_user_id"
                :options="staffUsers"
                optionLabel="name"
                optionValue="id"
                placeholder="Atanmamış"
                filter
                filterPlaceholder="Personel ara..."
                emptyFilterMessage="Personel bulunamadı"
                showClear
                class="w-full"
              />
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">Konu *</label>
            <input v-model="createForm.subject" type="text" required placeholder="Talep konusu..." class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white" />
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">Mesaj *</label>
            <textarea v-model="createForm.message" rows="5" required placeholder="Detaylı açıklama yazın..." class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white"></textarea>
          </div>

          <!-- Drag & Drop Upload -->
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">Dosya Ekleri (Maks. 10 dosya, her biri 15 MB)</label>
            <div
              class="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition"
              :class="dragOver ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400'"
              @dragover.prevent="dragOver = true"
              @dragleave.prevent="dragOver = false"
              @drop.prevent="onDropFiles"
              @click="($refs.createFileInput as HTMLInputElement)?.click()"
            >
              <i class="fa-light fa-cloud-arrow-up mb-1.5 text-2xl text-indigo-500"></i>
              <p class="text-xs font-medium text-slate-700">Dosyaları buraya sürükleyin veya tıklayıp seçin</p>
              <p class="mt-0.5 text-[11px] text-slate-400">JPG, PNG, PDF, Word, Excel, PowerPoint, CSV, TXT, ZIP, RAR</p>
              <input ref="createFileInput" type="file" multiple :accept="acceptAttr" class="hidden" @change="onFilesSelected" />
            </div>

            <div v-if="createFiles.length" class="mt-2.5 flex flex-wrap gap-2">
              <div
                v-for="(file, idx) in createFiles"
                :key="idx"
                class="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <i class="fa-light fa-paperclip text-indigo-500"></i>
                <span class="max-w-[180px] truncate font-medium text-slate-700">{{ file.name }}</span>
                <span class="text-[10px] text-slate-400">{{ formatBytes(file.size) }}</span>
                <button type="button" class="text-slate-400 hover:text-rose-500" @click="removeCreateFile(idx)">
                  <i class="fa-light fa-xmark"></i>
                </button>
              </div>
            </div>
          </div>

          <div class="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button type="button" class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50" @click="createModalOpen = false">
              Vazgeç
            </button>
            <button type="submit" :disabled="creating" class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-60">
              <i v-if="creating" class="fa-light fa-spinner-third fa-spin"></i>
              <i v-else class="fa-light fa-paper-plane"></i>
              Talebi Oluştur
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Settings Modal (Categories & Types) -->
    <div v-if="settingsModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" @click.self="settingsModalOpen = false">
      <div class="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div class="flex items-center gap-2.5">
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <i class="fa-light fa-sliders"></i>
            </div>
            <div>
              <h2 class="text-base font-bold text-slate-900">Kategori ve Talep Tipi Yönetimi</h2>
              <p class="text-xs text-slate-500">mx_support_category ve mx_support_type tablolarını düzenleyin.</p>
            </div>
          </div>
          <button type="button" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" @click="settingsModalOpen = false">
            <i class="fa-light fa-xmark text-lg"></i>
          </button>
        </div>

        <div class="flex gap-2 border-b border-slate-100 px-6 pt-3">
          <button
            type="button"
            class="border-b-2 px-4 py-2.5 text-sm font-semibold transition"
            :class="settingsTab === 'categories' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'"
            @click="settingsTab = 'categories'"
          >
            <i class="fa-light fa-folders mr-1.5"></i> Kategoriler ({{ categories.length }})
          </button>
          <button
            type="button"
            class="border-b-2 px-4 py-2.5 text-sm font-semibold transition"
            :class="settingsTab === 'types' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'"
            @click="settingsTab = 'types'"
          >
            <i class="fa-light fa-tags mr-1.5"></i> Talep Tipleri ({{ types.length }})
          </button>
        </div>

        <div class="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-6 md:grid-cols-2">
          <!-- Categories -->
          <template v-if="settingsTab === 'categories'">
            <div class="space-y-2">
              <div
                v-for="cat in categories"
                :key="cat.id"
                class="flex items-center justify-between rounded-xl border border-slate-200 p-3"
              >
                <div class="flex items-center gap-2.5">
                  <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg border text-sm" :class="colorBadgeClass(cat.color)">
                    <i :class="cat.icon || 'fa-light fa-folder'"></i>
                  </span>
                  <div>
                    <div class="text-sm font-semibold text-slate-800">{{ cat.name }}</div>
                    <div class="text-[11px] text-slate-400">slug: {{ cat.slug }} · {{ cat.status ? 'Aktif' : 'Pasif' }}</div>
                  </div>
                </div>
                <div class="flex items-center gap-1">
                  <button type="button" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" @click="editCategory(cat)">
                    <i class="fa-light fa-pen"></i>
                  </button>
                  <button type="button" class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" @click="deleteCategory(cat.id)">
                    <i class="fa-light fa-trash"></i>
                  </button>
                </div>
              </div>
            </div>

            <form class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4" @submit.prevent="saveCategory">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-bold text-slate-800">
                  {{ categoryForm.id ? 'Kategori Düzenle' : 'Yeni Kategori' }}
                </h3>
                <button v-if="categoryForm.id" type="button" class="text-xs text-indigo-600 hover:underline" @click="resetCategoryForm">Yeni Ekle</button>
              </div>
              <input v-model="categoryForm.name" type="text" required placeholder="Kategori Adı (örn: Bayi)" class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
              <input v-model="categoryForm.slug" type="text" placeholder="Slug (opsiyonel, otomatik)" class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
              <input v-model="categoryForm.icon" type="text" placeholder="İkon (fa-light fa-store)" class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
              <div class="grid grid-cols-2 gap-2">
                <select v-model="categoryForm.color" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option v-for="c in colorOptions" :key="c" :value="c">{{ c }}</option>
                </select>
                <input v-model.number="categoryForm.sort_order" type="number" min="0" placeholder="Sıra" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
              </div>
              <label class="flex items-center gap-2 text-xs text-slate-600">
                <input v-model="categoryForm.status" type="checkbox" class="rounded border-slate-300 text-indigo-600" />
                Aktif
              </label>
              <button type="submit" :disabled="savingMeta" class="w-full rounded-xl bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60">
                {{ categoryForm.id ? 'Güncelle' : 'Ekle' }}
              </button>
            </form>
          </template>

          <!-- Types -->
          <template v-else>
            <div class="space-y-2">
              <div
                v-for="t in types"
                :key="t.id"
                class="flex items-center justify-between rounded-xl border border-slate-200 p-3"
              >
                <div class="flex items-center gap-2.5">
                  <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg border text-sm" :class="colorBadgeClass(t.color)">
                    <i :class="t.icon || 'fa-light fa-tag'"></i>
                  </span>
                  <div>
                    <div class="text-sm font-semibold text-slate-800">{{ t.name }}</div>
                    <div class="text-[11px] text-slate-400">slug: {{ t.slug }} · {{ t.status ? 'Aktif' : 'Pasif' }}</div>
                  </div>
                </div>
                <div class="flex items-center gap-1">
                  <button type="button" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" @click="editType(t)">
                    <i class="fa-light fa-pen"></i>
                  </button>
                  <button type="button" class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" @click="deleteType(t.id)">
                    <i class="fa-light fa-trash"></i>
                  </button>
                </div>
              </div>
            </div>

            <form class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4" @submit.prevent="saveType">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-bold text-slate-800">
                  {{ typeForm.id ? 'Tip Düzenle' : 'Yeni Talep Tipi' }}
                </h3>
                <button v-if="typeForm.id" type="button" class="text-xs text-indigo-600 hover:underline" @click="resetTypeForm">Yeni Ekle</button>
              </div>
              <input v-model="typeForm.name" type="text" required placeholder="Tip Adı (örn: Öneri)" class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
              <input v-model="typeForm.slug" type="text" placeholder="Slug (opsiyonel, otomatik)" class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
              <input v-model="typeForm.icon" type="text" placeholder="İkon (fa-light fa-lightbulb)" class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
              <div class="grid grid-cols-2 gap-2">
                <select v-model="typeForm.color" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option v-for="c in colorOptions" :key="c" :value="c">{{ c }}</option>
                </select>
                <input v-model.number="typeForm.sort_order" type="number" min="0" placeholder="Sıra" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
              </div>
              <label class="flex items-center gap-2 text-xs text-slate-600">
                <input v-model="typeForm.status" type="checkbox" class="rounded border-slate-300 text-indigo-600" />
                Aktif
              </label>
              <button type="submit" :disabled="savingMeta" class="w-full rounded-xl bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60">
                {{ typeForm.id ? 'Güncelle' : 'Ekle' }}
              </button>
            </form>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
