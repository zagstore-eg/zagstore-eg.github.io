/* ZAG Store — site logic.
   Security notes:
   - Product text is only ever inserted with textContent / setAttribute (never innerHTML), so names can't inject HTML.
   - Image paths are validated (must be images/<safe-name>) before use.
   - WhatsApp messages are built as plain text and encoded once with encodeURIComponent. */
(function () {
  'use strict';

  var WA_NUMBER = '201201351841';
  var CURRENCY = 'ج.م';
  var SAFE_IMG = /^images\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function waLink(text) {
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(text);
  }
  function openWa(text) {
    window.open(waLink(text), '_blank', 'noopener,noreferrer');
  }
  function money(n) { return n + ' ' + CURRENCY; }

  // ---------- Load + validate products ----------
  function cleanProducts(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.forEach(function (p) {
      if (!p || p.hidden === true) return;
      var price = Number(p.price);
      if (typeof p.name !== 'string' || !p.name.trim() || !isFinite(price) || price < 0) return;
      var old = (p.oldPrice === null || p.oldPrice === undefined || p.oldPrice === '') ? null : Number(p.oldPrice);
      if (old !== null && (!isFinite(old) || old <= price)) old = null;
      out.push({
        id: String(p.id),
        name: p.name.trim().slice(0, 120),
        image: (typeof p.image === 'string' && SAFE_IMG.test(p.image)) ? p.image : null,
        price: price,
        oldPrice: old,
        tag: (typeof p.tag === 'string' && p.tag.trim()) ? p.tag.trim().slice(0, 30) : null,
        tagStyle: p.tagStyle === 'info' ? 'info' : 'sale'
      });
    });
    return out;
  }

  var products = cleanProducts(window.PRODUCTS);
  var byId = {};
  products.forEach(function (p) { byId[p.id] = p; });

  // ---------- Render grid ----------
  function renderGrid() {
    var grid = $('productsGrid');
    if (!grid) return;
    grid.textContent = '';
    if (!products.length) {
      grid.appendChild(el('p', 'grid-note', 'المنتجات مش متاحة دلوقتي — كلمنا على واتساب ونساعدك.'));
      return;
    }
    products.forEach(function (p) {
      var card = el('div', 'pcard reveal show');

      var imgWrap = el('div', 'pcard-img');
      if (p.tag) imgWrap.appendChild(el('span', 'badge' + (p.tagStyle === 'info' ? ' info' : ''), p.tag));
      if (p.image) {
        var img = el('img');
        img.setAttribute('src', p.image);
        img.setAttribute('alt', p.name);
        img.setAttribute('loading', 'lazy');
        imgWrap.appendChild(img);
      }
      card.appendChild(imgWrap);

      var body = el('div', 'pcard-body');
      body.appendChild(el('h3', null, p.name));
      var row = el('div', 'price-row');
      if (p.oldPrice !== null) row.appendChild(el('span', 'price-old', money(p.oldPrice)));
      row.appendChild(el('span', 'price-new', money(p.price)));
      body.appendChild(row);

      var actions = el('div', 'pcard-actions');
      var add = el('button', 'add-cart', 'أضف للسلة');
      add.type = 'button';
      add.addEventListener('click', function () { addToCart(p.id); });
      var order = el('button', 'order-now', 'اطلب الآن');
      order.type = 'button';
      order.addEventListener('click', function () {
        openWa('السلام عليكم، عايز أطلب: ' + p.name + ' بسعر ' + money(p.price));
      });
      actions.appendChild(add);
      actions.appendChild(order);
      body.appendChild(actions);

      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  // ---------- Reviews ----------
  function cleanReviews(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.forEach(function (r) {
      if (!r || r.hidden === true) return;
      var text = (typeof r.text === 'string') ? r.text.trim().slice(0, 400) : '';
      var image = (typeof r.image === 'string' && SAFE_IMG.test(r.image)) ? r.image : null;
      if (!text && !image) return;
      var stars = Math.round(Number(r.stars));
      if (!(stars >= 1 && stars <= 5)) stars = 5;
      var name = (typeof r.name === 'string') ? r.name.trim().slice(0, 40) : '';
      out.push({ name: name, text: text, image: image, stars: stars });
    });
    return out;
  }
  function renderReviews() {
    var section = $('reviews'), grid = $('reviewsGrid');
    if (!section || !grid) return;
    var list = cleanReviews(window.REVIEWS);
    grid.textContent = '';
    if (!list.length) { section.hidden = true; return; }
    list.forEach(function (r) {
      var card = el('div', 'test-card reveal show');
      if (r.image) {
        var im = el('img', 'rv-img');
        im.setAttribute('src', r.image);
        im.setAttribute('alt', 'رأي عميل');
        im.setAttribute('loading', 'lazy');
        card.appendChild(im);
      }
      card.appendChild(el('div', 'stars', '★'.repeat(r.stars)));
      if (r.text) card.appendChild(el('p', 'rv-text', r.text));
      var who = r.name || 'عميل';
      var user = el('div', 'test-user');
      user.appendChild(el('div', 'avatar', Array.from(who)[0]));
      var meta = el('div');
      meta.appendChild(el('h4', null, who));
      user.appendChild(meta);
      card.appendChild(user);
      grid.appendChild(card);
    });
    section.hidden = false;
  }

  // ---------- Cart ----------
  var cart = []; // array of product ids

  function setCartOpen(open) {
    $('cartDrawer').classList.toggle('open', open);
    $('overlay').classList.toggle('show', open);
  }
  function addToCart(id) {
    if (!byId[id]) return;
    cart.push(id);
    renderCart();
    setCartOpen(true);
  }
  function renderCart() {
    var wrap = $('cartItems');
    $('cartCount').textContent = String(cart.length);
    wrap.textContent = '';
    if (!cart.length) {
      wrap.appendChild(el('div', 'cart-empty', 'السلة فاضية — ضيف منتجات من قسم المنتجات 🛍'));
      $('cartTotal').textContent = money(0);
      return;
    }
    var total = 0;
    cart.forEach(function (id, idx) {
      var p = byId[id];
      if (!p) return;
      total += p.price;
      var item = el('div', 'cart-item');
      var imgBox = el('div', 'ci-img');
      if (p.image) {
        var im = el('img');
        im.setAttribute('src', p.image);
        im.setAttribute('alt', p.name);
        imgBox.appendChild(im);
      }
      var info = el('div', 'ci-info');
      info.appendChild(el('h5', null, p.name));
      info.appendChild(el('span', null, money(p.price)));
      var rm = el('button', 'ci-remove', '✕');
      rm.type = 'button';
      rm.setAttribute('aria-label', 'احذف ' + p.name);
      rm.addEventListener('click', function () { cart.splice(idx, 1); renderCart(); });
      item.appendChild(imgBox);
      item.appendChild(info);
      item.appendChild(rm);
      wrap.appendChild(item);
    });
    $('cartTotal').textContent = money(total);
  }
  function checkout() {
    if (!cart.length) return;
    var total = 0;
    var lines = ['السلام عليكم، عايز أطلب المنتجات دي:'];
    cart.forEach(function (id) {
      var p = byId[id];
      if (!p) return;
      total += p.price;
      lines.push('- ' + p.name + ' (' + money(p.price) + ')');
    });
    lines.push('الإجمالي: ' + money(total));
    openWa(lines.join('\n'));
  }

  // ---------- Repair form ----------
  function sendRepair() {
    var model = $('repairPhoneModel').value.trim().slice(0, 80);
    var issue = $('repairIssueType').value;
    var contact = $('repairContactNumber').value.trim().slice(0, 30);
    if (!model || $('repairIssueType').selectedIndex === 0 || !contact) {
      alert('من فضلك اكتب موديل الموبايل واختار نوع العطل واكتب رقم التواصل قبل الإرسال.');
      return;
    }
    openWa('السلام عليكم، عايز أحجز صيانة:\nموديل الموبايل: ' + model + '\nالعطل: ' + issue + '\nرقم التواصل: ' + contact);
  }

  // ---------- Wire up ----------
  renderGrid();
  renderReviews();
  renderCart();

  $('cartBtn').addEventListener('click', function () { setCartOpen(!$('cartDrawer').classList.contains('open')); });
  $('cartClose').addEventListener('click', function () { setCartOpen(false); });
  $('overlay').addEventListener('click', function () { setCartOpen(false); });
  $('checkoutBtn').addEventListener('click', checkout);
  $('repairSend').addEventListener('click', sendRepair);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setCartOpen(false); });

  Array.prototype.forEach.call(document.querySelectorAll('.faq-item'), function (item) {
    item.addEventListener('click', function () { item.classList.toggle('open'); });
  });

  // Scroll reveal
  if ('IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) e.target.classList.add('show'); });
    }, { threshold: 0.1 });
    Array.prototype.forEach.call(document.querySelectorAll('.reveal'), function (n) { obs.observe(n); });
  } else {
    Array.prototype.forEach.call(document.querySelectorAll('.reveal'), function (n) { n.classList.add('show'); });
  }
})();
