/**
 * Single source of truth for business details (NAP). Every page, the JSON-LD
 * schema, llms.txt and the footer read from here, so name / address / phone
 * stay identical everywhere — a key local-SEO and GEO trust signal.
 */
module.exports = {
  baseUrl: (process.env.BASE_URL || 'https://rpspestcontrol.com').replace(/\/$/, ''),
  name: 'RPS Pest Control',
  legalName: 'RPS Pest Control',
  shortName: 'RPS',
  tagline: 'Trusted Pest Control Services in Mumbai, Navi Mumbai & Thane',
  description:
    'RPS Pest Control provides cockroach, termite, rodent, bed bug, mosquito and general pest control for homes and businesses across Mumbai, Navi Mumbai and Thane since 2009.',
  foundingDate: '2009',
  phone: '+91-9920059059',
  phoneE164: '+919920059059',
  whatsapp: '919920059059',
  email: 'info@rpspestcontrol.com',
  locale: 'en_IN',
  lang: 'en-IN',
  themeColor: '#8B1538',
  logo: '/assets/images/rps-logo-header.png',
  defaultImage: '/assets/images/banner-home-page.png',
  address: {
    // TODO: replace with the registered office address if you want it shown publicly.
    streetAddress: '',
    addressLocality: 'Mumbai',
    addressRegion: 'Maharashtra',
    postalCode: '400001',
    addressCountry: 'IN',
  },
  geo: { latitude: 19.076, longitude: 72.8777 },
  hours: {
    text: 'Mon – Sat: 8:00 AM – 8:00 PM · 24/7 emergency service',
    spec: [
      { days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '08:00', closes: '20:00' },
    ],
  },
  priceRange: '₹₹',
  paymentAccepted: 'Cash, UPI, Bank Transfer',
  languages: ['English', 'Hindi', 'Marathi'],
  areaServed: ['Mumbai', 'Navi Mumbai', 'Thane', 'Mira-Bhayandar', 'Vasai-Virar', 'Kalyan-Dombivli', 'Palghar'],
  sameAs: [
    'https://facebook.com/rpspestcontrol',
    'https://instagram.com/rpspestcontrol',
    'https://list.tintorch.com/pest-control/rps-pest-control',
  ],
};
