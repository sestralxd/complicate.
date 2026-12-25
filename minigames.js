// Weitere Minispiele fuer die Prefix-Befehle (,dice ,quiz ,blackjack ...)
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
} = require('discord.js');
const { COLOR, COLOR_DANGER, COLOR_SUCCESS } = require('../env');

const V2 = MessageFlags.IsComponentsV2;
const EPH = V2 | MessageFlags.Ephemeral;
const GREY = 0x3f3f46;
const text = (t) => new TextDisplayBuilder().setContent(String(t).slice(0, 3900));
const sep = () => new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small);
const rand = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rand(arr.length)];
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function box(title, body, color = COLOR, sub = 'Minispiel') {
  return new ContainerBuilder().setAccentColor(color).addTextDisplayComponents(text(`-# ${sub}\n## ${title}${body ? `\n${body}` : ''}`));
}
const msg = (container, mentions = []) => ({ flags: V2, components: [container], allowedMentions: { users: mentions } });
const say = (content, color = COLOR) => ({
  flags: EPH,
  components: [new ContainerBuilder().setAccentColor(color).addTextDisplayComponents(text(content))],
});
const row = (...buttons) => new ActionRowBuilder().addComponents(...buttons);
const btn = (id, label, style = ButtonStyle.Secondary, disabled = false) =>
  new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(disabled);

const state = new Map();
let seq = 0;
const newId = () => (++seq).toString(36) + Date.now().toString(36).slice(-4);
function keep(id, data, ms = 5 * 60 * 1000) {
  state.set(id, data);
  setTimeout(() => state.delete(id), ms).unref();
  return data;
}

// Nur ein Chat-Spiel (Raten, Hangman ...) gleichzeitig pro Kanal
const busyChannels = new Set();
function lockChannel(channel) {
  if (busyChannels.has(channel.id)) return false;
  busyChannels.add(channel.id);
  return true;
}
const unlockChannel = (channel) => busyChannels.delete(channel.id);

// ---------------- Daten ----------------

const EIGHTBALL = [
  'Ja, ganz sicher.', 'Ohne Zweifel.', 'Sehr wahrscheinlich.', 'Sieht gut aus.', 'Ja.',
  'Frag später nochmal.', 'Das sag ich dir lieber nicht.', 'Konzentrier dich und frag nochmal.', 'Schwer zu sagen.',
  'Eher nicht.', 'Nein.', 'Meine Quellen sagen nein.', 'Sieht nicht so gut aus.', 'Sehr unwahrscheinlich.',
];

const WORDS = [
  'discord', 'computer', 'schokolade', 'sonnenblume', 'fahrrad', 'regenbogen', 'kaffeemaschine', 'wolkenkratzer',
  'schmetterling', 'abenteuer', 'bibliothek', 'geburtstag', 'hubschrauber', 'kartoffel', 'zahnbuerste', 'pinguin',
  'tastatur', 'lautsprecher', 'raumschiff', 'feuerwerk', 'elefant', 'trampolin', 'erdbeere', 'vulkan', 'drache',
  'krokodil', 'leuchtturm', 'mikrofon', 'schneemann', 'waschmaschine', 'kopfhoerer', 'bildschirm', 'pizza', 'giraffe',
];

const QUIZ = [
  ['Wie viele Kontinente gibt es?', ['7', '5', '6', '8']],
  ['Was ist die Hauptstadt von Australien?', ['Canberra', 'Sydney', 'Melbourne', 'Perth']],
  ['Welcher Planet ist der Sonne am nächsten?', ['Merkur', 'Venus', 'Mars', 'Erde']],
  ['Wie viele Beine hat eine Spinne?', ['8', '6', '10', '12']],
  ['Welches Element hat das Zeichen O?', ['Sauerstoff', 'Gold', 'Osmium', 'Ozon']],
  ['In welchem Jahr fiel die Berliner Mauer?', ['1989', '1990', '1987', '1991']],
  ['Wie heißt der längste Fluss der Welt?', ['Nil', 'Amazonas', 'Jangtse', 'Donau']],
  ['Wie viele Minuten hat ein Tag?', ['1440', '1240', '1600', '1080']],
  ['Welches Tier ist das größte der Welt?', ['Blauwal', 'Elefant', 'Giraffe', 'Weißer Hai']],
  ['Wer malte die Mona Lisa?', ['Leonardo da Vinci', 'Michelangelo', 'Picasso', 'Van Gogh']],
  ['Wie viele Spieler hat eine Fußballmannschaft auf dem Feld?', ['11', '10', '12', '9']],
  ['Was ist die Hauptstadt von Kanada?', ['Ottawa', 'Toronto', 'Vancouver', 'Montreal']],
  ['Welche Farbe entsteht aus Blau und Gelb?', ['Grün', 'Lila', 'Orange', 'Braun']],
  ['Wie viele Zähne hat ein erwachsener Mensch normalerweise?', ['32', '28', '30', '36']],
  ['Welches ist das kleinste Land der Welt?', ['Vatikanstadt', 'Monaco', 'Malta', 'Liechtenstein']],
  ['Wie viele Sekunden hat eine Stunde?', ['3600', '3000', '6000', '360']],
  ['Welches Gas brauchen Pflanzen für die Fotosynthese?', ['Kohlendioxid', 'Sauerstoff', 'Stickstoff', 'Helium']],
  ['Wie viele Seiten hat ein Sechseck?', ['6', '5', '7', '8']],
  ['Welcher Ozean ist der größte?', ['Pazifik', 'Atlantik', 'Indischer Ozean', 'Arktischer Ozean']],
  ['Wie heißt der höchste Berg der Welt?', ['Mount Everest', 'K2', 'Kilimandscharo', 'Mont Blanc']],
  ['Wie viele Bundesländer hat Deutschland?', ['16', '15', '14', '17']],
  ['Was ist 12 mal 12?', ['144', '124', '132', '154']],
  ['Welches Metall ist bei Raumtemperatur flüssig?', ['Quecksilber', 'Blei', 'Zinn', 'Aluminium']],
  ['In welchem Land stehen die Pyramiden von Gizeh?', ['Ägypten', 'Mexiko', 'Peru', 'Sudan']],
  ['Wie viele Saiten hat eine normale Gitarre?', ['6', '4', '5', '7']],
  ['Welcher Planet wird der rote Planet genannt?', ['Mars', 'Jupiter', 'Saturn', 'Venus']],
  ['Wie heißt die Hauptstadt von Japan?', ['Tokio', 'Osaka', 'Kyoto', 'Seoul']],
  ['Wie viele Herzen hat ein Oktopus?', ['3', '1', '2', '4']],
];

const SENTENCES = [
  'Der schnelle braune Fuchs springt über den faulen Hund.',
  'Heute ist ein guter Tag, um etwas Neues zu lernen.',
  'Wer zuletzt lacht, lacht am besten.',
  'Ein Server ohne Regeln ist wie ein Spiel ohne Ziel.',
  'Kaffee am Morgen vertreibt Kummer und Sorgen.',
  'Übung macht den Meister, auch beim Tippen.',
  'Nachts ist es kälter als draußen.',
];

const TRUTH = [
  'Was war dein peinlichster Moment?', 'Wen auf diesem Server findest du am lustigsten?', 'Was ist deine größte Angst?',
  'Was war die letzte Lüge, die du erzählt hast?', 'Welche App nutzt du am meisten?', 'Was ist dein heimliches Talent?',
  'Wem hast du zuletzt geschrieben?', 'Was würdest du mit einer Million Euro machen?', 'Was ist dein schlimmster Spitzname?',
  'Was ist das Seltsamste, das du je gegessen hast?',
];
const DARE = [
  'Schreib die nächsten 3 Nachrichten nur in Großbuchstaben.', 'Ändere deinen Nickname für 10 Minuten in "Kartoffel".',
  'Schick das letzte Bild aus deiner Galerie (wenn es harmlos ist).', 'Schreib einen Satz rückwärts.',
  'Mach jemandem hier ein ehrliches Kompliment.', 'Schreib ein Gedicht mit 4 Zeilen über diesen Server.',
  'Schreib die nächste Nachricht ohne den Buchstaben e.', 'Erzähl einen Witz.',
];
const WYR = [
  ['nie wieder Musik hören', 'nie wieder Filme schauen'], ['fliegen können', 'unsichtbar sein'],
  ['immer 10 Minuten zu spät', 'immer 20 Minuten zu früh sein'], ['im Sommer leben', 'im Winter leben'],
  ['ohne Handy leben', 'ohne Internet am PC leben'], ['Gedanken lesen können', 'in die Zukunft sehen können'],
  ['nur noch Pizza essen', 'nie wieder Pizza essen'], ['berühmt sein', 'reich sein'],
  ['am Strand wohnen', 'in den Bergen wohnen'], ['jede Sprache sprechen', 'jedes Instrument spielen'],
];
const NHIE = [
  'Ich habe noch nie eine Nacht durchgezockt.', 'Ich habe noch nie etwas Teures kaputt gemacht.',
  'Ich habe noch nie bei einem Film geweint.', 'Ich habe noch nie eine Prüfung verschlafen.',
  'Ich habe noch nie jemandem aus Versehen eine Nachricht geschickt.', 'Ich habe noch nie ein Spiel aus Wut beendet.',
  'Ich habe noch nie einen Tag nur im Bett verbracht.', 'Ich habe noch nie etwas gegessen, das auf den Boden gefallen ist.',
];

// ---------------- einfache Spiele ----------------

function dice(args, author) {
  const sides = Math.max(2, Math.min(1000, parseInt(args[0], 10) || 6));
  const n = 1 + rand(sides);
  return msg(box(`${n}`, `<@${author.id}> würfelt mit einem W${sides}.`, COLOR, 'Würfel'));
}

function eightball(args) {
  const q = args.join(' ').trim();
  if (!q) return msg(box('Magische 8', 'Stell eine Frage, zum Beispiel `,8ball Wird heute ein guter Tag?`', GREY, 'Minispiel'));
  return msg(box(pick(EIGHTBALL), `-# Frage: ${q.slice(0, 200)}`, COLOR, 'Magische 8'));
}

function choose(args) {
  const opts = args.join(' ').split(/[|,;]/).map((s) => s.trim()).filter(Boolean);
  if (opts.length < 2) return msg(box('Auswahl', 'Gib mindestens zwei Optionen an: `,choose Pizza | Burger | Sushi`', GREY));
  return msg(box(pick(opts).slice(0, 200), `-# aus ${opts.length} Möglichkeiten`, COLOR, 'Zufallsauswahl'));
}

function rate(args, author) {
  const thing = args.join(' ').trim() || `<@${author.id}>`;
  return msg(box(`${rand(101)} / 100`, `Bewertung für ${thing.slice(0, 200)}`, COLOR, 'Bewertung'));
}

function ship(message) {
  const users = [...message.mentions.users.values()];
  const a = users[0] ? users[0] : message.author;
  const b = users[1] ? users[1] : users[0] ? message.author : null;
  if (!b || a.id === b.id) return msg(box('Ship', 'Erwähne eine oder zwei Personen: `,ship @a @b`', GREY));
  // gleiche Paarung = gleiche Prozent
  const key = [a.id, b.id].sort().join('');
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 101;
  const bar = '█'.repeat(Math.round(h / 10)) + '░'.repeat(10 - Math.round(h / 10));
  const verdict = h > 80 ? 'Perfektes Match.' : h > 60 ? 'Da geht was.' : h > 35 ? 'Gute Freunde.' : 'Eher nicht.';
  return msg(box(`${h} %`, `<@${a.id}> und <@${b.id}>\n\`${bar}\`\n${verdict}`, COLOR, 'Ship'));
}

function roulette(args, author) {
  const bet = (args[0] || '').toLowerCase();
  const n = rand(37);
  const red = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].includes(n);
  const color = n === 0 ? 'Grün' : red ? 'Rot' : 'Schwarz';
  let result = '';
  if (['rot', 'schwarz', 'grün', 'gruen'].includes(bet)) {
    const won = bet.startsWith(color.toLowerCase().slice(0, 3)) || (bet === 'gruen' && n === 0);
    result = won ? `**Gewonnen.** Du hast auf ${bet} gesetzt.` : `Verloren. Du hast auf ${bet} gesetzt.`;
  } else if (/^\d+$/.test(bet) && Number(bet) <= 36) {
    result = Number(bet) === n ? '**Volltreffer.** Genau die Zahl.' : `Verloren. Du hast auf ${bet} gesetzt.`;
  } else {
    result = '-# Setz auf `rot`, `schwarz`, `grün` oder eine Zahl von 0 bis 36.';
  }
  return msg(box(`${n} ${color}`, `<@${author.id}> dreht das Rad.\n${result}`, n === 0 ? COLOR_SUCCESS : COLOR, 'Roulette'));
}

function slots(author) {
  const SYM = ['7', 'BAR', 'KIRSCHE', 'ZITRONE', 'GLOCKE', 'STERN'];
  const r = [pick(SYM), pick(SYM), pick(SYM)];
  const win = r[0] === r[1] && r[1] === r[2];
  const two = !win && (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]);
  const line = '`' + r.map((s) => s.padEnd(7)).join('|') + '`';
  return msg(box(win ? 'Jackpot' : two ? 'Kleiner Gewinn' : 'Leider nichts', `${line}\n<@${author.id}> hat gespielt.`, win ? COLOR_SUCCESS : two ? COLOR : GREY, 'Slots'));
}

function minesweeper(args) {
  const size = Math.max(4, Math.min(9, parseInt(args[0], 10) || 6));
  const mines = Math.max(2, Math.round(size * size * 0.17));
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  let placed = 0;
  while (placed < mines) {
    const r = rand(size);
    const c = rand(size);
    if (grid[r][c] === -1) continue;
    grid[r][c] = -1;
    placed++;
  }
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === -1) continue;
      let n = 0;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) if (grid[r + dr] && grid[r + dr][c + dc] === -1) n++;
      grid[r][c] = n;
    }
  const lines = grid.map((r) => r.map((v) => `||\`${v === -1 ? 'X' : v}\`||`).join(' ')).join('\n');
  return msg(box(`Minesweeper ${size}x${size}`, `${mines} Minen. Deck die Felder auf, ohne ein X zu treffen.\n\n${lines}`, COLOR, 'Minispiel'));
}

function truthOrDare(args) {
  const wantDare = /pflicht|dare/i.test(args[0] || '') ? true : /wahr|truth/i.test(args[0] || '') ? false : Math.random() < 0.5;
  return msg(box(wantDare ? 'Pflicht' : 'Wahrheit', wantDare ? pick(DARE) : pick(TRUTH), COLOR, 'Wahrheit oder Pflicht'));
}

// ---------------- Abstimmungs-Spiele (Buttons) ----------------

function wyrView(id, s, done) {
  const total = s.a.size + s.b.size;
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);
  const c = box('Was würdest du lieber?', `**A** ${s.q[0]}\n**B** ${s.q[1]}\n\n-# ${total} Stimmen  ·  A ${pct(s.a.size)} %  ·  B ${pct(s.b.size)} %`, COLOR, 'Würdest du lieber');
  c.addActionRowComponents(row(btn(`mg:wyr:${id}:a`, 'A', ButtonStyle.Primary, done), btn(`mg:wyr:${id}:b`, 'B', ButtonStyle.Primary, done)));
  return c;
}
function wyr() {
  const id = newId();
  const s = keep(id, { q: pick(WYR), a: new Set(), b: new Set() }, 30 * 60 * 1000);
  return msg(wyrView(id, s));
}

function nhieView(id, s) {
  const c = box('Ich hab noch nie ...', `${s.q}\n\n-# Hab ich schon: ${s.yes.size}  ·  Noch nie: ${s.no.size}`, COLOR, 'Ich hab noch nie');
  c.addActionRowComponents(row(btn(`mg:nhie:${id}:yes`, 'Hab ich schon'), btn(`mg:nhie:${id}:no`, 'Noch nie')));
  return c;
}
function nhie() {
  const id = newId();
  const s = keep(id, { q: pick(NHIE), yes: new Set(), no: new Set() }, 30 * 60 * 1000);
  return msg(nhieView(id, s));
}

// ---------------- Quiz ----------------

function quizView(id, s) {
  const c = box(s.q, null, s.done ? (s.winner ? COLOR_SUCCESS : GREY) : COLOR, 'Quiz');
  if (s.done) {
    c.addSeparatorComponents(sep()).addTextDisplayComponents(
      text(s.winner ? `<@${s.winner}> wusste es: **${s.correct}**` : `Keiner hatte recht. Richtig war **${s.correct}**.`)
    );
  } else {
    c.addTextDisplayComponents(text('-# Wer zuerst richtig klickt, gewinnt. Jeder hat einen Versuch, 20 Sekunden.'));
  }
  c.addActionRowComponents(
    row(...s.options.map((o, i) => btn(`mg:quiz:${id}:${i}`, o.slice(0, 80), s.done && o === s.correct ? ButtonStyle.Success : ButtonStyle.Secondary, s.done)))
  );
  return c;
}
async function quiz(message) {
  const [q, answers] = pick(QUIZ);
  const id = newId();
  const s = keep(id, { q, correct: answers[0], options: shuffle(answers), tried: new Set(), done: false, winner: null });
  const sent = await message.channel.send(msg(quizView(id, s)));
  setTimeout(() => {
    if (s.done) return;
    s.done = true;
    sent.edit({ flags: V2, components: [quizView(id, s)] }).catch(() => {});
  }, 20000).unref();
  return null;
}

// ---------------- Reaktionstest ----------------

function reactionView(id, s) {
  let c;
  if (s.phase === 'wait') c = box('Warte ...', 'Sobald der Button grün wird: sofort klicken. Wer zu früh klickt, ist raus.', GREY, 'Reaktionstest');
  else if (s.phase === 'go') c = box('JETZT', 'Klick!', COLOR_SUCCESS, 'Reaktionstest');
  else c = box(s.winner ? 'Gewonnen' : 'Zu langsam', s.winner ? `<@${s.winner}> war am schnellsten: **${s.ms} ms**` : 'Keiner hat geklickt.', s.winner ? COLOR_SUCCESS : GREY, 'Reaktionstest');
  c.addActionRowComponents(row(btn(`mg:react:${id}`, s.phase === 'go' ? 'Klick' : 'Warte', s.phase === 'go' ? ButtonStyle.Success : ButtonStyle.Secondary, s.phase === 'done')));
  return c;
}
async function reaction(message) {
  const id = newId();
  const s = keep(id, { phase: 'wait', out: new Set(), winner: null, ms: 0, start: 0 });
  const sent = await message.channel.send(msg(reactionView(id, s)));
  setTimeout(() => {
    s.phase = 'go';
    s.start = Date.now();
    sent.edit({ flags: V2, components: [reactionView(id, s)] }).catch(() => {});
    setTimeout(() => {
      if (s.phase !== 'go') return;
      s.phase = 'done';
      sent.edit({ flags: V2, components: [reactionView(id, s)] }).catch(() => {});
    }, 10000).unref();
  }, 2500 + rand(5000)).unref();
  return null;
}

// ---------------- Hoeher oder tiefer ----------------

function hlView(id, s) {
  const c = box(
    s.over ? `Vorbei bei ${s.next}` : `${s.current}`,
    s.over ? `<@${s.user}> lag falsch. Die Zahl war **${s.next}**, vorher **${s.current}**.\nSerie: **${s.streak}**` : `Ist die nächste Zahl (1 bis 100) höher oder tiefer?\n-# Serie: ${s.streak}  ·  Spieler: <@${s.user}>`,
    s.over ? GREY : COLOR,
    'Höher oder tiefer'
  );
  if (!s.over) c.addActionRowComponents(row(btn(`mg:hl:${id}:up`, 'Höher', ButtonStyle.Primary), btn(`mg:hl:${id}:down`, 'Tiefer', ButtonStyle.Primary)));
  return c;
}
function higherLower(author) {
  const id = newId();
  const s = keep(id, { user: author.id, current: 1 + rand(100), streak: 0, over: false, next: 0 });
  return msg(hlView(id, s));
}

// ---------------- Blackjack ----------------

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
function deck() {
  return shuffle(SUITS.flatMap((s) => RANKS.map((r) => r + s)));
}
function handValue(hand) {
  let v = 0;
  let aces = 0;
  for (const c of hand) {
    const r = c.slice(0, -1);
    if (r === 'A') {
      aces++;
      v += 11;
    } else v += ['J', 'Q', 'K'].includes(r) ? 10 : Number(r);
  }
  while (v > 21 && aces--) v -= 10;
  return v;
}
function bjView(id, s) {
  const show = (h, hide) => h.map((c, i) => (hide && i === 1 ? '??' : c)).map((c) => `\`${c}\``).join(' ');
  const pv = handValue(s.player);
  const dv = handValue(s.dealer);
  let title = 'Blackjack';
  let color = COLOR;
  if (s.result) {
    title = s.result;
    color = /Gewonnen|Blackjack/.test(s.result) ? COLOR_SUCCESS : s.result === 'Unentschieden' ? GREY : COLOR_DANGER;
  }
  const c = box(
    title,
    `**Dealer** ${show(s.dealer, !s.result)}${s.result ? `  (${dv})` : ''}\n**Du** ${show(s.player)}  (${pv})\n-# Spieler: <@${s.user}>`,
    color,
    'Blackjack'
  );
  if (!s.result) c.addActionRowComponents(row(btn(`mg:bj:${id}:hit`, 'Karte', ButtonStyle.Primary), btn(`mg:bj:${id}:stand`, 'Stehen')));
  return c;
}
function bjFinish(s) {
  while (handValue(s.dealer) < 17) s.dealer.push(s.deck.pop());
  const p = handValue(s.player);
  const d = handValue(s.dealer);
  s.result = d > 21 || p > d ? 'Gewonnen' : p === d ? 'Unentschieden' : 'Verloren';
}
function blackjack(author) {
  const id = newId();
  const d = deck();
  const s = keep(id, { user: author.id, deck: d, player: [d.pop(), d.pop()], dealer: [d.pop(), d.pop()], result: null });
  if (handValue(s.player) === 21) s.result = handValue(s.dealer) === 21 ? 'Unentschieden' : 'Blackjack';
  return msg(bjView(id, s));
}

// ---------------- Vier gewinnt ----------------

const C4W = 7;
const C4H = 6;
function c4Winner(b) {
  const at = (r, c) => (r >= 0 && r < C4H && c >= 0 && c < C4W ? b[r][c] : null);
  for (let r = 0; r < C4H; r++)
    for (let c = 0; c < C4W; c++) {
      const v = b[r][c];
      if (!v) continue;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        if ([1, 2, 3].every((k) => at(r + dr * k, c + dc * k) === v)) return v;
      }
    }
  return b.every((r) => r.every(Boolean)) ? 'draw' : null;
}
function c4View(id, s) {
  const grid = s.board.map((r) => r.map((v) => (v ? v : '.')).join(' ')).join('\n');
  const name = (uid) => `<@${uid}>`;
  const w = c4Winner(s.board);
  let status = `Am Zug: ${name(s.turn === 'X' ? s.x : s.o)} \`${s.turn}\``;
  let color = COLOR;
  if (w === 'draw') {
    status = 'Unentschieden.';
    color = GREY;
  } else if (w) {
    status = `**${name(w === 'X' ? s.x : s.o)} gewinnt.**`;
    color = COLOR_SUCCESS;
  }
  const c = box('Vier gewinnt', `${name(s.x)} \`X\`  gegen  ${name(s.o)} \`O\`\n\`\`\`\n${grid}\n1 2 3 4 5 6 7\n\`\`\`${status}`, color, 'Minispiel');
  const full = (col) => !!s.board[0][col];
  c.addActionRowComponents(row(...[0, 1, 2, 3].map((i) => btn(`mg:c4:${id}:${i}`, String(i + 1), ButtonStyle.Secondary, !!w || full(i)))));
  c.addActionRowComponents(row(...[4, 5, 6].map((i) => btn(`mg:c4:${id}:${i}`, String(i + 1), ButtonStyle.Secondary, !!w || full(i)))));
  return c;
}
function connect4(message) {
  const opp = message.mentions.users.first();
  if (!opp || opp.bot || opp.id === message.author.id) return msg(box('Vier gewinnt', 'Erwähne jemanden: `,4gewinnt @user`', GREY));
  const id = newId();
  const players = shuffle([message.author.id, opp.id]);
  const s = keep(id, { board: Array.from({ length: C4H }, () => Array(C4W).fill(null)), x: players[0], o: players[1], turn: 'X' }, 15 * 60 * 1000);
  return msg(c4View(id, s), [opp.id]);
}

// ---------------- Duell ----------------

function duel(message) {
  const opp = message.mentions.users.first();
  if (!opp || opp.id === message.author.id) return msg(box('Duell', 'Erwähne jemanden: `,duel @user`', GREY));
  const p = [
    { id: message.author.id, hp: 100 },
    { id: opp.id, hp: 100 },
  ];
  const MOVES = ['schlägt zu', 'tritt', 'wirft einen Stuhl auf', 'macht einen Sprungangriff auf', 'schubst', 'verpasst einen Kinnhaken an'];
  const lines = [];
  let turn = rand(2);
  for (let round = 0; round < 30 && p[0].hp > 0 && p[1].hp > 0; round++) {
    const a = p[turn];
    const d = p[1 - turn];
    const miss = Math.random() < 0.15;
    const dmg = miss ? 0 : 8 + rand(18);
    d.hp = Math.max(0, d.hp - dmg);
    lines.push(miss ? `<@${a.id}> verfehlt.` : `<@${a.id}> ${pick(MOVES)} <@${d.id}>  \`-${dmg}\`  (${d.hp} HP)`);
    turn = 1 - turn;
  }
  const winner = p[0].hp > 0 ? p[0] : p[1];
  const shown = lines.length > 8 ? ['...', ...lines.slice(-8)] : lines;
  return msg(box(`Sieger: ${opp.id === winner.id ? opp.username : message.author.username}`, `${shown.join('\n')}\n\n**<@${winner.id}> gewinnt mit ${winner.hp} HP.**`, COLOR_SUCCESS, 'Duell'), [opp.id]);
}

// ---------------- Chat-Spiele (Antwort im Chat tippen) ----------------

async function chatRound(message, { title, body, sub, answer, seconds, check, onWin, onLose }) {
  if (!lockChannel(message.channel)) return msg(box('Moment', 'In diesem Kanal läuft schon ein Spiel.', GREY));
  await message.channel.send(msg(box(title, body, COLOR, sub)));
  const started = Date.now();
  const collector = message.channel.createMessageCollector({ filter: (m) => !m.author.bot, time: seconds * 1000 });
  return new Promise((resolve) => {
    collector.on('collect', async (m) => {
      const res = check ? check(m) : m.content.trim().toLowerCase() === String(answer).toLowerCase();
      if (res === true) {
        collector.stop('won');
        await m.react('✅').catch(() => {});
        await message.channel.send(msg(box('Richtig', onWin(m, Date.now() - started), COLOR_SUCCESS, sub))).catch(() => {});
      }
    });
    collector.on('end', async (_c, reason) => {
      unlockChannel(message.channel);
      if (reason !== 'won') await message.channel.send(msg(box('Zeit um', onLose(), GREY, sub))).catch(() => {});
      resolve(null);
    });
  });
}

function guess(message) {
  const n = 1 + rand(100);
  let tries = 0;
  return chatRound(message, {
    title: 'Zahl raten',
    body: 'Ich denke an eine Zahl von 1 bis 100. Schreibt eure Tipps in den Chat, ich sage höher oder tiefer. 60 Sekunden.',
    sub: 'Minispiel',
    seconds: 60,
    check: (m) => {
      const g = parseInt(m.content, 10);
      if (!Number.isFinite(g)) return false;
      tries++;
      if (g === n) return true;
      m.react(g < n ? '⬆️' : '⬇️').catch(() => {});
      return false;
    },
    onWin: (m) => `<@${m.author.id}> hat die **${n}** gefunden. Versuche insgesamt: ${tries}.`,
    onLose: () => `Die Zahl war **${n}**.`,
  });
}

function math(message) {
  const op = pick(['+', '-', '*']);
  const a = op === '*' ? 2 + rand(13) : 10 + rand(90);
  const b = op === '*' ? 2 + rand(13) : 10 + rand(90);
  const res = op === '+' ? a + b : op === '-' ? a - b : a * b;
  return chatRound(message, {
    title: `${a} ${op === '*' ? '×' : op} ${b} = ?`,
    body: 'Wer zuerst richtig antwortet, gewinnt. 20 Sekunden.',
    sub: 'Kopfrechnen',
    seconds: 20,
    answer: res,
    onWin: (m, ms) => `<@${m.author.id}> war in **${(ms / 1000).toFixed(1)} s** fertig: ${res}`,
    onLose: () => `Die Lösung war **${res}**.`,
  });
}

function scramble(message) {
  const word = pick(WORDS);
  let mixed = word;
  while (mixed === word) mixed = shuffle(word.split('')).join('');
  return chatRound(message, {
    title: mixed.toUpperCase(),
    body: 'Welches Wort ist das? Schreib es in den Chat. 45 Sekunden.',
    sub: 'Wortsalat',
    seconds: 45,
    answer: word,
    onWin: (m) => `<@${m.author.id}> hat es: **${word}**`,
    onLose: () => `Das Wort war **${word}**.`,
  });
}

function typeRace(message) {
  const s = pick(SENTENCES);
  // Unsichtbares Zeichen verhindert einfaches Kopieren
  const shown = s.split(' ').join(' ​');
  return chatRound(message, {
    title: 'Tipp-Rennen',
    body: `Tippe diesen Satz so schnell wie möglich ab:\n> ${shown}`,
    sub: 'Minispiel',
    seconds: 60,
    check: (m) => m.content.trim() === s,
    onWin: (m, ms) => `<@${m.author.id}> brauchte **${(ms / 1000).toFixed(1)} s** (${Math.round((s.split(' ').length / ms) * 60000)} Wörter pro Minute).`,
    onLose: () => 'Keiner war fehlerfrei.',
  });
}

function hangman(message) {
  if (!lockChannel(message.channel)) return msg(box('Moment', 'In diesem Kanal läuft schon ein Spiel.', GREY));
  const word = pick(WORDS);
  const found = new Set();
  const wrong = new Set();
  const LIVES = 7;
  const view = (title, color = COLOR) => {
    const shown = word.split('').map((ch) => (found.has(ch) ? ch.toUpperCase() : '_')).join(' ');
    return msg(
      box(
        title,
        `\`${shown}\`\nLeben: ${'I'.repeat(LIVES - wrong.size)}${'.'.repeat(wrong.size)}  ·  Falsch: ${[...wrong].join(' ').toUpperCase() || '-'}\n-# Schreib einzelne Buchstaben oder das ganze Wort in den Chat.`,
        color,
        'Galgenmännchen'
      )
    );
  };
  return (async () => {
    let board = await message.channel.send(view('Galgenmännchen'));
    const collector = message.channel.createMessageCollector({ filter: (m) => !m.author.bot, time: 3 * 60 * 1000 });
    collector.on('collect', async (m) => {
      const g = m.content.trim().toLowerCase();
      if (g === word) {
        word.split('').forEach((ch) => found.add(ch));
      } else if (/^[a-zäöüß]$/.test(g)) {
        if (found.has(g) || wrong.has(g)) return;
        if (word.includes(g)) found.add(g);
        else wrong.add(g);
      } else return;
      m.delete().catch(() => {});
      const solved = word.split('').every((ch) => found.has(ch));
      const dead = wrong.size >= LIVES;
      if (solved || dead) collector.stop(solved ? 'won' : 'lost');
      const payload = solved
        ? view(`Gelöst von ${m.author.username}`, COLOR_SUCCESS)
        : dead
          ? (word.split('').forEach((ch) => found.add(ch)), view('Verloren', COLOR_DANGER))
          : view('Galgenmännchen');
      await board.edit(payload).catch(async () => {
        board = await message.channel.send(payload);
      });
    });
    collector.on('end', async (_c, reason) => {
      unlockChannel(message.channel);
      if (reason === 'time') {
        word.split('').forEach((ch) => found.add(ch));
        await board.edit(view('Zeit um', GREY)).catch(() => {});
      }
    });
    return null;
  })();
}

// ---------------- Liste ----------------

const LIST = [
  ['Gegeneinander', [
    ['ttt [@user]', 'Tic Tac Toe, ohne @ gegen den Bot'],
    ['ssp [@user]', 'Schere, Stein, Papier'],
    ['4gewinnt @user', 'Vier gewinnt'],
    ['duel @user', 'Kampf mit Lebenspunkten'],
    ['ship @a @b', 'Wie gut passt ihr zusammen'],
  ]],
  ['Für alle im Chat', [
    ['quiz', 'Allgemeinwissen, wer zuerst richtig klickt'],
    ['guess', 'Zahl von 1 bis 100 erraten'],
    ['math', 'Kopfrechnen auf Zeit'],
    ['scramble', 'Wortsalat entwirren'],
    ['hangman', 'Galgenmännchen'],
    ['type', 'Tipp-Rennen'],
    ['reaction', 'Wer klickt am schnellsten'],
    ['wyr', 'Würdest du lieber, mit Abstimmung'],
    ['nhie', 'Ich hab noch nie, mit Abstimmung'],
    ['tod [wahrheit|pflicht]', 'Wahrheit oder Pflicht'],
  ]],
  ['Glück und Solo', [
    ['blackjack', 'Gegen den Dealer'],
    ['hl', 'Höher oder tiefer, Serie aufbauen'],
    ['slots', 'Einarmiger Bandit'],
    ['roulette <rot|schwarz|zahl>', 'Roulette'],
    ['minesweeper [größe]', 'Minesweeper mit Spoilern'],
    ['dice [seiten]', 'Würfeln'],
    ['coinflip', 'Kopf oder Zahl'],
    ['8ball <frage>', 'Die magische 8 antwortet'],
    ['choose a | b | c', 'Zufällige Auswahl'],
    ['rate <etwas>', 'Bewertung von 0 bis 100'],
  ]],
];
const COUNT = LIST.reduce((n, [, g]) => n + g.length, 0);

function list(prefix) {
  const c = new ContainerBuilder()
    .setAccentColor(COLOR)
    .addTextDisplayComponents(text(`-# Minispiele\n## ${COUNT} Spiele\nStarte ein Spiel mit \`${prefix}\` und dem Namen.`));
  for (const [title, items] of LIST) {
    c.addSeparatorComponents(sep()).addTextDisplayComponents(
      text(`**${title}**\n` + items.map(([cmd, d]) => `\`${prefix}${cmd}\`  ${d}`).join('\n'))
    );
  }
  return { flags: V2, components: [c], allowedMentions: { parse: [] } };
}

// ---------------- Prefix-Router ----------------

// gibt Payload zurueck, das der Aufrufer sendet, oder null wenn das Spiel selbst gesendet hat
const COMMANDS = {
  dice: (m, a) => dice(a, m.author),
  wuerfel: (m, a) => dice(a, m.author),
  '8ball': (m, a) => eightball(a),
  choose: (m, a) => choose(a),
  rate: (m, a) => rate(a, m.author),
  ship: (m) => ship(m),
  roulette: (m, a) => roulette(a, m.author),
  slots: (m) => slots(m.author),
  minesweeper: (m, a) => minesweeper(a),
  tod: (m, a) => truthOrDare(a),
  wyr: () => wyr(),
  nhie: () => nhie(),
  quiz: (m) => quiz(m),
  reaction: (m) => reaction(m),
  hl: (m) => higherLower(m.author),
  blackjack: (m) => blackjack(m.author),
  bj: (m) => blackjack(m.author),
  '4gewinnt': (m) => connect4(m),
  connect4: (m) => connect4(m),
  duel: (m) => duel(m),
  guess: (m) => guess(m),
  math: (m) => math(m),
  scramble: (m) => scramble(m),
  type: (m) => typeRace(m),
  hangman: (m) => hangman(m),
};

// ---------------- Buttons ----------------

async function handleInteraction(interaction) {
  if (!interaction.isButton() || !interaction.customId.startsWith('mg:')) return false;
  const [, kind, id, arg] = interaction.customId.split(':');
  const s = state.get(id);
  if (!s) {
    await interaction.reply(say('Dieses Spiel ist schon vorbei.', GREY));
    return true;
  }
  const uid = interaction.user.id;
  const update = (container) => interaction.update({ flags: V2, components: [container] });

  if (kind === 'wyr') {
    s.a.delete(uid);
    s.b.delete(uid);
    (arg === 'a' ? s.a : s.b).add(uid);
    await update(wyrView(id, s));
  } else if (kind === 'nhie') {
    s.yes.delete(uid);
    s.no.delete(uid);
    (arg === 'yes' ? s.yes : s.no).add(uid);
    await update(nhieView(id, s));
  } else if (kind === 'quiz') {
    if (s.done) return interaction.reply(say('Die Runde ist schon vorbei.', GREY)).then(() => true);
    if (s.tried.has(uid)) return interaction.reply(say('Du hattest schon deinen Versuch.', COLOR_DANGER)).then(() => true);
    s.tried.add(uid);
    if (s.options[Number(arg)] === s.correct) {
      s.done = true;
      s.winner = uid;
      await update(quizView(id, s));
    } else await interaction.reply(say(`Falsch. Du hattest **${s.options[Number(arg)]}**.`, COLOR_DANGER));
  } else if (kind === 'react') {
    if (s.phase === 'wait') {
      s.out.add(uid);
      await interaction.reply(say('Zu früh. Du bist für diese Runde raus.', COLOR_DANGER));
    } else if (s.phase === 'go') {
      if (s.out.has(uid)) return interaction.reply(say('Du bist raus, weil du zu früh geklickt hast.', COLOR_DANGER)).then(() => true);
      s.phase = 'done';
      s.winner = uid;
      s.ms = Date.now() - s.start;
      await update(reactionView(id, s));
    } else await interaction.reply(say('Schon vorbei.', GREY));
  } else if (kind === 'hl') {
    if (uid !== s.user) return interaction.reply(say('Das ist nicht dein Spiel. Starte eins mit ,hl', COLOR_DANGER)).then(() => true);
    let next = 1 + rand(100);
    while (next === s.current) next = 1 + rand(100);
    const right = arg === 'up' ? next > s.current : next < s.current;
    if (right) {
      s.streak++;
      s.current = next;
    } else {
      s.over = true;
      s.next = next;
    }
    await update(hlView(id, s));
  } else if (kind === 'bj') {
    if (uid !== s.user) return interaction.reply(say('Das ist nicht dein Spiel. Starte eins mit ,blackjack', COLOR_DANGER)).then(() => true);
    if (s.result) return interaction.reply(say('Schon vorbei.', GREY)).then(() => true);
    if (arg === 'hit') {
      s.player.push(s.deck.pop());
      if (handValue(s.player) > 21) s.result = 'Verloren';
      else if (handValue(s.player) === 21) bjFinish(s);
    } else bjFinish(s);
    await update(bjView(id, s));
  } else if (kind === 'c4') {
    if (c4Winner(s.board)) return interaction.reply(say('Schon vorbei.', GREY)).then(() => true);
    const current = s.turn === 'X' ? s.x : s.o;
    if (![s.x, s.o].includes(uid)) return interaction.reply(say('Du spielst nicht mit.', COLOR_DANGER)).then(() => true);
    if (uid !== current) return interaction.reply(say('Du bist nicht am Zug.', COLOR_DANGER)).then(() => true);
    const col = Number(arg);
    let r = C4H - 1;
    while (r >= 0 && s.board[r][col]) r--;
    if (r < 0) return interaction.reply(say('Die Spalte ist voll.', COLOR_DANGER)).then(() => true);
    s.board[r][col] = s.turn;
    s.turn = s.turn === 'X' ? 'O' : 'X';
    await update(c4View(id, s));
  }
  return true;
}

module.exports = { COMMANDS, list, handleInteraction, COUNT };
