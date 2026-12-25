// Zaehl-Kanal: 1, 2, 3, ... Richtige Zahl = Haekchen, falsche Zahl = alles von vorne.
const { ContainerBuilder, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, TextDisplayBuilder } = require('discord.js');
const store = require('../store');
const { COLOR_DANGER, COLOR_SUCCESS } = require('../env');

const V2 = MessageFlags.IsComponentsV2;
const OK = '✔️'; // schwarzes Haekchen
const FAIL = '❌';

function state(guildId) {
  const d = store.get(guildId);
  if (!d.countingData || typeof d.countingData !== 'object') d.countingData = {};
  const s = d.countingData;
  if (!Number.isInteger(s.current)) s.current = 0;
  if (!Number.isInteger(s.highscore)) s.highscore = 0;
  return s;
}

function card(content, color) {
  return {
    flags: V2,
    components: [new ContainerBuilder().setAccentColor(color).addTextDisplayComponents(new TextDisplayBuilder().setContent(content))],
    allowedMentions: { parse: [] },
  };
}

// Nur Nachrichten, die mit einer Zahl anfangen, zaehlen ("12" oder "12 nice")
function parseNumber(content) {
  const m = /^\s*(\d{1,9})(?!\d)/.exec(content || '');
  return m ? Number(m[1]) : null;
}

// Fehlende Rechte einmal sichtbar im Kanal melden statt still zu scheitern
const warned = new Set();
async function react(message, emoji) {
  try {
    await message.react(emoji);
  } catch (err) {
    console.warn(`[Zaehlen] Reaktion in #${message.channel.name} fehlgeschlagen: ${err.message}`);
    if (!warned.has(message.channelId)) {
      warned.add(message.channelId);
      await message.channel
        .send(card('Ich kann hier nicht reagieren. Gib mir in diesem Kanal die Rechte **Reaktionen hinzufügen** und **Nachrichtenverlauf lesen**.', COLOR_DANGER))
        .catch(() => {});
    }
  }
}

/** @returns {Promise<boolean>} true, wenn die Nachricht zum Zaehl-Kanal gehoerte */
async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.webhookId) return false;
  const cfg = store.get(message.guild.id).counting;
  if (!cfg.channelId || message.channelId !== cfg.channelId) return false;
  if (!cfg.enabled) {
    if (!warned.has('off:' + message.guild.id)) {
      warned.add('off:' + message.guild.id);
      console.warn('[Zaehlen] Nachricht im Zaehl-Kanal, aber Zaehlen ist im Dashboard ausgeschaltet.');
    }
    return false;
  }
  if (!message.content && !message.attachments.size) {
    console.warn('[Zaehlen] Nachricht ohne Inhalt - ist "Message Content Intent" im Developer Portal (Reiter Bot) an?');
    return true;
  }

  const n = parseNumber(message.content);
  if (n === null) {
    if (cfg.deleteOther) await message.delete().catch((e) => console.warn('[Zaehlen] Loeschen fehlgeschlagen:', e.message));
    return true;
  }

  const s = state(message.guild.id);
  const expected = s.current + 1;
  const twice = !cfg.allowSameUser && s.lastUserId === message.author.id;

  console.log(`[Zaehlen] ${message.author.username}: ${n} (erwartet ${expected})`);
  if (n === expected && !twice) {
    s.current = n;
    s.lastUserId = message.author.id;
    s.lastMessageId = message.id;
    const record = n > s.highscore;
    if (record) s.highscore = n;
    store.save();
    await react(message, OK);
    return true;
  }

  // Falsch: zuruecksetzen
  const reached = s.current;
  s.current = 0;
  s.lastUserId = null;
  s.lastMessageId = null;
  store.save();
  await react(message, FAIL);

  const why = twice
    ? `<@${message.author.id}> hat zweimal hintereinander gezählt.`
    : `<@${message.author.id}> hat **${n}** geschrieben, richtig wäre **${expected}** gewesen.`;
  await message.channel
    .send(card(`### Kette gerissen bei ${reached}\n${why}\nEs geht wieder bei **1** los.\n-# Rekord: ${s.highscore}`, COLOR_DANGER))
    .catch(() => {});
  return true;
}

// Wenn jemand seine gerade gezaehlte Zahl loescht, Hinweis posten, damit keiner durcheinanderkommt
async function handleDelete(message) {
  if (!message.guild) return;
  const cfg = store.get(message.guild.id).counting;
  if (!cfg.enabled || message.channelId !== cfg.channelId) return;
  const s = state(message.guild.id);
  if (!s.lastMessageId || s.lastMessageId !== message.id) return;
  await message.channel
    .send(card(`Die letzte Zahl wurde gelöscht. Sie war **${s.current}**, weiter geht es mit **${s.current + 1}**.`, COLOR_SUCCESS))
    .catch(() => {});
}

function stats(guildId) {
  const s = state(guildId);
  return { current: s.current, highscore: s.highscore };
}

function reset(guildId) {
  const s = state(guildId);
  s.current = 0;
  s.lastUserId = null;
  s.lastMessageId = null;
  store.save();
}

function logStatus(client) {
  for (const g of client.guilds.cache.values()) {
    const cfg = store.get(g.id).counting;
    if (!cfg.channelId) continue;
    const ch = g.channels.cache.get(cfg.channelId);
    console.log(`[Zaehlen] ${g.name}: ${cfg.enabled ? 'an' : 'AUS'}, Kanal #${ch ? ch.name : 'nicht gefunden'}, aktuelle Zahl ${state(g.id).current}`);
  }
}

// /counting: diesen Kanal zum Zaehl-Kanal machen
const DEFINITIONS = [
  new SlashCommandBuilder()
    .setName('counting')
    .setDescription('Macht diesen Kanal zum Zaehl-Kanal und startet bei 1')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
];

async function handleCommand(interaction) {
  if (!interaction.isChatInputCommand() || interaction.commandName !== 'counting') return false;
  const cfg = store.get(interaction.guild.id).counting;
  cfg.channelId = interaction.channelId;
  cfg.enabled = true;
  reset(interaction.guild.id);
  store.save();
  console.log(`[Zaehlen] Kanal gesetzt auf #${interaction.channel.name} (${interaction.channelId})`);
  await interaction.reply(card('### Zählen ist an\nDieser Kanal ist jetzt der Zähl-Kanal. Los geht es mit **1**.', COLOR_SUCCESS));
  return true;
}

module.exports = { handleMessage, handleDelete, stats, reset, logStatus, DEFINITIONS, handleCommand };
