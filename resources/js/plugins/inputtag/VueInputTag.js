/**
 * VueInputTag Plugin  v1.0.0
 * ─────────────────────────────────────────────────────────────────
 * Laravel + Vue 3 + PrimeVue uyumlu etiket (tag) giriş bileşeni.
 *
 * KURULUM (app.js / main.js):
 *   import VueInputTag from './plugins/VueInputTag';
 *   app.use(VueInputTag);
 *
 * ŞABLON KULLANIMI:
 *   <InputTag v-model="form.tags" :max-tags="10" separator=", " />
 *
 * İMPERATİF KULLANIM (ref ile):
 *   const tagRef = ref(null);
 *   tagRef.value.addTag('yeni-etiket');
 *   tagRef.value.clearAll();
 *
 * PARAMETRELER (props):
 *   modelValue       {string[]}  - v-model bağlantısı (etiket dizisi)
 *   initialTags      {string[]}  - Başlangıç etiketleri (v-model yoksa)
 *   separator        {string}    - Çıktı ayırıcı (varsayılan: ', ')
 *   placeholder      {string}    - Input placeholder metni
 *   maxTags          {number}    - Maksimum etiket sayısı
 *   minLength        {number}    - Minimum etiket karakter uzunluğu
 *   maxLength        {number}    - Maksimum etiket karakter uzunluğu
 *   allowDuplicates  {boolean}   - Tekrar eden etiketlere izin ver
 *   disabled         {boolean}   - Devre dışı bırak
 *   validationFn     {Function}  - Özel doğrulama: (tag: string) => boolean
 *   inputClass       {string}    - Wrapper'a ek CSS sınıfı
 *
 * OLAYLAR (emits):
 *   update:modelValue  - v-model güncellemesi
 *   change             - (tags: string[], output: string) her değişimde
 *   tag-added          - (tag: string)
 *   tag-removed        - (tag: string, index: number)
 *
 * PUBLIC API (ref üzerinden):
 *   getTags()          → string[]
 *   setTags(tags)      → void
 *   addTag(value)      → boolean
 *   removeTag(index)   → void
 *   clearAll()         → void
 *   getOutput()        → string  (ayırıcılı metin)
 *
 * ─────────────────────────────────────────────────────────────────
 */

const InputTagComponent = {
  name: 'InputTag',

  props: {
    modelValue:     { type: Array,    default: null },
    initialTags:    { type: Array,    default: () => [] },
    separator:      { type: String,   default: ', ' },
    placeholder:    { type: String,   default: 'Etiket ekle...' },
    maxTags:        { type: Number,   default: Infinity },
    minLength:      { type: Number,   default: 1 },
    maxLength:      { type: Number,   default: 100 },
    allowDuplicates:{ type: Boolean,  default: false },
    disabled:       { type: Boolean,  default: false },
    validationFn:   { type: Function, default: null },
    inputClass:     { type: String,   default: '' },
  },

  emits: ['update:modelValue', 'change', 'tag-added', 'tag-removed'],

  // ── Dahili durum ────────────────────────────────────────────────
  data() {
    const initial = this.modelValue ?? this.initialTags ?? [];
    return {
      tags:         [...initial],
      inputValue:   '',
      editIndex:    -1,
      editValue:    '',
      insertIndex:  -1,
      insertValue:  '',
      dragIndex:    -1,
      dragOverIndex:-1,
      isDragging:   false,
      isFocused:    false,
    };
  },

  // ── v-model dışarıdan değişirse senkronize et ───────────────────
  watch: {
    modelValue(newVal) {
      if (!newVal) return;
      const isSame =
        newVal.length === this.tags.length &&
        newVal.every((v, i) => v === this.tags[i]);
      if (!isSame) this.tags = [...newVal];
    },
  },

  computed: {
    isAtLimit() {
      return this.tags.length >= this.maxTags;
    },
    effectivePlaceholder() {
      return this.isAtLimit ? '⛔ Limit doldu' : this.placeholder;
    },
    isInputDisabled() {
      return this.disabled || this.isAtLimit;
    },
  },

  methods: {
    // ── Çıktı & Bildirim ──────────────────────────────────────────
    getOutput() {
      return this.tags.join(this.separator);
    },

    notify(addedTag = null, removedTag = null, removedIndex = null) {
      const copy = [...this.tags];
      this.$emit('update:modelValue', copy);
      this.$emit('change', copy, this.getOutput());
      if (addedTag !== null)   this.$emit('tag-added', addedTag);
      if (removedTag !== null) this.$emit('tag-removed', removedTag, removedIndex);
    },

    // ── Public API ────────────────────────────────────────────────
    getTags() {
      return [...this.tags];
    },
    setTags(newTags) {
      this.tags = Array.isArray(newTags) ? [...newTags] : [];
      this.cancelEdit();
      this.cancelInsert();
      this.notify();
    },

    addTag(value) {
      const trimmed = (value || '').trim();
      if (!trimmed || trimmed.length < this.minLength) return false;
      if (trimmed.length > this.maxLength) return false;
      if (this.isAtLimit) return false;
      if (!this.allowDuplicates && this.tags.includes(trimmed)) return false;
      if (this.validationFn && !this.validationFn(trimmed)) return false;

      this.tags.push(trimmed);
      this.notify(trimmed);
      return true;
    },

    removeTag(index) {
      const removed = this.tags[index];
      this.tags.splice(index, 1);
      if (this.editIndex === index) this.cancelEdit();
      this.notify(null, removed, index);
    },

    clearAll() {
      this.tags = [];
      this.inputValue = '';
      this.cancelEdit();
      this.cancelInsert();
      this.notify();
    },

    // ── Düzenleme ─────────────────────────────────────────────────
    startEdit(index) {
      if (this.disabled) return;
      this.insertIndex = -1;
      this.editIndex   = index;
      this.editValue   = this.tags[index];
      this.$nextTick(() => {
        const el = this.$el?.querySelector('.vue-inputtag__edit-input');
        if (el) { el.focus(); el.select(); }
      });
    },

    confirmEdit() {
      if (this.editIndex === -1) return;
      const trimmed = this.editValue.trim();
      if (
        trimmed &&
        trimmed.length >= this.minLength &&
        trimmed.length <= this.maxLength &&
        (this.allowDuplicates ||
         !this.tags.includes(trimmed) ||
         this.tags[this.editIndex] === trimmed)
      ) {
        this.tags[this.editIndex] = trimmed;
      }
      this.cancelEdit();
      this.notify();
    },

    cancelEdit() {
      this.editIndex  = -1;
      this.editValue  = '';
    },

    handleEditKey(e) {
      if (e.key === 'Enter')  { e.preventDefault(); this.confirmEdit(); }
      if (e.key === 'Escape') this.cancelEdit();
    },

    // ── Araya ekleme ──────────────────────────────────────────────
    startInsert(index) {
      if (this.disabled || this.isAtLimit) return;
      this.editIndex   = -1;
      this.insertIndex = index;
      this.insertValue = '';
      this.$nextTick(() => {
        const el = this.$el?.querySelector('.vue-inputtag__insert-input');
        if (el) el.focus();
      });
    },

    confirmInsert() {
      const trimmed = this.insertValue.trim();
      if (
        trimmed &&
        trimmed.length >= this.minLength &&
        trimmed.length <= this.maxLength &&
        (this.allowDuplicates || !this.tags.includes(trimmed))
      ) {
        this.tags.splice(this.insertIndex, 0, trimmed);
        this.notify(trimmed);
      }
      this.cancelInsert();
    },

    cancelInsert() {
      this.insertIndex  = -1;
      this.insertValue  = '';
    },

    handleInsertKey(e) {
      if (['Enter', 'Tab', ','].includes(e.key)) {
        e.preventDefault();
        this.confirmInsert();
      }
      if (e.key === 'Escape') this.cancelInsert();
      if (e.key === 'Backspace' && !this.insertValue) this.cancelInsert();
    },

    // ── Ana input klavye ──────────────────────────────────────────
    handleMainKey(e) {
      if (this.disabled) return;
      if (['Enter', 'Tab', ','].includes(e.key)) {
        e.preventDefault();
        const parts = this.inputValue.split(/[,،]/);
        parts.forEach(p => this.addTag(p));
        this.inputValue = '';
        return;
      }
      if (e.key === 'Backspace' && !this.inputValue && this.tags.length > 0) {
        this.removeTag(this.tags.length - 1);
      }
    },

    handlePaste(e) {
      e.preventDefault();
      const pasted = (e.clipboardData || window.clipboardData).getData('text');
      pasted.split(/[,،\n\r\t]+/).forEach(p => this.addTag(p));
    },

    // ── Wrapper tıklaması (araya ekleme için) ─────────────────────
    handleWrapperClick(e) {
      if (this.disabled) return;
      if (this.insertIndex !== -1 || this.editIndex !== -1) return;

      const tagEls = Array.from(
        this.$el.querySelectorAll('.vue-inputtag__tag')
      );
      if (!tagEls.length) {
        this.$refs.mainInput?.focus();
        return;
      }

      const clickX = e.clientX;
      for (let i = 0; i < tagEls.length; i++) {
        const rect = tagEls[i].getBoundingClientRect();
        if (clickX < rect.left + rect.width / 2) {
          if (e.target === tagEls[i] || tagEls[i].contains(e.target)) break;
          this.startInsert(i);
          return;
        }
      }

      const lastRect = tagEls[tagEls.length - 1].getBoundingClientRect();
      if (clickX > lastRect.right + 4 && e.target === this.$el.querySelector('.vue-inputtag__wrapper')) {
        this.startInsert(this.tags.length);
        return;
      }

      this.$refs.mainInput?.focus();
    },

    // ── Drag & Drop ───────────────────────────────────────────────
    onDragStart(index, e) {
      if (this.disabled) return;
      this.dragIndex   = index;
      this.isDragging  = true;
      e.dataTransfer.effectAllowed = 'move';
    },
    onDragOver(index, e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      this.dragOverIndex = index;
    },
    onDrop(index) {
      if (this.dragIndex !== -1 && this.dragIndex !== index) {
        const dragged = this.tags.splice(this.dragIndex, 1)[0];
        this.tags.splice(index, 0, dragged);
        this.notify();
      }
      this.onDragEnd();
    },
    onDragEnd() {
      this.isDragging   = false;
      this.dragIndex    = -1;
      this.dragOverIndex = -1;
    },
  },

  // ── Şablon ──────────────────────────────────────────────────────
  template: `
    <div
      class="vue-inputtag"
      :class="inputClass"
    >
      <div
        class="vue-inputtag__wrapper"
        :class="{
          'is-focused':  isFocused,
          'is-disabled': disabled,
        }"
        @click="handleWrapperClick"
      >

        <!-- Etiketler + araya ekleme alanları -->
        <template v-for="(tag, i) in tags" :key="'tag-' + i">

          <!-- Araya ekleme: bu etiketten ÖNCE -->
          <div
            v-if="insertIndex === i"
            class="vue-inputtag__insert-wrap"
            @click.stop
            @mousedown.stop
          >
            <input
              class="vue-inputtag__insert-input"
              v-model="insertValue"
              :size="Math.max(insertValue.length + 1, 3)"
              autocomplete="off"
              spellcheck="false"
              @keydown="handleInsertKey"
              @blur="confirmInsert"
              @click.stop
            />
            <button
              type="button"
              class="vue-inputtag__btn vue-inputtag__btn--remove"
              title="İptal"
              tabindex="-1"
              @mousedown.prevent.stop="cancelInsert"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <!-- Etiket elementi -->
          <div
            class="vue-inputtag__tag"
            :class="{
              'is-editing':   editIndex === i,
              'is-dragging':  isDragging && dragIndex === i,
              'is-drag-over': dragOverIndex === i && dragIndex !== i,
            }"
            :draggable="!disabled"
            @dragstart="onDragStart(i, $event)"
            @dragover="onDragOver(i, $event)"
            @drop.prevent="onDrop(i)"
            @dragend="onDragEnd"
          >

            <!-- Düzenleme modu -->
            <template v-if="editIndex === i">
              <input
                class="vue-inputtag__edit-input"
                v-model="editValue"
                :size="Math.max(editValue.length, 4)"
                autocomplete="off"
                spellcheck="false"
                @keydown="handleEditKey"
                @blur="(e) => { if (e.relatedTarget?.classList.contains('vue-inputtag__btn--confirm')) return; confirmEdit(); }"
                @click.stop
                @mousedown.stop
              />
              <button
                type="button"
                class="vue-inputtag__btn vue-inputtag__btn--confirm"
                title="Onayla"
                @mousedown.prevent.stop="confirmEdit"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </button>
            </template>

            <!-- Normal görünüm -->
            <template v-else>
              <span
                class="vue-inputtag__label"
                title="Düzenlemek için çift tıkla"
                @dblclick="startEdit(i)"
              >{{ tag }}</span>
              <button
                type="button"
                class="vue-inputtag__btn"
                title="Düzenle"
                tabindex="-1"
                @click.stop="startEdit(i)"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </button>
              <button
                type="button"
                class="vue-inputtag__btn vue-inputtag__btn--remove"
                title="Sil"
                tabindex="-1"
                @click.stop="removeTag(i)"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </template>

          </div>
        </template>

        <!-- Sona araya ekleme (son etiketten sonra) -->
        <div
          v-if="insertIndex === tags.length && tags.length > 0"
          class="vue-inputtag__insert-wrap"
          @click.stop
          @mousedown.stop
        >
          <input
            class="vue-inputtag__insert-input"
            v-model="insertValue"
            :size="Math.max(insertValue.length + 1, 3)"
            autocomplete="off"
            spellcheck="false"
            @keydown="handleInsertKey"
            @blur="confirmInsert"
          />
          <button
            type="button"
            class="vue-inputtag__btn vue-inputtag__btn--remove"
            title="İptal"
            tabindex="-1"
            @mousedown.prevent.stop="cancelInsert"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <!-- Ana giriş inputu -->
        <input
          ref="mainInput"
          class="vue-inputtag__input"
          v-model="inputValue"
          :placeholder="effectivePlaceholder"
          :disabled="isInputDisabled"
          autocomplete="off"
          spellcheck="false"
          @keydown="handleMainKey"
          @paste="handlePaste"
          @focus="isFocused = true; $el.querySelector('.vue-inputtag__wrapper').classList.add('is-focused')"
          @blur="isFocused = false; $el.querySelector('.vue-inputtag__wrapper').classList.remove('is-focused')"
        />

        <!-- Tümünü temizle butonu -->
        <button
          v-if="tags.length > 0 && !disabled"
          type="button"
          class="vue-inputtag__clear"
          title="Tümünü temizle"
          @click.stop="clearAll"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
        </button>

      </div>
    </div>
  `,
};

// ── Plugin nesnesi ───────────────────────────────────────────────
const VueInputTag = {
  version: '1.0.0',

  /**
   * app.use(VueInputTag) ile otomatik kayıt.
   * Bileşeni <InputTag> olarak global olarak tanımlar ve CSS'i enjekte eder.
   *
   * @param {import('vue').App} app
   * @param {{ componentName?: string }} options
   */
  install(app, options = {}) {
    const name = options.componentName ?? 'InputTag';

    // Stili bir kez enjekte et
    if (!document.getElementById('vue-inputtag-style')) {
      const style = document.createElement('style');
      style.id = 'vue-inputtag-style';
      style.textContent = STYLE;
      document.head.appendChild(style);
    }

    app.component(name, InputTagComponent);
  },
};

export default VueInputTag;

// Doğrudan bileşen export'u (isteğe bağlı import için)
export { InputTagComponent as InputTag };
