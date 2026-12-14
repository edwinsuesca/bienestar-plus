(function () {
  'use strict';
  var BP = (window.BP = window.BP || {});

  BP.availabilityBadge = function (product) {
    var available = BP.Store.getAvailable(product);
    if (available <= 0) {
      return '<span class="badge badge--out">' + BP.icon('x-circle') + ' Agotado</span>';
    }
    if (available <= product.minStock) {
      return '<span class="badge badge--low">' + BP.icon('alert-triangle') + ' Últimas ' + available + ' uds.</span>';
    }
    return '<span class="badge badge--available">' + BP.icon('check-circle') + ' Disponible</span>';
  };

  BP.stockLine = function (product) {
    var available = BP.Store.getAvailable(product);
    var cls = 'product-info__stock';
    var text;
    if (available <= 0) {
      cls += ' is-out';
      text = 'Agotado por el momento';
    } else if (available <= product.minStock) {
      cls += ' is-low';
      text = 'Últimas ' + available + ' unidades disponibles';
    } else {
      text = 'Disponible · ' + available + ' unidades';
    }
    return '<div class="' + cls + '"><span class="dot"></span>' + BP.escapeHtml(text) + '</div>';
  };

  BP.priceHTML = function (product) {
    var html = '<span class="product-card__price">' + BP.formatCOP(product.price) + '</span>';
    if (product.listPrice > product.price) {
      var pct = Math.round((1 - product.price / product.listPrice) * 100);
      html =
        '<span class="product-card__price">' +
        BP.formatCOP(product.price) +
        '<span class="product-card__price-old">' +
        BP.formatCOP(product.listPrice) +
        '</span></span><span class="badge badge--sale">-' +
        pct +
        '%</span>';
    }
    return html;
  };

  BP.productCardHTML = function (product) {
    var available = BP.Store.getAvailable(product);
    var out = available <= 0;
    var url = BP.url('producto/' + product.slug + '/index.html');
    var badges = [];
    if (product.featured) badges.push('<span class="badge badge--gold">' + BP.icon('sparkles') + ' Recomendado</span>');
    if (product.requiresPrescription) badges.push('<span class="badge badge--rx">' + BP.icon('file-text') + ' Bajo fórmula</span>');
    if (product.listPrice > product.price) badges.push('<span class="badge badge--sale">-' + Math.round((1 - product.price / product.listPrice) * 100) + '%</span>');
    badges.push(BP.availabilityBadge(product));
    return (
      '<article class="product-card' + (out ? ' product-card--out' : '') + '" style="--tile:' + BP.escapeAttr(product.tint || '#EEF5F0') + '">' +
      '<div class="product-card__media">' +
      '<div class="product-card__badges">' + badges.join('') + '</div>' +
      '<a href="' + url + '" tabindex="-1" aria-hidden="true">' +
      '<img class="product-card__image" src="' + BP.asset(product.image || 'img/products/placeholder.webp') + '" alt="' + BP.escapeAttr(product.imageAlt || product.name) + '" decoding="async">' +
      '</a>' +
      '</div>' +
      '<div class="product-card__body">' +
      '<span class="product-card__category">' + BP.escapeHtml(product.categoryName || '') + '</span>' +
      '<h3 class="product-card__name"><a href="' + url + '">' + BP.escapeHtml(product.name) + '</a></h3>' +
      '<span class="product-card__presentation">' + BP.escapeHtml(product.presentation) + '</span>' +
      '<div class="product-card__price-row">' +
      '<span>' + BP.priceHTML(product) + '</span>' +
      '<button class="product-card__add" data-add="' + BP.escapeAttr(product.id) + '" aria-label="Agregar ' + BP.escapeAttr(product.name) + ' al carrito"' + (out ? ' disabled' : '') + '>' + BP.icon(out ? 'x-circle' : 'plus') + '</button>' +
      '</div>' +
      '</div>' +
      '</article>'
    );
  };

  BP.productGridHTML = function (products) {
    if (!products.length) {
      return (
        '<div class="empty-state catalog-empty">' +
        '<span class="empty-state__icon">' + BP.icon('search') + '</span>' +
        '<h3>No encontramos productos</h3>' +
        '<p>Prueba con otro término, cambia la categoría o limpia los filtros para ver todo el catálogo.</p>' +
        '</div>'
      );
    }
    return products.map(BP.productCardHTML).join('');
  };

  BP.breadcrumbHTML = function (items) {
    return (
      '<nav class="breadcrumb" aria-label="Migas de pan">' +
      items
        .map(function (it, i) {
          if (i === items.length - 1) return '<span aria-current="page">' + BP.escapeHtml(it.label) + '</span>';
          return '<a href="' + it.href + '">' + BP.escapeHtml(it.label) + '</a><span class="sep" aria-hidden="true">/</span>';
        })
        .join('') +
      '</nav>'
    );
  };

  BP.applySettings = function () {
    var settings = BP.Store.getSettings();
    var ann = document.querySelector('[data-announcement]');
    if (ann) ann.innerHTML = '<span>' + BP.icon('truck', 'icon--sm') + '</span><span>' + BP.escapeHtml(settings.announcement || '') + '</span>';
    document.querySelectorAll('[data-setting]').forEach(function (el) {
      var key = el.getAttribute('data-setting');
      var value = settings[key];
      if (value === undefined || value === null) return;
      if (el.tagName === 'A' && key === 'whatsapp') {
        el.href = 'https://wa.me/' + String(settings.whatsapp || '').replace(/\D/g, '');
      } else if (el.tagName === 'A' && key === 'phone') {
        el.href = 'tel:' + String(settings.phone || '').replace(/[^+\d]/g, '');
      } else if (el.hasAttribute('data-setting-as') && el.getAttribute('data-setting-as') === 'text') {
        el.textContent = value;
      } else if (el.tagName === 'A') {
        el.textContent = value;
      }
    });
    BP.updateCartCount();
  };

  BP.updateCartCount = function () {
    var count = BP.Store.getCartCount();
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = String(count);
      if (count <= 0) el.setAttribute('hidden', '');
      else el.removeAttribute('hidden');
    });
    var openBtn = document.querySelector('[data-open-cart]');
    if (openBtn) {
      openBtn.setAttribute('aria-label', 'Abrir carrito de pedido' + (count > 0 ? ', ' + count + ' producto' + (count !== 1 ? 's' : '') : ''));
    }
  };

  BP.renderCartDrawer = function () {
    var dialog = document.getElementById('cart-dialog');
    if (!dialog) return;
    var cart = BP.Store.getCartDetailed();
    var body = dialog.querySelector('[data-cart-body]');
    var footer = dialog.querySelector('[data-cart-footer]');
    var headerCount = dialog.querySelector('[data-cart-header-count]');
    if (headerCount) headerCount.textContent = cart.count ? ' · ' + cart.count + ' producto' + (cart.count !== 1 ? 's' : '') : '';
    if (!cart.items.length) {
      body.innerHTML =
        '<div class="empty-state" style="min-height:320px">' +
        '<span class="empty-state__icon">' + BP.icon('cart', 'icon--lg') + '</span>' +
        '<h3>Tu carrito está vacío</h3>' +
        '<p>Explora el catálogo, consulta disponibilidad y arma tu pedido en segundos.</p>' +
        '<button class="btn btn--primary" data-close-cart>Explorar el catálogo</button>' +
        '</div>';
      footer.innerHTML = '';
      return;
    }
    var shipping =
      cart.freeShippingRemaining > 0
        ? '<div class="cart-shipping"><div class="cart-shipping__text"><span>Te faltan <strong>' + BP.formatCOP(cart.freeShippingRemaining) + '</strong> para el domicilio gratis</span><span class="muted">' + BP.formatCOP(cart.threshold) + '</span></div><div class="progress"><div class="progress__bar" style="width:' + Math.round((1 - cart.freeShippingRemaining / cart.threshold) * 100) + '%"></div></div></div>'
        : '<div class="cart-shipping"><div class="cart-shipping__text"><span class="cart-free">' + BP.icon('check-circle', 'icon--sm') + ' ¡Domicilio gratis desbloqueado!</span></div></div>';
    body.innerHTML =
      shipping +
      cart.items
        .map(function (it) {
          var p = it.product;
          return (
            '<div class="cart-item">' +
            '<img class="cart-item__image" src="' + BP.asset(p.image) + '" alt="' + BP.escapeAttr(p.imageAlt || p.name) + '">' +
            '<div class="cart-item__body">' +
            '<div class="cart-item__top">' +
            '<div><a class="cart-item__name" href="' + BP.url('producto/' + p.slug + '/index.html') + '">' + BP.escapeHtml(p.name) + '</a>' +
            '<div class="cart-item__presentation">' + BP.escapeHtml(p.presentation) + '</div></div>' +
            '<button class="cart-item__remove" data-cart-remove="' + BP.escapeAttr(p.id) + '" aria-label="Eliminar ' + BP.escapeAttr(p.name) + ' del carrito">' + BP.icon('trash', 'icon--sm') + '</button>' +
            '</div>' +
            '<div class="cart-item__bottom">' +
            '<div class="qty qty--sm">' +
            '<button data-cart-minus="' + BP.escapeAttr(p.id) + '" aria-label="Disminuir cantidad de ' + BP.escapeAttr(p.name) + '"' + (it.qty <= 1 ? ' disabled' : '') + '>' + BP.icon('minus', 'icon--sm') + '</button>' +
            '<input type="text" inputmode="numeric" value="' + it.qty + '" data-cart-qty="' + BP.escapeAttr(p.id) + '" aria-label="Cantidad de ' + BP.escapeAttr(p.name) + '">' +
            '<button data-cart-plus="' + BP.escapeAttr(p.id) + '" aria-label="Aumentar cantidad de ' + BP.escapeAttr(p.name) + '"' + (it.qty >= it.available ? ' disabled' : '') + '>' + BP.icon('plus', 'icon--sm') + '</button>' +
            '</div>' +
            '<span class="cart-item__price">' + BP.formatCOP(it.subtotal) + '</span>' +
            '</div>' +
            '</div>' +
            '</div>'
          );
        })
        .join('') +
      '<div class="cart-totals">' +
      '<div class="cart-total-row"><span>Subtotal</span><strong>' + BP.formatCOP(cart.subtotal) + '</strong></div>' +
      '<div class="cart-total-row"><span>Domicilio</span><strong>' + (cart.deliveryFee === 0 ? '<span class="cart-free">Gratis</span>' : BP.formatCOP(cart.deliveryFee)) + '</strong></div>' +
      '<div class="cart-total-row cart-total-row--grand"><span>Total</span><strong>' + BP.formatCOP(cart.total) + '</strong></div>' +
      '</div>';
    footer.innerHTML =
      '<a class="btn btn--accent btn--block btn--lg" href="' + BP.url('pedido/index.html') + '">Ir al checkout ' + BP.icon('arrow-right') + '</a>' +
      '<button class="btn btn--ghost btn--block" data-close-cart style="margin-top:8px">Seguir comprando</button>';
  };

  BP.openCart = function () {
    BP.renderCartDrawer();
    BP.openDialog(document.getElementById('cart-dialog'));
  };
  BP.closeCart = function () {
    BP.closeDialog(document.getElementById('cart-dialog'));
  };

  BP.openSearch = function () {
    var dialog = document.getElementById('search-dialog');
    if (dialog) {
      BP.openDialog(dialog);
      var input = dialog.querySelector('input');
      if (input) setTimeout(function () {
        input.focus();
      }, 80);
    }
  };

  BP.timelineHTML = function (order) {
    var steps = [
      { status: 'pendiente_envio', label: 'Pedido generado', note: 'Se reservó el stock de tu pedido.' },
      { status: 'enviado', label: 'Mensaje enviado', note: 'Tu pedido llegó a WhatsApp de la droguería.' },
      { status: 'confirmado', label: 'Confirmado por la droguería', note: 'La droguería confirmó tu venta y alistó el pedido.' },
      { status: 'preparando', label: 'En preparación', note: 'Tu pedido se está alistando.' },
      { status: 'en_ruta', label: 'En camino', note: 'Tu pedido va en camino.' },
      { status: 'entregado', label: 'Entregado', note: 'Tu pedido fue entregado.' }
    ];
    var isCanceled = order.status === 'cancelado';
    var isExpired = order.status === 'expirado';
    var reached = isCanceled || isExpired;
    var items = steps
      .map(function (step, i) {
        var hit = order.timeline.find(function (t) {
          return t.status === step.status;
        });
        var isCurrent = !reached && !hit && (i === 0 || order.timeline.some(function (t) {
          return t.status === steps[i - 1].status;
        }));
        var cls = hit ? 'is-done' : isCurrent ? 'is-current' : 'is-pending';
        var date = hit ? BP.formatDateTime(hit.at) : isCurrent ? 'En curso' : 'Pendiente';
        var note = hit && hit.note ? hit.note : step.note;
        if (isExpired && step.status === 'enviado') {
          cls = 'is-pending';
          note = 'No se confirmó el envío a tiempo.';
        }
        return (
          '<div class="timeline-item ' + cls + '">' +
          '<span class="timeline-item__dot">' + BP.icon(hit ? 'check' : step.status === 'pendiente_envio' ? 'file-text' : 'clock', 'icon--sm') + '</span>' +
          '<div><div class="timeline-item__title">' + step.label + '</div>' +
          '<div class="timeline-item__date">' + date + '</div>' +
          '<div class="timeline-item__note">' + BP.escapeHtml(note) + '</div></div>' +
          '</div>'
        );
      })
      .join('');
    if (isCanceled) {
      var c = order.timeline.find(function (t) {
        return t.status === 'cancelado';
      });
      items +=
        '<div class="timeline-item is-done"><span class="timeline-item__dot" style="border-color:var(--bp-danger);background:var(--bp-danger)">' + BP.icon('x', 'icon--sm') + '</span><div><div class="timeline-item__title">Pedido cancelado</div><div class="timeline-item__date">' + (c ? BP.formatDateTime(c.at) : '') + '</div><div class="timeline-item__note">' + BP.escapeHtml(c && c.note ? c.note : 'Pedido cancelado.') + '</div></div></div>';
    }
    if (isExpired) {
      var e = order.timeline.find(function (t) {
        return t.status === 'expirado';
      });
      items +=
        '<div class="timeline-item is-done"><span class="timeline-item__dot" style="border-color:var(--bp-warning);background:var(--bp-warning)">' + BP.icon('clock', 'icon--sm') + '</span><div><div class="timeline-item__title">Pedido expirado</div><div class="timeline-item__date">' + (e ? BP.formatDateTime(e.at) : '') + '</div><div class="timeline-item__note">La reserva venció porque el mensaje no se confirmó a tiempo. Genera un nuevo pedido si aún lo necesitas.</div></div></div>';
    }
    return '<div class="timeline">' + items + '</div>';
  };

  BP.messagePreviewHTML = function (order) {
    return (
      '<div class="message-preview">' +
      '<div class="message-bubble">' +
      BP.escapeHtml(order.message || '').replace(/\n/g, '<br>') +
      '<div class="message-bubble__meta"><span>' + BP.formatTime(order.createdAt) + '</span>' + BP.icon('check-circle', 'message-bubble__check icon--sm') + '</div>' +
      '</div>' +
      '<div class="message-preview__note">' + BP.icon('info', 'icon--sm') + '<span>Vista previa del mensaje que se enviará por WhatsApp. Puedes copiarlo si el botón de apertura no funciona en tu dispositivo.</span>' +
      '</div>' +
      '</div>'
    );
  };

  BP.summaryHTML = function (order) {
    var items = order.items
      .map(function (it) {
        return (
          '<div class="summary-item">' +
          '<img class="summary-item__image" src="' + BP.asset(itemImage(it.productId)) + '" alt="">' +
          '<div><div class="summary-item__name">' + BP.escapeHtml(it.name) + '</div><div class="summary-item__meta">' + it.qty + ' × ' + BP.escapeHtml(it.presentation) + '</div></div>' +
          '<span class="summary-item__price">' + BP.formatCOP(it.subtotal) + '</span>' +
          '</div>'
        );
      })
      .join('');
    return (
      '<div class="summary-items">' + items + '</div>' +
      '<div class="summary-totals">' +
      '<div class="summary-row"><span>Subtotal</span><strong>' + BP.formatCOP(order.subtotal) + '</strong></div>' +
      '<div class="summary-row"><span>Domicilio</span><strong>' + (order.deliveryFee === 0 ? '<span class="cart-free">Gratis</span>' : BP.formatCOP(order.deliveryFee)) + '</strong></div>' +
      '<div class="summary-row summary-row--grand"><span>Total</span><strong>' + BP.formatCOP(order.total) + '</strong></div>' +
      '</div>' +
      '<div class="summary-note">' + BP.icon('shield-check', 'icon--sm') + '<span>El pago se coordina por WhatsApp. No se solicita información bancaria en este sitio.</span></div>'
    );
  };

  function itemImage(productId) {
    var p = BP.Store.getProductById(productId);
    return p ? p.image : 'img/products/placeholder.webp';
  }

  BP.applyWhatsappLinks = function () {
    var settings = BP.Store.getSettings();
    var digits = String(settings.whatsapp || '').replace(/\D/g, '');
    document.querySelectorAll('[data-whatsapp-link]').forEach(function (el) {
      var base = 'https://wa.me/' + digits;
      var text = el.getAttribute('data-whatsapp-text');
      if (text) {
        var resolved = text.replace('{{order.message}}', '');
        if (el.getAttribute('data-whatsapp-order')) {
          var order = BP.Store.getOrderByCode(el.getAttribute('data-whatsapp-order'));
          if (order) base += '?text=' + encodeURIComponent(order.message);
        } else if (el.getAttribute('data-whatsapp-text-static')) {
          base += '?text=' + encodeURIComponent(el.getAttribute('data-whatsapp-text-static'));
        }
      }
      el.href = base;
    });
  };

  BP.initCommon = function (opts) {
    opts = opts || {};
    BP.hydrateIcons(document);
    BP.Store.init();
    BP.applySettings();

    var ann = document.querySelector('[data-announcement]');

    var cartBtn = document.querySelector('[data-open-cart]');
    if (cartBtn) {
      cartBtn.addEventListener('click', function () {
        BP.renderCartDrawer();
        BP.openDialog(document.getElementById('cart-dialog'));
      });
    }
    var cartDialog = document.getElementById('cart-dialog');
    if (cartDialog) {
      BP.initDialogClose(cartDialog);
      BP.delegate(cartDialog, 'click', '[data-close-cart]', function () {
        BP.closeCart();
      });
      BP.delegate(cartDialog, 'click', '[data-cart-plus]', function (ev, el) {
        var id = el.getAttribute('data-cart-plus');
        var entry = BP.Store.getCart().find(function (i) {
          return i.productId === id;
        });
        if (entry) BP.Store.setCartQty(id, entry.qty + 1);
      });
      BP.delegate(cartDialog, 'click', '[data-cart-minus]', function (ev, el) {
        var id = el.getAttribute('data-cart-minus');
        var entry = BP.Store.getCart().find(function (i) {
          return i.productId === id;
        });
        if (entry) BP.Store.setCartQty(id, entry.qty - 1);
      });
      BP.delegate(cartDialog, 'change', '[data-cart-qty]', function (ev, el) {
        var id = el.getAttribute('data-cart-qty');
        BP.Store.setCartQty(id, parseInt(el.value, 10) || 1);
      });
      BP.delegate(cartDialog, 'click', '[data-cart-remove]', function (ev, el) {
        var id = el.getAttribute('data-cart-remove');
        BP.Store.removeFromCart(id);
      });
    }

    var searchBtn = document.querySelector('[data-open-search]');
    var searchDialog = document.getElementById('search-dialog');
    if (searchBtn && searchDialog) {
      searchBtn.addEventListener('click', function () {
        BP.openSearch();
      });
      BP.initDialogClose(searchDialog);
      var searchClose = searchDialog.querySelector('[data-close-search]');
      if (searchClose) {
        searchClose.addEventListener('click', function () {
          BP.closeDialog(searchDialog);
        });
      }
      var form = searchDialog.querySelector('form');
      if (form) {
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var q = form.querySelector('input').value.trim();
          BP.closeDialog(searchDialog);
          window.location.href = BP.url('catalogo/index.html') + (q ? '?q=' + encodeURIComponent(q) : '');
        });
      }
    }

    var menuBtn = document.querySelector('[data-toggle-menu]');
    var menuPanel = document.getElementById('mobile-menu');
    if (menuBtn && menuPanel) {
      menuBtn.addEventListener('click', function () {
        menuPanel.classList.toggle('is-open');
        menuBtn.setAttribute('aria-expanded', menuPanel.classList.contains('is-open') ? 'true' : 'false');
        document.body.classList.toggle('dialog-open', menuPanel.classList.contains('is-open'));
      });
      BP.delegate(menuPanel, 'click', '[data-menu-close], a', function () {
        menuPanel.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('dialog-open');
      });
    }

    var confirmDialog = document.getElementById('confirm-dialog');
    if (confirmDialog) BP.initDialogClose(confirmDialog);

    window.addEventListener('storage', function (e) {
      BP.Store.onStorage(e);
      BP.applySettings();
      BP.updateCartCount();
      if (document.body) {
        var page = document.body.getAttribute('data-page');
        if (page && BP.pageRerender) BP.pageRerender();
      }
    });
    document.addEventListener('bp:db-changed', function () {
      BP.applySettings();
      BP.updateCartCount();
    });

    setInterval(function () {
      BP.Store.expireReservations(false);
    }, 60000);

    BP.updateCartCount();
  };
})();
