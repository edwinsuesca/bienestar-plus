'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Contenedor = require('./Contenedor');
const Carrito = require('../domain/Carrito');
const Cliente = require('../domain/Cliente');

const raiz = path.resolve(__dirname, '..', '..');
fs.writeFileSync(path.join(raiz, 'data', 'pedidos.json'), '[]', 'utf8');

const {
  configuracion,
  servicioCatalogo,
  servicioPedidos,
  servicioInventario,
  servicioDashboard
} = Contenedor.crear({ raiz, numeroInicial: 44 });

const separador = (titulo) => {
  console.log('');
  console.log('='.repeat(72));
  console.log(titulo);
  console.log('='.repeat(72));
};

const dolex = servicioCatalogo.obtenerPorSlug('dolex-forte');
const ibuprofeno = servicioCatalogo.obtenerPorSlug('ibuprofeno-800-mg');
const enterogermina = servicioCatalogo.obtenerPorSlug('enterogermina');
const acetaminofen = servicioCatalogo.obtenerPorSlug('acetaminofen-500-mg');

separador('1. CATÁLOGO PÚBLICO');
console.log(`Productos cargados: ${servicioCatalogo.listar().length}`);
console.log(`Categorías: ${servicioCatalogo.categorias().map((c) => `${c.nombre} (${c.cantidad})`).join(', ')}`);
console.log(`Búsqueda "dolor": ${servicioCatalogo.listar({ q: 'dolor' }).map((p) => p.nombre).join(', ')}`);
console.log(`Filtro categoría "dolor-y-fiebre" y disponible: ${servicioCatalogo.listar({ categoria: 'dolor-y-fiebre', disponible: true }).length} productos`);
console.log(`Dolex Forte: ${dolex.precio} COP · disponible ${dolex.disponible} · fórmula ${dolex.requiereFormula}`);
console.log(`Ibuprofeno 800 mg: ${ibuprofeno.precio} COP · disponible ${ibuprofeno.disponible} · fórmula ${ibuprofeno.requiereFormula}`);

separador('2. CARRITO DE PEDIDO');
const carrito = new Carrito();
carrito.agregar(dolex, 2);
carrito.agregar(ibuprofeno, 1);
carrito.agregar(enterogermina, 1);
console.log(`Ítems: ${carrito.items.map((i) => `${i.cantidad} x ${i.producto.nombre}`).join(' · ')}`);
console.log(`Cantidad total: ${carrito.cantidadTotal}`);
console.log(`Subtotal: ${carrito.subtotal} COP`);
console.log(`Domicilio: ${configuracion.calcularDomicilio(carrito.subtotal)} COP`);
console.log(`Total: ${carrito.subtotal + configuracion.calcularDomicilio(carrito.subtotal)} COP`);

separador('3. CLIENTE Y PEDIDO');
const cliente = new Cliente({
  nombre: 'Laura Sofía Martínez',
  telefono: '3205112233',
  correo: 'laura.martinez@example.com',
  entrega: 'domicilio',
  direccion: 'Cra 12 # 8-30',
  barrio: 'Santa Inés',
  ciudad: 'Tunja',
  pago: 'tarjeta',
  observaciones: 'Llamar antes de entregar.'
});
const pedido = servicioPedidos.crearPedido({ carrito, cliente });
console.log(`Código: ${pedido.codigo}`);
console.log(`Estado: ${pedido.estadoEtiqueta}`);
console.log(`Subtotal: ${pedido.subtotal} · Domicilio: ${pedido.domicilio} · Total: ${pedido.total}`);
console.log(`Reserva vence: ${pedido.expiraEn.toISOString()}`);
console.log(`Stock de Ibuprofeno: ${ibuprofeno.stock} físico · ${ibuprofeno.reservado} reservado · ${ibuprofeno.disponible} disponible`);
console.log('Carrito vaciado:', carrito.vacio);

separador('4. MENSAJE DE WHATSAPP');
console.log(servicioPedidos.generarMensaje(pedido));

separador('5. CONFIRMACIÓN DE ENVÍO Y VENTA');
servicioPedidos.confirmarEnvio(pedido.codigo);
console.log(`Estado tras confirmar envío: ${servicioPedidos.consultar(pedido.codigo).estadoEtiqueta}`);
servicioPedidos.confirmarVenta(pedido.codigo);
const pedidoVendido = servicioPedidos.consultar(pedido.codigo);
console.log(`Estado tras confirmar venta: ${pedidoVendido.estadoEtiqueta}`);
console.log(`Stock de Ibuprofeno: ${ibuprofeno.stock} físico · ${ibuprofeno.reservado} reservado · ${ibuprofeno.disponible} disponible`);
console.log(`Historial: ${pedidoVendido.historial.map((h) => h.estado).join(' → ')}`);

separador('6. CANCELACIÓN ANTES DE LA VENTA');
const carrito2 = new Carrito();
carrito2.agregar(dolex, 1);
const pedido2 = servicioPedidos.crearPedido({ carrito: carrito2, cliente });
console.log(`Pedido ${pedido2.codigo} creado. Dolex disponible: ${dolex.disponible}`);
servicioPedidos.cancelar(pedido2.codigo, 'El cliente cambió de opinión.');
console.log(`Pedido cancelado. Dolex disponible: ${dolex.disponible} · estado: ${servicioPedidos.consultar(pedido2.codigo).estadoEtiqueta}`);

separador('7. EXPIRACIÓN DE RESERVA');
const carrito3 = new Carrito();
carrito3.agregar(dolex, 1);
const pedido3 = servicioPedidos.crearPedido({ carrito: carrito3, cliente });
console.log(`Pedido ${pedido3.codigo} creado. Dolex disponible: ${dolex.disponible}`);
const expirados = servicioPedidos.expirarVencidos(new Date(Date.now() + 31 * 60000));
console.log(`Pedidos expirados: ${expirados.map((p) => p.codigo).join(', ')}`);
console.log(`Dolex disponible tras expirar: ${dolex.disponible}`);

separador('8. VALIDACIÓN DE STOCK INSUFICIENTE');
const carrito4 = new Carrito();
try {
  carrito4.agregar(ibuprofeno, 4);
  console.log('ERROR: la validación no se ejecutó.');
} catch (error) {
  console.log(`Error controlado: ${error.name} — ${error.message}`);
}

separador('9. INVENTARIO Y DASHBOARD');
console.log('Resumen de inventario:', servicioInventario.resumen());
console.log('Productos bajo stock:', servicioInventario.bajoStock().map((p) => p.nombre).join(', '));
console.log('Últimos movimientos:');
servicioInventario.movimientos().slice(-6).forEach((m) => {
  console.log(`  ${m.tipo.padEnd(10)} ${m.cantidad} u. · stock ${m.stockAntes}→${m.stockDespues} · reservado ${m.reservadoAntes}→${m.reservadoDespues} · ${m.motivo}`);
});
console.log('Dashboard:', servicioDashboard.resumen());

separador('FIN DE LA EJECUCIÓN');
console.log('Todos los flujos se ejecutaron con clases de dominio y almacenes JSON.');
