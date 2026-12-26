import React, { useEffect, useState } from 'react';
import { api, getCategories, getLang, isInNormalGrid, isInScrollBox, notify } from '../lib/store';
import { ADMIN_T } from '../lib/adminTranslations';
import { normalizeAvailableSizes, SIZE_GROUPS } from '../lib/productSizes';
import { normalizeProductImages } from '../lib/productImages';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/avif'];
const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif'];
const IMAGE_FILE_ACCEPT = '.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif';
const DEFAULT_PRODUCT_IMAGE = 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&q=80';

const createGalleryId = () => `gallery-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const createGalleryItem = (url, source, previewUrl = '') => ({
  id: createGalleryId(),
  url,
  previewUrl,
  source,
  status: previewUrl ? 'loading' : 'loading',
  error: '',
});

const isValidImageFile = (file) => {
  const extension = file.name?.toLowerCase().split('.').pop();
  return file.type
    ? ALLOWED_IMAGE_TYPES.includes(file.type)
    : ALLOWED_IMAGE_EXTENSIONS.includes(extension);
};

const validateImageUrl = (value) => {
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol)) return false;
    return true;
  } catch {
    return false;
  }
};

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
  const [gallery, setGallery] = useState([]);
  const [urlDraft, setUrlDraft] = useState('');
  const [urlError, setUrlError] = useState('');
  const [imageError, setImageError] = useState('');
  const [draggedImageId, setDraggedImageId] = useState('');
  const [editingUrlId, setEditingUrlId] = useState('');
  const [editingUrlDraft, setEditingUrlDraft] = useState('');
  const [desc, setDesc] = useState('');
  const [inScrollBox, setInScrollBox] = useState(false);
  const [inNormalGrid, setInNormalGrid] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [availableSizes, setAvailableSizes] = useState([]);
  const [activeSizeGroup, setActiveSizeGroup] = useState('letters');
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
      setGallery(normalizeProductImages(editingProduct).map((item) => ({
        ...createGalleryItem(item.url, item.source),
        sort_order: item.sort_order,
      })));
      setDesc(editingProduct.description || editingProduct.desc || '');
      setInScrollBox(isInScrollBox(editingProduct));
      setInNormalGrid(isInNormalGrid(editingProduct));
      setIsNew(Boolean(editingProduct.isNew));
      setFeatured(Boolean(editingProduct.featured));
      setAvailableSizes(normalizeAvailableSizes(editingProduct, editingProduct.cat || editingProduct.category));
      setActiveSizeGroup(normalizeAvailableSizes(editingProduct, editingProduct.cat || editingProduct.category)[0]?.group || 'letters');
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
      setGallery([]);
      setDesc('');
      setInScrollBox(false);
      setInNormalGrid(false);
      setIsNew(false);
      setFeatured(false);
      setAvailableSizes([]);
      setActiveSizeGroup('letters');
      setCustomShoeSize('');
      setUrlDraft('');
      setUrlError('');
      setImageError('');
      setEditingUrlId('');
      setEditingUrlDraft('');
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

  const uploadImageFile = async (file) => {
    const formData = new FormData();
    formData.append('image', file);
    const res = await api.upload('/admin/upload', formData);
    if (!res.ok || !res.data?.url) {
      throw new Error(res.data?.message || 'Upload failed.');
    }
    return res.data.url;
  };

  const addFiles = async (files, replaceId = '') => {
    const validFiles = Array.from(files || []).filter((file) => {
      if (!isValidImageFile(file)) {
        setImageError(currentLang === 'km'
          ? 'អនុញ្ញាតតែរូបភាព JPG, PNG, WEBP, GIF, BMP ឬ AVIF ប៉ុណ្ណោះ។'
          : 'Choose a JPG, PNG, WEBP, GIF, BMP, or AVIF image.');
        return false;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        setImageError(currentLang === 'km' ? 'ទំហំរូបភាពត្រូវតែតិចជាង 5MB។' : 'Each image must be 5MB or smaller.');
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;
    setImageError('');

    if (replaceId) {
      const file = validFiles[0];
      const previewUrl = URL.createObjectURL(file);
      setGallery((current) => current.map((item) => item.id === replaceId
        ? { ...item, previewUrl, status: 'uploading', error: '' }
        : item));
      try {
        const serverUrl = await uploadImageFile(file);
        setGallery((current) => current.map((item) => item.id === replaceId
          ? { ...item, url: serverUrl, source: 'upload', status: 'loading', error: '' }
          : item));
      } catch (error) {
        setGallery((current) => current.map((item) => item.id === replaceId
          ? { ...item, status: 'error', error: error.message || 'Upload failed.' }
          : item));
      }
      return;
    }

    const pendingItems = validFiles.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      return { ...createGalleryItem(previewUrl, 'upload', previewUrl), status: 'uploading' };
    });
    setGallery((current) => [...current, ...pendingItems]);

    await Promise.all(pendingItems.map(async (item, index) => {
      try {
        const serverUrl = await uploadImageFile(validFiles[index]);
        setGallery((current) => current.map((currentItem) => currentItem.id === item.id
          ? { ...currentItem, url: serverUrl, status: 'loading', error: '' }
          : currentItem));
      } catch (error) {
        setGallery((current) => current.map((currentItem) => currentItem.id === item.id
          ? { ...currentItem, status: 'error', error: error.message || 'Upload failed.' }
          : currentItem));
      }
    }));
  };

  const addUrls = () => {
    const lines = urlDraft.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    if (lines.length === 0) return;

    const invalid = [];
    const valid = [];
    lines.forEach((url) => {
      if (!validateImageUrl(url)) {
        invalid.push(url);
      } else if (gallery.some((item) => item.url === url)) {
        invalid.push(url);
      } else {
        valid.push(url);
      }
    });

    if (valid.length > 0) {
      setGallery((current) => [
        ...current,
        ...valid.map((url) => createGalleryItem(url, 'url')),
      ]);
    }
    setUrlDraft(invalid.join('\n'));
    setUrlError(invalid.length > 0
      ? currentLang === 'km'
        ? 'URL មួយចំនួនមិនត្រឹមត្រូវ ឬមានរួចហើយ។'
        : 'Some URLs are invalid or duplicates.'
      : '');
  };

  const removeGalleryImage = (id) => {
    setGallery((current) => {
      const item = current.find((entry) => entry.id === id);
      if (item?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(item.previewUrl);
      return current.filter((entry) => entry.id !== id);
    });
  };

  const promoteGalleryImage = (id) => {
    setGallery((current) => {
      const item = current.find((entry) => entry.id === id);
      if (!item) return current;
      return [item, ...current.filter((entry) => entry.id !== id)];
    });
  };

  const reorderGalleryImage = (fromId, toId) => {
    if (!fromId || fromId === toId) return;
    setGallery((current) => {
      const fromIndex = current.findIndex((item) => item.id === fromId);
      const toIndex = current.findIndex((item) => item.id === toId);
      if (fromIndex < 0 || toIndex < 0) return current;
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const moveGalleryImage = (id, direction) => {
    setGallery((current) => {
      const index = current.findIndex((item) => item.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const startEditingUrl = (item) => {
    setEditingUrlId(item.id);
    setEditingUrlDraft(item.url);
  };

  const saveEditedUrl = (id) => {
    const value = editingUrlDraft.trim();
    if (!validateImageUrl(value)) {
      setUrlError(currentLang === 'km' ? 'URL រូបភាពមិនត្រឹមត្រូវ។' : 'Enter a valid HTTP or HTTPS image URL.');
      return;
    }
    if (gallery.some((item) => item.id !== id && item.url === value)) {
      setUrlError(currentLang === 'km' ? 'URL នេះមានរួចហើយ។' : 'This URL already exists.');
      return;
    }
    setGallery((current) => current.map((item) => item.id === id
      ? { ...item, url: value, previewUrl: '', status: 'loading', error: '' }
      : item));
    setEditingUrlId('');
    setEditingUrlDraft('');
    setUrlError('');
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

    if (gallery.some((item) => item.status === 'uploading')) {
      notify(currentLang === 'km' ? 'សូមរង់ចាំរូបភាពបង្ហោះចប់។' : 'Please wait for image uploads to finish.', 'error');
      return;
    }
    if (gallery.some((item) => item.status === 'error')) {
      notify(currentLang === 'km' ? 'សូមដោះស្រាយរូបភាពដែលមានកំហុស។' : 'Please fix broken or failed images.', 'error');
      return;
    }

    const savedImages = gallery.map((item, index) => ({
      url: item.url,
      source: item.source,
      sort_order: index,
    }));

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
      image: savedImages[0]?.url || DEFAULT_PRODUCT_IMAGE,
      images: savedImages,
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
              
              {/* Product Image Gallery */}
              <div className="luxury-imagery-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span className="luxury-card-label">📸 {t.imageryLabel}</span>
                  <span className="luxury-card-hint">{t.imageryHint}</span>
                </div>

                <div
                  className={`product-image-dropzone ${gallery.length === 0 ? 'is-empty' : ''}`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    addFiles(e.dataTransfer.files);
                  }}
                >
                  <div className="product-image-dropzone-icon">🖼️</div>
                  <div>
                    <strong>{currentLang === 'km' ? 'ទម្លាក់រូបភាពទីនេះ' : 'Drop images here'}</strong>
                    <span>{currentLang === 'km'
                      ? 'JPG, JPEG, PNG, WEBP, GIF, BMP, AVIF · អតិបរមា 5MB'
                      : 'JPG, JPEG, PNG, WEBP, GIF, BMP, AVIF · 5MB max'}</span>
                  </div>
                  <label className="product-image-add-btn">
                    + {currentLang === 'km' ? 'បន្ថែមរូបភាព' : 'Add Images'}
                    <input
                      type="file"
                      accept={IMAGE_FILE_ACCEPT}
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        addFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {imageError && <div className="product-image-inline-error">{imageError}</div>}

                <div className="product-image-gallery-grid">
                  {gallery.map((item, index) => (
                    <div
                      key={item.id}
                      className={`product-image-gallery-item ${draggedImageId === item.id ? 'is-dragging' : ''}`}
                      draggable
                      onDragStart={() => setDraggedImageId(item.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        reorderGalleryImage(draggedImageId, item.id);
                        setDraggedImageId('');
                      }}
                    >
                      <div className="product-image-gallery-preview">
                        {item.status === 'loading' || item.status === 'uploading' ? (
                          <div className="product-image-skeleton" aria-label={currentLang === 'km' ? 'កំពុងផ្ទុករូបភាព' : 'Loading image'} />
                        ) : item.status === 'error' ? (
                          <div className="product-image-broken">
                            <span>⚠</span>
                            <small>{item.error || (currentLang === 'km' ? 'មិនអាចផ្ទុករូបភាពបានទេ' : 'Image failed to load')}</small>
                          </div>
                        ) : (
                          <img
                            src={item.previewUrl || item.url}
                            alt={`Product image ${index + 1}`}
                            onLoad={() => setGallery((current) => current.map((entry) => entry.id === item.id
                              ? { ...entry, status: 'ready', error: '' }
                              : entry))}
                            onError={() => setGallery((current) => current.map((entry) => entry.id === item.id
                              ? { ...entry, status: 'error', error: currentLang === 'km' ? 'មិនអាចផ្ទុករូបភាពបានទេ' : 'Image failed to load' }
                              : entry))}
                          />
                        )}
                        {item.status === 'loading' && (
                          <img
                            src={item.previewUrl || item.url}
                            alt=""
                            aria-hidden="true"
                            className="product-image-loader-probe"
                            onLoad={() => setGallery((current) => current.map((entry) => entry.id === item.id
                              ? { ...entry, status: 'ready', error: '' }
                              : entry))}
                            onError={() => setGallery((current) => current.map((entry) => entry.id === item.id
                              ? { ...entry, status: 'error', error: currentLang === 'km' ? 'មិនអាចផ្ទុករូបភាពបានទេ' : 'Image failed to load' }
                              : entry))}
                          />
                        )}
                        <span className={`product-image-source-badge is-${item.source}`}>
                          {item.source === 'upload'
                            ? (currentLang === 'km' ? 'បង្ហោះ' : 'Upload')
                            : 'URL'}
                        </span>
                        {index === 0 && <span className="product-image-main-badge">Main</span>}
                      </div>

                      <div className="product-image-item-label">
                        <span>{currentLang === 'km' ? 'រូបភាព' : 'Image'} {index + 1}</span>
                        {index > 0 && (
                          <button type="button" onClick={() => promoteGalleryImage(item.id)} title="Make main image">
                            {currentLang === 'km' ? 'កំណត់ជារូបភាពមុខ' : 'Make Main'}
                          </button>
                        )}
                      </div>

                      <div className="product-image-item-actions">
                        <button type="button" disabled={index === 0} onClick={() => moveGalleryImage(item.id, -1)} aria-label="Move image left">←</button>
                        <button type="button" disabled={index === gallery.length - 1} onClick={() => moveGalleryImage(item.id, 1)} aria-label="Move image right">→</button>
                        <label title={currentLang === 'km' ? 'ប្តូររូបភាព' : 'Replace file'}>
                          ↻
                          <input
                            type="file"
                            accept={IMAGE_FILE_ACCEPT}
                            style={{ display: 'none' }}
                            onChange={(e) => {
                              addFiles(e.target.files, item.id);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {item.source === 'url' && (
                          <button type="button" onClick={() => startEditingUrl(item)} title="Edit URL">✎</button>
                        )}
                        <button type="button" className="is-remove" onClick={() => removeGalleryImage(item.id)} aria-label="Remove image">×</button>
                      </div>

                      {editingUrlId === item.id && (
                        <div className="product-image-url-edit">
                          <input
                            value={editingUrlDraft}
                            onChange={(e) => setEditingUrlDraft(e.target.value)}
                            aria-label="Edit image URL"
                          />
                          <button type="button" onClick={() => saveEditedUrl(item.id)}>Save</button>
                          <button type="button" onClick={() => setEditingUrlId('')}>Cancel</button>
                        </div>
                      )}
                    </div>
                  ))}

                  <label className="product-image-add-slot">
                    <span>＋</span>
                    <strong>{currentLang === 'km' ? 'បន្ថែមទៀត' : 'Add more'}</strong>
                    <input
                      type="file"
                      accept={IMAGE_FILE_ACCEPT}
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        addFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                <div className="product-image-url-form">
                  <textarea
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    placeholder={currentLang === 'km' ? 'បញ្ចូល URL រូបភាពមួយ ឬច្រើនជួរ...' : 'Paste one or multiple image URLs (one per line)...'}
                    rows={2}
                  />
                  <button type="button" onClick={addUrls}>
                    {currentLang === 'km' ? 'បន្ថែមពី URL' : 'Add from URL'}
                  </button>
                </div>
                {urlError && <div className="product-image-inline-error">{urlError}</div>}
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

