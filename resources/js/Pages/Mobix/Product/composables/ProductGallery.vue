<template>
  <div class="pg-root" :class="{ 'pg-root--mobile': isMobile }">
    <!-- Thumbnail column -->
    <div class="pg-thumbs-wrap">
      <button
          v-if="canScrollThumbsBack"
          class="pg-thumb-nav pg-thumb-nav--back"
          aria-label="Önceki küçük resimler"
          @click="scrollThumbs(-1)"
      >
        <svg viewBox="0 0 24 24" width="14" height="14"><path :d="isMobile ? 'M15 6l-6 6 6 6' : 'M6 15l6-6 6 6'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>

      <div class="pg-thumbs" ref="thumbsEl" @scroll="updateThumbNavState">
        <button
            v-for="(img, i) in images"
            :key="i"
            class="pg-thumb"
            :class="{ 'pg-thumb--active': i === activeIndex }"
            :aria-label="`Görsel ${i + 1}`"
            :aria-current="i === activeIndex"
            @click="select(i)"
        >
          <img :src="img.min_src" :alt="img.alt || ''" loading="lazy" />
        </button>
      </div>

      <button
          v-if="canScrollThumbsFwd"
          class="pg-thumb-nav pg-thumb-nav--fwd"
          aria-label="Sonraki küçük resimler"
          @click="scrollThumbs(1)"
      >
        <svg viewBox="0 0 24 24" width="14" height="14"><path :d="isMobile ? 'M9 6l6 6-6 6' : 'M6 9l6 6 6-6'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>

    <!-- Main viewer -->
    <div
        class="pg-main"
        @touchstart="onTouchStart"
        @touchend="onTouchEnd"
    >
      <button
          class="pg-nav pg-nav--prev"
          aria-label="Önceki görsel"
          @click="prev"
      >
        <svg viewBox="0 0 24 24" width="20" height="20"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>

      <div class="pg-main__stage">
        <transition name="pg-fade" mode="out-in">
          <img
              :key="activeIndex"
              v-lazy="images[activeIndex]?.full_src"
              class="pg-main__img"
              :class="{ 'pg-main__img--zoom': zoomed }"
              @click="zoomed = !zoomed"
          />
        </transition>
      </div>

      <button
          class="pg-nav pg-nav--next"
          aria-label="Sonraki görsel"
          @click="next"
      >
        <svg viewBox="0 0 24 24" width="20" height="20"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>

      <div class="pg-counter">{{ activeIndex + 1 }} / {{ images.length }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'

const props = defineProps({
  images: {
    // her item: { full_src, min_src, alt? }
    type: Array,
    required: true,
    default: () => []
  },
  modelValue: {
    type: Number,
    default: 0
  }
})

const emit = defineEmits(['update:modelValue'])

const activeIndex = ref(props.modelValue || 0)
const zoomed = ref(false)
const thumbsEl = ref(null)
const isMobile = ref(false)
const canScrollThumbsBack = ref(false)
const canScrollThumbsFwd = ref(false)

let touchStartX = 0

function updateThumbNavState() {
  const el = thumbsEl.value
  if (!el) return
  if (isMobile.value) {
    canScrollThumbsBack.value = el.scrollLeft > 4
    canScrollThumbsFwd.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
  } else {
    canScrollThumbsBack.value = el.scrollTop > 4
    canScrollThumbsFwd.value = el.scrollTop + el.clientHeight < el.scrollHeight - 4
  }
}

function scrollThumbs(dir) {
  const el = thumbsEl.value
  if (!el) return
  const step = isMobile.value ? el.clientWidth * 0.8 : el.clientHeight * 0.8
  el.scrollBy(isMobile.value ? { left: dir * step, behavior: 'smooth' } : { top: dir * step, behavior: 'smooth' })
}

function select(i) {
  activeIndex.value = i
  zoomed.value = false
}

function next() {
  activeIndex.value = (activeIndex.value + 1) % props.images.length
  zoomed.value = false
}

function prev() {
  activeIndex.value = (activeIndex.value - 1 + props.images.length) % props.images.length
  zoomed.value = false
}

function onTouchStart(e) {
  touchStartX = e.changedTouches[0].clientX
}
function onTouchEnd(e) {
  const dx = e.changedTouches[0].clientX - touchStartX
  if (Math.abs(dx) > 40) dx > 0 ? prev() : next()
}

function onKeydown(e) {
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next()
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') prev()
  if (e.key === 'Escape') zoomed.value = false
}

function checkMobile() {
  isMobile.value = window.innerWidth < 768
  nextTick(updateThumbNavState)
}

watch(activeIndex, async (i) => {
  emit('update:modelValue', i)
  await nextTick()
  const activeEl = thumbsEl.value?.children?.[i]
  activeEl?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  setTimeout(updateThumbNavState, 300)
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', checkMobile)
  checkMobile()
  nextTick(updateThumbNavState)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', checkMobile)
})
</script>

<style scoped>
.pg-root {
  display: flex;
  flex-direction: row;
  gap: 16px;
  width: 100%;
  height: calc(100vh - 200px);
}

/* ---- Thumbnails (left column) ---- */
.pg-thumbs-wrap {
  position: relative;
  flex: 0 0 96px;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.pg-thumbs {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding: 2px;
  scroll-behavior: smooth;
  /* scrollbar tamamen gizli, kaydırma özelliği kalıyor */
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.pg-thumbs::-webkit-scrollbar { display: none; }

.pg-thumb-nav {
  flex-shrink: 0;
  width: 100%;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: #9a9384;
  cursor: pointer;
  transition: color 0.2s ease;
}
.pg-thumb-nav:hover { color: #2b2b2b; }

.pg-thumb {
  flex-shrink: 0;
  width: 100%;
  height: 90px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  opacity: 0.65;
  transition: opacity 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
}
.pg-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.pg-thumb:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}
.pg-thumb--active {
  opacity: 1;
  border-color: #2b2b2b;
}

/* ---- Main stage ---- */
.pg-main {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #f4f1ea;
  border-radius: 12px;
  overflow: hidden;
}
.pg-main__stage {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.pg-main__img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  cursor: zoom-in;
  transition: transform 0.3s ease;
}
.pg-main__img--zoom {
  transform: scale(1.6);
  cursor: zoom-out;
}

.pg-fade-enter-active, .pg-fade-leave-active { transition: opacity 0.2s ease; }
.pg-fade-enter-from, .pg-fade-leave-to { opacity: 0; }

.pg-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.85);
  color: #2b2b2b;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0,0,0,0.12);
  transition: background 0.2s ease;
}
.pg-nav:hover { background: #fff; }
.pg-nav--prev { left: 12px; }
.pg-nav--next { right: 12px; }

.pg-counter {
  position: absolute;
  bottom: 12px;
  right: 12px;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(0,0,0,0.55);
  color: #fff;
  letter-spacing: 0.02em;
}

/* ---- Mobile: thumbnails move under the main image, horizontal ---- */
.pg-root--mobile {
  flex-direction: column;
  height: auto;
}
.pg-root--mobile .pg-main {
  height: 60vh;
  order: 1;
}
.pg-root--mobile .pg-thumbs-wrap {
  flex: none;
  flex-direction: row;
  width: 100%;
  height: 76px;
  order: 2;
}
.pg-root--mobile .pg-thumbs {
  flex-direction: row;
  overflow-x: auto;
  overflow-y: hidden;
  gap: 8px;
}
.pg-root--mobile .pg-thumb {
  width: 76px;
  height: 100%;
}
.pg-root--mobile .pg-thumb-nav {
  width: 22px;
  height: 100%;
}

/* Keyboard focus visibility */
.pg-thumb:focus-visible,
.pg-nav:focus-visible {
  outline: 2px solid #2b2b2b;
  outline-offset: 2px;
}
</style>