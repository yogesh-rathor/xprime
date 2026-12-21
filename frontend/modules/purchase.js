// XPrime - Dual-mode Purchase module

window.renderPurchaseModule = function (container) {
  container.innerHTML = `
    <div class="module-placeholder">
      <div class="module-icon"><i data-lucide="ShoppingCart"></i></div>
      <h3>Purchase module ready to build</h3>
      <p>Implement dual-mode purchase logic here (Manual / Tally XML import).</p>
    </div>
  `;
  lucide.createIcons();
};
