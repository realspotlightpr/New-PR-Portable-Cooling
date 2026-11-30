(() => {
  "use strict";
  if (!["prportablecooling.com", "www.prportablecooling.com"].includes(location.hostname)) return;
  let quoteSource = "modal-other";
  const recent = new Map();
  const pages = new Set(["/", "/gallery", "/jetstream-260", "/privacy-policy", "/terms-and-conditions"]);
  const page = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
  if (!pages.has(page)) return;
  const knownLabels = new Set(["WhatsApp", "Reserva por WhatsApp", "Reservar por WhatsApp", "Hablar por WhatsApp", "WhatsApp · Reservar", "Llamar", "Llama para reservar", "Consultar alquiler", "Llamar para alquilar"]); 
  const waHosts = new Set(["wa.me", "api.whatsapp.com", "web.whatsapp.com"]);

  function position(el) {
    if (el.closest("header")) return "header";
    if (el.closest("footer")) return "footer";
    if (el.closest(".sticky-bar")) return "sticky-bar";
    const section = el.closest("section");
    if (!section) return "body";
    const n = Array.from(document.querySelectorAll("main section")).indexOf(section);
    return n < 0 ? "body" : "section-" + (n + 1);
  }

  function notify(action, control, placement) {
    const key = action + ":" + control + ":" + placement;
    const now = Date.now();
    if (now - (recent.get(key) ?? -Infinity) < 1200) return;
    recent.set(key, now);
    const body = new URLSearchParams({
      "form-name": "website-contact-activity",
      "company-website": "",
      event: action,
      page,
      control,
      message: "Sweet! Somebody took action to contact PR Portable Cooling via " + control + "\n\nKeep an eye out for a call to the business phone or whatsapp!",
      placement
    });
    // Do not block phone links, popups, or navigation if tracking fails.
    try {
      fetch("/lead-alerts.html", { method: "POST", body, keepalive: true }).catch(() => {});
    } catch {}
  }

  function ordinal(el, selector) {
    const area = el.closest("header,footer,.sticky-bar,section") || document;
    return Array.from(area.querySelectorAll(selector)).indexOf(el) + 1;
  }

  document.addEventListener("click", (ev) => {
    if (!ev.isTrusted || ev.button !== 0) return;
    const el = ev.target instanceof Element && ev.target.closest("a[href],button,[data-open-quote]");
    if (!el) return;
    if (el.matches("[data-open-quote]")) {
      quoteSource = position(el);
      notify("quote_open_clicked", "Solicitar cotización", quoteSource);
      return;
    }
    if (el.id === "bbX") { quoteSource = "modal-other"; return; }
    if (el.id === "bbSend") {
      notify("quote_whatsapp_handoff_clicked", "Enviar por WhatsApp", quoteSource);
      quoteSource = "modal-other";
      return;
    }
    if (!el.matches("a[href]")) return;
    const url = new URL(el.href, location.origin);
    const area = position(el);
    const visible = el.textContent.trim().replace(/\s+/g, " ");
    const label = knownLabels.has(visible) ? visible : null;
    if (url.protocol === "tel:") {
      const kind = url.pathname.replace(/\D/g, "").endsWith("8336576777") ? "Soporte" : "Ventas / reservas";
      notify("phone_link_clicked", (label || kind) + " #" + ordinal(el, 'a[href^="tel:"]'), area);
    } else if (url.protocol === "https:" && waHosts.has(url.hostname)) {
      const selector = 'a[href^="https://wa.me/"],a[href^="https://api.whatsapp.com/"],a[href^="https://web.whatsapp.com/"]';
      notify("whatsapp_link_clicked", (label || "WhatsApp") + " #" + ordinal(el, selector), area);
    }
  }, { capture: true });
  document.addEventListener("click", (ev) => {
    if (ev.target instanceof Element && ev.target.id === "bbModal") quoteSource = "modal-other";
  });
})();
