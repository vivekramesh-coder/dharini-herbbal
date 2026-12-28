import { useEffect, useState, useSyncExternalStore } from 'react';
import { API_BASE_URL } from '../services/api';
import { useProducts } from '../context/ProductsContext';

const getJson = async (path) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      cache: 'no-store',
      headers: { 'ngrok-skip-browser-warning': 'true' },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};

// One request shared by all cards (reused for 10 seconds)
let shared = null;
let sharedAt = 0;
const loadReviews = () => {
  if (!shared || Date.now() - sharedAt > 10000) {
    sharedAt = Date.now();
    shared = getJson('/crm/reviews/')
      .then((d) => [d, d?.reviews, d?.results, d?.data].find(Array.isArray) || [])
      .catch((err) => {
        shared = null;
        throw err;
      });
  }
  return shared;
};

const norm = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');

// Same matching rules as getProductReviewsAndSummary()
function countReviews(list, id, code, name) {
  const seen = new Set();
  const targetCode = String(code || '').trim();
  const targetName = norm(name);

    const matched = list.filter((r) => {
    if (!r) return false;
    const key = r.id !== undefined && r.id !== null
      ? `id:${r.id}`
      : `k:${r.sku || ''}:${r.customerName || r.user_name || ''}:${r.date || r.created_at || ''}:${r.comment || r.review_text || ''}`;
    if (seen.has(key)) return false;

    const pid = r.product_id ?? r.product ?? null;
    let match;
    if (pid !== null && pid !== '') {
      match = String(pid) === String(id);
    } else {
      const sku = String(r.sku || '').trim();
      const rName = norm(r.productName || r.product_name);
      match = Boolean(targetCode && sku === targetCode) && (!targetName || !rName || rName === targetName);
    }
    if (match) seen.add(key);
    return match;
  }).filter((r) => {
    const n = Number(r.rating);
    return (n >= 1 && n <= 5) || String(r.review_text ?? r.comment ?? r.text ?? '').trim().length > 0;
  });
  const ratings = matched.map((r) => Number(r.rating)).filter((n) => n >= 1 && n <= 5);
  return {
    count: matched.length,
    average: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0
  };
}

// Refetch after a review is submitted here, or when the user returns to the window
let version = 0;
const subscribers = new Set();
const subscribe = (fn) => {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
};
const getVersion = () => version;
const refresh = () => {
  shared = null;
  version += 1;
  subscribers.forEach((fn) => fn());
};
if (typeof window !== 'undefined') {
  window.addEventListener('reviews-updated', refresh);
  window.addEventListener('focus', refresh);
}

const fetchStats = async (id, code, name) => {
  const list = await loadReviews();
  let targetCode = code;
  // Some reviews are linked only by product code (sku)
  if (!targetCode && list.some((r) => r?.sku && !(r.product_id ?? r.product))) {
    const json = await getJson(`/products/${id}/`);
    targetCode = (json?.data || json)?.product_code || '';
  }
  return countReviews(list, id, targetCode, name);
};

// Returns: undefined = loading, null = failed, { count, average }
export default function useProductReviewStats(product) {
  const { getProductById } = useProducts();
  const catalog = getProductById?.(product.id);
  const id = product.id;
  const code = catalog?.product_code || product.product_code || '';
  const name = catalog?.raw_name || catalog?.name || product.raw_name || product.name || '';
  const reviewsVersion = useSyncExternalStore(subscribe, getVersion, getVersion);
  const [result, setResult] = useState({ id: null, stats: undefined });

  useEffect(() => {
    if (!id) return;
    let active = true;

    fetchStats(id, code, name)
      .then((stats) => { if (active) setResult({ id, stats }); })
      .catch((err) => {
        console.error('Failed to load reviews:', err);
        // Keep the last good value if only a refresh failed
        if (active) setResult((prev) => (prev.id === id && prev.stats ? prev : { id, stats: null }));
      });

    return () => { active = false; };
  }, [id, code, name, reviewsVersion]);

  return result.id === id ? result.stats : undefined;
}

// Same stats for several products at once (Compare page)
export function useReviewStatsList(products) {
  const reviewsVersion = useSyncExternalStore(subscribe, getVersion, getVersion);
  const [statsById, setStatsById] = useState({});

  useEffect(() => {
    let active = true;
    products.forEach((p) => {
      fetchStats(p.id, p.product_code || '', p.raw_name || p.name || '')
        .then((stats) => { if (active) setStatsById((prev) => ({ ...prev, [p.id]: stats })); })
        .catch((err) => console.error('Failed to load reviews:', err));
    });
    return () => { active = false; };
  }, [products, reviewsVersion]);

  return statsById;
}