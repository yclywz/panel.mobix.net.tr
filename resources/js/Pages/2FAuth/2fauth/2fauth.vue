<script setup>
import {onMounted, reactive, ref, watch,computed} from 'vue';
import AdminLayout from '@/Pages/AdminLayout.vue';
import Avatar from '@/Components/Avatar/Avatar.vue';
defineOptions({layout: AdminLayout});



import {Head} from '@inertiajs/vue3';
import Button from "primevue/button";
import Toolbar from "primevue/toolbar";
import Dialog from 'primevue/dialog';
import ProgressBar from 'primevue/progressbar'
import SplitButton from 'primevue/splitbutton';
import ConfirmDialog from 'primevue/confirmdialog';


import { useConfirm } from "primevue/useconfirm";
import {useToast} from "primevue/usetoast";
const confirm = useConfirm();
const toast = useToast();

import Select from 'primevue/select';
import InputText from 'primevue/inputtext';
import InputNumber from 'primevue/inputnumber';



import {Html5Qrcode} from 'html5-qrcode'
import axios from "axios";



const form = reactive({
  service: null,
  account: null,
  secret: null,
  digits: 6,
  period: 15,
});

const dialog = reactive({
  qrcode: false,
  secretkey: false,
  generatecode:false,
});

const loading = reactive({
  qrcode: false,
  secretkey: false,
  html5QrCode: false,
  generatecode : false,
});

const caseList = ref([]);

const fetchCaseList = async (page) => {
  const response = await axios.post('/2fauth/get-case-list', {
    page : page,
  });
  caseList.value = response.data;
}


// KOD OLUŞTURMA
const generateCodeData = reactive({
  issuer: '',
  code: '--- ---',
  time: 0,
  start: 0,
  step: 3
});

let intervalId = null

const resetGenerateCodeData = () => {
  clearInterval(intervalId)
  intervalId = null
  generateCodeData.issuer = ''
  generateCodeData.code = '--- ---'
  generateCodeData.time = 0
  generateCodeData.start = 0
  generateCodeData.step = 3 // başlangıç step değerin neyse
  isGenerating.value = false
}

// Kullanıcı dialog'u manuel kapatırsa (X butonu, dışına tıklama vb.)

const isGenerating = ref(false)
const generateCode = async (item) => {
  if (isGenerating.value) {
    console.log('zaten bir istek işleniyor, atlanıyor')
    return
  }
  isGenerating.value = true

  try {
    dialog.generatedcode = true;
    const response = await axios.post('/2fauth/get-generate-code', {
      id: item.id,
    });
    const res = response.data;

    if (res.status == 'success') {
      generateCodeData.step--

      if (generateCodeData.step < 0) {
        dialog.generatedcode = false
        return
      }

      generateCodeData.issuer = item.issuer;
      generateCodeData.code = res.code;
      generateCodeData.time = res.time;
      generateCodeData.start = res.time;
      startCountdown(item)
    }
  } finally {
    isGenerating.value = false
  }
}

const startCountdown = (item) => {
  clearInterval(intervalId)

  intervalId = setInterval(() => {
    if (generateCodeData.start > 0) {
      generateCodeData.start--
    } else {
      clearInterval(intervalId)
      generateCode(item)
    }
  }, 1000)
}

// Süre azaldıkça renk değişsin (opsiyonel)
const progressClass = computed(() => {
  if (generateCodeData.start <= 5) return 'progress-danger'
  if (generateCodeData.start <= 10) return 'progress-warning'
  return ''
})

const progressValue = computed(() => {
  if (!generateCodeData.time) return 0
  return Math.round((generateCodeData.start / generateCodeData.time) * 100)
})


const formatNumber = (num, groupSize, separator) => {
  const str = String(num)
  const regex = new RegExp(`(\\d{${groupSize}})(?=\\d)`, 'g')
  return str.replace(regex, `$1${separator}`)
}

const formattedNumber = computed(() =>
    formatNumber(rawNumber.value, groupSize.value, separator.value)
)
// Kod Oluşturma Bitti

// QRCODE İşlemleri
const isScanning = ref(false)
const scannedResult = ref('')
const cameras = ref([])
const selectedCameraId = ref(null)
let html5QrCode = null
const loadCameras = async () => {
  try {
    scannedResult.value = ''
    loading.html5QrCode = true;

    const devices = await Html5Qrcode.getCameras()
    // devices: [{ id: "...", label: "..." }, ...]
    cameras.value = devices
    if (devices.length > 0) {
      // localStorage'da hatırlanan kamera varsa onu kullan, yoksa ilkini seç
      const remembered = localStorage.getItem('lastUsedCameraId')
      selectedCameraId.value = devices.find(d => d.id === remembered)?.id || devices[0].id

      await onDialogShow(selectedCameraId.value)
    }

  } catch (err) {
    console.error('Kameralar listelenemedi:', err)
  }
}
const switchCamera = async () => {
  if (html5QrCode) {
    const state = html5QrCode.getState()
    if (state === 2) {
      await html5QrCode.stop()
    }
  }
  await onDialogShow(selectedCameraId.value)
}
const onDialogShow = async (cameraId) => {
  html5QrCode = new Html5Qrcode('reader')

  const config = {
    fps: 10,
    qrbox: {width: 200, height: 200},
  }

  try {
    await html5QrCode.start(
        cameraId,
        config,
        async (decodedText) => {
          scannedResult.value = decodedText
          const response = await axios.post('/2fauth/get-case-list', {
            uri : decodedText,
          });
          dialog.qrcode = false // okuyunca otomatik kapat
        },
        () => {
          // frame okuma hataları — sessiz geç
        }
    )
    loading.html5QrCode = false;

  } catch (err) {
    console.error('Kamera başlatılamadı:', err)
  }
}
watch(() => dialog.qrcode, (isVisible) => {
  if (!isVisible) {
    onDialogHide()
  }
})

const onDialogHide = async () => {
  if (html5QrCode) {
    try {
      const state = html5QrCode.getState()
      // Sadece scanning durumundaysa stop çağır, yoksa hata fırlatır
      if (state === 2 /* SCANNING */) {
        await html5QrCode.stop()
      }
      html5QrCode.clear()
    } catch (err) {
      console.error('Kamera durdurulurken hata:', err)
    } finally {
      html5QrCode = null
    }
  }
}

// Component kapanırken kamerayı düzgün kapat
onMounted(async () => {

  await fetchCaseList(1)
});

const processButton = (item) =>[
  {
    label: 'Düzenle',
    command: () => {
      toast.add({ severity: 'success', summary: 'Updated', detail: 'Data Updated', life: 3000 });
    }
  },
  {
    label: 'Paylaş',
    command: () => {
      toast.add({ severity: 'success', summary: 'Updated', detail: 'Data Updated', life: 3000 });
    }
  },
  {
    separator: true
  },
  {
    label: 'Delete',
    command: () => {
      confirm.require({
        message: `${item.issuer} kasasını silmek istediğinize emin misiniz.`,
        header: 'Onay İşlemi',
        rejectProps: {
          label: 'Vazgeç',
          severity: 'secondary',
          outlined: true
        },
        acceptProps: {
          label: 'Evet Sil'
        },
        accept: () => {
          toast.add({ severity: 'info', summary: 'Confirmed', detail: 'You have accepted', life: 3000 });
        }
      });
    }
  }
]
</script>

<template src="./2fauth.html"></template>
<style src="./2fauth.css" lang="css" scoped data-primevue-style-id="progressbar-variables"></style>
