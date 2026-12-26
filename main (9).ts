const fs = require("fs");
const { login } = require("ws3-fca");
const roasts: string[] = require("./roasts.json");
const startDashboard = require("./dashboard.ts");

const PREFIX = "!";
const DATA = "data.json";
const db: any = {
  settings: { speed: "fast", maxHour: 60, maxDay: 500, troll: false, seen: true, typing: true, selfReact: true, reactChance: 1, quiet: false, quietStart: "00:30", quietEnd: "07:30" },
  admins: [], threads: [], optout: [], appState: null,
  away: { on: false, message: "Hi! I can't reply right now, I'll get back to you soon.", ids: [] }, awaySent: {},
  names: ["Walang Patayan 💀", "Troll Zone 🤡", "Wag Seryoso 😂", "Ingay Lang 😭", "Celestial Lite ✨"], interval: 45,
};
try { Object.assign(db, JSON.parse(fs.readFileSync(DATA, "utf8"))); } catch {}
const save = () => fs.writeFileSync(DATA, JSON.stringify(db));

const st: any = { online: false, paused: false, started: Date.now(), since: 0, lastEvent: 0, sent: [], logs: [], cycling: false, changes: 0, groups: [] };
const log = (m: string) => { console.log(m); st.logs.unshift(`${new Date().toLocaleTimeString("en-PH", { timeZone: "Asia/Manila" })} ${m}`); st.logs.length = Math.min(st.logs.length, 60); };
const fail = (e: any) => log("Error: " + (e?.error || e?.message || e));
const locks: Record<string, string> = {}, mocks = new Set<string>();
let api: any, listener: any, timer: any, attempt = 0;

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
function send(msg: any, threadID: string, wait?: number) {
  if (!allowedNow()) return;
  st.sent.push(Date.now());
  const delay = wait || ({ fast: 5000, normal: 8000, slow: 10500 } as any)[db.settings.speed] || 5000;
  const typing = (on: boolean) => { if (db.settings.typing !== false) Promise.resolve(api?.sendTypingIndicator(on, threadID)).catch(() => {}); };
  typing(true);
  setTimeout(async () => {
    try {
      if (!api || st.paused) return;
      const info: any = await api.sendMessage(msg, threadID);
      const s = db.settings;
      if (s.selfReact !== false && info?.messageID && Math.random() < (s.reactChance ?? 1)) {
        await api.setMessageReaction("😆", info.messageID);
      }
    } catch (e) { fail(e); } finally { typing(false); }
  }, delay);
}
const rename = (name: string, threadID: string, userID: string) => Promise.resolve(api.nickname(name, threadID, userID)).catch(fail);

function cycle(on: boolean) {
  clearInterval(timer);
  st.cycling = on;
  if (!on) return;
  let i = 0;
  const step = () => {
    if (!api || st.paused || !db.names.length) return;
    const name = db.names[i++ % db.names.length];
    for (const id of db.threads) Promise.resolve(api.gcname(name, id)).then(() => st.changes++).catch(fail);
  };
  step();
  timer = setInterval(step, Math.max(30, db.interval) * 1000);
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

// Private chats: listed IDs only, and only when they type !roast
async function awayReply(event: any) {
  const id = String(event.senderID);
  if (!db.away.on || st.paused || !db.away.ids.includes(id) || db.optout.includes(id)) return;
  if ((event.body || "").trim().toLowerCase() !== "!roast") return;
  if (Date.now() - (db.awaySent[id] || 0) < 60000 || !allowedNow()) return;
  db.awaySent[id] = Date.now();
  st.sent.push(Date.now());
  save();
  await api.sendMessage(roasts[Math.floor(Math.random() * roasts.length)], String(event.threadID));
  log("Private roast sent to " + id);
}

// One reply per person per chat, then silence until they stop for 60s
const lastMsg: Record<string, number> = {};
function firstInBurst(key: string) {
  const now = Date.now(), quiet = now - (lastMsg[key] || 0) > 60000;
  lastMsg[key] = now;
  return quiet;
}

// Auto reply: one message per chat every 10s; messages in between are ignored
const lastAuto: Record<string, number> = {};

async function onEvent(event: any) {
  log(`Event: ${event.type} group=${event.isGroup} from ${event.senderID}`);
  if ((event.type === "message" || event.type === "message_reply") && !event.isGroup) return awayReply(event);
  const threadID = String(event.threadID), senderID = String(event.senderID || event.author);
  const stickerOrLike = event.attachments?.[0]?.type === "sticker" || /^(\u{1F44D}[\u{1F3FB}-\u{1F3FF}]?\s*)+$/u.test(event.body || "");
  if (stickerOrLike) {
    // stickers/likes never get troll or mock replies, only the one warning
    if (!st.paused && db.threads.includes(threadID) && isSpam(`${threadID}_${senderID}`)) send("AsO wAg Ka MuNa MaG sPaMm JaN bAlIw Ka AtA mOdTa \u{1F606}", threadID);
    return;
  }
  if (!event.body && event.type !== "event") return;
  st.lastEvent = Date.now();
  const body: string = event.body || "";
  const isAdmin = senderID === String(api.getCurrentUserID()) || db.admins.includes(senderID);
  const [cmd, ...args] = body.startsWith(PREFIX) ? body.slice(1).trim().split(/ +/) : [""];
  // anything that is not a real command (e.g. !aso) counts as a normal message
  const COMMANDS = ["help", "roast", "stopme", "joinme", "bosspremonantebayo", "on", "off", "troll", "gcname", "nickall", "nick", "nicklock", "nickunlock", "mock"];
  const command = COMMANDS.includes(cmd.toLowerCase()) ? cmd.toLowerCase() : "";

  if (isAdmin && (command === "on" || command === "off")) {
    db.threads = db.threads.filter((t: string) => t !== threadID);
    if (command === "on") db.threads.push(threadID);
    save();
    return send(`Bot: ${command.toUpperCase()}`, threadID);
  }
  if (st.paused || !db.threads.includes(threadID)) return;

  if (event.type === "event") {
    const id = String(event.logMessageData?.participant_id), name = locks[`${threadID}_${id}`];
    if (event.logMessageType === "log:user-nickname" && name && event.logMessageData.nickname !== name) rename(name, threadID, id);
    return;
  }
  if (db.settings.seen) Promise.resolve(api.markAsRead(threadID)).catch(() => {});

  const stopping = command === "stopme" || command === "bosspremonantebayo";
  if (stopping || command === "joinme") {
    db.optout = db.optout.filter((u: string) => u !== senderID);
    if (stopping) {
      db.optout.push(senderID);
      delete locks[`${threadID}_${senderID}`];
      mocks.delete(`${threadID}_${senderID}`);
    }
    save();
    return send(stopping ? "Okay, hindi ka na target." : "Okay, kasali ka na ulit.", threadID);
  }
  if (!command) {
    if (senderID === String(api.getCurrentUserID())) return;
    if (db.optout.includes(senderID)) return;
    const mocked = mocks.has(`${threadID}_${senderID}`);
    if (!mocked && !db.settings.troll) return;
    if (Date.now() - (lastAuto[threadID] || 0) < 10000) return;
    lastAuto[threadID] = Date.now();
    const reply = mocked
      ? [...body].map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join("")
      : roasts[Math.floor(Math.random() * roasts.length)];
    return send(reply, threadID, 10000);
  }

  const target = Object.keys(event.mentions || {})[0];
  const tag = target ? event.mentions[target] : "";
  const key = `${threadID}_${target}`;
  const newName = body.slice(PREFIX.length + cmd.length).replace(tag, "").trim();
  if (command === "help") return send(["🤡 COMMANDS", "!roast @user", "!stopme or !bosspremonantebayo / !joinme", "Admin: !nick, !nicklock, !nickunlock, !nickall, !mock, !troll, !gcname start|stop, !on, !off"].join("\n"), threadID);
  if (target && db.optout.includes(target) && command !== "nickunlock") return send("Ayaw niyang maging target.", threadID);
  if (command === "roast") {
    if (!firstInBurst(`roast_${threadID}_${senderID}`)) return;
    const line = roasts[Math.floor(Math.random() * roasts.length)];
    return send(target ? { body: `${tag} ${line}`, mentions: [{ tag, id: target }] } : line, threadID);
  }
  if (!isAdmin) return;
  if (command === "troll") { db.settings.troll = !db.settings.troll; save(); return send(`Troll replies: ${db.settings.troll ? "ON" : "OFF"}`, threadID); }
  if (command === "gcname") return cycle(args[0] === "start");
  if (command === "nickall" && args.length) {
    const info: any = await api.getThreadInfo(threadID);
    for (const id of info.participantIDs.filter((u: string) => !db.optout.includes(u))) {
      rename(args.join(" "), threadID, id);
      await new Promise((r) => setTimeout(r, 600));
    }
    return;
  }
  if (!target) return;
  if (command === "nick") rename(newName, threadID, target);
  if (command === "nicklock" && newName) { locks[key] = newName; rename(newName, threadID, target); }
  if (command === "nickunlock") delete locks[key];
  if (command === "mock") { mocks.has(key) ? mocks.delete(key) : mocks.add(key); send(`Mock: ${mocks.has(key) ? "ON" : "OFF"}`, threadID); }
}

async function refreshGroups() {
  if (!api) throw new Error("Connect muna");
  const list: any[] = await api.getThreadList(50, null, ["INBOX"]);
  st.groups = list.filter((t) => t.isGroup).map((t) => ({ id: String(t.threadID), name: t.name || String(t.threadID) }));
}
function disconnect() {
  attempt++;
  cycle(false);
  listener?.stop?.();
  api = listener = null;
  st.online = false;
}
function connect() {
  disconnect();
  const mine = attempt;
  let appState;
  try { appState = loadSession(); } catch (e) { return fail(e); }
  if (!appState) return log("Walang session. Mag-paste sa Session tab.");
  log("Kumokonekta...");
  login({ appState }, async (err: any, a: any) => {
    if (mine !== attempt) return;
    if (err) return fail(err);
    api = a;
    api.setOptions({ listenEvents: true, selfListen: true });
    listener = await api.listenMqtt((e: any, event: any) => {
      if (e) { st.online = false; return fail(e); }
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

startDashboard({ db, st, save, log, parseSession, connect, disconnect, cycle, refreshGroups });
process.on("unhandledRejection", fail);
connect();
