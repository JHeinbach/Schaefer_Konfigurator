/* One writer per editor session. flush() waits for edits made during an outstanding request. */
export class DraftWriter {
  constructor({ revision, send, onState = () => {}, onSaved = () => {} }) {
    Object.assign(this, { revision, send, onState, onSaved, generation: 0, saved: 0, running: null, error: null, definition: null, disposed: false });
  }
  get dirty() { return this.generation > this.saved; }
  mark(definition) {
    if (this.disposed) return;
    this.definition = structuredClone(definition); this.generation++;
    this.onState(this);
  }
  async flush() {
    if (this.disposed) throw new Error('Dieser Editor wurde geschlossen.');
    if (this.error?.status === 409) throw this.error;
    if (this.running) { await this.running; return this.flush(); }
    if (!this.dirty) return;
    const generation = this.generation;
    const definition = structuredClone(this.definition);
    this.error = null;
    this.running = (async () => {
      try {
        const result = await this.send({ definition, expectedRevision: this.revision });
        this.revision = result.revision; this.saved = generation;
        if (!this.disposed) this.onSaved(result);
      } catch (err) { this.error = err; throw err; }
      finally { this.running = null; if (!this.disposed) this.onState(this); }
    })();
    this.onState(this);
    await this.running;
    if (this.dirty) return this.flush();
  }
  dispose() { this.disposed = true; }
}
