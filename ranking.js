(function () {
  "use strict";

  function renderRanks() {
    const list = document.getElementById("categoryRanking");
    if (!list || !window.nakatsuCategoryCounts || typeof facilities === "undefined") return;
    const categories = window.nakatsuCategoryCounts(facilities)
      .filter(category => category.key !== "all" && category.count > 0)
      .sort((a, b) => b.count - a.count);
    if (!categories.length) return;

    let rank = 0;
    list.replaceChildren(...categories.map(({ key, label, count }, index) => {
      if (!index || categories[index - 1].count !== count) rank = index + 1;
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = "shops.html?category=" + encodeURIComponent(key);
      const number = document.createElement("span");
      number.textContent = rank + "位";
      const amount = document.createElement("strong");
      amount.textContent = count.toLocaleString("ja-JP") + "件";
      link.append(number, label, amount);
      item.append(link);
      return item;
    }));
  }

  document.addEventListener("nakatsu:app-ready", renderRanks, { once: true });
  document.addEventListener("nakatsu:facilities-updated", renderRanks);
})();
