<script setup>
    import { ref, computed, defineAsyncComponent, onMounted, onUnmounted, watch, provide } from 'vue';
    import { router } from '@inertiajs/vue3';
    import { Link, usePage } from '@inertiajs/vue3';
    import axios from 'axios';
    import Toast from 'primevue/toast';
    import { useToast } from 'primevue/usetoast';
    import menuData from '../data/menu.json';

    const devNotesOpenCount = ref(0);
    const handleDevNotesCounts = (nextCounts) => {
        devNotesOpenCount.value = Number(nextCounts?.open || 0);
    };
    const handleDevNotesCountsEvent = (event) => {
        if (event?.detail) handleDevNotesCounts(event.detail);
    };
    const openDevNotesPage = () => {
        isGlobalSearchModalOpen.value = false;
        isMenuSearchModalOpen.value = false;
        isMobileMenuOpen.value = false;
        router.visit('/dev-notes/manage');
    };
    const loadDevNotesCount = async () => {
        try {
            const { data } = await axios.get('/dev-notes');
            if (data?.counts) handleDevNotesCounts(data.counts);
        } catch {
            // Sessiz geç
        }
    };

    import { io } from 'socket.io-client';
    let socket;
    let removeNavigateListener;
    let removeFinishListener;
    let removeErrorListener;
    let removeCancelListener;
    let onPageShowHandler;
    let onPageHideHandler;
    const adminSocket = ref(null);
    provide('adminSocket', adminSocket);

    const page = usePage();
    const constants = page.props;
    const toast = useToast();
    function canSeeMenuItem(menuId, item) {
        if (!item?.route) return false;
        const catalogItem = (constants.auth?.catalog || []).find(entry =>
            entry.menu_id === menuId &&
            entry.route === item.route &&
            entry.label === item.label
        );

        return Boolean(catalogItem && constants.auth?.permissions?.[catalogItem.key]?.list === true);
    }

    function filterHiddenMenuItems(items, menuId) {
        const visible = [];
        let pendingHeaders = [];

        for (const item of items || []) {
            if (item.hidden === true || item.disabled === true || item.status === false) continue;
            if (item.type === 'header') {
                pendingHeaders.push(item);
                continue;
            }
            if (item.type === 'divider') continue;

            let nextItem = item;
            if (item.children?.length) {
                const children = filterHiddenMenuItems(item.children, menuId);
                if (!children.some(child => child.type !== 'header' && child.type !== 'divider')) continue;
                nextItem = {...item, children};
            } else if (item.route && !canSeeMenuItem(menuId, item)) {
                continue;
            } else if (!item.route) {
                continue;
            }

            visible.push(...pendingHeaders, nextItem);
            pendingHeaders = [];
        }

        return visible;
    }

    const visibleMenuData = computed(() => {
        const visible = [];
        let pendingDivider = null;

        for (const menu of menuData) {
            if (menu.type === 'divider') {
                pendingDivider = menu;
                continue;
            }
            if (menu.hidden === true || menu.disabled === true || menu.status === false) continue;

            const children = filterHiddenMenuItems(menu.children, menu.id);
            if (!children.some(child => child.type !== 'header' && child.type !== 'divider')) continue;

            if (pendingDivider && visible.length) visible.push(pendingDivider);
            visible.push({...menu, children});
            pendingDivider = null;
        }

        return visible;
    });

    function resolveRoute(route) {
        if (!route) return '';
        const panel = constants.panel;
        if (!panel) return route;
        const cleanPanel = panel.replace(/^\/+|\/+$/g, '');
        if (route === '/') return '/' + cleanPanel;
        const cleanRoute = route.startsWith('/') ? route : '/' + route;
        return '/' + cleanPanel + cleanRoute;
    }

    function getMenuIdFromUrl(url) {
        if (!url) return menuData[0]?.id || null;

        const baseUrl = url.split('?')[0];
        const panel = constants.panel ? constants.panel.replace(/^\/+|\/+$/g, '') : null;

        let bestMatchId = null;
        let bestMatchLength = -1;

        for (const menu of visibleMenuData.value) {
            if (!menu.children) continue;
            for (const child of menu.children) {
                if (child.route) {
                    const resolved = resolveRoute(child.route);
                    const isPanelRoot = resolved === '/' || resolved === '/' + panel;
                    // Exact match veya alt sayfa ID'si (örn: /shop/product/123)
                    const matches = isPanelRoot
                        ? baseUrl === resolved
                        : baseUrl === resolved || isChildPath(baseUrl, resolved);

                    if (matches && resolved.length > bestMatchLength) {
                        bestMatchLength = resolved.length;
                        bestMatchId = menu.id;
                    }
                }
                // 3. Seviye alt menüleri kontrol et
                if (child.children && child.children.length > 0) {
                    for (const subChild of child.children) {
                        if (!subChild.route) continue;
                        const resolved = resolveRoute(subChild.route);
                        const isPanelRoot = resolved === '/' || resolved === '/' + panel;
                        const matches = isPanelRoot
                            ? baseUrl === resolved
                            : baseUrl === resolved || isChildPath(baseUrl, resolved);

                        if (matches && resolved.length > bestMatchLength) {
                            bestMatchLength = resolved.length;
                            bestMatchId = menu.id;
                        }
                    }
                }
            }
        }
        const supportDetailBase = resolveRoute('/support/detail');
        if (baseUrl.startsWith(supportDetailBase + '/') && visibleMenuData.value.some(m => m.id === 'support')) {
            return 'support';
        }
        return bestMatchId || menuData[0]?.id || null;
    }

    // URL'in bir route'un alt sayfası olup olmadığını kontrol eder
    // /shop/product/123 → /shop/product için true (ID alt sayfası)
    // /website/news/category → /website/news için false (sibling route)
    function isChildPath(url, resolvedRoute) {
        const prefix = resolvedRoute + '/';
        if (!url.startsWith(prefix)) return false;
        const remainder = url.slice(prefix.length);
        if (!remainder) return false;
        // Sadece rakamdan oluşan ID'ler veya edit/delete/toggle gibi alt işlemler child sayılır
        // /123, /123/edit, /123/delete gibi
        const segments = remainder.split('/');
        const firstSegment = segments[0];
        // Eğer ilk segment sadece rakam ise, bu bir ID alt sayfası
        if (/^\d+$/.test(firstSegment)) return true;
        // Eğer ilk segment edit, delete, toggle, store, update gibi alt işlem ise
        const childActions = ['edit', 'delete', 'toggle', 'store', 'update', 'editor', 'detail', 'add', 'create', 'download', 'download-image', 'download-all', 'download-selected', 'download-status', 'set-cover', 'process', 'queue'];
        if (childActions.includes(firstSegment)) {
            // ID'siz işlemler (/add, /create) veya /edit/5 gibi ID'li alt sayfalar child sayılır
            if (!segments[1] || /^\d+$/.test(segments[1])) return true;
        }
        return false;
    }

    function isActiveRoute(route) {
        const url = page.url.split('?')[0];
        const resolved = resolveRoute(route);
        const panel = constants.panel ? constants.panel.replace(/^\/+|\/+$/g, '') : null;
        // Root ve panel-root icin sadece exact match
        if (resolved === '/' || resolved === '/' + panel) {
            return url === resolved;
        }
        const supportDetailBase = resolveRoute('/support/detail');
        if (url.startsWith(supportDetailBase + '/')) {
            const ticketStatus = page.props.ticket?.status;
            if (ticketStatus && route === `/support/${ticketStatus}`) {
                return true;
            }
        }
        // Exact match veya alt sayfa ID'si (örn: /shop/product/123)
        return url === resolved || isChildPath(url, resolved);
    }

    const currentRouteMenuId = computed(() => getMenuIdFromUrl(page.url));
    const currentRouteMenu = computed(() => visibleMenuData.value.find(m => m.id === currentRouteMenuId.value));

    const activeMenuId = ref(getMenuIdFromUrl(page.url));
    const isPageLoading = ref(false);
    const isMobileMenuOpen = ref(false);
    const isGlobalSearchModalOpen = ref(false);
    const isMenuSearchModalOpen = ref(false);
    const isProfileMenuOpen = ref(false);
    const isNotificationMenuOpen = ref(false);
    const onlineUsers = ref([]);
    const onlineUsersTotal = ref(0);

    // ==========================================
    // 1. Sık Kullanılanlar / Favoriler
    // ==========================================
    const favorites = ref(
        typeof window !== 'undefined'
            ? JSON.parse(localStorage.getItem('admin_favorites') || '[]')
            : []
    );

    const toggleFavorite = (item, event) => {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const route = item.route;
        const index = favorites.value.findIndex(f => f.route === route);
        if (index > -1) {
            favorites.value.splice(index, 1);
        } else {
            const matched = searchableMenuItems.value.find(s => s.route === route);
                favorites.value.push({
                    label: item.label,
                    route: item.route,
                    icon: item.icon,
                    permissionKey: matched?.permissionKey || item.permissionKey,
                    group: matched?.group || activeMenu.value?.label || 'Genel',
                groupIcon: matched?.groupIcon || activeMenu.value?.icon || 'pi pi-folder',
                parentLabel: activeMenu.value?.label || ''
            });
        }
        if (typeof window !== 'undefined') {
            localStorage.setItem('admin_favorites', JSON.stringify(favorites.value));
        }
    };

    const isFavorite = (route) => {
        return favorites.value.some(f => f.route === route);
    };

    // Gruplanmış Favoriler (Kategori / Modül bazında)
    const groupedFavorites = computed(() => {
        const list = filteredSubmenuItems.value;
        const groups = {};

        list.forEach(fav => {
            const matched = searchableMenuItems.value.find(s => s.route === fav.route);
            const groupName = fav.group || matched?.group || fav.parentLabel || 'Genel';
            const groupIcon = fav.groupIcon || matched?.groupIcon || 'pi pi-folder';

            if (!groups[groupName]) {
                groups[groupName] = {
                    name: groupName,
                    icon: groupIcon,
                    items: []
                };
            }
            groups[groupName].items.push(fav);
        });

        return Object.values(groups);
    });

    // Favori Kategori Grupları Açılır / Kapanır (Accordion) Durumu
    const collapsedFavGroups = ref(
        typeof window !== 'undefined'
            ? JSON.parse(localStorage.getItem('admin_fav_collapsed_groups') || '{}')
            : {}
    );

    const isFavGroupExpanded = (groupName) => {
        return !collapsedFavGroups.value[groupName];
    };

    const toggleFavGroup = (groupName) => {
        collapsedFavGroups.value[groupName] = !collapsedFavGroups.value[groupName];
        if (typeof window !== 'undefined') {
            localStorage.setItem('admin_fav_collapsed_groups', JSON.stringify(collapsedFavGroups.value));
        }
    };

    const toggleAllFavGroups = () => {
        const allExpanded = groupedFavorites.value.every(g => isFavGroupExpanded(g.name));
        const newState = {};
        groupedFavorites.value.forEach(g => {
            newState[g.name] = allExpanded ? true : false;
        });
        collapsedFavGroups.value = newState;
        if (typeof window !== 'undefined') {
            localStorage.setItem('admin_fav_collapsed_groups', JSON.stringify(collapsedFavGroups.value));
        }
    };

    // ==========================================
    // 2. Akordiyon (3. Seviye Alt Menü)
    // ==========================================
    const expandedSubMenus = ref({});

    const toggleSubMenu = (key) => {
        expandedSubMenus.value[key] = !isSubMenuExpanded(key);
    };

    const isSubMenuExpanded = (key, child = null) => {
        if (expandedSubMenus.value[key] !== undefined) {
            return expandedSubMenus.value[key];
        }
        if (child?.children) {
            return child.children.some(sub => isActiveRoute(sub.route));
        }
        return false;
    };

    const isParentActive = (child) => {
        if (child.route && isActiveRoute(child.route)) return true;
        if (child.children && child.children.some(sub => isActiveRoute(sub.route))) return true;
        return false;
    };

    // ==========================================
    // 3. Global Veri Arama (Ctrl + K - Ürün, Üretici, Sipariş, Müşteri)
    // ==========================================
    const globalSearchQuery = ref('');
    const globalSearchCategory = ref('all');
    const selectedGlobalIndex = ref(0);
    const globalSearchInputRef = ref(null);

    const globalSearchCategories = [
        { id: 'all', label: 'Tümü', icon: 'pi pi-th-large' },
        { id: 'products', label: 'Ürünler', icon: 'pi pi-box' },
        { id: 'orders', label: 'Siparişler', icon: 'pi pi-shopping-cart' },
        { id: 'customers', label: 'Müşteriler', icon: 'pi pi-users' },
        { id: 'manufacturers', label: 'Üreticiler', icon: 'pi pi-building' },
    ];

    const sampleGlobalData = [
        { id: 1, type: 'products', typeLabel: 'Ürün', title: 'iPhone 15 Pro Max 256GB Naturel Titanyum', subtitle: 'Stok: 42 Adet • Kategori: Akıllı Telefon • Fiyat: 64.999 ₺', code: 'PRD-IP15PM-256', icon: 'pi pi-box', badge: 'Stokta', badgeColor: 'bg-emerald-100 text-emerald-700', route: '/' },
        { id: 2, type: 'products', typeLabel: 'Ürün', title: 'Samsung Galaxy S24 Ultra 512GB Titanyum Gri', subtitle: 'Stok: 18 Adet • Kategori: Akıllı Telefon • Fiyat: 58.499 ₺', code: 'PRD-S24U-512', icon: 'pi pi-box', badge: 'Stokta', badgeColor: 'bg-emerald-100 text-emerald-700', route: '/' },
        { id: 3, type: 'products', typeLabel: 'Ürün', title: 'MacBook Air M3 16GB 512GB Gece Yarısı', subtitle: 'Stok: 9 Adet • Kategori: Bilgisayar & Laptop • Fiyat: 49.999 ₺', code: 'PRD-MBA-M3', icon: 'pi pi-box', badge: 'Kritik Stok', badgeColor: 'bg-amber-100 text-amber-700', route: '/' },
        { id: 4, type: 'orders', typeLabel: 'Sipariş', title: 'Sipariş #SP-98421', subtitle: 'Müşteri: Ahmet Yılmaz • Tutar: 12.450 ₺ • 2 Ürün • Kredi Kartı', code: 'SP-98421', icon: 'pi pi-shopping-bag', badge: 'Hazırlanıyor', badgeColor: 'bg-amber-100 text-amber-700', route: '/' },
        { id: 5, type: 'orders', typeLabel: 'Sipariş', title: 'Sipariş #SP-98420', subtitle: 'Müşteri: Zeynep Kaya • Tutar: 3.200 ₺ • 1 Ürün • Havale / EFT', code: 'SP-98420', icon: 'pi pi-shopping-bag', badge: 'Kargoda', badgeColor: 'bg-blue-100 text-blue-700', route: '/' },
        { id: 6, type: 'orders', typeLabel: 'Sipariş', title: 'Sipariş #SP-98419', subtitle: 'Müşteri: Mehmet Demir • Tutar: 45.800 ₺ • 4 Ürün • Tamamlandı', code: 'SP-98419', icon: 'pi pi-shopping-bag', badge: 'Teslim Edildi', badgeColor: 'bg-emerald-100 text-emerald-700', route: '/' },
        { id: 7, type: 'customers', typeLabel: 'Müşteri', title: 'Ahmet Yılmaz', subtitle: 'ahmet.yilmaz@gmail.com • +90 (532) 111 22 33 • 8 Sipariş • İstanbul', code: 'CUST-0042', icon: 'pi pi-user', badge: 'Kurumsal', badgeColor: 'bg-sky-100 text-sky-700', route: '/' },
        { id: 8, type: 'customers', typeLabel: 'Müşteri', title: 'Zeynep Kaya', subtitle: 'zeynep.kaya@hotmail.com • +90 (544) 222 33 44 • 3 Sipariş • Ankara', code: 'CUST-0089', icon: 'pi pi-user', badge: 'Bireysel', badgeColor: 'bg-purple-100 text-purple-700', route: '/' },
        { id: 9, type: 'manufacturers', typeLabel: 'Üretici', title: 'Apple Türkiye A.Ş.', subtitle: 'Tedarikçi Kodu: TED-APL-01 • 120 Aktif Ürün • İstanbul / Kadıköy', code: 'TED-APL-01', icon: 'pi pi-building', badge: 'Ana Tedarikçi', badgeColor: 'bg-indigo-100 text-indigo-700', route: '/' },
        { id: 10, type: 'manufacturers', typeLabel: 'Üretici', title: 'Samsung Elektronik Tic. Ltd. Şti.', subtitle: 'Tedarikçi Kodu: TED-SAM-02 • 85 Aktif Ürün • İstanbul / Ümraniye', code: 'TED-SAM-02', icon: 'pi pi-building', badge: 'Onaylı Tedarikçi', badgeColor: 'bg-indigo-100 text-indigo-700', route: '/' },
    ];

    const filteredGlobalResults = computed(() => {
        const q = globalSearchQuery.value.toLowerCase().trim();
        return sampleGlobalData.filter(item => {
            const matchesCategory = globalSearchCategory.value === 'all' || item.type === globalSearchCategory.value;
            if (!matchesCategory) return false;
            if (!q) return true;
            return item.title.toLowerCase().includes(q) ||
                   item.subtitle.toLowerCase().includes(q) ||
                   (item.code && item.code.toLowerCase().includes(q));
        });
    });

    const navigateToGlobalResult = (item) => {
        if (!item) return;
        isGlobalSearchModalOpen.value = false;
        globalSearchQuery.value = '';
        if (item.route) {
            router.visit(resolveRoute(item.route));
        }
    };

    const handleGlobalSearchKeydown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            selectedGlobalIndex.value = (selectedGlobalIndex.value + 1) % (filteredGlobalResults.value.length || 1);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            selectedGlobalIndex.value = (selectedGlobalIndex.value - 1 + filteredGlobalResults.value.length) % (filteredGlobalResults.value.length || 1);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (filteredGlobalResults.value[selectedGlobalIndex.value]) {
                navigateToGlobalResult(filteredGlobalResults.value[selectedGlobalIndex.value]);
            }
        }
    };

    watch(globalSearchQuery, () => {
        selectedGlobalIndex.value = 0;
    });

    watch(globalSearchCategory, () => {
        selectedGlobalIndex.value = 0;
    });

    watch(isGlobalSearchModalOpen, (val) => {
        if (val) {
            selectedGlobalIndex.value = 0;
            globalSearchQuery.value = '';
            setTimeout(() => {
                globalSearchInputRef.value?.focus();
            }, 60);
        }
    });

    // ==========================================
    // 4. Menü ve Modül Hızlı Arama (Ctrl + M)
    // ==========================================
    const menuSearchQuery = ref('');
    const selectedMenuSearchIndex = ref(0);
    const menuSearchInputRef = ref(null);

    const searchableMenuItems = computed(() => {
        const list = [];
        for (const menu of visibleMenuData.value) {
            if (!menu.children) continue;
            let currentHeader = '';
            for (const child of menu.children) {
                if (child.type === 'header') {
                    currentHeader = child.label;
                    continue;
                }

                // Alt başlık varsa (örn: "Mobix Data › Sponsor") grubu özelleştir
                let groupName = menu.label;
                if (currentHeader && currentHeader.toLowerCase() !== menu.label.toLowerCase()) {
                    groupName = `${menu.label} › ${currentHeader}`;
                }

                if (child.route) {
                    list.push({
                        title: child.label,
                        section: groupName,
                        group: groupName,
                        groupIcon: menu.icon,
                        icon: child.icon || menu.icon,
                        route: child.route,
                        menuId: menu.id
                    });
                }
                if (child.children) {
                    for (const sub of child.children) {
                        if (sub.route) {
                            const subGroup = `${groupName} › ${child.label}`;
                            list.push({
                                title: sub.label,
                                section: subGroup,
                                group: subGroup,
                                groupIcon: menu.icon,
                                icon: sub.icon || child.icon || menu.icon,
                                route: sub.route,
                                menuId: menu.id
                            });
                        }
                    }
                }
            }
        }
        return list;
    });

    const menuSearchResults = computed(() => {
        const q = menuSearchQuery.value.toLowerCase().trim();
        if (!q) {
            return searchableMenuItems.value.slice(0, 12);
        }
        return searchableMenuItems.value.filter(item => {
            return item.title.toLowerCase().includes(q) || item.section.toLowerCase().includes(q) || (item.group && item.group.toLowerCase().includes(q));
        });
    });

    const groupedMenuSearchResults = computed(() => {
        const groups = {};
        const results = menuSearchResults.value;

        results.forEach((item, globalIndex) => {
            const groupKey = item.group || item.section || 'Diğer';
            if (!groups[groupKey]) {
                groups[groupKey] = {
                    name: groupKey,
                    icon: item.groupIcon || 'pi pi-folder',
                    items: []
                };
            }
            groups[groupKey].items.push({
                ...item,
                globalIndex
            });
        });

        return Object.values(groups);
    });

    const navigateToMenuSearchResult = (item) => {
        if (!item || !item.route) return;
        isMenuSearchModalOpen.value = false;
        menuSearchQuery.value = '';
        router.visit(resolveRoute(item.route));
    };

    const handleMenuSearchKeydown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            selectedMenuSearchIndex.value = (selectedMenuSearchIndex.value + 1) % (menuSearchResults.value.length || 1);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            selectedMenuSearchIndex.value = (selectedMenuSearchIndex.value - 1 + menuSearchResults.value.length) % (menuSearchResults.value.length || 1);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (menuSearchResults.value[selectedMenuSearchIndex.value]) {
                navigateToMenuSearchResult(menuSearchResults.value[selectedMenuSearchIndex.value]);
            }
        }
    };

    watch(menuSearchQuery, () => {
        selectedMenuSearchIndex.value = 0;
    });

    watch(isMenuSearchModalOpen, (val) => {
        if (val) {
            selectedMenuSearchIndex.value = 0;
            menuSearchQuery.value = '';
            setTimeout(() => {
                menuSearchInputRef.value?.focus();
            }, 60);
        }
    });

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

    const handleMouseLeave = () => {
        isSidebarHovered.value = false;
        if (!isSecondaryMenuPinned.value) {
            activeMenuId.value = currentRouteMenuId.value;
        }
    };

    const activeMenu = computed(() => {
        if (activeMenuId.value === 'favorites') {
            return {
                id: 'favorites',
                label: 'Favorilerim',
                icon: 'pi pi-star-fill text-amber-400',
                children: []
            };
        }
        return visibleMenuData.value.find(m => m.id === activeMenuId.value) || null;
    });

    // İkincil menü listesi
    const filteredSubmenuItems = computed(() => {
        if (activeMenuId.value === 'favorites') {
            return favorites.value.filter(favorite =>
                searchableMenuItems.value.some(item => item.route === favorite.route)
            );
        }
        return activeMenu.value?.children || [];
    });

    const setActiveMenu = (id) => {
        activeMenuId.value = id;
    };

    const isCurrentRouteMenu = (menuId) => {
        return currentRouteMenuId.value === menuId;
    };

    const isOpenedMenu = (menuId) => {
        return activeMenuId.value === menuId;
    };

    const getMenuButtonClass = (itemId) => {
        const isCurrent = isCurrentRouteMenu(itemId);
        const isOpen = isOpenedMenu(itemId);

        if (isCurrent && isOpen) {
            return 'bg-gradient-to-br from-[#20a8e1]/15 to-[#20a8e1]/5 text-[#20a8e1] shadow-sm border border-[#20a8e1]/30';
        }
        if (isCurrent && !isOpen) {
            return 'bg-[#20a8e1]/10 text-[#20a8e1] border border-dashed border-[#20a8e1]/50 shadow-xs hover:bg-[#20a8e1]/20';
        }
        if (!isCurrent && isOpen) {
            return 'bg-slate-100/90 text-slate-800 font-semibold border border-slate-200/90 shadow-xs hover:text-[#20a8e1]';
        }
        return 'text-slate-400 hover:bg-slate-100/80 hover:text-[#20a8e1] hover:scale-[1.05] border border-transparent';
    };

    const getTooltipLabel = (item) => {
        const isCurrent = isCurrentRouteMenu(item.id);
        const isOpen = isOpenedMenu(item.id);
        if (isCurrent && !isOpen) {
            return `${item.label} (Aktif Sayfa)`;
        }
        if (!isCurrent && isOpen) {
            return `${item.label} (Açık Menü)`;
        }
        return item.label;
    };

    // Watch — sadece menü aktifliğini güncelle (preloader buradan gizlenmez)
    watch(page, (newPage, oldPage) => {
        if (oldPage && newPage.url !== oldPage.url) {
            activeMenuId.value = getMenuIdFromUrl(newPage.url);
        }
    }, { deep: true });

    // Preloader zaman aşımı koruması — 10 saniyede olsa kapanır (asla sonsuz açık kalmaz)
    watch(isPageLoading, (loading) => {
        if (loading) {
            setTimeout(() => {
                if (isPageLoading.value) {
                    isPageLoading.value = false;
                    console.warn('⚠️ Preloader force-hidden after 10s timeout');
                }
            }, 10000);
        }
    }, { immediate: true });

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

    const mainContentRef = ref(null);
    const mainWidth = ref(0);
    let mainResizeObserver;

    const updateMainWidth = () => {
        const width = mainContentRef.value?.getBoundingClientRect().width;
        if (width) mainWidth.value = Math.round(width);
    };

    const mainBreakpoint = computed(() => {
        if (mainWidth.value >= 2560) return '4XL';
        if (mainWidth.value >= 1920) return '3XL';
        if (mainWidth.value >= 1536) return 'XXL';
        if (mainWidth.value >= 1280) return 'XL';
        if (mainWidth.value >= 1024) return 'LG';
        if (mainWidth.value >= 768) return 'MD';
        if (mainWidth.value >= 640) return 'SM';
        return 'XS';
    });

    const emitUserOnline = () => {
        if (!socket?.connected) {
            return;
        }

        socket.emit('userOnline', {
            siteId: constants.domain,
            userId: constants.auth.id,
            name: constants.auth.name,
            type: 'Seller',
            source: 'frontend',
            currentPage: window.location.pathname
        });


        socket.emit('getOnlineUsers', {
            siteId: constants.domain,
            type: 'Seller'
        });
    };

    onMounted(() => {
        updateMainWidth();
        if (typeof ResizeObserver !== 'undefined' && mainContentRef.value) {
            mainResizeObserver = new ResizeObserver(updateMainWidth);
            mainResizeObserver.observe(mainContentRef.value);
        } else {
            window.addEventListener('resize', updateMainWidth);
        }

        const socketConfig = constants.socket || {};
        if (socketConfig.url && socketConfig.token) {
        socket = io(socketConfig.url, {
            transports: ["websocket", "polling"],
            auth: { siteId: constants.domain, token: socketConfig.token }
        });

        socket.on('connect', async () => {
            adminSocket.value = socket;
            await emitUserOnline();
            // Online kullanıcı güncellemelerine abone ol: diğer browserlarda
            // userOnline / updatePage / disconnect gerçekleştiğinde
            // onlineUsersList otomatik bu istemciye iletilsin.
            socket.emit('subscribeOnlineUsers', {
                siteId: constants.domain,
                type: 'Seller'
            });
            // Global mağaza odası: biten eklemeler herkese toast olarak gelsin
            socket.emit('joinRoom', {siteId: constants.domain, room: 'store'});
        });

        socket.on('store_activity', (msg) => {
            const d = msg?.data || msg || {};
            if (d.type === 'producer_completed') {
                toast.add({
                    severity: 'success',
                    summary: 'Yeni ürünler eklendi',
                    detail: `${d.prodecer_name || 'Bir üretici'}: ${d.added || 0} ürün (${d.user_name || ''})`,
                    life: 5000
                });
            }
        });

        socket.on('onlineUsersList', (data) => {
            onlineUsers.value = data?.users || [];
            onlineUsersTotal.value = data?.total || 0;
            console.log('Online:', data.total);
            console.log('Kullanıcılar:', data.users);
        });

        socket.on('userCameOnline', (userData) => {
            const existing = onlineUsers.value.find(u => u.socketId === userData.socketId);
            if (existing) {
                Object.assign(existing, userData);
            } else {
                onlineUsers.value = [...onlineUsers.value, userData];
            }
            onlineUsersTotal.value = onlineUsers.value.length;
            toast.add({
                severity: 'info',
                summary: 'Kullanıcı online oldu',
                detail: `${userData.name || 'Kullanıcı'} (${userData.type || 'User'})`,
                life: 4000
            });
        });

        socket.on('userChangedPage', (data) => {
            const user = onlineUsers.value.find(u => u.socketId === data.socketId);
            if (user) {
                user.currentPage = data.currentPage;
            }
        });

        socket.on('userWentOffline', (data) => {
            const index = onlineUsers.value.findIndex(u => u.socketId === data.socketId);
            if (index > -1) {
                onlineUsers.value = onlineUsers.value.filter(u => u.socketId !== data.socketId);
            }
            onlineUsersTotal.value = onlineUsers.value.length;
        });

        socket.on('connect_error', (err) => {
            console.error('❌ Bağlantı hatası:', err.message);
        });

        socket.on('disconnect', (reason) => {
            console.warn('⚠️ Bağlantı koptu:', reason);
            adminSocket.value = null;
        });
        }

        // Sayfa geçişi başladığında preloader'ı göster (Inertia standart 'start' eventi)
        removeNavigateListener = router.on('start', () => {
            isPageLoading.value = true;
            if (socket?.connected) {
                socket.emit('updatePage', {
                    siteId: constants.domain,
                    currentPage: window.location.pathname
                });
            }
        });

        // Hata / iptal / başarılı durumlarda preloader'ı kapat
        removeFinishListener = router.on('finish', () => {
            isPageLoading.value = false;
        });
        removeErrorListener = router.on('error', () => {
            isPageLoading.value = false;
        });
        removeCancelListener = router.on('cancel', () => {
            isPageLoading.value = false;
        });

        // bfcache: sayfa geri/ileri tuşu ile bfcache'dan geri yüklendiğinde yeniden bağlan
        onPageShowHandler = (event) => {
            if (event.persisted) {
                if (!socket?.connected || socket.disconnected) {
                    socket?.connect();
                }
                socket?.emit('userOnline', {
                    siteId: constants.domain,
                    userId: constants.auth.id,
                    name: constants.auth.name,
                    type: 'Seller',
                    source: 'frontend',
                    currentPage: window.location.pathname
                });
            }
        };

        // bfcache: sayfa bfcache'e alınmadan önce bağlantıyı kapat
        onPageHideHandler = (event) => {
            if (event.persisted) {
                socket?.disconnect();
            }
        };

        window.addEventListener('pageshow', onPageShowHandler);
        window.addEventListener('pagehide', onPageHideHandler);


    });

    onUnmounted(() => {
        mainResizeObserver?.disconnect();
        window.removeEventListener('resize', updateMainWidth);
        if (removeNavigateListener) {
            removeNavigateListener();
        }
        if (removeFinishListener) {
            removeFinishListener();
        }
        if (removeErrorListener) {
            removeErrorListener();
        }
        if (removeCancelListener) {
            removeCancelListener();
        }
        window.removeEventListener('pageshow', onPageShowHandler);
        window.removeEventListener('pagehide', onPageHideHandler);
        socket?.disconnect();
    });

    const profileDropdownRef = ref(null);
    const notificationDropdownRef = ref(null);

    const closeMenus = () => {
        isProfileMenuOpen.value = false;
        isNotificationMenuOpen.value = false;
    };

    const logout = () => {
        closeMenus();
        router.post('/logout');
    };

    const userInitials = computed(() => {
        const name = constants.auth?.name || 'Mobix';
        return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toLocaleUpperCase('tr-TR');
    });

    const handleClickOutside = (e) => {
        if (isProfileMenuOpen.value && profileDropdownRef.value && !profileDropdownRef.value.contains(e.target)) {
            isProfileMenuOpen.value = false;
        }
        if (isNotificationMenuOpen.value && notificationDropdownRef.value && !notificationDropdownRef.value.contains(e.target)) {
            isNotificationMenuOpen.value = false;
        }
    };

    const handleKeyDown = (e) => {
        // Ctrl + K -> Global Veri Arama (Ürün, Üretici, Sipariş, Müşteri)
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            isGlobalSearchModalOpen.value = true;
            isMenuSearchModalOpen.value = false;
        }
        // Ctrl + M -> Menü ve Modül Arama
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'm') {
            e.preventDefault();
            isMenuSearchModalOpen.value = true;
            isGlobalSearchModalOpen.value = false;
        }
        // Ctrl + J -> Merkezi Geliştirme Notları
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
            e.preventDefault();
            openDevNotesPage();
        }
        if (e.key === 'Escape') {
            if (isGlobalSearchModalOpen.value) isGlobalSearchModalOpen.value = false;
            if (isMenuSearchModalOpen.value) isMenuSearchModalOpen.value = false;
            if (isProfileMenuOpen.value) isProfileMenuOpen.value = false;
            if (isNotificationMenuOpen.value) isNotificationMenuOpen.value = false;
        }
    };

    onMounted(() => {
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('click', handleClickOutside);
        window.addEventListener('mobix:dev-notes-counts', handleDevNotesCountsEvent);
        loadDevNotesCount();
    });

    onUnmounted(() => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('click', handleClickOutside);
        window.removeEventListener('mobix:dev-notes-counts', handleDevNotesCountsEvent);
    });
</script>

<template>
    <div class="relative flex h-screen w-full font-sans bg-slate-50/80 text-slate-800 overflow-x-hidden selection:bg-indigo-100 selection:text-indigo-900">
        <Toast />

        <!-- Sidebar Container -->
        <div class="flex h-full shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] absolute md:relative z-30"
             :class="isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'"
             @mouseenter="isSidebarHovered = true"
             @mouseleave="handleMouseLeave">

            <!-- Primary Sidebar (Icons) -->
            <div class="w-15 bg-white/70 backdrop-blur-2xl border-r border-slate-200/60 flex flex-col items-center py-6 shrink-0 relative z-20">
                <!-- Toggle Menu Button -->
                <div class="mb-2 h-[32px]">
                  <button @click="togglePin"
                          class="w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-300 relative group cursor-pointer mx-auto hidden"
                          :class="isSecondaryMenuPinned ? 'bg-gradient-to-br from-[#20a8e1]/10 to-transparent text-[#20a8e1] shadow-sm border border-[#20a8e1]/20' : 'text-slate-400 hover:bg-slate-100/80 hover:text-[#20a8e1] hover:scale-[1.05] border border-transparent'"
                          title="Menüyü Sabitle/Gizle">
                    <!-- Active Indicator Line -->
                    <div v-if="isSecondaryMenuPinned" class="absolute -left-3 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-[#20a8e1] rounded-r-full shadow-[2px_0_8px_rgba(32,168,225,0.4)]"></div>
                    <i class="pi pi-bars text-xl transition-transform duration-300 group-hover:scale-110"></i>
                  </button>
                </div>

                <!-- Favoriler Butonu (Hızlı Erişim) -->
                <div class="w-full px-3 mb-2">
                    <button
                        @click="setActiveMenu('favorites')"
                        class="w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-300 relative group cursor-pointer mx-auto"
                        :class="activeMenuId === 'favorites' ? 'bg-amber-50 text-amber-500 shadow-sm border border-amber-300/80 ring-2 ring-amber-400/20' : 'text-slate-400 hover:bg-amber-50/60 hover:text-amber-500 hover:scale-[1.05] border border-transparent'"
                    >
                        <div v-if="activeMenuId === 'favorites'" class="absolute -left-3 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-amber-400 rounded-r-full shadow-[2px_0_8px_rgba(251,191,36,0.4)]"></div>
                        <span v-if="favorites.length > 0" class="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-amber-400 text-white text-[9px] font-bold flex items-center justify-center border-2 border-white shadow-2xs">
                            {{ favorites.length }}
                        </span>
                        <i class="pi pi-star-fill text-lg transition-transform duration-300 group-hover:scale-110" :class="activeMenuId === 'favorites' || favorites.length > 0 ? 'text-amber-400' : 'text-slate-400'"></i>

                        <!-- Tooltip -->
                        <div class="absolute left-full ml-4 px-3.5 py-1.5 bg-slate-800 text-white text-[0.75rem] font-medium rounded-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 whitespace-nowrap z-[100] shadow-md flex items-center">
                            <div class="absolute -left-1 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-slate-800 rotate-45 rounded-[2px]"></div>
                            <span class="relative z-10">Favorilerim ({{ favorites.length }})</span>
                        </div>
                    </button>
                </div>

                <div class="w-6 h-px bg-slate-200/80 mx-auto rounded-full mb-2"></div>

                <!-- Menu Icons -->
                <div class="flex flex-col space-y-3.5 w-full px-3">
                    <template v-for="(item, index) in visibleMenuData" :key="item.id || index">
                        <!-- Divider -->
                        <div v-if="item.type === 'divider'" class="w-6 h-px bg-slate-200/80 mx-auto rounded-full"></div>

                        <!-- Menu Button -->
                        <button
                            v-else
                            @click="setActiveMenu(item.id)"
                            class="w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-300 relative group cursor-pointer"
                            :class="getMenuButtonClass(item.id)"
                        >
                            <!-- Active Indicator Line (Shown whenever this is the current active route's menu) -->
                            <div v-if="isCurrentRouteMenu(item.id)"
                                 class="absolute -left-3 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-[#20a8e1] rounded-r-full shadow-[2px_0_8px_rgba(32,168,225,0.4)] transition-all duration-300"></div>

                            <!-- Current Page Pulse Dot (Shown when user has clicked/opened a different menu) -->
                            <span v-if="isCurrentRouteMenu(item.id) && !isOpenedMenu(item.id)"
                                  class="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                                <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#20a8e1] opacity-75"></span>
                                <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#20a8e1] ring-2 ring-white"></span>
                            </span>

                            <!-- Live Badge Counter on Menu Icon -->
                            <span v-if="item.badge"
                                  class="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 bg-rose-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center border-2 border-white shadow-2xs">
                                {{ item.badge }}
                            </span>

                            <i :class="item.icon" class="text-xl transition-transform duration-300 group-hover:scale-110"></i>

                            <!-- Custom Tooltip -->
                            <div class="absolute left-full ml-4 px-3.5 py-1.5 bg-[#20a8e1] text-white text-[0.75rem] font-medium rounded-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 whitespace-nowrap z-[100] shadow-md shadow-[#20a8e1]/20 flex items-center">
                                <!-- Arrow -->
                                <div class="absolute -left-1 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-[#20a8e1] rotate-45 rounded-[2px]"></div>
                                <span class="relative z-10">{{ getTooltipLabel(item) }}</span>
                            </div>
                        </button>
                    </template>
                </div>
            </div>

            <!-- Secondary Sidebar (Submenus) -->
            <div class="bg-white/80 backdrop-blur-2xl border-slate-200/60 flex flex-col shrink-0 shadow-[10px_0_40px_rgba(0,0,0,0.03)] z-10 relative transition-all duration-300 ease-out overflow-hidden"
                 :class="isSecondaryMenuVisible ? 'w-64 opacity-100 border-r' : 'w-0 opacity-0 border-r-0'">
                <!-- Brand Logo -->
                <div class="flex items-center pt-5 pb-3 px-5 border-b border-slate-100 mb-2">
                    <img src="/assets/images/mx-logo.png" alt="MX Dijital" class="w-9 h-9 object-contain mr-3">
                    <div class="flex flex-col">
                        <span class="text-[15px] font-bold text-slate-800 leading-tight tracking-tight">Mobix Dijital & Yazılım</span>
                        <span class="text-[11px] text-slate-400 font-medium tracking-normal mt-0.5">Yönetim Paneli</span>
                    </div>
                </div>

                <!-- Return to Current Active Route Submenu Button -->
                <div v-if="currentRouteMenuId && activeMenuId !== currentRouteMenuId" class="px-3 pb-1.5">
                    <button
                        @click="setActiveMenu(currentRouteMenuId)"
                        class="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-sky-50 text-[#0284c7] hover:bg-sky-100 text-[11.5px] font-medium transition-all border border-[#20a8e1]/30 group cursor-pointer shadow-2xs"
                        title="Şu an bulunduğunuz sayfanın alt menüsüne dönün"
                    >
                        <div class="flex items-center truncate">
                            <i class="pi pi-arrow-left text-[10px] mr-1.5 transition-transform group-hover:-translate-x-1"></i>
                            <span class="truncate">Aktif Menüye Dön</span>
                        </div>
                        <span class="text-[10px] bg-[#20a8e1]/15 text-[#0284c7] px-1.5 py-0.5 rounded-md font-semibold shrink-0 ml-1">
                            {{ currentRouteMenu?.label }}
                        </span>
                    </button>
                </div>

                <!-- Submenu Items -->
                <div class="flex-1 overflow-y-auto px-2 py-1 space-y-1">
                    <!-- FAVORİLER MENÜSÜ GÖRÜNÜMÜ (GRUPLU & AÇILIR/KAPANIR) -->
                    <template v-if="activeMenuId === 'favorites'">
                        <div class="flex items-center justify-between px-2 pt-1 pb-1">
                            <h3 class="text-[11px] font-bold text-amber-500 uppercase tracking-wider flex items-center">
                                <i class="pi pi-star-fill text-[10px] mr-1.5 text-amber-400"></i>
                                Favori Sayfalarım
                            </h3>
                            <div class="flex items-center space-x-1.5">
                                <button
                                    v-if="groupedFavorites.length > 1"
                                    type="button"
                                    @click="toggleAllFavGroups"
                                    class="text-[10px] text-slate-400 hover:text-amber-500 hover:bg-amber-50 px-1.5 py-0.5 rounded-md transition-colors cursor-pointer"
                                    title="Tüm grupları aç / kapat"
                                >
                                    <i class="pi pi-sort-alt text-[9px]"></i>
                                </button>
                                <span class="text-[10px] font-bold bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded-full">{{ favorites.length }}</span>
                            </div>
                        </div>

                        <div v-if="favorites.length === 0" class="text-center py-8 px-3 text-slate-400">
                            <div class="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center mx-auto mb-2 text-amber-400">
                                <i class="pi pi-star text-lg"></i>
                            </div>
                            <p class="text-xs font-semibold text-slate-600">Henüz favori eklenmedi</p>
                            <p class="text-[11px] text-slate-400 mt-1 leading-snug">Menülerin yanındaki yıldız simgesine tıklayarak sayfaları buraya ekleyebilirsiniz.</p>
                        </div>

                        <div v-else class="space-y-2">
                            <div v-for="group in groupedFavorites" :key="group.name" class="space-y-1">
                                <!-- Category Header (Açılır / Kapanır Buton) -->
                                <button
                                    type="button"
                                    @click="toggleFavGroup(group.name)"
                                    class="w-full px-2.5 py-1.5 text-[10.5px] font-bold uppercase tracking-wider flex items-center justify-between rounded-lg hover:bg-slate-100/90 transition-all text-slate-600 cursor-pointer border-b border-slate-100"
                                >
                                    <span class="flex items-center font-bold text-slate-700 truncate pr-2">
                                        <i v-if="group.icon" :class="group.icon" class="mr-1.5 text-[11px] text-[#20a8e1] shrink-0"></i>
                                        <span class="truncate">{{ group.name }}</span>
                                    </span>
                                    <div class="flex items-center space-x-1.5 shrink-0">
                                        <span class="text-[9.5px] text-slate-400 font-medium bg-slate-100 px-1.5 py-0.2 rounded-full">{{ group.items.length }}</span>
                                        <i
                                            class="pi pi-chevron-down text-[9.5px] text-slate-400 transition-transform duration-200"
                                            :class="{ '-rotate-90 text-slate-300': !isFavGroupExpanded(group.name) }"
                                        ></i>
                                    </div>
                                </button>

                                <!-- Favorite Item Rows (Açılır / Kapanır İçerik) -->
                                <div v-show="isFavGroupExpanded(group.name)" class="space-y-1 pt-0.5 transition-all">
                                    <div
                                        v-for="fav in group.items"
                                        :key="fav.route"
                                        class="flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-200 text-[13px] font-medium group relative cursor-pointer border"
                                        :class="isActiveRoute(fav.route) ? 'bg-gradient-to-r from-[#20a8e1]/15 to-transparent text-[#0284c7] font-semibold shadow-2xs border-[#20a8e1]/25' : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 border-transparent'"
                                    >
                                        <Link
                                            :href="resolveRoute(fav.route)"
                                            @click="isMobileMenuOpen = false"
                                            class="flex items-center flex-1 min-w-0 pr-2"
                                        >
                                            <i :class="[fav.icon || 'pi pi-link', isActiveRoute(fav.route) ? 'text-[#0284c7]' : 'text-slate-400 group-hover:text-slate-600']" class="mr-2.5 text-[15px] transition-colors shrink-0"></i>
                                            <span class="truncate text-[12.5px]">{{ fav.label }}</span>
                                        </Link>
                                        <button
                                            @click="toggleFavorite(fav, $event)"
                                            class="text-amber-400 hover:text-amber-500 p-1 opacity-80 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
                                            title="Favorilerden kaldır"
                                        >
                                            <i class="pi pi-star-fill text-[11px]"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>

                    <!-- STANDART ALT MENÜ GÖRÜNÜMÜ -->
                    <template v-else>
                        <template v-for="(child, cIdx) in filteredSubmenuItems" :key="`${activeMenuId}-${child.route || child.label || 'item'}-${cIdx}`">
                            <!-- Group Header -->
                            <div v-if="child.type === 'header'" class="pt-3 pb-1.5 px-3">
                                <h3 class="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{{ child.label }}</h3>
                            </div>

                            <!-- Accordion Submenu (Item with nested children) -->
                            <div v-else-if="child.children && child.children.length > 0" class="space-y-1">
                                <button
                                    type="button"
                                    @click="toggleSubMenu(child.label || cIdx)"
                                    class="w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-200 text-[13px] font-medium group cursor-pointer"
                                    :class="isParentActive(child) ? 'bg-[#20a8e1]/10 text-[#0284c7] font-semibold border border-[#20a8e1]/20' : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 border border-transparent'"
                                >
                                    <div class="flex items-center min-w-0 pr-2">
                                        <i :class="[child.icon, isParentActive(child) ? 'text-[#0284c7]' : 'text-slate-400 group-hover:text-slate-600']" class="mr-3 text-[16px] transition-colors duration-200 shrink-0"></i>
                                        <span class="truncate text-left">{{ child.label }}</span>
                                    </div>
                                    <div class="flex items-center space-x-1.5 shrink-0">
                                        <span v-if="child.badge" class="px-1.5 py-0.2 rounded-md bg-rose-100 text-rose-600 text-[10px] font-bold">
                                            {{ child.badge }}
                                        </span>
                                        <i
                                            class="pi pi-chevron-down text-[10px] text-slate-400 transition-transform duration-300"
                                            :class="{ 'rotate-180 text-[#0284c7]': isSubMenuExpanded(child.label || cIdx, child) }"
                                        ></i>
                                    </div>
                                </button>

                                <!-- Accordion Body (3rd level items) -->
                                <div
                                    v-show="isSubMenuExpanded(child.label || cIdx, child)"
                                    class="pl-2 pr-1 py-1 space-y-1 relative ml-5 border-l-2 border-slate-200 transition-all duration-300"
                                >
                                    <div
                                        v-for="(subChild, sIdx) in child.children"
                                        :key="`${activeMenuId}-${child.label || cIdx}-${subChild.route || subChild.label}-${sIdx}`"
                                        class="flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all duration-200 text-[12.5px] font-medium group cursor-pointer relative"
                                        :class="isActiveRoute(subChild.route) ? 'bg-[#20a8e1]/15 text-[#0284c7] font-semibold shadow-2xs border border-[#20a8e1]/25' : 'text-slate-500 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent'"
                                    >
                                        <Link
                                            :href="resolveRoute(subChild.route)"
                                            @click="isMobileMenuOpen = false"
                                            class="flex items-center flex-1 min-w-0 pr-1.5"
                                        >
                                            <i v-if="subChild.icon" :class="[subChild.icon, isActiveRoute(subChild.route) ? 'text-[#0284c7]' : 'text-slate-400 group-hover:text-slate-600']" class="mr-2 text-[14px] transition-colors shrink-0"></i>
                                            <span v-else class="w-1.5 h-1.5 rounded-full mr-2.5 shrink-0 transition-colors" :class="isActiveRoute(subChild.route) ? 'bg-[#0284c7]' : 'bg-slate-300 group-hover:bg-slate-400'"></span>
                                            <span class="truncate">{{ subChild.label }}</span>
                                        </Link>
                                        <div class="flex items-center space-x-1 shrink-0">
                                            <span v-if="subChild.badge" class="px-1.5 py-0.2 rounded-md bg-rose-100 text-rose-600 text-[9px] font-bold">
                                                {{ subChild.badge }}
                                            </span>
                                            <!-- Star/Favorite button -->
                                            <button
                                                @click="toggleFavorite(subChild, $event)"
                                                class="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-amber-400 transition-all p-0.5 cursor-pointer"
                                                :class="{ '!opacity-100 !text-amber-400': isFavorite(subChild.route) }"
                                                :title="isFavorite(subChild.route) ? 'Favorilerden Çıkar' : 'Favorilere Ekle'"
                                            >
                                                <i :class="isFavorite(subChild.route) ? 'pi pi-star-fill text-[10px]' : 'pi pi-star text-[10px]'"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Normal Menu Link (Tüm satır tıklanabilir) -->
                            <div
                                v-else-if="child.type !== 'header'"
                                class="flex items-center px-2 py-2 pb-1 rounded-xl transition-all duration-200 text-[13px] font-medium group relative overflow-hidden cursor-pointer"
                                :class="isActiveRoute(child.route) ? 'bg-gradient-to-r from-[#20a8e1]/15 to-transparent text-[#0284c7] font-semibold shadow-sm border border-[#20a8e1]/25' : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 border border-transparent'"
                                @click.prevent="() => { router.visit(resolveRoute(child.route)); isMobileMenuOpen = false; }"
                            >
                                <i :class="[child.icon, isActiveRoute(child.route) ? 'text-[#0284c7]' : 'text-slate-400 group-hover:text-slate-600']" class="mr-3 text-[16px] transition-colors duration-200 shrink-0"></i>
                                <span class="flex-1 min-w-0 relative z-10 truncate text-left">{{ child.label }}</span>
                                <div class="flex items-center space-x-1.5 shrink-0 relative z-10">
                                    <span v-if="child.badge" class="px-1.5 py-0.2 rounded-md bg-rose-100 text-rose-600 text-[10px] font-bold">
                                        {{ child.badge }}
                                    </span>
                                    <!-- Star/Favorite button (navigasyonu engellemez) -->
                                    <button
                                        @click.stop="toggleFavorite(child, $event)"
                                        class="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-amber-400 transition-all p-0.5 cursor-pointer"
                                        :class="{ '!opacity-100 !text-amber-400': isFavorite(child.route) }"
                                        :title="isFavorite(child.route) ? 'Favorilerden Çıkar' : 'Favorilere Ekle'"
                                    >
                                        <i :class="isFavorite(child.route) ? 'pi pi-star-fill text-[11px]' : 'pi pi-star text-[11px]'"></i>
                                    </button>
                                </div>
                            </div>
                        </template>
                    </template>
                </div>

                <!-- Fixed Footer: Dev Notes & Quick Menu Search (Ctrl + M) -->
                <div class="p-3 border-t border-slate-100/90 bg-white/90 backdrop-blur-sm shrink-0 space-y-2">
                    <button
                        type="button"
                        @click="openDevNotesPage"
                        class="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-violet-50/70 hover:bg-violet-50 text-violet-700 hover:text-violet-800 border border-violet-200/70 hover:border-violet-300 transition-all cursor-pointer group shadow-2xs"
                        title="Geliştirme Notları (Ctrl + J)"
                    >
                        <div class="flex items-center space-x-2 min-w-0">
                            <i class="pi pi-code text-xs text-violet-500 group-hover:scale-110 transition-transform duration-200"></i>
                            <span class="text-xs font-semibold truncate">Geliştirme Notları</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <span
                                v-if="devNotesOpenCount > 0"
                                class="px-1.5 py-0.5 rounded-md bg-violet-600 text-white text-[10px] font-bold leading-none"
                            >
                                {{ devNotesOpenCount }}
                            </span>
                            <kbd class="px-1.5 py-0.5 bg-white border border-violet-200/80 rounded-md text-[10px] font-mono font-bold text-violet-500 shadow-2xs transition-colors">
                                Ctrl+J
                            </kbd>
                        </div>
                    </button>

                    <button
                        type="button"
                        @click="isMenuSearchModalOpen = true"
                        class="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-sky-50 text-slate-600 hover:text-[#0284c7] border border-slate-200/80 hover:border-[#20a8e1]/40 transition-all cursor-pointer group shadow-2xs"
                        title="Menü ve Modüllerde Arayın (Ctrl + M)"
                    >
                        <div class="flex items-center space-x-2 truncate">
                            <i class="pi pi-compass text-xs text-[#20a8e1] group-hover:rotate-45 transition-transform duration-300"></i>
                            <span class="text-xs font-semibold truncate">Menüde Ara</span>
                        </div>
                        <kbd class="px-1.5 py-0.5 bg-white group-hover:bg-white/90 border border-slate-200 group-hover:border-[#20a8e1]/30 rounded-md text-[10px] font-mono font-bold text-slate-500 group-hover:text-[#0284c7] shadow-2xs transition-colors shrink-0">
                            Ctrl+M
                        </kbd>
                    </button>
                </div>
            </div>
        </div>

        <!-- Main Content -->
        <div class="flex flex-col h-full bg-slate-50/50 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] min-w-full md:min-w-0 md:flex-1 relative"
             :class="isMobileMenuOpen ? 'translate-x-[336px] md:translate-x-0' : 'translate-x-0'">

            <!-- Mobile Overlay (Click to close) -->
            <div v-if="isMobileMenuOpen" @click="isMobileMenuOpen = false" class="absolute inset-0 z-40 md:hidden bg-slate-900/10 backdrop-blur-sm transition-opacity cursor-pointer"></div>

            <!-- Topbar -->
            <header class="h-18 bg-white/80 backdrop-blur-2xl border-b border-slate-200/70 flex items-center px-4 md:px-8 shadow-[0_2px_15px_rgba(0,0,0,0.02)] shrink-0 justify-between relative z-20">
                <!-- Left: Hamburger, Search & 4. Breadcrumb -->
                <div class="flex items-center space-x-3.5 min-w-0">
                    <button @click="toggleMobileMenu" class="md:hidden mr-1 w-10 h-10 flex items-center justify-center rounded-xl bg-white shadow-sm border border-slate-200 hover:bg-slate-50 text-slate-600 transition-all active:scale-95 shrink-0">
                        <i class="pi pi-bars text-lg"></i>
                    </button>

                    <!-- Topbar Data Search Trigger Box (Ctrl + K) -->
                    <div @click="isGlobalSearchModalOpen = true" class="hidden sm:flex items-center px-4 py-2 bg-slate-50/90 hover:bg-white border border-slate-200/90 hover:border-[#20a8e1]/60 rounded-full text-slate-400 w-72 md:w-80 lg:w-96 shadow-2xs group cursor-pointer transition-all">
                        <i class="pi pi-search mr-2.5 text-xs text-slate-400 group-hover:text-[#20a8e1] transition-colors shrink-0"></i>
                        <span class="text-xs text-slate-400 font-normal truncate flex-1 group-hover:text-slate-600">Ürün, üretici, sipariş, müşteri ara...</span>
                        <!-- Shortcut Badge Ctrl + K -->
                        <span class="hidden md:inline-flex items-center px-2 py-0.5 bg-slate-100 group-hover:bg-[#20a8e1]/10 group-hover:text-[#0284c7] group-hover:border-[#20a8e1]/30 rounded-md text-[10px] text-slate-400 font-semibold border border-slate-200 shrink-0 ml-2 transition-all shadow-2xs">
                            Ctrl+K
                        </span>
                    </div>
                </div>

                <!-- Right: Actions & Profile -->
                <div class="flex items-center space-x-2 md:space-x-3.5 relative shrink-0">
                    <!-- Satış Paneli -->
                  <button @click="toggleFullScreen" class="pl-2 pr-3 h-10 rounded-xl bg-sky-500 hover:bg-[#0284c7] cursor-pointer text-white text-[13px] font-semibold flex items-center justify-center transition-all">
                    <div class="mr-2 text-[14px] bg-sky-700 text-white w-7 h-7 pt-[1px] rounded-lg flex items-center justify-center">
                      <i class="fa-light fa-cart-arrow-down"></i>
                    </div>
                    Satış Paneli
                  </button>

                    <!-- Notifications -->
                    <div ref="notificationDropdownRef" class="relative z-[50]">
                        <button @click="toggleNotificationMenu" class="w-10 h-10 rounded-xl bg-white shadow-xs border border-slate-200/80 hover:bg-slate-50 flex items-center justify-center transition-all text-slate-500 hover:text-slate-700 relative cursor-pointer" title="Bildirimler">
                            <i class="pi pi-bell text-base"></i>
                            <span class="absolute top-1.5 right-1.5 w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-white text-[9px] text-white flex items-center justify-center font-bold">3</span>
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
                    <div ref="profileDropdownRef" class="relative z-[50]">
                        <!-- Profile Trigger Button -->
                        <div @click="toggleProfileMenu" class="flex items-center space-x-2.5 cursor-pointer pl-1 pr-3 py-1 bg-white border border-slate-200/90 hover:border-[#20a8e1] rounded-full transition-all duration-200 group" :class="isProfileMenuOpen ? 'border-slate-300' : 'border-slate-200/90'">
                            <div class="rounded-full overflow-hidden border border-[#20a8e1] shrink-0 bg-slate-200">
                              <span class="flex h-9 w-9 items-center justify-center bg-[#20a8e1] text-xs font-bold text-white">{{ userInitials }}</span>
                            </div>
                            <div class="hidden lg:flex flex-col pr-1">
                                <span class="text-[13px] font-bold text-slate-700 leading-tight group-hover:text-[#0284c7] transition-colors">{{ constants.auth.name }}</span>
                                <span class="text-[11px] text-slate-400 font-medium mt-0.5">{{ constants.auth.permission?.name || 'Kullanıcı' }}</span>
                            </div>
                            <i class="pi pi-angle-down text-slate-400 text-[10px] hidden lg:block group-hover:text-slate-600 transition-all duration-200" :class="isProfileMenuOpen ? 'rotate-180' : ''"></i>
                        </div>

                        <!-- Profile Dropdown -->
                        <div v-if="isProfileMenuOpen" class="absolute right-0 top-full mt-3 w-64 bg-white rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.08)] border border-slate-100 overflow-hidden transform transition-all animate-fade-in-down origin-top-right">
                            <div class="p-4 flex items-center space-x-3 bg-slate-50/70 border-b border-slate-100">
                                <div class="rounded-full overflow-hidden border border-[#20a8e1] shrink-0 bg-slate-200">
                                  <span class="flex h-10 w-10 items-center justify-center bg-[#20a8e1] text-xs font-bold text-white">{{ userInitials }}</span>
                                </div>
                                <div class="flex flex-col">
                                    <span class="text-sm font-bold text-slate-800 leading-tight">{{ constants.auth.name }}</span>
                                    <span class="text-xs text-slate-400 mt-0.5">{{ constants.auth.email }}</span>
                                </div>
                            </div>

                            <div class="py-1.5">
                                <Link href="#" class="flex items-center px-4 py-2 text-[13px] font-medium text-slate-600 hover:text-[#0284c7] hover:bg-sky-50/50 transition-colors group/item">
                                    <i class="pi pi-user mr-3 text-slate-400 group-hover/item:text-[#0284c7] transition-colors"></i> Profil
                                </Link>
                                <Link href="#" class="flex items-center px-4 py-2 text-[13px] font-medium text-slate-600 hover:text-[#0284c7] hover:bg-sky-50/50 transition-colors group/item">
                                    <i class="pi pi-cog mr-3 text-slate-400 group-hover/item:text-[#0284c7] transition-colors"></i> Ayarlar
                                </Link>
                                <Link @click="toggleFullScreen" class="flex items-center px-4 py-2 text-[13px] font-medium text-slate-600 hover:text-[#0284c7] hover:bg-sky-50/50 transition-colors group/item">
                                    <i class="pi pi-expand mr-3 text-slate-400 group-hover/item:text-[#0284c7] transition-colors"></i> Tam Ekran
                                </Link>
                                <Link href="#" class="flex items-center px-4 py-2 text-[13px] font-medium text-slate-600 hover:text-[#0284c7] hover:bg-sky-50/50 transition-colors group/item">
                                    <i class="pi pi-question-circle mr-3 text-slate-400 group-hover/item:text-[#0284c7] transition-colors"></i> Yardım
                                </Link>
                            </div>

                            <div class="border-t border-slate-100 py-1.5">
                                <button type="button" @click="logout" class="w-full flex items-center px-4 py-2 text-[13px] font-medium text-red-600 hover:bg-red-50/80 transition-colors group/item">
                                    <i class="pi pi-sign-out mr-3 text-red-400 group-hover/item:text-red-500 transition-colors"></i> Çıkış Yap
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <!-- Page Content -->
            <main ref="mainContentRef" class="flex-1 overflow-auto p-6 relative z-10 bg-transparent">
                <slot />
            </main>
        </div>

        <!-- ============================================================== -->
        <!-- 1. GLOBAL VERİ ARAMA MODALI (Ctrl + K: Ürün, Üretici, Sipariş, Müşteri) -->
        <!-- ============================================================== -->
        <div v-if="isGlobalSearchModalOpen" class="fixed inset-0 z-[100] flex items-start justify-center pt-14 sm:pt-20 px-4">
            <!-- Backdrop -->
            <div @click="isGlobalSearchModalOpen = false" class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"></div>

            <!-- Modal Content -->
            <div class="bg-white/95 backdrop-blur-2xl rounded-3xl shadow-2xl w-full max-w-3xl relative z-10 overflow-hidden flex flex-col border border-white/60 transform transition-all animate-fade-in-down">
                <!-- Search Input Header -->
                <div class="p-4 sm:p-5 border-b border-slate-100 flex items-center bg-slate-50/70">
                    <i class="pi pi-search text-[#20a8e1] text-xl mr-3.5 shrink-0"></i>
                    <input
                        ref="globalSearchInputRef"
                        v-model="globalSearchQuery"
                        @keydown="handleGlobalSearchKeydown"
                        type="text"
                        class="flex-1 bg-transparent border-none outline-none text-base sm:text-lg text-slate-800 placeholder-slate-400 focus:ring-0 font-medium"
                        placeholder="Ürün, üretici, sipariş, müşteri ara..."
                    >
                    <div class="flex items-center space-x-2 shrink-0">
                        <span class="hidden sm:inline-block px-2 py-0.5 bg-white rounded text-[11px] text-slate-400 font-semibold border border-slate-200 shadow-2xs">ESC</span>
                        <button @click="isGlobalSearchModalOpen = false" class="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer">
                            <i class="pi pi-times text-sm"></i>
                        </button>
                    </div>
                </div>

                <!-- Category Filters (Pills) -->
                <div class="flex items-center space-x-2 px-4 py-2.5 bg-slate-50/40 border-b border-slate-100 overflow-x-auto">
                    <button
                        v-for="cat in globalSearchCategories"
                        :key="cat.id"
                        @click="globalSearchCategory = cat.id"
                        class="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                        :class="globalSearchCategory === cat.id ? 'bg-[#20a8e1] text-white shadow-sm shadow-[#20a8e1]/30' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'"
                    >
                        <i :class="cat.icon" class="text-[11px]"></i>
                        <span>{{ cat.label }}</span>
                    </button>
                </div>

                <!-- Results List -->
                <div class="p-3 max-h-[50vh] overflow-y-auto space-y-1.5">
                    <div v-if="filteredGlobalResults.length === 0" class="text-center py-12">
                        <div class="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3 text-slate-300">
                            <i class="pi pi-search-minus text-2xl"></i>
                        </div>
                        <p class="text-slate-600 font-semibold text-sm">"{{ globalSearchQuery }}" için sonuç bulunamadı</p>
                        <p class="text-xs text-slate-400 mt-1">Farklı bir ürün, müşteri adı, sipariş no veya üretici deneyin.</p>
                    </div>

                    <div
                        v-for="(item, idx) in filteredGlobalResults"
                        :key="item.id || idx"
                        @click="navigateToGlobalResult(item)"
                        @mouseenter="selectedGlobalIndex = idx"
                        class="flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer group border"
                        :class="selectedGlobalIndex === idx ? 'bg-sky-50/90 text-[#0284c7] border-[#20a8e1]/30 shadow-2xs' : 'text-slate-700 hover:bg-slate-50/80 border-transparent'"
                    >
                        <div class="flex items-center min-w-0 pr-3 flex-1">
                            <div class="w-10 h-10 rounded-xl flex items-center justify-center mr-3 shrink-0 transition-colors"
                                 :class="selectedGlobalIndex === idx ? 'bg-[#20a8e1] text-white shadow-2xs' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'">
                                <i :class="item.icon || 'pi pi-file'" class="text-base"></i>
                            </div>
                            <div class="flex flex-col min-w-0 flex-1">
                                <div class="flex items-center space-x-2">
                                    <span class="text-[13.5px] font-bold truncate leading-tight">{{ item.title }}</span>
                                    <span v-if="item.badge" class="px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0" :class="item.badgeColor || 'bg-slate-100 text-slate-600'">
                                        {{ item.badge }}
                                    </span>
                                </div>
                                <span class="text-[11.5px] text-slate-400 truncate mt-1">{{ item.subtitle }}</span>
                            </div>
                        </div>
                        <div class="flex items-center space-x-2 shrink-0">
                            <span class="text-[10px] font-semibold text-slate-400 bg-white border border-slate-200 px-2 py-0.5 rounded-md uppercase">
                                {{ item.typeLabel }}
                            </span>
                            <i class="pi pi-arrow-right text-xs text-slate-300 group-hover:text-[#0284c7] transition-colors"
                               :class="{ '!text-[#0284c7] translate-x-0.5': selectedGlobalIndex === idx }"></i>
                        </div>
                    </div>
                </div>

                <!-- Footer Hints -->
                <div class="p-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 px-5">
                    <div class="flex items-center space-x-4">
                        <span class="flex items-center"><kbd class="px-1.5 py-0.5 bg-white border border-slate-200 rounded mr-1 font-mono text-[10px] shadow-2xs">↑↓</kbd> Gezin</span>
                        <span class="flex items-center"><kbd class="px-1.5 py-0.5 bg-white border border-slate-200 rounded mr-1 font-mono text-[10px] shadow-2xs">↵</kbd> Seç</span>
                        <span class="flex items-center"><kbd class="px-1.5 py-0.5 bg-white border border-slate-200 rounded mr-1 font-mono text-[10px] shadow-2xs">ESC</kbd> Kapat</span>
                    </div>
                    <span class="font-medium text-slate-500">Ctrl + K Veri Arama</span>
                </div>
            </div>
        </div>

        <!-- ============================================================== -->
        <!-- 2. MENÜ VE SAYFA ARAMA MODALI (Ctrl + M) -->
        <!-- ============================================================== -->
        <div v-if="isMenuSearchModalOpen" class="fixed inset-0 z-[100] flex items-start justify-center pt-14 sm:pt-20 px-4">
            <!-- Backdrop -->
            <div @click="isMenuSearchModalOpen = false" class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"></div>

            <!-- Modal Content -->
            <div class="bg-white/95 backdrop-blur-2xl rounded-3xl shadow-2xl w-full max-w-2xl relative z-10 overflow-hidden flex flex-col border border-white/60 transform transition-all animate-fade-in-down">
                <!-- Search Header -->
                <div class="p-4 sm:p-5 border-b border-slate-100 flex items-center bg-slate-50/70">
                    <i class="pi pi-compass text-[#20a8e1] text-xl mr-3.5 shrink-0"></i>
                    <input
                        ref="menuSearchInputRef"
                        v-model="menuSearchQuery"
                        @keydown="handleMenuSearchKeydown"
                        type="text"
                        class="flex-1 bg-transparent border-none outline-none text-base sm:text-lg text-slate-800 placeholder-slate-400 focus:ring-0 font-medium"
                        placeholder="Menü veya sayfa arayın... (Örn: Firma, Blog, Siparişler)"
                    >
                    <div class="flex items-center space-x-2 shrink-0">
                        <span class="hidden sm:inline-block px-2 py-0.5 bg-white rounded text-[11px] text-slate-400 font-semibold border border-slate-200 shadow-2xs">ESC</span>
                        <button @click="isMenuSearchModalOpen = false" class="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer">
                            <i class="pi pi-times text-sm"></i>
                        </button>
                    </div>
                </div>

                <!-- Results List (Grouped by Category / Section) -->
                <div class="p-3 max-h-[55vh] overflow-y-auto space-y-3">
                    <div v-if="menuSearchResults.length === 0" class="text-center py-12">
                        <div class="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3 text-slate-300">
                            <i class="pi pi-search-minus text-2xl"></i>
                        </div>
                        <p class="text-slate-600 font-semibold text-sm">"{{ menuSearchQuery }}" için sayfa bulunamadı</p>
                        <p class="text-xs text-slate-400 mt-1">Farklı bir menü başlığı deneyin.</p>
                    </div>

                    <template v-else>
                        <div v-for="group in groupedMenuSearchResults" :key="group.name" class="space-y-1">
                            <!-- Category / Section Header -->
                            <div class="px-3 pt-1.5 pb-1 text-[11px] font-bold uppercase tracking-wider flex items-center justify-between border-b border-slate-100 mb-1">
                                <span class="flex items-center text-slate-600 font-bold">
                                    <i v-if="group.icon" :class="group.icon" class="mr-2 text-[12px] text-[#20a8e1]"></i>
                                    {{ group.name }}
                                </span>
                                <span class="text-[10px] text-slate-400 font-medium bg-slate-100 px-1.5 py-0.5 rounded-full">{{ group.items.length }} sayfa</span>
                            </div>

                            <!-- Group Item Rows -->
                            <div
                                v-for="res in group.items"
                                :key="res.route + res.globalIndex"
                                @click="navigateToMenuSearchResult(res)"
                                @mouseenter="selectedMenuSearchIndex = res.globalIndex"
                                class="flex items-center justify-between px-3.5 py-2.5 rounded-2xl transition-all cursor-pointer group"
                                :class="selectedMenuSearchIndex === res.globalIndex ? 'bg-sky-50/90 text-[#0284c7] border border-[#20a8e1]/30 shadow-2xs' : 'text-slate-700 hover:bg-slate-50 border border-transparent'"
                            >
                                <div class="flex items-center min-w-0 pr-3">
                                    <div class="w-8 h-8 rounded-xl flex items-center justify-center mr-3 shrink-0 transition-colors"
                                         :class="selectedMenuSearchIndex === res.globalIndex ? 'bg-[#20a8e1] text-white shadow-2xs' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'">
                                        <i :class="res.icon || 'pi pi-file'" class="text-sm"></i>
                                    </div>
                                    <div class="flex flex-col min-w-0">
                                        <span class="text-[13px] font-semibold truncate leading-tight">{{ res.title }}</span>
                                        <span class="text-[11px] text-slate-400 truncate mt-0.5">{{ res.section }}</span>
                                    </div>
                                </div>
                                <div class="flex items-center space-x-2 shrink-0">
                                    <span v-if="isFavorite(res.route)" class="text-amber-400 text-xs" title="Favori">
                                        <i class="pi pi-star-fill"></i>
                                    </span>
                                    <i class="pi pi-arrow-right text-xs text-slate-300 group-hover:text-[#0284c7] transition-colors"
                                       :class="{ '!text-[#0284c7] translate-x-0.5': selectedMenuSearchIndex === res.globalIndex }"></i>
                                </div>
                            </div>
                        </div>
                    </template>
                </div>

                <!-- Footer Hints -->
                <div class="p-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 px-5">
                    <div class="flex items-center space-x-4">
                        <span class="flex items-center"><kbd class="px-1.5 py-0.5 bg-white border border-slate-200 rounded mr-1 font-mono text-[10px] shadow-2xs">↑↓</kbd> Gezin</span>
                        <span class="flex items-center"><kbd class="px-1.5 py-0.5 bg-white border border-slate-200 rounded mr-1 font-mono text-[10px] shadow-2xs">↵</kbd> Sayfaya Git</span>
                        <span class="flex items-center"><kbd class="px-1.5 py-0.5 bg-white border border-slate-200 rounded mr-1 font-mono text-[10px] shadow-2xs">ESC</kbd> Kapat</span>
                    </div>
                    <span class="font-medium text-slate-500">Ctrl + M Menü Arama</span>
                </div>
            </div>
        </div>

        <!-- ============================================================== -->
        <!-- SAYFA ÇÖZÜNÜRLÜK & BREAKPOINT GÖSTERGESİ (SAĞ ALT KÖŞE)       -->
        <!-- ============================================================== -->
        <div class="screen-size-helper !right-4 !left-auto">
            <span class="breakpoint-label">
                {{ mainBreakpoint }}
            </span>
            <span class="px-width">{{ mainWidth }}px</span>
        </div>
        <!-- ============================================================== -->

        <!-- ============================================================== -->
        <!-- SAYFA YÜKLEME ÖN YÜKLEYİCİSİ (PRELOADER)                        -->
        <!-- ============================================================== -->
        <div
            v-if="isPageLoading"
            class="fixed inset-0 z-[9999] bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center transition-opacity duration-300"
        >
            <div class="flex flex-col items-center justify-center gap-4">
                <div class="relative w-18 h-18">
                    <div class="absolute inset-0 border-4 border-slate-200 rounded-full"></div>
                    <div class="absolute inset-0 border-4 border-t-[#20a8e1] border-r-[#20a8e1] border-transparent rounded-full spinner"></div>
                    <div class="absolute inset-0 flex items-center justify-center">
                        <i class="pi pi-box text-[#20a8e1] text-2xl"></i>
                    </div>
                </div>
                <p class="text-sm font-medium text-slate-500 animate-pulse">Sayfa yükleniyor...</p>
            </div>
        </div>
        <!-- ============================================================== -->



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

@keyframes spinner {
    to {
        transform: rotate(360deg);
    }
}

.spinner {
    animation: spinner 1s linear infinite;
}
</style>
