'use strict';

const fs = require('node:fs');
const path = require('node:path');
const FabricaProductos = require('../domain/FabricaProductos');
const { NoEncontradoError } = require('../domain/errors');

class AlmacenProductosJSON {
  #ruta;

  constructor({ ruta }) {
    this.#ruta = ruta;
  }

  cargar() {
    if (!fs.existsSync(this.#ruta)) {
      throw new NoEncontradoError(`No existe el archivo de productos: ${this.#ruta}`);
    }
    const datos = JSON.parse(fs.readFileSync(this.#ruta, 'utf8'));
    return FabricaProductos.crearLote(datos);
  }

  guardar(productos) {
    const temporal = `${this.#ruta}.tmp`;
    fs.writeFileSync(temporal, JSON.stringify(productos.map((p) => p.toJSON()), null, 2), 'utf8');
    fs.renameSync(temporal, this.#ruta);
  }
}

class AlmacenCategoriasJSON {
  #ruta;

  constructor({ ruta }) {
    this.#ruta = ruta;
  }

  cargar() {
    if (!fs.existsSync(this.#ruta)) return [];
    const datos = JSON.parse(fs.readFileSync(this.#ruta, 'utf8'));
    const Categoria = require('../domain/Categoria');
    return datos.map((item) => new Categoria(item));
  }
}

module.exports = { AlmacenProductosJSON, AlmacenCategoriasJSON };
