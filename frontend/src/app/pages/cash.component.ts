import { DeleteButtonComponent } from '../shared/delete-button.component';
import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, CashReport } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { CATEGORY_LABEL, METHOD_LABEL, apiError, hhmm, isoDate, longDay, soles } from '../core/format';
import { IconComponent } from '../shared/icon.component';
import { PagerComponent, filterRows, pageOf } from '../shared/pager.component';
import { TableSearchComponent } from '../shared/table-search.component';
import { ModalComponent } from '../shared/modal.component';

import { OnlyDirective } from '../shared/only.directive';
/** Caja del día: cobros (HU-13) y egresos (HU-15) del turno. */
@Component({
    selector: 'app-cash',
    imports: [OnlyDirective, DeleteButtonComponent, FormsModule, RouterLink, IconComponent, ModalComponent, PagerComponent, TableSearchComponent],
    template: `
    <div class="page">
      <div class="page-head">
        <div>
          <p class="muted">{{ dayLabel }}</p>
          <h1>{{ isToday ? 'Caja del día' : 'Historial de caja' }}</h1>
          <div class="row hist">
            <button class="btn sm ghost" type="button" (click)="shift(-1)" aria-label="Día anterior"><app-icon name="chevronLeft" [size]="16" /></button>
            <input class="input" type="date" [max]="todayIso" [(ngModel)]="day" (ngModelChange)="load()" aria-label="Ver la caja de otro día" />
            <button class="btn sm ghost" type="button" (click)="shift(1)" [disabled]="isToday" aria-label="Día siguiente"><app-icon name="chevronRight" [size]="16" /></button>
            @if (!isToday) { <button class="btn sm" type="button" (click)="day = todayIso; load()">Volver a hoy</button> }
          </div>
        </div>
        <div class="actions">
          @if (auth.can('CAJA_REPORTE')) { <a class="btn" routerLink="/caja/reporte"><app-icon name="chart" [size]="16" /> Flujo por período</a> }
          @if (auth.can('CAJA_CIERRE')) { <a class="btn" routerLink="/caja/cierre" [queryParams]="{ fecha: day }"><app-icon name="check" [size]="16" /> Cuadre y cierre</a> }
          @if (auth.can('CAJA_EGRESOS')) { <button class="btn" type="button" (click)="openExpense()"><app-icon name="arrowDown" [size]="16" /> Registrar egreso</button> }
          @if (auth.can('CAJA_COBRAR')) { <a class="btn primary" routerLink="/caja/cobro"><app-icon name="wallet" [size]="16" /> Registrar cobro</a> }
        </div>
      </div>

      @if (!r) {
        <div class="skeleton" style="height: 96px; margin-bottom: 16px"></div>
        <div class="skeleton" style="height: 320px"></div>
      } @else {
        <section class="figures panel" aria-label="Resumen de caja de hoy">
          <div class="fig"><span class="v tabular in">{{ money(r.income) }}</span><span class="l">cobrado {{ isToday ? 'hoy' : 'ese día' }}</span><span class="meta">{{ r.incomeCount }} cobros</span></div>
          <div class="fig"><span class="v tabular out">{{ money(r.outgo) }}</span><span class="l">egresos {{ isToday ? 'de hoy' : 'del día' }}</span><span class="meta">{{ r.outgoCount }} registros</span></div>
          <div class="fig"><span class="v tabular">{{ money(r.net) }}</span><span class="l">saldo del día</span><span class="meta">ingresos menos egresos</span></div>
          <div class="fig">
            <span class="v tabular">{{ money(cashInHand) }}</span><span class="l">efectivo en caja</span>
            <span class="meta">cobros en efectivo menos egresos en efectivo</span>
          </div>
        </section>

        <div class="board">
          <section class="panel">
            <div class="panel-head"><h3>Movimientos de hoy</h3><span class="muted small">{{ r.detail.length }}</span></div>
            @if (r.detail.length === 0) {
              <div class="empty"><h3>Aún no hay movimientos hoy</h3><p>Los cobros y egresos aparecerán aquí al registrarse.</p>
                @if (auth.can('CAJA_COBRAR')) { <a class="btn primary" routerLink="/caja/cobro">Registrar el primer cobro</a> }</div>
            } @else {
              <app-table-search [(q)]="qDet" (qChange)="pgDet = 1" placeholder="Buscar concepto, paciente o medio" [total]="(r.detail || []).length" [shown]="filterRows(r.detail, qDet).length" />
              <table class="table">
                <thead><tr><th>Hora</th><th>Concepto</th><th>Medio</th><th class="right">Importe</th><th></th></tr></thead>
                <tbody>
                  @for (d of pageOf(filterRows(r.detail, qDet), pgDet); track d.type + d.id) {
                    <tr>
                      <td class="tabular muted">{{ d.type === 'INGRESO' ? hhmm(d.date) : '—' }}</td>
                      <td>
                        <div class="strong">{{ d.concept }}</div>
                        <div class="muted small">
                          @if (d.type === 'INGRESO') { <a [routerLink]="['/pacientes', d.patientId]" [queryParams]="{ tab: 'cuenta' }">{{ d.party }}</a> }
                          @else { {{ cat(d.category) }}{{ d.party ? ' · ' + d.party : '' }} }
                          · {{ d.user }}
                        </div>
                      </td>
                      <td>{{ method(d.method) }}@if (d.reference) { <div class="muted small">op. {{ d.reference }}</div> }</td>
                      <td class="right tabular strong" [class.in]="d.type === 'INGRESO'" [class.out]="d.type === 'EGRESO'">
                        {{ d.type === 'EGRESO' ? '−' : '+' }} {{ money(d.amount) }}
                      </td>
                      <td class="right">
                        @if ((d.type === 'INGRESO' && auth.can('CAJA_COBRAR')) || (d.type === 'EGRESO' && auth.can('CAJA_EGRESOS'))) {
                          @if (d.type === 'EGRESO') { <button class="btn sm ghost" type="button" (click)="editExpense(d)" title="Editar"><app-icon name="edit" [size]="14" /></button> }
                          <button class="btn sm ghost" type="button" (click)="askVoid(d)" title="Anular"><app-icon name="x" [size]="14" /></button>
                        }
                        @if (d.type === 'EGRESO') { <app-delete-button entity="expenses" [recordId]="d.id" what="Egreso" [iconOnly]="true" [ghost]="true" (deleted)="load()" /> }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
<app-pager [total]="filterRows(r.detail, qDet).length" [page]="pgDet" (pageChange)="pgDet = $event" />
            }
          </section>

          <section class="panel">
            <div class="panel-head"><h3>Por medio de pago</h3></div>
            <div class="panel-body">
              @if (r.byMethod.length === 0) { <p class="muted small">Sin movimientos.</p> }
              <ul class="methods">
                @for (mm of r.byMethod; track mm.method) {
                  <li>
                    <span class="strong">{{ mm.label }}</span>
                    <span class="tabular in">+ {{ money(mm.income) }}</span>
                    @if (mm.outgo > 0) { <span class="tabular out">− {{ money(mm.outgo) }}</span> }
                  </li>
                }
              </ul>
              @if (r.voided) { <p class="muted small">{{ r.voided }} movimiento(s) anulado(s) no se suman.</p> }
            </div>
          </section>
        </div>
      }
    </div>

    <app-modal [open]="expenseOpen" [title]="editingId ? 'Editar egreso' : 'Registrar egreso'" subtitle="Pagos a proveedores, servicios, insumos u otros gastos" [width]="600" (close)="expenseOpen = false">
      <form class="grid cols-2" (ngSubmit)="saveExpense()">
        <div class="field">
          <label class="req" for="ed">Fecha</label>
          <input id="ed" name="ed" type="date" class="input" [class.invalid]="e['expenseDate']" [(ngModel)]="x.expenseDate" [max]="todayIso" (change)="loadCashAvailable()" />
          @if (e['expenseDate']) { <span class="err">{{ e['expenseDate'] }}</span> }
        </div>
        <div class="field">
          <label class="req" for="ec">Categoría</label>
          <select id="ec" name="ec" class="input" [class.invalid]="e['category']" [(ngModel)]="x.category">
            <option value="">Seleccionar…</option>
            @for (c of categories; track c) { <option [value]="c">{{ cat(c) }}</option> }
          </select>
          @if (e['category']) { <span class="err">{{ e['category'] }}</span> }
        </div>
        <div class="field span-2">
          <label class="req" for="eco">Concepto</label>
          <input id="eco" name="eco" class="input" [class.invalid]="e['concept']" [(ngModel)]="x.concept" placeholder="Ej. compra de anestésicos y guantes" appOnly="text" maxlength="200" />
          @if (e['concept']) { <span class="err">{{ e['concept'] }}</span> }
        </div>
        <div class="field">
          <label class="req" for="ea">Importe (S/)</label>
          <input id="ea" name="ea" type="number" min="0" step="0.01" class="input tabular" [class.invalid]="e['amount']" [(ngModel)]="x.amount" appOnly="decimal" />
          @if (e['amount']) { <span class="err">{{ e['amount'] }}</span> }
        </div>
        <div class="field">
          <label class="req" for="em">Pagado con</label>
          <select id="em" name="em" class="input" [class.invalid]="e['method']" [(ngModel)]="x.method">
            <option value="">Seleccionar…</option>
            @for (mt of methods; track mt) { <option [value]="mt">{{ method(mt) }}</option> }
          </select>
          @if (x.method === 'EFECTIVO' && cashAvailable !== null) {
            @if (cashShort()) { <span class="err">En caja debería haber S/ {{ cashAvailable.toFixed(2) }} en efectivo: este egreso deja la caja en negativo. Revisa el importe o regístralo con otro medio.</span> }
            @else { <span class="hint">Efectivo esperado en caja: S/ {{ cashAvailable.toFixed(2) }}</span> }
          }
        </div>
        <div class="field">
          <label for="es">Proveedor</label>
          <input id="es" name="es" class="input" [(ngModel)]="x.supplier" appOnly="text" maxlength="200" />
        </div>
        <div class="field">
          <label for="er">N.° de comprobante u operación</label>
          <input id="er" name="er" class="input" [(ngModel)]="x.reference" appOnly="text" maxlength="200" />
        </div>
      </form>
      <ng-container modal-actions>
        <button class="btn" type="button" (click)="expenseOpen = false">Cancelar</button>
        <button class="btn primary" type="button" (click)="saveExpense()" [disabled]="busy">{{ editingId ? 'Guardar cambios' : 'Registrar egreso' }}</button>
      </ng-container>
    </app-modal>

    <app-modal [open]="!!voiding" title="Anular movimiento" [subtitle]="voiding ? voiding.concept + ' · ' + money(voiding.amount) : ''" (close)="voiding = null">
      <div class="field">
        <label class="req" for="vr">Motivo de la anulación</label>
        <input id="vr" class="input" [(ngModel)]="voidReason" placeholder="Ej. se registró dos veces" appOnly="text" maxlength="200" />
        <span class="hint">El movimiento queda en el historial como anulado y no se suma en caja.</span>
      </div>
      <ng-container modal-actions>
        <button class="btn" type="button" (click)="voiding = null">Volver</button>
        <button class="btn danger" type="button" (click)="confirmVoid()" [disabled]="voidReason.trim().length < 5 || busy">Anular</button>
      </ng-container>
    </app-modal>
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [`
    .hist { gap: 6px; margin-top: 6px; } .hist .input { width: 170px; }
    .figures { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom: 18px; }
    .fig { display: flex; flex-direction: column; padding: 18px 22px; border-right: 1px solid var(--line); }
    .fig:last-child { border-right: 0; }
    .fig .v { font-size: var(--step-2); font-weight: 800; letter-spacing: -.02em; line-height: 1.15; }
    .fig .l { font-weight: 700; color: var(--ink-2); font-size: var(--step--1); margin-top: 2px; }
    .fig .meta { font-size: 12px; color: var(--muted); margin-top: 6px; }
    .in { color: var(--green); }
    .out { color: var(--gum); }
    .board { display: grid; grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr); gap: 18px; align-items: start; }
    .methods { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
    .methods li { display: flex; gap: 10px; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px solid var(--line); }
    .methods li:last-child { border-bottom: 0; }
    @media (max-width: 1100px) { .board { grid-template-columns: 1fr; } }
    @media (max-width: 720px) { .figures { grid-template-columns: 1fr 1fr; } .fig:nth-child(2) { border-right: 0; } .fig:nth-child(-n+2) { border-bottom: 1px solid var(--line); } }
  `]
})
export class CashComponent implements OnInit {
  filterRows = filterRows;
  qDet = '';
  pageOf = pageOf;
  pgDet = 1;
  private api = inject(Api);
  private toast = inject(ToastService);
  auth = inject(AuthService);

  r: CashReport | null = null;
  today = longDay(isoDate());
  todayIso = isoDate();
  methods = ['EFECTIVO', 'YAPE', 'PLIN', 'TARJETA', 'TRANSFERENCIA'];
  categories = ['INSUMOS', 'LABORATORIO', 'ALQUILER', 'SERVICIOS', 'PLANILLA', 'MANTENIMIENTO', 'MARKETING', 'IMPUESTOS', 'OTROS'];

  expenseOpen = false;
  x: any = {};
  e: Record<string, string> = {};
  busy = false;
  voiding: any = null;
  voidReason = '';

  ngOnInit() { this.load(); }

  day = isoDate();
  get isToday() { return this.day === this.todayIso; }
  get dayLabel() { return longDay(this.day || this.todayIso); }
  shift(n: number) {
    const d = new Date(this.day + 'T12:00:00'); d.setDate(d.getDate() + n);
    const iso = isoDate(d);
    if (iso > this.todayIso) return;
    this.day = iso; this.load();
  }
  load() {
    this.r = null;
    (this.isToday ? this.api.cashToday() : this.api.cashDay(this.day)).subscribe({ next: (r) => (this.r = r), error: (e) => this.toast.error(apiError(e).message) });
  }

  get cashInHand(): number {
    const c = this.r?.byMethod.find((m) => m.method === 'EFECTIVO');
    return c ? c.net : 0;
  }

  editingId: number | null = null;

  editExpense(d: any) {
    this.editingId = d.id;
    this.x = { expenseDate: String(d.date || '').slice(0, 10) || isoDate(), category: d.category || '', concept: d.concept || '', amount: d.amount,
      method: d.method || '', supplier: d.party || '', reference: d.reference || '' };
    this.e = {};
    this.expenseOpen = true;
    this.loadCashAvailable(Number(d.method === 'EFECTIVO' ? d.amount : 0));
  }

  /** v2.20: efectivo que debería haber en caja ese día (fondo + cobros − egresos en efectivo), para avisar antes de dejarla en negativo. */
  cashAvailable: number | null = null;
  loadCashAvailable(own = 0) {
    this.cashAvailable = null;
    const day = String(this.x?.expenseDate || isoDate()).slice(0, 10);
    this.api.cashClosing(day).subscribe({
      next: (r) => {
        const ef = (r?.methods || []).find((m: any) => m.method === 'EFECTIVO');
        this.cashAvailable = ef ? Number(ef.expected) + own : null;
      },
      error: () => (this.cashAvailable = null),
    });
  }
  cashShort() { return this.cashAvailable !== null && Number(this.x?.amount || 0) > this.cashAvailable + 0.001; }

  openExpense() {
    this.editingId = null;
    this.x = { expenseDate: isoDate(), category: '', concept: '', amount: null, method: '', supplier: '', reference: '' };
    this.e = {};
    this.expenseOpen = true;
    this.loadCashAvailable();
  }

  saveExpense() {
    this.busy = true;
    const call = this.editingId ? this.api.updateExpense(this.editingId, this.x) : this.api.addExpense(this.x);
    call.subscribe({
      next: () => { this.busy = false; this.expenseOpen = false; this.toast.ok(this.editingId ? 'Egreso actualizado.' : 'Egreso registrado.'); this.editingId = null; this.load(); },
      error: (err) => { this.busy = false; const a = apiError(err); this.e = a.fields || {}; this.toast.error(a.message); },
    });
  }

  askVoid(d: any) { this.voiding = d; this.voidReason = ''; }

  confirmVoid() {
    const d = this.voiding;
    this.busy = true;
    const call = d.type === 'INGRESO' ? this.api.voidPayment(d.id, this.voidReason) : this.api.voidExpense(d.id, this.voidReason);
    call.subscribe({
      next: () => { this.busy = false; this.voiding = null; this.toast.ok('Movimiento anulado.'); this.load(); },
      error: (err) => { this.busy = false; this.toast.error(apiError(err).message); },
    });
  }

  money = soles;
  hhmm = hhmm;
  method(m: string) { return METHOD_LABEL[m] || m; }
  cat(c?: string) { return c ? CATEGORY_LABEL[c] || c : ''; }
}
