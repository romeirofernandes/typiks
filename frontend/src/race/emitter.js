/** The smallest event emitter that does the job. `on` returns the way to stop listening. */
export class Emitter {
  #listeners = new Map();

  on(name, listener) {
    if (!this.#listeners.has(name)) this.#listeners.set(name, new Set());
    this.#listeners.get(name).add(listener);
    return () => this.#listeners.get(name).delete(listener);
  }

  emit(name, detail) {
    this.#listeners.get(name)?.forEach((listener) => listener(detail));
  }
}
