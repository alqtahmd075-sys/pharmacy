/* ============================================================
   ALHADY Pharmacy — السلة / إتمام الطلب / تتبع الطلب / لوحة التحكم
   الطلبات بقت بتتخزن على السيرفر عن طريق /api، مش على متصفح العميل.
   ============================================================ */
(function () {
  "use strict";
  const D = window.HADY, S = D.settings, P = D.products;
  const A = window.HADY_APP;
  const V = window.HV, $ = A.$, $$ = A.$$, money = A.money, esc = A.esc, byId = A.byId, digits = A.digits, LS = A.LS, CART = A.CART, toast = A.toast;

  const LAST = "hady_last_order";
  const STATUS = {
    new: { label: "طلب جديد", cls: "new", icon: "📥" },
    preparing: { label: "قيد التحضير", cls: "preparing", icon: "🧑‍⚕️" },
    shipped: { label: "في الطريق إليك", cls: "shipped", icon: "🛵" },
    delivered: { label: "تم التسليم", cls: "delivered", icon: "✅" },
    canceled: { label: "ملغي", cls: "canceled", icon: "✖️" }
  };

  function arDate(iso) {
    try { return new Date(iso).toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" }); }
    catch (e) { return iso; }
  }

  /* ---------------- api helper ---------------- */
  async function api(path, opts) {
    const r = await fetch(path, Object.assign({
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "same-origin"
    }, opts || {}));
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok || j.ok === false) {
      const err = new Error(j.error || ("http_" + r.status));
      err.status = r.status;
      err.fields = j.fields || [];
      throw err;
    }
    return j;
  }

  function lastOrder() { return LS.get(LAST, null); }

  /* ---------------- cart view ---------------- */
  V.cart = {
    render() {
      const items = CART.items();
      if (!items.length) {
        return '<div class="wrap"><section class="section"><div class="empty"><div class="ico">🛒</div>' +
          "<h3>السلة فاضية</h3><p>ضيف الأدوية اللي محتاجها من قسم الأدوية وابدأ طلبك.</p>" +
          '<a class="btn" href="#/shop">تسوّق الأدوية</a></div></section></div>';
      }
      const sub = CART.subtotal(), del = CART.delivery(), tot = CART.total();
      const remain = Math.max(0, S.freeDeliveryOver - sub);
      return (
        '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a> ‹ <span>سلة الطلبات</span></div></div>' +
        '<section class="section tight"><div class="wrap">' +
          '<div class="section-head"><div><h2>سلة الطلبات</h2><p>' + items.length + " صنف في السلة</p></div><a href=\"#/shop\">+ ضيف المزيد</a></div>" +
          '<div class="cart-grid">' +
            '<div class="cart-list">' +
              items.map(function (l) {
                const p = byId(l.id);
                return '<div class="cart-item"><div class="ci-tile' + (p.img ? " pimg i" + p.img : "") + '">' + (p.img ? "" : p.icon) + "</div>" +
                  '<div><h4>' + esc(p.name) + '</h4><div class="ci-sub">' + esc(p.brand) + " • " + esc(p.unit) + " • " + money(p.price) + "</div>" +
                  '<div class="qty" style="margin-top:8px"><button type="button" data-cq="' + p.id + '" data-d="-1" aria-label="تقليل">−</button>' +
                  '<input type="number" value="' + l.qty + '" min="1" max="' + Math.max(1, p.stock) + '" data-cqi="' + p.id + '" aria-label="الكمية">' +
                  '<button type="button" data-cq="' + p.id + '" data-d="1" aria-label="زيادة">+</button></div></div>' +
                  '<div class="ci-right"><span class="ci-price">' + money(l.qty * p.price) + "</span>" +
                  '<button class="btn btn-danger btn-sm" data-cdel="' + p.id + '">حذف</button></div></div>';
              }).join("") +
            "</div>" +
            '<aside class="summary"><h3>ملخص الطلب</h3>' +
              '<div class="sum-row"><span>الإجمالي الفرعي</span><b>' + money(sub) + "</b></div>" +
              '<div class="sum-row"><span>التوصيل</span>' + (del ? "<b>" + money(del) + "</b>" : '<b class="free">مجاني 🎉</b>') + "</div>" +
              (remain > 0 ? '<div class="sum-note">ضيف بـ ' + money(remain) + " كمان وخد توصيل مجاني.</div>" : '<div class="sum-note">التوصيل مجاني على الطلب ده 🎉</div>') +
              '<div class="sum-row total"><span>الإجمالي</span><b>' + money(tot) + "</b></div>" +
              '<a class="btn btn-block" href="#/checkout" style="margin-top:14px">إتمام الطلب ←</a>' +
              '<a class="btn btn-ghost btn-block" href="#/shop" style="margin-top:8px">متابعة التسوق</a>' +
              '<p style="font-size:.78rem;color:var(--muted);margin-top:12px">الأسعار شاملة الضريبة. الدفع عند الاستلام متاح داخل القاهرة والجيزة.</p>' +
            "</aside>" +
          "</div>" +
        "</div></section>"
      );
    },
    mount() {
      $$("[data-cq]").forEach(function (b) {
        b.addEventListener("click", function () {
          const line = CART.items().find((l) => l.id === b.dataset.cq);
          CART.setQty(b.dataset.cq, (line ? line.qty : 1) + Number(b.dataset.d));
          A.route();
        });
      });
      $$("[data-cqi]").forEach(function (i) {
        i.addEventListener("change", function () { CART.setQty(i.dataset.cqi, Number(i.value || 1)); A.route(); });
      });
      $$("[data-cdel]").forEach(function (b) {
        b.addEventListener("click", function () { CART.remove(b.dataset.cdel); toast("تم حذف الصنف من السلة"); A.route(); });
      });
    }
  };

  /* ---------------- checkout ---------------- */
  V.checkout = {
    render() {
      const items = CART.items();
      if (!items.length) {
        return '<div class="wrap"><section class="section"><div class="empty"><div class="ico">🧾</div><h3>مفيش طلب لإتمامه</h3><p>السلة فاضية، ضيف أدوية الأول.</p><a class="btn" href="#/shop">تسوّق الأدوية</a></div></section></div>';
      }
      const sub = CART.subtotal(), del = CART.delivery(), tot = CART.total();
      const hasRx = items.some((l) => byId(l.id).rx);
      return (
        '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a> ‹ <a href="#/cart">السلة</a> ‹ <span>إتمام الطلب</span></div></div>' +
        '<section class="section tight"><div class="wrap">' +
          '<div class="section-head"><div><h2>إتمام الطلب</h2><p>املأ بياناتك وهنوصل الطلب لحد باب البيت</p></div></div>' +
          '<div class="cart-grid">' +
            '<form id="checkoutForm" novalidate>' +
              '<div class="form-card"><h3><span class="n">1</span> بيانات المستلم</h3><p class="hint">البيانات دي بنستخدمها للتوصيل والتواصل معاك.</p>' +
                '<div class="form-grid">' +
                  '<div class="field"><label for="c_name">الاسم بالكامل</label><input id="c_name" name="name" autocomplete="name" placeholder="مثال: أحمد محمود"><div class="err">اكتب الاسم (3 حروف على الأقل)</div></div>' +
                  '<div class="field"><label for="c_phone">رقم الموبايل</label><input id="c_phone" name="phone" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx"><div class="err">رقم موبايل مصري غير صحيح</div></div>' +
                  '<div class="field"><label for="c_city">المدينة / المنطقة</label><input id="c_city" name="city" autocomplete="address-level2" placeholder="مثال: مدينة نصر، القاهرة"><div class="err">اكتب المدينة أو المنطقة</div></div>' +
                  '<div class="field"><label for="c_area">الحي / الشارع</label><input id="c_area" name="area" placeholder="اسم الشارع"><div class="err">اكتب اسم الشارع</div></div>' +
                  '<div class="field full"><label for="c_addr">تفاصيل العنوان</label><textarea id="c_addr" name="address" placeholder="رقم العمارة، الدور، الشقة، وأقرب علامة مميزة"></textarea><div class="err">اكتب تفاصيل العنوان (10 حروف على الأقل)</div></div>' +
                "</div>" +
              "</div>" +
              '<div class="form-card"><h3><span class="n">2</span> التوصيل والدفع</h3><p class="hint">اختار الميعاد المناسب وطريقة الدفع.</p>' +
                '<div class="form-grid">' +
                  '<div class="field"><label for="c_slot">ميعاد التوصيل</label><select id="c_slot" name="slot">' +
                    "<option>أسرع وقت ممكن (خلال 60 دقيقة)</option>" +
                    "<option>النهاردة من 6 لـ 9 بالليل</option>" +
                    "<option>بكرة من 10 ص لـ 1 م</option>" +
                    "<option>بكرة من 6 لـ 9 بالليل</option>" +
                  "</select></div>" +
                  '<div class="field"><label>طريقة الدفع</label><div class="pay-options">' +
                    '<label class="pay-opt"><input type="radio" name="pay" value="الدفع عند الاستلام" checked><div><b>الدفع عند الاستلام</b><span>كاش للمندوب عند التسليم</span></div></label>' +
                    '<label class="pay-opt"><input type="radio" name="pay" value="تحويل إنستاباي"><div><b>تحويل إنستاباي</b><span>هنبعتلك رقم التحويل على واتساب</span></div></label>' +
                  "</div></div>" +
                  '<div class="field full"><label for="c_notes">ملاحظات أو رقم الروشتة</label><textarea id="c_notes" name="notes" placeholder="مثال: رقم الروشتة، أو ملاحظة للمندوب"></textarea></div>' +
                "</div>" +
                (hasRx ? '<div class="note">⚠️ في الطلب أدوية تحتاج روشتة. اكتب رقم الروشتة في الملاحظات أو ابعت صورتها على واتساب بعد تأكيد الطلب.</div>' : "") +
              "</div>" +
              '<button class="btn btn-block" type="submit" id="placeBtn" style="padding:16px;font-size:1.02rem">تأكيد الطلب — ' + money(tot) + "</button>" +
              '<p style="font-size:.78rem;color:var(--muted);margin-top:10px;text-align:center">بالضغط على تأكيد الطلب، بياناتك تُرسل للصيدلية لتوصيل الطلب فقط.</p>' +
            "</form>" +
            '<aside class="summary"><h3>ملخص الطلب</h3>' +
              items.map(function (l) {
                const p = byId(l.id);
                return '<div class="sum-row"><span>' + esc(p.name) + " × " + l.qty + "</span><b>" + money(l.qty * p.price) + "</b></div>";
              }).join("") +
              '<div class="sum-row" style="border-top:1.5px dashed var(--line);padding-top:12px"><span>التوصيل</span>' + (del ? "<b>" + money(del) + "</b>" : '<b class="free">مجاني</b>') + "</div>" +
              '<div class="sum-row total"><span>الإجمالي</span><b>' + money(tot) + "</b></div>" +
              '<a class="btn btn-ghost btn-block" href="#/cart" style="margin-top:12px">تعديل السلة</a>' +
            "</aside>" +
          "</div>" +
        "</div></section>"
      );
    },
    mount() {
      const f = $("#checkoutForm");
      if (!f) return;
      const mark = (id, ok) => { const el = $(id); const field = el.closest(".field"); field.classList.toggle("bad", !ok); return ok; };
      f.addEventListener("submit", async function (e) {
        e.preventDefault();
        const name = $("#c_name").value.trim();
        const phone = digits($("#c_phone").value);
        const city = $("#c_city").value.trim();
        const area = $("#c_area").value.trim();
        const addr = $("#c_addr").value.trim();
        const okName = mark("#c_name", name.length >= 3);
        const okPhone = mark("#c_phone", /^01[0125]\d{8}$/.test(phone));
        const okCity = mark("#c_city", city.length >= 2);
        const okArea = mark("#c_area", area.length >= 2);
        const okAddr = mark("#c_addr", addr.length >= 10);
        if (!(okName && okPhone && okCity && okArea && okAddr)) {
          toast("راجع البيانات الناقصة في الفورم", "bad");
          $("#c_name").scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        const btn = $("#placeBtn");
        const label = btn.textContent;
        btn.disabled = true;
        btn.textContent = "جاري إرسال الطلب…";
        const lines = CART.items().map(function (l) { return { id: l.id, qty: l.qty }; });
        const payload = {
          items: lines,
          customer: { name: name, phone: phone, city: city, address: area + " — " + addr, notes: $("#c_notes").value.trim() },
          payment: (f.querySelector('input[name="pay"]:checked') || {}).value || "الدفع عند الاستلام",
          slot: $("#c_slot").value,
          website: "" /* honeypot: real visitors leave this empty */
        };
        try {
          const res = await api("/api/orders", { method: "POST", body: JSON.stringify(payload) });
          const snapshot = {
            no: res.no, at: res.at, total: res.total, emailed: res.emailed, status: "new",
            items: CART.items().map(function (l) { const p = byId(l.id); return { name: p.name, qty: l.qty, price: p.price }; }),
            customer: payload.customer, payment: payload.payment, slot: payload.slot
          };
          LS.set(LAST, snapshot);
          CART.clear();
          location.hash = "#/done/" + res.no + (res.emailed ? "" : "?mail=0");
        } catch (err) {
          btn.disabled = false;
          btn.textContent = label;
          if (err.fields && err.fields.length) {
            const map = { name: "#c_name", phone: "#c_phone", city: "#c_city", address: "#c_addr" };
            err.fields.forEach(function (k) { if (map[k]) mark(map[k], false); });
            toast("راجع البيانات الناقصة في الفورم", "bad");
          } else if (err.status === 429) {
            toast("حاول تاني بعد شوية، في محاولات كتير دلوقتي", "bad");
          } else {
            toast("مقدرناش نسجل الطلب. جرّب تاني أو كلّمنا على واتساب", "bad");
          }
        }
      });
    }
  };

  /* ---------------- confirmation ---------------- */
  V.done = {
    render(seg, params) {
      const no = seg[0];
      const cached = lastOrder();
      const o = cached && cached.no === no ? cached : null;
      if (!o) {
        return '<div class="wrap"><section class="section"><div class="empty"><div class="ico">🧾</div><h3>مفيش تفاصيل للطلب ده على الجهاز</h3>' +
          "<p>لو عندك رقم الطلب ورقم الموبايل، تقدر تتابعه من صفحة التتبع.</p>" +
          '<a class="btn" href="#/track/' + esc(no || "") + '">تتبع الطلب</a></div></section></div>';
      }
      const mailFail = params.get("mail") === "0";
      return (
        '<div class="wrap"><div class="success">' +
          '<div class="tick">✓</div>' +
          "<h1>طلبك وصل للصيدلية</h1>" +
          "<p>هنراجع الطلب ونتواصل معاك على " + esc(o.customer.phone) + " لتأكيده قبل الخروج.</p>" +
          '<div class="order-no">' + esc(o.no) + "</div>" +
          (mailFail ? '<div class="note" style="text-align:start">طلبك متسجل عندنا، لكن إشعار الإيميل ما وصلش. للتأكيد السريع كلّمنا على واتساب: <b dir="ltr">' + esc(S.phones[0]) + "</b></div>" : "") +
          '<div class="recap">' +
            '<div class="sum-row"><span>عدد الأصناف</span><b>' + o.items.length + "</b></div>" +
            '<div class="sum-row"><span>الإجمالي</span><b>' + money(o.total) + "</b></div>" +
            '<div class="sum-row"><span>ميعاد التوصيل</span><b>' + esc(o.slot) + "</b></div>" +
            '<div class="sum-row"><span>طريقة الدفع</span><b>' + esc(o.payment) + "</b></div>" +
            '<div class="sum-row"><span>العنوان</span><b style="text-align:end">' + esc(o.customer.city + " — " + o.customer.address) + "</b></div>" +
          "</div>" +
          '<div style="display:flex;gap:10px;justify-content:center;margin-top:22px;flex-wrap:wrap">' +
            '<a class="btn" href="#/track/' + esc(o.no) + '">تتبع الطلب</a>' +
            '<a class="btn btn-ghost" href="#/shop">متابعة التسوق</a>' +
          "</div>" +
        "</div></div>"
      );
    }
  };

  /* ---------------- tracking ---------------- */
  function timeline(status) {
    const steps = ["new", "preparing", "shipped", "delivered"];
    const idx = steps.indexOf(status);
    if (status === "canceled") return '<div class="note">الطلب اتلغى. لو محتاج مساعدة كلّمنا على ' + esc(S.phones[0]) + "</div>";
    return '<div class="timeline">' + steps.map(function (s, i) {
      const cls = i < idx ? "done" : i === idx ? "now" : "";
      return '<div class="tl-step ' + cls + '"><div class="tl-dot">' + (i <= idx ? STATUS[s].icon : i + 1) + "</div>" +
        "<div><b>" + STATUS[s].label + "</b><span>" + (i < idx ? "تم" : i === idx ? "الحالة الحالية" : "في الانتظار") + "</span></div></div>";
    }).join("") + "</div>";
  }

  V.track = {
    render(seg) {
      const q = seg[0] || "";
      const looksPhone = /^0\d{9,}$/.test(q.replace(/\s/g, ""));
      return (
        '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a> ‹ <span>تتبع الطلب</span></div></div>' +
        '<section class="section tight"><div class="wrap">' +
          '<div class="section-head"><div><h2>تتبع طلبك</h2><p>اكتب رقم الطلب ورقم الموبايل اللي طلبت بيه</p></div></div>' +
          '<div class="track-box"><form class="track-form" id="trackForm" style="flex-wrap:wrap;gap:10px">' +
            '<input id="trackNo" value="' + esc(looksPhone ? "" : q) + '" placeholder="رقم الطلب، مثال: HD-261223-4821" aria-label="رقم الطلب" style="flex:1 1 240px">' +
            '<input id="trackPhone" value="' + esc(looksPhone ? q : "") + '" placeholder="رقم الموبايل" aria-label="رقم الموبايل" inputmode="tel" style="flex:1 1 180px">' +
            '<button class="btn" type="submit">تتبع</button></form>' +
            '<div id="trackResult"></div>' +
          "</div>" +
        "</div></section>"
      );
    },
    mount(seg) {
      const f = $("#trackForm");
      const box = $("#trackResult");
      if (!f || !box) return;
      const savedPhone = sessionStorage.getItem("hady_track_phone") || "";
      if (savedPhone && $("#trackPhone")) $("#trackPhone").value = savedPhone;
      async function lookup(no, phone) {
        if (!no) { box.innerHTML = '<div class="note">اكتب رقم الطلب الأول.</div>'; return; }
        box.innerHTML = '<div class="note">بندور على الطلب…</div>';
        try {
          const res = await api("/api/orders/" + encodeURIComponent(no) + "?phone=" + encodeURIComponent(phone));
          const o = res.order;
          box.innerHTML =
            '<div class="summary" style="margin-top:20px;position:static">' +
              '<div class="sum-row"><span>رقم الطلب</span><b>' + esc(o.no) + "</b></div>" +
              '<div class="sum-row"><span>تاريخ الطلب</span><b>' + arDate(o.at) + "</b></div>" +
              '<div class="sum-row"><span>الإجمالي</span><b>' + money(o.total) + "</b></div>" +
              '<div class="sum-row"><span>الحالة</span><b><span class="st ' + STATUS[o.status].cls + '">' + STATUS[o.status].label + "</span></b></div>" +
            "</div>" +
            timeline(o.status) +
            '<div class="recap" style="margin-top:20px">' + o.items.map(function (i) {
              return '<div class="sum-row"><span>' + esc(i.name) + " × " + i.qty + "</span><b>" + money(i.qty * i.price) + "</b></div>";
            }).join("") + "</div>";
        } catch (err) {
          if (err.status === 404) box.innerHTML = '<div class="note">مفيش طلب بالرقم ده. راجع رقم الطلب اللي وصلك بعد تأكيد الطلب.</div>';
          else if (err.status === 403) box.innerHTML = '<div class="note">الرقم ده محتاج رقم الموبايل اللي اتعمل بيه الطلب.</div>';
          else box.innerHTML = '<div class="note">مقدرناش نجيب حالة الطلب دلوقتي. جرّب تاني بعد شوية.</div>';
        }
      }
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        const no = $("#trackNo").value.trim();
        const phone = digits($("#trackPhone").value);
        sessionStorage.setItem("hady_track_phone", phone);
        const target = "#/track/" + encodeURIComponent(no);
        if (location.hash === target) lookup(no, phone);
        else location.hash = target; /* the router re-mounts and looks it up with the saved phone */
      });
      if (seg[0]) lookup(seg[0], digits(savedPhone));
    }
  };

  /* ---------------- admin ---------------- */
  V.admin = {
    render() {
      return (
        '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a> ‹ <span>لوحة التحكم</span></div></div>' +
        '<section class="section tight"><div class="wrap"><div id="adminRoot">' +
          '<div class="empty"><div class="ico">⏳</div><h3>بنجهز اللوحة…</h3></div>' +
        "</div></div></section>"
      );
    },
    mount() {
      const root = $("#adminRoot");
      if (!root) return;

      function gate() {
        root.innerHTML =
          '<div class="gate"><div class="mark">🔐</div><h2>لوحة تحكم الصيدلية</h2>' +
          "<p>ادخل كود الدخول لعرض الطلبات وإدارة حالتها.</p>" +
          '<form id="gateForm"><input id="gatePass" type="password" placeholder="كود الدخول" aria-label="كود الدخول" autocomplete="current-password" style="text-align:center;margin-bottom:12px">' +
          '<button class="btn btn-block" type="submit">دخول</button></form>' +
          '<p style="margin-top:14px;font-size:.78rem;color:var(--muted)">كود الدخول بيتظبط من إعدادات السيرفر.</p></div>';
        const g = $("#gateForm");
        g.addEventListener("submit", async function (e) {
          e.preventDefault();
          const btn = g.querySelector("button");
          btn.disabled = true;
          try {
            await api("/api/admin/login", { method: "POST", body: JSON.stringify({ password: $("#gatePass").value }) });
            panel();
          } catch (err) {
            btn.disabled = false;
            toast(err.status === 429 ? "محاولات كتير، استنى شوية" : "كود الدخول غير صحيح", "bad");
          }
        });
      }

      async function panel() {
        root.innerHTML = '<div class="empty"><div class="ico">⏳</div><h3>بنجيب الطلبات…</h3></div>';
        let orders;
        try {
          const res = await api("/api/orders");
          orders = res.orders || [];
        } catch (err) {
          if (err.status === 401) return gate();
          root.innerHTML = '<div class="empty"><div class="ico">⚠️</div><h3>مقدرناش نجيب الطلبات</h3><p>جرّب تحديث الصفحة.</p></div>';
          return;
        }
        const active = orders.filter((o) => o.status !== "canceled");
        const revenue = active.reduce((s, o) => s + o.total, 0);
        const avg = active.length ? Math.round(revenue / active.length) : 0;
        const fresh = orders.filter((o) => o.status === "new").length;
        const sold = {};
        orders.forEach((o) => o.items.forEach((i) => { sold[i.name] = (sold[i.name] || 0) + i.qty; }));
        const top = Object.keys(sold).sort((a, b) => sold[b] - sold[a]).slice(0, 3);
        root.innerHTML =
          '<div class="section-head"><div><h2>لوحة تحكم الصيدلية</h2><p>كل الطلبات المسجلة على السيرفر</p></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" id="refreshAdmin">تحديث</button>' +
            '<button class="btn btn-danger btn-sm" id="logoutAdmin">خروج</button></div></div>' +
          '<div class="kpis">' +
            '<div class="kpi"><span>عدد الطلبات</span><b>' + orders.length + "</b></div>" +
            '<div class="kpi acc"><span>إجمالي المبيعات</span><b>' + money(revenue) + "</b></div>" +
            '<div class="kpi"><span>متوسط الطلب</span><b>' + money(avg) + "</b></div>" +
            '<div class="kpi"><span>طلبات جديدة</span><b>' + fresh + "</b></div>" +
          "</div>" +
          (orders.length
            ? '<div class="table-wrap"><table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>الموبايل</th><th>العنوان</th><th>الأصناف</th><th>الإجمالي</th><th>الدفع</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>' +
              orders.map(function (o) {
                return "<tr><td><b>" + esc(o.no) + "</b></td><td>" + esc(o.customer.name) + "</td>" +
                  '<td dir="ltr" style="text-align:end">' + esc(o.customer.phone) + "</td>" +
                  "<td>" + esc(o.customer.city) + "</td>" +
                  "<td>" + o.items.reduce((s, i) => s + i.qty, 0) + " صنف</td>" +
                  "<td><b>" + money(o.total) + "</b></td><td>" + esc(o.payment) + "</td>" +
                  "<td>" + arDate(o.at) + "</td>" +
                  '<td><select data-status="' + esc(o.no) + '">' +
                    Object.keys(STATUS).map(function (k) {
                      return '<option value="' + k + '"' + (o.status === k ? " selected" : "") + ">" + STATUS[k].label + "</option>";
                    }).join("") +
                  "</select></td></tr>";
              }).join("") +
              "</tbody></table></div>"
            : '<div class="empty"><div class="ico">📋</div><h3>مفيش طلبات لسه</h3><p>أول ما حد يطلب من الموقع، الطلب هيظهر هنا.</p><a class="btn" href="#/shop">اعمل طلب</a></div>') +
          (top.length ? '<div class="form-card" style="margin-top:18px"><h3>الأكثر مبيعًا</h3><p class="hint">أعلى 3 أصناف في الطلبات المسجلة</p>' +
            top.map(function (n, i) { return '<div class="sum-row"><span>' + (i + 1) + ". " + esc(n) + "</span><b>" + sold[n] + " عبوة</b></div>"; }).join("") + "</div>" : "");

        $("#refreshAdmin").addEventListener("click", panel);
        $("#logoutAdmin").addEventListener("click", async function () {
          try { await api("/api/admin/login", { method: "DELETE" }); } catch (e) {}
          gate();
        });
        $$("[data-status]").forEach(function (s) {
          s.addEventListener("change", async function () {
            s.disabled = true;
            try {
              await api("/api/orders/" + encodeURIComponent(s.dataset.status), { method: "PATCH", body: JSON.stringify({ status: s.value }) });
              toast("تم تحديث حالة الطلب " + s.dataset.status, "ok");
              panel();
            } catch (err) {
              s.disabled = false;
              toast(err.status === 401 ? "الجلسة انتهت، ادخل تاني" : "مقدرناش نحدّث الحالة", "bad");
            }
          });
        });
      }

      api("/api/admin/session")
        .then(function (r) { return r.admin ? panel() : gate(); })
        .catch(function () { gate(); });
    }
  };
})();
