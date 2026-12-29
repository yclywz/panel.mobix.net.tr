<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { Head, usePage } from '@inertiajs/vue3';
import AdminLayout from '../../AdminLayout.vue';
import Button from 'primevue/button';
import Checkbox from 'primevue/checkbox';
import ConfirmDialog from 'primevue/confirmdialog';
import Dialog from 'primevue/dialog';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import Tag from 'primevue/tag';
import Textarea from 'primevue/textarea';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';

defineOptions({ layout: AdminLayout });

const props = defineProps({
    servers: { type: Array, default: () => [] },
    summary: { type: Object, default: () => ({}) },
    hardware: { type: Object, required: true },
    detectedProjects: { type: Array, default: () => [] },
    currentPort: { type: Number, default: null },
});

const page = usePage();
const toast = useToast();
const confirm = useConfirm();

const activeTab = ref('servers');
const servers = ref(Array.isArray(props.servers) ? [...props.servers] : []);
const summary = reactive({
    total: 0,
    running: 0,
    stopped: 0,
    degraded: 0,
    total_workers: 0,
    total_task_workers: 0,
    total_rss_mb: 0,
    total_cpu_pct: 0,
    total_connections: 0,
    avg_latency_ms: null,
    ...props.summary,
});
const hardware = reactive({ ...props.hardware });
const lastUpdatedAt = ref(new Date().toISOString());
const refreshing = ref(false);
const autoRefreshSeconds = ref(10);
const actionLoading = reactive({});
let pollTimer = null;

// Permissions
const permissionActions = computed(() => page.props.auth?.permissions?.['server.octane'] || {});
const canCreate = computed(() => permissionActions.value.create === true);
const canEdit = computed(() => permissionActions.value.edit === true);
const canDelete = computed(() => permissionActions.value.delete === true);

// Add / Edit Dialog
const serverDialogVisible = ref(false);
const editingServerId = ref(null);
const savingServer = ref(false);
const formErrors = ref({});
const selectedDetectedProject = ref(null);
const serverForm = reactive({
    name: '',
    project_path: '',
    server: 'swoole',
    octane_host: '127.0.0.1',
    octane_port: 8020,
    workers: null,
    task_workers: null,
    max_requests: 2000,
    https: false,
    watch: false,
    status: true,
    notes: '',
});

// Logs Dialog
const logsDialogVisible = ref(false);
const logsLoading = ref(false);
const logsServer = ref(null);
const logsLineCount = ref(120);
const logsData = reactive({
    path: null,
    size_kb: null,
    updated_at: null,
    lines: [],
    message: null,
});

const serverOptions = [
    { label: 'Swoole', value: 'swoole' },
    { label: 'RoadRunner', value: 'roadrunner' },
    { label: 'FrankenPHP', value: 'frankenphp' },
];

const autoRefreshOptions = [
    { label: 'Otomatik: Kapalı', value: 0 },
    { label: 'Otomatik: 5 sn', value: 5 },
    { label: 'Otomatik: 10 sn', value: 10 },
    { label: 'Otomatik: 30 sn', value: 30 },
];

const logLineOptions = [
    { label: 'Son 50 satır', value: 50 },
    { label: 'Son 120 satır', value: 120 },
    { label: 'Son 300 satır', value: 300 },
];

const detectedProjectOptions = computed(() =>
    props.detectedProjects.map((project) => ({
        ...project,
        label: `${project.name}${project.octane_port ? ` (:${project.octane_port})` : ''}`,
    }))
);

function getCookie(name) {
    const match = document.cookie.match(new RegExp('(?:^|;\\s*)' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : '';
}

function getCsrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
}

async function apiRequest(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(options.headers || {}),
    };

    if (method !== 'GET' && method !== 'HEAD') {
        headers['Content-Type'] = 'application/json';
        const xsrf = getCookie('XSRF-TOKEN');
        if (xsrf) {
            headers['X-XSRF-TOKEN'] = xsrf;
        } else {
            const csrf = getCsrfToken();
            if (csrf) headers['X-CSRF-TOKEN'] = csrf;
        }
    }

    const response = await fetch(url, {
        ...options,
        method,
        headers,
        cache: 'no-store',
        credentials: 'same-origin',
    });

    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json') ? await response.json() : null;

    if (!response.ok) {
        const message = payload?.message
            || (response.status === 419 ? 'Oturum doğrulama anahtarı (CSRF) süresi doldu. Sayfayı yenileyin.' : null)
            || (response.status === 403 ? 'Bu işlem için yetkiniz yok (server.octane).' : null)
            || `İstek başarısız (${response.status})`;
        const error = new Error(message);
        error.status = response.status;
        error.payload = payload;
        throw error;
    }

    return payload;
}

function recomputeSummaryFromList() {
    let running = 0;
    let stopped = 0;
    let degraded = 0;
    let totalWorkers = 0;
    let totalTaskWorkers = 0;
    let totalRssMb = 0;
    let totalCpuPct = 0;
    let totalConnections = 0;
    const latencies = [];

    for (const item of servers.value) {
        const rt = item.runtime || {};
        if (rt.state === 'running') running++;
        else if (rt.state === 'degraded') degraded++;
        else stopped++;

        totalWorkers += Number(rt.worker_count || 0);
        totalTaskWorkers += Number(rt.task_worker_count || 0);
        totalRssMb += Number(rt.total_rss_mb || 0);
        totalCpuPct += Number(rt.total_cpu_pct || 0);
        totalConnections += Number(rt.active_connections || 0);
        if (rt.http_latency_ms !== null && rt.http_latency_ms !== undefined) {
            latencies.push(Number(rt.http_latency_ms));
        } else if (rt.tcp_latency_ms !== null && rt.tcp_latency_ms !== undefined) {
            latencies.push(Number(rt.tcp_latency_ms));
        }
    }

    Object.assign(summary, {
        total: servers.value.length,
        running,
        stopped,
        degraded,
        total_workers: totalWorkers,
        total_task_workers: totalTaskWorkers,
        total_rss_mb: Number(totalRssMb.toFixed(1)),
        total_cpu_pct: Number(totalCpuPct.toFixed(1)),
        total_connections: totalConnections,
        avg_latency_ms: latencies.length ? Number((latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(1)) : null,
    });
}

function upsertServer(updated) {
    if (!updated) return;
    const index = servers.value.findIndex((item) => item.id === updated.id);
    if (index === -1) {
        servers.value.push(updated);
    } else {
        servers.value.splice(index, 1, updated);
    }
    servers.value.sort((a, b) => (a.octane_port - b.octane_port) || a.name.localeCompare(b.name));
    recomputeSummaryFromList();
}

async function refreshStats(silent = false) {
    if (refreshing.value) return;
    refreshing.value = true;
    try {
        const result = await apiRequest('/server/octane/stats');
        servers.value = result.servers || [];
        Object.assign(summary, result.summary || {});
        if (result.hardware) Object.assign(hardware, result.hardware);
        lastUpdatedAt.value = result.updated_at || new Date().toISOString();
    } catch (error) {
        if (!silent) {
            toast.add({ severity: 'error', summary: 'İstatistikler alınamadı', detail: error.message, life: 4000 });
        }
    } finally {
        refreshing.value = false;
    }
}

function restartPolling() {
    if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
    }
    if (autoRefreshSeconds.value > 0 && activeTab.value === 'servers') {
        pollTimer = setInterval(() => {
            if (!document.hidden && !serverDialogVisible.value && !logsDialogVisible.value) {
                refreshStats(true);
            }
        }, autoRefreshSeconds.value * 1000);
    }
}

watch([autoRefreshSeconds, activeTab], restartPolling);

onMounted(() => {
    restartPolling();
});

onBeforeUnmount(() => {
    if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
    }
});

function formatMemory(mb) {
    const val = Number(mb || 0);
    if (val >= 1024) {
        return `${(val / 1024).toFixed(2)} GB`;
    }
    return `${val.toFixed(1)} MB`;
}

function formatTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
}

function stateLabel(state) {
    if (state === 'running') return 'Çalışıyor';
    if (state === 'degraded') return 'Yanıt Vermiyor';
    return 'Durduruldu';
}

function stateSeverity(state) {
    if (state === 'running') return 'success';
    if (state === 'degraded') return 'warn';
    return 'danger';
}

function actionLabel(action) {
    if (action === 'start') return 'Başlatıldı';
    if (action === 'restart') return 'Yeniden başlatıldı';
    if (action === 'stop') return 'Durduruldu';
    return action || '—';
}

function openCreateDialog() {
    editingServerId.value = null;
    selectedDetectedProject.value = null;
    formErrors.value = {};

    const usedPorts = new Set(servers.value.map((item) => Number(item.octane_port)));
    let nextPort = 8018;
    while (usedPorts.has(nextPort)) nextPort++;

    Object.assign(serverForm, {
        name: '',
        project_path: '',
        server: 'swoole',
        octane_host: '127.0.0.1',
        octane_port: nextPort,
        workers: null,
        task_workers: null,
        max_requests: 2000,
        https: false,
        watch: false,
        status: true,
        notes: '',
    });
    serverDialogVisible.value = true;
}

function openEditDialog(item) {
    editingServerId.value = item.id;
    selectedDetectedProject.value = null;
    formErrors.value = {};

    Object.assign(serverForm, {
        name: item.name || '',
        project_path: item.project_path || '',
        server: item.server || 'swoole',
        octane_host: item.octane_host || '127.0.0.1',
        octane_port: Number(item.octane_port || 8018),
        workers: item.workers || null,
        task_workers: item.task_workers || null,
        max_requests: item.max_requests || null,
        https: Boolean(item.https),
        watch: Boolean(item.watch),
        status: Boolean(item.status),
        notes: item.notes || '',
    });
    serverDialogVisible.value = true;
}

function applyDetectedProject(project) {
    if (!project) return;
    if (!serverForm.name) {
        serverForm.name = project.name.split('.')[0].replace(/^./, (c) => c.toUpperCase());
    }
    serverForm.project_path = project.path;
    if (project.octane_host) serverForm.octane_host = project.octane_host;
    if (project.octane_port) serverForm.octane_port = Number(project.octane_port);
    if (project.server && ['swoole', 'roadrunner', 'frankenphp'].includes(project.server)) {
        serverForm.server = project.server;
    }
}

async function saveServer() {
    savingServer.value = true;
    formErrors.value = {};
    try {
        const isEdit = editingServerId.value !== null;
        const url = isEdit ? `/server/octane/${editingServerId.value}` : '/server/octane';
        const method = isEdit ? 'PUT' : 'POST';
        const result = await apiRequest(url, {
            method,
            body: JSON.stringify(serverForm),
        });
        upsertServer(result.server);
        serverDialogVisible.value = false;
        toast.add({ severity: 'success', summary: isEdit ? 'Güncellendi' : 'Eklendi', detail: result.message, life: 3500 });
    } catch (error) {
        if (error.status === 422 && error.payload?.errors) {
            formErrors.value = error.payload.errors;
        }
        toast.add({ severity: 'error', summary: 'Kaydedilemedi', detail: error.message, life: 4500 });
    } finally {
        savingServer.value = false;
    }
}

function confirmDelete(item) {
    confirm.require({
        group: 'octane',
        message: `${item.name} (${item.octane_host}:${item.octane_port}) kaydı mx_octane tablosundan silinecek. Çalışan sunucu durdurulmaz. Devam edilsin mi?`,
        header: 'Sunucu Kaydını Sil',
        icon: 'pi pi-trash',
        rejectLabel: 'Vazgeç',
        acceptLabel: 'Sil',
        acceptClass: 'p-button-danger',
        accept: async () => {
            actionLoading[item.id] = 'delete';
            try {
                const result = await apiRequest(`/server/octane/${item.id}`, { method: 'DELETE' });
                servers.value = servers.value.filter((row) => row.id !== item.id);
                recomputeSummaryFromList();
                toast.add({ severity: 'success', summary: 'Silindi', detail: result.message, life: 3000 });
            } catch (error) {
                toast.add({ severity: 'error', summary: 'Silinemedi', detail: error.message, life: 4000 });
            } finally {
                delete actionLoading[item.id];
            }
        },
    });
}

async function startServer(item) {
    actionLoading[item.id] = 'start';
    try {
        const result = await apiRequest(`/server/octane/${item.id}/start`, { method: 'POST' });
        upsertServer(result.server);
        toast.add({ severity: 'success', summary: 'Başlatıldı', detail: result.message, life: 4000 });
    } catch (error) {
        if (error.payload?.server) upsertServer(error.payload.server);
        toast.add({ severity: 'error', summary: 'Başlatılamadı', detail: error.message, life: 5000 });
    } finally {
        delete actionLoading[item.id];
    }
}

async function reloadServer(item) {
    actionLoading[item.id] = 'reload';
    try {
        const result = await apiRequest(`/server/octane/${item.id}/restart`, {
            method: 'POST',
            body: JSON.stringify({ mode: 'reload' }),
        });
        upsertServer(result.server);
        toast.add({ severity: 'success', summary: 'Yenilendi (Reload)', detail: result.message, life: 4000 });
    } catch (error) {
        if (error.payload?.server) upsertServer(error.payload.server);
        toast.add({ severity: 'error', summary: 'Yenilenemedi', detail: error.message, life: 5000 });
    } finally {
        delete actionLoading[item.id];
    }
}

function confirmFullRestart(item) {
    const selfNote = item.is_current_panel
        ? ' Bu sunucu aktif panelin kendi portudur; yeniden başlatma 1 sn sonra arka planda yapılacaktır.'
        : '';
    confirm.require({
        group: 'octane',
        message: `${item.name} (${item.octane_host}:${item.octane_port}) tamamen durdurulup yeniden başlatılacak.${selfNote} Devam edilsin mi?`,
        header: 'Tam Yeniden Başlat (Stop + Start)',
        icon: 'pi pi-refresh',
        rejectLabel: 'Vazgeç',
        acceptLabel: 'Yeniden Başlat',
        accept: async () => {
            actionLoading[item.id] = 'restart';
            try {
                const result = await apiRequest(`/server/octane/${item.id}/restart`, {
                    method: 'POST',
                    body: JSON.stringify({ mode: 'full' }),
                });
                upsertServer(result.server);
                toast.add({ severity: 'success', summary: 'Yeniden Başlatıldı', detail: result.message, life: 4500 });
                if (result.deferred) {
                    setTimeout(() => refreshStats(true), 4500);
                }
            } catch (error) {
                if (error.payload?.server) upsertServer(error.payload.server);
                toast.add({ severity: 'error', summary: 'Yeniden başlatılamadı', detail: error.message, life: 5000 });
            } finally {
                delete actionLoading[item.id];
            }
        },
    });
}

function confirmStop(item) {
    const selfNote = item.is_current_panel
        ? ' DİKKAT: Bu sunucu şu an kullandığınız panelin kendi portudur! Durdurursanız panel erişimi kesilecektir.'
        : '';
    confirm.require({
        group: 'octane',
        message: `${item.name} (${item.octane_host}:${item.octane_port}) durdurulacak.${selfNote} Devam edilsin mi?`,
        header: 'Octane Sunucusunu Durdur',
        icon: 'pi pi-power-off',
        rejectLabel: 'Vazgeç',
        acceptLabel: 'Durdur',
        acceptClass: 'p-button-danger',
        accept: async () => {
            actionLoading[item.id] = 'stop';
            try {
                const result = await apiRequest(`/server/octane/${item.id}/stop`, { method: 'POST' });
                upsertServer(result.server);
                toast.add({ severity: 'warn', summary: 'Durduruldu', detail: result.message, life: 4500 });
                if (result.deferred) {
                    setTimeout(() => refreshStats(true), 2500);
                }
            } catch (error) {
                if (error.payload?.server) upsertServer(error.payload.server);
                toast.add({ severity: 'error', summary: 'Durdurulamadı', detail: error.message, life: 5000 });
            } finally {
                delete actionLoading[item.id];
            }
        },
    });
}

async function openLogs(item) {
    logsServer.value = item;
    logsDialogVisible.value = true;
    await loadLogs();
}

async function loadLogs() {
    if (!logsServer.value) return;
    logsLoading.value = true;
    try {
        const result = await apiRequest(`/server/octane/${logsServer.value.id}/logs?lines=${logsLineCount.value}`);
        Object.assign(logsData, result);
    } catch (error) {
        toast.add({ severity: 'error', summary: 'Loglar okunamadı', detail: error.message, life: 4000 });
    } finally {
        logsLoading.value = false;
    }
}

async function copyConfig(value, label) {
    try {
        await navigator.clipboard.writeText(value);
        toast.add({ severity: 'success', summary: 'Kopyalandı', detail: `${label} panoya kopyalandı.`, life: 2500 });
    } catch {
        toast.add({ severity: 'warn', summary: 'Panoya kopyalanamadı', detail: 'Metni seçip manuel kopyalayabilirsiniz.', life: 3000 });
    }
}

function downloadFile(value, filename) {
    const blob = new Blob([value], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
}

// ============================================================
// Capacity Planner (existing feature preserved in second tab)
// ============================================================
const detecting = ref(false);
const nextProjectId = ref(4);
const projects = ref([
    { id: 1, name: 'Panel', path: '/www/wwwroot/panel.mobix.net.tr', servers: 1, workerRssMb: 512 },
    { id: 2, name: 'Seller', path: '/www/wwwroot/seller.mobix.net.tr', servers: 1, workerRssMb: 512 },
    { id: 3, name: 'Producer', path: '/www/wwwroot/prodecer.mobix.net.tr', servers: 1, workerRssMb: 512 },
]);
const infrastructure = reactive([
    { key: 'system', label: 'İşletim sistemi ve temel servisler', enabled: true, cpu: 1, ram: 2 },
    { key: 'nginx', label: 'Nginx', enabled: true, cpu: 0.5, ram: 0.5 },
    { key: 'php', label: 'PHP-FPM / diğer PHP işleri', enabled: true, cpu: 1, ram: 2 },
    { key: 'docker', label: 'Docker Engine', enabled: true, cpu: 0.25, ram: 0.5 },
    { key: 'node', label: 'Node.js servisleri', enabled: true, cpu: 0.5, ram: 1 },
    { key: 'mysql', label: 'MySQL', enabled: true, cpu: 2, ram: 6 },
    { key: 'redis', label: 'Redis', enabled: true, cpu: 0.5, ram: 1.5 },
]);
const form = reactive({
    cpuCores: props.hardware.cpuCores || 4,
    ramGb: props.hardware.ramGb || 8,
    workers: 0,
    workerSafetyPct: 30,
    memoryHeadroomPct: 20,
    maxRequests: 2000,
    host: '127.0.0.1',
    portStart: 8018,
    https: false,
    taskWorkers: 0,
    reactorThreads: 0,
    gzipLevel: 0,
    staticHandler: false,
    logLevel: 4,
    shopCount: 200,
    producerCount: 100,
    server: 'swoole',
    instagram: true,
    instagramMode: 'node',
    ai: false,
    aiMode: 'api',
    search: true,
    searchMode: 'node',
});

const runtimeOptions = [
    { label: 'Node.js', value: 'node' },
    { label: 'Docker', value: 'docker' },
];
const aiOptions = [
    { label: 'Harici API', value: 'api' },
    { label: 'Yerel Docker modeli', value: 'local' },
];
const logLevelOptions = [
    { label: '0 · DEBUG', value: 0 },
    { label: '1 · TRACE', value: 1 },
    { label: '2 · INFO', value: 2 },
    { label: '3 · NOTICE', value: 3 },
    { label: '4 · WARNING', value: 4 },
    { label: '5 · ERROR', value: 5 },
    { label: '6 · NONE', value: 6 },
];

const numberOr = (value, fallback, min, max) => {
    if (value === null || value === '') return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};

function addProject() {
    const id = nextProjectId.value++;
    projects.value.push({ id, name: `Laravel ${id}`, path: '', servers: 1, workerRssMb: 512 });
}

function removeProject(id) {
    if (projects.value.length === 1) {
        toast.add({ severity: 'warn', summary: 'Proje gerekli', detail: 'En az bir Laravel projesi tanımlı olmalıdır.', life: 3000 });
        return;
    }
    projects.value = projects.value.filter((project) => project.id !== id);
}

function projectSlug(name, fallback) {
    return String(name || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `laravel-${fallback}`;
}

const recommendation = computed(() => {
    const cpuCores = numberOr(form.cpuCores, 4, 1, 512);
    const ramGb = numberOr(form.ramGb, 8, 0.5, 4096);
    const workerSafetyPct = numberOr(form.workerSafetyPct, 30, 0, 200);
    const memoryHeadroomPct = numberOr(form.memoryHeadroomPct, 20, 0, 60);
    const servicePlan = [
        { key: 'instagram', label: 'Instagram servisi', enabled: form.instagram, cpu: 0.5, ram: 0.5 },
        { key: 'ai', label: 'Yapay zekâ', enabled: form.ai, cpu: form.aiMode === 'local' ? 3 : 0.2, ram: form.aiMode === 'local' ? 8 : 0.25 },
        { key: 'search', label: 'Mantıksal ürün arama', enabled: form.search, cpu: form.searchMode === 'docker' ? 0.75 : 0.5, ram: form.searchMode === 'docker' ? 1 : 0.75 },
    ];
    const enabledServices = servicePlan.filter((service) => service.enabled);
    const serviceCpu = enabledServices.reduce((total, service) => total + service.cpu, 0);
    const serviceRam = enabledServices.reduce((total, service) => total + service.ram, 0);
    const enabledInfrastructure = infrastructure.filter((item) => item.enabled);
    const infrastructureCpu = enabledInfrastructure.reduce((total, item) => total + numberOr(item.cpu, 0, 0, 512), 0);
    const infrastructureRam = enabledInfrastructure.reduce((total, item) => total + numberOr(item.ram, 0, 0, 4096), 0);
    const sourceProjects = projects.value.length ? projects.value : [{ id: 1, name: 'Laravel', path: '', servers: 1, workerRssMb: 512 }];
    const usedSlugs = new Set();
    const normalizedProjects = sourceProjects.map((project, index) => {
        const baseSlug = projectSlug(project.name, project.id || index + 1);
        let slug = baseSlug;
        let suffix = 2;
        while (usedSlugs.has(slug)) slug = `${baseSlug}-${suffix++}`;
        usedSlugs.add(slug);
        const path = String(project.path || '').replace(/[\r\n]/g, '').trim();
        const serverCount = Math.round(numberOr(project.servers, 1, 1, 64));
        const workerRssMb = Math.round(numberOr(project.workerRssMb, 512, 64, 8192));
        const reservedRamPerWorkerMb = Math.ceil(workerRssMb * (1 + workerSafetyPct / 100));
        const name = String(project.name || `Laravel ${index + 1}`).replace(/[\r\n]/g, '').trim();
        return { id: project.id, name: name || `Laravel ${index + 1}`, slug, path, serverCount, workerRssMb, reservedRamPerWorkerMb };
    });
    const totalServers = normalizedProjects.reduce((total, project) => total + project.serverCount, 0);
    const availableCpu = Math.max(0, cpuCores - infrastructureCpu - serviceCpu);
    const requestedTaskWorkers = Math.round(numberOr(form.taskWorkers, 0, 0, 64));
    const taskWorkersPerServer = requestedTaskWorkers || Math.max(1, Math.min(4, Math.floor(availableCpu / (Math.max(1, totalServers) * 4))));
    const totalTaskWorkers = taskWorkersPerServer * totalServers;
    const availableCpuForWorkers = Math.max(0, availableCpu - totalTaskWorkers);
    const memoryHeadroomGb = ramGb * memoryHeadroomPct / 100;
    const taskWorkersRamGb = normalizedProjects.reduce((total, project) => total + (project.serverCount * taskWorkersPerServer * project.reservedRamPerWorkerMb / 1024), 0);
    const availableRamForWorkers = Math.max(0, ramGb - infrastructureRam - serviceRam - memoryHeadroomGb - taskWorkersRamGb);
    const cpuWorkerCapacity = Math.floor(availableCpuForWorkers);
    const requestedWorkers = Math.round(numberOr(form.workers, 0, 0, 512));
    const server = ['swoole', 'roadrunner', 'frankenphp'].includes(form.server) ? form.server : 'swoole';
    const maxRequests = Math.round(numberOr(form.maxRequests, 2000, 100, 100000));
    const host = String(form.host || '127.0.0.1').replace(/[\r\n]/g, '').trim() || '127.0.0.1';
    const portStart = Math.round(numberOr(form.portStart, 8018, 1024, Math.max(1024, 65535 - totalServers + 1)));
    const https = Boolean(form.https);
    const reactorThreads = Math.round(numberOr(form.reactorThreads, 0, 0, 64)) || Math.max(1, Math.min(4, Math.floor(cpuCores / Math.max(1, totalServers))));
    const gzipLevel = Math.round(numberOr(form.gzipLevel, 0, 0, 9));
    const staticHandler = Boolean(form.staticHandler);
    const logLevel = Math.round(numberOr(form.logLevel, 4, 0, 6));
    const workerTarget = Math.max(totalServers, requestedWorkers === 0 ? cpuWorkerCapacity : Math.min(requestedWorkers, cpuWorkerCapacity || totalServers));
    let nextPort = portStart;
    const instances = [];

    normalizedProjects.forEach((project) => {
        for (let index = 1; index <= project.serverCount; index++) {
            const port = nextPort++;
            instances.push({
                ...project,
                index,
                port,
                workers: 1,
                taskWorkers: taskWorkersPerServer,
                reactorThreads,
                program: `mobix-${project.slug}-octane-${index}`,
                upstream: `mobix_${project.slug}_octane`,
            });
        }
    });

    let totalWorkers = instances.length;
    let remainingWorkerRamMb = availableRamForWorkers * 1024 - instances.reduce((total, instance) => total + instance.reservedRamPerWorkerMb, 0);
    let allocatedInRound = true;
    while (totalWorkers < workerTarget && allocatedInRound) {
        allocatedInRound = false;
        for (const instance of instances) {
            if (totalWorkers >= workerTarget) break;
            if (remainingWorkerRamMb >= instance.reservedRamPerWorkerMb) {
                instance.workers += 1;
                totalWorkers += 1;
                remainingWorkerRamMb -= instance.reservedRamPerWorkerMb;
                allocatedInRound = true;
            }
        }
    }
    const safeCapacity = totalWorkers;
    const totalWorkerRamGb = instances.reduce((total, instance) => total + (instance.workers * instance.reservedRamPerWorkerMb / 1024), 0);
    const averageWorkerRssMb = totalWorkers
        ? Math.round(instances.reduce((total, instance) => total + (instance.workers * instance.workerRssMb), 0) / totalWorkers)
        : 0;
    const perWorkerRamBudgetMb = totalWorkers ? Math.floor((availableRamForWorkers * 1024) / totalWorkers) : 0;

    const envFiles = normalizedProjects.map((project) => {
        const primaryInstance = instances.find((instance) => instance.id === project.id);
        const values = [
            `# ${project.name} Laravel projesi · bu bloğu yalnızca bu projenin .env dosyasına ekleyin`,
            `OCTANE_SERVER=${server}`,
            `OCTANE_HOST=${host}`,
            `OCTANE_PORT=${primaryInstance.port}`,
            `OCTANE_HTTPS=${https}`,
            '',
            `SWOOLE_WORKERS=${primaryInstance.workers}`,
            `SWOOLE_TASK_WORKERS=${taskWorkersPerServer}`,
            `SWOOLE_REACTOR_THREADS=${reactorThreads}`,
            '',
            `OCTANE_MAX_REQUESTS=${maxRequests}`,
            `SWOOLE_GZIP_LEVEL=${gzipLevel}`,
            `SWOOLE_STATIC_HANDLER=${staticHandler}`,
            `SWOOLE_LOG_LEVEL=${logLevel} # 4=WARNING`,
        ];
        return { ...project, port: primaryInstance.port, content: values.join('\n') };
    });
    const command = instances.map((instance) => `# ${instance.name} #${instance.index} · :${instance.port}\ncd ${instance.path || '/PATH/TO/LARAVEL/PROJECT'} && php artisan octane:start --server=${server} --host=${host} --port=${instance.port} --workers=${instance.workers} --task-workers=${instance.taskWorkers} --max-requests=${maxRequests}`).join('\n\n');
    const supervisor = instances.map((instance) => {
        const appPath = instance.path || '/PATH/TO/LARAVEL/PROJECT';
        return `[program:${instance.program}]\nprocess_name=%(program_name)s\ndirectory=${appPath}\ncommand=php artisan octane:start --server=${server} --host=${host} --port=${instance.port} --workers=${instance.workers} --task-workers=${instance.taskWorkers} --max-requests=${maxRequests}\nautostart=true\nautorestart=true\nuser=www-data\nredirect_stderr=true\nstdout_logfile=${appPath}/storage/logs/octane-${instance.port}.log\nstopwaitsecs=3600`;
    }).join('\n\n');
    const nginx = `# Bu dosyayı Nginx'in http {} bağlamında include edin.\n\n${normalizedProjects.map((project) => {
        const upstreamServers = instances.filter((instance) => instance.id === project.id)
            .map((instance) => `    server 127.0.0.1:${instance.port};`).join('\n');
        return `# ${project.name} Laravel projesi\nupstream ${instances.find((instance) => instance.id === project.id)?.upstream || `mobix_${project.slug}_octane`} {\n    least_conn;\n${upstreamServers}\n    keepalive 32;\n}\n\n# İlgili domain'in server bloğunda kullanın:\n# location / {\n#     proxy_http_version 1.1;\n#     proxy_set_header Host $host;\n#     proxy_set_header X-Real-IP $remote_addr;\n#     proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n#     proxy_set_header Upgrade $http_upgrade;\n#     proxy_set_header Connection "upgrade";\n#     proxy_pass http://${instances.find((instance) => instance.id === project.id)?.upstream || `mobix_${project.slug}_octane`};\n# }`;
    }).join('\n\n')}`;
    const warnings = [];

    if (requestedWorkers > 0 && requestedWorkers > totalWorkers) {
        warnings.push(`İstenen ${requestedWorkers} HTTP worker yerine, RAM/CPU bütçesinin izin verdiği ${totalWorkers} worker ayrıldı.`);
    }
    if (totalTaskWorkers > availableCpu) {
        warnings.push(`${totalTaskWorkers} Swoole task worker CPU rezervini aşıyor (Octane server başına ${taskWorkersPerServer}). Task worker sayısını azaltın.`);
    }
    if (totalTaskWorkers + totalWorkers > availableCpu) {
        warnings.push(`HTTP worker ve task worker toplamı (${totalTaskWorkers + totalWorkers}) ayrılan CPU kapasitesini (${availableCpu.toFixed(1)}) aşıyor.`);
    }
    if (taskWorkersRamGb > Math.max(0, ramGb - infrastructureRam - serviceRam - memoryHeadroomGb)) {
        warnings.push('Swoole task worker süreçlerinin tahmini RAM ihtiyacı kalan bellek rezervini aşıyor.');
    }
    if (remainingWorkerRamMb < 0 || totalWorkers < workerTarget) {
        warnings.push('HTTP worker ve task worker süreçlerinin toplam tahmini RAM ihtiyacı ayrılan RAM kapasitesini aşıyor.');
    }
    if (infrastructureCpu + serviceCpu > cpuCores) {
        warnings.push('Altyapı ve harici servisler için ayrılan CPU bütçesi sunucudaki toplam CPU kapasitesini aşıyor.');
    }
    if (infrastructureRam + serviceRam > ramGb) {
        warnings.push('Altyapı ve harici servisler için ayrılan RAM bütçesi sunucudaki toplam RAM kapasitesini aşıyor.');
    }
    if (requestedWorkers > 0 && requestedWorkers < totalServers) {
        warnings.push('Her Octane server için en az bir worker gerektiğinden toplam worker hedefi server sayısına yükseltildi.');
    }
    if (totalServers > cpuWorkerCapacity) {
        warnings.push(`${totalServers} Octane server için en az ${totalServers} HTTP worker gerekir; CPU bütçesi ${cpuWorkerCapacity} worker destekliyor.`);
    }
    if (cpuWorkerCapacity < 1) {
        warnings.push('İşletim sistemi ve servis rezervlerinden sonra CPU payı kalmıyor. Servisleri ayrı sunucuya almayı değerlendirin.');
    }
    if (instances.some((instance) => instance.workers === 1) && remainingWorkerRamMb < 0) {
        warnings.push('Ölçülen worker RSS ve güvenlik payıyla her server için bir worker ayırmak bile RAM sınırını aşıyor.');
    }
    if (form.ai && form.aiMode === 'local' && ramGb < 16) {
        warnings.push('Yerel yapay zekâ modeli için 16 GB RAM altı çoğu senaryoda yetersizdir; model ve GPU gereksinimini ayrıca hesaplayın.');
    }
    if (numberOr(form.shopCount, 200, 1, 1000000) >= 200 || numberOr(form.producerCount, 100, 1, 1000000) >= 100) {
        warnings.push('Mağaza/üretici adedi worker sayısına doğrudan çarpan olarak eklenmez. Gerçek trafik, eşzamanlı kullanıcı, DB ve Redis yüküyle test edin.');
    }
    if (normalizedProjects.some((project) => !project.path)) {
        warnings.push('Eklediğiniz her Laravel projesinin gerçek dizinini girin; boş dizinler üretilen yapılandırmada yer tutucu olarak görünür.');
    }

    return {
        cpuCores,
        ramGb,
        workerSafetyPct,
        memoryHeadroomPct,
        servicePlan,
        infrastructure: infrastructure.map((item) => ({ ...item, cpu: numberOr(item.cpu, 0, 0, 512), ram: numberOr(item.ram, 0, 0, 4096) })),
        serviceCpu: Number(serviceCpu.toFixed(2)),
        serviceRam: Number(serviceRam.toFixed(2)),
        infrastructureCpu: Number(infrastructureCpu.toFixed(2)),
        infrastructureRam: Number(infrastructureRam.toFixed(1)),
        availableCpu: Number(availableCpuForWorkers.toFixed(2)),
        availableRamGb: Number(Math.max(0, remainingWorkerRamMb / 1024).toFixed(1)),
        ramForHttpWorkersGb: Number(availableRamForWorkers.toFixed(1)),
        memoryHeadroomGb: Number(memoryHeadroomGb.toFixed(1)),
        taskWorkersRamGb: Number(taskWorkersRamGb.toFixed(1)),
        totalWorkerRamGb: Number(totalWorkerRamGb.toFixed(1)),
        averageWorkerRssMb,
        perWorkerRamBudgetMb,
        safeCapacity,
        requestedWorkers,
        totalWorkers,
        totalServers,
        taskWorkersPerServer,
        totalTaskWorkers,
        reactorThreads,
        envFiles,
        instances,
        command,
        supervisor,
        nginx,
        warnings,
    };
});

async function detectHardware() {
    detecting.value = true;
    try {
        const result = await apiRequest('/server/octane/hardware');
        Object.assign(hardware, result);
        form.cpuCores = result.cpuCores;
        form.ramGb = result.ramGb;
        toast.add({ severity: 'success', summary: 'Kaynaklar algılandı', detail: `${result.cpuCores} CPU çekirdeği · ${result.ramGb} GB RAM`, life: 3000 });
    } catch (error) {
        toast.add({ severity: 'error', summary: 'Algılama başarısız', detail: error.message, life: 4000 });
    } finally {
        detecting.value = false;
    }
}
</script>

<template>
    <Head title="Octane Yönetimi" />
    <ConfirmDialog group="octane" />

    <div class="mx-auto max-w-7xl space-y-6 pb-10">
        <!-- Header -->
        <header class="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center">
            <div>
                <div class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-600">
                    <i class="pi pi-server"></i>
                    <span>Sunucu yönetimi · mx_octane</span>
                </div>
                <h1 class="text-2xl font-bold tracking-tight text-slate-800 md:text-3xl">Octane Sunucu Yönetimi</h1>
                <p class="mt-1.5 max-w-2xl text-sm text-slate-500">
                    <code>OCTANE_HOST</code> ve <code>OCTANE_PORT</code> tanımlarını yönetin, canlı bellek/worker/gecikme istatistiklerini izleyin ve sunucuları başlatıp, yeniden başlatıp, durdurun.
                </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <template v-if="activeTab === 'servers'">
                    <Select
                        v-model="autoRefreshSeconds"
                        :options="autoRefreshOptions"
                        option-label="label"
                        option-value="value"
                        class="w-44"
                        size="small"
                    />
                    <Button
                        label="Yenile"
                        icon="pi pi-refresh"
                        severity="secondary"
                        outlined
                        size="small"
                        :loading="refreshing"
                        @click="refreshStats(false)"
                    />
                    <Button
                        v-if="canCreate"
                        label="Sunucu Ekle"
                        icon="pi pi-plus"
                        size="small"
                        @click="openCreateDialog"
                    />
                </template>
                <Button
                    v-else
                    label="Sunucudan otomatik algıla"
                    icon="pi pi-refresh"
                    :loading="detecting"
                    severity="secondary"
                    outlined
                    size="small"
                    @click="detectHardware"
                />
            </div>
        </header>

        <!-- Tabs -->
        <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <div class="flex flex-wrap gap-2">
                <button
                    type="button"
                    class="flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition"
                    :class="activeTab === 'servers' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'"
                    @click="activeTab = 'servers'"
                >
                    <i class="pi pi-chart-line"></i>
                    <span>Sunucular &amp; İstatistikler</span>
                    <span
                        class="rounded-full px-2 py-0.5 text-xs"
                        :class="activeTab === 'servers' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'"
                    >
                        {{ summary.total }}
                    </span>
                </button>
                <button
                    type="button"
                    class="flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition"
                    :class="activeTab === 'planner' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'"
                    @click="activeTab = 'planner'"
                >
                    <i class="pi pi-sliders-h"></i>
                    <span>Kapasite Planlayıcı</span>
                </button>
            </div>
            <div v-if="activeTab === 'servers'" class="px-3 text-xs text-slate-500">
                <i class="pi pi-clock mr-1"></i>
                Son güncelleme: <strong class="text-slate-700">{{ formatTime(lastUpdatedAt) }}</strong>
            </div>
        </div>

        <!-- TAB 1: Live Servers & Stats -->
        <section v-if="activeTab === 'servers'" class="space-y-6">
            <!-- Summary KPIs -->
            <div class="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
                <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div class="flex items-center justify-between text-xs font-medium text-slate-500">
                        <span>Toplam Sunucu</span>
                        <i class="pi pi-server text-sky-600"></i>
                    </div>
                    <div class="mt-2 text-2xl font-bold text-slate-800">{{ summary.total }}</div>
                    <div class="mt-1 flex flex-wrap gap-2 text-xs">
                        <span class="font-medium text-emerald-600">{{ summary.running }} çalışıyor</span>
                        <span class="text-rose-500">{{ summary.stopped }} durdu</span>
                    </div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div class="flex items-center justify-between text-xs font-medium text-slate-500">
                        <span>HTTP Worker</span>
                        <i class="pi pi-sitemap text-indigo-600"></i>
                    </div>
                    <div class="mt-2 text-2xl font-bold text-slate-800">{{ summary.total_workers }}</div>
                    <div class="mt-1 text-xs text-slate-500">Task: {{ summary.total_task_workers }}</div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div class="flex items-center justify-between text-xs font-medium text-slate-500">
                        <span>Toplam Bellek</span>
                        <i class="pi pi-database text-amber-600"></i>
                    </div>
                    <div class="mt-2 text-2xl font-bold text-slate-800">{{ formatMemory(summary.total_rss_mb) }}</div>
                    <div class="mt-1 text-xs text-slate-500">RSS kullanımı</div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div class="flex items-center justify-between text-xs font-medium text-slate-500">
                        <span>Toplam CPU</span>
                        <i class="pi pi-microchip text-cyan-600"></i>
                    </div>
                    <div class="mt-2 text-2xl font-bold text-slate-800">%{{ summary.total_cpu_pct }}</div>
                    <div class="mt-1 text-xs text-slate-500">{{ hardware.cpuCores }} çekirdek</div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div class="flex items-center justify-between text-xs font-medium text-slate-500">
                        <span>Aktif Bağlantı</span>
                        <i class="pi pi-link text-emerald-600"></i>
                    </div>
                    <div class="mt-2 text-2xl font-bold text-slate-800">{{ summary.total_connections }}</div>
                    <div class="mt-1 text-xs text-slate-500">TCP oturum</div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div class="flex items-center justify-between text-xs font-medium text-slate-500">
                        <span>Ort. Gecikme</span>
                        <i class="pi pi-bolt text-violet-600"></i>
                    </div>
                    <div class="mt-2 text-2xl font-bold text-slate-800">
                        {{ summary.avg_latency_ms !== null ? `${summary.avg_latency_ms} ms` : '—' }}
                    </div>
                    <div class="mt-1 text-xs text-slate-500">HTTP / TCP probe</div>
                </div>
            </div>

            <!-- Host Hardware Strip -->
            <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
                <div class="flex flex-wrap items-center gap-x-5 gap-y-1">
                    <span><i class="pi pi-desktop mr-1.5 text-sky-600"></i><strong>{{ hardware.platform }}</strong></span>
                    <span>CPU: <strong>{{ hardware.cpuCores }} çekirdek</strong></span>
                    <span>
                        RAM:
                        <strong>
                            <template v-if="hardware.ramAvailableGb !== null">{{ hardware.ramAvailableGb }} GB boş / </template>{{ hardware.ramGb }} GB toplam
                        </strong>
                    </span>
                    <span v-if="hardware.loadAvg">
                        Load Avg: <strong>{{ hardware.loadAvg.join(' · ') }}</strong>
                    </span>
                </div>
                <span v-if="hardware.limitedByContainer" class="font-semibold text-amber-700">
                    Container limiti aktif
                </span>
            </div>

            <!-- Empty State -->
            <div
                v-if="!servers.length"
                class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"
            >
                <div class="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                    <i class="pi pi-server text-2xl"></i>
                </div>
                <h2 class="text-lg font-semibold text-slate-800">Henüz kayıtlı Octane sunucusu yok</h2>
                <p class="mt-1 max-w-md text-sm text-slate-500">
                    <code>mx_octane</code> tablosuna <code>OCTANE_HOST</code> ve <code>OCTANE_PORT</code> bilgilerinizi ekleyerek istatistikleri canlı izleyebilir ve sunucuları yönetebilirsiniz.
                </p>
                <Button v-if="canCreate" label="İlk Sunucuyu Ekle" icon="pi pi-plus" class="mt-5" @click="openCreateDialog" />
            </div>

            <!-- Server Cards -->
            <div v-else class="grid grid-cols-1 gap-5 xl:grid-cols-2">
                <article
                    v-for="item in servers"
                    :key="item.id"
                    class="flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:shadow-md"
                    :class="item.runtime.state === 'running' ? 'border-slate-200' : item.runtime.state === 'degraded' ? 'border-amber-300' : 'border-rose-200'"
                >
                    <!-- Card Header -->
                    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-2">
                                <span
                                    class="inline-block h-2.5 w-2.5 rounded-full"
                                    :class="item.runtime.state === 'running' ? 'bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.15)]' : item.runtime.state === 'degraded' ? 'bg-amber-500' : 'bg-rose-500'"
                                ></span>
                                <h3 class="truncate text-lg font-bold text-slate-800">{{ item.name }}</h3>
                                <Tag :value="stateLabel(item.runtime.state)" :severity="stateSeverity(item.runtime.state)" class="!text-xs" />
                                <Tag :value="item.server.toUpperCase()" severity="info" class="!text-xs" />
                                <Tag v-if="item.is_current_panel" value="Bu Panel" severity="secondary" class="!text-xs" />
                            </div>
                            <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                                <button
                                    type="button"
                                    class="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-700"
                                    @click="copyConfig(`${item.octane_host}:${item.octane_port}`, 'Host:Port')"
                                >
                                    <i class="pi pi-globe text-[11px]"></i>
                                    {{ item.octane_host }}:{{ item.octane_port }}
                                </button>
                                <span v-if="item.project_path" class="truncate font-mono text-[11px]" :title="item.project_path">
                                    <i class="pi pi-folder mr-1"></i>{{ item.project_path }}
                                </span>
                                <span v-else class="text-amber-600">
                                    <i class="pi pi-exclamation-triangle mr-1"></i>Proje dizini tanımlı değil
                                </span>
                            </div>
                        </div>

                        <div class="flex shrink-0 items-center gap-1">
                            <Button
                                title="Logları görüntüle"
                                icon="pi pi-file"
                                text
                                rounded
                                size="small"
                                severity="secondary"
                                aria-label="Loglar"
                                @click="openLogs(item)"
                            />
                            <Button
                                v-if="canEdit"
                                icon="pi pi-pencil"
                                text
                                rounded
                                size="small"
                                severity="secondary"
                                aria-label="Düzenle"
                                @click="openEditDialog(item)"
                            />
                            <Button
                                v-if="canDelete"
                                icon="pi pi-trash"
                                text
                                rounded
                                size="small"
                                severity="danger"
                                aria-label="Sil"
                                :loading="actionLoading[item.id] === 'delete'"
                                @click="confirmDelete(item)"
                            />
                        </div>
                    </div>

                    <!-- Card Metrics Grid -->
                    <div class="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
                        <div class="rounded-xl bg-slate-50 p-3">
                            <span class="block text-[11px] font-medium text-slate-500">HTTP Worker</span>
                            <strong class="mt-0.5 block text-base text-slate-800">
                                {{ item.runtime.worker_count }}
                                <small v-if="item.runtime.configured_workers" class="text-xs font-normal text-slate-400">
                                    / {{ item.runtime.configured_workers }}
                                </small>
                            </strong>
                        </div>
                        <div class="rounded-xl bg-slate-50 p-3">
                            <span class="block text-[11px] font-medium text-slate-500">Task Worker</span>
                            <strong class="mt-0.5 block text-base text-slate-800">
                                {{ item.runtime.task_worker_count }}
                                <small v-if="item.runtime.configured_task_workers" class="text-xs font-normal text-slate-400">
                                    / {{ item.runtime.configured_task_workers }}
                                </small>
                            </strong>
                        </div>
                        <div class="rounded-xl bg-slate-50 p-3">
                            <span class="block text-[11px] font-medium text-slate-500">Toplam Bellek</span>
                            <strong class="mt-0.5 block text-base text-slate-800">{{ formatMemory(item.runtime.total_rss_mb) }}</strong>
                        </div>
                        <div class="rounded-xl bg-slate-50 p-3">
                            <span class="block text-[11px] font-medium text-slate-500">CPU %</span>
                            <strong class="mt-0.5 block text-base text-slate-800">%{{ item.runtime.total_cpu_pct }}</strong>
                        </div>

                        <div class="rounded-xl bg-slate-50 p-3">
                            <span class="block text-[11px] font-medium text-slate-500">Ort. / Tepe Worker</span>
                            <strong class="mt-0.5 block text-sm text-slate-800">
                                {{ item.runtime.avg_worker_rss_mb }} / {{ item.runtime.peak_worker_rss_mb }} MB
                            </strong>
                        </div>
                        <div class="rounded-xl bg-slate-50 p-3">
                            <span class="block text-[11px] font-medium text-slate-500">Yanıt / TCP</span>
                            <strong class="mt-0.5 block text-sm text-slate-800">
                                <template v-if="item.runtime.http_latency_ms !== null">
                                    {{ item.runtime.http_latency_ms }} ms
                                    <small v-if="item.runtime.http_status" class="ml-1 rounded bg-slate-200 px-1 py-0.5 text-[10px] font-semibold text-slate-700">
                                        HTTP {{ item.runtime.http_status }}
                                    </small>
                                </template>
                                <template v-else-if="item.runtime.tcp_latency_ms !== null">
                                    {{ item.runtime.tcp_latency_ms }} ms (TCP)
                                </template>
                                <template v-else>—</template>
                            </strong>
                        </div>
                        <div class="rounded-xl bg-slate-50 p-3">
                            <span class="block text-[11px] font-medium text-slate-500">Çalışma Süresi</span>
                            <strong class="mt-0.5 block text-sm text-slate-800">{{ item.runtime.uptime_human || '—' }}</strong>
                        </div>
                        <div class="rounded-xl bg-slate-50 p-3">
                            <span class="block text-[11px] font-medium text-slate-500">Aktif Bağlantı</span>
                            <strong class="mt-0.5 block text-sm text-slate-800">{{ item.runtime.active_connections }}</strong>
                        </div>
                    </div>

                    <!-- Secondary Meta -->
                    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 text-[11px] text-slate-500">
                        <span>Master PID: <strong class="font-mono text-slate-700">{{ item.runtime.master_pid || '—' }}</strong></span>
                        <span>Manager PID: <strong class="font-mono text-slate-700">{{ item.runtime.manager_pid || '—' }}</strong></span>
                        <span>Süreç: <strong class="text-slate-700">{{ item.runtime.process_count }}</strong></span>
                        <span v-if="item.runtime.configured_max_requests">Max Req: <strong class="text-slate-700">{{ item.runtime.configured_max_requests }}</strong></span>
                        <span v-if="item.runtime.reactor_threads">Reactor: <strong class="text-slate-700">{{ item.runtime.reactor_threads }}</strong></span>
                        <span v-if="item.runtime.log_size_kb !== null">Log: <strong class="text-slate-700">{{ item.runtime.log_size_kb }} KB</strong></span>
                        <span v-if="item.last_action_at" class="ml-auto">
                            Son işlem: <strong class="text-slate-700">{{ actionLabel(item.last_action) }}</strong> ({{ formatDateTime(item.last_action_at) }})
                        </span>
                    </div>

                    <!-- Warnings -->
                    <div v-if="item.runtime.state_port_mismatch || item.runtime.tcp_error || (!item.runtime.can_control && item.project_path)" class="space-y-1.5 px-5 pt-3">
                        <div v-if="item.runtime.state_port_mismatch" class="rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
                            <i class="pi pi-info-circle mr-1"></i>
                            Projedeki <code>octane-server-state.json</code> dosyası farklı bir port gösteriyor. Start/Stop doğrudan bu port PID'i üzerinden yönetilir.
                        </div>
                        <div v-if="!item.runtime.running && item.runtime.tcp_error" class="rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
                            <i class="pi pi-times-circle mr-1"></i>{{ item.runtime.tcp_error }}
                        </div>
                        <div v-if="!item.runtime.can_control" class="rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-600">
                            <i class="pi pi-lock mr-1"></i>
                            Start/Restart/Stop yalnızca yerel host ve geçerli Laravel proje dizini (<code>artisan</code>) için aktiftir.
                        </div>
                    </div>

                    <!-- Action Bar -->
                    <div class="mt-auto flex flex-wrap items-center justify-between gap-2 p-5 pt-4">
                        <p v-if="item.notes" class="min-w-0 flex-1 truncate text-xs text-slate-500" :title="item.notes">
                            {{ item.notes }}
                        </p>
                        <span v-else class="flex-1"></span>

                        <div v-if="canEdit" class="flex flex-wrap items-center gap-2">
                            <Button
                                label="Start"
                                icon="pi pi-play"
                                size="small"
                                :severity="item.runtime.running ? 'secondary' : 'success'"
                                :outlined="item.runtime.running"
                                :disabled="item.runtime.running || !item.runtime.can_control || Boolean(actionLoading[item.id])"
                                :loading="actionLoading[item.id] === 'start'"
                                :title="item.runtime.running ? 'Sunucu zaten çalışıyor' : 'Sunucuyu başlat'"
                                @click="startServer(item)"
                            />
                            <Button
                                label="Reload"
                                icon="pi pi-sync"
                                size="small"
                                severity="info"
                                outlined
                                :disabled="!item.runtime.running || !item.runtime.can_control || Boolean(actionLoading[item.id])"
                                :loading="actionLoading[item.id] === 'reload'"
                                :title="item.runtime.running ? 'Worker süreçlerini kesintisiz yenile' : 'Sunucu çalışmıyor'"
                                @click="reloadServer(item)"
                            />
                            <Button
                                label="Restart"
                                icon="pi pi-refresh"
                                size="small"
                                severity="warn"
                                outlined
                                :disabled="!item.runtime.running || !item.runtime.can_control || Boolean(actionLoading[item.id])"
                                :loading="actionLoading[item.id] === 'restart'"
                                :title="item.runtime.running ? 'Durdurup yeniden başlat' : 'Sunucu çalışmıyor'"
                                @click="confirmFullRestart(item)"
                            />
                            <Button
                                label="Stop"
                                icon="pi pi-power-off"
                                size="small"
                                severity="danger"
                                outlined
                                :disabled="!item.runtime.running || !item.runtime.can_control || Boolean(actionLoading[item.id])"
                                :loading="actionLoading[item.id] === 'stop'"
                                :title="item.runtime.running ? 'Sunucuyu durdur' : 'Sunucu zaten durdurulmuş'"
                                @click="confirmStop(item)"
                            />
                        </div>
                    </div>
                </article>
            </div>
        </section>

        <!-- TAB 2: Capacity Planner (preserved) -->
        <div v-show="activeTab === 'planner'" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(390px,0.9fr)]">
            <section class="space-y-6">
                <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div class="mb-5 flex items-start justify-between gap-4">
                        <div>
                            <h2 class="font-semibold text-slate-800">Sunucu kaynakları ve Octane</h2>
                            <p class="mt-1 text-sm text-slate-500">CPU/RAM otomatik doldurulur. Her projede ölçülen worker RSS değeri kullanılır ve worker hedefi tüm Octane server’larına dağıtılır.</p>
                        </div>
                        <i class="pi pi-microchip text-xl text-sky-600"></i>
                    </div>
                    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">CPU çekirdeği</span><InputNumber v-model="form.cpuCores" :min="1" :max="512" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">RAM (GB)</span><InputNumber v-model="form.ramGb" :min="0.5" :max="4096" :step="0.5" :min-fraction-digits="1" :max-fraction-digits="1" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">Toplam worker hedefi <small class="font-normal text-slate-400">(0 = otomatik)</small></span><InputNumber v-model="form.workers" :min="0" :max="512" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">Worker RSS güvenlik payı (%)</span><InputNumber v-model="form.workerSafetyPct" :min="0" :max="200" :step="5" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">Makine RAM boşluk payı (%)</span><InputNumber v-model="form.memoryHeadroomPct" :min="0" :max="60" :step="5" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">Octane motoru</span><Select v-model="form.server" :options="serverOptions" option-label="label" option-value="value" class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">OCTANE_MAX_REQUESTS</span><InputNumber v-model="form.maxRequests" :min="100" :max="100000" :step="100" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">OCTANE_HOST</span><InputText v-model="form.host" class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">OCTANE_PORT · başlangıç portu</span><InputNumber v-model="form.portStart" :min="1024" :max="65535" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">SWOOLE_TASK_WORKERS / server <small class="font-normal text-slate-400">(0 = otomatik)</small></span><InputNumber v-model="form.taskWorkers" :min="0" :max="64" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">SWOOLE_REACTOR_THREADS / server <small class="font-normal text-slate-400">(0 = otomatik)</small></span><InputNumber v-model="form.reactorThreads" :min="0" :max="64" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">SWOOLE_GZIP_LEVEL</span><InputNumber v-model="form.gzipLevel" :min="0" :max="9" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">SWOOLE_LOG_LEVEL</span><Select v-model="form.logLevel" :options="logLevelOptions" option-label="label" option-value="value" class="w-full" /></label>
                        <div class="flex flex-wrap items-center gap-6 sm:col-span-2">
                            <label class="flex cursor-pointer items-center gap-2 text-sm text-slate-600"><Checkbox v-model="form.https" binary input-id="octane-https" />OCTANE_HTTPS=true</label>
                            <label class="flex cursor-pointer items-center gap-2 text-sm text-slate-600"><Checkbox v-model="form.staticHandler" binary input-id="static-handler" />SWOOLE_STATIC_HANDLER=true</label>
                        </div>
                    </div>
                    <div class="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
                        <i class="pi pi-info-circle text-sky-600"></i>
                        <span>{{ hardware.platform }} · {{ hardware.cpuCores }} kullanılabilir CPU / {{ hardware.ramGb }} GB RAM</span>
                        <span v-if="hardware.limitedByContainer" class="font-semibold text-amber-700">· Container limitleri kullanılıyor</span>
                    </div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div class="mb-5"><h2 class="font-semibold text-slate-800">Sunucu altyapı rezervleri</h2><p class="mt-1 text-sm text-slate-500">Octane worker hesabından önce makinedeki temel servisler için CPU ve RAM ayırın.</p></div>
                    <div class="space-y-2">
                        <div v-for="item in infrastructure" :key="item.key" class="grid grid-cols-[auto_minmax(0,1fr)_105px_105px] items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                            <Checkbox v-model="item.enabled" binary :input-id="`infra-${item.key}`" />
                            <label :for="`infra-${item.key}`" class="cursor-pointer text-sm font-medium text-slate-700">{{ item.label }}</label>
                            <label class="text-xs text-slate-500"><span class="mb-1 block">CPU</span><InputNumber v-model="item.cpu" :min="0" :max="512" :step="0.25" :min-fraction-digits="0" :max-fraction-digits="2" class="w-full" input-class="w-full !px-2 !py-2 text-xs" /></label>
                            <label class="text-xs text-slate-500"><span class="mb-1 block">RAM GB</span><InputNumber v-model="item.ram" :min="0" :max="4096" :step="0.5" :min-fraction-digits="0" :max-fraction-digits="1" class="w-full" input-class="w-full !px-2 !py-2 text-xs" /></label>
                        </div>
                    </div>
                    <div class="mt-4 flex flex-wrap gap-x-6 gap-y-2 rounded-xl bg-sky-50 px-4 py-3 text-sm">
                        <span class="text-slate-600">Aktif altyapı rezervi: <strong class="text-slate-800">{{ recommendation.infrastructureCpu }} CPU · {{ recommendation.infrastructureRam }} GB RAM</strong></span>
                    </div>
                    <Message severity="info" :closable="false" class="mt-4 text-xs">Başlangıç değerleridir; MySQL buffer pool, Redis maxmemory, PHP-FPM pm.max_children ve Docker/container limitlerinizdeki gerçek değerlere göre CPU/RAM rezervlerini düzenleyin.</Message>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
                        <div><h2 class="font-semibold text-slate-800">Laravel projeleri ve Octane server sayısı</h2><p class="mt-1 text-sm text-slate-500">Panel, Seller, Producer ve ileride eklenecek Laravel projeleri.</p></div>
                        <Button label="Proje ekle" icon="pi pi-plus" size="small" outlined @click="addProject" />
                    </div>
                    <div class="space-y-3">
                        <div v-for="(project, index) in projects" :key="project.id" class="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                            <div class="mb-3 flex items-center justify-between">
                                <span class="text-xs font-bold uppercase tracking-wide text-slate-500">Laravel projesi {{ index + 1 }}</span>
                                <Button v-if="projects.length > 1" icon="pi pi-trash" severity="danger" text rounded size="small" aria-label="Projeyi sil" @click="removeProject(project.id)" />
                            </div>
                            <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_130px_170px]">
                                <label class="space-y-1.5"><span class="block text-xs font-medium text-slate-600">Proje adı</span><InputText v-model="project.name" class="w-full" placeholder="Örn: Seller" /></label>
                                <label class="space-y-1.5"><span class="block text-xs font-medium text-slate-600">Laravel proje dizini</span><InputText v-model="project.path" class="w-full" placeholder="/www/wwwroot/seller.domain.com" /></label>
                                <label class="space-y-1.5"><span class="block text-xs font-medium text-slate-600">Octane server sayısı</span><InputNumber v-model="project.servers" :min="1" :max="64" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                                <label class="space-y-1.5"><span class="block text-xs font-medium text-slate-600">Worker tepe RSS (MB)</span><InputNumber v-model="project.workerRssMb" :min="64" :max="8192" :step="64" :use-grouping="false" class="w-full" input-class="w-full" /></label>
                            </div>
                            <p class="mt-2 text-xs text-slate-500">{{ project.workerRssMb }} MB ölçüm + {{ form.workerSafetyPct }}% güvenlik = {{ Math.ceil(project.workerRssMb * (1 + form.workerSafetyPct / 100)) }} MB/worker RAM rezervi.</p>
                        </div>
                    </div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div class="mb-5"><h2 class="font-semibold text-slate-800">Uygulama yükü</h2><p class="mt-1 text-sm text-slate-500">Mağaza ve üretici sayılarını profilinizle eşleştirin.</p></div>
                    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">E-ticaret mağazası</span><InputNumber v-model="form.shopCount" :min="1" :max="1000000" class="w-full" input-class="w-full" /></label>
                        <label class="space-y-2"><span class="block text-sm font-medium text-slate-600">Üretici sistemi</span><InputNumber v-model="form.producerCount" :min="1" :max="1000000" class="w-full" input-class="w-full" /></label>
                    </div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div class="mb-5"><h2 class="font-semibold text-slate-800">Harici servisler</h2><p class="mt-1 text-sm text-slate-500">Aynı sunucuda çalışacak servisleri seçerek CPU/RAM rezervini hesaba katın.</p></div>
                    <div class="space-y-3">
                        <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-[auto_minmax(0,1fr)_190px]">
                            <Checkbox v-model="form.instagram" binary input-id="instagram" />
                            <label for="instagram" class="cursor-pointer"><span class="block text-sm font-semibold text-slate-700">Instagram sistemi</span><span class="text-xs text-slate-500">Uygulama yükü yaklaşık 0.5 CPU / 0.5 GB RAM</span></label>
                            <Select v-model="form.instagramMode" :options="runtimeOptions" option-label="label" option-value="value" class="col-start-2 w-full sm:col-start-auto" />
                        </div>
                        <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-[auto_minmax(0,1fr)_190px]">
                            <Checkbox v-model="form.ai" binary input-id="ai" />
                            <label for="ai" class="cursor-pointer"><span class="block text-sm font-semibold text-slate-700">Yapay zekâ</span><span class="text-xs text-slate-500">Harici API veya yerel Docker modeli</span></label>
                            <Select v-model="form.aiMode" :options="aiOptions" option-label="label" option-value="value" class="col-start-2 w-full sm:col-start-auto" />
                        </div>
                        <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-[auto_minmax(0,1fr)_190px]">
                            <Checkbox v-model="form.search" binary input-id="search" />
                            <label for="search" class="cursor-pointer"><span class="block text-sm font-semibold text-slate-700">Mantıksal ürün arama</span><span class="text-xs text-slate-500">Node.js veya Docker · uygulama yükü 0.5–1 GB RAM</span></label>
                            <Select v-model="form.searchMode" :options="runtimeOptions" option-label="label" option-value="value" class="col-start-2 w-full sm:col-start-auto" />
                        </div>
                    </div>
                </div>
            </section>

            <aside class="space-y-6 xl:sticky xl:top-5">
                <div class="overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-sm">
                    <div class="bg-gradient-to-r from-sky-700 to-cyan-600 p-6 text-white">
                        <div class="text-sm font-medium text-sky-100">OCTANE KAPASİTE ÖNERİSİ</div>
                        <div class="mt-1 flex flex-wrap items-baseline gap-x-5 gap-y-1">
                            <span><strong class="text-5xl font-bold tracking-tight">{{ recommendation.totalServers }}</strong><span class="ml-2 text-sky-100">server</span></span>
                            <span><strong class="text-5xl font-bold tracking-tight">{{ recommendation.totalWorkers }}</strong><span class="ml-2 text-sky-100">toplam worker</span></span>
                        </div>
                        <div class="mt-2 text-xs text-sky-100">{{ recommendation.requestedWorkers === 0 ? `Otomatik dağıtım · kaynak üst sınırı ${recommendation.safeCapacity} worker` : `Kaynak sınırı ${recommendation.safeCapacity} worker` }}</div>
                    </div>
                    <div class="grid grid-cols-2 gap-3 p-5">
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">HTTP worker RAM havuzu</span><strong class="text-lg text-slate-800">{{ recommendation.ramForHttpWorkersGb }} GB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Worker CPU payı</span><strong class="text-lg text-slate-800">{{ recommendation.availableCpu }} çekirdek</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Ortalama RAM bütçesi / worker</span><strong class="text-lg text-slate-800">{{ recommendation.perWorkerRamBudgetMb }} MB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Tahmini RSS / worker</span><strong class="text-lg text-slate-800">{{ recommendation.averageWorkerRssMb }} MB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Worker'lardan sonra boş RAM</span><strong class="text-lg text-slate-800">{{ recommendation.availableRamGb }} GB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Task worker toplamı</span><strong class="text-sm text-slate-800">{{ recommendation.totalTaskWorkers }} · {{ recommendation.taskWorkersPerServer }} / server</strong></div>
                    </div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 class="mb-3 text-sm font-semibold text-slate-700">Server başına worker ve port dağılımı</h2>
                    <div class="space-y-2">
                        <div v-for="instance in recommendation.instances" :key="instance.program" class="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                            <span class="min-w-0 truncate font-medium text-slate-700">{{ instance.name }} · #{{ instance.index }}</span>
                            <span class="shrink-0 text-right text-slate-500">:{{ instance.port }} · {{ instance.workers }} worker</span>
                        </div>
                    </div>
                </div>

                <div class="space-y-2">
                    <Message v-for="warning in recommendation.warnings" :key="warning" severity="warn" :closable="false" class="text-sm">{{ warning }}</Message>
                    <Message v-if="!recommendation.warnings.length" severity="success" :closable="false" class="text-sm">Kaynak planı temel sınırlar içinde görünüyor.</Message>
                </div>

                <div class="rounded-2xl border border-sky-200 bg-white p-5 shadow-sm">
                    <div class="mb-4"><h2 class="text-sm font-semibold text-slate-800">.env ayarları · proje başına</h2></div>
                    <div v-for="envFile in recommendation.envFiles" :key="envFile.id" class="mb-4 last:mb-0">
                        <div class="mb-2 flex items-center justify-between gap-3">
                            <div><h3 class="text-sm font-semibold text-slate-700">{{ envFile.name }}</h3><span class="text-xs text-slate-500">:{{ envFile.port }}</span></div>
                            <div class="flex gap-1">
                                <Button icon="pi pi-copy" text rounded size="small" aria-label=".env kopyala" @click="copyConfig(envFile.content, `${envFile.name} .env ayarları`)" />
                                <Button icon="pi pi-download" text rounded size="small" aria-label=".env indir" @click="downloadFile(envFile.content, `mobix-${envFile.slug}.env.example`)" />
                            </div>
                        </div>
                        <pre class="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-900 p-4 text-xs leading-5 text-cyan-200">{{ envFile.content }}</pre>
                    </div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div class="mb-2 flex items-center justify-between gap-3">
                        <h2 class="text-sm font-semibold text-slate-700">Supervisor yapılandırması</h2>
                        <Button label="Kopyala" icon="pi pi-copy" size="small" text @click="copyConfig(recommendation.supervisor, 'Supervisor yapılandırması')" />
                    </div>
                    <pre class="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-900 p-4 text-xs leading-5 text-cyan-200">{{ recommendation.supervisor }}</pre>
                    <Button label="Supervisor yapılandırmasını indir" icon="pi pi-download" class="mt-3 w-full" @click="downloadFile(recommendation.supervisor, 'mobix-octane.conf')" />

                    <div class="mb-2 mt-6 flex items-center justify-between gap-3">
                        <h2 class="text-sm font-semibold text-slate-700">Nginx upstream dağıtımı</h2>
                        <Button label="Kopyala" icon="pi pi-copy" size="small" text @click="copyConfig(recommendation.nginx, 'Nginx upstream yapılandırması')" />
                    </div>
                    <pre class="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-900 p-4 text-xs leading-5 text-cyan-200">{{ recommendation.nginx }}</pre>
                    <Button label="Nginx upstream indir" icon="pi pi-download" severity="secondary" outlined class="mt-3 w-full" @click="downloadFile(recommendation.nginx, 'mobix-octane-upstreams.conf')" />
                </div>
            </aside>
        </div>

        <!-- Add / Edit Octane Server Dialog -->
        <Dialog
            v-model:visible="serverDialogVisible"
            :header="editingServerId ? 'Octane Sunucusunu Düzenle' : 'Yeni Octane Sunucusu Ekle'"
            modal
            class="w-full max-w-2xl"
        >
            <div class="space-y-4">
                <div v-if="detectedProjectOptions.length" class="rounded-xl border border-sky-100 bg-sky-50/60 p-3">
                    <label class="block text-xs font-semibold text-sky-800">Algılanan Laravel projelerinden hızlı doldur</label>
                    <Select
                        v-model="selectedDetectedProject"
                        :options="detectedProjectOptions"
                        option-label="label"
                        placeholder="Bir proje seçin (opsiyonel)..."
                        class="mt-2 w-full"
                        @update:model-value="applyDetectedProject"
                    />
                </div>

                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label class="space-y-1.5">
                        <span class="block text-sm font-medium text-slate-700">Sunucu Adı *</span>
                        <InputText v-model="serverForm.name" class="w-full" placeholder="Örn: Panel" />
                        <small v-if="formErrors.name" class="text-xs text-rose-600">{{ formErrors.name[0] }}</small>
                    </label>

                    <label class="space-y-1.5">
                        <span class="block text-sm font-medium text-slate-700">Octane Motoru</span>
                        <Select v-model="serverForm.server" :options="serverOptions" option-label="label" option-value="value" class="w-full" />
                    </label>

                    <label class="space-y-1.5">
                        <span class="block text-sm font-medium text-slate-700">OCTANE_HOST *</span>
                        <InputText v-model="serverForm.octane_host" class="w-full font-mono" placeholder="127.0.0.1" />
                        <small v-if="formErrors.octane_host" class="text-xs text-rose-600">{{ formErrors.octane_host[0] }}</small>
                    </label>

                    <label class="space-y-1.5">
                        <span class="block text-sm font-medium text-slate-700">OCTANE_PORT *</span>
                        <InputNumber v-model="serverForm.octane_port" :min="1" :max="65535" :use-grouping="false" class="w-full" input-class="w-full font-mono" />
                        <small v-if="formErrors.octane_port" class="text-xs text-rose-600">{{ formErrors.octane_port[0] }}</small>
                    </label>

                    <label class="space-y-1.5 sm:col-span-2">
                        <span class="block text-sm font-medium text-slate-700">Laravel Proje Dizini</span>
                        <InputText v-model="serverForm.project_path" class="w-full font-mono text-sm" placeholder="/www/wwwroot/panel.mobix.net.tr" />
                        <small class="block text-[11px] text-slate-500">Start / Restart / Stop ve log okuma için yerel Laravel dizini (içinde <code>artisan</code> dosyası olmalı).</small>
                        <small v-if="formErrors.project_path" class="text-xs text-rose-600">{{ formErrors.project_path[0] }}</small>
                    </label>

                    <label class="space-y-1.5">
                        <span class="block text-sm font-medium text-slate-700">Workers <small class="font-normal text-slate-400">(boş = config)</small></span>
                        <InputNumber v-model="serverForm.workers" :min="0" :max="512" :use-grouping="false" class="w-full" input-class="w-full" placeholder="Otomatik" />
                    </label>

                    <label class="space-y-1.5">
                        <span class="block text-sm font-medium text-slate-700">Task Workers <small class="font-normal text-slate-400">(boş = config)</small></span>
                        <InputNumber v-model="serverForm.task_workers" :min="0" :max="256" :use-grouping="false" class="w-full" input-class="w-full" placeholder="Otomatik" />
                    </label>

                    <label class="space-y-1.5">
                        <span class="block text-sm font-medium text-slate-700">Max Requests</span>
                        <InputNumber v-model="serverForm.max_requests" :min="0" :max="1000000" :use-grouping="false" class="w-full" input-class="w-full" placeholder="2000" />
                    </label>

                    <div class="flex flex-wrap items-center gap-5 pt-6">
                        <label class="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                            <Checkbox v-model="serverForm.watch" binary input-id="dlg-watch" />
                            <span>--watch</span>
                        </label>
                        <label class="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                            <Checkbox v-model="serverForm.https" binary input-id="dlg-https" />
                            <span>HTTPS</span>
                        </label>
                    </div>

                    <label class="space-y-1.5 sm:col-span-2">
                        <span class="block text-sm font-medium text-slate-700">Not</span>
                        <Textarea v-model="serverForm.notes" rows="2" class="w-full" placeholder="Opsiyonel açıklama..." />
                    </label>
                </div>
            </div>

            <template #footer>
                <Button label="İptal" severity="secondary" text @click="serverDialogVisible = false" />
                <Button :label="editingServerId ? 'Güncelle' : 'Kaydet'" icon="pi pi-check" :loading="savingServer" @click="saveServer" />
            </template>
        </Dialog>

        <!-- Logs Dialog -->
        <Dialog
            v-model:visible="logsDialogVisible"
            :header="logsServer ? `Loglar · ${logsServer.name} (${logsServer.octane_host}:${logsServer.octane_port})` : 'Loglar'"
            modal
            class="w-full max-w-4xl"
        >
            <div class="space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div class="min-w-0">
                        <span v-if="logsData.path" class="font-mono text-slate-700">{{ logsData.path }}</span>
                        <span v-else>{{ logsData.message || 'Log dosyası bulunamadı.' }}</span>
                        <span v-if="logsData.size_kb !== null" class="ml-2">({{ logsData.size_kb }} KB)</span>
                    </div>
                    <div class="flex items-center gap-2">
                        <Select v-model="logsLineCount" :options="logLineOptions" option-label="label" option-value="value" size="small" class="w-36" @change="loadLogs" />
                        <Button icon="pi pi-copy" size="small" severity="secondary" outlined @click="copyConfig((logsData.lines || []).join('\n'), 'Log içeriği')" />
                        <Button icon="pi pi-refresh" size="small" severity="secondary" outlined :loading="logsLoading" @click="loadLogs" />
                    </div>
                </div>
                <pre class="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-900 p-4 font-mono text-xs leading-5 text-slate-200">{{ logsData.lines?.length ? logsData.lines.join('\n') : (logsLoading ? 'Yükleniyor...' : 'Görüntülenecek log satırı yok.') }}</pre>
            </div>
        </Dialog>
    </div>
</template>
