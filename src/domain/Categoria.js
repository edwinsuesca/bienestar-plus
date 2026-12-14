'use strict';

class Categoria {
  #id;
  #nombre;
  #slug;
  #descripcion;
  #icono;
  #color;

  constructor(datos = {}) {
    this.#id = String(datos.id || '');
    this.#nombre = String(datos.name || '').trim();
    this.#slug = String(datos.slug || datos.id || '').trim();
    this.#descripcion = String(datos.description || '').trim();
    this.#icono = String(datos.icon || '').trim();
    this.#color = String(datos.color || '').trim();
  }

  get id() { return this.#id; }
  get nombre() { return this.#nombre; }
  get slug() { return this.#slug; }
  get descripcion() { return this.#descripcion; }
  get icono() { return this.#icono; }
  get color() { return this.#color; }

  toJSON() {
    return {
      id: this.#id,
      nombre: this.#nombre,
      slug: this.#slug,
      descripcion: this.#descripcion,
      icono: this.#icono,
      color: this.#color
    };
  }
}

module.exports = Categoria;
