'use strict';

const Producto = require('./Producto');

class MedicamentoControlado extends Producto {
  get requiereFormula() { return true; }

  get advertenciaFormula() {
    return 'Este producto requiere fórmula médica. Adjunta la fórmula en el chat de WhatsApp.';
  }

  fichaPublica() {
    return {
      ...super.fichaPublica(),
      requiereFormula: true,
      advertenciaFormula: this.advertenciaFormula
    };
  }

  toJSON() {
    return { ...super.toJSON(), requiresPrescription: true };
  }
}

module.exports = MedicamentoControlado;
