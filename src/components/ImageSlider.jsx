import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import './ImageSlider.css';

const PRELOAD_NEXT_AFTER_MS = 1000; // start loading the next video after the current one gets a head start
const MIN_SWIPE_DISTANCE = 50;

// Slide videos, in the same order as baseSlidesTemplate below
const VIDEO_PATHS = [
  "https://vedanmart.com//videos/1.mp4",     // 1st slide
  "https://vedanmart.com//videos/3.mp4",     // 2nd slide
  "https://vedanmart.com//videos/2.mp4",     // 3rd slide
  "https://vedanmart.com//videos/Video.mp4", // 4th slide
];

const baseSlidesTemplate = [
  {
    id: 4,
    productName: "Dharani Herbbals",
    mainTitle: "Pure & Timeless Herbal Wellness",
    offer: "PREMIUM QUALITY",
    productImg: null,
    bgGradient:
      "linear-gradient(135deg, #1f2937 0%, #111827 50%, #030712 100%)",
    link: "/shop",
  },
  {
    id: 3,
    productName: "Kasturi Manjal",
    mainTitle: "Golden Hour, Now a Part of Your Skincare.",
    offer: "PURE HERBAL SKINCARE",
    productImg: null,
    bgGradient:
      "linear-gradient(135deg, #4A2E1B 0%, #8E5A35 50%, #4A2E1B 100%)",
    link: "/shop",
  },
  {
    id: 2,
    productName: "Black Rice Bliss",
    mainTitle: "A Delight in Every Sip.",
    offer: "NATURAL GOODNESS",
    productImg: null,
    bgGradient:
      "linear-gradient(135deg, #4A1B28 0%, #8E3547 50%, #4A1B28 100%)",
    link: "/shop",
  },
  {
    id: 1,
    productName: "Herbal Goodness",
    mainTitle: "Nature's Goodness, Made for Everyday Wellness.",
    offer: "NATURE-INSPIRED WELLNESS",
    productImg: null,
    bgGradient:
      "linear-gradient(135deg, #1B4332 0%, #2D6A4F 50%, #1B4332 100%)",
    link: "/shop",
  },
];

const slides = baseSlidesTemplate.map((slide, index) => ({
  ...slide,
  bgVideo: VIDEO_PATHS[index],
}));

const SliderVideo = memo(function SliderVideo({ slide, isActive, shouldPreload, index, onEnded }) {
  const videoRef = useRef(null);
  const [hasVideoError, setHasVideoError] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(isActive);
  const clipStartTime = slide.clipStartTime ?? 0;
  const hasClipRange = Number.isFinite(slide.clipEndTime);

  useEffect(() => {
    if ((isActive || shouldPreload) && !hasLoaded) {
      setHasLoaded(true);
    }
  }, [isActive, shouldPreload, hasLoaded]);

  let baseVideoUrl = slide.bgVideo || '';
  if (baseVideoUrl && baseVideoUrl.includes('ngrok-free.dev')) {
    baseVideoUrl += (baseVideoUrl.includes('?') ? '&' : '?') + 'ngrok-skip-browser-warning=true';
  }
  const videoSrc = baseVideoUrl ? `${baseVideoUrl}${clipStartTime > 0 || hasClipRange ? '#t=' + clipStartTime + (hasClipRange ? ',' + slide.clipEndTime : '') : ''}` : '';

  useEffect(() => {
    setHasVideoError(false);
  }, [videoSrc]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || hasVideoError || !videoSrc || !hasLoaded) return;

    video.playbackRate = 1.15;

    if (isActive) {
      video.currentTime = clipStartTime;
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(e => console.log('Autoplay prevented:', e));
      }
    } else {
      video.pause();
    }
  }, [hasVideoError, videoSrc, isActive, hasLoaded, clipStartTime]);

  const handleTimeUpdate = (e) => {
    if (!hasClipRange || !isActive) return;
    const video = e.target;
    if (video.currentTime >= slide.clipEndTime) {
      onEnded(index);
    }
  };

  if (!videoSrc) return null;

  return (
    <video
      key={videoSrc}
      ref={videoRef}
      loop={false}
      muted
      playsInline
      autoPlay={isActive}
      preload={isActive || shouldPreload ? "auto" : "metadata"}
      className={`slide-bg-video ${isActive ? 'active' : ''}`}
      onTimeUpdate={handleTimeUpdate}
      onEnded={() => { if (isActive) onEnded(index); }}
      onError={(e) => {
        console.error('Slide video failed:', videoSrc, e.currentTarget.error?.code, e.currentTarget.error?.message);
        setHasVideoError(true);
        if (isActive) onEnded(index);
      }}
      style={{
        display: hasVideoError ? 'none' : 'block',
        visibility: isActive ? 'visible' : 'hidden',
        opacity: isActive ? 1 : 0,
        transition: 'opacity 0.6s ease',
        transform: 'translateZ(0)',
        willChange: 'opacity, visibility',
        backgroundColor: 'transparent'
      }}
      src={hasLoaded ? videoSrc : undefined}
    />
  );
});

const ImageSlider = function() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(slides.length - 1);
  const [preloadIndex, setPreloadIndex] = useState(null);
  const touchStartRef = useRef(null);
  const touchEndRef = useRef(null);

  const nextSlide = useCallback(() => {
    setPrevIndex(currentIndex);
    setCurrentIndex((currentIndex + 1) % slides.length);
  }, [currentIndex]);

  const prevSlide = useCallback(() => {
    setPrevIndex(currentIndex);
    setCurrentIndex(currentIndex === 0 ? slides.length - 1 : currentIndex - 1);
  }, [currentIndex]);

  const goToSlide = useCallback((index) => {
    if (index === currentIndex) return;
    setPrevIndex(currentIndex);
    setCurrentIndex(index);
  }, [currentIndex]);

    const handleVideoEnded = useCallback((endedIndex) => {
    if (endedIndex !== currentIndex) return;
    nextSlide();
  }, [currentIndex, nextSlide]);

  const handleTouchStart = useCallback((e) => {
    touchEndRef.current = null;
    touchStartRef.current = e.targetTouches[0].clientX;
  }, []);

  const handleTouchMove = useCallback((e) => {
    touchEndRef.current = e.targetTouches[0].clientX;
  }, []);

  const handleTouchEnd = useCallback(() => {
    const touchStart = touchStartRef.current;
    const touchEnd = touchEndRef.current;
    if (!touchStart || !touchEnd) return;

    const distance = touchStart - touchEnd;
    if (distance > MIN_SWIPE_DISTANCE) nextSlide();
    if (distance < -MIN_SWIPE_DISTANCE) prevSlide();
  }, [nextSlide, prevSlide]);



  // Load the next slide's video in advance, so it is ready when the slide changes
  useEffect(() => {
    const timerId = window.setTimeout(
      () => setPreloadIndex((currentIndex + 1) % slides.length),
      PRELOAD_NEXT_AFTER_MS
    );
    return () => window.clearTimeout(timerId);
  }, [currentIndex]);

  return (
    <div
      className="slider-container"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Slides */}
      {slides.map((slide, index) => {
        let className = 'promo-slide';
        if (index === currentIndex) className += ' active';
        else if (index === prevIndex) className += ' previous';
        if (slide.bgVideo) className += ' has-video';

        return (
          <div key={slide.id} className={className} style={{ backgroundImage: slide.bgGradient }}>
            {/* Background Video: Kept mounted but paused to ensure instant playback without delay */}
            {slide.bgVideo && (
              <SliderVideo
                slide={slide}
                isActive={index === currentIndex}
                shouldPreload={index === preloadIndex}
                index={index}
                onEnded={handleVideoEnded}
              />
            )}

            <div className="promo-layout" style={{ position: 'relative', zIndex: 2 }}>
              {/* Text Header Content */}
              <div className="promo-text-col">
                <h3 className="promo-small-title">{slide.productName}</h3>
                <h1 className="promo-main-title">{slide.mainTitle}</h1>
              </div>

              {/* Center Content (Product) */}
              {slide.productImg && (
                <div className="promo-product-col">
                  <div className="promo-product-animator">
                    <img
                      src={slide.productImg}
                      alt={slide.productName}
                      className="promo-product-img"
                      loading={index === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                    />
                  </div>
                </div>
              )}

              {/* Bottom Action Area (Positioned cleanly at bottom above the 3 dots) */}
              <div className="promo-bottom-action">
                <div className="promo-bottom-tagline">
                  <span className="promo-brand-title">{slide.productName}</span>
                  <span className="promo-brand-tagline">{slide.mainTitle}</span>
                </div>
                <button
                  type="button"
                  className="promo-shop-btn"
                  onClick={() => navigate(slide.link)}
                >
                  {t('shopNow') || 'SHOP NOW >'}
                </button>
              </div>

            </div>
          </div>
        );
      })}

      {/* Slider Dots */}
      <div className="slider-dots">
        {slides.map((_, index) => (
          <div
            key={index}
            className={`slider-dot ${index === currentIndex ? 'active' : ''}`}
            onClick={() => goToSlide(index)}
          >
            <div className="dot-fill"></div>
          </div>
        ))}
      </div>

    </div>
  );
};

export default ImageSlider;