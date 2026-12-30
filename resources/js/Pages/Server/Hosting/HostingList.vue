<script setup>
import {computed, onBeforeUnmount, onMounted, ref} from 'vue'
import {Head} from '@inertiajs/vue3'
import axios from 'axios'

import Paginator from 'primevue/paginator'
import Dialog from 'primevue/dialog'
import Menu from 'primevue/menu'
import Select from 'primevue/select'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button';

import AdminLayout from '../../AdminLayout.vue'
defineOptions({layout: AdminLayout})

// --------------------------------------------------
// STATE
// --------------------------------------------------

const props = defineProps({
  server: Object,
})

const server_id = ref(1);

const hostingList = ref([])
const hostingLoading = ref(false)
const hostingError = ref(null)
const searchQuery = ref('')
let searchTimeout = null

const requestStats = ref({})
const requestLoading = ref(false)

const actionMenu = ref(null)
const menuSite = ref(null)

const actionMenuItems = computed(() => {
  const site = menuSite.value
  if (!site) return []

  return [
    {
      label: 'Site ayarları',
      icon: 'pi pi-cog',
      command: () => handleAction('configure', site)
    },
    {
      label: 'Yedek oluştur',
      icon: 'pi pi-cloud-upload',
      command: () => handleAction('backup', site)
    },
    {
      separator: true
    },
    {
      label: 'Siteyi sil',
      icon: 'pi pi-trash',
      command: () => handleAction('delete', site)
    }
  ]
})

const toggleActionMenu = (event, site) => {
  menuSite.value = site
  actionMenu.value?.toggle(event)
}

// Pagination
const currentPage = ref(1)
const limit = ref(10)
const totalRecords = ref(0)

const totalPages = computed(() =>
    Math.ceil(totalRecords.value / limit.value)
)

// Performance Check Dialog
const performanceVisible = ref(false)
const performanceSite = ref(null)
const performanceDomains = ref([])
const performanceSelectedDomain = ref('')
const performanceDomainsLoading = ref(false)
const performanceError = ref(null)

// Statistics Dialog
const statisticsVisible = ref(false)
const selectedSite = ref(null)
const siteOverviewData = ref(null)
const overviewLoading = ref(false)
const overviewError = ref(null)
const activeStatMetric = ref('traffic')

const statMetrics = [
  {key: 'traffic', label: 'Trafik', field: 'traffic_bytes', isBytes: true},
  {key: 'requests', label: 'İstekler', field: 'req_count', isBytes: false},
  {key: 'ip', label: 'IP', field: 'ip_count', isBytes: false},
  {key: 'uv', label: 'UV', field: 'uv', isBytes: false},
  {key: 'pv', label: 'PV', field: 'pv', isBytes: false}
]

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const getResponseData = (response) => {
  return response?.data?.message ?? response?.data ?? {}
}

const formatNumber = (value) => {
  return Number(value || 0).toLocaleString('tr-TR')
}

const getDomain = (site) => {
  return String(site?.name || site?.domain || '')
      .toLowerCase()
      .trim()
}

const formatDate = (date) => {
  const value = String(date || '').replaceAll('-', '')

  if (value.length !== 8) return String(date || '')

  return `${value.substring(6, 8)}.${value.substring(4, 6)}.${value.substring(0, 4)}`
}

const formatShortDate = (date) => {
  const value = String(date || '').replaceAll('-', '')

  if (value.length !== 8) return String(date || '')

  return `${value.substring(4, 6)}-${value.substring(6, 8)}`
}

const formatBytes = (bytes) => {
  const value = Number(bytes || 0)

  if (!value || value <= 0) return '0.00 B'

  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let size = value
  let unitIndex = 0

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex++
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`
}

// --------------------------------------------------
// PAGINATION
// --------------------------------------------------

const parsePagination = (html) => {

  if (!html) {
    return {
      current: 1,
      totalRecords: 0
    }
  }

  const currentMatch = html.match(
      /class=["'][^"']*\bPcurrent\b[^"']*["'][^>]*>\s*(\d+)/i
  )

  const totalMatch = html.match(
      /class=["'][^"']*\bPcount\b[^"']*["'][^>]*>\s*Total\s+(\d+)/i
  )

  return {
    current: currentMatch ? Number(currentMatch[1]) : 1,
    totalRecords: totalMatch ? Number(totalMatch[1]) : 0
  }
}

// --------------------------------------------------
// HOSTING DATA
// --------------------------------------------------

const hostingGetData = async (
    page = 1,
    perPage = limit.value
) => {


  hostingLoading.value = true
  hostingError.value = null

  try {


    const response = await axios.post(
        'server/hosting/get-data',
        {
          id: server_id.value,
          page,
          limit: perPage,
          search: searchQuery.value.trim()
        }
    )

    getSiteThirtyTotal()

    const result = getResponseData(response)

    hostingList.value = Array.isArray(result.data)
        ? result.data
        : []

    const pagination = parsePagination(result.page)

    currentPage.value = pagination.current
    totalRecords.value = pagination.totalRecords
    limit.value = perPage

    menuSite.value = null

  } catch (error) {

    console.error('Hosting Error:', error)

    hostingError.value =
        error.response?.data?.message ||
        'Hosting verileri alınamadı.'

  } finally {

    hostingLoading.value = false

  }
}

// --------------------------------------------------
// REQUEST STATISTICS API
// --------------------------------------------------

const getSiteThirtyTotal = async () => {

  requestLoading.value = true

  try {

    const response = await axios.post(
        'server/hosting/get-site-thirty-total',
        {
          id: server_id.value
        }
    )

    requestStats.value = getResponseData(response) || {}

  } catch (error) {

    console.error('Request Statistics Error:', error)

  } finally {

    requestLoading.value = false

  }
}

// --------------------------------------------------
// SITE REQUEST DATA
// --------------------------------------------------

const getSiteRequests = (site) => {

  const domain = getDomain(site)

  return requestStats.value[domain] || {
    list: [],
    total: {
      request: 0
    }
  }

}

const getRequestTotal = (site) => {

  return Number(
      getSiteRequests(site).total?.request || 0
  )

}

// --------------------------------------------------
// SPARKLINE - TABLE
// --------------------------------------------------

const getSparklinePoints = (site) => {

  const list = getSiteRequests(site).list || []

  if (!list.length) return ''

  const width = 180
  const height = 30
  const padding = 2

  const values = list.map(item => Number(item.request || 0))
  const max = Math.max(...values)

  if (max === 0) {
    return `0,${height - 3} ${width},${height - 3}`
  }

  return values.map((value, index) => {

    const x = (index / Math.max(values.length - 1, 1)) * width

    const y = height - padding -
        ((value / max) * (height - padding * 2))

    return `${x.toFixed(2)},${y.toFixed(2)}`

  }).join(' ')

}

// --------------------------------------------------
// SITE OVERVIEW API
// --------------------------------------------------

const getSiteOverview = async (site = selectedSite.value) => {

  const siteName = getDomain(site)

  if (!siteName) return

  overviewLoading.value = true
  overviewError.value = null

  try {

    const response = await axios.post(
        'server/hosting/get-site-overview',
        {
          id: server_id.value,
          site_name: siteName
        }
    )

    siteOverviewData.value = getResponseData(response) || null

  } catch (error) {

    console.error('Site Overview Error:', error)

    siteOverviewData.value = null
    overviewError.value =
        error.response?.data?.message ||
        'İstatistik verileri alınamadı.'

  } finally {

    overviewLoading.value = false

  }
}

// --------------------------------------------------
// PERFORMANCE CHECK DIALOG
// --------------------------------------------------

const openPerformanceDialog = async (site) => {
  performanceSite.value = site
  performanceDomains.value = []
  performanceSelectedDomain.value = getDomain(site)
  performanceError.value = null
  performanceVisible.value = true
  performanceDomainsLoading.value = true

  try {
    const response = await axios.post(
        'server/hosting/get-data',
        {
          id: server_id.value,
          table: 'domain',
          search: site.id
        }
    )

    const result = getResponseData(response)
    const list = Array.isArray(result)
        ? result
        : (Array.isArray(result?.data) ? result.data : [])

    performanceDomains.value = list
        .map(item => (typeof item === 'string' ? {name: item} : item))
        .filter(item => item?.name)

    if (performanceDomains.value.length) {
      performanceSelectedDomain.value = performanceDomains.value[0].name
    }
  } catch (error) {
    console.error('Domain List Error:', error)
    performanceError.value =
        error.response?.data?.message ||
        'Alan adı listesi alınamadı.'
  } finally {
    performanceDomainsLoading.value = false
  }
}

const runPerformanceCheck = () => {
  const domain = String(performanceSelectedDomain.value || '').trim()
  if (!domain) return

  const url = /^https?:\/\//i.test(domain) ? domain : `https://${domain}`
  const pageSpeedUrl = `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(url)}`

  window.open(pageSpeedUrl, '_blank', 'noopener,noreferrer')
  performanceVisible.value = false
}

// --------------------------------------------------
// OPEN STATISTICS DIALOG
// --------------------------------------------------

const openStatistics = (site) => {

  selectedSite.value = site
  activeStatMetric.value = 'traffic'
  siteOverviewData.value = null
  overviewError.value = null
  statisticsVisible.value = true

  getSiteOverview(site)

}

// --------------------------------------------------
// SELECTED SITE OVERVIEW
// --------------------------------------------------

const activeMetricConfig = computed(() => {
  return statMetrics.find(m => m.key === activeStatMetric.value) || statMetrics[0]
})

const overviewThreeDays = computed(() => {
  const overview = siteOverviewData.value?.overview_three_days || {}

  return {
    today: overview.today || {},
    yesterday: overview.yesterday || {},
    dayBefore: overview.day_before || {}
  }
})

const formatMetricValue = (metric, dayData) => {
  if (!dayData) {
    return metric.isBytes ? '0.00 B' : '0'
  }

  if (metric.isBytes) {
    return dayData.traffic_human || formatBytes(dayData.traffic_bytes || 0)
  }

  return formatNumber(dayData[metric.field] || 0)
}

const selectedLastSevenDays = computed(() => {
  const points = siteOverviewData.value?.trend_7days?.points || []

  return [...points]
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .slice(-7)
})

// --------------------------------------------------
// DIALOG CHART
// --------------------------------------------------

const chartWidth = 840
const chartHeight = 260

const chartLeft = 78
const chartRight = 12
const chartTop = 22
const chartBottom = 32

const chartInnerWidth = chartWidth - chartLeft - chartRight
const chartInnerHeight = chartHeight - chartTop - chartBottom

const overviewChart = computed(() => {

  const list = selectedLastSevenDays.value
  const metric = activeMetricConfig.value

  if (!list.length) {
    return {
      points: [],
      linePath: '',
      areaPath: '',
      ticks: [],
      max: 0
    }
  }

  const values = list.map(item => Number(item[metric.field] || 0))
  const max = Math.max(...values)
  const scaleMax = max > 0 ? max : 1

  const points = list.map((item, index) => {

    const value = Number(item[metric.field] || 0)

    const x = chartLeft +
        (index / Math.max(list.length - 1, 1)) * chartInnerWidth

    const y = chartTop + chartInnerHeight -
        (max > 0 ? (value / scaleMax) * chartInnerHeight : 0)

    return {
      x,
      y,
      date: item.date,
      value,
      displayValue: metric.isBytes
          ? (item.traffic_human || formatBytes(value))
          : formatNumber(value)
    }

  })

  // Smooth curve
  let linePath = ''

  if (points.length) {

    linePath = `M ${points[0].x} ${points[0].y}`

    for (let i = 0; i < points.length - 1; i++) {

      const current = points[i]
      const next = points[i + 1]

      const midX = (current.x + next.x) / 2

      linePath += ` C ${midX} ${current.y}, ${midX} ${next.y}, ${next.x} ${next.y}`

    }

  }

  const bottomY = chartTop + chartInnerHeight

  const areaPath = points.length
      ? `${linePath} L ${points[points.length - 1].x} ${bottomY} L ${points[0].x} ${bottomY} Z`
      : ''

  const tickRatios = max > 0 ? [0, 0.2, 0.4, 0.6, 0.8, 1] : [0, 0.25, 0.5, 0.75, 1]

  const ticks = tickRatios.map(ratio => {

    const value = max > 0 ? scaleMax * ratio : 0

    return {
      value,
      y: chartTop + chartInnerHeight -
          ratio * chartInnerHeight
    }

  })

  return {
    points,
    linePath,
    areaPath,
    ticks,
    max
  }

})

// --------------------------------------------------
// CHART VALUE FORMAT
// --------------------------------------------------

const formatChartValue = (value) => {

  if (activeMetricConfig.value.isBytes) {
    return formatBytes(value)
  }

  return formatNumber(Math.round(value))

}

// --------------------------------------------------
// PAGINATOR
// --------------------------------------------------

const onPageChange = (event) => {

  hostingGetData(
      event.page + 1,
      event.rows
  )

}

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const isActive = (site) => {
  return String(site.status) === '1'
}

const sslDays = (site) => {
  return Number(site.site_ssl ?? site.ssl?.endtime ?? 0)
}

const sslColor = (days) => {

  if (days <= 0) return 'text-red-600'
  if (days <= 30) return 'text-amber-600'

  return 'text-emerald-600'

}

// --------------------------------------------------
// ACTIONS
// --------------------------------------------------

const handleAction = (type, site,id=0) => {

  actionMenu.value?.hide()

  switch (type) {

    case 'open':
      window.open(`https://${getDomain(site)}`, '_blank')
      break

    case 'performance':
      openPerformanceDialog(site)
      break

    case 'detail':
      window.open(`/server/hosting/detail/${id}`, '_self')
      break

  }

}

// --------------------------------------------------
// SEARCH
// --------------------------------------------------

const onSearchInput = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    hostingGetData(1, limit.value)
  }, 350)
}

const triggerSearch = () => {
  clearTimeout(searchTimeout)
  hostingGetData(1, limit.value)
}

const clearSearch = () => {
  clearTimeout(searchTimeout)
  searchQuery.value = ''
  hostingGetData(1, limit.value)
}

onBeforeUnmount(() => {
  clearTimeout(searchTimeout)
})

// --------------------------------------------------
// REFRESH
// --------------------------------------------------

const refreshAll = async () => {

  await Promise.all([
    hostingGetData(currentPage.value, limit.value),
  ])

}

// --------------------------------------------------
// INITIALIZE
// --------------------------------------------------

onMounted(async () => {

  await Promise.all([
    hostingGetData(1, 10),
    getSiteThirtyTotal()
  ])

})

</script>

<template>
  <Head title="Hosting"/>

  <div class="w-full overflow-hidden rounded-xl border border-gray-200 bg-white">

    <!-- HEADER -->
    <div class="flex flex-col gap-3 border-b border-gray-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">

      <div>
        <h2 class="text-sm font-semibold text-gray-800">
          Web Siteleri
        </h2>

        <p class="mt-1 text-xs text-gray-400">
          Toplam {{ formatNumber(totalRecords) }} kayıt
        </p>
      </div>

      <div>
        <label>Sunucular : </label>
        <Select v-model="server_id" :options="props.server" optionLabel="name" optionValue="id" @change="hostingGetData()" />
      </div>

      <div class="flex w-full items-center gap-2 sm:w-auto">

        <div class="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
          <i class="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400" />
          <InputText
              v-model="searchQuery"
              @input="onSearchInput"
              @keyup.enter="triggerSearch"
              placeholder="Site ara..."
              class="w-full !py-2 !pl-8 !pr-8 !text-xs"
          />
          <button
              v-if="searchQuery"
              type="button"
              @click="clearSearch"
              title="Temizle"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <i class="pi pi-times text-xs" />
          </button>
        </div>

        <button
            @click="refreshAll"
            :disabled="hostingLoading || requestLoading"
            class="flex shrink-0 items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
        >
          <i
              class="pi pi-sync"
              :class="{ 'animate-spin': hostingLoading || requestLoading }"
          />
          Yenile
        </button>

      </div>

    </div>

    <!-- ERROR -->
    <div
        v-if="hostingError"
        class="m-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
    >
      {{ hostingError }}
    </div>

    <!-- LIST CONTENT -->
    <div class="relative">

      <div
          v-if="hostingLoading && hostingList.length"
          class="absolute inset-0 z-10 flex items-center justify-center bg-white/50"
      >
        <span class="rounded-lg border bg-white px-4 py-2 text-xs text-gray-600 shadow">
          Yükleniyor...
        </span>
      </div>

      <!-- MOBILE & TABLET CARD VIEW -->
      <div class="p-3 sm:p-4 lg:hidden">

        <div
            v-if="!hostingList.length && !hostingLoading"
            class="py-10 text-center text-sm text-gray-400"
        >
          Hosting bulunamadı.
        </div>

        <div
            v-else
            class="grid grid-cols-1 gap-3 md:grid-cols-2"
        >

          <div
              v-for="site in hostingList"
              :key="'card-' + site.id"
              class="rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-gray-300"
          >

            <!-- CARD HEADER -->
            <div class="flex items-start justify-between gap-2">

              <div class="flex min-w-0 items-center gap-3">

                <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-100 bg-gray-50">
                  <img
                      v-if="site.ico"
                      :src="site.ico"
                      :alt="site.name"
                      class="h-full w-full object-contain"
                  />
                </div>

                <div class="min-w-0">
                  <span class="truncate">{{ site.name }}</span> ss
                  <a @click="handleAction('open', site)" class="flex max-w-full items-center gap-1 text-left text-[13px] font-semibold text-emerald-700 hover:underline">
                    <i class="pi pi-external-link shrink-0 text-[10px]"/>
                  </a>

                  <p class="mt-0.5 truncate text-[11px] text-gray-400">
                    {{ site.ps || site.path }}
                  </p>
                </div>

              </div>

              <div class="flex shrink-0 items-center gap-1.5">

                <span
                    class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
                    :class="isActive(site)
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-red-50 text-red-600'"
                >
                  <i
                      class="pi text-[10px]"
                      :class="isActive(site) ? 'pi-play-circle' : 'pi-stop-circle'"
                  />
                  {{ isActive(site) ? 'Aktif' : 'Pasif' }}
                </span>

                <button
                    type="button"
                    @click="toggleActionMenu($event, site)"
                    class="rounded-md p-1.5 text-gray-500 hover:bg-gray-100"
                    aria-haspopup="true"
                    aria-controls="hosting_action_menu"
                >
                  <i class="pi pi-ellipsis-v text-xs"/>
                </button>

              </div>

            </div>

            <!-- CARD META GRID -->
            <div class="mt-4 grid grid-cols-2 gap-2.5 text-xs">

              <!-- BACKUP -->
              <div class="rounded-lg bg-gray-50 p-2.5">
                <span class="block text-[10px] text-gray-400">Yedek</span>
                <button
                    @click="handleAction('backup', site)"
                    class="mt-0.5 block font-semibold text-amber-600"
                >
                  {{ site.backup_count ?? 0 }} Yedek
                </button>
              </div>

              <!-- SSL -->
              <div class="rounded-lg bg-gray-50 p-2.5">
                <span class="block text-[10px] text-gray-400">SSL</span>
                <span
                    class="mt-0.5 block font-semibold"
                    :class="sslColor(sslDays(site))"
                >
                  {{ formatNumber(sslDays(site)) }} Gün
                </span>
                <span class="block truncate text-[10px] text-gray-400">
                  {{ site.ssl?.issuer_O || 'Yerel' }}
                </span>
              </div>

              <!-- PHP & EXPIRATION -->
              <div class="rounded-lg bg-gray-50 p-2.5">
                <span class="block text-[10px] text-gray-400">PHP Verion</span>
                <span class="mt-0.5 block font-medium text-gray-700">
                  PHP {{ site.php_version || '—' }}
                </span>
              </div>

              <!-- REQUESTS -->
              <button
                  type="button"
                  @click="openStatistics(site)"
                  class="rounded-lg bg-gray-50 p-2.5 text-left transition hover:bg-emerald-50/60"
                  title="Web sitesi istatistikleri"
              >
                <span class="block text-[10px] text-gray-400">İstekler</span>
                <span class="mt-0.5 block font-semibold text-gray-700">
                  {{ requestLoading ? '...' : formatNumber(getRequestTotal(site)) }}
                </span>
                <svg
                    v-if="getSiteRequests(site).list?.length"
                    viewBox="0 0 180 30"
                    class="mt-1 h-[22px] w-full overflow-visible"
                    preserveAspectRatio="none"
                >
                  <polyline
                      :points="getSparklinePoints(site)"
                      fill="none"
                      stroke="#16a34a"
                      stroke-width="1.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      vector-effect="non-scaling-stroke"
                  />
                </svg>
                <span v-else class="mt-1 block text-[10px] text-gray-400">
                  {{ requestLoading ? 'Yükleniyor...' : 'Veri bulunamadı' }}
                </span>
              </button>

            </div>

            <!-- CARD ACTIONS -->
            <div class="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-3">

              <div class="flex items-center gap-1 text-gray-500">
                <button
                    title="Performans"
                    @click="handleAction('performance', site)"
                    class="rounded-md p-2 hover:bg-gray-100"
                >
                  <i class="pi pi-gauge text-sm"/>
                </button>
              </div>

              <div class="flex items-center gap-3">
                <button
                    @click="handleAction('configure', site)"
                    class="text-xs font-medium text-emerald-700 hover:text-emerald-900"
                >
                  Ayar
                </button>
              </div>

            </div>

          </div>

        </div>

      </div>

      <!-- DESKTOP TABLE VIEW -->
      <div class="hidden overflow-x-auto lg:block">

        <table class="w-full min-w-[960px] border-collapse text-left">

          <thead>
          <tr class="border-b border-gray-200 bg-gray-50 text-[11px] font-medium text-gray-500">

            <th class="py-3 pl-5 pr-3">Site adı</th>
            <th class="px-3 py-3 text-center">Durum</th>
            <th class="px-3 py-3">Yedekle / Geri yükle</th>
            <th class="px-3 py-3">Hızlı işlemler</th>
            <th class="px-3 py-3">SSL ↓</th>
            <th class="px-3 py-3">İstekler ⓘ ↓</th>
            <th class="px-3 py-3 text-right">İşlemler</th>

          </tr>
          </thead>

          <tbody class="divide-y divide-gray-100">

          <tr
              v-for="site in hostingList"
              :key="site.id"
              class="transition-colors hover:bg-gray-50/80"
          >

            <!-- SITE NAME -->
            <td class="py-3 pl-5 pr-3">

              <div class="flex items-center gap-3">

                <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-100 bg-gray-50">

                  <img
                      v-if="site.ico"
                      :src="site.ico"
                      :alt="site.name"
                      class="h-full w-full object-contain"
                  />

                  <span v-else class="font-bold text-emerald-600">
                                        {{ site.name?.charAt(0)?.toUpperCase() }}
                </span>

                </div>

                <div class="min-w-0 flex gap-2">
                    <div class="text-sky-700 ">
                      <a :href="`server/hosting/detail/${site.id}`">{{ site.name }}</a>
                      <p class="mt-1 text-[11px] text-gray-400">
                        {{ site.ps || site.path }}
                      </p>
                    </div>
                    <Button severity="secondary" icon="pi pi-external-link text-[11px]" @click="handleAction('open', site)"/>
                </div>

              </div>

            </td>

            <!-- STATUS -->
            <td class="px-3 py-3 text-center">

              <Button :severity="isActive(site) ? 'success' : 'danger'"
                      :icon="isActive(site) ? 'pi pi-play-circle' : 'pi pi-stop-circle'"
              />

            </td>

            <!-- BACKUP -->
            <td class="px-3 py-3">

              <div class="flex items-center gap-2">

                <i class="pi pi-cloud text-gray-400"/>

                <div>

                  <button
                      @click="handleAction('backup', site)"
                      class="block text-xs font-semibold text-amber-600"
                  >
                    {{ site.backup_count ?? 0 }} Yedek
                  </button>

                  <button
                      @click="handleAction('restore', site)"
                      class="mt-0.5 block text-[11px] text-gray-400"
                  >
                    Yedeklemek için tıkla
                  </button>

                </div>

              </div>

            </td>

            <!-- QUICK ACTION -->
            <td class="px-3 py-3">

              <div class="flex items-center gap-3 text-gray-500">


                <Button severity="secondary"
                        icon="pi pi-gauge text-sm"
                        @click="handleAction('performance', site)"
                />

                <span class="h-4 border-l border-gray-200"/>

                <div>
                                    <span class="block text-xs font-medium text-gray-700">
                                        {{ site.php_version || '—' }}
                                    </span>

                  <span class="text-[10px] text-gray-400">
                                        PHP
                                    </span>
                </div>

              </div>

            </td>

            <!-- SSL -->
            <td class="px-3 py-3">

                            <span
                                class="text-xs font-semibold"
                                :class="sslColor(sslDays(site))"
                            >
                                {{ formatNumber(sslDays(site)) }} Gün
                            </span>

              <p class="mt-1 text-[10px] text-gray-400">
                {{ site.ssl?.issuer_O || 'Yerel' }}
              </p>

            </td>

            <!-- REQUESTS -->
            <td class="px-3 py-3">

              <button
                  type="button"
                  @click="openStatistics(site)"
                  class="group block w-[190px] text-left"
                  title="Web sitesi istatistikleri"
              >

                                <span class="block text-xs font-medium text-gray-700 group-hover:text-emerald-700">
                                    {{ requestLoading ? '...' : formatNumber(getRequestTotal(site)) }}
                                </span>

                <svg
                    v-if="getSiteRequests(site).list?.length"
                    viewBox="0 0 180 30"
                    class="mt-1 h-[30px] w-[180px] overflow-visible"
                    preserveAspectRatio="none"
                >
                  <polyline
                      :points="getSparklinePoints(site)"
                      fill="none"
                      stroke="#16a34a"
                      stroke-width="1.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      vector-effect="non-scaling-stroke"
                  />
                </svg>

                <span
                    v-else
                    class="mt-1 block h-[30px] text-[10px] text-gray-300"
                >
                                    {{ requestLoading ? 'Yükleniyor...' : 'Veri bulunamadı' }}
                                </span>

              </button>

            </td>

            <!-- OPERATE -->
            <td class="px-3 py-3">
              <Button label="Detay" severity="info" @click="handleAction('detail', site,site.id)" class="text-xs font-medium text-emerald-700 hover:text-emerald-900"/>
            </td>

          </tr>

          <!-- EMPTY -->
          <tr v-if="!hostingList.length && !hostingLoading">

            <td colspan="8" class="px-5 py-12 text-center text-sm text-gray-400">
              Hosting bulunamadı.
            </td>

          </tr>

          </tbody>

        </table>

      </div>

    </div>

    <!-- FOOTER / PAGINATION -->
    <div class="flex flex-col items-center justify-between gap-3 border-t border-gray-200 bg-gray-50/50 px-4 py-3 sm:flex-row sm:px-5">

      <div class="text-xs text-gray-500">

        Toplam
        <b class="text-gray-700">
          {{ formatNumber(totalRecords) }}
        </b>
        kayıt

        <span class="mx-1 text-gray-300">|</span>

        Sayfa
        <b class="text-gray-700">{{ currentPage }}</b>
        / {{ totalPages }}

      </div>

      <div class="max-w-full overflow-x-auto">
        <Paginator
            :first="(currentPage - 1) * limit"
            :rows="limit"
            :totalRecords="totalRecords"
            :rowsPerPageOptions="[10, 20, 50, 100]"
            :disabled="hostingLoading"
            @page="onPageChange"
            template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown"
            class="!border-0 !bg-transparent !p-0"
        />
      </div>

    </div>

  </div>

  <!-- ACTION POPUP MENU -->
  <Menu
      ref="actionMenu"
      id="hosting_action_menu"
      :model="actionMenuItems"
      :popup="true"
  >
    <template #item="{ item, props }">
      <a
          v-bind="props.action"
          class="flex items-center gap-2 text-xs"
          :class="item.label === 'Siteyi sil' ? 'text-red-600' : 'text-gray-700'"
      >
        <i :class="item.icon" class="text-xs"/>
        <span>{{ item.label }}</span>
      </a>
    </template>
  </Menu>

  <!-- ================================================= -->
  <!-- PERFORMANCE CHECK DIALOG -->
  <!-- ================================================= -->

  <Dialog
      v-model:visible="performanceVisible"
      modal
      :draggable="false"
      :dismissableMask="true"
      :style="{ width: '480px', maxWidth: '95vw' }"
      :pt="{
        root: { class: 'overflow-hidden rounded-xl' },
        header: { class: 'border-b border-gray-100' },
        footer: { class: 'border-t border-gray-100 ' }
      }"
  >

    <template #header>
      <span class="truncate text-sm font-semibold text-gray-800">
        Performans Kontrolü
      </span>
    </template>

    <div class="space-y-4 pt-4">

      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <label class="shrink-0 text-xs font-medium text-gray-700 sm:w-20">
          Alan adı
        </label>

        <Select
            v-model="performanceSelectedDomain"
            :options="performanceDomains"
            optionLabel="name"
            optionValue="name"
            :loading="performanceDomainsLoading"
            :disabled="performanceDomainsLoading"
            placeholder="Yükleniyor."
            emptyMessage="Alan adı bulunamadı"
            class="w-full text-xs"
        />
      </div>

      <p v-if="performanceError" class="text-xs text-red-500">
        {{ performanceError }}
      </p>

      <ul class="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-gray-400">
        <li>
          Google PageSpeed Insights tabanlı web sitesi performans analiz raporu oluşturur
        </li>
        <li>
          Yalnızca dış ağdan erişilebilen alan adlarını destekler
        </li>
      </ul>

    </div>

    <template #footer>
      <div class="flex items-center justify-end gap-2 mt-4">
        <button
            type="button"
            @click="performanceVisible = false"
            class="rounded-md border border-gray-200 bg-white px-4 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
        >
          İptal
        </button>

        <button
            type="button"
            @click="runPerformanceCheck"
            :disabled="!performanceSelectedDomain || performanceDomainsLoading"
            class="rounded-md bg-green-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-green-700 disabled:opacity-50"
        >
          Kontrol Et
        </button>
      </div>
    </template>

  </Dialog>

  <!-- ================================================= -->
  <!-- WEBSITE STATISTICS DIALOG -->
  <!-- ================================================= -->

  <Dialog
      v-model:visible="statisticsVisible"
      modal
      :draggable="false"
      :dismissableMask="true"
      :style="{ width: '950px', maxWidth: '96vw' }"
      :breakpoints="{
            '960px': '95vw',
            '640px': '100vw'
        }"
      :pt="{
            root: {
                class: 'overflow-hidden rounded-xl'
            },
            header: {
                class: 'border-b border-gray-100 px-5 py-3'
            },
            content: {
                class: 'p-0'
            }
        }"
  >

    <template #header>

      <div class="flex min-w-0 items-center gap-2">

                <span class="truncate text-sm font-semibold text-gray-800">
                    [{{ getDomain(selectedSite) }}] Web sitesi istatistikleri
                </span>

      </div>

    </template>

    <div v-if="selectedSite" class="relative">

      <!-- STATISTICS CONTENT -->
      <div class="p-5">

        <!-- TOP STATISTICS -->
        <div class="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-[repeat(5,minmax(0,1fr))_auto]">

          <button
              v-for="metric in statMetrics"
              :key="metric.key"
              type="button"
              @click="activeStatMetric = metric.key"
              class="min-w-0 rounded-lg p-2 text-center transition hover:bg-gray-50"
          >

            <div class="mb-2 flex items-center justify-center gap-1.5 text-xs text-gray-600">
              <span class="h-2.5 w-2.5 rounded-full bg-green-600"/>
              {{ metric.label }}
            </div>

            <div class="text-lg font-semibold text-gray-800">
              {{ formatMetricValue(metric, overviewThreeDays.today) }}
            </div>

            <div class="mt-1 text-xs text-gray-500">
              Dün {{ formatMetricValue(metric, overviewThreeDays.yesterday) }}
            </div>

            <div class="mt-1 text-xs text-gray-500">
              Önceki Gün {{ formatMetricValue(metric, overviewThreeDays.dayBefore) }}
            </div>

          </button>

          <!-- REFRESH -->
          <div class="flex items-start justify-center md:justify-end">

            <button
                type="button"
                @click="getSiteOverview()"
                :disabled="overviewLoading"
                class="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
            >

              <i
                  class="pi pi-refresh"
                  :class="{ 'animate-spin': overviewLoading }"
              />

              Yenile

            </button>

          </div>

        </div>

        <!-- CHART HEADER -->
        <div class="mt-7 flex flex-wrap items-center justify-between gap-3">

          <h3 class="text-sm font-semibold text-gray-800">
            Son 7 Gün İstatistikleri
          </h3>

          <div class="inline-flex overflow-hidden rounded-md border border-gray-200">

            <button
                v-for="metric in statMetrics"
                :key="metric.key"
                type="button"
                @click="activeStatMetric = metric.key"
                class="border-r border-gray-200 px-3.5 py-1.5 text-xs font-medium transition last:border-r-0"
                :class="activeStatMetric === metric.key
                  ? 'bg-green-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'"
            >
              {{ metric.label }}
            </button>

          </div>

        </div>

        <!-- CHART -->
        <div class="mt-5 w-full">

          <div
              v-if="overviewError"
              class="flex h-[300px] items-center justify-center text-sm text-red-500"
          >
            {{ overviewError }}
          </div>

          <div
              v-else-if="!overviewChart.points.length"
              class="flex h-[300px] items-center justify-center text-sm text-gray-400"
          >
            {{ overviewLoading ? 'İstatistikler yükleniyor...' : 'İstatistik verisi bulunamadı.' }}
          </div>

          <svg
              v-else
              viewBox="0 0 840 270"
              class="h-auto w-full overflow-visible"
              preserveAspectRatio="xMidYMid meet"
          >

            <defs>

              <linearGradient
                  id="overviewChartGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
              >
                <stop
                    offset="0%"
                    stop-color="#16a34a"
                    stop-opacity="0.25"
                />

                <stop
                    offset="100%"
                    stop-color="#16a34a"
                    stop-opacity="0.015"
                />

              </linearGradient>

            </defs>

            <!-- GRID LINES -->
            <g
                v-for="(tick, index) in overviewChart.ticks"
                :key="index"
            >

              <line
                  :x1="chartLeft"
                  :y1="tick.y"
                  :x2="chartWidth - chartRight"
                  :y2="tick.y"
                  stroke="#e5e7eb"
                  stroke-width="1"
              />

              <text
                  :x="chartLeft - 12"
                  :y="tick.y + 4"
                  text-anchor="end"
                  font-size="11"
                  fill="#858585"
              >
                {{ formatChartValue(tick.value) }}
              </text>

            </g>

            <!-- AREA -->
            <path
                :d="overviewChart.areaPath"
                fill="url(#overviewChartGradient)"
            />

            <!-- LINE -->
            <path
                :d="overviewChart.linePath"
                fill="none"
                stroke="#16a34a"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
            />

            <!-- POINTS -->
            <g
                v-for="point in overviewChart.points"
                :key="point.date"
            >

              <line
                  :x1="point.x"
                  :y1="chartHeight - chartBottom"
                  :x2="point.x"
                  :y2="chartHeight - chartBottom + 5"
                  stroke="#9ca3af"
              />

              <circle
                  :cx="point.x"
                  :cy="point.y"
                  r="3"
                  fill="white"
                  stroke="#16a34a"
                  stroke-width="2"
              />

              <circle
                  :cx="point.x"
                  :cy="point.y"
                  r="10"
                  fill="transparent"
              >
                <title>
                  {{ formatDate(point.date) }}:
                  {{ point.displayValue }} {{ activeMetricConfig.label }}
                </title>
              </circle>

              <text
                  :x="point.x"
                  :y="chartHeight - 8"
                  text-anchor="middle"
                  font-size="11"
                  fill="#777777"
              >
                {{ formatShortDate(point.date) }}
              </text>

            </g>

          </svg>

        </div>

        <!-- FOOTER -->
        <div class="mt-3 flex items-center gap-2 border-t border-gray-100 pt-3 text-[11px] text-gray-400">

          <span>●</span>

          <span>
            Bu, basitleştirilmiş bir web sitesi istatistik raporudur.
          </span>

        </div>

      </div>

      <!-- LOADING OVERLAY -->
      <div
          v-if="overviewLoading"
          class="absolute inset-0 z-20 flex items-center justify-center bg-white/50"
      >
        <div class="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-3 text-xs text-gray-600 shadow">

          <i class="pi pi-spin pi-spinner"/>

          İstatistikler yükleniyor...

        </div>
      </div>

    </div>

  </Dialog>

</template>
