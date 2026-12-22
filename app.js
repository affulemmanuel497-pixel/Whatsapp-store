let cart = JSON.parse(localStorage.getItem("ws_cart") || "[]");
let savedIds = JSON.parse(localStorage.getItem("ws_saved") || "[]");
let products = JSON.parse(localStorage.getItem("ws_products") || "null") || [...STORE_CONFIG.products];
let deliveryZones = JSON.parse(localStorage.getItem("ws_zones") || "null") || [...STORE_CONFIG.deliveryZones];
let orders = JSON.parse(localStorage.getItem("ws_orders") || "[]");
let storeMeta = JSON.parse(localStorage.getItem("ws_meta") || "null") || {
  storeName: STORE_CONFIG.storeName,
  whatsappNumber: STORE_CONFIG.whatsappNumber,
  location: STORE_CONFIG.location
};
let adminAuth = JSON.parse(localStorage.getItem("ws_auth") || "null") || {
  userHash: "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918",
  passHash: "03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4"
};
let activeCategory = "All";
let bannerIndex = 0;
let pendingImageBase64 = "";
let aiInitialized = false;

async function sha256(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function applyStoreBranding() {
  document.getElementById("storeName").textContent = storeMeta.storeName;
  document.getElementById("receiptStoreName").textContent = storeMeta.storeName;
  document.getElementById("brandLogo").textContent = storeMeta.storeName.charAt(0).toUpperCase();
  document.getElementById("welcomeText").textContent = STORE_CONFIG.welcomeText;
  document.getElementById("infoLocation").textContent = storeMeta.location;
  document.getElementById("infoDelivery").textContent = STORE_CONFIG.deliveryInfo;
  document.getElementById("infoReturn").textContent = STORE_CONFIG.returnPolicy;
}

async function initStore() {
  await pullCloudData();
  applyStoreBranding();
  checkSecretAdminMode();
  renderBanners();
  setInterval(nextBanner, 4500);
  renderCategories();
  renderDeliveryZones();
  renderReviews();
  renderHomeProducts();
  renderAllProducts();
  updateCartUI();
}

function checkSecretAdminMode() {
  if (new URLSearchParams(window.location.search).get("admin") === "true") {
    switchTab("account");
    if (sessionStorage.getItem("ws_logged_in") === "true") {
      showUnlockedDashboard();
    } else {
      document.getElementById("adminLoginCard").classList.remove("hidden");
    }
  }
}

async function handleAdminLogin() {
  const u = document.getElementById("loginUser").value.trim().toLowerCase();
  const p = document.getElementById("loginPass").value;
  if (!u || !p) { alert("Enter admin username and password."); return; }
  if ((await sha256(u)) === adminAuth.userHash && (await sha256(p)) === adminAuth.passHash) {
    sessionStorage.setItem("ws_logged_in", "true");
    document.getElementById("adminLoginCard").classList.add("hidden");
    showUnlockedDashboard();
  } else {
    alert("Invalid username or password.");
  }
}

function showUnlockedDashboard() {
  document.getElementById("adminDashboard").classList.remove("hidden");
  document.getElementById("setStoreName").value = storeMeta.storeName;
  document.getElementById("setWhatsapp").value = storeMeta.whatsappNumber;
  document.getElementById("setLocation").value = storeMeta.location;
  renderDashboardStats();
  renderAdminOrders();
  renderAdminDeliveryList();
  renderAdminProductList();
}

function logoutAdmin() {
  sessionStorage.removeItem("ws_logged_in");
  document.getElementById("adminDashboard").classList.add("hidden");
  document.getElementById("loginUser").value = "";
  document.getElementById("loginPass").value = "";
  document.getElementById("adminLoginCard").classList.remove("hidden");
}

async function saveStoreSettings() {
  const name = document.getElementById("setStoreName").value.trim();
  const wa = document.getElementById("setWhatsapp").value.trim().replace(/\+/g, "");
  const loc = document.getElementById("setLocation").value.trim();
  if (!name || !wa) { alert("Store name and WhatsApp number are required."); return; }
  storeMeta = { storeName: name, whatsappNumber: wa, location: loc || storeMeta.location };
  localStorage.setItem("ws_meta", JSON.stringify(storeMeta));
  applyStoreBranding();
  await pushCloudData();
  alert("Store settings updated!");
}

async function updateAdminCredentials() {
  const newU = document.getElementById("newAdminUser").value.trim().toLowerCase();
  const newP = document.getElementById("newAdminPass").value;
  if (!newU || newP.length < 4) { alert("Enter a username and a password (at least 4 characters)."); return; }
  adminAuth = { userHash: await sha256(newU), passHash: await sha256(newP) };
  localStorage.setItem("ws_auth", JSON.stringify(adminAuth));
  await pushCloudData();
  document.getElementById("newAdminUser").value = "";
  document.getElementById("newAdminPass").value = "";
  alert("Admin login updated!");
}

async function pullCloudData() {
  const { binId, apiKey } = STORE_CONFIG.cloudSync || {};
  if (!binId || !apiKey) return;
  try {
    const res = await fetch(`https://jsonbin.io{binId}/latest`, { headers: { "X-Master-Key": apiKey } });
    const data = await res.json();
    if (data.record) {
      if (data.record.products && data.record.products.length) products = data.record.products;
      if (data.record.deliveryZones && data.record.deliveryZones.length) deliveryZones = data.record.deliveryZones;
      if (data.record.orders) orders = data.record.orders;
      if (data.record.storeMeta) storeMeta = data.record.storeMeta;
      if (data.record.adminAuth) adminAuth = data.record.adminAuth;
      document.getElementById("syncStatus").textContent = "Cloud Live";
    }
  } catch (e) {}
}

async function pushCloudData() {
  localStorage.setItem("ws_products", JSON.stringify(products));
  localStorage.setItem("ws_zones", JSON.stringify(deliveryZones));
  localStorage.setItem("ws_orders", JSON.stringify(orders));
  localStorage.setItem("ws_meta", JSON.stringify(storeMeta));
  const { binId, apiKey } = STORE_CONFIG.cloudSync || {};
  if (!binId || !apiKey) return;
  try {
    await fetch(`https://jsonbin.io{binId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Master-Key": apiKey },
      body: JSON.stringify({ products, deliveryZones, orders, storeMeta, adminAuth })
    });
    document.getElementById("syncStatus").textContent = "Synced ✓";
  } catch (e) {}
}
function renderBanners() {
  const b = STORE_CONFIG.banners[bannerIndex];
  document.getElementById("promoTag").textContent = b.tag;
  document.getElementById("promoTitle").textContent = b.title;
  document.getElementById("promoSubtitle").textContent = b.subtitle;
  document.getElementById("promoBtn").textContent = b.cta;
  document.getElementById("bannerDots").innerHTML = STORE_CONFIG.banners.map((_, i) => `<span class="dot ${i === bannerIndex ? "active" : ""}"></span>`).join("");
}

function nextBanner() { bannerIndex = (bannerIndex + 1) % STORE_CONFIG.banners.length; renderBanners(); }
function applyBannerFilter() { selectCategory(STORE_CONFIG.banners[bannerIndex].filter); switchTab("shop"); }

function renderCategories() {
  document.getElementById("categoryRow").innerHTML = STORE_CONFIG.categories.map((c) => `<button class="cat-chip ${activeCategory === c.name ? "active" : ""}" onclick="selectCategory('${c.name}')"><div class="cat-circle">${c.icon}</div><span>${c.name}</span></button>`).join("");
  document.getElementById("shopCategoryPills").innerHTML = STORE_CONFIG.categories.map((c) => `<button class="pill-btn ${activeCategory === c.name ? "active" : ""}" onclick="selectCategory('${c.name}')">${c.icon} ${c.name}</button>`).join("");
}

function selectCategory(cat) { activeCategory = cat; renderCategories(); renderHomeProducts(); renderAllProducts(); }

function createProductCard(p) {
  const isSaved = savedIds.includes(p.id);
  const c = STORE_CONFIG.currency;
  const visual = p.image ? `<img src="${p.image}" class="prod-real-img" alt="${p.name}" />` : `<span>${p.emoji || "📦"}</span>`;
  return `<div class="prod-card"><div><div class="prod-thumb" onclick="openProductModal(${p.id})">${p.discount ? `<span class="discount-badge">${p.discount}</span>` : ""}<button class="save-heart" onclick="event.stopPropagation(); toggleSave(${p.id})">${isSaved ? "❤️" : "🤍"}</button>${visual}</div><div class="prod-title">${p.name}</div><div class="prod-meta"><div><span class="price-now">${c}${p.price}</span>${p.oldPrice ? `<span class="price-old">${c}${p.oldPrice}</span>` : ""}</div><span class="rating-txt">★ ${p.rating || "4.9"}</span></div></div><div class="card-btn-row"><button class="view-btn" onclick="openProductModal(${p.id})">View</button><button class="add-btn" onclick="addToCart(${p.id})">Add +</button></div></div>`;
}

function getFilteredProducts() {
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  return products.filter((p) => (activeCategory === "All" || p.category === activeCategory) && (p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)));
}

function renderHomeProducts() {
  const list = getFilteredProducts();
  document.getElementById("gridHeading").textContent = activeCategory === "All" ? "Best-Selling Products" : activeCategory;
  document.getElementById("resultCount").textContent = `${list.length} items`;
  document.getElementById("homeProductGrid").innerHTML = list.length ? list.map(createProductCard).join("") : `<div class="empty-state" style="grid-column:span 2">No matching products found.</div>`;
}

function renderAllProducts() {
  let list = [...getFilteredProducts()];
  const sort = document.getElementById("sortSelect").value;
  if (sort === "low") list.sort((a, b) => a.price - b.price);
  if (sort === "high") list.sort((a, b) => b.price - a.price);
  document.getElementById("shopProductGrid").innerHTML = list.length ? list.map(createProductCard).join("") : `<div class="empty-state" style="grid-column:span 2">No products in this category.</div>`;
}

function handleSearch() { renderHomeProducts(); renderAllProducts(); }
function renderReviews() { document.getElementById("reviewsList").innerHTML = STORE_CONFIG.reviews.map((r) => `<div class="review-item"><strong>${r.name} ⭐⭐⭐⭐⭐</strong><p>${r.text}</p></div>`).join(""); }

function toggleSave(id) {
  savedIds = savedIds.includes(id) ? savedIds.filter((i) => i !== id) : [...savedIds, id];
  localStorage.setItem("ws_saved", JSON.stringify(savedIds));
  renderHomeProducts(); renderAllProducts(); renderSavedTab();
}

function renderSavedTab() {
  const savedItems = products.filter((p) => savedIds.includes(p.id));
  document.getElementById("savedCount").textContent = `${savedItems.length} items`;
  document.getElementById("savedGrid").innerHTML = savedItems.length ? savedItems.map(createProductCard).join("") : `<div class="empty-state" style="grid-column:span 2">Tap the heart icon on any product to save it here.</div>`;
}

function addToCart(id) { const ex = cart.find((i) => i.id === id); if (ex) ex.qty += 1; else cart.push({ id, qty: 1 }); saveCart(); }
function changeQty(id, delta) { const item = cart.find((i) => i.id === id); if (!item) return; item.qty += delta; if (item.qty <= 0) cart = cart.filter((i) => i.id !== id); saveCart(); }
function clearCart() { cart = []; saveCart(); }
function saveCart() { localStorage.setItem("ws_cart", JSON.stringify(cart)); updateCartUI(); }

function renderDeliveryZones() {
  document.getElementById("deliverySelect").innerHTML = deliveryZones.map((z) => `<option value="${z.fee}">${z.name} (+${STORE_CONFIG.currency}${z.fee})</option>`).join("");
}

function updateCartUI() {
  const totalQty = cart.reduce((sum, i) => sum + i.qty, 0);
  document.getElementById("headerBadge").textContent = totalQty;
  const navDot = document.getElementById("navCartDot");
  navDot.textContent = totalQty;
  navDot.classList.toggle("hidden", totalQty === 0);

  const container = document.getElementById("cartItemsContainer");
  const checkoutBox = document.getElementById("checkoutBox");
  if (cart.length === 0) {
    container.innerHTML = `<div class="empty-state">Your cart is empty.<br><br><button class="promo-cta" onclick="switchTab('shop')">Browse Products</button></div>`;
    checkoutBox.classList.add("hidden");
    return;
  }

  checkoutBox.classList.remove("hidden");
  const now = new Date();
  document.getElementById("receiptDate").textContent = now.toLocaleDateString() + " • " + now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  container.innerHTML = cart.map((item) => {
    const p = products.find((prod) => prod.id === item.id);
    if (!p) return "";
    const thumb = p.image ? `<img src="${p.image}" class="prod-real-img" />` : p.emoji;
    return `<div class="cart-row"><div class="cart-left"><div class="cart-emoji">${thumb}</div><div><div style="font-size:13.5px;font-weight:700;color:#F8FAFC;">${p.name}</div><div style="font-size:12px;color:#94A3B8;">${STORE_CONFIG.currency}${p.price} each</div></div></div><div class="qty-controls"><button class="qty-btn" onclick="changeQty(${p.id}, -1)">-</button><span style="font-weight:700;font-size:13px;">${item.qty}</span><button class="qty-btn" onclick="changeQty(${p.id}, 1)">+</button></div></div>`;
  }).join("");

  updateCartTotals();
}

function updateCartTotals() {
  const c = STORE_CONFIG.currency;
  let subTotal = 0;
  document.getElementById("receiptLineItems").innerHTML = cart.map((item) => {
    const p = products.find((prod) => prod.id === item.id);
    if (!p) return "";
    const lineTotal = p.price * item.qty;
    subTotal += lineTotal;
    return `<div class="receipt-item-row"><span>${item.qty}x ${p.name.slice(0, 22)}</span><span>${c}${lineTotal.toFixed(2)}</span></div>`;
  }).join("");

  const delFee = Number(document.getElementById("deliverySelect").value || 0);
  document.getElementById("subTotalText").textContent = `${c}${subTotal.toFixed(2)}`;
  document.getElementById("delFeeText").textContent = `${c}${delFee.toFixed(2)}`;
  document.getElementById("grandTotalText").textContent = `${c}${(subTotal + delFee).toFixed(2)}`;
}

async function sendWhatsAppOrder() {
  if (cart.length === 0) return;
  const name = document.getElementById("custName").value.trim() || "Customer";
  const address = document.getElementById("custAddress").value.trim() || "Not specified";
  const note = document.getElementById("custNote").value.trim();
  const delSelect = document.getElementById("deliverySelect");
  const delLabel = delSelect.options[delSelect.selectedIndex].text;
  const delFee = Number(delSelect.value || 0);
  const c = STORE_CONFIG.currency;

  let subTotal = 0;
  const summaryParts = [];
  const itemLines = cart.map((item, idx) => {
    const p = products.find((prod) => prod.id === item.id);
    const lineTotal = p.price * item.qty;
    subTotal += lineTotal;
    summaryParts.push(`${p.name} (x${item.qty})`);
    return `${idx + 1}. ${p.name} x${item.qty} — ${c}${lineTotal.toFixed(2)}`;
  }).join("\n");

  const grandTotal = subTotal + delFee;

  // Log incoming order into Admin Dashboard
  orders.unshift({
    id: Date.now(),
    customer: name,
    location: address,
    items: summaryParts.join(", "),
    total: grandTotal,
    status: "Pending",
    date: new Date().toLocaleDateString()
  });
  await pushCloudData();

  const message = `🧾 *NEW ORDER - ${storeMeta.storeName}*\n------------------------------\n*Customer:* ${name}\n*Delivery:* ${delLabel}\n*Location:* ${address}\n${note ? `*Note:* ${note}\n` : ""}------------------------------\n${itemLines}\n------------------------------\nSubtotal: ${c}${subTotal.toFixed(2)}\nDelivery: ${c}${delFee.toFixed(2)}\n*TOTAL DUE: ${c}${grandTotal.toFixed(2)}*\n------------------------------\nKindly confirm availability to complete payment.`;
  window.location.href = `https://wa.me/${storeMeta.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

function openDirectWhatsApp() {
  const msg = `Hello ${storeMeta.storeName}! I visited your online store and would like to make an inquiry.`;
  window.location.href = `https://wa.me/${storeMeta.whatsappNumber}?text=${encodeURIComponent(msg)}`;
}

/* Dashboard Stats & Order Management */
function renderDashboardStats() {
  const c = STORE_CONFIG.currency;
  const revenue = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  document.getElementById("statOrders").textContent = orders.length;
  document.getElementById("statRevenue").textContent = `${c}${revenue}`;
  document.getElementById("statProducts").textContent = products.length;
}

function renderAdminOrders() {
  const box = document.getElementById("adminOrdersList");
  if (!orders.length) {
    box.innerHTML = `<p style="font-size:12.5px; color:#94A3B8;">No incoming orders yet. Orders submitted at checkout appear here automatically.</p>`;
    return;
  }
  box.innerHTML = orders.map((o) => `
    <div class="order-card-item">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
        <strong>${o.customer} • ${STORE_CONFIG.currency}${o.total}</strong>
        <span class="status-pill ${o.status === "Completed" ? "done" : ""}">${o.status}</span>
      </div>
      <div style="color:#CBD5E1; margin-bottom:4px;">${o.items}</div>
      <div style="color:#94A3B8; font-size:11.5px; margin-bottom:6px;">📍 ${o.location} (${o.date})</div>
      <div style="display:flex; gap:12px;">
        <button class="link-btn" onclick="toggleOrderStatus(${o.id})">${o.status === "Pending" ? "✓ Mark Completed" : "↺ Set Pending"}</button>
        <button class="link-btn danger" onclick="deleteOrder(${o.id})">Delete</button>
      </div>
    </div>`).join("");
}

async function toggleOrderStatus(id) {
  const ord = orders.find((o) => o.id === id);
  if (!ord) return;
  ord.status = ord.status === "Pending" ? "Completed" : "Pending";
  await pushCloudData();
  renderAdminOrders();
}

async function deleteOrder(id) {
  orders = orders.filter((o) => o.id !== id);
  await pushCloudData();
  renderDashboardStats();
  renderAdminOrders();
}

function openProductModal(id) {
  const p = products.find((prod) => prod.id === id);
  if (!p) return;
  const c = STORE_CONFIG.currency;
  document.getElementById("modalEmoji").innerHTML = p.image ? `<img src="${p.image}" class="prod-real-img" />` : p.emoji;
  document.getElementById("modalTitle").textContent = p.name;
  document.getElementById("modalPrice").textContent = `${c}${p.price}`;
  document.getElementById("modalOldPrice").textContent = p.oldPrice ? `${c}${p.oldPrice}` : "";
  document.getElementById("modalDesc").textContent = p.desc;
  document.getElementById("modalBadge").textContent = p.discount || p.category;
  document.getElementById("modalSaveBtn").onclick = () => { toggleSave(p.id); hideProductModal(); };
  document.getElementById("modalAddBtn").onclick = () => { addToCart(p.id); hideProductModal(); };
  document.getElementById("productModal").classList.remove("hidden");
}

function hideProductModal() { document.getElementById("productModal").classList.add("hidden"); }
function closeModal(e) { if (e.target.id === "productModal") hideProductModal(); }

function previewUploadImage(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement("canvas");
      const maxW = 400;
      canvas.width = maxW;
      canvas.height = img.height * (maxW / img.width);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      pendingImageBase64 = canvas.toDataURL("image/jpeg", 0.72);
      const preview = document.getElementById("uploadPreview");
      preview.src = pendingImageBase64;
      preview.classList.remove("hidden");
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function addRealProduct() {
  const name = document.getElementById("adminName").value.trim();
  const price = Number(document.getElementById("adminPrice").value);
  const oldPrice = Number(document.getElementById("adminOldPrice").value) || null;
  const category = document.getElementById("adminCat").value;
  const desc = document.getElementById("adminDesc").value.trim() || "Available for fast delivery.";
  if (!name || !price) { alert("Enter product name and price."); return; }

  const discount = oldPrice && oldPrice > price ? `${Math.round(((oldPrice - price) / oldPrice) * 100)}% OFF` : "";
  products.unshift({ id: Date.now(), name, category, price, oldPrice, discount, rating: "5.0", emoji: category === "Jerseys" ? "👕" : category === "Sneakers" ? "👟" : "📦", image: pendingImageBase64 || "", desc });

  await pushCloudData();
  pendingImageBase64 = "";
  document.getElementById("prodImageInput").value = "";
  document.getElementById("uploadPreview").classList.add("hidden");
  document.getElementById("adminName").value = "";
  document.getElementById("adminPrice").value = "";
  document.getElementById("adminOldPrice").value = "";
  document.getElementById("adminDesc").value = "";
  renderHomeProducts(); renderAllProducts(); renderDashboardStats(); renderAdminProductList();
  alert("Product published to store!");
}

async function deleteProduct(id) { products = products.filter((p) => p.id !== id); await pushCloudData(); renderHomeProducts(); renderAllProducts(); renderDashboardStats(); renderAdminProductList(); }

function renderAdminProductList() {
  document.getElementById("adminProductList").innerHTML = products.map((p) => `<div class="admin-item-row"><span><strong>${p.name}</strong> (${STORE_CONFIG.currency}${p.price})</span><button class="link-btn danger" onclick="deleteProduct(${p.id})">Delete</button></div>`).join("");
}

function renderAdminDeliveryList() {
  document.getElementById("adminDeliveryList").innerHTML = deliveryZones.map((z, idx) => `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px;"><span style="font-size:12.5px; flex:1;">${z.name}</span><input type="number" id="zoneFee_${idx}" value="${z.fee}" class="text-field" style="width:90px; margin:0; padding:6px 8px;" /></div>`).join("");
}

async function saveDeliveryFees() {
  deliveryZones.forEach((z, idx) => { const val = Number(document.getElementById(`zoneFee_${idx}`).value); if (!isNaN(val)) z.fee = val; });
  await pushCloudData(); renderDeliveryZones(); updateCartTotals();
  alert("Delivery fees updated!");
}

function copySecretAdminLink() {
  navigator.clipboard.writeText(`${window.location.origin + window.location.pathname}?admin=true`);
  alert("Admin Login Link copied!");
}

function openFullAiPage() {
  document.getElementById("aiFullPage").classList.remove("hidden");
  if (!aiInitialized) {
    aiInitialized = true;
    appendAiBubble(`Hi! 👋 Welcome to <b>${storeMeta.storeName}</b>. Ask me about product prices, delivery fees, or how to order!`, "bot");
  }
}

function closeFullAiPage() { document.getElementById("aiFullPage").classList.add("hidden"); }
function askQuickAi(text) { document.getElementById("aiUserInput").value = text; sendAiMessage(); }

function sendAiMessage() {
  const input = document.getElementById("aiUserInput");
  const q = input.value.trim();
  if (!q) return;
  appendAiBubble(q, "user");
  input.value = "";
  setTimeout(() => appendAiBubble(generateStoreAiReply(q.toLowerCase()), "bot"), 250);
}

function appendAiBubble(text, sender) {
  const box = document.getElementById("aiMessages");
  const div = document.createElement("div");
  div.className = `ai-msg ${sender}`;
  div.innerHTML = text.replace(/\n/g, "<br>");
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function generateStoreAiReply(q) {
  const c = STORE_CONFIG.currency;
  if (q.includes("deliver") || q.includes("shipping") || q.includes("fee") || q.includes("rider")) return `Here are our current delivery rates:\n${deliveryZones.map((z) => `• ${z.name}: <b>${c}${z.fee}</b>`).join("\n")}\n\n${STORE_CONFIG.deliveryInfo}`;
  if (q.includes("where") || q.includes("locat") || q.includes("shop") || q.includes("address")) return `📍 We operate in <b>${storeMeta.location}</b>. ${STORE_CONFIG.deliveryInfo}`;
  if (q.includes("order") || q.includes("buy") || q.includes("pay") || q.includes("momo")) return `Ordering is super easy:\n1. Tap <b>Add +</b> on any item.\n2. Open the <b>Cart</b> tab to see your receipt.\n3. Enter your location & tap <b>Send Receipt to WhatsApp</b> to confirm and pay!`;
  const matched = products.filter((p) => q.includes(p.name.toLowerCase()) || p.name.toLowerCase().split(" ").some((w) => w.length > 3 && q.includes(w)) || q.includes(p.category.toLowerCase()));
  if (matched.length > 0) return `Here is what we have in stock:\n${matched.slice(0, 3).map((p) => `• <b>${p.name}</b> — ${c}${p.price} (${p.desc})`).join("\n")}\n\nTap <b>Add +</b> on the item to add it to your cart!`;
  if (q.includes("product") || q.includes("have") || q.includes("list") || q.includes("price") || q.includes("all")) return `We currently have <b>${products.length} items</b> available, including:\n${products.slice(0, 4).map((p) => `• ${p.name}: <b>${c}${p.price}</b>`).join("\n")}\n\nType any item name to check details!`;
  return `I can help with prices, delivery fees, or product availability! Or <span style="color:#4ADE80;text-decoration:underline;cursor:pointer;" onclick="openDirectWhatsApp()">tap here to chat with our human team on WhatsApp</span>.`;
}

function switchTab(tabName) {
  document.querySelectorAll(".tab-view").forEach((el) => el.classList.remove("active"));
  document.getElementById(`tab-${tabName}`).classList.add("active");
  document.querySelectorAll(".nav-item").forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabName));
  if (tabName === "saved") renderSavedTab();
  if (tabName === "cart") updateCartUI();
}

initStore();
