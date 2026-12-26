import React, { useEffect, useMemo, useState } from 'react';
import AdminProductModal from '../components/AdminProductModal';
import {
  CambodiaFlagIcon,
  MenuIcon,
  MoonIcon,
  SunIcon,
  UkFlagIcon,
} from '../components/Icons';
import {
  api,
  clearAuth,
  DEFAULT_LAYOUT,
  fetchStorefrontBootstrap,
  formatKHR,
  formatUSD,
  getCategories,
  getInventoryMovements,
  getLang,
  getOrders,
  getProducts,
  getSiteCms,
  getStorefrontLayout,
  getToken,
  getUser,
  isAdminUser,
  isInNormalGrid,
  isInPopular,
  isInScrollBox,
  KEYS,
  normalizeOrder,
  notify,
  ORDER_ITEM_FALLBACK_IMAGE,
  recordInventoryMovement,
  resetStorefrontLayout,
  resolveAvatarUrl,
  saveCategories,
  saveInventoryMovements,
  saveLang,
  saveOrders,
  saveProducts,
  saveSiteCms,
  saveStorefrontLayout,
  setAuth,
} from '../lib/store';
import { ADMIN_T } from '../lib/adminTranslations';

function isSafeGoogleMapsUrl(url) {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname === 'maps.google.com') return true;
    if (parsed.hostname === 'www.google.com' && (parsed.pathname === '/maps' || parsed.pathname.startsWith('/maps/'))) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export default function AdminPage({ theme, onToggleTheme, onNavigate }) {
  const [lang, setLang] = useState(() => getLang());
  const t = ADMIN_T[lang] || ADMIN_T.km;

  const handleLangChange = (newLang) => {
    setLang(newLang);
    saveLang(newLang);
  };

  useEffect(() => {
    const handleSyncLang = (e) => {
      setLang(e.detail || getLang());
    };
    window.addEventListener('fashionstore:lang', handleSyncLang);
    return () => window.removeEventListener('fashionstore:lang', handleSyncLang);
  }, []);

  const sidebarTabs = useMemo(
    () => [
      { id: 'overview', icon: '📊', label: t.sidebar.overview },
      { id: 'products', icon: '👗', label: t.sidebar.products },
      { id: 'categories', icon: '🗂️', label: t.sidebar.categories || (lang === 'km' ? 'ប្រភេទកាតាឡុក' : 'Categories') },
      { id: 'orders', icon: '📦', label: t.sidebar.orders },
      { id: 'inventory', icon: '🏷️', label: t.sidebar.inventory },
      { id: 'users', icon: '👥', label: t.sidebar.users },
      { id: 'reports', icon: '📈', label: t.sidebar.reports },
      { id: 'footer', icon: '🦶', label: lang === 'km' ? 'Footer & Fashion Editor' : 'Footer & Fashion Editor' },
      { id: 'settings', icon: '⚙️', label: t.sidebar.settings },
    ],
    [t, lang]
  );
  const [user, setUser] = useState(() => getUser());
  const [activeTab, setActiveTab] = useState('products');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [categories, setCategories] = useState(() => getCategories());
  const [categorySearch, setCategorySearch] = useState('');
  const [categoryPageFilter, setCategoryPageFilter] = useState('all');
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState({ page: "Men's", NameCategory: '', Description: '' });
  const [categoryDeleteTarget, setCategoryDeleteTarget] = useState(null);
  const [categoryViewMode, setCategoryViewMode] = useState('grid'); // 'grid' | 'table'

  useEffect(() => {
    const handleSyncCats = (e) => {
      setCategories(e.detail?.categories || getCategories());
    };
    window.addEventListener('fashionstore:categoriesUpdated', handleSyncCats);
    return () => window.removeEventListener('fashionstore:categoriesUpdated', handleSyncCats);
  }, []);

  const [products, setProducts] = useState(() => getProducts());
  const [layout, setLayout] = useState(() => getStorefrontLayout());
  const [orders, setOrders] = useState(() => getOrders());
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState(null);
  const [userSearch, setUserSearch] = useState('');

  const [productSearch, setProductSearch] = useState('');
  const [popularProductSearch, setPopularProductSearch] = useState('');
  const [popularPickerOpen, setPopularPickerOpen] = useState(false);
  const [productCatFilter, setProductCatFilter] = useState('all');
  const [quickEditAll, setQuickEditAll] = useState(false);
  const [draftEdits, setDraftEdits] = useState({});

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [dispatchOrder, setDispatchOrder] = useState(null);
  const [dispatchCourier, setDispatchCourier] = useState('J&T Express 🚚');
  const [dispatchTracking, setDispatchTracking] = useState('');
  const [lifecycleOrder, setLifecycleOrder] = useState(null);

  const [newUserModal, setNewUserModal] = useState(false);
  const [newUserForm, setNewUserForm] = useState({ name: '', email: '', phone: '', password: '', role: 'customer' });
  const [showNewUserPass, setShowNewUserPass] = useState(false);

  // Settings Tab States
  const [settingsSection, setSettingsSection] = useState('profile'); // 'profile' | 'security' | 'store'
  const fileInputRef = React.useRef(null);
  const [adminProfileForm, setAdminProfileForm] = useState({
    name: user?.name || 'AdminStore',
    email: user?.email || 'adminstore@clothingshop.com',
    phone: (user?.phone && user.phone !== '+85512345678' && user.phone !== '+855 12 345 678') ? user.phone : '',
    avatar: resolveAvatarUrl(user?.avatar || user?.avatar_url || (typeof localStorage !== 'undefined' ? localStorage.getItem('fs_admin_avatar_backup') : '') || ''),
  });
  const [avatarPreview, setAvatarPreview] = useState(
    () => resolveAvatarUrl(user?.avatar || user?.avatar_url || (typeof localStorage !== 'undefined' ? localStorage.getItem('fs_admin_avatar_backup') : '') || '')
  );
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarImgError, setAvatarImgError] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setAvatarImgError(false);
  }, [avatarPreview, user?.avatar, user?.avatar_url]);

  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    password: '',
    password_confirmation: '',
  });
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [storeSettings, setStoreSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('cs_store_settings');
      return saved
        ? JSON.parse(saved)
        : {
            storeName: 'Fashion Store Cambodia',
            tagline: 'Online Clothing Boutique · Phnom Penh',
            supportEmail: 'contact@fashionstore.com',
            supportPhone: '+855 23 888 999',
            currency: 'USD',
            usdKhrRate: 4100,
            shippingFee: 2.0,
            address: '#168 Preah Monivong Blvd, Phnom Penh, Cambodia',
          };
    } catch {
      return {
        storeName: 'Fashion Store Cambodia',
        tagline: 'Online Clothing Boutique · Phnom Penh',
        supportEmail: 'contact@fashionstore.com',
        supportPhone: '+855 23 888 999',
        currency: 'USD',
        usdKhrRate: 4100,
        shippingFee: 2.0,
        address: '#168 Preah Monivong Blvd, Phnom Penh, Cambodia',
      };
    }
  });
  const [savingStore, setSavingStore] = useState(false);

  const [footerCms, setFooterCms] = useState(() => getSiteCms()?.footer || {});
  const [savingFooter, setSavingFooter] = useState(false);

  const [craftCms, setCraftCms] = useState(() => getSiteCms()?.craft || {});
  const [savingCraft, setSavingCraft] = useState(false);

  const [contactCms, setContactCms] = useState(() => getSiteCms()?.contact || {});
  const [savingContact, setSavingContact] = useState(false);

  const [heroCms, setHeroCms] = useState(() => getSiteCms()?.hero || {});
  const [savingHero, setSavingHero] = useState(false);

  // ── Inventory Management States (Stock In, Stock Out, Transfer, Return) ──
  const [invSubTab, setInvSubTab] = useState('catalog'); // 'catalog' | 'allstock' | 'movements'
  const [invMovements, setInvMovements] = useState(() => getInventoryMovements());
  const [invMovementFilter, setInvMovementFilter] = useState('all');
  const [invSearch, setInvSearch] = useState('');
  const [invCategoryFilter, setInvCategoryFilter] = useState('all');
  const [invHealthFilter, setInvHealthFilter] = useState('all');
  const [asSearch, setAsSearch] = useState('');
  const [asCatFilter, setAsCatFilter] = useState('all');
  const [asStatusFilter, setAsStatusFilter] = useState('all');

  useEffect(() => {
    if (activeTab === 'inventory' && invSubTab === 'allstock') {
      document.getElementById('inventory-all-stock-content')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, [activeTab, invSubTab]);

  // Inventory Operation Modal
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [invOperationType, setInvOperationType] = useState('stock_in'); // 'stock_in' | 'stock_out' | 'transfer' | 'return' | 'damaged' | 'count_stock'
  const [invSelectedSku, setInvSelectedSku] = useState('');
  const [invQty, setInvQty] = useState(10);
  const [invSupplier, setInvSupplier] = useState('');
  const [invUnitCost, setInvUnitCost] = useState('');
  const [invReason, setInvReason] = useState('');
  const [invRef, setInvRef] = useState('');
  const [invFromLocation, setInvFromLocation] = useState('ឃ្លាំងកណ្តាល (Central Warehouse)');
  const [invToLocation, setInvToLocation] = useState('ហាងលក់រាយ (Retail Boutique)');
  const [invCondition, setInvCondition] = useState('Perfect (គុណភាពល្អឥតខ្ចោះ)');
  const [invDamageType, setInvDamageType] = useState('រហែក ឬខូចថ្នេរដេរ');
  const [invDisposalAction, setInvDisposalAction] = useState('កម្ទេចចោល / បោះបង់');
  const [invPhysicalCount, setInvPhysicalCount] = useState('');
  const [invAuditor, setInvAuditor] = useState('');
  const [invNotes, setInvNotes] = useState('');

  const adminAuthorized = isAdminUser(user);

  useEffect(() => {
    document.title = 'Admin Dashboard — Fashion Store';
  }, []);

  useEffect(() => {
    const syncStorage = (e) => {
      if (!e.key || [KEYS.PRODUCTS, KEYS.CATALOG_VERSION].includes(e.key)) setProducts(getProducts());
      if (!e.key || e.key === KEYS.LAYOUT) setLayout(getStorefrontLayout());
      if (!e.key || e.key === KEYS.ORDERS) setOrders(getOrders());
      if (!e.key || e.key === KEYS.USER || e.key === KEYS.TOKEN) setUser(getUser());
    };
    window.addEventListener('storage', syncStorage);
    window.addEventListener('fashionstore:orders', () => setOrders(getOrders()));
    window.addEventListener('fashionstore:inventoryMovements', () => setInvMovements(getInventoryMovements()));
    window.addEventListener('fashionstore:auth', () => setUser(getUser()));
    return () => window.removeEventListener('storage', syncStorage);
  }, []);

  const syncOrdersFromServer = async (showToast = false) => {
    try {
      const res = await api.get('/admin/orders');
      if (res.ok && res.data?.data !== undefined) {
        const serverOrders = (Array.isArray(res.data.data) ? res.data.data : []).map((o) => normalizeOrder(o));
        const localOrders = getOrders().map((o) => normalizeOrder(o));

        // Push any local-only orders up to server first
        const serverNums = new Set(serverOrders.map((o) => o.num));
        const localOnly = localOrders.filter((o) => o.num && !serverNums.has(o.num));
        for (const o of localOnly) {
          try { await api.post('/orders/place', o, false); } catch { /* ignore */ }
        }

        // Final merged list: server orders + any local-only ones just pushed
        const merged = [...serverOrders, ...localOnly];
        setOrders(merged);
        try { localStorage.setItem(KEYS.ORDERS, JSON.stringify(merged)); } catch { /* ignore */ }
        if (showToast) {
          notify(lang === 'km' ? `បានធ្វើបច្ចុប្បន្នភាព ${merged.length} ការបញ្ជាទិញ` : `Refreshed — ${merged.length} orders loaded`, 'success', 2000);
        }
        return true;
      }
    } catch {
      if (showToast) {
        notify('Could not refresh from server', 'error');
      }
    }
    return false;
  };

  // ── Load ALL data from server so ALL computers and phones see the same data ──
  useEffect(() => {
    if (!adminAuthorized) return;
    const loadServerData = async () => {
      // 1. Load products/layout/cms from server bootstrap
      try {
        const bootstrap = await fetchStorefrontBootstrap();
        if (bootstrap?.products && Array.isArray(bootstrap.products) && bootstrap.products.length > 0) {
          setProducts(getProducts());
        }
      } catch { /* ignore */ }

      const storefrontSync = await api.get('/admin/storefront/sync');
      if (storefrontSync.ok && Array.isArray(storefrontSync.data?.inventory_movements)) {
        saveInventoryMovements(storefrontSync.data.inventory_movements);
        setInvMovements(storefrontSync.data.inventory_movements);
      }

      // 2. Load orders from server — always use server as source of truth
      await syncOrdersFromServer(false);
    };
    loadServerData();
  }, [adminAuthorized]);

  const fetchUsers = async () => {
    if (!adminAuthorized) return;
    setUsersLoading(true);
    setUsersError(null);
    const res = await api.get('/admin/users');
    setUsersLoading(false);
    if (res.ok && Array.isArray(res.data?.data)) {
      setUsers(res.data.data);
      setUsersError(null);
    } else if (res.status === 401 || res.status === 403) {
      setUsersError('unauthorized');
    } else {
      setUsersError('network');
    }
  };

  useEffect(() => {
    if (!adminAuthorized) return;
    fetchUsers();

    // Automatically sync admin profile & avatar from database so topbar, settings & users table are 100% identical
    const syncCurrentAdmin = async () => {
      const token = getToken();
      if (!token || token.startsWith('admin_token_') || token.startsWith('demo_token_')) return;
      const res = await api.get('/user');
      if (res.ok && res.data?.data) {
        const freshUser = res.data.data;
        setUser(freshUser);
        const currentToken = localStorage.getItem(KEYS.TOKEN);
        setAuth(currentToken, freshUser);
        const resolvedAv = resolveAvatarUrl(freshUser.avatar_url || freshUser.avatar || '');
        setAvatarPreview(resolvedAv || (typeof localStorage !== 'undefined' ? localStorage.getItem('fs_admin_avatar_backup') : '') || '');
        const cleanPhone = (freshUser.phone && freshUser.phone !== '+85512345678' && freshUser.phone !== '+855 12 345 678') ? freshUser.phone : '';
        setAdminProfileForm((prev) => ({
          ...prev,
          name: freshUser.name || prev.name,
          email: freshUser.email || prev.email,
          phone: cleanPhone,
          avatar: resolvedAv || prev.avatar,
        }));
      }
    };
    syncCurrentAdmin();
  }, [adminAuthorized]);

  useEffect(() => {
    if (adminAuthorized && activeTab === 'users') {
      fetchUsers();
    }
    if (adminAuthorized && activeTab === 'orders') {
      syncOrdersFromServer(false);
    }
  }, [activeTab, adminAuthorized]);

  // Metrics
  const totalRevenue = useMemo(() => orders.reduce((s, o) => s + Number(o.total || 0), 0), [orders]);
  const scrollCount = useMemo(
    () => products.filter((p) => (!p.status || p.status === 'active' || p.status === 'out_of_stock') && isInScrollBox(p)).length,
    [products]
  );
  const normalCount = useMemo(
    () => products.filter((p) => (!p.status || p.status === 'active' || p.status === 'out_of_stock') && isInNormalGrid(p)).length,
    [products]
  );
  const popularCount = useMemo(
    () => products.filter((p) => (!p.status || p.status === 'active' || p.status === 'out_of_stock') && isInPopular(p)).length,
    [products]
  );
  const popularPickerProducts = useMemo(() => {
    const query = popularProductSearch.trim().toLowerCase();
    return products
      .filter((p) => {
        if (!query) return true;
        return `${p.name || ''} ${p.sku || ''} ${p.brand || ''}`.toLowerCase().includes(query);
      })
      .sort((a, b) => Number(isInPopular(b)) - Number(isInPopular(a)));
  }, [products, popularProductSearch]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchQ =
        !q ||
        p.name?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q);
      const matchCat = productCatFilter === 'all' || p.cat === productCatFilter;
      return matchQ && matchCat;
    });
  }, [products, productSearch, productCatFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchQ =
        !q ||
        (o.num || '').toLowerCase().includes(q) ||
        (o.customer?.name || o.name || '').toLowerCase().includes(q) ||
        (o.customer?.phone || o.phone || '').toLowerCase().includes(q) ||
        (o.tracking_number || '').toLowerCase().includes(q);
      const matchStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
      return matchQ && matchStatus;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredInventoryProducts = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchQ =
        !q ||
        p.name?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q);
      const matchCat = invCategoryFilter === 'all' || p.cat === invCategoryFilter;
      const stockNum = Number(p.stock) || 0;
      let matchHealth = true;
      if (invHealthFilter === 'healthy') matchHealth = stockNum > 10;
      else if (invHealthFilter === 'low') matchHealth = stockNum > 0 && stockNum <= 10;
      else if (invHealthFilter === 'out') matchHealth = stockNum === 0;
      return matchQ && matchCat && matchHealth;
    });
  }, [products, invSearch, invCategoryFilter, invHealthFilter]);

  const filteredInventoryMovements = useMemo(() => {
    return invMovements.filter((m) => {
      if (invMovementFilter === 'all') return true;
      return m.type === invMovementFilter;
    });
  }, [invMovements, invMovementFilter]);

  const inventorySummary = useMemo(() => {
    const totalUnits = products.reduce((s, p) => s + (Number(p.stock) || 0), 0);
    const healthyCount = products.filter((p) => (Number(p.stock) || 0) > 10).length;
    const lowStockCount = products.filter((p) => (Number(p.stock) || 0) > 0 && (Number(p.stock) || 0) <= 10).length;
    const outOfStockCount = products.filter((p) => (Number(p.stock) || 0) === 0).length;

    const inCount = invMovements.filter((m) => m.type === 'stock_in').reduce((s, m) => s + Math.abs(Number(m.qty || m.quantity_change) || 0), 0);
    const outCount = invMovements.filter((m) => m.type === 'stock_out').reduce((s, m) => s + Math.abs(Number(m.qty || m.quantity_change) || 0), 0);
    const transferCount = invMovements.filter((m) => m.type === 'transfer').reduce((s, m) => s + Math.abs(Number(m.qty || m.quantity_change) || 0), 0);
    const returnCount = invMovements.filter((m) => m.type === 'return').reduce((s, m) => s + Math.abs(Number(m.qty || m.quantity_change) || 0), 0);
    const damagedCount = invMovements.filter((m) => m.type === 'damaged').reduce((s, m) => s + Math.abs(Number(m.qty || m.quantity_change) || 0), 0);
    const countStockAuditCount = invMovements.filter((m) => m.type === 'count_stock').length;

    return {
      totalUnits,
      healthyCount,
      lowStockCount,
      outOfStockCount,
      inCount,
      outCount,
      transferCount,
      returnCount,
      damagedCount,
      countStockAuditCount,
    };
  }, [products, invMovements]);

  const topSellingProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => (b.sales || 0) - (a.sales || 0) || (b.rating || 0) - (a.rating || 0))
      .slice(0, 5);
  }, [products]);

  const weeklySalesData = useMemo(() => {
    return [
      { day: 'Mon', revenue: 420, orders: 8, height: '48%' },
      { day: 'Tue', revenue: 680, orders: 12, height: '70%' },
      { day: 'Wed', revenue: 510, orders: 9, height: '55%' },
      { day: 'Thu', revenue: 890, orders: 15, height: '88%' },
      { day: 'Fri', revenue: 1040, orders: 19, height: '100%' },
      { day: 'Sat', revenue: 920, orders: 16, height: '92%' },
      { day: 'Sun', revenue: 760, orders: 14, height: '78%' },
    ];
  }, []);

  const orderCounts = useMemo(() => {
    return {
      all: orders.length,
      pending: orders.filter((o) => o.status === 'pending').length,
      confirmed: orders.filter((o) => o.status === 'confirmed').length,
      processing: orders.filter((o) => o.status === 'processing').length,
      shipped: orders.filter((o) => o.status === 'shipped').length,
      delivered: orders.filter((o) => o.status === 'delivered').length,
    };
  }, [orders]);

  const categoryStats = useMemo(() => {
    const cats = ["Men's", "Women's", "Kids", "Shoes", "Accessories"];
    const totalCount = products.length || 1;
    return cats.map((cat) => {
      const catProducts = products.filter((p) => p.cat === cat);
      const units = catProducts.reduce((s, p) => s + (Number(p.stock) || 0), 0);
      const pct = Math.round((catProducts.length / totalCount) * 100);
      return { cat, count: catProducts.length, units, pct };
    });
  }, [products]);

  // Storefront Box Layout actions
  const updateLayout = (patch) => {
    const next = saveStorefrontLayout({ ...layout, ...patch });
    setLayout(next);
  };

  const getDisplayScrollEyebrow = () => {
    if (lang === 'km') {
      if (!layout.scrollEyebrow || layout.scrollEyebrow === 'Featured Collection' || layout.scrollEyebrow === 'បណ្តុំទំនិញពិសេស') {
        return t.products.defaultScrollEyebrow;
      }
      return layout.scrollEyebrow;
    }
    if (!layout.scrollEyebrow || layout.scrollEyebrow === 'Featured Collection' || layout.scrollEyebrow === 'បណ្តុំទំនិញពិសេស') {
      return 'Featured Collection';
    }
    return layout.scrollEyebrow;
  };

  const getDisplayScrollTitle = () => {
    if (lang === 'km') {
      if (!layout.scrollTitle || layout.scrollTitle === 'New Arrivals' || layout.scrollTitle === 'ទំនិញមកដល់ថ្មីៗ') {
        return t.products.defaultScrollTitle;
      }
      return layout.scrollTitle;
    }
    if (!layout.scrollTitle || layout.scrollTitle === 'New Arrivals' || layout.scrollTitle === 'ទំនិញមកដល់ថ្មីៗ') {
      return 'New Arrivals';
    }
    return layout.scrollTitle;
  };

  const getDisplayNormalEyebrow = () => {
    if (lang === 'km') {
      if (!layout.normalEyebrow || layout.normalEyebrow === 'Complete Catalog' || layout.normalEyebrow === 'កាតាឡុកទំនិញពេញលេញ') {
        return t.products.defaultNormalEyebrow;
      }
      return layout.normalEyebrow;
    }
    if (!layout.normalEyebrow || layout.normalEyebrow === 'Complete Catalog' || layout.normalEyebrow === 'កាតាឡុកទំនិញពេញលេញ') {
      return 'Complete Catalog';
    }
    return layout.normalEyebrow;
  };

  const getDisplayNormalTitle = () => {
    if (lang === 'km') {
      if (!layout.normalTitle || layout.normalTitle === 'All Products' || layout.normalTitle === 'ផលិតផលទាំងអស់') {
        return t.products.defaultNormalTitle;
      }
      return layout.normalTitle;
    }
    if (!layout.normalTitle || layout.normalTitle === 'All Products' || layout.normalTitle === 'ផលិតផលទាំងអស់') {
      return 'All Products';
    }
    return layout.normalTitle;
  };

  const applyLayoutPreset = (preset) => {
    if (preset === 'both') {
      updateLayout({ showScrollBox: true, showNormalGrid: true });
      notify(lang === 'km' ? 'មុខហាងបង្ហាញទាំងជួររំកិល និងក្រឡាធម្មតា ✨' : 'Storefront shows both Scroll Grid & Normal Grid ✨', 'success', 2400);
    } else if (preset === 'scroll_only') {
      updateLayout({ showScrollBox: true, showNormalGrid: false });
      notify(lang === 'km' ? 'កំណត់មុខហាងត្រឹមជួររំកិលតែមួយគត់ ↔' : 'Storefront set to Scroll Grid only ↔', 'success', 2400);
    } else {
      updateLayout({ showScrollBox: false, showNormalGrid: true });
      notify(lang === 'km' ? 'កំណត់មុខហាងត្រឹមក្រឡាធម្មតាតែមួយគត់ ⊞' : 'Storefront set to Normal Grid only ⊞', 'success', 2400);
    }
  };

  const handleBatchBoxPlacement = (boxType, value) => {
    const updated = products.map((p) => {
      if (boxType === 'popular') {
        return { ...p, inPopular: Boolean(value) };
      }
      if (boxType === 'scroll') {
        return { ...p, inScrollBox: value === 'featured' ? Boolean(p.isNew || p.featured) : Boolean(value) };
      }
      return { ...p, inNormalGrid: Boolean(value) };
    });
    setProducts(updated);
    saveProducts(updated);
    notify(
      lang === 'km'
        ? `បានធ្វើបច្ចុប្បន្នភាព${boxType === 'scroll' ? 'ជួររំកិល' : boxType === 'popular' ? 'ទំនិញពេញនិយម' : 'ក្រឡាធម្មតា'}លើកាតាឡុក ✨`
        : `${boxType === 'scroll' ? 'Scroll Grid' : boxType === 'popular' ? 'Popular Products' : 'Normal Grid'} updated across catalog ✨`,
      'success',
      2400
    );
  };

  const toggleProductPlacement = (sku, boxType) => {
    const updated = products.map((p) => {
      if (p.sku !== sku) return p;
      if (boxType === 'popular') return { ...p, inPopular: !isInPopular(p) };
      if (boxType === 'scroll') return { ...p, inScrollBox: !isInScrollBox(p) };
      return { ...p, inNormalGrid: !isInNormalGrid(p) };
    });
    setProducts(updated);
    saveProducts(updated);
  };

  const handleSaveProduct = (payload) => {
    let updated;
    if (editingProduct) {
      updated = products.map((p) => (p.sku === editingProduct.sku ? payload : p));
      notify(`Updated "${payload.name}" ✨`, 'success', 2600);
    } else {
      updated = [payload, ...products];
      notify(`Created "${payload.name}" 🎉`, 'success', 2600);
    }
    setProducts(updated);
    saveProducts(updated);
    setModalOpen(false);
    setEditingProduct(null);
  };

  const handleDeleteProduct = (sku) => {
    const target = products.find((p) => p.sku === sku);
    const updated = products.filter((p) => p.sku !== sku);
    setProducts(updated);
    saveProducts(updated);
    setModalOpen(false);
    setEditingProduct(null);
    notify(`Deleted "${target?.name || sku}".`, 'default', 2200);
  };

  /* ── Category Handlers ── */
  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setCategoryForm({
      page: categoryPageFilter !== 'all' ? categoryPageFilter : "Men's",
      NameCategory: '',
      Description: '',
    });
    setCategoryModalOpen(true);
  };

  const handleOpenEditCategory = (cat) => {
    setEditingCategory(cat);
    setCategoryForm({
      page: cat.page || "Men's",
      NameCategory: cat.NameCategory || '',
      Description: cat.Description || '',
    });
    setCategoryModalOpen(true);
  };

  const handleSaveCategory = (e) => {
    e?.preventDefault();
    const nameTrim = categoryForm.NameCategory.trim();
    const descTrim = categoryForm.Description.trim();
    if (!nameTrim || !descTrim) {
      notify(lang === 'km' ? 'សូមបំពេញឈ្មោះប្រភេទ និងការពណ៌នាលម្អិត។' : 'Please provide NameCategory and Description.', 'error');
      return;
    }

    const pageKeyMap = {
      "Men's": 'men',
      "Women's": 'women',
      Kids: 'kids',
      Shoes: 'shoes',
      Accessories: 'accessories',
      'Sale 🔥': 'sale',
      Sale: 'sale',
    };
    const pageVal = categoryForm.page || "Men's";
    const pageKey = pageKeyMap[pageVal] || pageVal.toLowerCase().replace(/[^a-z]/g, '');

    if (editingCategory) {
      const updated = categories.map((c) =>
        c.id === editingCategory.id
          ? {
              ...c,
              page: pageVal,
              pageKey,
              NameCategory: nameTrim,
              Description: descTrim,
            }
          : c
      );
      setCategories(updated);
      saveCategories(updated);
      notify(lang === 'km' ? 'បានកែប្រែប្រភេទកាតាឡុកជោគជ័យ!' : 'Category updated successfully!', 'success');
    } else {
      const slug = nameTrim.toLowerCase().replace(/[^a-z0-9]/g, '');
      const newCat = {
        id: `cat-${Date.now()}`,
        page: pageVal,
        pageKey,
        NameCategory: nameTrim,
        Description: descTrim,
        slug: slug || 'cat',
        created_at: new Date().toISOString(),
      };
      const updated = [...categories, newCat];
      setCategories(updated);
      saveCategories(updated);
      notify(lang === 'km' ? 'បានបង្កើតប្រភេទកាតាឡុកថ្មីជោគជ័យ!' : 'New category created successfully!', 'success');
    }

    setCategoryModalOpen(false);
  };

  const handleDeleteCategory = (catId) => {
    const target = categories.find((c) => c.id === catId);
    if (!target) return;
    const updated = categories.filter((c) => c.id !== catId);
    setCategories(updated);
    saveCategories(updated);
    setCategoryDeleteTarget(null);
    notify(lang === 'km' ? `បានលុបប្រភេទ "${target.NameCategory}" ជោគជ័យ!` : `Deleted category "${target.NameCategory}".`, 'default', 2200);
  };

  const filteredCategories = useMemo(() => {
    let list = categories;
    if (categoryPageFilter !== 'all') {
      list = list.filter((c) => c.page === categoryPageFilter || c.pageKey === categoryPageFilter.toLowerCase().replace(/[^a-z]/g, ''));
    }
    const q = categorySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) => {
      const name = (c.NameCategory || '').toLowerCase();
      const desc = (c.Description || '').toLowerCase();
      const page = (c.page || '').toLowerCase();
      return name.includes(q) || desc.includes(q) || page.includes(q);
    });
  }, [categories, categorySearch, categoryPageFilter]);

  const categoryProductCounts = useMemo(() => {
    const counts = {};
    products.forEach((p) => {
      const catVal = (p.cat || p.category || '').toLowerCase().trim();
      categories.forEach((c) => {
        const cSlug = (c.slug || '').toLowerCase();
        const cName = (c.NameCategory || '').toLowerCase();
        if (catVal === cSlug || catVal.includes(cSlug) || catVal.includes(cName) || cName.includes(catVal)) {
          counts[c.id] = (counts[c.id] || 0) + 1;
        }
      });
    });
    return counts;
  }, [categories, products]);

  const topCategoryInfo = useMemo(() => {
    let topCat = null;
    let maxCount = -1;
    categories.forEach((c) => {
      const count = categoryProductCounts[c.id] || 0;
      if (count > maxCount) {
        maxCount = count;
        topCat = c;
      }
    });
    return { cat: topCat, count: maxCount >= 0 ? maxCount : 0 };
  }, [categories, categoryProductCounts]);

  const enterQuickEdit = () => {
    const initial = {};
    products.forEach((p) => {
      initial[p.sku] = {
        name: p.name,
        cat: p.cat,
        price: p.price,
        stock: p.stock,
        status: p.status || 'active',
        inScrollBox: isInScrollBox(p),
        inNormalGrid: isInNormalGrid(p),
        inPopular: isInPopular(p),
      };
    });
    setDraftEdits(initial);
    setQuickEditAll(true);
  };

  const saveQuickEdit = () => {
    const updated = products.map((p) => {
      const d = draftEdits[p.sku];
      if (!d) return p;
      return { ...p, ...d, price: Number(d.price) || 0, stock: Number(d.stock) || 0 };
    });
    setProducts(updated);
    saveProducts(updated);
    setQuickEditAll(false);
    notify('All Quick Edit changes saved & synced live ✨', 'success', 2600);
  };

  const adjustInventoryStock = (sku, deltaOrExact, isExact = false) => {
    let oldStock = 0;
    let newStock = 0;
    let prodName = sku;
    let prodImg = '';

    const updated = products.map((p) => {
      if (p.sku !== sku) return p;
      oldStock = Number(p.stock) || 0;
      prodName = p.name;
      prodImg = p.image;
      newStock = isExact ? Math.max(0, Number(deltaOrExact) || 0) : Math.max(0, (Number(p.stock) || 0) + deltaOrExact);
      return { ...p, stock: newStock };
    });
    setProducts(updated);
    saveProducts(updated);

    // Record quick movement if changed
    if (newStock !== oldStock) {
      const diff = newStock - oldStock;
      recordInventoryMovement({
        type: diff > 0 ? 'stock_in' : 'stock_out',
        sku,
        productName: prodName,
        productImage: prodImg,
        qty: Math.abs(diff),
        stockBefore: oldStock,
        stockAfter: newStock,
        reference: `ADJ-${Date.now().toString().slice(-6)}`,
        location: 'Storefront Shelf',
        reason: lang === 'km' ? 'កែសម្រួលរហ័ស (Quick Adjustment)' : 'Quick Adjustment',
        user: user?.name || 'AdminStore',
      });
      setInvMovements(getInventoryMovements());
    }
  };

  const handleOpenInventoryModal = (opType = 'stock_in', sku = '') => {
    const targetSku = sku || (products[0]?.sku || '');
    const prod = products.find((p) => p.sku === targetSku);
    const currentStock = prod ? (Number(prod.stock) || 0) : 0;
    setInvOperationType(opType);
    setInvSelectedSku(targetSku);
    setInvQty(opType === 'damaged' ? 1 : 10);
    setInvPhysicalCount(currentStock);
    setInvAuditor(user?.name || 'AdminStore');
    setInvDamageType(lang === 'km' ? 'រហែក ឬខូចថ្នេរដេរ' : 'Torn or Stitching Defect');
    setInvDisposalAction(lang === 'km' ? 'កម្ទេចចោល / បោះបង់' : 'Scrapped / Discarded');
    setInvSupplier('');
    setInvUnitCost('');
    setInvReason('');
    setInvRef('');
    setInvNotes('');
    setInvModalOpen(true);
  };

  const handleSubmitInventoryOperation = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const targetProd = products.find((p) => p.sku === invSelectedSku);
    if (!targetProd) {
      notify(lang === 'km' ? 'សូមជ្រើសរើសផលិតផល' : 'Please select a product', 'error');
      return;
    }

    let qtyNum = Math.max(1, parseInt(invQty, 10) || 1);
    const currentStock = Number(targetProd.stock) || 0;
    let nextStock = currentStock;

    if (invOperationType === 'stock_in') {
      nextStock = currentStock + qtyNum;
    } else if (invOperationType === 'stock_out') {
      if (currentStock < qtyNum) {
        notify(
          lang === 'km'
            ? `ស្តុកមិនគ្រប់គ្រាន់ទេ! ស្តុកបច្ចុប្បន្នមានតែ ${currentStock}`
            : `Insufficient stock! Current stock is only ${currentStock}`,
          'error'
        );
        return;
      }
      nextStock = Math.max(0, currentStock - qtyNum);
    } else if (invOperationType === 'transfer') {
      if (currentStock < qtyNum) {
        notify(
          lang === 'km'
            ? `ស្តុកមិនគ្រប់គ្រាន់សម្រាប់ផ្ទេរទេ! ស្តុកបច្ចុប្បន្នមាន ${currentStock}`
            : `Insufficient stock to transfer! Current stock is ${currentStock}`,
          'error'
        );
        return;
      }
    } else if (invOperationType === 'return') {
      // Check condition: if damaged return, DON'T add to sellable stock
      const isDamagedReturn = invCondition && (invCondition.toLowerCase().includes('damaged') || invCondition.toLowerCase().includes('ខូច') || invCondition.toLowerCase().includes('minor defect'));
      if (isDamagedReturn) {
        // Damaged return: add to damaged stock only, NOT sellable
        nextStock = currentStock; // sellable unchanged
      } else {
        // Good return: add to sellable stock
        nextStock = currentStock + qtyNum;
      }
    } else if (invOperationType === 'damaged') {
      if (currentStock < qtyNum) {
        notify(
          lang === 'km'
            ? `ស្តុកមិនគ្រប់គ្រាន់សម្រាប់កាត់ខូចខាតទេ! ស្តុកបច្ចុប្បន្នមានតែ ${currentStock}`
            : `Insufficient stock to write off as damaged! Current stock is ${currentStock}`,
          'error'
        );
        return;
      }
      nextStock = Math.max(0, currentStock - qtyNum);
    } else if (invOperationType === 'count_stock') {
      const physicalCountNum = Math.max(0, parseInt(invPhysicalCount, 10) || 0);
      nextStock = physicalCountNum;
      qtyNum = Math.abs(nextStock - currentStock);
    }

    const updatedProducts = products.map((p) => (p.sku === invSelectedSku ? { ...p, stock: nextStock } : p));
    setProducts(updatedProducts);
    saveProducts(updatedProducts);

    const record = {
      type: invOperationType,
      sku: targetProd.sku,
      productName: targetProd.name,
      productImage: targetProd.image,
      qty: qtyNum,
      stockBefore: currentStock,
      stockAfter: nextStock,
      variance: invOperationType === 'count_stock' ? (nextStock - currentStock) : undefined,
      physicalCount: invOperationType === 'count_stock' ? nextStock : undefined,
      systemStock: invOperationType === 'count_stock' ? currentStock : undefined,
      damageType: invOperationType === 'damaged' ? invDamageType : undefined,
      disposalAction: invOperationType === 'damaged' ? invDisposalAction : undefined,
      reference: invRef || `${invOperationType === 'count_stock' ? 'AUD' : invOperationType === 'damaged' ? 'DMG' : invOperationType.toUpperCase().slice(0, 3)}-${Date.now().toString().slice(-6)}`,
      location: invOperationType === 'transfer'
        ? `${invFromLocation} → ${invToLocation}`
        : invOperationType === 'damaged'
        ? (lang === 'km' ? 'តំបន់ត្រួតពិនិត្យទំនិញខូច' : 'Warehouse Inspection Zone')
        : invOperationType === 'count_stock'
        ? (lang === 'km' ? 'ធ្នើរហាង & ឃ្លាំងស្តុក' : 'Storefront Shelf & Storage')
        : invSupplier || invFromLocation,
      reason: invReason || invNotes || (
        invOperationType === 'stock_in' ? (lang === 'km' ? 'នាំចូលស្តុកថ្មី' : 'New Stock Inbound') :
        invOperationType === 'stock_out' ? (lang === 'km' ? 'កាត់ស្តុកចេញ' : 'Stock Outbound Dispatch') :
        invOperationType === 'transfer' ? (lang === 'km' ? 'ផ្ទេរទីតាំងឃ្លាំង' : 'Warehouse Relocation') :
        invOperationType === 'return' ? (lang === 'km' ? 'បង្វិលចូលពីអតិថិជន' : 'Customer Return Restock') :
        invOperationType === 'damaged' ? (invDamageType || (lang === 'km' ? 'កាត់ស្តុកទំនិញខូចខាត' : 'Damaged Stock Disposal')) :
        (lang === 'km' ? `សវនកម្មរាប់ស្តុកជាក់ស្តែង (គម្លាត ${nextStock - currentStock >= 0 ? '+' : ''}${nextStock - currentStock} ឯកតា)` : `Physical Stock Audit (Reconciled ${nextStock - currentStock >= 0 ? '+' : ''}${nextStock - currentStock} units)`)
      ),
      notes: invNotes,
      user: invOperationType === 'count_stock' ? (invAuditor || user?.name || 'AdminStore') : (user?.name || 'AdminStore'),
    };

    const nextMovements = recordInventoryMovement(record);
    setInvMovements(nextMovements);

    const opNames = {
      stock_in: lang === 'km' ? 'នាំចូលស្តុក' : 'Stock In',
      stock_out: lang === 'km' ? 'នាំចេញស្តុក' : 'Stock Out',
      transfer: lang === 'km' ? 'ផ្ទេរស្តុក' : 'Transfer',
      return: lang === 'km' ? 'បង្វិលចូលស្តុក' : 'Return',
      damaged: lang === 'km' ? 'កាត់ស្តុកទំនិញខូចខាត' : 'Damaged Goods Write-off',
      count_stock: lang === 'km' ? 'ការរាប់ស្តុកជាក់ស្តែង' : 'Stock Count Audit',
    };

    notify(
      lang === 'km'
        ? (invOperationType === 'count_stock'
            ? `✓ បានផ្ទៀងផ្ទាត់ និងកែសម្រួលស្តុក ${targetProd.name} ទៅចំនួន ${nextStock} ជាក់ស្តែងជោគជ័យ!`
            : `✓ បានកត់ត្រា${opNames[invOperationType]}ចំនួន ${qtyNum} សម្រាប់ ${targetProd.name} ជោគជ័យ!`)
        : (invOperationType === 'count_stock'
            ? `✓ Stock for ${targetProd.name} reconciled to ${nextStock} physical units!`
            : `✓ ${opNames[invOperationType]} of ${qtyNum} units for ${targetProd.name} recorded!`),
      'success',
      3000
    );

    setInvModalOpen(false);
  };

  const updateOrderStatus = async (orderNum, nextStatus, extra = {}) => {
    const isDelivered = nextStatus === 'delivered';
    const updated = orders.map((o) => {
      if (o.num !== orderNum) return o;
      const isCod = (o.payment_method === 'cod') || String(o.payment || '').toLowerCase().includes('cash');
      return {
        ...o,
        status: nextStatus,
        payment_status: isDelivered && isCod ? 'paid' : (extra.payment_status || o.payment_status),
        payment: isDelivered && isCod ? 'COD Paid (សាច់ប្រាក់)' : o.payment,
        courier: extra.courier || o.courier,
        tracking_number: extra.tracking_number || o.tracking_number,
      };
    });
    setOrders(updated);
    saveOrders(updated);
    await api.patch(`/admin/orders/${encodeURIComponent(orderNum)}/status`, {
      status: nextStatus,
      payment_status: isDelivered ? 'paid' : extra.payment_status,
      shipping_provider: extra.courier,
      tracking_number: extra.tracking_number,
    });
    notify(`Order ${orderNum} updated to ${nextStatus}.`, 'success', 2200);
  };

  const handleDeleteOrder = async (orderNum) => {
    const confirmMsg = lang === 'km'
      ? `តើអ្នកពិតជាចង់លុបការបញ្ជាទិញ #${orderNum} នេះមែនទេ?`
      : `Are you sure you want to delete order #${orderNum}?`;
    if (!window.confirm(confirmMsg)) return;

    const updated = orders.filter((o) => o.num !== orderNum);
    setOrders(updated);
    saveOrders(updated);
    try {
      await api.delete(`/admin/orders/${encodeURIComponent(orderNum)}`);
    } catch (_) {}
    notify(
      lang === 'km' ? `បានលុបការបញ្ជាទិញ #${orderNum} រួចរាល់។` : `Order #${orderNum} deleted successfully.`,
      'success',
      2000
    );
  };

  const handleClearAllOrders = async () => {
    if (!orders.length) return;
    const confirmMsg = lang === 'km'
      ? `តើអ្នកពិតជាចង់លុបការបញ្ជាទិញទាំងអស់ (${orders.length}) មែនទេ? សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។`
      : `Are you sure you want to delete ALL orders (${orders.length})? This cannot be undone.`;
    if (!window.confirm(confirmMsg)) return;

    setOrders([]);
    saveOrders([]);
    try {
      await api.delete('/admin/orders-all');
    } catch (_) {}
    notify(
      lang === 'km' ? 'បានលុបការបញ្ជាទិញទាំងអស់ជោគជ័យ។' : 'All orders deleted successfully.',
      'success',
      2200
    );
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const res = await api.post('/admin/users', newUserForm);
    if (res.ok) {
      notify('User created successfully!', 'success');
      setNewUserModal(false);
      setNewUserForm({ name: '', email: '', phone: '', password: '', role: 'customer' });
      fetchUsers();
    } else {
      const firstErr = res.data?.errors ? Object.values(res.data.errors).flat()[0] : null;
      notify(firstErr || res.data?.message || 'Could not create user.', 'error');
    }
  };

  const handleToggleUserStatus = async (userId) => {
    const res = await api.patch(`/admin/users/${userId}/status`);
    if (res.ok) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, is_active: res.data.is_active } : u)));
      notify('User status updated.', 'success', 1800);
    }
  };

  const handleDeleteUser = async (user) => {
    if (user.roles?.includes('super_admin') || user.id === 1) {
      notify('Cannot delete Super Admin account.', 'error');
      return;
    }
    const confirmed = window.confirm(`Are you sure you want to permanently delete user "${user.name}" (${user.email})?`);
    if (!confirmed) return;

    const res = await api.delete(`/admin/users/${user.id}`);
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      notify(`User "${user.name}" has been deleted.`, 'success');
    } else {
      notify(res.data?.message || 'Could not delete user.', 'error');
    }
  };

  const escapeXml = (str) => {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  };

  const exportExcel = () => {
    const now = new Date();
    const dateStr = now.toLocaleDateString();
    const timeStr = now.toLocaleTimeString();
    const fileName = `Fashion_Store_Report_${now.toISOString().split('T')[0]}.xls`;

    // Category rows for Excel
    const categoryXmlRows = categoryStats.map((item, idx) => {
      const catLabel = item.cat === "Men's" ? (lang === 'km' ? 'បុរស' : "Men's") 
        : item.cat === "Women's" ? (lang === 'km' ? 'នារី' : "Women's") 
        : item.cat === 'Kids' ? (lang === 'km' ? 'កុមារ' : 'Kids') 
        : item.cat === 'Shoes' ? (lang === 'km' ? 'ស្បែកជើង' : 'Shoes') 
        : (lang === 'km' ? 'គ្រឿងតុបតែង' : item.cat);
      const styleId = idx % 2 === 0 ? 'sTd' : 'sTdZebra';
      const centerStyle = idx % 2 === 0 ? 'sTdCenter' : 'sTdCenterZebra';
      return `
      <Row ss:Height="22">
        <Cell ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(catLabel)}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="Number">${item.count}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="String">${item.pct}%</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="Number">${item.units}</Data></Cell>
      </Row>`;
    }).join('');

    // Order rows for Excel
    const orderXmlRows = orders.length > 0 ? orders.map((o, idx) => {
      const styleId = idx % 2 === 0 ? 'sTd' : 'sTdZebra';
      const centerStyle = idx % 2 === 0 ? 'sTdCenter' : 'sTdCenterZebra';
      const curStyle = idx % 2 === 0 ? 'sTdCurrency' : 'sTdCurrencyZebra';
      const khrStyle = idx % 2 === 0 ? 'sTdKhr' : 'sTdKhrZebra';
      const usdVal = Number(o.total || 0);
      const khrVal = Math.round(usdVal * 4100);
      const statusText = o.status ? o.status.toUpperCase() : 'PENDING';
      
      return `
      <Row ss:Height="24">
        <Cell ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(o.num || '')}</Data></Cell>
        <Cell ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(o.customer?.name || (lang === 'km' ? 'អតិថិជនទូទៅ' : 'Customer'))}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="String">${escapeXml(o.customer?.phone || '—')}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="String">${escapeXml(o.payment || 'COD')}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="String">${escapeXml(statusText)}</Data></Cell>
        <Cell ss:StyleID="${curStyle}"><Data ss:Type="Number">${usdVal.toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="${khrStyle}"><Data ss:Type="Number">${khrVal}</Data></Cell>
        <Cell ss:StyleID="${centerStyle}"><Data ss:Type="String">${escapeXml(o.date || '')}</Data></Cell>
      </Row>`;
    }).join('') : `
      <Row ss:Height="28">
        <Cell ss:MergeAcross="7" ss:StyleID="sTdCenter"><Data ss:Type="String">${lang === 'km' ? 'មិនទាន់មានការបញ្ជាទិញដែលបានកត់ត្រានៅឡើយទេ' : 'No orders recorded yet'}</Data></Cell>
      </Row>`;

    const totalOrdersCount = orders.length;
    const avgOrderVal = totalOrdersCount > 0 ? (totalRevenue / totalOrdersCount).toFixed(2) : '0.00';
    const totalKhrVal = Math.round(totalRevenue * 4100);

    const excelXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
  <Title>Fashion Store Sales Report</Title>
  <Author>Fashion Store Luxury Console</Author>
  <Created>${now.toISOString()}</Created>
 </DocumentProperties>
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Borders/>
   <Font ss:FontName="Segoe UI" ss:Size="10" ss:Color="#1E293B"/>
   <Interior/>
   <NumberFormat/>
  </Style>
  <!-- Main Banner Header -->
  <Style ss:ID="sHeaderBanner">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:Indent="1"/>
   <Font ss:FontName="Segoe UI" ss:Size="15" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="sHeaderSub">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:Indent="1"/>
   <Font ss:FontName="Segoe UI" ss:Size="10" ss:Color="#C5A059" ss:Bold="1"/>
   <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
  </Style>
  <!-- Section Titles -->
  <Style ss:ID="sSectionTitle">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="11.5" ss:Bold="1" ss:Color="#0F172A"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#C5A059"/>
   </Borders>
  </Style>
  <!-- KPI Styles -->
  <Style ss:ID="sKpiLabel">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="9" ss:Bold="1" ss:Color="#64748B"/>
   <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
  </Style>
  <Style ss:ID="sKpiValUsd">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="13" ss:Bold="1" ss:Color="#059669"/>
   <Interior ss:Color="#ECFDF5" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="$#,##0.00"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
  </Style>
  <Style ss:ID="sKpiValKhr">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="13" ss:Bold="1" ss:Color="#DC2626"/>
   <Interior ss:Color="#FEF2F2" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="#,##0\ &quot;KHR&quot;"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
  </Style>
  <Style ss:ID="sKpiValCount">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="13" ss:Bold="1" ss:Color="#2563EB"/>
   <Interior ss:Color="#EFF6FF" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="#,##0"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
  </Style>
  <Style ss:ID="sKpiValAvg">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="13" ss:Bold="1" ss:Color="#D97706"/>
   <Interior ss:Color="#FFFBEB" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="$#,##0.00"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/>
   </Borders>
  </Style>
  <!-- Table Header -->
  <Style ss:ID="sTh">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#C5A059" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#A37E2C"/>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#87651C"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#A37E2C"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#A37E2C"/>
   </Borders>
  </Style>
  <!-- Table Cells -->
  <Style ss:ID="sTd">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="9.5" ss:Color="#1E293B"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="sTdZebra">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="9.5" ss:Color="#1E293B"/>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="sTdCenter">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="9.5" ss:Color="#1E293B"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="sTdCenterZebra">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="9.5" ss:Color="#1E293B"/>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="sTdCurrency">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="9.5" ss:Bold="1" ss:Color="#0F172A"/>
   <NumberFormat ss:Format="$#,##0.00"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="sTdCurrencyZebra">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="9.5" ss:Bold="1" ss:Color="#0F172A"/>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="$#,##0.00"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="sTdKhr">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="9.5" ss:Color="#475569"/>
   <NumberFormat ss:Format="#,##0\ &quot;KHR&quot;"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="sTdKhrZebra">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="9.5" ss:Color="#475569"/>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="#,##0\ &quot;KHR&quot;"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <!-- Total Summary Row -->
  <Style ss:ID="sTotalLabel">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="10" ss:Bold="1" ss:Color="#78350F"/>
   <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#D97706"/>
    <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3" ss:Color="#D97706"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D97706"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D97706"/>
   </Borders>
  </Style>
  <Style ss:ID="sTotalUsd">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="10.5" ss:Bold="1" ss:Color="#059669"/>
   <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="$#,##0.00"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#D97706"/>
    <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3" ss:Color="#D97706"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D97706"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D97706"/>
   </Borders>
  </Style>
  <Style ss:ID="sTotalKhr">
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="10.5" ss:Bold="1" ss:Color="#DC2626"/>
   <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="#,##0\ &quot;KHR&quot;"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#D97706"/>
    <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3" ss:Color="#D97706"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D97706"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D97706"/>
   </Borders>
  </Style>
 </Styles>

 <Worksheet ss:Name="${lang === 'km' ? 'របាយការណ៍លក់' : 'Sales Report'}">
  <Table ss:ExpandedColumnCount="8" x:FullColumns="1" x:FullRows="1" ss:DefaultRowHeight="20">
   <Column ss:Width="130"/>
   <Column ss:Width="160"/>
   <Column ss:Width="110"/>
   <Column ss:Width="120"/>
   <Column ss:Width="110"/>
   <Column ss:Width="110"/>
   <Column ss:Width="130"/>
   <Column ss:Width="140"/>

   <!-- Banner -->
   <Row ss:Height="36">
    <Cell ss:MergeAcross="7" ss:StyleID="sHeaderBanner">
     <Data ss:Type="String">✦ FASHION STORE — ${lang === 'km' ? 'របាយការណ៍ការលក់ និងការបញ្ជាទិញទំនិញ' : 'SALES &amp; ORDERS EXECUTIVE REPORT'}</Data>
    </Cell>
   </Row>
   <Row ss:Height="22">
    <Cell ss:MergeAcross="7" ss:StyleID="sHeaderSub">
     <Data ss:Type="String">${lang === 'km' ? 'កាលបរិច្ឆេទបង្កើត' : 'Generated on'}: ${dateStr} ${timeStr}  |  ${lang === 'km' ? 'អត្រាប្ដូរប្រាក់' : 'Exchange Rate'}: 1 USD = 4,100 KHR</Data>
    </Cell>
   </Row>
   <Row ss:Height="12"/>

   <!-- Section 1: KPI Summary -->
   <Row ss:Height="24">
    <Cell ss:MergeAcross="7" ss:StyleID="sSectionTitle">
     <Data ss:Type="String">1. ${lang === 'km' ? 'សង្ខេបចំណូល និងការបញ្ជាទិញ' : 'EXECUTIVE REVENUE SUMMARY'}</Data>
    </Cell>
   </Row>
   <Row ss:Height="18">
    <Cell ss:MergeAcross="1" ss:StyleID="sKpiLabel"><Data ss:Type="String">${lang === 'km' ? 'ចំណូលសរុប (USD)' : 'GROSS SALES (USD)'}</Data></Cell>
    <Cell ss:MergeAcross="1" ss:StyleID="sKpiLabel"><Data ss:Type="String">${lang === 'km' ? 'ចំណូលសរុប (KHR)' : 'GROSS SALES (KHR)'}</Data></Cell>
    <Cell ss:MergeAcross="1" ss:StyleID="sKpiLabel"><Data ss:Type="String">${lang === 'km' ? 'ការបញ្ជាទិញសរុប' : 'ORDERS RECORDED'}</Data></Cell>
    <Cell ss:MergeAcross="1" ss:StyleID="sKpiLabel"><Data ss:Type="String">${lang === 'km' ? 'មធ្យមភាគក្នុងមួយ ORDER' : 'AVERAGE ORDER VALUE'}</Data></Cell>
   </Row>
   <Row ss:Height="28">
    <Cell ss:MergeAcross="1" ss:StyleID="sKpiValUsd"><Data ss:Type="Number">${Number(totalRevenue || 0).toFixed(2)}</Data></Cell>
    <Cell ss:MergeAcross="1" ss:StyleID="sKpiValKhr"><Data ss:Type="Number">${totalKhrVal}</Data></Cell>
    <Cell ss:MergeAcross="1" ss:StyleID="sKpiValCount"><Data ss:Type="Number">${totalOrdersCount}</Data></Cell>
    <Cell ss:MergeAcross="1" ss:StyleID="sKpiValAvg"><Data ss:Type="Number">${avgOrderVal}</Data></Cell>
   </Row>
   <Row ss:Height="16"/>

   <!-- Section 2: Category Breakdown -->
   <Row ss:Height="24">
    <Cell ss:MergeAcross="7" ss:StyleID="sSectionTitle">
     <Data ss:Type="String">2. ${lang === 'km' ? 'ចំណែកកាតាឡុកតាមប្រភេទ' : 'CATEGORY CATALOG SHARE'}</Data>
    </Cell>
   </Row>
   <Row ss:Height="22">
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'ប្រភេទផលិតផល' : 'Category'}</Data></Cell>
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'មុខទំនិញ' : 'Items'}</Data></Cell>
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'ភាគរយ' : 'Share %'}</Data></Cell>
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'ចំនួនក្នុងស្តុក' : 'Stock Units'}</Data></Cell>
   </Row>
   ${categoryXmlRows}
   <Row ss:Height="16"/>

   <!-- Section 3: Orders Breakdown -->
   <Row ss:Height="24">
    <Cell ss:MergeAcross="7" ss:StyleID="sSectionTitle">
     <Data ss:Type="String">3. ${lang === 'km' ? 'បញ្ជីការបញ្ជាទិញលម្អិត' : 'ORDER DETAILS'}</Data>
    </Cell>
   </Row>
   <Row ss:Height="24">
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'លេខកូដ' : 'Order Number'}</Data></Cell>
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'អតិថិជន' : 'Customer Name'}</Data></Cell>
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'លេខទូរស័ព្ទ' : 'Phone'}</Data></Cell>
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'វិធីទូទាត់' : 'Payment'}</Data></Cell>
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'ស្ថានភាព' : 'Status'}</Data></Cell>
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'តម្លៃ USD' : 'USD Total'}</Data></Cell>
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'តម្លៃ KHR' : 'KHR Total'}</Data></Cell>
    <Cell ss:StyleID="sTh"><Data ss:Type="String">${lang === 'km' ? 'កាលបរិច្ឆេទ' : 'Date'}</Data></Cell>
   </Row>
   ${orderXmlRows}
   ${orders.length > 0 ? `
   <Row ss:Height="26">
    <Cell ss:MergeAcross="4" ss:StyleID="sTotalLabel"><Data ss:Type="String">${lang === 'km' ? 'សរុបចំណូលរួម (GRAND TOTAL):' : 'GRAND TOTAL:'}</Data></Cell>
    <Cell ss:StyleID="sTotalUsd"><Data ss:Type="Number">${Number(totalRevenue || 0).toFixed(2)}</Data></Cell>
    <Cell ss:StyleID="sTotalKhr"><Data ss:Type="Number">${totalKhrVal}</Data></Cell>
    <Cell ss:StyleID="sTotalLabel"><Data ss:Type="String">—</Data></Cell>
   </Row>` : ''}
  </Table>
  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
   <PageSetup>
    <Layout x:Orientation="Landscape"/>
    <PageMargins x:Bottom="0.5" x:Left="0.5" x:Right="0.5" x:Top="0.5"/>
   </PageSetup>
   <FitToPage/>
   <Print>
    <ValidPrinterInfo/>
    <FitWidth>1</FitWidth>
    <FitHeight>0</FitHeight>
   </Print>
   <Selected/>
   <Panes>
    <Pane>
     <Number>3</Number>
     <ActiveRow>1</ActiveRow>
    </Pane>
   </Panes>
   <ProtectObjects>False</ProtectObjects>
   <ProtectScenarios>False</ProtectScenarios>
  </WorksheetOptions>
 </Worksheet>
</Workbook>`;

    const blob = new Blob([excelXml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify(t.reports.excelSuccessMsg, 'success');
  };

  const printReport = () => {
    notify(t.reports.printPreparingMsg, 'info');
    const now = new Date();
    const dateStr = now.toLocaleDateString();
    const timeStr = now.toLocaleTimeString();

    const printWin = window.open('', '_blank', 'width=950,height=720');
    if (!printWin) {
      window.print();
      return;
    }

    const orderRowsHtml = orders.length > 0 ? orders.map((o) => `
      <tr>
        <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-weight: 700;">${escapeXml(o.num || '')}</td>
        <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0;">${escapeXml(o.customer?.name || (lang === 'km' ? 'អតិថិជនទូទៅ' : 'Customer'))}</td>
        <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${escapeXml(o.customer?.phone || '—')}</td>
        <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${escapeXml(o.payment || 'COD')}</td>
        <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">
          <span style="display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #ecfdf5; color: #059669;">
            ${escapeXml((o.status || 'PENDING').toUpperCase())}
          </span>
        </td>
        <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 700;">${formatUSD(o.total || 0)}</td>
        <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: right; color: #64748b;">${formatKHR(o.total || 0)}</td>
        <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-size: 11px;">${escapeXml(o.date || '')}</td>
      </tr>
    `).join('') : `
      <tr>
        <td colspan="8" style="padding: 24px; text-align: center; color: #94a3b8; font-style: italic;">
          ${lang === 'km' ? 'មិនទាន់មានការបញ្ជាទិញដែលបានកត់ត្រានៅឡើយទេ' : 'No orders recorded yet'}
        </td>
      </tr>
    `;

    const catRowsHtml = categoryStats.map((item) => {
      const catLabel = item.cat === "Men's" ? (lang === 'km' ? 'បុរស' : "Men's") 
        : item.cat === "Women's" ? (lang === 'km' ? 'នារី' : "Women's") 
        : item.cat === 'Kids' ? (lang === 'km' ? 'កុមារ' : 'Kids') 
        : item.cat === 'Shoes' ? (lang === 'km' ? 'ស្បែកជើង' : 'Shoes') 
        : (lang === 'km' ? 'គ្រឿងតុបតែង' : item.cat);
      return `
        <tr>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-weight: 700;">${escapeXml(catLabel)}</td>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${item.count}</td>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${item.pct}%</td>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${item.units}</td>
        </tr>
      `;
    }).join('');

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8"/>
        <title>Fashion Store Sales Report - ${dateStr}</title>
        <style>
          @page { size: landscape; margin: 12mm; }
          body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 20px; color: #1e293b; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 16px; border-bottom: 3px solid #c5a059; margin-bottom: 20px; }
          .brand { font-size: 24px; font-weight: 800; color: #0f172a; letter-spacing: 1px; }
          .brand span { color: #c5a059; }
          .meta { font-size: 12px; color: #64748b; text-align: right; }
          .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 24px; }
          .kpi-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 16px; }
          .kpi-label { font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px; }
          .kpi-val { font-size: 18px; font-weight: 800; color: #0f172a; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 12px; }
          th { background: #1e293b; color: #ffffff; padding: 10px; text-align: left; font-size: 11.5px; font-weight: 700; }
          th.center { text-align: center; }
          th.right { text-align: right; }
          .section-title { font-size: 14px; font-weight: 800; color: #0f172a; margin: 0 0 10px; padding-bottom: 4px; border-bottom: 1.5px solid #c5a059; }
          .footer-sign { display: flex; justify-content: space-between; margin-top: 40px; padding-top: 20px; }
          .sign-box { width: 220px; text-align: center; border-top: 1px solid #94a3b8; padding-top: 8px; font-size: 12px; font-weight: 700; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">✦ FASHION <span>STORE</span></div>
            <div style="font-size: 13px; color: #64748b; margin-top: 4px;">
              ${lang === 'km' ? 'របាយការណ៍ការលក់ និងចំណូលសរុបប្រចាំហាង' : 'Storefront Sales, Revenue & Order Lifecycle Report'}
            </div>
          </div>
          <div class="meta">
            <div><strong>${lang === 'km' ? 'កាលបរិច្ឆេទ' : 'Date'}:</strong> ${dateStr} ${timeStr}</div>
            <div><strong>${lang === 'km' ? 'អត្រាប្ដូរប្រាក់' : 'Rate'}:</strong> 1 USD = 4,100 KHR</div>
            <div><strong>Admin:</strong> ${escapeXml(user?.name || 'AdminStore')}</div>
          </div>
        </div>

        <div class="kpi-row">
          <div class="kpi-card">
            <div class="kpi-label">${lang === 'km' ? 'ចំណូលសរុប (USD)' : 'Gross Sales (USD)'}</div>
            <div class="kpi-val" style="color: #059669;">${formatUSD(totalRevenue)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${lang === 'km' ? 'ចំណូលសរុប (KHR)' : 'Gross Sales (KHR)'}</div>
            <div class="kpi-val" style="color: #dc2626;">${formatKHR(totalRevenue)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${lang === 'km' ? 'ការបញ្ជាទិញសរុប' : 'Orders Recorded'}</div>
            <div class="kpi-val" style="color: #2563eb;">${orders.length}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${lang === 'km' ? 'មធ្យមភាគក្នុងមួយ Order' : 'Avg Order Value'}</div>
            <div class="kpi-val" style="color: #d97706;">${orders.length ? formatUSD(totalRevenue / orders.length) : '$0.00'}</div>
          </div>
        </div>

        <div class="section-title">1. ${lang === 'km' ? 'ចំណែកកាតាឡុកតាមប្រភេទ' : 'Catalog Share by Category'}</div>
        <table>
          <thead>
            <tr>
              <th>${lang === 'km' ? 'ប្រភេទ' : 'Category'}</th>
              <th class="center">${lang === 'km' ? 'មុខទំនិញ' : 'Items'}</th>
              <th class="center">${lang === 'km' ? 'ភាគរយ' : 'Share %'}</th>
              <th class="center">${lang === 'km' ? 'ចំនួនក្នុងស្តុក' : 'Stock Units'}</th>
            </tr>
          </thead>
          <tbody>
            ${catRowsHtml}
          </tbody>
        </table>

        <div class="section-title">2. ${lang === 'km' ? 'បញ្ជីការបញ្ជាទិញលម្អិត' : 'Order Transactions'}</div>
        <table>
          <thead>
            <tr>
              <th>${lang === 'km' ? 'លេខកូដ' : 'Order #'}</th>
              <th>${lang === 'km' ? 'អតិថិជន' : 'Customer'}</th>
              <th class="center">${lang === 'km' ? 'ទូរស័ព្ទ' : 'Phone'}</th>
              <th class="center">${lang === 'km' ? 'ទូទាត់' : 'Payment'}</th>
              <th class="center">${lang === 'km' ? 'ស្ថានភាព' : 'Status'}</th>
              <th class="right">${lang === 'km' ? 'តម្លៃ USD' : 'USD'}</th>
              <th class="right">${lang === 'km' ? 'តម្លៃ KHR' : 'KHR'}</th>
              <th class="center">${lang === 'km' ? 'កាលបរិច្ឆេទ' : 'Date'}</th>
            </tr>
          </thead>
          <tbody>
            ${orderRowsHtml}
          </tbody>
          ${orders.length > 0 ? `
          <tfoot>
            <tr style="background: #fef3c7; font-weight: 800;">
              <td colspan="5" style="padding: 10px; text-align: right;">${lang === 'km' ? 'សរុបចំណូលរួម (GRAND TOTAL):' : 'GRAND TOTAL:'}</td>
              <td style="padding: 10px; text-align: right; color: #059669;">${formatUSD(totalRevenue)}</td>
              <td style="padding: 10px; text-align: right; color: #dc2626;">${formatKHR(totalRevenue)}</td>
              <td></td>
            </tr>
          </tfoot>` : ''}
        </table>

        <div class="footer-sign">
          <div class="sign-box">${lang === 'km' ? 'អ្នករៀបចំរបាយការណ៍' : 'Prepared By'}</div>
          <div class="sign-box">${lang === 'km' ? 'ប្រធានគណនេយ្យ / ហិរញ្ញវត្ថុ' : 'Approved By'}</div>
        </div>
      </body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
    }, 450);
  };

  const exportCsv = () => {
    const headers = ['Order Number', 'Customer', 'Phone', 'Payment', 'Status', 'USD', 'KHR', 'Date'];
    const rows = orders.map((o) => [
      `"${o.num}"`,
      `"${o.customer?.name || 'Customer'}"`,
      `"${o.customer?.phone || ''}"`,
      `"${o.payment || ''}"`,
      `"${o.status || 'pending'}"`,
      Number(o.total || 0).toFixed(2),
      Math.round(Number(o.total || 0) * 4100),
      `"${o.date || ''}"`,
    ]);
    const csv = `data:text/csv;charset=utf-8,\uFEFF${[headers.join(','), ...rows.map((r) => r.join(','))].join('\n')}`;
    const link = document.createElement('a');
    link.href = encodeURI(csv);
    link.download = `fashion_store_reports_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    notify('Sales report CSV exported 📊', 'success');
  };

  // Automatically downscale and compress mobile camera photos (which can be 10MB+) to sharp, lightweight JPEG (<200KB)
  const processAndCompressImage = (file, maxDim = 800, quality = 0.85) => {
    return new Promise((resolve) => {
      if (!file || typeof window === 'undefined' || !window.FileReader) {
        resolve({ file, dataUrl: null });
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => resolve({ file, dataUrl: null });
      reader.onload = (e) => {
        const rawDataUrl = e.target?.result;
        if (!rawDataUrl) {
          resolve({ file, dataUrl: null });
          return;
        }

        const img = new Image();
        img.onerror = () => resolve({ file, dataUrl: rawDataUrl });
        img.onload = () => {
          try {
            let width = img.width;
            let height = img.height;

            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve({ file, dataUrl: rawDataUrl });
              return;
            }

            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, width, height);

            const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);

            canvas.toBlob(
              (blob) => {
                if (blob) {
                  const compressedFile = new File([blob], `avatar_${Date.now()}.jpg`, {
                    type: 'image/jpeg',
                    lastModified: Date.now(),
                  });
                  resolve({ file: compressedFile, dataUrl: compressedDataUrl });
                } else {
                  resolve({ file, dataUrl: compressedDataUrl });
                }
              },
              'image/jpeg',
              quality
            );
          } catch {
            resolve({ file, dataUrl: rawDataUrl });
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAvatarFileSelect = async (e) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setSavingProfile(true);
    notify(lang === 'km' ? 'កំពុងដំណើរការ និងកាត់បន្ថយទំហំរូបថត… ⏳' : 'Optimizing and uploading photo… ⏳', 'info', 2000);

    try {
      // 1. Client-side auto-compression (handles large iPhone/Android 12MP/48MP photos seamlessly)
      const { file: optimizedFile, dataUrl: previewDataUrl } = await processAndCompressImage(rawFile, 800, 0.85);

      if (previewDataUrl) {
        setAvatarPreview(previewDataUrl);
        setAdminProfileForm((prev) => ({ ...prev, avatar: previewDataUrl }));
        try {
          localStorage.setItem('fs_admin_avatar_backup', previewDataUrl);
        } catch (_) {}
      }

      // 2. Upload optimized file via api.upload (multipart/form-data)
      const formData = new FormData();
      formData.append('avatar', optimizedFile || rawFile);

      const uploadRes = await api.upload('/user/avatar', formData);
      setSavingProfile(false);

      if (uploadRes.ok && (uploadRes.data?.data?.avatar_url || uploadRes.data?.data?.user)) {
        const serverUrl = resolveAvatarUrl(uploadRes.data.data.avatar_url || uploadRes.data.data.user?.avatar_url || uploadRes.data.data.user?.avatar);
        const finalUrl = serverUrl || previewDataUrl;
        const updatedUser = uploadRes.data.data.user || { ...user, avatar: finalUrl, avatar_url: finalUrl };
        const currentToken = localStorage.getItem(KEYS.TOKEN);
        setAuth(currentToken, updatedUser);
        setUser(updatedUser);
        setAvatarPreview(finalUrl);
        setAdminProfileForm((prev) => ({ ...prev, avatar: finalUrl }));
        setAvatarFile(null);
        try {
          localStorage.setItem('fs_admin_avatar_backup', previewDataUrl || finalUrl);
        } catch (_) {}
        notify(lang === 'km' ? 'រូបភាព Profile របស់អ្នកត្រូវបានផ្ទុកឡើង និងរក្សាទុកជោគជ័យ! ✨' : 'Admin avatar photo uploaded and saved successfully! ✨', 'success');
        fetchUsers();
      } else {
        // Even if server is temporarily unreachable, preserve the optimized local photo so user never loses it
        if (previewDataUrl) {
          const updatedUser = { ...user, avatar: previewDataUrl, avatar_url: previewDataUrl };
          const currentToken = localStorage.getItem(KEYS.TOKEN);
          setAuth(currentToken, updatedUser);
          setUser(updatedUser);
          notify(lang === 'km' ? 'បានរក្សាទុករូបថត Profile ក្នុងឧបករណ៍ជោគជ័យ! ✨' : 'Avatar saved to profile locally! ✨', 'success');
        } else {
          notify(uploadRes.data?.message || (lang === 'km' ? 'មិនអាចផ្ទុកឡើងរូបថតបានទេ' : 'Failed to upload profile photo.'), 'error');
        }
      }
    } catch (err) {
      setSavingProfile(false);
      notify(lang === 'km' ? 'មានបញ្ហាកំឡុងពេលផ្ទុកឡើងរូបភាព' : 'An error occurred during photo upload.', 'error');
    }
  };

  const handleSelectPresetAvatar = async (url) => {
    setAvatarFile(null);
    setAvatarPreview(url);
    setAdminProfileForm((prev) => ({ ...prev, avatar: url }));

    // Instant save to server so it is completely effortless
    try {
      notify('Applying preset avatar… ⏳', 'info', 1000);
      const res = await api.patch('/user', { avatar: url });
      if (res.ok && res.data?.data) {
        const updatedUser = res.data.data;
        const currentToken = localStorage.getItem(KEYS.TOKEN);
        setAuth(currentToken, updatedUser);
        setUser(updatedUser);
        notify('Admin avatar updated to preset! ✨', 'success', 2000);
        fetchUsers();
      }
    } catch (_) {}
  };

  const handleSaveAdminProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);

    try {
      const backupAvatar = typeof localStorage !== 'undefined' ? localStorage.getItem('fs_admin_avatar_backup') : '';
      let finalAvatarUrl = adminProfileForm.avatar || backupAvatar || user?.avatar_url || user?.avatar || '';

      // 1. If an image file was picked from local device, upload it with api.upload
      if (avatarFile) {
        const formData = new FormData();
        formData.append('avatar', avatarFile);
        const uploadRes = await api.upload('/user/avatar', formData);
        if (uploadRes.ok && uploadRes.data?.data?.avatar_url) {
          finalAvatarUrl = resolveAvatarUrl(uploadRes.data.data.avatar_url);
        }
      }

      // 2. Update user profile fields (name, email, phone, avatar)
      const res = await api.patch('/user', {
        name: adminProfileForm.name,
        email: adminProfileForm.email,
        phone: adminProfileForm.phone,
        avatar: finalAvatarUrl,
      });

      setSavingProfile(false);

      if (res.ok && res.data?.data) {
        const updatedUser = res.data.data;
        const currentToken = localStorage.getItem(KEYS.TOKEN);
        const resolvedUser = {
          ...updatedUser,
          avatar: resolveAvatarUrl(updatedUser.avatar || finalAvatarUrl),
          avatar_url: resolveAvatarUrl(updatedUser.avatar_url || updatedUser.avatar || finalAvatarUrl),
        };
        setAuth(currentToken, resolvedUser);
        setUser(resolvedUser);
        setAvatarPreview(resolvedUser.avatar_url || resolvedUser.avatar || finalAvatarUrl);
        setAvatarFile(null);
        notify(lang === 'km' ? 'បានរក្សាទុកព័ត៌មាន Profile ជោគជ័យ! ✨' : 'Admin profile & avatar updated successfully! ✨', 'success');
        fetchUsers();
      } else {
        const err = res.data?.errors ? Object.values(res.data.errors).flat()[0] : null;
        notify(err || res.data?.message || 'Could not update profile.', 'error');
      }
    } catch (err) {
      setSavingProfile(false);
      notify('An error occurred while saving profile.', 'error');
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (!passwordForm.password) {
      notify('Please enter a new password.', 'error');
      return;
    }
    if (passwordForm.password.length < 6) {
      notify('New password must be at least 6 characters.', 'error');
      return;
    }
    if (passwordForm.password !== passwordForm.password_confirmation) {
      notify('New password and confirmation do not match.', 'error');
      return;
    }

    setSavingPassword(true);
    const res = await api.post('/user/change-password', passwordForm);
    setSavingPassword(false);

    if (res.ok) {
      notify('Password changed successfully! 🔒', 'success');
      setPasswordForm({
        current_password: '',
        password: '',
        password_confirmation: '',
      });
    } else {
      const err = res.data?.errors ? Object.values(res.data.errors).flat()[0] : null;
      notify(err || res.data?.message || 'Could not change password.', 'error');
    }
  };

  const handleSaveStoreSettings = (e) => {
    e.preventDefault();
    setSavingStore(true);
    try {
      localStorage.setItem('cs_store_settings', JSON.stringify(storeSettings));
      setTimeout(() => {
        setSavingStore(false);
        notify('Store configurations saved successfully! 🏪', 'success');
      }, 300);
    } catch {
      setSavingStore(false);
      notify('Could not save store settings.', 'error');
    }
  };

  const handleSaveFooter = (e) => {
    e.preventDefault();
    setSavingFooter(true);
    try {
      const currentCms = getSiteCms();
      saveSiteCms({ ...currentCms, footer: footerCms });
      setTimeout(() => {
        setSavingFooter(false);
        notify(lang === 'km' ? 'បានរក្សាទុក Footer ដោយជោគជ័យ! 🎉' : 'Footer settings saved successfully! 🎉', 'success');
      }, 300);
    } catch {
      setSavingFooter(false);
      notify(lang === 'km' ? 'មិនអាចរក្សាទុក Footer បានទេ។' : 'Could not save footer settings.', 'error');
    }
  };

  const handleSaveHero = (e) => {
    e.preventDefault();
    setSavingHero(true);
    try {
      const currentCms = getSiteCms();
      saveSiteCms({ ...currentCms, hero: heroCms });
      setTimeout(() => {
        setSavingHero(false);
        notify(lang === 'km' ? 'បានរក្សាតុក Hero Banner ដោយជោគជ័យ!' : 'Hero Banner saved!', 'success');
      }, 300);
    } catch {
      setSavingHero(false);
      notify(lang === 'km' ? 'មិនអាចរក្សាតុក Hero បានតែ។' : 'Could not save Hero.', 'error');
    }
  };

  const handleSaveCraft = (e) => {
    e.preventDefault();
    setSavingCraft(true);
    try {
      const currentCms = getSiteCms();
      saveSiteCms({ ...currentCms, craft: craftCms });
      setTimeout(() => {
        setSavingCraft(false);
        notify(lang === 'km' ? 'បានរក្សាទុកផ្នែក "The Art of Fashion" ដោយជោគជ័យ! 🎉' : '"The Art of Fashion" section saved! 🎉', 'success');
      }, 300);
    } catch {
      setSavingCraft(false);
      notify(lang === 'km' ? 'មិនអាចរក្សាទុកបានទេ។' : 'Could not save.', 'error');
    }
  };

  const handleSaveContact = (e) => {
    e.preventDefault();
    setSavingContact(true);
    try {
      const currentCms = getSiteCms();
      saveSiteCms({ ...currentCms, contact: contactCms });
      setTimeout(() => {
        setSavingContact(false);
        notify(lang === 'km' ? 'បានរក្សាទុកព័ត៌មានទំនាក់ទំនងដោយជោគជ័យ! 🎉' : 'Contact info saved! 🎉', 'success');
      }, 300);
    } catch {
      setSavingContact(false);
      notify(lang === 'km' ? 'មិនអាចរក្សាទុកបានទេ។' : 'Could not save.', 'error');
    }
  };

  if (!adminAuthorized) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'var(--bg)' }}>
        <div style={{ maxWidth: 420, width: '100%', background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 20, padding: 32, textAlign: 'center' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🔐</div>
          <h2 style={{ marginBottom: 8 }}>Admin Access Required</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 22 }}>
            Please sign in with an Administrator account (`AdminStore`) to access the Fashion Store Admin Dashboard.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button type="button" className="btn btn-outline" onClick={() => onNavigate('/')}>
              ← Storefront
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('/admin/login')}>
              Sign In as Admin →
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`react-admin-shell ${mobileSidebarOpen ? 'mobile-sidebar-open' : ''}`}>
      {/* Mobile Drawer Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="admin-mobile-drawer-backdrop"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Desktop fixed left, Mobile off-canvas drawer) */}
      <aside className={`react-admin-sidebar ${mobileSidebarOpen ? 'is-open' : ''}`}>
        <div className="sidebar-brand">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div className="brand-logo">Fashion Store</div>
              <div className="brand-sub">{t.sidebar.brandSub}</div>
            </div>
            <button
              type="button"
              className="admin-mobile-drawer-close"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Close menu"
            >
              ✕
            </button>
          </div>
        </div>

        <nav className="sidebar-nav">
          {sidebarTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`react-nav-item ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => {
                setActiveTab(tab.id);
                setMobileSidebarOpen(false);
              }}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        <div style={{ padding: 16, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button type="button" className="btn btn-accent btn-sm btn-full" onClick={() => onNavigate('/')}>
            ↗ {t.sidebar.viewStorefront}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-full"
            style={{ color: 'rgba(255,255,255,0.75)' }}
            onClick={() => {
              clearAuth();
              onNavigate('/admin/login');
            }}
          >
            {t.sidebar.signOut} ({user?.name})
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="react-admin-main">
        <header className="react-admin-topbar">
          <div className="admin-topbar-left">
            {/* Mobile Menu Icon Button */}
            <button
              type="button"
              className="admin-mobile-menu-btn"
              onClick={() => setMobileSidebarOpen((prev) => !prev)}
              aria-label={lang === 'km' ? 'ម៉ឺនុយ' : 'Menu'}
              title={lang === 'km' ? 'ម៉ឺនុយ' : 'Menu'}
            >
              <MenuIcon size={18} />
            </button>

            <div className="admin-topbar-heading">
              <div className="admin-topbar-breadcrumb">
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', color: 'var(--accent)' }}>
                  {t.topbar.console}
                </span>
                <span style={{ color: 'var(--border)' }}>/</span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {sidebarTabs.find((x) => x.id === activeTab)?.label}
                </span>
              </div>
              <h1 className="admin-topbar-title">
                {sidebarTabs.find((x) => x.id === activeTab)?.label}
              </h1>
            </div>
          </div>

          <div className="admin-topbar-right">
            {/* 1. Language Switcher (KM / EN) with Crisp Vector Flags */}
            <div className="admin-topbar-lang">
              <button
                type="button"
                className={`admin-lang-btn ${lang === 'km' ? 'is-active' : ''}`}
                onClick={() => handleLangChange('km')}
                title="ប្ដូរទៅភាសាខ្មែរ (Khmer)"
              >
                <CambodiaFlagIcon size={16} />
                <span>ខ្មែរ</span>
              </button>
              <button
                type="button"
                className={`admin-lang-btn ${lang === 'en' ? 'is-active' : ''}`}
                onClick={() => handleLangChange('en')}
                title="Switch to English"
              >
                <UkFlagIcon size={16} />
                <span>EN</span>
              </button>
            </div>

            {/* 2. Admin Profile Pill */}
            <button
              type="button"
              className={`admin-topbar-profile-btn ${activeTab === 'settings' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('settings')}
              title={t.topbar.profileHint}
              aria-label={user?.name || 'Admin'}
            >
              <img
                src={resolveAvatarUrl(avatarPreview || user?.avatar_url || user?.avatar) || '/avatars/admin_avatar.jpg'}
                alt={user?.name || 'Admin'}
                className="admin-profile-avatar"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/avatars/admin_avatar.jpg';
                }}
              />
              <span className="admin-profile-name">{user?.name || 'Admin'}</span>
              <span className="admin-profile-gear">⚙️</span>
            </button>

            {/* 3. Luxury Theme Toggle Icon Button (Icon Only, No Text) */}
            <button
              type="button"
              className="admin-topbar-theme-btn"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
            </button>

            {/* 4. Luxury Add New Product Pill */}
            <button
              type="button"
              className="admin-topbar-add-btn"
              onClick={() => {
                setEditingProduct(null);
                setModalOpen(true);
              }}
              title={t.topbar.addNewProduct}
              aria-label={t.topbar.addNewProduct}
            >
              <span className="admin-add-icon">+</span>
              <span className="admin-add-label">{t.topbar.addNewProduct}</span>
            </button>
          </div>
        </header>

        {/* Mobile Responsive Icon Menu Bar (Only visible on mobile phones) */}
        <div className="admin-mobile-icon-strip" role="tablist" aria-label="Admin Navigation Tabs">
          {sidebarTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`admin-mobile-icon-btn ${isActive ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                title={tab.label}
                aria-label={tab.label}
                aria-selected={isActive}
                role="tab"
              >
                <span className="admin-tab-emoji">{tab.icon}</span>
              </button>
            );
          })}
        </div>

        <div className="react-admin-body">
          {/* ── 1. OVERVIEW ── */}
          {activeTab === 'overview' && (
            <div>
              {/* Luxury Welcome Hero Banner */}
              <div className="admin-hero-banner">
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 6 }}>
                    {t.overview.heroLiveTag}
                  </div>
                  <h2 className="admin-hero-title">
                    {t.overview.heroWelcome}, <em>{user?.name || 'AdminStore'}</em> ✨
                  </h2>
                  <p className="admin-hero-sub">
                    {t.overview.heroSub}
                  </p>
                </div>
                <div className="admin-hero-actions">
                  <button
                    type="button"
                    className="admin-hero-btn is-gold"
                    onClick={() => {
                      setEditingProduct(null);
                      setModalOpen(true);
                    }}
                  >
                    <span>{t.overview.heroNewProduct}</span>
                  </button>
                  <button
                    type="button"
                    className="admin-hero-btn"
                    onClick={() => setActiveTab('products')}
                  >
                    <span>{t.overview.heroLayout}</span>
                  </button>
                  <button
                    type="button"
                    className="admin-hero-btn"
                    onClick={() => setActiveTab('orders')}
                  >
                    <span>{t.overview.heroOrders} ({orders.length})</span>
                  </button>
                  <button
                    type="button"
                    className="admin-hero-btn"
                    onClick={() => onNavigate('/')}
                  >
                    <span>{t.overview.heroViewStore}</span>
                  </button>
                </div>
              </div>

              {/* 4 Modern KPI Metric Cards */}
              <div className="react-kpi-grid">
                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.overview.grossRevenue}</span>
                    <div className="admin-kpi-icon-wrap">💰</div>
                  </div>
                  <div className="admin-kpi-val">{formatUSD(totalRevenue)}</div>
                  <div className="admin-kpi-sub">{formatKHR(totalRevenue)}</div>
                  <div style={{ marginTop: 10 }}>
                    <span className="admin-kpi-trend">{t.overview.grossRevenueTrend}</span>
                  </div>
                </div>

                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.overview.customerOrders}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#2563eb', borderColor: 'rgba(59, 130, 246, 0.25)' }}>
                      📦
                    </div>
                  </div>
                  <div className="admin-kpi-val">{orders.length}</div>
                  <div className="admin-kpi-sub" style={{ color: orderCounts.pending > 0 ? '#d97706' : 'var(--text-muted)' }}>
                    {orderCounts.pending} {t.overview.pendingFulfillment}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <span className="admin-kpi-trend" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
                      {orders.length ? `${Math.round((orders.filter(o => o.status === 'delivered').length / (orders.length || 1)) * 100)}% ${t.overview.completedFulfillment}` : t.overview.allCaughtUp}
                    </span>
                  </div>
                </div>

                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.overview.productCatalog}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(236, 72, 153, 0.12)', color: '#db2777', borderColor: 'rgba(236, 72, 153, 0.25)' }}>
                      👗
                    </div>
                  </div>
                  <div className="admin-kpi-val">{products.length}</div>
                  <div className="admin-kpi-sub">
                    {t.overview.inScrollAndNormal.replace('{scroll}', scrollCount).replace('{normal}', normalCount)}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <span className="admin-kpi-trend" style={{ background: '#fdf2f8', color: '#be185d' }}>
                      {products.filter(p => p.isNew).length} {t.overview.newArrivals}
                    </span>
                  </div>
                </div>

                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.overview.inventoryUnits}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#059669', borderColor: 'rgba(16, 185, 129, 0.25)' }}>
                      🏷️
                    </div>
                  </div>
                  <div className="admin-kpi-val">{products.reduce((s, p) => s + (Number(p.stock) || 0), 0)}</div>
                  <div className="admin-kpi-sub">
                    {products.filter((p) => (Number(p.stock) || 0) <= 5).length} {t.overview.itemsLowStock}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <span className="admin-kpi-trend">
                      {t.overview.inStockRate}
                    </span>
                  </div>
                </div>
              </div>

              {/* Analytics: Weekly Sales Performance & Leaderboard */}
              <div className="admin-analytics-grid">
                {/* Visual Weekly Sales Bar Chart */}
                <div className="admin-chart-card">
                  <div className="admin-chart-head">
                    <div>
                      <h3 className="admin-chart-title">{t.overview.weeklySalesTitle}</h3>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.overview.weeklySalesSub}</div>
                    </div>
                    <div className="admin-chart-legend">
                      <span><span className="admin-chart-legend-dot" style={{ background: 'var(--accent)' }} /> {t.overview.revenueLegend}</span>
                    </div>
                  </div>

                  <div className="admin-bar-chart">
                    {weeklySalesData.map((d) => (
                      <div key={d.day} className="admin-bar-col">
                        <div className="admin-bar-tooltip">
                          ${d.revenue} · {d.orders} {lang === 'km' ? 'កុម្ម៉ង់' : 'orders'}
                        </div>
                        <div className="admin-bar-fill" style={{ height: d.height }} />
                        <span className="admin-bar-label">{d.day}</span>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--text-muted)', paddingTop: 6 }}>
                    <span>{t.overview.peakDay}: <strong>{lang === 'km' ? 'ថ្ងៃសុក្រ ($1,040)' : 'Friday ($1,040)'}</strong></span>
                    <span>{t.overview.avgDailySales}: <strong>$745</strong></span>
                  </div>
                </div>

                {/* Top Selling Products Leaderboard */}
                <div className="admin-leaderboard-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h3 className="admin-chart-title">{t.overview.topSellingTitle}</h3>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: 12, padding: '2px 8px' }}
                      onClick={() => setActiveTab('products')}
                    >
                      {t.overview.viewAll}
                    </button>
                  </div>

                  <div>
                    {topSellingProducts.map((p, idx) => (
                      <div key={p.sku} className="admin-leader-item">
                        <div className={`admin-rank-badge ${idx === 0 ? 'rank-1' : idx === 1 ? 'rank-2' : idx === 2 ? 'rank-3' : 'rank-default'}`}>
                          {idx + 1}
                        </div>
                        <img src={p.image} alt={p.name} className="admin-leader-img" />
                        <div className="admin-leader-info">
                          <div className="admin-leader-name">{p.name}</div>
                          <div className="admin-leader-cat">{p.cat} · {formatUSD(p.price)}</div>
                        </div>
                        <div className="admin-leader-stats">
                          <div className="admin-leader-revenue">{formatUSD((p.sales || 20) * p.price)}</div>
                          <div className="admin-leader-qty">{p.sales || 20} {t.overview.sold}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recent Orders Card */}
              <div className="react-card" style={{ marginTop: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>{t.overview.recentOrdersTitle}</h3>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.overview.recentOrdersSub}</div>
                  </div>
                  <button
                    type="button"
                    className="btn-luxury-action-pill is-outline"
                    onClick={() => setActiveTab('orders')}
                  >
                    {t.overview.viewAllOrders.replace('{count}', orders.length)}
                  </button>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table className="react-table">
                    <thead>
                      <tr>
                        <th>{t.overview.colOrder}</th>
                        <th>{t.overview.colCustomer}</th>
                        <th>{t.overview.colItems}</th>
                        <th>{t.overview.colTotal}</th>
                        <th>{t.overview.colPayment}</th>
                        <th>{t.overview.colStatus}</th>
                        <th>{t.overview.colAction}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 5).map((o) => (
                        <tr key={o.num}>
                          <td><strong>{o.num}</strong></td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div style={{
                                width: 28,
                                height: 28,
                                borderRadius: '50%',
                                background: 'rgba(201, 169, 110, 0.2)',
                                color: 'var(--accent-dark)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 12,
                                fontWeight: 700,
                              }}>
                                {(o.customer?.name || 'C')[0].toUpperCase()}
                              </div>
                              <div>
                                <div style={{ fontWeight: 600 }}>{o.customer?.name}</div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{o.customer?.phone}</div>
                              </div>
                            </div>
                          </td>
                          <td>{(o.products || []).map((p) => `${p.name} ×${p.qty}`).join(', ')}</td>
                          <td>
                            <div style={{ fontWeight: 800 }}>{formatUSD(o.total)}</div>
                            <div style={{ fontSize: 11, color: '#059669', fontWeight: 600 }}>{formatKHR(o.total)}</div>
                          </td>
                          <td>
                            <span style={{
                              padding: '4px 10px',
                              borderRadius: 999,
                              fontSize: 11,
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              background: o.payment?.toLowerCase().includes('bakong') ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                              color: o.payment?.toLowerCase().includes('bakong') ? '#dc2626' : '#059669',
                              border: o.payment?.toLowerCase().includes('bakong') ? '1px solid rgba(239, 68, 68, 0.25)' : '1px solid rgba(16, 185, 129, 0.25)',
                            }}>
                              {o.payment || 'Bakong KHQR'}
                            </span>
                          </td>
                          <td>
                            <span className="badge badge-gold" style={{ borderRadius: 999, padding: '4px 10px', fontSize: 11 }}>
                              {o.status === 'delivered' ? (lang === 'km' ? 'បានដឹក & Paid' : 'Delivered') : o.status === 'shipped' ? (lang === 'km' ? 'កំពុងដឹកជញ្ជូន' : 'Shipped') : (lang === 'km' ? 'រង់ចាំទទួល' : 'Pending')}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="table-action-pill is-receipt"
                              onClick={() => setReceiptOrder(o)}
                            >
                              {t.overview.receiptBtn}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}


          {/* ── 2. PRODUCTS & STOREFRONT GRID BOXES ── */}
          {activeTab === 'products' && (
            <div>
              {/* Storefront Product Box Layout Controller */}
              <div className="storefront-layout-card">
                <div className="storefront-layout-head">
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 4px', color: 'var(--text-primary)' }}>
                      {t.products.layoutTitle}
                    </h3>
                    <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: 0 }}>
                      {t.products.layoutSub}
                    </p>
                  </div>
                  <div className="layout-preset-group">
                    <button
                      type="button"
                      className={`layout-preset-pill ${layout.showScrollBox && layout.showNormalGrid ? 'is-active' : ''}`}
                      onClick={() => applyLayoutPreset('both')}
                    >
                      {t.products.btnShowBoth}
                    </button>
                    <button
                      type="button"
                      className={`layout-preset-pill ${layout.showScrollBox && !layout.showNormalGrid ? 'is-active' : ''}`}
                      onClick={() => applyLayoutPreset('scroll_only')}
                    >
                      {t.products.btnScrollOnly}
                    </button>
                    <button
                      type="button"
                      className={`layout-preset-pill ${!layout.showScrollBox && layout.showNormalGrid ? 'is-active' : ''}`}
                      onClick={() => applyLayoutPreset('normal_only')}
                    >
                      {t.products.btnNormalOnly}
                    </button>
                    <button
                      type="button"
                      className="layout-preset-pill is-reset"
                      onClick={() => {
                        setLayout(resetStorefrontLayout());
                        notify(lang === 'km' ? 'បានកំណត់ទម្រង់ប្រអប់ឡើងវិញ។' : 'Storefront box layout reset to defaults.', 'default');
                      }}
                    >
                      {t.products.btnReset}
                    </button>
                  </div>
                </div>

                <div className="layout-boxes-grid">
                  <div className={`layout-box-panel ${!layout.showScrollBox ? 'is-disabled' : 'is-scroll-active'}`}>
                    <div className="layout-box-top">
                      <label className="luxury-toggle-label">
                        <input
                          type="checkbox"
                          className="luxury-toggle-checkbox"
                          checked={layout.showScrollBox}
                          onChange={(e) => updateLayout({ showScrollBox: e.target.checked })}
                        />
                        <span className="luxury-toggle-slider" />
                        <span className="luxury-toggle-text">{t.products.scrollBoxLabel}</span>
                      </label>
                      <span className="badge badge-gold" style={{ borderRadius: 999, padding: '4px 10px', fontSize: 11.5 }}>
                        {t.products.itemsCount.replace('{count}', scrollCount)}
                      </span>
                    </div>
                    <div className="layout-fields-row">
                      <div>
                        <label className="layout-field-label">{t.products.eyebrowLabel}</label>
                        <input
                          className="form-control luxury-input-pill"
                          value={getDisplayScrollEyebrow()}
                          onChange={(e) => updateLayout({ scrollEyebrow: e.target.value })}
                          placeholder={lang === 'km' ? t.products.defaultScrollEyebrow : 'Featured Collection'}
                        />
                      </div>
                      <div>
                        <label className="layout-field-label">{t.products.sectionTitle}</label>
                        <input
                          className="form-control luxury-input-pill"
                          value={getDisplayScrollTitle()}
                          onChange={(e) => updateLayout({ scrollTitle: e.target.value })}
                          placeholder={lang === 'km' ? t.products.defaultScrollTitle : 'New Arrivals'}
                        />
                      </div>
                    </div>
                    <div className="layout-box-actions">
                      <button type="button" className="layout-action-pill" onClick={() => handleBatchBoxPlacement('scroll', true)}>
                        {t.products.btnAddAllScroll}
                      </button>
                      <button type="button" className="layout-action-pill" onClick={() => handleBatchBoxPlacement('scroll', 'featured')}>
                        {t.products.btnFeaturedOnly}
                      </button>
                      <button type="button" className="layout-action-pill is-danger" onClick={() => handleBatchBoxPlacement('scroll', false)}>
                        {t.products.btnClearScroll}
                      </button>
                    </div>
                  </div>

                  <div className={`layout-box-panel ${!layout.showNormalGrid ? 'is-disabled' : 'is-normal-active'}`}>
                    <div className="layout-box-top">
                      <label className="luxury-toggle-label">
                        <input
                          type="checkbox"
                          className="luxury-toggle-checkbox"
                          checked={layout.showNormalGrid}
                          onChange={(e) => updateLayout({ showNormalGrid: e.target.checked })}
                        />
                        <span className="luxury-toggle-slider" />
                        <span className="luxury-toggle-text">{t.products.normalBoxLabel}</span>
                      </label>
                      <span className="badge badge-green" style={{ borderRadius: 999, padding: '4px 10px', fontSize: 11.5 }}>
                        {t.products.itemsCount.replace('{count}', normalCount)}
                      </span>
                    </div>
                    <div className="layout-fields-row">
                      <div>
                        <label className="layout-field-label">{t.products.eyebrowLabel}</label>
                        <input
                          className="form-control luxury-input-pill"
                          value={getDisplayNormalEyebrow()}
                          onChange={(e) => updateLayout({ normalEyebrow: e.target.value })}
                          placeholder={lang === 'km' ? t.products.defaultNormalEyebrow : 'Complete Catalog'}
                        />
                      </div>
                      <div>
                        <label className="layout-field-label">{t.products.sectionTitle}</label>
                        <input
                          className="form-control luxury-input-pill"
                          value={getDisplayNormalTitle()}
                          onChange={(e) => updateLayout({ normalTitle: e.target.value })}
                          placeholder={lang === 'km' ? t.products.defaultNormalTitle : 'All Products'}
                        />
                      </div>
                    </div>
                    <div className="layout-box-actions">
                      <button type="button" className="layout-action-pill" onClick={() => handleBatchBoxPlacement('normal', true)}>
                        {t.products.btnAddAllNormal}
                      </button>
                      <button type="button" className="layout-action-pill is-danger" onClick={() => handleBatchBoxPlacement('normal', false)}>
                        {t.products.btnClearNormal}
                      </button>
                    </div>
                  </div>

                  <div className={`layout-box-panel ${!layout.showPopularSection ? 'is-disabled' : 'is-popular-active'}`}>
                    <div className="layout-box-top">
                      <label className="luxury-toggle-label">
                        <input
                          type="checkbox"
                          className="luxury-toggle-checkbox"
                          checked={layout.showPopularSection}
                          onChange={(e) => updateLayout({ showPopularSection: e.target.checked })}
                        />
                        <span className="luxury-toggle-slider" />
                        <span className="luxury-toggle-text">
                          {lang === 'km' ? 'ប្រអប់ទំនិញពេញនិយម' : 'Popular Products Box'}
                        </span>
                      </label>
                      <span className="badge badge-gold" style={{ borderRadius: 999, padding: '4px 10px', fontSize: 11.5 }}>
                        {t.products.itemsCount.replace('{count}', popularCount)}
                      </span>
                    </div>
                    <div className="layout-fields-row">
                      <div>
                        <label className="layout-field-label">{t.products.eyebrowLabel}</label>
                        <input
                          className="form-control luxury-input-pill"
                          value={layout.popularEyebrow || ''}
                          onChange={(e) => updateLayout({ popularEyebrow: e.target.value })}
                          placeholder="Community Favorites · Top Rated"
                        />
                      </div>
                      <div>
                        <label className="layout-field-label">
                          {lang === 'km' ? 'ឈ្មោះទំព័រ — អង់គ្លេស' : 'Page Name — English'}
                        </label>
                        <input
                          className="form-control luxury-input-pill"
                          value={layout.popularTitle || ''}
                          onChange={(e) => updateLayout({ popularTitle: e.target.value })}
                          placeholder="Most Popular Products"
                        />
                      </div>
                      <div>
                        <label className="layout-field-label">
                          {lang === 'km' ? 'ឈ្មោះទំព័រ — ខ្មែរ' : 'Page Name — Khmer'}
                        </label>
                        <input
                          className="form-control luxury-input-pill"
                          value={layout.popularTitleKm || ''}
                          onChange={(e) => updateLayout({ popularTitleKm: e.target.value })}
                          placeholder="ទំនិញលក់ដាច់បំផុត"
                        />
                      </div>
                    </div>
                    <div className="layout-box-actions">
                      <button type="button" className="layout-action-pill is-primary" onClick={() => setPopularPickerOpen((open) => !open)}>
                        {popularPickerOpen
                          ? (lang === 'km' ? 'បិទទម្រង់' : 'Close Form')
                          : (lang === 'km' ? 'បន្ថែមផលិតផល' : 'Add Product')}
                      </button>
                      <button type="button" className="layout-action-pill" onClick={() => handleBatchBoxPlacement('popular', true)}>
                        {lang === 'km' ? 'បន្ថែមទាំងអស់' : 'Add All'}
                      </button>
                      <button type="button" className="layout-action-pill is-danger" onClick={() => handleBatchBoxPlacement('popular', false)}>
                        {lang === 'km' ? 'លុបចេញទាំងអស់' : 'Clear All'}
                      </button>
                    </div>
                    {popularPickerOpen && (
                      <div className="popular-product-picker">
                        <div className="popular-product-picker-head">
                          <div>
                            <strong>{lang === 'km' ? 'ជ្រើសរើសផលិតផល' : 'Choose Products'}</strong>
                            <span>{lang === 'km' ? 'ជ្រើសរើសផលិតផលដែលត្រូវបង្ហាញ' : 'Select products to show on the page'}</span>
                          </div>
                          <span className="popular-product-picker-count">{popularCount}/{products.length}</span>
                        </div>
                        <input
                          type="search"
                          className="form-control luxury-input-pill popular-product-search"
                          value={popularProductSearch}
                          onChange={(e) => setPopularProductSearch(e.target.value)}
                          placeholder={lang === 'km' ? 'ស្វែងរកផលិតផល...' : 'Search products...'}
                        />
                        <div className="popular-product-list">
                          {popularPickerProducts.map((p) => {
                            const selected = isInPopular(p);
                            return (
                              <label
                                key={p.sku || p.id}
                                className={`popular-product-option ${selected ? 'is-selected' : ''}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => toggleProductPlacement(p.sku, 'popular')}
                                />
                                <img
                                  src={p.image}
                                  alt=""
                                  onError={(event) => {
                                    event.currentTarget.onerror = null;
                                    event.currentTarget.src = 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=120&q=80';
                                  }}
                                />
                                <span className="popular-product-option-copy">
                                  <strong>{p.name}</strong>
                                  <small>{p.sku || p.brand || 'Fashion Store KH'}</small>
                                </span>
                                <span className="popular-product-check">{selected ? '✓' : ''}</span>
                              </label>
                            );
                          })}
                          {popularPickerProducts.length === 0 && (
                            <div className="popular-product-empty">
                              {lang === 'km' ? 'រកមិនឃើញផលិតផលទេ' : 'No products found'}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="storefront-layout-footer">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                      {t.products.displayOrderLabel}
                    </label>
                    <select
                      className="sort-select luxury-select-pill"
                      value={layout.order}
                      onChange={(e) => updateLayout({ order: e.target.value })}
                      style={{ height: 36, fontSize: 12.5, borderRadius: 999, padding: '0 14px' }}
                    >
                      <option value="scroll_first">{t.products.orderScrollFirst}</option>
                      <option value="normal_first">{t.products.orderNormalFirst}</option>
                    </select>
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.products.syncNote}</span>
                </div>
              </div>

              {/* Products Table */}
              <div className="react-card">
                {/* Category Chips Filter */}
                <div className="admin-category-chips">
                  {['all', "Men's", "Women's", 'Kids', 'Shoes', 'Accessories'].map((cat) => {
                    const count = cat === 'all' ? products.length : products.filter((p) => p.cat === cat).length;
                    const catLabel = cat === 'all'
                      ? t.products.allCategories
                      : cat === "Men's"
                      ? (lang === 'km' ? 'បុរស' : "Men's")
                      : cat === "Women's"
                      ? (lang === 'km' ? 'នារី' : "Women's")
                      : cat === 'Kids'
                      ? (lang === 'km' ? 'កុមារ' : 'Kids')
                      : cat === 'Shoes'
                      ? (lang === 'km' ? 'ស្បែកជើង' : 'Shoes')
                      : (lang === 'km' ? 'គ្រឿងតុបតែង' : 'Accessories');
                    return (
                      <button
                        key={cat}
                        type="button"
                        className={`admin-cat-chip ${productCatFilter === cat ? 'is-active' : ''}`}
                        onClick={() => setProductCatFilter(cat)}
                      >
                        <span>{catLabel}</span>
                        <span style={{ opacity: 0.65, fontSize: 11, marginLeft: 4 }}>({count})</span>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                  <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-primary)' }}>
                    {t.products.catalogCount.replace('{count}', filteredProducts.length)}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      className="form-control luxury-search-pill"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder={t.products.searchPlaceholder}
                      style={{ width: 250, height: 38, borderRadius: 999, padding: '0 16px', fontSize: 12.5 }}
                    />
                    <select
                      className="sort-select luxury-select-pill"
                      value={productCatFilter}
                      onChange={(e) => setProductCatFilter(e.target.value)}
                      style={{ height: 38, borderRadius: 999, padding: '0 14px', fontSize: 12.5 }}
                    >
                      <option value="all">{t.products.allCategories}</option>
                      <option value="Men's">{lang === 'km' ? 'បុរស' : "Men's"}</option>
                      <option value="Women's">{lang === 'km' ? 'នារី' : "Women's"}</option>
                      <option value="Kids">{lang === 'km' ? 'កុមារ' : 'Kids'}</option>
                      <option value="Shoes">{lang === 'km' ? 'ស្បែកជើង' : 'Shoes'}</option>
                      <option value="Accessories">{lang === 'km' ? 'គ្រឿងតុបតែង' : 'Accessories'}</option>
                    </select>
                    {quickEditAll ? (
                      <>
                        <button type="button" className="btn-luxury-action-pill is-secondary" onClick={() => setQuickEditAll(false)}>
                          {t.products.btnCancelQuickEdit}
                        </button>
                        <button type="button" className="btn-luxury-action-pill is-primary" onClick={saveQuickEdit}>
                          {t.products.btnSaveQuickEdits}
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn-luxury-action-pill is-outline" onClick={enterQuickEdit}>
                        {t.products.btnQuickEdit}
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table className="react-table">
                    <thead>
                      <tr>
                        <th>{t.products.colProduct}</th>
                        <th>{t.products.colCategory}</th>
                        <th>{t.products.colStorefrontBox}</th>
                        <th>{t.products.colPrice}</th>
                        <th>{t.products.colStock}</th>
                        <th>{t.products.colStatus}</th>
                        <th>{t.products.colActions}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((p) => {
                        const inScroll = isInScrollBox(p);
                        const inNormal = isInNormalGrid(p);
                        const inPopular = isInPopular(p);
                        const d = draftEdits[p.sku];

                        return (
                          <tr key={p.sku}>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <img src={p.image} alt={p.name} style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border)' }} />
                                <div>
                                  {quickEditAll && d ? (
                                    <input
                                      className="form-control"
                                      value={d.name}
                                      onChange={(e) =>
                                        setDraftEdits((prev) => ({ ...prev, [p.sku]: { ...prev[p.sku], name: e.target.value } }))
                                      }
                                      style={{ height: 30, fontSize: 12.5, width: 180 }}
                                    />
                                  ) : (
                                    <div style={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => { setEditingProduct(p); setModalOpen(true); }}>
                                      {p.name}
                                    </div>
                                  )}
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                    {p.sku} · {p.brand || 'Fashion Store KH'}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>
                              {quickEditAll && d ? (
                                <select
                                  className="sort-select"
                                  value={d.cat}
                                  onChange={(e) =>
                                    setDraftEdits((prev) => ({ ...prev, [p.sku]: { ...prev[p.sku], cat: e.target.value } }))
                                  }
                                  style={{ height: 30, fontSize: 12 }}
                                >
                                  <option value="Men's">{lang === 'km' ? 'បុរស' : "Men's"}</option>
                                  <option value="Women's">{lang === 'km' ? 'នារី' : "Women's"}</option>
                                  <option value="Kids">{lang === 'km' ? 'កុមារ' : 'Kids'}</option>
                                  <option value="Shoes">{lang === 'km' ? 'ស្បែកជើង' : 'Shoes'}</option>
                                  <option value="Accessories">{lang === 'km' ? 'គ្រឿងតុបតែង' : 'Accessories'}</option>
                                </select>
                              ) : (
                                <span className="badge badge-gray">
                                  {p.cat === "Men's" ? (lang === 'km' ? 'បុរស' : "Men's") : p.cat === "Women's" ? (lang === 'km' ? 'នារី' : "Women's") : p.cat === 'Kids' ? (lang === 'km' ? 'កុមារ' : 'Kids') : p.cat === 'Shoes' ? (lang === 'km' ? 'ស្បែកជើង' : 'Shoes') : (lang === 'km' ? 'គ្រឿងតុបតែង' : p.cat)}
                                </span>
                              )}
                            </td>
                            <td>
                              {quickEditAll && d ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5 }}>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                    <input
                                      type="checkbox"
                                      checked={d.inScrollBox}
                                      onChange={(e) =>
                                        setDraftEdits((prev) => ({ ...prev, [p.sku]: { ...prev[p.sku], inScrollBox: e.target.checked } }))
                                      }
                                    />
                                    <span>{t.products.pillScroll}</span>
                                  </label>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                    <input
                                      type="checkbox"
                                      checked={d.inNormalGrid}
                                      onChange={(e) =>
                                        setDraftEdits((prev) => ({ ...prev, [p.sku]: { ...prev[p.sku], inNormalGrid: e.target.checked } }))
                                      }
                                    />
                                    <span>{t.products.pillNormal}</span>
                                  </label>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                    <input
                                      type="checkbox"
                                      checked={d.inPopular}
                                      onChange={(e) =>
                                        setDraftEdits((prev) => ({ ...prev, [p.sku]: { ...prev[p.sku], inPopular: e.target.checked } }))
                                      }
                                    />
                                    <span>{lang === 'km' ? 'ពេញនិយម' : 'Popular'}</span>
                                  </label>
                                </div>
                              ) : (
                                <div className="box-pill-group">
                                  <button
                                    type="button"
                                    className={`box-pill ${inScroll ? 'is-scroll-on' : ''}`}
                                    onClick={() => toggleProductPlacement(p.sku, 'scroll')}
                                  >
                                    {t.products.pillScroll}{inScroll ? ' ✓' : ''}
                                  </button>
                                  <button
                                    type="button"
                                    className={`box-pill ${inNormal ? 'is-normal-on' : ''}`}
                                    onClick={() => toggleProductPlacement(p.sku, 'normal')}
                                  >
                                    {t.products.pillNormal}{inNormal ? ' ✓' : ''}
                                  </button>
                                  <button
                                    type="button"
                                    className={`box-pill ${inPopular ? 'is-popular-on' : ''}`}
                                    onClick={() => toggleProductPlacement(p.sku, 'popular')}
                                  >
                                    {lang === 'km' ? 'ពេញនិយម' : 'Popular'}{inPopular ? ' ✓' : ''}
                                  </button>
                                </div>
                              )}
                            </td>
                            <td>
                              {quickEditAll && d ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  className="form-control"
                                  value={d.price}
                                  onChange={(e) =>
                                    setDraftEdits((prev) => ({ ...prev, [p.sku]: { ...prev[p.sku], price: e.target.value } }))
                                  }
                                  style={{ width: 82, height: 30, fontSize: 12.5 }}
                                />
                              ) : (
                                <>
                                  <strong>{formatUSD(p.price)}</strong>
                                  {p.sale_price ? (
                                    <div style={{ fontSize: 11, color: '#dc2626', fontWeight: 600 }}>{t.products.salePriceTag} {formatUSD(p.sale_price)}</div>
                                  ) : null}
                                </>
                              )}
                            </td>
                            <td>
                              {quickEditAll && d ? (
                                <input
                                  type="number"
                                  className="form-control"
                                  value={d.stock}
                                  onChange={(e) =>
                                    setDraftEdits((prev) => ({ ...prev, [p.sku]: { ...prev[p.sku], stock: e.target.value } }))
                                  }
                                  style={{ width: 70, height: 30, fontSize: 12.5 }}
                                />
                              ) : (
                                <span className={`stock-pill-health ${p.stock === 0 ? 'is-danger' : p.stock <= 5 ? 'is-warning' : 'is-healthy'}`}>
                                  <span className="stock-dot" />
                                  <span>{p.stock === 0 ? t.products.outOfStock : t.products.inStock.replace('{count}', p.stock)}</span>
                                </span>
                              )}
                            </td>
                            <td>
                              <span className={`badge ${p.status === 'active' || !p.status ? 'badge-green' : 'badge-gray'}`}>
                                {p.status === 'active' || !p.status ? t.products.statusActive : t.products.statusDraft}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="table-action-pill is-edit"
                                  onClick={() => {
                                    setEditingProduct(p);
                                    setModalOpen(true);
                                  }}
                                >
                                  {t.products.btnEdit}
                                </button>
                                <button
                                  type="button"
                                  className="table-action-pill is-delete"
                                  onClick={() => handleDeleteProduct(p.sku)}
                                >
                                  {t.products.btnDelete}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}


          {/* ── 2.5. CATEGORIES MANAGEMENT ── */}
          {activeTab === 'categories' && (
            <div>
              {/* Luxury Category Hero Banner */}
              <div className="admin-hero-banner">
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 6 }}>
                    {lang === 'km' ? 'ផ្ទាំងគ្រប់គ្រងកាតាឡុក' : 'CATALOG MANAGEMENT'}
                  </div>
                  <h2 className="admin-hero-title">
                    🏷️ {t.categories?.title || (lang === 'km' ? 'ការគ្រប់គ្រងប្រភេទកាតាឡុក' : 'Category Management')}
                  </h2>
                  <p className="admin-hero-sub">
                    {t.categories?.subtitle || (lang === 'km' ? 'រៀបចំឈ្មោះប្រភេទ (NameCategory) និងការពណ៌នាលម្អិត (Description) នៃទំនិញក្នុងហាង' : 'Organize catalog categories with NameCategory, Description, and icons')}
                  </p>
                </div>
                <div className="admin-hero-actions">
                  <button
                    type="button"
                    className="admin-hero-btn is-gold"
                    onClick={handleOpenAddCategory}
                  >
                    <span>✨ {t.categories?.addCategoryBtn || '+ Add Category'}</span>
                  </button>
                  <button
                    type="button"
                    className="admin-hero-btn"
                    onClick={() => setActiveTab('products')}
                  >
                    <span>👗 {lang === 'km' ? 'ទំនិញទាំងអស់' : 'Products'} ({products.length})</span>
                  </button>
                </div>
              </div>

              {/* 4 Modern Luxury KPI Metric Cards */}
              <div className="react-kpi-grid" style={{ marginBottom: 20 }}>
                {/* 1. Total Categories */}
                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.categories?.totalCategories || 'Total Categories'}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(212, 175, 55, 0.14)', color: 'var(--accent, #d4af37)', borderColor: 'rgba(212, 175, 55, 0.3)' }}>
                      🏷️
                    </div>
                  </div>
                  <div className="admin-kpi-val">{categories.length}</div>
                  <div className="admin-kpi-sub">
                    {lang === 'km' ? 'ប្រភេទទាំងអស់ក្នុងប្រព័ន្ធ' : 'Registered catalog categories'}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <span className="admin-kpi-trend" style={{ background: 'rgba(212, 175, 55, 0.12)', color: '#b89428' }}>
                      ✓ {lang === 'km' ? 'រួចរាល់' : 'Synchronized'}
                    </span>
                  </div>
                </div>

                {/* 2. Active Categories */}
                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.categories?.activeCategories || 'Active Categories'}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981', borderColor: 'rgba(16, 185, 129, 0.25)' }}>
                      ✨
                    </div>
                  </div>
                  <div className="admin-kpi-val">{categories.length}</div>
                  <div className="admin-kpi-sub" style={{ color: '#10b981' }}>
                    100% {lang === 'km' ? 'ដំណើរការក្នុងហាង' : 'Active in storefront'}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <span className="admin-kpi-trend" style={{ background: '#ecfdf5', color: '#047857' }}>
                      ✓ {lang === 'km' ? 'សកម្មទាំងអស់' : 'All Active'}
                    </span>
                  </div>
                </div>

                {/* 3. Categorized Items */}
                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.categories?.categorizedProducts || 'Categorized Items'}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#2563eb', borderColor: 'rgba(59, 130, 246, 0.25)' }}>
                      🛍️
                    </div>
                  </div>
                  <div className="admin-kpi-val">{Object.values(categoryProductCounts).reduce((a, b) => a + b, 0)}</div>
                  <div className="admin-kpi-sub">
                    {lang === 'km' ? 'មុខទំនិញត្រូវបានចាត់ថ្នាក់' : 'Items linked to categories'}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <span className="admin-kpi-trend" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
                      📦 {products.length} {lang === 'km' ? 'ទំនិញសរុប' : 'Total Items'}
                    </span>
                  </div>
                </div>

                {/* 4. Largest Category */}
                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.categories?.topCategory || 'Largest Category'}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(147, 51, 234, 0.12)', color: '#9333ea', borderColor: 'rgba(147, 51, 234, 0.25)' }}>
                      👑
                    </div>
                  </div>
                  <div className="admin-kpi-val" style={{ fontSize: 18, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {topCategoryInfo.cat ? topCategoryInfo.cat.NameCategory : '—'}
                  </div>
                  <div className="admin-kpi-sub" style={{ color: '#9333ea' }}>
                    {topCategoryInfo.cat ? `${topCategoryInfo.count} ${lang === 'km' ? 'ទំនិញ' : 'Products'}` : (lang === 'km' ? 'គ្មានទំនិញ' : 'No items')}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <span className="admin-kpi-trend" style={{ background: '#faf5ff', color: '#7e22ce' }}>
                      🔥 {lang === 'km' ? 'ច្រើនជាងគេ' : 'Top Volume'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Filter and View Bar */}
              <div className="react-card" style={{ padding: '14px 18px', marginBottom: 18 }}>
                {/* Page Filter Chips Bar */}
                <div className="admin-category-chips" style={{ marginBottom: 14 }}>
                  {['all', "Men's", "Women's", 'Kids', 'Shoes', 'Accessories', 'Sale 🔥'].map((page) => {
                    const count = page === 'all'
                      ? categories.length
                      : categories.filter((c) => c.page === page || c.pageKey === page.toLowerCase().replace(/[^a-z]/g, '')).length;
                    const label = page === 'all'
                      ? (t.categories?.filterAllPages || (lang === 'km' ? 'គ្រប់ទំព័រទាំងអស់' : 'All Pages'))
                      : page === "Men's"
                      ? (lang === 'km' ? 'បុរស' : "Men's")
                      : page === "Women's"
                      ? (lang === 'km' ? 'នារី' : "Women's")
                      : page === 'Kids'
                      ? (lang === 'km' ? 'កុមារ' : 'Kids')
                      : page === 'Shoes'
                      ? (lang === 'km' ? 'ស្បែកជើង' : 'Shoes')
                      : page === 'Accessories'
                      ? (lang === 'km' ? 'គ្រឿងតុបតែង' : 'Accessories')
                      : (lang === 'km' ? 'បញ្ចុះតម្លៃ' : 'Sale');
                    return (
                      <button
                        key={page}
                        type="button"
                        className={`admin-cat-chip ${categoryPageFilter === page ? 'is-active' : ''}`}
                        onClick={() => setCategoryPageFilter(page)}
                      >
                        <span>{label}</span>
                        <span style={{ opacity: 0.65, fontSize: 11, marginLeft: 4 }}>({count})</span>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ flex: '1 1 300px', position: 'relative' }}>
                    <input
                      type="text"
                      className="form-control"
                      placeholder={t.categories?.searchPlaceholder || 'Search categories by NameCategory, Page, or Description...'}
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                      style={{ paddingLeft: 36, height: 42, borderRadius: 10, width: '100%' }}
                    />
                    <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', opacity: 0.5, fontSize: 15 }}>
                      🔍
                    </span>
                    {categorySearch && (
                      <button
                        type="button"
                        onClick={() => setCategorySearch('')}
                        style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', cursor: 'pointer', opacity: 0.6 }}
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
                      {lang === 'km' ? `បង្ហាញ ${filteredCategories.length} នៃ ${categories.length} ប្រភេទ` : `Showing ${filteredCategories.length} of ${categories.length} categories`}
                    </span>
                    <div className="category-view-toggle-btns" style={{ display: 'inline-flex', background: 'var(--input-bg, rgba(0,0,0,0.05))', borderRadius: 8, padding: 3 }}>
                      <button
                        type="button"
                        className={`btn-view-toggle ${categoryViewMode === 'grid' ? 'active' : ''}`}
                        onClick={() => setCategoryViewMode('grid')}
                        title="Grid View"
                      >
                        🔲 {lang === 'km' ? 'កាត' : 'Grid'}
                      </button>
                      <button
                        type="button"
                        className={`btn-view-toggle ${categoryViewMode === 'table' ? 'active' : ''}`}
                        onClick={() => setCategoryViewMode('table')}
                        title="Table View"
                      >
                        📋 {lang === 'km' ? 'តារាង' : 'Table'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Category Items: Empty State */}
              {filteredCategories.length === 0 ? (
                <div className="react-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
                  <div style={{ fontSize: 44, marginBottom: 12 }}>🗂️</div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 6px 0' }}>
                    {t.categories?.noCategoriesFound || 'No categories found matching your query.'}
                  </h3>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
                    {lang === 'km' ? 'សូមសាកល្បងពាក្យស្វែងរកផ្សេង ឬបន្ថែមប្រភេទថ្មី។' : 'Try a different search term or add a new category.'}
                  </p>
                  <button type="button" className="btn btn-outline" onClick={() => setCategorySearch('')}>
                    {lang === 'km' ? 'សម្អាតការស្វែងរក' : 'Clear Search'}
                  </button>
                </div>
              ) : categoryViewMode === 'grid' ? (
                /* Grid of Category Cards */
                <div className="admin-categories-cards-grid">
                  {filteredCategories.map((c) => {
                    const count = categoryProductCounts[c.id] || 0;
                    return (
                      <div key={c.id} className="admin-category-card">
                        <div className="admin-cat-card-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div>
                              <h3 className="admin-cat-title" title={c.NameCategory}>
                                {c.NameCategory}
                              </h3>
                              {c.NameCategoryKm && lang === 'km' && (
                                <div style={{ fontSize: 11.5, color: '#c5a059', fontWeight: 600 }}>
                                  {c.NameCategoryKm}
                                </div>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span className="badge badge-gold" style={{ fontSize: 11, padding: '3px 8px', borderRadius: 12 }}>
                              {c.page || "Men's"}
                            </span>
                            <span className="badge badge-success" style={{ fontSize: 11, padding: '3px 8px', borderRadius: 20 }}>
                              ✓ {t.categories?.activeStatus || 'Active'}
                            </span>
                          </div>
                        </div>

                        {/* Description Box */}
                        <div className="admin-cat-desc-box">
                          <div className="admin-cat-desc-label">
                            {lang === 'km' ? 'ការពណ៌នាលម្អិត (Description):' : 'Description:'}
                          </div>
                          <p className="admin-cat-desc-text">
                            {(lang === 'km' && c.DescriptionKm) ? c.DescriptionKm : (c.Description || 'No description provided.')}
                          </p>
                        </div>

                        {/* Footer Meta & Actions */}
                        <div className="admin-cat-card-footer">
                          <div className="admin-cat-count-pill" title={`${count} products categorized under this group`}>
                            <span>🛍️</span>
                            <span>{t.categories?.productsCount?.replace('{count}', count) || `${count} Products`}</span>
                          </div>

                          <div className="admin-cat-action-group">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              onClick={() => handleOpenEditCategory(c)}
                              title={t.categories?.editBtn || 'Edit'}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 32, borderRadius: 8 }}
                            >
                              <span>✏️</span>
                              <span>{t.categories?.editBtn || 'Edit'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              onClick={() => setCategoryDeleteTarget(c)}
                              title={t.categories?.deleteBtn || 'Delete'}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 32, borderRadius: 8, color: '#ef4444' }}
                            >
                              <span>🗑️</span>
                              <span>{t.categories?.deleteBtn || 'Delete'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Table View */
                <div className="react-card" style={{ padding: 0, overflow: 'hidden' }}>
                  <div className="table-responsive">
                    <table className="react-table">
                      <thead>
                        <tr>
                          <th style={{ width: 140 }}>{t.categories?.tableColPage || (lang === 'km' ? 'ទំព័រគោល' : 'Page')}</th>
                          <th style={{ width: 200 }}>{t.categories?.tableColName || 'NameCategory'}</th>
                          <th>{t.categories?.tableColDesc || 'Description'}</th>
                          <th style={{ width: 120, textAlign: 'center' }}>{t.categories?.tableColProducts || 'Products'}</th>
                          <th style={{ width: 100, textAlign: 'center' }}>{t.categories?.tableColStatus || 'Status'}</th>
                          <th style={{ width: 140, textAlign: 'right' }}>{t.categories?.tableColActions || 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCategories.map((c) => {
                          const count = categoryProductCounts[c.id] || 0;
                          return (
                            <tr key={c.id}>
                              <td>
                                <span className="badge badge-gold" style={{ fontSize: 11.5, padding: '4px 10px', borderRadius: 999, fontWeight: 700 }}>
                                  {c.page === "Men's" ? (lang === 'km' ? 'បុរស' : "Men's")
                                    : c.page === "Women's" ? (lang === 'km' ? 'នារី' : "Women's")
                                    : c.page === 'Kids' ? (lang === 'km' ? 'កុមារ' : 'Kids')
                                    : c.page === 'Shoes' ? (lang === 'km' ? 'ស្បែកជើង' : 'Shoes')
                                    : c.page === 'Accessories' ? (lang === 'km' ? 'គ្រឿងតុបតែង' : 'Accessories')
                                    : (lang === 'km' ? 'បញ្ចុះតម្លៃ' : (c.page || "Men's"))}
                                </span>
                              </td>
                              <td>
                                <strong style={{ color: 'var(--text-primary)', fontSize: 13.5 }}>{c.NameCategory}</strong>
                                {c.NameCategoryKm && (
                                  <div style={{ fontSize: 11, color: '#c5a059' }}>{c.NameCategoryKm}</div>
                                )}
                              </td>
                              <td style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.4, maxWidth: 360 }}>
                                {(lang === 'km' && c.DescriptionKm) ? c.DescriptionKm : (c.Description || '—')}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <span className="badge badge-subtle" style={{ fontSize: 11, padding: '3px 8px', borderRadius: 12 }}>
                                  🛍️ {count}
                                </span>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <span className="badge badge-success" style={{ fontSize: 11, padding: '3px 8px', borderRadius: 12 }}>
                                  ✓ {t.categories?.activeStatus || 'Active'}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'inline-flex', gap: 6 }}>
                                  <button
                                    type="button"
                                    className="table-action-pill is-edit"
                                    onClick={() => handleOpenEditCategory(c)}
                                  >
                                    {t.categories?.editBtn || 'Edit'}
                                  </button>
                                  <button
                                    type="button"
                                    className="table-action-pill is-delete"
                                    onClick={() => setCategoryDeleteTarget(c)}
                                  >
                                    {t.categories?.deleteBtn || 'Delete'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}


          {/* ── 3. ORDERS ── */}
          {activeTab === 'orders' && (
            <div>
              {/* Filter Pills */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                {[
                  { id: 'all',        icon: '📋', color: null },
                  { id: 'pending',    icon: '⏳', color: '#f59e0b' },
                  { id: 'confirmed',  icon: '✅', color: '#3b82f6' },
                  { id: 'processing', icon: '📦', color: '#8b5cf6' },
                  { id: 'shipped',    icon: '🚚', color: '#0ea5e9' },
                  { id: 'delivered',  icon: '🎉', color: '#10b981' },
                ].map(({ id, icon, color }) => {
                  const isActive = orderStatusFilter === id;
                  const count = id === 'all' ? orders.length : (orderCounts[id] || 0);
                  const label = id === 'all' ? t.orders.filterAll : id === 'pending' ? t.orders.filterPending : id === 'confirmed' ? t.orders.filterConfirmed : id === 'processing' ? t.orders.filterProcessing : id === 'shipped' ? t.orders.filterShipped : t.orders.filterDelivered;
                  return (
                    <button key={id} type="button" onClick={() => setOrderStatusFilter(id)} style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 16px',
                      borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
                      border: isActive ? 'none' : '1.5px solid var(--border)',
                      background: isActive ? (color ? `linear-gradient(135deg,${color}dd,${color}99)` : 'linear-gradient(135deg,#d4af37,#b8860b)') : 'var(--card-bg)',
                      color: isActive ? '#fff' : 'var(--text-secondary)',
                      boxShadow: isActive ? `0 4px 14px ${color||'#d4af37'}44` : '0 1px 4px rgba(0,0,0,0.04)',
                      transition: 'all 0.2s ease',
                    }}>
                      <span>{icon}</span><span>{label}</span>
                      <span style={{ background: isActive ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.06)', borderRadius: 999, padding: '1px 7px', fontSize: 11 }}>{count}</span>
                    </button>
                  );
                })}
              </div>

              {/* Toolbar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 20, padding: '14px 18px', background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 20 }}>📦</span>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>{t.orders.customerOrders}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{filteredOrders.length} {lang === 'km' ? 'ការបញ្ជាទិញ' : 'orders'}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input className="form-control" placeholder={t.orders.searchPlaceholder} value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    style={{ width: 220, height: 36, borderRadius: 999, padding: '0 16px', fontSize: 12.5, border: '1.5px solid var(--border)' }} />
                  {orders.length > 0 && (
                    <button type="button" onClick={handleClearAllOrders} style={{
                      height: 36, borderRadius: 999, padding: '0 14px', fontSize: 12, fontWeight: 700,
                      color: '#ef4444', border: '1.5px solid rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.06)',
                      cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
                    }}>
                      🗑️ <span>{lang === 'km' ? 'លុបទាំងអស់' : 'DELETE ALL'}</span>
                    </button>
                  )}
                  <button type="button" onClick={() => syncOrdersFromServer(true)} style={{
                    height: 36, borderRadius: 999, padding: '0 14px', fontSize: 12, fontWeight: 700,
                    color: 'var(--accent)', border: '1.5px solid rgba(212,175,55,0.35)', background: 'rgba(212,175,55,0.06)',
                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
                  }}>
                    🔄 <span>{lang === 'km' ? 'ធ្វើបច្ចុប្បន្នភាព' : 'Refresh'}</span>
                  </button>
                </div>
              </div>

              {/* Order Cards */}
              {filteredOrders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-muted)', background: 'var(--card-bg)', borderRadius: 16, border: '1px dashed var(--border)' }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{t.orders.noOrders}</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {filteredOrders.map((o) => {
                    const isCod = (o.payment_method === 'cod') || String(o.payment || '').toLowerCase().includes('cash');
                    const isDelivered = String(o.status || '').toLowerCase() === 'delivered';
                    const isShipped   = String(o.status || '').toLowerCase() === 'shipped';
                    const isProcessing= String(o.status || '').toLowerCase() === 'processing';
                    const isPending   = !o.status || o.status === 'pending';
                    const isPaid      = (o.payment_status === 'paid') || isDelivered;
                    const trackingCode= o.tracking_number && o.tracking_number !== 'PENDING' ? o.tracking_number : null;
                    const courierName = o.courier && o.courier !== 'Pending Assignment' ? o.courier : 'J&T Express 🚚';
                    // Support both nested (o.customer.name) and flat (o.name) formats from server sync
                    const custName    = o.customer?.name    || o.name    || '—';
                    const custPhone   = o.customer?.phone   || o.phone   || '—';
                    const custAddress = o.customer?.address || o.address || '—';
                    const statusColor = isDelivered ? '#10b981' : isShipped ? '#0ea5e9' : isProcessing ? '#8b5cf6' : '#f59e0b';
                    const statusBg    = isDelivered ? 'rgba(16,185,129,0.1)' : isShipped ? 'rgba(14,165,233,0.1)' : isProcessing ? 'rgba(139,92,246,0.1)' : 'rgba(245,158,11,0.1)';
                    const statusIcon  = isDelivered ? '🎉' : isShipped ? '🚚' : isProcessing ? '📦' : '⏳';
                    return (
                      <div key={o.num} style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
                        {/* Card Header */}
                        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, background: 'rgba(255,255,255,0.02)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ background: 'linear-gradient(135deg,#d4af37,#b8860b)', borderRadius: 10, padding: '8px 12px', color: '#0b0f19', minWidth: 68 }}>
                              <div style={{ fontSize: 9, fontWeight: 900, letterSpacing: '0.08em', opacity: 0.7 }}>ORDER</div>
                              <div style={{ fontSize: 11, fontWeight: 900, lineHeight: 1.2 }}>{o.num?.replace('ORD-','') || o.num}</div>
                            </div>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: 14 }}>{custName}</div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{custPhone} · {o.date}</div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 14px', borderRadius: 999, fontSize: 12, fontWeight: 800, background: statusBg, color: statusColor, border: `1.5px solid ${statusColor}44` }}>
                              {statusIcon} {o.status ? o.status.charAt(0).toUpperCase()+o.status.slice(1) : 'Pending'}
                            </span>
                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--accent)' }}>{formatUSD(o.total)}</div>
                              <div style={{ fontSize: 11, color: '#059669', fontWeight: 600 }}>{formatKHR(o.total)}</div>
                            </div>
                          </div>
                        </div>

                        {/* Card Body */}
                        <div style={{ padding: '16px 20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 16 }}>
                          <div>
                            <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)', marginBottom: 5 }}>📍 {lang==='km'?'អាសយដ្ឋាន':'Address'}</div>
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{custAddress}</div>
                          </div>
                          <div>
                            <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)', marginBottom: 5 }}>💳 {lang==='km'?'ការទូទាត់':'Payment'}</div>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 999, fontSize: 11.5, fontWeight: 700, background: isPaid?'rgba(16,185,129,0.1)':'rgba(245,158,11,0.1)', color: isPaid?'#059669':'#b45309', border: `1px solid ${isPaid?'rgba(16,185,129,0.3)':'rgba(245,158,11,0.3)'}` }}>
                              {isCod?(isPaid?'✅ COD · Paid':'⏳ COD · Unpaid'):'🇰🇭 KHQR · Paid'}
                            </span>
                          </div>
                          <div>
                            <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)', marginBottom: 5 }}>🚚 {lang==='km'?'ដឹកជញ្ជូន':'Courier'}</div>
                            <div style={{ fontSize: 12.5, fontWeight: 600 }}>{courierName}</div>
                            {trackingCode
                              ? <code style={{ fontSize: 11, color: '#0284c7', background: 'rgba(2,132,199,0.08)', border: '1px solid rgba(2,132,199,0.25)', padding: '2px 9px', borderRadius: 999, fontWeight: 700, display: 'inline-block', marginTop: 4 }}>{trackingCode}</code>
                              : <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{lang==='km'?'មិនទាន់មាន Tracking':'No tracking yet'}</div>}
                          </div>
                          <div>
                            <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)', marginBottom: 5 }}>⚙️ {lang==='km'?'ស្ថានភាព':'Update Status'}</div>
                            <select className="sort-select luxury-select-pill" value={o.status||'pending'} onChange={(e)=>updateOrderStatus(o.num,e.target.value)}
                              style={{ height: 32, fontSize: 12, width: '100%', padding: '0 10px', borderRadius: 10 }}>
                              <option value="pending">{t.orders.statusPending}</option>
                              <option value="processing">{t.orders.statusProcessing}</option>
                              <option value="shipped">{t.orders.statusShipped}</option>
                              <option value="delivered">{t.orders.statusDelivered}</option>
                            </select>
                          </div>
                        </div>

                        {/* Card Footer */}
                        <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, background: 'rgba(0,0,0,0.015)' }}>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button type="button" className="btn-5stage-pill" onClick={()=>setLifecycleOrder(o)}>{t.orders.btn5StageFlow}</button>
                            {isPending&&<button type="button" onClick={()=>updateOrderStatus(o.num,'processing')} style={{ display:'inline-flex',alignItems:'center',gap:5,height:28,padding:'0 12px',borderRadius:999,fontSize:11.5,fontWeight:700,background:'rgba(139,92,246,0.1)',color:'#7c3aed',border:'1px solid rgba(139,92,246,0.3)',cursor:'pointer' }}>📦 {t.orders.btnStartPackaging}</button>}
                            {isProcessing&&<button type="button" onClick={()=>{setDispatchOrder(o);setDispatchCourier(o.courier&&o.courier!=='Pending Assignment'?o.courier:'J&T Express 🚚');setDispatchTracking(o.tracking_number&&o.tracking_number!=='PENDING'?o.tracking_number:`JT-${Math.floor(100000+Math.random()*900000)}KH`);}} style={{ display:'inline-flex',alignItems:'center',gap:5,height:28,padding:'0 12px',borderRadius:999,fontSize:11.5,fontWeight:700,background:'linear-gradient(135deg,#d4af37,#b8860b)',color:'#0b0f19',border:'none',cursor:'pointer',boxShadow:'0 2px 8px rgba(212,175,55,0.35)' }}>🚚 {t.orders.btnDispatchCourier}</button>}
                            {isShipped&&<span style={{ display:'inline-flex',alignItems:'center',gap:4,height:28,padding:'0 12px',borderRadius:999,fontSize:11.5,fontWeight:700,background:'rgba(14,165,233,0.1)',color:'#0284c7',border:'1px solid rgba(14,165,233,0.3)' }}>⏳ {t.orders.btnAwaitingCustomer}</span>}
                            {isDelivered&&<span style={{ display:'inline-flex',alignItems:'center',gap:4,height:28,padding:'0 12px',borderRadius:999,fontSize:11.5,fontWeight:700,background:'rgba(16,185,129,0.1)',color:'#059669',border:'1px solid rgba(16,185,129,0.3)' }}>✅ {t.orders.btnDeliveredPaid}</span>}
                          </div>
                          <div style={{ display:'flex',gap:8 }}>
                            <button type="button" className="table-action-pill is-receipt" onClick={()=>setReceiptOrder(o)} style={{ height:32,fontSize:12 }}>{t.orders.btnReceipt}</button>
                            <button type="button" onClick={()=>handleDeleteOrder(o.num)} title={lang==='km'?'លុបការបញ្ជាទិញ':'Delete Order'}
                              style={{ display:'inline-flex',alignItems:'center',justifyContent:'center',width:32,height:32,borderRadius:10,fontSize:14,background:'rgba(239,68,68,0.08)',color:'#ef4444',border:'1.5px solid rgba(239,68,68,0.25)',cursor:'pointer' }}>🗑️</button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── 4. INVENTORY ── */}
          {activeTab === 'inventory' && (
            <div>
              {/* Inventory Health Summary */}
              <div className="react-kpi-grid" style={{ marginBottom: 20 }}>
                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.inventory.totalUnits}</span>
                    <div className="admin-kpi-icon-wrap">🏷️</div>
                  </div>
                  <div className="admin-kpi-val">{inventorySummary.totalUnits}</div>
                  <div className="admin-kpi-sub">{t.inventory.acrossCatalog.replace('{count}', products.length)}</div>
                </div>

                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.inventory.healthyStock}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#059669', borderColor: 'rgba(16, 185, 129, 0.25)' }}>✓</div>
                  </div>
                  <div className="admin-kpi-val" style={{ color: '#059669' }}>
                    {inventorySummary.healthyCount}
                  </div>
                  <div className="admin-kpi-sub">{t.inventory.healthySub}</div>
                </div>

                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.inventory.lowStockAlert}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#d97706', borderColor: 'rgba(245, 158, 11, 0.25)' }}>⚠️</div>
                  </div>
                  <div className="admin-kpi-val" style={{ color: '#d97706' }}>
                    {inventorySummary.lowStockCount}
                  </div>
                  <div className="admin-kpi-sub">{t.inventory.lowStockSub}</div>
                </div>

                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.inventory.outOfStock}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#dc2626', borderColor: 'rgba(239, 68, 68, 0.25)' }}>✕</div>
                  </div>
                  <div className="admin-kpi-val" style={{ color: '#dc2626' }}>
                    {inventorySummary.outOfStockCount}
                  </div>
                  <div className="admin-kpi-sub">{t.inventory.outOfStockSub}</div>
                </div>
              </div>

              {/* 6 Core Inventory Operations Hero Grid */}
              <div style={{ marginBottom: 24 }}>
                <div className="inventory-operations-heading">
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                      ⚡ {t.inventory.heroOpsTitle}
                    </h3>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      {t.inventory.heroOpsSub}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="inventory-report-shortcut"
                    onClick={() => setInvSubTab('allstock')}
                  >
                    <span aria-hidden="true">📊</span>
                    <span>{lang === 'km' ? 'របាយការណ៍ស្តុក' : 'All Stock Report'}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>

                <div className="inv-operations-grid">
                  {/* ── Stock In ── */}
                  <div className="inv-op-card stock-in" onClick={() => handleOpenInventoryModal('stock_in')}>
                    <div className="inv-op-icon">📥</div>
                    <div className="inv-op-title">{lang==='km'?'នាំចូលស្តុក':'Stock In'}</div>
                    <div className="inv-op-desc">{lang==='km'?'ទទួលទំនិញថ្មីពីអ្នកផ្គត់ផ្គង់':'Receive new products from suppliers and increase sellable stock'}</div>
                    <div className="inv-op-stat">+{inventorySummary.inCount} {lang==='km'?'ឯកតា':'units received'}</div>
                    <button type="button" className="inv-op-btn" onClick={(e)=>{e.stopPropagation();handleOpenInventoryModal('stock_in');}}>
                      {lang==='km'?'+ នាំចូលស្តុក':'+ Stock In'}
                    </button>
                  </div>

                  {/* ── Stock Out ── */}
                  <div className="inv-op-card stock-out" onClick={() => handleOpenInventoryModal('stock_out')}>
                    <div className="inv-op-icon">📤</div>
                    <div className="inv-op-title">{lang==='km'?'នាំចេញស្តុក':'Stock Out'}</div>
                    <div className="inv-op-desc">{lang==='km'?'កាត់ស្តុកចេញពេលលក់ ឬចេញ':'Reduce stock when products are sold or issued'}</div>
                    <div className="inv-op-stat">-{inventorySummary.outCount} {lang==='km'?'ឯកតា':'units deducted'}</div>
                    <button type="button" className="inv-op-btn" onClick={(e)=>{e.stopPropagation();handleOpenInventoryModal('stock_out');}}>
                      {lang==='km'?'- នាំចេញស្តុក':'- Stock Out'}
                    </button>
                  </div>

                  {/* ── Stock Return ── */}
                  <div className="inv-op-card return" onClick={() => handleOpenInventoryModal('return')}>
                    <div className="inv-op-icon">↩️</div>
                    <div className="inv-op-title">{lang==='km'?'បង្វិលចូលស្តុក':'Stock Return'}</div>
                    <div className="inv-op-desc">{lang==='km'?'ទំនិញល្អ → ស្តុកលក់ · ខូច → ស្តុកខូច':'Good condition → Sellable · Damaged → Damaged stock'}</div>
                    <div className="inv-op-stat">+{inventorySummary.returnCount} {lang==='km'?'ឯកតាបានបង្វិល':'units returned'}</div>
                    <button type="button" className="inv-op-btn" onClick={(e)=>{e.stopPropagation();handleOpenInventoryModal('return');}}>
                      {lang==='km'?'↩ បង្វិលចូលស្តុក':'↩ Return'}
                    </button>
                  </div>

                  {/* ── Damaged Goods ── */}
                  <div className="inv-op-card damaged" onClick={() => handleOpenInventoryModal('damaged')}>
                    <div className="inv-op-icon">⚠️</div>
                    <div className="inv-op-title">{lang==='km'?'ទំនិញខូចខាត':'Damaged Goods'}</div>
                    <div className="inv-op-desc">{lang==='km'?'ស្តុកលក់ ↓ · ស្តុកខូច ↑ (មិនបញ្ចូលពីរដង)':'Sellable ↓ · Damaged ↑ (no double-counting)'}</div>
                    <div className="inv-op-stat">-{inventorySummary.damagedCount} {lang==='km'?'ឯកតាខូចខាត':'units damaged'}</div>
                    <button type="button" className="inv-op-btn" onClick={(e)=>{e.stopPropagation();handleOpenInventoryModal('damaged');}}>
                      {lang==='km'?'⚠ ទំនិញខូចខាត':'⚠ Damaged Goods'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Sub-tabs: Catalog vs Movement History */}
              <div className="inv-subtabs-wrap">
                <button type="button" className={`inv-subtab-btn ${invSubTab === 'catalog' ? 'active' : ''}`} onClick={() => setInvSubTab('catalog')}>
                  📦 {lang==='km'?'ស្តុកកាតាឡុក':'Stock Catalog'}
                  <span className="inv-subtab-count">{filteredInventoryProducts.length}</span>
                </button>
                <button type="button" className={`inv-subtab-btn ${invSubTab === 'allstock' ? 'active' : ''}`} onClick={() => setInvSubTab('allstock')}>
                  📊 {lang==='km'?'របាយការណ៍ស្តុក':'All Stock Report'}
                  <span className="inv-subtab-count">{products.length}</span>
                </button>
                <button type="button" className={`inv-subtab-btn ${invSubTab === 'movements' ? 'active' : ''}`} onClick={() => setInvSubTab('movements')}>
                  📜 {lang==='km'?'ប្រវត្តិចលនា':'Movement History'}
                  <span className="inv-subtab-count">{invMovements.length}</span>
                </button>
              </div>

              {/* VIEW 1: Stock Catalog */}
              {invSubTab === 'catalog' && (
                <div className="react-card">
                  {/* Search and Filters Bar */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', flex: 1 }}>
                      <div style={{ position: 'relative', minWidth: 260, flex: 1 }}>
                        <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', opacity: 0.6 }}>🔍</span>
                        <input
                          type="text"
                          className="form-control"
                          style={{ paddingLeft: 38, height: 38, borderRadius: 999 }}
                          placeholder={t.inventory.searchPlaceholder}
                          value={invSearch}
                          onChange={(e) => setInvSearch(e.target.value)}
                        />
                      </div>
                      <select
                        className="form-control"
                        style={{ width: 'auto', minWidth: 140, height: 38, borderRadius: 999 }}
                        value={invCategoryFilter}
                        onChange={(e) => setInvCategoryFilter(e.target.value)}
                      >
                        <option value="all">{lang === 'km' ? 'គ្រប់ប្រភេទទាំងអស់' : 'All Categories'}</option>
                        <option value="Men's">{lang === 'km' ? 'បុរស' : "Men's"}</option>
                        <option value="Women's">{lang === 'km' ? 'នារី' : "Women's"}</option>
                        <option value="Kids">{lang === 'km' ? 'កុមារ' : 'Kids'}</option>
                        <option value="Shoes">{lang === 'km' ? 'ស្បែកជើង' : 'Shoes'}</option>
                        <option value="Accessories">{lang === 'km' ? 'គ្រឿងតុបតែង' : 'Accessories'}</option>
                      </select>
                      <select
                        className="form-control"
                        style={{ width: 'auto', minWidth: 150, height: 38, borderRadius: 999 }}
                        value={invHealthFilter}
                        onChange={(e) => setInvHealthFilter(e.target.value)}
                      >
                        <option value="all">{t.inventory.filterAll}</option>
                        <option value="healthy">{t.inventory.filterHealthy}</option>
                        <option value="low">{t.inventory.filterLowStock}</option>
                        <option value="out">{t.inventory.filterOutStock}</option>
                      </select>
                    </div>

                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {lang === 'km' ? `បង្ហាញ ${filteredInventoryProducts.length} ក្នុងចំណោម ${products.length} មុខទំនិញ` : `Showing ${filteredInventoryProducts.length} of ${products.length} items`}
                    </div>
                  </div>

                  <div style={{ overflowX: 'auto' }}>
                    <table className="react-table">
                      <thead>
                        <tr>
                          <th>{t.inventory.colProduct}</th>
                          <th>{t.inventory.colCategory}</th>
                          <th style={{ textAlign: 'center' }}>{t.inventory.colCurrentUnits}</th>
                          <th>{t.inventory.colHealth}</th>
                          <th style={{ textAlign: 'center' }}>{t.inventory.colQuickAdjust}</th>
                          <th style={{ textAlign: 'center' }}>{lang === 'km' ? 'ប្រតិបត្តិការរហ័ស' : 'Operations'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredInventoryProducts.map((p) => (
                          <tr key={p.sku}>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <img
                                  src={p.image}
                                  alt={p.name}
                                  style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border)' }}
                                />
                                <div>
                                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{p.name}</div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                                    <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)', background: 'var(--warm-gray)', padding: '1px 6px', borderRadius: 4 }}>
                                      {p.sku}
                                    </span>
                                    {p.brand && (
                                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>· {p.brand}</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="badge badge-gray" style={{ borderRadius: 999, padding: '4px 10px', fontSize: 11.5 }}>
                                {p.cat === "Men's" ? (lang === 'km' ? 'បុរស' : "Men's") : p.cat === "Women's" ? (lang === 'km' ? 'នារី' : "Women's") : p.cat === 'Kids' ? (lang === 'km' ? 'កុមារ' : 'Kids') : p.cat === 'Shoes' ? (lang === 'km' ? 'ស្បែកជើង' : 'Shoes') : (lang === 'km' ? 'គ្រឿងតុបតែង' : p.cat)}
                              </span>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <input
                                type="number"
                                min="0"
                                className="form-control luxury-input-pill"
                                value={p.stock || 0}
                                onChange={(e) => adjustInventoryStock(p.sku, e.target.value, true)}
                                style={{ width: 88, height: 34, fontWeight: 700, textAlign: 'center', margin: '0 auto' }}
                              />
                            </td>
                            <td>
                              <span className={`stock-pill-health ${p.stock === 0 ? 'is-danger' : p.stock <= 10 ? 'is-warning' : 'is-healthy'}`}>
                                <span className="stock-dot" />
                                <span>{p.stock === 0 ? t.inventory.outStock : p.stock <= 10 ? t.inventory.lowStock : t.inventory.optimal}</span>
                              </span>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <div style={{ display: 'inline-flex', gap: 5, justifyContent: 'center' }}>
                                <button
                                  type="button"
                                  className="table-action-pill is-delete"
                                  style={{ width: 32, height: 30, padding: 0, fontSize: 11, fontWeight: 700 }}
                                  onClick={() => adjustInventoryStock(p.sku, -5)}
                                  title="-5 units"
                                >
                                  -5
                                </button>
                                <button
                                  type="button"
                                  className="table-action-pill is-delete"
                                  style={{ width: 32, height: 30, padding: 0, fontSize: 11, fontWeight: 700 }}
                                  onClick={() => adjustInventoryStock(p.sku, -1)}
                                  title="-1 unit"
                                >
                                  -1
                                </button>
                                <button
                                  type="button"
                                  className="table-action-pill"
                                  style={{
                                    width: 32,
                                    height: 30,
                                    padding: 0,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    background: 'rgba(16, 185, 129, 0.08)',
                                    color: '#059669',
                                    border: '1.5px solid rgba(16, 185, 129, 0.3)',
                                  }}
                                  onClick={() => adjustInventoryStock(p.sku, 1)}
                                  title="+1 unit"
                                >
                                  +1
                                </button>
                                <button
                                  type="button"
                                  className="table-action-pill"
                                  style={{
                                    width: 32,
                                    height: 30,
                                    padding: 0,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    background: 'rgba(16, 185, 129, 0.08)',
                                    color: '#059669',
                                    border: '1.5px solid rgba(16, 185, 129, 0.3)',
                                  }}
                                  onClick={() => adjustInventoryStock(p.sku, 5)}
                                  title="+5 units"
                                >
                                  +5
                                </button>
                              </div>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <div style={{ display: 'inline-flex', gap: 5, justifyContent: 'center' }}>
                                <button
                                  type="button"
                                  className="inv-row-op-btn op-in"
                                  onClick={() => handleOpenInventoryModal('stock_in', p.sku)}
                                  title={lang === 'km' ? 'នាំចូលស្តុក' : 'Stock In'}
                                >
                                  📥 {lang === 'km' ? 'នាំចូល' : 'In'}
                                </button>
                                <button
                                  type="button"
                                  className="inv-row-op-btn op-out"
                                  onClick={() => handleOpenInventoryModal('stock_out', p.sku)}
                                  title={lang === 'km' ? 'នាំចេញស្តុក' : 'Stock Out'}
                                >
                                  📤 {lang === 'km' ? 'នាំចេញ' : 'Out'}
                                </button>
                                <button
                                  type="button"
                                  className="inv-row-op-btn op-transfer"
                                  onClick={() => handleOpenInventoryModal('transfer', p.sku)}
                                  title={lang === 'km' ? 'ផ្ទេរស្តុក' : 'Transfer'}
                                >
                                  🔄 {lang === 'km' ? 'ផ្ទេរ' : 'Transfer'}
                                </button>
                                <button
                                  type="button"
                                  className="inv-row-op-btn op-return"
                                  onClick={() => handleOpenInventoryModal('return', p.sku)}
                                  title={lang === 'km' ? 'បង្វិលចូលស្តុក' : 'Return'}
                                >
                                  ↩️ {lang === 'km' ? 'បង្វិល' : 'Return'}
                                </button>
                                <button
                                  type="button"
                                  className="inv-row-op-btn op-damaged"
                                  onClick={() => handleOpenInventoryModal('damaged', p.sku)}
                                  title={lang === 'km' ? 'កត់ត្រាទំនិញខូចខាត' : 'Damaged Goods'}
                                >
                                  ⚠️ {lang === 'km' ? 'ខូច' : 'Damage'}
                                </button>
                                <button
                                  type="button"
                                  className="inv-row-op-btn op-count"
                                  onClick={() => handleOpenInventoryModal('count_stock', p.sku)}
                                  title={lang === 'km' ? 'រាប់ស្តុកជាក់ស្តែង' : 'Count Stock'}
                                >
                                  📝 {lang === 'km' ? 'រាប់' : 'Count'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              
              {/* ═══ ALL STOCK REPORT ═══ */}
              {invSubTab === 'allstock' && (() => {
                // Calculate stock per product using movement history
                const calcStock = (sku) => {
                  const moves = invMovements.filter(m => m.sku === sku);
                  let sellable = 0, damaged = 0;
                  moves.forEach(m => {
                    if (m.type === 'stock_in') { sellable += m.qty; }
                    else if (m.type === 'stock_out') { sellable -= m.qty; }
                    else if (m.type === 'return') {
                      const isGood = !(m.condition && (m.condition.toLowerCase().includes('damaged') || m.condition.toLowerCase().includes('ខូច')));
                      if (isGood) sellable += m.qty; else damaged += m.qty;
                    }
                    else if (m.type === 'damaged') { sellable -= m.qty; damaged += m.qty; }
                  });
                  return { sellable: Math.max(0, sellable), damaged: Math.max(0, damaged) };
                };

                const allStockRows = products.map(p => {
                  const moves = invMovements.filter(m => m.sku === p.sku);
                  let stockIn=0, stockOut=0, sellableReturns=0, damagedReturns=0, newlyDamaged=0;
                  moves.forEach(m => {
                    if (m.type === 'stock_in') stockIn += m.qty;
                    else if (m.type === 'stock_out') stockOut += m.qty;
                    else if (m.type === 'return') {
                      const isDmg = m.condition && (m.condition.toLowerCase().includes('damaged') || m.condition.toLowerCase().includes('ខូច'));
                      if (isDmg) damagedReturns += m.qty; else sellableReturns += m.qty;
                    }
                    else if (m.type === 'damaged') newlyDamaged += m.qty;
                  });
                  const currentSellable = Math.max(0, Number(p.stock || 0));
                  const openingSellable = currentSellable - stockIn + stockOut - sellableReturns + newlyDamaged;
                  const currentDamaged  = Math.max(0, damagedReturns + newlyDamaged);
                  const totalPhysical   = currentSellable + currentDamaged;
                  return { ...p, stockIn, stockOut, sellableReturns, damagedReturns, newlyDamaged, openingSellable, currentSellable, currentDamaged, totalPhysical };
                });

                const filtered = allStockRows.filter(r => {
                  const matchQ = !asSearch || r.name?.toLowerCase().includes(asSearch.toLowerCase()) || r.sku?.toLowerCase().includes(asSearch.toLowerCase());
                  const matchC = asCatFilter === 'all' || r.cat === asCatFilter;
                  const matchS = asStatusFilter === 'all' || (asStatusFilter === 'out' && r.currentSellable === 0) || (asStatusFilter === 'low' && r.currentSellable > 0 && r.currentSellable <= 10) || (asStatusFilter === 'healthy' && r.currentSellable > 10) || (asStatusFilter === 'damaged' && r.currentDamaged > 0);
                  return matchQ && matchC && matchS;
                });

                const totalSellable  = allStockRows.reduce((s,r) => s + r.currentSellable, 0);
                const totalDamaged   = allStockRows.reduce((s,r) => s + r.currentDamaged, 0);
                const totalPhysical  = allStockRows.reduce((s,r) => s + r.totalPhysical, 0);
                const lowStockCount  = allStockRows.filter(r => r.currentSellable > 0 && r.currentSellable <= 10).length;
                const outOfStock     = allStockRows.filter(r => r.currentSellable === 0).length;

                const exportCSV = () => {
                  const header = ['Product','SKU','Category','Opening Sellable','Stock In','Stock Out','Sellable Returns','Damaged Returns','Newly Damaged','Current Sellable','Current Damaged','Total Physical'];
                  const rows = filtered.map(r => [r.name, r.sku, r.cat||r.category, r.openingSellable, r.stockIn, r.stockOut, r.sellableReturns, r.damagedReturns, r.newlyDamaged, r.currentSellable, r.currentDamaged, r.totalPhysical]);
                  const csv = [header, ...rows].map(row => row.map(c => `"${String(c||'').replace(/"/g,'""')}"`).join(',')).join('\n');
                  const a = document.createElement('a');
                  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
                  a.download = `all-stock-report-${new Date().toISOString().slice(0,10)}.csv`;
                  a.click();
                };

                return (
                  <div id="inventory-all-stock-content" className="inventory-all-stock-content">
                    {/* Summary KPI Cards */}
                    <div className="react-kpi-grid" style={{ marginBottom: 20 }}>
                      <div className="admin-kpi-modern">
                        <div className="admin-kpi-head"><span className="admin-kpi-label">{lang==='km'?'ផលិតផលសរុប':'Total Products'}</span><div className="admin-kpi-icon-wrap">📦</div></div>
                        <div className="admin-kpi-val">{allStockRows.length}</div>
                        <div className="admin-kpi-sub">{lang==='km'?'មុខទំនិញ':'items in catalog'}</div>
                      </div>
                      <div className="admin-kpi-modern">
                        <div className="admin-kpi-head"><span className="admin-kpi-label">{lang==='km'?'ស្តុកអាចលក់':'Total Sellable'}</span><div className="admin-kpi-icon-wrap" style={{background:'rgba(16,185,129,0.12)',color:'#059669',borderColor:'rgba(16,185,129,0.25)'}}>✓</div></div>
                        <div className="admin-kpi-val" style={{color:'#059669'}}>{totalSellable}</div>
                        <div className="admin-kpi-sub">{lang==='km'?'ឯកតា':'units sellable'}</div>
                      </div>
                      <div className="admin-kpi-modern">
                        <div className="admin-kpi-head"><span className="admin-kpi-label">{lang==='km'?'ស្តុកខូច':'Total Damaged'}</span><div className="admin-kpi-icon-wrap" style={{background:'rgba(225,29,72,0.12)',color:'#e11d48',borderColor:'rgba(225,29,72,0.25)'}}>⚠</div></div>
                        <div className="admin-kpi-val" style={{color:'#e11d48'}}>{totalDamaged}</div>
                        <div className="admin-kpi-sub">{lang==='km'?'ឯកតា':'units damaged'}</div>
                      </div>
                      <div className="admin-kpi-modern">
                        <div className="admin-kpi-head"><span className="admin-kpi-label">{lang==='km'?'ស្តុករូបភ':'Total Physical'}</span><div className="admin-kpi-icon-wrap" style={{background:'rgba(59,130,246,0.12)',color:'#2563eb',borderColor:'rgba(59,130,246,0.25)'}}>📊</div></div>
                        <div className="admin-kpi-val">{totalPhysical}</div>
                        <div className="admin-kpi-sub">{lang==='km'?'ឯកតា':'sellable + damaged'}</div>
                      </div>
                      <div className="admin-kpi-modern">
                        <div className="admin-kpi-head"><span className="admin-kpi-label">{lang==='km'?'ស្តុកទាប':'Low Stock'}</span><div className="admin-kpi-icon-wrap" style={{background:'rgba(245,158,11,0.12)',color:'#d97706',borderColor:'rgba(245,158,11,0.25)'}}>⚡</div></div>
                        <div className="admin-kpi-val" style={{color:'#d97706'}}>{lowStockCount}</div>
                        <div className="admin-kpi-sub">≤10 {lang==='km'?'ឯកតា':'units left'}</div>
                      </div>
                      <div className="admin-kpi-modern">
                        <div className="admin-kpi-head"><span className="admin-kpi-label">{lang==='km'?'អស់ស្តុក':'Out of Stock'}</span><div className="admin-kpi-icon-wrap" style={{background:'rgba(239,68,68,0.12)',color:'#dc2626',borderColor:'rgba(239,68,68,0.25)'}}>✕</div></div>
                        <div className="admin-kpi-val" style={{color:'#dc2626'}}>{outOfStock}</div>
                        <div className="admin-kpi-sub">{lang==='km'?'ផលិតផលអស់':'products depleted'}</div>
                      </div>
                    </div>

                    {/* Filters + Export */}
                    <div className="react-card" style={{marginBottom:16}}>
                      <div style={{display:'flex',flexWrap:'wrap',gap:10,alignItems:'center',justifyContent:'space-between'}}>
                        <div style={{display:'flex',flexWrap:'wrap',gap:8,flex:1}}>
                          <div style={{position:'relative',minWidth:200,flex:1}}>
                            <span style={{position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',opacity:0.5}}>🔍</span>
                            <input type="text" className="form-control" style={{paddingLeft:34,height:36,borderRadius:999}} placeholder={lang==='km'?'ស្វែងរកឈ្មោះ ឬ SKU...':'Search product name or SKU...'} value={asSearch} onChange={e=>setAsSearch(e.target.value)} />
                          </div>
                          <select className="form-control" style={{height:36,borderRadius:999,minWidth:130}} value={asCatFilter} onChange={e=>setAsCatFilter(e.target.value)}>
                            <option value="all">{lang==='km'?'គ្រប់ប្រភេទ':'All Categories'}</option>
                            <option value="Men's">{lang==='km'?'បុរស':"Men's"}</option>
                            <option value="Women's">{lang==='km'?'នារី':"Women's"}</option>
                            <option value="Kids">{lang==='km'?'កុមារ':'Kids'}</option>
                            <option value="Shoes">{lang==='km'?'ស្បែកជើង':'Shoes'}</option>
                            <option value="Accessories">{lang==='km'?'គ្រឿងតុបតែង':'Accessories'}</option>
                          </select>
                          <select className="form-control" style={{height:36,borderRadius:999,minWidth:140}} value={asStatusFilter} onChange={e=>setAsStatusFilter(e.target.value)}>
                            <option value="all">{lang==='km'?'ស្ថានភាពទាំងអស់':'All Statuses'}</option>
                            <option value="healthy">{lang==='km'?'ស្តុកល្អ':'Healthy (&gt;10)'}</option>
                            <option value="low">{lang==='km'?'ស្តុកទាប':'Low Stock (1-10)'}</option>
                            <option value="out">{lang==='km'?'អស់ស្តុក':'Out of Stock'}</option>
                            <option value="damaged">{lang==='km'?'មានទំនិញខូច':'Has Damaged'}</option>
                          </select>
                        </div>
                        <div style={{display:'flex',gap:8}}>
                          <button type="button" className="btn-luxury-action-pill is-primary" style={{height:36,padding:'0 14px',fontSize:12,display:'inline-flex',alignItems:'center',gap:5}} onClick={exportCSV}>
                            📥 {lang==='km'?'នាំចេញ CSV':'Export CSV'}
                          </button>
                          <button type="button" className="btn-luxury-action-pill is-secondary" style={{height:36,padding:'0 14px',fontSize:12,display:'inline-flex',alignItems:'center',gap:5}} onClick={()=>window.print()}>
                            🖨️ {lang==='km'?'បោះពុម្ព':'Print'}
                          </button>
                        </div>
                      </div>
                      <div style={{fontSize:12,color:'var(--text-muted)',marginTop:8}}>
                        {lang==='km'?`បង្ហាញ ${filtered.length} ក្នុងចំណោម ${allStockRows.length} ផលិតផល`:`Showing ${filtered.length} of ${allStockRows.length} products`}
                      </div>
                    </div>

                    {/* All Stock Report Table */}
                    <div className="react-card" style={{overflowX:'auto'}}>
                      <table className="react-table" style={{minWidth:1000}}>
                        <thead>
                          <tr>
                            <th style={{minWidth:160}}>{lang==='km'?'ផលិតផល':'Product'}</th>
                            <th>SKU</th>
                            <th>{lang==='km'?'ប្រភេទ':'Category'}</th>
                            <th style={{textAlign:'center',background:'rgba(16,185,129,0.06)'}}>{lang==='km'?'ស្តុកមូលដ្ឋាន':'Opening'}</th>
                            <th style={{textAlign:'center',background:'rgba(16,185,129,0.06)',color:'#059669'}}>+{lang==='km'?'នាំចូល':'Stock In'}</th>
                            <th style={{textAlign:'center',background:'rgba(239,68,68,0.06)',color:'#dc2626'}}>-{lang==='km'?'នាំចេញ':'Stock Out'}</th>
                            <th style={{textAlign:'center',background:'rgba(139,92,246,0.06)',color:'#7c3aed'}}>+{lang==='km'?'បង្វិលល្អ':'Good Rtn'}</th>
                            <th style={{textAlign:'center',background:'rgba(225,29,72,0.06)',color:'#e11d48'}}>+{lang==='km'?'បង្វិលខូច':'Dmg Rtn'}</th>
                            <th style={{textAlign:'center',background:'rgba(239,68,68,0.06)',color:'#dc2626'}}>-{lang==='km'?'ខូចថ្មី':'New Dmg'}</th>
                            <th style={{textAlign:'center',background:'rgba(16,185,129,0.1)',fontWeight:800,color:'#059669'}}>{lang==='km'?'ស្តុកអាចលក់':'Sellable'}</th>
                            <th style={{textAlign:'center',background:'rgba(225,29,72,0.1)',fontWeight:800,color:'#e11d48'}}>{lang==='km'?'ស្តុកខូច':'Damaged'}</th>
                            <th style={{textAlign:'center',background:'rgba(59,130,246,0.1)',fontWeight:800,color:'#2563eb'}}>{lang==='km'?'សរុបរូបភ':'Physical'}</th>
                            <th style={{textAlign:'center'}}>{lang==='km'?'ស្ថានភាព':'Status'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.length === 0 ? (
                            <tr><td colSpan={13} style={{textAlign:'center',padding:32,color:'var(--text-muted)'}}>
                              <div style={{fontSize:32,marginBottom:8}}>📊</div>
                              <div>{lang==='km'?'មិនមានទំនិញ':'No products found'}</div>
                            </td></tr>
                          ) : filtered.map(r => {
                            const status = r.currentSellable === 0 ? 'OUT' : r.currentSellable <= 10 ? 'LOW' : 'OK';
                            return (
                              <tr key={r.sku}>
                                <td>
                                  <div style={{display:'flex',alignItems:'center',gap:8}}>
                                    <img src={r.image} alt={r.name} style={{width:36,height:36,borderRadius:8,objectFit:'cover',border:'1px solid var(--border)'}} />
                                    <span style={{fontWeight:600,fontSize:12.5}}>{r.name}</span>
                                  </div>
                                </td>
                                <td><code style={{fontSize:11,background:'var(--warm-gray)',padding:'2px 6px',borderRadius:4}}>{r.sku}</code></td>
                                <td><span style={{fontSize:11,background:'rgba(197,160,89,0.1)',padding:'2px 8px',borderRadius:999,fontWeight:600}}>{r.cat||r.category}</span></td>
                                <td style={{textAlign:'center'}}>{r.openingSellable}</td>
                                <td style={{textAlign:'center',color:'#059669',fontWeight:700}}>+{r.stockIn}</td>
                                <td style={{textAlign:'center',color:'#dc2626',fontWeight:700}}>-{r.stockOut}</td>
                                <td style={{textAlign:'center',color:'#7c3aed',fontWeight:700}}>+{r.sellableReturns}</td>
                                <td style={{textAlign:'center',color:'#e11d48',fontWeight:700}}>+{r.damagedReturns}</td>
                                <td style={{textAlign:'center',color:'#dc2626',fontWeight:700}}>-{r.newlyDamaged}</td>
                                <td style={{textAlign:'center'}}>
                                  <span style={{fontWeight:900,fontSize:14,color: r.currentSellable===0?'#dc2626':r.currentSellable<=10?'#d97706':'#059669'}}>{r.currentSellable}</span>
                                </td>
                                <td style={{textAlign:'center'}}>
                                  <span style={{fontWeight:700,fontSize:13,color:r.currentDamaged>0?'#e11d48':'var(--text-muted)'}}>{r.currentDamaged}</span>
                                </td>
                                <td style={{textAlign:'center'}}>
                                  <span style={{fontWeight:800,fontSize:13,color:'#2563eb'}}>{r.totalPhysical}</span>
                                </td>
                                <td style={{textAlign:'center'}}>
                                  <span style={{
                                    display:'inline-flex',alignItems:'center',gap:4,padding:'3px 10px',borderRadius:999,fontSize:11,fontWeight:800,
                                    background:status==='OUT'?'rgba(239,68,68,0.1)':status==='LOW'?'rgba(245,158,11,0.1)':'rgba(16,185,129,0.1)',
                                    color:status==='OUT'?'#dc2626':status==='LOW'?'#d97706':'#059669',
                                    border:`1px solid ${status==='OUT'?'rgba(239,68,68,0.3)':status==='LOW'?'rgba(245,158,11,0.3)':'rgba(16,185,129,0.3)'}`,
                                  }}>
                                    {status==='OUT'?'OUT OF STOCK':status==='LOW'?'LOW STOCK':'HEALTHY'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        {/* Grand Totals Footer */}
                        <tfoot>
                          <tr style={{background:'rgba(197,160,89,0.06)',fontWeight:800}}>
                            <td colSpan={3} style={{padding:'10px 14px',fontWeight:800}}>{lang==='km'?'សរុបទាំងអស់':'Grand Total'}</td>
                            <td style={{textAlign:'center'}}>{filtered.reduce((s,r)=>s+r.openingSellable,0)}</td>
                            <td style={{textAlign:'center',color:'#059669'}}>+{filtered.reduce((s,r)=>s+r.stockIn,0)}</td>
                            <td style={{textAlign:'center',color:'#dc2626'}}>-{filtered.reduce((s,r)=>s+r.stockOut,0)}</td>
                            <td style={{textAlign:'center',color:'#7c3aed'}}>+{filtered.reduce((s,r)=>s+r.sellableReturns,0)}</td>
                            <td style={{textAlign:'center',color:'#e11d48'}}>+{filtered.reduce((s,r)=>s+r.damagedReturns,0)}</td>
                            <td style={{textAlign:'center',color:'#dc2626'}}>-{filtered.reduce((s,r)=>s+r.newlyDamaged,0)}</td>
                            <td style={{textAlign:'center',color:'#059669',fontSize:15}}>{filtered.reduce((s,r)=>s+r.currentSellable,0)}</td>
                            <td style={{textAlign:'center',color:'#e11d48',fontSize:15}}>{filtered.reduce((s,r)=>s+r.currentDamaged,0)}</td>
                            <td style={{textAlign:'center',color:'#2563eb',fontSize:15}}>{filtered.reduce((s,r)=>s+r.totalPhysical,0)}</td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                );
              })()}

{/* VIEW 2: Movement History */}
              {invSubTab === 'movements' && (
                <div className="react-card">
                  {/* Movement Type Filter Pills */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <button
                        type="button"
                        className={`table-action-pill ${invMovementFilter === 'all' ? 'is-active' : ''}`}
                        onClick={() => setInvMovementFilter('all')}
                        style={invMovementFilter === 'all' ? { background: 'var(--primary)', color: '#fff', borderColor: 'var(--primary)' } : {}}
                      >
                        {lang === 'km' ? 'ទាំងអស់' : 'All'} ({invMovements.length})
                      </button>
                      <button
                        type="button"
                        className={`table-action-pill ${invMovementFilter === 'stock_in' ? 'is-active' : ''}`}
                        onClick={() => setInvMovementFilter('stock_in')}
                        style={invMovementFilter === 'stock_in' ? { background: 'rgba(16, 185, 129, 0.15)', color: '#059669', borderColor: '#059669' } : {}}
                      >
                        📥 {lang === 'km' ? 'នាំចូលស្តុក' : 'Stock In'} ({invMovements.filter(m => m.type === 'stock_in').length})
                      </button>
                      <button
                        type="button"
                        className={`table-action-pill ${invMovementFilter === 'stock_out' ? 'is-active' : ''}`}
                        onClick={() => setInvMovementFilter('stock_out')}
                        style={invMovementFilter === 'stock_out' ? { background: 'rgba(239, 68, 68, 0.15)', color: '#dc2626', borderColor: '#dc2626' } : {}}
                      >
                        📤 {lang === 'km' ? 'នាំចេញស្តុក' : 'Stock Out'} ({invMovements.filter(m => m.type === 'stock_out').length})
                      </button>
                      <button
                        type="button"
                        className={`table-action-pill ${invMovementFilter === 'transfer' ? 'is-active' : ''}`}
                        onClick={() => setInvMovementFilter('transfer')}
                        style={invMovementFilter === 'transfer' ? { background: 'rgba(59, 130, 246, 0.15)', color: '#2563eb', borderColor: '#2563eb' } : {}}
                      >
                        🔄 {lang === 'km' ? 'ផ្ទេរស្តុក' : 'Transfer'} ({invMovements.filter(m => m.type === 'transfer').length})
                      </button>
                      <button
                        type="button"
                        className={`table-action-pill ${invMovementFilter === 'return' ? 'is-active' : ''}`}
                        onClick={() => setInvMovementFilter('return')}
                        style={invMovementFilter === 'return' ? { background: 'rgba(245, 158, 11, 0.15)', color: '#d97706', borderColor: '#d97706' } : {}}
                      >
                        ↩️ {lang === 'km' ? 'បង្វិលចូលស្តុក' : 'Return'} ({invMovements.filter(m => m.type === 'return').length})
                      </button>
                      <button
                        type="button"
                        className={`table-action-pill ${invMovementFilter === 'damaged' ? 'is-active' : ''}`}
                        onClick={() => setInvMovementFilter('damaged')}
                        style={invMovementFilter === 'damaged' ? { background: 'rgba(225, 29, 72, 0.15)', color: '#e11d48', borderColor: '#e11d48' } : {}}
                      >
                        ⚠️ {lang === 'km' ? 'ទំនិញខូចខាត' : 'Damaged'} ({invMovements.filter(m => m.type === 'damaged').length})
                      </button>
                      <button
                        type="button"
                        className={`table-action-pill ${invMovementFilter === 'count_stock' ? 'is-active' : ''}`}
                        onClick={() => setInvMovementFilter('count_stock')}
                        style={invMovementFilter === 'count_stock' ? { background: 'rgba(217, 119, 6, 0.15)', color: '#d97706', borderColor: '#d97706' } : {}}
                      >
                        📝 {lang === 'km' ? 'រាប់ស្តុក' : 'Count Stock'} ({invMovements.filter(m => m.type === 'count_stock').length})
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn-luxury-action-pill is-primary"
                        style={{ height: 34, padding: '0 14px', fontSize: 12 }}
                        onClick={() => handleOpenInventoryModal('stock_in')}
                      >
                        + {lang === 'km' ? 'កត់ត្រាចលនាថ្មី' : 'Record Movement'}
                      </button>
                    </div>
                  </div>

                  {filteredInventoryMovements.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
                      <div style={{ fontSize: 32, marginBottom: 8 }}>📋</div>
                      <div style={{ fontWeight: 600 }}>{t.inventory.noMovements}</div>
                    </div>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table className="react-table">
                        <thead>
                          <tr>
                            <th>{lang==='km'?'ថ្ងៃខែ':'Date'}</th>
                            <th>{lang==='km'?'ផលិតផល':'Product'}</th>
                            <th>{lang==='km'?'ប្រភេទ':'Type'}</th>
                            <th style={{textAlign:'center'}}>{lang==='km'?'ចំនួន':'Qty'}</th>
                            <th style={{textAlign:'center',color:'#059669'}}>{lang==='km'?'ស្តុកអាចលក់':'Sellable'}</th>
                            <th style={{textAlign:'center',color:'#e11d48'}}>{lang==='km'?'ស្តុកខូច':'Damaged'}</th>
                            <th>{lang==='km'?'លេខយោង':'Reference'}</th>
                            <th>{lang==='km'?'មូលហេតុ/កំណត់ចំណាំ':'Reason/Notes'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredInventoryMovements.map((m) => {
                            const isPositive = m.type === 'stock_in' || m.type === 'return';
                            const isCount = m.type === 'count_stock';
                            const isDamaged = m.type === 'damaged';
                            const typeBadgeClass = `inv-type-badge badge-type-${m.type}`;
                            const typeLabel =
                              m.type === 'stock_in'
                                ? (lang === 'km' ? '📥 នាំចូលស្តុក' : '📥 Stock In')
                                : m.type === 'stock_out'
                                ? (lang === 'km' ? '📤 នាំចេញស្តុក' : '📤 Stock Out')
                                : m.type === 'transfer'
                                ? (lang === 'km' ? '🔄 ផ្ទេរស្តុក' : '🔄 Transfer')
                                : m.type === 'return'
                                ? (lang === 'km' ? '↩️ បង្វិលចូលស្តុក' : '↩️ Return')
                                : m.type === 'damaged'
                                ? (lang === 'km' ? '⚠️ ទំនិញខូចខាត' : '⚠️ Damaged Goods')
                                : (lang === 'km' ? '📝 រាប់ស្តុកជាក់ស្តែង' : '📝 Count Stock');

                            return (
                              <tr key={m.id}>
                                <td style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                  {m.dateStr || new Date(m.timestamp).toLocaleDateString()}
                                </td>
                                <td>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    {m.productImage && (
                                      <img
                                        src={m.productImage}
                                        alt={m.productName}
                                        style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border)' }}
                                      />
                                    )}
                                    <div>
                                      <div style={{ fontWeight: 600, fontSize: 13 }}>{m.productName}</div>
                                      <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>{m.sku}</div>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <span className={typeBadgeClass}>{typeLabel}</span>
                                </td>
                                <td style={{ textAlign: 'center', fontWeight: 800, fontSize: 13.5, color: isPositive ? '#059669' : '#dc2626' }}>
                                  {isPositive ? `+${m.qty}` : `-${m.qty}`}
                                </td>
                                <td style={{ textAlign: 'center', whiteSpace: 'nowrap', fontSize: 12 }}>
                                  <div style={{ fontWeight: 700, color: '#059669' }}>
                                    {m.stockBefore}<span style={{ margin: '0 4px', opacity: 0.4 }}>→</span>{m.stockAfter}
                                  </div>
                                </td>
                                <td style={{ textAlign: 'center', whiteSpace: 'nowrap', fontSize: 12 }}>
                                  {(() => {
                                    const dmgBefore = m.damagedBefore ?? 0;
                                    const dmgAfter  = m.damagedAfter  ?? 0;
                                    if (dmgBefore === dmgAfter && dmgAfter === 0) return <span style={{ color: 'var(--text-muted)' }}>—</span>;
                                    return <div style={{ fontWeight: 700, color: '#e11d48' }}>{dmgBefore}<span style={{ margin: '0 4px', opacity: 0.4 }}>→</span>{dmgAfter}</div>;
                                  })()}
                                </td>
                                <td>
                                  <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--text-primary)' }}>
                                    {m.reference || '—'}
                                  </div>
                                  {m.location && (
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                      📍 {m.location}
                                    </div>
                                  )}
                                  {m.supplier && (
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                      🏢 {m.supplier}
                                    </div>
                                  )}
                                </td>
                                <td>
                                  <div style={{ fontSize: 12, color: 'var(--text-primary)' }}>
                                    {m.reason || '—'}
                                  </div>
                                  {m.notes && m.notes !== m.reason && (
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic', marginTop: 2 }}>
                                      {m.notes}
                                    </div>
                                  )}
                                  {m.condition && (
                                    <div style={{ fontSize: 10.5, color: '#059669', marginTop: 2 }}>
                                      ✓ {m.condition}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}


          {/* ── 5. USERS & CUSTOMERS ── */}
          {activeTab === 'users' && (() => {
            const adminCount = users.filter((u) => u.roles?.includes('super_admin') || String(u.email || '').toLowerCase().includes('adminstore')).length;
            const customerCount = users.filter((u) => !u.roles?.includes('super_admin') && !String(u.email || '').toLowerCase().includes('adminstore')).length;
            const qUser = userSearch.trim().toLowerCase();
            const visibleUsers = qUser
              ? users.filter((u) =>
                  String(u.name || '').toLowerCase().includes(qUser) ||
                  String(u.email || '').toLowerCase().includes(qUser) ||
                  String(u.phone || '').toLowerCase().includes(qUser) ||
                  (Array.isArray(u.devices) && u.devices.some((d) => String(d).toLowerCase().includes(qUser)))
                )
              : users;

            return (
              <div>
                {/* User Metric Pills */}
                <div className="react-kpi-grid" style={{ marginBottom: 18 }}>
                  <div className="admin-kpi-modern">
                    <div className="admin-kpi-head">
                      <span className="admin-kpi-label">{t.users.totalAccounts}</span>
                      <div className="admin-kpi-icon-wrap">👥</div>
                    </div>
                    <div className="admin-kpi-val">{users.length}</div>
                    <div className="admin-kpi-sub">{t.users.totalAccountsSub}</div>
                  </div>

                  <div className="admin-kpi-modern">
                    <div className="admin-kpi-head">
                      <span className="admin-kpi-label">{t.users.superAdmin}</span>
                      <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(201, 169, 110, 0.16)', color: 'var(--accent-dark)', borderColor: 'rgba(201, 169, 110, 0.3)' }}>🛡️</div>
                    </div>
                    <div className="admin-kpi-val" style={{ color: 'var(--accent-dark)' }}>{adminCount}</div>
                    <div className="admin-kpi-sub">{t.users.superAdminSub}</div>
                  </div>

                  <div className="admin-kpi-modern">
                    <div className="admin-kpi-head">
                      <span className="admin-kpi-label">{t.users.activeCustomers}</span>
                      <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#059669', borderColor: 'rgba(16, 185, 129, 0.25)' }}>🛍️</div>
                    </div>
                    <div className="admin-kpi-val" style={{ color: '#059669' }}>
                      {customerCount}
                    </div>
                    <div className="admin-kpi-sub">{t.users.activeCustomersSub}</div>
                  </div>
                </div>

                <div className="react-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                    <h3 style={{ margin: 0 }}>{t.users.cardTitle.replace('{count}', visibleUsers.length)}</h3>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input
                        type="text"
                        className="form-control luxury-search-pill"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder={lang === 'km' ? 'ស្វែងរកឈ្មោះ, អ៊ីមែល ឬឧបករណ៍...' : 'Search name, email, phone, device...'}
                        style={{ width: 230, height: 36, borderRadius: 999, padding: '0 14px', fontSize: 12.5 }}
                      />
                      <button type="button" className="btn-luxury-action-pill is-outline" onClick={fetchUsers}>
                        {t.users.refreshBtn}
                      </button>
                      <button type="button" className="btn-luxury-action-pill is-primary" onClick={() => setNewUserModal(true)}>
                        {t.users.addUserBtn}
                      </button>
                    </div>
                  </div>

                  {usersError === 'unauthorized' && (
                    <div style={{
                      marginBottom: 16,
                      padding: '16px 18px',
                      borderRadius: 14,
                      background: 'rgba(245, 158, 11, 0.1)',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 12,
                    }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13.5, color: '#b45309', marginBottom: 4 }}>
                          🔐 {lang === 'km'
                            ? 'សម័យចូលគណនី Admin ត្រូវការភ្ជាប់ឡើងវិញដើម្បីទាញយកបញ្ជីអ្នកប្រើប្រាស់ផ្ទាល់ពីម៉ាស៊ីនមេ'
                            : 'Admin session needs reconnection to sync live users across devices'}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {lang === 'km'
                            ? 'សូមចូលគណនី AdminStore ម្ដងទៀត ដើម្បីមើលអ្នកប្រើប្រាស់ទាំងអស់ពីគ្រប់ឧបករណ៍។'
                            : 'Please sign in again as AdminStore to load registered accounts from your base device and other devices.'}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-luxury-action-pill is-primary"
                        onClick={() => {
                          clearAuth();
                          onNavigate('/admin/login');
                        }}
                      >
                        {lang === 'km' ? 'ចូលគណនីម្ដងទៀត' : 'Sign In Again'}
                      </button>
                    </div>
                  )}

                  {usersError === 'network' && (
                    <div style={{
                      marginBottom: 16,
                      padding: '14px 18px',
                      borderRadius: 14,
                      background: 'rgba(239, 68, 68, 0.08)',
                      border: '1px solid rgba(239, 68, 68, 0.25)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 12,
                    }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#dc2626' }}>
                        {lang === 'km' ? 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមសាកល្បងម្ដងទៀត។' : 'Could not load users from server. Server may be waking up.'}
                      </span>
                      <button type="button" className="btn-luxury-action-pill is-outline" onClick={fetchUsers}>
                        {lang === 'km' ? 'សាកល្បងម្ដងទៀត' : 'Retry'}
                      </button>
                    </div>
                  )}

                  {usersLoading ? (
                    <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-muted)' }}>{t.users.loadingUsers}</div>
                  ) : visibleUsers.length === 0 ? (
                    <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
                      {usersError
                        ? (lang === 'km' ? 'មិនទាន់មានទិន្នន័យអ្នកប្រើប្រាស់បង្ហាញនៅឡើយទេ។' : 'No synced user records loaded yet.')
                        : (lang === 'km' ? 'រកមិនឃើញអ្នកប្រើប្រាស់ដែលត្រូវនឹងការស្វែងរកឡើយ។' : 'No users found.')}
                    </div>
                  ) : (
                    <div className="table-responsive" style={{ overflowX: 'auto' }}>
                      <table className="react-table">
                        <thead>
                          <tr>
                            <th>{t.users.colUser}</th>
                            <th>{t.users.colEmail}</th>
                            <th>{t.users.colRole}</th>
                            <th>{t.users.colStatus}</th>
                            <th>{t.users.colAction}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleUsers.map((u) => {
                            const isSuperAdmin = u.roles?.includes('super_admin') || String(u.email || '').toLowerCase().includes('adminstore');
                            const customerAvatar = u.avatar || u.avatar_url || (u.email?.includes('hunnengnim') ? '/avatars/hunnengnim.jpg' : (u.email?.includes('neng1207') ? '/avatars/neng.jpg' : ''));
                            const avatarSrc = isSuperAdmin
                              ? (resolveAvatarUrl(avatarPreview || user?.avatar_url || user?.avatar || u.avatar, true) || '/avatars/admin_avatar.jpg')
                              : (resolveAvatarUrl(customerAvatar, false));

                            return (
                              <tr key={u.id}>
                                <td>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <div style={{ position: 'relative', width: 36, height: 36, flexShrink: 0 }}>
                                      {avatarSrc ? (
                                        <img
                                          src={avatarSrc}
                                          alt={u.name}
                                          style={{
                                            width: 36,
                                            height: 36,
                                            borderRadius: '50%',
                                            objectFit: 'cover',
                                            border: isSuperAdmin ? '2px solid #d4af37' : '2px solid #3b82f6',
                                            boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                                            display: 'block',
                                          }}
                                          onError={(e) => {
                                            if (isSuperAdmin) {
                                              e.currentTarget.onerror = null;
                                              e.currentTarget.src = '/avatars/admin_avatar.jpg';
                                              return;
                                            }
                                            if (!e.currentTarget.dataset.retried) {
                                              e.currentTarget.dataset.retried = 'true';
                                              if (u.email?.includes('hunnengnim')) {
                                                e.currentTarget.src = '/avatars/hunnengnim.jpg';
                                                return;
                                              }
                                              if (u.email?.includes('neng1207')) {
                                                e.currentTarget.src = '/avatars/neng.jpg';
                                                return;
                                              }
                                            }
                                            e.currentTarget.style.display = 'none';
                                            if (e.currentTarget.nextSibling) {
                                              e.currentTarget.nextSibling.style.display = 'flex';
                                            }
                                          }}
                                        />
                                      ) : null}
                                      <div style={{
                                        width: 36,
                                        height: 36,
                                        borderRadius: '50%',
                                        background: isSuperAdmin ? 'linear-gradient(135deg, #d4af37, #b8860b)' : 'rgba(59, 130, 246, 0.15)',
                                        color: isSuperAdmin ? '#0b0f19' : '#2563eb',
                                        display: avatarSrc ? 'none' : 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontWeight: 800,
                                        fontSize: 13,
                                      }}>
                                        {(u.name || 'U')[0].toUpperCase()}
                                      </div>
                                    </div>
                                    <div>
                                      <div style={{ fontWeight: 700 }}>
                                        {u.email?.includes('hunnengnim') ? 'Nim' : (u.email?.includes('neng1207') ? 'Neng Neng12' : u.name)}
                                      </div>
                                      <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                        <span>ID #{u.id}</span>
                                        {u.created_at && <span>· {u.created_at}</span>}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span>{u.email}</span>
                                  {u.email?.includes('gmail.com') || u.email_verified ? (
                                    <span style={{
                                      fontSize: 10.5,
                                      padding: '2px 8px',
                                      borderRadius: 999,
                                      background: 'rgba(59, 130, 246, 0.1)',
                                      color: '#2563eb',
                                      fontWeight: 700,
                                    }}>
                                      Google ✓
                                    </span>
                                  ) : null}
                                </div>
                                {(Array.isArray(u.devices) && u.devices.length > 0) || u.last_login_at ? (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                                    {Array.isArray(u.devices) && u.devices.map((dev) => (
                                      <span
                                        key={dev}
                                        style={{
                                          fontSize: 10,
                                          padding: '1px 7px',
                                          borderRadius: 999,
                                          background: 'rgba(200, 169, 106, 0.14)',
                                          color: '#9a7424',
                                          fontWeight: 700,
                                        }}
                                      >
                                        {dev === 'Mobile' ? '📱 Mobile' : dev === 'Tablet' ? '📲 Tablet' : dev === 'Computer' ? '💻 Computer' : `🌐 ${dev}`}
                                      </span>
                                    ))}
                                    {u.last_login_at && (
                                      <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                                        · {u.last_login_at}
                                      </span>
                                    )}
                                  </div>
                                ) : null}
                              </td>
                              <td>
                                {u.roles?.includes('super_admin') ? (
                                  <span className="badge badge-gold" style={{ borderRadius: 999, padding: '4px 12px' }}>{t.users.roleSuperAdmin}</span>
                                ) : (
                                  <span className="badge badge-gray" style={{ borderRadius: 999, padding: '4px 12px' }}>{t.users.roleCustomer}</span>
                                )}
                              </td>
                              <td>
                                <span className={`badge ${u.is_active ? 'badge-green' : 'badge-red'}`} style={{ borderRadius: 999, padding: '4px 12px' }}>
                                  {u.is_active ? t.users.statusActive : t.users.statusDisabled}
                                </span>
                              </td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <button
                                    type="button"
                                    className="table-action-pill is-edit"
                                    onClick={() => handleToggleUserStatus(u.id)}
                                  >
                                    {u.is_active ? t.users.btnDisable : t.users.btnEnable}
                                  </button>
                                  {!u.roles?.includes('super_admin') && u.id !== 1 && (
                                    <button
                                      type="button"
                                      className="table-action-pill is-delete"
                                      onClick={() => handleDeleteUser(u)}
                                      title={t.users.btnDelete}
                                    >
                                      {t.users.btnDelete}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}


          {/* ── 6. REPORTS ── */}
          {activeTab === 'reports' && (
            <div className="react-card">
              <div className="reports-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 800 }}>{t.reports.cardTitle}</h3>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t.reports.cardSubtitle}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn-luxury-action-pill is-primary" onClick={exportExcel} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
                    {t.reports.btnExportExcel}
                  </button>
                  <button type="button" className="btn-luxury-action-pill is-secondary" onClick={printReport} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {t.reports.btnPrintReport}
                  </button>
                  <button type="button" className="btn-luxury-action-pill is-secondary" onClick={exportCsv} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, opacity: 0.85 }}>
                    {t.reports.btnExportCsv}
                  </button>
                </div>
              </div>

              <div className="react-kpi-grid">
                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.reports.grossSalesUsd}</span>
                    <div className="admin-kpi-icon-wrap">💵</div>
                  </div>
                  <div className="admin-kpi-val">{formatUSD(totalRevenue)}</div>
                  <div className="admin-kpi-sub">{t.reports.lifetimeTotal}</div>
                </div>
                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.reports.grossSalesKhr}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#dc2626', borderColor: 'rgba(239, 68, 68, 0.25)' }}>៛</div>
                  </div>
                  <div className="admin-kpi-val" style={{ fontSize: 20 }}>{formatKHR(totalRevenue)}</div>
                  <div className="admin-kpi-sub">{t.reports.exchangeRateSub}</div>
                </div>
                <div className="admin-kpi-modern">
                  <div className="admin-kpi-head">
                    <span className="admin-kpi-label">{t.reports.ordersRecorded}</span>
                    <div className="admin-kpi-icon-wrap" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#2563eb', borderColor: 'rgba(59, 130, 246, 0.25)' }}>📦</div>
                  </div>
                  <div className="admin-kpi-val">{orders.length}</div>
                  <div className="admin-kpi-sub">
                    {t.reports.avgOrderSub.replace('{avg}', orders.length ? formatUSD(totalRevenue / orders.length) : '$0.00')}
                  </div>
                </div>
              </div>

              {/* Category Breakdown Progress Bars */}
              <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
                <h4 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 700 }}>
                  {t.reports.categoryShareTitle}
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {categoryStats.map((item) => {
                    const catLabel = item.cat === "Men's" ? (lang === 'km' ? 'បុរស' : "Men's") : item.cat === "Women's" ? (lang === 'km' ? 'នារី' : "Women's") : item.cat === 'Kids' ? (lang === 'km' ? 'កុមារ' : 'Kids') : item.cat === 'Shoes' ? (lang === 'km' ? 'ស្បែកជើង' : 'Shoes') : (lang === 'km' ? 'គ្រឿងតុបតែង' : item.cat);
                    return (
                      <div key={item.cat}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                          <span style={{ fontWeight: 700 }}>{catLabel}</span>
                          <span style={{ color: 'var(--text-muted)' }}>
                            {t.reports.categoryStatLine.replace('{items}', item.count).replace('{pct}', item.pct).replace('{units}', item.units)}
                          </span>
                        </div>
                        <div style={{ width: '100%', height: 10, borderRadius: 999, background: 'var(--warm-gray)', overflow: 'hidden' }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${item.pct}%`,
                              background: 'linear-gradient(90deg, var(--accent) 0%, #b8860b 100%)',
                              borderRadius: 999,
                              transition: 'width 0.4s ease',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── FOOTER EDITOR TAB ── */}
          {activeTab === 'footer' && (
            <div style={{ maxWidth: 760 }}>

              {/* ═══ HERO BANNER EDITOR ═══ */}
              <div style={{ marginBottom: 36 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22, padding: '20px 24px', background: 'linear-gradient(135deg, rgba(99,102,241,0.12) 0%, rgba(99,102,241,0.03) 100%)', border: '1px solid rgba(99,102,241,0.25)', borderRadius: 18 }}>
                  <div style={{ fontSize: 34 }}>&#127776;</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 10, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.18em', color: '#818cf8', marginBottom: 4 }}>Hero Banner Editor</div>
                    <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Main Hero Banner</h3>
                    <p style={{ margin: '3px 0 0', color: 'var(--text-secondary)', fontSize: 12.5 }}>
                      {lang === 'km' ? 'ផ្លាស់ប្ត្ររូបភាព អត្តបត នឹងប័តុននៃ Banner' : 'Change the hero image, all text lines and button'}
                    </p>
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, padding: '5px 12px', background: 'rgba(99,102,241,0.15)', color: '#818cf8', borderRadius: 20, border: '1px solid rgba(99,102,241,0.3)', whiteSpace: 'nowrap' }}>Live Storefront</div>
                </div>

                <form onSubmit={handleSaveHero} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

                  {/* Image Card */}
                  <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden' }}>
                    <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.025)' }}>
                      <span style={{ fontSize: 14 }}>&#128247;</span>
                      <span style={{ fontWeight: 800, fontSize: 13.5 }}>{lang === 'km' ? 'រូបភាព Hero' : 'Hero Image'}</span>
                    </div>
                    <div style={{ padding: '20px' }}>
                      <div style={{ width: '100%', height: 150, borderRadius: 12, overflow: 'hidden', border: '2px solid var(--border)', background: 'rgba(0,0,0,0.2)', marginBottom: 14, position: 'relative' }}>
                        {heroCms.image ? (
                          <img src={heroCms.image} alt="Hero" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: heroCms.imagePosition || 'center top' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        ) : (
                          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36, opacity: 0.3 }}>&#127776;</div>
                        )}
                        <div style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(0,0,0,0.65)', color: '#fff', fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20 }}>Preview</div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'block' }}>
                            {lang === 'km' ? 'URL នៃរូបភាព' : 'Image URL'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 12.5 }} value={heroCms.image || ''} onChange={(e) => setHeroCms({ ...heroCms, image: e.target.value })} placeholder="https://images.unsplash.com/photo-..." />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'block' }}>
                            {lang === 'km' ? 'តីតាំង' : 'Position'}
                          </label>
                          <select className="form-control" style={{ borderRadius: 10, fontSize: 12.5, height: 42 }} value={heroCms.imagePosition || 'center top'} onChange={(e) => setHeroCms({ ...heroCms, imagePosition: e.target.value })}>
                            <option value="center top">Center Top</option>
                            <option value="center center">Center</option>
                            <option value="center bottom">Center Bottom</option>
                            <option value="left center">Left</option>
                            <option value="right center">Right</option>
                            <option value="right top">Right Top</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Text Card */}
                  <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden' }}>
                    <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.025)' }}>
                      <span>&#9997;&#65039;</span>
                      <span style={{ fontWeight: 800, fontSize: 13.5 }}>{lang === 'km' ? 'អត្តបត & ចំណងជើរ' : 'Text & Titles'}</span>
                    </div>
                    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                      {[
                        { enKey: 'eyebrow', kmKey: 'eyebrowKm', label: lang === 'km' ? 'ស្លាកតូចលើ (Eyebrow)' : 'Eyebrow', placeholder: 'New Collection 2026', type: 'input' },
                        { enKey: 'titleLine1', kmKey: 'titleLine1Km', label: lang === 'km' ? 'ចំណងជើរ បន្តាត 1' : 'Title Line 1', placeholder: 'Dress with', type: 'input' },
                        { enKey: 'titleEmphasis', kmKey: 'titleEmphasisKm', label: lang === 'km' ? 'ពាក្យពណ៌មាស (Italic)' : 'Emphasis (gold italic)', placeholder: 'confidence', type: 'input', italic: true },
                        { enKey: 'titleLine2', kmKey: 'titleLine2Km', label: lang === 'km' ? 'ចំណងជើរ បន្តាត 2' : 'Title Line 2', placeholder: 'every day.', type: 'input' },
                        { enKey: 'desc', kmKey: 'descKm', label: lang === 'km' ? 'ការពិពណ៌នា' : 'Description', placeholder: "Discover Cambodia's finest fashion...", type: 'textarea' },
                        { enKey: 'btnText', kmKey: 'btnTextKm', label: lang === 'km' ? 'ប័តុន' : 'Button Text', placeholder: 'Shop All Arrivals', type: 'input' },
                      ].map((field) => (
                        <div key={field.enKey} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                              <span style={{ background: 'var(--accent)', color: '#000', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>EN</span>{field.label}
                            </label>
                            {field.type === 'textarea' ? (
                              <textarea className="form-control" rows={3} style={{ borderRadius: 10, fontSize: 12.5, lineHeight: 1.6, resize: 'vertical' }} value={heroCms[field.enKey] || ''} onChange={(e) => setHeroCms({ ...heroCms, [field.enKey]: e.target.value })} placeholder={field.placeholder} />
                            ) : (
                              <input className="form-control" style={{ borderRadius: 10, fontSize: 13, ...(field.italic ? { fontStyle: 'italic', color: 'var(--accent)' } : {}) }} value={heroCms[field.enKey] || ''} onChange={(e) => setHeroCms({ ...heroCms, [field.enKey]: e.target.value })} placeholder={field.placeholder} />
                            )}
                          </div>
                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                              <span style={{ background: '#1a56db', color: '#fff', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>KM</span>{field.label}
                            </label>
                            {field.type === 'textarea' ? (
                              <textarea className="form-control" rows={3} style={{ borderRadius: 10, fontSize: 12.5, lineHeight: 1.6, resize: 'vertical' }} value={heroCms[field.kmKey] || ''} onChange={(e) => setHeroCms({ ...heroCms, [field.kmKey]: e.target.value })} placeholder="" />
                            ) : (
                              <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={heroCms[field.kmKey] || ''} onChange={(e) => setHeroCms({ ...heroCms, [field.kmKey]: e.target.value })} placeholder="" />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Live Preview */}
                  <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden' }}>
                    <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.025)' }}>
                      <span>&#128065;</span>
                      <span style={{ fontWeight: 800, fontSize: 13.5 }}>{lang === 'km' ? 'មើលជាមុន' : 'Live Preview'}</span>
                      <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>Updates as you type</span>
                    </div>
                    <div style={{ position: 'relative', minHeight: 150, background: '#0b0f19', overflow: 'hidden' }}>
                      {heroCms.image && (
                        <div style={{ position: 'absolute', right: 0, top: 0, width: '48%', height: '100%' }}>
                          <img src={heroCms.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: heroCms.imagePosition || 'center top' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        </div>
                      )}
                      <div style={{ position: 'relative', zIndex: 1, padding: '20px 24px', maxWidth: '52%', background: 'linear-gradient(to right, rgba(11,15,25,1) 60%, transparent)' }}>
                        <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span style={{ display: 'inline-block', width: 14, height: 1, background: 'var(--accent)' }} />
                          {lang === 'km' ? (heroCms.eyebrowKm || heroCms.eyebrow || 'New Collection 2026') : (heroCms.eyebrow || 'New Collection 2026')}
                        </div>
                        <div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.2, color: '#fff', marginBottom: 10 }}>
                          {lang === 'km' ? (heroCms.titleLine1Km || heroCms.titleLine1 || 'Dress with') : (heroCms.titleLine1 || 'Dress with')}<br />
                          <em style={{ color: 'var(--accent)' }}>{lang === 'km' ? (heroCms.titleEmphasisKm || heroCms.titleEmphasis || 'confidence') : (heroCms.titleEmphasis || 'confidence')}</em><br />
                          {lang === 'km' ? (heroCms.titleLine2Km || heroCms.titleLine2 || 'every day.') : (heroCms.titleLine2 || 'every day.')}
                        </div>
                        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', lineHeight: 1.5, margin: '0 0 12px' }}>
                          {lang === 'km' ? (heroCms.descKm || heroCms.desc || '') : (heroCms.desc || '')}
                        </p>
                        <div style={{ display: 'inline-block', background: '#fff', color: '#000', fontSize: 10, fontWeight: 800, padding: '7px 14px', borderRadius: 6 }}>
                          {lang === 'km' ? (heroCms.btnTextKm || heroCms.btnText || 'Shop') : (heroCms.btnText || 'Shop All Arrivals')} &rarr;
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Save Button */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" disabled={savingHero} className="btn btn-primary" style={{ padding: '14px 36px', borderRadius: 999, fontSize: 14, fontWeight: 800, background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', borderColor: '#6366f1', color: '#fff', boxShadow: '0 4px 18px rgba(99,102,241,0.4)', cursor: savingHero ? 'not-allowed' : 'pointer' }}>
                      {savingHero ? '⏳ Saving…' : (lang === 'km' ? '✓ រក្សាតុក Hero Banner' : '✓ Save Hero Banner')}
                    </button>
                  </div>

                </form>
              </div>


              {/* ── Art of Fashion Section Editor — Beautiful ── */}
              <div style={{ marginTop: 40 }}>

                {/* Header Banner */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24, padding: '20px 24px', background: 'linear-gradient(135deg, rgba(212,175,55,0.1) 0%, rgba(212,175,55,0.03) 100%)', border: '1px solid rgba(212,175,55,0.25)', borderRadius: 18 }}>
                  <div style={{ fontSize: 36, lineHeight: 1 }}>🎨</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 10, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.18em', color: 'var(--accent)', marginBottom: 4 }}>
                      {lang === 'km' ? 'ការកែប្រែផ្នែក' : 'Section Editor'}
                    </div>
                    <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>The Art of Fashion</h3>
                    <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 12.5 }}>
                      {lang === 'km' ? 'កែប្រែអត្ថបទ ចំណងជើង និងរូបភាពម៉ូហ្សាអ៊ីក ៣' : 'Edit text, titles and all 3 mosaic images'}
                    </p>
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, padding: '5px 12px', background: 'rgba(212,175,55,0.15)', color: 'var(--accent)', borderRadius: 20, border: '1px solid rgba(212,175,55,0.3)', whiteSpace: 'nowrap' }}>
                    {lang === 'km' ? 'ផ្ទាំងមុខហាង' : 'Live on Storefront'}
                  </div>
                </div>

                <form onSubmit={handleSaveCraft} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

                  {/* Text Content Card */}
                  <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden' }}>
                    <div style={{ padding: '13px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.025)' }}>
                      <span style={{ fontSize: 15 }}>✍️</span>
                      <span style={{ fontWeight: 800, fontSize: 13.5 }}>{lang === 'km' ? 'អត្ថបទ & ចំណងជើង' : 'Text Content'}</span>
                    </div>
                    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ background: 'var(--accent)', color: '#000', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>EN</span>
                            {lang === 'km' ? 'ស្លាកតូច (Eyebrow)' : 'Eyebrow Label'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={craftCms.eyebrow || ''} onChange={(e) => setCraftCms({ ...craftCms, eyebrow: e.target.value })} placeholder="CRAFTED WITH PASSION" />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ background: '#1a56db', color: '#fff', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>KM</span>
                            {lang === 'km' ? 'ស្លាកតូច (Eyebrow)' : 'Eyebrow Label'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={craftCms.eyebrowKm || ''} onChange={(e) => setCraftCms({ ...craftCms, eyebrowKm: e.target.value })} placeholder="" />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ background: 'var(--accent)', color: '#000', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>EN</span>
                            {lang === 'km' ? 'ចំណងជើង' : 'Title'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={craftCms.title || ''} onChange={(e) => setCraftCms({ ...craftCms, title: e.target.value })} placeholder="The Art of Fashion" />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ background: '#1a56db', color: '#fff', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>KM</span>
                            {lang === 'km' ? 'ចំណងជើង' : 'Title'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={craftCms.titleKm || ''} onChange={(e) => setCraftCms({ ...craftCms, titleKm: e.target.value })} placeholder="" />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ background: 'var(--accent)', color: '#000', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>EN</span>
                            {lang === 'km' ? 'ការពិពណ៌នា' : 'Description'}
                          </label>
                          <textarea className="form-control" rows={4} style={{ borderRadius: 10, fontSize: 12.5, lineHeight: 1.6, resize: 'vertical' }} value={craftCms.desc || ''} onChange={(e) => setCraftCms({ ...craftCms, desc: e.target.value })} placeholder="Where tradition meets innovation..." />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ background: '#1a56db', color: '#fff', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>KM</span>
                            {lang === 'km' ? 'ការពិពណ៌នា' : 'Description'}
                          </label>
                          <textarea className="form-control" rows={4} style={{ borderRadius: 10, fontSize: 12.5, lineHeight: 1.6, resize: 'vertical' }} value={craftCms.descKm || ''} onChange={(e) => setCraftCms({ ...craftCms, descKm: e.target.value })} placeholder="" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Mosaic Images Card */}
                  <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden' }}>
                    <div style={{ padding: '13px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.025)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 15 }}>🖼️</span>
                        <div>
                          <span style={{ fontWeight: 800, fontSize: 13.5 }}>{lang === 'km' ? 'រូបភាពម៉ូហ្សាអ៊ីក' : 'Mosaic Images'}</span>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{lang === 'km' ? 'បញ្ចូល URL នៃរូបភាព Unsplash ឬអ្វីក៏ដោយ' : 'Paste any image URL or Unsplash link'}</div>
                        </div>
                      </div>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 10px', background: 'rgba(212,175,55,0.15)', color: 'var(--accent)', borderRadius: 20, border: '1px solid rgba(212,175,55,0.3)' }}>3 {lang === 'km' ? 'រូបភាព' : 'images'}</span>
                    </div>
                    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                      {[
                        { key: 'img1', altKey: 'img1Alt', icon: '🏛️', label: lang === 'km' ? 'រូបភាពធំ — ឆ្វេង' : 'Main Image — Left', hint: lang === 'km' ? 'រូបភាពធំ' : 'Large left column' },
                        { key: 'img2', altKey: 'img2Alt', icon: '📸', label: lang === 'km' ? 'រូបភាពតូច ១ — ស្ដាំ លើ' : 'Small Image 1 — Top Right', hint: lang === 'km' ? 'ស្ដាំ-លើ' : 'Top-right slot' },
                        { key: 'img3', altKey: 'img3Alt', icon: '🎞️', label: lang === 'km' ? 'រូបភាពតូច ២ — ស្ដាំ ក្រោម' : 'Small Image 2 — Bottom Right', hint: lang === 'km' ? 'ស្ដាំ-ក្រោម' : 'Bottom-right slot' },
                      ].map((imgField) => (
                        <div key={imgField.key} style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: 16, alignItems: 'start', padding: '16px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 14 }}>
                          <div>
                            <div style={{ width: 110, height: 85, borderRadius: 10, overflow: 'hidden', border: '2px solid var(--border)', background: 'rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {craftCms[imgField.key] ? (
                                <img src={craftCms[imgField.key]} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                              ) : (
                                <span style={{ fontSize: 28, opacity: 0.4 }}>{imgField.icon}</span>
                              )}
                            </div>
                            <div style={{ marginTop: 5, textAlign: 'center', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>{imgField.hint}</div>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            <div>
                              <label style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'block' }}>{imgField.icon} {imgField.label}</label>
                              <input className="form-control" style={{ borderRadius: 10, fontSize: 12.5 }} value={craftCms[imgField.key] || ''} onChange={(e) => setCraftCms({ ...craftCms, [imgField.key]: e.target.value })} placeholder="https://images.unsplash.com/photo-..." />
                            </div>
                            <div>
                              <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4, display: 'block' }}>{lang === 'km' ? 'ការពិពណ៌នារូបភាព (Alt)' : 'Alt Text'}</label>
                              <input className="form-control" style={{ borderRadius: 10, fontSize: 12 }} value={craftCms[imgField.altKey] || ''} onChange={(e) => setCraftCms({ ...craftCms, [imgField.altKey]: e.target.value })} placeholder={lang === 'km' ? 'ពណ៌នារូបភាព...' : 'Describe the image...'} />
                            </div>
                          </div>
                        </div>
                      ))}
                      <div style={{ padding: '12px 16px', background: 'rgba(212,175,55,0.07)', border: '1px solid rgba(212,175,55,0.18)', borderRadius: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 3 }}>💡 {lang === 'km' ? 'គន្លឹះ — Unsplash' : 'Free images from Unsplash'}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                          {lang === 'km' ? 'ទៅ unsplash.com → ជ្រើសរូបភាព → ចុចកណ្ដុរខាងស្ដាំ → Copy Image Address → បិទភ្ជាប់នៅទីនេះ' : 'Go to unsplash.com → pick a photo → right-click the photo → Copy Image Address → paste the URL here'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Live Preview Card */}
                  <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden' }}>
                    <div style={{ padding: '13px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.025)' }}>
                      <span style={{ fontSize: 15 }}>👁</span>
                      <span style={{ fontWeight: 800, fontSize: 13.5 }}>{lang === 'km' ? 'មើលជាមុន' : 'Live Preview'}</span>
                      <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>{lang === 'km' ? 'ការផ្លាស់ប្ដូររបស់អ្នកបង្ហាញនៅទីនេះ' : 'Updates as you type'}</span>
                    </div>
                    <div style={{ padding: '22px 24px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 24, alignItems: 'start' }}>
                        <div>
                          <div style={{ fontSize: 10, fontWeight: 900, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 10 }}>
                            {lang === 'km' ? (craftCms.eyebrowKm || craftCms.eyebrow || 'CRAFTED WITH PASSION') : (craftCms.eyebrow || 'CRAFTED WITH PASSION')}
                          </div>
                          <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.2, marginBottom: 12 }}>
                            {lang === 'km' ? (craftCms.titleKm || craftCms.title || 'The Art of Fashion') : (craftCms.title || 'The Art of Fashion')}
                          </div>
                          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>
                            {lang === 'km' ? (craftCms.descKm || craftCms.desc || '—') : (craftCms.desc || '—')}
                          </p>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '90px 90px', gap: 6 }}>
                          <div style={{ gridRow: '1 / 3', borderRadius: 10, overflow: 'hidden', background: 'rgba(0,0,0,0.15)' }}>
                            {craftCms.img1 && <img src={craftCms.img1} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                          </div>
                          <div style={{ borderRadius: 8, overflow: 'hidden', background: 'rgba(0,0,0,0.15)' }}>
                            {craftCms.img2 && <img src={craftCms.img2} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                          </div>
                          <div style={{ borderRadius: 8, overflow: 'hidden', background: 'rgba(0,0,0,0.15)' }}>
                            {craftCms.img3 && <img src={craftCms.img3} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Save Button */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" disabled={savingCraft} className="btn btn-primary" style={{ padding: '14px 36px', borderRadius: 999, fontSize: 14, fontWeight: 800, background: 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)', borderColor: '#d4af37', color: '#0b0f19', boxShadow: '0 4px 18px rgba(212,175,55,0.35)', cursor: savingCraft ? 'not-allowed' : 'pointer' }}>
                      {savingCraft ? (lang === 'km' ? '⏳ កំពុងរក្សាតុក…' : '⏳ Saving…') : (lang === 'km' ? '✓ រក្សាតុក Art of Fashion' : '✓ Save Art of Fashion Section')}
                    </button>
                  </div>

                </form>
              </div>

              {/* ── Contact Section Editor ── */}
              <div style={{ marginTop: 40 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22, padding: '20px 24px', background: 'linear-gradient(135deg, rgba(16,185,129,0.08) 0%, rgba(16,185,129,0.02) 100%)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 18 }}>
                  <div style={{ fontSize: 34 }}>📍</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 10, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.18em', color: '#10b981', marginBottom: 4 }}>
                      {lang === 'km' ? 'ការកែប្រែព័ត៌មានទំនាក់ទំនង' : 'Contact Info Editor'}
                    </div>
                    <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                      {lang === 'km' ? 'ព័ត៌មានទំនាក់ទំនង' : 'Contact Information'}
                    </h3>
                    <p style={{ margin: '3px 0 0', color: 'var(--text-secondary)', fontSize: 12.5 }}>
                      {lang === 'km' ? 'កែប្រែអាសយដ្ឋាន លេខទូរស័ព្ទ និងអ៊ីមែលហាង' : 'Edit store address, phone numbers and email addresses'}
                    </p>
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, padding: '5px 12px', background: 'rgba(16,185,129,0.12)', color: '#10b981', borderRadius: 20, border: '1px solid rgba(16,185,129,0.25)', whiteSpace: 'nowrap' }}>
                    {lang === 'km' ? 'ផ្ទាំងមុខហាង' : 'Live Storefront'}
                  </div>
                </div>

                <form onSubmit={handleSaveContact} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

                  {/* Address Card */}
                  <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden' }}>
                    <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.025)' }}>
                      <span style={{ fontSize: 15 }}>📍</span>
                      <span style={{ fontWeight: 800, fontSize: 13.5 }}>{lang === 'km' ? 'អាសយដ្ឋានហាង' : 'Store Address'}</span>
                    </div>
                    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'block' }}>
                          {lang === 'km' ? 'អាសយដ្ឋាន' : 'Full Address'}
                        </label>
                        <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={contactCms.address || ''} onChange={(e) => setContactCms({ ...contactCms, address: e.target.value })} placeholder="123 Preah Norodom Blvd, Phnom Penh 12302" />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ background: 'var(--accent)', color: '#000', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>EN</span>
                            {lang === 'km' ? 'តំបន់/ស្រុក' : 'District / Area'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={contactCms.district || ''} onChange={(e) => setContactCms({ ...contactCms, district: e.target.value })} placeholder="BKK1 Fashion District" />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ background: '#1a56db', color: '#fff', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>KM</span>
                            {lang === 'km' ? 'តំបន់/ស្រុក' : 'District / Area'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={contactCms.districtKm || ''} onChange={(e) => setContactCms({ ...contactCms, districtKm: e.target.value })} placeholder="តំបន់ម៉ូដ BKK1 ភ្នំពេញ" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Phone Card */}
                  <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden' }}>
                    <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.025)' }}>
                      <span style={{ fontSize: 15 }}>📞</span>
                      <span style={{ fontWeight: 800, fontSize: 13.5 }}>{lang === 'km' ? 'លេខទូរស័ព្ទ' : 'Phone Numbers'}</span>
                    </div>
                    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'block' }}>
                            {lang === 'km' ? 'លេខទូទៅ (Main)' : 'Main Phone'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={contactCms.phone1 || ''} onChange={(e) => setContactCms({ ...contactCms, phone1: e.target.value })} placeholder="+855 02 123 4567" />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'block' }}>
                            {lang === 'km' ? 'លេខសេវាកម្ម (Support)' : 'Support Phone'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={contactCms.phone2 || ''} onChange={(e) => setContactCms({ ...contactCms, phone2: e.target.value })} placeholder="+855 02 123 4568" />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ background: 'var(--accent)', color: '#000', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>EN</span>
                            {lang === 'km' ? 'ម៉ោងធ្វើការ' : 'Business Hours'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={contactCms.hours || ''} onChange={(e) => setContactCms({ ...contactCms, hours: e.target.value })} placeholder="Mon-Fri, 9AM-6PM ICT" />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ background: '#1a56db', color: '#fff', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>KM</span>
                            {lang === 'km' ? 'ម៉ោងធ្វើការ' : 'Business Hours'}
                          </label>
                          <input className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={contactCms.hoursKm || ''} onChange={(e) => setContactCms({ ...contactCms, hoursKm: e.target.value })} placeholder="ច័ន្ទ-សុក្រ ៩ព្រឹក-៦ល្ងាច" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Email Card */}
                  <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden' }}>
                    <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.025)' }}>
                      <span style={{ fontSize: 15 }}>✉️</span>
                      <span style={{ fontWeight: 800, fontSize: 13.5 }}>{lang === 'km' ? 'អ៊ីមែល' : 'Email Addresses'}</span>
                    </div>
                    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                      {[
                        { key: 'emailGeneral', label: lang === 'km' ? 'អ៊ីមែលទូទៅ (General)' : 'General Email', placeholder: 'hello@noir.fashion' },
                        { key: 'emailSupport', label: lang === 'km' ? 'អ៊ីមែលសេវាកម្ម (Support)' : 'Support Email', placeholder: 'support@noir.fashion' },
                        { key: 'emailPress', label: lang === 'km' ? 'អ៊ីមែល Press' : 'Press Email', placeholder: 'press@noir.fashion' },
                      ].map((f) => (
                        <div key={f.key} className="form-group">
                          <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 5, display: 'block' }}>{f.label}</label>
                          <input type="email" className="form-control" style={{ borderRadius: 10, fontSize: 13 }} value={contactCms[f.key] || ''} onChange={(e) => setContactCms({ ...contactCms, [f.key]: e.target.value })} placeholder={f.placeholder} />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Save Button */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" disabled={savingContact} className="btn btn-primary" style={{ padding: '14px 36px', borderRadius: 999, fontSize: 14, fontWeight: 800, background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', borderColor: '#10b981', color: '#fff', boxShadow: '0 4px 18px rgba(16,185,129,0.35)', cursor: savingContact ? 'not-allowed' : 'pointer' }}>
                      {savingContact ? (lang === 'km' ? '⏳ កំពុងរក្សាទុក…' : '⏳ Saving…') : (lang === 'km' ? '✓ រក្សាទុកព័ត៌មានទំនាក់ទំនង' : '✓ Save Contact Info')}
                    </button>
                  </div>

                </form>
              </div>

              {/* ── Footer Editor ── */}
              <div style={{ marginTop: 40 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22, padding: '20px 24px', background: 'linear-gradient(135deg, rgba(212,175,55,0.1) 0%, rgba(212,175,55,0.03) 100%)', border: '1px solid rgba(212,175,55,0.25)', borderRadius: 18 }}>
                  <div style={{ fontSize: 34 }}>🦶</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 10, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.18em', color: 'var(--accent)', marginBottom: 4 }}>
                      {lang === 'km' ? 'ការកែប្រែ Footer' : 'Footer Editor'}
                    </div>
                    <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                      {lang === 'km' ? 'ការកែប្រែ Footer របស់ហាង' : 'Edit Store Footer'}
                    </h3>
                    <p style={{ margin: '3px 0 0', color: 'var(--text-secondary)', fontSize: 12.5 }}>
                      {lang === 'km' ? 'ផ្លាស់ប្ដូរអត្ថបទ ការពិពណ៌នា និងសិទ្ធិអ្នកនិពន្ធ' : 'Change the description and copyright text shown at the bottom of the storefront.'}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveFooter} style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 18, padding: '24px 26px', display: 'flex', flexDirection: 'column', gap: 20 }}>

                  {/* Description English */}
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: 13, fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ background: 'var(--accent)', color: '#000', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>EN</span>
                      {lang === 'km' ? 'ការពិពណ៌នា Footer — អង់គ្លេស' : 'Footer Description — English'}
                    </label>
                    <textarea className="form-control" rows={3} style={{ borderRadius: 10, fontSize: 13, lineHeight: 1.6, resize: 'vertical' }}
                      value={footerCms.desc || ''} onChange={(e) => setFooterCms({ ...footerCms, desc: e.target.value })}
                      placeholder="Curated wardrobe staples, seasonal capsules..." />
                  </div>

                  {/* Description Khmer */}
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: 13, fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ background: '#1a56db', color: '#fff', fontSize: 9, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>KM</span>
                      {lang === 'km' ? 'ការពិពណ៌នា Footer — ខ្មែរ' : 'Footer Description — Khmer'}
                    </label>
                    <textarea className="form-control" rows={3} style={{ borderRadius: 10, fontSize: 13, lineHeight: 1.6, resize: 'vertical' }}
                      value={footerCms.descKm || ''} onChange={(e) => setFooterCms({ ...footerCms, descKm: e.target.value })}
                      placeholder="បណ្តុំសម្លៀកបំពាក់ទាន់សម័យ..." />
                  </div>

                  {/* Copyright */}
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: 13, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                      © {lang === 'km' ? 'អត្ថបទ Copyright' : 'Copyright Text'}
                    </label>
                    <div className="settings-input-wrap">
                      <span className="settings-input-icon">©</span>
                      <input className="settings-input" value={footerCms.copyright || ''}
                        onChange={(e) => setFooterCms({ ...footerCms, copyright: e.target.value })}
                        placeholder="© 2026 Fashion Store. All rights reserved." />
                    </div>
                  </div>

                  {/* Live Preview */}
                  <div style={{ padding: '16px 20px', background: 'rgba(0,0,0,0.15)', border: '1px dashed var(--border)', borderRadius: 12 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)', marginBottom: 8 }}>
                      👁 {lang === 'km' ? 'មើលជាមុន' : 'Preview'}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 3 }}>Fashion Store<span style={{ color: 'var(--accent)' }}>.</span></div>
                    <div style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8 }}>Editorial Style · Phnom Penh</div>
                    <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: '0 0 10px', lineHeight: 1.6 }}>
                      {lang === 'km' ? (footerCms.descKm || footerCms.desc || '—') : (footerCms.desc || '—')}
                    </p>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                      {footerCms.copyright || '© 2026 Fashion Store. All rights reserved.'}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" disabled={savingFooter} className="btn btn-primary" style={{ padding: '14px 36px', borderRadius: 999, fontSize: 14, fontWeight: 800, background: 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)', borderColor: '#d4af37', color: '#0b0f19', boxShadow: '0 4px 18px rgba(212,175,55,0.35)', cursor: savingFooter ? 'not-allowed' : 'pointer' }}>
                      {savingFooter ? (lang === 'km' ? '⏳ កំពុងរក្សាទុក…' : '⏳ Saving…') : (lang === 'km' ? '✓ រក្សាទុក Footer' : '✓ Save Footer')}
                    </button>
                  </div>

                </form>
              </div>
            </div>
          )}

          {/* ── 7. SETTINGS & BOUTIQUE PREFERENCES ── */}
          {activeTab === 'settings' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {/* Dual-Column Layout: Left Sticky Navigation & Right Content Panels */}
              <div className="settings-shell">
                {/* Left Navigation Card */}
                <div className="settings-nav-card">
                  <div style={{ padding: '8px 12px 12px', borderBottom: '1px solid var(--border)', marginBottom: 8 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--text-muted)' }}>
                      {t.settings.consoleTitle}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`settings-nav-btn ${settingsSection === 'profile' ? 'active' : ''}`}
                    onClick={() => setSettingsSection('profile')}
                  >
                    <span style={{ fontSize: 18 }}>👤</span>
                    <div>
                      <div style={{ fontWeight: 700 }}>{t.settings.tabProfile}</div>
                      <div style={{ fontSize: 11, opacity: 0.7, fontWeight: 500 }}>{t.settings.tabProfileSub}</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`settings-nav-btn ${settingsSection === 'security' ? 'active' : ''}`}
                    onClick={() => setSettingsSection('security')}
                  >
                    <span style={{ fontSize: 18 }}>🔐</span>
                    <div>
                      <div style={{ fontWeight: 700 }}>{t.settings.tabSecurity}</div>
                      <div style={{ fontSize: 11, opacity: 0.7, fontWeight: 500 }}>{t.settings.tabSecuritySub}</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`settings-nav-btn ${settingsSection === 'store' ? 'active' : ''}`}
                    onClick={() => setSettingsSection('store')}
                  >
                    <span style={{ fontSize: 18 }}>🏬</span>
                    <div>
                      <div style={{ fontWeight: 700 }}>{t.settings.tabStore}</div>
                      <div style={{ fontSize: 11, opacity: 0.7, fontWeight: 500 }}>{t.settings.tabStoreSub}</div>
                    </div>
                  </button>
                </div>

                {/* Right Content Panels */}
                <div style={{ minWidth: 0 }}>
                  {/* SECTION 1: PROFILE & AVATAR */}
                  {settingsSection === 'profile' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
                      {/* Left: Avatar Branding Card */}
                      <div className="settings-card" style={{ marginBottom: 0 }}>
                        {/* Centered Avatar Display */}
                        <div style={{ textAlign: 'center', padding: '16px 0 20px' }}>
                          <div style={{ position: 'relative', width: 110, height: 110, margin: '0 auto 14px' }}>
                            <img
                              src={resolveAvatarUrl(avatarPreview || user?.avatar_url || user?.avatar) || '/avatars/admin_avatar.jpg'}
                              alt="Admin Avatar"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = '/avatars/admin_avatar.jpg';
                              }}
                              style={{
                                width: 110,
                                height: 110,
                                borderRadius: '50%',
                                objectFit: 'cover',
                                border: '3.5px solid #d4af37',
                                boxShadow: '0 8px 24px rgba(212, 175, 55, 0.28)',
                                display: 'block',
                              }}
                            />
                            <div style={{
                              position: 'absolute',
                              bottom: 4,
                              right: 4,
                              background: '#10b981',
                              width: 20,
                              height: 20,
                              borderRadius: '50%',
                              border: '2.5px solid var(--card-bg)',
                              boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                            }} />
                          </div>
                          <div style={{ fontWeight: 800, fontSize: 17, color: 'var(--text-primary)' }}>
                            {adminProfileForm.name || 'AdminStore'}
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                            {adminProfileForm.email || 'adminstore@clothingshop.com'}
                          </div>
                          <div style={{ marginTop: 8 }}>
                            <span style={{
                              fontSize: 10.5,
                              fontWeight: 800,
                              padding: '3px 12px',
                              borderRadius: 999,
                              background: 'rgba(212, 175, 55, 0.15)',
                              color: '#d4af37',
                              border: '1px solid rgba(212, 175, 55, 0.35)',
                              letterSpacing: '0.4px',
                            }}>
                              👑 SUPER ADMIN
                            </span>
                          </div>
                        </div>

                        {/* File Upload Dropzone */}
                        <label
                          className="avatar-dropzone"
                          style={{
                            border: '1.5px dashed rgba(212, 175, 55, 0.5)',
                            borderRadius: 14,
                            padding: '16px 14px',
                            cursor: 'pointer',
                            display: 'block',
                            textAlign: 'center',
                            background: 'rgba(212, 175, 55, 0.04)',
                            transition: 'all 0.2s ease',
                          }}
                        >
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarFileSelect}
                            style={{ display: 'none' }}
                          />
                          <div style={{ fontSize: 26, marginBottom: 4 }}>📱</div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                            {lang === 'km' ? 'ជ្រើសរើសរូបថតពីទូរស័ព្ទ ឬកុំព្យូទ័រ' : 'Choose Photo from Phone or Computer'}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                            {lang === 'km' ? 'គាំទ្រគ្រប់ទំហំរូបភាព (ប្រព័ន្ធកាត់បន្ថយទំហំស្វ័យប្រវត្តិ)' : 'Supports all photo sizes with auto-compression'}
                          </div>
                        </label>
                      </div>

                      {/* Right: Profile Information Form */}
                      <div className="settings-card" style={{ marginBottom: 0 }}>
                        <div className="settings-card-head">
                          <div>
                            <h4 className="settings-card-title">
                              <span>👑</span>
                              <span>{t.settings.profileTitle}</span>
                            </h4>
                            <div className="settings-card-subtitle">{t.settings.profileSubtitle}</div>
                          </div>
                        </div>

                        <form onSubmit={handleSaveAdminProfile}>
                          <div className="form-group" style={{ marginBottom: 16 }}>
                            <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                              {t.settings.labelName}
                            </label>
                            <div className="settings-input-wrap">
                              <span className="settings-input-icon">👤</span>
                              <input
                                className="settings-input"
                                value={adminProfileForm.name}
                                onChange={(e) => setAdminProfileForm({ ...adminProfileForm, name: e.target.value })}
                                placeholder="AdminStore"
                                required
                              />
                            </div>
                          </div>

                          <div className="form-group" style={{ marginBottom: 16 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                              <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.4px', margin: 0 }}>
                                {t.settings.labelEmail}
                              </label>
                              <span style={{ fontSize: 11, color: '#d4af37', fontWeight: 700 }}>
                                {lang === 'km' ? 'គណនីមេ' : 'Primary Login'}
                              </span>
                            </div>
                            <div className="settings-input-wrap">
                              <span className="settings-input-icon">✉️</span>
                              <input
                                type="email"
                                className="settings-input"
                                value={adminProfileForm.email}
                                onChange={(e) => setAdminProfileForm({ ...adminProfileForm, email: e.target.value })}
                                placeholder="adminstore@clothingshop.com"
                                required
                              />
                            </div>
                            <small style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                              {lang === 'km' ? 'អ៊ីមែលផ្លូវការនេះត្រូវបានប្រើសម្រាប់ Login ចូល Admin Dashboard។' : 'This official email is used to login to the Admin Dashboard console.'}
                            </small>
                          </div>

                          <div className="form-group" style={{ marginBottom: 20 }}>
                            <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                              {t.settings.labelPhone}
                            </label>
                            <div className="settings-input-wrap">
                              <span className="settings-input-icon">📞</span>
                              <input
                                type="tel"
                                className="settings-input"
                                value={adminProfileForm.phone || ''}
                                onChange={(e) => setAdminProfileForm({ ...adminProfileForm, phone: e.target.value })}
                                placeholder="+855 12 345 678"
                              />
                            </div>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                            <button
                              type="submit"
                              disabled={savingProfile}
                              className="btn btn-primary"
                              style={{
                                padding: '12px 28px',
                                borderRadius: 999,
                                fontSize: 14,
                                fontWeight: 800,
                                background: 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)',
                                borderColor: '#d4af37',
                                color: '#0b0f19',
                                boxShadow: '0 4px 14px rgba(212, 175, 55, 0.3)',
                                cursor: 'pointer',
                              }}
                            >
                              {savingProfile ? t.settings.savingProfile : `✓ ${t.settings.btnSaveProfile}`}
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}

                  {/* SECTION 2: PASSWORD & SECURITY */}
                  {settingsSection === 'security' && (
                    <div className="settings-card" style={{ maxWidth: 640, marginBottom: 0 }}>
                      <div className="settings-card-head">
                        <div>
                          <h4 className="settings-card-title">
                            <span>🔐</span>
                            <span>{t.settings.securityTitle}</span>
                          </h4>
                          <div className="settings-card-subtitle">
                            {t.settings.securitySubtitle}
                          </div>
                        </div>
                      </div>

                      <form onSubmit={handleUpdatePassword}>
                        <div className="form-group" style={{ marginBottom: 16 }}>
                          <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700 }}>
                            {t.settings.labelCurrentPassword}
                          </label>
                          <div className="settings-input-wrap">
                            <span className="settings-input-icon">🔑</span>
                            <input
                              type={showCurrentPass ? 'text' : 'password'}
                              className="settings-input"
                              placeholder={lang === 'km' ? 'បញ្ចូលពាក្យសម្ងាត់បច្ចុប្បន្ន' : 'Enter current password (store168)'}
                              value={passwordForm.current_password}
                              onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })}
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowCurrentPass(!showCurrentPass)}
                              style={{
                                position: 'absolute',
                                right: 12,
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: 14,
                                color: 'var(--text-muted)',
                              }}
                            >
                              {showCurrentPass ? '👁️' : '👁️‍🗨️'}
                            </button>
                          </div>
                        </div>

                        <div className="form-group" style={{ marginBottom: 16 }}>
                          <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700 }}>
                            {t.settings.labelNewPassword}
                          </label>
                          <div className="settings-input-wrap">
                            <span className="settings-input-icon">🔒</span>
                            <input
                              type={showNewPass ? 'text' : 'password'}
                              className="settings-input"
                              placeholder={lang === 'km' ? 'បញ្ចូលពាក្យសម្ងាត់ថ្មី (យ៉ាងតិច ៦ តួ)' : 'Enter strong new password'}
                              value={passwordForm.password}
                              onChange={(e) => setPasswordForm({ ...passwordForm, password: e.target.value })}
                              required
                              minLength={6}
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPass(!showNewPass)}
                              style={{
                                position: 'absolute',
                                right: 12,
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: 14,
                                color: 'var(--text-muted)',
                              }}
                            >
                              {showNewPass ? '👁️' : '👁️‍🗨️'}
                            </button>
                          </div>

                          {passwordForm.password && (
                            <div style={{ marginTop: 8 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                                <span>{lang === 'km' ? 'កម្រិតសុវត្ថិភាពពាក្យសម្ងាត់៖' : 'Password Strength:'}</span>
                                <span style={{ fontWeight: 700, color: passwordForm.password.length >= 10 ? '#10b981' : (passwordForm.password.length >= 6 ? '#f59e0b' : '#ef4444') }}>
                                  {passwordForm.password.length >= 10 ? (lang === 'km' ? 'រឹងមាំខ្លាំង 💪' : 'Strong 💪') : (passwordForm.password.length >= 6 ? (lang === 'km' ? 'មធ្យម 👍' : 'Medium 👍') : (lang === 'km' ? 'ខ្សោយ ⚠️' : 'Weak ⚠️'))}
                                </span>
                              </div>
                              <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                                <div style={{
                                  height: '100%',
                                  width: `${Math.min(100, (passwordForm.password.length / 12) * 100)}%`,
                                  background: passwordForm.password.length >= 10 ? '#10b981' : (passwordForm.password.length >= 6 ? '#f59e0b' : '#ef4444'),
                                  transition: 'width 0.3s ease',
                                }} />
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="form-group" style={{ marginBottom: 20 }}>
                          <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700 }}>
                            {t.settings.labelConfirmPassword}
                          </label>
                          <div className="settings-input-wrap">
                            <span className="settings-input-icon">🛡️</span>
                            <input
                              type={showNewPass ? 'text' : 'password'}
                              className="settings-input"
                              placeholder={lang === 'km' ? 'ផ្ទៀងផ្ទាត់ពាក្យសម្ងាត់ថ្មី' : 'Confirm new password'}
                              value={passwordForm.password_confirmation}
                              onChange={(e) => setPasswordForm({ ...passwordForm, password_confirmation: e.target.value })}
                              required
                              minLength={6}
                            />
                          </div>
                          {passwordForm.password_confirmation && (
                            <div style={{ fontSize: 11.5, marginTop: 4, fontWeight: 600, color: passwordForm.password === passwordForm.password_confirmation ? '#10b981' : '#ef4444' }}>
                              {passwordForm.password === passwordForm.password_confirmation ? (lang === 'km' ? '✓ ពាក្យសម្ងាត់ផ្ទៀងផ្ទាត់ត្រឹមត្រូវ' : '✓ Passwords match') : (lang === 'km' ? '✗ ពាក្យសម្ងាត់មិនត្រូវគ្នាឡើយ' : '✗ Passwords do not match')}
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                          <button
                            type="submit"
                            disabled={savingPassword}
                            className="btn btn-primary"
                            style={{
                              padding: '12px 28px',
                              borderRadius: 999,
                              fontSize: 14,
                              fontWeight: 800,
                              background: 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)',
                              borderColor: '#d4af37',
                              color: '#0b0f19',
                              boxShadow: '0 4px 14px rgba(212, 175, 55, 0.3)',
                              cursor: 'pointer',
                            }}
                          >
                            {savingPassword ? (lang === 'km' ? 'កំពុងផ្លាស់ប្ដូរ…' : 'Updating Password…') : `🔒 ${t.settings.btnSavePassword}`}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* SECTION 3: STORE & OPERATIONS */}
                  {settingsSection === 'store' && (
                    <div className="settings-card" style={{ marginBottom: 0 }}>
                      <div className="settings-card-head">
                        <div>
                          <h4 className="settings-card-title">
                            <span>🏪</span>
                            <span>{t.settings.storeTitle}</span>
                          </h4>
                          <div className="settings-card-subtitle">
                            {t.settings.storeSubtitle}
                          </div>
                        </div>
                      </div>

                      <form onSubmit={handleSaveStoreSettings}>
                        <div className="settings-form-row">
                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700 }}>{t.settings.labelStoreName}</label>
                            <div className="settings-input-wrap">
                              <span className="settings-input-icon">🏷️</span>
                              <input
                                className="settings-input"
                                value={storeSettings.store_name}
                                onChange={(e) => setStoreSettings({ ...storeSettings, store_name: e.target.value })}
                                required
                              />
                            </div>
                          </div>

                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700 }}>{t.settings.labelTagline}</label>
                            <div className="settings-input-wrap">
                              <span className="settings-input-icon">✨</span>
                              <input
                                className="settings-input"
                                value={storeSettings.tagline}
                                onChange={(e) => setStoreSettings({ ...storeSettings, tagline: e.target.value })}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="settings-form-row">
                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700 }}>{t.settings.labelSupportEmail}</label>
                            <div className="settings-input-wrap">
                              <span className="settings-input-icon">✉️</span>
                              <input
                                type="email"
                                className="settings-input"
                                value={storeSettings.email}
                                onChange={(e) => setStoreSettings({ ...storeSettings, email: e.target.value })}
                              />
                            </div>
                          </div>

                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700 }}>{t.settings.labelSupportPhone}</label>
                            <div className="settings-input-wrap">
                              <span className="settings-input-icon">📞</span>
                              <input
                                className="settings-input"
                                value={storeSettings.phone}
                                onChange={(e) => setStoreSettings({ ...storeSettings, phone: e.target.value })}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="form-group" style={{ marginBottom: 18 }}>
                          <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700 }}>{t.settings.labelAddress}</label>
                          <div className="settings-input-wrap">
                            <span className="settings-input-icon">📍</span>
                            <input
                              className="settings-input"
                              value={storeSettings.address}
                              onChange={(e) => setStoreSettings({ ...storeSettings, address: e.target.value })}
                            />
                          </div>
                        </div>

                        <div className="settings-form-row">
                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700 }}>{t.settings.labelExchangeRate}</label>
                            <div className="settings-input-wrap">
                              <span className="settings-input-icon">៛</span>
                              <input
                                type="number"
                                className="settings-input"
                                value={storeSettings.exchange_rate}
                                onChange={(e) => setStoreSettings({ ...storeSettings, exchange_rate: Number(e.target.value) })}
                              />
                            </div>
                          </div>

                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: 12.5, fontWeight: 700 }}>{t.settings.labelShippingFee}</label>
                            <div className="settings-input-wrap">
                              <span className="settings-input-icon">$</span>
                              <input
                                type="number"
                                step="0.01"
                                className="settings-input"
                                value={storeSettings.delivery_fee}
                                onChange={(e) => setStoreSettings({ ...storeSettings, delivery_fee: Number(e.target.value) })}
                              />
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                          <button
                            type="submit"
                            disabled={savingStore}
                            className="btn btn-primary"
                            style={{
                              padding: '12px 28px',
                              borderRadius: 999,
                              fontSize: 14,
                              fontWeight: 800,
                              background: 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)',
                              borderColor: '#d4af37',
                              color: '#0b0f19',
                              boxShadow: '0 4px 14px rgba(212, 175, 55, 0.3)',
                              cursor: 'pointer',
                            }}
                          >
                            {savingStore ? (lang === 'km' ? 'កំពុងរក្សាទុក…' : 'Saving…') : `✓ ${t.settings.btnSaveStore}`}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                </div>
              </div>

            </div>
          )}
        </div>
      </main>

      {/* Category Add/Edit Modal */}
      {categoryModalOpen && (
        <div className="admin-modal-overlay open" onClick={(e) => e.target === e.currentTarget && setCategoryModalOpen(false)}>
          <div className="admin-modal" style={{ maxWidth: 520, borderRadius: 18, overflow: 'hidden', padding: 0 }}>
            <div className="admin-modal-header" style={{ padding: '16px 22px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h3 className="admin-modal-title" style={{ margin: 0, fontSize: 16 }}>
                  {editingCategory ? (t.categories?.modalEditTitle || 'Edit Category') : (t.categories?.modalAddTitle || 'Create New Category')}
                </h3>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCategoryModalOpen(false)} aria-label="Close">
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveCategory}>
              <div className="admin-modal-body" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Page Selection */}
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700, marginBottom: 6, display: 'block' }}>
                    {t.categories?.pageLabel || (lang === 'km' ? 'ទំព័រគោល *' : 'Page (Target Section) *')}
                  </label>
                  <select
                    className="form-control"
                    value={categoryForm.page || "Men's"}
                    onChange={(e) => setCategoryForm({ ...categoryForm, page: e.target.value })}
                    required
                    style={{ height: 42, borderRadius: 10, fontWeight: 700 }}
                  >
                    {["Men's", "Women's", "Kids", "Shoes", "Accessories", "Sale 🔥"].map((p) => (
                      <option key={p} value={p}>
                        {p === "Men's" ? (lang === 'km' ? 'បុរស' : "Men's")
                          : p === "Women's" ? (lang === 'km' ? 'នារី' : "Women's")
                          : p === 'Kids' ? (lang === 'km' ? 'កុមារ' : 'Kids')
                          : p === 'Shoes' ? (lang === 'km' ? 'ស្បែកជើង' : 'Shoes')
                          : p === 'Accessories' ? (lang === 'km' ? 'គ្រឿងតុបតែង' : 'Accessories')
                          : (lang === 'km' ? 'បញ្ចុះតម្លៃ' : 'Sale')}
                      </option>
                    ))}
                  </select>
                  <small style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                    {t.categories?.pageHelp || (lang === 'km' ? 'ជ្រើសរើសទំព័រដែលប្រភេទនេះត្រូវទម្លាក់ចុះលើរបារម៉ឺនុយមុខហាង' : 'Select the storefront page where this category will drop down from.')}
                  </small>
                </div>

                {/* NameCategory field */}
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700, marginBottom: 6, display: 'block' }}>
                    {t.categories?.nameLabel || 'NameCategory *'}
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder={t.categories?.namePlaceholder || "e.g. Men's Fashion, Luxury Watches..."}
                    value={categoryForm.NameCategory}
                    onChange={(e) => setCategoryForm({ ...categoryForm, NameCategory: e.target.value })}
                    required
                    autoFocus
                    style={{ height: 42, borderRadius: 10 }}
                  />
                  <small style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                    {lang === 'km' ? 'ឈ្មោះចម្បងនៃប្រភេទសម្រាប់បង្ហាញលើមុខហាង និងកាតាឡុកទំនិញ' : 'Primary category name displayed on storefront and catalog filters'}
                  </small>
                </div>

                {/* Description field */}
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700, marginBottom: 6, display: 'block' }}>
                    {t.categories?.descLabel || 'Description *'}
                  </label>
                  <textarea
                    className="form-control"
                    rows={4}
                    placeholder={t.categories?.descPlaceholder || 'Provide a detailed description of this category...'}
                    value={categoryForm.Description}
                    onChange={(e) => setCategoryForm({ ...categoryForm, Description: e.target.value })}
                    required
                    style={{ borderRadius: 10, lineHeight: 1.5, resize: 'vertical' }}
                  />
                  <small style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                    {lang === 'km' ? 'ការពណ៌នាលម្អិតអំពីលក្ខណៈនៃប្រភេទផលិតផល និងក្រុមម៉ូដ' : 'Detailed summary explaining the style, collection, and items in this category'}
                  </small>
                </div>

              </div>
              <div className="admin-modal-footer" style={{ padding: '14px 22px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setCategoryModalOpen(false)}>
                  {t.categories?.cancelBtn || 'Cancel'}
                </button>
                <button type="submit" className="btn btn-primary" style={{ padding: '8px 20px', fontWeight: 700 }}>
                  ✓ {editingCategory ? (t.categories?.saveBtn || 'Save Changes') : (t.categories?.createBtn || 'Create Category')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation Dialog */}
      {categoryDeleteTarget && (
        <div className="admin-modal-overlay open" onClick={(e) => e.target === e.currentTarget && setCategoryDeleteTarget(null)}>
          <div className="admin-modal" style={{ maxWidth: 440, borderRadius: 16, padding: '24px', textAlign: 'center' }}>
            <div style={{ fontSize: 42, marginBottom: 10 }}>⚠️</div>
            <h3 style={{ fontSize: 17, fontWeight: 700, margin: '0 0 8px 0' }}>
              {t.categories?.deletePrompt || 'Are you sure you want to delete this category?'}
            </h3>
            <p style={{ fontSize: 14, color: '#c5a059', fontWeight: 600, margin: '0 0 8px 0' }}>
              "{categoryDeleteTarget.NameCategory}"
            </p>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: '0 0 20px 0' }}>
              {t.categories?.deleteWarning || 'Products assigned to this category will become unassigned.'}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button type="button" className="btn btn-outline" onClick={() => setCategoryDeleteTarget(null)} style={{ minWidth: 100 }}>
                {t.categories?.cancelBtn || 'Cancel'}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => handleDeleteCategory(categoryDeleteTarget.id)}
                style={{ minWidth: 100, background: '#ef4444', color: '#fff', border: 'none' }}
              >
                🗑️ {t.categories?.deleteBtn || 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Add/Edit Modal */}
      <AdminProductModal
        open={modalOpen}
        editingProduct={editingProduct}
        existingSkus={products.map((p) => p.sku)}
        onClose={() => {
          setModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
        onDelete={handleDeleteProduct}
        lang={lang}
      />

      {/* POS Receipt Modal */}
      {receiptOrder && (() => {
        const receipt = normalizeOrder(receiptOrder);
        const receiptCustomer = receipt.customer || {};
        const receiptItems = receipt.products || [];
        const receiptCoords = receiptCustomer.coords && typeof receiptCustomer.coords === 'object'
          ? receiptCustomer.coords
          : null;
        const receiptMapsUrl = isSafeGoogleMapsUrl(receiptCustomer.google_maps_url)
          ? receiptCustomer.google_maps_url
          : (receiptCoords?.lat && receiptCoords?.lng
            ? `https://www.google.com/maps?q=${receiptCoords.lat},${receiptCoords.lng}`
            : (receiptCustomer.address
              ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(receiptCustomer.address)}`
              : null));
        const receiptLocationLabel = receiptCustomer.location_source === 'gps'
          ? (lang === 'km' ? 'ទីតាំង GPS បច្ចុប្បន្ន' : 'Current GPS Location')
          : (lang === 'km' ? 'ទីតាំងដឹកជញ្ជូន' : 'Delivery Location');
        const receiptPaid = receipt.payment_status === 'paid' || receipt.status === 'delivered';
        const receiptStatusLabel = receipt.status
          ? receipt.status.charAt(0).toUpperCase() + receipt.status.slice(1)
          : 'Pending';

        return (
          <div className="admin-modal-overlay pos-receipt-modal-overlay open" onClick={(e) => e.target === e.currentTarget && setReceiptOrder(null)}>
            <div className="admin-modal pos-receipt-modal" style={{ maxWidth: 460, padding: 0, overflow: 'hidden', borderRadius: 16 }}>
              <div className="admin-modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 18 }}>🧾</span>
                  <div>
                    <h3 className="admin-modal-title" style={{ fontSize: 15, margin: 0 }}>Boutique POS Receipt</h3>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Order #{receipt.num}</div>
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReceiptOrder(null)} aria-label="Close">
                  ✕
                </button>
              </div>
              <div className="admin-modal-body" style={{ padding: '20px', maxHeight: '72vh', overflowY: 'auto' }}>
                <div className="pos-receipt-paper">
                  <div className="pos-receipt-header">
                    <div style={{ fontSize: 24, marginBottom: 4 }}>⚜️</div>
                    <div className="pos-receipt-logo">FASHION STORE</div>
                    <div style={{ fontSize: 11, letterSpacing: '0.06em', color: 'var(--text-muted)' }}>HAUTE COUTURE & READY-TO-WEAR</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                      Preah Sihanouk Blvd, BKK1, Phnom Penh<br />
                      Tel: +855 23 888 999 · VAT: KH10294812
                    </div>
                  </div>

                  <div className="pos-receipt-meta-grid">
                    <div><strong>{t.orders.invoiceNumber}:</strong> #{receipt.num}</div>
                    <div><strong>{t.orders.receiptDate}:</strong> {receipt.date || (lang === 'km' ? 'ថ្ងៃនេះ' : 'Today')}</div>
                    <div><strong>Cashier:</strong> Super Admin</div>
                    <div><strong>{t.orders.billTo}:</strong> {receiptCustomer.name || (lang === 'km' ? 'អតិថិជនទូទៅ' : 'Walk-in Guest')}</div>
                  </div>

                  <div className="pos-receipt-section-box">
                    <div className="pos-receipt-section-title">
                      👤 {lang === 'km' ? 'ព័ត៌មានអតិថិជន' : 'Customer Information'}
                    </div>
                    <div className="pos-receipt-info-row">
                      <span style={{ color: 'var(--text-muted)' }}>{lang === 'km' ? 'ឈ្មោះ:' : 'Name:'}</span>
                      <strong>{receiptCustomer.name || (lang === 'km' ? 'អតិថិជនទូទៅ' : 'Walk-in Guest')}</strong>
                    </div>
                    {receiptCustomer.phone && (
                      <div className="pos-receipt-info-row">
                        <span style={{ color: 'var(--text-muted)' }}>{t.orders.phone}:</span>
                        <a href={`tel:${receiptCustomer.phone.replace(/\s+/g, '')}`} style={{ color: 'inherit', fontWeight: 700, textDecoration: 'none' }}>
                          {receiptCustomer.phone}
                        </a>
                      </div>
                    )}
                    {receiptCustomer.email && (
                      <div className="pos-receipt-info-row">
                        <span style={{ color: 'var(--text-muted)' }}>Email:</span>
                        <span style={{ fontWeight: 600 }}>{receiptCustomer.email}</span>
                      </div>
                    )}
                    {receiptCustomer.address && (
                      <div style={{ marginTop: 4 }}>
                        <div style={{ color: 'var(--text-muted)', marginBottom: 2 }}>{t.orders.address}:</div>
                        <div style={{ fontWeight: 600 }}>{receiptCustomer.address}</div>
                      </div>
                    )}
                    {receiptMapsUrl && (
                      <div className="pos-receipt-location-block">
                        <div className="pos-receipt-location-label">
                          📍 {receiptLocationLabel}
                        </div>
                        {receiptCoords?.lat && receiptCoords?.lng && (
                          <div className="pos-receipt-location-coords">
                            {receiptCoords.lat}, {receiptCoords.lng}
                          </div>
                        )}
                        <a
                          href={receiptMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="pos-receipt-map-link"
                        >
                          {lang === 'km' ? 'បើកទីតាំងបច្ចុប្បន្នលើ Google Maps' : 'Open Current Location in Google Maps'}
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="pos-receipt-section-box">
                    <div className="pos-receipt-section-title">
                      🚚 {lang === 'km' ? 'ព័ត៌មានដឹកជញ្ជូន' : 'Delivery & Courier'}
                    </div>
                    <div className="pos-receipt-info-row">
                      <span style={{ color: 'var(--text-muted)' }}>{lang === 'km' ? 'ស្ថានភាព:' : 'Status:'}</span>
                      <strong>{receiptStatusLabel}</strong>
                    </div>
                    <div className="pos-receipt-info-row">
                      <span style={{ color: 'var(--text-muted)' }}>{lang === 'km' ? 'ក្រុមហ៊ុនដឹកជញ្ជូន:' : 'Courier:'}</span>
                      <strong>{receipt.courier || 'J&T Express 🚚'}</strong>
                    </div>
                    {receipt.tracking_number && (
                      <div className="pos-receipt-info-row">
                        <span style={{ color: 'var(--text-muted)' }}>Tracking:</span>
                        <code>{receipt.tracking_number}</code>
                      </div>
                    )}
                  </div>

                  <table className="pos-receipt-items-table">
                    <thead>
                      <tr>
                        <th style={{ width: '45%' }}>{t.orders.thItem}</th>
                        <th style={{ textAlign: 'center', width: '15%' }}>{t.orders.thQty}</th>
                        <th style={{ textAlign: 'right', width: '20%' }}>{t.orders.thPrice}</th>
                        <th style={{ textAlign: 'right', width: '20%' }}>{t.orders.thTotal}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {receiptItems.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '10px 0' }}>
                            {lang === 'km' ? 'មិនមានទិន្នន័យទំនិញ' : 'No item details recorded'}
                          </td>
                        </tr>
                      ) : (
                        receiptItems.map((item, idx) => (
                          <tr key={idx}>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <img
                                  src={item.image || ORDER_ITEM_FALLBACK_IMAGE}
                                  alt={item.name}
                                  onError={(event) => {
                                    event.currentTarget.onerror = null;
                                    event.currentTarget.src = ORDER_ITEM_FALLBACK_IMAGE;
                                  }}
                                  style={{
                                    width: 56,
                                    height: 56,
                                    borderRadius: 10,
                                    objectFit: 'cover',
                                    flexShrink: 0,
                                    border: '1px solid var(--border)',
                                  }}
                                />
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 600 }}>{item.name}</div>
                                  {item.size ? <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Size: {item.size}</div> : null}
                                  {item.color ? <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Color: {item.color}</div> : null}
                                </div>
                              </div>
                            </td>
                            <td style={{ textAlign: 'center' }}>×{item.qty}</td>
                            <td style={{ textAlign: 'right' }}>{formatUSD(item.price)}</td>
                            <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatUSD(item.price * item.qty)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>

                  <div className="pos-receipt-divider" />

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
                      <span>{t.orders.subtotal}</span>
                      <span>{formatUSD(receipt.subtotal ?? receipt.total)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
                      <span>{t.orders.deliveryFee}</span>
                      <span>{receipt.shipping > 0 ? formatUSD(receipt.shipping) : `$0.00 (${lang === 'km' ? 'ឥតគិតថ្លៃ' : 'Free'})`}</span>
                    </div>
                    <div className="pos-receipt-divider" />
                    <div className="pos-receipt-total-row">
                      <span style={{ fontSize: 15 }}>{lang === 'km' ? 'ទឹកប្រាក់សរុប (USD):' : 'TOTAL USD:'}</span>
                      <span style={{ fontSize: 18, color: 'var(--accent)' }}>{formatUSD(receipt.total)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>
                      <span>{lang === 'km' ? 'ទឹកប្រាក់សរុប (KHR):' : 'TOTAL KHR:'}</span>
                      <span>{formatKHR(receipt.total)}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 10, borderTop: '1px dashed rgba(0,0,0,0.15)' }}>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.orders.paymentMethod}: <strong>{receipt.payment || 'Cash on Delivery'}</strong></span>
                    {receiptPaid ? (
                      <span className="pos-paid-stamp">✓ {lang === 'km' ? 'ទូទាត់រួច' : 'PAID'}</span>
                    ) : (
                      <span className="pos-paid-stamp" style={{ borderColor: '#d97706', color: '#b45309' }}>⏳ COD {lang === 'km' ? 'មិនទាន់បង់' : 'UNPAID'}</span>
                    )}
                  </div>

                  <div className="pos-receipt-barcode">
                    {[3, 1, 2, 4, 1, 3, 2, 1, 3, 4, 2, 1, 2, 3, 1, 4, 2, 1, 3, 2, 4, 1, 2, 3, 1, 2].map((w, i) => (
                      <div key={i} className="pos-barcode-bar" style={{ width: w }} />
                    ))}
                  </div>
                  <div style={{ textAlign: 'center', fontSize: 10, color: 'var(--text-muted)' }}>
                    * {receipt.num} *
                  </div>

                  <div style={{ textAlign: 'center', marginTop: 14, fontSize: 11, color: 'var(--text-muted)' }}>
                    {lang === 'km' ? (
                      <>✦ អរគុណសម្រាប់ការទិញទំនិញនៅ Fashion Store! ✦<br />ទំនិញអាចប្ដូរបានក្នុងរយៈពេល ៧ ថ្ងៃដោយមានស្លាកសញ្ញាភ្ជាប់មកជាមួយ។</>
                    ) : (
                      <>✦ Thank you for shopping with Fashion Store! ✦<br />Items eligible for exchange within 7 days with tags attached.</>
                    )}
                  </div>
                </div>
              </div>
              <div className="admin-modal-footer" style={{ padding: '14px 20px', borderTop: '1px solid var(--border)', background: 'var(--surface)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn-luxury-action-pill is-outline" onClick={() => window.print()}>
                  {t.orders.printReceipt}
                </button>
                <button type="button" className="btn-luxury-action-pill is-primary" onClick={() => setReceiptOrder(null)}>
                  {t.orders.closeBtn}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Courier Dispatch Modal */}
      {dispatchOrder && (
        <div className="admin-modal-overlay open" onClick={(e) => e.target === e.currentTarget && setDispatchOrder(null)}>
          <div className="admin-modal" style={{ maxWidth: 520, borderRadius: 20 }}>
            <div className="admin-modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20 }}>🚚</span>
                <div>
                  <h3 className="admin-modal-title" style={{ fontSize: 16, margin: 0 }}>{t.orders.dispatchTitle}</h3>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>#{dispatchOrder.num} · {dispatchOrder.customer?.name}</div>
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDispatchOrder(null)}>✕</button>
            </div>

            <div className="admin-modal-body" style={{ padding: '20px' }}>
              <div style={{ background: 'var(--warm-gray, #f8fafc)', padding: 12, borderRadius: 12, marginBottom: 16, fontSize: 12 }}>
                <div>📍 <strong>{t.orders.address}:</strong> {dispatchOrder.customer?.address || 'Phnom Penh, Cambodia'}</div>
                <div style={{ marginTop: 4 }}>📞 <strong>{t.orders.phone}:</strong> {dispatchOrder.customer?.phone}</div>
                <div style={{ marginTop: 4 }}>💵 <strong>{t.orders.paymentMethod}:</strong> {dispatchOrder.payment || 'Cash on Delivery'} ({formatUSD(dispatchOrder.total)})</div>
              </div>

              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label" style={{ fontWeight: 700, fontSize: 12 }}>{t.orders.providerLabel}</label>
                <select
                  className="sort-select luxury-select-pill"
                  value={dispatchCourier}
                  onChange={(e) => {
                    setDispatchCourier(e.target.value);
                    const prefix = e.target.value.includes('Virak') ? 'VET' : e.target.value.includes('Grab') ? 'GRB' : e.target.value.includes('Capitol') ? 'CAP' : 'JT';
                    setDispatchTracking(`${prefix}-${Math.floor(100000 + Math.random() * 900000)}KH`);
                  }}
                  style={{ width: '100%', height: 40, padding: '0 14px' }}
                >
                  <option value="J&T Express 🚚">J&T Express 🚚</option>
                  <option value="Virak Buntham (VET) 🚌">Virak Buntham (VET) 🚌</option>
                  <option value="Capitol Express 📦">Capitol Express 📦</option>
                  <option value="Grab Express 🛵">Grab Express 🛵</option>
                  <option value="ហាងដឹកផ្ទាល់ (Store Courier) 🛵">ហាងដឹកផ្ទាល់ (Store Courier) 🛵</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label" style={{ fontWeight: 700, fontSize: 12, display: 'flex', justifyContent: 'space-between' }}>
                  <span>{t.orders.trackingLabel} *</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: 11, padding: '0 4px', color: '#0284c7' }}
                    onClick={() => {
                      const prefix = dispatchCourier.includes('Virak') ? 'VET' : dispatchCourier.includes('Grab') ? 'GRB' : dispatchCourier.includes('Capitol') ? 'CAP' : 'JT';
                      setDispatchTracking(`${prefix}-${Math.floor(100000 + Math.random() * 900000)}KH`);
                    }}
                  >
                    ⚡ Auto-Generate
                  </button>
                </label>
                <input
                  className="form-control luxury-input-pill"
                  value={dispatchTracking}
                  onChange={(e) => setDispatchTracking(e.target.value)}
                  placeholder="e.g. JT-894210KH"
                  style={{ fontFamily: 'monospace', fontWeight: 700, height: 40 }}
                  required
                />
              </div>

              <div style={{ background: 'rgba(234, 88, 12, 0.08)', border: '1px solid rgba(234, 88, 12, 0.25)', borderRadius: 12, padding: 12, fontSize: 12, color: 'var(--text-secondary)' }}>
                <div style={{ fontWeight: 700, color: '#ea580c', marginBottom: 2 }}>📍 {t.orders.step4Title}</div>
                <div>{t.orders.trackingHint}</div>
              </div>
            </div>

            <div className="admin-modal-footer" style={{ padding: '14px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn-luxury-action-pill is-secondary" onClick={() => setDispatchOrder(null)}>
                {t.orders.cancelBtn}
              </button>
              <button
                type="button"
                className="btn-luxury-action-pill is-primary"
                onClick={() => {
                  updateOrderStatus(dispatchOrder.num, 'shipped', {
                    courier: dispatchCourier,
                    tracking_number: dispatchTracking || `JT-${Math.floor(100000 + Math.random() * 900000)}KH`,
                  });
                  setDispatchOrder(null);
                }}
              >
                {t.orders.dispatchConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5-Stage Order Lifecycle Flow Modal */}
      {lifecycleOrder && (
        <div className="admin-modal-overlay open" onClick={(e) => e.target === e.currentTarget && setLifecycleOrder(null)}>
          <div className="admin-modal" style={{ maxWidth: 680, borderRadius: 16 }}>
            <div className="admin-modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20 }}>🗺️</span>
                <div>
                  <h3 className="admin-modal-title" style={{ fontSize: 16, margin: 0 }}>{t.orders.flowModalTitle}</h3>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Order #{lifecycleOrder.num} · Customer: {lifecycleOrder.customer?.name}</div>
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLifecycleOrder(null)}>✕</button>
            </div>

            <div className="admin-modal-body" style={{ padding: '20px', maxHeight: '72vh', overflowY: 'auto' }}>
              {/* Stepper Steps List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  {
                    stage: 1,
                    icon: '🛒',
                    actor: t.orders.step1Actor,
                    title: t.orders.step1Title,
                    desc: t.orders.step1Desc,
                    statusKey: 'checkout',
                    isDone: true,
                  },
                  {
                    stage: 2,
                    icon: '📥',
                    actor: t.orders.step2Actor,
                    title: t.orders.step2Title,
                    desc: t.orders.step2Desc,
                    statusKey: 'pending',
                    isDone: true,
                  },
                  {
                    stage: 3,
                    icon: '📦',
                    actor: t.orders.step3Actor,
                    title: t.orders.step3Title,
                    desc: t.orders.step3Desc,
                    statusKey: 'processing',
                    isDone: lifecycleOrder.status === 'processing' || lifecycleOrder.status === 'shipped' || lifecycleOrder.status === 'delivered',
                    actionBtn: lifecycleOrder.status === 'pending' ? (
                      <button
                        type="button"
                        className="table-action-pill is-edit"
                        style={{ fontSize: 11, padding: '0 12px', height: 28, color: '#b45309', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)' }}
                        onClick={() => {
                          updateOrderStatus(lifecycleOrder.num, 'processing');
                          setLifecycleOrder((prev) => ({ ...prev, status: 'processing' }));
                        }}
                      >
                        {t.orders.step3Btn}
                      </button>
                    ) : null,
                  },
                  {
                    stage: 4,
                    icon: '🚚',
                    actor: t.orders.step4Actor,
                    title: t.orders.step4Title,
                    desc: t.orders.step4Desc
                      .replace('{courier}', lifecycleOrder.courier || 'J&T Express 🚚')
                      .replace('{tracking}', lifecycleOrder.tracking_number || 'PENDING'),
                    statusKey: 'shipped',
                    isDone: lifecycleOrder.status === 'shipped' || lifecycleOrder.status === 'delivered',
                    actionBtn: lifecycleOrder.status === 'processing' ? (
                      <button
                        type="button"
                        className="table-action-pill"
                        style={{ fontSize: 11, padding: '0 12px', height: 28, background: 'linear-gradient(135deg, #c5a059 0%, #b38938 100%)', color: '#ffffff', border: 'none', boxShadow: '0 2px 8px rgba(197, 160, 89, 0.35)' }}
                        onClick={() => {
                          setDispatchOrder(lifecycleOrder);
                          setLifecycleOrder(null);
                        }}
                      >
                        {t.orders.step4Btn}
                      </button>
                    ) : null,
                  },
                  {
                    stage: 5,
                    icon: '🏁',
                    actor: t.orders.step5Actor,
                    title: t.orders.step5Title,
                    desc: t.orders.step5Desc,
                    statusKey: 'delivered',
                    isDone: lifecycleOrder.status === 'delivered',
                    actionBtn: lifecycleOrder.status === 'delivered' ? (
                      <span style={{ fontSize: 11, color: '#059669', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span>✅</span>
                        <span>{t.orders.step5Done}</span>
                      </span>
                    ) : lifecycleOrder.status === 'shipped' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                        <span
                          className="badge"
                          style={{
                            fontSize: 11,
                            padding: '4px 10px',
                            background: 'rgba(245, 158, 11, 0.12)',
                            color: '#b45309',
                            border: '1px solid rgba(245, 158, 11, 0.3)',
                            borderRadius: 999,
                            fontWeight: 600,
                          }}
                        >
                          {t.orders.step5Waiting}
                        </span>
                        <span style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
                          {t.orders.customerControlled}
                        </span>
                      </div>
                    ) : null,
                  },
                ].map((step) => {
                  const isCurrent =
                    (step.stage === 2 && (!lifecycleOrder.status || lifecycleOrder.status === 'pending')) ||
                    (step.stage === 3 && lifecycleOrder.status === 'processing') ||
                    (step.stage === 4 && lifecycleOrder.status === 'shipped') ||
                    (step.stage === 5 && lifecycleOrder.status === 'delivered');

                  return (
                    <div
                      key={step.stage}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 12,
                        padding: 12,
                        borderRadius: 14,
                        background: isCurrent ? 'rgba(212, 175, 55, 0.12)' : 'var(--warm-gray, #f8fafc)',
                        border: isCurrent ? '1.5px solid #d4af37' : '1px solid var(--border)',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: '50%',
                          background: step.isDone ? (step.stage === 5 ? '#10b981' : '#d4af37') : 'var(--border)',
                          color: step.isDone ? '#ffffff' : 'var(--text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 16,
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        {step.isDone && step.stage < 5 && !isCurrent ? '✓' : step.icon}
                      </div>

                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <div>
                            <span style={{ fontSize: 11, fontWeight: 700, color: '#ea580c', textTransform: 'uppercase', marginRight: 6 }}>
                              {step.actor}
                            </span>
                            <strong style={{ fontSize: 13, color: isCurrent ? 'var(--accent-dark, #b45309)' : 'var(--text-primary)' }}>
                              {step.title}
                            </strong>
                          </div>
                          {isCurrent ? (
                            <span className="badge badge-gold" style={{ fontSize: 10, padding: '3px 9px', borderRadius: 999 }}>
                              {lang === 'km' ? '📍 ដំណាក់កាលសកម្ម' : '📍 ACTIVE STAGE'}
                            </span>
                          ) : step.isDone ? (
                            <span style={{ fontSize: 11, color: '#10b981', fontWeight: 700 }}>
                              {lang === 'km' ? '✓ បានបញ្ចប់' : '✓ Completed'}
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {lang === 'km' ? 'រង់ចាំ' : 'Pending'}
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.45 }}>
                          {step.desc}
                        </div>

                        {step.actionBtn && (
                          <div style={{ marginTop: 8 }}>
                            {step.actionBtn}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="admin-modal-footer" style={{ padding: '14px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="table-action-pill is-edit" onClick={() => setLifecycleOrder(null)}>
                {t.orders.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {newUserModal && (
        <div className="admin-modal-overlay open" onClick={(e) => e.target === e.currentTarget && setNewUserModal(false)}>
          <div className="admin-modal" style={{ maxWidth: 480 }}>
            <div className="admin-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20 }}>🛍️</span>
                <div>
                  <h3 className="admin-modal-title" style={{ margin: 0 }}>{t.users.modalTitle}</h3>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.users.modalSubtitle}</div>
                </div>
              </div>
              <button
                type="button"
                className="table-action-pill"
                style={{ width: 32, height: 32, padding: 0, fontSize: 14 }}
                onClick={() => setNewUserModal(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="admin-modal-body" style={{ padding: '20px 24px' }}>
                <div style={{
                  padding: '10px 14px',
                  borderRadius: 14,
                  background: 'rgba(201, 169, 110, 0.12)',
                  border: '1px solid rgba(201, 169, 110, 0.35)',
                  fontSize: 12,
                  marginBottom: 16,
                  lineHeight: 1.5,
                }}>
                  {lang === 'km'
                    ? '🛡️ ក្បួនប្រព័ន្ធ៖ ការបង្កើតគណនីគឺសម្រាប់តែអតិថិជនប៉ុណ្ណោះ។ គណនីអ្នកគ្រប់គ្រងជាន់ខ្ពស់ (AdminStore) មានតែមួយគត់ និងមិនអាចបង្កើតស្ទួនឡើយ។'
                    : '🛡️ System Rule: Only Customer accounts can be created. The master administrator account (AdminStore) is unique and cannot be duplicated.'}
                </div>

                <div className="form-group" style={{ marginBottom: 14 }}>
                  <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>{t.users.labelName}</label>
                  <input
                    className="form-control"
                    placeholder={lang === 'km' ? 'សុខា ចាន់' : 'Enter FullName'}
                    value={newUserForm.name}
                    onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 14 }}>
                  <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>{t.users.labelEmail}</label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder={lang === 'km' ? 'user@gmail.com' : 'Enter Email'}
                    value={newUserForm.email}
                    onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                    required
                  />
                  <small style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                    {lang === 'km' ? 'អ៊ីមែលត្រូវតែត្រឹមត្រូវតាមទម្រង់ (ឧ. user@gmail.com)។' : 'Email must be valid and formatted correctly (e.g. user@gmail.com).'}
                  </small>
                </div>
                <div className="form-group" style={{ marginBottom: 14 }}>
                  <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>{t.users.labelPhone}</label>
                  <input
                    type="tel"
                    className="form-control"
                    placeholder={lang === 'km' ? '012 345 678' : '012 345 678'}
                    value={newUserForm.phone || ''}
                    onChange={(e) => setNewUserForm({ ...newUserForm, phone: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 14 }}>
                  <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>{t.users.labelPassword}</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showNewUserPass ? 'text' : 'password'}
                      className="form-control"
                      style={{ paddingRight: 42 }}
                      placeholder={lang === 'km' ? '••••••••' : 'Enter Password'}
                      value={newUserForm.password}
                      onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewUserPass(!showNewUserPass)}
                      style={{
                        position: 'absolute',
                        right: 14,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: 14,
                        color: 'var(--text-muted)',
                      }}
                    >
                      {showNewUserPass ? '👁️' : '👁️‍🗨️'}
                    </button>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>{lang === 'km' ? 'តួនាទីគណនី' : 'Account Role'}</label>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 16px',
                    borderRadius: 999,
                    background: 'var(--warm-gray)',
                    border: '1px solid var(--border)',
                    fontSize: 13,
                    fontWeight: 600,
                  }}>
                    <span>🛍️ {t.users.roleCustomer}</span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                      {lang === 'km' ? '🔒 បានចាក់សោ (អនុញ្ញាតត្រឹមតែ ១ Admin)' : '🔒 Locked (Only 1 Admin allowed)'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="admin-modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn-luxury-action-pill is-secondary" onClick={() => setNewUserModal(false)}>
                  {t.users.btnCancel}
                </button>
                <button type="submit" className="btn-luxury-action-pill is-primary">
                  ✨ {t.users.btnCreate}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Luxury Inventory Operations Modal (Stock In, Stock Out, Transfer, Return, Damaged, Count Stock) ── */}
      {invModalOpen && (() => {
        const activeProd = products.find((p) => p.sku === invSelectedSku) || products[0] || {};
        const curStock = Number(activeProd.stock) || 0;
        const qtyNum = Math.max(1, parseInt(invQty, 10) || 1);
        const physicalCountNum = Math.max(0, parseInt(invPhysicalCount !== '' ? invPhysicalCount : curStock, 10) || 0);
        let previewStock = curStock;
        if (invOperationType === 'stock_in') previewStock = curStock + qtyNum;
        else if (invOperationType === 'stock_out') previewStock = Math.max(0, curStock - qtyNum);
        else if (invOperationType === 'return') previewStock = curStock + qtyNum;
        else if (invOperationType === 'transfer') previewStock = curStock;
        else if (invOperationType === 'damaged') previewStock = Math.max(0, curStock - qtyNum);
        else if (invOperationType === 'count_stock') previewStock = physicalCountNum;

        const opTitles = {
          stock_in: t.inventory.stockInTitle,
          stock_out: t.inventory.stockOutTitle,
          transfer: t.inventory.transferTitle,
          return: t.inventory.returnTitle,
          damaged: t.inventory.damagedTitle,
          count_stock: t.inventory.countStockTitle,
        };

        const opIcons = {
          stock_in: '📥',
          stock_out: '📤',
          transfer: '🔄',
          return: '↩️',
          damaged: '⚠️',
          count_stock: '📝',
        };

        const confirmButtons = {
          stock_in: t.inventory.confirmStockIn,
          stock_out: t.inventory.confirmStockOut,
          transfer: t.inventory.confirmTransfer,
          return: t.inventory.confirmReturn,
          damaged: t.inventory.confirmDamaged,
          count_stock: t.inventory.confirmCountStock,
        };

        return (
          <div className="admin-modal-overlay open" onClick={(e) => e.target === e.currentTarget && setInvModalOpen(false)}>
            <div className="admin-modal inv-modal-dialog">
              <div className="admin-modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 24 }}>{opIcons[invOperationType]}</span>
                  <div>
                    <h3 className="admin-modal-title" style={{ margin: 0, fontSize: 16 }}>
                      {opTitles[invOperationType]}
                    </h3>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {t.inventory.modalSubtitle}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="table-action-pill"
                  style={{ width: 32, height: 32, padding: 0, fontSize: 14 }}
                  onClick={() => setInvModalOpen(false)}
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>

              {/* 6 Operations Sub-tab Switcher within Modal */}
              <div className="inv-modal-op-tabs">
                <button
                  type="button"
                  className={`inv-modal-op-tab ${invOperationType === 'stock_in' ? 'active-in' : ''}`}
                  onClick={() => setInvOperationType('stock_in')}
                >
                  📥 {lang === 'km' ? 'នាំចូល' : 'In'}
                </button>
                <button
                  type="button"
                  className={`inv-modal-op-tab ${invOperationType === 'stock_out' ? 'active-out' : ''}`}
                  onClick={() => setInvOperationType('stock_out')}
                >
                  📤 {lang === 'km' ? 'នាំចេញ' : 'Out'}
                </button>

                <button
                  type="button"
                  className={`inv-modal-op-tab ${invOperationType === 'return' ? 'active-return' : ''}`}
                  onClick={() => setInvOperationType('return')}
                >
                  ↩️ {lang === 'km' ? 'បង្វិល' : 'Return'}
                </button>
                <button
                  type="button"
                  className={`inv-modal-op-tab ${invOperationType === 'damaged' ? 'active-damaged' : ''}`}
                  onClick={() => { setInvOperationType('damaged'); if (invQty > curStock && curStock > 0) setInvQty(1); }}
                >
                  ⚠️ {lang === 'km' ? 'ខូចខាត' : 'Damaged'}
                </button>

              </div>

              <form onSubmit={handleSubmitInventoryOperation} className="inv-modal-form">
                <div className="admin-modal-body inv-modal-body">
                  {/* Product Selection */}
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                      {t.inventory.fieldProduct} *
                    </label>
                    <select
                      className="form-control luxury-input-pill"
                      value={invSelectedSku || activeProd.sku}
                      onChange={(e) => {
                        const newSku = e.target.value;
                        setInvSelectedSku(newSku);
                        const p = products.find((x) => x.sku === newSku);
                        if (p && invOperationType === 'count_stock') {
                          setInvPhysicalCount(Number(p.stock) || 0);
                        }
                      }}
                      required
                    >
                      {products.map((p) => (
                        <option key={p.sku} value={p.sku}>
                          {p.name} ({p.sku}) — {lang === 'km' ? 'ស្តុកបច្ចុប្បន្ន' : 'Stock'}: {p.stock || 0}
                        </option>
                      ))}
                    </select>

                    {/* Active Product Mini Card */}
                    {activeProd.sku && (
                      <div className="inv-mini-prod-card">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <img
                            src={activeProd.image}
                            alt={activeProd.name}
                            style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover' }}
                          />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 12.5 }}>{activeProd.name}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {lang === 'km' ? 'តម្លៃ' : 'Price'}: ${activeProd.price} · {activeProd.cat}
                            </div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block' }}>
                            {lang === 'km' ? 'ស្តុកបច្ចុប្បន្ន' : 'Current Stock'}
                          </span>
                          <span style={{ fontWeight: 800, fontSize: 14, color: curStock === 0 ? '#dc2626' : curStock <= 10 ? '#d97706' : '#059669' }}>
                            {curStock} {lang === 'km' ? 'ឯកតា' : 'units'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Quantity & Quick Chips (for operations other than count_stock) */}
                  {invOperationType !== 'count_stock' ? (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, margin: 0 }}>
                          {invOperationType === 'damaged' ? (lang === 'km' ? 'ចំនួនទំនិញខូចខាត' : 'Damaged Units Count') : t.inventory.fieldQty} *
                        </label>
                        <div className="inv-quick-chips">
                          {invOperationType === 'damaged' ? (
                            <>
                              <button type="button" className="inv-chip-btn" onClick={() => setInvQty(1)}>1</button>
                              <button type="button" className="inv-chip-btn" onClick={() => setInvQty(2)}>2</button>
                              <button type="button" className="inv-chip-btn" onClick={() => setInvQty(3)}>3</button>
                              <button type="button" className="inv-chip-btn" onClick={() => setInvQty(5)}>5</button>
                            </>
                          ) : (
                            <>
                              <button type="button" className="inv-chip-btn" onClick={() => setInvQty(5)}>+5</button>
                              <button type="button" className="inv-chip-btn" onClick={() => setInvQty(10)}>+10</button>
                              <button type="button" className="inv-chip-btn" onClick={() => setInvQty(25)}>+25</button>
                              <button type="button" className="inv-chip-btn" onClick={() => setInvQty(50)}>+50</button>
                              <button type="button" className="inv-chip-btn" onClick={() => setInvQty(100)}>+100</button>
                            </>
                          )}
                        </div>
                      </div>
                      <input
                        type="number"
                        min="1"
                        max={(invOperationType === 'damaged' || invOperationType === 'stock_out') ? curStock : undefined}
                        className="form-control"
                        value={invQty}
                        onChange={(e) => setInvQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        required
                        style={{ fontSize: 15, fontWeight: 700 }}
                      />
                    </div>
                  ) : (
                    /* Physical Count Input for count_stock */
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, margin: 0 }}>
                          {t.inventory.fieldPhysicalCount} *
                        </label>
                        <div className="inv-quick-chips">
                          <button type="button" className="inv-chip-btn" onClick={() => setInvPhysicalCount(curStock)}>
                            {lang === 'km' ? 'ស្មើប្រព័ន្ធ' : 'Match System'} ({curStock})
                          </button>
                          <button type="button" className="inv-chip-btn" onClick={() => setInvPhysicalCount(Math.max(0, (parseInt(invPhysicalCount, 10) || curStock) - 1))}>
                            -1
                          </button>
                          <button type="button" className="inv-chip-btn" onClick={() => setInvPhysicalCount((parseInt(invPhysicalCount, 10) || curStock) + 1)}>
                            +1
                          </button>
                        </div>
                      </div>
                      <input
                        type="number"
                        min="0"
                        className="form-control"
                        value={invPhysicalCount}
                        onChange={(e) => setInvPhysicalCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        required
                        style={{ fontSize: 16, fontWeight: 800, color: '#d97706' }}
                      />
                      <div style={{ fontSize: 12, marginTop: 6, display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-muted)' }}>
                          {t.inventory.fieldSystemStock}: <strong>{curStock}</strong>
                        </span>
                        <span style={{ fontWeight: 700, color: (physicalCountNum - curStock) === 0 ? '#059669' : (physicalCountNum - curStock) > 0 ? '#0284c7' : '#dc2626' }}>
                          {t.inventory.fieldVariance}: {(physicalCountNum - curStock) >= 0 ? `+${physicalCountNum - curStock}` : (physicalCountNum - curStock)} {lang === 'km' ? 'ឯកតា' : 'units'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Operation-specific Dynamic Fields */}
                  {invOperationType === 'stock_in' && (
                    <div className="inv-form-grid-2">
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldSupplier}
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder={lang === 'km' ? 'រោងចក្រភ្នំពេញ កាត់ដេរ' : 'Phnom Penh Garments / Supplier'}
                          value={invSupplier}
                          onChange={(e) => setInvSupplier(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldUnitCost}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="form-control"
                          placeholder="22.50"
                          value={invUnitCost}
                          onChange={(e) => setInvUnitCost(e.target.value)}
                        />
                      </div>
                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldRef}
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder={lang === 'km' ? 'PO-202611-001 / INV-882' : 'PO-202611-001 / INV-882'}
                          value={invRef}
                          onChange={(e) => setInvRef(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {invOperationType === 'stock_out' && (
                    <div className="inv-form-grid-2">
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldReason} *
                        </label>
                        <select
                          className="form-control"
                          value={invReason}
                          onChange={(e) => setInvReason(e.target.value)}
                        >
                          <option value="">{lang === 'km' ? 'ជ្រើសរើសមូលហេតុ…' : 'Select Reason…'}</option>
                          <option value={lang === 'km' ? 'ការលក់ដុំក្រៅប្រព័ន្ធ' : 'Wholesale / Offline Order'}>
                            {lang === 'km' ? 'ការលក់ដុំក្រៅប្រព័ន្ធ' : 'Wholesale / Offline Order'}
                          </option>
                          <option value={lang === 'km' ? 'គំរូតាំងបង្ហាញហាង' : 'Store Display / Sample'}>
                            {lang === 'km' ? 'គំរូតាំងបង្ហាញហាង' : 'Store Display / Sample'}
                          </option>
                          <option value={lang === 'km' ? 'ការបាត់បង់ស្តុកជាក់ស្តែង' : 'Stock Shrinkage / Loss'}>
                            {lang === 'km' ? 'ការបាត់បង់ស្តុកជាក់ស្តែង' : 'Stock Shrinkage / Loss'}
                          </option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldRef}
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder={lang === 'km' ? 'SO-202611-042' : 'SO-202611-042'}
                          value={invRef}
                          onChange={(e) => setInvRef(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {invOperationType === 'transfer' && (
                    <div className="inv-form-grid-2">
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldFrom} *
                        </label>
                        <select
                          className="form-control"
                          value={invFromLocation}
                          onChange={(e) => setInvFromLocation(e.target.value)}
                        >
                          <option value={lang === 'km' ? 'ឃ្លាំងកណ្តាល' : 'Central Warehouse'}>
                            {lang === 'km' ? 'ឃ្លាំងកណ្តាល' : 'Central Warehouse'}
                          </option>
                          <option value={lang === 'km' ? 'ហាងលក់រាយបឹងកេងកង' : 'BKK1 Flagship Boutique'}>
                            {lang === 'km' ? 'ហាងលក់រាយបឹងកេងកង' : 'BKK1 Flagship Boutique'}
                          </option>
                          <option value={lang === 'km' ? 'សាខាទួលគោក' : 'Toul Kork Branch'}>
                            {lang === 'km' ? 'សាខាទួលគោក' : 'Toul Kork Branch'}
                          </option>
                          <option value={lang === 'km' ? 'មជ្ឈមណ្ឌលព្រលានយន្តហោះ' : 'Airport Hub'}>
                            {lang === 'km' ? 'មជ្ឈមណ្ឌលព្រលានយន្តហោះ' : 'Airport Hub'}
                          </option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldTo} *
                        </label>
                        <select
                          className="form-control"
                          value={invToLocation}
                          onChange={(e) => setInvToLocation(e.target.value)}
                        >
                          <option value={lang === 'km' ? 'ហាងលក់រាយបឹងកេងកង' : 'BKK1 Flagship Boutique'}>
                            {lang === 'km' ? 'ហាងលក់រាយបឹងកេងកង' : 'BKK1 Flagship Boutique'}
                          </option>
                          <option value={lang === 'km' ? 'ឃ្លាំងកណ្តាល' : 'Central Warehouse'}>
                            {lang === 'km' ? 'ឃ្លាំងកណ្តាល' : 'Central Warehouse'}
                          </option>
                          <option value={lang === 'km' ? 'សាខាទួលគោក' : 'Toul Kork Branch'}>
                            {lang === 'km' ? 'សាខាទួលគោក' : 'Toul Kork Branch'}
                          </option>
                          <option value={lang === 'km' ? 'មជ្ឈមណ្ឌលព្រលានយន្តហោះ' : 'Airport Hub'}>
                            {lang === 'km' ? 'មជ្ឈមណ្ឌលព្រលានយន្តហោះ' : 'Airport Hub'}
                          </option>
                        </select>
                      </div>
                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldRef}
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder={lang === 'km' ? 'TR-202611-105' : 'TR-202611-105'}
                          value={invRef}
                          onChange={(e) => setInvRef(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {invOperationType === 'return' && (
                    <div className="inv-form-grid-2">
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldCondition} *
                        </label>
                        <select
                          className="form-control"
                          value={invCondition}
                          onChange={(e) => setInvCondition(e.target.value)}
                        >
                          <option value={lang === 'km' ? 'គុណភាពល្អឥតខ្ចោះ' : 'Perfect / Like New'}>
                            {lang === 'km' ? 'គុណភាពល្អឥតខ្ចោះ' : 'Perfect / Like New'}
                          </option>
                          <option value={lang === 'km' ? 'ប្តូរទំហំ ឬពណ៌' : 'Size / Color Exchange'}>
                            {lang === 'km' ? 'ប្តូរទំហំ ឬពណ៌' : 'Size / Color Exchange'}
                          </option>
                          <option value={lang === 'km' ? 'មានកំហុសបន្តិចបន្តួច' : 'Minor Defect / Clearance'}>
                            {lang === 'km' ? 'មានកំហុសបន្តិចបន្តួច' : 'Minor Defect / Clearance'}
                          </option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldRef}
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder={lang === 'km' ? 'RET-ORD-202611-002' : 'RET-ORD-202611-002'}
                          value={invRef}
                          onChange={(e) => setInvRef(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {/* Damaged Goods Fields */}
                  {invOperationType === 'damaged' && (
                    <div className="inv-form-grid-2">
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldDamageType} *
                        </label>
                        <select
                          className="form-control"
                          value={invDamageType}
                          onChange={(e) => setInvDamageType(e.target.value)}
                        >
                          <option value={lang === 'km' ? 'រហែក ឬខូចថ្នេរដេរ' : 'Torn Fabric or Stitching Defect'}>
                            {lang === 'km' ? 'រហែក ឬខូចថ្នេរដេរ' : 'Torn Fabric or Stitching Defect'}
                          </option>
                          <option value={lang === 'km' ? 'ប្រឡាក់ពណ៌ ឬស្នាមប្រឡាក់' : 'Stain or Discoloration'}>
                            {lang === 'km' ? 'ប្រឡាក់ពណ៌ ឬស្នាមប្រឡាក់' : 'Stain or Discoloration'}
                          </option>
                          <option value={lang === 'km' ? 'បាក់រ៉ូត ឬបាត់ប៊ូតុង' : 'Broken Zipper or Missing Buttons'}>
                            {lang === 'km' ? 'បាក់រ៉ូត ឬបាត់ប៊ូតុង' : 'Broken Zipper or Missing Buttons'}
                          </option>
                          <option value={lang === 'km' ? 'ខូចខាតកំឡុងពេលដឹកជញ្ជូន' : 'Transit or Shipping Damage'}>
                            {lang === 'km' ? 'ខូចខាតកំឡុងពេលដឹកជញ្ជូន' : 'Transit or Shipping Damage'}
                          </option>
                          <option value={lang === 'km' ? 'ការខូចខាតផ្សេងៗ' : 'Other Defect'}>
                            {lang === 'km' ? 'ការខូចខាតផ្សេងៗ' : 'Other Defect'}
                          </option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldDisposalAction} *
                        </label>
                        <select
                          className="form-control"
                          value={invDisposalAction}
                          onChange={(e) => setInvDisposalAction(e.target.value)}
                        >
                          <option value={lang === 'km' ? 'កម្ទេចចោល ឬបោះបង់' : 'Scrapped or Discarded'}>
                            {lang === 'km' ? 'កម្ទេចចោល ឬបោះបង់' : 'Scrapped or Discarded'}
                          </option>
                          <option value={lang === 'km' ? 'លក់បញ្ចុះតម្លៃពិសេស' : 'Refurbished Clearance Sale'}>
                            {lang === 'km' ? 'លក់បញ្ចុះតម្លៃពិសេស' : 'Refurbished Clearance Sale'}
                          </option>
                          <option value={lang === 'km' ? 'ផ្ញើត្រឡប់ទៅរោងចក្រដើម' : 'Return to Manufacturer'}>
                            {lang === 'km' ? 'ផ្ញើត្រឡប់ទៅរោងចក្រដើម' : 'Return to Manufacturer'}
                          </option>
                          <option value={lang === 'km' ? 'រក្សាទុកជាគ្រឿងបន្លាស់' : 'Held for Parts'}>
                            {lang === 'km' ? 'រក្សាទុកជាគ្រឿងបន្លាស់' : 'Held for Parts'}
                          </option>
                        </select>
                      </div>
                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldRef}
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder={lang === 'km' ? 'DMG-202611-008' : 'DMG-202611-008'}
                          value={invRef}
                          onChange={(e) => setInvRef(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {/* Count Stock Fields */}
                  {invOperationType === 'count_stock' && (
                    <div className="inv-form-grid-2">
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldAuditor} *
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          value={invAuditor || user?.name || 'AdminStore'}
                          onChange={(e) => setInvAuditor(e.target.value)}
                          placeholder="AdminStore"
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldReason}
                        </label>
                        <select
                          className="form-control"
                          value={invReason}
                          onChange={(e) => setInvReason(e.target.value)}
                        >
                          <option value={lang === 'km' ? 'សវនកម្មរាប់ស្តុកប្រចាំខែ' : 'Monthly Physical Inventory Audit'}>
                            {lang === 'km' ? 'សវនកម្មរាប់ស្តុកប្រចាំខែ' : 'Monthly Physical Inventory Audit'}
                          </option>
                          <option value={lang === 'km' ? 'ការរាប់ផ្ទៀងផ្ទាត់ចៃដន្យ' : 'Spot Check or Cycle Count'}>
                            {lang === 'km' ? 'ការរាប់ផ្ទៀងផ្ទាត់ចៃដន្យ' : 'Spot Check or Cycle Count'}
                          </option>
                          <option value={lang === 'km' ? 'ផ្ទៀងផ្ទាត់ក្រោយលក់ដាច់ខ្លាំង' : 'Post-Promotion Stock Reconciliation'}>
                            {lang === 'km' ? 'ផ្ទៀងផ្ទាត់ក្រោយលក់ដាច់ខ្លាំង' : 'Post-Promotion Stock Reconciliation'}
                          </option>
                          <option value={lang === 'km' ? 'សវនកម្មរាប់ស្តុកប្រចាំឆ្នាំ' : 'Annual Comprehensive Stocktake'}>
                            {lang === 'km' ? 'សវនកម្មរាប់ស្តុកប្រចាំឆ្នាំ' : 'Annual Comprehensive Stocktake'}
                          </option>
                        </select>
                      </div>
                      <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                        <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                          {t.inventory.fieldRef}
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder={lang === 'km' ? 'AUD-202611-018' : 'AUD-202611-018'}
                          value={invRef}
                          onChange={(e) => setInvRef(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {/* Notes / Remarks */}
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, display: 'block' }}>
                      {t.inventory.fieldNotes}
                    </label>
                    <textarea
                      className="form-control"
                      rows="2"
                      placeholder={lang === 'km' ? 'បញ្ជាក់ព័ត៌មានបន្ថែមអំពីចលនាស្តុកនេះ…' : 'Add any additional audit notes or context…'}
                      value={invNotes}
                      onChange={(e) => setInvNotes(e.target.value)}
                    />
                  </div>

                  {/* Live Calculation Preview Box */}
                  <div className="inv-calc-preview">
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {lang === 'km' ? 'ស្តុកបច្ចុប្បន្ន' : 'Current'}
                      </div>
                      <div style={{ fontWeight: 800, fontSize: 16 }}>{curStock}</div>
                    </div>
                    <div className="inv-calc-op-badge">
                      {invOperationType === 'stock_in' ? '+' : (invOperationType === 'stock_out' || invOperationType === 'damaged') ? '-' : invOperationType === 'transfer' ? '⇄' : invOperationType === 'count_stock' ? '➔' : '+'}
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {invOperationType === 'count_stock' ? (lang === 'km' ? 'គម្លាតស្តុក' : 'Variance') : (lang === 'km' ? 'ចំនួនបំលាស់ប្តូរ' : 'Change')}
                      </div>
                      <div style={{ fontWeight: 800, fontSize: 16, color: (invOperationType === 'stock_out' || invOperationType === 'damaged') ? '#dc2626' : invOperationType === 'count_stock' ? '#d97706' : '#059669' }}>
                        {invOperationType === 'count_stock' ? ((physicalCountNum - curStock) >= 0 ? `+${physicalCountNum - curStock}` : (physicalCountNum - curStock)) : qtyNum}
                      </div>
                    </div>
                    <div className="inv-calc-op-badge">=</div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {lang === 'km' ? 'ស្តុកបន្ទាប់ពីប្រតិបត្តិការ' : 'Expected Balance'}
                      </div>
                      <div style={{ fontWeight: 800, fontSize: 16, color: previewStock === 0 ? '#dc2626' : previewStock <= 10 ? '#d97706' : '#059669' }}>
                        {previewStock}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="admin-modal-footer inv-modal-footer">
                  <button type="button" className="btn-luxury-action-pill is-secondary" onClick={() => setInvModalOpen(false)}>
                    {t.orders.cancelBtn}
                  </button>
                  <button type="submit" className="btn-luxury-action-pill is-primary">
                    {confirmButtons[invOperationType]}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

