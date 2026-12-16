// Widget de MNM Barbershop · Turnos libres de hoy
// Para la app gratuita Scriptable (iPhone). Tamaños: chico, mediano y grande.
// Opcional: en "Parameter" del widget poné el servicio (corte, corte_barba, mechas, global, alisado).

const API = "https://script.google.com/macros/s/AKfycbzfXBWXekcZhLtK22JeA7_FPnJNiVktXMGVHIpvYcBTczClIXET8HP7-MwIZKhVCHHU/exec";
const SITE = "https://mnmbarbershop.github.io/turnos/";
const LOGO_URL = SITE + "logo.png";

const BG = new Color("#0a0908");
const PANEL = new Color("#1c1915");
const GOLD = new Color("#e3c27e");
const GOLD2 = new Color("#b98f3e");
const TEXT = new Color("#f3ece0");
const MUTED = new Color("#a39a8a");
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const pad = n => String(n).padStart(2, "0");
const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const parse = s => { const p = s.split("-"); return new Date(+p[0], p[1] - 1, +p[2]); };
const corto = s => { const d = parse(s); return DIAS[d.getDay()] + " " + d.getDate() + " " + MESES[d.getMonth()]; };

async function api(fn, datos) {
  const q = Object.entries(Object.assign({ action: fn }, datos || {}))
    .map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v)).join("&");
  const r = await new Request(API + "?" + q).loadJSON();
  if (!r.ok) throw new Error(r.error || "Error");
  return r.data;
}

// Logo guardado en el celular para no bajarlo cada vez
async function logo() {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.cacheDirectory(), "mnm-logo.png");
  if (fm.fileExists(path)) return fm.readImage(path);
  try { const img = await new Request(LOGO_URL).loadImage(); fm.writeImage(path, img); return img; }
  catch (e) { return null; }
}

async function datos() {
  const fm = FileManager.local();
  const cache = fm.joinPath(fm.cacheDirectory(), "mnm-turnos.json");
  try {
    const cfg = await api("getConfig");
    const hoy = iso(new Date());
    const dHoy = cfg.dias.find(d => d.fecha === hoy);
    let fecha = hoy, esHoy = true;
    if (!dHoy || !dHoy.abierto) {
      const p = cfg.dias.find(d => d.abierto && d.fecha > hoy);
      fecha = p ? p.fecha : hoy; esHoy = false;
    }
    const pedido = (args.widgetParameter || "").trim();
    const svc = cfg.servicios.find(s => s.id === pedido) || cfg.servicios[0];
    let slots = await api("getSlots", { fecha, servicio: svc.id });
    if (esHoy) {
      const a = new Date(), m = a.getHours() * 60 + a.getMinutes();
      slots = slots.filter(h => { const p = h.split(":"); return +p[0] * 60 + +p[1] > m; });
    }
    const out = { fecha, esHoy, servicio: svc.nombre, slots, ok: true };
    fm.writeString(cache, JSON.stringify(out));
    return out;
  } catch (e) {
    if (fm.fileExists(cache)) return Object.assign(JSON.parse(fm.readString(cache)), { viejo: true });
    return { ok: false };
  }
}

function texto(stack, t, size, color, weight) {
  const x = stack.addText(t);
  x.font = weight === "bold" ? Font.boldRoundedSystemFont(size)
    : weight === "semi" ? Font.semiboldRoundedSystemFont(size) : Font.mediumRoundedSystemFont(size);
  x.textColor = color;
  x.lineLimit = 1;
  x.minimumScaleFactor = 0.7;
  return x;
}

function encabezado(w, img, d, tam) {
  const h = w.addStack(); h.centerAlignContent();
  if (img) { const i = h.addImage(img); i.imageSize = new Size(tam, tam); i.cornerRadius = tam / 2; h.addSpacer(8); }
  const t = h.addStack(); t.layoutVertically();
  texto(t, d.ok && !d.esHoy ? "PRÓXIMO DÍA" : "HOY", 11, GOLD, "bold");
  texto(t, d.ok ? (d.esHoy ? d.servicio : corto(d.fecha)) : "MNM Barbershop", 12, MUTED);
}

function grilla(w, slots, porFila, filas) {
  const lista = slots.slice(0, porFila * filas);
  for (let f = 0; f < filas && f * porFila < lista.length; f++) {
    const row = w.addStack(); row.spacing = 6;
    for (const h of lista.slice(f * porFila, (f + 1) * porFila)) {
      const c = row.addStack(); c.backgroundColor = PANEL; c.cornerRadius = 8;
      c.size = new Size(70, 28); c.centerAlignContent();
      c.addSpacer(); texto(c, h, 14, TEXT, "semi"); c.addSpacer();
    }
    if (f < filas - 1) w.addSpacer(6);
  }
}

async function crear() {
  const fam = config.widgetFamily || "medium";
  const [img, d] = await Promise.all([logo(), datos()]);
  const w = new ListWidget();
  w.backgroundColor = BG;
  w.url = SITE + "hoy.html";
  w.setPadding(14, 14, 14, 14);
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

  const n = d.ok ? d.slots.length : 0;
  const vacio = d.ok ? (d.esHoy ? "Ya no quedan turnos hoy" : "Sin turnos ese día") : "No se pudo cargar";

  if (fam === "small") {
    encabezado(w, img, d, 34);
    w.addSpacer();
    const num = texto(w, d.ok ? String(n) : "–", 40, GOLD, "bold");
    texto(w, n === 1 ? "turno libre" : "turnos libres", 12, MUTED);
    w.addSpacer(4);
    texto(w, n ? "Próximo " + d.slots[0] : vacio, 13, TEXT, "semi");
  } else {
    const top = w.addStack(); top.centerAlignContent();
    encabezado(top, img, d, fam === "large" ? 44 : 38);
    top.addSpacer();
    const r = top.addStack(); r.layoutVertically();
    const big = texto(r, d.ok ? String(n) : "–", 30, GOLD, "bold"); big.rightAlignText();
    const lab = texto(r, n === 1 ? "libre" : "libres", 11, MUTED); lab.rightAlignText();
    w.addSpacer(10);
    if (n) grilla(w, d.slots, 4, fam === "large" ? 7 : 2);
    else { w.addSpacer(); const v = texto(w, vacio, 15, MUTED, "semi"); v.centerAlignText(); }
    w.addSpacer();
    const pie = w.addStack();
    texto(pie, "Tocá para reservar", 11, GOLD2, "semi");
    if (d.viejo) { pie.addSpacer(); texto(pie, "sin conexión", 11, MUTED); }
  }
  return w;
}

const widget = await crear();
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
