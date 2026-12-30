const fs = require("fs");
const { login } = require("ws3-fca");
const roasts: string[] = require("./roasts.json");
const startDashboard = require("./dashboard.ts");

const PREFIX = "!";
const DATA = "data.json";
const db: any = {
  settings: { speed: "fast", maxHour: 60, maxDay: 10000, troll: true, seen: true, typing: true, selfReact: true, reactChance: 1, quiet: false, quietStart: "00:30", quietEnd: "07:30" },
  admins: [], threads: [], optout: [], appState: null,
  away: { on: false, message: "Hi! I can't reply right now, I'll get back to you soon.", ids: [] }, awaySent: {},
};
try { Object.assign(db, JSON.parse(fs.readFileSync(DATA, "utf8"))); } catch {}
// write to a temp file first so a crash can't leave data.json half written
const save = () => { try { fs.writeFileSync(DATA + ".tmp", JSON.stringify(db)); fs.renameSync(DATA + ".tmp", DATA); } catch (e: any) { console.log("Save failed: " + e.message); } };

const st: any = { online: false, paused: false, started: Date.now(), since: 0, lastEvent: 0, sent: [], logs: [], groups: [] };
const log = (m: string) => { console.log(m); st.logs.unshift(`${new Date().toLocaleTimeString("en-PH", { timeZone: "Asia/Manila" })} ${m}`); st.logs.length = Math.min(st.logs.length, 60); };
const fail = (e: any) => log("Error: " + (e?.error || e?.message || e));
let api: any, listener: any, attempt = 0;

function parseSession(text: string) {
  text = text.trim();
  const list = text.startsWith("[") ? JSON.parse(text)
    : text.split(";").filter((p) => p.includes("=")).map((p) => {
        const [key, ...v] = p.trim().split("=");
        return { key, value: v.join("="), domain: "facebook.com", path: "/" };
      });
  const has = (k: string) => list.some((c: any) => (c.key || c.name) === k);
  if (!has("c_user") || !has("xs")) throw new Error("Kulang ang cookie: kailangan ang c_user at xs");
  return list.map((c: any) => ({ ...c, key: c.key || c.name }));
}
function loadSession() {
  if (db.appState) return db.appState;
  const file = ["/etc/secrets/appstate.json", "/etc/secrets/fbstate.json", "appstate.json"].find((p) => fs.existsSync(p));
  return file ? parseSession(fs.readFileSync(file, "utf8")) : null;
}

function allowedNow() {
  const s = db.settings, now = Date.now();
  if (s.quiet) {
    const t = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Manila" }).slice(0, 5);
    const [a, b] = [s.quietStart, s.quietEnd];
    if (a < b ? t >= a && t < b : t >= a || t < b) return false;
  }
  st.sent = st.sent.filter((x: number) => now - x < 86400000);
  if (s.maxDay && st.sent.length >= s.maxDay) return false;
  return !(s.maxHour && st.sent.filter((x: number) => now - x < 3600000).length >= s.maxHour);
}
// one speed only: slow, 10.5 seconds
const interval = () => 10500;
function send(msg: any, threadID: string) {
  if (!allowedNow()) return;
  st.sent.push(Date.now());
  const delay = interval();
  const typing = (on: boolean) => { if (db.settings.typing !== false) Promise.resolve(api?.sendTypingIndicator(on, threadID)).catch(() => {}); };
  typing(true);
  setTimeout(async () => {
    try {
      if (!api || st.paused) return;
      const info: any = await api.sendMessage(msg, threadID);
      const s = db.settings;
      if (!info?.messageID) log("Sent, pero walang messageID kaya walang self react");
      if (s.selfReact !== false && info?.messageID) {
        try { await api.setMessageReactionMqtt("😆", info.messageID, threadID); log("Self react sent"); }
        catch (e: any) { log("Self react FAILED: " + (e?.error || e?.message || JSON.stringify(e))); }
      }
    } catch (e) { fail(e); } finally { typing(false); }
  }, delay);
}
// Anti-spam: 3 stickers/likes from one member within 15s gets one reply,
// then silence until that member stops for 60s
const spam: Record<string, { times: number[]; warned: boolean }> = {};
function isSpam(key: string) {
  const now = Date.now();
  const user = spam[key] || (spam[key] = { times: [], warned: false });
  if (now - (user.times[user.times.length - 1] || 0) > 60000) user.warned = false;
  user.times = [...user.times.filter((t) => now - t < 15000), now];
  if (user.warned || user.times.length < 3) return false;
  user.warned = true;
  return true;
}

// Auto reply: one message per chat every 10.5s; messages in between are ignored
const lastAuto: Record<string, number> = {};

// first letter capital, the rest small, emojis at the end
const style = (text: string) => text.trim().toLowerCase().replace(/\p{L}/u, (c) => c.toUpperCase()) + " 🤣🤣🖕🏿";

async function onEvent(event: any) {
  if ((event.type !== "message" && event.type !== "message_reply") || !event.isGroup) return;
  const threadID = String(event.threadID), senderID = String(event.senderID || event.author);
  const stickerOrLike = event.attachments?.[0]?.type === "sticker" || /^(\u{1F44D}[\u{1F3FB}-\u{1F3FF}]?\s*)+$/u.test(event.body || "");
  if (stickerOrLike) {
    // stickers/likes never get troll or mock replies, only the one warning
    if (!st.paused && db.threads.includes(threadID) && isSpam(`${threadID}_${senderID}`)) send("AsO wAg Ka MuNa MaG sPaMm JaN bAlIw Ka AtA mOdTa \u{1F606}", threadID);
    return;
  }
  if (!event.body) return;
  st.lastEvent = Date.now();
  const body: string = event.body || "";
  const isAdmin = senderID === String(api.getCurrentUserID()) || db.admins.includes(senderID);
  const [cmd] = body.startsWith(PREFIX) ? body.slice(1).trim().split(/ +/) : [""];
  // anything that is not a real command (e.g. !aso) counts as a normal message
  const COMMANDS = ["on", "off", "stopme", "oninbataksa", "joinme"];
  let command = COMMANDS.includes(cmd.toLowerCase()) ? cmd.toLowerCase() : "";
  // !on and !off are admin only; from anyone else they are normal messages
  if (!isAdmin && (command === "on" || command === "off")) command = "";

  if (isAdmin && (command === "on" || command === "off")) {
    db.threads = db.threads.filter((t: string) => t !== threadID);
    if (command === "on") db.threads.push(threadID);
    save();
    return send(`Bot: ${command.toUpperCase()}`, threadID);
  }
  if (st.paused || !db.threads.includes(threadID)) return;

  if (db.settings.seen) Promise.resolve(api.markAsRead(threadID)).catch(() => {});

  const stopping = command === "stopme" || command === "oninbataksa";
  if (stopping || command === "joinme") {
    db.optout = db.optout.filter((u: string) => u !== senderID);
    if (stopping) {
      db.optout.push(senderID);
    }
    save();
    return send(stopping ? "Okay, hindi ka na target." : "Okay, kasali ka na ulit.", threadID);
  }
  if (command || senderID === String(api.getCurrentUserID()) || db.optout.includes(senderID) || !db.settings.troll) return;
  if (Date.now() - (lastAuto[threadID] || 0) < interval()) return;
  lastAuto[threadID] = Date.now();
  send(style(roasts[Math.floor(Math.random() * roasts.length)]), threadID);
}

async function refreshGroups() {
  if (!api) throw new Error("Connect muna");
  const list: any[] = await api.getThreadList(50, null, ["INBOX"]);
  st.groups = list.filter((t) => t.isGroup).map((t) => ({ id: String(t.threadID), name: t.name || String(t.threadID) }));
}
function disconnect() {
  attempt++;
  clearTimeout(retryTimer);
  retryTimer = null;
  listener?.stop?.();
  api = listener = null;
  st.online = false;
}
// if the listener drops, reconnect up to 3 times an hour, then stop. Login errors are not retried.
let retries: number[] = [], retryTimer: any;
function retry() {
  if (retryTimer) return;
  retries = retries.filter((t) => Date.now() - t < 3600000);
  if (retries.length >= 3) return log("Tumigil na sa pag-reconnect. I-check ang account at session.");
  retries.push(Date.now());
  log(`Reconnect sa loob ng ${retries.length} minuto...`);
  retryTimer = setTimeout(connect, retries.length * 60000);
}

// after a logout or rejected login, stay stopped until restarted by hand
const block = () => { db.blocked = true; save(); log("Naka-stop. I-check ang account sa Facebook app. Kapag wala nang restriction, pindutin ang Reconnect."); };

function connect() {
  disconnect();
  db.blocked = false;
  save();
  const mine = attempt;
  let appState;
  try { appState = loadSession(); } catch (e) { return fail(e); }
  if (!appState) return log("Walang session. Mag-paste sa Session tab.");
  log("Kumokonekta...");
  login({ appState }, async (err: any, a: any) => {
    if (mine !== attempt) return;
    if (err) { fail(err); return block(); }
    api = a;
    api.setOptions({ selfListen: true });
    listener = await api.listenMqtt((e: any, event: any) => {
      if (e) {
        st.online = false;
        fail(e);
        if (/not logged in|sequence id|appstate/i.test(String(e?.error || e?.message || e))) {
          disconnect();
          return block();
        }
        return retry();
      }
      const own = String(event.senderID) === String(api.getCurrentUserID());
      if (own && !(event.body || "").startsWith(PREFIX)) return;
      onEvent(event).catch(fail);
    });
    st.online = true;
    st.since = Date.now();
    log("Connected");
    refreshGroups().catch(fail);
  });
}

startDashboard({ db, st, save, log, parseSession, connect, disconnect, refreshGroups });
process.on("unhandledRejection", fail);
process.on("uncaughtException", fail);
if (db.blocked) log("Naka-stop mula sa huling logout. Pindutin ang Reconnect kapag maayos na ang account.");
else connect();
