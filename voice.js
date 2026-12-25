// Gemeinsame Sprachverbindung: Ruhe-Kanal ("NICHT STÖREN!") und Musik teilen sich EINE Verbindung pro Server.
// Discord erlaubt einem Bot nur einen Sprachkanal pro Server. Spielt Musik, geht der Bot dorthin
// und kehrt danach in den Ruhe-Kanal zurueck.
const { ChannelType, PermissionFlagsBits } = require('discord.js');
const { joinVoiceChannel, getVoiceConnection, VoiceConnectionStatus, entersState } = require('@discordjs/voice');
const store = require('../store');

const IDLE_NAME = 'NICHT STÖREN!';
const musicActive = new Set(); // guildIds, in denen gerade Musik laeuft
const retry = new Map();

function cfgOf(guildId) {
  return store.get(guildId).botvoice;
}

async function connect(channel) {
  const old = getVoiceConnection(channel.guild.id);
  if (old && old.joinConfig.channelId === channel.id && old.state.status !== VoiceConnectionStatus.Destroyed) return old;
  const conn = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfMute: false,
    selfDeaf: false,
  });
  if (conn.qbListening) {
    await entersState(conn, VoiceConnectionStatus.Ready, 20000).catch(() => {});
    return conn;
  }
  conn.qbListening = true;
  conn.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      // kurzer Wackler oder Kanalwechsel: Discord verbindet selbst neu
      await Promise.race([
        entersState(conn, VoiceConnectionStatus.Signalling, 5000),
        entersState(conn, VoiceConnectionStatus.Connecting, 5000),
      ]);
    } catch {
      conn.destroy();
      scheduleIdle(channel.guild, 5000);
    }
  });
  await entersState(conn, VoiceConnectionStatus.Ready, 20000).catch(() => {});
  // Falls ein Admin den Bot server-stummgeschaltet hat: wieder freigeben
  const me = channel.guild.members.me;
  if (me && me.voice && (me.voice.serverMute || me.voice.serverDeaf)) {
    await me.voice.setMute(false).catch(() => {});
    await me.voice.setDeaf(false).catch(() => {});
  }
  return conn;
}

// In den Ruhe-Kanal gehen (wenn eingerichtet und keine Musik laeuft)
async function goIdle(guild) {
  const cfg = cfgOf(guild.id);
  if (!cfg.enabled || !cfg.channelId || musicActive.has(guild.id)) return;
  const ch = guild.channels.cache.get(cfg.channelId);
  if (!ch || ch.type !== ChannelType.GuildVoice) return;
  try {
    await connect(ch);
  } catch (err) {
    console.warn('[Bot-Voice]', err.message);
  }
}

function scheduleIdle(guild, ms = 3000) {
  clearTimeout(retry.get(guild.id));
  retry.set(guild.id, setTimeout(() => goIdle(guild), ms));
}

// Musik startet / endet
async function forMusic(channel) {
  musicActive.add(channel.guild.id);
  return connect(channel);
}
function musicEnded(guild) {
  musicActive.delete(guild.id);
  const cfg = cfgOf(guild.id);
  if (cfg.enabled && cfg.channelId) scheduleIdle(guild, 1500);
  else {
    const c = getVoiceConnection(guild.id);
    if (c) c.destroy();
  }
}

// Wer den Ruhe-Kanal betritt, fliegt sofort raus
async function handleVoiceState(oldState, newState) {
  const guild = newState.guild;
  const cfg = cfgOf(guild.id);
  if (!cfg.enabled || !cfg.channelId) return;

  if (newState.channelId === cfg.channelId && oldState.channelId !== cfg.channelId) {
    const member = newState.member;
    if (member && !member.user.bot) {
      await member.voice.disconnect('NICHT STÖREN!').catch((e) => console.warn('[Bot-Voice] Rauswerfen fehlgeschlagen:', e.message));
    }
  }

  // Bot selbst wurde rausgeworfen oder verschoben
  if (newState.id === guild.members.me?.id) {
    if (!newState.channelId && !musicActive.has(guild.id)) scheduleIdle(guild, 5000);
    if (newState.channelId && (newState.serverMute || newState.serverDeaf)) {
      await newState.setMute(false).catch(() => {});
      await newState.setDeaf(false).catch(() => {});
    }
  }
}

// Kanal vom Dashboard aus anlegen
async function setup(guild) {
  const cfg = cfgOf(guild.id);
  let ch = guild.channels.cache.get(cfg.channelId);
  if (!ch) {
    ch = await guild.channels.create({
      name: IDLE_NAME,
      type: ChannelType.GuildVoice,
      parent: cfg.categoryId && guild.channels.cache.has(cfg.categoryId) ? cfg.categoryId : undefined,
      permissionOverwrites: [
        { id: guild.id, deny: [PermissionFlagsBits.Connect] },
        {
          id: guild.members.me.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.MoveMembers],
        },
      ],
      reason: 'QuantomBot: eigener Sprachkanal',
    });
  }
  cfg.channelId = ch.id;
  cfg.enabled = true;
  store.save();
  await goIdle(guild);
  return { channelId: ch.id };
}

function startAll(client) {
  for (const guild of client.guilds.cache.values()) scheduleIdle(guild, 4000);
}

function handleChannelDelete(channel) {
  if (!channel.guild) return;
  const cfg = cfgOf(channel.guild.id);
  if (cfg.channelId === channel.id) {
    cfg.channelId = '';
    cfg.enabled = false;
    store.save();
  }
}

module.exports = { setup, startAll, goIdle, forMusic, musicEnded, handleVoiceState, handleChannelDelete, isMusic: (id) => musicActive.has(id) };
