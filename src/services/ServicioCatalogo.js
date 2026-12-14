'use strict';

const { NoEncontradoError } = require('../domain/errors');

function normalizar(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

class ServicioCatalogo {
  #inventario;
  #categorias;

  constructor({ inventario, categorias = [] }) {
    this.#inventario = inventario;
    this.#categorias = categorias;
  }

  get inventario() { return this.#inventario; }

  listar({ q = '', categoria = '', disponible = false, precioMax = 0, orden = 'relevancia' } = {}) {
    const termino = normalizar(q);
    let productos = this.#inventario.todos().filter((producto) => producto.activo);

    if (categoria) {
      productos = productos.filter((producto) => producto.categoriaId === categoria);
    }
    if (disponible) {
      productos = productos.filter((producto) => producto.disponible > 0);
    }
    if (precioMax > 0) {
      productos = productos.filter((producto) => producto.precio <= precioMax);
    }
    if (termino) {
      productos = productos
        .map((producto) => ({
          producto,
          puntaje: this.#puntaje(producto, termino)
        }))
        .filter((item) => item.puntaje > 0)
        .sort((a, b) => b.puntaje - a.puntaje || a.producto.nombre.localeCompare(b.producto.nombre))
        .map((item) => item.producto);
    }
    if (orden === 'precio-asc') productos.sort((a, b) => a.precio - b.precio);
    if (orden === 'precio-desc') productos.sort((a, b) => b.precio - a.precio);
    if (orden === 'nombre') productos.sort((a, b) => a.nombre.localeCompare(b.nombre));
    return productos;
  }

  #puntaje(producto, termino) {
    const campos = [
      producto.nombre,
      producto.nombreCompleto,
      producto.marca,
      producto.principioActivo,
      producto.descripcionCorta,
      producto.indicaciones,
      ...producto.etiquetas
    ];
    let puntaje = 0;
    for (const campo of campos) {
      const texto = normalizar(campo);
      if (!texto) continue;
      if (texto === termino) puntaje += 10;
      else if (texto.startsWith(termino)) puntaje += 6;
      else if (texto.includes(termino)) puntaje += 3;
    }
    return puntaje;
  }

  obtenerPorSlug(slug) {
    const producto = this.#inventario.todos().find((item) => item.slug === slug);
    if (!producto) throw new NoEncontradoError(`No existe el producto ${slug}.`);
    return producto;
  }

  obtenerPorId(id) {
    return this.#inventario.obtener(id);
  }

  categorias() {
    return this.#categorias.map((categoria) => ({
      ...categoria.toJSON(),
      cantidad: this.#inventario.todos().filter((producto) => producto.categoriaId === categoria.id).length
    }));
  }

  destacados() {
    return this.#inventario.todos().filter((producto) => producto.destacado && producto.activo);
  }

  bajoStock() {
    return this.#inventario.bajoStock();
  }
}

module.exports = ServicioCatalogo;
