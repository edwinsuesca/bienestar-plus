(function () {
  'use strict';
  var BP = (window.BP = window.BP || {});

  var rerender = null;
  BP.pageRerender = function () {
    if (typeof rerender === 'function') rerender();
  };

  function page() {
    return document.body.getAttribute('data-page');
  }

  function requireAdmin() {
    if (BP.Store.isAdmin()) return true;
    var target = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(BP.url('admin/index.html') + '?redirect=' + target);
    return false;
  }

  function initAdminShell() {
    var session = BP.Store.getAdminSession();
    var nameEl = document.querySelector('[data-admin-name]');
    if (nameEl && session) nameEl.textContent = session.name;
    var emailEl = document.querySelector('[data-admin-email]');
    if (emailEl && session) emailEl.textContent = session.email;
    var avatarEl = document.querySelector('[data-admin-avatar]');
    if (avatarEl && session) {
      avatarEl.textContent = (session.name || 'A')
        .split(' ')
        .map(function (w) { return w.charAt(0); })
        .slice(0, 2)
        .join('')
        .toUpperCase();
    }
    var pendingBadge = document.querySelector('[data-pending-count]');
    if (pendingBadge) {
      var pending = BP.Store.getDashboardStats('hoy').pending;
      if (pending > 0) {
        pendingBadge.textContent = String(pending);
        pendingBadge.removeAttribute('hidden');
      } else {
        pendingBadge.setAttribute('hidden', '');
      }
    }
    var logoutBtn = document.querySelector('[data-admin-logout]');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        BP.Store.clearAdminSession();
        window.location.href = BP.url('admin/index.html');
      });
    }
    var menuBtn = document.querySelector('[data-admin-menu]');
    var sidebar = document.querySelector('.admin-sidebar');
    var backdrop = document.querySelector('[data-admin-backdrop]');
    function close() {
      if (sidebar) sidebar.classList.remove('is-open');
      if (backdrop) backdrop.classList.remove('is-open');
    }
    if (menuBtn && sidebar) {
      menuBtn.addEventListener('click', function () {
        sidebar.classList.toggle('is-open');
        if (backdrop) backdrop.classList.toggle('is-open', sidebar.classList.contains('is-open'));
      });
    }
    if (backdrop) backdrop.addEventListener('click', close);
    document.addEventListener('bp:db-changed', function () {
      if (typeof rerender === 'function') rerender();
    });
  }

  function initLogin() {
    if (BP.Store.isAdmin()) {
      var q = BP.getQuery();
      var redirect = q.redirect;
      if (redirect && redirect.indexOf('//') === -1 && redirect.charAt(0) === '/') {
        window.location.replace(redirect);
      } else {
        window.location.replace(BP.url('admin/panel/index.html'));
      }
      return;
    }
    var form = document.querySelector('[data-login-form]');
    var errBox = document.querySelector('[data-login-error]');
    var toggle = document.querySelector('[data-password-toggle]');
    var password = document.querySelector('#admin-password');
    if (toggle && password) {
      toggle.addEventListener('click', function () {
        var show = password.type === 'password';
        password.type = show ? 'text' : 'password';
        toggle.innerHTML = BP.icon(show ? 'eye-off' : 'eye', 'icon--sm');
        toggle.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      });
    }
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var email = document.querySelector('#admin-email').value.trim().toLowerCase();
        var pass = password.value;
        var settings = BP.Store.getSettings();
        if (email === settings.admin.email.toLowerCase() && pass === settings.admin.password) {
          BP.Store.setAdminSession({ name: settings.admin.name, email: settings.admin.email, role: settings.admin.role });
          var q = BP.getQuery();
          if (q.redirect && q.redirect.indexOf('//') === -1 && q.redirect.charAt(0) === '/') {
            window.location.replace(q.redirect);
          } else {
            window.location.replace(BP.url('admin/panel/index.html'));
          }
        } else {
          if (errBox) {
            errBox.innerHTML = BP.icon('alert-triangle', 'icon--sm') + '<span>Correo o contraseña incorrectos. Verifica los datos e inténtalo de nuevo.</span>';
            errBox.classList.add('is-visible');
          }
          form.querySelectorAll('input').forEach(function (i) {
            i.setAttribute('aria-invalid', 'true');
          });
          document.querySelector('#admin-email').focus();
        }
      });
    }
  }

  function productCellHTML(p) {
    return (
      '<div class="table-product">' +
      '<img class="table-product__image" src="' + BP.asset(p.image) + '" alt="">' +
      '<div style="min-width:0"><div class="cell-strong">' + BP.escapeHtml(p.name) + '</div><div class="cell-muted">' + BP.escapeHtml(p.presentation) + '</div></div>' +
      '</div>'
    );
  }
  function statusBadgeHTML(status) {
    return '<span class="badge badge--' + BP.Store.statusClass(status) + '">' + BP.Store.statusLabel(status) + '</span>';
  }
  function emptyRow(cols, message) {
    return '<tr><td colspan="' + cols + '"><div class="empty-state" style="min-height:180px;border:0;background:transparent"><span class="empty-state__icon">' + BP.icon('inbox', 'icon--lg') + '</span><p>' + BP.escapeHtml(message) + '</p></div></td></tr>';
  }

  var dashboardPeriod = 'hoy';
  function initDashboard() {
    var root = document.getElementById('admin-content');
    if (!root) return;
    rerender = renderDashboard;
    document.querySelectorAll('[data-period]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        dashboardPeriod = btn.getAttribute('data-period');
        document.querySelectorAll('[data-period]').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        renderDashboard();
      });
    });
    renderDashboard();
  }
  function renderDashboard() {
    var root = document.getElementById('admin-content');
    var stats = BP.Store.getDashboardStats(dashboardPeriod);
    var kpis = [
      { icon: 'clipboard-list', label: 'Pedidos de hoy', value: String(stats.ordersToday), hint: stats.ordersInPeriod + ' en el periodo', tint: 'var(--bp-sage-100)', color: 'var(--bp-green-800)' },
      { icon: 'banknote', label: 'Ventas confirmadas hoy', value: BP.formatCOP(stats.salesToday), hint: stats.salesTodayCount + ' venta' + (stats.salesTodayCount !== 1 ? 's' : ''), tint: 'var(--bp-success-bg)', color: 'var(--bp-success)' },
      { icon: 'inbox', label: 'Pedidos pendientes', value: String(stats.pending), hint: 'Pendientes de envío o confirmación', tint: 'var(--bp-warning-bg)', color: 'var(--bp-warning)' },
      { icon: 'alert-triangle', label: 'Stock bajo', value: String(stats.lowStock), hint: 'Bajo el mínimo configurado', tint: 'var(--bp-coral-100)', color: 'var(--bp-coral-600)' },
      { icon: 'x-circle', label: 'Agotados', value: String(stats.outOfStock), hint: 'Sin disponibilidad', tint: 'var(--bp-danger-bg)', color: 'var(--bp-danger)' },
      { icon: 'clock', label: 'Unidades reservadas', value: String(stats.reservedTotal), hint: 'Reservas activas', tint: 'var(--bp-info-bg)', color: 'var(--bp-info)' }
    ];
    var maxCount = Math.max.apply(null, stats.days.map(function (d) { return d.count; }).concat([1]));
    var chart = stats.days
      .map(function (d) {
        var h = Math.max(4, Math.round((d.count / maxCount) * 100));
        return (
          '<div class="chart__col" title="' + BP.escapeAttr(d.full + ': ' + d.count + ' pedidos') + '">' +
          (d.count ? '<span class="chart__value">' + d.count + '</span>' : '') +
          '<span class="chart__bar' + (d.isToday ? ' chart__bar--accent' : '') + '" style="height:' + h + '%" role="img" aria-label="' + BP.escapeAttr(d.full + ': ' + d.count + ' pedidos') + '"></span>' +
          '<span class="chart__label">' + BP.escapeHtml(d.label) + '</span>' +
          '</div>'
        );
      })
      .join('');
    var recentRows = stats.recentOrders.length
      ? stats.recentOrders
          .map(function (o) {
            return (
              '<tr>' +
              '<td><span class="cell-strong" style="font-family:var(--font-mono);font-size:0.72rem">' + BP.escapeHtml(o.code) + '</span></td>' +
              '<td><span class="cell-strong">' + BP.escapeHtml(o.customer.name) + '</span></td>' +
              '<td>' + o.items.length + ' producto' + (o.items.length !== 1 ? 's' : '') + '</td>' +
              '<td><strong>' + BP.formatCOP(o.total) + '</strong></td>' +
              '<td>' + statusBadgeHTML(o.status) + '</td>' +
              '<td class="cell-muted">' + BP.formatTime(o.createdAt) + '</td>' +
              '<td><button class="btn btn--secondary btn--sm" data-order-open="' + BP.escapeAttr(o.code) + '">Ver</button></td>' +              '</tr>'
            );
          })
          .join('')
      : emptyRow(7, 'No hay pedidos recientes en este periodo.');
    var lowRows = stats.lowStockProducts.length
      ? stats.lowStockProducts
          .slice(0, 6)
          .map(function (p) {
            return (
              '<div class="mini-list__item">' +
              '<img class="mini-list__image" src="' + BP.asset(p.image) + '" alt="">' +
              '<div class="mini-list__body"><div class="mini-list__title">' + BP.escapeHtml(p.name) + '</div><div class="mini-list__meta">' + BP.escapeHtml(p.presentation) + '</div></div>' +
              '<div class="mini-list__side"><div class="mini-list__value">' + BP.Store.getAvailable(p) + ' uds.</div><div class="mini-list__meta">mín. ' + p.minStock + '</div></div>' +
              '</div>'
            );
          })
          .join('')
      : '<p class="muted text-sm" style="padding:10px 0">Ningún producto está bajo el mínimo.</p>';
    root.innerHTML =
      '<div class="kpi-grid">' +
      kpis
        .map(function (k) {
          return (
            '<div class="kpi" style="--kpi-tint:' + k.tint + ';--kpi-color:' + k.color + ';--kpi-glow:' + k.tint + '">' +
            '<div class="kpi__top"><span class="kpi__icon">' + BP.icon(k.icon) + '</span></div>' +
            '<div class="kpi__label">' + k.label + '</div>' +
            '<div class="kpi__value">' + k.value + '</div>' +
            '<div class="kpi__hint">' + k.hint + '</div>' +
            '</div>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="dashboard-grid">' +
      '<div class="admin-card"><div class="admin-card__header"><div><h2>Pedidos de los últimos 7 días</h2><p>Pedidos generados por día.</p></div><a class="btn btn--ghost btn--sm" href="' + BP.url('admin/pedidos/index.html') + '">Ver todos ' + BP.icon('arrow-right', 'icon--sm') + '</a></div><div class="admin-card__body"><div class="chart">' + chart + '</div></div></div>' +
      '<div class="admin-card"><div class="admin-card__header"><div><h2>Alerta de stock bajo</h2><p>Productos bajo el mínimo configurado.</p></div></div><div class="admin-card__body"><div class="mini-list">' + lowRows + '</div><a class="btn btn--ghost btn--sm btn--block" style="margin-top:8px" href="' + BP.url('admin/inventario/index.html') + '?bajo=1">Ver inventario ' + BP.icon('arrow-right', 'icon--sm') + '</a></div></div>' +
      '</div>' +
      '<div class="admin-card" style="margin-top:20px"><div class="admin-card__header"><div><h2>Pedidos recientes</h2><p>Últimos pedidos registrados.</p></div></div><div class="table-wrap" style="border:0;border-radius:0"><table class="data-table"><thead><tr><th>Pedido</th><th>Cliente</th><th>Productos</th><th>Total</th><th>Estado</th><th>Hora</th><th>Acciones</th></tr></thead><tbody>' + recentRows + '</tbody></table></div></div>';
    var ordersBtn = root.querySelector('[data-order-open]');
    if (ordersBtn) {
      ordersBtn.addEventListener('click', function () {
        window.location.href = BP.url('admin/pedidos/index.html') + '?codigo=' + encodeURIComponent(ordersBtn.getAttribute('data-order-open'));
      });
    }
  }

  var productFilters = { q: '', category: '', status: '' };
  function initProducts() {
    var root = document.getElementById('admin-content');
    if (!root) return;
    rerender = renderProducts;
    renderProducts();
    root.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-product-new]');
      if (btn) {
        openProductModal(null);
        return;
      }
      var edit = ev.target.closest('[data-product-edit]');
      if (edit) {
        openProductModal(edit.getAttribute('data-product-edit'));
        return;
      }
      var toggle = ev.target.closest('[data-product-toggle]');
      if (toggle) {
        var id = toggle.getAttribute('data-product-toggle');
        var p = BP.Store.getProductById(id);
        var res = BP.Store.toggleProduct(id);
        if (res.ok) BP.toast(res.product.name + (res.product.active ? ' activado' : ' desactivado') + '.', 'info');
        renderProducts();
      }
    });
    var search = root.querySelector('[data-products-search]');
    if (search) {
      search.addEventListener('input', BP.debounce(function () {
        productFilters.q = search.value;
        renderProducts();
      }, 200));
    }
    var catSel = root.querySelector('[data-products-category]');
    if (catSel) {
      catSel.addEventListener('change', function () {
        productFilters.category = catSel.value;
        renderProducts();
      });
    }
    var statusSel = root.querySelector('[data-products-status]');
    if (statusSel) {
      statusSel.addEventListener('change', function () {
        productFilters.status = statusSel.value;
        renderProducts();
      });
    }
  }
  function renderProducts() {
    var root = document.getElementById('admin-content');
    var products = BP.Store.getProducts();
    if (productFilters.q) {
      var needle = BP.normalize(productFilters.q);
      products = products.filter(function (p) {
        return BP.normalize([p.name, p.sku, p.brand, p.categoryName].join(' ')).indexOf(needle) !== -1;
      });
    }
    if (productFilters.category) {
      products = products.filter(function (p) { return p.category === productFilters.category; });
    }
    if (productFilters.status === 'activos') products = products.filter(function (p) { return p.active; });
    if (productFilters.status === 'inactivos') products = products.filter(function (p) { return !p.active; });
    var catOptions = BP.Store.getCategories()
      .map(function (c) { return '<option value="' + c.id + '">' + BP.escapeHtml(c.name) + '</option>'; })
      .join('');
    var rows = products.length
      ? products
          .map(function (p) {
            return (
              '<tr>' +
              '<td>' + productCellHTML(p) + '</td>' +
              '<td><span class="cell-muted" style="font-family:var(--font-mono)">' + BP.escapeHtml(p.sku) + '</span></td>' +
              '<td>' + BP.escapeHtml(p.categoryName) + '</td>' +
              '<td><strong>' + BP.formatCOP(p.price) + '</strong>' + (p.listPrice > p.price ? '<div class="cell-muted" style="text-decoration:line-through">' + BP.formatCOP(p.listPrice) + '</div>' : '') + '</td>' +
              '<td>' + (p.requiresPrescription ? '<span class="badge badge--rx">' + BP.icon('file-text') + ' RX</span>' : '<span class="cell-muted">Venta libre</span>') + '</td>' +
              '<td><span class="stock-indicator ' + (BP.Store.getAvailable(p) <= 0 ? 'stock-indicator--out' : BP.Store.getAvailable(p) <= p.minStock ? 'stock-indicator--low' : 'stock-indicator--ok') + '"><span class="dot"></span>' + BP.Store.getAvailable(p) + '</span></td>' +
              '<td>' + (p.active ? '<span class="badge badge--available">Activo</span>' : '<span class="badge badge--out">Inactivo</span>') + '</td>' +
              '<td><div class="table-actions">' +
              '<button class="btn btn--secondary btn--sm" data-product-edit="' + BP.escapeAttr(p.id) + '">' + BP.icon('edit', 'icon--sm') + ' Editar</button>' +
              '<button class="btn btn--ghost btn--sm" data-product-toggle="' + BP.escapeAttr(p.id) + '" aria-label="' + (p.active ? 'Desactivar' : 'Activar') + ' ' + BP.escapeAttr(p.name) + '">' + BP.icon(p.active ? 'eye-off' : 'eye', 'icon--sm') + '</button>' +
              '</div></td>' +
              '</tr>'
            );
          })
          .join('')
      : emptyRow(8, 'No hay productos que coincidan con los filtros.');
    root.innerHTML =
      '<div class="admin-toolbar">' +
      '<div class="input-group" style="width:280px"><span class="input-icon">' + BP.icon('search', 'icon--sm') + '</span><input class="input" type="search" placeholder="Buscar por nombre, SKU o marca…" data-products-search value="' + BP.escapeAttr(productFilters.q) + '"></div>' +
      '<select class="select" data-products-category aria-label="Filtrar por categoría"><option value="">Todas las categorías</option>' + catOptions + '</select>' +
      '<select class="select" data-products-status aria-label="Filtrar por estado"><option value="">Todos los estados</option><option value="activos">Activos</option><option value="inactivos">Inactivos</option></select>' +
      '<span class="admin-toolbar__spacer"></span>' +
      '<span class="pill">' + products.length + ' producto' + (products.length !== 1 ? 's' : '') + '</span>' +
      '<button class="btn btn--primary" data-product-new>' + BP.icon('plus', 'icon--sm') + ' Nuevo producto</button>' +
      '</div>' +
      '<div class="admin-card"><div class="admin-card__body admin-card__body--flush"><div class="table-wrap" style="border:0;border-radius:0"><table class="data-table"><thead><tr><th>Producto</th><th>SKU</th><th>Categoría</th><th>Precio</th><th>Venta</th><th>Stock</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' + rows + '</tbody></table></div></div></div>' +
      '';
    root.querySelector('[data-products-category]').value = productFilters.category;
    root.querySelector('[data-products-status]').value = productFilters.status;
  }

  function openProductModal(productId) {
    var product = productId ? BP.Store.getProductById(productId) : null;
    var overlays = document.getElementById('admin-overlays');
    if (!overlays) return;
    var isNew = !product;
    var cats = BP.Store.getCategories();
    var catOptions = cats
      .map(function (c) {
        return '<option value="' + c.id + '"' + (product && product.category === c.id ? ' selected' : '') + '>' + BP.escapeHtml(c.name) + '</option>';
      })
      .join('');
    overlays.innerHTML =
      '<dialog class="modal modal--lg" id="product-modal">' +
      '<div class="modal__header"><div><h2>' + (isNew ? 'Nuevo producto' : 'Editar producto') + '</h2><p>' + (isNew ? 'Crea un producto y publícalo en el catálogo.' : 'Actualiza la información comercial y de inventario.') + '</p></div><button class="icon-button" data-modal-close aria-label="Cerrar">' + BP.icon('close') + '</button></div>' +
      '<form data-product-form novalidate>' +
      '<div class="modal__body">' +
      '<div class="form-grid">' +
      '<div class="field"><label for="pf-name">Nombre *</label><input class="input" id="pf-name" value="' + BP.escapeAttr(product ? product.name : '') + '" placeholder="Dolex Forte"><span class="field__error">El nombre es obligatorio.</span></div>' +
      '<div class="field"><label for="pf-brand">Marca</label><input class="input" id="pf-brand" value="' + BP.escapeAttr(product ? product.brand : '') + '" placeholder="Dolex"></div>' +
      '<div class="field"><label for="pf-category">Categoría *</label><select class="select" id="pf-category">' + catOptions + '</select><span class="field__error">Selecciona una categoría.</span></div>' +
      '<div class="field"><label for="pf-sku">SKU</label><input class="input" id="pf-sku" value="' + BP.escapeAttr(product ? product.sku : '') + '" placeholder="00087859"><span class="field__error">El SKU ya existe.</span></div>' +
      '<div class="field field--full"><label for="pf-presentation">Presentación</label><input class="input" id="pf-presentation" value="' + BP.escapeAttr(product ? product.presentation : '') + '" placeholder="Caja x 10 tabletas"></div>' +
      '<div class="field"><label for="pf-price">Precio (COP) *</label><input class="input" id="pf-price" type="number" min="0" step="100" value="' + (product ? product.price : '') + '" placeholder="12900"><span class="field__error">El precio debe ser mayor o igual a 0.</span></div>' +
      '<div class="field"><label for="pf-listprice">Precio anterior (opcional)</label><input class="input" id="pf-listprice" type="number" min="0" step="100" value="' + (product && product.listPrice > product.price ? product.listPrice : '') + '" placeholder="Para mostrar descuento"></div>' +
      '<div class="field"><label for="pf-stock">Stock *</label><input class="input" id="pf-stock" type="number" min="0" step="1" value="' + (product ? product.stock : '') + '" placeholder="24"><span class="field__error">El stock no puede ser menor que las reservas.</span></div>' +
      '<div class="field"><label for="pf-minstock">Stock mínimo</label><input class="input" id="pf-minstock" type="number" min="0" step="1" value="' + (product ? product.minStock : '5') + '" placeholder="5"></div>' +
      '<div class="field field--full product-form__preview"><div class="product-form__image" id="pf-preview">' + (product ? '<img src="' + BP.asset(product.image) + '" alt="">' : '<span class="placeholder">' + BP.icon('image') + '<span>Sin imagen</span></span>') + '<input class="product-form__image-input" type="file" accept="image/*" id="pf-image" aria-label="Subir imagen del producto"></div><div class="stack"><div class="field"><label for="pf-imageurl">URL de la imagen (opcional)</label><input class="input" id="pf-imageurl" value="' + BP.escapeAttr(product && product.image && product.image.indexOf('data:') !== 0 ? product.image : '') + '" placeholder="assets/img/products/producto.webp"></div><p class="field__hint">Puedes subir una imagen (máx. 1,5 MB) o indicar una URL. La vista previa se actualiza al instante.</p></div></div>' +
      '<div class="field-group-title">Publicación</div>' +
      '<label class="switch-row"><span><span class="switch-row__text">Producto activo</span><span class="switch-row__hint">Visible en el catálogo público</span></span><span class="switch"><input type="checkbox" id="pf-active"' + (!product || product.active ? ' checked' : '') + '><span class="switch__track"></span></span></label>' +
      '<label class="switch-row"><span><span class="switch-row__text">Bajo fórmula médica</span><span class="switch-row__hint">Muestra la advertencia en ficha y checkout</span></span><span class="switch"><input type="checkbox" id="pf-rx"' + (product && product.requiresPrescription ? ' checked' : '') + '><span class="switch__track"></span></span></label>' +
      '<label class="switch-row"><span><span class="switch-row__text">Recomendado</span><span class="switch-row__hint">Aparece en la sección destacada del inicio</span></span><span class="switch"><input type="checkbox" id="pf-featured"' + (product && product.featured ? ' checked' : '') + '><span class="switch__track"></span></span></label>' +
      '<div class="field-group-title">Información del producto</div>' +
      '<div class="field"><label for="pf-activeingredient">Principio activo</label><input class="input" id="pf-activeingredient" value="' + BP.escapeAttr(product ? product.activeIngredient : '') + '" placeholder="Acetaminofén, cafeína"></div>' +
      '<div class="field"><label for="pf-registry">Registro sanitario</label><input class="input" id="pf-registry" value="' + BP.escapeAttr(product ? product.registry : '') + '" placeholder="2020M-0000000-R1"></div>' +
      '<div class="field field--full"><label for="pf-short">Descripción corta</label><input class="input" id="pf-short" value="' + BP.escapeAttr(product ? product.shortDescription : '') + '" placeholder="Alivio sintomático del dolor leve a moderado."></div>' +
      '<div class="field field--full"><label for="pf-description">Descripción</label><textarea class="textarea" id="pf-description" placeholder="Descripción completa del producto…">' + BP.escapeHtml(product ? product.description : '') + '</textarea></div>' +
      '<div class="field"><label for="pf-indications">Indicaciones</label><textarea class="textarea" id="pf-indications" style="min-height:90px">' + BP.escapeHtml(product ? product.indications : '') + '</textarea></div>' +
      '<div class="field"><label for="pf-dosage">Modo de uso</label><textarea class="textarea" id="pf-dosage" style="min-height:90px">' + BP.escapeHtml(product ? product.dosage : '') + '</textarea></div>' +
      '<div class="field field--full"><label for="pf-warnings">Advertencias</label><textarea class="textarea" id="pf-warnings" style="min-height:90px">' + BP.escapeHtml(product ? product.warnings : '') + '</textarea></div>' +
      '<div class="field field--full"><label for="pf-tags">Etiquetas de búsqueda (separadas por coma)</label><input class="input" id="pf-tags" value="' + BP.escapeAttr(product ? (product.tags || []).join(', ') : '') + '" placeholder="dolor, fiebre, acetaminofén"></div>' +
      '</div>' +
      '<div class="form-error" data-product-error role="alert"></div>' +
      '</div>' +
      '<div class="modal__footer"><button type="button" class="btn btn--secondary" data-modal-close>Cancelar</button><button type="submit" class="btn btn--primary">' + BP.icon('save', 'icon--sm') + ' Guardar producto</button></div>' +
      '</form>' +
      '</dialog>';
    var dialog = document.getElementById('product-modal');
    BP.initDialogClose(dialog);
    dialog.querySelectorAll('[data-modal-close]').forEach(function (b) {
      b.addEventListener('click', function () {
        BP.closeDialog(dialog);
      });
    });
    var fileInput = document.getElementById('pf-image');
    var urlInput = document.getElementById('pf-imageurl');
    var preview = document.getElementById('pf-preview');
    var pendingImage = product && product.image.indexOf('data:') === 0 ? product.image : null;
    function updatePreview(src) {
      if (!src) {
        preview.innerHTML = '<span class="placeholder">' + BP.icon('image') + '<span>Sin imagen</span></span><input class="product-form__image-input" type="file" accept="image/*" id="pf-image" aria-label="Subir imagen del producto">';
        document.getElementById('pf-image').addEventListener('change', onFile);
        return;
      }
      preview.innerHTML = '<img src="' + BP.escapeAttr(src) + '" alt="Vista previa"><input class="product-form__image-input" type="file" accept="image/*" id="pf-image" aria-label="Subir imagen del producto">';
      document.getElementById('pf-image').addEventListener('change', onFile);
    }
    function onFile() {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (file.size > 1.5 * 1024 * 1024) {
        BP.toast('La imagen supera 1,5 MB. Usa una más liviana.', 'error');
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        pendingImage = String(reader.result);
        updatePreview(pendingImage);
      };
      reader.readAsDataURL(file);
    }
    fileInput.addEventListener('change', onFile);
    urlInput.addEventListener('input', function () {
      if (urlInput.value.trim()) {
        updatePreview(urlInput.value.trim());
      } else if (pendingImage) {
        updatePreview(pendingImage);
      } else if (product) {
        updatePreview(product.image);
      }
    });
    var form = dialog.querySelector('[data-product-form]');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var errBox = form.querySelector('[data-product-error]');
      var name = document.getElementById('pf-name').value.trim();
      var price = document.getElementById('pf-price').value;
      if (!name) {
        document.getElementById('pf-name').closest('.field').classList.add('is-invalid');
        if (errBox) {
          errBox.textContent = 'Completa el nombre del producto.';
          errBox.classList.add('is-visible');
        }
        return;
      }
      if (price === '' || Number(price) < 0) {
        document.getElementById('pf-price').closest('.field').classList.add('is-invalid');
        if (errBox) {
          errBox.textContent = 'Indica un precio válido.';
          errBox.classList.add('is-visible');
        }
        return;
      }
      if (errBox) errBox.classList.remove('is-visible');
      var data = {
        name: name,
        brand: document.getElementById('pf-brand').value.trim(),
        category: document.getElementById('pf-category').value,
        sku: document.getElementById('pf-sku').value.trim(),
        presentation: document.getElementById('pf-presentation').value.trim(),
        price: Math.round(Number(price)),
        listPrice: document.getElementById('pf-listprice').value ? Math.round(Number(document.getElementById('pf-listprice').value)) : undefined,
        stock: document.getElementById('pf-stock').value === '' ? 0 : Math.round(Number(document.getElementById('pf-stock').value)),
        minStock: document.getElementById('pf-minstock').value === '' ? 0 : Math.round(Number(document.getElementById('pf-minstock').value)),
        active: document.getElementById('pf-active').checked,
        requiresPrescription: document.getElementById('pf-rx').checked,
        featured: document.getElementById('pf-featured').checked,
        activeIngredient: document.getElementById('pf-activeingredient').value.trim(),
        registry: document.getElementById('pf-registry').value.trim(),
        shortDescription: document.getElementById('pf-short').value.trim(),
        description: document.getElementById('pf-description').value.trim(),
        indications: document.getElementById('pf-indications').value.trim(),
        dosage: document.getElementById('pf-dosage').value.trim(),
        warnings: document.getElementById('pf-warnings').value.trim(),
        tags: document.getElementById('pf-tags').value.split(',').map(function (t) { return t.trim(); }).filter(Boolean),
        image: pendingImage || urlInput.value.trim() || (product ? product.image : '')
      };
      var res = isNew ? BP.Store.createProduct(data) : BP.Store.updateProduct(product.id, data);
      if (!res.ok) {
        BP.toast(res.message, 'error');
        return;
      }
      BP.closeDialog(dialog);
      overlays.innerHTML = '';
      BP.toast(isNew ? 'Producto creado y publicado en el catálogo.' : 'Producto actualizado.', 'success');
      renderProducts();
    });
    BP.openDialog(dialog);
  }

  var inventoryState = { q: '', low: false };
  function initInventory() {
    var root = document.getElementById('admin-content');
    if (!root) return;
    var q = BP.getQuery();
    if (q.bajo === '1') inventoryState.low = true;
    rerender = renderInventory;
    renderInventory();
    var search = root.querySelector('[data-inv-search]');
    if (search) {
      search.addEventListener('input', BP.debounce(function () {
        inventoryState.q = search.value;
        renderInventory();
      }, 200));
    }
    var lowCheck = root.querySelector('[data-inv-low]');
    if (lowCheck) {
      lowCheck.addEventListener('change', function () {
        inventoryState.low = lowCheck.checked;
        renderInventory();
      });
    }
    root.addEventListener('click', function (ev) {
      var adj = ev.target.closest('[data-inv-adjust]');
      if (adj) {
        openStockModal(adj.getAttribute('data-inv-adjust'));
        return;
      }
      var sale = ev.target.closest('[data-inv-sale]');
      if (sale) {
        openSaleModal(sale.getAttribute('data-inv-sale'));
      }
    });
  }
  function renderInventory() {
    var root = document.getElementById('admin-content');
    var products = BP.Store.getProducts();
    if (inventoryState.q) {
      var needle = BP.normalize(inventoryState.q);
      products = products.filter(function (p) {
        return BP.normalize([p.name, p.sku, p.categoryName].join(' ')).indexOf(needle) !== -1;
      });
    }
    if (inventoryState.low) {
      products = products.filter(function (p) {
        return BP.Store.getAvailable(p) <= p.minStock;
      });
    }
    var totalStock = products.reduce(function (a, p) { return a + p.stock; }, 0);
    var totalReserved = products.reduce(function (a, p) { return a + p.reserved; }, 0);
    var outCount = products.filter(function (p) { return BP.Store.getAvailable(p) <= 0; }).length;
    var lowCount = products.filter(function (p) { return BP.Store.getAvailable(p) > 0 && BP.Store.getAvailable(p) <= p.minStock; }).length;
    var rows = products.length
      ? products
          .map(function (p) {
            var avail = BP.Store.getAvailable(p);
            var cls = avail <= 0 ? 'stock-indicator--out' : avail <= p.minStock ? 'stock-indicator--low' : 'stock-indicator--ok';
            return (
              '<tr>' +
              '<td>' + productCellHTML(p) + '</td>' +
              '<td><span class="cell-muted" style="font-family:var(--font-mono)">' + BP.escapeHtml(p.sku) + '</span></td>' +
              '<td><strong>' + p.stock + '</strong></td>' +
              '<td>' + (p.reserved ? '<span class="pill pill--info">' + p.reserved + '</span>' : '<span class="cell-muted">0</span>') + '</td>' +
              '<td><span class="stock-indicator ' + cls + '"><span class="dot"></span>' + avail + '</span></td>' +
              '<td><span class="cell-muted">mín. ' + p.minStock + '</span></td>' +
              '<td><div class="table-actions"><button class="btn btn--secondary btn--sm" data-inv-adjust="' + BP.escapeAttr(p.id) + '">' + BP.icon('sliders', 'icon--sm') + ' Ajustar</button><button class="btn btn--ghost btn--sm" data-inv-sale="' + BP.escapeAttr(p.id) + '">' + BP.icon('banknote', 'icon--sm') + ' Venta</button></div></td>' +
              '</tr>'
            );
          })
          .join('')
      : emptyRow(7, 'No hay productos que coincidan con los filtros.');
    var movements = BP.Store.getMovements().slice(0, 14);
    var movementRows = movements.length
      ? movements
          .map(function (m) {
            return (
              '<tr>' +
              '<td class="cell-muted">' + BP.formatDateTime(m.at) + '</td>' +
              '<td><span class="movement-type movement-type--' + BP.escapeAttr(m.type) + '">' + BP.escapeHtml(m.type.replace('_', ' ')) + '</span></td>' +
              '<td><span class="cell-strong">' + BP.escapeHtml(m.productName) + '</span></td>' +
              '<td>' + (m.qty > 0 ? '+' : '') + m.qty + '</td>' +
              '<td>' + (m.orderCode ? '<span class="cell-muted" style="font-family:var(--font-mono)">' + BP.escapeHtml(m.orderCode) + '</span>' : '<span class="cell-muted">—</span>') + '</td>' +
              '<td>' + BP.escapeHtml(m.user) + '</td>' +
              '<td class="cell-muted">' + m.stockBefore + ' → ' + m.stockAfter + '</td>' +
              '</tr>'
            );
          })
          .join('')
      : emptyRow(7, 'Aún no hay movimientos registrados.');
    root.innerHTML =
      '<div class="inventory-stats">' +
      '<div class="inventory-stat"><span class="inventory-stat__icon">' + BP.icon('package') + '</span><div><div class="inventory-stat__value">' + totalStock + '</div><div class="inventory-stat__label">Unidades en stock</div></div></div>' +
      '<div class="inventory-stat"><span class="inventory-stat__icon" style="background:var(--bp-info-bg);color:var(--bp-info)">' + BP.icon('clock') + '</span><div><div class="inventory-stat__value">' + totalReserved + '</div><div class="inventory-stat__label">Unidades reservadas</div></div></div>' +
      '<div class="inventory-stat"><span class="inventory-stat__icon" style="background:var(--bp-warning-bg);color:var(--bp-warning)">' + BP.icon('alert-triangle') + '</span><div><div class="inventory-stat__value">' + lowCount + '</div><div class="inventory-stat__label">Productos con stock bajo</div></div></div>' +
      '<div class="inventory-stat"><span class="inventory-stat__icon" style="background:var(--bp-danger-bg);color:var(--bp-danger)">' + BP.icon('x-circle') + '</span><div><div class="inventory-stat__value">' + outCount + '</div><div class="inventory-stat__label">Productos agotados</div></div></div>' +
      '</div>' +
      '<div class="admin-toolbar"><div class="input-group" style="width:280px"><span class="input-icon">' + BP.icon('search', 'icon--sm') + '</span><input class="input" type="search" placeholder="Buscar producto o SKU…" data-inv-search value="' + BP.escapeAttr(inventoryState.q) + '"></div><label class="checkbox" style="min-height:42px"><input type="checkbox" data-inv-low' + (inventoryState.low ? ' checked' : '') + '><span>Solo stock bajo o agotado</span></label><span class="admin-toolbar__spacer"></span><span class="pill">' + products.length + ' producto' + (products.length !== 1 ? 's' : '') + '</span></div>' +
      '<div class="admin-card"><div class="admin-card__header"><div><h2>Inventario</h2><p>Disponible = stock − reservado. Los cambios se reflejan al instante en el catálogo.</p></div></div><div class="admin-card__body admin-card__body--flush"><div class="table-wrap" style="border:0;border-radius:0"><table class="data-table"><thead><tr><th>Producto</th><th>SKU</th><th>Stock</th><th>Reservado</th><th>Disponible</th><th>Mínimo</th><th>Acciones</th></tr></thead><tbody>' + rows + '</tbody></table></div></div></div>' +
      '<div class="admin-card" style="margin-top:20px"><div class="admin-card__header"><div><h2>Historial de movimientos</h2><p>Reservas, ventas, ajustes y liberaciones con trazabilidad completa.</p></div></div><div class="admin-card__body admin-card__body--flush"><div class="table-wrap" style="border:0;border-radius:0"><table class="data-table"><thead><tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th>Cant.</th><th>Pedido</th><th>Usuario</th><th>Stock</th></tr></thead><tbody>' + movementRows + '</tbody></table></div></div></div>';
  }

  function openStockModal(productId) {
    var p = BP.Store.getProductById(productId);
    var overlays = document.getElementById('admin-overlays');
    if (!overlays || !p) return;
    overlays.innerHTML =
      '<dialog class="modal modal--sm" id="stock-modal">' +
      '<div class="modal__header"><div><h2>Ajustar existencias</h2><p>' + BP.escapeHtml(p.name) + ' · ' + BP.escapeHtml(p.presentation) + '</p></div><button class="icon-button" data-modal-close aria-label="Cerrar">' + BP.icon('close') + '</button></div>' +
      '<form data-stock-form novalidate><div class="modal__body">' +
      '<dl class="stock-preview"><div class="stock-preview__cell"><dt>Stock actual</dt><dd>' + p.stock + '</dd></div><div class="stock-preview__cell"><dt>Reservado</dt><dd>' + p.reserved + '</dd></div><div class="stock-preview__cell"><dt>Disponible</dt><dd>' + BP.Store.getAvailable(p) + '</dd></div></dl>' +
      '<div class="form-grid" style="margin-top:18px">' +
      '<div class="field"><label for="sm-type">Tipo de movimiento</label><select class="select" id="sm-type"><option value="entrada">Entrada de mercancía</option><option value="salida">Salida / merma</option><option value="ajuste">Conteo (nuevo stock)</option></select></div>' +
      '<div class="field"><label for="sm-qty" id="sm-qty-label">Cantidad</label><input class="input" id="sm-qty" type="number" min="0" step="1" value="5" placeholder="5"><span class="field__error">Indica una cantidad válida.</span></div>' +
      '<div class="field field--full"><label for="sm-reason">Motivo</label><input class="input" id="sm-reason" placeholder="Compra a proveedor, merma, vencimiento…"></div>' +
      '</div>' +
      '<dl class="stock-preview" style="margin-top:18px"><div class="stock-preview__cell is-new"><dt>Nuevo stock</dt><dd data-sm-preview>—</dd></div><div class="stock-preview__cell is-blocked" style="grid-column:span 2"><dt>Restricción</dt><dd data-sm-block style="font-family:var(--font-sans);font-size:0.74rem;font-weight:700;padding-top:6px">El stock no puede ser negativo ni menor que las reservas.</dd></div></dl>' +
      '<div class="form-error" data-stock-error role="alert"></div>' +
      '</div>' +
      '<div class="modal__footer"><button type="button" class="btn btn--secondary" data-modal-close>Cancelar</button><button type="submit" class="btn btn--primary" data-stock-save>' + BP.icon('save', 'icon--sm') + ' Guardar ajuste</button></div></form>' +
      '</dialog>';
    var dialog = document.getElementById('stock-modal');
    BP.initDialogClose(dialog);
    dialog.querySelectorAll('[data-modal-close]').forEach(function (b) {
      b.addEventListener('click', function () {
        BP.closeDialog(dialog);
        overlays.innerHTML = '';
      });
    });
    var typeSel = document.getElementById('sm-type');
    var qtyInput = document.getElementById('sm-qty');
    var qtyLabel = document.getElementById('sm-qty-label');
    var previewEl = dialog.querySelector('[data-sm-preview]');
    function compute() {
      var type = typeSel.value;
      var qty = Math.max(0, Math.round(Number(qtyInput.value) || 0));
      var next;
      qtyLabel.textContent = type === 'ajuste' ? 'Nuevo stock' : 'Cantidad';
      if (type === 'entrada') next = p.stock + qty;
      else if (type === 'salida') next = p.stock - qty;
      else next = qty;
      previewEl.textContent = String(next);
      var ok = next >= 0 && next >= p.reserved;
      previewEl.closest('.stock-preview__cell').style.opacity = ok ? '1' : '0.5';
      dialog.querySelector('[data-stock-save]').disabled = !ok;
      return { type: type, qty: qty, next: next, ok: ok };
    }
    typeSel.addEventListener('change', compute);
    qtyInput.addEventListener('input', compute);
    compute();
    var form = dialog.querySelector('[data-stock-form]');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var c = compute();
      if (!c.ok) {
        BP.toast('El nuevo stock no es válido: revisa la cantidad o las reservas.', 'error');
        return;
      }
      var res = BP.Store.adjustStock(p.id, { type: c.type, qty: c.qty, reason: document.getElementById('sm-reason').value.trim() });
      if (!res.ok) {
        BP.toast(res.message, 'error');
        return;
      }
      BP.closeDialog(dialog);
      overlays.innerHTML = '';
      BP.toast(res.message, 'success');
      renderInventory();
    });
    BP.openDialog(dialog);
  }

  function openSaleModal(productId) {
    var p = BP.Store.getProductById(productId);
    var overlays = document.getElementById('admin-overlays');
    if (!overlays || !p) return;
    overlays.innerHTML =
      '<dialog class="modal modal--sm" id="sale-modal">' +
      '<div class="modal__header"><div><h2>Registrar venta en mostrador</h2><p>' + BP.escapeHtml(p.name) + ' · stock disponible: ' + BP.Store.getAvailable(p) + '</p></div><button class="icon-button" data-modal-close aria-label="Cerrar">' + BP.icon('close') + '</button></div>' +
      '<form data-sale-form novalidate><div class="modal__body">' +
      '<div class="form-grid">' +
      '<div class="field"><label for="sa-qty">Cantidad vendida</label><input class="input" id="sa-qty" type="number" min="1" step="1" value="1" placeholder="1"><span class="field__error">Indica una cantidad mayor que cero.</span></div>' +
      '<div class="field"><label for="sa-reason">Motivo / nota</label><input class="input" id="sa-reason" placeholder="Venta en mostrador"></div>' +
      '</div>' +
      '<div class="alert alert--neutral" style="margin-top:16px">' + BP.icon('info') + '<span>La venta descuenta el stock de inmediato y queda registrada en el historial de movimientos.</span></div>' +
      '<div class="form-error" data-sale-error role="alert"></div>' +
      '</div>' +
      '<div class="modal__footer"><button type="button" class="btn btn--secondary" data-modal-close>Cancelar</button><button type="submit" class="btn btn--primary">' + BP.icon('banknote', 'icon--sm') + ' Registrar venta</button></div></form>' +
      '</dialog>';
    var dialog = document.getElementById('sale-modal');
    BP.initDialogClose(dialog);
    dialog.querySelectorAll('[data-modal-close]').forEach(function (b) {
      b.addEventListener('click', function () {
        BP.closeDialog(dialog);
        overlays.innerHTML = '';
      });
    });
    dialog.querySelector('[data-sale-form]').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var qty = Math.round(Number(document.getElementById('sa-qty').value) || 0);
      var res = BP.Store.registerStockSale(p.id, qty, document.getElementById('sa-reason').value.trim());
      if (!res.ok) {
        BP.toast(res.message, 'error');
        return;
      }
      BP.closeDialog(dialog);
      overlays.innerHTML = '';
      BP.toast(res.message, 'success');
      renderInventory();
    });
    BP.openDialog(dialog);
  }

  var orderState = { q: '', status: '' };
  function initOrders() {
    var root = document.getElementById('admin-content');
    if (!root) return;
    var q = BP.getQuery();
    if (q.codigo) {
      setTimeout(function () {
        openOrderDrawer(q.codigo);
      }, 200);
    }
    rerender = renderOrders;
    renderOrders();
    var search = root.querySelector('[data-orders-search]');
    if (search) {
      search.addEventListener('input', BP.debounce(function () {
        orderState.q = search.value;
        renderOrders();
      }, 200));
    }
    var statusSel = root.querySelector('[data-orders-status]');
    if (statusSel) {
      statusSel.addEventListener('change', function () {
        orderState.status = statusSel.value;
        renderOrders();
      });
    }
    root.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-order-open]');
      if (btn) openOrderDrawer(btn.getAttribute('data-order-open'));
    });
  }
  function renderOrders() {
    var root = document.getElementById('admin-content');
    var orders = BP.Store.getOrders();
    if (orderState.q) {
      var needle = BP.normalize(orderState.q);
      orders = orders.filter(function (o) {
        return BP.normalize([o.code, o.customer.name].join(' ')).indexOf(needle) !== -1;
      });
    }
    if (orderState.status) orders = orders.filter(function (o) { return o.status === orderState.status; });
    var statusOptions = Object.keys(BP.Store.STATUS_LABELS)
      .map(function (k) {
        return '<option value="' + k + '"' + (orderState.status === k ? ' selected' : '') + '>' + BP.Store.STATUS_LABELS[k] + '</option>';
      })
      .join('');
    var rows = orders.length
      ? orders
          .map(function (o) {
            return (
              '<tr>' +
              '<td><span class="cell-strong" style="font-family:var(--font-mono);font-size:0.72rem">' + BP.escapeHtml(o.code) + '</span></td>' +
              '<td><div class="cell-strong">' + BP.escapeHtml(o.customer.name) + '</div><div class="cell-muted">' + (o.customer.delivery === 'domicilio' ? 'Domicilio' : 'Recoger en tienda') + '</div></td>' +
              '<td>' + o.items.length + ' producto' + (o.items.length !== 1 ? 's' : '') + '</td>' +
              '<td><strong>' + BP.formatCOP(o.total) + '</strong></td>' +
              '<td>' + statusBadgeHTML(o.status) + '</td>' +
              '<td class="cell-muted">' + BP.formatDateTime(o.createdAt) + '</td>' +
              '<td><button class="btn btn--secondary btn--sm" data-order-open="' + BP.escapeAttr(o.code) + '">Ver detalle</button></td>' +
              '</tr>'
            );
          })
          .join('')
      : emptyRow(7, 'No hay pedidos que coincidan con los filtros.');
    root.innerHTML =
      '<div class="admin-toolbar"><div class="input-group" style="width:300px"><span class="input-icon">' + BP.icon('search', 'icon--sm') + '</span><input class="input" type="search" placeholder="Buscar por código o cliente…" data-orders-search value="' + BP.escapeAttr(orderState.q) + '"></div><select class="select" data-orders-status aria-label="Filtrar por estado"><option value="">Todos los estados</option>' + statusOptions + '</select><span class="admin-toolbar__spacer"></span><span class="pill">' + orders.length + ' pedido' + (orders.length !== 1 ? 's' : '') + '</span></div>' +
      '<div class="admin-card"><div class="admin-card__body admin-card__body--flush"><div class="table-wrap" style="border:0;border-radius:0"><table class="data-table"><thead><tr><th>Pedido</th><th>Cliente</th><th>Productos</th><th>Total</th><th>Estado</th><th>Fecha</th><th>Acciones</th></tr></thead><tbody>' + rows + '</tbody></table></div></div></div>' +
      '';
  }

  function openOrderDrawer(code) {
    var order = BP.Store.getOrderByCode(code);
    var overlays = document.getElementById('admin-overlays');
    if (!overlays || !order) return;
    var timeline = order.timeline
      .map(function (t) {
        return (
          '<div class="timeline-item is-done"><span class="timeline-item__dot">' + BP.icon(t.status === 'cancelado' ? 'x' : 'check', 'icon--sm') + '</span><div><div class="timeline-item__title">' + BP.Store.statusLabel(t.status) + '</div><div class="timeline-item__date">' + BP.formatDateTime(t.at) + '</div><div class="timeline-item__note">' + BP.escapeHtml(t.note) + '</div></div></div>'
        );
      })
      .join('');
    var items = order.items
      .map(function (it) {
        var p = BP.Store.getProductById(it.productId);
        return (
          '<div class="order-detail-item">' +
          '<img class="order-detail-item__image" src="' + BP.asset(p ? p.image : 'img/products/placeholder.webp') + '" alt="">' +
          '<div><div class="order-detail-item__name">' + BP.escapeHtml(it.name) + '</div><div class="order-detail-item__meta">' + it.qty + ' × ' + BP.escapeHtml(it.presentation) + (it.requiresPrescription ? ' · Fórmula médica' : '') + '</div></div>' +
          '<span class="order-detail-item__price">' + BP.formatCOP(it.subtotal) + '</span>' +
          '</div>'
        );
      })
      .join('');
    var actions = '';
    if (order.status === 'pendiente_envio') {
      actions = '<button class="btn btn--primary btn--sm" data-order-action="sent">' + BP.icon('send', 'icon--sm') + ' Marcar como enviado</button><button class="btn btn--danger btn--sm" data-order-action="cancel">' + BP.icon('x', 'icon--sm') + ' Cancelar pedido</button>';
    } else if (order.status === 'enviado') {
      actions = '<button class="btn btn--primary btn--sm" data-order-action="confirm">' + BP.icon('check', 'icon--sm') + ' Confirmar venta</button><button class="btn btn--danger btn--sm" data-order-action="cancel">' + BP.icon('x', 'icon--sm') + ' Cancelar pedido</button>';
    } else if (order.status === 'confirmado') {
      actions = '<button class="btn btn--primary btn--sm" data-order-action="preparando">' + BP.icon('package', 'icon--sm') + ' Pasar a preparación</button><button class="btn btn--danger btn--sm" data-order-action="cancel">' + BP.icon('x', 'icon--sm') + ' Cancelar (devolver stock)</button>';
    } else if (order.status === 'preparando') {
      actions = '<button class="btn btn--primary btn--sm" data-order-action="en_ruta">' + BP.icon('truck', 'icon--sm') + ' Marcar en camino</button><button class="btn btn--danger btn--sm" data-order-action="cancel">' + BP.icon('x', 'icon--sm') + ' Cancelar (devolver stock)</button>';
    } else if (order.status === 'en_ruta') {
      actions = '<button class="btn btn--primary btn--sm" data-order-action="entregado">' + BP.icon('check-circle', 'icon--sm') + ' Marcar entregado</button><button class="btn btn--danger btn--sm" data-order-action="cancel">' + BP.icon('x', 'icon--sm') + ' Cancelar (devolver stock)</button>';
    } else if (order.status === 'expirado') {
      actions = '<span class="pill pill--danger">La reserva de este pedido venció y el stock fue liberado.</span>';
    } else if (order.status === 'cancelado') {
      actions = '<span class="pill">Este pedido fue cancelado. El stock fue devuelto o liberado.</span>';
    } else {
      actions = '<span class="pill pill--green">Pedido completado.</span>';
    }
    overlays.innerHTML =
      '<dialog class="drawer drawer--wide order-drawer" id="order-drawer">' +
      '<div class="drawer__header"><div><h2>' + BP.escapeHtml(order.code) + '</h2>' + statusBadgeHTML(order.status) + '</div><button class="icon-button" data-drawer-close aria-label="Cerrar">' + BP.icon('close') + '</button></div>' +
      '<div class="drawer__body">' +
      '<section class="order-detail-section"><h3>Cliente y entrega</h3><dl class="order-detail-grid">' +
      '<div class="order-detail-cell"><dt>Cliente</dt><dd>' + BP.escapeHtml(order.customer.name) + '</dd></div>' +
      '<div class="order-detail-cell"><dt>Teléfono</dt><dd>' + BP.escapeHtml(BP.formatPhoneDisplay(order.customer.phone)) + '</dd></div>' +
      '<div class="order-detail-cell"><dt>Entrega</dt><dd>' + (order.customer.delivery === 'domicilio' ? 'Domicilio — ' + BP.escapeHtml(order.customer.address) + ', ' + BP.escapeHtml(order.customer.neighborhood) : 'Recoger en la droguería') + '</dd></div>' +
      '<div class="order-detail-cell"><dt>Pago</dt><dd>' + BP.escapeHtml(BP.Store.PAYMENT_LABELS[order.customer.payment] || order.customer.payment) + '</dd></div>' +
      '</dl></section>' +
      '<section class="order-detail-section"><h3>Productos</h3><div class="order-detail-items">' + items + '</div></section>' +
      '<section class="order-detail-section"><h3>Totales</h3><div class="cart-totals">' +
      '<div class="cart-total-row"><span>Subtotal</span><strong>' + BP.formatCOP(order.subtotal) + '</strong></div>' +
      '<div class="cart-total-row"><span>Domicilio</span><strong>' + (order.deliveryFee === 0 ? 'Gratis' : BP.formatCOP(order.deliveryFee)) + '</strong></div>' +
      '<div class="cart-total-row cart-total-row--grand"><span>Total</span><strong>' + BP.formatCOP(order.total) + '</strong></div>' +
      '</div></section>' +
      '<section class="order-detail-section"><h3>Mensaje de WhatsApp</h3>' + BP.messagePreviewHTML(order) + '<div class="order-actions" style="margin-top:10px"><a class="btn btn--secondary btn--sm" href="' + BP.escapeAttr(order.whatsappUrl) + '" target="_blank" rel="noopener">' + BP.icon('whatsapp') + ' Abrir WhatsApp</a><button class="btn btn--ghost btn--sm" data-copy-order-message>' + BP.icon('copy', 'icon--sm') + ' Copiar mensaje</button></div></section>' +
      '<section class="order-detail-section"><h3>Historial</h3><div class="timeline">' + timeline + '</div></section>' +
      '</div>' +
      '<div class="drawer__footer"><div class="order-status-actions" style="border:0;background:transparent;padding:0">' + actions + '</div></div>' +
      '</dialog>';
    var dialog = document.getElementById('order-drawer');
    BP.initDialogClose(dialog);
    dialog.querySelector('[data-drawer-close]').addEventListener('click', function () {
      BP.closeDialog(dialog);
      overlays.innerHTML = '';
    });
    var copyBtn = dialog.querySelector('[data-copy-order-message]');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        BP.copyText(order.message).then(function () {
          BP.toast('Mensaje del pedido copiado.', 'success');
        });
      });
    }
    dialog.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-order-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-order-action');
      if (action === 'sent') {
        var r = BP.Store.markOrderSent(order.code);
        if (r.ok) {
          BP.toast('Pedido marcado como enviado.', 'success');
          BP.closeDialog(dialog);
          overlays.innerHTML = '';
          renderOrders();
        } else BP.toast(r.message, 'error');
      } else if (action === 'confirm') {
        BP.confirmDialog({
          title: 'Confirmar la venta',
          message: 'Se descontará el stock y se liberará la reserva de este pedido. ¿Continuar?',
          confirmText: 'Confirmar venta'
        }).then(function (yes) {
          if (!yes) return;
          var r = BP.Store.confirmOrder(order.code);
          if (r.ok) {
            BP.toast('Venta confirmada. Stock actualizado.', 'success');
            BP.closeDialog(dialog);
            overlays.innerHTML = '';
            renderOrders();
          } else BP.toast(r.message, 'error');
        });
      } else if (action === 'cancel') {
        BP.confirmDialog({
          title: 'Cancelar el pedido',
          message: order.status === 'confirmado' || order.status === 'preparando' || order.status === 'en_ruta'
            ? 'El stock vendido será devuelto al inventario. ¿Cancelar este pedido?'
            : 'La reserva de stock será liberada. ¿Cancelar este pedido?',
          confirmText: 'Cancelar pedido',
          danger: true
        }).then(function (yes) {
          if (!yes) return;
          var r = BP.Store.cancelOrder(order.code, 'Cancelado desde el panel administrativo.');
          if (r.ok) {
            BP.toast('Pedido cancelado y stock actualizado.', 'success');
            BP.closeDialog(dialog);
            overlays.innerHTML = '';
            renderOrders();
          } else BP.toast(r.message, 'error');
        });
      } else if (action === 'preparando' || action === 'en_ruta' || action === 'entregado') {
        var r = BP.Store.advanceOrder(order.code, action);
        if (r.ok) {
          BP.toast('Pedido actualizado a ' + BP.Store.statusLabel(action) + '.', 'success');
          BP.closeDialog(dialog);
          overlays.innerHTML = '';
          renderOrders();
        } else BP.toast(r.message, 'error');
      }
    });
    BP.openDialog(dialog);
  }

  function initSettings() {
    var root = document.getElementById('admin-content');
    if (!root) return;
    renderSettings();
    var form = document.querySelector('[data-settings-form]');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var whatsapp = form.elements.whatsapp.value.replace(/\D/g, '');
        if (!/^\d{10,12}$/.test(whatsapp)) {
          BP.toast('El número de WhatsApp debe tener entre 10 y 12 dígitos con indicativo de país.', 'error');
          form.elements.whatsapp.focus();
          return;
        }
        var res = BP.Store.updateSettings({
          storeName: form.elements.storeName.value.trim(),
          shortName: form.elements.shortName.value.trim(),
          tagline: form.elements.tagline.value.trim(),
          whatsapp: whatsapp,
          whatsappDisplay: form.elements.whatsappDisplay.value.trim(),
          phone: form.elements.phone.value.trim(),
          phoneDisplay: form.elements.phoneDisplay.value.trim(),
          email: form.elements.email.value.trim(),
          address: form.elements.address.value.trim(),
          city: form.elements.city.value.trim(),
          hours: form.elements.hours.value.trim(),
          deliveryFee: Math.max(0, Math.round(Number(form.elements.deliveryFee.value) || 0)),
          freeShippingThreshold: Math.max(0, Math.round(Number(form.elements.freeShippingThreshold.value) || 0)),
          reservationMinutes: BP.clamp(Math.round(Number(form.elements.reservationMinutes.value) || 30), 5, 240),
          announcement: form.elements.announcement.value.trim(),
          admin: { name: form.elements.adminName.value.trim(), email: form.elements.adminEmail.value.trim() }
        });
        if (res.ok) {
          BP.toast('Configuración guardada. El sitio y los mensajes usan los nuevos datos.', 'success');
          renderSettings();
        }
      });
    }
    var resetBtn = document.querySelector('[data-reset-sistema]');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        BP.confirmDialog({
          title: 'Restablecer datos',
          message: 'Se restaurarán los 24 productos, los pedidos, los movimientos y la configuración inicial. Tu sesión permanecerá abierta. Esta acción no se puede deshacer.',
          confirmText: 'Restablecer datos',
          danger: true
        }).then(function (yes) {
          if (!yes) return;
          BP.Store.resetSistema();
          BP.Store.clearCart();
          BP.Store.clearCheckoutDraft();
          BP.toast('Datos restablecidos.', 'success');
          renderSettings();
        });
      });
    }
    var exportBtn = document.querySelector('[data-export-json]');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var data = BP.Store.exportData();
        BP.downloadText('bienestar-plus-datos-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(data, null, 2), 'application/json');
        BP.toast('Exportación descargada.', 'success');
      });
    }
    var importInput = document.querySelector('[data-import-json]');
    if (importInput) {
      importInput.addEventListener('change', function () {
        var file = importInput.files && importInput.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var payload = JSON.parse(String(reader.result));
            var res = BP.Store.importData(payload);
            if (res.ok) {
              BP.toast('Datos importados correctamente.', 'success');
              renderSettings();
            } else {
              BP.toast(res.message, 'error');
            }
          } catch (e) {
            BP.toast('El archivo no es un JSON válido.', 'error');
          }
          importInput.value = '';
        };
        reader.readAsText(file);
      });
    }
  }
  function renderSettings() {
    var s = BP.Store.getSettings();
    var root = document.getElementById('admin-content');
    root.innerHTML =
      '<form class="settings-layout" data-settings-form novalidate>' +
      '<div class="admin-card"><div class="admin-card__header"><div><h2>Datos de la droguería</h2><p>Se usan en el sitio público, el checkout y el mensaje de WhatsApp.</p></div></div><div class="admin-card__body"><div class="form-grid">' +
      '<div class="field"><label for="st-storeName">Nombre de la tienda</label><input class="input" id="st-storeName" name="storeName" value="' + BP.escapeAttr(s.storeName) + '"></div>' +
      '<div class="field"><label for="st-shortName">Nombre corto</label><input class="input" id="st-shortName" name="shortName" value="' + BP.escapeAttr(s.shortName) + '"></div>' +
      '<div class="field field--full"><label for="st-tagline">Eslogan</label><input class="input" id="st-tagline" name="tagline" value="' + BP.escapeAttr(s.tagline) + '"></div>' +
      '<div class="field"><label for="st-whatsapp">WhatsApp (solo dígitos, con indicativo)</label><input class="input" id="st-whatsapp" name="whatsapp" value="' + BP.escapeAttr(s.whatsapp) + '" inputmode="tel"><span class="field__hint">Ejemplo: 573000000000</span></div>' +
      '<div class="field"><label for="st-whatsappDisplay">WhatsApp (para mostrar)</label><input class="input" id="st-whatsappDisplay" name="whatsappDisplay" value="' + BP.escapeAttr(s.whatsappDisplay) + '"></div>' +
      '<div class="field"><label for="st-phone">Teléfono fijo</label><input class="input" id="st-phone" name="phone" value="' + BP.escapeAttr(s.phone) + '"></div>' +
      '<div class="field"><label for="st-phoneDisplay">Teléfono (para mostrar)</label><input class="input" id="st-phoneDisplay" name="phoneDisplay" value="' + BP.escapeAttr(s.phoneDisplay) + '"></div>' +
      '<div class="field"><label for="st-email">Correo</label><input class="input" id="st-email" name="email" type="email" value="' + BP.escapeAttr(s.email) + '"></div>' +
      '<div class="field"><label for="st-city">Ciudad</label><input class="input" id="st-city" name="city" value="' + BP.escapeAttr(s.city) + '"></div>' +
      '<div class="field field--full"><label for="st-address">Dirección</label><input class="input" id="st-address" name="address" value="' + BP.escapeAttr(s.address) + '"></div>' +
      '<div class="field field--full"><label for="st-hours">Horarios</label><input class="input" id="st-hours" name="hours" value="' + BP.escapeAttr(s.hours) + '"></div>' +
      '<div class="field field--full"><label for="st-announcement">Anuncio del sitio</label><input class="input" id="st-announcement" name="announcement" value="' + BP.escapeAttr(s.announcement) + '"></div>' +
      '<div class="field-group-title">Domicilio</div>' +
      '<div class="field"><label for="st-deliveryFee">Costo del domicilio (COP)</label><input class="input" id="st-deliveryFee" name="deliveryFee" type="number" min="0" value="' + s.deliveryFee + '"></div>' +
      '<div class="field"><label for="st-freeShippingThreshold">Envío gratis desde (COP)</label><input class="input" id="st-freeShippingThreshold" name="freeShippingThreshold" type="number" min="0" value="' + s.freeShippingThreshold + '"></div>' +
      '<div class="field"><label for="st-reservationMinutes">Reserva de stock (minutos)</label><input class="input" id="st-reservationMinutes" name="reservationMinutes" type="number" min="5" max="240" value="' + s.reservationMinutes + '"></div>' +
      '<div class="field-group-title">Perfil del administrador</div>' +
      '<div class="field"><label for="st-adminName">Nombre</label><input class="input" id="st-adminName" name="adminName" value="' + BP.escapeAttr(s.admin.name) + '"></div>' +
      '<div class="field"><label for="st-adminEmail">Correo de acceso</label><input class="input" id="st-adminEmail" name="adminEmail" type="email" value="' + BP.escapeAttr(s.admin.email) + '"></div>' +
      '</div>' +
      '<div class="checkout-actions" style="margin-top:22px"><span class="muted text-xs">' + BP.icon('info', 'icon--sm') + '</span><button type="submit" class="btn btn--primary btn--lg">' + BP.icon('save', 'icon--sm') + ' Guardar configuración</button></div>' +
      '</div>' +
      '<div class="admin-card"><div class="admin-card__header"><div><h2>Vista previa</h2><p>Así verán los clientes los datos de contacto.</p></div></div><div class="admin-card__body"><div class="settings-preview">' +
      '<div class="settings-preview__item">' + BP.icon('whatsapp') + '<div><strong>' + BP.escapeHtml(s.whatsappDisplay) + '</strong><span>WhatsApp de pedidos</span></div></div>' +
      '<div class="settings-preview__item">' + BP.icon('phone') + '<div><strong>' + BP.escapeHtml(s.phoneDisplay) + '</strong><span>Teléfono fijo</span></div></div>' +
      '<div class="settings-preview__item">' + BP.icon('map-pin') + '<div><strong>' + BP.escapeHtml(s.address) + '</strong><span>' + BP.escapeHtml(s.city) + '</span></div></div>' +
      '<div class="settings-preview__item">' + BP.icon('clock') + '<div><strong>' + BP.escapeHtml(s.hours) + '</strong><span>Horario de atención</span></div></div>' +
      '<div class="settings-preview__item">' + BP.icon('truck') + '<div><strong>' + BP.formatCOP(s.deliveryFee) + ' · gratis desde ' + BP.formatCOP(s.freeShippingThreshold) + '</strong><span>Reglas de domicilio</span></div></div>' +
      '</div></div>' +
      '<div class="admin-card__header" style="border-top:1px solid var(--bp-border)"><div><h2>Estado del sistema</h2></div></div>' +
      '<div class="admin-card__body"><dl class="stock-preview"><div class="stock-preview__cell"><dt>Productos</dt><dd>' + BP.Store.getProducts().length + '</dd></div><div class="stock-preview__cell"><dt>Pedidos</dt><dd>' + BP.Store.getOrders().length + '</dd></div><div class="stock-preview__cell"><dt>Movimientos</dt><dd>' + BP.Store.getMovements().length + '</dd></div></dl></div>' +
      '</div>' +
      '</div>' +
      '<div class="stack">' +
      '<div class="admin-card"><div class="admin-card__header"><div><h2>Exportar / importar</h2><p>Respalda o restaura los datos del sistema.</p></div></div><div class="admin-card__body stack">' +
      '<button type="button" class="btn btn--secondary" data-export-json>' + BP.icon('download', 'icon--sm') + ' Exportar datos (JSON)</button>' +
      '<label class="btn btn--secondary" style="cursor:pointer">' + BP.icon('upload', 'icon--sm') + ' Importar datos (JSON)<input type="file" accept="application/json,.json" data-import-json hidden></label>' +
      '</div></div>' +
      '<div class="danger-zone"><h3>' + BP.icon('alert-triangle', 'icon--sm') + ' Zona de peligro</h3><p>Restaura el catálogo, los pedidos y los movimientos al estado inicial.</p><button type="button" class="btn btn--danger" data-reset-sistema>' + BP.icon('refresh', 'icon--sm') + ' Restablecer datos</button></div>' +
      '</div>' +
      '</form>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    BP.initCommon();
    var p = page();
    if (p === 'admin-login') {
      initLogin();
    } else {
      if (!requireAdmin()) return;
      initAdminShell();
      if (p === 'admin-panel') initDashboard();
      else if (p === 'admin-products') initProducts();
      else if (p === 'admin-inventory') initInventory();
      else if (p === 'admin-orders') initOrders();
      else if (p === 'admin-settings') initSettings();
    }
    document.addEventListener('bp:scene-action', function (ev) {
      var action = ev.detail || {};
      if (action.type === 'openProductModal') {
        setTimeout(function () {
          openProductModal(action.productId);
        }, 250);
      } else if (action.type === 'openStockModal') {
        setTimeout(function () {
          openStockModal(action.productId);
        }, 250);
      } else if (action.type === 'openOrderDrawer') {
        setTimeout(function () {
          openOrderDrawer(action.orderCode);
        }, 250);
      }
    });
  });
})();
