"""故障碼排除頁：codes.json → index.html。在網站 repo 根目錄執行 python e/build.py。
網址 /e/、#故障碼、每個碼的意思都不能改：QR Code 已經寫在出貨機器的韌體裡，有的機器不會再更新。
內容只改 codes.json；頁首頁尾取自 help.html，所以那邊改了導覽列，這裡重跑一次就好。"""
import json, re, html
d = json.load(open('e/codes.json', encoding='utf-8'))
src = open('help.html', encoding='utf-8').read()
up = lambda s: re.sub(r'((?:href|src|srcset)=")(?![a-z]+:|/|#)', r'\1../', s)
css = re.search(r'style\.css\?v=\w+', src)[0]
ga = src[src.index('<!-- Google Analytics'):src.index('<meta charset')]
header = up(src[src.index('<header class="top">'):src.index('</header>') + 9]).replace('aria-current="page"', 'aria-current="true"')
footer = up(src[src.index('<footer>'):src.index('</footer>') + 9])
e = html.escape
T = '故障排除與故障碼查詢｜海龜電能'
D = '海龜電能充電控制盒的故障碼說明：車輛沒有回應、充電槍鬆脫、電源沒有輸出等狀況，每個故障碼該先檢查什麼、什麼時候該送修。'

def body(c):
    lab = f"E{c['code']}" if 'code' in c else c['title']
    st = ''.join(f'<li><label><input type="checkbox"> <span>{e(s)}</span></label></li>' for s in c['steps'])
    w = f"<p>{e(c['what'])}</p>" if 'what' in c else ''
    return (f'<div class="fb" data-lab="{e(lab)}">{w}<p class="h">{"可以這樣做" if c.get("ok") else "照順序檢查，做完打勾"}</p><ol class="ck">{st}</ol>'
            f'<p class="h">還是不行</p><p>{e(c["next"])}</p></div>')

codes = ''.join(
    f'<details class="faq-item" id="{c["code"]}" data-q="{e(" ".join([c["code"],c["screen"],c["screen_en"],*c.get("also",[])]).lower())}"><summary><span><b class="cd">E{c["code"]}</b> {e(c["screen"])}'
    f'<small>{e(c["screen_en"])}</small></span></summary>{body(c)}</details>\n' for c in d['codes'])
sym = ''.join(f'<details class="faq-item" data-q="{e(c["title"].lower())}"><summary><span>{e(c["title"])}</span></summary>{body(c)}</details>\n' for c in d['symptoms'])

open('e/index.html', 'w', encoding='utf-8', newline='\n').write(f'''<!doctype html>
<html lang="zh-Hant-TW">
<head>
<!-- 由 e/build.py 產生，內容改 e/codes.json -->
{ga}<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{T}</title>
<meta name="description" content="{D}">
<link rel="canonical" href="https://a950523a.github.io/e/">
<meta property="og:type" content="website">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="海龜電能">
<meta property="og:title" content="{T}">
<meta property="og:description" content="{D}">
<meta property="og:url" content="https://a950523a.github.io/e/">
<meta property="og:image" content="https://a950523a.github.io/img/og-cover.jpg">
<meta name="theme-color" content="#0f766e">
<link rel="icon" type="image/png" sizes="48x48" href="../img/favicon-48.png">
<link rel="apple-touch-icon" href="../img/apple-touch-icon.png">
<link rel="stylesheet" href="../{css}">
<style>
.cd{{font-variant-numeric:tabular-nums;color:var(--accent);margin-right:6px}}
summary small{{display:block;font-weight:400;font-size:13px;color:var(--muted)}}
details.faq-item .fb p{{color:var(--text);font-size:16px}}
details.faq-item .fb .h{{font-weight:700;margin:14px 0 4px}}
.ck{{margin:0;padding-left:1.4em}}.ck li{{margin:8px 0}}.ck label{{cursor:pointer}}
.ck input{{width:18px;height:18px;vertical-align:-3px;margin-right:4px;accent-color:var(--accent)}}
.ck input:checked+span{{color:var(--muted);text-decoration:line-through}}
.find input{{font:inherit;font-size:18px;width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid var(--line-strong);border-radius:8px;background:var(--surface);color:var(--text)}}
details.hit{{border:2px solid var(--accent)}}
#codes,#codes details{{scroll-margin-top:84px}}
#sum{{white-space:pre-wrap;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:12px 14px;margin:10px 0}}
</style>
</head>
<body>

{header}

<main class="wrap">

<section>
  <h2>故障排除</h2>
  <p>高階款和基礎款共用同一套故障碼。</p>
  <div class="note" id="stop"><b>有焦味、冒煙、插頭或槍頭燙手：</b>直接關掉電源，不要再試。不要打開外殼，裡面有高壓直流電。</div>
  <div class="find"><label for="q">輸入螢幕上的故障碼或文字</label><input id="q" type="search" autocomplete="off" placeholder="例如 E013 或 充電槍鬆脫"></div>
  <p class="fine" id="msg" aria-live="polite">掃螢幕上的 QR Code 會直接打開對應的說明。螢幕沒有 E 開頭的故障碼（較早的韌體）時，用顯示的文字找。</p>
</section>

<section id="codes">
{codes}</section>

<section id="symptoms">
  <h2>沒有故障碼的狀況</h2>
{sym}</section>

<section id="manuals">
  <h2>操作與接線</h2>
  <p>平常的操作、設定和燈號在說明書：<a href="../manual/">高階款說明書</a>、<a href="../manual/basic/">基礎款說明書</a>。</p>
</section>

<section id="ask">
  <h2>試過了還是不行</h2>
  <p>把下面這段複製給我，再附上螢幕照片或充電紀錄截圖，可以少問幾個問題。</p>
  <div id="sum">（先在上面選一個故障碼或狀況）</div>
  <div class="btns">
    <button class="btn primary" id="cp" type="button">複製說明</button>
    <a class="btn ghost" href="../price.html#repairPanel">保固查詢與維修申請</a>
    <a class="btn ghost" href="https://www.facebook.com/profile.php?id=61582382523577" target="_blank" rel="noopener">粉專私訊</a>
  </div>
</section>

</main>

{footer}

<script>
(function(){{
  var all=[].slice.call(document.querySelectorAll('#codes details,#symptoms details')),box=document.getElementById('codes'),
      q=document.getElementById('q'),msg=document.getElementById('msg'),sum=document.getElementById('sum'),base=msg.textContent,cur=null;
  function text(){{
    if(!cur)return;
    var b=cur.querySelector('.fb'),name=cur.querySelector('summary small')?b.dataset.lab+' '+cur.querySelector('summary span').childNodes[1].textContent.trim():b.dataset.lab,
        done=[].map.call(b.querySelectorAll('input:checked'),function(i){{return '・'+i.nextElementSibling.textContent;}});
    sum.textContent='狀況：'+name+'\\n已經試過：'+(done.length?'\\n'+done.join('\\n'):'（還沒勾選）')+'\\n型號與韌體版本：\\n車款：';
  }}
  document.addEventListener('toggle',function(ev){{if(ev.target.tagName==='DETAILS'&&ev.target.open&&ev.target.querySelector('.fb')){{cur=ev.target;text();}}}},true);
  document.addEventListener('change',function(ev){{var d=ev.target.closest&&ev.target.closest('details');if(d){{cur=d;text();}}}});
  function hash(){{
    var h=location.hash.slice(1);
    if(!/^E?\\d{{1,3}}$/i.test(h))return;
    h=('00'+h.replace(/^e/i,'')).slice(-3);
    q.value='';filter();
    all.forEach(function(d){{d.classList.remove('hit');}});
    var d=document.getElementById(h);
    if(!d){{msg.textContent='找不到故障碼 E'+h+'。請把螢幕拍下來傳給我。';return;}}
    msg.textContent='你的故障碼：E'+h;
    box.insertBefore(d,box.firstChild);box.insertBefore(document.getElementById('stop'),d);d.classList.add('hit');d.open=true;
    var go=function(){{box.scrollIntoView();}};go();setTimeout(go,60);
  }}
  function filter(){{
    var s=q.value.trim().toLowerCase().replace(/^e(?=\\d)/,''),n=0;
    if(/^\\d{{1,2}}$/.test(s)&&+s>9)s='0'+s;
    all.forEach(function(d){{var ok=!s||d.dataset.q.indexOf(s)>=0;d.hidden=!ok;if(ok)n++;}});
    msg.textContent=!s?base:n?'找到 '+n+' 項':'找不到，請把螢幕拍下來傳給我。';
  }}
  q.addEventListener('input',filter);
  window.addEventListener('hashchange',hash);hash();
  document.getElementById('cp').addEventListener('click',function(){{
    var b=this,ok=function(){{b.textContent='已複製';setTimeout(function(){{b.textContent='複製說明';}},1500);}};
    if(navigator.clipboard)navigator.clipboard.writeText(sum.textContent).then(ok,function(){{}});
  }});
}})();
</script>
</body>
</html>
''')
print(len(d['codes']), 'codes', len(d['symptoms']), 'symptoms')
