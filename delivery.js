// ==================== DELIVERY DRIVER APP ====================
const DRV_KEYS = {
  drivers: 'brk_drivers_v1',
  orders: 'brk_orders_v1',
  settings: 'brk_settings_v1',
  activeDriver: 'brk_active_driver_v1'
};

const DEFAULT_DRIVERS = [
  { id: 'drv-1', name: 'أحمد علي', phone: '01011111111' },
  { id: 'drv-2', name: 'محمود حسن', phone: '01022222222' }
];

let drv = {
  drivers: loadDrvJSON(DRV_KEYS.drivers, DEFAULT_DRIVERS),
  orders: loadDrvJSON(DRV_KEYS.orders, []),
  settings: loadDrvJSON(DRV_KEYS.settings, DEFAULT_SETTINGS),
  activeDriverId: localStorage.getItem(DRV_KEYS.activeDriver) || DEFAULT_DRIVERS[0].id,
  knownAssignedIds: new Set(),
  bc: null
};

function loadDrvJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(fallback));
  } catch {
    return JSON.parse(JSON.stringify(fallback));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
  drv.knownAssignedIds = new Set(getMyOrders().map((o) => o.id));
  populateDriverSelect();
  renderDriverView();
  pollDriverCloud();
  setInterval(pollDriverCloud, 5000);

  if ('BroadcastChannel' in window) {
    drv.bc = new BroadcastChannel('asowak_elbarka_orders');
    drv.bc.onmessage = (e) => {
      if (e.data?.type === 'DRIVER_ASSIGNED' || e.data?.type === 'DATA_UPDATED') {
        syncDriverOrders();
      }
    };
  }

  window.addEventListener('storage', (e) => {
    if (e.key === DRV_KEYS.orders || e.key === DRV_KEYS.drivers) {
      syncDriverOrders();
    }
  });
});

function populateDriverSelect() {
  const sel = document.getElementById('driverSelect');
  if (!sel) return;
  if (!drv.drivers.some((d) => d.id === drv.activeDriverId) && drv.drivers.length > 0) {
    drv.activeDriverId = drv.drivers[0].id;
  }
  sel.innerHTML = drv.drivers.map((d) => `<option value="${d.id}" ${d.id === drv.activeDriverId ? 'selected' : ''}>🛵 ${escDrv(d.name)}</option>`).join('');
}

function selectActiveDriver(id) {
  drv.activeDriverId = id;
  localStorage.setItem(DRV_KEYS.activeDriver, id);
  drv.knownAssignedIds = new Set(getMyOrders().map((o) => o.id));
  renderDriverView();
}

function getMyOrders() {
  return drv.orders.filter((o) => o.driverId === drv.activeDriverId);
}

function syncDriverOrders() {
  drv.drivers = loadDrvJSON(DRV_KEYS.drivers, DEFAULT_DRIVERS);
  drv.orders = loadDrvJSON(DRV_KEYS.orders, []);
  populateDriverSelect();

  const myOrders = getMyOrders();
  const newOnes = myOrders.filter((o) => o.status === 'delivering' && !drv.knownAssignedIds.has(o.id));
  drv.knownAssignedIds = new Set(myOrders.map((o) => o.id));

  if (newOnes.length > 0) {
    playDrvChime();
    const banner = document.getElementById('drvAlertBanner');
    document.getElementById('drvAlertText').textContent = `🔔 وصلك أوردر جديد #${newOnes[0].id} — ${newOnes[0].customerName} (${newOnes[0].areaName})`;
    banner.classList.remove('hidden');
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(`أوردر جديد للتوصيل #${newOnes[0].id}`, {
        body: `${newOnes[0].customerName} — ${newOnes[0].areaName}`,
        icon: 'assets/logo.jpg'
      });
    }
  }
  renderDriverView();
}

function renderDriverView() {
  const myOrders = getMyOrders();
  const active = myOrders.filter((o) => o.status === 'delivering');
  const delivered = myOrders.filter((o) => o.status === 'delivered');
  const cur = drv.settings.currency || 'ج.م';

  document.getElementById('drvKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">أوردرات في الطريق</div><div class="kpi-value" style="color:var(--accent);">${active.length}</div></div>
    <div class="kpi-card"><div class="kpi-label">تم توصيلها</div><div class="kpi-value">${delivered.length}</div></div>
  `;

  const listEl = document.getElementById('drvOrdersList');
  if (myOrders.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-emoji">🛵</div>
        <h3>لا توجد أوردرات مرفوعة لك حالياً</h3>
        <p>أول ما الإدارة ترفع لك أوردر، هيظهر هنا فوراً مع صوت تنبيه.</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = myOrders.map((o) => {
    const isDone = o.status === 'delivered';
    const mapsUrl = o.gps ? `https://maps.google.com/?q=${o.gps.lat},${o.gps.lng}` : '';
    return `
      <div class="order-card" style="border-color:${isDone ? '#bbf7d0' : '#fdba74'};">
        <div class="order-head">
          <div>
            <div class="order-id">#${o.id} — ${escDrv(o.customerName)}</div>
            <small style="color:var(--text-muted);">${new Date(o.createdAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</small>
          </div>
          <span class="status-pill ${isDone ? 'status-delivered' : 'status-delivering'}">${isDone ? '✅ تم التوصيل' : '🛵 جاري التوصيل'}</span>
        </div>

        <div style="font-size:0.86rem;line-height:1.6;margin-bottom:10px;">
          <div><strong>📍 المنطقة:</strong> ${escDrv(o.areaName)}</div>
          <div><strong>🏠 العنوان:</strong> ${escDrv(o.street || o.address)} ${o.building ? '• عمارة ' + escDrv(o.building) : ''} ${o.floorApt ? '• ' + escDrv(o.floorApt) : ''}</div>
          ${o.landmark ? `<div><strong>📌 علامة:</strong> ${escDrv(o.landmark)}</div>` : ''}
          <div><strong>💳 الدفع:</strong> ${escDrv(o.payLabel)} — <strong style="color:var(--brand-dark);">الإجمالي: ${o.total} ${cur}</strong></div>
        </div>

        <div style="background:var(--surface-alt);border-radius:10px;padding:8px 10px;font-size:0.82rem;margin-bottom:10px;">
          ${o.items.map((i) => `• ${escDrv(i.name)} (${escDrv(i.unitLabel)}) × ${i.qty}`).join('<br>')}
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a class="btn btn-sm btn-outline" href="tel:${escDrv(o.phone)}">📞 اتصال بالعميل</a>
          ${mapsUrl ? `<a class="btn btn-sm btn-primary" href="${mapsUrl}" target="_blank" rel="noopener">🗺️ فتح الموقع (GPS)</a>` : ''}
          ${!isDone ? `<button class="btn btn-sm btn-whatsapp" onclick="markOrderDelivered('${o.id}')">✅ تم التوصيل</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function markOrderDelivered(orderId) {
  const o = drv.orders.find((x) => x.id === orderId);
  if (!o) return;
  o.status = 'delivered';
  o.deliveredAt = new Date().toISOString();
  localStorage.setItem(DRV_KEYS.orders, JSON.stringify(drv.orders));
  if (drv.bc) drv.bc.postMessage({ type: 'DATA_UPDATED', key: DRV_KEYS.orders });
  const fbUrl = (drv.settings.firebaseUrl || DEFAULT_SETTINGS.firebaseUrl || '').trim().replace(/\/$/, '');
  if (fbUrl) {
    fetch(`${fbUrl}/orders/${o.id}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(o)
    }).catch(() => {});
  }
  renderDriverView();
  drvToast(`✅ تم تسجيل توصيل الطلب #${orderId}`);
}

function requestDriverNotifications() {
  if ('Notification' in window) {
    Notification.requestPermission().then((p) => {
      if (p === 'granted') { playDrvChime(); drvToast('🔔 تم تفعيل تنبيهات الدليفري'); }
    });
  }
}

function playDrvChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [587.33, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.14 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.3);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.32);
    });
  } catch {}
}

function escDrv(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function drvToast(msg) {
  const c = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => { el.remove(); }, 2300);
}

async function pollDriverCloud() {
  const fbUrl = (drv.settings.firebaseUrl || DEFAULT_SETTINGS.firebaseUrl || '').trim().replace(/\/$/, '');
  if (!fbUrl) return;
  try {
    const [oRes, dRes] = await Promise.all([
      fetch(`${fbUrl}/orders.json`).then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch(`${fbUrl}/drivers.json`).then((r) => r.ok ? r.json() : null).catch(() => null)
    ]);
    if (Array.isArray(dRes) && dRes.length > 0) {
      drv.drivers = dRes;
      localStorage.setItem(DRV_KEYS.drivers, JSON.stringify(dRes));
      populateDriverSelect();
    }
    if (oRes) {
      drv.orders = Object.values(oRes).filter((o) => o && o.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      localStorage.setItem(DRV_KEYS.orders, JSON.stringify(drv.orders));
      const myOrders = getMyOrders();
      const newOnes = myOrders.filter((o) => o.status === 'delivering' && !drv.knownAssignedIds.has(o.id));
      drv.knownAssignedIds = new Set(myOrders.map((o) => o.id));
      if (newOnes.length > 0) {
        playDrvChime();
        const banner = document.getElementById('drvAlertBanner');
        document.getElementById('drvAlertText').textContent = `🔔 وصلك أوردر جديد #${newOnes[0].id} — ${newOnes[0].customerName} (${newOnes[0].areaName})`;
        banner.classList.remove('hidden');
      }
      renderDriverView();
    }
  } catch {}
}
