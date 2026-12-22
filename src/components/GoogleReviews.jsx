import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import googleReviews from '../data/googleReviews';
import googleG from '../assets/google-g.png';
import './GoogleReviews.css';

export default function GoogleReviews() {
  const trackRef = useRef(null);
  const { t } = useLanguage();
  const [edge, setEdge] = useState({ start: true, end: false });

  const updateEdges = () => {
    const el = trackRef.current;
    if (!el) return;
    setEdge({
      start: el.scrollLeft <= 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  };

  useEffect(() => {
    updateEdges();
    window.addEventListener('resize', updateEdges);
    return () => window.removeEventListener('resize', updateEdges);
  }, []);

  const slide = (direction) => {
    const el = trackRef.current;
    const card = el?.querySelector('.gr-card');
    if (!card) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    el.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: 'smooth' });
  };

  const words = t('reviewsTitle').split(' ');
  const lastWord = words.pop();

  return (
    <section className="gr-section" aria-label="Google Reviews">
      <div
        className="bento-header"
        style={{
          background: 'linear-gradient(135deg, rgba(74,222,128,0.2) 0%, rgba(34,197,94,0.1) 100%)',
          borderColor: 'rgba(74,222,128,0.3)'
        }}
      >
        <div className="bento-header-blob right"></div>
        <div className="bento-title-col">
          <h2 className="bento-title-text">
            <div>{words.join(' ')} <span className="highlight">{lastWord}</span></div>
          </h2>
        </div>
        <div className="bento-desc-col">
          <p className="bento-desc-text">{t('reviewsDesc')}</p>
        </div>
      </div>

      <div className="gr-slider">
        <button type="button" className="gr-nav gr-nav-left" onClick={() => slide(-1)} disabled={edge.start} aria-label="Previous reviews">
          <ChevronLeft size={20} />
        </button>

        <div className="gr-track" ref={trackRef} onScroll={updateEdges} tabIndex={0}>
          {googleReviews.map((review) => (
            <article className="gr-card" key={review.name}>
              <header className="gr-card-top">
                <span className="gr-avatar" aria-hidden="true">{review.name.charAt(0).toUpperCase()}</span>
                <div className="gr-person">
                  <h3 className="gr-name">{review.name}</h3>
                  <p className="gr-meta">{review.meta}</p>
                </div>
                <img src={googleG} alt="Google review" className="gr-google" width="22" height="22" />
              </header>
              <div className="gr-stars" role="img" aria-label={`${review.rating} out of 5 stars`}>
                {'★'.repeat(review.rating)}
                <span className="gr-stars-empty">{'★'.repeat(5 - review.rating)}</span>
              </div>
              <p className="gr-text" lang={review.lang}>{review.text}</p>
            </article>
          ))}
        </div>

        <button type="button" className="gr-nav gr-nav-right" onClick={() => slide(1)} disabled={edge.end} aria-label="Next reviews">
          <ChevronRight size={20} />
        </button>
      </div>
    </section>
  );
}
