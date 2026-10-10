<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue';
import Dialog from 'primevue/dialog';
import Button from 'primevue/button';
import Divider from 'primevue/divider';
import Select from 'primevue/select';

const props = defineProps({
    visible: {
        type: Boolean,
        default: false
    },
    initialImage: {
        type: String,
        default: null
    },
    cropWidth: {
        type: [Number, String],
        default: 345
    },
    cropHeight: {
        type: [Number, String],
        default: 259
    }
});

const emit = defineEmits(['update:visible', 'crop']);

const fileInput = ref(null);
const imageSrc = ref(null);
const moveStep = ref(5);
const stepOptions = ref([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

// Cropbox Custom Logic (migrated from legacy cropbox.js)
const imageBoxRef = ref(null);
const thumbBoxRef = ref(null);
const imageObj = new Image();
const ratio = ref(1);
const bgX = ref(0);
const bgY = ref(0);
const dragState = ref({ isDragging: false, mouseX: 0, mouseY: 0 });

watch(() => props.visible, (newVal) => {
    if (newVal) {
        if (props.initialImage) {
            loadImage(props.initialImage);
        } else {
            imageSrc.value = null;
        }
    }
});

const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            loadImage(e.target.result);
        };
        reader.readAsDataURL(file);
    }
    if (fileInput.value) {
        fileInput.value.value = '';
    }
};

const loadImage = (src) => {
    imageSrc.value = src;
    imageObj.crossOrigin = 'anonymous';
    imageObj.onload = () => {
        ratio.value = 1;
        setBackground();
    };
    imageObj.src = src;
};

const setBackground = () => {
    if (!imageBoxRef.value) return;

    const w = parseInt(imageObj.width) * ratio.value;
    const h = parseInt(imageObj.height) * ratio.value;

    const elWidth = imageBoxRef.value.offsetWidth;
    const elHeight = imageBoxRef.value.offsetHeight;

    bgX.value = (elWidth - w) / 2;
    bgY.value = (elHeight - h) / 2;
};

const zoomIn = () => {
    ratio.value *= 1.1;
    setBackground();
};

const zoomOut = () => {
    ratio.value *= 0.9;
    setBackground();
};

const handleWheel = (e) => {
    if (e.deltaY > 0) {
        zoomOut();
    } else {
        zoomIn();
    }
};

const moveImage = (dx, dy) => {
    bgX.value += dx;
    bgY.value += dy;
};

const onMouseDown = (e) => {
    e.stopImmediatePropagation();
    dragState.value.isDragging = true;
    dragState.value.mouseX = e.clientX;
    dragState.value.mouseY = e.clientY;
};

const onMouseMove = (e) => {
    e.stopImmediatePropagation();
    if (dragState.value.isDragging) {
        const dx = e.clientX - dragState.value.mouseX;
        const dy = e.clientY - dragState.value.mouseY;

        bgX.value += dx;
        bgY.value += dy;

        dragState.value.mouseX = e.clientX;
        dragState.value.mouseY = e.clientY;
    }
};

const onMouseUp = (e) => {
    if (dragState.value.isDragging) {
        e.stopImmediatePropagation();
        dragState.value.isDragging = false;
    }
};

onMounted(() => {
    window.addEventListener('mouseup', onMouseUp);
});

onUnmounted(() => {
    window.removeEventListener('mouseup', onMouseUp);
});

const closeDialog = () => {
    emit('update:visible', false);
};

const cropImage = () => {
    if (!imageBoxRef.value || !thumbBoxRef.value) return;

    const width = thumbBoxRef.value.offsetWidth;
    const height = thumbBoxRef.value.offsetHeight;
    const canvas = document.createElement("canvas");

    const elWidth = imageBoxRef.value.offsetWidth;
    const elHeight = imageBoxRef.value.offsetHeight;

    const dx = bgX.value - elWidth/2 + width/2;
    const dy = bgY.value - elHeight/2 + height/2;

    const dw = parseInt(imageObj.width) * ratio.value;
    const dh = parseInt(imageObj.height) * ratio.value;

    const sh = parseInt(imageObj.height);
    const sw = parseInt(imageObj.width);

    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");

    context.drawImage(imageObj, 0, 0, sw, sh, dx, dy, dw, dh);

    const dataUrl = canvas.toDataURL('image/png');
    canvas.toBlob((blob) => {
        emit('crop', {
            blob: blob,
            dataUrl: dataUrl
        });
        closeDialog();
    }, 'image/png');
};
</script>

<template>
    <Dialog
        :visible="visible"
        @update:visible="(val) => emit('update:visible', val)"
        modal
        header="Resmi Kırp"
        :style="{ width: '90vw', maxWidth: '1200px' }"
        :breakpoints="{ '960px': '95vw', '640px': '100vw' }"
        class="cropper-dialog">
        <div class="flex flex-col lg:flex-row gap-6 h-full min-h-[500px]">

            <!-- Cropper Area -->
            <div class="flex-1 bg-white-900 border border-slate-200 rounded-2xl overflow-hidden relative flex items-center justify-center min-h-[300px] lg:min-h-[500px]">
                <div v-if="imageSrc"
                     ref="imageBoxRef"
                     class="w-full h-full cursor-move select-none relative bg-transparent overflow-hidden"
                     :style="{
                         backgroundImage: `url(${imageSrc})`,
                         backgroundSize: `${imageObj.width * ratio}px ${imageObj.height * ratio}px`,
                         backgroundPosition: `${bgX}px ${bgY}px`,
                         backgroundRepeat: 'no-repeat'
                     }"
                     @mousedown="onMouseDown"
                     @mousemove="onMouseMove"
                     @wheel.prevent="handleWheel"
                >
                    <!-- Thumb Box -->
                    <div ref="thumbBoxRef"
                         class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-white/80 shadow-[0_0_0_2000px_rgba(0,0,0,0.5)] pointer-events-none"
                         :style="{ width: cropWidth + 'px', height: cropHeight + 'px' }"
                    ></div>
                </div>

                <!-- If no image is selected -->
                <div v-else class="absolute inset-0 flex flex-col items-center justify-center text-slate-400">
                    <i class="pi pi-image text-4xl mb-4 opacity-50"></i>
                    <p class="text-sm font-medium">Lütfen bir resim seçin</p>
                </div>
            </div>

            <!-- Controls Sidebar -->
            <div class="w-full lg:w-[280px] flex flex-col gap-6">
                <!-- Select File -->
                <div>
                    <input
                        type="file"
                        ref="fileInput"
                        @change="handleFileChange"
                        accept="image/*"
                        class="hidden"
                    />
                    <div
                        @click="() => fileInput.click()"
                        class="border-2 border-dashed border-indigo-200 hover:border-indigo-400 rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors bg-indigo-50/50 group h-[120px]"
                    >
                        <i class="pi pi-upload text-indigo-400 group-hover:text-indigo-500 text-2xl mb-2"></i>
                        <span class="text-sm font-semibold text-indigo-600 group-hover:text-indigo-700">Dosyadan Seç</span>
                        <span class="text-xs text-indigo-400 mt-1">veya sürükle bırak</span>
                    </div>
                </div>

                <Divider type="dashed" class="my-0" />

                <!-- Zoom Controls -->
                <div>
                    <label class="block text-xs font-semibold text-slate-500 mb-3 text-center">YAKINLAŞTIR / UZAKLAŞTIR</label>
                    <div class="grid grid-cols-2 gap-2">
                        <Button icon="pi pi-search-plus" severity="secondary" rounded outlined label="Yakınlaştır" class="text-xs" @click="zoomIn" />
                        <Button icon="pi pi-search-minus" severity="secondary" rounded outlined label="Uzaklaştır" class="text-xs" @click="zoomOut" />
                    </div>
                </div>

                <!-- Move Controls -->
                <div>
                    <label class="block text-xs font-semibold text-slate-500 mb-3 text-center">GÖRÜNTÜYÜ KAYDIR</label>
                    <div class="flex flex-col items-center gap-2">
                        <Button icon="pi pi-arrow-up" severity="secondary" rounded outlined @click="moveImage(0, -moveStep)" />
                        <div class="flex gap-2">
                            <Button icon="pi pi-arrow-left" severity="secondary" rounded outlined @click="moveImage(-moveStep, 0)" />
                            <Button icon="pi pi-arrow-down" severity="secondary" rounded outlined @click="moveImage(0, moveStep)" />
                            <Button icon="pi pi-arrow-right" severity="secondary" rounded outlined @click="moveImage(moveStep, 0)" />
                        </div>
                        <div class="mt-2 flex items-center gap-2">
                            <span class="text-xs text-slate-500">Hassasiyet:</span>
                            <Select v-model="moveStep" :options="stepOptions" class="w-20 text-xs" />
                        </div>
                    </div>
                </div>

                <div class="mt-auto flex gap-3 pt-4 border-t border-slate-100">
                    <Button label="Vazgeç" severity="danger" outlined class="flex-1" @click="closeDialog" />
                    <Button label="Kaydet" severity="success" class="flex-1" @click="cropImage" :disabled="!imageSrc" />
                </div>
            </div>
        </div>
    </Dialog>
</template>

<style scoped>
.cropper-dialog :deep(.p-dialog-content) {
    padding: 1.5rem;
}
</style>
