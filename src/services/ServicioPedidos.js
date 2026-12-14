'use strict';

const Pedido = require('../domain/Pedido');
const EstadoPedido = require('../domain/EstadoPedido');
const { NoEncontradoError, StockInsuficienteError } = require('../domain/errors');

const ESTADOS_CON_VENTA = new Set([
  EstadoPedido.CONFIRMADO,
  EstadoPedido.PREPARANDO,
  EstadoPedido.EN_RUTA
]);

class ServicioPedidos {
  #inventario;
  #almacenPedidos;
  #configuracion;
  #mensajeWhatsApp;
  #numeroInicial;
  #siguienteNumero;

  constructor({ inventario, almacenPedidos, configuracion, mensajeWhatsApp = null, numeroInicial = 44 }) {
    this.#inventario = inventario;
    this.#almacenPedidos = almacenPedidos;
    this.#configuracion = configuracion;
    this.#mensajeWhatsApp = mensajeWhatsApp;
    this.#numeroInicial = numeroInicial;
    this.#siguienteNumero = this.#calcularSiguienteNumero();
  }

  #calcularSiguienteNumero() {
    const numeros = this.#almacenPedidos.listar()
      .map((pedido) => Number(String(pedido.codigo).split('-').pop()))
      .filter((numero) => Number.isInteger(numero));
    return numeros.length ? Math.max(...numeros) + 1 : this.#numeroInicial;
  }

  #siguienteCodigo() {
    const año = new Date().getFullYear();
    const numero = String(this.#siguienteNumero).padStart(4, '0');
    this.#siguienteNumero += 1;
    return `${this.#configuracion.prefijoPedido}-${año}-${numero}`;
  }

  crearPedido({ carrito, cliente }) {
    carrito.validarDisponibilidad(this.#inventario);
    const ahora = new Date();
    const codigo = this.#siguienteCodigo();
    const pedido = Pedido.crear({
      codigo,
      cliente,
      items: carrito.items,
      configuracion: this.#configuracion,
      ahora
    });
    const reservados = [];
    try {
      for (const item of pedido.items) {
        this.#inventario.reservar(item.producto.id, item.cantidad, {
          pedidoCodigo: codigo,
          motivo: 'Reserva por generación de pedido',
          fecha: ahora
        });
        reservados.push(item);
      }
    } catch (error) {
      for (const item of reservados) {
        this.#inventario.liberar(item.producto.id, item.cantidad, {
          pedidoCodigo: codigo,
          motivo: 'Reversión por error al reservar',
          fecha: ahora
        });
      }
      throw error;
    }
    this.#almacenPedidos.agregar(pedido);
    carrito.vaciar();
    return pedido;
  }

  consultar(codigo) {
    const pedido = this.#almacenPedidos.buscar(codigo);
    if (!pedido) throw new NoEncontradoError(`No existe el pedido ${codigo}.`);
    return pedido;
  }

  listar() {
    return this.#almacenPedidos.listar();
  }

  confirmarEnvio(codigo) {
    const pedido = this.consultar(codigo);
    pedido.confirmarEnvio();
    this.#almacenPedidos.actualizar(pedido);
    return pedido;
  }

  confirmarVenta(codigo) {
    const pedido = this.consultar(codigo);
    for (const item of pedido.items) {
      const producto = this.#inventario.obtener(item.producto.id);
      if (producto.reservado < item.cantidad || producto.stock < item.cantidad) {
        throw new StockInsuficienteError(`El stock de ${producto.nombre} no permite confirmar la venta.`);
      }
    }
    pedido.confirmarVenta();
    for (const item of pedido.items) {
      this.#inventario.vender(item.producto.id, item.cantidad, {
        pedidoCodigo: pedido.codigo,
        motivo: 'Venta confirmada por la droguería',
        fecha: new Date()
      });
    }
    this.#almacenPedidos.actualizar(pedido);
    return pedido;
  }

  cancelar(codigo, motivo = 'Pedido cancelado por el cliente o la droguería') {
    const pedido = this.consultar(codigo);
    const estadoAnterior = pedido.estado;
    pedido.cancelar(motivo);
    for (const item of pedido.items) {
      if (ESTADOS_CON_VENTA.has(estadoAnterior)) {
        this.#inventario.devolver(item.producto.id, item.cantidad, {
          pedidoCodigo: pedido.codigo,
          motivo: 'Devolución de stock por cancelación',
          fecha: new Date()
        });
      } else {
        this.#inventario.liberar(item.producto.id, item.cantidad, {
          pedidoCodigo: pedido.codigo,
          motivo: 'Liberación de reserva por cancelación',
          fecha: new Date()
        });
      }
    }
    this.#almacenPedidos.actualizar(pedido);
    return pedido;
  }

  expirarVencidos(ahora = new Date()) {
    const vencidos = this.#almacenPedidos.listar().filter((pedido) => pedido.estaVencido(ahora));
    for (const pedido of vencidos) {
      pedido.expirar(ahora);
      for (const item of pedido.items) {
        this.#inventario.liberar(item.producto.id, item.cantidad, {
          pedidoCodigo: pedido.codigo,
          motivo: 'Liberación de reserva por vencimiento',
          fecha: ahora
        });
      }
      this.#almacenPedidos.actualizar(pedido);
    }
    return vencidos;
  }

  generarMensaje(pedido) {
    return this.#mensajeWhatsApp ? this.#mensajeWhatsApp.generar(pedido) : null;
  }

  generarEnlace(pedido) {
    return this.#mensajeWhatsApp ? this.#mensajeWhatsApp.enlace(pedido) : null;
  }
}

module.exports = ServicioPedidos;
