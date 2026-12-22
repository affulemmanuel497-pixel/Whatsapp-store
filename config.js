const STORE_CONFIG = {
  storeName: "STAR KICKS & TECH",
  welcomeText: "Tap items to build your WhatsApp order",
  whatsappNumber: "233500000000",
  currency: "GH₵",
  location: "Accra, Kumasi & Nationwide",
  deliveryInfo: "Same-day dispatch in Accra/Kumasi • 24-48hrs nationwide",
  returnPolicy: "7-day exchange for size issues or defects",

  cloudSync: {
    binId: "6b2acfae20bef432c73fcb69",
    apiKey: "$2a$10$f3ArNrFPm1HPzXGoipWmS.PKcm3ODTGtMMVHsHENyIvMLu6uxW/em"
  },

  banners: [
    {
      tag: "WEEKEND PROMO",
      title: "Tech & Lifestyle Essentials",
      subtitle: "Up to 20% off jerseys, sneakers & gadgets",
      cta: "Shop Deals",
      filter: "All"
    },
    {
      tag: "NEW ARRIVALS",
      title: "2026/27 Season Kits",
      subtitle: "Player & fan versions now in stock",
      cta: "View Jerseys",
      filter: "Jerseys"
    },
    {
      tag: "BUNDLE & SAVE",
      title: "Matchday Combos",
      subtitle: "Order a full set and save up to GH₵50",
      cta: "See Combos",
      filter: "Combos"
    }
  ],

  categories: [
    { name: "All", icon: "⊞" },
    { name: "Jerseys", icon: "👕" },
    { name: "Sneakers", icon: "👟" },
    { name: "Tech", icon: "🎧" },
    { name: "Combos", icon: "🔥" }
  ],

  defaultDeliveryZones: [
    { name: "Accra Central / Mall", fee: 25 },
    { name: "Kumasi Metro", fee: 30 },
    { name: "Winneba / Cape Coast", fee: 35 },
    { name: "Other Regions (VIP / FedEx)", fee: 45 }
  ],

  defaultProducts: [
    {
      id: 1,
      name: "26/27 Home Jersey (Player Version)",
      category: "Jerseys",
      price: 180,
      oldPrice: 220,
      discount: "SAVE GH₵40",
      rating: "4.9",
      emoji: "👕",
      image: "",
      desc: "Breathable fabric, authentic crest. Sizes S, M, L, XL available."
    },
    {
      id: 2,
      name: "Pro Runner Sneakers",
      category: "Sneakers",
      price: 320,
      oldPrice: 380,
      discount: "HOT DEAL",
      rating: "4.8",
      emoji: "👟",
      image: "",
      desc: "Lightweight cushioned sole for daily wear. Sizes 40–45."
    },
    {
      id: 3,
      name: "Smart Watch Ultra Series",
      category: "Tech",
      price: 290,
      oldPrice: 350,
      discount: "17% OFF",
      rating: "4.9",
      emoji: "⌚",
      image: "",
      desc: "AMOLED display, WhatsApp alerts, 5-day battery life."
    },
    {
      id: 4,
      name: "Jersey + Shorts Full Set",
      category: "Combos",
      price: 250,
      oldPrice: 300,
      discount: "SAVE GH₵50",
      rating: "5.0",
      emoji: "🔥",
      image: "",
      desc: "Complete jersey and matching shorts bundle."
    }
  ],

  reviews: [
    { name: "Kwame A.", text: "Ordered my jersey and got it the same day in Accra. Clean quality!" },
    { name: "Ama S.", text: "The WhatsApp receipt checkout is super fast and easy." }
  ]
};
