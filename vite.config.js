import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.js'],
            refresh: true,
        }),
        tailwindcss(),
        vue({
            template: {
                transformAssetUrls: {
                    base: null,
                    includeAbsolute: false,
                },
            },
        }),
    ],

    resolve: {
        alias: {
            vue: 'vue/dist/vue.esm-bundler.js',
            '@': '/resources/js',
        },
    },

    // ── Geliştirme sunucusu (değişmedi) ───────────────────────────
    server: {
        host: '0.0.0.0',
        cors: true,
        hmr: {
            host: '127.0.0.1',
        },
        watch: {
            ignored: [
                '**/storage/**',
                '**/vendor/**',
                '**/public/build/**',
                '**/bootstrap/cache/**',
            ],
        },
    },

    // ── Production build ayarları ─────────────────────────────────
    build: {
        // esbuild: hızlı ve yeterince küçük (terser'dan ~%5 büyük ama 10x hızlı)
        // 'terser' istersen: npm i -D terser  →  minify: 'terser'
        minify: 'esbuild',
        cssMinify: true,
        chunkSizeWarningLimit: 1500,

        rollupOptions: {
            output: {
                // Her büyük kütüphane ayrı chunk → tarayıcı cache verimli kullanır
                manualChunks(id) {
                    if (!id.includes('node_modules')) return;

                    // Sadece gerçekten BAĞIMSIZ, büyük kütüphaneleri ayır
                    if (id.includes('leaflet')) return 'leaflet';
                    if (id.includes('chart.js')) return 'charts';

                    // Vue + PrimeVue + Inertia + router + geri kalan HER ŞEY
                    // TEK chunk'ta kalsın — aralarındaki sıkı bağımlılık
                    // yüzünden ayırmak "before initialization" hatası yaratıyor
                    return 'vendor';
                },

                // Dosya adlarına hash → cache busting
                entryFileNames: 'js/[name]-[hash].js',
                chunkFileNames: 'js/[name]-[hash].js',
                assetFileNames: 'assets/[name]-[hash][extname]',
            },
        },

        // Production'da source map kapalı → daha küçük, kaynak kodu gizli
        sourcemap: false,
    },

    // ── Bağımlılık ön derleme (dev server ilk açılışı hızlanır) ───
    optimizeDeps: {
        include: [
            'vue',
            '@inertiajs/vue3',
            'primevue/config',
        ],
    },
});
