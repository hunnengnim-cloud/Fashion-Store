import React, { useEffect, useMemo, useState } from 'react';
import {
  addToCart,
  api,
  formatKHR,
  formatUSD,
  generateOrderNumber,
  getLang,
  getProducts,
  getOrders,
  getToken,
  getUser,
  isAdminUser,
  notify,
  ORDER_ITEM_FALLBACK_IMAGE,
  saveCart,
  saveOrders,
  saveProducts,
  saveWishlist,
  updateCartProductImage,
} from '../lib/store';
import cambodiaAdminLocations from '../lib/cambodia-admin-locations.json';
import { STOREFRONT_T } from '../lib/storefrontTranslations';
import { getProductSizeGroups } from '../lib/productSizes';
import { getProductCoverImage, normalizeProductImages } from '../lib/productImages';
import { BagIcon, HeartIcon } from './Icons';

/* ── 1. Search Modal ─────────────────────────────────────── */
export function SearchModal({ open, products, onClose, onSelectProduct, lang: propLang }) {
  const lang = propLang || getLang();
  const t = STOREFRONT_T[lang]?.searchModal || STOREFRONT_T.km.searchModal;
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const visibleCatalog = products.filter((p) => !p.status || p.status === 'active' || p.status === 'out_of_stock');
  const matches = q
    ? visibleCatalog.filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          p.brand?.toLowerCase().includes(q) ||
          p.cat?.toLowerCase().includes(q) ||
          p.sku?.toLowerCase().includes(q)
      )
    : visibleCatalog.slice(0, 8);

  return (
    <div
      className="modal-overlay open"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: 640 }}>
        <div className="modal-header">
          <h3 style={{ margin: 0, fontSize: 18 }}>{t.title}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <input
            type="search"
            className="form-control"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.placeholder}
            style={{ marginBottom: 16 }}
          />
          {!matches.length ? (
            <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-secondary)' }}>
              <div style={{ fontSize: 34, marginBottom: 8 }}>🔎</div>
              <div style={{ fontWeight: 600 }}>{t.noResults}</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 400, overflowY: 'auto' }}>
              {matches.map((p) => {
                const pid = p.id ?? p.sku;
                return (
                  <div
                    key={pid}
                    className="search-result-item"
                    onClick={() => {
                      onClose();
                      onSelectProduct(p);
                    }}
                  >
                    <img src={getProductCoverImage(p)} alt={p.name} className="search-result-img" />
                    <div className="search-result-info">
                      <div className="search-result-brand">
                        {p.brand || 'Fashion Store KH'} · {p.cat || p.category}
                      </div>
                      <div className="search-result-title">{p.name}</div>
                      <div className="search-result-price">
                        {formatUSD(p.sale_price || p.price)}{' '}
                        {p.sale_price ? (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                            {formatUSD(p.price)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(p, 1, p.sizes?.[0] || 'M');
                        notify(lang === 'km' ? `បានបន្ថែម "${p.name}" ទៅក្នុងកន្ត្រក! 🛍` : `Added "${p.name}" to your bag! 🛍`, 'success', 2400);
                        onClose();
                      }}
                    >
                      + {lang === 'km' ? 'បន្ថែម' : 'Add'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Category Helper for Luxury Quick View ─────────────────── */
function getCatLabel(cat, lang) {
  if (!cat) return '';
  if (lang !== 'km') return cat;
  const c = String(cat).toLowerCase().trim();
  if (c.includes("women") || c.includes("នារី")) return 'នារី';
  if (c.includes("men") || c.includes("បុរស")) return 'បុរស';
  if (c.includes("kid") || c.includes("កុមារ")) return 'កុមារ';
  if (c.includes("shoe") || c.includes("ស្បែកជើង")) return 'ស្បែកជើង';
  if (c.includes("accessor") || c.includes("តុបតែង")) return 'គ្រឿងតុបតែង';
  if (c.includes("dress") || c.includes("រ៉ូប")) return 'រ៉ូបនារី';
  if (c.includes("shirt") || c.includes("អាវ")) return 'អាវ';
  if (c.includes("jacket") || c.includes("អាវធំ")) return 'អាវក្រៅ';
  return cat;
}

/* ── 2. Quick View Modal ─────────────────────────────────── */
export function QuickViewModal({ product, isWishlisted, onToggleWishlist, onClose, lang: propLang }) {
  const lang = propLang || getLang();
  const t = STOREFRONT_T[lang]?.quickViewModal || STOREFRONT_T.km.quickViewModal;
  const [size, setSize] = useState('M');
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState('');

  useEffect(() => {
    if (product) {
      const firstSize = getProductSizeGroups(product)[0]?.selected?.[0] || '';
      setSize(firstSize);
      setQty(1);
      setActiveImage(normalizeProductImages(product)[0]?.url || product.image || '');
    }
  }, [product]);

  if (!product) return null;

  const activePrice = product.sale_price || product.price;
  const sizeGroups = getProductSizeGroups(product);
  const productImages = normalizeProductImages(product);

  return (
    <div
      className="modal-overlay open qv-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal modal-lg qv-modal-card">
        {/* Sleek Minimalist Header */}
        <div className="qv-modal-header">
          <div className="qv-header-tag-pill">
            <span className="qv-sparkle">✨</span>
            <span className="qv-header-tag">{lang === 'km' ? 'ព័ត៌មានលម្អិតរហ័ស' : 'QUICK VIEW'}</span>
            <span className="qv-header-tag-dot">•</span>
            <span className="qv-header-brand">{product.brand || 'Fashion Store KH'}</span>
          </div>
          <button type="button" className="qv-close-btn" onClick={onClose} aria-label={lang === 'km' ? 'បិទ' : 'Close'}>
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="modal-body qv-modal-body">
          <div className="qv-grid">
            {/* Left Image Showcase */}
            <div className="qv-gallery-col">
              <div className="qv-img-frame">
                <img src={activeImage || product.image} alt={product.name} className="qv-img-luxury" />
                {product.sale_price ? (
                  <span className="qv-sale-ribbon">
                    🔥 {lang === 'km' ? 'បញ្ចុះតម្លៃពិសេស' : 'SPECIAL SALE'}
                  </span>
                ) : null}
                <div className="qv-sku-chip">
                  <span>SKU: {product.sku || 'CS-FSH-001'}</span>
                </div>
              </div>
            </div>

            {/* Right Details */}
            <div className="qv-info-col">
              <div className="qv-info-scroll-wrap">
                <div className="qv-brand-row">
                  <span className="qv-brand-capsule">
                    🏷️ {product.brand || 'Fashion Store KH'}
                  </span>
                  {(product.cat || product.category) && (
                    <span className="qv-cat-capsule">
                      {getCatLabel(product.cat || product.category, lang)}
                    </span>
                  )}
                </div>

                <h2 className="qv-product-title">{product.name}</h2>

                {/* Rating & Reviews */}
                <div className="qv-rating-row">
                  <span className="qv-stars">★★★★★</span>
                  <span className="qv-rating-num">{product.rating || '4.9'}</span>
                  <span className="qv-review-count">
                    ({product.reviews || 38} {lang === 'km' ? 'មតិយោបល់អតិថិជន' : 'customer reviews'})
                  </span>
                </div>

                {/* Pricing Box */}
                <div className="qv-pricing-card">
                  <div className="qv-price-usd-row">
                    <span className="qv-price-usd">{formatUSD(activePrice)}</span>
                    {product.sale_price ? (
                      <span className="qv-price-original">{formatUSD(product.price)}</span>
                    ) : null}
                    {product.sale_price ? (
                      <span className="qv-discount-pill">
                        -{Math.round(((product.price - product.sale_price) / product.price) * 100)}%
                      </span>
                    ) : null}
                  </div>
                  <div className="qv-price-khr-pill">
                    <span>🇰🇭</span> <strong>{formatKHR(activePrice)}</strong>
                  </div>
                </div>

                {/* Description */}
                <p className="qv-description">
                  {product.desc || product.description || ''}
                </p>

                {/* Size Selector */}
                {sizeGroups.length > 0 && (
                  <div className="qv-selector-block">
                    <div className="qv-selector-header">
                      <span className="qv-selector-label">{lang === 'km' ? 'ជ្រើសរើសទំហំ' : 'SELECT SIZE'}:</span>
                      <strong className="qv-selector-current">{size}</strong>
                    </div>
                    {sizeGroups.map((group) => (
                      <div key={group.id} className="qv-size-group">
                        <span className="qv-size-group-label">{group.label}</span>
                        <div className="qv-pills-row">
                          {group.selected.map((value) => (
                            <button
                              key={`${group.id}:${value}`}
                              type="button"
                              className={`qv-pill-choice ${size === value ? 'is-active' : ''}`}
                              onClick={() => setSize(value)}
                            >
                              {value}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {productImages.length > 1 && (
                  <div className="qv-image-thumbnails">
                    {productImages.map((image, index) => (
                      <button
                        key={`${image.url}-${index}`}
                        type="button"
                        className={activeImage === image.url ? 'is-active' : ''}
                        onClick={() => {
                          setActiveImage(image.url);
                          updateCartProductImage(product, image.url);
                        }}
                        aria-label={`${lang === 'km' ? 'រូបភាព' : 'Image'} ${index + 1}`}
                      >
                        <img src={image.url} alt="" />
                      </button>
                    ))}
                  </div>
                )}

              </div>

              {/* Bottom Action Footer */}
              <div className="qv-footer-wrap">
                <div className="qv-action-buttons-row">
                  {/* Quantity Stepper */}
                  <div className="qv-qty-pill">
                    <button
                      type="button"
                      className="qv-qty-step-btn"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="qv-qty-display">{qty}</span>
                    <button
                      type="button"
                      className="qv-qty-step-btn"
                      onClick={() => setQty((q) => q + 1)}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>

                  {/* Add to Bag Button */}
                  <button
                    type="button"
                    className="qv-add-bag-pill"
                    onClick={() => {
                      addToCart(product, qty, size, 'Default', activeImage || product.image);
                      notify(
                        lang === 'km'
                          ? `បានបន្ថែម ${qty}x "${product.name}" (${size}) ចូលកន្ត្រក! 🛍`
                          : `Added ${qty}x "${product.name}" (${size}) to your bag! 🛍`,
                        'success',
                        2600
                      );
                      onClose();
                    }}
                  >
                    <BagIcon size={18} />
                    <span>{lang === 'km' ? 'ដាក់ចូលកន្ត្រក' : 'ADD TO BAG'}</span>
                  </button>

                  {/* Wishlist Button */}
                  <button
                    type="button"
                    className={`qv-wishlist-pill ${isWishlisted ? 'is-active' : ''}`}
                    onClick={() => onToggleWishlist(product)}
                    title={lang === 'km' ? 'បញ្ជីប្រាថ្នា' : 'Wishlist'}
                    aria-label={lang === 'km' ? 'បញ្ជីប្រាថ្នា' : 'Wishlist'}
                  >
                    <HeartIcon size={20} filled={isWishlisted} />
                  </button>
                </div>

                {/* Trust Perks Row */}
                <div className="qv-perks-row">
                  <span className="qv-perk-badge">🚀 {lang === 'km' ? 'ដឹកជញ្ជូនឥតគិតថ្លៃ > $50' : 'Free delivery > $50'}</span>
                  <span className="qv-perk-badge">🔄 {lang === 'km' ? 'ប្ដូរទំនិញក្នុង ៣០ ថ្ងៃ' : '30-Day Returns'}</span>
                  <span className="qv-perk-badge">🇰🇭 {lang === 'km' ? 'Bakong KHQR & COD' : 'Bakong & COD'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── 3. Cart Drawer ──────────────────────────────────────── */
export function CartDrawer({ open, items, onClose, onCheckout, lang: propLang }) {
  const lang = propLang || getLang();
  const t = STOREFRONT_T[lang]?.cartModal || STOREFRONT_T.km.cartModal;
  const cartUser = getUser();
  const canCheckout = Boolean(cartUser && !isAdminUser(cartUser) && getToken());
  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + Number(i.sale_price || i.price || 0) * (i.qty || 1), 0);
  const totalItemCount = items.reduce((s, i) => s + (i.qty || 1), 0);
  const freeShippingThreshold = 50;
  const remaining = Math.max(0, freeShippingThreshold - subtotal);
  const progress = Math.min(100, (subtotal / freeShippingThreshold) * 100);
  const shippingFee = subtotal >= freeShippingThreshold ? 0 : (items.length > 0 ? 2.5 : 0);
  const finalTotal = subtotal + shippingFee;

  const changeQty = (idx, delta) => {
    const next = [...items];
    const q = (next[idx].qty || 1) + delta;
    if (q <= 0) next.splice(idx, 1);
    else next[idx] = { ...next[idx], qty: q };
    saveCart(next);
  };

  return (
    <div
      className="drawer-overlay open luxury-drawer-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer open luxury-cart-drawer">
        {/* Luxury Header */}
        <div className="drawer-header luxury-cart-header">
          <div className="luxury-cart-title-wrap">
            <span className="luxury-cart-icon">🛍️</span>
            <div>
              <h3 className="luxury-cart-title">{t.title}</h3>
              <span className="luxury-cart-count-badge">
                {totalItemCount} {lang === 'km' ? 'មុខទំនិញ' : (totalItemCount === 1 ? 'item' : 'items')}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="luxury-drawer-close-btn"
            onClick={onClose}
            aria-label="Close cart drawer"
          >
            ✕
          </button>
        </div>

        {/* Luxury Free Shipping Milestone Banner */}
        <div className="luxury-shipping-meter">
          <div className="luxury-shipping-meter-head">
            <span className="luxury-shipping-icon">{remaining > 0 ? '🚚' : '🎉'}</span>
            <span className="luxury-shipping-text">
              {remaining > 0
                ? (lang === 'km' ? `បន្ថែម ${formatUSD(remaining)} ទៀត ដើម្បីទទួលបានការដឹកជញ្ជូនឥតគិតថ្លៃ!` : `Add ${formatUSD(remaining)} more for FREE Express Shipping!`)
                : (lang === 'km' ? 'ទទួលបានការដឹកជញ្ជូនឥតគិតថ្លៃទូទាំងប្រទេស! 🎉' : 'Unlocked FREE Express Shipping! 🎉')}
            </span>
          </div>
          <div className="luxury-shipping-progress-track">
            <div
              className={`luxury-shipping-progress-fill ${progress >= 100 ? 'is-complete' : ''}`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Drawer Body with Luxury Item Cards */}
        <div className="drawer-body luxury-cart-body">
          {!items.length ? (
            <div className="luxury-cart-empty">
              <div className="luxury-cart-empty-icon">🛍️</div>
              <div className="luxury-cart-empty-title">{t.emptyTitle}</div>
              <div className="luxury-cart-empty-sub">{t.emptySub}</div>
              <button type="button" className="luxury-cart-empty-shop-btn" onClick={onClose}>
                {lang === 'km' ? 'ចាប់ផ្តើមទិញទំនិញឥឡូវនេះ ✨' : 'Explore Collections ✨'}
              </button>
            </div>
          ) : (
            <>
              <div className="luxury-cart-items-list">
                {items.map((item, idx) => {
                  const unitPrice = Number(item.sale_price || item.price || 0);
                  const itemTotal = unitPrice * (item.qty || 1);
                  return (
                    <div key={`${item.id}-${item.size}-${idx}`} className="luxury-cart-item-card">
                      <div className="luxury-cart-item-media">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="luxury-cart-item-img"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&q=80';
                          }}
                        />
                      </div>
                      <div className="luxury-cart-item-content">
                        <div className="luxury-cart-item-top">
                          <div className="luxury-cart-item-title" title={item.name}>{item.name}</div>
                          <button
                            type="button"
                            className="luxury-cart-item-remove-btn"
                            onClick={() => changeQty(idx, -999)}
                            title={lang === 'km' ? 'លុបចេញ' : 'Remove'}
                            aria-label={lang === 'km' ? 'លុបចេញ' : 'Remove'}
                          >
                            ✕
                          </button>
                        </div>

                        <div className="luxury-cart-item-meta-strip">
                          {item.size && (
                            <span className="luxury-cart-chip">
                              {lang === 'km' ? 'ទំហំ' : 'Size'}: {item.size}
                            </span>
                          )}
                        </div>

                        <div className="luxury-cart-item-bottom">
                          <div className="luxury-cart-item-price-wrap">
                            <span className="luxury-cart-item-price">{formatUSD(itemTotal)}</span>
                            {(item.qty || 1) > 1 && (
                              <span className="luxury-cart-item-unit-price">
                                ({formatUSD(unitPrice)} / {lang === 'km' ? 'មួយ' : 'ea'})
                              </span>
                            )}
                          </div>

                          <div className="luxury-qty-stepper">
                            <button
                              type="button"
                              className="luxury-qty-btn"
                              onClick={() => changeQty(idx, -1)}
                              aria-label="Decrease quantity"
                            >
                              −
                            </button>
                            <span className="luxury-qty-val">{item.qty || 1}</span>
                            <button
                              type="button"
                              className="luxury-qty-btn"
                              onClick={() => changeQty(idx, 1)}
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Luxury Storefront Trust Highlights (Fills whitespace gorgeously) */}
              <div className="luxury-cart-perks-box">
                <div className="luxury-cart-perk-row">
                  <span className="luxury-cart-perk-icon">⚡</span>
                  <div className="luxury-cart-perk-info">
                    <strong>{lang === 'km' ? 'ដឹកជញ្ជូនរហ័ស 24 ម៉ោង' : 'Express Delivery'}</strong>
                    <p>{lang === 'km' ? 'ដឹកជូនដល់ផ្ទះទូទាំង 25 ខេត្ត/ក្រុង' : 'Fast door-to-door shipping in Cambodia'}</p>
                  </div>
                </div>
                <div className="luxury-cart-perk-row">
                  <span className="luxury-cart-perk-icon">🛡️</span>
                  <div className="luxury-cart-perk-info">
                    <strong>{lang === 'km' ? 'ការទូទាត់សុវត្ថិភាព 100%' : '100% Safe Payments'}</strong>
                    <p>{lang === 'km' ? 'KHQR · Visa / Master · COD' : 'KHQR · Visa / Master · COD'}</p>
                  </div>
                </div>
                <div className="luxury-cart-perk-row">
                  <span className="luxury-cart-perk-icon">✨</span>
                  <div className="luxury-cart-perk-info">
                    <strong>{lang === 'km' ? 'ទំនិញគុណភាពពិត 100%' : 'Authentic Premium Quality'}</strong>
                    <p>{lang === 'km' ? 'ប្តូរទំហំដោយមិនគិតថ្លៃក្នុង 7 ថ្ងៃ' : 'Easy 7-day size exchange guarantee'}</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Luxury Footer & Checkout */}
        {items.length > 0 && (
          <div className="drawer-footer luxury-cart-footer">
            <div className="luxury-cart-summary-block">
              <div className="luxury-cart-summary-row">
                <span className="luxury-cart-summary-label">{t.subtotal}</span>
                <span className="luxury-cart-summary-val">{formatUSD(subtotal)}</span>
              </div>
              <div className="luxury-cart-summary-row">
                <span className="luxury-cart-summary-label">{lang === 'km' ? 'ការដឹកជញ្ជូន' : 'Shipping'}</span>
                <span className={`luxury-cart-shipping-chip ${shippingFee === 0 ? 'is-free' : ''}`}>
                  {shippingFee === 0
                    ? (lang === 'km' ? 'ឥតគិតថ្លៃ (FREE) ✨' : 'FREE ✨')
                    : formatUSD(shippingFee)}
                </span>
              </div>
              <div className="luxury-cart-summary-divider" />
              <div className="luxury-cart-summary-row is-total">
                <div>
                  <span className="luxury-cart-total-label">{lang === 'km' ? 'សរុបចុងក្រោយ' : 'Final Total'}</span>
                  <div className="luxury-cart-total-khr">
                    {lang === 'km' ? 'ប្រហាក់ប្រហែល' : 'Approx.'} {formatKHR(finalTotal)}
                  </div>
                </div>
                <span className="luxury-cart-total-val">{formatUSD(finalTotal)}</span>
              </div>
            </div>

            <button type="button" className="luxury-cart-checkout-btn" onClick={onCheckout}>
              <span>{canCheckout ? t.checkoutBtn : (lang === 'km' ? 'ចូលគណនីដើម្បីទិញ' : 'Sign in to Checkout')}</span>
              <span className="luxury-checkout-arrow">→</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── 4. Wishlist Drawer ──────────────────────────────────── */
export function WishlistDrawer({ open, items, onClose, lang: propLang }) {
  const lang = propLang || getLang();
  const t = STOREFRONT_T[lang]?.wishlistModal || STOREFRONT_T.km.wishlistModal;
  if (!open) return null;

  const moveOne = (item) => {
    addToCart(item, 1, item.sizes?.[0] || 'M');
    saveWishlist(items.filter((i) => !(i.id == item.id || (i.sku && i.sku === item.sku))));
    notify(lang === 'km' ? `បានដាក់ "${item.name}" ចូលកន្ត្រក! 🛍` : `Moved "${item.name}" to your bag! 🛍`, 'success', 2200);
  };

  const moveAll = () => {
    items.forEach((item) => addToCart(item, 1, item.sizes?.[0] || 'M'));
    saveWishlist([]);
    notify(lang === 'km' ? `បានដាក់ ${items.length} មុខទំនិញចូលកន្ត្រក! 🛍` : `Moved ${items.length} wishlist item(s) to your bag! 🛍`, 'success', 2400);
  };

  return (
    <div
      className="drawer-overlay open luxury-drawer-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer open luxury-cart-drawer">
        <div className="drawer-header luxury-cart-header">
          <div className="luxury-cart-title-wrap">
            <span className="luxury-cart-icon">🤍</span>
            <div>
              <h3 className="luxury-cart-title">{t.title}</h3>
              <span className="luxury-cart-count-badge">
                {items.length} {lang === 'km' ? 'មុខទំនិញ' : (items.length === 1 ? 'item' : 'items')}
              </span>
            </div>
          </div>
          <button type="button" className="luxury-drawer-close-btn" onClick={onClose} aria-label="Close wishlist">
            ✕
          </button>
        </div>

        <div className="drawer-body luxury-cart-body">
          {!items.length ? (
            <div className="luxury-cart-empty">
              <div className="luxury-cart-empty-icon">🤍</div>
              <div className="luxury-cart-empty-title">{t.emptyTitle}</div>
              <div className="luxury-cart-empty-sub">{t.emptySub}</div>
              <button type="button" className="luxury-cart-empty-shop-btn" onClick={onClose}>
                {lang === 'km' ? 'ស្វែងរកទំនិញពេញចិត្ត ✨' : 'Browse Products ✨'}
              </button>
            </div>
          ) : (
            <div className="luxury-cart-items-list">
              {items.map((item) => (
                <div key={item.id ?? item.sku} className="luxury-cart-item-card">
                  <div className="luxury-cart-item-media">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="luxury-cart-item-img"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&q=80';
                      }}
                    />
                  </div>
                  <div className="luxury-cart-item-content">
                    <div className="luxury-cart-item-top">
                      <div className="luxury-cart-item-title" title={item.name}>{item.name}</div>
                      <button
                        type="button"
                        className="luxury-cart-item-remove-btn"
                        onClick={() => saveWishlist(items.filter((i) => i.id !== item.id))}
                        title={t.remove}
                        aria-label={t.remove}
                      >
                        ✕
                      </button>
                    </div>
                    <div className="luxury-cart-item-bottom" style={{ marginTop: 8 }}>
                      <span className="luxury-cart-item-price">{formatUSD(item.sale_price || item.price)}</span>
                      <button
                        type="button"
                        className="luxury-wishlist-add-btn"
                        onClick={() => moveOne(item)}
                      >
                        + {lang === 'km' ? 'ដាក់ចូលកន្ត្រក' : 'Add to Bag'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-footer luxury-cart-footer">
            <button type="button" className="luxury-cart-checkout-btn" onClick={moveAll}>
              <span>{lang === 'km' ? 'ដាក់ទាំងអស់ចូលក្នុងកន្ត្រក 🛍' : 'Move All to Bag 🛍'}</span>
              <span className="luxury-checkout-arrow">→</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Celebratory Payment Success Audio (Web Audio Chime + AI Voice TTS) ──
export function playPaymentSuccessSoundAndVoice(lang = 'km', amount = 0, isCod = false) {
  // 1. Crystal clear luxury celebratory chime chord using Web Audio API
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      // Melodic celebratory arpeggio: C5 (523Hz), E5 (659Hz), G5 (784Hz), C6 (1046Hz), sparkle C7 (2093Hz)
      const notes = [
        { freq: 523.25, time: 0, dur: 0.32, gain: 0.22 },
        { freq: 659.25, time: 0.09, dur: 0.34, gain: 0.25 },
        { freq: 783.99, time: 0.18, dur: 0.4, gain: 0.28 },
        { freq: 1046.5, time: 0.28, dur: 0.65, gain: 0.32 },
        { freq: 2093.0, time: 0.38, dur: 0.85, gain: 0.2 },
      ];

      notes.forEach(({ freq, time, dur, gain }) => {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + time);

        gainNode.gain.setValueAtTime(0, ctx.currentTime + time);
        gainNode.gain.linearRampToValueAtTime(gain, ctx.currentTime + time + 0.015);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + time + dur);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(ctx.currentTime + time);
        osc.stop(ctx.currentTime + time + dur + 0.05);
      });
    }
  } catch (err) {
    console.warn('AudioContext chime error:', err);
  }

  // 2. AI Voice speech synthesis
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();

      const isKhmer = lang === 'km';
      const speechText = isKhmer
        ? isCod
          ? 'ការបញ្ជាទិញទទួលបានជោគជ័យ! សូមអរគុណសម្រាប់ការទិញទំនិញនៅ Fashion Store'
          : 'ការទូទាត់ប្រាក់តាម Bakong KHQR បានជោគជ័យ! សូមអរគុណសម្រាប់ការទិញទំនិញនៅ Fashion Store'
        : isCod
          ? 'Order placed successfully! Thank you for shopping with Fashion Store!'
          : 'Bakong KHQR payment successful! Thank you for shopping with Fashion Store!';

      const utterance = new SpeechSynthesisUtterance(speechText);
      utterance.rate = 0.95;
      utterance.pitch = 1.05;
      utterance.volume = 1.0;

      const voices = window.speechSynthesis.getVoices() || [];
      if (isKhmer) {
        const kmVoice = voices.find(
          (v) => v.lang && (v.lang.toLowerCase().includes('km') || v.lang.toLowerCase().includes('kh'))
        );
        if (kmVoice) {
          utterance.voice = kmVoice;
          utterance.lang = kmVoice.lang;
        } else {
          // If browser has no native Khmer TTS engine, speak in warm natural English so user always hears AI voice
          utterance.text = isCod
            ? 'Order placed successfully! Thank you for shopping with Fashion Store.'
            : 'Payment successful! Thank you for shopping with Fashion Store.';
          utterance.lang = 'en-US';
          const engVoice = voices.find(
            (v) =>
              v.lang &&
              v.lang.startsWith('en') &&
              (v.name.includes('Natural') ||
                v.name.includes('Google') ||
                v.name.includes('Samantha') ||
                v.name.includes('Jenny') ||
                v.name.includes('Victoria'))
          );
          if (engVoice) utterance.voice = engVoice;
        }
      } else {
        utterance.lang = 'en-US';
        const engVoice = voices.find(
          (v) =>
            v.lang &&
            v.lang.startsWith('en') &&
            (v.name.includes('Natural') ||
              v.name.includes('Google') ||
              v.name.includes('Samantha') ||
              v.name.includes('Jenny'))
        );
        if (engVoice) utterance.voice = engVoice;
      }

      setTimeout(() => {
        window.speechSynthesis.speak(utterance);
      }, 300);
    }
  } catch (err) {
    console.warn('SpeechSynthesis error:', err);
  }
}

/* ── Cambodia Provinces & Location Validation Data ── */
export const CAMBODIA_PROVINCES = [
  { id: 'phnom_penh', nameKm: 'រាជធានីភ្នំពេញ', nameEn: 'Phnom Penh', lat: 11.5564, lng: 104.9282 },
  { id: 'kandal', nameKm: 'ខេត្តកណ្តាល', nameEn: 'Kandal', lat: 11.4552, lng: 105.0000 },
  { id: 'siem_reap', nameKm: 'ខេត្តសៀមរាប', nameEn: 'Siem Reap', lat: 13.3671, lng: 103.8448 },
  { id: 'battambang', nameKm: 'ខេត្តបាត់ដំបង', nameEn: 'Battambang', lat: 13.0957, lng: 103.2022 },
  { id: 'preah_sihanouk', nameKm: 'ខេត្តព្រះសីហនុ', nameEn: 'Preah Sihanouk (Sihanoukville)', lat: 10.6275, lng: 103.5221 },
  { id: 'kampot', nameKm: 'ខេត្តកំពត', nameEn: 'Kampot', lat: 10.6104, lng: 104.1818 },
  { id: 'banteay_meanchey', nameKm: 'ខេត្តបន្ទាយមានជ័យ', nameEn: 'Banteay Meanchey', lat: 13.5859, lng: 102.9737 },
  { id: 'kampong_cham', nameKm: 'ខេត្តកំពង់ចាម', nameEn: 'Kampong Cham', lat: 11.9924, lng: 105.4635 },
  { id: 'kampong_chhnang', nameKm: 'ខេត្តកំពង់ឆ្នាំង', nameEn: 'Kampong Chhnang', lat: 12.2500, lng: 104.6667 },
  { id: 'kampong_speu', nameKm: 'ខេត្តកំពង់ស្ពឺ', nameEn: 'Kampong Speu', lat: 11.4533, lng: 104.5209 },
  { id: 'kampong_thom', nameKm: 'ខេត្តកំពង់ធំ', nameEn: 'Kampong Thom', lat: 12.7111, lng: 104.8887 },
  { id: 'kep', nameKm: 'ខេត្តកែប', nameEn: 'Kep', lat: 10.4828, lng: 104.2949 },
  { id: 'koh_kong', nameKm: 'ខេត្តកោះកុង', nameEn: 'Koh Kong', lat: 11.6153, lng: 102.9838 },
  { id: 'kratie', nameKm: 'ខេត្តក្រចេះ', nameEn: 'Kratie', lat: 12.4881, lng: 106.0188 },
  { id: 'mondulkiri', nameKm: 'ខេត្តមណ្ឌលគិរី', nameEn: 'Mondulkiri', lat: 12.4558, lng: 107.1878 },
  { id: 'oddar_meanchey', nameKm: 'ខេត្តឧត្តរមានជ័យ', nameEn: 'Oddar Meanchey', lat: 14.1783, lng: 103.5176 },
  { id: 'pailin', nameKm: 'ខេត្តប៉ៃលិន', nameEn: 'Pailin', lat: 12.8489, lng: 102.6093 },
  { id: 'preah_vihear', nameKm: 'ខេត្តព្រះវិហារ', nameEn: 'Preah Vihear', lat: 13.8073, lng: 104.9805 },
  { id: 'prey_veng', nameKm: 'ខេត្តព្រៃវែង', nameEn: 'Prey Veng', lat: 11.4851, lng: 105.3253 },
  { id: 'pursat', nameKm: 'ខេត្តពោធិ៍សាត់', nameEn: 'Pursat', lat: 12.5388, lng: 103.9192 },
  { id: 'ratanakiri', nameKm: 'ខេត្តរតនគិរី', nameEn: 'Ratanakiri', lat: 13.7394, lng: 106.9873 },
  { id: 'stung_treng', nameKm: 'ខេត្តស្ទឹងត្រែង', nameEn: 'Stung Treng', lat: 13.5259, lng: 105.9683 },
  { id: 'svay_rieng', nameKm: 'ខេត្តស្វាយរៀង', nameEn: 'Svay Rieng', lat: 11.0879, lng: 105.7993 },
  { id: 'takeo', nameKm: 'ខេត្តតាកែវ', nameEn: 'Takeo', lat: 10.9908, lng: 104.7849 },
  { id: 'tboung_khmum', nameKm: 'ខេត្តត្បូងឃ្មុំ', nameEn: 'Tboung Khmum', lat: 11.8891, lng: 105.6593 },
];

const CAMBODIA_ADMIN_LOCATIONS_BY_PROVINCE = new Map(
  cambodiaAdminLocations.provinces.map((province) => [province.provinceId, province])
);

export const POPULAR_CAMBODIA_CHIPS = [
  { labelKm: 'បឹងកេងកង', labelEn: 'BKK1', provinceId: 'phnom_penh', value: 'BKK1, Khan Chamkarmon, Phnom Penh, Cambodia', lat: 11.5524, lng: 104.9254 },
  { labelKm: 'ទួលគោក', labelEn: 'Toul Kork', provinceId: 'phnom_penh', value: 'Toul Kork, Phnom Penh, Cambodia', lat: 11.5739, lng: 104.8973 },
  { labelKm: 'ដូនពេញ', labelEn: 'Daun Penh', provinceId: 'phnom_penh', value: 'Daun Penh, Phnom Penh, Cambodia', lat: 11.5714, lng: 104.9282 },
  { labelKm: 'សែនសុខ', labelEn: 'Sen Sok', provinceId: 'phnom_penh', value: 'Sen Sok, Phnom Penh, Cambodia', lat: 11.5898, lng: 104.8726 },
  { labelKm: 'ជ្រោយចង្វារ', labelEn: 'Chroy Changvar', provinceId: 'phnom_penh', value: 'Chroy Changvar, Phnom Penh, Cambodia', lat: 11.5951, lng: 104.9366 },
  { labelKm: 'ចំការមន', labelEn: 'Chamkarmon', provinceId: 'phnom_penh', value: 'Chamkarmon, Phnom Penh, Cambodia', lat: 11.5385, lng: 104.9282 },
  { labelKm: 'សៀមរាប', labelEn: 'Siem Reap', provinceId: 'siem_reap', value: 'Siem Reap City, Cambodia', lat: 13.3671, lng: 103.8448 },
  { labelKm: 'បាត់ដំបង', labelEn: 'Battambang', provinceId: 'battambang', value: 'Battambang City, Cambodia', lat: 13.0957, lng: 103.2022 },
  { labelKm: 'កំពង់សោម', labelEn: 'Sihanoukville', provinceId: 'preah_sihanouk', value: 'Sihanoukville, Cambodia', lat: 10.6275, lng: 103.5221 },
  { labelKm: 'កំពត', labelEn: 'Kampot', provinceId: 'kampot', value: 'Kampot City, Cambodia', lat: 10.6104, lng: 104.1818 },
];

export function isLocationInCambodia(addressText, coords) {
  // 1. If GPS coordinates are provided, check geographic bounding box of Cambodia
  if (coords && typeof coords.lat === 'number' && typeof coords.lng === 'number') {
    const isWithinBounds =
      coords.lat >= 9.5 && coords.lat <= 15.0 &&
      coords.lng >= 102.0 && coords.lng <= 108.0;
    if (!isWithinBounds) return false;
  }

  if (!addressText || typeof addressText !== 'string' || !addressText.trim()) {
    return false;
  }

  const lower = addressText.toLowerCase();

  // Explicit foreign indicators without Cambodia
  const foreignCountries = [
    'thailand', 'bangkok', 'vietnam', 'hanoi', 'ho chi minh', 'saigon',
    'laos', 'vientiane', 'myanmar', 'burma', 'singapore', 'malaysia',
    'indonesia', 'philippines', 'china', 'beijing', 'usa', 'united states',
    'canada', 'france', 'germany', 'australia', 'japan', 'tokyo', 'korea', 'seoul', 'uk', 'london'
  ];
  const hasForeign = foreignCountries.some((c) => lower.includes(c));
  const hasCambodiaExplicit = lower.includes('cambodia') || lower.includes('កម្ពុជា') || lower.includes('kampuchea') || lower.includes('khmer');

  if (hasForeign && !hasCambodiaExplicit) {
    return false;
  }

  // Keywords that confirm Cambodia
  const cambodiaKeywords = [
    'cambodia', 'កម្ពុជា', 'phnom penh', 'ភ្នំពេញ', 'siem reap', 'សៀមរាប',
    'battambang', 'បាត់ដំបង', 'sihanoukville', 'កំពង់សោម', 'ព្រះសីហនុ', 'kandal', 'កណ្តាល',
    'kampot', 'កំពត', 'kep', 'កែប', 'koh kong', 'កោះកុង', 'kampong cham', 'កំពង់ចាម',
    'kampong chhnang', 'កំពង់ឆ្នាំង', 'kampong speu', 'កំពង់ស្ពឺ', 'kampong thom', 'កំពង់ធំ',
    'kratie', 'ក្រចេះ', 'mondulkiri', 'មណ្ឌលគិរី', 'oddar meanchey', 'ឧត្តរមានជ័យ',
    'pailin', 'ប៉ៃលិន', 'preah vihear', 'ព្រះវិហារ', 'prey veng', 'ព្រៃវែង',
    'pursat', 'ពោធិ៍សាត់', 'ratanakiri', 'រតនគិរី', 'stung treng', 'ស្ទឹងត្រែង',
    'svay rieng', 'ស្វាយរៀង', 'takeo', 'តាកែវ', 'tboung khmum', 'ត្បូងឃ្មុំ',
    'banteay meanchey', 'បន្ទាយមានជ័យ', 'bkk', 'bkk1', 'toul kork', 'ទួលគោក',
    'daun penh', 'ដូនពេញ', 'sen sok', 'សែនសុខ', 'chroy changvar', 'ជ្រោយចង្វារ',
    'chamkarmon', 'ចំការមន', 'russey keo', 'ឫស្សីកែវ', 'meanchey', 'មានជ័យ',
    'chbar ampov', 'ច្បារអំពៅ', 'por senchey', 'ពោធិ៍សែនជ័យ', 'dangkao', 'ដង្កោ',
    'prek pnov', 'ព្រែកព្នៅ', 'kamboul', 'កំបូល'
  ];

  return cambodiaKeywords.some((k) => lower.includes(k));
}

const CHECKOUT_LOCATION_STORAGE_KEY = 'cs_checkout_location';
const CHECKOUT_PHONE_STORAGE_KEY = 'cs_checkout_phone';

const readSavedCheckoutPhone = () => {
  try {
    return localStorage.getItem(CHECKOUT_PHONE_STORAGE_KEY)?.trim() || '';
  } catch {
    return '';
  }
};

const saveCheckoutPhone = (phoneNumber) => {
  try {
    if (phoneNumber.trim()) {
      localStorage.setItem(CHECKOUT_PHONE_STORAGE_KEY, phoneNumber);
    } else {
      localStorage.removeItem(CHECKOUT_PHONE_STORAGE_KEY);
    }
  } catch {
    // Phone persistence is optional when storage is unavailable.
  }
};

const readSavedCheckoutLocation = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(CHECKOUT_LOCATION_STORAGE_KEY) || 'null');
    if (
      saved &&
      typeof saved.address === 'string' &&
      saved.address.trim()
    ) {
      return saved;
    }
  } catch {
    // Ignore invalid saved location data.
  }

  return null;
};

const saveCheckoutLocation = (location) => {
  try {
    localStorage.setItem(CHECKOUT_LOCATION_STORAGE_KEY, JSON.stringify(location));
  } catch {
    // Location persistence is optional when storage is unavailable.
  }
};

/* ── 5. Checkout Modal (Bakong KHQR + COD + Orders Sync) ── */
export function CheckoutModal({ open, items = [], onClose, onNavigateLogin, onOpenOrders, lang: customLang }) {
  const lang = customLang || getLang();
  const t = STOREFRONT_T[lang]?.checkoutModal || STOREFRONT_T.km.checkoutModal;
  const user = getUser();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(() => readSavedCheckoutPhone() || user?.phone || '');
  const [address, setAddress] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [locationSource, setLocationSource] = useState(''); // 'gps' | 'preset' | 'manual'
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedCommune, setSelectedCommune] = useState('');
  const [streetDetail, setStreetDetail] = useState('');
  const [locationError, setLocationError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('khqr');
  const [qrData, setQrData] = useState(null);
  const [successOrder, setSuccessOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [showMap, setShowMap] = useState(true);

  const selectedProvinceAdmin = CAMBODIA_ADMIN_LOCATIONS_BY_PROVINCE.get(selectedProvince);
  const selectedDistrictAdmin = selectedProvinceAdmin?.districts.find((district) => district.id === selectedDistrict);
  const selectedProvinceDistricts = selectedProvinceAdmin
    ? [...selectedProvinceAdmin.districts].sort((left, right) => left.name.localeCompare(right.name))
    : [];
  const selectedDistrictCommunes = selectedDistrictAdmin
    ? [...selectedDistrictAdmin.communes].sort((left, right) => left.name.localeCompare(right.name))
    : [];
  const visibleProvinceChips = selectedProvince
    ? POPULAR_CAMBODIA_CHIPS.filter((chip) => chip.provinceId === selectedProvince)
    : POPULAR_CAMBODIA_CHIPS;
  const safeItems = Array.isArray(items) ? items : [];
  const subtotal = safeItems.reduce((sum, i) => sum + Number(i.sale_price || i.price || 0) * (i.qty || 1), 0);
  const shipping = subtotal >= 50 || subtotal === 0 ? 0 : 2.5;
  const total = subtotal + shipping;
  const khrTotal = Math.round(total * 4100);

  const handleGetGpsLocation = () => {
    if (!navigator.geolocation) {
      notify(lang === 'km' ? 'ឧបករណ៍របស់អ្នកមិនគាំទ្រប្រព័ន្ធកំណត់ទីតាំង GPS ឡើយ។' : 'Geolocation is not supported by your browser.', 'error');
      return;
    }
    setGpsLoading(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        
        // Verify Cambodia geographical bounding box: latitude 9.5 to 15.0, longitude 102.0 to 108.0
        const isCambodiaCoords = latitude >= 9.5 && latitude <= 15.0 && longitude >= 102.0 && longitude <= 108.0;
        if (!isCambodiaCoords) {
          setGpsLoading(false);
          const err = lang === 'km'
            ? 'ទីតាំង GPS របស់អ្នកស្ថិតនៅក្រៅប្រទេសកម្ពុជា។ សេវាកម្មដឹកជញ្ជូនមានតែក្នុងប្រទេសកម្ពុជាប៉ុណ្ណោះ។'
            : 'Your detected GPS location is outside Cambodia. Delivery is only available within Cambodia.';
          setLocationError(err);
          notify(err, 'error', 4500);
          return;
        }

        const coords = { lat: latitude, lng: longitude };
        setSelectedProvince('');
        setSelectedDistrict('');
        setSelectedCommune('');
        setStreetDetail('');
        setUserCoords(coords);
        setLocationSource('gps');
        setLocationConfirmed(true);

        try {
          let addressSet = false;

          // Method 1: BigDataCloud — free, no API key, very accurate for Cambodia
          try {
            const res = await fetch(
              `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
            );
            const data = await res.json();
            if (data?.locality || data?.city) {
              const parts = [
                data.locality || '',
                data.principalSubdivision || '',
                data.city || data.countryName || 'Cambodia',
              ].filter(Boolean);
              // Try to get street-level detail from Nominatim too
              let streetDetail = '';
              try {
                const nomRes = await fetch(
                  `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1&accept-language=en`,
                  { headers: { 'User-Agent': 'FashionStoreKH/1.0' } }
                );
                const nomData = await nomRes.json();
                if (nomData?.address) {
                  const a = nomData.address;
                  streetDetail = [
                    a.house_number ? `#${a.house_number}` : '',
                    a.road || a.street || a.pedestrian || '',
                    a.suburb || a.neighbourhood || '',
                  ].filter(Boolean).join(', ');
                }
              } catch { /* ignore */ }

              const fullAddr = streetDetail
                ? `${streetDetail}, ${parts.join(', ')}`
                : parts.join(', ');
              setAddress(fullAddr.endsWith('Cambodia') ? fullAddr : `${fullAddr}, Cambodia`);
              addressSet = true;
            }
          } catch { /* fall through */ }

          // Method 2: Nominatim fallback with better address building
          if (!addressSet) {
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1&accept-language=en`,
              { headers: { 'User-Agent': 'FashionStoreKH/1.0' } }
            );
            const data = await res.json();
            if (data?.address) {
              const a = data.address;
              const parts = [
                a.house_number ? `#${a.house_number}` : '',
                a.road || a.street || a.pedestrian || '',
                a.suburb || a.neighbourhood || a.quarter || '',
                a.city_district || a.county || '',
                a.city || a.town || a.village || 'Phnom Penh',
                a.postcode || '',
                'Cambodia',
              ].filter(Boolean);
              setAddress(parts.join(', '));
            } else {
              setAddress(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}, Phnom Penh, Cambodia`);
            }
          }
        } catch {
          setAddress(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}, Phnom Penh, Cambodia`);
        }
        setGpsLoading(false);
        setShowMap(true);
        notify(
          lang === 'km'
            ? '📍 បានកំណត់ និងជ្រើសរើសទីតាំងបច្ចុប្បន្នរបស់អ្នកជោគជ័យ!'
            : '📍 Current location detected and selected successfully!',
          'success'
        );
      },
      (err) => {
        setGpsLoading(false);
        let msg = lang === 'km'
          ? 'មិនអាចទាញយកទីតាំង GPS បានទេ។ សូមអនុញ្ញាតសិទ្ធិទីតាំងក្នុងកម្មវិធីអ៊ីនធឺណិត ឬជ្រើសរើសទីតាំងក្នុងកម្ពុជាខាងក្រោម។'
          : 'Could not retrieve GPS location. Please allow location permissions or choose a Cambodian location below.';
        if (err.code === 1) {
          msg = lang === 'km'
            ? 'លោកអ្នកបានបដិសេធសិទ្ធិចូលប្រើទីតាំង។ សូមបើកសិទ្ធិទីតាំង ឬជ្រើសរើសទីតាំងក្នុងកម្ពុជាខាងក្រោម។'
            : 'Location permission denied. Please allow location access or choose a Cambodian location below.';
        }
        setLocationError(msg);
        notify(msg, 'error', 4500);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleSelectProvince = (provId) => {
    const prov = CAMBODIA_PROVINCES.find((p) => p.id === provId);
    if (!prov) {
      setSelectedProvince('');
      setSelectedDistrict('');
      setSelectedCommune('');
      setUserCoords(null);
      setAddress('');
      setLocationSource('');
      setLocationConfirmed(false);
      setLocationError('');
      return;
    }
    setSelectedProvince(prov.id);
    setSelectedDistrict('');
    setSelectedCommune('');
    setUserCoords({ lat: prov.lat, lng: prov.lng });
    const provName = lang === 'km' ? prov.nameKm : prov.nameEn;
    const full = streetDetail.trim() ? `${streetDetail.trim()}, ${provName}, Cambodia` : `${provName}, Cambodia`;
    setAddress(full);
    setLocationSource('preset');
    setLocationConfirmed(true);
    setLocationError('');
    setShowMap(true);
    notify(lang === 'km' ? `📍 បានជ្រើសរើសទីតាំង៖ ${provName}` : `📍 Selected location: ${provName}`, 'success', 2000);
  };

  const handleSelectChip = (chip) => {
    setSelectedProvince(chip.provinceId || '');
    setSelectedDistrict('');
    setSelectedCommune('');
    setUserCoords({ lat: chip.lat, lng: chip.lng });
    const full = streetDetail.trim() ? `${streetDetail.trim()}, ${chip.value}` : chip.value;
    setAddress(full);
    setLocationSource('preset');
    setLocationConfirmed(true);
    setLocationError('');
    setShowMap(true);
    const label = lang === 'km' ? chip.labelKm : chip.labelEn;
    notify(lang === 'km' ? `📍 បានជ្រើសរើសទីតាំង៖ ${label}` : `📍 Selected location: ${label}`, 'success', 2000);
  };

  const handleSelectDistrict = (districtId) => {
    if (!districtId) {
      setSelectedDistrict('');
      setSelectedCommune('');
      handleSelectProvince(selectedProvince);
      return;
    }

    const province = CAMBODIA_PROVINCES.find((item) => item.id === selectedProvince);
    const district = selectedProvinceAdmin?.districts.find((item) => item.id === districtId);
    if (!province || !district) return;

    setSelectedDistrict(district.id);
    setSelectedCommune('');
    setUserCoords(null);
    setAddress([streetDetail.trim(), district.name, province.nameEn, 'Cambodia'].filter(Boolean).join(', '));
    setLocationSource('preset');
    setLocationConfirmed(true);
    setLocationError('');
    setShowMap(true);
  };

  const handleSelectCommune = (communeId) => {
    if (!communeId) {
      handleSelectDistrict(selectedDistrict);
      return;
    }

    const province = CAMBODIA_PROVINCES.find((item) => item.id === selectedProvince);
    const commune = selectedDistrictAdmin?.communes.find((item) => item.id === communeId);
    if (!province || !selectedDistrictAdmin || !commune) return;

    setSelectedCommune(commune.id);
    setUserCoords(null);
    setAddress([
      streetDetail.trim(),
      commune.name,
      selectedDistrictAdmin.name,
      province.nameEn,
      'Cambodia',
    ].filter(Boolean).join(', '));
    setLocationSource('preset');
    setLocationConfirmed(true);
    setLocationError('');
    setShowMap(true);
  };

  const handleStreetDetailChange = (val) => {
    setStreetDetail(val);
    if (locationConfirmed && address) {
      const previousStreetDetail = streetDetail.trim();
      const base = previousStreetDetail && address.startsWith(`${previousStreetDetail}, `)
        ? address.slice(previousStreetDetail.length + 2)
        : address;
      if (val.trim()) {
        setAddress(`${val.trim()}, ${base}`);
      } else {
        setAddress(base);
      }
    } else if (val.trim()) {
      const provObj = CAMBODIA_PROVINCES.find((p) => p.id === selectedProvince) || CAMBODIA_PROVINCES[0];
      setAddress(`${val.trim()}, ${lang === 'km' ? provObj.nameKm : provObj.nameEn}, Cambodia`);
      setUserCoords({ lat: provObj.lat, lng: provObj.lng });
      setLocationSource('manual');
      setLocationConfirmed(true);
      setLocationError('');
    }
  };

  const mapEmbedUrl = useMemo(() => {
    if (userCoords?.lat && userCoords?.lng) {
      return `https://maps.google.com/maps?q=${userCoords.lat},${userCoords.lng}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
    }
    if (address && address.trim()) {
      const q = address.toLowerCase().includes('cambodia') || address.includes('កម្ពុជា') ? address : `${address}, Cambodia`;
      return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
    }
    return `https://maps.google.com/maps?q=Phnom+Penh,+Cambodia&t=&z=13&ie=UTF8&iwloc=&output=embed`;
  }, [userCoords, address]);

  const externalMapsUrl = useMemo(() => {
    if (userCoords?.lat && userCoords?.lng) {
      return `https://www.google.com/maps?q=${userCoords.lat},${userCoords.lng}`;
    }
    if (address && address.trim()) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=Phnom+Penh,+Cambodia`;
  }, [userCoords, address]);

  // Sync user details on open
  useEffect(() => {
    if (open) {
      const current = getUser();
      const savedLocation = readSavedCheckoutLocation();
      setName(current?.name || '');
      setPhone(readSavedCheckoutPhone() || current?.phone || '');
      setQrData(null);
      setSuccessOrder(null);
      setAddress(savedLocation?.address || '');
      setUserCoords(savedLocation?.coords || null);
      setLocationConfirmed(Boolean(savedLocation));
      setLocationSource(savedLocation?.source || '');
      setSelectedProvince(savedLocation?.province || '');
      setSelectedDistrict(savedLocation?.district || '');
      setSelectedCommune(savedLocation?.commune || '');
      setStreetDetail(savedLocation?.streetDetail || '');
      setLocationError('');
    }
  }, [open]);

  useEffect(() => {
    if (
      open &&
      locationConfirmed &&
      address.trim()
    ) {
      saveCheckoutLocation({
        address,
        coords: userCoords,
        source: locationSource,
        province: selectedProvince,
        district: selectedDistrict,
        commune: selectedCommune,
        streetDetail,
      });
    }
  }, [open, locationConfirmed, address, userCoords, locationSource, selectedProvince, selectedDistrict, selectedCommune, streetDetail]);

  // Client-side EMVCo NBC KHQR generator fallback
  const generateKhqrClient = (amt, curr = 'USD', billNo = null) => {
    const accountId = 'huonneng_nim@bkrt';
    const merchantName = 'Huonneng Nim';
    const formattedAmount = Number(amt).toFixed(2);
    const billNumber = billNo || `ORD-${Date.now().toString().slice(-8)}`;

    const formatTlv = (tag, val) => {
      const len = String(val.length).padStart(2, '0');
      return `${tag}${len}${val}`;
    };

    const sub00 = formatTlv('00', accountId);
    const tag29 = formatTlv('29', sub00);
    const subBill = formatTlv('01', billNumber.slice(0, 25));
    const subStore = formatTlv('03', 'Fashion Store KH');
    const tag62 = formatTlv('62', subBill + subStore);

    const nowMs = String(Date.now());
    const expMs = String(Date.now() + 30 * 60 * 1000);
    const tag99 = formatTlv('99', formatTlv('00', nowMs) + formatTlv('01', expMs));

    const payload =
      formatTlv('00', '01') +
      formatTlv('01', '12') +
      tag29 +
      formatTlv('52', '5999') +
      formatTlv('53', '840') +
      formatTlv('54', formattedAmount) +
      formatTlv('58', 'KH') +
      formatTlv('59', merchantName.slice(0, 25)) +
      formatTlv('60', 'Phnom Penh') +
      tag62 +
      tag99 +
      '6304';

    let crc = 0xFFFF;
    for (let i = 0; i < payload.length; i++) {
      crc ^= (payload.charCodeAt(i) << 8);
      for (let j = 0; j < 8; j++) {
        if (crc & 0x8000) {
          crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
        } else {
          crc = (crc << 1) & 0xFFFF;
        }
      }
    }
    const crcHex = crc.toString(16).toUpperCase().padStart(4, '0');
    const fullQr = payload + crcHex;

    return {
      account_id: accountId,
      merchant_name: merchantName,
      amount: Number(formattedAmount),
      currency: curr,
      qr_string: fullQr,
      qr_image: `https://api.qrserver.com/v1/create-qr-code/?size=340x340&margin=8&ecc=M&data=${encodeURIComponent(fullQr)}`,
      md5: `KHQR-${Date.now()}`,
      bill_number: billNumber,
    };
  };

  const finalizeOrder = async (paymentLabel, method = 'cod') => {
    const orderNum = generateOrderNumber();
    const clientOrderId = globalThis.crypto?.randomUUID?.()
      || `order-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const nowStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const isCod = method === 'cod' || paymentLabel.toLowerCase().includes('cash');

    const mapsLink = userCoords?.lat && userCoords?.lng
      ? `https://www.google.com/maps?q=${userCoords.lat},${userCoords.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

    const newOrder = {
      num: orderNum,
      client_order_id: clientOrderId,
      date: nowStr,
      customer: {
        name: name || user?.name || 'Customer',
        email: user?.email || 'customer@fashionstore.com',
        phone: phone || '012 345 678',
        address,
        coords: userCoords,
        location_source: locationSource,
        google_maps_url: mapsLink,
        avatar: user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&q=80',
      },
      products: safeItems.map((item) => {
        const selectedImage = item.selected_image || item.image || item.product_image || '';

        return {
          name: item.name,
          sku: item.sku || '',
          size: item.size || 'M',
          color: item.color || '',
          qty: item.qty || 1,
          price: Number(item.sale_price || item.price || 0),
          selected_image: selectedImage,
          image: selectedImage,
          product_image: selectedImage,
        };
      }),
      subtotal,
      shipping,
      total,
      payment: isCod ? 'Cash on Delivery (COD)' : paymentLabel,
      payment_method: isCod ? 'cod' : 'khqr',
      payment_status: isCod ? 'unpaid' : 'paid',
      status: 'pending', // Stage 1: Order Placed / Processing
      courier: 'J&T Express 🚚',
      tracking_number: `JT-${Math.floor(100000 + Math.random() * 900000)}KH`,
      created_at: new Date().toISOString(),
    };

    // Sync this order to server so admin can see it on ALL computers and phones
    const placement = await api.post('/orders/place', {
      num: newOrder.num,
      client_order_id: newOrder.client_order_id,
      date: newOrder.date,
      customer: newOrder.customer,
      name: newOrder.customer?.name,
      phone: newOrder.customer?.phone,
      address: newOrder.customer?.address,
      google_maps_url: newOrder.customer?.google_maps_url || null,
      products: newOrder.products || [],
      items: newOrder.products || [],
      subtotal: newOrder.subtotal,
      shipping: newOrder.shipping,
      total: newOrder.total,
      khr_total: khrTotal,
      payment: newOrder.payment,
      payment_method: newOrder.payment_method,
      payment_status: newOrder.payment_status,
      paymentStatus: newOrder.payment_status,
      status: 'pending',
      deliveryStage: 1,
      user_email: newOrder.customer?.email || null,
      courier: newOrder.courier || 'J&T Express 🚚',
      tracking_number: newOrder.tracking_number || null,
      created_at: newOrder.created_at,
    });

    if (!placement.ok || placement.data?.ok !== true) {
      const serverMessage = placement.data?.errors?.products?.[0] || placement.data?.message;
      notify(
        serverMessage || (lang === 'km'
          ? 'មិនអាចបញ្ជាក់ការបញ្ជាទិញ និងស្តុកបានទេ។ សូមព្យាយាមម្តងទៀត។'
          : 'We could not confirm your order and stock. Please try again.'),
        'error',
        5000
      );
      return;
    }
    
    const stockUpdates = new Map(
      (Array.isArray(placement.data.stock_updates) ? placement.data.stock_updates : [])
        .map((update) => [String(update.sku || ''), Number(update.stock)])
        .filter(([sku, stock]) => sku && Number.isFinite(stock))
    );
    if (stockUpdates.size > 0) {
      saveProducts(getProducts().map((product) => (
        stockUpdates.has(String(product.sku || ''))
          ? { ...product, stock: stockUpdates.get(String(product.sku || '')) }
          : product
      )));
    }

    const placedOrder = placement.data?.order && typeof placement.data.order === 'object'
      ? { ...newOrder, ...placement.data.order }
      : newOrder;

    const existingOrders = getOrders();
    saveOrders([placedOrder, ...existingOrders]);

    saveCart([]);

    // 🔊 Play luxury chime & AI Voice announcement!
    playPaymentSuccessSoundAndVoice(lang, total, isCod);

    notify(
      isCod
        ? (lang === 'km' ? `🎉 ការបញ្ជាទិញលេខ ${placedOrder.num} ទទួលបានជោគជ័យ!` : `🎉 Order ${placedOrder.num} placed successfully!`)
        : (lang === 'km' ? `🎉 ការទូទាត់ប្រាក់តាមបាគង KHQR បានជោគជ័យ!` : `🎉 Bakong KHQR Payment for ${placedOrder.num} Received!`),
      'success',
      4500
    );

    // Show celebration screen with animation and confetti!
    setSuccessOrder(placedOrder);
  };

  // Auto-poll Bakong open API every 3.5s to detect live payments (Unconditionally declared hook)
  useEffect(() => {
    if (!open || !qrData || !qrData.md5 || qrData.md5.startsWith('DEMO-')) return;
    const interval = setInterval(async () => {
      try {
        const checkRes = await api.post('/payment/bakong/check', { md5: qrData.md5 }, false);
        if (checkRes.ok && checkRes.data?.data?.paid) {
          clearInterval(interval);
          notify(lang === 'km' ? '🎉 ការទូទាត់ប្រាក់តាម Bakong KHQR បានជោគជ័យ!' : '🎉 Bakong KHQR Payment Received!', 'success', 4000);
          finalizeOrder('Bakong KHQR Paid', 'khqr');
        }
      } catch {
        // Continue silently
      }
    }, 3500);

    return () => clearInterval(interval);
  }, [open, qrData]);

  // Safe early return ONLY AFTER all hooks have executed
  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || isAdminUser(user) || !getToken()) {
      notify(lang === 'km' ? 'សូមចូលគណនីអតិថិជនដើម្បីធ្វើការបញ្ជាទិញ។' : 'Please sign in with a customer account to place orders.', 'error', 3200);
      onClose();
      onNavigateLogin();
      return;
    }
    if (!name.trim() || !phone.trim()) {
      notify(lang === 'km' ? 'សូមបំពេញឈ្មោះ និងលេខទូរស័ព្ទរបស់អ្នក។' : 'Please fill in your name and phone number.', 'error');
      return;
    }
    if (!address.trim() || !locationConfirmed) {
      setLocationError(
        lang === 'km'
          ? 'សូមបន្ថែម និងជ្រើសរើសទីតាំងដឹកជញ្ជូនរបស់អ្នក ដូចជាទីតាំងបច្ចុប្បន្ន ឬទីតាំងក្នុងប្រទេសកម្ពុជា មុនពេលបញ្ជាទិញ!'
          : 'Please add and select your delivery location (your current GPS location or a location within Cambodia) before placing your order!'
      );
      notify(
        lang === 'km'
          ? 'សូមកំណត់ និងជ្រើសរើសទីតាំងដឹកជញ្ជូនរបស់អ្នកជាមុនសិន!'
          : 'Please add and select your delivery location first!',
        'error',
        4000
      );
      const locCard = document.getElementById('checkout-location-card');
      if (locCard) locCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!isLocationInCambodia(address, userCoords)) {
      setLocationError(
        lang === 'km'
          ? 'សេវាកម្មដឹកជញ្ជូនមានតែនៅក្នុងប្រទេសកម្ពុជាប៉ុណ្ណោះ។ សូមជ្រើសរើសទីតាំងក្នុងប្រទេសកម្ពុជា។'
          : 'Delivery is only supported within Cambodia. Please select a valid delivery location within Cambodia.'
      );
      notify(
        lang === 'km'
          ? 'ទីតាំងដែលបានជ្រើសរើសមិនស្ថិតក្នុងប្រទេសកម្ពុជាឡើយ។ យើងខ្ញុំដឹកជញ្ជូនតែក្នុងប្រទេសកម្ពុជាប៉ុណ្ណោះ។'
          : 'Selected location is outside Cambodia. We only deliver within Cambodia.',
        'error',
        4000
      );
      return;
    }
    if (paymentMethod === 'cod') {
      setLoading(true);
      await finalizeOrder('Cash on Delivery');
      setLoading(false);
      return;
    }

    setLoading(true);
    let qrInfo = null;
    try {
      const res = await api.post('/payment/bakong/qr', { amount: Number(total.toFixed(2)), currency: 'USD' }, false);
      if (res.ok && (res.data?.data || res.data)) {
        const d = res.data?.data || res.data;
        const qrString = d.qr_string || d.qr || '';
        const qrImg = d.qr_image || d.qr_image_url || res.data?.qr_image || res.data?.qr_image_url || (qrString ? `https://api.qrserver.com/v1/create-qr-code/?size=340x340&margin=8&ecc=M&data=${encodeURIComponent(qrString)}` : null);
        if (qrString || qrImg) {
          qrInfo = {
            ...d,
            qr_string: qrString,
            qr_image: qrImg,
            md5: d.md5 || `KHQR-${Date.now()}`,
            amount: d.amount || total,
            currency: d.currency || 'USD',
            merchant_name: d.merchant_name || 'Huonneng Nim',
            account_id: d.account_id || 'huonneng_nim@bkrt',
          };
        }
      }
    } catch {
      // Fallback below
    }

    if (!qrInfo || !qrInfo.qr_image) {
      qrInfo = generateKhqrClient(Number(total.toFixed(2)), 'USD');
    }

    setLoading(false);
    setQrData(qrInfo);
  };

  return (
    <div
      className="modal-overlay open"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: 560 }}>
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>{t.title}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body" style={{ position: 'relative', overflow: 'hidden' }}>
          {successOrder ? (
            <div className="payment-celebration-container">
              {/* Confetti Explosion Particles */}
              <div className="payment-confetti-stage" aria-hidden="true">
                {Array.from({ length: 32 }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`confetti-particle p-${idx % 8}`}
                    style={{
                      left: `${((idx * 7.7) % 96).toFixed(1)}%`,
                      animationDelay: `${((idx * 0.08) % 1.6).toFixed(2)}s`,
                      animationDuration: `${(2.2 + (idx % 5) * 0.35).toFixed(2)}s`,
                    }}
                  />
                ))}
              </div>

              {/* Bouncy Glowing Green Checkmark */}
              <div className="payment-success-badge-wrap">
                <div className="payment-success-ring-pulse" />
                <div className="payment-success-circle">
                  <svg className="payment-checkmark-svg" viewBox="0 0 52 52">
                    <circle className="payment-checkmark-circle" cx="26" cy="26" r="23" fill="none" />
                    <path className="payment-checkmark-check" fill="none" d="M14 27l8 8 16-16" />
                  </svg>
                </div>
              </div>

              <h2 className="payment-success-title">
                {lang === 'km' ? '🎉 ការទូទាត់ប្រាក់ជោគជ័យ!' : '🎉 Payment Successful!'}
              </h2>
              <p className="payment-success-subtitle">
                {lang === 'km'
                  ? 'សូមអរគុណ! ការបញ្ជាទិញរបស់អ្នកត្រូវបានទទួលស្គាល់ និងកំពុងរៀបចំដឹកជញ្ជូន។'
                  : 'Thank you! Your order has been placed and is being prepared for dispatch.'}
              </p>

              {/* AI Voice Indicator Banner & Soundwave */}
              <div className="payment-ai-voice-banner">
                <div className="ai-voice-info">
                  <span className="ai-voice-badge">
                    {lang === 'km' ? '🎙️ សំឡេង AI បញ្ជាក់ការទូទាត់' : '🎙️ AI Voice Announcement'}
                  </span>
                  <div className="ai-voice-waves" aria-hidden="true">
                    <span className="ai-wave-bar" />
                    <span className="ai-wave-bar" />
                    <span className="ai-wave-bar" />
                    <span className="ai-wave-bar" />
                    <span className="ai-wave-bar" />
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-ai-replay-voice"
                  onClick={() => playPaymentSuccessSoundAndVoice(lang, successOrder.total, successOrder.payment_method === 'cod')}
                >
                  🔊 {lang === 'km' ? 'ស្ដាប់សារ AI ឡើងវិញ' : 'Replay AI Voice'}
                </button>
              </div>

              {/* Order Summary Receipt Box */}
              <div className="payment-receipt-card">
                <div className="payment-receipt-row">
                  <span className="receipt-label">{lang === 'km' ? 'លេខវិក្កយបត្រ' : 'Order ID'}</span>
                  <span className="receipt-val highlight-order">{successOrder.num}</span>
                </div>
                <div className="payment-receipt-row">
                  <span className="receipt-label">{lang === 'km' ? 'ចំនួនទឹកប្រាក់សរុប' : 'Total Amount'}</span>
                  <span className="receipt-val receipt-amount">
                    {formatUSD(successOrder.total)}{' '}
                    <span className="receipt-khr">({Math.round(successOrder.total * 4100).toLocaleString('en-US')} ៛)</span>
                  </span>
                </div>
                <div className="payment-receipt-row">
                  <span className="receipt-label">{lang === 'km' ? 'វិធីសាស្ត្រទូទាត់' : 'Payment Method'}</span>
                  <span className="receipt-val text-success">
                    {successOrder.payment_method === 'khqr'
                      ? (lang === 'km' ? '✓ បាគង KHQR ជោគជ័យ' : '✓ Bakong KHQR Verified')
                      : (lang === 'km' ? '✓ ទូទាត់ពេលទទួលទំនិញ' : '✓ Cash on Delivery')}
                  </span>
                </div>
                <div className="payment-receipt-row">
                  <span className="receipt-label">{lang === 'km' ? 'ក្រុមហ៊ុនដឹកជញ្ជូន' : 'Courier Delivery'}</span>
                  <span className="receipt-val">
                    {successOrder.courier} · <span className="receipt-tracking">{successOrder.tracking_number}</span>
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="payment-success-actions">
                {onOpenOrders && (
                  <button
                    type="button"
                    className="btn btn-primary btn-track-order"
                    onClick={() => {
                      onClose();
                      onOpenOrders();
                    }}
                  >
                    📦 {lang === 'km' ? 'តាមដានការបញ្ជាទិញ' : 'Track Order Status'}
                  </button>
                )}
                <button type="button" className="btn btn-outline btn-success-done" onClick={onClose}>
                  ✓ {lang === 'km' ? 'រួចរាល់' : 'Done'}
                </button>
              </div>
            </div>
          ) : qrData ? (
            <div className="official-khqr-container">
              {/* Official Red KHQR Banner */}
              <div className="official-khqr-banner">
                <div className="official-khqr-top-row">
                  <div className="official-khqr-brand">
                    <span className="official-khqr-flag">🇰🇭</span>
                    <span className="official-khqr-title">KHQR</span>
                  </div>
                  <span className="official-khqr-badge">{lang === 'km' ? 'បាគងផ្លូវការ' : 'Bakong Official'}</span>
                </div>
                <div className="official-khqr-merchant">
                  <div className="official-khqr-merchant-name">{qrData.merchant_name || 'Huonneng Nim'}</div>
                  <div className="official-khqr-merchant-acc">{qrData.account_id || 'huonneng_nim@bkrt'}</div>
                </div>
              </div>

              {/* Price Display */}
              <div className="official-khqr-price-strip">
                <div className="official-khqr-amount-usd">{formatUSD(total)}</div>
                <div className="official-khqr-amount-khr">{khrTotal.toLocaleString('en-US')} ៛</div>
              </div>

              {/* QR Code Frame */}
              <div className="official-khqr-code-box">
                <div className="official-khqr-code-inner">
                  <img
                    src={qrData.qr_image}
                    alt="Bakong KHQR Payment Code"
                    className="official-khqr-img"
                    onError={(e) => {
                      if (!e.currentTarget.dataset.retried) {
                        e.currentTarget.dataset.retried = 'true';
                        e.currentTarget.src = `https://quickchart.io/qr?size=340&text=${encodeURIComponent(qrData.qr_string || '')}`;
                      }
                    }}
                  />
                  <div className="official-khqr-center-emblem">
                    <span style={{ fontSize: 16 }}>🇰🇭</span>
                  </div>
                </div>
              </div>

              {/* Live Status & Bank Instructions */}
              <div className="official-khqr-status-box">
                <div className="official-khqr-pulse">
                  <span className="official-khqr-dot" />
                  <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>
                    {lang === 'km' ? 'កំពុងរង់ចាំការស្កេនទូទាត់ប្រាក់...' : 'Awaiting payment scan...'}
                  </span>
                </div>
                <div className="official-khqr-bank-icons">
                  <span>Bakong</span> · <span>ABA Mobile</span> · <span>Wing Bank</span> · <span>ACLEDA</span> · <span>Canadia</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="official-khqr-actions-row">
                <button type="button" className="btn btn-outline btn-khqr-back" onClick={() => setQrData(null)}>
                  ← {t.backBtn}
                </button>
                <a
                  href={qrData.qr_image}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-khqr-save"
                  title="Open or Save QR image"
                >
                  📥 {lang === 'km' ? 'ទាញយក QR' : 'Save QR'}
                </a>
                <button
                  type="button"
                  className="btn btn-primary btn-khqr-confirm"
                  onClick={() => finalizeOrder('Bakong KHQR Paid', 'khqr')}
                >
                  ✓ {lang === 'km' ? 'ខ្ញុំបានទូទាត់ប្រាក់រួចរាល់' : 'I Have Paid'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label">{t.fullNameLabel}</label>
                <input className="form-control" placeholder={t.fullNamePlaceholder} value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label">{t.phoneLabel}</label>
                <input
                  className="form-control"
                  placeholder={t.phonePlaceholder}
                  value={phone}
                  onChange={(event) => {
                    const nextPhone = event.target.value;
                    setPhone(nextPhone);
                    saveCheckoutPhone(nextPhone);
                  }}
                  required
                />
              </div>
              {/* Delivery Address & Google Map Location Picker (Mandatory Cambodian Location Selection) */}
              <div
                id="checkout-location-card"
                className={`checkout-location-card ${locationError ? 'has-error' : ''} ${locationConfirmed ? 'is-confirmed' : ''}`}
                style={{ marginBottom: 16 }}
              >
                {/* Location Card Header with Status Badge */}
                <div className="checkout-location-card-head">
                  <div className="checkout-location-card-title">
                    <span className="loc-icon">📍</span>
                    <span>{lang === 'km' ? 'ទីតាំងដឹកជញ្ជូនក្នុងប្រទេសកម្ពុជា' : 'Cambodia Delivery Location'}</span>
                    <span style={{ color: '#ef4444', marginLeft: 4 }}>*</span>
                  </div>
                  <div className="checkout-location-card-badge">
                    {locationConfirmed ? (
                      <span className="loc-badge-success">
                        <span className="loc-status-dot green" />
                        <span>
                          {locationSource === 'gps'
                            ? (lang === 'km' ? 'ទីតាំងបច្ចុប្បន្នផ្ទាល់' : 'Live Current GPS')
                            : (lang === 'km' ? 'ទីតាំងក្នុងកម្ពុជា' : 'Cambodia Verified')}
                        </span>
                      </span>
                    ) : (
                      <span className="loc-badge-required">
                        <span className="loc-status-dot pulse-amber" />
                        <span>{lang === 'km' ? 'តម្រូវឱ្យជ្រើសរើស' : 'Selection Required'}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* 1. Primary Highlight Button: Use Current GPS Location */}
                <div className="checkout-gps-hero-wrap">
                  <button
                    type="button"
                    className={`btn-current-gps-hero ${locationSource === 'gps' && locationConfirmed ? 'active' : ''}`}
                    onClick={handleGetGpsLocation}
                    disabled={gpsLoading}
                    title={lang === 'km' ? 'យកទីតាំង GPS បច្ចុប្បន្នរបស់អ្នក' : 'Detect and select your current real-time GPS location'}
                  >
                    <div className="gps-radar-icon">
                      {gpsLoading ? (
                        <span className="gps-spinner" />
                      ) : (
                        <span className="gps-target-pulse">🎯</span>
                      )}
                    </div>
                    <div className="gps-hero-text">
                      <span className="gps-hero-title">
                        {gpsLoading
                          ? (lang === 'km' ? 'កំពុងស្វែងរកទីតាំង GPS...' : 'Locating GPS position...')
                          : (lang === 'km' ? '📍 យកទីតាំងបច្ចុប្បន្នរបស់ខ្ញុំ' : '📍 Use My Current Location (GPS)')}
                      </span>
                      <span className="gps-hero-sub">
                        {lang === 'km'
                          ? 'ស្វែងរក និងកំណត់ទីតាំងជាក់ស្តែងរបស់អ្នកលើផែនទី Google Map ភ្លាមៗ'
                          : 'Detect and pinpoint your real-time location on Google Map instantly'}
                      </span>
                    </div>
                    <span className="gps-hero-badge">
                      {locationSource === 'gps' && locationConfirmed
                        ? (lang === 'km' ? '✓ បានជ្រើសរើស' : '✓ Selected')
                        : (lang === 'km' ? 'ណែនាំ' : 'Recommended')}
                    </span>
                  </button>
                </div>

                {/* Divider: Or choose other location in Cambodia */}
                <div className="cambodia-or-divider">
                  <span>{lang === 'km' ? 'ឬជ្រើសរើសទីតាំងផ្សេងទៀតក្នុងប្រទេសកម្ពុជា' : 'Or Select Other Location in Cambodia'}</span>
                </div>

                {/* 2. Cambodia Province / City Dropdown */}
                <div className="cambodia-select-row" style={{ marginBottom: 10 }}>
                  <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4, display: 'block' }}>
                    {lang === 'km' ? '🏛️ រាជធានី ឬខេត្តក្នុងប្រទេសកម្ពុជា' : '🏛️ Province / City in Cambodia'}
                  </label>
                  <select
                    className="form-control cambodia-province-select"
                    value={selectedProvince}
                    onChange={(e) => handleSelectProvince(e.target.value)}
                  >
                    <option value="">{lang === 'km' ? '-- ជ្រើសរើសខេត្ត ឬរាជធានី (២៤ ខេត្ត + ភ្នំពេញ) --' : '-- Select Province / City (24 Provinces + Phnom Penh) --'}</option>
                    {CAMBODIA_PROVINCES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {lang === 'km' ? `${p.nameKm} (${p.nameEn})` : `${p.nameEn} (${p.nameKm})`}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedProvince && (
                  <>
                    <div className="cambodia-select-row" style={{ marginBottom: 10 }}>
                      <label htmlFor="checkout-district-select" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4, display: 'block' }}>
                        🏘️ {t.districtLabel}
                      </label>
                      <select
                        id="checkout-district-select"
                        className="form-control cambodia-province-select"
                        value={selectedDistrict}
                        onChange={(e) => handleSelectDistrict(e.target.value)}
                      >
                        <option value="">{t.selectDistrictPlaceholder}</option>
                        {selectedProvinceDistricts.map((district) => (
                          <option key={district.id} value={district.id}>{district.name}</option>
                        ))}
                      </select>
                    </div>

                    {selectedDistrictAdmin && (
                      <div className="cambodia-select-row" style={{ marginBottom: 10 }}>
                        <label htmlFor="checkout-commune-select" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4, display: 'block' }}>
                          {`🏡 ${t.communeLabel}`}
                        </label>
                        <select
                          id="checkout-commune-select"
                          className="form-control cambodia-province-select"
                          value={selectedCommune}
                          onChange={(e) => handleSelectCommune(e.target.value)}
                        >
                          <option value="">{t.selectCommunePlaceholder}</option>
                          {selectedDistrictCommunes.map((commune) => (
                            <option key={commune.id} value={commune.id}>{commune.name}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="checkout-location-attribution">
                      {t.administrativeDataLabel}{' '}
                      <a href={cambodiaAdminLocations.sourceUrl} target="_blank" rel="noopener noreferrer">
                        {cambodiaAdminLocations.source}
                      </a>
                      {' · '}
                      <a href={cambodiaAdminLocations.licenseUrl} target="_blank" rel="noopener noreferrer">
                        {cambodiaAdminLocations.license}
                      </a>
                    </div>
                  </>
                )}

                {/* Popular Area Quick Chips */}
                {visibleProvinceChips.length > 0 && (
                  <div className="map-quick-chips" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', alignSelf: 'center', fontWeight: 600 }}>
                      {lang === 'km' ? 'តំបន់ពេញនិយម:' : 'Popular Areas:'}
                    </span>
                    {visibleProvinceChips.map((chip) => {
                      const label = lang === 'km' ? chip.labelKm : chip.labelEn;
                      const isSelected = address.includes(chip.labelEn) || address.includes(chip.labelKm);
                      return (
                        <button
                          key={chip.labelEn}
                          type="button"
                          className={`map-chip-btn ${isSelected ? 'active' : ''}`}
                          onClick={() => handleSelectChip(chip)}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Specific House / Street / Landmark Input */}
                <div className="street-detail-wrap" style={{ position: 'relative', marginBottom: 10 }}>
                  <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4, display: 'block' }}>
                    {lang === 'km' ? '🏠 លេខផ្ទះ លេខផ្លូវ ឬអគារសម្គាល់' : '🏠 House Number, Street, or Landmark Details'}
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      className="form-control"
                      placeholder={lang === 'km' ? 'ឧទាហរណ៍៖ ផ្ទះលេខ ២៤B ផ្លូវ ២៤០ សង្កាត់ចតុមុខ' : 'e.g. #24B, St. 240, Sangkat Chaktomuk'}
                      value={streetDetail}
                      onChange={(e) => handleStreetDetailChange(e.target.value)}
                      style={{ paddingRight: 36 }}
                    />
                    {streetDetail && (
                      <button
                        type="button"
                        onClick={() => handleStreetDetailChange('')}
                        style={{
                          position: 'absolute',
                          right: 12,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          fontSize: 14,
                          padding: 4,
                        }}
                        title="Clear"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Selected Address Summary Banner */}
                {address && (
                  <div className="selected-address-summary-banner">
                    <div className="summary-banner-content">
                      <span className="summary-banner-pin">📍</span>
                      <div className="summary-banner-text">
                        <strong style={{ fontSize: 11.5, color: '#c5a059', display: 'block' }}>
                          {locationSource === 'gps'
                            ? (lang === 'km' ? 'ទីតាំងបច្ចុប្បន្នត្រូវបានជ្រើសរើស' : 'Current GPS Location Selected')
                            : (lang === 'km' ? 'ទីតាំងដឹកជញ្ជូនក្នុងប្រទេសកម្ពុជា' : 'Cambodian Delivery Address Selected')}
                        </strong>
                        <span style={{ fontSize: 12, wordBreak: 'break-word', color: 'var(--text-primary)' }}>{address}</span>
                      </div>
                    </div>
                    {userCoords && (
                      <span className="coords-pill">
                        {userCoords.lat.toFixed(4)}°N, {userCoords.lng.toFixed(4)}°E
                      </span>
                    )}
                  </div>
                )}

                {/* Location Error Alert */}
                {locationError && (
                  <div className="location-error-alert">
                    <span>⚠️</span>
                    <span>{locationError}</span>
                  </div>
                )}

                {/* 3. Integrated Google Map on the website */}
                {showMap && (
                  <div className="checkout-map-card">
                    <div className="checkout-map-head">
                      <span className="checkout-map-title">
                        🗺️ {lang === 'km' ? 'ផែនទីដឹកជញ្ជូន Google Map' : 'Google Map Delivery Pinpoint'}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {locationConfirmed && (
                          <span className="checkout-map-live-pill">
                            <span className="map-live-dot" />
                            <span>
                              {locationSource === 'gps'
                                ? (lang === 'km' ? 'ទីតាំងបច្ចុប្បន្នផ្ទាល់' : 'Live GPS Pinpoint')
                                : (lang === 'km' ? 'កម្ពុជា' : 'Cambodia Verified')}
                            </span>
                          </span>
                        )}
                        <a
                          href={externalMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="checkout-map-external-link"
                        >
                          {lang === 'km' ? 'បើក Google Maps ↗' : 'Open in Google Maps ↗'}
                        </a>
                      </div>
                    </div>
                    <div className="checkout-map-viewport">
                      <iframe
                        title="Google Maps Delivery Location"
                        src={mapEmbedUrl}
                        width="100%"
                        height="190"
                        style={{ border: 0, display: 'block' }}
                        allowFullScreen=""
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                      <div className="checkout-map-marker-pin" title={address || 'Delivery Location'}>
                        <span className="pin-pulse" />
                        <span className="pin-icon">📍</span>
                      </div>
                    </div>
                    <div className="checkout-map-footer">
                      <span>
                        💡 {lang === 'km'
                          ? 'ផែនទីបង្ហាញទីតាំងជាក់ស្តែងរបស់អ្នក ឬទីតាំងដែលបានជ្រើសរើសក្នុងប្រទេសកម្ពុជា'
                          : 'Map displays your real-time current location or selected location within Cambodia'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div style={{ marginBottom: 16 }}>
                <label className="form-label" style={{ fontWeight: 700, marginBottom: 10, display: 'block', fontSize: 13 }}>{t.paymentMethodTitle} *</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  {/* COD Button */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '18px 12px',
                      height: 100,
                      gap: 6,
                      borderRadius: 18,
                      border: paymentMethod === 'cod' ? '2.5px solid var(--accent, #c5a059)' : '2px solid var(--border, #e5e7eb)',
                      background: paymentMethod === 'cod'
                        ? 'linear-gradient(135deg, rgba(212,175,55,0.15) 0%, rgba(212,175,55,0.05) 100%)'
                        : 'var(--card-bg, #fff)',
                      boxShadow: paymentMethod === 'cod'
                        ? '0 4px 20px rgba(212,175,55,0.25)'
                        : '0 2px 8px rgba(0,0,0,0.06)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      position: 'relative',
                      overflow: 'hidden',
                    }}
                  >
                    {paymentMethod === 'cod' && (
                      <span style={{
                        position: 'absolute', top: 8, right: 8,
                        width: 18, height: 18, borderRadius: '50%',
                        background: 'var(--accent, #c5a059)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 10, color: '#000', fontWeight: 900,
                      }}>✓</span>
                    )}
                    <span style={{ fontSize: 26, lineHeight: 1 }}>💵</span>
                    <span style={{ fontWeight: 800, fontSize: 12.5, color: paymentMethod === 'cod' ? 'var(--accent, #c5a059)' : 'var(--text-primary)', textAlign: 'center', lineHeight: 1.3 }}>{t.methodCodTitle}</span>
                    <span style={{ fontSize: 10, opacity: 0.7, textAlign: 'center', lineHeight: 1.3, color: 'var(--text-secondary)' }}>{t.methodCodSub}</span>
                  </button>

                  {/* KHQR Button */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('khqr')}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '18px 12px',
                      height: 100,
                      gap: 6,
                      borderRadius: 18,
                      border: paymentMethod === 'khqr' ? '2.5px solid var(--accent, #c5a059)' : '2px solid var(--border, #e5e7eb)',
                      background: paymentMethod === 'khqr'
                        ? 'linear-gradient(135deg, rgba(212,175,55,0.15) 0%, rgba(212,175,55,0.05) 100%)'
                        : 'var(--card-bg, #fff)',
                      boxShadow: paymentMethod === 'khqr'
                        ? '0 4px 20px rgba(212,175,55,0.25)'
                        : '0 2px 8px rgba(0,0,0,0.06)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      position: 'relative',
                      overflow: 'hidden',
                    }}
                  >
                    {paymentMethod === 'khqr' && (
                      <span style={{
                        position: 'absolute', top: 8, right: 8,
                        width: 18, height: 18, borderRadius: '50%',
                        background: 'var(--accent, #c5a059)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 10, color: '#000', fontWeight: 900,
                      }}>✓</span>
                    )}
                    <span style={{ fontSize: 26, lineHeight: 1 }}>🇰🇭</span>
                    <span style={{ fontWeight: 800, fontSize: 12.5, color: paymentMethod === 'khqr' ? 'var(--accent, #c5a059)' : 'var(--text-primary)', textAlign: 'center', lineHeight: 1.3 }}>{t.methodKhqrTitle}</span>
                    <span style={{ fontSize: 10, opacity: 0.7, textAlign: 'center', lineHeight: 1.3, color: 'var(--text-secondary)' }}>{t.methodKhqrSub}</span>
                  </button>
                </div>

                {paymentMethod === 'cod' && (
                  <div style={{ marginTop: 12, padding: '12px 14px', background: 'rgba(212, 175, 55, 0.08)', border: '1px solid rgba(212, 175, 55, 0.3)', borderRadius: 12, fontSize: 12.5 }}>
                    <div style={{ fontWeight: 700, color: 'var(--accent-dark, #b45309)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <span>⚡</span>
                      <span>{t.codHighlight}</span>
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                      <li>{t.codBullet1}</li>
                      <li>{t.codBullet2}</li>
                      <li>{t.codBullet3}</li>
                      <li>{t.codBullet4}</li>
                    </ul>
                  </div>
                )}
              </div>

              <div style={{ background: 'var(--warm-gray)', padding: 14, borderRadius: 12, marginBottom: 16, fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>{t.subtotal}</span>
                  <span>{formatUSD(subtotal)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>{t.delivery}</span>
                  <span>{shipping === 0 ? t.free : formatUSD(shipping)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 16, borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                  <span>{t.total}</span>
                  <span>
                    {formatUSD(total)} ({formatKHR(total)})
                  </span>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-full" disabled={loading} style={{ height: 46, fontSize: 14.5, fontWeight: 700 }}>
                {loading ? t.processing : paymentMethod === 'khqr' ? t.confirmKhqrBtn : t.confirmCodBtn}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── 6. Customer Orders Modal (COD Lifecycle & Live Tracking) ────────── */
export function OrdersModal({ open, orders, onClose, lang: customLang }) {
  const lang = customLang || getLang();
  const [expandedFlow, setExpandedFlow] = useState({});
  const [copiedTracking, setCopiedTracking] = useState(null);
  const [confirmingNum, setConfirmingNum] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);

  const getReceiptBreakdown = (order) => {
    const itemSubtotal = (order.products || []).reduce(
      (sum, product) => sum + Number(product.price || 0) * Number(product.qty || 0),
      0
    );
    const total = Number(order.total || 0);
    const subtotal = Number(order.subtotal ?? total);
    const shipping = Number(order.shipping || 0);
    const storedBreakdownMatchesItems = Math.abs(subtotal + shipping - total) < 0.01
      && Math.abs(subtotal - itemSubtotal) < 0.01;

    return storedBreakdownMatchesItems
      ? { subtotal, shipping }
      : { subtotal: itemSubtotal, shipping: Math.max(0, total - itemSubtotal) };
  };

  if (!open) return null;

  const toggleFlow = (num) => {
    setExpandedFlow((prev) => ({ ...prev, [num]: !prev[num] }));
  };

  const handleCopy = (text, num) => {
    navigator.clipboard?.writeText(text);
    setCopiedTracking(num);
    notify(lang === 'km' ? `បានចម្លងលេខ Tracking "${text}" រួចរាល់! 📋` : `Tracking number "${text}" copied! 📋`, 'success', 2200);
    setTimeout(() => setCopiedTracking(null), 2500);
  };

  const handleConfirmReceived = async (orderNum) => {
    if (
      !window.confirm(
        lang === 'km'
          ? `តើលោកអ្នកពិតជាបានទទួលកញ្ចប់ទំនិញ #${orderNum} និងបានប្រគល់សាច់ប្រាក់ជូនអ្នកដឹកជញ្ជូនរួចហើយមែនទេ?`
          : `Please confirm that you have received order #${orderNum} and paid cash to the courier.`
      )
    ) {
      return;
    }

    setConfirmingNum(orderNum);

    // Update orders in localStorage and trigger store sync
    const currentOrders = getOrders();
    const updated = currentOrders.map((ord) => {
      if (ord.num === orderNum) {
        return {
          ...ord,
          status: 'delivered',
          payment_status: 'paid',
          payment: lang === 'km' ? 'បានទូទាត់សាច់ប្រាក់' : 'COD Paid (Cash)',
          delivered_at: new Date().toISOString(),
          customer_confirmed: true,
        };
      }
      return ord;
    });
    saveOrders(updated);

    try {
      await api.post(`/orders/${orderNum}/confirm-delivery`, {}, false);
    } catch (_) {}

    setConfirmingNum(null);
    notify(
      lang === 'km'
        ? `🎉 អបអរសាទរ! លោកអ្នកបានបញ្ជាក់ការទទួលទំនិញ #${orderNum} ជោគជ័យ។ ប្រតិបត្តិការត្រូវបានបញ្ចប់រួចរាល់ 🏁`
        : `🎉 Congratulations! Order #${orderNum} marked as received. Transaction completed (Delivered & Paid) 🏁`,
      'success',
      4500
    );
  };

  const getStageIndex = (status, paymentStatus) => {
    const s = String(status || '').toLowerCase();
    const p = String(paymentStatus || '').toLowerCase();
    if (s === 'delivered' || (p === 'paid' && s !== 'pending' && s !== 'processing')) return 5;
    if (s === 'shipped') return 4;
    if (s === 'processing' || s === 'confirmed') return 3;
    return 2; // stage 2: order received / pending
  };

  const STAGES = lang === 'en' ? [
    {
      stage: 1,
      actor: '[Customer]',
      title: 'Checkout',
      sub: 'Customer selected Cash on Delivery checkout method',
      icon: '🛒',
    },
    {
      stage: 2,
      actor: '[System]',
      title: 'Order Received',
      sub: 'System accepted the order immediately without prior payment check',
      icon: '📥',
    },
    {
      stage: 3,
      actor: '[Store Staff]',
      title: 'Packaging Goods',
      sub: 'Store staff prepares items, inspects quality, and packages securely',
      icon: '📦',
    },
    {
      stage: 4,
      actor: '[Courier]',
      title: 'Out for Delivery',
      sub: 'Courier delivers items with real-time tracking — Unpaid (prepare cash)',
      icon: '🚚',
    },
    {
      stage: 5,
      actor: '[Completed]',
      title: 'Delivered & Paid',
      sub: 'Customer receives package, pays cash to courier, and completes the order',
      icon: '🏁',
    },
  ] : [
    {
      stage: 1,
      actor: '[អតិថិជន]',
      title: 'ការបញ្ជាទិញ',
      sub: 'អតិថិជនជ្រើសរើសទូទាត់សាច់ប្រាក់ពេលទទួលទំនិញ',
      icon: '🛒',
    },
    {
      stage: 2,
      actor: '[ប្រព័ន្ធហាង]',
      title: 'បានទទួលការកុម្ម៉ង់',
      sub: 'ប្រព័ន្ធទទួលយកការកុម្ម៉ង់ភ្លាមៗ ដោយមិនបាច់បង់ប្រាក់ជាមុនឡើយ',
      icon: '📥',
    },
    {
      stage: 3,
      actor: '[បុគ្គលិកហាង]',
      title: 'វេចខ្ចប់ទំនិញ',
      sub: 'បុគ្គលិករៀបចំទំនិញ ពិនិត្យគុណភាព និងវេចខ្ចប់យ៉ាងមានសុវត្ថិភាព',
      icon: '📦',
    },
    {
      stage: 4,
      actor: '[ក្រុមហ៊ុនដឹកជញ្ជូន]',
      title: 'កំពុងដឹកជញ្ជូន',
      sub: 'ក្រុមហ៊ុនដឹកជញ្ជូនយកទំនិញទៅដឹកជូន (សូមត្រៀមសាច់ប្រាក់ពេលទំនិញមកដល់)',
      icon: '🚚',
    },
    {
      stage: 5,
      actor: '[អតិថិជន & ហាង]',
      title: 'បានដឹកជញ្ជូនរួចរាល់',
      sub: 'អតិថិជនទទួលបានទំនិញ និងប្រគល់សាច់ប្រាក់ជូនអ្នកដឹកជញ្ជូនរួចរាល់',
      icon: '🏁',
    },
  ];

  const getStatusText = (status) => {
    const s = String(status || 'pending').toLowerCase();
    if (lang === 'km') {
      if (s === 'delivered') return 'បានដឹកជញ្ជូនរួច';
      if (s === 'shipped') return 'កំពុងដឹកជញ្ជូន';
      if (s === 'processing' || s === 'confirmed') return 'កំពុងដំណើរការ';
      if (s === 'cancelled') return 'បានបោះបង់';
      return 'កំពុងរង់ចាំ';
    }
    return String(status || 'pending').toUpperCase();
  };

  const handleDeleteOrder = (orderNum) => {
    const confirmMsg = lang === 'km'
      ? `តើអ្នកចង់លុបការបញ្ជាទិញ #${orderNum} នេះចេញពីបញ្ជីមែនទេ?`
      : `Are you sure you want to delete order #${orderNum}?`;
    if (!window.confirm(confirmMsg)) return;

    const currentOrders = getOrders();
    const updated = currentOrders.filter((ord) => ord.num !== orderNum);
    saveOrders(updated);
    notify(
      lang === 'km' ? `បានលុបការបញ្ជាទិញ #${orderNum} រួចរាល់` : `Order #${orderNum} deleted`,
      'info',
      2000
    );
  };

  const handleClearAllOrders = () => {
    const confirmMsg = lang === 'km'
      ? `តើអ្នកចង់លុបប្រវត្តិការបញ្ជាទិញទាំងអស់ (${orders.length}) មែនទេ?`
      : `Are you sure you want to delete all orders (${orders.length})?`;
    if (!window.confirm(confirmMsg)) return;
    saveOrders([]);
    notify(
      lang === 'km' ? 'បានលុបការបញ្ជាទិញទាំងអស់ជោគជ័យ' : 'All orders deleted',
      'info',
      2000
    );
  };

  const receiptBreakdown = receiptOrder ? getReceiptBreakdown(receiptOrder) : null;

  return (
    <>
    <div
      className="modal-overlay open"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal modal-lg orders-modal-dialog">
        <div className="modal-header orders-modal-header">
          <div className="orders-modal-title-wrap">
            <h3 className="orders-modal-title">
              <span>🛍️</span>
              <span>{lang === 'km' ? `ការបញ្ជាទិញ & ការតាមដាន (${orders.length})` : `My Orders & Delivery Tracking (${orders.length})`}</span>
            </h3>
            <span className="orders-modal-sub">
              {lang === 'km' ? 'ការតាមដានការដឹកជញ្ជូន និងដំណាក់កាលបញ្ជាទិញជាក់ស្ដែង' : 'Real-time Order Tracking & Delivery Lifecycle'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {orders.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{
                  fontSize: 11.5,
                  color: '#ef4444',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  borderRadius: 999,
                  padding: '4px 10px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                }}
                onClick={handleClearAllOrders}
                title={lang === 'km' ? 'លុបការបញ្ជាទិញទាំងអស់' : 'Delete All Orders'}
              >
                <span>🗑️</span>
                <span>{lang === 'km' ? 'លុបទាំងអស់' : 'Delete All'}</span>
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        <div className="modal-body orders-modal-body">
          {!orders.length ? (
            <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-secondary)' }}>
              <div style={{ fontSize: 42, marginBottom: 12 }}>📦</div>
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>
                {lang === 'km' ? 'មិនទាន់មានការបញ្ជាទិញនៅឡើយទេ' : 'No orders yet'}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {lang === 'km' ? 'ការបញ្ជាទិញរបស់អ្នកនឹងបង្ហាញនៅទីនេះ ជាមួយការតាមដានជាក់ស្ដែង។' : 'Your placed orders will appear here with live tracking.'}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {orders.map((o) => {
                const currentStage = getStageIndex(o.status, o.payment_status);
                const isCod = (o.payment_method === 'cod') || String(o.payment || '').toLowerCase().includes('cash');
                const isDelivered = String(o.status || '').toLowerCase() === 'delivered';
                const isPaid = (o.payment_status === 'paid') || isDelivered;
                const trackingCode = o.tracking_number && o.tracking_number !== 'PENDING'
                  ? o.tracking_number
                  : `JT-${String(o.num).replace(/\D/g, '').slice(-6) || '892101'}KH`;
                const courierName = o.courier && o.courier !== 'Pending Assignment' ? o.courier : (lang === 'km' ? 'ក្រុមហ៊ុន J&T Express' : 'J&T Express 🚚');
                const isExpanded = Boolean(expandedFlow[o.num]);

                return (
                  <div key={o.num} className="order-tracking-card">
                    {/* Order Head Bar */}
                    <div className="order-card-head">
                      <div className="order-id-info">
                        <div className="order-id-num-row">
                          <strong className="order-id-badge">#{o.num}</strong>
                          <span className="order-date-text">· {o.date}</span>
                        </div>
                        <div className="order-recipient-info">
                          {lang === 'km' ? 'អ្នកទទួល:' : 'Recipient:'} <strong>{o.customer?.name}</strong> ({o.customer?.phone}) · {o.customer?.address}
                        </div>
                      </div>

                      {/* Badges */}
                      <div className="order-card-badges">
                        {isCod ? (
                          <span
                            className="order-badge-pill"
                            style={{
                              background: isPaid ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.14)',
                              color: isPaid ? '#059669' : '#b45309',
                              border: isPaid ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(245, 158, 11, 0.35)',
                            }}
                          >
                            {isPaid
                              ? (lang === 'km' ? '✓ បង់រួចរាល់' : '✓ COD · PAID')
                              : (lang === 'km' ? 'មិនទាន់បង់ប្រាក់' : 'COD · UNPAID')}
                          </span>
                        ) : (
                          <span className="order-badge-pill" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                            {lang === 'km' ? '✓ បង់រួចតាម KHQR' : '✓ KHQR PAID'}
                          </span>
                        )}

                        <span
                          className="order-badge-pill"
                          style={{
                            background: isDelivered ? 'rgba(16, 185, 129, 0.12)' : 'rgba(212, 175, 55, 0.14)',
                            color: isDelivered ? '#059669' : 'var(--accent-dark, #b45309)',
                            border: '1px solid var(--border)',
                            textTransform: 'uppercase',
                          }}
                        >
                          {getStatusText(o.status)}
                        </span>

                        {isPaid && (
                          <button
                            type="button"
                            className="order-receipt-btn"
                            onClick={() => setReceiptOrder(o)}
                          >
                            <span aria-hidden="true">🧾</span>
                            <span>{lang === 'km' ? 'មើលបង្កាន់ដៃ' : 'View Receipt'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{
                            padding: '3px 8px',
                            fontSize: 11,
                            color: '#ef4444',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            borderRadius: 8,
                            background: 'rgba(239, 68, 68, 0.06)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            cursor: 'pointer',
                          }}
                          onClick={() => handleDeleteOrder(o.num)}
                          title={lang === 'km' ? 'លុបការបញ្ជាទិញនេះ' : 'Delete this order'}
                        >
                          <span>🗑️</span>
                          <span>{lang === 'km' ? 'លុប' : 'Delete'}</span>
                        </button>
                      </div>
                    </div>

                    {/* COD Payment Status Alert Box */}
                    {isCod && (
                      <div className={`order-alert-box ${isPaid ? 'paid' : ''}`}>
                        <div className="order-alert-content">
                          <span className="order-alert-icon">{isPaid ? '✅' : '💵'}</span>
                          <div>
                            <div className="order-alert-title">
                              {isPaid
                                ? (lang === 'km' ? 'ប្រតិបត្តិការត្រូវបានបញ្ចប់ — ទទួលបានទំនិញ និងទូទាត់ប្រាក់រួចរាល់' : 'Transaction Completed — Goods Received & Paid')
                                : (lang === 'km' ? 'ទូទាត់ពេលទទួលទំនិញ — មិនទាន់បង់ប្រាក់' : 'Cash on Delivery (COD) — Unpaid')}
                            </div>
                            <div className="order-alert-desc">
                              {isPaid
                                ? (lang === 'km' ? 'អរគុណសម្រាប់ការគាំទ្រហាង Fashion Store! បានដឹកជញ្ជូន និងបង់ប្រាក់រួចរាល់' : 'Thank you for supporting Fashion Store! (Delivered & Paid)')
                                : (lang === 'km'
                                    ? `សូមត្រៀមសាច់ប្រាក់ចំនួន ${formatUSD(o.total)} (${formatKHR(o.total)}) ប្រគល់ជូនអ្នកដឹកជញ្ជូនពេលទំនិញមកដល់។`
                                    : `Please prepare ${formatUSD(o.total)} (${formatKHR(o.total)}) cash to give to the courier upon arrival.`)}
                            </div>
                          </div>
                        </div>

                        {/* Courier & Tracking Code Pill */}
                        <div className="order-courier-pill">
                          <span style={{ color: 'var(--text-muted)' }}>{courierName}</span>
                          <code className="courier-tracking-code">{trackingCode}</code>
                          <button
                            type="button"
                            className="courier-copy-btn"
                            onClick={() => handleCopy(trackingCode, o.num)}
                            title={lang === 'km' ? 'ចម្លងលេខកូដ' : 'Copy Tracking Number'}
                          >
                            {copiedTracking === o.num ? (lang === 'km' ? '✓ បានចម្លង' : '✓ Copied') : '📋'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* ── Visual 5-Stage Stepper / Progress Bar with Dynamic Connecting Line ── */}
                    <div style={{ padding: '8px 0 4px' }}>
                      <div className="order-stepper-header">
                        <span className="order-stepper-label">
                          {lang === 'km' ? 'ដំណាក់កាលបញ្ជាទិញ' : 'Order Lifecycle Progress'}
                        </span>
                        <button
                          type="button"
                          className="order-stepper-toggle"
                          onClick={() => toggleFlow(o.num)}
                        >
                          {isExpanded
                            ? (lang === 'km' ? '▲ បង្រួម' : '▲ Hide Details')
                            : (lang === 'km' ? '▼ មើលលម្អិតទាំង ៥ ដំណាក់កាល' : '▼ View 5 Steps')}
                        </button>
                      </div>

                      {/* Horizontal Stepper with Continuous Connecting Line */}
                      <div className="order-stepper-track-wrap">
                        <div className="order-stepper-connector-line">
                          <div
                            className="order-stepper-connector-fill"
                            style={{
                              width: `${Math.max(0, Math.min(100, ((currentStage - 1) / 4) * 100))}%`,
                            }}
                          />
                        </div>

                        <div className="order-stepper-grid">
                          {STAGES.map((s) => {
                            const isPassed = currentStage >= s.stage;
                            const isCurrent = currentStage === s.stage;

                            return (
                              <div
                                key={s.stage}
                                className={`order-step-item ${isPassed ? 'is-passed' : ''} ${isCurrent ? 'is-current' : ''}`}
                              >
                                <div className="order-step-bubble">
                                  {isPassed && s.stage < currentStage ? '✓' : s.icon}
                                </div>

                                <div className="order-step-title">
                                  {s.title}
                                </div>
                                <div className="order-step-actor">
                                  {s.actor}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Detailed Flow Explanation Drawer (Accordion) */}
                      {isExpanded && (
                        <div
                          style={{
                            marginTop: 12,
                            padding: '10px 12px',
                            background: 'var(--bg-elevated, #f8fafc)',
                            border: '1px solid var(--border)',
                            borderRadius: 12,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                            fontSize: 12,
                          }}
                        >
                          {STAGES.map((s) => {
                            const isPassed = currentStage >= s.stage;
                            const isCurrent = currentStage === s.stage;

                            return (
                              <div
                                key={s.stage}
                                style={{
                                  display: 'flex',
                                  alignItems: 'flex-start',
                                  gap: 10,
                                  padding: '8px 10px',
                                  borderRadius: 8,
                                  background: isCurrent ? 'rgba(212, 175, 55, 0.12)' : 'transparent',
                                  borderLeft: isCurrent ? '3px solid #d4af37' : '3px solid transparent',
                                }}
                              >
                                <span style={{ fontSize: 16 }}>{s.icon}</span>
                                <div style={{ flex: 1 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                    <strong style={{ color: isCurrent ? '#b45309' : isPassed ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                                      {s.stage}. {s.title}
                                    </strong>
                                    {isCurrent && (
                                      <span style={{ fontSize: 10, background: '#f59e0b', color: '#fff', padding: '1px 6px', borderRadius: 10, fontWeight: 700 }}>
                                        {lang === 'km' ? 'ដំណាក់កាលបច្ចុប្បន្ន' : 'Current Stage'}
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                                    {s.sub}
                                  </div>
                                </div>
                                <span style={{ fontSize: 11.5, color: isPassed ? '#10b981' : 'var(--text-muted)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                                  {isPassed ? (lang === 'km' ? '✓ រួចរាល់' : '✓ Done') : (lang === 'km' ? 'រង់ចាំ' : 'Waiting')}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* ── User Delivery & Cash Confirmation (Controlled by Customer) ── */}
                    {isCod && !isDelivered && (
                      <div className="order-confirm-box">
                        <div className="order-confirm-info">
                          <div className="order-confirm-head">
                            <span>💵🎁</span>
                            <span>{lang === 'km' ? '[អតិថិជន] ទទួលទំនិញ និងប្រគល់សាច់ប្រាក់' : '[Customer] Receives Goods & Pays Cash'}</span>
                          </div>
                          <div className="order-confirm-desc">
                            {currentStage >= 4
                              ? (lang === 'km'
                                  ? `តើលោកអ្នកបានទទួលកញ្ចប់ទំនិញ និងប្រគល់សាច់ប្រាក់ចំនួន ${formatUSD(o.total)} (${formatKHR(o.total)}) ជូនអ្នកដឹកជញ្ជូនរួចហើយឬនៅ? សូមចុចប៊ូតុងខាងស្ដាំដើម្បីបញ្ជាក់ និងបញ្ចប់ប្រតិបត្តិការ៖`
                                  : `Did you receive your package and pay ${formatUSD(o.total)} (${formatKHR(o.total)}) cash to the delivery driver? Click the button to confirm and complete transaction:`)
                              : (lang === 'km'
                                  ? `នៅពេលទំនិញមកដល់ និងបានប្រគល់សាច់ប្រាក់ចំនួន ${formatUSD(o.total)} (${formatKHR(o.total)}) រួចរាល់ សូមចូលមកទីនេះដើម្បីចុចបញ្ជាក់ការទទួលទំនិញ។`
                                  : `When goods arrive and cash payment is handed over, return here to confirm delivery.`)}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="order-confirm-btn"
                          onClick={() => handleConfirmReceived(o.num)}
                          disabled={confirmingNum === o.num}
                        >
                          <span>✅</span>
                          <span>
                            {confirmingNum === o.num
                              ? (lang === 'km' ? 'កំពុងបញ្ជាក់…' : 'Confirming…')
                              : (lang === 'km' ? '✓ ខ្ញុំបានទទួលទំនិញ និងប្រគល់ប្រាក់រួចរាល់' : '✓ I Received Goods & Paid Cash')}
                          </span>
                        </button>
                      </div>
                    )}

                    {isCod && isDelivered && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: '10px 14px',
                          borderRadius: 10,
                          background: 'rgba(16, 185, 129, 0.08)',
                          border: '1px solid rgba(16, 185, 129, 0.25)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 8,
                          fontSize: 12,
                          color: '#059669',
                          fontWeight: 600,
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>🏁</span>
                          <span>{lang === 'km' ? '[ប្រព័ន្ធ] បញ្ចប់ប្រតិបត្តិការជោគជ័យ' : '[System] Transaction Completed (Delivered & Paid)'}</span>
                        </span>
                        <span style={{ fontSize: 11, background: '#10b981', color: '#fff', padding: '2px 8px', borderRadius: 10 }}>
                          {lang === 'km' ? '✓ អតិថិជនបានបញ្ជាក់លើប្រព័ន្ធរួចរាល់' : '✓ Customer confirmed on website'}
                        </span>
                      </div>
                    )}

                    {/* Products Row */}
                    <div className="order-bottom-row" style={{ alignItems: 'flex-start' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, flex: 1 }}>
                        {(o.products || []).map((product, index) => (
                          <div
                            key={`${product.sku || product.name}-${index}`}
                            style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}
                          >
                            <img
                              src={product.image || ORDER_ITEM_FALLBACK_IMAGE}
                              alt={product.name}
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
                                background: 'var(--card-bg)',
                              }}
                            />
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontWeight: 700, fontSize: 12.5, overflowWrap: 'anywhere' }}>{product.name}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                                {product.size ? `${lang === 'km' ? 'ទំហំ' : 'Size'}: ${product.size}` : ''}
                                {product.color ? `${product.size ? ' · ' : ''}${lang === 'km' ? 'ពណ៌' : 'Color'}: ${product.color}` : ''}
                                {' · '}×{product.qty}
                              </div>
                              <div style={{ fontSize: 11.5, fontWeight: 700, marginTop: 2 }}>
                                {formatUSD(product.price)} {lang === 'km' ? 'ក្នុងមួយ' : 'each'}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="order-total-price">
                        {formatUSD(o.total)} <span className="order-total-khr">({formatKHR(o.total)})</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
    {receiptOrder && (
      <div
        className="modal-overlay open customer-receipt-overlay"
        onClick={(event) => {
          if (event.target === event.currentTarget) setReceiptOrder(null);
        }}
      >
        <div className="modal customer-receipt-dialog" role="dialog" aria-modal="true" aria-label={lang === 'km' ? 'បង្កាន់ដៃការទិញ' : 'Purchase receipt'}>
          <div className="customer-receipt-toolbar">
            <strong>{lang === 'km' ? 'បង្កាន់ដៃការទិញ' : 'Purchase Receipt'}</strong>
            <div className="customer-receipt-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                {lang === 'km' ? 'បោះពុម្ពបង្កាន់ដៃ' : 'Print Receipt'}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReceiptOrder(null)}>
                {lang === 'km' ? 'បិទ' : 'Close'}
              </button>
            </div>
          </div>

          <article className="customer-order-receipt-paper">
            <header className="customer-receipt-heading">
              <div className="customer-receipt-brand">Fashion Store</div>
              <div>{lang === 'km' ? 'បង្កាន់ដៃទិញទំនិញ' : 'Purchase Receipt'}</div>
              <span className="customer-receipt-paid">{lang === 'km' ? 'បានបង់ប្រាក់' : 'PAID'}</span>
            </header>

            <div className="customer-receipt-meta">
              <div>
                <span>{lang === 'km' ? 'លេខបញ្ជាទិញ' : 'Order number'}</span>
                <strong>#{receiptOrder.num}</strong>
              </div>
              <div>
                <span>{lang === 'km' ? 'កាលបរិច្ឆេទ' : 'Order date'}</span>
                <strong>{receiptOrder.date}</strong>
              </div>
            </div>

            <section className="customer-receipt-customer">
              <h4>{lang === 'km' ? 'ព័ត៌មានអតិថិជន' : 'Customer'}</h4>
              <strong>{receiptOrder.customer?.name || receiptOrder.name || (lang === 'km' ? 'អតិថិជន' : 'Customer')}</strong>
              {(receiptOrder.customer?.phone || receiptOrder.phone) && <span>{receiptOrder.customer?.phone || receiptOrder.phone}</span>}
              {(receiptOrder.customer?.address || receiptOrder.address) && <span>{receiptOrder.customer?.address || receiptOrder.address}</span>}
            </section>

            <table className="customer-receipt-items">
              <thead>
                <tr>
                  <th>{lang === 'km' ? 'ទំនិញ' : 'Item'}</th>
                  <th>{lang === 'km' ? 'ចំនួន' : 'Qty'}</th>
                  <th>{lang === 'km' ? 'តម្លៃ' : 'Price'}</th>
                  <th>{lang === 'km' ? 'សរុប' : 'Total'}</th>
                </tr>
              </thead>
              <tbody>
                {(receiptOrder.products || []).map((product, index) => (
                  <tr key={`${product.sku || product.name}-${index}`}>
                    <td>
                      <strong>{product.name}</strong>
                      {(product.size || product.color) && (
                        <small>{[product.size && `${lang === 'km' ? 'ទំហំ' : 'Size'}: ${product.size}`, product.color && `${lang === 'km' ? 'ពណ៌' : 'Color'}: ${product.color}`].filter(Boolean).join(' · ')}</small>
                      )}
                    </td>
                    <td>{product.qty}</td>
                    <td>{formatUSD(product.price)}</td>
                    <td>{formatUSD(Number(product.price || 0) * Number(product.qty || 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="customer-receipt-totals">
              <div><span>{lang === 'km' ? 'សរុបទំនិញ' : 'Subtotal'}</span><strong>{formatUSD(receiptBreakdown.subtotal)}</strong></div>
              <div><span>{lang === 'km' ? 'ថ្លៃដឹកជញ្ជូន' : 'Delivery'}</span><strong>{receiptBreakdown.shipping > 0 ? formatUSD(receiptBreakdown.shipping) : (lang === 'km' ? 'ឥតគិតថ្លៃ' : 'Free')}</strong></div>
              <div className="customer-receipt-grand-total"><span>{lang === 'km' ? 'បានបង់សរុប' : 'Total paid'}</span><strong>{formatUSD(receiptOrder.total)}</strong></div>
              <div className="customer-receipt-khr">{formatKHR(receiptOrder.total)}</div>
            </div>

            <footer className="customer-receipt-footer">
              <div><span>{lang === 'km' ? 'វិធីបង់ប្រាក់' : 'Payment method'}:</span> {receiptOrder.payment || (lang === 'km' ? 'សាច់ប្រាក់ពេលដឹកជញ្ជូន' : 'Cash on Delivery')}</div>
              {receiptOrder.tracking_number && <div><span>{lang === 'km' ? 'លេខតាមដាន' : 'Tracking number'}:</span> {receiptOrder.tracking_number}</div>}
              <p>{lang === 'km' ? 'អរគុណសម្រាប់ការទិញទំនិញជាមួយ Fashion Store!' : 'Thank you for shopping with Fashion Store!'}</p>
            </footer>
          </article>
        </div>
      </div>
    )}
    </>
  );
}


