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

const rmState = {
  rides: [],
  statusFilter: "all",
  dateDays: "all",
  currentPage: 1,
};

function formatRideDateTime(raw) {
  if (!raw) return "—";
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return "—";
  const day = dt.getDate();
  const mon = dt.toLocaleDateString("en-US", { month: "short" });
  const time = dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${day} ${mon} • ${time}`;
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
  const container = document.getElementById("rm-pagination");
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
    <span class="pagination-info">Showing ${start}–${end} of ${totalItems.toLocaleString()} Rides</span>
    <div class="pagination-controls">
      <button type="button" class="page-btn" data-page="${safePage - 1}" ${safePage <= 1 ? "disabled" : ""}>Previous</button>
      ${pages.map((p) =>
        p === "..."
          ? `<span style="padding:0 6px;color:#9ca3af;">...</span>`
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
        rmState.currentPage = targetPage;
        renderRidesTable();
      }
    });
  });
}

function getDateFilteredRides() {
  const now = Date.now();
  const maxAgeMs = rmState.dateDays !== "all" ? Number(rmState.dateDays) * 86400000 : null;
  if (!maxAgeMs) return rmState.rides;
  return rmState.rides.filter((r) => !r.createdAtMs || now - r.createdAtMs <= maxAgeMs);
}

function updateCountsAndStats() {
  const scoped = getDateFilteredRides();
  const total = scoped.length;
  const active = scoped.filter((r) => r.status === "active").length;
  const upcoming = scoped.filter((r) => r.status === "upcoming").length;
  const completed = scoped.filter((r) => r.status === "completed").length;
  const cancelled = scoped.filter((r) => r.status === "cancelled").length;

  const setText = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = Number(v || 0).toLocaleString();
  };

  setText("rm-stat-total", total);
  setText("rm-stat-active", active);
  setText("rm-stat-upcoming", upcoming);
  setText("rm-stat-completed", completed);

  setText("rm-count-all", total);
  setText("rm-count-active", active);
  setText("rm-count-upcoming", upcoming);
  setText("rm-count-completed", completed);
  setText("rm-count-cancelled", cancelled);
}

function renderRidesTable() {
  const tbody = document.getElementById("rm-table-body");
  if (!tbody) return;

  const scoped = getDateFilteredRides();
  const filtered = rmState.statusFilter === "all"
    ? scoped
    : scoped.filter((r) => r.status === rmState.statusFilter);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (rmState.currentPage > totalPages) rmState.currentPage = totalPages;

  const startIdx = (rmState.currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  if (visible.length === 0) {
    tbody.innerHTML = `<tr class="rm-empty-row"><td colspan="7">No rides recorded yet.</td></tr>`;
    renderPagination(0, 1);
    return;
  }

  const statusLabel = {
    active: "Active",
    upcoming: "Upcoming",
    completed: "Completed",
    cancelled: "Cancelled",
  };

  tbody.innerHTML = visible.map((r) => `
    <tr data-ride-id="${r.id}" data-driver-id="${r.driverId}" data-driver-name="${r.driverName}" style="cursor:pointer;">
      <td>
        <div class="rm-cell-stack">
          <span class="rm-cell-primary">${r.route}</span>
          <span class="rm-cell-sub">${r.vehicle} - ID: ${r.code}</span>
        </div>
      </td>
      <td>
        <div class="rm-cell-stack">
          <span class="rm-cell-primary">${r.driverName}</span>
          <span class="rm-rating-sub"><i class="ph-fill ph-star"></i> <span class="rm-rating-score">${r.driverRating}</span> (${r.driverTrips} rides)</span>
        </div>
      </td>
      <td>
        <div class="rm-cell-stack">
          <span class="rm-cell-primary">${r.route}</span>
          <span class="rm-cell-sub">${r.distance}</span>
        </div>
      </td>
      <td>${r.dateTime}</td>
      <td><span class="rm-seats-cell"><i class="ph ph-user"></i> ${r.seatsBooked}/${r.seatsTotal}</span></td>
      <td><span class="rm-status-pill ${r.status}">${statusLabel[r.status] || "Active"}</span></td>
      <td><button type="button" class="rm-actions-btn" data-ride-id="${r.id}" data-driver-id="${r.driverId}" data-driver-name="${r.driverName}" aria-label="Actions"><i class="ph-bold ph-dots-three"></i></button></td>
    </tr>
  `).join("");

  tbody.querySelectorAll("tr[data-ride-id]").forEach((row) => {
    row.addEventListener("click", (e) => {
      if (e.target.closest(".rm-actions-btn")) return;
      window.location.href = `BookingDetail.html?id=${encodeURIComponent(row.dataset.rideId)}`;
    });
  });

  tbody.querySelectorAll(".rm-actions-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openRowMenu(e.currentTarget, btn.dataset);
    });
  });

  renderPagination(filtered.length, rmState.currentPage);
}

function renderAll() {
  updateCountsAndStats();
  renderRidesTable();
}

function openRowMenu(anchorEl, data) {
  const menu = document.getElementById("rm-row-menu");
  if (!menu) return;
  const rect = anchorEl.getBoundingClientRect();
  menu.style.top = `${rect.bottom + window.scrollY + 4}px`;
  menu.style.left = `${Math.max(12, rect.left + window.scrollX - 130)}px`;
  menu.classList.add("open");
  menu.dataset.rideId = data.rideId || "";
  menu.dataset.driverId = data.driverId || "";
  menu.dataset.driverName = data.driverName || "";
}

function closeRowMenu() {
  document.getElementById("rm-row-menu")?.classList.remove("open");
}

function setupControls() {
  document.querySelectorAll(".rm-tab-btn[data-status]").forEach((btn) => {
    btn.addEventListener("click", () => {
      rmState.statusFilter = btn.dataset.status || "all";
      rmState.currentPage = 1;
      document.querySelectorAll(".rm-tab-btn[data-status]").forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle("active", isActive);
        b.setAttribute("aria-selected", String(isActive));
      });
      closeRowMenu();
      renderRidesTable();
    });
  });

  const dateSel = document.getElementById("rm-date-filter");
  if (dateSel) {
    dateSel.addEventListener("change", (e) => {
      rmState.dateDays = e.target.value || "all";
      rmState.currentPage = 1;
      renderAll();
    });
  }

  const menu = document.getElementById("rm-row-menu");
  if (menu) {
    menu.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.action;
        const rideId = menu.dataset.rideId;
        const driverId = menu.dataset.driverId;
        const driverName = menu.dataset.driverName;
        closeRowMenu();
        if (action === "view-ride" && rideId) {
          window.location.href = `BookingDetail.html?id=${encodeURIComponent(rideId)}`;
        } else if (action === "view-driver") {
          window.location.href = `DriverDetail.html?id=${encodeURIComponent(driverId)}&name=${encodeURIComponent(driverName || "Driver")}&view=profile`;
        }
      });
    });

    document.addEventListener("click", (e) => {
      if (!menu.contains(e.target) && !e.target.closest(".rm-actions-btn")) {
        closeRowMenu();
      }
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

function normalizeRide(r, idx) {
  const rawStatus = String(r.status || "active").toLowerCase();
  let status = "active";
  if (rawStatus.includes("complete")) status = "completed";
  else if (rawStatus.includes("cancel") || rawStatus.includes("reject") || rawStatus.includes("fail")) status = "cancelled";
  else if (rawStatus.includes("upcoming") || rawStatus.includes("pending") || rawStatus.includes("scheduled")) status = "upcoming";

  const createdRaw = r.departureTime || r.scheduledAt || r.createdAt || r.date;
  const createdMs = createdRaw ? new Date(createdRaw).getTime() : 0;
  const from = r.pickupLocation || r.pickupAddress || r.origin || "—";
  const to = r.dropoffLocation || r.dropoffAddress || r.destination || "—";

  return {
    id: r.id || r.rideId || `ECR-${idx + 1}`,
    code: r.bookingReference || (r.id ? String(r.id).slice(0, 7).toUpperCase() : `ECR${235 + idx}A`),
    route: r.route || (from !== "—" || to !== "—" ? `${from} - ${to}` : "—"),
    vehicle: r.vehicle?.model || r.vehicle?.make || r.rideType || "Vehicle",
    driverId: r.driver?.id || r.driverId || "",
    driverName: r.driver?.user?.fullName || r.driver?.fullName || r.driverName || "Unassigned",
    driverRating: r.driver?.rating !== undefined ? Number(r.driver.rating).toFixed(1) : "0.0",
    driverTrips: Number(r.driver?.totalTrips ?? 0),
    distance: r.distance ? String(r.distance) : "—",
    dateTime: formatRideDateTime(createdRaw),
    createdAtMs: Number.isNaN(createdMs) ? 0 : createdMs,
    seatsBooked: Number(r.seatsBooked ?? r.passengersCount ?? 1),
    seatsTotal: Number(r.seatsTotal ?? r.totalSeats ?? r.availableSeats ?? 4),
    status,
  };
}

async function fetchRides() {
  try {
    let res = await fetch(`${ADMIN_API_BASE}/admin/rides`, {
      headers: getAdminHeaders(),
      credentials: ADMIN_FETCH_CREDS,
    });
    if (res.status === 404) {
      res = await fetch(`${ADMIN_API_BASE}/admin/bookings`, {
        headers: getAdminHeaders(),
        credentials: ADMIN_FETCH_CREDS,
      });
    }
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
      : Array.isArray(json.rides)
      ? json.rides
      : Array.isArray(json.bookings)
      ? json.bookings
      : Array.isArray(json)
      ? json
      : [];

    rmState.rides = list.map(normalizeRide);
    renderAll();
  } catch (err) {
    console.error("Failed to fetch rides:", err);
  }
}

setupControls();
setupNotifications();
setupProfileDropdown();
renderAll();
fetchRides();

