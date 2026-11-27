<script setup>
import { computed, reactive, ref } from 'vue';
import { Head } from '@inertiajs/vue3';
import AdminLayout from '../../AdminLayout.vue';
import Button from 'primevue/button';
import Checkbox from 'primevue/checkbox';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import { useToast } from 'primevue/usetoast';

defineOptions({ layout: AdminLayout });

const props = defineProps({
    hardware: { type: Object, required: true },
});

const toast = useToast();
const detecting = ref(false);
const hardware = reactive({ ...props.hardware });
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

const serverOptions = [
    { label: 'Swoole', value: 'swoole' },
    { label: 'RoadRunner', value: 'roadrunner' },
    { label: 'FrankenPHP', value: 'frankenphp' },
];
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
        ramForHttpWorkersGb: Number((availableRamForWorkers).toFixed(1)),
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
        const response = await fetch('/server/octane/hardware', { headers: { Accept: 'application/json' }, cache: 'no-store' });
        if (!response.ok) throw new Error('Sunucu kaynakları okunamadı.');
        const result = await response.json();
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
</script>

<template>
    <Head title="Octane Kapasite Planlayıcı" />

    <div class="mx-auto max-w-7xl space-y-6 pb-8">
        <header class="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:flex-row md:items-center">
            <div>
                <div class="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-sky-600">
                    <i class="pi pi-server"></i><span>Sunucu yönetimi</span>
                </div>
                <h1 class="text-2xl font-bold tracking-tight text-slate-800 md:text-3xl">Octane kapasite planlayıcı</h1>
                <p class="mt-2 max-w-2xl text-sm text-slate-500">Her Laravel projesinin Octane sunucularını ayrı tanımlayın; CPU ve RAM kapasitesini tüm projeler arasında paylaştırın.</p>
            </div>
            <Button label="Sunucudan otomatik algıla" icon="pi pi-refresh" :loading="detecting" severity="secondary" outlined @click="detectHardware" />
        </header>

        <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(390px,0.9fr)]">
            <section class="space-y-6">
                <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div class="mb-5 flex items-start justify-between gap-4">
                        <div><h2 class="font-semibold text-slate-800">Sunucu kaynakları ve Octane</h2><p class="mt-1 text-sm text-slate-500">CPU/RAM otomatik doldurulur. Her projede ölçülen worker RSS değeri kullanılır ve worker hedefi tüm Octane server’larına dağıtılır.</p></div>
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
                    <Message severity="info" :closable="false" class="mt-4 text-xs">Başlangıç değerleridir; MySQL buffer pool, Redis maxmemory, PHP-FPM pm.max_children ve Docker/container limitlerinizdeki gerçek değerlere göre CPU/RAM rezervlerini düzenleyin. Node.js uygulama yükleri ayrıca servis rezervlerinde hesaba katılır.</Message>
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
                            <p class="mt-2 text-xs text-slate-500">Gerçek trafik/yük testi sırasındaki bir worker’ın en yüksek RSS belleğini girin. {{ project.workerRssMb }} MB ölçüm + {{ form.workerSafetyPct }}% güvenlik = {{ Math.ceil(project.workerRssMb * (1 + form.workerSafetyPct / 100)) }} MB/worker RAM rezervi.</p>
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
                    <Message severity="info" :closable="false" class="mt-4 text-sm">Yerel yapay zekâ için 3 CPU / 8 GB RAM başlangıç rezervi kullanılır. Gerçek ihtiyaç model boyutuna ve GPU kullanımına göre değişebilir.</Message>
                </div>
            </section>

            <aside class="space-y-6 xl:sticky xl:top-5">
                <div class="overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-sm">
                    <div class="bg-gradient-to-r from-sky-700 to-cyan-600 p-6 text-white">
                        <div class="text-sm font-medium text-sky-100">OCTANE KAPASİTE ÖNERİSİ</div>
                        <div class="mt-1 flex flex-wrap items-baseline gap-x-5 gap-y-1"><span><strong class="text-5xl font-bold tracking-tight">{{ recommendation.totalServers }}</strong><span class="ml-2 text-sky-100">server</span></span><span><strong class="text-5xl font-bold tracking-tight">{{ recommendation.totalWorkers }}</strong><span class="ml-2 text-sky-100">toplam worker</span></span></div>
                        <div class="mt-2 text-xs text-sky-100">{{ recommendation.requestedWorkers === 0 ? `Otomatik dağıtım · kaynak üst sınırı ${recommendation.safeCapacity} worker` : `Kaynak sınırı ${recommendation.safeCapacity} worker` }}</div>
                    </div>
                    <div class="grid grid-cols-2 gap-3 p-5">
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">HTTP worker RAM havuzu</span><strong class="text-lg text-slate-800">{{ recommendation.ramForHttpWorkersGb }} GB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Worker CPU payı</span><strong class="text-lg text-slate-800">{{ recommendation.availableCpu }} çekirdek</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Ortalama RAM bütçesi / worker</span><strong class="text-lg text-slate-800">{{ recommendation.perWorkerRamBudgetMb }} MB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Tahmini RSS / worker</span><strong class="text-lg text-slate-800">{{ recommendation.averageWorkerRssMb }} MB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Worker'lardan sonra boş RAM</span><strong class="text-lg text-slate-800">{{ recommendation.availableRamGb }} GB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Toplam kaynak</span><strong class="text-sm text-slate-800">{{ recommendation.cpuCores }} CPU · {{ recommendation.ramGb }} GB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Altyapı rezervi</span><strong class="text-sm text-slate-800">{{ recommendation.infrastructureCpu }} CPU · {{ recommendation.infrastructureRam }} GB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Harici servis rezervi</span><strong class="text-sm text-slate-800">{{ recommendation.serviceCpu }} CPU · {{ recommendation.serviceRam }} GB</strong></div>
                        <div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs text-slate-500">Task worker toplamı</span><strong class="text-sm text-slate-800">{{ recommendation.totalTaskWorkers }} · {{ recommendation.taskWorkersPerServer }} / server</strong></div>
                    </div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 class="mb-3 text-sm font-semibold text-slate-700">Server başına worker ve port dağılımı</h2>
                    <div class="space-y-2">
                        <div v-for="instance in recommendation.instances" :key="instance.program" class="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                            <span class="min-w-0 truncate font-medium text-slate-700">{{ instance.name }} · #{{ instance.index }}</span>
                            <span class="shrink-0 text-right text-slate-500">:{{ instance.port }} · {{ instance.workers }} worker<br>{{ instance.workerRssMb }} MB RSS / {{ instance.reservedRamPerWorkerMb }} MB ayrıldı per worker</span>
                        </div>
                    </div>
                </div>

                <div class="space-y-2">
                    <Message v-for="warning in recommendation.warnings" :key="warning" severity="warn" :closable="false" class="text-sm">{{ warning }}</Message>
                    <Message v-if="!recommendation.warnings.length" severity="success" :closable="false" class="text-sm">Kaynak planı temel sınırlar içinde görünüyor. Üretim trafiğiyle yük testi yapın.</Message>
                </div>

                <div class="rounded-2xl border border-sky-200 bg-white p-5 shadow-sm">
                    <div class="mb-4"><h2 class="text-sm font-semibold text-slate-800">.env ayarları · proje başına</h2><p class="mt-1 text-xs leading-5 text-slate-500">Her bloğu yalnızca başlığında yazan Laravel projesinin kendi .env dosyasına ekleyin.</p></div>
                    <div v-for="envFile in recommendation.envFiles" :key="envFile.id" class="mb-4 last:mb-0">
                        <div class="mb-2 flex items-center justify-between gap-3"><div><h3 class="text-sm font-semibold text-slate-700">{{ envFile.name }}</h3><span class="text-xs text-slate-500">{{ envFile.path || 'Proje dizini girilmedi' }} · varsayılan port {{ envFile.port }}</span></div><div class="flex gap-1"><Button icon="pi pi-copy" text rounded size="small" aria-label=".env kopyala" @click="copyConfig(envFile.content, `${envFile.name} .env ayarları`)" /><Button icon="pi pi-download" text rounded size="small" aria-label=".env indir" @click="downloadFile(envFile.content, `mobix-${envFile.slug}.env.example`)" /></div></div>
                        <pre class="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-900 p-4 text-xs leading-5 text-cyan-200">{{ envFile.content }}</pre>
                    </div>
                    <Message severity="info" :closable="false" class="mt-4 text-xs">Bir projede birden fazla Octane server varsa burada ilk server portu gösterilir. Diğer port/worker değerleri üretilen Supervisor komutlarında ayrı tanımlanır. SWOOLE_* değerlerinin çalışması için her projenin config/octane.php dosyası bu .env değişkenlerini okumalıdır; Panel projesinde bu eşleştirme mevcut.</Message>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div class="mb-2 flex items-center justify-between gap-3"><h2 class="text-sm font-semibold text-slate-700">Supervisor · tüm Laravel projeleri</h2><Button label="Kopyala" icon="pi pi-copy" size="small" text @click="copyConfig(recommendation.supervisor, 'Supervisor yapılandırması')" /></div>
                    <pre class="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-900 p-4 text-xs leading-5 text-cyan-200">{{ recommendation.supervisor }}</pre>
                    <Button label="Supervisor yapılandırmasını indir" icon="pi pi-download" class="mt-3 w-full" @click="downloadFile(recommendation.supervisor, 'mobix-octane.conf')" />

                    <div class="mb-2 mt-6 flex items-center justify-between gap-3"><h2 class="text-sm font-semibold text-slate-700">Nginx upstream dağıtımı</h2><Button label="Kopyala" icon="pi pi-copy" size="small" text @click="copyConfig(recommendation.nginx, 'Nginx upstream yapılandırması')" /></div>
                    <pre class="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-900 p-4 text-xs leading-5 text-cyan-200">{{ recommendation.nginx }}</pre>
                    <Button label="Nginx upstream indir" icon="pi pi-download" severity="secondary" outlined class="mt-3 w-full" @click="downloadFile(recommendation.nginx, 'mobix-octane-upstreams.conf')" />
                    <p class="mt-3 text-xs leading-5 text-slate-500">Her Laravel projesi için ayrı Nginx domain/server bloğunda ilgili upstream hedefini kullanın. Her Octane instance ayrı portta çalışır.</p>
                </div>

                <Message severity="info" :closable="false" class="text-sm">Her projenin worker RSS değerini gerçek yük altındaki ölçümden girin. Hesaplama bu değere güvenlik payı ekler, altyapı rezervlerini ve makine RAM boşluk payını çıkardıktan sonra RAM’in izin verdiği worker sayısını CPU kapasitesiyle birlikte sınırlar. İlk 512 MB değerleri yalnızca ölçüm girilene kadar başlangıç varsayımıdır.</Message>
            </aside>
        </div>
    </div>
</template>
