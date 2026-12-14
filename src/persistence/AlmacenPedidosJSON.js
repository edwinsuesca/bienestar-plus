'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Pedido = require('../domain/Pedido');
const { NoEncontradoError } = require('../domain/errors');

class AlmacenPedidosJSON {
  #ruta;
  #pedidos;

  constructor({ ruta }) {
    this.#ruta = ruta;
    this.#pedidos = this.#cargar();
  }

  #cargar() {
    if (!fs.existsSync(this.#ruta)) {
      fs.mkdirSync(path.dirname(this.#ruta), { recursive: true });
      fs.writeFileSync(this.#ruta, '[]', 'utf8');
      return [];
    }
    const contenido = fs.readFileSync(this.#ruta, 'utf8').trim();
    if (!contenido) return [];
    const datos = JSON.parse(contenido);
    return datos.map((item) => Pedido.desdeJSON(item));
  }

  #guardar() {
    const temporal = `${this.#ruta}.tmp`;
    fs.writeFileSync(temporal, JSON.stringify(this.#pedidos.map((p) => p.toJSON()), null, 2), 'utf8');
    fs.renameSync(temporal, this.#ruta);
  }

  agregar(pedido) {
    this.#pedidos.push(pedido);
    this.#guardar();
    return pedido;
  }

  actualizar(pedido) {
    const indice = this.#pedidos.findIndex((item) => item.codigo === pedido.codigo);
    if (indice < 0) {
      throw new NoEncontradoError(`No existe el pedido ${pedido.codigo}.`);
    }
    this.#pedidos[indice] = pedido;
    this.#guardar();
    return pedido;
  }

  buscar(codigo) {
    return this.#pedidos.find((pedido) => pedido.codigo === codigo) || null;
  }

  listar() {
    return [...this.#pedidos];
  }
}

module.exports = AlmacenPedidosJSON;
