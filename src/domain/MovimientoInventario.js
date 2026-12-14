'use strict';

const crypto = require('node:crypto');

class MovimientoInventario {
  #id;
  #productoId;
  #tipo;
  #cantidad;
  #stockAntes;
  #stockDespues;
  #reservadoAntes;
  #reservadoDespues;
  #motivo;
  #pedidoCodigo;
  #fecha;

  constructor(datos = {}) {
    this.#id = datos.id || crypto.randomUUID();
    this.#productoId = String(datos.productoId || '');
    this.#tipo = String(datos.tipo || '');
    this.#cantidad = Number(datos.cantidad || 0);
    this.#stockAntes = Number(datos.stockAntes || 0);
    this.#stockDespues = Number(datos.stockDespues || 0);
    this.#reservadoAntes = Number(datos.reservadoAntes || 0);
    this.#reservadoDespues = Number(datos.reservadoDespues || 0);
    this.#motivo = String(datos.motivo || '').trim();
    this.#pedidoCodigo = datos.pedidoCodigo ? String(datos.pedidoCodigo) : null;
    this.#fecha = new Date(datos.fecha || Date.now());
  }

  get id() { return this.#id; }
  get productoId() { return this.#productoId; }
  get tipo() { return this.#tipo; }
  get cantidad() { return this.#cantidad; }
  get stockAntes() { return this.#stockAntes; }
  get stockDespues() { return this.#stockDespues; }
  get reservadoAntes() { return this.#reservadoAntes; }
  get reservadoDespues() { return this.#reservadoDespues; }
  get motivo() { return this.#motivo; }
  get pedidoCodigo() { return this.#pedidoCodigo; }
  get fecha() { return this.#fecha; }

  toJSON() {
    return {
      id: this.#id,
      productoId: this.#productoId,
      tipo: this.#tipo,
      cantidad: this.#cantidad,
      stockAntes: this.#stockAntes,
      stockDespues: this.#stockDespues,
      reservadoAntes: this.#reservadoAntes,
      reservadoDespues: this.#reservadoDespues,
      motivo: this.#motivo,
      pedidoCodigo: this.#pedidoCodigo,
      fecha: this.#fecha.toISOString()
    };
  }
}

module.exports = MovimientoInventario;
