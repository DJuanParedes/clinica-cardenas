/**
 * Caja y cuentas del paciente (v2.21.2): que todo lo cobrado cuadre y que no se cobre dos veces lo mismo.
 *  - En "Registrar cobro" aparecen todos los tratamientos en curso (realizados y pendientes de planes aceptados
 *    o no), con lo que falta de cada uno.
 *  - Un pago a cuenta se descuenta de lo pendiente: la caja propone y permite cobrar solo lo que falta.
 *  - El saldo del paciente, la caja del día (por medio de pago), el tablero y el reporte de ingresos cuadran.
 *  - Un cobro anulado no suma en la caja; un sobrepago se rechaza.
 * Solo local o en CI, nunca contra producción.
 * Uso: node caja-cuadre-e2e.js http://localhost:9081
 */
async function cajaCuadre(BASE) {
  const results = [];
  const j = async (m, u, b, t) => {
    const r = await fetch(BASE + u, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined });
    const x = await r.text(); try { return { s: r.status, b: JSON.parse(x) }; } catch { return { s: r.status, b: x }; }
  };
  const check = async (name, fn) => { try { results.push({ name, ok: true, detail: (await fn()) || '' }); } catch (e) { results.push({ name, ok: false, detail: String(e.message || e) }); } };
  const expect = (c, m) => { if (!c) throw new Error(m); };
  const login = async (u, pw = 'Clinica2026') => (await j('POST', '/api/auth/login', { username: u, password: pw })).b.token;
  const ad = await login('admin'), cj = await login('caja');
  const dni = () => String(Math.floor(70000000 + Math.random() * 9999999));
  const sum = (a) => a.reduce((s, x) => s + x, 0);

  const pat = (await j('POST', '/api/patients', { dataConsent: true, docType: 'DNI', docNumber: dni(), firstName: 'María', lastName: 'Cuadre Caja',
    birthDate: '1987-04-12', sex: 'F', phone: '9' + String(Math.floor(10000000 + Math.random() * 89999999)) }, ad)).b;
  await j('PATCH', `/api/patients/${pat.id}/notification-channel`, { channel: 'NINGUNO' }, ad);
  const plan = (await j('POST', `/api/patients/${pat.id}/plans`, { title: 'Cuadre de caja', items: [
    { procedureId: 1, price: 50 }, { procedureId: 8, tooth: 36, price: 180 }, { procedureId: 7, tooth: 46, price: 130 }] }, ad)).b;
  const [consulta, resina36, resina46] = plan.items.map((i) => i.id);
  const before = (await j('GET', '/api/cash/today', null, cj)).b;
  const account = async () => (await j('GET', `/api/cash/patients/${pat.id}/account`, null, cj)).b;
  const ob = (a, id) => a.obligations.find((o) => o.treatmentItemId === id);

  await check('Al cobrar aparecen los tratamientos del plan aunque aún no se realicen ni se acepte el presupuesto', async () => {
    const a = await account();
    expect(a.obligations.length === 3 && a.obligations.every((o) => o.toPay === o.price), JSON.stringify(a.obligations.map((o) => [o.status, o.toPay])));
    return '3 procedimientos para cobrar';
  });

  const pays = [];
  await check('Cobros de procedimientos realizados y un pago a cuenta', async () => {
    await j('POST', `/api/plans/${plan.plan.id}/accept`, { via: 'PRESENCIAL' }, ad);
    for (const id of [consulta, resina36]) {
      const e = await j('POST', `/api/plans/${plan.plan.id}/evolutions`, { itemId: id, notes: 'Realizado (prueba de caja)', markDone: true }, ad);
      expect(e.s === 200, 'evolución ' + e.s);
    }
    for (const [item, amount, method, reference] of [[consulta, 50, 'EFECTIVO', null], [resina36, 100, 'YAPE', 'YP-1'], [null, 50, 'EFECTIVO', null]]) {
      const r = await j('POST', '/api/cash/payments', { patientId: pat.id, treatmentItemId: item, amount, method, reference }, cj);
      expect(r.s === 201, 'cobro ' + r.s + ' ' + JSON.stringify(r.b).slice(0, 150));
      pays.push(r.b.payment);
    }
    const a = await account();
    expect(a.charges === 230 && a.credits === 200 && a.balance === 30, `cargos ${a.charges} abonos ${a.credits} saldo ${a.balance}`);
    return 'saldo S/ 30';
  });

  await check('El pago a cuenta se descuenta de lo pendiente: la caja propone cobrar S/ 30 y no S/ 80', async () => {
    const o = ob(await account(), resina36);
    expect(o.pending === 80 && o.coveredByCredit === 50 && o.toPay === 30, JSON.stringify(o));
    return 'pendiente 80 − 50 a cuenta = 30';
  });

  await check('No deja cobrar dos veces lo que ya cubre el pago a cuenta', async () => {
    const r = await j('POST', '/api/cash/payments', { patientId: pat.id, treatmentItemId: resina36, amount: 80, method: 'EFECTIVO' }, cj);
    expect(r.s === 409 && r.b.code === 'CUBIERTO_A_CUENTA', r.s + ' ' + r.b.code);
    const ok = await j('POST', '/api/cash/payments', { patientId: pat.id, treatmentItemId: resina36, amount: 30, method: 'EFECTIVO' }, cj);
    expect(ok.s === 201, 'cobro de lo que falta ' + ok.s);
    pays.push(ok.b.payment);
    const a = await account();
    expect(a.balance === 0 && ob(a, resina36).toPay === 0, 'saldo ' + a.balance);
    return 'rechazó S/ 80 y aceptó S/ 30; saldo 0';
  });

  await check('Lo facturado al cobrar no se vuelve a facturar (solo el saldo del procedimiento)', async () => {
    const b1 = await j('POST', `/api/cash/payments/${pays[1].id}/invoice`, {}, ad);
    expect(b1.s === 200 && b1.b.invoice, 'boleta del cobro parcial ' + b1.s);
    const items = (await j('GET', `/api/billing/patients/${pat.id}/billable-items`, null, ad)).b;
    const r36 = items.find((i) => i.treatmentItemId === resina36);
    expect(r36 && r36.price === 80 && r36.alreadyInvoiced === 100, 'facturable: ' + JSON.stringify(r36));
    const body = (amt) => ({ docType: '03', patientId: pat.id, customerDocType: '1', customerDocNumber: pat.docNumber, customerName: 'María Cuadre Caja',
      items: [{ description: 'Restauración con resina compuesta', quantity: 1, unitPrice: amt, treatmentItemId: resina36 }] });
    const dup = await j('POST', '/api/billing/invoices', body(180), ad);
    expect(dup.s === 409 && dup.b.code === 'ITEM_FACTURADO_PARCIAL', 'doble facturación ' + dup.s + ' ' + dup.b.code);
    const ok = await j('POST', '/api/billing/invoices', body(80), ad);
    expect(ok.s === 201 || ok.s === 200, 'saldo ' + ok.s + ' ' + JSON.stringify(ok.b).slice(0, 150));
    const again = await j('POST', `/api/cash/payments/${pays[3].id}/invoice`, {}, ad);
    expect(again.s === 200 && again.b.invoice === ok.b.invoice.fullNumber, 'el cobro de S/ 30 debía quedar en la boleta del saldo: ' + again.b.invoice);
    return `boleta ${b1.b.invoice} (S/ 100) + ${ok.b.invoice.fullNumber} (S/ 80) = S/ 180`;
  });

  await check('Sobrepago rechazado y cobro anulado fuera de la caja', async () => {
    const over = await j('POST', '/api/cash/payments', { patientId: pat.id, treatmentItemId: resina46, amount: 200, method: 'EFECTIVO' }, cj);
    expect(over.s === 409 && over.b.code === 'IMPORTE_EXCEDE', 'sobrepago ' + over.s);
    const extra = (await j('POST', '/api/cash/payments', { patientId: pat.id, treatmentItemId: resina46, amount: 40, method: 'EFECTIVO' }, cj)).b.payment;
    const v = await j('POST', `/api/cash/payments/${extra.id}/void`, { reason: 'Cobro duplicado (prueba)' }, ad);
    expect(v.s === 200 && v.b.status === 'ANULADO', 'anular ' + v.s);
    const a = await account();
    expect(a.credits === 230, 'el anulado sigue sumando: ' + a.credits);
    return 'anulado no cuenta';
  });

  await check('La caja del día, el tablero y el reporte de ingresos cuadran con los cobros', async () => {
    const after = (await j('GET', '/api/cash/today', null, cj)).b;
    const added = sum(pays.map((p) => p.amount));
    expect(Math.abs(after.income - before.income - added) < 0.001, `caja +${after.income - before.income}, cobros ${added}`);
    const byM = (r, m) => (r.byMethod.find((x) => x.method === m) || { income: 0 }).income;
    expect(byM(after, 'EFECTIVO') - byM(before, 'EFECTIVO') === 130 && byM(after, 'YAPE') - byM(before, 'YAPE') === 100, 'por medio de pago');
    const today = after.to;
    const cl = (await j('GET', `/api/cash/closing?date=${today}`, null, cj)).b;
    const ef = cl.methods.find((m) => m.method === 'EFECTIVO');
    expect(Math.abs(ef.expected - (cl.openingFloat + ef.income - ef.outgo)) < 0.001, 'efectivo esperado');
    const dash = (await j('GET', '/api/dashboard', null, ad)).b;
    expect(Math.abs(dash.collectedToday - after.income) < 0.001, `tablero ${dash.collectedToday} vs caja ${after.income}`);
    const inc = (await j('GET', `/api/reports/income?from=${today}&to=${today}`, null, ad)).b;
    expect(Math.abs(inc.total - after.income) < 0.001, `reporte ${inc.total} vs caja ${after.income}`);
    return `+S/ ${added} (efectivo 130, Yape 100)`;
  });

  return results;
}

module.exports = { cajaCuadre };

if (require.main === module) {
  const base = process.argv[2] || 'http://localhost:9081';
  cajaCuadre(base).then((rs) => {
    for (const r of rs) console.log(`${r.ok ? '✔' : '✘'} ${r.name}${r.detail ? ' — ' + r.detail : ''}`);
    const bad = rs.filter((r) => !r.ok).length;
    console.log(`\n${rs.length - bad}/${rs.length} correctas`);
    process.exit(bad ? 1 : 0);
  }).catch((e) => { console.error(e); process.exit(1); });
}
