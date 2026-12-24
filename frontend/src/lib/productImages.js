export function normalizeProductImages(productOrImages, fallbackImage = '') {
  const raw = Array.isArray(productOrImages)
    ? productOrImages
    : (Array.isArray(productOrImages?.images)
      ? productOrImages.images
      : (productOrImages?.image ? [productOrImages.image] : []));

  const result = [];
  const seen = new Set();

  raw.forEach((entry, index) => {
    const url = typeof entry === 'string'
      ? entry.trim()
      : String(entry?.url ?? entry?.image ?? '').trim();
    if (!url || seen.has(url)) return;

    seen.add(url);
    result.push({
      url,
      source: typeof entry === 'object' && entry?.source
        ? entry.source
        : (url.startsWith('/uploads/') ? 'upload' : 'url'),
      sort_order: typeof entry === 'object' && Number.isFinite(Number(entry?.sort_order))
        ? Number(entry.sort_order)
        : index,
    });
  });

  if (result.length === 0 && fallbackImage) {
    result.push({
      url: fallbackImage,
      source: fallbackImage.startsWith('/uploads/') ? 'upload' : 'url',
      sort_order: 0,
    });
  }

  return result
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((item, index) => ({ ...item, sort_order: index }));
}

export function getProductCoverImage(product) {
  return normalizeProductImages(product, product?.image || '')[0]?.url || product?.image || '';
}
