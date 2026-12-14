'use strict';

const Producto = require('./Producto');
const { DatosInvalidosError } = require('./errors');

class ItemCarrito {
  #producto;
  #cantidad;

  constructor(producto, cantidad) {
    if (!(producto instanceof Producto)) {
      throw new DatosInvalidosError('El ítem del carrito requiere un producto válido.');
    }
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new DatosInvalidosError('La cantidad del ítem debe ser un entero mayor que cero.');
    }
    this.#producto = producto;
    this.#cantidad = cantidad;
  }

  get producto() { return this.#producto; }
  get cantidad() { return this.#cantidad; }
  get precioUnitario() { return this.#producto.precio; }
  get subtotal() { return this.#producto.precio * this.#cantidad; }

  actualizarCantidad(cantidad) {
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new DatosInvalidosError('La cantidad del ítem debe ser un entero mayor que cero.');
    }
    this.#cantidad = cantidad;
  }

  toJSON() {
    return {
      producto: this.#producto.toJSON(),
      cantidad: this.#cantidad,
      precioUnitario: this.precioUnitario,
      subtotal: this.subtotal
    };
  }
}

module.exports = ItemCarrito;
