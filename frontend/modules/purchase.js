// XPrime - Dual-mode Purchase module

window.renderPurchaseModule = function (container) {
  const API_BASE_URL = localStorage.getItem("xprime_api_url") || "";
  const activeClient = localStorage.getItem("xprime_client") || "Abhishek Trading Co.";

  const slabs = ["0%", "5%", "12%", "18%", "28%"];
  const units = ["Pcs", "Set", "Kg", "Mtr"];
  const states = [
    "Madhya Pradesh", "Maharashtra", "Delhi", "Karnataka", "Tamil Nadu",
    "Gujarat", "Rajasthan", "Uttar Pradesh", "West Bengal", "Punjab"
  ];
  const today = new Date().toISOString().split("T")[0];

  let state = {
    mode: "accounting",
    client: activeClient,
    items: [],
    vouchers: JSON.parse(localStorage.getItem("xprime_purchase_vouchers") || "[]"),
    form: {
      supplier: "",
      gstin: "",
      invoiceNo: "",
      invoiceDate: today,
      state: "Madhya Pradesh",
      purchaseType: "local",
    },
    file: null,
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

  function saveVouchers() {
    localStorage.setItem("xprime_purchase_vouchers", JSON.stringify(state.vouchers));
  }

  function addVoucher(voucher) {
    state.vouchers.unshift(voucher);
    saveVouchers();
  }

  function deleteVoucher(index) {
    state.vouchers.splice(index, 1);
    saveVouchers();
    render();
  }

  function calcTotals() {
    let taxable = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    state.items.forEach((it) => {
      const amt = parseFloat(it.taxableAmount || 0);
      const gst = parseFloat(it.gst || 0);
      taxable += amt;
      if (state.mode === "accounting") {
        if (state.form.purchaseType === "local") {
          cgst += (amt * gst) / 200;
          sgst += (amt * gst) / 200;
        } else {
          igst += (amt * gst) / 100;
        }
      } else {
        if (state.form.purchaseType === "local") {
          cgst += (amt * gst) / 200;
          sgst += (amt * gst) / 200;
        } else {
          igst += (amt * gst) / 100;
        }
      }
    });

    const totalTax = cgst + sgst + igst;
    const grand = taxable + totalTax;
    const roundOff = Math.round(grand) - grand;

    return { taxable, cgst, sgst, igst, totalTax, grand, roundOff };
  }

  function render() {
    container.innerHTML = "";
    const totals = calcTotals();

    const section = document.createElement("section");
    section.className = "purchase-view";

    section.innerHTML = `
      <div class="purchase-header-wrap">
        <div class="purchase-header">
          <h2><i data-lucide="ShoppingCart"></i> Purchase Entry</h2>
          <div class="purchase-client" title="${escapeHtml(state.client)}">${escapeHtml(state.client)}</div>
        </div>
        <div class="mode-toggle">
          <button class="mode-btn${state.mode === "accounting" ? " active" : ""}" data-mode="accounting"><i data-lucide="FileText"></i> Accounting Only</button>
          <button class="mode-btn${state.mode === "inventory" ? " active" : ""}" data-mode="inventory"><i data-lucide="Box"></i> Inventory Mode</button>
        </div>
      </div>

      <div class="upload-card">
        <div class="upload-zone" id="dropZone">
          <i data-lucide="Upload"></i>
          <p>Drop purchase bill photo or PDF here</p>
          <p class="upload-hint">(or click to browse / use phone camera)</p>
          <input type="file" class="file-input" id="fileInput" accept="image/*,.pdf" capture="environment" />
        </div>
        <img class="preview-img" id="previewImg" src="" alt="Preview" />
        <button class="btn-ocr" id="btnOcr" disabled>
          <i data-lucide="Scan"></i> Extract with AI (OCR)
        </button>
      </div>

      <div class="form-section">
        <div class="form-section-header">
          <i data-lucide="FileText"></i> Invoice Details
        </div>
        <div class="form-grid">
          <div class="form-field">
            <label>Supplier / Party Name</label>
            <input type="text" id="inpSupplier" placeholder="e.g. Abhishek Trading Co." value="${escapeHtml(state.form.supplier)}" />
          </div>
          <div class="form-field">
            <label>Party GSTIN (optional)</label>
            <input type="text" id="inpGstin" placeholder="22ABCDE1234F1Z5" value="${escapeHtml(state.form.gstin)}" />
          </div>
          <div class="form-field">
            <label>Invoice No.</label>
            <input type="text" id="inpInvoiceNo" placeholder="INV-2026-001" value="${escapeHtml(state.form.invoiceNo)}" />
          </div>
          <div class="form-field">
            <label>Invoice Date</label>
            <input type="date" id="inpInvoiceDate" value="${state.form.invoiceDate}" />
          </div>
          <div class="form-field full-width">
            <label>State</label>
            <select id="inpState">${states.map(s => `<option value="${escapeHtml(s)}"${s === state.form.state ? " selected" : ""}>${escapeHtml(s)}</option>`).join("")}</select>
          </div>
          <div class="form-field full-width">
            <label>Purchase Type</label>
            <select id="inpPurchaseType">
              <option value="local"${state.form.purchaseType === "local" ? " selected" : ""}>Local (CGST + SGST)</option>
              <option value="interstate"${state.form.purchaseType === "interstate" ? " selected" : ""}>Interstate (IGST)</option>
            </select>
          </div>
        </div>
      </div>

      <div class="items-section">
        <div class="items-header">
          <div class="items-title"><i data-lucide="List"></i> Line Items</div>
          <button class="btn-add-row" id="btnAddRow">
            <i data-lucide="Plus"></i> ${state.mode === "accounting" ? "Add Slab Row" : "Add Item Row"}
          </button>
        </div>
        <table class="items-table" id="itemsTable">
          <thead>
            <tr>
              ${state.mode === "accounting"
                ? `<th>Slab</th><th>Purchase Ledger</th><th>Taxable Amount</th><th>CGST</th><th>SGST</th><th>IGST</th><th class="num">Total</th><th width="44"></th>`
                : `<th>Stock Item</th><th>HSN</th><th>Qty</th><th>Unit</th><th>Rate</th><th>GST%</th><th class="num">Taxable</th><th class="num">Tax</th><th class="num">Total</th><th width="44"></th>`
              }
            </tr>
          </thead>
          <tbody id="itemsBody">
            ${renderItemsBody()}
          </tbody>
        </table>
        ${state.items.length === 0 ? `<div class="empty-items">No line items added yet. Click "${state.mode === "accounting" ? "Add Slab Row" : "Add Item Row"}" to begin.</div>` : ""}
      </div>

      <div class="totals-card">
        <div class="total-item"><div class="total-label">Taxable Total</div><div class="total-value" id="totTaxable">${money(totals.taxable)}</div></div>
        <div class="total-item"><div class="total-label">CGST</div><div class="total-value" id="totCgst">${money(totals.cgst)}</div></div>
        <div class="total-item"><div class="total-label">SGST</div><div class="total-value" id="totSgst">${money(totals.sgst)}</div></div>
        <div class="total-item"><div class="total-label">IGST</div><div class="total-value" id="totIgst">${money(totals.igst)}</div></div>
        <div class="total-item"><div class="total-label">Round Off</div><div class="total-value" id="totRound">${money(totals.roundOff)}</div></div>
        <div class="total-item"><div class="total-label">Grand Total</div><div class="total-value" style="color:var(--accent-indigo)">${money(totals.grand)}</div></div>
      </div>

      <div class="form-actions">
        <button class="btn-primary" id="btnQueue">
          <i data-lucide="PlusSquare"></i> Add to Queue / Preview
        </button>
        <button class="btn-secondary" id="btnClear">
          <i data-lucide="RotateCcw"></i> Clear Form
        </button>
        <button class="btn-danger" id="btnDeleteFile" style="display:none;">
          <i data-lucide="X"></i> Remove File
        </button>
      </div>

      <div class="vouchers-section">
        <div class="vouchers-header">
          <div class="vouchers-title"><i data-lucide="ClipboardList"></i> Queued Purchase Vouchers</div>
          <div class="vouchers-count">${state.vouchers.length} saved</div>
        </div>
        <div class="vouchers-table-wrap">
          <table class="vouchers-table">
            <thead>
              <tr>
                <th>Date</th><th>Invoice No.</th><th>Supplier</th><th>Mode</th><th class="num">Taxable</th><th class="num">Tax</th><th class="num">Round Off</th><th class="num">Grand Total</th><th>Status</th><th width="44"></th>
              </tr>
            </thead>
            <tbody id="vouchersBody">
              ${renderVouchersBody()}
            </tbody>
          </table>
          ${state.vouchers.length === 0 ? `<div class="empty-vouchers">No queued vouchers yet. Add one from the form above.</div>` : ""}
        </div>
        <div class="bulk-actions">
          <button class="btn-xml" id="btnDownloadXml">
            <i data-lucide="Download"></i> Download Tally XML
          </button>
          <button class="btn-push" id="btnPushTally"${!API_BASE_URL ? " disabled" : ""}>
            <i data-lucide="Send"></i> Push Directly to Tally
          </button>
        </div>
      </div>
    `;

    container.appendChild(section);
    lucide.createIcons();
    attachListeners();
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function renderItemsBody() {
    if (state.items.length === 0) return "";
    return state.items.map((it, i) => {
      const gstNum = parseFloat(it.gst || 0);
      const taxable = parseFloat(it.taxableAmount || 0);
      const tax = state.form.purchaseType === "local" ? (taxable * gstNum) / 100 : (taxable * gstNum) / 100;
      const total = taxable + tax;
      if (state.mode === "accounting") {
        const cgst = state.form.purchaseType === "local" ? (taxable * gstNum) / 200 : 0;
        const igst = state.form.purchaseType === "interstate" ? (taxable * gstNum) / 100 : 0;
        return `
          <tr class="item-row" data-idx="${i}">
            <td><select class="item-input slab-select" data-idx="${i}">${slabs.map(s => `<option value="${s}"${it.slab === s ? " selected" : ""}>${s}</option>`).join("")}</select></td>
            <td><input class="item-input ledger-input" data-idx="${i}" value="${escapeHtml(it.ledgerName || "")}" placeholder="e.g. 5% Goods Purchase A/c" /></td>
            <td><input class="item-input taxable-input num-input" data-idx="${i}" type="number" step="0.01" value="${escapeHtml(it.taxableAmount || "")}" /></td>
            <td class="num" data-cgst="${i}">${money(cgst)}</td>
            <td class="num" data-sgst="${i}">${money(cgst)}</td>
            <td class="num" data-igst="${i}">${money(igst)}</td>
            <td class="num" data-total="${i}">${money(total)}</td>
            <td><div class="item-actions"><button class="btn-delete-row" data-idx="${i}">Delete</button></div></td>
          </tr>
        `;
      } else {
        return `
          <tr class="item-row" data-idx="${i}">
            <td><input class="item-input item-input-name" data-idx="${i}" value="${escapeHtml(it.itemName || "")}" placeholder="Stock Item" /></td>
            <td><input class="item-input hsn-input" data-idx="${i}" value="${escapeHtml(it.hsn || "")}" placeholder="HSN" /></td>
            <td><input class="item-input qty-input num-input" data-idx="${i}" type="number" step="0.01" value="${escapeHtml(it.qty || "")}" /></td>
            <td><select class="item-input unit-select" data-idx="${i}">${units.map(u => `<option value="${u}"${it.unit === u ? " selected" : ""}>${u}</option>`).join("")}</select></td>
            <td><input class="item-input rate-input num-input" data-idx="${i}" type="number" step="0.01" value="${escapeHtml(it.rate || "")}" /></td>
            <td><input class="item-input gst-input num-input" data-idx="${i}" type="number" step="0.01" value="${escapeHtml(it.gst || "")}" /></td>
            <td class="num" data-taxable="${i}">${money(taxable)}</td>
            <td class="num" data-tax="${i}">${money(tax)}</td>
            <td class="num" data-total="${i}">${money(total)}</td>
            <td><div class="item-actions"><button class="btn-delete-row" data-idx="${i}">Delete</button></div></td>
          </tr>
        `;
      }
    }).join("");
  }

  function renderVouchersBody() {
    if (state.vouchers.length === 0) return "";
    return state.vouchers.map((v, i) => `
      <tr>
        <td>${escapeHtml(v.date)}</td>
        <td>${escapeHtml(v.invoiceNo)}</td>
        <td>${escapeHtml(v.supplier)}</td>
        <td><span class="status-badge status-${v.mode === "accounting" ? "draft" : "queued"}">${v.mode === "accounting" ? "Acct" : "Inv"}</span></td>
        <td class="num">${money(v.taxable)}</td>
        <td class="num">${money(v.totalTax)}</td>
        <td class="num">${money(v.roundOff)}</td>
        <td class="num">${money(v.grand)}</td>
        <td><span class="status-badge status-${v.status}">${escapeHtml(v.status)}</span></td>
        <td><button class="btn-delete-row" data-vidx="${i}" style="padding:4px 8px;font-size:0.75rem;">Delete</button></td>
      </tr>
    `).join("");
  }

  function attachListeners() {
    // Mode toggle
    container.querySelectorAll(".mode-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode;
        state.items = [];
        render();
      });
    });

    // Form inputs
    const bind = (id, key, type = "text") => {
      const el = container.querySelector(`#${id}`);
      if (!el) return;
      el.value = state.form[key] || "";
      el.addEventListener(type === "file" ? "change" : "input", (e) => {
        state.form[key] = e.target.value;
        updateTotalsDisplay();
      });
    };
    bind("inpSupplier", "supplier");
    bind("inpGstin", "gstin");
    bind("inpInvoiceNo", "invoiceNo");
    bind("inpInvoiceDate", "invoiceDate");
    bind("inpState", "state");
    bind("inpPurchaseType", "purchaseType");

    container.querySelector("#inpPurchaseType").addEventListener("change", (e) => {
      state.form.purchaseType = e.target.value;
      render();
    });

    // File upload
    const dropZone = container.querySelector("#dropZone");
    const fileInput = container.querySelector("#fileInput");
    const previewImg = container.querySelector("#previewImg");
    const btnOcr = container.querySelector("#btnOcr");
    const btnDeleteFile = container.querySelector("#btnDeleteFile");

    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("drag-over"); });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("drag-over");
      const files = e.dataTransfer.files;
      if (files.length) handleFile(files[0]);
    });
    fileInput.addEventListener("change", (e) => {
      if (e.target.files.length) handleFile(e.target.files[0]);
    });

    function handleFile(file) {
      if (!file.type.match(/image\.*/) && file.type !== "application/pdf") {
        showToast("Please select an image or PDF file.", "error");
        return;
      }
      state.file = file;
      if (file.type.startsWith("image/")) {
        const url = URL.createObjectURL(file);
        previewImg.src = url;
        previewImg.style.display = "block";
      } else {
        previewImg.style.display = "none";
      }
      btnOcr.disabled = false;
      btnDeleteFile.style.display = "inline-flex";
    }

    btnDeleteFile.addEventListener("click", () => {
      state.file = null;
      previewImg.style.display = "none";
      previewImg.src = "";
      fileInput.value = "";
      btnOcr.disabled = true;
      btnDeleteFile.style.display = "none";
    });

    // OCR
    btnOcr.addEventListener("click", async () => {
      if (!state.file) return;
      if (!API_BASE_URL) {
        showToast("Backend API URL not configured. Open Settings and set it first.", "info");
        return;
      }
      btnOcr.disabled = true;
      btnOcr.textContent = "Extracting...";
      try {
        const formData = new FormData();
        formData.append("file", state.file);
        const res = await fetch(`${API_BASE_URL}/api/purchase/ocr`, { method: "POST", body: formData });
        if (!res.ok) throw new Error(`OCR failed (${res.status})`);
        const data = await res.json();
        showToast("OCR extraction complete. Review and edit fields manually.", "success");
      } catch (err) {
        showToast("Backend OCR endpoint not reachable. Keep editing manually.", "error");
      } finally {
        btnOcr.disabled = false;
        btnOcr.textContent = "Extract with AI (OCR)";
      }
    });

    // Add row
    container.querySelector("#btnAddRow").addEventListener("click", () => {
      if (state.mode === "accounting") {
        state.items.push({ slab: "5%", ledgerName: "", taxableAmount: "", gst: parseFloat(state.form.purchaseType === "local" ? "5" : "5") });
      } else {
        state.items.push({ itemName: "", hsn: "", qty: "", unit: "Pcs", rate: "", gst: "" });
      }
      render();
    });

    // Item inputs delegation
    container.querySelector("#itemsBody").addEventListener("input", (e) => {
      const target = e.target;
      const idx = target.dataset.idx;
      if (idx === undefined) return;
      const it = state.items[idx];
      if (!it) return;
      if (state.mode === "accounting") {
        if (target.classList.contains("slab-select")) {
          it.slab = target.value;
          const ledgerMap = { "0%": "0% Goods Purchase A/c", "5%": "5% Goods Purchase A/c", "12%": "12% Goods Purchase A/c", "18%": "18% Goods Purchase A/c", "28%": "28% Goods Purchase A/c" };
          if (!it.ledgerName) it.ledgerName = ledgerMap[target.value] || "";
        } else if (target.classList.contains("ledger-input")) {
          it.ledgerName = target.value;
        } else if (target.classList.contains("taxable-input")) {
          it.taxableAmount = target.value;
        }
      } else {
        if (target.classList.contains("item-input-name")) it.itemName = target.value;
        else if (target.classList.contains("hsn-input")) it.hsn = target.value;
        else if (target.classList.contains("qty-input")) it.qty = target.value;
        else if (target.classList.contains("unit-select")) it.unit = target.value;
        else if (target.classList.contains("rate-input")) it.rate = target.value;
        else if (target.classList.contains("gst-input")) it.gst = target.value;
      }
      updateTotalsDisplay();
    });

    container.querySelector("#itemsBody").addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-delete-row");
      if (!btn) return;
      const idx = btn.dataset.idx;
      if (idx !== undefined) {
        state.items.splice(Number(idx), 1);
        render();
      }
    });

    // Queue / Clear
    container.querySelector("#btnQueue").addEventListener("click", () => {
      const supplier = container.querySelector("#inpSupplier").value.trim();
      const invoiceNo = container.querySelector("#inpInvoiceNo").value.trim();
      if (!supplier || !invoiceNo) {
        showToast("Supplier and Invoice No. are required.", "error");
        return;
      }
      if (state.items.length === 0) {
        showToast("Add at least one line item.", "error");
        return;
      }
      const totals = calcTotals();
      const voucher = {
        id: Date.now().toString(),
        date: container.querySelector("#inpInvoiceDate").value,
        invoiceNo,
        supplier,
        gstin: container.querySelector("#inpGstin").value.trim(),
        state: container.querySelector("#inpState").value,
        purchaseType: state.form.purchaseType,
        mode: state.mode,
        items: JSON.parse(JSON.stringify(state.items)),
        taxable: totals.taxable,
        totalTax: totals.totalTax,
        roundOff: totals.roundOff,
        grand: totals.grand,
        status: "Draft",
        createdAt: new Date().toISOString(),
      };
      addVoucher(voucher);
      state.items = [];
      state.form.supplier = "";
      state.form.invoiceNo = "";
      render();
      showToast("Purchase voucher added to queue.", "success");
    });

    container.querySelector("#btnClear").addEventListener("click", () => {
      state.items = [];
      state.form.supplier = "";
      state.form.gstin = "";
      state.form.invoiceNo = "";
      state.form.invoiceDate = today;
      render();
    });

    // Voucher delete delegation
    container.querySelector("#vouchersBody").addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-delete-row");
      if (!btn) return;
      const vidx = btn.dataset.vidx;
      if (vidx !== undefined) deleteVoucher(Number(vidx));
    });

    // Download XML
    container.querySelector("#btnDownloadXml").addEventListener("click", () => {
      if (state.vouchers.length === 0) {
        showToast("No vouchers to export.", "error");
        return;
      }
      const xml = generateTallyXml();
      const blob = new Blob([xml], { type: "application/xml" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `XPrime_Purchase_${new Date().toISOString().slice(0, 10)}.xml`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Tally XML downloaded.", "success");
    });

    // Push to Tally
    container.querySelector("#btnPushTally").addEventListener("click", async () => {
      if (!API_BASE_URL) {
        showToast("Backend API URL not configured in Settings.", "error");
        return;
      }
      if (state.vouchers.length === 0) {
        showToast("No vouchers to push.", "error");
        return;
      }
      const btn = container.querySelector("#btnPushTally");
      const original = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Pushing...";
      try {
        const xml = generateTallyXml();
        const res = await fetch(`${API_BASE_URL}/api/xml/queue`, {
          method: "POST",
          headers: { "Content-Type": "application/xml" },
          body: xml,
        });
        if (!res.ok) throw new Error(`Push failed (${res.status})`);
        state.vouchers.forEach(v => { v.status = "Synced"; });
        saveVouchers();
        render();
        showToast("XML pushed to Tally bridge successfully.", "success");
      } catch (err) {
        showToast("Could not reach Tally bridge backend.", "error");
      } finally {
        btn.disabled = false;
        btn.textContent = original;
      }
    });
  }

  function updateTotalsDisplay() {
    const totals = calcTotals();
    const els = {
      totTaxable: totals.taxable,
      totCgst: totals.cgst,
      totSgst: totals.sgst,
      totIgst: totals.igst,
      totRound: totals.roundOff,
    };
    Object.entries(els).forEach(([id, val]) => {
      const el = container.querySelector(`#${id}`);
      if (el) el.textContent = money(val);
    });
    const grandEl = container.querySelector(".totals-card .total-value:last-child");
    if (grandEl) grandEl.textContent = money(totals.grand);
  }

  function generateTallyXml() {
    const lines = [];
    lines.push('<?xml version="1.0" encoding="UTF-8"?>');
    lines.push('<ENVELOPE>');
    lines.push('  <HEADER>');
    lines.push('    <TALLYREQUEST>Import Data</TALLYREQUEST>');
    lines.push('  </HEADER>');
    lines.push('  <BODY>');
    lines.push('    <IMPORTDATA>');
    lines.push('      <REQUESTDESC>');
    lines.push('        <REPORTNAME>All Masters</REPORTNAME>');
    lines.push(`        <STATICVARIABLES><SVCURRENTCOMPANY>${escapeXml(state.client)}</SVCURRENTCOMPANY></STATICVARIABLES>`);
    lines.push('      </REQUESTDESC>');
    lines.push('      <REQUESTDATA>');
    lines.push('        <TALLYMESSAGE xmlns:UDF="TallyUDF">');

    state.vouchers.forEach((v) => {
      const vchDate = v.date.replace(/-/g, "");
      const partyLedger = escapeXml(v.supplier);
      const voucherType = "Purchase";
      const refNo = escapeXml(v.invoiceNo);

      lines.push(`          <VOUCHER VCHTYPE="${voucherType}" ACTION="Create">`);
      lines.push(`            <DATE>${vchDate}</DATE>`);
      lines.push(`            <VOUCHERTYPENAME>${escapeXml(voucherType)}</VOUCHERTYPENAME>`);
      lines.push(`            <REFERENCE>${refNo}</REFERENCE>`);
      lines.push(`            <PARTYLEDGERNAME>${partyLedger}</PARTYLEDGERNAME>`);
      if (v.gstin) lines.push(`            <PARTYGSTIN>${escapeXml(v.gstin)}</PARTYGSTIN>`);

      if (v.mode === "accounting") {
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        v.items.forEach((it) => {
          const gst = parseFloat(it.gst || 0);
          const taxable = parseFloat(it.taxableAmount || 0);
          const cgst = v.purchaseType === "local" ? (taxable * gst) / 200 : 0;
          const sgst = v.purchaseType === "local" ? (taxable * gst) / 200 : 0;
          const igst = v.purchaseType === "interstate" ? (taxable * gst) / 100 : 0;
          const ledgerName = escapeXml(it.ledgerName || "Purchase A/c");
          lines.push(`              <LEDGERNAME>${ledgerName}</LEDGERNAME>`);
          lines.push(`              <ISDEEMEDPOSITIVE>No</ISDEEDEDPOSITIVE>`);
          lines.push(`              <AMOUNT>${taxable.toFixed(2)}</AMOUNT>`);
          lines.push('            </ALLLEDGERENTRIES.LIST>');
        });
        if (v.purchaseType === "local") {
          lines.push('            <ALLLEDGERENTRIES.LIST><LEDGERNAME>CGST Output</LEDGERNAME><ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE><AMOUNT>' + totalsCgst(v).toFixed(2) + '</AMOUNT></ALLLEDGERENTRIES.LIST>');
          lines.push('            <ALLLEDGERENTRIES.LIST><LEDGERNAME>SGST Output</LEDGERNAME><ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE><AMOUNT>' + totalsSgst(v).toFixed(2) + '</AMOUNT></ALLLEDGERENTRIES.LIST>');
        } else {
          lines.push('            <ALLLEDGERENTRIES.LIST><LEDGERNAME>IGST Output</LEDGERNAME><ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE><AMOUNT>' + totalsIgst(v).toFixed(2) + '</AMOUNT></ALLLEDGERENTRIES.LIST>');
        }
      } else {
        lines.push('            <ALLINVENTORYENTRIES.LIST>');
        v.items.forEach((it) => {
          const qty = parseFloat(it.qty || 0);
          const rate = parseFloat(it.rate || 0);
          const amount = qty * rate;
          lines.push(`              <STOCKITEMNAME>${escapeXml(it.itemName || "Stock Item")}</STOCKITEMNAME>`);
          if (it.hsn) lines.push(`              <HSNCODE>${escapeXml(it.hsn)}</HSNCODE>`);
          lines.push(`              <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>`);
          lines.push(`              <QUANTITY>${qty.toFixed(2)}</QUANTITY>`);
          lines.push(`              <RATE>${rate.toFixed(2)}</RATE>`);
          lines.push(`              <AMOUNT>${amount.toFixed(2)}</AMOUNT>`);
          lines.push(`              <UNIT>${escapeXml(it.unit || "Pcs")}</UNIT>`);
        });
        lines.push('            </ALLINVENTORYENTRIES.LIST>');
      }

      lines.push('          </VOUCHER>');
    });

    lines.push('        </TALLYMESSAGE>');
    lines.push('      </REQUESTDATA>');
    lines.push('    </IMPORTDATA>');
    lines.push('  </BODY>');
    lines.push('</ENVELOPE>');

    return lines.join("\n");

    function totalsCgst(v) { return v.items.reduce((s, it) => s + (parseFloat(it.taxableAmount || 0) * parseFloat(it.gst || 0)) / 200, 0); }
    function totalsSgst(v) { return v.items.reduce((s, it) => s + (parseFloat(it.taxableAmount || 0) * parseFloat(it.gst || 0)) / 200, 0); }
    function totalsIgst(v) { return v.items.reduce((s, it) => s + (parseFloat(it.taxableAmount || 0) * parseFloat(it.gst || 0)) / 100, 0); }
  }

  function showToast(message, type = "info") {
    let containerEl = document.querySelector(".toast-container");
    if (!containerEl) {
      containerEl = document.createElement("div");
      containerEl.className = "toast-container";
      document.body.appendChild(containerEl);
    }
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    const icon = type === "success" ? "CheckCircle" : type === "error" ? "AlertCircle" : "Info";
    toast.innerHTML = `<i data-lucide="${icon}"></i><span>${escapeHtml(message)}</span>`;
    containerEl.appendChild(toast);
    lucide.createIcons();
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(100%)";
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  render();
};
