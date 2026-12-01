import { Directive, ElementRef, HostListener, Input, inject } from '@angular/core';

export type OnlyRule =
  | 'digits' | 'int' | 'decimal' | 'letters' | 'alnum' | 'phone' | 'teeth' | 'cie10'
  | 'username' | 'email' | 'nospace' | 'search' | 'text';

export function sanitize(rule: OnlyRule, v: string, maxInt = 8): string {
  if (!v) return '';
  switch (rule) {
    case 'digits':
      return v.replace(/\D/g, '');
    case 'int':
      return v.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, maxInt);
    case 'decimal': {
      const s = v.replace(/,/g, '.').replace(/[^\d.]/g, '');
      const dot = s.indexOf('.');
      let int = dot === -1 ? s : s.slice(0, dot);
      int = int.replace(/^0+(?=\d)/, '').slice(0, maxInt);
      if (dot === -1) return int;
      const dec = s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
      return (int || '0') + '.' + dec;
    }
    case 'letters':
      return v.replace(/[^\p{L} '.-]/gu, '').replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
    case 'alnum':
      return v.toUpperCase().replace(/[^A-Z0-9]/g, '');
    case 'phone': {
      const plus = v.trimStart().startsWith('+');
      return (plus ? '+' : '') + v.replace(/\D/g, '');
    }
    case 'teeth':
      return v.replace(/[^\d, ]/g, '').replace(/,{2,}/g, ',').replace(/\s{2,}/g, ' ').replace(/^[\s,]+/, '');
    case 'cie10': {
      const s = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
      let out = '';
      for (const ch of s) {
        const i = out.replace('.', '').length;
        if (i === 0) { if (/[A-Z]/.test(ch)) out += ch; }
        else if (i < 3) { if (/\d/.test(ch)) out += ch; }
        else if (i < 5) { if (/[0-9A-Z]/.test(ch)) out += (i === 3 ? '.' : '') + ch; }
      }
      return out;
    }
    case 'username':
      return v.replace(/[^A-Za-z0-9._-]/g, '');
    case 'email':
    case 'nospace':
      return v.replace(/\s/g, '');
    case 'search':
      return v.replace(/[^\p{L}\d '.\-/#@]/gu, '').replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
    default:
      return v.replace(/^\s+/, '');
  }
}

@Directive({ selector: 'input[appOnly], textarea[appOnly]', standalone: true })
export class OnlyDirective {
  private el = inject<ElementRef<HTMLInputElement | HTMLTextAreaElement>>(ElementRef).nativeElement;
  private composing = false;

  @Input('appOnly') rule: OnlyRule | '' = 'text';
  @Input() maxInt = 8;

  private get isNumber() { return this.el instanceof HTMLInputElement && this.el.type === 'number'; }

  @HostListener('keydown', ['$event']) onKey(ev: KeyboardEvent) {
    if (!this.isNumber || ev.ctrlKey || ev.metaKey) return;
    if (['e', 'E', '+', '-'].includes(ev.key) || (this.rule === 'int' && (ev.key === '.' || ev.key === ','))) ev.preventDefault();
  }
  @HostListener('compositionstart') onCompStart() { this.composing = true; }
  @HostListener('compositionend') onCompEnd() { this.composing = false; this.apply(); }
  @HostListener('input') onInput() { if (!this.composing) this.apply(); }
  @HostListener('blur') onBlur() {
    if (this.isNumber) {
      const el = this.el as HTMLInputElement;
      const min = el.min !== '' ? Number(el.min) : NaN;
      if (el.value !== '' && !isNaN(min) && Number(el.value) < min) this.write(String(min), 0);
      return;
    }
    const t = this.el.value.replace(/\s+$/, '');
    if (t !== this.el.value) this.write(t, t.length);
  }

  private apply() {
    const raw = this.el.value;
    const rule = (this.rule || 'text') as OnlyRule;
    let clean = sanitize(rule, raw, this.maxInt);
    if (this.isNumber) {
      const el = this.el as HTMLInputElement;
      const max = el.max !== '' ? Number(el.max) : NaN;
      if (clean !== '' && !isNaN(max) && Number(clean) > max) clean = String(max);
    } else {
      const max = this.el.maxLength;
      if (max > 0 && clean.length > max) clean = clean.slice(0, max);
    }
    if (clean === raw) return;
    let caret = clean.length;
    try {
      const pos = this.el.selectionStart ?? raw.length;
      caret = Math.min(sanitize(rule, raw.slice(0, pos), this.maxInt).length, clean.length);
    } catch { }
    this.write(clean, caret);
  }

  private write(value: string, caret: number) {
    this.el.value = value;
    try { this.el.setSelectionRange(caret, caret); } catch { }
    this.el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
