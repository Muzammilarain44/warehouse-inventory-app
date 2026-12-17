// Central API client — every call goes to the real Flask backend.
export const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000';

export function imageUrl(asset) {
  if (!asset?.image_url) return null;
  return asset.image_url.startsWith('http')
    ? asset.image_url
    : `${API_BASE}${asset.image_url}`;
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new Error(
      'Cannot reach the server. Make sure the Flask backend is running on port 5000.'
    );
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status}).`);
  }
  return data;
}

export const api = {
  stats: () => request('/api/dashboard/stats'),
  categories: () => request('/api/categories'),
  assets: ({ q = '', category = '', sort = 'newest' } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    if (sort) params.set('sort', sort);
    const qs = params.toString();
    return request(`/api/assets${qs ? `?${qs}` : ''}`);
  },
  asset: (id) => request(`/api/assets/${id}`),
  search: (q) => request(`/api/assets/search?q=${encodeURIComponent(q)}`),
  create: (formData) => request('/api/assets', { method: 'POST', body: formData }),
  update: (id, formData) =>
    request(`/api/assets/${id}`, { method: 'PUT', body: formData }),
  remove: (id) => request(`/api/assets/${id}`, { method: 'DELETE' }),
};

export const COMMON_CATEGORIES = [
  'Electronics',
  'Furniture',
  'Machinery',
  'Vehicles',
  'Tools & Equipment',
  'IT Equipment',
  'Office Supplies',
  'Safety Equipment',
  'Packaging Materials',
  'Other',
];

export function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

export function formatTimestamp(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}
