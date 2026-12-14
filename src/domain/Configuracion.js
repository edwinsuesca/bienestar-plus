'use strict';

const { DatosInvalidosError } = require('./errors');

class Configuracion {
  #nombreTienda;
  #nombreCorto;
  #whatsapp;
  #whatsappDisplay;
  #telefono;
  #direccion;
  #ciudad;
  #horario;
  #costoDomicilio;
  #umbralDomicilioGratis;
  #minutosReserva;
  #moneda;
  #prefijoPedido;
  #adminEmail;
  #adminPassword;

  constructor(datos = {}) {
    this.#nombreTienda = String(datos.storeName || 'Droguería Bienestar Plus').trim();
    this.#nombreCorto = String(datos.shortName || 'Bienestar Plus').trim();
    this.#whatsapp = String(datos.whatsapp || '').replace(/\D/g, '');
    this.#whatsappDisplay = String(datos.whatsappDisplay || '').trim();
    this.#telefono = String(datos.phone || '').trim();
    this.#direccion = String(datos.address || '').trim();
    this.#ciudad = String(datos.city || '').trim();
    this.#horario = String(datos.hours || '').trim();
    this.#costoDomicilio = Number(datos.deliveryFee || 0);
    this.#umbralDomicilioGratis = Number(datos.freeShippingThreshold || 0);
    this.#minutosReserva = Number(datos.reservationMinutes || 30);
    this.#moneda = String(datos.currency || 'COP');
    this.#prefijoPedido = String(datos.orderPrefix || 'BP');
    this.#adminEmail = String(datos.admin?.email || '').trim().toLowerCase();
    this.#adminPassword = String(datos.admin?.password || '');
    if (!this.#whatsapp || !this.#direccion || !this.#ciudad) {
      throw new DatosInvalidosError('La configuración requiere WhatsApp, dirección y ciudad.');
    }
  }

  get nombreTienda() { return this.#nombreTienda; }
  get nombreCorto() { return this.#nombreCorto; }
  get whatsapp() { return this.#whatsapp; }
  get whatsappDisplay() { return this.#whatsappDisplay; }
  get telefono() { return this.#telefono; }
  get direccion() { return this.#direccion; }
  get ciudad() { return this.#ciudad; }
  get horario() { return this.#horario; }
  get costoDomicilio() { return this.#costoDomicilio; }
  get umbralDomicilioGratis() { return this.#umbralDomicilioGratis; }
  get minutosReserva() { return this.#minutosReserva; }
  get moneda() { return this.#moneda; }
  get prefijoPedido() { return this.#prefijoPedido; }
  get adminEmail() { return this.#adminEmail; }
  get adminPassword() { return this.#adminPassword; }

  calcularDomicilio(subtotal) {
    if (subtotal <= 0) return 0;
    return subtotal >= this.#umbralDomicilioGratis ? 0 : this.#costoDomicilio;
  }

  toJSON() {
    return {
      nombreTienda: this.#nombreTienda,
      nombreCorto: this.#nombreCorto,
      whatsapp: this.#whatsapp,
      whatsappDisplay: this.#whatsappDisplay,
      telefono: this.#telefono,
      direccion: this.#direccion,
      ciudad: this.#ciudad,
      horario: this.#horario,
      costoDomicilio: this.#costoDomicilio,
      umbralDomicilioGratis: this.#umbralDomicilioGratis,
      minutosReserva: this.#minutosReserva,
      moneda: this.#moneda,
      prefijoPedido: this.#prefijoPedido,
      adminEmail: this.#adminEmail
    };
  }
}

module.exports = Configuracion;
