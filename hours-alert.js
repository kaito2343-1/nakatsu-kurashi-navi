// Keep the complete dated announcement available when scripts are disabled.
(() => {
  const node = document.querySelector(".visit-alert[data-through]");
  if (!node) return;
  const label = node.querySelector("strong"), initial = label.textContent;
  function update() {
    const now = new Date(Date.now() + 32400000);
    const day = now.toISOString().slice(0,10);
    node.hidden = day > node.dataset.through;
    const current = !node.hidden && day >= node.dataset.from;
    node.toggleAttribute("data-current",current);
    label.textContent = current ? "本日の特別案内　"+initial : initial;
  }
  update();
  addEventListener("pageshow",update);
  document.addEventListener("visibilitychange",update);
  setInterval(update, 30000);
})();
