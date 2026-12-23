const ADMIN_API_BASE = window.location.hostname.endsWith("vercel.app")
  ? "/api/v1"
  : "https://ecoride-backend-0ll4.onrender.com/api/v1";
const ADMIN_FETCH_CREDS = window.location.hostname.endsWith("vercel.app") ? "include" : "same-origin";

function getAdminHeaders(extra = {}) {
  const token = localStorage.getItem("ecoride_admin_token");
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

const PAGE_SIZE = 10;

const state = {
  bookings: [],
  dateDays: "all",
  searchTerm: "",
  currentPage: 1,
};

function formatDateTime(raw) {
  if (!raw) return "—";
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return "—";
  const datePart = dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const timePart = dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${datePart}. ${timePart}`;
}

function getPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  if (current > 3) pages.push("...");
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p++) {
    pages.push(p);
  }
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

function renderPagination(totalItems, currentPage) {
  const container = document.getElementById("bookings-pagination");
  if (!container) return;

  if (totalItems === 0) {
    container.innerHTML = "";
    container.style.display = "none";
    return;
  }

  container.style.display = "flex";
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * PAGE_SIZE + 1;
  const end = Math.min(safePage * PAGE_SIZE, totalItems);
  const pages = getPageNumbers(safePage, totalPages);

  container.innerHTML = `
    <span class="pagination-info">Showing ${start}–${end} of ${totalItems.toLocaleString()} Bookings</span>
    <div class="pagination-controls">
      <button type="button" class="page-btn" data-page="${safePage - 1}" ${safePage <= 1 ? "disabled" : ""}>Previous</button>
      ${pages.map((p) =>
        p === "..."
          ? `<span class="page-ellipsis" style="padding:0 6px;color:#9ca3af;">...</span>`
          : `<button type="button" class="page-btn ${p === safePage ? "active" : ""}" data-page="${p}">${p}</button>`
      ).join("")}
      <button type="button" class="page-btn" data-page="${safePage + 1}" ${safePage >= totalPages ? "disabled" : ""}>Next</button>
    </div>
  `;

  container.querySelectorAll("button.page-btn[data-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      const targetPage = Number(btn.dataset.page);
      if (targetPage >= 1 && targetPage <= totalPages && targetPage !== safePage) {
        state.currentPage = targetPage;
        renderTable();
      }
    });
  });
}

function getFilteredBookings() {
  const q = state.searchTerm.trim().toLowerCase();
  const now = Date.now();
  const maxAgeMs = state.dateDays !== "all" ? Number(state.dateDays) * 86400000 : null;

  return state.bookings.filter((b) => {
    if (maxAgeMs && b.createdAtMs && now - b.createdAtMs > maxAgeMs) return false;
    if (!q) return true;
    const hay = `${b.rideId} ${b.driver} ${b.passenger} ${b.phone} ${b.pickup} ${b.dropoff} ${b.rideType} ${b.status}`.toLowerCase();
    return hay.includes(q);
  });
}

function renderTable() {
  const tbody = document.getElementById("bookings-table-body");
  if (!tbody) return;

  const filtered = getFilteredBookings();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (state.currentPage > totalPages) state.currentPage = totalPages;

  const startIdx = (state.currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  if (visible.length === 0) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="6">No bookings recorded yet.</td></tr>`;
    renderPagination(0, 1);
    return;
  }

  const statusLabel = { completed: "Completed", active: "Active", cancelled: "Cancelled" };

  tbody.innerHTML = visible.map((b) => `
    <tr data-ride-id="${b.rideId}">
      <td>${b.dateTime}</td>
      <td>${b.pickup}</td>
      <td>${b.dropoff}</td>
      <td>${b.rideType}</td>
      <td><span class="bk-status-pill ${b.status}">${statusLabel[b.status] || "Active"}</span></td>
      <td><button type="button" class="bk-view-btn" data-ride-id="${b.rideId}">View</button></td>
    </tr>
  `).join("");

  tbody.querySelectorAll("tr[data-ride-id]").forEach((row) => {
    row.addEventListener("click", () => {
      window.location.href = `BookingDetail.html?id=${encodeURIComponent(row.dataset.rideId)}`;
    });
  });

  tbody.querySelectorAll(".bk-view-btn[data-ride-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      window.location.href = `BookingDetail.html?id=${encodeURIComponent(btn.dataset.rideId)}`;
    });
  });

  renderPagination(filtered.length, state.currentPage);
}

function setupControls() {
  const searchInput = document.getElementById("booking-search");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      state.searchTerm = e.target.value || "";
      state.currentPage = 1;
      renderTable();
    });
  }

  const dateSelect = document.getElementById("booking-date-filter");
  if (dateSelect) {
    dateSelect.addEventListener("change", (e) => {
      state.dateDays = e.target.value || "all";
      state.currentPage = 1;
      renderTable();
    });
  }
}

function setupNotifications() {
  const bell = document.getElementById("notif-bell");
  const panel = document.getElementById("notif-panel");
  const dot = document.getElementById("notif-dot");
  const list = document.getElementById("notif-panel-list");
  if (!bell || !panel || !list) return;

  list.innerHTML = `<li class="notif-panel-item"><div class="notif-panel-item-title" style="color:#6b7280;">No new notifications.</div></li>`;
  if (dot) dot.classList.remove("visible");

  bell.addEventListener("click", (e) => {
    e.stopPropagation();
    document.getElementById("admin-dropdown")?.classList.remove("open");
    panel.classList.toggle("open");
  });
  document.getElementById("mark-all-read-btn")?.addEventListener("click", () => {
    dot?.classList.remove("visible");
    panel.classList.remove("open");
  });
  document.addEventListener("click", (e) => {
    if (!panel.contains(e.target) && !bell.contains(e.target)) panel.classList.remove("open");
  });
}

function setupProfileDropdown() {
  const toggle = document.getElementById("admin-profile-toggle");
  const dropdown = document.getElementById("admin-dropdown");
  if (!toggle || !dropdown) return;

  toggle.addEventListener("click", (e) => {
    e.stopPropagation();
    document.getElementById("notif-panel")?.classList.remove("open");
    dropdown.classList.toggle("open");
  });
  document.addEventListener("click", (e) => {
    if (!dropdown.contains(e.target) && !toggle.contains(e.target)) dropdown.classList.remove("open");
  });
}

function normalizeAdminBooking(b, idx) {
  const rawStatus = String(b.status || "active").toLowerCase();
  let status = "active";
  if (rawStatus.includes("complete")) status = "completed";
  else if (rawStatus.includes("cancel") || rawStatus.includes("reject") || rawStatus.includes("fail")) status = "cancelled";

  const createdRaw = b.createdAt || b.scheduledAt || b.date;
  const createdMs = createdRaw ? new Date(createdRaw).getTime() : 0;

  return {
    rideId: b.bookingReference || b.rideId || b.id || `R${10091 + idx}`,
    dateTime: formatDateTime(createdRaw),
    createdAtMs: Number.isNaN(createdMs) ? 0 : createdMs,
    pickup: b.pickupLocation || b.pickupAddress || b.origin || "—",
    dropoff: b.dropoffLocation || b.dropoffAddress || b.destination || "—",
    rideType: b.vehicle?.model || b.vehicle?.make || b.rideType || b.vehicleType || "Standard",
    driver: b.driver?.user?.fullName || b.driver?.fullName || b.driverName || "",
    passenger: b.passenger?.user?.fullName || b.passenger?.fullName || b.passengerName || b.employeeName || "",
    phone: b.passenger?.phoneNumber || b.driver?.phoneNumber || b.phoneNumber || "",
    rating: Number(b.rating ?? b.driver?.rating ?? 0) || 0,
    status,
  };
}

async function fetchAdminBookings() {
  try {
    let res = await fetch(`${ADMIN_API_BASE}/admin/bookings`, {
      headers: getAdminHeaders(),
      credentials: ADMIN_FETCH_CREDS,
    });
    if (res.status === 404) {
      res = await fetch(`${ADMIN_API_BASE}/bookings`, {
        headers: getAdminHeaders(),
        credentials: ADMIN_FETCH_CREDS,
      });
    }
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem("ecoride_admin_token");
      localStorage.removeItem("ecoride_admin_user");
      window.location.replace("AdminLogin.html?reason=unauthorized");
      return;
    }
    if (!res.ok) return;

    const json = await res.json();
    const list = Array.isArray(json.data)
      ? json.data
      : Array.isArray(json.bookings)
      ? json.bookings
      : Array.isArray(json)
      ? json
      : [];

    state.bookings = list.map(normalizeAdminBooking);

    const total = state.bookings.length;
    const completed = state.bookings.filter((b) => b.status === "completed").length;
    const cancelled = state.bookings.filter((b) => b.status === "cancelled").length;
    const rated = state.bookings.filter((b) => b.rating > 0);
    const avgRate = rated.length
      ? (rated.reduce((sum, b) => sum + b.rating, 0) / rated.length).toFixed(1)
      : "0";

    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };
    setVal("stat-total-booking", total.toLocaleString());
    setVal("stat-complete-rides", completed.toLocaleString());
    setVal("stat-cancelled-rides", cancelled.toLocaleString());
    setVal("stat-avg-rates", String(avgRate));

    renderTable();
  } catch (err) {
    console.error("Failed to fetch admin bookings:", err);
  }
}

setupControls();
setupNotifications();
setupProfileDropdown();
renderTable();
fetchAdminBookings();
