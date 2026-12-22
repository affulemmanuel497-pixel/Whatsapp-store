/* ================= STATE & STORAGE ================= */
let cart = JSON.parse(localStorage.getItem("ws_cart") || "[]");
let savedIds = JSON.parse(localStorage.getItem("ws_saved") || "[]");
let products = JSON.parse(localStorage.getItem("ws_products")) || [...STORE_CONFIG.defaultProducts];
let deliveryZones = JSON.parse(localStorage.getItem("ws_zones")) || [...STORE_CONFIG.defaultDeliveryZones];
let orders = JSON.parse(localStorage.getItem("ws_orders") || "[]");

let storeMeta = JSON.parse(localStorage.getItem("ws_meta")) || {
  storeName: STORE_CONFIG.storeName,
  whatsappNumber: STORE_CONFIG.whatsappNumber,
  location: STORE_CONFIG.location,
  deliveryInfo: STORE_CONFIG.deliveryInfo,
  returnPolicy: STORE_CONFIG.returnPolicy
};

let adminAuth = JSON.parse(localStorage.getItem("ws_admin_auth")) || null;

let activeCategory = "All";
let bannerIndex = 0;
let pendingImageBase64 = "";
let aiInitialized = false;
let activeModalProductId = null;
let selectedModalOption = "";

function saveLocalState() {
  localStorage.setItem("ws_cart", JSON.stringify(cart));
  localStorage.setItem("ws_saved", JSON.stringify(savedIds));
  localStorage.setItem("ws_products", JSON.stringify(products));
  localStorage.setItem("ws_zones", JSON.stringify(deliveryZones));
  localStorage.setItem("ws_orders", JSON.stringify(orders));
  localStorage.setItem("ws_meta", JSON.stringify(storeMeta));
  if (adminAuth) {
    localStorage.setItem("ws_admin_auth", JSON.stringify(adminAuth));
  }
}

/* ================= CRYPTO & CLOUD SYNC ================= */
async function sha256(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function pullCloudData() {
  const { binId, apiKey } = STORE_CONFIG.cloudSync || {};
  if (!binId || !apiKey) return;
  try {
    const res = await fetch(`https://jsonbin.io{binId}/latest`, {
      headers: { "X-Master-Key": apiKey }
    });
    if (!res.ok) return;
    const data = (await res.json()).record;
    if (data.products) products = data.products;
    if (data.deliveryZones) deliveryZones = data.deliveryZones;
    if (data.orders) orders = data.orders;
    if (data.storeMeta) storeMeta = { ...storeMeta, ...data.storeMeta };
    if (data.adminAuth) adminAuth = data.adminAuth;
    saveLocalState();
  } catch (e) {
    console.warn("Offline mode active");
  }
}

async function pushCloudData() {
  saveLocalState();
  const { binId, apiKey } = STORE_CONFIG.cloudSync || {};
  if (!binId || !apiKey) return;
  try {
    await fetch(`https://jsonbin.io{binId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Master-Key": apiKey
      },
      body: JSON.stringify({ products, deliveryZones, orders, storeMeta, adminAuth })
    });
  } catch (e) {
    console.warn("Cloud sync skipped");
  }
}
async function pullCloudData() {
  const { binId, apiKey } = STORE_CONFIG.cloudSync || {};
  if (!binId || !apiKey) return;
  const host = "api." + "jsonbin.io";
  try {
    const res = await fetch("https://" + host + "/v3/b/" + binId + "/latest", {
      headers: { "X-Master-Key": apiKey }
    });
    if (!res.ok) return;
    const data = (await res.json()).record;
    if (data.products) products = data.products;
    if (data.deliveryZones) deliveryZones = data.deliveryZones;
    if (data.orders) orders = data.orders;
    if (data.storeMeta) storeMeta = { ...storeMeta, ...data.storeMeta };
    if (data.adminAuth) adminAuth = data.adminAuth;
    saveLocalState();
  } catch (e) {
    console.warn("Offline mode active");
  }
}

async function pushCloudData() {
  saveLocalState();
  const { binId, apiKey } = STORE_CONFIG.cloudSync || {};
  if (!binId || !apiKey) return;
  const host = "api." + "jsonbin.io";
  try {
    await fetch("https://" + host + "/v3/b/" + binId, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Master-Key": apiKey
      },
      body: JSON.stringify({ products, deliveryZones, orders, storeMeta, adminAuth })
    });
  } catch (e) {
    console.warn("Cloud sync skipped");
  }
}

/* ================= STORE BRANDING & BUYER UI ================= */
function applyStoreBranding() {
  const name = storeMeta.storeName || STORE_CONFIG.storeName;
  document.title = name;
  document.getElementById("storeName").textContent = name;
  document.getElementById("receiptStoreName").textContent = name;
  document.getElementById("brandLogo").textContent = name.trim().charAt(0).toUpperCase() || "S";
  document.getElementById("welcomeText").textContent = STORE_CONFIG.welcomeText;
  document.getElementById("infoLocation").textContent = storeMeta.location;
  document.getElementById("infoDelivery").textContent = storeMeta.deliveryInfo;
  document.getElementById("infoReturn").textContent = storeMeta.returnPolicy;
}

function renderBanners() {
  const banners = STORE_CONFIG.banners || [];
  if (!banners.length) return;
  const b = banners[bannerIndex % banners.length];
  document.getElementById("promoTag").textContent = b.tag;
  document.getElementById("promoTitle").textContent = b.title;
  document.getElementById("promoSubtitle").textContent = b.subtitle;
  document.getElementById("promoBtn").textContent = b.cta;

  const dots = document.getElementById("bannerDots");
  dots.innerHTML = banners.map((_, idx) =>
    `<span class="dot ${idx === bannerIndex % banners.length ? "active" : ""}"></span>`
  ).join("");
}

function nextBanner() {
  bannerIndex = (bannerIndex + 1) % STORE_CONFIG.banners.length;
  renderBanners();
}

function handleBannerCta() {
  const b = STORE_CONFIG.banners[bannerIndex % STORE_CONFIG.banners.length];
  selectCategory(b.filter || "All");
  switchTab("shop");
}

function renderCategories() {
  const cats = STORE_CONFIG.categories;
  document.getElementById("categoryRow").innerHTML = cats.map((c) => `
    <div class="cat-chip ${activeCategory === c.name ? "active" : ""}" onclick="selectCategory('${c.name}'); switchTab('shop');">
      <div class="cat-circle">${c.icon}</div>
      <span>${c.name}</span>
    </div>
  `).join("");

  document.getElementById("shopPillRow").innerHTML = cats.map((c) => `
    <button class="pill-btn ${activeCategory === c.name ? "active" : ""}" onclick="selectCategory('${c.name}')">${c.name}</button>
  `).join("");
}

function selectCategory(cat) {
  activeCategory = cat;
  renderCategories();
  renderShopGrid();
}

function buildProductCardHTML(p) {
  const isSaved = savedIds.includes(p.id);
  const c = STORE_CONFIG.currency;
  const mediaHTML = p.image ? `<img src="${p.image}" alt="${p.name}" />` : (p.emoji || "📦");
  const hasOpts = (p.options || "").trim().length > 0;
  return `
    <div class="product-card">
      <div class="prod-media" onclick="openProductModal(${p.id})">
        ${mediaHTML}
        ${p.discount ? `<span class="discount-badge">${p.discount}</span>` : ""}
        <button class="save-heart ${isSaved ? "saved" : ""}" onclick="event.stopPropagation(); toggleSave(${p.id})">
          ${isSaved ? "♥" : "♡"}
        </button>
      </div>
      <div>
        <div class="prod-title" onclick="openProductModal(${p.id})">${p.name}</div>
        <div class="price-row">
          <span class="price-now">${c}${p.price}</span>
          ${p.oldPrice ? `<span class="price-old">${c}${p.oldPrice}</span>` : ""}
        </div>
        <button class="add-btn" onclick="addToCart(${p.id})">${hasOpts ? "Select Size / Color" : "Add to Cart +"}</button>
      </div>
    </div>
  `;
}

function renderFeaturedGrid() {
  const list = products.slice(0, 6);
  document.getElementById("featuredGrid").innerHTML = list.length
    ? list.map(buildProductCardHTML).join("")
    : `<div class="empty-state" style="grid-column:1/-1;">No products posted yet.</div>`;
}

function renderShopGrid() {
  const q = (document.getElementById("searchInput").value || "").toLowerCase().trim();
  const sort = document.getElementById("sortSelect").value;

  let filtered = products.filter((p) => {
    const matchCat = activeCategory === "All" || p.category === activeCategory;
    const matchSearch = !q || p.name.toLowerCase().includes(q) || (p.desc || "").toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  if (sort === "low") filtered.sort((a, b) => a.price - b.price);
  if (sort === "high") filtered.sort((a, b) => b.price - a.price);

  document.getElementById("shopGrid").innerHTML = filtered.length
    ? filtered.map(buildProductCardHTML).join("")
    : `<div class="empty-state" style="grid-column:1/-1;">No matching items found.</div>`;
}

function handleSearch() {
  switchTab("shop");
  renderShopGrid();
}

function renderReviews() {
  document.getElementById("reviewsList").innerHTML = (STORE_CONFIG.reviews || []).map((r) => `
    <div class="review-item">
      <strong>${r.name} • ★★★★★</strong>
      <p>${r.text}</p>
    </div>
  `).join("");
}
/* ================= MODAL, SAVED & CART ================= */
function openProductModal(id) {
  const p = products.find((item) => item.id === id);
  if (!p) return;
  activeModalProductId = id;
  const c = STORE_CONFIG.currency;
  const isSaved = savedIds.includes(id);

  const mediaBox = document.getElementById("modalMedia");
  mediaBox.innerHTML = p.image ? `<img src="${p.image}" alt="${p.name}" />` : (p.emoji || "📦");

  const badge = document.getElementById("modalBadge");
  badge.textContent = p.discount || p.category;
  badge.style.display = "inline-block";

  document.getElementById("modalTitle").textContent = p.name;
  document.getElementById("modalPrice").textContent = `${c}${p.price}`;
  document.getElementById("modalOldPrice").textContent = p.oldPrice ? `${c}${p.oldPrice}` : "";
  document.getElementById("modalDesc").textContent = p.desc || "Available for fast delivery.";

  const optWrap = document.getElementById("modalOptionsWrap");
  const optGrid = document.getElementById("modalOptionPills");
  const opts = (p.options || "").split(",").map((s) => s.trim()).filter(Boolean);

  if (opts.length > 0) {
    selectedModalOption = opts[0];
    optWrap.classList.remove("hidden");
    optGrid.innerHTML = opts.map((opt, i) => `
      <button type="button" class="opt-pill ${i === 0 ? "selected" : ""}" onclick="selectModalOption(this, '${opt.replace(/'/g, "\\'")}')">${opt}</button>
    `).join("");
  } else {
    selectedModalOption = "";
    optWrap.classList.add("hidden");
    optGrid.innerHTML = "";
  }

  const saveBtn = document.getElementById("modalSaveBtn");
  saveBtn.textContent = isSaved ? "♥ Saved" : "♡ Save";
  saveBtn.onclick = () => {
    toggleSave(id);
    openProductModal(id);
  };

  document.getElementById("modalAddBtn").onclick = () => {
    addToCart(id, selectedModalOption);
    hideProductModal();
  };

  renderProductReviews(p);
  document.getElementById("productModal").classList.remove("hidden");
}

function renderProductReviews(p) {
  const list = p.reviews || [];
  document.getElementById("pdpReviewCount").textContent = `${list.length} review${list.length === 1 ? "" : "s"}`;
  const box = document.getElementById("pdpReviewsList");
  if (!list.length) {
    box.innerHTML = `<p class="muted-count">No reviews yet. Be the first to review this item!</p>`;
    return;
  }
  box.innerHTML = list.map((r) => `
    <div class="review-item">
      <strong>${r.name} • ${"★".repeat(r.rating || 5)}</strong>
      <p>${r.text}</p>
    </div>
  `).join("");
}

async function submitProductReview() {
  const p = products.find((item) => item.id === activeModalProductId);
  if (!p) return;
  const name = document.getElementById("revAuthorInput").value.trim();
  const rating = Number(document.getElementById("revRatingInput").value) || 5;
  const text = document.getElementById("revTextInput").value.trim();

  if (!name || !text) {
    alert("Please enter your name and review comment.");
    return;
  }

  if (!p.reviews) p.reviews = [];
  p.reviews.unshift({ name, rating, text, date: new Date().toLocaleDateString() });
  await pushCloudData();

  document.getElementById("revAuthorInput").value = "";
  document.getElementById("revTextInput").value = "";
  renderProductReviews(p);
  alert("Thank you! Your review is now live.");
}

function selectModalOption(btn, opt) {
  selectedModalOption = opt;
  document.querySelectorAll(".opt-pill").forEach((el) => el.classList.remove("selected"));
  btn.classList.add("selected");
}

function hideProductModal() {
  document.getElementById("productModal").classList.add("hidden");
}


function toggleSave(id) {
  if (savedIds.includes(id)) {
    savedIds = savedIds.filter((x) => x !== id);
  } else {
    savedIds.push(id);
  }
  saveLocalState();
  renderFeaturedGrid();
  renderShopGrid();
  renderSavedTab();
}

function renderSavedTab() {
  const list = products.filter((p) => savedIds.includes(p.id));
  document.getElementById("savedCount").textContent = `${list.length} item${list.length === 1 ? "" : "s"}`;
  document.getElementById("savedGrid").innerHTML = list.length
    ? list.map(buildProductCardHTML).join("")
    : `<div class="empty-state" style="grid-column:1/-1;">Tap ♡ on any product to save it here.</div>`;
}

function addToCart(id, chosenOpt = "") {
  const p = products.find((item) => item.id === id);
  if (!p) return;

  const opts = (p.options || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (opts.length > 0 && !chosenOpt) {
    openProductModal(id);
    return;
  }

  const found = cart.find((item) => item.id === id && (item.option || "") === chosenOpt);
  if (found) {
    found.qty += 1;
  } else {
    cart.push({ id, qty: 1, option: chosenOpt });
  }
  saveLocalState();
  updateCartUI();
}

function changeCartQty(idx, delta) {
  if (!cart[idx]) return;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) {
    cart.splice(idx, 1);
  }
  saveLocalState();
  updateCartUI();
}

function clearCart() {
  if (!cart.length) return;
  cart = [];
  saveLocalState();
  updateCartUI();
}

function populateDeliveryDropdown() {
  const sel = document.getElementById("deliveryZone");
  const prev = sel.value;
  const c = STORE_CONFIG.currency;
  sel.innerHTML = deliveryZones.map((z, idx) =>
    `<option value="${idx}">${z.name} (${c}${z.fee})</option>`
  ).join("");
  if (prev && deliveryZones[prev]) sel.value = prev;
}

function updateCartUI() {
  const totalCount = cart.reduce((sum, item) => sum + item.qty, 0);
  document.getElementById("headerBadge").textContent = totalCount;
  document.getElementById("navCartCount").textContent = totalCount;

  const listEl = document.getElementById("cartItemsList");
  const checkoutBox = document.getElementById("checkoutSection");
  const c = STORE_CONFIG.currency;

  if (!cart.length) {
    listEl.innerHTML = `<div class="empty-state">Your cart is empty. Tap items in Shop to build your receipt!</div>`;
    checkoutBox.classList.add("hidden");
    return;
  }

  checkoutBox.classList.remove("hidden");
  let subtotal = 0;
  let receiptHTML = "";

  listEl.innerHTML = cart.map((item, idx) => {
    const p = products.find((prod) => prod.id === item.id);
    if (!p) return "";
    const lineTotal = p.price * item.qty;
    subtotal += lineTotal;
    const label = item.option ? `${p.name} [${item.option}]` : p.name;

    receiptHTML += `
      <div class="receipt-row">
        <span>${label} x${item.qty}</span>
        <span>${c}${lineTotal.toFixed(2)}</span>
      </div>
    `;
    return `
      <div class="cart-row">
        <div>
          <strong style="font-size:13px;">${label}</strong>
          <div style="font-size:12px; color:#4ADE80;">${c}${p.price} × ${item.qty} = ${c}${lineTotal}</div>
        </div>
        <div class="qty-controls">
          <button class="qty-btn" onclick="changeCartQty(${idx}, -1)">-</button>
          <span>${item.qty}</span>
          <button class="qty-btn" onclick="changeCartQty(${idx}, 1)">+</button>
        </div>
      </div>
    `;
  }).join("");

  const zoneIdx = parseInt(document.getElementById("deliveryZone").value || "0", 10);
  const zone = deliveryZones[zoneIdx] || { name: "Standard", fee: 0 };
  const totalDue = subtotal + Number(zone.fee || 0);

  document.getElementById("receiptLines").innerHTML = receiptHTML;
  document.getElementById("receiptSubtotal").textContent = `${c}${subtotal.toFixed(2)}`;
  document.getElementById("receiptDelivery").textContent = `${c}${Number(zone.fee).toFixed(2)}`;
  document.getElementById("receiptTotal").textContent = `${c}${totalDue.toFixed(2)}`;
}

function downloadReceiptImage() {
  if (!cart.length) return;
  const c = STORE_CONFIG.currency;
  const name = document.getElementById("custName").value.trim() || "Customer";
  const landmark = document.getElementById("custLandmark").value.trim() || "-";
  const zoneIdx = parseInt(document.getElementById("deliveryZone").value || "0", 10);
  const zone = deliveryZones[zoneIdx] || { name: "Standard", fee: 0 };

  let subtotal = 0;
  const rows = cart.map((item) => {
    const p = products.find((prod) => prod.id === item.id);
    if (!p) return null;
    const lineTotal = p.price * item.qty;
    subtotal += lineTotal;
    const label = item.option ? `${p.name} [${item.option}]` : p.name;
    return { left: `${label} x${item.qty}`, right: `${c}${lineTotal.toFixed(2)}` };
  }).filter(Boolean);

  const totalDue = subtotal + Number(zone.fee || 0);
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 420 + rows.length * 42;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#0F172A";
  ctx.textAlign = "center";
  ctx.font = "bold 24px monospace";
  ctx.fillText("ORDER RECEIPT", 320, 48);
  ctx.font = "bold 20px monospace";
  ctx.fillText(storeMeta.storeName || STORE_CONFIG.storeName, 320, 80);

  ctx.textAlign = "left";
  ctx.font = "16px monospace";
  ctx.fillText("------------------------------------------------", 32, 112);
  ctx.fillText(`Customer: ${name}`, 32, 138);
  ctx.fillText(`Location: ${landmark} (${zone.name})`, 32, 164);
  ctx.fillText("------------------------------------------------", 32, 190);

  let y = 224;
  rows.forEach((r) => {
    ctx.textAlign = "left";
    ctx.fillText(r.left.slice(0, 34), 32, y);
    ctx.textAlign = "right";
    ctx.fillText(r.right, 608, y);
    y += 40;
  });

  ctx.textAlign = "left";
  ctx.fillText("------------------------------------------------", 32, y);
  y += 32;
  ctx.fillText("Subtotal:", 32, y);
  ctx.textAlign = "right";
  ctx.fillText(`${c}${subtotal.toFixed(2)}`, 608, y);

  y += 32;
  ctx.textAlign = "left";
  ctx.fillText("Delivery Fee:", 32, y);
  ctx.textAlign = "right";
  ctx.fillText(`${c}${Number(zone.fee).toFixed(2)}`, 608, y);

  y += 32;
  ctx.textAlign = "left";
  ctx.fillText("================================================", 32, y);
  y += 36;
  ctx.font = "bold 22px monospace";
  ctx.fillText("TOTAL DUE:", 32, y);
  ctx.textAlign = "right";
  ctx.fillText(`${c}${totalDue.toFixed(2)}`, 608, y);

  const link = document.createElement("a");
  link.download = `Receipt-${Date.now()}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
/* ================= WHATSAPP CHECKOUT & FULL-SCREEN AI ================= */
async function sendWhatsAppOrder() {
  if (!cart.length) return;
  const name = document.getElementById("custName").value.trim();
  const landmark = document.getElementById("custLandmark").value.trim();
  const note = document.getElementById("custNote").value.trim();

  if (!name || !landmark) {
    alert("Please enter your Name and Delivery Location / Landmark.");
    return;
  }

  const zoneIdx = parseInt(document.getElementById("deliveryZone").value || "0", 10);
  const zone = deliveryZones[zoneIdx] || { name: "Standard", fee: 0 };
  const c = STORE_CONFIG.currency;
  let subtotal = 0;

  const itemLines = cart.map((item) => {
    const p = products.find((prod) => prod.id === item.id);
    if (!p) return "";
    const lineTotal = p.price * item.qty;
    subtotal += lineTotal;
    const label = item.option ? `${p.name} [${item.option}]` : p.name;
    return `• ${label} (x${item.qty}) — ${c}${lineTotal}`;
  }).filter(Boolean);

  const totalDue = subtotal + Number(zone.fee || 0);
  const orderId = "ORD-" + Math.floor(1000 + Math.random() * 9000);

  orders.unshift({
    id: orderId,
    customer: name,
    zone: zone.name,
    landmark,
    note,
    items: itemLines.join(", "),
    total: totalDue,
    status: "Pending",
    date: new Date().toLocaleDateString()
  });

  await pushCloudData();

  const msg = [
    `*NEW ORDER RECEIPT (${orderId})*`,
    `*Store:* ${storeMeta.storeName}`,
    `------------------------`,
    ...itemLines,
    `------------------------`,
    `*Subtotal:* ${c}${subtotal.toFixed(2)}`,
    `*Delivery (${zone.name}):* ${c}${Number(zone.fee).toFixed(2)}`,
    `*TOTAL DUE:* ${c}${totalDue.toFixed(2)}`,
    `------------------------`,
    `*Customer:* ${name}`,
    `*Location:* ${landmark}`,
    note ? `*Note:* ${note}` : ""
  ].filter(Boolean).join("\n");

  const phone = (storeMeta.whatsappNumber || STORE_CONFIG.whatsappNumber).replace(/\D/g, "");
  const waHost = "api." + "whatsapp.com";
  const waPath = "/send?phone=";
  window.location.href = "https://" + waHost + waPath + phone + "&text=" + encodeURIComponent(msg);
}

function openWhatsAppChat() {
  const phone = (storeMeta.whatsappNumber || STORE_CONFIG.whatsappNumber).replace(/\D/g, "");
  const text = "Hello " + storeMeta.storeName + ", I have a question about your products.";
  const waHost = "api." + "whatsapp.com";
  const waPath = "/send?phone=";
  window.location.href = "https://" + waHost + waPath + phone + "&text=" + encodeURIComponent(text);
}

function openAiFullscreen() {
  document.getElementById("aiFullscreenView").classList.remove("hidden");
  if (!aiInitialized) {
    aiInitialized = true;
    appendAiBubble(`Hi! Welcome to **${storeMeta.storeName}** 👋 Ask me about available products, prices, delivery fees, or how to order!`, "bot");
  }
}

function closeAiFullscreen() {
  document.getElementById("aiFullscreenView").classList.add("hidden");
}

function sendAiQuick(text) {
  document.getElementById("aiInput").value = text;
  handleAiSend();
}

function handleAiSend() {
  const input = document.getElementById("aiInput");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  appendAiBubble(text, "user");
  setTimeout(() => {
    appendAiBubble(generateStoreAiReply(text.toLowerCase()), "bot");
  }, 260);
}

function appendAiBubble(text, sender) {
  const box = document.getElementById("aiMessages");
  const div = document.createElement("div");
  div.className = `ai-msg ${sender}`;
  div.innerHTML = text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function generateStoreAiReply(q) {
  const c = STORE_CONFIG.currency;
  if (q.includes("deliver") || q.includes("fee") || q.includes("ship")) {
    const zones = deliveryZones.map((z) => `• ${z.name}: **${c}${z.fee}**`).join("\n");
    return `🚚 **Delivery Info:**\n${storeMeta.deliveryInfo}\n\n**Delivery Fees:**\n${zones}`;
  }
  if (q.includes("where") || q.includes("locat") || q.includes("address")) {
    return `📍 **Store Location:** ${storeMeta.location}\n\n🔄 **Return Policy:** ${storeMeta.returnPolicy}`;
  }
  if (q.includes("order") || q.includes("buy") || q.includes("pay")) {
    return `🛒 **How to Order:**\n1. Select your item's size/color & tap **Add to Cart +**.\n2. Open the **Cart** tab & select your delivery zone.\n3. Enter your name & landmark, then tap **Send Receipt to WhatsApp**!`;
  }
  const matched = products.filter((p) => q.includes(p.name.toLowerCase()) || q.includes(p.category.toLowerCase()));
  if (matched.length > 0) {
    return `Here is what we have:\n` + matched.map((p) => `• **${p.name}** — ${c}${p.price}`).join("\n");
  }
  if (q.includes("product") || q.includes("price") || q.includes("have") || q.includes("all")) {
    return `📦 **Available Products:**\n` + products.map((p) => `• **${p.name}** — ${c}${p.price}`).join("\n");
  }
  return `I can help with **product prices**, **delivery fees**, **store location**, or **how to order**. Tap a quick button below or ask away!`;
}

/* ================= SECRET ADMIN PORTAL (?admin=true ONLY) ================= */
function hideAllAdminCards() {
  document.getElementById("adminRegisterCard")?.classList.add("hidden");
  document.getElementById("adminLoginCard")?.classList.add("hidden");
  document.getElementById("adminResetCard")?.classList.add("hidden");
  document.getElementById("adminDashboard")?.classList.add("hidden");
}

function checkSecretAdminMode() {
  const params = new URLSearchParams(window.location.search);
  const isAdminUrl = params.get("admin") === "true";

  if (!isAdminUrl) {
    document.getElementById("buyerAppShell").classList.remove("hidden");
    document.getElementById("adminPortalShell").classList.add("hidden");
    return;
  }

  document.getElementById("buyerAppShell").classList.add("hidden");
  document.getElementById("adminPortalShell").classList.remove("hidden");
  hideAllAdminCards();

  if (!adminAuth) {
    document.getElementById("regStoreName").value = storeMeta.storeName || "";
    document.getElementById("adminRegisterCard").classList.remove("hidden");
    return;
  }

  if (sessionStorage.getItem("ws_admin_unlocked") === "true") {
    showUnlockedDashboard();
  } else {
    showLockCard();
  }
}

function showLockCard() {
  hideAllAdminCards();
  document.getElementById("adminLoginCard").classList.remove("hidden");
  const bioBtn = document.getElementById("biometricUnlockBtn");
  if (adminAuth && adminAuth.bioCredId && window.PublicKeyCredential) {
    bioBtn.classList.remove("hidden");
  } else {
    bioBtn.classList.add("hidden");
  }
}

function showResetCard() {
  hideAllAdminCards();
  const qLabel = document.getElementById("resetQuestionLabel");
  if (qLabel && adminAuth && adminAuth.secQuestion) {
    qLabel.textContent = "Security Question: " + adminAuth.secQuestion;
  }
  document.getElementById("adminResetCard").classList.remove("hidden");
}

function exitAdminToStore() {
  window.location.href = window.location.pathname;
}

async function handleAdminRegister() {
  const sName = document.getElementById("regStoreName").value.trim();
  const user = document.getElementById("regUser").value.trim();
  const pass = document.getElementById("regPass").value;
  const pass2 = document.getElementById("regPassConfirm").value;
  const pin = document.getElementById("regPin").value.trim();
  const secQ = document.getElementById("regSecQuestion").value;
  const secA = document.getElementById("regSecAnswer").value.trim();

  if (!sName || !user || !pass || !pin || !secA) {
    alert("Please fill in all required fields.");
    return;
  }
  if (pass.length < 4) {
    alert("Password must be at least 4 characters.");
    return;
  }
  if (pass !== pass2) {
    alert("Passwords do not match.");
    return;
  }
  if (!/^\d{4,6}$/.test(pin)) {
    alert("Quick PIN must be 4 to 6 digits.");
    return;
  }

  adminAuth = {
    userHash: await sha256(user.toLowerCase()),
    passHash: await sha256(pass),
    pinHash: await sha256(pin),
    secQuestion: secQ,
    secAnswerHash: await sha256(secA.toLowerCase()),
    bioCredId: ""
  };

  storeMeta.storeName = sName;
  applyStoreBranding();
  await pushCloudData();

  sessionStorage.setItem("ws_admin_unlocked", "true");
  showUnlockedDashboard();
}

async function registerDeviceBiometrics() {
  if (!window.PublicKeyCredential) {
    alert("Fingerprint / Face ID is not supported on this browser. Use your 4-digit PIN instead.");
    return;
  }
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: storeMeta.storeName || "WhatsApp Store Admin" },
        user: { id: userId, name: "store-owner", displayName: "Store Owner" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" },
        timeout: 60000
      }
    });
    const rawId = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
    adminAuth.bioCredId = rawId;
    await pushCloudData();
    document.getElementById("bioStatusText").textContent = "✅ Fingerprint / Face ID active on this device!";
    alert("Fingerprint / Face ID enabled! You can now unlock with 1 tap.");
  } catch (err) {
    alert("Biometric setup cancelled or unavailable on this screen.");
  }
}

async function unlockWithBiometrics() {
  if (!adminAuth || !adminAuth.bioCredId) return;
  try {
    const rawBytes = Uint8Array.from(atob(adminAuth.bioCredId), (c) => c.charCodeAt(0));
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ type: "public-key", id: rawBytes }],
        userVerification: "required",
        timeout: 60000
      }
    });
    sessionStorage.setItem("ws_admin_unlocked", "true");
    showUnlockedDashboard();
  } catch (err) {
    alert("Biometric check failed. Use your PIN or Password.");
  }
}

async function handlePinLogin() {
  const pin = document.getElementById("loginPinInput").value.trim();
  if (!pin) return;
  if ((await sha256(pin)) === adminAuth.pinHash) {
    document.getElementById("loginPinInput").value = "";
    sessionStorage.setItem("ws_admin_unlocked", "true");
    showUnlockedDashboard();
  } else {
    alert("Incorrect PIN.");
  }
}

async function handlePasswordLogin() {
  const u = document.getElementById("loginUser").value.trim().toLowerCase();
  const p = document.getElementById("loginPass").value;
  if (!u || !p) {
    alert("Enter username and password.");
    return;
  }
  if ((await sha256(u)) === adminAuth.userHash && (await sha256(p)) === adminAuth.passHash) {
    document.getElementById("loginPass").value = "";
    sessionStorage.setItem("ws_admin_unlocked", "true");
    showUnlockedDashboard();
  } else {
    alert("Invalid username or password.");
  }
}

async function handleAdminReset() {
  const ans = document.getElementById("resetSecAnswerInput").value.trim().toLowerCase();
  const newPass = document.getElementById("resetNewPass").value;
  const newPass2 = document.getElementById("resetNewPassConfirm").value;
  const newPin = document.getElementById("resetNewPin").value.trim();

  if (!ans || !newPass || !newPin) {
    alert("Please fill in all fields.");
    return;
  }
  if ((await sha256(ans)) !== adminAuth.secAnswerHash) {
    alert("Incorrect security answer.");
    return;
  }
  if (newPass.length < 4 || newPass !== newPass2 || !/^\d{4,6}$/.test(newPin)) {
    alert("Check password match (4+ chars) and PIN (4–6 digits).");
    return;
  }

  adminAuth.passHash = await sha256(newPass);
  adminAuth.pinHash = await sha256(newPin);
  await pushCloudData();

  sessionStorage.setItem("ws_admin_unlocked", "true");
  alert("Password & PIN reset successfully!");
  showUnlockedDashboard();
}

function logoutAdmin() {
  sessionStorage.removeItem("ws_admin_unlocked");
  showLockCard();
}

/* --- 4. DASHBOARD CONTROLS --- */
function showUnlockedDashboard() {
  hideAllAdminCards();
  document.getElementById("adminDashboard").classList.remove("hidden");

  document.getElementById("setStoreName").value = storeMeta.storeName || "";
  document.getElementById("setWhatsapp").value = storeMeta.whatsappNumber || "";
  document.getElementById("setLocation").value = storeMeta.location || "";
  document.getElementById("setDeliveryInfo").value = storeMeta.deliveryInfo || "";
  document.getElementById("setReturnPolicy").value = storeMeta.returnPolicy || "";

  if (adminAuth && adminAuth.bioCredId) {
    document.getElementById("bioStatusText").textContent = "✅ Fingerprint / Face ID active on this device.";
  }

  renderDashboardStats();
  renderAdminOrders();
  renderAdminProducts();
  renderAdminDelivery();
}

function renderDashboardStats() {
  const c = STORE_CONFIG.currency;
  const revenue = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  document.getElementById("statOrders").textContent = orders.length;
  document.getElementById("statRevenue").textContent = `${c}${revenue}`;
  document.getElementById("statProducts").textContent = products.length;
}

function renderAdminOrders() {
  const box = document.getElementById("adminOrdersList");
  const c = STORE_CONFIG.currency;
  if (!orders.length) {
    box.innerHTML = `<p class="muted-count">No orders received yet.</p>`;
    return;
  }
  box.innerHTML = orders.map((o, idx) => `
    <div class="order-card-item">
      <div class="section-head" style="margin-bottom:4px;">
        <strong>${o.id} • ${o.customer}</strong>
        <span class="status-pill ${o.status === "Delivered" ? "done" : ""}" onclick="toggleOrderStatus(${idx})">${o.status}</span>
      </div>
      <div class="muted-count">${o.items}</div>
      <div style="margin-top:4px; color:#4ADE80; font-weight:700;">Total: ${c}${o.total} • ${o.zone} (${o.landmark})</div>
    </div>
  `).join("");
}

async function toggleOrderStatus(idx) {
  orders[idx].status = orders[idx].status === "Pending" ? "Delivered" : "Pending";
  await pushCloudData();
  renderAdminOrders();
}

async function clearAdminOrders() {
  if (!orders.length || !confirm("Clear all order history?")) return;
  orders = [];
  await pushCloudData();
  renderDashboardStats();
  renderAdminOrders();
}

function handleProductImageSelect(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const maxW = 500;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      pendingImageBase64 = canvas.toDataURL("image/jpeg", 0.75);

      const prev = document.getElementById("prodImagePreview");
      prev.src = pendingImageBase64;
      prev.classList.remove("hidden");
      document.getElementById("uploadPlaceholder").classList.add("hidden");
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function publishProduct() {
  const name = document.getElementById("prodName").value.trim();
  const price = Number(document.getElementById("prodPrice").value);
  const oldPrice = Number(document.getElementById("prodOldPrice").value) || null;
  const category = document.getElementById("prodCategory").value;
  const options = document.getElementById("prodOptions").value.trim();
  const desc = document.getElementById("prodDesc").value.trim();

  if (!name || !price) {
    alert("Please enter Product Name and Price.");
    return;
  }

  const discount = oldPrice && oldPrice > price ? `SAVE ${STORE_CONFIG.currency}${oldPrice - price}` : "NEW";

  products.unshift({
    id: Date.now(),
    name,
    price,
    oldPrice,
    category,
    options,
    discount,
    rating: "5.0",
    emoji: "🛍️",
    image: pendingImageBase64,
    desc
  });

  await pushCloudData();

  document.getElementById("prodName").value = "";
  document.getElementById("prodPrice").value = "";
  document.getElementById("prodOldPrice").value = "";
  document.getElementById("prodOptions").value = "";
  document.getElementById("prodDesc").value = "";
  pendingImageBase64 = "";
  document.getElementById("prodImagePreview").classList.add("hidden");
  document.getElementById("uploadPlaceholder").classList.remove("hidden");

  renderDashboardStats();
  renderAdminProducts();
  alert("Product published live!");
}

function renderAdminProducts() {
  const box = document.getElementById("adminProductsList");
  const c = STORE_CONFIG.currency;
  if (!products.length) {
    box.innerHTML = `<p class="muted-count">No products yet.</p>`;
    return;
  }
  box.innerHTML = products.map((p) => `
    <div class="admin-item-row">
      <div>
        <strong style="font-size:13px;">${p.name}</strong>
        <div class="muted-count">${c}${p.price} • ${p.category}${p.options ? ` (${p.options})` : ""}</div>
      </div>
      <button class="link-btn danger" onclick="deleteAdminProduct(${p.id})">Delete</button>
    </div>
  `).join("");
}

async function deleteAdminProduct(id) {
  if (!confirm("Delete this product?")) return;
  products = products.filter((p) => p.id !== id);
  await pushCloudData();
  renderDashboardStats();
  renderAdminProducts();
}

function copyAdminLink() {
  const link = `${window.location.origin}${window.location.pathname}?admin=true`;
  navigator.clipboard?.writeText(link);
  alert("Admin link copied:\n" + link);
}

async function saveStoreSettings() {
  storeMeta.storeName = document.getElementById("setStoreName").value.trim() || storeMeta.storeName;
  storeMeta.whatsappNumber = document.getElementById("setWhatsapp").value.trim() || storeMeta.whatsappNumber;
  storeMeta.location = document.getElementById("setLocation").value.trim() || storeMeta.location;
  storeMeta.deliveryInfo = document.getElementById("setDeliveryInfo").value.trim() || storeMeta.deliveryInfo;
  storeMeta.returnPolicy = document.getElementById("setReturnPolicy").value.trim() || storeMeta.returnPolicy;

  applyStoreBranding();
  await pushCloudData();
  alert("Store settings saved!");
}

function renderAdminDelivery() {
  const box = document.getElementById("adminDeliveryList");
  box.innerHTML = deliveryZones.map((z, idx) => `
    <div class="admin-item-row">
      <span>${z.name}</span>
      <div style="display:flex; gap:8px; align-items:center;">
        <input type="number" value="${z.fee}" style="width:76px; padding:6px;" class="field-input" onchange="updateZoneFee(${idx}, this.value)" />
        <button class="link-btn danger" onclick="deleteDeliveryZone(${idx})">✕</button>
      </div>
    </div>
  `).join("");
}

async function updateZoneFee(idx, val) {
  deliveryZones[idx].fee = Number(val) || 0;
  await pushCloudData();
}

async function deleteDeliveryZone(idx) {
  deliveryZones.splice(idx, 1);
  await pushCloudData();
  renderAdminDelivery();
}

async function addDeliveryZonePrompt() {
  const name = prompt("Enter delivery area / city name:");
  if (!name) return;
  const fee = Number(prompt("Enter delivery fee (GH₵):", "30")) || 0;
  deliveryZones.push({ name: name.trim(), fee });
  await pushCloudData();
  renderAdminDelivery();
}

async function updateAdminCredentials() {
  const u = document.getElementById("newAdminUser").value.trim();
  const p = document.getElementById("newAdminPass").value;
  const pin = document.getElementById("newAdminPin").value.trim();

  if (!u && !p && !pin) {
    alert("Enter at least one field to update.");
    return;
  }
  if (u) adminAuth.userHash = await sha256(u.toLowerCase());
  if (p) {
    if (p.length < 4) return alert("Password must be 4+ characters.");
    adminAuth.passHash = await sha256(p);
  }
  if (pin) {
    if (!/^\d{4,6}$/.test(pin)) return alert("PIN must be 4–6 digits.");
    adminAuth.pinHash = await sha256(pin);
  }

  await pushCloudData();
  document.getElementById("newAdminUser").value = "";
  document.getElementById("newAdminPass").value = "";
  document.getElementById("newAdminPin").value = "";
  alert("Admin credentials updated!");
}

/* ================= NAVIGATION & INIT ================= */
function switchTab(tabName) {
  document.querySelectorAll(".tab-view").forEach((el) => el.classList.remove("active"));
  document.getElementById(`tab-${tabName}`)?.classList.add("active");
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  if (tabName === "saved") renderSavedTab();
  if (tabName === "cart") updateCartUI();
}

function switchAdminTab(tabName) {
  document.querySelectorAll(".admin-subview").forEach((el) => el.classList.add("hidden"));
  document.getElementById(`atab-${tabName}`)?.classList.remove("hidden");
  document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.atab === tabName);
  });
}

async function initStore() {
  await pullCloudData();
  applyStoreBranding();
  checkSecretAdminMode();
  renderBanners();
  setInterval(nextBanner, 4500);
  renderCategories();
  renderFeaturedGrid();
  renderShopGrid();
  renderReviews();
  populateDeliveryDropdown();
  updateCartUI();
}

initStore();
