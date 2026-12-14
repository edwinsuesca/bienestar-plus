(function () {
  'use strict';
  var BP = (window.BP = window.BP || {});

  BP.qs = function (sel, root) {
    return (root || document).querySelector(sel);
  };
  BP.qsa = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };
  BP.on = function (target, type, fn) {
    target.addEventListener(type, fn);
  };
  BP.delegate = function (root, type, selector, fn) {
    root.addEventListener(type, function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest(selector) : null;
      if (el && root.contains(el)) fn(ev, el);
    });
  };

  BP.escapeHtml = function (value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };
  BP.escapeAttr = function (value) {
    return BP.escapeHtml(value).replace(/\n/g, '&#10;');
  };
  BP.escapeRegExp = function (value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  };

  var copFormatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  });
  BP.formatCOP = function (value) {
    var n = Number(value) || 0;
    return copFormatter.format(n).replace(/\u00A0/g, ' ').replace(/\s/g, ' ');
  };
  BP.formatNumber = function (value) {
    return new Intl.NumberFormat('es-CO').format(Number(value) || 0);
  };
  BP.normalize = function (value) {
    return String(value == null ? '' : value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  };
  BP.slugify = function (value) {
    return BP.normalize(value)
      .replace(/ñ/g, 'n')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };
  BP.capitalize = function (value) {
    var s = String(value == null ? '' : value);
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  BP.truncate = function (value, len) {
    var s = String(value || '');
    return s.length > len ? s.slice(0, len - 1).trimEnd() + '…' : s;
  };
  BP.debounce = function (fn, wait) {
    var t;
    return function () {
      var args = arguments;
      var ctx = this;
      clearTimeout(t);
      t = setTimeout(function () {
        fn.apply(ctx, args);
      }, wait || 250);
    };
  };
  BP.clamp = function (n, min, max) {
    return Math.min(Math.max(Number(n) || 0, min), max);
  };
  BP.uid = function (prefix) {
    return (prefix || 'id') + '-' + Math.random().toString(36).slice(2, 9);
  };
  BP.pad = function (n, len) {
    return String(n).padStart(len || 2, '0');
  };

  BP.formatDate = function (iso, opts) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('es-CO', opts || { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
  };
  BP.formatDateTime = function (iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    var date = new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
    var time = new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true }).format(d);
    return date + ' · ' + time;
  };
  BP.formatTime = function (iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true }).format(d);
  };
  BP.formatPhoneDisplay = function (phone) {
    var digits = String(phone || '').replace(/\D/g, '');
    if (digits.length === 10) {
      return digits.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
    }
    return String(phone || '');
  };
  BP.isSameDay = function (a, b) {
    var da = new Date(a);
    var db = b ? new Date(b) : new Date();
    return (
      da.getFullYear() === db.getFullYear() &&
      da.getMonth() === db.getMonth() &&
      da.getDate() === db.getDate()
    );
  };
  BP.daysAgo = function (n) {
    var d = new Date();
    d.setDate(d.getDate() - n);
    return d;
  };
  BP.hoursAgo = function (n) {
    var d = new Date();
    d.setHours(d.getHours() - n);
    return d;
  };

  BP.basePath = function () {
    return document.body && document.body.getAttribute('data-base') ? document.body.getAttribute('data-base') : '';
  };
  BP.url = function (path) {
    if (!path) return BP.basePath() || 'index.html';
    if (/^(https?:|mailto:|tel:|wa\.me|\/\/|#)/.test(path)) return path;
    return BP.basePath() + path.replace(/^\//, '');
  };
  BP.asset = function (path) {
    return BP.url('assets/' + path.replace(/^\/?assets\//, ''));
  };

  BP.getQuery = function () {
    var out = {};
    var qs = window.location.search.replace(/^\?/, '');
    if (!qs) return out;
    qs.split('&').forEach(function (pair) {
      var parts = pair.split('=');
      if (!parts[0]) return;
      var key = decodeURIComponent(parts[0]);
      var val = parts.length > 1 ? decodeURIComponent(parts.slice(1).join('=')) : '';
      if (out[key] === undefined) {
        out[key] = val;
      } else if (Array.isArray(out[key])) {
        out[key].push(val);
      } else {
        out[key] = [out[key], val];
      }
    });
    return out;
  };
  BP.setQuery = function (params) {
    var qs = Object.keys(params)
      .filter(function (k) {
        return params[k] !== undefined && params[k] !== null && params[k] !== '';
      })
      .map(function (k) {
        return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
      })
      .join('&');
    var base = window.location.pathname;
    try {
      window.history.replaceState({}, '', base + (qs ? '?' + qs : ''));
    } catch (e) {
    }
  };

  BP.copyText = function (text) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        return true;
      } catch (e) {
        return false;
      } finally {
        document.body.removeChild(ta);
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () {
        return Promise.resolve(fallback());
      });
    }
    return Promise.resolve(fallback());
  };

  BP.downloadText = function (filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    }, 100);
  };

  BP.openDialog = function (dialog) {
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    document.body.classList.add('dialog-open');
    var first = dialog.querySelector('input, select, textarea, button');
    if (first) {
      setTimeout(function () {
        try {
          first.focus();
        } catch (e) {
        }
      }, 60);
    }
  };
  BP.closeDialog = function (dialog) {
    if (dialog && dialog.open) dialog.close();
    if (!document.querySelector('dialog[open]')) {
      document.body.classList.remove('dialog-open');
    }
  };
  BP.initDialogClose = function (dialog) {
    if (!dialog) return;
    dialog.addEventListener('click', function (ev) {
      if (ev.target === dialog) BP.closeDialog(dialog);
    });
    dialog.addEventListener('close', function () {
      if (!document.querySelector('dialog[open]')) {
        document.body.classList.remove('dialog-open');
      }
    });
  };

  BP.toast = function (message, type) {
    var region = document.getElementById('toast-region');
    if (!region) return;
    var icons = { success: 'check-circle', error: 'x-circle', warning: 'alert-triangle', info: 'info' };
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' toast--' + type : '');
    el.setAttribute('role', 'status');
    el.innerHTML =
      '<span>' + BP.icon(icons[type] || 'info', 'icon--lg') + '</span><span>' + BP.escapeHtml(message) + '</span>';
    region.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-leaving');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 300);
    }, 4200);
  };

  BP.confirmDialog = function (opts) {
    opts = opts || {};
    var dialog = document.getElementById('confirm-dialog');
    if (!dialog) return Promise.resolve(true);
    var title = document.getElementById('confirm-title');
    var message = document.getElementById('confirm-message');
    var okBtn = document.getElementById('confirm-ok');
    if (title) title.textContent = opts.title || '¿Confirmar la acción?';
    if (message) message.textContent = opts.message || '';
    if (okBtn) {
      okBtn.textContent = opts.confirmText || 'Confirmar';
      okBtn.className = 'btn ' + (opts.danger ? 'btn--danger' : 'btn--primary');
    }
    return new Promise(function (resolve) {
      function done(value) {
        BP.closeDialog(dialog);
        okBtn.removeEventListener('click', onOk);
        dialog.removeEventListener('cancel', onCancel);
        var cancelBtn = document.getElementById('confirm-cancel');
        if (cancelBtn) cancelBtn.removeEventListener('click', onCancel);
        resolve(value);
      }
      function onOk() {
        done(true);
      }
      function onCancel() {
        done(false);
      }
      okBtn.addEventListener('click', onOk);
      var cancelBtn = document.getElementById('confirm-cancel');
      if (cancelBtn) cancelBtn.addEventListener('click', onCancel);
      dialog.addEventListener('cancel', onCancel);
      BP.openDialog(dialog);
    });
  };

  BP.prefersReducedMotion = function () {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  BP.initReveal = function () {
    var els = BP.qsa('.reveal');
    if (!els.length) return;
    if (BP.prefersReducedMotion() || !('IntersectionObserver' in window)) {
      els.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    els.forEach(function (el) {
      io.observe(el);
    });
  };

  BP.hydrateIcons = function (root) {
    BP.qsa('[data-icon]', root || document).forEach(function (el) {
      var name = el.getAttribute('data-icon');
      var cls = el.getAttribute('data-icon-class') || '';
      el.innerHTML = BP.icon(name, cls);
      el.removeAttribute('data-icon');
    });
  };
})();
