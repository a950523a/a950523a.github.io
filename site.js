// 海龜電能網站共用程式：線上填單（price.html）、現貨狀態（shop.html）
(function () {
  var form = document.getElementById("orderForm");
  if (!form) return;
  var PLAN = { retrofit: "原廠充電器改裝（鑽孔費 NT$300）", xt90: "XT90 版（免施工費）" };
  // 控制盒價格依方案：XT90 版每款多 NT$100、不收鑽孔費（2026-12-03 起基礎款也有 XT90 版）
  var BOX_NAME = { hw: "高階款", basic: "基礎款", basicOled: "基礎款 OLED 版" };
  var BOX_PRICE = { retrofit: { hw: 3200, basic: 2000, basicOled: 2400 }, xt90: { hw: 3300, basic: 2100, basicOled: 2500 } };
  function boxPrice(k) { return "NT$" + BOX_PRICE[val("plan")][k].toLocaleString("en-US"); }
  var PSU = { buy: "代購 1500 W 電源（請報價）", own: "自備電源" };
  var PAY = { transfer: "轉帳（寄回免運）", famistore: "好賣+下單（寄回運費 NT$60）", cash: "面交付現" };
  var PAY_HINT = {
    transfer: "確認訂單後，我會私訊轉帳帳號和金額。",
    famistore: "確認訂單後，我會告訴你怎麼在好賣+賣場下單、一起結帳。",
    cash: "面交時當面付清。"
  };
  function val(name) { var el = form.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : ""; }
  // 單號：HG-年月日-4 碼。字母表拿掉 0/O/1/I/L，口頭唸、手抄都不會混
  function orderNo() {
    var abc = "23456789ABCDEFGHJKMNPQRSTUVWXYZ", d = new Date(), r = "", bytes = new Uint8Array(4), i;
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 256);
    for (i = 0; i < 4; i++) r += abc[bytes[i] % abc.length];
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return "HG-" + p(d.getFullYear() % 100) + p(d.getMonth() + 1) + p(d.getDate()) + "-" + r;
  }
  // 寄送資訊只有店到店要填；來源選「其他」才顯示文字框
  var shipInfo = document.getElementById("shipInfo"), heardEl = document.getElementById("oHeard");
  var heardWrap = document.getElementById("oHeardOtherWrap");
  function isStore() { return val("ship") === "店到店寄送"; }
  // 付款方式：店到店可選轉帳或好賣+；面交可選轉帳或付現
  var payFami = document.getElementById("payFamiOpt"), payCash = document.getElementById("payCashOpt");
  // 控制盒兩種方案都要選；價格跟著方案變
  function syncOrderFields() {
    Array.prototype.forEach.call(form.querySelectorAll("[data-box]"), function (el) { el.textContent = boxPrice(el.getAttribute("data-box")); });
    document.getElementById("ownHint").textContent = val("plan") === "retrofit" ? "要鑽孔，一定要是我指定的那款，先私訊確認型號" : "輸出是 XT90 接頭就能用（沒有可加焊，NT$200），私訊附照片";
    renderSum();
    shipInfo.hidden = !isStore();
    heardWrap.hidden = heardEl.value !== "other";
    payFami.hidden = !isStore(); payCash.hidden = isStore();
    var hiddenPick = form.querySelector('input[name="pay"]:checked');
    if (!hiddenPick || hiddenPick.closest("label").hidden) form.querySelector('input[name="pay"][value="transfer"]').checked = true;
    document.getElementById("payHint").textContent = PAY_HINT[val("pay")] || "";
  }
  // 即時預估金額：電源代購用區間（約 NT$2,000～3,000，依匯率），其他是定價
  var PSU_LO = 2000, PSU_HI = 3000;
  var ADDONS = [["addGunHolder", "充電槍掛座", 200], ["addSensor", "輪速感應器", 500], ["addPlateLed", "牌照燈 LED", 50]];
  function nt(n) { return "NT$" + n.toLocaleString("en-US"); }
  function sumParts() {
    var rows = [], fixed = 0, plan = val("plan");
    var box = BOX_PRICE[plan][val("box")];
    rows.push([BOX_NAME[val("box")] + "控制盒" + (plan === "xt90" ? "（XT90 版）" : ""), nt(box)]); fixed += box;
    if (plan === "retrofit") { rows.push(["鑽孔費", nt(300)]); fixed += 300; }
    ADDONS.forEach(function (a) { if (document.getElementById(a[0]).checked) { rows.push([a[1], nt(a[2])]); fixed += a[2]; } });
    if (isStore() && val("pay") === "famistore") { rows.push(["寄回運費（好賣+）", nt(60)]); fixed += 60; }
    var buy = val("psu") === "buy";
    rows.splice(1, 0, buy ? ["主電源（代購）", "約 " + nt(PSU_LO) + "～" + PSU_HI.toLocaleString("en-US")] : ["主電源（自備）", nt(0)]);
    var total = buy ? "約 " + nt(fixed + PSU_LO) + "～" + (fixed + PSU_HI).toLocaleString("en-US") : nt(fixed);
    return { rows: rows, total: total, buy: buy };
  }
  function renderSum() {
    var r = sumParts(), box = document.getElementById("sumRows");
    box.textContent = "";
    r.rows.forEach(function (row) {
      var d = document.createElement("div"), a = document.createElement("span"), b = document.createElement("span");
      a.textContent = row[0]; b.textContent = row[1]; d.appendChild(a); d.appendChild(b); box.appendChild(d);
    });
    ["sumTotal", "sumBarTotal"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el.textContent && el.textContent !== r.total) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
      el.textContent = r.total;
    });
    document.getElementById("sumNote").textContent = (r.buy ? "電源依匯率，確認訂單時報實價。" : "") + (val("ship") === "店到店寄送" ? "原廠充電器寄來的運費自付。" : "");
  }
  form.addEventListener("change", syncOrderFields);
  // 從版本介紹點「選這款」進來時帶 ?box=，先幫客人選好
  var qBox = new URLSearchParams(location.search).get("box");
  var qEl = qBox && BOX_NAME[qBox] && form.querySelector('input[name="box"][value="' + qBox + '"]');
  if (qEl) qEl.checked = true;
  syncOrderFields();
  // 步驟捲到畫面裡時淡入（沒有 IntersectionObserver 或偏好減少動態就不做）
  if ("IntersectionObserver" in window && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    form.classList.add("anim");
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    Array.prototype.forEach.call(form.querySelectorAll(".step"), function (el) { io.observe(el); });
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var nameEl = document.getElementById("oName"), name = nameEl.value.trim(), err = document.getElementById("oErr");
    var recvEl = document.getElementById("oRecv"), phoneEl = document.getElementById("oPhone"), storeEl = document.getElementById("oStore");
    var recv = recvEl.value.trim(), phone = phoneEl.value.replace(/[\s-]/g, ""), store = storeEl.value.trim();
    if (isStore()) {
      if (!recv) { err.textContent = "請填收件人姓名，取貨時要核對證件。"; recvEl.focus(); return; }
      if (!/^09\d{8}$/.test(phone)) { err.textContent = "請填 09 開頭的 10 碼手機號碼。"; phoneEl.focus(); return; }
      if (!store) { err.textContent = "請填取件門市。"; storeEl.focus(); return; }
    }
    if (!name) { err.textContent = "請填稱呼，我才知道是誰的訂單。"; nameEl.focus(); return; }
    err.textContent = "";
    var no = orderNo(), note = document.getElementById("oNote").value.trim();
    var heard = heardEl.value === "other" ? document.getElementById("oHeardOther").value.trim() : heardEl.value;
    var lines = [
      "【海龜電能 填單】",
      "單號：" + no,
      "稱呼：" + name,
      "方案：" + PLAN[val("plan")]
    ];
    lines.push("控制盒：" + BOX_NAME[val("box")] + " " + boxPrice(val("box")));
    lines.push(
      "主電源：" + PSU[val("psu")] + (val("psu") === "own" ? (val("plan") === "retrofit" ? "（需確認是指定型號，會附型號或照片）" : "（會附型號或照片）") : ""),
      "原廠充電器：" + val("charger") + (document.getElementById("chargerBroken").checked ? "（電源板已燒掉，充電槍完好）" : ""),
      "拆下的零件：" + (val("keepParts") === "discard" ? "不用寄回，交給海龜電能處理" : "寄回給我"));
    lines.push("交貨方式：" + val("ship"), "付款方式：" + PAY[val("pay")]);
    if (document.getElementById("addGunHolder").checked) lines.push("加購：TES 充電槍掛座 NT$200");
    if (document.getElementById("addSensor").checked) lines.push("加購：iE125／勁炫125 輪速感應器 NT$500");
    if (document.getElementById("addPlateLed").checked) lines.push("加購：iE125 牌照燈 LED（T10，白光）NT$50");
    lines.push("預估合計：" + sumParts().total + (val("psu") === "buy" ? "（電源待報價）" : ""));
    if (isStore()) lines.push("收件人：" + recv, "收件手機：" + phone, "取件門市：" + store);
    if (heard) lines.push("從哪裡知道我們：" + heard);
    if (note) lines.push("備註：" + note);
    document.getElementById("orderNo").textContent = no;
    document.getElementById("orderText").textContent = lines.join("\n");
    document.getElementById("copyMsg").textContent = "";
    var out = document.getElementById("orderOut");
    out.hidden = false;
    out.scrollIntoView({ block: "start" });
  });
  document.getElementById("copyBtn").addEventListener("click", function () {
    var pre = document.getElementById("orderText"), msg = document.getElementById("copyMsg");
    function fallback() {
      var range = document.createRange(), sel = window.getSelection();
      range.selectNodeContents(pre); sel.removeAllRanges(); sel.addRange(range);
      msg.textContent = "已選取訂單內容，請按「複製」後貼到私訊。";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(pre.textContent).then(function () { msg.textContent = "已複製，到粉專私訊貼上就好。"; }, fallback);
    } else fallback();
  });
})();

// 現貨狀態：stock.json 由客戶紀錄後台的庫存（只取「成品」）產生，只有狀態、沒有數量
(function () {
  var sec = document.getElementById("stock");
  if (!sec || !window.fetch) return;
  var LABEL = { "in": "有現貨", low: "少量", out: "缺貨，可預訂" };
  fetch("stock.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.items || !d.items.length) return;
    var ul = document.getElementById("stockList");
    d.items.forEach(function (it) {
      var li = document.createElement("li"), name = document.createElement("span"), st = document.createElement("span");
      name.textContent = it.name;
      st.className = "st " + (LABEL[it.status] ? it.status : "out");
      st.textContent = LABEL[it.status] || "請私訊確認";
      li.appendChild(name); li.appendChild(st); ul.appendChild(li);
    });
    document.getElementById("stockUpdated").textContent = "更新於 " + d.updated + "。實際庫存以私訊確認為準。";
    sec.hidden = false;
  }).catch(function () {});
})();
