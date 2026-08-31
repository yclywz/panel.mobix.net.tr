<template>
  <img :src="avatarSrc" :width="size" :height="size" :alt="name" class="avatar-img" />
</template>

<script setup>
import { ref, watch, onMounted } from 'vue';
import { useAvatar } from './useAvatar';

const props = defineProps({
  name: { type: String, default: 'M X' },
  size: { type: Number, default: 150 },
  gradient: { type: Boolean, default: false }
});

const { createAvatar } = useAvatar();
const avatarSrc = ref('');

function generate() {
  avatarSrc.value = createAvatar(props.name, props.size, props.gradient ? true : null);
}

onMounted(generate);
watch(() => [props.name, props.size, props.gradient], generate);
</script>

<style scoped>
.avatar-img {
  border-radius: 50%;
  object-fit: cover;
}
</style>