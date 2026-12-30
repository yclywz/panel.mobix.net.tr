<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Head } from '@inertiajs/vue3'
import axios from 'axios'
import AdminLayout from '../../AdminLayout.vue'

import Card from 'primevue/card'
import Tag from 'primevue/tag'
import Button from 'primevue/button'
import ProgressBar from 'primevue/progressbar'
import Select from "primevue/select";

defineOptions({ layout: AdminLayout })

const props = defineProps({
  server: Object,
})

const server_id = ref(1);
const loading = ref(false)
const refreshing = ref(false)
const errorMessage = ref('')
const lastUpdated = ref(null)
const server = ref(null)

let refreshTimer = null

const getNetwork = async (silent = false) => {
  if (silent && loading.value) return

  if (silent) refreshing.value = true
  else loading.value = true

  errorMessage.value = ''

  try {
    const { data: response } = await axios.post('server/dashboard/get-network', {
      id: server_id.value,
    })

    // API örneğinde asıl sunucu verileri response.message içerisinde geliyor.
    const payload = response?.message ?? response?.data ?? response

    if (response?.status !== undefined && Number(response.status) !== 0) {
      throw new Error(response.message || 'Sunucu verileri alınamadı.')
    }

    server.value = payload
    lastUpdated.value = new Date()
  } catch (error) {
    errorMessage.value =
        error?.response?.data?.message ||
        error?.message ||
        'Sunucu verileri alınırken bir hata oluştu.'
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const cpuUsage = computed(() => Number(server.value?.cpu?.[0] ?? 0))
const cpuCores = computed(() => {
  const values = server.value?.cpu?.[2]
  return Array.isArray(values) ? values : []
})

const memory = computed(() => {
  const item = server.value?.mem
  if (!item) return { total: 0, used: 0, free: 0, percent: 0 }

  const total = Number(item.memTotal || 0)
  const used = Number(item.memRealUsed || 0)
  const free = Math.max(total - used, 0)

  return {
    total,
    used,
    free,
    percent: total ? Math.min((used / total) * 100, 100) : 0,
  }
})

const disks = computed(() => {
  return (server.value?.disk || []).map((disk) => {
    const size = disk.size || []
    const usedPercent = Number.parseInt(String(size[3] || '0'), 10) || 0

    return {
      name: disk.path === '/' ? 'Sistem diski' : disk.path?.split('/').filter(Boolean).at(-1) || disk.filesystem,
      filesystem: disk.filesystem,
      path: disk.path,
      total: size[0] || '—',
      used: size[1] || '—',
      free: size[2] || '—',
      percent: usedPercent,
      status: disk.status || 'Bilinmiyor',
    }
  })
})

const networkInterfaces = computed(() => {
  const network = server.value?.network || {}

  return Object.entries(network)
      .filter(([name]) => name !== 'lo')
      .map(([name, item]) => ({
        name,
        upload: Number(item.up || 0),
        download: Number(item.down || 0),
        uploadTotal: Number(item.upTotal || 0),
        downloadTotal: Number(item.downTotal || 0),
        active: Number(item.up || 0) > 0 || Number(item.down || 0) > 0,
      }))
      .sort((a, b) => Number(b.active) - Number(a.active))
})

const primaryNetwork = computed(() => {
  return networkInterfaces.value.find((item) => item.name === 'enp7s0') || networkInterfaces.value[0]
})

const formatBytes = (value, decimals = 1) => {
  const bytes = Number(value)
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'

  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  // 1 byte altındaki değerlerde index -1 oluşmasını engelle.
  const index = Math.max(0, Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1))

  return `${(bytes / (1024 ** index)).toFixed(decimals)} ${units[index]}`
}

const formatRate = (value) => `${formatBytes(value)}/s`

const formatGB = (value) => `${(Number(value || 0) / 1024).toFixed(2)} GB`

const formatDate = (date) => {
  if (!date) return 'Henüz güncellenmedi'

  return new Intl.DateTimeFormat('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
}

const loadAverage = computed(() => {
  const load = server.value?.load || {}
  return [load.one, load.five, load.fifteen].map((value) => Number(value || 0).toFixed(2))
})

const cpuModel = computed(() => {
  const cpu = server.value?.cpu || []
  return typeof cpu[3] === 'string'
      ? cpu[3]
      : 'İşlemci bilgisi'
})

const systemName = computed(() => server.value?.simple_system || server.value?.system || 'Linux')
const hostname = computed(() => server.value?.hostname || 'Sunucu')
const siteTotal = computed(() => Number(server.value?.site_total || 0))
const databaseTotal = computed(() => Number(server.value?.database_total || 0))

onMounted(() => {
  getNetwork()
  refreshTimer = window.setInterval(() => getNetwork(true), 10000)
})

onBeforeUnmount(() => {
  if (refreshTimer) window.clearInterval(refreshTimer)
})
</script>

<template>
  <Head title="Sunucu Dashboard" />

  <div class="dashboard-shell min-h-full space-y-6 p-4 md:p-6 lg:p-8">
    <!-- Başlık -->
    <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <div class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary-600 dark:text-primary-400">
          Yönetim Paneli / Sistem Yönetimi
        </div>
        <h1 class="text-3xl font-bold tracking-tight text-surface-900 dark:text-surface-0">
          Sunucu Dashboard
        </h1>
        <p class="mt-1 text-sm text-surface-500">
          Sunucunuzun anlık kaynak kullanımını ve sistem durumunu takip edin.
        </p>
      </div>

      <div class="flex items-center gap-3">
        <div>
          <div>Sunucular</div>
          <Select v-model="server_id" :options="props.server" optionLabel="name" optionValue="id" @change="getNetwork()" />
        </div>
        <div class="hidden text-right sm:block">
          <div class="text-xs text-surface-500">Son güncelleme</div>
          <div class="font-medium text-surface-700 text-lg dark:text-surface-200">
            {{ formatDate(lastUpdated) }}
          </div>
        </div>
        <Button
            icon="pi pi-refresh"
            label="Yenile"
            severity="secondary"
            outlined
            size="small"
            :loading="refreshing || loading"
            @click="getNetwork()"
        />
      </div>
    </div>

    <!-- Hata -->
    <div
        v-if="errorMessage"
        class="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
    >
      <div class="flex items-center gap-2">
        <i class="pi pi-exclamation-triangle text-lg" />
        {{ errorMessage }}
      </div>
      <Button label="Tekrar dene" text size="small" @click="getNetwork()" />
    </div>

    <!-- Yükleniyor -->
    <div
        v-if="loading && !server"
        class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <Card v-for="item in 4" :key="item" class="min-h-40">
        <template #content>
          <div class="animate-pulse space-y-4">
            <div class="h-3 w-24 rounded bg-surface-200 dark:bg-surface-700" />
            <div class="h-8 w-32 rounded bg-surface-200 dark:bg-surface-700" />
            <div class="h-2 rounded bg-surface-200 dark:bg-surface-700" />
          </div>
        </template>
      </Card>
    </div>

    <template v-else-if="server">
      <!-- Sunucu özeti -->
      <Card class="overview-card overflow-hidden">
        <template #content>
          <div class="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div class="flex items-center gap-4">
              <div class="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary-100 text-primary-600 dark:bg-primary-400/10 dark:text-primary-300">
                <i class="pi pi-server text-2xl" />
              </div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="text-xl font-bold text-surface-900 dark:text-surface-0">
                    {{ hostname }}
                  </h2>
                  <span class="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400"><span class="size-2 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.12)]"></span>Çalışıyor</span>
                </div>
                <p class="mt-1 text-sm text-surface-500">{{ systemName }}</p>
                <p class="mt-1 text-xs text-surface-400">
                  {{ server.system || 'İşletim sistemi bilgisi yok' }}
                </p>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-5 md:min-w-80">
              <div>
                <div class="text-xs text-surface-500">Web sitesi</div>
                <div class="mt-1 text-xl font-bold text-surface-900 dark:text-surface-0">
                  {{ siteTotal }}
                </div>
              </div>
              <div>
                <div class="text-xs text-surface-500">Veritabanı</div>
                <div class="mt-1 text-xl font-bold text-surface-900 dark:text-surface-0">
                  {{ databaseTotal }}
                </div>
              </div>
              <div>
                <div class="text-xs text-surface-500">aaPanel</div>
                <div class="mt-1 text-xl font-bold text-surface-900 dark:text-surface-0">
                  {{ server.version || '—' }}
                </div>
              </div>
            </div>
          </div>
        </template>
      </Card>

      <!-- Ana metrikler -->
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <!-- CPU -->
        <Card>
          <template #content>
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-surface-500">CPU Kullanımı</span>
              <span class="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                                <i class="pi pi-microchip text-lg" />
                            </span>
            </div>
            <div class="mt-4 flex items-end gap-1">
                            <span class="text-3xl font-bold text-surface-900 dark:text-surface-0">
                                {{ cpuUsage.toFixed(1) }}
                            </span>
              <span class="mb-1 text-sm text-surface-500">%</span>
            </div>
            <ProgressBar :value="cpuUsage" :show-value="false" class="mt-4 h-2" />
            <div class="mt-3 flex justify-between text-xs text-surface-500">
              <span>{{ cpuCores.length || 16 }} mantıksal çekirdek</span>
              <span>{{ cpuUsage < 70 ? 'Normal' : 'Yüksek' }}</span>
            </div>
          </template>
        </Card>

        <!-- RAM -->
        <Card>
          <template #content>
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-surface-500">RAM Kullanımı</span>
              <span class="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
                                <i class="pi pi-database text-lg" />
                            </span>
            </div>
            <div class="mt-4">
                            <span class="text-3xl font-bold text-surface-900 dark:text-surface-0">
                                {{ formatGB(memory.used) }}
                            </span>
            </div>
            <ProgressBar :value="memory.percent" :show-value="false" class="mt-4 h-2" />
            <div class="mt-3 flex justify-between text-xs text-surface-500">
              <span>Toplam {{ formatGB(memory.total) }}</span>
              <span>{{ memory.percent.toFixed(1) }}%</span>
            </div>
          </template>
        </Card>

        <!-- Disk -->
        <Card>
          <template #content>
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-surface-500">Sistem Diski</span>
              <span class="flex size-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-500">
                                <i class="pi pi-hdd text-lg" />
                            </span>
            </div>
            <div class="mt-4">
                            <span class="text-3xl font-bold text-surface-900 dark:text-surface-0">
                                {{ disks.find((disk) => disk.path === '/')?.percent ?? 0 }}
                            </span>
              <span class="ml-1 text-sm text-surface-500">%</span>
            </div>
            <ProgressBar
                :value="disks.find((disk) => disk.path === '/')?.percent ?? 0"
                :show-value="false"
                class="mt-4 h-2"
            />
            <div class="mt-3 flex justify-between text-xs text-surface-500">
              <span>{{ disks.length }} disk bağlı</span>
              <span>{{ disks.find((disk) => disk.path === '/')?.free ?? '—' }} boş</span>
            </div>
          </template>
        </Card>

        <!-- Ağ -->
        <Card>
          <template #content>
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-surface-500">Ağ Trafiği</span>
              <span class="flex size-10 items-center justify-center rounded-xl bg-orange-500/10 text-orange-500">
                                <i class="pi pi-wifi text-lg" />
                            </span>
            </div>
            <div class="mt-4">
                            <span class="text-2xl font-bold text-surface-900 dark:text-surface-0">
                                {{ formatRate((primaryNetwork?.upload || 0) + (primaryNetwork?.download || 0)) }}
                            </span>
            </div>
            <div class="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div class="rounded-lg bg-surface-100 p-2 dark:bg-surface-800">
                <div class="mb-1 text-surface-500">Yükleme</div>
                <strong class="text-emerald-600 dark:text-emerald-400">
                  ↑ {{ formatRate(primaryNetwork?.upload || 0) }}
                </strong>
              </div>
              <div class="rounded-lg bg-surface-100 p-2 dark:bg-surface-800">
                <div class="mb-1 text-surface-500">İndirme</div>
                <strong class="text-blue-600 dark:text-blue-400">
                  ↓ {{ formatRate(primaryNetwork?.download || 0) }}
                </strong>
              </div>
            </div>
          </template>
        </Card>
      </div>

      <!-- CPU ve sistem bilgisi -->
      <div class="grid gap-4 xl:grid-cols-2">
        <Card>
          <template #title>
            <div class="flex items-center justify-between">
              <span>İşlemci çekirdekleri</span>
              <Tag :value="`${cpuCores.length} çekirdek verisi`" severity="info" />
            </div>
          </template>
          <template #content>
            <div class="mb-4 text-sm text-surface-500">{{ cpuModel }}</div>
            <div class="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-4">
              <div v-for="(core, index) in cpuCores" :key="index">
                <div class="mb-2 flex justify-between text-xs">
                  <span class="text-surface-500">Çekirdek {{ index + 1 }}</span>
                  <strong class="text-surface-700 dark:text-surface-200">{{ Number(core).toFixed(1) }}%</strong>
                </div>
                <ProgressBar
                    :value="Number(core)"
                    :show-value="false"
                    class="h-2"
                />
              </div>
            </div>
          </template>
        </Card>

        <Card>
          <template #title>Sistem bilgileri</template>
          <template #content>
            <div class="space-y-4">
              <div class="flex items-center justify-between gap-3 border-b border-surface-200 pb-3 dark:border-surface-700">
                <span class="text-sm text-surface-500">İşlemci</span>
                <strong class="text-right text-sm text-surface-800 dark:text-surface-100">{{ cpuModel }}</strong>
              </div>
              <div class="flex items-center justify-between gap-3 border-b border-surface-200 pb-3 dark:border-surface-700">
                <span class="text-sm text-surface-500">İşletim sistemi</span>
                <strong class="text-right text-sm text-surface-800 dark:text-surface-100">{{ systemName }}</strong>
              </div>
              <div class="flex items-center justify-between gap-3 border-b border-surface-200 pb-3 dark:border-surface-700">
                <span class="text-sm text-surface-500">Load Average</span>
                <strong class="text-right text-sm text-surface-800 dark:text-surface-100">{{ loadAverage.join(' / ') }}</strong>
              </div>
              <div class="flex items-center justify-between gap-3 border-b border-surface-200 pb-3 dark:border-surface-700">
                <span class="text-sm text-surface-500">Aktif işlem</span>
                <strong class="text-sm text-surface-800 dark:text-surface-100">{{ server.cpu_times?.active_processes ?? '—' }}</strong>
              </div>
              <div class="flex items-center justify-between gap-3">
                <span class="text-sm text-surface-500">Toplam işlem</span>
                <strong class="text-sm text-surface-800 dark:text-surface-100">{{ server.cpu_times?.total_processes ?? '—' }}</strong>
              </div>
            </div>
          </template>
        </Card>
      </div>

      <!-- Diskler -->
      <Card>
        <template #title>
          <div class="flex items-center justify-between">
            <span>Disk kullanımı</span>
            <Tag :value="`${disks.length} disk`" severity="secondary" />
          </div>
        </template>
        <template #content>
          <div class="grid gap-5 lg:grid-cols-3">
            <div
                v-for="disk in disks"
                :key="disk.filesystem"
                class="rounded-xl border border-surface-200 p-4 dark:border-surface-700"
            >
              <div class="mb-3 flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="font-semibold text-surface-900 dark:text-surface-0">{{ disk.name }}</div>
                  <div class="mt-1 truncate text-xs text-surface-500">{{ disk.path }}</div>
                </div>
                <Tag
                    :value="disk.status"
                    :severity="disk.status === 'Normal' ? 'success' : 'secondary'"
                />
              </div>
              <div class="mb-2 flex items-end justify-between">
                <strong class="text-xl text-surface-900 dark:text-surface-0">{{ disk.percent }}%</strong>
                <span class="text-xs text-surface-500">{{ disk.used }} / {{ disk.total }}</span>
              </div>
              <ProgressBar :value="disk.percent" :show-value="false" class="h-2" />
              <div class="mt-2 text-xs text-surface-500">{{ disk.free }} boş alan</div>
            </div>
          </div>
        </template>
      </Card>

      <!-- Ağ arayüzleri -->
      <Card>
        <template #title>
          <div class="flex items-center justify-between">
            <span>Ağ arayüzleri</span>
            <Tag :value="`${networkInterfaces.length} arayüz`" severity="secondary" />
          </div>
        </template>
        <template #content>
          <div class="overflow-x-auto">
            <table class="w-full min-w-[620px] text-left text-sm">
              <thead>
              <tr class="border-b border-surface-200 text-xs text-surface-500 dark:border-surface-700">
                <th class="pb-3 font-medium">Arayüz</th>
                <th class="pb-3 font-medium">Durum</th>
                <th class="pb-3 font-medium">Yükleme</th>
                <th class="pb-3 font-medium">İndirme</th>
                <th class="pb-3 font-medium">Gönderilen</th>
                <th class="pb-3 font-medium">Alınan</th>
              </tr>
              </thead>
              <tbody>
              <tr
                  v-for="item in networkInterfaces"
                  :key="item.name"
                  class="border-b border-surface-100 last:border-0 dark:border-surface-800"
              >
                <td class="py-3 font-semibold text-surface-800 dark:text-surface-100">{{ item.name }}</td>
                <td class="py-3">
                  <Tag
                      :value="item.active ? 'Aktif' : 'Boşta'"
                      :severity="item.active ? 'success' : 'secondary'"
                  />
                </td>
                <td class="py-3 text-emerald-600 dark:text-emerald-400">{{ formatRate(item.upload) }}</td>
                <td class="py-3 text-blue-600 dark:text-blue-400">{{ formatRate(item.download) }}</td>
                <td class="py-3 text-surface-500">{{ formatBytes(item.uploadTotal) }}</td>
                <td class="py-3 text-surface-500">{{ formatBytes(item.downloadTotal) }}</td>
              </tr>
              </tbody>
            </table>
          </div>
        </template>
      </Card>
    </template>
  </div>
</template>


<style scoped>
.dashboard-shell {
  background:
      radial-gradient(ellipse at 8% 0%, rgba(32, 168, 225, 0.075), transparent 30rem),
      radial-gradient(ellipse at 100% 12%, rgba(139, 92, 246, 0.045), transparent 26rem);
}

.dashboard-shell :deep(.p-card) {
  height: 100%;
  border: 1px solid rgb(var(--surface-border, 226 232 240) / 0.8);
  border-radius: 1.1rem;
  background: rgb(var(--surface-card, 255 255 255));
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.025), 0 12px 30px rgba(15, 23, 42, 0.025);
  transition: border-color 180ms ease, box-shadow 180ms ease, transform 180ms ease;
}

.dashboard-shell :deep(.p-card:hover) {
  border-color: rgba(32, 168, 225, 0.28);
  box-shadow: 0 5px 18px rgba(15, 23, 42, 0.045), 0 16px 36px rgba(15, 23, 42, 0.035);
}

.dashboard-shell :deep(.p-card-body) {
  padding: 1.25rem;
}

.dashboard-shell :deep(.p-card-content) {
  padding: 0;
}

.dashboard-shell :deep(.p-card-title) {
  margin-bottom: 1.15rem;
  color: var(--p-text-color);
  font-size: 0.98rem;
  font-weight: 700;
  letter-spacing: -0.015em;
}

.dashboard-shell :deep(.p-progressbar) {
  overflow: hidden;
  border-radius: 999px;
  background: var(--p-surface-200);
}

.dashboard-shell :deep(.p-progressbar-value) {
  border-radius: 999px;
}

.dashboard-shell :deep(.p-tag) {
  border-radius: 999px;
  font-weight: 600;
}

.dashboard-shell .overview-card {
  position: relative;
  background:
      linear-gradient(115deg, rgba(32, 168, 225, 0.075), transparent 48%),
      var(--p-card-background);
}

.dashboard-shell .overview-card :deep(.p-card-body) {
  padding: 1.5rem;
}

.dashboard-shell table th,
.dashboard-shell table td {
  white-space: nowrap;
}

.dashboard-shell table tbody tr {
  transition: background-color 150ms ease;
}

.dashboard-shell table tbody tr:hover {
  background: rgba(32, 168, 225, 0.045);
}

@media (min-width: 768px) {
  .dashboard-shell :deep(.p-card-body) {
    padding: 1.4rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dashboard-shell :deep(.p-card),
  .dashboard-shell table tbody tr {
    transition: none;
  }
}
</style>
