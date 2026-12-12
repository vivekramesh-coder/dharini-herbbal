import { API_BASE_URL } from './api';

// Homepage bootstrap: fires the 3 homepage APIs in parallel, exactly once per page load.
// Every component that needs these responses awaits the same promise (no duplicate requests).
// Downstream (non-homepage) calls wait for this promise to settle before they start.
const HEADERS = { 'Accept': 'application/json', 'ngrok-skip-browser-warning': 'true' };
const TIMEOUT_MS = 8000;

const fetchJson = async (path) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      headers: HEADERS,
      cache: 'no-store',
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timeoutId);
  }
};

let bootstrapPromise = null;

export const homepageReady = () => {
  if (!bootstrapPromise) {
    bootstrapPromise = Promise.allSettled([
      fetchJson('/categories/'),
      fetchJson('/most-loved/'),
      fetchJson('/new-products/')
    ]).then(([categories, mostLoved, newProducts]) => {
      const value = (r, name) => {
        if (r.status === 'fulfilled') return r.value;
        console.warn(`Homepage API "${name}" failed:`, r.reason?.message || r.reason);
        return null;
      };
      return {
        categories: value(categories, 'categories'),
        mostLoved: value(mostLoved, 'most-loved'),
        newProducts: value(newProducts, 'new-products')
      };
    });
  }
  return bootstrapPromise;
};

export const toArray = (data, keys = ['data', 'results', 'categories']) => {
  if (Array.isArray(data)) return data;
  for (const k of keys) {
    if (data && Array.isArray(data[k])) return data[k];
  }
  return [];
};