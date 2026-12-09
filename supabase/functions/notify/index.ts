// Correos automáticos de Hogui. Se envían con la cuenta de Gmail de Hogui (SMTP)
// como hola@hogui.app. Secretos necesarios en Supabase: SMTP_USER, SMTP_PASS.
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const SITE = "https://hogui.app";
const ADMIN = Deno.env.get("ADMIN_EMAIL") ?? "hola@hogui.app";
const FROM = Deno.env.get("SMTP_FROM") ?? "Hogui <hola@hogui.app>";
const SECTOR: Record<string, string> = { carolina: "La Carolina y República de El Salvador", batan: "El Batán, Bellavista y González Suárez" };
const PLAN: Record<string, string> = { h4: "Limpieza de 4 horas", h8: "Limpieza de 8 horas", mensual: "Plan mensual (4 visitas)" };

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const fecha = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" });
const hora = (t: string) => String(t).slice(0, 5);
const mapa = (b: any) => b.lat ? `<br><a href="https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}" style="color:#007C7C;font-weight:700">Abrir ubicación en Google Maps</a>` : "";

function page(title: string, body: string, cta?: { label: string; href: string }) {
  return `<!doctype html><html><body style="margin:0;background:#F5F8FA;font-family:Arial,Helvetica,sans-serif;color:#0A0A0A">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <p style="font-size:24px;font-weight:700;color:#007C7C;margin:0 0 24px">hogui</p>
    <div style="background:#FFFFFF;border-radius:16px;padding:28px">
      <h1 style="font-size:22px;margin:0 0 14px">${esc(title)}</h1>
      <div style="font-size:15px;line-height:1.6">${body}</div>
      ${cta ? `<p style="margin:24px 0 0"><a href="${cta.href}" style="background:#007C7C;color:#fff;text-decoration:none;padding:13px 22px;border-radius:10px;font-weight:700;display:inline-block">${esc(cta.label)}</a></p>` : ""}
    </div>
    <p style="font-size:12px;color:#56636B;margin-top:18px">Hogui · Servicios para el hogar en Quito · hola@hogui.app</p>
  </div></body></html>`;
}

const detail = (b: any) => `<p><b>${esc(PLAN[b.plan] ?? b.plan)}</b><br>${esc(fecha(b.service_date))}, ${esc(hora(b.start_time))}<br>${esc(SECTOR[b.sector] ?? b.sector)}<br>Código: ${esc(b.code)}</p>`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await userClient.auth.getUser();
    if (!u?.user) return json({ error: "no autorizado" }, 401);
    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: me } = await db.from("profiles").select("*").eq("id", u.user.id).single();
    const isAdmin = me?.role === "admin";
    const { type, code, id } = await req.json();

    const mail = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: Deno.env.get("SMTP_USER"), pass: Deno.env.get("SMTP_PASS") } });
    const send = (to: string | null | undefined, subject: string, html: string) => to ? mail.sendMail({ from: FROM, to, subject, html }) : Promise.resolve();

    const byGroup = async () => (await db.from("bookings").select("*").eq("group_code", code).order("visit_no")).data ?? [];
    const byId = async () => (await db.from("bookings").select("*").eq("id", id).single()).data;
    const emailOf = async (pid: string) => (await db.from("profiles").select("email, full_name, phone").eq("id", pid).single()).data;

    if (type === "new_booking" || type === "receipt") {
      const list = await byGroup(); const b = list[0];
      if (!b || (b.client_id !== u.user.id && !isAdmin)) return json({ error: "no autorizado" }, 403);
      const total = list.reduce((s: number, x: any) => s + Number(x.price), 0);
      if (type === "new_booking") {
        await send(me.email, `Tu reserva ${b.group_code} está creada`, page("Recibimos tu reserva", detail({ ...b, code: b.group_code }) +
          `<p>Total: <b>$${total.toFixed(2)}</b> con IVA incluido.</p><p>Para confirmarla, paga por transferencia o Deuna y sube el comprobante en tu cuenta.</p>`, { label: "Ver cómo pagar", href: `${SITE}/cuenta#${b.group_code}` }));
        await send(ADMIN, `Nueva reserva ${b.group_code} · ${b.client_name}`, page("Nueva reserva", detail({ ...b, code: b.group_code }) + `<p>${esc(b.client_name)} · ${esc(b.client_phone)}<br>${esc(b.address)}${mapa(b)}</p><p>Total: $${total.toFixed(2)}</p>`, { label: "Abrir panel", href: `${SITE}/admin` }));
      } else {
        await send(ADMIN, `Comprobante recibido · ${b.group_code}`, page("Hay un comprobante por revisar", detail({ ...b, code: b.group_code }) + `<p>${esc(b.client_name)} · $${total.toFixed(2)}</p>`, { label: "Revisar en el panel", href: `${SITE}/admin` }));
      }
    } else if (type === "confirmed") {
      if (!isAdmin) return json({ error: "no autorizado" }, 403);
      const list = await byGroup(); const b = list[0]; const c = await emailOf(b.client_id);
      await send(c?.email, `Tu limpieza está confirmada · ${b.group_code}`, page("Pago confirmado", detail({ ...b, code: b.group_code }) + "<p>Te avisaremos por correo cuando asignemos a tu profesional. En tu cuenta verás su perfil.</p>", { label: "Ver mi reserva", href: `${SITE}/cuenta#${b.group_code}` }));
    } else if (type === "assigned") {
      if (!isAdmin) return json({ error: "no autorizado" }, 403);
      const b = await byId(); const p = await emailOf(b.pro_id); const c = await emailOf(b.client_id);
      await send(p?.email, `Nuevo servicio: ${fecha(b.service_date)}, ${hora(b.start_time)}`, page("Tienes un servicio nuevo", detail(b) +
        `<p><b>Hogar:</b> ${esc(b.client_name)}<br><b>Dirección:</b> ${esc(b.address)}${b.address_ref ? ", " + esc(b.address_ref) : ""}${mapa(b)}</p>${b.priorities?.length ? `<p><b>Prioridades:</b> ${esc(b.priorities.join(", "))}</p>` : ""}${b.notes ? `<p><b>Notas:</b> ${esc(b.notes)}</p>` : ""}<p>Cuando salgas hacia la casa, marca "Voy en camino" en tu portal.</p>`, { label: "Abrir mi portal", href: `${SITE}/pro` }));
      await send(c?.email, `Ya tienes profesional para tu limpieza`, page(`${(p?.full_name ?? "").split(" ")[0]} hará tu limpieza`, detail(b) + "<p>Puedes ver su perfil en tu cuenta. Te avisaremos cuando salga hacia tu casa.</p>", { label: "Ver su perfil", href: `${SITE}/cuenta#${b.group_code}` }));
    } else if (type === "on_way") {
      const b = await byId(); if (!b || (b.pro_id !== u.user.id && !isAdmin)) return json({ error: "no autorizado" }, 403);
      const c = await emailOf(b.client_id);
      await send(c?.email, `${(me.full_name ?? "").split(" ")[0]} va en camino`, page("Tu profesional va en camino", `<p>Llega en unos ${esc(b.eta_minutes)} minutos.</p>` + detail(b), { label: "Seguir en mi cuenta", href: `${SITE}/cuenta#${b.group_code}` }));
    } else if (type === "help") {
      const b = await byId(); if (!b || (b.pro_id !== u.user.id && b.client_id !== u.user.id && !isAdmin)) return json({ error: "no autorizado" }, 403);
      await send(ADMIN, `URGENTE: pedido de ayuda · ${b.code}`, page("Alguien pidió ayuda durante un servicio", `<p>Lo pidió: <b>${esc(me.full_name)}</b> (${esc(me.role === "pro" ? "profesional" : "hogar")}) · ${esc(me.phone)}</p>` + detail(b) + `<p>Hogar: ${esc(b.client_name)} · ${esc(b.client_phone)}<br>${esc(b.address)}${mapa(b)}</p>`, { label: "Abrir panel", href: `${SITE}/admin` }));
    } else if (type === "new_pro") {
      await send(ADMIN, `Nueva postulación: ${me.full_name}`, page("Nueva profesional postulando", `<p>${esc(me.full_name)} · ${esc(me.phone)} · ${esc(me.email)}</p>`, { label: "Revisar en el panel", href: `${SITE}/admin` }));
    } else if (type === "pro_approved") {
      if (!isAdmin) return json({ error: "no autorizado" }, 403);
      const p = await emailOf(id);
      await send(p?.email, "Bienvenida a Hogui", page(`¡Bienvenida, ${(p?.full_name ?? "").split(" ")[0]}!`, "<p>Tu perfil quedó activo. Cuando te asignemos un servicio te llegará un correo y lo verás en tu portal.</p>", { label: "Abrir mi portal", href: `${SITE}/pro` }));
    } else return json({ error: "tipo no válido" }, 400);

    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
