<script setup lang="ts">
import {computed, nextTick, reactive, ref, watch} from 'vue';
import {usePage} from '@inertiajs/vue3';
import axios from 'axios';
import {useToast} from 'primevue/usetoast';
import DevNoteEditor from './DevNoteEditor.vue';

type NoteProject = 'seller' | 'panel' | 'all';
type NoteType = 'bug' | 'feature' | 'improvement' | 'todo' | 'note';
type NoteStatus = 'open' | 'in_progress' | 'fixed' | 'completed';
type NotePriority = 'low' | 'normal' | 'high';

type DevNote = {
  id: number;
  author_name: string | null;
  project: NoteProject;
  version: string | null;
  module: string | null;
  title: string | null;
  content: string;
  type: NoteType;
  status: NoteStatus;
  priority: NotePriority;
  is_pinned: boolean;
  visible_in_seller: boolean;
  page_url: string | null;
  fixed_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type Counts = {
  total: number;
  open: number;
  in_progress: number;
  fixed: number;
  completed: number;
  bugs_open: number;
  pinned: number;
};

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'counts-updated', counts: Counts): void;
}>();

const API_BASE = '/dev-notes';
const page = usePage();
const toast = useToast();

const loading = ref(false);
const saving = ref(false);
const optimizing = ref(false);
const previousDraft = ref<{title: string; content: string} | null>(null);
const notes = ref<DevNote[]>([]);
const counts = ref<Counts>({total: 0, open: 0, in_progress: 0, fixed: 0, completed: 0, bugs_open: 0, pinned: 0});
const versionInfo = ref<{latest: string | null; next: string; versions: Array<{version: string; count: number}>}>({
  latest: null,
  next: 'v1.00',
  versions: [],
});
const showVersionManager = ref(false);
const renamingVersion = ref<string | null>(null);
const renameVersionInput = ref('');
const renamingSaving = ref(false);
const searchQuery = ref('');
const activeFilter = ref<'all' | 'open' | 'in_progress' | 'fixed' | 'completed' | 'bug' | 'feature' | 'pinned'>('all');
const contentInputRef = ref<{focus: () => void; getTextLength?: () => number} | null>(null);
const editingId = ref<number | null>(null);

const stripHtml = (value: string) =>
  value
    .replace(/<\s*br\s*\/?>/gi, ' ')
    .replace(/<\/\s*(p|div|li|h[1-6]|tr|blockquote)\s*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const formatNoteContent = (value: string | null | undefined) => {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/<\/?(p|br|strong|b|em|i|u|s|code|pre|blockquote|ul|ol|li)\b/i.test(raw)) {
    return raw;
  }
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
};

const plainContentLength = computed(() => stripHtml(form.content).length);
const hasFormContent = computed(() => plainContentLength.value > 0);
const hasEditContent = computed(() => stripHtml(editForm.content).length > 0);

const typeMeta: Record<NoteType, {label: string; icon: string; chip: string; badge: string; border: string}> = {
  bug: {
    label: 'Sorun / Hata',
    icon: 'pi pi-exclamation-triangle',
    chip: 'bg-rose-50 text-rose-700 ring-rose-200',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200/80',
    border: 'border-l-rose-500',
  },
  feature: {
    label: 'Yeni Özellik / Geliştirme',
    icon: 'pi pi-sparkles',
    chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
    border: 'border-l-emerald-500',
  },
  improvement: {
    label: 'İyileştirme',
    icon: 'pi pi-bolt',
    chip: 'bg-sky-50 text-sky-700 ring-sky-200',
    badge: 'bg-sky-50 text-sky-700 ring-sky-200/80',
    border: 'border-l-sky-500',
  },
  todo: {
    label: 'Yapılacak',
    icon: 'pi pi-check-square',
    chip: 'bg-amber-50 text-amber-700 ring-amber-200',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200/80',
    border: 'border-l-amber-400',
  },
  note: {
    label: 'Not',
    icon: 'pi pi-file-edit',
    chip: 'bg-violet-50 text-violet-700 ring-violet-200',
    badge: 'bg-violet-50 text-violet-700 ring-violet-200/80',
    border: 'border-l-violet-400',
  },
};

const statusMeta: Record<NoteStatus, {label: string; cls: string; dot: string}> = {
  open: {label: 'Açık', cls: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500'},
  in_progress: {label: 'İşlemde', cls: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500'},
  fixed: {label: 'Düzeltildi', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500'},
  completed: {label: 'Tamamlandı', cls: 'bg-teal-50 text-teal-700 ring-teal-200', dot: 'bg-teal-500'},
};

const projectMeta: Record<NoteProject, {label: string; cls: string}> = {
  seller: {label: 'Seller', cls: 'bg-indigo-50 text-indigo-700 ring-indigo-200'},
  panel: {label: 'Panel', cls: 'bg-slate-100 text-slate-700 ring-slate-200'},
  all: {label: 'Tümü', cls: 'bg-cyan-50 text-cyan-700 ring-cyan-200'},
};

const filterTabs: Array<{id: typeof activeFilter.value; label: string}> = [
  {id: 'all', label: 'Tümü'},
  {id: 'open', label: 'Açık'},
  {id: 'in_progress', label: 'İşlemde'},
  {id: 'fixed', label: 'Düzeltildi'},
  {id: 'completed', label: 'Tamamlandı'},
  {id: 'bug', label: 'Sorunlar'},
  {id: 'feature', label: 'Yeni Özellik'},
  {id: 'pinned', label: 'Sabit'},
];

const form = reactive({
  project: 'seller' as NoteProject,
  version: '',
  module: '',
  title: '',
  content: '',
  type: 'bug' as NoteType,
  status: 'open' as NoteStatus,
  priority: 'normal' as NotePriority,
  visible_in_seller: true,
});

const editForm = reactive({
  project: 'seller' as NoteProject,
  version: '',
  module: '',
  title: '',
  content: '',
  type: 'bug' as NoteType,
  status: 'open' as NoteStatus,
  priority: 'normal' as NotePriority,
  visible_in_seller: true,
});

const currentPath = computed(() => String(page.url || '').split('?')[0]);

const filteredNotes = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();

  return notes.value.filter((note) => {
    if (activeFilter.value === 'open' && note.status !== 'open') return false;
    if (activeFilter.value === 'in_progress' && note.status !== 'in_progress') return false;
    if (activeFilter.value === 'fixed' && note.status !== 'fixed') return false;
    if (activeFilter.value === 'completed' && note.status !== 'completed') return false;
    if (activeFilter.value === 'bug' && note.type !== 'bug') return false;
    if (activeFilter.value === 'feature' && note.type !== 'feature') return false;
    if (activeFilter.value === 'pinned' && !note.is_pinned) return false;

    if (!q) return true;
    return (
      (note.title || '').toLowerCase().includes(q) ||
      (note.module || '').toLowerCase().includes(q) ||
      stripHtml(note.content).toLowerCase().includes(q)
    );
  });
});

const emitCounts = (next: Counts) => {
  counts.value = next;
  emit('counts-updated', next);
};

const compareVersionsDesc = (a: string | null | undefined, b: string | null | undefined): number => {
  const va = (a || '').trim().replace(/^v/i, '');
  const vb = (b || '').trim().replace(/^v/i, '');
  if (va === vb) return 0;
  if (!va) return 1;
  if (!vb) return -1;

  const pa = va.split('.').map((p) => Number.parseInt(p, 10));
  const pb = vb.split('.').map((p) => Number.parseInt(p, 10));
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = Number.isNaN(pa[i]) ? 0 : (pa[i] ?? 0);
    const nb = Number.isNaN(pb[i]) ? 0 : (pb[i] ?? 0);
    if (na !== nb) return nb - na;
  }
  return vb.localeCompare(va, 'tr', {numeric: true});
};

const sortNotes = (list: DevNote[]) => {
  const statusRank: Record<NoteStatus, number> = {open: 0, in_progress: 1, fixed: 2, completed: 3};
  const priorityRank: Record<NotePriority, number> = {high: 0, normal: 1, low: 2};
  return [...list].sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
    const vCmp = compareVersionsDesc(a.version, b.version);
    if (vCmp !== 0) return vCmp;
    if (statusRank[a.status] !== statusRank[b.status]) return statusRank[a.status] - statusRank[b.status];
    if (priorityRank[a.priority] !== priorityRank[b.priority]) return priorityRank[a.priority] - priorityRank[b.priority];
    return new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
  });
};

const applyVersionInfo = (info: any, autoFill = false) => {
  if (!info || typeof info !== 'object') return;
  versionInfo.value = {
    latest: typeof info.latest === 'string' ? info.latest : null,
    next: typeof info.next === 'string' && info.next.trim() !== '' ? info.next.trim() : 'v1.00',
    versions: Array.isArray(info.versions) ? info.versions : [],
  };
  if (autoFill) {
    form.version = versionInfo.value.next;
  }
};

const fetchNotes = async () => {
  loading.value = true;
  try {
    const {data} = await axios.get(API_BASE);
    notes.value = Array.isArray(data.notes) ? data.notes : [];
    if (data.counts) emitCounts(data.counts);
    if (data.version_info) applyVersionInfo(data.version_info, true);
  } catch {
    toast.add({
      severity: 'error',
      summary: 'Yüklenemedi',
      detail: 'Geliştirme notları alınırken bir hata oluştu.',
      life: 3200,
    });
  } finally {
    loading.value = false;
  }
};

const createNote = async () => {
  if (!hasFormContent.value || saving.value) return;
  saving.value = true;
  try {
    const {data} = await axios.post(API_BASE, {
      project: form.project,
      version: form.version.trim() || null,
      module: form.module.trim() || null,
      title: form.title.trim() || null,
      content: form.content.trim(),
      type: form.type,
      status: form.status,
      priority: form.priority,
      visible_in_seller: form.visible_in_seller,
      page_url: currentPath.value || null,
    });

    notes.value = sortNotes([data.note, ...notes.value]);
    if (data.counts) emitCounts(data.counts);
    if (data.version_info) applyVersionInfo(data.version_info, true);

    form.module = '';
    form.title = '';
    form.content = '';
    form.status = 'open';
    previousDraft.value = null;

    toast.add({
      severity: 'success',
      summary: 'Kaydedildi',
      detail: form.visible_in_seller
        ? 'Not eklendi ve seller panelinde yayınlanıyor.'
        : 'Not sadece panel içine eklendi.',
      life: 2400,
    });
    nextTick(() => contentInputRef.value?.focus());
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Not kaydedilemedi.', life: 3000});
  } finally {
    saving.value = false;
  }
};

const optimizeContent = async () => {
  if (!hasFormContent.value || optimizing.value) return;
  const rawContent = form.content.trim();

  optimizing.value = true;
  previousDraft.value = {
    title: form.title,
    content: form.content,
  };

  try {
    const {data} = await axios.post(`${API_BASE}/optimize`, {
      content: rawContent,
      title: form.title.trim() || null,
      type: form.type,
      project: form.project,
      version: form.version.trim() || null,
      module: form.module.trim() || null,
    });

    if (typeof data.content === 'string' && data.content.trim() !== '') {
      form.content = data.content.trim();
    }
    if (!form.title.trim() && typeof data.title === 'string' && data.title.trim() !== '') {
      form.title = data.title.trim();
    }

    toast.add({
      severity: 'success',
      summary: 'AI ile iyileştirildi',
      detail: 'Metin mx_ai ile düzenlendi. İsterseniz "Geri Al" ile önceki haline dönebilirsiniz.',
      life: 2800,
    });
    nextTick(() => contentInputRef.value?.focus());
  } catch (err: any) {
    previousDraft.value = null;
    const message = err?.response?.data?.message || 'Metin iyileştirilirken bir hata oluştu.';
    toast.add({
      severity: 'error',
      summary: 'İyileştirme başarısız',
      detail: message,
      life: 3800,
    });
  } finally {
    optimizing.value = false;
  }
};

const restorePreviousDraft = () => {
  if (!previousDraft.value) return;
  form.title = previousDraft.value.title;
  form.content = previousDraft.value.content;
  previousDraft.value = null;
  nextTick(() => contentInputRef.value?.focus());
};

const startEdit = (note: DevNote) => {
  editingId.value = note.id;
  editForm.project = note.project;
  editForm.version = note.version || '';
  editForm.module = note.module || '';
  editForm.title = note.title || '';
  editForm.content = note.content;
  editForm.type = note.type;
  editForm.status = note.status;
  editForm.priority = note.priority;
  editForm.visible_in_seller = note.visible_in_seller;
};

const saveEdit = async (note: DevNote) => {
  if (!hasEditContent.value) return;
  try {
    const {data} = await axios.put(`${API_BASE}/${note.id}`, {
      project: editForm.project,
      version: editForm.version.trim() || null,
      module: editForm.module.trim() || null,
      title: editForm.title.trim() || null,
      content: editForm.content.trim(),
      type: editForm.type,
      status: editForm.status,
      priority: editForm.priority,
      visible_in_seller: editForm.visible_in_seller,
    });

    notes.value = sortNotes(notes.value.map((n) => (n.id === note.id ? data.note : n)));
    if (data.counts) emitCounts(data.counts);
    if (data.version_info) applyVersionInfo(data.version_info, false);
    editingId.value = null;
    toast.add({severity: 'success', summary: 'Güncellendi', detail: 'Not güncellendi.', life: 2000});
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Not güncellenemedi.', life: 3000});
  }
};

const setStatus = async (note: DevNote, status: NoteStatus) => {
  try {
    const {data} = await axios.post(`${API_BASE}/${note.id}/status`, {status});
    notes.value = sortNotes(notes.value.map((n) => (n.id === note.id ? data.note : n)));
    if (data.counts) emitCounts(data.counts);
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Durum değiştirilemedi.', life: 2500});
  }
};

const togglePin = async (note: DevNote) => {
  try {
    const {data} = await axios.post(`${API_BASE}/${note.id}/toggle-pin`);
    notes.value = sortNotes(notes.value.map((n) => (n.id === note.id ? data.note : n)));
    if (data.counts) emitCounts(data.counts);
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Sabitleme güncellenemedi.', life: 2500});
  }
};

const toggleSeller = async (note: DevNote) => {
  try {
    const {data} = await axios.post(`${API_BASE}/${note.id}/toggle-seller`);
    notes.value = sortNotes(notes.value.map((n) => (n.id === note.id ? data.note : n)));
    if (data.counts) emitCounts(data.counts);
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Görünürlük değiştirilemedi.', life: 2500});
  }
};

const deleteNote = async (note: DevNote) => {
  try {
    const {data} = await axios.delete(`${API_BASE}/${note.id}`);
    notes.value = notes.value.filter((n) => n.id !== note.id);
    if (data.counts) emitCounts(data.counts);
    if (data.version_info) applyVersionInfo(data.version_info, false);
    toast.add({severity: 'success', summary: 'Silindi', detail: 'Not kaldırıldı.', life: 2000});
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Not silinemedi.', life: 2500});
  }
};

const startRenameVersion = (version: string) => {
  renamingVersion.value = version;
  renameVersionInput.value = version;
};

const submitRenameVersion = async (oldVersion: string) => {
  const next = renameVersionInput.value.trim();
  if (!next || renamingSaving.value) return;
  if (next === oldVersion) {
    renamingVersion.value = null;
    return;
  }

  renamingSaving.value = true;
  try {
    const {data} = await axios.post(`${API_BASE}/versions/rename`, {
      old_version: oldVersion,
      new_version: next,
    });

    notes.value = notes.value.map((n) => (n.version === oldVersion ? {...n, version: next} : n));
    if (form.version === oldVersion) form.version = next;
    if (data.version_info) applyVersionInfo(data.version_info, false);
    renamingVersion.value = null;

    toast.add({
      severity: 'success',
      summary: 'Sürüm güncellendi',
      detail: data.message || `${oldVersion} → ${next}`,
      life: 2500,
    });
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Güncellenemedi',
      detail: err?.response?.data?.message || 'Sürüm adı değiştirilemedi.',
      life: 3000,
    });
  } finally {
    renamingSaving.value = false;
  }
};

const formatRelative = (value: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Az önce';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} dk önce`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} sa önce`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)} gün önce`;
  return new Intl.DateTimeFormat('tr-TR', {day: '2-digit', month: 'short'}).format(date);
};

const handleTextareaKeydown = (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    createNote();
  }
};

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      fetchNotes();
      nextTick(() => contentInputRef.value?.focus());
    } else {
      editingId.value = null;
    }
  },
  {immediate: true},
);
</script>

<template>
  <Teleport to="body">
    <Transition name="mobix-dev-notes">
      <div v-if="open" class="fixed inset-0 z-[110] flex justify-end">
        <div class="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]" @click="emit('close')" />

        <aside class="relative flex h-full w-full max-w-[500px] flex-col bg-slate-50 shadow-2xl ring-1 ring-slate-900/10">
          <!-- Header -->
          <header class="relative shrink-0 overflow-hidden bg-slate-950 px-5 py-4 text-white">
            <div class="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-violet-500/25 blur-2xl" />
            <div class="pointer-events-none absolute -bottom-12 left-6 h-28 w-28 rounded-full bg-emerald-500/20 blur-2xl" />

            <div class="relative flex items-start justify-between gap-3">
              <div class="flex items-center gap-3">
                <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-violet-300 ring-1 ring-white/10">
                  <i class="pi pi-code text-base" aria-hidden="true" />
                </span>
                <div>
                  <h2 class="text-sm font-bold tracking-tight">Merkezi Geliştirme Notları</h2>
                  <p class="mt-0.5 text-[11px] text-slate-400">Buraya yazılanlar seller.mobix.net.tr paneline yansır</p>
                </div>
              </div>
              <button
                type="button"
                class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
                @click="emit('close')"
              >
                <i class="pi pi-times text-xs" aria-hidden="true" />
              </button>
            </div>

            <div class="relative mt-4 grid grid-cols-5 gap-1.5">
              <div class="rounded-xl bg-white/[0.07] px-2 py-2 ring-1 ring-white/10">
                <p class="text-[9px] text-slate-400">Açık</p>
                <p class="text-sm font-bold text-rose-300">{{ counts.open }}</p>
              </div>
              <div class="rounded-xl bg-white/[0.07] px-2 py-2 ring-1 ring-white/10">
                <p class="text-[9px] text-slate-400">İşlemde</p>
                <p class="text-sm font-bold text-amber-300">{{ counts.in_progress }}</p>
              </div>
              <div class="rounded-xl bg-white/[0.07] px-2 py-2 ring-1 ring-white/10">
                <p class="text-[9px] text-slate-400">Düzeltildi</p>
                <p class="text-sm font-bold text-emerald-300">{{ counts.fixed }}</p>
              </div>
              <div class="rounded-xl bg-white/[0.07] px-2 py-2 ring-1 ring-white/10">
                <p class="text-[9px] text-slate-400">Tamam</p>
                <p class="text-sm font-bold text-teal-300">{{ counts.completed || 0 }}</p>
              </div>
              <div class="rounded-xl bg-white/[0.07] px-2 py-2 ring-1 ring-white/10">
                <p class="text-[9px] text-slate-400">Toplam</p>
                <p class="text-sm font-bold text-white">{{ counts.total }}</p>
              </div>
            </div>
          </header>

          <!-- Composer -->
          <section class="shrink-0 border-b border-slate-200/80 bg-white p-4">
            <div class="flex flex-wrap items-center gap-1.5">
              <button
                v-for="(meta, key) in typeMeta"
                :key="key"
                type="button"
                class="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ring-1 transition"
                :class="form.type === key ? meta.chip : 'bg-slate-50 text-slate-500 ring-slate-200 hover:bg-slate-100'"
                @click="form.type = key"
              >
                <i :class="meta.icon" class="text-[10px]" aria-hidden="true" />
                {{ meta.label }}
              </button>
            </div>

            <div class="mt-2.5 grid grid-cols-3 gap-2">
              <select
                v-model="form.project"
                class="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1.5 text-[11px] font-semibold text-slate-700 focus:border-violet-400 focus:outline-none"
              >
                <option value="seller">Seller Paneli</option>
                <option value="panel">Mobix Panel</option>
                <option value="all">Her İkisi</option>
              </select>
              <div class="relative flex items-center">
                <input
                  v-model="form.version"
                  type="text"
                  list="dev-note-versions"
                  :placeholder="`Oto (${versionInfo.next})`"
                  title="Her yeni girişte otomatik güncellenir; isterseniz elle değiştirebilirsiniz"
                  class="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-2.5 pr-7 text-[11px] font-semibold text-slate-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  class="absolute right-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-violet-50 hover:text-violet-600"
                  :class="showVersionManager ? 'bg-violet-50 text-violet-600' : ''"
                  title="Sürümleri yönet / düzenle"
                  @click="showVersionManager = !showVersionManager"
                >
                  <i class="pi pi-sliders-h text-[10px]" aria-hidden="true" />
                </button>
              </div>
              <input
                v-model="form.module"
                type="text"
                placeholder="Grup (örn. Alt Yapı)"
                class="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-[11px] text-slate-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none"
              />
            </div>

            <datalist id="dev-note-versions">
              <option v-if="versionInfo.next" :value="versionInfo.next" />
              <option v-for="item in versionInfo.versions" :key="item.version" :value="item.version" />
            </datalist>

            <!-- Collapsible Version Manager -->
            <div v-if="showVersionManager" class="mt-2 rounded-xl border border-violet-200/80 bg-violet-50/40 p-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                  <i class="pi pi-tag text-[10px] text-violet-600" aria-hidden="true" />
                  Sürüm Yönetimi
                </div>
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    class="cursor-pointer rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-violet-700 ring-1 ring-violet-200 transition hover:bg-violet-100"
                    @click="form.version = versionInfo.next"
                  >
                    Oto: {{ versionInfo.next }}
                  </button>
                  <button
                    v-if="versionInfo.latest"
                    type="button"
                    class="cursor-pointer rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-100"
                    @click="form.version = versionInfo.latest"
                  >
                    Son: {{ versionInfo.latest }}
                  </button>
                  <button
                    type="button"
                    class="flex h-5 w-5 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-white hover:text-slate-700"
                    title="Kapat"
                    @click="showVersionManager = false"
                  >
                    <i class="pi pi-times text-[9px]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div v-if="versionInfo.versions.length === 0" class="mt-2 text-[10px] text-slate-500">
                Henüz kayıtlı sürüm yok. İlk not otomatik olarak <strong>{{ versionInfo.next }}</strong> ile kaydedilir.
              </div>

              <div v-else class="mt-2 max-h-32 space-y-1 overflow-y-auto pr-0.5">
                <div
                  v-for="item in versionInfo.versions"
                  :key="item.version"
                  class="flex items-center justify-between gap-2 rounded-lg bg-white px-2 py-1 ring-1 ring-slate-200/80"
                >
                  <template v-if="renamingVersion === item.version">
                    <input
                      v-model="renameVersionInput"
                      type="text"
                      class="w-full rounded border border-violet-300 px-1.5 py-0.5 text-[11px] font-semibold focus:outline-none"
                      @keyup.enter="submitRenameVersion(item.version)"
                      @keyup.esc="renamingVersion = null"
                    />
                    <div class="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        :disabled="renamingSaving"
                        class="cursor-pointer rounded bg-violet-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                        @click="submitRenameVersion(item.version)"
                      >
                        Kaydet
                      </button>
                      <button
                        type="button"
                        class="cursor-pointer rounded px-1.5 py-0.5 text-[10px] text-slate-500 hover:bg-slate-100"
                        @click="renamingVersion = null"
                      >
                        İptal
                      </button>
                    </div>
                  </template>
                  <template v-else>
                    <button
                      type="button"
                      class="flex cursor-pointer items-center gap-1.5 text-left text-[11px] font-semibold text-slate-800 hover:text-violet-700"
                      title="Bu sürümü forma seç"
                      @click="form.version = item.version"
                    >
                      <span>{{ item.version }}</span>
                      <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-500">{{ item.count }} not</span>
                    </button>
                    <button
                      type="button"
                      class="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-sky-600"
                      title="Tüm notlarda sürüm adını düzenle"
                      @click="startRenameVersion(item.version)"
                    >
                      <i class="pi pi-pencil text-[9px]" aria-hidden="true" />
                    </button>
                  </template>
                </div>
              </div>
            </div>

            <div class="mt-2 space-y-2">
              <input
                v-model="form.title"
                type="text"
                placeholder="Kısa başlık (örn. Sepet sayfası filtre sorunu)"
                class="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none"
              />
              <DevNoteEditor
                ref="contentInputRef"
                v-model="form.content"
                placeholder="Sorunu, düzeltmeyi veya geliştirme detayını yazın… (Ctrl+Enter)"
                @submit="createNote"
              />
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] text-slate-400">
                  {{ plainContentLength }} karakter
                </span>
                <div class="flex items-center gap-1.5">
                  <button
                    v-if="previousDraft"
                    type="button"
                    class="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-200"
                    @click="restorePreviousDraft"
                  >
                    <i class="pi pi-undo text-[10px]" aria-hidden="true" />
                    Geri Al
                  </button>
                  <button
                    type="button"
                    :disabled="!hasFormContent || optimizing || saving"
                    class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-45"
                    @click="optimizeContent"
                  >
                    <i :class="optimizing ? 'pi pi-spin pi-spinner' : 'pi pi-sparkles'" class="text-[10px]" aria-hidden="true" />
                    {{ optimizing ? 'İyileştiriliyor…' : 'AI ile İyileştir' }}
                  </button>
                </div>
              </div>
            </div>

            <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <select
                  v-model="form.status"
                  class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 focus:outline-none"
                >
                  <option value="open">Durum: Açık</option>
                  <option value="in_progress">Durum: İşlemde</option>
                  <option value="fixed">Durum: Düzeltildi</option>
                  <option value="completed">Durum: Tamamlandı</option>
                </select>
                <select
                  v-model="form.priority"
                  class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 focus:outline-none"
                >
                  <option value="low">Düşük</option>
                  <option value="normal">Normal</option>
                  <option value="high">Yüksek</option>
                </select>
                <label class="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-slate-600">
                  <input v-model="form.visible_in_seller" type="checkbox" class="h-3.5 w-3.5 rounded border-slate-300 text-violet-600" />
                  Seller’da göster
                </label>
              </div>

              <button
                type="button"
                :disabled="!hasFormContent || saving"
                class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-600 disabled:cursor-not-allowed disabled:opacity-45"
                @click="createNote"
              >
                <i :class="saving ? 'pi pi-spin pi-spinner' : 'pi pi-plus'" class="text-[10px]" aria-hidden="true" />
                Ekle
              </button>
            </div>
          </section>

          <!-- Search & Filter -->
          <div class="shrink-0 border-b border-slate-200/80 bg-white/90 px-4 py-3">
            <div class="relative">
              <i class="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400" aria-hidden="true" />
              <input
                v-model="searchQuery"
                type="text"
                placeholder="Başlık, modül veya içerikte ara…"
                class="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none"
              />
            </div>

            <div class="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                v-for="tab in filterTabs"
                :key="tab.id"
                type="button"
                class="shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition"
                :class="activeFilter === tab.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
                @click="activeFilter = tab.id"
              >
                {{ tab.label }}
              </button>
            </div>
          </div>

          <!-- Notes List -->
          <div class="flex-1 space-y-2.5 overflow-y-auto p-4">
            <div v-if="loading" class="flex flex-col items-center justify-center py-12 text-slate-400">
              <i class="pi pi-spin pi-spinner text-xl text-violet-500" aria-hidden="true" />
              <p class="mt-2 text-xs">Notlar yükleniyor…</p>
            </div>

            <div v-else-if="filteredNotes.length === 0" class="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
              <i class="pi pi-inbox text-2xl text-slate-300" aria-hidden="true" />
              <p class="mt-2.5 text-xs font-semibold text-slate-700">Kayıt bulunamadı</p>
              <p class="mt-1 text-[11px] text-slate-400">Yeni bir sorun, düzeltme veya geliştirme notu ekleyin.</p>
            </div>

            <article
              v-for="note in filteredNotes"
              v-else
              :key="note.id"
              class="rounded-xl border border-l-[3px] border-slate-200 bg-white p-3.5 shadow-2xs transition hover:shadow-sm"
              :class="[typeMeta[note.type]?.border || 'border-l-slate-300', note.status === 'fixed' || note.status === 'completed' ? 'opacity-80' : '']"
            >
              <template v-if="editingId === note.id">
                <div class="space-y-2">
                  <div class="grid grid-cols-3 gap-2">
                    <select v-model="editForm.project" class="rounded-lg border border-slate-200 px-2 py-1 text-[11px]">
                      <option value="seller">Seller</option>
                      <option value="panel">Panel</option>
                      <option value="all">Tümü</option>
                    </select>
                    <input v-model="editForm.version" list="dev-note-versions" placeholder="Sürüm (v1.5)" class="rounded-lg border border-slate-200 px-2 py-1 text-[11px]" />
                    <input v-model="editForm.module" placeholder="Grup / Modül" class="rounded-lg border border-slate-200 px-2 py-1 text-[11px]" />
                  </div>
                  <input v-model="editForm.title" placeholder="Başlık" class="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold" />
                  <DevNoteEditor
                    v-model="editForm.content"
                    placeholder="Not detayını düzenleyin… (Ctrl+Enter)"
                    min-height="72px"
                    @submit="saveEdit(note)"
                  />
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex gap-1.5">
                      <select v-model="editForm.type" class="rounded-lg border border-slate-200 px-2 py-1 text-[11px]">
                        <option value="bug">Sorun / Hata</option>
                        <option value="feature">Yeni Özellik / Geliştirme</option>
                        <option value="improvement">İyileştirme</option>
                        <option value="todo">Yapılacak</option>
                        <option value="note">Not</option>
                      </select>
                      <select v-model="editForm.status" class="rounded-lg border border-slate-200 px-2 py-1 text-[11px]">
                        <option value="open">Açık</option>
                        <option value="in_progress">İşlemde</option>
                        <option value="fixed">Düzeltildi</option>
                        <option value="completed">Tamamlandı</option>
                      </select>
                    </div>
                    <div class="flex gap-1.5">
                      <button type="button" class="cursor-pointer rounded-lg px-2.5 py-1 text-[11px] text-slate-500 hover:bg-slate-100" @click="editingId = null">Vazgeç</button>
                      <button type="button" class="cursor-pointer rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-violet-600" @click="saveEdit(note)">Kaydet</button>
                    </div>
                  </div>
                </div>
              </template>

              <template v-else>
                <div class="flex flex-wrap items-center justify-between gap-1.5">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1" :class="typeMeta[note.type]?.badge">
                      <i :class="typeMeta[note.type]?.icon" class="text-[9px]" aria-hidden="true" />
                      {{ typeMeta[note.type]?.label }}
                    </span>
                    <span class="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1" :class="statusMeta[note.status]?.cls">
                      <span class="h-1.5 w-1.5 rounded-full" :class="statusMeta[note.status]?.dot" />
                      {{ statusMeta[note.status]?.label }}
                    </span>
                    <span class="rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1" :class="projectMeta[note.project]?.cls">
                      {{ projectMeta[note.project]?.label }}
                    </span>
                    <span v-if="note.version" class="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {{ note.version }}
                    </span>
                    <span v-if="note.module" class="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {{ note.module }}
                    </span>
                  </div>

                  <span v-if="note.is_pinned" class="text-violet-600" title="Sabitlenmiş">
                    <i class="pi pi-thumbtack text-[10px]" aria-hidden="true" />
                  </span>
                </div>

                <h3 v-if="note.title" class="mt-2 text-xs font-bold text-slate-800">{{ note.title }}</h3>
                <div class="dev-note-rendered mt-1 break-words text-xs leading-5 text-slate-600" v-html="formatNoteContent(note.content)" />

                <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                  <div class="flex items-center gap-2 text-[10px] text-slate-400">
                    <span>{{ formatRelative(note.updated_at || note.created_at) }}</span>
                    <span v-if="note.author_name">· {{ note.author_name }}</span>
                  </div>

                  <div class="flex items-center gap-1">
                    <button
                      v-if="note.status !== 'fixed' && note.status !== 'completed'"
                      type="button"
                      class="cursor-pointer rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                      @click="setStatus(note, 'fixed')"
                    >
                      Düzeltildi
                    </button>
                    <button
                      v-if="note.status !== 'completed'"
                      type="button"
                      class="cursor-pointer rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 ring-1 ring-teal-200 transition hover:bg-teal-100"
                      @click="setStatus(note, 'completed')"
                    >
                      Tamamlandı
                    </button>
                    <button
                      v-if="note.status === 'fixed' || note.status === 'completed'"
                      type="button"
                      class="cursor-pointer rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-200"
                      @click="setStatus(note, 'open')"
                    >
                      Tekrar Aç
                    </button>

                    <button
                      type="button"
                      class="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md transition"
                      :class="note.visible_in_seller ? 'bg-indigo-50 text-indigo-600' : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600'"
                      :title="note.visible_in_seller ? 'Seller panelinde görünüyor (gizle)' : 'Seller panelinde gizli (göster)'"
                      @click="toggleSeller(note)"
                    >
                      <i :class="note.visible_in_seller ? 'pi pi-eye' : 'pi pi-eye-slash'" class="text-[10px]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      class="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md transition"
                      :class="note.is_pinned ? 'bg-violet-50 text-violet-600' : 'text-slate-400 hover:bg-slate-100 hover:text-violet-600'"
                      title="Sabitle"
                      @click="togglePin(note)"
                    >
                      <i class="pi pi-thumbtack text-[10px]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      class="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-sky-600"
                      title="Düzenle"
                      @click="startEdit(note)"
                    >
                      <i class="pi pi-pencil text-[10px]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      class="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Sil"
                      @click="deleteNote(note)"
                    >
                      <i class="pi pi-trash text-[10px]" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </template>
            </article>
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.mobix-dev-notes-enter-active,
.mobix-dev-notes-leave-active {
  transition: opacity 0.2s ease;
}
.mobix-dev-notes-enter-active aside,
.mobix-dev-notes-leave-active aside {
  transition: transform 0.26s cubic-bezier(0.16, 1, 0.3, 1);
}
.mobix-dev-notes-enter-from,
.mobix-dev-notes-leave-to {
  opacity: 0;
}
.mobix-dev-notes-enter-from aside,
.mobix-dev-notes-leave-to aside {
  transform: translateX(100%);
}

:deep(.dev-note-rendered p) {
  margin: 0.2rem 0;
}
:deep(.dev-note-rendered p:first-child) {
  margin-top: 0;
}
:deep(.dev-note-rendered p:last-child) {
  margin-bottom: 0;
}
:deep(.dev-note-rendered ul) {
  list-style-type: disc;
  padding-left: 1.25rem;
  margin: 0.3rem 0;
}
:deep(.dev-note-rendered ol) {
  list-style-type: decimal;
  padding-left: 1.25rem;
  margin: 0.3rem 0;
}
:deep(.dev-note-rendered blockquote) {
  border-left: 2px solid #cbd5e1;
  padding-left: 0.65rem;
  color: #475569;
  margin: 0.3rem 0;
}
:deep(.dev-note-rendered code) {
  background: #f1f5f9;
  border-radius: 0.25rem;
  padding: 0.05rem 0.3rem;
  font-size: 0.7rem;
  color: #7c3aed;
}
:deep(.dev-note-rendered strong) {
  font-weight: 700;
  color: #0f172a;
}
</style>
