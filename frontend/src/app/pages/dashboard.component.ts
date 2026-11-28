import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Appointment } from '../core/models';
import { STATUS_LABEL, STATUS_TONE, apiError, hhmm, initials, isoDate, longDay, soles } from '../core/format';
import { IconComponent } from '../shared/icon.component';

@Component({
    selector: 'app-dashboard',
    imports: [RouterLink, IconComponent, FormsModule],
    template: `
    <div class="page">
      <div class="page-head">
        <div>
          <p class="muted">{{ today }}</p>
          <h1>{{ greeting }}, {{ firstName }}</h1>
        </div>
        <div class="actions">
          @if (auth.can('PACIENTES_EDITAR')) {
            <a class="btn" routerLink="/pacientes/nuevo"><app-icon name="patient" [size]="16" /> Registrar paciente</a>
          }
          @if (auth.can('CITAS_GESTIONAR')) {
            <a class="btn primary" routerLink="/citas/nueva"><app-icon name="plus" [size]="16" /> Nueva cita</a>
          }
          @if (auth.can('COMPROBANTES') && !auth.can('CITAS_GESTIONAR')) {
            <a class="btn" routerLink="/comprobantes/nuevo"><app-icon name="receipt" [size]="16" /> Emitir comprobante</a>
          }
          @if (auth.can('CAJA_COBRAR') && !auth.can('CITAS_GESTIONAR')) {
            <a class="btn primary" routerLink="/caja/cobro"><app-icon name="wallet" [size]="16" /> Registrar cobro</a>
          }
          @if (auth.can('REPORTES') && !auth.can('CITAS_GESTIONAR')) {
            <a class="btn primary" routerLink="/reportes"><app-icon name="chart" [size]="16" /> Ver indicadores</a>
          }
        </div>
      </div>

      @if (!data) {
        <div class="skeleton" style="height: 92px; margin-bottom: 16px"></div>
        <div class="skeleton" style="height: 320px"></div>
      } @else {
        @if (ts && (ts.mineOverdue || ts.mineToday)) {
          <a class="task-strip" routerLink="/tareas" [class.hot]="ts.mineOverdue">
            <app-icon name="checks" [size]="18" />
            <span><strong>{{ ts.mineToday }} tarea{{ ts.mineToday === 1 ? '' : 's' }} para hoy</strong>{{ ts.mineOverdue ? ' · ' + ts.mineOverdue + ' vencida' + (ts.mineOverdue === 1 ? '' : 's') : '' }}{{ ts.unassigned ? ' · ' + ts.unassigned + ' sin asignar' : '' }}</span>
            <span class="go">Ver mis tareas →</span>
          </a>
        }
        @if (unc?.total && canCall) {
          <section class="panel unc" [class.hot]="unc.overdue" aria-label="Citas por confirmar">
            <div class="panel-head"><h3><app-icon name="phone" [size]="16" /> Citas sin confirmar (próximas 24 h)</h3>
              <span class="small">@if (unc.overdue) { <strong class="hotx">{{ unc.overdue }} ya no pueden confirmar: llama al paciente</strong> } @else { {{ unc.total }} esperando confirmación }</span></div>
            <table class="table">
              <tbody>
                @for (a of unc.items.slice(0, 8); track a.id) {
                  <tr>
                    <td class="nowrap tabular">{{ when(a.startAt) }}<div class="muted small">{{ a.dentist }}</div></td>
                    <td><a [routerLink]="['/pacientes', a.patientId]">{{ a.patient }}</a> <a class="small" [href]="'tel:' + a.phone">{{ a.phone }}</a>
                      <div class="muted small">{{ a.reason }}{{ a.callNote ? ' · última llamada: ' + a.callNote : '' }}</div></td>
                    <td>@if (a.overdue) { <span class="tag gum">Plazo vencido</span> } @else { <span class="tag amber">Puede confirmar hasta {{ hm(a.deadline) }}</span> }</td>
                    <td class="right nowrap">
                      <button class="btn sm primary" type="button" (click)="call(a, 'CONFIRMADA')">Confirmó</button>
                      <button class="btn sm" type="button" (click)="call(a, 'NO_CONTESTA')">No contesta</button>
                      <button class="btn sm ghost" type="button" (click)="call(a, 'REPROGRAMAR')">Pide cambio</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </section>
        }
        <section class="figures panel" aria-label="Resumen del día">
          <div class="fig">
            <span class="v tabular">{{ data.appointmentsToday }}</span>
            <span class="l">{{ data.scopedToDentist ? 'tus citas hoy' : 'citas hoy' }}</span>
            <span class="meta">{{ data.statusCounts.ATENDIDA }} atendidas · {{ data.statusCounts.CANCELADA + data.statusCounts.NO_ASISTIO }} canceladas</span>
          </div>
          <div class="fig">
            <span class="v tabular">{{ data.waiting.length }}</span>
            <span class="l">en sala de espera</span>
            <span class="meta">o en atención ahora</span>
          </div>
          @if (auth.can('CAJA_COBRAR', 'CAJA_REPORTE', 'REPORTES')) {
            <div class="fig">
              <span class="v tabular">{{ money(data.collectedToday) }}</span>
              <span class="l">cobrado hoy</span>
              <span class="meta">{{ money(data.collectedMonth) }} en el mes · {{ money(data.receivable) }} por cobrar</span>
            </div>
            <div class="fig">
              <span class="v tabular" [class.warn]="data.pendingSunat > 0">{{ data.pendingSunat }}</span>
              <span class="l">comprobantes sin enviar</span>
              @if (data.pendingSunat > 0 && auth.can('COMPROBANTES')) {
                <a class="meta" routerLink="/comprobantes" [queryParams]="{ status: 'GENERADO' }">Revisar envíos</a>
              } @else { <span class="meta">todo enviado a SUNAT</span> }
            </div>
          } @else {
            <div class="fig">
              <span class="v tabular">{{ data.patientsTotal }}</span>
              <span class="l">pacientes registrados</span>
              <span class="meta">{{ data.patientsThisMonth }} nuevos este mes</span>
            </div>
            <div class="fig">
              <span class="v tabular">{{ data.pendingTreatments }}</span>
              <span class="l">procedimientos por realizar</span>
              <span class="meta">en planes activos</span>
            </div>
          }
        </section>

        @if (alerts().length) {
          <section class="attn" aria-label="Pendientes de seguimiento">
            @for (a of alerts(); track a.text) {
              <a class="attn-item" [routerLink]="a.link" [class.warn]="a.warn"><app-icon [name]="a.icon" [size]="18" /><span>{{ a.text }}</span></a>
            }
          </section>
        }

        <div class="board">
          <section class="panel">
            <div class="panel-head">
              <h3>Próximas citas de hoy</h3>
              @if (auth.can('AGENDA_VER')) { <a routerLink="/agenda" class="small">Ver agenda completa</a> }
            </div>
            @if (data.upcoming.length === 0) {
              <div class="empty">
                <h3>No quedan citas por atender hoy</h3>
                <p>Las nuevas citas aparecerán aquí en orden de llegada.</p>
              </div>
            } @else {
              <ol class="timeline">
                @for (a of data.upcoming; track a.id) {
                  <li>
                    <span class="time tabular">{{ hhmm(a.startAt) }}</span>
                    <span class="bar" [style.background]="a.dentist.color"></span>
                    <div class="grow">
                      <a [routerLink]="['/pacientes', a.patient.id]" class="strong pname">{{ a.patient.fullName }}</a>
                      <div class="muted small">{{ a.reason }} · {{ a.dentist.fullName }} · {{ a.durationMin }} min</div>
                    </div>
                    <span class="tag" [class]="'tag ' + tone(a.status)">{{ label(a.status) }}</span>
                    @if (auth.can('CITAS_ESTADO')) {
                      <button type="button" class="btn sm" (click)="arrive(a)" [disabled]="busy === a.id">Registrar llegada</button>
                    }
                  </li>
                }
              </ol>
            }
          </section>

          <section class="panel">
            <div class="panel-head"><h3>Sala de espera</h3></div>
            @if (data.waiting.length === 0) {
              <div class="empty small"><p>Nadie esperando en este momento.</p></div>
            } @else {
              <ul class="waiting">
                @for (a of data.waiting; track a.id) {
                  <li>
                    <span class="avatar">{{ ini(a.patient.fullName) }}</span>
                    <div class="grow">
                      <div class="strong">{{ a.patient.fullName }}</div>
                      <div class="muted small">Cita {{ hhmm(a.startAt) }} · llegó {{ hhmm(a.arrivedAt) }}</div>
                    </div>
                    @if (a.status === 'EN_ESPERA' && auth.can('CITAS_ESTADO')) {
                      <button type="button" class="btn sm" (click)="move(a, 'EN_ATENCION')" [disabled]="busy === a.id">Pasar a atención</button>
                    } @else if (a.status === 'EN_ATENCION' && auth.can('CITAS_ESTADO')) {
                      <button type="button" class="btn sm" (click)="move(a, 'ATENDIDA')" [disabled]="busy === a.id">Marcar atendida</button>
                    } @else {
                      <span class="tag" [class]="'tag ' + tone(a.status)">{{ label(a.status) }}</span>
                    }
                  </li>
                }
              </ul>
            }
          </section>
        </div>
      }
    </div>
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [`
    .task-strip { display: flex; align-items: center; gap: 10px; padding: 12px 16px; margin-bottom: 14px; border: 1px solid var(--line); border-radius: var(--radius);
      background: var(--teal-soft); color: var(--ink); text-decoration: none; }
    .task-strip.hot { background: var(--gum-soft); border-color: #efc3cf; }
    .task-strip .go { margin-left: auto; color: var(--teal-strong); font-weight: 700; font-size: var(--step--1); }
    .unc { margin-bottom: 16px; } .unc.hot { border-color: #f3b4ac; } .hotx { color: var(--gum); }
    .attn { display: flex; flex-wrap: wrap; gap: 8px; margin: -4px 0 16px; }
    .attn-item { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; background: var(--brand-soft); color: var(--teal-strong); font-size: 13.5px; font-weight: 600; }
    .attn-item.warn { background: var(--orange-soft); color: var(--orange-ink); }
    .attn-item:hover { text-decoration: none; filter: brightness(.97); }
    .figures { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom: 18px; }
    .fig { display: flex; flex-direction: column; padding: 18px 22px; border-right: 1px solid var(--line); }
    .fig:last-child { border-right: 0; }
    .fig .v { font-size: var(--step-3); font-weight: 600; letter-spacing: -.02em; line-height: 1.1; }
    .fig .v.warn { color: var(--amber); }
    .fig .l { font-weight: 600; color: var(--ink-2); font-size: var(--step--1); margin-top: 2px; }
    .fig .meta { font-size: 12px; color: var(--muted); margin-top: 6px; }
    .board { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); gap: 18px; align-items: start; }
    .timeline { list-style: none; margin: 0; padding: 0; }
    .timeline li { display: flex; align-items: center; gap: 14px; padding: 12px 18px; border-bottom: 1px solid var(--line); }
    .timeline li:last-child { border-bottom: 0; }
    .time { font-size: var(--step-1); font-weight: 600; width: 52px; }
    .bar { width: 4px; align-self: stretch; border-radius: 2px; }
    .pname { color: var(--ink); }
    .waiting { list-style: none; margin: 0; padding: 0; }
    .waiting li { display: flex; align-items: center; gap: 12px; padding: 12px 18px; border-bottom: 1px solid var(--line); }
    .waiting li:last-child { border-bottom: 0; }
    @media (max-width: 1100px) { .board { grid-template-columns: 1fr; } }
    @media (max-width: 720px) {
      .figures { grid-template-columns: 1fr 1fr; }
      .fig:nth-child(2) { border-right: 0; }
      .fig:nth-child(-n+2) { border-bottom: 1px solid var(--line); }
      .timeline li { flex-wrap: wrap; gap: 10px; padding: 12px 14px; }
      .timeline li .grow { flex: 1 1 60%; }
    }
  `]
})
export class DashboardComponent implements OnInit {
  private api = inject(Api);
  auth = inject(AuthService);
  private toast = inject(ToastService);

  data: any = null;
  busy: number | null = null;
  today = longDay(isoDate());

  get firstName(): string {
    const n = this.auth.user()?.fullName || '';
    return n.replace(/^(Dra?\.)\s+/i, '').split(' ')[0];
  }

  get greeting(): string {
    const h = new Date().getHours();
    return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  }

  ngOnInit() { this.load(); }

  load() {
    this.api.dashboard().subscribe((d) => (this.data = d));
    if (this.auth.can('TAREAS')) this.api.taskSummary().subscribe({ next: (t) => (this.ts = t), error: () => {} });
    if (this.canCall) this.api.unconfirmed().subscribe({ next: (u) => (this.unc = u), error: () => {} });
  }

  unc: any = null;
  ts: any = null;
  get canCall() { return this.auth.can('CITAS_GESTIONAR') || this.auth.can('CITAS_ESTADO'); }
  when(iso: string) { const d = new Date(iso); return d.toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit' }) + ' ' + d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }); }
  hm(iso: string) { return new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }); }
  call(a: any, result: string) {
    const note = result === 'CONFIRMADA' ? '' : (prompt('Nota de la llamada (opcional)') || '');
    this.api.callResult(a.id, result, note).subscribe({
      next: (u) => { this.unc = u; this.toast.ok(result === 'CONFIRMADA' ? 'Cita confirmada por teléfono.' : 'Llamada registrada.'); },
      error: (e) => this.toast.error(apiError(e).message),
    });
  }

  /** Avisos que piden acción: reprogramaciones, lista de espera, stock bajo y satisfacción. */
  alerts(): { text: string; link: string; icon: string; warn: boolean }[] {
    const d = this.data; if (!d) return [];
    const out: { text: string; link: string; icon: string; warn: boolean }[] = [];
    const n = (v: any) => +v || 0;
    if (n(d.rescheduleRequests) && this.auth.can('AGENDA_VER'))
      out.push({ text: `${d.rescheduleRequests} ${n(d.rescheduleRequests) === 1 ? 'paciente pide' : 'pacientes piden'} reprogramar`, link: '/seguimiento', icon: 'refresh', warn: true });
    if (n(d.waitlist) && this.auth.can('AGENDA_VER'))
      out.push({ text: `${d.waitlist} en lista de espera`, link: '/seguimiento', icon: 'clock', warn: false });
    if (n(d.lowStock) && this.auth.can('INVENTARIO'))
      out.push({ text: `${d.lowStock} ${n(d.lowStock) === 1 ? 'material por agotarse' : 'materiales por agotarse'}`, link: '/inventario', icon: 'alert', warn: true });
    if (n(d.surveysCount) && this.auth.can('AGENDA_VER', 'REPORTES'))
      out.push({ text: `Satisfacción ${(+d.satisfaction).toFixed(1)} ★ (${d.surveysCount} encuestas)`, link: '/seguimiento', icon: 'activity', warn: false });
    return out;
  }

  hhmm = hhmm;
  money = soles;
  ini = initials;
  label(s: string) { return STATUS_LABEL[s] || s; }
  tone(s: string) { return STATUS_TONE[s] || 'grey'; }

  arrive(a: Appointment) { this.move(a, 'EN_ESPERA'); }

  move(a: Appointment, status: string) {
    this.busy = a.id;
    this.api.setStatus(a.id, status).subscribe({
      next: () => { this.busy = null; this.load(); },
      error: (e) => { this.busy = null; this.toast.error(apiError(e).message); this.load(); },
    });
  }
}
