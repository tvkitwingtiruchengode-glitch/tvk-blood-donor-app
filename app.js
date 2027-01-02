
// ============================================
// TVK BLOOD DONOR APP
// Supabase REST API - UPDATED VERSION
// ============================================

const SUPABASE_URL = "https://macwpgvdqjqvfrchefqw.supabase.co/functions/v1/super-service";
const SUPABASE_ANON_KEY = "sb_publishable_0xWDUQbGRSjo1HxLO0qxGw_CXJrYUz9";

const API = `${SUPABASE_URL}/rest/v1`;

let donors = [];
let requests = [];
let accessToken = SUPABASE_ANON_KEY;
let isAdmin = false;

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
    Authorization: `Bearer ${accessToken}`,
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
    : '<div class="empty">No approved donors match these filters.</div>';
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
// DONOR REGISTRATION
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

    // Required by the current INSERT RLS policy
    role: 'donor',

    available: $('donor-available').checked,
    whatsapp_consent: true,
    status: 'pending'
  };

  submitButton.disabled = true;
  status.textContent = 'Submitting registration...';

  try {
    // Step 1: Save donor information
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

    status.textContent =
      'Registration successful! Your details are waiting for admin approval.';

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
    to publish the request details after review.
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
    status: 'pending'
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

    status.textContent =
      'Blood request submitted successfully. Waiting for admin approval.';

  } catch (error) {
    status.textContent =
      `Could not submit: ${error.message}`;

  } finally {
    button.disabled = false;
  }
});

// ============================================
// ADMIN LOGIN
// ============================================

$('admin-login').addEventListener('submit', async event => {
  event.preventDefault();

  const status = $('admin-status');
  status.textContent = 'Signing in...';

  try {
    const response = await fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: $('admin-email').value.trim(),
          password: $('admin-password').value
        })
      }
    );

    const raw = await response.text();
    const data = raw ? JSON.parse(raw) : {};

    if (!response.ok) {
      throw new Error(
        data.msg ||
        data.message ||
        data.error_description ||
        'Invalid login'
      );
    }

    accessToken = data.access_token;
    isAdmin = true;

    const loaded = await loadAdmin();

    if (!loaded) {
      accessToken = SUPABASE_ANON_KEY;
      isAdmin = false;
      throw new Error('Could not load admin records. Check admin permissions.');
    }

    $('admin-login').hidden = true;
    $('admin-panel').hidden = false;

    status.textContent = '';

  } catch (error) {
    status.textContent = error.message;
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
    const [pendingDonors, pendingRequests, approvedDonors,
      approvedRequests, donorContacts, requestContacts] =
      await Promise.all([

        api('blood_donors?select=*&status=eq.pending&order=created_at.asc'),

        api('blood_requests?select=*&status=eq.pending&order=created_at.asc'),

        api('blood_donors?select=*&status=eq.approved&order=created_at.desc'),

        api('blood_requests?select=*&status=eq.approved&order=created_at.desc'),

        api('donor_contacts?select=donor_id,phone'),

        api('request_contacts?select=request_id,phone')
      ]);

    const donorMap = Object.fromEntries(
      (donorContacts || []).map(item => [item.donor_id, item.phone])
    );

    const requestMap = Object.fromEntries(
      (requestContacts || []).map(item => [item.request_id, item.phone])
    );

    $('pending-donors').innerHTML = pendingDonors.length
      ? pendingDonors.map(donor =>
          adminCard(donor, 'donor', false, donorMap[donor.id])
        ).join('')
      : '<div class="empty">No pending donor registrations.</div>';

    $('pending-requests').innerHTML = pendingRequests.length
      ? pendingRequests.map(request =>
          adminCard(request, 'request', false, requestMap[request.id])
        ).join('')
      : '<div class="empty">No pending blood requests.</div>';

    $('active-records').innerHTML = [
      ...approvedDonors.map(donor =>
        adminCard(donor, 'donor', true, donorMap[donor.id])
      ),
      ...approvedRequests.map(request =>
        adminCard(request, 'request', true, requestMap[request.id])
      )
    ].join('') || '<div class="empty">No active records.</div>';

    return true;

  } catch (error) {
    $('admin-status').textContent =
      `Admin access error: ${error.message}`;

    return false;
  }
}

// ============================================
// ADMIN CARD
// ============================================

function adminCard(item, type, active = false, phone = '') {
  const donor = type === 'donor';

  const digits = whatsappNumber(phone);

  return `
    <article class="card">
      <div>
        <h3>
          ${esc(donor ? item.name : item.patient_name)}
        </h3>

        <p>
          ${esc(item.blood_group)}
          • ${esc(item.area || '')},
          ${esc(item.district || '')}
        </p>

        <p>
          ${donor
            ? 'Donor registration'
            : `${esc(item.hospital)} • ${esc(item.units)} unit(s) • ${esc(item.urgency)}`}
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
              data-id="${esc(item.id)}">
              Approve
            </button>
          ` : ''}

          <button class="action reject"
            data-admin-action="reject"
            data-type="${type}"
            data-id="${esc(item.id)}">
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

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-admin-action]');

  if (!button || !isAdmin) return;

  const table =
    button.dataset.type === 'donor'
      ? 'blood_donors'
      : 'blood_requests';

  const newStatus =
    button.dataset.adminAction === 'approve'
      ? 'approved'
      : 'rejected';

  button.disabled = true;

  try {
    await api(
      `${table}?id=eq.${encodeURIComponent(button.dataset.id)}`,
      {
        method: 'PATCH',
        headers: {
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          status: newStatus
        })
      }
    );

    await loadAdmin();
    await loadPublic();

  } catch (error) {
    alert(`Could not update record: ${error.message}`);
    button.disabled = false;
  }
});

// ============================================
// INITIAL APP LOAD
// ============================================

loadPublic();

// ============================================
// END OF APP
// ============================================
