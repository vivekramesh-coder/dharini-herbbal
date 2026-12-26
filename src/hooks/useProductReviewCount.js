import { useEffect, useState } from 'react';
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

  return list.filter((r) => {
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
  }).length;
}

// Returns: undefined = loading, null = failed, number = review count
export default function useProductReviewCount(product, enabled) {
  const { getProductById } = useProducts();
  const catalog = enabled ? getProductById?.(product.id) : null;
  const id = product.id;
  const code = catalog?.product_code || product.product_code || '';
  const name = catalog?.raw_name || catalog?.name || product.raw_name || product.name || '';
  const [result, setResult] = useState({ id: null, count: undefined });

  useEffect(() => {
    if (!enabled || !id) return;
    let active = true;

    (async () => {
      try {
        const list = await loadReviews();
        let targetCode = code;
        // Some reviews are linked only by product code (sku)
        if (!targetCode && list.some((r) => r?.sku && !(r.product_id ?? r.product))) {
          const json = await getJson(`/products/${id}/`);
          targetCode = (json?.data || json)?.product_code || '';
        }
        if (active) setResult({ id, count: countReviews(list, id, targetCode, name) });
      } catch (err) {
        console.error('Failed to load review count:', err);
        if (active) setResult({ id, count: null });
      }
    })();

    return () => { active = false; };
  }, [enabled, id, code, name]);

  return result.id === id ? result.count : undefined;
}