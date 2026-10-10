<script setup>
    import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
    import { Link, usePage } from '@inertiajs/vue3';
    import Toast from 'primevue/toast';
    import menuData from '../data/menu.json';

    const page = usePage();

    function getMenuIdFromUrl(url) {
        if (!url) return menuData[0].id;

        const baseUrl = url.split('?')[0];

        for (const menu of menuData) {
            if (menu.children?.some(child => {
                if (child.route === '/') {
                    return baseUrl === '/';
                }
                return baseUrl.includes(child.route);
            })) {
                return menu.id;
            }
        }
        return menuData[0].id;
    }

    function isActiveRoute(route) {
        const url = page.url.split('?')[0];
        if (route === '/') {
            return url === '/';
        }
        return url.includes(route);
    }

    const activeMenuId = ref(getMenuIdFromUrl(page.url));
    const isMobileMenuOpen = ref(false);
    const isSearchModalOpen = ref(false);
    const isProfileMenuOpen = ref(false);
    const isNotificationMenuOpen = ref(false);

    // Sabitleme durumunu localStorage'dan al, yoksa varsayılan olarak true kullan
    const isSecondaryMenuPinned = ref(
        typeof window !== 'undefined' && localStorage.getItem('isSecondaryMenuPinned') === 'false' ? false : true
    );

    // Sabitleme durumu değiştiğinde localStorage'a kaydet
    watch(isSecondaryMenuPinned, (newVal) => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('isSecondaryMenuPinned', newVal);
        }
    });

    const isSidebarHovered = ref(false);

    const isSecondaryMenuVisible = computed(() => {
        return isSecondaryMenuPinned.value || isSidebarHovered.value;
    });

    const togglePin = () => {
        isSecondaryMenuPinned.value = !isSecondaryMenuPinned.value;
        if (!isSecondaryMenuPinned.value) {
            isSidebarHovered.value = false;
        }
    };

    const activeMenu = computed(() => {
        return menuData.find(m => m.id === activeMenuId.value) || menuData[0];
    });

    const setActiveMenu = (id) => {
        activeMenuId.value = id;
    };

    // TEK watch — duplicate kaldırıldı
    watch(() => page.url, (newUrl) => {
        activeMenuId.value = getMenuIdFromUrl(newUrl);
    }, { immediate: true }); // immediate: true → mount anında da çalışır

    const toggleMobileMenu = () => {
        isMobileMenuOpen.value = !isMobileMenuOpen.value;
    };

    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
    };

    const toggleProfileMenu = () => {
        isProfileMenuOpen.value = !isProfileMenuOpen.value;
        if (isProfileMenuOpen.value) isNotificationMenuOpen.value = false;
    };

    const toggleNotificationMenu = () => {
        isNotificationMenuOpen.value = !isNotificationMenuOpen.value;
        if (isNotificationMenuOpen.value) isProfileMenuOpen.value = false;
    };

    const windowWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 0);

    const updateWindowWidth = () => {
        windowWidth.value = window.innerWidth;
    };

    onMounted(() => {
        if (typeof window !== 'undefined') {
            window.addEventListener('resize', updateWindowWidth);
            updateWindowWidth();
        }
    });

    onUnmounted(() => {
        if (typeof window !== 'undefined') {
            window.removeEventListener('resize', updateWindowWidth);
        }
    });

    const closeMenus = () => {
        isProfileMenuOpen.value = false;
        isNotificationMenuOpen.value = false;
    };

    const handleKeyDown = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            isSearchModalOpen.value = true;
        }
        if (e.key === 'Escape') {
            if (isSearchModalOpen.value) isSearchModalOpen.value = false;
            if (isProfileMenuOpen.value) isProfileMenuOpen.value = false;
            if (isNotificationMenuOpen.value) isNotificationMenuOpen.value = false;
        }
    };

    onMounted(() => {
        window.addEventListener('keydown', handleKeyDown);
    });

    onUnmounted(() => {
        window.removeEventListener('keydown', handleKeyDown);
    });
</script>

<template>
    <div class="relative flex h-screen w-full font-sans bg-slate-50/80 text-slate-800 overflow-x-hidden selection:bg-indigo-100 selection:text-indigo-900">
        <Toast />

        <!-- Sidebar Container -->
        <div class="flex h-full shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] absolute md:relative z-30"
             :class="isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'"
             @mouseenter="isSidebarHovered = true"
             @mouseleave="isSidebarHovered = false">

            <!-- Primary Sidebar (Icons) -->
            <div class="w-15 bg-white/70 backdrop-blur-2xl border-r border-slate-200/60 flex flex-col items-center py-6 shrink-0 relative z-20">
                <!-- Toggle Menu Button -->
                <div class="mb-4 mt-2">
                    <button @click="togglePin"
                            class="w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-300 relative group cursor-pointer mx-auto"
                            :class="isSecondaryMenuPinned ? 'bg-gradient-to-br from-[#20a8e1]/10 to-transparent text-[#20a8e1] shadow-sm border border-[#20a8e1]/20' : 'text-slate-400 hover:bg-slate-100/80 hover:text-[#20a8e1] hover:scale-[1.05] border border-transparent'"
                            title="Menüyü Sabitle/Gizle">
                        <!-- Active Indicator Line -->
                        <div v-if="isSecondaryMenuPinned" class="absolute -left-3 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-[#20a8e1] rounded-r-full shadow-[2px_0_8px_rgba(32,168,225,0.4)]"></div>

                        <i class="pi pi-bars text-xl transition-transform duration-300 group-hover:scale-110"></i>
                    </button>
                </div>

                <!-- Menu Icons -->
                <div class="flex flex-col space-y-4 w-full px-3 mt-2">
                    <template v-for="item in menuData" :key="item.id">
                        <!-- Divider -->
                        <div v-if="item.type === 'divider'" class="w-6 h-px bg-slate-200/80 mx-auto rounded-full"></div>

                        <!-- Menu Button -->
                        <button
                            v-else
                            @click="setActiveMenu(item.id)"
                            class="w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-300 relative group cursor-pointer"
                            :class="activeMenuId === item.id ? 'bg-gradient-to-br from-[#20a8e1]/10 to-transparent text-[#20a8e1] shadow-sm border border-[#20a8e1]/20' : 'text-slate-400 hover:bg-slate-100/80 hover:text-[#20a8e1] hover:scale-[1.05]'"
                        >
                            <!-- Active Indicator Line -->
                            <div v-if="activeMenuId === item.id" class="absolute -left-3 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-[#20a8e1] rounded-r-full shadow-[2px_0_8px_rgba(32,168,225,0.4)]"></div>

                            <i :class="item.icon" class="text-xl transition-transform duration-300 group-hover:scale-110"></i>

                            <!-- Custom Tooltip -->
                            <div class="absolute left-full ml-4 px-3.5 py-1.5 bg-[#20a8e1] text-white text-[0.75rem] font-medium rounded-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 whitespace-nowrap z-[100] shadow-md shadow-[#20a8e1]/20 flex items-center">
                                <!-- Arrow -->
                                <div class="absolute -left-1 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-[#20a8e1] rotate-45 rounded-[2px]"></div>
                                <span class="relative z-10">{{ item.label }}</span>
                            </div>
                        </button>
                    </template>
                </div>
            </div>

            <!-- Secondary Sidebar (Submenus) -->
            <div class="bg-white/80 backdrop-blur-2xl border-slate-200/60 flex flex-col shrink-0 shadow-[10px_0_40px_rgba(0,0,0,0.03)] z-10 relative transition-all duration-300 ease-out overflow-hidden"
                 :class="isSecondaryMenuVisible ? 'w-64 opacity-100 border-r' : 'w-0 opacity-0 border-r-0'">
                <!-- Brand Logo -->
                <div class="flex items-center pt-6 pb-0 px-6">
                    <img src="/assets/images/mx-logo-50x50.png" alt="MX Dijital" class="w-12 h-12 object-contain mr-3">
                    <div class="flex flex-col">
                        <span class="text-[1.15rem] font-medium text-slate-800 leading-none tracking-tight">MX Dijital</span>
                        <span class="text-[0.65rem] text-slate-500 font-normal mt-1 tracking-wide">Yaratıcı Dijital Ajans</span>
                    </div>
                </div>

                <!-- Submenu Items -->
                <div class="flex-1 overflow-y-auto px-4 py-3 space-y-1.5">
                    <template v-for="child in activeMenu.children" :key="child.label || child.route">
                        <!-- Group Header -->
                        <div v-if="child.type === 'header'" class="pt-5 pb-2 px-4">
                            <h3 class="text-[0.75rem] font-bold text-slate-700 uppercase tracking-[0.1em]">{{ child.label }}</h3>
                        </div>

                        <!-- Menu Link -->
                        <Link
                            v-else
                            :href="child.route"
                            @click="isMobileMenuOpen = false"
                            class="flex items-center px-4 py-3.5 rounded-2xl transition-all duration-300 text-[0.9rem] font-medium group relative overflow-hidden cursor-pointer"
                            :class="isActiveRoute(child.route) ? 'bg-gradient-to-r from-[#20a8e1]/10 to-transparent text-[#20a8e1] shadow-[0_2px_10px_rgba(32,168,225,0.05)] border border-[#20a8e1]/20' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'"
                        >
                        <i :class="[child.icon, isActiveRoute(child.route) ? 'text-[#20a8e1]' : 'text-slate-400 group-hover:text-[#20a8e1]/80']" class="mr-3 text-[1.2rem] transition-colors duration-300"></i>
                        <span class="relative z-10">{{ child.label }}</span>
                        </Link>
                    </template>
                </div>
            </div>
        </div>

        <!-- Main Content -->
        <div class="flex flex-col h-full bg-slate-50/50 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] min-w-full md:min-w-0 md:flex-1 relative"
             :class="isMobileMenuOpen ? 'translate-x-[336px] md:translate-x-0' : 'translate-x-0'">

            <!-- Mobile Overlay (Click to close) -->
            <div v-if="isMobileMenuOpen" @click="isMobileMenuOpen = false" class="absolute inset-0 z-40 md:hidden bg-slate-900/10 backdrop-blur-sm transition-opacity cursor-pointer"></div>

            <!-- Topbar -->
            <header class="h-20 bg-white/70 backdrop-blur-2xl border-b border-slate-200/60 flex items-center px-4 md:px-10 shadow-[0_4px_30px_rgba(0,0,0,0.02)] shrink-0 justify-between relative z-20">
                <!-- Left: Hamburger & Search -->
                <div class="flex items-center space-x-4">
                    <button @click="toggleMobileMenu" class="md:hidden mr-2 w-11 h-11 flex items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 hover:bg-slate-50 text-slate-600 transition-all active:scale-95">
                        <i class="pi pi-bars text-xl"></i>
                    </button>
                    <!-- Search Input Box -->
                    <div @click="isSearchModalOpen = true" class="hidden sm:flex items-center px-5 py-2.5 bg-white border border-slate-200/80 rounded-full cursor-pointer hover:border-indigo-300 transition-colors text-slate-400 w-64 shadow-sm group">
                        <i class="pi pi-search mr-3 group-hover:text-indigo-500 transition-colors"></i>
                        <span class="text-sm font-medium">Arama (Ctrl + K)</span>
                    </div>
                </div>

                <!-- Right: Actions & Profile -->
                <div class="flex items-center space-x-2 md:space-x-4 relative">
                    <!-- Invisible overlay to close dropdowns -->
                    <div v-if="isProfileMenuOpen || isNotificationMenuOpen" @click="closeMenus" class="fixed inset-0 z-[40]"></div>

                    <!-- Fullscreen Toggle -->
                    <button @click="toggleFullScreen" class="relative z-[50] w-11 h-11 rounded-2xl bg-white shadow-sm border border-slate-100 hover:bg-slate-50 flex items-center justify-center transition-all duration-300 hover:text-indigo-500 hover:shadow-md hover:-translate-y-0.5 text-slate-500" title="Tam Ekran">
                        <i class="pi pi-expand text-lg"></i>
                    </button>

                    <!-- Notifications -->
                    <div class="relative z-[50]">
                        <button @click="toggleNotificationMenu" class="w-11 h-11 rounded-2xl bg-white shadow-sm border border-slate-100 hover:bg-slate-50 flex items-center justify-center transition-all duration-300 hover:text-indigo-500 hover:shadow-md hover:-translate-y-0.5 text-slate-500 relative" title="Bildirimler">
                            <i class="pi pi-bell text-lg"></i>
                            <span class="absolute top-2 right-2 w-4 h-4 bg-red-500 rounded-full border-2 border-white text-[10px] text-white flex items-center justify-center font-bold">3</span>
                        </button>

                        <!-- Notification Dropdown -->
                        <div v-if="isNotificationMenuOpen" class="absolute right-0 top-full mt-3 w-80 bg-white rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.08)] border border-slate-100 overflow-hidden transform transition-all animate-fade-in-down origin-top-right">
                            <div class="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                                <span class="font-bold text-slate-700">Bildirimler</span>
                                <span class="text-xs text-indigo-500 font-semibold cursor-pointer hover:underline">Tümünü Okundu İşaretle</span>
                            </div>
                            <div class="max-h-64 overflow-y-auto">
                                <div class="p-4 border-b border-slate-50 hover:bg-slate-50 cursor-pointer flex items-start space-x-3 transition-colors">
                                    <div class="w-8 h-8 rounded-full bg-blue-100 text-blue-500 flex items-center justify-center shrink-0 mt-0.5"><i class="pi pi-user text-sm"></i></div>
                                    <div>
                                        <p class="text-sm text-slate-700 font-medium leading-tight">Yeni bir kullanıcı kayıt oldu.</p>
                                        <p class="text-xs text-slate-400 mt-1">5 dakika önce</p>
                                    </div>
                                </div>
                                <div class="p-4 hover:bg-slate-50 cursor-pointer flex items-start space-x-3 transition-colors">
                                    <div class="w-8 h-8 rounded-full bg-emerald-100 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5"><i class="pi pi-check text-sm"></i></div>
                                    <div>
                                        <p class="text-sm text-slate-700 font-medium leading-tight">Sistem güncellemesi tamamlandı.</p>
                                        <p class="text-xs text-slate-400 mt-1">2 saat önce</p>
                                    </div>
                                </div>
                            </div>
                            <div class="p-3 text-center border-t border-slate-100 text-sm text-indigo-500 font-medium cursor-pointer hover:bg-slate-50 transition-colors">
                                Tüm Bildirimleri Gör
                            </div>
                        </div>
                    </div>

                    <!-- Profile -->
                    <div class="relative z-[50]">
                        <!-- Profile Trigger Button -->
                        <div @click="toggleProfileMenu" class="flex items-center space-x-3 cursor-pointer pl-1 pr-3 py-1 bg-white border-2 hover:border-slate-300 rounded-full shadow-sm hover:shadow-md transition-all duration-300 group" :class="isProfileMenuOpen ? 'border-slate-300' : 'border-slate-100'">
                            <div class="w-9 h-9 rounded-full overflow-hidden shrink-0 bg-slate-200">
                                <img src="https://ui-avatars.com/api/?name=Yücel+Yavuz&background=random&bold=true" alt="Yücel Yavuz" class="w-full h-full object-cover">
                            </div>
                            <div class="hidden lg:flex flex-col pr-1">
                                <span class="text-sm font-bold text-slate-700 leading-none group-hover:text-indigo-600 transition-colors mt-0.5">Yücel Yavuz</span>
                                <span class="text-[11px] text-slate-500 font-medium mt-1">Yazılım Mühendisi</span>
                            </div>
                            <i class="pi pi-angle-down text-slate-400 text-[10px] hidden lg:block group-hover:text-indigo-500 transition-all duration-300" :class="isProfileMenuOpen ? 'rotate-180' : ''"></i>
                        </div>

                        <!-- Profile Dropdown -->
                        <div v-if="isProfileMenuOpen" class="absolute right-0 top-full mt-3 w-64 bg-white rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.08)] border border-slate-100 overflow-hidden transform transition-all animate-fade-in-down origin-top-right">
                            <div class="p-5 flex items-center space-x-4 bg-slate-50/50">
                                <div class="w-12 h-12 rounded-full overflow-hidden border-2 border-white shadow-sm shrink-0 bg-slate-200">
                                    <img src="https://ui-avatars.com/api/?name=Yücel+Yavuz&background=6366f1&color=fff" alt="Yücel Yavuz" class="w-full h-full object-cover">
                                </div>
                                <div class="flex flex-col">
                                    <span class="text-base font-bold text-slate-800 leading-tight">Yücel Yavuz</span>
                                    <span class="text-xs text-slate-500 mt-0.5">yclywz@gmail.com</span>
                                </div>
                            </div>

                            <div class="border-t border-slate-100 py-2">
                                <Link href="#" class="flex items-center px-5 py-2.5 text-sm font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/50 transition-colors group/item">
                                    <i class="pi pi-user mr-3 text-slate-400 group-hover/item:text-indigo-500 transition-colors"></i> Profil
                                </Link>
                                <Link href="#" class="flex items-center px-5 py-2.5 text-sm font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/50 transition-colors group/item">
                                    <i class="pi pi-cog mr-3 text-slate-400 group-hover/item:text-indigo-500 transition-colors"></i> Ayarlar
                                </Link>
                                <Link href="#" class="flex items-center px-5 py-2.5 text-sm font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/50 transition-colors group/item">
                                    <i class="pi pi-question-circle mr-3 text-slate-400 group-hover/item:text-indigo-500 transition-colors"></i> Yardım
                                </Link>
                            </div>

                            <div class="border-t border-slate-100 py-2">
                                <Link href="#" class="flex items-center px-5 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors group/item">
                                    <i class="pi pi-sign-out mr-3 text-red-400 group-hover/item:text-red-500 transition-colors"></i> Çıkış Yap
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <!-- Page Content -->
            <main class="flex-1 overflow-auto p-5 relative z-10">
                <slot />
            </main>
        </div>

        <!-- Search Modal -->
        <div v-if="isSearchModalOpen" class="fixed inset-0 z-[100] flex items-start justify-center pt-20 sm:pt-32 px-4">
            <!-- Backdrop -->
            <div @click="isSearchModalOpen = false" class="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"></div>

            <!-- Modal Content -->
            <div class="bg-white/90 backdrop-blur-2xl rounded-3xl shadow-2xl w-full max-w-2xl relative z-10 overflow-hidden flex flex-col border border-white/50 transform transition-all animate-fade-in-down">
                <div class="p-5 border-b border-slate-100 flex items-center">
                    <i class="pi pi-search text-indigo-500 text-xl mr-4"></i>
                    <input type="text" class="flex-1 bg-transparent border-none outline-none text-xl text-slate-800 placeholder-slate-400 focus:ring-0" placeholder="Uygulamalarda, sayfalarda arayın..." autofocus>
                    <div class="flex items-center space-x-2">
                        <span class="hidden sm:inline-block px-2 py-1 bg-slate-100 rounded text-xs text-slate-400 font-semibold border border-slate-200">ESC</span>
                        <button @click="isSearchModalOpen = false" class="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
                            <i class="pi pi-times"></i>
                        </button>
                    </div>
                </div>
                <div class="p-6 max-h-[60vh] overflow-y-auto">
                    <div class="text-center py-12">
                        <div class="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100 shadow-sm">
                            <i class="pi pi-search text-slate-300 text-2xl"></i>
                        </div>
                        <p class="text-slate-500 font-medium">Son aramalarınız burada görünecek...</p>
                        <p class="text-sm text-slate-400 mt-1">Örn: istatistikler, ayarlar, kullanıcılar</p>
                    </div>
                </div>
            </div>
        </div>

        <!-- Screen Size Helper -->
        <div class="screen-size-helper">
            <span class="breakpoint-label">
                <span class="block sm:hidden">XS</span>
                <span class="hidden sm:block md:hidden">SM</span>
                <span class="hidden md:block lg:hidden">MD</span>
                <span class="hidden lg:block xl:hidden">LG</span>
                <span class="hidden xl:block 2xl:hidden">XL</span>
                <span class="hidden 2xl:block">XXL</span>
            </span>
            <span class="px-width">{{ windowWidth }}px</span>
        </div>

    </div>
</template>

<style scoped>
.animate-fade-in-down {
    animation: fadeInDown 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes fadeInDown {
    from {
        opacity: 0;
        transform: translateY(-20px) scale(0.95);
    }
    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}
</style>
