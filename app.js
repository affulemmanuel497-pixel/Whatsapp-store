import { initializeApp } from "https://gstatic.com";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut
} from "https://gstatic.com";
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot
} from "https://gstatic.com";

const app = initializeApp(STORE_CONFIG.firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storeRef = doc(db, "stores", STORE_CONFIG.storeId || "main-store");

let storeData = {
  settings: {
    storeName: STORE_CONFIG.storeName,
    whatsappNumber: STORE_CONFIG.whatsappNumber,
    location: STORE_CONFIG.location,
    deliveryInfo: STORE_CONFIG.deliveryInfo,
    returnPolicy: STORE_CONFIG.returnPolicy
  },
  products: [],
  orders: [],
  zones: STORE_CONFIG.defaultDeliveryZones || [],
  reviews: STORE_CONFIG.reviews || [],
  adminProfile: null,
  securityLogs: []
};

let cart = JSON.parse(localStorage.getItem("ws_cart") || "[]");
let savedIds = JSON.parse(localStorage.getItem("ws_saved") || "[]");
let activeCategory = "All";
let fulfillmentMode = "Delivery";
let currentDetailProd = null;
let selectedDetailOpt = "";
let detailQty = 1;
const isAdminMode = new URLSearchParams(window.location.search).get("admin") === "true";

function initTheme() {
  const saved = localStorage.getItem("ws_theme") || "light";
  document.documentElement.setAttribute("data-theme", saved);
}

window.toggleTheme = () => {
  const cur = document.documentElement.getAttribute("data-theme");
  const next = cur === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("ws_theme", next);
};

function showToast(msg) {
  const el = document.getElementById("toastBox");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

function money(val) {
  return (STORE_CONFIG.currency || "GH₵") + " " + Number(val || 0).toFixed(2);
}

async function syncStoreDoc(patch) {
  storeData = { ...storeData, ...patch };
  await setDoc(storeRef, storeData, { merge: true });
}

initTheme();

if (isAdminMode) {
  document.getElementById("adminApp").classList.add("active");
} else {
  document.getElementById("customerApp").classList.add("active");
}

onSnapshot(storeRef, async (snap) => {
  if (snap.exists()) {
    storeData = { ...storeData, ...snap.data() };
  } else {
    await setDoc(storeRef, storeData);
  }
  if (isAdminMode) {
    refreshAdminAuthView();
    renderAdminAll();
  } else {
    renderStorefront();
  }
});
// ==================== PART 2: STOREFRONT & PRODUCT DETAILS ====================
function renderStorefront() {
  const s = storeData.settings;
  document.getElementById("storeTitle").textContent = s.storeName;
  document.getElementById("storeLogo").textContent = (s.storeName || "S")[0].toUpperCase();
  document.getElementById("infoLocation").textContent = s.location || "-";
  document.getElementById("infoDelivery").textContent = s.deliveryInfo || "-";
  document.getElementById("infoReturn").textContent = s.returnPolicy || "-";
  document.getElementById("recStoreName").textContent = s.storeName;

  const b = (STORE_CONFIG.banners || [])[0];
  if (b) {
    document.getElementById("bannerTag").textContent = b.tag;
    document.getElementById("bannerTitle").textContent = b.title;
    document.getElementById("bannerSub").textContent = b.subtitle;
    document.getElementById("bannerCta").textContent = b.cta;
  }

  const cats = STORE_CONFIG.categories || [{ name: "All", icon: "⊞" }];
  document.getElementById("categoryPills").innerHTML = cats
    .map(function (c) {
      const cls = activeCategory === c.name ? "cat-pill active" : "cat-pill";
      return `<button class="${cls}" onclick="selectCategory('${c.name}')">${c.icon} ${c.name}</button>`;
    })
    .join("");

  const featured = storeData.products.filter((p) => p.featured).slice(0, 4);
  document.getElementById("featuredGrid").innerHTML = featured.length
    ? featured.map(productCardHTML).join("")
    : `<p class="muted">No featured items yet.</p>`;

  renderCatalog();
  renderSaved();
  renderStoreReviews();
  updateCartBadges();
}

window.selectCategory = (cat) => {
  activeCategory = cat;
  renderStorefront();
};

window.filterByBanner = () => {
  const b = (STORE_CONFIG.banners || [])[0];
  activeCategory = b && b.filter ? b.filter : "All";
  renderStorefront();
};

window.renderCatalog = () => {
  const q = (document.getElementById("searchInput").value || "").toLowerCase();
  const sort = document.getElementById("sortSelect").value;
  let list = storeData.products.filter((p) => {
    const matchCat = activeCategory === "All" || p.category === activeCategory;
    const matchQ = p.name.toLowerCase().includes(q) || (p.desc || "").toLowerCase().includes(q);
    return matchCat && matchQ;
  });
  if (sort === "low") list.sort((a, b) => a.price - b.price);
  if (sort === "high") list.sort((a, b) => b.price - a.price);

  document.getElementById("catalogGrid").innerHTML = list.length
    ? list.map(productCardHTML).join("")
    : `<p class="muted">No matching products found.</p>`;
};

function productCardHTML(p) {
  const out = p.status === "Out of Stock" || Number(p.stock) <= 0;
  const disc =
    p.oldPrice && Number(p.oldPrice) > Number(p.price)
      ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100)
      : 0;
  const imgUrl = p.image || "https://placehold.co";
  return `
    <article class="prod-card">
      <div class="prod-img-wrap" onclick="openProductDetail('${p.id}')">
        <img src="${imgUrl}" alt="${p.name}" />
        ${disc > 0 ? `<span class="discount-tag">-${disc}%</span>` : ""}
      </div>
      <div class="prod-body">
        <div class="prod-title">${p.name}</div>
        <div class="price-row">
          <span class="price-now">${money(p.price)}</span>
          ${p.oldPrice ? `<span class="price-old">${money(p.oldPrice)}</span>` : ""}
        </div>
        <span class="stock-txt">${out ? "Out of Stock" : p.stock + " in stock"}</span>
        <div class="card-btns">
          <button class="btn-secondary btn-xs" onclick="openProductDetail('${p.id}')">Details</button>
          <button class="btn-primary btn-xs" ${out ? "disabled" : ""} onclick="quickAddCart('${p.id}')">${out ? "Sold Out" : "+ Cart"}</button>
        </div>
      </div>
    </article>`;
}

window.openFullScreen = (id) => {
  document.getElementById(id).classList.add("active");
  if (id === "cartScreen") renderCartScreen();
};

window.closeFullScreen = (id) => {
  document.getElementById(id).classList.remove("active");
};

window.switchCustTab = (tabId, btn) => {
  document.querySelectorAll(".cust-tab").forEach((t) => t.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
  document.getElementById(tabId).classList.add("active");
  if (btn) btn.classList.add("active");
};

window.openProductDetail = (id) => {
  const p = storeData.products.find((x) => x.id === id);
  if (!p) return;
  currentDetailProd = p;
  detailQty = 1;
  const opts = (p.options || "").split(",").map((s) => s.trim()).filter(Boolean);
  selectedDetailOpt = opts[0] || "";

  document.getElementById("detailImg").src = p.image || "https://placehold.co";
  document.getElementById("detailName").textContent = p.name;
  document.getElementById("detailPrice").textContent = money(p.price);
  document.getElementById("detailOldPrice").textContent = p.oldPrice ? money(p.oldPrice) : "";
  document.getElementById("detailDesc").textContent = p.desc || "Quality item from our store.";
  document.getElementById("detailQty").textContent = "1";
  document.getElementById("detailStockBadge").textContent =
    p.stock > 0 ? "In Stock (" + p.stock + " left)" : "Out of Stock";

  const optWrap = document.getElementById("detailOptionWrap");
  if (opts.length) {
    optWrap.style.display = "block";
    document.getElementById("detailOptions").innerHTML = opts
      .map(function (o) {
        const cls = selectedDetailOpt === o ? "opt-chip active" : "opt-chip";
        return `<button type="button" class="${cls}" onclick="selectDetailOption('${o}')">${o}</button>`;
      })
      .join("");
  } else {
    optWrap.style.display = "none";
  }

  document.getElementById("detailSaveBtn").textContent = savedIds.includes(p.id) ? "♥" : "♡";
  renderProductReviews(p.id);
  openFullScreen("productScreen");
};

window.selectDetailOption = (opt) => {
  selectedDetailOpt = opt;
  document.querySelectorAll(".opt-chip").forEach((b) => {
    b.classList.toggle("active", b.textContent === opt);
  });
};

window.changeDetailQty = (delta) => {
  if (!currentDetailProd) return;
  detailQty = Math.max(1, Math.min(currentDetailProd.stock || 99, detailQty + delta));
  document.getElementById("detailQty").textContent = detailQty;
};
// ==================== PART 3: CART, RECEIPT & ORDER SUBMISSION ====================
function saveCartLocal() {
  localStorage.setItem("ws_cart", JSON.stringify(cart));
  updateCartBadges();
}

function updateCartBadges() {
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  document.getElementById("headerCartBadge").textContent = count;
  document.getElementById("navCartCount").textContent = count;
}

window.quickAddCart = (id) => {
  const p = storeData.products.find((x) => x.id === id);
  if (!p || Number(p.stock) <= 0) return;
  const opts = (p.options || "").split(",").map((s) => s.trim()).filter(Boolean);
  pushCartItem(p, 1, opts[0] || "");
  showToast(p.name + " added to cart");
};

window.addDetailToCart = (buyNow) => {
  if (!currentDetailProd || Number(currentDetailProd.stock) <= 0) return;
  pushCartItem(currentDetailProd, detailQty, selectedDetailOpt);
  if (buyNow) {
    closeFullScreen("productScreen");
    openFullScreen("cartScreen");
  } else {
    showToast("Added to cart!");
  }
};

function pushCartItem(prod, qty, opt) {
  const key = prod.id + "_" + opt;
  const existing = cart.find((c) => c.key === key);
  if (existing) {
    existing.qty = Math.min(Number(prod.stock) || 99, existing.qty + qty);
  } else {
    cart.push({
      key,
      id: prod.id,
      name: prod.name,
      price: Number(prod.price),
      qty,
      option: opt
    });
  }
  saveCartLocal();
}

window.clearCart = () => {
  cart = [];
  saveCartLocal();
  renderCartScreen();
};

window.setFulfillment = (mode) => {
  fulfillmentMode = mode;
  document.getElementById("modeDelivery").classList.toggle("active", mode === "Delivery");
  document.getElementById("modePickup").classList.toggle("active", mode === "Pickup");
  document.getElementById("zoneSelectWrap").style.display = mode === "Delivery" ? "block" : "none";
  document.getElementById("addressInputWrap").style.display = mode === "Delivery" ? "block" : "none";
  updateCartTotals();
};

function renderCartScreen() {
  const listEl = document.getElementById("cartItemsList");
  const formWrap = document.getElementById("checkoutFormWrap");

  if (!cart.length) {
    listEl.innerHTML = `<div class="info-card"><p class="muted">Your cart is empty. Tap items on the homepage to start an order.</p></div>`;
    formWrap.style.display = "none";
    return;
  }

  formWrap.style.display = "block";
  listEl.innerHTML = cart
    .map(function (item, idx) {
      const optHtml = item.option ? `<div class="muted">Option: ${item.option}</div>` : "";
      return `
      <div class="cart-item">
        <div>
          <strong>${item.name}</strong>
          ${optHtml}
          <div class="price-now">${money(item.price * item.qty)}</div>
        </div>
        <div class="qty-box">
          <button onclick="updateCartQty(${idx}, -1)">−</button>
          <span>${item.qty}</span>
          <button onclick="updateCartQty(${idx}, 1)">+</button>
        </div>
      </div>`;
    })
    .join("");

  const zoneSel = document.getElementById("deliveryZoneSelect");
  zoneSel.innerHTML = (storeData.zones || [])
    .map((z, i) => `<option value="${i}">${z.name} (${money(z.fee)})</option>`)
    .join("");

  updateCartTotals();
}

window.updateCartQty = (idx, delta) => {
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) cart.splice(idx, 1);
  saveCartLocal();
  renderCartScreen();
};

window.updateCartTotals = () => {
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const zIdx = Number(document.getElementById("deliveryZoneSelect").value || 0);
  const zone = (storeData.zones || [])[zIdx];
  const delFee = fulfillmentMode === "Delivery" && zone ? Number(zone.fee) : 0;
  const total = subtotal + delFee;

  document.getElementById("recDate").textContent = new Date().toLocaleString();
  document.getElementById("recItems").innerHTML = cart
    .map(function (i) {
      const label = i.qty + "x " + i.name + (i.option ? " (" + i.option + ")" : "");
      return `<div class="receipt-row"><span>${label}</span><span>${money(i.price * i.qty)}</span></div>`;
    })
    .join("");
  document.getElementById("recSubtotal").textContent = money(subtotal);
  document.getElementById("recDelivery").textContent = money(delFee);
  document.getElementById("recTotal").textContent = money(total);
};

window.printPaperReceipt = () => {
  window.print();
};

window.submitAndSendWhatsApp = async () => {
  const name = document.getElementById("custName").value.trim();
  const phone = document.getElementById("custPhone").value.trim();
  const address = document.getElementById("custAddress").value.trim();

  if (!name || !phone) {
    showToast("Enter your name and phone number");
    return;
  }
  if (fulfillmentMode === "Delivery" && !address) {
    showToast("Enter your delivery address");
    return;
  }

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const zIdx = Number(document.getElementById("deliveryZoneSelect").value || 0);
  const zone = (storeData.zones || [])[zIdx];
  const delFee = fulfillmentMode === "Delivery" && zone ? Number(zone.fee) : 0;
  const total = subtotal + delFee;
  const orderId = "ORD-" + Math.floor(100000 + Math.random() * 900000);

  document.getElementById("recOrderId").textContent = "ORDER #" + orderId;

  const newOrder = {
    id: orderId,
    customerName: name,
    customerPhone: phone,
    fulfillment: fulfillmentMode,
    zone: fulfillmentMode === "Delivery" ? (zone ? zone.name : "Standard") : "Store Pickup",
    address: fulfillmentMode === "Delivery" ? address : "Store Pickup",
    items: [...cart],
    subtotal,
    deliveryFee: delFee,
    total,
    status: "New",
    paymentStatus: "Unpaid",
    stockDeducted: false,
    createdAt: new Date().toISOString()
  };

  await syncStoreDoc({ orders: [newOrder, ...(storeData.orders || [])] });

  const itemLines = cart
    .map((i) => "• " + i.qty + "x " + i.name + (i.option ? " (" + i.option + ")" : "") + " - " + money(i.price * i.qty))
    .join("\n");
  const msg =
    "*NEW ORDER: " + orderId + "*\n" +
    "*Store:* " + storeData.settings.storeName + "\n\n" +
    "*Customer:* " + name + "\n" +
    "*Phone:* " + phone + "\n" +
    "*Method:* " + newOrder.zone + "\n" +
    (fulfillmentMode === "Delivery" ? "*Address:* " + address + "\n" : "") +
    "\n*Items:*\n" + itemLines + "\n\n" +
    "*Subtotal:* " + money(subtotal) + "\n" +
    "*Delivery:* " + money(delFee) + "\n" +
    "*TOTAL DUE:* " + money(total);

  const waNum = (storeData.settings.whatsappNumber || "").replace(/\D/g, "");
  const waUrl = "https://wa.me" + waNum + "?text=" + encodeURIComponent(msg);
  window.open(waUrl, "_blank");
  showToast("Order saved & sent to WhatsApp!");
};

// ==================== PART 4: SAVED, REVIEWS, AI SUPPORT & ADMIN AUTH ====================
window.toggleDetailSave = () => {
  if (!currentDetailProd) return;
  const id = currentDetailProd.id;
  if (savedIds.includes(id)) {
    savedIds = savedIds.filter((x) => x !== id);
    document.getElementById("detailSaveBtn").textContent = "♡";
  } else {
    savedIds.push(id);
    document.getElementById("detailSaveBtn").textContent = "♥";
  }
  localStorage.setItem("ws_saved", JSON.stringify(savedIds));
  renderSaved();
};

function renderSaved() {
  const items = storeData.products.filter((p) => savedIds.includes(p.id));
  document.getElementById("savedCountLabel").textContent = items.length + " items";
  document.getElementById("savedGrid").innerHTML = items.length
    ? items.map(productCardHTML).join("")
    : `<p class="muted">No saved items yet.</p>`;
}

function renderStoreReviews() {
  const revs = storeData.reviews || [];
  document.getElementById("storeReviewsList").innerHTML = revs
    .slice(0, 5)
    .map(
      (r) => `
      <div class="info-card">
        <strong>${r.name}</strong> <span class="txt-amber">${"★".repeat(r.stars || 5)}</span>
        <p class="muted">${r.text}</p>
      </div>`
    )
    .join("");
}

function renderProductReviews(prodId) {
  const revs = (storeData.reviews || []).filter((r) => !r.productId || r.productId === prodId);
  document.getElementById("detailReviewCount").textContent = revs.length;
  document.getElementById("detailReviewsList").innerHTML = revs
    .map(
      (r) => `
      <div class="info-card">
        <strong>${r.name}</strong> <span class="txt-amber">${"★".repeat(r.stars || 5)}</span>
        <p class="muted">${r.text}</p>
      </div>`
    )
    .join("");
}

window.submitProductReview = async (e) => {
  e.preventDefault();
  const rev = {
    id: "REV-" + Date.now(),
    productId: currentDetailProd ? currentDetailProd.id : "",
    name: document.getElementById("revName").value.trim(),
    stars: Number(document.getElementById("revStars").value),
    text: document.getElementById("revText").value.trim()
  };
  await syncStoreDoc({ reviews: [rev, ...(storeData.reviews || [])] });
  e.target.reset();
  renderProductReviews(currentDetailProd ? currentDetailProd.id : "");
  showToast("Review posted!");
};

window.openWhatsAppSupport = () => {
  const waNum = (storeData.settings.whatsappNumber || "").replace(/\D/g, "");
  const text = "Hello " + storeData.settings.storeName + ", I need help with an order.";
  const waUrl = "https://wa.me" + waNum + "?text=" + encodeURIComponent(text);
  window.open(waUrl, "_blank");
};

window.askAiQuick = (q) => {
  document.getElementById("aiUserInput").value = q;
  sendAiMessage({ preventDefault: function () {} });
};

window.sendAiMessage = (e) => {
  e.preventDefault();
  const input = document.getElementById("aiUserInput");
  const q = input.value.trim();
  if (!q) return;
  input.value = "";

  const feed = document.getElementById("aiChatFeed");
  feed.innerHTML += `<div class="ai-msg user">${q}</div>`;

  const lower = q.toLowerCase();
  let reply =
    "Browse items on our homepage, add to cart, and checkout directly to WhatsApp! Or tap the WhatsApp tab above to chat with " +
    storeData.settings.storeName +
    ".";

  if (lower.includes("stock") || lower.includes("product") || lower.includes("available")) {
    const avail = storeData.products.filter((p) => Number(p.stock) > 0);
    if (avail.length) {
      const sample = avail
        .slice(0, 4)
        .map((p) => p.name + " (" + money(p.price) + ")")
        .join(", ");
      reply = "We currently have " + avail.length + " items in stock, including: " + sample + ".";
    } else {
      reply = "We are restocking soon! Tap WhatsApp above to ask about incoming items.";
    }
  } else if (lower.includes("delivery") || lower.includes("fee") || lower.includes("ship")) {
    const zones = (storeData.zones || []).map((z) => z.name + ": " + money(z.fee)).join(" | ");
    reply = "Delivery info: " + storeData.settings.deliveryInfo + ". Rates: " + (zones || "Free pickup available.");
  } else if (lower.includes("location") || lower.includes("where")) {
    reply = "We are located at: " + storeData.settings.location + ".";
  } else if (lower.includes("return") || lower.includes("policy")) {
    reply = "Return Policy: " + storeData.settings.returnPolicy + ".";
  }

  feed.innerHTML += `<div class="ai-msg bot">${reply}</div>`;
  feed.scrollTop = feed.scrollHeight;
};

// ==================== ADMIN AUTHENTICATION & SESSION ====================
let adminUnlocked = false;
let idleTimer = null;

function logSecurityEvent(action, detail) {
  const entry = {
    action,
    detail,
    time: new Date().toLocaleString()
  };
  const logs = [entry, ...(storeData.securityLogs || [])].slice(0, 20);
  syncStoreDoc({ securityLogs: logs });
}

function resetIdleTimer() {
  clearTimeout(idleTimer);
  if (!adminUnlocked) return;
  idleTimer = setTimeout(() => {
    lockAdminSession();
    showToast("Session locked due to inactivity");
  }, 15 * 60 * 1000);
}

["click", "keydown", "touchstart"].forEach((evt) => {
  window.addEventListener(evt, resetIdleTimer);
});

onAuthStateChanged(auth, (user) => {
  if (!isAdminMode) return;
  if (user && sessionStorage.getItem("ws_admin_unlocked") === "true") {
    adminUnlocked = true;
    resetIdleTimer();
  } else {
    adminUnlocked = false;
  }
  refreshAdminAuthView();
});

function refreshAdminAuthView() {
  const gate = document.getElementById("adminAuthGate");
  const work = document.getElementById("adminWorkspace");
  const signupForm = document.getElementById("adminSignupForm");
  const loginForm = document.getElementById("adminLoginForm");

  if (adminUnlocked && auth.currentUser) {
    gate.style.display = "none";
    work.classList.add("active");
    renderAdminAll();
    return;
  }

  work.classList.remove("active");
  gate.style.display = "grid";

  if (!storeData.adminProfile) {
    signupForm.classList.add("active");
    loginForm.classList.remove("active");
  } else {
    signupForm.classList.remove("active");
    loginForm.classList.add("active");
  }
}

window.handleAdminSignup = async (e) => {
  e.preventDefault();
  const storeName = document.getElementById("regStoreName").value.trim();
  const username = document.getElementById("regUsername").value.trim();
  const email = document.getElementById("regEmail").value.trim();
  const pass = document.getElementById("regPass").value;
  const confirm = document.getElementById("regPassConfirm").value;
  const pin = document.getElementById("regPin").value.trim();

  if (pass !== confirm) {
    showToast("Passwords do not match");
    return;
  }

  try {
    await createUserWithEmailAndPassword(auth, email, pass);
    const profile = {
      username,
      email,
      pin,
      lastLogin: new Date().toLocaleString()
    };
    const updatedSettings = { ...storeData.settings, storeName };
    await syncStoreDoc({
      settings: updatedSettings,
      adminProfile: profile,
      securityLogs: [{ action: "Signup", detail: "Owner account created", time: new Date().toLocaleString() }]
    });
    sessionStorage.setItem("ws_admin_unlocked", "true");
    adminUnlocked = true;
    refreshAdminAuthView();
    showToast("Owner account created!");
  } catch (err) {
    showToast(err.message);
  }
};

window.handleAdminLogin = async (e) => {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim();
  const pass = document.getElementById("loginPass").value;
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    const profile = { ...(storeData.adminProfile || {}), lastLogin: new Date().toLocaleString() };
    await syncStoreDoc({ adminProfile: profile });
    logSecurityEvent("Login", "Admin signed in with password");
    sessionStorage.setItem("ws_admin_unlocked", "true");
    adminUnlocked = true;
    refreshAdminAuthView();
    showToast("Welcome back!");
  } catch (err) {
    showToast("Login failed: " + err.message);
  }
};

window.unlockWithPin = () => {
  const pin = document.getElementById("quickPinInput").value.trim();
  if (!auth.currentUser) {
    showToast("Sign in with email & password first");
    return;
  }
  if (storeData.adminProfile && pin === storeData.adminProfile.pin) {
    sessionStorage.setItem("ws_admin_unlocked", "true");
    adminUnlocked = true;
    logSecurityEvent("PIN Unlock", "Unlocked via Quick PIN");
    refreshAdminAuthView();
    showToast("Unlocked!");
  } else {
    showToast("Invalid 4-digit PIN");
  }
};

window.sendPasswordReset = async () => {
  const email = document.getElementById("loginEmail").value.trim() || (storeData.adminProfile ? storeData.adminProfile.email : "");
  if (!email) {
    showToast("Enter your admin email above first");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showToast("Password reset link sent to " + email);
  } catch (err) {
    showToast(err.message);
  }
};

window.lockAdminSession = () => {
  sessionStorage.removeItem("ws_admin_unlocked");
  adminUnlocked = false;
  refreshAdminAuthView();
};

window.logoutAdmin = async () => {
  logSecurityEvent("Logout", "Admin signed out");
  sessionStorage.removeItem("ws_admin_unlocked");
  adminUnlocked = false;
  await signOut(auth);
  refreshAdminAuthView();
};
// ==================== PART 5: ADMIN DASHBOARD & PRODUCT CRUD ====================
window.switchAdminTab = (tabId, btn) => {
  document.querySelectorAll(".admin-panel").forEach((p) => p.classList.remove("active"));
  document.querySelectorAll(".atab").forEach((b) => b.classList.remove("active"));
  document.getElementById(tabId).classList.add("active");
  if (btn) btn.classList.add("active");
};

function renderAdminAll() {
  if (!adminUnlocked) return;
  document.getElementById("admHeaderStore").textContent = storeData.settings.storeName || "STORE ADMIN";

  const orders = storeData.orders || [];
  const prods = storeData.products || [];
  const validOrders = orders.filter((o) => o.status !== "Cancelled");
  const revenue = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const uniqueBuyers = new Set(orders.map((o) => o.customerPhone)).size;

  document.getElementById("statRevenue").textContent = money(revenue);
  document.getElementById("statOrders").textContent = orders.length;
  document.getElementById("statBuyers").textContent = uniqueBuyers;
  document.getElementById("statProducts").textContent = prods.filter((p) => Number(p.stock) > 0).length;

  const salesMap = {};
  validOrders.forEach((o) => {
    (o.items || []).forEach((it) => {
      salesMap[it.name] = (salesMap[it.name] || 0) + Number(it.qty || 0);
    });
  });
  const topProds = Object.entries(salesMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
  document.getElementById("bestSellersAdminList").innerHTML = topProds.length
    ? topProds.map(([n, q]) => `<div class="list-row"><strong>${n}</strong> — ${q} sold</div>`).join("")
    : `<p class="muted">No sales recorded yet.</p>`;

  document.getElementById("recentActivityList").innerHTML = orders.length
    ? orders
        .slice(0, 5)
        .map((o) => `<div class="list-row"><strong>${o.id}</strong> • ${o.customerName} • ${money(o.total)} (${o.status})</div>`)
        .join("")
    : `<p class="muted">No recent orders.</p>`;

  const availCount = prods.filter((p) => Number(p.stock) > 5 && p.status !== "Out of Stock").length;
  const lowCount = prods.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5).length;
  const outCount = prods.filter((p) => Number(p.stock) <= 0 || p.status === "Out of Stock").length;

  document.getElementById("prodStatTotal").textContent = prods.length;
  document.getElementById("prodStatAvail").textContent = availCount;
  document.getElementById("prodStatLow").textContent = lowCount;
  document.getElementById("prodStatOut").textContent = outCount;

  const catSel = document.getElementById("prodCategory");
  const cats = (STORE_CONFIG.categories || []).filter((c) => c.name !== "All");
  catSel.innerHTML = cats.map((c) => `<option value="${c.name}">${c.name}</option>`).join("");

  document.getElementById("adminProductsList").innerHTML = prods.length
    ? prods
        .map(
          (p) => `
        <div class="list-row">
          <div>
            <strong>${p.name}</strong> (${p.category})
            <div class="muted">${money(p.price)} • Stock: <b>${p.stock}</b> • ${p.status}</div>
          </div>
          <div class="btn-row" style="margin-top:8px;flex-wrap:wrap;">
            <button class="btn-secondary btn-xs" onclick="editProduct('${p.id}')">Edit</button>
            <button class="btn-secondary btn-xs" onclick="duplicateProduct('${p.id}')">Duplicate</button>
            <button class="btn-secondary btn-xs" onclick="adjustProdStock('${p.id}')">Stock</button>
            <button class="btn-secondary btn-xs" onclick="markSoldOut('${p.id}')">Sold Out</button>
            <button class="btn-danger btn-xs" onclick="deleteProduct('${p.id}')">Delete</button>
          </div>
        </div>`
        )
        .join("")
    : `<p class="muted">No products added yet.</p>`;

  document.getElementById("ordStatBuyers").textContent = uniqueBuyers;
  document.getElementById("ordStatNew").textContent = orders.filter((o) => o.status === "New").length;
  document.getElementById("ordStatPending").textContent = orders.filter((o) => o.status === "Pending").length;
  document.getElementById("ordStatDone").textContent = orders.filter((o) => o.status === "Delivered").length;

  renderAdminOrders(orders);
  renderCustomerProfiles(orders);

  document.getElementById("adminZonesList").innerHTML = (storeData.zones || [])
    .map(
      (z, i) => `
      <div class="list-row" style="display:flex;justify-content:space-between;align-items:center;">
        <span><strong>${z.name}</strong> — ${money(z.fee)}</span>
        <button class="btn-danger btn-xs" onclick="removeDeliveryZone(${i})">Remove</button>
      </div>`
    )
    .join("");

  document.getElementById("setStoreName").value = storeData.settings.storeName || "";
  document.getElementById("setWhatsapp").value = storeData.settings.whatsappNumber || "";
  document.getElementById("setLocation").value = storeData.settings.location || "";
  document.getElementById("setDeliveryInfo").value = storeData.settings.deliveryInfo || "";
  document.getElementById("setReturnPolicy").value = storeData.settings.returnPolicy || "";

  document.getElementById("adminReviewsList").innerHTML = (storeData.reviews || [])
    .map(
      (r, idx) => `
      <div class="list-row" style="display:flex;justify-content:space-between;align-items:center;">
        <div><strong>${r.name}</strong> (${r.stars || 5}★): <span class="muted">${r.text}</span></div>
        <button class="btn-danger btn-xs" onclick="deleteReview(${idx})">Delete</button>
      </div>`
    )
    .join("");

  document.getElementById("secLastLogin").textContent = storeData.adminProfile ? storeData.adminProfile.lastLogin : "--";
  document.getElementById("securityLogsList").innerHTML = (storeData.securityLogs || [])
    .map((l) => `<div class="list-row"><strong>${l.action}</strong>: ${l.detail} <div class="muted">${l.time}</div></div>`)
    .join("");
}

let uploadedBase64 = "";
window.handleImageUpload = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    uploadedBase64 = ev.target.result;
    showToast("Photo ready!");
  };
  reader.readAsDataURL(file);
};

window.saveProduct = async (e) => {
  e.preventDefault();
  const editId = document.getElementById("editProdId").value;
  const stock = Number(document.getElementById("prodStock").value || 0);
  const statusVal = stock <= 0 ? "Out of Stock" : document.getElementById("prodStatus").value;
  const imgUrl = document.getElementById("prodImgUrl").value.trim();

  const itemObj = {
    id: editId || "PROD-" + Date.now(),
    name: document.getElementById("prodName").value.trim(),
    category: document.getElementById("prodCategory").value,
    price: Number(document.getElementById("prodPrice").value),
    oldPrice: Number(document.getElementById("prodOldPrice").value || 0),
    stock,
    status: statusVal,
    options: document.getElementById("prodOptions").value.trim(),
    desc: document.getElementById("prodDesc").value.trim(),
    image: uploadedBase64 || imgUrl || "https://placehold.co",
    featured: document.getElementById("prodFeatured").checked
  };

  let list = [...(storeData.products || [])];
  if (editId) {
    const idx = list.findIndex((p) => p.id === editId);
    if (idx > -1) {
      if (!uploadedBase64 && !imgUrl) itemObj.image = list[idx].image;
      list[idx] = itemObj;
    }
  } else {
    list.unshift(itemObj);
  }

  await syncStoreDoc({ products: list });
  resetProductForm();
  showToast("Product saved!");
};
// ==================== PART 6: PRODUCT ACTIONS & ORDERS MANAGEMENT ====================
window.resetProductForm = () => {
  document.getElementById("productForm").reset();
  document.getElementById("editProdId").value = "";
  document.getElementById("prodFormTitle").textContent = "+ Add New Product";
  uploadedBase64 = "";
};

window.editProduct = (id) => {
  const p = storeData.products.find((x) => x.id === id);
  if (!p) return;
  document.getElementById("editProdId").value = p.id;
  document.getElementById("prodFormTitle").textContent = "Edit Product: " + p.name;
  document.getElementById("prodName").value = p.name;
  document.getElementById("prodCategory").value = p.category;
  document.getElementById("prodPrice").value = p.price;
  document.getElementById("prodOldPrice").value = p.oldPrice || "";
  document.getElementById("prodStock").value = p.stock;
  document.getElementById("prodStatus").value = p.status;
  document.getElementById("prodOptions").value = p.options || "";
  document.getElementById("prodDesc").value = p.desc || "";
  document.getElementById("prodImgUrl").value = p.image && p.image.startsWith("http") ? p.image : "";
  document.getElementById("prodFeatured").checked = !!p.featured;
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.duplicateProduct = async (id) => {
  const p = storeData.products.find((x) => x.id === id);
  if (!p) return;
  const copy = { ...p, id: "PROD-" + Date.now(), name: p.name + " (Copy)" };
  await syncStoreDoc({ products: [copy, ...storeData.products] });
  showToast("Product duplicated");
};

window.adjustProdStock = async (id) => {
  const val = prompt("Enter new stock quantity:");
  if (val === null || isNaN(val)) return;
  const qty = Math.max(0, Number(val));
  const list = storeData.products.map((p) =>
    p.id === id ? { ...p, stock: qty, status: qty === 0 ? "Out of Stock" : "Available" } : p
  );
  await syncStoreDoc({ products: list });
  showToast("Stock updated");
};

window.markSoldOut = async (id) => {
  const list = storeData.products.map((p) => (p.id === id ? { ...p, stock: 0, status: "Out of Stock" } : p));
  await syncStoreDoc({ products: list });
  showToast("Marked Sold Out");
};

window.deleteProduct = async (id) => {
  if (!confirm("Delete this product?")) return;
  const list = storeData.products.filter((p) => p.id !== id);
  await syncStoreDoc({ products: list });
  logSecurityEvent("Product Deleted", "Deleted product " + id);
  showToast("Product deleted");
};

window.toggleBuyersSub = (view) => {
  document.getElementById("subBtnOrders").classList.toggle("active", view === "orders");
  document.getElementById("subBtnCustomers").classList.toggle("active", view === "customers");
  document.getElementById("ordersManageList").style.display = view === "orders" ? "flex" : "none";
  document.getElementById("customersProfileList").style.display = view === "customers" ? "flex" : "none";
};

function renderAdminOrders(orders) {
  const statuses = ["New", "Pending", "Confirmed", "Processing", "Shipped", "Delivered", "Cancelled"];
  const payOpts = ["Unpaid", "Paid", "Partially Paid", "Refunded"];

  document.getElementById("ordersManageList").innerHTML = orders.length
    ? orders
        .map(function (o, idx) {
          const itemsStr = (o.items || []).map((i) => i.qty + "x " + i.name).join(", ");
          const statusSel = statuses
            .map((st) => `<option value="${st}" ${o.status === st ? "selected" : ""}>${st}</option>`)
            .join("");
          const paySel = payOpts
            .map((py) => `<option value="${py}" ${o.paymentStatus === py ? "selected" : ""}>${py}</option>`)
            .join("");
          const waNum = (o.customerPhone || "").replace(/\D/g, "");
          const waLink = "https://wa.me" + waNum;
          return `
            <div class="list-row">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${o.id} — ${o.customerName}</strong>
                <span class="price-now">${money(o.total)}</span>
              </div>
              <div class="muted">📞 ${o.customerPhone} • 📍 ${o.zone} (${o.address})</div>
              <div style="margin:6px 0;font-size:13px;">Items: ${itemsStr}</div>
              <div class="form-grid-2" style="margin-top:8px;">
                <select onchange="updateOrderStatus(${idx}, this.value)">${statusSel}</select>
                <select onchange="updateOrderPayment(${idx}, this.value)">${paySel}</select>
              </div>
              <div class="btn-row" style="margin-top:8px;">
                <a class="btn-whatsapp btn-xs" style="text-decoration:none;" target="_blank" href="${waLink}">💬 WhatsApp Buyer</a>
                <button class="btn-secondary btn-xs" onclick="printAdminOrder(${idx})">🖨 Print Receipt</button>
              </div>
            </div>`;
        })
        .join("")
    : `<p class="muted">No orders yet.</p>`;
}
// ==================== PART 7: ORDER CONFIRMATION, BUYERS & SETTINGS ====================
window.updateOrderStatus = async (idx, newStatus) => {
  const orders = [...(storeData.orders || [])];
  const order = orders[idx];
  if (!order) return;

  let products = [...(storeData.products || [])];

  if (newStatus === "Confirmed" && !order.stockDeducted) {
    (order.items || []).forEach((item) => {
      products = products.map((p) => {
        if (p.id === item.id) {
          const nextStock = Math.max(0, Number(p.stock) - Number(item.qty));
          return { ...p, stock: nextStock, status: nextStock === 0 ? "Out of Stock" : p.status };
        }
        return p;
      });
    });
    order.stockDeducted = true;
    showToast("Order Confirmed & Inventory Deducted!");
  } else {
    showToast("Order status: " + newStatus);
  }

  order.status = newStatus;
  await syncStoreDoc({ orders, products });
};

window.updateOrderPayment = async (idx, newPay) => {
  const orders = [...(storeData.orders || [])];
  if (!orders[idx]) return;
  orders[idx].paymentStatus = newPay;
  await syncStoreDoc({ orders });
  showToast("Payment status: " + newPay);
};

window.printAdminOrder = (idx) => {
  const o = (storeData.orders || [])[idx];
  if (!o) return;
  document.getElementById("recStoreName").textContent = storeData.settings.storeName;
  document.getElementById("recDate").textContent = new Date(o.createdAt).toLocaleString();
  document.getElementById("recOrderId").textContent = "ORDER #" + o.id + " (" + o.customerName + ")";
  document.getElementById("recItems").innerHTML = (o.items || [])
    .map((i) => `<div class="receipt-row"><span>${i.qty}x ${i.name}</span><span>${money(i.price * i.qty)}</span></div>`)
    .join("");
  document.getElementById("recSubtotal").textContent = money(o.subtotal);
  document.getElementById("recDelivery").textContent = money(o.deliveryFee);
  document.getElementById("recTotal").textContent = money(o.total);
  window.print();
};

function renderCustomerProfiles(orders) {
  const map = {};
  orders.forEach((o) => {
    const key = o.customerPhone || o.customerName;
    if (!map[key]) {
      map[key] = { name: o.customerName, phone: o.customerPhone, address: o.address, count: 0, spent: 0 };
    }
    map[key].count += 1;
    if (o.status !== "Cancelled") map[key].spent += Number(o.total || 0);
  });

  const buyers = Object.values(map);
  document.getElementById("customersProfileList").innerHTML = buyers.length
    ? buyers
        .map((b) => {
          const waNum = (b.phone || "").replace(/\D/g, "");
          const waLink = "https://wa.me" + waNum;
          return `
            <div class="list-row">
              <strong>${b.name}</strong> (${b.phone})
              <div class="muted">Orders: <b>${b.count}</b> • Total Spent: <b>${money(b.spent)}</b></div>
              <div class="muted">Address: ${b.address}</div>
              <a class="btn-whatsapp btn-xs" style="display:inline-block;margin-top:6px;text-decoration:none;" target="_blank" href="${waLink}">💬 Message Buyer</a>
            </div>`;
        })
        .join("")
    : `<p class="muted">No customer profiles yet.</p>`;
}

window.addDeliveryZone = async (e) => {
  e.preventDefault();
  const name = document.getElementById("newZoneName").value.trim();
  const fee = Number(document.getElementById("newZoneFee").value || 0);
  await syncStoreDoc({ zones: [...(storeData.zones || []), { name, fee }] });
  e.target.reset();
  showToast("Delivery zone added");
};

window.removeDeliveryZone = async (idx) => {
  const zones = (storeData.zones || []).filter((_, i) => i !== idx);
  await syncStoreDoc({ zones });
  showToast("Zone removed");
};

window.saveStoreSettings = async (e) => {
  e.preventDefault();
  const settings = {
    storeName: document.getElementById("setStoreName").value.trim(),
    whatsappNumber: document.getElementById("setWhatsapp").value.trim(),
    location: document.getElementById("setLocation").value.trim(),
    deliveryInfo: document.getElementById("setDeliveryInfo").value.trim(),
    returnPolicy: document.getElementById("setReturnPolicy").value.trim()
  };
  await syncStoreDoc({ settings });
  logSecurityEvent("Settings Updated", "Store profile details updated");
  showToast("Store settings saved!");
};

window.copyShareLink = (type) => {
  const base = window.location.origin + window.location.pathname;
  const url = type === "admin" ? base + "?admin=true" : base;
  navigator.clipboard.writeText(url);
  showToast("Copied: " + url);
};

window.deleteReview = async (idx) => {
  const reviews = (storeData.reviews || []).filter((_, i) => i !== idx);
  await syncStoreDoc({ reviews });
  showToast("Review removed");
};

window.updateAdminCredentials = async (e) => {
  e.preventDefault();
  const username = document.getElementById("secNewUser").value.trim();
  const pin = document.getElementById("secNewPin").value.trim();
  const profile = { ...(storeData.adminProfile || {}), username, pin };
  await syncStoreDoc({ adminProfile: profile });
  logSecurityEvent("Credentials Updated", "Admin username & PIN changed");
  e.target.reset();
  showToast("Credentials updated!");
};
