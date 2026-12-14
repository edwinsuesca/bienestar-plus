'use strict';

const EstadoPedido = require('../domain/EstadoPedido');

class ServicioDashboard {
  #inventario;
  #almacenPedidos;

  constructor({ inventario, almacenPedidos }) {
    this.#inventario = inventario;
    this.#almacenPedidos = almacenPedidos;
  }

  resumen(ahora = new Date()) {
    const pedidos = this.#almacenPedidos.listar();
    const hoy = ahora.toISOString().slice(0, 10);
    const ventas = pedidos.filter((pedido) => [
      EstadoPedido.CONFIRMADO,
      EstadoPedido.PREPARANDO,
      EstadoPedido.EN_RUTA,
      EstadoPedido.ENTREGADO
    ].includes(pedido.estado));
    const pendientes = pedidos.filter((pedido) => [
      EstadoPedido.PENDIENTE_ENVIO,
      EstadoPedido.ENVIADO
    ].includes(pedido.estado));
    return {
      pedidosDelDia: pedidos.filter((pedido) => pedido.creadoEn.toISOString().slice(0, 10) === hoy).length,
      totalPedidos: pedidos.length,
      ventasConfirmadas: ventas.length,
      totalVendido: ventas.reduce((total, pedido) => total + pedido.total, 0),
      pedidosPendientes: pendientes.length,
      reservasActivas: pendientes.filter((pedido) => pedido.expiraEn.getTime() > ahora.getTime()).length,
      stockBajo: this.#inventario.bajoStock().length,
      productos: this.#inventario.todos().length,
      unidadesDisponibles: this.#inventario.todos().reduce((total, producto) => total + producto.disponible, 0)
    };
  }
}

module.exports = ServicioDashboard;
