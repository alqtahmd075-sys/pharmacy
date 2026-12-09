/* ============================================================
   ALHADY Pharmacy — نواة التطبيق: أدوات مساعدة، سلة، راوتر،
   صفحات: الرئيسية / الأدوية / تفاصيل الدواء
   ============================================================ */
(function () {
  "use strict";
  const D = window.HADY, S = D.settings, P = D.products, C = D.categories;
  const V = (window.HV = window.HV || {});

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const money = (n) => Number(n || 0).toLocaleString("ar-EG") + " ج.م";
  const byId = (id) => P.find((p) => p.id === id);
  const catOf = (id) => C.find((c) => c.id === id) || { name: "", icon: "💊", color: "#EAF1FF", accent: "#2F6FED" };
  const digits = (v) => String(v || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\s\-()]/g, "");
  const pad = (n) => String(n).padStart(2, "0");

  const LS = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------------- toast ---------------- */
  let toastT = null;
  function toast(msg, kind) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.className = "toast show " + (kind || "");
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.className = "toast " + (kind || ""); }, 2600);
  }

  /* ---------------- cart ---------------- */
  const CART = (window.HCART = {
    items() { return LS.get("hady_cart", []).filter((l) => byId(l.id) && l.qty > 0); },
    save(a) { LS.set("hady_cart", a); badge(); },
    add(id, qty) {
      const p = byId(id); if (!p) return;
      const a = this.items(), line = a.find((l) => l.id === id);
      const max = Math.max(1, p.stock);
      if (line) line.qty = Math.min(max, line.qty + (qty || 1));
      else a.push({ id: id, qty: Math.min(max, qty || 1) });
      this.save(a);
    },
    setQty(id, q) {
      const p = byId(id); const a = this.items(); const line = a.find((l) => l.id === id);
      if (!line) return;
      line.qty = Math.max(1, Math.min(Math.max(1, p.stock), q));
      this.save(a);
    },
    remove(id) { this.save(this.items().filter((l) => l.id !== id)); },
    clear() { this.save([]); },
    count() { return this.items().reduce((s, l) => s + l.qty, 0); },
    subtotal() { return this.items().reduce((s, l) => s + l.qty * byId(l.id).price, 0); },
    delivery() {
      const sub = this.subtotal();
      if (!sub) return 0;
      return sub >= S.freeDeliveryOver ? 0 : S.deliveryFee;
    },
    total() { return this.subtotal() + this.delivery(); }
  });

  function badge() {
    const n = CART.count();
    const b = $("#cartBadge");
    if (b) { b.textContent = n.toLocaleString("ar-EG"); b.style.display = n ? "grid" : "grid"; }
  }

  /* ---------------- product card ---------------- */
  function card(p) {
    const c = catOf(p.cat);
    const off = p.old && p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
    let flag = "";
    if (p.stock <= 0) flag = '<span class="p-flag off">غير متوفر</span>';
    else if (p.rx) flag = '<span class="p-flag rx">بروشتة</span>';
    else if (p.tag) flag = '<span class="p-flag">' + esc(p.tag) + "</span>";
    return (
      '<article class="p-card">' +
        '<a href="#/product/' + p.id + '" class="p-tile' + (p.img ? " pimg i" + p.img : "") + '" aria-label="' + esc(p.name) + '">' + flag +
          (p.img ? "" : "<span>" + p.icon + "</span>") + "</a>" +
        '<div class="p-body">' +
          '<span class="p-cat">' + esc(c.name) + "</span>" +
          '<a href="#/product/' + p.id + '"><h3 class="p-name">' + esc(p.name) + "</h3></a>" +
          '<span class="p-brand">' + esc(p.brand) + " • " + esc(p.unit) + "</span>" +
          '<div class="rating">⭐ <b>' + p.rating + "</b> <span>(" + p.reviews + " تقييم)</span></div>" +
          '<div class="p-foot">' +
            '<div class="p-price"><b>' + money(p.price) + "</b>" + (off ? "<s>" + money(p.old) + "</s>" : "") + "</div>" +
            '<button class="p-add" data-add="' + p.id + '" aria-label="أضف ' + esc(p.name) + ' للسلة"' + (p.stock <= 0 ? " disabled" : "") + ">+</button>" +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  /* ---------------- views ---------------- */
  V.home = {
    render() {
      const featured = P.filter((p) => p.featured).slice(0, 8);
      const best = P.filter((p) => p.rating >= 4.6).slice(0, 8);
      return (
        '<section class="hero"><div class="wrap">' +
          '<div>' +
            '<span class="eyebrow">🚚 توصيل خلال 60 دقيقة داخل القاهرة والجيزة</span>' +
            "<h1>الدوا اللي محتاجه <em>بيوصلك</em><br>من أقرب فرع ليك</h1>" +
            '<p class="lead">اطلب من ALHADY Pharmacy أونلاين: أدوية ومستلزمات من فروعنا، بأسعار واضحة، وصيدلي بيراجع كل طلب قبل ما يخرج.</p>' +
            '<form class="hero-search" id="heroSearch">' +
              '<input id="heroQ" type="search" placeholder="ابحث باسم الدوا أو الشركة… مثال: بانادول" aria-label="ابحث عن دواء">' +
              '<button class="btn" type="submit">ابحث 🔍</button>' +
            "</form>" +
            '<div class="hero-stats">' +
              "<div><b>" + P.length + "</b><span>دواء ومستلزم طبي</span></div>" +
              "<div><b>" + C.length + "</b><span>قسم رئيسي</span></div>" +
              "<div><b>4.8</b><span>تقييم العملاء</span></div>" +
            "</div>" +
          "</div>" +
          '<aside class="hero-card">' +
            "<h3>ليه تطلب مننا؟</h3><ul>" +
              '<li><i>🧑‍⚕️</i><div><b>صيدلي مرخّص</b>بيراجع كل طلب وروشتة قبل الصرف</div></li>' +
              '<li><i>⏱️</i><div><b>توصيل سريع</b>خلال 60 دقيقة داخل القاهرة والجيزة</div></li>' +
              '<li><i>💵</i><div><b>دفع عند الاستلام</b>أو تحويل على إنستاباي</div></li>' +
              '<li><i>🔄</i><div><b>استبدال خلال 7 أيام</b>على الأدوية غير المفتوحة</div></li>' +
            "</ul>" +
          "</aside>" +
        "</div></section>" +

        '<section class="section"><div class="wrap">' +
          '<div class="section-head"><div><h2>تسوّق حسب القسم</h2><p>اختار القسم وهتلاقي كل اللي محتاجه</p></div>' +
            '<a href="#/shop">كل الأدوية ←</a></div>' +
          '<div class="cat-grid">' +
            C.map(function (c) {
              const n = P.filter((p) => p.cat === c.id).length;
              return '<a class="cat-card" href="#/shop?cat=' + c.id + '">' +
                '<div class="ico" style="background:' + c.color + ';color:' + c.accent + '">' + c.icon + "</div>" +
                "<b>" + esc(c.name) + "</b><span>" + n + " منتج</span></a>";
            }).join("") +
          "</div>" +
        "</div></section>" +

        '<section class="section"><div class="wrap">' +
          '<a class="promo" href="#/shop">' +
            '<div class="promo-txt"><span class="promo-tag">عروض الأسبوع</span>' +
              '<h2>خصم لحد ٣٠٪ على الفيتامينات والمكملات</h2>' +
              '<p>أكثر من ٣٦ دواء ومستلزم طبي، والتوصيل مجاني للطلبات فوق ٣٥٠ ج.م.</p>' +
              '<span class="btn">تسوّق العروض ←</span></div>' +
            '<div class="promo-img"><img src="banner.jpg" alt="عروض ALHADY Pharmacy"></div>' +
          '</a>' +
        '</div></section>' +

        '<section class="section alt"><div class="wrap">' +
          '<div class="section-head"><div><h2>الأكثر طلبًا</h2><p>أدوية ومستلزمات بيطلبها عملاؤنا كل يوم</p></div>' +
            '<a href="#/shop?sort=rating">شوف الكل ←</a></div>' +
          '<div class="grid-products">' + featured.map(card).join("") + "</div>" +
        "</div></section>" +

        '<section class="section"><div class="wrap">' +
          '<div class="section-head"><div><h2>إزاي بيوصلك الطلب؟</h2><p>3 خطوات بس من الطلب لحد باب البيت</p></div></div>' +
          '<div class="steps">' +
            '<div class="step"><b>اختار وضيف للسلة</b><p>ابحث باسم الدوا أو اختار من الأقسام وضيف الكمية اللي محتاجها.</p></div>' +
            '<div class="step"><b>أكد بياناتك</b><p>اكتب العنوان والموبايل، واختار ميعاد التوصيل وطريقة الدفع.</p></div>' +
            '<div class="step"><b>الصيدلي يراجع ويبعت</b><p>بنراجع الطلب والروشتة، وبعدها الطلب يتحرك لحد باب البيت.</p></div>' +
          "</div>" +
        "</div></section>" +

        '<section class="section alt"><div class="wrap">' +
          '<div class="section-head"><div><h2>مضمونين مع كل طلب</h2></div></div>' +
          '<div class="feat-grid">' +
            '<div class="feat"><div class="ico">🧾</div><b>فاتورة واضحة</b><p>كل الأسعار ظاهرة قبل الدفع، ومن غير رسوم مخفية.</p></div>' +
            '<div class="feat"><div class="ico">📞</div><b>متابعة بشرية</b><p>فريق الصيدلية بيتواصل معاك لتأكيد الطلب والروشتة.</p></div>' +
            '<div class="feat"><div class="ico">📦</div><b>تغليف آمن</b><p>الأدوية بتتغلف بطريقة تحافظ على سلامتها لحد الاستلام.</p></div>' +
            '<div class="feat"><div class="ico">🔒</div><b>بياناتك محفوظة</b><p>بياناتك تُستخدم لتوصيل الطلب فقط.</p></div>' +
          "</div>" +
        "</div></section>" +

        '<section class="section"><div class="wrap">' +
          '<div class="section-head"><div><h2>الأعلى تقييمًا</h2></div><a href="#/shop">كل المنتجات ←</a></div>' +
          '<div class="grid-products">' + best.map(card).join("") + "</div>" +
        "</div></section>"
      );
    },
    mount() {
      const f = $("#heroSearch");
      if (f) f.addEventListener("submit", function (e) {
        e.preventDefault();
        const q = ($("#heroQ").value || "").trim();
        location.hash = "#/shop" + (q ? "?q=" + encodeURIComponent(q) : "");
      });
    }
  };

  V.shop = {
    render(seg, params) {
      const q = (params.get("q") || "").trim();
      const cat = params.get("cat") || "";
      const sort = params.get("sort") || "pop";
      const rxOnly = params.get("rx") === "1";
      let list = P.slice();
      if (cat) list = list.filter((p) => p.cat === cat);
      if (rxOnly) list = list.filter((p) => p.rx);
      if (q) {
        const needle = q.toLowerCase();
        list = list.filter((p) =>
          (p.name + " " + p.brand + " " + p.uses + " " + p.desc + " " + catOf(p.cat).name).toLowerCase().includes(needle)
        );
      }
      if (sort === "low") list.sort((a, b) => a.price - b.price);
      else if (sort === "high") list.sort((a, b) => b.price - a.price);
      else if (sort === "rating") list.sort((a, b) => b.rating - a.rating);
      else list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.reviews - a.reviews);

      const link = (o) => {
        const p = new URLSearchParams();
        const nq = o.q != null ? o.q : q, nc = o.cat != null ? o.cat : cat;
        const ns = o.sort != null ? o.sort : sort, nr = o.rx != null ? o.rx : rxOnly;
        if (nq) p.set("q", nq);
        if (nc) p.set("cat", nc);
        if (ns && ns !== "pop") p.set("sort", ns);
        if (nr) p.set("rx", "1");
        const s = p.toString();
        return "#/shop" + (s ? "?" + s : "");
      };

      return (
        '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a> ‹ <span>' + (cat ? esc(catOf(cat).name) : "كل الأدوية") + "</span></div></div>" +
        '<section class="section tight"><div class="wrap">' +
          '<div class="section-head"><div><h2>' + (cat ? esc(catOf(cat).name) : "كل الأدوية والمستلزمات") + "</h2>" +
            "<p>" + (q ? 'نتائج البحث عن: "' + esc(q) + '"' : "ابحث أو اختار القسم اللي محتاجه") + "</p></div>" +
            '<form class="search-pill" id="shopSearch" style="min-width:280px"><span>🔍</span>' +
              '<input type="search" id="shopQ" value="' + esc(q) + '" placeholder="ابحث باسم الدوا…" aria-label="بحث"></form>' +
          "</div>" +
          '<div class="shop">' +
            '<aside class="filters">' +
              '<div class="f-group"><h4>الأقسام</h4>' +
                '<a class="f-opt" href="' + link({ cat: "" }) + '"><span>كل الأقسام</span><span class="cnt">' + P.length + "</span></a>" +
                C.map(function (c) {
                  const n = P.filter((p) => p.cat === c.id).length;
                  const on = cat === c.id;
                  return '<a class="f-opt" href="' + link({ cat: c.id }) + '" style="' + (on ? "color:var(--brand-dark);font-weight:800" : "") + '">' +
                    "<span>" + c.icon + " " + esc(c.name) + '</span><span class="cnt">' + n + "</span></a>";
                }).join("") +
              "</div>" +
              '<div class="f-group"><h4>نوع الدواء</h4>' +
                '<a class="f-opt" href="' + link({ rx: false }) + '" style="' + (!rxOnly ? "color:var(--brand-dark);font-weight:800" : "") + '"><span>كل الأدوية</span></a>' +
                '<a class="f-opt" href="' + link({ rx: true }) + '" style="' + (rxOnly ? "color:var(--brand-dark);font-weight:800" : "") + '"><span>بتحتاج روشتة فقط</span><span class="cnt">' + P.filter((p) => p.rx).length + "</span></a>" +
              "</div>" +
              '<div class="f-group"><h4>ترتيب</h4>' +
                ["pop|الأكثر طلبًا", "low|الأرخص أولًا", "high|الأغلى أولًا", "rating|الأعلى تقييمًا"].map(function (o) {
                  const parts = o.split("|");
                  return '<a class="f-opt" href="' + link({ sort: parts[0] }) + '" style="' + (sort === parts[0] ? "color:var(--brand-dark);font-weight:800" : "") + '"><span>' + parts[1] + "</span></a>";
                }).join("") +
              "</div>" +
            "</aside>" +
            "<div>" +
              '<div class="shop-bar"><span class="res"><b>' + list.length + "</b> منتج متاح</span>" +
                '<select id="shopSort" aria-label="ترتيب النتائج">' +
                  '<option value="pop"' + (sort === "pop" ? " selected" : "") + ">الأكثر طلبًا</option>" +
                  '<option value="low"' + (sort === "low" ? " selected" : "") + ">الأرخص أولًا</option>" +
                  '<option value="high"' + (sort === "high" ? " selected" : "") + ">الأغلى أولًا</option>" +
                  '<option value="rating"' + (sort === "rating" ? " selected" : "") + ">الأعلى تقييمًا</option>" +
                "</select></div>" +
              (list.length
                ? '<div class="grid-products">' + list.map(card).join("") + "</div>"
                : '<div class="empty"><div class="ico">🔍</div><h3>مفيش نتائج مطابقة</h3><p>جرّب كلمة تانية أو شوف قسم مختلف.</p><a class="btn btn-ghost" href="#/shop">اعرض كل الأدوية</a></div>') +
            "</div>" +
          "</div>" +
        "</div></section>"
      );
    },
    mount(seg, params) {
      const f = $("#shopSearch");
      if (f) f.addEventListener("submit", function (e) {
        e.preventDefault();
        const p = new URLSearchParams(location.hash.split("?")[1] || "");
        const v = ($("#shopQ").value || "").trim();
        if (v) p.set("q", v); else p.delete("q");
        location.hash = "#/shop" + (p.toString() ? "?" + p.toString() : "");
      });
      const s = $("#shopSort");
      if (s) s.addEventListener("change", function () {
        const p = new URLSearchParams(location.hash.split("?")[1] || "");
        if (s.value === "pop") p.delete("sort"); else p.set("sort", s.value);
        location.hash = "#/shop" + (p.toString() ? "?" + p.toString() : "");
      });
    }
  };

  V.product = {
    render(seg) {
      const p = byId(seg[0]);
      if (!p) return '<div class="wrap"><div class="empty" style="margin:40px 0"><div class="ico">💊</div><h3>الدواء غير موجود</h3><p>يمكن الرابط قديم أو المنتج اتشال.</p><a class="btn" href="#/shop">ارجع للأدوية</a></div></div>';
      const c = catOf(p.cat);
      const off = p.old && p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
      const related = P.filter((x) => x.cat === p.cat && x.id !== p.id).slice(0, 4);
      return (
        '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a> ‹ <a href="#/shop">الأدوية</a> ‹ <a href="#/shop?cat=' + p.cat + '">' + esc(c.name) + "</a> ‹ <span>" + esc(p.name) + "</span></div>" +
        '<div class="pd">' +
          '<div><div class="pd-media' + (p.img ? " pimg i" + p.img : "") + '">' + (p.img ? "" : "<span>" + p.icon + "</span>") + "</div>" +
            '<div class="assurance">' +
              "<div><b>توصيل 60 دقيقة</b>داخل القاهرة والجيزة</div>" +
              "<div><b>دفع عند الاستلام</b>أو إنستاباي</div>" +
              "<div><b>استبدال 7 أيام</b>على العبوات المغلقة</div>" +
            "</div></div>" +
          '<div class="pd-info">' +
            '<span class="p-cat">' + esc(c.name) + "</span>" +
            "<h1>" + esc(p.name) + "</h1>" +
            '<div class="pd-meta"><span>' + esc(p.brand) + "</span><span>•</span><span>" + esc(p.unit) + "</span><span>•</span>" +
              '<span class="rating">⭐ <b>' + p.rating + "</b> (" + p.reviews + " تقييم)</span>" +
              (p.stock > 0 ? '<span class="pill ok">متوفر (' + p.stock + " عبوة)</span>" : '<span class="pill bad">غير متوفر حاليًا</span>') +
              (p.rx ? '<span class="pill warn">يُصرف بروشتة طبية</span>' : "") +
            "</div>" +
            '<div class="pd-price"><b>' + money(p.price) + "</b>" + (off ? "<s>" + money(p.old) + '</s><span class="save">وفّر ' + off + "%</span>" : "") + "</div>" +
            '<p class="pd-desc">' + esc(p.desc) + "</p>" +
            '<div class="buy-row">' +
              '<div class="qty"><button type="button" data-step="-1" aria-label="تقليل">−</button>' +
                '<input id="pdQty" type="number" value="1" min="1" max="' + Math.max(1, p.stock) + '" aria-label="الكمية">' +
                '<button type="button" data-step="1" aria-label="زيادة">+</button></div>' +
              '<button class="btn btn-block" id="pdAdd" data-add-qty="' + p.id + '"' + (p.stock <= 0 ? " disabled" : "") + ">أضف للسلة 🛒</button>" +
            "</div>" +
            (p.rx ? '<div class="note">⚠️ الدواء ده بيحتاج روشتة طبيب. اكتب رقم الروشتة في ملاحظات الطلب، والصيدلي هيتواصل معاك لتأكيدها قبل الصرف.</div>' : "") +
            '<div class="tabs" id="pdTabs">' +
              '<button class="active" data-tab="uses">الاستخدام</button>' +
              '<button data-tab="dose">الجرعة</button>' +
              '<button data-tab="warn">تحذيرات</button>' +
            "</div>" +
            '<div class="tab-panel" id="pdPanel">' + esc(p.uses || p.desc) + "</div>" +
          "</div>" +
        "</div>" +
        (related.length ? '<section class="section tight"><div class="section-head"><div><h2>من نفس القسم</h2></div><a href="#/shop?cat=' + p.cat + '">شوف الكل ←</a></div><div class="grid-products">' + related.map(card).join("") + "</div></section>" : "") +
        "</div>"
      );
    },
    mount(seg) {
      const p = byId(seg[0]); if (!p) return;
      const qty = $("#pdQty");
      $$("[data-step]").forEach(function (b) {
        b.addEventListener("click", function () {
          const d = Number(b.dataset.step);
          qty.value = Math.max(1, Math.min(Math.max(1, p.stock), Number(qty.value || 1) + d));
        });
      });
      const add = $("#pdAdd");
      if (add) add.addEventListener("click", function () {
        CART.add(p.id, Math.max(1, Number(qty.value || 1)));
        toast("تمت إضافة " + p.name + " للسلة ✓", "ok");
      });
      const tabs = { uses: p.uses || p.desc, dose: p.dose || "حسب تعليمات الطبيب أو النشرة الداخلية.", warn: p.warn || "يُحفظ بعيدًا عن متناول الأطفال." };
      $("#pdTabs").addEventListener("click", function (e) {
        const b = e.target.closest("[data-tab]"); if (!b) return;
        $$("#pdTabs button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        $("#pdPanel").textContent = tabs[b.dataset.tab] || "";
      });
    }
  };

  /* ---------------- router ---------------- */
  function navActive(name) {
    $$(".nav-links a").forEach(function (a) {
      a.classList.toggle("active", a.dataset.nav === name || (name === "product" && a.dataset.nav === "shop"));
    });
    var tab = name === "product" ? "shop" : name === "checkout" || name === "done" ? "cart" : name;
    $$(".tabbar a").forEach(function (a) {
      a.classList.toggle("active", a.dataset.tab === tab);
    });
  }

  function route() {
    const raw = (location.hash || "#/").replace(/^#\/?/, "");
    const parts = raw.split("?");
    const seg = parts[0].split("/").filter(Boolean);
    const params = new URLSearchParams(parts[1] || "");
    const name = seg[0] || "home";
    const view = V[name] || V.home;
    const el = $("#view");
    if (!el) return;
    el.innerHTML = view.render(seg.slice(1), params);
    navActive(name);
    if (view.mount) view.mount(seg.slice(1), params);
    badge();
    window.scrollTo(0, 0);
  }

  /* ---------------- global delegation ---------------- */
  document.addEventListener("click", function (e) {
    const add = e.target.closest("[data-add]");
    if (add) {
      e.preventDefault();
      const p = byId(add.dataset.add);
      CART.add(add.dataset.add, 1);
      if (p) toast("تمت إضافة " + p.name + " للسلة ✓", "ok");
    }
  });

  window.HADY_APP = { route: route, toast: toast, money: money, esc: esc, byId: byId, catOf: catOf, digits: digits, LS: LS, pad: pad, card: card, CART: CART, $: $, $$: $$ };

  document.addEventListener("DOMContentLoaded", function () {
    const y = $("#year"); if (y) y.textContent = new Date().getFullYear();
    window.addEventListener("hashchange", route);
    route();
  });
})();
