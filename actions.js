// Anime-Aktionen: ,kiss @user  ,slap @user  ,knuddel @user ...
// GIFs kommen von nekos.best (kostenlos, kein Schluessel noetig).
const { ContainerBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags, TextDisplayBuilder } = require('discord.js');
const { COLOR } = require('../env');

const V2 = MessageFlags.IsComponentsV2;

// befehl: [nekos.best-Kategorie, Text mit Ziel, Text ohne Ziel]
// {a} = Absender, {b} = Ziel
const ACTIONS = {
  kiss: ['kiss', '{a} küsst {b}', '{a} wirft Küsse in die Runde'],
  kuss: ['kiss', '{a} küsst {b}', '{a} wirft Küsse in die Runde'],
  slap: ['slap', '{a} haut {b} eine runter', '{a} schlägt in die Luft'],
  knuddel: ['hug', '{a} knuddelt {b}', '{a} braucht eine Umarmung'],
  knuddeln: ['hug', '{a} knuddelt {b}', '{a} braucht eine Umarmung'],
  hug: ['hug', '{a} umarmt {b}', '{a} braucht eine Umarmung'],
  umarmen: ['hug', '{a} umarmt {b}', '{a} braucht eine Umarmung'],
  cuddle: ['cuddle', '{a} kuschelt mit {b}', '{a} will kuscheln'],
  kuscheln: ['cuddle', '{a} kuschelt mit {b}', '{a} will kuscheln'],
  highfive: ['highfive', '{a} gibt {b} ein High Five', '{a} wartet auf ein High Five'],
  pat: ['pat', '{a} streichelt {b} den Kopf', '{a} will gestreichelt werden'],
  streicheln: ['pat', '{a} streichelt {b} den Kopf', '{a} will gestreichelt werden'],
  poke: ['poke', '{a} stupst {b} an', '{a} stupst in die Runde'],
  stupsen: ['poke', '{a} stupst {b} an', '{a} stupst in die Runde'],
  bite: ['bite', '{a} beißt {b}', '{a} hat Hunger'],
  beissen: ['bite', '{a} beißt {b}', '{a} hat Hunger'],
  punch: ['punch', '{a} boxt {b}', '{a} boxt in die Luft'],
  kick: ['kick', '{a} tritt {b}', '{a} tritt gegen nichts'],
  tickle: ['tickle', '{a} kitzelt {b}', '{a} ist kitzelig'],
  kitzeln: ['tickle', '{a} kitzelt {b}', '{a} ist kitzelig'],
  bonk: ['bonk', '{a} bonkt {b}', '{a} bonkt sich selbst'],
  feed: ['feed', '{a} füttert {b}', '{a} hat Hunger'],
  fuettern: ['feed', '{a} füttert {b}', '{a} hat Hunger'],
  handhold: ['handhold', '{a} hält die Hand von {b}', '{a} will Händchen halten'],
  handshake: ['handshake', '{a} schüttelt {b} die Hand', '{a} streckt die Hand aus'],
  peck: ['peck', '{a} gibt {b} ein Küsschen', '{a} verteilt Küsschen'],
  blowkiss: ['blowkiss', '{a} wirft {b} einen Kuss zu', '{a} wirft Küsse in die Runde'],
  wave: ['wave', '{a} winkt {b} zu', '{a} winkt'],
  winken: ['wave', '{a} winkt {b} zu', '{a} winkt'],
  wink: ['wink', '{a} zwinkert {b} zu', '{a} zwinkert'],
  stare: ['stare', '{a} starrt {b} an', '{a} starrt ins Leere'],
  shoot: ['shoot', '{a} schießt auf {b}', '{a} schießt in die Luft'],
  yeet: ['yeet', '{a} wirft {b} weg', '{a} yeetet'],
  carry: ['carry', '{a} trägt {b}', '{a} will getragen werden'],
  kabedon: ['kabedon', '{a} drückt {b} an die Wand', '{a} lehnt an der Wand'],
  lappillow: ['lappillow', '{a} lässt {b} auf dem Schoß schlafen', '{a} sucht ein Kissen'],
  baka: ['baka', '{a} nennt {b} baka', '{a}: baka'],
  salute: ['salute', '{a} salutiert vor {b}', '{a} salutiert'],
  // ohne Ziel gedacht
  cry: ['cry', '{a} weint wegen {b}', '{a} weint'],
  weinen: ['cry', '{a} weint wegen {b}', '{a} weint'],
  dance: ['dance', '{a} tanzt mit {b}', '{a} tanzt'],
  tanzen: ['dance', '{a} tanzt mit {b}', '{a} tanzt'],
  laugh: ['laugh', '{a} lacht über {b}', '{a} lacht'],
  lachen: ['laugh', '{a} lacht über {b}', '{a} lacht'],
  blush: ['blush', '{a} wird rot wegen {b}', '{a} wird rot'],
  smile: ['smile', '{a} lächelt {b} an', '{a} lächelt'],
  happy: ['happy', '{a} freut sich über {b}', '{a} freut sich'],
  angry: ['angry', '{a} ist sauer auf {b}', '{a} ist sauer'],
  sauer: ['angry', '{a} ist sauer auf {b}', '{a} ist sauer'],
  pout: ['pout', '{a} schmollt wegen {b}', '{a} schmollt'],
  smug: ['smug', '{a} grinst {b} überlegen an', '{a} grinst überlegen'],
  sleep: ['sleep', '{a} schläft bei {b} ein', '{a} schläft'],
  schlafen: ['sleep', '{a} schläft bei {b} ein', '{a} schläft'],
  shrug: ['shrug', '{a} zuckt bei {b} mit den Schultern', '{a} zuckt mit den Schultern'],
  facepalm: ['facepalm', '{a} facepalmt wegen {b}', '{a} facepalmt'],
  think: ['think', '{a} denkt über {b} nach', '{a} denkt nach'],
  thumbsup: ['thumbsup', '{a} gibt {b} einen Daumen hoch', '{a} gibt einen Daumen hoch'],
  clap: ['clap', '{a} klatscht für {b}', '{a} klatscht'],
  nod: ['nod', '{a} nickt {b} zu', '{a} nickt'],
  nope: ['nope', '{a} sagt nein zu {b}', '{a}: nope'],
  bored: ['bored', '{a} langweilt sich mit {b}', '{a} langweilt sich'],
  yawn: ['yawn', '{a} gähnt {b} an', '{a} gähnt'],
  run: ['run', '{a} rennt vor {b} weg', '{a} rennt weg'],
  lurk: ['lurk', '{a} beobachtet {b}', '{a} lurkt'],
  nom: ['nom', '{a} knabbert an {b}', '{a} isst etwas'],
  tableflip: ['tableflip', '{a} wirft wegen {b} den Tisch um', '{a} wirft den Tisch um'],
  confused: ['confused', '{a} ist verwirrt wegen {b}', '{a} ist verwirrt'],
  shocked: ['shocked', '{a} ist schockiert von {b}', '{a} ist schockiert'],
  spin: ['spin', '{a} dreht sich mit {b}', '{a} dreht sich'],
  teehee: ['teehee', '{a} kichert über {b}', '{a} kichert'],
};

const cache = new Map(); // Kategorie -> [urls], damit nicht jedes Mal angefragt wird
async function gif(category) {
  const list = cache.get(category) || [];
  if (list.length) return list.pop();
  try {
    const res = await fetch(`https://nekos.best/api/v2/${category}?amount=10`, { headers: { 'User-Agent': 'QuantomBot' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const urls = (data.results || []).map((r) => r.url).filter(Boolean);
    const first = urls.pop();
    cache.set(category, urls);
    return first || null;
  } catch (err) {
    console.warn('[Aktionen] GIF konnte nicht geladen werden:', err.message);
    return null;
  }
}

async function run(message, name) {
  const def = ACTIONS[name];
  if (!def) return null;
  const [cat, withTarget, alone] = def;
  const target = message.mentions.members.first();
  const a = `**${message.member ? message.member.displayName : message.author.username}**`;
  const line =
    target && target.id !== message.author.id
      ? withTarget.replace('{a}', a).replace('{b}', `**${target.displayName}**`)
      : alone.replace('{a}', a);
  const url = await gif(cat);
  const box = new ContainerBuilder().setAccentColor(COLOR).addTextDisplayComponents(new TextDisplayBuilder().setContent(line));
  if (url) box.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(url)));
  return { flags: V2, components: [box], allowedMentions: { parse: [] } };
}

// Fuer ,help: jede Kategorie nur einmal, mit deutschem Namen wenn vorhanden
function names() {
  return Object.keys(ACTIONS);
}

module.exports = { run, names, ACTIONS };
