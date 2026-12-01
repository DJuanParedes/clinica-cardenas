const env = (k, d = '') => (process.env[k] ?? d).trim();
const list = (k) => env(k).split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);

const TIMEOUT_MS = Number(env('PROVEEDOR_TIMEOUT_MS', '8000'));
const ENVIAR_A_TODOS = env('ENVIAR_A_TODOS', 'false').toLowerCase() === 'true';
const DESTINOS = (env('DESTINOS_REALES') || (ENVIAR_A_TODOS ? 'todos' : 'permitidos')).toLowerCase();

const SIMULADOR = env('WA_PROVEEDOR', 'simulador').toLowerCase() !== 'meta';
const WA = {
  token: SIMULADOR ? env('WA_SIM_TOKEN', 'token-simulador-whatsapp') : env('WA_TOKEN'),
  phoneId: SIMULADOR ? env('WA_SIM_PHONE_ID', '100000000000001') : env('WA_PHONE_NUMBER_ID'),
  version: env('WA_API_VERSION', 'v21.0'),
  base: SIMULADOR ? env('WA_SIM_URL', 'http://whatsapp-sim:8094') : env('WA_API_BASE', 'https://graph.facebook.com'),
  plantilla: SIMULADOR ? env('WA_SIM_PLANTILLA', 'aviso_clinica') : env('WA_PLANTILLA'),
  idioma: env('WA_PLANTILLA_IDIOMA', 'es'),
  wabaId: SIMULADOR ? env('WA_SIM_WABA_ID', '200000000000001') : env('WA_WABA_ID'),
  modo: SIMULADOR ? 'plantilla' : env('WA_MODO').toLowerCase(),
  permitidos: new Set(list('WA_NUMEROS_PERMITIDOS').map((n) => localPhone(n)).filter(Boolean)),
};
const waActivo = () => Boolean(WA.token && WA.phoneId);

function localPhone(v) {
  const d = String(v || '').replace(/\D/g, '');
  const local = d.startsWith('51') && d.length === 11 ? d.slice(2) : d;
  return /^9\d{8}$/.test(local) ? local : null;
}

const flatten = (s) => String(s).replace(/\s*\n+\s*/g, ' · ').replace(/\s{4,}/g, '   ').slice(0, 1000);

const alertas = {};
function alerta(clave, nivel, texto) {
  if (!texto) { delete alertas[clave]; return; }
  if (alertas[clave]?.texto !== texto) alertas[clave] = { nivel, texto, desde: new Date().toISOString() };
}
const TOKEN_VENCIDO = 'El token de WhatsApp venció o no es válido. Genera uno nuevo en Meta (de preferencia permanente, con un usuario del sistema), pégalo en WA_TOKEN del archivo .env y ejecuta actualizar.bat.';

function explicarErrorMeta(e, status) {
  const code = e.code;
  if (code === 190 || status === 401) { alerta('wa-token', 'error', TOKEN_VENCIDO); return 'El token de WhatsApp venció o no es válido (actualízalo en el .env)'; }
  if (code === 132001) return `La plantilla "${WA.plantilla}" no existe en ese idioma o aún no está aprobada por Meta`;
  if (code === 131030) return 'Ese número no está en la lista de destinatarios del número de prueba de Meta (agrégalo en developers.facebook.com)';
  if (code === 131047) return 'Pasaron más de 24 h desde el último mensaje del paciente: usa una plantilla aprobada';
  if (code === 130429 || code === 80007) return 'Meta limitó la cantidad de envíos por ahora; se puede reenviar en unos minutos';
  return null;
}

async function graphGet(path) {
  const res = await fetch(`${WA.base}/${WA.version}/${path}`, { headers: { Authorization: `Bearer ${WA.token}` }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) { const err = new Error(json.error?.message || `HTTP ${res.status}`); err.meta = json.error || {}; err.status = res.status; throw err; }
  return json;
}

async function revisarWhatsApp() {
  if (!waActivo()) return;
  try {
    const num = await graphGet(`${WA.phoneId}?fields=display_phone_number,verified_name`);
    alerta('wa-token', null, null);
    WA.numero = num.display_phone_number;
    WA.nombre = num.verified_name;
  } catch (e) {
    if (e.meta?.code === 190 || e.status === 401) alerta('wa-token', 'error', TOKEN_VENCIDO);
    else if (e.name !== 'TimeoutError') alerta('wa-token', 'aviso', 'No se pudo comprobar la cuenta de WhatsApp: ' + e.message);
    return;
  }
  if (WA.plantilla && WA.wabaId && WA.modo !== 'texto') {
    try {
      const t = await graphGet(`${WA.wabaId}/message_templates?name=${encodeURIComponent(WA.plantilla)}&fields=name,status,language,rejected_reason`);
      const p = (t.data || []).find((x) => x.name === WA.plantilla && (x.language || '').startsWith(WA.idioma)) || (t.data || [])[0];
      WA.estadoPlantilla = p ? p.status : 'NO_EXISTE';
      if (!p) alerta('wa-plantilla', 'error', `La plantilla "${WA.plantilla}" no existe en tu cuenta de WhatsApp. Créala en WhatsApp Manager (ver README).`);
      else if (p.status === 'APPROVED') alerta('wa-plantilla', null, null);
      else if (p.status === 'REJECTED') alerta('wa-plantilla', 'error', `Meta rechazó la plantilla "${WA.plantilla}"${p.rejected_reason && p.rejected_reason !== 'NONE' ? ' (' + p.rejected_reason + ')' : ''}. Edítala en WhatsApp Manager y vuelve a enviarla.`);
      else alerta('wa-plantilla', 'aviso', `La plantilla "${WA.plantilla}" está en revisión en Meta (${p.status}). Los recordatorios por WhatsApp saldrán cuando la aprueben.`);
    } catch (e) {
    }
  }
}

async function revisarCorreo() {
  if (!correoActivo()) return;
  try { await smtp().verify(); alerta('smtp', null, null); }
  catch (e) {
    const auth = /auth|535|534|credentials|Username and Password/i.test(String(e.message));
    alerta('smtp', 'error', auth
      ? 'Gmail/SMTP rechazó el usuario o la contraseña. Usa una contraseña de aplicación (no tu contraseña normal) en SMTP_CLAVE del .env.'
      : 'No se pudo conectar al servidor de correo (' + e.message + ').');
  }
}

async function revisarProveedores() {
  await Promise.allSettled([revisarWhatsApp(), revisarCorreo()]);
}

async function graph(body) {
  const res = await fetch(`${WA.base}/${WA.version}/${WA.phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WA.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const e = json.error || {};
    const claro = explicarErrorMeta(e, res.status);
    const detail = e.error_data?.details || e.message || `HTTP ${res.status}`;
    const err = new Error(claro ? `${claro} [código ${e.code}]` : `WhatsApp (Meta) rechazó el envío: ${detail}${e.code ? ` [código ${e.code}]` : ''}`);
    err.codigoMeta = e.code;
    throw err;
  }
  alerta('wa-token', null, null);
  return json.messages?.[0]?.id || null;
}

async function enviarWhatsApp(local, cuerpo, plantillaForzada, opciones = {}) {
  const to = '51' + local;
  const botones = Array.isArray(opciones.botones) ? opciones.botones.map((b) => String(b || '').trim()).filter(Boolean).slice(0, 3) : [];
  if (botones.length && !plantillaForzada && !opciones.chat) {
    const interactive = { type: 'button', body: { text: String(cuerpo).slice(0, 1024) },
      action: { buttons: botones.map((b, i) => ({ type: 'reply', reply: { id: 'btn_' + (i + 1), title: b.slice(0, 20) } })) } };
    try {
      return { id: await graph({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'interactive', interactive }), via: 'botones' };
    } catch (e) {
      if (![131047, 131051].includes(e.codigoMeta)) throw e;
      cuerpo = String(cuerpo) + '\n\n' + botones.map((b, i) => `Responde *${i + 1}* para "${b}"`).join(' · ');
    }
  }
  const nombre = plantillaForzada || WA.plantilla;
  let usarPlantilla = plantillaForzada || (WA.modo ? WA.modo === 'plantilla' : Boolean(WA.plantilla));
  if (opciones.chat && !plantillaForzada && WA.estadoPlantilla !== 'APPROVED') usarPlantilla = false;
  if (opciones.chat && !plantillaForzada && SIMULADOR) usarPlantilla = false;
  if (usarPlantilla && !plantillaForzada && opciones.plantillaWa && Array.isArray(opciones.parametrosWa) && !opciones.chat) {
    try {
      const template = { name: opciones.plantillaWa, language: { code: WA.idioma },
        components: [{ type: 'body', parameters: opciones.parametrosWa.map((t) => ({ type: 'text', text: flatten(t).slice(0, 900) || '-' })) }] };
      return { id: await graph({ messaging_product: 'whatsapp', to, type: 'template', template }), via: `plantilla ${opciones.plantillaWa}` };
    } catch (e) {
      if (![132000, 132001, 132012, 132015, 132016].includes(e.codigoMeta)) throw e;
      console.warn(`plantilla ${opciones.plantillaWa} no disponible (${e.codigoMeta}); se usa ${nombre}`);
    }
  }
  if (usarPlantilla && !nombre) throw new Error('WA_MODO=plantilla pero falta WA_PLANTILLA');
  if (usarPlantilla) {
    const template = nombre === 'hello_world'
      ? { name: 'hello_world', language: { code: 'en_US' } }
      : { name: nombre, language: { code: WA.idioma }, components: [{ type: 'body', parameters: [{ type: 'text', text: flatten(cuerpo) }] }] };
    return { id: await graph({ messaging_product: 'whatsapp', to, type: 'template', template }), via: `plantilla ${nombre}` };
  }
  const id = await graph({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body: String(cuerpo).slice(0, 4096) } });
  return { id, via: 'texto' };
}

const SMTP = {
  host: env('SMTP_HOST'),
  port: Number(env('SMTP_PORT', '587')),
  user: env('SMTP_USUARIO'),
  pass: env('SMTP_CLAVE').replace(/\s+/g, ''),
  from: env('SMTP_REMITENTE'),
  nombre: env('SMTP_NOMBRE', 'Clínica Dental Cárdenas'),
  permitidos: new Set(list('CORREOS_PERMITIDOS').map((c) => c.toLowerCase())),
};
const correoActivo = () => Boolean(SMTP.host && SMTP.user && SMTP.pass);

let transporter = null;
function smtp() {
  if (!transporter) {
    const nodemailer = require('nodemailer');
    transporter = nodemailer.createTransport({
      host: SMTP.host,
      port: SMTP.port,
      secure: SMTP.port === 465,
      auth: { user: SMTP.user, pass: SMTP.pass },
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    });
  }
  return transporter;
}

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function htmlCorreo(asunto, cuerpo) {
  return `<!doctype html><html><body style="margin:0;background:#f3f8fb;font-family:Segoe UI,Arial,sans-serif;color:#0e2a3b">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:14px;border:1px solid #dbe7ee">
<tr><td style="padding:18px 24px;border-bottom:3px solid #00b0e0;font-weight:700;font-size:17px">Clínica Dental Cárdenas</td></tr>
<tr><td style="padding:22px 24px"><h2 style="margin:0 0 12px;font-size:18px">${escapeHtml(asunto)}</h2>
<div style="white-space:pre-wrap;font-size:15px;line-height:1.55">${escapeHtml(cuerpo)}</div></td></tr>
<tr><td style="padding:14px 24px;background:#f6fafc;color:#688494;font-size:12px;border-radius:0 0 14px 14px">
Este es un mensaje automático de Clínica Dental Cárdenas. Si no reconoces esta cita, comunícate con recepción.</td></tr>
</table></td></tr></table></body></html>`;
}

async function enviarCorreo(destino, asunto, cuerpo) {
  const info = await smtp().sendMail({
    from: { name: SMTP.nombre, address: SMTP.from || SMTP.user },
    to: destino,
    subject: asunto || 'Clínica Dental Cárdenas',
    text: cuerpo,
    html: htmlCorreo(asunto || 'Clínica Dental Cárdenas', cuerpo),
  }).catch((e) => { revisarCorreo(); throw e; });
  alerta('smtp', null, null);
  return { id: info.messageId, via: 'smtp' };
}

function destinoReal(canal, destinoNormalizado, info) {
  const wa = canal === 'WHATSAPP';
  if (wa && SIMULADOR) return { real: true };
  if (wa && !waActivo()) return { real: false, motivo: 'WhatsApp en modo de prueba (sin credenciales de Meta)' };
  if (!wa && !correoActivo()) return { real: false, motivo: 'Correo en modo de prueba (sin SMTP configurado)' };
  const permitidos = wa ? WA.permitidos : SMTP.permitidos;
  if (DESTINOS === 'todos' || permitidos.has(destinoNormalizado)) return { real: true };
  if (DESTINOS === 'pacientes') {
    if (info && info.demo === false) return { real: true };
    if (info && info.demo) return { real: false, motivo: 'Paciente de ejemplo (datos inventados): se dejó solo en la bandeja de prueba' };
    return { real: false, motivo: 'Destino que no es de un paciente registrado: se dejó en la bandeja de prueba' };
  }
  return { real: false, motivo: (wa ? 'Número fuera de WA_NUMEROS_PERMITIDOS' : 'Correo fuera de CORREOS_PERMITIDOS') + ': se dejó solo en la bandeja de prueba' };
}

function estadoProveedores() {
  return {
    enviarATodos: DESTINOS === 'todos',
    destinos: DESTINOS,
    whatsapp: waActivo()
      ? { modo: SIMULADOR ? 'simulador' : 'real', proveedor: SIMULADOR ? 'Simulador de WhatsApp (sin Meta · panel en el puerto 9084)' : 'WhatsApp Cloud API (Meta)', numero: WA.numero || null, estadoPlantilla: WA.estadoPlantilla || null, envio: WA.plantilla && WA.modo !== 'texto' ? `plantilla ${WA.plantilla}` : 'texto libre (ventana de 24 h)', permitidos: [...WA.permitidos].map((n) => '+51 ' + n) }
      : { modo: 'prueba', proveedor: 'Simulado' },
    correo: correoActivo()
      ? { modo: 'real', proveedor: `SMTP ${SMTP.host}:${SMTP.port}`, remitente: SMTP.from || SMTP.user, permitidos: [...SMTP.permitidos] }
      : { modo: 'prueba', proveedor: 'Simulado' },
  };
}

const listaAlertas = () => Object.entries(alertas).map(([clave, a]) => ({ clave, ...a }));

module.exports = { revisarProveedores, listaAlertas, localPhone, enviarWhatsApp, enviarCorreo, destinoReal, estadoProveedores, waActivo, correoActivo };
