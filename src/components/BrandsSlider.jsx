import React, { useState, useEffect, useMemo } from 'react';
import './BrandsSlider.css';
import { useLanguage } from '../context/LanguageContext';
import { API_BASE_URL } from '../services/api';

import amuthuLogo from '../assets/brands_api/Amuthu.webp';
import athiyamanLogo from '../assets/brands_api/Athiyaman.webp';
import divyamLogo from '../assets/brands_api/Divyam.webp';
import makilLogo from '../assets/brands_api/MAKIL.webp';
import ramcareLogo from '../assets/brands_api/Ramcare.webp';
import vanaArasiLogo from '../assets/brands_api/VANA ARASI.webp';
import vedanLogo from '../assets/brands_api/Vedan.webp';
import { homepageReady } from '../services/homepageBootstrap';

// Key = brand name in lowercase with all non-letters removed
const BRAND_LOGOS = {
  makil: makilLogo,
  mahil: makilLogo,
  amuthu: amuthuLogo,
  ramcare: ramcareLogo,
  vanaarasi: vanaArasiLogo,
  divyam: divyamLogo,
  athiyaman: athiyamanLogo,
  adhiyaman: athiyamanLogo,
  vedan: vedanLogo,
};

const toLogoKey = (name) => String(name || '').toLowerCase().replace(/[^a-z]/g, '');

// Minimum logo slots in one loop set, so the strip always covers wide screens
const MIN_SLOTS = 20;

export default function BrandsSlider() {
  const { t, getBrandDisplayName } = useLanguage();
  const [brands, setBrands] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    homepageReady().then(() => fetch(`${API_BASE_URL}/brands/`, {
      headers: {
        'ngrok-skip-browser-warning': 'true'
      }
    })
      .then(res => res.json())
      .then(data => {
        if (data && data.success && data.data) {
          const activeBrands = data.data.filter(b => b.status === 'active');
          setBrands(activeBrands);
        } else {
          setBrands([]);
        }
      })
      .catch(err => {
        console.error('Error fetching brands:', err);
        setBrands([]);
      })
      .finally(() => {
        setIsLoading(false);
      }));
  }, []);

  let titleText = t('qualityAssuredBrands');
  if (!titleText || titleText === 'qualityAssuredBrands') {
    titleText = 'QUALITY ASSURED BRANDS';
  }

  const loopItems = useMemo(() => {
    if (brands.length === 0) return [];
    const repeats = Math.max(1, Math.ceil(MIN_SLOTS / brands.length));
    const base = brands.map((brand) => ({
      key: brand.id || brand.name,
      label: getBrandDisplayName(brand.name) || brand.name,
      logo: BRAND_LOGOS[toLogoKey(brand.name)] || null,
    }));
    return Array.from({ length: repeats }, () => base).flat();
  }, [brands, getBrandDisplayName]);

  if (isLoading && brands.length === 0) return null;
  if (brands.length === 0) return null;

  const renderGroup = () =>
    loopItems.map((item, index) => (
      <li key={`${index}-${item.key}`} className="brand-logo-item">
        {item.logo ? (
          <span className="brand-logo-badge">
            <img src={item.logo} alt={item.label} draggable="false" />
          </span>
        ) : (
          <span className="brand-fallback-name">{item.label}</span>
        )}
      </li>
    ));

  return (
    <section className="brands-slider-section" aria-label={titleText}>
      <div className="brands-slider-header">
        <h3 className="brands-title">
          <span className="title-highlight">{titleText}</span>
        </h3>
        <div className="brands-divider"></div>
      </div>

      <div className="brands-marquee">
        <div className="brands-marquee-track">
          <ul className="brands-marquee-group">{renderGroup()}</ul>
          <ul className="brands-marquee-group" aria-hidden="true">{renderGroup()}</ul>
        </div>
      </div>
    </section>
  );
}