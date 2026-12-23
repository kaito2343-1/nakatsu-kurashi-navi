// Set only after the site owner verifies the destination property.
(() => {
  const id = "";
  if (!/^G-[A-Z0-9]{6,20}$/.test(id) || navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;
  const key = "nakatsu:analytics:v1";
  let choice;
  try { choice = localStorage.getItem(key); } catch { return; }
  const panel = document.createElement("details");
  panel.style.cssText = "margin:16px auto 124px;max-width:640px;padding:14px;background:white;color:#153c32;font:14px/1.8 system-ui";
  panel.innerHTML = '<summary style="cursor:pointer">アクセス解析の設定</summary><p>サイト改善のため、同意するとGoogle Analyticsに閲覧ページと操作の種類を送信します。Cookieを使用します。設定はいつでも変更できます。<a href="https://policies.google.com/privacy?hl=ja">Googleのプライバシーポリシー</a></p><button type="button">同意する</button> <button type="button">同意しない</button>';
  panel.open = !choice;
  document.body.append(panel);
  panel.querySelectorAll("button").forEach((btn,i) => {
    const value = i ? "no" : "yes";
    btn.disabled = choice === value;
    btn.onclick = () => {
      try { localStorage.setItem(key,value); } catch { return; }
      window["ga-disable-"+id] = true;
      location.reload();
    };
  });
  if (choice !== "yes") return;
  window.addEventListener("storage",e => {
    if ((!e.key || e.key === key) && e.newValue !== "yes") window["ga-disable-"+id] = true;
  });
  window.dataLayer = window.dataLayer || [];
  function tag(){ window.dataLayer.push(arguments); }
  tag("js",new Date());
  tag("config",id,{page_location:location.origin+location.pathname,page_referrer:"",
    page_title:location.pathname,allow_google_signals:false,allow_ad_personalization_signals:false,
    send_page_view:false});
  tag("event","page_view");
  document.addEventListener("click",e => {
    const a = e.target.closest("a");
    if (!a) return;
    if (a.protocol === "tel:") tag("event","phone_click");
    else if (a.hostname==="www.google.com" && a.pathname.startsWith("/maps")) tag("event","map_click");
  });
  const script=document.createElement("script");
  script.async=true;
  script.referrerPolicy="no-referrer";
  script.src="https://www.googletagmanager.com/gtag/js?id="+id;
  document.head.append(script);
})();
