'use strict';

const crypto = require('node:crypto');
const { NoAutorizadoError } = require('../domain/errors');

class ServicioAutenticacion {
  #email;
  #hashPassword;
  #minutosSesion;
  #sesiones = new Map();

  constructor({ email, password, minutosSesion = 120 }) {
    this.#email = String(email || '').trim().toLowerCase();
    this.#hashPassword = ServicioAutenticacion.hash(password);
    this.#minutosSesion = minutosSesion;
  }

  static hash(password) {
    return crypto.createHash('sha256').update(String(password)).digest('hex');
  }

  iniciarSesion(email, password) {
    const correo = String(email || '').trim().toLowerCase();
    if (correo !== this.#email || ServicioAutenticacion.hash(password) !== this.#hashPassword) {
      throw new NoAutorizadoError('Credenciales inválidas.');
    }
    const token = crypto.randomUUID();
    const expiraEn = new Date(Date.now() + this.#minutosSesion * 60000);
    this.#sesiones.set(token, { email: correo, expiraEn, rol: 'Administrador' });
    return {
      token,
      expiraEn: expiraEn.toISOString(),
      usuario: { email: correo, rol: 'Administrador' }
    };
  }

  validarToken(token) {
    const sesion = this.#sesiones.get(token);
    if (!sesion || sesion.expiraEn.getTime() <= Date.now()) {
      this.#sesiones.delete(token);
      throw new NoAutorizadoError('La sesión expiró o no es válida.');
    }
    return sesion;
  }

  cerrarSesion(token) {
    this.#sesiones.delete(token);
    return true;
  }
}

module.exports = ServicioAutenticacion;
