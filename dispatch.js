// ==================== TABLET DISPATCH APP (STAFF) ====================
const DSP_KEYS = {
  orders: 'brk_orders_v1',
  drivers: 'brk_drivers_v1',
  settings: 'brk_settings_v1'
};

const DEFAULT_DSP_DRIVERS = [
  { id: 'drv-1', name: 'أحمد علي', phone: '01011111111' },
  { id: 'drv-2', name: 'محمود حسن', phone: '01022222222' }
];

let dsp = {
  orders: loadDspJSON(DSP_KEYS.orders, []),
  drivers: loadDspJSON(DSP_KEYS.drivers, DEFAULT_DSP_DRIVERS),
  settings: loadDspJSON(DSP_KEYS.settings, DEFAULT_SETTINGS),
  filter: 'pending',
  knownIds: new Set(),
  bc: null
};

function loadDspJSON(key, fallback) {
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
  dsp.knownIds = new Set(dsp.orders.map((o) => o.id));
  renderDispatch();
  pollDispatchCloud();
  setInterval(pollDispatchCloud, 5000);

  if ('BroadcastChannel' in window) {
    dsp.bc = new BroadcastChannel('asowak_elbarka_orders');
    dsp.bc.onmessage = (e) => {
      if (e.data?.type === 'NEW_ORDER' || e.data?.type === 'DATA_UPDATED') {
        syncDispatch();
      }
    };
  }

  window.addEventListener('storage', (e) => {
    if ([DSP_KEYS.orders, DSP_KEYS.drivers, DSP_KEYS.settings].includes(e.key)) {
      syncDispatch();
    }
  });
});

function syncDispatch() {
  const latest = loadDspJSON(DSP_KEYS.orders, []);
  dsp.drivers = loadDspJSON(DSP_KEYS.drivers, DEFAULT_DSP_DRIVERS);
  dsp.settings = loadDspJSON(DSP_KEYS.settings, DEFAULT_SETTINGS);
  const newOnes = latest.filter((o) => !dsp.knownIds.has(o.id));
  dsp.orders = latest;
  dsp.knownIds = new Set(latest.map((o) => o.id));

  if (newOnes.length > 0) {
    playDspChime();
    const banner = document.getElementById('dspAlertBanner');
    document.getElementById('dspAlertText').textContent = `🔔 طلب جديد #${newOnes[0].id} — ${newOnes[0].customerName} (${newOnes[0].areaName})`;
    banner.classList.remove('hidden');
  }
  renderDispatch();
}

function setDspFilter(f) {
  dsp.filter = f;
  ['pending', 'delivering', 'all'].forEach((k) => {
    const el = document.getElementById(`flt-${k}`);
    if (el) el.className = `btn btn-sm ${k === f ? 'btn-primary' : 'btn-outline'}`;
  });
  renderDispatch();
}

function renderDispatch() {
  const cur = dsp.settings.currency || 'ج.م';
  const pending = dsp.orders.filter((o) => o.status === 'new' || o.status === 'preparing');
  const delivering = dsp.orders.filter((o) => o.status === 'delivering');

  document.getElementById('dspKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-label">بانتظار الرفع للمندوب</div><div class="kpi-value" style="color:var(--accent);">${pending.length}</div></div>
    <div class="kpi-card"><div class="kpi-label">في الطريق مع المندوبين</div><div class="kpi-value">${delivering.length}</div></div>
  `;

  let list = dsp.orders;
  if (dsp.filter === 'pending') list = pending;
  else if (dsp.filter === 'delivering') list = delivering;

  const box = document.getElementById('dspOrdersList');
  if (list.length === 0) {
    box.innerHTML = `<div class="empty-state"><div class="empty-emoji">📲</div><h3>لا توجد أوردرات هنا حالياً</h3><p>أي طلب جديد يوصله العميل هيظهر هنا فوراً عشان ترفعه للمندوب.</p></div>`;
    return;
  }

  box.innerHTML = list.map((o) => `
    <div class="order-card" style="border-color:${o.status === 'new' ? '#f97316' : 'var(--border)'};">
      <div class="order-head">
        <div>
          <div class="order-id">#${o.id} — ${escDsp(o.customerName)} (${escDsp(o.phone)})</div>
          <small style="color:var(--text-muted);">${new Date(o.createdAt).toLocaleString('ar-EG', { timeStyle: 'short', dateStyle: 'short' })}</small>
        </div>
        <strong style="font-size:1.05rem;color:var(--brand-dark);">${o.total} ${cur} (${escDsp(o.payLabel || 'كاش')})</strong>
      </div>

      <div style="font-size:0.86rem;margin-bottom:8px;">
        <strong>📍 ${escDsp(o.areaName)}:</strong> ${escDsp(o.street || o.address)} ${o.building ? '• عمارة ' + escDsp(o.building) : ''} ${o.floorApt ? '• ' + escDsp(o.floorApt) : ''}
      </div>

      <div style="background:var(--surface-alt);border-radius:10px;padding:8px 10px;font-size:0.82rem;margin-bottom:10px;">
        ${o.items.map((i) => `• ${escDsp(i.name)} (${escDsp(i.unitLabel)}) × ${i.qty}`).join(' &nbsp;|&nbsp; ')}
      </div>

      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <select id="dspDrv-${o.id}" class="sort-select" style="padding:8px 10px;flex:1;min-width:170px;">
          ${dsp.drivers.map((d) => `<option value="${d.id}" ${o.driverId === d.id ? 'selected' : ''}>🛵 ${escDsp(d.name)} (${escDsp(d.phone)})</option>`).join('')}
        </select>
        <button class="btn btn-primary" onclick="dispatchToDriver('${o.id}')">رفع للمندوب 🚀</button>
        <button class="btn btn-outline" onclick="printDspReceipt('${o.id}')">🖨️ طباعة</button>
      </div>
    </div>
  `).join('');
}

function dispatchToDriver(orderId) {
  const o = dsp.orders.find((x) => x.id === orderId);
  const sel = document.getElementById(`dspDrv-${orderId}`);
  if (!o || !sel) return;
  const driver = dsp.drivers.find((d) => d.id === sel.value);
  if (!driver) return;

  o.driverId = driver.id;
  o.driverName = driver.name;
  o.driverPhone = driver.phone;
  o.assignedAt = new Date().toISOString();
  o.status = 'delivering';

  localStorage.setItem(DSP_KEYS.orders, JSON.stringify(dsp.orders));
  if (dsp.bc) dsp.bc.postMessage({ type: 'DRIVER_ASSIGNED', orderId, driverId: driver.id });
  pushDspOrderCloud(o);
  renderDispatch();
  dspToast(`✅ تم رفع الطلب #${orderId} للمندوب ${driver.name}`);
}

function printDspReceipt(orderId) {
  const o = dsp.orders.find((x) => x.id === orderId);
  if (!o) return;
  const cur = dsp.settings.currency || 'ج.م';
  const area = document.getElementById('receiptPrintArea');
  area.style.display = 'block';
  area.innerHTML = `
    <div dir="rtl" style="max-width:340px;margin:0 auto;font-family:Cairo,sans-serif;border:1px solid #000;padding:16px;">
      <h2 style="text-align:center;margin:0;">${escDsp(dsp.settings.storeName)}</h2>
      <p style="text-align:center;margin:4px 0 10px;font-size:12px;">طلب #${o.id}</p>
      <p style="font-size:12px;margin:2px 0;"><strong>العميل:</strong> ${escDsp(o.customerName)} (${escDsp(o.phone)})</p>
      <p style="font-size:12px;margin:2px 0;"><strong>العنوان:</strong> ${escDsp(o.areaName)} - ${escDsp(o.street || o.address)} ${o.building ? 'عمارة ' + escDsp(o.building) : ''}</p>
      <hr/>
      ${o.items.map((i) => `<div style="display:flex;justify-content:space-between;font-size:12px;"><span>${escDsp(i.name)} × ${i.qty}</span><span>${i.price * i.qty}</span></div>`).join('')}
      <hr/>
      <h3 style="display:flex;justify-content:space-between;margin:6px 0 0;"><span>الإجمالي:</span><span>${o.total} ${cur}</span></h3>
    </div>
  `;
  setTimeout(() => { window.print(); area.style.display = 'none'; }, 150);
}

function requestDispatchNotif() {
  if ('Notification' in window) {
    Notification.requestPermission().then(() => { playDspChime(); dspToast('🔔 تم تفعيل التنبيهات'); });
  } else {
    playDspChime();
  }
}

function playDspChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [523.25, 783.99].forEach((f, i) => {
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

function escDsp(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function pollDispatchCloud() {
  const fbUrl = (dsp.settings.firebaseUrl || DEFAULT_SETTINGS.firebaseUrl || '').trim().replace(/\/$/, '');
  if (!fbUrl) return;
  try {
    const [oRes, dRes] = await Promise.all([
      fetch(`${fbUrl}/orders.json`).then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch(`${fbUrl}/drivers.json`).then((r) => r.ok ? r.json() : null).catch(() => null)
    ]);
    if (Array.isArray(dRes) && dRes.length > 0) {
      dsp.drivers = dRes;
      localStorage.setItem(DSP_KEYS.drivers, JSON.stringify(dRes));
    }
    if (oRes) {
      const cloudOrders = Object.values(oRes).filter((o) => o && o.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const newOnes = cloudOrders.filter((o) => !dsp.knownIds.has(o.id));
      dsp.orders = cloudOrders;
      dsp.knownIds = new Set(cloudOrders.map((o) => o.id));
      localStorage.setItem(DSP_KEYS.orders, JSON.stringify(cloudOrders));
      if (newOnes.length > 0) {
        playDspChime();
        const banner = document.getElementById('dspAlertBanner');
        document.getElementById('dspAlertText').textContent = `🔔 طلب جديد #${newOnes[0].id} — ${newOnes[0].customerName} (${newOnes[0].areaName})`;
        banner.classList.remove('hidden');
      }
      renderDispatch();
    }
  } catch {}
}

function pushDspOrderCloud(order) {
  const fbUrl = (dsp.settings.firebaseUrl || DEFAULT_SETTINGS.firebaseUrl || '').trim().replace(/\/$/, '');
  if (!fbUrl || !order?.id) return;
  fetch(`${fbUrl}/orders/${order.id}.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order)
  }).catch(() => {});
}

// ==================== MANUAL ORDER & INVOICE BUILDER ====================
function openManualOrderModal() {
  const areas = loadDspJSON('brk_areas_v1', DEFAULT_AREAS);
  document.getElementById('mCustArea').innerHTML = areas
    .map((a) => `<option value="${a.id}" data-fee="${a.fee}">${escDsp(a.name)} (${a.fee} ${dsp.settings.currency || 'ج.م'})</option>`)
    .join('');
  document.getElementById('mDriverSelect').innerHTML = dsp.drivers
    .map((d) => `<option value="${d.id}">🛵 ${escDsp(d.name)} (${escDsp(d.phone)})</option>`)
    .join('');
  document.getElementById('mCustName').value = '';
  document.getElementById('mCustPhone').value = '';
  document.getElementById('mCustAddress').value = '';
  document.getElementById('mItemsContainer').innerHTML = '';
  addManualItemRow();
  document.getElementById('manualOrderModal').classList.add('open');
}

function closeManualModal() {
  document.getElementById('manualOrderModal').classList.remove('open');
}

function addManualItemRow() {
  const wrap = document.getElementById('mItemsContainer');
  const row = document.createElement('div');
  row.className = 'm-item-row';
  row.style.cssText = 'display:grid;grid-template-columns:2fr 1fr 1fr auto;gap:6px;margin-bottom:6px;align-items:center;';
  row.innerHTML = `
    <input type="text" class="m-it-name" placeholder="اسم الصنف (مثال: طماطم 2 ك)" required style="padding:7px;border:1px solid var(--border);border-radius:8px;font-size:0.84rem;" />
    <input type="number" class="m-it-qty" value="1" min="1" step="1" required oninput="recalcManualTotal()" style="padding:7px;border:1px solid var(--border);border-radius:8px;font-size:0.84rem;text-align:center;" />
    <input type="number" class="m-it-price" placeholder="السعر" min="1" step="0.5" required oninput="recalcManualTotal()" style="padding:7px;border:1px solid var(--border);border-radius:8px;font-size:0.84rem;text-align:center;" />
    <button type="button" class="btn btn-sm btn-danger" onclick="this.parentElement.remove(); recalcManualTotal();">✕</button>
  `;
  wrap.appendChild(row);
  recalcManualTotal();
}

function recalcManualTotal() {
  const areaSel = document.getElementById('mCustArea');
  const fee = Number(areaSel?.selectedOptions[0]?.dataset?.fee || 0);
  let sub = 0;
  document.querySelectorAll('#mItemsContainer .m-item-row').forEach((r) => {
    const q = Number(r.querySelector('.m-it-qty').value) || 0;
    const p = Number(r.querySelector('.m-it-price').value) || 0;
    sub += q * p;
  });
  document.getElementById('mTotalPreview').textContent = `${sub + fee} ${dsp.settings.currency || 'ج.م'}`;
}

function submitManualOrder(event) {
  event.preventDefault();
  const areaSel = document.getElementById('mCustArea');
  const areaName = areaSel.selectedOptions[0]?.textContent?.split('(')[0]?.trim() || '';
  const deliveryFee = Number(areaSel.selectedOptions[0]?.dataset?.fee || 0);
  const payMethod = document.getElementById('mPayMethod').value;
  const payLabels = { cash: 'كاش عند الاستلام', instapay: 'إنستاباي', wallet: 'فودافون كاش' };

  const items = [];
  let subtotal = 0;
  document.querySelectorAll('#mItemsContainer .m-item-row').forEach((r) => {
    const name = r.querySelector('.m-it-name').value.trim();
    const qty = Number(r.querySelector('.m-it-qty').value) || 1;
    const price = Number(r.querySelector('.m-it-price').value) || 0;
    if (name && price > 0) {
      items.push({ name, unitLabel: 'طلب يدوي', qty, price });
      subtotal += qty * price;
    }
  });
  if (items.length === 0) { dspToast('أضف صنف واحد على الأقل للفاتورة'); return; }

  const drvId = document.getElementById('mDriverSelect').value;
  const driver = dsp.drivers.find((d) => d.id === drvId);
  const orderId = `BRK-${1001 + dsp.orders.length}`;
  const order = {
    id: orderId,
    createdAt: new Date().toISOString(),
    assignedAt: new Date().toISOString(),
    customerName: document.getElementById('mCustName').value.trim(),
    phone: document.getElementById('mCustPhone').value.trim(),
    areaName,
    address: document.getElementById('mCustAddress').value.trim(),
    payMethod,
    payLabel: payLabels[payMethod] || 'كاش',
    subtotal,
    discount: 0,
    deliveryFee,
    total: subtotal + deliveryFee,
    status: 'delivering',
    driverId: driver?.id || '',
    driverName: driver?.name || '',
    driverPhone: driver?.phone || '',
    items
  };

  dsp.orders.unshift(order);
  dsp.knownIds.add(order.id);
  localStorage.setItem(DSP_KEYS.orders, JSON.stringify(dsp.orders));
  if (dsp.bc) dsp.bc.postMessage({ type: 'DRIVER_ASSIGNED', orderId: order.id, driverId: order.driverId });
  pushDspOrderCloud(order);

  closeManualModal();
  renderDispatch();
  dspToast(`✅ تم حفظ ورفع الأوردر #${order.id} للمندوب ${order.driverName}`);
  if (window._printAfterManual) printDspReceipt(order.id);
}

// ==================== RECEIPT SCANNER & PDF CONVERTER ====================
let scannedReceiptDataUrl = '';

function openReceiptScanner() {
  scannedReceiptDataUrl = '';
  document.getElementById('scanFileInput').value = '';
  document.getElementById('scanPreviewWrap').classList.add('hidden');
  document.getElementById('scannerModal').classList.add('open');
}

function closeScannerModal() {
  document.getElementById('scannerModal').classList.remove('open');
}

function processScannedReceipt(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const maxW = 1100;
      let { width, height } = img;
      if (width > maxW) {
        height = Math.round((height * maxW) / width);
        width = maxW;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      // High-contrast grayscale document enhancement for crisp PDF printing
      ctx.filter = 'grayscale(100%) contrast(155%) brightness(108%)';
      ctx.drawImage(img, 0, 0, width, height);
      scannedReceiptDataUrl = canvas.toDataURL('image/jpeg', 0.9);
      document.getElementById('scanPreviewImg').src = scannedReceiptDataUrl;
      document.getElementById('scanPreviewWrap').classList.remove('hidden');
      dspToast('✅ تم تحسين وضوح الفاتورة');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function printScannedAsPdf() {
  if (!scannedReceiptDataUrl) return;
  const area = document.getElementById('receiptPrintArea');
  area.style.display = 'block';
  area.innerHTML = `
    <div style="text-align:center;padding:10px;">
      <img src="${scannedReceiptDataUrl}" style="max-width:100%;max-height:95vh;object-fit:contain;" />
    </div>
  `;
  setTimeout(() => {
    window.print();
    area.style.display = 'none';
  }, 150);
}

function dspToast(msg) {
  const c = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => { el.remove(); }, 2300);
}
