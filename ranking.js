(function () {
  "use strict";

  function renderRanks() {
    const list = document.getElementById("categoryRanking");
    if (!list || !window.nakatsuCategoryCounts || typeof facilities === "undefined") return;
    const categories = window.nakatsuCategoryCounts(facilities)
      .filter(category => category.key !== "all" && category.count > 0);
    if (!categories.length) return;

    list.replaceChildren(...categories.map(({ key, label }) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = "shops.html?category=" + encodeURIComponent(key);
      const arrow = document.createElement("strong");
      arrow.setAttribute("aria-hidden","true");
      arrow.textContent = "→";
      link.append(label, arrow);
      item.append(link);
      return item;
    }));
  }

  document.addEventListener("nakatsu:app-ready", renderRanks, { once: true });
  document.addEventListener("nakatsu:facilities-updated", renderRanks);
})();
