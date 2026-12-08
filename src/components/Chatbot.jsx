import dharaniLeafLogo from '../assets/dharani_logo_leaf.png';
import { useState, useRef, useEffect } from 'react';
import { X, Send, Sparkles, Mic, MicOff, ShoppingCart, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProducts } from '../context/ProductsContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { API_BASE_URL } from '../services/api';
import { formatProductDisplayName, formatCurrency } from '../utils/productFormatters';
import { checkDeliveryPincode, isValidIndianPin, getZonePolicyByLocation } from '../utils/deliveryChecker';
import { COMPANY_FACTS } from '../data/companyFacts';
import './Chatbot.css';

const PREDEFINED_RESPONSES = [
  {
    keywords: ['hello', 'hi', 'hey', 'greetings', 'vanakkam'],
    response: "Hello! Welcome to Dharani Herbbals. How can I help you today?"
  },
  {
    keywords: ['return', 'refund', 'exchange', 'cancel', 'return policy'],
    response: "We accept returns within 7 days of delivery for unopened products. If you receive a damaged item, we'll replace it for free! Please contact our support team via WhatsApp."
  },
  {
    keywords: ['about dharani', 'about us', 'who are you', 'what is dharani', 'about company'],
    response: "Dharani Herbbals provides pure, chemical-free herbal remedies for health and beauty. We bring ancient Siddha and traditional herbal wisdom into modern daily care."
  },
  {
    keywords: ['mission', 'goal', 'vision'],
    response: "Our mission is to bring 100% natural and pure herbal products to every household, promoting a chemical-free lifestyle inspired by traditional Tamil medicinal practices."
  },
  {
    keywords: ['history', 'journey', 'started', 'origin', 'background'],
    response: "Our journey began with a passion for natural remedies. What started as a small effort to provide authentic herbal products has grown into a trusted brand serving traditional wellness across India."
  },
  {
    keywords: ['youtube', 'yt channel', 'video'],
    response: "You can watch our videos and herbal tips on our YouTube channel here: https://youtube.com/@dharaniherbbalsppy"
  },
  {
    keywords: ['instagram', 'insta', 'ig', 'social media', 'facebook'],
    response: "Follow us on Instagram for daily updates, offers, and herbal beauty tips: https://www.instagram.com/dharani_herbbals"
  },
  {
    keywords: ['contact', 'support', 'help', 'whatsapp', 'number', 'call', 'reach', 'email'],
    response: "You can reach us via email at info@dharaniherbbals.in or Call/WhatsApp us at +91 97881 22001 | +91 99655 32001."
  },
  {
    keywords: ['organic', 'natural', 'pure', 'chemical', 'ingredients', 'safe'],
    response: "Yes absolutely! Our products are crafted using 100% natural, chemical-free ingredients, ensuring the purest herbal experience for your skin and hair."
  },
  {
    keywords: ['payment', 'cod', 'cash on delivery', 'upi', 'card', 'pay'],
    response: "We accept all major Credit/Debit cards, UPI (GPay, PhonePe), Net Banking, and we also offer Cash on Delivery (COD) for most pin codes!"
  },
  {
    keywords: ['wholesale', 'bulk', 'dealer', 'distributor', 'resell'],
    response: "We offer great margins for wholesale and bulk orders! Please contact our sales team at +91 97881 22001 to discuss dealership opportunities."
  },
  {
    keywords: ['location', 'address', 'where are you', 'shop', 'branch', 'store'],
    response: "We operate online and ship all over India! Our main dispatch center is located in Tamil Nadu. You can order anything directly from this website."
  },
  {
    keywords: ['offer', 'discount', 'coupon', 'sale', 'promo'],
    response: "We frequently run discounts! Check our 'Handpicked Deals' section on the homepage. Also, registering as a Store Member might unlock special pricing for you!"
  },
  {
    keywords: ['best seller', 'popular', 'famous', 'most loved', 'recommend'],
    response: "Our customers absolutely love our Facepack Powders, Multhani Metti, and Hibiscus Shampoos! Check out the 'Our Most Loved Picks' section on the Home page."
  },
  {
    keywords: ['hair fall', 'hair loss', 'dandruff', 'hair growth'],
    response: "For hair care, we highly recommend our Hibiscus Shampoo and our natural Hair Wash powders. They are formulated specifically to reduce hair fall and promote healthy growth."
  },
  {
    keywords: ['skin whitening', 'pimples', 'acne', 'glowing skin', 'face', 'dark spots'],
    response: "Our Nalangu Powder and Multhani Metti are perfect for glowing skin, removing tan, and reducing pimples. They give you a natural, radiant look without chemicals!"
  },
  {
    keywords: ['track', 'where is my order', 'status'],
    response: "You can easily track your order by clicking on the 'Track Order' icon at the top of the page, or by logging into your account profile."
  }
];

// Whole-word regex check: 'cod' will NEVER match inside 'pincode', 'deliver' will match properly
const hasWordOrPhrase = (text, patterns) =>
  patterns.some((p) => {
    const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
  });

const CITY_TO_STATE = {
  chennai: 'Tamil Nadu', coimbatore: 'Tamil Nadu', erode: 'Tamil Nadu', madurai: 'Tamil Nadu',
  salem: 'Tamil Nadu', trichy: 'Tamil Nadu', tiruppur: 'Tamil Nadu', sathyamangalam: 'Tamil Nadu',
  mysore: 'Karnataka', mysuru: 'Karnataka', bengaluru: 'Karnataka', bangalore: 'Karnataka', mangalore: 'Karnataka',
  kochi: 'Kerala', trivandrum: 'Kerala', thrissur: 'Kerala', kozhikode: 'Kerala',
  hyderabad: 'Telangana', vijayawada: 'Andhra Pradesh', visakhapatnam: 'Andhra Pradesh',
  mumbai: 'Maharashtra', pune: 'Maharashtra', delhi: 'Delhi', kolkata: 'West Bengal'
};

const detectChatIntent = (text) => {
  const lower = text.toLowerCase().trim();

  // 1. Pregnancy / Medical Safety FIRST (before any product search!)
  if (hasWordOrPhrase(lower, [
    'pregnant', 'pregnancy', 'breastfeeding', 'allergy', 'allergic',
    'diabetes', 'medicine', 'medication', 'cure', 'treat', 'disease',
    'safe during', 'safe for baby', 'side effect'
  ])) {
    return 'health_safety';
  }

  // 2. Order Tracking (separate intent)
  if (hasWordOrPhrase(lower, ['track', 'tracking', 'where is my order', 'order status', 'awb'])) {
    return 'order_tracking';
  }

  // 3. COD Availability (separate from payment methods; \b prevents matching 'pincode')
  if (hasWordOrPhrase(lower, ['cod', 'cash on delivery'])) {
    return 'cod_availability';
  }

  // 4. Delivery Time (separate from delivery charge)
  if (hasWordOrPhrase(lower, [
    'when will it reach', 'how many days', 'how long', 'when can you deliver',
    'delivery time', 'delivery days', 'reach', 'eta'
  ])) {
    return 'delivery_time';
  }

  // 5. Delivery Charge (separate from delivery time)
  if (hasWordOrPhrase(lower, [
    'delivery charge', 'shipping charge', 'shipping fee', 'shipping cost',
    'free shipping', 'delivery fee', 'delivery for', 'delivery to', 'deliver to', 'shipping to',
    'shipping', 'delivery'
  ])) {
    return 'delivery_charge';
  }

  // 6. Payment Methods (separate from delivery)
  if (hasWordOrPhrase(lower, [
    'payment', 'payment method', 'payment methods', 'upi', 'gpay',
    'phonepe', 'credit card', 'debit card', 'net banking', 'pay'
  ])) {
    return 'payment_methods';
  }

  return null;
};

export default function Chatbot({ isOpen: controlledIsOpen, setIsOpen: controlledSetIsOpen, hideTriggerButton = false }) {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isControlled = controlledIsOpen !== undefined;
  const isOpen = isControlled ? controlledIsOpen : internalIsOpen;
  const setIsOpen = isControlled ? controlledSetIsOpen : setInternalIsOpen;
  const [messages, setMessages] = useState([
    { id: 1, text: "Hi! 👋 I'm Dharani Assistant. What are you looking for today?", isUser: false }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('chatbot-open');
    } else {
      document.body.classList.remove('chatbot-open');
    }
    return () => {
      document.body.classList.remove('chatbot-open');
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, setIsOpen]);

  const navigate = useNavigate();
  const { products } = useProducts();
  const { addToCart, stateShippingRates } = useCart();
  const { wishlist } = useWishlist();

  const handleViewProduct = (productId) => {
    if (typeof window !== 'undefined' && window.innerWidth <= 640) {
      setIsOpen(false);
    }
    navigate(`/product/${productId}`);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const generateResponse = (userInput) => {
    // ... no changes here
    const inputLower = userInput.toLowerCase();

    // Check for free shipping or minimum order queries generally
    if (inputLower.includes('free shipping') || inputLower.includes('minimum order')) {
      return "Free shipping is available for orders above ₹750 in Tamil Nadu, and above ₹1000 for most other states. The minimum order value is ₹110 for TN and ₹400-₹500 for other states.";
    }

    // specific states
    if (inputLower.includes('tamil nadu') || inputLower.includes('chennai') || inputLower.includes('tn')) {
      if (inputLower.includes('shipping') || inputLower.includes('delivery') || inputLower.includes('charge')) {
        return "Shipping charges within Tamil Nadu are ₹50. We offer FREE shipping on orders above ₹750. (Minimum order value is ₹110)";
      }
    }

    if (inputLower.includes('kerala') || inputLower.includes('karnataka') || inputLower.includes('andhra') || inputLower.includes('ap') || inputLower.includes('kl') || inputLower.includes('ka')) {
      if (inputLower.includes('shipping') || inputLower.includes('delivery') || inputLower.includes('charge')) {
        return "Shipping charges to Kerala, Karnataka, and Andhra Pradesh are ₹150. FREE shipping on orders above ₹1000! (Minimum order value is ₹400)";
      }
    }

    if (inputLower.includes('telangana') || inputLower.includes('ts') || inputLower.includes('delhi') || inputLower.includes('maharashtra') || inputLower.includes('mumbai') || inputLower.includes('north')) {
      if (inputLower.includes('shipping') || inputLower.includes('delivery') || inputLower.includes('charge')) {
        return "Shipping charges to Telangana, Maharashtra, Delhi and most other states range from ₹200 to ₹250. FREE shipping is available on orders above ₹1000! (Minimum order value is ₹500)";
      }
    }

    if (inputLower.includes('shipping') || inputLower.includes('delivery') || inputLower.includes('charge')) {
      return "We ship all over India! Shipping within TN is ₹50. Neighboring states like Kerala/Karnataka/AP are ₹150. Other states are ₹200-₹250. Free shipping is available for orders above ₹750 (TN) or ₹1000 (Others).";
    }

 // Find matching predefined response using whole-word matching (no substring collisions)
    const match = PREDEFINED_RESPONSES.find(item =>
      hasWordOrPhrase(inputLower, item.keywords)
    );
    if (match) {
      return { text: match.response, showHumanSupport: false };
    }
    return {
      text: "I'm not sure about that. Please contact our team on WhatsApp for the exact delivery time.",
      showHumanSupport: true
    };
  };

  const processMessage = async (text) => {
    if (!text.trim()) return;

    const trimmed = text.trim();
    const newUserMessage = { id: Date.now(), text: trimmed, isUser: true };
    setMessages(prev => [...prev, newUserMessage]);
    setInputValue('');
    setIsTyping(true);

    const inputLower = trimmed.toLowerCase();
    const pinMatch = trimmed.match(/\b(\d{6})\b/);
    const intent = detectChatIntent(trimmed);

    // ─── 1. PINCODE DETECTION (e.g. "delivery to 638459", "is COD available for 638459") ───
    if (pinMatch) {
      const pin = pinMatch[1];
      if (!isValidIndianPin(pin)) {
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          text: `PIN code ${pin} is not a valid 6-digit Indian PIN code. Please enter a valid 6-digit PIN code (starting with 1–9).`,
          isUser: false,
          showHumanSupport: true
        }]);
        setIsTyping(false);
        return;
      }

      const pinRes = await checkDeliveryPincode(pin);
      if (!pinRes.deliverable) {
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          text: "I'm not sure about that. Please contact our team on WhatsApp for the exact delivery time.",
          isUser: false,
          showHumanSupport: true
        }]);
        setIsTyping(false);
        return;
      }

      const policy = getZonePolicyByLocation(pinRes.state || '', pin);
      const liveRate = stateShippingRates?.find(
        (r) => pinRes.state && r.state_name?.trim().toLowerCase() === pinRes.state.toLowerCase()
      );
      const chargeText = liveRate
        ? `₹${parseFloat(liveRate.shipping_amount) || policy.shippingCharge}`
        : (typeof policy.shippingCharge === 'number' ? `₹${policy.shippingCharge}` : policy.shippingCharge);
      const freeAboveText = liveRate && parseFloat(liveRate.free_above) > 0
        ? `₹${parseFloat(liveRate.free_above)}`
        : `₹${policy.freeShippingAbove}`;

      const placeLabel = pinRes.location ? `${pinRes.location} (${pin})` : `PIN ${pin}`;
      const reply = [
        `Delivery details for ${placeLabel}:`,
        `• Shipping charge: ${chargeText} (Free shipping above ${freeAboveText})`,
        `• Estimated delivery time: ${policy.deliveryDays} after dispatch (dispatched within 1–2 business days)`,
        `• Cash on Delivery (COD): ${policy.codAvailable ? 'Available for eligible orders at checkout' : 'Currently unavailable'}`
      ].join('\n');

      setMessages(prev => [...prev, { id: Date.now() + 1, text: reply, isUser: false }]);
      setIsTyping(false);
      return;
    }

    // ─── 2. PREGNANCY / MEDICAL SAFETY GUARDRAIL (before product search!) ───
    if (intent === 'health_safety') {
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        text: "Our herbal products are made with traditional botanical ingredients and are not medical treatments. If you are pregnant, breastfeeding, have allergies, or take medications, please consult your doctor before use and check the full ingredient list on the product page.",
        isUser: false,
        showHumanSupport: true
      }]);
      setIsTyping(false);
      return;
    }

    // ─── 3. ORDER TRACKING INTENT ───
    if (intent === 'order_tracking') {
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        text: "You can track your order using the 'Track Order' option at the top of the page or inside your Profile → Orders. Need help with an order? Chat with our team on WhatsApp!",
        isUser: false,
        showHumanSupport: true
      }]);
      setIsTyping(false);
      return;
    }

    // ─── 4. CITY / STATE DELIVERY CHARGE OR TIME (e.g. "delivery charge for Mysore", "when will it reach", "how many days") ───
    const matchedCity = Object.keys(CITY_TO_STATE).find((c) => new RegExp(`\\b${c}\\b`, 'i').test(inputLower));
    if (intent === 'delivery_time' || intent === 'delivery_charge' || matchedCity) {
      if (matchedCity || hasWordOrPhrase(inputLower, ['tamil nadu', 'kerala', 'karnataka', 'andhra', 'telangana', 'delhi', 'mumbai'])) {
        const resolvedState = matchedCity ? CITY_TO_STATE[matchedCity] : inputLower;
        const policy = getZonePolicyByLocation(resolvedState, '');
        const label = matchedCity ? `${matchedCity.charAt(0).toUpperCase() + matchedCity.slice(1)} (${policy.zoneName})` : policy.zoneName;
        const chargeStr = typeof policy.shippingCharge === 'number' ? `₹${policy.shippingCharge}` : policy.shippingCharge;
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          text: `For ${label}:\n• Shipping charge: ${chargeStr} (Free shipping above ₹${policy.freeShippingAbove})\n• Estimated delivery time: ${policy.deliveryDays} after dispatch\n• Cash on Delivery (COD): Available for eligible orders at checkout.\n\nShare your 6-digit pincode for an exact check!`,
          isUser: false
        }]);
        setIsTyping(false);
        return;
      }

      if (intent === 'delivery_time') {
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          text: "Estimated delivery times after dispatch (1–2 business days):\n• Tamil Nadu & Puducherry: 2–3 business days\n• Kerala, Karnataka, AP & Telangana: 3–4 business days\n• Rest of India: 5–7 business days\n\nPlease share your 6-digit pincode for exact delivery details for your location!",
          isUser: false
        }]);
        setIsTyping(false);
        return;
      }

      // Generic delivery charge question without city/pincode
      const res = generateResponse(trimmed);
      setMessages(prev => [...prev, { id: Date.now() + 1, text: res.text, isUser: false, showHumanSupport: res.showHumanSupport }]);
      setIsTyping(false);
      return;
    }

    // ─── 5. COD AVAILABILITY (without pincode) ───
    if (intent === 'cod_availability') {
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        text: "Cash on Delivery (COD) is available for most serviceable Indian pin codes on eligible orders at checkout. Share your 6-digit pincode to check your area!",
        isUser: false
      }]);
      setIsTyping(false);
      return;
    }

    // ─── 6. PAYMENT METHODS ───
    if (intent === 'payment_methods') {
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        text: "We accept all major Credit/Debit cards, UPI (GPay, PhonePe), Net Banking, and Cash on Delivery (COD) for eligible orders and serviceable pin codes.",
        isUser: false
      }]);
      setIsTyping(false);
      return;
    }

    // ─── 7. EXISTING PRODUCT / CATEGORY / WISHLIST SEARCH ───
    const isAskingPrice = inputLower.includes('price') || inputLower.includes('cost') || inputLower.includes('how much') || inputLower.includes('rate') || inputLower.includes('mrp');
    const ignoreWords = ['show', 'want', 'need', 'navigate', 'take', 'find', 'search', 'price', 'cost', 'what', 'charge', 'how', 'much', 'is', 'the', 'of', 'for', 'tell', 'me', 'details', 'about'];
    const searchTerms = inputLower.split(' ').filter(w => w.length > 2 && !ignoreWords.includes(w));

    const isMostLovedRequest = inputLower.includes('most love') || inputLower.includes('best seller') || inputLower.includes('top pick') || inputLower.includes('love pic');
    let isCategoryRequest = inputLower.includes('section') || inputLower.includes('category') || inputLower.includes('all') || inputLower.includes('products') || inputLower.includes('list') || inputLower.includes('variety') || inputLower.includes('varieties') || inputLower.includes('types');

    const allCategoryWords = new Set(['skin', 'hair', 'face', 'health', 'body', 'combo', 'powder', 'shampoo', 'soap', 'oil', 'jar', 'rice', 'food']);
    if (products && products.length > 0) {
      products.forEach(p => {
        if (p.category_name) {
          p.category_name.toLowerCase().split(' ').forEach(w => {
            const clean = w.replace(/[^a-z]/g, '');
            if (clean.length > 2) allCategoryWords.add(clean);
          });
        }
      });
    }

    if (!isCategoryRequest && searchTerms.length === 1) {
      const term = searchTerms[0].replace(/s$/, '');
      if (allCategoryWords.has(term) || allCategoryWords.has(searchTerms[0])) {
        isCategoryRequest = true;
      }
    }

    const isWishlistRequest = inputLower.includes('wishlist') || inputLower.includes('liked product') || inputLower.includes('favorite') || inputLower.includes('my likes') || inputLower.includes('saved');

    let matchedCategory = null;
    let matchedProductsList = [];

    if (isWishlistRequest) {
      matchedProductsList = wishlist;
      matchedCategory = "Your Wishlist";
      if (wishlist.length === 0) {
        setTimeout(() => {
          setMessages(prev => [...prev, { id: Date.now() + 1, text: "Your wishlist is currently empty. Start liking products to see them here!", isUser: false }]);
          setIsTyping(false);
        }, 600);
        return;
      }
    } else if (isMostLovedRequest) {
      try {
        const res = await fetch(`${API_BASE_URL}/most-loved/`, {
          headers: { 'ngrok-skip-browser-warning': 'true' }
        });
        const data = await res.json();
        if (Array.isArray(data)) {
          const mostLovedIds = data.map(p => p.id);
          matchedProductsList = mostLovedIds.map(id => products.find(prod => prod.id === id)).filter(Boolean);
          matchedCategory = "Most Loved Picks";
        }
      } catch (e) {
        console.error("Error fetching most loved:", e);
      }
    } else if (isCategoryRequest) {
      const arrCats = Array.from(allCategoryWords);
      arrCats.sort((a, b) => b.length - a.length);
      matchedCategory = arrCats.find(cat => inputLower.includes(cat));

      if (matchedCategory) {
        matchedProductsList = products.filter(p => {
          const catName = p.category_name ? p.category_name.toLowerCase() : '';
          const pName = p.name.toLowerCase();
          return catName.includes(matchedCategory) || pName.includes(matchedCategory);
        });
      }
    }

    let matchedProduct = null;
    if (searchTerms.length > 0 && matchedProductsList.length === 0) {
      let bestMatch = null;
      let maxScore = 0;

      products.forEach(p => {
        const pName = p.name.toLowerCase();
        const pTamil = p.tamil_name ? p.tamil_name.toLowerCase() : '';
        let score = 0;

        searchTerms.forEach(term => {
          if (pName.includes(term) || pTamil.includes(term)) {
            score++;
          }
        });

        if (score > maxScore) {
          maxScore = score;
          bestMatch = p;
        }
      });

      matchedProduct = maxScore > 0 ? bestMatch : null;
    }

    setTimeout(() => {
      if (matchedProductsList.length > 0) {
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          text: `Here are the products I found in the ${matchedCategory} section:`,
          isUser: false,
          productsList: matchedProductsList
        }]);
        setIsTyping(false);
      } else if (matchedProduct) {
        const responseText = isAskingPrice
          ? `The price of ${formatProductDisplayName(matchedProduct.name)} is ${formatCurrency(matchedProduct.price)}.`
          : `I found ${formatProductDisplayName(matchedProduct.name)} for you!`;

        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          text: responseText,
          isUser: false,
          product: matchedProduct
        }]);
        setIsTyping(false);
      } else {
        const res = generateResponse(trimmed);
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          text: res.text,
          isUser: false,
          showHumanSupport: res.showHumanSupport
        }]);
        setIsTyping(false);
      }
    }, 600);
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    processMessage(inputValue);
  };

  const handleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert("Your browser doesn't support speech recognition.");
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      processMessage(transcript);
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  return (
    <div className="chatbot-wrapper">
      {/* Chat Window */}
      <div
        className={`chatbot-window ${isOpen ? 'open' : ''} ${hideTriggerButton ? 'embedded-window' : ''}`}
        role="dialog"
        aria-label="Dharani Assistant Chat"
        aria-hidden={!isOpen}
      >
        {/* Soft, dim, low-opacity watermark background */}
        <div className="chatbot-watermark-bg" aria-hidden="true">
          <img src={dharaniLeafLogo} alt="" className="chatbot-watermark-img" />
        </div>
        <div className="chatbot-header">
          <div className="chatbot-header-info">
            <div className="chatbot-avatar">
              <Sparkles size={20} />
            </div>
            <div>
              <h4>Dharani Assistant</h4>
              <span className="chatbot-status">Online</span>
            </div>
          </div>
          <button type="button" className="chatbot-close-btn" onClick={() => setIsOpen(false)} aria-label="Close assistant">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="chatbot-messages">
          {messages.map((msg) => (
            <div key={msg.id} className={`chat-bubble-wrapper ${msg.isUser ? 'user' : 'bot'}`}>
              <div className={`chat-bubble-content ${msg.productsList && msg.productsList.length > 0 ? 'has-carousel' : ''}`}>
                <div className="chat-bubble">
                  {msg.text}
                </div>
                {!msg.isUser && msg.showHumanSupport && (
                  <a
                    href={COMPANY_FACTS.contact.whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="chat-whatsapp-btn"
                  >
                    Chat with our team on WhatsApp
                  </a>
                )}
                {msg.product && (
                  <>
                    <div className="chat-product-card">
                      <div className="chat-product-img-wrapper">
                        <img src={msg.product.image} alt={msg.product.name} />
                      </div>
                      <div className="chat-product-info">
                        <h5>{formatProductDisplayName(msg.product.name)}</h5>
                        <span className="chat-product-price">{formatCurrency(msg.product.price)}</span>
                      </div>
                      <div className="chat-product-actions">
                        <button
                          type="button"
                          className="chat-btn-know-more"
                          onClick={() => handleViewProduct(msg.product.id)}
                        >
                          <Info size={14} aria-hidden="true" /> Know more
                        </button>
                        <button type="button" className="chat-btn-add" onClick={() => addToCart(msg.product)}>
                          <ShoppingCart size={14} aria-hidden="true" /> ADD
                        </button>
                      </div>
                    </div>
                    {msg.product.description && (
                      <div className="chat-bubble product-desc-bubble">
                        {msg.product.description}
                      </div>
                    )}
                  </>
                )}
                {msg.productsList && msg.productsList.length > 0 && (
                  <div className="chat-products-carousel">
                    {msg.productsList.map(p => (
                      <div key={p.id} className="chat-product-card">
                        <div className="chat-product-img-wrapper">
                          <img src={p.image} alt={p.name} />
                        </div>
                        <div className="chat-product-info">
                          <h5>{formatProductDisplayName(p.name)}</h5>
                          <span className="chat-product-price">{formatCurrency(p.price)}</span>
                        </div>
                        <div className="chat-product-actions">
                          <button
                            type="button"
                            className="chat-btn-know-more"
                            onClick={() => handleViewProduct(p.id)}
                            aria-label={`View details for ${formatProductDisplayName(p.name)}`}
                            title="View product details"
                          >
                            <Info size={14} aria-hidden="true" />
                          </button>
                          <button type="button" className="chat-btn-add" onClick={() => addToCart(p)}>
                            <ShoppingCart size={14} aria-hidden="true" /> ADD
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="chat-bubble-wrapper bot">
              <div className="chat-bubble typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form className="chatbot-input-area" onSubmit={handleSendMessage}>
          <button
            type="button"
            className={`voice-btn ${isListening ? 'listening' : ''}`}
            onClick={handleVoiceInput}
            title="Search by Voice"
            aria-label={isListening ? "Stop voice listening" : "Search assistant by voice"}
          >
            {isListening ? <MicOff size={18} color="#ef4444" aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
          </button>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={isListening ? "Listening..." : "Type your message..."}
            disabled={isListening}
          />
          <button type="submit" disabled={!inputValue.trim() || isTyping || isListening} aria-label="Send message">
            <Send size={18} aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* Floating Toggle Button (rendered when not embedded in unified launcher) */}
      {!hideTriggerButton && (
        <button
          className={`float-btn float-chatbot ${isOpen ? 'active' : ''}`}
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Toggle Chatbot"
        >
          {isOpen ? <X size={28} /> : <Sparkles size={28} />}
        </button>
      )}
    </div>
  );
}
