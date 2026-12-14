(function () {
  'use strict';
  var BP = (window.BP = window.BP || {});

  var DB_KEY = 'bp:db:v1';
  var SESSION_KEY = 'bp:adminSession:v1';
  var LAST_ORDER_KEY = 'bp:lastOrder:v1';
  var DRAFT_KEY = 'bp:checkoutDraft:v1';
  var SEED_VERSION = 7;

  var STATUS_LABELS = {
    pendiente_envio: 'Pendiente de envío',
    enviado: 'Enviado',
    confirmado: 'Confirmado',
    preparando: 'En preparación',
    en_ruta: 'En camino',
    entregado: 'Entregado',
    cancelado: 'Cancelado',
    expirado: 'Expirado'
  };
  var PAYMENT_LABELS = {
    contraentrega: 'Contra entrega (efectivo)',
    transferencia: 'Transferencia o Nequi',
    tarjeta: 'Tarjeta contra entrega'
  };
  var STATUS_CLASS = {
    pendiente_envio: 'warning',
    enviado: 'info',
    confirmado: 'neutral',
    preparando: 'gold',
    en_ruta: 'info',
    entregado: 'available',
    cancelado: 'out',
    expirado: 'out'
  };

  var db = null;
  var listeners = [];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function seedProducts() {
    return clone((window.BP_DATA && BP_DATA.products) || []);
  }
  function seedCategories() {
    return clone((window.BP_DATA && BP_DATA.categories) || []);
  }
  function seedSettings() {
    return clone((window.BP_DATA && BP_DATA.settings) || {});
  }

  function fmt(code) {
    return BP.formatCOP ? BP.formatCOP(code) : String(code);
  }
  function phoneDisp(phone) {
    return BP.formatPhoneDisplay ? BP.formatPhoneDisplay(phone) : String(phone);
  }

  function buildMessage(order, settings) {
    var lines = [];
    var hasRx = order.items.some(function (it) {
      return it.requiresPrescription;
    });
    lines.push('Hola, ' + settings.shortName + '. Quiero hacer este pedido:');
    lines.push('');
    lines.push('*Pedido:* ' + order.code);
    lines.push('*Cliente:* ' + order.customer.name);
    lines.push('*Teléfono:* ' + phoneDisp(order.customer.phone));
    if (order.customer.delivery === 'domicilio') {
      lines.push(
        '*Entrega:* Domicilio — ' + order.customer.address + ', ' + order.customer.neighborhood + ', ' + order.customer.city
      );
    } else {
      lines.push('*Entrega:* Recoger en la droguería — ' + settings.address + ', ' + settings.city);
    }
    lines.push('*Pago:* ' + (PAYMENT_LABELS[order.customer.payment] || order.customer.payment));
    lines.push('');
    lines.push('*Productos:*');
    order.items.forEach(function (it, i) {
      lines.push(
        i +
          1 +
          '. ' +
          it.qty +
          ' x ' +
          it.name +
          ' (' +
          it.presentation +
          ') — ' +
          fmt(it.subtotal)
      );
    });
    lines.push('');
    lines.push('*Subtotal:* ' + fmt(order.subtotal));
    lines.push('*Domicilio:* ' + (order.deliveryFee === 0 ? 'Gratis' : fmt(order.deliveryFee)));
    lines.push('*Total:* ' + fmt(order.total));
    if (order.customer.notes) {
      lines.push('');
      lines.push('*Observaciones:* ' + order.customer.notes);
    }
    if (hasRx) {
      lines.push('');
      lines.push(
        '⚠️ *Fórmula médica:* este pedido incluye productos que requieren fórmula médica. Adjuntaré la fórmula en este chat.'
      );
    }
    lines.push('');
    lines.push('Pedido generado desde el sitio web de ' + settings.storeName + '.');
    lines.push('No automedicarse. Consulta a tu médico.');
    return lines.join('\n');
  }

  function buildWhatsappUrl(order, settings) {
    var digits = String(settings.whatsapp || '').replace(/\D/g, '');
    return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(order.message || '');
  }

  function pushMovement(db, entry) {
    db.movements.unshift(entry);
  }

  function makeMovement(product, type, qty, at, opts) {
    opts = opts || {};
    return {
      id: 'M-' + at + '-' + Math.random().toString(36).slice(2, 7),
      productId: product.id,
      productName: product.name,
      type: type,
      qty: qty,
      reason: opts.reason || '',
      orderCode: opts.orderCode || null,
      user: opts.user || 'Sistema',
      at: at,
      stockBefore: product.stock,
      stockAfter: product.stock,
      reservedBefore: product.reserved,
      reservedAfter: product.reserved
    };
  }

  function reserve(db, product, qty, at, opts) {
    var m = makeMovement(product, 'reserva', qty, at, opts);
    product.reserved += qty;
    m.reservedAfter = product.reserved;
    pushMovement(db, m);
  }
  function release(db, product, qty, at, opts) {
    var m = makeMovement(product, 'liberacion', qty, at, opts);
    product.reserved = Math.max(0, product.reserved - qty);
    m.reservedAfter = product.reserved;
    pushMovement(db, m);
  }
  function sell(db, product, qty, at, opts) {
    var m = makeMovement(product, 'venta', qty, at, opts);
    product.stock = Math.max(0, product.stock - qty);
    product.reserved = Math.max(0, product.reserved - qty);
    m.stockAfter = product.stock;
    m.reservedAfter = product.reserved;
    pushMovement(db, m);
  }
  function restock(db, product, qty, at, opts) {
    var m = makeMovement(product, 'devolucion', qty, at, opts);
    product.stock += qty;
    m.stockAfter = product.stock;
    pushMovement(db, m);
  }

  function orderItems(db, list) {
    return list.map(function (entry) {
      var p = db.products.find(function (x) {
        return x.id === entry.id;
      });
      return {
        productId: entry.id,
        name: p.name,
        presentation: p.presentation,
        price: p.price,
        qty: entry.qty,
        subtotal: p.price * entry.qty,
        requiresPrescription: !!p.requiresPrescription
      };
    });
  }

  function buildSistemaData() {
    var products = seedProducts();
    var settings = seedSettings();
    var orders = [];
    var movements = [];
    var dbLike = { products: products, movements: movements };
    var seq = settings.orderStart;

    function timeline(status, at, note) {
      return [{ status: status, at: at, note: note }];
    }

    function makeOrder(def) {
      var createdAt = new Date(def.createdAt).toISOString();
      var items = orderItems(dbLike, def.items);
      var subtotal = items.reduce(function (acc, it) {
        return acc + it.subtotal;
      }, 0);
      var deliveryFee = def.customer.delivery === 'domicilio' ? settings.deliveryFee : 0;
      if (subtotal >= settings.freeShippingThreshold) deliveryFee = 0;
      var total = subtotal + deliveryFee;
      var code = settings.orderPrefix + '-2026-' + String(seq++).padStart(4, '0');
      var order = {
        code: code,
        status: def.status,
        createdAt: createdAt,
        updatedAt: createdAt,
        reservationExpiresAt: null,
        sentAt: def.sentAt ? new Date(def.sentAt).toISOString() : null,
        confirmedAt: def.confirmedAt ? new Date(def.confirmedAt).toISOString() : null,
        customer: def.customer,
        items: items,
        subtotal: subtotal,
        deliveryFee: deliveryFee,
        total: total,
        message: '',
        timeline: []
      };
      order.timeline = timeline('pendiente_envio', createdAt, 'Pedido generado y stock reservado.');
      var itemsForOrder = items;
      itemsForOrder.forEach(function (it) {
        var p = dbLike.products.find(function (x) {
          return x.id === it.productId;
        });
        reserve(dbLike, p, it.qty, createdAt, { orderCode: code, reason: 'Reserva por generación de pedido' });
      });
      var cur = 'pendiente_envio';
      var transitions = [
        { to: 'enviado', at: def.sentAt, note: 'El cliente confirmó el envío por WhatsApp.' },
        { to: 'confirmado', at: def.confirmedAt, note: 'Venta confirmada por la droguería.' },
        { to: 'preparando', at: def.preparingAt, note: 'Pedido en preparación.' },
        { to: 'en_ruta', at: def.enRutaAt, note: 'Pedido en camino al cliente.' },
        { to: 'entregado', at: def.deliveredAt, note: 'Pedido entregado al cliente.' },
        { to: 'cancelado', at: def.canceledAt, note: def.cancelNote || 'Pedido cancelado.' },
        { to: 'expirado', at: def.expiredAt, note: 'Reserva vencida: el mensaje no se confirmó a tiempo.' }
      ];
      transitions.forEach(function (tr) {
        if (!tr.at || cur !== 'pendiente_envio' && cur !== 'enviado' && cur !== 'confirmado' && cur !== 'preparando' && cur !== 'en_ruta') return;
        if (tr.to === 'enviado' && cur === 'pendiente_envio') {
          order.status = 'enviado';
          order.sentAt = new Date(tr.at).toISOString();
          order.timeline.push({ status: 'enviado', at: order.sentAt, note: tr.note });
          cur = 'enviado';
        } else if (tr.to === 'confirmado' && cur === 'enviado') {
          order.status = 'confirmado';
          order.confirmedAt = new Date(tr.at).toISOString();
          itemsForOrder.forEach(function (it) {
            var p = dbLike.products.find(function (x) {
              return x.id === it.productId;
            });
            sell(dbLike, p, it.qty, order.confirmedAt, { orderCode: code, reason: 'Confirmación de venta' });
          });
          order.timeline.push({ status: 'confirmado', at: order.confirmedAt, note: tr.note });
          cur = 'confirmado';
        } else if (tr.to === 'preparando' && cur === 'confirmado') {
          order.status = 'preparando';
          order.timeline.push({ status: 'preparando', at: new Date(tr.at).toISOString(), note: tr.note });
          cur = 'preparando';
        } else if (tr.to === 'en_ruta' && cur === 'preparando') {
          order.status = 'en_ruta';
          order.timeline.push({ status: 'en_ruta', at: new Date(tr.at).toISOString(), note: tr.note });
          cur = 'en_ruta';
        } else if (tr.to === 'entregado' && cur === 'en_ruta') {
          order.status = 'entregado';
          order.timeline.push({ status: 'entregado', at: new Date(tr.at).toISOString(), note: tr.note });
          cur = 'entregado';
        } else if (tr.to === 'cancelado' && (cur === 'pendiente_envio' || cur === 'enviado' || cur === 'confirmado' || cur === 'preparando' || cur === 'en_ruta')) {
          var at = new Date(tr.at).toISOString();
          itemsForOrder.forEach(function (it) {
            var p = dbLike.products.find(function (x) {
              return x.id === it.productId;
            });
            if (cur === 'pendiente_envio' || cur === 'enviado') {
              release(dbLike, p, it.qty, at, { orderCode: code, reason: tr.note });
            } else {
              restock(dbLike, p, it.qty, at, { orderCode: code, reason: tr.note });
            }
          });
          order.status = 'cancelado';
          order.timeline.push({ status: 'cancelado', at: at, note: tr.note });
          cur = 'cancelado';
        } else if (tr.to === 'expirado' && cur === 'pendiente_envio') {
          var at2 = new Date(tr.at).toISOString();
          itemsForOrder.forEach(function (it) {
            var p = dbLike.products.find(function (x) {
              return x.id === it.productId;
            });
            release(dbLike, p, it.qty, at2, { orderCode: code, reason: 'Reserva vencida' });
          });
          order.status = 'expirado';
          order.timeline.push({ status: 'expirado', at: at2, note: tr.note });
          cur = 'expirado';
        }
      });
      if (order.status === 'pendiente_envio' || order.status === 'enviado') {
        order.reservationExpiresAt = def.reservationExpiresAt || null;
      }
      order.message = buildMessage(order, settings);
      order.whatsappUrl = buildWhatsappUrl(order, settings);
      order.updatedAt = order.timeline[order.timeline.length - 1].at;
      orders.push(order);
      return order;
    }

    function cust(name, phone, delivery, address, neighborhood, payment, notes) {
      return {
        name: name,
        phone: phone,
        email: null,
        delivery: delivery,
        address: address || '',
        neighborhood: neighborhood || '',
        city: 'Tunja',
        payment: payment || 'contraentrega',
        notes: notes || '',
        prescription: true
      };
    }

    var t = new Date();
    function at(h, m) {
      var d = new Date(t);
      d.setHours(h, m, 0, 0);
      return d.toISOString();
    }
    function daysAgoAt(days, h, m) {
      var d = new Date(t);
      d.setDate(d.getDate() - days);
      d.setHours(h, m, 0, 0);
      return d.toISOString();
    }

    makeOrder({
      status: 'enviado',
      createdAt: at(8, 12),
      sentAt: at(8, 16),
      reservationExpiresAt: at(8, 42),
      customer: cust('María Fernanda Rodríguez', '310 284 5566', 'domicilio', 'Calle 23 # 12-45', 'Centro', 'contraentrega', 'Entregar después de las 5:00 p. m.'),
      items: [
        { id: 'P01', qty: 2 },
        { id: 'P05', qty: 1 },
        { id: 'P21', qty: 1 }
      ]
    });
    makeOrder({
      status: 'confirmado',
      createdAt: at(9, 2),
      sentAt: at(9, 6),
      confirmedAt: at(9, 24),
      customer: cust('Carlos Andrés Gómez', '311 405 7788', 'recoger', '', '', 'transferencia', ''),
      items: [
        { id: 'P09', qty: 1 },
        { id: 'P13', qty: 1 }
      ]
    });
    makeOrder({
      status: 'preparando',
      createdAt: daysAgoAt(1, 15, 40),
      sentAt: daysAgoAt(1, 15, 44),
      confirmedAt: daysAgoAt(1, 15, 55),
      preparingAt: daysAgoAt(1, 16, 8),
      customer: cust('Laura Sofía Martínez', '320 511 2233', 'domicilio', 'Cra 12 # 8-30', 'Santa Inés', 'tarjeta', ''),
      items: [{ id: 'P17', qty: 1 }]
    });
    makeOrder({
      status: 'entregado',
      createdAt: daysAgoAt(2, 10, 15),
      sentAt: daysAgoAt(2, 10, 18),
      confirmedAt: daysAgoAt(2, 10, 31),
      preparingAt: daysAgoAt(2, 10, 40),
      enRutaAt: daysAgoAt(2, 11, 5),
      deliveredAt: daysAgoAt(1, 10, 12),
      customer: cust('Jorge Iván Pérez', '313 667 9900', 'domicilio', 'Av. Norte # 22-15', 'Los Muiscas', 'contraentrega', ''),
      items: [
        { id: 'P14', qty: 1 },
        { id: 'P15', qty: 1 }
      ]
    });
    makeOrder({
      status: 'enviado',
      createdAt: at(10, 36),
      sentAt: at(10, 41),
      reservationExpiresAt: at(11, 6),
      customer: cust('Ana María Torres', '315 229 4477', 'domicilio', 'Calle 31 # 5-62', 'La María', 'contraentrega', 'Llamar antes de entregar.'),
      items: [
        { id: 'P07', qty: 1 },
        { id: 'P06', qty: 1 }
      ]
    });
    makeOrder({
      status: 'pendiente_envio',
      createdAt: at(11, 5),
      reservationExpiresAt: new Date(Date.now() + 16 * 60000).toISOString(),
      customer: cust('Pedro Pablo Ramírez', '312 388 1155', 'recoger', '', '', 'contraentrega', ''),
      items: [{ id: 'P24', qty: 1 }]
    });
    makeOrder({
      status: 'cancelado',
      createdAt: daysAgoAt(3, 12, 20),
      sentAt: daysAgoAt(3, 12, 24),
      canceledAt: daysAgoAt(3, 13, 10),
      cancelNote: 'El cliente cambió de opinión sobre el producto.',
      customer: cust('Diana Carolina López', '300 774 3322', 'domicilio', 'Cra 9 # 18-77', 'Centro', 'contraentrega', ''),
      items: [{ id: 'P12', qty: 1 }]
    });
    makeOrder({
      status: 'expirado',
      createdAt: daysAgoAt(1, 9, 0),
      expiredAt: daysAgoAt(1, 9, 30),
      customer: cust('Felipe Andrés Rojas', '301 552 8899', 'recoger', '', '', 'contraentrega', ''),
      items: [{ id: 'P16', qty: 1 }]
    });
    makeOrder({
      status: 'pendiente_envio',
      createdAt: at(11, 40),
      reservationExpiresAt: new Date(Date.now() + 24 * 60000).toISOString(),
      customer: cust('Mariana Alejandra Rincón', '322 913 6655', 'domicilio', 'Calle 15 # 8-20', 'El Carmen', 'transferencia', ''),
      items: [{ id: 'P10', qty: 3 }]
    });
    makeOrder({
      status: 'pendiente_envio',
      createdAt: at(12, 0),
      reservationExpiresAt: new Date(Date.now() + 28 * 60000).toISOString(),
      customer: cust('María Fernanda Rodríguez', '310 284 5566', 'domicilio', 'Calle 23 # 12-45', 'Centro', 'contraentrega', 'Entregar después de las 5:00 p. m.'),
      items: [
        { id: 'P01', qty: 3 },
        { id: 'P05', qty: 1 },
        { id: 'P21', qty: 1 }
      ]
    });

    return {
      products: products,
      orders: orders,
      movements: movements,
      orderSeq: seq,
      settings: settings
    };
  }

  function seed() {
    var sistema = buildSistemaData();
    return {
      version: SEED_VERSION,
      products: sistema.products,
      categories: seedCategories(),
      orders: sistema.orders,
      movements: sistema.movements,
      settings: sistema.settings,
      cart: [],
      orderSeq: sistema.orderSeq,
      seededAt: nowIso(),
      updatedAt: nowIso()
    };
  }

  function read() {
    try {
      var raw = window.localStorage.getItem(DB_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== SEED_VERSION || !Array.isArray(parsed.products)) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }
  function write(data) {
    data.updatedAt = nowIso();
    try {
      window.localStorage.setItem(DB_KEY, JSON.stringify(data));
    } catch (e) {
      if (BP.toast) BP.toast('No fue posible guardar los cambios: almacenamiento lleno.', 'error');
    }
  }

  function init() {
    db = read();
    if (!db) {
      db = seed();
      write(db);
    }
    expireReservations(true);
  }

  function save() {
    write(db);
    notify();
    document.dispatchEvent(new CustomEvent('bp:db-changed'));
  }
  function notify() {
    listeners.forEach(function (fn) {
      try {
        fn(clone(db));
      } catch (e) {
      }
    });
  }
  function subscribe(fn) {
    listeners.push(fn);
    return function () {
      listeners = listeners.filter(function (f) {
        return f !== fn;
      });
    };
  }
  function onStorage(e) {
    if (e.key === DB_KEY) {
      db = read() || db;
      notify();
      document.dispatchEvent(new CustomEvent('bp:db-changed'));
    }
  }
  function reload() {
    db = read() || db;
    notify();
  }

  function getDB() {
    if (!db) init();
    return db;
  }
  function getProducts() {
    return getDB().products;
  }
  function getCategories() {
    return getDB().categories;
  }
  function getSettings() {
    return getDB().settings;
  }
  function getOrders() {
    return getDB().orders;
  }
  function getMovements() {
    return getDB().movements;
  }
  function getProductById(id) {
    return getDB().products.find(function (p) {
      return p.id === id;
    });
  }
  function getProductBySlug(slug) {
    return getDB().products.find(function (p) {
      return p.slug === slug;
    });
  }
  function getCategory(id) {
    return getDB().categories.find(function (c) {
      return c.id === id;
    });
  }
  function getOrderByCode(code) {
    return getDB().orders.find(function (o) {
      return o.code.toLowerCase() === String(code || '').toLowerCase();
    });
  }
  function getAvailable(product) {
    if (!product) return 0;
    return Math.max(0, (product.stock || 0) - (product.reserved || 0));
  }
  function getOrderSeq() {
    return getDB().orderSeq;
  }
  function statusLabel(status) {
    return STATUS_LABELS[status] || status;
  }
  function statusClass(status) {
    return STATUS_CLASS[status] || 'neutral';
  }

  function getCart() {
    return getDB().cart || [];
  }
  function setCart(items) {
    getDB().cart = (items || []).map(function (i) {
      return { productId: i.productId, qty: Math.max(1, Number(i.qty) || 1) };
    });
    save();
  }
  function clearCart() {
    getDB().cart = [];
    save();
  }
  function addToCart(productId, qty) {
    var p = getProductById(productId);
    qty = Math.max(1, Number(qty) || 1);
    if (!p || !p.active) return { ok: false, message: 'El producto no está disponible.' };
    var available = getAvailable(p);
    if (available <= 0) return { ok: false, message: 'Este producto está agotado.' };
    var cart = getCart();
    var entry = cart.find(function (i) {
      return i.productId === productId;
    });
    var current = entry ? entry.qty : 0;
    var next = Math.min(current + qty, available);
    if (next === current) {
      return { ok: false, message: 'Solo quedan ' + available + ' unidades de ' + p.name + '.' };
    }
    if (entry) {
      entry.qty = next;
    } else {
      cart.push({ productId: productId, qty: next });
    }
    save();
    return {
      ok: true,
      qty: next,
      message: p.name + ' agregado al carrito' + (next < current + qty ? ' (máximo disponible: ' + available + ')' : '') + '.'
    };
  }
  function setCartQty(productId, qty) {
    var p = getProductById(productId);
    if (!p) return { ok: false };
    var available = getAvailable(p);
    qty = BP.clamp(Number(qty) || 0, 0, available);
    var cart = getCart();
    var entry = cart.find(function (i) {
      return i.productId === productId;
    });
    if (!entry) return { ok: false };
    if (qty <= 0) {
      getDB().cart = cart.filter(function (i) {
        return i.productId !== productId;
      });
    } else {
      entry.qty = qty;
    }
    save();
    return { ok: true, qty: qty };
  }
  function removeFromCart(productId) {
    getDB().cart = getCart().filter(function (i) {
      return i.productId !== productId;
    });
    save();
  }
  function getCartCount() {
    return getCart().reduce(function (acc, i) {
      return acc + (Number(i.qty) || 0);
    }, 0);
  }
  function getCartDetailed() {
    var settings = getSettings();
    var issues = [];
    var removed = [];
    var items = [];
    var changed = false;
    getCart().forEach(function (entry) {
      var p = getProductById(entry.productId);
      if (!p || !p.active) {
        removed.push(entry.productId);
        changed = true;
        return;
      }
      var available = getAvailable(p);
      if (available <= 0) {
        removed.push(entry.productId);
        changed = true;
        return;
      }
      var qty = Math.min(entry.qty, available);
      if (qty !== entry.qty) {
        changed = true;
        issues.push('La disponibilidad de ' + p.name + ' cambió y la cantidad se ajustó a ' + available + '.');
      }
      items.push({
        productId: p.id,
        product: p,
        qty: qty,
        available: available,
        subtotal: qty * p.price,
        requiresPrescription: !!p.requiresPrescription
      });
    });
    if (changed) {
      getDB().cart = getCart().filter(function (i) {
        return removed.indexOf(i.productId) === -1;
      });
      items.forEach(function (it) {
        var entry = getDB().cart.find(function (i) {
          return i.productId === it.productId;
        });
        if (entry) entry.qty = it.qty;
      });
      write(db);
    }
    var subtotal = items.reduce(function (acc, it) {
      return acc + it.subtotal;
    }, 0);
    var threshold = Number(settings.freeShippingThreshold) || 0;
    var deliveryFee = subtotal >= threshold || subtotal === 0 ? 0 : Number(settings.deliveryFee) || 0;
    return {
      items: items,
      count: items.reduce(function (acc, it) {
        return acc + it.qty;
      }, 0),
      subtotal: subtotal,
      deliveryFee: deliveryFee,
      total: subtotal + deliveryFee,
      threshold: threshold,
      freeShippingRemaining: Math.max(0, threshold - subtotal),
      issues: issues
    };
  }

  function getCheckoutDraft() {
    try {
      var raw = window.localStorage.getItem(DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }
  function setCheckoutDraft(draft) {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft || null));
    } catch (e) {
    }
  }
  function clearCheckoutDraft() {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch (e) {
    }
  }

  function formatOrderCode(seq) {
    var settings = getSettings();
    return settings.orderPrefix + '-' + new Date().getFullYear() + '-' + String(seq).padStart(4, '0');
  }

  function buildOrderFromCart(customer) {
    var settings = getSettings();
    var cart = getCartDetailed();
    var items = cart.items.map(function (it) {
      return {
        productId: it.product.id,
        name: it.product.name,
        presentation: it.product.presentation,
        price: it.product.price,
        qty: it.qty,
        subtotal: it.subtotal,
        requiresPrescription: !!it.product.requiresPrescription
      };
    });
    return {
      code: formatOrderCode(getDB().orderSeq),
      status: 'pendiente_envio',
      createdAt: nowIso(),
      updatedAt: nowIso(),
      reservationExpiresAt: null,
      sentAt: null,
      confirmedAt: null,
      customer: customer,
      items: items,
      subtotal: cart.subtotal,
      deliveryFee: cart.deliveryFee,
      total: cart.total,
      message: '',
      timeline: [],
      settings: settings
    };
  }

  function previewOrder(customer) {
    var order = buildOrderFromCart(customer);
    order.message = buildMessage(order, order.settings);
    order.whatsappUrl = buildWhatsappUrl(order, order.settings);
    return order;
  }

  function createOrder(customer) {
    var cart = getCartDetailed();
    if (!cart.items.length) return { ok: false, message: 'Tu carrito está vacío. Agrega productos para continuar.' };
    var shortItems = cart.items.filter(function (it) {
      return it.qty > it.available;
    });
    if (shortItems.length) {
      return {
        ok: false,
        message: 'La disponibilidad cambió. Revisa las cantidades e inténtalo de nuevo.'
      };
    }
    var settings = getSettings();
    var order = buildOrderFromCart(customer);
    var now = nowIso();
    order.reservationExpiresAt = new Date(Date.now() + (Number(settings.reservationMinutes) || 30) * 60000).toISOString();
    order.timeline = [{ status: 'pendiente_envio', at: now, note: 'Pedido generado y stock reservado.' }];
    order.items.forEach(function (it) {
      var p = getProductById(it.productId);
      reserve(db, p, it.qty, now, { orderCode: order.code, reason: 'Reserva por generación de pedido' });
    });
    order.message = buildMessage(order, settings);
    order.whatsappUrl = buildWhatsappUrl(order, settings);
    getDB().orders.unshift(order);
    getDB().orderSeq += 1;
    clearCart();
    setLastOrder(order.code);
    save();
    return { ok: true, order: order };
  }

  function markOrderSent(code) {
    var order = getOrderByCode(code);
    if (!order) return { ok: false, message: 'No encontramos el pedido solicitado.' };
    if (order.status !== 'pendiente_envio') {
      return { ok: false, message: 'Este pedido ya no está pendiente de envío.' };
    }
    var at = nowIso();
    order.status = 'enviado';
    order.sentAt = at;
    order.updatedAt = at;
    order.timeline.push({ status: 'enviado', at: at, note: 'El cliente confirmó el envío por WhatsApp.' });
    save();
    return { ok: true, order: order };
  }

  function confirmOrder(code) {
    var order = getOrderByCode(code);
    if (!order) return { ok: false, message: 'No encontramos el pedido solicitado.' };
    if (order.status !== 'enviado') {
      return { ok: false, message: 'Para confirmar la venta el pedido debe estar en estado Enviado.' };
    }
    var lacking = [];
    order.items.forEach(function (it) {
      var p = getProductById(it.productId);
      if (!p || p.stock < it.qty) {
        lacking.push({ name: it.name, need: it.qty, have: p ? p.stock : 0 });
      }
    });
    if (lacking.length) {
      return {
        ok: false,
        lacking: lacking,
        message: 'Stock insuficiente para confirmar: ' + lacking.map(function (l) {
          return l.name + ' (necesita ' + l.need + ', hay ' + l.have + ')';
        }).join('; ') + '.'
      };
    }
    var at = nowIso();
    order.items.forEach(function (it) {
      var p = getProductById(it.productId);
      sell(db, p, it.qty, at, { orderCode: order.code, reason: 'Confirmación de venta', user: getAdminSession() ? getAdminSession().name : 'Administrador' });
    });
    order.status = 'confirmado';
    order.confirmedAt = at;
    order.updatedAt = at;
    order.timeline.push({ status: 'confirmado', at: at, note: 'Venta confirmada por la droguería.' });
    save();
    return { ok: true, order: order };
  }

  function advanceOrder(code, nextStatus, note) {
    var order = getOrderByCode(code);
    if (!order) return { ok: false, message: 'No encontramos el pedido solicitado.' };
    var allowed = {
      enviado: ['confirmado', 'cancelado'],
      confirmado: ['preparando', 'cancelado'],
      preparando: ['en_ruta', 'cancelado'],
      en_ruta: ['entregado', 'cancelado']
    };
    var list = allowed[order.status] || [];
    if (list.indexOf(nextStatus) === -1) {
      return { ok: false, message: 'No es posible pasar de ' + statusLabel(order.status) + ' a ' + statusLabel(nextStatus) + '.' };
    }
    var at = nowIso();
    var labels = {
      preparando: 'Pedido en preparación.',
      en_ruta: 'Pedido en camino al cliente.',
      entregado: 'Pedido entregado al cliente.'
    };
    order.status = nextStatus;
    order.updatedAt = at;
    order.timeline.push({ status: nextStatus, at: at, note: note || labels[nextStatus] || 'Estado actualizado.' });
    save();
    return { ok: true, order: order };
  }

  function cancelOrder(code, reason) {
    var order = getOrderByCode(code);
    if (!order) return { ok: false, message: 'No encontramos el pedido solicitado.' };
    if (['cancelado', 'expirado', 'entregado'].indexOf(order.status) !== -1) {
      return { ok: false, message: 'Este pedido no se puede cancelar.' };
    }
    var at = nowIso();
    order.items.forEach(function (it) {
      var p = getProductById(it.productId);
      if (!p) return;
      if (order.status === 'pendiente_envio' || order.status === 'enviado') {
        release(db, p, it.qty, at, { orderCode: order.code, reason: reason || 'Pedido cancelado', user: getAdminSession() ? getAdminSession().name : 'Administrador' });
      } else {
        restock(db, p, it.qty, at, { orderCode: order.code, reason: reason || 'Pedido cancelado y stock devuelto', user: getAdminSession() ? getAdminSession().name : 'Administrador' });
      }
    });
    order.status = 'cancelado';
    order.updatedAt = at;
    order.timeline.push({ status: 'cancelado', at: at, note: reason || 'Pedido cancelado.' });
    save();
    return { ok: true, order: order };
  }

  function expireReservations(silent) {
    var changed = false;
    var now = Date.now();
    getDB().orders.forEach(function (order) {
      if (order.status !== 'pendiente_envio') return;
      var expires = order.reservationExpiresAt ? new Date(order.reservationExpiresAt).getTime() : 0;
      if (!expires || expires > now) return;
      var at = nowIso();
      order.items.forEach(function (it) {
        var p = getProductById(it.productId);
        if (p) release(db, p, it.qty, at, { orderCode: order.code, reason: 'Reserva vencida' });
      });
      order.status = 'expirado';
      order.updatedAt = at;
      order.timeline.push({ status: 'expirado', at: at, note: 'Reserva vencida: el mensaje no se confirmó a tiempo.' });
      changed = true;
    });
    if (changed && !silent) save();
    if (changed && silent) write(db);
    return changed;
  }

  function getLastOrder() {
    try {
      return window.localStorage.getItem(LAST_ORDER_KEY);
    } catch (e) {
      return null;
    }
  }
  function setLastOrder(code) {
    try {
      window.localStorage.setItem(LAST_ORDER_KEY, code);
    } catch (e) {
    }
  }

  function adjustStock(productId, opts) {
    var p = getProductById(productId);
    if (!p) return { ok: false, message: 'Producto no encontrado.' };
    var type = opts.type;
    var qty = Math.max(0, Math.round(Number(opts.qty) || 0));
    var stockBefore = p.stock;
    var newStock;
    if (type === 'entrada') newStock = p.stock + qty;
    else if (type === 'salida') newStock = p.stock - qty;
    else newStock = qty; // ajuste: nuevo valor absoluto
    if (newStock < 0) return { ok: false, message: 'El stock no puede ser negativo.' };
    if (newStock < (p.reserved || 0)) {
      return {
        ok: false,
        message: 'No es posible dejar el stock por debajo de las ' + p.reserved + ' unidades reservadas. Libera o cancela las reservas primero.'
      };
    }
    var at = nowIso();
    var m = makeMovement(p, 'ajuste', newStock - stockBefore, at, {
      reason: (opts.reason || 'Ajuste de inventario') + ' (' + (type === 'entrada' ? 'entrada' : type === 'salida' ? 'salida' : 'conteo') + ')',
      user: getAdminSession() ? getAdminSession().name : 'Administrador'
    });
    p.stock = newStock;
    p.updatedAt = at;
    m.stockAfter = p.stock;
    pushMovement(db, m);
    save();
    return { ok: true, message: 'Stock de ' + p.name + ' actualizado a ' + newStock + ' unidades.' };
  }

  function registerStockSale(productId, qty, reason) {
    var p = getProductById(productId);
    if (!p) return { ok: false, message: 'Producto no encontrado.' };
    qty = Math.max(0, Math.round(Number(qty) || 0));
    if (qty <= 0) return { ok: false, message: 'Indica una cantidad mayor que cero.' };
    if (p.stock - qty < 0) return { ok: false, message: 'No hay stock suficiente para esta venta.' };
    if (p.stock - qty < (p.reserved || 0)) {
      return { ok: false, message: 'Parte de ese stock está reservada para pedidos pendientes.' };
    }
    var at = nowIso();
    var m = makeMovement(p, 'venta_mostrador', qty, at, {
      reason: reason || 'Venta en mostrador',
      user: getAdminSession() ? getAdminSession().name : 'Administrador'
    });
    p.stock -= qty;
    p.updatedAt = at;
    m.stockAfter = p.stock;
    pushMovement(db, m);
    save();
    return { ok: true, message: 'Venta registrada: ' + qty + ' unidades de ' + p.name + '.' };
  }

  function productExistsSku(sku, exceptId) {
    return getDB().products.some(function (p) {
      return p.sku === String(sku || '').trim() && p.id !== exceptId;
    });
  }
  function nextProductId() {
    var max = 0;
    getDB().products.forEach(function (p) {
      var n = parseInt(String(p.id).replace(/\D/g, ''), 10);
      if (n > max) max = n;
    });
    return 'P' + String(max + 1).padStart(2, '0');
  }
  function uniqueSlug(name, exceptId) {
    var base = BP.slugify(name) || 'producto';
    var slug = base;
    var i = 2;
    while (getDB().products.some(function (p) {
      return p.slug === slug && p.id !== exceptId;
    })) {
      slug = base + '-' + i++;
    }
    return slug;
  }
  function createProduct(data) {
    if (!data.name || !data.category) return { ok: false, message: 'Completa el nombre y la categoría.' };
    if (data.sku && productExistsSku(data.sku)) return { ok: false, message: 'El SKU ya existe. Usa uno único.' };
    var cat = getCategory(data.category);
    var now = nowIso();
    var p = {
      id: nextProductId(),
      sku: String(data.sku || '').trim() || 'SKU-' + Date.now().toString().slice(-6),
      slug: uniqueSlug(data.name),
      name: String(data.name).trim(),
      fullName: String(data.fullName || data.name).trim(),
      brand: String(data.brand || '').trim() || 'Bienestar Plus',
      category: data.category,
      categoryName: cat ? cat.name : data.category,
      presentation: String(data.presentation || 'Presentación estándar').trim(),
      price: Math.max(0, Math.round(Number(data.price) || 0)),
      listPrice: Math.max(0, Math.round(Number(data.listPrice) || 0)),
      stock: Math.max(0, Math.round(Number(data.stock) || 0)),
      reserved: 0,
      minStock: Math.max(0, Math.round(Number(data.minStock) || 0)),
      featured: !!data.featured,
      requiresPrescription: !!data.requiresPrescription,
      activeIngredient: String(data.activeIngredient || '').trim(),
      registry: String(data.registry || '').trim(),
      description: String(data.description || '').trim(),
      shortDescription: String(data.shortDescription || '').trim(),
      indications: String(data.indications || '').trim(),
      dosage: String(data.dosage || '').trim(),
      warnings: String(data.warnings || '').trim(),
      tags: (data.tags || []).map(function (t) {
        return String(t).trim();
      }).filter(Boolean),
      image: String(data.image || '').trim(),
      imageAlt: (String(data.imageAlt || '').trim()) || (String(data.name).trim() + ' — ' + String(data.presentation).trim()),
      color: cat ? cat.color : '#2F7D6B',
      tint: cat ? cat.tint : '#E3F1EC',
      active: data.active !== false,
      createdAt: now,
      updatedAt: now
    };
    if (!p.listPrice || p.listPrice < p.price) p.listPrice = p.price;
    getDB().products.unshift(p);
    save();
    return { ok: true, product: p };
  }
  function updateProduct(id, data) {
    var p = getProductById(id);
    if (!p) return { ok: false, message: 'Producto no encontrado.' };
    if (data.sku && productExistsSku(data.sku, id)) return { ok: false, message: 'El SKU ya existe. Usa uno único.' };
    var cat = data.category ? getCategory(data.category) : getCategory(p.category);
    ['sku', 'name', 'fullName', 'brand', 'category', 'presentation', 'activeIngredient', 'registry', 'description', 'shortDescription', 'indications', 'dosage', 'warnings', 'image', 'imageAlt'].forEach(function (k) {
      if (data[k] !== undefined) p[k] = String(data[k] == null ? '' : data[k]).trim();
    });
    if (data.name) {
      p.category = cat ? cat.id : p.category;
      p.categoryName = cat ? cat.name : p.categoryName;
      p.color = cat ? cat.color : p.color;
      p.tint = cat ? cat.tint : p.tint;
    }
    if (data.price !== undefined) p.price = Math.max(0, Math.round(Number(data.price) || 0));
    if (data.listPrice !== undefined) {
      p.listPrice = Math.max(0, Math.round(Number(data.listPrice) || 0));
      if (p.listPrice < p.price) p.listPrice = p.price;
    }
    if (data.stock !== undefined) {
      var newStock = Math.max(0, Math.round(Number(data.stock) || 0));
      if (newStock < (p.reserved || 0)) {
        return { ok: false, message: 'El stock no puede quedar por debajo de las ' + p.reserved + ' unidades reservadas.' };
      }
      if (newStock !== p.stock) {
        var at = nowIso();
        var m = makeMovement(p, 'ajuste', newStock - p.stock, at, {
          reason: 'Ajuste desde el formulario de producto',
          user: getAdminSession() ? getAdminSession().name : 'Administrador'
        });
        p.stock = newStock;
        m.stockAfter = p.stock;
        pushMovement(db, m);
      }
    }
    if (data.minStock !== undefined) p.minStock = Math.max(0, Math.round(Number(data.minStock) || 0));
    if (data.featured !== undefined) p.featured = !!data.featured;
    if (data.requiresPrescription !== undefined) p.requiresPrescription = !!data.requiresPrescription;
    if (data.active !== undefined) p.active = !!data.active;
    if (data.tags !== undefined) {
      p.tags = (data.tags || []).map(function (t) {
        return String(t).trim();
      }).filter(Boolean);
    }
    p.updatedAt = nowIso();
    save();
    return { ok: true, product: p };
  }
  function toggleProduct(id) {
    var p = getProductById(id);
    if (!p) return { ok: false };
    p.active = !p.active;
    p.updatedAt = nowIso();
    save();
    return { ok: true, product: p };
  }

  function updateSettings(patch) {
    var allowed = ['storeName', 'shortName', 'tagline', 'whatsapp', 'whatsappDisplay', 'phone', 'phoneDisplay', 'email', 'address', 'city', 'hours', 'deliveryFee', 'freeShippingThreshold', 'reservationMinutes', 'announcement'];
    allowed.forEach(function (k) {
      if (patch[k] !== undefined) getDB().settings[k] = patch[k];
    });
    if (patch.admin && patch.admin.name) {
      getDB().settings.admin.name = String(patch.admin.name).trim();
      getDB().settings.admin.email = String(patch.admin.email || getDB().settings.admin.email).trim();
    }
    save();
    return { ok: true, settings: getDB().settings };
  }

  function resetSistema() {
    db = seed();
    write(db);
    notify();
    document.dispatchEvent(new CustomEvent('bp:db-changed'));
  }
  function exportData() {
    return clone({
      app: 'bienestar-plus-sistema',
      version: SEED_VERSION,
      exportedAt: nowIso(),
      products: getDB().products,
      categories: getDB().categories,
      orders: getDB().orders,
      movements: getDB().movements,
      settings: getDB().settings
    });
  }
  function importData(payload) {
    if (!payload || payload.app !== 'bienestar-plus-sistema') {
      return { ok: false, message: 'El archivo no corresponde a una exportación de Bienestar Plus.' };
    }
    if (!Array.isArray(payload.products) || !Array.isArray(payload.orders) || !payload.settings) {
      return { ok: false, message: 'El archivo no tiene la estructura esperada.' };
    }
    getDB().products = payload.products;
    getDB().categories = payload.categories || getDB().categories;
    getDB().orders = payload.orders;
    getDB().movements = payload.movements || [];
    getDB().settings = payload.settings;
    save();
    return { ok: true };
  }

  function getAdminSession() {
    try {
      var raw = window.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var session = JSON.parse(raw);
      if (!session || !session.expiresAt || new Date(session.expiresAt).getTime() < Date.now()) {
        window.localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return session;
    } catch (e) {
      return null;
    }
  }
  function setAdminSession(user) {
    try {
      window.localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          name: user.name,
          email: user.email,
          role: user.role || 'Administrador',
          at: nowIso(),
          expiresAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString()
        })
      );
    } catch (e) {
    }
  }
  function clearAdminSession() {
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch (e) {
    }
  }
  function isAdmin() {
    return !!getAdminSession();
  }

  function startOfToday() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  function getDashboardStats(period) {
    var orders = getOrders();
    var products = getProducts();
    var now = Date.now();
    var from = startOfToday();
    if (period === '7d') from = now - 7 * 86400000;
    if (period === '30d') from = now - 30 * 86400000;
    var doneStatuses = ['confirmado', 'preparando', 'en_ruta', 'entregado'];
    var ordersToday = orders.filter(function (o) {
      return new Date(o.createdAt).getTime() >= startOfToday();
    });
    var salesToday = orders.filter(function (o) {
      return doneStatuses.indexOf(o.status) !== -1 && o.confirmedAt && new Date(o.confirmedAt).getTime() >= startOfToday();
    });
    var pending = orders.filter(function (o) {
      return o.status === 'pendiente_envio' || o.status === 'enviado';
    });
    var lowStock = products.filter(function (p) {
      return p.active && getAvailable(p) > 0 && getAvailable(p) <= p.minStock;
    });
    var outOfStock = products.filter(function (p) {
      return p.active && getAvailable(p) <= 0;
    });
    var reservedTotal = products.reduce(function (acc, p) {
      return acc + (p.reserved || 0);
    }, 0);
    var ordersInPeriod = orders.filter(function (o) {
      return new Date(o.createdAt).getTime() >= from;
    });
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      var next = new Date(d);
      next.setDate(next.getDate() + 1);
      var count = orders.filter(function (o) {
        var t = new Date(o.createdAt).getTime();
        return t >= d.getTime() && t < next.getTime();
      }).length;
      days.push({
        label: new Intl.DateTimeFormat('es-CO', { weekday: 'short' }).format(d),
        full: new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short' }).format(d),
        count: count,
        isToday: i === 6
      });
    }
    return {
      period: period,
      ordersInPeriod: ordersInPeriod.length,
      ordersToday: ordersToday.length,
      salesToday: salesToday.reduce(function (acc, o) {
        return acc + (o.total || 0);
      }, 0),
      salesTodayCount: salesToday.length,
      pending: pending.length,
      pendingOrders: pending,
      lowStock: lowStock.length,
      lowStockProducts: lowStock.slice().sort(function (a, b) {
        return getAvailable(a) - getAvailable(b);
      }),
      outOfStock: outOfStock.length,
      outOfStockProducts: outOfStock,
      reservedTotal: reservedTotal,
      days: days,
      recentOrders: orders.slice().sort(function (a, b) {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }).slice(0, 6)
    };
  }

  BP.Store = {
    init: init,
    save: save,
    subscribe: subscribe,
    onStorage: onStorage,
    reload: reload,
    resetSistema: resetSistema,
    exportData: exportData,
    importData: importData,
    getDB: getDB,
    getProducts: getProducts,
    getCategories: getCategories,
    getSettings: getSettings,
    getOrders: getOrders,
    getMovements: getMovements,
    getProductById: getProductById,
    getProductBySlug: getProductBySlug,
    getCategory: getCategory,
    getOrderByCode: getOrderByCode,
    getAvailable: getAvailable,
    getOrderSeq: getOrderSeq,
    statusLabel: statusLabel,
    statusClass: statusClass,
    getCart: getCart,
    setCart: setCart,
    clearCart: clearCart,
    addToCart: addToCart,
    setCartQty: setCartQty,
    removeFromCart: removeFromCart,
    getCartCount: getCartCount,
    getCartDetailed: getCartDetailed,
    getCheckoutDraft: getCheckoutDraft,
    setCheckoutDraft: setCheckoutDraft,
    clearCheckoutDraft: clearCheckoutDraft,
    previewOrder: previewOrder,
    createOrder: createOrder,
    markOrderSent: markOrderSent,
    confirmOrder: confirmOrder,
    advanceOrder: advanceOrder,
    cancelOrder: cancelOrder,
    expireReservations: expireReservations,
    getLastOrder: getLastOrder,
    setLastOrder: setLastOrder,
    adjustStock: adjustStock,
    registerStockSale: registerStockSale,
    createProduct: createProduct,
    updateProduct: updateProduct,
    toggleProduct: toggleProduct,
    updateSettings: updateSettings,
    getAdminSession: getAdminSession,
    setAdminSession: setAdminSession,
    clearAdminSession: clearAdminSession,
    isAdmin: isAdmin,
    getDashboardStats: getDashboardStats,
    buildMessage: function (order) {
      return buildMessage(order, getSettings());
    },
    STATUS_LABELS: STATUS_LABELS,
    PAYMENT_LABELS: PAYMENT_LABELS
  };
})();
