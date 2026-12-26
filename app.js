
// ============================================
// TVK BLOOD DONOR APP
// Supabase REST API Integration
// ============================================

const SUPABASE_URL = "https://macwpgvdqjqvfrchefqw.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_0xWDUQbGRSjo1HxLO0qxGw_CXJrYUz9";

const API = `${SUPABASE_URL}/rest/v1`;

let donors = [];
let requests = [];
let accessToken = SUPABASE_ANON_KEY;
let isAdmin = false;

const $ = id => document.getElementById(id);

// ============================================
// HEADERS AND API
// ============================================

const headers = (extra = {}) => ({
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${accessToken}`,
  "Content-Type": "application/json",
  ...extra
});

async function api(path, opts = {}) {
  const r = await fetch(`${API}/${path}`, {
    ...opts,
    headers: headers(opts.headers || {})
  });

  if (!r.ok) {
    let msg = `Request failed (${r.status})`;

    try {
      const j = await r.json();
      msg = j.message || j.details || j.hint || msg;
    } catch {}

    throw new Error(msg);
  }

  if (r.status === 204) return null;

  return r.json();
}

// ============================================
// HTML ESCAPE
// ============================================

function esc(v = "") {
  return String(v).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

// ============================================
// TAB NAVIGATION
// ============================================

function tab(id) {
  document.querySelectorAll('.tab-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.tab === id)
  );

  document.querySelectorAll('.view').forEach(v =>
    v.classList.toggle('active', v.id === id)
  );
}

document.querySelectorAll('.tab-btn').forEach(b => {
  b.addEventListener('click', () => tab(b.dataset.tab));
});

// ============================================
// LOAD PUBLIC DATA
// ============================================

async function loadPublic() {
  try {
    [donors, requests] = await Promise.all([
      api('blood_donors?select=id,name,blood_group,district,area,city,available,status,whatsapp_consent&status=eq.approved&order=created_at.desc'),

      api('blood_requests?select=id,patient_name,blood_group,hospital,district,area,units,needed_by,urgency,details,contact_name,status&status=eq.approved&order=created_at.desc')
    ]);

    renderDonors();
    renderRequests();

    $('donor-count').textContent = donors.length;

    $('request-count').textContent =
      requests.filter(x => x.status === 'approved').length;

  } catch (e) {
    $('donor-cards').innerHTML =
      `<div class="empty">Could not load records. ${esc(e.message)}</div>`;

    $('request-cards').innerHTML =
      '<div class="empty">Blood requests are temporarily unavailable.</div>';
  }
}

// ============================================
// RENDER DONORS
// ============================================

function renderDonors() {
  const bg = $('blood-filter').value;
  const dist = $('district-filter').value;
  const q = $('area-search').value.trim().toLowerCase();

  const rows = donors.filter(d =>
    (bg === 'all' || d.blood_group === bg) &&
    (dist === 'all' || d.district === dist) &&
    (!q || `${d.area || ''} ${d.city || ''} ${d.district || ''}`
      .toLowerCase().includes(q))
  );

  $('donor-cards').innerHTML = rows.length
    ? rows.map(d => `
      <article class="card">
        <div>
          <h3>${esc(d.name)}</h3>
          <p>${esc(d.area || d.city || '')} • ${esc(d.district || '')}</p>
          <p>${d.available ? 'Available to donate' : 'Availability not confirmed'}</p>
          <div class="card-actions">
            <button class="action whatsapp" data-contact="${esc(d.id)}">
              WhatsApp donor
            </button>
          </div>
        </div>
        <span class="badge">${esc(d.blood_group)}</span>
      </article>
    `).join('')
    : '<div class="empty">No approved donors match these filters.</div>';
}

// ============================================
// DONOR WHATSAPP CONTACT
// ============================================

async function contactDonor(id, btn) {
  btn.disabled = true;
  btn.textContent = 'Opening…';

  try {
    const data = await api('rpc/get_donor_whatsapp', {
      method: 'POST',
      body: JSON.stringify({ p_donor_id: id })
    });

    const phone = typeof data === 'string' ? data : data?.phone;

    if (!phone) throw new Error('Contact not available');

    const digits = phone.replace(/\D/g, '');

    if (digits.length < 10) {
      throw new Error('Invalid contact number');
    }

    window.open(
      `https://wa.me/${digits}?text=${encodeURIComponent(
        'Hello, I found your contact in the TVK Blood Donor network. Are you available to donate blood?'
      )}`,
      '_blank',
      'noopener'
    );

  } catch (e) {
    alert(e.message || 'Unable to open WhatsApp');

  } finally {
    btn.disabled = false;
    btn.textContent = 'WhatsApp donor';
  }
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-contact]');
  if (b) contactDonor(b.dataset.contact, b);
});

['blood-filter', 'district-filter', 'area-search'].forEach(id => {
  $(id).addEventListener(
    id === 'area-search' ? 'input' : 'change',
    renderDonors
  );
});

// ============================================
// DONOR REGISTRATION - FIXED
// ============================================

$('donor-form').addEventListener('submit', async e => {
  e.preventDefault();

  const status = $('donor-status');
  status.textContent = 'Submitting…';

  const donor = {
    id: crypto.randomUUID(),

    name: $('donor-name').value.trim(),

    blood_group: $('donor-blood').value,

    district: $('donor-district').value,

    area: $('donor-area').value.trim(),

    city: $('donor-area').value.trim(),

    // IMPORTANT RLS FIX
    role: 'donor',

    available: $('donor-available').checked,

    whatsapp_consent: true,

    status: 'pending'
  };

  const phone = $('donor-phone').value.replace(/[\s-]/g, '');

  try {
    // Insert donor
    await api('blood_donors', {
      method: 'POST',
      headers: {
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(donor)
    });

    // Insert private contact separately
    await api('donor_contacts', {
      method: 'POST',
      headers: {
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        donor_id: donor.id,
        phone
      })
    });

    e.target.reset();

    status.textContent =
      'Registration submitted. It will appear after admin approval.';

  } catch (err) {
    status.textContent = `Could not submit: ${err.message}`;
  }
});

// ============================================
// EMERGENCY REQUEST WHATSAPP
// ============================================

$('request-view').addEventListener('click', e => {
  const b = e.target.closest('[data-request-contact]');

  if (!b) return;

  const r = requests.find(
    x => x.id === b.dataset.requestContact
  );

  if (!r) return;

  const msg = `Urgent blood requirement: ${r.blood_group}
Hospital: ${r.hospital}
Area: ${r.area}, ${r.district}
Units: ${r.units}
Needed by: ${r.needed_by || 'As soon as possible'}`;

  window.open(
    `https://wa.me/?text=${encodeURIComponent(msg)}`,
    '_blank',
    'noopener'
  );
});

// ============================================
// RENDER EMERGENCY REQUESTS
// ============================================

function renderRequests() {
  const rows = requests.filter(
    r => r.status === 'approved'
  );

  $('request-cards').innerHTML = rows.length
    ? rows.map(r => `
      <article class="card">
        <div>
          <h3>
            ${esc(r.patient_name || 'Blood required')}
            <span class="status-pill">${esc(r.urgency || 'Normal')}</span>
          </h3>

          <p>
            ${esc(r.hospital)} •
            ${esc(r.area)}, ${esc(r.district)}
          </p>

          <p>
            ${esc(r.units)} unit(s) •
            Needed: ${esc(r.needed_by || 'As soon as possible')}
          </p>

          ${r.details ? `<p>${esc(r.details)}</p>` : ''}

          <div class="card-actions">
            <button class="action whatsapp"
              data-request-contact="${esc(r.id)}">
              Share request on WhatsApp
            </button>
          </div>
        </div>

        <span class="badge">${esc(r.blood_group)}</span>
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
    <input id="req-phone" type="tel" required
      pattern="[+]?[0-9 ]{10,15}">
  </label>

  <div class="two-col">
    <label>
      Blood group
      <select id="req-blood" required>
        <option value="">Select</option>
        ${['A+','A-','B+','B-','AB+','AB-','O+','O-']
          .map(x => `<option>${x}</option>`).join('')}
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
    to publish the request details after review.
  </label>

  <button class="primary">Submit emergency request</button>

  <p id="req-status" class="form-status" role="status"></p>
`;

const requestView = $('request-view');

requestView.insertBefore(
  requestPanel,
  requestView.querySelector('#request-cards')
);

// ============================================
// SUBMIT EMERGENCY REQUEST
// ============================================

requestPanel.addEventListener('submit', async e => {
  e.preventDefault();

  const s = $('req-status');
  s.textContent = 'Submitting…';

  const id = crypto.randomUUID();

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

    status: 'pending'
  };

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

    e.target.reset();

    s.textContent =
      'Request submitted for admin review. Share it after approval.';

  } catch (err) {
    s.textContent = `Could not submit: ${err.message}`;
  }
});

// ============================================
// ADMIN LOGIN
// ============================================

$('admin-login').addEventListener('submit', async e => {
  e.preventDefault();

  const s = $('admin-status');
  s.textContent = 'Signing in…';

  try {
    const r = await fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: $('admin-email').value,
          password: $('admin-password').value
        })
      }
    );

    const data = await r.json();

    if (!r.ok) {
      throw new Error(
        data.msg || data.message || 'Invalid login'
      );
    }

    accessToken = data.access_token;
    isAdmin = true;

    await loadAdmin();

    $('admin-login').hidden = true;
    $('admin-panel').hidden = false;

    s.textContent = '';

  } catch (err) {
    s.textContent = err.message;
  }
});

// ============================================
// ADMIN LOGOUT
// ============================================

$('admin-logout').addEventListener('click', () => {
  accessToken = SUPABASE_ANON_KEY;
  isAdmin = false;

  $('admin-login').hidden = false;
  $('admin-panel').hidden = true;

  $('admin-password').value = '';
  $('admin-status').textContent = 'Signed out.';
});

// ============================================
// LOAD ADMIN DATA
// ============================================

async function loadAdmin() {
  try {
    const [pd, pr, ad, ar, dc, rc] = await Promise.all([
      api('blood_donors?select=*&status=eq.pending&order=created_at.asc'),

      api('blood_requests?select=*&status=eq.pending&order=created_at.asc'),

      api('blood_donors?select=*&status=eq.approved&order=created_at.desc'),

      api('blood_requests?select=*&status=eq.approved&order=created_at.desc'),

      api('donor_contacts?select=donor_id,phone'),

      api('request_contacts?select=request_id,phone')
    ]);

    const dmap = Object.fromEntries(
      dc.map(x => [x.donor_id, x.phone])
    );

    const rmap = Object.fromEntries(
      rc.map(x => [x.request_id, x.phone])
    );

    $('pending-donors').innerHTML = pd.length
      ? pd.map(d =>
          adminCard(d, 'donor', false, dmap[d.id])
        ).join('')
      : '<div class="empty">No pending donor registrations.</div>';

    $('pending-requests').innerHTML = pr.length
      ? pr.map(r =>
          adminCard(r, 'request', false, rmap[r.id])
        ).join('')
      : '<div class="empty">No pending blood requests.</div>';

    $('active-records').innerHTML = [
      ...ad.map(d =>
        adminCard(d, 'donor', true, dmap[d.id])
      ),
      ...ar.map(r =>
        adminCard(r, 'request', true, rmap[r.id])
      )
    ].join('') || '<div class="empty">No active records.</div>';

  } catch (e) {
    $('admin-status').textContent =
      `Admin access error: ${e.message}`;
  }
}

// ============================================
// ADMIN RECORD CARD
// ============================================

function adminCard(x, type, active = false, phone = '') {
  const donor = type === 'donor';

  const digits = (phone || '').replace(/\D/g, '');

  return `
    <article class="card">
      <div>

        <h3>${esc(donor ? x.name : x.patient_name)}</h3>

        <p>
          ${donor
            ? `${esc(x.blood_group)} • ${esc(x.area)}, ${esc(x.district)}`
            : `${esc(x.blood_group)} • ${esc(x.hospital)} • ${esc(x.area)}, ${esc(x.district)}`
          }
        </p>

        <p>
          ${donor
            ? 'Donor registration'
            : `${esc(x.units)} unit(s) • ${esc(x.urgency)}`
          }
        </p>

        ${phone ? `
          <p>Contact: ${esc(phone)}</p>

          <div class="card-actions">
            <a class="action" href="tel:${esc(phone)}">Call</a>

            <a class="action whatsapp"
              target="_blank"
              rel="noopener"
              href="https://wa.me/${digits}">
              WhatsApp
            </a>
          </div>
        ` : ''}

        <div class="card-actions">

          ${!active ? `
            <button class="action approve"
              data-admin-action="approve"
              data-type="${type}"
              data-id="${esc(x.id)}">
              Approve
            </button>
          ` : ''}

          <button class="action reject"
            data-admin-action="reject"
            data-type="${type}"
            data-id="${esc(x.id)}">
            ${active ? 'Remove' : 'Reject'}
          </button>

        </div>

      </div>

      <span class="status-pill">
        ${active ? 'Approved' : 'Pending'}
      </span>

    </article>
  `;
}

// ============================================
// ADMIN APPROVE / REJECT
// ============================================

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-admin-action]');

  if (!b || !isAdmin) return;

  const table = b.dataset.type === 'donor'
    ? 'blood_donors'
    : 'blood_requests';

  const status = b.dataset.adminAction === 'approve'
    ? 'approved'
    : 'rejected';

  b.disabled = true;

  try {
    await api(
      `${table}?id=eq.${encodeURIComponent(b.dataset.id)}`,
      {
        method: 'PATCH',
        headers: {
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({ status })
      }
    );

    await loadAdmin();
    await loadPublic();

  } catch (err) {
    alert(`Could not update record: ${err.message}`);
    b.disabled = false;
  }
});

// ============================================
// INITIAL APP LOAD
// ============================================

loadPublic();

// ============================================
// END OF TVK BLOOD DONOR APP
// ============================================
