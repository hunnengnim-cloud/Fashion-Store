export const SIZE_GROUPS = [
  { id: 'letters', label: 'Letters', values: ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL'] },
  { id: 'kids', label: 'Years', values: ['1-2Y', '3-4Y', '5-6Y', '7-8Y', '9-10Y', '11-12Y', '13-14Y'] },
  { id: 'shoes', label: 'Number', values: ['35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45'] },
  { id: 'weight', label: 'Weight', values: ['40 kg', '45 kg', '50 kg', '55 kg', '60 kg', '65 kg', '70 kg', '75 kg', '80 kg', '85 kg', '90 kg', '95 kg', '100 kg'] },
];

const normalizeGroup = (group, category = '') => {
  const normalized = String(group || '').trim().toLowerCase();
  if (normalized === 'men' || normalized === 'women') return 'letters';
  if (SIZE_GROUPS.some(({ id }) => id === normalized)) return normalized;

  const normalizedCategory = String(category || '').trim().toLowerCase();
  if (normalizedCategory.includes('kids')) return 'kids';
  if (normalizedCategory.includes('shoe')) return 'shoes';
  return 'letters';
};

export function normalizeAvailableSizes(productOrSizes, category = '') {
  const raw = Array.isArray(productOrSizes)
    ? productOrSizes
    : (Array.isArray(productOrSizes?.available_sizes)
      ? productOrSizes.available_sizes
      : (Array.isArray(productOrSizes?.sizes) ? productOrSizes.sizes : []));

  const result = [];
  const seen = new Set();

  raw.forEach((entry) => {
    if (typeof entry === 'string') {
      const value = entry.trim();
      if (!value) return;
      const group = normalizeGroup('', category);
      const key = `${group}:${value}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push({ group, value });
      }
      return;
    }

    if (!entry || typeof entry !== 'object') return;
    const value = String(entry.value ?? entry.size ?? '').trim();
    if (!value) return;
    const group = normalizeGroup(entry.group, category);
    const key = `${group}:${value}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push({ group, value });
    }
  });

  return result;
}

export function getProductSizeGroups(product) {
  const entries = normalizeAvailableSizes(product, product?.cat || product?.category);
  return SIZE_GROUPS
    .map((group) => ({
      ...group,
      selected: entries.filter((entry) => entry.group === group.id).map((entry) => entry.value),
    }))
    .filter((group) => group.selected.length > 0);
}
