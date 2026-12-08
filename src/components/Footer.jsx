import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import './Footer.css';
import BrandLogoVideo from './BrandLogoVideo';
import { COMPANY_FACTS } from '../data/companyFacts';
function InstaIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FbIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path>
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function YoutubeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"></path>
      <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon>
    </svg>
  );
}

export default function Footer() {
  const footerRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('footer-animate-active');
          }
        });
      },
      { threshold: 0.1 }
    );

    if (footerRef.current) {
      const elements = footerRef.current.querySelectorAll('.footer-animate');
      elements.forEach((el) => observer.observe(el));
    }

    return () => observer.disconnect();
  }, []);

  return (
    <footer className="footer-wrapper" ref={footerRef}>
      <div className="footer-content-centered">

        {/* Logo */}
        <div className="footer-logo-box footer-animate">
          <Link to="/" className="footer-brand" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textDecoration: 'none' }}>
            <div className="brand-text-logo footer-brand-text">
              <div className="brand-text-line1" style={{ fontSize: 'clamp(2.5rem, 5vw, 3.5rem)', lineHeight: '1.0', color: '#ffffff' }}>Dharani Herbbals<span className="brand-reg">®</span></div>
              
            </div>
          </Link>
        </div>

        {/* Mission Statement */}
        <p className="footer-editorial-mission footer-animate">
          Rooted in Ancient Siddha Wisdom, Elevated by Modern Science. Experience the Pure Potency of Nature's Finest Botanicals.
        </p>

        {/* Single Row of Links */}
        <div className="footer-inline-links footer-animate">
          <Link to="/shop">Explore All</Link>
          <span className="separator">·</span>
          <Link to="/about">Our Story</Link>
          <span className="separator">·</span>
          <Link to="/contact">Contact</Link>
          <span className="separator">·</span>
          <Link to="/policies">POLICIES</Link>
          <span className="separator">·</span>
          <Link to="/faqs">FAQS</Link>
        </div>

        {/* Contact Info (Inline) */}
        <div className="footer-inline-contact footer-animate">
          <a href="mailto:info@dharaniherbbals.in">info@dharaniherbbals.in</a>
          <span className="separator">|</span>
          <a href="tel:+919788122001">+91 97881 22001 | +91 99655 32001</a>
        </div>

                {/* Social Icons */}
        <div className="footer-social-row footer-animate">
          <a
            href={'https://www.instagram.com/dharani_herbbals?igsh=NG9sbTFidTdodzN2'}
            target="_blank"
            rel="noopener noreferrer"
            className="social-icon-link"
            title="Instagram"
            aria-label="Follow us on Instagram"
          >
            <InstaIcon />
          </a>
          <a
            href={'https://www.facebook.com/profile.php?id=61574767123085'}
            target="_blank"
            rel="noopener noreferrer"
            className="social-icon-link"
            title="Facebook"
            aria-label="Follow us on Facebook"
          >
            <FbIcon />
          </a>
          {COMPANY_FACTS.socials.x?.url && (
            <a
              href={'https://x.com/herbbalsdharani?s=11'}
              target="_blank"
              rel="noopener noreferrer"
              className="social-icon-link"
              title="X"
              aria-label="Follow us on X"
            >
              <XIcon />
            </a>
          )}
          <a
            href={'https://youtube.com/@dharaniherbbalsppy?si=Ja0OqohcfBTEBJJf'}
            target="_blank"
            rel="noopener noreferrer"
            className="social-icon-link"
            title="YouTube"
            aria-label="Subscribe on YouTube"
          >
            <YoutubeIcon />
          </a>
        </div>

      </div>
    </footer>
  );
}
