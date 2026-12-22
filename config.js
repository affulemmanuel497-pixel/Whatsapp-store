const STORE_CONFIG = {
  storeName: "STAR KICKS & TECH",
  welcomeText: "Tap items to build your WhatsApp order.",
  whatsappNumber: "233500000000", // Client WhatsApp number (no +)
  currency: "GH₵",
  location: "Accra, Kumasi & Nationwide",
  deliveryInfo: "Same-day dispatch in Accra/Kumasi. 24-48hrs nationwide via VIP/STC.",
  returnPolicy: "7-day exchange for size issues or factory defects.",
  // Optional: Paste free JSONBin.io Bin ID & X-Master-Key for live cloud sync across phones
  cloudSync: {
    binId: "",
    apiKey: ""
  },
  banners: [
    {
      tag: "WEEKEND PROMO",
      title: "Tech & Lifestyle Essentials",
      subtitle: "Up to 20% off jerseys, sneakers & audio gear.",
      cta: "Shop Deals",
      filter: "All"
    },
    {
      tag: "NEW ARRIVALS",
      title: "2026/27 Season Kits",
      subtitle: "Player & fan versions now in stock.",
      cta: "View Jerseys",
      filter: "Jerseys"
    },
    {
      tag: "BUNDLE & SAVE",
      title: "Matchday Combos",
      subtitle: "Order a full set and save up to GH₵50.",
      cta: "See Combos",
      filter: "Combos"
    }
  ],
  categories: [
    { name: "All", icon: "⊞" },
    { name: "Jerseys", icon: "👕" },
    { name: "Sneakers", icon: "👟" },
    { name: "Tech", icon: "🎧" },
    { name: "Combos", icon: "🎁" }
  ],
  deliveryZones: [
    { id: "pickup", name: "Shop Pickup (Free)", fee: 0 },
    { id: "campus", name: "Campus / Local Rider", fee: 15 },
    { id: "city", name: "Accra / Kumasi Dispatch", fee: 35 },
    { id: "waybill", name: "Nationwide Bus Waybill", fee: 50 }
  ],
  products: [
    {
      id: 1,
      name: "2026/27 Home Player Jersey",
      category: "Jerseys",
      price: 180,
      oldPrice: 220,
      discount: "18% OFF",
      rating: "4.9",
      emoji: "👕",
      image: "",
      desc: "Breathable sweat-wicking fabric, stitched crest. Sizes S - XXL."
    },
    {
      id: 2,
      name: "Wireless ANC Headphones",
      category: "Tech",
      price: 350,
      oldPrice: 420,
      discount: "17% OFF",
      rating: "4.8",
      emoji: "🎧",
      image: "",
      desc: "Deep bass, 40-hour battery life, fast Type-C charging."
    },
    {
      id: 3,
      name: "Air Max Street Runners",
      category: "Sneakers",
      price: 380,
      oldPrice: null,
      discount: "",
      rating: "4.9",
      emoji: "👟",
      image: "",
      desc: "Cushioned sole for daily comfort. Sizes 40 to 45."
    },
    {
      id: 4,
      name: "Classic White Court Low",
      category: "Sneakers",
      price: 320,
      oldPrice: 360,
      discount: "11% OFF",
      rating: "4.7",
      emoji: "👟",
      image: "",
      desc: "Clean minimalist finish that matches any outfit."
    },
    {
      id: 5,
      name: "Smart Fitness Watch Pro",
      category: "Tech",
      price: 290,
      oldPrice: 350,
      discount: "17% OFF",
      rating: "4.8",
      emoji: "⌚",
      image: "",
      desc: "AMOLED display, WhatsApp alerts, heart rate & step tracker."
    },
    {
      id: 6,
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
    { name: "Kwame A.", text: "Ordered my jersey and got it in Accra the same afternoon. Very clean!" },
    { name: "Ama S.", text: "The WhatsApp receipt made checking out super easy. Love the sneakers." }
  ]
};
