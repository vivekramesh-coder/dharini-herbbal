import React, { useState, useEffect } from 'react';
import './BrandsSlider.css';
import { useLanguage } from '../context/LanguageContext';
import { API_BASE_URL } from '../services/api';

export default function BrandsSlider() {
  const { t, getBrandDisplayName } = useLanguage();
  const [brands, setBrands] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE_URL}/brands/`, {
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
      });
  }, []);

  let titleText = t('qualityAssuredBrands');
  if (!titleText || titleText === 'qualityAssuredBrands') {
    titleText = 'QUALITY ASSURED BRANDS';
  }

  if (isLoading && brands.length === 0) return null;
  if (brands.length === 0) return null;

  return (
    <section className="brands-slider-section" aria-label={titleText}>
      <div className="brands-slider-header">
        <h3 className="brands-title">
          <span className="title-highlight">{titleText}</span>
        </h3>
        <div className="brands-divider"></div>
      </div>

      <ul className="brands-text-list">
        {brands.map((brand) => (
          <li key={brand.id || brand.name} className="brand-text-item">
            <span>{getBrandDisplayName(brand.name)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
