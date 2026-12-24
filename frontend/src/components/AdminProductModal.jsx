import React, { useEffect, useState } from 'react';
import { api, getCategories, getLang, isInNormalGrid, isInScrollBox, notify } from '../lib/store';
import { ADMIN_T } from '../lib/adminTranslations';
import { normalizeAvailableSizes, SIZE_GROUPS } from '../lib/productSizes';

const CAT_MAP = {
  "Men's": 'men',
  "Women's": 'women',
  Kids: 'kids',
  Shoes: 'shoes',
  Accessories: 'accessories',
};

export default function AdminProductModal({ open, editingProduct, existingSkus, onClose, onSave, onDelete, lang: propLang }) {
  const currentLang = propLang || getLang();
  const t = ADMIN_T[currentLang]?.productModal || ADMIN_T.km.productModal;
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [cat, setCat] = useState("Men's");
  const [brand, setBrand] = useState('');
  const [status, setStatus] = useState('active');
  const [price, setPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [stock, setStock] = useState('');
  const [sales, setSales] = useState('');
  const [image, setImage] = useState('');
  const [desc, setDesc] = useState('');
  const [inScrollBox, setInScrollBox] = useState(false);
  const [inNormalGrid, setInNormalGrid] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [availableSizes, setAvailableSizes] = useState([]);
  const [activeSizeGroup, setActiveSizeGroup] = useState('men');
  const [customShoeSize, setCustomShoeSize] = useState('');
  const [availableCategories, setAvailableCategories] = useState(() => getCategories());

  useEffect(() => {
    if (open) {
      setAvailableCategories(getCategories());
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setName(editingProduct.name || '');
      setSku(editingProduct.sku || '');
      setCat(editingProduct.cat || "Men's");
      setBrand(editingProduct.brand || '');
      setStatus(editingProduct.status || 'active');
      setPrice(editingProduct.price !== undefined ? String(editingProduct.price) : '');
      setSalePrice(editingProduct.sale_price != null ? String(editingProduct.sale_price) : '');
      setStock(editingProduct.stock !== undefined ? String(editingProduct.stock) : '');
      setSales(editingProduct.sales !== undefined ? String(editingProduct.sales) : '0');
      setImage(editingProduct.image || '');
      setDesc(editingProduct.description || editingProduct.desc || '');
      setInScrollBox(isInScrollBox(editingProduct));
      setInNormalGrid(isInNormalGrid(editingProduct));
      setIsNew(Boolean(editingProduct.isNew));
      setFeatured(Boolean(editingProduct.featured));
      setAvailableSizes(normalizeAvailableSizes(editingProduct, editingProduct.cat || editingProduct.category));
      setActiveSizeGroup(normalizeAvailableSizes(editingProduct, editingProduct.cat || editingProduct.category)[0]?.group || 'men');
      setCustomShoeSize('');
    } else {
      // Clean, completely empty form when adding a new product
      setName('');
      setSku('');
      setCat("Men's");
      setBrand('');
      setStatus('active');
      setPrice('');
      setSalePrice('');
      setStock('');
      setSales('');
      setImage('');
      setDesc('');
      setInScrollBox(false);
      setInNormalGrid(false);
      setIsNew(false);
      setFeatured(false);
      setAvailableSizes([]);
      setActiveSizeGroup('men');
      setCustomShoeSize('');
    }
  }, [open, editingProduct]);

  if (!open) return null;

  const activePreset = inScrollBox && inNormalGrid ? 'both' : inScrollBox ? 'scroll' : inNormalGrid ? 'normal' : '';

  const applyPreset = (preset) => {
    if (preset === 'scroll') {
      setInScrollBox(true);
      setInNormalGrid(false);
    } else if (preset === 'normal') {
      setInScrollBox(false);
      setInNormalGrid(true);
    } else {
      setInScrollBox(true);
      setInNormalGrid(true);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Immediately display local preview so user sees the image right away
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImage(reader.result);
    };
    reader.readAsDataURL(file);

    const formData = new FormData();
    formData.append('image', file);
    try {
      const res = await api.upload('/admin/upload', formData);
      if (res.ok && res.data?.url) {
        setImage(res.data.url);
        notify(currentLang === 'km' ? 'បានបង្ហោះរូបភាពដោយជោគជ័យ!' : 'Image uploaded to server storage.', 'success', 2000);
      } else {
        notify(res.data?.message || (currentLang === 'km' ? 'មិនអាចបង្ហោះរូបភាពបានទេ' : 'Upload failed.'), 'warning', 2500);
      }
    } catch {
      notify(currentLang === 'km' ? 'កំហុសបណ្តាញពេលបង្ហោះ' : 'Upload error.', 'error', 2500);
    }
  };

  const handleSave = () => {
    const cleanName = name.trim();
    let cleanSku = sku.trim();
    if (!cleanSku) {
      cleanSku = `CS-PRD-${Math.floor(100 + Math.random() * 900)}`;
    }
    const parsedPrice = parseFloat(price);

    if (!cleanName) {
      notify('Please enter a product name.', 'error');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      notify('Please enter a valid price.', 'error');
      return;
    }
    if (!editingProduct && existingSkus.includes(cleanSku)) {
      notify(`SKU "${cleanSku}" already exists.`, 'error');
      return;
    }

    onSave({
      ...(editingProduct || {}),
      name: cleanName,
      sku: cleanSku,
      brand: brand.trim() || 'Fashion Store KH',
      cat,
      category: CAT_MAP[cat] || cat.toLowerCase().replace(/[^a-z]/g, ''),
      status,
      price: parsedPrice,
      sale_price: salePrice ? parseFloat(salePrice) : null,
      stock: stock !== '' ? parseInt(stock, 10) : 0,
      sales: sales !== '' ? parseInt(sales, 10) : 0,
      image: image.trim() || 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&q=80',
      desc: desc.trim(),
      description: desc.trim(),
      available_sizes: availableSizes,
      sizes: availableSizes.map((entry) => entry.value),
      colors: editingProduct?.colors || ['Default'],
      inScrollBox,
      inNormalGrid: (!inScrollBox && !inNormalGrid) ? true : inNormalGrid,
      isNew,
      featured,
      rating: editingProduct?.rating || 5.0,
      reviews: editingProduct?.reviews || 0,
    });
  };

  const toggleAvailableSize = (group, value) => {
    setAvailableSizes((current) => {
      const exists = current.some((entry) => entry.group === group && entry.value === value);
      return exists
        ? current.filter((entry) => !(entry.group === group && entry.value === value))
        : [...current, { group, value }];
    });
  };

  const selectAllInGroup = (group) => {
    const values = SIZE_GROUPS.find((item) => item.id === group)?.values || [];
    setAvailableSizes((current) => [
      ...current.filter((entry) => entry.group !== group),
      ...values.map((value) => ({ group, value })),
    ]);
  };

  const clearAllInGroup = (group) => {
    setAvailableSizes((current) => current.filter((entry) => entry.group !== group));
  };

  const addCustomShoeSize = () => {
    const value = customShoeSize.trim();
    if (!/^\d{1,2}(?:\.5)?$/.test(value)) {
      notify(currentLang === 'km' ? 'បញ្ចូលទំហំស្បែកជើងត្រឹមត្រូវ' : 'Enter a valid shoe size.', 'error');
      return;
    }
    setAvailableSizes((current) => {
      const exists = current.some((entry) => entry.group === 'shoes' && entry.value === value);
      return exists ? current : [...current, { group: 'shoes', value }];
    });
    setCustomShoeSize('');
  };

  const visibleSizeValues = (group) => {
    if (group.id !== 'shoes') return group.values;
    const customValues = availableSizes
      .filter((entry) => entry.group === 'shoes' && !group.values.includes(entry.value))
      .map((entry) => entry.value);
    return [...group.values, ...customValues];
  };

  return (
    <div
      className="admin-modal-overlay open"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="admin-modal luxury-product-modal">
        {/* Modal Header */}
        <div className="admin-modal-header luxury-modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="luxury-modal-icon-badge">✨</div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h3 className="admin-modal-title luxury-modal-title">
                  {editingProduct ? `${t.editTitle}: ${editingProduct.name}` : t.createTitle}
                </h3>
                {editingProduct?.sku && (
                  <span className="luxury-sku-pill">🏷️ {editingProduct.sku}</span>
                )}
                <span className={`luxury-status-badge is-${status}`}>
                  {status === 'active' ? `● ${t.statusActive}` : status === 'out_of_stock' ? `✕ ${t.statusOutOfStock}` : `◌ ${status}`}
                </span>
              </div>
              <div className="luxury-modal-subtitle">
                {editingProduct
                  ? `SKU: ${editingProduct.sku} · ${editingProduct.cat} · ${editingProduct.brand || 'Fashion Store'}`
                  : t.descPlaceholder}
              </div>
            </div>
          </div>
          <button type="button" className="luxury-modal-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {/* Modal Body: Two-Column Master-Detail Layout */}
        <div className="admin-modal-body luxury-modal-body">
          <div className="luxury-product-grid">

            {/* LEFT COLUMN: Visual Showcase, Display Grids, Badges */}
            <div className="luxury-product-left-col">
              
              {/* Product Photo Showcase */}
              <div className="luxury-imagery-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span className="luxury-card-label">📸 {t.imageryLabel}</span>
                  <span className="luxury-card-hint">{t.imageryHint}</span>
                </div>

                {/* Live Photo Frame */}
                <div className="luxury-photo-frame">
                  {image ? (
                    <img
                      src={image}
                      alt="Product preview"
                      className="luxury-photo-preview"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&q=80';
                      }}
                    />
                  ) : (
                    <div className="luxury-photo-empty">
                      <div className="luxury-photo-empty-icon">🖼️</div>
                      <span>{t.noImage}</span>
                    </div>
                  )}

                  {/* Overlaid Badges */}
                  <div className="luxury-photo-badges-overlay">
                    {isNew ? <span className="photo-badge is-new">✨ NEW</span> : <span />}
                    {featured ? <span className="photo-badge is-featured">★ FEATURED</span> : <span />}
                  </div>

                  {/* Quick Upload Hover Button */}
                  <label className="luxury-photo-upload-overlay" title={t.uploadBtn}>
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileUpload} />
                    <span>📷 {currentLang === 'km' ? 'ប្តូររូបថត' : 'Upload'}</span>
                  </label>
                </div>

                {/* Direct URL input + Upload/Clear actions */}
                <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                  <input
                    className="form-control luxury-input"
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                    placeholder={t.enterUrlPlaceholder}
                    style={{ height: 36, fontSize: 12 }}
                  />
                  <label className="luxury-btn-upload-pill" title={t.uploadBtn}>
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileUpload} />
                    ⬆
                  </label>
                  {image && (
                    <button
                      type="button"
                      className="luxury-btn-clear-pill"
                      onClick={() => setImage('')}
                      title="Clear photo"
                    >
                      ✕
                    </button>
                  )}
                </div>

              </div>

              {/* Storefront Display Grids */}
              <div className="luxury-grid-picker-card">
                <div style={{ marginBottom: 10 }}>
                  <div className="luxury-grid-picker-title">✨ {t.gridPickerTitle}</div>
                  <div className="luxury-grid-picker-sub">{t.gridPickerSub}</div>
                </div>

                <div className="grid-preset-bar luxury-segmented-pill" style={{ marginBottom: 10 }}>
                  {[
                    { id: 'scroll', label: t.presetScrollOnly },
                    { id: 'normal', label: t.presetNormalOnly },
                    { id: 'both', label: t.presetBoth },
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className={`grid-preset-btn ${activePreset === preset.id ? 'is-active' : ''}`}
                      onClick={() => applyPreset(preset.id)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="grid-choice-cards luxury-grid-choices">
                  <label className={`grid-choice-card is-scroll ${inScrollBox ? 'is-selected' : ''}`}>
                    <input type="checkbox" checked={inScrollBox} onChange={(e) => setInScrollBox(e.target.checked)} />
                    <div className="grid-wireframe" aria-hidden="true">
                      <div className="grid-wire-scroll">
                        <div className="grid-wire-scroll-cards">
                          <span /><span /><span />
                        </div>
                        <div className="grid-wire-track" />
                      </div>
                    </div>
                    <div className="grid-choice-meta">
                      <div className="grid-choice-name">{t.scrollGridName}</div>
                      <div className="grid-choice-desc">{t.scrollGridDesc}</div>
                    </div>
                    <span className="grid-choice-check" aria-hidden="true">✓</span>
                  </label>

                  <label className={`grid-choice-card is-normal ${inNormalGrid ? 'is-selected' : ''}`}>
                    <input type="checkbox" checked={inNormalGrid} onChange={(e) => setInNormalGrid(e.target.checked)} />
                    <div className="grid-wireframe" aria-hidden="true">
                      <div className="grid-wire-normal">
                        <span /><span /><span /><span />
                      </div>
                    </div>
                    <div className="grid-choice-meta">
                      <div className="grid-choice-name">{t.normalGridName}</div>
                      <div className="grid-choice-desc">{t.normalGridDesc}</div>
                    </div>
                    <span className="grid-choice-check" aria-hidden="true">✓</span>
                  </label>
                </div>

                {/* Badges / Highlights */}
                <div className="modal-highlight-chips luxury-badges-strip">
                  <span className="luxury-badges-title">{t.badgesLabel}</span>
                  <label className={`highlight-chip-label luxury-chip-toggle ${isNew ? 'is-selected' : ''}`}>
                    <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} />
                    <span>{t.badgeNew}</span>
                  </label>
                  <label className={`highlight-chip-label luxury-chip-toggle ${featured ? 'is-selected' : ''}`}>
                    <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
                    <span>{t.badgeFeatured}</span>
                  </label>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Product Information & Pricing */}
            <div className="luxury-product-right-col">
              
              {/* General Information */}
              <div className="luxury-form-section">
                <div className="luxury-section-title">
                  🏷️ {currentLang === 'km' ? 'ព័ត៌មានទូទៅអំពីទំនិញ' : 'General Information'}
                </div>

                <div className="form-group" style={{ marginBottom: 12 }}>
                  <label className="form-label luxury-label">{t.nameLabel}</label>
                  <input
                    className="form-control luxury-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.namePlaceholder}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 12, marginBottom: 12 }}>
                  <div className="form-group">
                    <label className="form-label luxury-label">{t.skuLabel}</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        className="form-control luxury-input"
                        value={sku}
                        onChange={(e) => setSku(e.target.value)}
                        placeholder={t.skuPlaceholder}
                      />
                      {!sku && (
                        <button
                          type="button"
                          className="luxury-auto-sku-btn"
                          onClick={() => setSku(`CS-${cat.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`)}
                          title="Auto generate SKU"
                        >
                          ✨ Auto
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label luxury-label">{t.catLabel}</label>
                    <select
                      className="sort-select luxury-select-pill"
                      value={cat}
                      onChange={(e) => setCat(e.target.value)}
                      style={{ width: '100%', height: 38 }}
                    >
                      <optgroup label={currentLang === 'km' ? 'ទំព័រគោល' : 'Store Pages'}>
                        {["Men's", "Women's", "Kids", "Shoes", "Accessories"].map((p) => (
                          <option key={p} value={p}>
                            {p === "Men's" ? (currentLang === 'km' ? '👔 បុរស' : "👔 Men's")
                              : p === "Women's" ? (currentLang === 'km' ? '👗 នារី' : "👗 Women's")
                              : p === 'Kids' ? (currentLang === 'km' ? '🧸 កុមារ' : '🧸 Kids')
                              : p === 'Shoes' ? (currentLang === 'km' ? '👟 ស្បែកជើង' : '👟 Shoes')
                              : (currentLang === 'km' ? '👜 គ្រឿងតុបតែង' : '👜 Accessories')}
                          </option>
                        ))}
                      </optgroup>
                      {availableCategories.length > 0 && (
                        <optgroup label={currentLang === 'km' ? 'ប្រភេទកាតាឡុក' : 'Categories'}>
                          {availableCategories.map((c) => (
                            <option key={c.id || c.NameCategory} value={c.NameCategory}>
                              {c.icon || '🏷️'} {currentLang === 'km' && c.NameCategoryKm ? c.NameCategoryKm : c.NameCategory} ({c.page || "Men's"})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label luxury-label">{t.brandLabel}</label>
                    <input
                      className="form-control luxury-input"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder={t.brandPlaceholder}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label luxury-label">{t.statusLabel}</label>
                    <select
                      className="sort-select luxury-select-pill"
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      style={{ width: '100%', height: 38 }}
                    >
                      <option value="active">🟢 {t.statusActive}</option>
                      <option value="draft">🟡 {t.statusDraft}</option>
                      <option value="archived">⚪ {t.statusArchived}</option>
                      <option value="out_of_stock">🔴 {t.statusOutOfStock}</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Pricing & Inventory */}
              <div className="luxury-form-section">
                <div className="luxury-section-title">
                  💎 {currentLang === 'km' ? 'តម្លៃ និងស្តុកទំនិញ' : 'Pricing & Inventory'}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                  <div className="form-group">
                    <label className="form-label luxury-label">{t.priceLabel}</label>
                    <div className="luxury-prefix-input">
                      <span className="input-prefix">$</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="form-control luxury-input"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label luxury-label">{t.salePriceLabel}</label>
                    <div className="luxury-prefix-input">
                      <span className="input-prefix">$</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="form-control luxury-input"
                        value={salePrice}
                        onChange={(e) => setSalePrice(e.target.value)}
                        placeholder={t.salePricePlaceholder}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label luxury-label">{t.stockLabel}</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control luxury-input"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      placeholder="0"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label luxury-label">{t.totalSoldLabel}</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control luxury-input"
                      value={sales}
                      onChange={(e) => setSales(e.target.value)}
                      placeholder="0"
                    />
                  </div>
                </div>
              </div>

              {/* Available Sizes */}
              <div className="luxury-form-section available-sizes-section">
                <div className="available-sizes-heading">
                  <div>
                    <div className="luxury-section-title" style={{ marginBottom: 4 }}>
                      📏 {currentLang === 'km' ? 'ទំហំដែលអាចជ្រើសរើស' : 'Available Sizes'}
                    </div>
                    <div className="available-sizes-subtitle">
                      {currentLang === 'km'
                        ? 'ជ្រើសរើសទំហំមួយ ឬច្រើនក្រុម។ ទំហំដែលមិនបានជ្រើសនឹងមិនបង្ហាញ។'
                        : 'Select one or more groups. Unticked sizes will not be shown.'}
                    </div>
                  </div>
                  <span className="available-sizes-count">
                    {availableSizes.length} {currentLang === 'km' ? 'បានជ្រើស' : 'selected'}
                  </span>
                </div>

                <div className="available-size-tabs" role="tablist" aria-label={currentLang === 'km' ? 'ក្រុមទំហំ' : 'Size groups'}>
                  {SIZE_GROUPS.map((group) => {
                    const selectedCount = availableSizes.filter((entry) => entry.group === group.id).length;
                    return (
                      <button
                        key={group.id}
                        type="button"
                        role="tab"
                        aria-selected={activeSizeGroup === group.id}
                        className={`available-size-tab ${activeSizeGroup === group.id ? 'is-active' : ''}`}
                        onClick={() => setActiveSizeGroup(group.id)}
                      >
                        {group.label}
                        {selectedCount > 0 && <span>{selectedCount}</span>}
                      </button>
                    );
                  })}
                </div>

                {SIZE_GROUPS.filter((group) => group.id === activeSizeGroup).map((group) => (
                  <div key={group.id} className="available-size-panel" role="tabpanel">
                    <div className="available-size-actions">
                      <span>{currentLang === 'km' ? 'ទំហំ' : 'Sizes'} — {group.label}</span>
                      <div>
                        <button type="button" onClick={() => selectAllInGroup(group.id)}>
                          {currentLang === 'km' ? 'ជ្រើសទាំងអស់' : 'Select All'}
                        </button>
                        <button type="button" onClick={() => clearAllInGroup(group.id)}>
                          {currentLang === 'km' ? 'សម្អាតទាំងអស់' : 'Clear All'}
                        </button>
                      </div>
                    </div>

                    <div className="available-size-pills">
                      {visibleSizeValues(group).map((value) => {
                        const selected = availableSizes.some((entry) => entry.group === group.id && entry.value === value);
                        return (
                          <button
                            key={value}
                            type="button"
                            className={`available-size-pill ${selected ? 'is-active' : ''}`}
                            onClick={() => toggleAvailableSize(group.id, value)}
                          >
                            {selected && <span aria-hidden="true">✓</span>}
                            {value}
                          </button>
                        );
                      })}
                    </div>

                    {group.id === 'shoes' && (
                      <div className="custom-shoe-size">
                        <input
                          className="form-control luxury-input"
                          value={customShoeSize}
                          onChange={(e) => setCustomShoeSize(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addCustomShoeSize();
                            }
                          }}
                          placeholder={currentLang === 'km' ? 'ទំហំបន្ថែម ឧ. 39.5' : 'Custom size, e.g. 39.5'}
                        />
                        <button type="button" onClick={addCustomShoeSize}>
                          + {currentLang === 'km' ? 'បន្ថែម' : 'Add'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Description */}
              <div className="luxury-form-section" style={{ marginBottom: 0 }}>
                <label className="form-label luxury-label">
                  📝 {t.descLabel}
                </label>
                <textarea
                  className="form-control luxury-textarea"
                  rows={3}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder={t.descPlaceholder}
                />
              </div>

            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="admin-modal-footer luxury-modal-footer">
          <div>
            {editingProduct && (
              <button
                type="button"
                className="luxury-btn-delete"
                onClick={() => onDelete(editingProduct.sku)}
              >
                🗑️ {t.btnDelete}
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="luxury-btn-cancel" onClick={onClose}>
              {t.btnCancel}
            </button>
            <button type="button" className="luxury-btn-save" onClick={handleSave}>
              ✓ {editingProduct ? t.btnSave : t.btnCreate}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

