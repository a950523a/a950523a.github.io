// 海龜電能網站共用程式：線上填單直寫後台＋Email通知（price.html）、現貨狀態（shop.html）
var TURTLE_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCKaSHgOAF6_SJzLI7HdCUZFIbbQk2ta48",
  authDomain: "turtlepower-admin.firebaseapp.com",
  projectId: "turtlepower-admin",
  storageBucket: "turtlepower-admin.firebasestorage.app",
  messagingSenderId: "823327940229",
  appId: "1:823327940229:web:a8e42e5e14550b5bab13ec"
};
// 填入部署好的 Google Apps Script 網頁應用程式網址（notify-apps-script.gs），即可在收到新填單時自動寄 Email 通知
var NOTIFY_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbx8AT553WiSLMCqSICGpOQuv4kR7iXa2jb1uHz62bYBt3xMa_DdvCfidYHdfrQcdt-ETw/exec";

var fbDb = null;
try {
  if (window.firebase && firebase.firestore) {
    if (!firebase.apps.length) firebase.initializeApp(TURTLE_FIREBASE_CONFIG);
    fbDb = firebase.firestore();
  }
} catch (e) {}

(function () {
  var form = document.getElementById("orderForm");
  if (!form) return;
  var PLAN = { retrofit: "原廠充電器改裝（鑽孔費 NT$300）", xt90: "XT90 版（免施工費）" };
  var BOX_NAME = { hw: "高階款", basic: "基礎款", basicOled: "基礎款 OLED 版" };
  var BOX_PRICE = { retrofit: { hw: 3200, basic: 2000, basicOled: 2400 }, xt90: { hw: 3300, basic: 2100, basicOled: 2500 } };
  function boxPrice(k) { return "NT$" + BOX_PRICE[val("plan")][k].toLocaleString("en-US"); }
  var PSU = { buy: "代購 1500 W 電源（請報價）", own: "自備電源" };
  var PAY = { transfer: "轉帳（寄回免運）", famistore: "好賣+下單（寄回運費 NT$60）", cash: "面交付現" };
  var PAY_HINT = {
    transfer: "確認訂單後，我會主動聯繫您並提供轉帳帳號與實價。",
    famistore: "確認訂單後，我會通知您在好賣+賣場下單、一起結帳。",
    cash: "面交時當面付清。"
  };
  function val(name) { var el = form.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : ""; }
  function orderNo() {
    var abc = "23456789ABCDEFGHJKMNPQRSTUVWXYZ", d = new Date(), r = "", bytes = new Uint8Array(4), i;
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 256);
    for (i = 0; i < 4; i++) r += abc[bytes[i] % abc.length];
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return "HG-" + p(d.getFullYear() % 100) + p(d.getMonth() + 1) + p(d.getDate()) + "-" + r;
  }

  var shipInfo = document.getElementById("shipInfo"), heardEl = document.getElementById("oHeard");
  var heardWrap = document.getElementById("oHeardOtherWrap");
  function isStore() { return val("ship") === "店到店寄送"; }
  var payFami = document.getElementById("payFamiOpt"), payCash = document.getElementById("payCashOpt");

  function syncOrderFields() {
    Array.prototype.forEach.call(form.querySelectorAll("[data-box]"), function (el) { el.textContent = boxPrice(el.getAttribute("data-box")); });
    document.getElementById("ownHint").textContent = val("plan") === "retrofit" ? "要鑽孔，一定要是我指定的那款，確認訂單時會核對型號" : "輸出是 XT90 接頭就能用（沒有可加焊，NT$200）";
    renderSum();
    shipInfo.hidden = !isStore();
    heardWrap.hidden = heardEl.value !== "other";
    payFami.hidden = !isStore(); payCash.hidden = isStore();
    var hiddenPick = form.querySelector('input[name="pay"]:checked');
    if (!hiddenPick || hiddenPick.closest("label").hidden) form.querySelector('input[name="pay"][value="transfer"]').checked = true;
    document.getElementById("payHint").textContent = PAY_HINT[val("pay")] || "";
  }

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
    return { rows: rows, total: total, buy: buy, fixed: fixed };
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
      if (el) el.textContent = r.total;
    });
    document.getElementById("sumNote").textContent = (r.buy ? "電源依匯率，確認訂單時報實價。" : "") + (val("ship") === "店到店寄送" ? "原廠充電器寄來的運費自付。" : "");
  }

  form.addEventListener("change", syncOrderFields);
  var qBox = new URLSearchParams(location.search).get("box");
  var qEl = qBox && BOX_NAME[qBox] && form.querySelector('input[name="box"][value="' + qBox + '"]');
  if (qEl) qEl.checked = true;
  syncOrderFields();

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var nameEl = document.getElementById("oName"), name = nameEl.value.trim(), err = document.getElementById("oErr");
    var contactEl = document.getElementById("oContact"), contact = contactEl ? contactEl.value.trim() : "";
    var recvEl = document.getElementById("oRecv"), phoneEl = document.getElementById("oPhone"), storeEl = document.getElementById("oStore");
    var recv = recvEl.value.trim(), phone = phoneEl.value.replace(/[\s-]/g, ""), store = storeEl.value.trim();

    if (isStore()) {
      if (!recv) { err.textContent = "請填收件人姓名，取貨時要核對證件。"; recvEl.focus(); return; }
      if (!/^09\d{8}$/.test(phone)) { err.textContent = "請填 09 開頭的 10 碼手機號碼。"; phoneEl.focus(); return; }
      if (!store) { err.textContent = "請填取件門市。"; storeEl.focus(); return; }
    }
    if (!name) { err.textContent = "請填稱呼，我才知道怎麼稱呼您。"; nameEl.focus(); return; }
    if (!contact) { err.textContent = "請填聯絡方式（LINE ID、手機或 FB 名稱），我才能主動聯繫您確認訂單。"; if (contactEl) contactEl.focus(); return; }
    err.textContent = "";

    var submitBtn = document.getElementById("submitOrderBtn");
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "送出訂單中…"; }

    var no = orderNo(), note = document.getElementById("oNote").value.trim();
    var heard = heardEl.value === "other" ? document.getElementById("oHeardOther").value.trim() : heardEl.value;
    var sum = sumParts();
    var addons = [];
    if (document.getElementById("addGunHolder").checked) addons.push("TES 充電槍掛座 NT$200");
    if (document.getElementById("addSensor").checked) addons.push("iE125／勁炫125 輪速感應器 NT$500");
    if (document.getElementById("addPlateLed").checked) addons.push("iE125 牌照燈 LED（T10，白光）NT$50");

    var lines = [
      "【海龜電能 線上訂單】",
      "單號：" + no,
      "稱呼：" + name,
      "聯絡方式：" + contact,
      "方案：" + PLAN[val("plan")],
      "控制盒：" + BOX_NAME[val("box")] + " " + boxPrice(val("box")),
      "主電源：" + PSU[val("psu")],
      "原廠充電器：" + val("charger") + (document.getElementById("chargerBroken").checked ? "（電源板已燒掉，充電槍完好）" : ""),
      "拆下的零件：" + (val("keepParts") === "discard" ? "不用寄回，交給海龜電能處理" : "寄回給我"),
      "交貨方式：" + val("ship"),
      "付款方式：" + PAY[val("pay")]
    ];
    if (addons.length) lines.push("加購：" + addons.join("、"));
    lines.push("預估合計：" + sum.total + (sum.buy ? "（電源待報價）" : ""));
    if (isStore()) lines.push("收件人：" + recv, "收件手機：" + phone, "取件門市：" + store);
    if (heard) lines.push("從哪裡知道我們：" + heard);
    if (note) lines.push("備註：" + note);

    var now = new Date();
    function p2(n) { return (n < 10 ? "0" : "") + n; }
    var orderedYmd = now.getFullYear() + "-" + p2(now.getMonth() + 1) + "-" + p2(now.getDate());
    var intakeNotes = [
      "控制盒：" + BOX_NAME[val("box")] + " " + boxPrice(val("box")),
      "拆下零件：" + (val("keepParts") === "discard" ? "不用，交給海龜電能處理" : "留著，跟控制盒一起寄回"),
      addons.length ? "加購：" + addons.join("、") : "",
      "預估合計：" + sum.total + (sum.buy ? "（電源待報價）" : ""),
      note ? "客戶備註：" + note : ""
    ].filter(Boolean).join("\n");

    var customerDoc = {
      orderNo: no,
      source: "site",
      name: name.slice(0, 100),
      contact: contact.slice(0, 200),
      product: val("plan"),
      psu: val("psu"),
      status: "ordered",
      ordered: orderedYmd,
      delivered: "",
      price: sum.buy ? null : sum.fixed,
      serial: "",
      hw: "",
      fw: "",
      notes: intakeNotes.slice(0, 1000),
      charger: val("charger"),
      ship: isStore() ? "store" : "meet",
      recvName: isStore() ? recv.slice(0, 100) : "",
      recvPhone: isStore() ? phone.slice(0, 40) : "",
      recvStore: isStore() ? store.slice(0, 200) : "",
      broken: !!document.getElementById("chargerBroken").checked,
      heard: (heard || "").slice(0, 200),
      payCh: val("pay"),
      trackIn: "",
      trackOut: "",
      shipFee: null,
      shipFeeBy: "",
      log: [],
      created: orderedYmd
    };

    var syncMsg = document.getElementById("syncMsg");
    var out = document.getElementById("orderOut");

    function showResult(okText) {
      document.getElementById("orderNo").textContent = no;
      document.getElementById("orderText").textContent = lines.join("\n");
      document.getElementById("copyMsg").textContent = "";
      if (syncMsg) syncMsg.textContent = okText;
      out.hidden = false;
      out.scrollIntoView({ block: "start" });
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "送出訂單"; }
    }

    if (NOTIFY_WEBHOOK_URL && window.fetch) {
      fetch(NOTIFY_WEBHOOK_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          orderNo: no, name: name, contact: contact,
          planLabel: PLAN[val("plan")], psuLabel: PSU[val("psu")],
          shipLabel: val("ship"), payLabel: PAY[val("pay")],
          totalLabel: sum.total, recvName: customerDoc.recvName,
          recvPhone: customerDoc.recvPhone, recvStore: customerDoc.recvStore,
          notes: intakeNotes
        })
      }).catch(function () {});
    }

    if (fbDb) {
      fbDb.collection("customers").add(customerDoc).then(function () {
        showResult("✅ 訂單已成功送出並寫入海龜電能系統！不需再複製貼上，我會盡快透過您留的聯絡方式回覆確認。");
      }).catch(function () {
        showResult("⚠️ 自動送出暫時失敗，麻煩您按下方「複製訂單內容」貼到粉專私訊給我。");
      });
    } else {
      showResult("⚠️ 無法連線至系統，麻煩您按下方「複製訂單內容」貼到粉專私訊給我。");
    }
  });

  document.getElementById("copyBtn").addEventListener("click", function () {
    var pre = document.getElementById("orderText"), msg = document.getElementById("copyMsg");
    function fallback() {
      var range = document.createRange(), sel = window.getSelection();
      range.selectNodeContents(pre); sel.removeAllRanges(); sel.addRange(range);
      msg.textContent = "已選取訂單內容，請按複製。";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(pre.textContent).then(function () { msg.textContent = "已複製訂單內容，可自行留存或貼到粉專。"; }, fallback);
    } else fallback();
  });
})();

// 現貨狀態：優先讀取 Firebase public/stock（只含狀態、不含數量），無資料則退回 stock.json
(function () {
  var sec = document.getElementById("stock");
  if (!sec) return;
  var LABEL = { "in": "有現貨", low: "少量", out: "缺貨，可預訂" };
  function renderStock(d) {
    if (!d || !d.items || !d.items.length) return false;
    var ul = document.getElementById("stockList");
    ul.textContent = "";
    d.items.forEach(function (it) {
      var li = document.createElement("li"), name = document.createElement("span"), st = document.createElement("span");
      name.textContent = it.name;
      st.className = "st " + (LABEL[it.status] ? it.status : "out");
      st.textContent = LABEL[it.status] || "請私訊確認";
      li.appendChild(name); li.appendChild(st); ul.appendChild(li);
    });
    var upd = String(d.updatedAt || d.updated || "").slice(0, 10);
    document.getElementById("stockUpdated").textContent = (upd ? "更新於 " + upd + "。" : "") + "實際庫存以確認訂單時為準。";
    sec.hidden = false;
    return true;
  }
  function loadFallback() {
    if (!window.fetch) return;
    fetch("stock.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(renderStock).catch(function () {});
  }
  if (fbDb) {
    fbDb.collection("public").doc("stock").get().then(function (doc) {
      if (!doc.exists || !renderStock(doc.data())) loadFallback();
    }).catch(loadFallback);
  } else {
    loadFallback();
  }
})();
