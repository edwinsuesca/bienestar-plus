'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Configuracion = require('../domain/Configuracion');
const Inventario = require('../domain/Inventario');
const MensajeWhatsApp = require('../domain/MensajeWhatsApp');
const { AlmacenProductosJSON, AlmacenCategoriasJSON } = require('../persistence/AlmacenProductosJSON');
const AlmacenPedidosJSON = require('../persistence/AlmacenPedidosJSON');
const ServicioCatalogo = require('../services/ServicioCatalogo');
const ServicioPedidos = require('../services/ServicioPedidos');
const ServicioInventario = require('../services/ServicioInventario');
const ServicioAutenticacion = require('../services/ServicioAutenticacion');
const ServicioDashboard = require('../services/ServicioDashboard');
const { NoEncontradoError } = require('../domain/errors');

class Contenedor {
  static crear({ raiz = path.resolve(__dirname, '..', '..'), rutaPedidos = null, numeroInicial = 44 } = {}) {
    const dataDir = path.join(raiz, 'data');
    const rutaSettings = path.join(dataDir, 'settings.json');
    if (!fs.existsSync(rutaSettings)) {
      throw new NoEncontradoError(`No existe la configuración: ${rutaSettings}`);
    }
    const settings = JSON.parse(fs.readFileSync(rutaSettings, 'utf8'));
    const configuracion = new Configuracion(settings);
    const almacenProductos = new AlmacenProductosJSON({ ruta: path.join(dataDir, 'products.json') });
    const almacenCategorias = new AlmacenCategoriasJSON({ ruta: path.join(dataDir, 'categories.json') });
    const productos = almacenProductos.cargar();
    const categorias = almacenCategorias.cargar();
    const inventario = new Inventario(productos);
    const almacenPedidos = new AlmacenPedidosJSON({
      ruta: rutaPedidos || path.join(dataDir, 'pedidos.json')
    });
    const mensajeWhatsApp = new MensajeWhatsApp({ configuracion });
    const servicioCatalogo = new ServicioCatalogo({ inventario, categorias });
    const servicioPedidos = new ServicioPedidos({
      inventario,
      almacenPedidos,
      configuracion,
      mensajeWhatsApp,
      numeroInicial
    });
    const servicioInventario = new ServicioInventario({ inventario });
    const servicioAutenticacion = new ServicioAutenticacion({
      email: configuracion.adminEmail,
      password: configuracion.adminPassword
    });
    const servicioDashboard = new ServicioDashboard({ inventario, almacenPedidos });

    return {
      configuracion,
      inventario,
      almacenProductos,
      almacenPedidos,
      servicioCatalogo,
      servicioPedidos,
      servicioInventario,
      servicioAutenticacion,
      servicioDashboard,
      mensajeWhatsApp
    };
  }
}

module.exports = Contenedor;
