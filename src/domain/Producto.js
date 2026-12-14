'use strict';

const { DatosInvalidosError, StockInsuficienteError } = require('./errors');

class Producto {
  #id;
  #sku;
  #slug;
  #nombre;
  #nombreCompleto;
  #marca;
  #categoriaId;
  #categoriaNombre;
  #presentacion;
  #precio;
  #precioLista;
  #stock;
  #reservado;
  #stockMinimo;
  #destacado;
  #principioActivo;
  #registroSanitario;
  #descripcion;
  #descripcionCorta;
  #indicaciones;
  #dosis;
  #advertencias;
  #etiquetas;
  #imagen;
  #imagenAlt;
  #activo;

  constructor(datos = {}) {
    if (!datos.id || !datos.slug || !datos.name) {
      throw new DatosInvalidosError('El producto requiere id, slug y nombre.');
    }
    this.#id = String(datos.id);
    this.#sku = String(datos.sku || datos.id);
    this.#slug = String(datos.slug);
    this.#nombre = String(datos.name).trim();
    this.#nombreCompleto = String(datos.fullName || datos.name).trim();
    this.#marca = String(datos.brand || '').trim();
    this.#categoriaId = String(datos.category || '').trim();
    this.#categoriaNombre = String(datos.categoryName || '').trim();
    this.#presentacion = String(datos.presentation || '').trim();
    this.#precio = this.#enteroNoNegativo(datos.price, 'precio');
    this.#precioLista = this.#enteroNoNegativo(datos.listPrice ?? datos.price, 'precio de lista');
    this.#stock = this.#enteroNoNegativo(datos.stock, 'stock');
    this.#reservado = this.#enteroNoNegativo(datos.reserved, 'reservado');
    this.#stockMinimo = this.#enteroNoNegativo(datos.minStock, 'stock mínimo');
    this.#destacado = Boolean(datos.featured);
    this.#principioActivo = String(datos.activeIngredient || '').trim();
    this.#registroSanitario = String(datos.registry || '').trim();
    this.#descripcion = String(datos.description || '').trim();
    this.#descripcionCorta = String(datos.shortDescription || '').trim();
    this.#indicaciones = String(datos.indications || '').trim();
    this.#dosis = String(datos.dosage || '').trim();
    this.#advertencias = String(datos.warnings || '').trim();
    this.#etiquetas = Array.isArray(datos.tags) ? [...datos.tags] : [];
    this.#imagen = String(datos.image || '').trim();
    this.#imagenAlt = String(datos.imageAlt || '').trim();
    this.#activo = datos.active !== false;

    if (this.#reservado > this.#stock) {
      throw new DatosInvalidosError(`El producto ${this.#id} tiene reservas mayores al stock.`);
    }
  }

  #enteroNoNegativo(valor, campo) {
    const numero = Number(valor ?? 0);
    if (!Number.isInteger(numero) || numero < 0) {
      throw new DatosInvalidosError(`El campo ${campo} debe ser un entero no negativo.`);
    }
    return numero;
  }

  get id() { return this.#id; }
  get sku() { return this.#sku; }
  get slug() { return this.#slug; }
  get nombre() { return this.#nombre; }
  get nombreCompleto() { return this.#nombreCompleto; }
  get marca() { return this.#marca; }
  get categoriaId() { return this.#categoriaId; }
  get categoriaNombre() { return this.#categoriaNombre; }
  get presentacion() { return this.#presentacion; }
  get precio() { return this.#precio; }
  get precioLista() { return this.#precioLista; }
  get stock() { return this.#stock; }
  get reservado() { return this.#reservado; }
  get stockMinimo() { return this.#stockMinimo; }
  get destacado() { return this.#destacado; }
  get requiereFormula() { return false; }
  get principioActivo() { return this.#principioActivo; }
  get registroSanitario() { return this.#registroSanitario; }
  get descripcion() { return this.#descripcion; }
  get descripcionCorta() { return this.#descripcionCorta; }
  get indicaciones() { return this.#indicaciones; }
  get dosis() { return this.#dosis; }
  get advertencias() { return this.#advertencias; }
  get etiquetas() { return [...this.#etiquetas]; }
  get imagen() { return this.#imagen; }
  get imagenAlt() { return this.#imagenAlt; }
  get activo() { return this.#activo; }

  get disponible() {
    return Math.max(0, this.#stock - this.#reservado);
  }

  get precioConDescuento() {
    return this.#precioLista > this.#precio ? this.#precio : this.#precio;
  }

  fichaPublica() {
    return {
      id: this.#id,
      sku: this.#sku,
      slug: this.#slug,
      nombre: this.#nombre,
      nombreCompleto: this.#nombreCompleto,
      marca: this.#marca,
      categoriaId: this.#categoriaId,
      categoriaNombre: this.#categoriaNombre,
      presentacion: this.#presentacion,
      precio: this.#precio,
      precioLista: this.#precioLista,
      stock: this.#stock,
      reservado: this.#reservado,
      disponible: this.disponible,
      stockMinimo: this.#stockMinimo,
      destacado: this.#destacado,
      requiereFormula: this.requiereFormula,
      principioActivo: this.#principioActivo,
      registroSanitario: this.#registroSanitario,
      descripcion: this.#descripcion,
      descripcionCorta: this.#descripcionCorta,
      indicaciones: this.#indicaciones,
      dosis: this.#dosis,
      advertencias: this.#advertencias,
      etiquetas: [...this.#etiquetas],
      imagen: this.#imagen,
      imagenAlt: this.#imagenAlt,
      activo: this.#activo
    };
  }

  reservar(cantidad) {
    this.#validarCantidad(cantidad);
    if (cantidad > this.disponible) {
      throw new StockInsuficienteError(`No hay disponibilidad suficiente de ${this.#nombre}.`);
    }
    this.#reservado += cantidad;
  }

  liberarReserva(cantidad) {
    this.#validarCantidad(cantidad);
    if (cantidad > this.#reservado) {
      throw new DatosInvalidosError(`La reserva de ${this.#nombre} no puede liberarse dos veces.`);
    }
    this.#reservado -= cantidad;
  }

  descontar(cantidad) {
    this.#validarCantidad(cantidad);
    if (cantidad > this.#stock || cantidad > this.#reservado) {
      throw new DatosInvalidosError(`No se puede descontar ${cantidad} unidades de ${this.#nombre}.`);
    }
    this.#stock -= cantidad;
    this.#reservado -= cantidad;
  }

  reponer(cantidad) {
    this.#validarCantidad(cantidad);
    this.#stock += cantidad;
  }

  ajustarStock(nuevoStock) {
    const numero = Number(nuevoStock);
    if (!Number.isInteger(numero) || numero < 0) {
      throw new DatosInvalidosError('El stock debe ser un entero no negativo.');
    }
    if (numero < this.#reservado) {
      throw new DatosInvalidosError('El stock no puede quedar por debajo de las unidades reservadas.');
    }
    this.#stock = numero;
  }

  #validarCantidad(cantidad) {
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new DatosInvalidosError('La cantidad debe ser un entero mayor que cero.');
    }
  }

  toJSON() {
    return {
      id: this.#id,
      sku: this.#sku,
      slug: this.#slug,
      name: this.#nombre,
      fullName: this.#nombreCompleto,
      brand: this.#marca,
      category: this.#categoriaId,
      categoryName: this.#categoriaNombre,
      presentation: this.#presentacion,
      price: this.#precio,
      listPrice: this.#precioLista,
      stock: this.#stock,
      reserved: this.#reservado,
      minStock: this.#stockMinimo,
      featured: this.#destacado,
      requiresPrescription: this.requiereFormula,
      activeIngredient: this.#principioActivo,
      registry: this.#registroSanitario,
      description: this.#descripcion,
      shortDescription: this.#descripcionCorta,
      indications: this.#indicaciones,
      dosage: this.#dosis,
      warnings: this.#advertencias,
      tags: [...this.#etiquetas],
      image: this.#imagen,
      imageAlt: this.#imagenAlt,
      active: this.#activo
    };
  }
}

module.exports = Producto;
