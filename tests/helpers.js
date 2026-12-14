'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Contenedor = require('../src/app/Contenedor');
const Carrito = require('../src/domain/Carrito');
const Cliente = require('../src/domain/Cliente');

function crearEntorno() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-oop-'));
  const rutaPedidos = path.join(dir, 'pedidos.json');
  fs.writeFileSync(rutaPedidos, '[]', 'utf8');
  const app = Contenedor.crear({
    raiz: path.resolve(__dirname, '..'),
    rutaPedidos,
    numeroInicial: 1
  });
  return { app, dir, rutaPedidos };
}

function clienteSistema(overrides = {}) {
  return new Cliente({
    nombre: 'Laura Sofía Martínez',
    telefono: '3205112233',
    correo: 'laura.martinez@example.com',
    entrega: 'domicilio',
    direccion: 'Cra 12 # 8-30',
    barrio: 'Santa Inés',
    ciudad: 'Tunja',
    pago: 'tarjeta',
    observaciones: 'Llamar antes de entregar.',
    ...overrides
  });
}

function carritoCon(app, items) {
  const carrito = new Carrito();
  for (const [slug, cantidad] of items) {
    carrito.agregar(app.servicioCatalogo.obtenerPorSlug(slug), cantidad);
  }
  return carrito;
}

module.exports = { crearEntorno, clienteSistema, carritoCon };
