// XPrime - Bank Statement module

window.renderBankModule = function (container) {
  const API_BASE_URL = localStorage.getItem("xprime_api_url") || "";
  const activeClient = localStorage.getItem("xprime_client") || "Abhishek Trading Co.";

  const bankKey = `xprime_bank_ledger_${activeClient}`;
  let bankLedger = localStorage.getItem(bankKey) || "HDFC Bank A/c";

  let state = {
    bankLedger,
    file: null,
    rows: [], // { date, narration, withdrawal, deposit, voucherType, targetLedger, selected }
    generatedXml: "",
  };

  const sampleRows = [
    { date: new Date().toISOString().split("T")[0], narration: "NEFT-INV-2026-001 Abhishek Trading Co.", withdrawal: 0, deposit: 45000, voucherType: "Receipt", targetLedger: "Sundry Debtors" },
    { date: new Date().toISOString().split("T")[0], narration: "UPI P2M-COOLER MFG CO", withdrawal: 12000, deposit: 0, voucherType: "Payment", targetLedger: "Cooler Mfg Co" },
    { date: new Date().toISOString().split("T")[0], narration: "ATM CASH WITHDRAWAL", withdrawal: 5000, deposit: 0, voucherType: "Payment", targetLedger: "Cash" },
    { date: new Date().toISOString().split("T")[0], narration: "BANK CHARGES GST", withdrawal: 250, deposit: 0, voucherType: "Payment", targetLedger: "Bank Charges" },
    { date: new Date().toISOString().split("T")[0], narration: "UPI-INV-2026-002 Suhagan Saree Center", withdrawal: 0, deposit: 32000, voucherType: "Receipt", targetLedger: "Sundry Debtors" },
  ];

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

  function suggestLedger(narration) {
    const n = (narration || "").toUpperCase();
    if (n.includes("UPI") || n.includes("PAY")) return "Sundry Creditors";
    if (n.includes("CASH") || n.includes("ATM")) return "Cash";
    if (n.includes("CHARGE") || n.includes("FEE")) return "Bank Charges";
    if (n.includes("SALARY") || n.includes("WAGES")) return "Salaries";
    if (n.includes("RENT")) return "Rent";
    if (n.includes("NEFT") || n.includes("INV") || n.includes("RECEIPT")) return "Sundry Debtors";
    return state.bankLedger;
  }

  function updateSummary() {
    const rows = state.rows;
    const selected = rows.filter(r => r.selected);
    const totalDr = selected.reduce((s, r) => s + parseFloat(r.withdrawal || 0), 0);
    const totalCr = selected.reduce((s, r) => s + parseFloat(r.deposit || 0), 0);
    const selEl = container.querySelector("#bankSelectedCount");
    const drEl = container.querySelector("#bankTotalDr");
    const crEl = container.querySelector("#bankTotalCr");
    if (selEl) selEl.textContent = selected.length;
    if (drEl) drEl.textContent = money(totalDr);
    if (crEl) crEl.textContent = money(totalCr);
  }

  function render() {
    container.innerHTML = "";
    const section = document.createElement("section");
    section.className = "bank-view";
    section.innerHTML = buildHTML();
    container.appendChild(section);
    lucide.createIcons();
    attachListeners();
    updateSummary();
  }

  function buildHTML() {
    return `
      <div class="bank-header-wrap">
        <div class="bank-header">
          <h2><i data-lucide="Banknote"></i> Bank Statement Import</h2>
          <div class="bank-client" title="${escapeHtml(activeClient)}">${escapeHtml(activeClient)}</div>
        </div>
        <div class="bank-ledger-wrap">
          <label class="bank-ledger-label">Bank Ledger</label>
          <input type="text" id="bankLedgerInput" value="${escapeHtml(state.bankLedger)}" placeholder="HDFC Bank A/c" />
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title"><i data-lucide="Upload"></i> Upload Statement</div></div>
        <div class="card-body">
          <div class="upload-card">
            <div class="upload-zone" id="bankDropZone">
              <i data-lucide="FileText"></i>
              <p>Drop bank statement (.csv, .xlsx, .xls, .pdf) here</p>
              <p class="upload-hint">(or click to browse)</p>
              <input type="file" class="file-input" id="bankFileInput" accept=".csv,.xlsx,.xls,.pdf" />
            </div>
            <img class="preview-img" id="bankPreviewImg" src="" alt="Preview" style="display:none;" />
            <div class="upload-actions" style="display:flex;gap:10px;justify-content:center;margin-top:10px;">
              <button class="btn-ocr" id="bankBtnParse">
                <i data-lucide="Scan"></i> Parse & Import
              </button>
              <button class="btn-secondary" id="bankBtnSample">
                <i data-lucide="Database"></i> Load Sample Statement
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="card bank-table-card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="ListChecks"></i> Transactions</div>
          <div class="bank-summary">
            <span id="bankSelectedCount">0</span> selected •
            <span id="bankTotalDr">₹0.00</span> Dr •
            <span id="bankTotalCr">₹0.00</span> Cr
          </div>
        </div>
        <div class="card-body">
          <div class="table-wrap" id="bankTableWrap">
            ${renderTableBody()}
          </div>
        </div>
      </div>

      <div class="form-actions" style="margin-top:0;">
        <button class="btn-xml" id="bankBtnDownloadXml">
          <i data-lucide="Download"></i> Download Tally XML
        </button>
        <button class="btn-push" id="bankBtnPushTally"${!API_BASE_URL ? " disabled" : ""}>
          <i data-lucide="Send"></i> Push Directly to Tally
        </button>
      </div>
    `;
  }

  function renderTableBody() {
    if (state.rows.length === 0) {
      return `<div class="empty-items">No transactions. Click "Load Sample Statement" or upload a file.</div>`;
    }
    return `
      <table class="items-table">
        <thead>
          <tr>
            <th width="36"><input type="checkbox" id="bankSelectAll" /></th>
            <th>Date</th>
            <th>Narration</th>
            <th class="num">Withdrawal (Dr)</th>
            <th class="num">Deposit (Cr)</th>
            <th>Voucher Type</th>
            <th>Target Ledger</th>
            <th width="44"></th>
          </tr>
        </thead>
        <tbody id="bankRowsBody">
          ${state.rows.map((r, i) => `
            <tr class="item-row" data-idx="${i}">
              <td><input type="checkbox" class="bankRowCheckbox" data-idx="${i}"${r.selected ? " checked" : ""} /></td>
              <td><input class="item-input" data-idx="${i}" data-field="date" type="date" value="${escapeHtml(r.date)}" /></td>
              <td><input class="item-input" data-idx="${i}" data-field="narration" value="${escapeHtml(r.narration)}" /></td>
              <td class="num"><input class="item-input num-input" data-idx="${i}" data-field="withdrawal" type="number" step="0.01" value="${escapeHtml(r.withdrawal)}" /></td>
              <td class="num"><input class="item-input num-input" data-idx="${i}" data-field="deposit" type="number" step="0.01" value="${escapeHtml(r.deposit)}" /></td>
              <td><select class="item-input" data-idx="${i}" data-field="voucherType">
                <option value="Payment"${r.voucherType === "Payment" ? " selected" : ""}>Payment</option>
                <option value="Receipt"${r.voucherType === "Receipt" ? " selected" : ""}>Receipt</option>
                <option value="Contra"${r.voucherType === "Contra" ? " selected" : ""}>Contra</option>
              </select></td>
              <td><input class="item-input" data-idx="${i}" data-field="targetLedger" value="${escapeHtml(r.targetLedger)}" /></td>
              <td><button class="btn-delete-row" data-idx="${i}">Delete</button></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  }

  function attachListeners() {
    // Bank ledger
    const ledgerInput = container.querySelector("#bankLedgerInput");
    ledgerInput.value = state.bankLedger;
    ledgerInput.addEventListener("input", (e) => {
      state.bankLedger = e.target.value;
      localStorage.setItem(bankKey, state.bankLedger);
    });

    // File upload zone
    const dropZone = container.querySelector("#bankDropZone");
    const fileInput = container.querySelector("#bankFileInput");
    const previewImg = container.querySelector("#bankPreviewImg");
    const btnParse = container.querySelector("#bankBtnParse");

    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("drag-over"); });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault(); dropZone.classList.remove("drag-over");
      if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener("change", (e) => {
      if (e.target.files.length) handleFile(e.target.files[0]);
    });

    function handleFile(file) {
      state.file = file;
      const name = file.name.toLowerCase();
      if (name.endsWith(".csv")) {
        previewImg.style.display = "none";
        btnParse.disabled = false;
        parseCsvFile(file);
      } else if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
        previewImg.style.display = "none";
        btnParse.disabled = false;
        if (API_BASE_URL) {
          showToast("Excel file ready. Click Parse & Import to send to backend.", "info");
        } else {
          showToast("Excel parsing requires backend API URL in Settings.", "error");
          btnParse.disabled = true;
        }
      } else if (name.endsWith(".pdf")) {
        previewImg.style.display = "none";
        btnParse.disabled = false;
        if (API_BASE_URL) {
          showToast("PDF ready. Click Parse & Import to send to backend.", "info");
        } else {
          showToast("PDF parsing requires backend API URL in Settings.", "error");
          btnParse.disabled = true;
        }
      }
    }

    // Sample statement
    container.querySelector("#bankBtnSample").addEventListener("click", () => {
      state.rows = sampleRows.map(r => ({ ...r, selected: false }));
      render();
      showToast("Loaded 5 sample bank transactions.", "success");
    });

    // Parse
    btnParse.addEventListener("click", async () => {
      if (!state.file) return;
      const name = state.file.name.toLowerCase();
      if (name.endsWith(".csv")) {
        // already parsed
        return;
      }
      if (!API_BASE_URL) {
        showToast("Backend API URL not configured in Settings.", "error");
        return;
      }
      btnParse.disabled = true;
      btnParse.textContent = "Parsing...";
      try {
        const formData = new FormData();
        formData.append("file", state.file);
        const res = await fetch(`${API_BASE_URL}/api/bank/parse`, { method: "POST", body: formData });
        if (!res.ok) throw new Error(`Parse failed (${res.status})`);
        const data = await res.json();
        state.rows = (data.rows || []).map(r => ({ ...r, selected: false }));
        render();
        showToast(`Parsed ${state.rows.length} transactions.`, "success");
      } catch (err) {
        showToast("Backend bank parse endpoint not reachable.", "error");
      } finally {
        btnParse.disabled = false;
        btnParse.textContent = "Parse & Import";
      }
    });

    // Select all
    container.querySelector("#bankSelectAll").addEventListener("change", (e) => {
      const checked = e.target.checked;
      state.rows.forEach(r => { r.selected = checked; });
      render();
    });

    // Row delegation
    const body = container.querySelector("#bankRowsBody");
    body.addEventListener("change", (e) => {
      const t = e.target; const idx = t.dataset.idx; if (idx === undefined) return;
      const row = state.rows[idx];
      if (t.classList.contains("bankRowCheckbox")) { row.selected = t.checked; updateSummary(); return; }
      if (t.dataset.field === "voucherType") { row.voucherType = t.value; return; }
      if (t.dataset.field) { row[t.dataset.field] = t.value; if (t.dataset.field === "narration") row.targetLedger = suggestLedger(t.value); updateSummary(); return; }
    });
    body.addEventListener("input", (e) => {
      const t = e.target; const idx = t.dataset.idx; if (idx === undefined) return;
      const row = state.rows[idx];
      if (t.dataset.field) { row[t.dataset.field] = t.value; if (t.dataset.field === "narration") row.targetLedger = suggestLedger(t.value); updateSummary(); }
    });
    body.addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-delete-row"); if (!btn) return;
      state.rows.splice(Number(btn.dataset.idx), 1);
      render();
    });

    // Download XML
    container.querySelector("#bankBtnDownloadXml").addEventListener("click", () => {
      const selected = state.rows.filter(r => r.selected);
      if (selected.length === 0) { showToast("Select at least one transaction.", "error"); return; }
      const xml = generateBankXml(selected);
      const blob = new Blob([xml], { type: "application/xml" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `XPrime_Bank_${new Date().toISOString().slice(0, 10)}.xml`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Tally XML downloaded.", "success");
    });

    // Push to Tally
    container.querySelector("#bankBtnPushTally").addEventListener("click", async () => {
      if (!API_BASE_URL) { showToast("Backend API URL not configured in Settings.", "error"); return; }
      const selected = state.rows.filter(r => r.selected);
      if (selected.length === 0) { showToast("Select at least one transaction.", "error"); return; }
      const btn = container.querySelector("#bankBtnPushTally");
      const original = btn.textContent;
      btn.disabled = true; btn.textContent = "Pushing...";
      try {
        const xml = generateBankXml(selected);
        const res = await fetch(`${API_BASE_URL}/api/xml/queue`, { method: "POST", headers: { "Content-Type": "application/xml" }, body: xml });
        if (!res.ok) throw new Error(`Push failed (${res.status})`);
        showToast("Bank XML pushed to Tally bridge.", "success");
      } catch (err) {
        showToast("Could not reach Tally bridge backend.", "error");
      } finally {
        btn.disabled = false; btn.textContent = original;
      }
    });
  }

  function parseCsvFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      if (lines.length === 0) return;
      const header = lines[0].split(",").map(h => h.trim().replace(/"/g, ""));
      const rows = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",");
        const obj = {};
        header.forEach((h, j) => { obj[h] = (cols[j] || "").replace(/"/g, "").trim(); });
        const date = obj.Date || obj.date || obj["Transaction Date"] || "";
        const narration = obj.Narration || obj.narration || obj.Description || obj.description || "";
        const withdrawal = parseFloat(obj.Withdrawal || obj.withdrawal || obj.Dr || obj.dr || 0) || 0;
        const deposit = parseFloat(obj.Deposit || obj.deposit || obj.Cr || obj.cr || 0) || 0;
        if (!date && !narration) continue;
        rows.push({
          date, narration, withdrawal, deposit,
          voucherType: deposit > 0 ? "Receipt" : "Payment",
          targetLedger: suggestLedger(narration),
          selected: false,
        });
      }
      state.rows = rows;
      render();
      showToast(`Parsed ${rows.length} CSV transactions.`, "success");
    };
    reader.readAsText(file);
  }

  function generateBankXml(rows) {
    const lines = [];
    lines.push('<?xml version="1.0" encoding="UTF-8"?>');
    lines.push('<ENVELOPE>');
    lines.push('  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>');
    lines.push('  <BODY>');
    lines.push('    <IMPORTDATA>');
    lines.push('      <REQUESTDESC><REPORTNAME>All Masters</REPORTNAME></REQUESTDESC>');
    lines.push('      <REQUESTDATA>');
    lines.push('        <TALLYMESSAGE xmlns:UDF="TallyUDF">');

    rows.forEach((v) => {
      const vchDate = v.date.replace(/-/g, "");
      const amt = v.voucherType === "Receipt" ? parseFloat(v.deposit || 0) : parseFloat(v.withdrawal || 0);
      const partyLedger = v.targetLedger || state.bankLedger;
      const bankLedger = state.bankLedger || "HDFC Bank A/c";

      if (v.voucherType === "Receipt") {
        // Money coming IN to bank: Debit Bank, Credit Party
        lines.push(`          <VOUCHER VCHTYPE="Receipt" ACTION="Create">`);
        lines.push(`            <DATE>${vchDate}</DATE>`);
        lines.push(`            <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>`);
        lines.push(`            <REFERENCE>${escapeXml(v.narration)}</REFERENCE>`);
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        lines.push(`              <LEDGERNAME>${escapeXml(bankLedger)}</LEDGERNAME>`);
        lines.push('              <ISDEEDEDPOSITIVE>Yes</ISDEEDEDPOSITIVE>');
        lines.push(`              <AMOUNT>${amt.toFixed(2)}</AMOUNT>`);
        lines.push('            </ALLLEDGERENTRIES.LIST>');
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        lines.push(`              <LEDGERNAME>${escapeXml(partyLedger)}</LEDGERNAME>`);
        lines.push('              <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>');
        lines.push(`              <AMOUNT>${amt.toFixed(2)}</AMOUNT>`);
        lines.push('            </ALLLEDGERENTRIES.LIST>');
        lines.push('          </VOUCHER>');
      } else if (v.voucherType === "Payment") {
        // Money going OUT of bank: Debit Party, Credit Bank
        lines.push(`          <VOUCHER VCHTYPE="Payment" ACTION="Create">`);
        lines.push(`            <DATE>${vchDate}</DATE>`);
        lines.push(`            <VOUCHERTYPENAME>Payment</VOUCHERTYPENAME>`);
        lines.push(`            <REFERENCE>${escapeXml(v.narration)}</REFERENCE>`);
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        lines.push(`              <LEDGERNAME>${escapeXml(partyLedger)}</LEDGERNAME>`);
        lines.push('              <ISDEEDEDPOSITIVE>Yes</ISDEEDEDPOSITIVE>');
        lines.push(`              <AMOUNT>${amt.toFixed(2)}</AMOUNT>`);
        lines.push('            </ALLLEDGERENTRIES.LIST>');
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        lines.push(`              <LEDGERNAME>${escapeXml(bankLedger)}</LEDGERNAME>`);
        lines.push('              <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>');
        lines.push(`              <AMOUNT>${amt.toFixed(2)}</AMOUNT>`);
        lines.push('            </ALLLEDGERENTRIES.LIST>');
        lines.push('          </VOUCHER>');
      } else {
        // Contra: bank to cash or cash to bank
        lines.push(`          <VOUCHER VCHTYPE="Contra" ACTION="Create">`);
        lines.push(`            <DATE>${vchDate}</DATE>`);
        lines.push(`            <VOUCHERTYPENAME>Contra</VOUCHERTYPENAME>`);
        lines.push(`            <REFERENCE>${escapeXml(v.narration)}</REFERENCE>`);
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        lines.push(`              <LEDGERNAME>${escapeXml(partyLedger)}</LEDGERNAME>`);
        lines.push('              <ISDEEDEDPOSITIVE>Yes</ISDEEDEDPOSITIVE>');
        lines.push(`              <AMOUNT>${amt.toFixed(2)}</AMOUNT>`);
        lines.push('            </ALLLEDGERENTRIES.LIST>');
        lines.push('            <ALLLEDGERENTRIES.LIST>');
        lines.push(`              <LEDGERNAME>${escapeXml(bankLedger)}</LEDGERNAME>`);
        lines.push('              <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>');
        lines.push(`              <AMOUNT>${amt.toFixed(2)}</AMOUNT>`);
        lines.push('            </ALLLEDGERENTRIES.LIST>');
        lines.push('          </VOUCHER>');
      }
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
