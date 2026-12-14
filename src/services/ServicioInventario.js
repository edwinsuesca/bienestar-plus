'use strict';

class ServicioInventario {
  #inventario;

  constructor({ inventario }) {
    this.#inventario = inventario;
  }

  listar() {
    return this.#inventario.todos().map((producto) => ({
      ...producto.fichaPublica(),
      bajoStock: producto.disponible <= producto.stockMinimo
    }));
  }

  ajustar(productoId, nuevoStock, motivo = 'Ajuste manual desde el panel administrativo') {
    const movimiento = this.#inventario.ajustar(productoId, nuevoStock, { motivo });
    return {
      producto: this.#inventario.obtener(productoId).fichaPublica(),
      movimiento: movimiento.toJSON()
    };
  }

  movimientos() {
    return this.#inventario.movimientos().map((movimiento) => movimiento.toJSON());
  }

  bajoStock() {
    return this.#inventario.bajoStock().map((producto) => producto.fichaPublica());
  }

  resumen() {
    const productos = this.#inventario.todos();
    return {
      productos: productos.length,
      unidadesStock: productos.reduce((total, producto) => total + producto.stock, 0),
      unidadesReservadas: productos.reduce((total, producto) => total + producto.reservado, 0),
      unidadesDisponibles: productos.reduce((total, producto) => total + producto.disponible, 0),
      productosBajoStock: this.#inventario.bajoStock().length,
      movimientos: this.#inventario.movimientos().length
    };
  }
}

module.exports = ServicioInventario;
