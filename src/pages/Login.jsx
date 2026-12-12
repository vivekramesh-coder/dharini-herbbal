import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Lock, Star, X, Leaf, ShieldCheck, Heart } from 'lucide-react';
import { useProducts } from '../context/ProductsContext';
import { useCart } from '../context/CartContext';
import { useAuthModal } from '../context/AuthModalContext';
import { useLanguage } from '../context/LanguageContext';
import { API_BASE_URL } from '../services/api';
import BrandLogoVideo from '../components/BrandLogoVideo';
import { isValidIndianMobile } from '../utils/inputHelpers';
import heartImg from '../assets/heart.png';
import './Login.css';

const isMobileDeviceOrView = () => {
  if (typeof window === 'undefined') return false;
  // Matches Login.css mobile breakpoint @media (max-width: 800px)
  const isSmallScreen = window.innerWidth <= 800;
  const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent || '');
  return isSmallScreen || isMobileUA;
};

export default function Login() {
  const [mobile, setMobile] = useState('');
  const [otpValue, setOtpValue] = useState('');      // single source of truth for OTP digits
  const [showOtp, setShowOtp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState(null);
  const [otpError, setOtpError] = useState(false);
  const [successMsg, setSuccessMsg] = useState(null);
  const [successVisible, setSuccessVisible] = useState(false);
  const [otpAttempt, setOtpAttempt] = useState(0);
  const [otpUserId, setOtpUserId] = useState(null);
  const [isStoreMember, setIsStoreMember] = useState(false);
  const [otpType, setOtpType] = useState('login');
  const [resendTimer, setResendTimer] = useState(0);

  const successFadeTimerRef = useRef(null);
  const successClearTimerRef = useRef(null);

  const clearSuccessBanner = () => {
    if (successFadeTimerRef.current) clearTimeout(successFadeTimerRef.current);
    if (successClearTimerRef.current) clearTimeout(successClearTimerRef.current);
    setSuccessVisible(false);
    setSuccessMsg(null);
  };

  const showTimedSuccess = (msg) => {
    if (successFadeTimerRef.current) clearTimeout(successFadeTimerRef.current);
    if (successClearTimerRef.current) clearTimeout(successClearTimerRef.current);
    setSuccessMsg(msg);
    setSuccessVisible(true);

    // 3.5 seconds-ku visible-ah irundhutu, 400ms-la smooth-ah fade out aagum
    successFadeTimerRef.current = setTimeout(() => {
      setSuccessVisible(false);
      successClearTimerRef.current = setTimeout(() => {
        setSuccessMsg(null);
      }, 400);
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (successFadeTimerRef.current) clearTimeout(successFadeTimerRef.current);
      if (successClearTimerRef.current) clearTimeout(successClearTimerRef.current);
    };
  }, []);
  

  useEffect(() => {
    let interval = null;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  // The ONE real input that captures everything (keyboard + SMS autofill)
  const realOtpInputRef = useRef(null);

  // Refs for stale-closure-safe access inside async callbacks
  const mobileRef = useRef('');
  const otpUserIdRef = useRef(null);
  const otpTypeRef = useRef('login');
  const isStoreMemberRef = useRef(false);
  const verifyFnRef = useRef(null);
  const lastSubmittedOtpRef = useRef(null);
  const isVerifyingRef = useRef(false);

  useEffect(() => { mobileRef.current = mobile; }, [mobile]);
  useEffect(() => { otpUserIdRef.current = otpUserId; }, [otpUserId]);
  useEffect(() => { otpTypeRef.current = otpType; }, [otpType]);
  useEffect(() => { isStoreMemberRef.current = isStoreMember; }, [isStoreMember]);

  const { refreshProducts } = useProducts();
  const { refreshCart } = useCart();
  const { isLoginModalOpen, closeLoginModal } = useAuthModal();
  const { language } = useLanguage();

  // Reset mobile field to empty whenever login modal opens (unless user already typed something)
  useEffect(() => {
    if (isLoginModalOpen) {
      setMobile(prev => prev || '');
    }
  }, [isLoginModalOpen]);

  // When user logs out, clear mobile state
  useEffect(() => {
    const handleLoginStatusChange = () => {
      try {
        if (!localStorage.getItem('user')) {
          setMobile('');
        }
      } catch (e) {}
    };
    window.addEventListener('user-login-status-changed', handleLoginStatusChange);
    return () => window.removeEventListener('user-login-status-changed', handleLoginStatusChange);
  }, []);

  // Focus the real input as soon as OTP screen shows — this triggers Android SMS suggestion
  useEffect(() => {
    if (showOtp && realOtpInputRef.current) {
      setTimeout(() => realOtpInputRef.current?.focus(), 100);
    }
  }, [showOtp]);

  // Web OTP API — auto-reads incoming SMS on Mobile devices (Android Chrome)
  useEffect(() => {
    const isMobile = isMobileDeviceOrView();
    if (!showOtp || !isMobile || !('credentials' in navigator)) return;
    const ac = new AbortController();
    navigator.credentials.get({ otp: { transport: ['sms'] }, signal: ac.signal })
      .then(result => {
        if (result?.code) {
          const digits = result.code.replace(/\D/g, '').slice(0, 6);
          setOtpValue(digits);
          if (realOtpInputRef.current) realOtpInputRef.current.value = digits;
          if (digits.length === 6 && !isVerifyingRef.current) {
            verifyFnRef.current?.(digits);
          }
        }
      })
      .catch(err => {
        if (err.name !== 'AbortError') console.log('Web OTP API:', err.message);
      });
    return () => ac.abort();
  }, [showOtp, otpAttempt]);

  // Derive the array of displayed digits from otpValue
  const otpArray = Array.from({ length: 6 }, (_, i) => otpValue[i] || '');

// ─── SEND OTP ────────────────────────────────────────────────────
  const handleSendOtp = async (arg) => {
    if (arg?.preventDefault) arg.preventDefault();
    const mobileNumber = typeof arg === 'string' ? arg : mobile;
    const rawDigits = String(mobileNumber).replace(/\D/g, '');
    const cleanMobile = rawDigits.length >= 10 ? rawDigits.slice(-10) : rawDigits;

    if (!isValidIndianMobile(cleanMobile)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    isVerifyingRef.current = false;
    lastSubmittedOtpRef.current = null;
    mobileRef.current = cleanMobile;

    try {
      let response = await fetch(`${API_BASE_URL}/user-login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
        body: JSON.stringify({ mobile: cleanMobile, phone_number: cleanMobile })
      });
      let data = await response.json();

      if (response.ok && data.success !== false) {
        const userId = data.user_id || null;
        setOtpUserId(userId);
        otpUserIdRef.current = userId;
        setIsStoreMember(false);
        setOtpType('login');
        setResendTimer(30);

        setShowOtp(true);
        setOtpError(false);
        showTimedSuccess('OTP sent successfully to your mobile number.');

        const receivedOtp = data.otp || data.data?.otp || data.code || data.user?.otp || data.otp_code;
        const otpStr = receivedOtp ? String(receivedOtp).replace(/\D/g, '').slice(0, 6) : '';
        const isMobile = isMobileDeviceOrView();

        // Only auto-fill for this device's already-verified owner number on mobile
        let deviceOwnerMobile = '';
        try {
          deviceOwnerMobile = localStorage.getItem('dharani_phone_owner') || '';
        } catch (e) {}
        const isMyNumber = Boolean(cleanMobile && deviceOwnerMobile && cleanMobile === deviceOwnerMobile);

        if (isMobile && isMyNumber && otpStr) {
          setOtpValue(otpStr);
          if (realOtpInputRef.current) realOtpInputRef.current.value = otpStr;
          setTimeout(() => {
            if (!isVerifyingRef.current) {
              verifyFnRef.current?.(otpStr);
            }
          }, 800);
        } else {
          setOtpValue('');
          if (realOtpInputRef.current) realOtpInputRef.current.value = '';
        }

        setOtpAttempt(prev => prev + 1);
        setTimeout(() => realOtpInputRef.current?.focus(), 150);
      } else {
        setError(data.message || data.error || 'Failed to send OTP. Please check your number.');
      }
    } catch (err) {
      setError('Network error. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleMobileChange = (e) => {
    const val = e.target.value.replace(/\D/g, '');
    if (val.length <= 10) {
      setMobile(val);
      mobileRef.current = val;
      if (error) setError(null);
    }
  };

  const handleResendOtp = async () => {
    // 1. Old errors & old OTP digits-ah udane clear pannunga
    setError(null);
    setOtpError(false);
    setOtpValue('');
    if (realOtpInputRef.current) {
      realOtpInputRef.current.value = '';
    }
    isVerifyingRef.current = false;
    lastSubmittedOtpRef.current = null;

    // 2. Tap panna UDANE message + independent countdown start pannunga
    setResendTimer(30);
    showTimedSuccess('New OTP sent successfully to your mobile number.');
    setResending(true);

    const currentMobile = String(mobileRef.current || mobile).replace(/\D/g, '').slice(-10);
    try {
      // Must use /user-login/ because /resend-otp/ is for pending registrations on this backend
      const response = await fetch(`${API_BASE_URL}/user-login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
        body: JSON.stringify({ phone_number: currentMobile, mobile: currentMobile })
      });

      const data = await response.json();
      if (!response.ok || data.success === false) {
        clearSuccessBanner();
        const rawMsg = String(data.message || data.error || '').toLowerCase();
        if (response.status === 429 || rawMsg.includes('too many') || rawMsg.includes('attempt') || rawMsg.includes('limit')) {
          setError('Too many attempts. Try again after a few minutes.');
        } else {
          setError(data.message || 'Failed to resend OTP.');
        }
      } else {
        const userId = data.user_id || otpUserIdRef.current || null;
        setOtpUserId(userId);
        otpUserIdRef.current = userId;

        const receivedOtp = data.otp || data.data?.otp || data.code || data.user?.otp || data.otp_code;
        const otpStr = receivedOtp ? String(receivedOtp).replace(/\D/g, '').slice(0, 6) : '';
        const isMobile = isMobileDeviceOrView();

        let deviceOwnerMobile = '';
        try {
          deviceOwnerMobile = localStorage.getItem('dharani_phone_owner') || '';
        } catch (e) {}
        const isMyNumber = Boolean(currentMobile && deviceOwnerMobile && currentMobile === deviceOwnerMobile);

        if (isMobile && isMyNumber && otpStr) {
          setOtpValue(otpStr);
          if (realOtpInputRef.current) realOtpInputRef.current.value = otpStr;
          setTimeout(() => {
            if (!isVerifyingRef.current) {
              verifyFnRef.current?.(otpStr);
            }
          }, 800);
        }

        setOtpAttempt(prev => prev + 1);
        setTimeout(() => realOtpInputRef.current?.focus(), 150);
      }
    } catch (err) {
      clearSuccessBanner();
      setError('Network error. Please try again later.');
    } finally {
      setResending(false);
    }
  };

  // ─── VERIFY OTP ──────────────────────────────────────────────────
  const handleVerifyOtp = async (arg, customMobile, customUserId) => {
    if (arg?.preventDefault) arg.preventDefault();

    // Prevent concurrent duplicate verification calls
    if (isVerifyingRef.current) return;

    const rawOtp = (typeof arg === 'string' && arg) ? arg : (otpValue || realOtpInputRef.current?.value || '');
    const currentOtp = String(rawOtp).replace(/\D/g, '').trim().slice(0, 6);
    const rawMobile = (typeof customMobile === 'string' && customMobile) ? customMobile : (mobileRef.current || mobile);
    const currentMobile = String(rawMobile).replace(/\D/g, '').slice(-10);
    const currentUserId = customUserId !== undefined ? customUserId : otpUserIdRef.current;

    if (!currentOtp || currentOtp.length < 6) {
      setOtpError(true);
      setError('Incorrect OTP. Check the code and try again.');
      return;
    }

    isVerifyingRef.current = true;
    lastSubmittedOtpRef.current = currentOtp;
    setError(null);
    setOtpError(false);
    clearSuccessBanner();
    setLoading(true);

    try {
      const verifyUrl = `${API_BASE_URL}/verify-otp/`;
      const payload = {
        phone_number: currentMobile,
        mobile: currentMobile,
        otp: currentOtp
      };
      if (currentUserId) {
        payload.user_id = currentUserId;
      }

      let response = await fetch(verifyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
        body: JSON.stringify(payload)
      });

      let data = await response.json();

      if (response.ok && data.success !== false) {
        if (!data.user && (data.user_id || currentUserId) && !isStoreMemberRef.current) {
          const lookupId = data.user_id || currentUserId;
          try {
            const userResp = await fetch(`${API_BASE_URL}/customers/${lookupId}/`, {
              headers: { 'ngrok-skip-browser-warning': 'true' }
            });
            if (userResp.ok) data.user = await userResp.json();
          } catch (e) {}
        }

        let rawUser = data.user;
        if (Array.isArray(rawUser) && rawUser.length > 0) {
          rawUser = rawUser[0];
        } else if (Array.isArray(rawUser) && rawUser.length === 0) {
          rawUser = {};
        }
        const userObj = rawUser || {};
        const user = {
          ...userObj,
          id: userObj.id || data.user_id || data.id || currentUserId,
          phone_number: userObj.phone_number || userObj.mobile || currentMobile,
          mobile: userObj.mobile || userObj.phone_number || currentMobile,
          name: userObj.name || data.name || (isStoreMemberRef.current ? 'Store Member' : 'Dharani Customer'),
          email: userObj.email || data.email || null,
          is_store_member: userObj.is_store_member ?? data.is_store_member ?? isStoreMemberRef.current,
          role: userObj.role || data.role || (isStoreMemberRef.current ? 'store' : 'customer')
        };

        try {
          localStorage.setItem('user', JSON.stringify(user));
          if (data.token) localStorage.setItem('token', data.token);
          const verifiedMobile = user.mobile || user.phone_number || currentMobile || '';
          const clean10 = String(verifiedMobile).replace(/\D/g, '').slice(-10);
          if (clean10 && clean10.length === 10) {
            localStorage.setItem('dharani_phone_owner', clean10);
            localStorage.setItem('dharani_my_mobile', clean10);
          }
        } catch (e) {}

        setSuccessMsg('Login successful!');
        if (typeof closeLoginModal === 'function') closeLoginModal();
        window.dispatchEvent(new Event('user-login-status-changed'));
        if (typeof refreshProducts === 'function') refreshProducts();
        if (typeof refreshCart === 'function') refreshCart();

        setTimeout(() => {
          window.location.reload();
        }, 300);

      } else {
        isVerifyingRef.current = false;
        const rawMsg = String(data.message || data.error || '').toLowerCase();
        const isExpired = rawMsg.includes('expire');
        const isTooMany =
          response.status === 429 ||
          rawMsg.includes('too many') ||
          rawMsg.includes('attempt') ||
          rawMsg.includes('limit') ||
          rawMsg.includes('block');

        if (isExpired) {
          // Expired aana mattum 6 boxes-um clear pannunga
          setOtpValue('');
          if (realOtpInputRef.current) realOtpInputRef.current.value = '';
          lastSubmittedOtpRef.current = null;
          setOtpError(true);
          setError('This OTP has expired. Tap Resend to get a new one.');
        } else if (isTooMany) {
          // Too many attempts
          setOtpError(true);
          setError('Too many attempts. Try again after a few minutes.');
        } else {
          // Wrong OTP: digits clear panna koodadhu, box borders RED aaganum, focus angaye irukanum!
          setOtpError(true);
          setError('Incorrect OTP. Check the code and try again.');
        }
      }
    } catch (err) {
      isVerifyingRef.current = false;
      lastSubmittedOtpRef.current = null;
      setError('Network error. Please try again later.');
    } finally {
      setLoading(false);
      setTimeout(() => {
        isVerifyingRef.current = false;
      }, 300);
    }
  };

  // Always keep verifyFnRef fresh (used by Web OTP API callback)
  useEffect(() => {
    verifyFnRef.current = handleVerifyOtp;
  });

  // ─── OTP REAL INPUT HANDLER ──────────────────────────────────────
  const handleRealOtpChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
    if (error || otpError) {
      setError(null);
      setOtpError(false);
    }
    setOtpValue(digits);
    if (digits.length < 6) {
      isVerifyingRef.current = false;
      lastSubmittedOtpRef.current = null;
    } else if (digits.length === 6 && !isVerifyingRef.current && lastSubmittedOtpRef.current !== digits) {
      handleVerifyOtp(digits);
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData?.getData('text') || '';
    const digits = pasted.replace(/\D/g, '').slice(0, 6);
    if (digits) {
      e.preventDefault();
      if (error || otpError) {
        setError(null);
        setOtpError(false);
      }
      setOtpValue(digits);
      if (realOtpInputRef.current) realOtpInputRef.current.value = digits;
      if (digits.length === 6 && !isVerifyingRef.current) {
        handleVerifyOtp(digits);
      }
    }
  };


  const isAlreadyLoggedIn = localStorage.getItem('user') !== null;
  if (!isLoginModalOpen || isAlreadyLoggedIn) return null;

  return (
    <div className="login-modal-overlay">
      <div className="login-modal-container">
        <button className="close-btn" onClick={closeLoginModal}>
          <X size={24} />
        </button>

        {/* Left Side (Image) - Hidden on Mobile */}
        <div className="login-modal-left">
          <img src={heartImg} alt="Dharani Herbbals" className="desktop-hero-img" />
          <div className="desktop-hero-overlay"></div>
        </div>

        {/* Hero Image - Hidden on Desktop */}
        <div className="login-modal-hero">
          <img src={heartImg} alt="Dharani Herbbals" className="login-hero-img" />
        </div>

        {/* Right Side (White) */}
        <div className="login-modal-right">
          <div className="login-form-container">
            <div className="mobile-login-logo-header">
              <BrandLogoVideo variant="mobile-nav" />
              <div className="mobile-login-brand-text">
                <span className="mobile-brand-line1">Dharani</span>
                <span className="mobile-brand-line2">Herbbals<span className="brand-reg">®</span></span>
              </div>
            </div>
            <h2 className="welcome-text">
              {language === 'ta' ? 'தரணி ஹெர்பல்ஸிற்கு நல்வரவு!' : 'Welcome to Dharani Herbbals!'}
            </h2>

            <form onSubmit={showOtp ? handleVerifyOtp : handleSendOtp}>
              {!showOtp ? (
                <>
                  <div className="mobile-input-wrapper">
                    <div className="country-code">
                      <img src="https://flagcdn.com/w20/in.png" alt="India Flag" className="india-flag" />
                      <span>+91</span>
                    </div>
                    <input
                      type="tel"
                      name="mobile"
                      id="mobile"
                      autoComplete="tel"
                      className="mobile-input"
                      placeholder={language === 'ta' ? 'மொபைல் எண்ணை உள்ளிடவும்' : 'Enter mobile number'}
                      value={mobile}
                      onChange={handleMobileChange}
                      onFocus={(e) => e.target.select()}
                      maxLength={10}
                      required
                    />
                    {mobile && (
                      <button
                        type="button"
                        onClick={() => { setMobile(''); mobileRef.current = ''; }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: '4px 8px',
                          cursor: 'pointer',
                          color: '#94a3b8',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                        aria-label="Clear mobile number"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>

                  {error && <div className="error-message">{error}</div>}

                  <button type="submit" className="submit-btn" disabled={loading}>
                    {loading ? (language === 'ta' ? 'அனுப்பப்படுகிறது...' : 'Sending OTP...') : (language === 'ta' ?  'OTP அனுப்புக' : 'Send OTP')}
                  </button>
                </>
              ) : (
                <>
                  <div className="otp-container-wrapper">
                    <p className="otp-sent-text" style={{ marginBottom: '15px' }}>
                      {language === 'ta' ? 'சரிபார்ப்புக் குறியீடு அனுப்பப்பட்ட எண்:' : 'Verification code sent to'} <br />
                      <strong>+91 {mobile}</strong>
                      <button
                        type="button"
                        className="edit-mobile-btn"
                        onClick={() => {
                          setShowOtp(false);
                          setOtpValue('');
                          setOtpUserId(null);
                          otpUserIdRef.current = null;
                          lastSubmittedOtpRef.current = null;
                          isVerifyingRef.current = false;
                          setError(null);
                          setOtpError(false);
                          clearSuccessBanner();
                        }}
                      >
                        {language === 'ta' ? 'மாற்று' : 'Edit'}
                      </button>
                    </p>

                    {/*
                      ┌─────────────────────────────────────────────────────────┐
                      │  OTP INPUT — single real <input> layered over 6 visual  │
                      │  boxes. This is the technique used by Stripe & Airbnb.  │
                      │  On Mobile: incoming SMS autofills via Web OTP or       │
                      │  keyboard one-time-code.                                │
                      │  On Desktop: user manually types digits into input.     │
                      └─────────────────────────────────────────────────────────┘
                    */}
                    <div
                      className="otp-boxes-container"
                      style={{ position: 'relative', cursor: 'text' }}
                      onClick={() => realOtpInputRef.current?.focus()}
                    >
                      {/* The ONE real input — transparent, covers the full area */}
                      <input
                        ref={realOtpInputRef}
                        type="tel"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        name="otp"
                        id="otp"
                        maxLength={6}
                        value={otpValue}
                        onChange={handleRealOtpChange}
                        onPaste={handlePaste}
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: '100%',
                          background: 'transparent',
                          color: 'transparent',
                          border: 'none',
                          outline: 'none',
                          zIndex: 2,
                          cursor: 'text',
                          fontSize: '16px',     /* prevents iOS zoom */
                          caretColor: 'transparent',
                        }}
                        aria-label="Enter OTP"
                      />

                      {/* 6 visual display boxes (non-interactive, just for looks) */}
                      {otpArray.map((digit, i) => (
                        <div
                          key={i}
                          className={`otp-box-input ${digit ? 'filled' : ''} ${
                            otpValue.length === i && !otpError ? 'active-box' : ''
                          } ${otpError ? 'otp-error' : ''}`}
                          style={{ pointerEvents: 'none', userSelect: 'none' }}
                        >
                          {digit}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Fixed-height slot: message fade aagumbodhu input boxes shift aagadhu */}
                  <div className="otp-feedback-slot" aria-live="polite">
                    {successMsg && (
                      <div className={`otp-success-banner ${successVisible ? 'is-visible' : 'is-fading'}`}>
                        {successMsg}
                      </div>
                    )}
                    {error && <div className="error-message">{error}</div>}
                  </div>

                  <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                    <button type="submit" className="submit-btn" disabled={loading} style={{ flex: 2 }}>
                      {loading ? (language === 'ta' ? 'சரிபார்க்கிறது...' : 'Verifying...') : (language === 'ta' ? 'சரிபார்த்து உள்நுழைக' : 'Verify & Proceed')}
                    </button>
                    <button
                      type="button"
                      className="submit-btn"
                      disabled={resending || resendTimer > 0}
                      onClick={handleResendOtp}
                      style={{
                        flex: 1.3,
                        background: '#f1f5f9',
                        color: (resending || resendTimer > 0) ? '#94a3b8' : '#0f172a',
                        fontSize: '0.92rem',
                        whiteSpace: 'nowrap',
                        padding: '0 12px'
                      }}
                    >
                      {resendTimer > 0 ? (language === 'ta' ? `${resendTimer} விநாடி` : `Resend in ${resendTimer}s`) : (language === 'ta' ? 'மீண்டும் அனுப்பு' : 'Resend')}
                    </button>
                  </div>
                </>
              )}
            </form>

             <div className="terms-footer">
              <p>
                By continuing, you agree to our{' '}
                <Link to="/terms" onClick={closeLoginModal}>Terms of Service</Link>
                {' '}and{' '}
                <Link to="/privacy" onClick={closeLoginModal}>Privacy Policy</Link>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}