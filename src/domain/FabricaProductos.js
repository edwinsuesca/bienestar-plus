'use strict';

const Producto = require('./Producto');
const MedicamentoControlado = require('./MedicamentoControlado');

class FabricaProductos {
  static crear(datos) {
    if (datos && datos.requiresPrescription) {
      return new MedicamentoControlado(datos);
    }
    return new Producto(datos);
  }

  static crearLote(lista) {
    return (lista || []).map((datos) => FabricaProductos.crear(datos));
  }
}

module.exports = FabricaProductos;
