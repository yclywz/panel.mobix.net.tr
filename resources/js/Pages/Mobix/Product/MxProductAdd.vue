<script setup>
import {Head} from '@inertiajs/vue3';
import AdminLayout from '@/Pages/AdminLayout.vue';
import {ref, reactive, onMounted, computed, nextTick, watch} from 'vue';
import axios from 'axios';

defineOptions({layout: AdminLayout});

import WebImageDialog from '@/Components/WebImageDialog.vue';
import WebPythonDialog from '@/Components/WebPythonDialog/WebPythonDialog.vue';

import {useKeyboardShortcuts} from '@/plugins/useShortKey'

import Chip from 'primevue/chip';
import Drawer from 'primevue/drawer';
import Toolbar from 'primevue/toolbar';
import Panel from 'primevue/panel';
import Dialog from 'primevue/dialog';
import Image from 'primevue/image';
import Divider from 'primevue/divider';
import BlockUI from 'primevue/blockui';

import Checkbox from 'primevue/checkbox';
import Select from 'primevue/select';
import InputText from 'primevue/inputtext';
import Textarea from 'primevue/textarea';
import InputGroup from 'primevue/inputgroup';
import Button from 'primevue/button';
import IconField from 'primevue/iconfield';
import InputIcon from 'primevue/inputicon';
import DatePicker from 'primevue/datepicker';

import {useFileUpload} from '@/Pages/Mobix/Product/composables/useFileUpload';
/*import {InputTag} from '@/plugins/inputtag/VueInputTag';
import '@/plugins/inputtag/vue-inputtag.css';*/

import {useUrl} from '@/plugins/vueUrl.js'
import TiptapEditor from '@/Components/Editor/TiptapEditor.vue';

import {useToast} from 'primevue/usetoast';

const toast = useToast();
import {useValidate} from '@/plugins/formvalidate/useValidate.js'

const {urlParams, urlGet, urlSet, urlRemove, urlAll, urlWatch} = useUrl()

const props = defineProps({
  prodecer: Object,
  category: Object,
  color: Object,
  imageSizes: Object,
  season: {
    type: [String, Number],
    default: null
  }
})

const form = reactive({
  prodecer: null,
  name: '',
  category: null,
  category_sub: null,
  slug: null,
  title: null,
  season: props.season,
  description: null,
  slogan: null,
  keyword: null,
  explanation: null,
  detail: null,
  color: [],
  colors: [],
  ai: ['title', 'description'],
  ai_force: false,
})

const list = reactive({
  prodecerList: [],
  categoryList: [],
  categorySubList: [],
  color: props.color
})

const date = reactive({
  max: new Date(),
  min: new Date(new Date().setFullYear(new Date().getFullYear() - 6))
})

const search = reactive({
  color: '',
})

const loading = reactive({
  ai: false
})

// File Upload State & Methods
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

const productCheckDrawer = ref(false);
const productCheck = () => {
  productCheckDrawer.value = true;
}

onMounted(() => {

  list.prodecerList = [{id: 0, name: 'Üretici seçiniz'}, ...props.prodecer];
  form.prodecer = list.prodecerList[0];

  list.categoryList = [{id: 0, name: 'Kategori seçiniz'}, ...props.category];
  form.category = list.categoryList[0];

  list.categorySubList = [{id: null, name: 'Alt Kategori Seçiniz'}, []];
  form.category_sub = list.categorySubList[0];


  const urlParams = new URLSearchParams(window.location.search);

  // URL'den category parametresi gönderildiyse onu seç
  const urlCategoryId = urlParams.get('category');
  if (urlCategoryId) {
    const matchedCategory = list.categoryList.find(c => String(c.id) === String(urlCategoryId));
    if (matchedCategory) {
      form.category = matchedCategory;
      categorySelectInit();
    }
  }

  // URL'den prodecer parametresi gönderildiyse onu seç
  const urlProdecerId = urlParams.get('prodecer');
  if (urlProdecerId) {
    const matchedProdecer = list.prodecerList.find(p => String(p.id) === String(urlProdecerId));
    if (matchedProdecer) {
      form.prodecer = matchedProdecer;
    }
  }
})

const prodecerSelectInit = () => {
  updateUrl()
}
const categorySelectInit = async () => {
  const response = await axios.post('/lookup/get-category-sub-list', {category_id: form.category.id});
  list.categorySubList = [{id: null, name: 'Alt Kategori Seçiniz'}, ...response.data];
  form.category_sub = list.categorySubList[0];

  const urlParams = new URLSearchParams(window.location.search);
  const urlCategorySubId = urlParams.get('category_sub');
  if (urlCategorySubId) {
    const matchedCategory = list.categorySubList.find(c => String(c.id) === String(urlCategorySubId));
    if (matchedCategory) {
      form.category_sub = matchedCategory;
    }
  }

  await updateUrl()
}
const categorySubSelectInit = () => {
  updateUrl()
}

const updateUrl = () => {
  urlSet({
    prodecer: form.prodecer.id ? form.prodecer.id : null,
    category: form.category.id > 0 ? form.category.id : null,
    category_sub: form.category_sub?.id > 0 ? form.category_sub?.id : null
  })
}

const dialogAcik = ref(false);
const webImageDrawer = ref(false);

const registerRules = {
  prodecer: {
    required: true,
    custom: val => val && val.id > 0 && val.name?.trim().toLowerCase() !== 'üretici seçiniz',
    messages: {required: 'Lütfen üretici seçiniz', custom: 'Lütfen üretici seçiniz.'}
  },
  name: {
    required: true,
    minlength: 3,
    messages: {required: 'Ürün adı boş bırakılamaz.', minlength: 'En az 3 karakter giriniz.'}
  },
  category: {
    required: true,
    custom: val => val && val.id > 0 && val.name?.trim().toLowerCase() !== 'kategori seçiniz',
    messages: {required: 'Lütfen kategori seçiniz', custom: 'Lütfen kategori seçiniz.'}
  },
  category_sub: {
    required: true,
    custom: val => val && val.id > 0 && val.name?.trim().toLowerCase() !== 'alt kategori seçiniz',
    messages: {required: 'Lütfen alt kategori seçiniz', custom: 'Lütfen alt kategori seçiniz.'}
  },
  uploadedFiles: {
    required: true,
    messages: {required: 'Lütfen en az bir ürün görseli yükleyiniz.'}
  }
}

const validationForm = computed(() => ({
  ...form,
  uploadedFiles: uploadedFiles.value
}))

const {
  errors: registerErrors,
  validate: registerValidate,
  validateField: registerValidateField,
  clearErrors: registerClearErrors,
} = useValidate(validationForm, registerRules, {
  toast,
  formId: 'default',
  focusFirst: true,
  scrollToFirst: true,
  shakeAll: true,
  stopOnFirst: true,
  labels: 'Zorunlu Alan'
})

const saveProduct = async () => {
  const ok = await registerValidate()
  if (ok) {
    // Prepare data including files
    const formData = new FormData();

    // Add existing form data
    formData.append('prodecer_id', form.prodecer.id);
    formData.append('category_id', form.category.id);
    formData.append('category_sub_id', form.category_sub.id);


    formData.append('name', form.name);
    formData.append('slug', form.slug);
    formData.append('title', form.title);
    formData.append('season', form.season);
    formData.append('description', form.description);
    formData.append('explanation', form.explanation);

    formData.append('color', JSON.stringify(form.color));

    // Append files by type
    uploadedFiles.value.forEach((item) => {
      if (item.type === 'local' && item.file) {
        formData.append('files[]', item.file);
        formData.append('file_types[]', 'local');
      } else if (item.type === 'download' && item.url) {
        formData.append('download_urls[]', item.url);
        formData.append('file_types[]', 'download');
      }
    });

    isSaving.value = true;

    try {
      const response = await axios.post('/mobix/product/set-insert', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (response.data.status === 'success') {

        form.name = '';
        form.slug = '';
        form.title = '';
        form.season = props.season;
        form.description = '';
        form.slogan = '';
        form.keyword = '';
        form.explanation = '';
        form.color = [];
        form.colors = [];
        form.ai = ['title', 'description'];
        form.ai_force = false;

        productUploadListClear();
      } else {
      }
    } catch (error) {
      console.error('Save failed:', error);
    } finally {
      isSaving.value = false;
    }
  }
};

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

const productUploadListClear = async () => {
  const downloadUrls = uploadedFiles.value
      .filter(file => file.type === 'download')
      .map(file => file.url);

  if (downloadUrls.length > 0) {
    try {
      await axios.post('/lookup/delete-scraped-files', {urls: downloadUrls});
    } catch (error) {
      console.error('İndirilen dosyalar silinirken hata:', error);
    }
  }

  uploadedFiles.value = [];
}

let searchTimeout = null;

const colorSearchAxios = () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(async () => {
    const response = await axios.post('/mobix/product/get-color-search', {
      search: search.color,
    });
    list.color = response.data;
  }, 600); // 600 milisaniye (0.6 saniye) bekler
};

watch(() => form.name, () => {
  productUrl();
});

const productUrl = () => {
  const charMap = {
    // Cyrillic (Russian and Bulgarian)
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'zh',
    'з': 'z', 'и': 'i', 'й': 'j', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o',
    'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'h', 'ц': 'c',
    'ч': 'ch', 'ш': 'sh', 'щ': 'sh', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu',
    'я': 'ya',

    // Greek
    'α': 'a', 'β': 'b', 'γ': 'g', 'δ': 'd', 'ε': 'e', 'ζ': 'z', 'η': 'i', 'θ': 'th',
    'ι': 'i', 'κ': 'k', 'λ': 'l', 'μ': 'm', 'ν': 'n', 'ξ': 'x', 'ο': 'o', 'π': 'p',
    'ρ': 'r', 'σ': 's', 'τ': 't', 'υ': 'y', 'φ': 'f', 'χ': 'ch', 'ψ': 'ps', 'ω': 'o',

    // Turkish
    'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u',

    // Arabic (basic transliteration)
    'ا': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd',
    'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't',
    'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm',
    'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y',

    // Georgian
    'ა': 'a', 'ბ': 'b', 'გ': 'g', 'დ': 'd', 'ე': 'e', 'ვ': 'v', 'ზ': 'z',
    'თ': 't', 'ი': 'i', 'კ': 'k', 'ლ': 'l', 'მ': 'm', 'ნ': 'n', 'ო': 'o',
    'პ': 'p', 'ჟ': 'zh', 'რ': 'r', 'ს': 's', 'ტ': 't', 'უ': 'u', 'ფ': 'f',
    'ქ': 'k', 'ღ': 'gh', 'ყ': 'q', 'შ': 'sh', 'ჩ': 'ch', 'ც': 'ts', 'ძ': 'dz',
    'წ': 'ts', 'ჭ': 'ch', 'ხ': 'kh', 'ჯ': 'j', 'ჰ': 'h',
  };


  form.slug = form.name.toLowerCase()
      .split('')
      .map(char => {
        return charMap[char] || char;
      })
      .join('')
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // remove diacritics
      .replace(/[^\w\s-]/g, '') // remove non-word chars
      .replace(/\s+/g, '-') // replace spaces with -
      .replace(/--+/g, '-') // replace multiple - with single -
      .replace(/^-+/, '') // trim - from start of text
      .replace(/-+$/, ''); // trim - from end of text
}

const prodecerDetail = ref(false);

function openWebsite(url) {
  if (!url) return;
  const fullUrl = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  window.open(fullUrl, '_blank', 'noopener,noreferrer');
}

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

function onYearSelect(value) {
  form.season = value.getFullYear() // sadece yıl (number)
}

const colorsItemCheck = (item) => {
  const index = form.colors.findIndex((c) => c.id === item.id);

  if (index !== -1) {
    // zaten ekli -> çıkar
    form.colors.splice(index, 1);
  } else {
    // ekli değil -> ekle
    form.colors.push(item);
  }
};

const colorItemRemove = (item) => {
  const id = item.id;

  // Chip listesinden çıkar
  form.colors = form.colors.filter(c => c.id !== id);

  // Checkbox'ın işaretini kaldır (form.color id dizisi)
  form.color = form.color.filter(colorId => colorId !== id);
};


// MX AI
const fastMxAiAxios = async () => {
  loading.ai = true;
  const response = await axios.post('/ai/product', {
    name: form.name,
    category: form.category.json['tr'].name,
    fields: form.ai,
    forceRefresh: form.ai_force
  });
  const data = await response.data;
  if (data.success == true) {

    if (data.data.title) form.title = data.data.title;
    if (data.data.description) form.description = data.data.description;
    if (data.data.keywords) form.keyword = data.data.keywords;
    if (data.data.slogan) form.slogan = data.data.slogan;
    if (data.data.productDescription) form.explanation = data.data.productDescription;
  }
  loading.ai = false;
}
</script>
<template>
  <div>
    <Head title="Ürün Ekleme"/>
    <Toolbar class="mb-4 shrink-0 sticky top-0 lg:top-[-22px] z-10">
      <template #start>
        <div class="font-bold">
          Ürün Ekleme
        </div>
      </template>
      <template #end>
        <a href="/mobix/product" class="bg-gray-700 hover:bg-black text-white font-medium px-4 py-2 mr-1 rounded-lg transition-colors">Geri</a>
        <button type="button" @click="saveProduct" :disabled="isSaving" class="bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white font-medium px-4 py-2 rounded-lg transition-colors">
          <i v-if="isSaving" class="fa-solid fa-circle-notch fa-spin mr-1"></i>
          Kaydet
        </button>
      </template>
    </Toolbar>

    <Panel class="mb-4" toggleable :pt="{ root: { class: '!border-gray-200' }, header: { class: '!bg-gray-600 !text-white !rounded-t-lg' } }">
      <template #header>
        <div class="flex items-center gap-2">
          <i class="fa-thin fa-h1"></i> <span class="font-bold">Ürün Bilgisi</span>
        </div>
      </template>
      <div class="grid gap-4 grid-cols-1 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 mt-3">
        <div>
          <label class="block text-xs font-semibold text-slate-500 mb-2"><span class="text-red-500">*</span>
            Üreticiı</label>
          <InputGroup>
            <Select
                v-model="form.prodecer"
                :options="list.prodecerList"
                optionLabel="name"
                filter
                resetFilterOnHide
                class="w-full text-sm"
                @change="prodecerSelectInit()"
                v-validate="'prodecer'" :invalid="!!registerErrors.prodecer"
            >
            </Select>
            <Button label="Detayı" class="text-xs" severity="contrast" @click="prodecerDetail = true" :disabled="!form.prodecer?.id"/>
          </InputGroup>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-500 mb-2">
            <span class="text-red-500">*</span> Ürün Adı
          </label>
          <InputGroup>
            <InputText class="w-full" v-model="form.name" v-validate="'name'" :invalid="!!registerErrors.name"/>
            <Button label="Kontrol" class="text-xs" severity="contrast" @click="productCheck" :disabled="form.name == null || form.name == '' "/>
          </InputGroup>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-500 mb-2"><span class="text-red-500">*</span>
            Kategori</label>
          <Select v-model="form.category"
                  :options="list.categoryList"
                  optionLabel="name"
                  filter
                  resetFilterOnHide
                  class="w-full text-sm"
                  @change="categorySelectInit()" v-validate="'category'" :invalid="!!registerErrors.category">
          </Select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-500 mb-2"><span class="text-red-500">*</span>
            Kategori</label>
          <Select v-model="form.category_sub"
                  :options="list.categorySubList"
                  optionLabel="name"
                  filter
                  resetFilterOnHide
                  class="w-full text-sm"
                  @change="categorySubSelectInit()" v-validate="'category_sub'" :invalid="!!registerErrors.category_sub">
          </Select>
        </div>
      </div>

      <!--div class="px-4 py-3 border-t border-gray-200 rounded-b-lg bg-gray-50 text-xs text-gray-500">
          Alt bilgi
      </div-->

    </Panel>

    <Panel class="mb-4" toggleable :pt="{ root: { class: '!border-gray-200' }, header: { class: '!bg-gray-600 !text-white !rounded-t-lg' } }">
      <template #header>
        <div class="flex items-center gap-2">
          <i class="fa-sharp fa-thin fa-image-landscape text-[20px]"></i> <span class="font-bold">Ürün Resim</span>
        </div>
      </template>
      <div class="pt-4">
        <div class="mb-4">
          <Button severity="help" class="mr-1" @click="dialogAcik = true">
            <p class="flex items-center justify-center"><i class="fa-light fa-webhook mr-1"></i> Site
              <span class="ml-2 flex items-center justify-center">( <span class="text-[20px]">⌘</span>+Q )</span>
            </p>
          </Button>
          <Button severity="warn" class="mr-1" @click="webImageDrawer = true">
            <p class="flex items-center justify-center"><i class="fa-light fa-globe mr-1"></i> Web
              <span class="ml-2 flex items-center justify-center">( <span class="text-[20px]">⌘</span>+W )</span>
            </p>
          </Button>
          <input type="file" ref="fileInput" class="hidden" multiple accept="image/*" @change="handleFileSelect"/>
          <Button severity="info" :loading="isUploading" class="mr-1" @click="triggerFileInput">
            <p class="flex items-center justify-center">
              <i :class="isUploading ? 'fa-light fa-spinner fa-spin' : 'fa-light fa-file'" class="mr-1"></i>
              {{ isUploading ? uploadProgress : 'Dosya' }}
              <span class="ml-2 flex items-center justify-center">( <span class="text-[20px]">⌘</span>+E )</span>
            </p>
          </Button>

          <Button severity="danger" class="mr-1" @click="productUploadListClear()" v-if="uploadedFiles.length > 0 && isUploading == false">
            <p class="flex items-center justify-center"><i class="fa-light fa-trash mr-1"></i> Temizle
              <span class="ml-2 flex items-center justify-center">( <span class="text-[20px]">⌘</span>+T )</span>
            </p>
          </Button>
        </div>
        <div>
          <div v-if="uploadedFiles.length > 0" class="space-y-2">
            <transition-group name="list" tag="div" class="grid gap-4 grid-cols-2 md:grid-cols-4 lg:grid-cols-5">
              <div v-for="(file, index) in uploadedFiles" :key="file.id"
                  draggable="true" @dragstart="onDragStart(index, $event)" @dragover.prevent="onDragOver(index, $event)" @drop.prevent="onDrop(index)" @dragend="onDragEnd"
                  :class="[
                    'rounded-lg p-2 cursor-move transition-all duration-300 border-2',
                    draggedItemIndex === index ? 'opacity-20 border-dashed border-blue-400 ' : 'border-gray-200 bg-gray-50 hover:bg-gray-100 shadow-sm'
                  ]">

                <div class="product-wrapper w-full">
                  <Image alt="Image" preview draggable="false" :pt="{  root: { class: 'block w-full h-full' }, image: { class: 'product-image' }  }">
                    <template #previewicon>
                      <i class="pi pi-search"></i>
                    </template>
                    <template #image>
                      <img :src="file.url" alt="image" class="product-image"/>
                    </template>
                    <template #preview="slotProps">
                      <img :src="file.url" alt="preview" :style="slotProps.style" @click="slotProps.onClick"/>
                    </template>
                  </Image>

                  <div class="absolute top-2 left-2 z-[100]">
                    <Button icon="fa-light fa-times" severity="danger" class="!w-7 !h-7 !p-0 shadow-lg" rounded @click="removeFile(index)"/>
                  </div>
                  <div class="absolute top-2 right-2 z-[100] bg-slate-900/70 text-white text-[12px] font-light px-2 py-1 rounded backdrop-blur-sm capitalize">
                    {{ file.type === 'local' ? 'Local' : 'İndirildi' }}
                  </div>
                </div>

              </div>
            </transition-group>
          </div>
          <div v-else class="flex items-center justify-center h-full min-h-[150px] border-2 border-dashed border-gray-300 rounded-lg bg-gray-50 text-gray-400">
            <div class="text-center">
              Henüz dosya yüklenmedi.
              <div v-if="registerErrors.uploadedFiles" class="text-red-500 mt-1 block">{{
                  registerErrors.uploadedFiles
                }}
              </div>
            </div>
          </div>
        </div>

      </div>
    </Panel>

    <Panel toggleable :pt="{ root: { class: '!border-gray-200' }, header: { class: '!bg-gray-600 !text-white !rounded-t-lg' } }">
      <template #header>
        <div class="flex items-center gap-2">
          <i class="fa-thin fa-ballot-check text-[20px]"></i> <span class="font-bold">Ürün Özellikleri</span>
        </div>
      </template>
      <div class="pt-4">
        <div class="grid gap-4 grid-cols-1 lg:grid-cols-2">
          <div>

            <div class="grid grid-cols-2">
              <label class="block text-xs font-semibold text-slate-500 mb-2 leading-[35px]">Ürün Rengi</label>
              <div class="justify-items-end">
                <IconField>
                  <InputIcon>
                    <i class="fa-solid fa-search"></i>
                  </InputIcon>
                  <InputText v-model="search.color" type="text" variant="filled" placeholder="Ürün rengi arama" size="small" @input="colorSearchAxios"/>
                  <InputIcon>
                    <i class="fa-solid fa-x" @click="search.color = ''; colorSearchAxios()" v-if="search.color != ''"></i>
                  </InputIcon>
                </IconField>
              </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-3 w-full p-3 border border-gray-300 rounded-lg min-h-[110px] mb-4">
              <div v-for="color in list.color" :key="color.id" class="flex gap-2">
                <Checkbox
                    v-model="form.color"
                    :value="color.id"
                    :inputId="`color-checkbox-${color.id}`"
                    size="small"
                    @change="colorsItemCheck(color)"
                />
                <label :for="`color-checkbox-${color.id}`" class="text-sm cursor-pointer select-none">
                  {{ color.json['tr'] }}
                </label>
              </div>
            </div>

            <div v-if="form.colors.length > 0" class="flex gap-3">
              <div v-for="item in form.colors" :key="item.id">
                <Chip :label="item.json['tr']" removable @remove="colorItemRemove(item)"/>
              </div>
            </div>


            <Divider align="center">
              <span class="text-[13px] flex items-center"><i class="fa-thin fa-microchip-ai text-[20px] mr-1"></i> Yapay zeka ile otomatik doldurma (AI)</span>
            </Divider>

            <BlockUI :blocked="loading.ai">


              <div class="grid grid-cols-2">
                <label class="block text-xs font-semibold text-slate-500 mb-2 leading-[35px]">Yapay Zeka</label>
                <div class="justify-items-end">
                  <Button label="Hemen Doldur" size="small" :disabled="!form.name || !form.category.id > 0" :loading="loading.ai" @click="fastMxAiAxios()"></Button>
                </div>
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-3 w-full p-3 border border-gray-300 rounded-lg mb-4">
                <div class="flex gap-2 items-center">
                  <Checkbox v-model="form.ai" value="title" inputId="ai_title" size="small"/>
                  <label for="ai_title" class="text-sm cursor-pointer select-none">
                    <span class="font-light text-[12px] text-gray-600">(SEO)</span> Ürün Başlık
                  </label>
                </div>
                <div class="flex gap-2 items-center">
                  <Checkbox v-model="form.ai" value="description" inputId="ai_description" size="small"/>
                  <label for="ai_description" class="text-sm cursor-pointer select-none">
                    <span class="font-light text-[12px] text-gray-600">(SEO)</span> Ürün Başlık
                  </label>
                </div>
                <div class="flex gap-2 items-center">
                  <Checkbox v-model="form.ai" value="slogan" inputId="ai_slogan" size="small"/>
                  <label for="ai_slogan" class="text-sm cursor-pointer select-none">
                    <span class="font-light text-[12px] text-gray-600">(SEO)</span> Ürün Slogan
                  </label>
                </div>
                <div class="flex gap-2 items-center">
                  <Checkbox v-model="form.ai" value="productDescription" inputId="ai_explanation" size="small"/>
                  <label for="ai_explanation" class="text-sm cursor-pointer select-none">
                    <span class="font-light text-[12px] text-gray-600">(SEO)</span> Ürün Açıklama
                  </label>
                </div>
              </div>

              <div class="p-2 border border-red-400 bg-red-50 rounded-xl flex items-center">
                <Checkbox v-model="form.ai_force" binary inputId="ai_force" size="small" class="mr-2"/>
                <label for="ai_force" class="text-sm cursor-pointer select-none text-red w-full">
                  Her işlemde yeniden oluşturulur. Bu nedenle her yeniden oluşturma işlemi için ayrı ücretlendirme
                  yapılır.
                </label>
              </div>

              <Divider align="center">
                <span class="text-[13px] flex items-center"><i class="fa-thin fa-subtitles text-[16px] mr-1"></i> Arama Motorları Optimizasyonu (SEO)</span>
              </Divider>

              <div class="grid gap-3 grid-cols-12 mb-3">
                <div class="col-span-9">
                  <label class="block text-xs font-semibold text-slate-500 mb-2">Ürün Url Adresi</label>
                  <InputText class="w-full" v-model="form.slug"/>
                </div>
                <div class="col-span-3">
                  <label class="block text-xs font-semibold text-slate-500 mb-2"><span class="text-red-500">*</span>
                    Sezon</label>
                  <DatePicker v-model="date.max" dateFormat="yy" view="year" fluid :minDate="date.min" :maxDate="date.max" @date-select="onYearSelect"/>
                </div>
              </div>

              <div class="mb-3">
                <label class="block text-xs font-semibold text-slate-500 mb-2">Ürün Başlık</label>
                <InputText class="w-full" v-model="form.title"/>
              </div>
              <div class="mb-3">
                <label class="block text-xs font-semibold text-slate-500 mb-2">Ürün Slogan</label>
                <InputText class="w-full" v-model="form.slogan"/>
              </div>

              <div class="mb-3">
                <label class="block text-xs font-semibold text-slate-500 mb-2">Ürün Açıklama</label>
                <Textarea v-model="form.description" rows="2" autoResize class="w-full"/>
              </div>
              <!--div>
                <label class="block text-xs font-semibold text-slate-500 mb-2">Ürün Anahtar Kelime</label>
                <InputTag v-model="form.keyword" :max-tags="20" separator=", "/>
              </div-->
            </BlockUI>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-500 mb-2 leading-[35px]">Google SERP Onizleme</label>
            <div class="border border-gray-300 p-4 rounded-xl mb-4">
              <div class="flex gap-0 items-center mb-2">
                <div class="bg-slate-800 rounded-full w-[35px] h-[35px] mr-2"></div>
                <div>
                  <div class="m-0 p-0">example.com</div>
                  <div class="font-light text-xs">https://example.com/urun/{{ form.slug }}</div>
                </div>
              </div>
              <div class="text-blue-900 text-[20px]">
                <span v-if="form.title">{{ form.title }}</span>
                <span v-if="form.title == null || form.title == ''">{{ form.name }}</span>
              </div>
              <div class="font-ligjt text-sm" v-if="form.description">{{ form.description }}</div>
            </div>

            <label class="block text-xs font-semibold text-slate-500 mb-2 leading-[35px]">Ürün Açıklama</label>
            <TiptapEditor v-model="form.explanation" placeholder="Ürün açıklamasını giriniz..."/>
          </div>
        </div>

      </div>
    </Panel>

    <WebImageDialog v-model:visible="dialogAcik" :resize-config="props.imageSizes" @select="handleWebImages"/>
    <WebPythonDialog v-model:visible="webImageDrawer" :downloading="isPythonDownloading" @select="handleWebImages" @run="pythonImageUpload" @download="downloadAndUploadImages"/>

    <Drawer v-model:visible="productCheckDrawer" header="Ürün Kontrol" position="right">
      <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore
        magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea
        commodo consequat.</p>
    </Drawer>

    <!-- Prodecer Detail -->
    <Dialog v-model:visible="prodecerDetail" modal :style="{ width: '25rem' }">
      <template #header>
        <div class="inline-flex items-center justify-center gap-2">
          <span class="font-bold whitespace-nowrap">Üretici Detay</span>
        </div>
      </template>
      <div>
        <div class="text-center">
          <div class="flex items-center justify-center">
            <img :src="form.prodecer.src" class="border border-gray-200 rounded-xl mb-3 w-[148px] h-[111px]">
          </div>
          <div class="mb-2 font-bold">{{ form.prodecer.name }}</div>
          <div class="text-[12px] font-light mb-2"></div>

          <div class="mb-2">
            <Chip :label="`${form.prodecer?.address}\n ${form.prodecer.town_name} / ${form.prodecer.city_name} / ${form.prodecer.country_name}`" icon="fa-light fa-location-dot" class="text-[13px] font-light whitespace-pre-line text-left"/>
          </div>

          <div class="">
            <Chip :label="`+${form.prodecer?.phone_code} ${form.prodecer.phone}`" v-if="form.prodecer.phone" icon="fa-light fa-phone" class="text-[13px] font-light mr-2 mb-2"/>
            <Chip :label="`+${form.prodecer?.whatsapp_code} ${form.prodecer.whatsapp}`" v-if="form.prodecer.whatsapp" icon="fa-brands fa-whatsapp" class="text-[13px] font-light mr-2 mb-2"/>
            <Chip :label="form.prodecer.email" v-if="form.prodecer.email" icon="fa-sharp fa-light fa-envelope" class="text-[13px] font-light mr-2 mb-2"/>
            <Chip :label="form.prodecer.web" v-if="form.prodecer.web" icon="fa-sharp fa-light fa-globe" class="text-[13px] font-light mr-2 mb-2" @click="openWebsite(form.prodecer.web)"/>
            <Chip :label="form.prodecer.instagram" v-if="form.prodecer.instagram" icon="fa-brands fa-instagram" class="text-[13px] font-light mr-2 mb-2" @click="openWebsite('https://www.instagram.com/'+form.prodecer.instagram)"/>
          </div>

          <Divider align="center">
            <i class="fa-sharp fa-light fa-circle-small"></i>
          </Divider>

          <div class="grid g-4 grid-cols-3 mt-6">
            <div>
              <div class="bg-lime-100 p-3 w-[60px] h-[60px] m-auto flex items-center justify-center rounded-lg mb-1">
                <i class="fa-light fa-couch text-[1.8rem]"></i>
              </div>
              <div class="font-bold">{{ form.prodecer.product_count }}</div>
              <div class="text-[12px] font-light">Ürün</div>
            </div>
            <div>
              <div class="bg-orange-100 p-3 w-[60px] h-[60px] m-auto flex items-center justify-center rounded-lg mb-1">
                <i class="fa-light fa-eye text-[1.8rem]"></i>
              </div>
              <div class="font-bold">{{ form.prodecer.special_product_count }}</div>
              <div class="text-[12px] font-light">Özel Ürün</div>
            </div>
            <div>
              <div class="bg-blue-100 p-3 w-[60px] h-[60px] m-auto flex items-center justify-center rounded-lg mb-1">
                <i class="fa-light fa-store text-[1.8rem]"></i>
              </div>
              <div class="font-bold">{{ form.prodecer.seller_count }}</div>
              <div class="text-[12px] font-light">Üretici</div>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <Button label="Kapat" text severity="secondary" @click="prodecerDetail = false" autofocus/>
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.list-move,
.list-enter-active,
.list-leave-active {
  transition: all 0.3s ease;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: scale(0.9);
}
</style>
<style>
.p-panel-header .p-panel-toggle-button,
.p-panel-header .p-panel-toggle-button * {
  color: white !important;
  stroke: white !important;
}

.p-panel-header .p-panel-toggle-button:hover {
  background-color: rgba(255, 255, 255, 0.1) !important;
  border-color: transparent !important;
}

.p-panel-header .p-panel-toggle-button:hover,
.p-panel-header .p-panel-toggle-button:hover * {
  color: white !important;
  stroke: white !important;
}
</style>
