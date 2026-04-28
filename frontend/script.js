const token = localStorage.getItem("token");
const savedUser = localStorage.getItem("user");
let currentUser = savedUser ? JSON.parse(savedUser) : null;
let certifications = [];
let users = [];

function readUserFromToken(jwtToken) {
  try {
    const payload = jwtToken.split(".")[1];
    const decodedPayload = JSON.parse(atob(payload));
    return {
      id: decodedPayload.id,
      name: decodedPayload.name,
      email: decodedPayload.email,
      role: decodedPayload.role
    };
  } catch (_error) {
    return null;
  }
}

if (token) {
  const tokenUser = readUserFromToken(token);
  if (tokenUser) {
    currentUser = tokenUser;
    localStorage.setItem("user", JSON.stringify(currentUser));
  }
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) {
    alert(message);
    return;
  }

  toast.textContent = message;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 3000);
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value || "";
  return div.innerHTML;
}

async function apiRequest(url, options = {}) {
  const headers = options.headers || {};

  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  if (localStorage.getItem("token")) {
    headers.Authorization = `Bearer ${localStorage.getItem("token")}`;
  }

  const response = await fetch(url, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

function protectDashboard() {
  if (window.location.pathname.endsWith("dashboard.html") && !token) {
    window.location.href = "login.html";
  }

  if (window.location.pathname.endsWith("dashboard.html") && token && !currentUser) {
    localStorage.removeItem("token");
    window.location.href = "login.html";
  }
}

function setupTheme() {
  if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark");
  }

  const themeToggle = document.getElementById("themeToggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      document.body.classList.toggle("dark");
      localStorage.setItem("theme", document.body.classList.contains("dark") ? "dark" : "light");
    });
  }
}

function setupAuthPages() {
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const roleFromUrl = new URLSearchParams(window.location.search).get("role");

  if (loginForm) {
    const loginTitle = document.getElementById("loginTitle");
    const loginSubtitle = document.getElementById("loginSubtitle");
    const roleBadge = document.getElementById("loginRoleBadge");
    const emailInput = document.getElementById("loginEmail");
    const passwordInput = document.getElementById("loginPassword");

    if (roleFromUrl === "admin") {
      loginTitle.textContent = "Admin Login";
      loginSubtitle.textContent = "Manage users, review certification records, and monitor renewals.";
      roleBadge.textContent = "Admin Access";
      emailInput.value = "admin@example.com";
      passwordInput.value = "Admin@12345";
    }

    if (roleFromUrl === "user") {
      loginTitle.textContent = "User Login";
      loginSubtitle.textContent = "Record certifications, track expiry dates, and access certificate files.";
      roleBadge.textContent = "User Access";
      emailInput.value = "user@example.com";
      passwordInput.value = "User@12345";
    }

    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const formData = new FormData(loginForm);

      try {
        const data = await apiRequest("/login", {
          method: "POST",
          body: JSON.stringify(Object.fromEntries(formData))
        });

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        window.location.href = "dashboard.html";
      } catch (error) {
        showToast(error.message);
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const formData = new FormData(registerForm);

      try {
        await apiRequest("/register", {
          method: "POST",
          body: JSON.stringify(Object.fromEntries(formData))
        });

        showToast("Registration successful. Please login.");
        setTimeout(() => {
          window.location.href = "login.html";
        }, 900);
      } catch (error) {
        showToast(error.message);
      }
    });
  }
}

function statusBadge(certification) {
  if (certification.status === "Expired") {
    return `<span class="badge danger">Expired</span>`;
  }

  if (certification.status === "Expiring Soon") {
    return `<span class="badge warning">Expiring Soon</span>`;
  }

  return `<span class="badge success">Valid</span>`;
}

function renderCertifications() {
  const certificationList = document.getElementById("certificationList");

  if (!certificationList) {
    return;
  }

  if (certifications.length === 0) {
    certificationList.innerHTML = `<div class="empty">No certifications found.</div>`;
    return;
  }

  certificationList.innerHTML = certifications.map((certification) => {
    const owner = currentUser.role === "admin"
      ? `<div>Owner: ${escapeHtml(certification.user_name)} (${escapeHtml(certification.user_email)})</div>`
      : "";

    const daysText = certification.daysLeft >= 0
      ? `${certification.daysLeft} day(s) left`
      : `${Math.abs(certification.daysLeft)} day(s) overdue`;
    const fileButton = certification.fileUrl
      ? `<button class="button success" type="button" onclick="openCertificate(${certification.id})">View Certificate</button>`
      : `<span class="small-text">No certificate file uploaded</span>`;
    const reminderButton = currentUser.role === "admin" && certification.status !== "Valid"
      ? `<button class="button secondary" type="button" onclick="sendReminder('${escapeHtml(certification.user_email || "user")}')">Reminder</button>`
      : "";

    return `
      <article class="info-card ${currentUser.role === "admin" ? "admin-record" : "user-record"}">
        <div class="card-top">
          <div>
            <h3>${escapeHtml(certification.name)}</h3>
            <div class="meta">
              <div>${escapeHtml(certification.organization)}</div>
              ${owner}
              <div>Issue Date: ${certification.issue_date}</div>
              <div>Expiry Date: ${certification.expiry_date}</div>
              <div>${daysText}</div>
            </div>
          </div>
          ${statusBadge(certification)}
        </div>
        <div class="row-actions">
          ${fileButton}
          ${reminderButton}
          <button class="button secondary" type="button" onclick="startEdit(${certification.id})">Edit</button>
          <button class="button danger" type="button" onclick="deleteCertification(${certification.id})">Delete</button>
        </div>
      </article>
    `;
  }).join("");
}

function renderUserAlerts() {
  const userAlerts = document.getElementById("userAlerts");

  if (!userAlerts || currentUser.role !== "user") {
    return;
  }

  const alertCertifications = certifications.filter((certification) => {
    return certification.status === "Expiring Soon" || certification.status === "Expired";
  });

  if (alertCertifications.length === 0) {
    userAlerts.innerHTML = `<div class="empty compact-empty">No urgent renewals. Your certificates are in good shape.</div>`;
    return;
  }

  userAlerts.innerHTML = alertCertifications.map((certification) => `
    <div class="alert-row">
      <div>
        <strong>${escapeHtml(certification.name)}</strong>
        <p class="small-text">${escapeHtml(certification.organization)} | Expires: ${certification.expiry_date}</p>
      </div>
      ${statusBadge(certification)}
    </div>
  `).join("");
}

function renderRenewalWatchlist() {
  const watchlist = document.getElementById("renewalWatchlist");

  if (!watchlist || currentUser.role !== "admin") {
    return;
  }

  const riskyCertifications = certifications.filter((certification) => {
    return certification.status === "Expiring Soon" || certification.status === "Expired";
  });

  if (riskyCertifications.length === 0) {
    watchlist.innerHTML = `<div class="empty compact-empty">No expired or near-expiry certifications.</div>`;
    return;
  }

  watchlist.innerHTML = riskyCertifications.slice(0, 5).map((certification) => `
    <div class="alert-row admin-alert-row">
      <div>
        <strong>${escapeHtml(certification.name)}</strong>
        <p class="small-text">${escapeHtml(certification.user_name || "User")} | ${escapeHtml(certification.organization)} | ${certification.expiry_date}</p>
      </div>
      ${statusBadge(certification)}
    </div>
  `).join("");
}

function sendReminder(email) {
  showToast(`Renewal reminder marked for ${email}.`);
}

async function openCertificate(id) {
  try {
    const response = await fetch(`/certifications/${id}/file`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`
      }
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || "Could not open certificate file.");
    }

    const blob = await response.blob();
    const fileUrl = URL.createObjectURL(blob);
    window.open(fileUrl, "_blank");
  } catch (error) {
    showToast(error.message);
  }
}

function renderUsers(users) {
  const userList = document.getElementById("userList");

  if (!userList) {
    return;
  }

  if (users.length === 0) {
    userList.innerHTML = `<div class="empty">No users found.</div>`;
    return;
  }

  userList.innerHTML = users.map((user) => `
    <article class="info-card">
      <div class="card-top">
        <div>
          <h3>${escapeHtml(user.name)}</h3>
          <div class="meta">
            <div>${escapeHtml(user.email)}</div>
            <div>Role: ${escapeHtml(user.role)}</div>
            <div>Certifications: ${user.certification_count}</div>
          </div>
        </div>
        <span class="badge">${escapeHtml(user.role)}</span>
      </div>
      <div class="row-actions">
        <button class="button danger" type="button" onclick="deleteUser(${user.id})">Delete User</button>
      </div>
    </article>
  `).join("");
}

async function loadDashboardStats() {
  const stats = await apiRequest("/dashboard");
  document.getElementById("totalCertifications").textContent = stats.totalCertifications;
  document.getElementById("expiringSoon").textContent = stats.expiringSoon;
  document.getElementById("expiredCertifications").textContent = stats.expired;
}

async function loadCertifications() {
  const search = encodeURIComponent(document.getElementById("searchInput").value);
  const status = encodeURIComponent(document.getElementById("statusFilter").value);
  certifications = await apiRequest(`/certifications?search=${search}&status=${status}`);
  renderCertifications();
  renderUserAlerts();
  renderRenewalWatchlist();
}

async function loadUsers() {
  if (currentUser.role !== "admin") {
    return;
  }

  users = await apiRequest("/admin/users");
  document.getElementById("totalUsers").textContent = users.length;
  renderUsers(users);
}

async function refreshDashboard() {
  await loadDashboardStats();
  await loadCertifications();
  await loadUsers();
}

function resetCertificationForm() {
  const form = document.getElementById("certificationForm");
  form.reset();
  form.elements.id.value = "";
  document.getElementById("formTitle").textContent = "Add Certification";
  document.getElementById("cancelEditButton").classList.add("hidden");
  if (currentUser && currentUser.role === "admin") {
    document.getElementById("formPanel").classList.add("hidden");
  }
}

function startEdit(id) {
  const certification = certifications.find((item) => item.id === id);

  if (!certification) {
    return;
  }

  const formPanel = document.getElementById("formPanel");
  const form = document.getElementById("certificationForm");
  formPanel.classList.remove("hidden");
  form.elements.id.value = certification.id;
  form.elements.name.value = certification.name;
  form.elements.organization.value = certification.organization;
  form.elements.issue_date.value = certification.issue_date;
  form.elements.expiry_date.value = certification.expiry_date;
  document.getElementById("formTitle").textContent = "Edit Certification";
  document.getElementById("cancelEditButton").classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteCertification(id) {
  if (!confirm("Delete this certification?")) {
    return;
  }

  try {
    await apiRequest(`/certifications/${id}`, { method: "DELETE" });
    showToast("Certification deleted.");
    await refreshDashboard();
  } catch (error) {
    showToast(error.message);
  }
}

async function deleteUser(id) {
  if (!confirm("Delete this user and all of their certifications?")) {
    return;
  }

  try {
    await apiRequest(`/admin/users/${id}`, { method: "DELETE" });
    showToast("User deleted.");
    await refreshDashboard();
  } catch (error) {
    showToast(error.message);
  }
}

function setupDashboardPage() {
  const dashboardForm = document.getElementById("certificationForm");

  if (!dashboardForm) {
    return;
  }

  document.getElementById("welcomeText").textContent =
    `Welcome, ${currentUser.name} (${currentUser.role})`;
  document.getElementById("dashboardTitle").textContent =
    currentUser.role === "admin" ? "Admin Dashboard" : "User Dashboard";
  document.getElementById("workspaceHeading").textContent =
    currentUser.role === "admin"
      ? "Monitor users, records, and renewal deadlines."
      : "Stay ahead of every certification deadline.";
  document.getElementById("roleChip").textContent =
    currentUser.role === "admin" ? "Admin Workspace" : "User Workspace";
  document.body.classList.toggle("admin-dashboard", currentUser.role === "admin");
  document.body.classList.toggle("user-dashboard", currentUser.role === "user");
  document.getElementById("certPanelTitle").textContent =
    currentUser.role === "admin" ? "All Certification Records" : "My Certifications";
  document.getElementById("certPanelSubtitle").textContent =
    currentUser.role === "admin"
      ? "Search, filter, verify files, edit records, and remove outdated entries."
      : "Search, filter, open files, edit records, or delete old certifications.";

  document.getElementById("adminSection").classList.toggle(
    "hidden",
    currentUser.role !== "admin"
  );
  document.getElementById("adminOverview").classList.toggle(
    "hidden",
    currentUser.role !== "admin"
  );
  document.getElementById("userOverview").classList.toggle(
    "hidden",
    currentUser !== null && currentUser.role !== "user"
  );
  document.getElementById("formPanel").classList.toggle(
    "hidden",
    currentUser.role === "admin"
  );
  document.getElementById("totalUsersCard").classList.toggle(
    "hidden",
    currentUser.role !== "admin"
  );

  document.getElementById("logoutButton").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "login.html";
  });

  document.getElementById("searchInput").addEventListener("input", loadCertifications);
  document.getElementById("statusFilter").addEventListener("change", loadCertifications);
  document.getElementById("cancelEditButton").addEventListener("click", resetCertificationForm);

  dashboardForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(dashboardForm);
    const id = formData.get("id");
    formData.delete("id");

    try {
      await apiRequest(id ? `/certifications/${id}` : "/certifications", {
        method: id ? "PUT" : "POST",
        body: formData
      });

      showToast(id ? "Certification updated." : "Certification added.");
      resetCertificationForm();
      await refreshDashboard();
    } catch (error) {
      showToast(error.message);
    }
  });

  refreshDashboard().catch((error) => {
    showToast(error.message);
    if (error.message.includes("token")) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "login.html";
    }
  });
}

protectDashboard();
setupTheme();
setupAuthPages();
setupDashboardPage();


