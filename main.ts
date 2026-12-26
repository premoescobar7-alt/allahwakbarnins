const fs = require("fs");
const { login } = require("ws3-fca"); // Palitan ng "biar-fca" kung yun ang gamit mo

const PREFIX = "!";
const appState = JSON.parse(fs.readFileSync("appstate.json", "utf8"));

// Storage para sa active troll modes per GC
const lockedNicks = {}; // { "threadID_userID": "LockedName" }
const mockTargets = new Set(); // "threadID_userID"


const tagalogRoasts = [
  "Grabe confidence mo, parang may backer kahit wala namang ambag.",
  "Utak mo naka-airplane mode, walang signal kahit saan.",
  "Parang electric fan ka, maingay pero hangin lang ang ambag.",
  "Kung talino ang puhunan, mukhang baon ka sa utang.",
  "Para kang sirang alarm clock, istorbo na nga, mali pa ang oras.",
  "Ang bilis mong mag-reply, sana ganyan din kabilis utak mo.",
  "Parang calculator ka na walang battery, puro display lang.",
  "Hindi ka late sa trend, sadyang hindi ka lang invited.",
  "Para kang password na mali, ilang ulit nang sinubukan walang gumana.",
  "Ang lakas ng presence mo, parang notification na walang laman.",
  "Kung confidence ang sukatan, milyonaryo ka na sana.",
  "Parang WiFi sa bundok, nandiyan ka pero walang connection.",
  "Yung logic mo parang payong na butas, walang silbi kapag kailangan.",
  "Hindi ka mysterious, hindi lang talaga maintindihan.",
  "Parang charger na peke, mukhang original pero walang silbi.",
  "Ang dami mong sinasabi, parang may bayad kada salita.",
  "Utak mo parang browser na limampung tabs, lahat not responding.",
  "Kung argumento mo pagkain, panis na bago pa ihain.",
  "Parang traffic light ka, puro hintay walang usad.",
  "Hindi ka boring, ikaw mismo ang dahilan ng boredom.",
  "Parang exam ka, ayaw naming makita pero nandiyan ka.",
  "Ang taas ng tingin mo sa sarili mo, sana may elevator pababa.",
  "Parang calculator na walang equal button, walang conclusion.",
  "Ang yabang mo parang may sariling soundtrack.",
  "Parang group project ka, pangalan lang ang ambag.",
  "Kung pagiging sabaw ang sport, champion ka na.",
  "Parang lumang cellphone, maraming problema sa system.",
  "Ang opinyon mo parang expired coupon, hindi na applicable.",
  "Parang loading screen, matagal dumating walang resulta.",
  "Hindi ka extra, ikaw yung deleted scene.",
  "Parang empty folder, may pangalan pero walang laman.",
  "Ang logic mo parang puzzle na kulang ang piyesa.",
  "Para kang notification sa madaling araw, walang magandang dala.",
  "Parang sirang keyboard, puro maling input.",
  "Hindi ka underrated, sadyang walang nag-rate.",
  "Parang lumang meme, hindi na nakakatawa.",
  "Ang yabang mo pang championship, performance mo pang practice.",
  "Parang data promo, mabilis maubos ang pasensya namin.",
  "Kung pagiging pabigat ay trabaho, CEO ka na.",
  "Parang calculator na pang-display lang.",
  "Ang utak mo parang offline document, walang update.",
  "Parang charger sa internet cafe, laging nawawala.",
  "Yung argumento mo parang papel, madaling tiklupin.",
  "Parang sirang relo, dalawang beses lang tama sa isang araw.",
  "Ang lakas mong mag-flex, wala namang maipakita.",
  "Parang keyboard warrior na walang keyboard.",
  "Hindi ka kontrabida, ikaw yung background noise.",
  "Parang empty chat, walang laman kahit mahaba.",
  "Ang confidence mo parang unlimited data, pero walang signal.",
  "Parang printer, puro error kapag kailangan.",
  "Yung logic mo parang password na nakalimutan ng gumawa.",
  "Parang exam na walang instructions, nakakalito ka lang.",
  "Ang bilis mong manghusga, sana bilis din ng pag-unawa mo.",
  "Parang Google Maps na walang GPS, ligaw ang direksyon.",
  "Kung pagiging irrelevant ay talent, award-winning ka.",
  "Parang speaker na sira, volume lang ang gumagana.",
  "Ang dami mong entry, wala namang output.",
  "Parang online meeting, present pero walang contribution.",
  "Yung argumento mo parang bubble gum, puro hangin.",
  "Parang free trial, sandali lang ang halaga.",
  "Hindi ka intimidating, nakakagulo ka lang.",
  "Parang sirang electric fan, paikot-ikot lang.",
  "Ang utak mo parang calculator na walang numero.",
  "Parang update na walang bagong features.",
  "Ang ingay mo parang alarm na walang snooze.",
  "Parang screenshot na malabo, hindi maintindihan.",
  "Kung pagiging sablay ang qualification, qualified ka na.",
  "Parang comment section, maraming salita walang point.",
  "Hindi ka deep, malabo ka lang ipaliwanag.",
  "Parang loading bar na stuck sa one percent.",
  "Ang argument mo parang empty bottle, puro tunog.",
  "Parang SIM card na walang load, walang communication.",
  "Kung drama ang trabaho, ikaw ang manager.",
  "Parang sirang mouse, puro double click.",
  "Ang yabang mo parang may sariling press conference.",
  "Parang keyboard na walang spacebar, walang pagitan ang yabang.",
  "Hindi ka main character, ikaw yung advertisement.",
  "Parang expired password, hindi na tinatanggap.",
  "Yung point mo parang nawawalang medyas, walang makahanap.",
  "Parang calculator na puro error ang sagot.",
  "Ang lakas ng dating mo, parang overdue bill.",
  "Parang sirang TV, puro static ang content.",
  "Hindi ka complicated, sadyang walang sense.",
  "Parang empty inbox, walang naghahanap.",
  "Kung pagiging makulit ay currency, mayaman ka na.",
  "Parang old version ng app, outdated na ang sistema.",
  "Ang argumento mo parang papel na basa, walang kapit.",
  "Parang flashlight na walang ilaw.",
  "Hindi ka mahirap intindihin, wala lang talagang sense.",
  "Parang WiFi password, ang daming tanong bago makonekta.",
  "Ang confidence mo parang borrowed clothes, hindi bagay.",
  "Parang notification na paulit-ulit, nakakaistorbo.",
  "Kung pagiging sabaw ang subject, ikaw ang professor.",
  "Parang search result na walang relevant answer.",
  "Ang dami mong claim, nasaan ang proof?",
  "Parang empty battery, ubos agad ang energy.",
  "Hindi ka mahina, sadyang walang update.",
  "Parang sirang calculator, mali na nga ang sagot, proud pa.",
  "Ang logic mo parang random number generator.",
  "Parang browser history, maraming kalat.",
  "Kung pagiging maingay ay achievement, gold medal ka.",
  "Parang internet explorer, late na sa lahat.",
  "Hindi ka trendsetter, trend follower ka na naligaw.",
  "Parang walang laman na notebook, puro cover.",
  "Ang argumento mo parang joke na nakalimutan ang punchline.",
  "Parang keyboard na walang letters, puro space.",
  "Ang lakas ng dating mo, parang spam message.",
  "Parang calculator na walang decimal point, kulang sa precision.",
  "Hindi ka genius, sadyang mababa lang expectations.",
  "Parang sirang headphones, isang side lang ang gumagana.",
  "Ang dami mong tanong, sana may sariling sagot.",
  "Parang empty server, walang activity.",
  "Kung pagiging dramatic ay Olympic sport, champion ka.",
  "Parang password na madaling hulaan, predictable.",
  "Ang logic mo parang puzzle na walang solution.",
  "Parang sirang microphone, puro feedback.",
  "Hindi ka relevant, parang old announcement.",
  "Parang group chat na walang topic, puro kalat.",
  "Ang yabang mo parang may sariling fan club.",
  "Parang app na laging nagka-crash.",
  "Ang argumento mo parang hangin, ramdam pero walang laman.",
  "Parang printer na walang ink, walang output.",
  "Hindi ka complicated, puro unnecessary steps.",
  "Parang old notification, wala nang interesado.",
  "Ang bilis mong mag-assume, parang automatic subscription.",
  "Parang computer na walang operating system.",
  "Kung pagiging sablay ang negosyo, ikaw ang franchise.",
  "Parang sirang relo, walang tamang timing.",
  "Ang utak mo parang draft na hindi na-save.",
  "Parang loading page na walang destination.",
  "Hindi ka savage, puro recycled lines.",
  "Parang empty wallet, maraming pangarap walang laman.",
  "Ang argumento mo parang papel na walang sulat.",
  "Parang search engine na puro wrong results.",
  "Ang ingay mo parang notification ng group chat.",
  "Parang broken link, walang mapuntahan.",
  "Kung pagiging irrelevant ay subject, perfect ka.",
  "Parang remote na walang battery, walang control.",
  "Hindi ka mysterious, puro contradiction.",
  "Parang calculator na naka-demo mode.",
  "Ang confidence mo parang naka-premium pero free trial.",
  "Parang sirang speaker, lakas lang walang linaw.",
  "Ang point mo parang nawawalang WiFi signal.",
  "Parang app na walang developer support.",
  "Hindi ka iconic, ikaw yung error message.",
  "Parang expired membership, wala nang access.",
  "Kung pagiging pabibo ay talent, ikaw ang legend.",
  "Parang browser na puro pop-up ads.",
  "Ang logic mo parang random playlist.",
  "Parang elevator na walang floor buttons.",
  "Hindi ka underrated, hindi ka lang napapansin.",
  "Parang sirang flashlight, dilim ang contribution.",
  "Ang dami mong salita, parang dictionary na walang definition.",
  "Parang spam email, walang gustong magbukas.",
  "Kung pagiging sabaw ay degree, doctorate ka.",
  "Parang old software, incompatible sa reality.",
  "Ang argument mo parang screenshot na cropped ang context.",
  "Parang charger na walang cable.",
  "Hindi ka advanced, outdated ka lang.",
  "Parang empty recycle bin, wala ring laman.",
  "Ang yabang mo parang may sariling billboard.",
  "Parang keyboard na walang enter key, walang ending.",
  "Parang loading animation na walang progress.",
  "Kung pagiging makulit ay career, CEO ka.",
  "Ang utak mo parang airplane mode kahit may signal.",
  "Parang calculator na walang memory.",
  "Hindi ka legend, ikaw ang loading screen ng legend.",
  "Parang broken notification, paulit-ulit na walang dahilan.",
  "Ang argumento mo parang expired receipt.",
  "Parang internet connection na one bar lang.",
  "Ang confidence mo parang naka-full volume pero walang audio.",
  "Parang empty document, puro title walang content.",
  "Kung pagiging sablay ay art, masterpiece ka.",
  "Parang sirang keyboard, puro typo.",
  "Hindi ka plot twist, predictable ka lang.",
  "Parang old meme na hindi na gets ng generation.",
  "Ang logic mo parang calculator na walang battery.",
  "Parang app icon, maganda sa labas walang function.",
  "Ang dami mong drama, pang-season finale.",
  "Parang notification sound, saglit lang ang halaga.",
  "Kung pagiging walang point ay contest, ikaw ang judge.",
  "Parang GPS na laging wrong turn.",
  "Hindi ka boss level, tutorial stage ka pa.",
  "Parang expired data, walang connection.",
  "Ang argumento mo parang echo, inuulit lang ang sarili.",
  "Parang sirang printer, puro papel ang problema.",
  "Ang utak mo parang tab na nakalimutang buksan.",
  "Parang empty playlist, walang magandang track.",
  "Hindi ka premium, trial version ka lang.",
  "Parang search history, maraming questionable decisions.",
  "Kung pagiging sabaw ay subject, ikaw ang dean.",
  "Parang sirang calculator, puro divide by zero.",
  "Ang yabang mo parang may sariling press release.",
  "Parang loading screen ng lumang computer.",
  "Hindi ka special edition, discontinued ka lang.",
  "Parang notification na naka-mute, walang nakakapansin.",
  "Ang point mo parang typo, hindi sinasadya.",
  "Parang empty server room, walang activity.",
  "Kung pagiging dramatic ay talent, ikaw ang national artist.",
  "Parang old password, hindi na gumagana.",
  "Ang logic mo parang offline map sa ibang bansa.",
  "Parang sirang alarm, mali ang gising.",
  "Hindi ka complicated, maraming unnecessary errors.",
  "Parang group chat admin na walang announcement.",
  "Ang dami mong confidence, kulang sa supporting evidence.",
  "Parang free WiFi, maraming gumagamit pero walang connection.",
  "Kung pagiging sablay ay lifestyle, ikaw ang ambassador.",
  "Parang calculator na walang plus sign.",
  "Hindi ka main event, ikaw yung waiting screen.",
  "Parang sirang mouse, walang direction.",
  "Ang argumento mo parang notification sa spam folder.",
  "Parang lumang application, hindi na supported.",
  "Ang yabang mo parang may sariling trophy cabinet.",
  "Parang empty notebook, maraming blankong pahina.",
  "Hindi ka genius, ikaw yung autocorrect mistake.",
  "Parang sirang speaker, puro distortion.",
  "Kung pagiging makalat ay achievement, ikaw ang champion.",
  "Parang internet connection na laging reconnecting.",
  "Ang logic mo parang random update.",
  "Parang broken keyboard, walang response.",
  "Hindi ka relevant, parang deleted message.",
  "Parang empty cart, maraming gustong bilhin walang laman.",
  "Ang confidence mo parang unlimited trial.",
  "Parang old operating system, hindi na compatible.",
  "Kung pagiging pabigat ay sport, undefeated ka.",
  "Parang calculator na laging negative ang result.",
  "Ang argumento mo parang draft na hindi naipasa.",
  "Parang sirang remote, walang kontrol.",
  "Hindi ka mysterious, unfinished explanation ka.",
  "Parang loading icon na walang katapusan.",
  "Ang ingay mo parang notification sa silent mode.",
  "Parang empty folder na may malaking pangalan.",
  "Kung pagiging sabaw ay profession, ikaw ang director.",
  "Parang browser na walang internet.",
  "Hindi ka legend, ikaw ang bug sa system.",
  "Parang sirang keyboard na walang backspace.",
  "Ang point mo parang WiFi signal sa basement.",
  "Parang expired subscription, wala nang benefits.",
  "Ang yabang mo parang may sariling documentary.",
  "Parang empty search bar, walang query.",
  "Kung pagiging walang sense ay talent, natural-born ka.",
  "Parang app na hindi compatible sa device.",
  "Hindi ka final boss, ikaw yung loading tip.",
  "Parang calculator na walang screen.",
  "Ang argumento mo parang echo sa abandonadong building.",
  "Parang sirang charger, puro init walang charge.",
  "Ang confidence mo parang naka-5G pero walang data.",
  "Parang notification na walang sender.",
  "Kung pagiging sablay ay achievement, hall of fame ka.",
  "Hindi ka underrated, ikaw ay unlisted.",
  "Parang old file, hindi na mabuksan.",
  "Ang logic mo parang corrupted data.",
  "Parang empty battery icon, puro warning.",
  "Ang dami mong sinasabi, pero walang conclusion.",
  "Parang sirang GPS, hindi alam ang pupuntahan.",
  "Kung pagiging pabibo ay negosyo, ikaw ang CEO.",
  "Hindi ka plot armor, ikaw yung plot hole.",
  "Parang keyboard na walang function keys.",
  "Ang argumento mo parang empty presentation.",
  "Parang loading screen na walang internet.",
  "Hindi ka limited edition, out of stock ka lang.",
  "Parang old notification na walang importance.",
  "Ang utak mo parang document na hindi na-save.",
  "Kung pagiging irrelevant ay achievement, ikaw ang hall of fame.",
  "Parang sirang calculator, pati simpleng math nalilito.",
  "Ang yabang mo parang may sariling national anthem.",
  "Parang empty inbox na puno ng expectations.",
  "Hindi ka trending, typo ka lang sa search bar.",
  "Parang browser na maraming tabs pero walang idea.",
  "Ang point mo parang missing file.",
  "Kung pagiging dramatic ay career, ikaw ang executive.",
  "Parang sirang WiFi router, disconnect ang logic.",
  "Hindi ka upgrade, downgrade ka na may announcement.",
  "Parang app na walang permissions.",
  "Ang argumento mo parang puzzle na walang picture.",
  "Parang empty storage, maraming reklamo walang laman.",
  "Ang confidence mo parang naka-premium pero walang subscription.",
  "Kung pagiging sabaw ay achievement, ikaw ang lifetime winner.",
  "Parang computer na nagre-restart kapag kailangan.",
  "Hindi ka legendary, ikaw ang error sa tutorial.",
  "Parang sirang microphone, walang matinong output."
];

login({ appState }, (err, api) => {
  if (err) return console.error("Login Error:", err);

  api.setOptions({
    listenEvents: true,
    selfListen: false,
    forceLogin: true
  });

  console.log("✅ Troll Bot Online! Prefix:", PREFIX);

  api.listenMqtt(async (err, event) => {
    if (err) return console.error(err);

    const threadID = event.threadID;

    // --- AUTO-LOCK NICKNAME EVENT LISTENER ---
    if (event.type === "event" && event.logMessageType === "log:user-nickname") {
      const targetID = event.logMessageData.participant_id;
      const key = `${threadID}_${targetID}`;
      if (lockedNicks[key] && event.logMessageData.nickname !== lockedNicks[key]) {
        api.changeNickname(lockedNicks[key], threadID, targetID);
      }
      return;
    }

    if (event.type !== "message" || !event.body) return;

    const senderID = event.senderID;
    const body = event.body;

    // --- AUTO-MOCK MODE (sPoNgEbOb TeXt) ---
    if (mockTargets.has(`${threadID}_${senderID}`) && !body.startsWith(PREFIX)) {
      const mocked = body
        .split("")
        .map((c, i) => (i % 2 === 0 ? c.toLowerCase() : c.toUpperCase()))
        .join("");
      return api.sendMessage(mocked, threadID, event.messageID);
    }

    if (!body.startsWith(PREFIX)) return;

    const args = body.slice(PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();
    const mentionIDs = Object.keys(event.mentions || {});

    try {
      // 1. !help - Listahan ng commands
      if (command === "help") {
        const menu = [
          "🤡 TROLL BOT COMMANDS 🤡",
          "• !roast @user - Tagalog bardagulan",
          "• !nick @user <name> - Palit nickname",
          "• !nicklock @user <name> - I-lock ang nickname",
          "• !nickunlock @user - Tanggalin ang lock",
          "• !nickall <name> - Palit nickname ng lahat",
          "• !mock @user - Gayahin chat ng target (on/off)",
          "• !ghost <text> - Mag-chat sabay delete ng command",
          "• !everyone <msg> - I-tag lahat ng nasa GC",
          "• !fakehack @user - Kunwari hina-hack ang account",
          "• !title <text> - Palitan pangalan ng GC"
        ].join("\n");
        return api.sendMessage(menu, threadID);
      }

      // 2. !roast @user - Random Tagalog roast
      if (command === "roast") {
        const line = tagalogRoasts[Math.floor(Math.random() * tagalogRoasts.length)];
        if (mentionIDs.length > 0) {
          const targetID = mentionIDs[0];
          const tag = event.mentions[targetID];
          return api.sendMessage({
            body: `${tag} ${line}`,
            mentions: [{ tag, id: targetID }]
          }, threadID);
        }
        return api.sendMessage(line, threadID);
      }

      // 3. !nick @user <name>
      if (command === "nick" && mentionIDs.length > 0) {
        const targetID = mentionIDs[0];
        const newNick = body.slice(PREFIX.length + command.length).replace(event.mentions[targetID], "").trim();
        api.changeNickname(newNick, threadID, targetID);
      }

      // 4. !nicklock @user <name> (Babalik agad kahit palitan nila)
      if (command === "nicklock" && mentionIDs.length > 0) {
        const targetID = mentionIDs[0];
        const newNick = body.slice(PREFIX.length + command.length).replace(event.mentions[targetID], "").trim();
        if (!newNick) return api.sendMessage("Lagyan mo ng nickname: !nicklock @user Pangit", threadID);

        lockedNicks[`${threadID}_${targetID}`] = newNick;
        api.changeNickname(newNick, threadID, targetID);
        api.sendMessage(`🔒 Locked na ang nickname ni ${event.mentions[targetID]}!`, threadID);
      }

      // 5. !nickunlock @user
      if (command === "nickunlock" && mentionIDs.length > 0) {
        const targetID = mentionIDs[0];
        delete lockedNicks[`${threadID}_${targetID}`];
        api.sendMessage(`🔓 Unlocked na ang nickname ni ${event.mentions[targetID]}.`, threadID);
      }

      // 6. !nickall <name>
      if (command === "nickall") {
        const newNick = args.join(" ");
        if (!newNick) return api.sendMessage("Sample: !nickall Clown", threadID);
        const info = await api.getThreadInfo(threadID);
        for (const uid of info.participantIDs) {
          api.changeNickname(newNick, threadID, uid);
          await new Promise((r) => setTimeout(r, 900)); // Delay iwas ban
        }
      }

      // 7. !mock @user (Toggle on/off)
      if (command === "mock" && mentionIDs.length > 0) {
        const key = `${threadID}_${mentionIDs[0]}`;
        if (mockTargets.has(key)) {
          mockTargets.delete(k
