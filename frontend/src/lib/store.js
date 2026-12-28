/* ============================================================
   FASHION STORE — React Shared State, API & Sync Utilities
   ============================================================ */

const API_BASE =
  import.meta.env?.VITE_API_BASE_URL ||
  (typeof window !== 'undefined' && window.location.origin && window.location.protocol.startsWith('http')
    ? `${window.location.origin}/api/v1`
    : 'http://127.0.0.1:8000/api/v1');

export const KEYS = {
  TOKEN: 'cs_token',
  USER: 'cs_user',
  THEME: 'cs_theme',
  LANG: 'fs_lang',
  PRODUCTS: 'cs_admin_products',
  CATALOG_VERSION: 'cs_catalog_version',
  LAYOUT: 'cs_storefront_layout',
  CART: 'cs_cart',
  WISHLIST: 'cs_wishlist',
  ORDERS: 'cs_orders',
  INVENTORY_MOVEMENTS: 'cs_inventory_movements',
  CATEGORIES: 'cs_categories',
  CMS: 'cs_site_cms',
};

/* ── Store Navigation Pages (Top-Level Departments) ── */
export const STORE_PAGES = [
  { key: 'men', name: "Men's", nameKm: 'បុរស', icon: '👔' },
  { key: 'women', name: "Women's", nameKm: 'នារី', icon: '👗' },
  { key: 'kids', name: 'Kids', nameKm: 'កុមារ', icon: '🧸' },
  { key: 'shoes', name: 'Shoes', nameKm: 'ស្បែកជើង', icon: '👟' },
  { key: 'accessories', name: 'Accessories', nameKm: 'គ្រឿងតុបតែង', icon: '👜' },
  { key: 'sale', name: 'Sale 🔥', nameKm: 'បញ្ចុះតម្លៃ 🔥', icon: '🔥' },
];

/* ── Default Initial Categories (Organized by Page with NameCategory & Description) ── */
export const DEFAULT_CATEGORIES = [
  // ── Under Page: Men's ──
  {
    id: 'cat-m-shirts',
    page: "Men's",
    pageKey: 'men',
    NameCategory: 'Shirts & Polos',
    NameCategoryKm: 'អាវសាច់ក្រណាត់ & ប៉ូឡូ',
    Description: 'Breathable European linen shirts, Oxford button-downs, and casual polos.',
    DescriptionKm: 'អាវសាច់ក្រណាត់លីណិនអឺរ៉ុប អាវអកស្វត និងអាវប៉ូឡូប្រណីត។',
    icon: '👔',
    slug: 'shirts-polos',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-m-jackets',
    page: "Men's",
    pageKey: 'men',
    NameCategory: 'Jackets & Blazers',
    NameCategoryKm: 'អាវធំ & អាវខូវប៊យ',
    Description: 'Tailored tropical wool blazers, vintage denim jackets, and lightweight outerwear.',
    DescriptionKm: 'អាវធំរោមចៀមស្រាល អាវខូវប៊យ និងអាវក្រៅទាន់សម័យ។',
    icon: '🧥',
    slug: 'jackets-blazers',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-m-pants',
    page: "Men's",
    pageKey: 'men',
    NameCategory: 'Pants & Chinos',
    NameCategoryKm: 'ខោវែង & ខោឈីណូ',
    Description: 'Stretch cotton chinos, tapered trousers, and drawstring linen shorts.',
    DescriptionKm: 'ខោឈីណូសាច់យឺត ខោជើងត្រង់ និងខោខ្លីលីណិនសម្រាកលំហែកាយ។',
    icon: '👖',
    slug: 'pants-chinos',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-m-sweaters',
    page: "Men's",
    pageKey: 'men',
    NameCategory: 'Sweaters & Knits',
    NameCategoryKm: 'អាវរងា & អាវចាក់',
    Description: 'Fine gauge organic cotton crewneck pullovers and knitwear layers.',
    DescriptionKm: 'អាវរងាកប្បាសសរីរាង្គទន់ល្មើយ និងអាវចាក់គ្រប់រដូវកាល។',
    icon: '🧶',
    slug: 'sweaters-knits',
    created_at: '2026-01-01T00:00:00Z',
  },

  // ── Under Page: Women's ──
  {
    id: 'cat-w-dresses',
    page: "Women's",
    pageKey: 'women',
    NameCategory: 'Dresses & Gowns',
    NameCategoryKm: 'រ៉ូប & ឈុតរាត្រីសមោសរ',
    Description: 'Breezy floral wrap dresses, pleated midi dresses, and tiered sundresses.',
    DescriptionKm: 'រ៉ូបរាត្រីផ្កាស្រស់ស្អាត រ៉ូបបត់ភ្លី និងរ៉ូបសម្រាប់ដំណើរកម្សាន្តរដូវក្តៅ។',
    icon: '👗',
    slug: 'dresses-gowns',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-w-blouses',
    page: "Women's",
    pageKey: 'women',
    NameCategory: 'Blouses & Silk Tops',
    NameCategoryKm: 'អាវម៉ូដ & អាវសូត្រ',
    Description: 'Sumptuous lightweight silk-satin blouses and elegant buttoned shirts.',
    DescriptionKm: 'អាវសូត្រភ្លឺរលោងប្រណីត និងអាវម៉ូដទាន់សម័យនារី។',
    icon: '👚',
    slug: 'blouses-silk-tops',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-w-skirts',
    page: "Women's",
    pageKey: 'women',
    NameCategory: 'Skirts & Trousers',
    NameCategoryKm: 'សំពត់ & ខោជើងវែង',
    Description: 'High-rise wide-leg linen pants, boho maxi skirts, and tailored bottoms.',
    DescriptionKm: 'ខោលីណិនជើងធំចង្កេះខ្ពស់ សំពត់ម៉ាក់ស៊ី និងខោទាន់សម័យ។',
    icon: '🩳',
    slug: 'skirts-trousers',
    created_at: '2026-01-01T00:00:00Z',
  },

  // ── Under Page: Kids ──
  {
    id: 'cat-k-sets',
    page: 'Kids',
    pageKey: 'kids',
    NameCategory: 'Everyday Sets & Tees',
    NameCategoryKm: 'ឈុតកុមារ & អាវយឺត',
    Description: 'Hypoallergenic 100% organic cotton tees, shorts sets, and sailor stripes.',
    DescriptionKm: 'ឈុតអាវខោ និងអាវយឺតកប្បាសសរីរាង្គទន់ស្អាត មិនបង្កប្រតិកម្មស្បែក។',
    icon: '🧸',
    slug: 'everyday-sets-tees',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-k-overalls',
    page: 'Kids',
    pageKey: 'kids',
    NameCategory: 'Overalls & Rompers',
    NameCategoryKm: 'ខោខូវប៊យយឺត & រ៉ូមភ័រ',
    Description: 'Durable washed denim dungarees and breathable summer rompers.',
    DescriptionKm: 'ខោខូវប៊យយឺតបែបកូនក្មេង និងរ៉ូមភ័រលីណិនស្រាលស្រួលពាក់។',
    icon: '👖',
    slug: 'overalls-rompers',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-k-hoodies',
    page: 'Kids',
    pageKey: 'kids',
    NameCategory: 'Hoodies & Outerwear',
    NameCategoryKm: 'អាវរងាមានមួក',
    Description: 'Cosy brushed-back fleece zip hoodies with smooth kangaroo pockets.',
    DescriptionKm: 'អាវរងាហ្ស៊ីបមានមួកសាច់ហ្វ្លីសកក់ក្តៅ និងមានហោប៉ៅកង់ហ្គូរូ។',
    icon: '🧥',
    slug: 'hoodies-outerwear',
    created_at: '2026-01-01T00:00:00Z',
  },

  // ── Under Page: Shoes ──
  {
    id: 'cat-s-sneakers',
    page: 'Shoes',
    pageKey: 'shoes',
    NameCategory: 'Sneakers',
    NameCategoryKm: 'ស្បែកជើងប៉ាត់',
    Description: 'Minimalist low-top street sneakers and engineered mesh running shoes.',
    DescriptionKm: 'ស្បែកជើងប៉ាត់ម៉ូដទាន់សម័យ និងស្បែកជើងរត់កីឡាមានខ្យល់ចេញចូលល្អ។',
    icon: '👟',
    slug: 'sneakers',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-s-boots',
    page: 'Shoes',
    pageKey: 'shoes',
    NameCategory: 'Boots & Chelsea',
    NameCategoryKm: 'ស្បែកជើងប៊ូត',
    Description: 'Full-grain oiled leather chelsea boots with elastic side gussets.',
    DescriptionKm: 'ស្បែកជើងប៊ូតស្បែកសុទ្ធប្រណីត រឹងមាំ និងមានក្បាច់ម៉ូដទាន់សម័យ។',
    icon: '🥾',
    slug: 'boots-chelsea',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-s-loafers',
    page: 'Shoes',
    pageKey: 'shoes',
    NameCategory: 'Loafers & Sandals',
    NameCategoryKm: 'ស្បែកជើងស្បែក & ស្បែកជើងផ្ទាត់',
    Description: 'Italian suede driving loafers and handwoven artisanal leather slides.',
    DescriptionKm: 'ស្បែកជើងស្បែកកាំម្ញីអ៊ីតាលី និងស្បែកជើងផ្ទាត់ស្បែកត្បាញដោយដៃ។',
    icon: '👞',
    slug: 'loafers-sandals',
    created_at: '2026-01-01T00:00:00Z',
  },

  // ── Under Page: Accessories ──
  {
    id: 'cat-a-bags',
    page: 'Accessories',
    pageKey: 'accessories',
    NameCategory: 'Bags & Totes',
    NameCategoryKm: 'កាបូបយួរ & កាបូបស្ពាយ',
    Description: 'Compact leather saddle crossbody bags and heavyweight canvas tote bags.',
    DescriptionKm: 'កាបូបស្ពាយចំហៀងស្បែកប្រណីត និងកាបូបយួរក្រណាត់កង់វ៉ាស់មាំធន់។',
    icon: '👜',
    slug: 'bags-totes',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-a-hats',
    page: 'Accessories',
    pageKey: 'accessories',
    NameCategory: 'Hats & Sunglasses',
    NameCategoryKm: 'មួក & វ៉ែនតាការពារពន្លឺ',
    Description: 'Handcrafted straw fedora sun hats and UV400 polarized sunglasses.',
    DescriptionKm: 'មួកចំបើងត្បាញដោយដៃ និងវ៉ែនតាការពារកាំរស្មីយូវីកម្រិតខ្ពស់។',
    icon: '🕶️',
    slug: 'hats-sunglasses',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'cat-a-belts',
    page: 'Accessories',
    pageKey: 'accessories',
    NameCategory: 'Belts & Small Leather',
    NameCategoryKm: 'ខ្សែក្រវាត់ស្បែក',
    Description: 'Full-grain vegetable-tanned leather belts with brushed brass buckles.',
    DescriptionKm: 'ខ្សែក្រវាត់ស្បែកសុទ្ធប្រណីតមានក្បាលស្ពាន់ប៊ូតុងស្អាត។',
    icon: '🎗️',
    slug: 'belts-small-leather',
    created_at: '2026-01-01T00:00:00Z',
  },
];

export function getCategories() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEYS.CATEGORIES) : null;
    if (!raw) {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
      }
      return DEFAULT_CATEGORIES;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_CATEGORIES;
    }
    // Auto-upgrade if old placeholder categories (which mapped 1:1 to pages without a page field)
    const isOldFormat = parsed.some((c) => !c.page && (c.NameCategory === "Men's Fashion" || c.id === 'cat-1'));
    if (isOldFormat) {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
      }
      return DEFAULT_CATEGORIES;
    }
    return parsed;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export function getCategoriesByPage(pageKeyOrName) {
  const all = getCategories();
  const search = String(pageKeyOrName || '').toLowerCase().replace(/[^a-z]/g, '');
  return all.filter((c) => {
    const pKey = String(c.pageKey || '').toLowerCase();
    const pName = String(c.page || '').toLowerCase().replace(/[^a-z]/g, '');
    return pKey === search || pName === search || (search === 'all');
  });
}

export function saveCategories(list) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEYS.CATEGORIES, JSON.stringify(list));
      window.dispatchEvent(new CustomEvent('fashionstore:categoriesUpdated', { detail: { categories: list } }));
    }
    syncStorefrontToServer({ categories: list });
  } catch {
    // ignore
  }
}

export function getLang() {
  try {
    return localStorage.getItem('fs_lang') || 'km';
  } catch {
    return 'km';
  }
}

export function saveLang(newLang) {
  try {
    const validLang = newLang === 'en' ? 'en' : 'km';
    localStorage.setItem('fs_lang', validLang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = validLang;
      if (validLang === 'km') {
        document.body.classList.add('lang-km');
      } else {
        document.body.classList.remove('lang-km');
      }
    }
    window.dispatchEvent(new CustomEvent('fashionstore:lang', { detail: validLang }));
  } catch {
    // ignore
  }
}

const ADMIN_ROLES = ['super_admin', 'shop_admin', 'inventory_manager', 'order_manager', 'admin'];

export const formatUSD = (n) => `$${Number(n || 0).toFixed(2)}`;
export const formatKHR = (usd) => {
  const rate = Number(getSiteCms()?.exchangeRate || 4100);
  return `${Math.round(Number(usd || 0) * rate).toLocaleString('en-US')} ៛`;
};

export function normalizeProductCat(item) {
  if (!item) return '';
  if (item.category) return String(item.category).toLowerCase().trim();
  const c = String(item.cat || '').toLowerCase();
  if (c.includes('men') && !c.includes('women')) return 'men';
  if (c.includes('women')) return 'women';
  if (c.includes('kid')) return 'kids';
  if (c.includes('shoe') || c.includes('foot')) return 'shoes';
  if (c.includes('acc') || c.includes('bag')) return 'accessories';
  return c.replace(/[^a-z]/g, '');
}

/* ── Toast Event Bus ─────────────────────────────────────── */
export function notify(message, type = 'default', duration = 3200) {
  window.dispatchEvent(new CustomEvent('fashionstore:toast', { detail: { message, type, duration } }));
}

/* ── Auth Helpers ────────────────────────────────────────── */
export function getToken() {
  return localStorage.getItem(KEYS.TOKEN);
}

export function getUser() {
  try {
    const raw = localStorage.getItem(KEYS.USER);
    if (!raw) return null;
    const user = JSON.parse(raw);
    if (user) {
      const isUserAdmin = isAdminUser(user);
      const backupAvatar = typeof localStorage !== 'undefined' ? localStorage.getItem('fs_admin_avatar_backup') : '';
      if (isUserAdmin) {
        user.avatar = resolveAvatarUrl(user.avatar || user.avatar_url || backupAvatar, true) || '/avatars/admin_avatar.jpg';
        user.avatar_url = user.avatar;
      } else {
        if (user.avatar) user.avatar = resolveAvatarUrl(user.avatar, false);
        if (user.avatar_url) user.avatar_url = resolveAvatarUrl(user.avatar_url, false);
      }
    }
    return user;
  } catch {
    return null;
  }
}

export function resolveAvatarUrl(url, isAdmin = false) {
  if (!url || typeof url !== 'string' || url.includes('pravatar.cc')) {
    if (isAdmin) {
      if (typeof window !== 'undefined') {
        return `${window.location.origin}/avatars/admin_avatar.jpg`;
      }
      return '/avatars/admin_avatar.jpg';
    }
    return '';
  }
  if (url.startsWith('data:')) return url;
  if (typeof window !== 'undefined') {
    if (url.startsWith('http://localhost:8000') || url.startsWith('https://localhost:8000')) {
      return url.replace(/^https?:\/\/localhost:8000/, window.location.origin);
    }
    if (url.startsWith('http://127.0.0.1:8000') || url.startsWith('https://127.0.0.1:8000')) {
      return url.replace(/^https?:\/\/127\.0\.0\.1:8000/, window.location.origin);
    }
    if (url.startsWith('/')) {
      return `${window.location.origin}${url}`;
    }
    // Prevent Mixed Content blocking: on HTTPS pages, upgrade http:// URLs to https:// or same origin
    if (window.location.protocol === 'https:' && url.startsWith('http://')) {
      try {
        const parsed = new URL(url);
        if (parsed.host === window.location.host) {
          return `${window.location.origin}${parsed.pathname}${parsed.search}`;
        }
      } catch (_) {}
      return url.replace(/^http:\/\//, 'https://');
    }
  }
  return url;
}

export function setAuth(token, user) {
  localStorage.setItem(KEYS.TOKEN, token);
  localStorage.setItem(KEYS.USER, JSON.stringify(user));
  window.dispatchEvent(new Event('fashionstore:auth'));
}

export function clearAuth() {
  localStorage.removeItem(KEYS.TOKEN);
  localStorage.removeItem(KEYS.USER);
  window.dispatchEvent(new Event('fashionstore:auth'));
}

export function isAdminUser(user = getUser()) {
  if (!user) return false;
  const email = String(user.email || '').toLowerCase().trim();
  const name = String(user.name || '').toLowerCase().trim();
  if (
    email === 'adminstore@clothingshop.com' ||
    email === 'admin@clothingshop.com' ||
    email === 'admin@fashionstore.com' ||
    email === 'adminstore@fashionstore.com' ||
    name === 'adminstore' ||
    name === 'admin'
  ) {
    return true;
  }
  if (user.role && ADMIN_ROLES.includes(String(user.role).toLowerCase())) return true;
  if (Array.isArray(user.roles) && user.roles.length > 0) {
    return user.roles.some((r) => ADMIN_ROLES.includes(typeof r === 'string' ? r.toLowerCase() : r?.name?.toLowerCase() || ''));
  }
  return false;
}

/* ── Per-Device Persistent Identifier (prevents cross-device kickouts) ── */
export function getDeviceName() {
  try {
    const existing = localStorage.getItem('fs_device_id');
    if (existing && existing.length >= 8) return existing;

    const ua = (typeof navigator !== 'undefined' ? navigator.userAgent : '') || '';
    const isMobile = /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    const isTablet = /iPad|Tablet/i.test(ua);
    const kind = isTablet ? 'tablet' : isMobile ? 'mobile' : 'desktop';
    const rand = Math.random().toString(36).slice(2, 10);
    const id = `web_${kind}_${rand}`;
    localStorage.setItem('fs_device_id', id);
    return id;
  } catch {
    return `web_device_${Date.now()}`;
  }
}

/* ── API Client ──────────────────────────────────────────── */
export const api = {
  async request(method, path, body, auth = true, retryCount = 0) {
    const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    const token = getToken();
    if (auth && token) headers.Authorization = `Bearer ${token}`;
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      if ((res.status === 502 || res.status === 503 || res.status === 504) && retryCount < 1) {
        await new Promise((r) => setTimeout(r, 1500));
        return api.request(method, path, body, auth, retryCount + 1);
      }
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, data };
    } catch {
      if (retryCount < 1) {
        await new Promise((r) => setTimeout(r, 1500));
        return api.request(method, path, body, auth, retryCount + 1);
      }
      return { ok: false, status: 0, data: { message: 'Cannot connect to server.' } };
    }
  },
  get: (path) => api.request('GET', path),
  post: (path, body, auth = true) => api.request('POST', path, body, auth),
  patch: (path, body) => api.request('PATCH', path, body),
  delete: (path) => api.request('DELETE', path),
  async upload(path, formData) {
    const headers = { Accept: 'application/json' };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers, body: formData });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: { message: 'Upload failed.' } };
    }
  },
};

/* ── Catalog Storage (syncs with ProductCatalog) ─────────── */
export function getProducts() {
  const catalog = typeof ProductCatalog !== 'undefined' ? ProductCatalog : window.ProductCatalog;
  if (catalog?.getAll) {
    return catalog.getAll();
  }
  try {
    const raw = localStorage.getItem(KEYS.PRODUCTS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProducts(list) {
  const catalog = typeof ProductCatalog !== 'undefined' ? ProductCatalog : window.ProductCatalog;
  if (catalog?.saveAll) {
    catalog.saveAll(list);
  } else {
    try {
      localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(list));
      window.dispatchEvent(new CustomEvent('catalogUpdated', { detail: { products: list } }));
    } catch {
      // ignore storage quota errors
    }
  }
  syncStorefrontToServer({ products: list });
}

/* ── Storefront Product Box Layout ───────────────────────── */
export const DEFAULT_LAYOUT = {
  showScrollBox: true,
  showNormalGrid: true,
  showPopularSection: true,
  scrollEyebrow: 'Featured Collection',
  scrollTitle: 'New Arrivals',
  normalEyebrow: 'Complete Catalog',
  normalTitle: 'All Products',
  popularEyebrow: 'Community Favorites · Top Rated',
  popularTitle: 'Most Popular Products',
  popularTitleKm: 'ទំនិញលក់ដាច់បំផុត',
  order: 'scroll_first',
};

export function getStorefrontLayout() {
  const layoutHelper = typeof StorefrontLayout !== 'undefined' ? StorefrontLayout : window.StorefrontLayout;
  if (layoutHelper?.get) {
    return layoutHelper.get();
  }
  try {
    const raw = localStorage.getItem(KEYS.LAYOUT);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return { ...DEFAULT_LAYOUT, ...parsed };
    }
  } catch {
    // fallback default
  }
  return { ...DEFAULT_LAYOUT };
}

export function saveStorefrontLayout(cfg) {
  const layoutHelper = typeof StorefrontLayout !== 'undefined' ? StorefrontLayout : window.StorefrontLayout;
  const merged = layoutHelper?.save
    ? layoutHelper.save(cfg)
    : (() => {
        const next = { ...DEFAULT_LAYOUT, ...(cfg || {}) };
        try {
          localStorage.setItem(KEYS.LAYOUT, JSON.stringify(next));
          window.dispatchEvent(new CustomEvent('storefrontLayoutUpdated', { detail: { layout: next } }));
        } catch {
          // ignore
        }
        return next;
      })();
  syncStorefrontToServer({ layout: merged });
  return merged;
}

export function resetStorefrontLayout() {
  return saveStorefrontLayout({ ...DEFAULT_LAYOUT });
}

export function isInScrollBox(product) {
  if (!product) return false;
  if (typeof product.inScrollBox === 'boolean') return product.inScrollBox;
  return Boolean(product.isNew || product.featured);
}

export function isInNormalGrid(product) {
  if (!product) return false;
  if (typeof product.inNormalGrid === 'boolean') return product.inNormalGrid;
  return true;
}

export function isInPopular(product) {
  if (!product) return false;
  if (typeof product.inPopular === 'boolean') return product.inPopular;
  return false;
}

/* ── Cart & Wishlist Storage ─────────────────────────────── */
export function getCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEYS.CART) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCart(items) {
  localStorage.setItem(KEYS.CART, JSON.stringify(items));
  window.dispatchEvent(new Event('fashionstore:cart'));
}

export function updateCartProductImage(product, selectedImage) {
  if (!selectedImage) {
    return getCart();
  }

  const productId = product.id ?? product.sku;
  let changed = false;
  const items = getCart().map((item) => {
    const matchesProduct = item.id === productId || (product.sku && item.sku === product.sku);
    if (!matchesProduct || (
      item.selected_image === selectedImage
      && item.image === selectedImage
      && item.product_image === selectedImage
    )) {
      return item;
    }

    changed = true;
    return {
      ...item,
      selected_image: selectedImage,
      image: selectedImage,
      product_image: selectedImage,
    };
  });

  if (changed) {
    saveCart(items);
  }

  return items;
}

export function addToCart(product, qty = 1, size = 'M', color = 'Default', selectedImage = '') {
  const items = getCart();
  const pid = product.id ?? product.sku;
  const idx = items.findIndex((i) => i.id === pid && i.size === size && i.color === color);
  if (idx > -1) {
    const image = selectedImage || items[idx].selected_image || items[idx].image || items[idx].product_image || product.image;
    items[idx] = {
      ...items[idx],
      qty: (items[idx].qty || 1) + qty,
      selected_image: image,
      image,
      product_image: image,
    };
  } else {
    const image = selectedImage || product.product_image || product.image;
    items.push({
      id: pid,
      sku: product.sku,
      name: product.name,
      brand: product.brand || 'Fashion Store KH',
      price: product.price,
      sale_price: product.sale_price,
      selected_image: image,
      image,
      product_image: image,
      category: product.category || normalizeProductCat(product),
      qty,
      size,
      color,
    });
  }
  saveCart(items);
  return items;
}

export function getWishlist() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEYS.WISHLIST) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWishlist(items) {
  localStorage.setItem(KEYS.WISHLIST, JSON.stringify(items));
  window.dispatchEvent(new Event('fashionstore:wishlist'));
}

export function toggleWishlistItem(product) {
  const pid = product.id ?? product.sku;
  const items = getWishlist();
  const exists = items.some((i) => i.id == pid || (i.sku && i.sku === product.sku));
  const next = exists
    ? items.filter((i) => !(i.id == pid || (i.sku && i.sku === product.sku)))
    : [...items, { id: pid, sku: product.sku, name: product.name, brand: product.brand, price: product.price, sale_price: product.sale_price, image: product.image, sizes: product.sizes, colors: product.colors }];
  saveWishlist(next);
  return !exists;
}

/* ── Cambodia Couriers ───────────────────────────────────── */
export const CAMBODIA_COURIERS = [
  { id: 'jt', name: 'J&T Express 🚚', prefix: 'JT' },
  { id: 'vet', name: 'Virak Buntham (VET) 🚌', prefix: 'VET' },
  { id: 'capitol', name: 'Capitol Express 📦', prefix: 'CAP' },
  { id: 'grab', name: 'Grab Express 🛵', prefix: 'GRB' },
  { id: 'internal', name: 'ហាងដឹកផ្ទាល់ (Store Courier) 🛵', prefix: 'FSH' },
];

/* ── Orders Storage ──────────────────────────────────────── */
export const DEFAULT_ORDERS = [];
export const ORDER_ITEM_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&q=80';

const CLEANED_ORDERS_MIGRATION_KEY = 'fs_cleaned_mock_orders_v2';

export function normalizeOrder(raw) {
  if (!raw || typeof raw !== 'object') return raw;

  const customerObj = raw.customer && typeof raw.customer === 'object' ? raw.customer : {};
  const customerStr = typeof raw.customer === 'string' ? raw.customer.trim() : '';
  const str = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');

  const name = str(customerObj.name) || str(raw.name) || customerStr;
  const phone = str(customerObj.phone) || str(raw.phone);
  const address = str(customerObj.address) || str(raw.address);
  const email = str(customerObj.email) || str(raw.user_email) || str(raw.email);
  const googleMapsUrl = str(customerObj.google_maps_url) || str(raw.google_maps_url) || null;

  const rawItems = Array.isArray(raw.products) && raw.products.length > 0
    ? raw.products
    : (Array.isArray(raw.items) ? raw.items : []);

  const products = rawItems
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const selectedImage = str(item.selected_image) || str(item.image) || str(item.product_image) || ORDER_ITEM_FALLBACK_IMAGE;

      return {
        name: str(item.name),
        size: str(item.size) || 'M',
        color: str(item.color) || str(item.color_name_en) || str(item.color_name_km),
        qty: Math.max(1, Number(item.qty || 1)),
        price: Number(item.price ?? item.sale_price ?? 0),
        selected_image: selectedImage,
        image: selectedImage,
        product_image: selectedImage,
      };
    });

  const payment = str(raw.payment) || 'Cash on Delivery (COD)';
  const paymentLower = payment.toLowerCase();
  const paymentMethod = str(raw.payment_method) || (paymentLower.includes('cash') || paymentLower.includes('cod') ? 'cod' : 'khqr');
  const status = str(raw.status) || 'pending';
  const paymentStatus = str(raw.payment_status) || str(raw.paymentStatus) || (status === 'delivered' || paymentMethod === 'khqr' ? 'paid' : 'unpaid');
  const trackingNumber = str(raw.tracking_number) || str(raw.trackingNumber) || null;
  const courier = str(raw.courier) || 'J&T Express 🚚';
  const total = Number(raw.total || 0);
  const subtotal = raw.subtotal !== undefined && raw.subtotal !== null ? Number(raw.subtotal) : total;
  const shipping = Number(raw.shipping || 0);
  const khrTotal = raw.khr_total !== undefined && raw.khr_total !== null
    ? Number(raw.khr_total)
    : (raw.khrTotal !== undefined && raw.khrTotal !== null ? Number(raw.khrTotal) : Math.round(total * 4100));

  return {
    ...raw,
    num: str(raw.num),
    date: str(raw.date),
    customer: {
      ...customerObj,
      name,
      email,
      phone,
      address,
      google_maps_url: googleMapsUrl,
      avatar: str(customerObj.avatar),
      coords: customerObj.coords || null,
      location_source: str(customerObj.location_source),
    },
    name,
    phone,
    address,
    google_maps_url: googleMapsUrl,
    user_email: email || null,
    products,
    items: products,
    subtotal,
    shipping,
    total,
    khr_total: khrTotal,
    payment,
    payment_method: paymentMethod,
    payment_status: paymentStatus,
    paymentStatus,
    status,
    courier,
    tracking_number: trackingNumber,
    trackingNumber,
  };
}

export function getOrders() {
  try {
    // One-time automatic cleanup of legacy mock orders from localStorage
    if (typeof localStorage !== 'undefined' && localStorage.getItem(CLEANED_ORDERS_MIGRATION_KEY) !== 'true') {
      localStorage.setItem(CLEANED_ORDERS_MIGRATION_KEY, 'true');
      localStorage.removeItem(KEYS.ORDERS);
      return [];
    }

    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEYS.ORDERS) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Filter out legacy dummy mock orders if any slip through
        const cleaned = parsed
          .filter(
            (o) => o && o.num !== 'ORD-20261018-0001' && o.num !== 'ORD-20261018-0002' && o.num !== 'ORD-20261102-8821' && o.num !== 'ORD-20261102-9412'
          )
          .map((o) => normalizeOrder(o));
        if (cleaned.length !== parsed.length) {
          localStorage.setItem(KEYS.ORDERS, JSON.stringify(cleaned));
        }
        return cleaned;
      }
    }
  } catch {
    // fallback
  }
  return [];
}

export function generateOrderNumber() {
  const sequenceNumbers = getOrders()
    .map((order) => {
      const match = /^ORD-(\d{4})$/.exec(order?.num || '');
      return match ? Number(match[1]) : 0;
    });
  const nextSequence = Math.max(0, ...sequenceNumbers) + 1;

  return `ORD-${String(nextSequence).padStart(4, '0')}`;
}

export function saveOrders(list) {
  try {
    const validList = Array.isArray(list) ? list.map((o) => normalizeOrder(o)) : [];
    localStorage.setItem(KEYS.ORDERS, JSON.stringify(validList));
    window.dispatchEvent(new Event('fashionstore:orders'));
    // Sync to server so all devices (admin on other computers) can see orders
    syncStorefrontToServer({ orders: validList });
  } catch {
    // ignore
  }
}

export function deleteOrder(orderNum) {
  const list = getOrders().filter((o) => o && o.num !== orderNum);
  saveOrders(list);
  return list;
}

export function clearOrders() {
  saveOrders([]);
}

/* ── Inventory Movements Storage (Stock In, Stock Out, Transfer, Return) ── */
export const DEFAULT_INVENTORY_MOVEMENTS = [
  {
    id: 'MOV-1732620100',
    type: 'stock_in',
    sku: 'CS-MSH-001',
    productName: 'Essential Linen Shirt',
    productImage: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=120&q=80',
    qty: 20,
    stockBefore: 16,
    stockAfter: 36,
    reference: 'PO-202611-081',
    location: 'Central Warehouse (Phnom Penh)',
    reason: 'New Season Restock (ការនាំចូលស្តុកថ្មី)',
    timestamp: '2026-11-26T08:30:00.000Z',
    dateStr: 'Nov 26, 2026 · 08:30 AM',
    user: 'AdminStore',
  },
  {
    id: 'MOV-1732615400',
    type: 'transfer',
    sku: 'CS-MPN-005',
    productName: 'Slim Chino Pants',
    productImage: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=120&q=80',
    qty: 10,
    stockBefore: 38,
    stockAfter: 28,
    reference: 'TR-202611-042',
    fromLocation: 'Central Warehouse',
    toLocation: 'BKK1 Flagship Store',
    location: 'Central Warehouse → BKK1 Flagship Store',
    reason: 'Store Display Restock (ផ្ទេរទៅសាខាបឹងកេងកង)',
    timestamp: '2026-11-25T15:20:00.000Z',
    dateStr: 'Nov 25, 2026 · 03:20 PM',
    user: 'AdminStore',
  },
  {
    id: 'MOV-1732608100',
    type: 'return',
    sku: 'CS-MBL-009',
    productName: 'Tailored Wool Blazer',
    productImage: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=120&q=80',
    qty: 1,
    stockBefore: 11,
    stockAfter: 12,
    reference: 'RET-202611-018',
    location: 'Customer Return → Store Shelf',
    reason: 'Size Exchange (ប្តូរទំហំ Size M មក L)',
    condition: 'Perfect / Like New (គុណភាពល្អឥតខ្ចោះ)',
    timestamp: '2026-11-25T10:15:00.000Z',
    dateStr: 'Nov 25, 2026 · 10:15 AM',
    user: 'AdminStore',
  },
  {
    id: 'MOV-1732599000',
    type: 'stock_out',
    sku: 'CS-MJK-003',
    productName: 'Classic Denim Jacket',
    productImage: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=120&q=80',
    qty: 2,
    stockBefore: 17,
    stockAfter: 15,
    reference: 'SO-202611-009',
    location: 'Store Front',
    reason: 'Mannequin Display Sample (តាំងបង្ហាញលើរូប)',
    timestamp: '2026-11-24T14:40:00.000Z',
    dateStr: 'Nov 24, 2026 · 02:40 PM',
    user: 'AdminStore',
  },
  {
    id: 'MOV-1732592000',
    type: 'damaged',
    sku: 'CS-MSH-001',
    productName: 'Essential Linen Shirt',
    productImage: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=120&q=80',
    qty: 1,
    stockBefore: 37,
    stockAfter: 36,
    reference: 'DMG-202611-003',
    location: 'Warehouse Inspection Zone',
    damageType: 'Torn Fabric / Seam Defect',
    disposalAction: 'Written-off & Discarded',
    reason: 'Damaged during unboxing inspection',
    timestamp: '2026-11-24T11:20:00.000Z',
    dateStr: 'Nov 24, 2026 · 11:20 AM',
    user: 'AdminStore',
  },
  {
    id: 'MOV-1732581000',
    type: 'count_stock',
    sku: 'CS-MPN-005',
    productName: 'Slim Chino Pants',
    productImage: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=120&q=80',
    qty: 2,
    stockBefore: 26,
    stockAfter: 28,
    variance: 2,
    physicalCount: 28,
    systemStock: 26,
    reference: 'AUD-202611-012',
    location: 'BKK1 Flagship Boutique',
    auditor: 'AdminStore',
    reason: 'Monthly Physical Stock Audit (Reconciled +2 units)',
    timestamp: '2026-11-23T16:00:00.000Z',
    dateStr: 'Nov 23, 2026 · 04:00 PM',
    user: 'AdminStore',
  },
];

export function getInventoryMovements() {
  try {
    const raw = localStorage.getItem(KEYS.INVENTORY_MOVEMENTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const hasDamagedOrAudit = parsed.some((m) => m.type === 'damaged' || m.type === 'count_stock');
        if (!hasDamagedOrAudit) {
          const missingDefaults = DEFAULT_INVENTORY_MOVEMENTS.filter(
            (def) => !parsed.some((p) => p.id === def.id)
          );
          return [...parsed, ...missingDefaults];
        }
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  return DEFAULT_INVENTORY_MOVEMENTS;
}

export function saveInventoryMovements(list, syncRemote = true) {
  try {
    const validList = Array.isArray(list) ? list : [];
    localStorage.setItem(KEYS.INVENTORY_MOVEMENTS, JSON.stringify(validList));
    window.dispatchEvent(new CustomEvent('fashionstore:inventoryMovements', { detail: { movements: validList } }));
    if (syncRemote) {
      syncStorefrontToServer({ inventory_movements: validList });
    }
  } catch {
    // ignore
  }
}

export function recordInventoryMovement(movement) {
  const current = getInventoryMovements();
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) +
    ' · ' +
    now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  // Calculate damaged stock before/after for this movement
  const sku = movement.sku;
  let damagedBefore = 0;
  current.filter(m => m.sku === sku).forEach(m => {
    if (m.type === 'return') {
      const isDmg = m.condition && (m.condition.toLowerCase().includes('damaged') || m.condition.toLowerCase().includes('ខូច'));
      if (isDmg) damagedBefore += (m.qty || 0);
    } else if (m.type === 'damaged') {
      damagedBefore += (m.qty || 0);
    }
  });
  damagedBefore = Math.max(0, damagedBefore);
  let damagedAfter = damagedBefore;
  if (movement.type === 'damaged') {
    damagedAfter = Math.max(0, damagedBefore + (movement.qty || 0));
  } else if (movement.type === 'return') {
    const isDmg = movement.condition && (movement.condition.toLowerCase().includes('damaged') || movement.condition.toLowerCase().includes('ខូច'));
    if (isDmg) damagedAfter = Math.max(0, damagedBefore + (movement.qty || 0));
  }

  const newRecord = {
    id: `MOV-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    timestamp: now.toISOString(),
    dateStr,
    damagedBefore,
    damagedAfter,
    ...movement,
  };
  const updated = [newRecord, ...current].slice(0, 500);
  saveInventoryMovements(updated);
  return updated;
}

export const CATEGORY_HEROES = {
  all: {
    eyebrow: 'New Collection 2026',
    titleLine1: 'Dress with',
    titleEmphasis: 'confidence',
    titleLine2: 'every day.',
    desc: "Discover Cambodia's finest curated fashion. From everyday essentials to statement pieces — all in one place.",
    img: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1600&q=85',
    imgPosition: 'center top',
    badgeNum: '500+',
    badgeLabel: 'New arrivals this season',
    btnText: 'Shop All Arrivals',
    pageTitle: 'Fashion Store — Fashion for Every Story',
    scrollTitle: 'New Arrivals',
    catalogTitle: 'All Products',
  },
  men: {
    eyebrow: "Men's Collection 2026",
    titleLine1: 'Sharp Tailoring &',
    titleEmphasis: 'Everyday Ease',
    titleLine2: '.',
    desc: 'Crafted for tropical comfort and confident refinement. Breathable linen shirts, vintage denim, chinos, and tailored blazers.',
    img: 'https://images.unsplash.com/photo-1534030347209-467a5b0ad3e6?w=1600&q=85',
    imgPosition: 'center 15%',
    badgeNum: '180+',
    badgeLabel: "Men's curated essentials",
    btnText: "Explore Men's",
    pageTitle: "Men's Fashion & Tailoring — Fashion Store",
    scrollTitle: "Men's Highlights",
    catalogTitle: "Men's Collection",
  },
  women: {
    eyebrow: "Women's Collection 2026",
    titleLine1: 'Effortless Silhouettes &',
    titleEmphasis: 'Summer Grace',
    titleLine2: '.',
    desc: 'Breezy wrap dresses, pure silk blouses, and bohemian tiered skirts designed for sunny strolls and elegant Phnom Penh evenings.',
    img: 'https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=1600&q=85',
    imgPosition: 'center top',
    badgeNum: '240+',
    badgeLabel: "Women's styles this season",
    btnText: "Shop Women's",
    pageTitle: "Women's Summer Styles & Dresses — Fashion Store",
    scrollTitle: "Women's Highlights",
    catalogTitle: "Women's Collection",
  },
  kids: {
    eyebrow: 'Kids Collection 2026',
    titleLine1: 'Playful Comfort &',
    titleEmphasis: 'Organic Cotton',
    titleLine2: '.',
    desc: 'Ultra-soft hypoallergenic sets, durable washed denim overalls, and breathable summer essentials for active boys and girls.',
    img: 'https://images.unsplash.com/photo-1519457431-44ccd64a579b?w=1600&q=85',
    imgPosition: 'center top',
    badgeNum: '95+',
    badgeLabel: 'Gentle kids apparel',
    btnText: 'Shop Kids',
    pageTitle: 'Kids Comfort & Organic Cotton — Fashion Store',
    scrollTitle: 'Kids Highlights',
    catalogTitle: 'Kids Collection',
  },
  shoes: {
    eyebrow: 'Footwear Collection 2026',
    titleLine1: 'Step Ahead with',
    titleEmphasis: 'Craft & Comfort',
    titleLine2: '.',
    desc: 'From minimalist street sneakers and cushioned performance runners to oiled leather Chelsea boots built to last.',
    img: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=1600&q=85',
    imgPosition: 'center center',
    badgeNum: '60+',
    badgeLabel: 'Pairs of premium footwear',
    btnText: 'Explore Footwear',
    pageTitle: 'Shoes & Footwear Collection — Fashion Store',
    scrollTitle: 'Footwear Highlights',
    catalogTitle: 'Footwear Collection',
  },
  accessories: {
    eyebrow: 'Accessories & Bags 2026',
    titleLine1: 'Finishing Touches That',
    titleEmphasis: 'Define Your Look',
    titleLine2: '.',
    desc: 'Saddle leather crossbodies, heavy organic canvas totes, woven sun hats, and handcrafted leather goods to complete your outfit.',
    img: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=1600&q=85',
    imgPosition: 'center center',
    badgeNum: '75+',
    badgeLabel: 'Curated accessories & bags',
    btnText: 'Shop Accessories',
    pageTitle: 'Accessories & Handcrafted Bags — Fashion Store',
    scrollTitle: 'Accessories & Bags',
    catalogTitle: 'Accessories & Bags',
  },
  sale: {
    eyebrow: 'Summer Sale 2026 🔥 Up to 40% OFF',
    titleLine1: 'Summer Deals &',
    titleEmphasis: 'Exclusive Markdowns',
    titleLine2: '.',
    desc: 'Limited-time special prices on signature dresses, shirts, jackets, shoes, and bags. Pay with Bakong KHQR for instant checkouts.',
    img: 'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=1600&q=85',
    imgPosition: 'center center',
    badgeNum: '40% OFF',
    badgeLabel: 'Selected seasonal styles',
    btnText: 'Grab Sale Items',
    pageTitle: 'Summer Sale 🔥 Up to 40% OFF — Fashion Store',
    scrollTitle: 'Top Markdowns 🔥',
    catalogTitle: 'Summer Sale & Markdowns 🔥',
  },
};

export const CATEGORY_HEROES_KM = {
  all: {
    ...CATEGORY_HEROES.all,
    eyebrow: 'រដូវកាលថ្មី ២០២៦',
    titleLine1: 'ស្លៀកពាក់ដោយ',
    titleEmphasis: 'ទំនុកចិត្តខ្ពស់',
    titleLine2: 'ជារៀងរាល់ថ្ងៃ។',
    desc: 'ស្វែងរកម៉ូដសម្លៀកបំពាក់ដ៏ប្រណីត និងទាន់សម័យបំផុតនៅកម្ពុជា។ ចាប់ពីសម្លៀកបំពាក់ប្រចាំថ្ងៃ រហូតដល់ឈុតកាលីបពិសេសៗ — ទាំងអស់នៅកន្លែងតែមួយ។',
    badgeLabel: 'ទំនិញមកដល់ថ្មីក្នុងរដូវកាលនេះ',
    btnText: 'ទិញទំនិញទាំងអស់',
    pageTitle: 'Fashion Store — ម៉ូដទាន់សម័យសម្រាប់មនុស្សគ្រប់រូប',
    scrollTitle: 'ទំនិញមកដល់ថ្មីៗ',
    catalogTitle: 'ផលិតផលទាំងអស់',
  },
  men: {
    ...CATEGORY_HEROES.men,
    eyebrow: 'ការប្រមូលម៉ូដបុរស ២០២៦',
    titleLine1: 'ភាពទាន់សម័យ និង',
    titleEmphasis: 'ផាសុកភាពបុរស',
    titleLine2: '។',
    desc: 'ផលិតឡើងសម្រាប់អាកាសធាតុក្ដៅបែបត្រូពិក និងភាពថ្លៃថ្នូរ។ អាវសាច់ក្រណាត់លីណិន ខោខូវប៊យ ខោជើងវែង និងអាវធំ Blazer។',
    badgeLabel: 'ម៉ូដសំខាន់ៗសម្រាប់សុភាពបុរស',
    btnText: 'ទិញម៉ូដបុរស',
    pageTitle: 'ម៉ូដសម្លៀកបំពាក់បុរស — Fashion Store',
    scrollTitle: 'ទំនិញបុរសពិសេស',
    catalogTitle: 'កាតាឡុកបុរស',
  },
  women: {
    ...CATEGORY_HEROES.women,
    eyebrow: 'ការប្រមូលម៉ូដនារី ២០២៦',
    titleLine1: 'សម្រស់ស្រស់សោភា និង',
    titleEmphasis: 'ភាពទន់ភ្លន់នារី',
    titleLine2: '។',
    desc: 'រ៉ូបវែងដ៏ស្រស់ស្អាត អាវសូត្រធម្មជាតិ និងសំពត់រលាស់ទាន់សម័យ ស័ក្តិសមសម្រាប់ដើរលេង និងកម្មវិធីពេលរាត្រីនៅភ្នំពេញ។',
    badgeLabel: 'ស្ទាយម៉ូដនារីប្រចាំរដូវកាល',
    btnText: 'ទិញម៉ូដនារី',
    pageTitle: 'ម៉ូដសម្លៀកបំពាក់នារី & រ៉ូប — Fashion Store',
    scrollTitle: 'ទំនិញនារីពិសេស',
    catalogTitle: 'កាតាឡុកនារី',
  },
  kids: {
    ...CATEGORY_HEROES.kids,
    eyebrow: 'ការប្រមូលសម្លៀកបំពាក់កុមារ ២០២៦',
    titleLine1: 'ផាសុកភាពរីករាយ និង',
    titleEmphasis: 'កប្បាសធម្មជាតិ',
    titleLine2: '។',
    desc: 'សាច់ក្រណាត់ទន់ល្មើយ មិនរោលស្បែក ខោខូវប៊យជាប់ធន់ និងអាវយឺតស្រាលស្រួលពាក់សម្រាប់កុមារារ និងកុមារី។',
    badgeLabel: 'សម្លៀកបំពាក់កុមារទន់ស្រួលពាក់',
    btnText: 'ទិញម៉ូដកុមារ',
    pageTitle: 'សម្លៀកបំពាក់កុមារផាសុកភាព — Fashion Store',
    scrollTitle: 'ទំនិញកុមារពិសេស',
    catalogTitle: 'កាតាឡុកកុមារ',
  },
  shoes: {
    ...CATEGORY_HEROES.shoes,
    eyebrow: 'ការប្រមូលស្បែកជើង ២០២៦',
    titleLine1: 'បោះជំហានប្រកបដោយ',
    titleEmphasis: 'គុណភាព & ផាសុកភាព',
    titleLine2: '។',
    desc: 'ស្បែកជើងស្នៀកឃ័រទាន់សម័យ ស្បែកជើងកីឡាស្រាលស្រួលរត់ និងស្បែកជើងប៊ូតស្បែកពិតជាប់ធន់យូរអង្វែង។',
    badgeLabel: 'ស្បែកជើងកម្រិតប្រណីត',
    btnText: 'ទិញស្បែកជើង',
    pageTitle: 'ការប្រមូលស្បែកជើងគ្រប់ប្រភេទ — Fashion Store',
    scrollTitle: 'ស្បែកជើងលេចធ្លោ',
    catalogTitle: 'កាតាឡុកស្បែកជើង',
  },
  accessories: {
    ...CATEGORY_HEROES.accessories,
    eyebrow: 'គ្រឿងតុបតែង & កាបូប ២០២៦',
    titleLine1: 'ភាពទាក់ទាញបន្ថែម',
    titleEmphasis: 'លើកសម្រស់អ្នក',
    titleLine2: '។',
    desc: 'កាបូបស្បែកស្ពាយចំហៀង កាបូបក្រណាត់កានវ៉ាស មួកការពារកម្ដៅថ្ងៃ និងខ្សែក្រវ៉ាត់ស្បែកពិតគុណភាពខ្ពស់។',
    badgeLabel: 'គ្រឿងតុបតែង & កាបូបជ្រើសរើសពិសេស',
    btnText: 'ទិញគ្រឿងតុបតែង',
    pageTitle: 'គ្រឿងតុបតែង & កាបូបដៃ — Fashion Store',
    scrollTitle: 'គ្រឿងតុបតែងពិសេស',
    catalogTitle: 'កាតាឡុកគ្រឿងតុបតែង',
  },
  sale: {
    ...CATEGORY_HEROES.sale,
    eyebrow: 'ប្រូម៉ូសិនរដូវក្ដៅ ២០២៦ 🔥 បញ្ចុះតម្លៃរហូតដល់ ៤០%',
    titleLine1: 'ឱកាសចំណេញច្រើន និង',
    titleEmphasis: 'តម្លៃបញ្ចុះពិសេស',
    titleLine2: '។',
    desc: 'តម្លៃពិសេសសម្រាប់រ៉ូប អាវ អាវរងា ស្បែកជើង និងកាបូប។ គាំទ្រការទូទាត់តាម Bakong KHQR និង COD ភ្លាមៗ។',
    badgeNum: 'ចុះ ៤០%',
    badgeLabel: 'ម៉ូដជ្រើសរើសពិសេសប្រចាំរដូវកាល',
    btnText: 'ទិញទំនិញបញ្ចុះតម្លៃ',
    pageTitle: 'ប្រូម៉ូសិនបញ្ចុះតម្លៃរហូតដល់ ៤០% — Fashion Store',
    scrollTitle: 'ទំនិញបញ្ចុះតម្លៃច្រើនជាងគេ 🔥',
    catalogTitle: 'កាតាឡុកបញ្ចុះតម្លៃ',
  },
};

export function getCategoryHero(cat = 'all', lang = 'km') {
  const normalized = (cat || 'all').toLowerCase();
  const pool = lang === 'en' ? CATEGORY_HEROES : CATEGORY_HEROES_KM;
  const base = pool[normalized] || pool.all;
  if (normalized === 'all') {
    const cms = getSiteCms();
    const h = cms?.hero || {};
    if (lang === 'en') {
      return {
        ...base,
        eyebrow: h.eyebrow || base.eyebrow,
        titleLine1: h.titleLine1 || base.titleLine1,
        titleEmphasis: h.titleEmphasis || base.titleEmphasis,
        titleLine2: h.titleLine2 || base.titleLine2,
        desc: h.desc || base.desc,
        btnText: h.btnText || base.btnText,
        img: h.image || base.img,
        imgPosition: h.imagePosition || base.imgPosition,
      };
    }
    return {
      ...base,
      eyebrow: h.eyebrowKm || base.eyebrow,
      titleLine1: h.titleLine1Km || base.titleLine1,
      titleEmphasis: h.titleEmphasisKm || base.titleEmphasis,
      titleLine2: h.titleLine2Km || base.titleLine2,
      desc: h.descKm || base.desc,
      btnText: h.btnTextKm || base.btnText,
      img: h.image || base.img,
      imgPosition: h.imagePosition || base.imgPosition,
    };
  }
  return base;
}

/* ── Full Dynamic Website CMS (Admin Controls Everything) ─────────────────── */
export const DEFAULT_SITE_CMS = {
  brandName: 'Fashion Store',
  tagline: 'Editorial Style · Phnom Penh',
  taglineKm: 'ម៉ូដទាន់សម័យ · រាជធានីភ្នំពេញ',
  exchangeRate: 4100,
  deliveryFee: 2.0,
  freeDeliveryThreshold: 50,
  showMarquee: true,
  marqueeSpeed: 'normal', // 'slow' | 'normal' | 'fast'
  marqueeItems: [
    {
      id: 'mq-1',
      icon: '✨',
      text: 'NEW SEASON COLLECTION 2026 · FASHION STORE CAMBODIA',
      textKm: 'ម៉ូដថ្មីប្រចាំរដូវកាល ២០២៦ · FASHION STORE CAMBODIA',
    },
    {
      id: 'mq-2',
      icon: '🚚',
      text: 'FREE EXPRESS DELIVERY IN PHNOM PENH ON ORDERS $50+',
      textKm: 'ដឹកជញ្ជូនឥតគិតថ្លៃទូទាំងរាជធានីភ្នំពេញ សម្រាប់ការទិញចាប់ពី $50 ឡើងទៅ',
    },
    {
      id: 'mq-3',
      icon: '🇰🇭',
      text: 'INSTANT BAKONG KHQR & CASH ON DELIVERY ACCEPTED',
      textKm: 'ទូទាត់រហ័សតាម Bakong KHQR ឬទូទាត់សាច់ប្រាក់ពេលទទួលទំនិញ',
    },
    {
      id: 'mq-4',
      icon: '📍',
      text: 'LIVE GOOGLE MAP DELIVERY PINPOINT ACROSS CAMBODIA',
      textKm: 'កំណត់ទីតាំងដឹកជញ្ជូនផ្ទាល់លើផែនទី Google ទូទាំងប្រទេសកម្ពុជា',
    },
  ],
  hero: {
    eyebrow: 'New Collection 2026',
    eyebrowKm: 'រដូវកាលថ្មី ២០២៦',
    titleLine1: 'Dress with',
    titleLine1Km: 'ស្លៀកពាក់ដោយ',
    titleEmphasis: 'confidence',
    titleEmphasisKm: 'ទំនុកចិត្តខ្ពស់',
    titleLine2: 'every day.',
    titleLine2Km: 'ជារៀងរាល់ថ្ងៃ។',
    desc: "Discover Cambodia's finest curated fashion. From everyday essentials to statement pieces — all in one place.",
    descKm: 'ស្វែងរកម៉ូដសម្លៀកបំពាក់ដ៏ប្រណីត និងទាន់សម័យបំផុតនៅកម្ពុជា។ ចាប់ពីសម្លៀកបំពាក់ប្រចាំថ្ងៃ រហូតដល់ឈុតកាលីបពិសេសៗ — ទាំងអស់នៅកន្លែងតែមួយ។',
    btnText: 'Shop All Arrivals',
    btnTextKm: 'ទិញទំនិញទាំងអស់',
    image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1600&q=85',
    imagePosition: 'center top',
  },
  sections: {
    showHero: true,
    showCategoryStrip: true,
    showPopularSection: true,
    showCraftSection: true,
    showReviewsSection: true,
    showContactSection: true,
    showFooter: true,
  },
  pages: [
    { key: 'all', label: 'All', labelKm: 'ទាំងអស់', icon: '✨', enabled: true },
    { key: 'men', label: "Men's", labelKm: 'បុរស', icon: '👔', enabled: true },
    { key: 'women', label: "Women's", labelKm: 'នារី', icon: '👗', enabled: true },
    { key: 'kids', label: 'Kids', labelKm: 'កុមារ', icon: '🧸', enabled: true },
    { key: 'shoes', label: 'Shoes', labelKm: 'ស្បែកជើង', icon: '👟', enabled: true },
    { key: 'accessories', label: 'Accessories', labelKm: 'គ្រឿងតុបតែង', icon: '👜', enabled: true },
    { key: 'sale', label: 'Sale 🔥', labelKm: 'បញ្ចុះតម្លៃ 🔥', icon: '🔥', enabled: true },
  ],
  craft: {
    eyebrow: 'CRAFTED WITH PASSION',
    eyebrowKm: 'ច្នៃប្រឌិតដោយក្ដីស្រឡាញ់',
    title: 'The Art of Fashion',
    titleKm: 'សិល្បៈនៃការច្នៃម៉ូដសម្លៀកបំពាក់',
    desc: 'Where tradition meets innovation. Our master craftsmen blend centuries-old techniques with cutting-edge design to create pieces that transcend time and trends.',
    descKm: 'ចំណុចប្រសព្វរវាងប្រពៃណី និងភាពច្នៃប្រឌិតសម័យទំនើប។ ជាងកាត់ដេរជំនាញរបស់យើងរួមបញ្ចូលគ្នានូវបច្ចេកទេសបុរាណ និងការរចនាបែបទំនើបដើម្បីបង្កើតស្នាដៃដ៏ល្អឥតខ្ចោះ។',
    img1: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=85',
    img1Alt: 'Flagship Boutique Showroom',
    img2: 'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=600&q=85',
    img2Alt: 'Curated Collection Rack',
    img3: 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600&q=85',
    img3Alt: 'Garments on Wooden Hangers',
  },
  contact: {
    address: '123 Preah Norodom Blvd, Phnom Penh 12302',
    district: 'BKK1 Fashion District',
    districtKm: 'តំបន់ម៉ូដ BKK1 ភ្នំពេញ',
    phone1: '+855 02 123 4567',
    phone2: '+855 02 123 4568',
    hours: 'Mon-Fri, 9AM-6PM ICT',
    hoursKm: 'ច័ន្ទ-សុក្រ ៩ព្រឹក-៦ល្ងាច',
    emailGeneral: 'hello@fashionstore.kh',
    emailSupport: 'support@fashionstore.kh',
    emailPress: 'press@fashionstore.kh',
  },
  footer: {
    desc: 'Curated wardrobe staples, seasonal capsules, footwear, and accessories crafted for everyday confidence with instant Bakong KHQR and Cash on Delivery checkout.',
    descKm: 'បណ្តុំសម្លៀកបំពាក់ទាន់សម័យ ស្បែកជើង និងគ្រឿងតុបតែងប្រណីត សម្រាប់ភាពជឿជាក់ប្រចាំថ្ងៃ ជាមួយការទូទាត់តាម Bakong KHQR និង COD។',
    copyright: '© 2026 Fashion Store. All rights reserved.',
  },
};

export function getSiteCms() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEYS.CMS) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_SITE_CMS,
          ...parsed,
          hero: { ...DEFAULT_SITE_CMS.hero, ...(parsed.hero || {}) },
          sections: { ...DEFAULT_SITE_CMS.sections, ...(parsed.sections || {}) },
          craft: { ...DEFAULT_SITE_CMS.craft, ...(parsed.craft || {}) },
          contact: { ...DEFAULT_SITE_CMS.contact, ...(parsed.contact || {}) },
          footer: { ...DEFAULT_SITE_CMS.footer, ...(parsed.footer || {}) },
          marqueeItems: Array.isArray(parsed.marqueeItems) ? parsed.marqueeItems : DEFAULT_SITE_CMS.marqueeItems,
          pages: Array.isArray(parsed.pages) && parsed.pages.length ? parsed.pages : DEFAULT_SITE_CMS.pages,
        };
      }
    }
  } catch {
    // fallback default
  }
  return DEFAULT_SITE_CMS;
}

export function saveSiteCms(nextCms, syncRemote = true) {
  const merged = {
    ...DEFAULT_SITE_CMS,
    ...(nextCms || {}),
    hero: { ...DEFAULT_SITE_CMS.hero, ...(nextCms?.hero || {}) },
    sections: { ...DEFAULT_SITE_CMS.sections, ...(nextCms?.sections || {}) },
    craft: { ...DEFAULT_SITE_CMS.craft, ...(nextCms?.craft || {}) },
    contact: { ...DEFAULT_SITE_CMS.contact, ...(nextCms?.contact || {}) },
    footer: { ...DEFAULT_SITE_CMS.footer, ...(nextCms?.footer || {}) },
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEYS.CMS, JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent('fashionstore:cmsUpdated', { detail: { cms: merged } }));
    }
    if (syncRemote) {
      syncStorefrontToServer({ cms: merged });
    }
  } catch {
    // ignore
  }
  return merged;
}

export function resetSiteCms() {
  return saveSiteCms({ ...DEFAULT_SITE_CMS }, true);
}

/* ── Cross-Device Server Sync Helpers ─────────────────────────────────────── */
export async function syncStorefrontToServer(payload) {
  try {
    const token = getToken();
    const user = getUser();
    if (!token || !isAdminUser(user) || token.startsWith('admin_token_') || token.startsWith('demo_token_')) {
      return { ok: false, skipped: true };
    }
    return await api.request('PUT', '/admin/storefront/sync', payload, true);
  } catch {
    return { ok: false };
  }
}

export async function fetchStorefrontBootstrap() {
  try {
    const res = await api.get('/storefront/bootstrap');
    if (!res.ok || !res.data) return null;
    const { products, categories, layout, cms } = res.data;
    if (typeof localStorage !== 'undefined') {
      if (Array.isArray(products) && products.length > 0) {
        const catalog = typeof ProductCatalog !== 'undefined' ? ProductCatalog : window.ProductCatalog;
        if (catalog?.saveAll) {
          catalog.saveAll(products);
        } else {
          localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(products));
          window.dispatchEvent(new CustomEvent('catalogUpdated', { detail: { products } }));
        }
      }
      if (Array.isArray(categories) && categories.length > 0) {
        localStorage.setItem(KEYS.CATEGORIES, JSON.stringify(categories));
        window.dispatchEvent(new CustomEvent('fashionstore:categoriesUpdated', { detail: { categories } }));
      }
      if (layout && typeof layout === 'object') {
        const mergedLayout = { ...DEFAULT_LAYOUT, ...layout };
        localStorage.setItem(KEYS.LAYOUT, JSON.stringify(mergedLayout));
        window.dispatchEvent(new CustomEvent('storefrontLayoutUpdated', { detail: { layout: mergedLayout } }));
      }
      if (cms && typeof cms === 'object') {
        const mergedCms = saveSiteCms(cms, false);
        window.dispatchEvent(new CustomEvent('fashionstore:cmsUpdated', { detail: { cms: mergedCms } }));
      }
    }
    return res.data;
  } catch {
    return null;
  }
}
