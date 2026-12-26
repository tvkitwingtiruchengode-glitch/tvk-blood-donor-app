// Fill SUPABASE_ANON_KEY from Supabase -> Project Settings -> API (anon / publishable key).
// Leave SUPABASE_ANON_KEY empty to test locally with donors.json.
const SUPABASE_URL = "https://macwpgvdqjqvfrchefqw.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_0xWDUQbGRSjo1HxLO0qxGw_CXJrYUz9";

let allRecords = [];

function getHeaders(extra = {}) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

function normalizeRow(row) {
  return {
    id: row.id,
    name: row.name,
    bloodGroup: row.bloodGroup || row.blood_group,
    city: row.city,
    role: row.role === "recipient" ? "recipient" : "donor",
    available: row.available !== false,
  };
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

async function loadRecords() {
  try {
    if (SUPABASE_URL && SUPABASE_ANON_KEY) {
      const endpoint = `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/blood_donors?select=*&order=created_at.desc`;
      const res = await fetch(endpoint, { headers: getHeaders() });
      if (!res.ok) throw new Error("Supabase fetch failed");
      const data = await res.json();
      allRecords = Array.isArray(data) ? data.map(normalizeRow) : [];
    } else {
      const res = await fetch("./donors.json");
      const data = await res.json();
      allRecords = Array.isArray(data) ? data.map(normalizeRow) : [];
    }
    renderCards();
  } catch (err) {
    console.error("Failed to load records:", err);
    document.getElementById("cards-container").innerHTML =
      `<p style="text-align:center;color:#c62828;padding:20px;">Could not load records. Check Supabase keys or SQL table.</p>`;
  }
}

function renderCards() {
  const roleVal = document.getElementById("role-filter").value;
  const bloodVal = document.getElementById("blood-filter").value;
  const cityVal = document.getElementById("city-search").value.trim().toLowerCase();

  const filtered = allRecords.filter((item) => {
    const matchRole = roleVal === "all" || item.role === roleVal;
    const matchBlood = bloodVal === "all" || item.bloodGroup === bloodVal;
    const matchCity = !cityVal || item.city.toLowerCase().includes(cityVal);
    return matchRole && matchBlood && matchCity;
  });

  const container = document.getElementById("cards-container");
  if (!filtered.length) {
    container.innerHTML = `<p style="text-align:center;color:#6b7280;padding:20px;">No matching records found.</p>`;
    return;
  }

  container.innerHTML = filtered.map((item) => `
    <div class="card">
      <div>
        <h3>${item.name}</h3>
        <p>${item.city} &bull; ${item.role === "donor" ? "Donor" : "Blood Needed"}</p>
      </div>
      <span class="badge ${item.role === "recipient" ? "recipient" : ""}">${item.bloodGroup}</span>
    </div>`).join("");
}

document.getElementById("role-filter").addEventListener("change", renderCards);
document.getElementById("blood-filter").addEventListener("change", renderCards);
document.getElementById("city-search").addEventListener("input", renderCards);

document.getElementById("donor-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const statusEl = document.getElementById("form-status");

  const newEntry = {
    id: `${Date.now()}`,
    name: document.getElementById("name").value.trim(),
    role: document.getElementById("role").value,
    bloodGroup: document.getElementById("bloodGroup").value,
    city: document.getElementById("city").value.trim(),
    available: true,
  };

  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    try {
      const endpoint = `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/blood_donors`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: getHeaders({ Prefer: "return=representation" }),
        body: JSON.stringify({
          id: newEntry.id,
          name: newEntry.name,
          blood_group: newEntry.bloodGroup,
          city: newEntry.city,
          role: newEntry.role,
          available: newEntry.available,
        }),
      });
      if (!res.ok) throw new Error("Supabase insert failed");
      const saved = await res.json();
      const row = Array.isArray(saved) && saved[0] ? normalizeRow(saved[0]) : newEntry;
      allRecords.unshift(row);
      statusEl.textContent = "Saved to Supabase!";
    } catch (err) {
      statusEl.textContent = "Error saving to Supabase. Check URL, key, and RLS policies.";
      return;
    }
  } else {
    allRecords.unshift(newEntry);
    statusEl.textContent = "Added locally (demo mode).";
  }

  renderCards();
  e.target.reset();
});

loadRecords();
