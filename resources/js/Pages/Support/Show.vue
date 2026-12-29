<script setup lang="ts">
import {computed, nextTick, ref} from 'vue';
import {Head, Link, router} from '@inertiajs/vue3';
import axios from 'axios';
import {useToast} from 'primevue/usetoast';
import AdminLayout from '../AdminLayout.vue';
import DevNoteEditor from '../../Components/DevNoteEditor.vue';

defineOptions({layout: AdminLayout});

type Attachment = {
  id: number;
  original_name: string;
  extension: string;
  mime_type: string | null;
  size: number;
  is_image: boolean;
  uploaded_by_type: string;
  uploaded_by_name: string | null;
  created_at: string | null;
  download_url: string;
  preview_url: string;
};

type Message = {
  id: number;
  sender_type: 'customer' | 'staff' | 'system';
  sender_id: number | null;
  sender_name: string | null;
  message: string;
  is_internal: boolean;
  created_at: string | null;
  attachments: Attachment[];
};

type TicketDetail = {
  id: number;
  ticket_no: string;
  subject: string;
  message: string;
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
  last_reply_by: string | null;
  last_reply_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  category: {id: number; name: string; slug: string; icon: string | null; color: string | null} | null;
  type: {id: number; name: string; slug: string; icon: string | null; color: string | null} | null;
  initial_attachments: Attachment[];
  all_attachments: Attachment[];
  messages: Message[];
};

const props = defineProps<{
  ticket: TicketDetail;
  staffUsers: Array<{id: number; name: string; email: string}>;
  statusLabels: Record<string, string>;
  priorityLabels: Record<string, string>;
  allowedExtensions: string[];
}>();

const toast = useToast();
const ticket = ref<TicketDetail>(props.ticket);
const replyText = ref('');
const isInternal = ref(false);
const replyStatus = ref<number | ''>('');
const replyFiles = ref<File[]>([]);
const dragOver = ref(false);
const sending = ref(false);
const optimizing = ref(false);
const previousReplyDraft = ref<string | null>(null);
const lightboxImage = ref<{url: string; name: string} | null>(null);

const acceptAttr = computed(() => props.allowedExtensions.map((e) => '.' + e).join(','));

function stripHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatMessageHtml(value: string | null | undefined): string {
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
}

const replyPlainLength = computed(() => stripHtml(replyText.value).length);
const sortedMessages = computed(() =>
  [...(ticket.value.messages || [])].sort((a, b) => {
    const timeDiff = new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    return timeDiff !== 0 ? timeDiff : (b.id - a.id);
  }),
);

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
    if (replyFiles.value.length >= 10) {
      toast.add({severity: 'warn', summary: 'Limit', detail: 'En fazla 10 dosya ekleyebilirsiniz.', life: 3000});
      break;
    }
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!props.allowedExtensions.includes(ext)) {
      toast.add({severity: 'warn', summary: 'Desteklenmeyen Dosya', detail: `${file.name} desteklenmiyor.`, life: 3500});
      continue;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.add({severity: 'warn', summary: 'Boyut Aşıldı', detail: `${file.name} 15 MB sınırını aşıyor.`, life: 3500});
      continue;
    }
    replyFiles.value.push(file);
  }
}

function removeFile(idx: number) {
  replyFiles.value.splice(idx, 1);
}

async function sendReply() {
  if (replyPlainLength.value === 0) {
    toast.add({severity: 'warn', summary: 'Boş Mesaj', detail: 'Lütfen bir yanıt metni yazın.', life: 2500});
    return;
  }

  sending.value = true;
  try {
    const fd = new FormData();
    fd.append('message', replyText.value);
    fd.append('is_internal', isInternal.value ? '1' : '0');
    if (replyStatus.value) fd.append('new_status', String(replyStatus.value));
    replyFiles.value.forEach((f) => fd.append('files[]', f));

    const {data} = await axios.post(`/support/detail/${ticket.value.id}/reply`, fd, {
      headers: {'Content-Type': 'multipart/form-data'},
    });

    ticket.value = data.ticket;
    replyText.value = '';
    previousReplyDraft.value = null;
    replyFiles.value = [];
    replyStatus.value = '';
    isInternal.value = false;
    toast.add({severity: 'success', summary: 'Başarılı', detail: data.message, life: 2500});

    await nextTick();
  } catch (err: any) {
    toast.add({severity: 'error', summary: 'Hata', detail: err?.response?.data?.message || 'Yanıt gönderilemedi.', life: 4000});
  } finally {
    sending.value = false;
  }
}

async function optimizeReplyWithAi() {
  if (replyPlainLength.value < 3 || optimizing.value || sending.value) return;
  const raw = replyText.value.trim();

  optimizing.value = true;
  previousReplyDraft.value = replyText.value;

  try {
    const {data} = await axios.post(`/support/detail/${ticket.value.id}/ai-optimize`, {
      message: raw,
      is_internal: isInternal.value,
      tone: 'professional',
    });

    if (typeof data.message === 'string' && data.message.trim() !== '') {
      replyText.value = data.message.trim();
      toast.add({
        severity: 'success',
        summary: 'AI ile İyileştirildi',
        detail: 'Yanıtınız düzenlendi. İsterseniz "Geri Al" ile eski haline dönebilirsiniz.',
        life: 3200,
      });
    }
  } catch (err: any) {
    previousReplyDraft.value = null;
    toast.add({
      severity: 'error',
      summary: 'AI Hatası',
      detail: err?.response?.data?.message || 'Yanıt AI ile iyileştirilemedi.',
      life: 4000,
    });
  } finally {
    optimizing.value = false;
  }
}

function undoAiReply() {
  if (previousReplyDraft.value === null) return;
  replyText.value = previousReplyDraft.value;
  previousReplyDraft.value = null;
  toast.add({severity: 'info', summary: 'Geri Alındı', detail: 'Önceki taslak geri yüklendi.', life: 2200});
}

async function changeStatus(newStatus: number) {
  try {
    const {data} = await axios.post(`/support/detail/${ticket.value.id}/status`, {status: newStatus});
    ticket.value = data.ticket;
    toast.add({severity: 'success', summary: 'Güncellendi', detail: data.message, life: 2500});
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Durum güncellenemedi.', life: 3000});
  }
}

async function changePriority(newPriority: string) {
  try {
    const {data} = await axios.post(`/support/detail/${ticket.value.id}/priority`, {priority: newPriority});
    ticket.value.priority = data.priority;
    ticket.value.priority_label = props.priorityLabels[data.priority] || data.priority;
    toast.add({severity: 'success', summary: 'Güncellendi', detail: data.message, life: 2500});
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Öncelik güncellenemedi.', life: 3000});
  }
}

async function changeAssignee(userId: number | null) {
  try {
    const {data} = await axios.post(`/support/detail/${ticket.value.id}/assign`, {assigned_user_id: userId});
    ticket.value.assigned_user_id = data.assigned_user_id;
    ticket.value.assigned_user_name = data.assigned_user_name;
    toast.add({severity: 'success', summary: 'Atandı', detail: data.message, life: 2500});
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Atama yapılamadı.', life: 3000});
  }
}

async function deleteTicket() {
  if (!window.confirm('Bu destek talebini silmek istediğinize emin misiniz?')) return;
  try {
    await axios.delete(`/support/detail/${ticket.value.id}`);
    toast.add({severity: 'success', summary: 'Silindi', detail: 'Destek talebi silindi.', life: 2500});
    router.visit(`/support/${ticket.value.status || 1}`);
  } catch {
    toast.add({severity: 'error', summary: 'Hata', detail: 'Talep silinemedi.', life: 3000});
  }
}

function fileIcon(ext: string): {icon: string; color: string} {
  const e = (ext || '').toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(e)) return {icon: 'fa-light fa-file-image', color: 'text-indigo-500'};
  if (e === 'pdf') return {icon: 'fa-light fa-file-pdf', color: 'text-rose-500'};
  if (['xls', 'xlsx', 'csv'].includes(e)) return {icon: 'fa-light fa-file-excel', color: 'text-emerald-600'};
  if (['doc', 'docx'].includes(e)) return {icon: 'fa-light fa-file-word', color: 'text-sky-600'};
  if (['ppt', 'pptx'].includes(e)) return {icon: 'fa-light fa-file-powerpoint', color: 'text-orange-500'};
  if (['zip', 'rar'].includes(e)) return {icon: 'fa-light fa-file-zipper', color: 'text-amber-600'};
  return {icon: 'fa-light fa-file-lines', color: 'text-slate-500'};
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatDate(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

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

function statusBadge(status: number): string {
  switch (status) {
    case 1: return 'bg-amber-50 text-amber-700 border-amber-200';
    case 2: return 'bg-sky-50 text-sky-700 border-sky-200';
    case 3: return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    default: return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}
</script>

<template>
  <Head :title="`${ticket.ticket_no} - ${ticket.subject}`" />

  <div class="mx-auto max-w-[1440px] space-y-5 p-4 md:p-6">
    <!-- Top Bar -->
    <div class="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-start gap-3">
        <Link
          :href="`/support/${ticket.status || 1}`"
          class="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
        >
          <i class="fa-light fa-arrow-left"></i>
        </Link>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-mono text-xs font-bold text-indigo-600">{{ ticket.ticket_no }}</span>
            <span class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold" :class="statusBadge(ticket.status)">
              {{ ticket.status_label }}
            </span>
            <span v-if="ticket.category" class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold" :class="colorBadgeClass(ticket.category.color)">
              <i :class="ticket.category.icon || 'fa-light fa-folder'"></i>
              {{ ticket.category.name }}
            </span>
            <span v-if="ticket.type" class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium" :class="colorBadgeClass(ticket.type.color)">
              <i :class="ticket.type.icon || 'fa-light fa-tag'"></i>
              {{ ticket.type.name }}
            </span>
          </div>
          <h1 class="mt-1 text-lg font-bold text-slate-900">{{ ticket.subject }}</h1>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          v-if="ticket.status !== 2"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-100"
          @click="changeStatus(2)"
        >
          <i class="fa-light fa-spinner-scale"></i> İşleme Al
        </button>
        <button
          v-if="ticket.status !== 3"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
          @click="changeStatus(3)"
        >
          <i class="fa-light fa-circle-check"></i> Tamamlandı
        </button>
        <button
          v-if="ticket.status !== 4"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
          @click="changeStatus(4)"
        >
          <i class="fa-light fa-circle-xmark"></i> İptal
        </button>
      </div>
    </div>

    <!-- Main Grid -->
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <!-- Left: Composer + Conversation Thread (Newest First) -->
      <div class="space-y-4 lg:col-span-8">
        <!-- Reply Composer -->
        <div
          class="rounded-2xl border p-5 shadow-sm transition"
          :class="isInternal
            ? 'border-amber-300 bg-amber-50/40'
            : 'border-slate-200/80 bg-white'"
        >
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div class="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
                :class="!isInternal ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'"
                @click="isInternal = false"
              >
                <i class="fa-light fa-reply mr-1"></i> Müşteriye Yanıt
              </button>
              <button
                type="button"
                class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
                :class="isInternal ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'"
                @click="isInternal = true"
              >
                <i class="fa-light fa-note-sticky mr-1"></i> İç Not (Gizli)
              </button>
            </div>

            <select
              v-model="replyStatus"
              class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">Durumu koru (gerekirse İşlemde yap)</option>
              <option :value="1">Yanıtla ve Bekleyen yap</option>
              <option :value="2">Yanıtla ve İşlemde yap</option>
              <option :value="3">Yanıtla ve Tamamlandı yap</option>
              <option :value="4">Yanıtla ve İptal yap</option>
            </select>
          </div>

          <DevNoteEditor
            v-model="replyText"
            min-height="130px"
            :placeholder="isInternal ? 'Sadece destek ekibinin görebileceği iç notunuzu yazın... (Ctrl+Enter)' : 'Müşteriye gönderilecek yanıtınızı yazın... (Ctrl+Enter)'"
            @submit="sendReply"
          />

          <!-- Drag & Drop Attachments -->
          <div
            class="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 text-xs transition"
            :class="dragOver ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 bg-slate-50/70 hover:border-indigo-400'"
            @dragover.prevent="dragOver = true"
            @dragleave.prevent="dragOver = false"
            @drop.prevent="onDropFiles"
            @click="($refs.replyFileInput as HTMLInputElement)?.click()"
          >
            <div class="flex items-center gap-2 text-slate-600">
              <i class="fa-light fa-paperclip text-base text-indigo-500"></i>
              <span>Dosya eklemek için sürükleyin veya tıklayın (JPG, PNG, PDF, Excel, Word...)</span>
            </div>
            <span class="shrink-0 rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 shadow-sm">Maks. 15 MB</span>
            <input ref="replyFileInput" type="file" multiple :accept="acceptAttr" class="hidden" @change="onFilesSelected" />
          </div>

          <div v-if="replyFiles.length" class="mt-2.5 flex flex-wrap gap-2">
            <div
              v-for="(file, idx) in replyFiles"
              :key="idx"
              class="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
            >
              <i class="fa-light fa-paperclip text-indigo-500"></i>
              <span class="max-w-[180px] truncate">{{ file.name }}</span>
              <span class="text-[10px] text-slate-400">{{ formatBytes(file.size) }}</span>
              <button type="button" class="text-slate-400 hover:text-rose-500" @click="removeFile(idx)">
                <i class="fa-light fa-xmark"></i>
              </button>
            </div>
          </div>

          <div class="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                :disabled="optimizing || sending || replyPlainLength < 3"
                class="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
                @click="optimizeReplyWithAi"
              >
                <i v-if="optimizing" class="fa-light fa-spinner-third fa-spin"></i>
                <i v-else class="fa-light fa-sparkles"></i>
                {{ optimizing ? 'İyileştiriliyor...' : 'AI ile İyileştir' }}
              </button>

              <button
                v-if="previousReplyDraft !== null"
                type="button"
                :disabled="optimizing || sending"
                class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                @click="undoAiReply"
              >
                <i class="fa-light fa-rotate-left"></i>
                Geri Al
              </button>
            </div>

            <button
              type="button"
              :disabled="sending || optimizing"
              class="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:opacity-60"
              :class="isInternal ? 'bg-amber-600 hover:bg-amber-500' : 'bg-indigo-600 hover:bg-indigo-500'"
              @click="sendReply"
            >
              <i v-if="sending" class="fa-light fa-spinner-third fa-spin"></i>
              <i v-else :class="isInternal ? 'fa-light fa-note-sticky' : 'fa-light fa-paper-plane'"></i>
              {{ isInternal ? 'İç Not Ekle' : 'Yanıtı Gönder' }}
            </button>
          </div>
        </div>

        <!-- Thread Messages (Newest First) -->
        <template v-for="msg in sortedMessages" :key="msg.id">
          <!-- System Log -->
          <div v-if="msg.sender_type === 'system'" class="flex items-center gap-3 px-2 py-1">
            <div class="h-px flex-1 bg-slate-200"></div>
            <div class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-500">
              <i class="fa-light fa-circle-info"></i>
              <span>{{ msg.sender_name }}: {{ msg.message }}</span>
              <span class="opacity-60">· {{ formatDate(msg.created_at) }}</span>
            </div>
            <div class="h-px flex-1 bg-slate-200"></div>
          </div>

          <!-- Internal Note -->
          <div v-else-if="msg.is_internal" class="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/70 p-4">
            <div class="mb-2 flex items-center justify-between">
              <div class="flex items-center gap-2">
                <i class="fa-light fa-note-sticky text-amber-600"></i>
                <span class="text-xs font-bold text-amber-800">{{ msg.sender_name || 'Yetkili' }}</span>
                <span class="rounded-full bg-amber-200/70 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                  İç Not · Müşteri görmez
                </span>
              </div>
              <span class="text-[11px] text-amber-700/70">{{ formatDate(msg.created_at) }}</span>
            </div>
            <div class="support-msg-prose break-words text-sm text-amber-950" v-html="formatMessageHtml(msg.message)"></div>
          </div>

          <!-- Normal Customer / Staff Reply -->
          <div
            v-else
            class="rounded-2xl border p-5 shadow-sm"
            :class="msg.sender_type === 'staff'
              ? 'border-indigo-200/90 bg-indigo-50/40'
              : 'border-slate-200/80 bg-white'"
          >
            <div class="mb-3 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5">
                <div
                  class="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold"
                  :class="msg.sender_type === 'staff'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-200 text-slate-700'"
                >
                  {{ (msg.sender_name || '?').charAt(0).toUpperCase() }}
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <span class="text-sm font-bold text-slate-900">{{ msg.sender_name || (msg.sender_type === 'staff' ? 'Destek Ekibi' : 'Müşteri') }}</span>
                    <span
                      class="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      :class="msg.sender_type === 'staff'
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-slate-100 text-slate-600'"
                    >
                      {{ msg.sender_type === 'staff' ? 'Destek Ekibi' : 'Bayi' }}
                    </span>
                  </div>
                  <div class="text-[11px] text-slate-400">{{ formatDate(msg.created_at) }}</div>
                </div>
              </div>
            </div>

            <div class="support-msg-prose break-words text-sm leading-relaxed text-slate-700" v-html="formatMessageHtml(msg.message)"></div>

            <div v-if="msg.attachments.length" class="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div v-for="att in msg.attachments" :key="att.id" class="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div v-if="att.is_image" class="cursor-pointer" @click="lightboxImage = {url: att.preview_url, name: att.original_name}">
                  <img :src="att.preview_url" :alt="att.original_name" class="h-32 w-full object-cover" />
                </div>
                <div class="flex items-center justify-between gap-2 px-3 py-2">
                  <div class="flex min-w-0 items-center gap-2">
                    <i :class="[fileIcon(att.extension).icon, fileIcon(att.extension).color, 'text-base']"></i>
                    <div class="min-w-0">
                      <div class="truncate text-xs font-medium text-slate-700">{{ att.original_name }}</div>
                      <div class="text-[10px] text-slate-400">{{ formatBytes(att.size) }}</div>
                    </div>
                  </div>
                  <a :href="att.download_url" class="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" title="İndir">
                    <i class="fa-light fa-download"></i>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </template>

        <!-- Initial Ticket Message -->
        <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div class="mb-3 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div class="flex items-center gap-3">
              <div class="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
                {{ (ticket.sender_name || ticket.sender_company || 'M').charAt(0).toUpperCase() }}
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-sm font-bold text-slate-900">{{ ticket.sender_name || 'Müşteri' }}</span>
                  <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {{ ticket.sender_company || 'Talep Sahibi' }}
                  </span>
                </div>
                <div class="text-xs text-slate-400">{{ formatDate(ticket.created_at) }}</div>
              </div>
            </div>
            <span class="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500">İlk Mesaj</span>
          </div>

          <div class="support-msg-prose break-words text-sm leading-relaxed text-slate-700" v-html="formatMessageHtml(ticket.message)"></div>

          <!-- Initial Attachments -->
          <div v-if="ticket.initial_attachments.length" class="mt-4 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div v-for="att in ticket.initial_attachments" :key="att.id" class="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 transition hover:border-indigo-300">
              <div v-if="att.is_image" class="cursor-pointer" @click="lightboxImage = {url: att.preview_url, name: att.original_name}">
                <img :src="att.preview_url" :alt="att.original_name" class="h-36 w-full object-cover transition group-hover:scale-[1.02]" />
              </div>
              <div class="flex items-center justify-between gap-2 px-3 py-2">
                <div class="flex min-w-0 items-center gap-2">
                  <i :class="[fileIcon(att.extension).icon, fileIcon(att.extension).color, 'text-lg']"></i>
                  <div class="min-w-0">
                    <div class="truncate text-xs font-medium text-slate-700">{{ att.original_name }}</div>
                    <div class="text-[10px] text-slate-400">{{ att.extension.toUpperCase() }} · {{ formatBytes(att.size) }}</div>
                  </div>
                </div>
                <a :href="att.download_url" class="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-indigo-600" title="İndir">
                  <i class="fa-light fa-download"></i>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Right Sidebar: Details -->
      <div class="space-y-4 lg:col-span-4">
        <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h2 class="mb-4 text-sm font-bold text-slate-900">Talep Bilgileri</h2>

          <div class="space-y-3.5 text-sm">
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-500">Durum</label>
              <select
                :value="ticket.status"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none focus:border-indigo-500"
                @change="changeStatus(Number(($event.target as HTMLSelectElement).value))"
              >
                <option :value="1">Bekleyen</option>
                <option :value="2">İşlemde</option>
                <option :value="3">Tamamlanan</option>
                <option :value="4">İptal</option>
              </select>
            </div>

            <div>
              <label class="mb-1 block text-xs font-medium text-slate-500">Öncelik</label>
              <select
                :value="ticket.priority"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none focus:border-indigo-500"
                @change="changePriority(($event.target as HTMLSelectElement).value)"
              >
                <option value="low">Düşük</option>
                <option value="normal">Normal</option>
                <option value="high">Yüksek</option>
                <option value="urgent">Acil</option>
              </select>
            </div>

            <div>
              <label class="mb-1 block text-xs font-medium text-slate-500">Atanan Personel</label>
              <select
                :value="ticket.assigned_user_id ?? ''"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none focus:border-indigo-500"
                @change="changeAssignee(($event.target as HTMLSelectElement).value ? Number(($event.target as HTMLSelectElement).value) : null)"
              >
                <option value="">Atanmamış</option>
                <option v-for="u in staffUsers" :key="u.id" :value="u.id">{{ u.name }}</option>
              </select>
            </div>

            <div class="space-y-2 border-t border-slate-100 pt-3.5 text-xs">
              <div class="flex justify-between gap-2">
                <span class="text-slate-500">Firma / Bayi</span>
                <span class="truncate font-semibold text-slate-800">{{ ticket.sender_company || '-' }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500">Gönderen</span>
                <span class="font-medium text-slate-800">{{ ticket.sender_name || '-' }}</span>
              </div>
              <div v-if="ticket.sender_email" class="flex justify-between gap-2">
                <span class="text-slate-500">E-posta</span>
                <span class="truncate font-medium text-slate-800">{{ ticket.sender_email }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500">Oluşturulma</span>
                <span class="font-medium text-slate-700">{{ formatDate(ticket.created_at) }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500">Son Hareket</span>
                <span class="font-medium text-slate-700">{{ formatDate(ticket.last_reply_at || ticket.updated_at) }}</span>
              </div>
              <div v-if="ticket.resolved_at" class="flex justify-between gap-2">
                <span class="text-slate-500">Çözümlenme</span>
                <span class="font-medium text-emerald-600">{{ formatDate(ticket.resolved_at) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- All Attachments -->
        <div v-if="ticket.all_attachments.length" class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h2 class="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <i class="fa-light fa-paperclip text-indigo-500"></i>
            Tüm Ekler ({{ ticket.all_attachments.length }})
          </h2>
          <div class="space-y-2">
            <a
              v-for="att in ticket.all_attachments"
              :key="att.id"
              :href="att.download_url"
              class="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 transition hover:border-indigo-200 hover:bg-indigo-50/40"
            >
              <div class="flex min-w-0 items-center gap-2.5">
                <i :class="[fileIcon(att.extension).icon, fileIcon(att.extension).color, 'text-lg']"></i>
                <div class="min-w-0">
                  <div class="truncate text-xs font-medium text-slate-700">{{ att.original_name }}</div>
                  <div class="text-[10px] text-slate-400">{{ formatBytes(att.size) }} · {{ att.uploaded_by_name }}</div>
                </div>
              </div>
              <i class="fa-light fa-download text-xs text-slate-400"></i>
            </a>
          </div>
        </div>

        <!-- Danger Zone -->
        <div class="rounded-2xl border border-rose-200/70 bg-white p-4 shadow-sm">
          <button
            type="button"
            class="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            @click="deleteTicket"
          >
            <i class="fa-light fa-trash"></i>
            Talebi Sil
          </button>
        </div>
      </div>
    </div>

    <!-- Image Lightbox -->
    <div v-if="lightboxImage" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" @click="lightboxImage = null">
      <div class="relative max-h-[90vh] max-w-5xl" @click.stop>
        <button type="button" class="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-700 shadow-lg hover:bg-slate-100" @click="lightboxImage = null">
          <i class="fa-light fa-xmark text-lg"></i>
        </button>
        <img :src="lightboxImage.url" :alt="lightboxImage.name" class="max-h-[85vh] rounded-xl object-contain shadow-2xl" />
        <div class="mt-2 text-center text-xs text-white/80">{{ lightboxImage.name }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
:deep(.support-msg-prose p) {
  margin: 0.25rem 0;
}
:deep(.support-msg-prose p:first-child) {
  margin-top: 0;
}
:deep(.support-msg-prose p:last-child) {
  margin-bottom: 0;
}
:deep(.support-msg-prose ul) {
  list-style-type: disc;
  padding-left: 1.25rem;
  margin: 0.35rem 0;
}
:deep(.support-msg-prose ol) {
  list-style-type: decimal;
  padding-left: 1.25rem;
  margin: 0.35rem 0;
}
:deep(.support-msg-prose blockquote) {
  border-left: 2px solid #cbd5e1;
  padding-left: 0.7rem;
  color: #475569;
  margin: 0.35rem 0;
}
:deep(.support-msg-prose code) {
  background: #f1f5f9;
  border-radius: 0.25rem;
  padding: 0.05rem 0.3rem;
  font-size: 0.78rem;
  color: #4f46e5;
}
:deep(.support-msg-prose strong) {
  font-weight: 700;
  color: #0f172a;
}
</style>
