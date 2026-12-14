'use strict';

class ErrorDominio extends Error {
  constructor(mensaje, codigo) {
    super(mensaje);
    this.name = this.constructor.name;
    this.codigo = codigo;
  }
}

class DatosInvalidosError extends ErrorDominio {
  constructor(mensaje) { super(mensaje, 'DATOS_INVALIDOS'); }
}

class StockInsuficienteError extends ErrorDominio {
  constructor(mensaje) { super(mensaje, 'STOCK_INSUFICIENTE'); }
}

class TransicionInvalidaError extends ErrorDominio {
  constructor(mensaje) { super(mensaje, 'TRANSICION_INVALIDA'); }
}

class NoEncontradoError extends ErrorDominio {
  constructor(mensaje) { super(mensaje, 'NO_ENCONTRADO'); }
}

class NoAutorizadoError extends ErrorDominio {
  constructor(mensaje) { super(mensaje, 'NO_AUTORIZADO'); }
}

module.exports = {
  ErrorDominio,
  DatosInvalidosError,
  StockInsuficienteError,
  TransicionInvalidaError,
  NoEncontradoError,
  NoAutorizadoError
};
