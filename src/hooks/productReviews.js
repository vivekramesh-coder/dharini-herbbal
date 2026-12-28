import { API_BASE_URL } from '../services/api.js';

const AVATAR_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#14b8a6', '#ec4899'];

function getAuthHeaders() {
  const headers = {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true'
  };
  try {
    const token = localStorage.getItem('token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  } catch {
    // ignore storage errors
  }
  return headers;
}

function normalizeReview(r, index = 0) {
  const rawName = r.user_name || r.customer_name || r.customerName || r.reviewer_name || r.user?.name || r.name || '';
  const name = String(rawName).trim() || (r.user_id ? `Customer ${r.user_id}` : 'Customer');
  const parsedRating = Number(r.rating);
  const rating = !Number.isNaN(parsedRating) && parsedRating >= 1 && parsedRating <= 5
    ? parsedRating
    : 0;

  return {
    id: r.id ?? `api_rev_${index}_${r.created_at || r.date || ''}`,
    product_id: r.product_id ?? r.product ?? null,
    user_id: r.user_id ?? r.user?.id ?? null,
    name,
    date: r.created_at
      ? new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : (r.date || 'Recently'),
    rating,
    text: String(r.review_text ?? r.comment ?? r.text ?? '').trim(),
    initial: name.charAt(0).toUpperCase() || 'C',
    color: AVATAR_COLORS[index % AVATAR_COLORS.length],
    verified: Boolean(r.is_verified || r.verified_buyer || r.order_item_id || r.user_id || r.id)
  };
}

const normStr = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Fetch all customer reviews directly from the backend review storage API
 * (including reviews pending CRM approval) and match them to the requested product.
 * Prefers exact product_id when present; falls back to sku === product.product_code
 * disambiguated by normalized productName (to protect against duplicate product codes).
 */
export async function getProductReviewsAndSummary(productId, productMeta = null) {
  if (!productId) {
    return { reviews: [], summary: null };
  }

  const headers = {
    'ngrok-skip-browser-warning': 'true',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache'
  };

  try {
    const needMetaFetch = !(productMeta && (productMeta.product_code || productMeta.raw_name));
    const [crmRes, prodRes] = await Promise.all([
      fetch(`${API_BASE_URL}/crm/reviews/`, { cache: 'no-store', headers }),
      needMetaFetch
        ? fetch(`${API_BASE_URL}/products/${productId}/`, { cache: 'no-store', headers }).catch(() => null)
        : Promise.resolve(null)
    ]);

    let reviews = [];

    if (crmRes.ok) {
      const data = await crmRes.json();
      const rawList = Array.isArray(data)
        ? data
        : Array.isArray(data?.reviews)
          ? data.reviews
          : Array.isArray(data?.results)
            ? data.results
            : Array.isArray(data?.data)
              ? data.data
              : [];

      let targetCode = productMeta?.product_code ? String(productMeta.product_code).trim() : '';
      let targetName = normStr(productMeta?.raw_name || productMeta?.name || '');

      if (prodRes && prodRes.ok) {
        const pJson = await prodRes.json();
        const pData = pJson?.data || pJson;
        if (!targetCode && pData?.product_code) {
          targetCode = String(pData.product_code).trim();
        }
        if (!targetName && pData?.name) {
          targetName = normStr(pData.name);
        }
      }

      const seenIds = new Set();
      const matched = rawList.filter((r) => {
        if (!r) return false;
        const dedupeKey = r.id !== undefined && r.id !== null
          ? `id:${r.id}`
          : `k:${r.sku || ''}:${r.customerName || r.user_name || ''}:${r.date || r.created_at || ''}:${r.comment || r.review_text || ''}`;
        if (seenIds.has(dedupeKey)) return false;

        // 1. Prefer exact product_id match whenever the backend provides it
        const rProdId = r.product_id ?? r.product ?? null;
        if (rProdId !== null && rProdId !== undefined && rProdId !== '') {
          if (String(rProdId) !== String(productId)) return false;
          seenIds.add(dedupeKey);
          return true;
        }

        // 2. Match sku <-> product.product_code (+ productName check for duplicate codes like 3040/3076)
        const rSku = r.sku ? String(r.sku).trim() : '';
        const rName = normStr(r.productName || r.product_name || '');
        const codeMatches = Boolean(targetCode && rSku && rSku === targetCode);
        const nameMatches = Boolean(targetName && rName && rName === targetName);

        if (codeMatches && (!targetName || !rName || nameMatches)) {
          seenIds.add(dedupeKey);
          return true;
        }

        return false;
      });

      reviews = matched
        .map((r, i) => normalizeReview(r, i))
        .filter((r) => r.rating > 0 || r.text.length > 0);
    }

    let summary = null;
    if (reviews.length > 0) {
      const rated = reviews.filter((r) => r.rating > 0);
      if (rated.length > 0) {
        const ratingCount = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        let sum = 0;
        rated.forEach((r) => {
          const rounded = Math.min(5, Math.max(1, Math.round(r.rating)));
          ratingCount[rounded] += 1;
          sum += r.rating;
        });
        summary = {
          average_rating: Number((sum / rated.length).toFixed(1)),
          total_reviews: reviews.length,
          rating_count: ratingCount
        };
      }
    }

    return { reviews, summary };
  } catch (err) {
    console.error('Failed to fetch product reviews from API:', err);
    return { reviews: [], summary: null };
  }
}

/**
 * Submit a product review to the backend database.
 * Throws an Error with the server message if the request fails.
 */
export async function submitProductReview({ productId, orderItemId = null, userId = null, userName = '', rating, reviewText }) {
  const payload = {
    rating: Number(rating),
    review_text: String(reviewText || '').trim()
  };

  if (productId) payload.product_id = Number(productId);
  if (orderItemId) payload.order_item_id = orderItemId;
  if (userId) payload.user_id = userId;
  if (userName && userName.trim()) payload.user_name = userName.trim();

  const res = await fetch(`${API_BASE_URL}/reviews/submit/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload)
  });

  const rawText = await res.text();
  let data;
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = {};
  }

  if (!res.ok || data?.success === false) {
    throw new Error(
      data?.message || data?.error || data?.detail || `Failed to save review (HTTP ${res.status})`
    );
  }

  return data;
}

/**
 * Synchronous helper returning API-provided rating summary only.
 * Returns null if the product has no genuine ratings.
 */
export function getVerifiedReviewData(product) {
  if (!product) return null;
  const r = product.rating !== null && product.rating !== undefined && product.rating !== '' ? Number(product.rating) : null;
  const rev = product.reviews !== null && product.reviews !== undefined && product.reviews !== '' ? Number(product.reviews) : null;
  if (r !== null && !Number.isNaN(r) && r > 0 && rev !== null && !Number.isNaN(rev) && rev > 0) {
    return {
      rating: r,
      reviews: rev
    };
  }
  return null;
}
