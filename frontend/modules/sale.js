// XPrime - Smart Sale Generator module

window.renderSaleModule = function (container) {
  const API_BASE_URL = localStorage.getItem("xprime_api_url") || "";
  const activeClient = localStorage.getItem("xprime_client") || "Abhishek Trading Co.";

  const slabs = ["0%", "5%", "12%", "18%", "28%"];
  const units = ["Pcs", "Set", "Kg", "Mtr"];
  const states = ["Madhya Pradesh", "Maharashtra", "Delhi", "Karnataka", "Tamil Nadu", "Gujarat", "Rajasthan", "Uttar Pradesh", "West Bengal", "Punjab"];

  const today = new Date();
  const fromDate = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split("T")[0];
  const toDate = today.toISOString().split("T")[0];

  let state = {
    mode: "accounting",
    client: activeClient,
    schedule: {
      company: activeClient,
      state: "Madhya Pradesh",
      fromDate,
      toDate,
      totalVouchers: 20,
      minBillsPerDay: 1,
      maxBillsPerDay: 10,
    },
    constraints: { minTotal: 500, maxTotal: 5000 },
    ledgers: { cash: "Cash", cgst: "CGST", sgst: "SGST", roundOff: "Round Off" },
    logic: { taxFree: false, mixSlabs: true },
    slabs: [
      { slab: "5%", ledgerName: "5% Goods Sales A/c", targetBase: 10000 },
      { slab: "12%", ledgerName: "12% Goods Sales A/c", targetBase: 15000 },
      { slab: "18%", ledgerName: "18% Goods Sales A/c", targetBase: 20000 },
    ],
    stockItems: [
      { itemName: "Cooler", unit: "Pcs", avgRate: 12000, gst: "18%" },
      { itemName: "Fan", unit: "Pcs", avgRate: 2500, gst: "12%" },
      { itemName: "Bulb", unit: "Pcs", avgRate: 150, gst: "5%" },
    ],
    generated: [],
  };

  function money(n) {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0);
  }

  function escapeXml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function randomFloat(min, max) { return Math.random() * (max - min) + min; }

  function render() {
    container.innerHTML = "";
    const section = document.createElement("section");
    section.className = "sale-view";
    section.innerHTML = buildHTML();
    container.appendChild(section);
    lucide.createIcons();
    attachListeners();
    updateFeasibility();
  }

  function buildHTML() {
    const { schedule, constraints, ledgers, logic, slabs, stockItems, generated, mode } = state;
    const days = dateDiffDays(schedule.fromDate, schedule.toDate);
    const reqMin = days * schedule.minBillsPerDay;
    const reqMax = days * schedule.maxBillsPerDay;

    return `
      <div class="sale-header-wrap">
        <div class="sale-header">
          <h2><i data-lucide="DollarSign"></i> Smart Sale Generator</h2>
          <div class="sale-client" title="${escapeHtml(state.client)}">${escapeHtml(state.client)}</div>
        </div>
        <div class="mode-toggle">
          <button class="mode-btn${mode === "accounting" ? " active" : ""}" data-mode="accounting"><i data-lucide="FileText"></i> Accounting Only</button>
          <button class="mode-btn${mode === "inventory" ? " active" : ""}" data-mode="inventory"><i data-lucide="Box"></i> Inventory Mode</button>
        </div>
      </div>

      <!-- Schedule Setup -->
      <div class="card">
        <div class="card-header"><div class="card-title"><i data-lucide="Calendar"></i> Schedule Setup</div></div>
        <div class="card-body">
          <div class="form-grid">
            <div class="form-field"><label>Company Name</label><input type="text" id="sCompany" value="${escapeHtml(schedule.company)}" /></div>
            <div class="form-field"><label>State</label><select id="sState">${states.map(s => `<option value="${escapeHtml(s)}"${s === schedule.state ? " selected" : ""}>${escapeHtml(s)}</option>`).join("")}</select></div>
            <div class="form-field"><label>From Date</label><input type="date" id="sFromDate" value="${schedule.fromDate}" /></div>
            <div class="form-field"><label>To Date</label><input type="date" id="sToDate" value="${schedule.toDate}" /></div>
            <div class="form-field"><label>Total Vouchers</label><input type="number" id="sTotalVouchers" min="1" value="${schedule.totalVouchers}" /></div>
            <div class="form-field"><label>Min Bills / Day</label><input type="number" id="sMinBills" min="1" value="${schedule.minBillsPerDay}" /></div>
            <div class="form-field"><label>Max Bills / Day</label><input type="number" id="sMaxBills" min="1" value="${schedule.maxBillsPerDay}" /></div>
          </div>
        </div>
      </div>

      <!-- Voucher Constraints -->
      <div class="card">
        <div class="card-header"><div class="card-title"><i data-lucide="Sliders"></i> Voucher Constraints</div></div>
        <div class="card-body">
          <div class="form-grid">
            <div class="form-field"><label>Min Total (Per Bill) ₹</label><input type="number" id="cMinTotal" step="0.01" value="${constraints.minTotal}" /></div>
            <div class="form-field"><label>Max Total (Per Bill) ₹</label><input type="number" id="cMaxTotal" step="0.01" value="${constraints.maxTotal}" /></div>
          </div>
        </div>
      </div>

      <!-- Master Ledgers -->
      <div class="card">
        <div class="card-header"><div class="card-title"><i data-lucide="Banknote"></i> Master Ledgers</div></div>
        <div class="card-body">
          <div class="form-grid">
            <div class="form-field"><label>Cash Ledger</label><input type="text" id="lCash" value="${escapeHtml(ledgers.cash)}" /></div>
            <div class="form-field"><label>CGST Ledger</label><input type="text" id="lCgst" value="${escapeHtml(ledgers.cgst)}" /></div>
            <div class="form-field"><label>SGST Ledger</label><input type="text" id="lSgst" value="${escapeHtml(ledgers.sgst)}" /></div>
            <div class="form-field"><label>Round Off Ledger</label><input type="text" id="lRoundOff" value="${escapeHtml(ledgers.roundOff)}" /></div>
          </div>
        </div>
      </div>

      <!-- Logic Controls -->
      <div class="card">
        <div class="card-header"><div class="card-title"><i data-lucide="Settings"></i> Logic Controls</div></div>
        <div class="card-body">
          <div class="logic-grid">
            <label class="logic-item"><input type="checkbox" id="logicTaxFree"${logic.taxFree ? " checked" : ""} /> <span>Include Tax-Free in Tax Bills</span></label>
            <label class="logic-item"><input type="checkbox" id="logicMixSlabs"${logic.mixSlabs ? " checked" : ""} /> <span>Mix Tax Slabs Randomly</span></label>
          </div>
        </div>
      </div>

      <!-- Slabs & Targets -->
      <div class="card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="List"></i> Slabs & Targets</div>
          <button class="btn-add-row" id="sBtnAddSlab"><i data-lucide="Plus"></i> Add Slab Row</button>
        </div>
        <div class="card-body">
          <table class="items-table">
            <thead>
              <tr><th>Slab</th><th>Ledger Name</th><th>Target Base (₹)</th><th width="44"></th></tr>
            </thead>
            <tbody id="sSlabsBody">${renderSlabsBody()}</tbody>
          </table>
          ${slabs.length === 0 ? `<div class="empty-items">No slab targets added.</div>` : ""}
          <div style="margin-top:14px;display:flex;justify-content:flex-end;font-weight:700;color:var(--text-primary);">Grand Total (Base): <span id="sGrandBase">${money(sumTargets())}</span></div>
        </div>
      </div>

      <!-- Stock Items Pool (inventory mode only) -->
      ${mode === "inventory" ? `
      <div class="card">
        <div class="card-header"><div class="card-title"><i data-lucide="Package"></i> Stock Items Pool</div></div>
        <div class="card-body">
          <table class="items-table">
            <thead><tr><th>Item Name</th><th>Unit</th><th>Avg Rate (₹)</th><th>GST%</th><th width="44"></th></tr></thead>
            <tbody id="sStockBody">${renderStockBody()}</tbody>
          </table>
          <button class="btn-add-row" id="sBtnAddStock" style="margin-top:10px;"><i data-lucide="Plus"></i> Add Stock Item</button>
        </div>
      </div>
      ` : ""}

      <!-- Feasibility Checker -->
      <div class="card">
        <div class="card-header"><div class="card-title"><i data-lucide="Activity"></i> Live Feasibility Checker</div></div>
        <div class="card-body" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;">
          <div class="feat-item"><div class="feat-label">Req MIN Vouchers</div><div class="feat-value" id="fReqMin">${reqMin}</div></div>
          <div class="feat-item"><div class="feat-label">Req MAX Vouchers</div><div class="feat-value" id="fReqMax">${reqMax}</div></div>
          <div class="feat-item"><div class="feat-label">Est. Final Target</div><div class="feat-value" id="fEstTarget">${money(sumTargets())}</div></div>
          <div class="feat-item"><div class="feat-label">Status</div><div class="feat-value feat-status" id="fStatus">Waiting for Limits...</div></div>
        </div>
      </div>

      <!-- Generate -->
      <div class="form-actions">
        <button class="btn-primary" id="sBtnGenerate"><i data-lucide="Play"></i> Generate Preview</button>
        <button class="btn-secondary" id="sBtnClear"><i data-lucide="RotateCcw"></i> Clear All</button>
      </div>

      <!-- Preview Table -->
      <div class="card vouchers-section">
        <div class="vouchers-header">
          <div class="vouchers-title"><i data-lucide="ClipboardList"></i> Generated Sales Preview</div>
          <div class="vouchers-count">${generated.length} vouchers</div>
        </div>
        <div class="vouchers-table-wrap">
          <table class="vouchers-table">
            <thead>
              <tr><th>Date</th><th>Voucher No.</th><th>Party</th><th>Mode</th><th>Slab / Items</th><th class="num">Taxable</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">Round Off</th><th class="num">Grand Total</th><th width="44"></th></tr>
            </thead>
            <tbody id="sPreviewBody">${renderPreviewBody()}</tbody>
          </table>
          ${generated.length === 0 ? `<div class="empty-vouchers">No vouchers generated yet. Click "Generate Preview".</div>` : ""}
        </div>
        <div class="bulk-actions">
          <button class="btn-xml" id="sBtnDownloadXml"><i data-lucide="Download"></i> Download Tally XML</button>
          <button class="btn-push" id="sBtnPushTally"${!API_BASE_URL ? " disabled" : ""}><i data-lucide="Send"></i> Push Directly to Tally</button>
        </div>
      </div>
    `;
  }

  function renderSlabsBody() {
    return state.slabs.map((s, i) => `
      <tr class="item-row" data-idx="${i}">
        <td><select class="item-input slab-select" data-idx="${i}">${slabs.map(sb => `<option value="${sb}"${s.slab === sb ? " selected" : ""}>${sb}</option>`).join("")}</select></td>
        <td><input class="item-input" data-idx="${i}" value="${escapeHtml(s.ledgerName)}" placeholder="e.g. 5% Goods Sales A/c" /></td>
        <td><input class="item-input num-input" data-idx="${i}" type="number" step="0.01" value="${escapeHtml(s.targetBase)}" /></td>
        <td><button class="btn-delete-row" data-idx="${i}">Delete</button></td>
      </tr>
    `).join("");
  }

  function renderStockBody() {
    return state.stockItems.map((s, i) => `
      <tr class="item-row" data-idx="${i}">
        <td><input class="item-input" data-idx="${i}" value="${escapeHtml(s.itemName)}" placeholder="Item" /></td>
        <td><select class="item-input" data-idx="${i}">${units.map(u => `<option value="${u}"${s.unit === u ? " selected" : ""}>${u}</option>`).join("")}</select></td>
        <td><input class="item-input num-input" data-idx="${i}" type="number" step="0.01" value="${escapeHtml(s.avgRate)}" /></td>
        <td><select class="item-input" data-idx="${i}">${slabs.map(sb => `<option value="${sb}"${s.gst === sb ? " selected" : ""}>${sb}</option>`).join("")}</select></td>
        <td><button class="btn-delete-row" data-idx="${i}">Delete</button></td>
      </tr>
    `).join("");
  }

  function renderPreviewBody() {
    if (state.generated.length === 0) return "";
    return state.generated.map((v, i) => `
      <tr>
        <td>${escapeHtml(v.date)}</td>
        <td>${escapeHtml(v.voucherNo)}</td>
        <td>${escapeHtml(v.party)}</td>
        <td><span class="status-badge status-${v.mode === "accounting" ? "draft" : "queued"}">${v.mode === "accounting" ? "Acct" : "Inv"}</span></td>
        <td>${escapeHtml(v.slabOrItems)}</td>
        <td class="num">${money(v.taxable)}</td>
        <td class="num">${money(v.cgst)}</td>
        <td class="num">${money(v.sgst)}</td>
        <td class="num">${money(v.roundOff)}</td>
        <td class="num">${money(v.grand)}</td>
        <td><button class="btn-delete-row" data-vidx="${i}" style="padding:4px 8px;font-size:0.75rem;">Delete</button></td>
      </tr>
    `).join("");
  }

  function sumTargets() {
    return state.slabs.reduce((sum, s) => sum + parseFloat(s.targetBase || 0), 0);
  }

  function dateDiffDays(d1, d2) {
    const a = new Date(d1);
    const b = new Date(d2);
    return Math.ceil((b - a) / (1000 * 60 * 60 * 24)) || 1;
  }

  function updateFeasibility() {
    const days = dateDiffDays(state.schedule.fromDate, state.schedule.toDate);
    const reqMin = days * state.schedule.minBillsPerDay;
    const reqMax = days * state.schedule.maxBillsPerDay;
    const n = state.schedule.totalVouchers;
    const est = sumTargets();

    const fReqMin = container.querySelector("#fReqMin");
    const fReqMax = container.querySelector("#fReqMax");
    const fEstTarget = container.querySelector("#fEstTarget");
    const fStatus = container.querySelector("#fStatus");

    if (fReqMin) fReqMin.textContent = reqMin;
    if (fReqMax) fReqMax.textContent = reqMax;
    if (fEstTarget) fEstTarget.textContent = money(est);

    let status = "Waiting for Limits...";
    let statusClass = "status-draft";
    if (n >= reqMin && n <= reqMax) status = "Feasible";
    else status = "Infeasible - Adjust Min/Max";
    if (fStatus) {
      fStatus.textContent = status;
      fStatus.className = "feat-value feat-status " + (status === "Feasible" ? "status-synced" : status === "Waiting for Limits..." ? "status-draft" : "status-queued");
    }
  }

  function attachListeners() {
    // Mode toggle
    container.querySelectorAll(".mode-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode;
        render();
      });
    });

    // Schedule
    const bind = (id, key, type = "text") => {
      const el = container.querySelector(`#${id}`);
      if (!el) return;
      el.value = state.schedule[key] || "";
      el.addEventListener("input", (e) => {
        state.schedule[key] = e.target.value;
        updateFeasibility();
      });
      if (type === "number") el.addEventListener("change", updateFeasibility);
    };
    bind("sCompany", "company");
    bind("sState", "state");
    bind("sFromDate", "fromDate");
    bind("sToDate", "toDate");
    bind("sTotalVouchers", "totalVouchers", "number");
    bind("sMinBills", "minBillsPerDay", "number");
    bind("sMaxBills", "maxBillsPerDay", "number");

    // Constraints
    container.querySelector("#cMinTotal").value = state.constraints.minTotal;
    container.querySelector("#cMaxTotal").value = state.constraints.maxTotal;
    container.querySelector("#cMinTotal").addEventListener("input", (e) => { state.constraints.minTotal = e.target.value; });
    container.querySelector("#cMaxTotal").addEventListener("input", (e) => { state.constraints.maxTotal = e.target.value; });

    // Ledgers
    container.querySelector("#lCash").value = state.ledgers.cash;
    container.querySelector("#lCgst").value = state.ledgers.cgst;
    container.querySelector("#lSgst").value = state.ledgers.sgst;
    container.querySelector("#lRoundOff").value = state.ledgers.roundOff;
    container.querySelector("#lCash").addEventListener("input", (e) => { state.ledgers.cash = e.target.value; });
    container.querySelector("#lCgst").addEventListener("input", (e) => { state.ledgers.cgst = e.target.value; });
    container.querySelector("#lSgst").addEventListener("input", (e) => { state.ledgers.sgst = e.target.value; });
    container.querySelector("#lRoundOff").addEventListener("input", (e) => { state.ledgers.roundOff = e.target.value; });

    // Logic
    container.querySelector("#logicTaxFree").checked = state.logic.taxFree;
    container.querySelector("#logicMixSlabs").checked = state.logic.mixSlabs;
    container.querySelector("#logicTaxFree").addEventListener("change", (e) => { state.logic.taxFree = e.target.checked; });
    container.querySelector("#logicMixSlabs").addEventListener("change", (e) => { state.logic.mixSlabs = e.target.checked; });

    // Slabs delegation
    const slabsBody = container.querySelector("#sSlabsBody");
    slabsBody.addEventListener("input", (e) => {
      const t = e.target; const idx = t.dataset.idx; if (idx === undefined) return;
      const s = state.slabs[idx];
      if (t.classList.contains("slab-select")) { s.slab = t.value; const map = { "0%":"0% Goods Sales A/c","5%":"5% Goods Sales A/c","12%":"12% Goods Sales A/c","18%":"18% Goods Sales A/c","28%":"28% Goods Sales A/c" }; if(!s.ledgerName) s.ledgerName = map[t.value] || ""; }
      else if (t.classList.contains("num-input")) { s.targetBase = t.value; }
      else { s.ledgerName = t.value; }
      container.querySelector("#sGrandBase").textContent = money(sumTargets());
    });
    slabsBody.addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-delete-row"); if (!btn) return;
      state.slabs.splice(Number(btn.dataset.idx), 1);
      container.querySelector("#sGrandBase").textContent = money(sumTargets());
      render();
    });
    container.querySelector("#sBtnAddSlab").addEventListener("click", () => {
      const slab = state.logic.mixSlabs ? slabs[randomInt(0, slabs.length - 1)] : "5%";
      const map = { "0%":"0% Goods Sales A/c","5%":"5% Goods Sales A/c","12%":"12% Goods Sales A/c","18%":"18% Goods Sales A/c","28%":"28% Goods Sales A/c" };
      state.slabs.push({ slab, ledgerName: map[slab] || "", targetBase: "" });
      container.querySelector("#sGrandBase").textContent = money(sumTargets());
      render();
    });

    // Stock items (inventory)
    if (state.mode === "inventory") {
      const stockBody = container.querySelector("#sStockBody");
      stockBody.addEventListener("input", (e) => {
        const t = e.target; const idx = t.dataset.idx; if (idx === undefined) return;
        const it = state.stockItems[idx];
        if (t.tagName === "SELECT" && t.closest("td")) {
          const col = t.closest("td").cellIndex;
          if (col === 1) it.unit = t.value;
          else if (col === 3) it.gst = t.value;
        } else {
          if (t.placeholder === "Item") it.itemName = t.value;
          else if (t.placeholder === undefined && t.type === "number") it.avgRate = t.value;
        }
      });
      stockBody.addEventListener("click", (e) => {
        const btn = e.target.closest(".btn-delete-row"); if (!btn) return;
        state.stockItems.splice(Number(btn.dataset.idx), 1);
        render();
      });
      container.querySelector("#sBtnAddStock").addEventListener("click", () => {
        state.stockItems.push({ itemName: "", unit: "Pcs", avgRate: "", gst: "18%" });
        render();
      });
    }

    // Generate
    container.querySelector("#sBtnGenerate").addEventListener("click", () => {
      if (!isFeasible()) {
        showToast("Schedule is infeasible. Adjust Total Vouchers or Min/Max Bills per Day.", "error");
        return;
      }
      if (state.slabs.length === 0) {
        showToast("Add at least one slab target.", "error");
        return;
      }
      state.generated = generateVouchers();
      render();
      showToast(`Generated ${state.generated.length} sales vouchers.`, "success");
    });

    // Clear
    container.querySelector("#sBtnClear").addEventListener("click", () => {
      state.generated = [];
      render();
    });

    // Preview delete
    container.querySelector("#sPreviewBody").addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-delete-row"); if (!btn) return;
      state.generated.splice(Number(btn.dataset.vidx), 1);
      render();
    });

    // Download XML
    container.querySelector("#sBtnDownloadXml").addEventListener("click", () => {
      if (state.generated.length === 0) { showToast("No vouchers to export.", "error"); return; }
      const xml = generateTallyXml();
      const blob = new Blob([xml], { type: "application/xml" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `XPrime_Sale_${new Date().toISOString().slice(0, 10)}.xml`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Tally XML downloaded.", "success");
    });

    // Push to Tally
    container.querySelector("#sBtnPushTally").addEventListener("click", async () => {
      if (!API_BASE_URL) { showToast("Backend API URL not configured in Settings.", "error"); return; }
      if (state.generated.length === 0) { showToast("No vouchers to push.", "error"); return; }
      const btn = container.querySelector("#sBtnPushTally");
      const original = btn.textContent;
      btn.disabled = true; btn.textContent = "Pushing...";
      try {
        const xml = generateTallyXml();
        const res = await fetch(`${API_BASE_URL}/api/xml/queue`, { method: "POST", headers: { "Content-Type": "application/xml" }, body: xml });
        if (!res.ok) throw new Error(`Push failed (${res.status})`);
        showToast("XML pushed to Tally bridge successfully.", "success");
      } catch (err) {
        showToast("Could not reach Tally bridge backend.", "error");
      } finally {
        btn.disabled = false; btn.textContent = original;
      }
    });
  }

  function isFeasible() {
    const days = dateDiffDays(state.schedule.fromDate, state.schedule.toDate);
    const n = state.schedule.totalVouchers;
    return n >= days * state.schedule.minBillsPerDay && n <= days * state.schedule.maxBillsPerDay;
  }

  function generateVouchers() {
    const { schedule, constraints, ledgers, logic, slabs, stockItems, mode } = state;
    const from = new Date(schedule.fromDate);
    const to = new Date(schedule.toDate);
    const days = [];
    for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) days.push(new Date(d));

    const vouchers = [];
    let remaining = schedule.totalVouchers;
    let voucherNo = 1;

    // Distribute vouchers across days within min/max per day
    const dailyCounts = [];
    let left = remaining;
    for (let i = 0; i < days.length; i++) {
      const min = Math.min(schedule.minBillsPerDay, left);
      const max = Math.min(schedule.maxBillsPerDay, left);
      let count = min;
      if (max > min && left > min) count += randomInt(0, max - min);
      dailyCounts.push(count);
      left -= count;
    }
    // If leftover, add to days that can take more
    let di = 0;
    while (left > 0 && di < days.length) {
      if (dailyCounts[di] < schedule.maxBillsPerDay) { dailyCounts[di]++; left--; }
      di = (di + 1) % days.length;
      if (di === 0 && left > 0 && dailyCounts.every(c => c >= schedule.maxBillsPerDay)) break;
    }

    for (let di = 0; di < days.length; di++) {
      const dateStr = days[di].toISOString().split("T")[0];
      for (let b = 0; b < dailyCounts[di]; b++) {
        const slab = logic.mixSlabs ? slabs[randomInt(0, slabs.length - 1)] : slabs[0];
        const gst = parseFloat(slab.slab.replace("%", ""));
        const taxable = randomFloat(constraints.minTotal, constraints.maxTotal);
        const taxLocal = (taxable * gst) / 200;
        const cgst = taxLocal;
        const sgst = taxLocal;
        const igst = 0;
        const grand = taxable + cgst + sgst + igst;
        const roundOff = Math.round(grand) - grand;

        let slabOrItems = `${slab.slab} - ${slab.ledgerName}`;
        if (mode === "inventory" && stockItems.length > 0) {
          const item = stockItems[randomInt(0, stockItems.length - 1)];
          const qty = randomFloat(1, 10);
          slabOrItems = `${item.itemName} x${qty.toFixed(2)} ${item.unit}`;
        }

        vouchers.push({
          id: Date.now() + voucherNo,
          date: dateStr,
          voucherNo: `INV-${String(voucherNo).padStart(4, "0")}`,
          party: ledgers.cash,
          mode,
          slabOrItems,
          taxable: parseFloat(taxable.toFixed(2)),
          cgst: parseFloat(cgst.toFixed(2)),
          sgst: parseFloat(sgst.toFixed(2)),
          roundOff: parseFloat(roundOff.toFixed(2)),
          grand: parseFloat(grand.toFixed(2)),
          items: mode === "inventory" && stockItems.length > 0 ? [{
            itemName: stockItems[randomInt(0, stockItems.length - 1)].itemName,
            qty: randomFloat(1, 10),
            unit: stockItems[randomInt(0, stockItems.length - 1)].unit,
            rate: randomFloat(100, 5000),
            gst: parseFloat(stockItems[randomInt(0, stockItems.length - 1)].gst.replace("%", "")),
          }] : [{ ledgerName: slab.ledgerName, taxableAmount: taxable.toFixed(2), gst }],
        });
        voucherNo++;
      }
    }
    return vouchers;
  }

  function generateTallyXml() {
    const { schedule, ledgers, mode, generated } = state;
    const lines = [];
    lines.push('<?xml version="1.0" encoding="UTF-8"?>');
    lines.push('<ENVELOPE>');
    lines.push('  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>');
    lines.push('  <BODY>');
    lines.push('    <IMPORTDATA>');
    lines.push('      <REQUESTDESC><REPORTNAME>All Masters</REPORTNAME></REQUESTDESC>');
    lines.push('      <REQUESTDATA>');
    lines.push('        <TALLYMESSAGE xmlns:UDF="TallyUDF">');

    generated.forEach((v) => {
      const vchDate = v.date.replace(/-/g, "");
      lines.push(`          <VOUCHER VCHTYPE="Sales" ACTION="Create">`);
      lines.push(`            <DATE>${vchDate}</DATE>`);
      lines.push(`            <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>`);
      lines.push(`            <REFERENCE>${escapeXml(v.voucherNo)}</REFERENCE>`);
      lines.push(`            <PARTYLEDGERNAME>${escapeXml(v.party)}</PARTYLEDGERNAME>`);

      if (mode === "accounting") {
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        lines.push(`              <LEDGERNAME>${escapeXml(v.party)}</LEDGERNAME>`);
        lines.push('              <ISDEEDEDPOSITIVE>Yes</ISDEEDEDPOSITIVE>');
        lines.push(`              <AMOUNT>${v.grand.toFixed(2)}</AMOUNT>`);
        lines.push('            </ALLLEDGERENTRIES.LIST>');
        v.items.forEach((it) => {
          lines.push('            <ALLLEDGERENTRIES.LIST>');
          lines.push(`              <LEDGERNAME>${escapeXml(it.ledgerName || ledgers.cash)}</LEDGERNAME>`);
          lines.push('              <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>');
          lines.push(`              <AMOUNT>${parseFloat(it.taxableAmount || 0).toFixed(2)}</AMOUNT>`);
          lines.push('            </ALLLEDGERENTRIES.LIST>');
        });
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        lines.push(`              <LEDGERNAME>${escapeXml(ledgers.cgst)}</LEDGERNAME>`);
        lines.push('              <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>');
        lines.push(`              <AMOUNT>${v.cgst.toFixed(2)}</AMOUNT>`);
        lines.push('            </ALLLEDGERENTRIES.LIST>');
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        lines.push(`              <LEDGERNAME>${escapeXml(ledgers.sgst)}</LEDGERNAME>`);
        lines.push('              <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>');
        lines.push(`              <AMOUNT>${v.sgst.toFixed(2)}</AMOUNT>`);
        lines.push('            </ALLLEDGERENTRIES.LIST>');
      } else {
        lines.push('            <ALLINVENTORYENTRIES.LIST>');
        v.items.forEach((it) => {
          lines.push(`              <STOCKITEMNAME>${escapeXml(it.itemName || "Stock Item")}</STOCKITEMNAME>`);
          lines.push(`              <UNIT>${escapeXml(it.unit || "Pcs")}</UNIT>`);
          lines.push('              <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>');
          lines.push(`              <QUANTITY>${parseFloat(it.qty || 0).toFixed(2)}</QUANTITY>`);
          lines.push(`              <RATE>${parseFloat(it.rate || 0).toFixed(2)}</RATE>`);
          lines.push(`              <AMOUNT>${(parseFloat(it.qty || 0) * parseFloat(it.rate || 0)).toFixed(2)}</AMOUNT>`);
        });
        lines.push('            </ALLINVENTORYENTRIES.LIST>');
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        lines.push(`              <LEDGERNAME>${escapeXml(v.party)}</LEDGERNAME>`);
        lines.push('              <ISDEEDEDPOSITIVE>Yes</ISDEEDEDPOSITIVE>');
        lines.push(`              <AMOUNT>${v.grand.toFixed(2)}</AMOUNT>`);
        lines.push('            </ALLLEDGERENTRIES.LIST>');
      }
      lines.push('          </VOUCHER>');
    });

    lines.push('        </TALLYMESSAGE>');
    lines.push('      </REQUESTDATA>');
    lines.push('    </IMPORTDATA>');
    lines.push('  </BODY>');
    lines.push('</ENVELOPE>');
    return lines.join("\n");
  }

  function showToast(message, type = "info") {
    let tc = document.querySelector(".toast-container");
    if (!tc) { tc = document.createElement("div"); tc.className = "toast-container"; document.body.appendChild(tc); }
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    const icon = type === "success" ? "CheckCircle" : type === "error" ? "AlertCircle" : "Info";
    toast.innerHTML = `<i data-lucide="${icon}"></i><span>${escapeHtml(message)}</span>`;
    tc.appendChild(toast);
    lucide.createIcons();
    setTimeout(() => { toast.style.opacity = "0"; toast.style.transform = "translateX(100%)"; setTimeout(() => toast.remove(), 300); }, 4000);
  }

  render();
};
