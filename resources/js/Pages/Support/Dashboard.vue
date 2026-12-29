<script setup lang="ts">
import {computed, reactive, ref} from 'vue';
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

type RecentTicket = {
  id: number;
  ticket_no: string;
  subject: string;
  status: number;
  status_label: string;
  priority: string;
  priority_label: string;
  sender_company: string | null;
  sender_name: string | null;
  unread_by_staff: boolean;
  last_reply_at: string | null;
  created_at: string | null;
  category: {id: number; name: string; icon: string | null; color: string | null} | null;
  type: {id: number; name: string; icon: string | null; color: string | null} | null;
};

const props = defineProps<{
  counts: {
    status_1: number;
    status_2: number;
    status_3: number;
    status_4: number;
    total: number;
    unread: number;
    by_category: Record<string, number>;
  };
  byPriority: {urgent: number; high: number; normal: number; low: number};
  byType: Record<string, number>;
  byStaff: Array<{name: string; total: number}>;
  trafficDays: Array<{date: string; label: string; created: number; resolved: number}>;
  recentTickets: RecentTicket[];
  categories: SupportCategory[];
  types: SupportType[];
  staffUsers: Array<{id: number; name: string; email: string}>;
  services: Array<{id: number; parent_id?: number | null; domain: string; name?: string | null}>;
  statusLabels: Record<string, string>;
  priorityLabels: Record<string, string>;
  allowedExtensions: string[];
}>();

const toast = useToast();
const categories = ref<SupportCategory[]>([...props.categories]);
const types = ref<SupportType[]>([...props.types]);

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

const maxTraffic = computed(() => {
  const m = Math.max(1, ...props.trafficDays.map((d) => Math.max(d.created, d.resolved)));
  return m;
});

const openTotal = computed(() => (props.counts.status_1 ?? 0) + (props.counts.status_2 ?? 0));

const statusCards = computed(() => [
  {
    id: 1,
    label: 'Bekleyen',
    desc: 'Yanıt bekleyen talepler',
    count: props.counts.status_1 ?? 0,
    href: '/support/1',
    icon: 'fa-light fa-circle-exclamation',
    iconWrap: 'bg-amber-100 text-amber-600',
    border: 'hover:border-amber-300',
    num: 'text-amber-700',
  },
  {
    id: 2,
    label: 'İşlemde',
    desc: 'Üzerinde çalışılanlar',
    count: props.counts.status_2 ?? 0,
    href: '/support/2',
    icon: 'fa-light fa-spinner-scale',
    iconWrap: 'bg-sky-100 text-sky-600',
    border: 'hover:border-sky-300',
    num: 'text-sky-700',
  },
  {
    id: 3,
    label: 'Tamamlanan',
    desc: 'Çözümlenmiş talepler',
    count: props.counts.status_3 ?? 0,
    href: '/support/3',
    icon: 'fa-light fa-circle-check',
    iconWrap: 'bg-emerald-100 text-emerald-600',
    border: 'hover:border-emerald-300',
    num: 'text-emerald-700',
  },
  {
    id: 4,
    label: 'İptal',
    desc: 'Kapatılan / iptal edilen',
    count: props.counts.status_4 ?? 0,
    href: '/support/4',
    icon: 'fa-light fa-circle-xmark',
    iconWrap: 'bg-slate-100 text-slate-500',
    border: 'hover:border-slate-300',
    num: 'text-slate-700',
  },
]);

const totalCategoryCount = computed(() => Math.max(1, props.counts.total || 0));

const acceptAttr = computed(() => props.allowedExtensions.map((e) => '.' + e).join(','));

// Create Modal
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

function onServicePicked() {
  const found = props.services.find((s) => s.id === createForm.tenant_id);
  if (found) {
    createForm.sender_company = found.name || found.domain;
  }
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

function removeCreateFile(idx: number) {
  createFiles.value.splice(idx, 1);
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
      router.reload();
    }
  } catch (err: any) {
    toast.add({severity: 'error', summary: 'Hata', detail: err?.response?.data?.message || 'Talep oluşturulurken hata oluştu.', life: 4000});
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
  Object.assign(categoryForm, {
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description || '',
    icon: cat.icon || 'fa-light fa-folder',
    color: cat.color || 'indigo',
    sort_order: cat.sort_order || 0,
    status: cat.status,
  });
}

function resetCategoryForm() {
  Object.assign(categoryForm, {
    id: null,
    name: '',
    slug: '',
    description: '',
    icon: 'fa-light fa-folder',
    color: 'indigo',
    sort_order: categories.value.length + 1,
    status: true,
  });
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
    toast.add({severity: 'success', summary: 'Silindi', detail: data.message, life: 2500});
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Kategori silinemedi.', life: 3000});
  }
}

function editType(t: SupportType) {
  Object.assign(typeForm, {
    id: t.id,
    name: t.name,
    slug: t.slug,
    description: t.description || '',
    icon: t.icon || 'fa-light fa-tag',
    color: t.color || 'sky',
    sort_order: t.sort_order || 0,
    status: t.status,
  });
}

function resetTypeForm() {
  Object.assign(typeForm, {
    id: null,
    name: '',
    slug: '',
    description: '',
    icon: 'fa-light fa-tag',
    color: 'sky',
    sort_order: types.value.length + 1,
    status: true,
  });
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

function barColor(color?: string | null): string {
  switch (color) {
    case 'indigo': return 'bg-indigo-500';
    case 'emerald': return 'bg-emerald-500';
    case 'amber': return 'bg-amber-500';
    case 'rose': return 'bg-rose-500';
    case 'sky': return 'bg-sky-500';
    case 'violet': return 'bg-violet-500';
    default: return 'bg-slate-500';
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

function priorityBadge(priority: string): {label: string; cls: string; dot: string} {
  switch (priority) {
    case 'urgent': return {label: 'Acil', cls: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500'};
    case 'high': return {label: 'Yüksek', cls: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500'};
    case 'low': return {label: 'Düşük', cls: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400'};
    default: return {label: 'Normal', cls: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500'};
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
  return date.toLocaleDateString('tr-TR', {day: '2-digit', month: 'short'});
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
</script>

<template>
  <Head title="Destek Dashboard" />

  <div class="mx-auto max-w-[1440px] space-y-5 p-4 md:p-6">
    <!-- Header -->
    <div class="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-start gap-3.5">
        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/20">
          <i class="fa-light fa-chart-pie text-xl"></i>
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-xl font-bold tracking-tight text-slate-900">Destek Genel Bakış</h1>
            <span v-if="counts.unread > 0" class="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-2.5 py-0.5 text-xs font-semibold text-white">
              <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-white"></span>
              {{ counts.unread }} Okunmamış
            </span>
          </div>
          <p class="mt-0.5 text-sm text-slate-500">
            Toplam <strong>{{ counts.total }}</strong> destek talebi · Açık (Bekleyen + İşlemde): <strong>{{ openTotal }}</strong>
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          @click="settingsModalOpen = true"
        >
          <i class="fa-light fa-sliders"></i>
          Kategori &amp; Tipler
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500"
          @click="openCreateModal"
        >
          <i class="fa-light fa-plus"></i>
          Yeni Talep
        </button>
      </div>
    </div>

    <!-- Status KPI Cards -->
    <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Link
        v-for="card in statusCards"
        :key="card.id"
        :href="card.href"
        class="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
        :class="card.border"
      >
        <div class="flex items-start justify-between">
          <div class="flex h-11 w-11 items-center justify-center rounded-xl text-xl" :class="card.iconWrap">
            <i :class="card.icon"></i>
          </div>
          <i class="fa-light fa-arrow-up-right text-slate-300 transition group-hover:text-indigo-500"></i>
        </div>
        <div class="mt-4">
          <div class="text-3xl font-bold tracking-tight" :class="card.num">{{ card.count }}</div>
          <div class="mt-0.5 text-sm font-semibold text-slate-800">{{ card.label }}</div>
          <div class="text-xs text-slate-400">{{ card.desc }}</div>
        </div>
      </Link>
    </div>

    <!-- Analytics Row -->
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <!-- 7-day Traffic -->
      <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-6">
        <div class="mb-4 flex items-center justify-between">
          <div>
            <h2 class="text-sm font-bold text-slate-900">Son 7 Günlük Trafik</h2>
            <p class="text-xs text-slate-400">Yeni gelen ve çözümlenen talepler</p>
          </div>
          <div class="flex items-center gap-3 text-[11px] font-medium text-slate-500">
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-indigo-500"></span> Gelen</span>
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-emerald-500"></span> Çözülen</span>
          </div>
        </div>

        <div class="flex h-44 items-end gap-2.5 pt-4">
          <div v-for="day in trafficDays" :key="day.date" class="flex flex-1 flex-col items-center gap-2">
            <div class="flex h-32 w-full items-end justify-center gap-1">
              <div
                class="w-3 rounded-t-md bg-indigo-500/90 transition-all hover:bg-indigo-600"
                :style="{height: `${Math.max(day.created > 0 ? 12 : 4, Math.round((day.created / maxTraffic) * 100))}%`}"
                :title="`Gelen: ${day.created}`"
              ></div>
              <div
                class="w-3 rounded-t-md bg-emerald-500/90 transition-all hover:bg-emerald-600"
                :style="{height: `${Math.max(day.resolved > 0 ? 12 : 4, Math.round((day.resolved / maxTraffic) * 100))}%`}"
                :title="`Çözülen: ${day.resolved}`"
              ></div>
            </div>
            <div class="text-[11px] font-medium text-slate-500">{{ day.label }}</div>
          </div>
        </div>
      </div>

      <!-- Category Distribution -->
      <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-3">
        <h2 class="text-sm font-bold text-slate-900">Kategori Dağılımı</h2>
        <p class="mb-4 text-xs text-slate-400">Bayi ve üretici oranları</p>

        <div class="space-y-3.5">
          <Link
            v-for="cat in activeCategories"
            :key="cat.id"
            :href="`/support/1?category_id=${cat.id}`"
            class="block rounded-xl p-2 transition hover:bg-slate-50"
          >
            <div class="mb-1.5 flex items-center justify-between text-xs">
              <span class="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <i :class="cat.icon || 'fa-light fa-folder'"></i>
                {{ cat.name }}
              </span>
              <span class="font-bold text-slate-900">{{ counts.by_category?.[cat.id] ?? 0 }}</span>
            </div>
            <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                class="h-full rounded-full transition-all"
                :class="barColor(cat.color)"
                :style="{width: `${Math.round(((counts.by_category?.[cat.id] ?? 0) / totalCategoryCount) * 100)}%`}"
              ></div>
            </div>
          </Link>
        </div>

        <div class="mt-4 border-t border-slate-100 pt-3">
          <div class="grid grid-cols-2 gap-2 text-center text-xs">
            <div class="rounded-xl bg-rose-50 p-2">
              <div class="font-bold text-rose-700">{{ byPriority.urgent }}</div>
              <div class="text-[10px] text-rose-600">Acil Açık</div>
            </div>
            <div class="rounded-xl bg-orange-50 p-2">
              <div class="font-bold text-orange-700">{{ byPriority.high }}</div>
              <div class="text-[10px] text-orange-600">Yüksek Açık</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Type Distribution -->
      <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-3">
        <h2 class="text-sm font-bold text-slate-900">Talep Tipleri</h2>
        <p class="mb-4 text-xs text-slate-400">Konuya göre dağılım</p>

        <div class="space-y-2">
          <Link
            v-for="t in activeTypes"
            :key="t.id"
            :href="`/support/1?type_id=${t.id}`"
            class="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 transition hover:border-indigo-200 hover:bg-indigo-50/40"
          >
            <span class="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-md border text-[11px]" :class="colorBadgeClass(t.color)">
                <i :class="t.icon || 'fa-light fa-tag'"></i>
              </span>
              {{ t.name }}
            </span>
            <span class="text-xs font-bold text-slate-900">{{ byType?.[t.id] ?? 0 }}</span>
          </Link>
        </div>
      </div>
    </div>

    <!-- Bottom Row: Recent Tickets + Staff Load -->
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <!-- Recent Tickets -->
      <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm lg:col-span-8">
        <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 class="text-sm font-bold text-slate-900">Öncelikli &amp; Son Destek Talepleri</h2>
            <p class="text-xs text-slate-400">Okunmamış ve açık talepler en üstte listelenir</p>
          </div>
          <Link href="/support/1" class="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500">
            Tüm Bekleyenler <i class="fa-light fa-arrow-right"></i>
          </Link>
        </div>

        <div v-if="recentTickets.length === 0" class="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div class="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <i class="fa-light fa-inbox text-xl"></i>
          </div>
          <p class="text-sm font-medium text-slate-600">Henüz destek talebi bulunmuyor.</p>
        </div>

        <div v-else class="divide-y divide-slate-100">
          <Link
            v-for="ticket in recentTickets"
            :key="ticket.id"
            :href="`/support/detail/${ticket.id}`"
            class="flex flex-col gap-2 px-5 py-3.5 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
            :class="ticket.unread_by_staff ? 'bg-indigo-50/35' : ''"
          >
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span v-if="ticket.unread_by_staff" class="h-2 w-2 rounded-full bg-indigo-600"></span>
                <span class="font-mono text-[11px] font-semibold text-slate-500">{{ ticket.ticket_no }}</span>
                <span v-if="ticket.category" class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold" :class="colorBadgeClass(ticket.category.color)">
                  {{ ticket.category.name }}
                </span>
                <span v-if="ticket.type" class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium" :class="colorBadgeClass(ticket.type.color)">
                  {{ ticket.type.name }}
                </span>
              </div>
              <div class="mt-0.5 truncate text-sm font-semibold text-slate-800">{{ ticket.subject }}</div>
              <div class="text-[11px] text-slate-400">{{ ticket.sender_company || ticket.sender_name || '-' }}</div>
            </div>

            <div class="flex shrink-0 items-center gap-2.5">
              <span class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium" :class="priorityBadge(ticket.priority).cls">
                <span class="h-1.5 w-1.5 rounded-full" :class="priorityBadge(ticket.priority).dot"></span>
                {{ priorityBadge(ticket.priority).label }}
              </span>
              <span class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold" :class="statusBadge(ticket.status)">
                {{ ticket.status_label }}
              </span>
              <span class="min-w-[60px] text-right text-[11px] text-slate-400">{{ relativeTime(ticket.last_reply_at || ticket.created_at) }}</span>
            </div>
          </Link>
        </div>
      </div>

      <!-- Staff Load & Quick Links -->
      <div class="space-y-5 lg:col-span-4">
        <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h2 class="text-sm font-bold text-slate-900">Aktif Personel Yükü</h2>
          <p class="mb-4 text-xs text-slate-400">Bekleyen + işlemde olan atanan talepler</p>

          <div v-if="byStaff.length === 0" class="rounded-xl bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
            Şu anda personele atanmış açık talep yok.
          </div>

          <div v-else class="space-y-3">
            <div v-for="person in byStaff" :key="person.name" class="flex items-center justify-between">
              <div class="flex items-center gap-2.5">
                <div class="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                  {{ person.name.charAt(0).toUpperCase() }}
                </div>
                <span class="text-xs font-semibold text-slate-700">{{ person.name }}</span>
              </div>
              <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">{{ person.total }}</span>
            </div>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-5 shadow-sm">
          <h2 class="text-sm font-bold text-slate-900">Hızlı Erişim</h2>
          <div class="mt-3 grid grid-cols-2 gap-2">
            <Link href="/support/1" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-amber-300 hover:text-amber-700">
              <i class="fa-light fa-circle-exclamation text-amber-500"></i> Bekleyen
            </Link>
            <Link href="/support/2" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:text-sky-700">
              <i class="fa-light fa-spinner-scale text-sky-500"></i> İşlemde
            </Link>
            <Link href="/support/3" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700">
              <i class="fa-light fa-circle-check text-emerald-500"></i> Tamamlanan
            </Link>
            <Link href="/support/4" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400">
              <i class="fa-light fa-circle-xmark text-slate-500"></i> İptal
            </Link>
          </div>
        </div>
      </div>
    </div>

    <!-- Create Ticket Modal -->
    <div v-if="createModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" @click.self="createModalOpen = false">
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
              <Select v-model="createForm.category_id" :options="activeCategories" optionLabel="name" optionValue="id" placeholder="Kategori seçin" class="w-full" />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-700">Talep Tipi *</label>
              <Select v-model="createForm.type_id" :options="activeTypes" optionLabel="name" optionValue="id" placeholder="Talep tipi seçin" filter filterPlaceholder="Tip ara..." class="w-full" />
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
              <Select v-model="createForm.priority" :options="priorityOptions" optionLabel="label" optionValue="value" placeholder="Öncelik seçin" class="w-full" />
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
              <div v-for="(file, idx) in createFiles" :key="idx" class="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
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
            <button type="button" class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50" @click="createModalOpen = false">Vazgeç</button>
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
    <div v-if="settingsModalOpen" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" @click.self="settingsModalOpen = false">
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
          <template v-if="settingsTab === 'categories'">
            <div class="space-y-2">
              <div v-for="cat in categories" :key="cat.id" class="flex items-center justify-between rounded-xl border border-slate-200 p-3">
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
                  <button type="button" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" @click="editCategory(cat)"><i class="fa-light fa-pen"></i></button>
                  <button type="button" class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" @click="deleteCategory(cat.id)"><i class="fa-light fa-trash"></i></button>
                </div>
              </div>
            </div>

            <form class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4" @submit.prevent="saveCategory">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-bold text-slate-800">{{ categoryForm.id ? 'Kategori Düzenle' : 'Yeni Kategori' }}</h3>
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

          <template v-else>
            <div class="space-y-2">
              <div v-for="t in types" :key="t.id" class="flex items-center justify-between rounded-xl border border-slate-200 p-3">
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
                  <button type="button" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" @click="editType(t)"><i class="fa-light fa-pen"></i></button>
                  <button type="button" class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" @click="deleteType(t.id)"><i class="fa-light fa-trash"></i></button>
                </div>
              </div>
            </div>

            <form class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4" @submit.prevent="saveType">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-bold text-slate-800">{{ typeForm.id ? 'Tip Düzenle' : 'Yeni Talep Tipi' }}</h3>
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
