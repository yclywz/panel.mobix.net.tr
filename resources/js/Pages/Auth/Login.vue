<script setup>
import { Head, useForm } from '@inertiajs/vue3';
import { ref } from 'vue';

const form = useForm({ login: '', password: '', remember: false });
const showPassword = ref(false);

function submit() {
    form.post('/login', {
        onFinish: () => form.reset('password'),
    });
}
</script>

<template>
    <Head title="Giriş Yapın" />

    <main class="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
        <div class="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-lg md:grid-cols-2">
            <section class="relative hidden min-h-[35rem] overflow-hidden bg-slate-900 md:block">
                <img
                    src="/assets/images/backgrounds/login-bg.jpg"
                    alt="Mobix yönetim paneli"
                    class="absolute inset-0 h-full w-full object-cover"
                >
                <div class="absolute inset-0 bg-black/50"></div>
                <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent p-8">
                    <h2 class="text-2xl font-bold tracking-tight text-white">Hoş Geldiniz</h2>
                    <p class="mt-2 text-xs leading-relaxed text-slate-200">
                        Mobix Bayi Yönetim Paneline erişerek siparişlerinizi, mağaza ayarlarınızı ve raporlarınızı kolayca yönetin.
                    </p>
                </div>
            </section>

            <section class="flex min-h-[35rem] items-center px-6 py-10 sm:px-10">
                <div class="mx-auto w-full max-w-sm">
                    <h1 class="mb-2 text-2xl font-bold tracking-tight text-slate-900">Giriş Yapın</h1>
                    <p class="mb-8 text-xs text-slate-500">Devam etmek için hesap bilgilerinizi girin.</p>

                    <form @submit.prevent="submit">
                        <div class="space-y-5">
                            <div>
                                <label for="login" class="mb-1.5 inline-block text-xs font-semibold text-slate-700">E-Posta / Kullanıcı Adı</label>
                                <input
                                    id="login"
                                    v-model="form.login"
                                    type="text"
                                    autocomplete="username"
                                    autofocus
                                    required
                                    placeholder="isim@alanadi.com"
                                    class="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                                >
                                <p v-if="form.errors.login" class="mt-1.5 text-xs text-red-600">{{ form.errors.login }}</p>
                            </div>

                            <div>
                                <label for="password" class="mb-1.5 inline-block text-xs font-semibold text-slate-700">Şifre</label>
                                <div class="relative">
                                    <input
                                        id="password"
                                        v-model="form.password"
                                        :type="showPassword ? 'text' : 'password'"
                                        autocomplete="current-password"
                                        required
                                        placeholder="••••••••"
                                        class="h-10 w-full rounded-md border border-slate-300 bg-white px-3 pr-11 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                                    >
                                    <button
                                        type="button"
                                        :aria-label="showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'"
                                        @click="showPassword = !showPassword"
                                        class="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
                                    >
                                        <i :class="showPassword ? 'pi pi-eye-slash' : 'pi pi-eye'"></i>
                                    </button>
                                </div>
                                <p v-if="form.errors.password" class="mt-1.5 text-xs text-red-600">{{ form.errors.password }}</p>
                            </div>

                            <div class="flex items-center justify-between">
                                <label for="remember" class="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                                    <input id="remember" v-model="form.remember" type="checkbox" class="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500">
                                    Beni Hatırla
                                </label>
                                <a href="#" @click.prevent class="text-xs font-medium text-sky-600 hover:underline">Şifremi unuttum</a>
                            </div>

                            <button
                                type="submit"
                                :disabled="form.processing"
                                class="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-sky-500 px-4 text-sm font-semibold text-white transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-70"
                            >
                                <i v-if="form.processing" class="pi pi-spin pi-spinner"></i>
                                {{ form.processing ? 'Giriş yapılıyor…' : 'Giriş Yap' }}
                            </button>
                        </div>
                    </form>
                </div>
            </section>
        </div>
    </main>
</template>
