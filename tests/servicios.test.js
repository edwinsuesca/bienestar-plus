'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { crearEntorno, clienteSistema, carritoCon } = require('./helpers');
const EstadoPedido = require('../src/domain/EstadoPedido');
const { StockInsuficienteError, NoAutorizadoError } = require('../src/domain/errors');

test('ServicioCatalogo carga 24 productos, busca y filtra', () => {
  const { app } = crearEntorno();
  assert.equal(app.servicioCatalogo.listar().length, 24);
  const resultados = app.servicioCatalogo.listar({ q: 'dolor' });
  assert.ok(resultados.length >= 3);
  assert.ok(resultados.some((p) => p.slug === 'dolex-forte'));
  const categoria = app.servicioCatalogo.listar({ categoria: 'dolor-y-fiebre', disponible: true });
  assert.ok(categoria.every((p) => p.categoriaId === 'dolor-y-fiebre' && p.disponible > 0));
});

test('ServicioPedidos crea el pedido, reserva stock y genera el mensaje', () => {
  const { app } = crearEntorno();
  const carrito = carritoCon(app, [['dolex-forte', 2], ['ibuprofeno-800-mg', 1]]);
  const pedido = app.servicioPedidos.crearPedido({ carrito, cliente: clienteSistema() });
  assert.equal(pedido.codigo, 'BP-2026-0001');
  assert.equal(pedido.estado, EstadoPedido.PENDIENTE_ENVIO);
  assert.equal(pedido.total, 65700);
  assert.equal(carrito.vacio, true);
  const ibuprofeno = app.servicioCatalogo.obtenerPorSlug('ibuprofeno-800-mg');
  assert.equal(ibuprofeno.reservado, 1);
  assert.equal(ibuprofeno.disponible, 2);
  const mensaje = app.servicioPedidos.generarMensaje(pedido);
  assert.match(mensaje, /BP-2026-0001/);
  assert.match(mensaje, /Laura Sofía Martínez/);
  assert.match(mensaje, /Total/);
  assert.match(mensaje, /Fórmula médica/);
  assert.match(app.servicioPedidos.generarEnlace(pedido), /^https:\/\/wa\.me\//);
});

test('ServicioPedidos confirma envío y venta, y descuenta stock', () => {
  const { app } = crearEntorno();
  const carrito = carritoCon(app, [['dolex-forte', 2]]);
  const pedido = app.servicioPedidos.crearPedido({ carrito, cliente: clienteSistema() });
  app.servicioPedidos.confirmarEnvio(pedido.codigo);
  assert.equal(app.servicioPedidos.consultar(pedido.codigo).estado, EstadoPedido.ENVIADO);
  app.servicioPedidos.confirmarVenta(pedido.codigo);
  const vendido = app.servicioPedidos.consultar(pedido.codigo);
  assert.equal(vendido.estado, EstadoPedido.CONFIRMADO);
  const dolex = app.servicioCatalogo.obtenerPorSlug('dolex-forte');
  assert.equal(dolex.stock, 22);
  assert.equal(dolex.reservado, 0);
  assert.equal(dolex.disponible, 22);
});

test('ServicioPedidos cancela antes de la venta y libera la reserva', () => {
  const { app } = crearEntorno();
  const carrito = carritoCon(app, [['dolex-forte', 1]]);
  const pedido = app.servicioPedidos.crearPedido({ carrito, cliente: clienteSistema() });
  const dolex = app.servicioCatalogo.obtenerPorSlug('dolex-forte');
  assert.equal(dolex.disponible, 23);
  app.servicioPedidos.cancelar(pedido.codigo, 'Cambio de opinión');
  assert.equal(app.servicioPedidos.consultar(pedido.codigo).estado, EstadoPedido.CANCELADO);
  assert.equal(dolex.disponible, 24);
});

test('ServicioPedidos cancela después de la venta y devuelve el stock', () => {
  const { app } = crearEntorno();
  const carrito = carritoCon(app, [['dolex-forte', 1]]);
  const pedido = app.servicioPedidos.crearPedido({ carrito, cliente: clienteSistema() });
  app.servicioPedidos.confirmarEnvio(pedido.codigo);
  app.servicioPedidos.confirmarVenta(pedido.codigo);
  const dolex = app.servicioCatalogo.obtenerPorSlug('dolex-forte');
  assert.equal(dolex.stock, 23);
  app.servicioPedidos.cancelar(pedido.codigo, 'Devolución');
  assert.equal(dolex.stock, 24);
});

test('ServicioPedidos expira reservas vencidas y libera el stock', () => {
  const { app } = crearEntorno();
  const carrito = carritoCon(app, [['dolex-forte', 1]]);
  const pedido = app.servicioPedidos.crearPedido({ carrito, cliente: clienteSistema() });
  const dolex = app.servicioCatalogo.obtenerPorSlug('dolex-forte');
  assert.equal(dolex.disponible, 23);
  const expirados = app.servicioPedidos.expirarVencidos(new Date(Date.now() + 31 * 60000));
  assert.deepEqual(expirados.map((p) => p.codigo), [pedido.codigo]);
  assert.equal(app.servicioPedidos.consultar(pedido.codigo).estado, EstadoPedido.EXPIRADO);
  assert.equal(dolex.disponible, 24);
});

test('ServicioPedidos rechaza un carrito sin disponibilidad', () => {
  const { app } = crearEntorno();
  assert.throws(() => carritoCon(app, [['ibuprofeno-800-mg', 4]]), StockInsuficienteError);
});

test('AlmacenPedidosJSON persiste y recupera el pedido', () => {
  const { app, rutaPedidos } = crearEntorno();
  const carrito = carritoCon(app, [['dolex-forte', 1]]);
  const pedido = app.servicioPedidos.crearPedido({ carrito, cliente: clienteSistema() });
  const fs = require('node:fs');
  const guardado = JSON.parse(fs.readFileSync(rutaPedidos, 'utf8'));
  assert.equal(guardado.length, 1);
  assert.equal(guardado[0].codigo, pedido.codigo);
  assert.equal(guardado[0].items[0].producto.slug, 'dolex-forte');
});

test('ServicioAutenticacion valida credenciales y token', () => {
  const { app } = crearEntorno();
  const sesion = app.servicioAutenticacion.iniciarSesion('admin@bienestarplus.example', 'Bienestar2026*');
  assert.ok(sesion.token);
  assert.equal(app.servicioAutenticacion.validarToken(sesion.token).rol, 'Administrador');
  assert.throws(() => app.servicioAutenticacion.iniciarSesion('admin@bienestarplus.example', 'incorrecta'), NoAutorizadoError);
});

test('ServicioDashboard resume pedidos, ventas y stock', () => {
  const { app } = crearEntorno();
  const carrito = carritoCon(app, [['dolex-forte', 1]]);
  const pedido = app.servicioPedidos.crearPedido({ carrito, cliente: clienteSistema() });
  app.servicioPedidos.confirmarEnvio(pedido.codigo);
  app.servicioPedidos.confirmarVenta(pedido.codigo);
  const resumen = app.servicioDashboard.resumen();
  assert.equal(resumen.totalPedidos, 1);
  assert.equal(resumen.ventasConfirmadas, 1);
  assert.equal(resumen.totalVendido, 17900);
  assert.ok(resumen.stockBajo >= 1);
});
