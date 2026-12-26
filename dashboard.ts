import fs from "fs";
import http from "http";

const FILE = "settings.json";
export const settings = { paused: false, resend: true, maxPerHour: 30, chats: [] as string[] };
try { Object.assign(settings, JSON.parse(fs.readFileSync(FILE, "utf8"))); } catch { }

export const state = { status: "Offline", log: [] as string[], api: null as any };
export function log(text: string) {
    const time = new Date().toLocaleTimeString("en-US", { timeZone: "Asia/Manila" });
    state.log = [`${time}  ${text}`, ...state.log].slice(0, 30);
    console.log(text);
}

// The bot only acts in chats ticked on the dashboard
export const allowed = (id: any) => !settings.paused && settings.chats.includes(String(id));

let sent: number[] = [];
export function underLimit() {
    sent = sent.filter(t => Date.now() - t < 3600000);
    if (sent.length >= settings.maxPerHour) return false;
    sent.push(Date.now());
    return true;
}

const groups = () => new Promise<any[]>(done => {
    if (!state.api?.getThreadList) return done([]);
    state.api.getThreadList(50, null, ["INBOX"], (err: any, list: any[]) =>
        done(err ? [] : list.filter(t => t.isGroup).map(t => ({ id: String(t.threadID), name: t.name || t.threadID }))));
});

const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ZenoBot</title><style>
body{font:16px system-ui;background:#101418;color:#eef;max-width:520px;margin:auto;padding:16px}
section{background:#1b222b;border-radius:12px;padding:14px;margin:12px 0}
label{display:block;margin:10px 0}button{width:100%;padding:12px;border:0;border-radius:8px;background:#3ecf8e;font-weight:700}
input[type=number]{width:80px}pre{white-space:pre-wrap;font-size:13px}</style>
<h1>ZenoBot</h1><section>Messenger: <b id="status">...</b></section>
<section><label><input type="checkbox" id="paused"> Pause bot</label>
<label><input type="checkbox" id="resend"> Resend unsent messages</label>
<label>Max messages per hour <input type="number" id="maxPerHour" min="1" max="60"></label></section>
<section><b>Group chats the bot can reply in</b><div id="chats"></div></section>
<button id="save">Save</button><section><b>Activity</b><pre id="log"></pre></section>
<script>
const $ = id => document.getElementById(id);
async function load(first) {
  const d = await (await fetch("/api" + (first ? "?groups=1" : ""))).json();
  $("status").textContent = d.status;
  $("log").textContent = d.log.join("\\n") || "Nothing yet";
  if (!first) return;
  $("paused").checked = d.settings.paused;
  $("resend").checked = d.settings.resend;
  $("maxPerHour").value = d.settings.maxPerHour;
  const names = new Map(d.settings.chats.map(id => [id, id]));
  d.groups.forEach(g => names.set(g.id, g.name));
  for (const [id, name] of names) {
    const l = document.createElement("label"), c = document.createElement("input");
    c.type = "checkbox"; c.value = id; c.checked = d.settings.chats.includes(id);
    l.append(c, " " + name); $("chats").append(l);
  }
  if (!names.size) $("chats").textContent = "No groups yet. Connect first, then reload.";
}
$("save").onclick = async () => {
  const r = await fetch("/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    paused: $("paused").checked, resend: $("resend").checked, maxPerHour: Number($("maxPerHour").value),
    chats: [...document.querySelectorAll("#chats input:checked")].map(c => c.value) }) });
  $("save").textContent = r.ok ? "Saved" : "Save failed";
};
load(true); setInterval(() => load(false), 5000);
</script>`;

export function startDashboard() {
    const password = process.env.DASHBOARD_PASSWORD;
    if (!password) throw new Error("Set the DASHBOARD_PASSWORD environment variable");
    const auth = "Basic " + Buffer.from("admin:" + password).toString("base64");

    http.createServer((req, res) => {
        if (req.headers.authorization !== auth) {
            res.writeHead(401, { "WWW-Authenticate": 'Basic realm="ZenoBot"' });
            return res.end();
        }
        const json = async () => {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ status: state.status, log: state.log, settings, groups: req.url?.includes("groups") ? await groups() : [] }));
        };
        if (req.url?.startsWith("/api") && req.method === "GET") return void json();
        if (req.url === "/api" && req.method === "POST" && req.headers["content-type"] === "application/json") {
            let body = "";
            req.on("data", c => { body += c; if (body.length > 20000) req.destroy(); });
            req.on("end", () => {
                try {
                    const d = JSON.parse(body);
                    settings.paused = !!d.paused;
                    settings.resend = !!d.resend;
                    settings.maxPerHour = Math.min(60, Math.max(1, Number(d.maxPerHour) || 30));
                    settings.chats = Array.isArray(d.chats) ? d.chats.map(String) : [];
                    fs.writeFileSync(FILE, JSON.stringify(settings));
                    log("Settings saved");
                    res.end();
                } catch { res.writeHead(400).end(); }
            });
            return;
        }
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(page);
    }).listen(Number(process.env.PORT) || 3000);
}
