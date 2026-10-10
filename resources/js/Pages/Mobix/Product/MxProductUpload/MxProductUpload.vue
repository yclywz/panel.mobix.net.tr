<script setup>
import {onMounted, reactive, ref, watch, computed} from 'vue';
import AdminLayout from '@/Pages/AdminLayout.vue';
import axios from 'axios';
import {Head} from '@inertiajs/vue3';
//Primevue
import Image from "primevue/image";
import Button from "primevue/button";

//Companets
import WebImageDialog from '@/Components/WebImageDialog.vue';
import WebPythonDialog from '@/Components/WebPythonDialog/WebPythonDialog.vue';
import {useFileUpload} from '@/Pages/Mobix/Product/composables/useFileUpload';
import {useKeyboardShortcuts} from '@/plugins/useShortKey'


defineOptions({layout: AdminLayout});

const props = defineProps({
  images: Object,
  imageSizes: Object,
})

const images = ref({...props.images})
const dialogAcik = ref(false);
const webImageDrawer = ref(false);

const handleWebImages = (images) => {
  images.forEach((img) => {
    if (img.file) {
      // Electron veya lokal modda gelen hazır File objesi
      uploadedFiles.value.push({
        id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: img.name,
        file: img.file,
        url: img.src,
        type: 'local'
      });
    } else if (img.src) {
      // Uzaktaki resim URL'sini backend proxy üzerinden indirip File objesine dönüştürüyoruz.
      // Böylece tarayıcıdaki CORS kısıtlaması aşılmış olur.
      fetch('/lookup/proxy-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content,
        },
        body: JSON.stringify({url: img.src})
      })
          .then(res => {
            if (!res.ok) throw new Error('Proxy error: ' + res.status);
            return res.blob();
          })
          .then(blob => {
            const fileName = img.src.split('/').pop().split('?')[0] || 'web_image.jpg';
            const file = new File([blob], fileName, {type: blob.type});
            uploadedFiles.value.push({
              id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
              name: file.name,
              file: file,
              url: URL.createObjectURL(file),
              type: 'download'
            });
          })
          .catch(err => {
            console.error('Uzak görsel indirilemedi:', img.src, err);
          });
    }
  });
};

//Upload
const {
  uploadedFiles,
  isUploading,
  uploadProgress,
  draggedItemIndex,
  dragOverIndex,
  fileInput,
  triggerFileInput,
  handleFileSelect,
  removeFile,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop
} = useFileUpload()
const isSaving = ref(false);    // for the final upload
const isPythonDownloading = ref(false); // for python download button loading
const pythonImageUpload = async (images) => {
  if (!images || images.length === 0) return;

  const pendingFiles = await Promise.all(
      images.map(async (img, index) => {
        if (!img.src) return null;

        try {
          const response = await fetch('/lookup/proxy-image', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content,
            },
            body: JSON.stringify({url: img.src})
          });

          if (!response.ok) throw new Error('Proxy error: ' + response.status);

          const blob = await response.blob();
          const fileName = img.src.split('/').pop().split('?')[0] || 'web_image.jpg';
          const file = new File([blob], fileName, {type: blob.type});

          return {
            index,
            file,
            name: file.name,
            url: URL.createObjectURL(file)
          };
        } catch (err) {
          console.error('Uzak görsel indirilemedi:', img.src, err);
          return null;
        }
      })
  );

  pendingFiles
      .filter(Boolean)
      .sort((a, b) => a.index - b.index)
      .forEach(({file, name, url}) => {
        uploadedFiles.value.push({
          id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
          name,
          file,
          url,
          type: 'download'
        });
      });

  webImageDrawer.value = false;
}
const downloadAndUploadImages = async (images) => {
  if (!images || images.length === 0) return;

  isPythonDownloading.value = true;
  try {
    const response = await axios.post('/lookup/download-images', {
      urls: images.map(img => img.src)
    });

    if (response.data.status !== 'success') {
      console.error('İndirme hatası:', response.data);
      return;
    }

    const downloaded = response.data.success || [];
    downloaded.forEach((item) => {
      uploadedFiles.value.push({
        id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: item.url.split('/').pop() || 'web_image.jpg',
        file: null,
        url: item.url,
        type: 'download'
      });
    });

    const failed = response.data.failed || [];
    if (failed.length > 0) {
      console.error('İndirilemeyen görseller:', failed);
    }
  } catch (error) {
    console.error('İndirme işlemi başarısız:', error);
  } finally {
    isPythonDownloading.value = false;
    webImageDrawer.value = false;
  }
}


onMounted(async () => {

})

const formatBytes = (kb, decimals = 2) => {
  if (kb === 0) return '0 KB'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['KB', 'MB', 'GB', 'TB', 'PB']
  const i = Math.floor(Math.log(kb) / Math.log(k))
  const unitIndex = Math.min(i, sizes.length - 1)
  const value = kb / Math.pow(k, unitIndex)
  return `${parseFloat(value.toFixed(dm))} ${sizes[unitIndex]}`
}

useKeyboardShortcuts({
  'alt+q': () => {
    dialogAcik.value = true
  },
  'alt+w': () => {
    webImageDrawer.value = true
  },
  'alt+e': () => triggerFileInput(),
  'alt+t': () => productUploadListClear(),
})


</script>

<template src="./MxProductUpload.html"></template>
<style src="./MxProductUpload.css" lang="css" scoped></style>
