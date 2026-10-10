import './bootstrap';
import { createApp, h } from 'vue';
import { createInertiaApp } from '@inertiajs/vue3';
import PrimeVue from 'primevue/config';
import Aura from '@primeuix/themes/aura';
import 'primeicons/primeicons.css';
import VueLazyLoad from 'vue3-lazyload';
import ToastService from 'primevue/toastservice';
import ConfirmationService from 'primevue/confirmationservice';
import { VueValidatePlugin } from '@/plugins/formvalidate/useValidate.js';

import { definePreset } from '@primeuix/themes';

const MyPreset = definePreset(Aura, {
    semantic: {
        primary: {
            50: '#f0f9ff',
            100: '#e0f2fe',
            200: '#bae6fd',
            300: '#7dd3fc',
            400: '#38bdf8',
            500: '#20a8e1', // Sizin istediğiniz ana renk
            600: '#0284c7',
            700: '#0369a1',
            800: '#075985',
            900: '#0c4a6e',
            950: '#082f49'
        }
    },
    components: {
        tieredmenu: {
            item: {
                padding: '.80rem 1rem'
            }
        }
    }
});


createInertiaApp({
    resolve: name => {
        const pages = import.meta.glob('./Pages/**/*.vue', { eager: true });
        return pages[`./Pages/${name}.vue`];
    },
    setup({ el, App, props, plugin }) {
        createApp({ render: () => h(App, props) })
            .use(plugin)
            .use(PrimeVue, {
                theme: {
                    preset: MyPreset,
                    options: {
                        darkModeSelector: '.dark'
                    }
                }
            })
            .use(ToastService)
            .use(ConfirmationService)
            .use(VueValidatePlugin)
            .use(VueLazyLoad, {
                log : false,
                observer: true,

                // optional
                observerOptions: {
                    rootMargin: '0px',
                    threshold: 0.1
                },
                loading: 'https://'+location.host + '/assets/images/image-loading.gif',
                error: 'https://'+location.host + '/assets/images/await-image.jpg',
            })
            .mount(el);
    },
});
