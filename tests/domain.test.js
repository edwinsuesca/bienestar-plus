'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Producto = require('../src/domain/Producto');
const MedicamentoControlado = require('../src/domain/MedicamentoControlado');
const Carrito = require('../src/domain/Carrito');
const Cliente = require('../src/domain/Cliente');
const EstadoPedido = require('../src/domain/EstadoPedido');
const { DatosInvalidosError, StockInsuficienteError, TransicionInvalidaError } = require('../src/domain/errors');

function productoSistema(overrides = {}) {
  return new Producto({
    id: 'P01', sku: '155589', slug: 'dolex-forte', name: 'Dolex Forte',
    brand: 'Dolex', category: 'dolor-y-fiebre', presentation: 'Caja x 10 tabletas',
    price: 12900, listPrice: 22000, stock: 10, reserved: 2, minStock: 3,
    ...overrides
  });
}

test('Producto calcula disponible y actualiza reservas', () => {
  const producto = productoSistema();
  assert.equal(producto.disponible, 8);
  producto.reservar(3);
  assert.equal(producto.reservado, 5);
  assert.equal(producto.disponible, 5);
  producto.liberarReserva(2);
  assert.equal(producto.reservado, 3);
  producto.descontar(3);
  assert.equal(producto.stock, 7);
  assert.equal(producto.reservado, 0);
  assert.equal(producto.disponible, 7);
});

test('Producto rechaza reservas por encima de la disponibilidad', () => {
  const producto = productoSistema({ stock: 2, reserved: 0 });
  assert.throws(() => producto.reservar(3), StockInsuficienteError);
});

test('MedicamentoControlado especializa la ficha y exige fórmula', () => {
  const producto = new MedicamentoControlado({
    id: 'P03', sku: '3', slug: 'ibuprofeno-800-mg', name: 'Ibuprofeno 800 mg',
    price: 39900, stock: 3, reserved: 0, requiresPrescription: true,
    activeIngredient: 'Ibuprofeno', registry: '2016M-0005498-R1'
  });
  assert.equal(producto.requiereFormula, true);
  assert.equal(producto.fichaPublica().requiereFormula, true);
  assert.match(producto.fichaPublica().advertenciaFormula, /fórmula médica/i);
});

test('Carrito agrega, actualiza, elimina y calcula totales', () => {
  const carrito = new Carrito();
  const dolex = productoSistema();
  carrito.agregar(dolex, 2);
  carrito.agregar(dolex, 1);
  assert.equal(carrito.cantidadTotal, 3);
  assert.equal(carrito.subtotal, 38700);
  carrito.actualizar('P01', 1);
  assert.equal(carrito.cantidadTotal, 1);
  carrito.eliminar('P01');
  assert.equal(carrito.vacio, true);
});

test('Carrito rechaza cantidades superiores al stock disponible', () => {
  const carrito = new Carrito();
  assert.throws(() => carrito.agregar(productoSistema({ stock: 2, reserved: 0 }), 3), StockInsuficienteError);
});

test('Cliente valida teléfono, dirección y forma de pago', () => {
  const valido = new Cliente({
    nombre: 'Laura Sofía Martínez', telefono: '3205112233', entrega: 'domicilio',
    direccion: 'Cra 12 # 8-30', barrio: 'Santa Inés', pago: 'tarjeta'
  });
  assert.equal(valido.telefono, '3205112233');
  assert.match(valido.telefonoDisplay, /^\+57 320 511 2233$/);
  assert.throws(() => new Cliente({ nombre: 'Ana', telefono: '123', entrega: 'domicilio', direccion: 'Calle 1', barrio: 'Centro', pago: 'tarjeta' }), DatosInvalidosError);
  assert.throws(() => new Cliente({ nombre: 'Ana Pérez', telefono: '3205112233', entrega: 'domicilio', direccion: '', barrio: '', pago: 'tarjeta' }), DatosInvalidosError);
});

test('EstadoPedido permite solo transiciones válidas', () => {
  assert.equal(EstadoPedido.validar(EstadoPedido.PENDIENTE_ENVIO, EstadoPedido.ENVIADO), true);
  assert.equal(EstadoPedido.validar(EstadoPedido.ENVIADO, EstadoPedido.CONFIRMADO), true);
  assert.throws(() => EstadoPedido.validar(EstadoPedido.PENDIENTE_ENVIO, EstadoPedido.ENTREGADO), TransicionInvalidaError);
  assert.throws(() => EstadoPedido.validar(EstadoPedido.ENTREGADO, EstadoPedido.CANCELADO), TransicionInvalidaError);
});
