'use strict';

const Cliente = require('./Cliente');
const ItemCarrito = require('./ItemCarrito');
const FabricaProductos = require('./FabricaProductos');
const EstadoPedido = require('./EstadoPedido');
const { DatosInvalidosError } = require('./errors');

class Pedido {
  #codigo;
  #cliente;
  #items;
  #subtotal;
  #domicilio;
  #total;
  #estado;
  #creadoEn;
  #expiraEn;
  #historial;

  constructor(datos = {}) {
    if (!datos.codigo) throw new DatosInvalidosError('El pedido requiere un código.');
    if (!(datos.cliente instanceof Cliente)) {
      throw new DatosInvalidosError('El pedido requiere un cliente válido.');
    }
    if (!Array.isArray(datos.items) || datos.items.length === 0) {
      throw new DatosInvalidosError('El pedido requiere al menos un producto.');
    }
    this.#codigo = String(datos.codigo);
    this.#cliente = datos.cliente;
    this.#items = datos.items;
    this.#subtotal = Number(datos.subtotal ?? 0);
    this.#domicilio = Number(datos.domicilio ?? 0);
    this.#total = Number(datos.total ?? 0);
    this.#estado = datos.estado || EstadoPedido.PENDIENTE_ENVIO;
    this.#creadoEn = new Date(datos.creadoEn || Date.now());
    this.#expiraEn = new Date(datos.expiraEn || Date.now());
    this.#historial = Array.isArray(datos.historial) ? [...datos.historial] : [];
  }

  static crear({ codigo, cliente, items, configuracion, ahora = new Date() }) {
    const subtotal = items.reduce((total, item) => total + item.subtotal, 0);
    const domicilio = configuracion.calcularDomicilio(subtotal);
    const total = subtotal + domicilio;
    const expiraEn = new Date(ahora.getTime() + configuracion.minutosReserva * 60000);
    return new Pedido({
      codigo,
      cliente,
      items: [...items],
      subtotal,
      domicilio,
      total,
      estado: EstadoPedido.PENDIENTE_ENVIO,
      creadoEn: ahora,
      expiraEn,
      historial: [{
        estado: EstadoPedido.PENDIENTE_ENVIO,
        fecha: ahora.toISOString(),
        nota: 'Pedido generado y stock reservado.'
      }]
    });
  }

  get codigo() { return this.#codigo; }
  get cliente() { return this.#cliente; }
  get items() { return [...this.#items]; }
  get subtotal() { return this.#subtotal; }
  get domicilio() { return this.#domicilio; }
  get total() { return this.#total; }
  get estado() { return this.#estado; }
  get estadoEtiqueta() { return EstadoPedido.etiqueta(this.#estado); }
  get creadoEn() { return this.#creadoEn; }
  get expiraEn() { return this.#expiraEn; }
  get historial() { return [...this.#historial]; }
  get esFinal() { return EstadoPedido.esFinal(this.#estado); }
  get requiereFormula() { return this.#items.some((item) => item.producto.requiereFormula); }

  estaVencido(ahora = new Date()) {
    return this.#estado === EstadoPedido.PENDIENTE_ENVIO && ahora.getTime() >= this.#expiraEn.getTime();
  }

  transicionar(hacia, nota, ahora = new Date()) {
    EstadoPedido.validar(this.#estado, hacia);
    this.#estado = hacia;
    this.#historial.push({ estado: hacia, fecha: ahora.toISOString(), nota });
    return this;
  }

  confirmarEnvio(ahora = new Date()) {
    return this.transicionar(EstadoPedido.ENVIADO, 'El cliente confirmó el envío del mensaje por WhatsApp.', ahora);
  }

  confirmarVenta(ahora = new Date()) {
    return this.transicionar(EstadoPedido.CONFIRMADO, 'La droguería confirmó la venta y descontó el stock.', ahora);
  }

  marcarPreparando(ahora = new Date()) {
    return this.transicionar(EstadoPedido.PREPARANDO, 'El pedido entró en preparación.', ahora);
  }

  marcarEnRuta(ahora = new Date()) {
    return this.transicionar(EstadoPedido.EN_RUTA, 'El pedido salió a domicilio.', ahora);
  }

  marcarEntregado(ahora = new Date()) {
    return this.transicionar(EstadoPedido.ENTREGADO, 'El pedido fue entregado al cliente.', ahora);
  }

  cancelar(motivo, ahora = new Date()) {
    return this.transicionar(EstadoPedido.CANCELADO, motivo || 'Pedido cancelado.', ahora);
  }

  expirar(ahora = new Date()) {
    return this.transicionar(EstadoPedido.EXPIRADO, 'Reserva vencida: el mensaje no se confirmó a tiempo.', ahora);
  }

  toJSON() {
    return {
      codigo: this.#codigo,
      cliente: this.#cliente.toJSON(),
      items: this.#items.map((item) => item.toJSON()),
      subtotal: this.#subtotal,
      domicilio: this.#domicilio,
      total: this.#total,
      estado: this.#estado,
      creadoEn: this.#creadoEn.toISOString(),
      expiraEn: this.#expiraEn.toISOString(),
      historial: [...this.#historial]
    };
  }

  static desdeJSON(datos) {
    const cliente = new Cliente(datos.cliente);
    const items = (datos.items || []).map((item) => {
      const producto = FabricaProductos.crear(item.producto);
      return new ItemCarrito(producto, item.cantidad);
    });
    return new Pedido({
      codigo: datos.codigo,
      cliente,
      items,
      subtotal: datos.subtotal,
      domicilio: datos.domicilio,
      total: datos.total,
      estado: datos.estado,
      creadoEn: datos.creadoEn,
      expiraEn: datos.expiraEn,
      historial: datos.historial
    });
  }
}

module.exports = Pedido;
