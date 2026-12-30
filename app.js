// ==================== STATE & STORAGE ====================
const STORAGE_KEYS = {
  settings: 'brk_settings_v1',
  areas: 'brk_areas_v1',
  products: 'brk_products_v5',
  coupons: 'brk_coupons_v1',
  cart: 'brk_cart_v1',
  favorites: 'brk_favorites_v1',
  orders: 'brk_orders_v1',
  selectedArea: 'brk_selected_area_v1',
  officialLocation: 'brk_official_location_v1',
  coupon: 'brk_coupon_v1'
};

let state = {
  settings: loadJSON(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
  areas: loadJSON(STORAGE_KEYS.areas, DEFAULT_AREAS),
  products: loadJSON(STORAGE_KEYS.products, DEFAULT_PRODUCTS),
  coupons: loadJSON(STORAGE_KEYS.coupons, DEFAULT_COUPONS),
  cart: loadJSON(STORAGE_KEYS.cart, []),
  favorites: loadJSON(STORAGE_KEYS.favorites, []),
  orders: loadJSON(STORAGE_KEYS.orders, []),
  selectedAreaId: localStorage.getItem(STORAGE_KEYS.selectedArea) || DEFAULT_AREAS[0].id,
  officialLocation: loadJSON(STORAGE_KEYS.officialLocation, null),
  checkoutGps: null,
  couponCode: localStorage.getItem(STORAGE_KEYS.coupon) || '',
  activeCategory: 'all',
  catTabSelected: 'vegetables',
  searchQuery: '',
  selectedUnits: {}, // productId -> optionIndex
  currentView: 'home',
  adminUnlocked: false,
  adminTab: 'dashboard',
  heroIndex: 0,
  heroTimer: null,
  selectedPayMethod: 'cash'
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return structuredCloneSafe(fallback);
    const parsed = JSON.parse(raw);
    return parsed ?? structuredCloneSafe(fallback);
  } catch {
    return structuredCloneSafe(fallback);
  }
}

function saveJSON(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {
    console.warn('Storage error:', e);
  }
}

function structuredCloneSafe(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// ==================== INITIALIZATION ====================
let deferredInstallPrompt = null;
let orderBroadcast = null;

document.addEventListener('DOMContentLoaded', () => {
  initServiceWorker();
  setupLiveSync();
  fetchCloudCatalog();
  setupInstallPrompt();
  applyBrandSettings();
  renderCategoryBoard();
  renderDeals();
  renderProducts();
  updateCartUI();
  updateOrdersBadge();
  startHeroSlider();
  setupHeroSwipe();
  setupSearch();
  populateAreaSelects();
});

async function fetchCloudCatalog() {
  const fbUrl = (state.settings.firebaseUrl || DEFAULT_SETTINGS.firebaseUrl || '').trim().replace(/\/$/, '');
  if (!fbUrl) return;
  try {
    const [pRes, sRes, aRes, cRes] = await Promise.all([
      fetch(`${fbUrl}/products.json`).then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch(`${fbUrl}/settings.json`).then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch(`${fbUrl}/areas.json`).then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch(`${fbUrl}/coupons.json`).then((r) => r.ok ? r.json() : null).catch(() => null)
    ]);
    if (Array.isArray(pRes) && pRes.length > 0) { state.products = pRes; saveJSON(STORAGE_KEYS.products, pRes); }
    if (sRes && sRes.storeName) { state.settings = { ...state.settings, ...sRes }; saveJSON(STORAGE_KEYS.settings, state.settings); }
    if (Array.isArray(aRes) && aRes.length > 0) { state.areas = aRes; saveJSON(STORAGE_KEYS.areas, aRes); }
    if (Array.isArray(cRes) && cRes.length > 0) { state.coupons = cRes; saveJSON(STORAGE_KEYS.coupons, cRes); }
    applyBrandSettings();
    populateAreaSelects();
    renderDeals();
    renderProducts();
    if (state.currentView === 'categories') renderCategoriesView();
  } catch {}
}

function setupLiveSync() {
  if ('BroadcastChannel' in window) {
    orderBroadcast = new BroadcastChannel('asowak_elbarka_orders');
    orderBroadcast.onmessage = (e) => {
      if (e.data?.type === 'DATA_UPDATED') syncStoreFromStorage();
    };
  }
  window.addEventListener('storage', (e) => {
    if (
      e.key === STORAGE_KEYS.products ||
      e.key === STORAGE_KEYS.settings ||
      e.key === STORAGE_KEYS.areas ||
      e.key === STORAGE_KEYS.orders ||
      e.key === STORAGE_KEYS.coupons
    ) {
      syncStoreFromStorage();
    }
  });
}

function syncStoreFromStorage() {
  state.settings = loadJSON(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  state.areas = loadJSON(STORAGE_KEYS.areas, DEFAULT_AREAS);
  state.products = loadJSON(STORAGE_KEYS.products, DEFAULT_PRODUCTS);
  state.coupons = loadJSON(STORAGE_KEYS.coupons, DEFAULT_COUPONS);
  state.orders = loadJSON(STORAGE_KEYS.orders, []);
  applyBrandSettings();
  populateAreaSelects();
  renderDeals();
  renderCategoryBoard();
  renderProducts();
  if (state.currentView === 'favorites') renderFavorites();
  if (state.currentView === 'orders') renderOrdersView();
  updateOrdersBadge();
}

function setupInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });
}

function triggerAppInstall(platform) {
  if (platform === 'android' && deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.finally(() => {
      deferredInstallPrompt = null;
    });
    return;
  }

  const titleEl = document.getElementById('installModalTitle');
  const bodyEl = document.getElementById('installModalBody');

  if (platform === 'ios') {
    titleEl.textContent = '🍎 تثبيت تطبيق أسواق البركة على آيفون (iOS)';
    bodyEl.innerHTML = `
      <p style="margin-top:0;font-size:0.86rem;color:var(--text-muted);">
        تقدر تنزّل تطبيق <strong>${escapeHtml(state.settings.storeName)}</strong> بأيقونته على شاشة الآيفون في ثوانٍ:
      </p>
      <div class="install-step"><span class="step-num">1</span><div>افتح رابط الموقع من متصفح <strong>Safari</strong> على الآيفون.</div></div>
      <div class="install-step"><span class="step-num">2</span><div>اضغط على زر <strong>المشاركة (Share ⬆️)</strong> في أسفل الشاشة.</div></div>
      <div class="install-step"><span class="step-num">3</span><div>اختار <strong>"إضافة إلى الصفحة الرئيسية" (Add to Home Screen ➕)</strong> ثم اضغط <strong>إضافة</strong>.</div></div>
      <div class="pay-info-box" style="margin-top:10px;">
        ✅ هيظهر التطبيق فوراً بأيقونة أسواق البركة على الشاشة الرئيسية ويفتح بدون شريط المتصفح زي أي تطبيق!
      </div>
    `;
  } else {
    titleEl.textContent = '🤖 تثبيت تطبيق أسواق البركة على أندرويد (Android)';
    bodyEl.innerHTML = `
      <p style="margin-top:0;font-size:0.86rem;color:var(--text-muted);">
        تقدر تنزّل تطبيق <strong>${escapeHtml(state.settings.storeName)}</strong> مباشرة على موبايلك الأندرويد:
      </p>
      <div class="install-step"><span class="step-num">1</span><div>افتح رابط الموقع من متصفح <strong>Google Chrome</strong>.</div></div>
      <div class="install-step"><span class="step-num">2</span><div>اضغط على زر القائمة <strong>(⋮)</strong> أعلى الشاشة.</div></div>
      <div class="install-step"><span class="step-num">3</span><div>اختار <strong>"تثبيت التطبيق" (Install App)</strong> أو <strong>"إضافة إلى الشاشة الرئيسية"</strong>.</div></div>
      <div class="pay-info-box" style="margin-top:10px;">
        💡 ملحوظة: عشان زر التثبيت التلقائي يشتغل عند كل العملاء، ارفع ملفات الموقع على رابط HTTPS مجاني (زي Netlify أو GitHub Pages).
      </div>
    `;
  }
  openModal('installAppModal');
}

function initServiceWorker() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshing) return;
    refreshing = true;
    window.location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch(() => {});
}

function applyBrandSettings() {
  const s = state.settings;
  document.title = `${s.storeName} | ${s.tagline}`;
  document.getElementById('headerStoreName').textContent = s.storeName;
  document.getElementById('footerStoreName').textContent = s.storeName;
  document.getElementById('footerStoreAddress').textContent = s.address;
  document.getElementById('footerPhone').textContent = s.displayPhone;
  const stripEl = document.getElementById('stripFreeShip');
  if (stripEl) stripEl.textContent = `${s.freeShipThreshold} ${s.currency}`;

  const branches = Array.isArray(s.branches) && s.branches.length ? s.branches : DEFAULT_SETTINGS.branches;
  const lbl = document.getElementById('selectedAreaLabel');
  const eta = document.getElementById('selectedAreaEta');
  if (lbl) lbl.textContent = `فروعنا (${branches.length})`;
  if (eta) eta.textContent = 'عرض';

  const socBox = document.getElementById('footerSocialLinks');
  if (socBox) {
    const links = s.socialLinks || {};
    const html = [];
    if (links.facebook) html.push(`<a href="${escapeHtml(links.facebook)}" target="_blank" rel="noopener">📘 صفحتنا على فيسبوك</a>`);
    if (links.whatsappGroup) html.push(`<a href="${escapeHtml(links.whatsappGroup)}" target="_blank" rel="noopener">💬 جروب الواتساب</a>`);
    if (links.instagram) html.push(`<a href="${escapeHtml(links.instagram)}" target="_blank" rel="noopener">📸 إنستجرام</a>`);
    socBox.innerHTML = html.join('');
  }

  const heroTitleEl = document.getElementById('heroTitleText');
  if (heroTitleEl && s.heroTitle) heroTitleEl.textContent = s.heroTitle;
  const heroSubEl = document.getElementById('heroSubtitleText');
  if (heroSubEl && s.heroSubtitle) heroSubEl.textContent = s.heroSubtitle;

  const closedBanner = document.getElementById('storeClosedBanner');
  if (closedBanner) {
    const isClosed = s.storeOpen === false;
    closedBanner.classList.toggle('hidden', !isClosed);
    if (isClosed) {
      closedBanner.textContent = `🔴 ${s.closedMessage || 'المحل مغلق حالياً لاستقبال الطلبات. نعود للعمل قريباً!'}`;
    }
  }
  updateSelectedAreaPill();
}

function getSelectedArea() {
  return state.areas.find((a) => a.id === state.selectedAreaId) || state.areas[0];
}

function updateSelectedAreaPill() {
  const branches = Array.isArray(state.settings.branches) && state.settings.branches.length
    ? state.settings.branches
    : DEFAULT_SETTINGS.branches;
  const lbl = document.getElementById('selectedAreaLabel');
  const eta = document.getElementById('selectedAreaEta');
  if (lbl) lbl.textContent = `فروعنا (${branches.length})`;
  if (eta) eta.textContent = 'عرض';
}

// ==================== HERO SLIDER ====================
function startHeroSlider() {
  if (state.heroTimer) clearInterval(state.heroTimer);
  const count = document.querySelectorAll('#heroSlider .hero-slide').length || 2;
  state.heroTimer = setInterval(() => {
    goHeroSlide((state.heroIndex + 1) % count);
  }, 5500);
}

function goHeroSlide(idx) {
  const slides = document.querySelectorAll('#heroSlider .hero-slide');
  const dots = document.querySelectorAll('#heroDots .hero-dot');
  if (!slides.length) return;
  const total = slides.length;
  state.heroIndex = ((idx % total) + total) % total;
  slides.forEach((s, i) => {
    s.style.transform = '';
    s.style.transition = '';
    s.classList.toggle('active', i === state.heroIndex);
  });
  dots.forEach((d, i) => d.classList.toggle('active', i === state.heroIndex));
}

function setupHeroSwipe() {
  const slider = document.getElementById('heroSlider');
  if (!slider) return;

  let startX = 0;
  let startY = 0;
  let deltaX = 0;
  let dragging = false;
  let isHorizontal = null;

  const getActiveSlide = () => slider.querySelector('.hero-slide.active');

  const onStart = (x, y) => {
    startX = x;
    startY = y;
    deltaX = 0;
    dragging = true;
    isHorizontal = null;
    if (state.heroTimer) clearInterval(state.heroTimer);
    const active = getActiveSlide();
    if (active) active.style.transition = 'none';
  };

  const onMove = (x, y, e) => {
    if (!dragging) return;
    const dx = x - startX;
    const dy = y - startY;
    if (isHorizontal === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      isHorizontal = Math.abs(dx) > Math.abs(dy);
    }
    if (!isHorizontal) return;
    if (e && e.cancelable) e.preventDefault();
    deltaX = dx;
    const active = getActiveSlide();
    if (active) {
      active.style.transform = `translateX(${dx * 0.65}px)`;
    }
  };

  const onEnd = () => {
    if (!dragging) return;
    dragging = false;
    const active = getActiveSlide();
    const threshold = 45;
    if (isHorizontal && Math.abs(deltaX) >= threshold) {
      // RTL natural swipe: swipe right -> next slide, swipe left -> previous slide
      if (deltaX > 0) goHeroSlide(state.heroIndex + 1);
      else goHeroSlide(state.heroIndex - 1);
    } else if (active) {
      active.style.transition = 'transform 0.25s ease';
      active.style.transform = 'translateX(0)';
    }
    deltaX = 0;
    isHorizontal = null;
    startHeroSlider();
  };

  // Touch events (mobile)
  slider.addEventListener('touchstart', (e) => {
    if (e.target.closest('button, a')) return;
    const t = e.touches[0];
    onStart(t.clientX, t.clientY);
  }, { passive: true });
  slider.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    onMove(t.clientX, t.clientY, e);
  }, { passive: false });
  slider.addEventListener('touchend', onEnd, { passive: true });
  slider.addEventListener('touchcancel', onEnd, { passive: true });

  // Mouse drag events (desktop)
  slider.addEventListener('mousedown', (e) => {
    if (e.target.closest('button, a')) return;
    onStart(e.clientX, e.clientY);
  });
  window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY, e));
  window.addEventListener('mouseup', onEnd);
}

function scrollToProducts() {
  const el = document.getElementById('productsAnchor');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ==================== SEARCH ====================
function setupSearch() {
  const input = document.getElementById('searchInput');
  const clearBtn = document.getElementById('clearSearchBtn');
  input.addEventListener('input', () => {
    state.searchQuery = input.value.trim();
    clearBtn.classList.toggle('hidden', !state.searchQuery);
    if (state.searchQuery && state.currentView !== 'home') {
      switchView('home');
      return;
    }
    renderProducts();
  });
}

function clearSearch() {
  const input = document.getElementById('searchInput');
  input.value = '';
  state.searchQuery = '';
  document.getElementById('clearSearchBtn').classList.add('hidden');
  renderProducts();
}

// ==================== VIEWS & NAVIGATION ====================
function switchView(viewName) {
  state.currentView = viewName;
  document.querySelectorAll('.app-view').forEach((v) => v.classList.add('hidden'));
  document.getElementById(`view-${viewName}`).classList.remove('hidden');

  document.querySelectorAll('.nav-link-btn, .bnav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  if (viewName === 'categories') {
    renderCategoriesView();
  }
  if (viewName === 'favorites') renderFavorites();
  if (viewName === 'orders') renderOrdersView();
  if (viewName === 'profile') renderProfileView();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==================== CATEGORIES & FILTERING ====================
function renderCategories() {
  const bar = document.getElementById('categoriesBar');
  if (!bar) return;
  bar.innerHTML = CATEGORIES.map((c) => {
    const active = state.activeCategory === c.id ? 'active' : '';
    return `
      <button class="cat-chip ${active}" onclick="filterByCategory('${c.id}')">
        <span class="cat-emoji">${c.emoji}</span>
        <span>${c.name}</span>
      </button>
    `;
  }).join('');
}

function renderCategoryBoard() {
  const grid = document.getElementById('deptGrid');
  if (!grid) return;
  const cats = CATEGORIES.filter((c) => c.id !== 'all');
  grid.innerHTML = cats.map((c) => {
    const count = state.products.filter((p) => p.category === c.id).length;
    const active = state.activeCategory === c.id ? 'active' : '';
    return `
      <button class="dept-card ${active}" onclick="filterByCategory('${c.id}')">
        <span class="dept-emoji">${c.emoji}</span>
        <h3>${c.name}</h3>
        <p>${count} منتج</p>
      </button>
    `;
  }).join('');
  renderCategories();
}

function openCategoryTab(catId = 'vegetables') {
  state.catTabSelected = catId;
  switchView('categories');
}

function renderCategoriesView() {
  const bar = document.getElementById('catPageBar');
  const grid = document.getElementById('catPageGrid');
  const label = document.getElementById('catPageCountLabel');
  if (!bar || !grid) return;

  const orderedCats = CATEGORIES.filter((c) => c.id !== 'all');
  if (!orderedCats.some((c) => c.id === state.catTabSelected)) {
    state.catTabSelected = 'vegetables';
  }

  bar.innerHTML = orderedCats
    .map((c) => {
      const active = state.catTabSelected === c.id ? 'active' : '';
      const count = state.products.filter((p) => p.category === c.id).length;
      const bgStyle = c.image ? `background-image: url('${c.image}');` : '';
      return `
        <button class="cat-banner-card ${active}" style="${bgStyle}" onclick="state.catTabSelected='${c.id}'; renderCategoriesView();">
          <strong>${c.name}</strong>
          <small>${count} صنف متاح</small>
        </button>
      `;
    })
    .join('');

  let list = state.products.filter((p) => p.category === state.catTabSelected);
  const sort = document.getElementById('catPageSort')?.value || 'featured';
  if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
  else if (sort === 'discount') list.sort((a, b) => getDiscountPct(b) - getDiscountPct(a));
  else list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

  label.textContent = `${getCategoryName(state.catTabSelected)} (${list.length} منتج)`;

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-emoji">🧺</div>
        <h3>لا توجد منتجات في هذا القسم حالياً</h3>
      </div>
    `;
    return;
  }
  grid.innerHTML = list.map(renderProductCard).join('');
}

function filterByCategory(catId) {
  state.activeCategory = catId;
  if (state.currentView !== 'categories') {
    switchView('categories');
    return;
  }
  renderCategoryBoard();
  renderProducts();
  const el = document.getElementById('productsAnchor');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetFilters() {
  state.activeCategory = 'all';
  state.searchQuery = '';
  document.getElementById('searchInput').value = '';
  document.getElementById('clearSearchBtn').classList.add('hidden');
  document.getElementById('sortSelect').value = 'featured';
  renderCategoryBoard();
  renderProducts();
}

function getFilteredProducts() {
  let list = [...state.products];

  if (state.activeCategory !== 'all') {
    list = list.filter((p) => p.category === state.activeCategory);
  }

  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.desc || '').toLowerCase().includes(q) ||
        getCategoryName(p.category).toLowerCase().includes(q)
    );
  }

  const sort = document.getElementById('sortSelect')?.value || 'featured';
  if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
  else if (sort === 'discount') {
    list.sort((a, b) => getDiscountPct(b) - getDiscountPct(a));
  } else {
    list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  }

  return list;
}

function getCategoryName(id) {
  return CATEGORIES.find((c) => c.id === id)?.name || 'منتجات';
}

function getDiscountPct(p) {
  if (!p.oldPrice || p.oldPrice <= p.price) return 0;
  return Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100);
}

// ==================== PRODUCT RENDERING ====================
function getUnitOptions(p) {
  if (Array.isArray(p.unitOptions) && p.unitOptions.length > 0) return p.unitOptions;
  return [{ label: p.unit || 'كيلو', multiplier: 1 }];
}

function getActiveUnit(p) {
  const opts = getUnitOptions(p);
  const idx = state.selectedUnits[p.id] ?? 0;
  return opts[Math.min(idx, opts.length - 1)];
}

function getUnitPrice(p, opt) {
  return Math.round(p.price * opt.multiplier * 2) / 2;
}

function getUnitOldPrice(p, opt) {
  if (!p.oldPrice || p.oldPrice <= p.price) return 0;
  return Math.round(p.oldPrice * opt.multiplier * 2) / 2;
}

function renderMediaHTML(p) {
  if (p.image) {
    return `
      <img src="${p.image}" alt="${escapeHtml(p.name)}" loading="lazy"
        onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
      <span class="emoji-fallback" style="display:none;align-items:center;justify-content:center;width:100%;height:100%;">${p.emoji || '🥬'}</span>
    `;
  }
  return `<span class="emoji-fallback">${p.emoji || '🥬'}</span>`;
}

function renderProductCard(p) {
  const opts = getUnitOptions(p);
  const activeIdx = state.selectedUnits[p.id] ?? 0;
  const activeUnit = opts[Math.min(activeIdx, opts.length - 1)];
  const price = getUnitPrice(p, activeUnit);
  const oldPrice = getUnitOldPrice(p, activeUnit);
  const disc = getDiscountPct(p);
  const isFav = state.favorites.includes(p.id);
  const cartKey = `${p.id}__${activeUnit.label}`;
  const cartItem = state.cart.find((item) => item.key === cartKey);

  const badges = [];
  if (!p.inStock) badges.push(`<span class="p-badge soldout">نفذت الكمية</span>`);
  else {
    if (disc > 0) badges.push(`<span class="p-badge sale">خصم ${disc}%</span>`);
    if (p.badge) badges.push(`<span class="p-badge fresh">${escapeHtml(p.badge)}</span>`);
  }

  const unitPillsHTML =
    opts.length > 1
      ? `<div class="unit-pills">
          ${opts
            .map(
              (o, i) => `
              <button class="unit-pill ${i === activeIdx ? 'active' : ''}"
                onclick="selectUnit('${p.id}', ${i}, event)">${escapeHtml(o.label)}</button>`
            )
            .join('')}
         </div>`
      : `<div class="product-unit">الوحدة: ${escapeHtml(activeUnit.label)}</div>`;

  const actionHTML = !p.inStock
    ? `<button class="add-btn" disabled>غير متوفر</button>`
    : cartItem
    ? `<div class="qty-stepper">
         <button onclick="updateCartQty('${cartKey}', 1, event)" aria-label="زيادة">+</button>
         <span class="qty-val">${cartItem.qty}</span>
         <button onclick="updateCartQty('${cartKey}', -1, event)" aria-label="تقليل">−</button>
       </div>`
    : `<button class="add-btn" onclick="addToCart('${p.id}', ${activeIdx}, event)">+ أضف</button>`;

  return `
    <article class="product-card ${!p.inStock ? 'out-of-stock' : ''}">
      <div class="product-media cat-bg-${p.category}" onclick="openProductModal('${p.id}')">
        <div class="product-badges">${badges.join('')}</div>
        <button class="fav-btn ${isFav ? 'active' : ''}" onclick="toggleFavorite('${p.id}', event)" aria-label="إضافة للمفضلة">
          ${isFav ? '❤️' : '🤍'}
        </button>
        ${renderMediaHTML(p)}
      </div>
      <div class="product-body">
        <span class="product-cat-label">${getCategoryName(p.category)}</span>
        <h4 class="product-name" onclick="openProductModal('${p.id}')">${escapeHtml(p.name)}</h4>
        ${unitPillsHTML}
        <div class="product-footer">
          <div class="price-box">
            <span class="price-now">${formatMoney(price)} <small>${state.settings.currency}</small></span>
            ${oldPrice ? `<span class="price-old">${formatMoney(oldPrice)} ${state.settings.currency}</span>` : ''}
          </div>
          ${actionHTML}
        </div>
      </div>
    </article>
  `;
}

function renderDeals() {
  const scroll = document.getElementById('dealsScroll');
  const section = document.getElementById('dealsSection');
  const deals = state.products.filter((p) => p.inStock && (getDiscountPct(p) >= 12 || p.featured));
  if (deals.length === 0) {
    section.classList.add('hidden');
    return;
  }
  section.classList.remove('hidden');
  scroll.innerHTML = deals.slice(0, 8).map(renderProductCard).join('');
}

function renderProducts() {
  const grid = document.getElementById('productsGrid');
  const list = getFilteredProducts();
  const label = document.getElementById('productsCountLabel');
  const resetBtn = document.getElementById('resetFiltersBtn');

  const isFiltered = state.activeCategory !== 'all' || state.searchQuery !== '';
  resetBtn.classList.toggle('hidden', !isFiltered);

  if (state.searchQuery) {
    label.textContent = `نتائج البحث عن "${state.searchQuery}" (${list.length} منتج)`;
  } else {
    label.textContent = `${getCategoryName(state.activeCategory)} (${list.length} منتج متاح)`;
  }

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-emoji">🔍</div>
        <h3>مفيش منتجات مطابقة لبحثك</h3>
        <p>جرب تبحث بكلمة تانية أو تصفح كل الأقسام.</p>
        <button class="btn btn-primary" onclick="resetFilters()">عرض كل المنتجات</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = list.map(renderProductCard).join('');
}

function renderFavorites() {
  const grid = document.getElementById('favoritesGrid');
  const favProducts = state.products.filter((p) => state.favorites.includes(p.id));
  if (favProducts.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-emoji">💚</div>
        <h3>قائمة المفضلة فاضية</h3>
        <p>اضغط على القلب جنب أي صنف بتطلبه كتير عشان توصله بسرعة بعد كده.</p>
        <button class="btn btn-primary" onclick="switchView('categories')">تصفح الأقسام</button>
      </div>
    `;
    return;
  }
  grid.innerHTML = favProducts.map(renderProductCard).join('');
}

function selectUnit(productId, idx, event) {
  if (event) event.stopPropagation();
  state.selectedUnits[productId] = idx;
  renderDeals();
  renderProducts();
  if (state.currentView === 'categories') renderCategoriesView();
  if (state.currentView === 'favorites') renderFavorites();
}

function toggleFavorite(productId, event) {
  if (event) event.stopPropagation();
  const i = state.favorites.indexOf(productId);
  if (i >= 0) {
    state.favorites.splice(i, 1);
    showToast('تمت الإزالة من المفضلة');
  } else {
    state.favorites.push(productId);
    showToast('❤️ تمت الإضافة للمفضلة');
  }
  saveJSON(STORAGE_KEYS.favorites, state.favorites);
  renderDeals();
  renderProducts();
  if (state.currentView === 'categories') renderCategoriesView();
  if (state.currentView === 'favorites') renderFavorites();
}

// ==================== PRODUCT DETAIL MODAL ====================
function openProductModal(productId) {
  const p = state.products.find((x) => x.id === productId);
  if (!p) return;
  const opts = getUnitOptions(p);
  const activeIdx = state.selectedUnits[p.id] ?? 0;
  const activeUnit = opts[Math.min(activeIdx, opts.length - 1)];
  const price = getUnitPrice(p, activeUnit);
  const oldPrice = getUnitOldPrice(p, activeUnit);

  document.getElementById('pmTitle').textContent = p.name;
  document.getElementById('pmBody').innerHTML = `
    <div class="detail-hero cat-bg-${p.category}">${renderMediaHTML(p)}</div>
    <div class="detail-meta-row">
      <span class="product-cat-label" style="font-size:0.8rem;">${getCategoryName(p.category)}</span>
      <span class="status-pill ${p.inStock ? 'status-delivered' : 'status-cancelled'}">
        ${p.inStock ? '✓ متوفر طازج الآن' : 'نفذت الكمية'}
      </span>
    </div>
    <p style="margin:6px 0 12px;color:var(--text-muted);font-size:0.9rem;">${escapeHtml(p.desc || 'منتج طازج يومياً من أسواق البركة.')}</p>
    ${p.tip ? `<div class="detail-tip">💡 <strong>نصيحة طازجة:</strong> ${escapeHtml(p.tip)}</div>` : ''}
    <div style="margin:12px 0;">
      <strong style="font-size:0.85rem;display:block;margin-bottom:6px;">اختر الوزن / الحجم:</strong>
      <div class="unit-pills">
        ${opts
          .map(
            (o, i) => `
            <button class="unit-pill ${i === activeIdx ? 'active' : ''}" style="font-size:0.8rem;padding:5px 12px;"
              onclick="selectUnit('${p.id}', ${i}); openProductModal('${p.id}')">
              ${escapeHtml(o.label)} — ${formatMoney(getUnitPrice(p, o))} ${state.settings.currency}
            </button>`
          )
          .join('')}
      </div>
    </div>
    <div class="product-footer" style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border);">
      <div class="price-box">
        <span class="price-now" style="font-size:1.3rem;">${formatMoney(price)} <small>${state.settings.currency}</small></span>
        ${oldPrice ? `<span class="price-old">${formatMoney(oldPrice)} ${state.settings.currency}</span>` : ''}
      </div>
      <button class="btn btn-primary" ${!p.inStock ? 'disabled' : ''}
        onclick="addToCart('${p.id}', ${activeIdx}); closeModal('productModal');">
        🛒 أضف إلى السلة
      </button>
    </div>
  `;
  openModal('productModal');
}

// ==================== CART LOGIC ====================
function addToCart(productId, unitIdx = 0, event) {
  if (event) event.stopPropagation();
  const p = state.products.find((x) => x.id === productId);
  if (!p || !p.inStock) return;
  const opts = getUnitOptions(p);
  const opt = opts[Math.min(unitIdx, opts.length - 1)];
  const key = `${p.id}__${opt.label}`;
  const existing = state.cart.find((c) => c.key === key);

  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      key,
      productId: p.id,
      name: p.name,
      unitLabel: opt.label,
      price: getUnitPrice(p, opt),
      image: p.image || '',
      emoji: p.emoji || '🥬',
      qty: 1
    });
  }

  saveJSON(STORAGE_KEYS.cart, state.cart);
  updateCartUI();
  renderDeals();
  renderProducts();
  if (state.currentView === 'categories') renderCategoriesView();
  if (state.currentView === 'favorites') renderFavorites();
  showToast(`✓ تمت إضافة "${p.name}" للسلة`);
}

function updateCartQty(key, delta, event) {
  if (event) event.stopPropagation();
  const idx = state.cart.findIndex((c) => c.key === key);
  if (idx === -1) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) {
    state.cart.splice(idx, 1);
  }
  saveJSON(STORAGE_KEYS.cart, state.cart);
  updateCartUI();
  renderDeals();
  renderProducts();
  if (state.currentView === 'categories') renderCategoriesView();
  if (state.currentView === 'favorites') renderFavorites();
}

function clearCart() {
  state.cart = [];
  state.couponCode = '';
  localStorage.removeItem(STORAGE_KEYS.coupon);
  saveJSON(STORAGE_KEYS.cart, state.cart);
  updateCartUI();
  renderDeals();
  renderProducts();
}

function calcTotals(areaOverride = null) {
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const area = areaOverride || getSelectedArea();
  const baseFee = area ? Number(area.fee) : 20;
  const freeThreshold = Number(state.settings.freeShipThreshold) || 250;

  let discount = 0;
  let freeShipCoupon = false;
  let appliedCoupon = null;

  if (state.couponCode) {
    const c = (state.coupons || DEFAULT_COUPONS).find((x) => x.code.toUpperCase() === state.couponCode.toUpperCase() && x.active !== false);
    if (c) {
      if (!c.minSubtotal || subtotal >= c.minSubtotal) {
        appliedCoupon = c;
        if (c.type === 'percent') discount = Math.round((subtotal * c.value) / 100);
        else if (c.type === 'fixed') discount = Math.min(c.value, subtotal);
        else if (c.type === 'free_ship') freeShipCoupon = true;
      }
    }
  }

  const deliveryFee =
    subtotal === 0 || subtotal >= freeThreshold || freeShipCoupon ? 0 : baseFee;
  const transferFee =
    (state.selectedPayMethod === 'instapay' || state.selectedPayMethod === 'wallet') && subtotal > 0 ? 5 : 0;
  const total = Math.max(0, subtotal - discount + deliveryFee + transferFee);

  return { subtotal, discount, deliveryFee, transferFee, total, freeThreshold, appliedCoupon, baseFee };
}

function updateCartUI() {
  const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
  const totals = calcTotals();

  document.getElementById('headerCartCount').textContent = count;
  const bnavCart = document.getElementById('bnavCartBadge');
  if (bnavCart) {
    bnavCart.textContent = count;
    bnavCart.classList.toggle('hidden', count === 0);
  }
  document.getElementById('cartDrawerCount').textContent = count > 0 ? `(${count})` : '';
  document.getElementById('fcCount').textContent = count;
  document.getElementById('fcTotal').textContent = `${formatMoney(totals.total)} ${state.settings.currency}`;
  document.getElementById('floatingCartBar').classList.toggle('hidden', count === 0);

  // Free shipping progress bar
  const pct = Math.min(100, Math.round((totals.subtotal / totals.freeThreshold) * 100));
  document.getElementById('freeShipProgress').style.width = `${pct}%`;
  const freeText = document.getElementById('freeShipText');
  if (totals.subtotal >= totals.freeThreshold) {
    freeText.innerHTML = '🎉 مبروك! حصلت على <strong>توصيل مجاني</strong> لطلبك!';
  } else {
    const rem = formatMoney(totals.freeThreshold - totals.subtotal);
    freeText.innerHTML = `أضف <strong>${rem} ${state.settings.currency}</strong> كمان للحصول على <strong>توصيل مجاني</strong> 🚚`;
  }

  // Cart items list
  const body = document.getElementById('cartItemsBody');
  const foot = document.getElementById('cartFooter');

  if (state.cart.length === 0) {
    body.innerHTML = `
      <div class="empty-state" style="border:none;padding:48px 16px;">
        <div class="empty-emoji">🛒</div>
        <h3>سلتك فاضية حالياً</h3>
        <p>ابدأ بإضافة الخضار والفاكهة الطازجة وهنوصلها لك في أسرع وقت!</p>
        <button class="btn btn-primary" onclick="closeCart()">تسوّق الآن</button>
      </div>
    `;
    foot.classList.add('hidden');
    return;
  }

  foot.classList.remove('hidden');
  body.innerHTML = state.cart
    .map(
      (item) => `
      <div class="cart-item">
        <div class="cart-item-img">
          ${
            item.image
              ? `<img src="${item.image}" alt="${escapeHtml(item.name)}" onerror="this.style.display='none';this.parentNode.textContent='${item.emoji}'"/>`
              : item.emoji
          }
        </div>
        <div class="cart-item-info">
          <h4>${escapeHtml(item.name)}</h4>
          <div class="cart-item-meta">${escapeHtml(item.unitLabel)} × ${formatMoney(item.price)} ${state.settings.currency}</div>
          <div class="cart-item-price">${formatMoney(item.price * item.qty)} ${state.settings.currency}</div>
        </div>
        <div class="cart-item-actions">
          <div class="mini-stepper">
            <button onclick="updateCartQty('${item.key}', 1)">+</button>
            <span>${item.qty}</span>
            <button onclick="updateCartQty('${item.key}', -1)">−</button>
          </div>
          <button style="font-size:0.72rem;color:var(--danger);font-weight:700;" onclick="updateCartQty('${item.key}', -999)">حذف</button>
        </div>
      </div>
    `
    )
    .join('');

  document.getElementById('couponInput').value = state.couponCode;
  document.getElementById('cartSummaryBox').innerHTML = renderSummaryHTML(totals);
}

function renderSummaryHTML(totals) {
  const cur = state.settings.currency;
  return `
    <div class="summary-row"><span>المجموع الفرعي</span><strong>${formatMoney(totals.subtotal)} ${cur}</strong></div>
    ${
      totals.discount > 0
        ? `<div class="summary-row discount"><span>خصم (${state.couponCode})</span><strong>−${formatMoney(totals.discount)} ${cur}</strong></div>`
        : ''
    }
    <div class="summary-row">
      <span>رسوم التوصيل</span>
      <strong style="color:${totals.deliveryFee === 0 ? 'var(--brand)' : 'inherit'}">
        ${totals.deliveryFee === 0 ? 'مجاني 🎉' : `${formatMoney(totals.deliveryFee)} ${cur}`}
      </strong>
    </div>
    ${
      totals.transferFee > 0
        ? `<div class="summary-row"><span>ضريبة التحويل</span><strong>${formatMoney(totals.transferFee)} ${cur}</strong></div>`
        : ''
    }
    <div class="summary-row total"><span>الإجمالي المطلوب</span><span>${formatMoney(totals.total)} ${cur}</span></div>
  `;
}

function applyCoupon() {
  const input = document.getElementById('couponInput').value.trim().toUpperCase();
  const msg = document.getElementById('couponMsg');
  if (!input) {
    state.couponCode = '';
    localStorage.removeItem(STORAGE_KEYS.coupon);
    msg.classList.add('hidden');
    updateCartUI();
    return;
  }
  const found = (state.coupons || DEFAULT_COUPONS).find((c) => c.code.toUpperCase() === input && c.active !== false);
  if (!found) {
    msg.textContent = '❌ كود الخصم غير صحيح. جرب BARAKA10 أو FREE';
    msg.className = 'coupon-msg err';
    msg.classList.remove('hidden');
    return;
  }
  const sub = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  if (found.minSubtotal && sub < found.minSubtotal) {
    msg.textContent = `الكود ده متاح للطلبات فوق ${found.minSubtotal} ${state.settings.currency}`;
    msg.className = 'coupon-msg err';
    msg.classList.remove('hidden');
    return;
  }
  state.couponCode = found.code;
  localStorage.setItem(STORAGE_KEYS.coupon, found.code);
  msg.textContent = `✅ تم تطبيق الكود: ${found.label}`;
  msg.className = 'coupon-msg ok';
  msg.classList.remove('hidden');
  updateCartUI();
}

function openCart() {
  document.getElementById('cartOverlay').classList.add('open');
  updateCartUI();
}

function closeCart() {
  document.getElementById('cartOverlay').classList.remove('open');
}

// ==================== AREA SELECTION ====================
function populateAreaSelects() {
  const sel = document.getElementById('custArea');
  if (sel) {
    sel.innerHTML = state.areas
      .map(
        (a) =>
          `<option value="${a.id}" ${a.id === state.selectedAreaId ? 'selected' : ''}>
            ${escapeHtml(a.name)} — (${a.fee} ${state.settings.currency} / ${a.eta})
          </option>`
      )
      .join('');
  }
}

function openLocationModal(isFirstVisit = false) {
  const body = document.getElementById('areaListBody');
  const loc = state.officialLocation;
  body.innerHTML = `
    <p style="margin-top:0;font-size:0.86rem;color:var(--text-muted);">
      ${isFirstVisit ? 'أهلاً بك في أسواق البركة! حدد موقعك الرسمي مرة واحدة لتوصيل أسرع:' : 'حدد موقعك الرسمي عبر الـ GPS أو اكتب عنوانك يدوياً:'}
    </p>
    <button type="button" class="btn btn-primary btn-block" style="margin-bottom:12px;" onclick="requestOfficialGps()">
      📡 السماح بتحديد موقعي بالـ GPS تلقائياً
    </button>
    <div style="border-top:1px dashed var(--border);padding-top:12px;margin-top:6px;">
      <strong style="display:block;font-size:0.84rem;margin-bottom:8px;">أو اختر المنطقة واكتب عنوانك الرسمي يدوياً:</strong>
      <div class="field" style="margin-bottom:8px;">
        <select id="locAreaSel">
          ${state.areas.map((a) => `<option value="${a.id}" ${a.id === state.selectedAreaId ? 'selected' : ''}>${escapeHtml(a.name)} (${a.fee} ${state.settings.currency})</option>`).join('')}
        </select>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <input type="text" id="locManualStreet" placeholder="اسم الشارع" value="${escapeHtml(loc?.street || '')}" />
      </div>
      <div class="form-grid-2" style="margin-bottom:10px;">
        <input type="text" id="locManualBld" placeholder="رقم العمارة" value="${escapeHtml(loc?.building || '')}" style="background:var(--surface-alt);border:1.5px solid var(--border);border-radius:10px;padding:9px 11px;" />
        <input type="text" id="locManualApt" placeholder="الدور / الشقة" value="${escapeHtml(loc?.floorApt || '')}" style="background:var(--surface-alt);border:1.5px solid var(--border);border-radius:10px;padding:9px 11px;" />
      </div>
      <button type="button" class="btn btn-outline btn-block" onclick="saveManualOfficialLocation()">💾 حفظ كعنواني الرسمي</button>
    </div>
  `;
  openModal('areaModal');
}

function requestOfficialGps() {
  if (!navigator.geolocation) {
    showToast('المتصفح لا يدعم تحديد الموقع GPS');
    return;
  }
  showToast('📡 جاري تحديد موقعك...');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const gps = { lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) };
      const area = getSelectedArea();
      state.officialLocation = {
        ...(state.officialLocation || {}),
        areaId: area?.id || state.selectedAreaId,
        label: `موقعي (GPS: ${gps.lat}, ${gps.lng})`,
        gps
      };
      saveJSON(STORAGE_KEYS.officialLocation, state.officialLocation);
      updateSelectedAreaPill();
      closeModal('areaModal');
      showToast('✅ تم حفظ موقعك الرسمي عبر الـ GPS');
    },
    () => {
      showToast('⚠️ لم يتم السماح بالـ GPS — يمكنك كتابة العنوان يدوياً');
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function saveManualOfficialLocation() {
  const areaId = document.getElementById('locAreaSel').value;
  const street = document.getElementById('locManualStreet').value.trim();
  const building = document.getElementById('locManualBld').value.trim();
  const floorApt = document.getElementById('locManualApt').value.trim();
  const area = state.areas.find((a) => a.id === areaId) || getSelectedArea();
  state.selectedAreaId = areaId;
  localStorage.setItem(STORAGE_KEYS.selectedArea, areaId);
  state.officialLocation = {
    areaId,
    street,
    building,
    floorApt,
    label: street ? `${area.name} - ${street}` : area.name,
    gps: state.officialLocation?.gps || null
  };
  saveJSON(STORAGE_KEYS.officialLocation, state.officialLocation);
  updateSelectedAreaPill();
  populateAreaSelects();
  updateCartUI();
  closeModal('areaModal');
  showToast('✅ تم حفظ موقعك الرسمي');
}

function useOfficialLocationInCheckout() {
  const loc = state.officialLocation;
  if (!loc) {
    showToast('لم تحدد موقعك الرسمي بعد — اضغط تحديد بالـ GPS أو اكتبه');
    return;
  }
  if (loc.areaId) document.getElementById('custArea').value = loc.areaId;
  if (loc.street) document.getElementById('custStreet').value = loc.street;
  if (loc.building) document.getElementById('custBuilding').value = loc.building;
  if (loc.floorApt) document.getElementById('custFloorApt').value = loc.floorApt;
  state.checkoutGps = loc.gps || null;
  const st = document.getElementById('checkoutGpsStatus');
  if (st) {
    st.textContent = loc.gps ? `✅ تم استخدام موقعك الرسمي (GPS: ${loc.gps.lat}, ${loc.gps.lng})` : '✅ تم تعبئة عنوانك الرسمي المحفوظ';
    st.classList.remove('hidden');
  }
  onCheckoutAreaChange();
}

function requestGpsForCheckout() {
  if (!navigator.geolocation) {
    showToast('المتصفح لا يدعم GPS');
    return;
  }
  showToast('📡 جاري تحديد موقعك...');
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      state.checkoutGps = { lat, lng };
      const st = document.getElementById('checkoutGpsStatus');
      if (st) {
        st.textContent = `✅ تم تحديد موقعك بالـ GPS (${lat}, ${lng})`;
        st.classList.remove('hidden');
      }
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=ar`);
        if (res.ok) {
          const data = await res.json();
          const addr = data.address || {};
          const streetVal = addr.road || addr.pedestrian || addr.neighbourhood || addr.suburb || '';
          const areaHint = addr.suburb || addr.city_district || addr.town || addr.city || '';
          if (streetVal && !document.getElementById('custStreet').value.trim()) {
            document.getElementById('custStreet').value = streetVal;
          }
          if (areaHint && !document.getElementById('custLandmark').value.trim()) {
            document.getElementById('custLandmark').value = areaHint;
          }
        }
      } catch {}
      showToast('✅ تم تحديد موقعك وتعبئة الشارع تلقائياً');
    },
    () => showToast('⚠️ تعذر الوصول للـ GPS — اكتب العنوان يدوياً'),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function clearCheckoutAddressForManual() {
  state.checkoutGps = null;
  document.getElementById('custStreet').value = '';
  document.getElementById('custBuilding').value = '';
  document.getElementById('custFloorApt').value = '';
  const st = document.getElementById('checkoutGpsStatus');
  if (st) st.classList.add('hidden');
  document.getElementById('custStreet').focus();
}

function openAreaModal() {
  openLocationModal(false);
}

function chooseArea(areaId) {
  state.selectedAreaId = areaId;
  localStorage.setItem(STORAGE_KEYS.selectedArea, areaId);
  updateSelectedAreaPill();
  populateAreaSelects();
  updateCartUI();
  closeModal('areaModal');
  showToast('📍 تم تحديث منطقة التوصيل');
}

// ==================== CHECKOUT & ORDER SUBMISSION ====================
function openCheckout() {
  if (state.cart.length === 0) return;
  if (state.settings.storeOpen === false) {
    showToast('🔴 المحل مغلق حالياً لاستقبال الطلبات');
    return;
  }
  closeCart();
  populateAreaSelects();
  const prof = loadJSON('brk_customer_profile_v1', {});
  if (prof.name && !document.getElementById('custName').value) document.getElementById('custName').value = prof.name;
  if (prof.phone && !document.getElementById('custPhone').value) document.getElementById('custPhone').value = prof.phone;
  if (prof.street && !document.getElementById('custStreet').value) document.getElementById('custStreet').value = prof.street;
  if (prof.bld && !document.getElementById('custBuilding').value) document.getElementById('custBuilding').value = prof.bld;
  selectPayMethod(state.selectedPayMethod || 'cash');
  refreshCheckoutSummary();
  openModal('checkoutModal');
}

function onCheckoutAreaChange() {
  const areaId = document.getElementById('custArea').value;
  state.selectedAreaId = areaId;
  localStorage.setItem(STORAGE_KEYS.selectedArea, areaId);
  updateSelectedAreaPill();
  refreshCheckoutSummary();
}

function selectPayMethod(method) {
  state.selectedPayMethod = method;
  document.querySelectorAll('.pay-option[data-pay]').forEach((el) => {
    const isSel = el.dataset.pay === method;
    el.classList.toggle('selected', isSel);
    const r = el.querySelector('input[type="radio"]');
    if (r) r.checked = isSel;
  });
  const box = document.getElementById('payInfoBox');
  if (method === 'instapay') {
    box.innerHTML = `🏦 حوّل الإجمالي (شامل 5 ${state.settings.currency} ضريبة التحويل) على حساب إنستاباي: <strong>${escapeHtml(state.settings.instapayHandle)}</strong> ثم أرسل صورة التحويل على واتساب.`;
    box.classList.remove('hidden');
  } else if (method === 'wallet') {
    const nums = Array.isArray(state.settings.walletNumbers) && state.settings.walletNumbers.length > 0
      ? state.settings.walletNumbers
      : [state.settings.walletNumber || '01000000000'];
    state.selectedWalletNumber = state.selectedWalletNumber && nums.includes(state.selectedWalletNumber)
      ? state.selectedWalletNumber
      : nums[0];
    box.innerHTML = `
      <div>📱 اختار رقم فودافون كاش اللي هتحوّل عليه الإجمالي (شامل 5 ${state.settings.currency} ضريبة التحويل):</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0;">
        ${nums.map((n) => `
          <label style="display:inline-flex;align-items:center;gap:6px;background:#fff;border:1.5px solid #f59e0b;border-radius:8px;padding:5px 10px;cursor:pointer;">
            <input type="radio" name="walletChoice" value="${escapeHtml(n)}" ${n === state.selectedWalletNumber ? 'checked' : ''}
              onchange="state.selectedWalletNumber=this.value" />
            <strong>${escapeHtml(n)}</strong>
          </label>
        `).join('')}
      </div>
      <small>ثم أرسل رسالة التأكيد على واتساب.</small>
    `;
    box.classList.remove('hidden');
  } else {
    box.classList.add('hidden');
  }
  if (document.getElementById('checkoutModal')?.classList.contains('open')) {
    refreshCheckoutSummary();
  }
}

function refreshCheckoutSummary() {
  const areaId = document.getElementById('custArea').value;
  const area = state.areas.find((a) => a.id === areaId) || getSelectedArea();
  const totals = calcTotals(area);
  document.getElementById('checkoutSummary').innerHTML = `
    <h4 style="margin:0 0 8px;font-size:0.9rem;">ملخص الطلب (${state.cart.reduce((s, i) => s + i.qty, 0)} قطعة)</h4>
    ${renderSummaryHTML(totals)}
  `;
}

function submitOrder(event) {
  event.preventDefault();
  if (state.cart.length === 0) return;

  const areaId = document.getElementById('custArea').value;
  const area = state.areas.find((a) => a.id === areaId) || getSelectedArea();
  const totals = calcTotals(area);
  const payLabels = {
    cash: 'الدفع عند الاستلام (كاش)',
    instapay: 'إنستاباي',
    wallet: state.selectedWalletNumber ? `فودافون كاش (${state.selectedWalletNumber})` : 'فودافون كاش'
  };

  const street = document.getElementById('custStreet').value.trim();
  const building = document.getElementById('custBuilding').value.trim();
  const floorApt = document.getElementById('custFloorApt').value.trim();
  const landmark = document.getElementById('custLandmark').value.trim();
  const fullAddress = `${street} - ${building} - ${floorApt}${landmark ? ` (${landmark})` : ''}`;

  const orderNum = 1001 + state.orders.length;
  const order = {
    id: `BRK-${orderNum}`,
    createdAt: new Date().toISOString(),
    customerName: document.getElementById('custName').value.trim(),
    phone: document.getElementById('custPhone').value.trim(),
    areaName: area ? area.name : '',
    street,
    building,
    floorApt,
    landmark,
    address: fullAddress,
    gps: state.checkoutGps || state.officialLocation?.gps || null,
    slot: document.getElementById('custSlot').value,
    notes: document.getElementById('custNotes').value.trim(),
    payMethod: state.selectedPayMethod,
    payLabel: payLabels[state.selectedPayMethod] || 'كاش',
    couponCode: totals.appliedCoupon ? totals.appliedCoupon.code : '',
    subtotal: totals.subtotal,
    discount: totals.discount,
    deliveryFee: totals.deliveryFee,
    transferFee: totals.transferFee,
    total: totals.total,
    status: 'new',
    items: structuredCloneSafe(state.cart)
  };

  state.orders.unshift(order);
  saveJSON(STORAGE_KEYS.orders, state.orders);

  // Instant notification to open Admin Dashboard tabs
  if (orderBroadcast) {
    orderBroadcast.postMessage({ type: 'NEW_ORDER', order });
  }

  // Optional cloud push if Firebase Realtime DB URL is configured in Admin Settings
  const fbUrl = (state.settings.firebaseUrl || '').trim().replace(/\/$/, '');
  if (fbUrl) {
    fetch(`${fbUrl}/orders/${order.id}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order)
    }).catch(() => {});
  }

  clearCart();
  updateOrdersBadge();
  closeModal('checkoutModal');

  showOrderSuccess(order);
}

function buildWhatsAppOrderURL(order) {
  const cur = state.settings.currency;
  const itemsText = order.items
    .map((i) => `• ${i.name} (${i.unitLabel}) × ${i.qty} = ${formatMoney(i.price * i.qty)} ${cur}`)
    .join('\n');

  const msg = [
    `🟢 *طلب جديد من تطبيق ${state.settings.storeName}*`,
    `رقم الطلب: *#${order.id}*`,
    `──────────────`,
    `👤 الاسم: ${order.customerName}`,
    `📞 الموبايل: ${order.phone}`,
    `📍 المنطقة: ${order.areaName}`,
    order.street ? `🛣️ الشارع: ${order.street}` : null,
    order.building ? `🏢 رقم العمارة: ${order.building}` : null,
    order.floorApt ? `🚪 الدور/الشقة: ${order.floorApt}` : null,
    order.landmark ? `📌 علامة مميزة: ${order.landmark}` : null,
    !order.street ? `🏠 العنوان: ${order.address}` : null,
    `⏰ الموعد: ${order.slot}`,
    order.notes ? `📝 ملاحظات: ${order.notes}` : null,
    `──────────────`,
    `🛒 *الطلبات:*`,
    itemsText,
    `──────────────`,
    `المجموع الفرعي: ${formatMoney(order.subtotal)} ${cur}`,
    order.discount > 0 ? `الخصم (${order.couponCode}): -${formatMoney(order.discount)} ${cur}` : null,
    `التوصيل: ${order.deliveryFee === 0 ? 'مجاني' : formatMoney(order.deliveryFee) + ' ' + cur}`,
    order.transferFee > 0 ? `ضريبة التحويل: ${formatMoney(order.transferFee)} ${cur}` : null,
    `💰 *الإجمالي: ${formatMoney(order.total)} ${cur}*`,
    `طريقة الدفع: ${order.payLabel}`
  ]
    .filter(Boolean)
    .join('\n');

  const phone = (state.settings.whatsapp || '').replace(/[^\d]/g, '');
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

function showOrderSuccess(order) {
  const waUrl = buildWhatsAppOrderURL(order);
  document.getElementById('orderSuccessBody').innerHTML = `
    <div style="text-align:center;margin-bottom:14px;">
      <div style="font-size:3.2rem;line-height:1;margin-bottom:8px;">✅</div>
      <h4 style="margin:0 0 4px;font-size:1.1rem;color:var(--brand-dark);">طلب رقم #${order.id}</h4>
      <p style="margin:0;font-size:0.86rem;color:var(--text-muted);">
        شكراً لثقتك في ${escapeHtml(state.settings.storeName)}! طلبك اتسجل وجاري تجهيزه طازج فوراً.
      </p>
    </div>
    ${renderOrderTimeline(order.status)}
    <div class="panel-card" style="background:var(--surface-alt);margin:12px 0;">
      <div class="summary-row"><span>الإجمالي</span><strong>${formatMoney(order.total)} ${state.settings.currency}</strong></div>
      <div class="summary-row"><span>طريقة الدفع</span><strong>${escapeHtml(order.payLabel)}</strong></div>
      <div class="summary-row"><span>موعد التوصيل</span><strong>${escapeHtml(order.slot)}</strong></div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;">
      <a class="btn btn-whatsapp btn-block" href="${waUrl}" target="_blank" rel="noopener">
        📲 أرسل الطلب على واتساب المحل لتأكيد أسرع
      </a>
      <button class="btn btn-outline btn-block" onclick="closeModal('orderSuccessModal'); switchView('orders');">
        📦 متابعة حالة الطلب
      </button>
    </div>
  `;
  openModal('orderSuccessModal');
}

function openWhatsAppSupport() {
  const phone = (state.settings.whatsapp || '').replace(/[^\d]/g, '');
  const msg = encodeURIComponent(`أهلاً ${state.settings.storeName}، عندي استفسار عن الطلبات والتوصيل.`);
  window.open(`https://wa.me/${phone}?text=${msg}`, '_blank', 'noopener');
}

// ==================== ORDERS VIEW & TIMELINE ====================
const STATUS_META = {
  new: { label: 'طلب جديد', cls: 'status-new', step: 0 },
  preparing: { label: 'جاري التجهيز', cls: 'status-preparing', step: 1 },
  delivering: { label: 'في الطريق إليك', cls: 'status-delivering', step: 2 },
  delivered: { label: 'تم التوصيل', cls: 'status-delivered', step: 3 },
  cancelled: { label: 'ملغي', cls: 'status-cancelled', step: -1 }
};

function renderOrderTimeline(status) {
  if (status === 'cancelled') {
    return `<div class="pay-info-box" style="background:var(--danger-soft);border-color:#fecaca;color:var(--danger);">❌ تم إلغاء هذا الطلب.</div>`;
  }
  const steps = ['استلام', 'تجهيز وتنقية', 'مع المندوب', 'تم التوصيل'];
  const currentStep = STATUS_META[status]?.step ?? 0;
  return `
    <div class="timeline">
      ${steps
        .map((label, i) => {
          const cls = i < currentStep ? 'done' : i === currentStep ? 'active' : '';
          return `
            <div class="timeline-step ${cls}">
              <div class="timeline-dot">${i < currentStep ? '✓' : i + 1}</div>
              <span>${label}</span>
            </div>`;
        })
        .join('')}
    </div>
  `;
}

function updateOrdersBadge() {
  const activeCount = state.orders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length;
  const badge = document.getElementById('bnavOrdersBadge');
  if (!badge) return;
  badge.textContent = activeCount;
  badge.classList.toggle('hidden', activeCount === 0);
}

function renderOrdersView() {
  const box = document.getElementById('ordersListContainer');
  if (state.orders.length === 0) {
    box.innerHTML = `
      <div class="empty-state">
        <div class="empty-emoji">📦</div>
        <h3>مفيش طلبات سابقة لسه</h3>
        <p>أول ما تطلب خضار وفاكهة من أسواق البركة هتتابع حالة طلبك لحظة بلحظة من هنا.</p>
        <button class="btn btn-primary" onclick="switchView('home')">ابدأ أول طلب</button>
      </div>
    `;
    return;
  }

  box.innerHTML = state.orders
    .map((o) => {
      const meta = STATUS_META[o.status] || STATUS_META.new;
      const dateStr = new Date(o.createdAt).toLocaleString('ar-EG', {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
      return `
        <div class="order-card">
          <div class="order-head">
            <div>
              <div class="order-id">#${o.id}</div>
              <small style="color:var(--text-muted);">${dateStr}</small>
            </div>
            <span class="status-pill ${meta.cls}">${meta.label}</span>
          </div>
          ${renderOrderTimeline(o.status)}
          <div style="font-size:0.84rem;color:var(--text-muted);margin:8px 0;">
            ${o.items.map((i) => `${escapeHtml(i.name)} (${i.qty} × ${escapeHtml(i.unitLabel)})`).join(' • ')}
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding-top:10px;border-top:1px solid var(--border);">
            <strong style="font-size:1rem;color:var(--brand-dark);">الإجمالي: ${formatMoney(o.total)} ${state.settings.currency}</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-sm btn-primary" onclick="reorder('${o.id}')">🔄 اطلب نفس الطلب تاني</button>
              <a class="btn btn-sm btn-outline" href="${buildWhatsAppOrderURL(o)}" target="_blank" rel="noopener">واتساب</a>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

function reorder(orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return;
  order.items.forEach((item) => {
    const existing = state.cart.find((c) => c.key === item.key);
    if (existing) existing.qty += item.qty;
    else state.cart.push(structuredCloneSafe(item));
  });
  saveJSON(STORAGE_KEYS.cart, state.cart);
  updateCartUI();
  openCart();
  showToast('🛒 تم إعادة إضافة الأصناف للسلة');
}

function openBranchesModal() {
  const branches = Array.isArray(state.settings.branches) && state.settings.branches.length
    ? state.settings.branches
    : DEFAULT_SETTINGS.branches;
  const titleEl = document.querySelector('#areaModal .modal-head h3');
  if (titleEl) titleEl.textContent = '🏪 فروع أسواق البركة';
  document.getElementById('areaListBody').innerHTML = branches
    .map((b) => `
      <div class="panel-card" style="margin-bottom:8px;background:var(--surface-alt);">
        <strong style="display:block;color:var(--brand-dark);">🏪 ${escapeHtml(b.name)}</strong>
        <small style="color:var(--text-muted);">${escapeHtml(b.address)}</small>
      </div>
    `)
    .join('');
  openModal('areaModal');
}

const AUTH_KEY = 'brk_customer_auth_v1';
let pendingDemoOtp = null;
let pendingPhoneNum = '';
let firebaseAuthReady = null;
let firebaseConfirmResult = null;
let firebaseRecaptchaVerifier = null;

function getCustomerAuth() {
  return loadJSON(AUTH_KEY, null);
}

function setCustomerAuth(user) {
  if (user) saveJSON(AUTH_KEY, user);
  else localStorage.removeItem(AUTH_KEY);
}

function hasRealFirebaseAuth() {
  const s = state.settings || {};
  return Boolean(s.firebaseApiKey && s.firebaseAuthDomain);
}

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const el = document.createElement('script');
    el.src = src;
    el.async = true;
    el.onload = resolve;
    el.onerror = reject;
    document.head.appendChild(el);
  });
}

async function ensureFirebaseAuth() {
  if (!hasRealFirebaseAuth()) return null;
  if (firebaseAuthReady) return firebaseAuthReady;
  firebaseAuthReady = (async () => {
    await loadScriptOnce('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
    await loadScriptOnce('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js');
    if (!window.firebase.apps.length) {
      window.firebase.initializeApp({
        apiKey: state.settings.firebaseApiKey.trim(),
        authDomain: state.settings.firebaseAuthDomain.trim(),
        databaseURL: (state.settings.firebaseUrl || DEFAULT_SETTINGS.firebaseUrl || '').trim(),
        projectId: (state.settings.firebaseProjectId || '').trim() || undefined
      });
    }
    return window.firebase.auth();
  })().catch((e) => {
    firebaseAuthReady = null;
    console.warn('Firebase Auth init failed:', e);
    return null;
  });
  return firebaseAuthReady;
}

function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.authTab === tab);
  });
  document.getElementById('authPhonePane').classList.toggle('hidden', tab !== 'phone');
  document.getElementById('authGmailPane').classList.toggle('hidden', tab !== 'gmail');
}

function resetPhoneOtpFlow() {
  pendingDemoOtp = null;
  firebaseConfirmResult = null;
  document.getElementById('authPhoneForm').classList.remove('hidden');
  document.getElementById('authOtpForm').classList.add('hidden');
  document.getElementById('authOtpInput').value = '';
  document.getElementById('otpErrorMsg').classList.add('hidden');
}

async function sendPhoneOtp(event) {
  event.preventDefault();
  const phone = document.getElementById('authPhoneInput').value.trim();
  if (!/^01[0-9]{9}$/.test(phone)) {
    showToast('⚠️ ادخل رقم موبايل مصري صحيح (11 رقم)');
    return;
  }
  pendingPhoneNum = phone;
  const notice = document.getElementById('otpNoticeBox');
  const btn = document.getElementById('sendOtpBtn');
  document.getElementById('otpErrorMsg').classList.add('hidden');

  if (hasRealFirebaseAuth()) {
    btn.disabled = true;
    btn.textContent = 'جاري إرسال الرسالة...';
    const auth = await ensureFirebaseAuth();
    if (auth) {
      try {
        if (!firebaseRecaptchaVerifier) {
          firebaseRecaptchaVerifier = new window.firebase.auth.RecaptchaVerifier('authRecaptchaWrap', {
            size: 'normal'
          });
        }
        const intlPhone = `+2${phone}`;
        firebaseConfirmResult = await auth.signInWithPhoneNumber(intlPhone, firebaseRecaptchaVerifier);
        notice.innerHTML = `📲 تم إرسال رسالة SMS بها كود التحقق إلى <strong>${escapeHtml(phone)}</strong>`;
        document.getElementById('authPhoneForm').classList.add('hidden');
        document.getElementById('authOtpForm').classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'إرسال كود التحقق 📩';
        return;
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'إرسال كود التحقق 📩';
        showToast('⚠️ تعذر إرسال SMS عبر Firebase — تأكد من إعدادات Phone Auth');
        return;
      }
    }
    btn.disabled = false;
    btn.textContent = 'إرسال كود التحقق 📩';
  }

  // Demo OTP fallback (honest — clearly labels that real SMS requires Firebase Auth setup)
  pendingDemoOtp = String(Math.floor(100000 + Math.random() * 900000));
  notice.innerHTML = `
    <div><strong>وضع التجربة (SMS غير مفعّل بعد)</strong></div>
    <div>كود التحقق للرقم <strong>${escapeHtml(phone)}</strong> هو:</div>
    <div style="font-size:1.35rem;font-weight:900;letter-spacing:4px;margin-top:4px;color:var(--brand-dark);">${pendingDemoOtp}</div>
  `;
  document.getElementById('authPhoneForm').classList.add('hidden');
  document.getElementById('authOtpForm').classList.remove('hidden');
  showToast(`كود التحقق (تجريبي): ${pendingDemoOtp}`);
}

async function verifyPhoneOtp(event) {
  event.preventDefault();
  const code = document.getElementById('authOtpInput').value.trim();
  const errEl = document.getElementById('otpErrorMsg');
  errEl.classList.add('hidden');

  if (firebaseConfirmResult) {
    try {
      const cred = await firebaseConfirmResult.confirm(code);
      const user = {
        uid: cred.user?.uid || `ph-${pendingPhoneNum}`,
        method: 'phone',
        name: loadJSON('brk_customer_profile_v1', {}).name || 'عميل أسواق البركة',
        phone: pendingPhoneNum,
        email: '',
        verified: true,
        realAuth: true
      };
      completeCustomerLogin(user);
      return;
    } catch {
      errEl.textContent = '❌ كود التحقق غير صحيح، حاول مرة أخرى.';
      errEl.classList.remove('hidden');
      return;
    }
  }

  if (pendingDemoOtp && code === pendingDemoOtp) {
    const user = {
      uid: `ph-${pendingPhoneNum}`,
      method: 'phone',
      name: loadJSON('brk_customer_profile_v1', {}).name || 'عميل أسواق البركة',
      phone: pendingPhoneNum,
      email: '',
      verified: true,
      realAuth: false
    };
    completeCustomerLogin(user);
  } else {
    errEl.textContent = '❌ كود التحقق غير صحيح.';
    errEl.classList.remove('hidden');
  }
}

async function signInWithGoogleBtn() {
  if (!hasRealFirebaseAuth()) {
    showToast('⚠️ لتفعيل نافذة Google الرسمية، أضف إعدادات Firebase Auth في لوحة الأدمن');
    document.getElementById('authGmailInput').focus();
    return;
  }
  const auth = await ensureFirebaseAuth();
  if (!auth) {
    showToast('⚠️ تعذر تحميل خدمة Google Sign-In');
    return;
  }
  try {
    const provider = new window.firebase.auth.GoogleAuthProvider();
    const res = await auth.signInWithPopup(provider);
    const u = res.user;
    completeCustomerLogin({
      uid: u.uid,
      method: 'gmail',
      name: u.displayName || 'عميل أسواق البركة',
      email: u.email || '',
      phone: loadJSON('brk_customer_profile_v1', {}).phone || '',
      verified: true,
      realAuth: true
    });
  } catch {
    showToast('⚠️ تم إلغاء تسجيل الدخول أو تعذر الاتصال بـ Google');
  }
}

function signInWithGmailForm(event) {
  event.preventDefault();
  const email = document.getElementById('authGmailInput').value.trim().toLowerCase();
  const name = document.getElementById('authGmailName').value.trim();
  if (!email || !email.includes('@')) {
    showToast('⚠️ أدخل بريد إلكتروني صحيح');
    return;
  }
  const prevProf = loadJSON('brk_customer_profile_v1', {});
  completeCustomerLogin({
    uid: `em-${email}`,
    method: 'gmail',
    name: name || prevProf.name || email.split('@')[0],
    email,
    phone: prevProf.phone || '',
    verified: false,
    realAuth: false
  });
}

function completeCustomerLogin(user) {
  setCustomerAuth(user);
  const prof = loadJSON('brk_customer_profile_v1', {});
  if (user.name && !prof.name) prof.name = user.name;
  if (user.phone && !prof.phone) prof.phone = user.phone;
  saveJSON('brk_customer_profile_v1', prof);
  resetPhoneOtpFlow();
  renderProfileView();
  showToast('✅ تم تسجيل الدخول بنجاح');
}

function logoutCustomer() {
  setCustomerAuth(null);
  if (firebaseAuthReady) {
    firebaseAuthReady.then((auth) => auth && auth.signOut().catch(() => {}));
  }
  resetPhoneOtpFlow();
  renderProfileView();
  showToast('تم تسجيل الخروج');
}

function renderProfileView() {
  const user = getCustomerAuth();
  const authCard = document.getElementById('profileAuthCard');
  const loggedPane = document.getElementById('profileLoggedInPane');
  const modeHint = document.getElementById('authModeHint');

  if (modeHint) {
    modeHint.classList.toggle('hidden', hasRealFirebaseAuth());
  }

  if (!user) {
    authCard.classList.remove('hidden');
    loggedPane.classList.add('hidden');
    return;
  }

  authCard.classList.add('hidden');
  loggedPane.classList.remove('hidden');

  const prof = loadJSON('brk_customer_profile_v1', {});
  const displayName = prof.name || user.name || 'عميل أسواق البركة';
  document.getElementById('profAvatarLetter').textContent = displayName.charAt(0).toUpperCase();
  document.getElementById('profUserDisplay').textContent = displayName;
  document.getElementById('profUserContact').textContent = user.phone || user.email || '';
  document.getElementById('profVerifyBadge').textContent = user.realAuth
    ? '✓ حساب موثّق'
    : (user.verified ? '✓ تم التحقق (تجريبي)' : '✓ مسجّل دخول');

  document.getElementById('profOrdersCount').textContent = state.orders.length;
  document.getElementById('profFavsCount').textContent = state.favorites.length;
  document.getElementById('profName').value = prof.name || user.name || '';
  document.getElementById('profPhone').value = prof.phone || user.phone || '';
  document.getElementById('profStreet').value = prof.street || '';
  document.getElementById('profBld').value = prof.bld || '';
}

function saveCustomerProfile(event) {
  event.preventDefault();
  const prof = {
    name: document.getElementById('profName').value.trim(),
    phone: document.getElementById('profPhone').value.trim(),
    street: document.getElementById('profStreet').value.trim(),
    bld: document.getElementById('profBld').value.trim()
  };
  saveJSON('brk_customer_profile_v1', prof);
  const user = getCustomerAuth();
  if (user) {
    user.name = prof.name || user.name;
    user.phone = prof.phone || user.phone;
    setCustomerAuth(user);
    document.getElementById('profUserDisplay').textContent = user.name || 'عميل أسواق البركة';
  }
  showToast('✅ تم حفظ بياناتك بنجاح');
}

// ==================== AI SHOP ASSISTANT ====================
let aiInitialized = false;

function toggleAiChat() {
  const box = document.getElementById('aiChatBox');
  const isOpening = box.classList.contains('hidden');
  box.classList.toggle('hidden');
  if (isOpening && !aiInitialized) {
    aiInitialized = true;
    addAiMessage(
      `أهلاً بك في ${state.settings.storeName}! 👋\nأنا مساعدك الذكي، اسألني عن:\n• مواعيد العمل والتوصيل\n• أي صنف وسعره النهاردة\n• العروض وأكواد الخصم`,
      'bot'
    );
  }
}

function addAiMessage(text, sender = 'bot') {
  const box = document.getElementById('aiChatMessages');
  if (!box) return;
  const div = document.createElement('div');
  div.className = `ai-msg ${sender}`;
  div.textContent = text;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function askAiQuick(question) {
  addAiMessage(question, 'user');
  setTimeout(() => addAiMessage(generateAiReply(question), 'bot'), 220);
}

function handleAiSubmit(event) {
  event.preventDefault();
  const input = document.getElementById('aiInput');
  const q = input.value.trim();
  if (!q) return;
  input.value = '';
  addAiMessage(q, 'user');
  setTimeout(() => addAiMessage(generateAiReply(q), 'bot'), 220);
}

function generateAiReply(rawQ) {
  const q = rawQ.toLowerCase();
  const cur = state.settings.currency;

  // 1. Hours / Location / Contact
  if (/مواعيد|يفتح|بيفتح|يقفل|بيقفل|امتى|إمتى|ساعة|شغال|رقم|تواصل|واتس/.test(q)) {
    return `⏰ مواعيد العمل: يومياً من 8 صباحاً حتى 12 منتصف الليل.\n📍 ${state.settings.address}\n📞 للطلب أو الاستفسار: ${state.settings.displayPhone}`;
  }

  // 2. Delivery / Shipping / Payment
  if (/توصيل|بكام|رسوم|مناطق|دفع|كاش|انستا|إنستا|فودافون/.test(q)) {
    const areasText = state.areas.map((a) => `• ${a.name}: ${a.fee} ${cur} (${a.eta})`).join('\n');
    return `🚚 التوصيل خلال 30 دقيقة!\nتوصيل مجاني للطلبات فوق ${state.settings.freeShipThreshold} ${cur}.\n\nالمناطق:\n${areasText}\n\n💳 الدفع: كاش عند الاستلام، إنستاباي، أو فودافون كاش.`;
  }

  // 3. Offers & Coupons
  if (/عرض|عروض|خصم|كوبون|تخفيض/.test(q)) {
    const discounted = state.products.filter((p) => p.inStock && p.oldPrice && p.oldPrice > p.price);
    const activeCoupons = (state.coupons || DEFAULT_COUPONS).filter((c) => c.active !== false);
    const dealsList = discounted.slice(0, 5).map((p) => `• ${p.name}: ${p.price} ${cur} (بدلاً من ${p.oldPrice})`).join('\n');
    const couponsList = activeCoupons.map((c) => `• كود ${c.code}: ${c.label}`).join('\n');
    return `🔥 عروض اليوم في ${state.settings.storeName}:\n${dealsList || 'كل أسعارنا مخفضة يومياً!'}\n\n🎟️ أكواد خصم متاحة:\n${couponsList}`;
  }

  // 4. All available items
  if (/أصناف|اصناف|موجود|متاح|عندكم إيه|عندكم ايه|منتجات/.test(q)) {
    const catsSummary = CATEGORIES.filter((c) => c.id !== 'all')
      .map((c) => `• ${c.name} (${state.products.filter((p) => p.category === c.id && p.inStock).length} صنف)`)
      .join('\n');
    return `🧺 متوفر لدينا اليوم في ${state.settings.storeName}:\n${catsSummary}\n\nاكتب لي اسم أي صنف (مثل: طماطم، مانجو، عسل، بلح) وهقولك سعره فوراً!`;
  }

  // 5. Search matching products
  const cleanWords = q.replace(/عندكم|في|بكام|سعر|عايز|عاوز|هل|ممكن|تمن/g, '').trim().split(/\s+/).filter((w) => w.length >= 2);
  const matches = state.products.filter((p) =>
    cleanWords.some((w) => p.name.toLowerCase().includes(w) || (p.desc || '').toLowerCase().includes(w))
  );

  if (matches.length > 0) {
    const lines = matches
      .slice(0, 5)
      .map((p) => `• ${p.name}: ${p.price} ${cur} / ${p.unit} (${p.inStock ? '✓ متوفر' : 'نفذت الكمية'})`)
      .join('\n');
    return `لقيت لك الأصناف دي:\n${lines}\n\nتقدر تضيفها للسلة مباشرة من المتجر!`;
  }

  return `أهلاً بك! تقدر تسألني عن:\n• مواعيد العمل (8 ص - 12 م)\n• أسعار أي صنف (اكتب اسمه مثل: طماطم، عسل نحل، بلح)\n• عروض اليوم وكوبونات الخصم\n• مناطق ورسوم التوصيل`;
}

// ==================== HELPERS ====================
function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function formatMoney(n) {
  const num = Number(n) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 2200);
}
