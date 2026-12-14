'use strict';

const { DatosInvalidosError } = require('./errors');

const ENTREGAS = new Set(['domicilio', 'recoger']);
const PAGOS = new Set(['contraentrega', 'transferencia', 'tarjeta']);

class Cliente {
  #nombre;
  #telefono;
  #correo;
  #entrega;
  #direccion;
  #barrio;
  #ciudad;
  #pago;
  #observaciones;

  constructor(datos = {}) {
    this.#nombre = String(datos.nombre || '').trim();
    this.#telefono = String(datos.telefono || '').replace(/\D/g, '');
    this.#correo = String(datos.correo || '').trim();
    this.#entrega = String(datos.entrega || 'domicilio').trim();
    this.#direccion = String(datos.direccion || '').trim();
    this.#barrio = String(datos.barrio || '').trim();
    this.#ciudad = String(datos.ciudad || 'Tunja').trim();
    this.#pago = String(datos.pago || 'contraentrega').trim();
    this.#observaciones = String(datos.observaciones || '').trim();
    this.validar();
  }

  validar() {
    if (this.#nombre.length < 3) {
      throw new DatosInvalidosError('El nombre del cliente debe tener al menos 3 caracteres.');
    }
    if (this.#telefono.length !== 10) {
      throw new DatosInvalidosError('El teléfono debe tener 10 dígitos.');
    }
    if (this.#correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.#correo)) {
      throw new DatosInvalidosError('El correo electrónico no es válido.');
    }
    if (!ENTREGAS.has(this.#entrega)) {
      throw new DatosInvalidosError('La modalidad de entrega no es válida.');
    }
    if (this.#entrega === 'domicilio' && this.#direccion.length < 5) {
      throw new DatosInvalidosError('La dirección es obligatoria para entrega a domicilio.');
    }
    if (this.#entrega === 'domicilio' && this.#barrio.length < 2) {
      throw new DatosInvalidosError('El barrio es obligatorio para entrega a domicilio.');
    }
    if (!PAGOS.has(this.#pago)) {
      throw new DatosInvalidosError('La forma de pago no es válida.');
    }
    return true;
  }

  get nombre() { return this.#nombre; }
  get telefono() { return this.#telefono; }
  get correo() { return this.#correo; }
  get entrega() { return this.#entrega; }
  get direccion() { return this.#direccion; }
  get barrio() { return this.#barrio; }
  get ciudad() { return this.#ciudad; }
  get pago() { return this.#pago; }
  get observaciones() { return this.#observaciones; }

  get telefonoDisplay() {
    if (this.#telefono.length === 10) {
      return `+57 ${this.#telefono.slice(0, 3)} ${this.#telefono.slice(3, 6)} ${this.#telefono.slice(6)}`;
    }
    return this.#telefono;
  }

  toJSON() {
    return {
      nombre: this.#nombre,
      telefono: this.#telefono,
      correo: this.#correo,
      entrega: this.#entrega,
      direccion: this.#direccion,
      barrio: this.#barrio,
      ciudad: this.#ciudad,
      pago: this.#pago,
      observaciones: this.#observaciones
    };
  }
}

module.exports = Cliente;
