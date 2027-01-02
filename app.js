
// ============================================
// TVK BLOOD DONOR APP
// Supabase REST API - UPDATED VERSION
// ============================================

const SUPABASE_URL = "https://macwpgvdqjqvfrchefqw.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_0xWDUQbGRSjo1HxLO0qxGw_CXJrYUz9";

const API = `${SUPABASE_URL}/rest/v1`;

let donors = [];
let requests = [];

const $ = id => document.getElementById(id);

// ============================================
// ID GENERATOR
// ============================================

function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID();

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

// ============================================
// API HEADERS
// ============================================

function headers(extra = {}) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
    ...extra
  };
}

// ============================================
// API REQUEST - FIXED EMPTY JSON RESPONSE
// ============================================

async function api(path, opts = {}) {
  const response = await fetch(`${API}/${path}`, {
    ...opts,
    headers: headers(opts.headers || {})
  });

  // Read response as text first.
  // Supabase may return an empty body for return=minimal.
  const raw = await response.text();

  let data = null;

  if (raw && raw.trim()) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;

    if (data && typeof data === 'object') {
      message =
        data.message ||
        data.details ||
        data.hint ||
        data.error_description ||
        message;
    } else if (typeof data === 'string' && data.trim()) {
      message = data;
    }

    throw new Error(message);
  }

  return data;
}

// ============================================
// HTML ESCAPE
// ============================================

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

// ============================================
// PHONE NUMBER FORMAT
// ============================================

function whatsappNumber(phone) {
  let digits = String(phone || '').replace(/\D/g, '');

  if (digits.length === 10) {
    digits = '91' + digits;
  }

  return digits;
}

// ============================================
// TAB NAVIGATION
// ============================================

function tab(id) {
  document.querySelectorAll('.tab-btn').forEach(button => {
    button.classList.toggle('active', button.dataset.tab === id);
  });

  document.querySelectorAll('.view').forEach(view => {
    view.classList.toggle('active', view.id === id);
  });
}

document.querySelectorAll('.tab-btn').forEach(button => {
  button.addEventListener('click', () => tab(button.dataset.tab));
});

// ============================================
// LOAD PUBLIC DATA
// ============================================

async function loadPublic() {
  try {
    const result = await Promise.all([
      api(
        'blood_donors?select=id,name,blood_group,district,area,city,available,status,whatsapp_consent&status=eq.approved&order=created_at.desc'
      ),

      api(
        'blood_requests?select=id,patient_name,blood_group,hospital,district,area,units,needed_by,urgency,details,contact_name,status&status=eq.approved&order=created_at.desc'
      )
    ]);

    donors = result[0] || [];
    requests = result[1] || [];

    renderDonors();
    renderRequests();

    $('donor-count').textContent = donors.length;
    $('request-count').textContent = requests.length;

  } catch (error) {
    $('donor-cards').innerHTML =
      `<div class="empty">Could not load donors: ${esc(error.message)}</div>`;

    $('request-cards').innerHTML =
      `<div class="empty">Could not load requests: ${esc(error.message)}</div>`;
  }
}

// ============================================
// RENDER DONORS
// ============================================

function renderDonors() {
  const bg = $('blood-filter').value;
  const district = $('district-filter').value;
  const search = $('area-search').value.trim().toLowerCase();

  const rows = donors.filter(donor =>
    (bg === 'all' || donor.blood_group === bg) &&
    (district === 'all' || donor.district === district) &&
    (
      !search ||
      `${donor.area || ''} ${donor.city || ''} ${donor.district || ''}`
        .toLowerCase()
        .includes(search)
    )
  );

  $('donor-cards').innerHTML = rows.length
    ? rows.map(donor => `
      <article class="card">
        <div>
          <h3>${esc(donor.name)}</h3>

          <p>
            ${esc(donor.area || donor.city || '')}
            • ${esc(donor.district || '')}
          </p>

          <p>
            ${donor.available
              ? 'Available to donate'
              : 'Availability not confirmed'}
          </p>

          <div class="card-actions">
            <button class="action whatsapp"
              data-contact="${esc(donor.id)}">
              WhatsApp donor
            </button>
          </div>
        </div>

        <span class="badge">${esc(donor.blood_group)}</span>
      </article>
    `).join('')
    : '<div class="empty">No donors match these filters.</div>';
}

// ============================================
// CONTACT DONOR
// ============================================

async function contactDonor(id, button) {
  button.disabled = true;
  button.textContent = 'Opening...';

  try {
    const data = await api('rpc/get_donor_whatsapp', {
      method: 'POST',
      body: JSON.stringify({
        p_donor_id: id
      })
    });

    const phone =
      typeof data === 'string'
        ? data
        : data?.phone;

    if (!phone) {
      throw new Error('Contact not available');
    }

    const digits = whatsappNumber(phone);

    if (digits.length < 12) {
      throw new Error('Invalid WhatsApp number');
    }

    window.open(
      `https://wa.me/${digits}?text=${encodeURIComponent(
        'Hello, I found your contact in the TVK Blood Donor network. Are you available to donate blood?'
      )}`,
      '_blank',
      'noopener'
    );

  } catch (error) {
    alert(error.message || 'Unable to open WhatsApp');

  } finally {
    button.disabled = false;
    button.textContent = 'WhatsApp donor';
  }
}

// ============================================
// DONOR FILTERS
// ============================================

['blood-filter', 'district-filter', 'area-search'].forEach(id => {
  $(id).addEventListener(
    id === 'area-search' ? 'input' : 'change',
    renderDonors
  );
});

// ============================================
// DONOR WHATSAPP BUTTON
// ============================================

document.addEventListener('click', event => {
  const button = event.target.closest('[data-contact]');

  if (button) {
    contactDonor(button.dataset.contact, button);
  }
});

// ============================================
// DONOR REGISTRATION (NO APPROVAL REQUIRED)
// ============================================

$('donor-form').addEventListener('submit', async event => {
  event.preventDefault();

  const status = $('donor-status');
  const submitButton = event.target.querySelector('[type="submit"]');

  if (!$('donor-consent').checked) {
    status.textContent = 'Please accept the contact-sharing consent.';
    return;
  }

  const donorId = makeId();

  const phone = $('donor-phone').value.replace(/[\s-]/g, '');

  const donor = {
    id: donorId,
    name: $('donor-name').value.trim(),
    blood_group: $('donor-blood').value,
    district: $('donor-district').value,
    area: $('donor-area').value.trim(),
    city: $('donor-area').value.trim(),

    // Required by the INSERT RLS policy
    role: 'donor',

    available: $('donor-available').checked,
    whatsapp_consent: true,
    status: 'approved'
  };

  submitButton.disabled = true;
  status.textContent = 'Submitting registration...';

  try {
    // Step 1: Save donor information (published immediately)
    await api('blood_donors', {
      method: 'POST',
      headers: {
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(donor)
    });

    // Step 2: Save phone separately
    await api('donor_contacts', {
      method: 'POST',
      headers: {
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        donor_id: donorId,
        phone: phone
      })
    });

    event.target.reset();
    await loadPublic();

    status.textContent =
      'Registration successful! You are now listed in the donor directory.';

  } catch (error) {
    status.textContent =
      `Could not submit: ${error.message}`;

  } finally {
    submitButton.disabled = false;
  }
});

// ============================================
// EMERGENCY REQUEST WHATSAPP
// ============================================

$('request-view').addEventListener('click', event => {
  const button = event.target.closest('[data-request-contact]');

  if (!button) return;

  const request = requests.find(
    item => item.id === button.dataset.requestContact
  );

  if (!request) return;

  const message = `Urgent blood requirement: ${request.blood_group}
Hospital: ${request.hospital}
Area: ${request.area}, ${request.district}
Units: ${request.units}
Needed by: ${request.needed_by || 'As soon as possible'}`;

  window.open(
    `https://wa.me/?text=${encodeURIComponent(message)}`,
    '_blank',
    'noopener'
  );
});

// ============================================
// RENDER EMERGENCY REQUESTS
// ============================================

function renderRequests() {
  const rows = requests.filter(
    request => request.status === 'approved'
  );

  $('request-cards').innerHTML = rows.length
    ? rows.map(request => `
      <article class="card">
        <div>
          <h3>
            ${esc(request.patient_name || 'Blood required')}
            <span class="status-pill">
              ${esc(request.urgency || 'Normal')}
            </span>
          </h3>

          <p>
            ${esc(request.hospital)}
            • ${esc(request.area)}, ${esc(request.district)}
          </p>

          <p>
            ${esc(request.units)} unit(s)
            • Needed: ${esc(request.needed_by || 'As soon as possible')}
          </p>

          ${request.details
            ? `<p>${esc(request.details)}</p>`
            : ''}

          <div class="card-actions">
            <button class="action whatsapp"
              data-request-contact="${esc(request.id)}">
              Share request on WhatsApp
            </button>
          </div>
        </div>

        <span class="badge">${esc(request.blood_group)}</span>
      </article>
    `).join('')
    : '<div class="empty">No approved emergency requests right now.</div>';
}

// ============================================
// EMERGENCY REQUEST FORM
// ============================================

const requestPanel = document.createElement('form');

requestPanel.id = 'request-form';
requestPanel.className = 'panel';

requestPanel.innerHTML = `
  <label>
    Patient / contact name
    <input id="req-name" required maxlength="80">
  </label>

  <label>
    Contact mobile
    <input id="req-phone" type="tel"
      inputmode="tel"
      required
      pattern="[+]?[0-9 ]{10,15}">
  </label>

  <div class="two-col">
    <label>
      Blood group
      <select id="req-blood" required>
        <option value="">Select</option>
        ${['A+','A-','B+','B-','AB+','AB-','O+','O-']
          .map(group => `<option>${group}</option>`).join('')}
      </select>
    </label>

    <label>
      Units required
      <input id="req-units" type="number"
        min="1" max="20" value="1" required>
    </label>
  </div>

  <label>
    Hospital name
    <input id="req-hospital" required maxlength="120">
  </label>

  <div class="two-col">
    <label>
      District
      <select id="req-district">
        <option>Namakkal</option>
        <option>Salem</option>
        <option>Erode</option>
        <option>Other</option>
      </select>
    </label>

    <label>
      Town / area
      <input id="req-area" required maxlength="100">
    </label>
  </div>

  <label>
    Required by
    <input id="req-date" type="datetime-local">
  </label>

  <label>
    Urgency
    <select id="req-urgency">
      <option>Urgent</option>
      <option>Critical</option>
      <option>Normal</option>
    </select>
  </label>

  <label>
    Additional details
    <textarea id="req-details" rows="3" maxlength="500"></textarea>
  </label>

  <label class="check">
    <input id="req-consent" type="checkbox" required>
    I confirm this is a genuine blood requirement and consent
    to publish the request details immediately.
  </label>

  <button class="primary" type="submit">
    Submit emergency request
  </button>

  <p id="req-status" class="form-status" role="status"></p>
`;

const requestView = $('request-view');

requestView.insertBefore(
  requestPanel,
  $('request-cards')
);

// ============================================
// SUBMIT EMERGENCY REQUEST
// ============================================

requestPanel.addEventListener('submit', async event => {
  event.preventDefault();

  const status = $('req-status');
  const button = requestPanel.querySelector('[type="submit"]');

  const id = makeId();

  const phone = $('req-phone').value.replace(/[\s-]/g, '');

  const row = {
    id,
    patient_name: $('req-name').value.trim(),
    blood_group: $('req-blood').value,
    hospital: $('req-hospital').value.trim(),
    district: $('req-district').value,
    area: $('req-area').value.trim(),
    units: Number($('req-units').value),
    needed_by: $('req-date').value || null,
    urgency: $('req-urgency').value,
    details: $('req-details').value.trim(),
    contact_name: $('req-name').value.trim(),
    status: 'approved'
  };

  button.disabled = true;
  status.textContent = 'Submitting request...';

  try {
    await api('blood_requests', {
      method: 'POST',
      headers: {
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(row)
    });

    await api('request_contacts', {
      method: 'POST',
      headers: {
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        request_id: id,
        phone
      })
    });

    event.target.reset();
    await loadPublic();

    status.textContent =
      'Blood request submitted successfully! It is now live in the list below.';

  } catch (error) {
    status.textContent =
      `Could not submit: ${error.message}`;

  } finally {
    button.disabled = false;
  }
});

// ============================================
// FIREBASE WEB PUSH NOTIFICATIONS
// ============================================

function firebaseConfigured() {
  const cfg = window.TVK_FIREBASE_CONFIG;
  const vapid = window.TVK_FIREBASE_VAPID_KEY;
  return Boolean(
    cfg &&
    cfg.apiKey &&
    cfg.projectId &&
    cfg.messagingSenderId &&
    cfg.appId &&
    vapid &&
    !String(cfg.apiKey).startsWith('REPLACE_') &&
    !String(vapid).startsWith('REPLACE_')
  );
}

async function savePushToken(token, platform = 'web') {
  const response = await fetch(`${API}/push_tokens`, {
    method: 'POST',
    headers: headers({ Prefer: 'return=minimal' }),
    body: JSON.stringify({ token, platform })
  });

  // 409 means this token is already registered
  if (!response.ok && response.status !== 409) {
    const raw = await response.text();
    throw new Error(raw || `Failed to save push token (${response.status})`);
  }
}

async function enableWebPush() {
  const btn = $('enable-push-btn');
  const status = $('push-status');
  if (!btn || !status) return;

  if (!firebaseConfigured()) {
    status.textContent = 'Add Firebase config & VAPID key in firebase-config.js first.';
    return;
  }

  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    status.textContent = 'Push notifications are not supported in this browser.';
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Enabling...';
  status.textContent = 'Requesting notification permission...';

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      btn.disabled = false;
      btn.textContent = 'Enable Alerts';
      status.textContent = 'Notification permission was blocked.';
      return;
    }

    const [{ initializeApp, getApps }, { getMessaging, getToken, onMessage }] =
      await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging.js')
      ]);

    const app = getApps().length
      ? getApps()[0]
      : initializeApp(window.TVK_FIREBASE_CONFIG);

    await navigator.serviceWorker.register(
      './firebase-messaging-sw.js?v=20270102i'
    );
    const registration = await navigator.serviceWorker.ready;
    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: window.TVK_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration
    });

    if (!token) {
      throw new Error('Could not get FCM device token.');
    }

    await savePushToken(token, 'web');
    localStorage.setItem('tvk_push_enabled', '1');

    btn.textContent = 'Alerts On';
    btn.disabled = true;
    status.textContent = 'You will receive alerts for new requests and donors.';

    onMessage(messaging, (payload) => {
      const title = payload?.notification?.title || 'TVK Blood Donor Alert';
      const body = payload?.notification?.body || '';
      status.textContent = body ? `${title}: ${body}` : title;
      if (Notification.permission === 'granted') {
        new Notification(title, { body, icon: 'assets/tvk-emblem.png' });
      }
      loadPublic();
    });
  } catch (error) {
    btn.disabled = false;
    btn.textContent = 'Enable Alerts';
    status.textContent = `Could not enable alerts: ${error.message}`;
  }
}

// Also allow the Android WebView wrapper to pass a native FCM token
window.registerAndroidPushToken = async (token) => {
  if (!token) return;
  try {
    await savePushToken(String(token), 'android');
  } catch (err) {
    console.error('Android push token error:', err);
  }
};

const pushBtn = $('enable-push-btn');
if (pushBtn) {
  pushBtn.addEventListener('click', enableWebPush);
  if (
    firebaseConfigured() &&
    typeof Notification !== 'undefined' &&
    Notification.permission === 'granted' &&
    localStorage.getItem('tvk_push_enabled') === '1'
  ) {
    enableWebPush();
  }
}

// ============================================
// INITIAL APP LOAD
// ============================================

loadPublic();

// ============================================
// END OF APP
// ============================================
