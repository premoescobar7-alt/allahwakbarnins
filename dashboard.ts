const http = require("http");
const crypto = require("crypto");

const page = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Celestial</title>
<style>body{margin:0;padding:16px;background:#0b0c1d;color:#e8e8fb;font:15px system-ui;max-width:600px;margin:auto}nav{display:flex;overflow-x:auto;gap:6px;margin-bottom:12px}
button,input,select,textarea{font:inherit;color:inherit;background:#0b0c1d;border:1px solid #2c2f5c;border-radius:10px;padding:10px;box-sizing:border-box}
input:not([type=checkbox]),select,textarea{width:100%;margin:4px 0 10px}button{cursor:pointer;margin:3px}.p{background:#5b52e8}.g{background:#5fe3c0;color:#000}.r{background:#ff7b93;color:#000}
section{background:#12142f;border:1px solid #2c2f5c;border-radius:16px;padding:16px;margin-bottom:12px}label{display:block}.on{background:#1c1f45}</style>
<h1>Celestial</h1><p id=top>Loading...</p><nav></nav>
<div data-t=Home><section><h3 id=head></h3><p id=stats></p><button class=g onclick="act('start')">▶ Start</button><button class=r onclick="act('stop')">■ Stop</button><button onclick="act('reconnect')">Reconnect</button><button onclick="act('disconnect')">Disconnect</button></section></div>
<div data-t="Mga GC"><section><h3>Mga group chat</h3><p>Sa naka-tick lang magcha-chat ang bot.</p><div id=groups></div><button onclick="act('refresh')">Refresh list</button><button class=p onclick="act('threads',[...document.querySelectorAll('#groups :checked')].map(x=>x.value))">Save</button></section>
<section><h3>GC name cycle <span id=cyc></span></h3><textarea id=names rows=6></textarea>Interval (segundo, min 30)<input id=interval type=number><button class=p onclick="names()">Save names</button><button class=g onclick="act('cycle',true)">▶ Start</button><button class=r onclick="act('cycle',false)">■ Stop</button></section></div>
<div data-t=Settings><section>Bilis ng reply<select id=speed><option>fast<option>normal<option>slow</select>Max replies / oras (0 = walang limit)<input id=maxHour type=number>Max replies / araw<input id=maxDay type=number>
<label><input type=checkbox id=troll> Troll replies (random asar)</label><label><input type=checkbox id=seen> Mark as seen</label><label><input type=checkbox id=quiet> Quiet hours (Asia/Manila)</label>Start<input id=quietStart type=time>End<input id=quietEnd type=time><button class=p onclick="settings()">Save settings</button></section>
<section><h3>Mga admin</h3><textarea id=admins placeholder="Facebook ID, isa kada linya"></textarea><button class=p onclick="act('admins',admins.value)">Save admins</button></section></div>
<div data-t=Session><section><h3>Facebook session</h3><textarea id=cookie rows=7 placeholder="Paste cookie / appstate (JSON array o c_user=...; xs=...)"></textarea><button class=p onclick="act('session',$('cookie').value).then(ok=>{if(ok)$('cookie').value=''})">Save & connect</button></section></div>
<div data-t=Activity><section id=logs style="white-space:pre-wrap"></section></div>
<div data-t=Commands><section style="white-space:pre-line">!help, !roast @user
!stopme / !joinme (kahit sino)
Admin: !nick @user name, !nicklock, !nickunlock, !nickall name, !mock @user, !troll, !gcname start|stop, !on, !off</section></div>
<script>
const $=id=>document.getElementById(id),tabs=[...document.querySelectorAll('[data-t]')],nav=document.querySelector('nav');
function show(t){tabs.forEach(d=>d.hidden=d.dataset.t!==t);[...nav.children].forEach(b=>b.className=b.textContent===t?'on':'')}
tabs.forEach(d=>{const b=document.createElement('button');b.textContent=d.dataset.t;b.onclick=()=>show(d.dataset.t);nav.append(b)});show('Home');
let filled=false;const keys=['speed','maxHour','maxDay','troll','seen','quiet','quietStart','quietEnd'];
async function load(){const s=await(await fetch('/api')).json();
$('top').textContent=(s.online?'🟢 Online':'🔴 Offline')+(s.hasSession?' · may session':' · walang session');
$('head').textContent=s.online?'Nakakonekta':'Hindi nakakonekta';
$('stats').textContent='Bot: '+(s.paused?'PAUSED':'RUNNING')+' · Uptime: '+Math.floor(s.uptime/60000)+' min · Replies ngayong araw: '+s.sent;
$('cyc').textContent=s.cycling?'ON ('+s.changes+')':'OFF';$('logs').textContent=s.logs.join('\\n');
if(!filled){filled=true;for(const k of keys){const e=$(k);e.type==='checkbox'?e.checked=s.settings[k]:e.value=s.settings[k]}$('admins').value=s.admins.join('\\n');$('names').value=s.names.join('\\n');$('interval').value=s.interval}
const sig=JSON.stringify(s.groups);if(sig!==$('groups').dataset.sig){$('groups').dataset.sig=sig;$('groups').replaceChildren(...s.groups.map(g=>{const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=g.id;c.checked=s.threads.includes(g.id);l.append(c,' '+g.name);return l}))}}
async function act(action,value){const r=await fetch('/api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,value})});if(!r.ok)alert(await r.text());await load();return r.ok}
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
    settings: (v) => Object.assign(db.settings, v),
  };
  http.createServer(async (req: any, res: any) => {
    const reply = (code: number, body: string, type = "text/plain") => { res.writeHead(code, { "content-type": type + "; charset=utf-8" }); res.end(body); };
    if (req.url === "/health") return reply(200, "ok");
    if (!password) return reply(503, "Set DASHBOARD_PASSWORD in Render > Environment.");
    const given = Buffer.from((req.headers.authorization || "").split(" ")[1] || "", "base64").toString();
    if (!crypto.timingSafeEqual(hash(given.slice(given.indexOf(":") + 1)), hash(password))) {
      res.writeHead(401, { "www-authenticate": 'Basic realm="Celestial"' });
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
