<script setup>
import {onMounted, reactive, ref, watch, computed} from 'vue';
import {Head} from '@inertiajs/vue3';

import AdminLayout from '@/Pages/AdminLayout.vue';
import ProductGallery from '@/Pages/Mobix/Product/composables/ProductGallery.vue'

defineOptions({layout: AdminLayout});
import axios from 'axios';


import Button from "primevue/button";
import Toolbar from "primevue/toolbar";
import Image from 'primevue/image';
import Drawer from 'primevue/drawer';

import {useConfirm} from "primevue/useconfirm";
import {useToast} from "primevue/usetoast";
import {useLocalStorage} from "@/plugins/localStorage/vueLocalStorage.js";

const {storageGet,storageSet,storageClearTag,storageTagKeys} = useLocalStorage()
const confirm = useConfirm();
const toast = useToast();

const props = defineProps({
  product: Object,
})

const product = ref({...props.product})

const detail = reactive({
  tabs: '',
  images: [],
  seller : []
})

const drawer = reactive({
  galeria : false,
})

/* Axios */
const getImageAxios = async (reset = false) => {
  detail.tabs = 'image';
  storageSet('tabs', detail.tabs, { namespace: `product_${props.product.id}`, tags: ['product_detail'] })
  if(detail.images.length == 0 || reset == true) {
    const response = await axios.post('/mobix/product/get-images-list', {
      product_id: props.product.id,
    });
    detail.images = response.data;
  }
}


const getSellerAxios = async (reset = false) => {
  detail.tabs = 'seller';
  storageSet('tabs', detail.tabs, { namespace: `product_${props.product.id}`, tags: ['product_detail'] })
  if(detail.seller.length == 0 || reset == true){
    const response = await axios.post('/mobix/product/get-seller-list', {
      product_id: props.product.id,
    });
    detail.seller = response.data;
  }
}

const goBack = () => {
  window.history.back();
}

const productListCategory = async (category,category_sub = null) => {
  await storageSet('category', category, { namespace: `product_list`})
  if(category_sub != null){
    await storageSet('category_sub', category_sub, { namespace: `product_list`})
  }
  location.href = '/mobix/product';
}

const responsiveOptions = ref([
  {
    breakpoint: '2000px',
    numVisible: 10
  },
  {
    breakpoint: '1400px',
    numVisible: 5
  },
  {
    breakpoint: '1024px',
    numVisible: 4
  },
  {
    breakpoint: '768px',
    numVisible: 3
  },
  {
    breakpoint: '576px',
    numVisible: 2
  }
])

onMounted(async () => {

  if(storageTagKeys('product_detail') != `product_${props.product.id}:tabs` ){
    storageClearTag(`product_detail`)
  }

  detail.tabs = storageGet('tabs', 'image', 'string', `product_${props.product.id}`);
  if(detail.tabs == 'seller'){
    await getSellerAxios(true);
  }else{
    await getImageAxios(true)
  }
});

</script>

<template src="./MxProductDetail.html"></template>
<style src="./MxProductDetail.css" lang="css" scoped></style>
