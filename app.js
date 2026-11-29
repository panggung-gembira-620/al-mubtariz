if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}

// Tombol "Pasang Aplikasi" muncul jika browser mendukung pemasangan
let installEvent;
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installEvent = event;
  if (document.getElementById("installApp")) return;
  const button = document.createElement("button");
  button.id = "installApp";
  button.textContent = "Pasang Aplikasi";
  button.style.cssText = "position:fixed;right:14px;bottom:76px;z-index:10001;padding:12px 18px;border:0;border-radius:30px;background:linear-gradient(135deg,#f3dfad,#bd9148);color:#17111a;font:700 12px Montserrat,sans-serif;box-shadow:0 8px 24px #0008;cursor:pointer";
  button.onclick = async () => {
    button.remove();
    await installEvent.prompt();
  };
  document.body.appendChild(button);
});
window.addEventListener("appinstalled", () => document.getElementById("installApp")?.remove());
