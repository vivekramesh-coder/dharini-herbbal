import { useEffect, useState } from 'react';

export default function MetaAdsSection() {
  const [ads, setAds] = useState([]);

  useEffect(() => {
    let active = true;
    fetch('/api/meta-ads', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.ads)) return;
        setAds(data.ads.filter((ad) => ad && ad.image && ad.link));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (ads.length === 0) return null;

  return (
    <section
      className="meta-ads-section reveal"
      style={{
        marginTop: '40px',
        display: 'grid',
        gridTemplateColumns: ads.length > 1 ? 'repeat(auto-fit, minmax(260px, 1fr))' : '1fr',
        gap: '16px'
      }}
      aria-label="Featured Offers"
    >
      {ads.map((ad) => (
        <a
          key={ad.id}
          href={ad.link}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'block',
            borderRadius: '16px',
            overflow: 'hidden',
            textDecoration: 'none',
            background: '#ffffff',
            border: '1px solid rgba(10, 51, 24,0.2)',
            boxShadow: '0 8px 24px rgba(15,23,42,0.06)'
          }}
        >
          <img
            src={ad.image}
            alt={ad.title || 'Dharani Herbbals Offer'}
            loading="lazy"
            style={{ width: '100%', height: 'auto', display: 'block', objectFit: 'cover' }}
          />
          {(ad.title || ad.body) && (
            <div style={{ padding: '12px 16px' }}>
              {ad.title && (
                <div style={{ fontWeight: 700, color: '#111827', fontSize: '1rem' }}>
                  {ad.title}
                </div>
              )}
              {ad.body && (
                <p style={{ margin: '4px 0 0', color: '#4b5563', fontSize: '0.88rem' }}>
                  {ad.body}
                </p>
              )}
            </div>
          )}
        </a>
      ))}
    </section>
  );
}