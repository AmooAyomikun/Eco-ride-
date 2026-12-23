// AdminUserDashboard.js
//
// ⚠️ MOCK DATA — no confirmed admin API endpoints (same as every other
// admin page). Swap generateMockUsers() for real fetch() calls once
// GET /api/v1/admin/drivers and .../passengers (or similar) exist.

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
  drivers: [],
  passengers: [],
  allUsers: [],
  verificationCounts: { total: 0, pending: 0, confirmed: 0, denied: 0 },
  roleFilter: "all",
  dateDays: "all",
  search: "",
  statusFilter: "all",
  verificationFilter: "all",
  currentPage: 1,
};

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
  const container = document.getElementById("users-pagination");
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
    <span class="pagination-info">Showing ${start}–${end} of ${totalItems.toLocaleString()} Users</span>
    <div class="pagination-controls">
      <button type="button" class="page-btn" data-page="${safePage - 1}" ${safePage <= 1 ? "disabled" : ""}>Previous</button>
      ${pages.map((p) =>
        p === "..."
          ? `<span class="page-ellipsis">...</span>`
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
        renderUsersTable();
        const card = document.querySelector(".uv-table-card");
        if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
}

function getFilteredUsers() {
  const q = state.search.trim().toLowerCase();
  const now = Date.now();
  const maxAgeMs = state.dateDays !== "all" ? Number(state.dateDays) * 86400000 : null;

  return state.allUsers.filter((u) => {
    if (state.roleFilter !== "all" && u.roleKey !== state.roleFilter) return false;
    if (state.statusFilter !== "all" && u.statusKey !== state.statusFilter) return false;
    if (state.verificationFilter !== "all" && u.verificationKey !== state.verificationFilter) return false;
    if (maxAgeMs && u.createdAtMs && now - u.createdAtMs > maxAgeMs) return false;
    if (q) {
      const hay = `${u.name} ${u.email} ${u.phone}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function updateCountsAndStats() {
  const allCount = state.allUsers.length;
  const driverCount = state.drivers.length;
  const passengerCount = state.passengers.length;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = Number(val || 0).toLocaleString();
  };

  setText("count-all", allCount);
  setText("count-drivers", driverCount);
  setText("count-passengers", passengerCount);

  setText("stat-total-verifications", state.verificationCounts.total);
  setText("stat-pending-verifications", state.verificationCounts.pending);
  setText("stat-confirmed-verifications", state.verificationCounts.confirmed);
  setText("stat-denied-verifications", state.verificationCounts.denied);
}

function renderUsersTable() {
  const tbody = document.getElementById("users-table-body");
  if (!tbody) return;

  const filtered = getFilteredUsers();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (state.currentPage > totalPages) state.currentPage = totalPages;

  const startIdx = (state.currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  if (visible.length === 0) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="7">No matching users or verifications yet.</td></tr>`;
    renderPagination(0, 1);
    return;
  }

  tbody.innerHTML = visible.map((u) => `
    <tr data-id="${u.id}" data-role="${u.roleKey}" data-name="${u.name}" style="cursor:pointer;">
      <td>
        <div class="uv-user-cell">
          <span class="uv-user-name">${u.name}</span>
          <span class="uv-user-email">${u.email}</span>
        </div>
      </td>
      <td><span class="role-pill ${u.roleKey}">${u.roleLabel}</span></td>
      <td><span class="uv-phone-cell"><i class="ph ph-phone"></i> ${u.phone}</span></td>
      <td><span class="verify-pill ${u.verificationKey === "verified" ? "verified" : "not-verified"}">${u.verificationLabel}</span></td>
      <td>${u.joined}</td>
      <td><span class="status-pill ${u.statusKey}">${u.statusLabel}</span></td>
      <td class="actions" data-id="${u.id}" data-role="${u.roleKey}"><i class="ph-fill ph-dots-three-outline"></i></td>
    </tr>
  `).join("");

  tbody.querySelectorAll("tr[data-id]").forEach((row) => {
    row.addEventListener("click", (e) => {
      if (e.target.closest(".actions")) return;
      const detailPage = row.dataset.role === "driver" ? "DriverDetail.html" : "PassengerDetail.html";
      window.location.href = `${detailPage}?id=${encodeURIComponent(row.dataset.id)}&name=${encodeURIComponent(row.dataset.name || "")}&view=profile`;
    });
  });

  tbody.querySelectorAll(".actions").forEach((cell) => {
    cell.addEventListener("click", (e) => {
      e.stopPropagation();
      openRowMenu(e.currentTarget, cell.dataset.id, cell.dataset.role);
    });
  });

  renderPagination(filtered.length, state.currentPage);
}

function renderAll() {
  updateCountsAndStats();
  renderUsersTable();
}

function setupFiltersAndTabs() {
  document.querySelectorAll(".users-tab-btn[data-role]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.roleFilter = btn.dataset.role || "all";
      state.currentPage = 1;
      document.querySelectorAll(".users-tab-btn[data-role]").forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle("active", isActive);
        b.setAttribute("aria-selected", String(isActive));
      });
      closeRowMenu();
      renderUsersTable();
    });
  });

  const searchInput = document.getElementById("users-search");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      state.search = e.target.value || "";
      state.currentPage = 1;
      renderUsersTable();
    });
  }

  const statusSel = document.getElementById("status-filter");
  if (statusSel) {
    statusSel.addEventListener("change", (e) => {
      state.statusFilter = e.target.value || "all";
      state.currentPage = 1;
      renderUsersTable();
    });
  }

  const verSel = document.getElementById("verification-filter");
  if (verSel) {
    verSel.addEventListener("change", (e) => {
      state.verificationFilter = e.target.value || "all";
      state.currentPage = 1;
      renderUsersTable();
    });
  }

  const dateSel = document.getElementById("date-range-filter");
  if (dateSel) {
    dateSel.addEventListener("change", (e) => {
      state.dateDays = e.target.value || "all";
      state.currentPage = 1;
      renderUsersTable();
    });
  }

  const filterBtn = document.getElementById("filter-reset-btn");
  if (filterBtn) {
    filterBtn.addEventListener("click", () => {
      const hasActiveFilters =
        state.search.trim() !== "" ||
        state.statusFilter !== "all" ||
        state.verificationFilter !== "all" ||
        state.dateDays !== "all" ||
        state.roleFilter !== "all";

      if (hasActiveFilters) {
        state.roleFilter = "all";
        state.search = "";
        state.statusFilter = "all";
        state.verificationFilter = "all";
        state.dateDays = "all";
        state.currentPage = 1;
        if (searchInput) searchInput.value = "";
        if (statusSel) statusSel.value = "all";
        if (verSel) verSel.value = "all";
        if (dateSel) dateSel.value = "all";
        document.querySelectorAll(".users-tab-btn[data-role]").forEach((b) => {
          const isAll = b.dataset.role === "all";
          b.classList.toggle("active", isAll);
          b.setAttribute("aria-selected", String(isAll));
        });
      }
      renderUsersTable();
    });
  }

  const exportBtn = document.getElementById("export-users-btn");
  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const rows = getFilteredUsers();
      if (rows.length === 0) {
        alert("No users available to export yet.");
        return;
      }
      const escapeCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const header = ["Name", "Email", "Role", "Phone", "Verification", "Joined", "Status"];
      const lines = [
        header.map(escapeCsv).join(","),
        ...rows.map((u) => [u.name, u.email, u.roleLabel, u.phone, u.verificationLabel, u.joined, u.statusLabel].map(escapeCsv).join(",")),
      ];
      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ecoride-users-verification.csv";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const addBtn = document.getElementById("add-user-btn");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      alert("Users register directly via the EcoRide mobile app or corporate onboarding flow. A dedicated Admin user-creation endpoint is not yet available.");
    });
  }
}

// ---------------------------------------------------------------
// Row-action menu (View Details / Approve-Verify / Suspend)
// ---------------------------------------------------------------
function findUserById(id) {
  const driver = state.drivers.find((u) => String(u.id) === String(id));
  if (driver) return { user: driver, type: "driver" };
  const passenger = state.passengers.find((u) => String(u.id) === String(id));
  if (passenger) return { user: passenger, type: "passenger" };
  return null;
}

function openRowMenu(anchorEl, id, roleKey) {
  const menu = document.getElementById("user-row-menu");
  const rect = anchorEl.getBoundingClientRect();
  menu.style.top = `${rect.bottom + window.scrollY + 4}px`;
  menu.style.left = `${Math.max(12, rect.left + window.scrollX - 130)}px`;
  menu.classList.add("open");
  menu.dataset.id = id;
  menu.dataset.role = roleKey || "";
}

function closeRowMenu() {
  document.getElementById("user-row-menu").classList.remove("open");
}

function formatJoinedDate(raw) {
  if (!raw) return "—";
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function normalizeUserRecord(u, idx, roleKey) {
  const userObj = u.user || u;
  const fallbackLabel = roleKey === "driver" ? "Driver" : "Passenger";
  const rawVer = String(u.verificationStatus || (userObj.isVerified ? "APPROVED" : "PENDING")).toUpperCase();
  const isVerified = rawVer === "APPROVED" || rawVer === "VERIFIED" || rawVer === "PASSED" || Boolean(userObj.isVerified);
  const rawStatus = String(userObj.status || u.status || rawVer || "PENDING").toUpperCase();

  let statusKey = "active";
  let statusLabel = "Active";
  if (rawStatus === "SUSPENDED" || rawStatus === "REJECTED" || rawStatus === "INACTIVE" || rawStatus === "DENIED") {
    statusKey = "suspended";
    statusLabel = "Suspended";
  } else if (rawStatus === "UPCOMING") {
    statusKey = "upcoming";
    statusLabel = "Upcoming";
  } else if (rawStatus === "PENDING") {
    statusKey = "pending";
    statusLabel = "Pending";
  }

  const createdRaw = u.createdAt || userObj.createdAt;
  const createdMs = createdRaw ? new Date(createdRaw).getTime() : 0;

  return {
    id: u.id || userObj.id || `${fallbackLabel}-${idx + 1}`,
    name: userObj.fullName || userObj.name || userObj.email || `${fallbackLabel} ${idx + 1}`,
    phone: userObj.phoneNumber || userObj.phone || "—",
    email: userObj.email || "—",
    roleKey,
    roleLabel: fallbackLabel,
    verificationKey: isVerified ? "verified" : "not_verified",
    verificationLabel: isVerified ? "Verified" : "Not Verified",
    joined: formatJoinedDate(createdRaw),
    createdAtMs: Number.isNaN(createdMs) ? 0 : createdMs,
    statusKey,
    statusLabel,
    reviewBucket: isVerified ? "confirmed" : (rawVer === "REJECTED" || rawVer === "FAILED" || rawVer === "DENIED" ? "denied" : "pending"),
  };
}

async function fetchAdminUsers() {
  try {
    const [driversRes, passengersRes, vehiclesRes, inspectionsRes, corpRes] = await Promise.allSettled([
      fetch(`${ADMIN_API_BASE}/admin/drivers`, { headers: getAdminHeaders(), credentials: ADMIN_FETCH_CREDS }),
      fetch(`${ADMIN_API_BASE}/admin/passengers`, { headers: getAdminHeaders(), credentials: ADMIN_FETCH_CREDS }),
      fetch(`${ADMIN_API_BASE}/admin/vehicles`, { headers: getAdminHeaders(), credentials: ADMIN_FETCH_CREDS }),
      fetch(`${ADMIN_API_BASE}/admin/inspections`, { headers: getAdminHeaders(), credentials: ADMIN_FETCH_CREDS }),
      fetch(`${ADMIN_API_BASE}/admin/corporates`, { headers: getAdminHeaders(), credentials: ADMIN_FETCH_CREDS }),
    ]);

    const unauthorized = [driversRes, passengersRes, vehiclesRes, inspectionsRes, corpRes].some(
      (r) => r.status === "fulfilled" && (r.value.status === 401 || r.value.status === 403)
    );
    if (unauthorized) {
      localStorage.removeItem("ecoride_admin_token");
      localStorage.removeItem("ecoride_admin_user");
      window.location.replace("AdminLogin.html?reason=unauthorized");
      return;
    }

    const extract = async (r) => {
      if (r.status !== "fulfilled" || !r.value.ok) return [];
      const j = await r.value.json();
      return Array.isArray(j.data) ? j.data : Array.isArray(j) ? j : [];
    };

    const [dList, pList, vList, insList, cList] = await Promise.all([
      extract(driversRes),
      extract(passengersRes),
      extract(vehiclesRes),
      extract(inspectionsRes),
      extract(corpRes),
    ]);

    state.drivers = dList.map((u, i) => normalizeUserRecord(u, i, "driver"));
    state.passengers = pList.map((u, i) => normalizeUserRecord(u, i, "passenger"));
    state.allUsers = [...state.drivers, ...state.passengers].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    const classifyReview = (raw) => {
      const s = String(raw || "PENDING").toUpperCase();
      if (s === "APPROVED" || s === "PASSED" || s === "CONFIRMED" || s === "VERIFIED") return "confirmed";
      if (s === "REJECTED" || s === "FAILED" || s === "DENIED") return "denied";
      return "pending";
    };

    const allReviews = [
      ...dList.map((d) => classifyReview(d.verificationStatus || d.status)),
      ...pList.map((p) => classifyReview(p.verificationStatus || (p.user?.isVerified ? "APPROVED" : p.status))),
      ...vList.map((v) => classifyReview(v.verificationStatus || v.status)),
      ...insList.map((ins) => classifyReview(ins.status)),
      ...cList.map((c) => classifyReview(c.verificationStatus || c.status)),
    ];

    state.verificationCounts = {
      total: allReviews.length,
      pending: allReviews.filter((x) => x === "pending").length,
      confirmed: allReviews.filter((x) => x === "confirmed").length,
      denied: allReviews.filter((x) => x === "denied").length,
    };

    renderAll();
  } catch (err) {
    console.error("Failed to fetch admin users:", err);
  }
}

function setupRowMenuActions() {
  const menu = document.getElementById("user-row-menu");
  menu.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = menu.dataset.id;
      const found = findUserById(id);
      const action = btn.dataset.action;
      closeRowMenu();
      if (!found) return;
      const { user, type } = found;
      const endpoint = type === "driver" ? "drivers" : "passengers";

      if (action === "view-profile" || action === "view") {
        const detailPage = type === "driver" ? "DriverDetail.html" : "PassengerDetail.html";
        window.location.href = `${detailPage}?id=${encodeURIComponent(user.id)}&name=${encodeURIComponent(user.name)}&view=profile`;
      } else if (action === "view-verification") {
        const detailPage = type === "driver" ? "DriverDetail.html" : "PassengerDetail.html";
        window.location.href = `${detailPage}?id=${encodeURIComponent(user.id)}&name=${encodeURIComponent(user.name)}&view=verification`;
      } else if (action === "verify") {
        try {
          const res = await fetch(`${ADMIN_API_BASE}/admin/${endpoint}/${encodeURIComponent(user.id)}`, {
            method: "PATCH",
            headers: getAdminHeaders({ "Content-Type": "application/json" }),
            credentials: ADMIN_FETCH_CREDS,
            body: JSON.stringify({ status: "APPROVED" }),
          });
          const data = await res.json();
          if (!res.ok) {
            alert(data.message || "Could not approve user.");
            return;
          }
          fetchAdminUsers();
        } catch (err) {
          console.error("Verify error:", err);
        }
      } else if (action === "suspend") {
        const reason = prompt(`Reason for rejecting/suspending ${user.name} (optional):`);
        if (reason === null) return;
        try {
          const res = await fetch(`${ADMIN_API_BASE}/admin/${endpoint}/${encodeURIComponent(user.id)}`, {
            method: "PATCH",
            headers: getAdminHeaders({ "Content-Type": "application/json" }),
            credentials: ADMIN_FETCH_CREDS,
            body: JSON.stringify({ status: "REJECTED", reason: reason.trim() || undefined }),
          });
          const data = await res.json();
          if (!res.ok) {
            alert(data.message || "Could not reject user.");
            return;
          }
          fetchAdminUsers();
        } catch (err) {
          console.error("Reject error:", err);
        }
      }
    });
  });

  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target) && !e.target.closest(".actions")) {
      closeRowMenu();
    }
  });
}

// ---------------------------------------------------------------
// Notification bell + profile dropdown (same pattern as Overview)
// ---------------------------------------------------------------
const MOCK_NOTIFICATIONS = [];

function setupNotifications() {
  const bell = document.getElementById("notif-bell");
  const panel = document.getElementById("notif-panel");
  const dot = document.getElementById("notif-dot");
  const list = document.getElementById("notif-panel-list");

  list.innerHTML = MOCK_NOTIFICATIONS.length
    ? MOCK_NOTIFICATIONS.map((n) => `
      <li class="notif-panel-item">
        <i class="ph-fill ${n.icon}"></i>
        <div>
          <div class="notif-panel-item-title">${n.title}</div>
          <div class="notif-panel-item-time">${n.time}</div>
        </div>
      </li>
    `).join("")
    : `<li class="notif-panel-item"><div class="notif-panel-item-title" style="color:#6b7280;">No new notifications.</div></li>`;

  if (MOCK_NOTIFICATIONS.length > 0) dot.classList.add("visible");

  bell.addEventListener("click", (e) => {
    e.stopPropagation();
    document.getElementById("admin-dropdown").classList.remove("open");
    panel.classList.toggle("open");
  });
  document.getElementById("mark-all-read-btn").addEventListener("click", () => {
    dot.classList.remove("visible");
    panel.classList.remove("open");
  });
  document.addEventListener("click", (e) => {
    if (!panel.contains(e.target) && !bell.contains(e.target)) panel.classList.remove("open");
  });
}

function setupProfileDropdown() {
  const toggle = document.getElementById("admin-profile-toggle");
  const dropdown = document.getElementById("admin-dropdown");
  toggle.addEventListener("click", (e) => {
    e.stopPropagation();
    document.getElementById("notif-panel").classList.remove("open");
    dropdown.classList.toggle("open");
  });
  document.addEventListener("click", (e) => {
    if (!dropdown.contains(e.target) && !toggle.contains(e.target)) dropdown.classList.remove("open");
  });
}

// ---------------------------------------------------------------
// Misc
// ---------------------------------------------------------------
function setupMiscControls() {
  const btn = document.getElementById("contact-support-btn");
  if (btn) {
    btn.addEventListener("click", () => {
      alert("Contact Support is coming soon.");
    });
  }
}

// ---------------------------------------------------------------
// Init
// ---------------------------------------------------------------
setupFiltersAndTabs();
setupRowMenuActions();
setupNotifications();
setupProfileDropdown();
setupMiscControls();
renderAll();
fetchAdminUsers();