'use strict';

const MovimientoInventario = require('./MovimientoInventario');
const { DatosInvalidosError, NoEncontradoError, StockInsuficienteError } = require('./errors');

class Inventario {
  #productos = new Map();
  #movimientos = [];

  constructor(productos = []) {
    productos.forEach((producto) => this.registrar(producto));
  }

  registrar(producto) {
    if (!producto || !producto.id) {
      throw new DatosInvalidosError('El inventario requiere productos con id.');
    }
    this.#productos.set(producto.id, producto);
    return producto;
  }

  obtener(productoId) {
    const producto = this.#productos.get(String(productoId));
    if (!producto) {
      throw new NoEncontradoError(`No existe el producto ${productoId}.`);
    }
    return producto;
  }

  todos() { return [...this.#productos.values()]; }
  disponible(productoId) { return this.obtener(productoId).disponible; }
  movimientos() { return [...this.#movimientos]; }

  reservar(productoId, cantidad, opciones = {}) {
    const producto = this.obtener(productoId);
    if (producto.disponible < cantidad) {
      throw new StockInsuficienteError(
        `No hay disponibilidad suficiente de ${producto.nombre}: quedan ${producto.disponible}.`
      );
    }
    const antes = this.#foto(producto);
    producto.reservar(cantidad);
    return this.#registrarMovimiento('reserva', producto, cantidad, antes, opciones);
  }

  liberar(productoId, cantidad, opciones = {}) {
    const producto = this.obtener(productoId);
    if (producto.reservado < cantidad) {
      throw new DatosInvalidosError('La reserva ya fue liberada o no existe.');
    }
    const antes = this.#foto(producto);
    producto.liberarReserva(cantidad);
    return this.#registrarMovimiento('liberacion', producto, cantidad, antes, opciones);
  }

  vender(productoId, cantidad, opciones = {}) {
    const producto = this.obtener(productoId);
    if (producto.reservado < cantidad) {
      throw new DatosInvalidosError('La venta requiere una reserva previa.');
    }
    if (producto.stock < cantidad) {
      throw new StockInsuficienteError('El stock físico no alcanza para confirmar la venta.');
    }
    const antes = this.#foto(producto);
    producto.descontar(cantidad);
    return this.#registrarMovimiento('venta', producto, cantidad, antes, opciones);
  }

  devolver(productoId, cantidad, opciones = {}) {
    const producto = this.obtener(productoId);
    const antes = this.#foto(producto);
    producto.reponer(cantidad);
    return this.#registrarMovimiento('devolucion', producto, cantidad, antes, opciones);
  }

  ajustar(productoId, nuevoStock, opciones = {}) {
    const producto = this.obtener(productoId);
    const antes = this.#foto(producto);
    producto.ajustarStock(nuevoStock);
    const cantidad = Math.abs(producto.stock - antes.stock);
    return this.#registrarMovimiento('ajuste', producto, cantidad, antes, opciones);
  }

  bajoStock() {
    return this.todos().filter((producto) => producto.disponible <= producto.stockMinimo);
  }

  #foto(producto) {
    return { stock: producto.stock, reservado: producto.reservado };
  }

  #registrarMovimiento(tipo, producto, cantidad, antes, opciones) {
    const movimiento = new MovimientoInventario({
      productoId: producto.id,
      tipo,
      cantidad,
      stockAntes: antes.stock,
      stockDespues: producto.stock,
      reservadoAntes: antes.reservado,
      reservadoDespues: producto.reservado,
      motivo: opciones.motivo || '',
      pedidoCodigo: opciones.pedidoCodigo || null,
      fecha: opciones.fecha || new Date()
    });
    this.#movimientos.push(movimiento);
    return movimiento;
  }

  toJSON() {
    return {
      productos: this.todos().map((producto) => producto.toJSON()),
      movimientos: this.#movimientos.map((movimiento) => movimiento.toJSON())
    };
  }
}

module.exports = Inventario;
