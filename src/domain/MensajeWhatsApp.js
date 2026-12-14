'use strict';

const ETIQUETAS_PAGO = Object.freeze({
  contraentrega: 'Contra entrega (efectivo)',
  transferencia: 'Transferencia o Nequi',
  tarjeta: 'Tarjeta contra entrega'
});

class MensajeWhatsApp {
  #configuracion;

  constructor({ configuracion }) {
    this.#configuracion = configuracion;
  }

  formatearCOP(valor) {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    }).format(Number(valor) || 0);
  }

  generar(pedido) {
    const lineas = [];
    lineas.push(`Hola, ${this.#configuracion.nombreCorto}. Quiero hacer este pedido:`);
    lineas.push('');
    lineas.push(`*Pedido:* ${pedido.codigo}`);
    lineas.push(`*Cliente:* ${pedido.cliente.nombre}`);
    lineas.push(`*Teléfono:* ${pedido.cliente.telefonoDisplay}`);
    if (pedido.cliente.entrega === 'domicilio') {
      lineas.push(`*Entrega:* Domicilio — ${pedido.cliente.direccion}, ${pedido.cliente.barrio}, ${pedido.cliente.ciudad}`);
    } else {
      lineas.push(`*Entrega:* Recoger en la droguería — ${this.#configuracion.direccion}, ${this.#configuracion.ciudad}`);
    }
    lineas.push(`*Pago:* ${ETIQUETAS_PAGO[pedido.cliente.pago] || pedido.cliente.pago}`);
    lineas.push('');
    lineas.push('*Productos:*');
    pedido.items.forEach((item, indice) => {
      lineas.push(`${indice + 1}. ${item.cantidad} x ${item.producto.nombre} (${item.producto.presentacion}) — ${this.formatearCOP(item.subtotal)}`);
    });
    lineas.push('');
    lineas.push(`*Subtotal:* ${this.formatearCOP(pedido.subtotal)}`);
    lineas.push(`*Domicilio:* ${pedido.domicilio === 0 ? 'Gratis' : this.formatearCOP(pedido.domicilio)}`);
    lineas.push(`*Total:* ${this.formatearCOP(pedido.total)}`);
    if (pedido.cliente.observaciones) {
      lineas.push('');
      lineas.push(`*Observaciones:* ${pedido.cliente.observaciones}`);
    }
    if (pedido.requiereFormula) {
      lineas.push('');
      lineas.push('*Fórmula médica:* este pedido incluye productos que requieren fórmula. Adjuntaré la fórmula en este chat.');
    }
    lineas.push('');
    lineas.push(`Pedido generado desde el sitio web de ${this.#configuracion.nombreTienda}.`);
    lineas.push('No automedicarse. Consulta a tu médico.');
    return lineas.join('\n');
  }

  enlace(pedido) {
    return `https://wa.me/${this.#configuracion.whatsapp}?text=${encodeURIComponent(this.generar(pedido))}`;
  }
}

module.exports = MensajeWhatsApp;
