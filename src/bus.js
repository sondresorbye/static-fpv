// Small event hub. Systems tell each other what happened without knowing each other.
export class Bus {
  constructor() {
    this.h = {};
  }
  on(name, f) {
    (this.h[name] ||= []).push(f);
  }
  emit(name, data = {}) {
    for (const f of this.h[name] || []) f(data);
  }
}
