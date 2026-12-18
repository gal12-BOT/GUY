import { getStore } from "@netlify/blobs";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const ICONS = ["🧘", "🍽️", "🎟️", "💆", "🚕", "🍸", "🛍️", "📌"];
const WHO = ["אבא", "בת"];

export default async (req) => {
  const pin = Netlify.env.get("TRIP_PIN");
  if (!pin) return json({ error: "server not configured" }, 500);
  if (req.headers.get("x-trip-pin") !== pin) return json({ error: "bad pin" }, 401);

  const store = getStore({ name: "trip", consistency: "strong" });
  let items = (await store.get("bookings", { type: "json" })) || [];

  if (req.method === "GET") return json({ items });

  if (req.method === "POST") {
    const b = await req.json().catch(() => null);
    if (!b) return json({ error: "bad body" }, 400);
    const title = clean(b.title, 80);
    const date = clean(b.date, 10);
    const time = clean(b.time, 5);
    if (!title) return json({ error: "missing title" }, 400);
    if (!/^2026-12-2[4-8]$/.test(date)) return json({ error: "bad date" }, 400);
    if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return json({ error: "bad time" }, 400);
    if (items.length >= 150) return json({ error: "too many" }, 400);
    items.push({
      id: crypto.randomUUID(),
      title,
      date,
      time,
      icon: ICONS.includes(b.icon) ? b.icon : "📌",
      place: clean(b.place, 120),
      note: clean(b.note, 300),
      by: WHO.includes(b.by) ? b.by : "",
      created: new Date().toISOString(),
    });
    await store.setJSON("bookings", items);
    return json({ items });
  }

  if (req.method === "DELETE") {
    const id = new URL(req.url).searchParams.get("id");
    items = items.filter((x) => x.id !== id);
    await store.setJSON("bookings", items);
    return json({ items });
  }

  return json({ error: "method not allowed" }, 405);
};

export const config = { path: "/api/bookings" };
