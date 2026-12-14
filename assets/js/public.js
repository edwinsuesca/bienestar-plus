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

  function renderHome() {
    var collage = document.querySelector('[data-hero-collage]');
    if (collage) {
      var ids = [
        { id: 'P01', cls: 'hero-product--main', r: -2 },
        { id: 'P05', cls: 'hero-product--one', r: -7 },
        { id: 'P09', cls: 'hero-product--two', r: 5 },
        { id: 'P17', cls: 'hero-product--three', r: 4 },
        { id: 'P21', cls: 'hero-product--four', r: -4 }
      ];
      collage.innerHTML =
        '<div class="hero-collage__halo hero-collage__halo--coral"></div><div class="hero-collage__halo"></div>' +
        ids
          .map(function (entry) {
            var p = BP.Store.getProductById(entry.id);
            if (!p) return '';
            return (
              '<a class="hero-product ' + entry.cls + '" href="' + BP.url('producto/' + p.slug + '/index.html') + '" style="--tile:' + BP.escapeAttr(p.tint) + ';--r:' + entry.r + 'deg">' +
              '<span class="hero-product__media"><img src="' + BP.asset(p.image) + '" alt="' + BP.escapeAttr(p.imageAlt || p.name) + '" loading="eager" decoding="async"></span>' +
              '<span class="hero-product__name">' + BP.escapeHtml(p.name) + '</span>' +
              '<span class="hero-product__price">' + BP.formatCOP(p.price) + '</span>' +
              '</a>'
            );
          })
          .join('') +
        '<span class="hero-float hero-float--one"><span class="dot"></span> Disponible ahora</span>' +
        '<span class="hero-float hero-float--two">' + BP.icon('truck') + ' Domicilio en Tunja</span>';
    }

    var catGrid = document.querySelector('[data-category-grid]');
    if (catGrid) {
      var cats = BP.Store.getCategories();
      catGrid.innerHTML = cats
        .map(function (c) {
          var count = BP.Store.getProducts().filter(function (p) {
            return p.active && p.category === c.id;
          }).length;
          var sample = BP.Store.getProducts().find(function (p) {
            return p.category === c.id;
          });
          return (
            '<a class="category-card" href="' + BP.url('catalogo/index.html') + '?categoria=' + encodeURIComponent(c.id) + '" style="--tile:' + BP.escapeAttr(c.tint) + ';--tile-ink:' + BP.escapeAttr(c.color) + '">' +
            '<span class="category-card__icon">' + BP.icon(c.icon) + '</span>' +
            '<span class="category-card__body"><span class="category-card__name">' + BP.escapeHtml(c.name) + '</span>' +
            '<span class="category-card__count">' + count + ' producto' + (count !== 1 ? 's' : '') + '</span></span>' +
            (sample ? '<img class="category-card__watermark" src="' + BP.asset(sample.image) + '" alt="" loading="lazy">' : '') +
            '<span class="category-card__arrow">' + BP.icon('arrow-right', 'icon--lg') + '</span>' +
            '</a>'
          );
        })
        .join('');
    }

    var featuredGrid = document.querySelector('[data-featured-grid]');
    if (featuredGrid) {
      var featured = BP.Store.getProducts().filter(function (p) {
        return p.active && p.featured;
      });
      if (featured.length < 8) {
        BP.Store.getProducts()
          .filter(function (p) {
            return p.active && !p.featured;
          })
          .forEach(function (p) {
            if (featured.length < 8) featured.push(p);
          });
      }
      featuredGrid.innerHTML = BP.productGridHTML(featured.slice(0, 8));
    }

    var heroSearch = document.querySelector('[data-hero-search]');
    if (heroSearch) {
      heroSearch.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var q = heroSearch.querySelector('input').value.trim();
        window.location.href = BP.url('catalogo/index.html') + (q ? '?q=' + encodeURIComponent(q) : '');
      });
    }
  }

  function catalogState() {
    var q = BP.getQuery();
    return {
      q: q.q || '',
      category: q.categoria || '',
      available: q.disponible === '1',
      min: q.min ? Number(q.min) : '',
      max: q.max ? Number(q.max) : '',
      order: q.orden || 'relevancia'
    };
  }

  function filterCatalog(state) {
    var products = BP.Store.getProducts().filter(function (p) {
      return p.active;
    });
    if (state.q) {
      var needle = BP.normalize(state.q);
      var terms = needle.split(' ').filter(Boolean);
      products = products.filter(function (p) {
        var haystack = BP.normalize(
          [p.name, p.fullName, p.brand, p.activeIngredient, p.presentation, p.categoryName, (p.tags || []).join(' ')].join(' ')
        );
        return terms.every(function (t) {
          return haystack.indexOf(t) !== -1;
        });
      });
    }
    if (state.category) {
      products = products.filter(function (p) {
        return p.category === state.category;
      });
    }
    if (state.available) {
      products = products.filter(function (p) {
        return BP.Store.getAvailable(p) > 0;
      });
    }
    if (state.min !== '' && !isNaN(state.min)) {
      products = products.filter(function (p) {
        return p.price >= Number(state.min);
      });
    }
    if (state.max !== '' && !isNaN(state.max)) {
      products = products.filter(function (p) {
        return p.price <= Number(state.max);
      });
    }
    if (state.order === 'menor-precio') products.sort(function (a, b) { return a.price - b.price; });
    else if (state.order === 'mayor-precio') products.sort(function (a, b) { return b.price - a.price; });
    else if (state.order === 'nombre') products.sort(function (a, b) { return a.name.localeCompare(b.name, 'es'); });
    return products;
  }

  function renderCatalog() {
    var state = catalogState();
    var results = filterCatalog(state);
    var grid = document.querySelector('[data-product-grid]');
    if (grid) grid.innerHTML = BP.productGridHTML(results);
    var countEl = document.querySelector('[data-results-count]');
    if (countEl) {
      countEl.innerHTML =
        '<strong>' + results.length + '</strong> producto' + (results.length !== 1 ? 's' : '') + (state.q ? ' para “' + BP.escapeHtml(state.q) + '”' : '');
    }
    var chips = [];
    if (state.q) chips.push({ key: 'q', label: 'Buscar: ' + state.q });
    if (state.category) {
      var cat = BP.Store.getCategory(state.category);
      chips.push({ key: 'categoria', label: (cat ? cat.name : state.category) });
    }
    if (state.available) chips.push({ key: 'disponible', label: 'Solo disponibles' });
    if (state.min !== '' && !isNaN(state.min)) chips.push({ key: 'min', label: 'Desde ' + BP.formatCOP(state.min) });
    if (state.max !== '' && !isNaN(state.max)) chips.push({ key: 'max', label: 'Hasta ' + BP.formatCOP(state.max) });
    var chipsEl = document.querySelector('[data-active-filters]');
    if (chipsEl) {
      chipsEl.innerHTML = chips
        .map(function (c) {
          return '<button class="chip chip--active chip--button" data-chip-remove="' + c.key + '">' + BP.escapeHtml(c.label) + '<span class="chip__remove">' + BP.icon('close', 'icon--sm') + '</span></button>';
        })
        .join('');
    }
    var searchInput = document.querySelector('#catalog-search');
    if (searchInput && document.activeElement !== searchInput) searchInput.value = state.q;
    var searchWrap = searchInput ? searchInput.closest('.catalog-search') : null;
    if (searchWrap) searchWrap.classList.toggle('has-value', !!state.q);
    var availInput = document.querySelector('[data-availability]');
    if (availInput) availInput.checked = state.available;
    var minInput = document.querySelector('[data-price-min]');
    var maxInput = document.querySelector('[data-price-max]');
    if (minInput && document.activeElement !== minInput) minInput.value = state.min;
    if (maxInput && document.activeElement !== maxInput) maxInput.value = state.max;
    var sortInput = document.querySelector('#catalog-sort');
    if (sortInput) sortInput.value = state.order;
    document.querySelectorAll('[data-category-filter]').forEach(function (el) {
      el.checked = el.getAttribute('data-category-filter') === state.category;
    });
  }

  function initCatalog() {
    renderCatalog();
    rerender = renderCatalog;
    var state = catalogState();

    var searchInput = document.querySelector('#catalog-search');
    if (searchInput) {
      var onSearch = BP.debounce(function () {
        var s = catalogState();
        s.q = searchInput.value.trim();
        s.category = state.category;
        BP.setQuery(cleanQuery(s));
        renderCatalog();
      }, 250);
      searchInput.addEventListener('input', onSearch);
    }
    document.querySelectorAll('[data-category-filter]').forEach(function (el) {
      el.addEventListener('change', function () {
        var s = catalogState();
        s.category = el.checked ? el.getAttribute('data-category-filter') : '';
        BP.setQuery(cleanQuery(s));
        renderCatalog();
      });
    });
    var availInput = document.querySelector('[data-availability]');
    if (availInput) {
      availInput.addEventListener('change', function () {
        var s = catalogState();
        s.available = availInput.checked;
        BP.setQuery(cleanQuery(s));
        renderCatalog();
      });
    }
    var minInput = document.querySelector('[data-price-min]');
    var maxInput = document.querySelector('[data-price-max]');
    var applyPrice = BP.debounce(function () {
      var s = catalogState();
      s.min = minInput.value;
      s.max = maxInput.value;
      BP.setQuery(cleanQuery(s));
      renderCatalog();
    }, 400);
    if (minInput) minInput.addEventListener('input', applyPrice);
    if (maxInput) maxInput.addEventListener('input', applyPrice);
    var sortInput = document.querySelector('#catalog-sort');
    if (sortInput) {
      sortInput.addEventListener('change', function () {
        var s = catalogState();
        s.order = sortInput.value;
        BP.setQuery(cleanQuery(s));
        renderCatalog();
      });
    }
    var chipsEl = document.querySelector('[data-active-filters]');
    if (chipsEl) {
      BP.delegate(chipsEl, 'click', '[data-chip-remove]', function (ev, el) {
        var key = el.getAttribute('data-chip-remove');
        var s = catalogState();
        if (key === 'q') s.q = '';
        else if (key === 'categoria') s.category = '';
        else if (key === 'disponible') s.available = false;
        else if (key === 'min') s.min = '';
        else if (key === 'max') s.max = '';
        BP.setQuery(cleanQuery(s));
        renderCatalog();
      });
    }
    var clearBtn = document.querySelector('[data-clear-filters]');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        BP.setQuery({});
        renderCatalog();
      });
    }
    var toggleBtn = document.querySelector('[data-toggle-filters]');
    var filtersPanel = document.querySelector('.catalog-filters');
    var backdrop = document.querySelector('[data-filters-backdrop]');
    function closeFilters() {
      if (filtersPanel) filtersPanel.classList.remove('is-open');
      if (backdrop) backdrop.classList.remove('is-open');
      document.body.classList.remove('dialog-open');
    }
    if (toggleBtn && filtersPanel) {
      toggleBtn.addEventListener('click', function () {
        var open = filtersPanel.classList.toggle('is-open');
        if (backdrop) backdrop.classList.toggle('is-open', open);
        document.body.classList.toggle('dialog-open', open);
      });
      var closeFiltersBtn = document.querySelector('[data-close-filters]');
      if (closeFiltersBtn) closeFiltersBtn.addEventListener('click', closeFilters);
      if (backdrop) backdrop.addEventListener('click', closeFilters);
    }
    var grid = document.querySelector('[data-product-grid]');
    if (grid) {
      BP.delegate(grid, 'click', '[data-add]', function (ev, el) {
        ev.preventDefault();
        var res = BP.Store.addToCart(el.getAttribute('data-add'), 1);
        BP.toast(res.message || (res.ok ? 'Producto agregado.' : 'No fue posible agregar el producto.'), res.ok ? 'success' : 'error');
        renderCatalog();
      });
    }
  }

  function cleanQuery(s) {
    return {
      q: s.q || undefined,
      categoria: s.category || undefined,
      disponible: s.available ? '1' : undefined,
      min: s.min === '' || isNaN(s.min) ? undefined : String(s.min),
      max: s.max === '' || isNaN(s.max) ? undefined : String(s.max),
      orden: s.order && s.order !== 'relevancia' ? s.order : undefined
    };
  }

  function initProduct() {
    var slug = document.body.getAttribute('data-product-slug');
    var product = BP.Store.getProductBySlug(slug);
    var root = document.getElementById('product-root');
    if (!root) return;
    if (!product || !product.active) {
      root.innerHTML =
        '<div class="empty-state" style="min-height:420px"><span class="empty-state__icon">' + BP.icon('package') + '</span><h3>Producto no encontrado</h3><p>Es posible que el producto haya sido desactivado o que el enlace no sea válido.</p><a class="btn btn--primary" href="' + BP.url('catalogo/index.html') + '">Volver al catálogo</a></div>';
      return;
    }
    renderProduct(product);
    rerender = function () {
      renderProduct(product);
    };
  }

  function renderProduct(product) {
    var root = document.getElementById('product-root');
    var available = BP.Store.getAvailable(product);
    var out = available <= 0;
    var discount = product.listPrice > product.price ? Math.round((1 - product.price / product.listPrice) * 100) : 0;
    var badges = [];
    if (product.featured) badges.push('<span class="badge badge--gold">' + BP.icon('sparkles') + ' Recomendado</span>');
    if (product.requiresPrescription) badges.push('<span class="badge badge--rx">' + BP.icon('file-text') + ' Bajo fórmula médica</span>');
    if (discount) badges.push('<span class="badge badge--sale">-' + discount + '%</span>');
    var rxAlert = product.requiresPrescription
      ? '<div class="alert alert--info product-info__rx">' + BP.icon('info') + '<span><strong>Venta bajo fórmula médica.</strong> Para completar tu pedido debes contar con la fórmula y enviarla por WhatsApp junto con el mensaje de tu pedido.</span></div>'
      : '';
    var dosageBlock = product.dosage
      ? '<div class="accordion"><summary><span>Modo de uso</span>' + BP.icon('chevron-down') + '</summary><div class="accordion__content"><p>' + BP.escapeHtml(product.dosage) + '</p></div></div>'
      : '';
    var warningsBlock = product.warnings
      ? '<div class="accordion"><summary><span>Advertencias</span>' + BP.icon('chevron-down') + '</summary><div class="accordion__content"><p>' + BP.escapeHtml(product.warnings) + '</p></div></div>'
      : '';
    var descriptionBlock = product.description
      ? '<div class="accordion"><summary><span>Descripción</span>' + BP.icon('chevron-down') + '</summary><div class="accordion__content"><p>' + BP.escapeHtml(product.description) + '</p></div></div>'
      : '';
    var indicationsBlock = product.indications
      ? '<div class="accordion"><summary><span>Indicaciones</span>' + BP.icon('chevron-down') + '</summary><div class="accordion__content"><p>' + BP.escapeHtml(product.indications) + '</p></div></div>'
      : '';
    var related = BP.Store.getProducts()
      .filter(function (p) {
        return p.active && p.category === product.category && p.id !== product.id;
      })
      .slice(0, 4);
    var cat = BP.Store.getCategory(product.category);
    var specRows = '';
    var specs = [
      ['Principio activo', product.activeIngredient || '—'],
      ['Marca', product.brand],
      ['Presentación', product.presentation],
      ['Categoría', product.categoryName],
      ['Registro sanitario', product.registry || 'Consultar en INVIMA'],
      ['SKU', product.sku]
    ];
    specs.forEach(function (row) {
      specRows += '<div class="product-spec"><dt>' + BP.escapeHtml(row[0]) + '</dt><dd>' + BP.escapeHtml(row[1]) + '</dd></div>';
    });
    root.innerHTML =
      '<div class="container">' +
      BP.breadcrumbHTML([
        { label: 'Inicio', href: BP.url('index.html') },
        { label: 'Catálogo', href: BP.url('catalogo/index.html') },
        { label: cat ? cat.name : 'Productos', href: BP.url('catalogo/index.html') + '?categoria=' + encodeURIComponent(product.category) },
        { label: product.name }
      ]) +
      '<div class="product-detail">' +
      '<div class="product-gallery">' +
      '<div class="product-gallery__frame" style="--tile:' + BP.escapeAttr(product.tint) + '">' +
      '<div class="product-gallery__badges">' + badges.join('') + '</div>' +
      '<img class="product-gallery__image" src="' + BP.asset(product.image) + '" alt="' + BP.escapeAttr(product.imageAlt || product.name) + '">' +
      '</div>' +
      '<div class="product-gallery__note"><span>' + BP.icon('image') + ' Imagen de referencia del producto</span><button class="link" data-share-link style="border:0;background:none;cursor:pointer">' + BP.icon('link', 'icon--sm') + ' Copiar enlace</button></div>' +
      '</div>' +
      '<div class="product-info">' +
      '<span class="product-info__brand">' + BP.escapeHtml(product.brand) + '</span>' +
      '<h1>' + BP.escapeHtml(product.name) + '</h1>' +
      '<p class="product-info__presentation">' + BP.escapeHtml(product.presentation) + '</p>' +
      '<div class="product-info__price-row">' +
      '<span class="product-info__price">' + BP.formatCOP(product.price) + '</span>' +
      (product.listPrice > product.price ? '<span class="product-info__price-old">' + BP.formatCOP(product.listPrice) + '</span><span class="product-info__discount">Ahorras ' + discount + '%</span>' : '') +
      '</div>' +
      BP.stockLine(product) +
      rxAlert +
      '<p class="product-info__description">' + BP.escapeHtml(product.shortDescription || product.description) + '</p>' +
      '<div class="product-buy">' +
      '<div class="qty"><button data-pqty-minus aria-label="Disminuir cantidad"' + (out ? ' disabled' : '') + '>' + BP.icon('minus') + '</button><input id="product-qty" type="text" inputmode="numeric" value="' + (out ? 0 : 1) + '" aria-label="Cantidad"' + (out ? ' disabled' : '') + '><button data-pqty-plus aria-label="Aumentar cantidad"' + (out ? ' disabled' : '') + '>' + BP.icon('plus') + '</button></div>' +
      '<button class="btn btn--primary btn--lg" data-buy-add style="flex:1"' + (out ? ' disabled' : '') + '>' + BP.icon('cart') + ' Agregar al carrito</button>' +
      '<button class="btn btn--accent btn--lg" data-buy-now' + (out ? ' disabled' : '') + '>Comprar por WhatsApp</button>' +
      '</div>' +
      '<div class="product-trust">' +
      '<span class="product-trust__item">' + BP.icon('shield-check') + '<span>Productos originales y con registro sanitario</span></span>' +
      '<span class="product-trust__item">' + BP.icon('truck') + '<span>Domicilio en Tunja, pago contra entrega</span></span>' +
      '<span class="product-trust__item">' + BP.icon('message-circle') + '<span>Pedido coordinado por WhatsApp</span></span>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="product-content">' +
      '<div class="product-content__block">' +
      '<h2>Información del producto</h2>' +
      '<div class="accordion" style="margin-top:14px">' + descriptionBlock + indicationsBlock + dosageBlock + warningsBlock + '</div>' +
      '</div>' +
      '<div class="product-content__block">' +
      '<h2>Datos técnicos</h2>' +
      '<dl class="product-specs">' + specRows + '</dl>' +
      '<div class="alert alert--neutral" style="margin-top:16px">' + BP.icon('info') + '<span>La información de esta ficha es orientativa y no reemplaza la consulta médica ni la lectura del prospecto. Ante cualquier duda, consulta a tu médico o regente de farmacia.</span></div>' +
      '</div>' +
      '</div>' +
      (related.length
        ? '<div class="related-section"><div class="section-header"><div class="section-header__copy"><span class="eyebrow">También te puede interesar</span><h2>Productos de ' + BP.escapeHtml(cat ? cat.name : 'la misma categoría') + '</h2></div></div><div class="product-grid product-grid--four" data-related-grid>' + BP.productGridHTML(related) + '</div></div>'
        : '') +
      '</div>';
    var qtyInput = document.getElementById('product-qty');
    function currentQty() {
      return BP.clamp(parseInt(qtyInput.value, 10) || 1, 1, available || 1);
    }
    root.querySelector('[data-pqty-minus]').addEventListener('click', function () {
      qtyInput.value = Math.max(1, currentQty() - 1);
    });
    root.querySelector('[data-pqty-plus]').addEventListener('click', function () {
      qtyInput.value = Math.min(available, currentQty() + 1);
    });
    qtyInput.addEventListener('change', function () {
      qtyInput.value = currentQty();
    });
    root.querySelector('[data-buy-add]').addEventListener('click', function () {
      var res = BP.Store.addToCart(product.id, currentQty());
      BP.toast(res.message || (res.ok ? 'Producto agregado.' : 'No fue posible agregar.'), res.ok ? 'success' : 'error');
      if (res.ok) BP.renderCartDrawer();
    });
    root.querySelector('[data-buy-now]').addEventListener('click', function () {
      BP.Store.addToCart(product.id, currentQty());
      window.location.href = BP.url('pedido/index.html');
    });
    var shareBtn = root.querySelector('[data-share-link]');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        var url = window.location.href;
        BP.copyText(url).then(function () {
          BP.toast('Enlace del producto copiado.', 'success');
        });
      });
    }
    var relatedGrid = root.querySelector('[data-related-grid]');
    if (relatedGrid) {
      BP.delegate(relatedGrid, 'click', '[data-add]', function (ev, el) {
        ev.preventDefault();
        var res = BP.Store.addToCart(el.getAttribute('data-add'), 1);
        BP.toast(res.message || (res.ok ? 'Producto agregado.' : 'No fue posible agregar.'), res.ok ? 'success' : 'error');
      });
    }
  }

  var currentStep = 1;

  function initCheckout() {
    var q = BP.getQuery();
    currentStep = parseInt(q.paso, 10) || 1;
    var code = q.codigo || BP.Store.getLastOrder();
    var root = document.getElementById('checkout-root');
    if (!root) return;
    renderCheckout(root, code);
    rerender = function () {
      renderCheckout(root, code);
    };
  }

  function stepperHTML(step) {
    var steps = [
      { n: 1, label: 'Carrito' },
      { n: 2, label: 'Tus datos' },
      { n: 3, label: 'Revisar' },
      { n: 4, label: 'Enviar' }
    ];
    return (
      '<div class="checkout-stepper"><div class="stepper" aria-label="Progreso del pedido">' +
      steps
        .map(function (s, i) {
          var cls = s.n === step ? 'is-active' : s.n < step ? 'is-done' : '';
          return (
            '<div class="stepper__step ' + cls + '"><span class="stepper__number">' + (s.n < step ? BP.icon('check', 'icon--sm') : s.n) + '</span><span>' + s.label + '</span></div>' +
            (i < steps.length - 1 ? '<span class="stepper__line" aria-hidden="true"></span>' : '')
          );
        })
        .join('') +
      '</div></div>'
    );
  }

  function renderCheckout(root, code) {
    var step = currentStep;
    var cart = BP.Store.getCartDetailed();
    root.innerHTML = '<div class="checkout-head"><div>' + BP.breadcrumbHTML([{ label: 'Inicio', href: BP.url('index.html') }, { label: 'Catálogo', href: BP.url('catalogo/index.html') }, { label: 'Pedido' }]) + '<h1>Tu pedido</h1></div><a class="btn btn--secondary btn--sm" href="' + BP.url('catalogo/index.html') + '">' + BP.icon('arrow-left') + ' Seguir comprando</a></div>' + stepperHTML(step);

    if (step === 1) {
      root.innerHTML += stepOneHTML(cart);
      bindStepOne(root);
      return;
    }
    if (step === 2) {
      var draft = BP.Store.getCheckoutDraft() || {};
      root.innerHTML += stepTwoHTML(cart, draft);
      bindStepTwo(root, cart, draft);
      return;
    }
    if (step === 3) {
      var draft3 = BP.Store.getCheckoutDraft();
      if (!cart.items.length) {
        root.innerHTML += '<div class="empty-state" style="margin-top:24px"><span class="empty-state__icon">' + BP.icon('cart') + '</span><h3>Tu carrito está vacío</h3><p>Agrega productos antes de revisar tu pedido.</p><a class="btn btn--primary" href="' + BP.url('catalogo/index.html') + '">Ir al catálogo</a></div>';
        return;
      }
      if (!draft3 || !draft3.name) {
        root.innerHTML += '<div class="empty-state" style="margin-top:24px"><span class="empty-state__icon">' + BP.icon('clipboard-list') + '</span><h3>Completa tus datos primero</h3><p>Necesitamos tu información para generar el mensaje de tu pedido.</p><button class="btn btn--primary" data-goto="2">Completar mis datos</button></div>';
        var gotoBtn = root.querySelector('[data-goto]');
        if (gotoBtn) gotoBtn.addEventListener('click', function () {
          currentStep = 2;
          renderCheckout(root, code);
          window.scrollTo({ top: 0 });
        });
        return;
      }
      var preview = BP.Store.previewOrder(draft3);
      root.innerHTML += stepThreeHTML(cart, draft3, preview);
      bindStepThree(root, draft3, preview);
      return;
    }
    var order = code ? BP.Store.getOrderByCode(code) : null;
    root.innerHTML += stepFourHTML(order, code);
    bindStepFour(root, order);
  }

  function stepOneHTML(cart) {
    if (!cart.items.length) {
      return (
        '<div class="empty-state" style="margin-top:24px"><span class="empty-state__icon">' + BP.icon('cart') + '</span><h3>Tu carrito está vacío</h3><p>Explora el catálogo, consulta disponibilidad y arma tu pedido en segundos.</p><a class="btn btn--primary" href="' + BP.url('catalogo/index.html') + '">Explorar el catálogo</a></div>'
      );
    }
    var items = cart.items
      .map(function (it) {
        var p = it.product;
        return (
          '<div class="checkout-cart-item">' +
          '<a href="' + BP.url('producto/' + p.slug + '/index.html') + '"><img class="checkout-cart-item__image" src="' + BP.asset(p.image) + '" alt="' + BP.escapeAttr(p.imageAlt || p.name) + '"></a>' +
          '<div><div class="checkout-cart-item__name">' + BP.escapeHtml(p.name) + '</div>' +
          '<div class="checkout-cart-item__meta">' + BP.escapeHtml(p.presentation) + (p.requiresPrescription ? ' · ' + BP.escapeHtml('Bajo fórmula médica') : '') + '</div>' +
          '<div class="checkout-cart-item__price">' + BP.formatCOP(p.price) + ' c/u</div></div>' +
          '<div class="checkout-cart-item__actions">' +
          '<div class="qty qty--sm"><button data-step1-minus="' + p.id + '"' + (it.qty <= 1 ? ' disabled' : '') + '>' + BP.icon('minus', 'icon--sm') + '</button><input type="text" inputmode="numeric" value="' + it.qty + '" data-step1-qty="' + p.id + '" aria-label="Cantidad"><button data-step1-plus="' + p.id + '"' + (it.qty >= it.available ? ' disabled' : '') + '>' + BP.icon('plus', 'icon--sm') + '</button></div>' +
          '<button class="btn btn--ghost btn--sm" data-step1-remove="' + p.id + '">' + BP.icon('trash', 'icon--sm') + ' Quitar</button>' +
          '<span class="checkout-cart-item__price">' + BP.formatCOP(it.subtotal) + '</span>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');
    return (
      '<div class="checkout-grid" style="margin-top:24px">' +
      '<div class="checkout-main"><div class="checkout-card"><div class="checkout-card__header"><div><h2>Productos del pedido</h2><p>Ajusta las cantidades antes de continuar.</p></div></div>' + items + '</div></div>' +
      '<aside class="checkout-summary"><h2>Resumen</h2>' +
      '<div class="summary-totals">' +
      '<div class="summary-row"><span>Subtotal</span><strong>' + BP.formatCOP(cart.subtotal) + '</strong></div>' +
      '<div class="summary-row"><span>Domicilio</span><strong>' + (cart.deliveryFee === 0 ? '<span class="cart-free">Gratis</span>' : BP.formatCOP(cart.deliveryFee)) + '</strong></div>' +
      '<div class="summary-row summary-row--grand"><span>Total</span><strong>' + BP.formatCOP(cart.total) + '</strong></div>' +
      '</div>' +
      '<div class="summary-note">' + BP.icon('shield-check', 'icon--sm') + '<span>El pago se coordina por WhatsApp. No se solicita información bancaria.</span></div>' +
      '<button class="btn btn--accent btn--block btn--lg" data-step1-continue style="margin-top:16px">Continuar con mis datos ' + BP.icon('arrow-right') + '</button>' +
      '</aside>' +
      '</div>'
    );
  }

  function bindStepOne(root) {
    function refresh() {
      renderCheckout(root, null);
    }
    BP.delegate(root, 'click', '[data-step1-minus]', function (ev, el) {
      var entry = BP.Store.getCart().find(function (i) { return i.productId === el.getAttribute('data-step1-minus'); });
      if (entry) BP.Store.setCartQty(entry.productId, entry.qty - 1);
    });
    BP.delegate(root, 'click', '[data-step1-plus]', function (ev, el) {
      var entry = BP.Store.getCart().find(function (i) { return i.productId === el.getAttribute('data-step1-plus'); });
      if (entry) BP.Store.setCartQty(entry.productId, entry.qty + 1);
    });
    BP.delegate(root, 'change', '[data-step1-qty]', function (ev, el) {
      BP.Store.setCartQty(el.getAttribute('data-step1-qty'), parseInt(el.value, 10) || 1);
    });
    BP.delegate(root, 'click', '[data-step1-remove]', function (ev, el) {
      BP.Store.removeFromCart(el.getAttribute('data-step1-remove'));
    });
    var cont = root.querySelector('[data-step1-continue]');
    if (cont) {
      cont.addEventListener('click', function () {
        currentStep = 2;
        renderCheckout(root, null);
        window.scrollTo({ top: 0 });
      });
    }
    BP.Store.subscribe(function () {
      if (currentStep === 1) refresh();
    });
  }

  function stepTwoHTML(cart, draft) {
    var hasRx = cart.items.some(function (it) {
      return it.requiresPrescription;
    });
    var paymentOptions = [
      { id: 'contraentrega', title: 'Contra entrega (efectivo)', desc: 'Pagas al recibir tu pedido.' },
      { id: 'transferencia', title: 'Transferencia o Nequi', desc: 'Coordinamos el pago por WhatsApp.' },
      { id: 'tarjeta', title: 'Tarjeta contra entrega', desc: 'Paga con datáfono al recibir.' }
    ];
    return (
      '<div class="checkout-grid" style="margin-top:24px">' +
      '<div class="checkout-main">' +
      '<form class="checkout-card" data-checkout-form novalidate>' +
      '<div class="checkout-card__header"><div><h2>Tus datos</h2><p>Los usamos solo para preparar tu pedido y el mensaje de WhatsApp.</p></div></div>' +
      '<div class="form-grid">' +
      '<div class="field field--full"><label for="ch-name">Nombre completo</label><input class="input" id="ch-name" name="name" value="' + BP.escapeAttr(draft.name || '') + '" autocomplete="name" placeholder="María Fernanda Rodríguez"><span class="field__error">Escribe tu nombre completo (mínimo 3 caracteres).</span></div>' +
      '<div class="field"><label for="ch-phone">Celular</label><input class="input" id="ch-phone" name="phone" value="' + BP.escapeAttr(draft.phone || '') + '" inputmode="tel" autocomplete="tel" placeholder="300 000 0000"><span class="field__error">Escribe un celular válido de 10 dígitos.</span></div>' +
      '<div class="field"><label for="ch-email">Correo (opcional)</label><input class="input" id="ch-email" name="email" value="' + BP.escapeAttr(draft.email || '') + '" type="email" autocomplete="email" placeholder="tucorreo@ejemplo.com"><span class="field__error">El correo no es válido.</span></div>' +
      '</div>' +
      '<div class="field-group-title">Entrega</div>' +
      '<div class="form-grid">' +
      '<div class="field field--full"><div class="stack" role="radiogroup" aria-label="Método de entrega">' +
      '<label class="radio-card"><input type="radio" name="delivery" value="domicilio"' + ((draft.delivery || 'domicilio') === 'domicilio' ? ' checked' : '') + '><span><span class="radio-card__title">' + BP.icon('truck', 'icon--sm') + ' Domicilio en Tunja</span><span class="radio-card__desc">' + BP.formatCOP(BP.Store.getSettings().deliveryFee) + ' · gratis desde ' + BP.formatCOP(BP.Store.getSettings().freeShippingThreshold) + '</span></span></label>' +
      '<label class="radio-card"><input type="radio" name="delivery" value="recoger"' + (draft.delivery === 'recoger' ? ' checked' : '') + '><span><span class="radio-card__title">' + BP.icon('store', 'icon--sm') + ' Recoger en la droguería</span><span class="radio-card__desc">Sin costo · ' + BP.escapeHtml(BP.Store.getSettings().address) + '</span></span></label>' +
      '</div></div>' +
      '<div class="field"><label for="ch-address">Dirección</label><input class="input" id="ch-address" name="address" value="' + BP.escapeAttr(draft.address || '') + '" autocomplete="street-address" placeholder="Calle 23 # 12-45"><span class="field__error">Escribe la dirección de entrega.</span></div>' +
      '<div class="field"><label for="ch-neighborhood">Barrio</label><input class="input" id="ch-neighborhood" name="neighborhood" value="' + BP.escapeAttr(draft.neighborhood || '') + '" placeholder="Centro"><span class="field__error">Escribe el barrio.</span></div>' +
      '</div>' +
      '<div class="field-group-title">Pago</div>' +
      '<div class="stack" role="radiogroup" aria-label="Método de pago">' +
      paymentOptions.map(function (o) {
        return '<label class="radio-card"><input type="radio" name="payment" value="' + o.id + '"' + ((draft.payment || 'contraentrega') === o.id ? ' checked' : '') + '><span><span class="radio-card__title">' + o.title + '</span><span class="radio-card__desc">' + o.desc + '</span></span></label>';
      }).join('') +
      '</div>' +
      '<div class="field field--full"><label for="ch-notes">Observaciones (opcional)</label><textarea class="textarea" id="ch-notes" name="notes" placeholder="Ej.: entregar después de las 5 p. m.">' + BP.escapeHtml(draft.notes || '') + '</textarea></div>' +
      (hasRx
        ? '<div class="field field--full"><label class="checkbox"><input type="checkbox" name="prescription"' + (draft.prescription ? ' checked' : '') + '><span><strong>Confirmo que cuento con la fórmula médica</strong> para los productos de este pedido y que la enviaré por WhatsApp.</span></label><span class="field__error" data-error-prescription>Debes confirmar que cuentas con la fórmula médica.</span></div>'
        : '') +
      '<div class="field field--full"><label class="checkbox"><input type="checkbox" name="terms"' + (draft.terms ? ' checked' : '') + '><span><strong>Acepto el tratamiento de mis datos</strong> para la preparación y entrega del pedido, de acuerdo con la <a class="link" href="' + BP.url('politica-de-privacidad/index.html') + '" target="_blank">política de privacidad</a>.</span></label><span class="field__error" data-error-terms>Debes aceptar la política de privacidad.</span></div>' +
      '<div class="form-error" data-form-error role="alert"></div>' +
      '<div class="checkout-actions"><button type="button" class="btn btn--secondary" data-step2-back>' + BP.icon('arrow-left') + ' Volver</button><button type="submit" class="btn btn--primary btn--lg">Revisar mi pedido ' + BP.icon('arrow-right') + '</button></div>' +
      '</form>' +
      '</div>' +
      '<aside class="checkout-summary"><h2>Resumen</h2>' +
      '<div class="summary-totals">' +
      '<div class="summary-row"><span>Productos</span><strong>' + cart.count + '</strong></div>' +
      '<div class="summary-row"><span>Subtotal</span><strong>' + BP.formatCOP(cart.subtotal) + '</strong></div>' +
      '<div class="summary-row"><span>Domicilio</span><strong>' + (cart.deliveryFee === 0 ? '<span class="cart-free">Gratis</span>' : BP.formatCOP(cart.deliveryFee)) + '</strong></div>' +
      '<div class="summary-row summary-row--grand"><span>Total</span><strong>' + BP.formatCOP(cart.total) + '</strong></div>' +
      '</div>' +
      '<div class="summary-note">' + BP.icon('info', 'icon--sm') + '<span>Puedes volver a este paso sin perder tus datos.</span></div>' +
      '</aside>' +
      '</div>'
    );
  }

  function validateForm(form, hasRx) {
    var errors = [];
    var data = {};
    var name = form.elements.name.value.trim();
    var phone = form.elements.phone.value.replace(/\D/g, '');
    var email = form.elements.email.value.trim();
    var delivery = form.querySelector('input[name="delivery"]:checked');
    var address = form.elements.address.value.trim();
    var neighborhood = form.elements.neighborhood.value.trim();
    var payment = form.querySelector('input[name="payment"]:checked');
    var notes = form.elements.notes.value.trim();
    var prescription = form.elements.prescription ? form.elements.prescription.checked : true;
    var terms = form.elements.terms.checked;
    form.querySelectorAll('.field').forEach(function (f) { f.classList.remove('is-invalid'); });
    form.querySelectorAll('input').forEach(function (i) { i.removeAttribute('aria-invalid'); });
    function invalid(id, msg) {
      var field = document.getElementById(id);
      if (field) {
        var wrap = field.closest('.field');
        if (wrap) wrap.classList.add('is-invalid');
        field.setAttribute('aria-invalid', 'true');
      }
      errors.push(msg);
    }
    if (name.length < 3) invalid('ch-name', 'Nombre completo');
    if (!/^\d{10}$/.test(phone)) invalid('ch-phone', 'Celular');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid('ch-email', 'Correo');
    if (!delivery) errors.push('Entrega');
    if (delivery && delivery.value === 'domicilio') {
      if (!address) invalid('ch-address', 'Dirección');
      if (!neighborhood) invalid('ch-neighborhood', 'Barrio');
    }
    if (!payment) errors.push('Pago');
    if (!terms) {
      var termsEl = form.elements.terms;
      var termsErr = form.querySelector('[data-error-terms]');
      if (termsErr) {
        termsErr.style.display = 'block';
        termsEl.setAttribute('aria-invalid', 'true');
      }
      errors.push('Términos');
    } else if (form.querySelector('[data-error-terms]')) {
      form.querySelector('[data-error-terms]').style.display = 'none';
    }
    if (hasRx && !prescription) {
      var rxErr = form.querySelector('[data-error-prescription]');
      if (rxErr) {
        rxErr.style.display = 'block';
        var rxInput = form.elements.prescription;
        if (rxInput) rxInput.setAttribute('aria-invalid', 'true');
      }
      errors.push('Fórmula médica');
    }
    data = {
      name: name,
      phone: phone,
      email: email || null,
      delivery: delivery ? delivery.value : 'domicilio',
      address: address,
      neighborhood: neighborhood,
      city: 'Tunja',
      payment: payment ? payment.value : 'contraentrega',
      notes: notes,
      prescription: prescription,
      terms: terms
    };
    return { ok: errors.length === 0, errors: errors, data: data };
  }

  function bindStepTwo(root, cart, draft) {
    var form = root.querySelector('[data-checkout-form]');
    var hasRx = cart.items.some(function (it) {
      return it.requiresPrescription;
    });
    var deliveryInputs = root.querySelectorAll('input[name="delivery"]');
    function toggleAddress() {
      var checked = root.querySelector('input[name="delivery"]:checked');
      var isDomicilio = checked && checked.value === 'domicilio';
      ['ch-address', 'ch-neighborhood'].forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        var wrap = el.closest('.field');
        if (wrap) {
          wrap.style.display = isDomicilio ? '' : 'none';
          wrap.setAttribute('aria-hidden', isDomicilio ? 'false' : 'true');
        }
      });
    }
    deliveryInputs.forEach(function (i) {
      i.addEventListener('change', toggleAddress);
    });
    toggleAddress();
    form.querySelector('[data-step2-back]').addEventListener('click', function () {
      currentStep = 1;
      renderCheckout(root, null);
      window.scrollTo({ top: 0 });
    });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var res = validateForm(form, hasRx);
      var errBox = form.querySelector('[data-form-error]');
      if (!res.ok) {
        if (errBox) {
          errBox.textContent = 'Revisa los campos marcados: ' + res.errors.join(', ') + '.';
          errBox.classList.add('is-visible');
        }
        var firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }
      if (errBox) errBox.classList.remove('is-visible');
      BP.Store.setCheckoutDraft(res.data);
      currentStep = 3;
      renderCheckout(root, null);
      window.scrollTo({ top: 0 });
    });
  }

  function stepThreeHTML(cart, draft, preview) {
    return (
      '<div class="checkout-grid" style="margin-top:24px">' +
      '<div class="checkout-main">' +
      '<div class="checkout-card">' +
      '<div class="checkout-card__header"><div><h2>Revisa tu pedido</h2><p>Verifica que productos, datos y totales estén correctos.</p></div></div>' +
      '<div class="stack">' +
      '<div class="review-block"><h3>Productos</h3>' +
      cart.items.map(function (it) {
        return '<p>' + it.qty + ' × <strong>' + BP.escapeHtml(it.product.name) + '</strong> (' + BP.escapeHtml(it.product.presentation) + ') — ' + BP.formatCOP(it.subtotal) + '</p>';
      }).join('') +
      '</div>' +
      '<div class="review-block"><h3>Entrega y contacto</h3><p><strong>' + BP.escapeHtml(draft.name) + '</strong> · ' + BP.escapeHtml(BP.formatPhoneDisplay(draft.phone)) + '<br>' + (draft.delivery === 'domicilio' ? 'Domicilio — ' + BP.escapeHtml(draft.address) + ', ' + BP.escapeHtml(draft.neighborhood) + ', ' + BP.escapeHtml(draft.city) : 'Recoger en la droguería — ' + BP.escapeHtml(BP.Store.getSettings().address)) + '<br>Pago: ' + BP.escapeHtml(BP.Store.PAYMENT_LABELS[draft.payment] || draft.payment) + (draft.notes ? '<br>Observaciones: ' + BP.escapeHtml(draft.notes) : '') + '</p></div>' +
      '<div class="review-block"><h3>Mensaje para WhatsApp</h3>' + BP.messagePreviewHTML(preview) + '</div>' +
      '</div>' +
      '<div class="checkout-actions"><button class="btn btn--secondary" data-step3-back>' + BP.icon('arrow-left') + ' Editar datos</button><button class="btn btn--accent btn--lg" data-generate>' + BP.icon('whatsapp') + ' Generar pedido</button></div>' +
      '</div>' +
      '</div>' +
      '<aside class="checkout-summary"><h2>Resumen</h2>' +
      '<div class="summary-totals">' +
      '<div class="summary-row"><span>Productos</span><strong>' + cart.count + '</strong></div>' +
      '<div class="summary-row"><span>Subtotal</span><strong>' + BP.formatCOP(cart.subtotal) + '</strong></div>' +
      '<div class="summary-row"><span>Domicilio</span><strong>' + (cart.deliveryFee === 0 ? '<span class="cart-free">Gratis</span>' : BP.formatCOP(cart.deliveryFee)) + '</strong></div>' +
      '<div class="summary-row summary-row--grand"><span>Total</span><strong>' + BP.formatCOP(cart.total) + '</strong></div>' +
      '</div>' +
      '<div class="summary-note">' + BP.icon('info', 'icon--sm') + '<span>Al generar el pedido se reserva el stock por ' + BP.escapeHtml(String(BP.Store.getSettings().reservationMinutes)) + ' minutos.</span></div>' +
      '</aside>' +
      '</div>'
    );
  }

  function bindStepThree(root, draft, preview) {
    root.querySelector('[data-step3-back]').addEventListener('click', function () {
      currentStep = 2;
      renderCheckout(root, null);
      window.scrollTo({ top: 0 });
    });
    root.querySelector('[data-generate]').addEventListener('click', function () {
      var res = BP.Store.createOrder(draft);
      if (!res.ok) {
        BP.toast(res.message || 'No fue posible generar el pedido.', 'error');
        renderCheckout(root, null);
        return;
      }
      BP.Store.setLastOrder(res.order.code);
      BP.toast('Pedido ' + res.order.code + ' generado. Stock reservado por ' + BP.Store.getSettings().reservationMinutes + ' minutos.', 'success');
      currentStep = 4;
      renderCheckout(root, res.order.code);
      window.scrollTo({ top: 0 });
    });
  }

  function stepFourHTML(order, code) {
    if (!order) {
      return (
        '<div class="empty-state" style="margin-top:24px"><span class="empty-state__icon">' + BP.icon('package') + '</span><h3>No encontramos el pedido</h3><p>Genera un nuevo pedido desde el carrito o consulta el estado con tu código.</p><a class="btn btn--primary" href="' + BP.url('pedido/index.html') + '">Crear un pedido</a></div>'
      );
    }
    var sent = order.status !== 'pendiente_envio' && order.status !== 'expirado' && order.status !== 'cancelado';
    var closed = order.status === 'expirado' || order.status === 'cancelado';
    var banner;
    if (order.status === 'pendiente_envio') {
      banner =
        '<div class="order-created__banner" style="border-color:#f2dfb7;background:var(--bp-warning-bg)"><span class="order-created__icon" style="background:var(--bp-warning)">' + BP.icon('whatsapp', 'icon--lg') + '</span><div><h2>Pedido generado: ' + BP.escapeHtml(order.code) + '</h2><p>Tu pedido quedó registrado y el stock quedó reservado por ' + BP.escapeHtml(String(BP.Store.getSettings().reservationMinutes)) + ' minutos. Ahora envíalo por WhatsApp.</p><span class="order-code">' + BP.escapeHtml(order.code) + '</span></div></div>';
    } else if (sent) {
      banner =
        '<div class="order-created__banner"><span class="order-created__icon">' + BP.icon('check-circle', 'icon--lg') + '</span><div><h2>¡Tu pedido fue enviado!</h2><p>La droguería lo recibirá por WhatsApp y confirmará la venta. Puedes hacer seguimiento con tu código.</p><span class="order-code">' + BP.escapeHtml(order.code) + '</span></div></div>';
    } else if (order.status === 'expirado') {
      banner =
        '<div class="order-created__banner" style="border-color:#f6cdc9;background:var(--bp-danger-bg)"><span class="order-created__icon" style="background:var(--bp-danger)">' + BP.icon('clock', 'icon--lg') + '</span><div><h2>Este pedido expiró</h2><p>El mensaje no se confirmó a tiempo y la reserva de stock fue liberada. Genera un nuevo pedido si aún lo necesitas.</p></div></div>';
    } else if (order.status === 'cancelado') {
      banner =
        '<div class="order-created__banner" style="border-color:#f6cdc9;background:var(--bp-danger-bg)"><span class="order-created__icon" style="background:var(--bp-danger)">' + BP.icon('x', 'icon--lg') + '</span><div><h2>Este pedido fue cancelado</h2><p>Si fue un error, genera un nuevo pedido desde el carrito.</p></div></div>';
    }
    var actions =
      '<div class="order-actions">' +
      '<a class="btn btn--accent btn--lg" href="' + BP.escapeAttr(order.whatsappUrl) + '" target="_blank" rel="noopener" data-open-whatsapp>' + BP.icon('whatsapp') + ' Abrir WhatsApp</a>' +
      '<button class="btn btn--secondary btn--lg" data-copy-message>' + BP.icon('copy') + ' Copiar mensaje</button>' +
      '</div>';
    var confirmBox = '';
    if (order.status === 'pendiente_envio') {
      confirmBox =
        '<div class="order-confirm-box" style="margin-top:16px"><h3>¿Ya enviaste el mensaje por WhatsApp?</h3><p>Marca esta casilla solo cuando el mensaje haya salido de tu WhatsApp. Así la droguería sabrá que tu pedido está en camino.</p><div class="order-actions"><button class="btn btn--primary" data-confirm-sent>' + BP.icon('check') + ' Sí, lo envié</button><button class="btn btn--ghost" data-not-yet>Aún no</button></div></div>';
    }
    var trackingLink =
      '<div style="margin-top:14px"><a class="btn btn--ghost" href="' + BP.url('pedido/confirmacion/index.html') + '?codigo=' + encodeURIComponent(order.code) + '">Ver seguimiento completo ' + BP.icon('arrow-right') + '</a></div>';
    return (
      '<div class="checkout-grid" style="margin-top:24px">' +
      '<div class="checkout-main order-created">' +
      banner +
      '<div class="checkout-card"><div class="checkout-card__header"><div><h2>Mensaje de tu pedido</h2><p>Este es el texto exacto que se abrirá en WhatsApp.</p></div></div>' + BP.messagePreviewHTML(order) + actions + (order.status === 'pendiente_envio' ? confirmBox : trackingLink) + '</div>' +
      '</div>' +
      '<aside class="checkout-summary"><h2>Resumen</h2>' + BP.summaryHTML(order) + '</aside>' +
      '</div>'
    );
  }

  function bindStepFour(root, order) {
    var copyBtn = root.querySelector('[data-copy-message]');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        BP.copyText(order.message).then(function () {
          BP.toast('Mensaje copiado. Pégalo en tu WhatsApp si el botón no se abrió.', 'success');
        });
      });
    }
    var sentBtn = root.querySelector('[data-confirm-sent]');
    if (sentBtn) {
      sentBtn.addEventListener('click', function () {
        var res = BP.Store.markOrderSent(order.code);
        if (!res.ok) {
          BP.toast(res.message, 'error');
          return;
        }
        BP.toast('¡Perfecto! Marcamos tu pedido como enviado.', 'success');
        window.location.href = BP.url('pedido/confirmacion/index.html') + '?codigo=' + encodeURIComponent(order.code);
      });
    }
    var notYet = root.querySelector('[data-not-yet]');
    if (notYet) {
      notYet.addEventListener('click', function () {
        BP.toast('Sin problema. Puedes confirmar el envío cuando el mensaje haya salido de tu WhatsApp.', 'info');
      });
    }
  }

  function initConfirmation() {
    var root = document.getElementById('confirmation-root');
    if (!root) return;
    var code = BP.getQuery().codigo || BP.Store.getLastOrder();
    renderConfirmation(root, code);
    rerender = function () {
      renderConfirmation(root, BP.getQuery().codigo || code);
    };
    var form = document.getElementById('tracking-form');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var input = form.querySelector('input');
        var value = input.value.trim();
        if (!value) {
          input.setAttribute('aria-invalid', 'true');
          return;
        }
        window.location.href = BP.url('pedido/confirmacion/index.html') + '?codigo=' + encodeURIComponent(value);
      });
    }
  }

  function renderConfirmation(root, code) {
    var order = code ? BP.Store.getOrderByCode(code) : null;
    var q = BP.getQuery();
    if (!order) {
      root.innerHTML =
        '<div class="container--narrow">' +
        '<div class="tracking-card" style="margin-top:0">' +
        '<h2 style="font-size:1.6rem">Consultar mi pedido</h2>' +
        '<p class="muted" style="margin-top:8px">Ingresa el código que recibiste al generar tu pedido (por ejemplo, BP-2026-0042).</p>' +
        '<form class="tracking-form" id="tracking-form" novalidate>' +
        '<input class="input" type="text" placeholder="BP-2026-0000" aria-label="Código del pedido" value="' + BP.escapeAttr(q.codigo || '') + '" aria-invalid="true">' +
        '<button class="btn btn--primary" type="submit">' + BP.icon('search') + ' Consultar</button>' +
        '</form>' +
        (q.codigo ? '<div class="alert alert--danger" style="margin-top:16px">' + BP.icon('x-circle') + '<span>No encontramos el pedido <strong>' + BP.escapeHtml(q.codigo) + '</strong>. Verifica el código o contáctanos por WhatsApp.</span></div>' : '') +
        '<div class="tracking-help">' + BP.icon('whatsapp', 'icon--sm') + ' ¿No tienes tu código? Escríbenos a WhatsApp y te ayudamos: <a class="link" data-whatsapp-link href="#">' + BP.escapeHtml(BP.Store.getSettings().whatsappDisplay) + '</a></div>' +
        '</div>' +
        '</div>';
      BP.applyWhatsappLinks();
      var form2 = document.getElementById('tracking-form');
      if (form2) {
        form2.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var input = form2.querySelector('input');
          var value = input.value.trim();
          if (!value) {
            input.setAttribute('aria-invalid', 'true');
            return;
          }
          window.location.href = BP.url('pedido/confirmacion/index.html') + '?codigo=' + encodeURIComponent(value);
        });
      }
      return;
    }
    var icon, title, subtitle;
    var status = order.status;
    if (status === 'pendiente_envio') {
      icon = 'whatsapp';
      title = 'Tu pedido está listo para enviar';
      subtitle = 'Falta el último paso: envía el mensaje por WhatsApp y confirma el envío.';
    } else if (status === 'enviado') {
      icon = 'send';
      title = '¡Tu pedido fue enviado!';
      subtitle = 'La droguería lo recibirá y confirmará la venta. Te avisaremos el estado por WhatsApp.';
    } else if (status === 'confirmado' || status === 'preparando' || status === 'en_ruta') {
      icon = 'check-circle';
      title = status === 'confirmado' ? 'Pedido confirmado' : status === 'preparando' ? 'Tu pedido está en preparación' : 'Tu pedido va en camino';
      subtitle = 'La droguería ya confirmó tu pedido y lo está alistando.';
    } else if (status === 'entregado') {
      icon = 'check-circle';
      title = 'Pedido entregado';
      subtitle = '¡Gracias por confiar en Bienestar Plus!';
    } else if (status === 'cancelado') {
      icon = 'x-circle';
      title = 'Pedido cancelado';
      subtitle = 'Este pedido fue cancelado. Si fue un error, genera uno nuevo desde el catálogo.';
    } else {
      icon = 'clock';
      title = 'Este pedido expiró';
      subtitle = 'La reserva venció porque el mensaje no se confirmó a tiempo. Genera un nuevo pedido si aún lo necesitas.';
    }
    var nextSteps = [];
    if (status === 'pendiente_envio') {
      nextSteps = ['Abre WhatsApp y envía el mensaje de tu pedido.', 'Vuelve aquí y marca “Sí, lo envié”.', 'La droguería confirmará la venta y coordinará la entrega.'];
    } else if (status === 'enviado') {
      nextSteps = ['Espera la confirmación de la droguería por WhatsApp.', 'Presenta la fórmula médica al recibir, si tu pedido la requiere.', 'Coordina el pago y la entrega por el chat.'];
    } else if (status === 'confirmado' || status === 'preparando' || status === 'en_ruta' || status === 'entregado') {
      nextSteps = ['Ten a la mano el efectivo o el medio de pago acordado.', 'Presenta la fórmula médica al recibir, si aplica.', 'Cuéntanos cómo te fue con tu pedido por WhatsApp.'];
    } else {
      nextSteps = ['Genera un nuevo pedido desde el catálogo.', 'Revisa la disponibilidad antes de volver a pedir.', 'Escríbenos por WhatsApp si necesitas ayuda.'];
    }
    var statusBadge = '<span class="badge badge--' + BP.Store.statusClass(status) + '">' + BP.Store.statusLabel(status) + '</span>';
    root.innerHTML =
      '<div class="container--narrow" style="text-align:center">' +
      '<div class="confirmation-hero">' +
      '<span class="confirmation-hero__icon" style="' + (status === 'pendiente_envio' ? 'background:var(--bp-warning-bg);color:var(--bp-warning)' : status === 'cancelado' || status === 'expirado' ? 'background:var(--bp-danger-bg);color:var(--bp-danger)' : '') + '">' + BP.icon(icon, 'icon--lg') + '</span>' +
      '<h1>' + title + '</h1>' +
      '<p>' + subtitle + '</p>' +
      '<div class="cluster" style="justify-content:center;margin-top:18px">' + statusBadge + '<span class="order-code">' + BP.escapeHtml(order.code) + '</span></div>' +
      '</div>' +
      '<div class="confirmation-grid" style="text-align:left">' +
      '<div class="confirmation-card"><h2>Estado del pedido</h2>' + BP.timelineHTML(order) + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:14px">' +
      '<div class="confirmation-next"><h3>Próximos pasos</h3><ol>' + nextSteps.map(function (s) {
        return '<li>' + BP.escapeHtml(s) + '</li>';
      }).join('') + '</ol>' +
      '<div class="order-actions" style="margin-top:14px">' +
      (status === 'pendiente_envio'
        ? '<a class="btn btn--accent btn--block" href="' + BP.escapeAttr(order.whatsappUrl) + '" target="_blank" rel="noopener">' + BP.icon('whatsapp') + ' Abrir WhatsApp</a><button class="btn btn--primary btn--block" data-confirm-sent>' + BP.icon('check') + ' Ya envié el mensaje</button>'
        : '<a class="btn btn--accent btn--block" href="' + BP.escapeAttr(order.whatsappUrl) + '" target="_blank" rel="noopener">' + BP.icon('whatsapp') + ' Abrir conversación</a>') +
      '<a class="btn btn--secondary btn--block" href="' + BP.url('catalogo/index.html') + '">Seguir comprando</a>' +
      '</div>' +
      '</div>' +
      '<div class="confirmation-card"><h2>Resumen</h2><div style="margin-top:6px">' + BP.summaryHTML(order) + '</div></div>' +
      '</div>' +
      '</div>' +
      '</div>';
    var sentBtn = root.querySelector('[data-confirm-sent]');
    if (sentBtn) {
      sentBtn.addEventListener('click', function () {
        var res = BP.Store.markOrderSent(order.code);
        if (!res.ok) {
          BP.toast(res.message, 'error');
          return;
        }
        BP.toast('Pedido marcado como enviado. ¡Gracias!', 'success');
        renderConfirmation(root, order.code);
      });
    }
  }

  function initTracking() {
    var root = document.getElementById('tracking-root');
    if (!root) return;
    var form = document.getElementById('tracking-form');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var input = form.querySelector('input');
        var value = input.value.trim();
        if (!value) {
          input.setAttribute('aria-invalid', 'true');
          return;
        }
        window.location.href = BP.url('pedido/confirmacion/index.html') + '?codigo=' + encodeURIComponent(value);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    BP.initCommon();
    var p = page();
    if (p === 'home') renderHome();
    else if (p === 'catalog') initCatalog();
    else if (p === 'product') initProduct();
    else if (p === 'checkout') initCheckout();
    else if (p === 'confirmation') initConfirmation();
    else if (p === 'tracking') initTracking();
    else if (p === 'privacy') {
    }
    BP.initReveal();
  });
})();
