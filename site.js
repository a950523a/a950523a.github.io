// 海龜電能網站共用程式：線上填單直寫後台＋自動報價＋工單查詢（price.html）、現貨狀態（shop.html / price.html）
var TURTLE_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCKaSHgOAF6_SJzLI7HdCUZFIbbQk2ta48",
  authDomain: "turtlepower-admin.firebaseapp.com",
  projectId: "turtlepower-admin",
  storageBucket: "turtlepower-admin.firebasestorage.app",
  messagingSenderId: "823327940229",
  appId: "1:823327940229:web:a8e42e5e14550b5bab13ec"
};
var NOTIFY_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbx8AT553WiSLMCqSICGpOQuv4kR7iXa2jb1uHz62bYBt3xMa_DdvCfidYHdfrQcdt-ETw/exec";

var fbDb = null;
try {
  if (window.firebase && firebase.firestore) {
    if (!firebase.apps.length) firebase.initializeApp(TURTLE_FIREBASE_CONFIG);
    fbDb = firebase.firestore();
  }
} catch (e) {}

// 共用：主電源即時報價與填單後指引（由後台設定頁 public/config 同步）
var liveConfig = { psuPrice: null, lead: "", shipGuide: "" };
var loadPublicConfig = (function () {
  var p = null;
  return function () {
    if (p) return p;
    p = fbDb ? fbDb.collection("public").doc("config").get().then(function (doc) {
      return doc.exists ? (doc.data() || null) : null;
    }).catch(function () { return null; }) : Promise.resolve(null);
    return p;
  };
})();

(function () {
  var form = document.getElementById("orderForm");
  if (!form) return;
  var PLAN = { retrofit: "改裝・一體版（控制盒鎖在電源上，鑽孔費 NT$300）", xt90: "改裝・分離版（插頭 XT90 接電源，免施工費）" };
  var BOX_NAME = { hw: "高階款", basic: "基礎款", basicOled: "基礎款 OLED 版" };
  var BOX_PRICE = { retrofit: { hw: 3200, basic: 2000, basicOled: 2400 }, xt90: { hw: 3300, basic: 2100, basicOled: 2500 } };
  function boxPrice(k) { return "NT$" + BOX_PRICE[val("plan")][k].toLocaleString("en-US"); }
  var PAY = { transfer: "轉帳（寄回免運）", famistore: "好賣+下單（寄回運費 NT$60）", cash: "面交付現" };
  var PAY_HINT = {
    transfer: "完工後再付款，轉帳寄回免運。",
    famistore: "完工後於好賣+賣場下單、全家取貨付款（運費 NT$60）。",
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
    document.getElementById("ownHint").textContent = val("plan") === "retrofit" ? "要鑽孔，一定要是我指定的那款；網站沒有放購買連結，請先私訊問型號" : "輸出是 XT90 接頭就能用（沒有的話，限指定型號可加焊 XT90 座，NT$200）";
    renderSum();
    shipInfo.hidden = !isStore();
    heardWrap.hidden = heardEl.value !== "other";
    payFami.hidden = !isStore(); payCash.hidden = isStore();
    var hiddenPick = form.querySelector('input[name="pay"]:checked');
    if (!hiddenPick || hiddenPick.closest("label").hidden) form.querySelector('input[name="pay"][value="transfer"]').checked = true;
    document.getElementById("payHint").textContent = PAY_HINT[val("pay")] || "";
    var chainSeven = document.getElementById("chainSevenOpt");
    var isFamiPay = isStore() && val("pay") === "famistore";
    if (chainSeven) chainSeven.hidden = isFamiPay;
    if (isFamiPay) {
      var famiRadio = form.querySelector('input[name="storeChain"][value="全家"]');
      if (famiRadio) famiRadio.checked = true;
    }
    var chain = val("storeChain") || "全家";
    var mapLink = document.getElementById("storeMapLink");
    var storeInp = document.getElementById("oStore");
    var codeInp = document.getElementById("oStoreCode");
    var chainHint = document.getElementById("storeChainHint");
    if (mapLink) {
      mapLink.href = chain === "7-11" ? "https://emap.pcsc.com.tw/" : "https://www.family.com.tw/Marketing/zh/Map";
      mapLink.textContent = chain === "7-11" ? "開啟 7-11 官方門市地圖查詢 ↗" : "開啟全家官方門市地圖查詢 ↗";
    }
    if (storeInp) storeInp.placeholder = chain === "7-11" ? "例如：自立門市（請填完整門市名）" : "例如：中和秀吉店（請填完整店名）";
    if (codeInp) codeInp.placeholder = chain === "7-11" ? "例如：123456（6 碼店號）" : "例如：016923（6 碼店號／服務代號）";
    if (chainHint) {
      chainHint.textContent = isFamiPay
        ? "好賣+ 限寄全家超商（若想寄 7-11 請將上方付款方式改為「轉帳」）；請填完整店名，勿只填縣市。"
        : "請填寫完整店名（如「新竹東門店」「自立門市」），勿只填縣市或地址；可點上方連結查詢官方門市名稱與店號。";
    }
  }

  var PSU_LO = 2000, PSU_HI = 3000;
  var ADDONS = [["addGunHolder", "充電槍掛座", 200], ["addSensor", "輪速感應器", 500], ["addPlateLed", "牌照燈 LED", 50]];
  function nt(n) { return "NT$" + Math.round(n).toLocaleString("en-US"); }
  function hasExactPsu() { return typeof liveConfig.psuPrice === "number" && liveConfig.psuPrice > 0; }

  function sumParts() {
    var rows = [], fixed = 0, plan = val("plan");
    var box = BOX_PRICE[plan][val("box")];
    rows.push([BOX_NAME[val("box")] + "控制盒" + (plan === "xt90" ? "（分離版）" : ""), nt(box)]); fixed += box;
    if (plan === "retrofit") { rows.push(["鑽孔費", nt(300)]); fixed += 300; }
    ADDONS.forEach(function (a) { if (document.getElementById(a[0]).checked) { rows.push([a[1], nt(a[2])]); fixed += a[2]; } });
    if (isStore() && val("pay") === "famistore") { rows.push(["寄回運費（好賣+）", nt(60)]); fixed += 60; }
    var buy = val("psu") === "buy";
    var exactPsu = buy && hasExactPsu();
    if (exactPsu) {
      rows.splice(1, 0, ["1500 W 主電源（最新實價）", nt(liveConfig.psuPrice)]);
      var exactTotal = fixed + liveConfig.psuPrice;
      return { rows: rows, total: nt(exactTotal), buy: true, exact: true, exactTotal: exactTotal, fixed: fixed };
    } else if (buy) {
      rows.splice(1, 0, ["主電源（代購）", "約 " + nt(PSU_LO) + "～" + PSU_HI.toLocaleString("en-US")]);
      return { rows: rows, total: "約 " + nt(fixed + PSU_LO) + "～" + (fixed + PSU_HI).toLocaleString("en-US"), buy: true, exact: false, exactTotal: null, fixed: fixed };
    } else {
      rows.splice(1, 0, ["主電源（自備）", nt(0)]);
      return { rows: rows, total: nt(fixed), buy: false, exact: true, exactTotal: fixed, fixed: fixed };
    }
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
    var noteParts = [];
    if (r.buy && !r.exact) noteParts.push("電源依匯率，確認訂單時報實價。");
    if (r.buy && r.exact) noteParts.push("已套用目前最新主電源實價。");
    if (liveConfig.lead) noteParts.push("交期：" + liveConfig.lead);
    if (val("ship") === "店到店寄送") noteParts.push("原廠充電器寄來的運費自付。");
    document.getElementById("sumNote").textContent = noteParts.join(" ");
  }

  // 讀取後台設定的公開電源報價與交期指引
  loadPublicConfig().then(function (d) {
    if (!d) return;
    if (typeof d.psuPrice === "number" && d.psuPrice > 0) {
      liveConfig.psuPrice = d.psuPrice;
      var lbl = document.getElementById("psuPriceLabel");
      var hint = document.getElementById("psuHint");
      if (lbl) lbl.textContent = nt(d.psuPrice);
      if (hint) hint.textContent = "目前主電源實價 " + nt(d.psuPrice) + "（已直接計入總金額，不需另外私訊詢價）。";
    }
    if (d.lead) liveConfig.lead = String(d.lead);
    if (d.shipGuide) liveConfig.shipGuide = String(d.shipGuide);
    renderSum();
  });

  form.addEventListener("change", syncOrderFields);
  var qBox = new URLSearchParams(location.search).get("box");
  var qEl = qBox && BOX_NAME[qBox] && form.querySelector('input[name="box"][value="' + qBox + '"]');
  if (qEl) qEl.checked = true;
  syncOrderFields();

  var pendingOrder = null;
  var otpBox = document.getElementById("otpBox");
  var otpHint = document.getElementById("otpHint");
  var otpCodeEl = document.getElementById("otpCode");
  var otpErr = document.getElementById("otpErr");
  var otpVerifyBtn = document.getElementById("otpVerifyBtn");
  var otpResendBtn = document.getElementById("otpResendBtn");

  function callAppsScript(payload) {
    return fetch(NOTIFY_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); });
  }

  function sendOtpCode(email, btn, defaultText) {
    if (btn) { btn.disabled = true; btn.textContent = "寄送驗證碼中…"; }
    if (otpErr) otpErr.textContent = "";
    return callAppsScript({ action: "sendOtp", email: email }).then(function (res) {
      if (btn) { btn.disabled = false; btn.textContent = defaultText; }
      if (!res || !res.ok) {
        var msg = (res && res.error) || "驗證碼寄送失敗，請稍後再試。";
        if (otpBox && !otpBox.hidden && otpErr) otpErr.textContent = msg;
        else document.getElementById("oErr").textContent = msg;
        return false;
      }
      if (otpHint) otpHint.textContent = "已寄出 6 位數驗證碼至 " + email + "（10 分鐘內有效，若沒看到請檢查垃圾信件匣）：";
      if (otpBox) otpBox.hidden = false;
      if (otpCodeEl) { otpCodeEl.value = ""; otpCodeEl.focus(); }
      return true;
    }).catch(function () {
      if (btn) { btn.disabled = false; btn.textContent = defaultText; }
      var msg = "無法連線至驗證信箱服務，請確認網路或稍後再試。";
      if (otpBox && !otpBox.hidden && otpErr) otpErr.textContent = msg;
      else document.getElementById("oErr").textContent = msg;
      return false;
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var nameEl = document.getElementById("oName"), name = nameEl.value.trim(), err = document.getElementById("oErr");
    var emailEl = document.getElementById("oEmail"), email = emailEl ? emailEl.value.trim().toLowerCase() : "";
    var recvEl = document.getElementById("oRecv"), phoneEl = document.getElementById("oPhone"), storeEl = document.getElementById("oStore"), codeEl = document.getElementById("oStoreCode");
    var chain = val("storeChain") || "全家";
    var recv = recvEl.value.trim(), phone = phoneEl.value.replace(/[\s-]/g, "");
    var rawStore = storeEl.value.trim().replace(/^(?:全家|7-11|7-ELEVEN|711|統一超商)\s*/i, "").trim();
    var storeCode = codeEl ? codeEl.value.trim().replace(/\s+/g, "") : "";
    var CITY_ONLY_RE = /^(?:[台臺][北中南東]|新北|桃園|基隆|新竹|苗栗|彰化|南投|雲林|嘉義|屏東|宜蘭|花蓮|臺東|台東|澎湖|金門|連江)[縣市]?(?:[\u4e00-\u9fa5]{1,3}[區鄉鎮市])?$/;

    if (isStore()) {
      if (!recv) { err.textContent = "請填收件人姓名，取貨時要核對證件。"; recvEl.focus(); return; }
      if (!/^09\d{8}$/.test(phone)) { err.textContent = "請填 09 開頭的 10 碼手機號碼。"; phoneEl.focus(); return; }
      if (!rawStore || rawStore.length < 2) { err.textContent = "請填寫完整的取件門市名稱（例如：新竹東門店、自立門市）。"; storeEl.focus(); return; }
      if (CITY_ONLY_RE.test(rawStore)) { err.textContent = "請填寫具體的「門市名稱」（例如：新竹東門店、自立門市），不能只填縣市或行政區喔！可點上方連結查官方門市地圖。"; storeEl.focus(); return; }
      if (/(?:路|街|段|巷|弄|號)$/.test(rawStore) && !/(?:店|門市)$/.test(rawStore)) { err.textContent = "這裡看起來像是地址，請填寫超商「門市名稱」（例如：新竹東門店），可點上方連結查詢。"; storeEl.focus(); return; }
    }
    var store = chain + " " + rawStore + (storeCode ? "（店號 " + storeCode + "）" : "");
    if (!name) { err.textContent = "請填稱呼。"; nameEl.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "請填寫正確的 Email 信箱以接收驗證碼與訂單通知。"; if (emailEl) emailEl.focus(); return; }
    err.textContent = "";

    var no = orderNo(), note = document.getElementById("oNote").value.trim();
    var heard = heardEl.value === "other" ? document.getElementById("oHeardOther").value.trim() : heardEl.value;
    var sum = sumParts();
    var psuLabel = val("psu") === "buy" ? (hasExactPsu() ? "代購 1500 W 電源（" + nt(liveConfig.psuPrice) + "）" : "代購 1500 W 電源（請報價）") : "自備電源";
    var addons = [];
    if (document.getElementById("addGunHolder").checked) addons.push("TES 充電槍掛座 NT$200");
    if (document.getElementById("addSensor").checked) addons.push("iE125／勁炫125 輪速感應器 NT$500");
    if (document.getElementById("addPlateLed").checked) addons.push("iE125 牌照燈 LED（T10，白光）NT$50");

    var lines = [
      "【海龜電能 線上訂單】",
      "單號：" + no,
      "稱呼：" + name,
      "Email：" + email,
      "方案：" + PLAN[val("plan")],
      "控制盒：" + BOX_NAME[val("box")] + " " + boxPrice(val("box")),
      "主電源：" + psuLabel,
      "原廠充電器：" + val("charger") + (document.getElementById("chargerBroken").checked ? "（壞掉沒辦法充電，充電槍完好）" : ""),
      "拆下的零件：" + (val("keepParts") === "discard" ? "不用寄回，交給海龜電能處理" : "寄回給我"),
      "交貨方式：" + val("ship"),
      "付款方式：" + PAY[val("pay")]
    ];
    if (addons.length) lines.push("加購：" + addons.join("、"));
    lines.push((sum.exact ? "訂單合計：" : "預估合計：") + sum.total + (sum.buy && !sum.exact ? "（電源待報價）" : ""));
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
      (sum.exact ? "訂單合計：" : "預估合計：") + sum.total + (sum.buy && !sum.exact ? "（電源待報價）" : ""),
      note ? "客戶備註：" + note : ""
    ].filter(Boolean).join("\n");

    var finalPrice = sum.exact ? sum.exactTotal : null;
    var BOX_TIER_MAP = { hw: "pro", basic: "basic", basicOled: "basic_oled" };
    var customerDoc = {
      orderNo: no,
      source: "site",
      name: name.slice(0, 100),
      contact: email.slice(0, 200),
      product: val("plan"),
      boxTier: BOX_TIER_MAP[val("box")] || "",
      psu: val("psu"),
      psuPrice: (val("psu") === "buy" && hasExactPsu()) ? Math.round(liveConfig.psuPrice) : null,
      status: "ordered",
      ordered: orderedYmd,
      delivered: "",
      price: finalPrice,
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

    var publicStatusDoc = {
      orderNo: no,
      product: val("plan"),
      status: "ordered",
      ordered: orderedYmd,
      delivered: "",
      psu: val("psu"),
      price: finalPrice,
      ship: isStore() ? "store" : "meet",
      payCh: val("pay"),
      trackIn: "",
      trackOut: "",
      publicNote: "",
      updatedAt: orderedYmd
    };

    pendingOrder = {
      no: no,
      email: email,
      lines: lines,
      customerDoc: customerDoc,
      publicStatusDoc: publicStatusDoc,
      notifyPayload: {
        orderNo: no, name: name, email: email,
        product: customerDoc.product, payCh: customerDoc.payCh,
        planLabel: PLAN[val("plan")], psuLabel: psuLabel,
        shipLabel: val("ship"), payLabel: PAY[val("pay")],
        totalLabel: sum.total, recvName: customerDoc.recvName,
        recvPhone: customerDoc.recvPhone, recvStore: customerDoc.recvStore,
        notes: intakeNotes, shipGuide: liveConfig.shipGuide || ""
      }
    };

    if (typeof window.gtag === "function") {
      window.gtag("event", "otp_sent", { plan: customerDoc.product, psu: customerDoc.psu, ship: customerDoc.ship, pay: customerDoc.payCh });
    }
    sendOtpCode(email, document.getElementById("submitOrderBtn"), "送出訂單（寄送 Email 驗證碼）");
  });

  if (otpResendBtn) {
    otpResendBtn.addEventListener("click", function () {
      if (!pendingOrder) return;
      sendOtpCode(pendingOrder.email, otpResendBtn, "重寄");
    });
  }

  function finishVerifiedOrder() {
    if (!pendingOrder) return;
    var code = otpCodeEl ? otpCodeEl.value.trim() : "";
    if (!/^\d{6}$/.test(code)) {
      if (otpErr) otpErr.textContent = "請輸入 6 位數數字驗證碼。";
      if (otpCodeEl) otpCodeEl.focus();
      return;
    }
    if (otpErr) otpErr.textContent = "";
    if (otpVerifyBtn) { otpVerifyBtn.disabled = true; otpVerifyBtn.textContent = "驗證並送出中…"; }

    var reqPayload = Object.assign({ action: "verifyAndNotify", code: code }, pendingOrder.notifyPayload);
    callAppsScript(reqPayload).then(function (res) {
      if (!res || !res.ok) {
        if (otpErr) otpErr.textContent = (res && res.error) || "驗證碼錯誤或已過期，請重新確認。";
        if (otpVerifyBtn) { otpVerifyBtn.disabled = false; otpVerifyBtn.textContent = "確認驗證碼並送出"; }
        return;
      }

      var cur = pendingOrder;
      pendingOrder = null;
      if (otpBox) otpBox.hidden = true;
      if (otpVerifyBtn) { otpVerifyBtn.disabled = false; otpVerifyBtn.textContent = "確認驗證碼並送出"; }
      if (typeof window.gtag === "function") {
        window.gtag("event", "generate_lead", {
          currency: "TWD",
          value: Number(cur.customerDoc && cur.customerDoc.price) || 0,
          plan: cur.customerDoc && cur.customerDoc.product || "",
          psu: cur.customerDoc && cur.customerDoc.psu || "",
          ship: cur.customerDoc && cur.customerDoc.ship || "",
          pay: cur.customerDoc && cur.customerDoc.payCh || ""
        });
      }

      var syncMsg = document.getElementById("syncMsg");
      var out = document.getElementById("orderOut");
      var guideBox = document.getElementById("shipGuideBox");
      var trackNewBtn = document.getElementById("trackNewBtn");

      function showResult(okText) {
        document.getElementById("orderNo").textContent = cur.no;
        document.getElementById("orderText").textContent = cur.lines.join("\n");
        document.getElementById("copyMsg").textContent = "";
        if (syncMsg) syncMsg.textContent = okText;
        if (guideBox) {
          if (liveConfig.shipGuide || liveConfig.lead) {
            guideBox.textContent = "";
            var title = document.createElement("b");
            title.textContent = "後續寄件與交期說明";
            guideBox.appendChild(title);
            var txt = [liveConfig.shipGuide, liveConfig.lead ? "預估交期：" + liveConfig.lead : ""].filter(Boolean).join("\n\n");
            guideBox.appendChild(document.createTextNode(txt));
            guideBox.hidden = false;
          } else {
            guideBox.hidden = true;
          }
        }
        if (trackNewBtn) {
          trackNewBtn.href = "#track";
          trackNewBtn.onclick = function () {
            var ti = document.getElementById("trackNo");
            if (ti) ti.value = cur.no;
            if (window._lookupOrderStatus) window._lookupOrderStatus(cur.no);
          };
        }
        out.hidden = false;
        out.scrollIntoView({ block: "start" });
      }

      if (fbDb) {
        Promise.all([
          fbDb.collection("customers").add(cur.customerDoc),
          fbDb.collection("order_status").doc(cur.no).set(cur.publicStatusDoc).catch(function () {})
        ]).then(function () {
          showResult("✅ Email 驗證成功，訂單已建立！確認信與寄件資訊已寄至 " + cur.email + "，不需再私訊粉專。");
        }).catch(function () {
          showResult("✅ Email 已驗證並寄出確認信（系統寫入稍有延遲，請保留此單號）。");
        });
      } else {
        showResult("✅ Email 已驗證並寄出確認信（單號 " + cur.no + "）。");
      }
    }).catch(function () {
      if (otpErr) otpErr.textContent = "驗證連線失敗，請稍後再試一次。";
      if (otpVerifyBtn) { otpVerifyBtn.disabled = false; otpVerifyBtn.textContent = "確認驗證碼並送出"; }
    });
  }

  if (otpVerifyBtn) otpVerifyBtn.addEventListener("click", finishVerifiedOrder);
  if (otpCodeEl) otpCodeEl.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); finishVerifiedOrder(); } });

  document.getElementById("copyBtn").addEventListener("click", function () {
    var msg = document.getElementById("copyMsg");
    var txt = document.getElementById("orderText").textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { msg.textContent = "已複製訂單內容，可自行留存。"; }, function () { msg.textContent = "請直接複製上方訂單內容。"; });
    } else {
      msg.textContent = "請直接複製上方訂單內容。";
    }
  });
})();

// 工單進度與保固查詢（price.html #track，讀取去識別化的 order_status/{orderNo}）
(function () {
  var form = document.getElementById("trackForm");
  if (!form) return;
  var PRODUCTS = { retrofit: "改裝・一體版", xt90: "改裝・分離版", board: "控制盒（單買）", sensor: "輪速感應器", holder: "TES 充電槍掛座", plateLed: "牌照燈 LED", repair: "維修／移植電源", other: "其他" };
  var SHIP = { store: "店到店寄送", home: "宅配到府", meet: "新北中和面交" };
  var PAY = { transfer: "轉帳（寄回免運）", famistore: "好賣+下單", cash: "面交付現" };
  var CARRIERS = {
    fami: { name: "全家店到店", url: "https://www.famiport.com.tw/Web_Famiport/page/process.aspx" },
    seven: { name: "7-11 交貨便", url: "https://eservice.7-11.com.tw/e-tracking/search.aspx" },
    famistore: { name: "好賣+（全家）", url: "https://www.famiport.com.tw/Web_Famiport/page/process.aspx" },
    tcat: { name: "黑貓宅急便", url: "https://www.t-cat.com.tw/inquire/trace.aspx" },
    post: { name: "中華郵政", url: "https://postserv.post.gov.tw/pstmail/main_mail.html" },
    other: { name: "物流", url: "" }
  };
  var STEPS = [["ordered", "1. 已填單"], ["received", "2. 已收到"], ["making", "3. 製作／改裝中"], ["done", "4. 已完成"], ["shipped", "5. 已寄出"], ["delivered", "6. 已交付"]];
  var POLICY_START = "2026-10-01", PSU_DAYS_CHANGE = "2026-11-26";

  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function addMonths(s, n) { var p = s.split("-").map(Number); var last = new Date(p[0], p[1] - 1 + n + 1, 0).getDate(); return ymd(new Date(p[0], p[1] - 1 + n, Math.min(p[2], last))); }
  function addDays(s, n) { var p = s.split("-").map(Number); return ymd(new Date(p[0], p[1] - 1, p[2] + n)); }
  function daysLeft(end) { return Math.round((Date.parse(end) - Date.parse(ymd(new Date()))) / 86400000); }

  function renderOrder(d) {
    var out = document.getElementById("trackOut");
    out.textContent = "";
    var wrap = document.createElement("div");
    wrap.style.display = "grid";
    wrap.style.gap = "12px";

    if (d.status === "cancelled") {
      var bad = document.createElement("div");
      bad.className = "note";
      bad.textContent = "這筆訂單（" + d.orderNo + "）狀態為「已取消」。";
      wrap.appendChild(bad);
    } else {
      var idx = STEPS.findIndex(function (s) { return s[0] === d.status; });
      if (idx < 0) idx = 0;
      var bar = document.createElement("div");
      bar.className = "prog-steps";
      STEPS.forEach(function (s, i) {
        var step = document.createElement("div");
        step.className = "prog-step" + (i < idx ? " done" : i === idx ? " cur" : "");
        step.textContent = (i <= idx ? "✓ " : "") + s[1];
        bar.appendChild(step);
      });
      wrap.appendChild(bar);
    }

    if (d.publicNote) {
      var noteBox = document.createElement("div");
      noteBox.className = "track-note";
      noteBox.textContent = "最新進度備註：" + d.publicNote;
      wrap.appendChild(noteBox);
    }

    var meta = document.createElement("div");
    meta.className = "track-meta";
    function addMeta(k, v) {
      if (!v) return;
      var box = document.createElement("div");
      var b = document.createElement("b"); b.textContent = k;
      box.appendChild(b); box.appendChild(document.createTextNode(v));
      meta.appendChild(box);
    }
    addMeta("單號", d.orderNo);
    addMeta("品項", d.itemSummary || PRODUCTS[d.product] || d.product || "—");
    addMeta("金額", typeof d.price === "number" && d.price > 0 ? "NT$" + Math.round(d.price).toLocaleString("en-US") : "確認中");
    addMeta("填單日期", d.ordered || "—");
    if (d.ship && SHIP[d.ship]) addMeta("交貨方式", SHIP[d.ship]);
    if (d.payCh && PAY[d.payCh]) addMeta("付款方式", PAY[d.payCh]);
    if (d.trackIn) addMeta("您寄出的物流單號", d.trackIn);
    if (d.trackOut) {
      var cInfo = CARRIERS[d.trackCarrier] || (d.payCh === "famistore" ? CARRIERS.famistore : d.ship === "store" ? CARRIERS.fami : null);
      addMeta("寄回物流單號", (cInfo ? cInfo.name + "：" : "") + d.trackOut);
    }
    if (d.delivered) addMeta("交付日期", d.delivered);

    if (d.status === "delivered" && d.delivered && d.delivered >= POLICY_START) {
      var wList = [];
      if (d.product === "retrofit" || d.product === "xt90" || d.product === "board") {
        var boxEnd = addMonths(d.delivered, 3);
        var bl = daysLeft(boxEnd);
        wList.push("控制盒保固至 " + boxEnd + (bl >= 0 ? "（剩 " + bl + " 天）" : "（已過保）"));
      }
      if (d.psu === "buy" && (d.product === "retrofit" || d.product === "xt90")) {
        var psuEnd = addDays(d.delivered, d.delivered >= PSU_DAYS_CHANGE ? 7 : 14);
        var pl = daysLeft(psuEnd);
        wList.push("代購電源保固至 " + psuEnd + (pl >= 0 ? "（剩 " + pl + " 天）" : "（已過保）"));
      }
      if (wList.length) addMeta("保固狀態", wList.join("；"));
    }
    if (d.updatedAt) addMeta("最後更新", d.updatedAt);
    wrap.appendChild(meta);

    if (d.trackOut) {
      var car = CARRIERS[d.trackCarrier] || (d.payCh === "famistore" ? CARRIERS.famistore : d.ship === "store" ? CARRIERS.fami : null);
      var tBar = document.createElement("div");
      tBar.className = "btns";
      var tMsg = document.createElement("span");
      tMsg.className = "fine";
      if (car && car.url) {
        var go = document.createElement("a");
        go.className = "btn primary";
        go.href = car.url;
        go.target = "_blank";
        go.rel = "noopener";
        go.textContent = "複製單號並前往" + car.name + "查貨態";
        go.addEventListener("click", function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(d.trackOut).then(function () { tMsg.textContent = "已複製單號 " + d.trackOut + "，在新分頁貼上即可查詢。"; }).catch(function () {});
          }
        });
        tBar.appendChild(go);
      } else {
        var cp = document.createElement("button");
        cp.type = "button";
        cp.className = "btn ghost";
        cp.textContent = "複製寄回單號";
        cp.addEventListener("click", function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(d.trackOut).then(function () { tMsg.textContent = "已複製單號 " + d.trackOut; }).catch(function () {});
          }
        });
        tBar.appendChild(cp);
      }
      tBar.appendChild(tMsg);
      wrap.appendChild(tBar);
    }

    if (d.status === "ordered" && !d.trackIn && (d.ship === "store" || d.ship === "home")) {
      var shipHint = document.createElement("div");
      shipHint.className = "track-note";
      shipHint.textContent = "📦 寄件提醒：請依「訂單建立成功」Email 內的超商門市資訊（全家／7-11）寄出原廠充電器，寄出後於下方輸入寄件編號回報即可（若找不到確認信，可點右下角 Messenger 洽詢）。";
      wrap.appendChild(shipHint);
      var inBox = document.createElement("form");
      inBox.className = "track-form";
      inBox.style.marginTop = "4px";
      var inInput = document.createElement("input");
      inInput.type = "text";
      inInput.maxLength = 40;
      inInput.placeholder = "已寄出原廠充電器？輸入您的超商／物流寄件編號";
      var inBtn = document.createElement("button");
      inBtn.type = "submit";
      inBtn.className = "btn primary";
      inBtn.textContent = "回報寄件編號";
      var inMsg = document.createElement("div");
      inMsg.className = "fine";
      inBox.appendChild(inInput);
      inBox.appendChild(inBtn);
      inBox.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var code = inInput.value.trim();
        if (code.length < 3) { inMsg.textContent = "請輸入正確的寄件編號（至少 3 碼）。"; return; }
        inBtn.disabled = true;
        inBtn.textContent = "送出中…";
        var nowYmd = ymd(new Date());
        fbDb.collection("order_status").doc(d.orderNo).update({ trackIn: code, updatedAt: nowYmd }).then(function () {
          if (typeof window.gtag === "function") window.gtag("event", "track_in_reported");
          if (NOTIFY_WEBHOOK_URL && window.fetch) {
            fetch(NOTIFY_WEBHOOK_URL, {
              method: "POST", mode: "no-cors",
              headers: { "Content-Type": "text/plain;charset=utf-8" },
              body: JSON.stringify({ type: "trackIn", orderNo: d.orderNo, trackIn: code })
            }).catch(function () {});
          }
          lookup(d.orderNo);
        }).catch(function () {
          inBtn.disabled = false;
          inBtn.textContent = "回報寄件編號";
          inMsg.textContent = "回報失敗，請直接私訊粉專即可。";
        });
      });
      wrap.appendChild(inBox);
      wrap.appendChild(inMsg);
    }

    if (d.status !== "cancelled") {
      var repBtnWrap = document.createElement("div");
      repBtnWrap.className = "btns";
      var repTrigger = document.createElement("button");
      repTrigger.type = "button";
      repTrigger.className = "btn ghost";
      repTrigger.textContent = "針對此單號申請保固／維修";
      repTrigger.addEventListener("click", function () {
        var panel = document.getElementById("repairPanel");
        var origInp = document.getElementById("repOrigNo");
        var kindSel = document.getElementById("repKind");
        if (origInp) origInp.value = d.orderNo || "";
        if (kindSel && d.delivered && d.delivered >= POLICY_START) {
          var boxActive = daysLeft(addMonths(d.delivered, 3)) >= 0;
          kindSel.value = boxActive ? "保固內異常" : "過保主電源維修";
        }
        if (panel) {
          panel.open = true;
          panel.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
      repBtnWrap.appendChild(repTrigger);
      wrap.appendChild(repBtnWrap);
    }

    out.appendChild(wrap);
  }

  function lookup(raw) {
    var out = document.getElementById("trackOut");
    var no = String(raw || "").trim().toUpperCase();
    if (!no) { out.textContent = "請輸入單號。"; return; }
    if (!fbDb) { out.textContent = "目前無法連線至查詢系統，請稍後再試。"; return; }
    out.textContent = "查詢中…";
    fbDb.collection("order_status").doc(no).get().then(function (doc) {
      if (typeof window.gtag === "function") window.gtag("event", "track_order", { found: doc.exists });
      if (!doc.exists) {
        out.textContent = "找不到單號「" + no + "」。請確認單號大小寫與連字號是否正確（若是較早的訂單，可能尚未同步至線上查詢）。";
        return;
      }
      renderOrder(doc.data());
    }).catch(function () {
      out.textContent = "查詢失敗，請稍後再試。";
    });
  }

  window._lookupOrderStatus = lookup;
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    lookup(document.getElementById("trackNo").value);
  });

  var qTrack = new URLSearchParams(location.search).get("track");
  if (qTrack) {
    document.getElementById("trackNo").value = qTrack;
    lookup(qTrack);
  }

  // 保固與維修線上申請表單（#repairForm）
  var repForm = document.getElementById("repairForm");
  if (repForm) {
    if (location.hash === "#repairPanel") {
      var rp = document.getElementById("repairPanel");
      if (rp) rp.open = true;
    }
    var REP_ALPHA = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    function genRepairNo() {
      var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
      var buf = new Uint8Array(4);
      if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(buf);
      else for (var i = 0; i < 4; i++) buf[i] = Math.floor(Math.random() * 256);
      var tail = "";
      for (var j = 0; j < 4; j++) tail += REP_ALPHA[buf[j] % REP_ALPHA.length];
      return "HG-" + String(d.getFullYear()).slice(-2) + p(d.getMonth() + 1) + p(d.getDate()) + "-" + tail;
    }
    repForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var nameEl = document.getElementById("repName");
      var emailEl = document.getElementById("repEmail");
      var msgEl = document.getElementById("repMsg");
      var btn = document.getElementById("repSubmitBtn");
      var doneBox = document.getElementById("repDoneBox");
      var name = nameEl.value.trim();
      var email = emailEl.value.trim().toLowerCase();
      if (!name) { msgEl.textContent = "請填寫稱呼"; nameEl.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msgEl.textContent = "請填寫正確的 Email"; emailEl.focus(); return; }
      var origNo = (document.getElementById("repOrigNo").value || "").trim().toUpperCase();
      var kind = document.getElementById("repKind").value;
      var ship = document.getElementById("repShip").value;
      var noteTxt = (document.getElementById("repNote").value || "").trim();
      var syms = [];
      repForm.querySelectorAll("#repSymptoms input:checked").forEach(function (cb) { syms.push(cb.value); });
      var notesArr = ["【售後報修】類型：" + kind];
      if (origNo) notesArr.push("原單號：" + origNo);
      if (syms.length) notesArr.push("異常現象：" + syms.join("、"));
      if (noteTxt) notesArr.push("補充說明：" + noteTxt);
      var fullNotes = notesArr.join("\n").slice(0, 980);

      var repairNo = genRepairNo();
      var nowYmd = ymd(new Date());
      var custDoc = {
        orderNo: repairNo,
        origOrderNo: origNo || "",
        source: "site",
        name: name,
        contact: email,
        product: "repair",
        psu: "none",
        status: "ordered",
        ordered: nowYmd,
        delivered: "",
        price: null,
        serial: "", hw: "", fw: "",
        notes: fullNotes,
        charger: "",
        ship: ship,
        recvName: "", recvPhone: "", recvStore: "",
        broken: false,
        heard: "",
        payCh: "",
        trackIn: "", trackOut: "",
        shipFee: null, shipFeeBy: "",
        log: [],
        created: nowYmd
      };
      var pubDoc = {
        orderNo: repairNo,
        product: "repair",
        status: "ordered",
        ordered: nowYmd,
        delivered: "",
        psu: "none",
        price: null,
        ship: ship,
        payCh: "",
        trackIn: "",
        trackOut: "",
        publicNote: "",
        updatedAt: nowYmd
      };

      btn.disabled = true;
      btn.textContent = "送出申請中…";
      msgEl.textContent = "";
      var tasks = [];
      if (fbDb) {
        tasks.push(fbDb.collection("customers").add(custDoc));
        tasks.push(fbDb.collection("order_status").doc(repairNo).set(pubDoc).catch(function () {}));
      }
      Promise.all(tasks).then(function () {
        if (typeof window.gtag === "function") {
          window.gtag("event", "repair_request", { kind: kind, has_orig_no: !!origNo });
        }
        if (NOTIFY_WEBHOOK_URL && window.fetch) {
          fetch(NOTIFY_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({
              action: "repairRequest",
              orderNo: repairNo,
              origOrderNo: origNo,
              name: name,
              email: email,
              kind: kind,
              shipLabel: SHIP[ship] || ship,
              symptoms: syms.join("、"),
              notes: noteTxt
            })
          }).catch(function () {});
        }
        repForm.reset();
        btn.disabled = false;
        btn.textContent = "送出保固／維修申請";
        if (doneBox) {
          doneBox.textContent = "✅ 已收到您的報修申請！維修單號：" + repairNo + (origNo ? "（關聯原單 " + origNo + "）" : "") + "。受理確認信已寄至 " + email + "。建議先拍張異常照片或短片，直接回覆該信或點右下角 Messenger 傳給我們，可先遠端初判、省一趟運費！";
          doneBox.hidden = false;
        }
      }).catch(function () {
        btn.disabled = false;
        btn.textContent = "送出保固／維修申請";
        msgEl.textContent = "送出失敗，請稍後再試或直接點右下角 Messenger 聯繫。";
      });
    });
  }
})();

// 即時現貨：讀一次 Firebase public/stock（只含狀態、不含數量），沒資料或失敗退回 stock.json；
// #stock 清單和各頁的 [data-stock] 標籤共用同一次讀取。後台改庫存，網站就跟著變，不要在 HTML 寫死「缺貨」。
var loadStock = (function () {
  var p = null;
  function fallback() {
    if (!window.fetch) return Promise.resolve(null);
    return fetch("stock.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  return function () {
    if (p) return p;
    p = fbDb ? fbDb.collection("public").doc("stock").get().then(function (doc) {
      var d = doc.exists ? doc.data() : null;
      return d && d.items && d.items.length ? d : fallback();
    }).catch(fallback) : fallback();
    return p;
  };
})();

// [data-stock="品名|品名"]：取其中最缺的狀態。有 data-show="out" 只在該狀態顯示；否則換成 data-in / data-low / data-out 的文字。
// 讀不到或後台沒有這個品名時保持原樣（預設 hidden 或「看即時現貨」連結）。
(function () {
  var els = document.querySelectorAll("[data-stock]");
  if (!els.length) return;
  var RANK = { "in": 0, low: 1, out: 2 }, TXT = { "in": "有現貨", low: "少量現貨", out: "目前缺貨" };
  loadStock().then(function (d) {
    if (!d || !d.items) return;
    var map = {};
    d.items.forEach(function (it) { map[it.name] = it.status; });
    Array.prototype.forEach.call(els, function (el) {
      var st = null;
      el.getAttribute("data-stock").split("|").forEach(function (n) {
        var s = map[n];
        if (!RANK.hasOwnProperty(s)) return;
        if (st === null || RANK[s] > RANK[st]) st = s;
      });
      if (st === null) return;
      var show = el.getAttribute("data-show");
      if (show) { el.hidden = show.split(" ").indexOf(st) < 0; return; }
      el.textContent = el.getAttribute("data-" + st) || TXT[st];
      el.hidden = false;
    });
  });
})();

// [data-psu-price]：從 Firebase public/config 帶入目前主電源實價（未設定或離線則維持原本預設文字）
(function () {
  var els = document.querySelectorAll("[data-psu-price]");
  if (!els.length) return;
  loadPublicConfig().then(function (d) {
    if (!d || typeof d.psuPrice !== "number" || d.psuPrice <= 0) return;
    var priceStr = "NT$" + Math.round(d.psuPrice).toLocaleString("en-US");
    Array.prototype.forEach.call(els, function (el) {
      var fmt = el.getAttribute("data-fmt") || "{price}";
      el.textContent = fmt.replace("{price}", priceStr);
    });
  });
})();

// 現貨清單（shop.html / price.html 的 #stock）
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
  loadStock().then(renderStock);
})();

// 全站右下角浮動 Messenger 私訊按鈕
(function () {
  if (!document.body || document.querySelector(".fab-msg")) return;
  var a = document.createElement("a");
  a.className = "fab-msg";
  a.href = "https://m.me/61582382523577";
  a.target = "_blank";
  a.rel = "noopener";
  a.setAttribute("aria-label", "透過 Messenger 私訊海龜電能粉專");
  a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.48 2 2 6.14 2 11.25c0 2.91 1.45 5.51 3.72 7.21V22l3.4-1.87c.91.25 1.88.39 2.88.39 5.52 0 10-4.14 10-9.27S17.52 2 12 2zm1.07 12.46-2.55-2.72-4.97 2.72 5.47-5.81 2.61 2.72 4.91-2.72-5.47 5.81z"/></svg><span>私訊粉專</span>';
  document.body.appendChild(a);
})();

// GA4 全站外部轉換點擊追蹤（Messenger 私訊 / 好賣+ 賣場）
(function () {
  document.addEventListener("click", function (ev) {
    if (typeof window.gtag !== "function") return;
    var link = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
    if (!link) return;
    var href = link.getAttribute("href") || "";
    var page = location.pathname.split("/").pop() || "index.html";
    if (href.indexOf("m.me/61582382523577") !== -1 || href.indexOf("facebook.com/profile.php?id=61582382523577") !== -1) {
      window.gtag("event", "click_messenger", { page: page, label: link.classList.contains("fab-msg") ? "floating_button" : "inline_link" });
    } else if (href.indexOf("famistore.famiport.com.tw") !== -1) {
      window.gtag("event", "click_famistore", { page: page, destination: href.slice(0, 120) });
    }
  });
})();
