// Shared User & Verification Details controller for DriverDetail.html & PassengerDetail.html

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

const pageParams = new URLSearchParams(window.location.search);
const USER_TYPE = document.body.dataset.userType === "passenger" ? "passenger" : "driver";
const ENDPOINT_GROUP = USER_TYPE === "passenger" ? "passengers" : "drivers";

const detailState = {
  id: pageParams.get("id") || "",
  viewMode: pageParams.get("view") === "profile" ? "profile" : "verification",
  activeTab: "overview",
  user: null,
};

function getInitials(name) {
  const parts = String(name || "U").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDate(raw, withTime = false) {
  if (!raw) return "—";
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return "—";
  const datePart = dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  if (!withTime) return datePart;
  const timePart = dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${datePart} · ${timePart}`;
}

function buildEmptyRecord() {
  const fallbackName = pageParams.get("name") || (USER_TYPE === "driver" ? "Driver" : "Passenger");
  return {
    id: detailState.id || "—",
    name: fallbackName,
    email: "—",
    phone: "—",
    dob: "—",
    location: "—",
    roleLabel: USER_TYPE === "driver" ? "Driver" : "Passenger",
    avatar: "Assets/Driver.jpg",
    joined: "—",
    lastActive: "—",
    submittedAt: "—",
    statusRaw: "PENDING",
    isVerified: false,
    isSuspended: false,
    totalRides: 0,
    upcomingRides: 0,
    completedRides: 0,
    totalEarnings: 0,
    vehicle: "—",
    vehicleChecks: USER_TYPE === "driver"
      ? [
          { label: "Vehicle Document", status: "Pending" },
          { label: "Proof of Ownership", status: "Pending" },
          { label: "Road Worthiness", status: "Pending" },
          { label: "Insurance Certificate", status: "Pending" },
        ]
      : [],
    documents: [],
    rides: [],
    payments: [],
    activities: [],
  };
}

function normalizeDetail(d) {
  const u = d.user || {};
  const verRaw = String(d.verificationStatus || (u.isVerified ? "APPROVED" : "PENDING")).toUpperCase();
  const statusRaw = String(u.status || d.status || verRaw).toUpperCase();
  const isVerified = verRaw === "APPROVED" || verRaw === "VERIFIED" || Boolean(u.isVerified);
  const isSuspended = statusRaw === "SUSPENDED" || statusRaw === "REJECTED" || statusRaw === "INACTIVE";

  const rawDocs = Array.isArray(d.documents)
    ? d.documents
    : d.document
    ? [d.document]
    : [];

  const docs = rawDocs.map((doc, idx) => {
    const docStatusRaw = String(doc.verificationStatus || verRaw).toUpperCase();
    const docStatus = docStatusRaw === "APPROVED" || docStatusRaw === "VERIFIED"
      ? "Verified"
      : docStatusRaw === "REJECTED" || docStatusRaw === "DENIED"
      ? "Denied"
      : "Pending";
    return {
      name: doc.name || doc.type || doc.documentType || `Document ${idx + 1}`,
      url: doc.url || doc.fileUrl || doc.imageUrl || doc.cloudinaryUrl || "",
      uploadedAt: formatDate(doc.createdAt || d.createdAt),
      status: docStatus,
    };
  });

  const rawRides = Array.isArray(d.rides) ? d.rides : Array.isArray(d.trips) ? d.trips : Array.isArray(d.bookings) ? d.bookings : [];
  const rides = rawRides.map((r, i) => {
    const s = String(r.status || "COMPLETED").toLowerCase();
    const completed = s === "completed" || s === "complete";
    const cancelled = s.includes("cancel");
    return {
      id: r.id || r.rideId || `R-${i + 1}`,
      route: r.route || [r.pickupAddress, r.dropoffAddress].filter(Boolean).join(" - ") || "Trip",
      date: formatDate(r.createdAt || r.date, true),
      fare: Number(r.fare ?? r.amount ?? 0),
      statusLabel: completed ? "Complete" : cancelled ? "Cancel" : "Upcoming",
      statusKind: cancelled ? "cancel" : "ok",
    };
  });

  const rawPayments = Array.isArray(d.payments) ? d.payments : Array.isArray(d.transactions) ? d.transactions : [];
  const payments = rawPayments.map((p, i) => ({
    id: p.txnId || p.reference || p.id || `TXN-${i + 1}`,
    date: formatDate(p.createdAt || p.date, true),
    method: p.method || p.paymentMethod || "Wallet",
    amount: Number(p.amount ?? 0),
    status: String(p.status || "COMPLETED").toLowerCase(),
  }));

  const completedCount = rides.filter((r) => r.statusLabel === "Complete").length;
  const upcomingCount = rides.filter((r) => r.statusLabel === "Upcoming").length;

  const vChecks = USER_TYPE === "driver"
    ? [
        { label: "Vehicle Document", status: isVerified ? "Verified" : (d.vehicle?.vehicleDocumentUrl ? "Verified" : "Pending") },
        { label: "Proof of Ownership", status: isVerified ? "Verified" : (d.vehicle?.ownershipUrl ? "Verified" : "Pending") },
        { label: "Road Worthiness", status: isVerified ? "Verified" : (d.vehicle?.roadWorthinessUrl ? "Verified" : "Pending") },
        { label: "Insurance Certificate", status: isVerified ? "Verified" : (d.vehicle?.insuranceUrl ? "Verified" : "Pending") },
      ]
    : [];

  return {
    id: d.id || detailState.id || "—",
    name: u.fullName || d.fullName || pageParams.get("name") || (USER_TYPE === "driver" ? "Driver" : "Passenger"),
    email: u.email || d.email || "—",
    phone: u.phoneNumber || d.phone || "—",
    dob: d.dateOfBirth ? formatDate(d.dateOfBirth) : "—",
    location: d.state || d.city || d.address || "—",
    roleLabel: USER_TYPE === "driver" ? "Driver" : "Passenger",
    avatar: u.avatarUrl || u.profileImage || d.avatar || "Assets/Driver.jpg",
    joined: formatDate(u.createdAt || d.createdAt),
    lastActive: formatDate(u.updatedAt || d.updatedAt, true),
    submittedAt: formatDate(d.createdAt, true),
    statusRaw,
    isVerified,
    isSuspended,
    totalRides: Number(d.totalTrips ?? rides.length ?? 0),
    upcomingRides: Number(d.upcomingTrips ?? upcomingCount ?? 0),
    completedRides: Number(d.completedTrips ?? completedCount ?? 0),
    totalEarnings: Number(d.totalEarnings ?? d.wallet?.balance ?? d.totalSpent ?? 0),
    vehicle: d.vehicle ? `${d.vehicle.make || ""} ${d.vehicle.model || ""} (${d.vehicle.plateNumber || ""})`.trim() : "—",
    vehicleChecks: vChecks,
    documents: docs,
    rides,
    payments,
    activities: Array.isArray(d.activities) ? d.activities : [],
  };
}

function getChecklistItems(user) {
  const hasDocs = user.documents.length > 0;
  const matchPill = user.name !== "—" ? { label: "MATCHED", cls: "ud-chip-green" } : { label: "CHECK", cls: "ud-chip-amber" };
  const dobPill = user.dob !== "—" ? { label: "MATCH", cls: "ud-chip-green" } : { label: "CHECK", cls: "ud-chip-amber" };
  const docPill = user.isVerified
    ? { label: "MATCH", cls: "ud-chip-green" }
    : hasDocs
    ? { label: "CHECK", cls: "ud-chip-amber" }
    : { label: "PENDING", cls: "ud-chip-blue" };

  if (USER_TYPE === "driver") {
    return [
      { title: "Full name matches account profile", sub: `${user.name} · profile and ID comparison`, pill: matchPill },
      { title: "Date of birth matches profile", sub: user.dob !== "—" ? `${user.dob} · consistent` : "Awaiting date of birth verification", pill: dobPill },
      { title: "Driver License is valid and readable", sub: "Government-issued driver's license check", pill: docPill },
      { title: "Selfie matches identity document", sub: hasDocs ? "Identity photo attached" : "Awaiting selfie upload", pill: docPill },
      { title: "Vehicle Document checks", sub: user.vehicle !== "—" ? user.vehicle : "Image metadata review required", pill: user.isVerified ? { label: "MATCH", cls: "ud-chip-green" } : { label: "CHECK", cls: "ud-chip-amber" } },
      { title: "Proof of Ownership", sub: "Vehicle ownership verification", pill: user.isVerified ? { label: "MATCH", cls: "ud-chip-green" } : { label: "CHECK", cls: "ud-chip-amber" } },
      { title: "Road Worthiness", sub: "Inspection certificate status", pill: user.isVerified ? { label: "MATCH", cls: "ud-chip-green" } : { label: "CHECK", cls: "ud-chip-amber" } },
      { title: "Insurance Certificate", sub: "Active motor insurance policy", pill: user.isVerified ? { label: "MATCH", cls: "ud-chip-green" } : { label: "CHECK", cls: "ud-chip-amber" } },
    ];
  }

  return [
    { title: "Full name matches account profile", sub: `${user.name} · profile and ID comparison`, pill: matchPill },
    { title: "Date of birth matches profile", sub: user.dob !== "—" ? `${user.dob} · consistent` : "Awaiting date of birth verification", pill: dobPill },
    { title: "Government ID is valid and readable", sub: hasDocs ? "Identity document submitted" : "National identity card check", pill: docPill },
    { title: "Selfie matches identity document", sub: hasDocs ? "Selfie attached" : "Awaiting selfie upload", pill: docPill },
  ];
}

function openDocumentPreview(doc) {
  let modal = document.getElementById("ud-doc-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "ud-doc-modal";
    modal.className = "ud-modal-backdrop";
    modal.innerHTML = `
      <div class="ud-modal-card">
        <div class="ud-modal-head">
          <h3 id="ud-modal-title" style="margin:0;font-size:17px;font-weight:700;color:#111827;">Document Preview</h3>
          <button type="button" class="ud-modal-close" id="ud-modal-close">&times;</button>
        </div>
        <div id="ud-modal-content"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });
    modal.querySelector("#ud-modal-close").addEventListener("click", () => modal.classList.remove("open"));
  }

  document.getElementById("ud-modal-title").textContent = doc.name || "Submitted Document";
  const box = document.getElementById("ud-modal-content");
  if (doc.url) {
    const isPdf = /\.pdf(\?|$)/i.test(doc.url);
    box.innerHTML = isPdf
      ? `<p style="font-size:13px;color:#374151;margin-bottom:12px;">PDF document ready to view:</p><a href="${doc.url}" target="_blank" rel="noopener noreferrer" class="ud-btn-green-solid" style="display:inline-block;text-decoration:none;">Open Document ↗</a>`
      : `<img src="${doc.url}" alt="${doc.name}" style="width:100%;max-height:360px;object-fit:contain;border-radius:10px;border:1px solid #e7ece9;">`;
  } else {
    box.innerHTML = `<p style="font-size:13px;color:#6b7280;">No hosted file URL returned for this document yet.</p>`;
  }
  modal.classList.add("open");
}

async function submitVerificationDecision(statusValue) {
  if (!detailState.id || detailState.id === "—") {
    alert("Cannot update status: user ID is missing.");
    return;
  }
  const notesEl = document.getElementById("ud-reviewer-notes");
  const noteText = notesEl ? notesEl.value.trim() : "";
  let reason = noteText;
  if (statusValue === "REJECTED" && !reason) {
    const prompted = prompt("Optional rejection/suspension reason:");
    if (prompted === null) return;
    reason = prompted.trim();
  }

  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/${ENDPOINT_GROUP}/${encodeURIComponent(detailState.id)}`, {
      method: "PATCH",
      headers: getAdminHeaders({ "Content-Type": "application/json" }),
      credentials: ADMIN_FETCH_CREDS,
      body: JSON.stringify({ status: statusValue, ...(reason ? { reason } : {}) }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.message || "Could not update verification status.");
      return;
    }
    alert(data.message || `User ${statusValue === "APPROVED" ? "approved" : "updated"} successfully.`);
    fetchUserDetail();
  } catch (err) {
    console.error("Verification update error:", err);
    alert("Network error while updating user status.");
  }
}

function switchView(nextMode) {
  detailState.viewMode = nextMode;
  const url = new URL(window.location.href);
  url.searchParams.set("view", nextMode);
  window.history.replaceState({}, "", url.toString());
  renderPage();
}

function renderVerificationMode(root, user) {
  const topChip = user.isVerified
    ? `<span class="ud-status-chip ud-chip-green">VERIFIED ACCOUNT</span>`
    : user.isSuspended
    ? `<span class="ud-status-chip ud-chip-red">REJECTED / SUSPENDED</span>`
    : `<span class="ud-status-chip ud-chip-amber">PENDING VERIFICATION</span>`;

  const bannerChip = user.isVerified
    ? `<span class="ud-status-chip ud-chip-green">VERIFIED</span>`
    : user.isSuspended
    ? `<span class="ud-status-chip ud-chip-red">SUSPENDED</span>`
    : `<span class="ud-status-chip ud-chip-amber">UNDER REVIEW</span>`;

  let bodyHtml = "";

  if (!user.isVerified) {
    const checklist = getChecklistItems(user);
    const docsHtml = user.documents.length
      ? user.documents.map((doc, idx) => `
          <button type="button" class="ud-doc-link-btn" data-doc-idx="${idx}">
            ${doc.name} · Preview <i class="ph ph-arrow-up-right"></i>
          </button>
        `).join("")
      : `<p class="ud-muted" style="font-size:13px;color:#6b7280;">No documents uploaded yet.</p>`;

    bodyHtml = `
      <div class="ud-ver-grid-2">
        <div class="ud-ver-col">
          <div class="ud-card">
            <h3>Verification checklist</h3>
            <div class="ud-checklist">
              ${checklist.map((item) => `
                <div class="ud-checklist-item">
                  <div>
                    <strong>${item.title}</strong>
                    <small>${item.sub}</small>
                  </div>
                  <span class="ud-status-chip ${item.pill.cls}">${item.pill.label}</span>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="ud-card">
            <h3>Reviewer notes</h3>
            <textarea id="ud-reviewer-notes" class="ud-notes-textarea" placeholder="Add verification findings or explain what the applicant needs to correct..."></textarea>
          </div>
        </div>

        <div class="ud-ver-col">
          <div class="ud-card">
            <h3>Submitted documents</h3>
            <div class="ud-doc-list">${docsHtml}</div>
            <div class="ud-doc-meta">
              <span>${user.documents[0]?.uploadedAt || user.joined}</span>
              <span>${user.documents.length} ${user.documents.length === 1 ? "document" : "documents"} received</span>
            </div>
          </div>

          <div class="ud-card">
            <h3>Applicant information</h3>
            <div class="ud-applicant-lines">
              <div>${user.name}</div>
              <div>${user.phone}</div>
              <div>${user.joined}</div>
            </div>
          </div>

          <div class="ud-card">
            <h3>Verification decision</h3>
            <p class="ud-decision-sub">Choose the next step after checking all submitted documents.</p>
            <div class="ud-decision-actions">
              <button type="button" class="ud-btn-outline" id="ud-request-btn">Request submission</button>
              <button type="button" class="ud-btn-danger-solid" id="ud-reject-btn">Reject</button>
              <button type="button" class="ud-btn-green-solid" id="ud-approve-btn">Approve user</button>
            </div>
            <p class="ud-audit-note">The decision and reviewer notes are stored in the verification audit log.</p>
          </div>
        </div>
      </div>
    `;
  } else if (USER_TYPE === "passenger") {
    const docsHtml = user.documents.length
      ? user.documents.map((doc) => `
          <div class="ud-status-line-row">
            <span class="ud-doc-name">${doc.name}</span>
            <span class="ud-doc-state-ok">${doc.status}</span>
          </div>
        `).join("")
      : `<p style="font-size:13px;color:#6b7280;">No identity documents listed.</p>`;

    bodyHtml = `
      <div class="ud-verified-passenger-grid">
        <div class="ud-card">
          <h3>Account information</h3>
          <div class="ud-kv-list">
            <div class="ud-kv-row"><span class="ud-kv-label">Name:</span><span class="ud-kv-val">${user.name}</span></div>
            <div class="ud-kv-row"><span class="ud-kv-label">Phone:</span><span class="ud-kv-val">${user.phone}</span></div>
            <div class="ud-kv-row"><span class="ud-kv-label">DOB:</span><span class="ud-kv-val">${user.dob}</span></div>
            <div class="ud-kv-row"><span class="ud-kv-label">Joined:</span><span class="ud-kv-val">${user.joined}</span></div>
            <div class="ud-kv-row"><span class="ud-kv-label">Status:</span><span class="ud-kv-val green">Verified</span></div>
          </div>
        </div>

        <div class="ud-card">
          <h3>Verification documents</h3>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${docsHtml}
            <div style="font-size:13px;color:#16a34a;font-weight:600;margin-top:6px;">Passed · Verified account</div>
            <div style="font-size:12.5px;color:#374151;">${user.joined}</div>
          </div>
        </div>
      </div>

      <div class="ud-card ud-controls-card">
        <h3>Account controls</h3>
        <div style="font-size:13px;color:#16a34a;font-weight:600;margin-bottom:4px;">Active account</div>
        <p style="font-size:12.5px;color:#6b7280;margin-bottom:14px;">Available actions</p>
        <div class="ud-inline-actions">
          <button type="button" class="ud-btn-green-outline" id="ud-reset-pw-btn">Reset password</button>
          <button type="button" class="ud-btn-danger-solid" id="ud-suspend-btn">Suspend account</button>
        </div>
      </div>
    `;
  } else {
    const docsHtml = user.documents.length
      ? user.documents.map((doc) => `
          <div class="ud-status-line-row">
            <span class="ud-doc-name">${doc.name}</span>
            <span class="${doc.status === "Verified" ? "ud-doc-state-ok" : "ud-doc-state-pending"}">${doc.status}</span>
          </div>
        `).join("")
      : `<p style="font-size:13px;color:#6b7280;">No driver documents listed.</p>`;

    bodyHtml = `
      <div class="ud-verified-driver-grid">
        <div class="ud-col-stack">
          <div class="ud-card">
            <h3>User information</h3>
            <div class="ud-kv-list">
              <div class="ud-kv-row"><span class="ud-kv-label">Fullname</span><span class="ud-kv-val">${user.name}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Email</span><span class="ud-kv-val">${user.email}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Phone</span><span class="ud-kv-val">${user.phone}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Date of Birth</span><span class="ud-kv-val">${user.dob}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Location</span><span class="ud-kv-val green">${user.location}</span></div>
            </div>
          </div>

          <div class="ud-card">
            <h3>Account details</h3>
            <div class="ud-kv-list">
              <div class="ud-kv-row"><span class="ud-kv-label">User ID</span><span class="ud-kv-val">${user.id}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Joined On:</span><span class="ud-kv-val">${user.joined}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Last Active</span><span class="ud-kv-val">${user.lastActive}</span></div>
            </div>
          </div>
        </div>

        <div class="ud-col-stack">
          <div class="ud-card">
            <h3>Vehicle Information</h3>
            <p style="font-size:12.5px;font-weight:600;color:#374151;margin-bottom:12px;">${user.vehicleChecks.length} total · ${user.vehicleChecks.filter((v) => v.status === "Verified").length} completed</p>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${user.vehicleChecks.map((vc) => `
                <div class="ud-status-line-row">
                  <span class="ud-doc-name">${vc.label}</span>
                  <span class="${vc.status === "Verified" ? "ud-doc-state-ok" : "ud-doc-state-pending"}">${vc.status}</span>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="ud-card">
            <h3>Verification documents</h3>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${docsHtml}
              <div style="font-size:13px;color:#16a34a;font-weight:600;margin-top:4px;">Passed · Verified driver</div>
              <div style="font-size:12.5px;color:#374151;">${user.joined}</div>
            </div>
          </div>
        </div>

        <div class="ud-card">
          <h3>Account controls</h3>
          <div style="font-size:13px;color:#16a34a;font-weight:600;margin-bottom:4px;">Active account</div>
          <p style="font-size:12.5px;color:#6b7280;margin-bottom:14px;">Available actions</p>
          <div class="ud-inline-actions">
            <button type="button" class="ud-btn-green-outline" id="ud-reset-pw-btn">Reset password</button>
            <button type="button" class="ud-btn-danger-solid" id="ud-suspend-btn">Suspend account</button>
          </div>
        </div>
      </div>
    `;
  }

  root.innerHTML = `
    <div class="ud-top-nav-row">
      <div class="ud-breadcrumb">
        <a href="index.html">Admin</a>
        <span>/</span>
        <a href="AdminUserDashboard.html">Users &amp; verification</a>
        <span>/</span>
        <span class="ud-bc-active">View user</span>
      </div>
      <button type="button" class="ud-mode-switch" id="ud-switch-profile">
        <i class="ph ph-user-circle"></i> Full profile view
      </button>
    </div>

    <div class="ud-ver-header-row">
      <div>
        <h3>User details</h3>
        <p>Validate the submitted identity information and supporting documents before approving the user's verification.</p>
      </div>
      ${topChip}
    </div>

    <div class="ud-card ud-summary-banner">
      <div class="ud-summary-left">
        <div class="ud-initials-circle">${getInitials(user.name)}</div>
        <div class="ud-summary-meta">
          <h4>${user.name}</h4>
          <div class="ud-summary-email">${user.email}</div>
          <div class="ud-summary-sub">Phone no: ${user.phone} · ${user.roleLabel} · Submitted ${user.joined}</div>
        </div>
      </div>
      <div class="ud-summary-right">
        ${bannerChip}
        <span class="ud-summary-time">${user.submittedAt}</span>
      </div>
    </div>

    ${bodyHtml}
  `;

  document.getElementById("ud-switch-profile")?.addEventListener("click", () => switchView("profile"));
  document.getElementById("ud-approve-btn")?.addEventListener("click", () => submitVerificationDecision("APPROVED"));
  document.getElementById("ud-reject-btn")?.addEventListener("click", () => submitVerificationDecision("REJECTED"));
  document.getElementById("ud-suspend-btn")?.addEventListener("click", () => submitVerificationDecision("REJECTED"));
  document.getElementById("ud-request-btn")?.addEventListener("click", () => {
    alert("Document re-submission request has been noted. Ask the driver/user to re-upload their documents in the app.");
  });
  document.getElementById("ud-reset-pw-btn")?.addEventListener("click", () => {
    alert(`Password reset link should be triggered by the user via Forgot Password (${user.email}).`);
  });

  root.querySelectorAll(".ud-doc-link-btn[data-doc-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const doc = user.documents[Number(btn.dataset.docIdx)];
      if (doc) openDocumentPreview(doc);
    });
  });
}

function renderProfileMode(root, user) {
  const verifiedChip = user.isVerified
    ? `<span class="ud-status-chip ud-chip-green"><i class="ph-fill ph-check-circle" style="margin-right:4px;"></i> Verified</span>`
    : user.isSuspended
    ? `<span class="ud-status-chip ud-chip-red">Suspended</span>`
    : `<span class="ud-status-chip ud-chip-amber">Pending</span>`;

  const statusBoxClass = user.isSuspended ? "suspended" : user.isVerified ? "" : "pending";
  const statusBoxHeading = user.isSuspended ? "Suspended" : user.isVerified ? "Active" : "Pending Verification";
  const statusBoxNote = user.isSuspended
    ? "Account access is restricted"
    : user.isVerified
    ? "User can access all features"
    : "Awaiting verification review";

  let tabBodyHtml = "";
  if (detailState.activeTab === "overview") {
    const recentRidesHtml = user.rides.length
      ? user.rides.slice(0, 8).map((r) => `
          <div class="ud-ride-row">
            <div class="ud-ride-route">
              <strong>${r.route}</strong>
              <small>${r.date}</small>
            </div>
            <div class="ud-ride-right">
              <span class="ud-status-chip ${r.statusKind === "ok" ? "ud-chip-green" : "ud-chip-red"}">${r.statusLabel}</span>
              <button type="button" class="ud-ride-view-btn ${r.statusKind}" data-ride-id="${r.id}">View</button>
            </div>
          </div>
        `).join("")
      : `<div class="ud-empty-state">No recent rides recorded yet.</div>`;

    const firstDoc = user.documents[0];
    tabBodyHtml = `
      <div class="ud-overview-cols">
        <div class="ud-col-stack">
          <div class="ud-card">
            <h3>User information</h3>
            <div class="ud-kv-list">
              <div class="ud-kv-row"><span class="ud-kv-label">Fullname</span><span class="ud-kv-val">${user.name}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Email</span><span class="ud-kv-val">${user.email}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Phone</span><span class="ud-kv-val">${user.phone}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Date of Birth</span><span class="ud-kv-val">${user.dob}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Location</span><span class="ud-kv-val green">${user.location}</span></div>
            </div>
          </div>

          <div class="ud-card">
            <h3>Account details</h3>
            <div class="ud-kv-list">
              <div class="ud-kv-row"><span class="ud-kv-label">User ID</span><span class="ud-kv-val">${user.id}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Joined On:</span><span class="ud-kv-val">${user.joined}</span></div>
              <div class="ud-kv-row"><span class="ud-kv-label">Last Active</span><span class="ud-kv-val">${user.lastActive}</span></div>
            </div>
          </div>

          <div class="ud-inline-actions">
            <button type="button" class="ud-btn-danger-solid" id="ud-profile-suspend-btn">Suspend User</button>
            <button type="button" class="ud-btn-danger-outline" id="ud-profile-delete-btn">Delete User</button>
            <button type="button" class="ud-btn-green-outline" id="ud-profile-edit-btn">Edit account</button>
          </div>
        </div>

        <div class="ud-card">
          <div class="ud-ride-header">
            <h3>Recent ride</h3>
            <button type="button" class="ud-view-all-link" id="ud-jump-bookings">View <i class="ph ph-arrow-right"></i></button>
          </div>
          <div class="ud-ride-list">${recentRidesHtml}</div>
        </div>

        <div class="ud-card">
          <div class="ud-ride-header">
            <h3>${user.isVerified ? "Verified document" : "Verification documents"}</h3>
            ${verifiedChip}
          </div>
          <div class="ud-doc-preview-box">
            ${firstDoc && firstDoc.url && !/\.pdf(\?|$)/i.test(firstDoc.url)
              ? `<img src="${firstDoc.url}" alt="Document preview">`
              : `<i class="ph ph-file-text"></i>`}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;">
            <div>
              <div style="font-size:13px;font-weight:600;color:#111827;">Document Submitted</div>
              <div style="font-size:12px;color:#6b7280;">${user.documents.length} ${user.documents.length === 1 ? "Document" : "Documents"}</div>
            </div>
            <div>
              <div style="font-size:13px;font-weight:600;color:#111827;">Uploaded On</div>
              <div style="font-size:12px;color:#6b7280;">${firstDoc?.uploadedAt || user.joined}</div>
            </div>
          </div>
          <button type="button" class="ud-btn-outline" id="ud-view-doc-btn" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:6px;">
            <i class="ph ph-eye"></i> View document
          </button>
        </div>
      </div>
    `;
  } else if (detailState.activeTab === "bookings") {
    tabBodyHtml = `
      <div class="ud-card" style="padding:0;overflow:hidden;">
        <div class="table-responsive">
          <table>
            <thead>
              <tr><th>RIDE ID</th><th>ROUTE</th><th>DATE</th><th>FARE</th><th>STATUS</th></tr>
            </thead>
            <tbody>
              ${user.rides.length
                ? user.rides.map((r) => `
                    <tr>
                      <td><strong>${r.id}</strong></td>
                      <td>${r.route}</td>
                      <td>${r.date}</td>
                      <td>₦${r.fare.toLocaleString()}</td>
                      <td><span class="ud-status-chip ${r.statusKind === "ok" ? "ud-chip-green" : "ud-chip-red"}">${r.statusLabel}</span></td>
                    </tr>
                  `).join("")
                : `<tr><td colspan="5" class="ud-empty-state">No bookings recorded yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (detailState.activeTab === "earnings") {
    tabBodyHtml = `
      <div class="ud-card" style="padding:0;overflow:hidden;">
        <div class="table-responsive">
          <table>
            <thead>
              <tr><th>REFERENCE</th><th>DATE</th><th>METHOD</th><th>AMOUNT</th><th>STATUS</th></tr>
            </thead>
            <tbody>
              ${user.payments.length
                ? user.payments.map((p) => `
                    <tr>
                      <td><strong>${p.id}</strong></td>
                      <td>${p.date}</td>
                      <td>${p.method}</td>
                      <td>₦${p.amount.toLocaleString()}</td>
                      <td><span class="ud-status-chip ud-chip-green">${p.status}</span></td>
                    </tr>
                  `).join("")
                : `<tr><td colspan="5" class="ud-empty-state">No earning or payment history recorded yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else {
    tabBodyHtml = `
      <div class="ud-card">
        <h3>Account activity</h3>
        ${user.activities.length
          ? `<div class="ud-ride-list">${user.activities.map((a) => `
              <div class="ud-ride-row">
                <div class="ud-ride-route"><strong>${a.title || a.action || "Activity"}</strong><small>${formatDate(a.createdAt || a.date, true)}</small></div>
              </div>
            `).join("")}</div>`
          : `<div class="ud-empty-state">No account activity logs recorded yet.</div>`}
      </div>
    `;
  }

  root.innerHTML = `
    <div class="ud-top-nav-row">
      <a href="AdminUserDashboard.html" class="ud-back-link"><i class="ph ph-arrow-left"></i> Back to users</a>
    </div>

    <div class="ud-profile-hero">
      <div class="ud-hero-left">
        <div class="ud-hero-avatar-wrap">
          <img src="${user.avatar}" alt="${user.name}">
          <span class="ud-avatar-badge ${statusBoxClass}">
            <i class="ph-bold ${user.isSuspended ? "ph-x" : "ph-check"}"></i>
          </span>
        </div>
        <div class="ud-hero-info">
          <div class="ud-hero-name-row">
            <h3>${user.name}</h3>
            ${verifiedChip}
          </div>
          <div class="ud-hero-meta-line"><i class="ph ph-envelope"></i> ${user.email}</div>
          <div class="ud-hero-meta-line"><i class="ph ph-phone"></i> ${user.phone}</div>
          <div class="ud-hero-meta-line"><i class="ph ph-identification-badge"></i> ${user.id}</div>
          <div class="ud-hero-bottom-meta">
            <span class="ud-role-inline"><i class="ph ${USER_TYPE === "driver" ? "ph-car" : "ph-user"}"></i> ${user.roleLabel}</span>
            <span><i class="ph ph-calendar-blank"></i> Joined - ${user.joined}</span>
          </div>
        </div>
      </div>

      <div class="ud-account-status-box ${statusBoxClass}">
        <div>
          <small>Account Status</small>
          <div class="ud-status-active-row">
            <i class="ph-fill ${user.isSuspended ? "ph-x-circle" : "ph-check-circle"}"></i>
            ${statusBoxHeading}
          </div>
          <p>${statusBoxNote}</p>
        </div>
        <i class="ph-fill ph-user-check ud-status-big-icon"></i>
      </div>
    </div>

    <div class="ud-kpi-grid">
      <div class="ud-kpi-card">
        <div><span>Total Ride</span><h4>${user.totalRides.toLocaleString()}</h4></div>
        <div class="ud-kpi-icon"><i class="ph-fill ph-car"></i></div>
      </div>
      <div class="ud-kpi-card">
        <div><span>Upcoming Ride</span><h4>${user.upcomingRides.toLocaleString()}</h4></div>
        <div class="ud-kpi-icon"><i class="ph-fill ph-map-pin"></i></div>
      </div>
      <div class="ud-kpi-card">
        <div><span>Completed Ride</span><h4>${user.completedRides.toLocaleString()}</h4></div>
        <div class="ud-kpi-icon"><i class="ph-fill ph-check-circle"></i></div>
      </div>
      <div class="ud-kpi-card">
        <div><span>${USER_TYPE === "driver" ? "Total Earning" : "Total Spend"}</span><h4>₦${user.totalEarnings.toLocaleString()}</h4></div>
        <div class="ud-kpi-icon"><i class="ph-fill ph-wallet"></i></div>
      </div>
    </div>

    <div class="ud-subtabs">
      <button type="button" class="ud-subtab-btn ${detailState.activeTab === "overview" ? "active" : ""}" data-tab="overview">
        <i class="ph ph-squares-four"></i> Overview
      </button>
      <button type="button" class="ud-subtab-btn ${detailState.activeTab === "bookings" ? "active" : ""}" data-tab="bookings">
        <i class="ph ph-car"></i> View booking
      </button>
      <button type="button" class="ud-subtab-btn ${detailState.activeTab === "earnings" ? "active" : ""}" data-tab="earnings">
        <i class="ph ph-credit-card"></i> ${USER_TYPE === "driver" ? "Earning history" : "Payment history"}
      </button>
      <button type="button" class="ud-subtab-btn ${detailState.activeTab === "activity" ? "active" : ""}" data-tab="activity">
        <i class="ph ph-clock-counter-clockwise"></i> Account activity
      </button>
    </div>

    ${tabBodyHtml}
  `;

  root.querySelectorAll(".ud-subtab-btn[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      detailState.activeTab = btn.dataset.tab || "overview";
      renderPage();
    });
  });

  document.getElementById("ud-jump-bookings")?.addEventListener("click", () => {
    detailState.activeTab = "bookings";
    renderPage();
  });

  document.getElementById("ud-view-doc-btn")?.addEventListener("click", () => switchView("verification"));
  document.getElementById("ud-profile-edit-btn")?.addEventListener("click", () => switchView("verification"));
  document.getElementById("ud-profile-suspend-btn")?.addEventListener("click", () => submitVerificationDecision("REJECTED"));
  document.getElementById("ud-profile-delete-btn")?.addEventListener("click", () => {
    alert("Permanent account deletion requires a dedicated admin delete endpoint. You can suspend/reject access using Suspend User.");
  });

  root.querySelectorAll(".ud-ride-view-btn[data-ride-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `BookingDetail.html?id=${encodeURIComponent(btn.dataset.rideId)}`;
    });
  });
}

function renderPage() {
  const root = document.getElementById("user-detail-root");
  if (!root) return;
  const user = detailState.user || buildEmptyRecord();
  if (detailState.viewMode === "profile") {
    renderProfileMode(root, user);
  } else {
    renderVerificationMode(root, user);
  }
}

async function fetchUserDetail() {
  if (!detailState.id) return;
  try {
    const res = await fetch(`${ADMIN_API_BASE}/admin/${ENDPOINT_GROUP}/${encodeURIComponent(detailState.id)}`, {
      headers: getAdminHeaders(),
      credentials: ADMIN_FETCH_CREDS,
    });
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem("ecoride_admin_token");
      localStorage.removeItem("ecoride_admin_user");
      window.location.replace("AdminLogin.html?reason=unauthorized");
      return;
    }
    if (!res.ok) return;
    const json = await res.json();
    const d = json.data || json;
    if (!d) return;
    detailState.user = normalizeDetail(d);
    renderPage();
  } catch (err) {
    console.error("Failed to fetch user detail:", err);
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

detailState.user = buildEmptyRecord();
setupNotifications();
setupProfileDropdown();
renderPage();
fetchUserDetail();

