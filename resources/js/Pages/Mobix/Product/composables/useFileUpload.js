import { ref, nextTick } from 'vue'

export function useFileUpload() {
    const uploadedFiles = ref([])
    const isUploading = ref(false)
    const uploadProgress = ref('')
    const draggedItemIndex = ref(null)
    const dragOverIndex = ref(null)
    const fileInput = ref(null)

    const triggerFileInput = () => {
        if (fileInput.value) {
            fileInput.value.click();
        }
    };

    const resizeImage = (file, maxSize = 2000) => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    let width = img.width;
                    let height = img.height;

                    if (width > maxSize || height > maxSize) {
                        if (width > height) {
                            height = Math.round((height * maxSize) / width);
                            width = maxSize;
                        } else {
                            width = Math.round((width * maxSize) / height);
                            height = maxSize;
                        }
                    }

                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);

                    canvas.toBlob((blob) => {
                        resolve(new File([blob], file.name, {
                            type: file.type,
                            lastModified: Date.now()
                        }));
                    }, file.type, 0.9);
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
    };

    const handleFileSelect = async (event) => {
        const files = event.target.files;
        if (!files || files.length === 0) return;

        isUploading.value = true;
        uploadProgress.value = `İşleniyor (0/${files.length})`;

        // Wait for Vue to update the DOM and browser to paint the loading state
        await nextTick();
        await new Promise(resolve => setTimeout(resolve, 50));

        for (let i = 0; i < files.length; i++) {
            const file = files[i];

            uploadProgress.value = `İşleniyor (${i + 1}/${files.length})`;
            // Small delay to allow the browser to update the UI text
            await new Promise(resolve => setTimeout(resolve, 10));

            if (file.type.startsWith('image/')) {
                const resizedFile = await resizeImage(file, 2000);
                uploadedFiles.value.push({
                    id: Date.now() + '_' + i,
                    name: resizedFile.name,
                    file: resizedFile,
                    url: URL.createObjectURL(resizedFile),
                    type: 'local'
                });
            }
        }

        isUploading.value = false;
        uploadProgress.value = '';
        if (fileInput.value) {
            fileInput.value.value = '';
        }
    };

    const removeFile = (index) => {
        uploadedFiles.value.splice(index, 1);
    };

    const onDragStart = (index, event) => {
        draggedItemIndex.value = index;
    };

    const onDragOver = (index, event) => {
        if (draggedItemIndex.value === null || draggedItemIndex.value === index) return;

        const rect = event.currentTarget.getBoundingClientRect();
        const mouseX = event.clientX - rect.left;
        const mouseY = event.clientY - rect.top;
        const width = rect.width;
        const height = rect.height;

        const ratio = (mouseX / width) + (mouseY / height);

        // If we are dragging from a later position to an earlier position (moving left/up)
        if (draggedItemIndex.value > index) {
            // Swap if cursor is in the top-left half (ratio < 1)
            if (ratio < 1) {
                const draggedItem = uploadedFiles.value.splice(draggedItemIndex.value, 1)[0];
                uploadedFiles.value.splice(index, 0, draggedItem);
                draggedItemIndex.value = index;
            }
        }
        // If we are dragging from an earlier position to a later position (moving right/down)
        else if (draggedItemIndex.value < index) {
            // Swap if cursor is in the bottom-right half (ratio > 1)
            if (ratio > 1) {
                const draggedItem = uploadedFiles.value.splice(draggedItemIndex.value, 1)[0];
                uploadedFiles.value.splice(index, 0, draggedItem);
                draggedItemIndex.value = index;
            }
        }
    };

    const onDragEnd = () => {
        draggedItemIndex.value = null;
    };

    const onDrop = (dropIndex) => {
        draggedItemIndex.value = null;
    };

    return {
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
    }
}
