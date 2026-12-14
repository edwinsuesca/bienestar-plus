'use strict';

const ItemCarrito = require('./ItemCarrito');
const { DatosInvalidosError, StockInsuficienteError } = require('./errors');

class Carrito {
  #items = new Map();

  get items() { return [...this.#items.values()]; }
  get cantidadTotal() { return this.items.reduce((total, item) => total + item.cantidad, 0); }
  get subtotal() { return this.items.reduce((total, item) => total + item.subtotal, 0); }
  get vacio() { return this.#items.size === 0; }

  agregar(producto, cantidad = 1) {
    const actual = this.#items.get(producto.id);
    const nuevaCantidad = (actual ? actual.cantidad : 0) + cantidad;
    if (nuevaCantidad > producto.disponible) {
      throw new StockInsuficienteError(
        `Solo hay ${producto.disponible} unidades disponibles de ${producto.nombre}.`
      );
    }
    this.#items.set(producto.id, new ItemCarrito(producto, nuevaCantidad));
    return this;
  }

  actualizar(productoId, cantidad) {
    const item = this.#items.get(productoId);
    if (!item) {
      throw new DatosInvalidosError('El producto no está en el carrito.');
    }
    if (cantidad <= 0) {
      this.#items.delete(productoId);
      return this;
    }
    if (cantidad > item.producto.disponible) {
      throw new StockInsuficienteError(
        `Solo hay ${item.producto.disponible} unidades disponibles de ${item.producto.nombre}.`
      );
    }
    item.actualizarCantidad(cantidad);
    this.#items.set(productoId, item);
    return this;
  }

  eliminar(productoId) {
    this.#items.delete(productoId);
    return this;
  }

  vaciar() {
    this.#items.clear();
    return this;
  }

  validarDisponibilidad(inventario) {
    for (const item of this.items) {
      const producto = inventario.obtener(item.producto.id);
      if (item.cantidad > producto.disponible) {
        throw new StockInsuficienteError(
          `La disponibilidad de ${producto.nombre} cambió: quedan ${producto.disponible} unidades.`
        );
      }
    }
    return true;
  }

  toJSON() {
    return {
      items: this.items.map((item) => item.toJSON()),
      cantidadTotal: this.cantidadTotal,
      subtotal: this.subtotal
    };
  }
}

module.exports = Carrito;
