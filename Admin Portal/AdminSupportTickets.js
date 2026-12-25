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

const stState = {
  tickets: [],
  statusFilter: "all",
  searchTerm: "",
  currentPage: 1,
};

function formatTicketTime(raw) {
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
  const container = document.getElementById("st-pagination");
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
    <span class="pagination-info">Showing ${start}–${end} of ${totalItems.toLocaleString()} Tickets</span>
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
        stState.currentPage = targetPage;
        renderTicketsTable();
      }
    });
  });
}

function updateStats() {
  const openCount = stState.tickets.filter((t) => t.statusKey === "open").length;
  const urgentCount = stState.tickets.filter((t) => t.priorityKey === "high" && t.statusKey !== "resolved").length;
  const progressCount = stState.tickets.filter((t) => t.statusKey === "in_progress").length;
  const todayStr = new Date().toDateString();
  const resolvedToday = stState.tickets.filter(
    (t) => t.statusKey === "resolved" && (!t.updatedAtRaw || new Date(t.updatedAtRaw).toDateString() === todayStr)
  ).length;

  const setText = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = Number(v || 0).toLocaleString();
  };

  setText("st-stat-open", openCount);
  setText("st-stat-urgent", urgentCount);
  setText("st-stat-progress", progressCount);
  setText("st-stat-resolved", resolvedToday);
}

function openTicketModal(ticket) {
  let modal = document.getElementById("st-ticket-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "st-ticket-modal";
    modal.className = "st-modal-backdrop";
    modal.innerHTML = `
      <div class="st-modal-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 id="st-m-title" style="font-size:17px;font-weight:700;color:#111827;margin:0;">Ticket Details</h3>
          <button type="button" id="st-m-close" style="background:none;border:none;font-size:20px;color:#6b7280;cursor:pointer;">&times;</button>
        </div>
        <div id="st-m-body" style="display:flex;flex-direction:column;gap:8px;font-size:13.5px;color:#374151;margin-bottom:14px;"></div>
        <textarea id="st-m-reply" placeholder="Write a response to the customer..." style="width:100%;min-height:90px;padding:10px 12px;border-radius:8px;border:1px solid #e5e7eb;font-family:inherit;font-size:13px;resize:vertical;margin-bottom:14px;"></textarea>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" id="st-m-cancel" style="padding:8px 14px;border-radius:8px;border:1px solid #d1d5db;background:#fff;color:#374151;font-size:12.5px;font-weight:600;cursor:pointer;">Close</button>
          <button type="button" id="st-m-send" style="padding:8px 16px;border-radius:8px;border:none;background:#34a853;color:#fff;font-size:12.5px;font-weight:600;cursor:pointer;">Send Reply</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.classList.remove("open");
    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });
    modal.querySelector("#st-m-close").addEventListener("click", close);
    modal.querySelector("#st-m-cancel").addEventListener("click", close);
  }

  document.getElementById("st-m-title").textContent = `${ticket.code} · ${ticket.category}`;
  document.getElementById("st-m-body").innerHTML = `
    <div><strong>Customer:</strong> ${ticket.customer}</div>
    <div><strong>Priority:</strong> ${ticket.priorityLabel}</div>
    <div><strong>Status:</strong> ${ticket.statusLabel}</div>
    <div><strong>Last Updated:</strong> ${ticket.lastUpdated}</div>
    ${ticket.message ? `<div style="background:#f9fafb;padding:10px;border-radius:8px;border:1px solid #f1f3f5;margin-top:4px;">${ticket.message}</div>` : ""}
  `;
  const replyBox = document.getElementById("st-m-reply");
  replyBox.value = "";

  const sendBtn = document.getElementById("st-m-send");
  sendBtn.onclick = async () => {
    const reply = replyBox.value.trim();
    if (!reply) {
      alert("Please write a reply first.");
      return;
    }
    try {
      const res = await fetch(`${ADMIN_API_BASE}/admin/tickets/${encodeURIComponent(ticket.id)}/reply`, {
        method: "POST",
        headers: getAdminHeaders({ "Content-Type": "application/json" }),
        credentials: ADMIN_FETCH_CREDS,
        body: JSON.stringify({ message: reply }),
      });
      if (!res.ok) {
        alert("Support ticket reply endpoint is not live on the backend yet.");
        return;
      }
      modal.classList.remove("open");
      fetchTickets();
    } catch (err) {
      alert("Could not reach support ticket endpoint.");
    }
  };

  modal.classList.add("open");
}

function renderTicketsTable() {
  const tbody = document.getElementById("st-table-body");
  if (!tbody) return;

  const q = stState.searchTerm.trim().toLowerCase();
  const filtered = stState.tickets.filter((t) => {
    if (stState.statusFilter !== "all" && t.statusKey !== stState.statusFilter) return false;
    if (!q) return true;
    return `${t.code} ${t.customer} ${t.phone} ${t.category}`.toLowerCase().includes(q);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (stState.currentPage > totalPages) stState.currentPage = totalPages;

  const startIdx = (stState.currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  if (visible.length === 0) {
    tbody.innerHTML = `<tr class="st-empty-row"><td colspan="7">No support tickets recorded yet.</td></tr>`;
    renderPagination(0, 1);
    return;
  }

  const prioClass = { high: "st-prio-high", medium: "st-prio-medium", low: "st-prio-low" };
  const statusClass = { open: "st-status-open", in_progress: "st-status-progress", resolved: "st-status-resolved" };
  const actionText = { open: "Reply", in_progress: "Open", resolved: "View" };

  tbody.innerHTML = visible.map((t, idx) => `
    <tr data-idx="${idx}" style="cursor:pointer;">
      <td class="st-ticket-id">${t.code}</td>
      <td>${t.customer}</td>
      <td>${t.category}</td>
      <td>${t.lastUpdated}</td>
      <td><span class="st-badge ${prioClass[t.priorityKey] || "st-prio-medium"}">${t.priorityLabel}</span></td>
      <td><span class="st-badge ${statusClass[t.statusKey] || "st-status-open"}">${t.statusLabel}</span></td>
      <td><button type="button" class="st-action-btn" data-idx="${idx}">${actionText[t.statusKey] || "View"}</button></td>
    </tr>
  `).join("");

  tbody.querySelectorAll("tr[data-idx], .st-action-btn[data-idx]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const ticket = visible[Number(el.dataset.idx)];
      if (ticket) openTicketModal(ticket);
    });
  });

  renderPagination(filtered.length, stState.currentPage);
}

function setupControls() {
  const searchInput = document.getElementById("st-search");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      stState.searchTerm = e.target.value || "";
      stState.currentPage = 1;
      renderTicketsTable();
    });
  }

  document.querySelectorAll("#st-status-filters .st-filter-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.status;
      if (stState.statusFilter === target) {
        stState.statusFilter = "all";
        btn.classList.remove("active");
      } else {
        stState.statusFilter = target;
        document.querySelectorAll("#st-status-filters .st-filter-pill").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
      }
      stState.currentPage = 1;
      renderTicketsTable();
    });
  });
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

function normalizeTicket(t, idx) {
  const rawStatus = String(t.status || "OPEN").toLowerCase();
  let statusKey = "open";
  let statusLabel = "Open";
  if (rawStatus.includes("progress")) {
    statusKey = "in_progress";
    statusLabel = "In progress";
  } else if (rawStatus.includes("resolve") || rawStatus.includes("close")) {
    statusKey = "resolved";
    statusLabel = "Resolved";
  }

  const rawPrio = String(t.priority || "MEDIUM").toLowerCase();
  let priorityKey = "medium";
  let priorityLabel = "Medium";
  if (rawPrio.includes("high") || rawPrio.includes("urgent")) {
    priorityKey = "high";
    priorityLabel = "High";
  } else if (rawPrio.includes("low")) {
    priorityKey = "low";
    priorityLabel = "Low";
  }

  const updatedRaw = t.updatedAt || t.createdAt;
  return {
    id: t.id || `SUP-${1042 + idx}`,
    code: t.ticketNumber || t.reference || `SUP-${1042 + idx}`,
    customer: t.user?.fullName || t.customerName || t.email || "User",
    phone: t.user?.phoneNumber || t.phone || "",
    category: t.category || t.subject || "General",
    lastUpdated: formatTicketTime(updatedRaw),
    updatedAtRaw: updatedRaw,
    priorityKey,
    priorityLabel,
    statusKey,
    statusLabel,
    message: t.message || t.description || "",
  };
}

async function fetchTickets() {
  try {
    let res = await fetch(`${ADMIN_API_BASE}/admin/tickets`, {
      headers: getAdminHeaders(),
      credentials: ADMIN_FETCH_CREDS,
    });
    if (res.status === 404) {
      res = await fetch(`${ADMIN_API_BASE}/support/tickets`, {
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
      : Array.isArray(json.tickets)
      ? json.tickets
      : Array.isArray(json)
      ? json
      : [];

    stState.tickets = list.map(normalizeTicket);
    updateStats();
    renderTicketsTable();
  } catch (err) {
    console.error("Support tickets fetch error:", err);
  }
}

setupControls();
setupNotifications();
setupProfileDropdown();
updateStats();
renderTicketsTable();
fetchTickets();

