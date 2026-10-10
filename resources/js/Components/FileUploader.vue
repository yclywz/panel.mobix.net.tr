<template>
    <div class="w-full">
        <!-- Hidden file input -->
        <input 
            type="file" 
            ref="fileInput" 
            class="hidden" 
            multiple 
            accept="image/*"
            @change="handleFileSelect" 
        />

        <!-- Trigger Button -->
        <Button 
            label="Dosya" 
            icon="fa-light fa-file" 
            severity="info" 
            class="text-xs w-full mb-4"
            :loading="isUploading"
            @click="triggerFileInput"
        />

        <!-- Uploaded Files Preview Area -->
        <div v-if="uploadedFiles.length > 0" class="mt-4">
            <h3 class="text-sm font-semibold mb-3">Yüklenen Dosyalar</h3>
            
            <div class="space-y-2">
                <transition-group name="list">
                    <div 
                        v-for="(file, index) in uploadedFiles" 
                        :key="file.id"
                        draggable="true"
                        @dragstart="onDragStart(index)"
                        @dragover.prevent
                        @drop="onDrop(index)"
                        class="flex items-center gap-3 p-3 bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg cursor-move hover:bg-surface-100 dark:hover:bg-surface-700 transition-colors"
                    >
                        <!-- Drag Handle Icon -->
                        <i class="fa-light fa-grip-vertical text-surface-400"></i>
                        
                        <!-- Image Preview -->
                        <div class="w-12 h-12 rounded overflow-hidden shrink-0 bg-surface-200 dark:bg-surface-700">
                            <img :src="file.url" :alt="file.name" class="w-full h-full object-cover" />
                        </div>
                        
                        <!-- File Details -->
                        <div class="flex-1 min-w-0">
                            <p class="text-sm font-medium text-surface-900 dark:text-surface-0 truncate">
                                {{ file.name }}
                            </p>
                        </div>
                        
                        <!-- Remove Action -->
                        <Button 
                            icon="fa-light fa-trash" 
                            severity="danger" 
                            text 
                            rounded 
                            aria-label="Remove"
                            @click="removeFile(index)" 
                        />
                    </div>
                </transition-group>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref } from 'vue';
import axios from 'axios';
import Button from 'primevue/button';

// State
const fileInput = ref(null);
const uploadedFiles = ref([]);
const isUploading = ref(false);
const draggedItemIndex = ref(null);

// Methods
const triggerFileInput = () => {
    fileInput.value.click();
};

const handleFileSelect = async (event) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
        formData.append('files[]', files[i]);
    }

    isUploading.value = true;

    try {
        const response = await axios.post(route('api.files.upload'), formData, {
            headers: {
                'Content-Type': 'multipart/form-data'
            }
        });

        if (response.data.success) {
            // Append new files to the list
            uploadedFiles.value = [...uploadedFiles.value, ...response.data.files];
            
            // Emit updated list if a parent component needs it
            // emit('update:files', uploadedFiles.value);
        }
    } catch (error) {
        console.error('File upload failed:', error);
        // Optionally handle errors, show a toast, etc.
    } finally {
        isUploading.value = false;
        // Reset file input so same files can be selected again if needed
        fileInput.value.value = '';
    }
};

const removeFile = (index) => {
    uploadedFiles.value.splice(index, 1);
};

// Drag and Drop Logic
const onDragStart = (index) => {
    draggedItemIndex.value = index;
};

const onDrop = (dropIndex) => {
    if (draggedItemIndex.value === null) return;
    
    // Move the item in the array
    const draggedItem = uploadedFiles.value.splice(draggedItemIndex.value, 1)[0];
    uploadedFiles.value.splice(dropIndex, 0, draggedItem);
    
    draggedItemIndex.value = null;
};
</script>

<style scoped>
.list-move,
.list-enter-active,
.list-leave-active {
  transition: all 0.3s ease;
}
.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateX(30px);
}
.list-leave-active {
  position: absolute;
}
</style>
