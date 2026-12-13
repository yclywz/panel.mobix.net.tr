<script setup>
import { useForm } from '@inertiajs/vue3';

const form = useForm({ name: '', email: '', username: '', password: '', password_confirmation: '' });

function submit() {
    form.post('/setup');
}
</script>

<template>
    <main class="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-8">
        <form class="w-full max-w-lg rounded-2xl bg-white p-8 shadow-xl" @submit.prevent="submit">
            <h1 class="text-2xl font-bold text-slate-800">İlk yönetici hesabı</h1>
            <p class="mt-2 text-sm text-slate-500">Bu kurulum yalnızca henüz kullanıcı oluşturulmadığında kullanılabilir.</p>
            <label class="mt-6 block text-sm font-medium text-slate-700">Ad Soyad</label>
            <input v-model="form.name" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <label class="mt-4 block text-sm font-medium text-slate-700">E-posta (isteğe bağlı)</label>
            <input v-model="form.email" type="email" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <label class="mt-4 block text-sm font-medium text-slate-700">Kullanıcı adı</label>
            <input v-model="form.username" required autocomplete="username" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <p v-if="form.errors.username" class="mt-1 text-sm text-red-600">{{ form.errors.username }}</p>
            <label class="mt-4 block text-sm font-medium text-slate-700">Şifre (en az 10 karakter)</label>
            <input v-model="form.password" type="password" required autocomplete="new-password" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <p v-if="form.errors.password" class="mt-1 text-sm text-red-600">{{ form.errors.password }}</p>
            <label class="mt-4 block text-sm font-medium text-slate-700">Şifre tekrarı</label>
            <input v-model="form.password_confirmation" type="password" required autocomplete="new-password" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <button type="submit" :disabled="form.processing" class="mt-6 w-full rounded-lg bg-sky-600 px-4 py-2.5 font-semibold text-white hover:bg-sky-700 disabled:opacity-60">
                Yönetici hesabını oluştur
            </button>
        </form>
    </main>
</template>
