const http = require("http");
const crypto = require("crypto");

const page = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>OSNS</title>
<link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700&family=Manrope:wght@400;600;700&display=swap"><style>
:root{color-scheme:dark;--accent:#7cc4ff;--line:rgba(124,196,255,.24)}
*{box-sizing:border-box}
body{max-width:600px;margin:auto;padding:24px 16px;min-height:100vh;background:radial-gradient(circle at 50% -10%,#2b2350,#0c0e1a 60%) fixed;color:#f2ede3;font:15px/1.6 Manrope,system-ui,sans-serif}
h1{margin:0;text-align:center;font:700 40px Cinzel,Georgia,serif;letter-spacing:.3em;text-transform:uppercase;background:linear-gradient(100deg,#5b8def,#e8f3ff,#4fb8e8);-webkit-background-clip:text;background-clip:text;color:transparent}
#top{text-align:center;color:#a79f8f;font-size:13px;letter-spacing:.06em}
h3{margin:0 0 12px;font:600 24px Cinzel,Georgia,serif;color:var(--accent)}
nav{display:flex;overflow-x:auto;margin:20px 0;border-bottom:1px solid var(--line)}
section{background:linear-gradient(160deg,rgba(255,255,255,.055),rgba(255,255,255,.015));border:1px solid var(--line);border-radius:20px;padding:22px;margin-bottom:16px;box-shadow:0 18px 40px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.06)}
button,input,select,textarea{font:inherit;color:inherit;background:#111114;border:1px solid var(--line);border-radius:12px;padding:12px 16px}
input:not([type=checkbox]),select,textarea{width:100%;margin:6px 0 14px}
input:focus,select:focus,textarea:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px rgba(124,196,255,.15)}
input[type=checkbox]{accent-color:var(--accent);width:18px;height:18px;vertical-align:-3px;margin-right:8px}
label{display:block;padding:8px 0}
button{cursor:pointer;margin:4px;font-weight:600;letter-spacing:.04em;transition:.2s}
button:active{transform:scale(.97)}
nav button{background:none;border:0;border-bottom:2px solid transparent;border-radius:0;margin:0;color:#8f887a;white-space:nowrap}
nav button.on{color:var(--accent);border-color:var(--accent)}
.p,.g{background:linear-gradient(135deg,#9fd6ff,#4f8ff0);color:#07101f;border:0}
.r{background:transparent;color:#e59a9a;border-color:rgba(229,154,154,.4)}
button{border-radius:999px;min-height:46px}
button:hover{filter:brightness(1.2)}button:disabled{opacity:.45;cursor:wait}
button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.p,.g{box-shadow:0 6px 18px rgba(124,196,255,.25)}
nav button{border-radius:0}
#toast{position:fixed;left:16px;right:16px;bottom:calc(20px + env(safe-area-inset-bottom));max-width:420px;margin:auto;padding:14px 18px;border-radius:14px;background:#171a2e;border:1px solid #6fd3a5;font-weight:600;text-align:center;box-shadow:0 12px 32px #000a;z-index:9}
#toast.bad{border-color:#ff8f8f}#toast[hidden]{display:none}
</style>
<h1>OSNS</h1><p id=top>Loading...</p><nav></nav>
<div data-t=Home><section><h3 id=head></h3><p id=stats></p><button class=g onclick="act('start')">▶ Start</button><button class=r onclick="act('stop')">■ Stop</button><button onclick="act('reconnect')">Reconnect</button><button onclick="act('disconnect')">Disconnect</button></section></div>
<div data-t="Mga GC"><section><h3>Mga group chat</h3><p>Sa naka-tick lang magcha-chat ang bot.</p><div id=groups></div><button onclick="act('refresh')">Refresh list</button><button class=p onclick="act('threads',[...document.querySelectorAll('#groups :checked')].map(x=>x.value))">Save</button></section>
<section><h3>GC name cycle <span id=cyc></span></h3><textarea id=names rows=6></textarea>Interval (segundo, min 30)<input id=interval type=number><button class=p onclick="names()">Save names</button><button class=g onclick="act('cycle',true)">▶ Start</button><button class=r onclick="act('cycle',false)">■ Stop</button></section></div>
<div data-t=Settings><section>Bilis ng reply<select id=speed><option>fast<option>normal<option>slow</select>Max replies / oras (0 = walang limit)<input id=maxHour type=number>Max replies / araw<input id=maxDay type=number>
<label><input type=checkbox id=troll> Auto reply (asar sa bawat message)</label><label><input type=checkbox id=typing> Typing indicator</label><label><input type=checkbox id=selfReact> Self react</label>Self react chance (0-1)<input id=reactChance type=number step=0.05 min=0 max=1><label><input type=checkbox id=seen> Mark as seen</label><label><input type=checkbox id=quiet> Quiet hours (Asia/Manila)</label>Start<input id=quietStart type=time>End<input id=quietEnd type=time><button class=p onclick="settings()">Save settings</button></section>
<section><h3>Mga admin</h3><textarea id=admins placeholder="Facebook ID, isa kada linya"></textarea><button class=p onclick="act('admins',admins.value)">Save admins</button></section></div>
<div data-t=Away><section><h3>Private !roast</h3><p>Only listed IDs get a roast, and only when they type !roast. Once a minute at most.</p><label><input type=checkbox id=awayOn> On</label><textarea id=awayMsg hidden></textarea>Profile IDs (one per line)<textarea id=awayIds rows=5></textarea><button class=p onclick="act('away',{on:$('awayOn').checked,message:$('awayMsg').value,ids:$('awayIds').value})">Save</button></section></div>
<div data-t=Session><section><h3>Facebook session</h3><textarea id=cookie rows=7 placeholder="Paste cookie / appstate (JSON array o c_user=...; xs=...)"></textarea><button class=p onclick="act('session',$('cookie').value).then(ok=>{if(ok)$('cookie').value=''})">Save & connect</button></section></div>
<div data-t=Activity><section id=logs style="white-space:pre-wrap"></section></div>
<div data-t=Commands><section style="white-space:pre-line">!stopme / !oninbataksa / !joinme (kahit sino)\nAdmin: !help, !roast @user, !nick @user name, !nicklock, !nickunlock, !nickall name, !mock @user, !troll, !gcname start|stop, !on, !off</section></div>
<div id=toast role=status hidden></div>
<script>
const $=id=>document.getElementById(id),tabs=[...document.querySelectorAll('[data-t]')],nav=document.querySelector('nav');
function show(t){tabs.forEach(d=>d.hidden=d.dataset.t!==t);[...nav.children].forEach(b=>b.className=b.textContent===t?'on':'')}
tabs.forEach(d=>{const b=document.createElement('button');b.textContent=d.dataset.t;b.onclick=()=>show(d.dataset.t);nav.append(b)});show('Home');
let filled=false;const keys=['speed','maxHour','maxDay','troll','seen','typing','selfReact','reactChance','quiet','quietStart','quietEnd'];
async function load(){const s=await(await fetch('/api')).json();state=s;
$('top').textContent=(s.online?'🟢 Online':'🔴 Offline')+(s.hasSession?' · may session':' · walang session');
$('head').textContent=s.online?'Nakakonekta':'Hindi nakakonekta';
$('stats').textContent='Bot: '+(s.paused?'PAUSED':'RUNNING')+' · Uptime: '+Math.floor(s.uptime/60000)+' min · Replies ngayong araw: '+s.sent;
$('cyc').textContent=s.cycling?'ON ('+s.changes+')':'OFF';$('logs').textContent=s.logs.join('\\n');
if(!filled){filled=true;for(const k of keys){const e=$(k);e.type==='checkbox'?e.checked=s.settings[k]:e.value=s.settings[k]}$('admins').value=s.admins.join('\\n');$('names').value=s.names.join('\\n');$('interval').value=s.interval;$('awayOn').checked=s.away.on;$('awayMsg').value=s.away.message;$('awayIds').value=s.away.ids.join('\\n')}
const sig=JSON.stringify(s.groups);if(sig!==$('groups').dataset.sig){$('groups').dataset.sig=sig;$('groups').replaceChildren(...s.groups.map(g=>{const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=g.id;c.checked=s.threads.includes(g.id);l.append(c,' '+g.name);return l}))}}
let state={},timer;
function toast(m,bad){const t=$('toast');t.textContent=(bad?'⚠️ ':'✅ ')+m;t.className=bad?'bad':'';t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,3500)}
function wrong(a,v){
if(a==='start'&&!state.paused)return 'Tumatakbo na ang bot.';
if(a==='stop'&&state.paused)return 'Naka-pause na ang bot.';
if(a==='disconnect'&&!state.online)return 'Offline na ang bot.';
if(a==='reconnect'&&!state.hasSession)return 'Walang session. Mag-paste muna sa Session tab.';
if((a==='refresh'||(a==='cycle'&&v))&&!state.online)return 'Offline ang bot. I-connect muna.';
if(a==='cycle'&&v&&!(state.threads||[]).length)return 'Pumili at i-save muna ang group sa Mga GC.';
if(a==='session'&&!v.trim())return 'Walang laman. I-paste muna ang session.';
if(a==='away'&&v.on&&!/\\d/.test(v.ids))return 'Maglagay muna ng Profile ID.';}
const DONE={start:'Bot started',stop:'Bot stopped',reconnect:'Reconnecting. Tingnan ang status sa taas.',disconnect:'Disconnected',refresh:'List refreshed',threads:'Groups saved',names:'Names saved',cycle:'Name cycle updated',settings:'Settings saved',admins:'Admins saved',away:'Private chat settings saved',session:'Session saved. Kumokonekta...'};
async function act(action,value){const bad=wrong(action,value);if(bad){toast(bad,true);return false}
const buttons=[...document.querySelectorAll('section button')];buttons.forEach(b=>b.disabled=true);
try{const r=await fetch('/api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,value})});if(!r.ok){toast(await r.text(),true);return false}toast(DONE[action]||'Done');await load();return true}
catch(e){toast('Hindi maabot ang server. Subukan ulit.',true);return false}
finally{buttons.forEach(b=>b.disabled=false)}}
function settings(){const v={};for(const k of keys){const e=$(k);v[k]=e.type==='checkbox'?e.checked:e.type==='number'?Number(e.value):e.value}act('settings',v)}
function names(){act('names',{names:$('names').value,interval:Number($('interval').value)})}
load();setInterval(load,5000);
</script>`;

module.exports = (bot: any) => {
  const { db, st, save } = bot;
  const password = process.env.DASHBOARD_PASSWORD;
  const hash = (s: string) => crypto.createHash("sha256").update(s).digest();
  const lines = (v: string) => v.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
  const actions: Record<string, (v: any) => any> = {
    start: () => { st.paused = false; },
    stop: () => { st.paused = true; bot.cycle(false); },
    reconnect: bot.connect,
    disconnect: bot.disconnect,
    refresh: bot.refreshGroups,
    session: (v) => { db.appState = bot.parseSession(v); bot.connect(); },
    threads: (v) => { db.threads = v; },
    admins: (v) => { db.admins = lines(v); },
    names: (v) => { db.names = v.names.split("\n").map((x: string) => x.trim()).filter(Boolean); db.interval = Math.max(30, v.interval); },
    cycle: (v) => bot.cycle(v),
    away: (v) => { db.away = { on: !!v.on, message: String(v.message).trim().slice(0, 500), ids: lines(String(v.ids)).filter((x) => /^\d+$/.test(x)) }; },
    settings: (v) => Object.assign(db.settings, v),
  };
  http.createServer(async (req: any, res: any) => {
    const reply = (code: number, body: string, type = "text/plain") => { res.writeHead(code, { "content-type": type + "; charset=utf-8" }); res.end(body); };
    if (req.url === "/health") return reply(200, "ok");
    if (!password) return reply(503, "Set DASHBOARD_PASSWORD in Render > Environment.");
    const given = Buffer.from((req.headers.authorization || "").split(" ")[1] || "", "base64").toString();
    if (!crypto.timingSafeEqual(hash(given.slice(given.indexOf(":") + 1)), hash(password))) {
      res.writeHead(401, { "www-authenticate": 'Basic realm="OSNS"' });
      return res.end();
    }
    if (req.url !== "/api") return reply(200, page, "text/html");
    if (req.method === "GET") {
      const { appState, ...safe } = db;
      return reply(200, JSON.stringify({ ...safe, ...st, sent: st.sent.length, uptime: Date.now() - st.started, hasSession: !!appState || st.online }), "application/json");
    }
    if (req.headers["content-type"] !== "application/json") return reply(415, "JSON only");
    try {
      let body = "";
      for await (const chunk of req) if ((body += chunk).length > 100000) return reply(413, "Too big");
      const { action, value } = JSON.parse(body);
      await actions[action](value);
      save();
      reply(200, "ok");
    } catch (e: any) {
      reply(400, e.message);
    }
  }).listen(process.env.PORT || 10000, "0.0.0.0");
};
