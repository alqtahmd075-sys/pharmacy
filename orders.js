/* ============================================================
   ALHADY Pharmacy — السلة / إتمام الطلب / تتبع الطلب / لوحة التحكم
   ============================================================ */
(function () {
  "use strict";
  const D = window.HADY, S = D.settings, P = D.products;
  const A = window.HADY_APP;
  const V = window.HV, $ = A.$, $$ = A.$$, money = A.money, esc = A.esc, byId = A.byId, digits = A.digits, LS = A.LS, CART = A.CART, toast = A.toast;

  const ORDERS = "hady_orders";
  const STATUS = {
    new: { label: "طلب جديد", cls: "new", icon: "📥" },
    preparing: { label: "قيد التحضير", cls: "preparing", icon: "🧑‍⚕️" },
    shipped: { label: "في الطريق إليك", cls: "shipped", icon: "🛵" },
    delivered: { label: "تم التسليم", cls: "delivered", icon: "✅" },
    canceled: { label: "ملغي", cls: "canceled", icon: "✖️" }
  };

  function orders() { return LS.get(ORDERS, []); }
  function saveOrders(a) { LS.set(ORDERS, a.slice(0, 200)); }
  function newOrderNo() {
    const d = new Date();
    return "HD-" + String(d.getFullYear()).slice(2) + A.pad(d.getMonth() + 1) + A.pad(d.getDate()) + "-" + String(Math.floor(1000 + Math.random() * 9000));
  }
  function arDate(iso) {
    try { return new Date(iso).toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" }); }
    catch (e) { return iso; }
  }

  /* ---------------- email ---------------- */
  async function sendOrderEmail(o) {
    const payload = {
      access_key: S.emailKey,
      subject: "🛒 طلب جديد " + o.no + " — " + o.customer.name,
      from_name: "ALHADY Pharmacy — طلب من الموقع",
      botcheck: false,
      "رقم الطلب": o.no,
      "اسم العميل": o.customer.name,
      "الموبايل": o.customer.phone,
      "المدينة / المنطقة": o.customer.city,
      "العنوان": o.customer.address,
      "ميعاد التوصيل": o.slot,
      "طريقة الدفع": o.payment,
      "الأصناف": o.items.map(function (i) { return i.name + " × " + i.qty + " = " + (i.qty * i.price) + " ج.م"; }).join(" | "),
      "الإجمالي": o.total + " ج.م (توصيل " + o.delivery + " ج.م)",
      "ملاحظات / رقم الروشتة": o.customer.notes || "—",
      "وقت الطلب": arDate(o.at)
    };
    const r = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    });
    const j = await r.json();
    if (!j.success) throw new Error(j.message || "send failed");
    return j;
  }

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
        btn.disabled = true;
        btn.textContent = "جاري إرسال الطلب…";
        const items = CART.items().map(function (l) {
          const p = byId(l.id);
          return { id: p.id, name: p.name, qty: l.qty, price: p.price };
        });
        const order = {
          no: newOrderNo(),
          at: new Date().toISOString(),
          items: items,
          subtotal: CART.subtotal(),
          delivery: CART.delivery(),
          total: CART.total(),
          customer: { name: name, phone: phone, city: city, address: area + " — " + addr, notes: $("#c_notes").value.trim() },
          payment: (f.querySelector('input[name="pay"]:checked') || {}).value || "الدفع عند الاستلام",
          slot: $("#c_slot").value,
          status: "new",
          emailed: false
        };
        let emailed = false;
        try { await sendOrderEmail(order); emailed = true; }
        catch (err) { emailed = false; }
        order.emailed = emailed;
        const all = orders(); all.unshift(order); saveOrders(all);
        CART.clear();
        location.hash = "#/done/" + order.no + (emailed ? "" : "?mail=0");
      });
    }
  };

  /* ---------------- confirmation ---------------- */
  V.done = {
    render(seg, params) {
      const no = seg[0];
      const o = orders().find((x) => x.no === no);
      if (!o) {
        return '<div class="wrap"><section class="section"><div class="empty"><div class="ico">🧾</div><h3>مفيش طلب بالرقم ده</h3><p>لو عندك رقم الطلب جرّب تتبعه من صفحة التتبع.</p><a class="btn" href="#/track">تتبع طلب</a></div></section></div>';
      }
      const mailFail = params.get("mail") === "0";
      return (
        '<div class="wrap"><div class="success">' +
          '<div class="tick">✓</div>' +
          "<h1>طلبك وصل للصيدلية</h1>" +
          "<p>هنراجع الطلب ونتواصل معاك على " + esc(o.customer.phone) + " لتأكيده قبل الخروج.</p>" +
          '<div class="order-no">' + esc(o.no) + "</div>" +
          (mailFail ? '<div class="note" style="text-align:start">تم حفظ طلبك على الجهاز، لكن إرسال الإشعار للإيميل لم يكتمل. للتأكيد السريع كلّمنا على واتساب: <b dir="ltr">' + esc(S.phones[0]) + "</b></div>" : "") +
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
  V.track = {
    render(seg) {
      const q = seg[0] || "";
      let found = null, searched = !!q;
      if (q) found = orders().find((o) => o.no.toLowerCase() === q.toLowerCase() || digits(o.customer.phone) === digits(q));
      const steps = ["new", "preparing", "shipped", "delivered"];
      let result = "";
      if (searched && !found) {
        result = '<div class="note">مفيش طلب بالرقم أو الموبايل ده على الجهاز الحالي. جرّب رقم الطلب اللي وصلك في رسالة التأكيد.</div>';
      } else if (found) {
        const idx = steps.indexOf(found.status);
        const canceled = found.status === "canceled";
        result =
          '<div class="summary" style="margin-top:20px;position:static">' +
            '<div class="sum-row"><span>رقم الطلب</span><b>' + esc(found.no) + "</b></div>" +
            '<div class="sum-row"><span>تاريخ الطلب</span><b>' + arDate(found.at) + "</b></div>" +
            '<div class="sum-row"><span>الإجمالي</span><b>' + money(found.total) + "</b></div>" +
            '<div class="sum-row"><span>الحالة</span><b><span class="st ' + STATUS[found.status].cls + '">' + STATUS[found.status].label + "</span></b></div>" +
          "</div>" +
          (canceled
            ? '<div class="note">الطلب اتلغى. لو محتاج مساعدة كلّمنا على ' + esc(S.phones[0]) + "</div>"
            : '<div class="timeline">' + steps.map(function (s, i) {
                const cls = i < idx ? "done" : i === idx ? "now" : "";
                return '<div class="tl-step ' + cls + '"><div class="tl-dot">' + (i <= idx ? STATUS[s].icon : i + 1) + "</div>" +
                  "<div><b>" + STATUS[s].label + "</b><span>" + (i < idx ? "تم" : i === idx ? "الحالة الحالية" : "في الانتظار") + "</span></div></div>";
              }).join("") + "</div>") +
          '<div class="recap" style="margin-top:20px">' + found.items.map(function (i) {
            return '<div class="sum-row"><span>' + esc(i.name) + " × " + i.qty + "</span><b>" + money(i.qty * i.price) + "</b></div>";
          }).join("") + "</div>";
      }
      return (
        '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a> ‹ <span>تتبع الطلب</span></div></div>' +
        '<section class="section tight"><div class="wrap">' +
          '<div class="section-head"><div><h2>تتبع طلبك</h2><p>اكتب رقم الطلب أو رقم الموبايل اللي طلبت بيه</p></div></div>' +
          '<div class="track-box"><form class="track-form" id="trackForm">' +
            '<input id="trackQ" value="' + esc(q) + '" placeholder="مثال: HD-261209-4821 أو 01xxxxxxxxx" aria-label="رقم الطلب أو الموبايل">' +
            '<button class="btn" type="submit">تتبع</button></form>' +
            result +
          "</div>" +
        "</div></section>"
      );
    },
    mount(seg) {
      const f = $("#trackForm");
      if (f) f.addEventListener("submit", function (e) {
        e.preventDefault();
        const v = $("#trackQ").value.trim();
        location.hash = "#/track" + (v ? "/" + encodeURIComponent(v) : "");
      });
    }
  };

  /* ---------------- admin ---------------- */
  V.admin = {
    render() {
      const authed = sessionStorage.getItem("hady_admin") === "1";
      if (!authed) {
        return '<div class="wrap"><div class="gate"><div class="mark">🔐</div><h2>لوحة تحكم الصيدلية</h2>' +
          "<p>ادخل كود الدخول لعرض الطلبات وإدارة حالتها.</p>" +
          '<form id="gateForm"><input id="gatePass" type="password" placeholder="كود الدخول" aria-label="كود الدخول" style="text-align:center;margin-bottom:12px">' +
          '<button class="btn btn-block" type="submit">دخول</button></form>' +
          '<p style="margin-top:14px;font-size:.78rem">كود التجربة: <b dir="ltr">' + S.adminPass + "</b></p></div></div>";
      }
      const all = orders();
      const revenue = all.filter((o) => o.status !== "canceled").reduce((s, o) => s + o.total, 0);
      const avg = all.length ? Math.round(revenue / Math.max(1, all.filter((o) => o.status !== "canceled").length)) : 0;
      const fresh = all.filter((o) => o.status === "new").length;
      const sold = {};
      all.forEach((o) => o.items.forEach((i) => { sold[i.name] = (sold[i.name] || 0) + i.qty; }));
      const top = Object.keys(sold).sort((a, b) => sold[b] - sold[a]).slice(0, 3);
      return (
        '<div class="wrap"><div class="crumbs"><a href="#/">الرئيسية</a> ‹ <span>لوحة التحكم</span></div></div>' +
        '<section class="section tight"><div class="wrap">' +
          '<div class="section-head"><div><h2>لوحة تحكم الصيدلية</h2><p>الطلبات المسجلة على المتصفح ده</p></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" id="seedOrder">+ طلب تجريبي</button>' +
            '<button class="btn btn-danger btn-sm" id="logoutAdmin">خروج</button></div></div>' +
          '<div class="kpis">' +
            '<div class="kpi"><span>عدد الطلبات</span><b>' + all.length + "</b></div>" +
            '<div class="kpi acc"><span>إجمالي المبيعات</span><b>' + money(revenue) + "</b></div>" +
            '<div class="kpi"><span>متوسط الطلب</span><b>' + money(avg) + "</b></div>" +
            '<div class="kpi"><span>طلبات جديدة</span><b>' + fresh + "</b></div>" +
          "</div>" +
          '<div class="note">كل طلب جديد بيتبعت تلقائيًا على إيميل الصيدلية <b dir="ltr">alqtahmd070@gmail.com</b>، وكمان بيتسجل هنا على المتصفح اللي اتعمل عليه الطلب. سجل كل الطلبات محفوظ في لوحة <a href="' + S.web3forms + '" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:800">Web3Forms</a>.</div>' +
          (all.length
            ? '<div class="table-wrap"><table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>الموبايل</th><th>الأصناف</th><th>الإجمالي</th><th>الدفع</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>' +
              all.map(function (o) {
                return "<tr><td><b>" + esc(o.no) + "</b></td><td>" + esc(o.customer.name) + "</td>" +
                  '<td dir="ltr" style="text-align:end">' + esc(o.customer.phone) + "</td>" +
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
            : '<div class="empty"><div class="ico">📋</div><h3>مفيش طلبات لسه</h3><p>اعمل طلب من الموقع أو اضغط «طلب تجريبي» لعرض شكل اللوحة.</p><a class="btn" href="#/shop">اعمل طلب</a></div>') +
          (top.length ? '<div class="form-card" style="margin-top:18px"><h3>الأكثر مبيعًا</h3><p class="hint">أعلى 3 أصناف في الطلبات المسجلة</p>' +
            top.map(function (n, i) { return '<div class="sum-row"><span>' + (i + 1) + ". " + esc(n) + "</span><b>" + sold[n] + " عبوة</b></div>"; }).join("") + "</div>" : "") +
        "</div></section>"
      );
    },
    mount() {
      const g = $("#gateForm");
      if (g) g.addEventListener("submit", function (e) {
        e.preventDefault();
        if ($("#gatePass").value === S.adminPass) { sessionStorage.setItem("hady_admin", "1"); A.route(); }
        else toast("كود الدخول غير صحيح", "bad");
      });
      const out = $("#logoutAdmin");
      if (out) out.addEventListener("click", function () { sessionStorage.removeItem("hady_admin"); A.route(); });
      const seed = $("#seedOrder");
      if (seed) seed.addEventListener("click", function () {
        const p1 = P[0], p2 = P[10];
        const o = {
          no: newOrderNo(), at: new Date().toISOString(),
          items: [{ id: p1.id, name: p1.name, qty: 2, price: p1.price }, { id: p2.id, name: p2.name, qty: 1, price: p2.price }],
          subtotal: p1.price * 2 + p2.price, delivery: 0, total: p1.price * 2 + p2.price,
          customer: { name: "عميل تجريبي", phone: "01000000000", city: "القاهرة — مدينة نصر", address: "شارع عباس العقاد — عمارة 12", notes: "طلب تجريبي لعرض اللوحة" },
          payment: "الدفع عند الاستلام", slot: "أسرع وقت ممكن (خلال 60 دقيقة)", status: "new", emailed: false
        };
        const a = orders(); a.unshift(o); saveOrders(a); toast("تمت إضافة طلب تجريبي", "ok"); A.route();
      });
      $$("[data-status]").forEach(function (s) {
        s.addEventListener("change", function () {
          const a = orders();
          const o = a.find((x) => x.no === s.dataset.status);
          if (o) { o.status = s.value; saveOrders(a); toast("تم تحديث حالة الطلب " + o.no, "ok"); A.route(); }
        });
      });
    }
  };
})();
