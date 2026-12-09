// Funciones compartidas por todas las páginas de Hogui.
(function () {
  const C = window.HOGUI;
  const ready = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase);
  const sb = ready ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true }
  }) : null;

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const money = n => '$' + Number(n || 0).toLocaleString('es-EC', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const parseDate = d => { const [y, m, dd] = String(d).split('-').map(Number); return new Date(y, m - 1, dd); };
  const fmtDate = d => parseDate(d).toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtShort = d => parseDate(d).toLocaleDateString('es-EC', { day: 'numeric', month: 'short' });
  const fmtTime = t => String(t || '').slice(0, 5);
  const todayISO = (plus = 0) => { const d = new Date(); d.setDate(d.getDate() + plus); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const sectorName = id => (C.SECTORES.find(s => s.id === id) || {}).nombre || id;

  const ESTADOS = {
    pendiente_pago: 'Pendiente de pago',
    pago_en_revision: 'Pago en revisión',
    confirmada: 'Confirmada',
    asignada: 'Profesional asignada',
    en_camino: 'En camino',
    en_curso: 'En curso',
    completada: 'Completada',
    cancelada: 'Cancelada'
  };
  const badge = s => `<span class="badge b-${esc(s)}">${esc(ESTADOS[s] || s)}</span>`;

  let toastEl;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.append(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastEl._t); toastEl._t = setTimeout(() => toastEl.classList.remove('show'), 3600);
  }

  async function session() { if (!sb) return null; const { data } = await sb.auth.getSession(); return data.session; }
  async function profile() {
    const s = await session(); if (!s) return null;
    const { data } = await sb.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
    return data;
  }
  async function sendCode(email) {
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) throw error;
  }
  async function verifyCode(email, token) {
    const { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw error;
    return data.session;
  }
  async function logout() { if (sb) await sb.auth.signOut(); location.href = 'index.html'; }

  function wa(text) { return 'https://wa.me/' + C.WHATSAPP + '?text=' + encodeURIComponent(text); }

  // Bloque reutilizable de inicio de sesión con código al correo.
  function mountLogin(el, { title = 'Ingresa con tu correo', note = 'Te enviaremos un código a tu correo. No necesitas contraseña.', onDone }) {
    if (!sb) { el.innerHTML = '<div class="notice">Estamos terminando de conectar las cuentas. Vuelve a intentarlo en unos minutos o escríbenos por WhatsApp.</div>'; return; }
    el.innerHTML = `
      <form class="stack" data-step="email" novalidate>
        <div><h2 style="font-size:1.5rem">${esc(title)}</h2><p class="muted" style="margin-top:6px">${esc(note)}</p></div>
        <div class="field"><label for="lg-email">Correo electrónico</label><input class="input" id="lg-email" type="email" autocomplete="email" inputmode="email" required placeholder="tu@correo.com"></div>
        <p class="error" hidden></p>
        <button class="btn btn-dark btn-block" type="submit">Enviar código</button>
      </form>
      <form class="stack" data-step="code" hidden novalidate>
        <div><h2 style="font-size:1.5rem">Revisa tu correo</h2><p class="muted" style="margin-top:6px">Escribe el código que enviamos a <b data-email></b>. Si no llega en un minuto, revisa la carpeta de spam.</p></div>
        <div class="field"><label for="lg-code">Código</label><input class="input otp" id="lg-code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" pattern="[0-9]{6,8}" required></div>
        <p class="error" hidden></p>
        <button class="btn btn-dark btn-block" type="submit">Ingresar</button>
        <button class="btn btn-ghost btn-block" type="button" data-back>Usar otro correo</button>
      </form>`;
    const [f1, f2] = $$('form', el);
    let email = '';
    const fail = (f, m) => { const e = $('.error', f); e.textContent = m; e.hidden = false; };
    f1.addEventListener('submit', async e => {
      e.preventDefault(); email = $('#lg-email', f1).value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(f1, 'Escribe un correo válido, por ejemplo nombre@gmail.com.');
      const b = $('button[type=submit]', f1); b.disabled = true; b.innerHTML = '<span class="spinner"></span>';
      try { await sendCode(email); f1.hidden = true; f2.hidden = false; $('[data-email]', f2).textContent = email; $('#lg-code', f2).focus(); }
      catch (err) { fail(f1, /rate|seconds/i.test(err.message) ? 'Ya enviamos un código hace poco. Espera un minuto y vuelve a intentarlo.' : 'No pudimos enviar el código. Revisa el correo e inténtalo otra vez.'); }
      b.disabled = false; b.textContent = 'Enviar código';
    });
    f2.addEventListener('submit', async e => {
      e.preventDefault(); const code = $('#lg-code', f2).value.replace(/\D/g, '');
      if (code.length < 6 || code.length > 8) return fail(f2, 'Escribe el código completo que te llegó al correo.');
      const b = $('button[type=submit]', f2); b.disabled = true; b.innerHTML = '<span class="spinner"></span>';
      try { await verifyCode(email, code); onDone && onDone(); }
      catch (err) { fail(f2, 'El código no es correcto o ya venció. Pide uno nuevo.'); b.disabled = false; b.textContent = 'Ingresar'; }
    });
    $('[data-back]', f2).addEventListener('click', () => { f2.hidden = true; f1.hidden = false; });
  }

  // Encabezado: sombra al hacer scroll y enlace de cuenta.
  document.addEventListener('DOMContentLoaded', async () => {
    const top = $('.top');
    if (top) { const f = () => top.classList.toggle('scrolled', scrollY > 6); addEventListener('scroll', f, { passive: true }); f(); }
    const y = $('#y'); if (y) y.textContent = new Date().getFullYear();
    const acc = $('[data-account]');
    if (acc && sb) { const s = await session(); if (s) { acc.textContent = 'Mi cuenta'; } }
  });

  // Hora de Ecuador, sin depender del reloj o la zona del dispositivo.
  function nowEC() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, min: (+p.hour) * 60 + (+p.minute) };
  }
  const addDays = (iso, n) => { const d = parseDate(iso); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  const toHHMM = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  // Horas de llegada disponibles para un día y un plan: cada 30 minutos, sin horas pasadas ni con menos de 1 hora de anticipación.
  function slots(dateISO, plan) {
    const P = C.PLANES[plan] || C.PLANES.h4, now = nowEC(), out = [];
    for (let m = toMin(C.PRIMERA_HORA); m <= toMin(P.ultima); m += 30) {
      if (dateISO === now.date && m < now.min + C.ANTICIPACION_MIN) continue;
      if (dateISO < now.date) continue;
      out.push(toHHMM(m));
    }
    return out;
  }
  function days(n = 14) {
    const t = nowEC().date;
    return Array.from({ length: n }, (_, i) => {
      const iso = addDays(t, i), d = parseDate(iso);
      const label = i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : d.toLocaleDateString('es-EC', { weekday: 'short' }).replace('.', '');
      return { iso, label, num: d.getDate(), mon: d.toLocaleDateString('es-EC', { month: 'short' }).replace('.', '') };
    });
  }
  // Primer día y hora disponibles para un plan.
  function firstSlot(plan) { for (const d of days(14)) { const s = slots(d.iso, plan); if (s.length) return { date: d.iso, time: s[0] }; } return { date: addDays(nowEC().date, 1), time: C.PRIMERA_HORA }; }
  const fmtHour = t => { const m = toMin(t), h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0'); return `${h}:${mm}`; };
  // Zona piloto: punto dentro del contorno y sector más cercano.
  function inZone(lat, lng) {
    const Z = C.ZONA; let inside = false;
    for (let i = 0, j = Z.length - 1; i < Z.length; j = i++) {
      const [yi, xi] = Z[i], [yj, xj] = Z[j];
      if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  function sectorAt(lat, lng) {
    if (!inZone(lat, lng)) return null;
    let best = null, bd = Infinity;
    for (const [id, pts] of Object.entries(C.CENTROS)) for (const [a, b] of pts) { const d = (lat - a) ** 2 + (lng - b) ** 2; if (d < bd) { bd = d; best = id; } }
    return best;
  }
  const mapsLink = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  window.H = { nowEC, addDays, slots, days, firstSlot, fmtHour, inZone, sectorAt, mapsLink, sendCode, verifyCode, C, sb, ready, $, $$, esc, money, fmtDate, fmtShort, fmtTime, todayISO, sectorName, ESTADOS, badge, toast, session, profile, logout, wa, mountLogin };
})();

// Términos y condiciones: consulta y registra la aceptación (hogar o pro)
async function hasTerms(kind) { const { data } = await window.H.sb.rpc('has_terms', { p_kind: kind }); return !!data; }
async function acceptTerms(kind) { return window.H.sb.rpc('accept_terms', { p_kind: kind, p_version: window.HOGUI.TERMS_VERSION, p_ua: navigator.userAgent }); }
function agreeBox(kind) {
  const doc = kind === 'pro' ? 'terminos.html#profesionales' : 'terminos.html';
  return `<label class="agree"><input type="checkbox" id="agree" required><span>Acepto los <a class="link" href="${doc}" target="_blank" rel="noopener">términos y condiciones</a>${kind === 'pro' ? ', el código de conducta' : ''} y la <a class="link" href="privacidad.html" target="_blank" rel="noopener">política de privacidad</a>. Entiendo que Hogui es un intermediario entre hogares y profesionales independientes.</span></label>`;
}

Object.assign(window.H, { hasTerms, acceptTerms, agreeBox });

// Copiar el correo de contacto (en vez de abrir la app de correo del equipo).
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  const v = b.dataset.copy;
  try { await navigator.clipboard.writeText(v); window.H.toast(`Correo copiado: ${v}`); }
  catch (err) { const r = document.createRange(); r.selectNodeContents(b); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); window.H.toast('Selecciona y copia el correo.'); }
});
