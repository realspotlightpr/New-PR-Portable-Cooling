const hosts = new Set(["prportablecooling.com", "www.prportablecooling.com"]);
const pages = new Set(["/", "/gallery", "/jetstream-260", "/privacy-policy", "/terms-and-conditions"]);
const phone = /^(?:Llamar|Llama para reservar|Llamar para alquilar|Consultar alquiler|Soporte|Ventas \/ reservas) #[1-9][0-9]?$/u;
const whatsapp = /^(?:WhatsApp|Reserva por WhatsApp|Reservar por WhatsApp|Hablar por WhatsApp|WhatsApp · Reservar|Consultar alquiler) #[1-9][0-9]?$/u;
const controls = new Map([
  ["quote_open_clicked", /^Solicitar cotización$/u],
  ["quote_whatsapp_handoff_clicked", /^Enviar por WhatsApp$/u],
  ["whatsapp_link_clicked", whatsapp],
  ["phone_link_clicked", phone],
]);
const recipients = ["marquemedialtd@gmail.com", "prportablecooling@gmail.com"];
const okPlacement = /^(?:header|footer|sticky-bar|body|modal-other|section-[1-9][0-9]?)$/;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const reply = (status, headers = {}) => new Response(null, { status, headers: { "cache-control": "no-store", ...headers } });
const maxBytes = 1024;

async function readSmallJson(request) {
  if (!request.body) throw new Error("missing body");
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let raw = "";
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    bytes += part.value.byteLength;
    if (bytes > maxBytes) {
      reader.cancel().catch(() => {});
      throw new Error("body too large");
    }
    raw += decoder.decode(part.value, { stream: true });
  }
  return JSON.parse(raw + decoder.decode());
}

export default async function contactAlert(request) {
  const url = new URL(request.url);
  // Do not expose an additional route that bypasses the public rate-limit rule.
  if (url.pathname !== "/api/contact-alert") return reply(404);
  if (request.method !== "POST") return reply(405, { allow: "POST" });
  if (!hosts.has(url.hostname) || url.protocol !== "https:" ||
      request.headers.get("origin") !== url.origin ||
      request.headers.get("sec-fetch-site") !== "same-origin") return reply(403);
  if ((request.headers.get("content-type") || "").split(";")[0].trim() !== "application/json") return reply(415);
  let data;
  try { data = await readSmallJson(request); } catch { return reply(400); }
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      Object.keys(data).length !== 5 ||
      !["event", "page", "control", "placement", "id"].every(key => typeof data[key] === "string") ||
      !pages.has(data.page) || !controls.get(data.event)?.test(data.control) ||
      !okPlacement.test(data.placement) || !uuid.test(data.id)) return reply(400);

  const key = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_ALERT_FROM;
  if (!key || !from) return reply(503);

  const subject = "New Lead from the Website Pr Portable Cooling";
  const text = "Sweet! Somebody took action to contact PR Portable Cooling via " + data.control +
    "\n\nKeep an eye out for a call to the business phone or whatsapp!" +
    "\n\nPage: " + url.origin + data.page + "\nPlacement: " + data.placement +
    "\nWebsite action only; a call or WhatsApp message is not confirmed.";
  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: "Bearer " + key,
        "content-type": "application/json",
        "idempotency-key": "prpc-contact-" + data.id,
      },
      body: JSON.stringify({ from, to: recipients, subject, text }),
      signal: AbortSignal.timeout(6000),
    });
    if (!result.ok) {
      console.warn("Contact alert email provider returned", result.status);
      return reply(502);
    }
    return reply(204);
  } catch {
    console.warn("Contact alert email provider request failed");
    return reply(502);
  }
}

export const config = {
  path: "/api/contact-alert",
  rateLimit: { windowLimit: 8, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
