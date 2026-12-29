<script setup lang="ts">
import {computed, nextTick, reactive, ref, watch} from 'vue';
import {Head, usePage} from '@inertiajs/vue3';
import axios from 'axios';
import {useToast} from 'primevue/usetoast';
import Paginator, {type PageState} from 'primevue/paginator';
import AdminLayout from '../AdminLayout.vue';
import DevNoteEditor from '../../Components/DevNoteEditor.vue';

defineOptions({layout: AdminLayout});

type NoteProject = 'seller' | 'panel' | 'all';
type NoteType = 'bug' | 'feature' | 'improvement' | 'todo' | 'note';
type NoteStatus = 'open' | 'in_progress' | 'fixed' | 'completed';
type NotePriority = 'low' | 'normal' | 'high';

type DevNoteReply = {
  id: number;
  author_name: string | null;
  status: NoteStatus | null;
  content: string;
  visible_in_seller: boolean;
  created_at: string | null;
};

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
  replies?: DevNoteReply[];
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

type VersionInfo = {
  latest: string | null;
  next: string;
  versions: Array<{version: string; count: number}>;
};

const props = defineProps<{
  notes: DevNote[];
  counts: Counts;
  version_info: VersionInfo;
}>();

const API_BASE = '/dev-notes';
const page = usePage();
const toast = useToast();

const saving = ref(false);
const optimizing = ref(false);
const editOptimizing = ref(false);
const previousDraft = ref<{title: string; content: string} | null>(null);
const previousEditDraft = ref<{title: string; content: string} | null>(null);
const notes = ref<DevNote[]>(Array.isArray(props.notes) ? [...props.notes] : []);
const counts = ref<Counts>({
  total: props.counts?.total ?? 0,
  open: props.counts?.open ?? 0,
  in_progress: props.counts?.in_progress ?? 0,
  fixed: props.counts?.fixed ?? 0,
  completed: props.counts?.completed ?? 0,
  bugs_open: props.counts?.bugs_open ?? 0,
  pinned: props.counts?.pinned ?? 0,
});
const versionInfo = ref<VersionInfo>({
  latest: props.version_info?.latest ?? null,
  next: props.version_info?.next || 'v1.00',
  versions: Array.isArray(props.version_info?.versions) ? props.version_info.versions : [],
});

const showVersionManager = ref(false);
const renamingVersion = ref<string | null>(null);
const renameVersionInput = ref('');
const renamingSaving = ref(false);
const searchQuery = ref('');
const activeFilter = ref<'all' | 'open' | 'in_progress' | 'fixed' | 'completed' | 'bug' | 'feature' | 'pinned'>('all');
const pageFirst = ref(0);
const pageSize = ref(10);
const contentInputRef = ref<{focus: () => void} | null>(null);
const editingId = ref<number | null>(null);
const replyingNoteId = ref<number | null>(null);
const replySaving = ref(false);
const replyOptimizing = ref(false);
const previousReplyDraft = ref<string | null>(null);
const replyForm = reactive({
  content: '',
  status: '' as '' | NoteStatus,
});
const editingReplyId = ref<number | null>(null);
const replyEditSaving = ref(false);
const replyEditOptimizing = ref(false);
const previousReplyEditDraft = ref<string | null>(null);
const replyEditForm = reactive({
  content: '',
  status: '' as '' | NoteStatus,
});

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
  version: versionInfo.value.next,
  module: '',
  title: '',
  content: '',
  type: 'feature' as NoteType,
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
const currentPath = computed(() => String(page.url || '').split('?')[0]);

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
      (note.version || '').toLowerCase().includes(q) ||
      stripHtml(note.content).toLowerCase().includes(q) ||
      (note.replies || []).some((r) => stripHtml(r.content).toLowerCase().includes(q))
    );
  });
});

const paginatedNotes = computed(() =>
  filteredNotes.value.slice(pageFirst.value, pageFirst.value + pageSize.value),
);

const onPageChange = (event: PageState) => {
  pageFirst.value = event.first;
  pageSize.value = event.rows;
};

watch([searchQuery, activeFilter], () => {
  pageFirst.value = 0;
});

watch(
  () => filteredNotes.value.length,
  (total) => {
    if (pageFirst.value >= total && total > 0) {
      pageFirst.value = Math.floor((total - 1) / pageSize.value) * pageSize.value;
    } else if (total === 0) {
      pageFirst.value = 0;
    }
  },
);

const emitCounts = (next: Counts) => {
  counts.value = next;
  window.dispatchEvent(new CustomEvent('mobix:dev-notes-counts', {detail: next}));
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
    toast.add({
      severity: 'error',
      summary: 'İyileştirme başarısız',
      detail: err?.response?.data?.message || 'Metin iyileştirilirken bir hata oluştu.',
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
  previousEditDraft.value = null;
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

const optimizeEditContent = async () => {
  if (!hasEditContent.value || editOptimizing.value) return;
  const rawContent = editForm.content.trim();

  editOptimizing.value = true;
  previousEditDraft.value = {
    title: editForm.title,
    content: editForm.content,
  };

  try {
    const {data} = await axios.post(`${API_BASE}/optimize`, {
      content: rawContent,
      title: editForm.title.trim() || null,
      type: editForm.type,
      project: editForm.project,
      version: editForm.version.trim() || null,
      module: editForm.module.trim() || null,
    });

    if (typeof data.content === 'string' && data.content.trim() !== '') {
      editForm.content = data.content.trim();
    }
    if (!editForm.title.trim() && typeof data.title === 'string' && data.title.trim() !== '') {
      editForm.title = data.title.trim();
    }

    toast.add({
      severity: 'success',
      summary: 'AI ile iyileştirildi',
      detail: 'Düzenlenen metin mx_ai ile yeniden oluşturuldu. "Geri Al" ile önceki haline dönebilirsiniz.',
      life: 2800,
    });
  } catch (err: any) {
    previousEditDraft.value = null;
    toast.add({
      severity: 'error',
      summary: 'İyileştirme başarısız',
      detail: err?.response?.data?.message || 'Metin iyileştirilirken bir hata oluştu.',
      life: 3800,
    });
  } finally {
    editOptimizing.value = false;
  }
};

const restorePreviousEditDraft = () => {
  if (!previousEditDraft.value) return;
  editForm.title = previousEditDraft.value.title;
  editForm.content = previousEditDraft.value.content;
  previousEditDraft.value = null;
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
    previousEditDraft.value = null;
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

const hasReplyContent = computed(() => stripHtml(replyForm.content).length > 0);

const toggleReplyBox = (note: DevNote) => {
  if (replyingNoteId.value === note.id) {
    replyingNoteId.value = null;
    previousReplyDraft.value = null;
    replyForm.content = '';
    replyForm.status = '';
    return;
  }
  replyingNoteId.value = note.id;
  previousReplyDraft.value = null;
  replyForm.content = '';
  replyForm.status = '';
};

const optimizeReplyContent = async (note: DevNote) => {
  if (!hasReplyContent.value || replyOptimizing.value) return;
  replyOptimizing.value = true;
  previousReplyDraft.value = replyForm.content;
  try {
    const {data} = await axios.post(`${API_BASE}/optimize`, {
      content: replyForm.content.trim(),
      title: note.title || null,
      type: note.type,
    });
    if (typeof data.content === 'string' && data.content.trim() !== '') {
      replyForm.content = data.content.trim();
    }
    toast.add({
      severity: 'success',
      summary: 'AI ile iyileştirildi',
      detail: 'Alt not metni düzenlendi.',
      life: 2400,
    });
  } catch (err: any) {
    previousReplyDraft.value = null;
    toast.add({
      severity: 'error',
      summary: 'İyileştirme başarısız',
      detail: err?.response?.data?.message || 'Metin iyileştirilirken bir hata oluştu.',
      life: 3500,
    });
  } finally {
    replyOptimizing.value = false;
  }
};

const submitReply = async (note: DevNote) => {
  if (!hasReplyContent.value || replySaving.value) return;
  replySaving.value = true;
  try {
    const {data} = await axios.post(`${API_BASE}/${note.id}/replies`, {
      content: replyForm.content.trim(),
      status: replyForm.status || null,
    });
    notes.value = sortNotes(notes.value.map((n) => (n.id === note.id ? data.note : n)));
    if (data.counts) emitCounts(data.counts);
    replyForm.content = '';
    replyForm.status = '';
    previousReplyDraft.value = null;
    replyingNoteId.value = null;
    toast.add({severity: 'success', summary: 'Eklendi', detail: 'Güncelleme notu eklendi.', life: 2200});
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Hata',
      detail: err?.response?.data?.message || 'Alt not eklenemedi.',
      life: 3000,
    });
  } finally {
    replySaving.value = false;
  }
};

const deleteReply = async (note: DevNote, reply: DevNoteReply) => {
  try {
    const {data} = await axios.delete(`${API_BASE}/${note.id}/replies/${reply.id}`);
    notes.value = sortNotes(notes.value.map((n) => (n.id === note.id ? data.note : n)));
    if (data.counts) emitCounts(data.counts);
    if (editingReplyId.value === reply.id) {
      editingReplyId.value = null;
      previousReplyEditDraft.value = null;
    }
    toast.add({severity: 'success', summary: 'Silindi', detail: 'Alt not kaldırıldı.', life: 1800});
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Alt not silinemedi.', life: 2500});
  }
};

const hasReplyEditContent = computed(() => stripHtml(replyEditForm.content).length > 0);

const startEditReply = (reply: DevNoteReply) => {
  editingReplyId.value = reply.id;
  previousReplyEditDraft.value = null;
  replyEditForm.content = reply.content;
  replyEditForm.status = reply.status || '';
};

const cancelEditReply = () => {
  editingReplyId.value = null;
  previousReplyEditDraft.value = null;
  replyEditForm.content = '';
  replyEditForm.status = '';
};

const optimizeReplyEditContent = async (note: DevNote) => {
  if (!hasReplyEditContent.value || replyEditOptimizing.value) return;
  replyEditOptimizing.value = true;
  previousReplyEditDraft.value = replyEditForm.content;
  try {
    const {data} = await axios.post(`${API_BASE}/optimize`, {
      content: replyEditForm.content.trim(),
      title: note.title || null,
      type: note.type,
    });
    if (typeof data.content === 'string' && data.content.trim() !== '') {
      replyEditForm.content = data.content.trim();
    }
    toast.add({
      severity: 'success',
      summary: 'AI ile iyileştirildi',
      detail: 'Alt not metni yeniden düzenlendi.',
      life: 2400,
    });
  } catch (err: any) {
    previousReplyEditDraft.value = null;
    toast.add({
      severity: 'error',
      summary: 'İyileştirme başarısız',
      detail: err?.response?.data?.message || 'Metin iyileştirilirken bir hata oluştu.',
      life: 3500,
    });
  } finally {
    replyEditOptimizing.value = false;
  }
};

const saveEditReply = async (note: DevNote, reply: DevNoteReply) => {
  if (!hasReplyEditContent.value || replyEditSaving.value) return;
  replyEditSaving.value = true;
  try {
    const {data} = await axios.put(`${API_BASE}/${note.id}/replies/${reply.id}`, {
      content: replyEditForm.content.trim(),
      status: replyEditForm.status || null,
    });
    notes.value = sortNotes(notes.value.map((n) => (n.id === note.id ? data.note : n)));
    if (data.counts) emitCounts(data.counts);
    cancelEditReply();
    toast.add({severity: 'success', summary: 'Güncellendi', detail: 'Alt not güncellendi.', life: 2000});
  } catch (err: any) {
    toast.add({
      severity: 'error',
      summary: 'Hata',
      detail: err?.response?.data?.message || 'Alt not güncellenemedi.',
      life: 3000,
    });
  } finally {
    replyEditSaving.value = false;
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

    notes.value = sortNotes(notes.value.map((n) => (n.version === oldVersion ? {...n, version: next} : n)));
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
  return new Intl.DateTimeFormat('tr-TR', {day: '2-digit', month: 'short', year: 'numeric'}).format(date);
};
</script>

<template>
  <Head title="Merkezi Geliştirme Notları" />

  <div class="w-full space-y-5 pb-10">
    <!-- Hero Header -->
    <section class="relative overflow-hidden rounded-2xl bg-slate-950 px-6 py-5 text-white shadow-sm">
      <div class="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet-500/25 blur-3xl" />
      <div class="pointer-events-none absolute -bottom-16 left-12 h-40 w-40 rounded-full bg-emerald-500/20 blur-3xl" />

      <div class="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex items-center gap-3.5">
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-violet-300 ring-1 ring-white/10">
            <i class="pi pi-code text-lg" aria-hidden="true" />
          </span>
          <div>
            <h1 class="text-lg font-bold tracking-tight">Merkezi Geliştirme Notları</h1>
            <p class="mt-0.5 text-xs text-slate-400">Buraya yazılanlar seller.mobix.net.tr paneline otomatik yansır</p>
          </div>
        </div>

        <div class="grid grid-cols-5 gap-2 sm:w-auto">
          <div class="rounded-xl bg-white/[0.07] px-3 py-2 text-center ring-1 ring-white/10">
            <p class="text-[10px] text-slate-400">Açık</p>
            <p class="text-lg font-bold leading-tight text-rose-300">{{ counts.open }}</p>
          </div>
          <div class="rounded-xl bg-white/[0.07] px-3 py-2 text-center ring-1 ring-white/10">
            <p class="text-[10px] text-slate-400">İşlemde</p>
            <p class="text-lg font-bold leading-tight text-amber-300">{{ counts.in_progress }}</p>
          </div>
          <div class="rounded-xl bg-white/[0.07] px-3 py-2 text-center ring-1 ring-white/10">
            <p class="text-[10px] text-slate-400">Düzeltildi</p>
            <p class="text-lg font-bold leading-tight text-emerald-300">{{ counts.fixed }}</p>
          </div>
          <div class="rounded-xl bg-white/[0.07] px-3 py-2 text-center ring-1 ring-white/10">
            <p class="text-[10px] text-slate-400">Tamamlandı</p>
            <p class="text-lg font-bold leading-tight text-teal-300">{{ counts.completed || 0 }}</p>
          </div>
          <div class="rounded-xl bg-white/[0.07] px-3 py-2 text-center ring-1 ring-white/10">
            <p class="text-[10px] text-slate-400">Toplam</p>
            <p class="text-lg font-bold leading-tight text-white">{{ counts.total }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Main 2-Column Workspace -->
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
      <!-- Left: Composer -->
      <section class="xl:sticky xl:top-4 xl:col-span-5">
        <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div class="mb-3 flex items-center justify-between gap-2">
            <h2 class="text-sm font-bold text-slate-900">Yeni Not Ekle</h2>
            <span class="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
              Oto sürüm: {{ versionInfo.next }}
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <button
              v-for="(meta, key) in typeMeta"
              :key="key"
              type="button"
              class="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ring-1 transition"
              :class="form.type === key ? meta.chip : 'bg-slate-50 text-slate-500 ring-slate-200 hover:bg-slate-100'"
              @click="form.type = key"
            >
              <i :class="meta.icon" class="text-[10px]" aria-hidden="true" />
              {{ meta.label }}
            </button>
          </div>

          <div class="mt-3 grid grid-cols-3 gap-2">
            <select
              v-model="form.project"
              class="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs font-semibold text-slate-700 focus:border-violet-400 focus:outline-none"
            >
              <option value="seller">Seller Paneli</option>
              <option value="panel">Mobix Panel</option>
              <option value="all">Her İkisi</option>
            </select>
            <div class="relative flex items-center">
              <input
                v-model="form.version"
                type="text"
                list="page-dev-note-versions"
                :placeholder="`Oto (${versionInfo.next})`"
                class="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pl-2.5 pr-8 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                class="absolute right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-violet-50 hover:text-violet-600"
                :class="showVersionManager ? 'bg-violet-50 text-violet-600' : ''"
                title="Sürümleri yönet / düzenle"
                @click="showVersionManager = !showVersionManager"
              >
                <i class="pi pi-sliders-h text-[11px]" aria-hidden="true" />
              </button>
            </div>
            <input
              v-model="form.module"
              type="text"
              placeholder="Grup (örn. Alt Yapı)"
              class="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none"
            />
          </div>

          <datalist id="page-dev-note-versions">
            <option v-if="versionInfo.next" :value="versionInfo.next" />
            <option v-for="item in versionInfo.versions" :key="item.version" :value="item.version" />
          </datalist>

          <!-- Collapsible Version Manager -->
          <div v-if="showVersionManager" class="mt-2.5 rounded-xl border border-violet-200/80 bg-violet-50/40 p-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <i class="pi pi-tag text-[11px] text-violet-600" aria-hidden="true" />
                Sürüm Yönetimi
              </div>
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  class="cursor-pointer rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200 hover:bg-violet-100"
                  @click="form.version = versionInfo.next"
                >
                  Oto: {{ versionInfo.next }}
                </button>
                <button
                  v-if="versionInfo.latest"
                  type="button"
                  class="cursor-pointer rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                  @click="form.version = versionInfo.latest"
                >
                  Son: {{ versionInfo.latest }}
                </button>
                <button
                  type="button"
                  class="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-white hover:text-slate-700"
                  @click="showVersionManager = false"
                >
                  <i class="pi pi-times text-[10px]" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div v-if="versionInfo.versions.length === 0" class="mt-2 text-[11px] text-slate-500">
              Henüz kayıtlı sürüm yok. İlk not otomatik olarak <strong>{{ versionInfo.next }}</strong> ile kaydedilir.
            </div>
            <div v-else class="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
              <div
                v-for="item in versionInfo.versions"
                :key="item.version"
                class="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200/80"
              >
                <template v-if="renamingVersion === item.version">
                  <input
                    v-model="renameVersionInput"
                    type="text"
                    class="w-full rounded border border-violet-300 px-2 py-0.5 text-xs font-semibold focus:outline-none"
                    @keyup.enter="submitRenameVersion(item.version)"
                    @keyup.esc="renamingVersion = null"
                  />
                  <div class="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      :disabled="renamingSaving"
                      class="cursor-pointer rounded bg-violet-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                      @click="submitRenameVersion(item.version)"
                    >
                      Kaydet
                    </button>
                    <button
                      type="button"
                      class="cursor-pointer rounded px-2 py-1 text-[10px] text-slate-500 hover:bg-slate-100"
                      @click="renamingVersion = null"
                    >
                      İptal
                    </button>
                  </div>
                </template>
                <template v-else>
                  <button
                    type="button"
                    class="flex cursor-pointer items-center gap-2 text-left text-xs font-semibold text-slate-800 hover:text-violet-700"
                    @click="form.version = item.version"
                  >
                    <span>{{ item.version }}</span>
                    <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">{{ item.count }} not</span>
                  </button>
                  <button
                    type="button"
                    class="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-sky-600"
                    title="Tüm notlarda sürüm adını düzenle"
                    @click="startRenameVersion(item.version)"
                  >
                    <i class="pi pi-pencil text-[10px]" aria-hidden="true" />
                  </button>
                </template>
              </div>
            </div>
          </div>

          <div class="mt-3 space-y-2.5">
            <input
              v-model="form.title"
              type="text"
              placeholder="Kısa başlık (örn. Robots.txt yönetimi)"
              class="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none"
            />
            <DevNoteEditor
              ref="contentInputRef"
              v-model="form.content"
              min-height="170px"
              placeholder="Sorunu, düzeltmeyi veya geliştirme detayını yazın… (Ctrl+Enter)"
              @submit="createNote"
            />
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] text-slate-400">{{ plainContentLength }} karakter</span>
              <div class="flex items-center gap-1.5">
                <button
                  v-if="previousDraft"
                  type="button"
                  class="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-200"
                  @click="restorePreviousDraft"
                >
                  <i class="pi pi-undo text-[10px]" aria-hidden="true" />
                  Geri Al
                </button>
                <button
                  type="button"
                  :disabled="!hasFormContent || optimizing || saving"
                  class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 ring-1 ring-violet-200 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-45"
                  @click="optimizeContent"
                >
                  <i :class="optimizing ? 'pi pi-spin pi-spinner' : 'pi pi-sparkles'" class="text-[11px]" aria-hidden="true" />
                  {{ optimizing ? 'İyileştiriliyor…' : 'AI ile İyileştir' }}
                </button>
              </div>
            </div>
          </div>

          <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div class="flex flex-wrap items-center gap-2">
              <select
                v-model="form.status"
                class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 focus:outline-none"
              >
                <option value="open">Durum: Açık</option>
                <option value="in_progress">Durum: İşlemde</option>
                <option value="fixed">Durum: Düzeltildi</option>
                <option value="completed">Durum: Tamamlandı</option>
              </select>
              <select
                v-model="form.priority"
                class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 focus:outline-none"
              >
                <option value="low">Düşük</option>
                <option value="normal">Normal</option>
                <option value="high">Yüksek</option>
              </select>
              <label class="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
                <input v-model="form.visible_in_seller" type="checkbox" class="h-4 w-4 rounded border-slate-300 text-violet-600" />
                Seller’da göster
              </label>
            </div>

            <button
              type="button"
              :disabled="!hasFormContent || saving"
              class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-600 disabled:cursor-not-allowed disabled:opacity-45"
              @click="createNote"
            >
              <i :class="saving ? 'pi pi-spin pi-spinner' : 'pi pi-plus'" class="text-[11px]" aria-hidden="true" />
              Ekle
            </button>
          </div>
        </div>
      </section>

      <!-- Right: Notes Feed -->
      <section class="space-y-3 xl:col-span-7">
        <!-- Search & Filter Bar -->
        <div class="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div class="relative">
            <i class="pi pi-search pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400" aria-hidden="true" />
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Başlık, sürüm, modül veya içerikte ara…"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none"
            />
          </div>

          <div class="mt-3 flex flex-wrap gap-1.5">
            <button
              v-for="tab in filterTabs"
              :key="tab.id"
              type="button"
              class="cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition"
              :class="activeFilter === tab.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
              @click="activeFilter = tab.id"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <!-- Empty State -->
        <div v-if="filteredNotes.length === 0" class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <i class="pi pi-inbox text-3xl text-slate-300" aria-hidden="true" />
          <p class="mt-3 text-sm font-semibold text-slate-700">Kayıt bulunamadı</p>
          <p class="mt-1 text-xs text-slate-400">Sol taraftaki editörden yeni bir not ekleyin veya filtreyi değiştirin.</p>
        </div>

        <!-- Notes Cards -->
        <article
          v-for="note in paginatedNotes"
          v-else
          :key="note.id"
          class="rounded-2xl border border-l-4 border-slate-200 bg-white p-5 shadow-2xs transition hover:shadow-sm"
          :class="[typeMeta[note.type]?.border || 'border-l-slate-300', note.status === 'fixed' || note.status === 'completed' ? 'opacity-90' : '']"
        >
          <template v-if="editingId === note.id">
            <div class="space-y-3">
              <div class="grid grid-cols-3 gap-2">
                <select v-model="editForm.project" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                  <option value="seller">Seller</option>
                  <option value="panel">Panel</option>
                  <option value="all">Tümü</option>
                </select>
                <input v-model="editForm.version" list="page-dev-note-versions" placeholder="Sürüm (v1.5)" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
                <input v-model="editForm.module" placeholder="Grup / Modül" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" />
              </div>
              <input v-model="editForm.title" placeholder="Başlık" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold" />
              <DevNoteEditor
                v-model="editForm.content"
                placeholder="Not detayını düzenleyin… (Ctrl+Enter)"
                min-height="120px"
                @submit="saveEdit(note)"
              />
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] text-slate-400">{{ stripHtml(editForm.content).length }} karakter</span>
                <div class="flex items-center gap-1.5">
                  <button
                    v-if="previousEditDraft"
                    type="button"
                    class="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-200"
                    @click="restorePreviousEditDraft"
                  >
                    <i class="pi pi-undo text-[10px]" aria-hidden="true" />
                    Geri Al
                  </button>
                  <button
                    type="button"
                    :disabled="!hasEditContent || editOptimizing"
                    class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-45"
                    @click="optimizeEditContent"
                  >
                    <i :class="editOptimizing ? 'pi pi-spin pi-spinner' : 'pi pi-sparkles'" class="text-[10px]" aria-hidden="true" />
                    {{ editOptimizing ? 'İyileştiriliyor…' : 'AI ile İyileştir' }}
                  </button>
                </div>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <select v-model="editForm.type" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                    <option value="bug">Sorun / Hata</option>
                    <option value="feature">Yeni Özellik / Geliştirme</option>
                    <option value="improvement">İyileştirme</option>
                    <option value="todo">Yapılacak</option>
                    <option value="note">Not</option>
                  </select>
                  <select v-model="editForm.status" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                    <option value="open">Açık</option>
                    <option value="in_progress">İşlemde</option>
                    <option value="fixed">Düzeltildi</option>
                    <option value="completed">Tamamlandı</option>
                  </select>
                  <label class="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                    <input v-model="editForm.visible_in_seller" type="checkbox" class="h-3.5 w-3.5 rounded border-slate-300 text-violet-600" />
                    Seller’da göster
                  </label>
                </div>
                <div class="flex gap-1.5">
                  <button type="button" class="cursor-pointer rounded-lg px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-100" @click="editingId = null; previousEditDraft = null">Vazgeç</button>
                  <button type="button" class="cursor-pointer rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-violet-600" @click="saveEdit(note)">Kaydet</button>
                </div>
              </div>
            </div>
          </template>

          <template v-else>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1" :class="typeMeta[note.type]?.badge">
                  <i :class="typeMeta[note.type]?.icon" class="text-[10px]" aria-hidden="true" />
                  {{ typeMeta[note.type]?.label }}
                </span>
                <span class="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1" :class="statusMeta[note.status]?.cls">
                  <span class="h-1.5 w-1.5 rounded-full" :class="statusMeta[note.status]?.dot" />
                  {{ statusMeta[note.status]?.label }}
                </span>
                <span class="rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1" :class="projectMeta[note.project]?.cls">
                  {{ projectMeta[note.project]?.label }}
                </span>
                <span v-if="note.version" class="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {{ note.version }}
                </span>
                <span v-if="note.module" class="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {{ note.module }}
                </span>
              </div>

              <span v-if="note.is_pinned" class="text-violet-600" title="Sabitlenmiş">
                <i class="pi pi-thumbtack text-xs" aria-hidden="true" />
              </span>
            </div>

            <h3 v-if="note.title" class="mt-3 text-sm font-bold text-slate-900">{{ note.title }}</h3>
            <div class="dev-note-rendered mt-1.5 break-words text-[13px] leading-6 text-slate-600" v-html="formatNoteContent(note.content)" />

            <!-- Replies / Update History Thread -->
            <div v-if="(note.replies?.length || 0) > 0" class="mt-4 space-y-2.5 border-l-2 border-slate-200 pl-3.5">
              <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Güncelleme Geçmişi ({{ note.replies?.length || 0 }})
              </div>
              <div
                v-for="reply in note.replies"
                :key="reply.id"
                class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
              >
                <template v-if="editingReplyId === reply.id">
                  <DevNoteEditor
                    v-model="replyEditForm.content"
                    placeholder="Alt notu düzenleyin… (Ctrl+Enter)"
                    min-height="72px"
                    @submit="saveEditReply(note, reply)"
                  />
                  <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <select
                        v-model="replyEditForm.status"
                        class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 focus:outline-none"
                      >
                        <option value="">Durum etiketi yok</option>
                        <option value="open">Açık</option>
                        <option value="in_progress">İşlemde</option>
                        <option value="fixed">Düzeltildi</option>
                        <option value="completed">Tamamlandı</option>
                      </select>
                      <button
                        v-if="previousReplyEditDraft !== null"
                        type="button"
                        class="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-200"
                        @click="replyEditForm.content = previousReplyEditDraft; previousReplyEditDraft = null"
                      >
                        <i class="pi pi-undo text-[9px]" aria-hidden="true" />
                        Geri Al
                      </button>
                      <button
                        type="button"
                        :disabled="!hasReplyEditContent || replyEditOptimizing || replyEditSaving"
                        class="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-semibold text-violet-700 ring-1 ring-violet-200 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-45"
                        @click="optimizeReplyEditContent(note)"
                      >
                        <i :class="replyEditOptimizing ? 'pi pi-spin pi-spinner' : 'pi pi-sparkles'" class="text-[9px]" aria-hidden="true" />
                        {{ replyEditOptimizing ? 'İyileştiriliyor…' : 'AI ile İyileştir' }}
                      </button>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <button
                        type="button"
                        class="cursor-pointer rounded-lg px-2.5 py-1 text-[11px] text-slate-500 hover:bg-white"
                        @click="cancelEditReply"
                      >
                        Vazgeç
                      </button>
                      <button
                        type="button"
                        :disabled="!hasReplyEditContent || replyEditSaving"
                        class="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-violet-600 disabled:cursor-not-allowed disabled:opacity-45"
                        @click="saveEditReply(note, reply)"
                      >
                        <i :class="replyEditSaving ? 'pi pi-spin pi-spinner' : 'pi pi-check'" class="text-[9px]" aria-hidden="true" />
                        Kaydet
                      </button>
                    </div>
                  </div>
                </template>
                <template v-else>
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                      <span class="font-semibold text-slate-700">{{ reply.author_name || 'Geliştirici' }}</span>
                      <span>· {{ formatRelative(reply.created_at) }}</span>
                      <span
                        v-if="reply.status && statusMeta[reply.status]"
                        class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold ring-1"
                        :class="statusMeta[reply.status].cls"
                      >
                        <span class="h-1 w-1 rounded-full" :class="statusMeta[reply.status].dot" />
                        {{ statusMeta[reply.status].label }}
                      </span>
                    </div>
                    <div class="flex items-center gap-0.5">
                      <button
                        type="button"
                        class="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-sky-50 hover:text-sky-600"
                        title="Alt notu düzenle"
                        @click="startEditReply(reply)"
                      >
                        <i class="pi pi-pencil text-[9px]" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        class="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Alt notu sil"
                        @click="deleteReply(note, reply)"
                      >
                        <i class="pi pi-times text-[9px]" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div class="dev-note-rendered mt-1.5 break-words text-xs leading-5 text-slate-600" v-html="formatNoteContent(reply.content)" />
                </template>
              </div>
            </div>

            <!-- Inline Reply Composer -->
            <div v-if="replyingNoteId === note.id" class="mt-4 rounded-xl border border-violet-200/80 bg-violet-50/30 p-3">
              <DevNoteEditor
                v-model="replyForm.content"
                placeholder="Bu kayıt için güncelleme / alt cevap yazın… (Ctrl+Enter)"
                min-height="80px"
                @submit="submitReply(note)"
              />
              <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <select
                    v-model="replyForm.status"
                    class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 focus:outline-none"
                  >
                    <option value="">Durumu değiştirme</option>
                    <option value="open">Açık yap</option>
                    <option value="in_progress">İşlemde yap</option>
                    <option value="fixed">Düzeltildi yap</option>
                    <option value="completed">Tamamlandı yap</option>
                  </select>
                  <button
                    v-if="previousReplyDraft !== null"
                    type="button"
                    class="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-200"
                    @click="replyForm.content = previousReplyDraft; previousReplyDraft = null"
                  >
                    <i class="pi pi-undo text-[9px]" aria-hidden="true" />
                    Geri Al
                  </button>
                  <button
                    type="button"
                    :disabled="!hasReplyContent || replyOptimizing || replySaving"
                    class="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-semibold text-violet-700 ring-1 ring-violet-200 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-45"
                    @click="optimizeReplyContent(note)"
                  >
                    <i :class="replyOptimizing ? 'pi pi-spin pi-spinner' : 'pi pi-sparkles'" class="text-[9px]" aria-hidden="true" />
                    {{ replyOptimizing ? 'İyileştiriliyor…' : 'AI ile İyileştir' }}
                  </button>
                </div>
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    class="cursor-pointer rounded-lg px-2.5 py-1 text-[11px] text-slate-500 hover:bg-white"
                    @click="toggleReplyBox(note)"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    :disabled="!hasReplyContent || replySaving"
                    class="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-violet-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-45"
                    @click="submitReply(note)"
                  >
                    <i :class="replySaving ? 'pi pi-spin pi-spinner' : 'pi pi-send'" class="text-[9px]" aria-hidden="true" />
                    Alt Not Ekle
                  </button>
                </div>
              </div>
            </div>

            <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div class="flex items-center gap-2 text-[11px] text-slate-400">
                <span>{{ formatRelative(note.updated_at || note.created_at) }}</span>
                <span v-if="note.author_name">· {{ note.author_name }}</span>
              </div>

              <div class="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  class="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ring-1 transition"
                  :class="replyingNoteId === note.id ? 'bg-violet-600 text-white ring-violet-600' : 'bg-violet-50 text-violet-700 ring-violet-200 hover:bg-violet-100'"
                  @click="toggleReplyBox(note)"
                >
                  <i class="pi pi-comment text-[10px]" aria-hidden="true" />
                  Alt Not
                  <span v-if="(note.replies?.length || 0) > 0" class="rounded bg-white/80 px-1 text-[10px] font-bold text-violet-700">
                    {{ note.replies?.length }}
                  </span>
                </button>
                <button
                  v-if="note.status !== 'fixed' && note.status !== 'completed'"
                  type="button"
                  class="cursor-pointer rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                  @click="setStatus(note, 'fixed')"
                >
                  Düzeltildi
                </button>
                <button
                  v-if="note.status !== 'completed'"
                  type="button"
                  class="cursor-pointer rounded-md bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700 ring-1 ring-teal-200 transition hover:bg-teal-100"
                  @click="setStatus(note, 'completed')"
                >
                  Tamamlandı
                </button>
                <button
                  v-if="note.status === 'fixed' || note.status === 'completed'"
                  type="button"
                  class="cursor-pointer rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-200"
                  @click="setStatus(note, 'open')"
                >
                  Tekrar Aç
                </button>

                <button
                  type="button"
                  class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition"
                  :class="note.visible_in_seller ? 'bg-indigo-50 text-indigo-600' : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600'"
                  :title="note.visible_in_seller ? 'Seller panelinde görünüyor (gizle)' : 'Seller panelinde gizli (göster)'"
                  @click="toggleSeller(note)"
                >
                  <i :class="note.visible_in_seller ? 'pi pi-eye' : 'pi pi-eye-slash'" class="text-xs" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition"
                  :class="note.is_pinned ? 'bg-violet-50 text-violet-600' : 'text-slate-400 hover:bg-slate-100 hover:text-violet-600'"
                  title="Sabitle"
                  @click="togglePin(note)"
                >
                  <i class="pi pi-thumbtack text-xs" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-sky-600"
                  title="Düzenle"
                  @click="startEdit(note)"
                >
                  <i class="pi pi-pencil text-xs" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title="Sil"
                  @click="deleteNote(note)"
                >
                  <i class="pi pi-trash text-xs" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>
        </article>

        <!-- PrimeVue Pagination -->
        <div
          v-if="filteredNotes.length > 0"
          class="rounded-2xl border border-slate-200/90 bg-white px-3 py-2 shadow-2xs sm:px-4"
        >
          <Paginator
            :first="pageFirst"
            :rows="pageSize"
            :totalRecords="filteredNotes.length"
            :rowsPerPageOptions="[10, 20, 50]"
            template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown CurrentPageReport"
            currentPageReportTemplate="{first} - {last} arası gösteriliyor (Toplam: {totalRecords})"
            class="!bg-transparent"
            @page="onPageChange"
          />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
:deep(.dev-note-rendered p) {
  margin: 0.25rem 0;
}
:deep(.dev-note-rendered p:first-child) {
  margin-top: 0;
}
:deep(.dev-note-rendered p:last-child) {
  margin-bottom: 0;
}
:deep(.dev-note-rendered ul) {
  list-style-type: disc;
  padding-left: 1.35rem;
  margin: 0.35rem 0;
}
:deep(.dev-note-rendered ol) {
  list-style-type: decimal;
  padding-left: 1.35rem;
  margin: 0.35rem 0;
}
:deep(.dev-note-rendered blockquote) {
  border-left: 3px solid #cbd5e1;
  padding-left: 0.75rem;
  color: #475569;
  margin: 0.35rem 0;
}
:deep(.dev-note-rendered code) {
  background: #f1f5f9;
  border-radius: 0.25rem;
  padding: 0.08rem 0.35rem;
  font-size: 0.85em;
  color: #7c3aed;
}
:deep(.dev-note-rendered strong) {
  font-weight: 700;
  color: #0f172a;
}
</style>
