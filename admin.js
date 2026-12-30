// ==================== OWNER ADMIN PANEL (STANDALONE) ====================
const ADM_KEYS = {
  settings: 'brk_settings_v1',
  areas: 'brk_areas_v1',
  products: 'brk_products_v5',
  coupons: 'brk_coupons_v1',
  drivers: 'brk_drivers_v1',
  orders: 'brk_orders_v1',
  session: 'brk_admin_session_v1'
};

const PRESET_IMAGES = [
  'assets/tomatoes.jpg', 'assets/cucumbers.jpg', 'assets/potatoes.jpg', 'assets/peppers.jpg',
  'assets/onions.jpg', 'assets/garlic.jpg', 'assets/carrots.jpg', 'assets/zucchini.jpg',
  'assets/eggplant.jpg', 'assets/lemons.jpg', 'assets/oranges.jpg', 'assets/bananas.jpg',
  'assets/mangoes.jpg', 'assets/strawberries.jpg', 'assets/apples.jpg', 'assets/grapes.jpg',
  'assets/watermelon.jpg', 'assets/peach.jpg', 'assets/herbs.jpg', 'assets/mint.jpg',
  'assets/lettuce.jpg', 'assets/arugula.jpg', 'assets/dates.jpg', 'assets/nuts.jpg',
  'assets/hero-box.jpg'
];

const ADM_STATUS_META = {
  new: { label: '🆕 طلب جديد', cls: 'status-new' },
  preparing: { label: '🧺 جاري التجهيز', cls: 'status-preparing' },
  delivering: { label: '🛵 في الطريق', cls: 'status-delivering' },
  delivered: { label: '✅ تم التوصيل', cls: 'status-delivered' },
  cancelled: { label: '❌ ملغي', cls: 'status-cancelled' }
};

let adm = {
  settings: loadAdmJSON(ADM_KEYS.settings, DEFAULT_SETTINGS),
  areas: loadAdmJSON(ADM_KEYS.areas, DEFAULT_AREAS),
  products: loadAdmJSON(ADM_KEYS.products, DEFAULT_PRODUCTS),
  coupons: loadAdmJSON(ADM_KEYS.coupons, DEFAULT_COUPONS.map((c) => ({ ...c, active: true }))),
  drivers: loadAdmJSON(ADM_KEYS.drivers, [
    { id: 'drv-1', name: 'أحمد علي', phone: '01011111111' },
    { id: 'drv-2', name: 'محمود حسن', phone: '01022222222' }
  ]),
  orders: loadAdmJSON(ADM_KEYS.orders, []),
  tab: 'dashboard',
  orderFilter: 'all',
  prodSearch: '',
  prodCatFilter: 'all',
  knownOrderIds: new Set(),
  bc: null,
  cloudTimer: null
};

function loadAdmJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return JSON.parse(JSON.stringify(fallback));
    return JSON.parse(raw) ?? JSON.parse(JSON.stringify(fallback));
  } catch {
    return JSON.parse(JSON.stringify(fallback));
  }
}

function saveAdmJSON(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
    if (adm.bc) adm.bc.postMessage({ type: 'DATA_UPDATED', key });
    const fbUrl = (adm.settings.firebaseUrl || DEFAULT_SETTINGS.firebaseUrl || '').trim().replace(/\/$/, '');
    if (fbUrl) {
      const nodeMap = {
        [ADM_KEYS.products]: 'products',
        [ADM_KEYS.settings]: 'settings',
        [ADM_KEYS.areas]: 'areas',
        [ADM_KEYS.coupons]: 'coupons',
        [ADM_KEYS.drivers]: 'drivers'
      };
      if (nodeMap[key]) {
        fetch(`${fbUrl}/${nodeMap[key]}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(val)
        }).catch(() => {});
      }
    }
  } catch (e) {
    admToast('⚠️ مساحة المتصفح ممتلئة — جرب صورة أصغر حجماً');
    console.warn(e);
  }
}

function pushOrderToCloud(order) {
  const fbUrl = (adm.settings.firebaseUrl || DEFAULT_SETTINGS.firebaseUrl || '').trim().replace(/\/$/, '');
  if (!fbUrl || !order?.id) return;
  fetch(`${fbUrl}/orders/${order.id}.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order)
  }).catch(() => {});
}

// ==================== INIT & AUTH ====================
document.addEventListener('DOMContentLoaded', () => {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
  adm.knownOrderIds = new Set(adm.orders.map((o) => o.id));
  document.getElementById('admHeaderName').textContent = `لوحة أدمن ${adm.settings.storeName}`;
  updateStoreOpenBtn();

  if ('BroadcastChannel' in window) {
    adm.bc = new BroadcastChannel('asowak_elbarka_orders');
    adm.bc.onmessage = (e) => {
      if (e.data?.type === 'NEW_ORDER') {
        reloadOrdersAndAlert(e.data.order);
      } else if (e.data?.type === 'DATA_UPDATED') {
        syncFromLocalStorage();
      }
    };
  }

  window.addEventListener('storage', (e) => {
    if (e.key === ADM_KEYS.orders) {
      reloadOrdersAndAlert();
    } else if ([ADM_KEYS.products, ADM_KEYS.settings, ADM_KEYS.areas, ADM_KEYS.coupons].includes(e.key)) {
      syncFromLocalStorage();
    }
  });

  if (sessionStorage.getItem(ADM_KEYS.session) === '1') {
    showAdminApp();
  }

  updateNotifButtonState();
  startCloudPollingIfConfigured();
});

function handleAdminLogin(event) {
  event.preventDefault();
  const entered = document.getElementById('loginPinInput').value.trim();
  if (entered === String(adm.settings.adminPin || '1234')) {
    sessionStorage.setItem(ADM_KEYS.session, '1');
    document.getElementById('loginErrMsg').classList.add('hidden');
    showAdminApp();
  } else {
    document.getElementById('loginErrMsg').classList.remove('hidden');
  }
}

function showAdminApp() {
  document.getElementById('adminLoginScreen').classList.add('hidden');
  document.getElementById('adminMainApp').classList.remove('hidden');
  updateNewOrdersCounter();
  renderAdmTab();
}

function adminLogout() {
  sessionStorage.removeItem(ADM_KEYS.session);
  document.getElementById('adminMainApp').classList.add('hidden');
  document.getElementById('adminLoginScreen').classList.remove('hidden');
  document.getElementById('loginPinInput').value = '';
}

// ==================== LIVE NOTIFICATIONS ====================
function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.38);
    });
  } catch {}
}

function requestBrowserNotifications() {
  if (!('Notification' in window)) {
    admToast('متصفحك لا يدعم إشعارات سطح المكتب');
    return;
  }
  Notification.requestPermission().then((perm) => {
    updateNotifButtonState();
    if (perm === 'granted') {
      admToast('✅ تم تفعيل إشعارات الطلبات الجديدة!');
      playOrderChime();
    } else {
      admToast('يمكنك تفعيل الإشعارات لاحقاً من إعدادات المتصفح');
    }
  });
}

function updateNotifButtonState() {
  const btn = document.getElementById('enableNotifBtn');
  if (!btn || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    btn.textContent = '🔔 الإشعارات مفعلة';
    btn.style.background = '#15803d';
  }
}

function fireNewOrderNotification(order) {
  playOrderChime();
  const banner = document.getElementById('newOrderBanner');
  document.getElementById('newOrderBannerTitle').textContent = `🔔 طلب جديد #${order.id} من ${order.customerName}!`;
  document.getElementById('newOrderBannerSub').textContent =
    `${order.areaName} — ${order.building ? 'عمارة ' + order.building : order.address} • الإجمالي: ${formatAdmMoney(order.total)} ${adm.settings.currency}`;
  banner.classList.remove('hidden');

  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(`طلب جديد #${order.id} — ${adm.settings.storeName}`, {
      body: `${order.customerName} (${order.phone})\n${order.areaName} • الإجمالي: ${order.total} ${adm.settings.currency}`,
      icon: 'assets/logo.jpg'
    });
  }
}

function dismissNewBanner() {
  document.getElementById('newOrderBanner').classList.add('hidden');
}

function reloadOrdersAndAlert(incomingOrder = null) {
  const latest = loadAdmJSON(ADM_KEYS.orders, []);
  const newOnes = latest.filter((o) => !adm.knownOrderIds.has(o.id));
  adm.orders = latest;
  adm.knownOrderIds = new Set(latest.map((o) => o.id));
  updateNewOrdersCounter();

  if (newOnes.length > 0) fireNewOrderNotification(incomingOrder || newOnes[0]);
  if (['dashboard', 'orders', 'customers'].includes(adm.tab)) renderAdmTab();
}

function syncFromLocalStorage() {
  adm.settings = loadAdmJSON(ADM_KEYS.settings, DEFAULT_SETTINGS);
  adm.areas = loadAdmJSON(ADM_KEYS.areas, DEFAULT_AREAS);
  adm.products = loadAdmJSON(ADM_KEYS.products, DEFAULT_PRODUCTS);
  adm.coupons = loadAdmJSON(ADM_KEYS.coupons, DEFAULT_COUPONS.map((c) => ({ ...c, active: true })));
  adm.orders = loadAdmJSON(ADM_KEYS.orders, []);
  document.getElementById('admHeaderName').textContent = `لوحة أدمن ${adm.settings.storeName}`;
  updateNewOrdersCounter();
  renderAdmTab();
}

// Optional Firebase Realtime Database polling (cross-device live orders!)
function startCloudPollingIfConfigured() {
  if (adm.cloudTimer) clearInterval(adm.cloudTimer);
  const url = (adm.settings.firebaseUrl || '').trim().replace(/\/$/, '');
  const pillText = document.getElementById('liveStatusText');
  if (!url) {
    if (pillText) pillText.textContent = 'مراقبة الطلبات مفعلة';
    return;
  }
  if (pillText) pillText.textContent = 'متصل سحابياً ومباشر';
  const fetchCloud = async () => {
    try {
      const res = await fetch(`${url}/orders.json`);
      if (!res.ok) return;
      const data = await res.json();
      if (!data) return;
      const cloudOrders = Object.values(data).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const newOnes = cloudOrders.filter((o) => o && o.id && !adm.knownOrderIds.has(o.id));
      const map = new Map();
      adm.orders.forEach((o) => map.set(o.id, o));
      cloudOrders.forEach((o) => { if (o && o.id) map.set(o.id, o); });
      adm.orders = Array.from(map.values()).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      adm.knownOrderIds = new Set(adm.orders.map((o) => o.id));
      saveAdmJSON(ADM_KEYS.orders, adm.orders);
      updateNewOrdersCounter();
      if (newOnes.length > 0) fireNewOrderNotification(newOnes[0]);
      if (['orders', 'dashboard', 'customers'].includes(adm.tab)) renderAdmTab();
    } catch {}
  };
  fetchCloud();
  adm.cloudTimer = setInterval(fetchCloud, 8000);
}

// ==================== TABS ====================
function switchAdmTab(tab) {
  adm.tab = tab;
  document.querySelectorAll('.admin-nav-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  renderAdmTab();
}

function updateNewOrdersCounter() {
  const count = adm.orders.filter((o) => o.status === 'new').length;
  const el = document.getElementById('admNewOrdersCount');
  el.textContent = count;
  el.classList.toggle('hidden', count === 0);
}

function renderAdmTab() {
  const wrap = document.getElementById('admTabContent');
  if (adm.tab === 'dashboard') renderDashboardTab(wrap);
  else if (adm.tab === 'orders') renderOrdersTab(wrap);
  else if (adm.tab === 'customers') renderCustomersTab(wrap);
  else if (adm.tab === 'drivers') renderDriversTab(wrap);
  else if (adm.tab === 'products') renderProductsTab(wrap);
  else if (adm.tab === 'coupons') renderCouponsTab(wrap);
  else if (adm.tab === 'areas') renderAreasTab(wrap);
  else if (adm.tab === 'settings') renderSettingsTab(wrap);
}

// ==================== DASHBOARD & SALES ANALYTICS ====================
function renderDashboardTab(wrap) {
  const cur = adm.settings.currency;
  const validOrders = adm.orders.filter((o) => o.status !== 'cancelled');
  const todayStr = new Date().toISOString().slice(0, 10);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const totalSales = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const todaySales = validOrders
    .filter((o) => (o.createdAt || '').slice(0, 10) === todayStr)
    .reduce((s, o) => s + Number(o.total || 0), 0);
  const weekSales = validOrders
    .filter((o) => new Date(o.createdAt).getTime() >= weekAgo)
    .reduce((s, o) => s + Number(o.total || 0), 0);
  const avgOrder = validOrders.length ? totalSales / validOrders.length : 0;

  const newCount = adm.orders.filter((o) => o.status === 'new').length;
  const outOfStockProducts = adm.products.filter((p) => !p.inStock);

  // Payment breakdown
  const payTotals = { cash: 0, instapay: 0, wallet: 0 };
  validOrders.forEach((o) => {
    const k = o.payMethod || 'cash';
    payTotals[k] = (payTotals[k] || 0) + Number(o.total || 0);
  });

  // Top selling products + category sales breakdown
  const prodMap = new Map();
  const catSales = { vegetables: 0, fruits: 0, herbs: 0, dates: 0, honey: 0, canned: 0 };
  const prodCatLookup = new Map(adm.products.map((p) => [p.id, p.category]));

  validOrders.forEach((o) => {
    (o.items || []).forEach((item) => {
      const rev = Number(item.price || 0) * Number(item.qty || 0);
      const prev = prodMap.get(item.name) || { name: item.name, qty: 0, revenue: 0 };
      prev.qty += Number(item.qty || 0);
      prev.revenue += rev;
      prodMap.set(item.name, prev);

      const cat = prodCatLookup.get(item.productId) || 'vegetables';
      catSales[cat] = (catSales[cat] || 0) + rev;
    });
  });

  const topProds = Array.from(prodMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  const maxCatSale = Math.max(1, ...Object.values(catSales));
  const realCats = CATEGORIES.filter((c) => c.id !== 'all');

  wrap.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">مبيعات اليوم</div>
        <div class="kpi-value">${formatAdmMoney(todaySales)} <small style="font-size:0.8rem;">${cur}</small></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">مبيعات آخر 7 أيام</div>
        <div class="kpi-value">${formatAdmMoney(weekSales)} <small style="font-size:0.8rem;">${cur}</small></div>
      </div>
      <div class="kpi-card" style="border-color:${newCount ? '#fdba74' : 'var(--border)'};">
        <div class="kpi-label">طلبات جديدة الآن</div>
        <div class="kpi-value" style="color:var(--accent);">${newCount}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">متوسط قيمة الطلب</div>
        <div class="kpi-value">${formatAdmMoney(avgOrder)} <small style="font-size:0.8rem;">${cur}</small></div>
      </div>
    </div>

    ${
      outOfStockProducts.length > 0
        ? `<div class="pay-info-box" style="margin-bottom:14px;">
             ⚠️ <strong>تنبيه نواقص:</strong> لديك ${outOfStockProducts.length} صنف غير متوفر حالياً (${outOfStockProducts.slice(0, 4).map((p) => esc(p.name)).join('، ')}).
             <button class="btn btn-sm btn-outline" style="margin-right:8px;" onclick="switchAdmTab('products')">تحديث التوفر</button>
           </div>`
        : ''
    }

    <div class="panel-card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary btn-sm" onclick="openAdmProductModal()">➕ إضافة صنف جديد</button>
        <button class="btn btn-outline btn-sm" onclick="switchAdmTab('orders')">🧾 مراجعة الطلبات (${adm.orders.length})</button>
        <button class="btn btn-outline btn-sm" onclick="switchAdmTab('customers')">👥 سجل العملاء</button>
      </div>
      <button class="btn btn-sm btn-outline" onclick="exportOrdersCSV()">📊 تصدير تقرير المبيعات (Excel/CSV)</button>
    </div>

    <div class="form-grid-2">
      <!-- Payment Reconciliation -->
      <div class="panel-card">
        <h3 class="section-title" style="margin-bottom:12px;">💳 ملخص طرق الدفع (تقفيل الخزنة)</h3>
        <div class="summary-row"><span>💵 كاش عند الاستلام</span><strong>${formatAdmMoney(payTotals.cash)} ${cur}</strong></div>
        <div class="summary-row"><span>🏦 إنستاباي (InstaPay)</span><strong>${formatAdmMoney(payTotals.instapay)} ${cur}</strong></div>
        <div class="summary-row"><span>📱 فودافون كاش</span><strong>${formatAdmMoney(payTotals.wallet)} ${cur}</strong></div>
        <div class="summary-row total"><span>إجمالي المبيعات الكلي</span><span>${formatAdmMoney(totalSales)} ${cur}</span></div>
      </div>

      <!-- Category Sales Breakdown -->
      <div class="panel-card">
        <h3 class="section-title" style="margin-bottom:12px;">📦 توزيع المبيعات حسب القسم</h3>
        ${realCats
          .map((c) => {
            const val = catSales[c.id] || 0;
            const pct = Math.round((val / maxCatSale) * 100);
            return `
              <div style="margin-bottom:10px;">
                <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:700;margin-bottom:4px;">
                  <span>${c.emoji} ${c.name}</span>
                  <span>${formatAdmMoney(val)} ${cur}</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>

    <!-- Top Selling Products -->
    <div class="panel-card">
      <h3 class="section-title" style="margin-bottom:10px;">🏆 أكثر الأصناف مبيعاً</h3>
      ${
        topProds.length === 0
          ? `<p style="margin:0;font-size:0.88rem;color:var(--text-muted);">بمجرد وصول طلبات من العملاء، ستظهر هنا قائمة الأصناف الأكثر مبيعاً والأكثر ربحاً.</p>`
          : `<table class="order-items-table">
               <thead><tr><th>الصنف</th><th>عدد الطلبات/الوحدات</th><th>إجمالي المبيعات</th></tr></thead>
               <tbody>
                 ${topProds.map((tp) => `<tr><td><strong>${esc(tp.name)}</strong></td><td>${tp.qty}</td><td><strong>${formatAdmMoney(tp.revenue)} ${cur}</strong></td></tr>`).join('')}
               </tbody>
             </table>`
      }
    </div>
  `;
}

function exportOrdersCSV() {
  if (adm.orders.length === 0) {
    admToast('مفيش طلبات لتصديرها حالياً');
    return;
  }
  const header = ['رقم الطلب', 'التاريخ', 'اسم العميل', 'الموبايل', 'المنطقة', 'الشارع', 'رقم العمارة', 'الدور والشقة', 'طريقة الدفع', 'الإجمالي', 'الحالة'];
  const rows = adm.orders.map((o) => [
    o.id,
    new Date(o.createdAt).toLocaleString('ar-EG'),
    o.customerName,
    o.phone,
    o.areaName,
    o.street || '',
    o.building || '',
    o.floorApt || '',
    o.payLabel || '',
    o.total,
    ADM_STATUS_META[o.status]?.label || o.status
  ]);
  const csv = '\uFEFF' + [header, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `asowak-elbarka-sales-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  admToast('✅ تم تحميل تقرير المبيعات بصيغة Excel/CSV');
}

// ==================== ORDERS TAB ====================
function renderOrdersTab(wrap) {
  const filtered = adm.orderFilter === 'all' ? adm.orders : adm.orders.filter((o) => o.status === adm.orderFilter);
  wrap.innerHTML = `
    <div class="filter-row">
      <button class="btn btn-sm ${adm.orderFilter === 'all' ? 'btn-primary' : 'btn-outline'}" onclick="adm.orderFilter='all'; renderAdmTab()">الكل (${adm.orders.length})</button>
      <button class="btn btn-sm ${adm.orderFilter === 'new' ? 'btn-accent' : 'btn-outline'}" onclick="adm.orderFilter='new'; renderAdmTab()">جديد (${adm.orders.filter(o=>o.status==='new').length})</button>
      <button class="btn btn-sm ${adm.orderFilter === 'preparing' ? 'btn-primary' : 'btn-outline'}" onclick="adm.orderFilter='preparing'; renderAdmTab()">تجهيز (${adm.orders.filter(o=>o.status==='preparing').length})</button>
      <button class="btn btn-sm ${adm.orderFilter === 'delivering' ? 'btn-primary' : 'btn-outline'}" onclick="adm.orderFilter='delivering'; renderAdmTab()">في الطريق (${adm.orders.filter(o=>o.status==='delivering').length})</button>
      <button class="btn btn-sm ${adm.orderFilter === 'delivered' ? 'btn-primary' : 'btn-outline'}" onclick="adm.orderFilter='delivered'; renderAdmTab()">تم التوصيل (${adm.orders.filter(o=>o.status==='delivered').length})</button>
    </div>
    ${
      filtered.length === 0
        ? `<div class="empty-state"><div class="empty-emoji">🧾</div><h3>مفيش طلبات في الحالة دي حالياً</h3><p>أي طلب جديد هيظهر هنا فوراً مع تفاصيل العميل والعنوان والعمارة والأصناف المطلوبة.</p></div>`
        : filtered.map(renderSingleOrderCard).join('')
    }
  `;
}

function renderSingleOrderCard(o) {
  const meta = ADM_STATUS_META[o.status] || ADM_STATUS_META.new;
  const cur = adm.settings.currency;
  const digits = String(o.phone || '').replace(/[^\d]/g, '');
  const waPhone = digits.startsWith('20') ? digits : `2${digits}`;
  const waText = encodeURIComponent(`أهلاً أ/ ${o.customerName}، بخصوص طلبك رقم #${o.id} من ${adm.settings.storeName} (الإجمالي: ${formatAdmMoney(o.total)} ${cur}):`);
  const dateStr = new Date(o.createdAt).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });

  return `
    <div class="order-admin-card ${o.status === 'new' ? 'is-new' : ''}">
      <div class="order-head">
        <div>
          <span class="order-id">طلب #${o.id}</span>
          <span style="margin-right:8px;font-size:0.8rem;color:var(--text-muted);">• ${dateStr}</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <span class="status-pill ${meta.cls}">${meta.label}</span>
          <select class="sort-select" onchange="updateAdmOrderStatus('${o.id}', this.value)">
            <option value="new" ${o.status === 'new' ? 'selected' : ''}>طلب جديد</option>
            <option value="preparing" ${o.status === 'preparing' ? 'selected' : ''}>جاري التجهيز</option>
            <option value="delivering" ${o.status === 'delivering' ? 'selected' : ''}>مع المندوب (في الطريق)</option>
            <option value="delivered" ${o.status === 'delivered' ? 'selected' : ''}>تم التوصيل</option>
            <option value="cancelled" ${o.status === 'cancelled' ? 'selected' : ''}>ملغي</option>
          </select>
        </div>
      </div>

      <div class="order-detail-grid">
        <div><strong>👤 اسم العميل</strong>${esc(o.customerName)}</div>
        <div><strong>📞 رقم الموبايل</strong><a href="tel:${esc(o.phone)}" style="color:var(--brand);font-weight:800;text-decoration:none;">${esc(o.phone)}</a></div>
        <div><strong>📍 المنطقة</strong>${esc(o.areaName)}</div>
        <div><strong>🏢 رقم العمارة</strong>${esc(o.building || '—')}</div>
        <div><strong>🚪 الدور / الشقة</strong>${esc(o.floorApt || '—')}</div>
        <div><strong>🗺️ الشارع / العنوان</strong>${esc(o.street || o.address)}</div>
        ${o.landmark ? `<div><strong>📌 علامة مميزة</strong>${esc(o.landmark)}</div>` : ''}
        <div><strong>⏰ موعد التوصيل</strong>${esc(o.slot || 'فوري')}</div>
        <div><strong>💳 طريقة الدفع</strong>${esc(o.payLabel || 'عند الاستلام')}</div>
        <div><strong>🛵 المندوب المسؤول</strong>${o.driverName ? esc(o.driverName) : 'لم يُعيّن بعد'}</div>
        ${o.gps ? `<div><strong>🗺️ موقع العميل (GPS)</strong><a href="https://maps.google.com/?q=${o.gps.lat},${o.gps.lng}" target="_blank" rel="noopener" style="color:var(--brand);font-weight:800;">فتح على الخريطة</a></div>` : ''}
      </div>

      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:8px 10px;margin:8px 0;">
        <strong style="font-size:0.8rem;color:#1e40af;">🛵 رفع الأوردر للدليفري:</strong>
        <select id="drvSel-${o.id}" class="sort-select" style="padding:5px 8px;">
          ${adm.drivers.map((d) => `<option value="${d.id}" ${o.driverId === d.id ? 'selected' : ''}>${esc(d.name)} (${esc(d.phone)})</option>`).join('')}
        </select>
        <button class="btn btn-sm btn-primary" onclick="assignOrderToDriver('${o.id}')">رفع للمندوب 🚀</button>
      </div>

      ${o.notes ? `<div class="pay-info-box" style="margin:8px 0;"><strong>📝 ملاحظات العميل:</strong> ${esc(o.notes)}</div>` : ''}

      <table class="order-items-table">
        <thead><tr><th>الصنف</th><th>الوزن / الحجم</th><th>الكمية</th><th>السعر</th></tr></thead>
        <tbody>
          ${o.items.map((i) => `<tr><td><strong>${esc(i.name)}</strong></td><td>${esc(i.unitLabel)}</td><td>${i.qty}</td><td><strong>${formatAdmMoney(i.price * i.qty)} ${cur}</strong></td></tr>`).join('')}
        </tbody>
      </table>

      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding-top:10px;border-top:1px solid var(--border);">
        <div style="font-size:0.9rem;">
          الفرعي: <strong>${formatAdmMoney(o.subtotal)}</strong> •
          التوصيل: <strong>${o.deliveryFee === 0 ? 'مجاني' : formatAdmMoney(o.deliveryFee)}</strong>
          ${o.discount ? `• خصم: <strong>-${formatAdmMoney(o.discount)}</strong>` : ''}
          <div style="font-size:1.1rem;font-weight:900;color:var(--brand-dark);">الإجمالي النهائي: ${formatAdmMoney(o.total)} ${cur}</div>
        </div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;">
          <a class="btn btn-sm btn-whatsapp" href="https://wa.me/${waPhone}?text=${waText}" target="_blank" rel="noopener">💬 واتساب العميل</a>
          <a class="btn btn-sm btn-outline" href="tel:${esc(o.phone)}">📞 اتصال</a>
          <button class="btn btn-sm btn-outline" onclick="printAdmReceipt('${o.id}')">🖨️ طباعة الفاتورة</button>
          <button class="btn btn-sm btn-danger" onclick="deleteAdmOrder('${o.id}')">حذف</button>
        </div>
      </div>
    </div>
  `;
}

function assignOrderToDriver(orderId) {
  const o = adm.orders.find((x) => x.id === orderId);
  const sel = document.getElementById(`drvSel-${orderId}`);
  if (!o || !sel) return;
  const driver = adm.drivers.find((d) => d.id === sel.value);
  if (!driver) return;
  o.driverId = driver.id;
  o.driverName = driver.name;
  o.driverPhone = driver.phone;
  o.assignedAt = new Date().toISOString();
  o.status = 'delivering';
  saveAdmJSON(ADM_KEYS.orders, adm.orders);
  pushOrderToCloud(o);
  if (adm.bc) adm.bc.postMessage({ type: 'DRIVER_ASSIGNED', orderId, driverId: driver.id });
  updateNewOrdersCounter();
  renderAdmTab();
  admToast(`🛵 تم رفع الطلب #${orderId} للمندوب ${driver.name}`);
}

function updateAdmOrderStatus(orderId, newStatus) {
  const o = adm.orders.find((x) => x.id === orderId);
  if (!o) return;
  o.status = newStatus;
  saveAdmJSON(ADM_KEYS.orders, adm.orders);
  pushOrderToCloud(o);
  updateNewOrdersCounter();
  renderAdmTab();
  admToast(`✓ تم تحديث حالة الطلب #${orderId}`);
}

function deleteAdmOrder(orderId) {
  if (!confirm(`هل تريد حذف الطلب #${orderId}؟`)) return;
  adm.orders = adm.orders.filter((o) => o.id !== orderId);
  adm.knownOrderIds.delete(orderId);
  saveAdmJSON(ADM_KEYS.orders, adm.orders);
  updateNewOrdersCounter();
  renderAdmTab();
  admToast('تم حذف الطلب');
}

function printAdmReceipt(orderId) {
  const o = adm.orders.find((x) => x.id === orderId);
  if (!o) return;
  const cur = adm.settings.currency;
  const area = document.getElementById('receiptPrintArea');
  area.style.display = 'block';
  area.innerHTML = `
    <div dir="rtl" style="max-width:340px;margin:0 auto;font-family:Cairo,sans-serif;border:1px solid #000;padding:16px;">
      <h2 style="text-align:center;margin:0;">${esc(adm.settings.storeName)}</h2>
      <p style="text-align:center;margin:4px 0 10px;font-size:12px;">فاتورة #${o.id} — ${new Date(o.createdAt).toLocaleString('ar-EG')}</p>
      <p style="font-size:12px;margin:2px 0;"><strong>العميل:</strong> ${esc(o.customerName)} (${esc(o.phone)})</p>
      <p style="font-size:12px;margin:2px 0;"><strong>المنطقة:</strong> ${esc(o.areaName)}</p>
      <p style="font-size:12px;margin:2px 0;"><strong>العنوان:</strong> ${esc(o.street || o.address)} ${o.building ? '- عمارة ' + esc(o.building) : ''} ${o.floorApt ? '- ' + esc(o.floorApt) : ''}</p>
      ${o.notes ? `<p style="font-size:12px;margin:2px 0;"><strong>ملاحظات:</strong> ${esc(o.notes)}</p>` : ''}
      <hr/>
      <table style="width:100%;font-size:12px;border-collapse:collapse;">
        ${o.items.map((i) => `<tr><td>${esc(i.name)} (${esc(i.unitLabel)}) × ${i.qty}</td><td style="text-align:left;">${formatAdmMoney(i.price * i.qty)}</td></tr>`).join('')}
      </table>
      <hr/>
      <p style="display:flex;justify-content:space-between;font-size:12px;margin:3px 0;"><span>التوصيل:</span><span>${o.deliveryFee === 0 ? 'مجاني' : formatAdmMoney(o.deliveryFee) + ' ' + cur}</span></p>
      ${o.discount ? `<p style="display:flex;justify-content:space-between;font-size:12px;margin:3px 0;"><span>الخصم:</span><span>-${formatAdmMoney(o.discount)} ${cur}</span></p>` : ''}
      <h3 style="display:flex;justify-content:space-between;margin:6px 0 0;"><span>الإجمالي:</span><span>${formatAdmMoney(o.total)} ${cur}</span></h3>
      <p style="text-align:center;font-size:11px;margin-top:12px;">شكراً لتسوقك من ${esc(adm.settings.storeName)}</p>
    </div>
  `;
  setTimeout(() => { window.print(); area.style.display = 'none'; }, 150);
}

// ==================== DELIVERY DRIVERS MONITORING TAB ====================
function renderDriversTab(wrap) {
  const cur = adm.settings.currency;
  const todayStr = new Date().toISOString().slice(0, 10);
  const activeDelivering = adm.orders.filter((o) => o.status === 'delivering').length;
  const deliveredToday = adm.orders.filter((o) => o.status === 'delivered' && (o.deliveredAt || o.createdAt || '').slice(0, 10) === todayStr).length;

  const driverStats = adm.drivers.map((d) => {
    const orders = adm.orders.filter((o) => o.driverId === d.id);
    const todayOrders = orders.filter((o) => (o.createdAt || '').slice(0, 10) === todayStr);
    const inTransit = orders.filter((o) => o.status === 'delivering');
    const delivered = orders.filter((o) => o.status === 'delivered');
    const cashCollected = delivered
      .filter((o) => (o.payMethod || 'cash') === 'cash')
      .reduce((s, o) => s + Number(o.total || 0), 0);

    // Average delivery time in minutes
    const durations = delivered
      .filter((o) => o.assignedAt && o.deliveredAt)
      .map((o) => Math.max(1, Math.round((new Date(o.deliveredAt) - new Date(o.assignedAt)) / 60000)));
    const avgMin = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null;

    // Flag any active order out > 40 mins
    const delayed = inTransit.some((o) => o.assignedAt && (Date.now() - new Date(o.assignedAt).getTime()) > 40 * 60000);

    return { ...d, totalCount: orders.length, todayCount: todayOrders.length, inTransitCount: inTransit.length, deliveredCount: delivered.length, cashCollected, avgMin, delayed };
  });

  wrap.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">عدد المندوبين</div><div class="kpi-value">${adm.drivers.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">في الطريق الآن</div><div class="kpi-value" style="color:var(--accent);">${activeDelivering}</div></div>
      <div class="kpi-card"><div class="kpi-label">تم توصيلها اليوم</div><div class="kpi-value">${deliveredToday}</div></div>
      <div class="kpi-card"><div class="kpi-label">حالة التأخير</div><div class="kpi-value" style="color:${driverStats.some(x => x.delayed) ? 'var(--danger)' : 'var(--brand)'};">${driverStats.some(x => x.delayed) ? '⚠️ يوجد تأخير' : '✅ منتظم'}</div></div>
    </div>

    <div class="panel-card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <h3 class="section-title" style="margin:0;">🛵 مراقبة حسابات وأداء الدليفري</h3>
        <a href="delivery.html" target="_blank" class="btn btn-sm btn-primary">📱 فتح تطبيق الدليفري</a>
      </div>
      <form onsubmit="addAdmDriver(event)" class="form-grid-2">
        <div class="field"><label>اسم المندوب</label><input type="text" id="newDrvName" required placeholder="مثال: كريم سعيد" /></div>
        <div class="field"><label>رقم موبايل المندوب</label><input type="tel" id="newDrvPhone" required placeholder="010xxxxxxxx" /></div>
        <div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">➕ إضافة مندوب</button></div>
      </form>
    </div>

    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>المندوب</th>
            <th>أوردرات اليوم</th>
            <th>معه الآن</th>
            <th>تم توصيله</th>
            <th>متوسط التوصيل / الحالة</th>
            <th>تحصيل الكاش</th>
            <th>إجراء</th>
          </tr>
        </thead>
        <tbody>
          ${driverStats.map((d) => `<tr>
            <td><strong>🛵 ${esc(d.name)}</strong><br><small style="color:var(--text-muted);">${esc(d.phone)}</small></td>
            <td><strong>${d.todayCount}</strong></td>
            <td><span class="status-pill ${d.inTransitCount > 0 ? 'status-delivering' : 'status-delivered'}">${d.inTransitCount}</span></td>
            <td><strong>${d.deliveredCount}</strong> <small style="color:var(--text-muted);">(${d.totalCount} كلي)</small></td>
            <td>
              ${d.avgMin !== null ? `<strong>${d.avgMin} دقيقة</strong>` : '<small style="color:var(--text-muted);">—</small>'}
              ${d.delayed ? `<br><span class="status-pill status-cancelled">⚠️ متأخر (+40 د)</span>` : ''}
            </td>
            <td><strong style="color:var(--brand-dark);">${formatAdmMoney(d.cashCollected)} ${cur}</strong></td>
            <td>
              <div style="display:flex;gap:6px;">
                <button class="btn btn-sm btn-outline" onclick="openDriverProfile('${d.id}')">📊 البروفايل</button>
                <button class="btn btn-sm btn-danger" onclick="deleteAdmDriver('${d.id}')">حذف</button>
              </div>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function openDriverProfile(driverId) {
  const d = adm.drivers.find((x) => x.id === driverId);
  if (!d) return;
  const cur = adm.settings.currency;
  const todayStr = new Date().toISOString().slice(0, 10);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const allOrders = adm.orders.filter((o) => o.driverId === d.id);
  const todayOrders = allOrders.filter((o) => (o.createdAt || '').slice(0, 10) === todayStr);
  const weekOrders = allOrders.filter((o) => new Date(o.createdAt).getTime() >= weekAgo);
  const weekDelivered = weekOrders.filter((o) => o.status === 'delivered');
  const weekCash = weekDelivered
    .filter((o) => (o.payMethod || 'cash') === 'cash')
    .reduce((s, o) => s + Number(o.total || 0), 0);

  document.getElementById('admDrvTitle').textContent = `🛵 بروفايل المندوب: ${d.name}`;
  document.getElementById('admDrvBody').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
      <div><strong>📞 الموبايل:</strong> ${esc(d.phone)}</div>
      <a class="btn btn-sm btn-outline" href="tel:${esc(d.phone)}">اتصال بالمندوب</a>
    </div>
    <div class="kpi-grid" style="margin-bottom:14px;">
      <div class="kpi-card"><div class="kpi-label">أوردرات اليوم</div><div class="kpi-value">${todayOrders.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">آخر 7 أيام</div><div class="kpi-value" style="color:var(--brand);">${weekOrders.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">تم تسليمها (7 أيام)</div><div class="kpi-value">${weekDelivered.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">تحصيل كاش (7 أيام)</div><div class="kpi-value" style="font-size:1.15rem;">${formatAdmMoney(weekCash)} ${cur}</div></div>
    </div>
    <h4 style="margin:0 0 8px;font-size:0.9rem;">📋 سجل أوردرات المندوب</h4>
    ${
      allOrders.length === 0
        ? `<p style="color:var(--text-muted);font-size:0.85rem;margin:0;">لا توجد أوردرات مسجلة لهذا المندوب حتى الآن.</p>`
        : `<table class="order-items-table">
             <thead><tr><th>الطلب</th><th>العميل</th><th>المنطقة</th><th>الإجمالي</th><th>الحالة</th></tr></thead>
             <tbody>
               ${allOrders.slice(0, 15).map((o) => `<tr>
                 <td><strong>#${o.id}</strong><br><small style="color:var(--text-muted);">${new Date(o.createdAt).toLocaleDateString('ar-EG')}</small></td>
                 <td>${esc(o.customerName)}</td>
                 <td><small>${esc(o.areaName)}</small></td>
                 <td><strong>${formatAdmMoney(o.total)} ${cur}</strong></td>
                 <td><span class="status-pill ${(ADM_STATUS_META[o.status] || ADM_STATUS_META.new).cls}">${(ADM_STATUS_META[o.status] || ADM_STATUS_META.new).label}</span></td>
               </tr>`).join('')}
             </tbody>
           </table>`
    }
  `;
  openAdmModal('admDriverModal');
}

function addAdmDriver(event) {
  event.preventDefault();
  adm.drivers.push({
    id: `drv-${Date.now()}`,
    name: document.getElementById('newDrvName').value.trim(),
    phone: document.getElementById('newDrvPhone').value.trim()
  });
  saveAdmJSON(ADM_KEYS.drivers, adm.drivers);
  renderAdmTab();
  admToast('✅ تم إضافة المندوب');
}

function deleteAdmDriver(id) {
  if (adm.drivers.length <= 1) { admToast('لازم يكون فيه مندوب واحد على الأقل'); return; }
  adm.drivers = adm.drivers.filter((d) => d.id !== id);
  saveAdmJSON(ADM_KEYS.drivers, adm.drivers);
  renderAdmTab();
  admToast('تم حذف المندوب');
}

// ==================== CUSTOMERS DIRECTORY TAB ====================
function renderCustomersTab(wrap) {
  const cur = adm.settings.currency;
  const map = new Map();
  adm.orders.forEach((o) => {
    const key = String(o.phone || o.customerName).trim();
    const prev = map.get(key) || {
      name: o.customerName,
      phone: o.phone,
      area: o.areaName,
      address: `${o.street || o.address} ${o.building ? '• عمارة ' + o.building : ''}`,
      count: 0,
      spent: 0,
      lastDate: o.createdAt
    };
    prev.count += 1;
    if (o.status !== 'cancelled') prev.spent += Number(o.total || 0);
    if (new Date(o.createdAt) > new Date(prev.lastDate)) prev.lastDate = o.createdAt;
    map.set(key, prev);
  });

  const customers = Array.from(map.values()).sort((a, b) => b.spent - a.spent);
  if (customers.length === 0) {
    wrap.innerHTML = `<div class="empty-state"><div class="empty-emoji">👥</div><h3>سجل العملاء فاضي لسه</h3><p>يتكوّن سجل عملائك تلقائياً بمجرد وصول الطلبات عشان تعرف العملاء الدائمين وأكثرهم طلباً.</p></div>`;
    return;
  }

  wrap.innerHTML = `
    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead><tr><th>العميل</th><th>الموبايل</th><th>المنطقة والعنوان</th><th>عدد الطلبات</th><th>إجمالي المشتريات</th><th>تواصل</th></tr></thead>
        <tbody>
          ${customers.map((c) => {
            const digits = String(c.phone || '').replace(/[^\d]/g, '');
            const wa = digits.startsWith('20') ? digits : `2${digits}`;
            return `<tr>
              <td><strong>${esc(c.name)}</strong><br><small style="color:var(--text-muted);">آخر طلب: ${new Date(c.lastDate).toLocaleDateString('ar-EG')}</small></td>
              <td>${esc(c.phone)}</td>
              <td><small>${esc(c.area)}<br>${esc(c.address)}</small></td>
              <td><strong>${c.count}</strong></td>
              <td><strong style="color:var(--brand-dark);">${formatAdmMoney(c.spent)} ${cur}</strong></td>
              <td><a class="btn btn-sm btn-whatsapp" href="https://wa.me/${wa}" target="_blank" rel="noopener">واتساب</a></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ==================== PRODUCTS TAB (4 CATEGORIES) ====================
function renderProductsTab(wrap) {
  let list = [...adm.products];
  if (adm.prodCatFilter !== 'all') list = list.filter((p) => p.category === adm.prodCatFilter);
  if (adm.prodSearch) {
    const q = adm.prodSearch.toLowerCase();
    list = list.filter((p) => p.name.toLowerCase().includes(q));
  }

  wrap.innerHTML = `
    <div class="panel-card" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;flex:1;">
        <input type="text" class="sort-select" style="min-width:200px;padding:8px 12px;" placeholder="🔍 ابحث باسم الصنف..."
          value="${esc(adm.prodSearch)}" oninput="adm.prodSearch=this.value; renderAdmTab();" />
        <select class="sort-select" style="padding:8px 10px;" onchange="adm.prodCatFilter=this.value; renderAdmTab();">
          <option value="all" ${adm.prodCatFilter === 'all' ? 'selected' : ''}>كل الأقسام (6)</option>
          ${CATEGORIES.filter((c) => c.id !== 'all')
            .map((c) => `<option value="${c.id}" ${adm.prodCatFilter === c.id ? 'selected' : ''}>${c.emoji} ${c.name}</option>`)
            .join('')}
        </select>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary btn-sm" onclick="openAdmProductModal()">➕ إضافة صنف جديد</button>
        <button class="btn btn-danger btn-sm" onclick="clearAllProductsForFreshStart()">🗑️ مسح الكل والبدء من الصفر</button>
        <button class="btn btn-outline btn-sm" onclick="restoreDefaultProducts()">↩️ استعادة الافتراضي</button>
      </div>
    </div>

    ${
      list.length === 0
        ? `<div class="empty-state">
             <div class="empty-emoji">🧺</div>
             <h3>لا توجد أصناف حالياً</h3>
             <p>اضغط على <strong>"➕ إضافة صنف جديد"</strong> لإضافة بضاعتك الحقيقية في الأقسام الأربعة.</p>
             <button class="btn btn-primary" onclick="openAdmProductModal()">➕ إضافة أول صنف</button>
           </div>`
        : `<div class="admin-table-wrap">
             <table class="admin-table">
               <thead><tr><th>الصنف والصورة</th><th>القسم</th><th>السعر الحالي</th><th>قبل الخصم</th><th>التوفر</th><th>إجراءات</th></tr></thead>
               <tbody>
                 ${list.map((p) => `<tr>
                   <td>
                     <div class="admin-prod-cell">
                       ${p.image ? `<img class="admin-prod-thumb" src="${p.image}" alt="" />` : `<div class="admin-prod-thumb">${p.emoji || '🥬'}</div>`}
                       <div><strong>${esc(p.name)}</strong><br><small style="color:var(--text-muted);">${esc(p.unit)}</small></div>
                     </div>
                   </td>
                   <td>${CATEGORIES.find((c) => c.id === p.category)?.name || '—'}</td>
                   <td><input type="number" step="0.5" min="1" class="inline-price-input" value="${p.price}" onchange="quickUpdatePrice('${p.id}', this.value)" /> <small>${adm.settings.currency}</small></td>
                   <td>${p.oldPrice ? `<span style="text-decoration:line-through;color:var(--text-light);">${formatAdmMoney(p.oldPrice)}</span>` : '—'}</td>
                   <td><button class="status-pill ${p.inStock ? 'status-delivered' : 'status-cancelled'}" onclick="toggleAdmStock('${p.id}')">${p.inStock ? '✓ متوفر' : 'نفذت'}</button></td>
                   <td>
                     <div style="display:flex;gap:6px;">
                       <button class="btn btn-sm btn-outline" onclick="openAdmProductModal('${p.id}')">تعديل / صورة</button>
                       <button class="btn btn-sm btn-danger" onclick="deleteAdmProduct('${p.id}')">حذف</button>
                     </div>
                   </td>
                 </tr>`).join('')}
               </tbody>
             </table>
           </div>`
    }
  `;
}

function quickUpdatePrice(id, val) {
  const num = Number(val);
  if (!num || num <= 0) return;
  const p = adm.products.find((x) => x.id === id);
  if (!p) return;
  p.price = num;
  saveAdmJSON(ADM_KEYS.products, adm.products);
  admToast(`✓ تم تعديل سعر "${p.name}" إلى ${num} ${adm.settings.currency}`);
}

function toggleAdmStock(id) {
  const p = adm.products.find((x) => x.id === id);
  if (!p) return;
  p.inStock = !p.inStock;
  saveAdmJSON(ADM_KEYS.products, adm.products);
  renderAdmTab();
  admToast(p.inStock ? '✓ الصنف متوفر الآن' : 'تم إيقاف الصنف مؤقتاً');
}

function clearAllProductsForFreshStart() {
  if (!confirm('هل أنت متأكد من مسح كل الأصناف الموجودة لتضيف أصناف محلك فقط من الصفر؟')) return;
  adm.products = [];
  saveAdmJSON(ADM_KEYS.products, adm.products);
  renderAdmTab();
  admToast('تم مسح الأصناف — يمكنك الآن إضافة أصنافك فقط');
}

function restoreDefaultProducts() {
  if (!confirm('سيتم استعادة قائمة الأصناف الافتراضية. متابعة؟')) return;
  adm.products = JSON.parse(JSON.stringify(DEFAULT_PRODUCTS));
  saveAdmJSON(ADM_KEYS.products, adm.products);
  renderAdmTab();
  admToast('تمت استعادة الأصناف الافتراضية');
}

function openAdmProductModal(id = '') {
  const catSel = document.getElementById('admPeCategory');
  catSel.innerHTML = CATEGORIES.filter((c) => c.id !== 'all')
    .map((c) => `<option value="${c.id}">${c.emoji} ${c.name}</option>`)
    .join('');

  document.getElementById('presetThumbsBox').innerHTML = PRESET_IMAGES.map(
    (src) => `<button type="button" class="preset-thumb-btn" onclick="pickPresetImage('${src}')"><img src="${src}" alt="" /></button>`
  ).join('');

  const p = id ? adm.products.find((x) => x.id === id) : null;
  document.getElementById('admPeTitle').textContent = p ? `تعديل: ${p.name}` : 'إضافة صنف جديد';
  document.getElementById('admPeId').value = p?.id || '';
  document.getElementById('admPeName').value = p?.name || '';
  document.getElementById('admPeCategory').value = p?.category || 'vegetables';
  document.getElementById('admPePrice').value = p?.price ?? '';
  document.getElementById('admPeOldPrice').value = p?.oldPrice || '';
  document.getElementById('admPeUnit').value = p?.unit || 'كيلو';
  document.getElementById('admPeBadge').value = p?.badge || '';
  document.getElementById('admPeImage').value = p?.image || '';
  document.getElementById('admPeDesc').value = p?.desc || '';
  document.getElementById('admPeInStock').checked = p ? p.inStock : true;
  document.getElementById('admPeFeatured').checked = p ? !!p.featured : false;
  document.getElementById('admPeHalfOption').checked = p ? (Array.isArray(p.unitOptions) && p.unitOptions.length > 1) : true;
  document.getElementById('admPeFile').value = '';
  updateImgPreview(p?.image || '');
  openAdmModal('admProductModal');
}

function pickPresetImage(src) {
  document.getElementById('admPeImage').value = src;
  updateImgPreview(src);
}

function updateImgPreview(src) {
  const box = document.getElementById('admImgPreview');
  box.innerHTML = src ? `<img src="${esc(src)}" alt="معاينة" onerror="this.parentNode.textContent='🖼️'" />` : '🥬';
}

function handleImageFileSelect(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 560;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      document.getElementById('admPeImage').value = dataUrl;
      updateImgPreview(dataUrl);
      admToast('✓ تم تجهيز الصورة بنجاح');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function saveAdmProduct(event) {
  event.preventDefault();
  const id = document.getElementById('admPeId').value;
  const unit = document.getElementById('admPeUnit').value.trim();
  const withMulti = document.getElementById('admPeHalfOption').checked;
  const unitOptions = withMulti
    ? [{ label: `نصف ${unit}`, multiplier: 0.5 }, { label: `1 ${unit}`, multiplier: 1 }, { label: `2 ${unit}`, multiplier: 2 }]
    : [{ label: unit, multiplier: 1 }];

  const payload = {
    id: id || `p-${Date.now()}`,
    name: document.getElementById('admPeName').value.trim(),
    category: document.getElementById('admPeCategory').value,
    price: Number(document.getElementById('admPePrice').value),
    oldPrice: Number(document.getElementById('admPeOldPrice').value) || 0,
    unit,
    unitOptions,
    badge: document.getElementById('admPeBadge').value.trim(),
    image: document.getElementById('admPeImage').value.trim(),
    desc: document.getElementById('admPeDesc').value.trim(),
    emoji: '🥬',
    inStock: document.getElementById('admPeInStock').checked,
    featured: document.getElementById('admPeFeatured').checked
  };

  if (id) {
    const idx = adm.products.findIndex((p) => p.id === id);
    if (idx !== -1) adm.products[idx] = { ...adm.products[idx], ...payload };
  } else {
    adm.products.unshift(payload);
  }

  saveAdmJSON(ADM_KEYS.products, adm.products);
  closeAdmModal('admProductModal');
  renderAdmTab();
  admToast('✅ تم حفظ الصنف وتحديث المتجر فوراً');
}

function deleteAdmProduct(id) {
  const p = adm.products.find((x) => x.id === id);
  if (!confirm(`هل أنت متأكد من حذف "${p?.name || 'هذا الصنف'}"؟`)) return;
  adm.products = adm.products.filter((x) => x.id !== id);
  saveAdmJSON(ADM_KEYS.products, adm.products);
  renderAdmTab();
  admToast('تم حذف الصنف من المتجر');
}

// ==================== COUPONS TAB ====================
function renderCouponsTab(wrap) {
  wrap.innerHTML = `
    <div class="panel-card">
      <h3 class="section-title" style="margin-bottom:12px;">➕ إضافة كوبون خصم جديد</h3>
      <form onsubmit="addAdmCoupon(event)" class="form-grid-2">
        <div class="field"><label>كود الخصم (إنجليزي بدون مسافات)</label><input type="text" id="cpCode" required placeholder="مثال: EID15" style="text-transform:uppercase;" /></div>
        <div class="field">
          <label>نوع الخصم</label>
          <select id="cpType">
            <option value="percent">نسبة مئوية (%)</option>
            <option value="fixed">مبلغ ثابت (${adm.settings.currency})</option>
            <option value="free_ship">توصيل مجاني</option>
          </select>
        </div>
        <div class="field"><label>قيمة الخصم</label><input type="number" id="cpValue" min="0" value="10" /></div>
        <div class="field"><label>وصف يظهر للعميل</label><input type="text" id="cpLabel" required placeholder="مثال: خصم 10% بمناسبة الافتتاح" /></div>
        <div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">إضافة الكوبون</button></div>
      </form>
    </div>

    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead><tr><th>الكود</th><th>النوع والقيمة</th><th>الوصف</th><th>الحالة</th><th>حذف</th></tr></thead>
        <tbody>
          ${adm.coupons.map((c, idx) => `<tr>
            <td><strong>${esc(c.code)}</strong></td>
            <td>${c.type === 'percent' ? c.value + '%' : c.type === 'fixed' ? c.value + ' ' + adm.settings.currency : 'توصيل مجاني'}</td>
            <td>${esc(c.label)}</td>
            <td><button class="status-pill ${c.active !== false ? 'status-delivered' : 'status-cancelled'}" onclick="toggleAdmCoupon(${idx})">${c.active !== false ? 'مفعّل' : 'متوقف'}</button></td>
            <td><button class="btn btn-sm btn-danger" onclick="deleteAdmCoupon(${idx})">حذف</button></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function addAdmCoupon(event) {
  event.preventDefault();
  const code = document.getElementById('cpCode').value.trim().toUpperCase();
  if (!code) return;
  adm.coupons.unshift({
    code,
    type: document.getElementById('cpType').value,
    value: Number(document.getElementById('cpValue').value) || 0,
    label: document.getElementById('cpLabel').value.trim(),
    active: true
  });
  saveAdmJSON(ADM_KEYS.coupons, adm.coupons);
  renderAdmTab();
  admToast(`✅ تم تفعيل كود الخصم ${code}`);
}

function toggleAdmCoupon(idx) {
  if (!adm.coupons[idx]) return;
  adm.coupons[idx].active = adm.coupons[idx].active === false;
  saveAdmJSON(ADM_KEYS.coupons, adm.coupons);
  renderAdmTab();
}

function deleteAdmCoupon(idx) {
  if (!confirm('حذف هذا الكوبون؟')) return;
  adm.coupons.splice(idx, 1);
  saveAdmJSON(ADM_KEYS.coupons, adm.coupons);
  renderAdmTab();
  admToast('تم حذف الكوبون');
}

// ==================== AREAS TAB ====================
function renderAreasTab(wrap) {
  wrap.innerHTML = `
    <div class="panel-card">
      <h3 class="section-title" style="margin-bottom:12px;">➕ إضافة منطقة توصيل جديدة</h3>
      <form onsubmit="addAdmArea(event)" class="form-grid-2">
        <div class="field"><label>اسم المنطقة / الحي</label><input type="text" id="newAreaName" required placeholder="مثال: حي السلام" /></div>
        <div class="field"><label>رسوم التوصيل (${adm.settings.currency})</label><input type="number" id="newAreaFee" required min="0" value="20" /></div>
        <div class="field"><label>وقت التوصيل المتوقع</label><input type="text" id="newAreaEta" required value="30 د" /></div>
        <div class="field" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">إضافة المنطقة</button></div>
      </form>
    </div>

    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead><tr><th>المنطقة</th><th>رسوم التوصيل</th><th>الوقت المتوقع</th><th>حذف</th></tr></thead>
        <tbody>
          ${adm.areas.map((a) => `<tr><td><strong>${esc(a.name)}</strong></td><td>${a.fee} ${adm.settings.currency}</td><td>${esc(a.eta)}</td><td><button class="btn btn-sm btn-danger" onclick="deleteAdmArea('${a.id}')">حذف</button></td></tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function addAdmArea(event) {
  event.preventDefault();
  adm.areas.push({
    id: `area-${Date.now()}`,
    name: document.getElementById('newAreaName').value.trim(),
    fee: Number(document.getElementById('newAreaFee').value) || 0,
    eta: document.getElementById('newAreaEta').value.trim() || '30 د'
  });
  saveAdmJSON(ADM_KEYS.areas, adm.areas);
  renderAdmTab();
  admToast('✅ تم إضافة المنطقة');
}

function deleteAdmArea(id) {
  if (adm.areas.length <= 1) { admToast('لازم يكون فيه منطقة توصيل واحدة على الأقل'); return; }
  adm.areas = adm.areas.filter((a) => a.id !== id);
  saveAdmJSON(ADM_KEYS.areas, adm.areas);
  renderAdmTab();
  admToast('تم حذف المنطقة');
}

// ==================== SETTINGS, BANNER CMS & CLOUD SYNC ====================
function renderSettingsTab(wrap) {
  const s = adm.settings;
  wrap.innerHTML = `
    <div class="panel-card">
      <h3 class="section-title" style="margin-bottom:12px;">🖼️ تعديل واجهة المتجر (البنر الرئيسي)</h3>
      <form onsubmit="saveAdmSettings(event)">
        <div class="form-grid-2">
          <div class="field"><label>عنوان البنر الرئيسي</label><input type="text" id="stHeroTitle" value="${esc(s.heroTitle || 'خضار وفاكهة أسواق البركة لحد باب بيتك')}" /></div>
          <div class="field"><label>وصف البنر الرئيسي</label><input type="text" id="stHeroSub" value="${esc(s.heroSubtitle || 'بننقي لك أحلى حباية بإيدينا ونوصلها لك خلال 30 دقيقة بأحسن سعر وجودة مضمونة.')}" /></div>
        </div>

        <h3 class="section-title" style="margin:18px 0 12px;">🏪 إعدادات المتجر والأمان</h3>
        <div class="form-grid-2">
          <div class="field"><label>اسم المحل</label><input type="text" id="stName" value="${esc(s.storeName)}" required /></div>
          <div class="field"><label>رقم الهاتف الظاهر للعملاء</label><input type="text" id="stPhone" value="${esc(s.displayPhone)}" required /></div>
          <div class="field"><label>رقم واتساب استقبال الطلبات (مع 20)</label><input type="text" id="stWa" value="${esc(s.whatsapp)}" required /></div>
          <div class="field"><label>حد التوصيل المجاني (${s.currency})</label><input type="number" id="stFree" value="${s.freeShipThreshold}" required /></div>
          <div class="field"><label>حساب إنستاباي</label><input type="text" id="stInsta" value="${esc(s.instapayHandle)}" /></div>
          <div class="field"><label>أرقام فودافون كاش (افصل بينهم بفاصلة , أو سطر جديد)</label><input type="text" id="stWallet" value="${esc((s.walletNumbers && s.walletNumbers.length ? s.walletNumbers : [s.walletNumber]).join(', '))}" /></div>
          <div class="field"><label>الرقم السري للأدمن (PIN)</label><input type="text" id="stPin" value="${esc(s.adminPin)}" required /></div>
          <div class="field"><label>عنوان المحل ومواعيد العمل</label><input type="text" id="stAddr" value="${esc(s.address)}" /></div>
        </div>

        <h3 class="section-title" style="margin:18px 0 12px;">🔗 روابط السوشيال ميديا (اترك الخانة فارغة لإخفائها)</h3>
        <div class="form-grid-2">
          <div class="field"><label>رابط صفحة فيسبوك</label><input type="url" id="stFb" value="${esc(s.socialLinks?.facebook || '')}" placeholder="https://facebook.com/..." /></div>
          <div class="field"><label>رابط جروب الواتساب</label><input type="url" id="stWaGrp" value="${esc(s.socialLinks?.whatsappGroup || '')}" placeholder="https://chat.whatsapp.com/..." /></div>
          <div class="field"><label>رابط إنستجرام</label><input type="url" id="stIg" value="${esc(s.socialLinks?.instagram || '')}" placeholder="https://instagram.com/..." /></div>
        </div>

        <h3 class="section-title" style="margin:18px 0 12px;">🏪 فروع المحل (اسم الفرع : العنوان — كل فرع في سطر)</h3>
        <div class="field">
          <textarea id="stBranches" rows="3" placeholder="الفرع الرئيسي : شارع السوق">${esc((s.branches || DEFAULT_SETTINGS.branches).map((b) => `${b.name} : ${b.address}`).join('\n'))}</textarea>
        </div>

        <div class="panel-card" style="background:#f0fdf4;border-color:#bbf7d0;margin-top:16px;">
          <h4 style="margin:0 0 6px;color:var(--brand-dark);">☁️ ربط سحابي (اختياري لاستقبال طلبات كل العملاء من موبايلاتهم)</h4>
          <p style="margin:0 0 10px;font-size:0.82rem;color:var(--text-muted);">
            ضع رابط قاعدة بيانات <strong>Firebase Realtime DB</strong> مجانية هنا عشان الطلبات من موبايلات كل العملاء توصلك في لوحة الأدمن دي فوراً من أي مكان.
          </p>
          <div class="field">
            <label>رابط Firebase Realtime DB</label>
            <input type="url" id="stFirebase" value="${esc(s.firebaseUrl || '')}" placeholder="https://your-app-default-rtdb.firebaseio.com" />
          </div>
          <div class="form-grid-2" style="margin-top:10px;">
            <div class="field">
              <label>Firebase API Key (لتفعيل SMS و Google الحقيقي)</label>
              <input type="text" id="stFbApiKey" value="${esc(s.firebaseApiKey || '')}" placeholder="AIzaSy..." />
            </div>
            <div class="field">
              <label>Firebase Auth Domain</label>
              <input type="text" id="stFbAuthDomain" value="${esc(s.firebaseAuthDomain || '')}" placeholder="asowak-elbarka.firebaseapp.com" />
            </div>
          </div>
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
          <button type="submit" class="btn btn-primary">💾 حفظ جميع الإعدادات</button>
          <button type="button" class="btn btn-outline" onclick="exportBackupJSON()">⬇️ تحميل نسخة احتياطية (JSON)</button>
        </div>
      </form>
    </div>
  `;
}

function saveAdmSettings(event) {
  event.preventDefault();
  const walletList = document.getElementById('stWallet').value
    .split(/[\s,،\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  adm.settings = {
    ...adm.settings,
    heroTitle: document.getElementById('stHeroTitle').value.trim(),
    heroSubtitle: document.getElementById('stHeroSub').value.trim(),
    storeName: document.getElementById('stName').value.trim(),
    displayPhone: document.getElementById('stPhone').value.trim(),
    whatsapp: document.getElementById('stWa').value.trim(),
    freeShipThreshold: Number(document.getElementById('stFree').value) || 250,
    instapayHandle: document.getElementById('stInsta').value.trim(),
    walletNumbers: walletList.length ? walletList : ['01000000000'],
    walletNumber: walletList[0] || '01000000000',
    socialLinks: {
      facebook: document.getElementById('stFb').value.trim(),
      whatsappGroup: document.getElementById('stWaGrp').value.trim(),
      instagram: document.getElementById('stIg').value.trim()
    },
    branches: document.getElementById('stBranches').value
      .split('\n')
      .map((line, i) => {
        const parts = line.split(':');
        const name = (parts[0] || '').trim();
        const address = (parts.slice(1).join(':') || '').trim();
        return name ? { id: `br-${i + 1}`, name, address } : null;
      })
      .filter(Boolean),
    adminPin: document.getElementById('stPin').value.trim() || '1234',
    address: document.getElementById('stAddr').value.trim(),
    firebaseUrl: document.getElementById('stFirebase').value.trim(),
    firebaseApiKey: document.getElementById('stFbApiKey').value.trim(),
    firebaseAuthDomain: document.getElementById('stFbAuthDomain').value.trim()
  };
  saveAdmJSON(ADM_KEYS.settings, adm.settings);
  document.getElementById('admHeaderName').textContent = `لوحة أدمن ${adm.settings.storeName}`;
  startCloudPollingIfConfigured();
  admToast('✅ تم حفظ الإعدادات وتحديث واجهة المتجر');
}

function exportBackupJSON() {
  const payload = {
    settings: adm.settings,
    areas: adm.areas,
    products: adm.products,
    coupons: adm.coupons,
    orders: adm.orders,
    exportedAt: new Date().toISOString()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `asowak-elbarka-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
}

// ==================== HELPERS ====================
function openAdmModal(id) { document.getElementById(id).classList.add('open'); }
function closeAdmModal(id) { document.getElementById(id).classList.remove('open'); }
function formatAdmMoney(n) { const v = Number(n) || 0; return Number.isInteger(v) ? String(v) : v.toFixed(1); }
function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function admToast(msg) {
  const c = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.25s'; setTimeout(() => el.remove(), 260); }, 2500);
}
