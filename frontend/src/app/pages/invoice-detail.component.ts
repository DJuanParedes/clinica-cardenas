import { Component, Input, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../core/auth.service';
import { Api, InvoiceDetail } from '../core/api.service';
import { ToastService } from '../core/toast.service';
import { CUSTOMER_DOC, INVOICE_LABEL, INVOICE_TONE, apiError, dateTime, saveBlob, shortDate, soles } from '../core/format';
import { IconComponent } from '../shared/icon.component';
import { LogoComponent } from '../shared/logo.component';

import { OnlyDirective } from '../shared/only.directive';
/** HU-11 envío a SUNAT y HU-12 consulta / descarga del comprobante. */
@Component({
    selector: 'app-invoice-detail',
    imports: [OnlyDirective, RouterLink, FormsModule, IconComponent, LogoComponent],
    template: `
    <div class="page">
      <a class="back no-print" routerLink="/comprobantes"><app-icon name="chevronLeft" [size]="16" /> Comprobantes</a>
      @if (!d) {
        <div class="skeleton" style="height: 480px"></div>
      } @else {
        <div class="layout">
          <article class="doc" aria-label="Representación impresa del comprobante">
            <header class="dh">
              <div class="issuer">
                <app-logo [size]="64" />
                <div>
                  <div class="biz">{{ d.company.tradeName }}</div>
                  <div class="small">{{ d.company.businessName }}</div>
                  <div class="small muted">{{ d.company.address }}</div>
                  <div class="small muted">Instagram · clinicadentalcardenas</div>
                </div>
              </div>
              <div class="rucbox">
                <div class="strong">RUC {{ d.company.ruc }}</div>
                <div class="dtype">{{ d.invoice.docTypeLabel }}</div>
                <div class="strong tabular">{{ d.invoice.series }}-{{ pad(d.invoice.number) }}</div>
              </div>
            </header>

            <dl class="cust">
              <dt>Cliente</dt><dd>{{ d.invoice.customerName }}</dd>
              <dt>{{ docLabel(d.invoice.customerDocType) }}</dt><dd class="tabular">{{ d.invoice.customerDocNumber }}</dd>
              @if (d.invoice.customerAddress) { <dt>Dirección</dt><dd>{{ d.invoice.customerAddress }}</dd> }
              <dt>Fecha de emisión</dt><dd class="tabular">{{ date(d.invoice.issueDate) }} {{ d.invoice.issueTime.substring(0, 5) }}</dd>
              <dt>Moneda</dt><dd>Soles (PEN)</dd>
              <dt>Forma de pago</dt><dd>Contado</dd>
            </dl>

            <table class="table items">
              <thead><tr><th>Cant.</th><th>Descripción</th><th class="num">V. unit.</th><th class="num">P. unit.</th><th class="num">Importe</th></tr></thead>
              <tbody>
                @for (it of d.items; track it.id) {
                  <tr>
                    <td class="tabular">{{ it.quantity }}</td>
                    <td>{{ it.description }}</td>
                    <td class="num tabular">{{ fix(it.unitValue, 2) }}</td>
                    <td class="num tabular">{{ fix(it.unitPrice, 2) }}</td>
                    <td class="num tabular">{{ fix(it.lineTotal, 2) }}</td>
                  </tr>
                }
              </tbody>
            </table>

            <div class="foot">
              <div class="words">
                <div class="strong small">{{ d.amountInWords }}</div>
                @if (d.invoice.hash) { <div class="small muted">Resumen: <span class="tabular">{{ d.invoice.hash }}</span></div> }
                <div class="small muted">Representación impresa de la {{ d.invoice.docTypeLabel.toLowerCase() }}.</div>
              </div>
              <dl class="tot tabular">
                <dt>Op. gravada</dt><dd>{{ money(d.invoice.taxableAmount) }}</dd>
                <dt>IGV 18 %</dt><dd>{{ money(d.invoice.igvAmount) }}</dd>
                <dt class="t">Importe total</dt><dd class="t">{{ money(d.invoice.totalAmount) }}</dd>
              </dl>
            </div>
          </article>

          <aside class="side no-print">
            <section class="panel">
              <div class="panel-head"><h3>Estado ante SUNAT</h3><span class="tag" [class]="'tag ' + tone(d.invoice.status)">{{ label(d.invoice.status) }}</span></div>
              <div class="panel-body stack">
                @if (d.invoice.sunatDescription) {
                  <div class="notice" [class.teal]="d.invoice.status === 'ACEPTADO'" [class.amber]="d.invoice.status === 'OBSERVADO'" [class.gum]="d.invoice.status === 'RECHAZADO' || d.invoice.status === 'ERROR'">
                    <div><div class="strong small">Código {{ d.invoice.sunatCode ?? '—' }}</div><div class="small">{{ d.invoice.sunatDescription }}</div></div>
                  </div>
                } @else {
                  <p class="small muted">Generado, aún no enviado. El envío obtiene la constancia de recepción (CDR).</p>
                }
                @if (canSend) {
                  <button type="button" class="btn primary block" (click)="send()" [disabled]="sending">
                    @if (sending) { <span class="spin"></span> Enviando a SUNAT… } @else { <app-icon name="send" [size]="16" /> {{ d.invoice.status === 'ERROR' ? 'Reintentar envío' : 'Enviar a SUNAT' }} }
                  </button>
                }
                @if (d.invoice.status !== 'GENERADO') {
                  <button type="button" class="btn block" (click)="checkStatus()" [disabled]="checking || sending">
                    @if (checking) { <span class="spin"></span> Consultando… } @else { <app-icon name="search" [size]="16" /> Consultar estado en SUNAT }
                  </button>
                }
                @if (asAny(d).reference) {
                  <p class="small">Anula a <a [routerLink]="['/comprobantes', asAny(d).reference.id]">{{ asAny(d).reference.fullNumber }}</a> · {{ asAny(d).noteLabel }}: {{ asAny(d.invoice).noteReason }}</p>
                }
                @for (n of asAny(d).creditNotes || []; track n.id) {
                  <p class="small">Nota de crédito <a [routerLink]="['/comprobantes', n.id]">{{ n.fullNumber }}</a> · {{ label(n.status) }}</p>
                }
                @if ((d.invoice.status === 'ACEPTADO' || d.invoice.status === 'OBSERVADO') && d.invoice.docType !== '07' && !(asAny(d).creditNotes || []).length) {
                  @if (!ncOpen) { <button type="button" class="btn block danger-outline" (click)="ncOpen = true">Anular con nota de crédito</button> }
                  @else {
                    <div class="nc stack">
                      <label class="small strong" for="ncc">Motivo (SUNAT)</label>
                      <select id="ncc" class="input" [(ngModel)]="nc.code">
                        <option value="01">01 · Anulación de la operación</option>
                        @if (d.invoice.docType === '01') { <option value="02">02 · Anulación por error en el RUC</option> }
                        <option value="06">06 · Devolución total</option>
                      </select>
                      <textarea class="input" rows="2" [(ngModel)]="nc.reason" maxlength="250" appOnly="text" placeholder="Describe el motivo (ej. se emitió a nombre de otra persona)"></textarea>
                      <p class="muted small">Se emite y envía a SUNAT una nota de crédito por el total. Al aceptarse, este comprobante queda anulado y sus procedimientos y cobros quedan libres para corregirse.</p>
                      <div class="row"><button class="btn sm" type="button" (click)="ncOpen = false">Cancelar</button>
                        <button class="btn sm primary" type="button" (click)="emitNc()" [disabled]="ncBusy || nc.reason.trim().length < 5">{{ ncBusy ? 'Enviando…' : 'Emitir nota de crédito' }}</button></div>
                    </div>
                  }
                }
                @if (d.invoice.status === 'RECHAZADO') {
                  <a class="btn block" routerLink="/comprobantes/nuevo" [queryParams]="{ paciente: $safeNavigationMigration(d.patient?.id) }">Emitir comprobante corregido</a>
                }
                <div class="row wrap">
                  <button type="button" class="btn sm" (click)="print()"><app-icon name="print" [size]="15" /> Imprimir</button>
                  <button type="button" class="btn sm" (click)="pdf()"><app-icon name="download" [size]="15" /> PDF</button>
                  <button type="button" class="btn sm" (click)="mailOpen = !mailOpen" [disabled]="d.invoice.status === 'RECHAZADO'"><app-icon name="send" [size]="15" /> Enviar por correo</button>
                </div>
                @if (mailOpen) {
                  <form class="mail" (ngSubmit)="mail()">
                    <label class="small" for="ml">Correo del cliente</label>
                    <input id="ml" class="input" type="email" name="ml" [(ngModel)]="mailTo" placeholder="cliente@correo.com" appOnly="email" maxlength="120" />
                    <button class="btn primary sm" type="submit" [disabled]="mailing">{{ mailing ? 'Enviando…' : 'Enviar comprobante' }}</button>
                    <p class="muted small">Se envía la representación impresa y el XML firmado adjunto (validez ante SUNAT).</p>
                  </form>
                }
                @if (isAdmin) {
                  <details class="tech small"><summary>Archivos técnicos SUNAT</summary>
                    <div class="row wrap">
                      <button type="button" class="btn sm" (click)="xml()"><app-icon name="download" [size]="15" /> XML</button>
                      <button type="button" class="btn sm" (click)="cdr()" [disabled]="!d.invoice.hasCdr"><app-icon name="download" [size]="15" /> CDR</button>
                    </div>
                  </details>
                }
              </div>
            </section>

            <section class="panel">
              <div class="panel-head"><h3>Envíos</h3><span class="muted small">{{ d.submissions.length }}</span></div>
              <ul class="subs">
                @for (s of d.submissions; track s.id) {
                  <li>
                    <div class="spread"><span class="tag" [class]="'tag ' + tone(s.status)">{{ label(s.status) }}</span><span class="muted small tabular">{{ s.durationMs }} ms</span></div>
                    <div class="small">{{ s.responseDescription }}</div>
                    <div class="muted small">{{ dt(s.attemptAt) }} · {{ s.createdBy }} · entorno {{ s.environment.toLowerCase() }}</div>
                  </li>
                } @empty { <li class="muted small">Sin envíos todavía.</li> }
              </ul>
            </section>

            <section class="panel">
              <div class="panel-body small">
                <dl class="kv">
                  <dt>Emitido por</dt><dd>{{ d.invoice.createdBy }}</dd>
                  <dt>Generado</dt><dd>{{ dt(d.invoice.createdAt) }}</dd>
                  @if (d.patient) { <dt>Paciente</dt><dd><a [routerLink]="['/pacientes', d.patient.id]">{{ d.patient.fullName }}</a></dd> }
                </dl>
              </div>
            </section>
          </aside>
        </div>
      }
    </div>
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [`
    .nc { border: 1px solid #f0c9c4; border-radius: 8px; padding: 10px; margin: 8px 0; }
    .danger-outline { color: #b42318; border-color: #f0c9c4; }
    .mail { display: grid; gap: 6px; margin-top: 8px; padding: 10px; border: 1px solid var(--line); border-radius: 12px; }
    .tech { margin-top: 8px; } .tech summary { cursor: pointer; color: var(--ink-3); }
    @media print { .mail, .tech { display: none !important; } }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 18px; align-items: start; }
    .doc { background: #fff; border: 1px solid var(--line); border-radius: var(--radius); padding: 32px 36px; }
    .dh { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 16px 24px; padding-bottom: 20px; border-bottom: 3px solid var(--brand); }
    .issuer { display: flex; gap: 14px; align-items: center; min-width: 0; flex: 1 1 240px; }
    .biz { font-family: var(--font-display); font-size: var(--step-2); font-weight: 900; letter-spacing: -.01em; }
    .rucbox { border: 2px solid var(--brand); border-radius: 8px; padding: 12px 18px; text-align: center; flex: 0 1 230px; min-width: 200px; box-sizing: border-box; }
    .dtype { font-size: 12px; font-weight: 700; margin: 4px 0; text-transform: uppercase; letter-spacing: .04em; }
    .cust { display: grid; grid-template-columns: 130px 1fr; gap: 6px 14px; margin: 20px 0; font-size: var(--step--1); }
    .cust dt { color: var(--muted); }
    .cust dd { margin: 0; font-weight: 600; }
    .items th { background: var(--surface-2); }
    .foot { display: flex; justify-content: space-between; gap: 24px; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--line); }
    .words { display: flex; flex-direction: column; gap: 6px; max-width: 60%; }
    .tot { display: grid; grid-template-columns: auto auto; gap: 6px 22px; margin: 0; font-size: var(--step--1); }
    .tot dt { color: var(--muted); }
    .tot dd { margin: 0; text-align: right; }
    .tot .t { font-size: var(--step-1); font-weight: 700; color: var(--ink); }
    .side { display: flex; flex-direction: column; gap: 16px; position: sticky; top: 20px; }
    .subs { list-style: none; margin: 0; padding: 0; }
    .subs li { padding: 12px 18px; border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 4px; }
    .subs li:last-child { border-bottom: 0; }
    .kv { grid-template-columns: 100px 1fr; }
    @media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } .side { position: static; } .doc { padding: 20px; } .dh { flex-direction: column; } .words { max-width: none; } .foot { flex-direction: column; } }
    @media print { .layout { display: block; } .doc { border: 0; padding: 0; } }
  `]
})
export class InvoiceDetailComponent implements OnInit {
  private api = inject(Api);
  private toast = inject(ToastService);
  private authSvc = inject(AuthService);

  @Input() id!: string;

  d: InvoiceDetail | null = null;
  sending = false;
  checking = false;

  ngOnInit() { this.api.invoice(+this.id).subscribe((d) => (this.d = d)); }

  get canSend(): boolean { return !!this.d && ['GENERADO', 'ERROR'].includes(this.d.invoice.status); }

  send() {
    this.sending = true;
    this.api.sendInvoice(+this.id).subscribe({
      next: (d) => {
        this.d = d;
        this.sending = false;
        if (d.invoice.status === 'ACEPTADO' || d.invoice.status === 'OBSERVADO') this.toast.ok(`${d.invoice.series}-${d.invoice.number} aceptado por SUNAT.`);
        else this.toast.warn(d.invoice.sunatDescription || 'SUNAT no aceptó el comprobante.');
      },
      error: (e) => { this.sending = false; this.toast.error(apiError(e).message); },
    });
  }

  checkStatus() {
    this.checking = true;
    this.api.invoiceStatus(+this.id).subscribe({
      next: (d) => {
        this.d = d;
        this.checking = false;
        this.toast.ok(d.statusMessage || 'Estado actualizado.');
      },
      error: (e) => { this.checking = false; this.toast.error(apiError(e).message); },
    });
  }

  private file(kind: 'xml' | 'cdr') {
    const inv = this.d!.invoice;
    const name = `${kind === 'cdr' ? 'R-' : ''}${this.d!.company.ruc}-${inv.docType}-${inv.series}-${inv.number}.xml`;
    this.api.download(`/api/billing/invoices/${inv.id}/${kind}`).subscribe({
      next: (b) => saveBlob(b, name),
      error: () => this.toast.error('No se pudo descargar el archivo.'),
    });
  }
  mailOpen = false;
  mailTo = '';
  mailing = false;
  get isAdmin() { return this.authSvc.user()?.role === 'ADMIN'; }
  mail() {
    this.mailing = true;
    this.api.emailInvoice(+this.id, this.mailTo).subscribe({
      next: (r: any) => { this.mailing = false; this.mailOpen = false; r.simulated ? this.toast.warn(r.message) : this.toast.ok(r.message); },
      error: (e) => { this.mailing = false; this.toast.error(apiError(e).message); },
    });
  }
  pdf() {
    const inv = this.d!.invoice;
    this.api.download(`/api/billing/invoices/${inv.id}/pdf`).subscribe({ next: (b) => saveBlob(b, `${inv.series}-${inv.number}.pdf`), error: () => this.toast.error('No se pudo generar el PDF.') });
  }
  xml() { this.file('xml'); }
  cdr() { this.file('cdr'); }
  print() { window.print(); }

  pad(n: number) { return String(n).padStart(8, '0'); }
  fix(v: number, n: number) { return Number(v).toFixed(n); }
  docLabel(c: string) { return CUSTOMER_DOC[c] || 'Documento'; }
  asAny(x: any) { return x; }
  ncOpen = false;
  ncBusy = false;
  nc = { code: '01', reason: '' };
  emitNc() {
    if (!this.d) return;
    this.ncBusy = true;
    this.api.creditNote(this.d.invoice.id, this.nc.code, this.nc.reason).subscribe({
      next: (r: any) => {
        this.ncBusy = false; this.ncOpen = false;
        const st = r?.invoice?.status;
        if (st === 'ACEPTADO' || st === 'OBSERVADO') this.toast.ok('Nota de crédito ' + r.invoice.series + '-' + r.invoice.number + ' aceptada. Comprobante anulado.');
        else this.toast.warn('La nota de crédito quedó ' + this.label(st) + '. Revísala en su detalle.');
        this.ngOnInit();
      },
      error: (e) => { this.ncBusy = false; this.toast.error(apiError(e).message); },
    });
  }
  label(s: string) { return INVOICE_LABEL[s] || s; }
  tone(s: string) { return INVOICE_TONE[s] || 'grey'; }
  money = soles;
  date = shortDate;
  dt = dateTime;
}
