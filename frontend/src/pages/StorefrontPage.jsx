import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ProductCard from '../components/ProductCard';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BagIcon,
  CambodiaFlagIcon,
  ClockIcon,
  CloseIcon,
  CreditCardIcon,
  HeartIcon,
  MailIcon,
  MapPinIcon,
  MenuIcon,
  MoonIcon,
  PhoneIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersIcon,
  StarIcon,
  SunIcon,
  TruckIcon,
  UkFlagIcon,
  UserIcon,
} from '../components/Icons';
import {
  CartDrawer,
  CheckoutModal,
  OrdersModal,
  QuickViewModal,
  SearchModal,
  WishlistDrawer,
} from '../components/StorefrontModals';
import {
  CATEGORY_HEROES,
  api,
  clearAuth,
  fetchStorefrontBootstrap,
  getCart,
  getCategories,
  getCategoryHero,
  getLang,
  getOrders,
  getProducts,
  getSiteCms,
  getStorefrontLayout,
  getUser,
  getWishlist,
  isAdminUser,
  isInNormalGrid,
  isInPopular,
  isInScrollBox,
  KEYS,
  normalizeProductCat,
  notify,
  resolveAvatarUrl,
  saveLang,
  toggleWishlistItem,
} from '../lib/store';
import { STOREFRONT_T } from '../lib/storefrontTranslations';
import { getProductCoverImage } from '../lib/productImages';

const NAV_CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'men', label: "Men's" },
  { key: 'women', label: "Women's" },
  { key: 'kids', label: 'Kids' },
  { key: 'shoes', label: 'Shoes' },
  { key: 'accessories', label: 'Accessories' },
  { key: 'sale', label: 'Sale 🔥' },
];

const LOOKBOOK_REFERENCES = [
  {
    id: 'ref-linen',
    tag: 'Look 01 · Tropical Smart Casual',
    title: 'The Phnom Penh Linen Edit',
    note: 'Breathable 100% natural European linen paired with tailored tapered chinos, perfected for humid city mornings, gallery openings, and tropical elegance.',
    category: 'men',
    sku: 'CS-MSH-001',
    img: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=900&q=85',
  },
  {
    id: 'ref-women',
    tag: 'Look 02 · Evening & Resort Capsule',
    title: 'Summer Silk & Twilight Wrap Edit',
    note: 'Fluid silk-satin silhouettes in sun-warmed earth tones and botanical prints, crafted for twilight rooftop dinners and effortless weekend coastal retreats.',
    category: 'women',
    sku: null,
    img: 'https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=900&q=85',
  },
];

const CUSTOMER_REFERENCES = [
  {
    id: 'rev-1',
    author: 'Dara Sok',
    location: 'BKK1, Phnom Penh',
    item: 'White Sneakers',
    quote: 'Ordered via Bakong KHQR at 10 AM and received my sneakers the same afternoon. Quality and box presentation feel truly boutique.',
  },
  {
    id: 'rev-2',
    author: 'Sreymom Chann',
    location: 'Toul Kork, Phnom Penh',
    item: 'Essential Linen Shirt',
    quote: 'The linen fabric stays cool even in hot weather and fits cleanly right out of the package. Already added two more colors.',
  },
  {
    id: 'rev-3',
    author: 'Vannak Rith',
    location: 'Siem Reap',
    item: 'Leather Crossbody Bag',
    quote: 'Stitching and brass hardware are super sturdy. Fast response from support and easy Cash on Delivery option.',
  },
];

export default function StorefrontPage({ initialCategory = 'all', theme, onToggleTheme, onNavigate }) {
  const [lang, setLang] = useState(() => getLang());
  const t = STOREFRONT_T[lang] || STOREFRONT_T.km;

  useEffect(() => {
    const handleSyncLang = (e) => {
      setLang(e.detail || getLang());
    };
    window.addEventListener('fashionstore:lang', handleSyncLang);
    return () => window.removeEventListener('fashionstore:lang', handleSyncLang);
  }, []);

  const handleLangChange = (newLang) => {
    setLang(newLang);
    saveLang(newLang);
  };

  const navCategories = useMemo(
    () => [
      { key: 'all', label: t.nav.categories.all },
      { key: 'men', label: t.nav.categories.men },
      { key: 'women', label: t.nav.categories.women },
      { key: 'kids', label: t.nav.categories.kids },
      { key: 'shoes', label: t.nav.categories.shoes },
      { key: 'accessories', label: t.nav.categories.accessories },
      { key: 'sale', label: t.nav.categories.sale },
    ],
    [t]
  );

  const sortOptions = useMemo(
    () => [
      { value: 'popular', label: lang === 'km' ? 'ពេញនិយម' : 'Popular' },
      { value: 'newest', label: lang === 'km' ? 'មកដល់ថ្មីៗ' : 'Newest First' },
      { value: 'price_asc', label: lang === 'km' ? 'តម្លៃ៖ ទាបទៅខ្ពស់' : 'Price: Low to High' },
      { value: 'price_desc', label: lang === 'km' ? 'តម្លៃ៖ ខ្ពស់ទៅទាប' : 'Price: High to Low' },
    ],
    [lang]
  );

  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [filterChip, setFilterChip] = useState('all');
  const [sortBy, setSortBy] = useState('popular');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [sortMenuPosition, setSortMenuPosition] = useState(null);

  const [products, setProducts] = useState(() => getProducts());
  const [layout, setLayout] = useState(() => getStorefrontLayout());
  const [footerCms, setFooterCms] = useState(() => getSiteCms()?.footer || {});
  const [craftCms, setCraftCms] = useState(() => getSiteCms()?.craft || {});
  const [contactCms, setContactCms] = useState(() => getSiteCms()?.contact || {});
  const [cart, setCart] = useState(() => getCart());
  const [wishlist, setWishlist] = useState(() => getWishlist());
  const [orders, setOrders] = useState(() => getOrders());
  const [user, setUser] = useState(() => getUser());

  // Category Dropdown & Navigation State
  const [allCategories, setAllCategories] = useState(() => getCategories());
  const [hoveredNavKey, setHoveredNavKey] = useState(null);
  const [selectedSubCategory, setSelectedSubCategory] = useState(null);
  const [mobileExpandedPages, setMobileExpandedPages] = useState({});

  const categoriesByPage = useMemo(() => {
    const map = {
      men: [],
      women: [],
      kids: [],
      shoes: [],
      accessories: [],
      sale: [],
    };
    allCategories.forEach((cat) => {
      const pKey = cat.pageKey || (
        cat.page === "Men's" ? 'men'
        : cat.page === "Women's" ? 'women'
        : cat.page === 'Kids' ? 'kids'
        : cat.page === 'Shoes' ? 'shoes'
        : cat.page === 'Accessories' ? 'accessories'
        : 'sale'
      );
      if (map[pKey]) {
        map[pKey].push(cat);
      }
    });
    return map;
  }, [allCategories]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileCategoryMenuOpen, setMobileCategoryMenuOpen] = useState(false);
  const [contactForm, setContactForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    subject: '',
    message: '',
  });
  const [contactSending, setContactSending] = useState(false);

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (!contactForm.email.trim() || !contactForm.message.trim()) {
      notify(lang === 'km' ? 'សូមបញ្ចូលអ៊ីមែល និងសាររបស់អ្នក។' : 'Please enter your email and message.', 'error');
      return;
    }
    setContactSending(true);
    try {
      const res = await api.post('/contact', {
        first_name: contactForm.firstName.trim(),
        last_name: contactForm.lastName.trim(),
        email: contactForm.email.trim(),
        subject: contactForm.subject.trim(),
        message: contactForm.message.trim(),
      }, false);
      setContactSending(false);
      if (res && res.ok) {
        setContactForm({ firstName: '', lastName: '', email: '', subject: '', message: '' });
        notify(
          lang === 'km'
            ? 'សូមអរគុណ! សាររបស់អ្នកត្រូវបានផ្ញើទៅកាន់អ៊ីមែលរួចរាល់ហើយ!'
            : 'Thank you! Your message has been sent successfully!',
          'success'
        );
      } else {
        const errMsg = res?.data?.errors
          ? Object.values(res.data.errors).flat()[0]
          : res?.data?.message;
        notify(errMsg || (lang === 'km' ? 'មិនអាចផ្ញើសារបានទេ! សូមព្យាយាមម្ដងទៀត។' : 'Could not send message. Please try again.'), 'error');
      }
    } catch {
      setContactSending(false);
      notify(lang === 'km' ? 'មានបញ្ហា! សូមព្យាយាមម្ដងទៀត។' : 'Something went wrong. Please try again.', 'error');
    }
  };

  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const [hasHorizontalOverflow, setHasHorizontalOverflow] = useState(false);

  const carouselRef = useRef(null);
  const carouselPausedRef = useRef(false);
  const carouselDirRef = useRef(1);
  const carouselPauseTimerRef = useRef(null);
  const sortDropdownRef = useRef(null);
  const userMenuRef = useRef(null);
  const mobileUserMenuRef = useRef(null);
  const shopSectionRef = useRef(null);
  const normalSectionRef = useRef(null);

  useEffect(() => {
    setActiveCategory(initialCategory);
  }, [initialCategory]);

  // Sync live updates across Admin <-> Storefront tabs & events
  useEffect(() => {
    const syncAll = () => {
      setProducts(getProducts());
      setLayout(getStorefrontLayout());
      setCart(getCart());
      setWishlist(getWishlist());
      setOrders(getOrders());
      setUser(getUser());
      setAllCategories(getCategories());
      setFooterCms(getSiteCms()?.footer || {});
      setCraftCms(getSiteCms()?.craft || {});
      setContactCms(getSiteCms()?.contact || {});
    };

    const onStorage = (e) => {
      if (!e.key || [KEYS.PRODUCTS, KEYS.CATALOG_VERSION, KEYS.LAYOUT, KEYS.CART, KEYS.WISHLIST, KEYS.ORDERS, KEYS.USER, KEYS.TOKEN, KEYS.CATEGORIES].includes(e.key)) {
        syncAll();
      }
    };

    window.addEventListener('catalogUpdated', syncAll);
    window.addEventListener('storefrontLayoutUpdated', syncAll);
    window.addEventListener('fashionstore:categoriesUpdated', syncAll);
    window.addEventListener('fashionstore:cmsUpdated', syncAll);
    window.addEventListener('fashionstore:cart', () => setCart(getCart()));
    window.addEventListener('fashionstore:wishlist', () => setWishlist(getWishlist()));
    window.addEventListener('fashionstore:orders', () => setOrders(getOrders()));
    window.addEventListener('fashionstore:auth', () => setUser(getUser()));
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', syncAll);

    // ── Bootstrap from server on first load so all devices see latest products/prices ──
    fetchStorefrontBootstrap().then((data) => {
      if (data) syncAll();
    });

    return () => {
      window.removeEventListener('catalogUpdated', syncAll);
      window.removeEventListener('storefrontLayoutUpdated', syncAll);
      window.removeEventListener('fashionstore:categoriesUpdated', syncAll);
      window.removeEventListener('fashionstore:cmsUpdated', syncAll);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', syncAll);
    };
  }, []);

  useEffect(() => {
    if (!sortMenuOpen) {
      setSortMenuPosition(null);
      return undefined;
    }

    const updatePosition = () => {
      const trigger = sortDropdownRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const width = Math.min(240, window.innerWidth - 24);
      const menuHeight = 260;
      const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
      const opensBelow = rect.bottom + 8 + menuHeight <= window.innerHeight - 12;
      const top = opensBelow
        ? rect.bottom + 8
        : Math.max(12, rect.top - menuHeight - 8);

      setSortMenuPosition({ top, left, width });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [sortMenuOpen]);

  // Close sort dropdown on outside click / Escape
  useEffect(() => {
    const onDocClick = (e) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target)) {
        setSortMenuOpen(false);
      }
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(e.target) &&
        (!mobileUserMenuRef.current || !mobileUserMenuRef.current.contains(e.target))
      ) {
        setUserMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSortMenuOpen(false);
        setUserMenuOpen(false);
        setSearchOpen(false);
        setQuickViewProduct(null);
        setCartOpen(false);
        setWishlistOpen(false);
        setCheckoutOpen(false);
        setOrdersOpen(false);
      }
      if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const hero = useMemo(() => getCategoryHero(activeCategory, lang), [activeCategory, lang]);

  useEffect(() => {
    document.title = hero.pageTitle || 'Fashion Store';
  }, [hero.pageTitle]);

  const baseCategoryProducts = useMemo(() => {
    const visible = products.filter((p) => !p.status || p.status === 'active' || p.status === 'out_of_stock');
    let list = visible;
    if (activeCategory === 'sale') {
      list = visible.filter((p) => p.sale_price && p.sale_price < p.price);
    } else if (activeCategory !== 'all') {
      list = visible.filter((p) => normalizeProductCat(p) === activeCategory);
    }

    if (selectedSubCategory) {
      const q = selectedSubCategory.toLowerCase();
      list = list.filter((p) => {
        const pName = (p.name || '').toLowerCase();
        const pDesc = (p.description || p.desc || '').toLowerCase();
        const pCat = (p.cat || '').toLowerCase();
        if (pCat.includes(q) || q.includes(pCat)) return true;
        if (pName.includes(q)) return true;
        const keywords = q.split(/[\s,&/]+/).filter((k) => k.length > 2);
        return keywords.some((k) => pName.includes(k) || pDesc.includes(k));
      });
    }

    return list;
  }, [products, activeCategory, selectedSubCategory]);

  const scrollBoxProducts = useMemo(() => {
    const hasExplicitScrollFlags = products.some((p) => typeof p.inScrollBox === 'boolean');
    const highlighted = baseCategoryProducts.filter((p) => isInScrollBox(p));
    return hasExplicitScrollFlags || highlighted.length >= 4 ? highlighted : baseCategoryProducts;
  }, [products, baseCategoryProducts]);

  const normalGridProducts = useMemo(() => {
    let list = baseCategoryProducts.filter((p) => isInNormalGrid(p));
    if (filterChip === 'sale') list = list.filter((p) => p.sale_price && p.sale_price < p.price);
    if (filterChip === 'new') list = list.filter((p) => p.isNew);
    if (filterChip === 'featured') list = list.filter((p) => p.featured);

    if (sortBy === 'popular') {
      list.sort((a, b) => (b.sales || 0) - (a.sales || 0) || (b.rating || 0) - (a.rating || 0));
    }
    if (sortBy === 'price_asc') list.sort((a, b) => (a.sale_price || a.price) - (b.sale_price || b.price));
    if (sortBy === 'price_desc') list.sort((a, b) => (b.sale_price || b.price) - (a.sale_price || a.price));
    if (sortBy === 'newest') list.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
    return list;
  }, [baseCategoryProducts, filterChip, sortBy]);

  const popularProducts = useMemo(() => {
    const pool = baseCategoryProducts.length ? baseCategoryProducts : products;
    const hasExplicitPopularFlags = pool.some((p) => typeof p.inPopular === 'boolean');
    const selected = hasExplicitPopularFlags ? pool.filter((p) => isInPopular(p)) : pool;

    return [...selected]
      .sort((a, b) => (b.sales || 0) - (a.sales || 0) || (b.rating || 0) - (a.rating || 0))
      .slice(0, 4);
  }, [baseCategoryProducts, products]);

  const updateCarouselControls = () => {
    const el = carouselRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setHasHorizontalOverflow(maxScroll > 2);
    setCanScrollPrev(el.scrollLeft > 2);
    setCanScrollNext(el.scrollLeft < maxScroll - 2);
  };

  const pauseCarouselTemporarily = (ms = 2600) => {
    carouselPausedRef.current = true;
    const el = carouselRef.current;
    if (el) el.classList.remove('is-auto-scrolling');
    if (carouselPauseTimerRef.current) clearTimeout(carouselPauseTimerRef.current);
    carouselPauseTimerRef.current = setTimeout(() => {
      carouselPausedRef.current = false;
    }, ms);
  };

  useEffect(() => {
    updateCarouselControls();
    window.addEventListener('resize', updateCarouselControls);
    return () => window.removeEventListener('resize', updateCarouselControls);
  }, [scrollBoxProducts, layout.showScrollBox]);

  // Smooth continuous auto-scroll for the Product Card Carousel (#productsGrid)
  useEffect(() => {
    const el = carouselRef.current;
    if (!el || !layout.showScrollBox || scrollBoxProducts.length < 2) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return undefined;
    }

    let rafId = null;
    let lastTime = performance.now();
    let edgeHoldUntil = 0;
    let subPixel = 0;

    const tick = (now) => {
      const dt = Math.min(now - lastTime, 50);
      lastTime = now;

      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll > 4 && !carouselPausedRef.current && !document.hidden && now >= edgeHoldUntil) {
        if (!el.classList.contains('is-auto-scrolling')) {
          el.classList.add('is-auto-scrolling');
        }
        subPixel += (dt / 1000) * 38 * carouselDirRef.current;
        if (Math.abs(subPixel) >= 1) {
          const step = Math.trunc(subPixel);
          subPixel -= step;
          el.scrollLeft += step;
          updateCarouselControls();
        }
        if (carouselDirRef.current > 0 && el.scrollLeft >= maxScroll - 2) {
          carouselDirRef.current = -1;
          edgeHoldUntil = now + 1100;
          subPixel = 0;
        } else if (carouselDirRef.current < 0 && el.scrollLeft <= 2) {
          carouselDirRef.current = 1;
          edgeHoldUntil = now + 1100;
          subPixel = 0;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      el.classList.remove('is-auto-scrolling');
      if (carouselPauseTimerRef.current) clearTimeout(carouselPauseTimerRef.current);
    };
  }, [scrollBoxProducts, layout.showScrollBox]);

  // Smooth scroll-reveal animation across all website text & product card boxes
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const selector = [
      '.hero-eyebrow',
      '.hero-title',
      '.hero-desc',
      '.hero-actions',
      '.section-header',
      '.filter-bar',
      '#catalogGrid .product-card',
      '.popular-card',
      '.craft-content',
      '.craft-feature-card',
      '.craft-visual',
      '.customer-ref-card',
      '.contact-touch-header',
      '.contact-touch-form-card',
      '.contact-touch-info-card',
      '.footer-grid > div',
    ].join(', ');

    const nodes = Array.from(document.querySelectorAll(selector));
    if (!nodes.length) return undefined;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((node) => node.classList.add('is-revealed'));
      return undefined;
    }

    const revealNode = (node) => {
      node.classList.add('is-revealed');
      if (node.style.transitionDelay) {
        setTimeout(() => {
          node.style.transitionDelay = '';
        }, 750);
      }
    };

    const vh = window.innerHeight || 800;
    nodes.forEach((node, idx) => {
      if (!node.hasAttribute('data-scroll-reveal')) {
        node.setAttribute('data-scroll-reveal', node.classList.contains('product-card') || node.classList.contains('popular-card') ? 'zoom' : 'up');
      }
      const rect = node.getBoundingClientRect();
      if (rect.top < vh * 0.96) {
        revealNode(node);
      } else if (node.classList.contains('product-card') || node.classList.contains('popular-card') || node.classList.contains('craft-feature-card') || node.classList.contains('customer-ref-card')) {
        node.style.transitionDelay = `${(idx % 4) * 55}ms`;
      }
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealNode(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.04, rootMargin: '0px 0px -18px 0px' }
    );

    nodes.forEach((node) => {
      if (!node.classList.contains('is-revealed')) {
        observer.observe(node);
      }
    });

    // Safety fallback so newly filtered/rendered cards never remain hidden
    const fallbackTimer = setTimeout(() => {
      nodes.forEach((node) => {
        const rect = node.getBoundingClientRect();
        if (rect.top < (window.innerHeight || 800) * 1.15) {
          revealNode(node);
        }
      });
    }, 900);

    return () => {
      observer.disconnect();
      clearTimeout(fallbackTimer);
    };
  }, [activeCategory, selectedSubCategory, filterChip, sortBy, products, layout, lang]);

  const scrollCarouselByCard = (dir) => {
    const el = carouselRef.current;
    const card = el?.querySelector('.product-card');
    if (!el || !card) return;
    pauseCarouselTemporarily(3200);
    carouselDirRef.current = dir >= 0 ? 1 : -1;
    const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 22;
    el.scrollBy({ left: dir * (card.getBoundingClientRect().width + gap), behavior: 'smooth' });
  };

  const handleSelectCategory = (cat) => {
    setActiveCategory(cat);
    setSelectedSubCategory(null);
    setFilterChip('all');
    onNavigate(cat === 'all' ? '/' : `/${cat}`);
    setTimeout(() => {
      const target = layout.showScrollBox ? shopSectionRef.current : normalSectionRef.current;
      target?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleToggleWishlist = (p) => {
    const added = toggleWishlistItem(p);
    notify(added ? `Saved "${p.name}" to wishlist ❤️` : `Removed "${p.name}" from wishlist`, added ? 'success' : 'default');
  };

  const isProductWishlisted = (p) => {
    const pid = p.id ?? p.sku;
    return wishlist.some((w) => w.id == pid || (w.sku && w.sku === p.sku));
  };

  const cartCount = cart.reduce((s, i) => s + (i.qty || 1), 0);
  const activeSortLabel = sortOptions.find((s) => s.value === sortBy)?.label || (lang === 'km' ? 'ពេញនិយម' : 'Popular');
  const adminLoggedIn = isAdminUser(user);
  const backupAdminAvatar = typeof localStorage !== 'undefined' ? localStorage.getItem('fs_admin_avatar_backup') : '';
  const userAvatarSrc = user
    ? (adminLoggedIn
        ? (resolveAvatarUrl(user.avatar || user.avatar_url || backupAdminAvatar, true) || '/avatars/admin_avatar.jpg')
        : (resolveAvatarUrl(user.avatar || user.avatar_url, false) || ''))
    : '';

  const scrollTitle = activeCategory === 'all' ? (lang === 'km' ? 'ទំនិញមកដល់ថ្មីៗ' : (layout.scrollTitle || 'New Arrivals')) : hero.scrollTitle;
  const normalTitle = activeCategory === 'all' ? (lang === 'km' ? 'ផលិតផលទាំងអស់' : (layout.normalTitle || 'All Products')) : hero.catalogTitle;

  const scrollSectionNode = layout.showScrollBox ? (
    <section key="scroll-box" className="section" id="shop" ref={shopSectionRef} style={{ paddingBottom: 32 }}>
      <div className="container-lg">
        <div className="section-header product-section-header" style={{ textAlign: 'left' }}>
          <div>
            <div
              className="eyebrow"
              style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 8 }}
            >
              {layout.scrollEyebrow || (lang === 'km' ? 'បណ្តុំទំនិញពិសេស' : 'Featured Collection')}
            </div>
            <h2>{scrollTitle}</h2>
          </div>
          <div className="product-section-actions">
            {hasHorizontalOverflow && (
              <div className="product-carousel-controls">
                <span className="product-carousel-hint">
                  <span className="carousel-hint-pulse" aria-hidden="true" />
                  {lang === 'km' ? 'កំពុងរំកិលស្វ័យប្រវត្តិ · អូសមើលបន្ថែម' : 'Auto-scrolling · Swipe to explore'}
                </span>
                <div className="product-carousel-arrows-capsule">
                  <button
                    type="button"
                    className="product-carousel-arrow"
                    onClick={() => scrollCarouselByCard(-1)}
                    disabled={!canScrollPrev}
                    aria-label="Scroll to previous products"
                  >
                    <ArrowLeftIcon size={15} />
                  </button>
                  <button
                    type="button"
                    className="product-carousel-arrow"
                    onClick={() => scrollCarouselByCard(1)}
                    disabled={!canScrollNext}
                    aria-label="Scroll to more products"
                  >
                    <ArrowRightIcon size={15} />
                  </button>
                </div>
              </div>
            )}
            {layout.showNormalGrid && (
              <button
                type="button"
                className="btn-luxury-view-all"
                onClick={() => normalSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
              >
                <span>{lang === 'km' ? 'មើលទំនិញទាំងអស់' : 'View All Products'}</span>
                <span className="btn-luxury-view-all-arrow">→</span>
              </button>
            )}
          </div>
        </div>

        <div
          className="products-grid"
          id="productsGrid"
          ref={carouselRef}
          onScroll={updateCarouselControls}
          onMouseEnter={() => {
            carouselPausedRef.current = true;
            carouselRef.current?.classList.remove('is-auto-scrolling');
          }}
          onMouseLeave={() => pauseCarouselTemporarily(1000)}
          onTouchStart={() => {
            carouselPausedRef.current = true;
            carouselRef.current?.classList.remove('is-auto-scrolling');
          }}
          onTouchEnd={() => pauseCarouselTemporarily(2800)}
          onWheel={() => pauseCarouselTemporarily(2600)}
        >
          {scrollBoxProducts.length ? (
            scrollBoxProducts.map((p) => (
              <ProductCard
                key={p.sku || p.id}
                product={p}
                lang={lang}
                isWishlisted={isProductWishlisted(p)}
                onToggleWishlist={handleToggleWishlist}
                onOpenQuickView={setQuickViewProduct}
              />
            ))
          ) : (
            <div className="products-empty-state">
              <div style={{ fontSize: 40, marginBottom: 12 }}>🛍</div>
              <h3>{lang === 'km' ? 'មិនទាន់មានទំនិញក្នុងប្រអប់រំកិលទេ' : 'No products in Scroll Grid'}</h3>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
                {lang === 'km' ? 'សូមបន្ថែមទំនិញពីផ្ទាំងគ្រប់គ្រង Admin ឬមើលកាតាឡុកខាងក្រោម។' : 'Assign products from the Admin Dashboard or view the full catalog below.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  ) : null;

  const normalSectionNode = layout.showNormalGrid ? (
    <section key="normal-grid" className="section" id="all-products" ref={normalSectionRef} style={{ paddingTop: 24 }}>
      <div className="container-lg">
        <div className="section-header product-section-header" style={{ textAlign: 'left' }}>
          <div>
            <div
              className="eyebrow"
              style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 8 }}
            >
              {layout.normalEyebrow || (lang === 'km' ? 'កាតាឡុកទំនិញពេញលេញ' : 'Complete Catalog')}
            </div>
            <h2>{normalTitle}</h2>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-chips">
            {[
              { id: 'all', label: lang === 'km' ? 'ទាំងអស់' : 'All' },
              { id: 'sale', label: lang === 'km' ? 'បញ្ចុះតម្លៃ' : 'On Sale', icon: '🔥' },
              { id: 'new', label: lang === 'km' ? 'មកដល់ថ្មី' : 'New In', icon: '✨' },
              { id: 'featured', label: lang === 'km' ? 'ពិសេស' : 'Featured', icon: '⭐' },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={`filter-chip ${filterChip === chip.id ? 'active' : ''}`}
                onClick={() => setFilterChip(chip.id)}
              >
                {chip.icon && <span className="filter-chip-icon">{chip.icon}</span>}
                <span>{chip.label}</span>
              </button>
            ))}
          </div>

          <div className="filter-bar-meta">
            <span className="filter-count-badge">
              {lang === 'km' ? (
                <>
                  បង្ហាញទំនិញចំនួន <strong>{normalGridProducts.length}</strong> មុខ
                </>
              ) : (
                <>
                  Showing <strong>{normalGridProducts.length}</strong> products
                </>
              )}
            </span>
          </div>

          <div className={`sort-dropdown ${sortMenuOpen ? 'open' : ''}`} ref={sortDropdownRef}>
            <button
              type="button"
              className="sort-trigger"
              onClick={() => setSortMenuOpen((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={sortMenuOpen}
            >
              <SlidersIcon size={13} />
              <span className="sort-trigger-label">{lang === 'km' ? 'តម្រៀប៖' : 'Sort:'}</span>
              <span className="sort-trigger-value">{activeSortLabel}</span>
              <span className="sort-trigger-chevron">▾</span>
            </button>
          </div>
        </div>

        {sortMenuOpen && sortMenuPosition && createPortal(
          <div
            className="sort-menu is-portaled"
            role="listbox"
            onClick={(event) => event.stopPropagation()}
            style={{
              top: sortMenuPosition.top,
              left: sortMenuPosition.left,
              width: sortMenuPosition.width,
            }}
          >
            <div className="sort-menu-heading">
              {lang === 'km' ? 'ជ្រើសរើសការតម្រៀប' : 'Choose sorting'}
            </div>
            {sortOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`sort-option ${sortBy === opt.value ? 'active' : ''}`}
                onClick={() => {
                  setSortBy(opt.value);
                  setSortMenuOpen(false);
                }}
              >
                <span className="sort-option-text">{opt.label}</span>
                <span className="sort-option-check">✓</span>
              </button>
            ))}
          </div>,
          document.body
        )}

        <div className="products-grid" id="catalogGrid">
          {normalGridProducts.length ? (
            normalGridProducts.map((p) => (
              <ProductCard
                key={p.sku || p.id}
                product={p}
                lang={lang}
                isWishlisted={isProductWishlisted(p)}
                onToggleWishlist={handleToggleWishlist}
                onOpenQuickView={setQuickViewProduct}
              />
            ))
          ) : (
            <div className="products-empty-state">
              <div style={{ fontSize: 40, marginBottom: 12 }}>🛍</div>
              <h3>{lang === 'km' ? 'មិនមានទំនិញត្រូវនឹងលក្ខខណ្ឌនេះទេ' : 'No products match this filter'}</h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setFilterChip('all')}>
                {lang === 'km' ? 'កំណត់លក្ខខណ្ឌឡើងវិញ' : 'Reset Filters'}
              </button>
            </div>
          )}
        </div>

        <div style={{ textAlign: 'center', marginTop: 40 }}>
          <button type="button" className="btn btn-outline" disabled>
            {lang === 'km' ? `បង្ហាញទំនិញទាំង ${normalGridProducts.length} មុខរួចរាល់ ✓` : `Showing All ${normalGridProducts.length} Items ✓`}
          </button>
        </div>
      </div>
    </section>
  ) : null;

  return (
    <div className="storefront-page-shell">
      {/* Header */}
      <header className="navbar">
        <div className="container-lg navbar-inner">
          {/* Mobile-only Top Left Cluster: Category Menu Icon + Language Switcher */}
          <div className="nav-mobile-left-cluster">
            <button
              type="button"
              className="nav-mobile-menu-btn"
              onClick={() => setMobileCategoryMenuOpen(true)}
              aria-label={lang === 'km' ? 'បើកម៉ឺនុយប្រភេទទំនិញ' : 'Open Category Menu'}
              title={lang === 'km' ? 'ប្រភេទទំនិញ' : 'Category Menu'}
            >
              <MenuIcon size={18} />
              {activeCategory !== 'all' && <span className="mobile-menu-active-dot" />}
            </button>

            <div className="nav-lang-switcher nav-lang-switcher-mobile">
              <div className="nav-lang-dual-pill" role="group" aria-label="Select Language">
                <button
                  type="button"
                  className={`lang-pill-btn ${lang === 'km' ? 'active' : ''}`}
                  onClick={() => handleLangChange('km')}
                  title="ប្ដូរទៅភាសាខ្មែរ"
                >
                  <CambodiaFlagIcon size={14} />
                  <span>ខ្មែរ</span>
                </button>
                <button
                  type="button"
                  className={`lang-pill-btn ${lang === 'en' ? 'active' : ''}`}
                  onClick={() => handleLangChange('en')}
                  title="Switch to English"
                >
                  <UkFlagIcon size={14} />
                  <span>EN</span>
                </button>
              </div>
            </div>
          </div>

          <a
            href="/"
            className="nav-brand"
            onClick={(e) => {
              e.preventDefault();
              handleSelectCategory('all');
            }}
          >
            Fashion Store<span>.</span>
          </a>

          <nav className="nav-links" aria-label="Main navigation">
            {navCategories.map((c) => {
              const subCats = categoriesByPage[c.key] || [];
              const hasDropdown = subCats.length > 0;
              const isDropdownOpen = hoveredNavKey === c.key;

              return (
                <div
                  key={c.key}
                  className={`nav-dropdown-wrapper ${hasDropdown ? 'has-dropdown' : ''}`}
                  onMouseEnter={() => hasDropdown && setHoveredNavKey(c.key)}
                  onMouseLeave={() => setHoveredNavKey(null)}
                >
                  <a
                    href={c.key === 'all' ? '/' : `/${c.key}`}
                    className={`nav-link ${activeCategory === c.key ? 'active' : ''} ${hasDropdown ? 'with-dropdown-caret' : ''}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setSelectedSubCategory(null);
                      handleSelectCategory(c.key);
                    }}
                  >
                    <span>{c.label}</span>
                    {hasDropdown && (
                      <span className={`nav-caret-arrow ${isDropdownOpen ? 'is-rotated' : ''}`} aria-hidden="true">
                        ▾
                      </span>
                    )}
                  </a>

                  {hasDropdown && (
                    <div className={`nav-dropdown-menu ${isDropdownOpen ? 'is-open' : ''}`}>
                      <div className="nav-dropdown-header">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 15 }}>
                            {c.key === 'men' ? '👔' : c.key === 'women' ? '👗' : c.key === 'kids' ? '🧸' : c.key === 'shoes' ? '👟' : c.key === 'accessories' ? '👜' : '🔥'}
                          </span>
                          <span className="nav-dropdown-heading">
                            {c.label} {lang === 'km' ? '· ប្រភេទទាំងអស់' : '· Categories'}
                          </span>
                        </div>
                        <span className="nav-dropdown-count-tag">
                          {subCats.length} {lang === 'km' ? 'ប្រភេទ' : 'categories'}
                        </span>
                      </div>

                      <div className="nav-dropdown-items-grid">
                        {subCats.map((sub) => {
                          const isSubActive = selectedSubCategory === sub.NameCategory && activeCategory === c.key;
                          const count = products.filter((p) => {
                            const pCat = normalizeProductCat(p);
                            if (pCat !== c.key && c.key !== 'sale') return false;
                            const pName = (p.name || '').toLowerCase();
                            const subName = sub.NameCategory.toLowerCase();
                            const keywords = subName.split(/[\s,&/]+/).filter((k) => k.length > 2);
                            return keywords.some((k) => pName.includes(k));
                          }).length;

                          return (
                            <button
                              key={sub.id}
                              type="button"
                              className={`nav-dropdown-item ${isSubActive ? 'is-active' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveCategory(c.key);
                                setSelectedSubCategory(sub.NameCategory);
                                setHoveredNavKey(null);
                                setTimeout(() => {
                                  if (shopSectionRef.current) {
                                    shopSectionRef.current.scrollIntoView({ behavior: 'smooth' });
                                  }
                                }, 100);
                              }}
                            >
                              <div className="nav-dropdown-item-icon">
                                {sub.icon || '🏷️'}
                              </div>
                              <div className="nav-dropdown-item-meta">
                                <div className="nav-dropdown-item-name">
                                  {lang === 'km' && sub.NameCategoryKm ? sub.NameCategoryKm : sub.NameCategory}
                                </div>
                                <div className="nav-dropdown-item-desc">
                                  {(lang === 'km' && sub.DescriptionKm) ? sub.DescriptionKm : sub.Description}
                                </div>
                              </div>
                              {count > 0 && (
                                <span className="nav-dropdown-item-count">{count}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="nav-dropdown-footer">
                        <button
                          type="button"
                          className="nav-dropdown-all-btn"
                          onClick={() => {
                            setSelectedSubCategory(null);
                            handleSelectCategory(c.key);
                            setHoveredNavKey(null);
                          }}
                        >
                          <span>{lang === 'km' ? `មើលទំនិញទាំងអស់ក្នុង ${c.label}` : `View All ${c.label}`}</span>
                          <span style={{ fontSize: 13 }}>→</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="nav-actions">
            {/* Desktop Language Switcher */}
            <div className="nav-lang-switcher nav-lang-switcher-desktop">
              <div className="nav-lang-dual-pill" role="group" aria-label="Select Language">
                <button
                  type="button"
                  className={`lang-pill-btn ${lang === 'km' ? 'active' : ''}`}
                  onClick={() => handleLangChange('km')}
                  title="ប្ដូរទៅភាសាខ្មែរ"
                >
                  <CambodiaFlagIcon size={14} />
                  <span>ខ្មែរ</span>
                </button>
                <button
                  type="button"
                  className={`lang-pill-btn ${lang === 'en' ? 'active' : ''}`}
                  onClick={() => handleLangChange('en')}
                  title="Switch to English"
                >
                  <UkFlagIcon size={14} />
                  <span>EN</span>
                </button>
              </div>
            </div>

            <button type="button" className="nav-icon-btn" onClick={() => setSearchOpen(true)} title={t.nav.searchTitle} aria-label="Search">
              <SearchIcon size={18} />
            </button>
            <button type="button" className="nav-icon-btn nav-theme-toggle-btn" onClick={onToggleTheme} title={t.nav.themeTitle} aria-label="Toggle Theme">
              {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
            </button>
            <button type="button" className="nav-icon-btn" onClick={() => setWishlistOpen(true)} title={t.nav.wishlistTitle} aria-label="Wishlist">
              <HeartIcon size={18} filled={wishlist.length > 0} />
              {wishlist.length > 0 && <span className="nav-badge">{wishlist.length}</span>}
            </button>
            <button type="button" className="nav-icon-btn" onClick={() => setCartOpen(true)} title={t.nav.bagTitle} aria-label="Shopping Bag">
              <BagIcon size={18} />
              {cartCount > 0 && <span className="nav-badge">{cartCount}</span>}
            </button>

            {user ? (
              <div ref={userMenuRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className={`nav-user-pill-btn ${userMenuOpen ? 'is-active' : ''}`}
                  onClick={() => setUserMenuOpen((v) => !v)}
                  aria-expanded={userMenuOpen}
                  aria-label="User Account Menu"
                >
                  {userAvatarSrc ? (
                    <img
                      src={userAvatarSrc}
                      alt={user.name || 'User'}
                      className="nav-user-img"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        if (adminLoggedIn) {
                          e.currentTarget.src = '/avatars/admin_avatar.jpg';
                        } else {
                          e.currentTarget.style.display = 'none';
                        }
                      }}
                    />
                    ) : (
                      <span className="nav-user-avatar-dot">
                        {(user.name || user.email || 'U')[0].toUpperCase()}
                      </span>
                    )}
                    <span className="nav-user-name">
                      {user.name?.split(' ')[0] || (lang === 'km' ? 'គណនី' : 'Account')}
                    </span>
                    <span className={`nav-user-chevron ${userMenuOpen ? 'open' : ''}`}>▾</span>
                  </button>

                  {userMenuOpen && (
                    <div className="user-dropdown-menu" style={{ right: 0, top: 'calc(100% + 10px)' }}>
                      <div className="user-dropdown-header">
                        {userAvatarSrc ? (
                          <img
                            src={userAvatarSrc}
                            alt={user.name || 'User'}
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: '50%',
                              objectFit: 'cover',
                              border: '2px solid var(--accent)',
                              boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                            }}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              if (isCurrentAdmin) {
                                e.currentTarget.src = '/avatars/admin_avatar.jpg';
                              }
                            }}
                          />
                        ) : (
                          <div className="user-dropdown-avatar">
                            {(user.name || user.email || 'U')[0].toUpperCase()}
                          </div>
                        )}
                        <div className="user-dropdown-info">
                          <div className="user-dropdown-name">{user.name || (lang === 'km' ? 'អតិថិជនកិត្តិយស' : 'Valued Customer')}</div>
                          <div className="user-dropdown-email" title={user.email}>{user.email}</div>
                          <span className="user-dropdown-badge">
                            {adminLoggedIn ? (lang === 'km' ? 'អ្នកគ្រប់គ្រងហាង' : 'Store Administrator') : (lang === 'km' ? 'អតិថិជនបានផ្ទៀងផ្ទាត់' : 'Verified Customer')}
                          </span>
                        </div>
                      </div>

                    <div className="user-dropdown-divider" />

                    <div className="user-dropdown-items">
                      {!adminLoggedIn && (
                        <>
                          <button
                            type="button"
                            className="user-dropdown-item"
                            onClick={() => {
                              setUserMenuOpen(false);
                              setOrdersOpen(true);
                            }}
                          >
                            <span className="user-dropdown-item-left">
                              <span className="user-dropdown-item-icon">📦</span>
                              <span>{t.nav.ordersBtn}</span>
                            </span>
                            {orders.length > 0 && (
                              <span className="user-dropdown-item-count">{orders.length}</span>
                            )}
                          </button>

                          <button
                            type="button"
                            className="user-dropdown-item"
                            onClick={() => {
                              setUserMenuOpen(false);
                              setWishlistOpen(true);
                            }}
                          >
                            <span className="user-dropdown-item-left">
                              <span className="user-dropdown-item-icon">♡</span>
                              <span>{t.nav.wishlistTitle}</span>
                            </span>
                            {wishlist.length > 0 && (
                              <span className="user-dropdown-item-count">{wishlist.length}</span>
                            )}
                          </button>
                        </>
                      )}

                      {adminLoggedIn && (
                        <button
                          type="button"
                          className="user-dropdown-item"
                          onClick={() => {
                            setUserMenuOpen(false);
                            onNavigate('/admin');
                          }}
                        >
                          <span className="user-dropdown-item-left">
                            <span className="user-dropdown-item-icon">⚙</span>
                            <span>{t.nav.adminBtn}</span>
                          </span>
                          <span className="user-dropdown-item-arrow">→</span>
                        </button>
                      )}

                      <div className="user-dropdown-divider" />

                      <button
                        type="button"
                        className="user-dropdown-item is-logout"
                        onClick={() => {
                          clearAuth();
                          setUserMenuOpen(false);
                          notify(lang === 'km' ? 'បានចាកចេញដោយជោគជ័យ។' : 'Signed out successfully.', 'default');
                        }}
                      >
                        <span className="user-dropdown-item-left">
                          <span className="user-dropdown-item-icon">🚪</span>
                          <span>{t.nav.signOutBtn}</span>
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button type="button" className="btn btn-primary btn-sm nav-signin-btn" onClick={() => onNavigate('/login')}>
                <span className="nav-signin-desktop">{t.nav.signInBtn}</span>
                <span className="nav-signin-mobile">{lang === 'km' ? 'ចូល' : 'Sign In'}</span>
              </button>
            )}
          </div>
        </div>
      </header>
      {/* Spacer to prevent layout shift with fixed navbar */}
      <div className="navbar-fixed-spacer" aria-hidden="true" />

      {/* Luxury Scrolling Text Ticker / Marquee Banner */}
      <div className="luxury-marquee-bar" aria-label={lang === 'km' ? 'ព័ត៌មាន និងការផ្ដល់ជូនពិសេស' : 'Store Highlights Ticker'}>
        <div className="luxury-marquee-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="luxury-marquee-group" aria-hidden={dup === 1}>
              <span className="luxury-marquee-item">
                <span>✨</span>
                <span>{lang === 'km' ? 'ម៉ូដថ្មីប្រចាំរដូវកាល ២០២៦ · FASHION STORE CAMBODIA' : 'NEW SEASON COLLECTION 2026 · FASHION STORE CAMBODIA'}</span>
              </span>
              <span className="luxury-marquee-dot">✦</span>
              <span className="luxury-marquee-item">
                <span>🚚</span>
                <span>{lang === 'km' ? 'ដឹកជញ្ជូនឥតគិតថ្លៃទូទាំងរាជធានីភ្នំពេញ សម្រាប់ការទិញចាប់ពី $50 ឡើងទៅ' : 'FREE EXPRESS DELIVERY IN PHNOM PENH ON ORDERS $50+'}</span>
              </span>
              <span className="luxury-marquee-dot">✦</span>
              <span className="luxury-marquee-item">
                <span>🇰🇭</span>
                <span>{lang === 'km' ? 'ទូទាត់រហ័សតាម Bakong KHQR ឬទូទាត់សាច់ប្រាក់ពេលទទួលទំនិញ' : 'INSTANT BAKONG KHQR & CASH ON DELIVERY ACCEPTED'}</span>
              </span>
              <span className="luxury-marquee-dot">✦</span>
              <span className="luxury-marquee-item">
                <span>📍</span>
                <span>{lang === 'km' ? 'កំណត់ទីតាំងដឹកជញ្ជូនផ្ទាល់លើផែនទី Google ទូទាំងប្រទេសកម្ពុជា' : 'LIVE GOOGLE MAP DELIVERY PINPOINT ACROSS CAMBODIA'}</span>
              </span>
              <span className="luxury-marquee-dot">✦</span>
            </div>
          ))}
        </div>
      </div>

      {/* Hero Section — Perfect Split Layout */}
      <section className="hero">
        <div className="hero-grid">
          <div className="hero-content">
            <div className="hero-eyebrow">{hero.eyebrow}</div>
            <h1 className="hero-title">
              {hero.titleLine1}
              <br />
              <em>{hero.titleEmphasis}</em>
              {hero.titleLine2 === '.' ? '.' : (
                <>
                  <br />
                  {hero.titleLine2}
                </>
              )}
            </h1>
            <p className="hero-desc">{hero.desc}</p>
            <div className="hero-actions">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => (shopSectionRef.current || normalSectionRef.current)?.scrollIntoView({ behavior: 'smooth' })}
              >
                {hero.btnText} →
              </button>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-img-frame">
              <img
                src={hero.img}
                alt={hero.eyebrow}
                style={{ objectPosition: hero.imgPosition || 'center 42%' }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Category Strip */}
      <div className="category-strip">
        <div className="container-lg category-strip-inner">
          {navCategories.map((c) => (
            <button
              key={c.key}
              type="button"
              className={`category-pill ${activeCategory === c.key ? 'active' : ''}`}
              onClick={() => handleSelectCategory(c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Subcategory Indicator Strip */}
      {selectedSubCategory && (
        <div className="active-subcat-filter-strip">
          <div className="container-lg" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '8px 16px' }}>
            <span className="active-subcat-badge">
              <span>🏷️</span>
              <span>{lang === 'km' ? 'ប្រភេទ៖' : 'Category:'} <strong>{selectedSubCategory}</strong></span>
            </span>
            <button
              type="button"
              className="btn-clear-subcat"
              onClick={() => setSelectedSubCategory(null)}
              title={lang === 'km' ? 'សម្អាតការច្រោះ' : 'Clear filter'}
            >
              ✕ {lang === 'km' ? 'បង្ហាញទាំងអស់' : 'Show All'}
            </button>
          </div>
        </div>
      )}

      {/* Product Box Sections in Admin-configured Order */}
      {layout.order === 'normal_first'
        ? [normalSectionNode, scrollSectionNode]
        : [scrollSectionNode, normalSectionNode]}

      {/* Most Popular Products Section */}
      {layout.showPopularSection && popularProducts.length > 0 && (
        <section className="section popular-showcase" id="popular-products">
          <div className="container-lg">
            <div className="section-header product-section-header" style={{ textAlign: 'left', marginBottom: 24 }}>
              <div>
                <div className="eyebrow popular-eyebrow">
                  {lang === 'km'
                    ? (layout.popularEyebrowKm || layout.popularEyebrow || 'ទំនិញពេញនិយម · ការវាយតម្លៃខ្ពស់បំផុត')
                    : (layout.popularEyebrow || 'Community Favorites · Top Rated')}
                </div>
                <h2>
                  {lang === 'km'
                    ? (layout.popularTitleKm || layout.popularTitle || 'ទំនិញលក់ដាច់បំផុត')
                    : (layout.popularTitle || 'Most Popular Products')}
                </h2>
              </div>
              <button
                type="button"
                className="btn-luxury-view-all"
                onClick={() => {
                  setSortBy('popular');
                  normalSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <span>{lang === 'km' ? 'តម្រៀបតាមទំនិញពេញនិយម' : 'Sort Catalog by Popular'}</span>
                <span className="btn-luxury-view-all-arrow">→</span>
              </button>
            </div>

            <div className="popular-grid">
              {popularProducts.map((p, index) => {
                const activePrice = p.sale_price || p.price;
                const wishlisted = isProductWishlisted(p);
                return (
                  <article key={p.sku || p.id} className="popular-card" onClick={() => setQuickViewProduct(p)}>
                    <div className="popular-card-media">
                      <img src={getProductCoverImage(p)} alt={p.name} loading="lazy" />
                      <span className="popular-rank-pill">#{index + 1} {lang === 'km' ? 'លក់ដាច់បំផុត' : 'Best Seller'}</span>
                      <button
                        type="button"
                        className="wishlist-btn popular-wish-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleWishlist(p);
                        }}
                        aria-label={wishlisted ? (lang === 'km' ? 'ដកចេញពីបញ្ជីប្រាថ្នា' : 'Remove from wishlist') : (lang === 'km' ? 'បញ្ចូលក្នុងបញ្ជីប្រាថ្នា' : 'Add to wishlist')}
                      >
                        <HeartIcon size={16} filled={wishlisted} />
                      </button>
                    </div>
                    <div className="popular-card-body">
                      <div className="popular-meta-row">
                        <span className="popular-brand">{p.brand || 'Fashion Store KH'}</span>
                        <span className="popular-rating">★ {(Number(p.rating) || 4.9).toFixed(1)} ({p.reviews || p.sales || 24})</span>
                      </div>
                      <h3 className="popular-title">{p.name}</h3>
                      <div className="popular-stats-row">
                        <div>
                          <span className="popular-price">{formatUSD(activePrice)}</span>
                          {p.sale_price && <span className="price-original" style={{ marginLeft: 8 }}>{formatUSD(p.price)}</span>}
                        </div>
                        <span className="popular-sold-pill">{p.sales || 0} {lang === 'km' ? 'បានលក់' : 'sold'}</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm popular-view-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setQuickViewProduct(p);
                        }}
                      >
                        {lang === 'km' ? 'មើលរហ័ស →' : 'Quick View →'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── The Art of Fashion Craftsmanship Section ── */}
      <section className="section craft-section" id="art-of-fashion">
        <div className="container-lg">
          <div className="craft-grid">
            <div className="craft-content">
              <span className="craft-eyebrow">
                {lang === 'km' ? (craftCms.eyebrowKm || 'ច្នៃប្រឌិតដោយក្ដីស្រឡាញ់') : (craftCms.eyebrow || 'CRAFTED WITH PASSION')}
              </span>
              <h2 className="craft-title">
                {lang === 'km' ? (craftCms.titleKm || 'សិល្បៈនៃការច្នៃម៉ូដសម្លៀកបំពាក់') : (craftCms.title || 'The Art of Fashion')}
              </h2>
              <p className="craft-description">
                {lang === 'km'
                  ? (craftCms.descKm || 'ចំណុចប្រសព្វរវាងប្រពៃណី និងភាពច្នៃប្រឌិតសម័យទំនើប។ ជាងកាត់ដេរជំនាញរបស់យើងរួមបញ្ចូលគ្នានូវបច្ចេកទេសបុរាណ និងការរចនាបែបទំនើបដើម្បីបង្កើតស្នាដៃដ៏ល្អឥតខ្ចោះ។')
                  : (craftCms.desc || 'Where tradition meets innovation. Our master craftsmen blend centuries-old techniques with cutting-edge design to create pieces that transcend time and trends.')}
              </p>

              <div className="craft-features-row">
                <div className="craft-feature-card">
                  <div className="craft-feature-icon-badge" aria-hidden="true">👑</div>
                  <div className="craft-feature-text">
                    <h4>{lang === 'km' ? 'គុណភាពកម្រិតខ្ពស់' : 'Premium Quality'}</h4>
                    <p>{lang === 'km' ? 'មានតែសាច់ក្រណាត់ និងសម្ភារៈល្អប្រណីតបំផុតប៉ុណ្ណោះដែលត្រូវបានជ្រើសរើស' : 'Only the finest materials and fabrics make it into our collections'}</p>
                  </div>
                </div>

                <div className="craft-feature-card">
                  <div className="craft-feature-icon-badge" aria-hidden="true">🌱</div>
                  <div className="craft-feature-text">
                    <h4>{lang === 'km' ? 'និរន្តរភាពបរិស្ថាន' : 'Sustainable'}</h4>
                    <p>{lang === 'km' ? 'វត្ថុធាតុដើមធម្មជាតិគ្មានជាតិគីមី និងការពារបរិស្ថានបៃតង' : 'Ethically sourced materials with carbon-neutral production'}</p>
                  </div>
                </div>

                <div className="craft-feature-card">
                  <div className="craft-feature-icon-badge" aria-hidden="true">✨</div>
                  <div className="craft-feature-text">
                    <h4>{lang === 'km' ? 'កាត់ដេរយ៉ាងផ្ចិតផ្ចង់' : 'Handcrafted'}</h4>
                    <p>{lang === 'km' ? 'រាល់ម៉ូដសម្លៀកបំពាក់ត្រូវបានកាត់ដេរយ៉ាងម៉ត់ចត់ដោយជាងជំនាញ' : 'Each piece is carefully crafted by skilled artisans'}</p>
                  </div>
                </div>
              </div>

              <div className="craft-actions">
                <button
                  type="button"
                  className="craft-action-btn"
                  onClick={() => normalSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
                >
                  {lang === 'km' ? 'ស្វែងយល់ពីស្នាដៃរបស់យើង' : 'DISCOVER OUR CRAFT'}
                </button>
              </div>
            </div>

            <div className="craft-visual">
              <div className="craft-mosaic-frame">
                <div className="craft-mosaic-left">
                  <img
                    src={craftCms.img1 || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=85'}
                    alt={craftCms.img1Alt || 'Flagship Boutique Showroom'}
                    loading="lazy"
                  />
                </div>
                <div className="craft-mosaic-right">
                  <div className="craft-mosaic-sub">
                    <img
                      src={craftCms.img2 || 'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=600&q=85'}
                      alt={craftCms.img2Alt || 'Curated Collection Rack'}
                      loading="lazy"
                    />
                  </div>
                  <div className="craft-mosaic-sub">
                    <img
                      src={craftCms.img3 || 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600&q=85'}
                      alt={craftCms.img3Alt || 'Garments on Wooden Hangers'}
                      loading="lazy"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Style & Customer References Section */}
      <section className="section references-section" id="references">
        <div className="container-lg">
          <div className="section-header product-section-header" style={{ textAlign: 'left', marginBottom: 24 }}>
            <div>
              <div className="eyebrow popular-eyebrow">
                {lang === 'km' ? 'មតិពីអតិថិជនពិតប្រាកដ' : 'Verified Buyer References'}
              </div>
              <h2>
                {lang === 'km' ? 'ការវាយតម្លៃ & មតិយោបល់អតិថិជន' : 'Style References & Customer Reviews'}
              </h2>
            </div>
            <div className="ref-trust-badge">
              <span className="ref-trust-star" aria-hidden="true">
                <StarIcon size={14} filled />
              </span>
              <span className="ref-trust-score-wrap">
                <strong className="ref-trust-score">4.9</strong>
                <span className="ref-trust-max">/ 5.0</span>
              </span>
              <span className="ref-trust-sep">·</span>
              <span className="ref-trust-label">{lang === 'km' ? 'ពិន្ទុមធ្យម' : 'Average Rating'}</span>
              <span className="ref-trust-editorial-pill">
                {lang === 'km' ? 'ការណែនាំពីហាង & អ្នកទិញ' : 'Editorial & Buyer Guide'}
              </span>
            </div>
          </div>

          <div className="customer-refs-grid">
            {CUSTOMER_REFERENCES.map((rev) => (
              <blockquote key={rev.id} className="customer-ref-card">
                <div className="customer-ref-stars" aria-label="5 out of 5 stars">★★★★★</div>
                <p className="customer-ref-quote">&ldquo;{rev.quote}&rdquo;</p>
                <div className="customer-ref-footer">
                  <div>
                    <div className="customer-ref-name">{rev.author}</div>
                    <div className="customer-ref-loc">{rev.location}</div>
                  </div>
                  <span className="customer-ref-item">{rev.item}</span>
                </div>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* ── Get In Touch Contact Section ── */}
      <section className="section contact-touch-section" id="contact">
        <div className="container-lg">
          <div className="contact-touch-header">
            <h2 className="contact-touch-title">{lang === 'km' ? 'ទាក់ទងមកកាន់យើងខ្ញុំ' : 'Get In Touch'}</h2>
            <div className="contact-touch-subtitle">{lang === 'km' ? 'យើងខ្ញុំរីករាយស្វាគមន៍ជានិច្ច' : "WE'D LOVE TO HEAR FROM YOU"}</div>
          </div>

          <div className="contact-touch-grid">
            {/* Left: Contact Form */}
            <div className="contact-touch-form-card">
              <form onSubmit={handleContactSubmit}>
                <div className="contact-form-row-2">
                  <div className="contact-form-group">
                    <label htmlFor="touch-first-name">{lang === 'km' ? 'នាមខ្លួន' : 'FIRST NAME'}</label>
                    <input
                      id="touch-first-name"
                      type="text"
                      placeholder={lang === 'km' ? 'បញ្ចូលនាមខ្លួន' : 'Enter first name'}
                      value={contactForm.firstName}
                      onChange={(e) => setContactForm({ ...contactForm, firstName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="contact-form-group">
                    <label htmlFor="touch-last-name">{lang === 'km' ? 'នាមត្រកូល' : 'LAST NAME'}</label>
                    <input
                      id="touch-last-name"
                      type="text"
                      placeholder={lang === 'km' ? 'បញ្ចូលនាមត្រកូល' : 'Enter last name'}
                      value={contactForm.lastName}
                      onChange={(e) => setContactForm({ ...contactForm, lastName: e.target.value })}
                    />
                  </div>
                </div>

                <div className="contact-form-group">
                  <label htmlFor="touch-email">{lang === 'km' ? 'អ៊ីមែល' : 'EMAIL'}</label>
                  <input
                    id="touch-email"
                    type="email"
                    placeholder={lang === 'km' ? 'បញ្ចូលអ៊ីមែល' : 'Enter email'}
                    value={contactForm.email}
                    onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                    required
                  />
                </div>

                <div className="contact-form-group">
                  <label htmlFor="touch-subject">{lang === 'km' ? 'ប្រធានបទ' : 'SUBJECT'}</label>
                  <input
                    id="touch-subject"
                    type="text"
                    placeholder={lang === 'km' ? 'តើយើងអាចជួយអ្វីបានខ្លះ?' : 'How can we help?'}
                    value={contactForm.subject}
                    onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                  />
                </div>

                <div className="contact-form-group">
                  <label htmlFor="touch-message">{lang === 'km' ? 'សាររបស់អ្នក' : 'MESSAGE'}</label>
                  <textarea
                    id="touch-message"
                    rows={4}
                    placeholder={lang === 'km' ? 'សូមសរសេរសំណួរ ឬព័ត៌មានលម្អិតនៅទីនេះ...' : 'Tell us more about your inquiry...'}
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    required
                  />
                </div>

                <button type="submit" className="contact-touch-submit-btn" disabled={contactSending}>
                  {contactSending
                    ? (lang === 'km' ? 'កំពុងផ្ញើ...' : 'SENDING...')
                    : (lang === 'km' ? 'ផ្ញើសារមកកាន់យើងខ្ញុំ' : 'SEND MESSAGE')}
                </button>
              </form>
            </div>

            {/* Right: Contact Information */}
            <div className="contact-touch-info-card">
              <div className="contact-info-item">
                <div className="contact-info-icon-badge" aria-hidden="true">
                  <MapPinIcon size={20} />
                </div>
                <div className="contact-info-content">
                  <h4>{lang === 'km' ? 'អញ្ជើញមកកាន់ហាងផ្ទាល់' : 'VISIT OUR FLAGSHIP STORE'}</h4>
                  <p>{contactCms.address || '123 Preah Norodom Blvd, Phnom Penh 12302'}</p>
                  <p className="contact-info-sub">{lang === 'km' ? (contactCms.districtKm || 'តំបន់ម៉ូដ BKK1 ភ្នំពេញ') : (contactCms.district || 'BKK1 Fashion District')}</p>
                </div>
              </div>

              <div className="contact-info-item">
                <div className="contact-info-icon-badge" aria-hidden="true">
                  <PhoneIcon size={20} />
                </div>
                <div className="contact-info-content">
                  <h4>{lang === 'km' ? 'ទូរស័ព្ទមកកាន់យើងខ្ញុំ' : 'CALL US'}</h4>
                  <p>{lang === 'km' ? 'ទូទៅ' : 'Main'}: <a href={`tel:${contactCms.phone1 || '+85502123456​7'}`} className="contact-touch-link">{contactCms.phone1 || '+855 02 123 4567'}</a></p>
                  <p>{lang === 'km' ? 'សេវាកម្ម' : 'Support'}: <a href={`tel:${contactCms.phone2 || '+85502123456​8'}`} className="contact-touch-link">{contactCms.phone2 || '+855 02 123 4568'}</a></p>
                  <p className="contact-info-sub">{lang === 'km' ? (contactCms.hoursKm || 'ច័ន្ទ-សុក្រ ៩ព្រឹក-៦ល្ងាច') : (contactCms.hours || 'Mon-Fri, 9AM-6PM ICT')}</p>
                </div>
              </div>

              <div className="contact-info-item">
                <div className="contact-info-icon-badge" aria-hidden="true">
                  <MailIcon size={20} />
                </div>
                <div className="contact-info-content">
                  <h4>{lang === 'km' ? 'ផ្ញើអ៊ីមែល' : 'EMAIL US'}</h4>
                  <p>{lang === 'km' ? 'ទូទៅ' : 'General'}: <a href={`mailto:${contactCms.emailGeneral || 'hello@noir.fashion'}`} className="contact-touch-link">{contactCms.emailGeneral || 'hello@noir.fashion'}</a></p>
                  <p>{lang === 'km' ? 'សេវាកម្ម' : 'Support'}: <a href={`mailto:${contactCms.emailSupport || 'support@noir.fashion'}`} className="contact-touch-link">{contactCms.emailSupport || 'support@noir.fashion'}</a></p>
                  <p>Press: <a href={`mailto:${contactCms.emailPress || 'press@noir.fashion'}`} className="contact-touch-link">{contactCms.emailPress || 'press@noir.fashion'}</a></p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <div className="container-lg">
          <div className="footer-grid">
            <div>
              <div className="footer-brand">
                Fashion Store<span>.</span>
              </div>
              <div className="footer-tagline">Editorial Style · Phnom Penh</div>
              <p className="footer-desc">
                {lang === 'km' && footerCms.descKm ? footerCms.descKm : (footerCms.desc || 'Curated wardrobe staples, seasonal capsules, footwear, and accessories crafted for everyday confidence with instant Bakong KHQR and Cash on Delivery checkout.')}
              </p>
              <div className="footer-socials" aria-label="Fashion Store channels">
                <button
                  type="button"
                  className="social-icon-btn"
                  title="Search Catalog"
                  aria-label="Search Catalog"
                  onClick={() => setSearchOpen(true)}
                >
                  <SearchIcon size={16} />
                </button>
                <button
                  type="button"
                  className="social-icon-btn"
                  title="Wishlist"
                  aria-label="Wishlist"
                  onClick={() => setWishlistOpen(true)}
                >
                  <HeartIcon size={16} />
                </button>
                <button
                  type="button"
                  className="social-icon-btn"
                  title="Shopping Bag"
                  aria-label="Shopping Bag"
                  onClick={() => setCartOpen(true)}
                >
                  <BagIcon size={16} />
                </button>

              </div>
            </div>

            <div className="footer-col">
              <h4>{lang === 'km' ? 'ទិញទំនិញ' : 'Shop'}</h4>
              <div className="footer-links">
                {navCategories.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    className="footer-link"
                    onClick={() => {
                      handleSelectCategory(c.key);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="footer-col">
              <h4>{lang === 'km' ? 'សេវាអតិថិជន' : 'Customer Care'}</h4>
              <div className="footer-links">
                <button type="button" className="footer-link" onClick={() => setCartOpen(true)}>
                  {lang === 'km' ? `កន្ត្រកទំនិញ (${cartCount})` : `Shopping Bag (${cartCount})`}
                </button>
                <button type="button" className="footer-link" onClick={() => setWishlistOpen(true)}>
                  {lang === 'km' ? `បញ្ជីប្រាថ្នា (${wishlist.length})` : `Saved Wishlist (${wishlist.length})`}
                </button>
                <button type="button" className="footer-link" onClick={() => setOrdersOpen(true)}>
                  {lang === 'km' ? `តាមដានការបញ្ជាទិញ (${orders.length})` : `Order Tracker (${orders.length})`}
                </button>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => document.getElementById('popular-products')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  {lang === 'km' ? 'ទំនិញពេញនិយមបំផុត' : 'Most Popular Products'}
                </button>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => document.getElementById('art-of-fashion')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  {lang === 'km' ? 'សិល្បៈនៃការច្នៃម៉ូដ' : 'The Art of Fashion'}
                </button>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => document.getElementById('references')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  {lang === 'km' ? 'មតិយោបល់អតិថិជន' : 'Customer Reviews'}
                </button>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  {lang === 'km' ? 'ទាក់ទងមកកាន់យើងខ្ញុំ' : 'Get In Touch'}
                </button>
                <button type="button" className="footer-link" onClick={() => setSearchOpen(true)}>
                  {lang === 'km' ? 'ស្វែងរកទំនិញ' : 'Search Products'}
                </button>
              </div>
            </div>

            <div className="footer-col">
              <h4>{lang === 'km' ? 'ហាង & គណនី' : 'Store & Account'}</h4>
              <div className="footer-links">
                {adminLoggedIn && (
                  <button type="button" className="footer-link" onClick={() => onNavigate('/admin')}>
                    {t.nav.adminBtn}
                  </button>
                )}
                <button type="button" className="footer-link" onClick={() => onNavigate('/login')}>
                  {user ? (lang === 'km' ? `ចូលប្រើដោយ ${user.name?.split(' ')[0]}` : `Signed in as ${user.name?.split(' ')[0]}`) : (lang === 'km' ? 'ចូលគណនី / ចុះឈ្មោះ' : 'Sign In / Register')}
                </button>
                <span className="footer-link footer-link-static">
                  <MapPinIcon size={14} /> {lang === 'km' ? 'រាជធានីភ្នំពេញ · ដឹកជញ្ជូនឥតគិតថ្លៃ > $50' : 'Phnom Penh · Free Delivery > $50'}
                </span>
                <span className="footer-link footer-link-static">
                  <ClockIcon size={14} /> {lang === 'km' ? 'រៀងរាល់ថ្ងៃ ៨:០០ ព្រឹក – ៩:០០ យប់' : 'Daily 8:00 AM – 9:00 PM'}
                </span>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <span>{footerCms.copyright || '© 2026 Fashion Store. All rights reserved.'}</span>
            <div className="footer-badges">
              <span className="payment-badge"><CreditCardIcon size={13} /> {lang === 'km' ? 'បាគង KHQR' : 'Bakong KHQR'}</span>
              <span className="payment-badge"><ShieldCheckIcon size={13} /> {lang === 'km' ? 'បង់ប្រាក់ពេលទទួលទំនិញ' : 'Cash on Delivery'}</span>
              <span className="payment-badge"><TruckIcon size={13} /> {lang === 'km' ? 'ដឹកជញ្ជូនរហ័សទូទាំងប្រទេស' : 'Phnom Penh Express'}</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Luxury Mobile Bottom Navigation Dock (Mid-Bottom on All Phone Models) */}
      <nav className="mobile-bottom-dock" aria-label="Mobile Navigation">
        <button
          type="button"
          className="mobile-dock-btn"
          onClick={() => setSearchOpen(true)}
          aria-label="Search"
        >
          <div className="mobile-dock-icon">
            <SearchIcon size={20} />
          </div>
          <span className="mobile-dock-label">{lang === 'km' ? 'ស្វែងរក' : 'Search'}</span>
        </button>

        <button
          type="button"
          className={`mobile-dock-btn ${theme === 'dark' ? 'is-theme-dark' : ''}`}
          onClick={onToggleTheme}
          aria-label="Toggle Theme"
        >
          <div className="mobile-dock-icon">
            {theme === 'dark' ? <SunIcon size={20} /> : <MoonIcon size={20} />}
          </div>
          <span className="mobile-dock-label">{theme === 'dark' ? (lang === 'km' ? 'ពន្លឺថ្ងៃ' : 'Light') : (lang === 'km' ? 'ពន្លឺយប់' : 'Dark')}</span>
        </button>

        <button
          type="button"
          className="mobile-dock-btn"
          onClick={() => setWishlistOpen(true)}
          aria-label="Wishlist"
        >
          <div className="mobile-dock-icon">
            <HeartIcon size={20} filled={wishlist.length > 0} />
            {wishlist.length > 0 && <span className="mobile-dock-badge">{wishlist.length}</span>}
          </div>
          <span className="mobile-dock-label">{lang === 'km' ? 'ពេញចិត្ត' : 'Saved'}</span>
        </button>

        <button
          type="button"
          className="mobile-dock-btn"
          onClick={() => setCartOpen(true)}
          aria-label="Shopping Bag"
        >
          <div className="mobile-dock-icon">
            <BagIcon size={20} />
            {cartCount > 0 && <span className="mobile-dock-badge">{cartCount}</span>}
          </div>
          <span className="mobile-dock-label">{lang === 'km' ? 'កន្ត្រក' : 'Bag'}</span>
        </button>

        {user ? (
          <div ref={mobileUserMenuRef} className="mobile-dock-user-item">
            <button
              type="button"
              className={`mobile-dock-btn ${userMenuOpen ? 'active' : ''}`}
              onClick={() => setUserMenuOpen((v) => !v)}
              aria-label="Account"
            >
              <div className="mobile-dock-icon">
                {user.avatar || user.avatar_url || (adminLoggedIn ? '/avatars/admin_avatar.jpg' : '') ? (
                  <img
                    src={resolveAvatarUrl(user.avatar || user.avatar_url, adminLoggedIn) || (adminLoggedIn ? '/avatars/admin_avatar.jpg' : '')}
                    alt=""
                    className="mobile-dock-avatar"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      if (adminLoggedIn) e.currentTarget.src = '/avatars/admin_avatar.jpg';
                    }}
                  />
                ) : (
                  <span className="mobile-dock-avatar-dot">{(user.name || user.email || 'U')[0].toUpperCase()}</span>
                )}
              </div>
              <span className="mobile-dock-label">{user.name?.split(' ')[0] || (lang === 'km' ? 'គណនី' : 'Account')}</span>
            </button>

            {userMenuOpen && (
              <div className="user-dropdown-menu mobile-user-dropdown-menu">
                <div className="user-dropdown-header">
                  {user.avatar || user.avatar_url || (adminLoggedIn ? '/avatars/admin_avatar.jpg' : '') ? (
                    <img
                      src={resolveAvatarUrl(user.avatar || user.avatar_url, adminLoggedIn) || (adminLoggedIn ? '/avatars/admin_avatar.jpg' : '')}
                      alt={user.name}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '2px solid var(--accent)',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                      }}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        if (adminLoggedIn) e.currentTarget.src = '/avatars/admin_avatar.jpg';
                      }}
                    />
                  ) : (
                    <div className="user-dropdown-avatar">
                      {(user.name || user.email || 'U')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="user-dropdown-info">
                    <div className="user-dropdown-name">{user.name || (lang === 'km' ? 'អតិថិជនកិត្តិយស' : 'Valued Customer')}</div>
                    <div className="user-dropdown-email" title={user.email}>{user.email}</div>
                    <span className="user-dropdown-badge">
                      {adminLoggedIn ? (lang === 'km' ? 'អ្នកគ្រប់គ្រងហាង' : 'Store Administrator') : (lang === 'km' ? 'អតិថិជនបានផ្ទៀងផ្ទាត់' : 'Verified Customer')}
                    </span>
                  </div>
                </div>

                <div className="user-dropdown-divider" />

                <div className="user-dropdown-items">
                  {adminLoggedIn && (
                    <button
                      type="button"
                      className="user-dropdown-item"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onNavigate('/admin');
                      }}
                    >
                      <span className="user-dropdown-item-left">
                        <span className="user-dropdown-item-icon">⚙</span>
                        <span>{t.nav.adminBtn}</span>
                      </span>
                      <span className="user-dropdown-item-arrow">→</span>
                    </button>
                  )}

                  <div className="user-dropdown-divider" />

                  <button
                    type="button"
                    className="user-dropdown-item is-logout"
                    onClick={() => {
                      clearAuth();
                      setUserMenuOpen(false);
                      notify(lang === 'km' ? 'បានចាកចេញដោយជោគជ័យ។' : 'Signed out successfully.', 'default');
                    }}
                  >
                    <span className="user-dropdown-item-left">
                      <span className="user-dropdown-item-icon">🔴</span>
                      <span style={{ fontWeight: 700 }}>{lang === 'km' ? 'ចាកចេញពីគណនី' : 'Sign Out'}</span>
                    </span>
                    <span className="user-dropdown-item-arrow" style={{ opacity: 0.5 }}>→</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            className="mobile-dock-btn"
            onClick={() => onNavigate('/login')}
            aria-label="Sign In"
          >
            <div className="mobile-dock-icon">
              <UserIcon size={20} />
            </div>
            <span className="mobile-dock-label">{lang === 'km' ? 'ចូល' : 'Sign In'}</span>
          </button>
        )}
      </nav>

      {/* Interactive Modals & Drawers */}
      <SearchModal
        open={searchOpen}
        products={products}
        lang={lang}
        onClose={() => setSearchOpen(false)}
        onSelectProduct={setQuickViewProduct}
      />
      <QuickViewModal
        product={quickViewProduct}
        isWishlisted={quickViewProduct ? isProductWishlisted(quickViewProduct) : false}
        onToggleWishlist={handleToggleWishlist}
        lang={lang}
        onClose={() => setQuickViewProduct(null)}
      />
      <CartDrawer
        open={cartOpen}
        items={cart}
        lang={lang}
        onClose={() => setCartOpen(false)}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />
      <WishlistDrawer open={wishlistOpen} items={wishlist} lang={lang} onClose={() => setWishlistOpen(false)} />
      <CheckoutModal
        open={checkoutOpen}
        items={cart}
        lang={lang}
        onClose={() => setCheckoutOpen(false)}
        onNavigateLogin={() => onNavigate('/login')}
        onOpenOrders={() => {
          setCheckoutOpen(false);
          setOrdersOpen(true);
        }}
      />
      <OrdersModal open={ordersOpen} orders={orders} lang={lang} onClose={() => setOrdersOpen(false)} />

      {/* ── Floating Order History Button (bottom-right, above mobile dock) ── */}
      <button
        type="button"
        className="floating-orders-btn"
        onClick={() => setOrdersOpen(true)}
        aria-label={lang === 'km' ? 'ប្រវត្តិការបញ្ជាទិញ' : 'Order History'}
      >
        <div className="floating-orders-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
        </div>
        {orders.length > 0 && (
          <span className="floating-orders-badge">{orders.length}</span>
        )}
        <span className="floating-orders-label">
          {lang === 'km' ? 'ការបញ្ជា' : 'Orders'}
        </span>
      </button>

      {/* Mobile Category Navigation Drawer / Sheet */}
      {mobileCategoryMenuOpen && (
        <div
          className="mobile-category-drawer-backdrop"
          onClick={() => setMobileCategoryMenuOpen(false)}
          aria-hidden="true"
        >
          <div
            className="mobile-category-drawer"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'km' ? 'ម៉ឺនុយប្រភេទទំនិញ' : 'Category Menu'}
          >
            <div className="mobile-drawer-header">
              <div className="mobile-drawer-brand">
                <span className="mobile-drawer-brand-name">Fashion Store<span>.</span></span>
                <span className="mobile-drawer-tagline">
                  {lang === 'km' ? 'បណ្តុំម៉ូដប្រណីត' : 'Curated Luxury Fashion'}
                </span>
              </div>
              <button
                type="button"
                className="mobile-drawer-close-btn"
                onClick={() => setMobileCategoryMenuOpen(false)}
                aria-label={lang === 'km' ? 'បិទ' : 'Close'}
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <div className="mobile-drawer-body">
              <div className="mobile-drawer-section-label">
                <span>{lang === 'km' ? 'ប្រភេទទំនិញ' : 'CATEGORIES'}</span>
                {activeCategory !== 'all' && (
                  <span className="mobile-drawer-active-badge">
                    {navCategories.find((c) => c.key === activeCategory)?.label}
                  </span>
                )}
              </div>

              <div className="mobile-drawer-category-list">
                {navCategories.map((c) => {
                  const iconsMap = {
                    all: '✨',
                    men: '👔',
                    women: '👗',
                    kids: '🧸',
                    shoes: '👟',
                    accessories: '👜',
                    sale: '🔥',
                  };
                  const subLabels = {
                    all: lang === 'km' ? 'ម៉ូដទាន់សម័យ និងទំនិញមកដល់ថ្មីៗ' : 'Curated Wardrobe & New Arrivals',
                    men: lang === 'km' ? 'អាវ ខោ និងឈុតសម្លៀកបំពាក់បុរស' : 'Shirts, Chinos, Suits & Essentials',
                    women: lang === 'km' ? 'រ៉ូប អាវ និងម៉ូដទាន់សម័យនារី' : 'Dresses, Silk Tops & Resortwear',
                    kids: lang === 'km' ? 'សម្លៀកបំពាក់កុមារ និងយុវវ័យ' : 'Playful Everyday Comfort & Style',
                    shoes: lang === 'km' ? 'ស្បែកជើងប៉ាត់ និងស្បែកជើងស្បែក' : 'Sneakers, Loafers & Leather Boots',
                    accessories: lang === 'km' ? 'កាបូប ខ្សែក្រវាត់ និងគ្រឿងអលង្ការ' : 'Handbags, Belts & Everyday Jewelry',
                    sale: lang === 'km' ? 'ការបញ្ចុះតម្លៃពិសេសរហូតដល់ ៥០%' : 'Limited Time Deals up to 50% Off',
                  };
                  const subCats = categoriesByPage[c.key] || [];
                  const hasSubCats = subCats.length > 0;
                  const isExpanded = Boolean(mobileExpandedPages[c.key]);
                  const isActive = activeCategory === c.key && !selectedSubCategory;

                  return (
                    <div key={c.key} className="mobile-drawer-page-group">
                      <div className={`mobile-drawer-category-item ${isActive ? 'is-active' : ''}`} style={{ display: 'flex', alignItems: 'center' }}>
                        <div
                          style={{ display: 'flex', alignItems: 'center', flexGrow: 1, cursor: 'pointer' }}
                          onClick={() => {
                            setSelectedSubCategory(null);
                            handleSelectCategory(c.key);
                            setMobileCategoryMenuOpen(false);
                          }}
                        >
                          <span className="mobile-drawer-item-icon">{iconsMap[c.key] || '🛍️'}</span>
                          <div className="mobile-drawer-item-text">
                            <span className="mobile-drawer-item-title">{c.label}</span>
                            <span className="mobile-drawer-item-sub">{subLabels[c.key]}</span>
                          </div>
                        </div>

                        {hasSubCats && (
                          <button
                            type="button"
                            className={`mobile-drawer-expand-btn ${isExpanded ? 'is-expanded' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setMobileExpandedPages((prev) => ({ ...prev, [c.key]: !prev[c.key] }));
                            }}
                            aria-label={`Expand ${c.label} categories`}
                          >
                            ▾
                          </button>
                        )}
                      </div>

                      {hasSubCats && isExpanded && (
                        <div className="mobile-drawer-subcats-list">
                          {subCats.map((sub) => {
                            const isSubActive = selectedSubCategory === sub.NameCategory && activeCategory === c.key;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                className={`mobile-drawer-subcat-btn ${isSubActive ? 'is-active' : ''}`}
                                onClick={() => {
                                  setActiveCategory(c.key);
                                  setSelectedSubCategory(sub.NameCategory);
                                  setMobileCategoryMenuOpen(false);
                                  setTimeout(() => {
                                    if (shopSectionRef.current) {
                                      shopSectionRef.current.scrollIntoView({ behavior: 'smooth' });
                                    }
                                  }, 120);
                                }}
                              >
                                <span style={{ fontSize: 16 }}>{sub.icon || '🏷️'}</span>
                                <div style={{ textAlign: 'left', flexGrow: 1 }}>
                                  <div style={{ fontWeight: 700, fontSize: 13, color: isSubActive ? 'var(--accent, #c5a059)' : 'var(--text-primary)' }}>
                                    {lang === 'km' && sub.NameCategoryKm ? sub.NameCategoryKm : sub.NameCategory}
                                  </div>
                                </div>
                                <span style={{ fontSize: 11, opacity: 0.6 }}>→</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mobile-drawer-divider" />

              {/* Quick Services & Links */}
              <div className="mobile-drawer-section-label">
                <span>{lang === 'km' ? 'សេវាកម្ម & ព័ត៌មាន' : 'SERVICES & INFO'}</span>
              </div>

              <div className="mobile-drawer-perks">
                <div className="mobile-drawer-perk-card">
                  <span className="perk-emoji">🚀</span>
                  <div>
                    <strong>{lang === 'km' ? 'ដឹកជញ្ជូនរហ័សភ្នំពេញ' : 'Express Delivery'}</strong>
                    <p>{lang === 'km' ? 'ឥតគិតថ្លៃសម្រាប់ទំនិញចាប់ពី $50 ឡើង' : 'Free shipping for orders over $50'}</p>
                  </div>
                </div>

                <div className="mobile-drawer-perk-card">
                  <span className="perk-emoji">💵</span>
                  <div>
                    <strong>{lang === 'km' ? 'ទូទាត់ពេលទទួលទំនិញ' : 'Cash on Delivery'}</strong>
                    <p>{lang === 'km' ? 'ពិនិត្យមើលទំនិញសិនទើបប្រគល់ប្រាក់' : 'Inspect parcel before paying cash'}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mobile-drawer-footer">
              <span>© {new Date().getFullYear()} {lang === 'km' ? 'ហាងម៉ូដ Fashion Store · រាជធានីភ្នំពេញ' : 'Fashion Store · Phnom Penh, Cambodia'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

