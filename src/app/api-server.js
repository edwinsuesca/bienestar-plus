'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const Contenedor = require('./Contenedor');
const Carrito = require('../domain/Carrito');
const Cliente = require('../domain/Cliente');
const { ErrorDominio, DatosInvalidosError } = require('../domain/errors');

const RAIZ = path.resolve(__dirname, '..', '..');
const PUERTO = Number(process.argv[2]) || Number(process.env.PORT) || 3000;
const app = Contenedor.crear({ raiz: RAIZ });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf'
};

function cabeceras(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function json(res, estado, datos) {
  cabeceras(res);
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(datos, null, 2));
}

function leerJson(req) {
  return new Promise((resolve, reject) => {
    let cuerpo = '';
    req.on('data', (fragmento) => {
      cuerpo += fragmento;
      if (cuerpo.length > 1024 * 1024) {
        reject(new DatosInvalidosError('El cuerpo de la solicitud supera 1 MB.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!cuerpo.trim()) return resolve({});
      try {
        resolve(JSON.parse(cuerpo));
      } catch (error) {
        reject(new DatosInvalidosError('El cuerpo no es un JSON válido.'));
      }
    });
    req.on('error', reject);
  });
}

function tokenDe(req) {
  const cabecera = req.headers.authorization || '';
  return cabecera.startsWith('Bearer ') ? cabecera.slice(7) : '';
}

function exigirSesion(req) {
  return app.servicioAutenticacion.validarToken(tokenDe(req));
}

function servirEstatico(req, res, pathname) {
  let relativo = decodeURIComponent(pathname);
  if (relativo.endsWith('/')) relativo += 'index.html';
  const archivo = path.resolve(RAIZ, `.${relativo}`);
  if (!archivo.startsWith(RAIZ)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 — Acceso denegado');
    return;
  }
  if (!fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 — No encontrado');
    return;
  }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(archivo).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  fs.createReadStream(archivo).pipe(res);
}

async function manejarApi(req, res, url) {
  const { pathname, searchParams } = url;
  const metodo = req.method;

  if (metodo === 'OPTIONS') {
    cabeceras(res);
    res.writeHead(204);
    return res.end();
  }

  if (metodo === 'GET' && pathname === '/api/salud') {
    return json(res, 200, { ok: true, servicio: 'Bienestar Plus API', version: '1.0.0', hora: new Date().toISOString() });
  }

  if (metodo === 'GET' && pathname === '/api/catalogo') {
    const productos = app.servicioCatalogo.listar({
      q: searchParams.get('q') || '',
      categoria: searchParams.get('categoria') || '',
      disponible: searchParams.get('disponible') === '1' || searchParams.get('disponible') === 'true',
      precioMax: Number(searchParams.get('precioMax') || 0),
      orden: searchParams.get('orden') || 'relevancia'
    });
    return json(res, 200, { ok: true, total: productos.length, productos: productos.map((p) => p.fichaPublica()) });
  }

  if (metodo === 'GET' && pathname.startsWith('/api/catalogo/')) {
    const slug = decodeURIComponent(pathname.slice('/api/catalogo/'.length));
    return json(res, 200, { ok: true, producto: app.servicioCatalogo.obtenerPorSlug(slug).fichaPublica() });
  }

  if (metodo === 'GET' && pathname === '/api/categorias') {
    return json(res, 200, { ok: true, categorias: app.servicioCatalogo.categorias() });
  }

  if (metodo === 'POST' && pathname === '/api/pedidos') {
    const cuerpo = await leerJson(req);
    const carrito = new Carrito();
    for (const item of cuerpo.items || []) {
      const producto = app.servicioCatalogo.obtenerPorId(item.productoId);
      carrito.agregar(producto, Number(item.cantidad || 1));
    }
    const cliente = new Cliente(cuerpo.cliente || {});
    const pedido = app.servicioPedidos.crearPedido({ carrito, cliente });
    return json(res, 201, {
      ok: true,
      pedido: pedido.toJSON(),
      mensaje: app.servicioPedidos.generarMensaje(pedido),
      enlace: app.servicioPedidos.generarEnlace(pedido)
    });
  }

  if (metodo === 'GET' && pathname.startsWith('/api/pedidos/')) {
    const codigo = decodeURIComponent(pathname.slice('/api/pedidos/'.length));
    return json(res, 200, { ok: true, pedido: app.servicioPedidos.consultar(codigo).toJSON() });
  }

  if (metodo === 'POST' && /^\/api\/pedidos\/[^/]+\/enviar$/.test(pathname)) {
    const codigo = decodeURIComponent(pathname.split('/')[3]);
    return json(res, 200, { ok: true, pedido: app.servicioPedidos.confirmarEnvio(codigo).toJSON() });
  }

  if (metodo === 'POST' && /^\/api\/pedidos\/[^/]+\/confirmar$/.test(pathname)) {
    const codigo = decodeURIComponent(pathname.split('/')[3]);
    return json(res, 200, { ok: true, pedido: app.servicioPedidos.confirmarVenta(codigo).toJSON() });
  }

  if (metodo === 'POST' && /^\/api\/pedidos\/[^/]+\/cancelar$/.test(pathname)) {
    const codigo = decodeURIComponent(pathname.split('/')[3]);
    const cuerpo = await leerJson(req);
    return json(res, 200, {
      ok: true,
      pedido: app.servicioPedidos.cancelar(codigo, cuerpo.motivo || 'Cancelación solicitada por el cliente').toJSON()
    });
  }

  if (metodo === 'POST' && pathname === '/api/admin/login') {
    const cuerpo = await leerJson(req);
    return json(res, 200, { ok: true, ...app.servicioAutenticacion.iniciarSesion(cuerpo.email, cuerpo.password) });
  }

  if (metodo === 'GET' && pathname === '/api/admin/inventario') {
    exigirSesion(req);
    return json(res, 200, {
      ok: true,
      resumen: app.servicioInventario.resumen(),
      productos: app.servicioInventario.listar()
    });
  }

  if (metodo === 'PATCH' && pathname.startsWith('/api/admin/inventario/')) {
    exigirSesion(req);
    const productoId = decodeURIComponent(pathname.slice('/api/admin/inventario/'.length));
    const cuerpo = await leerJson(req);
    if (cuerpo.stock === undefined) {
      throw new DatosInvalidosError('Debes indicar el nuevo stock.');
    }
    return json(res, 200, {
      ok: true,
      ...app.servicioInventario.ajustar(productoId, Number(cuerpo.stock), cuerpo.motivo)
    });
  }

  if (metodo === 'GET' && pathname === '/api/admin/pedidos') {
    exigirSesion(req);
    const estado = searchParams.get('estado');
    const pedidos = app.servicioPedidos.listar()
      .filter((pedido) => !estado || pedido.estado === estado)
      .map((pedido) => pedido.toJSON());
    return json(res, 200, { ok: true, total: pedidos.length, pedidos });
  }

  if (metodo === 'GET' && pathname === '/api/admin/dashboard') {
    exigirSesion(req);
    return json(res, 200, { ok: true, resumen: app.servicioDashboard.resumen() });
  }

  return json(res, 404, { ok: false, error: 'Ruta de API no encontrada.' });
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      await manejarApi(req, res, url);
    } else {
      servirEstatico(req, res, url.pathname);
    }
  } catch (error) {
    if (error instanceof ErrorDominio) {
      const estados = {
        DATOS_INVALIDOS: 400,
        STOCK_INSUFICIENTE: 409,
        TRANSICION_INVALIDA: 409,
        NO_ENCONTRADO: 404,
        NO_AUTORIZADO: 401
      };
      json(res, estados[error.codigo] || 500, { ok: false, codigo: error.codigo, error: error.message });
    } else {
      console.error(error);
      json(res, 500, { ok: false, error: 'Error interno del servidor.' });
    }
  }
});

servidor.listen(PUERTO, () => {
  console.log('');
  console.log('  Bienestar Plus — API OOP + sitio del sistema');
  console.log(`  Sitio:  http://localhost:${PUERTO}/`);
  console.log(`  Salud:  http://localhost:${PUERTO}/api/salud`);
  console.log(`  Admin:  ${app.configuracion.adminEmail} / Bienestar2026*`);
  console.log('');
});
