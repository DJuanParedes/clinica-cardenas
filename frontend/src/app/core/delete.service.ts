import { Injectable, inject, signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { AuthService } from './auth.service';

export interface DeleteAsk { entity: string; id: string | number; what?: string; done: Subject<boolean>; }

@Injectable({ providedIn: 'root' })
export class DeleteService {
  private auth = inject(AuthService);
  readonly current = signal<DeleteAsk | null>(null);

  get allowed(): boolean { return this.auth.can('ELIMINAR_REGISTROS'); }

  ask(entity: string, id: string | number, what?: string): Observable<boolean> {
    const done = new Subject<boolean>();
    this.current.set({ entity, id, what, done });
    return done.asObservable();
  }

  finish(ok: boolean) {
    const c = this.current();
    this.current.set(null);
    if (c) { c.done.next(ok); c.done.complete(); }
  }
}
