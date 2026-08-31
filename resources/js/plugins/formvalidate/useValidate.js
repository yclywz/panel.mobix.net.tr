// useValidate.js — Vue 3 Validation Plugin v3
// jQuery Validate benzeri kurallar + PrimeVue Toast + focus/scroll/shake direktifi
// Otomatik hata temizleme, derin nesne erişimi (dot-notation) ve PrimeVue v4 desteği eklendi.
//
// KURULUM (main.js):
//   import { VueValidatePlugin } from './useValidate.js'
//   app.use(VueValidatePlugin)   // v-validate direktifini global kaydeder
//
// KULLANIM:
//   const { errors, validate, validateField, clearErrors } = useValidate(form, rules, options)

import { ref, reactive, nextTick, watch } from 'vue'

// ══════════════════════════════════════════════════════════════════
// 1. YERLEŞİK KURALLAR
// ══════════════════════════════════════════════════════════════════
const builtinRules = {
  required(value) {
    if (Array.isArray(value)) return value.length > 0
    if (value === null || value === undefined) return false
    return String(value).trim().length > 0
  },
  email(value) {
    if (!value) return true
    return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(value)
  },
  url(value) {
    if (!value) return true
    try { new URL(value); return true } catch { return false }
  },
  number(value) {
    if (!value && value !== 0) return true
    return !isNaN(Number(value))
  },
  digits(value) {
    if (!value) return true
    return /^\d+$/.test(String(value))
  },
  minlength(value, param) {
    if (!value) return true
    return String(value).length >= param
  },
  maxlength(value, param) {
    if (!value) return true
    return String(value).length <= param
  },
  rangelength(value, [min, max]) {
    if (!value) return true
    const len = String(value).length
    return len >= min && len <= max
  },
  min(value, param) {
    if (!value && value !== 0) return true
    return Number(value) >= param
  },
  max(value, param) {
    if (!value && value !== 0) return true
    return Number(value) <= param
  },
  range(value, [min, max]) {
    if (!value && value !== 0) return true
    const n = Number(value)
    return n >= min && n <= max
  },
  dateISO(value) {
    if (!value) return true
    return /^\d{4}[/-](0?[1-9]|1[012])[/-](0?[1-9]|[12][0-9]|3[01])$/.test(value)
  },
  pattern(value, param) {
    if (!value) return true
    const regex = param instanceof RegExp ? param : new RegExp(param)
    return regex.test(value)
  },
  equalTo(value, param, formData) {
    return value === getDeep(formData, param)
  },
  custom(value, fn) {
    return fn(value)
  }
}

// ══════════════════════════════════════════════════════════════════
// 2. VARSAYILAN MESAJLAR
// ══════════════════════════════════════════════════════════════════
const defaultMessages = {
  required:    'Bu alan zorunludur.',
  email:       'Geçerli bir e-posta adresi giriniz.',
  url:         'Geçerli bir URL giriniz.',
  number:      'Lütfen geçerli bir sayı giriniz.',
  digits:      'Yalnızca rakam giriniz.',
  minlength:   (p) => `En az ${p} karakter giriniz.`,
  maxlength:   (p) => `En fazla ${p} karakter giriniz.`,
  rangelength: ([a, b]) => `${a} ile ${b} karakter arasında giriniz.`,
  min:         (p) => `En az ${p} olmalıdır.`,
  max:         (p) => `En fazla ${p} olmalıdır.`,
  range:       ([a, b]) => `${a} ile ${b} arasında bir değer giriniz.`,
  dateISO:     'Geçerli bir tarih giriniz. (YYYY-MM-DD)',
  pattern:     'Geçersiz format.',
  equalTo:     'Değerler eşleşmiyor.',
  custom:      'Bu alan geçersiz.'
}

// ══════════════════════════════════════════════════════════════════
// 3. GLOBAL KURAL EKLE
// ══════════════════════════════════════════════════════════════════
export function addRule(name, fn, message) {
  builtinRules[name] = fn
  if (message) defaultMessages[name] = message
}

// ══════════════════════════════════════════════════════════════════
// 4. ELEMENT YARDIMCILARI
// ══════════════════════════════════════════════════════════════════

/**
 * Derin nesne yolu okuma (örn: 'user.address.city')
 */
export function getDeep(obj, path) {
  if (!path || !obj) return undefined
  return path.split('.').reduce((acc, part) => acc && acc[part], obj)
}

/**
 * PrimeVue Select bileşeni mi?
 */
function isPrimeVueSelect(el) {
  if (!el) return false
  return el.classList.contains('p-select') ||
         el.classList.contains('p-dropdown') ||
         el.querySelector('.p-select') !== null ||
         el.getAttribute('data-pc-name') === 'select' ||
         el.getAttribute('role') === 'combobox'
}

/**
 * Doğru focus davranışını uygular
 */
function focusElement(el, vueInst = null) {
  if (!el) return

  // ── PrimeVue Select ──────────────────────────────────────────────
  if (isPrimeVueSelect(el)) {
    const inst = vueInst || el.__vueParentComponent?.exposed || el.__vueParentComponent?.proxy
    if (inst?.show) {
      inst.show()
      setTimeout(() => {
        const filterInput =
          el.ownerDocument.querySelector('.p-select-overlay .p-select-filter') ||
          el.ownerDocument.querySelector('.p-select-filter') ||
          el.ownerDocument.querySelector('.p-dropdown-filter') ||
          el.ownerDocument.querySelector('.p-autocomplete-input')
        filterInput?.focus()
      }, 100)
      return
    }
    // instance yoksa iç input'a veya combobox'a odaklan
    const trigger = el.querySelector('input, [role="combobox"]') || el
    trigger?.focus?.() || trigger?.click?.()
    return
  }

  // Eğer PrimeVue bileşeni focus metodunu açığa çıkarıyorsa (exposed) onu kullan
  if (vueInst && typeof vueInst.focus === 'function') {
    vueInst.focus()
    return
  }

  // ── Native veya diğer PrimeVue bileşenleri ───────────────────────
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) { el.focus(); return }
  const inner = el.querySelector('input, select, textarea')
  if (inner) { inner.focus(); return }
  el.focus?.()
}

/**
 * Element'i viewport'a kaydırır (smooth).
 */
function scrollIntoView(el, offset = 80) {
  if (!el) return
  // Use native scrollIntoView as it handles nested overflow-y-auto containers automatically.
  // We use block: 'center' to avoid being hidden behind fixed headers.
  try {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  } catch (e) {
    // Fallback if browser doesn't support smooth scrolling options
    el.scrollIntoView()
  }
}

/**
 * CSS shake animasyonu
 */
function shakeElement(el) {
  if (!el) return
  el.classList.add('vv-shake')
  el.addEventListener('animationend', () => el.classList.remove('vv-shake'), { once: true })
}

/**
 * Element görünür mü? (Accordion vb. içinde gizli ise göster)
 */
function ensureVisible(el) {
  if (!el) return
  let node = el
  while (node && node !== document.body) {
    const style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') {
      node.style.display = ''
      node.style.visibility = 'visible'
    }
    node = node.parentElement
  }
}

// ══════════════════════════════════════════════════════════════════
// 5. FIELD REGISTRY — v-validate direktifi kayıtları tutar
// ══════════════════════════════════════════════════════════════════
const fieldRegistry = new Map()

function getRegistry(formId) {
  if (!fieldRegistry.has(formId)) fieldRegistry.set(formId, new Map())
  return fieldRegistry.get(formId)
}

function registrySet(formId, field, el, instance) {
  getRegistry(formId).set(field, { el, vueInst: instance || null })
}

function registryGet(formId, field) {
  return getRegistry(formId).get(field) || null
}

function registryDel(formId, field) {
  getRegistry(formId)?.delete(field)
}

// ══════════════════════════════════════════════════════════════════
// 6. v-validate DİREKTİFİ
// ══════════════════════════════════════════════════════════════════
function parseBinding(value) {
  if (!value) return { form: 'default', field: null }
  if (typeof value === 'string') return { form: 'default', field: value }
  return { form: value.form || 'default', field: value.field || null }
}

export const vValidateDirective = {
  mounted(el, binding, vnode) {
    const { form, field } = parseBinding(binding.value)
    if (!field) return
    const inst = vnode.component?.exposed || vnode.component?.proxy || null
    registrySet(form, field, el, inst)
  },
  updated(el, binding, vnode) {
    const { form, field } = parseBinding(binding.value)
    if (!field) return
    const inst = vnode.component?.exposed || vnode.component?.proxy || null
    registrySet(form, field, el, inst)
  },
  unmounted(el, binding) {
    const { form, field } = parseBinding(binding.value)
    if (!field) return
    registryDel(form, field)
  }
}

// ══════════════════════════════════════════════════════════════════
// 7. FOCUS / SCROLL / SHAKE UYGULAYICI
// ══════════════════════════════════════════════════════════════════
async function applyFocusBehavior(errorList, formId, options) {
  const {
    focusFirst    = true,
    scrollToFirst = true,
    shakeAll      = true,
    scrollOffset  = 80
  } = options

  if (!errorList.length) return

  await nextTick()

  if (shakeAll) {
    errorList.forEach(({ field }) => {
      const entry = registryGet(formId, field)
      if (entry?.el) shakeElement(entry.el)
    })
  }

  const firstEntry = registryGet(formId, errorList[0].field)
  if (!firstEntry) return

  const { el: firstEl, vueInst } = firstEntry

  ensureVisible(firstEl)
  if (scrollToFirst) scrollIntoView(firstEl, scrollOffset)
  if (focusFirst) {
    setTimeout(() => {
      focusElement(firstEl, vueInst)
    }, 50)
  }
}

// ══════════════════════════════════════════════════════════════════
// 8. ANA COMPOSABLE — useValidate
// ══════════════════════════════════════════════════════════════════
export function useValidate(formData, rules = {}, options = {}) {
  const errors  = reactive({})
  const isValid = ref(true)

  const {
    toast         = null,
    showToast     = true,
    formId        = 'default',
    focusFirst    = true,
    scrollToFirst = true,
    shakeAll      = true,
    scrollOffset  = 80,
    stopOnFirst   = false,
    autoClear     = true, // Değer değiştiğinde hatayı otomatik temizle
    labels        = {}
  } = options

  function getLabel(field) {
    if (typeof labels === 'string') {
      return labels
    }
    return labels[field] || null
  }

  function getData() {
    return formData.value ?? formData
  }

  const cachedValues = {}

  function updateCache() {
    const data = getData()
    Object.keys(rules).forEach(field => {
      cachedValues[field] = getDeep(data, field)
    })
  }

  // Değerler değiştiğinde hataları otomatik temizle
  if (autoClear) {
    updateCache()
    watch(
      () => getData(),
      () => {
        const currentData = getData()
        // Hata olan alanları kontrol et
        Object.keys(errors).forEach(field => {
          const val = getDeep(currentData, field)
          if (cachedValues[field] !== val) {
            clearErrors(field) // Değer değiştiyse hatayı temizle
          }
        })
        updateCache()
      },
      { deep: true }
    )
  }

  function checkRule(field, ruleName, ruleParam, value) {
    const fn = builtinRules[ruleName]
    if (!fn) return null

    const passed = ruleName === 'equalTo'
      ? fn(value, ruleParam, getData())
      : fn(value, ruleParam)

    if (passed) return null

    const fieldMessages = rules[field]?.messages || {}
    const msg = fieldMessages[ruleName]
      || (typeof defaultMessages[ruleName] === 'function'
          ? defaultMessages[ruleName](ruleParam)
          : defaultMessages[ruleName])
      || `${ruleName} kuralı geçersiz.`

    return msg
  }

  function validateField(field) {
    const fieldRules = rules[field]
    if (!fieldRules) { delete errors[field]; return true }

    const value      = getDeep(getData(), field)
    const isRequired = !!fieldRules.required
    const isEmpty    = value === null || value === undefined
      || String(value).trim() === ''
      || (Array.isArray(value) && value.length === 0)

    if (!isRequired && isEmpty) { delete errors[field]; return true }

    const ruleOrder = [
      'required', 'email', 'url', 'number', 'digits',
      'minlength', 'maxlength', 'rangelength',
      'min', 'max', 'range',
      'dateISO', 'pattern', 'equalTo', 'custom'
    ]

    for (const ruleName of ruleOrder) {
      if (!(ruleName in fieldRules) || ruleName === 'messages') continue
      const ruleParam = fieldRules[ruleName]
      if (ruleParam === false) continue
      const error = checkRule(field, ruleName, ruleParam, value)
      if (error) { errors[field] = error; return false }
    }

    for (const ruleName of Object.keys(fieldRules)) {
      if (['messages', 'trigger', ...ruleOrder].includes(ruleName)) continue
      const ruleParam = fieldRules[ruleName]
      if (typeof ruleParam === 'function') {
        const result = ruleParam(value, getData())
        if (result !== true) {
          errors[field] = fieldRules.messages?.[ruleName]
            || (typeof result === 'string' ? result : `${ruleName} geçersiz.`)
          return false
        }
      }
    }

    delete errors[field]
    return true
  }

  async function validate() {
    updateCache() // Form gönderilmeden önce cache'i tazele
    
    // Eğer stopOnFirst aktifse, ekranda birden fazla hata kalmaması için önce temizleyelim
    if (stopOnFirst) {
      clearErrors()
    }

    const errorList = []

    for (const field of Object.keys(rules)) {
      const valid = validateField(field)
      if (!valid) {
        errorList.push({ field, label: getLabel(field), message: errors[field] })
        if (stopOnFirst) break
      }
    }

    const allValid = errorList.length === 0
    isValid.value  = allValid

    if (!allValid && showToast && toast) {
      errorList.forEach(({ label, message }) => {
        const toastConfig = { severity: 'error', detail: message, life: 4000 }
        if (label) toastConfig.summary = label
        toast.add(toastConfig)
      })
    }

    if (!allValid) {
      await applyFocusBehavior(errorList, formId, {
        focusFirst, scrollToFirst, shakeAll, scrollOffset
      })

      // Eğer o alana ait özel bir 'trigger' metodu eklendiyse, onu tetikle
      const firstErrorField = errorList[0].field
      if (typeof rules[firstErrorField].trigger === 'function') {
        setTimeout(() => {
          rules[firstErrorField].trigger()
        }, 150) // Focus kayması tamamlandıktan hemen sonra tetiklesin diye ufak bir bekleme
      }
    }

    return allValid
  }

  function clearErrors(field = null) {
    if (field) {
      delete errors[field]
    } else {
      Object.keys(errors).forEach(k => delete errors[k])
      isValid.value = true
    }
  }

  function setRules(newRules) {
    Object.assign(rules, newRules)
  }

  return { errors, isValid, validate, validateField, clearErrors, setRules }
}

// ══════════════════════════════════════════════════════════════════
// 9. CSS — shake animasyonu
// ══════════════════════════════════════════════════════════════════
export const SHAKE_CSS = `
@keyframes vv-shake {
  0%, 100% { transform: translateX(0); }
  20%       { transform: translateX(-8px); }
  40%       { transform: translateX(8px); }
  60%       { transform: translateX(-5px); }
  80%       { transform: translateX(5px); }
}
.vv-shake {
  animation: vv-shake 0.4s ease;
}
`

// ══════════════════════════════════════════════════════════════════
// 10. VUE PLUGIN
// ══════════════════════════════════════════════════════════════════
export const VueValidatePlugin = {
  install(app) {
    app.directive('validate', vValidateDirective)

    if (typeof document !== 'undefined') {
      const style = document.createElement('style')
      style.textContent = SHAKE_CSS
      document.head.appendChild(style)
    }

    app.config.globalProperties.$useValidate = useValidate
    app.provide('useValidate', useValidate)
  }
}

export default VueValidatePlugin
