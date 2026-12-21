const views = ["dashboard", "purchase", "sale", "bank", "gst", "reports", "settings"];

const pageContainer = document.getElementById("pageContainer");
const sidebar = document.getElementById("sidebar");
const navItems = document.querySelectorAll(".nav-item");
const mobileToggle = document.getElementById("mobileMenuToggle");
const overlay = document.createElement("div");
overlay.className = "sidebar-overlay";
document.body.appendChild(overlay);

const themeToggle = document.getElementById("themeToggle");
const clientBtn = document.getElementById("clientBtn");
const clientDropdown = document.getElementById("clientDropdown");
const clientName = document.getElementById("clientName");
const settingsHeaderBtn = document.getElementById("settingsHeaderBtn");
const addClientItem = document.getElementById("addClientItem");

/* --- Theme --- */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const icon = themeToggle.querySelector("i");
  if (theme === "dark") {
    icon.setAttribute("data-lucide", "Sun");
  } else {
    icon.setAttribute("data-lucide", "Moon");
  }
  lucide.createIcons();
}

function initTheme() {
  const saved = localStorage.getItem("xprime_theme");
  const theme = saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyTheme(theme);
}

themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  localStorage.setItem("xprime_theme", next);
  applyTheme(next);
});

/* --- Client switcher --- */
const clients = ["Abhishek Trading Co.", "Suhagan Saree Center"];
let activeClient = localStorage.getItem("xprime_client") || clients[0];

function renderClientDropdown() {
  clientDropdown.innerHTML = "";
  clients.forEach((c) => {
    const div = document.createElement("div");
    div.className = `client-dropdown-item${c === activeClient ? " active" : ""}`;
    div.textContent = c;
    div.addEventListener("click", () => {
      activeClient = c;
      localStorage.setItem("xprime_client", c);
      clientName.textContent = c;
      clientDropdown.classList.remove("show");
      clientBtn.setAttribute("aria-expanded", "false");
      const arrow = clientBtn.querySelector(".client-arrow");
      if (arrow) arrow.style.transform = "";
      renderClientDropdown();
    });
    clientDropdown.appendChild(div);
  });
  const divider = document.createElement("div");
  divider.className = "client-dropdown-divider";
  clientDropdown.appendChild(divider);
  const add = document.createElement("div");
  add.className = "client-dropdown-item add-client";
  add.textContent = "+ Add Client";
  add.id = "addClientItem";
  add.addEventListener("click", () => {
    const name = prompt("Enter client name:");
    if (name && name.trim()) {
      const n = name.trim();
      if (!clients.includes(n)) clients.push(n);
      activeClient = n;
      localStorage.setItem("xprime_client", n);
      clientName.textContent = n;
      clientDropdown.classList.remove("show");
      clientBtn.setAttribute("aria-expanded", "false");
      const arrow = clientBtn.querySelector(".client-arrow");
      if (arrow) arrow.style.transform = "";
      renderClientDropdown();
    }
  });
  clientDropdown.appendChild(add);
}

clientName.textContent = activeClient;
renderClientDropdown();

clientBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const show = !clientDropdown.classList.contains("show");
  clientDropdown.classList.toggle("show");
  clientBtn.setAttribute("aria-expanded", show);
  const arrow = clientBtn.querySelector(".client-arrow");
  if (arrow) arrow.style.transform = show ? "rotate(180deg)" : "";
});

document.addEventListener("click", (e) => {
  if (!clientBtn.contains(e.target) && !clientDropdown.contains(e.target)) {
    clientDropdown.classList.remove("show");
    clientBtn.setAttribute("aria-expanded", "false");
    const arrow = clientBtn.querySelector(".client-arrow");
    if (arrow) arrow.style.transform = "";
  }
});

/* --- Sidebar mobile --- */
mobileToggle.addEventListener("click", () => {
  sidebar.classList.toggle("collapsed");
  overlay.classList.toggle("show");
});

overlay.addEventListener("click", () => {
  sidebar.classList.add("collapsed");
  overlay.classList.remove("show");
});

/* --- Navigation --- */
function setActiveView(view) {
  navItems.forEach((item) => {
    const isActive = item.dataset.view === view;
    item.classList.toggle("active", isActive);
  });
  if (window.innerWidth <= 900) {
    sidebar.classList.add("collapsed");
    overlay.classList.remove("show");
  }
}

function navigate(view) {
  setActiveView(view);
  renderView(view);
}

navItems.forEach((item) => {
  item.addEventListener("click", (e) => {
    e.preventDefault();
    navigate(item.dataset.view);
  });
});

/* --- Quick access tile clicks (delegated) --- */
pageContainer.addEventListener("click", (e) => {
  const tile = e.target.closest("[data-tile]");
  if (tile) {
    e.preventDefault();
    navigate(tile.dataset.tile);
  }
});

/* --- Render functions --- */
function renderView(view) {
  pageContainer.innerHTML = "";

  switch (view) {
    case "dashboard":
      renderDashboard();
      break;
    case "purchase":
      renderModule("Purchase");
      break;
    case "sale":
      renderModule("Sale");
      break;
    case "bank":
      renderModule("Bank");
      break;
    case "gst":
      renderComingSoon("2A / GST");
      break;
    case "reports":
      renderComingSoon("Reports");
      break;
    case "settings":
      renderSettings();
      break;
  }
}

function renderDashboard() {
  const section = document.createElement("section");
  section.className = "module-view";

  section.innerHTML = `
    <div class="welcome-banner">
      <h1>Welcome to XPrime</h1>
      <p>Smart Accounting. Simplified.</p>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total Purchase</div>
        <div class="kpi-value">&#8377;4,50,000</div>
        <div class="kpi-change positive"><i data-lucide="TrendingUp"></i> +12%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Sale</div>
        <div class="kpi-value">&#8377;6,20,000</div>
        <div class="kpi-change positive"><i data-lucide="TrendingUp"></i> +18%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Bank Balance</div>
        <div class="kpi-value">&#8377;1,85,750</div>
        <div class="kpi-change positive"><i data-lucide="TrendingUp"></i> +8%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Outstanding</div>
        <div class="kpi-value">&#8377;75,000</div>
        <div class="kpi-change negative"><i data-lucide="TrendingDown"></i> -5%</div>
      </div>
    </div>

    <div class="dashboard-grid">
      <div class="card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="Activity"></i> Overview</div>
          <select class="card-dropdown">
            <option>This Month</option>
            <option>Quarter</option>
          </select>
        </div>
        <div class="card-body">
          <div class="chart-placeholder"><i data-lucide="BarChart2"></i><br style="margin:8px 0">Purchase vs Sale trend</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="Zap"></i> Quick Access</div>
        </div>
        <div class="card-body">
          <div class="quick-access-grid">
            <a href="#" class="quick-tile purchase" data-tile="purchase"><i data-lucide="ShoppingCart"></i> New Purchase</a>
            <a href="#" class="quick-tile sale" data-tile="sale"><i data-lucide="DollarSign"></i> New Sale</a>
            <a href="#" class="quick-tile bank" data-tile="bank"><i data-lucide="Banknote"></i> Bank Entry</a>
            <a href="#" class="quick-tile gst" data-tile="gst"><i data-lucide="ReceiptTax"></i> Add 2A / GST</a>
            <a href="#" class="quick-tile reports" data-tile="reports"><i data-lucide="BarChart3"></i> View Reports</a>
            <a href="#" class="quick-tile settings" data-tile="settings"><i data-lucide="Settings"></i> Settings</a>
          </div>
        </div>
      </div>
    </div>

    <div class="bottom-row">
      <div class="card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="ReceiptTax"></i> GST Summary</div>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;align-items:center;gap:16px;">
          <div class="gst-donut">
            <div class="gst-center">
              <div class="gst-total">&#8377;54,000</div>
              <div class="gst-sub">Total GST</div>
            </div>
          </div>
          <div class="gst-breakdown">
            <div class="gst-row"><div class="gst-dot" style="background:var(--accent-indigo)"></div><span>CGST 9%</span></div>
            <div class="gst-row"><div class="gst-dot" style="background:var(--accent-blue)"></div><span>SGST 9%</span></div>
            <div class="gst-row"><div class="gst-dot" style="background:var(--accent-teal)"></div><span>IGST 18%</span></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="Clock"></i> Recent Activities</div>
        </div>
        <div class="card-body">
          <div class="activities-list">
            <div class="activity-item">
              <div class="activity-icon"><i data-lucide="ShoppingCart"></i></div>
              <div class="activity-text">
                <div class="activity-title">Purchase Voucher #P-1024</div>
                <div class="activity-sub">Abhishek Trading Co. &#8226; 2 hours ago</div>
              </div>
            </div>
            <div class="activity-item">
              <div class="activity-icon"><i data-lucide="DollarSign"></i></div>
              <div class="activity-text">
                <div class="activity-title">Sales Invoice #S-2051</div>
                <div class="activity-sub">Suhagan Saree Center &#8226; 5 hours ago</div>
              </div>
            </div>
            <div class="activity-item">
              <div class="activity-icon"><i data-lucide="Banknote"></i></div>
              <div class="activity-text">
                <div class="activity-title">Bank Payment</div>
                <div class="activity-sub">HDFC A/C ****1234 &#8226; 1 day ago</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="PieChart"></i> Financial Snapshot</div>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;align-items:center;gap:16px;">
          <div class="snapshot-donut">
            <div class="snapshot-center">
              <div class="snapshot-pct">58%</div>
              <div class="snapshot-label">Sale</div>
            </div>
          </div>
          <div class="snapshot-donut" style="margin-top:-20px;">
            <div class="snapshot-center">
              <div class="snapshot-pct">42%</div>
              <div class="snapshot-label">Purchase</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  lucide.createIcons();
}

function renderModule(name) {
  const section = document.createElement("section");
  section.className = "module-view";

  const renderFn = window[`render${name}Module`];
  if (typeof renderFn === "function") {
    try {
      const container = document.createElement("div");
      container.id = `${name.toLowerCase()}ModuleContainer`;
      section.appendChild(container);
      renderFn(container);
    } catch (err) {
      section.innerHTML = "";
      section.appendChild(buildModulePlaceholder(name, `Error loading module: ${err.message}`));
    }
  } else {
    section.appendChild(buildModulePlaceholder(name));
  }

  pageContainer.appendChild(section);
  lucide.createIcons();
}

function buildModulePlaceholder(name, extra) {
  const div = document.createElement("div");
  div.className = "module-placeholder";
  div.innerHTML = `
    <div class="module-icon"><i data-lucide="Layout"></i></div>
    <h3>${name} module ready to build</h3>
    <p>${extra || `Implement window.render${name}Module(container) in modules/${name.toLowerCase()}.js`}</p>
  `;
  return div;
}

function renderComingSoon(name) {
  const section = document.createElement("section");
  section.className = "module-view";
  section.innerHTML = `
    <div class="module-placeholder">
      <div class="module-icon" style="background:rgba(245,158,11,0.1);color:var(--accent-amber)"><i data-lucide="Clock"></i></div>
      <h3>${name} Coming Soon</h3>
      <p>This module is under development and will be available in the next release.</p>
    </div>
  `;
  pageContainer.appendChild(section);
  lucide.createIcons();
}

function renderSettings() {
  const section = document.createElement("section");
  section.className = "module-view";

  const apiUrl = localStorage.getItem("xprime_api_url") || "";
  const tallyPort = localStorage.getItem("xprime_tally_port") || "9000";

  section.innerHTML = `
    <div class="settings-form">
      <h2 style="font-size:1.25rem;font-weight:700;margin-bottom:20px;color:var(--text-primary);">Settings</h2>

      <div class="settings-field">
        <label>Backend API URL</label>
        <input type="text" id="apiUrlInput" placeholder="https://api.xprime.example" value="${apiUrl}">
        <div class="settings-hint">Saved in localStorage. Use your Railway backend URL here.</div>
      </div>

      <div class="settings-field">
        <label>Default Tally Port</label>
        <input type="number" id="tallyPortInput" placeholder="9000" value="${tallyPort}">
        <div class="settings-hint">Local Tally bridge connects on localhost:9000.</div>
      </div>

      <button class="icon-btn" style="width:auto;padding:10px 18px;background:var(--accent-indigo);color:white;border:none;border-radius:10px;font-weight:600;" id="saveSettingsBtn">Save Settings</button>
    </div>
  `;

  pageContainer.appendChild(section);
  lucide.createIcons();

  document.getElementById("saveSettingsBtn").addEventListener("click", () => {
    const apiInput = document.getElementById("apiUrlInput");
    const portInput = document.getElementById("tallyPortInput");
    localStorage.setItem("xprime_api_url", apiInput.value.trim());
    localStorage.setItem("xprime_tally_port", portInput.value.trim() || "9000");
    apiInput.blur();
    portInput.blur();
    const btn = document.getElementById("saveSettingsBtn");
    const original = btn.textContent;
    btn.textContent = "Saved!";
    setTimeout(() => { btn.textContent = original; }, 1500);
  });
}

/* --- Init --- */
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  lucide.createIcons();
  navigate("dashboard");
});
