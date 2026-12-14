'use strict';

const { TransicionInvalidaError } = require('./errors');

class EstadoPedido {
  static PENDIENTE_ENVIO = 'pendiente_envio';
  static ENVIADO = 'enviado';
  static CONFIRMADO = 'confirmado';
  static PREPARANDO = 'preparando';
  static EN_RUTA = 'en_ruta';
  static ENTREGADO = 'entregado';
  static CANCELADO = 'cancelado';
  static EXPIRADO = 'expirado';

  static TRANSICIONES = Object.freeze({
    pendiente_envio: ['enviado', 'cancelado', 'expirado'],
    enviado: ['confirmado', 'cancelado'],
    confirmado: ['preparando', 'cancelado'],
    preparando: ['en_ruta', 'cancelado'],
    en_ruta: ['entregado', 'cancelado'],
    entregado: [],
    cancelado: [],
    expirado: []
  });

  static ETIQUETAS = Object.freeze({
    pendiente_envio: 'Pendiente de envío',
    enviado: 'Enviado',
    confirmado: 'Confirmado',
    preparando: 'En preparación',
    en_ruta: 'En camino',
    entregado: 'Entregado',
    cancelado: 'Cancelado',
    expirado: 'Expirado'
  });

  static validar(desde, hacia) {
    const permitidos = EstadoPedido.TRANSICIONES[desde] || [];
    if (!permitidos.includes(hacia)) {
      throw new TransicionInvalidaError(
        `No se puede pasar de "${EstadoPedido.etiqueta(desde)}" a "${EstadoPedido.etiqueta(hacia)}".`
      );
    }
    return true;
  }

  static esFinal(estado) {
    return (EstadoPedido.TRANSICIONES[estado] || []).length === 0;
  }

  static etiqueta(estado) {
    return EstadoPedido.ETIQUETAS[estado] || estado;
  }
}

module.exports = EstadoPedido;
